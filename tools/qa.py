#!/usr/bin/env python3
"""MonoMint.Tools (LeakFinder + N빵 정산 계산기) — one verification run for the whole site.

    python3 tools/qa.py          # local: serves this folder over http.server
    python3 tools/qa.py --live   # https://monomint-lab.github.io/Monomint.Tools/
    python3 tools/qa.py --json   # machine-readable summary

Exit codes: 0 = pass, 1 = a P0 violation (blocking), 2 = the observation failed.
Needs only Python 3 and Playwright (sync API, Chromium); no other package.
"""

import argparse
import base64
import functools
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION = "v2.2.0"
LIVE_BASE = "https://monomint-lab.github.io/Monomint.Tools/"

LIB_DIRS = (
    "/workspace/.libs/usr/lib/x86_64-linux-gnu",
    "/workspace/tmp/libfix/root/usr/lib/x86_64-linux-gnu",
)

PAGES = (
    {"path": "", "label": "/", "pill": VERSION},
    {"path": "guide.html", "label": "/guide.html", "pill": VERSION},
    {"path": "privacy.html", "label": "/privacy.html", "pill": VERSION},
    {"path": "terms.html", "label": "/terms.html", "pill": VERSION},
)
# N빵 정산 계산기 (split-bill/) — 별도 앱이라 pill 버전이 따로 간다
SPLIT_VERSION = "v1.0.1"
SPLIT_PAGES = (
    {"path": "split-bill/", "label": "/split-bill/", "pill": SPLIT_VERSION},
    {"path": "split-bill/guide.html", "label": "/split-bill/guide.html", "pill": SPLIT_VERSION},
)
# 광고·통계 공통 태그가 부르는 곳. 이 밖으로 나가는 요청은 P0.
SPLIT_ALLOWED_HOSTS = ("googletagmanager.com", "google-analytics.com", "googlesyndication.com",
                       "doubleclick.net", "google.com", "adtrafficquality.google", "gstatic.com",
                       "googleadservices.com", "fundingchoicesmessages.google.com")
VIEWPORTS = ((390, 844), (320, 640), (1280, 900))
MOBILE = (390, 320)

TAB_PATH = "./"
PRESETS = ("solo", "office", "family")

JS_TAPS = r"""
() => {
  const out = [];
  const sel = 'a, button, summary, [role=button], input[type=button], select';
  for (const el of document.querySelectorAll(sel)) {
    if (el.checkVisibility && !el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.width >= 44 && r.height >= 44) continue;
    const tag = el.tagName.toLowerCase();
    const cs = getComputedStyle(el);
    const ptag = el.parentElement ? el.parentElement.tagName.toLowerCase() : '';
    // WCAG 2.5.8 exception: an inline text link inside a sentence.
    if (tag === 'a' && ['p', 'li', 'td'].indexOf(ptag) >= 0 && cs.display === 'inline') continue;
    if (r.height >= 44) continue;
    // a pseudo-element that widens the hit area to 44 high counts as spaced
    let covered = false;
    for (const pe of ['::after', '::before']) {
      const p = getComputedStyle(el, pe);
      if (p.content === 'none' || p.display === 'none') continue;
      const w = parseFloat(p.width) || 0, h = parseFloat(p.height) || 0;
      const top = parseFloat(p.top) || 0, bottom = parseFloat(p.bottom) || 0;
      if (w >= 44 && h >= 44) covered = true;
      if (r.width >= 44 && (r.height + Math.abs(Math.min(0, top)) + Math.abs(Math.min(0, bottom))) >= 44) covered = true;
    }
    if (covered) continue;
    out.push({
      el: el.id ? '#' + el.id
        : tag + (typeof el.className === 'string' && el.className.trim()
            ? '.' + el.className.trim().split(/\s+/).join('.') : ''),
      w: Math.round(r.width * 10) / 10,
      h: Math.round(r.height * 10) / 10,
      text: ((el.innerText || el.getAttribute('aria-label') || '') + '').trim().replace(/\s+/g, ' ').slice(0, 28)
    });
  }
  return out;
}
"""

JS_PILL = """
() => { const e = document.querySelector('.mm-pill'); return e ? e.textContent.trim() : null; }
"""

JS_SCROLL = """
() => [document.documentElement.scrollWidth, window.innerWidth]
"""

# 30초 퀵 진단 (v2.1): 5문항 상태, 결과 카드, 스티키 바 반영
JS_QUICK = """
() => {
  const txt = s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; };
  const q = document.getElementById('quick');
  const d = document.getElementById('detailMode');
  const r = q ? q.getBoundingClientRect() : {height: 0};
  const pressed = Array.from(document.querySelectorAll('.qbtn[aria-pressed="true"]')).length;
  return {
    visible: !!q && r.height > 100,
    questions: document.querySelectorAll('.quick-q').length,
    opts: document.querySelectorAll('.qbtn').length,
    answered: pressed,
    detailOpen: !!(d && d.open),
    bodyHidden: (document.getElementById('qrBody') || {}).hidden,
    month: txt('#qrMonth'),
    year: txt('#qrYear'),
    grade: (document.getElementById('qrGrade') || {}).textContent,
    card: txt('#qrCardTitle'),
    save: txt('#qrCardSave'),
    more: document.querySelectorAll('#qrMore li').length,
    bar: txt('#sumLeak'),
    barLabel: txt('#sumLeakLabel')
  };
}
"""

JS_STATE = """
() => {
  const txt = s => { const e = document.querySelector(s); return e ? e.textContent.trim() : null; };
  const arc = document.getElementById('scoreArc');
  return {
    leak: txt('#monthLeak'),
    score: txt('#scoreNum'),
    grade: (document.getElementById('gradeBadge') || {}).textContent,
    gradeName: txt('#gradeName'),
    sumLeak: txt('#sumLeak'),
    sumSave: txt('#sumSave'),
    sumGrade: txt('#sumGrade'),
    dash: arc ? arc.getAttribute('stroke-dashoffset') : null,
    tab2: !document.getElementById('panel-2').hidden,
    tab3: !document.getElementById('panel-3').hidden,
    rows: document.querySelectorAll('#itemsRoot .item').length,
    chartPaths: document.querySelectorAll('#growthChart path').length,
    conv: document.querySelectorAll('#convCards .conv').length,
    gaugeMine: txt('#gaugeMine'),
    gaugeWidth: (document.getElementById('gaugeFill') || {}).style ? document.getElementById('gaugeFill').style.width : null,
    gaugeState: (document.getElementById('gauge') || {}).getAttribute ? document.getElementById('gauge').getAttribute('data-state') : null,
    plan: document.querySelectorAll('#planList li').length,
    wizard: document.querySelectorAll('#wizardList .wiz').length,
    calCells: document.querySelectorAll('#calGrid .cal-cell').length,
    calPay: document.querySelectorAll('#calGrid .has-pay').length,
    allRows: document.querySelectorAll('#allList .all-row').length,
    simRows: document.querySelectorAll('#simBody tr').length,
    simAmt: txt('#simAmt'),
    links: Array.prototype.slice.call(document.querySelectorAll('a[href]')).map(a => a.getAttribute('href'))
  };
}
"""


class ObservationError(Exception):
    pass


def prepare_env():
    dirs = [d for d in LIB_DIRS if os.path.isdir(d)]
    extra = os.environ.get("QA_LD_LIBRARY_PATH", "")
    dirs += [d for d in extra.split(":") if d and os.path.isdir(d)]
    if not dirs:
        return
    parts = dirs + [p for p in os.environ.get("LD_LIBRARY_PATH", "").split(":") if p]
    seen, ordered = set(), []
    for p in parts:
        if p not in seen:
            seen.add(p)
            ordered.append(p)
    os.environ["LD_LIBRARY_PATH"] = ":".join(ordered)


def http_status(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": "MonoMint-QA/1.0 (+tools/qa.py)"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, ""
    except urllib.error.HTTPError as e:
        return e.code, str(e)
    except Exception as e:
        return None, str(e)


def sitemap_locs(base, timeout=20):
    req = urllib.request.Request(base + "sitemap.xml", headers={"User-Agent": "MonoMint-QA/1.0 (+tools/qa.py)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        text = r.read().decode("utf-8", "replace")
    return re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", text)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


def start_local_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, "http://127.0.0.1:%d/" % srv.server_address[1]


def short_err(msg):
    return (msg or "").strip().replace("\n", " ")[:180]


def parse_ics(path):
    with open(path, "rb") as f:
        raw = f.read()
    text = raw.decode("utf-8")
    lines = text.split("\r\n")
    return {
        "bytes": len(raw),
        "crlf": raw.count(b"\r\n") > 5 and raw.count(b"\n") == raw.count(b"\r\n"),
        "events": len(re.findall(r"^BEGIN:VEVENT\r?$", text, re.M)),
        "alarms": len(re.findall(r"^BEGIN:VALARM\r?$", text, re.M)),
        "trigger": len(re.findall(r"^TRIGGER:-P3D\r?$", text, re.M)),
        "rrule": len(re.findall(r"^RRULE:FREQ=MONTHLY", text, re.M)),
        "calname": "X-WR-CALNAME" in text,
        "ends": text.rstrip().endswith("END:VCALENDAR"),
        "long_lines": [len(l) for l in lines if len(l.encode("utf-8")) > 76][:3],
        "summary": [s.strip() for s in re.findall(r"^SUMMARY:(.*)$", text, re.M)][:3],
    }


def parse_csv(path):
    with open(path, "rb") as f:
        raw = f.read()
    text = raw.decode("utf-8-sig")
    lines = [l for l in text.split("\r\n") if l.strip()]
    return {
        "bom": raw[:3] == b"\xef\xbb\xbf",
        "lines": len(lines),
        "header": lines[0].split(",") if lines else [],
        "first": lines[1][:80] if len(lines) > 1 else "",
        "total_row": any(l.startswith("합계") or l.startswith("실행 선택 합계") for l in lines),
    }


def run(live=False):
    started = time.time()
    failures, warnings, rows = [], [], []
    detail = {"http": [], "sitemap": [], "states": {}, "ics": {}, "csv": {}, "share": {}}

    def ok(name, extra=""):
        rows.append((True, name, extra))

    def fail(name, msg):
        failures.append(name + ": " + msg)
        rows.append((False, name, msg))

    def warn(name, msg):
        warnings.append(name + ": " + msg)
        rows.append((None, name, msg))

    srv = None
    if live:
        base = LIVE_BASE
    else:
        srv, base = start_local_server()

    try:
        # 1. HTTP ---------------------------------------------------------
        for p in PAGES + SPLIT_PAGES + ({"path": "sitemap.xml", "label": "/sitemap.xml", "pill": None},
                          {"path": "robots.txt", "label": "/robots.txt", "pill": None}):
            code, err = http_status(base + p["path"])
            detail["http"].append({"url": base + p["path"], "status": code, "error": err})
            if code != 200:
                fail("HTTP " + p["label"], (str(code) if code else "no response") + " " + short_err(err))
            else:
                ok("HTTP " + p["label"], "200")
        if live:
            try:
                locs = sitemap_locs(base)
                detail["sitemap"] = locs
                bad = []
                for u in locs:
                    code, _ = http_status(u)
                    if code != 200:
                        bad.append("%s -> %s" % (u, code))
                if bad:
                    fail("sitemap URLs", "; ".join(bad[:3]))
                else:
                    ok("sitemap URLs", "%d loc(s) 200" % len(locs))
            except Exception as e:
                fail("sitemap.xml", short_err(str(e)))

        from playwright.sync_api import sync_playwright

        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
            for w, h in VIEWPORTS:
                ctx = browser.new_context(viewport={"width": w, "height": h},
                                          device_scale_factor=1,
                                          permissions=["clipboard-read", "clipboard-write"])
                page = ctx.new_page()
                console_errors, page_errors, req_failed = [], [], []

                def on_console(msg, _w=w):
                    if msg.type == "error":
                        t = msg.text
                        if "googletagmanager" in t or "analytics" in t or "ERR_BLOCKED" in t:
                            return
                        console_errors.append(t)

                def on_pageerror(e, _w=w):
                    page_errors.append(str(e))

                def on_reqfail(req, _w=w):
                    u = req.url
                    if "googletagmanager" in u or "google-analytics" in u:
                        return
                    req_failed.append(u + " " + (req.failure or ""))

                page.on("console", on_console)
                page.on("pageerror", on_pageerror)
                page.on("requestfailed", on_reqfail)

                page.goto(base, wait_until="load")
                page.wait_for_timeout(450)

                # sticky bar + tabs visible above the fold
                st = page.evaluate(JS_STATE)
                if not st["score"]:
                    fail("%dpx boot" % w, "score element missing")
                if st["rows"] < 15:
                    fail("%dpx boot" % w, "item rows %s" % st["rows"])
                if st["chartPaths"] < 3:
                    fail("%dpx chart" % w, "paths %s" % st["chartPaths"])
                if st["conv"] != 4:
                    fail("%dpx conv cards" % w, "%s" % st["conv"])

                # horizontal scroll
                sw, iw = page.evaluate(JS_SCROLL)
                if sw > iw + 1:
                    fail("%dpx horizontal scroll" % w, "scrollWidth %d > %d" % (sw, iw))
                else:
                    ok("%dpx horizontal scroll" % w, "%d/%d" % (sw, iw))

                # tabs are not clipped
                tabw = page.evaluate("""() => { const t = document.getElementById('tabs'); return [t.scrollWidth, t.clientWidth]; }""")
                if tabw[0] > tabw[1] + 1:
                    fail("%dpx tabs clipped" % w, "%s" % tabw)

                # tap targets
                if w in MOBILE:
                    smalls = page.evaluate(JS_TAPS)
                    if smalls:
                        warn("%dpx tap targets" % w, "; ".join("%s %sx%s" % (s["el"], s["w"], s["h"]) for s in smalls[:6]))
                    else:
                        ok("%dpx tap targets" % w, "all >= 44")

                # pill
                pill = page.evaluate(JS_PILL)
                if pill != VERSION:
                    fail("%dpx version pill" % w, str(pill))

                # prefers-reduced-motion: transition durations collapse to 0
                if w == 390:
                    page.emulate_media(reduced_motion="reduce")
                    tr = page.evaluate("() => Math.max.apply(null, getComputedStyle(document.querySelector('.qbtn')).transitionDuration.split(',').map(x => parseFloat(x) || 0))")
                    if tr and tr > 0:
                        fail("390px reduced motion", ".qbtn transition %.2fs under reduce" % tr)
                    else:
                        ok("390px reduced motion", "transition off")
                    page.emulate_media(reduced_motion="no-preference")

                detail["states"]["%d" % w] = st
                ctx.close()
            browser.close()

        # 2. behaviour at 390 --------------------------------------------
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
            ctx = browser.new_context(viewport={"width": 390, "height": 844},
                                      permissions=["clipboard-read", "clipboard-write"],
                                      accept_downloads=True)
            page = ctx.new_page()
            errs, perrs = [], []
            page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "googletag" not in m.text else None)
            page.on("pageerror", lambda e: perrs.append(str(e)))
            page.goto(base + TAB_PATH, wait_until="load")
            page.wait_for_timeout(400)

            # presets
            preset_states = {}
            for key in PRESETS:
                page.click('.preset[data-preset="%s"]' % key)
                page.wait_for_timeout(350)
                s = page.evaluate(JS_STATE)
                preset_states[key] = s
                psw, piw = page.evaluate(JS_SCROLL)
                if psw > piw + 1:
                    fail("preset %s horizontal scroll" % key, "%d > %d" % (psw, piw))
                else:
                    ok("preset %s horizontal scroll" % key, "%d/%d" % (psw, piw))
                if not s["tab2"]:
                    fail("preset %s" % key, "report tab not shown")
                if not s["leak"] or s["leak"] in ("0", "–"):
                    fail("preset %s" % key, "leak %s" % s["leak"])
                if s["grade"] not in ("S", "A", "B", "C", "D"):
                    fail("preset %s" % key, "grade %s" % s["grade"])
                if s["wizard"] >= 0 and s["dash"] in (None, "352"):
                    fail("preset %s" % key, "score ring not drawn (%s)" % s["dash"])
            detail["presets"] = {k: {"leak": v["leak"], "score": v["score"], "grade": v["grade"]} for k, v in preset_states.items()}
            if len({v["leak"] for v in preset_states.values()}) < 3:
                fail("presets differ", str({k: v["leak"] for k, v in preset_states.items()}))
            else:
                ok("presets 3", json.dumps(detail["presets"], ensure_ascii=False))

            # income -> gauge (the preset lands on the report tab, so go back)
            page.click("#tab-1")
            page.wait_for_timeout(200)
            page.fill("#incomeInput", "3000000")
            page.wait_for_timeout(300)
            s = page.evaluate(JS_STATE)
            if not s["gaugeMine"] or s["gaugeMine"] in ("–", ""):
                fail("gauge", "no ratio after income")
            elif s["gaugeState"] not in ("ok", "near", "over"):
                fail("gauge", "state %s" % s["gaugeState"])
            else:
                ok("gauge", "%s / width %s / %s" % (s["gaugeMine"], s["gaugeWidth"], s["gaugeState"]))
            if not s["gaugeWidth"] or s["gaugeWidth"] == "0%":
                fail("gauge fill", "width %s" % s["gaugeWidth"])

            # simulator slider
            page.click("#tab-2")
            page.wait_for_timeout(200)
            before = page.inner_text("#simBody")
            page.eval_on_selector("#simRange", "el => { el.value = 200000; el.dispatchEvent(new Event('input', {bubbles:true})); }")
            page.wait_for_timeout(200)
            after = page.inner_text("#simBody")
            simamt = page.inner_text("#simAmt")
            if before == after or "200,000" not in simamt:
                fail("simulator", "table unchanged / amt %s" % simamt)
            else:
                ok("simulator", "월 %s 반영" % simamt)

            # tabs
            page.click("#tab-3")
            page.wait_for_timeout(200)
            if not page.evaluate("() => !document.getElementById('panel-3').hidden"):
                fail("tab 3", "panel not shown")
            page.click("#tab-1")
            page.wait_for_timeout(150)

            # custom add
            rows_before = page.evaluate("() => document.querySelectorAll('#itemsRoot .item').length")
            page.click("#customAdd summary")
            page.fill("#customName", "클래스101")
            page.fill("#customAmount", "39000")
            page.fill("#customDay", "12")
            page.click("#customForm button[type=submit]")
            page.wait_for_timeout(400)
            s = page.evaluate(JS_STATE)
            if s["rows"] != rows_before + 1:
                fail("custom add", "rows %s -> %s" % (rows_before, s["rows"]))
            elif "클래스101" not in page.inner_text("#itemsRoot"):
                fail("custom add", "name not rendered")
            else:
                ok("custom add", "rows %s, %s" % (s["rows"], s["msg"] if "msg" in s else "ok"))
            if not page.evaluate("() => !!localStorage.getItem('monomint.leakfinder.v2')"):
                warn("custom persist", "localStorage key missing")

            # .ics
            page.click("#tab-3")
            page.wait_for_timeout(200)
            with page.expect_download(timeout=8000) as dl:
                page.click("#icsBtn")
            d = dl.value
            p = d.path()
            ics = parse_ics(p)
            detail["ics"] = ics
            if ics["events"] < 3:
                fail("ics events", str(ics["events"]))
            elif not ics["crlf"]:
                fail("ics line endings", "not CRLF")
            elif not ics["alarms"] or ics["trigger"] < 3:
                fail("ics alarm", "alarms %s trigger %s" % (ics["alarms"], ics["trigger"]))
            elif not ics["ends"]:
                fail("ics end", "no END:VCALENDAR")
            else:
                ok("ics", "%d events · %d alarms · %d bytes" % (ics["events"], ics["alarms"], ics["bytes"]))

            # CSV
            with page.expect_download(timeout=8000) as dl2:
                page.click("#csvBtn")
            csvp = dl2.value.path()
            csvd = parse_csv(csvp)
            detail["csv"] = csvd
            if not csvd["bom"]:
                warn("csv bom", "no BOM (Excel may not read Korean)")
            if csvd["lines"] < 20:
                fail("csv rows", str(csvd["lines"]))
            elif "항목" not in csvd["header"][0]:
                fail("csv header", str(csvd["header"]))
            else:
                ok("csv", "%d lines · %s" % (csvd["lines"], csvd["header"][:4]))

            # share link
            page.click("#tab-2")
            page.wait_for_timeout(200)
            page.click("#copyBtn")
            page.wait_for_timeout(400)
            href = page.evaluate("() => location.hash")
            detail["share"]["hash"] = href[:60] if href else ""
            if not href.startswith("#s=") or len(href) < 12:
                fail("share hash", (href or "empty")[:40])
            else:
                copy = page.evaluate("() => navigator.clipboard.readText()")
                if not copy.startswith("http") or "#s=" not in copy:
                    warn("clipboard", (copy or "")[:50])
                else:
                    ok("share link", "%d chars" % len(copy))

            # hash round-trip in a fresh page
            p2 = ctx.new_page()
            p2.goto(base + href, wait_until="load")
            p2.wait_for_timeout(400)
            s2 = p2.evaluate(JS_STATE)
            if s2["leak"] != page.evaluate(JS_STATE)["leak"]:
                fail("share round-trip", "%s vs %s" % (s2["leak"], page.evaluate(JS_STATE)["leak"]))
            elif "클래스101" not in p2.inner_text("#itemsRoot"):
                fail("share round-trip custom", "custom item lost")
            else:
                ok("share round-trip", s2["leak"])

            # wizard checkbox survives a reload
            page.click("#tab-3")
            page.wait_for_timeout(200)
            has_wiz = page.evaluate("() => document.querySelectorAll('#wizardList .wiz').length")
            if has_wiz:
                page.click("#wizardList .wiz:first-child input[data-act=wiz]")
                page.wait_for_timeout(200)
                page.reload(wait_until="load")
                page.wait_for_timeout(500)
                page.click("#tab-3")
                page.wait_for_timeout(200)
                checked = page.evaluate("() => { const c = document.querySelector('#wizardList .wiz:first-child input[data-act=wiz]'); return c ? c.checked : null; }")
                if checked is not True:
                    fail("wizard persist", "checkbox %s after reload" % checked)
                else:
                    ok("wizard persist", "checked after reload (custom kept: %s)" % ("클래스101" in page.inner_text("#itemsRoot")))
            else:
                warn("wizard", "no chosen item to test")

            # simulator reset
            page.click("#tab-2")
            page.wait_for_timeout(200)
            page.click("#simReset")
            page.wait_for_timeout(250)
            leak = page.inner_text("#monthLeak").strip()
            simamt = page.inner_text("#simAmt").strip()
            if simamt.replace("원", "").replace(",", "") != leak.replace(",", ""):
                fail("sim reset", "%s vs leak %s" % (simamt, leak))
            else:
                ok("sim reset", simamt)

            # reset clears everything back to the page defaults
            page.click("#tab-1")
            page.wait_for_timeout(200)
            page.click("#resetBtn")
            page.wait_for_timeout(400)
            s = page.evaluate(JS_STATE)
            if s["rows"] != 20:
                fail("reset", "rows %s" % s["rows"])
            elif "클래스101" in page.inner_text("#itemsRoot"):
                fail("reset", "custom item survived")
            elif page.evaluate("() => location.hash"):
                fail("reset", "hash not cleared")
            else:
                ok("reset", "rows %s, hash cleared" % s["rows"])

            # 직접 추가: 2,000,000원을 넘는 금액은 계산하지 않고 안내 1문장
            page.click("#tab-1")
            page.wait_for_timeout(200)
            if not page.evaluate("() => document.getElementById('customAdd').open"):
                page.click("#customAdd summary")
            page.fill("#customName", "한도초과")
            page.fill("#customAmount", "99999999999999")
            page.click("#customForm button[type=submit]")
            page.wait_for_timeout(250)
            if page.evaluate("() => document.querySelectorAll('#itemsRoot .item').length") != 20:
                fail("custom max amount", "oversized custom item was added")
            elif not page.inner_text("#customMsg").strip():
                fail("custom max amount", "no message shown")
            else:
                ok("custom max amount", page.inner_text("#customMsg"))

            # 깨진 공유 링크(직접 추가 금액이 숫자가 아님)가 NaN·오류를 만들지 않는다
            bad_state = base64.urlsafe_b64encode(json.dumps(
                {"v": 2, "c": [{"n": "x", "k": "ott", "a": "abc", "d": 5, "o": 1, "x": 1}]}
            ).encode("utf-8")).decode("ascii").rstrip("=")
            pbad = ctx.new_page()
            bad_errs = []
            pbad.on("pageerror", lambda e: bad_errs.append(str(e)))
            pbad.goto(base + "#s=" + bad_state, wait_until="load")
            pbad.wait_for_timeout(400)
            bad_body = pbad.inner_text("body")
            if "NaN" in bad_body or not pbad.inner_text("#monthLeak").strip():
                fail("share bad state", "NaN or empty leak")
            elif bad_errs:
                fail("share bad state", bad_errs[0])
            else:
                ok("share bad state", "non-numeric custom amount ignored safely")
            pbad.close()

            # sticky summary on scroll
            page.evaluate("() => window.scrollTo(0, 2200)")
            page.wait_for_timeout(300)
            top = page.evaluate("() => document.getElementById('sumBar').getBoundingClientRect().top")
            if top < 40 or top > 90:
                warn("sticky bar", "top %s px after scroll" % round(top))
            else:
                ok("sticky bar", "top %s px" % round(top))

            # ---------- 30초 퀵 진단 (v2.1) ----------
            page.evaluate("() => window.scrollTo(0, 0)")
            page.reload(wait_until="load")
            page.wait_for_timeout(450)
            q0 = page.evaluate(JS_QUICK)
            if q0["questions"] != 5 or q0["opts"] < 20:
                fail("quick mode layout", "questions %s / opts %s" % (q0["questions"], q0["opts"]))
            elif q0["detailOpen"]:
                fail("quick mode default", "detail accordion open on load")
            elif not q0["visible"]:
                fail("quick mode visible", "quick section not visible at 390")
            else:
                ok("quick mode", "5 questions / %d options / detail collapsed" % q0["opts"])

            for key, val in (("fixed", "2"), ("subs", "2"), ("unused", "1"), ("check", "1"), ("habit", "1")):
                page.click('.quick-q[data-q="%s"] .qbtn[data-v="%s"]' % (key, val))
                page.wait_for_timeout(120)
            q1 = page.evaluate(JS_QUICK)
            if q1["bodyHidden"] or not q1["month"] or q1["month"] == "0":
                fail("quick result", "month %s / hidden %s" % (q1["month"], q1["bodyHidden"]))
            elif q1["grade"] not in ("S", "A", "B", "C", "D"):
                fail("quick grade", str(q1["grade"]))
            elif not q1["card"] or q1["card"] == "–" or "원" not in q1["save"]:
                fail("quick top action", "%s / %s" % (q1["card"], q1["save"]))
            elif q1["bar"] != q1["month"] + "원":
                fail("quick sticky bar", "bar %s vs quick %s" % (q1["bar"], q1["month"]))
            else:
                ok("quick result", "월 %s원 / %s / 1순위 %s %s" % (q1["month"], q1["grade"], q1["card"], q1["save"]))

            # 같은 버튼을 다시 누르면 해제된다
            page.click('.quick-q[data-q="habit"] .qbtn[data-v="1"]')
            page.wait_for_timeout(150)
            q2 = page.evaluate(JS_QUICK)
            if q2["answered"] != 4:
                fail("quick toggle", "answered %s after re-click" % q2["answered"])
            else:
                ok("quick toggle", "4 / 5 after re-click")
            page.click('.quick-q[data-q="habit"] .qbtn[data-v="1"]')
            page.wait_for_timeout(120)

            # 퀵 답변 → 정밀 모델 반영
            page.click("#qrDetailBtn")
            page.wait_for_timeout(500)
            q3 = page.evaluate(JS_QUICK)
            s3 = page.evaluate(JS_STATE)
            if not q3["detailOpen"] or not s3["tab2"]:
                fail("quick to detail", "detail %s / tab2 %s" % (q3["detailOpen"], s3["tab2"]))
            elif not s3["leak"] or s3["leak"] in ("0", "–"):
                fail("quick to detail", "report leak %s" % s3["leak"])
            else:
                ok("quick to detail", "detail open · report %s원 · %s" % (s3["leak"], s3["grade"]))

            # 퀵 결과 복사
            page.click("#qrCopyBtn")
            page.wait_for_timeout(350)
            qclip = ""
            try:
                qclip = page.evaluate("() => navigator.clipboard.readText()")
            except Exception:
                pass
            if "퀵 진단" not in qclip:
                warn("quick copy", (qclip or "")[:40])
            else:
                ok("quick copy", "%d chars" % len(qclip))

            # related tools block: 2 sister-tool links on https
            rel = page.evaluate("() => Array.from(document.querySelectorAll('.related-list a')).map(a => a.href)")
            if len(rel) != 2 or not all(h.startswith("https://monomint-lab.github.io/Monomint.Services/apps/") for h in rel):
                fail("related tools", str(rel))
            else:
                ok("related tools", "2 links")

            # external links sane
            links = page.evaluate("() => Array.from(document.querySelectorAll('a[href]')).map(a => a.getAttribute('href'))")
            bad = [l for l in links if l in ("#", "") or (l.startswith("http") and not l.startswith("https"))]
            if bad:
                fail("links", str(bad[:5]))
            else:
                ok("links", "%d links" % len(links))

            if errs:
                fail("console errors", " | ".join(errs[:3]))
            else:
                ok("console errors", "0")
            if perrs:
                fail("page errors", " | ".join(perrs[:2]))
            else:
                ok("page errors", "0")

            # screenshot
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(200)
            ctx.close()
            browser.close()

        # 3. guide page ---------------------------------------------------
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
            ctx = browser.new_context(viewport={"width": 390, "height": 844})
            page = ctx.new_page()
            gerr = []
            page.on("pageerror", lambda e: gerr.append(str(e)))
            page.goto(base + "guide.html", wait_until="load")
            page.wait_for_timeout(300)
            ld = page.evaluate("""() => Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(s => s.textContent)""")
            parsed = 0
            for s in ld:
                try:
                    json.loads(s)
                    parsed += 1
                except Exception:
                    pass
            if parsed != len(ld):
                fail("guide JSON-LD", "%d/%d parse" % (parsed, len(ld)))
            else:
                ok("guide JSON-LD", "%d block(s)" % parsed)
            cano = page.evaluate("() => (document.querySelector('link[rel=canonical]')||{}).href || ''")
            if not cano.endswith("guide.html"):
                fail("guide canonical", cano)
            faq = page.evaluate("() => document.querySelectorAll('.faq details').length")
            body = page.inner_text("body")
            if faq < 6:
                warn("guide FAQ", "%d details" % faq)
            if VERSION not in body:
                warn("guide version", "pill not " + VERSION)
            sw, iw = page.evaluate(JS_SCROLL)
            if sw > iw + 1:
                fail("guide 390 horizontal scroll", "%d > %d" % (sw, iw))
            if gerr:
                fail("guide page errors", gerr[0])
            ctx.close()
            browser.close()

        # 4. N빵 정산 계산기 (split-bill/) ----------------------------------
        run_split(base, live, ok, fail, warn, detail)
    finally:
        if srv:
            srv.shutdown()

    return failures, warnings, rows, detail, time.time() - started


JS_SPLIT = """
() => {
  const txt = s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : ''; };
  return {
    lang: document.documentElement.lang,
    empty: !document.getElementById('resEmpty').hidden,
    body: !document.getElementById('resBody').hidden,
    big: txt('#resBig'),
    note: txt('#resNote'),
    transfers: document.querySelectorAll('#transferList li').length,
    list: txt('#transferList'),
    totalErr: txt('#evTotalErr'),
    countErr: txt('#evCountErr'),
    disclaimer: txt('.disclaimer'),
    copyLabel: txt('#copyMsg')
  };
}
"""


def run_split(base, live, ok, fail, warn, detail):
    """N빵 정산 계산기: 계산 함수 단독 테스트 + 화면 경계값 + 복사·공유 왕복 + KO/EN."""
    import subprocess
    from urllib.parse import urlparse
    from playwright.sync_api import sync_playwright

    url = base + "split-bill/"
    sd = detail.setdefault("split", {})

    # (a) 계산 함수 단독 경계값 테스트 — 종료 코드 0이어야 한다
    if not live:
        test = os.path.join(ROOT, "split-bill", "tests", "calc.test.js")
        try:
            r = subprocess.run(["node", test], capture_output=True, text=True, timeout=120)
            last = (r.stdout.strip().splitlines() or [""])[-1]
            if r.returncode != 0:
                fail("split calc tests", "exit %d %s" % (r.returncode, short_err(r.stderr or r.stdout)))
            else:
                ok("split calc tests", last)
        except FileNotFoundError:
            warn("split calc tests", "node not installed — not run")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])

        # (b) 폭·탭·글자 크기·pill (KO/EN)
        for lang in ("ko", "en"):
            for w, h in VIEWPORTS:
                ctx = browser.new_context(viewport={"width": w, "height": h})
                page = ctx.new_page()
                perr = []
                page.on("pageerror", lambda e: perr.append(str(e)))
                page.goto(url + "?lang=" + lang, wait_until="load")
                page.wait_for_timeout(250)
                page.fill("#evTotal", "1000000000")
                page.fill("#evCount", "7")
                page.click('#unitSeg button[data-unit="1000"]')
                tag = "split %s %dpx" % (lang, w)
                sw, iw = page.evaluate(JS_SCROLL)
                page.click("#tab-multi")
                page.wait_for_timeout(100)
                sw2, _ = page.evaluate(JS_SCROLL)
                if max(sw, sw2) > iw + 1:
                    fail(tag + " horizontal scroll", "scrollWidth %d > %d" % (max(sw, sw2), iw))
                else:
                    ok(tag + " horizontal scroll", "%d/%d" % (max(sw, sw2), iw))
                clipped = page.evaluate("""() => Array.from(document.querySelectorAll('button, label, .tabs [role=tab]'))
                    .filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.id || e.textContent.trim().slice(0, 12))""")
                if clipped:
                    fail(tag + " label overflow", str(clipped[:4]))
                if w in MOBILE:
                    smalls = page.evaluate(JS_TAPS)
                    if smalls:
                        fail(tag + " tap targets", "; ".join("%s %sx%s" % (s["el"], s["w"], s["h"]) for s in smalls[:6]))
                    small_font = page.evaluate("""() => Array.from(document.querySelectorAll('main p, main li, main label, main button, main input, main legend, main span'))
                        .filter(e => e.offsetParent && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 16)
                        .map(e => (e.className || e.tagName) + ' ' + getComputedStyle(e).fontSize)""")
                    if small_font:
                        fail(tag + " body text < 16px", str(small_font[:4]))
                pill = page.evaluate(JS_PILL)
                if pill != SPLIT_VERSION:
                    fail(tag + " version pill", str(pill))
                if perr:
                    fail(tag + " page errors", perr[0])
                ctx.close()

        # (c) 경계값 · 복사 · 공유 링크 · 외부 요청 (390px, KO)
        ctx = browser.new_context(viewport={"width": 390, "height": 844},
                                  permissions=["clipboard-read", "clipboard-write"])
        page = ctx.new_page()
        errs, perrs, external = [], [], []
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_" not in m.text else None)
        page.on("pageerror", lambda e: perrs.append(str(e)))
        page.on("request", lambda r: external.append(r.url) if not r.url.startswith(base) else None)
        page.goto(url + "?lang=ko", wait_until="load")
        page.wait_for_timeout(300)

        def even(total, count, unit="1"):
            page.fill("#evTotal", total)
            page.fill("#evCount", count)
            page.click('#unitSeg button[data-unit="%s"]' % unit)
            page.wait_for_timeout(80)
            return page.evaluate(JS_SPLIT)

        s0 = page.evaluate(JS_SPLIT)
        if not s0["empty"] or s0["body"]:
            fail("split boot", "result shown before input")

        s = even("10000", "3")
        if "3,334원" not in s["big"] or s["transfers"] != 2 or "3,333원" not in s["list"]:
            fail("split 10,000÷3", "%s / %s" % (s["big"], s["list"]))
        else:
            ok("split 10,000÷3", s["big"])
        s = even("10000", "3", "100")
        if s["big"] != "3,400원" or "200원" not in s["note"]:
            fail("split 10,000÷3 100원 올림", "%s / %s" % (s["big"], s["note"]))
        else:
            ok("split 10,000÷3 100원 올림", "3,400원 · 총무 차액 200원")
        s = even("0", "4")
        if s["big"] != "0원" or s["transfers"] != 0 or "낼 돈이 없어요" not in s["note"]:
            fail("split 0÷4", "%s / %s / %s" % (s["big"], s["transfers"], s["note"]))
        else:
            ok("split 0÷4", "0원 · 송금 0건")
        s = even("50000", "1")
        if s["big"] != "50,000원" or s["transfers"] != 0 or "혼자" not in s["note"]:
            fail("split 50,000÷1", "%s / %s" % (s["big"], s["note"]))
        else:
            ok("split 50,000÷1", "50,000원 · 송금 0건")
        bad = []
        for total, count, field in (("10000", "0", "countErr"), ("-1000", "3", "totalErr"),
                                    ("1000.5", "3", "totalErr"), ("", "3", "totalErr"),
                                    ("10000", "", "countErr"), ("1000000001", "3", "totalErr")):
            s = even(total, count)
            if not s[field] or s["body"]:
                bad.append("%s/%s" % (total, count))
        if bad:
            fail("split invalid inputs", ", ".join(bad))
        else:
            ok("split invalid inputs", "0명·음수·소수·빈칸·10억 초과 → 안내 1줄, 계산 안 함")
        if "참고용 계산" not in s["disclaimer"]:
            fail("split disclaimer", s["disclaimer"])

        # 정산 문구 복사 → 링크로 같은 결과
        s = even("87000", "4")
        page.click("#copyMsg")
        page.wait_for_timeout(300)
        clip = page.evaluate("() => navigator.clipboard.readText()")
        link = clip.strip().splitlines()[-1] if clip else ""
        if "→" not in clip or "#b=" not in link:
            fail("split copy message", (clip or "")[:60])
        else:
            ok("split copy message", "%d lines" % len(clip.splitlines()))
        p2 = ctx.new_page()
        p2.goto(link, wait_until="load")
        p2.wait_for_timeout(300)
        if p2.evaluate(JS_SPLIT)["list"] != s["list"]:
            fail("split share round-trip (even)", p2.evaluate(JS_SPLIT)["list"][:60])
        else:
            ok("split share round-trip (even)", s["big"])
        if p2.evaluate("() => location.hash"):
            fail("split hash cleared", "share fragment left in the address bar")
        p2.close()

        # 여럿이 나눠 냄
        page.click("#tab-multi")
        page.fill("#person-0", "민수")
        page.fill("#person-1", "지연")
        page.fill("#amount-0", "120000")
        page.click("#addPay")
        page.select_option("#payer-1", "1")
        page.fill("#amount-1", "45001")
        page.click("#payList li:nth-child(2) .chip:nth-child(3)")
        page.wait_for_timeout(120)
        m = page.evaluate("""() => ({
            list: document.getElementById('transferList').innerText,
            n: document.querySelectorAll('#transferList li').length,
            bal: Array.from(document.querySelectorAll('#balanceList .bal-diff')).map(e => e.textContent)
        })""")
        if m["n"] < 1 or len(m["bal"]) != 3:
            fail("split multi", str(m)[:80])
        else:
            ok("split multi", "%d transfers" % m["n"])
        page.click("#copyLink")
        page.wait_for_timeout(300)
        mlink = page.evaluate("() => navigator.clipboard.readText()")
        p3 = ctx.new_page()
        p3.goto(mlink, wait_until="load")
        p3.wait_for_timeout(300)
        if p3.evaluate("() => document.getElementById('transferList').innerText") != m["list"]:
            fail("split share round-trip (multi)", mlink[:60])
        else:
            ok("split share round-trip (multi)", "%d chars" % len(mlink))
        p3.close()

        # 영어 전환
        page.click("#langBtn")
        page.wait_for_timeout(150)
        e = page.evaluate(JS_SPLIT)
        if e["lang"] != "en" or e["copyLabel"] != "Copy message" or "₩" not in page.inner_text("#transferList"):
            fail("split EN switch", "%s / %s" % (e["lang"], e["copyLabel"]))
        else:
            ok("split EN switch", "lang en · ₩")
        page.click("#langBtn")

        # 외부 요청: 공통 광고·통계 태그만, 별명·금액·# 뒤는 실리지 않음
        hosts = sorted({urlparse(u).hostname or "" for u in external})
        stray = [h for h in hosts if h and not any(h == a or h.endswith("." + a) for a in SPLIT_ALLOWED_HOSTS)]
        leaked = [u for u in external if "#b=" in u or "%23b%3D" in u or "%EB%AF%BC%EC%88%98" in u or "120000" in u]
        sd["external_hosts"] = hosts
        if stray:
            fail("split external requests", ", ".join(stray[:4]))
        elif leaked:
            fail("split data leak", leaked[0][:80])
        else:
            ok("split external requests", "%d host(s), all ad/analytics tags, no input data" % len(hosts))
        if errs:
            fail("split console errors", " | ".join(errs[:3]))
        else:
            ok("split console errors", "0")
        if perrs:
            fail("split page errors", " | ".join(perrs[:2]))
        ctx.close()

        # (d) 설명서
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        gerr = []
        page.on("pageerror", lambda e: gerr.append(str(e)))
        page.goto(url + "guide.html", wait_until="load")
        page.wait_for_timeout(250)
        ld = page.evaluate("""() => Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(s => s.textContent)""")
        try:
            [json.loads(x) for x in ld]
            ok("split guide JSON-LD", "%d block(s)" % len(ld))
        except Exception as ex:
            fail("split guide JSON-LD", short_err(str(ex)))
        sw, iw = page.evaluate(JS_SCROLL)
        if sw > iw + 1:
            fail("split guide 390 horizontal scroll", "%d > %d" % (sw, iw))
        page.click("#langBtn")
        if page.evaluate("() => document.documentElement.lang") != "en":
            fail("split guide EN", "lang not switched")
        if gerr:
            fail("split guide page errors", gerr[0])
        ctx.close()
        browser.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--live", action="store_true")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()
    prepare_env()
    try:
        failures, warnings, rows, detail, secs = run(args.live)
    except Exception as e:
        print("OBSERVATION FAILED: %s" % e)
        return 2
    if args.json:
        print(json.dumps({
            "mode": "live" if args.live else "local",
            "pass": not failures,
            "failures": failures,
            "warnings": warnings,
            "seconds": round(secs, 1),
            "detail": detail,
        }, ensure_ascii=False, indent=1))
    else:
        for good, name, extra in rows:
            mark = "PASS" if good else ("FAIL" if good is False else "WARN")
            print("%-4s %-38s %s" % (mark, name, extra))
        print()
        print("%s — %d fails, %d warnings, %.1fs (%s)" % (
            "PASS" if not failures else "FAIL", len(failures), len(warnings), secs,
            "live" if args.live else "local"))
        for f in failures:
            print("  FAIL " + f)
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
