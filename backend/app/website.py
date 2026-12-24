"""Serves the built frontend, so that one web service answers for both the screens and the API."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse

# The build puts a fingerprint in the names of these files, so a changed file has a new name
FINGERPRINTED = "assets/"
KEEP = {"Cache-Control": "public, max-age=31536000, immutable"}
CHECK_FIRST = {"Cache-Control": "no-cache"}


def add_website(app: FastAPI, folder: Path) -> None:
    """Call this last, because it answers every address that nothing else has claimed."""
    folder = folder.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def page(path: str):
        if path == "api" or path.startswith("api/"):
            return JSONResponse({"message": "There's nothing at this address."}, 404)
        file = (folder / path).resolve()
        if file.is_relative_to(folder) and file.is_file():
            return FileResponse(file, headers=KEEP if path.startswith(FINGERPRINTED) else CHECK_FIRST)
        if path.startswith(FINGERPRINTED):
            return JSONResponse({"message": "There's nothing at this address."}, 404)
        # Addresses such as /deals/7 belong to the frontend, which works out what to show
        return FileResponse(folder / "index.html", headers=CHECK_FIRST)
