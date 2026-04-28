import { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileText, Plus, Trash2, X, GripVertical, ChevronDown,
  ChevronRight, Lightbulb, Save, Loader2, AlertCircle, FileDown,
} from 'lucide-react';
import {
  manuscripts, ideas as ideasApi,
  type Manuscript, type ManuscriptSection, type Idea,
} from '../api/client';
import { useProject } from '../hooks/useProject';

const DEFAULT_SECTIONS = ['Abstract', 'Introduction', 'Related Work', 'Methodology', 'Experiments', 'Results', 'Discussion', 'Conclusion'];

export default function ManuscriptPage() {
  const { currentProject } = useProject();

  const [manuscriptList, setManuscriptList] = useState<Manuscript[]>([]);
  const [activeManuscript, setActiveManuscript] = useState<Manuscript | null>(null);
  const [projectIdeas, setProjectIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);

  // Editing
  const [editingSection, setEditingSection] = useState<number | null>(null);
  const [sectionContent, setSectionContent] = useState('');
  const [saving, setSaving] = useState(false);

  // Idea sidebar
  const [showIdeas, setShowIdeas] = useState(true);
  const [ideaSearch, setIdeaSearch] = useState('');

  // Drag state
  const [draggedIdeaId, setDraggedIdeaId] = useState<number | null>(null);
  const [dragOverSection, setDragOverSection] = useState<number | null>(null);

  // Section drag reorder
  const [draggedSectionId, setDraggedSectionId] = useState<number | null>(null);
  const [dragOverSectionTarget, setDragOverSectionTarget] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    if (!currentProject) return;
    setLoading(true);
    setError(null);
    try {
      const [mList, iList] = await Promise.all([
        manuscripts.list(currentProject.id),
        ideasApi.list(currentProject.id),
      ]);
      setManuscriptList(mList);
      setProjectIdeas(iList);
      if (activeManuscript) {
        const refreshed = mList.find(m => m.id === activeManuscript.id);
        if (refreshed) setActiveManuscript(refreshed);
        else setActiveManuscript(mList[0] ?? null);
      } else {
        setActiveManuscript(mList[0] ?? null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [currentProject]);

  useEffect(() => {
    setActiveManuscript(null);
    fetchData();
  }, [fetchData]);

  const handleCreate = async () => {
    if (!currentProject || !newTitle.trim()) return;
    setCreating(true);
    try {
      const m = await manuscripts.create({ project_id: currentProject.id, title: newTitle.trim() });
      // Add default sections
      for (let i = 0; i < DEFAULT_SECTIONS.length; i++) {
        await manuscripts.sections.create(m.id, {
          manuscript_id: m.id,
          title: DEFAULT_SECTIONS[i],
          order: i,
        });
      }
      await fetchData();
      const refreshed = await manuscripts.get(m.id);
      setActiveManuscript(refreshed);
      setShowCreate(false);
      setNewTitle('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create manuscript');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteManuscript = async (id: number) => {
    if (!window.confirm('Delete this manuscript and all its sections?')) return;
    try {
      await manuscripts.delete(id);
      if (activeManuscript?.id === id) setActiveManuscript(null);
      await fetchData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete');
    }
  };

  const handleStartEdit = (section: ManuscriptSection) => {
    setEditingSection(section.id);
    setSectionContent(section.content);
  };

  const handleSaveSection = async (sectionId: number) => {
    setSaving(true);
    try {
      await manuscripts.sections.update(sectionId, { content: sectionContent });
      await fetchData();
      setEditingSection(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSection = async () => {
    if (!activeManuscript) return;
    const title = prompt('Section title:');
    if (!title?.trim()) return;
    try {
      await manuscripts.sections.create(activeManuscript.id, {
        manuscript_id: activeManuscript.id,
        title: title.trim(),
        order: activeManuscript.sections.length,
      });
      await fetchData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to add section');
    }
  };

  const handleDeleteSection = async (sectionId: number) => {
    if (!window.confirm('Delete this section?')) return;
    try {
      await manuscripts.sections.delete(sectionId);
      await fetchData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete section');
    }
  };

  // Idea drag into section
  const handleIdeaDrop = async (sectionId: number) => {
    if (draggedIdeaId === null || !activeManuscript) return;
    const section = activeManuscript.sections.find(s => s.id === sectionId);
    if (!section) return;

    const idea = projectIdeas.find(i => i.id === draggedIdeaId);
    if (!idea) return;

    const newIds = section.source_idea_ids.includes(draggedIdeaId)
      ? section.source_idea_ids
      : [...section.source_idea_ids, draggedIdeaId];

    // Append idea content to section
    const separator = section.content.trim() ? '\n\n' : '';
    const ideaBlock = `<!-- Idea: ${idea.title} -->\n${idea.content}`;
    const newContent = section.content + separator + ideaBlock;

    try {
      await manuscripts.sections.update(sectionId, {
        content: newContent,
        source_idea_ids: newIds,
      });
      await fetchData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to add idea');
    } finally {
      setDraggedIdeaId(null);
      setDragOverSection(null);
    }
  };

  // Section reorder via drag
  const handleSectionDrop = async (targetId: number) => {
    if (draggedSectionId === null || !activeManuscript || draggedSectionId === targetId) return;
    const sections = [...activeManuscript.sections];
    const fromIdx = sections.findIndex(s => s.id === draggedSectionId);
    const toIdx = sections.findIndex(s => s.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = sections.splice(fromIdx, 1);
    sections.splice(toIdx, 0, moved);
    const newOrder = sections.map(s => s.id);

    try {
      await manuscripts.sections.reorder(activeManuscript.id, newOrder);
      await fetchData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to reorder');
    } finally {
      setDraggedSectionId(null);
      setDragOverSectionTarget(null);
    }
  };

  const filteredIdeas = projectIdeas.filter(i =>
    !ideaSearch || i.title.toLowerCase().includes(ideaSearch.toLowerCase()) ||
    i.content.toLowerCase().includes(ideaSearch.toLowerCase()) ||
    i.tags.some(t => t.toLowerCase().includes(ideaSearch.toLowerCase()))
  );

  const getIdeaById = (id: number) => projectIdeas.find(i => i.id === id);

  return (
    <div className="p-6 max-w-screen-2xl mx-auto h-[calc(100vh-0px)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-50 rounded-lg">
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Manuscript Editor</h1>
            <p className="text-xs text-gray-500">Draft papers with drag-and-drop from your ideas</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowIdeas(!showIdeas)}
            className={`px-3 py-2 text-sm rounded-lg border transition ${
              showIdeas ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Lightbulb className="w-4 h-4 inline mr-1" />
            Ideas Panel
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Manuscript
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
        </div>
      ) : (
        <div className="flex gap-4 flex-1 min-h-0">
          {/* Manuscript selector sidebar */}
          <div className="w-56 shrink-0 bg-white rounded-xl border border-gray-200 p-3 overflow-y-auto">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2">Manuscripts</h3>
            {manuscriptList.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">No manuscripts yet</p>
            ) : (
              <div className="space-y-1">
                {manuscriptList.map(m => (
                  <div
                    key={m.id}
                    className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-sm transition ${
                      activeManuscript?.id === m.id
                        ? 'bg-purple-50 text-purple-700 font-medium'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                    onClick={() => setActiveManuscript(m)}
                  >
                    <span className="truncate">{m.title}</span>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteManuscript(m.id); }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Main editor area */}
          <div className="flex-1 min-w-0 flex flex-col">
            {!activeManuscript ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 font-medium">Select or create a manuscript</p>
                  <p className="text-gray-400 text-sm mt-1">Your paper sections will appear here</p>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-3">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-lg font-bold text-gray-900">{activeManuscript.title}</h2>
                  <button
                    onClick={handleAddSection}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-purple-600 hover:bg-purple-50 rounded-lg transition"
                  >
                    <Plus className="w-4 h-4" />
                    Add Section
                  </button>
                </div>

                {activeManuscript.sections.map(section => (
                  <div
                    key={section.id}
                    draggable
                    onDragStart={() => setDraggedSectionId(section.id)}
                    onDragEnd={() => { setDraggedSectionId(null); setDragOverSectionTarget(null); }}
                    onDragOver={(e) => {
                      if (draggedSectionId !== null && draggedSectionId !== section.id) {
                        e.preventDefault();
                        setDragOverSectionTarget(section.id);
                      }
                      if (draggedIdeaId !== null) {
                        e.preventDefault();
                        setDragOverSection(section.id);
                      }
                    }}
                    onDragLeave={() => {
                      setDragOverSectionTarget(null);
                      setDragOverSection(null);
                    }}
                    onDrop={() => {
                      if (draggedIdeaId !== null) handleIdeaDrop(section.id);
                      if (draggedSectionId !== null) handleSectionDrop(section.id);
                    }}
                    className={`bg-white rounded-xl border overflow-hidden transition-all ${
                      dragOverSection === section.id
                        ? 'border-amber-400 ring-2 ring-amber-200 shadow-md'
                        : dragOverSectionTarget === section.id
                        ? 'border-purple-400 ring-2 ring-purple-200'
                        : 'border-gray-200 shadow-sm'
                    }`}
                  >
                    {/* Section header */}
                    <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-100">
                      <GripVertical className="w-4 h-4 text-gray-300 cursor-grab shrink-0" />
                      <h3 className="font-semibold text-sm text-gray-800 flex-1">{section.title}</h3>
                      <div className="flex items-center gap-1">
                        {section.source_idea_ids.length > 0 && (
                          <span className="text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full">
                            {section.source_idea_ids.length} idea{section.source_idea_ids.length !== 1 ? 's' : ''}
                          </span>
                        )}
                        {editingSection === section.id ? (
                          <button
                            onClick={() => handleSaveSection(section.id)}
                            disabled={saving}
                            className="flex items-center gap-1 px-2.5 py-1 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50"
                          >
                            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                            Save
                          </button>
                        ) : (
                          <button
                            onClick={() => handleStartEdit(section)}
                            className="px-2.5 py-1 text-xs text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteSection(section.id)}
                          className="p-1 text-gray-400 hover:text-red-500 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Section content */}
                    <div className="px-4 py-3">
                      {editingSection === section.id ? (
                        <textarea
                          autoFocus
                          value={sectionContent}
                          onChange={(e) => setSectionContent(e.target.value)}
                          className="w-full min-h-[200px] px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-purple-500 resize-y"
                          placeholder="Write your section content here... Drag ideas from the panel to include them."
                        />
                      ) : section.content ? (
                        <div
                          className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap cursor-pointer hover:bg-gray-50 rounded-lg p-2 -m-2 transition"
                          onClick={() => handleStartEdit(section)}
                        >
                          {section.content}
                        </div>
                      ) : (
                        <div
                          className="text-sm text-gray-400 italic py-4 text-center border-2 border-dashed border-gray-200 rounded-lg cursor-pointer hover:border-purple-300 hover:text-purple-400 transition"
                          onClick={() => handleStartEdit(section)}
                        >
                          Click to write or drag ideas here
                        </div>
                      )}

                      {/* Linked ideas */}
                      {section.source_idea_ids.length > 0 && editingSection !== section.id && (
                        <div className="mt-3 pt-3 border-t border-gray-100">
                          <p className="text-xs text-gray-400 font-medium mb-2">Linked Ideas:</p>
                          <div className="flex flex-wrap gap-1.5">
                            {section.source_idea_ids.map(id => {
                              const idea = getIdeaById(id);
                              return idea ? (
                                <span key={id} className="text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-100">
                                  {idea.title}
                                </span>
                              ) : null;
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {activeManuscript.sections.length === 0 && (
                  <div className="text-center py-12 text-gray-400">
                    <p>No sections yet. Click "Add Section" to start structuring your paper.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Ideas panel (right sidebar) */}
          {showIdeas && (
            <div className="w-72 shrink-0 bg-white rounded-xl border border-gray-200 flex flex-col overflow-hidden">
              <div className="p-3 border-b border-gray-100">
                <div className="flex items-center gap-2 mb-2">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-semibold text-gray-800">Ideas</h3>
                  <span className="text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full ml-auto">{projectIdeas.length}</span>
                </div>
                <input
                  value={ideaSearch}
                  onChange={e => setIdeaSearch(e.target.value)}
                  placeholder="Search ideas..."
                  className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                {filteredIdeas.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">No ideas found</p>
                ) : (
                  filteredIdeas.map(idea => (
                    <div
                      key={idea.id}
                      draggable
                      onDragStart={() => setDraggedIdeaId(idea.id)}
                      onDragEnd={() => { setDraggedIdeaId(null); setDragOverSection(null); }}
                      className={`p-2.5 rounded-lg border cursor-grab active:cursor-grabbing transition select-none ${
                        draggedIdeaId === idea.id
                          ? 'border-amber-400 bg-amber-50 shadow-md'
                          : 'border-gray-100 bg-gray-50 hover:border-amber-200 hover:bg-amber-50/50'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <GripVertical className="w-3.5 h-3.5 text-gray-300 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-gray-800 truncate">{idea.title}</p>
                          {idea.content && (
                            <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{idea.content}</p>
                          )}
                          {idea.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {idea.tags.slice(0, 3).map(t => (
                                <span key={t} className="text-[10px] bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded">{t}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="p-2 border-t border-gray-100 text-center">
                <p className="text-[10px] text-gray-400">Drag ideas into manuscript sections</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">New Manuscript</h3>
            <input
              autoFocus
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              placeholder="e.g. Attention Is All You Need"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 mb-2"
            />
            <p className="text-xs text-gray-400 mb-4">
              Default sections ({DEFAULT_SECTIONS.join(', ')}) will be created automatically.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setShowCreate(false); setNewTitle(''); }}
                className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={creating || !newTitle.trim()}
                className="px-4 py-2 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition flex items-center gap-2"
              >
                {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
