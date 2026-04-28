import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import {
  Plus, ChevronDown, ChevronRight, Trash2, X,
  FlaskConical, Database, Target, Settings, Server,
  Tag, ArrowLeft, ArrowRight, Check, AlertCircle,
  Upload, FileSpreadsheet, FileJson, BarChart3, TrendingUp,
  Loader2,
} from 'lucide-react';
import { experiments, type Experiment, type ExperimentResult } from '../api/client';
import { useProject } from '../hooks/useProject';

// ---------------------------------------------------------------------------
// Constants & types
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<string, { label: string; pill: string; dot: string }> = {
  planned:   { label: 'Planned',   pill: 'bg-gray-100 text-gray-700',   dot: 'bg-gray-400' },
  running:   { label: 'Running',   pill: 'bg-blue-100 text-blue-700',   dot: 'bg-blue-500' },
  completed: { label: 'Completed', pill: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  failed:    { label: 'Failed',    pill: 'bg-red-100 text-red-700',     dot: 'bg-red-500' },
};

const STATUS_TABS = ['all', 'planned', 'running', 'completed', 'failed'] as const;

const CHART_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#6366f1', '#14b8a6',
];

interface KVPair { key: string; value: string; }

interface WizardForm {
  name: string;
  description: string;
  dataset: string;
  objective: string;
  baselines: string;
  target_metrics: string;
  hyperparameters: KVPair[];
  environment: KVPair[];
  tags: string;
}

const BLANK_FORM: WizardForm = {
  name: '',
  description: '',
  dataset: '',
  objective: '',
  baselines: '',
  target_metrics: '',
  hyperparameters: [{ key: '', value: '' }],
  environment: [
    { key: 'server_id', value: '' },
    { key: 'job_name',  value: '' },
    { key: 'gpu',       value: '' },
  ],
  tags: '',
};

const WIZARD_STEPS = [
  { id: 'basic',       label: 'Basic Info',          Icon: FlaskConical },
  { id: 'data',        label: 'Data & Objective',    Icon: Database },
  { id: 'baselines',   label: 'Baselines & Metrics', Icon: Target },
  { id: 'hyperparams', label: 'Hyperparameters',     Icon: Settings },
  { id: 'environment', label: 'Environment',         Icon: Server },
  { id: 'tags',        label: 'Tags',                Icon: Tag },
];

// ---------------------------------------------------------------------------
// Small shared sub-components
// ---------------------------------------------------------------------------

function SectionHeading({ title }: { title: string }) {
  return (
    <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2">
      {title}
    </h4>
  );
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <SectionHeading title={title} />
      {children}
    </div>
  );
}

function WizardSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-5">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        <p className="text-sm text-gray-500 mt-0.5">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function FormField({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
        {hint && <span className="font-normal text-gray-400 ml-1.5">({hint})</span>}
      </label>
      {children}
    </div>
  );
}

function TagPreview({ raw, colorClass }: { raw: string; colorClass: string }) {
  const chips = raw.split(',').map(s => s.trim()).filter(Boolean);
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {chips.map(c => (
        <span key={c} className={`text-xs px-2 py-0.5 rounded ${colorClass}`}>{c}</span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// StatusBadge (read-only pill)
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.planned;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${cfg.pill}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// StatusSelect (inline editable dropdown)
// ---------------------------------------------------------------------------

function StatusSelect({
  status,
  onChange,
}: {
  status: string;
  onChange: (s: string) => void;
}) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.planned;
  return (
    <select
      value={status}
      onChange={e => onChange(e.target.value)}
      onClick={e => e.stopPropagation()}
      className={`text-xs font-medium px-2.5 py-1 rounded-full border-0 cursor-pointer
        focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 ${cfg.pill}`}
    >
      {Object.entries(STATUS_CONFIG).map(([key, { label }]) => (
        <option key={key} value={key}>{label}</option>
      ))}
    </select>
  );
}

// ---------------------------------------------------------------------------
// KVEditor – reusable key-value editor used for hyperparams and environment
// ---------------------------------------------------------------------------

function KVEditor({
  pairs,
  addLabel,
  onAdd,
  onRemove,
  onChange,
}: {
  pairs: KVPair[];
  addLabel: string;
  onAdd: () => void;
  onRemove: (i: number) => void;
  onChange: (i: number, k: 'key' | 'value', v: string) => void;
}) {
  return (
    <div className="space-y-2">
      {pairs.map((pair, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            value={pair.key}
            onChange={e => onChange(i, 'key', e.target.value)}
            placeholder="key"
            className="w-5/12 px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono
              focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-gray-300 select-none">=</span>
          <input
            value={pair.value}
            onChange={e => onChange(i, 'value', e.target.value)}
            placeholder="value"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm
              focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={() => onRemove(i)}
            disabled={pairs.length === 1}
            className="p-1.5 text-gray-400 hover:text-red-500 disabled:opacity-25 transition rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={onAdd}
        className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 mt-1 transition"
      >
        <Plus className="w-4 h-4" />
        {addLabel}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SVG Line Chart for results over steps
// ---------------------------------------------------------------------------

function ResultsLineChart({ results }: { results: ExperimentResult[] }) {
  const timeSeriesResults = results.filter(r => r.step !== null);
  if (timeSeriesResults.length < 2) return null;

  // Group by metric_name
  const metricGroups: Record<string, { step: number; value: number }[]> = {};
  for (const r of timeSeriesResults) {
    if (!metricGroups[r.metric_name]) metricGroups[r.metric_name] = [];
    metricGroups[r.metric_name].push({ step: r.step!, value: r.metric_value });
  }

  // Sort each group by step
  for (const key of Object.keys(metricGroups)) {
    metricGroups[key].sort((a, b) => a.step - b.step);
  }

  const metricNames = Object.keys(metricGroups);
  if (metricNames.length === 0) return null;

  const allSteps = timeSeriesResults.map(r => r.step!);
  const allValues = timeSeriesResults.map(r => r.metric_value);
  const minStep = Math.min(...allSteps);
  const maxStep = Math.max(...allSteps);
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);

  const W = 600;
  const H = 250;
  const PAD = { top: 20, right: 20, bottom: 40, left: 60 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const valRange = maxVal - minVal || 1;
  const stepRange = maxStep - minStep || 1;

  const toX = (step: number) => PAD.left + ((step - minStep) / stepRange) * plotW;
  const toY = (val: number) => PAD.top + plotH - ((val - minVal) / valRange) * plotH;

  // Y-axis ticks
  const yTicks = 5;
  const yTickValues = Array.from({ length: yTicks }, (_, i) => minVal + (valRange * i) / (yTicks - 1));

  // X-axis ticks
  const xTicks = Math.min(6, stepRange + 1);
  const xTickValues = Array.from({ length: xTicks }, (_, i) => Math.round(minStep + (stepRange * i) / (xTicks - 1)));

  return (
    <div className="mt-3">
      <h5 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
        <TrendingUp className="w-3.5 h-3.5" />
        Results Over Steps
      </h5>
      <div className="bg-white rounded-lg border border-gray-200 p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 280 }}>
          {/* Grid lines */}
          {yTickValues.map((v, i) => (
            <g key={`y-${i}`}>
              <line x1={PAD.left} y1={toY(v)} x2={W - PAD.right} y2={toY(v)}
                stroke="#f3f4f6" strokeWidth={1} />
              <text x={PAD.left - 8} y={toY(v) + 4} textAnchor="end"
                className="text-[10px] fill-gray-400">
                {v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(v % 1 === 0 ? 0 : 2)}
              </text>
            </g>
          ))}

          {/* X-axis ticks */}
          {xTickValues.map((s, i) => (
            <text key={`x-${i}`} x={toX(s)} y={H - PAD.bottom + 20} textAnchor="middle"
              className="text-[10px] fill-gray-400">
              {s}
            </text>
          ))}

          {/* Axis labels */}
          <text x={W / 2} y={H - 5} textAnchor="middle" className="text-[11px] fill-gray-500 font-medium">Step</text>
          <text x={14} y={H / 2} textAnchor="middle" className="text-[11px] fill-gray-500 font-medium"
            transform={`rotate(-90, 14, ${H / 2})`}>Value</text>

          {/* Lines and dots */}
          {metricNames.map((name, mi) => {
            const points = metricGroups[name];
            const color = CHART_COLORS[mi % CHART_COLORS.length];
            const pathD = points.map((p, i) =>
              `${i === 0 ? 'M' : 'L'} ${toX(p.step)} ${toY(p.value)}`
            ).join(' ');

            return (
              <g key={name}>
                <path d={pathD} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
                {points.map((p, i) => (
                  <circle key={i} cx={toX(p.step)} cy={toY(p.value)} r={3}
                    fill={color} stroke="white" strokeWidth={1.5} />
                ))}
              </g>
            );
          })}
        </svg>

        {/* Legend */}
        <div className="flex flex-wrap gap-3 mt-2 px-1">
          {metricNames.map((name, mi) => (
            <div key={name} className="flex items-center gap-1.5 text-xs text-gray-600">
              <div className="w-3 h-0.5 rounded" style={{ backgroundColor: CHART_COLORS[mi % CHART_COLORS.length] }} />
              {name}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Baseline Comparison Chart
// ---------------------------------------------------------------------------

function BaselineComparisonChart({
  experiment,
  results,
  allExperiments,
  allResultsMap,
}: {
  experiment: Experiment;
  results: ExperimentResult[];
  allExperiments: Experiment[];
  allResultsMap: Record<number, ExperimentResult[]>;
}) {
  if (experiment.baselines.length === 0 || experiment.target_metrics.length === 0) return null;

  // Find baseline experiments by matching name against experiment.baselines
  const baselineExps = allExperiments.filter(e =>
    experiment.baselines.some(b =>
      e.name.toLowerCase().includes(b.toLowerCase()) ||
      b.toLowerCase().includes(e.name.toLowerCase())
    )
  );

  // Build comparison data: for each target metric, get latest value from current + baseline experiments
  type ComparisonRow = {
    metric: string;
    entries: { name: string; value: number; isCurrent: boolean }[];
  };

  const comparisons: ComparisonRow[] = [];

  for (const metric of experiment.target_metrics) {
    const entries: ComparisonRow['entries'] = [];

    // Current experiment
    const currentResults = results.filter(r =>
      r.metric_name.toLowerCase() === metric.toLowerCase()
    );
    if (currentResults.length > 0) {
      const latest = currentResults[currentResults.length - 1];
      entries.push({ name: experiment.name, value: latest.metric_value, isCurrent: true });
    }

    // Baseline experiments
    for (const bExp of baselineExps) {
      const bResults = allResultsMap[bExp.id] ?? [];
      const matching = bResults.filter(r =>
        r.metric_name.toLowerCase() === metric.toLowerCase()
      );
      if (matching.length > 0) {
        const latest = matching[matching.length - 1];
        entries.push({ name: bExp.name, value: latest.metric_value, isCurrent: false });
      }
    }

    if (entries.length > 0) {
      comparisons.push({ metric, entries });
    }
  }

  if (comparisons.length === 0) return null;

  return (
    <div className="mt-3">
      <h5 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
        <BarChart3 className="w-3.5 h-3.5" />
        Baseline Comparison
      </h5>
      <div className="space-y-4">
        {comparisons.map(({ metric, entries }) => {
          const maxValue = Math.max(...entries.map(e => Math.abs(e.value)));
          return (
            <div key={metric} className="bg-white rounded-lg border border-gray-200 p-3">
              <h6 className="text-xs font-semibold text-gray-700 mb-2">{metric}</h6>
              <div className="space-y-2">
                {entries.map((entry, i) => {
                  const pct = maxValue > 0 ? (Math.abs(entry.value) / maxValue) * 100 : 0;
                  return (
                    <div key={i} className="flex items-center gap-3">
                      <span className={`text-xs w-32 truncate shrink-0 ${entry.isCurrent ? 'font-semibold text-blue-700' : 'text-gray-600'}`}>
                        {entry.name}
                      </span>
                      <div className="flex-1 h-6 bg-gray-100 rounded-lg overflow-hidden relative">
                        <div
                          className={`h-full rounded-lg transition-all ${entry.isCurrent ? 'bg-blue-500' : 'bg-gray-400'}`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-gray-700">
                          {entry.value.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Import Results Modal
// ---------------------------------------------------------------------------

function ImportModal({
  experimentId,
  onClose,
  onSuccess,
}: {
  experimentId: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importCount, setImportCount] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const detectFormat = (f: File): 'csv' | 'json' | null => {
    if (f.name.endsWith('.csv')) return 'csv';
    if (f.name.endsWith('.json')) return 'json';
    return null;
  };

  const handleImport = async () => {
    if (!file) return;
    const format = detectFormat(file);
    if (!format) {
      setImportError('Unsupported file format. Use .csv or .json files.');
      return;
    }
    setImporting(true);
    setImportError(null);
    try {
      const results = format === 'csv'
        ? await experiments.results.importCsv(experimentId, file)
        : await experiments.results.importJson(experimentId, file);
      setImportCount(results.length);
      onSuccess();
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
            <Upload className="w-4 h-4 text-blue-600" />
          </div>
          <h2 className="text-base font-semibold text-gray-900">Import Results</h2>
          <button onClick={onClose} className="ml-auto p-1 text-gray-400 hover:text-gray-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {importCount !== null ? (
          <div className="text-center py-6">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Check className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-sm text-gray-700 font-medium">Successfully imported {importCount} results</p>
            <button onClick={onClose} className="mt-4 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition">
              Done
            </button>
          </div>
        ) : (
          <>
            {/* File drop zone */}
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition"
            >
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.json"
                className="hidden"
                onChange={e => setFile(e.target.files?.[0] ?? null)}
              />
              {file ? (
                <div className="flex items-center gap-3 justify-center">
                  {file.name.endsWith('.csv')
                    ? <FileSpreadsheet className="w-8 h-8 text-green-500" />
                    : <FileJson className="w-8 h-8 text-blue-500" />
                  }
                  <div className="text-left">
                    <p className="text-sm font-medium text-gray-800">{file.name}</p>
                    <p className="text-xs text-gray-400">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setFile(null); }}
                    className="p-1 text-gray-400 hover:text-red-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-600 font-medium">Click to select file</p>
                  <p className="text-xs text-gray-400 mt-1">CSV or JSON</p>
                </>
              )}
            </div>

            {/* Format hints */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="text-xs bg-gray-50 rounded-lg p-3 border border-gray-100">
                <div className="flex items-center gap-1.5 font-semibold text-gray-700 mb-1">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-green-500" />
                  CSV Format
                </div>
                <p className="text-gray-500 font-mono leading-relaxed">
                  metric_name,metric_value,step
                </p>
              </div>
              <div className="text-xs bg-gray-50 rounded-lg p-3 border border-gray-100">
                <div className="flex items-center gap-1.5 font-semibold text-gray-700 mb-1">
                  <FileJson className="w-3.5 h-3.5 text-blue-500" />
                  JSON Format
                </div>
                <p className="text-gray-500 font-mono leading-relaxed">
                  {'[{metric_name, metric_value, step?}]'}
                </p>
              </div>
            </div>

            {importError && (
              <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {importError}
              </div>
            )}

            <div className="flex justify-end gap-2 mt-4">
              <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition">
                Cancel
              </button>
              <button
                onClick={handleImport}
                disabled={!file || importing}
                className="flex items-center gap-1.5 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
              >
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Import
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function ExperimentsPage() {
  const { currentProject } = useProject();

  const [experimentList, setExperimentList] = useState<Experiment[]>([]);
  const [loading, setLoading]               = useState(false);
  const [fetchError, setFetchError]         = useState<string | null>(null);

  const [activeStatus, setActiveStatus] = useState<string>('all');
  const [expandedId, setExpandedId]     = useState<number | null>(null);
  const [resultsMap, setResultsMap]     = useState<Record<number, ExperimentResult[]>>({});
  const [loadingResults, setLoadingResults] = useState<Record<number, boolean>>({});

  const [showModal, setShowModal] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [form, setForm]             = useState<WizardForm>(BLANK_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Import modal
  const [importForExperiment, setImportForExperiment] = useState<number | null>(null);

  // -------------------------------------------------------------------------
  // Data fetching
  // -------------------------------------------------------------------------

  const fetchExperiments = useCallback(async () => {
    if (!currentProject) return;
    setLoading(true);
    setFetchError(null);
    try {
      const data = await experiments.list(currentProject.id);
      setExperimentList(data);
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : 'Failed to load experiments');
    } finally {
      setLoading(false);
    }
  }, [currentProject]);

  useEffect(() => {
    fetchExperiments();
  }, [fetchExperiments]);

  const fetchResults = async (experimentId: number, force = false) => {
    if (resultsMap[experimentId] !== undefined && !force) return;
    setLoadingResults(prev => ({ ...prev, [experimentId]: true }));
    try {
      const data = await experiments.results.list(experimentId);
      setResultsMap(prev => ({ ...prev, [experimentId]: data }));
    } catch {
      setResultsMap(prev => ({ ...prev, [experimentId]: [] }));
    } finally {
      setLoadingResults(prev => ({ ...prev, [experimentId]: false }));
    }
  };

  // -------------------------------------------------------------------------
  // Interactions
  // -------------------------------------------------------------------------

  const handleExpand = (id: number) => {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      fetchResults(id);
    }
  };

  const handleStatusChange = async (id: number, newStatus: string) => {
    try {
      const updated = await experiments.update(id, { status: newStatus });
      setExperimentList(prev => prev.map(e => (e.id === id ? updated : e)));
    } catch {
      // silently ignore
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Permanently delete this experiment and all its results?')) return;
    try {
      await experiments.delete(id);
      setExperimentList(prev => prev.filter(e => e.id !== id));
      if (expandedId === id) setExpandedId(null);
    } catch {
      // silently ignore
    }
  };

  const handleImportSuccess = () => {
    if (importForExperiment !== null) {
      fetchResults(importForExperiment, true);
    }
  };

  // -------------------------------------------------------------------------
  // Modal / Wizard
  // -------------------------------------------------------------------------

  const openModal = () => {
    setForm(BLANK_FORM);
    setWizardStep(0);
    setSubmitError(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setWizardStep(0);
    setForm(BLANK_FORM);
    setSubmitError(null);
  };

  const kvAdd    = (field: 'hyperparameters' | 'environment') =>
    setForm(p => ({ ...p, [field]: [...p[field], { key: '', value: '' }] }));

  const kvRemove = (field: 'hyperparameters' | 'environment', idx: number) =>
    setForm(p => ({ ...p, [field]: p[field].filter((_, i) => i !== idx) }));

  const kvChange = (
    field: 'hyperparameters' | 'environment',
    idx: number,
    k: 'key' | 'value',
    val: string,
  ) =>
    setForm(p => ({
      ...p,
      [field]: p[field].map((pair, i) => (i === idx ? { ...pair, [k]: val } : pair)),
    }));

  const canAdvance = () => {
    if (wizardStep === 0) return form.name.trim().length > 0;
    return true;
  };

  const handleSubmit = async () => {
    if (!currentProject || !form.name.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const hyperparameters: Record<string, unknown> = {};
      form.hyperparameters.forEach(({ key, value }) => {
        if (key.trim()) hyperparameters[key.trim()] = value;
      });

      const environment: Record<string, unknown> = {};
      form.environment.forEach(({ key, value }) => {
        if (key.trim()) environment[key.trim()] = value;
      });

      await experiments.create({
        project_id:     currentProject.id,
        name:           form.name.trim(),
        description:    form.description.trim(),
        dataset:        form.dataset.trim(),
        objective:      form.objective.trim(),
        baselines:      form.baselines.split(',').map(s => s.trim()).filter(Boolean),
        target_metrics: form.target_metrics.split(',').map(s => s.trim()).filter(Boolean),
        hyperparameters,
        environment,
        tags:           form.tags.split(',').map(s => s.trim()).filter(Boolean),
        status:         'planned',
      });

      await fetchExperiments();
      closeModal();
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Failed to create experiment');
    } finally {
      setSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Derived data
  // -------------------------------------------------------------------------

  const filtered =
    activeStatus === 'all'
      ? experimentList
      : experimentList.filter(e => e.status === activeStatus);

  const countByStatus = (s: string) => experimentList.filter(e => e.status === s).length;

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day:   'numeric',
      year:  'numeric',
    });

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div className="p-6 max-w-screen-xl mx-auto">

      {/* ------------------------------------------------------------------ */}
      {/* Header                                                               */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Experiments</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Log, inspect, and compare your experimental runs
          </p>
        </div>
        <button
          onClick={openModal}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm
            font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Experiment
        </button>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Status filter tabs                                                   */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex gap-0.5 border-b border-gray-200 mb-6">
        {STATUS_TABS.map(tab => {
          const isActive = activeStatus === tab;
          const count    = tab === 'all' ? experimentList.length : countByStatus(tab);
          return (
            <button
              key={tab}
              onClick={() => setActiveStatus(tab)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium capitalize
                border-b-2 -mb-px transition ${
                  isActive
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300'
                }`}
            >
              {tab === 'all' ? 'All' : STATUS_CONFIG[tab]?.label ?? tab}
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full font-normal ${
                  isActive ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Error / loading / empty states                                       */}
      {/* ------------------------------------------------------------------ */}
      {fetchError && (
        <div className="mb-4 flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200
          text-red-700 rounded-lg text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {fetchError}
        </div>
      )}

      {loading && (
        <div className="text-center py-16 text-gray-400 text-sm">
          Loading experiments…
        </div>
      )}

      {!loading && !fetchError && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
            <FlaskConical className="w-7 h-7 text-gray-400" />
          </div>
          <p className="text-gray-700 font-medium">No experiments yet</p>
          <p className="text-gray-400 text-sm mt-1 max-w-xs">
            {activeStatus === 'all'
              ? 'Start logging your first experimental run to track results over time.'
              : `No experiments with status "${activeStatus}".`}
          </p>
          {activeStatus === 'all' && (
            <button
              onClick={openModal}
              className="mt-5 flex items-center gap-2 px-4 py-2 bg-blue-600 text-white
                text-sm font-medium rounded-lg hover:bg-blue-700 transition"
            >
              <Plus className="w-4 h-4" />
              New Experiment
            </button>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Experiment list                                                       */}
      {/* ------------------------------------------------------------------ */}
      {!loading && filtered.length > 0 && (
        <div className="space-y-2">

          {/* Table column headers */}
          <div className="hidden md:grid grid-cols-[1fr_180px_150px_80px_160px_36px] gap-4
            px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-widest">
            <span>Experiment</span>
            <span>Dataset</span>
            <span>Status</span>
            <span className="text-center">Metrics</span>
            <span>Created</span>
            <span />
          </div>

          {filtered.map(exp => {
            const isExpanded = expandedId === exp.id;
            const expResults = resultsMap[exp.id];
            const isLoadingRes = loadingResults[exp.id];

            return (
              <div
                key={exp.id}
                className="bg-white rounded-xl border border-gray-200 overflow-hidden
                  shadow-sm hover:shadow-md transition-shadow"
              >
                {/* -------------------------------------------------------- */}
                {/* Row                                                        */}
                {/* -------------------------------------------------------- */}
                <div
                  className="grid grid-cols-[1fr_36px] md:grid-cols-[1fr_180px_150px_80px_160px_36px]
                    gap-4 px-4 py-3.5 items-center cursor-pointer select-none"
                  onClick={() => handleExpand(exp.id)}
                >
                  {/* Name + tags */}
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{exp.name}</p>
                    {exp.tags.length > 0 && (
                      <div className="flex gap-1 mt-1.5 flex-wrap">
                        {exp.tags.map(tag => (
                          <span
                            key={tag}
                            className="text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Dataset – hidden on mobile */}
                  <span className="hidden md:block text-sm text-gray-600 truncate">
                    {exp.dataset || <span className="text-gray-300">—</span>}
                  </span>

                  {/* Status – hidden on mobile */}
                  <div
                    className="hidden md:block"
                    onClick={e => e.stopPropagation()}
                  >
                    <StatusSelect
                      status={exp.status}
                      onChange={s => handleStatusChange(exp.id, s)}
                    />
                  </div>

                  {/* Metrics count – hidden on mobile */}
                  <div className="hidden md:flex justify-center">
                    <span className="text-sm text-gray-600 font-medium">
                      {exp.target_metrics.length}
                    </span>
                  </div>

                  {/* Created – hidden on mobile */}
                  <span className="hidden md:block text-sm text-gray-400">
                    {formatDate(exp.created_at)}
                  </span>

                  {/* Expand arrow */}
                  <div className="flex items-center justify-center">
                    {isExpanded
                      ? <ChevronDown className="w-4 h-4 text-gray-400" />
                      : <ChevronRight className="w-4 h-4 text-gray-400" />
                    }
                  </div>
                </div>

                {/* -------------------------------------------------------- */}
                {/* Expanded detail panel                                      */}
                {/* -------------------------------------------------------- */}
                {isExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50 px-5 py-5">

                    {/* Mobile: show status inline */}
                    <div className="flex items-center gap-3 mb-4 md:hidden">
                      <StatusBadge status={exp.status} />
                      <span className="text-xs text-gray-400">{formatDate(exp.created_at)}</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-5">

                      {/* Left column */}
                      <div className="space-y-5">
                        {exp.description && (
                          <DetailSection title="Description">
                            <p className="text-sm text-gray-700 leading-relaxed">
                              {exp.description}
                            </p>
                          </DetailSection>
                        )}

                        {exp.dataset && (
                          <DetailSection title="Dataset">
                            <p className="text-sm text-gray-700 font-mono">{exp.dataset}</p>
                          </DetailSection>
                        )}

                        {exp.objective && (
                          <DetailSection title="Objective">
                            <p className="text-sm text-gray-700 leading-relaxed">
                              {exp.objective}
                            </p>
                          </DetailSection>
                        )}

                        {exp.baselines.length > 0 && (
                          <DetailSection title="Baselines">
                            <div className="flex flex-wrap gap-2">
                              {exp.baselines.map(b => (
                                <span
                                  key={b}
                                  className="text-xs bg-blue-50 text-blue-700 px-2.5 py-1
                                    rounded-md border border-blue-100 font-medium"
                                >
                                  {b}
                                </span>
                              ))}
                            </div>
                          </DetailSection>
                        )}

                        {exp.target_metrics.length > 0 && (
                          <DetailSection title="Target Metrics">
                            <div className="flex flex-wrap gap-2">
                              {exp.target_metrics.map(m => (
                                <span
                                  key={m}
                                  className="text-xs bg-green-50 text-green-700 px-2.5 py-1
                                    rounded-md border border-green-100 font-medium"
                                >
                                  {m}
                                </span>
                              ))}
                            </div>
                          </DetailSection>
                        )}
                      </div>

                      {/* Right column */}
                      <div className="space-y-5">
                        {Object.keys(exp.hyperparameters).length > 0 && (
                          <DetailSection title="Hyperparameters">
                            <pre className="text-xs bg-gray-900 text-emerald-400 p-3.5 rounded-lg
                              overflow-x-auto font-mono leading-relaxed">
                              {JSON.stringify(exp.hyperparameters, null, 2)}
                            </pre>
                          </DetailSection>
                        )}

                        {Object.keys(exp.environment).length > 0 && (
                          <DetailSection title="Environment">
                            <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
                              {Object.entries(exp.environment).map(([k, v], i, arr) => (
                                <div
                                  key={k}
                                  className={`flex items-center gap-3 px-3 py-2 text-sm ${
                                    i < arr.length - 1 ? 'border-b border-gray-100' : ''
                                  }`}
                                >
                                  <span className="text-gray-400 font-mono text-xs w-24 shrink-0">
                                    {k}
                                  </span>
                                  <span className="text-gray-800">{String(v) || '—'}</span>
                                </div>
                              ))}
                            </div>
                          </DetailSection>
                        )}
                      </div>
                    </div>

                    {/* Results table */}
                    <DetailSection title="Results">
                      {isLoadingRes ? (
                        <p className="text-sm text-gray-400 py-2">Loading results…</p>
                      ) : !expResults || expResults.length === 0 ? (
                        <p className="text-sm text-gray-400 py-2">
                          No results logged yet for this experiment.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
                          <table className="w-full text-sm">
                            <thead className="bg-gray-100 text-xs text-gray-500 uppercase tracking-widest">
                              <tr>
                                <th className="text-left px-4 py-2.5 font-semibold">Metric</th>
                                <th className="text-right px-4 py-2.5 font-semibold">Value</th>
                                <th className="text-right px-4 py-2.5 font-semibold">Step</th>
                                <th className="text-left px-4 py-2.5 font-semibold">Logged</th>
                              </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-100">
                              {expResults.map(r => (
                                <tr key={r.id} className="hover:bg-gray-50 transition">
                                  <td className="px-4 py-2.5 font-mono text-gray-800">
                                    {r.metric_name}
                                  </td>
                                  <td className="px-4 py-2.5 text-right font-semibold text-gray-900">
                                    {typeof r.metric_value === 'number'
                                      ? r.metric_value.toLocaleString(undefined, { maximumFractionDigits: 6 })
                                      : r.metric_value}
                                  </td>
                                  <td className="px-4 py-2.5 text-right text-gray-500">
                                    {r.step ?? <span className="text-gray-300">—</span>}
                                  </td>
                                  <td className="px-4 py-2.5 text-gray-400 text-xs">
                                    {formatDate(r.created_at)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </DetailSection>

                    {/* Result Visualization Chart */}
                    {expResults && expResults.length > 0 && (
                      <ResultsLineChart results={expResults} />
                    )}

                    {/* Baseline Comparison Chart */}
                    {expResults && expResults.length > 0 && (
                      <BaselineComparisonChart
                        experiment={exp}
                        results={expResults}
                        allExperiments={experimentList}
                        allResultsMap={resultsMap}
                      />
                    )}

                    {/* Actions row */}
                    <div className="mt-5 flex items-center justify-between border-t border-gray-200 pt-4">
                      <div className="flex items-center gap-3">
                        {/* Status inline update (visible in expanded view too) */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400 font-medium uppercase tracking-wide">
                            Status
                          </span>
                          <StatusSelect
                            status={exp.status}
                            onChange={s => handleStatusChange(exp.id, s)}
                          />
                        </div>

                        {/* Import button */}
                        <button
                          onClick={() => setImportForExperiment(exp.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-blue-600
                            hover:bg-blue-50 rounded-lg transition"
                        >
                          <Upload className="w-4 h-4" />
                          Import Results
                        </button>
                      </div>

                      <button
                        onClick={() => handleDelete(exp.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-600
                          hover:bg-red-50 rounded-lg transition"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Import Modal                                                         */}
      {/* ------------------------------------------------------------------ */}
      {importForExperiment !== null && (
        <ImportModal
          experimentId={importForExperiment}
          onClose={() => setImportForExperiment(null)}
          onSuccess={handleImportSuccess}
        />
      )}

      {/* ------------------------------------------------------------------ */}
      {/* New Experiment Modal                                                 */}
      {/* ------------------------------------------------------------------ */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh]
            flex flex-col overflow-hidden">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FlaskConical className="w-4 h-4 text-blue-600" />
                </div>
                <h2 className="text-base font-semibold text-gray-900">New Experiment</h2>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100
                  rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step indicator */}
            <div className="px-6 py-3 border-b border-gray-100 bg-gray-50 overflow-x-auto">
              <div className="flex items-center gap-1.5 min-w-max">
                {WIZARD_STEPS.map((step, i) => {
                  const { Icon } = step;
                  const isDone   = i < wizardStep;
                  const isActive = i === wizardStep;
                  return (
                    <div key={step.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => isDone && setWizardStep(i)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full
                          text-xs font-medium transition ${
                            isActive
                              ? 'bg-blue-600 text-white shadow-sm'
                              : isDone
                              ? 'bg-blue-100 text-blue-700 cursor-pointer hover:bg-blue-200'
                              : 'bg-gray-100 text-gray-400 cursor-default'
                          }`}
                      >
                        {isDone
                          ? <Check className="w-3 h-3" />
                          : <Icon className="w-3 h-3" />
                        }
                        <span className="hidden sm:inline">{step.label}</span>
                      </button>
                      {i < WIZARD_STEPS.length - 1 && (
                        <div
                          className={`h-px w-5 rounded ${
                            i < wizardStep ? 'bg-blue-300' : 'bg-gray-200'
                          }`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Wizard body */}
            <div className="flex-1 overflow-y-auto px-6 py-6">

              {/* Submit error */}
              {submitError && (
                <div className="mb-4 flex items-center gap-2 px-4 py-3 bg-red-50 border
                  border-red-200 text-red-700 rounded-lg text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {submitError}
                </div>
              )}

              {/* Step 0: Basic Info */}
              {wizardStep === 0 && (
                <WizardSection
                  title="Basic Information"
                  description="Give your experiment a clear, descriptive name."
                >
                  <FormField label="Experiment Name" required>
                    <input
                      autoFocus
                      value={form.name}
                      onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                      onKeyDown={e => e.key === 'Enter' && canAdvance() && setWizardStep(1)}
                      placeholder="e.g. ResNet-50 baseline on CIFAR-10"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                        focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </FormField>
                  <FormField label="Description">
                    <textarea
                      value={form.description}
                      onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                      placeholder="Brief description of the experiment's purpose or hypothesis…"
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                        focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    />
                  </FormField>
                </WizardSection>
              )}

              {/* Step 1: Data & Objective */}
              {wizardStep === 1 && (
                <WizardSection
                  title="Data & Objective"
                  description="Define the dataset used and what you are trying to achieve."
                >
                  <FormField label="Dataset">
                    <input
                      autoFocus
                      value={form.dataset}
                      onChange={e => setForm(p => ({ ...p, dataset: e.target.value }))}
                      placeholder="e.g. CIFAR-10, ImageNet-1k, custom_dataset_v3"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                        focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </FormField>
                  <FormField label="Objective">
                    <textarea
                      value={form.objective}
                      onChange={e => setForm(p => ({ ...p, objective: e.target.value }))}
                      placeholder="What hypothesis are you testing? What outcome do you expect?"
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                        focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    />
                  </FormField>
                </WizardSection>
              )}

              {/* Step 2: Baselines & Metrics */}
              {wizardStep === 2 && (
                <WizardSection
                  title="Baselines & Metrics"
                  description="Record the competing methods and the metrics you will measure."
                >
                  <FormField label="Baselines" hint="comma-separated">
                    <input
                      autoFocus
                      value={form.baselines}
                      onChange={e => setForm(p => ({ ...p, baselines: e.target.value }))}
                      placeholder="e.g. VGG-16, EfficientNet-B0, Vanilla CNN"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                        focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <TagPreview raw={form.baselines} colorClass="bg-blue-50 text-blue-700" />
                  </FormField>
                  <FormField label="Target Metrics" hint="comma-separated">
                    <input
                      value={form.target_metrics}
                      onChange={e => setForm(p => ({ ...p, target_metrics: e.target.value }))}
                      placeholder="e.g. Top-1 Accuracy, F1 Score, mAP@50"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                        focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <TagPreview raw={form.target_metrics} colorClass="bg-green-50 text-green-700" />
                  </FormField>
                </WizardSection>
              )}

              {/* Step 3: Hyperparameters */}
              {wizardStep === 3 && (
                <WizardSection
                  title="Hyperparameters"
                  description="Log any configuration values that define this run."
                >
                  <KVEditor
                    pairs={form.hyperparameters}
                    addLabel="Add Parameter"
                    onAdd={() => kvAdd('hyperparameters')}
                    onRemove={i => kvRemove('hyperparameters', i)}
                    onChange={(i, k, v) => kvChange('hyperparameters', i, k, v)}
                  />
                </WizardSection>
              )}

              {/* Step 4: Environment */}
              {wizardStep === 4 && (
                <WizardSection
                  title="Environment"
                  description="Record where this experiment runs so results are reproducible."
                >
                  <KVEditor
                    pairs={form.environment}
                    addLabel="Add Variable"
                    onAdd={() => kvAdd('environment')}
                    onRemove={i => kvRemove('environment', i)}
                    onChange={(i, k, v) => kvChange('environment', i, k, v)}
                  />
                </WizardSection>
              )}

              {/* Step 5: Tags */}
              {wizardStep === 5 && (
                <WizardSection
                  title="Tags"
                  description="Add tags to make this experiment easy to filter and find."
                >
                  <FormField label="Tags" hint="comma-separated">
                    <input
                      autoFocus
                      value={form.tags}
                      onChange={e => setForm(p => ({ ...p, tags: e.target.value }))}
                      placeholder="e.g. vision, ablation, strong-baseline, submitted"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                        focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <TagPreview raw={form.tags} colorClass="bg-gray-100 text-gray-600" />
                  </FormField>

                  {/* Summary card */}
                  <div className="mt-2 p-4 bg-gray-50 rounded-xl border border-gray-200 text-sm
                    space-y-2 text-gray-600">
                    <p className="font-semibold text-gray-800 text-sm mb-3">Ready to create</p>
                    {[
                      ['Name',    form.name],
                      ['Dataset', form.dataset],
                      ['Baselines', form.baselines || '—'],
                      ['Metrics',   form.target_metrics || '—'],
                    ].map(([label, val]) => (
                      <div key={label} className="flex gap-2">
                        <span className="text-gray-400 w-20 shrink-0">{label}</span>
                        <span className="text-gray-700 truncate">{val || '—'}</span>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <span className="text-gray-400 w-20 shrink-0">Hyperparams</span>
                      <span className="text-gray-700">
                        {form.hyperparameters.filter(p => p.key.trim()).length} entries
                      </span>
                    </div>
                  </div>
                </WizardSection>
              )}
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200
              bg-gray-50 rounded-b-2xl">
              <span className="text-xs text-gray-400">
                Step {wizardStep + 1} / {WIZARD_STEPS.length}
              </span>

              <div className="flex gap-2">
                {wizardStep > 0 && (
                  <button
                    type="button"
                    onClick={() => setWizardStep(s => s - 1)}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm text-gray-600
                      bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                )}

                {wizardStep < WIZARD_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setWizardStep(s => s + 1)}
                    disabled={!canAdvance()}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium
                      bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition
                      disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting || !form.name.trim()}
                    className="flex items-center gap-1.5 px-5 py-2 text-sm font-medium
                      bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition
                      disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <>Creating…</>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        Create Experiment
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
