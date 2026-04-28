import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { projects, type Project } from '../api/client';

interface ProjectContextType {
  allProjects: Project[];
  currentProject: Project | null;
  setCurrentProject: (project: Project | null) => void;
  refreshProjects: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextType>({
  allProjects: [],
  currentProject: null,
  setCurrentProject: () => {},
  refreshProjects: async () => {},
});

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);

  const refreshProjects = async () => {
    const list = await projects.list();
    setAllProjects(list);
    if (!currentProject && list.length > 0) {
      setCurrentProject(list[0]);
    }
    if (currentProject && !list.find(p => p.id === currentProject.id)) {
      setCurrentProject(list.length > 0 ? list[0] : null);
    }
  };

  useEffect(() => {
    refreshProjects();
  }, []);

  return (
    <ProjectContext.Provider value={{ allProjects, currentProject, setCurrentProject, refreshProjects }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  return useContext(ProjectContext);
}
