import { useState, useEffect, useMemo } from 'react';
import { Plus, Edit2, Trash2, Calendar, GanttChart as GanttIcon, CalendarClock } from 'lucide-react';
import { milestones as milestonesApi, type Milestone } from '../api/client';
import { useProject } from '../hooks/useProject';

// ── Phase & Status Config ─────────────────────────────────────────────────────

const phaseConfig: Record<string, { label: string; barBg: string; badgeBg: string; badgeText: string; dot: string }> = {
  data_prep:   { label: 'Data Prep',         barBg: 'bg-purple-500', badgeBg: 'bg-purple-100', badgeText: 'text-purple-700', dot: 'bg-purple-500' },
  experiments: { label: 'Experiments',        barBg: 'bg-blue-500',   badgeBg: 'bg-blue-100',   badgeText: 'text-blue-700',   dot: 'bg-blue-500'   },
  ablation:    { label: 'Ablation Studies',   barBg: 'bg-orange-500', badgeBg: 'bg-orange-100', badgeText: 'text-orange-700', dot: 'bg-orange-500' },
  drafting:    { label: 'Drafting',           barBg: 'bg-green-500',  badgeBg: 'bg-green-100',  badgeText: 'text-green-700',  dot: 'bg-green-500'  },
  submission:  { label: 'Submission',         barBg: 'bg-red-500',    badgeBg: 'bg-red-100',    badgeText: 'text-red-700',    dot: 'bg-red-500'    },
};

const statusConfig: Record<string, { label: string; badgeBg: string; badgeText: string; next: string }> = {
  pending:     { label: 'Pending',     badgeBg: 'bg-gray-100',  badgeText: 'text-gray-600',  next: 'in_progress' },
  in_progress: { label: 'In Progress', badgeBg: 'bg-blue-100',  badgeText: 'text-blue-700',  next: 'completed'   },
  completed:   { label: 'Completed',   badgeBg: 'bg-green-100', badgeText: 'text-green-700', next: 'pending'     },
};

const PHASE_ORDER = ['data_prep', 'experiments', 'ablation', 'drafting', 'submission'];

// ── Types ─────────────────────────────────────────────────────────────────────

interface FormState {
  title: string;
  description: string;
  phase: string;
  start_date: string;
  end_date: string;
  status: string;
}

const emptyForm: FormState = {
  title: '',
  description: '',
  phase: 'data_prep',
  start_date: '',
  end_date: '',
  status: 'pending',
};

// ── Gantt Helpers ─────────────────────────────────────────────────────────────

type BarMilestone = Milestone & { left: number; width: number };

interface GanttData {
  barData: BarMilestone[];
  ticks: { label: string; left: number }[];
  todayLeft: number | null;
}

function buildGanttData(items: Milestone[]): GanttData | null {
  const withDates = items.filter(m => m.start_date && m.end_date);
  if (withDates.length === 0) return null;

  const parseDay = (s: string) => new Date(s + 'T12:00:00').getTime();

  const allStarts = withDates.map(m => parseDay(m.start_date!));
  const allEnds   = withDates.map(m => parseDay(m.end_date!));

  // Expand range by 5% on each side for breathing room
  const rangeStart = Math.min(...allStarts);
  const rangeEnd   = Math.max(...allEnds);
  const span       = rangeEnd - rangeStart || 1;
  const pad        = span * 0.04;
  const minMs      = rangeStart - pad;
  const maxMs      = rangeEnd + pad;
  const totalMs    = maxMs - minMs;

  const barData: BarMilestone[] = withDates.map(m => {
    const s = parseDay(m.start_date!);
    const e = parseDay(m.end_date!);
    return {
      ...m,
      left:  ((s - minMs) / totalMs) * 100,
      width: Math.max(((e - s) / totalMs) * 100, 0.5),
    };
  });

  // Month ticks
  const ticks: { label: string; left: number }[] = [];
  const cursor = new Date(minMs);
  cursor.setDate(1);
  cursor.setHours(12, 0, 0, 0);
  while (cursor.getTime() <= maxMs) {
    const left = ((cursor.getTime() - minMs) / totalMs) * 100;
    if (left >= 0) {
      ticks.push({
        label: cursor.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        left,
      });
    }
    cursor.setMonth(cursor.getMonth() + 1);
  }

  // Today marker
  const todayMs   = new Date().setHours(12, 0, 0, 0);
  const todayLeft = (todayMs >= minMs && todayMs <= maxMs)
    ? ((todayMs - minMs) / totalMs) * 100
    : null;

  return { barData, ticks, todayLeft };
}

// ── Gantt Chart Sub-component ─────────────────────────────────────────────────

function GanttChartView({ data }: { data: GanttData }) {
  const labelColW = 'w-52';

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      {/* Card header + legend */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
        <div className="flex items-center gap-2">
          <GanttIcon className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-semibold text-gray-700">Gantt View</span>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {PHASE_ORDER.map(p => {
            const cfg = phaseConfig[p];
            return (
              <div key={p} className="flex items-center gap-1.5">
                <div className={`w-2.5 h-2.5 rounded-sm ${cfg.dot}`} />
                <span className="text-xs text-gray-500">{cfg.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Scrollable chart */}
      <div className="overflow-x-auto">
        <div className="min-w-[640px]">

          {/* Time axis */}
          <div className="flex border-b border-gray-200 bg-gray-50">
            <div className={`${labelColW} shrink-0 px-4 py-2 border-r border-gray-200`} />
            <div className="flex-1 relative h-8">
              {data.ticks.map((tick, i) => (
                <div
                  key={i}
                  className="absolute top-0 flex flex-col items-start pointer-events-none"
                  style={{ left: `${tick.left}%` }}
                >
                  <div className="w-px h-2 bg-gray-300" />
                  <span className="text-xs text-gray-400 mt-0.5 whitespace-nowrap">{tick.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Rows */}
          {data.barData.map((m) => {
            const phase  = phaseConfig[m.phase]  ?? phaseConfig.data_prep;
            const status = statusConfig[m.status] ?? statusConfig.pending;
            const opacityClass = m.status === 'completed' ? 'opacity-100' : m.status === 'in_progress' ? 'opacity-85' : 'opacity-60';

            return (
              <div key={m.id} className="flex border-b border-gray-100 last:border-b-0 group hover:bg-gray-50 transition-colors">
                {/* Left label */}
                <div className={`${labelColW} shrink-0 px-4 py-3 border-r border-gray-100 flex flex-col justify-center gap-0.5`}>
                  <span className={`inline-block self-start text-xs font-medium px-1.5 py-0.5 rounded ${phase.badgeBg} ${phase.badgeText}`}>
                    {phase.label}
                  </span>
                  <span className="text-sm font-medium text-gray-800 truncate">{m.title}</span>
                  <span className={`inline-block self-start text-xs px-1.5 py-0.5 rounded-full ${status.badgeBg} ${status.badgeText}`}>
                    {status.label}
                  </span>
                </div>

                {/* Bar track */}
                <div className="flex-1 relative py-4" style={{ minHeight: '68px' }}>
                  {/* Grid lines */}
                  {data.ticks.map((tick, i) => (
                    <div
                      key={i}
                      className="absolute inset-y-0 w-px bg-gray-100"
                      style={{ left: `${tick.left}%` }}
                    />
                  ))}

                  {/* Today marker */}
                  {data.todayLeft !== null && (
                    <div
                      className="absolute inset-y-0 w-px bg-red-400 z-10"
                      style={{ left: `${data.todayLeft}%` }}
                    />
                  )}

                  {/* Gantt bar */}
                  <div
                    className={`absolute top-3 bottom-3 rounded ${phase.barBg} ${opacityClass} flex items-center px-2 overflow-hidden transition-opacity`}
                    style={{ left: `${m.left}%`, width: `${m.width}%`, minWidth: '6px' }}
                    title={`${m.title}\n${m.start_date} → ${m.end_date}\n${status.label}`}
                  >
                    {m.width > 6 && (
                      <span className="text-white text-xs font-medium truncate leading-none">
                        {m.title}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Today label row */}
          {data.todayLeft !== null && (
            <div className="flex">
              <div className={`${labelColW} shrink-0`} />
              <div className="flex-1 relative h-5">
                <div
                  className="absolute flex items-center gap-0.5"
                  style={{ left: `${data.todayLeft}%`, transform: 'translateX(-50%)' }}
                >
                  <span className="text-xs text-red-500 font-medium whitespace-nowrap">Today</span>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ── Milestone List Sub-component ──────────────────────────────────────────────

function MilestoneList({
  items,
  onEdit,
  onDelete,
  onStatusToggle,
}: {
  items: Milestone[];
  onEdit: (m: Milestone) => void;
  onDelete: (id: number) => void;
  onStatusToggle: (m: Milestone) => void;
}) {
  const formatDate = (s: string | null) => {
    if (!s) return null;
    return new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
        <span className="text-sm font-semibold text-gray-700">
          Milestones <span className="text-gray-400 font-normal">({items.length})</span>
        </span>
      </div>

      <div className="divide-y divide-gray-100">
        {items.map(m => {
          const phase  = phaseConfig[m.phase]  ?? phaseConfig.data_prep;
          const status = statusConfig[m.status] ?? statusConfig.pending;
          const start  = formatDate(m.start_date);
          const end    = formatDate(m.end_date);

          return (
            <div key={m.id} className="px-4 py-3 hover:bg-gray-50 transition-colors group">
              <div className="flex items-start justify-between gap-3">
                {/* Left: info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${phase.badgeBg} ${phase.badgeText}`}>
                      {phase.label}
                    </span>
                    <span className="text-sm font-semibold text-gray-900 truncate">{m.title}</span>
                  </div>

                  {m.description && (
                    <p className="mt-1 text-xs text-gray-500 line-clamp-2">{m.description}</p>
                  )}

                  <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    {/* Date range */}
                    {(start || end) ? (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                        <Calendar className="w-3 h-3" />
                        {start ?? '—'} &rarr; {end ?? '—'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-300 italic">
                        <Calendar className="w-3 h-3" /> No dates set
                      </span>
                    )}

                    {/* Status badge — clickable to cycle */}
                    <button
                      onClick={() => onStatusToggle(m)}
                      title={`Status: ${status.label} — click to advance`}
                      className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full ${status.badgeBg} ${status.badgeText} hover:opacity-75 transition-opacity cursor-pointer`}
                    >
                      {status.label}
                    </button>
                  </div>
                </div>

                {/* Right: actions */}
                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => onEdit(m)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    title="Edit milestone"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDelete(m.id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Delete milestone"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Modal Sub-component ───────────────────────────────────────────────────────

function MilestoneModal({
  form,
  setForm,
  onSave,
  onClose,
  saving,
  isEdit,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  onSave: () => void;
  onClose: () => void;
  saving: boolean;
  isEdit: boolean;
}) {
  const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg mx-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-5">
          {isEdit ? 'Edit Milestone' : 'Add Milestone'}
        </h3>

        <div className="space-y-4">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              autoFocus
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) onSave(); }}
              placeholder="e.g. Baseline Experiments Complete"
              className={inputCls}
            />
          </div>

          {/* Phase */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phase</label>
            <select
              value={form.phase}
              onChange={e => setForm(f => ({ ...f, phase: e.target.value }))}
              className={inputCls}
            >
              {PHASE_ORDER.map(p => (
                <option key={p} value={p}>{phaseConfig[p].label}</option>
              ))}
            </select>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={form.start_date}
                onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={form.end_date}
                onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={form.status}
              onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
              className={inputCls}
            >
              {Object.entries(statusConfig).map(([v, cfg]) => (
                <option key={v} value={v}>{cfg.label}</option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description <span className="text-gray-400 font-normal text-xs">(optional)</span>
            </label>
            <textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Notes, acceptance criteria, links..."
              rows={3}
              className={`${inputCls} resize-none`}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || !form.title.trim()}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Milestone'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Deadline Reverse-Engineering Modal ────────────────────────────────────────

const DEADLINE_SCHEDULE = [
  { phase: 'data_prep',   startOff: -70, endOff: -56 },
  { phase: 'experiments', startOff: -56, endOff: -35 },
  { phase: 'ablation',    startOff: -35, endOff: -21 },
  { phase: 'drafting',    startOff: -21, endOff:  -3 },
  { phase: 'submission',  startOff:  -3, endOff:   0 },
] as const;

function offsetDate(base: Date, days: number): string {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDateShort(s: string) {
  return new Date(s + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

function DeadlineModal({
  onClose,
  onGenerated,
  projectId,
  existingCount,
}: {
  onClose: () => void;
  onGenerated: () => void;
  projectId: number;
  existingCount: number;
}) {
  const [deadline, setDeadline] = useState('');
  const [conferenceName, setConferenceName] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

  const deadlineBase = deadline ? new Date(deadline + 'T12:00:00') : null;

  const preview = deadlineBase
    ? DEADLINE_SCHEDULE.map((s, i) => {
        const cfg = phaseConfig[s.phase];
        const title = conferenceName
          ? `${cfg.label} — ${conferenceName}`
          : cfg.label;
        return {
          title,
          phase: s.phase,
          start: offsetDate(deadlineBase, s.startOff),
          end:   offsetDate(deadlineBase, s.endOff),
          order: existingCount + i,
        };
      })
    : [];

  const handleGenerate = async () => {
    if (!deadlineBase || preview.length === 0) return;
    setGenerating(true);
    setGenError(null);
    try {
      for (const m of preview) {
        await milestonesApi.create({
          project_id:  projectId,
          title:       m.title,
          description: '',
          phase:       m.phase,
          start_date:  m.start,
          end_date:    m.end,
          status:      'pending',
          order:       m.order,
        });
      }
      onGenerated();
      onClose();
    } catch (e) {
      setGenError((e as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-2 mb-5">
          <CalendarClock className="w-5 h-5 text-indigo-600" />
          <h3 className="text-lg font-semibold text-gray-900">Generate from Deadline</h3>
        </div>

        <div className="space-y-4">
          {/* Deadline date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Submission Deadline <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              autoFocus
              value={deadline}
              onChange={e => setDeadline(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Conference name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Conference / Venue{' '}
              <span className="text-gray-400 font-normal text-xs">(optional)</span>
            </label>
            <input
              type="text"
              value={conferenceName}
              onChange={e => setConferenceName(e.target.value)}
              placeholder="e.g. NeurIPS 2026"
              className={inputCls}
            />
          </div>

          {/* Preview */}
          {preview.length > 0 && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Preview</p>
              <div className="rounded-lg border border-gray-200 overflow-hidden divide-y divide-gray-100">
                {preview.map((m, i) => {
                  const cfg = phaseConfig[m.phase];
                  return (
                    <div key={i} className="flex items-center gap-3 px-3 py-2.5 bg-gray-50">
                      <div className={`w-2 h-2 rounded-sm shrink-0 ${cfg.dot}`} />
                      <div className="flex-1 min-w-0">
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${cfg.badgeBg} ${cfg.badgeText}`}>
                          {cfg.label}
                        </span>
                        <span className="ml-2 text-sm text-gray-800 truncate">{m.title}</span>
                      </div>
                      <span className="text-xs text-gray-400 shrink-0 whitespace-nowrap">
                        {formatDateShort(m.start)} &rarr; {formatDateShort(m.end)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {genError && (
            <p className="text-sm text-red-600">{genError}</p>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleGenerate}
            disabled={!deadline || generating}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
          >
            <CalendarClock className="w-4 h-4" />
            {generating ? 'Generating…' : 'Generate Milestones'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function TimelinePage() {
  const { currentProject } = useProject();
  const [items, setItems]       = useState<Milestone[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showDeadlineModal, setShowDeadlineModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm]         = useState<FormState>(emptyForm);
  const [saving, setSaving]     = useState(false);

  const load = async () => {
    if (!currentProject) return;
    setLoading(true);
    setError(null);
    try {
      const data = await milestonesApi.list(currentProject.id);
      // Sort by order, then by start_date, then by phase
      setItems(
        [...data].sort((a, b) => {
          if (a.order !== b.order) return a.order - b.order;
          const aDate = a.start_date ?? '';
          const bDate = b.start_date ?? '';
          if (aDate !== bDate) return aDate.localeCompare(bDate);
          return PHASE_ORDER.indexOf(a.phase) - PHASE_ORDER.indexOf(b.phase);
        })
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProject?.id]);

  const ganttData = useMemo(() => buildGanttData(items), [items]);
  const hasDates  = items.some(m => m.start_date && m.end_date);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEdit = (m: Milestone) => {
    setEditingId(m.id);
    setForm({
      title:       m.title,
      description: m.description ?? '',
      phase:       m.phase in phaseConfig ? m.phase : 'data_prep',
      start_date:  m.start_date?.slice(0, 10) ?? '',
      end_date:    m.end_date?.slice(0, 10) ?? '',
      status:      m.status in statusConfig ? m.status : 'pending',
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSave = async () => {
    if (!currentProject || !form.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title:       form.title.trim(),
        description: form.description,
        phase:       form.phase,
        start_date:  form.start_date || null,
        end_date:    form.end_date || null,
        status:      form.status,
      };
      if (editingId !== null) {
        await milestonesApi.update(editingId, payload);
      } else {
        await milestonesApi.create({
          project_id: currentProject.id,
          order:      items.length,
          ...payload,
        });
      }
      await load();
      closeModal();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this milestone? This action cannot be undone.')) return;
    try {
      await milestonesApi.delete(id);
      setItems(prev => prev.filter(m => m.id !== id));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const handleStatusToggle = async (m: Milestone) => {
    const nextStatus = (statusConfig[m.status] ?? statusConfig.pending).next;
    try {
      const updated = await milestonesApi.update(m.id, { status: nextStatus });
      setItems(prev => prev.map(x => (x.id === m.id ? updated : x)));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!currentProject) return null;

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Timeline</h1>
          <p className="text-sm text-gray-500 mt-0.5">{currentProject.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowDeadlineModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium shadow-sm"
          >
            <CalendarClock className="w-4 h-4" />
            Generate from Deadline
          </button>
          <button
            onClick={openAdd}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Milestone
          </button>
        </div>
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* ── Content ── */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <span className="text-sm text-gray-400">Loading milestones…</span>
        </div>
      ) : items.length === 0 ? (
        /* Empty state */
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <GanttIcon className="w-12 h-12 text-gray-300 mb-3" />
          <p className="text-base font-medium text-gray-600">No milestones yet</p>
          <p className="text-sm text-gray-400 mt-1 max-w-sm">
            Break your research into phases — Data Prep, Experiments, Ablation, Drafting, and Submission.
          </p>
          <button
            onClick={openAdd}
            className="mt-5 flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add First Milestone
          </button>
        </div>
      ) : (
        <>
          {/* ── Gantt chart or hint ── */}
          {ganttData ? (
            <GanttChartView data={ganttData} />
          ) : (
            hasDates === false && (
              <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
                <Calendar className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <p className="text-sm text-blue-700">
                  Set <span className="font-semibold">start and end dates</span> on your milestones to unlock the Gantt chart view.
                </p>
              </div>
            )
          )}

          {/* ── Milestone list ── */}
          <MilestoneList
            items={items}
            onEdit={openEdit}
            onDelete={handleDelete}
            onStatusToggle={handleStatusToggle}
          />
        </>
      )}

      {/* ── Milestone Modal ── */}
      {showModal && (
        <MilestoneModal
          form={form}
          setForm={setForm}
          onSave={handleSave}
          onClose={closeModal}
          saving={saving}
          isEdit={editingId !== null}
        />
      )}

      {/* ── Deadline Modal ── */}
      {showDeadlineModal && (
        <DeadlineModal
          onClose={() => setShowDeadlineModal(false)}
          onGenerated={load}
          projectId={currentProject.id}
          existingCount={items.length}
        />
      )}
    </div>
  );
}
