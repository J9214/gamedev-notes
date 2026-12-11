@@@ cpp|빌드 과정 (전처리 · 컴파일 · 링크)
```meta
{"lv":2,"min":40,"goals":["소스 코드가 실행 파일이 되기까지의 세 단계(전처리, 컴파일, 링크)를 설명할 수 있다","선언과 정의의 차이를 말하고 각각 어느 단계에서 쓰이는지 설명할 수 있다","컴파일 에러와 링크 에러를 구분하고 LNK2019 · LNK2005의 원인을 찾을 수 있다","전처리기의 #include와 매크로가 글자 치환이라는 점에서 생기는 문제를 설명할 수 있다","빌드가 느려지는 원인과 줄이는 방법을 말할 수 있다"],"pre":["[[cpp:namespace]] — 이름이 겹칠 때","[[cpp:함수 오버로딩]] — 같은 이름의 다른 함수"]}
```

## 이야기로 시작
코드를 다 쓰고 빌드 버튼을 눌렀어요. 빨간 줄이 떠요.

`error LNK2019: unresolved external symbol "public: void __cdecl Player::Attack(void)"`

이상해요. `Player::Attack`은 분명히 헤더(Header)에 선언했고, 에디터도 밑줄을 긋지 않았어요. 그런데 "찾을 수 없다"고 해요. 어느 줄이 틀렸는지도 알려 주지 않아요.

이 오류는 문법이 틀린 게 아니에요. 빌드의 **다른 단계**에서 난 오류예요. 빌드 버튼 하나 뒤에는 세 가지 일이 차례로 일어나고, 어느 단계에서 났느냐에 따라 찾아볼 곳이 완전히 달라요.

## 기초 다지기
?> 용어 다섯 가지
- **선언**: "이런 이름의 함수(변수)가 어딘가 있다"는 알림. `void Attack();`
- **정의**: 실제 몸체. `void Attack() { ... }`
- **번역 단위**: 전처리를 마친 .cpp 파일 하나. 컴파일러(Compiler)는 번역 단위를 **하나씩 따로** 처리해요.
- **목적 파일(.obj)**: .cpp 하나를 기계어로 바꾼 결과. 아직 실행할 수 없는 조각이에요.
?>

?> 왜 한꺼번에 하지 않고 나눌까
프로젝트의 .cpp 파일이 5000개라고 해 봐요. 파일 하나를 고칠 때마다 전부 다시 번역하면 매번 수십 분이 걸려요.

파일마다 **따로** 번역해 두면, 고친 파일만 다시 번역하고 나머지는 지난번 결과를 그대로 써요. 마지막에 합치는 일만 다시 해요. 나누는 이유는 이것이에요. 그리고 이 "따로 번역한다"는 점이 선언과 정의를 구분해야 하는 이유이기도 해요.
?>

## 핵심 아이디어
*> 빌드는 세 단계다. 전처리기가 #include와 매크로(Macro)를 글자 그대로 펼친다. 컴파일러가 .cpp 파일을 하나씩 따로 기계어(목적 파일)로 바꾼다. 이때 다른 파일에 있는 함수는 선언만 보고 '나중에 채울 빈칸'으로 남겨 둔다. 링커(Linker)가 목적 파일과 라이브러리(Library)를 모아 빈칸을 실제 주소로 채워 실행 파일을 만든다. 선언은 컴파일러를 위한 것이고 정의는 링커를 위한 것이다.

```text
// player.h
#pragma once
class Player {
public:
    void Attack();                   // 선언: 이런 함수가 있다
};

// player.cpp
#include "player.h"
void Player::Attack() { /* 공격 */ } // 정의: 실제 몸체

// main.cpp
#include "player.h"
int main() { Player p; p.Attack(); }
```

```diagram
{"t":"steps","frames":[
{"t":"graph","dir":true,"box":true,"n":[["player.h",70,40],["main.cpp",70,130],["player.cpp",70,220],["main.obj",280,130],["player.obj",280,220],["d3d11.lib",280,300],["game.exe",470,220]],"e":[["player.h","main.cpp","복사"],["player.h","player.cpp","복사"]],"hs":["main.cpp","player.cpp"],"note":"① 전처리: #include는 그 헤더의 내용을 그 자리에 그대로 복사해 붙여요. #define 매크로도 글자 그대로 바뀌어요. 이 결과가 번역 단위예요."},
{"t":"graph","dir":true,"box":true,"n":[["player.h",70,40],["main.cpp",70,130],["player.cpp",70,220],["main.obj",280,130],["player.obj",280,220],["d3d11.lib",280,300],["game.exe",470,220]],"e":[["player.h","main.cpp","복사"],["player.h","player.cpp","복사"],["main.cpp","main.obj","컴파일"],["player.cpp","player.obj","컴파일"]],"hs":["main.obj","player.obj"],"note":"② 컴파일: .cpp마다 따로 기계어로 바꿔 .obj를 만들어요. main.cpp를 컴파일할 때 Attack의 몸체는 없지만 선언이 있으니 통과해요. main.obj에는 'Player::Attack을 어딘가에서 찾아야 함'이라는 빈칸이 남아요."},
{"t":"graph","dir":true,"box":true,"n":[["player.h",70,40],["main.cpp",70,130],["player.cpp",70,220],["main.obj",280,130],["player.obj",280,220],["d3d11.lib",280,300],["game.exe",470,220]],"e":[["player.h","main.cpp","복사"],["player.h","player.cpp","복사"],["main.cpp","main.obj","컴파일"],["player.cpp","player.obj","컴파일"],["main.obj","game.exe","링크"],["player.obj","game.exe"],["d3d11.lib","game.exe"]],"hs":["game.exe"],"note":"③ 링크: 링커가 모든 .obj와 라이브러리(.lib)를 모아, main.obj의 빈칸(Player::Attack)을 player.obj에 있는 실제 주소로 채워요. 빈칸을 못 채우면 LNK2019, 같은 이름이 두 군데 있으면 LNK2005예요."}
],"cap":"컴파일은 파일마다 따로, 링크는 전부 모아서 한 번"}
```

## 먼저 예측해 보기
```quiz
{"q":"헤더에 `int g_score = 0;`을 쓰고 두 .cpp에서 include했다. 컴파일 에러일까, 링크 에러일까?","a":"**링크 에러(LNK2005 중복 정의)**예요. 각 .cpp는 따로 컴파일되니 둘 다 문제없지만, 두 .obj에 같은 정의가 하나씩 생겨 합칠 때 충돌해요. 헤더에는 `extern int g_score;`(선언) 또는 `inline int g_score = 0;`(C++17)을 써요."}
```

## 코드로 옮기기
여러 파일은 여기서 직접 빌드해 볼 수 없으니, 한 파일 안에서 선언과 정의가 나뉘는 모습을 확인해요.

```cpp
#include <bits/stdc++.h>
using namespace std;

int Damage(int base);                 // 선언: 여기서는 이름과 모양만 알림

int main() {
    cout << Damage(10) << '\n';       // 선언만 보고도 호출 코드를 만들 수 있다
    // 출력: 15
}

int Damage(int base) {                // 정의: 몸체는 아래에 있어도 된다
    return base + base / 2;
}
```

컴파일러는 `main`을 처리할 때 몸체를 몰라도 선언만으로 호출 코드를 만들어요. 몸체가 다른 .cpp에 있어도 똑같고, 그걸 연결하는 게 링커(Linker)의 일이에요.

## 코드 한 줄씩 읽기
1. `int Damage(int base);` : 선언이에요. "이런 이름과 모양의 함수가 어딘가에 있다"는 약속이에요. 몸통이 없어요.
2. `main` 안의 `Damage(10)` : 컴파일러는 선언만 보고 "int를 하나 넘기고 int를 받는 호출"의 기계어를 만들어요. 함수의 주소 자리는 빈칸으로 둬요.
3. 아래쪽의 `int Damage(int base) { ... }` : 정의예요. 실제 몸통이에요. 링커가 위의 빈칸에 이 함수의 주소를 채워요.
4. 정의를 지우면 컴파일은 통과하고 링크에서 LNK2019가 나요. 선언을 지우면 컴파일에서 "선언되지 않은 식별자"가 나요.

파일이 여러 개로 나뉘면 선언은 헤더에, 정의는 .cpp에 두는 것이 이 구조의 자연스러운 결과예요. 헤더를 include하는 것은 **선언을 복사해 넣는 일**이에요.

## 그 오류는 왜 났을까
컴파일러는 main.cpp만 보고도 문제없다고 했어요. 선언이 있었으니까요. 그런데 링크할 때 Attack의 **정의**를 가진 .obj나 .lib가 없으면 빈칸을 못 채워요. 흔한 원인은 이래요.
- player.cpp가 프로젝트(빌드 목록)에 안 들어감
- 헤더(Header)에 선언만 하고 .cpp에 구현을 안 함, 또는 `Player::`를 빼먹고 `void Attack() {}`로 써서 **다른 함수**를 정의함
- 외부 라이브러리(Library)의 .lib를 링크 설정에 안 넣음(예: D3D11을 쓰는데 d3d11.lib 누락)
- 언리얼: 다른 모듈의 클래스를 쓰는데 Build.cs의 의존 모듈 목록에 안 넣었거나, 그 클래스에 `MODULE_API` 매크로(Macro)가 없음

```diagram
{"t":"table","head":["","컴파일 에러","링크 에러"],"rows":[["언제","각 .cpp를 기계어로 바꿀 때","목적 파일들을 합칠 때"],["대표 원인","문법 오류, 선언 안 된 이름, 타입 불일치","정의 없음, 중복 정의"],["메시지 예 (MSVC)","C2065 선언되지 않은 식별자","LNK2019 확인할 수 없는 외부 기호"],["어디를 볼까","에러가 난 줄","정의가 어디 있는지, 그 .cpp·.lib가 빌드에 포함됐는지"]],"hl":[[2,2]],"cap":"링크 에러는 특정 줄이 아니라 '프로젝트 구성'을 의심해야 한다"}
```

MSVC는 `"public: void __cdecl Player::Attack(void)" (?Attack@Player@@...)` 같은 형태로 이름을 보여 줘요. 괄호 안의 이상한 문자열은 **장식된 이름**(name mangling)이에요. C++은 같은 이름의 오버로드 함수를 구분하려고 클래스·매개변수 타입을 이름에 섞어 넣어요. 앞쪽의 사람이 읽을 수 있는 부분을 보면 어떤 함수를 못 찾았는지 알 수 있어요. GCC/Clang은 `undefined reference to 'Player::Attack()'`처럼 보여 줘요.

## 더 깊이: 전처리기는 글자만 본다
전처리기는 C++를 몰라요. `#`으로 시작하는 줄을 보고 **글자를 바꿔치기**할 뿐이에요.

`#include "player.h"`는 그 파일의 내용을 그 자리에 **통째로 붙여 넣어요.** `<vector>` 하나를 include하면 수천 줄이 붙어요. 헤더가 헤더를 include하니, 짧은 .cpp 파일도 전처리가 끝나면 수만 줄이 돼요. 빌드가 느린 가장 큰 이유예요.

매크로도 글자 치환이에요. 함수처럼 보여도 함수가 아니에요.

```cpp
#include <bits/stdc++.h>
using namespace std;

#define SQUARE_BAD(x) x * x
#define SQUARE(x) ((x) * (x))
#define MAX(a, b) ((a) > (b) ? (a) : (b))

int calls = 0;
int Next() { return ++calls; }

int main() {
    int a = SQUARE_BAD(1 + 2);            // 글자 그대로 펼치면 1 + 2 * 1 + 2
    int b = SQUARE(1 + 2);                // ((1 + 2) * (1 + 2))
    calls = 0;
    int c = MAX(Next(), 0);               // ((Next()) > (0) ? (Next()) : (0)) → Next가 두 번 불린다
    cout << a << ' ' << b << ' ' << c << ' ' << calls << '\n';
}
// 출력: 5 9 2 2
```

`SQUARE_BAD(1 + 2)`는 9가 아니라 5예요. 글자를 그대로 끼워 넣으니 `1 + 2 * 1 + 2`가 되고 곱셈이 먼저 계산돼요. 괄호로 감싸면 해결돼요.

`MAX(Next(), 0)`은 괄호로도 해결이 안 돼요. 인자가 **펼친 자리마다 복사**돼서 `Next()`가 두 번 불려요. 결과가 1이 아니라 2예요. 함수였다면 인자는 한 번만 계산돼요.

그래서 요즘 C++에서는 매크로 대신 다른 것을 써요.

```diagram
{"t":"table","head":["매크로로 하던 일","대신 쓰는 것","이유"],"rows":[["상수: #define MAX_HP 100","constexpr int kMaxHp = 100;","타입이 있고, 이름공간과 범위를 따르고, 디버거에 보인다"],["짧은 함수: #define SQUARE(x)","inline 함수나 템플릿","인자가 한 번만 계산되고 타입 검사를 받는다"],["조건부 컴파일: #ifdef _DEBUG","그대로 매크로 (대안이 제한적)","플랫폼 · 빌드 설정에 따라 코드를 빼는 일"],["include 가드","#pragma once","중복 include 방지"]],"cap":"매크로가 꼭 필요한 곳은 조건부 컴파일과 코드 생성 정도"}
```

언리얼의 `UCLASS()`, `UPROPERTY()`, `GENERATED_BODY()`도 매크로예요. 이쪽은 "코드를 생성해 끼워 넣는" 용도라 매크로가 맞는 자리예요.

## 더 깊이: 컴파일러가 남기는 것
컴파일러는 .cpp 하나(와 거기에 붙은 헤더들)를 번역해서 목적 파일 하나를 만들어요. 목적 파일에는 기계어와 함께 **두 가지 목록**이 들어 있어요.

```diagram
{"t":"table","head":["목적 파일","내가 가진 것 (정의한 심벌)","내가 필요한 것 (빈칸)"],"rows":[["main.obj","main","Player::Attack"],["player.obj","Player::Attack","(없음)"]],"cap":"링커는 모든 '필요한 것'을 누군가의 '가진 것'과 짝짓는다"}
```

링커의 일은 이 짝짓기예요. 여기서 두 가지 오류가 나와요.

- 필요한데 **아무도 안 가졌다** → LNK2019 (찾을 수 없는 외부 심벌)
- **둘 이상이 가졌다** → LNK2005 (이미 정의됨)

두 번째가 헤더에 전역 변수나 함수 정의를 넣으면 생기는 오류예요. 헤더는 include한 모든 .cpp에 복사되니, 각 목적 파일이 같은 것을 하나씩 가지게 돼요.

오류 메시지의 이상한 이름(`?Attack@Player@@QEAAXXZ`)도 여기서 나와요. C++에는 이름이 같고 매개변수가 다른 함수가 있을 수 있어요. 링커는 이름만 보니, 컴파일러가 **매개변수의 타입까지 이름에 섞어** 서로 다른 이름으로 만들어요. 이름 꾸미기(Name Mangling)라고 해요.

이 때문에 생기는 오류가 있어요. 선언은 `void Heal(int)`인데 정의를 `void Heal(float)`로 썼다면, 사람 눈에는 같은 함수 같지만 링커에게는 **다른 이름**이에요. 선언한 쪽은 못 찾고 LNK2019가 나요.

같은 이름을 여러 파일이 가져도 되는 예외도 있어요.

```diagram
{"t":"table","head":["표시","뜻","쓰는 곳"],"rows":[["inline (함수 · 변수)","여러 파일에 같은 정의가 있어도 된다. 링커가 하나만 남긴다","헤더에 정의를 둘 때"],["템플릿","쓰는 곳마다 만들어지고 링커가 합친다","그래서 템플릿은 정의를 헤더에 둔다"],["static (전역) · 이름 없는 namespace","이 파일 안에서만 보인다. 다른 파일과 짝짓지 않는다","파일 하나에서만 쓰는 도우미 함수"],["extern","정의는 다른 파일에 있다는 선언","전역 변수를 헤더에서 선언할 때"]],"cap":"'어디까지 보이는가'를 정하는 표시들"}
```

템플릿(Template)이 헤더에 있어야 하는 이유도 설명돼요. 컴파일러는 `vector<Monster>`를 쓰는 자리에서 그 타입에 맞는 코드를 **그때 만들어요.** 그러려면 템플릿의 몸통이 보여야 해요. 몸통을 .cpp에 숨기면 쓰는 쪽에서 만들 수 없고, 아무도 만들지 않았으니 LNK2019예요.

## 더 깊이: 빌드가 느릴 때
게임 프로젝트의 전체 빌드는 수십 분에서 몇 시간이 걸려요. 빌드 시간은 개발 속도와 직결돼요. 줄이는 방법은 단계마다 달라요.

```diagram
{"t":"table","head":["방법","줄이는 것","어떻게"],"rows":[["전방 선언","헤더가 끌고 오는 다른 헤더","포인터 · 참조만 쓰는 타입은 include하지 않고 이름만 알린다"],["미리 컴파일된 헤더 (PCH)","같은 헤더를 파일마다 다시 읽는 일","자주 쓰고 안 바뀌는 헤더를 한 번 번역해 저장해 둔다"],["유니티 빌드","번역 단위의 수","여러 .cpp를 하나로 묶어 한 번에 번역한다. 공통 헤더를 한 번만 읽는다"],["증분 빌드","바뀌지 않은 파일의 재번역","기본으로 된다. 자주 바뀌는 것을 널리 쓰이는 헤더에 넣지 않는 것이 관건"],["분산 · 병렬 빌드","기다리는 시간","코어 여러 개, 컴퓨터 여러 대가 파일을 나눠 번역한다"],["모듈 (C++20)","글자를 붙여 넣는 방식 자체","헤더를 미리 번역된 형태로 가져온다"]],"cap":"가장 싼 것은 '헤더에 넣는 것을 줄이기'"}
```

가장 흔한 사고는 이거예요. 수천 개의 파일이 include하는 공용 헤더에 **자주 고치는 것**을 넣어요. 상수 하나를 바꿀 때마다 프로젝트 전체가 다시 빌드돼요.

디버그 빌드와 릴리스 빌드의 차이도 이 단계들에서 나와요. 릴리스는 컴파일러가 최적화하느라 오래 걸리고, 링크할 때 전체를 다시 최적화하는 옵션까지 켜면 더 길어져요. 대신 실행이 몇 배 빨라요. 그래서 개발 중에는 최적화를 줄인 빌드로 빠르게 돌려 보고, 성능은 릴리스에 가까운 빌드에서 재요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["오류의 생김새","단계","먼저 볼 것"],"rows":[["C로 시작하는 번호 (C2065 선언되지 않은 식별자)","컴파일","include를 빠뜨렸나, 오타, 선언 순서"],["LNK2019 찾을 수 없는 외부 심벌","링크","정의를 썼나, 그 .cpp가 프로젝트에 들어 있나, 라이브러리를 연결했나, 선언과 정의의 시그니처가 같은가"],["LNK2005 이미 정의됨","링크","헤더에 정의(전역 변수, inline 아닌 함수)를 넣었나"],["LNK1104 파일을 열 수 없음","링크","라이브러리의 경로, 실행 중인 프로그램이 파일을 잡고 있나"],["실행하자마자 'DLL을 찾을 수 없습니다'","실행 (로더)","필요한 DLL이 실행 파일 옆에 있나"],["언리얼: 모듈의 심벌을 찾을 수 없음","링크","Build.cs에 그 모듈을 의존성으로 추가했나, 클래스에 API 매크로가 붙었나"]],"cap":"번호의 앞 글자가 어느 단계인지 알려 준다"}
```

마지막 줄이 언리얼에서 가장 자주 보는 LNK2019예요. 헤더를 include해서 컴파일은 통과했는데, 그 클래스가 들어 있는 모듈을 내 모듈의 빌드 설정에 추가하지 않아서 링커가 정의를 못 찾아요.

## 흔한 오해
!> 오해: "헤더를 include하면 그 기능이 내 프로그램에 들어온다." → 선언만 들어와요. 실제 코드(정의)는 링커가 다른 목적 파일이나 라이브러리에서 가져와요. 그래서 include만 하고 라이브러리를 연결하지 않으면 링크 오류가 나요.

!> 오해: "에디터에 빨간 줄이 없으면 빌드된다." → 에디터는 대개 컴파일 단계까지만 미리 확인해요. 링크 오류는 실제로 빌드해 봐야 나와요.

!> 오해: "매크로는 함수와 같다." → 글자를 바꿔치기할 뿐이에요. 인자가 여러 번 계산될 수 있고, 타입 검사도 없고, 디버거(Debugger)로 따라갈 수도 없어요.

## 마무리 퀴즈
```quiz
{"q":"[개념] 전처리, 컴파일, 링크 단계는 각각 무엇을 입력받아 무엇을 내놓나?","a":"**전처리**는 소스 파일을 받아 #include와 매크로를 펼친 하나의 긴 소스(번역 단위)를 내놓아요. **컴파일**은 번역 단위 하나를 받아 기계어가 든 목적 파일(.obj)을 내놓아요. **링크**는 목적 파일들과 라이브러리를 받아 서로의 심벌을 연결한 실행 파일을 내놓아요."}
```

```quiz
{"q":"[적용] 헤더에 `void Save(const Data& d);`라고 선언하고 .cpp에 `void Save(Data& d) { ... }`라고 정의했다. 무슨 오류가 어느 단계에서 나나?","a":"**링크 단계에서 LNK2019**가 나요. 매개변수의 const가 달라서 컴파일러에게 둘은 **서로 다른 함수**예요(이름 꾸미기 결과가 달라요). 호출하는 쪽은 const 버전을 찾는데 정의된 것은 const가 없는 버전뿐이에요. 컴파일은 각각 문제없이 통과해요."}
```

```quiz
{"q":"[적용] 공용 헤더 GameConstants.h를 300개 파일이 include한다. 밸런스 조정으로 이 헤더의 숫자를 하루에 수십 번 고친다. 무엇이 문제이고 어떻게 바꾸나?","a":"헤더가 바뀔 때마다 그것을 include한 **300개 파일이 전부 다시 컴파일**돼요. 값의 **선언만 헤더에** 두고(`extern const int kMaxHp;`) **정의를 .cpp 하나에** 두면 값을 고쳐도 그 .cpp만 다시 컴파일돼요. 자주 조정하는 값이라면 아예 코드 밖의 데이터 파일로 빼는 것이 더 좋아요."}
```

```quiz
{"q":"[면접] C++ 코드가 실행 파일이 되기까지의 과정을 설명해 주세요.","a":"먼저 **전처리기**가 #include를 파일 내용으로 치환하고 매크로를 확장해 번역 단위를 만들어요. **컴파일러**가 각 번역 단위를 독립적으로 문법 · 타입 검사하고 최적화해 기계어로 바꾼 **목적 파일**을 생성해요. 이때 다른 번역 단위에 정의된 함수 호출은 주소가 비어 있는 심벌 참조로 남아요. 마지막으로 **링커**가 목적 파일들과 라이브러리를 합치면서 심벌 참조를 실제 정의의 주소로 연결해 실행 파일을 만들어요. 정의를 찾지 못하면 unresolved external, 정의가 중복되면 multiply defined 오류가 나요."}
```

```quiz
{"q":"[꼬리 질문] 템플릿 함수의 정의를 .cpp 파일에 두면 왜 링크 오류가 나나요?","a":"템플릿은 **사용하는 지점에서 실제 타입으로 인스턴스화**되는데, 그러려면 컴파일러가 그 번역 단위에서 템플릿의 정의를 볼 수 있어야 해요. 정의가 다른 .cpp에 있으면 사용하는 쪽은 선언만 보고 심벌 참조를 남기고, 정의가 있는 쪽은 그 타입으로 쓰는 코드가 없어 인스턴스를 만들지 않아요. 결과적으로 아무도 그 함수를 만들지 않아 unresolved external이 돼요. 그래서 템플릿 정의는 헤더에 두거나, 필요한 타입에 대해 명시적으로 인스턴스화해요."}
```

## 한 줄 정리
전처리(글자 펼치기) → 컴파일(파일마다 따로 기계어로, 선언만 보고 빈칸을 남김) → 링크(빈칸을 정의의 주소로 채움). 선언이 없으면 컴파일 오류, 정의가 없거나 겹치면 링크 오류다.

## 면접에서 30초로 말하기
> C++ 빌드는 전처리, 컴파일, 링크 세 단계로 이루어집니다. 전처리기는 include와 매크로를 텍스트로 치환하고, 컴파일러는 각 소스 파일을 독립적으로 목적 파일로 변환합니다. 이때 다른 파일에 정의된 함수는 선언만 참조하고 주소는 비워 둡니다. 링커는 목적 파일들과 라이브러리를 합치면서 이 참조를 실제 정의와 연결합니다. 선언이 없으면 컴파일 에러, 정의를 찾지 못하거나 중복되면 링크 에러가 발생합니다.

## 다음에 볼 강의
- [[cpp:헤더와 전방 선언]] — include를 줄이는 방법
- [[cpp:ODR과 include guard]] — 정의는 하나만
- [[cpp:링커 에러 읽기 (LNK2019 · LNK2005)]] — 오류 메시지 해독
- [[cpp:정적 vs 동적 라이브러리 (lib · DLL)]] — 링크의 두 방식
- [[ue:UHT / UBT]] — 언리얼의 빌드 도구들

@@@ cpp|헤더와 전방 선언
```meta
{"lv":2,"min":35,"goals":["헤더 하나를 고쳤을 때 다시 컴파일되는 범위가 어떻게 정해지는지 설명할 수 있다","전방 선언으로 충분한 경우와 전체 정의가 필요한 경우를 구분할 수 있다","서로를 참조하는 두 클래스의 순환 include를 전방 선언으로 풀 수 있다","구현을 헤더에서 숨기는 Pimpl 기법을 설명할 수 있다","헤더에 넣으면 안 되는 것을 말할 수 있다"],"pre":["[[cpp:빌드 과정 (전처리 · 컴파일 · 링크)]] — include가 하는 일","[[cpp:포인터 vs 참조]] — 타입의 크기를 몰라도 되는 경우"]}
```

## 이야기로 시작
무기 클래스의 헤더(Header)에 주석 한 줄을 추가했어요. 빌드를 누르니 파일 400개가 다시 컴파일돼요. 5분을 기다려요.

무기와 아무 상관 없어 보이는 UI 코드, 저장 코드, 사운드 코드까지 다시 컴파일되고 있어요. 왜일까요?

그 파일들은 무기 헤더를 직접 include하지 않았어요. 플레이어 헤더를 include했을 뿐이에요. 그런데 **플레이어 헤더가 무기 헤더를 include**하고 있었어요. 헤더는 붙여 넣기라서, 플레이어 헤더를 쓰는 모든 파일에 무기 헤더가 딸려 들어가요.

## 기초 다지기
?> include는 전염된다
A.h가 B.h를 include하면, A.h를 include하는 모든 파일이 B.h도 include한 것과 같아요. B.h가 C.h를 include하면 C.h도요.

헤더에 `#include` 한 줄을 추가하는 것은 **그 헤더를 쓰는 모든 파일**에 그 줄을 추가하는 것과 같아요.
?>

?> 선언만으로 되는 일, 안 되는 일
컴파일러(Compiler)가 어떤 타입의 **크기와 내용**을 알아야 하는 경우가 있고, **그런 타입이 있다는 것**만 알면 되는 경우가 있어요.

포인터(Pointer)와 참조는 가리키는 타입이 무엇이든 크기가 같아요. 그래서 이름만 알아도 `Weapon*` 변수를 만들 수 있어요.
?>

## 핵심 아이디어
*> 헤더가 다른 헤더를 include하면 그 의존이 헤더를 쓰는 모든 파일로 퍼진다. 헤더에서 어떤 타입을 포인터나 참조로만 쓴다면 include 대신 'class Weapon;' 한 줄로 이름만 알려 주면 된다(전방 선언). 실제 include는 그 타입의 멤버를 쓰는 .cpp 파일에서 한다. 이렇게 하면 헤더를 고쳤을 때 다시 컴파일되는 파일이 줄고, 서로를 참조하는 클래스의 순환도 풀린다.

#include는 복사·붙여넣기라서, 어떤 헤더를 고치면 **그 헤더를 직접 또는 간접으로 include한 모든 .cpp**가 다시 컴파일돼요.

```diagram
{"t":"steps","frames":[
{"t":"graph","dir":true,"box":true,"n":[["Weapon.h",70,120],["Player.h",230,120],["Player.cpp",420,30],["Enemy.cpp",420,90],["UI.cpp",420,150],["Save.cpp",420,210],["Weapon.cpp",230,30]],"e":[["Weapon.h","Player.h","include"],["Weapon.h","Weapon.cpp"],["Player.h","Player.cpp"],["Player.h","Enemy.cpp"],["Player.h","UI.cpp"],["Player.h","Save.cpp"]],"hs":["Weapon.h","Player.cpp","Enemy.cpp","UI.cpp","Save.cpp","Weapon.cpp"],"note":"Player.h가 Weapon.h를 include하면, Weapon.h를 고칠 때 Player.h를 쓰는 모든 .cpp까지 다시 컴파일돼요. 무기와 상관없는 UI.cpp, Save.cpp도요."},
{"t":"graph","dir":true,"box":true,"n":[["Weapon.h",70,120],["Player.h",230,120],["Player.cpp",420,30],["Enemy.cpp",420,90],["UI.cpp",420,150],["Save.cpp",420,210],["Weapon.cpp",230,30]],"e":[["Weapon.h","Player.cpp","include"],["Weapon.h","Weapon.cpp"],["Player.h","Player.cpp"],["Player.h","Enemy.cpp"],["Player.h","UI.cpp"],["Player.h","Save.cpp"]],"hs":["Weapon.h","Player.cpp","Weapon.cpp"],"note":"Player.h에서는 class Weapon; 전방 선언만 하고, 실제로 무기 기능을 쓰는 Player.cpp에서만 Weapon.h를 include해요. 이제 Weapon.h를 고쳐도 다시 컴파일되는 건 두 파일뿐이에요."}
],"cap":"전방 선언은 '헤더끼리의 연결'을 끊어 변경의 파급을 줄인다"}
```

`class Weapon;` 한 줄로 "Weapon이라는 클래스가 어딘가 있다"는 **이름만** 알려요. 크기와 멤버는 몰라요. 그래서 **크기나 멤버를 알 필요가 없는 곳**에서만 쓸 수 있어요.

```diagram
{"t":"table","head":["헤더에서 하려는 일","전방 선언으로 충분?","이유"],"rows":[["Weapon* 또는 Weapon& 멤버","O","포인터·참조 크기는 타입과 상관없이 같다"],["함수 매개변수·반환형 선언","O","선언만 할 때는 크기가 필요 없다"],["Weapon 값 멤버 (Weapon w;)","X","Player의 크기를 정하려면 Weapon 크기가 필요"],["Weapon을 상속","X","부모의 멤버와 크기를 알아야 한다"],["헤더 안에서 w->Fire() 호출","X","멤버 함수가 있는지 알아야 한다"]],"hl":[[0,1],[1,1],[2,1],[3,1],[4,1]],"cap":"'크기'나 '멤버'가 필요하면 include, 아니면 전방 선언"}
```

## 먼저 예측해 보기
```quiz
{"q":"`class Enemy : public Character` 를 선언하는 Enemy.h에서 Character를 전방 선언만 해도 될까?","a":"**안 돼요.** 상속하려면 부모의 크기와 멤버를 알아야 해서 Character.h를 include해야 해요."}
```

## 코드로 옮기기
Player는 장착한 Weapon을, Weapon은 주인 Player를 알아야 해요. 둘 다 서로의 헤더를 include하면 순환이 생겨 한쪽이 정의되기 전에 쓰이는 문제가 나요. 전방 선언으로 풀어요.

```cpp
#include <bits/stdc++.h>
using namespace std;

class Weapon;                                    // 전방 선언: 이름만 알림

class Player {
public:
    void Equip(Weapon* w) { weapon_ = w; }       // 포인터 저장은 크기를 몰라도 된다
    int Attack() const;                          // 몸체에서 Weapon 멤버를 쓰므로 정의는 뒤로
private:
    Weapon* weapon_ = nullptr;
};

class Weapon {
public:
    explicit Weapon(int dmg) : dmg_(dmg) {}
    int Damage() const { return dmg_; }
    Player* owner = nullptr;                     // 서로를 가리켜도 문제없다
private:
    int dmg_;
};

int Player::Attack() const {                     // 이제 Weapon이 완전히 정의됐으니 멤버 사용 가능
    return weapon_ ? weapon_->Damage() : 1;      // 맨손이면 1
}

int main() {
    Player p;
    cout << p.Attack() << ' ';
    Weapon sword(30);
    sword.owner = &p;
    p.Equip(&sword);
    cout << p.Attack() << ' ' << (sizeof(Player) == sizeof(Weapon*)) << '\n';
    // 출력: 1 30 1
}
```

## 코드 한 줄씩 읽기
1. `class Weapon;` 덕분에 Player 안에서 `Weapon*`을 쓸 수 있어요.
2. `int Attack() const;` : 여기서 몸체를 쓰면 `weapon_->Damage()`를 부르는데, 아직 Weapon의 멤버를 모르니 에러가 나요. 그래서 선언만 하고 정의는 Weapon 정의 뒤로 미뤘어요. 실제 프로젝트에서는 이 정의가 Player.cpp에 있고, 거기서 Weapon.h를 include해요.
3. `sizeof(Player) == sizeof(Weapon*)` : Player는 포인터(Pointer) 하나만 들고 있어서 Weapon이 아무리 커져도 Player 크기는 변하지 않아요. 전방 선언이 가능한 이유예요.

## 더 깊이: 다시 컴파일되는 파일 세어 보기
이야기의 상황을 숫자로 확인해 봐요. "어떤 파일이 어떤 파일을 include하는가"를 그래프(Graph)로 놓고, 헤더 하나가 바뀌었을 때 다시 컴파일해야 하는 .cpp를 세요.

```cpp
#include <bits/stdc++.h>
using namespace std;

using Includes = map<string, vector<string>>;         // 파일 → 그 파일이 include하는 헤더들

bool DependsOn(const Includes& inc, const string& file, const string& header, set<string>& seen) {
    if (file == header) return true;
    if (!seen.insert(file).second) return false;
    auto it = inc.find(file);
    if (it == inc.end()) return false;
    for (auto& h : it->second) if (DependsOn(inc, h, header, seen)) return true;   // include의 include까지 따라간다
    return false;
}

int Rebuilds(const Includes& inc, const string& changed) {
    int count = 0;
    for (auto& kv : inc) {
        if (kv.first.size() < 4 || kv.first.substr(kv.first.size() - 4) != ".cpp") continue;
        set<string> seen;
        if (DependsOn(inc, kv.first, changed, seen)) ++count;
    }
    return count;
}

int main() {
    Includes before = {                               // Player.h가 Weapon.h를 include한다
        {"Player.h", {"Weapon.h"}},
        {"Player.cpp", {"Player.h"}}, {"Enemy.cpp", {"Player.h"}}, {"UI.cpp", {"Player.h"}},
        {"Save.cpp", {"Player.h"}}, {"Weapon.cpp", {"Weapon.h"}},
    };
    Includes after = before;                          // Player.h는 전방 선언만 하고, 실제로 쓰는 Player.cpp가 include한다
    after["Player.h"] = {};
    after["Player.cpp"] = {"Player.h", "Weapon.h"};
    cout << Rebuilds(before, "Weapon.h") << ' ' << Rebuilds(after, "Weapon.h") << '\n';
}
// 출력: 5 2
```

`Weapon.h`를 고쳤을 때 다시 컴파일되는 파일이 5개에서 2개가 됐어요. 무기의 멤버를 실제로 쓰는 `Player.cpp`와 `Weapon.cpp`뿐이에요.

실제 프로젝트에서는 이 차이가 수백 배예요. 자주 고치는 헤더일수록, 널리 쓰이는 헤더에 include되어 있을수록 차이가 커요.

원칙은 **"쓰는 곳에서 직접 include한다"**예요. 헤더는 자기에게 꼭 필요한 것만 include하고, 나머지는 그것을 실제로 쓰는 .cpp가 include해요. 반대로 "다른 헤더가 어차피 include해 주니까"에 기대지 않아요. 그 헤더가 include를 정리하는 날 내 파일이 깨져요.

## 더 깊이: 구현을 통째로 숨기기
전방 선언을 끝까지 밀고 가면 클래스의 **비공개 멤버 전체**를 헤더에서 빼낼 수 있어요. 헤더에는 "구현을 가리키는 포인터" 하나만 남겨요. Pimpl(구현을 가리키는 포인터)이라고 불러요.

```cpp
#include <bits/stdc++.h>
using namespace std;

// ── 헤더에 들어갈 부분: 구현에 무엇이 들어 있는지 전혀 드러나지 않는다 ──
class AudioPlayer {
public:
    AudioPlayer();
    ~AudioPlayer();                       // 정의는 Impl을 아는 .cpp에 둬야 한다
    void Play(const string& name);
    int PlayedCount() const;
private:
    struct Impl;                          // 이름만 알린다
    unique_ptr<Impl> impl_;
};

// ── .cpp에 들어갈 부분: 무거운 include와 실제 멤버는 여기에만 있다 ──
struct AudioPlayer::Impl {
    vector<string> history;
    map<string, int> volume;
};
AudioPlayer::AudioPlayer() : impl_(make_unique<Impl>()) {}
AudioPlayer::~AudioPlayer() = default;
void AudioPlayer::Play(const string& name) { impl_->history.push_back(name); }
int AudioPlayer::PlayedCount() const { return (int)impl_->history.size(); }

int main() {
    AudioPlayer p;
    p.Play("hit"); p.Play("jump");
    cout << p.PlayedCount() << ' ' << (sizeof(AudioPlayer) == sizeof(void*)) << '\n';
}
// 출력: 2 1
```

`AudioPlayer`의 크기가 포인터 하나예요. 안에 무엇이 들어 있는지는 헤더를 보는 쪽이 알 수 없어요.

얻는 것은 두 가지예요.

- `Impl`에 멤버를 추가하거나 바꿔도 **헤더가 바뀌지 않아요.** 이 클래스를 쓰는 파일들이 다시 컴파일되지 않아요.
- 구현에 필요한 무거운 헤더(오디오 라이브러리, 플랫폼 헤더)를 .cpp에서만 include해요. 쓰는 쪽에 퍼지지 않아요.

대가도 있어요. 멤버에 접근할 때마다 포인터를 한 번 거치고, 객체를 만들 때 힙 할당이 한 번 더 일어나요. 그래서 수만 개씩 만드는 작은 객체에는 쓰지 않고, 엔진의 서브시스템(Subsystem)처럼 **몇 개만 있고 구현이 무거운 클래스**에 써요.

소멸자를 헤더에서 `= default`로 두지 않고 .cpp에 정의한 것에 주의하세요. `unique_ptr<Impl>`을 지우려면 `Impl`의 전체 정의가 필요해요. 헤더에는 그 정의가 없으니, 정의가 보이는 .cpp에서 소멸자를 만들어야 해요.

## 더 깊이: 헤더에 두면 안 되는 것
헤더는 여러 .cpp에 복사돼요. 한 번만 있어야 하는 것을 넣으면 복사한 만큼 생겨요.

```diagram
{"t":"table","head":["헤더에 쓴 것","생기는 문제","대신"],"rows":[["전역 변수의 정의: int g_score = 0;","include한 파일마다 하나씩 생겨 링크 오류 (LNK2005)","헤더에는 extern int g_score; 정의는 .cpp 하나에. 또는 inline 변수"],["inline이 아닌 함수의 정의","같은 이유로 링크 오류","inline을 붙이거나 .cpp로 옮긴다"],["using namespace std;","이 헤더를 include한 모든 파일에 적용된다. 이름 충돌","헤더에서는 std::를 직접 쓴다"],["쓰지도 않는 무거운 include","모든 사용자의 컴파일 시간이 늘어난다","전방 선언. include는 .cpp에서"],["include 가드 없음","같은 헤더가 두 번 들어와 '재정의' 오류","#pragma once"]],"cap":"헤더는 '여러 번 복사돼도 괜찮은 것'만"}
```

순환 include도 흔한 문제예요. A.h가 B.h를, B.h가 A.h를 include하면 include 가드 때문에 한쪽이 **상대의 내용을 보지 못한 채** 컴파일돼요. 증상이 헷갈려요. 분명히 include했는데 "정의되지 않은 타입"이라고 나와요.

해법은 위의 코드와 같아요. 적어도 한쪽은 include를 전방 선언으로 바꿔요. 두 클래스가 서로의 **전체 정의**를 헤더에서 필요로 한다면(서로를 값으로 가진다면) 설계가 불가능한 모양이에요. 한쪽을 포인터로 바꿔야 해요.

## 실제로는 어디에 쓰나
- 헤더에서 `class UStaticMeshComponent;` 전방 선언 후 `TObjectPtr<UStaticMeshComponent> Mesh;`로 선언하고, .cpp에서 `#include "Components/StaticMeshComponent.h"`를 해요. 엔진 코딩 규칙(IWYU, Include What You Use)이 이 방식이에요.
- `UPROPERTY`의 `TSubclassOf<AWeapon>`, 함수 매개변수의 `AWeapon*` 모두 전방 선언으로 충분해요.

!> `unique_ptr<Weapon>` 멤버도 전방 선언으로 쓸 수 있지만, 소멸자에서 Weapon을 지워야 하니 **Player의 소멸자를 .cpp에서 정의**해야 해요(헤더에서 `= default`로 두면 불완전한 타입 에러가 나요).

```diagram
{"t":"table","head":["헤더에서 하려는 일","필요한 것"],"rows":[["Weapon* · Weapon& · TObjectPtr<UWeapon> 멤버나 매개변수","전방 선언"],["함수의 선언에서 Weapon을 반환 타입이나 값 매개변수로","전방 선언 (호출하는 쪽에서는 전체 정의가 필요)"],["Weapon 멤버 변수 (값으로 가짐)","include. 크기를 알아야 한다"],["Weapon을 상속","include. 부모의 내용을 알아야 한다"],["weapon->Fire() 같은 멤버 호출 (헤더 안의 인라인 코드)","include. 그 코드를 .cpp로 옮기면 전방 선언으로 바뀐다"],["std::vector<Weapon> 멤버","대체로 include"],["enum class의 값 사용","include. 다만 enum class WeaponType : uint8; 처럼 전방 선언은 가능"]],"cap":"크기나 내용이 필요하면 include, 이름만 필요하면 전방 선언"}
```

## 흔한 오해
!> 오해: "include 가드가 있으니 include는 많이 해도 공짜다." → 가드는 **같은 파일 안에서의** 중복만 막아요. .cpp마다 그 헤더를 한 번씩 읽고 번역하는 비용은 그대로예요.

!> 오해: "전방 선언은 빌드 시간만을 위한 기법이다." → 서로를 참조하는 클래스의 순환 include를 푸는 유일한 방법이기도 하고, 헤더가 드러내는 의존을 줄여 구조를 깔끔하게 해요.

!> 오해: "전방 선언한 타입은 헤더 어디서든 쓸 수 있다." → 포인터 · 참조로 선언하는 것까지만 돼요. 멤버에 접근하거나 크기가 필요한 순간 전체 정의가 있어야 해요.

## 마무리 퀴즈
```quiz
{"q":"[개념] 전방 선언만으로 충분한 경우와 #include가 필요한 경우를 가르는 기준은?","a":"컴파일러가 그 타입의 **크기나 멤버를 알아야 하는가**예요. 포인터나 참조로만 쓰면 크기가 타입과 무관하게 같아서 이름만 알면 돼요(전방 선언). 값으로 멤버를 두거나, 상속하거나, 멤버 함수를 호출하면 전체 정의가 필요해요(include)."}
```

```quiz
{"q":"[적용] Inventory.h가 `#include \"Item.h\"`를 하고 있고, 클래스 안에는 `std::vector<Item*> items_;`와 `void Add(Item* item);`만 있다. 어떻게 바꿀 수 있나?","a":"Item을 **포인터로만** 쓰고 있으니 include를 지우고 `class Item;` **전방 선언**으로 바꿀 수 있어요. Item의 멤버를 실제로 쓰는 Inventory.cpp에서 Item.h를 include해요. 그러면 Item.h가 바뀌어도 Inventory.h를 include하는 다른 파일들은 다시 컴파일되지 않아요."}
```

```quiz
{"q":"[적용] A.h와 B.h가 서로를 include한다. 둘 다 #pragma once가 있다. B.h에서 'A가 정의되지 않았다'는 오류가 난다. 왜 그런가?","a":"A.h를 먼저 읽기 시작하면 그 안의 `#include \"B.h\"`로 B.h를 읽으러 가요. B.h 안의 `#include \"A.h\"`는 **이미 읽는 중이라 가드에 막혀 건너뛰어요.** 그래서 B.h는 A의 정의를 보지 못한 채 컴파일돼요. 한쪽(또는 양쪽)의 include를 전방 선언으로 바꿔 순환을 끊어요."}
```

```quiz
{"q":"[면접] 전방 선언이 무엇이고 왜 사용하나요?","a":"클래스의 전체 정의 없이 **이름만 미리 선언**하는 것이에요(`class Foo;`). 헤더에서 그 타입을 포인터나 참조로만 사용할 때는 크기와 멤버를 몰라도 되므로 include 대신 쓸 수 있어요. 이점은 **헤더 간 의존을 줄여 컴파일 시간을 단축**하는 것(포함된 헤더가 바뀌어도 재컴파일 범위가 줄어듦)과, 서로를 참조하는 두 클래스의 **순환 include를 해결**하는 것이에요. 실제 정의가 필요한 .cpp에서 해당 헤더를 include해요."}
```

```quiz
{"q":"[꼬리 질문] Pimpl 기법이 무엇이고 장단점은 무엇인가요?","a":"클래스의 비공개 구현을 별도의 구현 클래스로 옮기고, 헤더에는 그 구현 클래스의 **전방 선언과 포인터만** 두는 기법이에요. **장점**은 구현이 바뀌어도 헤더가 바뀌지 않아 재컴파일이 줄고, 구현에 필요한 헤더가 사용자에게 노출되지 않으며, 바이너리 호환성을 유지하기 쉽다는 것이에요. **단점**은 멤버 접근마다 간접 참조가 생기고, 객체 생성 시 힙 할당이 추가되며, 소멸자와 이동 연산 등을 구현 파일에 정의해야 하는 번거로움이에요."}
```

## 한 줄 정리
헤더에서 포인터 · 참조로만 쓰는 타입은 include 대신 전방 선언하고, 실제 include는 쓰는 .cpp에서 한다. 다시 컴파일되는 범위가 줄고 순환이 풀린다. 헤더에는 여러 번 복사돼도 괜찮은 것만 둔다.

## 면접에서 30초로 말하기
> 전방 선언은 클래스의 정의 없이 이름만 선언하는 것으로, 헤더에서 해당 타입을 포인터나 참조로만 사용할 때 include 대신 사용합니다. 헤더는 include한 모든 파일에 내용이 복사되므로, 불필요한 include를 전방 선언으로 바꾸면 헤더 변경 시 재컴파일되는 파일이 줄어 빌드 시간이 단축됩니다. 또 두 클래스가 서로를 참조할 때 생기는 순환 include 문제도 해결할 수 있습니다. 값 멤버나 상속처럼 크기와 내용이 필요한 경우에는 include가 필요합니다.

## 다음에 볼 강의
- [[cpp:빌드 과정 (전처리 · 컴파일 · 링크)]] — include가 일어나는 단계
- [[cpp:ODR과 include guard]] — 정의는 하나만
- [[cpp:PCH (미리 컴파일된 헤더)]] — 자주 쓰는 헤더를 한 번만 번역하기
- [[cpp:unique_ptr]] — Pimpl에 쓰는 포인터
- [[ue:UHT / UBT]] — 언리얼 헤더의 규칙

@@@ cpp|반복자 무효화
```meta
{"lv":2,"min":40,"goals":["반복자 · 포인터 · 참조가 '무효'가 된다는 것이 무슨 뜻인지 설명할 수 있다","vector의 재할당과 erase가 무엇을 무효로 만드는지 말할 수 있다","순회하면서 지우거나 추가하는 코드를 안전하게 쓸 수 있다","컨테이너의 종류에 따라 무효화 규칙이 다른 이유를 설명할 수 있다","콜백 안에서 컨테이너가 바뀌는 숨은 무효화를 찾아낼 수 있다"],"pre":["[[ds:배열]] — 자라는 배열의 이사","[[cpp:포인터 vs 참조]] — 가리키던 것이 사라지는 문제","[[ds:vector vs list]] — 붙어 있는 구조와 노드 구조"]}
```

## 이야기로 시작
몬스터 목록을 돌면서 죽은 몬스터를 지우는 코드예요. 테스트할 때는 잘 돌았어요. 출시 후 "가끔 튕긴다"는 제보가 들어와요. 재현이 안 돼요.

다른 코드는 보스를 가리키는 포인터(Pointer)를 잡아 둔 채 부하 몬스터를 소환해요. 100번에 99번은 괜찮아요. 한 번은 보스의 체력이 이상한 값이 돼요.

두 버그 모두 같은 원인이에요. **컨테이너의 내용을 바꿨는데, 바꾸기 전에 잡아 둔 위치 정보를 계속 썼어요.** 그 위치는 이제 다른 것을 가리키거나 아무것도 가리키지 않아요. 가끔만 터지는 이유는, 터지려면 메모리가 마침 재사용되거나 옮겨져야 하기 때문이에요.

## 기초 다지기
?> 용어 두 가지
- **반복자(iterator)**: 컨테이너의 원소 하나를 가리키는 '책갈피'. 포인터(Pointer)처럼 `*it`로 값을 읽고 `++it`로 다음으로 가요.
- **무효화**: 컨테이너를 바꾼 뒤, 예전에 꽂아 둔 책갈피가 가리키던 페이지가 **찢겨 나가거나 다른 책으로 옮겨져** 더 이상 쓰면 안 되는 상태. 써 보면 가끔은 멀쩡해 보여서 더 위험해요(정의되지 않은 동작).
?>

?> 왜 컴파일러(Compiler)가 못 잡나요?
반복자와 포인터는 그저 **주소**예요. 그 주소에 아직 원소가 있는지는 실행해 봐야 알아요. 컴파일러는 "이 push_back이 재할당을 일으킬지" 알 수 없어요.

그래서 규칙을 사람이 알고 있어야 하고, 개발 중에는 도구의 도움을 받아요.
?>

## 핵심 아이디어
*> 반복자 · 포인터 · 참조는 컨테이너 안의 한 위치를 가리킨다. 컨테이너가 원소를 옮기거나 지우면 그 위치 정보는 무효가 된다. vector는 용량이 늘어 재할당되면 전부, erase하면 지운 위치부터 뒤가 무효다. 무효가 된 것을 쓰는 것은 정의되지 않은 동작이다. 컨테이너를 바꾸는 연산 뒤에는 이전에 잡아 둔 위치를 믿지 않고, 연산이 돌려주는 새 위치를 쓰거나 인덱스(Index)로 다시 찾는다.

```diagram
{"t":"steps","frames":[
{"t":"array","rows":[{"l":"메모리 블록 1","v":["A","B","C","D"],"hl":[1],"tag":{"1":"target이 가리킴"}}],"note":"용량 4짜리 vector에 4개가 꽉 찼어요. target 포인터는 B를 가리켜요."},
{"t":"array","rows":[{"l":"메모리 블록 1","v":["A","B","C","D"],"dim":[0,1,2,3]},{"l":"메모리 블록 2","v":["A","B","C","D","E","","",""],"hl":[4]}],"note":"push_back(E): 자리가 없으니 더 큰 블록을 새로 받아 A~D를 옮기고 E를 넣어요."},
{"t":"array","rows":[{"l":"블록 1 (해제됨)","v":["?","?","?","?"],"dim":[0,1,2,3],"tag":{"1":"target은 아직 여기!"}},{"l":"메모리 블록 2","v":["A","B","C","D","E","","",""]}],"note":"옛 블록은 해제됐어요. 그런데 target은 여전히 옛 블록의 B 자리를 가리켜요(댕글링). 이 포인터로 읽거나 쓰면 정의되지 않은 동작이에요. begin()으로 받아 둔 반복자도 똑같이 무효예요."}
],"cap":"재할당이 일어나면 vector의 모든 반복자·포인터·참조가 무효가 된다"}
```

```text
// 잘못된 코드
for (auto it = v.begin(); it != v.end(); ++it)
    if (IsDead(*it)) v.erase(it);    // erase 후 it은 무효인데 ++it을 한다 → 정의되지 않은 동작
```
`erase`는 지운 자리 뒤의 원소들을 당기고, **지운 위치와 그 뒤의 반복자를 무효**로 만들어요. 대신 '지운 다음 원소'를 가리키는 새 반복자를 돌려줘요. 그걸 받아야 해요.

## 먼저 예측해 보기
```quiz
{"q":"`for (auto& m : monsters) if (m.hp <= 0) spawnQueue.push_back(...);` 는 안전할까? (monsters와 spawnQueue는 서로 다른 vector)","a":"**안전해요.** 순회 중인 monsters가 아니라 다른 vector를 바꾸니까요. 위험한 건 순회 중인 바로 그 컨테이너를 바꿀 때예요."}
```

## 코드로 옮기기
```cpp
#include <bits/stdc++.h>
using namespace std;

int main() {
    vector<int> v;
    v.reserve(4);
    for (int i = 1; i <= 4; ++i) v.push_back(i * 10);   // 10 20 30 40, 용량 4로 꽉 참
    size_t capBefore = v.capacity();
    v.push_back(50);                                    // 용량 초과 → 재할당
    cout << (v.capacity() != capBefore) << ' ';         // 1: 새 블록으로 이사함 → 예전 반복자 전부 무효

    for (auto it = v.begin(); it != v.end(); ) {        // 순회 중 삭제
        if (*it % 20 == 0) it = v.erase(it);            // erase가 돌려준 다음 위치를 받는다
        else ++it;                                      // 안 지웠을 때만 전진
    }
    for (int x : v) cout << x << ' ';

    vector<int> w = {1, 2, 3, 4, 5, 6};                 // erase-remove 관용구
    w.erase(remove_if(w.begin(), w.end(), [](int x) { return x % 2 == 0; }), w.end());
    cout << w.size() << ' ';

    map<int, string> m = {{1, "a"}, {2, "b"}, {3, "c"}};
    auto keep = m.find(3);
    m.erase(2);                                         // map은 지운 원소의 반복자만 무효
    cout << keep->second << '\n';                       // 다른 원소의 반복자는 그대로 유효
    // 출력: 1 10 30 50 3 c
}
```

## 코드 한 줄씩 읽기
1. `capacity()`가 바뀌었다는 건 새 블록으로 옮겼다는 뜻이에요. 미리 `reserve`로 넉넉히 잡아 두면 그 크기까지는 재할당이 없어요.
2. `it = v.erase(it)` : 지운 경우엔 반환값으로 이어 가고, `++it`는 안 지웠을 때만 해요.
3. `remove_if` + `erase` : 남길 원소를 앞으로 모은 뒤 뒤쪽을 한 번에 잘라요. 원소를 하나씩 erase하면 매번 뒤를 당겨 O(n²)이지만 이건 O(n)이에요. C++20에서는 `std::erase_if(w, ...)` 한 줄로 돼요.
4. `map` : 노드(Node)가 따로따로 있어서 다른 원소는 움직이지 않아요.

## 더 깊이: 컨테이너마다 다른 이유
```diagram
{"t":"table","head":["컨테이너","삽입하면","삭제하면"],"rows":[["vector / TArray","재할당 시 전부 무효, 아니면 삽입 위치부터 뒤 무효","삭제 위치부터 뒤 무효"],["deque","전부 무효(양 끝 삽입은 참조는 유지)","끝이 아니면 전부 무효"],["list / map / set","무효 없음","지운 원소만 무효"],["unordered_map","rehash 시 반복자 무효(참조는 유지)","지운 원소만 무효"]],"hl":[[0,1]],"cap":"vector 계열이 가장 까다롭다"}
```

규칙을 외우기보다 **원소가 메모리에 어떻게 놓이는지**를 떠올리면 돼요.

- `vector`는 원소가 한 덩어리로 붙어 있어요. 이사하거나 당기면 원소의 주소가 바뀌어요.
- `list`, `map`, `set`은 원소마다 따로 할당된 노드예요. 다른 원소를 넣고 빼도 **내 노드는 그 자리에** 있어요. 지워진 그 원소만 무효예요.
- `unordered_map`도 노드예요. 리해시 때 "어느 칸에 속하는지"가 바뀌어 반복자는 무효가 되지만, 노드 자체는 옮겨지지 않아요.

```cpp
#include <bits/stdc++.h>
using namespace std;

int main() {
    vector<int> v = {1};
    map<int, int> m = {{1, 10}};
    unordered_map<int, int> u = {{1, 10}};

    const int* vBefore = &v[0];
    const int* mBefore = &m[1];
    const int* uBefore = &u[1];
    size_t bucketsBefore = u.bucket_count();

    for (int i = 2; i <= 1000; ++i) { v.push_back(i); m[i] = i; u[i] = i; }     // 원소를 잔뜩 추가한다

    cout << (vBefore == &v[0]) << ' ' << (mBefore == &m[1]) << ' ' << (uBefore == &u[1]) << ' '
         << (u.bucket_count() > bucketsBefore) << '\n';
}
// 출력: 0 1 1 1
```

원소 1000개를 추가한 뒤 첫 원소의 주소를 다시 확인했어요.

- `vector` → `0` : 주소가 바뀌었어요. 이사했어요.
- `map` → `1` : 그대로예요.
- `unordered_map` → `1` : 리해시가 일어났는데도(마지막 `1`) 원소의 주소는 그대로예요. 표준이 **원소를 가리키는 포인터와 참조는 유효하다**고 보장해요. 무효가 되는 것은 반복자예요.

이 차이가 컨테이너 선택에 영향을 줘요. 다른 곳에서 원소의 주소를 오래 들고 있어야 한다면 노드 기반 컨테이너가 안전해요. 대신 노드가 흩어져 있어 순회가 느려요. `vector`의 속도를 원하면 주소 대신 **인덱스나 ID**로 가리켜요.

언리얼의 `TArray`는 `vector`와 같은 규칙이에요. `TMap`과 `TSet`은 안쪽이 배열이라 **원소의 주소도 바뀔 수 있어요.** 표준 라이브러리(Library)의 `unordered_map`과 다른 점이에요.

## 더 깊이: 순회하면서 추가하기
지우는 것만 위험한 게 아니에요. 순회 중에 **추가**해도 재할당이 일어나면 순회에 쓰던 반복자가 무효가 돼요.

분열하는 몬스터예요. 죽을 때 작은 몬스터 둘을 남겨요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Monster { int size; bool dead; };

int main() {
    vector<Monster> monsters = {{3, true}, {1, false}, {2, true}};

    // 잘못된 방법: for (auto& m : monsters) if (m.dead) monsters.push_back(...);  ← 순회 중 재할당
    vector<Monster> spawned;                                  // 방법 1: 따로 모아 뒀다가 순회 뒤에 붙인다
    for (const auto& m : monsters)
        if (m.dead && m.size > 1) { spawned.push_back({m.size - 1, false}); spawned.push_back({m.size - 1, false}); }
    size_t before = monsters.size();
    monsters.insert(monsters.end(), spawned.begin(), spawned.end());

    vector<Monster> b = {{3, true}, {1, false}, {2, true}};
    size_t originalCount = b.size();                          // 방법 2: 인덱스로, 처음의 개수까지만 돈다
    for (size_t i = 0; i < originalCount; ++i) {
        if (b[i].dead && b[i].size > 1) {
            int childSize = b[i].size - 1;                    // push_back 전에 필요한 값을 복사해 둔다
            b.push_back({childSize, false});
            b.push_back({childSize, false});
        }
    }
    cout << before << ' ' << monsters.size() << ' ' << b.size() << '\n';
}
// 출력: 3 7 7
```

두 방법 모두 몬스터 3마리가 7마리가 됐어요.

방법 2의 `int childSize = b[i].size - 1;`을 눈여겨보세요. `b.push_back({b[i].size - 1, false})`를 두 번 쓰면, 첫 번째 `push_back`이 재할당을 일으킨 뒤 두 번째 줄의 `b[i]`는 괜찮아요(인덱스로 다시 찾으니까요). 하지만 `Monster& m = b[i];`처럼 **참조로 잡아 두고** `m.size`를 쓰면 무효가 된 참조를 읽어요. 인덱스는 매번 다시 찾으니 안전하고, 참조는 한 번 찾은 주소를 기억하니 위험해요.

## 더 깊이: 눈에 안 보이는 변경
가장 찾기 어려운 경우는 컨테이너를 바꾸는 코드가 **순회하는 코드와 떨어져 있을 때**예요.

```text
for (Enemy* e : enemies) {
    e->TakeDamage(50);        // 이 안에서 e가 죽으면 OnDeath 이벤트가 발행되고,
}                             // 그 이벤트를 받은 누군가가 enemies에서 e를 지운다
```

순회하는 반복문에는 `erase`가 없어요. 하지만 `TakeDamage`가 부른 함수가 부른 함수가 목록을 고쳐요. 순회 중인 목록이 발밑에서 바뀌어요.

이런 구조가 게임에 많아요.

- 범위 공격이 적 목록을 돌며 피해를 주는데, 죽은 적이 목록에서 스스로 빠져요.
- 이벤트를 발행하는 도중에 구독자가 구독을 해제해요([[game:옵저버 패턴 / 이벤트 큐]]).
- 모든 액터(Actor)의 Tick을 도는 중에 한 액터가 다른 액터를 스폰(Spawn)하거나 파괴해요.

- 오래 들고 있을 참조는 포인터 대신 **ID나 인덱스(Index), 세대 핸들(Handle)**로 저장해요(단어장의 세대 핸들 카드).
- 순회 중 추가·삭제가 필요하면 **삭제 예약 목록**에 모아 뒀다가 순회가 끝난 뒤 처리해요(단어장의 삭제 예약 카드).
- 범위 for문(`for (auto& m : monsters)`) 안에서 `monsters.push_back`이나 `erase`를 하지 마세요. 내부 반복자가 무효가 돼요.
- 언리얼 TArray도 같은 원리예요. 순회 중 삭제는 뒤에서부터 돌거나 `RemoveAll`, `RemoveAtSwap`을 써요.

엔진이 이 문제를 어떻게 푸는지 보면 참고가 돼요. 언리얼은 액터를 `Destroy`해도 **그 자리에서 목록에서 빼지 않아요.** 파괴 예약 표시만 하고, 프레임의 안전한 시점에 정리해요. 순회 중인 코드는 표시된 액터를 건너뛰기만 하면 돼요. [[game:삭제 예약 (지연 삭제)]]이 이 방식이에요.

## 더 깊이: 도구로 잡기
무효가 된 반복자를 쓰는 것은 **정의되지 않은 동작**이에요. 죽을 수도, 멀쩡해 보일 수도, 엉뚱한 값을 읽을 수도 있어요. 멀쩡해 보이는 경우가 가장 나빠요. 테스트를 통과하고 출시돼요.

개발 중에는 도구가 잡아 줘요.

```diagram
{"t":"table","head":["도구","잡는 것","어떻게"],"rows":[["디버그 빌드의 표준 컨테이너","무효가 된 반복자의 사용, 범위 밖 접근","반복자가 자기 컨테이너의 상태를 확인한다. 그 자리에서 멈춘다"],["주소 검사 도구 (AddressSanitizer)","해제된 메모리의 읽기 · 쓰기","메모리 주변에 표시를 해 두고 접근을 감시한다"],["언리얼의 TArray 순회 검사","범위 기반 for 도중 배열 크기 변경","순회 전후의 원소 수를 비교해 다르면 알린다"],["정적 분석","일부 뻔한 패턴","코드를 실행하지 않고 읽어서 경고한다"]],"cap":"릴리스 빌드에서는 대부분 꺼져 있다. 그래서 개발 빌드로 충분히 돌려야 한다"}
```

이 강의의 예제 코드들은 주소 검사 도구를 켠 채로 실행해 확인한 것들이에요. 잘못된 버전을 일부러 넣지 않은 이유도 그것이에요. 도구가 바로 잡아서 프로그램을 멈춰요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["하려는 일","안전한 방법"],"rows":[["순회하며 조건에 맞는 것 지우기","remove_if 후 erase 한 번. 또는 it = v.erase(it)로 돌려받은 위치 쓰기"],["순서가 상관없는 삭제","뒤에서부터 인덱스로 돌며 swap-and-pop"],["순회하며 추가하기","따로 모아 뒀다가 순회 뒤에 붙이기"],["원소를 오래 가리키기","주소 대신 인덱스 · ID · 핸들"],["콜백이 컨테이너를 바꿀 수 있을 때","복사본을 순회하거나, 변경을 예약해 두고 순회 뒤에 적용"],["추가가 많을 것을 알 때","미리 reserve해서 재할당 자체를 없애기"]],"cap":"'바꾼 뒤에는 이전 위치를 믿지 않는다'"}
```

## 흔한 오해
!> 오해: "erase 뒤에 ++it을 하면 다음 원소로 간다." → erase에 넘긴 반복자는 무효예요. 그것을 증가시키는 것부터 정의되지 않은 동작이에요. `it = v.erase(it)`로 **돌려받은** 반복자를 써요.

!> 오해: "reserve를 해 뒀으니 안전하다." → 예약한 용량 안에서는 push_back이 재할당을 일으키지 않아요. 하지만 insert나 erase는 여전히 그 위치 뒤의 원소들을 옮겨요. 그리고 용량을 넘는 순간 다시 위험해져요.

!> 오해: "내 코드에서는 잘 돌아가니 문제없다." → 무효화 버그는 메모리가 재사용되는 타이밍에만 드러나요. 잘 돌아가는 것처럼 보이는 것이 이 버그의 전형적인 모습이에요.

## 마무리 퀴즈
```quiz
{"q":"[개념] vector에서 push_back이 기존 반복자를 무효로 만드는 경우와 그렇지 않은 경우는?","a":"현재 **용량(capacity)이 가득 차서 재할당**이 일어나면 모든 원소가 새 메모리로 옮겨져 기존의 반복자 · 포인터 · 참조가 **전부 무효**가 돼요. 용량에 여유가 있으면 재할당이 없어서 기존 원소를 가리키는 것들은 유효해요(end 반복자는 바뀌어요)."}
```

```quiz
{"q":"[적용] 다음 코드의 문제와 수정은? `for (auto it = v.begin(); it != v.end(); ++it) if (*it % 2 == 0) v.erase(it);`","a":"`erase(it)` 뒤에 it은 **무효**인데 반복문이 `++it`을 해요. 정의되지 않은 동작이고, 운 좋게 동작해도 지운 다음 원소를 건너뛰어요. `it = v.erase(it)`로 돌려받고 지우지 않았을 때만 `++it`을 하거나, `v.erase(remove_if(v.begin(), v.end(), 조건), v.end())`로 한 번에 지워요."}
```

```quiz
{"q":"[적용] 범위 스킬이 `for (Enemy* e : enemies) e->TakeDamage(100);`로 구현되어 있다. 적이 죽으면 OnDeath에서 enemies 목록에서 자기를 제거한다. 어떤 문제가 생기고 어떻게 고치나?","a":"순회 중인 enemies가 TakeDamage 안에서 **간접적으로 수정**돼요. 순회에 쓰는 반복자가 무효가 되어 크래시가 나거나 일부 적을 건너뛰어요. 목록의 **복사본을 순회**하거나, 죽은 적을 바로 지우지 않고 **표시만 해 뒀다가 순회가 끝난 뒤 제거**해요. 뒤에서부터 인덱스로 순회하는 방법도 있어요."}
```

```quiz
{"q":"[면접] 반복자 무효화가 무엇이고 어떻게 방지하나요?","a":"컨테이너의 원소를 추가 · 삭제하면서 **기존에 얻어 둔 반복자, 포인터, 참조가 더 이상 유효한 원소를 가리키지 않게 되는 것**이에요. vector는 재할당 시 전부, erase 시 그 위치 이후가 무효화돼요. list나 map 같은 노드 기반 컨테이너는 지워진 원소의 것만 무효화돼요. 방지하려면 erase가 **반환하는 반복자를 사용**하고, 순회 중 삽입 · 삭제를 피해 **erase-remove 관용구**나 지연 처리를 쓰고, 원소를 오래 참조할 때는 **인덱스나 핸들**을 쓰며, 필요하면 reserve로 재할당을 방지해요."}
```

```quiz
{"q":"[꼬리 질문] vector와 list의 반복자 무효화 규칙이 다른 이유는?","a":"**메모리 구조가 다르기 때문**이에요. vector는 원소를 연속된 하나의 메모리 블록에 저장해서, 용량이 늘면 전체를 새 블록으로 옮기고 중간 삽입 · 삭제 시 뒤의 원소들을 이동시켜요. 원소의 주소가 바뀌니 반복자가 무효가 돼요. list는 원소마다 독립된 노드를 할당하고 포인터로 연결해서, 삽입 · 삭제가 다른 노드의 위치에 영향을 주지 않아요. 그래서 지워진 노드를 가리키던 반복자만 무효가 돼요."}
```

## 한 줄 정리
컨테이너를 바꾸면 그 전에 잡아 둔 반복자 · 포인터 · 참조는 믿을 수 없다. vector는 재할당 때 전부, erase 때 뒤쪽이 무효다. 돌려받은 반복자를 쓰고, 순회 중 변경은 미루고, 오래 가리킬 때는 인덱스를 쓴다.

## 면접에서 30초로 말하기
> 반복자 무효화는 컨테이너가 변경되면서 기존의 반복자나 포인터, 참조가 유효하지 않게 되는 현상입니다. vector는 push_back으로 재할당이 일어나면 모든 반복자가 무효화되고, erase는 삭제 위치 이후의 반복자를 무효화합니다. 무효화된 반복자를 사용하면 정의되지 않은 동작이 발생합니다. erase가 반환하는 반복자를 사용하거나 erase-remove 관용구를 쓰고, 순회 중 변경은 지연 처리하며, 오래 유지할 참조는 인덱스나 핸들로 대체해 방지합니다.

## 다음에 볼 강의
- [[game:swap-and-pop]] — 순회하며 지우는 방법
- [[game:삭제 예약 (지연 삭제)]] — 변경을 미뤄 두기
- [[game:세대 핸들 (generation handle)]] — 주소 대신 가리키는 것
- [[cpp:push_back 재할당]] — 이사가 일어나는 때
- [[cpp:정의되지 않은 동작 (UB)]] — 무효가 된 것을 쓰면

@@@ cpp|SOLID 원칙
```meta
{"lv":2,"min":40,"goals":["SOLID의 다섯 원칙을 각각 한 문장과 게임 예시로 설명할 수 있다","기능을 추가할 때 기존 코드를 고치지 않는 구조(개방-폐쇄)를 만들 수 있다","상속했는데 부모처럼 쓸 수 없는 경우(리스코프 위반)를 찾아내고 고칠 수 있다","구체적인 클래스 대신 인터페이스에 의존하게 해서 테스트하기 쉽게 만들 수 있다","원칙을 과하게 적용했을 때의 비용을 말할 수 있다"],"pre":["[[cpp:OOP 4원칙]] — 캡슐화, 상속, 다형성, 추상화","[[cpp:인터페이스]] — 구현 없이 약속만 정하기","[[cpp:상속보다 합성]] — is-a와 has-a"]}
```

## 이야기로 시작
프로젝트를 시작할 때 만든 `Player` 클래스가 있어요. 처음에는 200줄이었어요.

여섯 달 뒤에는 4000줄이에요. 입력 처리, 이동, 전투, 인벤토리(Inventory), 저장, UI 갱신, 사운드가 다 들어 있어요. 독 데미지를 추가하려고 열었더니 고쳐야 할 곳이 여섯 군데예요. 하나를 고치면 상관없어 보이는 다른 기능이 깨져요.

세 사람이 동시에 이 파일을 고쳐서 매일 충돌이 나요. 아무도 이 클래스 전체를 이해하지 못해요.

코드가 이렇게 되는 것을 늦추는 다섯 가지 경험 법칙이 있어요. 머리글자를 따서 SOLID라고 불러요. 법이 아니라 **"나중에 고치기 쉬운가"를 점검하는 질문들**이에요.

## 기초 다지기
?> 의존한다는 것
A가 B를 알아야만 컴파일되고 동작하면 "A가 B에 의존한다"고 해요. B가 바뀌면 A도 영향을 받아요.

의존은 피할 수 없어요. 중요한 건 **방향**과 **양**이에요. 자주 바뀌는 것에 많은 코드가 의존하면, 그것을 고칠 때마다 많은 코드가 흔들려요.
?>

?> 인터페이스(Interface)
"무엇을 할 수 있는가"만 정하고 "어떻게 하는가"는 정하지 않은 약속이에요. C++에서는 순수 가상 함수만 있는 클래스로 만들어요.

쓰는 쪽은 약속만 알고, 실제 구현이 무엇인지는 몰라도 돼요.
?>

## 핵심 아이디어
*> SOLID는 변경에 강한 코드를 위한 다섯 원칙이다. 한 클래스는 바뀔 이유가 하나여야 하고(S), 기능을 추가할 때 기존 코드를 고치지 않아야 하고(O), 자식은 부모가 쓰이는 자리에 그대로 들어갈 수 있어야 하고(L), 인터페이스는 쓰는 쪽에 필요한 만큼만 작아야 하고(I), 구체적인 구현이 아니라 약속에 의존해야 한다(D). 공통된 목표는 하나를 고칠 때 다른 곳이 깨지지 않게 하는 것이다.

```diagram
{"t":"table","head":["원칙","한 줄 뜻","게임 예시"],"rows":[["S 단일 책임","바뀌어야 할 이유는 하나만","Player가 입력·이동·인벤토리 저장·UI를 다 하지 않게 컴포넌트로 나누기"],["O 개방-폐쇄","확장에는 열리고 수정에는 닫히게","새 데미지 보정(화염 약점)을 추가할 때 데미지 계산 함수는 안 고치기"],["L 리스코프 치환","자식은 부모 자리에서 똑같이 믿을 수 있게","Enemy를 상속한 보스가 TakeDamage를 무시하면 '맞으면 체력이 준다'는 약속이 깨짐"],["I 인터페이스 분리","안 쓰는 기능을 강요하지 않게","상자에 Talk()까지 구현하게 하는 거대한 IInteractable 대신 IOpenable, ITalkable로 나누기"],["D 의존 역전","구체 클래스 말고 추상에 의존","Player가 KeyboardInput 대신 IInput에 의존 → 게임패드·리플레이·AI 입력으로 교체 가능"]],"cap":"외우는 것보다 '어떤 변화에 대비하는가'로 이해하기"}
```

```diagram
{"t":"steps","frames":[
{"t":"graph","dir":true,"box":true,"n":[["Player",80,100],["KeyboardInput",320,100]],"e":[["Player","KeyboardInput","직접 사용"]],"hs":["KeyboardInput"],"note":"Player가 키보드 클래스를 직접 써요. 게임패드를 지원하거나, 테스트에서 정해진 입력을 넣으려면 Player 코드를 고쳐야 해요."},
{"t":"graph","dir":true,"box":true,"n":[["Player",80,110],["IInput",260,110],["KeyboardInput",450,40],["GamepadInput",450,110],["ScriptedInput",450,180]],"e":[["Player","IInput","의존"],["KeyboardInput","IInput","구현"],["GamepadInput","IInput"],["ScriptedInput","IInput"]],"hs":["IInput"],"note":"Player는 '공격 버튼이 눌렸나?'만 묻는 IInput 인터페이스에 의존해요. 구체 클래스들이 IInput을 구현하니, 화살표 방향이 거꾸로(역전) 됐어요. 입력 장치를 바꿔도 Player는 그대로예요."}
],"cap":"높은 수준의 로직(Player)이 낮은 수준의 세부(키보드)에 끌려다니지 않게 한다"}
```

## 먼저 예측해 보기
```quiz
{"q":"Bird 클래스에 Fly()가 있고 Penguin이 Bird를 상속해 Fly()에서 아무것도 안 한다. 어떤 원칙 위반일까?","a":"**리스코프 치환 원칙**이에요. Bird 목록을 받아 Fly()를 부르는 코드는 '날 수 있다'고 믿는데, Penguin을 넣으면 그 약속이 깨져요. 날 수 있는 것만 IFlyable 같은 별도 인터페이스로 분리해요(인터페이스 분리와도 연결)."}
```

## 코드로 옮기기
```cpp
#include <bits/stdc++.h>
using namespace std;

// O: 새 보정을 추가해도 Calc는 고치지 않는다
struct IDamageModifier {
    virtual ~IDamageModifier() = default;
    virtual int Apply(int dmg) const = 0;
};
struct Crit : IDamageModifier { int Apply(int d) const override { return d * 2; } };
struct Armor : IDamageModifier {
    int armor;
    explicit Armor(int a) : armor(a) {}
    int Apply(int d) const override { return max(0, d - armor); }
};
int Calc(int base, const vector<unique_ptr<IDamageModifier>>& mods) {
    for (auto& m : mods) base = m->Apply(base);
    return base;
}

// D: Player는 구체 입력 장치가 아니라 IInput에 의존한다
struct IInput {
    virtual ~IInput() = default;
    virtual bool AttackPressed() = 0;
};
struct ScriptedInput : IInput {                 // 테스트용: 정해진 순서대로 입력
    vector<bool> seq; size_t i = 0;
    explicit ScriptedInput(vector<bool> s) : seq(move(s)) {}
    bool AttackPressed() override { return i < seq.size() && seq[i++]; }
};
class Player {
public:
    explicit Player(IInput& in) : input_(in) {}
    void Update() { if (input_.AttackPressed()) ++attacks; }
    int attacks = 0;
private:
    IInput& input_;
};

int main() {
    vector<unique_ptr<IDamageModifier>> mods;
    mods.push_back(make_unique<Crit>());
    mods.push_back(make_unique<Armor>(30));
    cout << Calc(50, mods) << ' ';             // 50 → 치명타 100 → 방어 -30 → 70

    ScriptedInput fake({true, false, true});   // 키보드 없이도 Player를 시험할 수 있다
    Player p(fake);
    for (int f = 0; f < 3; ++f) p.Update();
    cout << p.attacks << '\n';
    // 출력: 70 2
}
```

## 코드 한 줄씩 읽기
1. `Calc`는 보정의 종류를 몰라요. 화염 약점 보정을 추가하려면 `IDamageModifier`를 구현한 클래스를 하나 더 만들어 목록에 넣으면 끝이에요(O).
2. `Player`는 생성자로 `IInput&`을 받아요(의존성 주입). 진짜 게임에선 키보드 입력을, 테스트에선 `ScriptedInput`을 넣어요(D).
3. 출력 `2` : 3프레임 중 공격 입력이 두 번 들어갔어요. 키보드 없이 Player 로직을 검증했어요.

## 더 깊이: 부모처럼 쓸 수 없는 자식
리스코프 치환 원칙은 이름이 어렵지만 뜻은 단순해요. **부모 타입을 받는 코드에 자식을 넣어도 문제가 없어야 한다**는 거예요.

"모든 적은 걸어 다닌다"고 가정하고 만든 부모 클래스에 포탑을 상속시키면 깨져요.

```cpp
#include <bits/stdc++.h>
using namespace std;

// 문제가 있는 설계: 모든 적이 움직인다고 가정한다
struct EnemyBad {
    virtual ~EnemyBad() = default;
    virtual void MoveTo(int x) { pos = x; }
    int pos = 0;
};
struct TurretBad : EnemyBad {
    void MoveTo(int) override {}                       // 포탑은 못 움직인다. 조용히 무시한다
};
bool RetreatAll(vector<unique_ptr<EnemyBad>>& es) {    // '모든 적을 100으로 후퇴시킨다'고 믿는 코드
    for (auto& e : es) e->MoveTo(100);
    return all_of(es.begin(), es.end(), [](auto& e) { return e->pos == 100; });
}

// 고친 설계: '움직일 수 있음'을 따로 떼어 낸다
struct IMovable { virtual ~IMovable() = default; virtual void MoveTo(int x) = 0; virtual int Pos() const = 0; };
struct Soldier : IMovable { int pos = 0; void MoveTo(int x) override { pos = x; } int Pos() const override { return pos; } };
struct Turret { int pos = 0; };                        // 포탑은 IMovable이 아니다. 후퇴 명령의 대상에 들어가지 않는다

int main() {
    vector<unique_ptr<EnemyBad>> bad;
    bad.push_back(make_unique<EnemyBad>()); bad.push_back(make_unique<TurretBad>());
    bool badOk = RetreatAll(bad);

    vector<unique_ptr<IMovable>> movers;
    movers.push_back(make_unique<Soldier>());
    for (auto& m : movers) m->MoveTo(100);
    bool goodOk = all_of(movers.begin(), movers.end(), [](auto& m) { return m->Pos() == 100; });
    cout << badOk << ' ' << goodOk << '\n';
}
// 출력: 0 1
```

`RetreatAll`은 "MoveTo를 부르면 그 위치로 간다"는 부모의 약속을 믿었어요. 포탑이 그 약속을 조용히 어겼어요. 컴파일도 되고 죽지도 않아요. 결과만 틀려요(`0`).

위반의 흔한 모양들이에요.

- 재정의한 함수가 **아무것도 하지 않아요.** (포탑의 MoveTo)
- 재정의한 함수가 **예외를 던지거나 죽어요.** "이 타입에서는 지원하지 않음"
- 부모를 받는 코드에 `if (타입이 포탑이면)` 같은 **타입 검사**가 생겨요.

마지막이 가장 알아보기 쉬운 신호예요. 부모 타입으로 다루는데 실제 타입을 물어봐야 한다면, 상속 관계가 맞지 않는 거예요.

고치는 방법은 **능력을 잘게 나누는 것**이에요. "적"이라는 큰 부모 대신 "움직일 수 있음", "피해를 받을 수 있음", "공격할 수 있음"을 따로 두고, 각 타입이 자기가 가진 능력만 구현해요. 이것이 인터페이스 분리 원칙(I)이고, 더 나아가면 컴포넌트(Component) 방식이에요. [[cpp:상속보다 합성]]에서 이어져요.

## 더 깊이: 약속에 의존하면 테스트가 된다
의존 역전의 가장 눈에 보이는 이득은 **테스트**예요. 플레이어가 키보드에 직접 의존하면, 플레이어의 이동 로직을 테스트하려면 누군가 키보드를 눌러야 해요.

"입력"이라는 약속에 의존하게 하면 가짜 입력을 끼워 넣을 수 있어요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct IInput {                                        // 약속: 지금 눌린 방향을 알려 준다
    virtual ~IInput() = default;
    virtual int Horizontal() = 0;                      // -1, 0, +1
};

struct Player {
    IInput& input;                                     // 키보드인지 패드인지 모른다. 약속만 안다
    int x = 0;
    explicit Player(IInput& in) : input(in) {}
    void Update() { x += input.Horizontal() * 5; if (x < 0) x = 0; }    // 왼쪽 벽 밖으로는 못 나간다
};

struct ScriptedInput : IInput {                        // 테스트용: 정해진 순서대로 입력을 돌려준다
    vector<int> script; size_t i = 0;
    explicit ScriptedInput(vector<int> s) : script(move(s)) {}
    int Horizontal() override { return i < script.size() ? script[i++] : 0; }
};

int main() {
    ScriptedInput in({1, 1, -1, -1, -1, 1});           // 오른쪽 둘, 왼쪽 셋, 오른쪽 하나
    Player p(in);
    string trace;
    for (int f = 0; f < 6; ++f) { p.Update(); trace += to_string(p.x) + " "; }
    cout << trace << '\n';
}
// 출력: 5 10 5 0 0 5
```

키보드 없이 "오른쪽 둘, 왼쪽 셋"을 재현했고, 벽에서 멈추는 것(`0 0`)까지 확인했어요. 이 테스트는 매번 같은 결과를 내고, 사람 없이 자동으로 돌릴 수 있어요.

같은 구조가 게임에 주는 것들이에요.

- **AI가 조종하는 캐릭터.** 입력 약속을 AI가 구현하면 플레이어 캐릭터의 코드를 그대로 써요.
- **리플레이(Replay).** 기록해 둔 입력을 순서대로 돌려주는 구현을 끼워요.
- **네트워크.** 다른 플레이어의 입력을 네트워크에서 받아 돌려주는 구현을 끼워요.

언리얼의 구조가 이래요. 폰은 "누가 조종하는가"를 몰라요. 플레이어 컨트롤러(Controller)가 빙의하면 사람이, AI 컨트롤러가 빙의하면 AI가 조종해요.

## 더 깊이: 원칙이 지나칠 때
SOLID는 공짜가 아니에요. 인터페이스 하나마다 파일이 늘고, 호출이 한 겹 더 돌아가고, 코드를 읽을 때 "실제로 무엇이 불리는지" 찾아가야 해요.

```diagram
{"t":"table","head":["과하게 적용하면","증상","균형"],"rows":[["S: 클래스를 너무 잘게 쪼갠다","기능 하나를 이해하려면 파일 열 개를 열어야 한다","함께 바뀌는 것은 함께 둔다"],["O: 모든 곳에 확장 지점을 만든다","구현이 하나뿐인 인터페이스가 수십 개","두 번째 구현이 실제로 필요해졌을 때 만든다"],["D: 모든 의존을 인터페이스로 바꾼다","가상 호출이 늘고, 코드를 따라가기 어렵다","자주 바뀌거나 테스트에서 바꿔 끼울 것만"],["I: 인터페이스를 함수 하나 단위로 쪼갠다","클래스가 인터페이스 스무 개를 상속한다","쓰는 쪽이 실제로 구분해서 쓰는 단위로"]],"cap":"원칙은 '변경이 실제로 일어나는 곳'에만 값을 한다"}
```

판단의 기준은 **"이 부분이 정말 바뀌는가"**예요. 데미지 계산식은 기획이 계속 바꿔요. 확장하기 쉽게 만들 가치가 있어요. 벡터의 덧셈은 영원히 안 바뀌어요. 인터페이스로 감쌀 이유가 없어요.

게임에서는 성능도 고려해요. 매 프레임 수만 번 불리는 코드에 가상 호출과 간접 참조를 겹겹이 넣으면 느려져요([[cpp:vtable / vptr]]). 그런 곳은 일부러 구체적인 타입과 배열로 단순하게 짜요. 유연함이 필요한 곳은 게임 규칙과 콘텐츠 쪽이고, 그쪽은 대개 프레임당 호출 횟수가 적어요.

게임이 개방-폐쇄를 얻는 가장 흔한 방법은 인터페이스가 아니라 **데이터**예요. 새 무기를 추가하려고 클래스를 새로 만들지 않아요. 데이터 테이블에 한 줄을 추가해요. 코드는 닫혀 있고 내용은 열려 있어요.

## 실제로는 어디에 쓰나
원칙 다섯 개를 줄줄 외우는 것보다, **한두 개를 실제 경험과 엮어** 말하는 게 훨씬 강해요.
- 예시 답변의 뼈대: "처음엔 UI가 인벤토리(Inventory) 배열을 직접 고쳤는데, 정렬 기능을 넣자 UI 코드까지 바뀌었습니다. 그래서 데이터 변경은 인벤토리 클래스로 모으고 UI는 변경 이벤트만 구독하게 바꿨습니다(단일 책임 + 옵저버)." 자기 프로젝트의 실제 사례로 바꿔 넣어 보세요.
- 과하게 적용하면 인터페이스만 잔뜩 생겨 오히려 복잡해진다는 점도 함께 말하면 균형 잡힌 답이 돼요.

```diagram
{"t":"table","head":["원칙","언리얼에서 보이는 모습"],"rows":[["S 단일 책임","액터에 모든 것을 넣지 않고 컴포넌트로 나눈다 (이동, 체력, 인벤토리)"],["O 개방-폐쇄","새 능력 · 아이템을 데이터 애셋과 블루프린트 자식으로 추가한다. 엔진 코드는 고치지 않는다"],["L 리스코프 치환","AActor*를 받는 엔진 코드에 어떤 액터를 넣어도 동작한다"],["I 인터페이스 분리","UINTERFACE로 '상호작용 가능', '피해 받을 수 있음'을 따로 둔다"],["D 의존 역전","폰은 컨트롤러의 종류를 모른다. 델리게이트로 UI가 캐릭터를 구독하고 캐릭터는 UI를 모른다"]],"cap":"엔진의 구조 자체가 이 원칙들의 예시"}
```

## 흔한 오해
!> 오해: "단일 책임은 클래스가 함수 하나만 가져야 한다는 뜻이다." → "바뀌어야 할 이유가 하나"라는 뜻이에요. 저장 형식이 바뀔 때와 전투 규칙이 바뀔 때 같은 클래스를 고쳐야 한다면 책임이 둘이에요.

!> 오해: "SOLID를 지키면 좋은 코드다." → 원칙은 수단이에요. 바뀌지 않을 곳에 확장 구조를 만들면 복잡함만 늘어요. 변경이 실제로 일어나는 곳에 적용할 때 값을 해요.

!> 오해: "is-a 관계면 상속해도 된다." → 말로는 "포탑은 적이다"가 맞아도, 부모의 약속(움직인다)을 지킬 수 없으면 상속하면 안 돼요. 기준은 말이 아니라 **행동**이에요.

## 마무리 퀴즈
```quiz
{"q":"[개념] SOLID의 다섯 원칙을 각각 한 문장으로 말하라.","a":"**S**(단일 책임): 클래스는 바뀔 이유가 하나만 있어야 한다. **O**(개방-폐쇄): 확장에는 열려 있고 수정에는 닫혀 있어야 한다. **L**(리스코프 치환): 자식 타입은 부모 타입을 대신할 수 있어야 한다. **I**(인터페이스 분리): 쓰지 않는 기능에 의존하지 않도록 인터페이스를 작게 나눈다. **D**(의존 역전): 구체적인 구현이 아니라 추상에 의존한다."}
```

```quiz
{"q":"[적용] 무기 종류마다 `if (type == Sword) … else if (type == Bow) … else if (type == Staff) …`가 공격, 장착, 툴팁 세 함수에 반복된다. 새 무기를 추가할 때 무슨 문제가 있고 어떤 원칙으로 고치나?","a":"새 무기를 추가할 때마다 **세 함수를 모두 고쳐야** 하고 하나를 빠뜨리기 쉬워요. **개방-폐쇄 원칙** 위반이에요. 무기 인터페이스(공격, 장착, 툴팁)를 두고 무기마다 구현 클래스를 만들거나, 차이가 수치뿐이라면 **데이터 테이블**로 빼요. 새 무기는 새 클래스나 새 데이터 행으로 추가되고 기존 함수는 고치지 않아요."}
```

```quiz
{"q":"[적용] `ISaveable` 인터페이스에 Save, Load, GetThumbnail, UploadToCloud가 있다. 설정 파일 클래스는 썸네일도 클라우드도 필요 없어서 두 함수를 빈 채로 구현했다. 어떤 원칙 위반이고 어떻게 고치나?","a":"**인터페이스 분리 원칙** 위반이에요. 설정 파일이 쓰지 않는 기능에 의존하게 됐어요. `ISaveable`(Save, Load), `IHasThumbnail`, `ICloudSync`로 나누고 각 클래스가 필요한 것만 구현해요. 빈 구현은 리스코프 치환 위반의 신호이기도 해요."}
```

```quiz
{"q":"[면접] SOLID 원칙을 설명하고 실제로 적용한 경험을 말해 주세요.","a":"SOLID는 유지보수하기 쉬운 객체 지향 설계를 위한 다섯 원칙이에요. 단일 책임, 개방-폐쇄, 리스코프 치환, 인터페이스 분리, 의존 역전이에요. (경험 예) 데미지 계산에서 버프 종류마다 조건문이 늘어나던 것을, 보정 인터페이스를 두고 각 버프가 이를 구현하게 해서 **새 버프를 추가할 때 계산 함수를 수정하지 않도록**(개방-폐쇄) 바꿨어요. 또 플레이어가 입력 장치를 직접 참조하던 것을 입력 인터페이스에 의존하게 해서(의존 역전) 스크립트 입력으로 이동 로직을 자동 테스트할 수 있게 했어요."}
```

```quiz
{"q":"[꼬리 질문] SOLID를 항상 지켜야 하나요? 지키지 않는 것이 나은 경우가 있나요?","a":"항상은 아니에요. 원칙을 적용하면 인터페이스와 간접 호출이 늘어 **복잡도와 실행 비용**이 생겨요. 변경될 가능성이 낮은 코드, 구현이 하나뿐인 경우에 미리 추상화하면 읽기만 어려워져요. 또 매 프레임 대량으로 호출되는 성능 민감 구간에서는 가상 호출과 포인터 추적을 피하려고 구체 타입과 연속 배열로 단순하게 작성해요. **변경이 실제로 자주 일어나는 지점**에 선택적으로 적용하는 것이 좋아요."}
```

## 한 줄 정리
클래스는 바뀔 이유 하나만(S), 추가는 수정 없이(O), 자식은 부모의 약속을 지키고(L), 인터페이스는 작게(I), 구현이 아닌 약속에 의존한다(D). 변경이 실제로 일어나는 곳에 적용한다.

## 면접에서 30초로 말하기
> SOLID는 객체 지향 설계의 다섯 원칙입니다. 단일 책임 원칙은 클래스가 하나의 변경 이유만 가져야 한다는 것이고, 개방-폐쇄 원칙은 기존 코드를 수정하지 않고 기능을 확장할 수 있어야 한다는 것입니다. 리스코프 치환 원칙은 자식 클래스가 부모 클래스를 대체할 수 있어야 한다는 것, 인터페이스 분리 원칙은 클라이언트(Client)가 사용하지 않는 메서드에 의존하지 않아야 한다는 것, 의존 역전 원칙은 구체 클래스가 아닌 추상에 의존해야 한다는 것입니다. 변경에 강하고 테스트하기 쉬운 구조를 만드는 것이 목적입니다.

## 다음에 볼 강의
- [[cpp:상속보다 합성]] — 큰 부모 대신 작은 부품
- [[cpp:인터페이스]] — 약속만 정하기
- [[game:커맨드 패턴]] — 요청을 객체로 만들어 의존 끊기
- [[game:옵저버 패턴 / 이벤트 큐]] — 알리는 쪽이 받는 쪽을 모르게
- [[ue:상속 · 컴포넌트 · 인터페이스]] — 언리얼에서의 선택
