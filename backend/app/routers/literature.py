from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.literature import LiteratureItem
from app.schemas.literature import LiteratureItemCreate, LiteratureItemUpdate, LiteratureItemResponse

router = APIRouter(prefix="/api/literature", tags=["literature"])


@router.get("", response_model=list[LiteratureItemResponse])
def list_literature(project_id: int, status: str | None = None, db: Session = Depends(get_db)):
    query = db.query(LiteratureItem).filter(LiteratureItem.project_id == project_id)
    if status:
        query = query.filter(LiteratureItem.status == status)
    return query.order_by(LiteratureItem.updated_at.desc()).all()


@router.post("", response_model=LiteratureItemResponse, status_code=201)
def create_literature(data: LiteratureItemCreate, db: Session = Depends(get_db)):
    item = LiteratureItem(**data.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.get("/{item_id}", response_model=LiteratureItemResponse)
def get_literature(item_id: int, db: Session = Depends(get_db)):
    item = db.query(LiteratureItem).filter(LiteratureItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Literature item not found")
    return item


@router.patch("/{item_id}", response_model=LiteratureItemResponse)
def update_literature(item_id: int, data: LiteratureItemUpdate, db: Session = Depends(get_db)):
    item = db.query(LiteratureItem).filter(LiteratureItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Literature item not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{item_id}", status_code=204)
def delete_literature(item_id: int, db: Session = Depends(get_db)):
    item = db.query(LiteratureItem).filter(LiteratureItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Literature item not found")
    db.delete(item)
    db.commit()
