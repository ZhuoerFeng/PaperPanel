from pydantic import BaseModel
from datetime import datetime
from typing import Optional, Any


class ExperimentCreate(BaseModel):
    project_id: int
    name: str
    description: str = ""
    dataset: str = ""
    objective: str = ""
    baselines: list[str] = []
    target_metrics: list[str] = []
    hyperparameters: dict[str, Any] = {}
    config: dict[str, Any] = {}
    environment: dict[str, Any] = {}
    status: str = "planned"
    tags: list[str] = []


class ExperimentUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    dataset: Optional[str] = None
    objective: Optional[str] = None
    baselines: Optional[list[str]] = None
    target_metrics: Optional[list[str]] = None
    hyperparameters: Optional[dict[str, Any]] = None
    config: Optional[dict[str, Any]] = None
    environment: Optional[dict[str, Any]] = None
    status: Optional[str] = None
    tags: Optional[list[str]] = None


class ExperimentResponse(BaseModel):
    id: int
    project_id: int
    name: str
    description: str
    dataset: str
    objective: str
    baselines: list[str]
    target_metrics: list[str]
    hyperparameters: dict[str, Any]
    config: dict[str, Any]
    environment: dict[str, Any]
    status: str
    tags: list[str]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ExperimentResultCreate(BaseModel):
    experiment_id: int
    metric_name: str
    metric_value: float
    step: Optional[int] = None
    extra_data: dict[str, Any] = {}


class ExperimentResultResponse(BaseModel):
    id: int
    experiment_id: int
    metric_name: str
    metric_value: float
    step: Optional[int]
    extra_data: dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}
