/**
 * The runtime control channel.
 *
 * `POST /api/v1/admin/loadgen` writes a settings blob to the Redis key
 * `voyager:loadgen` (services/api-gateway/src/routes/admin.ts). This module
 * reads it the way every service reads the chaos hash: a short local cache,
 * no restart, and it fails open.
 *
 * "Fails open" means the opposite of what it means for chaos. Chaos fails
 * open by turning itself off; a load generator that turned itself off because
 * Redis blinked would empty every dashboard, and an empty dashboard mid-demo
 * is indistinguishable from a production outage. So a failed read keeps the
 * last known settings, and a generator that has never managed a read runs at
 * 1x rather than not at all.
 */

import { client } from './redis.js';
import { MAX_INTENSITY, diurnalFactor } from './mix.js';

export const SETTINGS_KEY = 'voyager:loadgen';

/**
 * Set by the gateway while `traffic_peak_ramp` is on (scenario T1). While it
 * exists, admission climbs in equal steps from whatever the normal level is
 * right now to the full 5x peak, one step per LOADGEN_RAMP_STEP_MINUTES, and
 * holds there.
 */
export const RAMP_KEY = 'voyager:loadgen:ramp_started_at';
export const RAMP_STEPS = 6;
const RAMP_STEP_MS = Math.max(1, Number(__ENV.LOADGEN_RAMP_STEP_MINUTES || 10)) * 60000;

/**
 * `{step, level}` for a ramp started at `startedAt` from a normal admission
 * probability of `base`, or null when there is no ramp.
 */
export function rampLevel(startedAt, base, now = Date.now()) {
  if (!startedAt) return null;
  const step = Math.min(RAMP_STEPS, Math.max(0, Math.floor((now - startedAt) / RAMP_STEP_MS)) + 1);
  const floor = Math.min(1, Math.max(0, base));
  return { step, level: floor + ((1 - floor) * (step - 1)) / (RAMP_STEPS - 1) };
}

/** The admission probability with no ramp: intensity on the 24-hour curve. */
export function baseLevel(intensity, now = new Date()) {
  return (intensity * diurnalFactor(now)) / MAX_INTENSITY;
}

/**
 * Five seconds, against a 30-second exit criterion. The gap absorbs the worst
 * case, which is an iteration that read the cache immediately before the
 * operator changed it.
 */
const CACHE_TTL_MS = 5000;

const DEFAULTS = Object.freeze({
  enabled: (__ENV.LOADGEN_API_ENABLED || 'true') !== 'false',
  intensity: 1,
  rampStartedAt: null,
});

let cached = DEFAULTS;
let loadedAt = 0;

export async function apiSettings() {
  if (Date.now() - loadedAt < CACHE_TTL_MS) return cached;
  loadedAt = Date.now();

  try {
    const blob = JSON.parse(await client.get(SETTINGS_KEY));
    const api = blob.api || {};
    cached = {
      ...cached,
      enabled: api.enabled !== false,
      intensity: clamp(Number(api.intensity), 0, MAX_INTENSITY, DEFAULTS.intensity),
    };
  } catch (error) {
    /* Keep the previous snapshot; see the note on failing open above. */
  }

  // Read on its own: a missing key rejects, and that means "no ramp", not
  // "keep the last answer".
  let rampStartedAt = null;
  try {
    const started = Number(await client.get(RAMP_KEY));
    if (Number.isFinite(started) && started > 0) rampStartedAt = started;
  } catch (error) {
    /* No ramp running. */
  }
  cached = { ...cached, rampStartedAt };
  return cached;
}

/**
 * Admission control: the one knob that turns intensity and the time of day
 * into load, applied identically to all six scenarios.
 *
 * Every executor is configured at the 5x peak rate and each iteration throws
 * this dice before doing any work. Scaling the dice rather than the executors
 * is what makes intensity changes land without a restart -- k6 fixes arrival
 * rates when the test starts and will not revise them -- and because the same
 * probability applies to every scenario, the 52:20:17:5:3:3 mix survives
 * untouched at every intensity and every hour of the day.
 */
export async function admit() {
  const { enabled, intensity, rampStartedAt } = await apiSettings();
  if (!enabled) return null;

  const ramp = rampLevel(rampStartedAt, baseLevel(intensity));
  if (ramp) {
    if (Math.random() >= ramp.level) return null;
    return { intensity: MAX_INTENSITY * ramp.level, diurnal: 1 };
  }

  if (intensity <= 0) return null;
  const diurnal = diurnalFactor(new Date());
  if (Math.random() >= (intensity * diurnal) / MAX_INTENSITY) return null;
  return { intensity, diurnal };
}

function clamp(value, low, high, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(high, Math.max(low, value));
}
