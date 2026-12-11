@@@ ue|게임플레이 프레임워크
```meta
{"lv":2,"min":45,"goals":["GameInstance · GameMode · GameState · PlayerController · PlayerState · Pawn · HUD가 각각 무엇을 맡는지 설명할 수 있다","각 클래스가 서버와 클라이언트 중 어디에 존재하는지 표로 그리고, 그 때문에 생기는 null 접근 버그를 진단할 수 있다","어떤 데이터를 어느 클래스에 둬야 하는지 '누가 알아야 하나'와 '언제까지 살아야 하나'로 판단할 수 있다","컨트롤러와 폰이 분리된 이유를 리스폰 · 탈것 · AI의 관점에서 말할 수 있다","플레이어 접속부터 빙의까지의 순서와, 클라이언트에서 초기화 순서가 어긋나는 문제를 설명할 수 있다"],"pre":["[[ue:액터 라이프사이클]] — 액터가 생성되고 BeginPlay가 불리기까지","[[net:서버 권위 모델]] — 서버가 진짜 상태를 갖고 클라이언트는 복사본을 본다는 것","[[ue:NetRole]] — 같은 액터가 서버와 클라이언트에서 다른 역할을 갖는다는 것"]}
```

## 이야기로 시작
데스매치 게임을 만들어요. 필요한 것들을 적어 보니 이래요.

- 플레이어의 킬 수
- 남은 경기 시간
- "20킬을 먼저 달성하면 승리"라는 규칙
- 플레이어의 체력
- 점수판 UI
- 고른 캐릭터 스킨

전부 캐릭터 클래스에 넣었어요. 혼자 테스트할 땐 잘 돌아가요. 그러다 문제가 하나씩 나와요.

- 죽었다 부활하면 **킬 수가 0**이 돼요. 캐릭터 객체가 새로 만들어졌으니까요.
- 멀티플레이로 돌리니 클라이언트(Client)에서 승리 규칙을 읽는 코드가 **null 크래시(Crash)**를 내요.
- 다른 플레이어의 킬 수를 점수판에 띄우려는데 그 플레이어의 컨트롤러(Controller)를 **찾을 수 없어요.**
- 다음 맵으로 넘어가니 **스킨이 기본값**으로 돌아가요.

언리얼에는 이 데이터들이 각각 살아야 할 자리가 정해져 있어요. 그 자리들의 모음이 게임플레이 프레임워크(Gameplay Framework)예요. 자리를 잘못 고르면 위 문제들이 그대로 생겨요.

## 기초 다지기
?> 프레임워크가 뭐예요?
"이런 종류의 일은 이 자리에서 하세요"라고 **뼈대를 미리 짜 둔 것**이에요. Framework는 '뼈대, 틀'이라는 뜻이에요.

집을 지을 때 주방, 침실, 화장실의 위치가 잡혀 있으면 가구를 어디 둘지 고민이 줄어요. 언리얼은 게임에 공통으로 필요한 역할(규칙, 점수, 조종, 몸)마다 클래스를 만들어 두고, 엔진이 정해진 시점에 알아서 생성해 줘요.
?>

?> 서버와 클라이언트가 왜 나와요?
멀티플레이 게임은 컴퓨터 여러 대가 같은 게임을 돌려요. 그중 한 대가 **서버**예요. 진짜 게임 상태를 가지고 규칙을 판정해요. 나머지는 **클라이언트**예요. 서버가 보내 주는 상태를 받아 화면에 그려요.

중요한 건 **모든 객체가 모든 컴퓨터에 있지는 않다**는 점이에요. 서버에만 있는 것, 모두에게 있는 것, 한 사람에게만 있는 것이 있어요. 이 강의의 절반이 이 구분이에요.
?>

?> 싱글 플레이 게임이면 몰라도 되나요?
싱글 플레이에서도 같은 클래스들이 만들어져요. 한 컴퓨터가 서버이자 클라이언트 역할을 동시에 해요.

구분 없이 짜도 당장은 돌아가요. 하지만 "죽으면 킬 수가 사라진다", "맵을 넘기면 데이터가 날아간다"는 싱글에서도 똑같이 생겨요. 그리고 나중에 멀티플레이를 붙이려 할 때 전부 다시 짜야 해요.
?>

## 핵심 아이디어
*> 게임플레이 프레임워크는 게임의 데이터와 로직을 두 가지 질문으로 나눠 담는 클래스 묶음이다. 첫째, 누가 알아야 하나(서버만 / 모두 / 본인만). 둘째, 언제까지 살아야 하나(몸이 살아 있는 동안 / 접속해 있는 동안 / 이 레벨 동안 / 게임을 켜 둔 동안). 이 두 답이 같은 것끼리 한 클래스에 모인다.

```diagram
{"t":"table","head":["클래스","한 줄 역할","비유","담는 것의 예"],"rows":[["GameInstance","게임을 켜서 끌 때까지 유지되는 관리자","건물 관리인","고른 스킨, 옵션, 로그인 정보, 레벨 사이에 넘길 데이터"],["GameMode","규칙과 심판","심판","승리 조건, 스폰 규칙, 라운드 진행, 누가 접속할 수 있나"],["GameState","모두가 봐야 하는 경기 상황","전광판","남은 시간, 팀 점수, 현재 라운드, 접속한 플레이어 목록"],["PlayerController","플레이어의 의지 (입력 → 명령)","선수의 두뇌","입력 처리, 카메라, 조종 중인 폰, 내 화면의 UI 관리"],["PlayerState","플레이어의 공개 프로필","등번호와 기록","닉네임, 킬 · 데스, 핑, 소속 팀"],["Pawn / Character","세상 속의 몸","선수의 몸","위치, 체력, 이동, 애니메이션, 충돌"],["HUD · 위젯","내 화면에만 그리는 것","내 모니터","체력바, 조준점, 점수판 창"]],"cap":"규칙 · 전광판 · 두뇌 · 프로필 · 몸 · 화면"}
```

## 손으로 따라 하기
전용 서버 한 대에 A, B, C 세 명이 접속했어요. 각 컴퓨터에 어떤 객체가 몇 개 있는지 세어 봐요.

```diagram
{"t":"steps","frames":[
{"t":"table","head":["클래스","서버","A의 PC","B의 PC","C의 PC"],"rows":[["GameMode","1","없음","없음","없음"]],"hl":[[0,2],[0,3],[0,4]],"note":"**GameMode는 서버에만** 있어요. 클라이언트에는 아예 생성되지 않아요. 규칙을 클라이언트가 볼 필요도, 바꿀 수도 없게 하기 위해서예요. 클라이언트에서 GameMode를 가져오면 null이에요."},
{"t":"table","head":["클래스","서버","A의 PC","B의 PC","C의 PC"],"rows":[["GameMode","1","없음","없음","없음"],["GameState","1","1","1","1"]],"hl":[[1,1],[1,2],[1,3],[1,4]],"note":"**GameState는 모두에게** 하나씩 있어요. 서버의 것이 원본이고 클라이언트의 것은 복제본이에요. 남은 시간처럼 모두가 봐야 하는 값을 여기 둬요."},
{"t":"table","head":["클래스","서버","A의 PC","B의 PC","C의 PC"],"rows":[["GameMode","1","없음","없음","없음"],["GameState","1","1","1","1"],["PlayerController","3 (A · B · C)","1 (A 것만)","1 (B 것만)","1 (C 것만)"]],"hl":[[2,2],[2,3],[2,4]],"note":"**PlayerController는 서버와 본인에게만** 있어요. A의 PC에는 A의 컨트롤러뿐이에요. B와 C의 컨트롤러는 A의 컴퓨터에 존재하지 않아요. 다른 사람의 입력과 카메라를 알 필요가 없으니까요."},
{"t":"table","head":["클래스","서버","A의 PC","B의 PC","C의 PC"],"rows":[["GameMode","1","없음","없음","없음"],["GameState","1","1","1","1"],["PlayerController","3","1 (A 것만)","1 (B 것만)","1 (C 것만)"],["PlayerState","3","3","3","3"],["Pawn","3","3","3","3"]],"hl":[[3,2],[4,2]],"note":"**PlayerState와 Pawn은 모두에게** 전부 있어요. 다른 플레이어의 몸이 보여야 하고, 닉네임과 킬 수도 점수판에 보여야 하니까요."},
{"t":"table","head":["클래스","서버","A의 PC","B의 PC","C의 PC"],"rows":[["GameMode","1","없음","없음","없음"],["GameState","1","1","1","1"],["PlayerController","3","1","1","1"],["PlayerState","3","3","3","3"],["Pawn","3","3","3","3"],["HUD · 위젯","없음","1","1","1"]],"hl":[[5,1]],"note":"**HUD와 위젯은 본인 화면에만** 있어요. 전용 서버에는 화면이 없으니 UI도 없어요. 서버에서 도는 코드가 위젯을 건드리면 null이에요."}
],"cap":"이 표를 외우면 멀티플레이 null 크래시의 절반이 사라진다"}
```

## 먼저 예측해 보기
```quiz
{"q":"A의 클라이언트에서 점수판을 만들고 있다. 모든 플레이어의 킬 수를 띄우려면 어디서 읽어야 할까? (1) 각 플레이어의 PlayerController (2) 각 플레이어의 PlayerState (3) GameMode","a":"**(2) PlayerState**예요. PlayerController는 A의 컴퓨터에 A 것 하나뿐이라 B와 C의 컨트롤러는 찾을 수 없어요. GameMode는 서버에만 있어서 클라이언트에서는 null이에요. PlayerState는 모든 플레이어 것이 모든 클라이언트에 복제돼 있고, GameState의 플레이어 목록(PlayerArray)으로 전부 훑을 수 있어요."}
```

## 코드로 옮기기
"어디에 몇 개 있나"를 규칙 표에서 계산해요. 위의 손 계산과 같은 결과가 나오는지 확인해요.

```cpp
#include <bits/stdc++.h>
using namespace std;

// 클래스마다 '어느 컴퓨터에 존재하는가'의 규칙
enum Where { ServerOnly, Everyone, OwnerAndServer, OwnerOnly };
struct Rule { string name; Where where; bool perPlayer; };

int main() {
    vector<Rule> rules = {
        {"GameMode", ServerOnly, false},              // 규칙. 서버에만
        {"GameState", Everyone, false},               // 경기 전체 상태. 모두에게
        {"PlayerController", OwnerAndServer, true},   // 플레이어의 의지. 본인과 서버에만
        {"PlayerState", Everyone, true},              // 플레이어의 공개 정보. 모두에게
        {"Pawn", Everyone, true},                     // 몸. 모두에게
        {"HUD", OwnerOnly, true},                     // 화면 UI. 본인에게만
    };
    const int PLAYERS = 3;                            // 전용 서버 1대 + 클라이언트 3대

    cout << "서버:";
    for (auto& r : rules) {
        int n = r.where == OwnerOnly ? 0 : (r.perPlayer ? PLAYERS : 1);
        cout << ' ' << n;
    }
    cout << " | 클라이언트 한 대:";
    for (auto& r : rules) {
        int n = 0;
        if (r.where == Everyone) n = r.perPlayer ? PLAYERS : 1;              // 모든 플레이어 것이 다 보인다
        else if (r.where == OwnerAndServer || r.where == OwnerOnly) n = 1;   // 내 것 하나만
        cout << ' ' << n;
    }
    cout << '\n';
}
// 출력: 서버: 1 1 3 3 3 0 | 클라이언트 한 대: 0 1 1 3 3 1
```

## 코드 한 줄씩 읽기
1. `enum Where` : 존재 범위는 네 가지예요. 서버에만, 모두에게, 주인과 서버에만, 주인에게만.
2. `{"GameMode", ServerOnly, false}` : 서버에 하나. 클라이언트 줄의 첫 숫자가 0인 이유예요.
3. `{"PlayerController", OwnerAndServer, true}` : 플레이어마다 하나씩인데, 서버에는 전부(3) 있고 클라이언트에는 자기 것(1)만 있어요.
4. `{"PlayerState", Everyone, true}` : 플레이어마다 하나씩이고 모두에게 전부 있어요. 서버 3, 클라이언트 3이에요.
5. `{"HUD", OwnerOnly, true}` : 전용 서버에는 0, 클라이언트에는 자기 것 1이에요.

실제 코드에서 이 표는 이런 식으로 나타나요.

```text
// 클라이언트에서 실행되면 nullptr. GameMode는 서버에만 있다
AMyGameMode* GM = GetWorld()->GetAuthGameMode<AMyGameMode>();

// 어디서든 유효. 모두에게 복제된다
AMyGameState* GS = GetWorld()->GetGameState<AMyGameState>();

// 모든 플레이어의 공개 정보 훑기 (클라이언트에서도 가능)
for (APlayerState* PS : GS->PlayerArray) { /* PS->GetPlayerName(), 킬 수 … */ }
```

## 더 깊이: 두뇌와 몸을 나눈 이유
컨트롤러와 폰을 왜 굳이 두 클래스로 나눴을까요? 하나로 합치면 더 간단할 텐데요.

몸은 **바뀌거나 사라지는 것**이고, 플레이어는 **계속 있는 것**이기 때문이에요.

- **죽음과 부활**: 캐릭터가 죽으면 그 액터(Actor)는 파괴되고, 부활하면 새 액터가 만들어져요. 플레이어의 입력 설정, 카메라, 점수가 몸과 함께 사라지면 안 돼요.
- **탈것**: 차에 타면 컨트롤러는 캐릭터에서 나와 차를 조종해요. 내리면 다시 캐릭터로 돌아가요. 컨트롤러가 폰을 조종하기 시작하는 것을 빙의(Possess)라고 해요.
- **관전**: 죽은 뒤 다른 플레이어를 구경할 때는 몸이 없거나 관전용 폰을 써요.
- **AI와의 공유**: 같은 캐릭터 클래스를 플레이어 컨트롤러가 조종하면 플레이어 캐릭터, AI 컨트롤러가 조종하면 적이에요. 몸의 코드(이동, 공격, 피격)를 한 번만 짜면 돼요. [[game:커맨드 패턴]]에서 본 "명령을 만드는 쪽과 실행하는 쪽의 분리"예요.

같은 이유로 프로필(PlayerState)도 몸과 분리돼 있어요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Pawn { int hp = 100; int killsInPawn = 0; };             // 몸: 죽으면 파괴되고 새로 만들어진다
struct PlayerState { string name; int kills = 0; };             // 플레이어 정보: 접속해 있는 동안 유지
struct PlayerController {
    PlayerState state{"Mina"};
    unique_ptr<Pawn> pawn = make_unique<Pawn>();                // 지금 조종(빙의) 중인 몸
    void Respawn() { pawn = make_unique<Pawn>(); }              // 옛 몸은 사라지고 새 몸에 빙의
};

int main() {
    PlayerController pc;
    for (int i = 0; i < 3; ++i) { ++pc.pawn->killsInPawn; ++pc.state.kills; }   // 3킬
    pc.pawn->hp = 0;                                                            // 사망
    pc.Respawn();
    ++pc.pawn->killsInPawn; ++pc.state.kills;                                   // 부활 후 1킬
    cout << pc.pawn->hp << ' ' << pc.pawn->killsInPawn << ' ' << pc.state.kills << ' ' << pc.state.name << '\n';
}
// 출력: 100 1 4 Mina
```

부활한 몸의 체력은 100으로 돌아왔어요. 원하는 동작이에요. 몸에 저장한 킬 수는 1(부활 후의 1킬만)이고, PlayerState에 저장한 킬 수는 4예요.

**"죽으면 초기화돼야 하는 것은 몸에, 죽어도 남아야 하는 것은 PlayerState에"**가 규칙이에요. 체력, 탄약, 버프는 몸에. 킬 수, 팀, 닉네임은 PlayerState에.

그러면 PlayerController와 PlayerState는 왜 또 나뉠까요? 앞의 표가 답이에요. 컨트롤러는 **본인과 서버에만** 있고, PlayerState는 **모두에게** 있어요. 다른 사람이 봐야 하는 정보(킬 수)는 PlayerState에, 본인만 알면 되는 것(입력 설정, 카메라, 내 UI)은 컨트롤러에 둬요.

## 더 깊이: 어디에 둘지 정하는 법
새 데이터가 생기면 두 가지를 물어요.

```diagram
{"t":"table","head":["데이터","누가 알아야 하나","언제까지 살아야 하나","자리"],"rows":[["체력, 탄약","모두 (적의 체력바를 보여 준다면)","몸이 살아 있는 동안","Pawn / Character"],["킬 · 데스, 닉네임, 팀","모두","접속해 있는 동안","PlayerState"],["남은 시간, 팀 점수, 라운드","모두","이 경기 동안","GameState"],["승리 조건, 스폰 위치 선정, 다음 라운드 시작","서버만","이 경기 동안","GameMode"],["입력 매핑, 카메라, 열려 있는 메뉴","본인만","접속해 있는 동안","PlayerController"],["내 인벤토리 (남에게 안 보임)","본인과 서버","접속해 있는 동안","PlayerState 또는 Controller에 두고 '주인에게만' 복제"],["고른 스킨, 그래픽 옵션, 계정 정보","본인만","게임을 끌 때까지","GameInstance (또는 그 서브시스템)"],["체력바, 조준점","본인 화면","화면에 떠 있는 동안","위젯"],["마피아 게임의 '누가 마피아인가'","서버와 본인만","이 경기 동안","GameMode에 원본, 각자에게 '주인에게만' 복제"]],"cap":"'누가 알아야 하나'와 '언제까지 살아야 하나'가 자리를 정한다"}
```

마지막 줄이 보안과 연결돼요. 모두에게 복제되는 곳(GameState, PlayerState)에 비밀 정보를 두면, 화면에 안 띄워도 **클라이언트 메모리에는 이미 들어와 있어요.** 치트 프로그램이 읽을 수 있어요. 남이 알면 안 되는 정보는 서버에만 두거나 주인에게만 복제해요. GameMode가 서버에만 있다는 사실이 여기서 장점이 돼요.

로직도 같은 기준으로 나뉘어요. "점수를 올린다"는 서버의 GameMode가 판정하고, 결과 숫자는 GameState와 PlayerState에 적혀 모두에게 복제되고, 각자의 위젯(Widget)이 그 숫자를 읽어 그려요.

## 더 깊이: 레벨을 넘어갈 때
맵을 이동하면 월드가 통째로 파괴되고 새로 만들어져요. 월드에 속한 액터는 전부 사라져요. GameMode, GameState, Pawn, 기본적으로는 PlayerController와 PlayerState까지요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct GameInstance { int gold = 0; string selectedSkin = "기본"; };    // 프로그램이 켜져 있는 동안 계속 산다
struct GameMode { int round = 1; };                                      // 레벨마다 새로 만들어진다
struct World {
    GameMode mode;                                                       // 레벨에 속한 것들
    int enemiesAlive = 5;
};

int main() {
    GameInstance instance;
    auto world = make_unique<World>();

    instance.gold += 300; instance.selectedSkin = "황금";
    world->mode.round = 4; world->enemiesAlive = 0;

    world = make_unique<World>();          // 다음 레벨로 이동: 월드와 그 안의 모든 것이 파괴되고 새로 만들어진다

    cout << instance.gold << ' ' << instance.selectedSkin << " | " << world->mode.round << ' ' << world->enemiesAlive << '\n';
}
// 출력: 300 황금 | 1 5
```

GameInstance에 둔 골드와 스킨은 남았고, 월드에 속한 라운드 번호는 1로 돌아갔어요. 처음 이야기의 "맵을 넘기니 스킨이 기본값" 문제는 스킨을 월드 안의 객체에 저장했기 때문이에요.

```diagram
{"t":"table","head":["객체","수명","레벨 이동 후"],"rows":[["GameInstance","프로그램 실행 ~ 종료","그대로 유지"],["GameMode · GameState","레벨 하나","파괴되고 새 레벨의 것으로 새로 생성"],["PlayerController · PlayerState","접속 ~ 접속 종료 (단, 레벨에 묶임)","일반 이동: 새로 생성 / 심리스 트래블: 유지되거나 값이 새 객체로 복사됨"],["Pawn","스폰 ~ 파괴","파괴. 새 레벨에서 다시 스폰"]],"cap":"레벨을 넘어 살아야 하면 GameInstance, 아니면 세이브 파일"}
```

멀티플레이에서 맵을 넘어갈 때 접속을 끊지 않고 이동하는 방식을 심리스 트래블(Seamless Travel)이라고 해요. 이때는 PlayerState의 값(킬 수 등)을 새 레벨의 PlayerState로 넘겨 주는 함수(`CopyProperties`)가 불려요. 넘기고 싶은 값은 이 함수에서 직접 복사해야 해요.

GameInstance에 모든 걸 넣다 보면 그 클래스가 거대해져요. 그래서 요즘은 기능별로 나눈 [[ue:서브시스템]]을 써요. 게임 인스턴스(Instance) 서브시스템(Subsystem)은 GameInstance와 수명이 같고, 엔진이 자동으로 만들어 줘요.

## 더 깊이: 접속부터 빙의까지의 순서
플레이어가 서버에 접속하면 GameMode가 정해진 순서로 일을 해요. 이 순서를 알아야 "이 시점에 저게 아직 없다"는 버그를 피할 수 있어요.

```diagram
{"t":"steps","frames":[
{"t":"flow","s":["PreLogin","Login","PostLogin","RestartPlayer","Possess"],"hl":[0],"note":"**PreLogin**: 접속 요청이 왔어요. 아직 아무 객체도 없어요. 서버가 가득 찼거나 밴된 계정이면 여기서 거절해요."},
{"t":"flow","s":["PreLogin","Login","PostLogin","RestartPlayer","Possess"],"hl":[1],"note":"**Login**: 이 플레이어의 **PlayerController**가 스폰되고 **PlayerState**가 함께 만들어져요. 아직 몸은 없어요."},
{"t":"flow","s":["PreLogin","Login","PostLogin","RestartPlayer","Possess"],"hl":[2],"note":"**PostLogin**: 컨트롤러가 준비됐고 서버에서 클라이언트로 RPC를 보낼 수 있는 첫 시점이에요. 팀 배정이나 환영 메시지를 여기서 해요."},
{"t":"flow","s":["PreLogin","Login","PostLogin","RestartPlayer","Possess"],"hl":[3],"note":"**RestartPlayer**: 스폰 지점(PlayerStart)을 고르고 GameMode에 지정된 기본 폰 클래스로 **Pawn을 스폰**해요. 부활할 때도 이 함수가 다시 불려요."},
{"t":"flow","s":["PreLogin","Login","PostLogin","RestartPlayer","Possess"],"hl":[4],"note":"**Possess**: 컨트롤러가 폰에 빙의해요. 이제 입력이 몸으로 전달돼요. 서버에서 폰의 `PossessedBy`가 불려요."}
],"cap":"두뇌(Controller)와 프로필(PlayerState)이 먼저, 몸(Pawn)이 나중"}
```

이 순서는 **서버에서의** 순서예요. 클라이언트는 사정이 달라요. 클라이언트는 이 객체들을 네트워크로 **따로따로 복제받아요.** 폰이 먼저 도착하고 PlayerState가 나중에 도착할 수도 있어요.

그래서 클라이언트에서 흔한 버그가 이거예요.

```text
void AMyCharacter::BeginPlay()
{
    Super::BeginPlay();
    // 클라이언트에서는 이 시점에 PlayerState가 아직 nullptr일 수 있다
    NameTag->SetText(GetPlayerState()->GetPlayerName());      // 가끔 크래시
}
```

"가끔" 터지는 게 특징이에요. 내 PC에서는 잘 되는데 핑이 높은 환경에서만 터져요. 도착 순서가 네트워크 상태에 달렸기 때문이에요.

해법은 `BeginPlay`에서 한 번에 다 하려 하지 않고, **그 값이 도착했을 때 불리는 함수**에서 처리하는 거예요.

```text
void AMyCharacter::OnRep_PlayerState()        // 클라이언트: PlayerState가 복제돼 도착한 순간
{
    Super::OnRep_PlayerState();
    NameTag->SetText(GetPlayerState()->GetPlayerName());
}
void AMyCharacter::PossessedBy(AController* NewController)    // 서버: 빙의된 순간
{
    Super::PossessedBy(NewController);
    // 서버 쪽 초기화
}
```

싱글 플레이만 테스트하면 이 문제가 절대 안 보여요. 한 컴퓨터에서는 전부 같은 순간에 만들어지니까요. 에디터의 플레이 설정에서 네트워크 지연을 흉내 내는 옵션을 켜고 테스트하면 일찍 잡을 수 있어요.

## 더 깊이: 알아 두면 좋은 나머지
- **GameModeBase와 GameMode**: `AGameModeBase`가 기본이고, `AGameMode`는 여기에 "경기 대기 → 진행 중 → 종료" 같은 매치 상태 흐름을 더한 버전이에요. 이 흐름은 [[game:유한 상태 머신 (FSM)]]이에요. 라운드 기반 게임이 아니면 Base로 충분해요. GameState도 같은 짝이 있어요.
- **AIController**: AI의 두뇌예요. AI는 서버에서만 돌기 때문에 AI 컨트롤러는 **서버에만** 있어요. 클라이언트는 AI가 움직인 결과(폰의 위치)만 복제받아요.
- **맵마다 다른 규칙**: GameMode는 레벨마다 다르게 지정할 수 있어요. 로비 맵은 로비용 GameMode, 전투 맵은 데스매치 GameMode를 써요. GameMode가 "이 게임에서 쓸 폰 · 컨트롤러 · HUD · PlayerState 클래스"도 지정해요.
- **리슨 서버(Listen Server)**: 플레이어 한 명의 PC가 서버를 겸하는 방식이에요. 이 PC에는 GameMode도 있고 HUD도 있어요. "서버면 UI가 없다"고 가정한 코드가 여기서 깨져요. UI는 `IsLocalController()`로 "이 컨트롤러가 이 PC의 플레이어 것인가"를 확인하고 만들어요. [[ue:NetMode]]에서 실행 형태를 다뤄요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["하고 싶은 일","하는 곳"],"rows":[["플레이어가 접속했을 때 팀 배정","GameMode::PostLogin"],["죽은 플레이어를 5초 뒤 부활","GameMode에서 타이머 후 RestartPlayer"],["경기 종료 판정","GameMode (서버)가 판정 → GameState의 값을 바꿈 → 모두에게 복제"],["점수판","위젯이 GameState->PlayerArray의 PlayerState들을 읽음"],["내 체력바","위젯이 내 Pawn(또는 PlayerState)의 델리게이트를 들음"],["입력 받아 이동","PlayerController 또는 Pawn에서 입력 액션에 함수를 묶음"],["탈것 타기","Controller->Possess(Vehicle), 내릴 때 Possess(Character)"],["옵션 · 세이브 · 온라인 세션 관리","GameInstance 서브시스템"]],"cap":"판정은 GameMode, 공개는 GameState · PlayerState, 표시는 위젯"}
```

체력바가 폰의 델리게이트(Delegate)를 듣는다면 리스폰(Respawn) 때 새 폰에 다시 연결해야 해요. [[ue:델리게이트]]에서 다룬 "리스폰한 뒤로 UI가 안 움직인다" 문제예요. 컨트롤러가 빙의 대상이 바뀔 때 UI에 알려 주는 구조가 필요해요.

## 흔한 오해
!> 오해: "GameMode에 게임의 모든 상태를 넣으면 된다." → GameMode는 클라이언트에 없어요. 클라이언트가 봐야 하는 값(남은 시간, 점수)을 GameMode에 두면 클라이언트에서 읽을 방법이 없어요. 판정 로직은 GameMode에, 공개할 결과는 GameState에 둬요.

!> 오해: "GetPlayerController(1)로 두 번째 플레이어를 얻을 수 있다." → 클라이언트에는 자기 컨트롤러 하나만 있어요. 인덱스(Index)는 같은 PC의 로컬 플레이어(화면 분할) 번호예요. 다른 플레이어의 정보는 PlayerState로 접근해요.

!> 오해: "싱글 플레이라서 이 구분은 필요 없다." → 죽으면 사라지는 데이터, 맵을 넘기면 사라지는 데이터 문제는 싱글에서도 같아요. 수명 기준만으로도 자리가 정해져요.

!> 오해: "PlayerState는 PlayerController의 데이터 보관함이다." → 둘은 존재 범위가 달라요. PlayerState는 모두에게 복제되고 컨트롤러는 본인과 서버에만 있어요. PlayerState에 넣은 값은 다른 플레이어의 PC에도 전달돼요.

!> 오해: "BeginPlay에서는 모든 객체가 준비돼 있다." → 클라이언트에서는 폰, 컨트롤러, PlayerState가 각각 따로 복제돼 도착해요. BeginPlay 시점에 아직 null일 수 있어요. 도착 통지(OnRep) 함수에서 처리해요.

## 마무리 퀴즈
```quiz
{"q":"[개념] GameMode와 GameState의 차이는?","a":"**GameMode**는 게임의 규칙과 판정 로직을 담고 **서버에만** 존재해요. **GameState**는 남은 시간, 점수처럼 모든 플레이어가 알아야 하는 경기 상태를 담고 **모든 클라이언트에 복제**돼요. 서버의 GameMode가 판정해서 GameState의 값을 바꾸면 클라이언트들이 그 값을 받아요."}
```

```quiz
{"q":"[적용] 클라이언트의 위젯 코드에서 `GetWorld()->GetAuthGameMode()->GetRemainingTime()`을 불렀더니 크래시가 난다. 원인과 해결은?","a":"GameMode는 서버에만 있어서 클라이언트에서는 `GetAuthGameMode()`가 **nullptr**을 돌려줘요. 남은 시간처럼 클라이언트가 표시해야 하는 값은 **GameState**에 복제되는 속성으로 두고, 위젯은 `GetGameState()`에서 읽어요."}
```

```quiz
{"q":"[적용] 캐릭터 클래스에 Kills 변수를 두고 잘 쓰고 있었는데, 리스폰 기능을 넣자 킬 수가 0이 된다. 어디로 옮기고 왜 그런가?","a":"**PlayerState**로 옮겨요. 캐릭터(Pawn)는 죽으면 파괴되고 부활할 때 새 객체가 만들어져서 그 안의 값이 초기화돼요. PlayerState는 플레이어가 접속해 있는 동안 유지되고 모든 클라이언트에 복제되니, 죽어도 남아야 하고 남에게도 보여야 하는 킬 수에 맞아요."}
```

```quiz
{"q":"[면접] 언리얼의 게임플레이 프레임워크를 설명해 주세요.","a":"게임의 역할별로 나뉜 기본 클래스 구조예요. **GameMode**는 규칙을 담당하며 서버에만 존재하고, **GameState**는 모든 클라이언트에 복제되는 게임 전체 상태예요. **PlayerController**는 입력을 받아 Pawn을 조종하며 소유 클라이언트와 서버에만 있고, **PlayerState**는 닉네임이나 점수 같은 플레이어의 공개 정보로 모두에게 복제되며 Pawn이 죽어도 유지돼요. **Pawn**은 월드에서의 물리적 표현이고, **GameInstance**는 레벨이 바뀌어도 유지돼요."}
```

```quiz
{"q":"[꼬리 질문] 컨트롤러와 폰을 분리한 이유는?","a":"**플레이어의 의지와 몸의 수명이 다르기 때문**이에요. 폰은 죽으면 파괴되고 리스폰 시 새로 만들어지지만 컨트롤러는 유지돼요. 탈것에 타거나 관전할 때처럼 조종 대상을 바꿀 수 있고, 같은 폰 클래스를 PlayerController와 AIController가 모두 조종할 수 있어 몸의 로직을 재사용할 수 있어요."}
```

```quiz
{"q":"[꼬리 질문] 클라이언트의 Pawn::BeginPlay에서 PlayerState가 null인 경우가 있다. 왜 그렇고 어떻게 처리하나?","a":"클라이언트는 Pawn과 PlayerState를 **각각 별도로 복제받기** 때문에 도착 순서가 보장되지 않아요. Pawn의 BeginPlay 시점에 PlayerState가 아직 도착하지 않았을 수 있어요. PlayerState에 의존하는 초기화는 `OnRep_PlayerState`에서 하고, 서버 쪽은 `PossessedBy`에서 해요."}
```

## 한 줄 정리
규칙은 GameMode(서버만), 경기 상황은 GameState(모두), 의지는 PlayerController(본인과 서버), 프로필은 PlayerState(모두, 죽어도 유지), 몸은 Pawn(죽으면 새로), 레벨을 넘는 것은 GameInstance. '누가 알아야 하나'와 '언제까지 살아야 하나'로 자리를 정한다.

## 면접에서 30초로 말하기
> 게임플레이 프레임워크는 게임의 역할을 클래스로 분리한 구조입니다. GameMode는 승리 조건과 스폰(Spawn) 규칙을 담당하며 서버에만 존재하고, GameState는 모든 클라이언트에 복제되는 게임 전체 상태를 가집니다. PlayerController는 입력을 받아 Pawn을 조종하며 소유 클라이언트와 서버에만 있고, PlayerState는 닉네임과 점수처럼 모두에게 보이는 플레이어 정보로 Pawn이 죽어도 유지됩니다. Pawn은 월드에서의 몸이고 GameInstance는 레벨 전환에도 유지됩니다. 데이터를 어디에 둘지는 누가 알아야 하는지와 얼마나 오래 유지돼야 하는지로 결정합니다.

## 다음에 볼 강의
- [[ue:리플리케이션]] — GameState와 PlayerState의 값이 클라이언트로 가는 방법
- [[ue:NetRole]] — 같은 액터의 서버 · 클라이언트 역할
- [[ue:RPC]] — 컨트롤러를 통해 서버에 요청 보내기
- [[ue:서브시스템]] — GameInstance를 기능별로 나누기
- [[ue:액터 라이프사이클]] — BeginPlay 전후의 순서
