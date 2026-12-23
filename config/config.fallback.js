window.STARLIGHT_DEFAULT_CONFIG = {
  "version": "MASTER30-01-black-ai",
  "title": "STARLIGHT RACING · 별빛 무한의 탑",
  "maxDpr": 1.35,
  "defaultDurationSec": 40,
  "parentPinTaps": 5,
  "storageKeys": {
    "floor": "star_final_floor",
    "shards": "star_final_shards",
    "owned": "star_final_owned",
    "equipped": "star_final_equipped",
    "character": "star_final_char",
    "music": "star_music"
  },
  "seasons": [
    {
      "index": 0,
      "floorRange": [
        1,
        100
      ],
      "name": "🏃 시즌 1 러너",
      "world": "별빛 마을",
      "vehicle": "운동화 러너",
      "vehicleId": "runner",
      "speedMult": 1.25,
      "palette": {
        "ground": [
          0.45,
          0.76,
          0.4
        ],
        "road": [
          0.82,
          0.64,
          0.49
        ],
        "edge": [
          1.0,
          0.89,
          0.67
        ],
        "leaf": [
          0.27,
          0.73,
          0.49
        ],
        "roof": [
          0.69,
          0.34,
          0.67
        ]
      },
      "props": [
        "house.gltf",
        "tree_oak",
        "market.gltf",
        "tree_detailed",
        "watchtower.gltf",
        "detail_forestA.gltf"
      ],
      "landmark": "castle.gltf"
    },
    {
      "index": 1,
      "floorRange": [
        101,
        200
      ],
      "name": "🛴 시즌 2 킥보드",
      "world": "캔디 왕국",
      "vehicle": "킥보드",
      "vehicleId": "kickboard",
      "speedMult": 1.38,
      "palette": {
        "ground": [
          0.95,
          0.64,
          0.79
        ],
        "road": [
          0.78,
          0.44,
          0.64
        ],
        "edge": [
          1.0,
          0.91,
          0.77
        ],
        "leaf": [
          0.98,
          0.48,
          0.69
        ],
        "roof": [
          0.49,
          0.75,
          0.94
        ]
      },
      "props": [
        "cake-birthday",
        "cupcake",
        "donut-sprinkles",
        "ice-cream",
        "candy-bar",
        "muffin"
      ],
      "landmark": "cake-birthday"
    },
    {
      "index": 2,
      "floorRange": [
        201,
        300
      ],
      "name": "🚲 시즌 3 자전거",
      "world": "구름 도시",
      "vehicle": "자전거",
      "vehicleId": "bicycle",
      "speedMult": 1.48,
      "palette": {
        "ground": [
          0.69,
          0.85,
          0.96
        ],
        "road": [
          0.44,
          0.68,
          0.86
        ],
        "edge": [
          0.91,
          0.98,
          1.0
        ],
        "leaf": [
          0.89,
          0.97,
          1.0
        ],
        "roof": [
          0.53,
          0.56,
          0.89
        ]
      },
      "props": [
        "watchtower.gltf",
        "castle.gltf",
        "house.gltf",
        "tree_pineRoundA",
        "market.gltf",
        "detail_treeA.gltf"
      ],
      "landmark": "castle.gltf"
    },
    {
      "index": 3,
      "floorRange": [
        301,
        400
      ],
      "name": "🏎️ 시즌 4 카트",
      "world": "우주 정거장",
      "vehicle": "카트",
      "vehicleId": "kart",
      "speedMult": 1.6,
      "palette": {
        "ground": [
          0.15,
          0.19,
          0.34
        ],
        "road": [
          0.25,
          0.32,
          0.52
        ],
        "edge": [
          0.36,
          0.94,
          1.0
        ],
        "leaf": [
          0.48,
          0.46,
          0.83
        ],
        "roof": [
          0.68,
          0.45,
          0.94
        ]
      },
      "props": [
        "rocket_baseA",
        "corridor",
        "rocket_topA",
        "corridor_cornerRound",
        "chimney_detailed",
        "barrels"
      ],
      "landmark": "rocket_baseA"
    }
  ],
  "courseNames": [
    [
      "반짝이 숲길",
      "별사탕 언덕",
      "달빛 버섯길",
      "은하수 개울",
      "무지개 광장",
      "솜구름 터널",
      "별가루 협곡",
      "요정의 정원",
      "오로라 다리",
      "반딧불 골짜기"
    ],
    [
      "젤리 롤러코스터",
      "마시멜로 협곡",
      "캔디 지그재그",
      "초코 분수길",
      "솜사탕 회전로",
      "막대사탕 다리",
      "젤리빈 미로",
      "카라멜 급경사",
      "쿠키 성벽길",
      "슈가 크리스털"
    ],
    [
      "구름 위 산책로",
      "바람개비 고개",
      "천둥 구름길",
      "무중력 정원",
      "새벽 안개다리",
      "하늘섬 순환로",
      "비눗방울 터널",
      "바람의 계단",
      "푸른 노을길",
      "솜구름 폭포"
    ],
    [
      "달 기지 외곽로",
      "토성 고리길",
      "혜성 추적 코스",
      "우주 엘리베이터",
      "화성 크레이터",
      "별자리 회랑",
      "성운 미로",
      "위성 도킹로",
      "블랙홀 가장자리",
      "은하 관문"
    ]
  ],
  "vehicleMounts": {
    "runner": {
      "id": "runner",
      "label": "운동화 러너",
      "meshKind": "XX",
      "rideClip": "RunCycle",
      "lobbyClip": "Idle",
      "characterOffset": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "vehicleOffset": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "characterScale": 1.0,
      "vehicleScale": 1.0,
      "facingYaw": { "race": 3.141592653589793, "lobby": 0.0, "modelYawOffset": 0.0 },
      "groundY": 0.0,
      "shadowScale": [0.58, 0.025, 0.43],
      "cosmeticYOffset": 0.0,
      "cameraOffset": { "lobbyY": 2.15, "lobbyZ": 4.75, "lookY": 1.08 }
    },
    "kickboard": {
      "id": "kickboard",
      "label": "킥보드",
      "meshKind": "KB",
      "rideClip": "KickboardRide",
      "lobbyClip": "KickboardRide",
      "characterOffset": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "vehicleOffset": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "characterScale": 1.0,
      "vehicleScale": 1.0,
      "facingYaw": { "race": 3.141592653589793, "lobby": 0.0, "modelYawOffset": 0.0 },
      "groundY": 0.0,
      "shadowScale": [0.68, 0.025, 0.85],
      "cosmeticYOffset": 0.08,
      "cameraOffset": { "lobbyY": 2.25, "lobbyZ": 5.05, "lookY": 1.12 }
    },
    "bicycle": {
      "id": "bicycle",
      "label": "자전거",
      "meshKind": "BK",
      "rideClip": "BicycleRide",
      "lobbyClip": "BicycleRide",
      "characterOffset": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "vehicleOffset": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "characterScale": 1.0,
      "vehicleScale": 1.0,
      "facingYaw": { "race": 3.141592653589793, "lobby": 0.0, "modelYawOffset": 0.0 },
      "groundY": 0.0,
      "shadowScale": [0.72, 0.025, 1.05],
      "cosmeticYOffset": 0.14,
      "cameraOffset": { "lobbyY": 2.35, "lobbyZ": 5.25, "lookY": 1.16 }
    },
    "kart": {
      "id": "kart",
      "label": "카트",
      "meshKind": "KT",
      "rideClip": "KartDrive",
      "lobbyClip": "KartDrive",
      "characterOffset": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "vehicleOffset": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "characterScale": 1.0,
      "vehicleScale": 1.0,
      "facingYaw": { "race": 3.141592653589793, "lobby": 0.0, "modelYawOffset": 0.0 },
      "groundY": 0.0,
      "shadowScale": [1.05, 0.025, 1.25],
      "cosmeticYOffset": -0.10,
      "cameraOffset": { "lobbyY": 2.30, "lobbyZ": 5.45, "lookY": 1.02 }
    }
  },
  "models": {
    "useExternalGlb": true,
    "glbOnly": true,
    "disableBuiltinFallback": true,
    "cacheBuster": "m30_01_black_ai",
    "activePack": "master30_01_black_ai",
    "autoGround": true,
    "externalScale": 1.08,
    "lodPolicy": {
      "default": "game",
      "autoLiteMaxMemoryGb": 4,
      "autoLiteMaxCores": 4
    },
    "porong": {
      "runner": "./assets/models/PORONG_RUN_M30_GAME.glb",
      "kickboard": "./assets/models/PORONG_SCOOTER_M30_GAME.glb",
      "bicycle": "./assets/models/PORONG_BIKE_M30_GAME.glb",
      "kart": "./assets/models/PORONG_KART_M30_GAME.glb"
    },
    "porongLod": {
      "game": {
        "runner": "./assets/models/PORONG_RUN_M30_GAME.glb",
        "kickboard": "./assets/models/PORONG_SCOOTER_M30_GAME.glb",
        "bicycle": "./assets/models/PORONG_BIKE_M30_GAME.glb",
        "kart": "./assets/models/PORONG_KART_M30_GAME.glb"
      },
      "lite": {
        "runner": "./assets/models/PORONG_RUN_M30_LITE.glb",
        "kickboard": "./assets/models/PORONG_SCOOTER_M30_LITE.glb",
        "bicycle": "./assets/models/PORONG_BIKE_M30_LITE.glb",
        "kart": "./assets/models/PORONG_KART_M30_LITE.glb"
      }
    },
    "lumi": {
      "runner": "./assets/models/LUMI_RUN_M30_GAME.glb",
      "kickboard": "./assets/models/LUMI_SCOOTER_M30_GAME.glb",
      "bicycle": "./assets/models/LUMI_BIKE_M30_GAME.glb",
      "kart": "./assets/models/LUMI_KART_M30_GAME.glb"
    },
    "lumiLod": {
      "game": {
        "runner": "./assets/models/LUMI_RUN_M30_GAME.glb",
        "kickboard": "./assets/models/LUMI_SCOOTER_M30_GAME.glb",
        "bicycle": "./assets/models/LUMI_BIKE_M30_GAME.glb",
        "kart": "./assets/models/LUMI_KART_M30_GAME.glb"
      },
      "lite": {
        "runner": "./assets/models/LUMI_RUN_M30_LITE.glb",
        "kickboard": "./assets/models/LUMI_SCOOTER_M30_LITE.glb",
        "bicycle": "./assets/models/LUMI_BIKE_M30_LITE.glb",
        "kart": "./assets/models/LUMI_KART_M30_LITE.glb"
      }
    },
    "black": {
      "runner": "./assets/models/BLACK_RUN_M30_GAME.glb",
      "kickboard": "./assets/models/BLACK_SCOOTER_M30_GAME.glb",
      "bicycle": "./assets/models/BLACK_BIKE_M30_GAME.glb",
      "kart": "./assets/models/BLACK_KART_M30_GAME.glb"
    },
    "blackLod": {
      "game": {
        "runner": "./assets/models/BLACK_RUN_M30_GAME.glb",
        "kickboard": "./assets/models/BLACK_SCOOTER_M30_GAME.glb",
        "bicycle": "./assets/models/BLACK_BIKE_M30_GAME.glb",
        "kart": "./assets/models/BLACK_KART_M30_GAME.glb"
      },
      "lite": {
        "runner": "./assets/models/BLACK_RUN_M30_LITE.glb",
        "kickboard": "./assets/models/BLACK_SCOOTER_M30_LITE.glb",
        "bicycle": "./assets/models/BLACK_BIKE_M30_LITE.glb",
        "kart": "./assets/models/BLACK_KART_M30_LITE.glb"
      }
    }
  },
  "characterMountOverrides": {
    "black": {
      "runner": { "characterScale": 1.0, "cosmeticYOffset": 0.02 },
      "kickboard": { "characterScale": 1.0, "cosmeticYOffset": 0.08 },
      "bicycle": { "characterScale": 1.0, "cosmeticYOffset": 0.14 },
      "kart": { "characterScale": 1.0, "cosmeticYOffset": -0.08 }
    }
  },
  "coopPairs": [
    { "id": "porong_lumi", "label": "포롱(언니) + 루미(동생)", "members": [0, 1] },
    { "id": "porong_black", "label": "포롱(언니) + 블랙(엄마)", "members": [0, 2] },
    { "id": "lumi_black", "label": "루미(동생) + 블랙(엄마)", "members": [1, 2] }
  ],
  "firebase": {
    "databaseURL": "https://our-fridge-170a1-default-rtdb.asia-southeast1.firebasedatabase.app"
  },
  "ui": {
    "lobbyStartButtonLabel": "🚀 게임속으로 출발",
    "hideDuplicateButtonsInLaunchModal": true,
    "shopSidePlacement": "left-dock-character-visible",
    "soloCharacterSelectable": true
  }
};
window.STARLIGHT_DEFAULT_SHOP = {
  "version": "MASTER30-01-black-ai",
  "currencyLabel": "조각",
  "allowMultiEquip": true,
  "categories": [
    { "id": "all", "label": "전체", "emoji": "✨" },
    { "id": "head", "label": "머리", "emoji": "👑" },
    { "id": "back", "label": "등", "emoji": "🪽" },
    { "id": "trail", "label": "발자국", "emoji": "🌈" },
    { "id": "aura", "label": "오라", "emoji": "🌌" }
  ],
  "items": [
    {
      "id": 0,
      "name": "별빛 왕관",
      "cost": 30,
      "emoji": "👑",
      "slot": "head",
      "desc": "반짝이는 황금 별빛 왕관",
      "visual": { "preset": "crown", "color": [1.0, 0.84, 0.24], "accent": [1.0, 0.96, 0.55] }
    },
    {
      "id": 1,
      "name": "무지개 발자국",
      "cost": 45,
      "emoji": "🌈",
      "slot": "trail",
      "desc": "달릴 때마다 남는 알록달록 발자국",
      "visual": { "preset": "rainbow_trail", "color": [1.0, 0.42, 0.64], "accent": [0.35, 0.92, 0.82] }
    },
    {
      "id": 2,
      "name": "요정 날개",
      "cost": 60,
      "emoji": "🪽",
      "slot": "back",
      "desc": "살랑이는 라벤더 요정 날개",
      "visual": { "preset": "wings", "color": [0.82, 0.72, 1.0], "accent": [1.0, 0.88, 0.98] }
    },
    {
      "id": 3,
      "name": "은하 오라",
      "cost": 80,
      "emoji": "🌌",
      "slot": "aura",
      "desc": "주변을 감싸는 은하수 별빛 링",
      "visual": { "preset": "galaxy_aura", "color": [1.0, 0.83, 0.45], "accent": [0.68, 0.58, 1.0] }
    },
    {
      "id": 4,
      "name": "사탕 리본 머리띠",
      "cost": 35,
      "emoji": "🎀",
      "slot": "head",
      "desc": "달콤한 캔디 컬러 리본 장식",
      "visual": { "preset": "ribbon", "color": [1.0, 0.48, 0.74], "accent": [1.0, 0.88, 0.94] }
    },
    {
      "id": 5,
      "name": "구름 솜사탕 꼬리",
      "cost": 55,
      "emoji": "☁️",
      "slot": "back",
      "desc": "몽실몽실 하늘 구름 장식",
      "visual": { "preset": "cloud_tail", "color": [0.95, 0.98, 1.0], "accent": [0.76, 0.92, 1.0] }
    },
    {
      "id": 6,
      "name": "별가루 슈즈 트레일",
      "cost": 70,
      "emoji": "✨",
      "slot": "trail",
      "desc": "운동화·킥보드·자전거·카트에 빛나는 별가루",
      "visual": { "preset": "stardust_trail", "color": [1.0, 0.95, 0.65], "accent": [0.68, 0.94, 1.0] }
    },
    {
      "id": 7,
      "name": "오로라 헤일로",
      "cost": 95,
      "emoji": "💫",
      "slot": "aura",
      "desc": "탑 정상에 어울리는 오로라 빛 고리",
      "visual": { "preset": "aurora_halo", "color": [0.48, 0.96, 1.0], "accent": [0.92, 0.58, 1.0] }
    },
    {
      "id": 8,
      "name": "하트 별빛 티아라",
      "cost": 50,
      "emoji": "💖",
      "slot": "head",
      "desc": "핑크 크리스털 하트 보석 티아라",
      "visual": { "preset": "tiara", "color": [1.0, 0.42, 0.68], "accent": [1.0, 0.92, 0.52] }
    },
    {
      "id": 9,
      "name": "유성우 별빛 망토",
      "cost": 85,
      "emoji": "🌠",
      "slot": "back",
      "desc": "등 뒤로 반짝이는 밤하늘 별빛 망토",
      "visual": { "preset": "star_cape", "color": [0.36, 0.42, 0.88], "accent": [1.0, 0.86, 0.36] }
    }
  ]
};