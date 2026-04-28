from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class IdeaCreate(BaseModel):
    project_id: int
    title: str
    content: str = ""
    tags: list[str] = []
    category: str = "general"


class IdeaUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    tags: Optional[list[str]] = None
    category: Optional[str] = None


class IdeaResponse(BaseModel):
    id: int
    project_id: int
    title: str
    content: str
    tags: list[str]
    category: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
