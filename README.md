# 개발 지식 단어장

게임 클라이언트 개발을 준비하며 공부한 **C++ · 자료구조 · 알고리즘 · 운영체제 · 네트워크 · 그래픽스 · 언리얼** 내용을 용어 433개, 강의 125개, 모의면접 질문 97개로 정리한 학습 사이트입니다.

**사이트: https://j9214.github.io/gamedev-notes/**

![단어장 화면](docs/screen-glossary.webp)

## 무엇이 들어 있나

| 기능 | 내용 |
|---|---|
| 단어장 | 용어 433개. 한 줄 요약(리마인드)과 원리 · 예시 · 주의점(상세) 두 모드, 분야 필터, 검색. 외래어 용어는 `섀도 맵 (Shadow Map)`처럼 영어 병기 |
| 강의 | 125개. 배경지식이 없어도 따라올 수 있게 "이야기 → 기초 → 핵심 → 손으로 따라 하기 → 예측 퀴즈 → 코드 → 흔한 오해 → 면접 30초" 순서로 구성 |
| 그림 | 그래픽스 강의의 그림은 직접 만든 소프트웨어 렌더러로 그렸습니다 (섀도 맵, PBR, G-버퍼, 짐벌락 등) |
| 단계별 다이어그램 | 표 · 그래프 · 시퀀스 · 스택 · 배열 · 격자 · 트리를 '다음' 버튼으로 한 단계씩 넘겨 보는 그림 |
| 복습 | 라이트너 상자 방식 간격 반복 (1 · 2 · 4 · 8 · 16일) |
| 모의면접 | 97문항, 모범 답안과 꼬리 질문, 타이머 |

| 강의 | 그림 | 단계별 다이어그램 |
|---|---|---|
| ![](docs/screen-lecture.webp) | ![](docs/screen-figure.webp) | ![](docs/screen-steps.webp) |

## 어떻게 만들었나

### 1. 스스로 검증하는 문서
강의 속 C++ 예제 110개는 모두 끝에 `// 출력:` 주석이 있습니다. 빌드 스크립트가 예제를 하나씩 **AddressSanitizer · UndefinedBehaviorSanitizer를 켜고 컴파일 · 실행**해서 실제 출력과 주석이 다르면 빌드를 실패시킵니다. GitHub Actions에서 이 검사를 통과해야 배포되므로, 사이트에 올라간 코드는 전부 실제로 돌아가고 메모리 오류나 정의되지 않은 동작이 없는 코드입니다.

이 밖에 퀴즈 · 다이어그램 JSON 형식, 그림 파일 존재 여부, 강의 사이 링크가 깨지지 않았는지도 함께 검사합니다.

### 2. 그림을 그리는 소프트웨어 렌더러
`tools/render/`는 numpy로 만든 작은 렌더러입니다. 삼각형 래스터화, 깊이 버퍼, 원근 보정 보간, 뒷면 컬링을 직접 구현했고, 그 위에서 섀도 맵 2패스(바이어스 유무 비교), GGX 기반 PBR 구, 디퍼드 렌더링의 G-버퍼, 프러스텀 컬링, 짐벌락 그림을 만듭니다. 그림이 설명하는 원리를 렌더러 코드로 직접 구현해 봤다는 점이 이 부분의 의미입니다.

### 3. 의존성 없는 정적 사이트
프레임워크 없이 바닐라 JavaScript로 만들었습니다. 강의는 마크다운에 몇 가지 문법(기초 상자, 핵심 문장, 퀴즈, 다이어그램, 용어 링크)을 더한 형식이고, 렌더러(`site/lec.js`)를 직접 구현했습니다. 학습 기록은 브라우저 localStorage에만 저장됩니다.

### 4. CI/CD
`main`에 푸시하면 GitHub Actions가 강의 빌드 → C++ 예제 전부 검증 → Playwright로 브라우저 스모크 테스트(모든 강의 렌더링, 탭 전환) → GitHub Pages 배포를 순서대로 진행합니다. 한 번 검증한 예제는 해시로 캐시해서, 바뀐 예제만 다시 컴파일합니다.

## AI와 함께 만들었습니다

이 프로젝트는 Anthropic의 Claude와 협업해 만들었습니다. 역할은 다음과 같습니다.

- **내가 한 것**: <!-- 직접 고쳐 주세요 --> 공부하며 정리해 온 내용 제공, 다룰 주제와 우선순위 결정, 강의 구성에 대한 요구(배경지식 없는 사람 기준, 그래픽스는 그림 필수, 영어 병기 등), 결과물 검수와 피드백
- **Claude가 한 것**: 강의 초안 작성, 예제 코드와 그림 생성, 사이트 · 빌드 · 테스트 도구 구현
- **품질 장치**: 모든 예제 코드의 실행 검증, 브라우저 테스트, 내가 직접 읽고 설명할 수 있는지 확인한 뒤 반영

## 폴더 구조

```
gamedev-notes/
├─ site/                  배포되는 정적 사이트
│  ├─ index.html, app.js  화면과 상호작용 (단어장 · 강의 · 복습 · 모의면접)
│  ├─ lec.js              강의 마크다운 렌더러 (다이어그램 · 퀴즈 · 용어 링크)
│  ├─ data.json           용어 433개
│  ├─ names.json          화면 표시용 이름 (영어 병기)
│  ├─ interview.json      모의면접 97문항
│  ├─ lectures.json       빌드 결과 (content/lectures에서 생성)
│  └─ img/                강의 그림
├─ content/lectures/      강의 원본 마크다운
├─ tools/
│  ├─ build-lectures.js   강의 빌드 + 검증
│  └─ render/             그림을 만드는 파이썬 소프트웨어 렌더러
├─ tests/smoke_test.py    Playwright 브라우저 테스트
├─ docs/                  작성 가이드, 스크린샷
└─ .github/workflows/     빌드 · 검증 · 배포
```

## 로컬에서 실행하기

```bash
# 사이트 보기
cd site && python -m http.server 8000      # http://localhost:8000

# 강의 빌드 (빠름) / C++ 예제까지 전부 검증 (g++ 필요, 몇 분 걸림)
node tools/build-lectures.js
node tools/build-lectures.js --verify

# 브라우저 테스트
pip install playwright && python -m playwright install chromium
python tests/smoke_test.py

# 그림 다시 만들기 (numpy, pillow, 한글 폰트 필요. 폰트 경로는 KR_FONT 환경 변수로 바꿀 수 있음)
python tools/render/make_g2.py shadow pbr
```

강의를 쓰는 문법은 [docs/AUTHORING.md](docs/AUTHORING.md)에 정리했습니다.

## 라이선스

- 코드(`site/*.js`, `tools/`, `tests/`): [MIT](LICENSE)
- 글과 그림(`content/`, `site/*.json`, `site/img/`): [CC BY 4.0](LICENSE-CONTENT.md)
