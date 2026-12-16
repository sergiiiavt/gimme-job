"""Reproducible examples for the Playwright reference. All page and API data are local."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile
import json

import pytest
from playwright.sync_api import Error, expect


@pytest.fixture(scope="session")
def app_url():
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/api/orders":
                body = json.dumps([{"id": 42, "status": "paid"}]).encode()
                content_type = "application/json"
            elif self.path == "/":
                body = b'<button onclick="fetch(\'/api/orders\').then(r => r.json()).then(x => document.querySelector(\'output\').textContent = x[0].status)">Load orders</button><output></output>'
                content_type = "text/html"
            elif self.path.partition("?")[0] in (
                "/playwright-lab/actionability.html",
                "/playwright-lab/mechanisms.html",
            ):
                fixture = self.path.partition("?")[0].removeprefix("/")
                body = (Path(__file__).resolve().parents[2] / "public" / fixture).read_bytes()
                content_type = "text/html; charset=utf-8"
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


def test_browser_context_lifecycle(browser, app_url):
    context = browser.new_context()
    try:
        page = context.new_page()
        page.goto(app_url)
        expect(page.get_by_role("button", name="Load orders")).to_be_visible()
    finally:
        context.close()


def test_scoped_locator_survives_a_rerender(page):
    page.set_content("<ul><li>Order 42 <button>Open</button></li><li>Order 84 <button>Open</button></li></ul>")
    assert page.get_by_role("button", name="Open").count() == 2
    with pytest.raises(Error, match="strict mode violation"):
        page.get_by_role("button", name="Open").click()
    order = page.get_by_role("listitem").filter(has_text="Order 42")
    open_order = order.get_by_role("button", name="Open")
    page.locator("li").first.evaluate(
        "(row, html) => { row.innerHTML = html; }",
        """Order 42 <button onclick="this.textContent='Opened'">Open</button>""",
    )
    open_order.click()
    expect(order.get_by_role("button", name="Opened")).to_be_visible()


def test_retrying_assertion_and_clock(page):
    page.clock.install()
    page.set_content("<output>Pending</output><script>setTimeout(() => document.querySelector('output').textContent = 'Paid', 60000)</script>")
    expect(page.locator("output")).to_have_text("Pending")
    page.clock.fast_forward(60_000)
    expect(page.locator("output")).to_have_text("Paid")


def test_frame_locator_and_download(page, tmp_path):
    page.set_content('''<iframe title="Receipt" srcdoc="<a href='data:text/plain,paid' download='receipt.txt'>Download</a>"></iframe>''')
    receipt = page.frame_locator('iframe[title="Receipt"]')
    with page.expect_download() as pending:
        receipt.get_by_role("link", name="Download").click()
    download = pending.value
    target = tmp_path / download.suggested_filename
    download.save_as(target)
    assert target.read_text(encoding="utf-8") == "paid"


def test_popup_belongs_to_its_opener(page):
    page.set_content('<a href="about:blank" target="_blank" rel="opener">Open receipt</a>')
    with page.expect_popup() as pending:
        page.get_by_role("link", name="Open receipt").click()
    assert pending.value.opener() is page


def test_context_isolation_and_storage_state(browser, app_url, tmp_path):
    signed_in = browser.new_context()
    guest = browser.new_context()
    try:
        signed_in.new_page().goto(app_url)
        signed_in.add_cookies([{"name": "demo_session", "value": "reader", "url": app_url}])
        assert guest.cookies() == []
        restored = browser.new_context(storage_state=signed_in.storage_state(path=tmp_path / "session.json"))
        try:
            assert restored.cookies(app_url)[0]["value"] == "reader"
        finally:
            restored.close()
    finally:
        signed_in.close()
        guest.close()


def test_mocked_network_is_observable(page, app_url):
    page.route("**/api/orders", lambda route: route.fulfill(json=[{"id": 42, "status": "refunded"}]))
    page.goto(app_url)
    with page.expect_response(lambda response: response.url.endswith("/api/orders")) as pending:
        page.get_by_role("button", name="Load orders").click()
    assert pending.value.status == 200
    expect(page.locator("output")).to_have_text("refunded")


def test_replay_har(browser, app_url, tmp_path):
    har = tmp_path / "orders.har"
    recording = browser.new_context(record_har_path=har, service_workers="block")
    try:
        page = recording.new_page()
        page.goto(app_url)
        page.get_by_role("button", name="Load orders").click()
        expect(page.locator("output")).to_have_text("paid")
    finally:
        recording.close()

    replay = browser.new_context(service_workers="block")
    try:
        replay.route_from_har(har, not_found="abort")
        page = replay.new_page()
        page.goto(app_url)
        page.get_by_role("button", name="Load orders").click()
        expect(page.locator("output")).to_have_text("paid")
    finally:
        replay.close()


def test_api_context_has_its_own_cookie_jar(playwright, app_url):
    request = playwright.request.new_context(base_url=app_url)
    try:
        response = request.get("/api/orders")
        assert response.ok
        assert response.json() == [{"id": 42, "status": "paid"}]
        assert request.get("/missing").status == 404
    finally:
        request.dispose()


@pytest.fixture
def orders(page, app_url):
    page.goto(app_url)
    return page


def test_pytest_fixture_and_state(orders):
    orders.get_by_role("button", name="Load orders").click()
    expect(orders.locator("output")).to_have_text("paid")


def test_trace_can_be_inspected(browser, app_url, tmp_path):
    context = browser.new_context()
    path = tmp_path / "orders.zip"
    try:
        context.tracing.start(screenshots=True, snapshots=True)
        page = context.new_page()
        page.goto(app_url)
        page.get_by_role("button", name="Load orders").click()
        expect(page.locator("output")).to_have_text("paid")
        context.tracing.stop(path=path)
    finally:
        context.close()
    with ZipFile(path) as trace:
        assert trace.testzip() is None
        assert trace.namelist()


def test_visual_capture_and_accessible_structure(browser, app_url):
    context = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    try:
        page = context.new_page()
        page.goto(app_url)
        button = page.get_by_role("button", name="Load orders")
        expect(button).to_be_visible()
        assert 'button "Load orders"' in button.aria_snapshot()
        assert button.screenshot().startswith(b"\x89PNG\r\n\x1a\n")
    finally:
        context.close()


class OrdersPage:
    def __init__(self, page):
        self.page = page
        self.load_button = page.get_by_role("button", name="Load orders")
        self.status = page.locator("output")

    def load(self):
        self.load_button.click()


def test_page_object_exposes_behavior(orders):
    view = OrdersPage(orders)
    view.load()
    expect(view.status).to_have_text("paid")


def test_click_target_changes_when_overlay_passes_pointer_events(page, app_url):
    page.goto(f"{app_url}/playwright-lab/actionability.html?scene=overlay&inspect=1")
    expect(page.locator("#hit")).to_have_text("At the center of the button, the browser hits: overlay")
    page.locator(".overlay").click()
    expect(page.locator("#result")).to_have_text("Overlay received click")
    page.get_by_role("checkbox", name="Let pointer events through the overlay").check()
    expect(page.locator("#hit")).to_have_text("At the center of the button, the browser hits: button")
    page.get_by_role("button", name="Save").click()
    expect(page.locator("#result")).to_have_text("Button received click")


def test_locator_experiment_keeps_its_scope_after_rows_are_reordered(page, app_url):
    page.goto(f"{app_url}/playwright-lab/mechanisms.html?demo=locators")
    expect(page.locator("#matches")).to_have_text("Matches: 2 · strict mode violation")
    page.get_by_label("Locator scope").select_option("42")
    expect(page.locator("#matches")).to_have_text("Matches: 1 · one target for click()")
    page.get_by_role("button", name="Reverse order and rerender").click()
    expect(page.get_by_role("listitem").first).to_contain_text("Order 84")
    expect(page.locator('[data-match="true"]')).to_contain_text("Order 42")


def test_observation_experiment_distinguishes_waiting_from_timeout(page, app_url):
    page.clock.install()
    page.goto(f"{app_url}/playwright-lab/mechanisms.html?demo=assertions")
    compare = page.get_by_role("button", name="Compare")
    compare.click()
    expect(page.locator("#immediate")).to_have_text("Single read · Pending")
    page.clock.run_for(950)
    expect(page.locator("#polling")).to_contain_text("Observed Paid after")
    page.get_by_label("Wait at most").select_option("500")
    compare.click()
    page.clock.run_for(650)
    expect(page.locator("#polling")).to_contain_text("Wait expired after")
