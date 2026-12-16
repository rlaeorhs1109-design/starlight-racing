# starlight-racing
STARLIGHT RACING - 별빛 무한의 탑 (설정·에셋·실행 코드 분리 구조)

## 폴더 구조
- `index.html`: 게임 화면·조작·렌더 실행 코드 (약 45KB로 경량화)
- `config/game.config.json`: 400층 시즌·속도·코스명·모델 경로 설정
- `config/shop.config.json`: 상점 아이템 목록 및 가격 설정
- `config/config.fallback.js`: 로컬(`file://`) 실행 시 오프라인 폴백 설정
- `assets/data/characters_rig.js`: 포롱·루미 3D 리깅 및 탈것 데이터
- `assets/data/scenery_pack.js`: 4개 월드 3D 배경 오브젝트 데이터
- `assets/icons/`: PWA 앱 아이콘
- `assets/models/`: 추후 Blender V4 GLB(`PORONG_V4.glb`, `LUMI_V4.glb`) 배치 폴더
