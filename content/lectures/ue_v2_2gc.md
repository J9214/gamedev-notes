@@@ ue|언리얼 GC
```meta
{"lv":3,"min":45,"goals":["언리얼이 UObject를 수동 delete나 참조 횟수 대신 가비지 컬렉션으로 관리하는 이유를 설명할 수 있다","루트 집합에서 출발하는 표시-쓸기(Mark-and-Sweep)를 그림으로 따라가고 직접 구현할 수 있다","GC가 '참조'로 인정하는 것과 인정하지 않는 것을 구분하고, 인정받지 못한 포인터가 어떻게 크래시로 이어지는지 말할 수 있다","Destroy와 실제 메모리 해제의 차이, IsValid를 써야 하는 이유를 설명할 수 있다","GC 끊김이 살아 있는 객체 수에 비례하는 이유와 줄이는 방법을 말할 수 있다"],"pre":["[[ue:리플렉션 시스템]] — GC는 리플렉션의 설명서를 읽어서 참조를 찾아요","[[cpp:메모리 누수 vs 댕글링 포인터]] — 해제를 잊는 것과 해제된 곳을 가리키는 것","[[cpp:shared_ptr]] — 참조 횟수로 수명을 관리하는 방식"]}
```

## 이야기로 시작
인벤토리(Inventory) 시스템을 만들었어요. 아이템 정보를 담는 `UItemData` 객체를 `NewObject`로 만들어 멤버 변수에 저장해요.

```text
UItemData* Sword;                       // 헤더

Sword = NewObject<UItemData>(this);     // 게임 시작할 때
```

테스트해 보니 잘 돼요. 아이템 이름도 나오고 공격력도 맞아요. 그런데 QA팀에서 이상한 제보가 와요. "게임을 **1분쯤** 하다가 인벤토리를 열면 크래시(Crash)가 나요. 시작하자마자 열면 괜찮아요."

코드는 그대로인데 시간이 지나면 터져요. 디버거(Debugger)로 보면 `Sword`가 가리키는 곳에 쓰레기 값이 들어 있어요. 아무도 `delete`한 적이 없는데요.

삭제한 범인은 엔진이에요. 정확히는 약 1분마다 도는 가비지(Garbage) 컬렉터(Garbage Collector, GC)예요. 엔진이 보기에 그 객체는 **아무도 쓰지 않는 쓰레기**였어요. 이 강의는 엔진이 왜 그렇게 판단했는지, 어떻게 해야 그런 판단을 안 받는지를 다뤄요.

## 기초 다지기
?> 가비지 컬렉션(Garbage Collection)이 뭐예요?
더 이상 쓰이지 않는 객체를 **프로그램이 알아서 찾아 메모리를 해제**해 주는 기능이에요. 프로그래머가 `delete`를 직접 부르지 않아요.

C++에는 원래 없어요. 자바, C#, 파이썬 같은 언어에 기본으로 있어요. 언리얼은 C++로 만들었지만 `UObject`라는 특별한 클래스 계열에 한해 GC를 직접 구현해 넣었어요.
?>

?> '쓰이지 않는다'는 걸 어떻게 알아요?
프로그램의 마음을 읽을 수는 없으니 기준을 정해요. **"어디선가 가리키고 있으면 쓰이는 것, 아무도 안 가리키면 안 쓰이는 것."**

더 정확히는 "확실히 살아 있는 출발점에서 참조를 따라가서 **닿을 수 있으면** 쓰이는 것"이에요. 닿을 수 없는 객체는 프로그램의 어떤 코드도 그 객체에 접근할 방법이 없으니 지워도 안전해요.
?>

?> UObject가 뭐예요?
언리얼에서 엔진의 관리를 받는 객체의 최상위 부모 클래스예요. 액터(`AActor`), 컴포넌트(Component), 위젯(Widget), 애셋(텍스처, 메시, 블루프린트)이 모두 `UObject`의 자식이에요.

`UObject`가 되면 리플렉션(Reflection), 저장, 에디터 노출, 그리고 GC의 대상이 돼요. 이름이 `U`나 `A`로 시작하는 클래스는 UObject 계열이고, `F`로 시작하는 구조체(`FVector`, `FString`)는 아니에요.
?>

## 핵심 아이디어
*> 언리얼의 GC는 UObject만 관리한다. 주기적으로 '루트 집합'에서 출발해 리플렉션이 알려 주는 참조(UPROPERTY)를 따라가며 닿는 객체에 표시를 하고, 표시되지 않은 객체를 전부 해제한다. 그래서 GC가 볼 수 없는 포인터(UPROPERTY 없는 raw 포인터)만으로 붙잡고 있는 객체는 쓰레기로 판정돼 사라진다.

```diagram
{"t":"steps","frames":[
{"t":"graph","dir":true,"box":true,"n":[["루트",60,110,"게임 인스턴스 (루트)"],["월드",230,110],["플레이어",380,50],["적",380,170],["검",520,50],["유령A",230,230],["유령B",380,250]],"e":[["루트","월드"],["월드","플레이어"],["월드","적"],["플레이어","검"],["유령A","유령B"],["유령B","유령A"]],"hs":["루트"],"note":"객체들과 참조 관계예요. 화살표는 'UPROPERTY로 등록된 포인터'예요. 맨 왼쪽이 **루트**예요. 엔진이 직접 붙잡고 있어서 무조건 살아 있다고 보는 출발점이에요."},
{"t":"graph","dir":true,"box":true,"n":[["루트",60,110,"게임 인스턴스 (루트)"],["월드",230,110],["플레이어",380,50],["적",380,170],["검",520,50],["유령A",230,230],["유령B",380,250]],"e":[["루트","월드"],["월드","플레이어"],["월드","적"],["플레이어","검"],["유령A","유령B"],["유령B","유령A"]],"hs":["루트","월드","플레이어","적","검"],"he":[["루트","월드"],["월드","플레이어"],["월드","적"],["플레이어","검"]],"note":"**표시(Mark)**: 루트에서 화살표를 따라가며 닿는 객체마다 '살아 있음' 표시를 해요. 월드, 플레이어, 적, 검까지 닿았어요."},
{"t":"graph","dir":true,"box":true,"n":[["루트",60,110,"게임 인스턴스 (루트)"],["월드",230,110],["플레이어",380,50],["적",380,170],["검",520,50],["유령A",230,230],["유령B",380,250]],"e":[["루트","월드"],["월드","플레이어"],["월드","적"],["플레이어","검"],["유령A","유령B"],["유령B","유령A"]],"hs":["유령A","유령B"],"note":"유령A와 유령B는 서로를 가리키고 있지만, **루트에서 출발해서는 닿을 수 없어요.** 표시가 안 됐어요. 서로 가리키고 있다는 사실은 소용없어요."},
{"t":"graph","dir":true,"box":true,"n":[["루트",60,110,"게임 인스턴스 (루트)"],["월드",230,110],["플레이어",380,50],["적",380,170],["검",520,50]],"e":[["루트","월드"],["월드","플레이어"],["월드","적"],["플레이어","검"]],"note":"**쓸기(Sweep)**: 표시가 없는 객체를 전부 해제해요. 유령A와 유령B가 사라졌어요. 이 과정이 약 1분마다 반복돼요."}
],"cap":"루트에서 닿으면 산다. 닿지 않으면 서로 붙잡고 있어도 지워진다"}
```

처음 이야기의 `Sword`는 이 그림에서 어디에 있었을까요? 인벤토리 객체가 `Sword`를 가리키고 있었지만 **그 화살표가 그림에 없었어요.** `UPROPERTY`가 없는 포인터는 리플렉션의 설명서에 없어서 GC가 따라갈 수 없어요. GC 눈에 `Sword`는 아무도 가리키지 않는 객체였어요.

## 먼저 예측해 보기
```quiz
{"q":"위 그림에서 '플레이어 → 검' 화살표가 UPROPERTY 없는 raw 포인터였다면 GC가 돈 뒤 무엇이 달라질까? 플레이어 객체의 포인터 값은 어떻게 될까?","a":"GC는 그 화살표를 볼 수 없으니 **검에 표시가 안 되고 해제돼요.** 플레이어 객체 안의 포인터는 아무도 건드리지 않아서 **해제된 메모리의 주소를 그대로** 들고 있어요. 댕글링 포인터예요. 다음에 검을 쓰려는 순간 크래시가 나거나, 더 나쁘면 그 자리에 새로 만들어진 다른 객체를 검이라고 믿고 건드려요."}
```

## 코드로 옮기기
표시-쓸기를 그대로 구현해요. 객체는 참조를 두 종류로 들고 있어요. GC가 볼 수 있는 `refs`(UPROPERTY)와 볼 수 없는 `hidden`(raw 포인터)이에요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Obj {
    string name;
    vector<Obj*> refs;        // UPROPERTY로 등록된 참조: GC가 따라갈 수 있다
    vector<Obj*> hidden;      // UPROPERTY 없는 raw 포인터: GC에게 안 보인다
    bool marked = false;
};

struct Heap {
    vector<unique_ptr<Obj>> all;       // 엔진은 모든 UObject의 목록을 갖고 있다
    vector<Obj*> roots;                // 루트 집합: 여기서부터 닿는 것만 살아남는다

    Obj* New(const string& n) { all.push_back(make_unique<Obj>()); all.back()->name = n; return all.back().get(); }

    vector<string> Collect() {
        for (auto& o : all) o->marked = false;
        // 1) 표시(Mark): 루트에서 출발해 등록된 참조를 따라가며 닿는 객체에 표시
        vector<Obj*> stack = roots;
        while (!stack.empty()) {
            Obj* o = stack.back(); stack.pop_back();
            if (o->marked) continue;
            o->marked = true;
            for (Obj* r : o->refs) stack.push_back(r);
        }
        // 2) 쓸기(Sweep): 표시가 없는 객체를 전부 해제
        vector<string> freed;
        for (auto& o : all) if (!o->marked) freed.push_back(o->name);
        all.erase(remove_if(all.begin(), all.end(), [](auto& o) { return !o->marked; }), all.end());
        return freed;
    }
};

int main() {
    Heap heap;
    Obj* world = heap.New("월드"); heap.roots.push_back(world);
    Obj* player = heap.New("플레이어"), *sword = heap.New("검"), *pet = heap.New("펫");
    Obj* a = heap.New("유령A"), *b = heap.New("유령B");

    world->refs.push_back(player);
    player->refs.push_back(sword);       // UPROPERTY() 붙인 참조
    player->hidden.push_back(pet);       // UPROPERTY 없는 포인터
    a->refs.push_back(b); b->refs.push_back(a);   // 서로만 가리키는 순환 참조. 루트에서는 닿지 않는다

    for (auto& n : heap.Collect()) cout << n << ' ';
    cout << "| 남은 객체 " << heap.all.size() << '\n';
}
// 출력: 펫 유령A 유령B | 남은 객체 3
```

## 코드 한 줄씩 읽기
1. `vector<unique_ptr<Obj>> all` : 엔진은 만들어진 모든 UObject를 하나의 큰 배열에 등록해 둬요. 쓸기 단계에서 "표시 안 된 것"을 찾으려면 전체 목록이 필요하기 때문이에요.
2. `vector<Obj*> stack = roots` : 표시는 루트에서 시작해요. 그래프(Graph) 탐색이에요. [[algo:DFS]]와 같은 방식이에요.
3. `if (o->marked) continue` : 이미 표시한 객체는 다시 안 들어가요. 이 한 줄 덕분에 서로 가리키는 순환 참조가 있어도 무한 루프에 빠지지 않아요.
4. `for (Obj* r : o->refs)` : **`refs`만** 따라가요. `hidden`은 쳐다보지 않아요. GC가 리플렉션에 등록된 참조만 볼 수 있다는 게 이 한 줄이에요.
5. `remove_if(... !o->marked ...)` : 표시가 없는 객체를 해제해요.
6. 출력 `펫 유령A 유령B` : 펫은 플레이어가 가리키고 있었지만 숨은 포인터라 수거됐어요. 유령 둘은 서로 가리켰지만 루트에서 닿지 않아 수거됐어요.

수거 뒤에도 `player->hidden[0]`에는 펫의 옛 주소가 남아 있어요. 처음 이야기의 `Sword`가 바로 이 상태예요.

고치는 법은 한 줄이에요.

```text
UPROPERTY()
TObjectPtr<UItemData> Sword;      // 이제 GC가 이 참조를 본다
```

## 더 깊이: 왜 참조 횟수가 아닌가
C++에는 이미 [[cpp:shared_ptr]]가 있어요. 가리키는 포인터의 수를 세다가 0이 되면 바로 해제해요. 언리얼은 왜 이걸 쓰지 않고 GC를 만들었을까요?

위 코드의 유령A와 유령B가 답이에요. 둘은 서로를 가리켜요. 참조 횟수 방식에서는 둘 다 횟수가 1이라 **영원히 0이 되지 않아요.** 아무도 쓰지 않는데 해제되지 않는 메모리 누수예요.

게임 객체는 서로 가리키는 일이 아주 흔해요. 액터는 컴포넌트를 가리키고 컴포넌트는 주인 액터를 가리켜요. 캐릭터는 무기를, 무기는 주인을 가리켜요. 블루프린트(Blueprint)에서는 기획자가 아무 객체나 변수에 연결해요.

```diagram
{"t":"table","head":["","수동 delete","참조 횟수 (shared_ptr)","표시-쓸기 GC (언리얼 UObject)"],"rows":[["해제 시점","프로그래머가 정함","마지막 참조가 사라지는 즉시","다음 GC가 돌 때 (지연됨)"],["순환 참조","상관없음","해제되지 않음. weak_ptr로 직접 끊어야 함","문제없음. 루트에서 닿지 않으면 수거"],["평소 비용","없음","포인터를 복사 · 대입할 때마다 횟수 갱신","없음"],["몰아서 드는 비용","없음","없음 (큰 객체 트리 해제 시 제외)","GC가 돌 때 살아 있는 객체를 전부 훑음 → 끊김"],["실수했을 때","이중 해제, 댕글링, 누수","순환으로 인한 누수","등록 안 한 포인터가 댕글링"]],"cap":"GC는 평소에 공짜인 대신 가끔 한꺼번에 계산한다"}
```

표시-쓸기는 순환 참조를 전혀 신경 쓰지 않아도 돼요. "루트에서 닿는가"만 보니까요. 기획자가 블루프린트에서 객체를 어떻게 엮든 메모리가 새지 않아요.

대가는 두 가지예요. 객체가 **즉시** 해제되지 않는다는 것, 그리고 GC가 도는 순간 **끊김**이 생길 수 있다는 것이에요. 둘 다 뒤에서 다뤄요.

UObject가 아닌 평범한 C++ 객체는 GC 대상이 아니에요. 그런 객체는 언리얼에서도 `TUniquePtr`, `TSharedPtr`로 관리해요.

## 더 깊이: 무엇이 참조로 인정되나
GC가 따라가는 화살표와 못 보는 화살표를 정확히 구분해야 해요.

```diagram
{"t":"table","head":["들고 있는 방식","GC가 보나","대상이 살아남나"],"rows":[["UPROPERTY() TObjectPtr<T> 또는 T*","본다","살아남는다"],["UPROPERTY() TArray<TObjectPtr<T>> · TMap · TSet","본다 (컨테이너 안까지)","살아남는다"],["UPROPERTY가 붙은 USTRUCT 안의 UPROPERTY 포인터","본다 (구조체 안까지 따라감)","살아남는다"],["매크로 없는 T* 멤버","못 본다","수거될 수 있음 → 댕글링"],["매크로 없는 TArray<T*>, std::vector<T*>","못 본다","수거될 수 있음 → 댕글링"],["람다가 캡처한 T*","못 본다","수거될 수 있음 → 댕글링"],["TWeakObjectPtr<T>","일부러 안 따라감","수거됨. 대신 수거된 걸 알 수 있음"],["TSoftObjectPtr<T>","안 따라감 (경로만 저장)","수거됨"],["TStrongObjectPtr<T>","본다 (루트처럼 동작)","살아남는다"],["함수 안의 지역 변수 T*","못 본다","같은 프레임 안에서는 안전 (GC는 프레임 사이에 돈다)"]],"cap":"리플렉션의 설명서에 있는 포인터만 화살표다"}
```

세 번째 줄을 조심해야 해요. 구조체 안에 UObject 포인터가 있으면 **구조체의 그 멤버에도** `UPROPERTY()`가 있어야 하고, 그 구조체를 들고 있는 멤버에도 `UPROPERTY()`가 있어야 해요. 사슬이 한 군데라도 끊기면 GC는 거기서 멈춰요.

람다(Lambda) 캡처(Capture)는 실전에서 자주 터져요. 타이머나 비동기 작업에 넘긴 람다가 `this`나 다른 액터를 포인터로 캡처하면, 람다가 실행될 때 그 객체가 이미 사라졌을 수 있어요. 약한 참조로 캡처해서 실행 시점에 유효한지 확인해요.

```text
TWeakObjectPtr<AEnemy> WeakEnemy = Enemy;
GetWorldTimerManager().SetTimer(Handle, [WeakEnemy]()
{
    if (AEnemy* E = WeakEnemy.Get()) { E->Explode(); }   // 살아 있을 때만
}, 3.0f, false);
```

UObject가 아닌 클래스가 UObject를 붙잡아야 할 때는 방법이 두 가지예요. 포인터 하나라면 `TStrongObjectPtr`, 여러 개라면 `FGCObject`를 상속해서 "내가 가리키는 것들은 이거야"라고 GC에 직접 알려 주는 함수(`AddReferencedObjects`)를 구현해요.

## 더 깊이: Destroy는 해제가 아니다
액터에 `Destroy()`를 부르면 그 순간 메모리가 해제될까요? 아니에요.

```diagram
{"t":"table","head":["시점","일어나는 일","포인터로 접근하면"],"rows":[["Destroy() 호출","EndPlay 호출, 월드의 액터 목록에서 빠짐, 컴포넌트 등록 해제. 객체에 '쓰레기' 표시가 붙음","메모리는 그대로. 값은 읽히지만 죽은 객체"],["다음 GC까지 (최대 약 1분)","아무 일도 없음. 객체는 메모리에 남아 있음","IsValid()가 false. nullptr 검사는 통과해 버림"],["GC 실행","쓰레기 표시된 객체를 가리키는 UPROPERTY 포인터를 null로 바꿈. 객체 소멸 처리 후 메모리 해제","UPROPERTY 포인터는 nullptr. raw 포인터는 댕글링"]],"cap":"Destroy = '죽었다'는 표시. 실제 해제는 GC의 몫"}
```

가운데 줄이 함정이에요. `Destroy()`된 액터를 가리키는 포인터는 다음 GC 전까지 **null이 아니에요.** 그래서 이런 코드는 틀려요.

```text
if (Target != nullptr)          // 죽었지만 아직 수거 안 된 액터도 통과한다
    Target->TakeDamage(...);

if (IsValid(Target))            // null이 아니고 쓰레기 표시도 없을 때만 참
    Target->TakeDamage(...);
```

모형으로 확인해 봐요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Actor { string name; bool garbage = false; };       // Destroy()하면 garbage 표시만 붙는다

int main() {
    Actor* enemy = new Actor{"적"};

    Actor* registeredRef = enemy;       // UPROPERTY() TObjectPtr<AActor> Target;
    Actor* rawRef = enemy;              // AActor* Target;  (매크로 없음)
    vector<Actor**> knownRefs = {&registeredRef};   // 리플렉션 덕분에 GC는 이 참조의 '위치'를 안다

    enemy->garbage = true;              // enemy->Destroy(): 월드에서 빠지고 '쓰레기' 표시. 메모리는 아직 있다

    // 다음 GC 전: 포인터는 아직 주소를 들고 있다 → nullptr 검사는 통과, IsValid는 실패
    auto IsValid = [](Actor* a) { return a != nullptr && !a->garbage; };
    cout << (registeredRef != nullptr) << IsValid(registeredRef) << ' ';

    // GC 실행: 쓰레기 표시된 객체를 가리키는 '알려진' 참조를 null로 바꾸고 메모리를 해제
    for (Actor** ref : knownRefs) if (*ref && (*ref)->garbage) *ref = nullptr;
    uintptr_t rawValue = (uintptr_t)rawRef, freedAddr = (uintptr_t)enemy;   // rawRef는 아무도 고쳐 주지 않았다
    delete enemy;

    cout << (registeredRef == nullptr) << ' ' << (rawValue == freedAddr ? "해제된 주소를 그대로 가리킴" : "?") << '\n';
}
// 출력: 10 1 해제된 주소를 그대로 가리킴
```

- `10` : Destroy 직후에는 포인터가 null이 아니지만(1) `IsValid`는 거짓(0)이에요.
- `1` : GC가 돈 뒤 등록된 포인터는 null로 바뀌었어요. GC가 그 포인터의 **위치**를 알기 때문에 가능한 일이에요.
- 등록 안 된 포인터는 해제된 주소를 그대로 들고 있어요.

`UPROPERTY`의 두 번째 이득이 여기 있어요. 객체를 살려 두는 것뿐 아니라, **죽은 객체를 가리키는 포인터를 null로 정리**해 줘요. (이 자동 정리는 프로젝트 설정으로 끌 수도 있어요. 끄면 쓰레기 표시된 객체도 참조가 남아 있는 동안은 수거되지 않아요.)

"소유하지는 않고 가리키기만 하는" 관계에는 `TWeakObjectPtr`가 맞아요. 대상을 살려 두지 않으면서, 대상이 Destroy되면 곧바로 `IsValid()`가 거짓이 돼요. 내부적으로 인덱스(Index)와 일련번호를 비교하는 [[game:세대 핸들 (generation handle)]] 구조예요. [[ue:TObjectPtr / TWeakObjectPtr]]에서 다뤄요.

## 더 깊이: 언제 도나, 왜 끊기나
GC는 매 프레임 돌지 않아요.

- 기본 설정으로 **약 60초마다** 한 번 돌아요. 처음 이야기의 "1분쯤 뒤 크래시"가 이 주기예요.
- 레벨을 이동할 때 돌아요. 이전 레벨의 객체가 대량으로 쓰레기가 되기 때문이에요.
- 코드에서 직접 요청할 수 있어요(`GEngine->ForceGarbageCollection()`). 로딩 화면처럼 끊겨도 티가 안 나는 순간에 미리 돌려 두는 용도예요.

GC가 도는 프레임은 평소보다 오래 걸려요. 여기서 중요한 사실은 **비용이 쓰레기의 양이 아니라 살아 있는 객체의 양에 비례한다**는 거예요. 표시 단계는 살아 있는 객체를 전부 방문해야 끝나요. 쓰레기가 하나도 없어도요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Obj { vector<int> refs; int clusterRoot = -1; };     // clusterRoot: 내가 속한 묶음의 대표 (-1이면 묶음 없음)

// 표시 단계가 방문하는 객체 수를 센다
int Mark(const vector<Obj>& objs, bool useClusters) {
    vector<char> seen(objs.size(), 0);
    vector<int> st = {0};                                   // 0번이 루트(월드)
    int visits = 0;
    while (!st.empty()) {
        int i = st.back(); st.pop_back();
        if (seen[i]) continue;
        if (useClusters && objs[i].clusterRoot >= 0) continue;   // 묶음의 구성원은 대표가 살아 있으면 같이 산 것으로 친다
        seen[i] = 1; ++visits;
        for (int r : objs[i].refs) st.push_back(r);
    }
    return visits;
}

// 월드가 액터 N개를 가리키고, 액터마다 컴포넌트 5개가 딸려 있다
vector<Obj> Build(int actors) {
    vector<Obj> objs(1);
    for (int a = 0; a < actors; ++a) {
        int actor = objs.size(); objs.push_back({}); objs[0].refs.push_back(actor);
        for (int c = 0; c < 5; ++c) { int comp = objs.size(); objs.push_back({{}, actor}); objs[actor].refs.push_back(comp); }
    }
    return objs;
}

int main() {
    cout << Mark(Build(100), false) << ' ' << Mark(Build(20000), false) << ' ' << Mark(Build(20000), true) << '\n';
}
// 출력: 601 120001 20001
```

액터 100개(컴포넌트 포함 601개)일 때와 2만 개(12만 1개)일 때 표시 단계의 일이 200배 차이 나요. 죽은 객체는 하나도 없는데요.

세 번째 숫자가 **클러스터**(Cluster)예요. "이 액터와 그 컴포넌트들은 어차피 함께 살고 함께 죽는다"고 묶어 두면, GC는 대표 하나만 확인하고 나머지는 건너뛰어요. 방문 수가 6분의 1로 줄었어요. 언리얼은 애셋(머티리얼과 그 텍스처들 등)을 자동으로 클러스터로 묶고, 액터도 설정하면 묶을 수 있어요.

엔진이 끊김을 줄이기 위해 하는 일들이에요.

```diagram
{"t":"table","head":["기법","하는 일"],"rows":[["GC 제외 풀","엔진 시작 때 만들어져 끝까지 사는 객체(엔진 클래스, 기본 애셋)를 따로 모아 아예 훑지 않음"],["클러스터","함께 살고 죽는 객체 묶음을 한 덩어리로 취급"],["병렬 표시","표시 단계를 여러 스레드가 나눠서 수행"],["점진적 파괴","쓸기 단계의 소멸 처리를 한 프레임에 다 하지 않고 여러 프레임에 나눠서"],["점진적 표시 (최근 버전)","표시 단계도 여러 프레임에 나눠 수행하는 옵션"]],"cap":"한 번에 하던 일을 줄이거나, 나누거나, 여러 코어에 맡긴다"}
```

게임 코드 쪽에서 할 수 있는 일은 결국 **UObject의 수를 줄이는 것**이에요.

- 값만 담는 데이터는 UObject가 아니라 구조체(`USTRUCT`)로 만들어요. 인벤토리 아이템 1000개를 각각 UObject로 만들면 GC가 매번 1000개를 더 훑어요. 구조체 배열이면 0개예요. [[ue:UStruct vs UClass]]의 판단 기준이에요.
- 자주 만들고 버리는 액터는 [[game:오브젝트 풀링]]으로 재사용해요. 쓰레기가 안 생기고 스폰(Spawn) 비용도 사라져요.
- 로딩 화면이나 페이드 아웃 중에 GC를 직접 돌려서 전투 중에 주기가 걸리지 않게 해요.

GC 관련 버그를 잡을 때 쓰는 콘솔 명령이 있어요. `gc.CollectGarbageEveryFrame 1`은 GC를 **매 프레임** 돌려요. "1분 뒤 가끔 크래시"가 "즉시 항상 크래시"로 바뀌어서 원인을 바로 찾을 수 있어요.

## 더 깊이: 유니티와 무엇이 다른가
둘 다 GC가 있지만 대상이 달라요. 최적화할 때 신경 쓰는 지점도 달라져요.

```diagram
{"t":"table","head":["","언리얼","유니티 (C#)"],"rows":[["GC 대상","UObject 계열만","C#의 모든 참조 타입 (class 인스턴스, 문자열, 배열, 람다 등)"],["쓰레기가 생기는 일","UObject를 만들고 버릴 때","new, 문자열 연결, 박싱, LINQ, 클로저 등 일상적인 코드"],["매 프레임 신경 쓸 것","UObject 생성 · 파괴 빈도","Update 안에서의 모든 임시 할당"],["GC가 못 보는 포인터","있음 (raw 포인터). 댕글링 위험","없음. 모든 참조를 추적"],["네이티브 객체 파괴","Destroy 후 IsValid로 확인","Destroy 후 == null 로 확인 (연산자 재정의)"]],"cap":"언리얼은 '등록 안 한 포인터'를, 유니티는 '매 프레임 임시 할당'을 조심한다"}
```

C#은 언어 전체가 GC 위에 있어서 참조를 놓치는 일이 없어요. 대신 평범한 코드가 쓰레기를 만들어요. 언리얼은 `FVector`나 `TArray` 같은 값 타입이 GC와 무관해서 평범한 코드는 쓰레기를 안 만들지만, 포인터 등록을 프로그래머가 챙겨야 해요. [[ue:UE GC vs Unity GC]]에 비교가 더 있어요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["상황","쓰는 것"],"rows":[["내가 소유하는 UObject 멤버 (컴포넌트, 생성한 객체)","UPROPERTY() TObjectPtr<T>"],["가리키기만 하는 대상 (표적, 마지막으로 때린 적)","TWeakObjectPtr<T> 또는 UPROPERTY() + IsValid 검사"],["아직 로드 안 됐을 수도 있는 애셋","TSoftObjectPtr<T> (경로만 저장, 필요할 때 로드)"],["UObject가 아닌 클래스에서 UObject 붙잡기","TStrongObjectPtr<T> 또는 FGCObject"],["UObject가 아닌 내 C++ 객체","TUniquePtr · TSharedPtr (GC와 무관)"],["람다 · 타이머 · 비동기 콜백 안에서","약한 참조로 캡처하고 실행 시점에 확인"],["레벨 전환 · 로딩 화면","ForceGarbageCollection으로 미리 수거"]],"cap":"소유하면 UPROPERTY, 가리키기만 하면 약한 참조"}
```

`TObjectPtr`는 UE5에서 `UPROPERTY` 멤버에 쓰도록 권장하는 포인터 타입이에요. 출시 빌드에서는 raw 포인터와 똑같이 동작하고, 에디터에서는 접근 추적 같은 부가 기능을 줘요. 함수의 매개변수나 지역 변수는 그냥 `T*`를 써요.

## 흔한 오해
!> 오해: "UPROPERTY는 에디터에 노출할 때만 붙인다." → UObject 포인터 멤버에는 **노출 여부와 무관하게** 붙여야 해요. 지정자 없는 `UPROPERTY()`만으로 GC가 참조를 인식하고, 대상이 파괴되면 null로 정리해 줘요.

!> 오해: "Destroy()를 부르면 바로 메모리가 해제된다." → 쓰레기 표시만 붙고 메모리는 다음 GC까지 남아 있어요. 그사이 포인터는 null이 아니라서 `!= nullptr` 검사를 통과해요. `IsValid()`를 써야 해요.

!> 오해: "GC가 있으니 메모리 누수는 없다." → 루트에서 닿는 한 영원히 살아요. 매니저의 `TArray`에 넣어 두고 빼지 않은 객체, 해제하지 않은 델리게이트(Delegate) 바인딩(Binding)이 붙잡고 있는 객체는 GC가 못 지워요. "더는 안 쓰지만 참조가 남아 있는" 논리적 누수예요.

!> 오해: "쓰레기가 적으면 GC는 빠르다." → 표시 단계는 **살아 있는 객체**를 전부 방문해요. 쓰레기가 0개여도 UObject가 50만 개면 그만큼 훑어요. GC 시간을 줄이려면 UObject 총수를 줄여야 해요.

!> 오해: "new로 만든 일반 C++ 객체도 GC가 치워 준다." → UObject 계열만이에요. `new`로 만든 것은 `delete`하거나 스마트 포인터(Smart Pointer)에 맡겨야 해요. 반대로 UObject는 `new`가 아니라 `NewObject` · `SpawnActor`로 만들어야 GC의 목록에 등록돼요.

## 마무리 퀴즈
```quiz
{"q":"[개념] 표시-쓸기 방식이 순환 참조를 문제없이 수거할 수 있는 이유는?","a":"객체가 '누군가에게 가리켜지고 있는가'가 아니라 **'루트에서 출발해 닿을 수 있는가'**로 판단하기 때문이에요. 서로만 가리키는 객체들은 루트에서 닿지 않으니 표시가 안 되고 함께 수거돼요. 참조 횟수 방식은 서로의 횟수를 1로 유지해서 해제되지 않아요."}
```

```quiz
{"q":"[적용] 게임 시작 후 1~2분쯤 지나면 특정 기능에서 간헐적으로 크래시가 난다. GC 관점에서 무엇을 의심하고 어떻게 확인하나?","a":"**UPROPERTY 없이 저장한 UObject 포인터**를 의심해요. 다른 참조가 없으면 약 60초 주기의 GC에 수거돼 댕글링이 돼요. 콘솔에서 `gc.CollectGarbageEveryFrame 1`로 매 프레임 GC를 돌리면 즉시 재현돼서 원인 포인터를 찾기 쉬워요. 해당 멤버에 `UPROPERTY()`를 붙이거나 약한 참조로 바꿔요."}
```

```quiz
{"q":"[적용] 적을 Destroy()한 직후, 그 적을 Target으로 들고 있던 포탑이 `if (Target)` 검사를 통과해 계속 공격한다. 왜 그렇고 어떻게 고치나?","a":"Destroy는 쓰레기 표시만 붙이고 **포인터는 다음 GC 전까지 null이 되지 않기** 때문이에요. `if (IsValid(Target))`으로 바꿔서 null 여부와 쓰레기 표시를 함께 확인해요. 포탑은 표적을 소유하지 않으니 `TWeakObjectPtr`로 들고 있는 것도 좋은 선택이에요."}
```

```quiz
{"q":"[면접] 언리얼의 가비지 컬렉션은 어떻게 동작하나요?","a":"UObject 계열 객체를 대상으로 하는 **Mark-and-Sweep** 방식이에요. 주기적으로 루트 집합에서 출발해 리플렉션에 등록된 강한 참조(UPROPERTY 멤버 등)를 따라가며 도달 가능한 객체에 표시하고, 표시되지 않은 객체를 해제해요. UPROPERTY가 없는 raw 포인터는 GC가 인식하지 못해서 가리키는 객체가 수거될 수 있어요. 일반 C++ 객체는 대상이 아니라 스마트 포인터로 관리해요."}
```

```quiz
{"q":"[꼬리 질문] shared_ptr 같은 참조 횟수 방식과 비교해 장단점은?","a":"GC는 **순환 참조를 자동으로 처리**하고 포인터 대입 때 횟수를 갱신하는 비용이 없어요. 대신 해제가 즉시 일어나지 않고, GC가 도는 순간 살아 있는 객체를 훑느라 **끊김**이 생길 수 있어요. 참조 횟수는 해제 시점이 예측 가능하고 끊김이 없지만 순환 참조에서 누수가 생겨 weak_ptr로 직접 끊어야 해요."}
```

```quiz
{"q":"[꼬리 질문] GC로 인한 프레임 끊김을 줄이려면 어떻게 하나요?","a":"표시 단계의 비용은 살아 있는 UObject 수에 비례하므로 **UObject 총수를 줄이는 것**이 핵심이에요. 단순 데이터는 USTRUCT로 만들고, 자주 생성 · 파괴하는 액터는 풀링해요. 엔진 기능으로는 클러스터링, 병렬 표시, 점진적 파괴를 활용하고, 로딩 화면이나 레벨 전환처럼 티가 나지 않는 시점에 GC를 직접 호출해 전투 중에 주기가 걸리지 않게 해요."}
```

```quiz
{"q":"[꼬리 질문] IsValid()와 nullptr 검사의 차이는?","a":"nullptr 검사는 포인터가 비어 있는지만 봐요. `IsValid()`는 **null이 아니면서 쓰레기 표시(Destroy됨)도 없는지**를 확인해요. Destroy된 객체는 다음 GC까지 메모리에 남아 있어 포인터가 null이 아니므로, 파괴됐을 수 있는 객체는 IsValid로 검사해야 해요."}
```

## 한 줄 정리
언리얼 GC = UObject 전용 표시-쓸기. 루트에서 UPROPERTY 참조를 따라 닿는 객체만 살린다. 등록 안 한 포인터는 댕글링이 되고, Destroy는 표시일 뿐 해제는 GC가 하며, 비용은 살아 있는 객체 수에 비례한다.

## 면접에서 30초로 말하기
> 언리얼의 가비지 컬렉션은 UObject 계열만 대상으로 하는 Mark-and-Sweep 방식입니다. 주기적으로 루트 집합에서 시작해 리플렉션에 등록된 참조, 즉 UPROPERTY가 붙은 포인터를 따라가며 도달 가능한 객체를 표시하고 나머지를 해제합니다. 그래서 UPROPERTY가 없는 UObject 포인터는 GC가 인식하지 못해 댕글링이 될 수 있습니다. Destroy는 객체에 가비지 표시만 하고 실제 해제는 다음 GC에서 일어나므로 IsValid로 유효성을 확인해야 합니다. 비용은 살아 있는 객체 수에 비례하므로 단순 데이터는 구조체로 두고 풀링(Pooling)으로 UObject 수와 생성 빈도를 줄입니다.

## 다음에 볼 강의
- [[ue:UPROPERTY와 GC]] — 포인터 등록 규칙 정리
- [[ue:TObjectPtr / TWeakObjectPtr]] — 강한 참조와 약한 참조
- [[ue:UObject 삭제]] — Destroy · ConditionalBeginDestroy · MarkAsGarbage
- [[ue:UE GC vs Unity GC]] — 두 엔진의 GC 비교
- [[game:오브젝트 풀링]] — 쓰레기를 안 만드는 방법
