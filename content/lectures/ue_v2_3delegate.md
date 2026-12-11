@@@ ue|델리게이트
```meta
{"lv":2,"min":45,"goals":["델리게이트가 없을 때 생기는 문제(서로를 직접 아는 코드)와 델리게이트가 그것을 어떻게 끊는지 설명할 수 있다","싱글 · 멀티캐스트 · 다이나믹 델리게이트의 차이와 고르는 기준을 말할 수 있다","멀티캐스트 델리게이트를 직접 구현하고 등록표(핸들)로 해제할 수 있다","듣는 쪽이 먼저 파괴됐을 때의 문제와, 바인딩 방식(AddUObject · AddRaw · AddLambda · AddWeakLambda)에 따른 안전성을 구분할 수 있다","이중 바인딩 · 순회 중 해제 · 리스폰 후 끊긴 바인딩 같은 실전 버그를 진단할 수 있다"],"pre":["[[cpp:함수 포인터 / std::function]] — 함수를 값처럼 담아 두기","[[cpp:람다]] — 이름 없는 함수와 캡처","[[game:옵저버 패턴 / 이벤트 큐]] — 델리게이트가 구현하는 패턴"]}
```

## 이야기로 시작
캐릭터가 피해를 받으면 체력바를 갱신해야 해요. 가장 쉬운 방법은 캐릭터 코드에서 직접 부르는 거예요.

```text
void AMyCharacter::TakeDamage(int Damage)
{
    Hp -= Damage;
    HpBarWidget->SetPercent(Hp / MaxHp);        // UI를 직접 부른다
}
```

일주일 뒤 요청이 늘어요. 체력이 30% 아래면 경고음, 죽으면 퀘스트 실패, 피해 숫자 띄우기, 업적 기록, 카메라 흔들기.

```text
    HpBarWidget->SetPercent(...);
    if (Hp < 30) AudioManager->PlayWarning();
    if (Hp <= 0) QuestManager->OnPlayerDied();
    DamageTextSpawner->Spawn(Damage);
    AchievementSystem->RecordDamage(Damage);
    CameraManager->Shake();
```

캐릭터 클래스가 UI, 사운드, 퀘스트, 업적, 카메라를 **전부 알아야** 해요. 헤더(Header)에 include가 여섯 개 늘었고, UI가 없는 전용 서버에서는 `HpBarWidget`이 null이라 크래시(Crash)가 나요. 새 기능을 붙일 때마다 캐릭터 코드를 고쳐야 하고요.

캐릭터가 하고 싶은 말은 사실 하나예요. **"내 체력이 바뀌었어."** 그걸 듣고 뭘 할지는 각자의 일이에요. 델리게이트(Delegate)는 이 한마디를 방송하는 장치예요.

## 기초 다지기
?> 콜백(Callback)이 뭐예요?
"나중에 이 일이 생기면 **이 함수를 불러 줘**" 하고 함수를 맡겨 두는 거예요. 음식점에 전화번호를 남겨 두면 자리가 났을 때 전화가 오는 것과 같아요.

부르는 쪽은 그 함수가 무슨 일을 하는지 몰라도 돼요. 약속한 시점에 부르기만 하면 돼요.
?>

?> 델리게이트는 콜백과 뭐가 달라요?
델리게이트는 콜백을 **담아 두는 그릇**이에요. Delegate는 '대리인'이라는 뜻이에요. 함수를 대신 들고 있다가 불러 주는 대리인이에요.

C++의 `std::function`과 비슷한데, 언리얼의 델리게이트는 "객체 + 멤버 함수" 묶기, 여러 함수 한꺼번에 부르기, 블루프린트(Blueprint) 연결, 객체가 사라졌을 때의 안전장치를 더 갖추고 있어요.
?>

?> 바인딩(Binding)은요?
델리게이트에 함수를 **연결하는 것**이에요. Bind는 '묶다'라는 뜻이에요. "체력이 바뀌면 → 체력바의 `Refresh` 함수" 같은 연결을 만드는 거예요.

연결을 끊는 건 언바인딩이에요.
?>

## 핵심 아이디어
*> 델리게이트는 '불러 줄 함수들의 목록'이다. 일이 생기는 쪽(보내는 쪽)은 델리게이트를 하나 열어 두고 때가 되면 방송한다. 관심 있는 쪽(듣는 쪽)이 찾아와서 자기 함수를 등록한다. 보내는 쪽은 누가 듣는지 모르고, 듣는 쪽이 늘거나 줄어도 보내는 쪽 코드는 바뀌지 않는다.

의존의 방향이 뒤집혀요. 처음 코드는 캐릭터가 UI를 알았어요. 델리게이트를 쓰면 **UI가 캐릭터를 알고**, 캐릭터는 아무도 몰라요.

```diagram
{"t":"steps","frames":[
{"t":"seq","a":["캐릭터","OnHpChanged (델리게이트)","체력바","퀘스트"],"m":[[2,1,"등록: 내 Refresh를 불러 줘"],[3,1,"등록: 내 CheckDeath를 불러 줘"]],"note":"게임이 시작될 때 듣는 쪽이 찾아와 등록해요. 캐릭터는 이 과정에 관여하지 않아요. 델리게이트의 목록에 함수 두 개가 들어갔어요."},
{"t":"seq","a":["캐릭터","OnHpChanged (델리게이트)","체력바","퀘스트"],"m":[[0,1,"Broadcast(100 → 40)"],[1,2,"Refresh(100, 40)"],[1,3,"CheckDeath(100, 40)"]],"note":"캐릭터가 피해를 받으면 델리게이트에 **한마디만** 해요. 델리게이트가 목록의 함수를 차례로 불러 줘요."},
{"t":"seq","a":["캐릭터","OnHpChanged (델리게이트)","체력바","퀘스트","경고음 (새로 추가)"],"m":[[4,1,"등록: 내 PlayIfLow를 불러 줘"],[0,1,"Broadcast(40 → 20)"],[1,2,"Refresh(40, 20)"],[1,3,"CheckDeath(40, 20)"],[1,4,"PlayIfLow(40, 20)"]],"note":"나중에 경고음 기능이 추가됐어요. 경고음 쪽에서 등록만 하면 돼요. **캐릭터 코드는 한 글자도 바뀌지 않았어요.**"}
],"cap":"보내는 쪽은 방송만 하고, 듣는 쪽이 알아서 구독한다"}
```

## 먼저 예측해 보기
```quiz
{"q":"체력바 위젯이 캐릭터의 OnHpChanged에 자기 함수를 등록해 뒀다. 플레이어가 UI 창을 닫아서 위젯이 파괴됐는데 등록 해제를 깜빡했다. 그다음 캐릭터가 피해를 받으면 무슨 일이 생길 수 있을까?","a":"델리게이트의 목록에는 여전히 '체력바의 Refresh'가 남아 있어요. Broadcast가 그 함수를 부르면 **이미 파괴된 객체의 함수**가 실행돼요. 어떤 방식으로 등록했느냐에 따라 결과가 갈려요. 객체를 약한 참조로 기억하는 방식(AddUObject)이면 '죽었네' 하고 건너뛰고, 포인터를 그대로 기억하는 방식(AddRaw, this를 캡처한 AddLambda)이면 해제된 메모리를 건드려 크래시가 나요. 뒤에서 자세히 다뤄요."}
```

## 코드로 옮기기
멀티캐스트 델리게이트를 20줄로 만들어 봐요. 함수의 목록, 등록, 해제, 방송이 전부예요.

```cpp
#include <bits/stdc++.h>
using namespace std;

// 멀티캐스트 델리게이트의 뼈대: 함수 여러 개를 담아 두고 한꺼번에 부른다
template <class... Args> struct MulticastDelegate {
    struct Entry { int handle; function<void(Args...)> fn; };
    vector<Entry> list;
    int nextHandle = 1;

    int Add(function<void(Args...)> fn) { list.push_back({nextHandle, move(fn)}); return nextHandle++; }   // 등록표를 돌려준다
    void Remove(int handle) {
        list.erase(remove_if(list.begin(), list.end(), [&](const Entry& e) { return e.handle == handle; }), list.end());
    }
    void Broadcast(Args... args) { for (auto& e : list) e.fn(args...); }
};

struct Character {
    int hp = 100;
    MulticastDelegate<int, int> OnHpChanged;          // (이전 체력, 새 체력)
    void TakeDamage(int d) { int old = hp; hp = max(0, hp - d); OnHpChanged.Broadcast(old, hp); }
};

int main() {
    Character c;
    string log;
    // 캐릭터는 누가 듣고 있는지 모른다. 듣는 쪽이 와서 등록한다
    int ui = c.OnHpChanged.Add([&](int, int now) { log += "체력바:" + to_string(now) + " "; });
    c.OnHpChanged.Add([&](int old, int now) { if (old > 30 && now <= 30) log += "경고음 "; });
    c.OnHpChanged.Add([&](int, int now) { if (now == 0) log += "퀘스트실패 "; });

    c.TakeDamage(60);
    c.TakeDamage(20);
    c.OnHpChanged.Remove(ui);                         // UI 창을 닫았다
    c.TakeDamage(50);
    cout << log << '\n';
}
// 출력: 체력바:40 체력바:20 경고음 퀘스트실패
```

## 코드 한 줄씩 읽기
1. `vector<Entry> list` : 델리게이트의 정체는 함수 목록이에요.
2. `int Add(...)` : 함수를 목록에 넣고 **번호표**를 돌려줘요. 나중에 "이 번호표의 등록을 지워 줘"라고 할 때 써요. 언리얼의 `FDelegateHandle`이 이 번호표예요.
3. `Broadcast(Args... args)` : 목록을 돌며 전부 불러요. 듣는 쪽이 0개여도 아무 일 없이 끝나요.
4. `struct Character` 안에는 UI, 사운드, 퀘스트에 대한 코드가 **하나도 없어요.** `OnHpChanged.Broadcast(old, hp)` 한 줄뿐이에요.
5. `c.OnHpChanged.Add([&](int, int now) {...})` : 듣는 쪽이 등록해요. 각자 자기에게 필요한 일만 해요.
6. `Remove(ui)` 뒤의 `TakeDamage(50)` : 체력바는 더 이상 불리지 않아요. 출력에 `체력바:0`이 없어요.

언리얼에서는 이렇게 써요.

```text
// 선언 (헤더, 클래스 밖)
DECLARE_MULTICAST_DELEGATE_TwoParams(FOnHpChanged, int32 /*OldHp*/, int32 /*NewHp*/);

// 보내는 쪽
class AMyCharacter : public ACharacter
{
public:
    FOnHpChanged OnHpChanged;
};
void AMyCharacter::ApplyDamage(int32 Damage)
{
    const int32 Old = Hp;
    Hp = FMath::Max(0, Hp - Damage);
    OnHpChanged.Broadcast(Old, Hp);
}

// 듣는 쪽
void UHpBarWidget::NativeConstruct()
{
    Handle = Character->OnHpChanged.AddUObject(this, &UHpBarWidget::HandleHpChanged);
}
void UHpBarWidget::NativeDestruct()
{
    Character->OnHpChanged.Remove(Handle);          // 등록한 쪽이 해제한다
}
```

`DECLARE_..._TwoParams`의 이름이 긴 이유는 C++로 "인자가 몇 개인 델리게이트 타입"을 매크로(Macro)로 찍어 내기 때문이에요. 인자 수에 따라 `_OneParam`, `_TwoParams` … 를 골라 써요.

## 더 깊이: 네 가지 종류
언리얼의 델리게이트는 두 가지 축으로 나뉘어요. **몇 개를 담나**(하나 / 여럿), **어떻게 기억하나**(함수 주소 / 함수 이름).

```diagram
{"t":"table","head":["종류","선언 매크로","담는 수","블루프린트","부르는 법","쓰는 곳"],"rows":[["싱글캐스트","DECLARE_DELEGATE","1개","안 됨","Execute / ExecuteIfBound","반환값이 필요한 콜백, 비동기 작업의 완료 통지"],["멀티캐스트","DECLARE_MULTICAST_DELEGATE","여러 개","안 됨","Broadcast","C++ 안에서의 이벤트 방송. 가장 흔함"],["다이나믹","DECLARE_DYNAMIC_DELEGATE","1개","됨","Execute / ExecuteIfBound","블루프린트에 넘기는 콜백"],["다이나믹 멀티캐스트","DECLARE_DYNAMIC_MULTICAST_DELEGATE","여러 개","됨 (BlueprintAssignable)","Broadcast","블루프린트에서 '이벤트 디스패처'로 보이는 것"]],"cap":"C++끼리면 일반, 블루프린트가 끼면 다이나믹"}
```

싱글캐스트는 바인딩이 없을 때 `Execute()`를 부르면 엔진이 멈춰요. "불러 줄 함수가 없는데 결과를 달라"는 요청이라서요. 그래서 반환값이 없는 경우에는 `ExecuteIfBound()`를 써요. 멀티캐스트의 `Broadcast()`는 듣는 쪽이 0개여도 안전해요.

멀티캐스트는 반환값을 가질 수 없어요. 여러 함수가 각자 값을 돌려주면 어느 것을 쓸지 정할 수 없으니까요.

## 더 깊이: 다이나믹은 이름으로 부른다
'다이나믹'이 붙으면 내부가 완전히 달라져요. 일반 델리게이트는 함수의 **주소**를 기억해요. 다이나믹 델리게이트는 **객체와 함수의 이름(글자)**을 기억해요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Object {
    string name;
    map<string, function<void(int)>> functions;      // 리플렉션에 등록된 함수들 (UFUNCTION)
};

// 다이나믹 델리게이트: 함수 포인터가 아니라 '객체 + 함수 이름(글자)'을 저장한다
struct DynamicDelegate {
    Object* object = nullptr; string functionName;
    bool Execute(int v, int& lookups) {
        if (!object) return false;
        ++lookups;                                    // 부를 때마다 이름으로 함수를 찾는다
        auto it = object->functions.find(functionName);
        if (it == object->functions.end()) return false;
        it->second(v); return true;
    }
    string Serialize() const { return object->name + "::" + functionName; }   // 글자라서 파일에 저장할 수 있다
};

int main() {
    int doorOpened = 0, lookups = 0, unused = 0;
    Object door{"Door_3", {}};
    door.functions["Open"] = [&](int) { ++doorOpened; };

    DynamicDelegate onPressed{&door, "Open"};         // 블루프린트 에디터에서 버튼 이벤트에 문의 Open을 연결한 것
    for (int i = 0; i < 3; ++i) onPressed.Execute(i, lookups);

    DynamicDelegate typo{&door, "Opne"};              // 등록 안 된 이름: 컴파일은 되고 실행 때 조용히 실패한다
    bool typoOk = typo.Execute(0, unused);
    cout << onPressed.Serialize() << ' ' << doorOpened << ' ' << lookups << ' ' << typoOk << '\n';
}
// 출력: Door_3::Open 3 3 0
```

이름으로 기억하기 때문에 생기는 성질들이에요.

- **저장할 수 있어요.** `Door_3::Open`은 글자라서 레벨 파일이나 블루프린트 애셋(Asset)에 쓸 수 있어요. 에디터에서 "이 버튼의 OnClicked에 저 문의 Open을 연결"해 둔 것이 저장되는 이유예요. 함수 주소는 실행할 때마다 달라져서 저장할 수 없어요.
- **블루프린트 함수를 부를 수 있어요.** 블루프린트로 만든 함수는 C++ 함수 주소가 없어요. 이름으로만 찾을 수 있어요.
- **느려요.** 부를 때마다 이름으로 함수를 찾고(3번 불러서 3번 찾았어요), [[ue:리플렉션 시스템]]의 범용 호출 경로를 거쳐요. 일반 델리게이트보다 몇 배 느려요.
- **함수가 UFUNCTION이어야 해요.** 리플렉션(Reflection)에 이름이 등록돼 있어야 찾을 수 있으니까요. `UFUNCTION()`을 빠뜨리면 컴파일은 되는데 실행할 때 바인딩에 실패해요. 예제의 `typo`와 같은 일이에요.

```text
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnDied, AActor*, Killer);

UPROPERTY(BlueprintAssignable)            // 블루프린트에서 이 이벤트에 노드를 연결할 수 있다
FOnDied OnDied;

OnDied.AddDynamic(this, &AQuestManager::HandleDied);    // HandleDied에는 UFUNCTION()이 있어야 한다
```

`AddDynamic`은 매크로예요. `&AQuestManager::HandleDied`라고 쓴 부분에서 함수 이름을 글자로 뽑아내 저장해요.

고르는 기준은 단순해요. **블루프린트가 듣거나 연결해야 하면 다이나믹, C++끼리면 일반.** 매 프레임 불리는 뜨거운 경로에는 다이나믹을 피해요.

## 더 깊이: 듣는 쪽이 먼저 죽으면
델리게이트에서 가장 흔한 크래시예요. 델리게이트는 듣는 쪽의 함수를 기억하고 있는데, 듣는 쪽 객체가 먼저 파괴되는 경우예요.

핵심은 **델리게이트가 듣는 쪽 객체를 어떻게 기억하느냐**예요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Widget { string name; int shown = 0; };

int main() {
    // 듣는 쪽을 두 가지 방식으로 등록한다
    vector<function<void(int)>> rawBound;                         // 포인터를 그대로 캡처 (AddRaw, this를 캡처한 AddLambda)
    vector<pair<weak_ptr<Widget>, function<void(Widget&, int)>>> weakBound;   // 약한 참조와 함께 (AddUObject, AddWeakLambda)

    auto hud = make_shared<Widget>(Widget{"HUD"});
    auto popup = make_shared<Widget>(Widget{"팝업"});

    Widget* popupRaw = popup.get();
    rawBound.push_back([popupRaw](int v) { popupRaw->shown = v; });          // popup이 사라지면 죽은 메모리에 쓴다
    weakBound.push_back({hud, [](Widget& w, int v) { w.shown = v; }});
    weakBound.push_back({popup, [](Widget& w, int v) { w.shown = v; }});

    popup.reset();                                                // 팝업 창이 닫혀서 파괴됐다. 등록 해제는 깜빡했다

    // Broadcast: 약한 참조 방식은 부르기 전에 '아직 살아 있나'를 확인하고, 죽은 등록은 목록에서 치운다
    int called = 0, skipped = 0;
    for (auto it = weakBound.begin(); it != weakBound.end();) {
        if (auto alive = it->first.lock()) { it->second(*alive, 7); ++called; ++it; }
        else { ++skipped; it = weakBound.erase(it); }
    }
    cout << called << ' ' << skipped << ' ' << weakBound.size() << ' ' << hud->shown
         << " | raw 방식에 남은 등록 " << rawBound.size() << "개 (부르면 해제된 메모리에 접근)\n";
}
// 출력: 1 1 1 7 | raw 방식에 남은 등록 1개 (부르면 해제된 메모리에 접근)
```

약한 참조로 기억한 쪽은 살아 있는 HUD만 부르고(1개), 죽은 팝업은 건너뛰면서(1개) 목록에서도 치웠어요. 포인터(Pointer)를 그대로 캡처(Capture)한 쪽은 등록이 그대로 남아 있어요. 이 예제는 일부러 부르지 않았어요. 부르면 해제된 메모리에 쓰게 돼요.

언리얼의 바인딩 함수는 이름에 이 차이가 들어 있어요.

```diagram
{"t":"table","head":["바인딩 함수","듣는 쪽을 기억하는 방식","듣는 쪽이 파괴되면"],"rows":[["AddUObject / BindUObject","UObject의 약한 참조","자동으로 건너뜀. 안전"],["AddDynamic / BindDynamic","UObject의 약한 참조 + 함수 이름","자동으로 건너뜀. 안전"],["AddSP / BindSP","TSharedPtr의 약한 참조","자동으로 건너뜀. 안전"],["AddWeakLambda / BindWeakLambda","UObject의 약한 참조 + 람다","자동으로 건너뜀. 안전"],["AddRaw / BindRaw","생 포인터","해제된 메모리 접근. 직접 해제 필수"],["AddLambda / BindLambda","람다가 캡처한 것 그대로","this나 포인터를 캡처했다면 해제된 메모리 접근"],["AddStatic / BindStatic","객체 없음 (전역 · 정적 함수)","해당 없음"]],"cap":"UObject가 듣는다면 AddUObject, 람다가 편하면 AddWeakLambda"}
```

`AddLambda`가 가장 자주 사고를 내요. 쓰기 편해서 많이 쓰는데, `[this]`를 캡처하면 `AddRaw`와 똑같이 위험해요. UObject 안에서 람다(Lambda)를 쓸 때는 `AddWeakLambda(this, [this](...) {...})`로 바꾸면 `this`가 살아 있을 때만 불려요.

안전한 방식이라도 **해제는 직접 하는 게 좋아요.** 죽은 등록이 목록에 남아 있으면 방송할 때마다 "살아 있나?" 검사를 헛되이 반복해요. 듣는 쪽이 사라질 때(`EndPlay`, `NativeDestruct`) `Remove(Handle)`이나 `RemoveAll(this)`를 불러요.

하나 더 알아 둘 점이 있어요. 위 표의 안전한 방식들은 **약한 참조**라서 듣는 쪽을 살려 두지 않아요. 델리게이트에 등록돼 있다는 이유만으로 객체가 GC에서 살아남지는 않아요. C#의 이벤트는 반대로 강한 참조라서 해제를 안 하면 듣는 쪽이 메모리에 영원히 남아요. 언리얼에서 강한 참조를 캡처한 람다(`TSharedPtr`를 값으로 캡처)는 예외로, 델리게이트가 살아 있는 한 그 객체도 살아요.

## 더 깊이: 방송 도중에 목록이 바뀌면
"한 번만 듣고 스스로 등록을 해제하는" 리스너는 흔해요. 문이 처음 열릴 때만 반응하는 튜토리얼 같은 것들이에요. 이건 **방송이 목록을 돌고 있는 도중에** 목록에서 원소를 빼는 일이에요.

```cpp
#include <bits/stdc++.h>
using namespace std;

int main() {
    // 듣는 쪽 A, B, C. B는 "한 번만 듣고 스스로 등록을 해제"하는 리스너다
    {
        vector<string> list = {"A", "B", "C"}; string called;
        for (size_t i = 0; i < list.size(); ++i) {              // 1) 순회 중에 목록에서 바로 지운다
            string me = list[i]; called += me;
            if (me == "B") list.erase(list.begin() + i);        //    B가 빠지면서 C가 B의 자리로 당겨진다
        }
        cout << called << ' ';
    }
    {
        vector<string> list = {"A", "B", "C"}; string called;
        vector<bool> removed(list.size(), false);
        size_t n = list.size();                                 // 2) 순회 중에는 '지웠다'는 표시만 하고
        for (size_t i = 0; i < n; ++i) {
            if (removed[i]) continue;
            called += list[i];
            if (list[i] == "B") removed[i] = true;
        }
        vector<string> compact;                                 //    순회가 끝난 뒤에 실제로 치운다
        for (size_t i = 0; i < list.size(); ++i) if (!removed[i]) compact.push_back(list[i]);
        cout << called << ' ' << compact.size() << '\n';
    }
}
// 출력: AB ABC 2
```

바로 지우면 C가 불리지 않아요(`AB`). B가 빠진 자리로 C가 당겨졌는데 루프는 다음 칸으로 넘어갔기 때문이에요. [[game:ECS (Entity Component System)]]에서 본 "순회 중 삭제" 버그와 같은 모양이에요.

언리얼의 멀티캐스트 델리게이트는 두 번째 방식으로 구현돼 있어요. 방송 중에 해제된 항목은 비워 두기만 하고, 방송이 끝난 뒤 목록을 정리해요. 그래서 **핸들러 안에서 자기 자신을 해제하는 것은 안전**해요.

그래도 조심할 것들이 있어요.

- **방송 중에 새로 등록한 함수**가 이번 방송에서 불릴지는 기대하지 않는 게 좋아요.
- **호출 순서**는 문서상 보장되지 않아요. "A가 B보다 먼저 불린다"에 기대는 코드는 등록 순서가 바뀌는 순간 깨져요. 순서가 필요하면 하나의 핸들러 안에서 차례로 부르거나 단계를 나눈 델리게이트를 따로 둬요.
- **핸들러 안에서 같은 델리게이트를 다시 방송**하면 재귀가 돼요. 체력 변경 핸들러가 회복 효과를 발동해 또 체력 변경을 방송하는 식이에요. 무한 루프가 되기 쉬워요.

## 더 깊이: 실전에서 만나는 버그 셋
크래시 말고도 자주 겪는 문제들이에요.

**1. 두 번 불린다.** 같은 함수를 두 번 등록하면 방송 한 번에 두 번 불려요. 피해 숫자가 두 개씩 뜨고 사운드가 겹쳐요. `BeginPlay`가 여러 번 불리는 구조이거나, [[game:오브젝트 풀링]]으로 재사용하는 액터(Actor)가 꺼낼 때마다 등록하고 반환할 때 해제를 안 하면 생겨요. 풀에서 세 번 재사용되면 세 번 불려요.

다이나믹 델리게이트에는 `AddUniqueDynamic`이 있어서 이미 등록돼 있으면 무시해요. 근본 해법은 등록과 해제를 짝 맞추는 거예요.

**2. 리스폰(Respawn)한 뒤로 UI가 안 움직인다.** HUD가 게임 시작 때 플레이어 캐릭터의 `OnHpChanged`에 등록했어요. 캐릭터가 죽고 **새 캐릭터 객체**가 스폰되면, HUD는 여전히 죽은 옛 캐릭터의 델리게이트를 듣고 있어요. 새 캐릭터는 아무도 듣지 않는 방송을 해요.

해법은 수명이 더 긴 곳에 델리게이트를 두는 거예요. 플레이어의 체력을 [[ue:게임플레이 프레임워크]]의 PlayerState에 두고 거기에 등록하거나, 컨트롤러(Controller)의 "조종하는 폰이 바뀌었다" 이벤트를 받아 새 캐릭터에 다시 등록해요.

**3. 처음 값이 안 보인다.** 델리게이트는 **변화**만 알려요. HUD가 등록한 시점에 체력이 이미 70이었다면, 다음에 체력이 바뀔 때까지 HUD는 초깃값(100이나 0)을 보여 줘요. 등록한 직후에 현재 값을 한 번 직접 읽어서 화면을 맞춰야 해요.

```text
Handle = Character->OnHpChanged.AddUObject(this, &UHpBarWidget::HandleHpChanged);
HandleHpChanged(Character->GetHp(), Character->GetHp());    // 현재 값으로 한 번 맞춘다
```

## 더 깊이: 언제 쓰고 언제 쓰지 않나
델리게이트가 유일한 방법은 아니에요.

```diagram
{"t":"table","head":["방법","보내는 쪽이 아는 것","어울리는 경우"],"rows":[["직접 함수 호출","받는 쪽의 클래스 전체","둘이 원래 한 몸처럼 붙어 있을 때. 가장 단순하고 따라가기 쉬움"],["인터페이스","'이런 함수가 있다'는 약속만","받는 쪽이 하나이고 반드시 처리해야 할 때 (상호작용, 피해 받기)"],["델리게이트","아무것도 모름","받는 쪽이 0개~여러 개이고, 있든 없든 보내는 쪽은 상관없을 때"],["매 프레임 값 확인 (폴링)","—","값이 매 프레임 바뀌는 것 (위치 따라가기). 가끔 바뀌는 값에는 낭비"]],"cap":"'알릴 뿐, 누가 듣든 상관없다'면 델리게이트"}
```

마지막 줄이 UI에서 중요해요. 체력바가 매 프레임 `Tick`에서 캐릭터의 체력을 읽어 오는 방식은 간단하지만, 체력은 몇 초에 한 번 바뀌는데 매 프레임 60번씩 확인하는 셈이에요. 위젯(Widget)이 수십 개면 누적돼요. 델리게이트로 바뀔 때만 갱신하는 쪽이 일반적으로 좋아요. [[ue:Tick 최적화]]에서 다루는 "Tick을 이벤트로 바꾸기"예요.

반대로 델리게이트의 대가도 있어요. **흐름이 안 보여요.** `Broadcast` 한 줄만 봐서는 무슨 일이 일어나는지 알 수 없고, 듣는 쪽을 찾으려면 프로젝트 전체에서 그 델리게이트에 등록하는 코드를 검색해야 해요. 서로 꼭 붙어 다니는 두 클래스 사이에 굳이 델리게이트를 끼우면 코드만 따라가기 어려워져요.

비용도 있어요. 방송 한 번의 비용은 등록된 함수 수 × 각 함수의 비용이에요. 수백 개의 액터가 매 프레임 방송하고 듣는 쪽이 무거운 일을 하면 쌓여요. [[ue:Broadcast 비용]]에서 따로 다뤄요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["곳","델리게이트"],"rows":[["충돌","컴포넌트의 OnComponentBeginOverlap · OnComponentHit (다이나믹 멀티캐스트)"],["UI","버튼의 OnClicked, 슬라이더의 OnValueChanged"],["입력","향상된 입력의 BindAction이 내부적으로 델리게이트에 함수를 묶음"],["타이머","FTimerDelegate. 몇 초 뒤 부를 함수를 담음"],["애니메이션","몽타주가 끝났을 때(OnMontageEnded), 애님 노티파이"],["비동기 로딩","애셋 로드가 끝나면 부를 콜백 (FStreamableDelegate)"],["네트워크","RepNotify 안에서 값 변경을 방송해 UI에 전달"],["게임 흐름","OnActorSpawned, OnPostLogin 같은 엔진 이벤트"]],"cap":"엔진의 '~했을 때' 대부분이 델리게이트로 열려 있다"}
```

네트워크 줄은 자주 쓰는 조합이에요. 서버에서 복제된 값이 클라이언트(Client)에 도착하면 RepNotify 함수가 불리고, 그 안에서 델리게이트를 방송해 UI가 갱신돼요. 값이 어떤 경로로 바뀌든 UI는 델리게이트 하나만 들으면 돼요.

## 흔한 오해
!> 오해: "델리게이트에 등록해 두면 그 객체는 GC에 수거되지 않는다." → `AddUObject`와 `AddDynamic`은 약한 참조라 객체를 살려 두지 않아요. 객체는 평소대로 수거되고, 델리게이트는 죽은 등록을 건너뛰어요. 수명 관리는 델리게이트와 별개로 해야 해요.

!> 오해: "AddLambda는 편하고 안전하다." → 람다가 `this`나 다른 객체의 포인터를 캡처하면 그 객체가 파괴된 뒤에도 람다는 불려요. UObject 안에서는 `AddWeakLambda`를 쓰거나 약한 참조를 캡처해 안에서 확인해요.

!> 오해: "다이나믹 델리게이트가 더 좋은 델리게이트다." → 블루프린트와 저장을 지원하는 대신 이름 조회와 리플렉션 호출을 거쳐서 느리고, UFUNCTION만 묶을 수 있어요. C++끼리의 통신에는 일반 멀티캐스트가 맞아요.

!> 오해: "Broadcast는 등록한 순서대로 부른다." → 순서는 보장되지 않아요. 순서에 의존하는 로직은 델리게이트 밖에서 명시적으로 순서를 정해요.

## 마무리 퀴즈
```quiz
{"q":"[개념] 델리게이트를 쓰면 '의존 방향이 뒤집힌다'는 말의 뜻은?","a":"직접 호출에서는 **보내는 쪽(캐릭터)이 받는 쪽(UI, 사운드, 퀘스트)을 알아야** 해요. 델리게이트를 쓰면 보내는 쪽은 방송만 하고 아무도 몰라요. 대신 **받는 쪽이 보내는 쪽을 알고** 찾아가서 등록해요. 그래서 받는 쪽을 추가 · 삭제해도 보내는 쪽 코드가 바뀌지 않아요."}
```

```quiz
{"q":"[적용] 풀링으로 재사용하는 적 액터가 활성화될 때마다 `GameMode->OnRoundEnd.AddDynamic(this, &AEnemy::HandleRoundEnd)`를 부른다. 라운드가 여러 번 지나자 적이 라운드 종료 처리를 여러 번 한다. 원인과 해결은?","a":"활성화할 때마다 등록만 하고 **비활성화할 때 해제하지 않아서** 같은 함수가 재사용 횟수만큼 중복 등록됐어요. 비활성화(풀에 반환)할 때 `RemoveDynamic`으로 해제해서 등록과 해제를 짝 맞춰요. `AddUniqueDynamic`으로 중복을 막을 수도 있지만, 반환된 액터가 여전히 이벤트를 받는 문제는 남으니 해제가 근본 해법이에요."}
```

```quiz
{"q":"[적용] 위젯이 `Character->OnHpChanged.AddLambda([this](int Old, int New){ Bar->SetPercent(New); });`로 등록했다. 위젯을 닫은 뒤 피해를 받으면 크래시가 난다. 어떻게 고치나?","a":"람다가 **this를 생 포인터로 캡처**해서, 위젯이 파괴된 뒤에도 람다가 불려 해제된 메모리를 건드려요. `AddWeakLambda(this, [this](...){...})`로 바꿔 this가 살아 있을 때만 불리게 하거나, 멤버 함수를 `AddUObject`로 묶어요. 그리고 위젯이 닫힐 때 받아 둔 핸들로 `Remove`를 불러 등록을 해제해요."}
```

```quiz
{"q":"[면접] 언리얼의 델리게이트가 무엇이고 어떤 종류가 있나요?","a":"함수를 담아 두었다가 나중에 호출하는 **타입 안전한 콜백 객체**예요. 함수 하나를 묶는 **싱글캐스트**, 여러 함수를 묶어 Broadcast로 모두 호출하는 **멀티캐스트**가 있고, 각각에 리플렉션 기반으로 블루프린트 연동과 직렬화가 가능한 **다이나믹** 버전이 있어요. 보내는 쪽이 받는 쪽을 몰라도 되게 결합도를 낮추는 옵저버 패턴의 구현으로, 충돌 이벤트, UI 이벤트, 상태 변경 통지에 써요."}
```

```quiz
{"q":"[꼬리 질문] 다이나믹 델리게이트와 일반 델리게이트의 차이는?","a":"일반 델리게이트는 **함수 포인터**를 저장해 직접 호출하므로 빠르고 람다나 일반 멤버 함수를 묶을 수 있지만 C++ 전용이에요. 다이나믹 델리게이트는 **객체와 함수 이름**을 저장하고 리플렉션을 통해 호출하므로 블루프린트에서 바인딩할 수 있고 직렬화되지만, UFUNCTION만 묶을 수 있고 호출이 더 느려요."}
```

```quiz
{"q":"[꼬리 질문] 바인딩된 객체가 파괴되면 어떻게 되나요?","a":"바인딩 방식에 따라 달라요. **AddUObject, AddDynamic, AddSP, AddWeakLambda**는 약한 참조로 객체를 기억해서 호출 전에 유효한지 확인하고 건너뛰어요. **AddRaw**나 포인터를 캡처한 **AddLambda**는 확인 없이 호출해서 해제된 메모리에 접근해요. 안전한 방식이라도 목록에 죽은 항목이 남지 않도록 객체가 사라질 때 Remove나 RemoveAll로 해제하는 것이 좋아요."}
```

## 한 줄 정리
델리게이트 = 불러 줄 함수의 목록. 보내는 쪽은 방송만, 듣는 쪽이 등록. C++끼리는 멀티캐스트, 블루프린트가 끼면 다이나믹. 등록과 해제는 짝을 맞추고, 듣는 객체는 약한 참조로 묶는다.

## 면접에서 30초로 말하기
> 델리게이트는 함수나 객체의 멤버 함수를 바인딩해 두었다가 나중에 호출하는 타입 안전한 콜백입니다. 하나만 바인딩하는 싱글캐스트와 여러 개를 Broadcast로 호출하는 멀티캐스트가 있고, 다이나믹 델리게이트는 함수 이름을 리플렉션으로 찾아 호출하기 때문에 블루프린트 바인딩과 직렬화가 가능하지만 UFUNCTION이 필요하고 더 느립니다. 보내는 쪽이 받는 쪽을 몰라도 되어 결합도를 낮출 수 있습니다. 주의할 점은 바인딩된 객체의 수명으로, UObject는 약한 참조로 묶는 AddUObject나 AddWeakLambda를 쓰고 객체가 사라질 때 바인딩을 해제합니다.

## 다음에 볼 강의
- [[game:옵저버 패턴 / 이벤트 큐]] — 델리게이트가 구현하는 패턴과 이벤트 큐
- [[ue:Broadcast 비용]] — 방송이 느려질 때 볼 것
- [[ue:리플렉션 시스템]] — 다이나믹 델리게이트가 이름으로 함수를 찾는 원리
- [[ue:언리얼 GC]] — 약한 참조와 객체 수명
- [[ue:게임플레이 프레임워크]] — 델리게이트를 어느 객체에 둘지
