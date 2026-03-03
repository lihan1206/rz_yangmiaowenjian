from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from database import get_db
import models, schemas
from routers.auth import get_current_user
from typing import List

router = APIRouter(prefix="/comments", tags=["Comments"])


@router.get("/file/{file_id}", response_model=List[schemas.CommentResponse])
async def list_comments(file_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(models.Comment).where(
            models.Comment.file_id == file_id,
            models.Comment.parent_id == None
        ).order_by(models.Comment.created_at.asc())
    )
    comments = result.scalars().all()
    responses = []
    for c in comments:
        u_res = await db.execute(select(models.User).where(models.User.id == c.user_id))
        u = u_res.scalars().first()
        cr = schemas.CommentResponse.model_validate(c)
        if u:
            cr.user = schemas.UserResponse.model_validate(u)
        responses.append(cr)
    return responses


@router.post("/file/{file_id}", response_model=schemas.CommentResponse)
async def add_comment(
    file_id: int,
    comment_in: schemas.CommentCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    comment = models.Comment(
        file_id=file_id,
        user_id=current_user.id,
        content=comment_in.content,
        parent_id=comment_in.parent_id
    )
    db.add(comment)
    await db.commit()
    await db.refresh(comment)
    cr = schemas.CommentResponse.model_validate(comment)
    cr.user = schemas.UserResponse.model_validate(current_user)
    return cr


@router.delete("/{comment_id}")
async def delete_comment(
    comment_id: int,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.Comment).where(models.Comment.id == comment_id))
    comment = result.scalars().first()
    if not comment:
        raise HTTPException(status_code=404, detail="评论不存在")
    if comment.user_id != current_user.id and current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="无权删除此评论")
    await db.delete(comment)
    await db.commit()
    return {"message": "评论已删除"}
