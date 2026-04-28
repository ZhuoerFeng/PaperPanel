from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class LiteratureItemCreate(BaseModel):
    project_id: int
    title: str
    authors: str = ""
    year: Optional[int] = None
    venue: str = ""
    abstract: str = ""
    notes: str = ""
    tags: list[str] = []
    status: str = "to_read"
    bibtex: str = ""
    url: str = ""
    key_takeaways: str = ""


class LiteratureItemUpdate(BaseModel):
    title: Optional[str] = None
    authors: Optional[str] = None
    year: Optional[int] = None
    venue: Optional[str] = None
    abstract: Optional[str] = None
    notes: Optional[str] = None
    tags: Optional[list[str]] = None
    status: Optional[str] = None
    bibtex: Optional[str] = None
    url: Optional[str] = None
    key_takeaways: Optional[str] = None


class LiteratureItemResponse(BaseModel):
    id: int
    project_id: int
    title: str
    authors: str
    year: Optional[int]
    venue: str
    abstract: str
    notes: str
    tags: list[str]
    status: str
    bibtex: str
    url: str
    key_takeaways: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
