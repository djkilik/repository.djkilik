# 🚗 네비 3사 경로 비교 (TMAP · 네이버 · 카카오)

도착지를 검색하면 **TMAP, 네이버 지도, 카카오** 세 곳의 자동차 최적 경로를
한 번에 불러와 **예상 시간 · 거리 · 통행료 · 도착 시각**을 나란히 비교합니다.

- 지도 위에 세 경로를 색깔별로 겹쳐서 표시 (TMAP 빨강 / 네이버 초록 / 카카오 노랑)
- 가장 빠른 경로, 가장 짧은 경로, 통행료가 가장 싼 경로에 배지 표시
- 각 카드의 버튼으로 해당 앱을 바로 열어 안내 시작 (휴대폰에 앱 설치 필요)
- 출발지를 비워두면 현재 위치(GPS)에서 출발
- 아이폰 **단축어 위젯**으로 자주 가는 곳을 한 번에 비교 (아래 📌 위젯 · 바로가기)

## 휴대폰에서 쓰기 (Vercel에 올리기)

PC를 켜 두지 않아도 휴대폰에서 언제든 쓰려면 인터넷에 올려야 합니다.
[Vercel](https://vercel.com)은 개인·비상업용이면 무료이고, 웹사이트에서 클릭만으로 올릴 수 있습니다.

1. [vercel.com](https://vercel.com) → **Sign Up** → **Continue with GitHub** (Hobby 선택)
2. **Add New → Project** → 이 저장소(`repository.djkilik`) **Import**
   - 목록에 안 보이면 GitHub 접근 권한을 허용하세요.
3. **Root Directory** 옆 **Edit** → `nav-compare` 선택
4. **Environment Variables**에 아래 5개 입력

   | 이름 (Key) | 값 (Value) |
   |---|---|
   | `TMAP_APP_KEY` | TMAP App Key |
   | `KAKAO_REST_API_KEY` | 카카오 REST API 키 |
   | `NAVER_CLIENT_ID` | 네이버 Client ID |
   | `NAVER_CLIENT_SECRET` | 네이버 Client Secret |
   | `ACCESS_CODE` | 직접 정한 비밀번호 (예: 숫자 6자리) |

5. **Deploy** → 끝나면 `https://○○○.vercel.app` 주소가 나옵니다.
6. 휴대폰에서 그 주소를 열고 → 접근 코드 입력 (처음 한 번만) → **홈 화면에 추가**

- 배포한 뒤에 키를 넣거나 바꿨다면, **Settings → Environment Variables**에서 고치고
  **Deployments**에서 최신 배포를 **Redeploy** 해야 반영됩니다.
- `ACCESS_CODE`는 남이 주소를 알아내도 내 API 사용량을 쓰지 못하게 막는 비밀번호입니다.
  넣지 않으면 누구나 쓸 수 있으니 꼭 넣으세요.
- 접근 코드는 화면 맨 위 **🔒 입력칸**에 넣습니다. 한글 코드도 됩니다.
  "맞지 않습니다"가 나오면 한/영 전환 · 대소문자 · 띄어쓰기를 확인하세요.
- 접근 코드를 바꾸려면: **Settings → Environment Variables**에서 `ACCESS_CODE`를 고치고
  **Redeploy** → 휴대폰에서 다시 열면 입력칸이 나옵니다.
  화면 맨 아래 **🔑 접근 코드 다시 입력**으로 언제든 다시 넣을 수도 있습니다.

## PC에서 실행 (테스트용)

필요한 것: Node.js 18 이상 (추가 설치 패키지 없음)

```bash
cd nav-compare
cp .env.example .env     # 키 입력 (아래 참고)
node server.js           # → http://localhost:3000
```

- 키가 **하나도 없으면**: 데모 모드(가상 경로, 점선)로 화면만 미리 볼 수 있습니다.
- 키가 **일부만 있으면**: 키 없는 회사는 비교에서 빠집니다. (가짜 데이터를 섞지 않음)
- 실제로 비교하려면 키가 **2곳 이상** 필요합니다.
- `.env` 파일은 git에 올라가지 않게 막아 두었습니다. 키는 다른 사람에게 보여주지 마세요.

> 휴대폰에서 현재 위치를 쓰려면 브라우저 정책상 **HTTPS** 주소가 필요합니다.
> PC에서 실행한 주소(http://…)로는 휴대폰 위치를 못 씁니다. 휴대폰용은 위의 Vercel 방법을 쓰세요.

## API 키 발급 방법

키는 회사마다 **본인 계정으로 직접** 받아야 합니다.
(약관 동의, 결제수단 등록, 과금 책임이 모두 계정 주인에게 있습니다.)
아래 조건은 2026년 11월에 확인한 내용이며, 바뀔 수 있습니다.

| 서비스 | 받을 값 | 비용 |
|---|---|---|
| TMAP | 앱 키 1개 | 무료 (경로 하루 1,000건) |
| 카카오 | REST API 키 1개 | 비상업 개인용은 무료 쿼터 안에서 사용 |
| 네이버 | Client ID + Client Secret | 무료 (경로 월 60,000건), 넘으면 건당 5원 |

### 1) TMAP → `TMAP_APP_KEY`

1. [SK open API](https://openapi.sk.com) 회원가입 · 로그인
2. 메뉴 **PRODUCTS → 교통/위치 → TMAP**
3. TMAP 페이지 아래쪽 **API 사용요금** → **Free(무료체험)** "사용하기"
   ([요금제 가입 화면 바로가기](https://openapi.sk.com/products/calc?svcSeq=4&menuSeq=5))
   - 프로젝트를 고르라는데 목록이 비어 있으면, **대시보드**에서 프로젝트를 먼저 만드세요.
4. **대시보드** → 프로젝트 화면에서 **App Key** 복사 → `.env`에 입력

- 자동차 경로안내 무료 한도: 하루 1,000건
  ([요금표](https://openapi.sk.com/products/calc?svcSeq=4&menuSeq=5))
- 받은 데이터를 24시간 넘게 저장하면 안 됩니다. 이 앱은 저장하지 않습니다.
  ([약관](https://tmapapi.tmapmobility.com/terms.html))
- 화면 메뉴 이름은 바뀔 수 있습니다.

### 2) 카카오 → `KAKAO_REST_API_KEY`

1. [Kakao Developers](https://developers.kakao.com)에 카카오 계정으로 로그인
2. 오른쪽 위 **앱 → 앱 생성** → 앱 이름 입력 → 저장
3. 만든 앱 → **플랫폼 키** → **REST API 키** 복사 → `.env`에 입력
   ([앱 설정 문서](https://developers.kakao.com/docs/ko/app-setting/app))
4. 같은 앱 설정에서 **카카오맵**을 찾아 사용 설정 **ON** (장소 검색에 필요)
   ([공지](https://devtalk.kakao.com/t/api/140875))

- 자동차 길찾기는 공식 문서상 "제휴 파트너용"입니다.
  다만 카카오모빌리티 담당자가 데브톡에서 "비상업적 이용은 무료 쿼터 안에서
  별도 제휴 없이 바로 사용 가능"이라고 답했습니다.
  ([답변 1](https://devtalk.kakao.com/t/directions-api/150862),
  [답변 2](https://devtalk.kakao.com/t/directions-api/151177))
- 상업적으로 쓰면 쿼터 안이라도 제휴 계약이 필요합니다.
- 403 오류가 나면: 카카오맵 사용 설정 확인 →
  그래도 안 되면 데브톡 카카오내비 게시판에 앱 ID와 사용 목적을 적어 요청하세요.

### 3) 네이버 → `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`

1. [네이버 클라우드 플랫폼](https://www.ncloud.com) 회원가입 + 결제수단 등록
2. 콘솔 → Services → Application Services → **Maps** → 이용 신청 → 약관 동의
   (옛 **AI·NAVER API** 메뉴가 아니라 **Maps** 메뉴입니다)
3. **Application 등록** → API 목록에서 **Directions 5 체크**
   (체크 안 하면 429 오류)
4. Application 목록의 **인증 정보** 버튼 → **Client ID / Client Secret**을 `.env`에 입력
   ([Application 가이드](https://guide.ncloud-docs.com/docs/application-maps-app-vpc))

- 요금: Directions 5는 **월 60,000건까지 무료**, 넘으면 건당 5원 (VAT 별도).
  무료 이용량은 대표 계정 1개(Maps를 처음 쓴 계정)에만 적용됩니다.
  ([요금표](https://www.ncloud.com/charge/region/jp),
  [Maps 요금 탭](https://www.ncloud.com/product/applicationService/maps#pricing))
- 하루 2,000번 넘게 비교하지 않으면 개인용으로는 사실상 무료입니다.
- 반드시 **새 Maps 상품**에서 키를 받으세요.
  옛 "AI NAVER API" 지도 API는 2026-11-24 18시에 종료됐습니다.
  ([종료 공지](https://www.ncloud.com/support/notice/all/2200))
  "2025-07-01부터 무료 이용량 종료" 공지도 이 옛 상품 이야기입니다.
  ([공지](https://www.gov-ncloud.com/support/notice/all/528))
- 무료 한도를 넘으면 청구되므로 콘솔에서 **이용 한도 설정**을 켜 두세요.
  ([가이드](https://guide.ncloud-docs.com/docs/maps-procedure))

장소 검색은 카카오 키가 있으면 카카오 로컬 API, 없으면 TMAP POI 검색을 씁니다.

- 카카오 키가 있으면 **장소 이름**(예: 망포역)과 **주소·지역명**(예: 망포동, 영통로 200)을 모두 찾습니다.
  - 키워드(장소) 검색은 질의어에서 지역명을 따로 떼어 내고 찾기 때문에, 지역명만 넣으면 결과가 없을 수 있습니다.
    ([키워드 검색 문서](https://developers.kakao.com/docs/latest/ko/local/dev-guide#search-by-keyword))
  - 그래서 주소처럼 보이거나 키워드 결과가 없으면 **주소 검색**도 함께 씁니다.
    ([주소 검색 문서](https://developers.kakao.com/docs/latest/ko/local/dev-guide#address-coord))
- 동 이름처럼 넓은 지역을 고르면, 카카오가 알려주는 그 지역의 대표 지점까지 경로를 비교합니다.
  목록에는 "주소 · … (지역 대표 지점)"으로 표시됩니다.

## 📌 위젯 · 바로가기 (아이폰 단축어)

웹앱은 아이폰 위젯을 직접 만들 수 없어서, 아이폰 기본 앱인 **단축어**의 위젯을 씁니다.
위젯을 누르면 아래 주소가 열리고, 지금 위치에서 바로 비교를 시작합니다.

| 주소 | 동작 |
|---|---|
| `/?to=인천대공원&name=공원` | 열 때마다 검색어로 **새로 검색**해서<br>첫 번째 결과로 비교 |
| `/?name=집&lat=37.12345&lng=127.12345` | 폰 GPS로 저장한 위치<br>(집·회사 등)로 비교 |

- 화면 아래 **📌 위젯 · 바로가기 만들기**에서 주소를 만들고 복사합니다.
- 단축어 앱: **동작 추가 → URL 열기** → 주소 붙여넣기
  → **이름 변경**(예: 집 비교) → **완료**
- 홈 화면 빈 곳 길게 누르기 → **편집 → 위젯 추가 → 단축어** → **위젯 추가**
  → 위젯을 길게 눌러 **위젯 편집**에서 만든 단축어 고르기
- "시리야, 집 비교"처럼 단축어 이름을 말해도 실행됩니다.
- 단축어는 사파리로 열립니다. 홈 화면 앱과 저장 공간이 따로라서,
  사파리에서 처음 한 번은 접근 코드를 다시 넣어야 할 수 있습니다.
- 카카오 정책에 맞춰 검색 결과(장소 이름·좌표)는 주소에 넣지 않습니다.
  주소에는 사용자가 직접 쓴 검색어·이름과 폰 GPS 좌표만 들어갑니다.
- 근거:
  [단축어 위젯](https://support.apple.com/ko-kr/guide/shortcuts/apd029b36d05/ios) ·
  [단축어 만들기](https://support.apple.com/ko-kr/guide/shortcuts/apd84c576f8c/ios) ·
  [URL 열기 동작](https://support.apple.com/ko-kr/guide/shortcuts/apd621a1ad7a/ios) ·
  [단축어 URL 스킴](https://support.apple.com/ko-kr/guide/shortcuts/apda283236d7/ios) ·
  [Siri로 실행](https://support.apple.com/ko-kr/guide/shortcuts/apd07c25bb38/ios) ·
  [아이폰 위젯 추가](https://support.apple.com/ko-kr/guide/iphone/iphb8f1bf206/ios) ·
  [카카오 데브톡 152308 (저장 범위)](https://devtalk.kakao.com/t/api-1/152308) ·
  [WebKit 버그 181849 (저장 공간 분리)](https://bugs.webkit.org/show_bug.cgi?id=181849)

## 알아둘 점

- **공개 API ≠ 실제 앱.** 세 회사 모두 개발자용 API를 제공하지만, 휴대폰 앱이 쓰는
  엔진·옵션·실시간 교통 반영 방식과 완전히 같다는 보장은 없습니다. 비교 결과는
  "참고용"으로 보세요.
- 비교 기준 옵션: TMAP `searchOption=0`(추천), 네이버 `traoptimal`(실시간 최적),
  카카오 `priority=RECOMMEND`(추천).
- 네이버는 응답 시간이 **밀리초** 단위라 서버에서 초로 바꿔 비교합니다.
- API 키는 서버(`server.js`)에서만 쓰고 브라우저로 보내지 않습니다.
  각 사 API는 브라우저 직접 호출(CORS)을 막는 경우가 있어 서버를 거치는 구조입니다.
- 카카오 로컬 API 약관상 검색 결과를 저장(캐싱)하지 않고 실시간 호출만 합니다.
- 데모 화면: `screenshot-demo.png`
- 지도 그리기: [Leaflet 1.9.4](https://leafletjs.com) (BSD-2, `public/vendor/leaflet`) + OpenStreetMap 타일

## 파일 구조

```
nav-compare/
├── lib/core.js        # 핵심 로직: 3사 API 호출, 결과 정리, 데모 모드, 접근 코드 확인
├── api/*.js           # Vercel에서 실행되는 함수 (config, search, routes)
├── server.js          # PC에서 실행하는 서버 (node server.js)
├── vercel.json        # Vercel 설정 (public 폴더를 화면으로 사용)
├── public/index.html  # 화면 (검색, 지도, 비교 카드, 📌 바로가기)
├── public/icon*.png, manifest.webmanifest  # 홈 화면 아이콘·앱 이름
├── public/vendor/     # Leaflet
└── .env.example       # API 키 템플릿 (PC 실행용)
```
