import csv, json, os, re, threading, uuid
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT.parent
RUN_ID = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid.uuid4().hex[:6]
rows = []

def pytest_addoption(parser):
    parser.addoption('--base-url', default=None, help='Адрес уже запущенной игры')

@pytest.fixture(scope='session')
def base_url(request):
    if request.config.getoption('--base-url'):
        yield request.config.getoption('--base-url').rstrip('/')
        return
    handler = partial(SimpleHTTPRequestHandler, directory=str(GAME))
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
    yield f'http://127.0.0.1:{server.server_port}'
    server.shutdown(); server.server_close(); thread.join()

@pytest.fixture(scope='session')
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()

@pytest.fixture
def page(browser, base_url):
    context = browser.new_context(viewport={'width': 1280, 'height': 900})
    page = context.new_page()
    page.goto(base_url, wait_until='domcontentloaded')
    page.locator('body[data-ready="true"]').wait_for(timeout=15000)
    page.wait_for_timeout(500)
    gift = page.locator('#modalTitle')
    if gift.is_visible() and gift.inner_text() == 'Кошечка нашла подарок!':
        page.locator('[data-modal=close]').click()
    yield page
    context.close()

@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    report = outcome.get_result()
    if report.when not in ('setup', 'call') or (report.when == 'setup' and report.passed): return
    case = item.callspec.params.get('case', {}) if hasattr(item, 'callspec') else {}
    name = item.originalname or item.name
    mode = next((x for x in ('classic','strategic','infinite','disappearing') if x in item.name), 'general')
    if hasattr(item, 'callspec') and 'mode' in item.callspec.params: mode = item.callspec.params['mode']
    category = ('Питомец' if 'pet' in name else 'Сохранение' if 'save' in name or 'persist' in name or 'stats' in name else 'Механика' if mode != 'general' or any(x in name for x in ('turn','cell','restart')) else 'Интерфейс')
    meta = {'category':category,'mode':mode,'priority':'medium'}
    shot = ''
    if report.failed and 'page' in item.funcargs:
        shot = f'screenshots/{RUN_ID}/{re.sub(r"[^a-zA-Z0-9_-]", "_", item.name)}.png'
        try:
            (ROOT / shot).parent.mkdir(parents=True, exist_ok=True)
            item.funcargs['page'].screenshot(path=str(ROOT / shot), full_page=True)
        except Exception: shot = ''
    error = str(report.longrepr) if report.failed else ''
    rows.append(dict(run_id=RUN_ID, timestamp=datetime.now(timezone.utc).isoformat(),
        test_id=case.get('test_id',item.name), test_name=case.get('test_name',item.originalname or item.name),
        category=case.get('category',meta.get('category','Интерфейс')), mode=case.get('mode',meta.get('mode','general')),
        priority=case.get('priority',meta.get('priority','medium')), status=report.outcome,
        duration_sec=round(report.duration, 4), expected_result=case.get('expected_result',meta.get('expected','Проверка проходит')),
        actual_result='Проверка пройдена' if report.passed else ('Пропущено' if report.skipped else 'Проверка не пройдена'),
        error_message=error, screenshot_path=shot))

def pytest_sessionfinish(session, exitstatus):
    if not rows: return
    out = ROOT / 'results' / RUN_ID; out.mkdir(parents=True, exist_ok=True)
    with (out / 'results.csv').open('w', encoding='utf-8-sig', newline='') as f:
        w=csv.DictWriter(f, fieldnames=rows[0].keys()); w.writeheader(); w.writerows(rows)
    (out / 'results.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
    print(f'\nРезультаты: {out}')

