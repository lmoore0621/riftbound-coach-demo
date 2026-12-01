import { CoachStore } from '../core/coach-store';
import { AdviceRequest, SCALAR_FIELD_IDS } from '../core/contracts';
import { computeRevision } from '../core/revision';
import { FixtureGameStateSource, toSnapshot } from './fixture-source';
import { DEMO_CARDS, DEMO_DECKS, DEMO_SCENARIOS, demoCard, demoScenario } from './fixtures';
import { SampleAdviceProvider } from './sample-advice-provider';

async function requestFor(scenarioId: 'solo-mid' | 'live-late' | 'partial-read', step: 0 | 1): Promise<AdviceRequest> {
  const snapshot = toSnapshot(scenarioId, demoScenario(scenarioId).boards[step], '2026-01-01T00:00:00.000Z');
  return { requestId: 'req-1', revision: await computeRevision(snapshot), snapshot, deck: null };
}

describe('fictional sample data', () => {
  it('uses only cards from the fictional catalog', () => {
    expect(DEMO_CARDS.every((card) => /^F-\d{3}$/.test(card.id))).toBe(true);
    const names = new Set(DEMO_CARDS.map((card) => card.name));
    for (const deck of DEMO_DECKS) {
      expect(deck.fictional).toBe(true);
      expect(deck.name).toContain('(fictional)');
      for (const entry of deck.entries) expect(names.has(entry.name)).toBe(true);
    }
  });

  it('has example lines whose cost matches the cards they play', () => {
    for (const scenario of DEMO_SCENARIOS) {
      for (const play of scenario.plays) {
        const total = play.requiresInHand.reduce((sum, id) => sum + demoCard(id).cost, 0);
        expect(play.cost, `${scenario.id}/${play.id}`).toBe(total);
      }
    }
  });
});

describe('what a snapshot can contain', () => {
  it('has no place for the opponent’s hand contents or any hidden zone', () => {
    for (const scenario of DEMO_SCENARIOS) {
      for (const board of scenario.boards) {
        const snapshot = toSnapshot(scenario.id, board, '2026-01-01T00:00:00.000Z');
        expect(Object.keys(snapshot).sort()).toEqual(
          ['adapter', 'battlefields', 'hand', 'matchKey', 'scalars', 'schemaVersion'].sort(),
        );
        expect(Object.keys(snapshot.scalars).sort()).toEqual([...SCALAR_FIELD_IDS].sort());
        // The opponent's hand appears only as a number.
        expect(typeof (snapshot.scalars.opponentHandCount.detected as { value: unknown }).value).toBe('number');
      }
    }
  });
});

describe('SampleAdviceProvider', () => {
  const provider = new SampleAdviceProvider(0);
  const signal = new AbortController().signal;

  it('declares itself as not a live AI provider', () => {
    expect(provider.info.live).toBe(false);
  });

  it('echoes the request it answered', async () => {
    const request = await requestFor('solo-mid', 0);
    const advice = await provider.generate(request, signal);
    expect(advice.requestId).toBe(request.requestId);
    expect(advice.revision).toBe(request.revision);
    expect(advice.provenance).toContain('No AI model was called');
  });

  it('recommends a line that passes its own checks', async () => {
    const advice = await provider.generate(await requestFor('live-late', 0), signal);
    expect(advice.outcome).toBe('recommendation');
    expect(advice.recommendation?.summary).toContain('Tidecaller Adept to Ashfall Terrace');
    expect(advice.checks.find((c) => c.checkId === 'resource-cost')?.result).toBe('pass');
    expect(advice.checks.find((c) => c.checkId === 'might-comparison')?.result).toBe('pass');
    expect(advice.checks.find((c) => c.checkId === 'timing')?.result).toBe('unknown');
  });

  it('changes its answer when the visible board changes', async () => {
    const advice = await provider.generate(await requestFor('live-late', 1), signal);
    expect(advice.recommendation?.summary).toContain('Sunken Arcade');
    expect(advice.checks.some((c) => c.result === 'fail')).toBe(false);
    expect(advice.alternatives.some((alt) => alt.summary.includes('Ashfall Terrace'))).toBe(false);
  });

  it('always says the opponent’s hand was not read', async () => {
    const advice = await provider.generate(await requestFor('live-late', 0), signal);
    expect(advice.unknowns.join(' ')).toContain('never read');
  });

  it('cites only the note it used', async () => {
    const advice = await provider.generate(await requestFor('solo-mid', 0), signal);
    expect(advice.sources).toEqual([
      { noteId: 'FN-01', title: 'Take the empty battlefield before you reinforce', kind: 'Fictional sample note' },
    ]);
  });

  it('stops when the request is cancelled', async () => {
    const controller = new AbortController();
    const slow = new SampleAdviceProvider(10_000).generate(await requestFor('solo-mid', 0), controller.signal);
    controller.abort();
    await expect(slow).rejects.toThrow();
  });
});

describe('the whole prototype flow', () => {
  it('makes no network request', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const source = new FixtureGameStateSource(0);
    const store = new CoachStore(source, new SampleAdviceProvider(0), DEMO_DECKS);

    for (const scenario of DEMO_SCENARIOS) {
      source.setScenario(scenario.id);
      store.reset();
      await store.read();
      store.setOverride('selfResourcesAvailable', 4);
      store.selectDeck('D-01');
      await store.analyze();
      source.applyChange();
      await new Promise((resolve) => setTimeout(resolve, 25));
      await store.analyze();
    }

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
