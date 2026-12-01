import { computed, signal } from '@angular/core';
import {
  AdviceRecord,
  Deck,
  GameSnapshot,
  MatchMode,
  Overrides,
  SCALAR_FIELD_IDS,
  ScalarFieldId,
  ScalarFields,
  StaleReason,
  effective,
  effectiveScalar,
} from './contracts';
import { AdviceProvider, GameStateSource } from './ports';
import { computeRevision } from './revision';

const HISTORY_LIMIT = 5;

export interface CoachStoreOptions {
  readonly now?: () => string;
  readonly newId?: () => string;
}

/**
 * State and behaviour of the side panel, independent of Angular components,
 * of Chrome and of where the data comes from.
 *
 * Rules it enforces:
 *  - nothing is read until the user asks (`read`), even if the page changes;
 *  - a correction sits beside the detected value and never overwrites it;
 *  - advice is tied to the revision it was requested for, and once the
 *    position, a correction or the deck changes it is stale for good;
 *  - a response for anything but the latest request is ignored.
 */
export class CoachStore {
  private readonly now: () => string;
  private readonly newId: () => string;
  private readonly unsubscribe: () => void;

  private readonly detectedState = signal<GameSnapshot | null>(null);
  private readonly overridesState = signal<Overrides>({});
  private readonly readingState = signal(false);
  private readonly lastReadAtState = signal<string | null>(null);
  private readonly readCountState = signal(0);
  private readonly readErrorState = signal<string | null>(null);
  private readonly revisionState = signal<string | null>(null);
  private readonly deckIdState = signal<string | null>(null);
  private readonly currentState = signal<AdviceRecord | null>(null);
  private readonly historyState = signal<readonly AdviceRecord[]>([]);

  private revisionSeq = 0;
  private latestRequestId: string | null = null;
  private abort: AbortController | null = null;

  readonly detected = this.detectedState.asReadonly();
  readonly overrides = this.overridesState.asReadonly();
  readonly reading = this.readingState.asReadonly();
  readonly lastReadAt = this.lastReadAtState.asReadonly();
  readonly readCount = this.readCountState.asReadonly();
  readonly readError = this.readErrorState.asReadonly();
  readonly revision = this.revisionState.asReadonly();
  readonly deckId = this.deckIdState.asReadonly();
  readonly current = this.currentState.asReadonly();
  readonly history = this.historyState.asReadonly();

  /** Detected snapshot with the user's corrections attached to their fields. */
  readonly snapshot = computed<GameSnapshot | null>(() => {
    const detected = this.detectedState();
    if (!detected) return null;
    return withOverrides(detected, this.overridesState());
  });

  readonly missingFields = computed<readonly ScalarFieldId[]>(() => {
    const snapshot = this.snapshot();
    if (!snapshot) return [];
    return SCALAR_FIELD_IDS.filter((id) => !effectiveScalar(snapshot, id).known);
  });

  readonly mode = computed<MatchMode | 'unknown'>(() => {
    const snapshot = this.snapshot();
    if (!snapshot) return 'unknown';
    const mode = effective(snapshot.scalars.mode);
    return mode.known ? mode.value : 'unknown';
  });

  readonly selectedDeck = computed<Deck | null>(
    () => this.decks.find((deck) => deck.id === this.deckIdState()) ?? null,
  );

  readonly pending = computed(() => this.currentState()?.status === 'pending');
  readonly canAnalyze = computed(() => this.snapshot() !== null && !this.readingState());

  constructor(
    readonly source: GameStateSource,
    readonly provider: AdviceProvider,
    readonly decks: readonly Deck[],
    options: CoachStoreOptions = {},
  ) {
    this.now = options.now ?? (() => new Date().toISOString());
    this.newId = options.newId ?? (() => crypto.randomUUID());
    this.unsubscribe = source.onChange(() => void this.handlePageChange());
  }

  /** User-initiated read of the visible state. */
  async read(): Promise<void> {
    await this.capture('board-changed');
  }

  setOverride<K extends ScalarFieldId>(id: K, value: ScalarFields[K]): void {
    if (!this.detectedState()) return;
    this.overridesState.update((all) => ({ ...all, [id]: { value, setAt: this.now() } }));
    void this.refreshRevision('manual-edit');
  }

  clearOverride(id: ScalarFieldId): void {
    if (!(id in this.overridesState())) return;
    this.overridesState.update((all) => {
      const { [id]: _removed, ...rest } = all;
      return rest;
    });
    void this.refreshRevision('manual-edit');
  }

  selectDeck(id: string | null): void {
    if (id === this.deckIdState()) return;
    this.deckIdState.set(id);
    this.markStale('deck-changed');
  }

  /** User-initiated analysis of the current effective snapshot. */
  async analyze(): Promise<void> {
    const snapshot = this.snapshot();
    if (!snapshot) return;

    this.abort?.abort();
    this.archiveCurrent('superseded');

    const requestId = this.newId();
    this.latestRequestId = requestId;
    const controller = new AbortController();
    this.abort = controller;

    const revision = await computeRevision(snapshot);
    if (this.latestRequestId !== requestId) return;

    const deck = this.selectedDeck();
    const mode = effective(snapshot.scalars.mode);
    this.currentState.set({
      requestId,
      revision,
      askedAt: this.now(),
      deckName: deck?.name ?? null,
      modeAtRequest: mode.known ? mode.value : 'unknown',
      status: 'pending',
      stale: false,
    });

    try {
      const advice = await this.provider.generate(
        {
          requestId,
          revision,
          snapshot,
          deck: deck ? { id: deck.id, name: deck.name, version: deck.version } : null,
        },
        controller.signal,
      );
      // Out-of-order protection: only the latest request may update the panel.
      if (this.latestRequestId !== requestId) return;

      if (advice.requestId !== requestId || advice.revision !== revision) {
        this.patchCurrent(requestId, {
          status: 'failed',
          error: 'The response did not match the request, so it was discarded.',
        });
        return;
      }
      this.patchCurrent(requestId, { status: 'ready', advice });
      // The position may have moved while the request was in flight.
      const present = this.revisionState();
      if (present !== null && present !== revision) this.markStale('board-changed');
    } catch (error) {
      if (controller.signal.aborted || this.latestRequestId !== requestId) return;
      this.patchCurrent(requestId, {
        status: 'failed',
        error: error instanceof Error ? error.message : 'The request failed.',
      });
    }
  }

  cancel(): void {
    if (!this.pending()) return;
    this.abort?.abort();
    this.latestRequestId = null;
    this.currentState.set(null);
  }

  rate(requestId: string, feedback: 'up' | 'down'): void {
    this.patchCurrent(requestId, { feedback });
  }

  /** A different match or tab: nothing from the previous context survives. */
  reset(): void {
    this.abort?.abort();
    this.latestRequestId = null;
    this.revisionSeq++;
    this.detectedState.set(null);
    this.overridesState.set({});
    this.readingState.set(false);
    this.lastReadAtState.set(null);
    this.readCountState.set(0);
    this.readErrorState.set(null);
    this.revisionState.set(null);
    this.deckIdState.set(null);
    this.currentState.set(null);
    this.historyState.set([]);
  }

  dispose(): void {
    this.abort?.abort();
    this.unsubscribe();
  }

  private async handlePageChange(): Promise<void> {
    // Before the user has asked for a read, a page change is ignored entirely.
    if (!this.detectedState()) return;
    await this.capture('board-changed');
  }

  private async capture(reason: StaleReason): Promise<void> {
    this.readingState.set(true);
    this.readErrorState.set(null);
    try {
      const snapshot = await this.source.read();
      this.detectedState.set(snapshot);
      this.lastReadAtState.set(this.now());
      this.readCountState.update((count) => count + 1);
      await this.refreshRevision(reason);
    } catch (error) {
      // An untrusted read never leaves advice looking current.
      this.readErrorState.set(error instanceof Error ? error.message : 'The page could not be read.');
      this.markStale(reason);
    } finally {
      this.readingState.set(false);
    }
  }

  private async refreshRevision(reason: StaleReason): Promise<void> {
    const snapshot = this.snapshot();
    if (!snapshot) return;
    const seq = ++this.revisionSeq;
    const revision = await computeRevision(snapshot);
    if (seq !== this.revisionSeq) return;
    this.revisionState.set(revision);
    const current = this.currentState();
    if (current && current.revision !== revision) this.markStale(reason);
  }

  private markStale(reason: StaleReason): void {
    this.currentState.update((record) =>
      record && !record.stale ? { ...record, stale: true, staleReason: reason } : record,
    );
  }

  private patchCurrent(requestId: string, patch: Partial<AdviceRecord>): void {
    this.currentState.update((record) =>
      record && record.requestId === requestId ? { ...record, ...patch } : record,
    );
  }

  private archiveCurrent(reason: StaleReason): void {
    const record = this.currentState();
    if (!record) return;
    this.currentState.set(null);
    if (record.status !== 'ready') return;
    const archived: AdviceRecord = record.stale
      ? record
      : { ...record, stale: true, staleReason: reason };
    this.historyState.update((history) => [archived, ...history].slice(0, HISTORY_LIMIT));
  }
}

function withOverrides(detected: GameSnapshot, overrides: Overrides): GameSnapshot {
  const scalars: Record<string, unknown> = {};
  for (const id of SCALAR_FIELD_IDS) {
    const override = overrides[id];
    scalars[id] = override
      ? { detected: detected.scalars[id].detected, override }
      : { detected: detected.scalars[id].detected };
  }
  return { ...detected, scalars: scalars as GameSnapshot['scalars'] };
}
