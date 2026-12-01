import {
  Battlefield,
  GameSnapshot,
  SCALAR_FIELD_IDS,
  VisibleCard,
  effective,
  effectiveScalar,
} from './contracts';

/**
 * Canonical revision of the state advice depends on.
 *
 * Input: effective values only (detected value, or the user's correction).
 * Left out on purpose: timestamps, where a value came from, the match key,
 * display names and anything else that can change without the position changing.
 *
 * "r1" is the version of these canonicalisation rules. Change the rules, bump it.
 */
export const REVISION_PREFIX = 'r1';

/** Deterministic JSON: object keys sorted, arrays kept in their given order. */
export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const body = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`)
    .join(',');
  return `{${body}}`;
}

function cardInput(card: VisibleCard) {
  return { slot: card.slot, cardId: card.cardId, exhausted: card.exhausted };
}

function bySlot<T extends { slot: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.slot - b.slot);
}

function battlefieldInput(battlefield: Battlefield) {
  return {
    slot: battlefield.slot,
    self: bySlot(battlefield.self).map(cardInput),
    opponent: bySlot(battlefield.opponent).map(cardInput),
  };
}

/** The exact structure that gets hashed. Exported so tests can inspect it. */
export function revisionInput(snapshot: GameSnapshot): unknown {
  const scalars: Record<string, unknown> = {};
  for (const id of SCALAR_FIELD_IDS) {
    const value = effectiveScalar(snapshot, id);
    scalars[id] = value.known ? { v: value.value } : { u: value.reason };
  }
  const hand = effective(snapshot.hand);
  const battlefields = effective(snapshot.battlefields);
  return {
    scalars,
    hand: hand.known ? { v: bySlot(hand.value).map(cardInput) } : { u: hand.reason },
    battlefields: battlefields.known
      ? { v: bySlot(battlefields.value).map(battlefieldInput) }
      : { u: battlefields.reason },
  };
}

export async function computeRevision(snapshot: GameSnapshot): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalize(revisionInput(snapshot)));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${REVISION_PREFIX}:${hex}`;
}

/** Short form for display, e.g. "r1:3fa9…c21e". */
export function shortRevision(revision: string): string {
  const [prefix, hex = ''] = revision.split(':');
  return hex.length > 12 ? `${prefix}:${hex.slice(0, 6)}…${hex.slice(-4)}` : revision;
}
