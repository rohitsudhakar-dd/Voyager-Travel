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
  Lightbulb,
  Play,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Sparkles,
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
import { Alert, Badge, Button, Card, CardBody, Skeleton } from '@/components/ui';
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
  const trackReadiness = useMemo(
    () => computeTrackReadiness(labs, progress),
    [labs, progress],
  );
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-heading-lg">Datadog Support & Certification Lab</h1>
          <p className="mt-1 max-w-3xl text-body-sm text-fg-muted">
            Practice real Datadog tech support troubleshooting across APM, Logs, RUM, Database
            Monitoring, Data Streams, Continuous Profiler, Infrastructure, and LLM Observability.
            Starting a case injects real faults into Voyager (env{' '}
            <span className="font-mono text-fg">{ddEnv}</span>) so you can diagnose live signals in
            Datadog and prepare for all Datadog certifications.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setBlindMode((prev) => !prev)}
            data-testid="lab-blind-toggle"
          >
            {blindMode ? (
              <>
                <EyeOff aria-hidden className="mr-1.5 h-4 w-4" />
                Blind mode: ON
              </>
            ) : (
              <>
                <Eye aria-hidden className="mr-1.5 h-4 w-4" />
                Blind mode: OFF
              </>
            )}
          </Button>
        </div>
      </div>

      {labsQuery.isError ? (
        <Alert intent="danger" title="Could not load support lab cases">
          {errorMessage(labsQuery.error)}
        </Alert>
      ) : null}

      {/* Certification Readiness Tracker */}
      {!labsQuery.isPending && labs.length > 0 ? (
        <Card variant="elevated" data-testid="lab-cert-readiness">
          <CardBody className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-heading-sm">
                  <Award aria-hidden className="h-4 w-4 text-brand-500" />
                  Certification Readiness
                </span>
                <Badge intent={solvedCount === labs.length ? 'success' : 'brand'} className="font-mono">
                  {solvedCount} / {labs.length} cases solved
                </Badge>
                <div className="flex items-center gap-1.5">
                  {difficultySummary.map((item) => (
                    <Badge
                      key={item.difficulty}
                      intent={DIFFICULTY_INTENT[item.difficulty]}
                      size="sm"
                      className="font-mono uppercase"
                    >
                      {item.difficulty}: {item.solved}/{item.total}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {solvedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      clearLabProgress();
                      setProgress({});
                      toast.info('Lab progress cleared');
                    }}
                    className="inline-flex items-center gap-1 text-caption text-fg-muted hover:text-fg"
                  >
                    <RotateCcw aria-hidden className="h-3.5 w-3.5" />
                    Reset progress
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setShowCertBoard((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-body-sm text-fg-muted hover:text-fg"
                >
                  {showCertBoard ? (
                    <>
                      Hide tracks <ChevronUp aria-hidden className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      Show tracks <ChevronDown aria-hidden className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {showCertBoard ? (
              <div className="grid gap-2.5 pt-1 sm:grid-cols-2 xl:grid-cols-3">
                {trackReadiness.map((item) => (
                  <div
                    key={item.track}
                    className="rounded-md border border-border bg-bg-sunken p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-body-sm">
                      <span className="truncate font-medium text-fg">{item.track}</span>
                      <span className="shrink-0 font-mono text-caption text-fg-muted">
                        {item.solved}/{item.total} ({item.percent}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          item.percent === 100 ? 'bg-success-500' : 'bg-brand-500',
                        )}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </CardBody>
        </Card>
      ) : null}

      {/* Mystery Case Launcher Bar */}
      <Card variant="flat" className="border border-brand-500/40 bg-bg-elevated">
        <CardBody className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-heading-sm">
              <Sparkles aria-hidden className="h-4 w-4 text-brand-500" />
              Simulate a Random Support Ticket
            </h2>
            <p className="text-body-sm text-fg-muted">
              Let Voyager break something real using your current filters below, then troubleshoot it
              blind in Datadog.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              loading={startRandom.isPending}
              disabled={busy || labs.length === 0}
              data-testid="lab-start-random"
              onClick={handleStartRandom}
            >
              <Shuffle aria-hidden className="mr-1.5 h-4 w-4" />
              Break Something for Me
              {difficultyFilter !== 'all' ? ` (${difficultyFilter})` : ''}
            </Button>

            {activeLab ? (
              <Button
                variant="danger"
                loading={stopLab.isPending}
                disabled={busy}
                data-testid="lab-stop-top"
                onClick={handleStopLab}
              >
                <AlertOctagon aria-hidden className="mr-1.5 h-4 w-4" />
                End Case & Reset
              </Button>
            ) : null}
          </div>
        </CardBody>
      </Card>

      {/* Active Ticket Workspace */}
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

      {/* Filter Bar & Case Queue */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-heading-md">Support Case Queue ({filteredLabs.length})</h2>

          <div className="flex flex-wrap items-center gap-2">
            {/* Difficulty segmented pills */}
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
                    'px-2.5 py-1.5 text-caption font-medium capitalize',
                    difficultyFilter === level
                      ? 'bg-brand-600 text-white'
                      : 'text-fg-muted hover:bg-bg-sunken hover:text-fg',
                  )}
                >
                  {level}
                </button>
              ))}
            </div>

            {/* Certification track select */}
            <select
              aria-label="Filter by Datadog certification track"
              data-testid="lab-filter-track"
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value)}
              className="rounded-md border border-border bg-bg-elevated px-2.5 py-1.5 text-caption text-fg"
            >
              <option value="all">All certification tracks</option>
              {tracks.map((track) => (
                <option key={track} value={track}>
                  {track}
                </option>
              ))}
            </select>

            {/* Solved status filter */}
            <select
              aria-label="Filter by completion status"
              data-testid="lab-filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'unsolved' | 'solved')}
              className="rounded-md border border-border bg-bg-elevated px-2.5 py-1.5 text-caption text-fg"
            >
              <option value="all">All statuses</option>
              <option value="unsolved">Unsolved only</option>
              <option value="solved">Solved only</option>
            </select>
          </div>
        </div>

        {labsQuery.isPending ? (
          <div className="grid gap-3 xl:grid-cols-2">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} shape="rect" className="h-44" />
            ))}
          </div>
        ) : filteredLabs.length === 0 ? (
          <Alert intent="info" title="No cases match these filters">
            Try clearing your difficulty, track, or status filter to see more cases.
          </Alert>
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
                    'flex flex-col gap-3 rounded-lg border bg-bg-elevated p-4',
                    isActive
                      ? 'border-danger-500 ring-1 ring-danger-500/40'
                      : record
                        ? 'border-success-500/50'
                        : 'border-border',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge intent={isActive ? 'danger' : 'neutral'} className="font-mono">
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
                    <Badge intent="brand" size="sm">
                      {item.certification}
                    </Badge>
                    {record ? (
                      <span className="ml-auto inline-flex items-center gap-1 text-caption font-medium text-success-500">
                        <CheckCircle2 aria-hidden className="h-3.5 w-3.5" />
                        Solved ({formatDuration(record.elapsedSeconds)})
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <h3 className="text-heading-sm text-fg">{item.title}</h3>
                    <p className="mt-1 line-clamp-2 text-body-sm text-fg-muted">{item.ticket}</p>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {item.products.map((product) => (
                      <span
                        key={product}
                        className="rounded bg-bg-sunken px-1.5 py-0.5 font-mono text-[11px] text-fg-muted"
                      >
                        {product}
                      </span>
                    ))}
                  </div>

                  {!blindMode ? (
                    <dl className="space-y-0.5 rounded bg-bg-sunken p-2 font-mono text-caption text-fg-muted">
                      {Object.entries(item.flags).map(([name, val]) => (
                        <div key={name} className="flex justify-between gap-2">
                          <dt className="truncate">{name}</dt>
                          <dd className="shrink-0 text-fg">{JSON.stringify(val)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}

                  <div className="mt-auto flex items-center gap-2 pt-1">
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
      className="space-y-4 rounded-xl border-2 border-danger-500/80 bg-bg-elevated p-4 sm:p-5"
    >
      {/* Ticket Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge intent="danger" dot className="font-mono">
              LIVE INCIDENT · {lab.id}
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
            <Badge intent="brand" size="sm">
              {lab.certification}
            </Badge>
            {alreadySolved ? (
              <Badge intent="success" size="sm">
                Previously solved
              </Badge>
            ) : null}
          </div>
          <h2 className="text-heading-md text-fg">{lab.title}</h2>
          <p className="text-caption text-fg-muted">Reported by: {lab.reporter}</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-md border border-border bg-bg-sunken px-2.5 py-1.5 font-mono text-mono-sm text-fg">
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
            End Case & Reset
          </Button>
        </div>
      </div>

      {/* Customer Symptom Report */}
      <div className="space-y-2 rounded-lg border border-border bg-bg-sunken p-3.5">
        <div className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-fg-muted">
          <ShieldAlert aria-hidden className="h-3.5 w-3.5 text-warning-500" />
          Customer Ticket Description
        </div>
        <p className="text-body-sm leading-relaxed text-fg">{lab.ticket}</p>
        <p className="text-caption text-fg-muted">
          <span className="font-semibold text-fg">Signal timing:</span> {lab.expectedSignalWindow}
        </p>
        {lab.loadMultiplier ? (
          <p className="text-caption text-warning-500">
            Load generator intensity was automatically multiplied by {lab.loadMultiplier}x for this
            incident (restored when you end the case).
          </p>
        ) : null}
        {lab.requiresRestartToRecover ? (
          <Alert intent="warning">
            Note: Full memory recovery after ending this case may require running{' '}
            <code className="font-mono">docker compose restart booking-service</code>.
          </Alert>
        ) : null}
      </div>

      {/* Spoiler-Free Datadog Launchpad */}
      <div className="space-y-2">
        <h3 className="text-body-sm font-semibold text-fg">
          Investigate in Datadog (env <span className="font-mono">{ddEnv}</span>)
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {workspaceLinks.map((link) => (
            <a
              key={link.id}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-border bg-bg-sunken px-2.5 py-1 text-caption font-medium text-fg hover:border-brand-500 hover:text-brand-500"
            >
              {link.label}
              <ExternalLink aria-hidden className="h-3 w-3" />
            </a>
          ))}
        </div>
      </div>

      {/* Progressive Hints */}
      <div className="space-y-2 rounded-lg border border-border bg-bg p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-body-sm font-semibold text-fg">
            <Lightbulb aria-hidden className="h-4 w-4 text-warning-500" />
            Troubleshooting Hints ({hintsUnlocked} / {lab.hints.length} unlocked)
          </h3>
          {hintsUnlocked < lab.hints.length ? (
            <Button
              variant="secondary"
              size="sm"
              data-testid="lab-unlock-hint"
              onClick={() => setHintsUnlocked((n) => Math.min(lab.hints.length, n + 1))}
            >
              <HelpCircle aria-hidden className="mr-1.5 h-3.5 w-3.5" />
              Unlock Hint {hintsUnlocked + 1}
            </Button>
          ) : null}
        </div>

        {hintsUnlocked === 0 ? (
          <p className="text-caption text-fg-muted">
            Try diagnosing in Datadog first! Unlock progressive hints if you get stuck.
          </p>
        ) : (
          <ol className="space-y-2 pt-1">
            {lab.hints.slice(0, hintsUnlocked).map((hint) => (
              <li
                key={hint.level}
                data-testid={`lab-hint-${hint.level}`}
                className="rounded-md border border-border bg-bg-elevated p-2.5 text-body-sm"
              >
                <span className="font-mono text-caption font-semibold text-warning-500">
                  HINT {hint.level} · {hint.title}
                </span>
                <p className="mt-0.5 text-fg-muted">{hint.body}</p>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Interactive Diagnosis & Cert Check */}
      <div className="space-y-4 rounded-lg border border-border bg-bg p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-body-sm font-semibold text-fg">
            Submit Your Diagnosis & Certification Check
          </h3>
          {submitted ? (
            <Badge intent={allCorrect ? 'success' : 'warning'} className="font-mono">
              Score: {correctCount} / {lab.diagnosisQuestions.length}
            </Badge>
          ) : null}
        </div>

        <div className="space-y-4">
          {lab.diagnosisQuestions.map((question, idx) => {
            const chosen = answers[question.id];
            const isCorrect = submitted && chosen === question.correctOptionId;
            const isWrong = submitted && chosen !== question.correctOptionId;

            return (
              <fieldset key={question.id} className="space-y-2">
                <legend className="text-body-sm font-medium text-fg">
                  {idx + 1}. {question.prompt}
                </legend>
                <div className="space-y-1.5">
                  {question.options.map((opt) => {
                    const selected = chosen === opt.id;
                    const showRight = submitted && opt.id === question.correctOptionId;
                    const showWrong = submitted && selected && opt.id !== question.correctOptionId;
                    return (
                      <label
                        key={opt.id}
                        className={cn(
                          'flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 text-body-sm transition-colors',
                          showRight
                            ? 'border-success-500 bg-success-500/10 text-fg'
                            : showWrong
                              ? 'border-danger-500 bg-danger-500/10 text-fg'
                              : selected
                                ? 'border-brand-500 bg-brand-500/10 text-fg'
                                : 'border-border bg-bg-elevated text-fg-muted hover:border-fg-subtle hover:text-fg',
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
                          <CheckCircle2 aria-hidden className="h-4 w-4 shrink-0 text-success-500" />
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
                      'rounded px-2.5 py-1.5 text-caption',
                      isCorrect
                        ? 'bg-success-500/10 text-success-500'
                        : 'bg-danger-500/10 text-danger-500',
                    )}
                  >
                    {question.explanation}
                  </p>
                ) : null}
              </fieldset>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            variant="primary"
            disabled={!allAnswered}
            data-testid="lab-submit-diagnosis"
            onClick={handleSubmitDiagnosis}
          >
            Submit Diagnosis
          </Button>

          {!solutionRevealed ? (
            <Button
              variant="ghost"
              size="sm"
              data-testid="lab-reveal-solution"
              onClick={() => setSolutionRevealed(true)}
            >
              I'm stuck — Reveal Postmortem
            </Button>
          ) : null}
        </div>
      </div>

      {/* Postmortem & Datadog Certification Debrief */}
      {solutionRevealed ? (
        <div
          data-testid="lab-postmortem"
          className="space-y-4 rounded-lg border border-success-500/60 bg-bg-sunken p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-heading-sm text-success-500">
              <CheckCircle2 aria-hidden className="h-4 w-4" />
              Postmortem & Datadog Certification Debrief
            </h3>
            <div className="flex items-center gap-2">
              <Button variant="primary" size="sm" disabled={busy} onClick={onNextRandom}>
                <Shuffle aria-hidden className="mr-1.5 h-3.5 w-3.5" />
                Next Mystery Case
              </Button>
              <Button variant="secondary" size="sm" disabled={busy} onClick={onStop}>
                Reset System to Normal
              </Button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2 text-body-sm">
              <h4 className="font-semibold text-fg">Root Cause</h4>
              <p className="text-fg-muted">{lab.solution.summary}</p>

              <h4 className="pt-1 font-semibold text-fg">Production Remediation</h4>
              <p className="text-fg-muted">{lab.solution.remediation}</p>

              <h4 className="pt-1 font-semibold text-fg">Injected Chaos Flags</h4>
              <dl className="space-y-1 rounded border border-border bg-bg p-2.5 font-mono text-caption text-fg-muted">
                {Object.entries(lab.flags).map(([name, value]) => (
                  <div key={name} className="flex justify-between gap-2">
                    <dt className="truncate">{name}</dt>
                    <dd className="shrink-0 text-fg">{JSON.stringify(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="space-y-3 text-body-sm">
              <div>
                <h4 className="font-semibold text-fg">Datadog Investigation Walkthrough</h4>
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
                <h4 className="font-semibold text-fg">Certification Exam Objectives Practiced</h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-fg-muted">
                  {lab.solution.certObjectives.map((obj) => (
                    <li key={obj}>{obj}</li>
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
