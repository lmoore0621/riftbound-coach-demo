import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject } from '@angular/core';
import { CoachStore } from '../core/coach-store';
import { StaleReason } from '../core/contracts';
import { shortRevision } from '../core/revision';
import { FIELD_LABELS } from './state-editor';

function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    const overflowY = getComputedStyle(node).overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) {
      return node;
    }
  }
  return null;
}

const STALE_TEXT: Readonly<Record<StaleReason, string>> = {
  'board-changed': 'The board changed after this advice was requested.',
  'manual-edit': 'You changed a value after this advice was requested.',
  'deck-changed': 'You changed the deck after this advice was requested.',
  superseded: 'Replaced by a newer request.',
};

@Component({
  selector: 'rc-advice-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section aria-labelledby="rc-advice-title" class="border-line border-t px-4 py-4">
      <h3 id="rc-advice-title" class="section-title">Advice</h3>

      <div class="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="btn btn-primary"
          [disabled]="!store.canAnalyze() || store.pending()"
          (click)="store.analyze()"
        >
          {{ store.current() ? 'Analyze again' : 'Analyze this position' }}
        </button>
        @if (store.pending()) {
          <button type="button" class="btn btn-quiet" (click)="store.cancel()">Cancel</button>
        }
      </div>
      <p class="text-muted mt-2 text-xs">
        @if (!store.detected()) {
          Read the page first. Advice is produced only when you ask for it.
        } @else {
          Advice is produced only when you click. Nothing is analyzed in the background.
        }
      </p>

      <div aria-live="polite">
        @if (store.current(); as record) {
          <div class="border-line bg-surface mt-3 rounded-lg border">
            <div class="border-line flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
              @if (record.status === 'pending') {
                <span class="badge badge-neutral">Working…</span>
              } @else if (record.stale) {
                <span class="badge badge-warn">Stale</span>
              } @else if (record.status === 'failed') {
                <span class="badge badge-bad">Failed</span>
              } @else {
                <span class="badge badge-ok">Current</span>
              }
              <span class="text-muted font-mono text-xs" title="Revision of the position this advice is for">
                {{ short(record.revision) }}
              </span>
            </div>

            @if (record.stale) {
              <p class="bg-warn-soft text-warn px-3 py-2 text-sm">
                {{ staleText(record.staleReason) }} It no longer matches what is on screen and stays marked
                stale. Analyze again for the current position.
              </p>
            }

            <div class="px-3 py-3">
              @if (record.status === 'pending') {
                <p class="text-sm">Preparing example advice for this position…</p>
                <p class="text-muted mt-1 text-xs">
                  In the prototype this is a short timer. No request leaves the page.
                </p>
              } @else if (record.status === 'failed') {
                <p role="alert" class="text-bad text-sm">{{ record.error }}</p>
              } @else if (record.advice; as advice) {
                @switch (advice.outcome) {
                  @case ('needs-correction') {
                    <p class="text-sm font-medium">More information is needed before advising.</p>
                    <p class="text-muted mt-1 text-sm">
                      The panel will not guess. Enter these under “Visible state”, then analyze again:
                    </p>
                    <ul class="mt-2 list-disc space-y-0.5 pl-5 text-sm">
                      @for (id of advice.missingFields; track id) {
                        <li>{{ fieldLabel(id) }}</li>
                      }
                    </ul>
                  }
                  @case ('insufficient-data') {
                    <p class="text-sm font-medium">No recommendation for this position.</p>
                  }
                  @default {
                    @if (advice.recommendation; as rec) {
                      <p class="text-muted text-xs font-medium tracking-wide uppercase">Suggested play</p>
                      <p class="mt-1 text-base leading-snug font-semibold">{{ rec.summary }}</p>
                      <p class="mt-2 text-sm">{{ rec.rationale }}</p>
                      <ol class="mt-2 list-decimal space-y-0.5 pl-5 text-sm">
                        @for (step of rec.steps; track step) {
                          <li>{{ step }}</li>
                        }
                      </ol>
                    }

                    @if (advice.alternatives.length > 0) {
                      <h4 class="section-title mt-4">Alternatives</h4>
                      <ul class="mt-1 space-y-1.5 text-sm">
                        @for (alt of advice.alternatives; track alt.summary) {
                          <li>
                            <span class="font-medium">{{ alt.summary }}</span>
                            <span class="text-muted"> {{ alt.when }}</span>
                          </li>
                        }
                      </ul>
                    }

                    <h4 class="section-title mt-4">Advisory checks</h4>
                    <ul class="mt-1 space-y-2 text-sm">
                      @for (check of advice.checks; track check.checkId) {
                        <li>
                          <div class="flex items-center justify-between gap-2">
                            <span class="font-medium">{{ check.title }}</span>
                            <span
                              class="badge"
                              [class.badge-ok]="check.result === 'pass'"
                              [class.badge-bad]="check.result === 'fail'"
                              [class.badge-warn]="check.result === 'unknown'"
                            >
                              {{ check.result === 'pass' ? 'Pass' : check.result === 'fail' ? 'Fail' : 'Unknown' }}
                            </span>
                          </div>
                          <p>{{ check.explanation }}</p>
                          <p class="text-muted text-xs">{{ check.scope }}</p>
                        </li>
                      }
                    </ul>
                    <p class="text-muted mt-2 text-xs">
                      Checks are advisory and cover only what each one states. Passing them does not mean a
                      play is legal.
                    </p>
                  }
                }

                @if (advice.unknowns.length > 0) {
                  <h4 class="section-title mt-4">What the panel does not know</h4>
                  <ul class="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                    @for (item of advice.unknowns; track item) {
                      <li>{{ item }}</li>
                    }
                  </ul>
                }

                @if (advice.assumptions.length > 0) {
                  <h4 class="section-title mt-4">Assumptions</h4>
                  <ul class="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                    @for (item of advice.assumptions; track item) {
                      <li>{{ item }}</li>
                    }
                  </ul>
                }

                @if (advice.sources.length > 0) {
                  <h4 class="section-title mt-4">Strategy notes used</h4>
                  <ul class="mt-1 space-y-0.5 text-sm">
                    @for (source of advice.sources; track source.noteId) {
                      <li>
                        <span class="font-mono text-xs">{{ source.noteId }}</span> {{ source.title }}
                        <span class="text-muted">({{ source.kind }})</span>
                      </li>
                    }
                  </ul>
                }

                <p class="bg-sunken text-muted mt-4 rounded-md px-2 py-1.5 text-xs">{{ advice.provenance }}</p>

                <div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span class="text-muted">Was this useful?</span>
                  <button
                    type="button"
                    class="btn btn-quiet"
                    [attr.aria-pressed]="record.feedback === 'up'"
                    [class.bg-accent-soft]="record.feedback === 'up'"
                    (click)="store.rate(record.requestId, 'up')"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    class="btn btn-quiet"
                    [attr.aria-pressed]="record.feedback === 'down'"
                    [class.bg-accent-soft]="record.feedback === 'down'"
                    (click)="store.rate(record.requestId, 'down')"
                  >
                    No
                  </button>
                  @if (record.feedback) {
                    <span class="text-muted text-xs">Noted. In the prototype this stays in this tab.</span>
                  }
                </div>
              }
            </div>
          </div>
        }
      </div>

      @if (store.history().length > 0) {
        <h4 class="section-title mt-4">Earlier in this game</h4>
        <ul class="mt-1 space-y-1.5 text-sm">
          @for (item of history(); track item.requestId) {
            <li class="flex items-start justify-between gap-2">
              <span class="text-muted min-w-0">{{ item.summary }}</span>
              <span class="badge badge-warn shrink-0">Stale</span>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class AdviceView {
  protected readonly store = inject(CoachStore);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  constructor() {
    // The panel is tall. When the user asks for advice, bring the answer into view.
    let lastSeen = '';
    effect(() => {
      const record = this.store.current();
      const key = record ? `${record.requestId}:${record.status}` : '';
      if (key === lastSeen) return;
      lastSeen = key;
      if (record) setTimeout(() => this.reveal(), 0);
    });
  }

  private reveal(): void {
    const element = this.host.nativeElement;
    if (typeof element.scrollIntoView !== 'function') return;
    const reduceMotion =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduceMotion ? 'auto' : 'smooth';

    // Scroll the panel's own scroll area when it has one, so the surrounding page stays put.
    const scroller = scrollParent(element);
    if (scroller) {
      const offset = element.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scroller.scrollTo({ top: scroller.scrollTop + offset, behavior });
    } else {
      element.scrollIntoView({ block: 'start', behavior });
    }
  }

  protected readonly history = computed(() =>
    this.store.history().map((record) => ({
      requestId: record.requestId,
      summary:
        record.advice?.recommendation?.summary ??
        (record.advice?.outcome === 'needs-correction'
          ? 'More information was needed.'
          : 'No recommendation.'),
    })),
  );

  protected short(revision: string): string {
    return shortRevision(revision);
  }

  protected staleText(reason: StaleReason | undefined): string {
    return STALE_TEXT[reason ?? 'board-changed'];
  }

  protected fieldLabel(id: keyof typeof FIELD_LABELS): string {
    return FIELD_LABELS[id];
  }
}
