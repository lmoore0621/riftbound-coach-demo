import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CoachStore } from './core/coach-store';
import { DemoTable } from './demo/demo-table';
import { FixtureGameStateSource } from './demo/fixture-source';
import { DEMO_CARDS, DEMO_SCENARIOS, DemoScenarioId } from './demo/fixtures';
import { SidePanel } from './sidepanel/side-panel';

/**
 * The prototype page: a fictional game table on the left and the side panel on
 * the right, the way the two would sit in a browser window.
 */
@Component({
  selector: 'rc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoTable, SidePanel],
  template: `
    <div class="min-h-dvh">
      <div role="note" class="border-line bg-warn-soft text-warn border-b text-sm">
        <div class="mx-auto flex max-w-7xl flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2">
          <strong class="text-xs tracking-wide uppercase">Prototype demo</strong>
          <span>
            Fictional cards and sample data only. No AI provider is connected. Not reviewed or approved by
            Riot Games.
          </span>
        </div>
      </div>

      <header class="mx-auto max-w-7xl px-4 pt-8 pb-2">
        <h1 class="text-3xl font-semibold tracking-tight text-balance">Riftbound Coach</h1>
        <p class="text-muted mt-2 max-w-3xl text-pretty">
          A planned Chrome side-panel extension. When the player asks, it reads the position that is
          face-up on their own screen and suggests a play, with its reasoning and with what it does not
          know. This page walks through that flow using made-up cards. It is not connected to a game, an
          account or an AI service.
        </p>
        <p class="border-line bg-surface mt-4 max-w-3xl rounded-lg border px-4 py-3 text-sm">
          <strong>Intended use.</strong> On-demand advice is intended for both
          <strong>solo practice</strong> and <strong>live multiplayer</strong> games. The flow is the
          same in each: nothing is read or analyzed until the player clicks.
        </p>
      </header>

      <main class="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div class="min-w-0 space-y-6">
          <section aria-labelledby="rc-try-title" class="border-line bg-surface rounded-xl border p-4">
            <h2 id="rc-try-title" class="text-lg font-semibold">Try the flow</h2>
            <ol class="mt-3 space-y-2">
              @for (step of steps(); track step.title; let index = $index) {
                <li class="flex gap-3">
                  <span
                    class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold"
                    [class.bg-ok-soft]="step.done"
                    [class.text-ok]="step.done"
                    [class.border-transparent]="step.done || step.current"
                    [class.bg-accent]="step.current"
                    [class.text-accent-ink]="step.current"
                    [class.border-line-strong]="!step.done && !step.current"
                    [class.text-muted]="!step.done && !step.current"
                  >
                    {{ step.done ? '✓' : index + 1 }}
                  </span>
                  <div class="min-w-0 text-sm">
                    <span class="font-medium">{{ step.title }}</span>
                    @if (step.done) {
                      <span class="sr-only"> (done)</span>
                    }
                    <span class="text-muted"> {{ step.hint }}</span>
                  </div>
                </li>
              }
            </ol>
          </section>

          <section aria-labelledby="rc-sample-title" class="space-y-3">
            <div class="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="rc-sample-title" class="text-lg font-semibold">Sample game</h2>
                <p class="text-muted text-sm">
                  A fictional table standing in for the game page the player would have open.
                </p>
              </div>
              <div class="flex flex-wrap gap-1" role="group" aria-label="Sample game">
                @for (scenario of scenarios; track scenario.id) {
                  <button
                    type="button"
                    class="btn"
                    [class.btn-primary]="source.scenarioId() === scenario.id"
                    [class.btn-quiet]="source.scenarioId() !== scenario.id"
                    [attr.aria-pressed]="source.scenarioId() === scenario.id"
                    (click)="selectScenario(scenario.id)"
                  >
                    {{ scenario.tab }}
                  </button>
                }
              </div>
            </div>

            <p class="text-sm">
              <strong>{{ source.scenario().title }}.</strong> {{ source.scenario().blurb }}
            </p>

            <rc-demo-table [board]="source.board()" />

            <div class="border-line bg-surface flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
              <div class="min-w-0 text-sm">
                <div class="font-medium">Change the board</div>
                <div class="text-muted" aria-live="polite">
                  @if (source.step() === 1) {
                    Applied: {{ source.scenario().changeDescription }}
                  } @else {
                    Simulates a move on the sample table, as would happen during a game.
                  }
                </div>
              </div>
              @if (source.step() === 0) {
                <button type="button" class="btn btn-quiet" (click)="source.applyChange()">
                  {{ source.scenario().changeLabel }}
                </button>
              } @else {
                <button type="button" class="btn btn-quiet" (click)="source.undoChange()">Undo the change</button>
              }
            </div>
          </section>
        </div>

        <aside aria-label="Side panel preview" class="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <div class="border-line-strong overflow-hidden rounded-xl border shadow-lg">
            <div class="border-line bg-sunken text-muted flex items-center justify-between border-b px-3 py-1.5 text-xs">
              <span>Browser side panel</span>
              <span>as it would appear in Chrome</span>
            </div>
            <div class="lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto">
              <rc-side-panel />
            </div>
          </div>
        </aside>
      </main>

      <section class="mx-auto grid max-w-7xl gap-6 px-4 pb-6 md:grid-cols-2">
        <div class="border-line bg-surface rounded-xl border p-5">
          <h2 class="text-lg font-semibold">How it is designed to behave</h2>
          <ul class="mt-3 list-disc space-y-2 pl-5 text-sm">
            <li><strong>On request only.</strong> Reading the page and analyzing a position each need a click. There is no automatic or background analysis.</li>
            <li><strong>Visible information only.</strong> It reads what is face-up on the player’s own screen. The opponent’s hand, deck order and face-down cards are never read, and the data model has no place to store them.</li>
            <li><strong>Read-only.</strong> It never plays a card, clicks for the player or changes the page. It does not intercept network traffic.</li>
            <li><strong>Solo and live multiplayer.</strong> The same on-demand flow is intended for both. When the mode cannot be seen it is shown as unknown.</li>
            <li><strong>Honest about gaps.</strong> A value it could not read is shown as unknown with the reason, and can be entered by hand. Hand-entered values are always labelled as such.</li>
            <li><strong>Advisory checks.</strong> Checks report pass, fail or unknown within a stated scope. The tool does not enforce rules and never calls a play or a deck legal.</li>
            <li><strong>Stale stays stale.</strong> Advice is tied to the exact position it was requested for. If the board changes, the advice is marked stale.</li>
          </ul>
        </div>

        <div class="border-line bg-surface rounded-xl border p-5">
          <h2 class="text-lg font-semibold">What this prototype is</h2>
          <ul class="mt-3 list-disc space-y-2 pl-5 text-sm">
            <li>A mock-up of the intended user flow, running entirely in this browser tab.</li>
            <li>The side panel shown here is the component the extension is planned to use. The game table beside it is a stand-in.</li>
            <li>All {{ cardCount }} cards, the decks, the battlefields, the rules used by the checks and the strategy notes are invented for this demo. None of it is real Riftbound card data.</li>
            <li>The example advice is hand-written and chosen by simple arithmetic. No AI model is called.</li>
            <li>The page makes no network requests after it loads, and stores nothing.</li>
          </ul>
          <h2 class="mt-5 text-lg font-semibold">What it is not</h2>
          <ul class="mt-3 list-disc space-y-2 pl-5 text-sm">
            <li>Not a working extension. Nothing has been built against a real game page yet.</li>
            <li>Not a game client or simulator. It does not let anyone play Riftbound.</li>
            <li>Not intended for tournament or other competitive play.</li>
          </ul>
        </div>
      </section>

      <footer class="border-line text-muted mx-auto max-w-7xl border-t px-4 py-6 text-xs">
        <p>
          Riftbound Coach is an unofficial, fan-made prototype. It is not endorsed or sponsored by Riot
          Games and has not been reviewed or approved by Riot Games. Riftbound and Riot Games are
          trademarks or registered trademarks of Riot Games, Inc. No Riot artwork, card text or other
          assets are used on this page.
        </p>
      </footer>
    </div>
  `,
})
export class App {
  protected readonly store = inject(CoachStore);
  protected readonly source = inject(FixtureGameStateSource);

  protected readonly scenarios = DEMO_SCENARIOS;
  protected readonly cardCount = DEMO_CARDS.length;

  protected readonly steps = computed(() => {
    const current = this.store.current();
    const hasHistory = this.store.history().length > 0;
    const read = this.store.detected() !== null;
    const asked = current !== null || hasHistory;
    const answered = current?.status === 'ready' || hasHistory;
    const stale = current?.stale === true || hasHistory;

    const steps = [
      {
        title: 'Read the visible state.',
        hint: 'Click “Read visible state” in the side panel. Nothing is read before that.',
        done: read,
      },
      {
        title: 'Review what was read.',
        hint: 'Each value shows where it came from. Unknown values say why, and any value can be corrected.',
        done: read && asked,
      },
      {
        title: 'Ask for advice.',
        hint: 'Click “Analyze this position”. Advice is only ever produced on request.',
        done: asked,
      },
      {
        title: 'Read the advice.',
        hint: 'A suggested play with its reasoning, advisory checks and what the panel does not know.',
        done: answered,
      },
      {
        title: 'Change the board.',
        hint: 'Use the button under the sample table. The advice is marked stale and stays stale.',
        done: stale,
      },
    ];
    const firstOpen = steps.findIndex((step) => !step.done);
    return steps.map((step, index) => ({ ...step, current: index === firstOpen }));
  });

  protected selectScenario(id: DemoScenarioId): void {
    if (id === this.source.scenarioId()) return;
    this.source.setScenario(id);
    // A different game: nothing from the previous one carries over.
    this.store.reset();
  }
}
