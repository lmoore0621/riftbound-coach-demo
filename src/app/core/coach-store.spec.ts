import { FixtureGameStateSource } from '../demo/fixture-source';
import { DEMO_DECKS } from '../demo/fixtures';
import { SampleAdviceProvider } from '../demo/sample-advice-provider';
import { CoachStore } from './coach-store';
import { Advice, AdviceRequest } from './contracts';
import { AdviceProvider } from './ports';

/** Lets queued async work (reads, hashing, change handlers) finish. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 25));

/** A provider whose responses the test releases by hand, in any order. */
class ManualProvider implements AdviceProvider {
  readonly info = { id: 'manual', label: 'Manual test provider', live: false };
  readonly calls: { request: AdviceRequest; release: (patch?: Partial<Advice>) => void }[] = [];

  generate(request: AdviceRequest): Promise<Advice> {
    return new Promise((resolve) => {
      this.calls.push({
        request,
        release: (patch = {}) =>
          resolve({
            requestId: request.requestId,
            revision: request.revision,
            generatedAt: '2026-01-01T00:00:00.000Z',
            outcome: 'recommendation',
            recommendation: { summary: `Answer ${this.calls.length}`, rationale: '', steps: [] },
            alternatives: [],
            checks: [],
            unknowns: [],
            assumptions: [],
            missingFields: [],
            sources: [],
            provenance: 'test',
            ...patch,
          }),
      });
    });
  }
}

function setup(provider: AdviceProvider = new SampleAdviceProvider(0)) {
  const source = new FixtureGameStateSource(0);
  const store = new CoachStore(source, provider, DEMO_DECKS);
  return { source, store };
}

describe('CoachStore: reading', () => {
  it('reads nothing until the user asks, even when the page changes', async () => {
    const { source, store } = setup();
    source.applyChange();
    await settle();
    expect(store.detected()).toBeNull();
    expect(store.readCount()).toBe(0);
    expect(store.canAnalyze()).toBe(false);
  });

  it('reads on request', async () => {
    const { store } = setup();
    await store.read();
    expect(store.readCount()).toBe(1);
    expect(store.mode()).toBe('solo');
    expect(store.missingFields()).toEqual([]);
    expect(store.revision()).toMatch(/^r1:/);
  });

  it('reports what it could not read as unknown, without blocking the read', async () => {
    const { source, store } = setup();
    source.setScenario('partial-read');
    await store.read();
    expect(store.mode()).toBe('unknown');
    expect(store.missingFields()).toEqual([
      'mode',
      'phase',
      'selfResourcesAvailable',
      'selfResourcesExhausted',
    ]);
    expect(store.canAnalyze()).toBe(true);
  });

  it('re-reads after a page change once the user has started', async () => {
    const { source, store } = setup();
    await store.read();
    const first = store.revision();
    source.applyChange();
    await settle();
    expect(store.readCount()).toBe(2);
    expect(store.revision()).not.toBe(first);
  });
});

describe('CoachStore: corrections', () => {
  it('keeps the detected value beside a manual correction', async () => {
    const { store } = setup();
    await store.read();
    store.setOverride('selfScore', 7);

    const field = store.snapshot()!.scalars.selfScore;
    expect(field.override?.value).toBe(7);
    expect(field.detected).toMatchObject({ state: 'known', value: 4, source: 'fixture' });

    store.clearOverride('selfScore');
    expect(store.snapshot()!.scalars.selfScore.override).toBeUndefined();
  });

  it('lets a correction fill in an unknown value', async () => {
    const { source, store } = setup();
    source.setScenario('partial-read');
    await store.read();
    store.setOverride('selfResourcesAvailable', 3);
    expect(store.missingFields()).not.toContain('selfResourcesAvailable');
    expect(store.snapshot()!.scalars.selfResourcesAvailable.detected.state).toBe('unknown');
  });
});

describe('CoachStore: advice and staleness', () => {
  it('produces current advice tied to the revision it was asked for', async () => {
    const { store } = setup();
    await store.read();
    await store.analyze();
    const record = store.current()!;
    expect(record.status).toBe('ready');
    expect(record.stale).toBe(false);
    expect(record.revision).toBe(store.revision());
    expect(record.modeAtRequest).toBe('solo');
    expect(record.advice?.outcome).toBe('recommendation');
  });

  it('marks advice stale when the board changes, and keeps it stale if the board changes back', async () => {
    const { source, store } = setup();
    await store.read();
    await store.analyze();
    const asked = store.current()!.revision;

    source.applyChange();
    await settle();
    expect(store.current()).toMatchObject({ stale: true, staleReason: 'board-changed' });

    source.undoChange();
    await settle();
    expect(store.revision()).toBe(asked);
    expect(store.current()!.stale).toBe(true);
  });

  it('marks advice stale when the user corrects a value', async () => {
    const { store } = setup();
    await store.read();
    await store.analyze();
    store.setOverride('selfResourcesAvailable', 1);
    await settle();
    expect(store.current()).toMatchObject({ stale: true, staleReason: 'manual-edit' });
  });

  it('marks advice stale when the deck changes', async () => {
    const { store } = setup();
    await store.read();
    await store.analyze();
    store.selectDeck('D-02');
    expect(store.current()).toMatchObject({ stale: true, staleReason: 'deck-changed' });
  });

  it('shows a response as stale if the board changed while it was in flight', async () => {
    const provider = new ManualProvider();
    const { source, store } = setup(provider);
    await store.read();
    const pending = store.analyze();
    await settle();
    expect(store.current()!.status).toBe('pending');

    source.applyChange();
    await settle();
    provider.calls[0].release();
    await pending;

    expect(store.current()).toMatchObject({ status: 'ready', stale: true });
  });

  it('ignores a response that arrives after a newer request', async () => {
    const provider = new ManualProvider();
    const { store } = setup(provider);
    await store.read();

    const first = store.analyze();
    await settle();
    const second = store.analyze();
    await settle();
    expect(provider.calls).toHaveLength(2);

    provider.calls[1].release({ recommendation: { summary: 'Second', rationale: '', steps: [] } });
    await second;
    provider.calls[0].release({ recommendation: { summary: 'First', rationale: '', steps: [] } });
    await first;

    expect(store.current()!.requestId).toBe(provider.calls[1].request.requestId);
    expect(store.current()!.advice?.recommendation?.summary).toBe('Second');
  });

  it('discards a response that does not match the request', async () => {
    const provider = new ManualProvider();
    const { store } = setup(provider);
    await store.read();
    const pending = store.analyze();
    await settle();
    provider.calls[0].release({ revision: 'r1:not-the-one-requested' });
    await pending;
    expect(store.current()).toMatchObject({ status: 'failed' });
    expect(store.current()!.advice).toBeUndefined();
  });

  it('asks for a correction instead of guessing, then advises once it has the value', async () => {
    const { source, store } = setup();
    source.setScenario('partial-read');
    await store.read();

    await store.analyze();
    expect(store.current()!.advice).toMatchObject({
      outcome: 'needs-correction',
      missingFields: ['selfResourcesAvailable'],
    });
    expect(store.current()!.advice?.recommendation).toBeUndefined();

    store.setOverride('selfResourcesAvailable', 3);
    await settle();
    await store.analyze();
    expect(store.current()!.advice?.outcome).toBe('recommendation');
    expect(store.current()!.modeAtRequest).toBe('unknown');
  });

  it('moves the previous answer to history, marked stale, when asked again', async () => {
    const { store } = setup();
    await store.read();
    await store.analyze();
    const firstId = store.current()!.requestId;
    await store.analyze();
    expect(store.current()!.requestId).not.toBe(firstId);
    expect(store.history()).toHaveLength(1);
    expect(store.history()[0]).toMatchObject({ requestId: firstId, stale: true, staleReason: 'superseded' });
  });

  it('forgets everything when the match changes', async () => {
    const { store } = setup();
    await store.read();
    store.setOverride('selfScore', 7);
    store.selectDeck('D-01');
    await store.analyze();
    store.reset();
    expect(store.detected()).toBeNull();
    expect(store.overrides()).toEqual({});
    expect(store.deckId()).toBeNull();
    expect(store.current()).toBeNull();
    expect(store.history()).toEqual([]);
    expect(store.revision()).toBeNull();
  });
});
