const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// Projects
export interface Project {
  id: number;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export const projects = {
  list: () => request<Project[]>('/projects'),
  get: (id: number) => request<Project>(`/projects/${id}`),
  create: (data: { name: string; description?: string }) =>
    request<Project>('/projects', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Project>) =>
    request<Project>(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/projects/${id}`, { method: 'DELETE' }),
};

// Ideas
export interface Idea {
  id: number;
  project_id: number;
  title: string;
  content: string;
  tags: string[];
  category: string;
  created_at: string;
  updated_at: string;
}

export const ideas = {
  list: (projectId: number) => request<Idea[]>(`/ideas?project_id=${projectId}`),
  get: (id: number) => request<Idea>(`/ideas/${id}`),
  create: (data: { project_id: number; title: string; content?: string; tags?: string[]; category?: string }) =>
    request<Idea>('/ideas', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Idea>) =>
    request<Idea>(`/ideas/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/ideas/${id}`, { method: 'DELETE' }),
};

// Experiments
export interface Experiment {
  id: number;
  project_id: number;
  name: string;
  description: string;
  dataset: string;
  objective: string;
  baselines: string[];
  target_metrics: string[];
  hyperparameters: Record<string, unknown>;
  config: Record<string, unknown>;
  environment: Record<string, unknown>;
  status: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ExperimentResult {
  id: number;
  experiment_id: number;
  metric_name: string;
  metric_value: number;
  step: number | null;
  extra_data: Record<string, unknown>;
  created_at: string;
}

export const experiments = {
  list: (projectId: number) => request<Experiment[]>(`/experiments?project_id=${projectId}`),
  get: (id: number) => request<Experiment>(`/experiments/${id}`),
  create: (data: Partial<Experiment> & { project_id: number; name: string }) =>
    request<Experiment>('/experiments', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Experiment>) =>
    request<Experiment>(`/experiments/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/experiments/${id}`, { method: 'DELETE' }),
  results: {
    list: (experimentId: number) => request<ExperimentResult[]>(`/experiments/${experimentId}/results`),
    create: (experimentId: number, data: { experiment_id: number; metric_name: string; metric_value: number; step?: number }) =>
      request<ExperimentResult>(`/experiments/${experimentId}/results`, { method: 'POST', body: JSON.stringify(data) }),
    bulkCreate: (experimentId: number, data: { experiment_id: number; metric_name: string; metric_value: number; step?: number }[]) =>
      request<ExperimentResult[]>(`/experiments/${experimentId}/results/bulk`, { method: 'POST', body: JSON.stringify(data) }),
    importCsv: async (experimentId: number, file: File): Promise<ExperimentResult[]> => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE}/experiments/${experimentId}/results/import-csv`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || res.statusText);
      }
      return res.json();
    },
    importJson: async (experimentId: number, file: File): Promise<ExperimentResult[]> => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE}/experiments/${experimentId}/results/import-json`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || res.statusText);
      }
      return res.json();
    },
  },
};

// Milestones
export interface Milestone {
  id: number;
  project_id: number;
  title: string;
  description: string;
  phase: string;
  start_date: string | null;
  end_date: string | null;
  status: string;
  order: number;
  created_at: string;
  updated_at: string;
}

export const milestones = {
  list: (projectId: number) => request<Milestone[]>(`/milestones?project_id=${projectId}`),
  get: (id: number) => request<Milestone>(`/milestones/${id}`),
  create: (data: Partial<Milestone> & { project_id: number; title: string }) =>
    request<Milestone>('/milestones', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Milestone>) =>
    request<Milestone>(`/milestones/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/milestones/${id}`, { method: 'DELETE' }),
};

// Literature
export interface LiteratureItem {
  id: number;
  project_id: number;
  title: string;
  authors: string;
  year: number | null;
  venue: string;
  abstract: string;
  notes: string;
  tags: string[];
  status: string;
  bibtex: string;
  url: string;
  key_takeaways: string;
  created_at: string;
  updated_at: string;
}

export const literature = {
  list: (projectId: number, status?: string) =>
    request<LiteratureItem[]>(`/literature?project_id=${projectId}${status ? `&status=${status}` : ''}`),
  get: (id: number) => request<LiteratureItem>(`/literature/${id}`),
  create: (data: Partial<LiteratureItem> & { project_id: number; title: string }) =>
    request<LiteratureItem>('/literature', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<LiteratureItem>) =>
    request<LiteratureItem>(`/literature/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/literature/${id}`, { method: 'DELETE' }),
};

// Manuscripts
export interface ManuscriptSection {
  id: number;
  manuscript_id: number;
  title: string;
  content: string;
  order: number;
  source_idea_ids: number[];
  created_at: string;
  updated_at: string;
}

export interface Manuscript {
  id: number;
  project_id: number;
  title: string;
  sections: ManuscriptSection[];
  created_at: string;
  updated_at: string;
}

export const manuscripts = {
  list: (projectId: number) => request<Manuscript[]>(`/manuscripts?project_id=${projectId}`),
  get: (id: number) => request<Manuscript>(`/manuscripts/${id}`),
  create: (data: { project_id: number; title: string }) =>
    request<Manuscript>('/manuscripts', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: { title?: string }) =>
    request<Manuscript>(`/manuscripts/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/manuscripts/${id}`, { method: 'DELETE' }),
  sections: {
    create: (manuscriptId: number, data: { manuscript_id: number; title: string; content?: string; order?: number; source_idea_ids?: number[] }) =>
      request<ManuscriptSection>(`/manuscripts/${manuscriptId}/sections`, { method: 'POST', body: JSON.stringify(data) }),
    update: (sectionId: number, data: { title?: string; content?: string; order?: number; source_idea_ids?: number[] }) =>
      request<ManuscriptSection>(`/manuscripts/sections/${sectionId}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (sectionId: number) => request<void>(`/manuscripts/sections/${sectionId}`, { method: 'DELETE' }),
    reorder: (manuscriptId: number, sectionIds: number[]) =>
      request<ManuscriptSection[]>(`/manuscripts/${manuscriptId}/sections/reorder`, { method: 'POST', body: JSON.stringify(sectionIds) }),
  },
};
