import type { LabCase, LabDifficulty } from '@voyager/shared-schemas';

const STORAGE_KEY = 'voyager:datadog-lab-progress:v1';

export interface LabAttemptRecord {
  solvedAt: number;
  hintsUsed: number;
  elapsedSeconds: number;
  perfectFirstTry: boolean;
}

export type LabProgressMap = Record<string, LabAttemptRecord>;

export interface TrackReadiness {
  track: string;
  solved: number;
  total: number;
  percent: number;
}

export interface DifficultySummary {
  difficulty: LabDifficulty;
  solved: number;
  total: number;
}

export function loadLabProgress(): LabProgressMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as LabProgressMap) : {};
  } catch {
    return {};
  }
}

export function saveLabProgress(progress: LabProgressMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage quota or private browsing; ignore gracefully.
  }
}

export function clearLabProgress(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function computeTrackReadiness(labs: LabCase[], progress: LabProgressMap): TrackReadiness[] {
  const counts = new Map<string, { solved: number; total: number }>();
  for (const item of labs) {
    const current = counts.get(item.certification) ?? { solved: 0, total: 0 };
    current.total += 1;
    if (progress[item.id]) current.solved += 1;
    counts.set(item.certification, current);
  }
  return Array.from(counts.entries()).map(([track, { solved, total }]) => ({
    track,
    solved,
    total,
    percent: total > 0 ? Math.round((solved / total) * 100) : 0,
  }));
}

export function computeDifficultySummary(
  labs: LabCase[],
  progress: LabProgressMap,
): DifficultySummary[] {
  const order: LabDifficulty[] = ['easy', 'medium', 'hard'];
  return order.map((difficulty) => {
    const matching = labs.filter((item) => item.difficulty === difficulty);
    const solved = matching.filter((item) => Boolean(progress[item.id])).length;
    return { difficulty, solved, total: matching.length };
  });
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
