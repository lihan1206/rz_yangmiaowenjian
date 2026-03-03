from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from database import get_db
import models, schemas
from routers.auth import get_current_user
from typing import List, Optional
from datetime import datetime

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("/", response_model=List[schemas.NotificationResponse])
async def get_notifications(
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Notification).where(
            models.Notification.user_id == current_user.id
        ).order_by(models.Notification.created_at.desc()).limit(30)
    )
    return result.scalars().all()


@router.get("/unread-count")
async def get_unread_count(
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Notification).where(
            models.Notification.user_id == current_user.id,
            models.Notification.is_read == False
        )
    )
    count = len(result.scalars().all())
    return {"count": count}


@router.post("/read-all")
async def mark_all_read(
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Notification).where(
            models.Notification.user_id == current_user.id,
            models.Notification.is_read == False
        )
    )
    for n in result.scalars().all():
        n.is_read = True
    await db.commit()
    return {"message": "已全部标为已读"}


# ── 审计日志 ────────────────────────────────────────────────────────────────────
audit_router = APIRouter(prefix="/audit", tags=["Audit"])


@audit_router.get("/logs", response_model=List[schemas.AuditLogResponse])
async def get_audit_logs(
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    limit: int = 100,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.role != models.UserRole.ADMIN:
        # 非管理员只能看自己的日志
        user_id = current_user.id

    query = select(models.AuditLog).order_by(models.AuditLog.timestamp.desc())

    if user_id:
        query = query.where(models.AuditLog.user_id == user_id)
    if action:
        query = query.where(models.AuditLog.action == action)
    if start_date:
        query = query.where(models.AuditLog.timestamp >= datetime.fromisoformat(start_date))
    if end_date:
        query = query.where(models.AuditLog.timestamp <= datetime.fromisoformat(end_date))

    query = query.limit(limit)
    result = await db.execute(query)
    logs = result.scalars().all()

    # 关联用户名
    responses = []
    for log in logs:
        lr = schemas.AuditLogResponse.model_validate(log)
        if log.user_id:
            u_res = await db.execute(select(models.User).where(models.User.id == log.user_id))
            u = u_res.scalars().first()
            if u:
                lr.username = u.username
        responses.append(lr)
    return responses


@audit_router.get("/users", response_model=List[schemas.UserResponse])
async def get_all_users(
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """用于筛选下拉 - 管理员可见所有用户"""
    if current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="仅管理员可访问")
    from fastapi import HTTPException
    result = await db.execute(select(models.User))
    return result.scalars().all()
