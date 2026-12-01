import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CoachStore } from '../core/coach-store';

@Component({
  selector: 'rc-connection-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="rc-page-title" class="px-4 py-4">
      <h3 id="rc-page-title" class="section-title">Page</h3>

      <dl class="mt-2 space-y-1.5 text-sm">
        <div class="flex items-baseline justify-between gap-3">
          <dt class="text-muted">Reading from</dt>
          <dd class="text-right">{{ store.source.info.pageLabel }}</dd>
        </div>
        <div class="flex items-baseline justify-between gap-3">
          <dt class="text-muted">Adapter</dt>
          <dd class="font-mono text-xs">{{ store.source.info.id }} {{ store.source.info.version }}</dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-muted">Match mode</dt>
          <dd>
            @if (!store.detected()) {
              <span class="text-muted">Not read yet</span>
            } @else {
              @switch (store.mode()) {
                @case ('solo') {
                  <span class="badge badge-accent">Solo practice</span>
                }
                @case ('multiplayer') {
                  <span class="badge badge-accent">Live multiplayer</span>
                }
                @default {
                  <span class="badge badge-warn">Unknown</span>
                }
              }
            }
          </dd>
        </div>
        <div class="flex items-baseline justify-between gap-3">
          <dt class="text-muted">Last read</dt>
          <dd class="text-right" aria-live="polite">{{ lastRead() }}</dd>
        </div>
      </dl>

      @if (store.detected() && store.mode() === 'unknown') {
        <p class="text-muted mt-2 text-xs">
          The page does not show whether this is a solo or a multiplayer game. Reading and advice work the
          same either way.
        </p>
      }

      @if (store.readError(); as error) {
        <p role="alert" class="bg-bad-soft text-bad mt-3 rounded-md px-3 py-2 text-sm">{{ error }}</p>
      }

      <div class="mt-3 flex items-center gap-3">
        <button
          type="button"
          class="btn"
          [class.btn-primary]="!store.detected()"
          [class.btn-quiet]="store.detected()"
          [disabled]="store.reading()"
          (click)="store.read()"
        >
          {{ store.reading() ? 'Reading…' : store.detected() ? 'Read again' : 'Read visible state' }}
        </button>
      </div>

      <p class="text-muted mt-3 text-xs">
        @if (!store.detected()) {
          Nothing has been read. The page is read only after you click.
        } @else {
          While this panel is open on this game it re-reads when the page changes, so advice that no
          longer matches the board is flagged.
        }
      </p>
    </section>
  `,
})
export class ConnectionCard {
  protected readonly store = inject(CoachStore);

  protected readonly lastRead = computed(() => {
    const at = this.store.lastReadAt();
    if (!at) return 'Never';
    const time = new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const count = this.store.readCount();
    return count > 1 ? `${time} (${count} reads)` : time;
  });
}
