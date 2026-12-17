import type { LabCase, LabDifficulty, LabPriority } from '@voyager/shared-schemas';
import {
  AlertOctagon,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  LayoutGrid,
  Lightbulb,
  List,
  Play,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { errorMessage } from '@/api/errors';
import {
  useAdminStatus,
  useLabs,
  useStartLab,
  useStartRandomLab,
  useStopLab,
} from '@/api/hooks/admin';
import { Alert, Badge, Button, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { env } from '@/lib/env';
import { toast } from '@/store/toasts';
import { datadogLink, datadogWorkspaceLinks } from './datadogLinks';
import {
  type LabProgressMap,
  clearLabProgress,
  computeDifficultySummary,
  computeTrackReadiness,
  formatDuration,
  loadLabProgress,
  saveLabProgress,
} from './labProgress';

const DIFFICULTY_INTENT: Record<LabDifficulty, 'success' | 'warning' | 'danger'> = {
  easy: 'success',
  medium: 'warning',
  hard: 'danger',
};

const PRIORITY_INTENT: Record<LabPriority, 'danger' | 'warning' | 'info'> = {
  P1: 'danger',
  P2: 'warning',
  P3: 'info',
};

export function LabPanel() {
  const labsQuery = useLabs(true);
  const status = useAdminStatus(true);
  const startLab = useStartLab();
  const startRandom = useStartRandomLab();
  const stopLab = useStopLab();

  const [progress, setProgress] = useState<LabProgressMap>(() => loadLabProgress());
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | LabDifficulty>('all');
  const [trackFilter, setTrackFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'solved'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [blindMode, setBlindMode] = useState(true);
  const [showCertBoard, setShowCertBoard] = useState(true);

  const ddEnv =
    (status.data as { gateway?: { env?: string } } | undefined)?.gateway?.env ?? env.ddEnv;
  const labs = useMemo(() => labsQuery.data?.labs ?? [], [labsQuery.data?.labs]);
  const activeLab = labs.find((item) => item.id === labsQuery.data?.activeLabId) ?? null;
  const activeStartedAt = labsQuery.data?.activeLabStartedAt ?? null;

  const tracks = useMemo(
    () => Array.from(new Set(labs.map((item) => item.certification))),
    [labs],
  );
  const trackReadiness = useMemo(() => computeTrackReadiness(labs, progress), [labs, progress]);
  const difficultySummary = useMemo(
    () => computeDifficultySummary(labs, progress),
    [labs, progress],
  );

  const solvedCount = useMemo(
    () => labs.filter((item) => Boolean(progress[item.id])).length,
    [labs, progress],
  );

  const filteredLabs = useMemo(() => {
    return labs.filter((item) => {
      if (difficultyFilter !== 'all' && item.difficulty !== difficultyFilter) return false;
      if (trackFilter !== 'all' && item.certification !== trackFilter) return false;
      if (statusFilter === 'solved' && !progress[item.id]) return false;
      if (statusFilter === 'unsolved' && progress[item.id]) return false;
      return true;
    });
  }, [labs, difficultyFilter, trackFilter, statusFilter, progress]);

  const busy = startLab.isPending || startRandom.isPending || stopLab.isPending;

  const handleMarkSolved = (
    labId: string,
    stats: { hintsUsed: number; elapsedSeconds: number; perfectFirstTry: boolean },
  ) => {
    setProgress((prev) => {
      const next: LabProgressMap = {
        ...prev,
        [labId]: {
          solvedAt: Date.now(),
          hintsUsed: stats.hintsUsed,
          elapsedSeconds: stats.elapsedSeconds,
          perfectFirstTry: stats.perfectFirstTry,
        },
      };
      saveLabProgress(next);
      return next;
    });
  };

  const handleStartRandom = () => {
    const solvedIds = Object.keys(progress);
    startRandom.mutate(
      {
        difficulty: difficultyFilter === 'all' ? undefined : difficultyFilter,
        certification: trackFilter === 'all' ? undefined : trackFilter,
        excludeIds: solvedIds,
      },
      {
        onSuccess: (res) => {
          toast.warning(
            `Incident injected: ${res.labId}`,
            'Investigate in Datadog and submit your diagnosis below.',
          );
        },
        onError: (error) => toast.danger('Could not start mystery case', errorMessage(error)),
      },
    );
  };

  const handleStartSpecific = (labId: string) => {
    startLab.mutate(labId, {
      onSuccess: () => {
        toast.warning(
          `Case ${labId} active`,
          'Fault injected into Voyager. Open Datadog to troubleshoot.',
        );
      },
      onError: (error) => toast.danger('Could not start case', errorMessage(error)),
    });
  };

  const handleStopLab = () => {
    stopLab.mutate(undefined, {
      onSuccess: () => toast.success('Case ended & all chaos cleared'),
      onError: (error) => toast.danger('Reset failed', errorMessage(error)),
    });
  };

  const overallPercent = labs.length > 0 ? Math.round((solvedCount / labs.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Page header — editorial, surgical, zero fluff */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-fg">
            Datadog Support & Certification Lab
          </h1>
          <p className="mt-1 text-[13px] text-fg-muted">
            Inject live faults into Voyager (<span className="font-mono text-fg">env:{ddEnv}</span>
            ), diagnose real telemetry in Datadog, and track exam readiness across all tracks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBlindMode((prev) => !prev)}
            data-testid="lab-blind-toggle"
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-elevated px-2.5 py-1.5 text-[12px] font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
          >
            {blindMode ? (
              <>
                <EyeOff aria-hidden className="h-3.5 w-3.5 text-brand-500" />
                Blind mode
              </>
            ) : (
              <>
                <Eye aria-hidden className="h-3.5 w-3.5" />
                Flags visible
              </>
            )}
          </button>

          <Button
            variant="primary"
            size="sm"
            loading={startRandom.isPending}
            disabled={busy || labs.length === 0}
            data-testid="lab-start-random"
            onClick={handleStartRandom}
          >
            <Shuffle aria-hidden className="mr-1.5 h-3.5 w-3.5" />
            Break Something
            {difficultyFilter !== 'all' ? ` (${difficultyFilter})` : ''}
          </Button>

          {activeLab ? (
            <Button
              variant="danger"
              size="sm"
              loading={stopLab.isPending}
              disabled={busy}
              data-testid="lab-stop-top"
              onClick={handleStopLab}
            >
              <AlertOctagon aria-hidden className="mr-1.5 h-3.5 w-3.5" />
              End & Reset
            </Button>
          ) : null}
        </div>
      </div>

      {labsQuery.isError ? (
        <Alert intent="danger" title="Could not load support lab cases">
          {errorMessage(labsQuery.error)}
        </Alert>
      ) : null}

      {/* Data-Dense KPI Strip + Collapsible Certification Readiness Matrix */}
      {!labsQuery.isPending && labs.length > 0 ? (
        <div className="space-y-2.5" data-testid="lab-cert-readiness">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-lg border border-border bg-bg-elevated px-3.5 py-2.5">
              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-fg-muted">
                <span>Overall Readiness</span>
                <Award aria-hidden className="h-3.5 w-3.5 text-brand-500" />
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-[20px] font-semibold text-fg">{overallPercent}%</span>
                <span className="text-[12px] text-fg-muted">
                  {solvedCount}/{labs.length} cases
                </span>
              </div>
            </div>

            {difficultySummary.map((item) => (
              <div
                key={item.difficulty}
                className="rounded-lg border border-border bg-bg-elevated px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-fg-muted">
                  <span>{item.difficulty}</span>
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      item.difficulty === 'easy'
                        ? 'bg-success-500'
                        : item.difficulty === 'medium'
                          ? 'bg-warning-500'
                          : 'bg-danger-500',
                    )}
                  />
                </div>
                <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                  <span className="text-[20px] font-semibold text-fg">{item.solved}</span>
                  <span className="text-[12px] text-fg-muted">/ {item.total} solved</span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border bg-bg-elevated px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowCertBoard((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-fg hover:text-brand-500"
              >
                {showCertBoard ? (
                  <ChevronUp aria-hidden className="h-3.5 w-3.5 text-fg-muted" />
                ) : (
                  <ChevronDown aria-hidden className="h-3.5 w-3.5 text-fg-muted" />
                )}
                Certification Track Matrix ({trackReadiness.length} tracks)
              </button>

              {solvedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    clearLabProgress();
                    setProgress({});
                    toast.info('Lab progress cleared');
                  }}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-fg-muted hover:text-fg"
                >
                  <RotateCcw aria-hidden className="h-3 w-3" />
                  Reset progress
                </button>
              ) : null}
            </div>

            {showCertBoard ? (
              <div className="mt-2.5 grid gap-2 border-t border-border pt-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {trackReadiness.map((item) => (
                  <button
                    key={item.track}
                    type="button"
                    onClick={() =>
                      setTrackFilter((prev) => (prev === item.track ? 'all' : item.track))
                    }
                    className={cn(
                      'rounded-md border px-2.5 py-2 text-left transition-colors',
                      trackFilter === item.track
                        ? 'border-brand-500 bg-bg-sunken'
                        : 'border-border bg-bg-sunken/60 hover:border-border-strong',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="truncate font-medium text-fg">{item.track}</span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-fg-muted">
                        {item.solved}/{item.total} · {item.percent}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-border">
                      <div
                        className={cn(
                          'h-full transition-all',
                          item.percent === 100 ? 'bg-success-500' : 'bg-brand-500',
                        )}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Active Incident Workspace */}
      {activeLab ? (
        <ActiveTicketWorkspace
          key={activeLab.id}
          lab={activeLab}
          startedAt={activeStartedAt}
          ddEnv={ddEnv}
          busy={busy}
          alreadySolved={Boolean(progress[activeLab.id])}
          onSolved={(stats) => handleMarkSolved(activeLab.id, stats)}
          onStop={handleStopLab}
          onNextRandom={handleStartRandom}
        />
      ) : null}

      {/* Support Case Queue — Toolbar + Data-Dense Table / Card View */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-semibold tracking-tight text-fg">Support Case Queue</h2>
            <span className="rounded border border-border bg-bg-elevated px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-fg-muted">
              {filteredLabs.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Difficulty segmented control */}
            <div
              role="group"
              aria-label="Filter by difficulty"
              className="flex overflow-hidden rounded-md border border-border bg-bg-elevated"
            >
              {(['all', 'easy', 'medium', 'hard'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  data-testid={`lab-filter-${level}`}
                  onClick={() => setDifficultyFilter(level)}
                  className={cn(
                    'px-2.5 py-1 text-[12px] font-medium capitalize transition-colors',
                    difficultyFilter === level
                      ? 'bg-brand-600 text-white'
                      : 'text-fg-muted hover:bg-bg-sunken hover:text-fg',
                  )}
                >
                  {level}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by Datadog certification track"
              data-testid="lab-filter-track"
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value)}
              className="rounded-md border border-border bg-bg-elevated px-2.5 py-1 text-[12px] text-fg focus:border-brand-500 focus:outline-none"
            >
              <option value="all">All tracks</option>
              {tracks.map((track) => (
                <option key={track} value={track}>
                  {track}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by completion status"
              data-testid="lab-filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'unsolved' | 'solved')}
              className="rounded-md border border-border bg-bg-elevated px-2.5 py-1 text-[12px] text-fg focus:border-brand-500 focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="unsolved">Unsolved</option>
              <option value="solved">Solved</option>
            </select>

            {/* View mode toggle: Data-Dense Table vs Cards */}
            <div
              role="group"
              aria-label="Queue layout"
              className="flex overflow-hidden rounded-md border border-border bg-bg-elevated"
            >
              <button
                type="button"
                aria-label="Table view"
                onClick={() => setViewMode('table')}
                className={cn(
                  'p-1.5 transition-colors',
                  viewMode === 'table'
                    ? 'bg-bg-sunken text-fg'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                <List aria-hidden className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Card view"
                onClick={() => setViewMode('cards')}
                className={cn(
                  'p-1.5 transition-colors',
                  viewMode === 'cards'
                    ? 'bg-bg-sunken text-fg'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                <LayoutGrid aria-hidden className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {labsQuery.isPending ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} shape="rect" className="h-10" />
            ))}
          </div>
        ) : filteredLabs.length === 0 ? (
          <Alert intent="info" title="No cases match these filters">
            Clear your difficulty, track, or status filter to see more cases.
          </Alert>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto rounded-lg border border-border bg-bg-elevated">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-border bg-bg-sunken font-mono text-[11px] uppercase tracking-wider text-fg-muted">
                  <th className="px-3 py-2 font-medium">ID</th>
                  <th className="px-2 py-2 font-medium">Pri</th>
                  <th className="px-2 py-2 font-medium">Level</th>
                  <th className="px-3 py-2 font-medium">Ticket</th>
                  <th className="hidden px-3 py-2 font-medium lg:table-cell">Certification</th>
                  <th className="hidden px-3 py-2 font-medium xl:table-cell">Products</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLabs.map((item) => {
                  const isActive = item.id === activeLab?.id;
                  const record = progress[item.id];
                  return (
                    <tr
                      key={item.id}
                      data-testid={`lab-card-${item.id}`}
                      className={cn(
                        'transition-colors',
                        isActive
                          ? 'bg-danger-500/[0.08]'
                          : 'hover:bg-bg-sunken/70',
                      )}
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px] font-medium text-fg">
                        {item.id}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2">
                        <Badge
                          intent={PRIORITY_INTENT[item.priority]}
                          size="sm"
                          className="font-mono text-[11px]"
                        >
                          {item.priority}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-2 py-2">
                        <Badge
                          intent={DIFFICULTY_INTENT[item.difficulty]}
                          size="sm"
                          className="font-mono text-[11px] uppercase"
                        >
                          {item.difficulty}
                        </Badge>
                      </td>
                      <td className="max-w-md px-3 py-2">
                        <div className="truncate font-medium text-fg" title={item.title}>
                          {item.title}
                        </div>
                        {!blindMode ? (
                          <div className="mt-0.5 truncate font-mono text-[11px] text-fg-muted">
                            {Object.keys(item.flags).join(', ')}
                          </div>
                        ) : null}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-2 text-[12px] text-fg-muted lg:table-cell">
                        {item.certification}
                      </td>
                      <td className="hidden px-3 py-2 xl:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {item.products.slice(0, 3).map((product) => (
                            <span
                              key={product}
                              className="rounded border border-border bg-bg-sunken px-1.5 py-0.5 font-mono text-[10px] text-fg-muted"
                            >
                              {product}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] tabular-nums">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 text-danger-500">
                            <span className="h-1.5 w-1.5 rounded-full bg-danger-500" />
                            Active
                          </span>
                        ) : record ? (
                          <span className="inline-flex items-center gap-1 text-success-500">
                            <CheckCircle2 aria-hidden className="h-3.5 w-3.5" />
                            {formatDuration(record.elapsedSeconds)}
                          </span>
                        ) : (
                          <span className="text-fg-muted">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          data-testid={`lab-start-${item.id}`}
                          onClick={() =>
                            isActive ? handleStopLab() : handleStartSpecific(item.id)
                          }
                          className={cn(
                            'inline-flex items-center gap-1 rounded px-2.5 py-1 text-[12px] font-medium transition-colors disabled:opacity-50',
                            isActive
                              ? 'bg-danger-500 text-white hover:bg-danger-700'
                              : 'border border-border bg-bg-sunken text-fg hover:border-brand-500 hover:text-brand-500',
                          )}
                        >
                          {isActive ? (
                            <>
                              <AlertOctagon aria-hidden className="h-3 w-3" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Play aria-hidden className="h-3 w-3" />
                              {record ? 'Replay' : 'Simulate'}
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid gap-3 xl:grid-cols-2">
            {filteredLabs.map((item) => {
              const isActive = item.id === activeLab?.id;
              const record = progress[item.id];
              return (
                <li
                  key={item.id}
                  data-testid={`lab-card-${item.id}`}
                  className={cn(
                    'flex flex-col gap-2.5 rounded-lg border bg-bg-elevated p-3.5 transition-colors',
                    isActive
                      ? 'border-danger-500'
                      : record
                        ? 'border-success-500/40 hover:border-success-500/70'
                        : 'border-border hover:border-border-strong',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge intent={isActive ? 'danger' : 'neutral'} size="sm" className="font-mono">
                      {item.id}
                    </Badge>
                    <Badge intent={PRIORITY_INTENT[item.priority]} size="sm" className="font-mono">
                      {item.priority}
                    </Badge>
                    <Badge
                      intent={DIFFICULTY_INTENT[item.difficulty]}
                      size="sm"
                      className="font-mono uppercase"
                    >
                      {item.difficulty}
                    </Badge>
                    <span className="text-[12px] text-fg-muted">{item.certification}</span>
                    {record ? (
                      <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-success-500">
                        <CheckCircle2 aria-hidden className="h-3.5 w-3.5" />
                        {formatDuration(record.elapsedSeconds)}
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <h3 className="text-[14px] font-semibold text-fg">{item.title}</h3>
                    <p className="mt-1 line-clamp-2 text-[13px] text-fg-muted">{item.ticket}</p>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {item.products.map((product) => (
                      <span
                        key={product}
                        className="rounded border border-border bg-bg-sunken px-1.5 py-0.5 font-mono text-[10px] text-fg-muted"
                      >
                        {product}
                      </span>
                    ))}
                  </div>

                  {!blindMode ? (
                    <dl className="space-y-0.5 rounded border border-border bg-bg-sunken p-2 font-mono text-[11px] text-fg-muted">
                      {Object.entries(item.flags).map(([name, val]) => (
                        <div key={name} className="flex justify-between gap-2">
                          <dt className="truncate">{name}</dt>
                          <dd className="shrink-0 text-fg">{JSON.stringify(val)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}

                  <div className="mt-auto pt-1">
                    <Button
                      variant={isActive ? 'danger' : 'secondary'}
                      size="sm"
                      fullWidth
                      disabled={busy}
                      data-testid={`lab-start-${item.id}`}
                      onClick={() => (isActive ? handleStopLab() : handleStartSpecific(item.id))}
                    >
                      {isActive ? (
                        <>
                          <AlertOctagon aria-hidden className="mr-1.5 h-3.5 w-3.5" />
                          Stop & Reset Case
                        </>
                      ) : (
                        <>
                          <Play aria-hidden className="mr-1.5 h-3.5 w-3.5" />
                          {record ? 'Replay Case' : 'Simulate Case'}
                        </>
                      )}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function ActiveTicketWorkspace({
  lab,
  startedAt,
  ddEnv,
  busy,
  alreadySolved,
  onSolved,
  onStop,
  onNextRandom,
}: {
  lab: LabCase;
  startedAt: number | null;
  ddEnv: string;
  busy: boolean;
  alreadySolved: boolean;
  onSolved: (stats: {
    hintsUsed: number;
    elapsedSeconds: number;
    perfectFirstTry: boolean;
  }) => void;
  onStop: () => void;
  onNextRandom: () => void;
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0,
  );
  const [hintsUnlocked, setHintsUnlocked] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [solutionRevealed, setSolutionRevealed] = useState(false);

  useEffect(() => {
    const base = startedAt ?? Date.now();
    const tick = () => setElapsedSeconds(Math.max(0, Math.floor((Date.now() - base) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const workspaceLinks = useMemo(() => datadogWorkspaceLinks(env.ddSite, ddEnv), [ddEnv]);

  const allAnswered = lab.diagnosisQuestions.every((q) => Boolean(answers[q.id]));
  const correctCount = lab.diagnosisQuestions.filter(
    (q) => answers[q.id] === q.correctOptionId,
  ).length;
  const allCorrect = submitted && correctCount === lab.diagnosisQuestions.length;

  const handleSubmitDiagnosis = () => {
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setSubmitted(true);

    const score = lab.diagnosisQuestions.filter(
      (q) => answers[q.id] === q.correctOptionId,
    ).length;

    if (score === lab.diagnosisQuestions.length) {
      setSolutionRevealed(true);
      onSolved({
        hintsUsed: hintsUnlocked,
        elapsedSeconds,
        perfectFirstTry: nextAttempts === 1 && hintsUnlocked === 0,
      });
      toast.success(
        `Case ${lab.id} solved!`,
        `3/3 correct in ${formatDuration(elapsedSeconds)} (${hintsUnlocked} hints used).`,
      );
    } else {
      toast.warning(
        `${score}/${lab.diagnosisQuestions.length} correct`,
        'Review the feedback below, re-check Datadog, and try again.',
      );
    }
  };

  return (
    <section
      aria-label="Active support ticket"
      data-testid="active-lab-workspace"
      className="space-y-4 rounded-lg border border-border border-l-2 border-l-danger-500 bg-bg-elevated p-4 sm:p-5"
    >
      {/* Ticket Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3.5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge intent="danger" dot size="sm" className="font-mono">
              LIVE · {lab.id}
            </Badge>
            <Badge intent={PRIORITY_INTENT[lab.priority]} size="sm" className="font-mono">
              {lab.priority}
            </Badge>
            <Badge
              intent={DIFFICULTY_INTENT[lab.difficulty]}
              size="sm"
              className="font-mono uppercase"
            >
              {lab.difficulty}
            </Badge>
            <span className="rounded border border-border bg-bg-sunken px-1.5 py-0.5 text-[11px] font-medium text-fg-muted">
              {lab.certification}
            </span>
            {alreadySolved ? (
              <Badge intent="success" size="sm">
                Previously solved
              </Badge>
            ) : null}
          </div>
          <h2 className="text-[16px] font-semibold tracking-tight text-fg">{lab.title}</h2>
          <p className="font-mono text-[11px] text-fg-muted">Reporter: {lab.reporter}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-md border border-border bg-bg-sunken px-2.5 py-1 font-mono text-[12px] tabular-nums text-fg">
            <Clock aria-hidden className="h-3.5 w-3.5 text-fg-muted" />
            <span data-testid="lab-elapsed-timer">{formatDuration(elapsedSeconds)}</span>
          </div>
          <Button
            variant="danger"
            size="sm"
            disabled={busy}
            data-testid="lab-stop-active"
            onClick={onStop}
          >
            <AlertOctagon aria-hidden className="mr-1.5 h-3.5 w-3.5" />
            End & Reset
          </Button>
        </div>
      </div>

      {/* 2-column desktop split: Left = Ticket + Datadog Launchpad + Hints, Right = Diagnosis */}
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-5">
          {/* Customer Report */}
          <div className="space-y-2 rounded-md border border-border bg-bg-sunken p-3.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-fg-muted">
              <ShieldAlert aria-hidden className="h-3.5 w-3.5 text-warning-500" />
              Customer Symptom Report
            </div>
            <p className="text-[13px] leading-relaxed text-fg">{lab.ticket}</p>
            <p className="border-t border-border pt-2 text-[12px] text-fg-muted">
              <span className="font-medium text-fg">Signal window:</span> {lab.expectedSignalWindow}
            </p>
            {lab.loadMultiplier ? (
              <p className="font-mono text-[11px] text-warning-500">
                Loadgen intensity multiplied {lab.loadMultiplier}x for this case (auto-restores on
                stop).
              </p>
            ) : null}
            {lab.requiresRestartToRecover ? (
              <Alert intent="warning">
                Memory recovery after stopping may require{' '}
                <code className="font-mono">docker compose restart booking-service</code>.
              </Alert>
            ) : null}
          </div>

          {/* Spoiler-Free Datadog Launchpad */}
          <div className="space-y-2 rounded-md border border-border bg-bg p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-fg-muted">
                Datadog Launchpad
              </h3>
              <span className="font-mono text-[11px] text-fg-muted">env:{ddEnv}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-2">
              {workspaceLinks.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-between gap-1 rounded border border-border bg-bg-elevated px-2.5 py-1.5 text-[12px] font-medium text-fg transition-colors hover:border-brand-500 hover:text-brand-500"
                >
                  <span className="truncate">{link.label}</span>
                  <ExternalLink aria-hidden className="h-3 w-3 shrink-0 text-fg-muted" />
                </a>
              ))}
            </div>
          </div>

          {/* Progressive Hints */}
          <div className="space-y-2 rounded-md border border-border bg-bg p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-fg-muted">
                <Lightbulb aria-hidden className="h-3.5 w-3.5 text-warning-500" />
                Hints ({hintsUnlocked}/{lab.hints.length})
              </h3>
              {hintsUnlocked < lab.hints.length ? (
                <button
                  type="button"
                  data-testid="lab-unlock-hint"
                  onClick={() => setHintsUnlocked((n) => Math.min(lab.hints.length, n + 1))}
                  className="inline-flex items-center gap-1 rounded border border-border bg-bg-elevated px-2 py-1 text-[11px] font-medium text-fg transition-colors hover:border-border-strong"
                >
                  <HelpCircle aria-hidden className="h-3 w-3" />
                  Unlock Hint {hintsUnlocked + 1}
                </button>
              ) : null}
            </div>

            {hintsUnlocked === 0 ? (
              <p className="text-[12px] text-fg-muted">
                Investigate in Datadog first. Unlock progressive hints if you get stuck.
              </p>
            ) : (
              <ol className="space-y-2 pt-1">
                {lab.hints.slice(0, hintsUnlocked).map((hint) => (
                  <li
                    key={hint.level}
                    data-testid={`lab-hint-${hint.level}`}
                    className="rounded border border-border bg-bg-elevated p-2.5 text-[12px]"
                  >
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-warning-500">
                      Hint {hint.level} · {hint.title}
                    </span>
                    <p className="mt-1 text-fg-muted">{hint.body}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Right column: Diagnosis & Certification Check */}
        <div className="space-y-4 rounded-md border border-border bg-bg p-4 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
            <h3 className="text-[14px] font-semibold text-fg">Diagnosis & Certification Check</h3>
            {submitted ? (
              <Badge
                intent={allCorrect ? 'success' : 'warning'}
                size="sm"
                className="font-mono tabular-nums"
              >
                {correctCount}/{lab.diagnosisQuestions.length} correct
              </Badge>
            ) : null}
          </div>

          <div className="space-y-4">
            {lab.diagnosisQuestions.map((question, idx) => {
              const chosen = answers[question.id];
              const isCorrect = submitted && chosen === question.correctOptionId;
              const isWrong = submitted && chosen !== question.correctOptionId;

              return (
                <fieldset key={question.id} className="space-y-1.5">
                  <legend className="text-[13px] font-medium text-fg">
                    <span className="mr-1.5 font-mono text-[11px] text-fg-muted">0{idx + 1}.</span>
                    {question.prompt}
                  </legend>
                  <div className="space-y-1">
                    {question.options.map((opt) => {
                      const selected = chosen === opt.id;
                      const showRight = submitted && opt.id === question.correctOptionId;
                      const showWrong = submitted && selected && opt.id !== question.correctOptionId;
                      return (
                        <label
                          key={opt.id}
                          className={cn(
                            'flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2 text-[13px] transition-colors',
                            showRight
                              ? 'border-success-500 bg-success-500/10 text-fg'
                              : showWrong
                                ? 'border-danger-500 bg-danger-500/10 text-fg'
                                : selected
                                  ? 'border-brand-500 bg-brand-500/10 text-fg'
                                  : 'border-border bg-bg-elevated text-fg-muted hover:border-border-strong hover:text-fg',
                          )}
                        >
                          <input
                            type="radio"
                            name={`lab-${lab.id}-${question.id}`}
                            value={opt.id}
                            checked={selected}
                            onChange={() => {
                              setAnswers((prev) => ({ ...prev, [question.id]: opt.id }));
                              if (submitted) setSubmitted(false);
                            }}
                            className="mt-0.5 accent-brand-500"
                          />
                          <span className="flex-1">{opt.label}</span>
                          {showRight ? (
                            <CheckCircle2
                              aria-hidden
                              className="h-4 w-4 shrink-0 text-success-500"
                            />
                          ) : null}
                          {showWrong ? (
                            <XCircle aria-hidden className="h-4 w-4 shrink-0 text-danger-500" />
                          ) : null}
                        </label>
                      );
                    })}
                  </div>

                  {isCorrect || isWrong ? (
                    <p
                      className={cn(
                        'rounded border px-2.5 py-1.5 text-[12px]',
                        isCorrect
                          ? 'border-success-500/30 bg-success-500/10 text-success-500'
                          : 'border-danger-500/30 bg-danger-500/10 text-danger-500',
                      )}
                    >
                      {question.explanation}
                    </p>
                  ) : null}
                </fieldset>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button
              variant="primary"
              size="sm"
              disabled={!allAnswered}
              data-testid="lab-submit-diagnosis"
              onClick={handleSubmitDiagnosis}
            >
              Submit Diagnosis
            </Button>

            {!solutionRevealed ? (
              <button
                type="button"
                data-testid="lab-reveal-solution"
                onClick={() => setSolutionRevealed(true)}
                className="px-2 py-1 text-[12px] font-medium text-fg-muted hover:text-fg"
              >
                Reveal Postmortem
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Full-Width Postmortem & Certification Debrief */}
      {solutionRevealed ? (
        <div
          data-testid="lab-postmortem"
          className="space-y-4 rounded-md border border-success-500/50 bg-bg-sunken p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-success-500">
              <CheckCircle2 aria-hidden className="h-4 w-4" />
              Postmortem & Datadog Certification Debrief
            </h3>
            <div className="flex items-center gap-2">
              <Button variant="primary" size="sm" disabled={busy} onClick={onNextRandom}>
                <Shuffle aria-hidden className="mr-1.5 h-3.5 w-3.5" />
                Next Mystery Case
              </Button>
              <Button variant="secondary" size="sm" disabled={busy} onClick={onStop}>
                Reset System
              </Button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 text-[13px]">
            <div className="space-y-3">
              <div>
                <h4 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-fg-muted">
                  Root Cause
                </h4>
                <p className="mt-1 text-fg">{lab.solution.summary}</p>
              </div>

              <div>
                <h4 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-fg-muted">
                  Production Remediation
                </h4>
                <p className="mt-1 text-fg-muted">{lab.solution.remediation}</p>
              </div>

              <div>
                <h4 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-fg-muted">
                  Injected Chaos Flags
                </h4>
                <dl className="mt-1 space-y-1 rounded border border-border bg-bg p-2.5 font-mono text-[11px] text-fg-muted">
                  {Object.entries(lab.flags).map(([name, value]) => (
                    <div key={name} className="flex justify-between gap-2">
                      <dt className="truncate">{name}</dt>
                      <dd className="shrink-0 text-fg">{JSON.stringify(value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <h4 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-fg-muted">
                  Datadog Investigation Walkthrough
                </h4>
                <ul className="mt-1.5 space-y-1.5">
                  {lab.solution.walkthrough.map((step) => {
                    const href = datadogLink(step, env.ddSite, ddEnv);
                    return (
                      <li key={`${step.place}-${step.look}`} className="text-fg-muted">
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-brand-500 hover:underline"
                          >
                            {step.place}
                            <ExternalLink aria-hidden className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="font-medium text-fg">{step.place}</span>
                        )}
                        {' — '}
                        {step.look}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div>
                <h4 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-fg-muted">
                  Certification Objectives Practiced
                </h4>
                <ul className="mt-1.5 space-y-1 text-fg-muted">
                  {lab.solution.certObjectives.map((obj) => (
                    <li key={obj} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-500" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
