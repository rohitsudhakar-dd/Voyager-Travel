import {
  Activity,
  Database,
  FlaskConical,
  Gauge,
  GraduationCap,
  Layers,
  Lock,
  Terminal,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminSecret, clearAdminSecret, setAdminSecret } from '@/api/tokens';
import { useAdminStatus, useChaosCatalog } from '@/api/hooks/admin';
import { Badge, Button, Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import { ChaosPanel } from './ChaosPanel';
import { DataPanel } from './DataPanel';
import { LabPanel } from './LabPanel';
import { LoadPanel } from './LoadPanel';
import { ScenarioPanel } from './ScenarioPanel';
import { StatusPanel } from './StatusPanel';

const SECTIONS = [
  { id: 'lab', label: 'Support Lab', icon: GraduationCap, group: 'Training', shortcut: '1' },
  { id: 'chaos', label: 'Chaos Flags', icon: FlaskConical, group: 'Control Plane', shortcut: '2' },
  { id: 'scenarios', label: 'Scenarios', icon: Layers, group: 'Control Plane', shortcut: '3' },
  { id: 'load', label: 'Load Gen', icon: Gauge, group: 'Control Plane', shortcut: '4' },
  { id: 'status', label: 'System Status', icon: Activity, group: 'Observability', shortcut: '5' },
  { id: 'data', label: 'Data & Meta', icon: Database, group: 'Observability', shortcut: '6' },
] as const;

const GROUPS = ['Training', 'Control Plane', 'Observability'] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

/**
 * The Ops console (04-STYLING.md § 5). Sections are a query parameter rather
 * than nested routes, so the RUM view name stays `/admin` -- the view-naming
 * rule in 06-USER-FLOWS.md § 2.
 */
export default function AdminPage() {
  const [authorised, setAuthorised] = useState(() => Boolean(adminSecret()));

  // The ops theme is applied to the document, not a wrapper, so portalled
  // modals and toasts inherit it too.
  useEffect(() => {
    const previous = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = 'ops';
    return () => {
      document.documentElement.dataset.theme = previous ?? 'light';
    };
  }, []);

  if (!authorised) return <SecretGate onAuthorised={() => setAuthorised(true)} />;
  return <Console onSignOut={() => setAuthorised(false)} />;
}

function SecretGate({ onAuthorised }: { onAuthorised: () => void }) {
  const [secret, setSecret] = useState('');

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-4 text-fg">
      <div className="w-full max-w-sm rounded-lg border border-border bg-bg-elevated p-6">
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!secret.trim()) return;
            setAdminSecret(secret.trim());
            onAuthorised();
          }}
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded border border-border bg-bg-sunken px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-fg-muted">
              <Terminal aria-hidden className="h-3 w-3 text-brand-500" />
              voyager / ops
            </div>
            <h1 className="text-heading-lg tracking-tight text-fg">Control Plane Access</h1>
            <p className="text-body-sm text-fg-muted">
              Authenticate with the shared <code className="font-mono text-fg">ADMIN_SECRET</code>.
              Held in session storage for this tab only.
            </p>
          </div>
          <Input
            label="Admin secret"
            type="password"
            autoComplete="off"
            autoFocus
            value={secret}
            data-testid="admin-secret"
            data-dd-privacy="mask"
            onChange={(event) => setSecret(event.target.value)}
          />
          <Button type="submit" fullWidth data-testid="admin-secret-submit">
            Unlock Console
          </Button>
        </form>
      </div>
    </main>
  );
}

function Console({ onSignOut }: { onSignOut: () => void }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawSection = searchParams.get('section') ?? 'lab';
  const section: SectionId = SECTIONS.some((s) => s.id === rawSection)
    ? (rawSection as SectionId)
    : 'lab';

  const status = useAdminStatus(true);
  const chaos = useChaosCatalog(true);

  const reportedFlags = (status.data as { activeFlags?: string[] } | undefined)?.activeFlags;
  const activeLabId = (status.data as { activeLabId?: string | null } | undefined)?.activeLabId;
  const activeCount =
    status.data?.activeFlagCount ?? reportedFlags?.length ?? chaos.data?.activeFlags?.length ?? 0;

  const activeSectionMeta = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];

  // Linear-style keyboard navigation (keys 1-6 switch panels when not typing).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const match = SECTIONS.find((item) => item.shortcut === event.key);
      if (match) {
        event.preventDefault();
        setSearchParams({ section: match.id }, { replace: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchParams]);

  return (
    <div className="min-h-screen bg-bg text-fg antialiased">
      {/* Top command bar — flat 1px hairline border, breadcrumb + mono telemetry */}
      <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-border bg-bg-elevated px-4">
        <div className="flex items-center gap-2 font-mono text-[13px]">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-border bg-bg-sunken text-[11px] font-semibold text-brand-500">
            V
          </span>
          <span className="font-semibold tracking-tight text-fg">voyager</span>
          <span aria-hidden className="text-fg-subtle">
            /
          </span>
          <span className="text-fg-muted">{activeSectionMeta.label}</span>
        </div>

        <div className="ml-2 hidden items-center gap-1.5 font-mono text-[11px] text-fg-muted sm:flex">
          <span
            data-testid="admin-env"
            className="rounded border border-border bg-bg-sunken px-1.5 py-0.5 text-fg"
          >
            env:{status.data?.env ?? '—'}
          </span>
          <span
            data-testid="admin-version"
            className="rounded border border-border bg-bg-sunken px-1.5 py-0.5"
          >
            {status.data?.version ?? '—'}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2.5">
          {activeLabId ? (
            <Badge
              intent="warning"
              dot
              data-testid="active-lab-badge"
              className="whitespace-nowrap font-mono text-[11px]"
            >
              ACTIVE LAB · {activeLabId}
            </Badge>
          ) : (
            <Badge
              intent={activeCount > 0 ? 'danger' : 'neutral'}
              dot
              data-testid="active-chaos-count"
              className="whitespace-nowrap font-mono text-[11px] tabular-nums"
            >
              {activeCount} chaos {activeCount === 1 ? 'flag' : 'flags'}
            </Badge>
          )}

          <button
            type="button"
            data-testid="admin-lock"
            onClick={() => {
              clearAdminSecret();
              onSignOut();
            }}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-bg-sunken px-2.5 py-1 text-[12px] font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
          >
            <Lock aria-hidden className="h-3 w-3" />
            Lock
          </button>
        </div>
      </header>

      <div className="flex flex-col md:flex-row">
        {/* Sidebar rail — 220px desktop, compact horizontal strip on mobile */}
        <nav
          aria-label="Ops sections"
          className="sticky top-12 z-20 shrink-0 border-b border-border bg-bg-sunken md:h-[calc(100vh-3rem)] md:w-[220px] md:border-b-0 md:border-r"
        >
          {/* Mobile horizontal nav */}
          <ul className="flex gap-1 overflow-x-auto p-2 md:hidden">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const current = section === item.id;
              return (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    aria-current={current ? 'page' : undefined}
                    onClick={() => setSearchParams({ section: item.id }, { replace: true })}
                    className={cn(
                      'flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1.5 text-[12px] font-medium transition-colors',
                      current
                        ? 'border border-border-strong bg-bg-elevated text-fg'
                        : 'text-fg-muted hover:bg-bg-elevated hover:text-fg',
                    )}
                  >
                    <Icon aria-hidden className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Desktop grouped rail with kbd hints */}
          <div className="hidden h-full flex-col justify-between p-3 md:flex">
            <div className="space-y-5">
              {GROUPS.map((group) => (
                <div key={group} className="space-y-1">
                  <div className="px-2 font-mono text-[10px] font-medium uppercase tracking-widest text-fg-muted/70">
                    {group}
                  </div>
                  <ul className="space-y-0.5">
                    {SECTIONS.filter((item) => item.group === group).map((item) => {
                      const Icon = item.icon;
                      const current = section === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            aria-current={current ? 'page' : undefined}
                            data-testid={`admin-nav-${item.id}`}
                            onClick={() => setSearchParams({ section: item.id }, { replace: true })}
                            className={cn(
                              'group relative flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium transition-colors',
                              current
                                ? 'bg-bg-elevated text-fg ring-1 ring-inset ring-border'
                                : 'text-fg-muted hover:bg-bg-elevated/60 hover:text-fg',
                            )}
                          >
                            {current ? (
                              <span
                                aria-hidden
                                className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r bg-brand-500"
                              />
                            ) : null}
                            <Icon
                              aria-hidden
                              className={cn(
                                'h-3.5 w-3.5 shrink-0',
                                current ? 'text-brand-500' : 'text-fg-muted group-hover:text-fg',
                              )}
                            />
                            <span className="truncate">{item.label}</span>
                            <kbd className="ml-auto rounded border border-border bg-bg px-1 py-0.5 font-mono text-[10px] leading-none text-fg-muted">
                              {item.shortcut}
                            </kbd>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-3 font-mono text-[11px] text-fg-muted">
              <div className="flex items-center justify-between">
                <span>Switch view</span>
                <span className="flex items-center gap-0.5">
                  <kbd className="rounded border border-border bg-bg px-1 py-0.5 text-[10px]">
                    1
                  </kbd>
                  <span>–</span>
                  <kbd className="rounded border border-border bg-bg px-1 py-0.5 text-[10px]">
                    6
                  </kbd>
                </span>
              </div>
            </div>
          </div>
        </nav>

        <main className="min-w-0 flex-1 p-5 lg:p-6">
          <div className="mx-auto max-w-[1360px]">
            {section === 'lab' ? <LabPanel /> : null}
            {section === 'chaos' ? <ChaosPanel /> : null}
            {section === 'scenarios' ? <ScenarioPanel /> : null}
            {section === 'load' ? <LoadPanel /> : null}
            {section === 'status' ? <StatusPanel /> : null}
            {section === 'data' ? <DataPanel /> : null}
          </div>
        </main>
      </div>
    </div>
  );
}
