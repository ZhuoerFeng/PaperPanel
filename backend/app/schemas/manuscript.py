from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class ManuscriptSectionCreate(BaseModel):
    manuscript_id: int
    title: str
    content: str = ""
    order: int = 0
    source_idea_ids: list[int] = []


class ManuscriptSectionUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    order: Optional[int] = None
    source_idea_ids: Optional[list[int]] = None


class ManuscriptSectionResponse(BaseModel):
    id: int
    manuscript_id: int
    title: str
    content: str
    order: int
    source_idea_ids: list[int]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ManuscriptCreate(BaseModel):
    project_id: int
    title: str


class ManuscriptUpdate(BaseModel):
    title: Optional[str] = None


class ManuscriptResponse(BaseModel):
    id: int
    project_id: int
    title: str
    sections: list[ManuscriptSectionResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
