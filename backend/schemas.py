from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
from models import UserRole

# ── 认证 ──────────────────────────────────────────────────────────────────────
class UserBase(BaseModel):
    username: str
    email: EmailStr
    role: UserRole = UserRole.VIEWER

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

# ── 项目 ──────────────────────────────────────────────────────────────────────
class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None

class ProjectCreate(ProjectBase):
    pass

class ProjectResponse(ProjectBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# ── 版本 ──────────────────────────────────────────────────────────────────────
class FileVersionResponse(BaseModel):
    id: int
    file_id: int
    version_number: int
    file_size: int
    mime_type: str
    commit_message: Optional[str]
    created_at: datetime
    tag: Optional[str]

    class Config:
        from_attributes = True

class VersionTagRequest(BaseModel):
    tag: str

# ── 文件 ──────────────────────────────────────────────────────────────────────
class FileBase(BaseModel):
    name: str
    is_folder: bool = False
    parent_id: Optional[int] = None

class FileCreate(FileBase):
    project_id: int

class FolderCreate(BaseModel):
    name: str
    project_id: int
    parent_id: Optional[int] = None

class FileRenameRequest(BaseModel):
    new_name: str

class FileResponse(FileBase):
    id: int
    project_id: int
    created_at: Optional[datetime] = None
    is_deleted: bool = False

    class Config:
        from_attributes = True

class FileWithVersionResponse(FileResponse):
    latest_version: Optional[FileVersionResponse] = None

# ── 权限 ──────────────────────────────────────────────────────────────────────
class PermissionSetRequest(BaseModel):
    user_id: int
    can_read: bool = True
    can_write: bool = False
    can_delete: bool = False
    can_share: bool = False

class PermissionResponse(BaseModel):
    id: int
    file_id: int
    user_id: int
    can_read: bool
    can_write: bool
    can_delete: bool
    can_share: bool
    user: Optional[UserResponse] = None

    class Config:
        from_attributes = True

# ── 分享 ──────────────────────────────────────────────────────────────────────
class ShareLinkCreate(BaseModel):
    file_id: int
    expires_in_days: Optional[int] = 7  # None = 永久
    is_read_only: bool = True

class ShareLinkResponse(BaseModel):
    id: int
    token: str
    file_id: int
    expires_at: Optional[datetime]
    is_read_only: bool
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

# ── 评论 ──────────────────────────────────────────────────────────────────────
class CommentCreate(BaseModel):
    content: str
    parent_id: Optional[int] = None

class CommentResponse(BaseModel):
    id: int
    file_id: int
    user_id: int
    content: str
    parent_id: Optional[int]
    created_at: datetime
    user: Optional[UserResponse] = None

    class Config:
        from_attributes = True

# ── 通知 ──────────────────────────────────────────────────────────────────────
class NotificationResponse(BaseModel):
    id: int
    message: str
    is_read: bool
    created_at: datetime
    resource_type: Optional[str]
    resource_id: Optional[int]

    class Config:
        from_attributes = True

# ── 审计日志 ──────────────────────────────────────────────────────────────────
class AuditLogResponse(BaseModel):
    id: int
    user_id: Optional[int]
    action: str
    resource_type: Optional[str]
    resource_id: Optional[int]
    details: Optional[str]
    timestamp: datetime
    username: Optional[str] = None

    class Config:
        from_attributes = True
