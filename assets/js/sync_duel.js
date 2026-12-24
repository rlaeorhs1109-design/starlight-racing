(() => {
  'use strict';

  // Phase C-1 (3-Device Hybrid Sync) & Phase C-2 (Coop-Linked 1:1 Online Duel)
  // Offline-first localStorage + Firebase RTDB REST API + BroadcastChannel local mirror

  const SYNC_CODE_KEY = 'star_sync_code_v1';
  const SYNC_BACKUP_PREFIX = 'star_sync_backup_';
  const CHAR_CODES_KEY = 'star_char_codes_v1';
  const BOUND_CHAR_CODE_KEY = 'star_bound_char_code';
  const BOUND_CHAR_KEY = 'star_bound_char_key';
  const CHAR_SEEDED_KEY = 'star_char_seeded_v1';
  const SYNC_CHANNEL = 'starlight_sync_v1';
  const DUEL_CHANNEL = 'starlight_duel_v1';
  const CHAR_KEYS = ['porong', 'lumi', 'black'];
  const COOP_PAIR_IDS = ['porong_lumi', 'porong_black', 'lumi_black'];

  function safeParse(raw, fallback) {
    try {
      const v = JSON.parse(raw);
      return v && typeof v === 'object' ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function uniqIds(arr) {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const out = [];
    for (const x of arr) {
      if (x === null || x === undefined || x === '') continue;
      const k = String(x);
      if (seen.has(k)) continue;
      seen.add(k);
      const n = Number(x);
      out.push(Number.isInteger(n) && String(n) === k ? n : k);
    }
    return out;
  }

  const DAILY_DUEL_TICKETS = 3;

  function getKstDateKey(nowMs = Date.now()) {
    return new Date(nowMs + 9 * 3600000).toISOString().slice(0, 10);
  }

  function normalizeProfile(raw) {
    const d = raw && typeof raw === 'object' ? raw : {};
    const owned = uniqIds(d.owned);
    const equipped = Array.isArray(d.equipped)
      ? uniqIds(d.equipped).filter(id => owned.some(o => String(o) === String(id)))
      : [];
    const todayKst = getKstDateKey();
    const savedDate = typeof d.duelTicketDate === 'string' ? d.duelTicketDate.trim() : '';
    const duelTickets = savedDate === todayKst
      ? Math.max(0, Math.floor(Number(d.duelTickets) || 0))
      : DAILY_DUEL_TICKETS;
    return {
      floor: Math.max(1, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(Number(d.floor) || 1))),
      shards: Math.max(0, Math.floor(Number(d.shards) || 0)),
      duelTickets,
      duelTicketDate: todayKst,
      coopClears: Math.max(0, Math.floor(Number(d.coopClears) || 0)),
      owned,
      equipped,
      updatedAt: Number(d.updatedAt) || 0
    };
  }

  function generateCode(len = 6) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function normalizeBackupCode(rawCode) {
    return String(rawCode || '').trim().toUpperCase();
  }

  function generateRoomCode4() {
    return String(1000 + Math.floor(Math.random() * 9000));
  }

  /**
   * Merge rule (Phase C-1):
   * 1) Higher floor/round always wins.
   * 2) On tie, latest updatedAt wins.
   * 3) Unlocks (owned) are unioned so unlocked items are never lost.
   */
  function mergeProfile(localRaw, remoteRaw) {
    const a = normalizeProfile(localRaw);
    const b = normalizeProfile(remoteRaw);
    const preferRemote =
      b.floor > a.floor ||
      (b.floor === a.floor && b.updatedAt > a.updatedAt);
    const win = preferRemote ? b : a;
    const lose = preferRemote ? a : b;
    const mergedOwned = uniqIds([...win.owned, ...lose.owned]);
    const mergedEquipped = uniqIds([...win.equipped, ...lose.equipped]).filter(id => mergedOwned.some(o => String(o) === String(id)));
    return {
      floor: Math.max(a.floor, b.floor),
      shards: Math.max(a.shards, b.shards),
      duelTickets: Math.max(win.duelTickets, lose.duelTickets),
      duelTicketDate: getKstDateKey(),
      coopClears: Math.max(a.coopClears, b.coopClears),
      owned: mergedOwned,
      equipped: mergedEquipped,
      updatedAt: Math.max(a.updatedAt, b.updatedAt, Date.now())
    };
  }

  function mergeSnapshots(localSnap, remoteSnap) {
    const loc = localSnap && typeof localSnap === 'object' ? localSnap : {};
    const rem = remoteSnap && typeof remoteSnap === 'object' ? remoteSnap : {};
    const profiles = {};
    for (const k of CHAR_KEYS) {
      profiles[k] = mergeProfile(loc.profiles && loc.profiles[k], rem.profiles && rem.profiles[k]);
    }
    const coopFloors = {};
    for (const pid of COOP_PAIR_IDS) {
      const lf = Math.max(1, Math.floor(Number(loc.coopFloors && loc.coopFloors[pid] && (loc.coopFloors[pid].floor ?? loc.coopFloors[pid])) || 1));
      const rf = Math.max(1, Math.floor(Number(rem.coopFloors && rem.coopFloors[pid] && (rem.coopFloors[pid].floor ?? rem.coopFloors[pid])) || 1));
      const lt = Number(loc.coopFloors && loc.coopFloors[pid] && loc.coopFloors[pid].updatedAt) || 0;
      const rt = Number(rem.coopFloors && rem.coopFloors[pid] && rem.coopFloors[pid].updatedAt) || 0;
      coopFloors[pid] = {
        floor: Math.max(lf, rf),
        updatedAt: Math.max(lt, rt, Date.now())
      };
    }
    const locBoss = loc.bossRewards || {};
    const remBoss = rem.bossRewards || {};
    const bossRewards = {
      blueprints: Math.max(Number(locBoss.blueprints) || 0, Number(remBoss.blueprints) || 0),
      vehicleCoupons: Math.max(Number(locBoss.vehicleCoupons) || 0, Number(remBoss.vehicleCoupons) || 0),
      customParts: Math.max(Number(locBoss.customParts) || 0, Number(remBoss.customParts) || 0)
    };
    return {
      version: 'm30-sync-v1',
      updatedAt: Math.max(Number(loc.updatedAt) || 0, Number(rem.updatedAt) || 0, Date.now()),
      profiles,
      coopFloors,
      bossRewards
    };
  }

  class StarlightSyncManager {
    constructor(opts) {
      this.storage = opts.storage;
      this.getDbUrl = opts.getDbUrl || (() => '');
      this.onMerged = opts.onMerged || (() => {});
      this.onStatus = opts.onStatus || (() => {});
      this.deviceId = this._ensureDeviceId();
      this.syncCode = this._ensureSyncCode();
      this.charCodes = this._loadCharCodes();
      this.boundCharKey = this._loadBoundCharKey();
      this.boundCode = normalizeBackupCode(this.storage.getItem(BOUND_CHAR_CODE_KEY) || '');
      this.seeded = this.storage.getItem(CHAR_SEEDED_KEY) === '1' || CHAR_KEYS.every(k => /^[A-Z0-9]{6,8}$/.test(this.charCodes[k] || ''));
      this.lastSyncAt = 0;
      this.lastSyncMode = 'local';
      this._bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(SYNC_CHANNEL) : null;
      if (this._bc) {
        this._bc.onmessage = (ev) => {
          const msg = ev && ev.data;
          if (!msg || msg.deviceId === this.deviceId) return;
          if (msg.type === 'sync_push' && normalizeBackupCode(msg.code) === normalizeBackupCode(this.syncCode) && msg.snapshot) {
            this.applyMergedSnapshot(msg.snapshot);
          }
        };
      }
    }

    _ensureDeviceId() {
      let id = this.storage.getItem('star_device_id_v1');
      if (!id) {
        id = 'dev_' + generateCode(8).toLowerCase();
        this.storage.setItem('star_device_id_v1', id);
      }
      return id;
    }

    _ensureSyncCode() {
      let code = (this.storage.getItem(SYNC_CODE_KEY) || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{6,8}$/.test(code)) {
        code = generateCode(6);
        this.storage.setItem(SYNC_CODE_KEY, code);
      }
      return code;
    }

    _loadCharCodes() {
      const raw = safeParse(this.storage.getItem(CHAR_CODES_KEY), {});
      const out = {};
      for (const k of CHAR_KEYS) {
        const c = normalizeBackupCode(raw && raw[k]);
        if (/^[A-Z0-9]{6,8}$/.test(c)) out[k] = c;
      }
      return out;
    }

    _saveCharCodes(map) {
      const clean = {};
      for (const k of CHAR_KEYS) {
        const c = normalizeBackupCode(map && map[k]);
        if (/^[A-Z0-9]{6,8}$/.test(c)) clean[k] = c;
      }
      this.charCodes = clean;
      this.storage.setItem(CHAR_CODES_KEY, JSON.stringify(clean));
      return clean;
    }

    _loadBoundCharKey() {
      const k = String(this.storage.getItem(BOUND_CHAR_KEY) || '').trim();
      return CHAR_KEYS.includes(k) ? k : '';
    }

    _charMetaPath(charKey) {
      return `starlight_sync/char_meta/${charKey}`;
    }

    _charCodePath(code) {
      return `starlight_sync/char_codes/${normalizeBackupCode(code)}`;
    }

    _charDataPath(charKey) {
      return `starlight_sync/char_data/${charKey}`;
    }

    async ensureFixedCharCodes() {
      const codes = { ...this.charCodes };
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      for (const k of CHAR_KEYS) {
        let code = normalizeBackupCode(codes[k] || '');
        const metaCodeUrl = this._rtdbEndpoint(`${this._charMetaPath(k)}/code`);
        if (online && metaCodeUrl) {
          try {
            const res = await fetch(metaCodeUrl, { cache: 'no-store' });
            if (res.ok) {
              const remoteCode = normalizeBackupCode(await res.json());
              if (/^[A-Z0-9]{6,8}$/.test(remoteCode)) {
                code = remoteCode;
              }
            }
          } catch (_) {}
        }
        if (!/^[A-Z0-9]{6,8}$/.test(code)) {
          code = generateCode(6);
        }
        codes[k] = code;
        if (online && metaCodeUrl) {
          const now = Date.now();
          const codeUrl = this._rtdbEndpoint(this._charCodePath(code));
          try {
            await fetch(metaCodeUrl, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(code)
            });
            if (codeUrl) {
              await fetch(codeUrl, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ charKey: k, createdAt: now })
              });
            }
          } catch (_) {}
        }
      }
      this._saveCharCodes(codes);
      return { ...this.charCodes };
    }

    async syncCharacter(charKey) {
      if (!CHAR_KEYS.includes(charKey)) return { ok: false, reason: 'invalid_char' };
      const localProf = normalizeProfile(safeParse(this.storage.getItem('star_profile_' + charKey), {}));
      const url = this._rtdbEndpoint(this._charDataPath(charKey));
      if (!url) {
        return { ok: false, mode: 'local_unconfigured', charKey, profile: localProf };
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, mode: 'local_offline', charKey, profile: localProf };
      }
      let remoteProf = null;
      try {
        const gRes = await fetch(url, { cache: 'no-store' });
        if (gRes.ok) {
          const d = await gRes.json();
          if (d && typeof d === 'object') remoteProf = d;
        }
      } catch (_) {}
      const merged = remoteProf ? mergeProfile(localProf, remoteProf) : { ...localProf, updatedAt: Math.max(localProf.updatedAt, Date.now()) };
      this.storage.setItem('star_profile_' + charKey, JSON.stringify(merged));
      try {
        const pRes = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(merged)
        });
        if (!pRes.ok) {
          return { ok: false, mode: 'local_upload_failed', httpStatus: pRes.status, charKey, profile: merged };
        }
        this.lastSyncAt = Date.now();
        this.lastSyncMode = 'rtdb';
        this.onMerged(this.getLocalSnapshot());
        return { ok: true, mode: 'rtdb', httpStatus: pRes.status, charKey, profile: merged };
      } catch (err) {
        return { ok: false, mode: 'local_upload_failed', httpStatus: 0, charKey, profile: merged, error: String(err) };
      }
    }

    async seedAllFixedCharacters() {
      const charCodes = await this.ensureFixedCharCodes();
      const results = {};
      let allOk = true;
      for (const k of CHAR_KEYS) {
        const r = await this.syncCharacter(k);
        results[k] = r;
        if (!r.ok) allOk = false;
      }
      const cloudRes = await this.pushToCloud();
      if (allOk || cloudRes.ok) {
        this.seeded = true;
        this.storage.setItem(CHAR_SEEDED_KEY, '1');
      }
      this.lastSyncAt = Date.now();
      return { ok: allOk && cloudRes.ok, charCodes, results, cloud: cloudRes, lastSyncAt: this.lastSyncAt };
    }

    async bindByCharCode(rawCode) {
      const code = normalizeBackupCode(rawCode);
      if (!/^[A-Z0-9]{6,8}$/.test(code)) return { ok: false, matched: false };
      let charKey = '';
      for (const k of CHAR_KEYS) {
        if (normalizeBackupCode(this.charCodes[k] || '') === code) {
          charKey = k;
          break;
        }
      }
      const codeUrl = this._rtdbEndpoint(this._charCodePath(code));
      if (!charKey && codeUrl && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        try {
          const res = await fetch(codeUrl, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            if (data && CHAR_KEYS.includes(data.charKey)) {
              charKey = data.charKey;
            }
          }
        } catch (_) {}
      }
      if (!charKey) return { ok: false, matched: false };
      this.boundCharKey = charKey;
      this.boundCode = code;
      this.storage.setItem(BOUND_CHAR_KEY, charKey);
      this.storage.setItem(BOUND_CHAR_CODE_KEY, code);
      this._saveCharCodes({ ...this.charCodes, [charKey]: code });
      const syncRes = await this.syncCharacter(charKey);
      return { ok: true, matched: true, boundCharKey: charKey, boundCode: code, syncRes };
    }

    async syncBoundOrActive(activeCharKey) {
      const target = this.boundCharKey || (CHAR_KEYS.includes(activeCharKey) ? activeCharKey : '');
      if (target) {
        await this.syncCharacter(target);
      }
      return this.pushToCloud();
    }

    flushOnExit(activeCharKey) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
      const targets = this.boundCharKey
        ? [this.boundCharKey]
        : (CHAR_KEYS.includes(activeCharKey) ? [activeCharKey] : CHAR_KEYS);
      let dispatched = false;
      for (const k of targets) {
        const url = this._rtdbEndpoint(this._charDataPath(k));
        if (!url) continue;
        const prof = normalizeProfile(safeParse(this.storage.getItem('star_profile_' + k), {}));
        prof.updatedAt = Math.max(prof.updatedAt, Date.now());
        this.storage.setItem('star_profile_' + k, JSON.stringify(prof));
        try {
          fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(prof),
            keepalive: true
          }).catch(() => {});
          dispatched = true;
        } catch (_) {}
      }
      const snapUrl = this._rtdbEndpoint(this._syncPath(this.syncCode));
      if (snapUrl) {
        const snap = this.getLocalSnapshot();
        this.storage.setItem(SYNC_BACKUP_PREFIX + this.syncCode, JSON.stringify(snap));
        try {
          fetch(snapUrl, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(snap),
            keepalive: true
          }).catch(() => {});
          dispatched = true;
        } catch (_) {}
      }
      if (dispatched) this.lastSyncAt = Date.now();
      return dispatched;
    }

    getSyncMeta() {
      return {
        seeded: !!this.seeded,
        charCodes: { ...this.charCodes },
        boundCharKey: this.boundCharKey || '',
        boundCode: this.boundCode || '',
        lastSyncAt: this.lastSyncAt || 0
      };
    }

    getLocalSnapshot() {
      const profiles = {};
      for (const k of CHAR_KEYS) {
        profiles[k] = normalizeProfile(safeParse(this.storage.getItem('star_profile_' + k), {}));
      }
      const coopFloors = {};
      for (const pid of COOP_PAIR_IDS) {
        const raw = safeParse(this.storage.getItem('star_coop_' + pid), {});
        coopFloors[pid] = {
          floor: Math.max(1, Math.floor(Number(raw.floor) || 1)),
          updatedAt: Number(raw.updatedAt) || 0
        };
      }
      const bossRewards = safeParse(this.storage.getItem('star_boss_rewards'), {});
      return {
        version: 'm30-sync-v1',
        updatedAt: Date.now(),
        deviceId: this.deviceId,
        profiles,
        coopFloors,
        bossRewards: {
          blueprints: Math.max(0, Math.floor(Number(bossRewards.blueprints) || 0)),
          vehicleCoupons: Math.max(0, Math.floor(Number(bossRewards.vehicleCoupons) || 0)),
          customParts: Math.max(0, Math.floor(Number(bossRewards.customParts) || 0))
        }
      };
    }

    writeSnapshotToLocal(snap) {
      if (!snap || !snap.profiles) return;
      for (const k of CHAR_KEYS) {
        if (snap.profiles[k]) {
          const clean = normalizeProfile(snap.profiles[k]);
          this.storage.setItem('star_profile_' + k, JSON.stringify(clean));
        }
      }
      if (snap.coopFloors) {
        for (const pid of COOP_PAIR_IDS) {
          if (snap.coopFloors[pid]) {
            const f = Math.max(1, Math.floor(Number(snap.coopFloors[pid].floor ?? snap.coopFloors[pid]) || 1));
            const u = Number(snap.coopFloors[pid].updatedAt) || Date.now();
            this.storage.setItem('star_coop_' + pid, JSON.stringify({ floor: f, updatedAt: u }));
          }
        }
      }
      if (snap.bossRewards) {
        this.storage.setItem('star_boss_rewards', JSON.stringify(snap.bossRewards));
      }
    }

    applyMergedSnapshot(remoteSnap) {
      const localSnap = this.getLocalSnapshot();
      const merged = mergeSnapshots(localSnap, remoteSnap);
      this.writeSnapshotToLocal(merged);
      this.lastSyncAt = Date.now();
      this.onMerged(merged);
      return merged;
    }

    _syncPath(code) {
      return `starlight_sync/${normalizeBackupCode(code)}`;
    }

    _rtdbEndpoint(path) {
      const base = (this.getDbUrl() || '').trim().replace(/\/+$/, '');
      if (!base || !/^https?:\/\//.test(base)) return null;
      return `${base}/${path.replace(/^\/+/, '')}.json`;
    }

    async pushToCloud(codeOverride) {
      const code = normalizeBackupCode(codeOverride || this.syncCode);
      if (!/^[A-Z0-9]{6,8}$/.test(code)) {
        return { ok: false, localSaved: false, mode: 'invalid_code', httpStatus: 0, reason: '코드는 6~8자리 영문/숫자여야 해요.' };
      }
      let snap = this.getLocalSnapshot();
      const url = this._rtdbEndpoint(this._syncPath(code));
      if (!url) {
        this.storage.setItem(SYNC_BACKUP_PREFIX + code, JSON.stringify(snap));
        if (this._bc) {
          try { this._bc.postMessage({ type: 'sync_push', deviceId: this.deviceId, code, snapshot: snap }); } catch (_) {}
        }
        this.lastSyncMode = 'local_unconfigured';
        this.lastSyncAt = Date.now();
        const reason = 'Firebase RTDB URL 미설정';
        this.onStatus({ mode: 'local_unconfigured', code, httpStatus: 0, reason, updatedAt: this.lastSyncAt });
        return {
          ok: false,
          localSaved: true,
          mode: 'local_unconfigured',
          httpStatus: 0,
          code,
          reason: '로컬에만 저장됨 (Firebase RTDB 미설정 — 다른 기기 복구 불가)',
          snapshot: snap
        };
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        this.storage.setItem(SYNC_BACKUP_PREFIX + code, JSON.stringify(snap));
        this.lastSyncMode = 'local_offline';
        this.lastSyncAt = Date.now();
        const reason = '오프라인 상태';
        this.onStatus({ mode: 'local_offline', code, httpStatus: 0, reason, updatedAt: this.lastSyncAt });
        return {
          ok: false,
          localSaved: true,
          mode: 'local_offline',
          httpStatus: 0,
          code,
          reason: '로컬에만 저장됨 (오프라인 — 다른 기기 복구 불가)',
          snapshot: snap
        };
      }
      try {
        // Pull -> Merge -> Local Save -> Push (prevent stale overwrite)
        try {
          const pullRes = await fetch(url, { cache: 'no-store' });
          if (pullRes.ok) {
            const remoteData = await pullRes.json();
            if (remoteData && remoteData.profiles) {
              snap = mergeSnapshots(snap, remoteData);
              this.writeSnapshotToLocal(snap);
              this.onMerged(snap);
            }
          }
        } catch (_) {}
        snap.updatedAt = Math.max(Number(snap.updatedAt) || 0, Date.now());
        this.storage.setItem(SYNC_BACKUP_PREFIX + code, JSON.stringify(snap));
        if (this._bc) {
          try { this._bc.postMessage({ type: 'sync_push', deviceId: this.deviceId, code, snapshot: snap }); } catch (_) {}
        }
        const res = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(snap)
        });
        if (!res.ok) {
          const detail = res.status === 401
            ? '인증 필요 (HTTP 401)'
            : res.status === 403
            ? '권한 거부 / DB 보안 규칙 확인 (HTTP 403)'
            : res.status === 404
            ? 'DB 경로 없음 (HTTP 404)'
            : `HTTP ${res.status}`;
          this.lastSyncMode = 'local_upload_failed';
          this.lastSyncAt = Date.now();
          this.onStatus({ mode: 'local_upload_failed', code, httpStatus: res.status, reason: detail, updatedAt: this.lastSyncAt });
          return {
            ok: false,
            localSaved: true,
            mode: 'local_upload_failed',
            httpStatus: res.status,
            code,
            reason: `로컬에만 저장됨 (서버 업로드 실패: ${detail} — 다른 기기 복구 불가)`,
            snapshot: snap
          };
        }
        this.lastSyncMode = 'rtdb';
        this.lastSyncAt = Date.now();
        this.onStatus({ mode: 'rtdb', code, httpStatus: res.status, updatedAt: this.lastSyncAt });
        return { ok: true, localSaved: true, mode: 'rtdb', httpStatus: res.status, code, snapshot: snap };
      } catch (err) {
        const detail = `네트워크 오류 (${err && err.message ? err.message : '연결 실패'})`;
        this.lastSyncMode = 'local_upload_failed';
        this.lastSyncAt = Date.now();
        this.onStatus({ mode: 'local_upload_failed', code, httpStatus: 0, reason: detail, error: String(err), updatedAt: this.lastSyncAt });
        return {
          ok: false,
          localSaved: true,
          mode: 'local_upload_failed',
          httpStatus: 0,
          code,
          reason: `로컬에만 저장됨 (서버 업로드 실패: ${detail} — 다른 기기 복구 불가)`,
          snapshot: snap
        };
      }
    }

    async fetchBackupByCode(rawCode) {
      const code = normalizeBackupCode(rawCode);
      if (!/^[A-Z0-9]{6,8}$/.test(code)) {
        return { ok: false, httpStatus: 0, errorKind: 'invalid_code', reason: '코드는 6~8자리 영문/숫자여야 해요.' };
      }
      const localRaw = this.storage.getItem(SYNC_BACKUP_PREFIX + code);
      const localParsed = localRaw ? safeParse(localRaw, null) : null;
      const hasLocal = !!(localParsed && localParsed.profiles);

      const url = this._rtdbEndpoint(this._syncPath(code));
      if (!url) {
        if (hasLocal) {
          return { ok: true, source: 'local', httpStatus: 0, code, snapshot: localParsed };
        }
        return {
          ok: false,
          httpStatus: 0,
          errorKind: 'unconfigured',
          reason: 'Firebase RTDB URL이 미설정 상태라 다른 기기 백업을 조회할 수 없어요. (현재 기기 로컬에도 없음)'
        };
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (hasLocal) {
          return { ok: true, source: 'local', httpStatus: 0, code, snapshot: localParsed };
        }
        return {
          ok: false,
          httpStatus: 0,
          errorKind: 'offline',
          reason: '오프라인 상태라 서버에서 백업을 조회할 수 없어요.'
        };
      }
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.status === 401) {
          return {
            ok: false,
            httpStatus: 401,
            errorKind: 'unauthorized_401',
            reason: 'Firebase RTDB 인증이 필요해요. (HTTP 401 — 인증 설정 또는 읽기 규칙 확인)'
          };
        }
        if (res.status === 403) {
          return {
            ok: false,
            httpStatus: 403,
            errorKind: 'forbidden_403',
            reason: 'Firebase RTDB 접근 권한이 거부되었어요. (HTTP 403 — DB 보안 규칙 확인 필요)'
          };
        }
        if (res.status === 404) {
          return {
            ok: false,
            httpStatus: 404,
            errorKind: 'not_found_404',
            reason: `Firebase RTDB 경로를 찾을 수 없어요. (HTTP 404 — databaseURL 또는 코드 ${code} 확인)`
          };
        }
        if (!res.ok) {
          return {
            ok: false,
            httpStatus: res.status,
            errorKind: 'http_error',
            reason: `서버 백업 조회에 실패했어요. (HTTP ${res.status})`
          };
        }
        const data = await res.json();
        if (data && data.profiles) {
          return { ok: true, source: 'rtdb', httpStatus: res.status, code, snapshot: data };
        }
        if (hasLocal) {
          return { ok: true, source: 'local', httpStatus: res.status, code, snapshot: localParsed };
        }
        return {
          ok: false,
          httpStatus: 404,
          errorKind: 'not_found_404',
          reason: `서버에 코드(${code}) 백업 데이터가 존재하지 않아요. (HTTP 404 — 미존재)`
        };
      } catch (err) {
        if (hasLocal) {
          return { ok: true, source: 'local', httpStatus: 0, code, snapshot: localParsed };
        }
        return {
          ok: false,
          httpStatus: 0,
          errorKind: 'network',
          reason: `네트워크 오류로 서버 백업을 조회하지 못했어요. (${err && err.message ? err.message : '연결 실패'})`
        };
      }
    }

    async restoreFromCode(rawCode, confirmed = false) {
      const fetched = await this.fetchBackupByCode(rawCode);
      if (!fetched.ok) return fetched;
      if (!confirmed) {
        return { ok: false, needsConfirm: true, code: fetched.code, preview: fetched.snapshot };
      }
      const merged = this.applyMergedSnapshot(fetched.snapshot);
      this.syncCode = fetched.code;
      this.storage.setItem(SYNC_CODE_KEY, this.syncCode);
      await this.pushToCloud(this.syncCode);
      return { ok: true, code: fetched.code, source: fetched.source, merged };
    }

    getState() {
      return {
        deviceId: this.deviceId,
        syncCode: this.syncCode,
        lastSyncAt: this.lastSyncAt,
        lastSyncMode: this.lastSyncMode,
        rtdbConfigured: !!this._rtdbEndpoint('ping'),
        syncMeta: this.getSyncMeta()
      };
    }
  }

  class StarlightDuelManager {
    constructor(opts) {
      this.storage = opts.storage;
      this.getDbUrl = opts.getDbUrl || (() => '');
      this.onFallbackGhost = opts.onFallbackGhost || (() => {});
      this.onOpponentUpdate = opts.onOpponentUpdate || (() => {});
      this.active = false;
      this.mode = 'none'; // 'ranked' | 'friendly' | 'ghost'
      this.roomCode = null;
      this.role = 'host'; // 'host' | 'guest'
      this.opponent = {
        charIdx: 1,
        vehicleId: 'runner',
        x: 1.4,
        targetX: 1.4,
        jumpT: 0,
        targetJumpT: 0,
        score: 0,
        travel: 0,
        targetTravel: 0,
        finished: false,
        lastSeen: 0,
        isGhost: false,
        name: '상대'
      };
      this._syncTimer = 0;
      this._lastPushMs = 0;
      this._fallbackTriggered = false;
      this._bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(DUEL_CHANNEL) : null;
      if (this._bc) {
        this._bc.onmessage = (ev) => {
          const msg = ev && ev.data;
          if (!msg || !this.active || msg.roomCode !== this.roomCode || msg.role === this.role) return;
          if (msg.type === 'duel_state' && msg.payload) {
            this._ingestOpponent(msg.payload);
          }
        };
      }
    }

    _rtdbEndpoint(path) {
      const base = (this.getDbUrl() || '').trim().replace(/\/+$/, '');
      if (!base || !/^https?:\/\//.test(base)) return null;
      return `${base}/${path.replace(/^\/+/, '')}.json`;
    }

    createRankedRoom(hostCharIdx, hostTickets, vehicleId) {
      if ((Number(hostTickets) || 0) < 1) {
        return {
          ok: false,
          reason: '대결 티켓이 없어요! 협동 모드에서 2층을 클리어하면 티켓 +1을 획득해요.'
        };
      }
      const code = generateRoomCode4();
      this.startSession({
        mode: 'ranked',
        roomCode: code,
        role: 'host',
        opponentCharIdx: hostCharIdx === 0 ? 1 : 0,
        vehicleId: vehicleId || 'runner',
        isGhost: false
      });
      return { ok: true, roomCode: code, mode: 'ranked' };
    }

    joinRoom(rawCode, myCharIdx, vehicleId, mode = 'ranked') {
      const code = String(rawCode || '').trim();
      if (!/^\d{4}$/.test(code)) {
        return { ok: false, reason: '4자리 숫자 방 코드를 입력해 주세요.' };
      }
      this.startSession({
        mode,
        roomCode: code,
        role: 'guest',
        opponentCharIdx: myCharIdx === 0 ? 1 : 0,
        vehicleId: vehicleId || 'runner',
        isGhost: false
      });
      return { ok: true, roomCode: code, mode };
    }

    startFriendlyOrGhost(mode, myCharIdx, vehicleId) {
      const m = mode === 'friendly' ? 'friendly' : 'ghost';
      this.startSession({
        mode: m,
        roomCode: m === 'friendly' ? generateRoomCode4() : 'GHOST',
        role: 'host',
        opponentCharIdx: myCharIdx === 0 ? 1 : (myCharIdx === 1 ? 2 : 0),
        vehicleId: vehicleId || 'runner',
        isGhost: m === 'ghost'
      });
      return { ok: true, roomCode: this.roomCode, mode: m };
    }

    startSession(cfg) {
      this.stop();
      this.active = true;
      this.mode = cfg.mode || 'ghost';
      this.roomCode = cfg.roomCode || 'GHOST';
      this.role = cfg.role || 'host';
      this._fallbackTriggered = false;
      const now = Date.now();
      this.opponent = {
        charIdx: cfg.opponentCharIdx ?? 1,
        vehicleId: cfg.vehicleId || 'runner',
        x: 1.4,
        targetX: 1.4,
        jumpT: 0,
        targetJumpT: 0,
        score: 0,
        travel: 0,
        targetTravel: 0,
        finished: false,
        lastSeen: now,
        isGhost: !!cfg.isGhost,
        name: cfg.isGhost ? '고스트' : '상대'
      };
      if (!this.opponent.isGhost) {
        this._syncTimer = setInterval(() => this._pollOpponent(), 150);
      }
    }

    _ingestOpponent(p) {
      this.opponent.targetX = Number.isFinite(Number(p.x)) ? Number(p.x) : this.opponent.targetX;
      this.opponent.targetJumpT = Number.isFinite(Number(p.jumpT)) ? Number(p.jumpT) : 0;
      this.opponent.score = Math.max(0, Math.floor(Number(p.score) || 0));
      this.opponent.targetTravel = Number.isFinite(Number(p.travel)) ? Number(p.travel) : this.opponent.targetTravel;
      if (p.charIdx != null) this.opponent.charIdx = Number(p.charIdx);
      if (p.vehicleId) this.opponent.vehicleId = String(p.vehicleId);
      this.opponent.finished = !!p.finished;
      this.opponent.lastSeen = Date.now();
      this.opponent.isGhost = false;
      this.onOpponentUpdate(this.opponent);
    }

    async _pollOpponent() {
      if (!this.active || this.opponent.isGhost) return;
      const now = Date.now();
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      const otherRole = this.role === 'host' ? 'guest' : 'host';
      const url = this._rtdbEndpoint(`starlight_duels/${this.roomCode}/${otherRole}`);
      if (url && online) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            if (data && typeof data === 'object' && data.ts) {
              this._ingestOpponent(data);
              return;
            }
          }
        } catch (_) {}
      }
      // Disconnect / offline fallback after 3.5s without live opponent heartbeat
      if (!online || (now - this.opponent.lastSeen > 3500)) {
        if (!this._fallbackTriggered) {
          this._fallbackTriggered = true;
          this.opponent.isGhost = true;
          this.opponent.name = '고스트';
          this.onFallbackGhost(!online ? 'offline' : 'timeout');
        }
      }
    }

    pushLocalState(payload) {
      if (!this.active) return;
      const now = Date.now();
      if (now - this._lastPushMs < 140) return; // 100~200ms cadence
      this._lastPushMs = now;
      const body = { ...payload, ts: now };
      if (this._bc && !this.opponent.isGhost) {
        try { this._bc.postMessage({ type: 'duel_state', roomCode: this.roomCode, role: this.role, payload: body }); } catch (_) {}
      }
      const url = this._rtdbEndpoint(`starlight_duels/${this.roomCode}/${this.role}`);
      if (url && !this.opponent.isGhost && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }).catch(() => {});
      }
    }

    step(dt, elapsed, playerTravel, playerScore, duration) {
      if (!this.active) return;
      const alpha = Math.min(1, dt * 10);
      if (this.opponent.isGhost) {
        // Smooth deterministic ghost AI pacing
        const targetX = Math.sin(elapsed * 1.45 + 0.7) * 2.1;
        this.opponent.x += (targetX - this.opponent.x) * alpha;
        this.opponent.jumpT = (elapsed % 4.2) < 0.55 ? ((elapsed % 4.2) / 0.55) : 0;
        const expectedTravel = Math.max(0, playerTravel * 0.96 + Math.sin(elapsed * 0.9) * 3.5);
        this.opponent.travel += (expectedTravel - this.opponent.travel) * alpha;
        const targetGhostScore = Math.max(0, Math.floor((elapsed / Math.max(1, duration)) * Math.max(160, playerScore * 0.92 + 50) / 10) * 10);
        if (targetGhostScore > this.opponent.score) this.opponent.score = targetGhostScore;
      } else {
        this.opponent.x += (this.opponent.targetX - this.opponent.x) * alpha;
        this.opponent.jumpT += (this.opponent.targetJumpT - this.opponent.jumpT) * alpha;
        this.opponent.travel += (this.opponent.targetTravel - this.opponent.travel) * alpha;
      }
    }

    evaluateResult(myScore, myFinished) {
      const oppScore = this.opponent.score;
      const oppFinished = this.opponent.isGhost ? true : (this.opponent.finished || this.opponent.travel >= 200);
      let outcome = 'draw';
      if (myFinished && !oppFinished) outcome = 'win';
      else if (!myFinished && oppFinished) outcome = 'lose';
      else if (myScore > oppScore) outcome = 'win';
      else if (myScore < oppScore) outcome = 'lose';
      // +1 floor cap on victory
      const floorReward = outcome === 'win' ? 1 : 0;
      return {
        outcome,
        myScore,
        oppScore,
        myFinished: !!myFinished,
        oppFinished: !!oppFinished,
        floorReward,
        wasGhostFallback: this._fallbackTriggered || this.mode === 'ghost',
        mode: this.mode,
        roomCode: this.roomCode
      };
    }

    stop() {
      if (this._syncTimer) {
        clearInterval(this._syncTimer);
        this._syncTimer = 0;
      }
      this.active = false;
    }

    getSnapshot() {
      return {
        active: this.active,
        mode: this.mode,
        roomCode: this.roomCode,
        role: this.role,
        fallbackTriggered: this._fallbackTriggered,
        opponent: { ...this.opponent }
      };
    }
  }

  window.StarlightSyncManager = StarlightSyncManager;
  window.StarlightDuelManager = StarlightDuelManager;
  window.StarlightSyncMerge = { mergeProfile, mergeSnapshots, getKstDateKey, DAILY_DUEL_TICKETS };
})();
