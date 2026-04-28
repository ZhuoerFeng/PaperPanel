from pydantic import BaseModel
from datetime import datetime, date
from typing import Optional


class MilestoneCreate(BaseModel):
    project_id: int
    title: str
    description: str = ""
    phase: str = ""
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    status: str = "pending"
    order: int = 0


class MilestoneUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    phase: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    status: Optional[str] = None
    order: Optional[int] = None


class MilestoneResponse(BaseModel):
    id: int
    project_id: int
    title: str
    description: str
    phase: str
    start_date: Optional[date]
    end_date: Optional[date]
    status: str
    order: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
