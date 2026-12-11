@@@ cpp|vtable / vptr
```meta
{"lv":2,"min":40,"goals":["가상 함수 호출이 vptr과 vtable을 거쳐 실제 함수를 찾는 과정을 설명할 수 있다","vtable을 함수 포인터 표로 직접 만들어 컴파일러가 하는 일을 재현할 수 있다","생성자와 소멸자 안에서 가상 함수가 다르게 동작하는 이유를 설명할 수 있다","가상 함수의 비용이 어디서 나오는지 구분해서 말할 수 있다","가상 호출을 없애는 방법들과 각각이 어울리는 상황을 말할 수 있다"],"pre":["[[cpp:가상 함수 / override]] — virtual을 쓰는 법","[[cpp:함수 포인터 / std::function]] — 함수의 주소를 변수에 담기","[[cpp:포인터 vs 참조]] — 부모 포인터로 자식 가리키기"]}
```

## 이야기로 시작
몬스터 종류가 여러 개예요. 고블린은 베고, 오크는 내려찍어요. 모든 몬스터를 `Monster*` 목록 하나에 담아 두고 `m->Attack()` 한 줄로 **각자 자기 방식대로** 공격하게 하고 싶어요.

C++에서는 `virtual`을 붙이면 돼요. 쓰는 법은 쉬워요.

그런데 궁금해져요. 컴파일러(Compiler)는 `m`이 고블린을 가리키는지 오크를 가리키는지 **컴파일할 때는 몰라요.** 목록에 무엇이 들어갈지는 실행해 봐야 알아요. 그런데 어떻게 실행 중에 맞는 함수를 찾아갈까요?

마법은 없어요. 객체 안에 숨은 포인터(Pointer) 하나와, 함수 주소가 적힌 표 하나가 전부예요.

## 기초 다지기
?> 용어 세 가지
- **가상 함수**: `virtual`이 붙어서, 실제 객체 타입에 맞는 버전이 호출되는 함수.
- **vtable(가상 함수 테이블)**: 클래스마다 하나씩 있는 표. "이 클래스의 Attack은 어느 함수인가"의 주소가 적혀 있어요.
- **vptr**: 객체마다 하나씩 숨어 있는 포인터(Pointer). 자기 클래스의 vtable을 가리켜요.

```diagram
{"t":"graph","dir":true,"box":true,"n":[["Goblin 객체: vptr | hp",90,50],["Orc 객체: vptr | hp",90,160],["Goblin vtable: Attack → Goblin::Attack",440,50],["Orc vtable: Attack → Orc::Attack",440,160]],"e":[["Goblin 객체: vptr | hp","Goblin vtable: Attack → Goblin::Attack"],["Orc 객체: vptr | hp","Orc vtable: Attack → Orc::Attack"]],"cap":"객체마다 숨은 vptr이 자기 클래스의 vtable을 가리킨다. vtable은 클래스당 하나만 있다"}
```
?>

?> 정적 바인딩(Binding)과 동적 바인딩
보통의 함수 호출은 **컴파일할 때** 어느 함수를 부를지 정해져요. 기계어에 그 함수의 주소가 직접 적혀요. 정적 바인딩이에요.

가상 함수는 **실행 중에** 객체를 들여다보고 정해요. 동적 바인딩이에요. 이 "들여다보는" 과정이 vptr과 vtable이에요.
?>

## 핵심 아이디어
*> 가상 함수가 하나라도 있는 클래스는 컴파일러가 그 클래스의 가상 함수 주소를 모은 표(vtable)를 하나 만든다. 그 클래스의 객체는 모두 맨 앞에 그 표를 가리키는 숨은 포인터(vptr)를 갖는다. 가상 함수를 호출하면 객체의 vptr로 표를 찾고, 표에서 해당 칸의 주소를 읽어 그리로 점프한다. 표는 클래스마다 하나, vptr은 객체마다 하나다.

`Monster* m = new Orc; m->Attack();`

```diagram
{"t":"steps","frames":[
{"t":"flow","s":["m이 가리키는 객체","vptr 읽기"],"hl":[1],"note":"m이 가리키는 객체 안의 vptr을 읽어요. Orc 객체니까 vptr은 Orc의 vtable을 가리켜요."},
{"t":"flow","s":["Orc vtable","Attack 칸의 주소 읽기"],"hl":[1],"note":"vtable에서 Attack 칸을 봐요. Orc::Attack의 주소가 적혀 있어요."},
{"t":"flow","s":["그 주소로 호출","Orc::Attack 실행"],"hl":[1],"note":"그 주소의 함수를 불러요. 컴파일러는 m의 실제 타입을 몰랐지만, 객체가 자기 표를 들고 다녀서 맞는 함수가 불렸어요."}
],"cap":"객체 → vptr → vtable → 함수 주소, 두 번 따라가서 호출한다"}
```

## 먼저 예측해 보기
```quiz
{"q":"Goblin 객체 1000개를 만들면 vtable은 몇 개 생길까?","a":"vtable은 **클래스당 하나**라 Goblin vtable 1개예요. 객체 1000개는 각자 vptr만 가지고 같은 vtable을 가리켜요."}
```

## 코드로 옮기기
```cpp
#include <bits/stdc++.h>
using namespace std;

struct Monster {
    virtual ~Monster() = default;                         // 가상 소멸자 (중요!)
    virtual const char* Attack() const { return "..."; }
};
struct Goblin : Monster { const char* Attack() const override { return "slash"; } };
struct Orc : Monster { const char* Attack() const override { return "smash"; } };

int main() {
    vector<unique_ptr<Monster>> ms;
    ms.push_back(make_unique<Goblin>());
    ms.push_back(make_unique<Orc>());
    for (auto& m : ms) cout << m->Attack() << ' ';        // 같은 코드, 다른 함수
    cout << (sizeof(Goblin) >= sizeof(void*)) << '\n';    // 객체 안에 vptr 공간이 있다
    // 출력: slash smash 1
}
```

## 코드 한 줄씩 읽기
1. `override` : "부모의 가상 함수를 재정의한다"고 명시. 이름이나 매개변수를 틀리면 컴파일러(Compiler)가 잡아 줘요.
2. `virtual ~Monster()` : `Monster*`로 Orc를 지울 때 Orc의 소멸자까지 제대로 불리게 해요. 없으면 정의되지 않은 동작이에요.
3. `sizeof(Goblin)` : 멤버 변수가 없어도 vptr 때문에 포인터 하나 크기만큼은 차지해요.

## 더 깊이: 표를 손으로 만들어 보기
컴파일러가 뒤에서 하는 일을 `virtual` 없이 직접 써 볼 수 있어요. C로 객체 지향을 흉내 낼 때 실제로 쓰는 방법이기도 해요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Monster;
struct VTable {                                  // 클래스마다 하나: 함수 주소가 적힌 표
    const char* (*attack)(const Monster*);
    int (*reward)(const Monster*);
};
struct Monster {                                 // 객체마다: 표를 가리키는 포인터 + 데이터
    const VTable* vptr;
    int level;
};

const char* GoblinAttack(const Monster*) { return "slash"; }
int GoblinReward(const Monster* m) { return m->level * 10; }
const char* OrcAttack(const Monster*) { return "smash"; }
int OrcReward(const Monster* m) { return m->level * 25; }

const VTable kGoblinVT{GoblinAttack, GoblinReward};      // 고블린 표
const VTable kOrcVT{OrcAttack, OrcReward};               // 오크 표

int main() {
    Monster g1{&kGoblinVT, 2}, g2{&kGoblinVT, 5}, o{&kOrcVT, 3};
    for (const Monster* m : {&g1, &g2, &o})
        cout << m->vptr->attack(m) << m->vptr->reward(m) << ' ';      // m->Attack()이 실제로 하는 일
    cout << (g1.vptr == g2.vptr) << '\n';                              // 고블린 둘은 같은 표를 가리킨다
}
// 출력: slash20 slash50 smash75 1
```

`m->vptr->attack(m)`이 가상 함수 호출의 정체예요. 세 단계가 그대로 보여요.

1. `m->vptr` : 객체에서 표의 주소를 읽어요.
2. `->attack` : 표에서 정해진 칸의 함수 주소를 읽어요.
3. `(m)` : 그 주소로 점프하면서 객체 자신을 넘겨요. 이 `m`이 멤버 함수 안의 `this`예요.

컴파일러가 대신 해 주는 일도 보여요. 표를 만들고, 객체를 만들 때 `vptr`을 채우고, 칸의 순서를 기억하는 것. 손으로 하면 `vptr`에 잘못된 표를 넣는 실수를 할 수 있지만 `virtual`을 쓰면 그럴 일이 없어요.

자식 클래스의 표는 부모의 표를 복사한 데서 시작해요. 재정의한 함수의 칸만 자기 함수 주소로 바꾸고, 새 가상 함수는 뒤에 칸을 추가해요. 그래서 "부모 표의 2번 칸"과 "자식 표의 2번 칸"이 항상 같은 함수를 뜻하고, 부모 포인터로 불러도 맞는 칸을 찾아요.

## 더 깊이: 생성자 안에서는 다르게 동작한다
`vptr`은 생성자가 채워요. 그리고 자식 객체를 만들 때는 **부모의 생성자가 먼저** 실행돼요. 그 순간의 `vptr`은 무엇을 가리킬까요?

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Base {
    static string log;
    Base() { log += Name(); }                          // 생성자 안에서 가상 함수를 부른다
    virtual ~Base() { log += Name(); }
    virtual string Name() const { return "Base "; }
};
string Base::log;

struct Derived : Base {
    Derived() { log += Name(); }
    ~Derived() override { log += Name(); }
    string Name() const override { return "Derived "; }
};

int main() {
    { Derived d; }
    cout << Base::log << '\n';
}
// 출력: Base Derived Derived Base
```

`Derived` 객체를 만들었는데 첫 호출은 `Base`의 것이 불렸어요.

부모의 생성자가 도는 동안 `vptr`은 **부모의 표**를 가리켜요. 자식 부분은 아직 만들어지지 않았으니, 자식의 함수를 부르면 초기화되지 않은 멤버를 건드리게 될 거예요. 그래서 언어가 일부러 막아 둔 거예요.

소멸은 반대 순서예요. 자식의 소멸자가 끝나면 `vptr`이 부모의 표로 되돌아가고, 부모의 소멸자 안에서는 부모의 함수가 불려요.

실수로 이어지는 모양은 이래요. 부모 생성자에서 `Init()`이라는 가상 함수를 불러서 자식이 재정의한 초기화가 실행되기를 기대하는 것. 실행되지 않아요. 만든 **뒤에** 따로 초기화 함수를 부르는 구조로 바꿔요. 언리얼에서 액터(Actor)의 초기화를 생성자가 아니라 `BeginPlay`에서 하는 이유 중 하나도 이것과 닿아 있어요.

## 더 깊이: 비용은 어디서 나오나
- 호출할 때 포인터를 두 번 따라가요(간접 호출).
- 컴파일러가 어떤 함수인지 미리 몰라서 **인라이닝**(함수 본문을 호출 자리에 펼치는 최적화)을 못 해요.
- 객체마다 포인터 하나만큼 메모리가 늘어요.

보통은 무시해도 될 비용이지만, 매 프레임 수십만 번 부르는 곳에서는 타입별 배열로 나눠 가상 함수 없이 처리하기도 해요.

숫자로 보면 이래요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Plain { int x; };
struct WithVirtual { virtual ~WithVirtual() = default; virtual void F() {} int x; };
struct Child : WithVirtual { void F() override {} virtual void G() {} };     // 가상 함수를 더 추가해도

int main() {
    cout << sizeof(Plain) << ' ' << sizeof(WithVirtual) << ' ' << sizeof(Child) << ' '
         << has_virtual_destructor<WithVirtual>::value << '\n';
}
// 출력: 4 16 16 1
```

`int` 하나짜리 구조체가 4바이트에서 16바이트가 됐어요. 64비트에서 `vptr`이 8바이트이고, 포인터의 정렬에 맞추느라 빈칸 4바이트가 더 붙어요. 가상 함수를 몇 개 더 추가해도 객체는 커지지 않아요. 표가 길어질 뿐이에요.

객체가 수백만 개라면 이 8~12바이트가 의미 있어요. 파티클(Particle)이나 타일 같은 작은 객체에 가상 함수를 넣지 않는 이유예요.

호출 비용을 나눠 보면 이래요.

```diagram
{"t":"table","head":["비용","원인","얼마나 큰가"],"rows":[["포인터를 두 번 따라감","객체 → 표 → 함수","표가 캐시에 있으면 작다"],["인라이닝 불가","컴파일러가 어느 함수인지 몰라 본문을 펼치지 못함","짧은 함수일수록 크다. 호출 자체보다 그 뒤의 최적화 기회를 잃는 것이 손해"],["간접 분기 예측","CPU가 점프할 곳을 미리 맞혀야 함","같은 타입이 연달아 오면 잘 맞고, 타입이 뒤섞여 있으면 자주 틀림"],["객체가 흩어져 있음","다형성을 쓰려면 보통 포인터 배열 → 객체는 힙 여기저기에","대개 이것이 가장 크다. 호출마다 캐시 미스"]],"cap":"가상 함수 자체보다 그것을 쓰는 구조의 비용이 크다"}
```

마지막 줄이 중요해요. "가상 함수가 느리다"는 말의 실체는 대개 표를 찾는 두 번의 읽기가 아니라, **포인터로 흩어진 객체를 하나씩 찾아가는 것**이에요. [[arch:메모리 계층]]에서 본 그 문제예요.

## 더 깊이: 가상 호출 없이 다형성을 얻는 법
타입에 따라 다른 동작을 하게 만드는 방법은 가상 함수만이 아니에요.

```cpp
#include <bits/stdc++.h>
using namespace std;

template <class D>
struct MonsterBase {                                   // 자식의 타입을 템플릿 인자로 받는다
    int AttackTwice() { return static_cast<D*>(this)->Damage() * 2; }    // 컴파일할 때 어느 Damage인지 정해진다
};
struct Goblin : MonsterBase<Goblin> { int Damage() { return 3; } };
struct Orc : MonsterBase<Orc> { int Damage() { return 7; } };

int main() {
    Goblin g; Orc o;
    cout << g.AttackTwice() << ' ' << o.AttackTwice() << ' ' << sizeof(Goblin) << '\n';
}
// 출력: 6 14 1
```

부모가 자식의 타입을 미리 알고 있어서 `Damage()`가 **컴파일할 때** 정해져요. `virtual`이 없으니 `vptr`도 없어요. `sizeof`가 1인 것이 그 증거예요. 이 기법을 CRTP라고 불러요.

대신 `Goblin`과 `Orc`는 공통 부모가 없어요(`MonsterBase<Goblin>`과 `MonsterBase<Orc>`는 다른 타입이에요). 한 목록에 섞어 담을 수 없어요.

```diagram
{"t":"table","head":["방법","타입이 정해지는 때","한 목록에 섞기","어울리는 곳"],"rows":[["가상 함수","실행 중","가능","종류가 계속 늘어나는 것, 플러그인, 엔진의 기본 구조"],["final · 타입이 확실한 호출","컴파일 때 (컴파일러가 알아서)","-","말단 클래스에 final을 붙이면 직접 호출로 바뀔 수 있다"],["템플릿 · CRTP","컴파일 때","불가","작고 자주 불리는 코드, 수학 · 컨테이너 라이브러리"],["std::variant + visit","실행 중 (태그 비교)","가능. 값으로 연속 저장","종류가 몇 개로 고정된 것"],["타입별 배열","루프 밖에서","종류마다 따로","매 프레임 수만 개를 처리하는 곳"]],"cap":"유연함과 속도 사이의 선택"}
```

마지막의 타입별 배열이 게임에서 가장 효과가 커요. `vector<Monster*>` 하나 대신 `vector<Goblin>`, `vector<Orc>`를 따로 두고 각각 루프를 돌아요. 가상 호출이 사라지고, 객체가 연속으로 놓이고, 같은 코드가 반복 실행되니 분기 예측도 맞아요. [[game:ECS (Entity Component System)]]가 이 방향이에요.

그렇다고 가상 함수를 피해야 한다는 뜻은 아니에요. 프레임당 수십 번에서 수백 번 불리는 곳에서는 비용이 보이지 않아요. 구조가 깔끔해지는 이득이 훨씬 커요. 수만 번 이상 불리는 좁은 구간에서만 따져요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["곳","vtable이 보이는 모습"],"rows":[["언리얼의 Tick · BeginPlay","엔진이 AActor*로 들고 가상 함수를 부른다. 재정의한 내 함수가 실행되는 원리"],["인터페이스","가상 함수만 있는 클래스. 구현 클래스의 표가 실제 함수를 가리킨다"],["dynamic_cast · typeid","표에 붙어 있는 타입 정보를 읽는다. 그래서 가상 함수가 있는 클래스에서만 동작"],["순수 가상 함수 호출 크래시","생성자나 소멸자 안에서 순수 가상 함수가 불렸다. 그 시점의 표에는 구현이 없다"],["메모리가 깨진 객체의 가상 호출 크래시","vptr이 덮어써져 엉뚱한 곳을 표로 읽었다. 해제된 객체를 쓸 때 자주 보인다"],["디버거의 __vfptr","객체를 펼치면 맨 위에 보이는 그 항목"]],"cap":"크래시 덤프를 읽을 때 알아 두면 쓸모 있다"}
```

가상 호출에서 크래시(Crash)가 났다면 호출한 코드보다 **객체가 살아 있는지**를 먼저 의심해요. 해제된 메모리를 다른 것이 재사용하면 `vptr` 자리에 엉뚱한 값이 들어가 있어요.

## 흔한 오해
!> 오해: "vtable은 객체마다 하나씩 만들어진다." → 클래스마다 하나예요. 객체가 갖는 건 그 표를 가리키는 포인터(vptr) 하나뿐이에요. 객체가 백만 개여도 표는 하나예요.

!> 오해: "가상 함수는 항상 느리다." → 호출 한 번의 추가 비용은 수 나노초예요. 문제가 되는 건 짧은 함수를 좁은 루프에서 수십만 번 부를 때와, 객체가 메모리에 흩어져 있을 때예요.

!> 오해: "생성자에서 가상 함수를 부르면 자식의 것이 실행된다." → 그 시점의 객체는 아직 부모 타입이에요. 부모의 함수가 불려요. 자바나 C#과 다른 점이에요.

## 마무리 퀴즈
```quiz
{"q":"[개념] `Monster* m = new Orc; m->Attack();`에서 Orc::Attack이 호출되기까지의 과정을 말하라.","a":"m이 가리키는 객체의 맨 앞에서 **vptr**을 읽어요. Orc 객체이므로 Orc의 **vtable**을 가리켜요. 그 표에서 Attack에 해당하는 칸의 **함수 주소**를 읽고, 그 주소로 객체의 주소(this)를 넘기며 호출해요."}
```

```quiz
{"q":"[적용] 멤버가 `float x, y;`뿐인 Bullet 구조체 100만 개를 배열로 갖고 있다. 여기에 `virtual void Update()`를 추가하면 메모리는 대략 얼마나 늘어나나? (64비트)","a":"8바이트였던 구조체에 vptr 8바이트가 붙어 **16바이트**가 돼요. 100만 개면 8MB에서 16MB로 **두 배**예요. 한 캐시 줄에 들어가는 총알 수도 8개에서 4개로 줄어 순회가 느려져요. 이런 작은 대량 객체는 가상 함수 없이 타입별 배열로 처리하는 편이 좋아요."}
```

```quiz
{"q":"[적용] 부모 클래스 Widget의 생성자에서 가상 함수 BuildLayout()을 호출하고, 자식 Button이 이를 재정의했다. Button을 만들면 누구의 BuildLayout이 실행되나? 원하는 동작을 얻으려면?","a":"**Widget의 BuildLayout**이 실행돼요. 부모 생성자가 도는 동안 vptr이 부모의 표를 가리키기 때문이에요. 객체를 다 만든 뒤 별도의 초기화 함수(예: Init())에서 BuildLayout을 부르거나, 생성을 감싸는 팩토리 함수가 생성 직후에 불러 주게 해요."}
```

```quiz
{"q":"[면접] 가상 함수가 동작하는 원리를 설명해 주세요.","a":"가상 함수가 있는 클래스마다 컴파일러가 가상 함수들의 주소를 담은 **가상 함수 테이블(vtable)**을 하나 만들어요. 그 클래스의 객체는 자신의 클래스 vtable을 가리키는 **vptr**을 숨은 멤버로 가지고, 생성자에서 설정돼요. 가상 함수를 호출하면 객체의 vptr로 vtable을 찾고 해당 함수의 칸에 적힌 주소로 간접 호출해요. 그래서 부모 타입의 포인터로 호출해도 실제 객체의 타입에 맞는 함수가 실행돼요. 비용은 객체당 포인터 하나의 메모리와 간접 호출, 인라이닝이 어려워지는 점이에요."}
```

```quiz
{"q":"[꼬리 질문] 소멸자를 virtual로 선언해야 하는 이유는?","a":"부모 타입의 포인터로 자식 객체를 delete할 때, 소멸자가 가상이 아니면 **부모의 소멸자만 정적으로 호출**되고 자식의 소멸자는 불리지 않아요(정의되지 않은 동작). 자식이 가진 자원이 해제되지 않아요. 가상 소멸자로 선언하면 vtable을 통해 실제 타입의 소멸자가 먼저 호출되고 이어서 부모의 소멸자가 불려요. 상속해서 다형적으로 쓸 클래스에는 항상 가상 소멸자를 둬요."}
```

## 한 줄 정리
객체의 숨은 vptr이 클래스의 vtable을 가리키고, 가상 함수 호출은 그 표에서 실제 함수 주소를 찾아 부른다. 표는 클래스당 하나, 생성자 안에서는 아직 부모의 표, 비용의 대부분은 호출보다 흩어진 객체에서 나온다.

## 면접에서 30초로 말하기
> 가상 함수는 vtable과 vptr로 구현됩니다. 가상 함수를 가진 클래스마다 함수 주소를 담은 vtable이 하나 생성되고, 각 객체는 자기 클래스의 vtable을 가리키는 vptr을 가집니다. 가상 함수를 호출하면 vptr을 통해 vtable에서 함수 주소를 찾아 간접 호출하므로, 부모 포인터로도 실제 객체 타입의 함수가 실행됩니다. 객체당 포인터 하나의 메모리와 간접 호출 비용이 들고 인라이닝이 어려워지며, 부모 포인터로 삭제할 경우를 위해 소멸자는 가상으로 선언해야 합니다.

## 다음에 볼 강의
- [[cpp:가상 소멸자]] — 부모 포인터로 지울 때
- [[cpp:RTTI]] — 표에 붙은 타입 정보
- [[cpp:객체 슬라이싱]] — 값으로 복사하면 vptr이 어떻게 되나
- [[cpp:다이아몬드 상속 / 가상 상속]] — 표가 여러 개가 되는 경우
- [[game:데이터 지향 설계 (DOD)]] — 가상 호출을 줄이는 데이터 배치
