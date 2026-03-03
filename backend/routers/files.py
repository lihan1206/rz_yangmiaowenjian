from fastapi import APIRouter, Depends, HTTPException, UploadFile, File as FastAPIFile
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from database import get_db
import models, schemas, auth, storage
from routers.auth import get_current_user
import uuid
from typing import List, Optional
from datetime import timedelta, datetime

router = APIRouter(prefix="/files", tags=["Files"])


# ─── 上传文件（多文件支持）────────────────────────────────────────────────────
@router.post("/upload", response_model=List[schemas.FileResponse])
async def upload_files(
    project_id: int,
    parent_id: Optional[int] = None,
    files: List[UploadFile] = FastAPIFile(...),
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    results = []
    for file in files:
        result = await db.execute(select(models.File).where(
            models.File.name == file.filename,
            models.File.project_id == project_id,
            models.File.parent_id == parent_id,
            models.File.is_deleted == False
        ))
        db_file = result.scalars().first()

        if not db_file:
            db_file = models.File(
                name=file.filename,
                project_id=project_id,
                parent_id=parent_id,
                is_folder=False
            )
            db.add(db_file)
            await db.flush()

        file_content = await file.read()
        file_size = len(file_content)
        object_name = f"{uuid.uuid4()}_{file.filename}"

        from io import BytesIO
        storage.minio_client.put_object(
            storage.BUCKET_NAME,
            object_name,
            BytesIO(file_content),
            file_size,
            content_type=file.content_type
        )

        v_result = await db.execute(select(models.FileVersion).where(
            models.FileVersion.file_id == db_file.id
        ).order_by(models.FileVersion.version_number.desc()))
        last_version = v_result.scalars().first()
        next_version = (last_version.version_number + 1) if last_version else 1

        db_version = models.FileVersion(
            file_id=db_file.id,
            version_number=next_version,
            object_name=object_name,
            file_size=file_size,
            mime_type=file.content_type,
            commit_message=f"上传版本 {next_version}"
        )
        db.add(db_version)

        audit = models.AuditLog(
            user_id=current_user.id,
            action="UPLOAD",
            resource_type="FILE",
            resource_id=db_file.id,
            details=f"上传 {file.filename} 第 {next_version} 版"
        )
        db.add(audit)
        await db.flush()
        results.append(db_file)

    await db.commit()
    for f in results:
        await db.refresh(f)
    return results


# ─── 创建文件夹 ──────────────────────────────────────────────────────────────
@router.post("/folders", response_model=schemas.FileResponse)
async def create_folder(
    folder_in: schemas.FolderCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    db_folder = models.File(
        name=folder_in.name,
        project_id=folder_in.project_id,
        parent_id=folder_in.parent_id,
        is_folder=True
    )
    db.add(db_folder)
    db.add(models.AuditLog(
        user_id=current_user.id,
        action="CREATE_FOLDER",
        resource_type="FILE",
        resource_id=None,
        details=f"创建文件夹 {folder_in.name}"
    ))
    await db.commit()
    await db.refresh(db_folder)
    return db_folder


# ─── 列出文件（过滤已删除）───────────────────────────────────────────────────
@router.get("/project/{project_id}", response_model=List[schemas.FileWithVersionResponse])
async def list_files(
    project_id: int,
    parent_id: Optional[int] = None,
    db: AsyncSession = Depends(get_db)
):
    query = select(models.File).where(
        models.File.project_id == project_id,
        models.File.parent_id == parent_id,
        models.File.is_deleted == False
    )
    result = await db.execute(query)
    files = result.scalars().all()

    response_files = []
    for f in files:
        file_dict = schemas.FileWithVersionResponse.model_validate(f)
        if not f.is_folder:
            v_query = select(models.FileVersion).where(
                models.FileVersion.file_id == f.id
            ).order_by(models.FileVersion.version_number.desc())
            v_res = await db.execute(v_query)
            latest = v_res.scalars().first()
            if latest:
                file_dict.latest_version = schemas.FileVersionResponse.model_validate(latest)
        response_files.append(file_dict)

    return response_files


# ─── 回收站列表 ──────────────────────────────────────────────────────────────
@router.get("/trash", response_model=List[schemas.FileWithVersionResponse])
async def list_trash(
    project_id: int,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.File).where(
            models.File.project_id == project_id,
            models.File.is_deleted == True
        )
    )
    files = result.scalars().all()
    response_files = []
    for f in files:
        file_dict = schemas.FileWithVersionResponse.model_validate(f)
        if not f.is_folder:
            v_res = await db.execute(
                select(models.FileVersion).where(models.FileVersion.file_id == f.id)
                .order_by(models.FileVersion.version_number.desc())
            )
            latest = v_res.scalars().first()
            if latest:
                file_dict.latest_version = schemas.FileVersionResponse.model_validate(latest)
        response_files.append(file_dict)
    return response_files


# ─── 重命名 ──────────────────────────────────────────────────────────────────
@router.patch("/{file_id}/rename", response_model=schemas.FileResponse)
async def rename_file(
    file_id: int,
    rename_req: schemas.FileRenameRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.File).where(models.File.id == file_id))
    db_file = result.scalars().first()
    if not db_file:
        raise HTTPException(status_code=404, detail="文件不存在")

    old_name = db_file.name
    db_file.name = rename_req.new_name
    db.add(models.AuditLog(
        user_id=current_user.id,
        action="RENAME",
        resource_type="FILE",
        resource_id=file_id,
        details=f"重命名 {old_name} → {rename_req.new_name}"
    ))
    await db.commit()
    await db.refresh(db_file)
    return db_file


# ─── 软删除（移入回收站）─────────────────────────────────────────────────────
@router.delete("/{file_id}")
async def delete_file(
    file_id: int,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.File).where(models.File.id == file_id))
    db_file = result.scalars().first()
    if not db_file:
        raise HTTPException(status_code=404, detail="文件不存在")

    db_file.is_deleted = True
    db_file.deleted_at = datetime.utcnow()
    db.add(models.AuditLog(
        user_id=current_user.id,
        action="DELETE",
        resource_type="FILE",
        resource_id=file_id,
        details=f"移入回收站: {db_file.name}"
    ))
    await db.commit()
    return {"message": "已移入回收站"}


# ─── 从回收站还原 ────────────────────────────────────────────────────────────
@router.post("/{file_id}/restore")
async def restore_file(
    file_id: int,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.File).where(models.File.id == file_id))
    db_file = result.scalars().first()
    if not db_file:
        raise HTTPException(status_code=404, detail="文件不存在")

    db_file.is_deleted = False
    db_file.deleted_at = None
    db.add(models.AuditLog(
        user_id=current_user.id,
        action="RESTORE",
        resource_type="FILE",
        resource_id=file_id,
        details=f"还原文件: {db_file.name}"
    ))
    await db.commit()
    return {"message": "已还原"}


# ─── 永久删除 ────────────────────────────────────────────────────────────────
@router.delete("/{file_id}/permanent")
async def permanently_delete_file(
    file_id: int,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.File).where(models.File.id == file_id))
    db_file = result.scalars().first()
    if not db_file:
        raise HTTPException(status_code=404, detail="文件不存在")

    db.add(models.AuditLog(
        user_id=current_user.id,
        action="PERMANENT_DELETE",
        resource_type="FILE",
        resource_id=file_id,
        details=f"永久删除: {db_file.name}"
    ))
    await db.delete(db_file)
    await db.commit()
    return {"message": "已永久删除"}


# ─── 版本列表 ────────────────────────────────────────────────────────────────
@router.get("/{file_id}/versions", response_model=List[schemas.FileVersionResponse])
async def get_file_versions(file_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(models.FileVersion).where(models.FileVersion.file_id == file_id)
        .order_by(models.FileVersion.version_number.desc())
    )
    return result.scalars().all()


# ─── 版本下载 URL ─────────────────────────────────────────────────────────────
@router.get("/versions/{version_id}/download")
async def get_download_url(version_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.FileVersion).where(models.FileVersion.id == version_id))
    version = result.scalars().first()
    if not version:
        raise HTTPException(status_code=404, detail="版本不存在")

    url = storage.minio_client.presigned_get_object(
        storage.BUCKET_NAME,
        version.object_name,
        expires=timedelta(hours=1)
    )
    return {"url": url, "mime_type": version.mime_type}


# ─── 版本打标签 ───────────────────────────────────────────────────────────────
@router.patch("/versions/{version_id}/tag")
async def tag_version(
    version_id: int,
    tag_req: schemas.VersionTagRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.FileVersion).where(models.FileVersion.id == version_id))
    version = result.scalars().first()
    if not version:
        raise HTTPException(status_code=404, detail="版本不存在")

    version.tag = tag_req.tag
    await db.commit()
    return {"message": "标签已更新"}


# ─── 版本回滚 ────────────────────────────────────────────────────────────────
@router.post("/{file_id}/rollback/{version_id}", response_model=schemas.FileVersionResponse)
async def rollback_to_version(
    file_id: int,
    version_id: int,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    v_result = await db.execute(select(models.FileVersion).where(models.FileVersion.id == version_id))
    target_version = v_result.scalars().first()
    if not target_version:
        raise HTTPException(status_code=404, detail="版本不存在")

    # 获取当前最高版本号
    latest_result = await db.execute(
        select(models.FileVersion).where(models.FileVersion.file_id == file_id)
        .order_by(models.FileVersion.version_number.desc())
    )
    last = latest_result.scalars().first()
    next_version_num = (last.version_number + 1) if last else 1

    # 创建新版本（复制目标版本的 object_name）
    new_version = models.FileVersion(
        file_id=file_id,
        version_number=next_version_num,
        object_name=target_version.object_name,
        file_size=target_version.file_size,
        mime_type=target_version.mime_type,
        commit_message=f"回滚至版本 V{target_version.version_number}"
    )
    db.add(new_version)
    db.add(models.AuditLog(
        user_id=current_user.id,
        action="ROLLBACK",
        resource_type="FILE",
        resource_id=file_id,
        details=f"从 V{target_version.version_number} 回滚，生成 V{next_version_num}"
    ))
    await db.commit()
    await db.refresh(new_version)
    return new_version
