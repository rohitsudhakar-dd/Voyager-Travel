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
    default:
      return null;
  }
}
