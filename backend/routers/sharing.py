from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from database import get_db
import models, schemas
from routers.auth import get_current_user
from typing import List
import uuid
from datetime import datetime, timedelta

router = APIRouter(prefix="/share", tags=["Sharing"])


@router.post("/", response_model=schemas.ShareLinkResponse)
async def create_share_link(
    share_req: schemas.ShareLinkCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # 验证文件存在
    f_result = await db.execute(select(models.File).where(models.File.id == share_req.file_id))
    db_file = f_result.scalars().first()
    if not db_file:
        raise HTTPException(status_code=404, detail="文件不存在")

    expires_at = None
    if share_req.expires_in_days:
        expires_at = datetime.utcnow() + timedelta(days=share_req.expires_in_days)

    token = str(uuid.uuid4()).replace("-", "")[:16]
    link = models.ShareLink(
        token=token,
        file_id=share_req.file_id,
        created_by=current_user.id,
        expires_at=expires_at,
        is_read_only=share_req.is_read_only
    )
    db.add(link)
    db.add(models.AuditLog(
        user_id=current_user.id,
        action="CREATE_SHARE",
        resource_type="FILE",
        resource_id=share_req.file_id,
        details=f"为文件 {db_file.name} 创建分享链接，{'只读' if share_req.is_read_only else '可编辑'}"
    ))
    await db.commit()
    await db.refresh(link)
    return link


@router.get("/my", response_model=List[schemas.ShareLinkResponse])
async def my_share_links(
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.ShareLink).where(
            models.ShareLink.created_by == current_user.id,
            models.ShareLink.is_active == True
        )
    )
    return result.scalars().all()


@router.get("/{token}")
async def access_share_link(token: str, db: AsyncSession = Depends(get_db)):
    """公开端点：通过分享 token 访问文件信息"""
    result = await db.execute(
        select(models.ShareLink).where(
            models.ShareLink.token == token,
            models.ShareLink.is_active == True
        )
    )
    link = result.scalars().first()
    if not link:
        raise HTTPException(status_code=404, detail="分享链接不存在或已失效")

    if link.expires_at and link.expires_at < datetime.utcnow():
        raise HTTPException(status_code=410, detail="分享链接已过期")

    f_result = await db.execute(select(models.File).where(models.File.id == link.file_id))
    db_file = f_result.scalars().first()
    if not db_file:
        raise HTTPException(status_code=404, detail="文件不存在")

    v_result = await db.execute(
        select(models.FileVersion).where(models.FileVersion.file_id == link.file_id)
        .order_by(models.FileVersion.version_number.desc())
    )
    latest = v_result.scalars().first()

    return {
        "file_name": db_file.name,
        "is_read_only": link.is_read_only,
        "expires_at": link.expires_at,
        "latest_version": schemas.FileVersionResponse.model_validate(latest) if latest else None
    }


@router.delete("/{token}")
async def revoke_share_link(
    token: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.ShareLink).where(models.ShareLink.token == token))
    link = result.scalars().first()
    if not link:
        raise HTTPException(status_code=404, detail="分享链接不存在")
    if link.created_by != current_user.id and current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="无权操作")
    link.is_active = False
    await db.commit()
    return {"message": "分享链接已撤销"}
