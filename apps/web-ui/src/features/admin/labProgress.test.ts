import { describe, expect, it } from 'vitest';
import { LAB_SEEDS } from '@/mocks/fixtures/labs';
import {
  computeDifficultySummary,
  computeTrackReadiness,
  formatDuration,
  type LabProgressMap,
} from './labProgress';

describe('labProgress helpers', () => {
  const progress: LabProgressMap = {
    'CASE-101': {
      solvedAt: 1_700_000_000_000,
      hintsUsed: 0,
      elapsedSeconds: 125,
      perfectFirstTry: true,
    },
  };

  it('computes certification track readiness percentages', () => {
    const tracks = computeTrackReadiness(LAB_SEEDS, progress);
    const logsTrack = tracks.find((t) => t.track === 'Log Management');
    const dbmTrack = tracks.find((t) => t.track === 'Database Monitoring');

    expect(logsTrack).toEqual({ track: 'Log Management', solved: 1, total: 1, percent: 100 });
    expect(dbmTrack).toEqual({ track: 'Database Monitoring', solved: 0, total: 1, percent: 0 });
  });

  it('computes difficulty summaries in easy -> medium -> hard order', () => {
    const summary = computeDifficultySummary(LAB_SEEDS, progress);
    expect(summary).toEqual([
      { difficulty: 'easy', solved: 1, total: 1 },
      { difficulty: 'medium', solved: 0, total: 1 },
      { difficulty: 'hard', solved: 0, total: 1 },
    ]);
  });

  it('formats elapsed seconds as mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(612)).toBe('10:12');
    expect(formatDuration(-5)).toBe('00:00');
  });
});
