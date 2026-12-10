import { type CheckEvent, SAMPLE_IDS } from '@ah/products/gabes/domain';
import { DemoParkRemote } from './demo-park-remote';

const NOW = new Date('2026-12-01T10:00:00Z');

const fault: CheckEvent = {
  id: '0b9c2f5e-6f0e-4a55-9a3e-2d6c1b7f9a10',
  activityId: SAMPLE_IDS.zipline,
  kind: 'during-day',
  passed: false,
  at: NOW.toISOString(),
  by: 'demo-staff-1',
  note: 'Brake block worn',
};

describe('DemoParkRemote', () => {
  it('serves the sample day and says it is a demo', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const day = await remote.today();
    expect(remote.isDemo).toBe(true);
    expect(day.activities).toHaveLength(5);
  });

  it('stores a check once, however many times it is sent', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const before = (await remote.today()).checks.length;
    await remote.recordCheck(fault);
    await remote.recordCheck(fault);
    await remote.recordCheck({ ...fault, note: 'changed on resend' });
    const checks = (await remote.today()).checks;
    expect(checks).toHaveLength(before + 1);
    expect(checks.at(-1)?.note).toBe('Brake block worn');
  });
});
