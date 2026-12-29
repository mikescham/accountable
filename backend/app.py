from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from backend.errors import DomainError
from backend.routes.records import router
from backend.routes.insights import router as insights_router
from backend.runtime import application_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    with application_database() as engine:
        app.state.engine = engine
        yield


app = FastAPI(title='Accountable', lifespan=lifespan)
app.include_router(router)
app.include_router(insights_router)


@app.exception_handler(DomainError)
async def domain_error(_request: Request, exc: DomainError):
    return JSONResponse(status_code=exc.status, content={'code': exc.code, 'message': exc.message, 'fields': exc.fields})


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError):
    fields = {'.'.join(str(item) for item in error['loc'] if item not in ('body', 'query')) or 'body': error['msg'] for error in exc.errors()}
    return JSONResponse(status_code=422, content={'code': 'validation_error', 'message': 'Check the supplied fields', 'fields': fields})


@app.get('/api/health')
def health():
    return {'status': 'ok'}
