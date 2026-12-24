import argparse
import sys
from collections.abc import Callable
from contextlib import asynccontextmanager
from functools import partial
from pathlib import Path

import uvicorn
from fastapi import Depends, FastAPI
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from app import config, seed
from app.auth import TokenChecker
from app.db import Database, open_local, open_postgres
from app.errors import add_error_handlers
from app.routes import activities, contacts, dashboard, deals, organizations
from app.routes.shared import signed_in
from app.website import add_website


def create_app(open_database: Callable[[], Database], checker: TokenChecker, website: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.db = open_database()
        yield
        app.state.db.close()

    # The API's own documentation pages would be open to anyone, so they're off
    app = FastAPI(title="Accountable", lifespan=lifespan, openapi_url=None)
    app.state.checker = checker
    # Answers only to its own names, so another website can't pass itself off as this one
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=config.allowed_hosts())
    add_error_handlers(app)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    # Asked for here rather than in each route, so a new route can't be left open by mistake
    for module in (organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router, prefix="/api", dependencies=[Depends(signed_in)])
    if website:
        add_website(app, website)
    return app


def _open_database(settings: config.Settings) -> Callable[[], Database]:
    if settings.database_url:
        return partial(open_postgres, settings.database_url, seed.fill)
    return partial(open_local, config.local_database_path(), seed.fill)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--website", action="store_true", help="serve the built frontend too")
    website = config.website_folder() if parser.parse_args().website else None
    try:
        settings = config.load()
    except config.SettingsError as problem:
        sys.exit(f"Accountable can't start. {problem}")
    if website and not (website / "index.html").is_file():
        sys.exit("Accountable can't start. The frontend isn't built. Run: npm run build")
    app = create_app(_open_database(settings), TokenChecker(settings.supabase_url), website)
    uvicorn.run(app, host=config.listen_on(), port=config.port(), log_level="warning")


if __name__ == "__main__":
    main()
