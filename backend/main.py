from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from storage import init_minio
import asyncio
from routers import auth as auth_router, files as files_router, projects as projects_router
from routers import permissions as permissions_router, sharing as sharing_router
from routers import comments as comments_router, notifications as notifications_router

app = FastAPI(title="秧苗 (Yamiao) API", version="0.1.0")

app.include_router(auth_router.router, prefix="/api")
app.include_router(files_router.router, prefix="/api")
app.include_router(projects_router.router, prefix="/api")
app.include_router(permissions_router.router, prefix="/api")
app.include_router(sharing_router.router, prefix="/api")
app.include_router(comments_router.router, prefix="/api")
app.include_router(notifications_router.router, prefix="/api")
app.include_router(notifications_router.audit_router, prefix="/api")



app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup():
    # 重试逻辑，等待数据库就绪
    max_retries = 5
    for i in range(max_retries):
        try:
            # 自动创建表
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
            # 初始化 MinIO Bucket
            init_minio()
            print("Successfully connected to database and storage.")
            break
        except Exception as e:
            if i == max_retries - 1:
                print(f"Failed to connect after {max_retries} attempts: {e}")
                raise e
            print(f"Database/Storage not ready, retrying in 5s... ({i+1}/{max_retries})")
            await asyncio.sleep(5)

@app.get("/")
async def root():
    return {"message": "欢迎使用秧苗文件版本控制系统 API"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

