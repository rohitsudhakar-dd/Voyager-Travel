import type { ScenarioLook } from '@voyager/shared-schemas';

/** The web app's origin for a DD_SITE: the three bare-domain sites live under `app.`. */
export function datadogOrigin(site: string): string {
  const host = site.trim().replace(/^https?:\/\//, '').replace(/\/$/, '') || 'datadoghq.com';
  const bare = ['datadoghq.com', 'datadoghq.eu', 'ddog-gov.com'];
  return `https://${bare.includes(host) ? `app.${host}` : host}`;
}

/** A link into Datadog for one "where to look" entry, scoped to `env`; null when it has no target. */
export function datadogLink(look: ScenarioLook, site: string, env: string): string | null {
  if (!look.kind) return null;
  const origin = datadogOrigin(site);
  const scoped = encodeURIComponent(`${look.query ?? ''} env:${env}`.trim());
  const search = encodeURIComponent(look.query ?? '');

  switch (look.kind) {
    case 'logs':
      return `${origin}/logs?query=${scoped}`;
    case 'traces':
      return `${origin}/apm/traces?query=${scoped}`;
    case 'errors':
      return `${origin}/error-tracking?query=${scoped}`;
    case 'rum':
      return `${origin}/rum/sessions?query=${scoped}`;
    case 'apm':
      return `${origin}/apm/map?env=${encodeURIComponent(env)}`;
    case 'monitors':
      return `${origin}/monitors/manage?q=${search}`;
    case 'dashboards':
      return `${origin}/dashboard/lists?q=${search}`;
    case 'dbm':
      return `${origin}/databases/list`;
    case 'dsm':
      return `${origin}/data-streams`;
    case 'profiler':
      return `${origin}/profiling/explorer?query=${scoped}`;
    case 'llm':
      return `${origin}/llm/traces`;
    case 'infra':
      return `${origin}/containers`;
    default:
      return null;
  }
}

export interface DatadogWorkspaceShortcut {
  id: string;
  label: string;
  href: string;
}

/** Spoiler-free launchpad links scoped only to `env` for hands-on troubleshooting. */
export function datadogWorkspaceLinks(site: string, env: string): DatadogWorkspaceShortcut[] {
  const origin = datadogOrigin(site);
  const envQuery = encodeURIComponent(`env:${env}`);
  return [
    { id: 'dashboards', label: 'Dashboards', href: `${origin}/dashboard/lists?q=Voyager` },
    { id: 'monitors', label: 'Monitors', href: `${origin}/monitors/manage?q=Voyager` },
    { id: 'traces', label: 'APM Traces', href: `${origin}/apm/traces?query=${envQuery}` },
    { id: 'service-map', label: 'Service Map', href: `${origin}/apm/map?env=${encodeURIComponent(env)}` },
    { id: 'logs', label: 'Log Explorer', href: `${origin}/logs?query=${envQuery}` },
    { id: 'errors', label: 'Error Tracking', href: `${origin}/error-tracking?query=${envQuery}` },
    { id: 'rum', label: 'RUM Sessions', href: `${origin}/rum/sessions?query=${envQuery}` },
    { id: 'dbm', label: 'Database Monitoring', href: `${origin}/databases/list` },
    { id: 'dsm', label: 'Data Streams', href: `${origin}/data-streams` },
    { id: 'profiler', label: 'Profiler', href: `${origin}/profiling/explorer?query=${envQuery}` },
    { id: 'llm', label: 'LLM Observability', href: `${origin}/llm/traces` },
    { id: 'infra', label: 'Containers', href: `${origin}/containers` },
  ];
}
