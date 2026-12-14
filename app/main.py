from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.routers import workflow

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(
    title="Bài thực hành 6 - Kết nối quy trình bán hàng SOA",
    description="Client & Workflow kết nối Auth (8000), Product (8001), Order (8002), Reporting (8003)"
)

app.include_router(workflow.router)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/health", tags=["Health"])
def health():
    return {"status": "healthy"}
