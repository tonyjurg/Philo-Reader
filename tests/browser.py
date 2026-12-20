"""Run from the repo. Requires Playwright Chromium or CHROMIUM pointing to a binary."""

import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Server(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run():
    with (
        ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(Server, directory=str(ROOT))
        ) as server,
        sync_playwright() as pw,
    ):
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/docs/"
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None)
        errors = []
        page = browser.new_page(
            viewport={"width": 1280, "height": 810},
            permissions=["clipboard-read", "clipboard-write"],
        )
        page.set_default_timeout(4000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.goto(url)
        assert page.inner_text(".form") == "νομισθέντα"
        assert "Aorist passive participle" in page.inner_text("#analysis")
        page.hover("#w30")
        preview = page.locator("#wordPreview")
        preview.wait_for(state="visible")
        # A floating preview can overlap the text between pointer moves.
        assert preview.evaluate("""tip => {
            const box = tip.getBoundingClientRect();
            const target = document.elementFromPoint(box.left + 12, box.top + 12);
            return target && !tip.contains(target);
        }""")
        assert "ἀλήθεια" in preview.inner_text()
        assert "truth" in preview.inner_text()
        assert "Accusative feminine singular" in preview.inner_text()
        assert "ἐπικρύψαντες" in preview.inner_text()
        assert "Perseus / Logeion" in preview.inner_text()
        assert "Stanza" in preview.inner_text()
        assert page.inner_text(".form") == "νομισθέντα"
        assert not page.locator("#english *").count()
        page.keyboard.press("Escape")
        assert preview.is_hidden() and page.is_visible("#study")
        page.hover("#w3")
        assert "No dictionary entry" in preview.inner_text()
        page.mouse.move(0, 0)
        preview.wait_for(state="hidden")
        page.focus("#w9")
        page.keyboard.press("Tab")
        preview.wait_for(state="visible")
        assert "νομίζω" in preview.inner_text()
        assert "Aorist passive participle" in preview.inner_text()
        page.keyboard.press("Escape")
        page.click("#more")
        assert page.locator(".candidate").count() == 2
        assert "Stanza output" in page.inner_text("#extra")
        assert page.locator(".sentence[open] .depRow").count() == 32
        assert page.locator('.depRow[aria-current="true"]').get_attribute("data-head") == "6"
        page.click("#parse")
        assert not page.locator(".candidate").count()
        page.click("#textMode")
        assert page.locator(".depRow").first.get_attribute("data-slot") == "1"
        page.click('[data-word="15"]')
        assert page.inner_text(".form") == "διετάξαντο"
        assert page.locator('.depRow[aria-current="true"]').get_attribute("data-head") == "0"
        page.click("#treeMode")
        assert page.locator(".depRow").first.get_attribute("data-slot") == "15"
        page.click("#w10")
        page.click("#head")
        assert page.inner_text(".form") == "ἀκαλλώπιστα"
        page.click("#w15")
        assert "No governor" in page.inner_text("#analysis")
        page.keyboard.press("Escape")
        assert page.is_hidden("#study")
        page.goto(url + "#opif-11")
        page.click("#w479")
        page.click("#parse")
        assert page.locator(".sentence[open]").get_attribute("data-sentence") == "2"
        page.click('.sentence[data-sentence="1"] summary')
        page.locator('.sentence[data-sentence="1"] .depRow').first.wait_for()
        assert page.locator(".sentence[open]").count() == 2
        page.click("#picker")
        page.fill("#number", "106")
        page.press("#number", "Enter")
        page.wait_for_selector("#warning")
        page.click("#warning a")
        page.wait_for_url("**/#opif-105")
        page.keyboard.press("ArrowRight")
        page.wait_for_url("**/#opif-106")
        page.click("#save")
        page.reload()
        assert page.get_attribute("#save", "aria-pressed") == "true"
        page.click("#prev")
        page.click("#saved")
        page.click(".jump")
        page.wait_for_url("**/#opif-106")
        page.click("#copy")
        page.wait_for_selector("#toast")
        assert page.evaluate("navigator.clipboard.readText()") == url + "#opif-106"
        page.click("#cohn")
        assert "1st1K-eng1:106" in page.inner_text("#content")
        with page.expect_download() as download:
            page.click("a[download]")
        assert (
            download.value.path().read_bytes()
            == (ROOT / "docs/data/opif-corpus.zip").read_bytes()
        )
        page.click("#dismiss")
        page.click("#settings")
        page.click("#night")
        page.click("#larger")
        page.click("#dismiss")
        page.reload()
        assert page.evaluate("document.documentElement.classList.contains('night')")
        assert (
            page.evaluate("document.documentElement.style.getPropertyValue('--scale')")
            == "1.1"
        )
        clicked = page.evaluate("""async () => {
          let count=0, trees=0, nodes=0;
          for(const sec of OPIF.sections){
            const changed=new Promise(resolve=>window.addEventListener("hashchange",resolve,{once:true}));
            location.hash="opif-"+sec.ref;
            await changed;
            const gr=document.querySelector("#greek"), en=document.querySelector("#english");
            if (gr.textContent!==sec.tokens.map(t=>t.form+t.after).join("") ||
                en.textContent!==sec.english || en.children.length) throw Error(sec.ref);
            count+=gr.querySelectorAll("button").length;
            gr.querySelector("button").click();
            if(document.querySelector("#study").hidden || !document.querySelector("#translation.active")) throw Error(sec.ref);
            document.querySelector("#parse").click();
            const groups=document.querySelectorAll(".sentence");
            if (groups.length!==new Set(sec.tokens.map(w=>w.sent)).size) throw Error(sec.ref);
            for (const group of groups) group.open=true;
            document.querySelector("#treeMode").click();
            for (const group of groups) {
              const words=sec.tokens.filter(w=>w.sent===Number(group.dataset.sentence));
              const rows=group.querySelectorAll(".depRow");
              if (rows.length!==words.length) throw Error("Incomplete tree "+sec.ref);
              if (!words.some(w=>document.getElementById("w"+w.id)) && !group.querySelector(".note"))
                throw Error("Missing segmentation warning");
              for (const row of rows) {
                const w=words[Number(row.querySelector(".depNum").textContent)-1];
                const parent=row.parentElement.parentElement.closest("li");
                const head=parent ? Number(parent.firstElementChild.dataset.slot) : 0;
                if (w.id!==Number(row.dataset.slot) || w.head!==head ||
                    w.rel!==row.querySelector("code").textContent) throw Error("Tree "+w.id);
              }
              trees++;
              nodes+=rows.length;
            }
            document.querySelector("#textMode").click();
            const ordered=document.querySelectorAll(".depRow");
            if (ordered.length!==sec.tokens.length) throw Error(sec.ref);
            ordered.forEach((row,i)=>{
              const word=sec.tokens[i];
              if (Number(row.dataset.slot)!==word.id || Number(row.dataset.head)!==word.head)
                throw Error("Token order "+word.id);
            });
          }
          return [count,trees,nodes];
        }""")
        assert clicked == [13309, 289, 15079]
        assert page.is_disabled("#next")
        page.goto(url + "#opif-999")
        page.wait_for_url("**/#opif-1")
        assert page.is_disabled("#prev")
        for width in [320, 390, 768, 1024, 1440]:
            page.set_viewport_size({"width": width, "height": 805})
            page.goto(url + "#opif-104")
            page.wait_for_function(
                "document.querySelector('#secName').textContent==='Section 104'"
            )
            page.evaluate("document.fonts.ready")
            page.locator("#greek button").first.click()
            assert page.evaluate(
                "document.documentElement.scrollWidth <= innerWidth"
            ), width
            page.click("#more")
            assert page.is_visible("#extra")
            assert page.locator(".sentence[open] .depRow").count() > 0
            page.click("#treeMode")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            page.click("#closeStudy")
            page.goto(url + "#opif-1")
        page.goto((ROOT / "docs/index.html").as_uri())
        page.click("#copy")
        assert page.input_value("#fragment") == "#opif-1"
        assert not errors, errors
        print(
            "Chromium passed. 172 sections,",
            clicked[0],
            "clickable words, 289 parses in both views, five display widths, local and HTTP modes.",
        )
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    run()
