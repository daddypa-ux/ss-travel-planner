# 여정 · 여행 플래너 4.4

여행지별 일정, 지도, 예산, 준비물을 관리하고 공유하는 웹 앱입니다. 한국어·영어·베트남어 화면을 지원합니다. 앱은 정적 파일로 실행하고 여행 데이터는 사용자의 브라우저에 저장합니다.

## Vercel 배포

화면은 기존 Vercel 프로젝트에 배포합니다. GitHub의 기존 `package.json` 위치에 이 폴더의 소스를 올리고 빌드 명령 `npm run build`, 출력 폴더 `dist`를 사용하세요.

### 장소 이름 검색 (4.4부터 Vercel만으로 동작)

`api/places.js`가 Vercel Function으로 함께 배포되고, `public/place-search-config.json`의 `endpoint`는 `/api/places`로 설정돼 있습니다. **GitHub에 올리면 추가 설정 없이 이름 검색이 켜집니다.** 별도 계정이나 키가 필요 없습니다.

- 같은 검색어 결과는 Vercel CDN에 7일간 저장돼 모든 방문자가 함께 사용합니다. 외부 검색은 1.1초에 최대 1회로 제한하고, 검색 서비스가 제한을 걸면 60초간 쉽니다.
- 검색을 끄려면 Vercel 프로젝트 설정 › Environment Variables에 `SEARCH_ENABLED` = `false`를 추가하고 다시 배포합니다.
- 방문자가 많아져 전체 앱 단위의 엄격한 속도 제한이 필요하면 아래 Cloudflare Worker 방식으로 바꿀 수 있습니다(선택 사항).

### 링크 미리보기 (카카오톡 등)

`index.html`에 미리보기 제목·설명·이미지(`public/og-image.jpg`)가 들어 있습니다. 이미지 주소는 빌드 때 Vercel의 대표 도메인으로 자동 입력됩니다. 다른 도메인을 쓰려면 환경 변수 `SITE_URL`(예: `https://example.com`)을 추가하세요. 카카오톡은 미리보기를 캐시하므로, 바뀐 미리보기가 바로 안 보이면 [카카오 공유 디버거](https://developers.kakao.com/tool/debugger/sharing)에서 사이트 주소의 캐시를 초기화하세요.

### 홈 화면 앱 (PWA)

`manifest.webmanifest`와 `sw.js`로 휴대폰 홈 화면에 앱처럼 추가할 수 있습니다. 메뉴(…)의 **홈 화면에 앱 추가**를 누르면 Android·PC Chrome/Edge에서는 설치 창이, iPhone에서는 Safari 추가 방법이 표시됩니다. 한 번 연 뒤에는 인터넷이 없어도 화면과 저장된 여행이 열립니다(지도·검색은 연결 필요).

### (선택) Cloudflare Worker로 검색 중계

### 최초 연결

1. Cloudflare 계정의 **Workers Free 요금제**를 확인합니다. 무료 한도를 초과하면 작업이 실패하는 방식으로 운영합니다. 이 패키지는 Cloudflare 유료 요금제로 전환하는 동작을 포함하지 않습니다. [무료 요금제와 Durable Objects 한도](https://developers.cloudflare.com/durable-objects/platform/pricing/)
2. `worker/wrangler.jsonc`의 `ALLOWED_ORIGIN`과 `APP_URL`을 실제 Vercel 공개 사이트 주소로 바꿉니다. 예를 들어 `https://my-planner.vercel.app`처럼 경로와 마지막 슬래시를 제외한 주소를 입력합니다.
3. Node.js가 설치된 컴퓨터에서 이 프로젝트 폴더를 열고 아래 명령으로 로그인한 뒤 검색 중계를 배포합니다. 배포 대상은 설정 파일에 적힌 `ss-travel-planner-search`입니다.

```bash
npx wrangler@4 login
npx wrangler@4 deploy --config worker/wrangler.jsonc
```

4. 완료 화면의 실제 Worker 주소에 `/api/places`를 붙여 (기본값 `/api/places` 대신) `public/place-search-config.json`의 `endpoint`에 입력합니다. 예시는 아래와 같습니다. 실제 발급 주소로 바꿔야 합니다.

```json
{
  "endpoint": "https://ss-travel-planner-search.YOUR-SUBDOMAIN.workers.dev/api/places"
}
```

5. 설정을 저장하고 GitHub에 올려 기존 Vercel 사이트를 다시 배포합니다. 직접 빌드 파일을 사용하는 경우 `npm run build`로 갱신합니다.
6. 일정 추가에서 장소 이름을 입력하고 **이름으로 위치 검색**을 누릅니다. 주소를 확인해 결과를 선택하고 **일정에 추가**를 누르면 핀도 함께 저장됩니다. 공개 사이트에서 실제 검색으로 연결을 확인하세요.

Cloudflare Git 연동으로 검색 중계만 배포할 수도 있습니다. 동일한 저장소에서 루트 디렉터리는 프로젝트 폴더, 배포 명령은 `npx wrangler@4 deploy --config worker/wrangler.jsonc`를 사용합니다. 검색 중계는 한 개만 운영해 모든 이용자의 요청이 같은 제한을 공유하도록 하세요. [Workers Builds 설정](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

### 검색 제한과 운영

- 사용자가 **검색 버튼**을 눌렀을 때 요청합니다. 도시·국가 기준 검색을 켜거나 끌 수 있습니다.
- 검색 중계의 단일 Durable Object가 전체 이용자의 새로운 외부 검색 요청을 최소 1.1초 간격으로 조절합니다. 동시에 들어온 요청에는 잠시 후 다시 검색하도록 안내합니다.
- 동일한 검색 결과는 최대 7일 동안 재사용하고, 중계에 최대 200개의 검색 결과 묶음을 보관합니다. 검색 결과는 장소명·공개 주소·좌표입니다. 검색어와 여행지 정보는 검색 서비스로 전달되므로 공개된 장소를 검색하세요.
- 무료 중계 한도나 외부 검색 제한에 도달하면 이름 검색이 일시 중단될 수 있습니다. 화면의 지도에서 위치를 고르거나 Google 지도 링크를 사용할 수 있습니다.
- Workers Free의 SQLite 기반 Durable Object를 사용합니다. 무료 한도 초과 시 작업은 오류로 중단됩니다. **요금제 확인은 Cloudflare 계정에서 직접 해야 합니다.** Vercel의 기존 계정 요금제와 사용량은 별도로 적용됩니다. [Cloudflare Workers 요금](https://developers.cloudflare.com/workers/platform/pricing/)
- 검색은 OpenStreetMap Nominatim 공개 서비스를 이용합니다. [Nominatim 이용 정책](https://operations.osmfoundation.org/policies/nominatim/)에 따라 전체 앱 합산 초당 최대 1회, 적정 규모의 사용자 검색, 서비스 식별, 출처 표시와 캐시를 적용했습니다. 입력 중 자동완성·주기적 재검색·전체 장소 수집을 추가하지 마세요. 운영자는 정책 준수를 책임집니다. 공개 서비스는 접근을 제한하거나 정책을 바꿀 수 있습니다.
- 운영 중 검색을 끄려면 Worker의 `SEARCH_ENABLED`를 `false`로 설정합니다. 호환 검색 서비스로 바꿀 때는 `GEOCODER_URL`을 수정합니다. 프런트엔드 수정 없이 검색 제공자를 전환할 수 있습니다. 중계 주소가 바뀌면 사이트의 검색 설정 파일도 갱신합니다.

이미 저장한 여행이 있는 경우 이전 주소에서 **JSON 백업 다운로드**를 하세요. 사이트 주소를 바꾸면 브라우저는 새 사이트를 별도 저장 공간으로 취급합니다. 새 주소에서 **JSON 일정 불러오기**를 누르면 보관함에 추가됩니다. 이전 주소를 가리키는 공유 링크는 새 사이트로 자동 이동하지 않으므로 새 주소에서 열 여행을 저장한 뒤 공유 링크를 새로 만들 수 있습니다.

## 시작하기

1. **새 여행 만들기**에서 나라·지역, 도시, 출발일, 기간, 인원을 입력합니다. 첫 화면의 오사카 일정으로 사용법을 먼저 볼 수 있습니다.
2. **여행 통화**는 여행 비용을 입력하는 단위입니다. **환산 통화**는 비교할 단위입니다. 예를 들어 다낭 여행은 VND로 비용을 기록하고, 직접 입력한 환율로 KRW나 USD 금액을 함께 표시할 수 있습니다.
3. 일정·지도에서 날짜별 장소, 시간, 예상 비용, 메모, 위치를 등록합니다. 예산 화면은 날짜별·항목별 지출, 목표 예산, 1인당 비용을 보여줍니다.
4. **여행 보관함**에서 여행을 열거나 복사하고, 필요 없는 여행을 삭제할 수 있습니다. 준비물 추가·체크 및 인쇄 / PDF도 사용할 수 있습니다.

새 여행에서 국가·지역을 선택하면 해당 지역의 통화를 제안합니다. 여행 통화와 환산 통화는 직접 바꿀 수 있습니다. 금액이 이미 입력된 여행의 통화를 바꾸면 값의 의미가 달라지므로 저장 전에 확인합니다. 환율은 해당 여행에 직접 입력한 값만 사용합니다. 예를 들어 JPY는 100엔 기준, VND는 1,000동 기준으로 입력합니다.

## 세계 지도와 장소 검색

- **지도 보기**를 누르면 [OpenFreeMap](https://openfreemap.org) 무료 벡터 지도(API 키·가입 불필요)가 로드되고, 등록한 위치에 일정 순서대로 번호가 표시됩니다.
- 지도 글자는 화면 언어를 따릅니다. 한국어 화면에서는 OpenStreetMap에 등록된 한국어 이름(`name:ko`)을 표시하고, 한국어 이름이 없는 장소는 현지어 이름으로 표시합니다. 언어를 바꾸면 지도 글자도 바로 바뀝니다.
- 벡터 지도를 쓸 수 없는 환경(WebGL 미지원, 서버 연결 실패 등)에서는 기존 [OpenStreetMap 공개 지도](https://operations.osmfoundation.org/policies/tiles/)로 자동 전환합니다. 이 경우 지명은 현지어로 표시됩니다.
- 일정 편집 화면에서 장소 이름을 입력하고 **이름으로 위치 검색**을 눌러 결과를 선택합니다. 선택한 위치의 좌표가 자동 입력되고 지도에 핀이 표시됩니다. **Google 지도에서 장소 검색**으로도 장소를 확인할 수 있습니다. **지도 핀**에서 지도 위치를 선택하거나 쉼표로 나눈 위도와 경도를 붙여넣으면 일정에 위치가 저장됩니다.
- 일정 카드의 **다음 장소 길찾기**는 다음 일정까지의 경로를 Google 지도에서 엽니다. 앱 내 점선은 저장한 핀을 일정 순서대로 연결한 직선입니다.
- 지도 배경이 제한되거나 연결되지 않으면, 앱이 개요 지도를 불러와 핀을 표시합니다. 상세 위치와 실제 경로는 Google 지도 링크로도 열 수 있습니다. 공개 지도 서버는 사용량이 과도할 경우 요청을 제한할 수 있습니다.
- 외부 Google 검색과 길찾기는 [Google Maps URL](https://developers.google.com/maps/documentation/urls/get-started) 링크로 동작합니다. 검색 결과에서 위치를 확인한 뒤 플래너에 직접 등록합니다.

## 저장·공유·백업

- 이전 버전의 일정, 지도 핀, 준비물, 엔화 비용과 원화 환율은 같은 사이트 주소에서 읽거나 JSON 백업으로 옮길 수 있습니다. 기존 형식의 공유 링크도 지원합니다.
- 새 여행, 공유 링크에서 저장한 여행 및 백업에서 가져온 여행은 각각 보관함에 추가됩니다. 보관함은 현재 브라우저 기준입니다. 브라우저 저장 데이터 삭제나 기기 변경에 대비해 중요한 여행은 JSON으로 백업해 두세요.
- **공유하기**는 선택한 여행의 현재 일정과 예산 설정, 메모, 준비물을 담은 링크를 만듭니다. 공유 링크는 생성 당시의 사본입니다. 링크가 길어질 때는 JSON 파일을 이용합니다.
- 여행 기간을 줄여도 제외된 날의 일정은 저장되고, 다시 늘리면 표시됩니다. 현재 예산과 공유 링크에는 설정된 여행 기간만 반영됩니다. JSON 백업에는 보관된 날짜도 포함됩니다.
- 공유 창에서 **링크 복사하기**를 해당 탭에서 처음 누르면 링크 복사와 함께 **SS CONNECT LAB 블로그**가 새 탭으로 열립니다. 공유 창에 사전 안내가 표시됩니다.
- **JSON 백업 다운로드**를 해당 플래너 탭에서 처음 누르면 백업 파일 다운로드와 함께 **SS CONNECT LAB 블로그**가 새 탭으로 열립니다. 첫 다운로드 전에 안내가 표시됩니다. 팝업이 차단된 경우 상단의 블로그 바로가기를 이용하세요.
- **인쇄 / PDF**는 브라우저 인쇄 화면을 엽니다. 출력 대상에서 PDF 저장을 선택하면 전체 기간의 일정, 비용, 준비물을 PDF로 보관할 수 있습니다. 인쇄 화면을 닫으면 블로그 방문 버튼이 표시됩니다.
- **SS CONNECT LAB 블로그**는 PC와 모바일 화면 상단에서 직접 열 수 있습니다. 좁은 화면에는 **여행 블로그**로 표시됩니다. 일정 자동 저장은 현재 브라우저에서 이루어집니다.
- 화면 언어 설정은 현재 브라우저에 저장됩니다. 사용자가 입력하거나 가져온 여행 이름, 장소, 메모는 입력된 언어로 표시됩니다.

## 소스 파일로 실행하기

Node.js 20 이상에서 아래 명령을 사용할 수 있습니다. 배포 전에 수정된 파일을 반영하려면 `npm run build`로 `dist`를 다시 생성하세요.

```bash
npm ci
npm run dev
npm test
npm run build
npm run preview
```

클룩에 연결되는 여행 서비스 링크는 `src/data/affiliateLinks.js`에서 관리합니다. 사이트에 제휴 안내가 표시됩니다.

- Leaflet 라이브러리 라이선스는 [leaflet-LICENSE.txt](public/leaflet-LICENSE.txt)에 있습니다.
- 기본 지도와 나라 중심점은 [Natural Earth 5.1.2](https://www.naturalearthdata.com/about/terms-of-use/)를 사용합니다. 나라별 통화 제안은 [Unicode CLDR 48.2](https://github.com/unicode-org/cldr-json/tree/48.2.0) 데이터에 기반합니다. [Unicode 라이선스](public/unicode-LICENSE.txt)
