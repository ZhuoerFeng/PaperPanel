from sqlalchemy import Column, Integer, String, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.database import Base


class Manuscript(Base):
    __tablename__ = "manuscripts"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    title = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    project = relationship("Project", back_populates="manuscripts")
    sections = relationship("ManuscriptSection", back_populates="manuscript", cascade="all, delete-orphan",
                            order_by="ManuscriptSection.order")


class ManuscriptSection(Base):
    __tablename__ = "manuscript_sections"

    id = Column(Integer, primary_key=True, index=True)
    manuscript_id = Column(Integer, ForeignKey("manuscripts.id"), nullable=False)
    title = Column(String(255), nullable=False)  # e.g. "Introduction", "Methodology"
    content = Column(Text, default="")
    order = Column(Integer, default=0)
    source_idea_ids = Column(JSON, default=list)  # IDs of ideas dragged into this section
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    manuscript = relationship("Manuscript", back_populates="sections")
