import { describe, expect, it } from 'vitest';
import {
  createDefaultDisasterParams,
  murmurationToCsv,
  simulateMurmurationLogistics,
} from './murmurationModel';

describe('murmuration disaster logistics model', () => {
  it('outperforms centralized routing during severe communications blackouts', () => {
    const res = simulateMurmurationLogistics({
      ...createDefaultDisasterParams(),
      blackoutFraction: 0.85,
      aftershockSeverity: 0.5,
    });

    expect(res.finalSwarmCoveragePct).toBeGreaterThan(res.finalCentralCoveragePct);
    expect(res.resilienceGainPct).toBeGreaterThan(15);
    expect(res.meanPolarization).toBeGreaterThan(0);
    expect(res.meanPolarization).toBeLessThanOrEqual(1);
  });

  it('exports valid CSV telemetry', () => {
    const res = simulateMurmurationLogistics(createDefaultDisasterParams());
    const csv = murmurationToCsv(res);
    expect(csv.trim().split('\n').length).toBe(res.timeStep.length + 1);
  });
});
