# Playwright for Python lab

The runnable companion to the [Playwright for Python tutorial](https://gimme-job.com/learn/playwright). Every Python snippet in the tutorial is copied from this folder, and a repository test fails if a snippet and the lab drift apart.

The lab tests TaskBoard, a small task list in `taskboard/`. It is a standard-library HTTP server with three pages (home, sign-in, tasks) and a JSON API. pytest starts it on a free port for the session, so each pytest-xdist worker has its own server and its own data. A fixture resets the data before every test.

```sh
python -m venv .venv
. .venv/bin/activate            # Windows: .venv\Scripts\activate
python -m pip install -r requirements.txt
python -m playwright install chromium
python -m pytest
python -m pytest -n 4           # parallel, one server per worker
python -m pytest --headed --slowmo 300 tests/test_01_first_test.py
```

Two test accounts exist: `alice@example.test` / `alice-pass` (member) and `admin@example.test` / `admin-pass` (admin). They only exist inside this lab.

| File | Chapter |
| --- | --- |
| `tests/test_01_first_test.py` | Getting started |
| `tests/test_02_locators.py` | Locators |
| `tests/test_03_actionability.py` | Actionability and auto-waiting |
| `tests/test_04_assertions.py` | Web-first assertions |
| `tests/test_05_fixtures_page_objects.py` | Fixtures, isolation and page objects |
| `tests/test_06_authentication.py` | Authentication and saved state |
| `tests/test_07_network_and_api.py` | Network mocking and API testing |
| `tests/test_08_debugging.py` | Debugging: traces, inspector and codegen |
| `tests/test_09_running_at_scale.py` | Browsers, devices, parallel runs and retries |
| `tests/test_10_capstone.py` | CI and the capstone project |

`ci/playwright-tests.yml` is a GitHub Actions workflow for a project laid out like this one. To run TaskBoard by hand, start `python -m taskboard.server` from this folder and open the address it prints.
