@@@ ue|리플렉션 시스템
```meta
{"lv":2,"min":40,"goals":["리플렉션이 무엇이고 C++에 왜 없는지 설명할 수 있다","UCLASS · UPROPERTY · UFUNCTION 매크로와 UHT가 어떤 순서로 무엇을 만들어 내는지 말할 수 있다","에디터 · 블루프린트 · 저장 · GC · 복제가 리플렉션 없이는 왜 동작할 수 없는지 연결할 수 있다","속성 표를 직접 만들어 '타입을 모르는 코드가 값을 읽고 쓰는' 원리를 구현할 수 있다","매크로를 빠뜨렸을 때의 증상과 리플렉션의 비용 · 한계를 말할 수 있다"],"pre":["클래스와 멤버 변수 — 객체 안에 값이 들어 있다는 것","[[cpp:빌드 과정 (전처리 · 컴파일 · 링크)]] — 소스가 실행 파일이 되는 단계","포인터와 주소 — 객체의 시작 주소에서 몇 바이트 떨어진 곳에 멤버가 있다는 감각"]}
```

## 이야기로 시작
언리얼 에디터에서 몬스터를 클릭하면 오른쪽 패널에 `Hp`, `Speed` 같은 변수가 나타나고, 숫자를 바꾸면 바로 반영돼요. 당연해 보이지만 이상한 일이에요.

에디터는 에픽게임즈가 몇 년 전에 만든 프로그램이에요. `AMonster`는 내가 어제 만든 클래스고요. 에디터는 **어떻게 내 클래스에 `Hp`라는 변수가 있다는 걸 알았을까요?**

C++ 컴파일러(Compiler)는 `monster.Hp`를 "객체 시작 주소에서 몇 바이트(Byte) 떨어진 곳의 4바이트"로 바꿔 버려요. 컴파일이 끝난 실행 파일에는 `Hp`라는 이름도, "이 클래스에는 변수가 몇 개 있다"는 정보도 남아 있지 않아요.

그런데도 에디터는 변수 이름을 보여 주고, 블루프린트(Blueprint)는 내 함수를 노드(Node)로 만들고, 레벨을 저장하면 값이 파일에 들어가요. 이 모든 걸 가능하게 하는 장치가 리플렉션(Reflection)이에요.

## 기초 다지기
?> 리플렉션이 뭐예요?
프로그램이 **실행 중에 자기 자신의 구조를 들여다보는 능력**이에요. Reflection은 '거울에 비친 모습'이라는 뜻이에요.

"이 객체는 어떤 클래스지?", "그 클래스에는 어떤 변수가 있지?", "`Hp`라는 이름의 변수 값을 줘" 같은 질문을 실행 중에 할 수 있어요.
?>

?> C++에는 왜 없어요?
C++의 원칙은 "쓰지 않는 것에는 비용을 내지 않는다"예요. 모든 클래스의 변수 이름과 타입을 실행 파일에 넣어 두면 파일이 커지고 메모리를 써요. 그래서 컴파일이 끝나면 이름을 전부 버려요.

C#이나 자바는 언어 자체에 리플렉션이 있어요. 유니티에서 `public` 변수가 인스펙터에 저절로 보이는 건 C#의 리플렉션 덕분이에요. 언리얼은 C++ 위에 이 기능을 **직접 만들어 얹었어요**.
?>

?> 메타데이터(Metadata)가 뭐예요?
'데이터에 대한 데이터'예요. `Hp = 100`에서 100이 데이터라면, "`Hp`라는 이름의 정수 변수가 있고, 객체의 48번째 바이트에 있으며, 에디터에서 고칠 수 있다"가 메타데이터예요.

리플렉션은 결국 이 메타데이터를 만들어 실행 중에 꺼내 볼 수 있게 해 둔 것이에요.
?>

## 핵심 아이디어
*> 언리얼은 클래스 · 변수 · 함수 앞에 UCLASS · UPROPERTY · UFUNCTION 매크로(Macro)를 붙이게 한다. 컴파일하기 전에 UHT라는 도구가 헤더(Header)를 읽어 매크로가 붙은 것들의 '설명서'(이름, 타입, 위치, 옵션)를 만드는 C++ 코드를 생성한다. 엔진이 시작될 때 이 설명서가 등록되고, 에디터 · 블루프린트 · 저장 · GC · 네트워크 복제는 내 클래스를 직접 아는 대신 이 설명서를 읽어서 일한다.

```diagram
{"t":"steps","frames":[
{"t":"flow","s":["Monster.h (매크로를 붙인 헤더)","UHT","Monster.generated.h + Monster.gen.cpp","C++ 컴파일러","실행 파일"],"hl":[0],"note":"내가 쓰는 것은 헤더예요. 클래스에 `UCLASS()`, 변수에 `UPROPERTY()`, 함수에 `UFUNCTION()`을 붙여요. 이 매크로들은 C++ 컴파일러에게는 거의 빈칸이에요. 진짜 독자는 따로 있어요."},
{"t":"flow","s":["Monster.h (매크로를 붙인 헤더)","UHT","Monster.generated.h + Monster.gen.cpp","C++ 컴파일러","실행 파일"],"hl":[1,2],"note":"**UHT**(Unreal Header Tool)가 컴파일보다 먼저 돌면서 헤더를 글자로 읽어요. 매크로가 붙은 클래스 · 변수 · 함수를 찾아 '이름은 Hp, 타입은 int32, 옵션은 EditAnywhere'를 등록하는 C++ 코드를 새 파일에 써 줘요."},
{"t":"flow","s":["Monster.h (매크로를 붙인 헤더)","UHT","Monster.generated.h + Monster.gen.cpp","C++ 컴파일러","실행 파일"],"hl":[3,4],"note":"그다음에야 C++ 컴파일러가 내 코드와 생성된 코드를 함께 컴파일해요. 헤더에 `#include \"Monster.generated.h\"`와 `GENERATED_BODY()`를 넣는 이유가 생성된 코드를 클래스 안에 끼워 넣기 위해서예요."},
{"t":"table","head":["엔진이 시작되면","내용"],"rows":[["클래스마다 UClass 객체가 하나 생김","AMonster의 설명서. 이름, 부모 클래스, 속성 목록, 함수 목록"],["속성마다 FProperty가 하나","이름 Hp, 타입 int32, 객체 안에서의 위치(오프셋), 옵션 플래그"],["함수마다 UFunction이 하나","이름 Roar, 매개변수 목록, 실제 함수를 부르는 연결 코드"],["AMonster::StaticClass()","이 설명서를 얻는 함수. 실행 중 어디서든 부를 수 있음"]],"note":"엔진이 켜질 때 생성된 코드가 실행되면서 설명서들이 메모리에 등록돼요. 이제 에디터는 `AMonster`를 몰라도 설명서를 읽어서 '이 클래스에는 Hp라는 정수가 있구나'를 알 수 있어요."}
],"cap":"매크로 → UHT가 설명서 코드를 생성 → 엔진 시작 시 등록 → 모두가 설명서를 읽는다"}
```

실제 헤더는 이렇게 생겼어요.

```text
#include "Monster.generated.h"        // UHT가 만든 파일. 반드시 마지막 include

UCLASS()
class AMonster : public AActor
{
    GENERATED_BODY()                  // UHT가 만든 코드가 이 자리에 끼워진다
public:
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Stats", meta = (ClampMin = "0"))
    int32 Hp = 100;

    UPROPERTY()                       // 에디터에는 안 보여도 GC와 저장은 이 변수를 안다
    TObjectPtr<AActor> Target;

    UFUNCTION(BlueprintCallable)
    void Roar();

    int32 SecretSeed = 777;           // 매크로 없음: 엔진은 이 변수가 있는지 모른다
};
```

## 먼저 예측해 보기
```quiz
{"q":"위 헤더에서 `SecretSeed`에는 매크로가 없다. 이 변수는 (1) 에디터 디테일 패널에 보일까? (2) 레벨을 저장했다 불러오면 값이 유지될까? (3) C++ 코드에서 쓸 수 있을까?","a":"(1) **안 보여요.** 에디터는 설명서에 적힌 속성만 알아요. (2) **유지되지 않아요.** 저장도 설명서의 속성 목록을 돌면서 하기 때문에 이 변수는 건너뛰어요. 불러오면 기본값 777이에요. (3) **쓸 수 있어요.** 평범한 C++ 멤버 변수니까요. 리플렉션에 등록하지 않아도 C++ 코드는 그대로 동작해요. 다만 엔진의 기능들이 이 변수를 못 볼 뿐이에요."}
```

## 코드로 옮기기
리플렉션의 원리를 60줄로 직접 만들어 봐요. 설명서(속성 표)를 손으로 등록하고, **`Monster`라는 타입을 전혀 모르는 함수**가 그 표만 보고 값을 읽고 써요.

```cpp
#include <bits/stdc++.h>
using namespace std;

// 속성 하나에 대한 '설명서': 이름, 타입, 객체 시작점에서 몇 바이트 떨어져 있는지
struct Property { string name; string type; size_t offset; };

struct Monster {
    int hp = 100;
    float speed = 3.5f;
    int secretSeed = 777;            // 등록하지 않은 멤버: 엔진이 존재를 모른다

    static vector<Property>& Properties() {      // 언리얼에서는 UHT가 이 표를 자동으로 만들어 준다
        static vector<Property> p = {
            {"hp", "int", offsetof(Monster, hp)},
            {"speed", "float", offsetof(Monster, speed)},
        };
        return p;
    }
};

// 타입을 전혀 모르는 '범용' 코드: 설명서만 보고 값을 읽고 쓴다 (에디터 디테일 패널, 저장, 복제가 이렇게 동작)
void PrintAll(void* obj, const vector<Property>& props) {
    for (auto& p : props) {
        char* addr = (char*)obj + p.offset;
        if (p.type == "int") cout << p.name << '=' << *(int*)addr << ' ';
        else if (p.type == "float") cout << p.name << '=' << *(float*)addr << ' ';
    }
}
bool SetInt(void* obj, const vector<Property>& props, const string& name, int v) {
    for (auto& p : props) if (p.name == name && p.type == "int") { *(int*)((char*)obj + p.offset) = v; return true; }
    return false;
}

int main() {
    Monster m;
    PrintAll(&m, Monster::Properties());
    cout << "| " << SetInt(&m, Monster::Properties(), "hp", 40) << SetInt(&m, Monster::Properties(), "secretSeed", 1) << " | ";
    PrintAll(&m, Monster::Properties());
    cout << '\n';
}
// 출력: hp=100 speed=3.5 | 10 | hp=40 speed=3.5
```

## 코드 한 줄씩 읽기
1. `struct Property { name, type, offset }` : 속성 하나의 설명서예요. 언리얼의 `FProperty`가 이 역할이에요.
2. `offsetof(Monster, hp)` : "`hp`는 객체 시작에서 몇 바이트 떨어져 있나"예요. 이 숫자가 있으면 타입을 몰라도 `객체 주소 + 오프셋`으로 그 변수를 찾아갈 수 있어요.
3. `Properties()` : 클래스의 속성 표예요. 손으로 적었지만 언리얼에서는 UHT가 헤더를 읽고 이 표를 만드는 코드를 대신 써 줘요. **매크로를 붙이는 일 = 이 표에 한 줄 추가하는 일**이에요.
4. `PrintAll(void* obj, ...)` : 매개변수가 `void*`예요. 이 함수는 `Monster`를 몰라요. 표를 돌면서 주소를 계산하고, 타입 글자를 보고 알맞게 읽어요. 에디터의 디테일 패널이 하는 일이에요.
5. `SetInt(..., "hp", 40)` : **이름(글자)으로** 변수를 찾아 값을 바꿔요. 성공해서 1이에요.
6. `SetInt(..., "secretSeed", 1)` : 표에 없으니 못 찾아요. 0이에요. 변수는 분명히 있지만 설명서에 없으면 범용 코드에게는 없는 것과 같아요.

이 작은 모형에 "에디터 UI", "파일에 쓰기", "네트워크로 보내기"를 붙이면 각각 디테일 패널, 저장, 복제가 돼요. 전부 같은 표를 돌아요.

## 더 깊이: 누가 설명서를 읽나
엔진의 큰 기능 대부분이 리플렉션 위에 서 있어요.

```diagram
{"t":"table","head":["기능","설명서로 하는 일","매크로를 빠뜨리면"],"rows":[["에디터 디테일 패널","속성 목록을 돌며 타입에 맞는 입력칸을 만듦","변수가 패널에 안 보임"],["블루프린트","UFUNCTION은 노드로, UPROPERTY는 Get/Set 노드로 노출","노드가 없어 블루프린트에서 못 씀"],["저장 · 불러오기","속성 목록을 돌며 값을 파일에 쓰고 읽음","저장이 안 돼 불러오면 기본값"],["가비지 컬렉션","UObject를 가리키는 속성을 따라가 '아직 쓰이는 객체'를 찾음","참조를 못 봐서 쓰는 중인 객체를 지워 버림 → 크래시"],["네트워크 복제","Replicated 표시가 있는 속성의 변화를 감지해 전송","클라이언트에 값이 안 감"],["RPC","UFUNCTION(Server/Client)의 이름과 인자를 패킷으로 만듦","원격 호출이 안 됨"],["실행 취소 (Ctrl+Z)","변경 전 속성 값을 기록해 뒀다 복원","되돌려도 그 변수는 안 돌아옴"],["복사 · 붙여넣기, 액터 복제","속성을 하나씩 복사","복제본에서 그 값만 기본값"]],"cap":"엔진 기능은 내 클래스를 모른다. 설명서만 안다"}
```

오른쪽 열이 실전에서 중요해요. 매크로를 빠뜨려도 **컴파일 오류가 나지 않아요.** 기능이 조용히 빠질 뿐이에요.

가장 위험한 건 GC예요. 다른 것들은 "값이 안 보인다" 정도지만, UObject 포인터(Pointer)에 `UPROPERTY()`를 안 붙이면 엔진이 그 참조를 못 보고 가리키던 객체를 삭제해요. 한참 뒤에 그 포인터를 쓰는 순간 크래시(Crash)가 나요. [[ue:UPROPERTY와 GC]]와 [[ue:언리얼 GC]]에서 자세히 다뤄요.

## 더 깊이: 이름으로 만들고 이름으로 부르기
속성만 등록되는 게 아니에요. 클래스 자체와 함수도 이름으로 찾을 수 있어요.

레벨 파일에는 "이 위치에 `Goblin` 클래스의 액터(Actor)가 있다"는 **글자**가 저장돼 있어요. 레벨을 열 때 엔진은 그 글자로 클래스를 찾아 객체를 만들어야 해요. C++에는 `new "Goblin"` 같은 문법이 없어요.

블루프린트도 마찬가지예요. 블루프린트 그래프(Graph)의 노드는 "`Roar`라는 이름의 함수를 불러라"는 데이터예요. 실행할 때 이름으로 함수를 찾아 불러요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Object { virtual ~Object() = default; };

// 클래스 하나에 대한 설명서: 이름, 부모, 만드는 법, 이름으로 부를 수 있는 함수들
struct ClassInfo {
    string name, parent;
    function<unique_ptr<Object>()> create;
    map<string, function<string(Object&)>> functions;
};
map<string, ClassInfo>& Registry() { static map<string, ClassInfo> r; return r; }

// 클래스 이름만으로 '이 클래스가 저 클래스의 자식인가'를 판단 (언리얼의 IsA · Cast가 하는 일)
bool IsA(string cls, const string& target) {
    for (; !cls.empty(); cls = Registry()[cls].parent) if (cls == target) return true;
    return false;
}

struct Actor : Object {};
struct Pawn : Actor {};
struct Goblin : Pawn { string Roar() { return "크아앙"; } };

int main() {
    // 엔진이 시작될 때 등록 (언리얼에서는 UHT가 만든 코드가 자동으로 한다)
    Registry()["Actor"]  = {"Actor", "", [] { return make_unique<Actor>(); }, {}};
    Registry()["Pawn"]   = {"Pawn", "Actor", [] { return make_unique<Pawn>(); }, {}};
    Registry()["Goblin"] = {"Goblin", "Pawn", [] { return make_unique<Goblin>(); },
                            {{"Roar", [](Object& o) { return static_cast<Goblin&>(o).Roar(); }}}};

    // 1) 레벨 파일에는 "Goblin"이라는 글자만 적혀 있다. 글자로 객체를 만든다
    string saved = "Goblin";
    unique_ptr<Object> obj = Registry()[saved].create();

    // 2) 부모 관계를 실행 중에 물어본다
    cout << IsA(saved, "Actor") << IsA("Actor", "Pawn") << " | ";

    // 3) 블루프린트는 함수 이름을 글자로 들고 있다. 글자로 함수를 찾아 부른다
    for (string fn : {"Roar", "Fly"}) {
        auto& fs = Registry()[saved].functions;
        cout << (fs.count(fn) ? fs[fn](*obj) : "(그런 함수 없음)") << ' ';
    }
    cout << '\n';
}
// 출력: 10 | 크아앙 (그런 함수 없음)
```

`"Goblin"`이라는 글자만으로 객체를 만들었고, 고블린이 액터의 자식인지 물었고(1), `"Roar"`라는 글자로 함수를 불렀어요.

언리얼에서 같은 일을 하는 코드예요.

```text
UClass* Cls = FindObject<UClass>(nullptr, TEXT("/Script/MyGame.Goblin"));   // 이름으로 클래스 찾기
AActor* A = GetWorld()->SpawnActor<AActor>(Cls, Location, Rotation);        // 설명서로 객체 만들기

if (A->IsA(APawn::StaticClass())) { /* 부모 관계 확인 */ }

if (UFunction* Fn = A->FindFunction(TEXT("Roar")))                          // 이름으로 함수 찾기
    A->ProcessEvent(Fn, nullptr);                                           // 부르기
```

자주 쓰는 `Cast<APawn>(Actor)`도 리플렉션이에요. C++의 `dynamic_cast`는 [[cpp:RTTI]]라는 언어 기능을 쓰는데, 언리얼은 기본적으로 RTTI를 꺼 두고 자기 설명서의 부모 관계를 따라가서 판단해요. 그래서 `Cast`는 UObject에만 쓸 수 있어요.

블루프린트가 C++ 함수를 부를 때 `ProcessEvent`를 거치는 것이 "블루프린트는 C++보다 느리다"의 이유 중 하나예요. 이름으로 찾고, 인자를 범용 버퍼(Buffer)에 담고, 연결 코드를 거쳐서 실제 함수에 도달해요. 직접 호출보다 단계가 많아요.

## 더 깊이: 기본값과 다른 것만 저장하기
설명서가 있으면 할 수 있는 영리한 일이 하나 더 있어요. 레벨에 포탑 1000개를 놓았다고 해 봐요. 포탑마다 속성이 30개면 값 3만 개를 저장해야 할까요?

언리얼은 클래스마다 **기본값을 담은 객체**를 하나 만들어 둬요. CDO(Class Default Object)예요. 저장할 때는 각 포탑을 CDO와 **속성 하나씩 비교**해서 다른 것만 파일에 써요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Property { string name; size_t offset; };
struct Turret {
    int hp = 200, damage = 15, range = 800;
    static const vector<Property>& Props() {
        static vector<Property> p = {{"hp", offsetof(Turret, hp)}, {"damage", offsetof(Turret, damage)}, {"range", offsetof(Turret, range)}};
        return p;
    }
};
int& Field(Turret& t, const Property& p) { return *(int*)((char*)&t + p.offset); }

// 기본값 객체와 비교해서 달라진 속성만 저장한다
string Save(Turret& obj, Turret& defaults) {
    string out;
    for (auto& p : Turret::Props())
        if (Field(obj, p) != Field(defaults, p)) out += p.name + "=" + to_string(Field(obj, p)) + ";";
    return out.empty() ? "(저장할 것 없음)" : out;
}

int main() {
    Turret defaults;                 // 클래스 기본값 객체 (언리얼의 CDO)
    Turret a, b;
    b.range = 1200;                  // 레벨 디자이너가 포탑 하나의 사거리만 바꿨다
    cout << Save(a, defaults) << ' ' << Save(b, defaults) << " | ";

    defaults.damage = 20;            // 나중에 밸런스 패치로 기본 공격력을 올렸다
    Turret loaded = defaults;        // 불러올 때: 기본값에서 시작해서
    loaded.range = 1200;             //           저장된 차이만 덮어쓴다
    cout << loaded.damage << ' ' << loaded.range << '\n';
}
// 출력: (저장할 것 없음) range=1200; | 20 1200
```

아무것도 안 바꾼 포탑 a는 저장할 게 없어요. 사거리만 바꾼 포탑 b는 `range=1200` 한 줄만 저장돼요.

두 번째 효과가 더 중요해요. 나중에 클래스의 기본 공격력을 15에서 20으로 올리면, 이미 레벨에 놓인 포탑 1000개도 **전부 20이 돼요**. 파일에 공격력이 저장돼 있지 않으니, 불러올 때 새 기본값에서 시작하기 때문이에요. 디자이너가 직접 바꾼 값(사거리 1200)만 유지돼요.

블루프린트 클래스의 기본값을 바꾸면 레벨에 배치된 인스턴스(Instance)에 반영되는 것, 인스턴스에서 바꾼 값 옆에 '기본값으로 되돌리기' 화살표가 뜨는 것이 전부 이 비교에서 나와요. [[ue:CDO]]에서 CDO 자체를 다뤄요.

"속성을 하나씩 비교한다"는 건 설명서가 있어야만 할 수 있는 일이에요. C++만으로는 두 객체의 모든 멤버를 자동으로 비교하는 범용 함수를 쓸 수 없어요.

## 더 깊이: 지정자가 하는 일
`UPROPERTY(...)` 괄호 안에 쓰는 단어들이 지정자(Specifier)예요. 설명서에 적히는 **옵션 플래그(Flag)**이고, 읽는 쪽이 이 플래그를 보고 행동을 정해요.

```diagram
{"t":"table","head":["지정자","누가 읽나","뜻"],"rows":[["EditAnywhere / EditDefaultsOnly","에디터","어디서든 수정 가능 / 클래스 기본값에서만 수정 가능"],["VisibleAnywhere","에디터","보이기만 하고 수정은 불가. 컴포넌트 포인터에 주로 사용"],["BlueprintReadWrite / BlueprintReadOnly","블루프린트","Get · Set 노드 둘 다 / Get 노드만"],["Replicated / ReplicatedUsing","네트워크","서버 값이 바뀌면 클라이언트로 전송 / 받았을 때 함수 호출"],["SaveGame","저장 시스템","세이브 파일에 넣을 속성이라는 표시"],["Transient","저장 시스템","저장하지 않음. 불러오면 0이나 null"],["Config","설정 시스템",".ini 파일에서 값을 읽어 옴"],["meta = (ClampMin, ToolTip …)","에디터","입력 범위 제한, 마우스를 올렸을 때 설명 등. 출시 빌드에서는 제거됨"]],"cap":"지정자는 설명서에 붙는 꼬리표. 기능마다 자기 꼬리표만 찾는다"}
```

지정자가 **아무것도 없는** `UPROPERTY()`도 의미가 있어요. 에디터에도 블루프린트에도 안 보이지만 설명서에는 올라가요. 그러면 GC가 이 참조를 보고, 저장과 복사 대상이 돼요. "UObject 포인터 멤버에는 일단 `UPROPERTY()`"라는 규칙이 여기서 나와요.

`UFUNCTION`의 지정자도 같아요. `BlueprintCallable`은 블루프린트 노드로, `Server` · `Client` · `NetMulticast`는 [[ue:RPC]]로, `Exec`는 콘솔 명령으로 만들어요.

## 더 깊이: 비용과 한계
공짜는 아니에요.

- **빌드 단계가 하나 늘어요.** UHT가 헤더를 읽는 시간이 들고, 리플렉션이 있는 헤더를 고치면 생성 코드도 다시 만들어야 해요. 에디터를 켠 채 코드를 고치는 라이브 코딩도 함수 본문 수정은 잘 되지만, 헤더의 `UPROPERTY`를 추가 · 삭제하는 변경은 에디터를 다시 켜야 안전해요.
- **메모리와 시작 시간.** 클래스 · 속성 · 함수마다 설명서 객체가 메모리에 올라가고, 엔진이 시작할 때 전부 등록해요.
- **이름으로 찾기는 느려요.** `FindFunction`이나 이름으로 속성을 찾는 일은 직접 접근보다 훨씬 느려요. 매 프레임 해야 한다면 한 번 찾아서 `FProperty*`나 `UFunction*`을 저장해 두고 재사용해요.
- **UHT는 C++ 컴파일러가 아니에요.** 헤더를 단순한 규칙으로 읽어요. 그래서 매크로를 다른 매크로 안에 숨기거나 복잡한 전처리 조건 안에 넣으면 못 찾아요. `.generated.h`가 마지막 include여야 하는 것도 이 도구의 규칙이에요.
- **쓸 수 있는 타입이 정해져 있어요.** `UPROPERTY`로는 엔진이 설명서를 만들 줄 아는 타입만 쓸 수 있어요. `std::vector`나 `std::map`은 안 되고 `TArray` · `TMap` · `TSet`을 써야 해요. 템플릿(Template) 클래스는 `UCLASS`가 될 수 없어요.

그래서 **모든 것을 UObject로 만들지는 않아요.** 엔진 기능(에디터 노출, 저장, 복제, GC)이 필요한 것만 리플렉션에 올리고, 내부 계산용 데이터는 평범한 C++ 구조체로 둬요. 수만 개가 필요한 작은 데이터를 UObject로 만들면 설명서 조회와 GC 부담이 커져요. [[ue:UStruct vs UClass]]에서 이 선택을 다뤄요.

참고로 C++ 표준에도 컴파일 시점 리플렉션이 들어오는 중이에요. 언리얼의 시스템은 그보다 훨씬 전에 만들어졌고 에디터 · 블루프린트와 깊이 엮여 있어서, 표준 기능이 생겨도 당분간은 지금 방식이 그대로 쓰여요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["하고 싶은 일","쓰는 것"],"rows":[["에디터에서 값 조절","UPROPERTY(EditAnywhere)"],["블루프린트에서 C++ 함수 호출","UFUNCTION(BlueprintCallable)"],["C++에서 블루프린트가 구현한 함수 호출","UFUNCTION(BlueprintImplementableEvent / BlueprintNativeEvent)"],["클래스를 변수로 넘기기 (어떤 몬스터를 스폰할지)","TSubclassOf<AMonster>. 설명서(UClass)를 값으로 들고 다님"],["클래스의 기본값 읽기","GetDefault<AMonster>()->Hp"],["타입 확인과 변환","IsA, Cast<T>"],["모든 속성을 돌며 처리하는 툴 만들기","TFieldIterator<FProperty>"],["데이터 테이블 · 세이브 게임","USTRUCT + UPROPERTY로 행과 저장 데이터를 정의"]],"cap":"평소에는 매크로만 붙이고, 툴을 만들 때 설명서를 직접 읽는다"}
```

설명서를 직접 도는 코드는 이렇게 생겼어요. 디버그 툴이나 에디터 확장을 만들 때 써요.

```text
for (TFieldIterator<FProperty> It(AMonster::StaticClass()); It; ++It)
{
    UE_LOG(LogTemp, Log, TEXT("%s : %s"), *It->GetName(), *It->GetCPPType());
}
```

## 흔한 오해
!> 오해: "UPROPERTY는 에디터에 변수를 보여 주는 매크로다." → 그건 지정자(`EditAnywhere`)의 역할이에요. `UPROPERTY` 자체는 **설명서에 등록**하는 일이고, 그 결과로 GC · 저장 · 복제 · 복사가 이 변수를 알게 돼요. 에디터 노출은 여러 효과 중 하나예요.

!> 오해: "매크로를 빠뜨리면 컴파일 오류가 난다." → 안 나요. 평범한 C++ 멤버가 될 뿐이에요. 저장이 안 되거나, 복제가 안 되거나, GC가 객체를 지워서 나중에 크래시가 나는 식으로 **실행 중에 조용히** 드러나요.

!> 오해: "리플렉션은 느리니까 피해야 한다." → 느린 것은 이름으로 찾아서 접근하는 경로예요. C++ 코드에서 `Monster->Hp`로 직접 접근하는 것은 매크로가 있든 없든 똑같이 빨라요. 설명서는 필요한 쪽(에디터, 저장, 블루프린트)만 읽어요.

!> 오해: "언리얼의 Cast는 dynamic_cast와 같다." → 하는 일은 비슷하지만 구현이 달라요. `Cast`는 언리얼의 설명서를 보고 판단하므로 UObject에만 쓸 수 있고, 언리얼은 기본적으로 C++의 RTTI를 꺼 둬요.

## 마무리 퀴즈
```quiz
{"q":"[개념] UHT는 언제 실행되고 무엇을 만들어 내나?","a":"**C++ 컴파일 전에** 실행돼서 헤더를 읽고, UCLASS · UPROPERTY · UFUNCTION 매크로가 붙은 것들의 메타데이터(이름, 타입, 오프셋, 지정자)를 등록하는 C++ 코드를 **.generated.h와 .gen.cpp**로 생성해요. 이 코드가 컴파일돼 엔진 시작 시 UClass · FProperty · UFunction 객체로 등록돼요."}
```

```quiz
{"q":"[적용] 무기 클래스에 `AActor* Owner;`를 UPROPERTY 없이 선언했다. 어떤 문제들이 생길 수 있나?","a":"① **GC가 이 참조를 못 봐요.** 다른 곳에서 그 액터를 가리키는 참조가 없으면 수거되고 `Owner`는 댕글링 포인터가 돼요. 대상이 파괴돼도 null로 정리되지 않아요. ② 레벨에 저장되지 않고, 액터를 복제해도 복사되지 않아요. ③ 에디터와 블루프린트에서 보이지 않아요. 최소한 `UPROPERTY()`를 붙이고, 소유 관계가 아니라면 `TWeakObjectPtr`를 고려해요."}
```

```quiz
{"q":"[적용] 블루프린트 클래스의 기본 체력을 100에서 150으로 바꿨더니 레벨에 배치된 몬스터 대부분은 150이 됐는데 몇 마리는 그대로 80이다. 왜일까?","a":"인스턴스는 **CDO(기본값)와 다른 속성만** 저장돼요. 대부분의 몬스터는 체력을 따로 바꾸지 않아 저장된 값이 없으니 새 기본값 150을 받아요. 80인 몬스터들은 레벨 디자이너가 **인스턴스에서 직접 값을 바꿔서** 그 차이가 저장돼 있던 거예요. 디테일 패널에서 '기본값으로 되돌리기'를 누르면 150을 따라가요."}
```

```quiz
{"q":"[면접] 언리얼의 리플렉션 시스템이 무엇이고 왜 필요한가요?","a":"실행 중에 클래스의 타입 정보(멤버 변수, 함수, 부모 클래스)를 조회할 수 있게 하는 시스템이에요. C++에는 이 기능이 없어서, 언리얼은 **UCLASS · UPROPERTY · UFUNCTION 매크로**를 붙이면 **UHT**가 컴파일 전에 헤더를 파싱해 메타데이터 코드를 생성해요. 이 정보를 바탕으로 에디터 디테일 패널, 블루프린트 노출, 직렬화, 가비지 컬렉션의 참조 추적, 네트워크 복제와 RPC가 동작해요."}
```

```quiz
{"q":"[꼬리 질문] UPROPERTY를 붙이지 않은 UObject 포인터는 왜 위험한가요?","a":"언리얼의 GC는 **리플렉션에 등록된 참조만** 따라가며 사용 중인 객체를 표시해요. UPROPERTY가 없는 포인터는 GC에게 보이지 않아서, 그 포인터만 가리키고 있는 객체는 '아무도 안 쓰는 객체'로 판단돼 수거돼요. 포인터는 해제된 메모리를 가리키는 댕글링이 되고, 접근하면 크래시가 나요. 또 객체가 파괴될 때 자동으로 null이 되는 처리도 받지 못해요."}
```

```quiz
{"q":"[꼬리 질문] Cast<T>와 dynamic_cast의 차이는?","a":"`dynamic_cast`는 C++의 RTTI를 사용하고 모든 다형 클래스에 쓸 수 있어요. `Cast<T>`는 **언리얼 리플렉션의 클래스 계층 정보**로 판단하므로 UObject 계열에만 쓸 수 있어요. 언리얼은 기본적으로 RTTI를 비활성화하므로 UObject에는 Cast를 써요. 실패하면 둘 다 nullptr을 돌려줘요."}
```

## 한 줄 정리
리플렉션 = 클래스 · 변수 · 함수의 설명서를 실행 중에 읽을 수 있게 한 것. 매크로를 붙이면 UHT가 설명서 코드를 생성하고, 에디터 · 블루프린트 · 저장 · GC · 복제가 그 설명서를 읽어 일한다. 매크로를 빠뜨리면 그 기능들이 조용히 빠진다.

## 면접에서 30초로 말하기
> 리플렉션은 런타임에 클래스의 타입 정보에 접근할 수 있게 하는 시스템입니다. C++은 이를 지원하지 않기 때문에 언리얼은 UCLASS, UPROPERTY, UFUNCTION 매크로를 선언에 붙이고, Unreal Header Tool이 컴파일 전에 헤더를 파싱해 메타데이터를 등록하는 코드를 생성합니다. 이 메타데이터로 에디터의 디테일 패널, 블루프린트 연동, 직렬화, 가비지 컬렉션(Garbage Collection)의 참조 추적, 네트워크 복제가 동작합니다. 매크로가 없는 멤버는 이런 기능에서 제외되며, 특히 UObject 포인터에 UPROPERTY가 없으면 GC가 참조를 인식하지 못해 댕글링 포인터(Dangling Pointer)가 될 수 있습니다.

## 다음에 볼 강의
- [[ue:언리얼 GC]] — 설명서의 참조를 따라가 쓰레기를 찾는 과정
- [[ue:UPROPERTY와 GC]] — 포인터에 매크로를 붙여야 하는 이유
- [[ue:CDO]] — 클래스마다 하나 있는 기본값 객체
- [[ue:UHT / UBT]] — 빌드 도구 두 가지
- [[ue:UStruct vs UClass]] — 무엇을 UObject로 만들고 무엇을 구조체로 둘지
