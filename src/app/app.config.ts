import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { CoachStore } from './core/coach-store';
import { ADVICE_PROVIDER, DECKS, GAME_STATE_SOURCE } from './core/ports';
import { FixtureGameStateSource } from './demo/fixture-source';
import { DEMO_DECKS } from './demo/fixtures';
import { SampleAdviceProvider } from './demo/sample-advice-provider';

/**
 * Prototype wiring: a fictional game table, fictional decks and a sample
 * provider that calls no AI model. The extension build will swap these three
 * providers for the real page adapter, saved decks and the server-side
 * provider; the side panel components stay the same.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: FixtureGameStateSource, useFactory: () => new FixtureGameStateSource() },
    { provide: GAME_STATE_SOURCE, useExisting: FixtureGameStateSource },
    { provide: ADVICE_PROVIDER, useFactory: () => new SampleAdviceProvider() },
    { provide: DECKS, useValue: DEMO_DECKS },
    {
      provide: CoachStore,
      useFactory: () => new CoachStore(inject(GAME_STATE_SOURCE), inject(ADVICE_PROVIDER), inject(DECKS)),
    },
  ],
};
