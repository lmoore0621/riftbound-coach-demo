import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CoachStore } from '../core/coach-store';

@Component({
  selector: 'rc-deck-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="rc-deck-title" class="border-line border-t px-4 py-4">
      <h3 id="rc-deck-title" class="section-title">Deck</h3>

      <label for="rc-deck-select" class="text-muted mt-2 block text-xs">Your deck (optional)</label>
      <select
        #select
        id="rc-deck-select"
        class="field-input mt-1"
        (change)="store.selectDeck(select.value || null)"
      >
        <option value="" [selected]="store.deckId() === null">No deck selected</option>
        @for (deck of store.decks; track deck.id) {
          <option [value]="deck.id" [selected]="store.deckId() === deck.id">{{ deck.name }}</option>
        }
      </select>

      @if (store.selectedDeck(); as deck) {
        <ul class="text-muted mt-2 grid grid-cols-1 gap-x-4 text-xs">
          @for (entry of deck.entries; track entry.name) {
            <li><span class="text-ink font-mono">{{ entry.count }}×</span> {{ entry.name }}</li>
          }
        </ul>
        <p class="text-muted mt-2 text-xs">
          Saved as version {{ deck.version }}. The panel does not check whether a deck is tournament-legal
          and never describes one as legal.
        </p>
      } @else {
        <p class="text-muted mt-2 text-xs">Without a deck, advice uses the visible position only.</p>
      }
    </section>
  `,
})
export class DeckPicker {
  protected readonly store = inject(CoachStore);
}
