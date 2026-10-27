import { describe, expect, it } from 'vitest';
import { datadogLink, datadogOrigin } from './datadogLinks';

describe('datadogOrigin', () => {
  it('puts the bare-domain sites under app.', () => {
    expect(datadogOrigin('datadoghq.com')).toBe('https://app.datadoghq.com');
    expect(datadogOrigin('datadoghq.eu')).toBe('https://app.datadoghq.eu');
  });

  it('uses regional sites as they are', () => {
    expect(datadogOrigin('us5.datadoghq.com')).toBe('https://us5.datadoghq.com');
  });
});

describe('datadogLink', () => {
  it('scopes log and trace searches to the env', () => {
    const link = datadogLink(
      { place: 'Logs', look: '', kind: 'logs', query: 'service:voyager-gateway status:error' },
      'datadoghq.com',
      'prod',
    );
    expect(link).toBe(
      `https://app.datadoghq.com/logs?query=${encodeURIComponent('service:voyager-gateway status:error env:prod')}`,
    );
  });

  it('searches monitors by name without an env', () => {
    expect(
      datadogLink({ place: 'Monitors', look: '', kind: 'monitors', query: 'error rate' }, 'datadoghq.com', 'prod'),
    ).toBe('https://app.datadoghq.com/monitors/manage?q=error%20rate');
  });

  it('has no link without a kind', () => {
    expect(datadogLink({ place: 'Somewhere', look: '' }, 'datadoghq.com', 'prod')).toBeNull();
  });
});
