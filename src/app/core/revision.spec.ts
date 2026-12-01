import { toSnapshot } from '../demo/fixture-source';
import { demoScenario } from '../demo/fixtures';
import { canonicalize, computeRevision, revisionInput, shortRevision } from './revision';

const scenario = demoScenario('solo-mid');
const before = scenario.boards[0];
const after = scenario.boards[1];

describe('canonicalize', () => {
  it('sorts object keys at every level and keeps array order', () => {
    expect(canonicalize({ b: 1, a: { d: [3, 1, 2], c: null } })).toBe('{"a":{"c":null,"d":[3,1,2]},"b":1}');
  });

  it('gives the same text for objects built in a different key order', () => {
    expect(canonicalize({ x: 1, y: 2 })).toBe(canonicalize({ y: 2, x: 1 }));
  });
});

describe('computeRevision', () => {
  it('is a versioned SHA-256', async () => {
    const revision = await computeRevision(toSnapshot('solo-mid', before, '2026-01-01T00:00:00.000Z'));
    expect(revision).toMatch(/^r1:[0-9a-f]{64}$/);
    expect(shortRevision(revision)).toMatch(/^r1:[0-9a-f]{6}…[0-9a-f]{4}$/);
  });

  it('does not change when only the read time changes', async () => {
    const first = await computeRevision(toSnapshot('solo-mid', before, '2026-01-01T00:00:00.000Z'));
    const later = await computeRevision(toSnapshot('solo-mid', before, '2026-06-30T12:34:56.000Z'));
    expect(later).toBe(first);
  });

  it('changes when the board changes', async () => {
    const first = await computeRevision(toSnapshot('solo-mid', before, '2026-01-01T00:00:00.000Z'));
    const changed = await computeRevision(toSnapshot('solo-mid', after, '2026-01-01T00:00:00.000Z'));
    expect(changed).not.toBe(first);
  });

  it('changes when the user corrects a value', async () => {
    const snapshot = toSnapshot('solo-mid', before, '2026-01-01T00:00:00.000Z');
    const corrected = {
      ...snapshot,
      scalars: {
        ...snapshot.scalars,
        selfScore: { ...snapshot.scalars.selfScore, override: { value: 7, setAt: '2026-01-01T00:01:00.000Z' } },
      },
    };
    expect(await computeRevision(corrected)).not.toBe(await computeRevision(snapshot));
  });

  it('hashes values only: no timestamps, sources, match key or display names', () => {
    const text = canonicalize(revisionInput(toSnapshot('solo-mid', before, '2026-01-01T00:00:00.000Z')));
    expect(text).not.toContain('2026-01-01');
    expect(text).not.toContain('fixture');
    expect(text).not.toContain('demo:');
    expect(text).not.toContain('Emberwake');
  });

  it('records an unknown field as unknown, not as empty or zero', () => {
    const partial = demoScenario('partial-read').boards[0];
    const input = revisionInput(toSnapshot('partial-read', partial, '2026-01-01T00:00:00.000Z')) as {
      scalars: Record<string, unknown>;
    };
    expect(input.scalars['selfResourcesAvailable']).toEqual({ u: 'unsupported-field' });
    expect(input.scalars['mode']).toEqual({ u: 'not-observed' });
  });
});
