from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from app import config, seed
from app.db import Database, create_if_missing
from app.errors import add_error_handlers
from app.routes import activities, contacts, dashboard, deals, organizations


def create_app(path: Path | None = None) -> FastAPI:
    path = path or config.database_path()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        create_if_missing(path, seed.fill)
        app.state.db = Database(path)
        yield
        app.state.db.close()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    # Answers only to this computer's own names, so another website can't reach the data
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
    add_error_handlers(app)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    for module in (organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router, prefix="/api")
    return app


if __name__ == "__main__":
    uvicorn.run(create_app(), host=config.HOST, port=config.backend_port(), log_level="warning")
