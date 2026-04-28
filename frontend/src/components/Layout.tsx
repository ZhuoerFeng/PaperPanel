import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useProject } from '../hooks/useProject';
import { projects as projectsApi } from '../api/client';
import { Brain, FlaskConical, GanttChart, BookOpen, Plus, ChevronDown, LayoutDashboard, FileText } from 'lucide-react';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/ideas', label: 'Brain', icon: Brain },
  { to: '/manuscript', label: 'Manuscript', icon: FileText },
  { to: '/experiments', label: 'Experiments', icon: FlaskConical },
  { to: '/timeline', label: 'Timeline', icon: GanttChart },
  { to: '/literature', label: 'Literature', icon: BookOpen },
];

export default function Layout() {
  const { allProjects, currentProject, setCurrentProject, refreshProjects } = useProject();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  const [newName, setNewName] = useState('');

  const handleCreateProject = async () => {
    if (!newName.trim()) return;
    const p = await projectsApi.create({ name: newName.trim() });
    await refreshProjects();
    setCurrentProject(p);
    setNewName('');
    setShowNewProject(false);
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <h1 className="text-lg font-bold text-gray-900">PaperPanel</h1>
          <p className="text-xs text-gray-500">Research Management</p>
        </div>

        {/* Project Selector */}
        <div className="p-3 border-b border-gray-200">
          <div className="relative">
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              className="w-full flex items-center justify-between px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition"
            >
              <span className="truncate font-medium">
                {currentProject?.name || 'Select Project'}
              </span>
              <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
            </button>
            {showDropdown && (
              <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                {allProjects.map(p => (
                  <button
                    key={p.id}
                    onClick={() => { setCurrentProject(p); setShowDropdown(false); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-blue-50 ${p.id === currentProject?.id ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700'}`}
                  >
                    {p.name}
                  </button>
                ))}
                <button
                  onClick={() => { setShowNewProject(true); setShowDropdown(false); }}
                  className="w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 border-t border-gray-100 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> New Project
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {currentProject ? (
          <Outlet />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <h2 className="text-xl font-semibold text-gray-700 mb-2">Welcome to PaperPanel</h2>
              <p className="text-gray-500 mb-4">Create a project to get started.</p>
              <button
                onClick={() => setShowNewProject(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                <Plus className="w-4 h-4 inline mr-1" /> Create Project
              </button>
            </div>
          </div>
        )}
      </main>

      {/* New Project Modal */}
      {showNewProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl p-6 w-96">
            <h3 className="text-lg font-semibold mb-4">New Project</h3>
            <input
              autoFocus
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreateProject()}
              placeholder="Project name"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setShowNewProject(false); setNewName(''); }}
                className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateProject}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
