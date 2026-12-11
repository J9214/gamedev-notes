@@@ web|DispatcherServlet
```meta
{"lv":2,"min":35,"goals":["모든 요청을 한 곳에서 받는 Front Controller 구조의 이점을 설명할 수 있다","요청이 DispatcherServlet에서 컨트롤러를 거쳐 응답이 되기까지의 단계를 말할 수 있다","경로 매칭과 공통 처리를 하는 작은 디스패처를 직접 구현할 수 있다","필터 · 인터셉터 · AOP가 각각 어디에 끼어드는지 구분할 수 있다","컨트롤러가 싱글턴이라는 점이 만드는 주의 사항을 설명할 수 있다"],"pre":["[[net:URL 구조]] — 경로와 쿼리","[[net:HTTP 메서드]] — GET · POST · PUT · DELETE","[[web:Servlet / Servlet Container]] — 요청을 받아 주는 바탕"]}
```

## 이야기로 시작
웹 서버에는 요청이 수백 종류 들어와요. 상품 목록 보기, 상품 상세, 주문하기, 로그인.

요청마다 해야 할 일이 다르지만 **모든 요청에 공통인 일**도 많아요. 로그 남기기, 로그인했는지 확인하기, 한글이 깨지지 않게 인코딩 맞추기, 오류가 나면 정해진 형식으로 응답하기.

이걸 컨트롤러(Controller)마다 반복해서 쓰면 어떻게 될까요? 컨트롤러가 200개면 같은 코드가 200번 복사돼요. 로그 형식을 바꾸려면 200곳을 고쳐야 하고, 한 곳쯤은 빠뜨려요.

Spring MVC는 **모든 요청을 일단 한 곳에서** 받아요. 공통 처리를 한 뒤 알맞은 담당자에게 넘겨요. 그 '한 곳'이 **DispatcherServlet**이에요. 회사의 안내 데스크 같은 존재예요.

## 기초 다지기
?> 용어 세 가지
- **서블릿(Servlet)**: HTTP 요청을 받아 응답을 만드는 자바 클래스.
- **컨트롤러(Controller)**: `@GetMapping("/items/{id}")`처럼 특정 요청을 처리하는 우리가 짠 메서드.
- **Front Controller 패턴**: 모든 요청을 하나의 진입점에서 받는 설계 방식.
?>

?> 디스패치
"보내다, 배치하다"라는 뜻이에요. 프로그래밍에서는 **들어온 것을 보고 알맞은 처리 코드로 넘겨주는 일**을 말해요.

택배 물류 센터가 송장을 보고 상자를 지역별 트럭에 싣는 것과 같아요. DispatcherServlet은 URL과 HTTP 메서드라는 송장을 보고 컨트롤러 메서드로 보내요.
?>

## 핵심 아이디어
*> DispatcherServlet은 모든 HTTP 요청의 단일 진입점이다. 요청이 오면 HandlerMapping에게 담당 컨트롤러 메서드를 묻고, HandlerAdapter를 통해 그 메서드를 호출하고, 반환값을 JSON이나 HTML로 바꿔 응답한다. 인증 · 로깅 · 예외 처리 같은 공통 작업은 이 흐름의 앞뒤에 한 번만 끼워 넣는다. 컨트롤러는 자기 요청에서 무엇을 할지만 쓰면 된다.

```diagram
{"t":"steps","frames":[
{"t":"flow","s":["HTTP 요청 GET /items/3","Tomcat","필터들"],"hl":[2],"note":"요청이 서버(Tomcat)에 도착해 필터를 거쳐요. 인코딩 설정, Spring Security 인증 같은 '웹 전체 공통' 처리가 여기서 일어나요."},
{"t":"flow","s":["DispatcherServlet","HandlerMapping"],"hl":[1],"note":"DispatcherServlet이 받아서 HandlerMapping에게 묻죠. 'GET /items/3을 처리할 메서드가 누구야?' → ItemController.getItem()."},
{"t":"flow","s":["HandlerAdapter","파라미터 채우기","컨트롤러 호출"],"hl":[1],"note":"HandlerAdapter가 메서드 매개변수를 채워요. @PathVariable id에 3을 넣는 식이에요(ArgumentResolver). 그리고 메서드를 호출해요."},
{"t":"flow","s":["Controller","Service","Repository","DB"],"hl":[1],"note":"컨트롤러가 서비스를 부르고, 서비스가 트랜잭션 안에서 리포지토리를 통해 DB를 다뤄요(3계층)."},
{"t":"flow","s":["반환된 DTO","메시지 컨버터(Jackson)","JSON 응답"],"hl":[1],"note":"@RestController라면 반환한 객체를 Jackson이 JSON으로 바꿔 응답 본문에 써요."}
],"cap":"우리가 짜는 건 컨트롤러 메서드뿐이고, 나머지 흐름은 DispatcherServlet이 지휘한다"}
```

- 공통 처리를 한 곳에 모아 **중복을 없앰**.
- 컨트롤러는 "이 요청에 무엇을 할지"에만 집중.
- 컨트롤러 작성 방식이 달라도 HandlerAdapter가 맞춰 주니 확장이 쉬움(Adapter 패턴).

## 먼저 예측해 보기
```quiz
{"q":"모든 API 요청의 처리 시간을 로그로 남기고 싶다. 컨트롤러마다 코드를 넣는 것보다 나은 위치는?","a":"DispatcherServlet 앞뒤의 **필터**나 **인터셉터**(또는 AOP)예요. 공통 처리를 한 곳에서 하는 게 Front Controller 구조의 장점이에요."}
```

## 코드로 옮기기
같은 구조를 작게 만들어 봐요. 모든 요청이 `Dispatch` 하나로 들어오고, 그 안에서 담당 핸들러를 찾아 부르고, 공통 처리를 해요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Request { string method, path; map<string, string> vars; bool loggedIn = true; };
struct Response { int status = 200; string body; };
using Handler = function<Response(const Request&)>;

class Dispatcher {
public:
    void Map(const string& method, const string& pattern, Handler h) { routes_.push_back({method, Split(pattern), move(h)}); }

    Response Dispatch(Request req) {                          // 모든 요청이 이 함수 하나로 들어온다
        Response res;
        if (!req.loggedIn) res = {401, "login required"};     // 공통 처리: 인증 확인 (인터셉터가 하는 일)
        else if (const Route* r = Find(req)) {                // 담당 핸들러 찾기 (HandlerMapping이 하는 일)
            try { res = r->handler(req); }                    // 호출 (HandlerAdapter가 하는 일)
            catch (const exception& e) { res = {500, e.what()}; }   // 공통 처리: 예외를 응답으로 바꾸기
        } else res = {404, "not found"};
        log_ += req.method + " " + req.path + " " + to_string(res.status) + "\n";   // 공통 처리: 기록
        return res;
    }

private:
    struct Route { string method; vector<string> parts; Handler handler; };
    static vector<string> Split(const string& p) {
        vector<string> v; stringstream ss(p); string s;
        while (getline(ss, s, '/')) if (!s.empty()) v.push_back(s);
        return v;
    }
    const Route* Find(Request& req) const {
        auto parts = Split(req.path);
        for (auto& r : routes_) {
            if (r.method != req.method || r.parts.size() != parts.size()) continue;
            map<string, string> vars; bool ok = true;
            for (size_t i = 0; i < parts.size() && ok; ++i) {
                if (r.parts[i].front() == '{') vars[r.parts[i].substr(1, r.parts[i].size() - 2)] = parts[i];   // {id} 자리의 값을 꺼낸다
                else ok = r.parts[i] == parts[i];
            }
            if (ok) { req.vars = vars; return &r; }
        }
        return nullptr;
    }
    vector<Route> routes_;
    string log_;
};

int main() {
    Dispatcher d;
    d.Map("GET", "/items/{id}", [](const Request& r) { return Response{200, "item " + r.vars.at("id")}; });
    d.Map("POST", "/orders", [](const Request&) -> Response { throw runtime_error("out of stock"); });

    Response a = d.Dispatch({"GET", "/items/3"});
    Response b = d.Dispatch({"GET", "/nothing"});
    Response c = d.Dispatch({"POST", "/orders"});
    Response e = d.Dispatch({"GET", "/items/3", {}, false});
    cout << a.body << " | " << b.status << ' ' << c.status << ' ' << e.status << '\n';
}
// 출력: item 3 | 404 500 401
```

## 코드 한 줄씩 읽기
1. `d.Map("GET", "/items/{id}", ...)` : Spring의 `@GetMapping("/items/{id}")`에 해당해요. "이 메서드와 이 경로 모양은 이 함수가 담당"이라고 등록해요.
2. `Find` : 요청의 메서드와 경로를 등록된 모양과 하나씩 비교해요. `{id}` 자리는 무엇이든 맞는 것으로 보고 그 값을 꺼내 `vars`에 담아요. `@PathVariable`이 받는 값이에요.
3. `r->handler(req)` : 찾은 핸들러를 불러요. 핸들러 두 개는 **인증도, 로그도, 예외 처리도 모르고** 자기 일만 해요.
4. 출력 `404` : 맞는 핸들러가 없으면 디스패처가 직접 404를 만들어요. 컨트롤러는 불리지도 않아요.
5. 출력 `500` : 핸들러가 예외를 던져도 프로그램이 죽지 않아요. 한 곳에서 잡아 응답으로 바꿔요.
6. 출력 `401` : 로그인하지 않은 요청은 핸들러를 찾기도 전에 돌려보내요.

Spring에서 우리가 쓰는 코드는 핸들러 부분뿐이에요.

```text
@RestController
@RequestMapping("/items")
public class ItemController {

    private final ItemService itemService;        // 생성자 주입

    @GetMapping("/{id}")
    public ItemResponse getItem(@PathVariable Long id) {
        return itemService.find(id);              // 반환한 객체는 JSON으로 바뀌어 나간다
    }
}
```

경로 매칭, `id`를 `Long`으로 바꾸기, 반환한 객체를 JSON으로 바꾸기, 예외를 응답으로 바꾸기는 전부 위의 흐름이 해 줘요.

## 더 깊이: 공통 처리를 끼워 넣는 세 자리
"모든 요청에 공통인 일"을 넣을 수 있는 자리가 세 군데 있어요. 어디에 넣느냐에 따라 볼 수 있는 정보와 영향 범위가 달라요.

```diagram
{"t":"flow","s":["요청","필터","DispatcherServlet","인터셉터","컨트롤러 메서드 (AOP가 감쌈)","서비스 · 리포지토리"],"hl":[1,3,4],"cap":"바깥에서 안으로 들어갈수록 요청보다 '어떤 코드가 실행되는가'에 가까운 정보를 안다"}
```

```diagram
{"t":"table","head":["","필터","인터셉터","AOP"],"rows":[["위치","DispatcherServlet 앞. 서블릿 컨테이너가 관리","DispatcherServlet 안. 컨트롤러 호출 전후","메서드 호출을 감쌈. 컨트롤러 · 서비스 어디든"],["아는 것","날것의 HTTP 요청과 응답","어떤 컨트롤러의 어떤 메서드가 불릴지","메서드의 인자와 반환값, 예외"],["어울리는 일","인코딩, CORS, 보안(인증 필터), 요청 · 응답 본문 감싸기","로그인 확인, 권한 확인, 요청별 로그","트랜잭션, 실행 시간 측정, 재시도"],["Spring의 예외 처리가 닿나","닿지 않는다 (DispatcherServlet 밖)","닿는다","닿는다"]],"cap":"웹 요청 자체의 일은 필터, 컨트롤러와 관련된 일은 인터셉터, 메서드 단위의 일은 AOP"}
```

`@Transactional`이 AOP의 대표적인 예예요. 메서드 앞에서 트랜잭션(Transaction)을 열고 뒤에서 닫는 코드를 Spring이 감싸 넣어요.

예외 처리도 한 곳에 모아요. `@RestControllerAdvice`가 붙은 클래스에 "이 예외는 이 응답으로"를 적어 두면, 어느 컨트롤러에서 던지든 같은 형식으로 나가요. 위 코드의 `catch` 한 줄이 하는 일이에요.

## 더 깊이: 인자와 반환값을 맞춰 주는 장치
컨트롤러 메서드는 `Long id`, `@RequestBody OrderRequest req` 같은 **이미 변환된 값**을 받아요. HTTP 요청은 글자일 뿐인데 누가 바꿔 줄까요?

```diagram
{"t":"table","head":["단계","맡는 것","하는 일"],"rows":[["인자 준비","ArgumentResolver","@PathVariable은 경로에서, @RequestParam은 쿼리에서, @RequestBody는 본문의 JSON에서 값을 꺼내 타입에 맞게 변환"],["검증","Validator","@Valid가 붙은 인자의 제약(@NotNull, @Min …)을 확인. 어기면 컨트롤러를 부르지 않고 400"],["호출","HandlerAdapter","준비한 인자로 메서드를 실행"],["반환값 처리","HttpMessageConverter","@RestController면 반환 객체를 JSON으로. @Controller면 뷰 이름으로 보고 HTML 템플릿을 찾는다"]],"cap":"컨트롤러 메서드의 시그니처가 곧 '무엇을 꺼내 달라'는 주문서"}
```

HandlerAdapter가 끼어 있는 이유도 여기 있어요. 컨트롤러를 쓰는 방식은 여러 가지예요(애너테이션 방식, 예전의 인터페이스 구현 방식, 함수형 방식). DispatcherServlet이 그 차이를 일일이 알 필요 없이, 방식마다 맞는 어댑터가 호출을 대신해 줘요. 새 방식이 생겨도 어댑터만 추가하면 돼요.

## 더 깊이: 컨트롤러는 하나, 스레드는 여럿
요청이 동시에 100개 들어오면 서버(Tomcat)는 스레드 풀(Thread Pool)에서 스레드(Thread) 100개를 꺼내 각각 처리해요. 그런데 **컨트롤러 객체는 하나**예요. Spring이 시작할 때 한 번 만들어 계속 재사용해요.

스레드 100개가 같은 컨트롤러 객체의 메서드를 동시에 실행하는 거예요.

```text
@RestController
public class BadController {
    private User currentUser;                 // 위험: 모든 요청이 이 변수를 함께 쓴다

    @GetMapping("/me")
    public String me(@RequestParam Long id) {
        currentUser = userService.find(id);   // 요청 A가 넣은 값을
        return currentUser.getName();         // 요청 B가 덮어쓴 뒤에 읽을 수 있다
    }
}
```

멤버 변수에 요청마다 다른 값을 넣으면 **다른 사람의 정보가 응답으로 나가요.** 혼자 테스트할 때는 절대 나타나지 않고, 사용자가 몰릴 때만 나타나요.

요청마다 다른 값은 **지역 변수와 메서드 인자**에만 둬요. 지역 변수는 스레드마다 따로 있는 스택(Stack)에 놓이니 섞이지 않아요. 컨트롤러와 서비스의 멤버로는 바뀌지 않는 것(주입받은 다른 빈, 설정값)만 둬요.

스레드 풀의 크기도 한계예요. 스레드가 200개인데 요청 200개가 모두 느린 DB 쿼리(Query)를 기다리고 있으면, 201번째 요청은 빠른 요청이어도 줄을 서요. 느린 외부 호출 하나가 서버 전체를 멈추게 하는 흔한 경로예요.

## 더 깊이: 같은 구조, 다른 곳
Front Controller는 웹만의 것이 아니에요. "들어오는 것을 한 곳에서 받아 종류별로 넘긴다"는 구조는 게임에도 그대로 있어요.

```diagram
{"t":"table","head":["","Spring MVC","게임 서버의 패킷 처리","게임 클라이언트의 입력"],"rows":[["들어오는 것","HTTP 요청","패킷","키 · 버튼 이벤트"],["송장","메서드 + 경로","패킷 번호 (opcode)","입력 액션"],["한 곳에서 받는 것","DispatcherServlet","패킷 디스패처","입력 시스템"],["표","HandlerMapping","번호 → 핸들러 함수의 배열","액션 → 콜백 바인딩"],["공통 처리","인증, 로그, 예외 처리","세션 확인, 패킷 검증, 속도 제한","UI가 열려 있으면 게임 입력 막기"]],"cap":"구조를 알면 처음 보는 프레임워크도 읽힌다"}
```

게임 서버에서 패킷(Packet) 번호로 `switch`를 길게 쓰다가 핸들러 표로 바꾸는 리팩터링(Refactoring)이 곧 이 패턴이에요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["증상","흐름의 어디를 볼까"],"rows":[["404가 뜬다","HandlerMapping이 못 찾았다. 경로 오타, 메서드(GET/POST) 불일치, 컴포넌트 스캔 범위"],["400이 뜬다","인자 준비 · 검증 단계. JSON 형식, 타입 변환 실패, @Valid 위반"],["415 / 406이 뜬다","메시지 컨버터. Content-Type이나 Accept 헤더"],["401 / 403이 뜬다","필터(보안)나 인터셉터에서 막혔다. 컨트롤러까지 오지 않았다"],["500이 뜬다","컨트롤러 안쪽에서 예외. 로그의 스택 트레이스"],["컨트롤러에 로그를 찍었는데 안 찍힌다","그 앞 단계에서 이미 돌려보냈다"]],"cap":"상태 코드가 어느 단계에서 끝났는지 알려 준다"}
```

## 흔한 오해
!> 오해: "컨트롤러마다 서블릿이 하나씩 있다." → Spring MVC에서 서블릿은 DispatcherServlet 하나예요. 컨트롤러는 그 서블릿이 불러 주는 평범한 객체예요.

!> 오해: "요청이 올 때마다 컨트롤러 객체가 새로 만들어진다." → 시작할 때 한 번 만들어 모든 요청이 함께 써요. 그래서 요청별 상태를 멤버 변수에 두면 안 돼요.

!> 오해: "필터와 인터셉터는 이름만 다르고 같은 것이다." → 필터는 DispatcherServlet 밖(서블릿 컨테이너)에 있고, 인터셉터는 안에 있어요. 인터셉터는 어떤 컨트롤러 메서드가 불릴지 알고, Spring의 예외 처리 범위 안에 있어요.

## 마무리 퀴즈
```quiz
{"q":"[개념] HandlerMapping과 HandlerAdapter의 역할은 각각 무엇인가?","a":"**HandlerMapping**은 요청의 URL과 HTTP 메서드를 보고 **어떤 컨트롤러 메서드가 담당인지 찾아요.** **HandlerAdapter**는 찾은 핸들러를 **실제로 호출**해요. 인자를 준비하고 반환값을 처리하는 일을 맡아서, DispatcherServlet이 컨트롤러의 작성 방식을 몰라도 되게 해요."}
```

```quiz
{"q":"[적용] `@GetMapping(\"/users/{id}\")`만 있는 서버에 POST /users/7 요청을 보내면 어떻게 되나? 컨트롤러 메서드는 실행되나?","a":"실행되지 않아요. 경로는 맞지만 **HTTP 메서드가 달라서** HandlerMapping이 담당을 찾지 못해요. 경로는 있는데 메서드가 지원되지 않는 경우라 **405 Method Not Allowed**가 응답돼요."}
```

```quiz
{"q":"[적용] 테스트 때는 정상인데 운영 환경에서 가끔 다른 사용자의 주문 내역이 보인다는 신고가 들어왔다. 컨트롤러 코드에서 무엇부터 찾아보나?","a":"컨트롤러나 서비스의 **멤버 변수에 요청별 데이터(현재 사용자, 조회 결과 등)를 저장하는 코드**를 찾아요. 이 객체들은 싱글턴이라 모든 요청 스레드가 공유해요. 동시에 들어온 다른 요청이 값을 덮어쓰면 엉뚱한 사용자의 데이터가 응답돼요. 요청별 값은 지역 변수와 인자로만 다뤄요."}
```

```quiz
{"q":"[면접] Spring MVC에서 요청이 처리되는 흐름을 설명해 주세요.","a":"요청이 필터를 거쳐 **DispatcherServlet**에 도착하면, **HandlerMapping**으로 URL과 메서드에 맞는 컨트롤러 메서드를 찾아요. 인터셉터의 preHandle을 거친 뒤 **HandlerAdapter**가 ArgumentResolver로 인자를 준비해 컨트롤러 메서드를 호출해요. 컨트롤러는 서비스를 호출해 결과를 반환하고, @RestController면 **HttpMessageConverter**가 JSON으로 변환해 응답 본문에 쓰고, 뷰를 쓰는 경우 ViewResolver가 템플릿을 찾아 렌더링해요. 도중에 예외가 나면 ExceptionResolver(@RestControllerAdvice)가 응답으로 바꿔요."}
```

```quiz
{"q":"[꼬리 질문] 필터와 인터셉터의 차이는 무엇이고 각각 언제 쓰나요?","a":"**필터**는 서블릿 컨테이너 수준에서 DispatcherServlet **앞**에 동작해요. Spring MVC와 무관하게 모든 요청에 적용되고 요청 · 응답 객체 자체를 바꿀 수 있어서 인코딩, CORS, 보안 인증에 써요. **인터셉터**는 DispatcherServlet **안**에서 컨트롤러 호출 전후에 동작해요. 어떤 핸들러가 실행될지 알 수 있고 Spring의 예외 처리 범위에 들어가서 로그인 · 권한 확인, 요청 로깅에 써요."}
```

## 한 줄 정리
모든 요청을 DispatcherServlet이 받아 HandlerMapping으로 담당 컨트롤러를 찾고, HandlerAdapter로 호출한 뒤, 결과를 JSON 등으로 바꿔 응답한다. 공통 처리는 필터 · 인터셉터 · AOP에 한 번만 쓰고, 싱글턴인 컨트롤러에는 요청별 상태를 두지 않는다.

## 면접에서 30초로 말하기
> DispatcherServlet은 Spring MVC의 프론트 컨트롤러로, 모든 HTTP 요청을 한 곳에서 받습니다. 요청이 오면 HandlerMapping으로 처리할 컨트롤러 메서드를 찾고, HandlerAdapter가 인자를 준비해 호출합니다. 반환값은 REST 컨트롤러의 경우 HttpMessageConverter가 JSON으로 변환해 응답합니다. 공통 로직을 필터나 인터셉터, 예외 처리기에 모을 수 있어 컨트롤러는 비즈니스 로직 호출에만 집중할 수 있습니다.

## 다음에 볼 강의
- [[web:Front Controller / Adapter 패턴]] — 이 구조의 이름
- [[web:필터 vs 인터셉터]] — 공통 처리의 두 자리
- [[web:@RestControllerAdvice]] — 예외를 한 곳에서 응답으로
- [[web:ArgumentResolver]] — 인자를 준비하는 장치
- [[web:영속성 컨텍스트]] — 컨트롤러 뒤, 서비스 안에서 일어나는 일

@@@ web|영속성 컨텍스트
```meta
{"lv":2,"min":40,"goals":["영속성 컨텍스트가 트랜잭션 동안 엔티티를 보관하고 추적하는 작업대임을 설명할 수 있다","1차 캐시 · 변경 감지 · 쓰기 지연을 작은 모델로 직접 구현할 수 있다","엔티티의 네 상태와 준영속 상태에서 변경이 반영되지 않는 이유를 말할 수 있다","flush와 commit의 차이, flush가 일어나는 시점을 설명할 수 있다","대량 처리와 벌크 쿼리에서 영속성 컨텍스트가 만드는 문제를 말할 수 있다"],"pre":["[[db:트랜잭션]] — 모두 성공하거나 모두 취소","[[web:ORM / JDBC / JPA / Hibernate]] — 객체와 테이블을 잇는 도구","[[web:Entity]] — 테이블의 행에 대응하는 객체"]}
```

## 이야기로 시작
JPA를 처음 쓰면 이상한 경험을 해요. 아이템을 조회해서 가격을 바꿨어요. `save`도 `update`도 부르지 않았어요. 그런데 DB의 값이 바뀌어 있어요.

반대의 경험도 해요. 분명히 값을 바꿨는데 DB는 그대로예요. 어제는 됐던 코드와 거의 같은데요.

두 경우 모두 원인은 하나예요. JPA는 객체와 DB 사이에 **작업대**를 하나 두고 있어요. 작업대 위에 올라와 있는 객체는 지켜보다가 바뀐 것을 알아서 DB에 반영하고, 작업대에서 내려온 객체는 신경 쓰지 않아요.

그 작업대가 **영속성 컨텍스트(Persistence Context)**(Persistence Context)예요.

## 기초 다지기
?> 용어 네 가지
- **엔티티(Entity)**: DB 테이블의 한 행에 대응하는 자바 객체(@Entity).
- **트랜잭션(Transaction)**: "모두 성공하거나 모두 취소"되는 작업 묶음.
- **스냅샷(Snapshot)**: 엔티티를 처음 가져왔을 때의 사본. 바뀌었는지 비교하는 기준.
- **flush**: 모아 둔 변경을 SQL로 DB에 보내는 것. **commit**: 트랜잭션을 확정하는 것.
?>

?> 객체와 테이블은 왜 따로 놀까
DB의 행은 디스크에 있고, 자바 객체는 메모리에 있어요. 객체의 필드를 바꾼다고 디스크의 값이 저절로 바뀌지 않아요.

누군가 "이 객체가 저 행에서 왔고, 지금 값이 달라졌으니 UPDATE를 보내야 한다"를 알고 있어야 해요. 그 누군가가 영속성 컨텍스트예요.
?>

## 핵심 아이디어
*> 영속성 컨텍스트는 트랜잭션 하나 동안 엔티티를 보관하는 작업대다. 조회한 엔티티를 ID로 기억해 두어 같은 것을 다시 찾으면 DB에 가지 않고 같은 객체를 돌려준다(1차 캐시, 동일성). 처음 모습의 사본을 떠 두었다가 끝날 때 비교해서 달라진 것만 UPDATE한다(변경 감지). SQL은 바로 보내지 않고 모아 두었다가 한꺼번에 보낸다(쓰기 지연).

```diagram
{"t":"steps","frames":[
{"t":"flow","s":["@Transactional 메서드 시작","작업대(영속성 컨텍스트) 열림"],"hl":[1],"note":"트랜잭션이 시작되면 빈 작업대가 준비돼요."},
{"t":"flow","s":["findById(1)","DB SELECT","작업대에 보관 + 스냅샷"],"hl":[2],"note":"아이템 1번을 조회하면 DB에서 가져와 작업대에 올리고 사본(스냅샷)을 떠 둬요. 이제 이 엔티티는 '영속 상태'예요."},
{"t":"flow","s":["다시 findById(1)","DB 안 감","작업대에서 바로"],"hl":[2],"note":"같은 트랜잭션에서 또 조회하면 DB에 가지 않고 작업대(1차 캐시)에서 같은 객체를 돌려줘요."},
{"t":"flow","s":["item.setPrice(500)","객체만 바뀜, SQL 없음"],"hl":[1],"note":"값을 바꿔도 이 순간엔 SQL이 나가지 않아요."},
{"t":"flow","s":["메서드 끝 → flush","스냅샷과 비교","UPDATE SQL 전송","commit"],"hl":[2],"note":"트랜잭션이 끝날 때 스냅샷과 현재 값을 비교해(변경 감지, Dirty Checking) 바뀐 필드만 UPDATE를 보내고 커밋해요. save()를 다시 부를 필요가 없어요."}
],"cap":"작업대 위의 엔티티는 바꾸기만 하면 트랜잭션 끝에 자동으로 DB에 반영된다"}
```

## 먼저 예측해 보기
```quiz
{"q":"@Transactional 메서드 안에서 findById로 가져온 엔티티의 이름만 바꾸고 아무것도 안 했다. DB는 바뀔까?","a":"**바뀌어요.** 영속 상태 엔티티라 트랜잭션이 끝날 때 변경 감지가 UPDATE를 보내요."}
```

## 코드로 옮기기
작업대를 직접 만들어 봐요. DB 역할의 객체가 받은 SQL을 기록하게 해서, 언제 무엇이 나가는지 확인해요.

```cpp
#include <bits/stdc++.h>
using namespace std;

struct Item { int id; string name; int price; };
bool operator==(const Item& a, const Item& b) { return a.id == b.id && a.name == b.name && a.price == b.price; }

struct Database {                                   // 진짜 DB 역할. 받은 SQL을 기록한다
    map<int, Item> rows;
    vector<string> sql;
    Item Select(int id) { sql.push_back("SELECT " + to_string(id)); return rows.at(id); }
    void Update(const Item& e) { sql.push_back("UPDATE " + to_string(e.id)); rows[e.id] = e; }
    void Insert(const Item& e) { sql.push_back("INSERT " + to_string(e.id)); rows[e.id] = e; }
};

class PersistenceContext {                          // 트랜잭션 하나 동안 쓰는 작업대
public:
    explicit PersistenceContext(Database& db) : db_(db) {}

    Item* Find(int id) {
        auto it = managed_.find(id);
        if (it != managed_.end()) return &it->second.entity;         // 1차 캐시: 이미 있으면 DB에 가지 않는다
        Item loaded = db_.Select(id);
        Managed& slot = managed_[id] = {loaded, loaded};             // 엔티티와 스냅샷(처음 모습)을 함께 보관
        return &slot.entity;
    }
    Item* Persist(const Item& e) {                                   // 새 엔티티: 바로 INSERT하지 않고 적어 둔다
        pendingInserts_.push_back(e.id);
        Managed& slot = managed_[e.id] = {e, e};
        return &slot.entity;
    }
    void Flush() {                                                   // 모아 둔 변경을 SQL로 내보낸다
        for (int id : pendingInserts_) db_.Insert(managed_[id].entity);
        pendingInserts_.clear();
        for (auto& kv : managed_) {
            Managed& m = kv.second;
            if (!(m.entity == m.snapshot)) { db_.Update(m.entity); m.snapshot = m.entity; }   // 변경 감지: 처음 모습과 다르면 UPDATE
        }
    }
private:
    struct Managed { Item entity, snapshot; };
    Database& db_;
    map<int, Managed> managed_;
    vector<int> pendingInserts_;
};

int main() {
    Database db;
    db.rows[1] = {1, "sword", 100};
    db.rows[2] = {2, "shield", 80};
    {
        PersistenceContext pc(db);                  // 트랜잭션 시작
        Item* a = pc.Find(1);
        Item* b = pc.Find(1);                       // 같은 것을 또 찾는다
        pc.Find(2);                                 // 읽기만 하고 고치지 않는다
        a->price = 150;                             // 값만 바꾼다. 저장 함수는 부르지 않는다
        a->price = 120;                             // 한 번 더 바꾼다
        pc.Persist({3, "potion", 10});
        cout << (a == b) << ' ' << db.sql.size() << ' ';    // 여기까지 DB에 간 것은 SELECT 두 번뿐
        pc.Flush();                                 // 커밋 직전
    }
    for (auto& s : db.sql) cout << s << ", ";
    cout << db.rows[1].price << '\n';
}
// 출력: 1 2 SELECT 1, SELECT 2, INSERT 3, UPDATE 1, 120
```

## 코드 한 줄씩 읽기
1. `managed_` : ID를 키로 엔티티를 보관하는 표예요. 이게 1차 캐시(Cache)의 실체예요.
2. `pc.Find(1)`을 두 번 : 출력의 첫 `1`은 `a == b`, 즉 **같은 객체**라는 뜻이에요. SELECT도 한 번만 나갔어요. 같은 트랜잭션 안에서 같은 ID는 항상 같은 객체예요.
3. `{loaded, loaded}` : 엔티티를 올릴 때 사본을 하나 더 떠 둬요. 이 스냅샷이 "바뀌었는지" 판단하는 기준이에요.
4. `a->price = 150; a->price = 120;` : 이 순간에는 아무 SQL도 나가지 않아요. 출력의 `2`가 그 증거예요(SELECT 두 번뿐).
5. `Flush()` : 여기서 한꺼번에 나가요. 가격을 두 번 바꿨지만 UPDATE는 **한 번**이에요. 마지막 모습만 스냅샷과 비교하니까요.
6. 2번 아이템은 읽기만 했으니 스냅샷과 같아요. UPDATE가 나가지 않아요.
7. `Persist` : 새 아이템의 INSERT도 Flush 때 나가요.

"저장을 안 불렀는데 DB가 바뀐다"의 정체가 5번이에요. 작업대 위의 객체는 트랜잭션이 끝날 때 **자동으로 비교**돼요.

Spring에서는 이 작업대가 `@Transactional` 메서드의 시작과 끝에 맞춰 열리고 닫혀요.

```text
@Transactional
public void changePrice(Long itemId, int newPrice) {
    Item item = itemRepository.findById(itemId).orElseThrow();   // 작업대에 올라옴 (영속)
    item.setPrice(newPrice);                                     // 값만 바꾼다
}   // 메서드가 끝나며 flush → UPDATE, 그리고 commit
```

## 엔티티의 네 가지 상태
- **비영속**: `new Item()`만 한 상태. JPA가 존재를 몰라요.
- **영속**: 작업대 위에 있는 상태(persist했거나 조회함). 변경이 추적돼요.
- **준영속**: 트랜잭션이 끝나 작업대에서 내려온 상태. **값을 바꿔도 DB에 반영되지 않아요.**
- **삭제**: remove로 삭제가 예약된 상태.

컨트롤러(트랜잭션 밖)에서 엔티티 값을 바꾸고 저장되길 기대하는 것. 그 엔티티는 이미 준영속이라 아무 일도 안 일어나요. **변경은 @Transactional이 붙은 서비스 메서드 안에서** 하세요.

"분명히 바꿨는데 반영이 안 된다"가 이 경우예요. 위 모델로 말하면, `PersistenceContext`가 사라진 뒤에 객체의 값을 바꾼 거예요. 비교해 줄 작업대가 없으니 아무 일도 일어나지 않아요.

같은 클래스 안에서 `@Transactional` 메서드를 **직접 호출**했을 때도 같은 증상이 나와요. 트랜잭션은 Spring이 객체를 감싼 바깥에서 걸어 주는데, 안에서 자기 메서드를 부르면 그 바깥을 거치지 않아요. 트랜잭션이 열리지 않았으니 작업대도 없어요.

## 더 깊이: flush는 commit이 아니다
flush는 모아 둔 SQL을 **DB에 보내는 것**이고, commit은 트랜잭션을 **확정하는 것**이에요. flush를 해도 커밋(Commit) 전이면 롤백(Rollback)할 수 있어요.

flush가 일어나는 때는 세 가지예요.

```diagram
{"t":"table","head":["시점","이유"],"rows":[["트랜잭션을 커밋하기 직전","확정하기 전에 변경을 모두 보내야 하니까"],["JPQL 쿼리를 실행하기 직전","쿼리는 DB에서 실행된다. 아직 안 보낸 변경이 있으면 쿼리 결과에 반영되지 않으니 먼저 보낸다"],["직접 flush()를 호출할 때","테스트에서 SQL을 확인하거나 대량 처리 중간에"]],"cap":"flush 뒤에도 영속성 컨텍스트는 비워지지 않는다. 엔티티는 계속 관리된다"}
```

두 번째가 헷갈리는 지점이에요. 아이템의 가격을 바꾼 직후에 "가격이 100보다 큰 아이템을 찾아라"라는 쿼리(Query)를 날리면, JPA가 **먼저 UPDATE를 보내고** 나서 조회해요. 그래야 방금 바꾼 것이 결과에 맞게 나와요.

쓰기 지연에는 예외가 있어요. ID를 DB가 자동으로 매기는 방식(IDENTITY)에서는 INSERT를 해야 ID를 알 수 있어요. 작업대는 ID로 엔티티를 관리하니, 이 경우 `persist`하는 순간 INSERT가 바로 나가요.

## 더 깊이: 1차 캐시가 해 주는 것과 못 해 주는 것
이름에 '캐시'가 있어서 성능 장치로 오해하기 쉬워요. 실제 역할은 조금 달라요.

- **범위가 트랜잭션 하나예요.** 요청이 끝나면 사라져요. 다른 사용자의 요청과 공유되지 않아요. 여러 요청에 걸친 캐시가 필요하면 별도의 장치(2차 캐시, Redis 같은 외부 저장소)를 써요.
- **ID로 찾을 때만 DB를 건너뛰어요.** "이름이 sword인 아이템"처럼 조건으로 찾는 쿼리는 항상 DB로 가요. 다만 돌아온 행의 ID가 이미 작업대에 있으면 **새 객체를 만들지 않고 있던 객체를 돌려줘요.**
- **진짜 가치는 동일성이에요.** 한 트랜잭션 안에서 같은 행은 항상 같은 객체예요. 코드의 한쪽에서 바꾼 값이 다른 쪽에서 조회한 객체에도 보여요. 같은 행을 가리키는 객체가 둘이 되어 서로 다른 값을 갖는 사고가 없어요.

마지막 점이 문제를 만들기도 해요. DB의 값은 바뀌었는데 작업대의 객체가 옛 값인 경우예요.

```text
@Transactional
public void sale() {
    Item item = itemRepository.findById(1L).orElseThrow();   // price = 100 인 객체가 작업대에 올라옴
    itemRepository.discountAll(10);    // UPDATE item SET price = price - 10 (벌크 쿼리: DB에 직접)
    item.getPrice();                   // 여전히 100. 작업대의 객체는 벌크 쿼리를 모른다
}
```

한 번에 여러 행을 고치는 **벌크 쿼리**는 작업대를 거치지 않고 DB를 직접 바꿔요. 작업대 위의 객체는 옛 값을 들고 있어요. 벌크 쿼리 뒤에는 작업대를 비워서(clear) 다시 조회하게 해요.

## 더 깊이: 작업대가 무거워질 때
작업대에 올라온 엔티티는 트랜잭션이 끝날 때까지 메모리에 남아요. 스냅샷까지 있으니 두 배예요. 그리고 flush 때 **전부** 비교해요.

```diagram
{"t":"table","head":["상황","문제","대응"],"rows":[["한 트랜잭션에서 10만 건을 조회해 처리","엔티티와 스냅샷이 메모리에 쌓인다. flush 때 10만 건을 비교","일정 건수마다 flush하고 clear. 또는 엔티티가 아닌 필요한 값만 조회"],["조회만 하는 화면","쓰지도 않을 스냅샷을 뜨고 비교한다","읽기 전용 트랜잭션으로 표시하면 변경 감지를 건너뛸 수 있다"],["10만 건을 일괄 수정","엔티티를 하나씩 바꾸면 UPDATE가 10만 번","벌크 쿼리 한 번. 그 뒤 작업대를 비운다"],["목록 조회 후 각 항목의 연관 데이터 접근","항목마다 추가 쿼리가 나간다 (N+1)","함께 가져오는 조회(fetch join)"]],"cap":"편리함은 엔티티 수가 적을 때의 이야기. 많아지면 직접 관리한다"}
```

작업대가 닫힌 뒤에 생기는 유명한 오류도 있어요. 연관된 데이터를 "필요할 때 가져오기"(지연 로딩)로 설정해 두면, 처음 접근하는 순간 작업대가 DB에서 가져와요. 그런데 트랜잭션이 끝난 뒤(준영속 상태)에 접근하면 가져와 줄 작업대가 없어요. 예외가 나요.

필요한 연관 데이터는 트랜잭션 안에서 미리 가져오거나, 엔티티를 그대로 내보내지 말고 응답용 객체([[web:DTO]])에 값을 옮겨 담아 내보내요.

## 더 깊이: 게임 서버의 같은 고민
이 구조는 JPA만의 발명이 아니에요. 게임 서버가 캐릭터 데이터를 다루는 방식과 거의 같아요.

```diagram
{"t":"table","head":["영속성 컨텍스트","게임 서버"],"rows":[["1차 캐시: ID로 엔티티 보관","접속 중인 캐릭터를 메모리에 올려 두고 ID로 찾는다"],["동일성: 같은 행은 같은 객체","한 캐릭터의 객체는 서버에 하나. 여러 시스템이 같은 객체를 본다"],["변경 감지: 스냅샷과 비교","더티 플래그: 바뀐 필드나 바뀐 캐릭터에 표시"],["쓰기 지연: 모아서 flush","주기적 저장: 몇 분마다, 또는 중요한 순간(거래, 로그아웃)에 DB에 쓴다"],["트랜잭션 범위에서 닫힘","로그아웃할 때 저장하고 메모리에서 내린다"]],"cap":"'메모리의 객체가 원본, DB는 그 기록'이라는 같은 생각"}
```

차이는 범위예요. 웹은 요청 하나(수 밀리초) 동안만 들고 있고, 게임 서버는 접속해 있는 내내(몇 시간) 들고 있어요. 그래서 게임 서버는 "서버가 죽으면 마지막 저장 이후의 변경을 잃는다"는 문제를 따로 다뤄야 해요. 거래처럼 잃으면 안 되는 변경은 모으지 않고 즉시 써요.

## 실제로는 어디에 쓰나
```diagram
{"t":"table","head":["증상","영속성 컨텍스트로 읽기"],"rows":[["save를 안 불렀는데 UPDATE가 나간다","영속 상태의 엔티티를 바꿨다. 변경 감지가 일한 것"],["값을 바꿨는데 반영이 안 된다","트랜잭션 밖(준영속)에서 바꿨다. 또는 같은 클래스 안에서 호출해 트랜잭션이 안 열렸다"],["로그에 SQL이 메서드 끝에 몰려서 찍힌다","쓰기 지연. flush 시점에 한꺼번에 나간다"],["조회 쿼리 직전에 UPDATE가 먼저 나간다","JPQL 실행 전 자동 flush"],["벌크 수정 뒤에 조회했는데 옛 값이 나온다","작업대의 객체가 그대로다. clear가 필요"],["could not initialize proxy 예외","작업대가 닫힌 뒤 지연 로딩에 접근했다"]],"cap":"JPA의 '이상한 동작'은 대부분 작업대의 규칙으로 설명된다"}
```

## 흔한 오해
!> 오해: "엔티티를 수정하면 반드시 save()를 불러야 저장된다." → 영속 상태의 엔티티는 트랜잭션이 끝날 때 변경 감지로 저장돼요. save는 새 엔티티를 올리거나 준영속 엔티티를 다시 붙일 때 필요해요.

!> 오해: "flush하면 DB에 확정된다." → SQL을 보냈을 뿐이에요. 트랜잭션이 롤백되면 함께 취소돼요. 확정은 commit이에요.

!> 오해: "1차 캐시 덕분에 같은 데이터를 여러 번 조회해도 DB에 안 간다." → 같은 트랜잭션 안에서, ID로 찾을 때만이에요. 요청이 달라지거나 조건으로 찾으면 DB에 가요.

## 마무리 퀴즈
```quiz
{"q":"[개념] 변경 감지(Dirty Checking)는 엔티티가 바뀌었는지 어떻게 아는가?","a":"엔티티를 영속성 컨텍스트에 올릴 때 **처음 상태의 사본(스냅샷)**을 함께 보관해요. flush 시점에 현재 엔티티와 스냅샷을 **필드별로 비교**해서 다르면 UPDATE SQL을 만들어요. 값을 바꾸는 순간을 감시하는 게 아니라 끝날 때 비교하는 방식이에요."}
```

```quiz
{"q":"[적용] 한 @Transactional 메서드 안에서 같은 아이템의 가격을 100 → 150 → 120으로 두 번 바꿨다. UPDATE는 몇 번 나가고 최종 값은?","a":"UPDATE는 **한 번**, 값은 **120**이에요. 변경할 때마다 SQL이 나가는 게 아니라 flush 때 마지막 상태를 스냅샷(100)과 비교해 한 번만 보내요. 만약 100 → 150 → 100으로 되돌렸다면 스냅샷과 같아서 UPDATE가 아예 나가지 않아요."}
```

```quiz
{"q":"[적용] 컨트롤러에서 서비스의 @Transactional 메서드로 엔티티를 조회해 받은 뒤, 컨트롤러에서 그 엔티티의 이름을 바꿨다. DB에 반영되나? 이유는?","a":"**반영되지 않아요.** 서비스 메서드가 끝나며 트랜잭션과 영속성 컨텍스트가 닫혔고, 컨트롤러가 받은 엔티티는 **준영속 상태**예요. 지켜보는 작업대가 없어 변경 감지가 일어나지 않아요. 변경은 @Transactional이 붙은 서비스 메서드 안에서 해야 해요."}
```

```quiz
{"q":"[면접] 영속성 컨텍스트가 무엇이고 어떤 이점이 있나요?","a":"엔티티를 영구 저장하는 환경으로, **트랜잭션 범위에서 엔티티를 보관하고 상태를 추적**하는 논리적 공간이에요. 이점은 **1차 캐시**(같은 트랜잭션에서 같은 ID 조회 시 DB에 가지 않음), **동일성 보장**(같은 행은 같은 객체), **변경 감지**(스냅샷과 비교해 바뀐 엔티티를 자동 UPDATE), **쓰기 지연**(SQL을 모아 flush 시점에 전송), **지연 로딩**(연관 엔티티를 실제 사용할 때 조회)이에요."}
```

```quiz
{"q":"[꼬리 질문] flush와 commit의 차이는? flush는 언제 일어나나요?","a":"**flush**는 영속성 컨텍스트의 변경 내용을 SQL로 DB에 **전송**하는 것이고, **commit**은 트랜잭션을 **확정**하는 것이에요. flush 후에도 커밋 전이면 롤백할 수 있어요. flush는 트랜잭션 커밋 직전, JPQL 쿼리 실행 직전, 그리고 직접 호출했을 때 일어나요. flush해도 영속성 컨텍스트가 비워지는 것은 아니고 엔티티는 계속 관리돼요."}
```

## 한 줄 정리
트랜잭션 동안 엔티티를 보관하고 추적하는 작업대. 같은 ID는 같은 객체로, 변경은 스냅샷 비교로 자동 UPDATE, SQL은 모아서 flush 때 보낸다. 작업대에서 내려온 엔티티의 변경은 반영되지 않는다.

## 면접에서 30초로 말하기
> 영속성 컨텍스트는 엔티티를 관리하는 논리적 공간으로, 보통 트랜잭션 범위와 생명 주기를 같이합니다. 조회한 엔티티를 1차 캐시에 보관해 같은 트랜잭션 안에서 동일성을 보장하고, 최초 상태의 스냅샷과 비교해 변경된 엔티티를 자동으로 UPDATE하는 변경 감지를 제공합니다. SQL은 쓰기 지연 저장소에 모았다가 flush 시점에 전송합니다. 트랜잭션이 끝나 준영속 상태가 된 엔티티는 변경해도 반영되지 않으므로 변경은 트랜잭션 안에서 해야 합니다.

## 다음에 볼 강의
- [[web:1차 캐시 / 동일성 보장]] — 같은 ID는 같은 객체
- [[web:Dirty Checking]] — 스냅샷 비교의 세부
- [[web:Flush vs Commit]] — 보내는 것과 확정하는 것
- [[web:@Transactional / 전파]] — 작업대가 열리고 닫히는 범위
- [[web:N+1 문제 · fetch join]] — 지연 로딩이 만드는 쿼리 폭증
