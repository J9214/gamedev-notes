@@@ gfx|D3D11 핵심 객체 (Device · Context · SwapChain)
> 먼저 보면 좋은 강의: [[gfx:렌더링 파이프라인 (D3D)]], [[hw:GPU 구조]]

## 왜 객체가 여러 개일까
D3D11로 삼각형 하나를 그리려 해도 Device, DeviceContext, SwapChain, RenderTargetView… 처음 보는 객체가 쏟아져요. 각자 맡은 일이 달라서 그래요. 식당 주방으로 비유하면 쉬워요.

```diagram
{"t":"table","head":["객체","주방 비유","하는 일"],"rows":[["Device","장비·재료 창고 담당","GPU 자원(버퍼, 텍스처, 셰이더, 뷰)을 만든다. 만들기만 하고 그리지는 않는다"],["DeviceContext","요리사","자원을 파이프라인 각 단계에 올려놓고(Set) 그리라고(Draw) 명령한다"],["SwapChain","서빙 쟁반 두 개","손님에게 보이는 쟁반과 주방에서 담는 쟁반을 Present로 교체한다"],["RenderTargetView","'이 쟁반에 담아라' 표","텍스처를 그리기 대상으로 쓰겠다는 표시. OMSetRenderTargets로 연결"]],"cap":"만드는 것(Device)과 그리는 것(Context)을 나눠 둔 것이 핵심"}
```

## 용어 먼저 짚기
- **자원(Resource)**: GPU 메모리에 있는 데이터. 버퍼(정점, 인덱스, 상수)와 텍스처(Texture).
- **뷰(View)**: 자원을 '어떤 용도로' 쓸지 알려 주는 창. 같은 텍스처라도 그리기 대상이면 RTV, 셰이더(Shader)에서 읽으면 SRV(ShaderResourceView).
- **바인딩(Bind)**: 자원이나 셰이더를 파이프라인(Pipeline) 단계에 연결하는 것. `IASet…`, `VSSet…`, `PSSet…`, `OMSet…`처럼 단계 이름이 함수 앞에 붙어요.

## 초기화부터 한 프레임까지
```diagram
{"t":"steps","frames":[
{"t":"flow","s":["D3D11CreateDeviceAndSwapChain","Device + Context + SwapChain"],"hl":[1],"note":"한 번에 세 객체를 만들어요. 개발 중엔 디버그 레이어 플래그를 켜서 잘못된 사용을 출력 창으로 알려 받아요."},
{"t":"flow","s":["SwapChain","GetBuffer → 백 버퍼 텍스처","CreateRenderTargetView → RTV"],"hl":[2],"note":"스왑체인의 백 버퍼(텍스처)를 꺼내 RTV를 만들어요. 이제 '여기에 그려라'라고 지정할 수 있어요. 정점 버퍼, 셰이더, Input Layout도 Device로 미리 만들어 둬요."},
{"t":"flow","s":["OMSetRenderTargets + RSSetViewports","ClearRenderTargetView","IA·VS·PS 바인딩","Draw"],"hl":[3],"note":"매 프레임: 그리기 대상과 뷰포트를 정하고, 화면을 지우고, 정점·셰이더를 연결한 뒤 Draw. Draw를 부르는 순간 앞에서 연결해 둔 상태로 파이프라인이 돌아요."},
{"t":"flow","s":["백 버퍼에 그림 완성","Present(1, 0)","화면에 표시"],"hl":[1],"note":"Present로 백 버퍼를 화면에 내보내요. 첫 인자 1은 V-Sync를 켜는 것(다음 수직 동기까지 기다림), 0이면 끄는 거예요."}
],"cap":"Device로 만들고, Context로 연결하고 그리고, SwapChain으로 보여 준다"}
```

## 코드로 보면 (Windows 전용이라 여기서는 실행하지 않는 코드)
```text
// 초기화 (한 번)
ComPtr<ID3D11Device> device;
ComPtr<ID3D11DeviceContext> context;
ComPtr<IDXGISwapChain> swapChain;
D3D11CreateDeviceAndSwapChain(nullptr, D3D_DRIVER_TYPE_HARDWARE, nullptr,
    D3D11_CREATE_DEVICE_DEBUG, nullptr, 0, D3D11_SDK_VERSION,
    &swapDesc, &swapChain, &device, nullptr, &context);

ComPtr<ID3D11Texture2D> backBuffer;
swapChain->GetBuffer(0, IID_PPV_ARGS(&backBuffer));
ComPtr<ID3D11RenderTargetView> rtv;
device->CreateRenderTargetView(backBuffer.Get(), nullptr, &rtv);

// 매 프레임
D3D11_VIEWPORT vp{0, 0, 1280, 720, 0, 1};
context->RSSetViewports(1, &vp);
context->OMSetRenderTargets(1, rtv.GetAddressOf(), nullptr);
const float clearColor[4] = {0.1f, 0.1f, 0.15f, 1.0f};
context->ClearRenderTargetView(rtv.Get(), clearColor);

UINT stride = sizeof(Vertex), offset = 0;
context->IASetInputLayout(layout.Get());
context->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
context->IASetVertexBuffers(0, 1, vb.GetAddressOf(), &stride, &offset);
context->VSSetShader(vs.Get(), nullptr, 0);
context->PSSetShader(ps.Get(), nullptr, 0);
context->Draw(3, 0);                 // 정점 3개 = 삼각형 1개

swapChain->Present(1, 0);
```
실제 코드에서는 각 생성 함수의 반환값(HRESULT)을 `FAILED(hr)`로 반드시 확인해요.

## ComPtr는 왜 쓸까: 참조 카운트
D3D 객체는 COM 객체라서 **스스로 참조 수를 세다가 0이 되면 사라져요.** 누가 객체를 붙잡으면 `AddRef`, 놓으면 `Release`. 직접 관리하면 Release를 빼먹어 누수가 나기 쉬워서, 이걸 자동으로 해 주는 `ComPtr`를 써요. 원리를 흉내 내 볼게요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct FakeTexture {                         // COM 객체 흉내: 참조 수를 스스로 센다
    int refs = 1;
    static inline int alive = 0;
    FakeTexture() { ++alive; }
    void AddRef() { ++refs; }
    void Release() { if (--refs == 0) { --alive; delete this; } }
};

template <class T>
class MiniComPtr {                           // ComPtr의 핵심만 흉내
public:
    explicit MiniComPtr(T* p) : p_(p) {}     // 생성 직후 refs = 1을 넘겨받음
    MiniComPtr(const MiniComPtr& o) : p_(o.p_) { if (p_) p_->AddRef(); }   // 복사 = 붙잡기
    MiniComPtr& operator=(const MiniComPtr&) = delete;
    ~MiniComPtr() { if (p_) p_->Release(); }                               // 소멸 = 놓기
    T* Get() const { return p_; }
private:
    T* p_ = nullptr;
};

int main() {
    {
        MiniComPtr<FakeTexture> a(new FakeTexture);
        {
            MiniComPtr<FakeTexture> b = a;   // 다른 곳에서도 같은 텍스처를 참조
            cout << a.Get()->refs << ' ';
        }                                    // b가 사라지며 Release
        cout << a.Get()->refs << ' ' << FakeTexture::alive << ' ';
    }                                        // a도 사라지며 refs 0 → 진짜 해제
    cout << FakeTexture::alive << '\n';
    // 출력: 2 1 1 0
}
```

shared_ptr와 같은 원리예요. 차이는 참조 수를 **객체 자신이** 들고 있다는 점이에요.

## 창 크기가 바뀔 때
백 버퍼(Back Buffer) 크기가 창과 달라지면 화면이 늘어나 보여요. 순서가 중요해요.
1. `OMSetRenderTargets(0, nullptr, nullptr)`로 연결을 풀고 RTV를 해제해요(`rtv.Reset()`).
2. `swapChain->ResizeBuffers(...)`
3. 새 백 버퍼로 RTV를 다시 만들고 뷰포트도 새 크기로 바꿔요.

!> RTV를 붙잡은 채로 ResizeBuffers를 부르면 실패해요. 백 버퍼를 참조하는 것이 남아 있기 때문이에요(참조 카운트!).

## 자주 하는 실수
- **뷰포트를 안 정해서** 아무것도 안 보임.
- Input Layout과 정점 셰이더(Vertex Shader) 입력 구조가 달라서 생성 실패. 디버그 레이어 메시지를 보면 바로 알 수 있어요.
- HRESULT를 무시하고 null 객체를 써서 크래시(Crash).

```quiz
{"q":"게임 도중 텍스처를 새로 만들 때 쓰는 객체는 Device일까 DeviceContext일까?","a":"**Device**예요. 자원을 '만드는' 건 Device, 만들어진 자원을 파이프라인에 '연결하고 그리는' 건 Context예요."}
```

## 한 줄 정리
Device는 자원을 만들고, DeviceContext는 자원을 파이프라인에 연결해 Draw하며, SwapChain은 백 버퍼를 Present로 화면에 내보낸다. 객체 수명은 COM 참조 카운트라 ComPtr로 관리한다.

@@@ gfx|스프라이트 배칭 · 텍스처 아틀라스
> 먼저 보면 좋은 강의: [[gfx:D3D11 핵심 객체 (Device · Context · SwapChain)]] (단어장의 드로우 콜 카드도 함께)

## 문제 상황
벨트스크롤 화면에 주인공, 적 30마리, 이펙트, UI 아이콘까지 스프라이트(Sprite)가 수백 개예요. 스프라이트마다 '텍스처(Texture) 연결 → 정점 올리기 → Draw'를 하면 Draw 호출(드로우 콜)도 수백 번이에요. GPU는 사각형 몇백 개쯤 순식간에 그리지만, **CPU가 명령을 준비하고 보내는 비용**이 쌓여 프레임이 떨어져요.

## 아이디어: 모아서 한 번에
같은 텍스처를 쓰는 사각형들의 정점을 **큰 정점 버퍼(Vertex Buffer) 하나에 모아서 Draw 한 번**으로 그려요. 이걸 배칭이라고 해요. 문제는 **텍스처가 바뀌면 배치를 끊어야** 한다는 거예요. Draw 한 번에는 텍스처 하나만 연결할 수 있으니까요.

```diagram
{"t":"steps","frames":[
{"t":"array","rows":[{"l":"그리는 순서","v":["주인공","적","주인공","적","주인공","적"],"hl":[0,1,2,3,4,5],"tag":{"0":"Draw 1","1":"Draw 2","5":"Draw 6"}}],"note":"y 좌표 순서로 그리다 보니 텍스처가 번갈아 나와요. 바뀔 때마다 배치가 끊겨 Draw 6번."},
{"t":"array","rows":[{"l":"텍스처로 정렬","v":["주인공","주인공","주인공","적","적","적"],"hl":[0,3],"tag":{"0":"Draw 1","3":"Draw 2"}}],"note":"텍스처별로 정렬하면 Draw 2번. 그런데 벨트스크롤은 아래(앞)에 있는 캐릭터가 위(뒤)를 가려야 해서 y 순서로 그려야 해요. 텍스처 정렬을 하면 겹침 순서가 틀어져요."},
{"t":"array","rows":[{"l":"아틀라스","v":["아틀라스","아틀라스","아틀라스","아틀라스","아틀라스","아틀라스"],"hl":[0],"tag":{"0":"Draw 1"}}],"note":"주인공과 적 이미지를 한 장의 큰 텍스처(아틀라스)에 모으면, y 순서 그대로 그려도 텍스처가 바뀌지 않아요. Draw 1번이면서 겹침 순서도 정확해요."}
],"cap":"'그려야 하는 순서'와 '배칭에 좋은 순서'의 충돌을 아틀라스가 풀어 준다"}
```

## 아틀라스에서 한 칸 꺼내기: UV
아틀라스(Atlas)는 여러 이미지를 격자로 붙인 한 장이에요. 사각형의 네 꼭짓점에 **UV 좌표**(텍스처 안의 위치, 0~1)를 주면 원하는 칸만 잘라서 입혀요.

```diagram
{"t":"table","head":["","0열","1열","2열","3열"],"rows":[["0행","대기 1","대기 2","걷기 1","걷기 2"],["1행","공격 1","공격 2","피격","아이콘"]],"hl":[[1,3]],"cap":"4열 × 2행 아틀라스. 1행 2열 '피격' 칸의 UV는 u 0.5~0.75, v 0.5~1.0"}
```

칸의 UV = (열 / 열 수, 행 / 행 수) ~ ((열 + 1) / 열 수, (행 + 1) / 행 수). 애니메이션은 매 프레임 UV만 바꿔 주면 돼요.

## 코드로 세어 보기
```cpp
#include <bits/stdc++.h>
using namespace std;

struct Sprite { int tex; float x, y; };

struct Batcher {
    int curTex = -1, quads = 0, drawCalls = 0;
    void Add(const Sprite& s) {
        if (s.tex != curTex) { Flush(); curTex = s.tex; }   // 텍스처가 바뀌면 배치를 끊는다
        ++quads;                                            // 실제로는 정점 4개를 버퍼에 추가
    }
    void Flush() { if (quads > 0) { ++drawCalls; quads = 0; } }   // 모인 사각형을 Draw 한 번으로
};

int CountDraws(const vector<Sprite>& list) {
    Batcher b;
    for (auto& s : list) b.Add(s);
    b.Flush();
    return b.drawCalls;
}

struct UV { double u0, v0, u1, v1; };
UV AtlasUV(int col, int row, int cols, int rows) {
    return {double(col) / cols, double(row) / rows, double(col + 1) / cols, double(row + 1) / rows};
}

int main() {
    vector<Sprite> scene;
    for (int i = 0; i < 100; ++i) scene.push_back({i % 2, float(i), float((i * 37) % 50)});
    auto byY = [](const Sprite& a, const Sprite& b) { return a.y < b.y; };

    sort(scene.begin(), scene.end(), byY);                 // 벨트스크롤: y 순서로 그려야 함
    int sortedY = CountDraws(scene);

    auto byTex = scene;
    stable_sort(byTex.begin(), byTex.end(), [](auto& a, auto& b) { return a.tex < b.tex; });
    int sortedTex = CountDraws(byTex);                      // 배칭엔 좋지만 겹침 순서가 깨짐

    for (auto& s : scene) s.tex = 0;                        // 아틀라스 한 장으로 합침
    int atlas = CountDraws(scene);                          // y 순서 그대로 한 번에

    UV hit = AtlasUV(2, 1, 4, 2);                           // '피격' 칸
    cout << (sortedY > 40) << ' ' << sortedTex << ' ' << atlas << ' '
         << hit.u0 << ' ' << hit.v0 << ' ' << hit.u1 << ' ' << hit.v1 << '\n';
    // 출력: 1 2 1 0.5 0.5 0.75 1
}
```

## 코드 한 줄씩 읽기
1. `Batcher::Add` : 텍스처가 바뀌는 순간 그때까지 모은 사각형을 Draw 한 번으로 내보내요(Flush).
2. `sortedY > 40` : y 순서로 섞여 있으면 텍스처가 자주 바뀌어 드로우 콜(Draw Call)이 수십 번이에요.
3. 텍스처 정렬은 2번이지만 겹침이 틀리고, 아틀라스는 1번이면서 순서도 맞아요.
4. `AtlasUV(2, 1, 4, 2)` : 위 표의 '피격' 칸.

## 실제로 만들 때
- 정점 버퍼는 `D3D11_USAGE_DYNAMIC`으로 만들고 매 프레임 `Map(WRITE_DISCARD)`로 새로 채워요.
- 사각형은 정점 4개 + 인덱스(Index) 6개. 인덱스 버퍼(Buffer)는 패턴이 같으니 한 번만 만들어 둬요.
- 아틀라스 칸 사이에 **여백(패딩)**을 두세요. 텍스처 필터링이 옆 칸 색을 섞어 테두리에 선이 생기는 걸 막아요.
- 반투명 스프라이트는 뒤에서 앞으로 정렬한 뒤 배칭해요.

```quiz
{"q":"아틀라스를 썼는데도 드로우 콜이 줄지 않는다. 의심할 것은?","a":"**텍스처 말고 다른 상태가 바뀌는지** 확인해요. 셰이더, 블렌드 상태(불투명/반투명), 상수 버퍼 값이 스프라이트마다 바뀌면 그때마다 배치가 끊겨요. 색이나 위치 같은 값은 상수 버퍼 대신 정점 데이터에 넣으면 배치를 유지할 수 있어요."}
```

## 한 줄 정리
같은 상태(텍스처·셰이더)의 스프라이트를 정점 버퍼 하나에 모아 Draw 한 번으로 그리고, 텍스처를 아틀라스로 합쳐 그리는 순서를 지키면서도 배치가 끊기지 않게 한다.

@@@ gfx|SAT (분리축 정리)
> 먼저 보면 좋은 단어장 카드: 내적, AABB vs OBB

## 문제 상황
축에 나란한 사각형(AABB)끼리는 x 구간과 y 구간이 겹치는지만 보면 충돌을 알 수 있어요. 그런데 **회전한 사각형**이나 다각형이라면? AABB로 감싸서 검사하면 실제로는 안 닿았는데 닿았다고 판정할 수 있어요.

## 손전등 비유
두 물체에 여러 방향에서 손전등을 비춰 벽에 생긴 **그림자**를 본다고 생각해 보세요. 어느 한 방향에서라도 두 그림자 사이에 **틈**이 보이면, 그 틈으로 종이를 끼워 넣을 수 있으니 두 물체는 떨어져 있어요. 모든 방향에서 그림자가 겹치면 충돌이에요. 이게 **분리축 정리(SAT)**예요.

그런데 방향은 무한히 많잖아요? 볼록 다각형은 **각 변에 수직인 방향(법선)**만 검사하면 충분하다는 게 알려져 있어요.

## 예시: 정사각형과 마름모
```diagram
{"t":"graph","pt":true,"n":[["a1",40,260,"A"],["a2",140,260,""],["a3",140,160,""],["a4",40,160,""],["b1",190,185,""],["b2",265,110,""],["b3",190,35,"B"],["b4",115,110,""]],"e":[["a1","a2"],["a2","a3"],["a3","a4"],["a4","a1"],["b1","b2"],["b2","b3"],["b3","b4"],["b4","b1"]],"he":[["b4","b1"]],"cap":"A는 (0,0)~(2,2) 정사각형, B는 중심 (3,3)의 마름모. 가까워 보이지만 닿지 않았다. 색칠한 B의 변이 답을 쥐고 있다"}
```

AABB로 보면 B의 x 범위(1.5~4.5)와 y 범위(1.5~4.5)가 A의 0~2와 둘 다 겹쳐서 '충돌'이라고 해요. SAT로 확인해 볼게요.

```diagram
{"t":"steps","frames":[
{"t":"table","head":["검사 축","A의 그림자","B의 그림자","결과"],"rows":[["x축 (A의 변 법선)","0 ~ 2","1.5 ~ 4.5","겹침"]],"hl":[[0,3]],"note":"x축에 그림자를 떨어뜨리면 겹쳐요. 아직 판단 못 해요."},
{"t":"table","head":["검사 축","A의 그림자","B의 그림자","결과"],"rows":[["x축 (A의 변 법선)","0 ~ 2","1.5 ~ 4.5","겹침"],["y축 (A의 변 법선)","0 ~ 2","1.5 ~ 4.5","겹침"]],"hl":[[1,3]],"note":"y축도 겹쳐요. AABB 검사는 여기까지만 해서 '충돌'이라고 결론 내요."},
{"t":"table","head":["검사 축","A의 그림자","B의 그림자","결과"],"rows":[["x축 (A의 변 법선)","0 ~ 2","1.5 ~ 4.5","겹침"],["y축 (A의 변 법선)","0 ~ 2","1.5 ~ 4.5","겹침"],["(1, −1) 방향 (B의 변 법선)","−2 ~ 2","−1.5 ~ 1.5","겹침"]],"hl":[[2,3]],"note":"B의 변에 수직인 대각선 방향도 검사해요. 여기도 겹쳐요."},
{"t":"table","head":["검사 축","A의 그림자","B의 그림자","결과"],"rows":[["x축 (A의 변 법선)","0 ~ 2","1.5 ~ 4.5","겹침"],["y축 (A의 변 법선)","0 ~ 2","1.5 ~ 4.5","겹침"],["(1, −1) 방향 (B의 변 법선)","−2 ~ 2","−1.5 ~ 1.5","겹침"],["(1, 1) 방향 (B의 변 법선)","0 ~ 4","4.5 ~ 7.5","틈 발견!"]],"hl":[[3,3]],"note":"(1, 1) 방향(색칠한 변의 법선)으로 보면 A의 그림자는 4에서 끝나고 B는 4.5에서 시작해요. 틈이 있으니 충돌이 아니에요. 분리축 하나만 찾으면 바로 검사를 끝낼 수 있어요."}
],"cap":"그림자 값은 꼭짓점과 축 방향의 내적. 여기선 비교만 하므로 축 길이를 정규화하지 않은 값으로 적었다"}
```

## 그림자는 어떻게 구할까: 내적
꼭짓점 하나를 축 방향으로 내적하면 그 축 위의 위치가 나와요. 모든 꼭짓점을 내적해서 **최솟값 ~ 최댓값**이 그 도형의 그림자 구간이에요.

## 코드로 옮기기
```cpp
#include <bits/stdc++.h>
using namespace std;

struct V2 { double x, y; };
using Poly = vector<V2>;                                  // 볼록 다각형 (꼭짓점 순서대로)

pair<double, double> Project(const Poly& p, V2 axis) {   // 축 위의 그림자 구간
    double mn = 1e18, mx = -1e18;
    for (auto& v : p) {
        double d = v.x * axis.x + v.y * axis.y;           // 내적
        mn = min(mn, d);
        mx = max(mx, d);
    }
    return {mn, mx};
}

bool SAT(const Poly& a, const Poly& b, double& depth) {  // 충돌하면 true, depth = 가장 얕은 겹침
    depth = 1e18;
    for (const Poly* p : {&a, &b}) {
        for (size_t i = 0; i < p->size(); ++i) {
            V2 v1 = (*p)[i], v2 = (*p)[(i + 1) % p->size()];
            V2 axis{-(v2.y - v1.y), v2.x - v1.x};         // 변에 수직인 법선
            double len = hypot(axis.x, axis.y);
            axis = {axis.x / len, axis.y / len};          // 겹침 길이를 비교하려고 정규화
            auto [amin, amax] = Project(a, axis);
            auto [bmin, bmax] = Project(b, axis);
            double overlap = min(amax, bmax) - max(amin, bmin);
            if (overlap <= 0) return false;               // 분리축 발견 → 바로 끝
            depth = min(depth, overlap);
        }
    }
    return true;
}

bool AABB(const Poly& a, const Poly& b) {                // 비교용: 감싸는 사각형끼리 검사
    auto bounds = [](const Poly& p) {
        double x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18;
        for (auto& v : p) { x0 = min(x0, v.x); y0 = min(y0, v.y); x1 = max(x1, v.x); y1 = max(y1, v.y); }
        return array<double, 4>{x0, y0, x1, y1};
    };
    auto A = bounds(a), B = bounds(b);
    return A[0] < B[2] && B[0] < A[2] && A[1] < B[3] && B[1] < A[3];
}

Poly Diamond(double cx, double cy, double r) { return {{cx, cy - r}, {cx + r, cy}, {cx, cy + r}, {cx - r, cy}}; }

int main() {
    Poly A = {{0, 0}, {2, 0}, {2, 2}, {0, 2}};
    double depth;
    Poly B = Diamond(3, 3, 1.5);
    cout << AABB(A, B) << ' ' << SAT(A, B, depth) << ' ';   // AABB는 충돌, SAT는 아님

    Poly C = Diamond(2.5, 2.5, 1.5);                        // 조금 더 가까이
    bool hit = SAT(A, C, depth);
    cout << hit << ' ' << fixed << setprecision(2) << depth << '\n';
    // 출력: 1 0 1 0.35
}
```

## 코드 한 줄씩 읽기
1. `axis{-(dy), dx}` : 변 벡터 (dx, dy)를 90도 돌리면 법선이에요.
2. 정규화 : 축 길이가 1이어야 축마다 겹침 길이를 공정하게 비교할 수 있어요. 충돌 여부만 볼 거면 생략해도 돼요.
3. `depth` : 가장 적게 겹친 축의 겹침 길이. 그 축 방향으로 그만큼 밀어내면 두 도형이 떨어져요(최소 이동 벡터, MTV). 마름모를 (2.5, 2.5)로 옮기면 (1, 1) 방향으로 약 0.35만큼 겹쳐요.

## 알아 둘 점
- **볼록 도형에만** 쓸 수 있어요. 오목한 모양은 볼록 조각 여러 개로 나눠서 검사해요.
- 2D 사각형 두 개는 축 4개(평행한 변은 같은 축이라 실제로는 2 + 2), 3D OBB 두 개는 면 법선 6개 + 변끼리 외적 9개 = 15개를 검사해요.
- 실제 게임에서는 먼저 싼 검사(AABB, 구)로 후보를 거르고(Broad Phase), 남은 쌍에만 SAT 같은 정밀 검사(Narrow Phase)를 해요.

```quiz
{"q":"두 다각형을 SAT로 검사하다가 첫 번째 축에서 틈을 찾았다. 나머지 축도 검사해야 할까?","a":"**아니요.** 분리축이 하나라도 있으면 충돌이 아니라는 게 확정이라 바로 끝내요. 반대로 '충돌'이라고 말하려면 모든 축을 검사해야 해요."}
```

## 한 줄 정리
볼록 도형을 각 변의 법선 축에 투영했을 때 한 축에서라도 그림자에 틈이 있으면 충돌이 아니다. 모두 겹치면 충돌이고, 가장 얕게 겹친 축이 밀어낼 방향이다.

@@@ gfx|터널링과 CCD
> 먼저 보면 좋은 강의: [[game:히트박스 / 허트박스]]

## 문제 상황
총알이 얇은 벽을 그냥 통과해요. 빠른 대시 공격이 적을 뚫고 지나가는데 데미지가 안 들어가요. 프레임이 떨어지는 저사양 PC에서만 캐릭터가 벽을 뚫고 나가기도 해요. 모두 **터널링** 때문이에요.

## 왜 생길까
게임은 연속된 시간을 보지 못하고 **프레임마다 한 장씩 찍은 사진**만 봐요. 사진마다 "지금 벽과 겹쳤나?"만 검사하면(이산 충돌 검사), 사진과 사진 사이에 벽을 지나가 버린 물체는 잡을 수 없어요.

```diagram
{"t":"steps","frames":[
{"t":"grid","g":[".o...#...."],"note":"총알이 한 프레임에 3칸씩 오른쪽으로 날아가요. 벽은 5번 칸이에요."},
{"t":"grid","g":["....o#...."],"note":"다음 프레임: 4번 칸. 벽 바로 앞이지만 겹치지 않았어요."},
{"t":"grid","g":[".....#.o.."],"note":"다음 프레임: 7번 칸. 벽을 이미 지나쳤어요. 어느 사진에서도 벽과 겹친 적이 없으니 충돌을 놓쳤어요."},
{"t":"grid","g":["....S#.G.."],"path":[[0,6]],"note":"해결: 이전 위치(S)에서 이번 위치(G)까지 선을 그어(스윕) 그 사이에 벽이 있는지 검사해요. 5번 칸의 벽과 만나니 충돌! 연속 충돌 검사(CCD)의 기본 아이디어예요."}
],"cap":"한 프레임 이동 거리가 물체·벽 두께보다 크면 이산 검사로는 놓친다"}
```

## 움직이는 그림으로 보기
공이 프레임마다 뚝뚝 끊겨 이동하는 걸 한 칸씩 넘겨 보세요. 속도와 벽 두께를 바꾸면 운 좋게 걸릴 때도 있고 그냥 지나갈 때도 있어요.

**CCD**로 바꾸면 같은 속도에서도 항상 잡혀요.

```anim
{"k": "tunnel", "cap": "연한 원은 이전 프레임의 위치예요. 프레임과 프레임 사이에서 벽을 건너뛰면 겹침 검사로는 알 수 없어요"}
```

## 얼마나 빠르면 위험할까
총알 속도 3,000cm/s, 30fps면 한 프레임에 **100cm**를 움직여요. 벽 두께가 20cm면 그냥 지나칠 수 있어요. 같은 총알이라도 120fps에서는 프레임당 25cm라 덜 놓쳐요. 그래서 '프레임이 떨어질 때만 생기는 버그'가 돼요.

## 코드로 확인하기
```cpp
#include <bits/stdc++.h>
using namespace std;

bool DiscreteHit(double x, double wallMin, double wallMax) {   // 지금 위치만 검사
    return x >= wallMin && x <= wallMax;
}

bool SweptHit(double x0, double x1, double wallMin, double wallMax, double& t) {   // 이동 구간 전체 검사
    double lo = min(x0, x1), hi = max(x0, x1);
    if (hi < wallMin || lo > wallMax) return false;
    t = (x1 != x0) ? clamp((wallMin - x0) / (x1 - x0), 0.0, 1.0) : 0.0;   // 구간의 몇 % 지점에서 닿았나
    return true;
}

int main() {
    const double wallMin = 5.0, wallMax = 5.2;   // 두께 0.2짜리 벽
    double x = 1, v = 3;                         // 프레임당 3씩 이동
    int discreteHits = 0, sweptFrame = -1;
    double hitX = 0;
    for (int frame = 1; frame <= 4; ++frame) {
        double nx = x + v;
        if (DiscreteHit(nx, wallMin, wallMax)) ++discreteHits;
        double t;
        if (sweptFrame < 0 && SweptHit(x, nx, wallMin, wallMax, t)) {
            sweptFrame = frame;
            hitX = x + (nx - x) * t;             // 실제로 닿은 위치
        }
        x = nx;
    }
    cout << discreteHits << ' ' << sweptFrame << ' ' << hitX << '\n';
    // 출력: 0 2 5
}
```

위치는 1 → 4 → 7 → 10 → 13. 이산 검사는 한 번도 벽(5~5.2)에 걸리지 않았고, 스윕(Sweep) 검사는 2번째 프레임(4 → 7)에서 x = 5 지점의 충돌을 찾았어요.

## 해결 방법들
```diagram
{"t":"table","head":["방법","어떻게","비용과 주의"],"rows":[["스윕 / 레이캐스트","이전 위치 → 새 위치 경로를 검사","가장 흔함. 투사체·근접 무기 궤적에 적합"],["물리 엔진 CCD 옵션","강체마다 연속 충돌 검사를 켬","비싸서 빠른 물체에만 켬"],["서브스텝","한 프레임 물리를 여러 번 잘게 나눠 계산","프레임당 비용이 배로 늘어남"],["두께·속도 제한","벽을 두껍게, 최고 속도를 제한","간단하지만 근본 해결은 아님"]],"cap":"총알은 보통 '물체'가 아니라 레이캐스트(히트스캔)나 스윕으로 처리한다"}
```

## 언리얼에서는
- `SetActorLocation(..., bSweep = true)`나 `AddActorWorldOffset`의 Sweep 옵션을 켜면 이동 경로를 스윕해서 막히는 곳에서 멈추고 Hit 결과를 줘요.
- ProjectileMovementComponent와 CharacterMovementComponent는 기본적으로 스윕으로 움직여요.
- 물리 시뮬레이션하는 바디는 콜리전(Collision) 설정의 **Use CCD**를 켜요.
- 근접 무기는 무기 소켓(Socket)의 **이전 프레임 위치 → 현재 위치**로 `SweepMultiByChannel`을 해서 휘두르는 궤적 전체를 검사해요.

```quiz
{"q":"고정 60fps 서버에서는 괜찮던 대시 공격이, 클라이언트 30fps 환경에서만 적을 뚫고 지나간다. 원인과 해결책은?","a":"30fps에서는 프레임당 이동 거리가 두 배라 **터널링**이 생겨요. 이동을 스윕으로 처리하거나, 대시 궤적 전체를 캡슐 스윕으로 검사해 판정해요."}
```

## 한 줄 정리
프레임마다 위치만 검사하면 빠른 물체가 얇은 물체를 건너뛴다(터널링). 이전 위치에서 새 위치까지 스윕·레이캐스트하거나 CCD를 켜서 이동 경로 전체를 검사한다.

@@@ gfx|물리 적분 (오일러 · 반암시적 오일러)
> 먼저 보면 좋은 단어장 카드: 게임 루프와 델타 타임(Delta Time), 고정 타임스텝(Timestep)

## 문제 상황
점프 높이가 PC마다 달라요. 144Hz 모니터에서는 점프가 더 높이 올라가고, 30fps로 떨어지면 낮아져요. 스프링에 매단 물체는 시간이 지날수록 점점 더 크게 흔들리다 날아가 버려요. 원인은 **위치와 속도를 프레임마다 갱신하는 방법(적분)**에 있어요.

## 용어 먼저 짚기
- **가속도(a)**: 속도가 변하는 빠르기. 중력이면 아래쪽으로 일정.
- **적분**: 가속도 → 속도 → 위치를 시간에 따라 쌓아 가는 계산. 게임에서는 프레임마다 dt만큼 조금씩 더해요.

## 두 가지 순서
```diagram
{"t":"steps","frames":[
{"t":"flow","s":["위치 += 옛 속도 × dt","속도 += 가속도 × dt"],"hl":[0],"note":"명시적 오일러: 위치를 먼저, 이번 프레임이 시작될 때의 '옛 속도'로 옮겨요. 가장 직관적이지만 에너지가 조금씩 늘어나요. 점프가 실제보다 높고, 진동은 점점 커져요."},
{"t":"flow","s":["속도 += 가속도 × dt","위치 += 새 속도 × dt"],"hl":[0],"note":"반암시적 오일러: 순서만 바꿔 속도를 먼저 갱신하고, '새 속도'로 위치를 옮겨요. 계산량은 똑같은데 에너지가 거의 보존돼서 훨씬 안정적이에요. 게임 물리 엔진 대부분이 이 방식이에요."}
],"cap":"코드 두 줄의 순서만 바꿔도 결과가 크게 달라진다"}
```

## 점프 높이 비교
초속 10으로 뛰고 중력 30일 때 실제(수학적) 최고 높이는 10² / (2 × 30) ≈ **1.67**이에요.

```diagram
{"t":"table","head":["프레임레이트","명시적 오일러","반암시적 오일러"],"rows":[["30fps","1.83","1.50"],["60fps","1.75","1.58"],["144fps","1.70","1.63"],["정답","1.67","1.67"]],"hl":[[0,1],[0,2]],"cap":"dt가 클수록(프레임이 낮을수록) 정답에서 멀어진다. 방법이 달라도 '프레임레이트마다 다르다'는 문제는 남는다"}
```

반암시적 오일러가 안정적이긴 해도, **dt가 프레임마다 다르면 결과도 달라져요.** 그래서 물리는 **고정 타임스텝**으로 돌려요. 실제 프레임 시간을 '통'에 모았다가 정해진 크기(예: 1/60초)만큼 꺼내 물리를 한 걸음씩 진행하는 방식이에요.

## 움직이는 그림으로 보기
위 표의 숫자를 눈으로 확인해 볼게요. 세 공이 같은 힘으로 동시에 뛰어요. 프레임레이트(Frame Rate)를 10으로 낮추면 차이가 훨씬 커지고, 144로 올리면 거의 같아져요.

```anim
{"k": "integrate", "cap": "명시적 오일러는 정답보다 높이, 반암시적 오일러는 정답보다 낮게 뛰어요. 프레임이 낮을수록(한 걸음이 클수록) 더 어긋나요"}
```

## 코드로 확인하기
```cpp
#include <bits/stdc++.h>
using namespace std;

struct Body { double y = 0, v = 10; };
const double g = 30;

void StepExplicit(Body& b, double dt) { b.y += b.v * dt; b.v -= g * dt; }   // 위치 먼저
void StepSemi(Body& b, double dt)     { b.v -= g * dt; b.y += b.v * dt; }   // 속도 먼저

double JumpHeight(double frameDt, bool semi) {      // 프레임 dt로 바로 물리를 돌릴 때
    Body b;
    double mx = 0;
    while (true) {
        semi ? StepSemi(b, frameDt) : StepExplicit(b, frameDt);
        mx = max(mx, b.y);
        if (b.y < 0) break;
    }
    return mx;
}

double JumpFixed(double frameDt) {                  // 고정 타임스텝: 프레임 dt를 모아 1/60씩 꺼낸다
    const double fixedDt = 1.0 / 60;
    Body b;
    double acc = 0, mx = 0;
    while (b.y >= 0) {
        acc += frameDt;                              // 이번 프레임에 흐른 시간
        while (acc >= fixedDt && b.y >= 0) {
            StepSemi(b, fixedDt);
            mx = max(mx, b.y);
            acc -= fixedDt;
        }
    }
    return mx;
}

double SpringMax(bool semi) {                        // 용수철: 진폭이 유지되는가
    double x = 1, v = 0, dt = 0.1, mx = 0;
    for (int i = 0; i < 1000; ++i) {
        double a = -x;
        if (semi) { v += a * dt; x += v * dt; }
        else      { x += v * dt; v += a * dt; }
        mx = max(mx, fabs(x));
    }
    return mx;
}

int main() {
    cout << fixed << setprecision(2);
    cout << JumpHeight(1.0 / 30, true) << ' ' << JumpHeight(1.0 / 144, true) << ' ';
    cout << JumpHeight(1.0 / 30, false) << ' ';
    cout << JumpFixed(1.0 / 30) << ' ' << JumpFixed(1.0 / 144) << ' ';
    cout << (SpringMax(false) > 10) << ' ' << (SpringMax(true) < 1.01) << '\n';
    // 출력: 1.50 1.63 1.83 1.58 1.58 1 1
}
```

## 코드 한 줄씩 읽기
1. `JumpHeight(1/30)` 1.50, `JumpHeight(1/144)` 1.63 : 같은 점프가 프레임레이트(Frame Rate)에 따라 달라요.
2. `JumpFixed` : 30fps든 144fps든 물리는 항상 1/60초 단위로 진행되니 둘 다 **1.58**로 같아요. 30fps에서는 한 프레임에 물리 2걸음, 144fps에서는 대부분 프레임에 0~1걸음이에요.
3. `SpringMax(false) > 10` : 명시적 오일러는 진폭 1로 시작한 용수철이 10배 넘게 커져요(실제로는 100배 이상). 반암시적은 1 근처를 유지해요.

## 고정 타임스텝의 남은 숙제
물리가 1/60초마다 움직이는데 화면은 144fps로 그리면, 같은 물리 상태를 여러 번 그려 움직임이 계단처럼 보여요. 그래서 남은 시간(acc / fixedDt 비율)만큼 **이전 상태와 현재 상태를 보간**해서 그려요. 언리얼은 물리 서브스텝 옵션(Substepping)과 비동기 물리 틱으로 비슷한 일을 해요.

```quiz
{"q":"고정 타임스텝 루프에서 한 프레임이 2초 걸리는 큰 렉이 생기면 무슨 일이 생길까? 어떻게 막을까?","a":"acc에 2초가 쌓여 물리를 120번 돌려야 하고, 그게 또 프레임을 느리게 만들어 **죽음의 소용돌이**가 생길 수 있어요. 한 프레임에 처리할 최대 걸음 수(또는 acc 최댓값)를 제한해서 막아요."}
```

## 한 줄 정리
속도를 먼저 갱신하고 새 속도로 위치를 옮기는 반암시적 오일러가 안정적이다. 그래도 dt가 바뀌면 결과가 바뀌니, 물리는 고정 타임스텝으로 돌리고 그릴 때 보간한다.

@@@ ue|내비메시 (NavMesh)
> 먼저 보면 좋은 강의: [[algo:A*]], [[game:스티어링 행동 (Seek · Flee · Arrive)]]

## 문제 상황
보스가 플레이어를 쫓아 기둥을 돌아와야 해요. 맵을 작은 격자로 나눠 A*를 하면 큰 3D 맵에서는 칸이 수백만 개라 느리고, 길도 계단처럼 꺾여요. 길목마다 점(웨이포인트)을 찍어 두는 방법은 손이 많이 가고, 점 사이 말고는 갈 수 없어서 움직임이 부자연스러워요.

**내비메시(Navigation Mesh)**는 **걸어 다닐 수 있는 바닥을 볼록 다각형 그물**로 덮어 두는 방법이에요. 다각형 하나 안에서는 어디든 직선으로 갈 수 있으니, 다각형 단위로 길을 찾으면 돼요.

## 굽기: 캐릭터에 맞춰 바닥 만들기
레벨에 **Nav Mesh Bounds Volume**을 놓으면 엔진이 그 안의 지형을 보고 내비메시를 자동으로 만들어요(굽기, 빌드). 이때 캐릭터 정보를 반영해요.
- **반지름**: 벽에서 그만큼 떨어진 곳까지만 바닥으로 인정해요. 몸이 벽에 박히지 않게요.
- **높이**: 천장이 낮은 곳은 제외해요.
- **오를 수 있는 경사·턱 높이**: 그보다 가파르거나 높으면 끊어요.

에디터에서 **P 키**를 누르면 초록색으로 내비메시를 볼 수 있어요.

## 길찾기 두 단계
```diagram
{"t":"steps","frames":[
{"t":"graph","box":true,"n":[["P1 (출발)",60,150],["P2",180,80],["P3",180,220],["P4",310,80],["P5",310,220],["P6 (도착)",440,150]],"e":[["P1 (출발)","P2"],["P1 (출발)","P3"],["P2","P4"],["P3","P5"],["P4","P6 (도착)"],["P5","P6 (도착)"],["P2","P3"]],"note":"내비메시의 다각형들을 노드로, 변을 공유하는 이웃을 간선으로 보면 그래프가 돼요. 다각형 수는 격자 칸보다 훨씬 적어요."},
{"t":"graph","box":true,"n":[["P1 (출발)",60,150],["P2",180,80],["P3",180,220],["P4",310,80],["P5",310,220],["P6 (도착)",440,150]],"e":[["P1 (출발)","P2"],["P1 (출발)","P3"],["P2","P4"],["P3","P5"],["P4","P6 (도착)"],["P5","P6 (도착)"],["P2","P3"]],"hs":["P1 (출발)","P2","P4","P6 (도착)"],"he":[["P1 (출발)","P2"],["P2","P4"],["P4","P6 (도착)"]],"note":"① 이 그래프에서 A*로 '지나갈 다각형 목록(통로)'을 구해요: P1 → P2 → P4 → P6."},
{"t":"graph","pt":true,"dir":true,"n":[["S",40,210,"출발"],["c1",140,110,""],["c2",255,70,""],["c3",370,120,""],["K",255,160,"기둥 모서리"],["G",470,210,"도착"]],"e":[["S","c1"],["c1","c2"],["c2","c3"],["c3","G"],["S","K"],["K","G"]],"he":[["S","K"],["K","G"]],"note":"② 다각형 중심을 이으면 지그재그 길(회색)이 돼요. 그래서 통로 안에서 줄을 팽팽하게 당기듯 꼭 필요한 모서리에서만 꺾는 길(색칠)로 다듬어요(String Pulling, Funnel 알고리즘)."}
],"cap":"다각형 그래프에서 A*로 통로를 찾고, 통로 안에서 최단 경로로 다듬는다"}
```

## 경로를 따라 움직이기
`MoveTo`(비헤이비어 트리 태스크)나 `AIController::MoveToActor`를 부르면 위 과정으로 경로 점들을 얻고, 캐릭터 무브먼트가 다음 점을 향해 움직여요. 마지막 점에서는 감속해서 멈춰요(스티어링의 Arrive와 같은 역할).

## 자주 부딪히는 문제
```diagram
{"t":"table","head":["증상","원인","해결"],"rows":[["큰 보스가 좁은 통로에 끼어 멈춤","내비메시는 작은 몹 반지름으로만 구워짐","Supported Agents에 보스 크기 에이전트를 추가해 따로 굽기"],["문이 열려도 지나가지 않음","정적으로 구운 내비메시라 갱신 안 됨","Runtime Generation을 Dynamic으로, 또는 Nav Modifier로 영역 비용 조절"],["점프해서 건너야 하는 틈을 못 감","내비메시가 끊겨 있음","Nav Link Proxy로 두 지점을 연결"],["몹끼리 뭉쳐 서로 밀어냄","경로는 같고 서로를 모름","RVO 회피나 Detour Crowd AI Controller 사용"]],"cap":"경로 찾기 문제의 대부분은 '내비메시가 실제와 다르게 구워진 것'에서 온다"}
```

!> 동적 내비메시 재생성은 비용이 있어요. 넓은 맵 전체를 Dynamic으로 두기보다, 바뀌는 곳만 Nav Modifier나 Dynamic Modifiers Only 모드로 처리하는 게 좋아요.

```quiz
{"q":"보스와 일반 몹이 같은 내비메시를 쓰는데 보스만 벽에 몸이 박힌 채 움직인다. 이유는?","a":"내비메시가 **일반 몹의 반지름 기준**으로 구워져 벽 가까이까지 바닥으로 인정됐기 때문이에요. 보스 크기의 에이전트를 따로 정의해 그 기준으로 구운 내비메시를 쓰게 해야 해요."}
```

## 한 줄 정리
걸을 수 있는 바닥을 캐릭터 크기에 맞춘 볼록 다각형 그물로 굽고, 다각형 그래프(Graph)에서 A*로 통로를 찾은 뒤 String Pulling으로 최단 경로로 다듬어 따라간다.

@@@ ue|블랙보드
> 먼저 보면 좋은 강의: [[game:보스 패턴 설계 (페이즈 · 쿨다운 · 가중치)]] (단어장의 비헤이비어 트리 카드도 함께)

## 언리얼 AI의 역할 분담
보스 AI를 만들 때 언리얼은 일을 네 부분으로 나눠요.

```diagram
{"t":"graph","dir":true,"box":true,"n":[["AI Perception",80,60],["AIController",280,60],["블랙보드",280,170],["비헤이비어 트리",480,170],["Pawn (보스)",480,60]],"e":[["AI Perception","AIController","감지 이벤트"],["AIController","블랙보드","키 쓰기"],["비헤이비어 트리","블랙보드","키 읽기"],["AIController","Pawn (보스)","빙의·조종"],["비헤이비어 트리","Pawn (보스)","태스크 실행"]],"hs":["블랙보드"],"cap":"감각(Perception)이 쓰고, 두뇌(Behavior Tree)가 읽는 공용 메모장이 블랙보드"}
```

- **AI Perception**: 눈과 귀. 플레이어를 봤다, 소리를 들었다를 알려 줘요.
- **AIController**: AI의 '플레이어'. 폰에 빙의해서 조종하고, 감지 결과를 블랙보드(Blackboard)에 적어요.
- **블랙보드**: 판단 재료를 적는 메모장. 키(이름)와 값으로 돼 있어요.
- **비헤이비어 트리(Behavior Tree)**: 메모장을 보고 지금 무엇을 할지 고르는 의사 결정 나무.

## 왜 메모장을 따로 둘까
트리(Tree)가 직접 "플레이어가 보이나?"를 매번 계산하면 트리가 감지 방식까지 알아야 해요. 블랙보드를 사이에 두면 **감지 방법을 바꿔도 트리는 그대로**예요. 트리는 'TargetActor 키에 값이 있나?'만 보면 되니까요(옵저버 패턴처럼 결합을 끊는 구조예요).

```diagram
{"t":"table","head":["키","타입","누가 쓰나","누가 읽나"],"rows":[["TargetActor","Object","AIController (보았을 때)","전투 가지의 데코레이터, MoveTo"],["LastSeenLocation","Vector","AIController (놓쳤을 때)","수색 가지의 데코레이터, MoveTo"],["Phase","Int","보스 체력 변경 이벤트","패턴 선택 태스크"],["SelectedPattern","Name","패턴 선택 태스크","공격 태스크"]],"cap":"키 하나하나가 '누가 쓰고 누가 읽는지'를 정해 두면 AI 버그를 추적하기 쉽다"}
```

## 장면으로 보기
트리의 최상단 **Selector**는 왼쪽(우선순위 높은) 가지부터 조건이 맞는 첫 가지를 실행해요. 가지마다 붙은 **데코레이터**가 블랙보드 키를 검사하는 조건이에요.

```diagram
{"t":"steps","frames":[
{"t":"tree","tree":["Selector",["전투",["다가가기"],["패턴 선택"],["공격"]],["수색",["마지막 위치로"],["둘러보기"]],["순찰"]],"hs":["순찰"],"note":"처음엔 TargetActor도 LastSeenLocation도 비어 있어요. 전투·수색 데코레이터가 실패하니 순찰 가지를 실행해요."},
{"t":"tree","tree":["Selector",["전투",["다가가기"],["패턴 선택"],["공격"]],["수색",["마지막 위치로"],["둘러보기"]],["순찰"]],"hs":["전투","다가가기"],"note":"Perception이 플레이어를 감지 → AIController가 TargetActor를 씀. 전투 데코레이터의 Observer Aborts(Lower Priority)가 켜져 있으면, 키가 바뀌는 순간 실행 중이던 순찰을 즉시 끊고 전투로 넘어가요."},
{"t":"tree","tree":["Selector",["전투",["다가가기"],["패턴 선택"],["공격"]],["수색",["마지막 위치로"],["둘러보기"]],["순찰"]],"hs":["수색","마지막 위치로"],"note":"플레이어가 시야에서 사라짐 → TargetActor를 지우고 LastSeenLocation에 마지막 위치를 남겨요. 전투 조건이 깨져(Observer Aborts Self) 수색 가지로 내려가요."},
{"t":"tree","tree":["Selector",["전투",["다가가기"],["패턴 선택"],["공격"]],["수색",["마지막 위치로"],["둘러보기"]],["순찰"]],"hs":["순찰"],"note":"둘러봐도 없으면 수색 태스크가 LastSeenLocation을 지워요. 다시 순찰로 돌아가요."}
],"cap":"감지가 블랙보드를 바꾸고, 데코레이터가 그 변화를 보고 가지를 바꾼다"}
```

## 코드로 흉내 내기
```cpp
#include <bits/stdc++.h>
using namespace std;

struct Blackboard {
    optional<int> targetActor;                    // 보고 있는 대상
    optional<pair<int, int>> lastSeenLocation;    // 마지막으로 본 위치
};

string SelectBranch(const Blackboard& bb) {       // Selector: 위에서부터 조건이 맞는 첫 가지
    if (bb.targetActor) return "전투";
    if (bb.lastSeenLocation) return "수색";
    return "순찰";
}

int main() {
    Blackboard bb;
    vector<string> log;
    log.push_back(SelectBranch(bb));              // 아무것도 모름

    bb.targetActor = 7;                           // Perception: 플레이어(7) 발견
    bb.lastSeenLocation = make_pair(10, 4);
    log.push_back(SelectBranch(bb));
    log.push_back(SelectBranch(bb));              // 계속 보이는 중

    bb.targetActor.reset();                       // 시야에서 놓침 (위치는 남김)
    log.push_back(SelectBranch(bb));

    bb.lastSeenLocation.reset();                  // 수색 끝
    log.push_back(SelectBranch(bb));

    for (auto& s : log) cout << s << ' ';
    cout << '\n';
    // 출력: 순찰 전투 전투 수색 순찰
}
```

`SelectBranch`는 감지 방법을 전혀 몰라요. 블랙보드 값만 보고 결정해요. 감지를 소리로 바꾸든, 보스전 연출 스크립트가 강제로 타깃을 지정하든 트리는 그대로예요.

## 실전 팁
- 블랙보드 키는 **AIController에서만 쓰는** 식으로 쓰는 쪽을 정해 두면 "누가 이 값을 바꿨지?"를 추적하기 쉬워요.
- 매 Tick마다 확인할 게 있으면 태스크보다 **서비스**(가지에 붙어 주기적으로 실행)에서 블랙보드를 갱신해요. 예: 0.2초마다 플레이어와의 거리 갱신.
- 디버깅은 PIE 중 AI를 선택하고 **'(어퍼스트로피) 키**로 AI 디버거(Debugger)를 열면 블랙보드 값과 실행 중인 가지를 실시간으로 볼 수 있어요.

```quiz
{"q":"순찰 중 플레이어를 봤는데 순찰 경로 끝까지 간 다음에야 전투를 시작한다. 무엇을 확인해야 할까?","a":"전투 가지 데코레이터의 **Observer Aborts** 설정이에요. None이면 현재 가지(순찰)가 끝날 때까지 기다려요. **Lower Priority**(또는 Both)로 바꾸면 TargetActor가 생기는 순간 순찰을 끊고 전투로 넘어가요."}
```

## 한 줄 정리
블랙보드는 감각(Perception·AIController)이 쓰고 두뇌(비헤이비어 트리)가 읽는 공용 메모장이다. 데코레이터가 키를 검사하고, Observer Aborts로 키 변화에 즉시 반응한다.
