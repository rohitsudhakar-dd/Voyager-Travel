import type { ChaosUpdate, LoadgenRequest, RandomLabRequest } from '@voyager/shared-schemas';
import { HttpResponse, http } from 'msw';
import { SCENARIO_SEEDS, activeFlagNames, buildFlags, defaultValues } from '../fixtures/chaos';
import { LAB_SEEDS } from '../fixtures/labs';
import { buildStatus, nextId, resetChaos, setChaos, state } from '../fixtures/state';
import { delay, requestId, unauthorisedWithoutAdmin } from './shared';

const API = '/api/v1';

const VU_COUNTS = { off: 0, '1x': 20, '2x': 40, '5x': 100 } as const;

function catalog() {
  return {
    flags: buildFlags(state.chaos),
    activeFlags: activeFlagNames(state.chaos),
    requestId: requestId(),
  };
}

function scenarioList() {
  return {
    scenarios: SCENARIO_SEEDS.map((scenario) => ({
      ...scenario,
      active: Object.entries(scenario.flags).every(
        ([name, value]) => JSON.stringify(state.chaos[name]) === JSON.stringify(value),
      ),
    })),
    activeScenarioId: state.activeScenarioId,
  };
}

export const adminHandlers = [
  http.get(`${API}/admin/chaos`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(120);
    return HttpResponse.json(catalog());
  }),

  http.put(`${API}/admin/chaos`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    const body = (await request.json()) as ChaosUpdate;
    await delay(180);
    setChaos(body);
    return HttpResponse.json(catalog());
  }),

  http.post(`${API}/admin/chaos/reset`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(260);
    resetChaos();
    state.activeLabId = null;
    state.activeLabStartedAt = null;
    return HttpResponse.json(catalog());
  }),

  http.get(`${API}/admin/labs`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(100);
    return HttpResponse.json({
      labs: LAB_SEEDS.map((item) => ({ ...item, active: item.id === state.activeLabId })),
      activeLabId: state.activeLabId,
      activeLabStartedAt: state.activeLabStartedAt,
    });
  }),

  http.post(`${API}/admin/labs/:id/start`, async ({ params, request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(200);
    const chosen = LAB_SEEDS.find((item) => item.id === String(params.id));
    if (!chosen) return HttpResponse.json({ error: 'Unknown lab case' }, { status: 404 });
    resetChaos();
    setChaos(chosen.flags);
    state.activeScenarioId = null;
    state.activeLabId = chosen.id;
    state.activeLabStartedAt = Date.now();
    return HttpResponse.json({
      status: 'started',
      labId: chosen.id,
      lab: chosen,
      activeLabId: state.activeLabId,
      activeLabStartedAt: state.activeLabStartedAt,
    });
  }),

  http.post(`${API}/admin/labs/random`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(200);
    const body = ((await request.json().catch(() => ({}))) ?? {}) as RandomLabRequest;
    const exclude = new Set((body.excludeIds ?? []).map((id) => id.toUpperCase()));
    let pool = LAB_SEEDS.filter((item) => {
      if (body.difficulty && item.difficulty !== body.difficulty) return false;
      if (body.certification && item.certification !== body.certification) return false;
      return true;
    });
    if (pool.length === 0) {
      return HttpResponse.json({ error: 'No matching lab cases' }, { status: 400 });
    }
    const unsolved = pool.filter((item) => !exclude.has(item.id.toUpperCase()));
    if (unsolved.length > 0) pool = unsolved;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    resetChaos();
    setChaos(chosen.flags);
    state.activeScenarioId = null;
    state.activeLabId = chosen.id;
    state.activeLabStartedAt = Date.now();
    return HttpResponse.json({
      status: 'started',
      labId: chosen.id,
      lab: chosen,
      activeLabId: state.activeLabId,
      activeLabStartedAt: state.activeLabStartedAt,
    });
  }),

  http.post(`${API}/admin/labs/stop`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(200);
    resetChaos();
    state.activeScenarioId = null;
    state.activeLabId = null;
    state.activeLabStartedAt = null;
    return HttpResponse.json({ status: 'stopped', activeLabId: null, activeLabStartedAt: null });
  }),

  http.get(`${API}/admin/scenarios`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(120);
    return HttpResponse.json(scenarioList());
  }),

  http.post(`${API}/admin/scenarios/:id/apply`, async ({ params, request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(340);

    const scenario = SCENARIO_SEEDS.find((candidate) => candidate.id === String(params.id));
    if (scenario) {
      // Applying resets first, as documented in 05-FUNCTIONALITY.md § 2.8.
      resetChaos();
      setChaos(scenario.flags);
      state.activeScenarioId = scenario.id;
    }
    return HttpResponse.json(scenarioList());
  }),

  http.post(`${API}/admin/scenarios/:id/revert`, async ({ params, request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(280);

    const scenario = SCENARIO_SEEDS.find((candidate) => candidate.id === String(params.id));
    if (scenario) {
      const defaults = defaultValues();
      setChaos(
        Object.fromEntries(Object.keys(scenario.flags).map((name) => [name, defaults[name]])),
      );
      state.activeScenarioId = null;
    }
    return HttpResponse.json(scenarioList());
  }),

  http.get(`${API}/admin/status`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(140);
    return HttpResponse.json(buildStatus());
  }),

  http.post(`${API}/admin/loadgen`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    const body = (await request.json()) as LoadgenRequest;
    await delay(220);

    state.loadgen = {
      api: { ...body.api, vus: body.api.enabled ? VU_COUNTS[body.api.intensity] : 0 },
      browser: body.browser,
    };
    return HttpResponse.json(buildStatus());
  }),

  http.post(`${API}/admin/seed/reset`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    await delay(400);
    return HttpResponse.json({ jobId: nextId('job') });
  }),

  http.post(`${API}/admin/version`, async ({ request }) => {
    const denied = unauthorisedWithoutAdmin(request);
    if (denied) return denied;
    const body = (await request.json()) as { version: string };
    await delay(160);
    state.versionOverride = body.version;
    state.chaos.version_override = body.version;
    return HttpResponse.json({ version: body.version });
  }),
];
