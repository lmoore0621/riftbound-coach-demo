import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CoachStore } from '../core/coach-store';
import { AdviceView } from './advice-view';
import { ConnectionCard } from './connection-card';
import { DeckPicker } from './deck-picker';
import { StateEditor } from './state-editor';

/**
 * The side panel as the extension will show it. It depends only on CoachStore,
 * so the same component runs inside this prototype page and, later, inside
 * Chrome's side panel with a real page adapter behind it.
 */
@Component({
  selector: 'rc-side-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConnectionCard, StateEditor, DeckPicker, AdviceView],
  template: `
    <div class="bg-surface text-ink">
      <header class="border-line flex items-center justify-between gap-3 border-b px-4 py-3">
        <div class="min-w-0">
          <h2 class="text-base leading-tight font-semibold">Riftbound Coach</h2>
          <p class="text-muted text-xs">
            Advice source: {{ store.provider.info.label }}
          </p>
        </div>
        <span class="badge badge-warn">Prototype</span>
      </header>

      <rc-connection-card />
      <rc-state-editor />
      <rc-deck-picker />
      <rc-advice-view />

      <section aria-labelledby="rc-about-title" class="border-line bg-sunken border-t px-4 py-4">
        <h3 id="rc-about-title" class="section-title">About</h3>
        <ul class="text-muted mt-2 list-disc space-y-1 pl-5 text-xs">
          <li>Reads only what is face-up on your own screen, and only when you ask.</li>
          <li>Never reads hidden cards, network traffic or other tabs. Never plays for you.</li>
          <li>Not for use in tournament or other competitive play.</li>
          <li>
            Unofficial fan-made prototype. Not endorsed or sponsored by Riot Games. Riftbound and Riot
            Games are trademarks of Riot Games, Inc.
          </li>
        </ul>
      </section>
    </div>
  `,
})
export class SidePanel {
  protected readonly store = inject(CoachStore);
}
