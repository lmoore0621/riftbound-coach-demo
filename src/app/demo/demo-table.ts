import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DemoBoard, DemoUnit, demoCard, isDemoUnknown } from './fixtures';

@Component({
  selector: 'rc-card-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="border-line-strong bg-surface flex h-full min-h-20 w-full flex-col justify-between rounded-md border p-2 text-left shadow-sm"
      [class.opacity-60]="exhausted()"
    >
      <div class="flex items-start justify-between gap-1">
        <span class="text-xs leading-tight font-semibold">{{ card().name }}</span>
        <span class="bg-accent-soft text-accent-text shrink-0 rounded px-1 font-mono text-[11px]" title="Cost">
          {{ card().cost }}
        </span>
      </div>
      <div class="text-muted mt-1 flex items-end justify-between gap-1 text-[11px]">
        <span>{{ card().type }}{{ exhausted() ? ' · exhausted' : '' }}</span>
        @if (card().might !== null) {
          <span class="text-ink font-mono" title="Might">{{ card().might }} might</span>
        }
      </div>
    </div>
  `,
})
export class CardTile {
  readonly cardId = input.required<string>();
  readonly exhausted = input(false);
  protected readonly card = computed(() => demoCard(this.cardId()));
}

/**
 * A fictional game table. It stands in for the game page a player would have
 * open beside the side panel. It is not a copy of any real game client.
 */
@Component({
  selector: 'rc-demo-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardTile],
  template: `
    <div class="border-line bg-felt overflow-hidden rounded-xl border">
      <div class="border-line bg-surface flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-sm">
        <span class="font-medium">Sample game table</span>
        <div class="flex flex-wrap items-center gap-2">
          @if (modeLabel(); as label) {
            <span class="badge badge-neutral">{{ label }}</span>
          }
          <span class="text-muted">Turn {{ board().turnNumber }} · {{ board().activePlayer === 'self' ? 'Your turn' : 'Opponent’s turn' }}</span>
        </div>
      </div>

      <div class="space-y-4 p-4">
        <!-- Opponent -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="text-muted text-xs">Opponent</div>
            <div class="text-sm font-semibold">Score {{ board().opponentScore }}</div>
          </div>
          <div class="flex items-center gap-2" [attr.aria-label]="'Opponent hand: ' + board().opponentHandCount + ' face-down cards'">
            <div class="flex gap-1" aria-hidden="true">
              @for (back of opponentBacks(); track back) {
                <span class="border-line-strong bg-sunken block h-10 w-7 rounded border bg-[repeating-linear-gradient(135deg,transparent_0_4px,var(--color-line)_4px_5px)]"></span>
              }
            </div>
            <span class="text-muted text-xs">{{ board().opponentHandCount }} in hand, face-down</span>
          </div>
        </div>

        <!-- Battlefields -->
        <div class="grid gap-3 sm:grid-cols-2">
          @for (battlefield of board().battlefields; track battlefield.name) {
            <div class="border-line bg-surface/60 rounded-lg border p-3">
              <div class="text-sm font-semibold">{{ battlefield.name }}</div>

              <div class="text-muted mt-2 text-[11px] tracking-wide uppercase">Opponent</div>
              <div class="mt-1 grid min-h-20 grid-cols-2 gap-2">
                @for (unit of battlefield.opponent; track $index) {
                  <rc-card-tile [cardId]="unit.cardId" [exhausted]="isExhausted(unit)" />
                } @empty {
                  <div class="border-line text-muted col-span-2 flex items-center justify-center rounded-md border border-dashed text-xs">
                    No units
                  </div>
                }
              </div>

              <div class="text-muted mt-3 text-[11px] tracking-wide uppercase">You</div>
              <div class="mt-1 grid min-h-20 grid-cols-2 gap-2">
                @for (unit of battlefield.self; track $index) {
                  <rc-card-tile [cardId]="unit.cardId" [exhausted]="isExhausted(unit)" />
                } @empty {
                  <div class="border-line text-muted col-span-2 flex items-center justify-center rounded-md border border-dashed text-xs">
                    No units
                  </div>
                }
              </div>
            </div>
          }
        </div>

        <!-- You -->
        <div>
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div class="text-muted text-xs">You</div>
              <div class="text-sm font-semibold">Score {{ board().selfScore }}</div>
            </div>
            <div class="text-right">
              <div class="text-muted text-xs">Resources</div>
              @if (resources(); as pips) {
                <div class="flex items-center justify-end gap-1" [attr.aria-label]="pips.label">
                  @for (pip of pips.items; track $index) {
                    <span
                      aria-hidden="true"
                      class="block h-3 w-3 rounded-full border"
                      [class.bg-accent]="pip"
                      [class.border-accent]="pip"
                      [class.border-line-strong]="!pip"
                    ></span>
                  }
                  <span class="text-muted ml-1 text-xs">{{ pips.label }}</span>
                </div>
              } @else {
                <div class="text-muted text-xs">Not shown on this sample page</div>
              }
            </div>
          </div>

          <div class="text-muted mt-3 text-[11px] tracking-wide uppercase">Your hand</div>
          <div class="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
            @for (cardId of board().hand; track cardId) {
              <rc-card-tile [cardId]="cardId" />
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DemoTable {
  readonly board = input.required<DemoBoard>();

  protected readonly modeLabel = computed(() => {
    const mode = this.board().mode;
    if (isDemoUnknown(mode)) return null;
    return mode === 'solo' ? 'Solo room' : 'Live match';
  });

  protected readonly opponentBacks = computed(() =>
    Array.from({ length: this.board().opponentHandCount }, (_, index) => index),
  );

  protected readonly resources = computed(() => {
    const { selfResourcesAvailable: available, selfResourcesExhausted: exhausted } = this.board();
    if (isDemoUnknown(available) || isDemoUnknown(exhausted)) return null;
    return {
      items: [...Array<boolean>(available).fill(true), ...Array<boolean>(exhausted).fill(false)],
      label: `${available} available, ${exhausted} exhausted`,
    };
  });

  protected isExhausted(unit: DemoUnit): boolean {
    return unit.exhausted ?? false;
  }
}
