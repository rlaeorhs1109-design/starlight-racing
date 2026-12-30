(() => {
  'use strict';

  // Self-contained glTF 2.0 (.glb) WebGL 1.0 skinned & textured renderer
  // Designed for STARLIGHT RACING external Blender GLB replacement slots (zero external CDN dependencies).

  function buildSkinVs(maxBones) {
    return `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUv;
    attribute vec4 aJoints;
    attribute vec4 aWeights;
    uniform mat4 uBones[${maxBones}];
    uniform mat4 uModel;
    uniform mat4 uViewProj;
    varying vec3 vN;
    varying vec3 vW;
    varying vec2 vUv;
    void main() {
      mat4 skin =
        aWeights.x * uBones[int(aJoints.x)] +
        aWeights.y * uBones[int(aJoints.y)] +
        aWeights.z * uBones[int(aJoints.z)] +
        aWeights.w * uBones[int(aJoints.w)];
      vec4 p = skin * vec4(aPos, 1.0);
      vec4 w = uModel * p;
      vW = w.xyz;
      vN = mat3(uModel) * mat3(skin) * aNorm;
      vUv = aUv;
      gl_Position = uViewProj * w;
    }
  `;
  }

  const GLB_STATIC_VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUv;
    uniform mat4 uModel;
    uniform mat4 uViewProj;
    varying vec3 vN;
    varying vec3 vW;
    varying vec2 vUv;
    void main() {
      vec4 w = uModel * vec4(aPos, 1.0);
      vW = w.xyz;
      vN = mat3(uModel) * aNorm;
      vUv = aUv;
      gl_Position = uViewProj * w;
    }
  `;

  const GLB_FS = `
    precision mediump float;
    uniform sampler2D uTex;
    uniform float uHasTex;
    uniform vec4 uBaseColor;
    uniform vec3 uLightDir;
    varying vec3 vN;
    varying vec3 vW;
    varying vec2 vUv;
    void main() {
      vec4 tex = uHasTex > 0.5 ? texture2D(uTex, vUv) : vec4(1.0);
      vec3 base = tex.rgb * uBaseColor.rgb;
      float ndl = max(dot(normalize(vN), normalize(uLightDir)), 0.0);
      float rim = pow(1.0 - max(dot(normalize(vN), vec3(0.0, 0.25, 0.96)), 0.0), 2.5) * 0.14;
      float shade = 0.68 + 0.34 * ndl;
      vec3 col = base * shade + vec3(rim);
      float fog = smoothstep(26.0, 68.0, length(vW - vec3(0.0, 3.0, 9.0)));
      col = mix(col, vec3(0.68, 0.80, 0.95), fog * 0.24);
      gl_FragColor = vec4(col, tex.a * uBaseColor.a);
    }
  `;

  const GLB_PROP_FS = `
    precision mediump float;
    uniform sampler2D uTex;
    uniform float uHasTex;
    uniform vec4 uBaseColor;
    uniform vec3 uTint;
    uniform vec3 uEmissive;
    uniform vec3 uLightDir;
    varying vec3 vN;
    varying vec3 vW;
    varying vec2 vUv;
    void main() {
      vec4 tex = uHasTex > 0.5 ? texture2D(uTex, vUv) : vec4(1.0);
      vec3 base = tex.rgb * uBaseColor.rgb * uTint;
      vec3 nN = normalize(vN);
      float ndl = max(dot(nN, normalize(uLightDir)), 0.0);
      float backNdl = max(dot(-nN, normalize(uLightDir)), 0.0);
      float rim = pow(1.0 - max(dot(nN, vec3(0.0, 0.25, 0.96)), 0.0), 2.2) * 0.20;
      float shade = 0.62 + 0.36 * max(ndl, backNdl * 0.55);
      vec3 col = base * shade + uEmissive + vec3(rim) * uTint;
      float fog = smoothstep(26.0, 68.0, length(vW - vec3(0.0, 3.0, 9.0)));
      col = mix(col, vec3(0.68, 0.80, 0.95), fog * 0.20);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a * uBaseColor.a);
    }
  `;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error('GLB shader compile error: ' + gl.getShaderInfoLog(s));
    }
    return s;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('GLB program link error: ' + gl.getProgramInfoLog(p));
    }
    return p;
  }

  // Column-major 4x4 matrix math (Float32Array)
  function m4Identity(out) {
    out.fill(0);
    out[0] = out[5] = out[10] = out[15] = 1;
    return out;
  }

  function m4Mul(out, a, b) {
    const a00=a[0],a01=a[1],a02=a[2],a03=a[3],a10=a[4],a11=a[5],a12=a[6],a13=a[7],
          a20=a[8],a21=a[9],a22=a[10],a23=a[11],a30=a[12],a31=a[13],a32=a[14],a33=a[15];
    for (let c = 0; c < 4; c++) {
      const b0=b[c*4],b1=b[c*4+1],b2=b[c*4+2],b3=b[c*4+3];
      out[c*4]   = a00*b0 + a10*b1 + a20*b2 + a30*b3;
      out[c*4+1] = a01*b0 + a11*b1 + a21*b2 + a31*b3;
      out[c*4+2] = a02*b0 + a12*b1 + a22*b2 + a32*b3;
      out[c*4+3] = a03*b0 + a13*b1 + a23*b2 + a33*b3;
    }
    return out;
  }

  function m4FromTRS(out, t, q, s) {
    const x=q[0],y=q[1],z=q[2],w=q[3];
    const x2=x+x,y2=y+y,z2=z+z;
    const xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
    const sx=s[0],sy=s[1],sz=s[2];
    out[0]=(1-(yy+zz))*sx; out[1]=(xy+wz)*sx; out[2]=(xz-wy)*sx; out[3]=0;
    out[4]=(xy-wz)*sy; out[5]=(1-(xx+zz))*sy; out[6]=(yz+wx)*sy; out[7]=0;
    out[8]=(xz+wy)*sz; out[9]=(yz-wx)*sz; out[10]=(1-(xx+yy))*sz; out[11]=0;
    out[12]=t[0]; out[13]=t[1]; out[14]=t[2]; out[15]=1;
    return out;
  }

  function m4Invert(out, m) {
    const a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],
          a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15];
    const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,
          b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,
          b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,
          b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
    let det=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;
    if (!det) return m4Identity(out);
    det = 1.0 / det;
    out[0]=(a11*b11-a12*b10+a13*b09)*det; out[1]=(a02*b10-a01*b11-a03*b09)*det;
    out[2]=(a31*b05-a32*b04+a33*b03)*det; out[3]=(a22*b04-a21*b05-a23*b03)*det;
    out[4]=(a12*b08-a10*b11-a13*b07)*det; out[5]=(a00*b11-a02*b08+a03*b07)*det;
    out[6]=(a32*b02-a30*b05-a33*b01)*det; out[7]=(a20*b05-a22*b02+a23*b01)*det;
    out[8]=(a10*b10-a11*b08+a13*b06)*det; out[9]=(a01*b08-a00*b10-a03*b06)*det;
    out[10]=(a30*b04-a31*b02+a33*b00)*det; out[11]=(a21*b02-a20*b04-a23*b00)*det;
    out[12]=(a11*b07-a10*b09-a12*b06)*det; out[13]=(a00*b09-a01*b07+a02*b06)*det;
    out[14]=(a31*b01-a30*b03-a32*b00)*det; out[15]=(a20*b03-a21*b01+a22*b00)*det;
    return out;
  }

  function quatSlerp(out, a, b, t) {
    let ax=a[0],ay=a[1],az=a[2],aw=a[3];
    let bx=b[0],by=b[1],bz=b[2],bw=b[3];
    let dot = ax*bx + ay*by + az*bz + aw*bw;
    if (dot < 0) { dot = -dot; bx = -bx; by = -by; bz = -bz; bw = -bw; }
    let s0, s1;
    if (1 - dot > 0.0005) {
      const om = Math.acos(Math.min(1, dot));
      const sinOm = Math.sin(om);
      s0 = Math.sin((1 - t) * om) / sinOm;
      s1 = Math.sin(t * om) / sinOm;
    } else {
      s0 = 1 - t;
      s1 = t;
    }
    out[0]=s0*ax+s1*bx; out[1]=s0*ay+s1*by; out[2]=s0*az+s1*bz; out[3]=s0*aw+s1*bw;
    const len = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
    out[0]/=len; out[1]/=len; out[2]/=len; out[3]/=len;
    return out;
  }

  const COMP_MAP = {
    5120: [Int8Array, 1],
    5121: [Uint8Array, 1],
    5122: [Int16Array, 2],
    5123: [Uint16Array, 2],
    5125: [Uint32Array, 4],
    5126: [Float32Array, 4]
  };
  const TYPE_COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

  function readAccessor(gltf, binBuf, binBase, accIdx) {
    const acc = gltf.accessors[accIdx];
    const bv = gltf.bufferViews[acc.bufferView];
    const [TypedArr, compBytes] = COMP_MAP[acc.componentType];
    const numComp = TYPE_COUNT[acc.type];
    const byteOffset = binBase + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const stride = bv.byteStride || 0;
    const elemBytes = numComp * compBytes;
    if (!stride || stride === elemBytes) {
      return new TypedArr(binBuf, byteOffset, acc.count * numComp);
    }
    const out = new TypedArr(acc.count * numComp);
    const dv = new DataView(binBuf);
    for (let i = 0; i < acc.count; i++) {
      const base = byteOffset + i * stride;
      for (let k = 0; k < numComp; k++) {
        const p = base + k * compBytes;
        if (acc.componentType === 5126) out[i*numComp+k] = dv.getFloat32(p, true);
        else if (acc.componentType === 5123) out[i*numComp+k] = dv.getUint16(p, true);
        else if (acc.componentType === 5125) out[i*numComp+k] = dv.getUint32(p, true);
        else if (acc.componentType === 5121) out[i*numComp+k] = dv.getUint8(p);
        else if (acc.componentType === 5122) out[i*numComp+k] = dv.getInt16(p, true);
        else out[i*numComp+k] = dv.getInt8(p);
      }
    }
    return out;
  }

  function toFloat32(arr, normalized, compType) {
    if (arr instanceof Float32Array) return arr;
    const out = new Float32Array(arr.length);
    const scale = normalized ? (compType === 5121 ? 1 / 255 : compType === 5123 ? 1 / 65535 : 1) : 1;
    for (let i = 0; i < arr.length; i++) out[i] = arr[i] * scale;
    return out;
  }

  function findKeyframe(times, t) {
    const n = times.length;
    if (n <= 1 || t <= times[0]) return [0, 0, 0];
    if (t >= times[n - 1]) return [n - 1, n - 1, 0];
    let lo = 0, hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= t) lo = mid; else hi = mid;
    }
    const span = times[hi] - times[lo];
    return [lo, hi, span > 1e-6 ? (t - times[lo]) / span : 0];
  }

  class StarlightGlbSlotManager {
    constructor(gl) {
      this.gl = gl;
      this.uintExt = gl.getExtension('OES_element_index_uint');
      const maxVec4 = gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) || 256;
      this.maxBones = Math.max(28, Math.min(56, Math.floor((maxVec4 - 16) / 4)));
      this.skinProg = createProgram(gl, buildSkinVs(this.maxBones), GLB_FS);
      this.staticProg = createProgram(gl, GLB_STATIC_VS, GLB_FS);
      this.propProg = createProgram(gl, GLB_STATIC_VS, GLB_PROP_FS);
      this.skinLoc = {
        aPos: gl.getAttribLocation(this.skinProg, 'aPos'),
        aNorm: gl.getAttribLocation(this.skinProg, 'aNorm'),
        aUv: gl.getAttribLocation(this.skinProg, 'aUv'),
        aJoints: gl.getAttribLocation(this.skinProg, 'aJoints'),
        aWeights: gl.getAttribLocation(this.skinProg, 'aWeights'),
        uBones: gl.getUniformLocation(this.skinProg, 'uBones[0]'),
        uModel: gl.getUniformLocation(this.skinProg, 'uModel'),
        uViewProj: gl.getUniformLocation(this.skinProg, 'uViewProj'),
        uTex: gl.getUniformLocation(this.skinProg, 'uTex'),
        uHasTex: gl.getUniformLocation(this.skinProg, 'uHasTex'),
        uBaseColor: gl.getUniformLocation(this.skinProg, 'uBaseColor'),
        uLightDir: gl.getUniformLocation(this.skinProg, 'uLightDir')
      };
      this.staticLoc = {
        aPos: gl.getAttribLocation(this.staticProg, 'aPos'),
        aNorm: gl.getAttribLocation(this.staticProg, 'aNorm'),
        aUv: gl.getAttribLocation(this.staticProg, 'aUv'),
        uModel: gl.getUniformLocation(this.staticProg, 'uModel'),
        uViewProj: gl.getUniformLocation(this.staticProg, 'uViewProj'),
        uTex: gl.getUniformLocation(this.staticProg, 'uTex'),
        uHasTex: gl.getUniformLocation(this.staticProg, 'uHasTex'),
        uBaseColor: gl.getUniformLocation(this.staticProg, 'uBaseColor'),
        uLightDir: gl.getUniformLocation(this.staticProg, 'uLightDir')
      };
      this.propLoc = {
        aPos: gl.getAttribLocation(this.propProg, 'aPos'),
        aNorm: gl.getAttribLocation(this.propProg, 'aNorm'),
        aUv: gl.getAttribLocation(this.propProg, 'aUv'),
        uModel: gl.getUniformLocation(this.propProg, 'uModel'),
        uViewProj: gl.getUniformLocation(this.propProg, 'uViewProj'),
        uTex: gl.getUniformLocation(this.propProg, 'uTex'),
        uHasTex: gl.getUniformLocation(this.propProg, 'uHasTex'),
        uBaseColor: gl.getUniformLocation(this.propProg, 'uBaseColor'),
        uTint: gl.getUniformLocation(this.propProg, 'uTint'),
        uEmissive: gl.getUniformLocation(this.propProg, 'uEmissive'),
        uLightDir: gl.getUniformLocation(this.propProg, 'uLightDir')
      };
      this.propCache = {};
      this.whiteTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      // Single-active-slot architecture with strict request token + AbortController + full WebGL dispose
      this.requestSeq = 0;
      this.activeRequestId = 0;
      this.activeUrl = null;
      this.activeMeta = null; // { charIdx, vehicleId }
      this.activeAsset = null;
      this.activeStatus = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
      this.activeError = null;
      this._abortCtrl = null;
      this.onStateChange = null;
      this.stats = {
        disposedCount: 0,
        staleDroppedCount: 0,
        abortedCount: 0,
        loadCount: 0
      };

      this._vp = new Float32Array(16);
      this._mTmp = new Float32Array(16);
      this._invRoot = new Float32Array(16);
      this._boneBuf = new Float32Array(this.maxBones * 16);
      this._qA = new Float32Array(4);
      this._qB = new Float32Array(4);
      this._qOut = new Float32Array(4);
    }

    _notify() {
      if (typeof this.onStateChange === 'function') {
        try {
          this.onStateChange(this.getSnapshot());
        } catch (_) {}
      }
    }

    _disposeAsset(asset) {
      if (!asset || asset.disposed) return;
      asset.disposed = true;
      const gl = this.gl;
      if (Array.isArray(asset._pendingBlobUrls)) {
        for (const bu of asset._pendingBlobUrls) {
          try { URL.revokeObjectURL(bu); } catch (_) {}
        }
        asset._pendingBlobUrls.length = 0;
      }
      if (Array.isArray(asset._pendingImages)) {
        for (const im of asset._pendingImages) {
          im.onload = null;
          im.onerror = null;
        }
        asset._pendingImages.length = 0;
      }
      if (Array.isArray(asset.meshes)) {
        for (const m of asset.meshes) {
          for (const p of (m.prims || [])) {
            if (p.posBuf) { gl.deleteBuffer(p.posBuf); p.posBuf = null; }
            if (p.normBuf) { gl.deleteBuffer(p.normBuf); p.normBuf = null; }
            if (p.uvBuf) { gl.deleteBuffer(p.uvBuf); p.uvBuf = null; }
            if (p.jointsBuf) { gl.deleteBuffer(p.jointsBuf); p.jointsBuf = null; }
            if (p.weightsBuf) { gl.deleteBuffer(p.weightsBuf); p.weightsBuf = null; }
            if (p.ib) { gl.deleteBuffer(p.ib); p.ib = null; }
            p.mat = null;
          }
          m.prims = [];
        }
        asset.meshes.length = 0;
      }
      if (Array.isArray(asset.textures)) {
        for (const tex of asset.textures) {
          if (tex && tex !== this.whiteTex) gl.deleteTexture(tex);
        }
        asset.textures.length = 0;
      }
      if (Array.isArray(asset.animations)) asset.animations.length = 0;
      if (asset.animByName) asset.animByName = {};
      if (Array.isArray(asset.nodes)) asset.nodes.length = 0;
      if (Array.isArray(asset.skins)) asset.skins.length = 0;
      if (Array.isArray(asset.roots)) asset.roots.length = 0;
      this._boneBuf.fill(0);
      this.stats.disposedCount++;
    }

    disposeActive() {
      if (this._abortCtrl) {
        try { this._abortCtrl.abort(); } catch (_) {}
        this._abortCtrl = null;
        this.stats.abortedCount++;
      }
      if (this.activeAsset) {
        this._disposeAsset(this.activeAsset);
        this.activeAsset = null;
      }
      this.activeUrl = null;
      this.activeMeta = null;
      this.activeStatus = 'idle';
      this.activeError = null;
    }

    activateSlot(url, meta = null, forceRetry = false) {
      if (!url) {
        this.disposeActive();
        this._notify();
        return null;
      }
      const sameUrl = this.activeUrl === url;
      const sameChar = !meta || !this.activeMeta || meta.charIdx === this.activeMeta.charIdx;
      const sameVeh = !meta || !this.activeMeta || meta.vehicleId === this.activeMeta.vehicleId;
      if (
        sameUrl &&
        sameChar &&
        sameVeh &&
        (this.activeStatus === 'ready' ||
          this.activeStatus === 'loading' ||
          (!forceRetry && this.activeStatus === 'error'))
      ) {
        return this.activeStatus === 'ready' ? this.activeAsset : null;
      }

      // 1. Increment request token (race-condition guard) and abort/dispose previous slot immediately
      const reqId = ++this.requestSeq;
      this.disposeActive();

      this.activeRequestId = reqId;
      this.activeUrl = url;
      this.activeMeta = meta ? { ...meta } : null;
      this.activeStatus = 'loading';
      this.activeError = null;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      this._abortCtrl = ctrl;
      this._notify();

      fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
        .then(r => {
          if (reqId !== this.requestSeq) {
            this.stats.staleDroppedCount++;
            return null;
          }
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.arrayBuffer();
        })
        .then(buf => {
          if (!buf) return null;
          if (reqId !== this.requestSeq) {
            this.stats.staleDroppedCount++;
            return null;
          }
          return this._parseGlb(buf, url, reqId);
        })
        .then(asset => {
          if (!asset) return;
          // Final race-condition guard: if a newer switch occurred while parsing, dispose & discard immediately
          if (reqId !== this.requestSeq) {
            this._disposeAsset(asset);
            this.stats.staleDroppedCount++;
            return;
          }
          if (this._abortCtrl === ctrl) this._abortCtrl = null;
          this.activeAsset = asset;
          this.activeStatus = 'ready';
          this.activeError = null;
          this.stats.loadCount++;
          this._notify();
        })
        .catch(err => {
          if (err && err.name === 'AbortError') return;
          if (reqId !== this.requestSeq) {
            this.stats.staleDroppedCount++;
            return;
          }
          if (this._abortCtrl === ctrl) this._abortCtrl = null;
          this.activeAsset = null;
          this.activeStatus = 'error';
          this.activeError = String(err);
          this._notify();
        });

      return null;
    }

    ensureLoaded(url, meta = null) {
      return this.activateSlot(url, meta);
    }

    getStatus(url) {
      if (!url) return 'none';
      if (this.activeUrl !== url) return 'idle';
      return this.activeStatus;
    }

    getSnapshot() {
      let activeGpuBuffers = 0;
      let activeTextures = 0;
      if (this.activeAsset && !this.activeAsset.disposed) {
        for (const m of (this.activeAsset.meshes || [])) {
          for (const p of (m.prims || [])) {
            if (p.posBuf) activeGpuBuffers++;
            if (p.normBuf) activeGpuBuffers++;
            if (p.uvBuf) activeGpuBuffers++;
            if (p.jointsBuf) activeGpuBuffers++;
            if (p.weightsBuf) activeGpuBuffers++;
            if (p.ib) activeGpuBuffers++;
          }
        }
        activeTextures = (this.activeAsset.textures || []).length;
      }
      return {
        requestId: this.activeRequestId,
        requestSeq: this.requestSeq,
        activeUrl: this.activeUrl,
        activeMeta: this.activeMeta ? { ...this.activeMeta } : null,
        autoGroundY: this.activeAsset ? +Number(this.activeAsset.autoGroundY || 0).toFixed(4) : 0,
        height: this.activeAsset ? +Number(this.activeAsset.height || 0).toFixed(4) : 0,
        hasAnimations: !!(this.activeAsset && this.activeAsset.animations && this.activeAsset.animations.length > 0),
        hipsDriftZ: this.activeAsset ? +Number(this.activeAsset.hipsDriftZ || 0).toFixed(4) : 0,
        status: this.activeStatus,
        error: this.activeError,
        hasAsset: !!(this.activeAsset && !this.activeAsset.disposed),
        activeGpuBuffers,
        activeTextures,
        props: Object.fromEntries(
          Object.entries(this.propCache || {}).map(([k, v]) => [
            k,
            {
              status: v.status,
              size: v.bounds ? v.bounds.size.map(n => +n.toFixed(4)) : null,
              lastNormScale: v.lastNormScale ? +v.lastNormScale.toFixed(6) : null
            }
          ])
        ),
        stats: { ...this.stats }
      };
    }

    ensureProp(url) {
      if (!url) return null;
      const existing = this.propCache[url];
      if (existing) return existing.status === 'ready' ? existing : null;
      const entry = { url, status: 'loading', asset: null, bounds: null, lastNormScale: null };
      this.propCache[url] = entry;
      fetch(url)
        .then(r => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.arrayBuffer();
        })
        .then(buf => this._parsePropGlb(buf, url))
        .then(parsed => {
          entry.asset = parsed.asset;
          entry.bounds = parsed.bounds;
          entry.status = 'ready';
          this._notify();
        })
        .catch(err => {
          entry.status = 'error';
          entry.error = String(err);
        });
      return null;
    }

    _parsePropGlb(buf, url) {
      const gl = this.gl;
      const dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(4, true) !== 2) throw new Error('Invalid prop GLB');
      const jsonLen = dv.getUint32(12, true);
      const gltf = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buf, 20, jsonLen)));
      const binBase = 20 + jsonLen + 8;

      const textures = (gltf.textures || []).map(t => {
        const imgDef = gltf.images && gltf.images[t.source];
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (imgDef && imgDef.bufferView != null) {
          const bv = gltf.bufferViews[imgDef.bufferView];
          const bytes = new Uint8Array(buf, binBase + (bv.byteOffset || 0), bv.byteLength);
          const blobUrl = URL.createObjectURL(new Blob([bytes], { type: imgDef.mimeType || 'image/png' }));
          const im = new Image();
          im.onload = () => {
            URL.revokeObjectURL(blobUrl);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
          };
          im.onerror = () => URL.revokeObjectURL(blobUrl);
          im.src = blobUrl;
        }
        return tex;
      });

      const materials = (gltf.materials || []).map(mat => {
        const pbr = mat.pbrMetallicRoughness || {};
        const bc = Array.isArray(pbr.baseColorFactor) ? pbr.baseColorFactor : [1, 1, 1, 1];
        const texIdx = pbr.baseColorTexture ? pbr.baseColorTexture.index : -1;
        const color = texIdx >= 0
          ? [bc[0], bc[1], bc[2], bc[3] ?? 1]
          : [Math.pow(bc[0], 1 / 2.2), Math.pow(bc[1], 1 / 2.2), Math.pow(bc[2], 1 / 2.2), bc[3] ?? 1];
        return { color, tex: texIdx >= 0 ? textures[texIdx] : null };
      });

      const meshes = (gltf.meshes || []).map(meshDef => ({
        prims: (meshDef.primitives || []).map(prim => {
          const pos = toFloat32(readAccessor(gltf, buf, binBase, prim.attributes.POSITION), false, 5126);
          const vCount = pos.length / 3;
          const norm = prim.attributes.NORMAL != null
            ? toFloat32(readAccessor(gltf, buf, binBase, prim.attributes.NORMAL), false, 5126)
            : new Float32Array(vCount * 3);
          const uv = prim.attributes.TEXCOORD_0 != null
            ? toFloat32(readAccessor(gltf, buf, binBase, prim.attributes.TEXCOORD_0), false, 5126)
            : new Float32Array(vCount * 2);
          const makeBuf = data => {
            const b = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            return b;
          };
          let ib = null, indexCount = 0, indexType = gl.UNSIGNED_SHORT;
          if (prim.indices != null) {
            const idxRaw = readAccessor(gltf, buf, binBase, prim.indices);
            let idxArr = idxRaw;
            if (idxRaw instanceof Uint32Array) {
              if (this.uintExt) indexType = gl.UNSIGNED_INT;
              else { idxArr = new Uint16Array(idxRaw); indexType = gl.UNSIGNED_SHORT; }
            } else if (!(idxRaw instanceof Uint16Array)) {
              idxArr = new Uint16Array(idxRaw);
            }
            ib = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxArr, gl.STATIC_DRAW);
            indexCount = idxArr.length;
          }
          const posAcc = gltf.accessors[prim.attributes.POSITION];
          return {
            vCount,
            posBuf: makeBuf(pos),
            normBuf: makeBuf(norm),
            uvBuf: makeBuf(uv),
            ib,
            indexCount,
            indexType,
            mat: prim.material != null ? materials[prim.material] : { color: [1, 1, 1, 1], tex: null },
            min: posAcc && posAcc.min ? posAcc.min : [0, 0, 0],
            max: posAcc && posAcc.max ? posAcc.max : [1, 1, 1]
          };
        })
      }));

      const nodes = (gltf.nodes || []).map((n, idx) => ({
        index: idx,
        children: n.children || [],
        mesh: n.mesh != null ? n.mesh : -1,
        baseT: n.translation ? Float32Array.from(n.translation) : new Float32Array([0, 0, 0]),
        baseR: n.rotation ? Float32Array.from(n.rotation) : new Float32Array([0, 0, 0, 1]),
        baseS: n.scale ? Float32Array.from(n.scale) : new Float32Array([1, 1, 1]),
        baseMat: n.matrix ? Float32Array.from(n.matrix) : null,
        local: new Float32Array(16),
        world: new Float32Array(16)
      }));
      const sceneDef = (gltf.scenes && gltf.scenes[gltf.scene || 0]) || { nodes: [] };
      const roots = sceneDef.nodes || [];
      const updateNode = (idx, parentWorld) => {
        const n = nodes[idx];
        if (n.baseMat) n.local.set(n.baseMat);
        else m4FromTRS(n.local, n.baseT, n.baseR, n.baseS);
        if (parentWorld) m4Mul(n.world, parentWorld, n.local);
        else n.world.set(n.local);
        for (const ch of n.children) updateNode(ch, n.world);
      };
      for (const r of roots) updateNode(r, null);

      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (const n of nodes) {
        if (n.mesh < 0) continue;
        const m = n.world;
        for (const p of meshes[n.mesh].prims) {
          const lo = p.min, hi = p.max;
          for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) for (let iz = 0; iz < 2; iz++) {
            const x = ix ? hi[0] : lo[0], y = iy ? hi[1] : lo[1], z = iz ? hi[2] : lo[2];
            const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
            const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
            const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
            if (wx < min[0]) min[0] = wx; if (wx > max[0]) max[0] = wx;
            if (wy < min[1]) min[1] = wy; if (wy > max[1]) max[1] = wy;
            if (wz < min[2]) min[2] = wz; if (wz > max[2]) max[2] = wz;
          }
        }
      }
      const size = [Math.max(1e-4, max[0] - min[0]), Math.max(1e-4, max[1] - min[1]), Math.max(1e-4, max[2] - min[2])];
      const center = [(min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5, (min[2] + max[2]) * 0.5];
      return {
        asset: { url, nodes, meshes, textures },
        bounds: { min, max, size, center, maxDim: Math.max(size[0], size[1], size[2]) }
      };
    }

    renderProp(url, modelArr, projArr, viewArr, opts = {}) {
      const entry = this.ensureProp(url);
      if (!entry || entry.status !== 'ready' || !entry.asset || !entry.bounds) return false;
      const gl = this.gl;
      const b = entry.bounds;
      let normScale = 1;
      if (opts.targetWidth) normScale = opts.targetWidth / b.size[0];
      else if (opts.targetHeight) normScale = opts.targetHeight / b.size[1];
      else if (opts.targetSize) normScale = opts.targetSize / b.maxDim;
      entry.lastNormScale = normScale;

      const anchorY = opts.anchorMode === 'bottom' ? b.min[1] : b.center[1];
      const normM = new Float32Array([
        normScale, 0, 0, 0,
        0, normScale, 0, 0,
        0, 0, normScale, 0,
        -b.center[0] * normScale, -anchorY * normScale, -b.center[2] * normScale, 1
      ]);
      const baseM = new Float32Array(16);
      m4Mul(baseM, modelArr, normM);
      m4Mul(this._vp, projArr, viewArr);

      const tint = opts.tint || [1, 1, 1];
      const emissive = opts.emissive || [0, 0, 0];
      const L = this.propLoc;
      gl.useProgram(this.propProg);
      gl.uniformMatrix4fv(L.uViewProj, false, this._vp);
      gl.uniform3f(L.uLightDir, -0.35, 0.88, 0.45);
      gl.uniform3f(L.uTint, tint[0], tint[1], tint[2]);
      gl.uniform3f(L.uEmissive, emissive[0], emissive[1], emissive[2]);

      const worldModel = new Float32Array(16);
      for (const n of entry.asset.nodes) {
        if (n.mesh < 0) continue;
        m4Mul(worldModel, baseM, n.world);
        gl.uniformMatrix4fv(L.uModel, false, worldModel);
        for (const p of entry.asset.meshes[n.mesh].prims) {
          gl.uniform4fv(L.uBaseColor, p.mat.color);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, p.mat.tex || this.whiteTex);
          gl.uniform1i(L.uTex, 0);
          gl.uniform1f(L.uHasTex, p.mat.tex ? 1.0 : 0.0);

          gl.bindBuffer(gl.ARRAY_BUFFER, p.posBuf);
          gl.enableVertexAttribArray(L.aPos);
          gl.vertexAttribPointer(L.aPos, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, p.normBuf);
          gl.enableVertexAttribArray(L.aNorm);
          gl.vertexAttribPointer(L.aNorm, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, p.uvBuf);
          gl.enableVertexAttribArray(L.aUv);
          gl.vertexAttribPointer(L.aUv, 2, gl.FLOAT, false, 0, 0);

          if (p.ib) {
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib);
            gl.drawElements(gl.TRIANGLES, p.indexCount, p.indexType, 0);
          } else {
            gl.drawArrays(gl.TRIANGLES, 0, p.vCount);
          }
          for (const loc of [L.aPos, L.aNorm, L.aUv]) {
            if (loc >= 0) gl.disableVertexAttribArray(loc);
          }
        }
      }
      return true;
    }

    _parseGlb(buf, url, reqId) {
      const gl = this.gl;
      const dv = new DataView(buf);
      const magic = dv.getUint32(0, true);
      const version = dv.getUint32(4, true);
      if (magic !== 0x46546c67 || version !== 2) throw new Error('Invalid GLB header');
      const jsonLen = dv.getUint32(12, true);
      const jsonText = new TextDecoder('utf-8').decode(new Uint8Array(buf, 20, jsonLen));
      const gltf = JSON.parse(jsonText);
      const binChunkOffset = 20 + jsonLen;
      const binBase = binChunkOffset + 8;

      const pendingBlobUrls = [];
      const pendingImages = [];
      const assetRef = { disposed: false };

      // Upload textures asynchronously with strict disposal & requestSeq guard
      const textures = (gltf.textures || []).map(t => {
        const imgDef = gltf.images && gltf.images[t.source];
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (imgDef && imgDef.bufferView != null) {
          const bv = gltf.bufferViews[imgDef.bufferView];
          const bytes = new Uint8Array(buf, binBase + (bv.byteOffset || 0), bv.byteLength);
          const blob = new Blob([bytes], { type: imgDef.mimeType || 'image/png' });
          const blobUrl = URL.createObjectURL(blob);
          pendingBlobUrls.push(blobUrl);
          const im = new Image();
          pendingImages.push(im);
          im.onload = () => {
            URL.revokeObjectURL(blobUrl);
            if (assetRef.disposed || reqId !== this.requestSeq) return;
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
          };
          im.onerror = () => URL.revokeObjectURL(blobUrl);
          im.src = blobUrl;
        }
        return tex;
      });

      const materials = (gltf.materials || []).map(mat => {
        const pbr = mat.pbrMetallicRoughness || {};
        const bc = Array.isArray(pbr.baseColorFactor) ? pbr.baseColorFactor : [1, 1, 1, 1];
        const texIdx = pbr.baseColorTexture ? pbr.baseColorTexture.index : -1;
        // Convert linear baseColorFactor to display sRGB-ish for untextured Blender materials
        const color = texIdx >= 0
          ? [bc[0], bc[1], bc[2], bc[3] ?? 1]
          : [Math.pow(bc[0], 1 / 2.2), Math.pow(bc[1], 1 / 2.2), Math.pow(bc[2], 1 / 2.2), bc[3] ?? 1];
        return {
          color,
          tex: texIdx >= 0 ? textures[texIdx] : null
        };
      });

      const meshes = (gltf.meshes || []).map(meshDef => {
        const prims = (meshDef.primitives || []).map(prim => {
          const posRaw = readAccessor(gltf, buf, binBase, prim.attributes.POSITION);
          const pos = toFloat32(posRaw, false, 5126);
          const vCount = pos.length / 3;
          const norm = prim.attributes.NORMAL != null
            ? toFloat32(readAccessor(gltf, buf, binBase, prim.attributes.NORMAL), false, 5126)
            : new Float32Array(vCount * 3).fill(0);
          const uv = prim.attributes.TEXCOORD_0 != null
            ? toFloat32(readAccessor(gltf, buf, binBase, prim.attributes.TEXCOORD_0), false, 5126)
            : new Float32Array(vCount * 2);

          const skinned = prim.attributes.JOINTS_0 != null && prim.attributes.WEIGHTS_0 != null;
          let joints = null, weights = null;
          if (skinned) {
            joints = toFloat32(readAccessor(gltf, buf, binBase, prim.attributes.JOINTS_0), false, 5121);
            const wAcc = gltf.accessors[prim.attributes.WEIGHTS_0];
            weights = toFloat32(readAccessor(gltf, buf, binBase, prim.attributes.WEIGHTS_0), !!wAcc.normalized, wAcc.componentType);
          }

          const makeBuf = data => {
            const b = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            return b;
          };

          let ib = null, indexCount = 0, indexType = gl.UNSIGNED_SHORT;
          if (prim.indices != null) {
            const idxRaw = readAccessor(gltf, buf, binBase, prim.indices);
            let idxArr = idxRaw;
            if (idxRaw instanceof Uint32Array) {
              if (this.uintExt) {
                indexType = gl.UNSIGNED_INT;
              } else {
                idxArr = new Uint16Array(idxRaw);
                indexType = gl.UNSIGNED_SHORT;
              }
            } else if (!(idxRaw instanceof Uint16Array)) {
              idxArr = new Uint16Array(idxRaw);
              indexType = gl.UNSIGNED_SHORT;
            }
            ib = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxArr, gl.STATIC_DRAW);
            indexCount = idxArr.length;
          }

          const posAcc = gltf.accessors[prim.attributes.POSITION];
          const minY = (posAcc && posAcc.min) ? posAcc.min[1] : 0;
          const maxY = (posAcc && posAcc.max) ? posAcc.max[1] : 1;

          return {
            skinned,
            vCount,
            _cpuPos: skinned ? pos : null,
            _cpuJoints: skinned ? joints : null,
            _cpuWeights: skinned ? weights : null,
            posBuf: makeBuf(pos),
            normBuf: makeBuf(norm),
            uvBuf: makeBuf(uv),
            jointsBuf: skinned ? makeBuf(joints) : null,
            weightsBuf: skinned ? makeBuf(weights) : null,
            ib,
            indexCount,
            indexType,
            mat: prim.material != null ? materials[prim.material] : { color: [1, 1, 1, 1], tex: null },
            minY,
            maxY
          };
        });
        return { name: meshDef.name || '', prims };
      });

      const nodes = (gltf.nodes || []).map((n, idx) => ({
        index: idx,
        name: n.name || '',
        children: n.children || [],
        parent: -1,
        mesh: n.mesh != null ? n.mesh : -1,
        skin: n.skin != null ? n.skin : -1,
        baseT: n.translation ? Float32Array.from(n.translation) : new Float32Array([0, 0, 0]),
        baseR: n.rotation ? Float32Array.from(n.rotation) : new Float32Array([0, 0, 0, 1]),
        baseS: n.scale ? Float32Array.from(n.scale) : new Float32Array([1, 1, 1]),
        baseMat: n.matrix ? Float32Array.from(n.matrix) : null,
        t: new Float32Array(3),
        r: new Float32Array(4),
        s: new Float32Array(3),
        local: new Float32Array(16),
        world: new Float32Array(16)
      }));
      for (const n of nodes) {
        for (const ch of n.children) nodes[ch].parent = n.index;
      }
      const sceneDef = (gltf.scenes && gltf.scenes[gltf.scene || 0]) || { nodes: [] };
      const roots = sceneDef.nodes || [];

      const skins = (gltf.skins || []).map(s => ({
        joints: s.joints || [],
        ibm: s.inverseBindMatrices != null ? toFloat32(readAccessor(gltf, buf, binBase, s.inverseBindMatrices), false, 5126) : null
      }));

      const animations = (gltf.animations || []).map(a => {
        let duration = 0;
        const channels = [];
        for (const ch of (a.channels || [])) {
          if (ch.target.node == null) continue;
          const samp = a.samplers[ch.sampler];
          const times = toFloat32(readAccessor(gltf, buf, binBase, samp.input), false, 5126);
          const values = toFloat32(readAccessor(gltf, buf, binBase, samp.output), false, 5126);
          if (times.length && times[times.length - 1] > duration) duration = times[times.length - 1];
          channels.push({
            node: ch.target.node,
            path: ch.target.path,
            interp: samp.interpolation || 'LINEAR',
            times,
            values
          });
        }
        return { name: a.name || '', duration: Math.max(duration, 0.001), channels };
      });

      const animByName = {};
      for (const a of animations) {
        if (a.name) animByName[a.name] = a;
      }

      const asset = Object.assign(assetRef, {
        url,
        nodes,
        roots,
        meshes,
        skins,
        textures,
        animations,
        animByName,
        autoGroundY: 0,
        height: 1.9,
        hipsNodeIdx: -1,
        hipsBaseWorldZ: 0,
        hipsDriftZ: 0,
        _pendingBlobUrls: pendingBlobUrls,
        _pendingImages: pendingImages
      });

      // Compute initial rest hierarchy to inspect Hips parent world orientation
      const uUp = (url || '').toUpperCase();
      const initClip = uUp.includes('SCOOTER') ? 'KickboardRide' : uUp.includes('BIKE') ? 'BicycleRide' : uUp.includes('KART') ? 'KartDrive' : 'Idle';
      this._evaluatePose(asset, 0, initClip);

      // In-Place Hips lock: freeze horizontal (world X & Z) root drift on Mixamo/locomotion Hips tracks while keeping vertical bounce
      for (const anim of animations) {
        const isMixamoAnim = /mixamo/i.test(anim.name || '');
        for (const ch of anim.channels) {
          if (ch.path !== 'translation') continue;
          const node = nodes[ch.node];
          if (!node || !/hips/i.test(node.name || '')) continue;
          if (asset.hipsNodeIdx < 0) asset.hipsNodeIdx = ch.node;
          const isMixamoNode = isMixamoAnim || /mixamorig/i.test(node.name || '');
          // Determine which local axis maps to world Y (vertical bounce) via parent world matrix
          const pw = node.parent >= 0 ? nodes[node.parent].world : null;
          let upAxis = 1;
          let parentScale = 1;
          if (pw) {
            let bestDot = -1;
            for (let axis = 0; axis < 3; axis++) {
              const cx = pw[axis * 4], cy = pw[axis * 4 + 1], cz = pw[axis * 4 + 2];
              const len = Math.hypot(cx, cy, cz) || 1;
              if (axis === 0) parentScale = len;
              const yAlign = Math.abs(cy) / len;
              if (yAlign > bestDot) { bestDot = yAlign; upAxis = axis; }
            }
          }
          const isCubic = ch.interp === 'CUBICSPLINE';
          const stride = isCubic ? 9 : 3;
          const off = isCubic ? 3 : 0;
          const vals = ch.values;
          const nKeys = Math.floor(vals.length / stride);
          if (nKeys < 2) continue;
          let maxHorizSpan = 0;
          for (let axis = 0; axis < 3; axis++) {
            if (axis === upAxis) continue;
            let lo = Infinity, hi = -Infinity;
            for (let k = 0; k < nKeys; k++) {
              const v = vals[k * stride + off + axis];
              if (v < lo) lo = v;
              if (v > hi) hi = v;
            }
            const worldSpan = (hi - lo) * parentScale;
            if (worldSpan > maxHorizSpan) maxHorizSpan = worldSpan;
          }
          if (isMixamoNode || maxHorizSpan > 0.25) {
            const fixed = new Float32Array(vals);
            const f0 = [vals[off], vals[off + 1], vals[off + 2]];
            for (let k = 0; k < nKeys; k++) {
              for (let axis = 0; axis < 3; axis++) {
                if (axis === upAxis) continue;
                fixed[k * stride + off + axis] = f0[axis];
                if (isCubic) {
                  fixed[k * stride + axis] = 0;
                  fixed[k * stride + 6 + axis] = 0;
                }
              }
            }
            ch.values = fixed;
          }
        }
      }

      // Re-evaluate frame 0 after In-Place lock and compute animated/skinned world-space minY & height
      this._evaluatePose(asset, 0, initClip);
      if (asset.hipsNodeIdx >= 0) {
        asset.hipsBaseWorldZ = nodes[asset.hipsNodeIdx].world[14];
        asset.hipsDriftZ = 0;
      }
      let minY = Infinity, maxY = -Infinity;
      for (const n of nodes) {
        if (n.mesh < 0) continue;
        const mesh = meshes[n.mesh];
        for (const p of mesh.prims) {
          if (p.skinned && n.skin >= 0 && p._cpuPos && p._cpuJoints && p._cpuWeights) {
            const skin = skins[n.skin];
            const jCount = skin.joints.length;
            const jMats = new Array(jCount);
            for (let j = 0; j < jCount; j++) {
              const jNode = nodes[skin.joints[j]];
              const jm = new Float32Array(16);
              if (skin.ibm) {
                m4Mul(jm, jNode.world, skin.ibm.subarray(j * 16, (j + 1) * 16));
              } else {
                jm.set(jNode.world);
              }
              jMats[j] = jm;
            }
            const step = Math.max(1, Math.floor(p.vCount / 8000));
            const pos = p._cpuPos, jts = p._cpuJoints, wts = p._cpuWeights;
            for (let i = 0; i < p.vCount; i += step) {
              const vx = pos[i * 3], vy = pos[i * 3 + 1], vz = pos[i * 3 + 2];
              let wy = 0, wSum = 0;
              for (let k = 0; k < 4; k++) {
                const w = wts[i * 4 + k];
                if (w <= 1e-6) continue;
                const ji = Math.min(jCount - 1, Math.max(0, Math.round(jts[i * 4 + k])));
                const m = jMats[ji];
                wy += w * (m[1] * vx + m[5] * vy + m[9] * vz + m[13]);
                wSum += w;
              }
              if (wSum > 0.01) {
                wy /= wSum;
                if (wy < minY) minY = wy;
                if (wy > maxY) maxY = wy;
              }
            }
          } else {
            const ty = n.world[13];
            const sy = Math.hypot(n.world[4], n.world[5], n.world[6]) || 1;
            const lo = ty + p.minY * sy;
            const hi = ty + p.maxY * sy;
            if (lo < minY) minY = lo;
            if (hi > maxY) maxY = hi;
          }
          // Release temporary CPU arrays after bounding-box computation
          p._cpuPos = null;
          p._cpuJoints = null;
          p._cpuWeights = null;
        }
      }
      if (Number.isFinite(minY)) {
        asset.autoGroundY = -minY;
        asset.height = Math.max(0.5, maxY - minY);
      }

      return asset;
    }

    _applyAnim(asset, anim, timeSec) {
      const t = anim.duration > 0.001 ? (timeSec % anim.duration) : 0;
      for (const ch of anim.channels) {
        const node = asset.nodes[ch.node];
        if (!node) continue;
        const [i0, i1, alpha] = findKeyframe(ch.times, t);
        const vals = ch.values;
        const isCubic = ch.interp === 'CUBICSPLINE';
        if (ch.path === 'rotation') {
          const stride = isCubic ? 12 : 4;
          const off = isCubic ? 4 : 0;
          const p0 = i0 * stride + off, p1 = i1 * stride + off;
          if (ch.interp === 'STEP' || i0 === i1) {
            node.r[0] = vals[p0]; node.r[1] = vals[p0+1]; node.r[2] = vals[p0+2]; node.r[3] = vals[p0+3];
          } else {
            this._qA[0]=vals[p0]; this._qA[1]=vals[p0+1]; this._qA[2]=vals[p0+2]; this._qA[3]=vals[p0+3];
            this._qB[0]=vals[p1]; this._qB[1]=vals[p1+1]; this._qB[2]=vals[p1+2]; this._qB[3]=vals[p1+3];
            quatSlerp(node.r, this._qA, this._qB, alpha);
          }
        } else if (ch.path === 'translation' || ch.path === 'scale') {
          const dst = ch.path === 'translation' ? node.t : node.s;
          const stride = isCubic ? 9 : 3;
          const off = isCubic ? 3 : 0;
          const p0 = i0 * stride + off, p1 = i1 * stride + off;
          if (ch.interp === 'STEP' || i0 === i1) {
            dst[0] = vals[p0]; dst[1] = vals[p0+1]; dst[2] = vals[p0+2];
          } else {
            dst[0] = vals[p0] + (vals[p1] - vals[p0]) * alpha;
            dst[1] = vals[p0+1] + (vals[p1+1] - vals[p0+1]) * alpha;
            dst[2] = vals[p0+2] + (vals[p1+2] - vals[p0+2]) * alpha;
          }
        }
      }
    }

    _evaluatePose(asset, timeSec, clipName) {
      for (const n of asset.nodes) {
        n.t.set(n.baseT);
        n.r.set(n.baseR);
        n.s.set(n.baseS);
      }
      if (asset.animations.length) {
        const isBlackAsset = asset.url && asset.url.toUpperCase().includes('BLACK_');
        const isVehicleClip = clipName === 'KickboardRide' || clipName === 'BicycleRide' || clipName === 'KartDrive';
        const hasVehicleTracks = asset.animations.some(a =>
          /^(FIT5|BIKE_PREVIEW|FINAL M26|FINAL DRIVE M26)/.test(a.name)
        );
        if (isVehicleClip && hasVehicleTracks) {
          // Play all vehicle part tracks + matching rider track (skipping unrelated exported NLA/scene actions)
          const riderMatch =
            clipName === 'KickboardRide'
              ? (asset.animByName['BLACK_SCOOTER_RIDE'] || asset.animByName['LUMI_SCOOTER_RIDE_PREVIEW.001'] || asset.animByName['LUMI_SCOOTER_RIDE_PREVIEW'] || asset.animByName['PORONG_SCOOTER_RIDE_FIT5'])
              : clipName === 'BicycleRide'
              ? (asset.animByName['BLACK_BIKE_RIDE'] || asset.animByName['LUMI_BIKE_RIDE_PREVIEW.001'] || asset.animByName['LUMI_BIKE_RIDE_PREVIEW'] || asset.animByName['PORONG_BIKE_PREVIEW.001'])
              : (asset.animByName['BLACK_KART_RIDE'] || asset.animByName['LUMI_CONTACT_KART.001'] || asset.animByName['LUMI_CONTACT_KART'] || asset.animByName['LUMI_KART_RIDE_PREVIEW']);
          for (const anim of asset.animations) {
            if (/^(FIT5|BIKE_PREVIEW|FINAL M26|FINAL DRIVE M26)/.test(anim.name)) {
              this._applyAnim(asset, anim, timeSec);
            }
          }
          if (riderMatch) this._applyAnim(asset, riderMatch, timeSec);
        } else {
          // Character runner clip selection: prefer BLACK_* tracks on BLACK assets, then exact clipName
          const blackClip = isBlackAsset && clipName ? asset.animByName['BLACK_' + clipName] : null;
          const exact = blackClip || (clipName && asset.animByName[clipName]);
          if (exact) {
            this._applyAnim(asset, exact, timeSec);
          } else if (isBlackAsset && (asset.animByName.BLACK_Victory || asset.animByName.Victory) && clipName === 'GoalCeremony') {
            this._applyAnim(asset, asset.animByName.BLACK_Victory || asset.animByName.Victory, timeSec);
          } else if (isBlackAsset && (asset.animByName.BLACK_Idle || asset.animByName.Idle) && (clipName === 'Idle' || clipName === 'Ready')) {
            this._applyAnim(asset, asset.animByName.BLACK_Idle || asset.animByName.Idle, timeSec);
          } else if (isBlackAsset && asset.animByName.BLACK_RunCycle && (clipName === 'RunCycle' || clipName === 'Land')) {
            this._applyAnim(asset, asset.animByName.BLACK_RunCycle, timeSec);
          } else if (isBlackAsset && asset.animByName.BLACK_Idle) {
            this._applyAnim(asset, asset.animByName.BLACK_Idle, timeSec);
          } else if (asset.animByName.Idle && clipName === 'Idle') {
            this._applyAnim(asset, asset.animByName.Idle, timeSec);
          } else if (asset.animByName.RunCycle && (clipName === 'RunCycle' || clipName === 'Jump' || clipName === 'Land')) {
            this._applyAnim(asset, asset.animByName.RunCycle, timeSec);
          } else if (asset.animByName.Idle && asset.animByName.RunCycle) {
            this._applyAnim(asset, asset.animByName.Idle, timeSec);
          } else {
            for (const anim of asset.animations) this._applyAnim(asset, anim, timeSec);
          }
        }
      }
      const updateNode = (idx, parentWorld) => {
        const n = asset.nodes[idx];
        if (n.baseMat && !asset.animations.length) {
          n.local.set(n.baseMat);
        } else {
          m4FromTRS(n.local, n.t, n.r, n.s);
        }
        if (parentWorld) m4Mul(n.world, parentWorld, n.local);
        else n.world.set(n.local);
        for (const ch of n.children) updateNode(ch, n.world);
      };
      for (const r of asset.roots) updateNode(r, null);
      if (asset.hipsNodeIdx >= 0 && asset.nodes[asset.hipsNodeIdx]) {
        asset.hipsDriftZ = Math.abs(asset.nodes[asset.hipsNodeIdx].world[14] - asset.hipsBaseWorldZ);
      }
    }

    render(url, rootModelArr, projArr, viewArr, timeSec, clipName, autoGround, meta = null) {
      const asset = this.activateSlot(url, meta);
      if (!asset || asset.disposed) return false;
      if (this.activeStatus !== 'ready' || this.activeUrl !== url) return false;
      if (meta && this.activeMeta && this.activeMeta.charIdx !== meta.charIdx) return false;
      const gl = this.gl;
      this._evaluatePose(asset, timeSec, clipName);

      // Compute ViewProj = proj * view
      m4Mul(this._vp, projArr, viewArr);

      // Apply autoGroundY lift in local Y so feet/wheels touch y = 0 cleanly
      const rootM = new Float32Array(rootModelArr);
      if (autoGround && Math.abs(asset.autoGroundY) > 1e-4) {
        const lift = new Float32Array(16);
        m4Identity(lift);
        lift[13] = asset.autoGroundY;
        m4Mul(this._mTmp, rootM, lift);
        rootM.set(this._mTmp);
      }

      // Procedural bounce/lean fallback for static meshes (0 animations; auto-disabled when rigged animations exist)
      if (!asset.animations.length) {
        let bobY = 0, pitchX = 0, rollZ = 0;
        if (clipName === 'RunCycle' || clipName === 'KickboardRide' || clipName === 'BicycleRide' || clipName === 'KartDrive') {
          bobY = Math.abs(Math.sin(timeSec * 9.5)) * 0.085;
          pitchX = -0.075;
          rollZ = Math.sin(timeSec * 9.5) * 0.06;
        } else if (clipName === 'Jump') {
          pitchX = 0.09;
        } else if (clipName === 'Victory' || clipName === 'GoalCeremony') {
          bobY = Math.abs(Math.sin(timeSec * 6.5)) * 0.13;
          rollZ = Math.sin(timeSec * 6.5) * 0.05;
        } else {
          bobY = Math.sin(timeSec * 2.4) * 0.022;
          rollZ = Math.sin(timeSec * 1.4) * 0.018;
        }
        const cx = Math.cos(pitchX), sx = Math.sin(pitchX);
        const cz = Math.cos(rollZ), sz = Math.sin(rollZ);
        const proc = new Float32Array([
          cz, sz * cx, sz * sx, 0,
          -sz, cz * cx, cz * sx, 0,
          0, -sx, cx, 0,
          0, bobY, 0, 1
        ]);
        m4Mul(this._mTmp, rootM, proc);
        rootM.set(this._mTmp);
      }

      const drawNodeList = [];
      for (const n of asset.nodes) {
        if (n.mesh >= 0) drawNodeList.push(n);
      }

      for (const n of drawNodeList) {
        const mesh = asset.meshes[n.mesh];
        const worldModel = new Float32Array(16);
        m4Mul(worldModel, rootM, n.world);

        for (const p of mesh.prims) {
          if (p.skinned && n.skin >= 0) {
            const skin = asset.skins[n.skin];
            const jointCount = Math.min(skin.joints.length, this.maxBones);
            m4Invert(this._invRoot, n.world);
            for (let j = 0; j < jointCount; j++) {
              const jNode = asset.nodes[skin.joints[j]];
              const jm = new Float32Array(16);
              if (skin.ibm) {
                const ibm = skin.ibm.subarray(j * 16, (j + 1) * 16);
                m4Mul(jm, jNode.world, ibm);
              } else {
                jm.set(jNode.world);
              }
              const boneFinal = new Float32Array(16);
              m4Mul(boneFinal, this._invRoot, jm);
              this._boneBuf.set(boneFinal, j * 16);
            }
            const L = this.skinLoc;
            gl.useProgram(this.skinProg);
            gl.uniformMatrix4fv(L.uBones, false, this._boneBuf);
            gl.uniformMatrix4fv(L.uModel, false, worldModel);
            gl.uniformMatrix4fv(L.uViewProj, false, this._vp);
            gl.uniform3f(L.uLightDir, -0.35, 0.88, 0.45);
            gl.uniform4fv(L.uBaseColor, p.mat.color);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, p.mat.tex || this.whiteTex);
            gl.uniform1i(L.uTex, 0);
            gl.uniform1f(L.uHasTex, p.mat.tex ? 1.0 : 0.0);

            gl.bindBuffer(gl.ARRAY_BUFFER, p.posBuf);
            gl.enableVertexAttribArray(L.aPos);
            gl.vertexAttribPointer(L.aPos, 3, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, p.normBuf);
            gl.enableVertexAttribArray(L.aNorm);
            gl.vertexAttribPointer(L.aNorm, 3, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, p.uvBuf);
            gl.enableVertexAttribArray(L.aUv);
            gl.vertexAttribPointer(L.aUv, 2, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, p.jointsBuf);
            gl.enableVertexAttribArray(L.aJoints);
            gl.vertexAttribPointer(L.aJoints, 4, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, p.weightsBuf);
            gl.enableVertexAttribArray(L.aWeights);
            gl.vertexAttribPointer(L.aWeights, 4, gl.FLOAT, false, 0, 0);

            if (p.ib) {
              gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib);
              gl.drawElements(gl.TRIANGLES, p.indexCount, p.indexType, 0);
            } else {
              gl.drawArrays(gl.TRIANGLES, 0, p.vCount);
            }
            for (const loc of [L.aPos, L.aNorm, L.aUv, L.aJoints, L.aWeights]) {
              if (loc >= 0) gl.disableVertexAttribArray(loc);
            }
          } else {
            const L = this.staticLoc;
            gl.useProgram(this.staticProg);
            gl.uniformMatrix4fv(L.uModel, false, worldModel);
            gl.uniformMatrix4fv(L.uViewProj, false, this._vp);
            gl.uniform3f(L.uLightDir, -0.35, 0.88, 0.45);
            gl.uniform4fv(L.uBaseColor, p.mat.color);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, p.mat.tex || this.whiteTex);
            gl.uniform1i(L.uTex, 0);
            gl.uniform1f(L.uHasTex, p.mat.tex ? 1.0 : 0.0);

            gl.bindBuffer(gl.ARRAY_BUFFER, p.posBuf);
            gl.enableVertexAttribArray(L.aPos);
            gl.vertexAttribPointer(L.aPos, 3, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, p.normBuf);
            gl.enableVertexAttribArray(L.aNorm);
            gl.vertexAttribPointer(L.aNorm, 3, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, p.uvBuf);
            gl.enableVertexAttribArray(L.aUv);
            gl.vertexAttribPointer(L.aUv, 2, gl.FLOAT, false, 0, 0);

            if (p.ib) {
              gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib);
              gl.drawElements(gl.TRIANGLES, p.indexCount, p.indexType, 0);
            } else {
              gl.drawArrays(gl.TRIANGLES, 0, p.vCount);
            }
            for (const loc of [L.aPos, L.aNorm, L.aUv]) {
              if (loc >= 0) gl.disableVertexAttribArray(loc);
            }
          }
        }
      }
      return true;
    }
  }

  window.StarlightGlbSlotManager = StarlightGlbSlotManager;
})();