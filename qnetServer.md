# Q-Net 시험 일정 API

## 1. Q-Net 서버 주소와 엔드포인트

**공통 주소(Base URL)**

```text
http://openapi.q-net.or.kr/api/service/rest/InquiryTestInformationNTQSVC
```

| 메서드와 경로 | 조회 내용 | Params |
|---|---|---|
| `GET /getJMList` | 특정 종목의 현재 연도 시험 일정 | `jmCd`, `ServiceKey` |
| `GET /getEList` | 기사·산업기사 시험 일정 | `ServiceKey` |
| `GET /getCList` | 기능사 시험 일정 | `ServiceKey` |
| `GET /getMCList` | 기능장 시험 일정 | `ServiceKey` |
| `GET /getPEList` | 기술사 시험 일정 | `ServiceKey` |
| `GET /getFeeList` | 특정 종목의 응시 수수료 | `jmCd`, `ServiceKey` |

## 2. 종목 코드(`jmCd`) 예시

| 자격증 | `jmCd` |
|---|---|
| 정보처리기사 | `1320` |
| 정보처리산업기사 | `2290` |
| 전기기사 | `1150` |

## 3. Postman 요청 예시

**Method:** `GET`  
**URL:** `http://openapi.q-net.or.kr/api/service/rest/InquiryTestInformationNTQSVC/getJMList`

| Params Key | Value |
|---|---|
| `jmCd` | `1320`, `2290`, `1150` 중 하나 |
| `ServiceKey` | `{{QNET_SERVICE_KEY}}` |

```text
GET …/getJMList?jmCd=1320&ServiceKey=실제_발급받은_인증키
```

## 4. 프로젝트 적용

- `api/qnet.js`: Vercel 서버 함수. 인증키는 서버 환경변수에서만 읽습니다.
- `server/qnet.js`: Q-Net 요청 및 XML 파싱, 날짜 검증과 캘린더 일정 변환.
- `src/api/qnet.js`: 브라우저의 API 호출과 중복 없는 일정 갱신.
- `src/components/QnetSync.jsx`: 캘린더의 종목 선택·가져오기 UI.
- 개발 및 미리보기 서버는 `vite.config.js`에서 같은 API 처리 함수를 연결합니다.

### 실행

1. `.env.example`을 참고하여 `.env.local`에 `QNET_SERVICE_KEY=발급받은_인증키`를 저장합니다. `VITE_` 접두사는 사용하지 않습니다.
2. 개발 서버를 재시작합니다: `npm run dev`.
3. 캘린더 메뉴에서 종목을 선택하고 **일정 가져오기 / 갱신**을 누릅니다.
4. 현재 연도의 필기·실기 원서접수 시작일과 마감일만 캘린더에 반영하고 가까운 일정 날짜로 이동합니다. 지난 일정만 있으면 첫 일정으로 이동합니다.

공식 API는 현재 연도만 조회하며, 연도 선택을 지원하지 않습니다. 캘린더에는 접수 시작일과 마감일에만 알림을 표시하며, 시험 기간·서류제출·합격 발표 기간은 표시하지 않습니다. 예전에 저장한 Q-Net 기간 일정에도 이 표시 기준을 적용합니다. 개인별 시험일은 수험표에서 확인해야 합니다.
가져온 일정은 기존 `planner-events` localStorage에 저장되어 새로고침 후 유지됩니다. 같은 종목·조회 연도는 교체하여 갱신하며 개인 일정과 다른 종목은 유지합니다. 오류 또는 빈 응답이면 기존 일정을 삭제하지 않습니다.

### Vercel

프로젝트 Settings의 Environment Variables에 `QNET_SERVICE_KEY`를 Production/Preview 환경에 등록한 뒤 재배포합니다. 로컬 `.env.local` 파일은 업로드하지 않습니다. Vercel은 루트 `api/qnet.js`를 서버 함수로 실행하므로 별도 서버 배포는 필요 없습니다. 단순 정적 호스팅에서는 `/api/qnet` 서버가 별도로 필요합니다.

### 확인

```sh
node --test tests/qnet.test.js
npm run build
```

요청 파라미터의 실제 명칭은 공식 문서에 따라 소문자 `serviceKey`를 사용합니다. 인코딩·디코딩 인증키 모두 한 번만 URL 인코딩합니다.
공식 응답 필드: https://www.data.go.kr/data/15003029/openapi.do
