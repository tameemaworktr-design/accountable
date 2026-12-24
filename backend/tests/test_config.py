import sys

import pytest

from app import config, main

REAL = "https://project.supabase.co"
STAND_IN = "http://127.0.0.1:8001"
POSTGRES = "postgresql://someone:secret@db.example.com:5432/postgres"


@pytest.fixture
def settings(monkeypatch):
    def use(**values):
        for name, value in values.items():
            monkeypatch.setenv(name, value)

    return use


@pytest.mark.parametrize(
    ("values", "problem"),
    [
        ({}, "SUPABASE_URL isn't set"),
        ({"DATABASE_URL": POSTGRES}, "SUPABASE_URL isn't set"),
        ({"SUPABASE_URL": "  "}, "SUPABASE_URL isn't set"),
        ({"SUPABASE_URL": REAL}, "DATABASE_URL isn't set"),
        ({"SUPABASE_URL": STAND_IN, "DATABASE_URL": POSTGRES}, "sign-in is the stand-in"),
        ({"SUPABASE_URL": "http://project.supabase.co", "DATABASE_URL": POSTGRES}, "https://"),
        ({"SUPABASE_URL": "http://127.0.0.1.example.com", "DATABASE_URL": POSTGRES}, "https://"),
        ({"SUPABASE_URL": REAL, "DATABASE_URL": "sqlite:///team.db"}, "postgresql://"),
    ],
)
def test_settings_that_do_not_belong_together_stop_the_app(settings, monkeypatch, values, problem):
    settings(**values)
    monkeypatch.setattr(sys, "argv", ["app.main"])
    with pytest.raises(SystemExit) as stopped:
        main.main()
    assert problem in str(stopped.value)
    assert "secret" not in str(stopped.value)


def test_the_two_ways_to_run(settings):
    settings(SUPABASE_URL=STAND_IN)
    assert config.load() == config.Settings(STAND_IN, None)
    settings(SUPABASE_URL=f"{REAL}/", DATABASE_URL=POSTGRES)
    assert config.load() == config.Settings(REAL, POSTGRES)


def test_the_backend_never_reads_the_env_file(tmp_path, monkeypatch):
    (tmp_path / ".env").write_text(f"SUPABASE_URL={REAL}\nDATABASE_URL={POSTGRES}\n")
    monkeypatch.chdir(tmp_path)
    with pytest.raises(config.SettingsError):
        config.load()


def test_only_render_opens_the_app_to_other_computers(settings):
    assert (config.listen_on(), config.port()) == ("127.0.0.1", 8000)
    assert config.allowed_hosts() == ["127.0.0.1", "localhost"]
    settings(RENDER_EXTERNAL_HOSTNAME="crm.onrender.com", PORT="10000")
    assert (config.listen_on(), config.port()) == ("0.0.0.0", 10000)
    assert config.allowed_hosts() == ["127.0.0.1", "localhost", "crm.onrender.com"]


def test_an_unbuilt_frontend_stops_the_app(settings, monkeypatch, tmp_path):
    settings(SUPABASE_URL=STAND_IN)
    monkeypatch.setenv("ACCOUNTABLE_WEBSITE", str(tmp_path))
    monkeypatch.setattr(sys, "argv", ["app.main", "--website"])
    with pytest.raises(SystemExit, match="npm run build"):
        main.main()
