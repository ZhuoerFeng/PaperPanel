# PaperPanel

A unified web GUI for managing the end-to-end scientific research lifecycle. Centralizes idea formulation, manuscript drafting, experiment tracking, literature management, and project timeline management.

## Prerequisites

- **Python 3.10+**
- **Node.js 18+** and npm

## Project Structure

```
paperpanel/
├── backend/          # FastAPI + SQLite
│   ├── app/          # Application code (models, routers, schemas)
│   ├── alembic/      # Database migrations
│   ├── data/         # SQLite database (auto-created)
│   └── requirements.txt
└── frontend/         # React + Vite + Tailwind
    ├── src/
    └── package.json
```

## Getting Started

### 1. Backend

```bash
cd backend

# Create and activate a virtual environment
python -m venv .venv
source .venv/bin/activate   # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run database migrations
python -m alembic upgrade head

# Start the API server (default port 8008)
uvicorn app.main:app --reload --port 8008
```

The backend will be available at `http://localhost:8008`. API docs are at `http://localhost:8008/docs`.

### 2. Frontend

In a separate terminal:

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server (port 5173)
npm run dev
```

Open `http://localhost:5173` in your browser. The Vite dev server proxies all `/api/*` requests to the backend.

## Configuration

The frontend reads the backend port from `frontend/.env`:

```env
VITE_API_PORT=8008
```

Change this value if your backend runs on a different port, then restart `npm run dev`.

## Core Modules

| Module | Route | Description |
|---|---|---|
| Dashboard | `/dashboard` | Overview with stats, recent ideas, active experiments, upcoming milestones |
| Brain (Ideas) | `/ideas` | Idea scratchpad with category filtering and tagging |
| Manuscript | `/manuscript` | Drag-and-drop paper editor with idea integration |
| Experiments | `/experiments` | Experiment logging wizard, CSV/JSON result import, visualization charts |
| Timeline | `/timeline` | Gantt chart, milestones, deadline reverse-engineering |
| Literature | `/literature` | Kanban board (To Read / Reading / Summarized) with BibTeX support |

## Database Migrations

After modifying SQLAlchemy models, generate and apply a new migration:

```bash
cd backend
python -m alembic revision --autogenerate -m "description of change"
python -m alembic upgrade head
```

## Build for Production

```bash
cd frontend
npm run build    # Outputs to frontend/dist/
```

Serve the `dist/` folder with any static file server and point it at the backend API.
