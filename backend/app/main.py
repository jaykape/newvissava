"""FastAPI app. Every route is under /api, because the Vite dev server forwards /api as is.
Run from the backend folder:  uvicorn app.main:app --reload --port 8000
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .db import pool
from .routers import bills, chats, parties, payments, prices, products


@asynccontextmanager
async def lifespan(_app: FastAPI):
    pool.open(wait=True)
    yield
    pool.close()


app = FastAPI(title="Vissava B2B tracker", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError):
    """The frontend shows `detail` only when it is a string, so flatten FastAPI's list into one line."""
    parts = []
    for err in exc.errors():
        field = ".".join(str(x) for x in err["loc"] if x != "body")
        parts.append(f"{field}: {err['msg']}" if field else err["msg"])
    return JSONResponse(status_code=422, content={"detail": "ข้อมูลไม่ถูกต้อง: " + "; ".join(parts)})


# Customers and suppliers each get their own parties, bills, payments and prices routers (app/sides.py).
for module in (parties, prices, bills, payments):
    for router in module.routers:
        app.include_router(router, prefix="/api")
for module in (products, chats):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health")
def health():
    return {"ok": True}
