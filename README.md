# Twodolist

**Open Source Studio · 2026년 2학기 01분반 · 장시영, 송현근**

[서비스 열기](https://oss-final-rosy.vercel.app/) · [팀 저장소](https://github.com/CZEROJ/OSS_FINAL) · [원본 오픈소스](https://github.com/muhdabbasworks/todos-app-react)

Twodolist는 과제와 자격증 시험을 함께 준비하는 대학생을 위한 학습 플래너입니다. **All**에서 할 일을 모으고, **Weekly**에서 요일을 정한 뒤, **Today**에서 오늘 쓸 시간을 배정합니다. 학습을 마치면 **Statistics**에서 계획을 얼마나 실행했는지 확인할 수 있습니다.

![주간 계획 화면에서 할 일과 LMS 과제 마감일을 요일별로 함께 보는 예시](screenshots/desktop/03-weekly.png)

**주간 계획 예시** · 수요일 칸에서 메모리 관리 과제 마감과 개인 할 일을 함께 확인할 수 있습니다. [화면 크기별 캡처 보기](#실행-화면)

## 주요 기능

| 화면 | 할 수 있는 일 |
| --- | --- |
| Todo · All | 할 일을 추가하고 제목과 날짜를 수정합니다. 중요도(0~100)나 날짜로 정렬하거나 직접 순서를 바꿉니다. |
| Todo · Weekly | 요일 사이에서 할 일을 드래그하거나 방향키로 옮깁니다. LMS를 연결하면 같은 주의 과제 마감일도 확인할 수 있습니다. |
| Todo · Today | 오늘 할 일을 시간표에 배치하고, 완료 여부에 따라 목록을 필터링합니다. |
| Calendar · Certification | 월별 일정과 Q-Net 원서 접수·시험 기간을 비교하고 관심 시험을 즐겨찾기에 저장합니다. |
| Trends | GitHub 저장소와 개발 소식을 북마크하거나 학습할 항목을 할 일로 등록합니다. |
| Statistics | 주간·월별 완료율과 전체 완료율을 비교하고 타이머로 측정한 학습 기록을 관리합니다. |

### 키보드로 빠르게 입력하기

입력란 밖에서 `/`를 눌러 앱의 터미널을 열고 다음 명령을 한 줄씩 실행해 보세요. 첫 번째 명령은 내일 할 일에 발표 준비를 추가하고, 두 번째 명령은 제목에서 ‘발표’를 찾습니다.

```text
add 발표준비 --d 내일 --i 80
검색 발표
help
```

### Gemini로 계획 조정하기

주간 도우미에 “이번 주 미완료 항목을 정리해 줘”처럼 요청할 수 있습니다. 도우미는 할 일과 시간표를 변경할 수도 있습니다. 응답을 기다리는 동안 사용자가 직접 수정한 경우에는 이전 상태에 기반한 변경을 막습니다.

## 실행 화면

같은 일정을 Chrome에서 세 가지 화면 크기로 열어 비교했습니다. **Today**의 목록과 시간표는 데스크톱에서 좌우로, 태블릿과 모바일에서 위아래로 배치됩니다. 모바일에서는 [상단 메뉴](screenshots/mobile/10-menu.png)로 화면을 전환하고, 자격증 표는 좌우로 스크롤해 시험일과 발표일을 확인합니다.

| 화면 | 1440 × 900 | 820 × 1180 | 390 × 844 |
| --- | --- | --- | --- |
| 전체 할 일 | [데스크톱](screenshots/desktop/01-all.png) | [태블릿](screenshots/tablet/01-all.png) | [모바일](screenshots/mobile/01-all.png) |
| 오늘의 시간표 | [데스크톱](screenshots/desktop/02-today.png) | [태블릿](screenshots/tablet/02-today.png) | [모바일](screenshots/mobile/02-today.png) |
| 주간 계획과 과제 마감 | [데스크톱](screenshots/desktop/03-weekly.png) | [태블릿](screenshots/tablet/03-weekly.png) | [모바일](screenshots/mobile/03-weekly.png) |
| 월간 달력 | [데스크톱](screenshots/desktop/04-calendar.png) | [태블릿](screenshots/tablet/04-calendar.png) | [모바일](screenshots/mobile/04-calendar.png) |
| 자격증 접수 일정 | [데스크톱](screenshots/desktop/05-exams.png) | [태블릿](screenshots/tablet/05-exams.png) | [모바일](screenshots/mobile/05-exams.png) |
| 개발 트렌드 | [데스크톱](screenshots/desktop/06-trends.png) | [태블릿](screenshots/tablet/06-trends.png) | [모바일](screenshots/mobile/06-trends.png) |
| 완료율과 학습 시간 | [데스크톱](screenshots/desktop/07-stats.png) | [태블릿](screenshots/tablet/07-stats.png) | [모바일](screenshots/mobile/07-stats.png) |
| Gemini 주간 도우미 | [데스크톱](screenshots/desktop/08-assistant.png) | [태블릿](screenshots/tablet/08-assistant.png) | [모바일](screenshots/mobile/08-assistant.png) |
| 다크 모드 | [데스크톱](screenshots/desktop/09-dark.png) | [태블릿](screenshots/tablet/09-dark.png) | [모바일](screenshots/mobile/09-dark.png) |

표의 크기는 브라우저 표시 영역을 CSS 픽셀로 나타낸 값입니다. 오늘·주간·달력·통계는 아래로 스크롤해야 보이는 영역까지 담았습니다. 캡처에는 예시 일정과 학습 기록을 사용했으며, LMS 과제, Q-Net 날짜, GitHub 목록과 Gemini 대화도 화면 설명용 예시입니다.

## 원본과 팀의 개선 사항

[Muhammad Abbas의 todos-app-react](https://github.com/muhdabbasworks/todos-app-react)를 기반으로 개발했습니다. [원본 보존 브랜치](https://github.com/CZEROJ/OSS_FINAL/tree/original)에서 확장 전 코드를 볼 수 있습니다.

| 구분 | 원본에서 활용한 부분 | 팀에서 개선하거나 추가한 부분 |
| --- | --- | --- |
| 할 일 관리 | 추가·삭제·완료 전환, 상태별 필터 | 제목 편집, 중요도, 날짜, 수동 정렬과 요일별 이동 |
| 화면 구성 | 단일 목록에서 항목 확인 | 전체·오늘·주간 보기, 달력, 학습 통계, 모바일 메뉴, 라이트·다크 테마 |
| 데이터 관리 | React Context로 상태 공유, 액션에 따라 목록 갱신 | 브라우저에 할 일과 시간표 저장, LMS 과제와 개인 할 일 분리 |
| 외부 연동 | 로컬 할 일 목록 | Q-Net 시험 일정, LMS 과제, GitHub 활동과 개발 소식, Gemini 주간 도우미 |

원본은 [MIT License](https://github.com/CZEROJ/OSS_FINAL/blob/siyoung/LICENSE)를 따릅니다. 저장소의 `LICENSE`에 원 저작권 고지(Copyright © 2026 Muhammad Abbas)와 허가 문구를 유지했습니다.

## 기술 스택과 화면 설계

| 영역 | 사용 기술과 적용 방식 |
| --- | --- |
| 프론트엔드 | React 19, JavaScript, Vite 8. URL의 해시로 화면을 구분합니다. 예를 들어 `#todo?view=week`는 주간 보기로 연결됩니다. |
| 상태 관리 | React Context와 Hooks로 할 일과 시간표를 공유합니다. `localStorage`에 목록과 설정을 저장하고 대화 기록은 `sessionStorage`에 보관합니다. |
| CSS 및 UI | 외부 CSS 프레임워크나 UI 라이브러리 없이 React 공통 컴포넌트와 직접 작성한 CSS를 사용합니다. CSS 변수로 테마 색상을 공유하고 Grid로 주간 일정과 달력을, Flexbox로 도구 모음을 배치합니다. |
| 서버 및 API | 로컬에서는 Vite 미들웨어, 배포 환경에서는 Vercel Functions가 `/api` 요청을 처리합니다. Q-Net의 XML 응답은 `fast-xml-parser`로 변환합니다. |

주간 보드는 기본 4열에서 화면 너비 850px 이하일 때 2열로 바뀝니다. 760px 이하에서는 상단 메뉴 버튼으로 사이드바를 열고 닫아 본문에 더 많은 공간을 확보합니다.

## 설치 및 실행

Node.js 22.12 이상과 npm을 권장합니다. 아래 명령은 주간 도우미와 LMS 연동이 포함된 `siyoung` 브랜치를 기준으로 합니다.

```bash
git clone --branch siyoung https://github.com/CZEROJ/OSS_FINAL.git
cd OSS_FINAL
npm ci
npm run dev
```

터미널에 표시된 주소(기본값 [http://localhost:5173](http://localhost:5173))를 엽니다. 기본 할 일 관리와 시간표는 외부 API 키 없이 사용할 수 있습니다. 데이터는 브라우저별로 저장되므로 다른 기기와 자동 동기화되지 않으며 사이트 데이터를 삭제하면 기록도 지워집니다.

캡처에 사용한 로컬 버전은 PIN 없이 열립니다. 내려받은 버전에 `middleware.js`와 로그인 설정이 남아 있으면 `.env.example`을 참고해 `.env.local`에 4자리 숫자 `DEMO_PIN`과 임의로 생성한 긴 `DEMO_SESSION_SECRET`을 지정하고 개발 서버를 다시 시작하세요.

### 선택 기능 설정

연동할 기능이 있으면 프로젝트 루트에서 [`.env.example`](https://github.com/CZEROJ/OSS_FINAL/blob/siyoung/.env.example)을 `.env.local`로 복사합니다. 필요한 값만 입력한 뒤 개발 서버를 다시 시작합니다.

| 환경 변수 | 용도 |
| --- | --- |
| `QNET_SERVICE_KEY` | Q-Net 자격증 접수 및 시험 일정 조회 |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | 주간 도우미와 개발 자료 설명. 모델 이름은 생략 가능 |
| `LMS_BASE_URL`, `LMS_API_KEY` | LMS 서버 주소와 과제 조회용 토큰 |
| `GITHUB_CONTRIBUTIONS_TOKEN` | GitHub GraphQL로 기여 내역 조회. 생략하면 공개 기여 페이지 사용 |

> **공개 배포 시 주의**
>
> 키는 서버 환경 변수로만 관리하고 `VITE_` 접두사를 붙이거나 `.env.local`을 커밋하지 마세요. 접근 제한이 없는 서버에 개인 LMS 토큰을 설정하면 방문자가 해당 계정의 과제 정보를 조회할 수 있습니다. 공개 데모에서는 개인 LMS 토큰을 비워 두세요. Gemini에 요청할 때는 일정이나 과제 정보가 외부 서비스로 전송될 수 있습니다.

### 테스트와 배포

| 명령 | 용도 |
| --- | --- |
| `node --test` | 일정 이동·정렬, 중요도 입력, 타이머, Q-Net 응답 처리, 주간 도우미 등 자동 테스트 |
| `npm run lint` | ESLint 코드 검사 |
| `npm run build` | 배포용 정적 파일을 `dist/`에 생성 |
| `npm run preview` | 빌드 결과를 로컬에서 확인 |

[Vercel 배포 주소](https://oss-final-rosy.vercel.app/)에서 서비스를 확인할 수 있습니다. 별도 배포 시 Vercel 프로젝트에 필요한 서버 환경 변수를 등록합니다. `dist/`만 정적 호스팅하면 `/api` 기능은 동작하지 않습니다.

## 팀원과 개발 기록

| 팀원 | 주요 담당 기능 | GitHub 기록 |
| --- | --- | --- |
| 장시영 [@CZEROJ](https://github.com/CZEROJ) | 플래너 대시보드, 시험 일정 연동, Gemini 일정 관리, 학습 대시보드와 LMS 연동 | [PR #5](https://github.com/CZEROJ/OSS_FINAL/pull/5) · [주간 도우미](https://github.com/CZEROJ/OSS_FINAL/commit/d30fe99955235f9fa6092864e529dc376faeacda) · [LMS](https://github.com/CZEROJ/OSS_FINAL/commit/7aa44ab7b495375f191ed17d59904a616bc648e1) |
| 송현근 [@hyungeun02](https://github.com/hyungeun02) | 할 일 편집과 중요도 정렬, 날짜 선택, 시험 접수 마감 표시, 오늘의 할 일 사이드바와 주간·월별 통계 | [PR #3](https://github.com/CZEROJ/OSS_FINAL/pull/3) · [PR #6](https://github.com/CZEROJ/OSS_FINAL/pull/6) · [PR #7](https://github.com/CZEROJ/OSS_FINAL/pull/7) · [중요도 정렬](https://github.com/CZEROJ/OSS_FINAL/commit/47decd4e5235654ea9f27267976e2efa7c81e47f) |

<details>
<summary>팀 Git 작업 가이드</summary>

1. 작업 전 개인 브랜치에서 `git status`로 변경 사항을 확인하고, 진행 중인 작업을 커밋하거나 임시 저장합니다.
2. `git fetch origin`과 `git merge origin/main`으로 최신 변경을 반영합니다. 충돌이 생기면 개인 브랜치에서 해결하고 테스트합니다.
3. 수정한 파일만 스테이징합니다. 장시영은 `[sy] : 작업 내역`, 송현근은 `[hg] : 작업 내역` 형식으로 커밋하고 각각 `siyoung`, `hyungeun` 브랜치에 푸시합니다.
4. GitHub에서 `main`을 대상으로 Pull Request를 열고 상대 팀원이 변경 사항을 검토한 후 병합합니다. 병합 뒤에는 두 사람 모두 개인 브랜치에 최신 `main`을 반영합니다.

</details>
