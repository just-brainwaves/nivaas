import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

import app.models  # noqa: F401  registers every table
from app.api.router import api
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.idempotency import IdempotencyMiddleware
from app.seed.bootstrap import bootstrap

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    local = settings.database_url.startswith("sqlite")
    with SessionLocal() as db:
        bootstrap(db, with_demo=settings.seed_demo_data, seed_now=local)
    if settings.seed_demo_data and not local:
        from app.seed import demo_job
        demo_job.start()  # in the background, so the server is up long before the sample data finishes
    yield


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

app.add_middleware(IdempotencyMiddleware)
app.add_middleware(GZipMiddleware, minimum_size=800)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["idempotent-replay"],
)
app.include_router(api)


@app.get("/health", tags=["system"])
def health():
    return {"status": "ok", "service": settings.app_name}
