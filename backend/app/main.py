from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import Base, engine
from app.routers import projects, ideas, experiments, milestones, literature, manuscripts

# Create all tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="PaperPanel", version="0.1.0", description="Scientific Research Management Panel")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router)
app.include_router(ideas.router)
app.include_router(experiments.router)
app.include_router(milestones.router)
app.include_router(literature.router)
app.include_router(manuscripts.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
