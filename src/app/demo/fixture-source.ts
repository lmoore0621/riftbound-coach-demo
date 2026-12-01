import { computed, signal } from '@angular/core';
import { Battlefield, Field, GameSnapshot, VisibleCard } from '../core/contracts';
import { GameStateSource } from '../core/ports';
import {
  DemoBoard,
  DemoScenarioId,
  DemoUnit,
  DemoUnknown,
  demoCard,
  demoScenario,
  isDemoUnknown,
} from './fixtures';

const READ_DELAY_MS = 350;

/**
 * Stands in for the page adapter. It "reads" a fictional game table held in
 * memory, so the prototype needs no game, no account and no network.
 */
export class FixtureGameStateSource implements GameStateSource {
  readonly info = {
    id: 'fixture',
    version: '0.1-demo',
    pageLabel: 'Sample game page (fictional)',
    real: false,
  };

  private readonly listeners = new Set<() => void>();
  private readonly scenarioIdState = signal<DemoScenarioId>('solo-mid');
  private readonly stepState = signal<0 | 1>(0);

  readonly scenarioId = this.scenarioIdState.asReadonly();
  readonly step = this.stepState.asReadonly();
  readonly scenario = computed(() => demoScenario(this.scenarioIdState()));
  /** What the sample table shows right now, whether or not the panel has read it. */
  readonly board = computed<DemoBoard>(() => this.scenario().boards[this.stepState()]);

  constructor(private readonly delayMs: number = READ_DELAY_MS) {}

  async read(): Promise<GameSnapshot> {
    if (this.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    return toSnapshot(this.scenarioIdState(), this.board(), new Date().toISOString());
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** A different sample game. The caller resets the panel, as a new match would. */
  setScenario(id: DemoScenarioId): void {
    this.scenarioIdState.set(id);
    this.stepState.set(0);
  }

  /** Applies the scenario's simulated change to the sample table. */
  applyChange(): void {
    if (this.stepState() === 1) return;
    this.stepState.set(1);
    this.notify();
  }

  undoChange(): void {
    if (this.stepState() === 0) return;
    this.stepState.set(0);
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}

function field<T>(value: T | DemoUnknown, observedAt: string): Field<T> {
  if (isDemoUnknown(value)) {
    return {
      detected: {
        state: 'unknown',
        reason: value.unknown,
        detail: value.detail,
        source: 'fixture',
        observedAt,
      },
    };
  }
  return { detected: { state: 'known', value, source: 'fixture', observedAt } };
}

function visibleCard(unit: DemoUnit, slot: number): VisibleCard {
  const card = demoCard(unit.cardId);
  return {
    slot,
    cardId: card.id,
    name: card.name,
    cost: card.cost,
    might: card.might,
    exhausted: unit.exhausted ?? false,
  };
}

export function toSnapshot(id: DemoScenarioId, board: DemoBoard, observedAt: string): GameSnapshot {
  const hand: VisibleCard[] = board.hand.map((cardId, slot) => visibleCard({ cardId }, slot));
  const battlefields: Battlefield[] = board.battlefields.map((battlefield, slot) => ({
    slot,
    name: battlefield.name,
    self: battlefield.self.map(visibleCard),
    opponent: battlefield.opponent.map(visibleCard),
  }));
  return {
    schemaVersion: 1,
    matchKey: `demo:${id}`,
    adapter: { id: 'fixture', version: '0.1-demo' },
    scalars: {
      mode: field(board.mode, observedAt),
      activePlayer: field(board.activePlayer, observedAt),
      turnNumber: field(board.turnNumber, observedAt),
      phase: field(board.phase, observedAt),
      selfScore: field(board.selfScore, observedAt),
      opponentScore: field(board.opponentScore, observedAt),
      selfResourcesAvailable: field(board.selfResourcesAvailable, observedAt),
      selfResourcesExhausted: field(board.selfResourcesExhausted, observedAt),
      opponentHandCount: field(board.opponentHandCount, observedAt),
    },
    hand: field<readonly VisibleCard[]>(hand, observedAt),
    battlefields: field<readonly Battlefield[]>(battlefields, observedAt),
  };
}
