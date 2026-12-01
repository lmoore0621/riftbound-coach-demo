import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CoachStore } from '../core/coach-store';
import { Field, ScalarFieldId, UnknownReason, effective } from '../core/contracts';

type RowKind = 'enum' | 'number' | 'text';

interface RowDef {
  readonly id: ScalarFieldId;
  readonly label: string;
  readonly kind: RowKind;
  readonly options?: readonly { readonly value: string; readonly label: string }[];
}

export const FIELD_LABELS: Readonly<Record<ScalarFieldId, string>> = {
  mode: 'Match mode',
  activePlayer: 'Active player',
  turnNumber: 'Turn',
  phase: 'Phase',
  selfScore: 'Your score',
  opponentScore: 'Opponent’s score',
  selfResourcesAvailable: 'Your resources, available',
  selfResourcesExhausted: 'Your resources, exhausted',
  opponentHandCount: 'Opponent’s hand (count only)',
};

const ROWS: readonly RowDef[] = [
  {
    id: 'mode',
    label: FIELD_LABELS.mode,
    kind: 'enum',
    options: [
      { value: 'solo', label: 'Solo practice' },
      { value: 'multiplayer', label: 'Live multiplayer' },
    ],
  },
  {
    id: 'activePlayer',
    label: FIELD_LABELS.activePlayer,
    kind: 'enum',
    options: [
      { value: 'self', label: 'You' },
      { value: 'opponent', label: 'Opponent' },
    ],
  },
  { id: 'turnNumber', label: FIELD_LABELS.turnNumber, kind: 'number' },
  { id: 'phase', label: FIELD_LABELS.phase, kind: 'text' },
  { id: 'selfScore', label: FIELD_LABELS.selfScore, kind: 'number' },
  { id: 'opponentScore', label: FIELD_LABELS.opponentScore, kind: 'number' },
  { id: 'selfResourcesAvailable', label: FIELD_LABELS.selfResourcesAvailable, kind: 'number' },
  { id: 'selfResourcesExhausted', label: FIELD_LABELS.selfResourcesExhausted, kind: 'number' },
  { id: 'opponentHandCount', label: FIELD_LABELS.opponentHandCount, kind: 'number' },
];

const REASON_LABELS: Readonly<Record<UnknownReason, string>> = {
  'not-observed': 'Not found on the page.',
  'not-visible': 'Could not be confirmed as visible to you, so it was not read.',
  'unsupported-field': 'This adapter version cannot read it.',
  'page-version-mismatch': 'The page looks different from the version this adapter was built for.',
  'adapter-error': 'The read failed.',
  'rights-unconfirmed': 'Shown on screen, but not kept until usage rights are confirmed.',
};

interface RowView {
  readonly def: RowDef;
  readonly known: boolean;
  readonly display: string;
  readonly origin: 'read' | 'manual' | 'unknown';
  readonly reason: string;
  readonly overridden: boolean;
  readonly detectedDisplay: string;
  readonly rawValue: string;
}

@Component({
  selector: 'rc-state-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="rc-state-title" class="border-line border-t px-4 py-4">
      <div class="flex items-baseline justify-between gap-3">
        <h3 id="rc-state-title" class="section-title">Visible state</h3>
        @if (store.detected()) {
          @if (store.missingFields().length > 0) {
            <span class="badge badge-warn">{{ store.missingFields().length }} unknown</span>
          } @else {
            <span class="badge badge-ok">All fields known</span>
          }
        }
      </div>

      @if (!store.detected()) {
        <p class="text-muted mt-2 text-sm">Read the page to see what the panel can and cannot observe.</p>
      } @else {
        <ul class="divide-line mt-1 divide-y">
          @for (row of rows(); track row.def.id) {
            <li class="py-2.5">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-muted text-xs">{{ row.def.label }}</div>
                  <div class="text-sm font-medium" [class.text-warn]="!row.known">{{ row.display }}</div>
                </div>
                <div class="flex shrink-0 items-center gap-2">
                  @switch (row.origin) {
                    @case ('read') {
                      <span class="badge badge-neutral">Read from page</span>
                    }
                    @case ('manual') {
                      <span class="badge badge-accent">Entered by you</span>
                    }
                    @default {
                      <span class="badge badge-warn">Not read</span>
                    }
                  }
                  @if (editing() !== row.def.id) {
                    <button
                      type="button"
                      class="btn-link text-xs"
                      [attr.aria-label]="(row.known ? 'Correct ' : 'Enter ') + row.def.label"
                      (click)="startEdit(row.def.id)"
                    >
                      {{ row.known ? 'Correct' : 'Enter' }}
                    </button>
                  }
                </div>
              </div>

              @if (!row.known) {
                <p class="text-muted mt-1 text-xs">{{ row.reason }}</p>
              }
              @if (row.overridden) {
                <p class="text-muted mt-1 text-xs">
                  Read from page: {{ row.detectedDisplay }}.
                  <button type="button" class="btn-link" (click)="store.clearOverride(row.def.id)">
                    Use that instead
                  </button>
                </p>
              }

              @if (editing() === row.def.id) {
                <div class="bg-sunken mt-2 rounded-md p-2">
                  <label class="text-muted block text-xs" [attr.for]="'rc-edit-' + row.def.id">
                    Your value for {{ row.def.label }}
                  </label>
                  <div class="mt-1 flex items-center gap-2">
                    @if (row.def.kind === 'enum') {
                      <select #box class="field-input" [id]="'rc-edit-' + row.def.id" [value]="row.rawValue">
                        @for (option of row.def.options; track option.value) {
                          <option [value]="option.value" [selected]="option.value === row.rawValue">
                            {{ option.label }}
                          </option>
                        }
                      </select>
                      <button type="button" class="btn btn-primary" (click)="save(row.def, box.value)">Save</button>
                    } @else {
                      <input
                        #box
                        class="field-input"
                        [id]="'rc-edit-' + row.def.id"
                        [type]="row.def.kind === 'number' ? 'number' : 'text'"
                        [attr.inputmode]="row.def.kind === 'number' ? 'numeric' : null"
                        [attr.min]="row.def.kind === 'number' ? 0 : null"
                        [attr.max]="row.def.kind === 'number' ? 99 : null"
                        [attr.maxlength]="row.def.kind === 'text' ? 24 : null"
                        [value]="row.rawValue"
                        (keydown.enter)="save(row.def, box.value)"
                      />
                      <button type="button" class="btn btn-primary" (click)="save(row.def, box.value)">Save</button>
                    }
                    <button type="button" class="btn btn-quiet" (click)="cancelEdit()">Cancel</button>
                  </div>
                  @if (editError(); as message) {
                    <p role="alert" class="text-bad mt-1 text-xs">{{ message }}</p>
                  }
                </div>
              }
            </li>
          }
        </ul>

        <dl class="border-line mt-1 space-y-3 border-t pt-3 text-sm">
          <div>
            <dt class="text-muted text-xs">Your hand</dt>
            <dd>
              @if (hand(); as cards) {
                <span class="font-medium">{{ cards.length }} {{ cards.length === 1 ? 'card' : 'cards' }}</span>
                <span class="text-muted"> · {{ cardNames(cards) }}</span>
              } @else {
                <span class="text-warn font-medium">Unknown</span>
              }
            </dd>
          </div>
          <div>
            <dt class="text-muted text-xs">Battlefields</dt>
            <dd>
              @if (battlefields(); as fields) {
                <ul class="space-y-1">
                  @for (battlefield of fields; track battlefield.slot) {
                    <li>
                      <span class="font-medium">{{ battlefield.name }}</span>
                      <span class="text-muted">
                        · You: {{ cardNames(battlefield.self) }} · Opponent: {{ cardNames(battlefield.opponent) }}
                      </span>
                    </li>
                  }
                </ul>
              } @else {
                <span class="text-warn font-medium">Unknown</span>
              }
            </dd>
          </div>
          <div>
            <dt class="text-muted text-xs">Opponent’s hand contents</dt>
            <dd class="text-muted">
              Never read. Those cards are hidden from you, so the panel has no field for them.
            </dd>
          </div>
        </dl>
      }
    </section>
  `,
})
export class StateEditor {
  protected readonly store = inject(CoachStore);

  protected readonly editing = signal<ScalarFieldId | null>(null);
  protected readonly editError = signal<string | null>(null);

  protected readonly rows = computed<readonly RowView[]>(() => {
    const snapshot = this.store.snapshot();
    if (!snapshot) return [];
    return ROWS.map((def) => toRowView(def, snapshot.scalars[def.id] as Field<string | number>));
  });

  protected readonly hand = computed(() => {
    const snapshot = this.store.snapshot();
    if (!snapshot) return null;
    const hand = effective(snapshot.hand);
    return hand.known ? hand.value : null;
  });

  protected readonly battlefields = computed(() => {
    const snapshot = this.store.snapshot();
    if (!snapshot) return null;
    const battlefields = effective(snapshot.battlefields);
    return battlefields.known ? battlefields.value : null;
  });

  protected cardNames(cards: readonly { readonly name: string }[]): string {
    return cards.length > 0 ? cards.map((card) => card.name).join(', ') : 'none';
  }

  protected startEdit(id: ScalarFieldId): void {
    this.editError.set(null);
    this.editing.set(id);
  }

  protected cancelEdit(): void {
    this.editError.set(null);
    this.editing.set(null);
  }

  protected save(def: RowDef, raw: string): void {
    const parsed = parse(def, raw);
    if (!parsed.ok) {
      this.editError.set(parsed.message);
      return;
    }
    this.store.setOverride(def.id, parsed.value as never);
    this.cancelEdit();
  }
}

function toRowView(def: RowDef, field: Field<string | number>): RowView {
  const value = effective(field);
  const detected = field.detected;
  return {
    def,
    known: value.known,
    display: value.known ? format(def, value.value) : 'Unknown',
    origin: !value.known ? 'unknown' : value.origin === 'manual' ? 'manual' : 'read',
    reason: value.known ? '' : (value.detail ?? REASON_LABELS[value.reason]),
    overridden: field.override !== undefined,
    detectedDisplay: detected.state === 'known' ? format(def, detected.value) : 'unknown',
    rawValue: value.known ? String(value.value) : def.kind === 'enum' ? (def.options?.[0]?.value ?? '') : '',
  };
}

function format(def: RowDef, value: string | number): string {
  if (def.kind === 'enum') {
    return def.options?.find((option) => option.value === value)?.label ?? String(value);
  }
  return String(value);
}

type Parsed = { ok: true; value: string | number } | { ok: false; message: string };

function parse(def: RowDef, raw: string): Parsed {
  const text = raw.trim();
  if (def.kind === 'enum') {
    return def.options?.some((option) => option.value === text)
      ? { ok: true, value: text }
      : { ok: false, message: 'Choose one of the listed values.' };
  }
  if (def.kind === 'number') {
    const value = Number(text);
    return text !== '' && Number.isInteger(value) && value >= 0 && value <= 99
      ? { ok: true, value }
      : { ok: false, message: 'Enter a whole number from 0 to 99.' };
  }
  return text.length > 0 && text.length <= 24
    ? { ok: true, value: text }
    : { ok: false, message: 'Enter 1 to 24 characters.' };
}
