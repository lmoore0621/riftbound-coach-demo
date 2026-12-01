import { InjectionToken } from '@angular/core';
import { Advice, AdviceRequest, Deck, GameSnapshot } from './contracts';

/**
 * Where the visible game state comes from.
 *
 * The prototype provides a fixture. The extension will provide a read-only
 * adapter over the page the user invoked it on. The side panel does not know
 * which one it is talking to.
 */
export interface GameStateSource {
  readonly info: {
    readonly id: string;
    readonly version: string;
    /** Shown to the user, e.g. "Sample game page (fictional)". */
    readonly pageLabel: string;
    readonly real: boolean;
  };
  /** Reads the currently visible state. Called only after the user asks. */
  read(): Promise<GameSnapshot>;
  /** A bare signal that something changed. It carries no data. */
  onChange(listener: () => void): () => void;
}

/** Produces advice for a frozen request. */
export interface AdviceProvider {
  readonly info: {
    readonly id: string;
    readonly label: string;
    /** True only for a real model provider. The prototype's is false. */
    readonly live: boolean;
  };
  generate(request: AdviceRequest, signal: AbortSignal): Promise<Advice>;
}

export const GAME_STATE_SOURCE = new InjectionToken<GameStateSource>('GameStateSource');
export const ADVICE_PROVIDER = new InjectionToken<AdviceProvider>('AdviceProvider');
export const DECKS = new InjectionToken<readonly Deck[]>('Decks');
