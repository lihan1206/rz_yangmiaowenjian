from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from database import get_db
import models, schemas
from routers.auth import get_current_user
from typing import List, Optional

router = APIRouter(prefix="/permissions", tags=["Permissions"])


@router.get("/file/{file_id}", response_model=List[schemas.PermissionResponse])
async def list_permissions(
    file_id: int,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Permission).where(models.Permission.file_id == file_id)
    )
    perms = result.scalars().all()
    responses = []
    for p in perms:
        u_res = await db.execute(select(models.User).where(models.User.id == p.user_id))
        u = u_res.scalars().first()
        pr = schemas.PermissionResponse.model_validate(p)
        if u:
            pr.user = schemas.UserResponse.model_validate(u)
        responses.append(pr)
    return responses


@router.post("/file/{file_id}", response_model=schemas.PermissionResponse)
async def set_permission(
    file_id: int,
    perm_req: schemas.PermissionSetRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="仅管理员可设置权限")

    # 查看是否已有该用户的权限记录
    result = await db.execute(
        select(models.Permission).where(
            models.Permission.file_id == file_id,
            models.Permission.user_id == perm_req.user_id
        )
    )
    perm = result.scalars().first()
    if perm:
        perm.can_read = perm_req.can_read
        perm.can_write = perm_req.can_write
        perm.can_delete = perm_req.can_delete
        perm.can_share = perm_req.can_share
    else:
        perm = models.Permission(
            file_id=file_id,
            user_id=perm_req.user_id,
            can_read=perm_req.can_read,
            can_write=perm_req.can_write,
            can_delete=perm_req.can_delete,
            can_share=perm_req.can_share
        )
        db.add(perm)
    await db.commit()
    await db.refresh(perm)
    return schemas.PermissionResponse.model_validate(perm)


@router.delete("/{permission_id}")
async def delete_permission(
    permission_id: int,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="仅管理员可删除权限")
    result = await db.execute(select(models.Permission).where(models.Permission.id == permission_id))
    perm = result.scalars().first()
    if not perm:
        raise HTTPException(status_code=404, detail="权限不存在")
    await db.delete(perm)
    await db.commit()
    return {"message": "权限已删除"}


@router.get("/check")
async def check_permission(
    file_id: int,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """检查当前用户对指定文件的权限（管理员拥有全部权限）"""
    if current_user.role == models.UserRole.ADMIN:
        return {"can_read": True, "can_write": True, "can_delete": True, "can_share": True}

    result = await db.execute(
        select(models.Permission).where(
            models.Permission.file_id == file_id,
            models.Permission.user_id == current_user.id
        )
    )
    perm = result.scalars().first()
    if not perm:
        # 未设置权限时，默认只读
        return {"can_read": True, "can_write": False, "can_delete": False, "can_share": False}
    return {
        "can_read": perm.can_read,
        "can_write": perm.can_write,
        "can_delete": perm.can_delete,
        "can_share": perm.can_share
    }
