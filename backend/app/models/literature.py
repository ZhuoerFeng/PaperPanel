from sqlalchemy import Column, Integer, String, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.database import Base


class LiteratureItem(Base):
    __tablename__ = "literature_items"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    title = Column(String(500), nullable=False)
    authors = Column(Text, default="")
    year = Column(Integer, nullable=True)
    venue = Column(String(255), default="")  # journal/conference
    abstract = Column(Text, default="")
    notes = Column(Text, default="")
    tags = Column(JSON, default=list)
    status = Column(String(50), default="to_read")  # to_read, reading, summarized
    bibtex = Column(Text, default="")
    url = Column(String(500), default="")
    key_takeaways = Column(Text, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    project = relationship("Project", back_populates="literature_items")
