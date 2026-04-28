import { useState, useEffect } from 'react';
import { Plus, Lightbulb, Trash2, X, Tag, Calendar, Loader2, FileQuestion } from 'lucide-react';
import { ideas as ideasApi, type Idea } from '../api/client';
import { useProject } from '../hooks/useProject';

const CATEGORIES = ['All', 'Hypothesis', 'Observation', 'Method', 'General'] as const;
type CategoryFilter = (typeof CATEGORIES)[number];

const CATEGORY_COLORS: Record<string, string> = {
  Hypothesis: 'bg-purple-100 text-purple-700',
  Observation: 'bg-teal-100 text-teal-700',
  Method: 'bg-orange-100 text-orange-700',
  General: 'bg-gray-100 text-gray-600',
};

const TAG_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-green-100 text-green-700',
  'bg-yellow-100 text-yellow-700',
  'bg-pink-100 text-pink-700',
  'bg-indigo-100 text-indigo-700',
];

function tagColor(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length];
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ---------------------------------------------------------------------------
// Modal shared primitives
// ---------------------------------------------------------------------------

interface ModalProps {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  submitting: boolean;
  children: React.ReactNode;
}

function Modal({ title, onClose, onSubmit, submitLabel, submitting, children }: ModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-4 flex-1 space-y-4">
          {children}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition"
          >
            Cancel
          </button>
          <button
            onClick={onSubmit}
            disabled={submitting}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Form fields shared between create and edit modals
// ---------------------------------------------------------------------------

interface IdeaFormState {
  title: string;
  content: string;
  category: string;
  tagsRaw: string;
}

interface IdeaFormFieldsProps {
  form: IdeaFormState;
  onChange: (next: Partial<IdeaFormState>) => void;
}

function IdeaFormFields({ form, onChange }: IdeaFormFieldsProps) {
  return (
    <>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Title <span className="text-red-500">*</span></label>
        <input
          autoFocus
          value={form.title}
          onChange={e => onChange({ title: e.target.value })}
          placeholder="A concise, memorable title"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
        <textarea
          value={form.content}
          onChange={e => onChange({ content: e.target.value })}
          placeholder="Describe your idea, hypothesis, observation or method..."
          rows={6}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
        <select
          value={form.category}
          onChange={e => onChange({ category: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
        >
          <option value="">Select a category</option>
          {CATEGORIES.filter(c => c !== 'All').map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Tags</label>
        <div className="relative">
          <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={form.tagsRaw}
            onChange={e => onChange({ tagsRaw: e.target.value })}
            placeholder="e.g. attention, transformer, ablation"
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <p className="text-xs text-gray-400 mt-1">Separate tags with commas</p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Idea card
// ---------------------------------------------------------------------------

interface IdeaCardProps {
  idea: Idea;
  onEdit: (idea: Idea) => void;
  onDelete: (idea: Idea) => void;
}

function IdeaCard({ idea, onEdit, onDelete }: IdeaCardProps) {
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(idea);
  };

  return (
    <div
      onClick={() => onEdit(idea)}
      className="bg-white border border-gray-200 rounded-xl p-5 cursor-pointer hover:shadow-md hover:border-blue-200 transition group flex flex-col gap-3"
    >
      {/* Top row: category badge + delete */}
      <div className="flex items-start justify-between gap-2">
        {idea.category ? (
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${CATEGORY_COLORS[idea.category] ?? 'bg-gray-100 text-gray-600'}`}>
            {idea.category}
          </span>
        ) : (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-400">Uncategorized</span>
        )}
        <button
          onClick={handleDelete}
          className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition"
          title="Delete idea"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Title */}
      <h3 className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2">
        {idea.title}
      </h3>

      {/* Content preview */}
      {idea.content && (
        <p className="text-xs text-gray-500 line-clamp-3 leading-relaxed">
          {idea.content}
        </p>
      )}

      {/* Tags */}
      {idea.tags && idea.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {idea.tags.map(tag => (
            <span key={tag} className={`text-xs px-2 py-0.5 rounded-full font-medium ${tagColor(tag)}`}>
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Date */}
      <div className="flex items-center gap-1 text-xs text-gray-400 mt-auto pt-1 border-t border-gray-50">
        <Calendar className="w-3 h-3" />
        {formatDate(idea.created_at)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function IdeasPage() {
  const { currentProject } = useProject();

  const [ideasList, setIdeasList] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<IdeaFormState>({ title: '', content: '', category: '', tagsRaw: '' });
  const [creating, setCreating] = useState(false);

  // Edit modal state
  const [editIdea, setEditIdea] = useState<Idea | null>(null);
  const [editForm, setEditForm] = useState<IdeaFormState>({ title: '', content: '', category: '', tagsRaw: '' });
  const [saving, setSaving] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<Idea | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ---------------------------------------------------------------------------
  // Data fetching
  // ---------------------------------------------------------------------------

  const fetchIdeas = async () => {
    if (!currentProject) return;
    setLoading(true);
    setError(null);
    try {
      const data = await ideasApi.list(currentProject.id);
      setIdeasList(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ideas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setIdeasList([]);
    setActiveCategory('All');
    fetchIdeas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProject?.id]);

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  const parseTags = (raw: string): string[] =>
    raw.split(',').map(t => t.trim()).filter(Boolean);

  const openCreate = () => {
    setCreateForm({ title: '', content: '', category: '', tagsRaw: '' });
    setShowCreate(true);
  };

  const openEdit = (idea: Idea) => {
    setEditIdea(idea);
    setEditForm({
      title: idea.title,
      content: idea.content ?? '',
      category: idea.category ?? '',
      tagsRaw: (idea.tags ?? []).join(', '),
    });
  };

  const closeCreate = () => { setShowCreate(false); };
  const closeEdit = () => { setEditIdea(null); };

  // ---------------------------------------------------------------------------
  // CRUD handlers
  // ---------------------------------------------------------------------------

  const handleCreate = async () => {
    if (!currentProject || !createForm.title.trim()) return;
    setCreating(true);
    try {
      const created = await ideasApi.create({
        project_id: currentProject.id,
        title: createForm.title.trim(),
        content: createForm.content.trim() || undefined,
        category: createForm.category || undefined,
        tags: parseTags(createForm.tagsRaw),
      });
      setIdeasList(prev => [created, ...prev]);
      closeCreate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create idea');
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async () => {
    if (!editIdea || !editForm.title.trim()) return;
    setSaving(true);
    try {
      const updated = await ideasApi.update(editIdea.id, {
        title: editForm.title.trim(),
        content: editForm.content.trim(),
        category: editForm.category,
        tags: parseTags(editForm.tagsRaw),
      });
      setIdeasList(prev => prev.map(i => (i.id === updated.id ? updated : i)));
      closeEdit();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save idea');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await ideasApi.delete(deleteTarget.id);
      setIdeasList(prev => prev.filter(i => i.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete idea');
    } finally {
      setDeleting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Derived data
  // ---------------------------------------------------------------------------

  const filtered = activeCategory === 'All'
    ? ideasList
    : ideasList.filter(i => i.category === activeCategory);

  const categoryCounts = CATEGORIES.reduce<Record<string, number>>((acc, cat) => {
    acc[cat] = cat === 'All' ? ideasList.length : ideasList.filter(i => i.category === cat).length;
    return acc;
  }, {});

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="p-6 min-h-full">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 rounded-lg">
            <Lightbulb className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Ideas</h1>
            <p className="text-xs text-gray-500">Capture hypotheses, observations and methods</p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Idea
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-4 text-red-400 hover:text-red-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Category filter tabs */}
      <div className="flex items-center gap-1 mb-6 border-b border-gray-200">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`relative px-4 py-2 text-sm font-medium transition rounded-t-lg ${
              activeCategory === cat
                ? 'text-blue-600 border-b-2 border-blue-600 -mb-px bg-white'
                : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
            }`}
          >
            {cat}
            {categoryCounts[cat] > 0 && (
              <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${
                activeCategory === cat
                  ? 'bg-blue-100 text-blue-600'
                  : 'bg-gray-100 text-gray-500'
              }`}>
                {categoryCounts[cat]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content area */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="p-4 bg-gray-100 rounded-full mb-4">
            <FileQuestion className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-base font-semibold text-gray-600 mb-1">
            {activeCategory === 'All' ? 'No ideas yet' : `No ${activeCategory} ideas`}
          </h3>
          <p className="text-sm text-gray-400 mb-4">
            {activeCategory === 'All'
              ? 'Click "New Idea" to capture your first thought.'
              : `Switch to "All" or add a new ${activeCategory} idea.`}
          </p>
          {activeCategory === 'All' && (
            <button
              onClick={openCreate}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition"
            >
              <Plus className="w-4 h-4" />
              New Idea
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(idea => (
            <IdeaCard
              key={idea.id}
              idea={idea}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <Modal
          title="New Idea"
          onClose={closeCreate}
          onSubmit={handleCreate}
          submitLabel="Create Idea"
          submitting={creating}
        >
          <IdeaFormFields
            form={createForm}
            onChange={partial => setCreateForm(prev => ({ ...prev, ...partial }))}
          />
        </Modal>
      )}

      {/* Edit modal */}
      {editIdea && (
        <Modal
          title="Edit Idea"
          onClose={closeEdit}
          onSubmit={handleSave}
          submitLabel="Save Changes"
          submitting={saving}
        >
          <IdeaFormFields
            form={editForm}
            onChange={partial => setEditForm(prev => ({ ...prev, ...partial }))}
          />
        </Modal>
      )}

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={e => { if (e.target === e.currentTarget) setDeleteTarget(null); }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-red-50 rounded-lg">
                <Trash2 className="w-5 h-5 text-red-500" />
              </div>
              <h2 className="text-base font-semibold text-gray-900">Delete Idea</h2>
            </div>
            <p className="text-sm text-gray-600 mb-5">
              Are you sure you want to delete <span className="font-medium text-gray-900">"{deleteTarget.title}"</span>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-60 transition flex items-center gap-2"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
