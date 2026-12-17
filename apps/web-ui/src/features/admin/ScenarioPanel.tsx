import type { Scenario } from '@voyager/shared-schemas';
import { AlertOctagon, ExternalLink } from 'lucide-react';
import {
  useAdminStatus,
  useApplyScenario,
  useResetChaos,
  useRevertScenario,
  useScenarios,
} from '@/api/hooks/admin';
import { errorMessage } from '@/api/errors';
import { Alert, Badge, Button, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { env } from '@/lib/env';
import { toast } from '@/store/toasts';
import { datadogLink } from './datadogLinks';

/** 04-STYLING.md § 5.2. */
export function ScenarioPanel() {
  const scenarios = useScenarios(true);
  const status = useAdminStatus(true);
  const apply = useApplyScenario();
  const revert = useRevertScenario();
  const reset = useResetChaos();

  // The env the gateway reports is the one on every span and log line; the
  // build-time value is only a fallback.
  const ddEnv = (status.data as { gateway?: { env?: string } } | undefined)?.gateway?.env ?? env.ddEnv;
  const list = scenarios.data?.scenarios ?? [];
  const active = list.find((scenario) => scenario.active);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-fg">Scenarios</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-fg-muted">
            Normal traffic runs continuously in the background. Applying a scenario clears whatever
            was active first (<span className="font-mono text-fg">env:{ddEnv}</span>). Signals
            appear in 1–2 min; monitors evaluate in 5–10 min.
          </p>
        </div>

        {/* Always visible, quick-reach reset */}
        <button
          type="button"
          disabled={reset.isPending}
          data-testid="reset-all-chaos"
          onClick={() =>
            reset.mutate(undefined, {
              onSuccess: () => toast.success('All chaos cleared'),
              onError: (error) => toast.danger('Reset failed', errorMessage(error)),
            })
          }
          className="inline-flex items-center gap-1.5 rounded-md bg-danger-500 px-3.5 py-2 text-[12px] font-semibold uppercase tracking-wide text-white transition-colors hover:bg-danger-700 disabled:opacity-60"
        >
          <AlertOctagon aria-hidden className="h-4 w-4" />
          Reset all chaos
        </button>
      </div>

      {active ? (
        <Alert intent="warning" title={`Running now: ${active.id} — ${active.title}`}>
          {active.expect ?? active.story}
        </Alert>
      ) : null}

      {scenarios.isError ? (
        <Alert intent="danger" title="Could not load scenarios">
          {errorMessage(scenarios.error)}
        </Alert>
      ) : null}

      {scenarios.isPending ? (
        <div className="grid gap-3 xl:grid-cols-2">
          {Array.from({ length: 10 }, (_, index) => (
            <Skeleton key={index} shape="rect" className="h-48" />
          ))}
        </div>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {list.map((scenario) => (
            <ScenarioCard
              key={scenario.id}
              scenario={scenario}
              ddEnv={ddEnv}
              busy={apply.isPending || revert.isPending}
              onApply={() =>
                apply.mutate(scenario.id, {
                  onSuccess: () =>
                    scenario.baseline
                      ? toast.success('Back to normal traffic')
                      : toast.warning(`${scenario.id} applied`, scenario.expect ?? scenario.blastRadius),
                  onError: (error) => toast.danger('Apply failed', errorMessage(error)),
                })
              }
              onRevert={() =>
                revert.mutate(scenario.id, {
                  onSuccess: () => toast.success(`${scenario.id} reverted`),
                  onError: (error) => toast.danger('Revert failed', errorMessage(error)),
                })
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ScenarioCard({
  scenario,
  ddEnv,
  busy,
  onApply,
  onRevert,
}: {
  scenario: Scenario;
  ddEnv: string;
  busy: boolean;
  onApply: () => void;
  onRevert: () => void;
}) {
  const flags = Object.entries(scenario.flags ?? {});

  return (
    <li
      data-testid={`scenario-${scenario.id}`}
      data-active={scenario.active}
      className={cn(
        'flex flex-col gap-3 rounded-lg border bg-bg-elevated p-4',
        scenario.active ? 'border-danger-500' : scenario.baseline ? 'border-success-500' : 'border-border',
      )}
    >
      <div className="flex items-start gap-3">
        <Badge
          intent={scenario.active ? 'danger' : scenario.baseline ? 'success' : 'brand'}
          className="font-mono"
        >
          {scenario.id}
        </Badge>
        <h2 className="text-heading-sm">{scenario.title}</h2>
      </div>

      <p className="text-body-sm text-fg-muted">{scenario.story}</p>

      {scenario.expect ? (
        <div className="text-body-sm">
          <h3 className="font-semibold">What you'll see</h3>
          <p className="text-fg-muted">{scenario.expect}</p>
        </div>
      ) : null}

      {scenario.whereToLook && scenario.whereToLook.length > 0 ? (
        <div className="text-body-sm">
          <h3 className="font-semibold">Where to look</h3>
          <ul className="mt-1 space-y-1">
            {scenario.whereToLook.map((look) => {
              const href = datadogLink(look, env.ddSite, ddEnv);
              return (
                <li key={`${look.place}-${look.look}`} className="text-fg-muted">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                    >
                      {look.place}
                      <ExternalLink aria-hidden className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="font-medium text-fg">{look.place}</span>
                  )}
                  {' — '}
                  {look.look}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {scenario.caveat ? <Alert intent="info">{scenario.caveat}</Alert> : null}

      {flags.length > 0 ? (
        <dl className="space-y-1 font-mono text-mono-sm text-fg-muted">
          {flags.map(([name, value]) => (
            <div key={name} className="flex gap-2">
              <dt className="truncate">{name}</dt>
              <dd className="ml-auto shrink-0 text-fg">{JSON.stringify(value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <p className="text-body-sm">
        <span className="text-fg-muted">Products: </span>
        {scenario.blastRadius}
      </p>

      {scenario.active && scenario.requiresRestartToRevert ? (
        <Alert intent="warning">
          Reverting this one needs a single-service restart; the flag alone will not undo it.
        </Alert>
      ) : null}

      <Button
        variant={scenario.active || scenario.baseline ? 'secondary' : 'primary'}
        loading={busy}
        fullWidth
        data-testid={`scenario-${scenario.id}-action`}
        onClick={scenario.active ? onRevert : onApply}
        className="mt-auto"
      >
        {scenario.baseline ? 'Return to normal' : scenario.active ? 'Revert' : 'Apply'}
      </Button>
    </li>
  );
}
