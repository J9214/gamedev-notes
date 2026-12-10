"""사이트를 로컬 서버로 띄워 브라우저에서 확인하는 스모크 테스트.

- 모든 강의를 실제 렌더러로 그려 콘솔 오류(잘못된 SVG 좌표 등)가 없는지
- 강의 속 애니메이션을 전부 붙여 처음부터 끝까지, 모드별로 그려 보기
- 단어장 · 추가 학습 · 복습 · 모의면접 탭이 열리는지
- 카드에서 강의를 열고 닫을 수 있는지
사용법: python tests/smoke_test.py
"""
import functools
import http.server
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

SITE = pathlib.Path(__file__).resolve().parent.parent / 'site'


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(QuietHandler, directory=str(SITE))
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    httpd = serve()
    url = f'http://127.0.0.1:{httpd.server_address[1]}/index.html'
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1200, 'height': 900})
        page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
        page.goto(url)
        page.wait_for_selector('article.c')
        cards = page.locator('article.c').count()

        # 1) 모든 강의를 숨은 상자에 그려 본다
        rendered = page.evaluate("""async () => {
            const L = await (await fetch('lectures.json')).json();
            const box = document.createElement('div');
            box.style.cssText = 'position:absolute;left:-99999px;width:900px';
            document.body.appendChild(box);
            let n = 0;
            let anims = 0;
            for (const md of Object.values(L)) {
                box.innerHTML = window.renderLecture(md, () => true, () => true, () => '');
                window.initAnims(box);
                for (const fig of box.querySelectorAll('figure.anim')) {
                    const an = fig._an;
                    if (!an) throw new Error('애니메이션이 붙지 않음: ' + fig.dataset.k);
                    const d = an.dur();
                    for (const u of [0, 0.25, 0.5, 0.75, 1]) an.seek(d * u);   // 처음부터 끝까지 그려 본다
                    for (const b of fig.querySelectorAll('.an-seg button, .an-preset')) { b.click(); an.seek(an.dur()); }
                    anims++;
                }
                window.stopAnims();
                n++;
            }
            box.remove();
            return [n, anims];
        }""")

        # 2) 탭 전환
        for tab in ['#tLearn', '#tReview', '#tIv', '#tMain']:
            page.click(tab)
            page.wait_for_timeout(300)

        # 3) 강의 하나를 UI로 열고 닫기
        page.locator('article.c .lecb').first.click()
        page.wait_for_selector('#lec:not([hidden])')
        title = page.inner_text('#lecT')
        page.keyboard.press('Escape')
        browser.close()
    httpd.shutdown()

    print(f'카드 {cards}개, 강의 {rendered[0]}개 렌더링, 애니메이션 {rendered[1]}개 실행, UI로 연 강의: {title}')
    if errors:
        print(f'오류 {len(errors)}건')
        for e in errors[:20]:
            print(' -', e)
        sys.exit(1)
    print('오류 없음')


if __name__ == '__main__':
    main()
