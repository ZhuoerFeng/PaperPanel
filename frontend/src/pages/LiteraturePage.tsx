import { useState, useEffect, useCallback } from 'react';
import {
  Plus, X, ExternalLink, ChevronRight, ChevronLeft,
  Trash2, BookOpen, Loader2, AlertCircle,
} from 'lucide-react';
import { literature, type LiteratureItem } from '../api/client';
import { useProject } from '../hooks/useProject';

// ─── Types ────────────────────────────────────────────────────────────────────

type Status = 'to_read' | 'reading' | 'summarized';

interface ColumnDef {
  status: Status;
  label: string;
  textColor: string;
  headerBg: string;
  headerBorder: string;
  badgeBg: string;
  cardBorder: string;
  actionColor: string;
}

const COLUMNS: ColumnDef[] = [
  {
    status: 'to_read',
    label: 'To Read',
    textColor: 'text-amber-700',
    headerBg: 'bg-amber-50',
    headerBorder: 'border-amber-200',
    badgeBg: 'bg-amber-100 text-amber-700',
    cardBorder: 'border-l-amber-400',
    actionColor: 'text-amber-600 hover:bg-amber-50',
  },
  {
    status: 'reading',
    label: 'Reading',
    textColor: 'text-blue-700',
    headerBg: 'bg-blue-50',
    headerBorder: 'border-blue-200',
    badgeBg: 'bg-blue-100 text-blue-700',
    cardBorder: 'border-l-blue-400',
    actionColor: 'text-blue-600 hover:bg-blue-50',
  },
  {
    status: 'summarized',
    label: 'Summarized',
    textColor: 'text-green-700',
    headerBg: 'bg-green-50',
    headerBorder: 'border-green-200',
    badgeBg: 'bg-green-100 text-green-700',
    cardBorder: 'border-l-green-400',
    actionColor: 'text-green-600 hover:bg-green-50',
  },
];

const STATUS_ORDER: Status[] = ['to_read', 'reading', 'summarized'];

const NEXT_LABEL: Partial<Record<Status, string>> = {
  to_read: 'Start Reading',
  reading: 'Mark Summarized',
};

const PREV_LABEL: Partial<Record<Status, string>> = {
  reading: 'Back to Queue',
  summarized: 'Back to Reading',
};

// ─── Edit form state ──────────────────────────────────────────────────────────

interface EditForm {
  title: string;
  authors: string;
  year: string;
  venue: string;
  abstract: string;
  notes: string;
  key_takeaways: string;
  bibtex: string;
  url: string;
  tagsStr: string;
  status: string;
}

function itemToEditForm(item: LiteratureItem): EditForm {
  return {
    title: item.title ?? '',
    authors: item.authors ?? '',
    year: item.year != null ? String(item.year) : '',
    venue: item.venue ?? '',
    abstract: item.abstract ?? '',
    notes: item.notes ?? '',
    key_takeaways: item.key_takeaways ?? '',
    bibtex: item.bibtex ?? '',
    url: item.url ?? '',
    tagsStr: (item.tags ?? []).join(', '),
    status: item.status ?? 'to_read',
  };
}

// ─── Add form state ───────────────────────────────────────────────────────────

interface AddForm {
  title: string;
  authors: string;
  year: string;
  venue: string;
  abstract: string;
  url: string;
  tags: string;
  bibtex: string;
}

const EMPTY_ADD_FORM: AddForm = {
  title: '',
  authors: '',
  year: '',
  venue: '',
  abstract: '',
  url: '',
  tags: '',
  bibtex: '',
};

// ─── Shared input/textarea styles ─────────────────────────────────────────────

const inputCls =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition';
const textareaCls =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none transition';
const labelCls = 'block text-xs font-medium text-gray-500 mb-1 uppercase tracking-wide';

// ─── Main page ────────────────────────────────────────────────────────────────

export default function LiteraturePage() {
  const { currentProject } = useProject();
  const [items, setItems] = useState<LiteratureItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Detail / edit modal
  const [selectedItem, setSelectedItem] = useState<LiteratureItem | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  // Add modal
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState<AddForm>(EMPTY_ADD_FORM);
  const [addSaving, setAddSaving] = useState(false);

  // ── Fetch ─────────────────────────────────────────────────────────────────

  const fetchItems = useCallback(async () => {
    if (!currentProject) return;
    setLoading(true);
    setError(null);
    try {
      const data = await literature.list(currentProject.id);
      setItems(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [currentProject]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // ── Detail modal helpers ──────────────────────────────────────────────────

  const openDetail = (item: LiteratureItem) => {
    setSelectedItem(item);
    setEditForm(itemToEditForm(item));
    setDeleteConfirm(false);
  };

  const closeDetail = () => {
    setSelectedItem(null);
    setEditForm(null);
    setDeleteConfirm(false);
  };

  const handleSave = async () => {
    if (!selectedItem || !editForm) return;
    setSaving(true);
    try {
      const tags = editForm.tagsStr
        .split(',')
        .map(t => t.trim())
        .filter(Boolean);
      const updated = await literature.update(selectedItem.id, {
        title: editForm.title,
        authors: editForm.authors,
        year: editForm.year !== '' ? Number(editForm.year) : null,
        venue: editForm.venue,
        abstract: editForm.abstract,
        notes: editForm.notes,
        key_takeaways: editForm.key_takeaways,
        bibtex: editForm.bibtex,
        url: editForm.url,
        tags,
        status: editForm.status,
      });
      setItems(prev => prev.map(it => (it.id === updated.id ? updated : it)));
      closeDetail();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    try {
      await literature.delete(selectedItem.id);
      setItems(prev => prev.filter(it => it.id !== selectedItem.id));
      closeDetail();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  // ── Status move helpers ───────────────────────────────────────────────────

  const handleMoveStatus = async (item: LiteratureItem, direction: 'next' | 'prev') => {
    const idx = STATUS_ORDER.indexOf(item.status as Status);
    const newIdx = direction === 'next' ? idx + 1 : idx - 1;
    if (newIdx < 0 || newIdx >= STATUS_ORDER.length) return;
    const newStatus = STATUS_ORDER[newIdx];
    try {
      const updated = await literature.update(item.id, { status: newStatus });
      setItems(prev => prev.map(it => (it.id === updated.id ? updated : it)));
    } catch (e) {
      alert((e as Error).message);
    }
  };

  // ── Add modal helpers ─────────────────────────────────────────────────────

  const closeAdd = () => {
    setShowAdd(false);
    setAddForm(EMPTY_ADD_FORM);
  };

  const handleAdd = async () => {
    if (!currentProject || !addForm.title.trim()) return;
    setAddSaving(true);
    try {
      const tags = addForm.tags
        .split(',')
        .map(t => t.trim())
        .filter(Boolean);
      const created = await literature.create({
        project_id: currentProject.id,
        title: addForm.title.trim(),
        authors: addForm.authors,
        year: addForm.year !== '' ? Number(addForm.year) : null,
        venue: addForm.venue,
        abstract: addForm.abstract,
        url: addForm.url,
        tags,
        bibtex: addForm.bibtex,
        status: 'to_read',
      });
      setItems(prev => [...prev, created]);
      closeAdd();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setAddSaving(false);
    }
  };

  // ── Derived data ──────────────────────────────────────────────────────────

  const byStatus = (status: Status) =>
    items.filter(it => (it.status ?? 'to_read') === status);

  if (!currentProject) return null;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full">
      {/* ── Page header ── */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white shrink-0">
        <div className="flex items-center gap-3">
          <BookOpen className="w-5 h-5 text-gray-400" />
          <h1 className="text-xl font-semibold text-gray-900">Literature</h1>
          <span className="text-sm text-gray-400 font-normal">
            {items.length} {items.length === 1 ? 'paper' : 'papers'}
          </span>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 transition"
        >
          <Plus className="w-4 h-4" />
          Add Paper
        </button>
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="mx-6 mt-4 flex items-center gap-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-3 shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ── Loading spinner ── */}
      {loading && (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-7 h-7 text-blue-500 animate-spin" />
        </div>
      )}

      {/* ── Kanban board ── */}
      {!loading && (
        <div className="flex-1 min-h-0 overflow-x-auto">
          <div className="flex gap-5 p-6 h-full min-w-max">
            {COLUMNS.map(col => {
              const colItems = byStatus(col.status);
              const colIdx = STATUS_ORDER.indexOf(col.status);
              return (
                <div key={col.status} className="flex flex-col w-80 shrink-0 h-full">
                  {/* Column header */}
                  <div
                    className={`flex items-center justify-between px-4 py-3 rounded-t-xl border ${col.headerBg} ${col.headerBorder} shrink-0`}
                  >
                    <span className={`text-sm font-semibold ${col.textColor}`}>
                      {col.label}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.badgeBg}`}
                    >
                      {colItems.length}
                    </span>
                  </div>

                  {/* Cards list */}
                  <div className="flex-1 min-h-0 overflow-y-auto pt-3 space-y-3 pb-3">
                    {colItems.length === 0 && (
                      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center border-2 border-dashed border-gray-200 rounded-xl text-gray-400">
                        <BookOpen className="w-6 h-6 opacity-40" />
                        <p className="text-sm">No papers here</p>
                      </div>
                    )}
                    {colItems.map(item => (
                      <LiteratureCard
                        key={item.id}
                        item={item}
                        col={col}
                        onOpen={() => openDetail(item)}
                        onMoveNext={
                          colIdx < STATUS_ORDER.length - 1
                            ? () => handleMoveStatus(item, 'next')
                            : undefined
                        }
                        onMovePrev={
                          colIdx > 0
                            ? () => handleMoveStatus(item, 'prev')
                            : undefined
                        }
                        nextLabel={NEXT_LABEL[col.status]}
                        prevLabel={PREV_LABEL[col.status]}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          Detail / Edit Modal
      ════════════════════════════════════════════════════════════════════ */}
      {selectedItem && editForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={e => { if (e.target === e.currentTarget) closeDetail(); }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            {/* Modal header */}
            <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100 shrink-0">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Edit Paper</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Added {new Date(selectedItem.created_at).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={closeDetail}
                className="text-gray-400 hover:text-gray-600 transition p-1 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
              {/* Title */}
              <div>
                <label className={labelCls}>Title *</label>
                <input
                  value={editForm.title}
                  onChange={e => setEditForm(f => f && { ...f, title: e.target.value })}
                  className={inputCls}
                  placeholder="Attention Is All You Need"
                />
              </div>

              {/* Authors + Year */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className={labelCls}>Authors</label>
                  <input
                    value={editForm.authors}
                    onChange={e => setEditForm(f => f && { ...f, authors: e.target.value })}
                    className={inputCls}
                    placeholder="Vaswani et al."
                  />
                </div>
                <div className="w-24">
                  <label className={labelCls}>Year</label>
                  <input
                    type="number"
                    value={editForm.year}
                    onChange={e => setEditForm(f => f && { ...f, year: e.target.value })}
                    className={inputCls}
                    placeholder="2024"
                    min="1900"
                    max="2100"
                  />
                </div>
              </div>

              {/* Venue + Status */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className={labelCls}>Venue</label>
                  <input
                    value={editForm.venue}
                    onChange={e => setEditForm(f => f && { ...f, venue: e.target.value })}
                    className={inputCls}
                    placeholder="NeurIPS 2024"
                  />
                </div>
                <div className="w-36">
                  <label className={labelCls}>Status</label>
                  <select
                    value={editForm.status}
                    onChange={e => setEditForm(f => f && { ...f, status: e.target.value })}
                    className={`${inputCls} bg-white cursor-pointer`}
                  >
                    <option value="to_read">To Read</option>
                    <option value="reading">Reading</option>
                    <option value="summarized">Summarized</option>
                  </select>
                </div>
              </div>

              {/* URL */}
              <div>
                <label className={labelCls}>URL</label>
                <input
                  value={editForm.url}
                  onChange={e => setEditForm(f => f && { ...f, url: e.target.value })}
                  className={inputCls}
                  placeholder="https://arxiv.org/abs/..."
                />
              </div>

              {/* Tags */}
              <div>
                <label className={labelCls}>Tags (comma-separated)</label>
                <input
                  value={editForm.tagsStr}
                  onChange={e => setEditForm(f => f && { ...f, tagsStr: e.target.value })}
                  className={inputCls}
                  placeholder="deep-learning, vision, transformer"
                />
              </div>

              {/* Abstract */}
              <div>
                <label className={labelCls}>Abstract</label>
                <textarea
                  rows={4}
                  value={editForm.abstract}
                  onChange={e => setEditForm(f => f && { ...f, abstract: e.target.value })}
                  className={textareaCls}
                  placeholder="Paper abstract..."
                />
              </div>

              {/* Notes */}
              <div>
                <label className={labelCls}>Notes</label>
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={e => setEditForm(f => f && { ...f, notes: e.target.value })}
                  className={textareaCls}
                  placeholder="Personal notes and observations..."
                />
              </div>

              {/* Key Takeaways */}
              <div>
                <label className={labelCls}>Key Takeaways</label>
                <textarea
                  rows={3}
                  value={editForm.key_takeaways}
                  onChange={e => setEditForm(f => f && { ...f, key_takeaways: e.target.value })}
                  className={textareaCls}
                  placeholder="Main contributions, insights, and findings..."
                />
              </div>

              {/* BibTeX */}
              <div>
                <label className={labelCls}>BibTeX</label>
                <textarea
                  rows={5}
                  value={editForm.bibtex}
                  onChange={e => setEditForm(f => f && { ...f, bibtex: e.target.value })}
                  className={`w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none transition`}
                  placeholder={'@article{key,\n  title={...},\n  author={...},\n  year={2024}\n}'}
                />
              </div>
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 shrink-0">
              {/* Delete */}
              <div className="flex items-center gap-2">
                {!deleteConfirm ? (
                  <button
                    onClick={() => setDeleteConfirm(true)}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                ) : (
                  <>
                    <span className="text-sm text-red-600 font-medium">Confirm delete?</span>
                    <button
                      onClick={handleDelete}
                      className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                    >
                      Delete
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(false)}
                      className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>

              {/* Right actions */}
              <div className="flex items-center gap-2">
                {editForm.url && (
                  <a
                    href={editForm.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open URL
                  </a>
                )}
                <button
                  onClick={closeDetail}
                  className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving || !editForm.title.trim()}
                  className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          Add Paper Modal
      ════════════════════════════════════════════════════════════════════ */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={e => { if (e.target === e.currentTarget) closeAdd(); }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Add Paper</h2>
                <p className="text-xs text-gray-400 mt-0.5">New entries start in "To Read"</p>
              </div>
              <button
                onClick={closeAdd}
                className="text-gray-400 hover:text-gray-600 transition p-1 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="overflow-y-auto flex-1 px-6 py-5 space-y-4">
              <div>
                <label className={labelCls}>Title *</label>
                <input
                  autoFocus
                  value={addForm.title}
                  onChange={e => setAddForm(f => ({ ...f, title: e.target.value }))}
                  onKeyDown={e => { if (e.key === 'Enter' && addForm.title.trim()) handleAdd(); }}
                  className={inputCls}
                  placeholder="Attention Is All You Need"
                />
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className={labelCls}>Authors</label>
                  <input
                    value={addForm.authors}
                    onChange={e => setAddForm(f => ({ ...f, authors: e.target.value }))}
                    className={inputCls}
                    placeholder="Vaswani et al."
                  />
                </div>
                <div className="w-24">
                  <label className={labelCls}>Year</label>
                  <input
                    type="number"
                    value={addForm.year}
                    onChange={e => setAddForm(f => ({ ...f, year: e.target.value }))}
                    className={inputCls}
                    placeholder="2024"
                    min="1900"
                    max="2100"
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Venue</label>
                <input
                  value={addForm.venue}
                  onChange={e => setAddForm(f => ({ ...f, venue: e.target.value }))}
                  className={inputCls}
                  placeholder="NeurIPS 2024"
                />
              </div>

              <div>
                <label className={labelCls}>URL</label>
                <input
                  value={addForm.url}
                  onChange={e => setAddForm(f => ({ ...f, url: e.target.value }))}
                  className={inputCls}
                  placeholder="https://arxiv.org/abs/..."
                />
              </div>

              <div>
                <label className={labelCls}>Tags (comma-separated)</label>
                <input
                  value={addForm.tags}
                  onChange={e => setAddForm(f => ({ ...f, tags: e.target.value }))}
                  className={inputCls}
                  placeholder="transformer, attention, nlp"
                />
              </div>

              <div>
                <label className={labelCls}>Abstract</label>
                <textarea
                  rows={3}
                  value={addForm.abstract}
                  onChange={e => setAddForm(f => ({ ...f, abstract: e.target.value }))}
                  className={textareaCls}
                  placeholder="Paper abstract..."
                />
              </div>

              <div>
                <label className={labelCls}>BibTeX</label>
                <textarea
                  rows={4}
                  value={addForm.bibtex}
                  onChange={e => setAddForm(f => ({ ...f, bibtex: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none transition"
                  placeholder={'@article{key,\n  title={...},\n  author={...},\n  year={2024}\n}'}
                />
              </div>
            </div>

            {/* Modal footer */}
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 shrink-0">
              <button
                onClick={closeAdd}
                className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                onClick={handleAdd}
                disabled={!addForm.title.trim() || addSaving}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {addSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                Add Paper
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Literature Card ──────────────────────────────────────────────────────────

interface LiteratureCardProps {
  item: LiteratureItem;
  col: ColumnDef;
  onOpen: () => void;
  onMoveNext?: () => void;
  onMovePrev?: () => void;
  nextLabel?: string;
  prevLabel?: string;
}

function LiteratureCard({
  item,
  col,
  onOpen,
  onMoveNext,
  onMovePrev,
  nextLabel,
  prevLabel,
}: LiteratureCardProps) {
  const hasActions = onMovePrev || onMoveNext;
  const hasMeta = item.year || item.venue;

  return (
    <div
      className={`bg-white rounded-xl border border-gray-200 border-l-4 ${col.cardBorder} shadow-sm hover:shadow-md transition-shadow group`}
    >
      {/* Clickable card body */}
      <button
        className="w-full text-left px-4 pt-4 pb-3 block"
        onClick={onOpen}
      >
        {/* Title */}
        <h3 className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2 group-hover:text-blue-700 transition-colors">
          {item.title}
        </h3>

        {/* Authors */}
        {item.authors && (
          <p className="text-xs text-gray-500 mt-1 truncate">{item.authors}</p>
        )}

        {/* Year · Venue */}
        {hasMeta && (
          <p className="text-xs text-gray-400 mt-0.5 truncate">
            {[item.year, item.venue].filter(Boolean).join(' · ')}
          </p>
        )}

        {/* Tags */}
        {item.tags && item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {item.tags.slice(0, 4).map(tag => (
              <span
                key={tag}
                className="inline-block px-1.5 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-md leading-tight"
              >
                {tag}
              </span>
            ))}
            {item.tags.length > 4 && (
              <span className="text-xs text-gray-400 px-1 py-0.5">
                +{item.tags.length - 4} more
              </span>
            )}
          </div>
        )}

        {/* Key takeaway preview */}
        {item.key_takeaways && (
          <p className="text-xs text-gray-500 mt-2 italic line-clamp-2 border-l-2 border-gray-200 pl-2">
            {item.key_takeaways}
          </p>
        )}
      </button>

      {/* Action row */}
      {hasActions && (
        <div className="flex items-center justify-between border-t border-gray-100 px-3 py-2">
          {onMovePrev ? (
            <button
              onClick={e => { e.stopPropagation(); onMovePrev(); }}
              className="flex items-center gap-0.5 text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-50 px-2 py-1 rounded-md transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              {prevLabel}
            </button>
          ) : (
            <div />
          )}
          {onMoveNext && (
            <button
              onClick={e => { e.stopPropagation(); onMoveNext(); }}
              className={`flex items-center gap-0.5 text-xs font-medium px-2 py-1 rounded-md transition ${col.actionColor}`}
            >
              {nextLabel}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
