import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from database import AsyncSessionLocal, engine, Base
import models, auth

async def seed_data():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as db:
        # 1. 创建管理员用户
        admin = models.User(
            username="admin",
            email="admin@example.com",
            hashed_password=auth.get_password_hash("123456"),
            role=models.UserRole.ADMIN
        )
        db.add(admin)
        
        # 2. 创建演示项目
        project = models.Project(
            name="示例项目 (秧苗)",
            description="这是一个演示文件版本控制功能的示例项目。"
        )
        db.add(project)
        await db.flush()

        # 3. 创建示例文件夹
        folder = models.File(
            name="设计文档",
            is_folder=True,
            project_id=project.id
        )
        db.add(folder)
        
        await db.commit()
        print("Seed data created successfully.")

if __name__ == "__main__":
    asyncio.run(seed_data())
