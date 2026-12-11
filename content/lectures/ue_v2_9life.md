@@@ ue|액터 라이프사이클
```meta
{"lv":2,"min":40,"goals":["액터가 스폰되어 파괴되기까지 엔진이 부르는 함수의 순서를 말할 수 있다","생성자에서 월드에 접근하면 안 되는 이유를 CDO와 연결해 설명할 수 있다","초기화와 정리 코드를 각각 어느 함수에 써야 하는지 판단할 수 있다","Destroy가 즉시 메모리를 지우지 않는다는 것과 그 사이의 유효성 검사를 설명할 수 있다","레벨에 놓인 액터와 실행 중 스폰한 액터의 차이, BeginPlay 순서에 기대면 안 되는 이유를 말할 수 있다"],"pre":["[[ue:CDO]] — 클래스마다 하나 있는 기본 객체","[[ue:ActorComponent]] — 액터에 붙는 부품","[[ue:언리얼 GC]] — 객체가 실제로 사라지는 때"]}
```

## 이야기로 시작
적 캐릭터 클래스를 만들었어요. 태어나자마자 플레이어를 찾아 타깃으로 저장하게 하고 싶어요. 초기화니까 생성자에 썼어요.

에디터를 켜자마자 크래시(Crash)가 나요. 게임을 시작하지도 않았는데요.

생성자를 `BeginPlay`로 옮기니 잘 돼요. 그런데 이번에는 적이 죽은 뒤에 가끔 크래시가 나요. 죽기 전에 걸어 둔 타이머(Timer)가 사라진 적의 함수를 부르고 있었어요.

두 문제 모두 "이 코드를 **언제** 실행해야 하나"를 몰라서 생겨요. 액터(Actor)는 태어나서 사라질 때까지 정해진 순서로 엔진이 함수를 불러 줘요. 그 순서가 라이프사이클이에요.

## 기초 다지기
?> 액터와 월드
언리얼에서 레벨에 놓이는 모든 것, 캐릭터 · 문 · 조명 · 카메라 · 총알이 **액터**(AActor)예요.

**월드**(UWorld)는 지금 돌아가고 있는 게임 세계예요. 액터들이 들어 있고, 시간이 흐르고, 물리가 계산돼요. "플레이어를 찾아 줘", "3초 뒤에 불러 줘" 같은 요청은 모두 월드에 하는 거예요.
?>

?> 엔진이 불러 주는 함수
`BeginPlay`나 `Tick`은 우리가 호출하는 함수가 아니에요. 엔진이 정해진 때에 불러 줘요. 우리는 그 함수를 재정의해서 "그때 할 일"을 적어요.

그래서 "어느 함수에 쓰느냐"가 곧 "언제 실행되느냐"예요.
?>

## 핵심 아이디어
*> 액터는 생성자 → 컴포넌트(Component) 초기화 → BeginPlay → Tick 반복 → EndPlay → 가비지 컬렉션(Garbage Collection)의 순서를 거친다. 생성자는 월드가 없는 상태에서도 불리므로 기본값과 컴포넌트 구성만 한다. 월드와 다른 액터가 필요한 초기화는 BeginPlay에, 그때 등록한 것의 해제는 EndPlay에 쓴다. Destroy를 불러도 메모리는 바로 지워지지 않고 다음 가비지 컬렉션 때 회수된다.

```diagram
{"t":"steps","frames":[
{"t":"flow","s":["SpawnActor","생성자"],"hl":[1],"note":"생성자: 컴포넌트(메시, 충돌체 등)를 CreateDefaultSubobject로 만들고 기본값을 정해요. 주의: 엔진은 클래스의 '기본값 원본(CDO)'을 만들 때도 생성자를 불러요. 그때는 월드가 없어서 다른 액터를 찾으면 안 돼요."},
{"t":"flow","s":["OnConstruction"],"hl":[0],"note":"블루프린트의 컨스트럭션 스크립트가 실행되는 시점. 에디터에서 액터를 옮기거나 속성을 바꿀 때도 불려서, 미리보기용 설정에 좋아요."},
{"t":"flow","s":["PostInitializeComponents"],"hl":[0],"note":"모든 컴포넌트가 준비된 직후. 컴포넌트끼리 연결하는 작업에 써요."},
{"t":"flow","s":["BeginPlay"],"hl":[0],"note":"게임이 시작되어 이 액터가 월드에 참여하는 순간. 다른 액터 찾기, 타이머 등록, 델리게이트 연결, UI 생성 같은 게임 로직 초기화는 여기서!"},
{"t":"flow","s":["Tick (매 프레임)"],"hl":[0],"note":"매 프레임 불려요(Tick을 켜 둔 경우). DeltaTime(지난 프레임 이후 경과 시간)을 받아 이동 등을 계산해요. 필요 없으면 꺼서 성능을 아껴요."},
{"t":"flow","s":["Destroy 호출","EndPlay","GC가 메모리 정리"],"hl":[1],"note":"Destroy()를 부르면 EndPlay가 불려요. 타이머 해제, 델리게이트 해제, 오브젝트 풀 반환을 여기서. 메모리는 나중에 가비지 컬렉터(GC)가 정리해요. 레벨 전환이나 게임 종료 때도 EndPlay가 불려요."}
],"cap":"게임 로직 초기화는 BeginPlay, 정리는 EndPlay"}
```

```diagram
{"t":"table","head":["시점","쓰는 것","쓰면 안 되는 것"],"rows":[["생성자","컴포넌트 생성, 기본값","다른 액터·월드 접근"],["BeginPlay","액터 찾기, 타이머·델리게이트 등록, UI","-"],["Tick","매 프레임 꼭 필요한 계산","무거운 검색 (가능하면 이벤트·타이머로)"],["EndPlay","타이머·바인딩 해제, 풀 반환","-"]],"cap":"생성자에서 GetWorld()를 쓰는 실수가 가장 흔하다"}
```

## 먼저 예측해 보기
```quiz
{"q":"적 캐릭터가 시작할 때 플레이어를 찾아 타깃으로 저장하고 싶다. 생성자와 BeginPlay 중 어디에 써야 할까?","a":"**BeginPlay**. 생성자 시점에는 월드가 준비되지 않았고(CDO 생성 때는 아예 없음) 플레이어도 아직 없을 수 있어요."}
```

## 코드로 옮기기
엔진이 하는 일을 작은 모델로 흉내 내 봐요. 함수가 불리는 순서를 기록해요.

```cpp
#include <bits/stdc++.h>
using namespace std;

string g_log;
struct World;

struct Actor {
    World* world = nullptr;                    // 생성자가 도는 동안에는 비어 있다
    bool pendingKill = false;
    Actor() { g_log += world ? "ctor(world) " : "ctor(no-world) "; }
    virtual ~Actor() { g_log += "~dtor "; }
    virtual void PostInitializeComponents() { g_log += "PostInit "; }
    virtual void BeginPlay() { g_log += "BeginPlay "; }
    virtual void Tick() { g_log += "Tick "; }
    virtual void EndPlay() { g_log += "EndPlay "; }
};

struct World {
    vector<unique_ptr<Actor>> actors;
    bool begunPlay = false;
    template <class T> T* Spawn() {
        auto a = make_unique<T>();             // 1) 생성자
        a->world = this;                       // 2) 월드에 등록
        a->PostInitializeComponents();         // 3) 컴포넌트 준비 완료
        T* raw = a.get();
        actors.push_back(move(a));
        if (begunPlay) raw->BeginPlay();       // 4) 게임이 진행 중이면 곧바로 BeginPlay
        return raw;
    }
    void StartGame() { begunPlay = true; for (auto& a : actors) a->BeginPlay(); }    // 미리 놓인 액터들은 여기서 한꺼번에
    void TickAll() { for (auto& a : actors) if (!a->pendingKill) a->Tick(); }
    void Destroy(Actor* a) { if (!a->pendingKill) { a->EndPlay(); a->pendingKill = true; } }   // 표시만 한다
    void CollectGarbage() {
        actors.erase(remove_if(actors.begin(), actors.end(), [](auto& a) { return a->pendingKill; }), actors.end());
    }
};

int main() {
    { Actor cdo; }                             // 엔진이 시작할 때 클래스마다 만드는 기본 객체. 월드 없이 생성자만 불린다
    g_log += "| ";
    World w;
    Actor* placed = w.Spawn<Actor>();          // 레벨에 미리 놓인 액터 (게임 시작 전)
    g_log += "| ";
    w.StartGame();
    w.TickAll();
    g_log += "| ";
    w.Destroy(placed);
    w.TickAll();                               // 파괴가 예약된 액터는 Tick이 불리지 않는다
    g_log += "(gc) ";
    w.CollectGarbage();
    cout << g_log << '\n';
}
// 출력: ctor(no-world) ~dtor | ctor(no-world) PostInit | BeginPlay Tick | EndPlay (gc) ~dtor
```

## 코드 한 줄씩 읽기
1. `{ Actor cdo; }` : 첫 구간 `ctor(no-world) ~dtor`예요. 엔진은 시작할 때 클래스마다 기본값 원본(CDO)을 만들어요. **게임이 시작되지 않았고 월드도 없는데 생성자가 불려요.** 생성자에서 월드를 찾으면 여기서 죽어요.
2. `make_unique<T>()` 다음에 `a->world = this` : 진짜 스폰(Spawn)에서도 생성자가 도는 동안에는 월드가 연결되기 전이에요. 두 번째 구간도 `ctor(no-world)`로 시작해요.
3. `if (begunPlay) raw->BeginPlay()` : 레벨에 미리 놓인 액터는 스폰 시점에 BeginPlay가 불리지 않아요. 게임이 시작될 때 `StartGame`에서 한꺼번에 불려요. 게임 도중에 스폰한 액터는 스폰 직후에 바로 불려요.
4. `Destroy` : `EndPlay`를 부르고 표시만 해요. 객체는 아직 메모리에 있어요.
5. 두 번째 `TickAll` : 로그에 `Tick`이 추가되지 않았어요. 파괴가 예약된 액터는 건너뛰어요.
6. `(gc) ~dtor` : 소멸자는 가비지 컬렉션 때 불려요. `Destroy`와 실제 소멸 사이에 틈이 있어요.

실제 액터 클래스에서는 이렇게 나눠 써요.

```text
AEnemy::AEnemy()
{
    PrimaryActorTick.bCanEverTick = false;                     // 기본값 설정
    Mesh = CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("Mesh"));   // 컴포넌트 구성
    RootComponent = Mesh;
    // GetWorld(), 다른 액터 찾기, 타이머 등록은 여기에 쓰지 않는다
}

void AEnemy::BeginPlay()
{
    Super::BeginPlay();
    Target = UGameplayStatics::GetPlayerPawn(this, 0);         // 월드가 있다. 다른 액터를 찾아도 된다
    GetWorldTimerManager().SetTimer(ThinkTimer, this, &AEnemy::Think, 0.5f, true);
    Health->OnDeath.AddDynamic(this, &AEnemy::HandleDeath);
}

void AEnemy::EndPlay(const EEndPlayReason::Type Reason)
{
    GetWorldTimerManager().ClearTimer(ThinkTimer);             // BeginPlay에서 등록한 것을 여기서 푼다
    Super::EndPlay(Reason);
}
```

## 더 깊이: 놓인 액터와 스폰한 액터
레벨에 미리 배치한 액터와 실행 중에 `SpawnActor`로 만든 액터는 앞부분의 길이 달라요.

```diagram
{"t":"table","head":["","레벨에 놓인 액터","실행 중 스폰한 액터"],"rows":[["만들어지는 때","레벨을 불러올 때 디스크에서 읽는다","SpawnActor를 호출할 때"],["앞부분","생성자 → 저장된 값 덮어쓰기 → PostLoad","생성자 → PostActorCreated → OnConstruction"],["공통 뒷부분","PreInitializeComponents → 컴포넌트 초기화 → PostInitializeComponents → BeginPlay","같음"],["BeginPlay의 때","게임이 시작될 때 다른 액터들과 함께","스폰 직후 (게임이 이미 진행 중이면)"],["에디터에서 고친 값","생성자 뒤에 덮어써진다","스폰할 때 준 값이 들어간다"]],"cap":"생성자에서 본 값은 최종 값이 아닐 수 있다"}
```

표의 마지막 줄이 생성자의 또 다른 한계예요. 에디터의 디테일 패널에서 고친 값이나 블루프린트(Blueprint) 자식 클래스의 기본값은 **생성자가 끝난 뒤에** 들어와요. 생성자에서 "체력이 100이면 …" 같은 분기를 하면 항상 C++ 기본값을 보게 돼요.

스폰한 액터에 값을 넣고 싶은데 BeginPlay보다 먼저 넣어야 할 때가 있어요. 총알을 만들면서 속도와 주인을 정해 주는 경우예요.

```text
// 스폰을 두 단계로 나눈다. 그 사이에 값을 넣는다
ABullet* Bullet = GetWorld()->SpawnActorDeferred<ABullet>(BulletClass, SpawnTransform, this);
Bullet->Damage = 30.f;                       // 아직 BeginPlay 전
Bullet->FinishSpawning(SpawnTransform);      // 여기서 OnConstruction과 BeginPlay가 불린다
```

그냥 `SpawnActor`를 부르면 반환되기 전에 BeginPlay까지 끝나 있어요. 반환된 뒤에 값을 넣으면 BeginPlay는 그 값을 보지 못해요.

## 더 깊이: BeginPlay의 순서에 기대지 않기
레벨에 놓인 액터 수백 개의 BeginPlay는 게임이 시작될 때 차례로 불려요. **그 차례는 약속되어 있지 않아요.**

A의 BeginPlay가 B를 찾아서 B의 값을 읽는다고 해 봐요. B의 BeginPlay가 먼저 불렸다면 초기화된 값을, 아직이라면 초기화되기 전의 값을 읽어요. 내 PC에서는 항상 되다가 패키징한 빌드에서 깨지거나, 레벨에 액터를 하나 추가했더니 깨져요.

```diagram
{"t":"table","head":["상황","대응"],"rows":[["다른 액터의 초기화된 값이 필요하다","상대가 '준비됐다'는 델리게이트를 내고 그것을 구독한다. 이미 준비됐으면 바로 처리"],["모든 액터의 BeginPlay 뒤에 할 일이 있다","GameMode나 월드 서브시스템이 순서를 쥐고 차례로 초기화 함수를 부른다"],["컴포넌트끼리의 순서","같은 액터 안에서도 보장되지 않는다. 액터의 BeginPlay에서 명시적으로 연결한다"],["멀티플레이의 클라이언트","BeginPlay 시점에 상대 액터가 아직 복제되어 오지 않았을 수 있다. OnRep에서 처리한다"]],"cap":"순서가 필요하면 순서를 코드로 만든다"}
```

마지막 줄이 멀티플레이에서 자주 걸려요. 클라이언트(Client)에서 캐릭터의 BeginPlay가 불렸는데 `PlayerState`가 아직 null이에요. 서버에서는 항상 있는 값이라 서버 혼자 테스트하면 보이지 않아요. 복제되어 도착했을 때 불리는 `OnRep` 함수에서 처리해야 해요.

엔진의 큰 뼈대에는 정해진 순서가 있어요. GameMode가 만들어지고, GameState가 만들어지고, 플레이어가 접속하면 PlayerController와 Pawn이 만들어져요. [[ue:게임플레이 프레임워크]]에서 다뤘어요.

## 더 깊이: Destroy와 실제 소멸 사이
`Destroy()`를 불러도 객체는 바로 사라지지 않아요. 그 사이에 일어나는 일이에요.

```diagram
{"t":"steps","frames":[
{"t":"flow","s":["Destroy() 호출","EndPlay(Destroyed)","월드의 액터 목록에서 빠짐"],"hl":[1],"note":"정리할 기회예요. 타이머를 풀고, 구독을 해제하고, 풀에서 빌린 것을 돌려줘요."},
{"t":"flow","s":["객체는 메모리에 남아 있음","IsValid(액터) == false","Tick · 충돌 · 렌더링에서 제외"],"hl":[1],"note":"포인터는 여전히 그 메모리를 가리켜요. null이 아니에요. 하지만 '파괴가 예약됨' 표시가 붙어서 IsValid가 false를 돌려줘요."},
{"t":"flow","s":["다음 가비지 컬렉션","UPROPERTY 포인터들이 null로 바뀜","메모리 해제"],"hl":[2],"note":"엔진이 아는 참조(UPROPERTY)는 자동으로 null이 돼요. 엔진이 모르는 날 포인터는 해제된 메모리를 가리키는 채로 남아요."}
],"cap":"Destroy와 메모리 해제 사이에는 몇 초의 틈이 있다"}
```

이 틈 때문에 생기는 규칙이 있어요.

- **다른 액터의 포인터(Pointer)를 쓰기 전에는 `IsValid()`로 확인해요.** `!= nullptr` 검사는 파괴가 예약된 액터를 통과시켜요.
- **액터를 가리키는 멤버는 `UPROPERTY()`로 선언해요.** 그래야 엔진이 참조를 알고, 대상이 사라지면 null로 바꿔 줘요.
- **소유하지 않고 지켜보기만 하는 참조는 `TWeakObjectPtr`를 써요.** 대상이 사라지면 스스로 무효가 돼요.

`EndPlay`는 Destroy 때만 불리는 게 아니에요.

```diagram
{"t":"table","head":["EndPlay의 이유","언제"],"rows":[["Destroyed","Destroy()를 불렀다"],["LevelTransition","다른 레벨로 이동한다"],["RemovedFromWorld","스트리밍 레벨이 내려갔다"],["EndPlayInEditor","에디터에서 플레이를 멈췄다"],["Quit","게임을 종료한다"]],"cap":"액터가 게임에서 빠지는 모든 경우에 EndPlay가 불린다"}
```

그래서 정리 코드는 `Destroyed()`나 소멸자가 아니라 **`EndPlay`**에 써요. 레벨을 이동할 때도, 에디터에서 플레이를 멈출 때도 불리니까요. 소멸자는 가비지 컬렉션 때 불려서 시점을 알 수 없고, 그때는 월드나 다른 객체가 이미 없을 수 있어요.

## 더 깊이: Tick을 켤지 말지
- 생성자에서 `GetWorld()`나 다른 액터를 찾다가 크래시(Crash) 또는 null. → BeginPlay로 옮기세요.
- BeginPlay에서 등록한 타이머(Timer)·델리게이트(Delegate)를 EndPlay에서 안 풀어서, 파괴된 객체에 콜백(Callback)이 와 크래시.
- 모든 액터의 Tick을 켜 두어 수백 개가 매 프레임 쓸데없는 일을 함.

Tick은 기본으로 켜져 있는 경우가 많아요. 액터가 천 개면 할 일이 없어도 매 프레임 천 번의 함수 호출이 일어나요.

```diagram
{"t":"table","head":["하려는 일","Tick 대신"],"rows":[["0.5초마다 주변을 확인","타이머"],["체력이 바뀌면 UI 갱신","델리게이트"],["플레이어가 가까이 오면 반응","충돌 영역의 겹침 이벤트"],["3초 뒤에 폭발","타이머"],["매 프레임 부드럽게 움직이기","Tick이 맞다. 다만 필요할 때만 SetActorTickEnabled로 켠다"]],"cap":"'매 프레임 확인'을 '바뀔 때 알림'으로"}
```

Tick이 꼭 필요하면 간격을 늘릴 수도 있어요(`PrimaryActorTick.TickInterval`). 멀리 있는 적은 0.2초마다만 생각해도 티가 나지 않아요. [[ue:Tick 최적화]]에 정리해 뒀어요.

컴포넌트에도 같은 흐름이 있어요. 등록 → `InitializeComponent` → `BeginPlay` → `TickComponent` → `EndPlay` → 등록 해제. 액터의 BeginPlay 안에서 자기 컴포넌트들의 BeginPlay가 불려요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["하려는 일","쓰는 곳"],"rows":[["컴포넌트 만들기, 기본값 정하기","생성자"],["에디터에서 값을 바꾸면 모양이 따라 바뀌게","OnConstruction (블루프린트의 컨스트럭션 스크립트)"],["컴포넌트끼리 서로 연결, 델리게이트 바인딩","PostInitializeComponents"],["다른 액터 찾기, 타이머 시작, UI 만들기","BeginPlay"],["타이머 · 구독 해제, 빌린 것 반납, 저장","EndPlay"],["폰을 조종하게 됐을 때","PossessedBy (서버) · OnRep_PlayerState (클라이언트)"]],"cap":"'무엇이 준비된 뒤인가'로 자리를 고른다"}
```

## 흔한 오해
!> 오해: "생성자는 액터가 스폰될 때만 불린다." → 엔진이 시작할 때 CDO를 만들면서도 불려요. 에디터에서 클래스를 열 때도 불려요. 월드가 없을 수 있으니 생성자에는 게임 로직을 쓰지 않아요.

!> 오해: "Destroy하면 그 액터의 포인터는 null이 된다." → 포인터는 그대로예요. 가비지 컬렉션이 지나야 UPROPERTY 포인터가 null이 돼요. 그 전에는 IsValid로 확인해야 해요.

!> 오해: "BeginPlay는 레벨에 배치한 순서대로 불린다." → 순서는 보장되지 않아요. 다른 액터의 BeginPlay가 끝났다고 가정하는 코드는 언젠가 깨져요.

## 마무리 퀴즈
```quiz
{"q":"[개념] 액터의 생성자에서 GetWorld()를 쓰면 안 되는 이유는?","a":"생성자는 실제 스폰 때뿐 아니라 엔진이 **클래스 기본 객체(CDO)를 만들 때**도 불려요. 그때는 게임이 시작되지 않았고 월드가 없어서 null이에요. 실제 스폰 때도 생성자가 도는 시점은 월드에 등록되기 전이에요. 월드가 필요한 코드는 BeginPlay에 써요."}
```

```quiz
{"q":"[적용] 총알을 SpawnActor로 만든 직후 `Bullet->Damage = 50;`으로 값을 넣었는데, 총알의 BeginPlay에서 Damage를 읽으면 기본값 10이 나온다. 왜 그런가? 어떻게 고치나?","a":"게임이 진행 중일 때 SpawnActor는 **반환되기 전에 BeginPlay까지 실행**해요. 값을 넣는 줄은 그 뒤예요. `SpawnActorDeferred`로 만들고 값을 넣은 뒤 `FinishSpawning`을 부르면, 값이 들어간 상태에서 BeginPlay가 불려요. 또는 값을 받는 초기화 함수를 따로 만들어 스폰 직후에 불러요."}
```

```quiz
{"q":"[적용] 적이 죽을 때 가끔 크래시가 난다. 콜 스택에는 타이머가 호출한 AEnemy::Think가 있다. 원인과 해결은?","a":"BeginPlay에서 등록한 **타이머를 해제하지 않아**, 적이 파괴된 뒤에 타이머가 사라진 객체의 함수를 부른 거예요. **EndPlay에서 ClearTimer**로 해제해요. 델리게이트 구독도 같은 자리에서 풀어요. 객체에 묶인 타이머는 엔진이 대상의 유효성을 확인해 주기도 하지만, 람다로 this를 잡은 경우에는 보호되지 않아요."}
```

```quiz
{"q":"[면접] 액터의 라이프사이클을 설명해 주세요.","a":"스폰되면 **생성자**에서 컴포넌트와 기본값이 구성되고, 컴포넌트 초기화를 거쳐 **PostInitializeComponents**가 불려요. 게임이 진행 중이면 이어서 **BeginPlay**가 불리고, 이후 매 프레임 **Tick**이 호출돼요. Destroy를 부르거나 레벨이 내려가면 **EndPlay**가 불리고 액터는 파괴 예약 상태가 되며, 이후 **가비지 컬렉션**에서 메모리가 해제돼요. 생성자는 CDO 생성 때도 불리므로 월드 접근이 필요한 초기화는 BeginPlay에, 그 해제는 EndPlay에 작성해요."}
```

```quiz
{"q":"[꼬리 질문] Destroy()를 호출한 직후 그 액터를 가리키던 포인터는 어떤 상태인가요? 안전하게 쓰려면?","a":"포인터는 **여전히 같은 메모리를 가리키고** 객체도 아직 해제되지 않았지만, 파괴 예약 표시가 붙어 **IsValid()가 false**를 반환해요. 다음 가비지 컬렉션에서 메모리가 해제되고, UPROPERTY로 선언된 참조는 엔진이 null로 바꿔 줘요. 그래서 사용 전에 nullptr 비교가 아닌 IsValid로 검사하고, 멤버는 UPROPERTY로 선언하며, 소유하지 않는 참조는 TWeakObjectPtr를 써요."}
```

## 한 줄 정리
생성자 → 컴포넌트 초기화 → BeginPlay → Tick → EndPlay → GC. 생성자는 월드 없이도 불리니 구성만, 초기화는 BeginPlay, 정리는 EndPlay. Destroy와 실제 소멸 사이에는 IsValid로 확인한다.

## 면접에서 30초로 말하기
> 액터는 스폰되면 생성자에서 컴포넌트와 기본값이 설정되고, 컴포넌트 초기화 후 BeginPlay가 호출됩니다. 이후 매 프레임 Tick이 실행되고, 파괴되거나 레벨이 전환될 때 EndPlay가 호출된 뒤 가비지 컬렉션에서 메모리가 해제됩니다. 생성자는 CDO를 만들 때도 호출되어 월드가 없을 수 있으므로 다른 액터 참조나 타이머 등록은 BeginPlay에서 하고, 그 해제는 EndPlay에서 합니다. Destroy 후에도 객체는 GC 전까지 메모리에 남으므로 IsValid로 유효성을 확인합니다.

## 다음에 볼 강의
- [[ue:CDO]] — 생성자가 한 번 더 불리는 이유
- [[ue:언리얼 GC]] — 실제로 사라지는 때
- [[ue:타이머 (FTimerManager)]] — Tick 대신 쓰는 것
- [[ue:게임플레이 프레임워크]] — 큰 뼈대가 만들어지는 순서
- [[ue:SpawnActor / NewObject 비용]] — 스폰이 비싼 이유

@@@ ue|NetRole
```meta
{"lv":2,"min":40,"goals":["같은 액터가 어느 컴퓨터에서 보느냐에 따라 Authority · AutonomousProxy · SimulatedProxy로 달라짐을 설명할 수 있다","HasAuthority와 IsLocallyControlled를 상황에 맞게 골라 쓸 수 있다","권한 확인을 빼먹으면 값이 어긋나는 과정을 코드로 보일 수 있다","NetRole과 NetMode의 차이를 말하고 리슨 서버에서만 나는 버그의 원인을 설명할 수 있다","HasAuthority가 '서버다'와 같지 않은 경우를 말할 수 있다"],"pre":["[[net:서버 권위 모델]] — 서버가 진짜 상태를 갖는 이유","[[ue:리플리케이션]] — 서버의 상태가 클라이언트로 복사되는 법","[[ue:게임플레이 프레임워크]] — PlayerController와 Pawn"]}
```

## 이야기로 시작
멀티플레이 게임을 처음 만들면 이런 일을 겪어요. 폭발 범위에 들어가면 체력이 30 깎이게 만들었어요. 혼자 테스트하면 잘 돼요.

두 명이 접속해서 테스트하니 이상해요. 내 화면에서는 체력이 40인데 서버의 값은 70이에요. 어떤 때는 내 화면의 이펙트(Effect)가 두 번 나와요. 호스트로 접속한 사람에게만 UI가 안 뜨기도 해요.

원인은 하나예요. 멀티플레이에서는 **같은 코드가 여러 컴퓨터에서 동시에 실행돼요.** 서버에서도, 내 컴퓨터에서도, 친구 컴퓨터에서도요. 그리고 같은 캐릭터라도 어느 컴퓨터에서 보느냐에 따라 **해야 할 일이 달라요.**

그 구분이 NetRole이에요.

## 기초 다지기
?> 서버가 진짜를 갖는다
멀티플레이 게임에서 플레이어마다 자기 컴퓨터에서 게임이 돌아가요. 그런데 각자 마음대로 판정하면 "내 화면에선 맞았는데 상대 화면에선 피했다"가 생기고, 치트도 쉬워져요. 그래서 언리얼은 **서버가 진짜 게임 상태를 가지고(권한, Authority)**, 클라이언트(Client)는 그 상태를 **복사해서 보여 주는** 구조를 써요.

그러면 같은 캐릭터라도 **어느 컴퓨터에서 보느냐에 따라 역할이 달라요.** 그 역할이 NetRole이에요.
?>

?> 사본
내 화면에 보이는 친구의 캐릭터는 진짜가 아니에요. 서버에 있는 진짜의 **사본**이에요. 서버가 "지금 위치는 여기, 체력은 70"이라고 계속 알려 주고, 내 컴퓨터는 그대로 보여 줘요.

사본의 값을 내가 바꿔도 진짜는 바뀌지 않아요.
?>

## 핵심 아이디어
*> 액터(Actor) 하나는 서버와 각 클라이언트에 하나씩 존재하고, 컴퓨터마다 역할이 다르다. 서버의 것은 Authority로 진짜 상태를 갖고 판정을 내린다. 내가 조종하는 캐릭터의 내 컴퓨터 쪽 사본은 AutonomousProxy로 입력을 보내고 결과를 미리 보여 준다. 남의 캐릭터의 사본은 SimulatedProxy로 서버가 알려 준 상태를 부드럽게 보여 주기만 한다. 코드는 실행 전에 자기가 어느 역할인지 확인해야 한다.

```diagram
{"t":"table","head":["어느 컴퓨터에서 보나","내 캐릭터","다른 플레이어 캐릭터"],"rows":[["서버","Authority","Authority"],["내 클라이언트","AutonomousProxy","SimulatedProxy"],["다른 플레이어의 클라이언트","SimulatedProxy","AutonomousProxy"]],"hl":[[1,1]],"cap":"같은 캐릭터도 보는 컴퓨터에 따라 역할이 다르다. 진짜 상태는 항상 서버(Authority)에 있다"}
```

- **Authority(권한)**: 이 액터(Actor)의 진짜 상태를 가진 쪽. 보통 서버. 데미지 계산, 아이템 지급, 승패 판정은 **여기서만** 해요.
- **AutonomousProxy(자율 대리)**: 내가 조종하는 내 캐릭터의 내 화면 속 사본. 입력을 서버에 보내면서, 반응이 늦지 않게 **내 화면에서 먼저 움직여요**(예측). 서버 결과가 다르면 보정돼요.
- **SimulatedProxy(시뮬레이션 대리)**: 남의 캐릭터의 내 화면 속 사본. 서버가 보내 주는 위치·상태를 **부드럽게 이어서 보여 주기만** 해요.

```diagram
{"t":"steps","frames":[
{"t":"seq","a":["내 클라이언트 (Autonomous)","서버 (Authority)","친구 클라이언트 (Simulated)"],"m":[[0,0,"W 키 입력 → 내 화면에서 먼저 이동"]],"note":"내 화면에서는 즉시 움직여요. 서버 응답을 기다리면 조작이 끈적하게 느껴지니까요."},
{"t":"seq","a":["내 클라이언트 (Autonomous)","서버 (Authority)","친구 클라이언트 (Simulated)"],"m":[[0,0,"먼저 이동"],[0,1,"입력 전송 (Server RPC)"],[1,1,"서버가 이동을 계산·확정"]],"note":"입력을 서버로 보내면 서버가 진짜 위치를 계산해요. 벽을 뚫는 치트 같은 건 여기서 막혀요."},
{"t":"seq","a":["내 클라이언트 (Autonomous)","서버 (Authority)","친구 클라이언트 (Simulated)"],"m":[[0,0,"먼저 이동"],[0,1,"입력 전송"],[1,1,"확정"],[1,0,"확정 위치 (다르면 보정)"],[1,2,"내 위치 복제 (Replication)"]],"note":"서버는 확정 위치를 나에게 알려 주고(내 예측이 틀렸으면 보정), 친구에게도 복제해요. 친구 화면의 내 캐릭터(Simulated)는 그 위치를 부드럽게 따라가요."}
],"cap":"입력은 클라이언트가, 판정은 서버가, 보여 주기는 각자가"}
```

## 먼저 예측해 보기
```quiz
{"q":"친구 화면에 보이는 내 캐릭터의 NetRole은?","a":"**SimulatedProxy**. 친구 컴퓨터는 내 캐릭터를 조종하지 않고 서버가 보내 준 정보를 보여 주기만 해요."}
```

## 코드로 옮기기
역할이 정해지는 규칙과, 권한 확인을 빼먹었을 때 값이 어긋나는 과정을 흉내 내 봐요.

```cpp
#include <bits/stdc++.h>
using namespace std;

enum class Role { Authority, Autonomous, Simulated };

// machine: 0은 서버, 1과 2는 클라이언트 / owner: 이 캐릭터를 조종하는 클라이언트의 번호
Role LocalRole(int machine, int owner) {
    if (machine == 0) return Role::Authority;                       // 서버에서는 무엇이든 Authority
    return machine == owner ? Role::Autonomous : Role::Simulated;   // 내 것이면 Autonomous, 남의 것이면 Simulated
}

struct Copy { int hp = 100; };                                      // 컴퓨터마다 있는 캐릭터의 사본

void OnExplosion(Copy& c, Role role, bool checkAuthority) {         // 이 함수는 폭발을 '본' 모든 컴퓨터에서 실행된다
    if (checkAuthority && role != Role::Authority) return;          // 판정은 권한이 있는 쪽에서만
    c.hp -= 30;
}

pair<int, int> Run(bool checkAuthority) {
    Copy server, client;                                            // 1번 플레이어의 캐릭터: 서버의 진짜와 1번 클라이언트의 사본
    OnExplosion(server, LocalRole(0, 1), checkAuthority);           // 서버에서 실행
    client.hp = server.hp;                                          // 서버의 값이 복제되어 온다 (값이 바뀌었을 때만 온다)
    OnExplosion(client, LocalRole(1, 1), checkAuthority);           // 클라이언트에서도 같은 코드가 실행된다
    return {server.hp, client.hp};
}

int main() {
    const char* name = "AUS";
    for (int owner = 1; owner <= 2; ++owner) {
        for (int machine = 0; machine <= 2; ++machine) cout << name[(int)LocalRole(machine, owner)];
        cout << ' ';
    }
    auto bad = Run(false), good = Run(true);
    cout << "| " << bad.first << ' ' << bad.second << " | " << good.first << ' ' << good.second << '\n';
}
// 출력: AUS ASU | 70 40 | 70 70
```

## 코드 한 줄씩 읽기
1. `LocalRole` : 규칙이 두 줄이에요. 서버면 Authority. 클라이언트면 내가 조종하는 것만 Autonomous, 나머지는 Simulated.
2. 출력 `AUS ASU` : 1번 플레이어의 캐릭터는 서버에서 A, 1번 클라이언트에서 U(Autonomous), 2번 클라이언트에서 S예요. 2번 플레이어의 캐릭터는 A, S, U예요. **같은 캐릭터가 세 컴퓨터에서 세 가지 역할**이에요.
3. `OnExplosion`은 서버와 클라이언트 **양쪽에서** 실행돼요. 폭발 액터가 양쪽에 다 있고, 겹침 이벤트도 양쪽에서 일어나니까요.
4. `bad` → `70 40` : 확인을 빼먹으면 서버는 70인데 클라이언트는 한 번 더 깎아 40이에요.
5. 이 40은 **저절로 고쳐지지 않아요.** 리플리케이션(Replication)은 서버의 값이 바뀔 때만 보내요. 서버는 계속 70이니 다시 보낼 이유가 없어요. 클라이언트는 다음에 체력이 바뀔 때까지 틀린 값을 보여 줘요.
6. `good` → `70 70` : 권한 확인 한 줄로 클라이언트는 아무것도 하지 않고, 서버의 값을 받아 보여 주기만 해요.

실제 코드의 모양은 이래요.

```text
void AMyCharacter::OnExplosionOverlap(...)
{
    if (!HasAuthority()) return;          // 판정은 서버에서만
    Health -= 30.f;                       // Health는 복제되는 변수. 바뀌면 클라이언트로 전달된다
}

void AMyCharacter::OnRep_Health()         // 클라이언트: 서버의 값이 도착했을 때
{
    UpdateHealthBar();                    // 받은 값으로 화면만 갱신한다
}
```

## 더 깊이: 확인 함수 고르기
- `HasAuthority()` : 지금 이 코드가 권한 쪽(보통 서버)에서 돌고 있나? 판정 코드는 이걸로 감싸요.
- `IsLocallyControlled()` : 이 캐릭터를 이 컴퓨터의 플레이어가 조종 중인가? 내 화면 전용 UI·카메라 처리에 써요.
- `GetLocalRole()` / `GetRemoteRole()` : 이쪽과 저쪽의 역할을 직접 확인.

!> 가장 흔한 멀티플레이 버그는 **서버에서만 해야 할 판정에 HasAuthority 확인을 빼먹는 것**이에요. 그러면 클라이언트에서도 데미지를 계산해 숫자가 어긋나거나 두 번 적용돼요.

두 함수는 묻는 것이 달라요. 헷갈리면 버그가 돼요.

```diagram
{"t":"table","head":["하려는 일","물어야 할 것","이유"],"rows":[["데미지 적용, 아이템 지급, 점수 계산","HasAuthority()","진짜 상태를 바꾸는 일은 서버에서만"],["체력바 · 조준선 같은 내 화면의 UI","IsLocallyControlled()","이 컴퓨터의 플레이어가 조종하는 캐릭터일 때만"],["1인칭 팔 메시 보이기, 카메라 흔들기","IsLocallyControlled()","남의 화면에는 필요 없는 연출"],["입력을 서버로 보내기","IsLocallyControlled()","입력은 조종하는 컴퓨터에서만 생긴다"],["발소리 · 타격 이펙트 재생","전용 서버가 아닌지 (GetNetMode() != NM_DedicatedServer)","화면과 스피커가 있는 컴퓨터에서만"]],"cap":"'서버인가'와 '내 것인가'는 별개의 질문"}
```

흔한 실수는 UI를 `!HasAuthority()`로 감싸는 거예요. "서버가 아니면 클라이언트니까 UI를 띄운다"는 생각이에요. 두 가지가 틀려요. 남의 캐릭터에도 UI가 뜨고, 뒤에서 볼 리슨 서버(Listen Server)의 호스트에게는 UI가 안 떠요.

## 더 깊이: NetMode와 리슨 서버
NetRole은 **액터**가 이 컴퓨터에서 어떤 역할인지예요. NetMode는 **이 프로그램 자체**가 무엇인지예요.

```diagram
{"t":"table","head":["NetMode","뜻","화면이 있나","서버인가"],"rows":[["Standalone","혼자 하는 게임","예","예 (자기가 전부)"],["DedicatedServer","서버만 도는 프로그램","아니요","예"],["ListenServer","한 플레이어가 서버를 겸함 (방장)","예","예"],["Client","서버에 접속한 플레이어","예","아니요"]],"cap":"NetMode는 프로세스에 하나, NetRole은 액터마다 하나"}
```

리슨 서버가 까다로워요. 방장의 컴퓨터는 **서버이면서 동시에 플레이어의 화면**이에요. 방장 자신의 캐릭터는 그 컴퓨터에서 Authority이고(AutonomousProxy가 아니에요), 동시에 로컬에서 조종되고 있어요.

```diagram
{"t":"table","head":["방장의 컴퓨터에서","HasAuthority()","IsLocallyControlled()"],"rows":[["방장 자신의 캐릭터","true","true"],["접속한 친구의 캐릭터","true","false"]],"cap":"두 질문이 독립적이라는 것이 여기서 드러난다"}
```

"클라이언트에서만 하는 일"을 `GetLocalRole() == ROLE_AutonomousProxy`로 판단하면 방장은 빠져요. 방장의 캐릭터는 Authority니까요. **방장에게만 조준선이 안 보인다**, **방장만 반동이 없다** 같은 버그가 여기서 나와요.

전용 서버로만 테스트하면 이 버그가 보이지 않고, 리슨 서버로만 테스트하면 반대쪽 버그가 보이지 않아요. 두 방식 모두 테스트해야 해요. 에디터의 플레이 설정에서 넷 모드를 바꿔 가며 확인해요.

## 더 깊이: Authority는 '서버'와 같은 말이 아니다
`HasAuthority()`는 "이 액터의 진짜를 이 컴퓨터가 갖고 있나"를 물어요. 대부분 서버지만 예외가 있어요.

- **클라이언트에서만 스폰(Spawn)한 액터.** 복제되지 않는 액터를 클라이언트가 직접 만들면, 그 액터의 진짜는 그 클라이언트에 있어요. Authority예요. 화면에만 필요한 이펙트용 액터나 미리 보기용 액터가 그래요.
- **혼자 하는 게임.** 서버가 따로 없으니 모든 액터가 Authority예요. 권한 확인을 넣은 코드가 싱글플레이에서도 그대로 동작하는 이유예요.

그래서 "서버인가"를 정말로 묻고 싶을 때는 넷 모드를 확인해요. 대부분의 게임 로직에서는 "진짜를 가진 쪽에서만 판정한다"가 맞는 질문이라 `HasAuthority()`가 어울려요.

누가 AutonomousProxy가 되는지도 정확히 알아 둘 만해요. **내가 빙의한 폰과 내 플레이어 컨트롤러(Controller)**예요. 내 캐릭터가 든 무기 액터는 내가 소유자(Owner)이지만 역할은 SimulatedProxy예요. 소유는 "누가 이 액터로 서버에 요청을 보낼 수 있나"를 정하고([[ue:RPC]]), 역할은 "이 액터의 움직임을 누가 예측하나"를 정해요.

## 더 깊이: 역할마다 하는 일
캐릭터의 이동이 세 역할의 차이를 가장 잘 보여 줘요.

```diagram
{"t":"table","head":["역할","이동에서 하는 일","이유"],"rows":[["AutonomousProxy (내 화면의 내 캐릭터)","입력을 받는 즉시 움직인다. 같은 입력을 서버에 보낸다. 서버의 결과와 다르면 고친다","응답을 기다리면 조작이 굼뜨다"],["Authority (서버)","받은 입력으로 직접 움직여 본다. 말이 안 되는 이동은 거부한다. 결과를 모두에게 알린다","치트를 막고 모두에게 같은 진실을 준다"],["SimulatedProxy (남의 화면의 내 캐릭터)","서버가 알려 준 위치들 사이를 부드럽게 잇는다","소식이 띄엄띄엄 오니 그대로 그리면 뚝뚝 끊긴다"]],"cap":"CharacterMovementComponent가 역할을 보고 이 셋을 알아서 한다"}
```

네트워크 강의에서 따로 배운 것들이 여기서 만나요. AutonomousProxy가 하는 일이 [[net:클라이언트 측 예측과 서버 보정]]이고, SimulatedProxy가 하는 일이 [[net:엔티티 보간 · 외삽]]이에요.

직접 만든 능력에도 같은 구분을 적용해요. 대시 스킬을 예로 들면, 조종하는 쪽은 버튼을 누르자마자 대시 연출을 시작하고, 서버는 쿨다운(Cooldown)과 자원을 확인해 실제로 이동시키고, 구경하는 쪽은 복제된 상태를 보고 연출만 재생해요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["증상","원인"],"rows":[["클라이언트의 체력 · 탄약이 서버와 다르다","권한 확인 없이 클라이언트에서도 값을 바꿨다"],["이펙트 · 소리가 두 번 난다","로컬에서 한 번, 서버가 알려 줘서 또 한 번. 조종하는 쪽은 한쪽을 건너뛰어야 한다"],["다른 플레이어의 머리 위에 내 UI가 뜬다","IsLocallyControlled 확인이 없다"],["방장에게만 기능이 안 된다","AutonomousProxy인지로 판단했다. 방장의 캐릭터는 Authority"],["전용 서버에서 크래시","화면 · 소리 관련 코드를 서버에서 실행했다"],["싱글플레이에서는 되는데 멀티에서 안 된다","클라이언트에서 판정하고 있었다. 혼자일 때는 모든 것이 Authority라 보이지 않았다"]],"cap":"멀티플레이 버그의 첫 질문: 이 코드는 어느 컴퓨터에서 실행되고 있나"}
```

## 흔한 오해
!> 오해: "HasAuthority()는 서버인지 묻는 함수다." → 이 액터의 진짜를 가진 쪽인지 묻는 함수예요. 클라이언트에서만 만든 액터는 클라이언트에서 true예요.

!> 오해: "내 캐릭터는 항상 AutonomousProxy다." → 내 컴퓨터의 사본만 그래요. 서버에서는 Authority, 다른 사람의 컴퓨터에서는 SimulatedProxy예요. 리슨 서버의 방장은 자기 캐릭터가 Authority예요.

!> 오해: "클라이언트에서 값을 잘못 바꿔도 리플리케이션이 곧 고쳐 준다." → 서버의 값이 바뀔 때만 다시 보내요. 서버 값이 그대로면 클라이언트의 틀린 값도 그대로 남아요.

## 마무리 퀴즈
```quiz
{"q":"[개념] 플레이어 A의 캐릭터는 전용 서버, A의 클라이언트, B의 클라이언트에서 각각 어떤 NetRole인가?","a":"서버에서는 **Authority**, A의 클라이언트에서는 **AutonomousProxy**(A가 조종), B의 클라이언트에서는 **SimulatedProxy**(B는 보기만 함)예요."}
```

```quiz
{"q":"[적용] 무기를 쏠 때 화면이 흔들리는 연출을 넣었더니, 옆에 있는 다른 플레이어가 쏠 때도 내 화면이 흔들린다. 어떤 확인이 빠졌나?","a":"**IsLocallyControlled()** 확인이 빠졌어요. 발사 코드는 다른 플레이어 캐릭터의 내 화면 속 사본에서도 실행돼요. 화면 흔들림은 이 컴퓨터의 플레이어가 조종하는 캐릭터일 때만 실행해야 해요."}
```

```quiz
{"q":"[적용] '클라이언트에서만 조준선을 그린다'를 `GetLocalRole() == ROLE_AutonomousProxy`로 구현했다. 전용 서버 환경에서는 잘 되는데 리슨 서버의 방장에게는 조준선이 없다. 이유와 수정은?","a":"방장의 컴퓨터는 서버이기도 해서 방장 자신의 캐릭터가 **Authority**예요. AutonomousProxy가 아니라서 조건에 걸리지 않아요. 묻고 싶은 것은 '이 컴퓨터의 플레이어가 조종하나'이므로 **IsLocallyControlled()**로 바꿔요. 방장과 일반 클라이언트 모두에서 true예요."}
```

```quiz
{"q":"[면접] 언리얼의 NetRole을 설명해 주세요.","a":"액터가 각 머신에서 갖는 네트워크상의 역할이에요. **ROLE_Authority**는 액터의 실제 상태를 가진 쪽으로 보통 서버이고 게임 로직 판정을 담당해요. **ROLE_AutonomousProxy**는 로컬 플레이어가 조종하는 액터의 클라이언트 쪽 사본으로, 입력을 서버에 보내며 결과를 예측해 먼저 보여 줘요. **ROLE_SimulatedProxy**는 다른 플레이어나 서버가 제어하는 액터의 사본으로, 복제된 상태를 보간해 표시만 해요. 코드에서는 HasAuthority()로 판정 로직을, IsLocallyControlled()로 로컬 전용 처리를 구분해요."}
```

```quiz
{"q":"[꼬리 질문] HasAuthority()와 IsLocallyControlled()는 어떻게 다르고 각각 언제 쓰나요?","a":"**HasAuthority()**는 이 머신이 액터의 권한(실제 상태)을 가졌는지로, 데미지 · 아이템 지급 같은 **상태를 바꾸는 판정**에 써요. **IsLocallyControlled()**는 이 머신의 플레이어가 그 폰을 조종하는지로, **UI · 카메라 · 입력 처리** 같은 로컬 전용 작업에 써요. 둘은 독립적이라 리슨 서버의 호스트 캐릭터는 둘 다 true이고, 전용 서버에서는 어떤 캐릭터도 로컬 제어가 아니에요."}
```

## 한 줄 정리
진짜 상태는 Authority(보통 서버)에 있고, 내 캐릭터의 내 화면 사본은 AutonomousProxy(입력 · 예측), 남의 캐릭터 사본은 SimulatedProxy(보여 주기)다. 판정은 HasAuthority로, 내 화면 전용 처리는 IsLocallyControlled로 가른다.

## 면접에서 30초로 말하기
> NetRole은 액터가 각 머신에서 갖는 역할입니다. Authority는 액터의 실제 상태를 가진 쪽으로 보통 서버이며 판정을 담당합니다. AutonomousProxy는 로컬 플레이어가 조종하는 액터의 클라이언트 사본으로 입력을 보내고 이동을 예측합니다. SimulatedProxy는 그 외의 사본으로 서버에서 복제된 상태를 보간해 보여 줍니다. 게임 상태를 바꾸는 로직은 HasAuthority로, UI나 카메라 같은 로컬 처리는 IsLocallyControlled로 분기합니다.

## 다음에 볼 강의
- [[ue:RPC]] — 역할 사이에 요청을 주고받는 방법
- [[ue:리플리케이션]] — Authority의 상태가 사본으로 가는 방법
- [[ue:NetMode]] — 프로세스(Process) 자체의 종류
- [[net:클라이언트 측 예측과 서버 보정]] — AutonomousProxy가 하는 일
- [[net:엔티티 보간 · 외삽]] — SimulatedProxy가 하는 일

@@@ ue|RPC
```meta
{"lv":2,"min":40,"goals":["Server · Client · NetMulticast RPC의 방향과 실행 위치를 말할 수 있다","호출한 곳과 액터의 소유자에 따라 RPC가 어디서 실행되거나 버려지는지 판단할 수 있다","사건은 RPC로, 유지되는 상태는 리플리케이션으로 보내야 하는 이유를 설명할 수 있다","서버가 받은 RPC를 검증해야 하는 이유와 방법을 말할 수 있다","Reliable을 남발했을 때의 문제를 설명할 수 있다"],"pre":["[[ue:NetRole]] — 어느 컴퓨터에서 실행 중인지","[[ue:리플리케이션]] — 변수가 복제되는 방식","[[net:서버 권위 모델]] — 클라이언트를 믿지 않는 이유"]}
```

## 이야기로 시작
멀티플레이에서 총을 쏴요. 내 컴퓨터는 "쏘겠다"를 서버에 알려야 하고, 서버는 "맞았다"를 판정한 뒤 모두에게 "총구에서 불꽃이 튀었다"를 알려야 해요.

네트워크 코드를 직접 짠다면 메시지 형식을 정하고, 바이트(Byte)로 바꾸고, 보내고, 받아서 다시 풀고, 어떤 함수를 부를지 번호로 구분해야 해요.

언리얼에서는 **함수를 호출하는 것처럼** 써요. `Server_Fire()`라고 부르면 엔진이 알아서 포장해서 서버로 보내고, 서버에서 그 함수가 실행돼요. 다른 컴퓨터에 있는 함수를 부르는 이 방식이 RPC(Remote Procedure Call)예요.

쓰기는 쉬운데 규칙이 있어요. 아무 액터(Actor)에서나 부를 수 없고, 조용히 버려지기도 하고, 써야 할 곳과 쓰면 안 되는 곳이 있어요.

## 기초 다지기
?> RPC
RPC(Remote Procedure Call)는 **다른 컴퓨터에 있는 함수를 내 컴퓨터에서 호출하는 것**이에요. 멀티플레이에서 "서버야, 나 총 쐈어"를 전달하거나, 서버가 "모두 이 폭발 이펙트(Effect)를 재생해"라고 알릴 때 써요.

언리얼에서는 함수 선언에 `UFUNCTION(Server)` 같은 지정자를 붙이면, 호출할 때 엔진이 자동으로 네트워크 메시지로 바꿔 보내 줘요.
?>

?> 소유자
액터에는 **소유자**(Owner)가 있을 수 있어요. 플레이어 컨트롤러(Controller)가 폰을 소유하고, 폰이 자기 무기를 소유해요. 소유자를 따라 올라가면 그 액터가 어느 플레이어의 것인지 알 수 있어요.

레벨에 놓인 문이나 상자는 어느 플레이어의 것도 아니에요. 이 구분이 RPC를 보낼 수 있는지를 정해요.
?>

## 핵심 아이디어
*> RPC는 세 종류이고 방향이 정해져 있다. Server RPC는 클라이언트(Client)가 불러 서버에서 실행되는 요청이다. Client RPC는 서버가 불러 그 액터를 소유한 클라이언트 한 곳에서 실행된다. NetMulticast RPC는 서버가 불러 서버와 모든 클라이언트에서 실행된다. 클라이언트는 자기가 소유한 액터로만 서버에 요청할 수 있고, 서버는 받은 요청을 믿지 않고 검증한다. RPC는 한 번 일어나는 사건에 쓰고, 계속 유지되는 상태는 리플리케이션(Replication)에 맡긴다.

```diagram
{"t":"table","head":["종류","누가 부르나","어디서 실행되나","예"],"rows":[["Server","클라이언트","서버","사격·줍기 요청"],["Client","서버","소유한 클라이언트 한 곳","히트 마커, 개인 알림"],["NetMulticast","서버","서버 + 관련 클라이언트 모두","폭발 이펙트·사운드"]],"cap":"방향이 정해져 있다. 클라이언트끼리 직접 부르는 RPC는 없다"}
```

```diagram
{"t":"steps","frames":[
{"t":"seq","a":["내 클라이언트","서버","다른 클라이언트들"],"m":[[0,1,"Server_Fire() — 쏘겠다고 요청"]],"note":"클라이언트는 '쐈다'가 아니라 '쏘겠다'는 요청만 보내요. 맞았는지 판단하지 않아요."},
{"t":"seq","a":["내 클라이언트","서버","다른 클라이언트들"],"m":[[0,1,"Server_Fire()"],[1,1,"탄약 확인, 명중 판정, 데미지 적용"]],"note":"서버(Authority)가 탄약이 있는지, 실제로 맞았는지 판정해요. 조작된 요청도 여기서 걸러요."},
{"t":"seq","a":["내 클라이언트","서버","다른 클라이언트들"],"m":[[0,1,"Server_Fire()"],[1,1,"판정"],[1,0,"Client_ShowHitMarker() — 나에게만"]],"note":"맞았으면 쏜 사람에게만 히트 마커를 보여 줘요(Client RPC)."},
{"t":"seq","a":["내 클라이언트","서버","다른 클라이언트들"],"m":[[0,1,"Server_Fire()"],[1,1,"판정"],[1,0,"Client_ShowHitMarker()"],[1,2,"Multicast_PlayFireFX() — 모두에게"]],"note":"총구 섬광과 총소리는 모두가 봐야 하니 Multicast로 보내요. 체력 같은 '계속 유지되는 값'은 RPC가 아니라 리플리케이션 변수로 동기화해요."}
],"cap":"클라이언트는 요청, 서버는 판정, 결과 연출은 필요한 대상에게만"}
```

## 먼저 예측해 보기
```quiz
{"q":"상자를 열었을 때 모든 플레이어에게 '상자 열림' 상태가 보여야 하고, 나중에 접속한 사람에게도 열린 상태로 보여야 한다. Multicast RPC로 충분할까?","a":"**부족해요.** Multicast는 그 순간 접속해 있는 사람에게만 가요. '열림'은 계속 유지되는 상태라 **리플리케이션 변수**(예: bIsOpen + OnRep)로 동기화해야 나중에 온 사람도 열린 상자를 봐요."}
```

## 코드로 옮기기
"어디서 불렀고 누가 소유했나"에 따라 RPC가 **어느 컴퓨터에서 실행되는지**를 규칙 그대로 옮겨 봐요.

```cpp
#include <bits/stdc++.h>
using namespace std;

enum class Kind { Server, Client, Multicast };

// 컴퓨터 번호: 0은 서버, 1 이상은 클라이언트.  owner: 이 액터를 소유한 클라이언트 (0이면 어느 클라이언트의 것도 아님)
vector<int> RunsOn(Kind k, int caller, int owner, int clientCount) {
    switch (k) {
    case Kind::Server:
        if (caller == 0) return {0};                                   // 서버에서 부르면 그냥 서버에서 실행
        return caller == owner ? vector<int>{0} : vector<int>{};       // 소유한 클라이언트만 보낼 수 있다. 아니면 버려진다
    case Kind::Client:
        if (caller != 0) return {caller};                              // 클라이언트에서 부르면 자기 컴퓨터에서만 실행
        return {owner};                                                // 서버에서 부르면 소유한 클라이언트로 (없으면 0 = 서버)
    case Kind::Multicast:
        if (caller != 0) return {caller};                              // 클라이언트에서 부르면 자기 컴퓨터에서만 실행
        break;
    }
    vector<int> all;                                                   // 서버에서 부른 멀티캐스트: 서버와 모든 클라이언트
    for (int i = 0; i <= clientCount; ++i) all.push_back(i);
    return all;
}

string Show(const vector<int>& v) { if (v.empty()) return "-"; string s; for (int m : v) s += to_string(m); return s; }

int main() {
    cout << Show(RunsOn(Kind::Server, 1, 1, 2)) << ' '       // 1번이 자기 캐릭터로 서버에 요청
         << Show(RunsOn(Kind::Server, 2, 1, 2)) << ' '       // 2번이 1번의 캐릭터로 서버에 요청
         << Show(RunsOn(Kind::Server, 1, 0, 2)) << ' '       // 1번이 레벨의 문(주인 없음)으로 서버에 요청
         << Show(RunsOn(Kind::Client, 0, 2, 2)) << ' '       // 서버가 2번 소유의 액터로 Client RPC
         << Show(RunsOn(Kind::Multicast, 0, 1, 2)) << ' '    // 서버가 멀티캐스트
         << Show(RunsOn(Kind::Multicast, 1, 1, 2)) << '\n';  // 클라이언트가 멀티캐스트
}
// 출력: 0 - - 2 012 1
```

## 코드 한 줄씩 읽기
1. 첫 `0` : 내가 소유한 캐릭터에서 부른 Server RPC는 서버(0번)에서 실행돼요. 정상적인 경우예요.
2. 두 번째 `-` : 남의 캐릭터로는 서버에 요청할 수 없어요. **오류 없이 조용히 버려져요.**
3. 세 번째 `-` : 레벨에 놓인 문은 주인이 없어요. 문 액터에 Server RPC를 만들어 클라이언트에서 불러도 버려져요. 멀티플레이를 처음 만들 때 가장 자주 막히는 지점이에요.
4. `2` : Client RPC는 그 액터를 소유한 클라이언트 한 곳으로만 가요.
5. `012` : 서버가 부른 멀티캐스트는 서버 자신과 모든 클라이언트에서 실행돼요.
6. 마지막 `1` : 클라이언트가 멀티캐스트를 부르면 **자기 컴퓨터에서만** 실행돼요. 다른 사람에게 가지 않아요. 모두에게 알리려면 서버에 요청하고, 서버가 멀티캐스트해야 해요.

3번의 해결은 **내가 소유한 액터를 거쳐서** 요청하는 거예요.

```text
// 문이 아니라 캐릭터(내가 소유)에 Server RPC를 둔다
UFUNCTION(Server, Reliable)
void Server_Interact(AActor* Target);

void AMyCharacter::Server_Interact_Implementation(AActor* Target)
{
    // 서버에서 실행된다. 받은 값을 그대로 믿지 않는다
    if (!IsValid(Target)) return;
    if (FVector::DistSquared(GetActorLocation(), Target->GetActorLocation()) > FMath::Square(300.f)) return;   // 닿을 거리인가

    if (ADoor* Door = Cast<ADoor>(Target)) Door->Open();     // 문의 상태는 서버에서 바꾸고, 리플리케이션이 모두에게 전한다
}
```

함수 이름 앞의 `Server_`, `Client_`, `Multicast_`는 엔진이 강제하는 규칙은 아니지만 널리 쓰는 관례예요. 호출하는 자리에서 이 함수가 어느 컴퓨터에서 실행될지 바로 보여요.

## 더 깊이: 사건은 RPC, 상태는 리플리케이션
RPC는 **그 순간 접속해 있는 컴퓨터**에만 가요. 나중에 접속한 사람은 받지 못해요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Client { bool gotRpc = false; bool chestOpen = false; };

int main() {
    bool serverChestOpen = false;
    vector<Client> clients(1);                               // 처음에는 한 명만 접속해 있다

    serverChestOpen = true;                                  // 서버에서 상자가 열렸다
    for (auto& c : clients) c.gotRpc = true;                 // 멀티캐스트 RPC: 지금 접속해 있는 사람에게만 간다

    clients.emplace_back();                                  // 그 뒤에 한 명이 더 접속한다
    for (auto& c : clients) c.chestOpen = serverChestOpen;   // 리플리케이션: 접속하면 현재 상태를 받는다

    cout << clients[0].gotRpc << clients[1].gotRpc << ' ' << clients[0].chestOpen << clients[1].chestOpen << '\n';
}
// 출력: 10 11
```

멀티캐스트로 "상자가 열렸다"를 알리면 나중에 온 사람의 화면에는 닫힌 상자가 보여요(`10`). 복제되는 변수로 두면 나중에 온 사람도 열린 상자를 봐요(`11`).

나중에 접속한 사람만의 문제가 아니에요. 언리얼은 멀리 있는 액터의 정보를 보내지 않아요. 멀리 있다가 가까이 온 플레이어도 그동안의 RPC를 받지 못했어요.

```diagram
{"t":"table","head":["","RPC","리플리케이션 (복제 변수 + OnRep)"],"rows":[["보내는 것","'이 일이 일어났다'","'지금 값은 이것이다'"],["나중에 온 사람","못 받는다","현재 값을 받는다"],["여러 번 바뀌면","부른 횟수만큼 간다","중간 값은 건너뛰고 최신 값만 갈 수 있다"],["어울리는 것","총구 불꽃, 타격음, 채팅 한 줄, 요청","체력, 탄약, 문이 열렸는지, 팀, 점수"],["연출이 필요하면","받은 자리에서 재생","OnRep에서 '값이 바뀌었으니' 재생"]],"cap":"놓쳐도 되는 순간이면 RPC, 놓치면 안 되는 사실이면 리플리케이션"}
```

판단 기준은 이 질문이에요. **"5초 뒤에 접속한 사람도 이것을 알아야 하나?"** 그렇다면 상태예요.

둘을 함께 쓰는 경우도 많아요. 문이 열리는 것은 복제 변수로 두고, 변수가 바뀌었을 때 불리는 `OnRep` 함수에서 열리는 애니메이션과 소리를 재생해요. 나중에 온 사람은 이미 열린 문을 보고, 그 자리에 있던 사람은 열리는 장면을 봐요.

## 더 깊이: 서버는 받은 것을 믿지 않는다
Server RPC의 인자는 **클라이언트가 보낸 값**이에요. 클라이언트 프로그램은 조작될 수 있어요. "데미지 9999를 줬다", "나는 지금 보스 방 안에 있다"를 그대로 받으면 치트가 돼요.

원칙은 클라이언트가 **의도만** 보내고, 서버가 **결과를 계산**하는 거예요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct ServerWeapon {
    int ammo = 3;
    double nextFireTime = 0;
    int accepted = 0, rejected = 0;

    void Server_Fire(double now) {                        // 클라이언트가 보낸 것은 '쏘겠다'는 의도뿐
        if (ammo <= 0 || now < nextFireTime) { ++rejected; return; }   // 탄약과 연사 속도는 서버가 직접 확인한다
        --ammo;
        nextFireTime = now + 0.5;
        ++accepted;                                       // 명중 판정과 데미지 계산도 여기서, 서버의 데이터로
    }
};

int main() {
    ServerWeapon w;
    for (double t : {0.0, 0.1, 0.2, 0.5, 1.0, 1.5}) w.Server_Fire(t);   // 조작된 클라이언트가 연사 속도를 무시하고 보낸다
    cout << w.accepted << ' ' << w.rejected << ' ' << w.ammo << '\n';
}
// 출력: 3 3 0
```

여섯 번 요청했지만 세 번만 받아들였어요. 0.1초와 0.2초의 요청은 연사 속도 위반으로, 마지막은 탄약이 없어서 거부했어요.

```diagram
{"t":"table","head":["보내면 안 되는 것","대신 보낼 것","서버가 하는 일"],"rows":[["\"데미지 50을 줬다\"","\"이 방향으로 쐈다\"","서버의 무기 데이터로 데미지 계산"],["\"아이템 37번을 얻었다\"","\"이 상자를 열겠다\"","상자가 가까운지, 이미 열렸는지 확인하고 보상 결정"],["\"내 위치는 여기다\"","\"이 방향으로 이동 입력\"","서버가 직접 움직여 보고 결과를 확정"],["\"골드 1000으로 구매 완료\"","\"이 상품을 사겠다\"","서버의 골드 잔액과 가격으로 처리"]],"cap":"클라이언트는 '하고 싶다', 서버는 '해도 되는지와 그 결과'"}
```

언리얼에는 검증 함수를 따로 붙이는 방법도 있어요. `UFUNCTION(Server, Reliable, WithValidation)`으로 선언하면 `_Validate` 함수를 함께 구현해요. 이 함수가 false를 돌려주면 엔진이 **그 클라이언트의 접속을 끊어요.** 정상적인 클라이언트라면 절대 보낼 수 없는 값(범위 밖의 인덱스 같은)을 걸러 내는 용도예요. 타이밍 차이로 정상 클라이언트도 보낼 수 있는 요청은 여기서 끊지 말고 구현 함수 안에서 조용히 거부해요.

## 더 깊이: Reliable은 아껴 쓴다
- **Reliable**: 반드시 도착하고 순서도 보장. 아이템 사용, 스킬 시전처럼 빠지면 안 되는 것.
- **Unreliable**: 빠질 수 있음. 자주 보내는 이펙트, 발소리처럼 하나쯤 빠져도 괜찮은 것.

Reliable을 남발하면 하나가 늦을 때 뒤의 것들이 줄줄이 기다려서 지연이 커지고 대역폭도 늘어요.

Reliable RPC는 도착이 확인될 때까지 버퍼(Buffer)에 쌓여요. 이 버퍼에는 한도가 있어요. 매 프레임 Reliable RPC를 보내는 코드가 있으면, 네트워크가 잠깐 나빠졌을 때 버퍼가 넘치고 **접속이 끊겨요.**

```diagram
{"t":"table","head":["상황","선택"],"rows":[["스킬 사용, 아이템 줍기, 채팅","Reliable. 빠지면 게임이 어긋난다"],["총구 불꽃, 발소리, 피격 이펙트","Unreliable. 하나쯤 빠져도 다음 것이 온다"],["매 프레임 보내는 조준 방향","Unreliable. 또는 RPC 대신 복제 변수"],["Tick 안에서 부르는 RPC","Reliable이면 안 된다. 보내는 빈도부터 줄인다"]],"cap":"'빠지면 안 되나'와 '얼마나 자주 보내나'를 함께 본다"}
```

순서에 관해서도 알아 둘 점이 있어요. 같은 액터의 Reliable RPC끼리는 보낸 순서대로 도착해요. 하지만 **RPC와 복제 변수 사이의 순서는 약속되지 않아요.** 서버에서 변수를 바꾸고 바로 RPC를 보내도, 클라이언트에는 RPC가 먼저 도착해서 변수가 아직 옛 값일 수 있어요.

RPC가 실행될 때 필요한 값은 **RPC의 인자로 함께** 보내거나, 아예 그 처리를 변수의 `OnRep`으로 옮겨요.

## 더 깊이: 지켜야 할 규칙
- **Server RPC는 클라이언트(Client)가 '소유한' 액터(Actor)에서만** 보낼 수 있어요(자기 캐릭터, PlayerController 등). 맵에 놓인 문에서 직접 부르면 무시돼요. 보통 캐릭터나 컨트롤러(Controller)를 거쳐서 요청해요.
- 서버는 받은 값을 **믿지 말고 검증**해요. "내 위치는 여기야", "데미지 9999"를 그대로 받으면 치트에 뚫려요.
- **상태는 RPC 말고 리플리케이션(Replication)**으로. 체력·탄약처럼 계속 유지되는 값은 UPROPERTY(Replicated)로 두면 늦게 접속한 사람도 올바른 값을 받아요.

선언과 구현의 모양은 이래요.

```text
// 헤더
UFUNCTION(Server, Reliable)
void Server_Fire(FVector_NetQuantize AimPoint);        // 클라이언트 → 서버

UFUNCTION(Client, Reliable)
void Client_ShowHitMarker();                           // 서버 → 쏜 사람에게만

UFUNCTION(NetMulticast, Unreliable)
void Multicast_PlayMuzzleFlash();                      // 서버 → 모두 (연출)

// 구현: 이름 뒤에 _Implementation을 붙인다
void AWeapon::Server_Fire_Implementation(FVector_NetQuantize AimPoint) { /* 서버에서 실행 */ }
```

호출은 그냥 `Server_Fire(AimPoint);`예요. `_Implementation`은 엔진이 도착한 쪽에서 불러요.

멀티캐스트에는 함정이 하나 있어요. 조종하는 플레이어는 반응을 빨리 보려고 버튼을 누르는 즉시 **자기 화면에서 먼저** 이펙트를 재생해요. 그 뒤 서버의 멀티캐스트가 도착하면 또 재생돼요. 이펙트가 두 번 나와요. 멀티캐스트를 받은 쪽에서 "내가 조종하는 캐릭터면 이미 재생했으니 건너뛴다"를 확인해요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["증상","원인"],"rows":[["Server RPC를 불렀는데 서버에서 실행되지 않는다","내가 소유하지 않은 액터에서 불렀다. 캐릭터나 컨트롤러를 거쳐 요청한다"],["나중에 들어온 플레이어에게만 문이 닫혀 보인다","상태를 멀티캐스트로 보냈다. 복제 변수로 바꾼다"],["가끔 접속이 끊긴다","Reliable RPC를 너무 자주 보낸다"],["이펙트가 두 번 나온다","로컬에서 먼저 재생하고 멀티캐스트로 또 받았다"],["RPC가 왔는데 변수 값이 옛날 것이다","RPC와 리플리케이션의 도착 순서는 약속되지 않는다"],["다른 플레이어의 화면에 내 히트 마커가 뜬다","Client RPC로 보낼 것을 멀티캐스트로 보냈다"]],"cap":"RPC 문제는 대부분 '누가 불렀고, 누가 소유했고, 어디서 실행됐나'로 풀린다"}
```

## 흔한 오해
!> 오해: "RPC는 어느 액터에서든 부를 수 있다." → 클라이언트가 서버로 보내는 RPC는 그 클라이언트가 소유한 액터에서만 가능해요. 아니면 경고도 없이 버려져요.

!> 오해: "멀티캐스트로 알리면 모두가 같은 상태가 된다." → 그 순간 접속해 있고, 그 액터의 정보를 받고 있던 사람만 받아요. 유지되어야 하는 사실은 복제 변수로 보내요.

!> 오해: "Reliable로 해 두면 안전하다." → 버퍼가 넘치면 접속이 끊기고, 하나가 늦으면 뒤의 것이 모두 기다려요. 놓쳐도 되는 것은 Unreliable이 더 안전해요.

## 마무리 퀴즈
```quiz
{"q":"[개념] 세 종류의 RPC는 각각 누가 호출하고 어디서 실행되나?","a":"**Server RPC**는 소유 클라이언트가 호출하고 **서버**에서 실행돼요. **Client RPC**는 서버가 호출하고 그 액터를 **소유한 클라이언트** 한 곳에서 실행돼요. **NetMulticast RPC**는 서버가 호출하고 **서버와 모든 클라이언트**에서 실행돼요."}
```

```quiz
{"q":"[적용] 레벨에 놓인 레버 액터에 Server_Pull() RPC를 만들고 클라이언트에서 호출했더니 서버에서 아무 일도 일어나지 않는다. 왜 그런가? 어떻게 구조를 바꾸나?","a":"레버는 어느 클라이언트의 소유도 아니라서 클라이언트가 호출한 Server RPC가 **버려져요.** 플레이어가 소유한 **캐릭터나 플레이어 컨트롤러에 Server_Interact(대상)** RPC를 두고, 서버에서 거리와 유효성을 검증한 뒤 레버의 함수를 호출해요. 레버의 상태는 복제 변수로 모두에게 전해요."}
```

```quiz
{"q":"[적용] 점령 지역의 주인이 바뀔 때 깃발 색을 바꾸려고 Multicast_SetFlagColor(팀)을 썼다. 어떤 플레이어에게 문제가 생기고, 어떻게 고치나?","a":"점령 **이후에 접속한 플레이어**와, 그 순간 지역에서 멀리 있어 정보를 받지 않던 플레이어에게는 옛 색으로 보여요. 주인 팀을 **복제 변수**로 두고 `OnRep`에서 깃발 색을 바꾸면, 언제 오든 현재 주인의 색을 보게 돼요. 바뀌는 순간의 연출도 OnRep에서 재생해요."}
```

```quiz
{"q":"[면접] 언리얼의 RPC 종류와 사용 시 주의점을 설명해 주세요.","a":"**Server**(클라이언트 → 서버 요청), **Client**(서버 → 소유 클라이언트), **NetMulticast**(서버 → 서버와 모든 클라이언트) 세 종류가 있어요. Server RPC는 **클라이언트가 소유한 액터**에서만 보낼 수 있고, 서버는 받은 인자를 신뢰하지 말고 **검증**해야 해요. **Reliable**은 도착과 순서를 보장하지만 남발하면 버퍼가 넘쳐 연결이 끊길 수 있어 빠지면 안 되는 호출에만 쓰고, 연출은 Unreliable로 보내요. RPC는 그 순간의 사건 전달용이고, 지속되는 상태는 **리플리케이션 변수**로 동기화해야 나중에 접속하거나 관련성이 생긴 클라이언트도 올바른 상태를 받아요."}
```

```quiz
{"q":"[꼬리 질문] 같은 정보를 RPC로 보낼지 리플리케이션으로 보낼지는 어떻게 정하나요?","a":"**일시적인 사건인지 유지되는 상태인지**로 정해요. 총구 화염이나 효과음처럼 그 순간에만 의미 있고 놓쳐도 되는 것은 RPC로, 체력 · 문 열림 · 점수처럼 나중에 접속한 플레이어도 알아야 하는 것은 복제 변수로 보내요. 상태 변화에 연출이 따라야 하면 RepNotify(OnRep)에서 재생해요. 리플리케이션은 중간 값을 건너뛰고 최신 값만 보낼 수 있으므로, 매번의 변화가 모두 전달되어야 하는 경우에는 RPC가 맞아요."}
```

## 한 줄 정리
Server(소유 클라이언트 → 서버 요청), Client(서버 → 소유 클라이언트), NetMulticast(서버 → 모두). 클라이언트는 의도만 보내고 서버가 검증해서 판정한다. 사건은 RPC로, 유지되는 상태는 리플리케이션으로.

## 면접에서 30초로 말하기
> RPC는 다른 머신에서 함수를 실행시키는 기능으로 Server, Client, NetMulticast 세 종류가 있습니다. Server RPC는 클라이언트가 소유한 액터에서 서버로 요청을 보내고, Client RPC는 서버가 소유 클라이언트에게, NetMulticast는 서버가 모든 클라이언트에게 실행시킵니다. 서버는 클라이언트가 보낸 값을 검증해야 하고, Reliable은 꼭 필요한 호출에만 씁니다. RPC는 순간적인 이벤트에 쓰고, 체력처럼 유지되는 상태는 리플리케이션으로 동기화합니다.

## 다음에 볼 강의
- [[ue:리플리케이션]] — 상태를 맡기는 쪽
- [[ue:NetRole]] — 지금 코드가 어느 역할에서 도는지
- [[net:서버 권위 모델]] — 검증의 이유
- [[net:신뢰성 있는 UDP]] — Reliable의 밑바닥
- [[ue:GAS]] — 능력의 요청 · 예측 · 확정을 엔진이 해 주는 틀
