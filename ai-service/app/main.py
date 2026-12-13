from fastapi import FastAPI

from app.api.routes import router
from app.services.llm import llm_status

app = FastAPI(title="Raah.AI AI service", version="1.0.0", docs_url=None, redoc_url=None, openapi_url=None)  # internal only: no public docs
app.include_router(router)


@app.get("/health")
def health():
    return {"status": "ok", "llm": llm_status()}
