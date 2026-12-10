@@@ cpp|빌드 과정 (전처리 · 컴파일 · 링크)
> 먼저 보면 좋은 강의: [[arch:프로세스 메모리 구조]]

## 문제 상황
코드에 빨간 줄 하나 없는데 빌드하면 `LNK2019: 확인할 수 없는 외부 기호`가 떠요. 어디가 틀렸는지 에러 메시지만 봐서는 알 수가 없어요. 이 에러를 이해하려면 **소스 코드가 실행 파일이 되기까지 어떤 단계를 거치는지** 알아야 해요.

## 용어 먼저 짚기
- **선언**: "이런 이름의 함수(변수)가 어딘가 있다"는 알림. `void Attack();`
- **정의**: 실제 몸체. `void Attack() { ... }`
- **번역 단위**: 전처리를 마친 .cpp 파일 하나. 컴파일러(Compiler)는 번역 단위를 **하나씩 따로** 처리해요.
- **목적 파일(.obj)**: .cpp 하나를 기계어로 바꾼 결과. 아직 실행할 수 없는 조각이에요.

## 예시 프로젝트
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

## 세 단계를 한 장씩
```diagram
{"t":"steps","frames":[
{"t":"graph","dir":true,"box":true,"n":[["player.h",70,40],["main.cpp",70,130],["player.cpp",70,220],["main.obj",280,130],["player.obj",280,220],["d3d11.lib",280,300],["game.exe",470,220]],"e":[["player.h","main.cpp","복사"],["player.h","player.cpp","복사"]],"hs":["main.cpp","player.cpp"],"note":"① 전처리: #include는 그 헤더의 내용을 그 자리에 그대로 복사해 붙여요. #define 매크로도 글자 그대로 바뀌어요. 이 결과가 번역 단위예요."},
{"t":"graph","dir":true,"box":true,"n":[["player.h",70,40],["main.cpp",70,130],["player.cpp",70,220],["main.obj",280,130],["player.obj",280,220],["d3d11.lib",280,300],["game.exe",470,220]],"e":[["player.h","main.cpp","복사"],["player.h","player.cpp","복사"],["main.cpp","main.obj","컴파일"],["player.cpp","player.obj","컴파일"]],"hs":["main.obj","player.obj"],"note":"② 컴파일: .cpp마다 따로 기계어로 바꿔 .obj를 만들어요. main.cpp를 컴파일할 때 Attack의 몸체는 없지만 선언이 있으니 통과해요. main.obj에는 'Player::Attack을 어딘가에서 찾아야 함'이라는 빈칸이 남아요."},
{"t":"graph","dir":true,"box":true,"n":[["player.h",70,40],["main.cpp",70,130],["player.cpp",70,220],["main.obj",280,130],["player.obj",280,220],["d3d11.lib",280,300],["game.exe",470,220]],"e":[["player.h","main.cpp","복사"],["player.h","player.cpp","복사"],["main.cpp","main.obj","컴파일"],["player.cpp","player.obj","컴파일"],["main.obj","game.exe","링크"],["player.obj","game.exe"],["d3d11.lib","game.exe"]],"hs":["game.exe"],"note":"③ 링크: 링커가 모든 .obj와 라이브러리(.lib)를 모아, main.obj의 빈칸(Player::Attack)을 player.obj에 있는 실제 주소로 채워요. 빈칸을 못 채우면 LNK2019, 같은 이름이 두 군데 있으면 LNK2005예요."}
],"cap":"컴파일은 파일마다 따로, 링크는 전부 모아서 한 번"}
```

## 그래서 LNK2019는 왜 났을까
컴파일러는 main.cpp만 보고도 문제없다고 했어요. 선언이 있었으니까요. 그런데 링크할 때 Attack의 **정의**를 가진 .obj나 .lib가 없으면 빈칸을 못 채워요. 흔한 원인은 이래요.
- player.cpp가 프로젝트(빌드 목록)에 안 들어감
- 헤더(Header)에 선언만 하고 .cpp에 구현을 안 함, 또는 `Player::`를 빼먹고 `void Attack() {}`로 써서 **다른 함수**를 정의함
- 외부 라이브러리(Library)의 .lib를 링크 설정에 안 넣음(예: D3D11을 쓰는데 d3d11.lib 누락)
- 언리얼: 다른 모듈의 클래스를 쓰는데 Build.cs의 의존 모듈 목록에 안 넣었거나, 그 클래스에 `MODULE_API` 매크로(Macro)가 없음

```diagram
{"t":"table","head":["","컴파일 에러","링크 에러"],"rows":[["언제","각 .cpp를 기계어로 바꿀 때","목적 파일들을 합칠 때"],["대표 원인","문법 오류, 선언 안 된 이름, 타입 불일치","정의 없음, 중복 정의"],["메시지 예 (MSVC)","C2065 선언되지 않은 식별자","LNK2019 확인할 수 없는 외부 기호"],["어디를 볼까","에러가 난 줄","정의가 어디 있는지, 그 .cpp·.lib가 빌드에 포함됐는지"]],"hl":[[2,2]],"cap":"링크 에러는 특정 줄이 아니라 '프로젝트 구성'을 의심해야 한다"}
```

## 링크 에러 메시지 읽기
MSVC는 `"public: void __cdecl Player::Attack(void)" (?Attack@Player@@...)` 같은 형태로 이름을 보여 줘요. 괄호 안의 이상한 문자열은 **장식된 이름**(name mangling)이에요. C++은 같은 이름의 오버로드 함수를 구분하려고 클래스·매개변수 타입을 이름에 섞어 넣어요. 앞쪽의 사람이 읽을 수 있는 부분을 보면 어떤 함수를 못 찾았는지 알 수 있어요. GCC/Clang은 `undefined reference to 'Player::Attack()'`처럼 보여 줘요.

## 한 파일 안에서 선언과 정의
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

```quiz
{"q":"헤더에 `int g_score = 0;`을 쓰고 두 .cpp에서 include했다. 컴파일 에러일까, 링크 에러일까?","a":"**링크 에러(LNK2005 중복 정의)**예요. 각 .cpp는 따로 컴파일되니 둘 다 문제없지만, 두 .obj에 같은 정의가 하나씩 생겨 합칠 때 충돌해요. 헤더에는 `extern int g_score;`(선언) 또는 `inline int g_score = 0;`(C++17)을 써요."}
```

## 한 줄 정리
전처리(#include 복사) → 컴파일(.cpp마다 따로 .obj) → 링크(빈칸을 실제 정의로 채워 실행 파일). 정의를 못 찾으면 LNK2019, 두 번 있으면 LNK2005다.

@@@ cpp|헤더와 전방 선언
> 먼저 보면 좋은 강의: [[cpp:빌드 과정 (전처리 · 컴파일 · 링크)]]

## 문제 상황
`Weapon.h`에 변수 하나를 추가했을 뿐인데 빌드에 5분이 걸려요. 또 `Player.h`와 `Weapon.h`가 서로를 include했더니 "정의되지 않은 클래스" 에러가 나요. 두 문제 모두 **헤더(Header)가 다른 헤더를 너무 많이 끌어오는 것**에서 시작돼요.

## 왜 헤더 하나가 빌드를 느리게 할까
#include는 복사·붙여넣기라서, 어떤 헤더를 고치면 **그 헤더를 직접 또는 간접으로 include한 모든 .cpp**가 다시 컴파일돼요.

```diagram
{"t":"steps","frames":[
{"t":"graph","dir":true,"box":true,"n":[["Weapon.h",70,120],["Player.h",230,120],["Player.cpp",420,30],["Enemy.cpp",420,90],["UI.cpp",420,150],["Save.cpp",420,210],["Weapon.cpp",230,30]],"e":[["Weapon.h","Player.h","include"],["Weapon.h","Weapon.cpp"],["Player.h","Player.cpp"],["Player.h","Enemy.cpp"],["Player.h","UI.cpp"],["Player.h","Save.cpp"]],"hs":["Weapon.h","Player.cpp","Enemy.cpp","UI.cpp","Save.cpp","Weapon.cpp"],"note":"Player.h가 Weapon.h를 include하면, Weapon.h를 고칠 때 Player.h를 쓰는 모든 .cpp까지 다시 컴파일돼요. 무기와 상관없는 UI.cpp, Save.cpp도요."},
{"t":"graph","dir":true,"box":true,"n":[["Weapon.h",70,120],["Player.h",230,120],["Player.cpp",420,30],["Enemy.cpp",420,90],["UI.cpp",420,150],["Save.cpp",420,210],["Weapon.cpp",230,30]],"e":[["Weapon.h","Player.cpp","include"],["Weapon.h","Weapon.cpp"],["Player.h","Player.cpp"],["Player.h","Enemy.cpp"],["Player.h","UI.cpp"],["Player.h","Save.cpp"]],"hs":["Weapon.h","Player.cpp","Weapon.cpp"],"note":"Player.h에서는 class Weapon; 전방 선언만 하고, 실제로 무기 기능을 쓰는 Player.cpp에서만 Weapon.h를 include해요. 이제 Weapon.h를 고쳐도 다시 컴파일되는 건 두 파일뿐이에요."}
],"cap":"전방 선언은 '헤더끼리의 연결'을 끊어 변경의 파급을 줄인다"}
```

## 전방 선언이란
`class Weapon;` 한 줄로 "Weapon이라는 클래스가 어딘가 있다"는 **이름만** 알려요. 크기와 멤버는 몰라요. 그래서 **크기나 멤버를 알 필요가 없는 곳**에서만 쓸 수 있어요.

```diagram
{"t":"table","head":["헤더에서 하려는 일","전방 선언으로 충분?","이유"],"rows":[["Weapon* 또는 Weapon& 멤버","O","포인터·참조 크기는 타입과 상관없이 같다"],["함수 매개변수·반환형 선언","O","선언만 할 때는 크기가 필요 없다"],["Weapon 값 멤버 (Weapon w;)","X","Player의 크기를 정하려면 Weapon 크기가 필요"],["Weapon을 상속","X","부모의 멤버와 크기를 알아야 한다"],["헤더 안에서 w->Fire() 호출","X","멤버 함수가 있는지 알아야 한다"]],"hl":[[0,1],[1,1],[2,1],[3,1],[4,1]],"cap":"'크기'나 '멤버'가 필요하면 include, 아니면 전방 선언"}
```

## 서로를 가리키는 두 클래스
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

## 언리얼에서는
- 헤더에서 `class UStaticMeshComponent;` 전방 선언 후 `TObjectPtr<UStaticMeshComponent> Mesh;`로 선언하고, .cpp에서 `#include "Components/StaticMeshComponent.h"`를 해요. 엔진 코딩 규칙(IWYU, Include What You Use)이 이 방식이에요.
- `UPROPERTY`의 `TSubclassOf<AWeapon>`, 함수 매개변수의 `AWeapon*` 모두 전방 선언으로 충분해요.

!> `unique_ptr<Weapon>` 멤버도 전방 선언으로 쓸 수 있지만, 소멸자에서 Weapon을 지워야 하니 **Player의 소멸자를 .cpp에서 정의**해야 해요(헤더에서 `= default`로 두면 불완전한 타입 에러가 나요).

```quiz
{"q":"`class Enemy : public Character` 를 선언하는 Enemy.h에서 Character를 전방 선언만 해도 될까?","a":"**안 돼요.** 상속하려면 부모의 크기와 멤버를 알아야 해서 Character.h를 include해야 해요."}
```

## 한 줄 정리
헤더에서는 포인터·참조·선언에만 쓰는 타입을 전방 선언하고, 실제 멤버를 쓰는 .cpp에서 include한다. 빌드 시간과 순환 include 문제가 함께 줄어든다.

@@@ cpp|반복자 무효화
> 먼저 보면 좋은 강의: [[ds:배열]], [[game:swap-and-pop]]

## 문제 상황
몬스터 목록을 돌면서 죽은 몬스터를 지웠더니 크래시(Crash)가 나요. 또는 `Monster* target = &monsters[3];`으로 타깃을 잡아 뒀는데, 새 몬스터를 `push_back`한 뒤 target으로 접근했더니 엉뚱한 값이 나와요. 둘 다 **반복자 무효화** 때문이에요.

## 용어 먼저 짚기
- **반복자(iterator)**: 컨테이너의 원소 하나를 가리키는 '책갈피'. 포인터(Pointer)처럼 `*it`로 값을 읽고 `++it`로 다음으로 가요.
- **무효화**: 컨테이너를 바꾼 뒤, 예전에 꽂아 둔 책갈피가 가리키던 페이지가 **찢겨 나가거나 다른 책으로 옮겨져** 더 이상 쓰면 안 되는 상태. 써 보면 가끔은 멀쩡해 보여서 더 위험해요(정의되지 않은 동작).

## vector가 커질 때
```diagram
{"t":"steps","frames":[
{"t":"array","rows":[{"l":"메모리 블록 1","v":["A","B","C","D"],"hl":[1],"tag":{"1":"target이 가리킴"}}],"note":"용량 4짜리 vector에 4개가 꽉 찼어요. target 포인터는 B를 가리켜요."},
{"t":"array","rows":[{"l":"메모리 블록 1","v":["A","B","C","D"],"dim":[0,1,2,3]},{"l":"메모리 블록 2","v":["A","B","C","D","E","","",""],"hl":[4]}],"note":"push_back(E): 자리가 없으니 더 큰 블록을 새로 받아 A~D를 옮기고 E를 넣어요."},
{"t":"array","rows":[{"l":"블록 1 (해제됨)","v":["?","?","?","?"],"dim":[0,1,2,3],"tag":{"1":"target은 아직 여기!"}},{"l":"메모리 블록 2","v":["A","B","C","D","E","","",""]}],"note":"옛 블록은 해제됐어요. 그런데 target은 여전히 옛 블록의 B 자리를 가리켜요(댕글링). 이 포인터로 읽거나 쓰면 정의되지 않은 동작이에요. begin()으로 받아 둔 반복자도 똑같이 무효예요."}
],"cap":"재할당이 일어나면 vector의 모든 반복자·포인터·참조가 무효가 된다"}
```

## 순회하면서 지울 때
```text
// 잘못된 코드
for (auto it = v.begin(); it != v.end(); ++it)
    if (IsDead(*it)) v.erase(it);    // erase 후 it은 무효인데 ++it을 한다 → 정의되지 않은 동작
```
`erase`는 지운 자리 뒤의 원소들을 당기고, **지운 위치와 그 뒤의 반복자를 무효**로 만들어요. 대신 '지운 다음 원소'를 가리키는 새 반복자를 돌려줘요. 그걸 받아야 해요.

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

## 컨테이너별 규칙
```diagram
{"t":"table","head":["컨테이너","삽입하면","삭제하면"],"rows":[["vector / TArray","재할당 시 전부 무효, 아니면 삽입 위치부터 뒤 무효","삭제 위치부터 뒤 무효"],["deque","전부 무효(양 끝 삽입은 참조는 유지)","끝이 아니면 전부 무효"],["list / map / set","무효 없음","지운 원소만 무효"],["unordered_map","rehash 시 반복자 무효(참조는 유지)","지운 원소만 무효"]],"hl":[[0,1]],"cap":"vector 계열이 가장 까다롭다"}
```

## 게임 코드에서의 습관
- 오래 들고 있을 참조는 포인터 대신 **ID나 인덱스(Index), 세대 핸들(Handle)**로 저장해요(단어장의 세대 핸들 카드).
- 순회 중 추가·삭제가 필요하면 **삭제 예약 목록**에 모아 뒀다가 순회가 끝난 뒤 처리해요(단어장의 삭제 예약 카드).
- 범위 for문(`for (auto& m : monsters)`) 안에서 `monsters.push_back`이나 `erase`를 하지 마세요. 내부 반복자가 무효가 돼요.
- 언리얼 TArray도 같은 원리예요. 순회 중 삭제는 뒤에서부터 돌거나 `RemoveAll`, `RemoveAtSwap`을 써요.

```quiz
{"q":"`for (auto& m : monsters) if (m.hp <= 0) spawnQueue.push_back(...);` 는 안전할까? (monsters와 spawnQueue는 서로 다른 vector)","a":"**안전해요.** 순회 중인 monsters가 아니라 다른 vector를 바꾸니까요. 위험한 건 순회 중인 바로 그 컨테이너를 바꿀 때예요."}
```

## 한 줄 정리
컨테이너를 바꾸면 기존 반복자·포인터가 무효가 될 수 있다. vector는 재할당 시 전부, erase 시 그 뒤가 무효다. 순회 중 삭제는 erase의 반환값을 받거나 erase-remove를 쓴다.

@@@ cpp|SOLID 원칙
> 먼저 보면 좋은 단어장 카드: OOP 4원칙, 인터페이스(Interface), 상속보다 합성

## 왜 필요할까
게임 코드는 계속 바뀌어요. 새 무기, 새 입력 장치, 새 적… 처음엔 빠르게 짠 코드가, 기능이 늘수록 **한 군데를 고치면 다른 곳이 깨지는** 상태가 돼요. SOLID는 '바뀌는 부분을 다른 부분과 떼어 놓는' 다섯 가지 경험 법칙이에요.

## 다섯 원칙을 게임 예시로
```diagram
{"t":"table","head":["원칙","한 줄 뜻","게임 예시"],"rows":[["S 단일 책임","바뀌어야 할 이유는 하나만","Player가 입력·이동·인벤토리 저장·UI를 다 하지 않게 컴포넌트로 나누기"],["O 개방-폐쇄","확장에는 열리고 수정에는 닫히게","새 데미지 보정(화염 약점)을 추가할 때 데미지 계산 함수는 안 고치기"],["L 리스코프 치환","자식은 부모 자리에서 똑같이 믿을 수 있게","Enemy를 상속한 보스가 TakeDamage를 무시하면 '맞으면 체력이 준다'는 약속이 깨짐"],["I 인터페이스 분리","안 쓰는 기능을 강요하지 않게","상자에 Talk()까지 구현하게 하는 거대한 IInteractable 대신 IOpenable, ITalkable로 나누기"],["D 의존 역전","구체 클래스 말고 추상에 의존","Player가 KeyboardInput 대신 IInput에 의존 → 게임패드·리플레이·AI 입력으로 교체 가능"]],"cap":"외우는 것보다 '어떤 변화에 대비하는가'로 이해하기"}
```

## 의존 역전을 그림으로
```diagram
{"t":"steps","frames":[
{"t":"graph","dir":true,"box":true,"n":[["Player",80,100],["KeyboardInput",320,100]],"e":[["Player","KeyboardInput","직접 사용"]],"hs":["KeyboardInput"],"note":"Player가 키보드 클래스를 직접 써요. 게임패드를 지원하거나, 테스트에서 정해진 입력을 넣으려면 Player 코드를 고쳐야 해요."},
{"t":"graph","dir":true,"box":true,"n":[["Player",80,110],["IInput",260,110],["KeyboardInput",450,40],["GamepadInput",450,110],["ScriptedInput",450,180]],"e":[["Player","IInput","의존"],["KeyboardInput","IInput","구현"],["GamepadInput","IInput"],["ScriptedInput","IInput"]],"hs":["IInput"],"note":"Player는 '공격 버튼이 눌렸나?'만 묻는 IInput 인터페이스에 의존해요. 구체 클래스들이 IInput을 구현하니, 화살표 방향이 거꾸로(역전) 됐어요. 입력 장치를 바꿔도 Player는 그대로예요."}
],"cap":"높은 수준의 로직(Player)이 낮은 수준의 세부(키보드)에 끌려다니지 않게 한다"}
```

## 코드로 옮기기 (개방-폐쇄 + 의존 역전)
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

## 면접에서 말하는 법
원칙 다섯 개를 줄줄 외우는 것보다, **한두 개를 실제 경험과 엮어** 말하는 게 훨씬 강해요.
- 예시 답변의 뼈대: "처음엔 UI가 인벤토리(Inventory) 배열을 직접 고쳤는데, 정렬 기능을 넣자 UI 코드까지 바뀌었습니다. 그래서 데이터 변경은 인벤토리 클래스로 모으고 UI는 변경 이벤트만 구독하게 바꿨습니다(단일 책임 + 옵저버)." 자기 프로젝트의 실제 사례로 바꿔 넣어 보세요.
- 과하게 적용하면 인터페이스만 잔뜩 생겨 오히려 복잡해진다는 점도 함께 말하면 균형 잡힌 답이 돼요.

```quiz
{"q":"Bird 클래스에 Fly()가 있고 Penguin이 Bird를 상속해 Fly()에서 아무것도 안 한다. 어떤 원칙 위반일까?","a":"**리스코프 치환 원칙**이에요. Bird 목록을 받아 Fly()를 부르는 코드는 '날 수 있다'고 믿는데, Penguin을 넣으면 그 약속이 깨져요. 날 수 있는 것만 IFlyable 같은 별도 인터페이스로 분리해요(인터페이스 분리와도 연결)."}
```

## 한 줄 정리
S 책임 하나, O 수정 없이 확장, L 자식도 부모처럼 믿을 수 있게, I 인터페이스는 작게, D 구체 말고 추상에 의존. 모두 '변화가 다른 곳으로 번지지 않게' 하는 원칙이다.

@@@ os|동기/비동기 vs 블로킹/논블로킹
> 먼저 보면 좋은 강의: [[os:프로세스 상태]], [[hw:인터럽트와 DMA]]

## 왜 헷갈릴까
두 쌍의 말이 비슷해 보여서 섞어 쓰는 경우가 많아요. 하지만 **서로 다른 질문**에 대한 답이에요.
- **블로킹 / 논블로킹**: 함수를 불렀을 때 **바로 돌아오나?** (내가 멈춰서 기다리나?)
- **동기 / 비동기**: 작업이 **끝났는지를 누가 챙기나?** 부른 쪽이 직접 확인하면 동기, 끝나면 알려 주는(콜백·이벤트) 방식이면 비동기.

## 음식점 비유
```diagram
{"t":"table","head":["","블로킹 (돌아오지 않음)","논블로킹 (바로 돌아옴)"],"rows":[["동기 (내가 챙김)","카운터 앞에서 음식이 나올 때까지 서 있기","자리에 있다가 1분마다 '나왔어요?' 물으러 가기 (폴링)"],["비동기 (알려 줌)","진동벨을 받고도 카운터 앞에서 벨만 쳐다보기 (보통 실수)","진동벨 받고 자리에서 딴 일 하다가 울리면 가지러 가기"]],"hl":[[1,2]],"cap":"게임에서 가장 바라는 건 오른쪽 아래: 요청하고, 다른 일 하고, 끝나면 통지받기"}
```

## 한 장면씩
```diagram
{"t":"steps","frames":[
{"t":"seq","a":["게임 스레드","디스크"],"m":[[0,1,"레벨 읽기 요청"],[0,0,"(멈춤: 아무것도 못 함)"],[1,0,"데이터"]],"note":"동기 + 블로킹: 읽기가 끝날 때까지 함수가 돌아오지 않아요. 그동안 화면이 멈춰요. 가장 단순하지만 게임 스레드에서 하면 프레임이 끊겨요."},
{"t":"seq","a":["게임 스레드","디스크"],"m":[[0,1,"읽기 시작"],[0,1,"끝났어? (아직)"],[0,0,"한 프레임 진행"],[0,1,"끝났어? (완료!)"]],"note":"동기 + 논블로킹: 호출은 바로 돌아오지만, 끝났는지 매 프레임 내가 직접 확인해요(폴링). 게임 루프와 잘 맞아서 자주 써요."},
{"t":"seq","a":["게임 스레드","로딩 시스템"],"m":[[0,1,"비동기 로딩 요청 + 완료 콜백 등록"],[0,0,"게임 계속 진행"],[1,0,"완료 콜백 호출"]],"note":"비동기 + 논블로킹: 요청만 하고 신경 끄면, 끝났을 때 시스템이 콜백으로 알려 줘요. 언리얼의 비동기 에셋 로딩(완료 델리게이트), IOCP가 이 방식이에요."}
],"cap":"멈추느냐(블로킹)와 누가 완료를 챙기느냐(동기/비동기)는 다른 축이다"}
```

## 코드로 비교하기
```cpp
#include <bits/stdc++.h>
using namespace std;

int LoadLevel(int id) {                                 // 오래 걸리는 작업 흉내
    this_thread::sleep_for(chrono::milliseconds(30));
    return id * 100;
}

thread LoadAsync(int id, function<void(int)> onDone) {  // 요청하면 바로 돌아오고, 끝나면 콜백
    return thread([=] { onDone(LoadLevel(id)); });
}

int main() {
    // 1) 동기 + 블로킹: 끝날 때까지 여기서 멈춘다
    int a = LoadLevel(1);

    // 2) 동기 + 논블로킹: 바로 돌아오고, 끝났는지는 내가 매 프레임 확인한다
    auto fut = async(launch::async, LoadLevel, 2);
    int frames = 0;
    while (fut.wait_for(chrono::milliseconds(0)) != future_status::ready) {
        ++frames;                                       // 그동안 게임 루프를 계속 돈다
        this_thread::sleep_for(chrono::milliseconds(5));
    }
    int b = fut.get();

    // 3) 비동기 + 논블로킹: 요청만 하고, 끝나면 콜백이 알려 준다
    atomic<int> c{0};
    thread t = LoadAsync(3, [&](int r) { c = r; });
    int work = 0;
    for (int i = 0; i < 3; ++i) ++work;                 // 기다리지 않고 다른 일
    t.join();                                           // (예제를 끝내기 전 정리)

    cout << a << ' ' << b << ' ' << c << ' ' << (frames > 0) << '\n';
    // 출력: 100 200 300 1
}
```

## 코드 한 줄씩 읽기
1. `LoadLevel(1)` : 30ms 동안 이 줄에서 멈춰요. 게임 스레드(Thread)라면 2프레임이 날아가요.
2. `wait_for(0ms)` : 기다리지 않고 '지금 끝났나?'만 확인하고 바로 돌아와요. `frames > 0`이 1이라는 건 로딩 중에 루프가 계속 돌았다는 뜻이에요.
3. `LoadAsync` : 요청한 쪽은 완료를 확인하지 않아요. 작업이 끝나면 콜백(Callback)이 불려요. 예제에서는 콜백이 작업 스레드에서 실행되지만, 게임 엔진은 보통 **게임 스레드로 넘겨서** 콜백을 불러요. 그래야 콜백 안에서 액터(Actor)를 안전하게 만질 수 있어요.

!> `fut.get()`을 요청 직후 바로 부르면 결국 블로킹이에요. 비동기 API를 쓰고도 곧바로 기다리면 비동기의 이점이 사라져요(표의 왼쪽 아래 칸).

## 네트워크와 연결하기
- 기본 소켓(Socket) `recv`는 **동기 + 블로킹**: 데이터가 올 때까지 멈춰요.
- 논블로킹 소켓 + `epoll`/`select`: "읽을 준비가 된 소켓"을 알려 주면 내가 직접 읽어요. 그래서 보통 **동기 I/O 멀티플렉싱**으로 분류해요.
- Windows **IOCP**: 읽기를 미리 요청해 두면 커널(Kernel)이 데이터를 버퍼(Buffer)에 채운 뒤 완료를 통지해요. **비동기 I/O**의 대표예요.

```quiz
{"q":"'매 프레임 HTTP 응답이 왔는지 확인하는 코드'는 2x2 표의 어디에 해당할까?","a":"호출은 바로 돌아오고(논블로킹) 완료 여부를 내가 직접 확인하니(동기) **동기 + 논블로킹(폴링)**이에요."}
```

## 한 줄 정리
블로킹/논블로킹은 '호출이 바로 돌아오나', 동기/비동기는 '완료를 내가 챙기나 통지받나'. 게임 스레드에서는 블로킹을 피하고, 폴링이나 완료 콜백을 쓴다.

@@@ net|TLS 핸드셰이크
> 먼저 보면 좋은 강의: [[net:3-Way Handshake]] (단어장의 대칭키 vs 공개키 암호화 카드도 함께)

## 문제 상황
카페 Wi-Fi에서 게임에 로그인해요. 같은 Wi-Fi의 누군가가 오가는 데이터를 엿볼 수 있다면? 비밀번호가 그대로 보이겠죠. 또 누군가 진짜 서버인 척 가짜 서버를 세워 두면? HTTPS가 쓰는 **TLS**는 세 가지를 지켜 줘요.
- **기밀성**: 엿봐도 내용을 알 수 없게 (암호화)
- **인증**: 지금 대화하는 상대가 진짜 그 서버인지
- **무결성**: 중간에서 내용을 몰래 바꾸지 못하게

## 핵심 아이디어: 남들 앞에서 비밀 키 만들기
데이터를 빠르게 암호화하려면 양쪽이 같은 **대칭키**를 가져야 해요. 그런데 그 키를 네트워크로 그냥 보내면 엿보는 사람도 얻어요. 그래서 **키 자체를 보내지 않고, 양쪽이 각자 계산해서 같은 키에 도달**하는 방법(키 교환)을 써요.

물감 비유로 보면 이래요.
1. 공개된 공통 색(노랑)을 정해요.
2. 나는 비밀 색(빨강)을, 서버는 비밀 색(파랑)을 각자 섞어 결과(주황, 초록)만 서로 보내요.
3. 나는 받은 초록에 내 빨강을, 서버는 받은 주황에 자기 파랑을 섞어요. 둘 다 **노랑+빨강+파랑**이라는 같은 색이 돼요.
4. 엿보는 사람은 노랑, 주황, 초록만 봤어요. 섞인 물감을 다시 분리하는 건 매우 어려우니 최종 색을 만들 수 없어요.

## 숫자로 해 보기 (장난감 크기)
실제로는 아주 큰 수나 타원 곡선을 쓰지만, 원리는 작은 수로도 확인할 수 있어요(디피-헬만).

```cpp
#include <bits/stdc++.h>
using namespace std;

long long PowMod(long long base, long long exp, long long mod) {   // base^exp % mod
    long long r = 1;
    base %= mod;
    while (exp > 0) {
        if (exp & 1) r = r * base % mod;
        base = base * base % mod;
        exp >>= 1;
    }
    return r;
}

int main() {
    const long long p = 23, g = 5;      // 공개: 모두가 아는 값 (물감 비유의 '노랑')
    long long a = 6, b = 15;            // 비밀: 클라이언트만, 서버만 아는 값

    long long A = PowMod(g, a, p);      // 클라이언트가 보내는 값
    long long B = PowMod(g, b, p);      // 서버가 보내는 값

    long long clientKey = PowMod(B, a, p);   // 받은 B에 자기 비밀 a를 섞음
    long long serverKey = PowMod(A, b, p);   // 받은 A에 자기 비밀 b를 섞음
    cout << A << ' ' << B << ' ' << clientKey << ' ' << serverKey << '\n';
    // 출력: 8 19 2 2
}
```

네트워크에 오간 건 23, 5, 8, 19뿐이에요. 그런데 양쪽은 각자 계산해서 같은 키 **2**를 얻었어요. 실제 TLS 1.3은 이 원리를 타원 곡선으로 하는 **ECDHE**를 써요.

## 그런데 상대가 진짜 서버라는 건 어떻게 알까: 인증서
키 교환만으로는 '가짜 서버와 안전하게 키를 나누는' 일이 생길 수 있어요. 그래서 서버는 **인증서**를 보내요. 인증서는 "이 공개키는 shop.example.com의 것"이라는 문서에 **인증 기관(CA)이 서명**한 거예요.

```diagram
{"t":"flow","s":["서버 인증서","중간 CA의 서명","루트 CA의 서명","OS·브라우저에 내장된 루트 목록"],"hl":[3],"cap":"서명을 따라 올라가 '내가 원래 믿는 루트'에 닿으면 믿는다"}
```

서버는 핸드셰이크(Handshake) 내용에 **자기 개인키로 서명**해서 보내요. 클라이언트(Client)가 인증서 속 공개키로 그 서명을 검증하면, 상대가 그 인증서의 개인키를 가진 진짜 서버라는 게 확인돼요.

## 핸드셰이크 한 장씩 (TLS 1.3)
```diagram
{"t":"steps","frames":[
{"t":"seq","a":["클라이언트","서버"],"m":[[0,1,"TCP 3-way handshake"],[0,1,"ClientHello: 지원 암호 방식 + 키 교환 값(A)"]],"note":"TCP 연결을 맺은 뒤, 클라이언트가 쓸 수 있는 암호 방식 목록과 키 교환에 쓸 자기 값(A)을 보내요."},
{"t":"seq","a":["클라이언트","서버"],"m":[[0,1,"TCP 3-way handshake"],[0,1,"ClientHello (+ A)"],[1,0,"ServerHello: 선택한 방식 + 키 교환 값(B)"],[1,0,"인증서 + 서명 + Finished (여기부터 암호화)"]],"note":"서버는 방식을 고르고 자기 값(B)을 보내요. 이 시점에 양쪽 모두 세션 키를 계산할 수 있어서, 인증서부터는 이미 암호화돼서 가요."},
{"t":"seq","a":["클라이언트","서버"],"m":[[0,1,"TCP 3-way handshake"],[0,1,"ClientHello (+ A)"],[1,0,"ServerHello (+ B)"],[1,0,"인증서 + 서명 + Finished"],[0,0,"인증서·서명 검증"],[0,1,"Finished"],[0,1,"암호화된 HTTP 요청"]],"note":"클라이언트가 인증서 사슬과 서명을 검증하고 Finished를 보내면 끝. 이후 HTTP는 세션 키(대칭키)로 빠르게 암호화돼요. TLS 1.3은 키 교환을 왕복 한 번에 끝내요."}
],"cap":"키 교환(같은 비밀 만들기) + 인증서(상대 확인) → 이후는 대칭키로 빠르게"}
```

## 자주 하는 오해
- "HTTPS는 공개키로 모든 데이터를 암호화한다" → 아니에요. 공개키 기술은 **키 합의와 인증**에만 쓰고, 실제 데이터는 대칭키(AES 등)로 암호화해요. 공개키 연산은 느리거든요.
- "HTTPS면 어떤 사이트에 접속하는지도 숨겨진다" → 내용과 경로는 숨겨지지만, 접속하는 **도메인 이름**은 보통 드러나요.
- 첫 HTTPS 요청이 느린 이유: TCP 왕복 1번 + TLS 왕복 1번 이후에야 요청을 보낼 수 있어서예요. 다시 접속할 때는 세션(Session) 재개로 줄일 수 있어요.

```quiz
{"q":"키 교환으로 같은 키를 만들었는데도 인증서가 꼭 필요한 이유는?","a":"키 교환은 '지금 대화하는 상대와' 안전한 키를 만들 뿐, **그 상대가 진짜 서버인지는 보장하지 않아요.** 중간에 가짜 서버가 끼어들면 가짜와 키를 나누게 돼요. 인증서와 서명으로 상대의 신원을 확인해야 해요."}
```

## 한 줄 정리
TLS는 키 교환으로 양쪽만 아는 대칭키를 만들고, 인증서와 서명으로 서버가 진짜인지 확인한 뒤, 데이터는 그 대칭키로 빠르게 암호화한다.
