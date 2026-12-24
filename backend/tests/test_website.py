import pytest

from conftest import start


@pytest.fixture
def site(tmp_path, empty_database):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<title>Accountable</title>")
    (folder / "assets" / "app-abc123.js").write_text("run()")
    (tmp_path / "secret.txt").write_text("not for you")
    with start(empty_database, website=folder) as client:
        del client.headers["Authorization"]
        yield client


@pytest.mark.parametrize("path", ["/", "/deals", "/deals/7", "/nowhere"])
def test_a_page_address_gets_the_app(site, path):
    answer = site.get(path)
    assert answer.status_code == 200
    assert "<title>Accountable</title>" in answer.text
    assert answer.headers["cache-control"] == "no-cache"


def test_built_files_are_kept_by_the_browser(site):
    answer = site.get("/assets/app-abc123.js")
    assert answer.text == "run()"
    assert "immutable" in answer.headers["cache-control"]


@pytest.mark.parametrize("path", ["/api", "/api/nowhere", "/assets/old-build.js"])
def test_a_missing_file_or_api_address_is_a_404_in_json(site, path):
    answer = site.get(path)
    assert answer.status_code == 404
    assert answer.json()["message"]


@pytest.mark.parametrize(
    "path", ["/../secret.txt", "/%2e%2e/secret.txt", "/assets/..%2f..%2fsecret.txt", "/..%5csecret.txt"]
)
def test_files_outside_the_build_cannot_be_reached(site, path):
    assert "not for you" not in site.get(path).text


def test_the_api_still_needs_a_token(site):
    assert site.get("/api/deals").status_code == 401
