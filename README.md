# starlight-racing
STARLIGHT RACING — 별빛 무한의 탑 (`MASTER 29-04`)

## 주요 기능 (MASTER 29-04)
- **시작 화면 3D 대기 루프 & 출발 팝업**: 포롱·루미 정면 3D 대기 모션, 싱글 캐릭터 단독 선택(`포롱` / `루미`) 및 2인 협동 선택
- **꾸미기 상점 (오른쪽 드레싱룸)**: 10종 아이템 / 5개 카테고리, 보유 조각 표시, 중복 착용 3D 실시간 미리보기(앞/뒤/360°) 및 저장 유지
- **400층 무한의 탑 지도**: 아래→위 등반 경로, 현재 층 강조 마커, 시즌별 진행률 및 다음 탈것 해금 카운트다운
- **400층 시즌 전환 & 4종 탈것**:
  - 1~100층: 운동화 러너 (별빛 마을)
  - 101~200층: 킥보드 (캔디 왕국)
  - 201~300층: 자전거 (구름 도시)
  - 301~400층: 카트 (우주 정거장)
  - 401층+: 2회차 이상 순환 및 속도 스케일링
- **Blender 3D GLB 교체 슬롯**: `assets/js/glb_slot_loader.js`를 통해 Blender 3D 포롱·루미·탈것 GLB(8슬롯)를 실시간 전환하며, GLB 미배치 시 내장 3D 모델로 자동 폴백

## 폴더 구조
- `index.html`: 게임 화면·조작·WebGL 렌더 실행 코드
- `launch.html`, `manifest.webmanifest`, `sw.js`: PWA 런처 및 서비스 워커
- `config/game.config.json`: 400층 시즌·속도·탈것 기준점(`vehicleMounts`)·GLB 슬롯(`models`) 설정
- `config/shop.config.json`: 상점 아이템 목록·카테고리·3D 착용 프리셋 설정
- `config/config.fallback.js`: 로컬(`file://`) 실행 시 오프라인 폴백 설정
- `assets/js/glb_slot_loader.js`: 외부 CDN 없는 경량 WebGL 1.0 glTF 2.0(GLB) 로더 및 스키닝 렌더러
- `assets/data/characters_rig.js`: 내장 포롱·루미 3D 리깅 및 탈것 데이터(폴백용)
- `assets/data/scenery_pack.js`: 4개 월드 3D 배경 오브젝트 데이터
- `assets/icons/`: PWA 앱 아이콘
- `assets/models/`: Blender 3D GLB 8슬롯(`*_M29_04.glb`) 배치 폴더
