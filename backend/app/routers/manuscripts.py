from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.manuscript import Manuscript, ManuscriptSection
from app.schemas.manuscript import (
    ManuscriptCreate, ManuscriptUpdate, ManuscriptResponse,
    ManuscriptSectionCreate, ManuscriptSectionUpdate, ManuscriptSectionResponse,
)

router = APIRouter(prefix="/api/manuscripts", tags=["manuscripts"])


@router.get("", response_model=list[ManuscriptResponse])
def list_manuscripts(project_id: int, db: Session = Depends(get_db)):
    return db.query(Manuscript).filter(Manuscript.project_id == project_id).order_by(Manuscript.updated_at.desc()).all()


@router.post("", response_model=ManuscriptResponse, status_code=201)
def create_manuscript(data: ManuscriptCreate, db: Session = Depends(get_db)):
    manuscript = Manuscript(**data.model_dump())
    db.add(manuscript)
    db.commit()
    db.refresh(manuscript)
    return manuscript


@router.get("/{manuscript_id}", response_model=ManuscriptResponse)
def get_manuscript(manuscript_id: int, db: Session = Depends(get_db)):
    manuscript = db.query(Manuscript).filter(Manuscript.id == manuscript_id).first()
    if not manuscript:
        raise HTTPException(status_code=404, detail="Manuscript not found")
    return manuscript


@router.patch("/{manuscript_id}", response_model=ManuscriptResponse)
def update_manuscript(manuscript_id: int, data: ManuscriptUpdate, db: Session = Depends(get_db)):
    manuscript = db.query(Manuscript).filter(Manuscript.id == manuscript_id).first()
    if not manuscript:
        raise HTTPException(status_code=404, detail="Manuscript not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(manuscript, key, value)
    db.commit()
    db.refresh(manuscript)
    return manuscript


@router.delete("/{manuscript_id}", status_code=204)
def delete_manuscript(manuscript_id: int, db: Session = Depends(get_db)):
    manuscript = db.query(Manuscript).filter(Manuscript.id == manuscript_id).first()
    if not manuscript:
        raise HTTPException(status_code=404, detail="Manuscript not found")
    db.delete(manuscript)
    db.commit()


# --- Sections ---

@router.get("/{manuscript_id}/sections", response_model=list[ManuscriptSectionResponse])
def list_sections(manuscript_id: int, db: Session = Depends(get_db)):
    return db.query(ManuscriptSection).filter(
        ManuscriptSection.manuscript_id == manuscript_id
    ).order_by(ManuscriptSection.order).all()


@router.post("/{manuscript_id}/sections", response_model=ManuscriptSectionResponse, status_code=201)
def create_section(manuscript_id: int, data: ManuscriptSectionCreate, db: Session = Depends(get_db)):
    if data.manuscript_id != manuscript_id:
        raise HTTPException(status_code=400, detail="Manuscript ID mismatch")
    section = ManuscriptSection(**data.model_dump())
    db.add(section)
    db.commit()
    db.refresh(section)
    return section


@router.patch("/sections/{section_id}", response_model=ManuscriptSectionResponse)
def update_section(section_id: int, data: ManuscriptSectionUpdate, db: Session = Depends(get_db)):
    section = db.query(ManuscriptSection).filter(ManuscriptSection.id == section_id).first()
    if not section:
        raise HTTPException(status_code=404, detail="Section not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(section, key, value)
    db.commit()
    db.refresh(section)
    return section


@router.delete("/sections/{section_id}", status_code=204)
def delete_section(section_id: int, db: Session = Depends(get_db)):
    section = db.query(ManuscriptSection).filter(ManuscriptSection.id == section_id).first()
    if not section:
        raise HTTPException(status_code=404, detail="Section not found")
    db.delete(section)
    db.commit()


@router.post("/{manuscript_id}/sections/reorder", response_model=list[ManuscriptSectionResponse])
def reorder_sections(manuscript_id: int, section_ids: list[int], db: Session = Depends(get_db)):
    """Reorder sections by providing the section IDs in the desired order."""
    sections = db.query(ManuscriptSection).filter(
        ManuscriptSection.manuscript_id == manuscript_id
    ).all()
    section_map = {s.id: s for s in sections}
    for order, sid in enumerate(section_ids):
        if sid in section_map:
            section_map[sid].order = order
    db.commit()
    return db.query(ManuscriptSection).filter(
        ManuscriptSection.manuscript_id == manuscript_id
    ).order_by(ManuscriptSection.order).all()
