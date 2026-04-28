from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.idea import Idea
from app.schemas.idea import IdeaCreate, IdeaUpdate, IdeaResponse

router = APIRouter(prefix="/api/ideas", tags=["ideas"])


@router.get("", response_model=list[IdeaResponse])
def list_ideas(project_id: int, db: Session = Depends(get_db)):
    return db.query(Idea).filter(Idea.project_id == project_id).order_by(Idea.updated_at.desc()).all()


@router.post("", response_model=IdeaResponse, status_code=201)
def create_idea(data: IdeaCreate, db: Session = Depends(get_db)):
    idea = Idea(**data.model_dump())
    db.add(idea)
    db.commit()
    db.refresh(idea)
    return idea


@router.get("/{idea_id}", response_model=IdeaResponse)
def get_idea(idea_id: int, db: Session = Depends(get_db)):
    idea = db.query(Idea).filter(Idea.id == idea_id).first()
    if not idea:
        raise HTTPException(status_code=404, detail="Idea not found")
    return idea


@router.patch("/{idea_id}", response_model=IdeaResponse)
def update_idea(idea_id: int, data: IdeaUpdate, db: Session = Depends(get_db)):
    idea = db.query(Idea).filter(Idea.id == idea_id).first()
    if not idea:
        raise HTTPException(status_code=404, detail="Idea not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(idea, key, value)
    db.commit()
    db.refresh(idea)
    return idea


@router.delete("/{idea_id}", status_code=204)
def delete_idea(idea_id: int, db: Session = Depends(get_db)):
    idea = db.query(Idea).filter(Idea.id == idea_id).first()
    if not idea:
        raise HTTPException(status_code=404, detail="Idea not found")
    db.delete(idea)
    db.commit()
