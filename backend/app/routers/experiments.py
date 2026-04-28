from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.experiment import Experiment, ExperimentResult
from app.schemas.experiment import (
    ExperimentCreate, ExperimentUpdate, ExperimentResponse,
    ExperimentResultCreate, ExperimentResultResponse,
)
import csv
import io
import json

router = APIRouter(prefix="/api/experiments", tags=["experiments"])


@router.get("", response_model=list[ExperimentResponse])
def list_experiments(project_id: int, db: Session = Depends(get_db)):
    return db.query(Experiment).filter(Experiment.project_id == project_id).order_by(Experiment.updated_at.desc()).all()


@router.post("", response_model=ExperimentResponse, status_code=201)
def create_experiment(data: ExperimentCreate, db: Session = Depends(get_db)):
    experiment = Experiment(**data.model_dump())
    db.add(experiment)
    db.commit()
    db.refresh(experiment)
    return experiment


@router.get("/{experiment_id}", response_model=ExperimentResponse)
def get_experiment(experiment_id: int, db: Session = Depends(get_db)):
    experiment = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not experiment:
        raise HTTPException(status_code=404, detail="Experiment not found")
    return experiment


@router.patch("/{experiment_id}", response_model=ExperimentResponse)
def update_experiment(experiment_id: int, data: ExperimentUpdate, db: Session = Depends(get_db)):
    experiment = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not experiment:
        raise HTTPException(status_code=404, detail="Experiment not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(experiment, key, value)
    db.commit()
    db.refresh(experiment)
    return experiment


@router.delete("/{experiment_id}", status_code=204)
def delete_experiment(experiment_id: int, db: Session = Depends(get_db)):
    experiment = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not experiment:
        raise HTTPException(status_code=404, detail="Experiment not found")
    db.delete(experiment)
    db.commit()


# --- Results ---

@router.get("/{experiment_id}/results", response_model=list[ExperimentResultResponse])
def list_results(experiment_id: int, db: Session = Depends(get_db)):
    return db.query(ExperimentResult).filter(
        ExperimentResult.experiment_id == experiment_id
    ).order_by(ExperimentResult.step, ExperimentResult.created_at).all()


@router.post("/{experiment_id}/results", response_model=ExperimentResultResponse, status_code=201)
def create_result(experiment_id: int, data: ExperimentResultCreate, db: Session = Depends(get_db)):
    if data.experiment_id != experiment_id:
        raise HTTPException(status_code=400, detail="Experiment ID mismatch")
    result = ExperimentResult(**data.model_dump())
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


@router.post("/{experiment_id}/results/bulk", response_model=list[ExperimentResultResponse], status_code=201)
def bulk_create_results(experiment_id: int, data: list[ExperimentResultCreate], db: Session = Depends(get_db)):
    results = []
    for item in data:
        if item.experiment_id != experiment_id:
            raise HTTPException(status_code=400, detail="Experiment ID mismatch")
        result = ExperimentResult(**item.model_dump())
        db.add(result)
        results.append(result)
    db.commit()
    for r in results:
        db.refresh(r)
    return results


@router.post("/{experiment_id}/results/import-csv", response_model=list[ExperimentResultResponse], status_code=201)
async def import_csv_results(experiment_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Import results from a CSV file. Expected columns: metric_name, metric_value, step (optional)."""
    content = await file.read()
    reader = csv.DictReader(io.StringIO(content.decode("utf-8")))
    results = []
    for row in reader:
        result = ExperimentResult(
            experiment_id=experiment_id,
            metric_name=row["metric_name"],
            metric_value=float(row["metric_value"]),
            step=int(row["step"]) if row.get("step") else None,
        )
        db.add(result)
        results.append(result)
    db.commit()
    for r in results:
        db.refresh(r)
    return results


@router.post("/{experiment_id}/results/import-json", response_model=list[ExperimentResultResponse], status_code=201)
async def import_json_results(experiment_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Import results from a JSON file. Expected: list of {metric_name, metric_value, step?}."""
    content = await file.read()
    items = json.loads(content.decode("utf-8"))
    results = []
    for item in items:
        result = ExperimentResult(
            experiment_id=experiment_id,
            metric_name=item["metric_name"],
            metric_value=float(item["metric_value"]),
            step=item.get("step"),
            extra_data=item.get("metadata", {}),
        )
        db.add(result)
        results.append(result)
    db.commit()
    for r in results:
        db.refresh(r)
    return results
