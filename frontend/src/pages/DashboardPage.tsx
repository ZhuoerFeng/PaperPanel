import { useState, useEffect, type ElementType, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Lightbulb,
  FlaskConical,
  BookOpen,
  GanttChart,
  Loader2,
  AlertCircle,
  Calendar,
  Database,
} from 'lucide-react';
import {
  ideas as ideasApi,
  experiments as experimentsApi,
  milestones as milestonesApi,
  literature as literatureApi,
  type Idea,
  type Experiment,
  type Milestone,
  type LiteratureItem,
} from '../api/client';
import { useProject } from '../hooks/useProject';

// ── Constants ──────────────────────────────────────────────────────────────────

const CATEGORY_COLORS: Record<string, string> = {
  Hypothesis: 'bg-purple-100 text-purple-700',
  Observation: 'bg-teal-100 text-teal-700',
  Method: 'bg-orange-100 text-orange-700',
  General: 'bg-gray-100 text-gray-600',
};

const EXPERIMENT_STATUS_CONFIG: Record<string, { label: string; pill: string; dot: string }> = {
  planned:   { label: 'Planned',   pill: 'bg-gray-100 text-gray-700',   dot: 'bg-gray-400'  },
  running:   { label: 'Running',   pill: 'bg-blue-100 text-blue-700',   dot: 'bg-blue-500'  },
  completed: { label: 'Completed', pill: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  failed:    { label: 'Failed',    pill: 'bg-red-100 text-red-700',     dot: 'bg-red-500'   },
};

const PHASE_CONFIG: Record<string, { label: string; badgeBg: string; badgeText: string }> = {
  data_prep:   { label: 'Data Prep',   badgeBg: 'bg-purple-100', badgeText: 'text-purple-700' },
  experiments: { label: 'Experiments', badgeBg: 'bg-blue-100',   badgeText: 'text-blue-700'   },
  ablation:    { label: 'Ablation',    badgeBg: 'bg-orange-100', badgeText: 'text-orange-700' },
  drafting:    { label: 'Drafting',    badgeBg: 'bg-green-100',  badgeText: 'text-green-700'  },
  submission:  { label: 'Submission',  badgeBg: 'bg-red-100',    badgeText: 'text-red-700'    },
};

const MILESTONE_STATUS_CONFIG: Record<string, { label: string; badgeBg: string; badgeText: string }> = {
  pending:     { label: 'Pending',     badgeBg: 'bg-gray-100',  badgeText: 'text-gray-600'  },
  in_progress: { label: 'In Progress', badgeBg: 'bg-blue-100',  badgeText: 'text-blue-700'  },
  completed:   { label: 'Completed',   badgeBg: 'bg-green-100', badgeText: 'text-green-700' },
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateShort(iso: string | null): string {
  if (!iso) return '—';
  // Parse as local noon to avoid UTC off-by-one-day shifts
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

// ── Sub-components ─────────────────────────────────────────────────────────────

interface StatCardProps {
  icon: ElementType;
  count: number;
  label: string;
  iconBg: string;
  iconColor: string;
  countColor: string;
}

function StatCard({ icon: Icon, count, label, iconBg, iconColor, countColor }: StatCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 flex items-center gap-4 shadow-sm">
      <div className={`p-3 rounded-xl ${iconBg}`}>
        <Icon className={`w-6 h-6 ${iconColor}`} />
      </div>
      <div>
        <p className={`text-3xl font-bold leading-none ${countColor}`}>{count}</p>
        <p className="text-sm text-gray-500 mt-1">{label}</p>
      </div>
    </div>
  );
}

interface SectionCardProps {
  title: string;
  icon: ElementType;
  iconBg: string;
  iconColor: string;
  children: ReactNode;
}

function SectionCard({ title, icon: Icon, iconBg, iconColor, children }: SectionCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm flex flex-col">
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-gray-100">
        <div className={`p-1.5 rounded-lg ${iconBg}`}>
          <Icon className={`w-4 h-4 ${iconColor}`} />
        </div>
        <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
      </div>
      <div className="flex-1 p-5">{children}</div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { currentProject } = useProject();

  const [ideasList, setIdeasList]           = useState<Idea[]>([]);
  const [experimentList, setExperimentList] = useState<Experiment[]>([]);
  const [milestoneList, setMilestoneList]   = useState<Milestone[]>([]);
  const [literatureList, setLiteratureList] = useState<LiteratureItem[]>([]);
  const [loading, setLoading]               = useState(false);
  const [error, setError]                   = useState<string | null>(null);

  useEffect(() => {
    if (!currentProject) return;

    let cancelled = false;

    const fetchAll = async () => {
      setLoading(true);
      setError(null);
      try {
        const [ideasData, expData, milestonesData, litData] = await Promise.all([
          ideasApi.list(currentProject.id),
          experimentsApi.list(currentProject.id),
          milestonesApi.list(currentProject.id),
          literatureApi.list(currentProject.id),
        ]);
        if (cancelled) return;
        setIdeasList(ideasData);
        setExperimentList(expData);
        setMilestoneList(milestonesData);
        setLiteratureList(litData);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    setIdeasList([]);
    setExperimentList([]);
    setMilestoneList([]);
    setLiteratureList([]);
    fetchAll();

    return () => { cancelled = true; };
  }, [currentProject?.id]);

  // ── Derived data ──────────────────────────────────────────────────────────────

  const recentIdeas = [...ideasList]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  const activeExperiments = experimentList.filter(
    e => e.status === 'running' || e.status === 'planned',
  );

  const upcomingMilestones = milestoneList.filter(m => m.status !== 'completed');

  // ── Early return: no project selected ─────────────────────────────────────────

  if (!currentProject) {
    return (
      <div className="p-6 flex items-center justify-center h-full">
        <p className="text-gray-400 text-sm">Select a project to view the dashboard.</p>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 max-w-screen-xl mx-auto">

      {/* Page header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-gray-100 rounded-lg">
          <LayoutDashboard className="w-5 h-5 text-gray-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-xs text-gray-500">{currentProject.name}</p>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-5 flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading state */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
        </div>
      ) : (
        <>
          {/* ── Stat cards ──────────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard
              icon={Lightbulb}
              count={ideasList.length}
              label="Ideas"
              iconBg="bg-blue-50"
              iconColor="text-blue-500"
              countColor="text-blue-600"
            />
            <StatCard
              icon={FlaskConical}
              count={experimentList.length}
              label="Experiments"
              iconBg="bg-purple-50"
              iconColor="text-purple-500"
              countColor="text-purple-600"
            />
            <StatCard
              icon={BookOpen}
              count={literatureList.length}
              label="Papers"
              iconBg="bg-amber-50"
              iconColor="text-amber-500"
              countColor="text-amber-600"
            />
            <StatCard
              icon={GanttChart}
              count={milestoneList.length}
              label="Milestones"
              iconBg="bg-green-50"
              iconColor="text-green-500"
              countColor="text-green-600"
            />
          </div>

          {/* ── Two-column section ───────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">

            {/* Recent Ideas */}
            <SectionCard
              title="Recent Ideas"
              icon={Lightbulb}
              iconBg="bg-blue-50"
              iconColor="text-blue-500"
            >
              {recentIdeas.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Lightbulb className="w-8 h-8 text-gray-200 mb-2" />
                  <p className="text-sm text-gray-400">
                    No ideas yet. Head to Brain to capture your first thought.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {recentIdeas.map(idea => (
                    <li key={idea.id} className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{idea.title}</p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <Calendar className="w-3 h-3 text-gray-300" />
                          <span className="text-xs text-gray-400">{formatDate(idea.created_at)}</span>
                        </div>
                      </div>
                      {idea.category && (
                        <span
                          className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${
                            CATEGORY_COLORS[idea.category] ?? 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {idea.category}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            {/* Active Experiments */}
            <SectionCard
              title="Active Experiments"
              icon={FlaskConical}
              iconBg="bg-purple-50"
              iconColor="text-purple-500"
            >
              {activeExperiments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <FlaskConical className="w-8 h-8 text-gray-200 mb-2" />
                  <p className="text-sm text-gray-400">
                    No running or planned experiments. Start one in Experiments.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {activeExperiments.map(exp => {
                    const cfg = EXPERIMENT_STATUS_CONFIG[exp.status] ?? EXPERIMENT_STATUS_CONFIG.planned;
                    return (
                      <li key={exp.id} className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">{exp.name}</p>
                          {exp.dataset && (
                            <div className="flex items-center gap-1.5 mt-1">
                              <Database className="w-3 h-3 text-gray-300" />
                              <span className="text-xs text-gray-400 truncate">{exp.dataset}</span>
                            </div>
                          )}
                        </div>
                        <span
                          className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${cfg.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                          {cfg.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </SectionCard>
          </div>

          {/* ── Upcoming milestones ──────────────────────────────────────────── */}
          <SectionCard
            title="Upcoming Milestones"
            icon={GanttChart}
            iconBg="bg-green-50"
            iconColor="text-green-500"
          >
            {upcomingMilestones.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <GanttChart className="w-8 h-8 text-gray-200 mb-2" />
                <p className="text-sm text-gray-400">
                  All milestones are completed — or none have been added yet. Visit Timeline to manage them.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {upcomingMilestones.map(m => {
                  const phase =
                    PHASE_CONFIG[m.phase] ?? { label: m.phase, badgeBg: 'bg-gray-100', badgeText: 'text-gray-600' };
                  const status =
                    MILESTONE_STATUS_CONFIG[m.status] ?? MILESTONE_STATUS_CONFIG.pending;
                  return (
                    <li
                      key={m.id}
                      className="py-3 flex items-start justify-between gap-4 first:pt-0 last:pb-0"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800">{m.title}</p>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-full ${phase.badgeBg} ${phase.badgeText}`}
                          >
                            {phase.label}
                          </span>
                          {(m.start_date || m.end_date) && (
                            <span className="text-xs text-gray-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatDateShort(m.start_date)} – {formatDateShort(m.end_date)}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${status.badgeBg} ${status.badgeText}`}
                      >
                        {status.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}
