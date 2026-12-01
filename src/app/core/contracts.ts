/**
 * Data contracts used by the side panel.
 *
 * This is the subset of docs/IMPLEMENTATION_PLAN.md §9 that the prototype needs.
 * The rules it encodes are the ones that matter:
 *  - unknown is a value, distinct from empty or zero;
 *  - every value carries where it came from;
 *  - a manual correction never replaces what was detected;
 *  - there is no field that can hold an opponent's hand contents, a deck order
 *    or a face-down card. Hidden zones are absent from the model by design.
 */

export type Source = 'page' | 'manual' | 'fixture';

export type UnknownReason =
  | 'not-observed'
  | 'not-visible'
  | 'unsupported-field'
  | 'page-version-mismatch'
  | 'adapter-error'
  | 'rights-unconfirmed';

export type Observation<T> =
  | { readonly state: 'known'; readonly value: T; readonly source: Source; readonly observedAt: string }
  | {
      readonly state: 'unknown';
      readonly reason: UnknownReason;
      readonly source: Source;
      readonly observedAt: string;
      readonly detail?: string;
    };

export interface Override<T> {
  readonly value: T;
  readonly setAt: string;
}

/** What the adapter reported, plus an optional user correction kept alongside it. */
export interface Field<T> {
  readonly detected: Observation<T>;
  readonly override?: Override<T>;
}

export type Effective<T> =
  | { readonly known: true; readonly value: T; readonly origin: Source }
  | { readonly known: false; readonly reason: UnknownReason; readonly detail?: string };

export function effective<T>(field: Field<T>): Effective<T> {
  if (field.override) {
    return { known: true, value: field.override.value, origin: 'manual' };
  }
  const d = field.detected;
  return d.state === 'known'
    ? { known: true, value: d.value, origin: d.source }
    : { known: false, reason: d.reason, detail: d.detail };
}

export type MatchMode = 'solo' | 'multiplayer';
export type Seat = 'self' | 'opponent';

/** Single-value fields the user can review and correct one by one. */
export interface ScalarFields {
  mode: MatchMode;
  activePlayer: Seat;
  turnNumber: number;
  phase: string;
  selfScore: number;
  opponentScore: number;
  selfResourcesAvailable: number;
  selfResourcesExhausted: number;
  /** A count only, and only because the count itself is shown on screen. */
  opponentHandCount: number;
}

export type ScalarFieldId = keyof ScalarFields;

export const SCALAR_FIELD_IDS: readonly ScalarFieldId[] = [
  'mode',
  'activePlayer',
  'turnNumber',
  'phase',
  'selfScore',
  'opponentScore',
  'selfResourcesAvailable',
  'selfResourcesExhausted',
  'opponentHandCount',
];

/** A face-up card the player can see. */
export interface VisibleCard {
  readonly slot: number;
  readonly cardId: string;
  readonly name: string;
  readonly cost: number | null;
  readonly might: number | null;
  readonly exhausted: boolean;
}

export interface Battlefield {
  readonly slot: number;
  readonly name: string;
  readonly self: readonly VisibleCard[];
  readonly opponent: readonly VisibleCard[];
}

export interface GameSnapshot {
  readonly schemaVersion: 1;
  /** App-generated. Never a room URL or room code. */
  readonly matchKey: string;
  readonly adapter: { readonly id: string; readonly version: string };
  readonly scalars: { readonly [K in ScalarFieldId]: Field<ScalarFields[K]> };
  /** The player's own hand, which they can see. */
  readonly hand: Field<readonly VisibleCard[]>;
  readonly battlefields: Field<readonly Battlefield[]>;
}

/** Effective value of one scalar field, for code that walks all of them. */
export function effectiveScalar(
  snapshot: GameSnapshot,
  id: ScalarFieldId,
): Effective<ScalarFields[ScalarFieldId]> {
  return effective(snapshot.scalars[id] as Field<ScalarFields[ScalarFieldId]>);
}

export type Overrides ={ readonly [K in ScalarFieldId]?: Override<ScalarFields[K]> };

export interface Deck {
  readonly id: string;
  readonly name: string;
  readonly version: number;
  readonly fictional: boolean;
  readonly entries: readonly { readonly name: string; readonly count: number }[];
}

export type CheckResult = 'pass' | 'fail' | 'unknown';

/** Advisory only. A check never declares a play legal. */
export interface RulesCheck {
  readonly checkId: string;
  readonly checkVersion: number;
  readonly title: string;
  readonly result: CheckResult;
  readonly explanation: string;
  /** What this check does not cover. */
  readonly scope: string;
}

export interface AdviceRequest {
  readonly requestId: string;
  readonly revision: string;
  readonly snapshot: GameSnapshot;
  readonly deck: { readonly id: string; readonly name: string; readonly version: number } | null;
}

export type AdviceOutcome = 'recommendation' | 'needs-correction' | 'insufficient-data';

export interface Advice {
  readonly requestId: string;
  readonly revision: string;
  readonly generatedAt: string;
  readonly outcome: AdviceOutcome;
  readonly recommendation?: {
    readonly summary: string;
    readonly rationale: string;
    readonly steps: readonly string[];
  };
  readonly alternatives: readonly { readonly summary: string; readonly when: string }[];
  readonly checks: readonly RulesCheck[];
  readonly unknowns: readonly string[];
  readonly assumptions: readonly string[];
  readonly missingFields: readonly ScalarFieldId[];
  /** Only sources that were actually used for this response. */
  readonly sources: readonly { readonly noteId: string; readonly title: string; readonly kind: string }[];
  readonly provenance: string;
}

export type StaleReason = 'board-changed' | 'manual-edit' | 'deck-changed' | 'superseded';

export interface AdviceRecord {
  readonly requestId: string;
  readonly revision: string;
  readonly askedAt: string;
  readonly deckName: string | null;
  readonly modeAtRequest: MatchMode | 'unknown';
  readonly status: 'pending' | 'ready' | 'failed';
  readonly advice?: Advice;
  readonly error?: string;
  /** Sticky: once true it never returns to false. */
  readonly stale: boolean;
  readonly staleReason?: StaleReason;
  readonly feedback?: 'up' | 'down';
}
