import {
  Advice,
  AdviceRequest,
  Battlefield,
  RulesCheck,
  ScalarFieldId,
  VisibleCard,
  effective,
} from '../core/contracts';
import { AdviceProvider } from '../core/ports';
import { DEMO_NOTES, DemoPlay, demoScenario, scenarioIdFromMatchKey } from './fixtures';

const DELAY_MS = 1100;

const PROVENANCE =
  'Example advice, hand-written for this prototype. No AI model was called and nothing left this page.';

const BASE_UNKNOWNS = [
  'The opponent’s hand is hidden from you, so it was never read. Only the number of cards is known.',
  'How the opponent might respond is not modelled.',
];

/**
 * Picks one of a few hand-written example lines using simple arithmetic on the
 * visible position. It is not an AI model and makes no network request.
 *
 * It stands where the server-side provider will sit, so the panel's request,
 * staleness and validation paths behave as they will in the extension.
 */
export class SampleAdviceProvider implements AdviceProvider {
  readonly info = { id: 'sample', label: 'Sample provider (no AI)', live: false };

  constructor(private readonly delayMs: number = DELAY_MS) {}

  async generate(request: AdviceRequest, signal: AbortSignal): Promise<Advice> {
    await wait(this.delayMs, signal);

    const { snapshot } = request;
    const base = {
      requestId: request.requestId,
      revision: request.revision,
      generatedAt: new Date().toISOString(),
      provenance: PROVENANCE,
    };

    const activePlayer = effective(snapshot.scalars.activePlayer);
    const resources = effective(snapshot.scalars.selfResourcesAvailable);
    const hand = effective(snapshot.hand);
    const battlefields = effective(snapshot.battlefields);

    // Critical inputs. If any is unknown the provider asks for it instead of guessing.
    if (!activePlayer.known || !resources.known || !hand.known || !battlefields.known) {
      const missing: ScalarFieldId[] = [];
      if (!activePlayer.known) missing.push('activePlayer');
      if (!resources.known) missing.push('selfResourcesAvailable');
      return {
        ...base,
        outcome: 'needs-correction',
        alternatives: [],
        checks: [],
        unknowns: BASE_UNKNOWNS,
        assumptions: [],
        missingFields: missing,
        sources: [],
      };
    }

    const assumptions = ['Card costs and might are taken from the fictional sample catalog.'];
    if (!effective(snapshot.scalars.mode).known) {
      assumptions.push('Match mode is unknown. That does not change this advice.');
    }
    if (!effective(snapshot.scalars.phase).known) {
      assumptions.push('The phase is unknown, so timing was not considered.');
    }

    if (activePlayer.value !== 'self') {
      return {
        ...base,
        outcome: 'insufficient-data',
        alternatives: [],
        checks: [],
        unknowns: [
          'It is the opponent’s turn in this position. The prototype only has example lines for your own turn.',
          ...BASE_UNKNOWNS,
        ],
        assumptions,
        missingFields: [],
        sources: [],
      };
    }

    const scenarioId = scenarioIdFromMatchKey(snapshot.matchKey);
    const plays = scenarioId ? demoScenario(scenarioId).plays : [];
    const inHand = new Set(hand.value.map((card) => card.cardId));
    const candidates = plays
      .filter((play) => play.requiresInHand.every((id) => inHand.has(id)))
      .filter((play) => play.cost <= resources.value)
      .map((play) => ({ play, contest: contestCheck(play, battlefields.value) }));

    // A line whose own check fails is never recommended.
    const chosen = candidates.find((c) => c.contest?.result !== 'fail');
    if (!chosen) {
      return {
        ...base,
        outcome: 'insufficient-data',
        alternatives: [],
        checks: [],
        unknowns: [
          candidates.length > 0
            ? 'Every example line that fits your hand and resources fails a check in this position.'
            : 'None of the example lines fits the cards in hand and the resources available.',
          ...BASE_UNKNOWNS,
        ],
        assumptions,
        missingFields: [],
        sources: [],
      };
    }

    const checks: RulesCheck[] = [costCheck(chosen.play, resources.value)];
    if (chosen.contest) checks.push(chosen.contest);
    checks.push(TIMING_CHECK);

    const note = DEMO_NOTES.find((n) => n.id === chosen.play.noteId);

    return {
      ...base,
      outcome: 'recommendation',
      recommendation: {
        summary: chosen.play.summary,
        rationale: chosen.play.rationale,
        steps: chosen.play.steps,
      },
      alternatives: candidates
        .filter((c) => c !== chosen && c.contest?.result !== 'fail')
        .slice(0, 2)
        .map((c) => ({ summary: c.play.summary, when: c.play.when })),
      checks,
      unknowns: BASE_UNKNOWNS,
      assumptions,
      missingFields: [],
      sources: note ? [{ noteId: note.id, title: note.title, kind: note.kind }] : [],
    };
  }
}

const TIMING_CHECK: RulesCheck = {
  checkId: 'timing',
  checkVersion: 0,
  title: 'Timing and reactions',
  result: 'unknown',
  explanation: 'Not implemented in this prototype.',
  scope: 'Nothing is checked about when a card may be played or how the opponent may react.',
};

function costCheck(play: DemoPlay, available: number): RulesCheck {
  return {
    checkId: 'resource-cost',
    checkVersion: 1,
    title: 'Resource cost',
    result: play.cost <= available ? 'pass' : 'fail',
    explanation: `Total cost ${play.cost}, with ${available} available.`,
    scope: 'Adds up printed costs only. Cost changes from other effects are not considered.',
  };
}

function contestCheck(play: DemoPlay, battlefields: readonly Battlefield[]): RulesCheck | null {
  if (!play.contest) return null;
  const target = battlefields.find((b) => b.name === play.contest?.battlefield);
  if (!target) return null;
  const mine = totalMight(target.self) + play.contest.addedMight;
  const theirs = totalMight(target.opponent);
  const result = mine > theirs ? 'pass' : mine < theirs ? 'fail' : 'unknown';
  const verdict =
    result === 'pass' ? 'You would be ahead.' : result === 'fail' ? 'You would be behind.' : 'Level.';
  return {
    checkId: 'might-comparison',
    checkVersion: 1,
    title: `Might at ${target.name}`,
    result,
    explanation: `${mine} for you against ${theirs} for the opponent. ${verdict}`,
    scope:
      result === 'unknown'
        ? 'Compares total might of face-up units. How a tie resolves is not implemented.'
        : 'Compares total might of face-up units. Abilities and reactions are not considered.',
  };
}

function totalMight(units: readonly VisibleCard[]): number {
  return units.reduce((sum, unit) => sum + (unit.might ?? 0), 0);
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}
