import { Deck, MatchMode, Seat, UnknownReason } from '../core/contracts';

/**
 * EVERYTHING IN THIS FILE IS FICTIONAL.
 *
 * The card names, card numbers, deck lists, battlefield names, rules and
 * strategy notes were invented for this prototype. None of it is real
 * Riftbound card data and none of it came from Riot, from a game client or
 * from any third-party site.
 */

export interface DemoCard {
  readonly id: string;
  readonly name: string;
  readonly type: 'Unit' | 'Spell';
  readonly cost: number;
  readonly might: number | null;
  readonly text: string;
}

export const DEMO_CARDS: readonly DemoCard[] = [
  { id: 'F-001', name: 'Emberwake Scout', type: 'Unit', cost: 2, might: 2, text: 'No ability.' },
  { id: 'F-002', name: 'Glasswing Courier', type: 'Unit', cost: 1, might: 1, text: 'No ability.' },
  { id: 'F-003', name: 'Hollow Oak Warden', type: 'Unit', cost: 4, might: 5, text: 'No ability.' },
  { id: 'F-004', name: 'Signal Flare', type: 'Spell', cost: 1, might: null, text: 'A unit gets +2 might this turn.' },
  { id: 'F-005', name: 'Tidecaller Adept', type: 'Unit', cost: 3, might: 3, text: 'No ability.' },
  { id: 'F-006', name: 'Lantern Marsh Sentry', type: 'Unit', cost: 3, might: 3, text: 'No ability.' },
  { id: 'F-007', name: 'Brasswork Golem', type: 'Unit', cost: 4, might: 4, text: 'No ability.' },
  { id: 'F-008', name: 'Quiet Bargain', type: 'Spell', cost: 2, might: null, text: 'Draw a card.' },
];

export function demoCard(id: string): DemoCard {
  const card = DEMO_CARDS.find((c) => c.id === id);
  if (!card) throw new Error(`Unknown fictional card ${id}`);
  return card;
}

export const DEMO_DECKS: readonly Deck[] = [
  {
    id: 'D-01',
    name: 'Cinder Tempo (fictional)',
    version: 1,
    fictional: true,
    entries: [
      { name: 'Emberwake Scout', count: 3 },
      { name: 'Glasswing Courier', count: 3 },
      { name: 'Signal Flare', count: 3 },
      { name: 'Quiet Bargain', count: 2 },
      { name: 'Hollow Oak Warden', count: 2 },
    ],
  },
  {
    id: 'D-02',
    name: 'Stonegarden Midrange (fictional)',
    version: 1,
    fictional: true,
    entries: [
      { name: 'Hollow Oak Warden', count: 3 },
      { name: 'Tidecaller Adept', count: 3 },
      { name: 'Glasswing Courier', count: 2 },
      { name: 'Signal Flare', count: 2 },
      { name: 'Quiet Bargain', count: 3 },
    ],
  },
  {
    id: 'D-03',
    name: 'Tidewatch Control (fictional)',
    version: 1,
    fictional: true,
    entries: [
      { name: 'Tidecaller Adept', count: 3 },
      { name: 'Quiet Bargain', count: 3 },
      { name: 'Signal Flare', count: 3 },
      { name: 'Emberwake Scout', count: 2 },
      { name: 'Hollow Oak Warden', count: 2 },
    ],
  },
];

export interface DemoNote {
  readonly id: string;
  readonly title: string;
  readonly kind: string;
}

export const DEMO_NOTES: readonly DemoNote[] = [
  { id: 'FN-01', title: 'Take the empty battlefield before you reinforce', kind: 'Fictional sample note' },
  { id: 'FN-02', title: 'Keep a response in hand when you already lead', kind: 'Fictional sample note' },
  { id: 'FN-03', title: 'Do not pour units into a battlefield you cannot win', kind: 'Fictional sample note' },
];

/** A value the sample page "does not show", with the reason the panel reports. */
export interface DemoUnknown {
  readonly unknown: UnknownReason;
  readonly detail: string;
}

export function isDemoUnknown(value: unknown): value is DemoUnknown {
  return typeof value === 'object' && value !== null && 'unknown' in value;
}

export interface DemoUnit {
  readonly cardId: string;
  readonly exhausted?: boolean;
}

export interface DemoBattlefield {
  readonly name: string;
  readonly self: readonly DemoUnit[];
  readonly opponent: readonly DemoUnit[];
}

/** What is face-up on the sample game table at one moment. */
export interface DemoBoard {
  readonly mode: MatchMode | DemoUnknown;
  readonly activePlayer: Seat;
  readonly turnNumber: number;
  readonly phase: string | DemoUnknown;
  readonly selfScore: number;
  readonly opponentScore: number;
  readonly selfResourcesAvailable: number | DemoUnknown;
  readonly selfResourcesExhausted: number | DemoUnknown;
  /** Card backs are visible, so the count is. What the cards are is not. */
  readonly opponentHandCount: number;
  readonly hand: readonly string[];
  readonly battlefields: readonly DemoBattlefield[];
}

/** One hand-written example line the sample provider can pick. */
export interface DemoPlay {
  readonly id: string;
  readonly summary: string;
  readonly rationale: string;
  readonly steps: readonly string[];
  /** Shown when this line is listed as an alternative. */
  readonly when: string;
  readonly cost: number;
  readonly requiresInHand: readonly string[];
  /** If the line contests a battlefield: how much might it adds there. */
  readonly contest?: { readonly battlefield: string; readonly addedMight: number };
  readonly noteId?: string;
}

export type DemoScenarioId = 'solo-mid' | 'live-late' | 'partial-read';

export interface DemoScenario {
  readonly id: DemoScenarioId;
  readonly tab: string;
  readonly title: string;
  readonly blurb: string;
  readonly changeLabel: string;
  readonly changeDescription: string;
  /** The board before and after the simulated change. */
  readonly boards: readonly [DemoBoard, DemoBoard];
  /** Ordered by preference. */
  readonly plays: readonly DemoPlay[];
}

const SOLO_BEFORE: DemoBoard = {
  mode: 'solo',
  activePlayer: 'self',
  turnNumber: 5,
  phase: 'Main',
  selfScore: 4,
  opponentScore: 5,
  selfResourcesAvailable: 4,
  selfResourcesExhausted: 2,
  opponentHandCount: 3,
  hand: ['F-003', 'F-004', 'F-002', 'F-008'],
  battlefields: [
    { name: 'Sunken Arcade', self: [{ cardId: 'F-001' }], opponent: [{ cardId: 'F-006' }] },
    { name: 'Ashfall Terrace', self: [], opponent: [] },
  ],
};

const LIVE_BEFORE: DemoBoard = {
  mode: 'multiplayer',
  activePlayer: 'self',
  turnNumber: 7,
  phase: 'Main',
  selfScore: 6,
  opponentScore: 6,
  selfResourcesAvailable: 5,
  selfResourcesExhausted: 1,
  opponentHandCount: 2,
  hand: ['F-005', 'F-004', 'F-008'],
  battlefields: [
    {
      name: 'Sunken Arcade',
      self: [{ cardId: 'F-003', exhausted: true }],
      opponent: [{ cardId: 'F-007' }],
    },
    { name: 'Ashfall Terrace', self: [{ cardId: 'F-002' }], opponent: [{ cardId: 'F-006' }] },
  ],
};

const PARTIAL_BEFORE: DemoBoard = {
  mode: { unknown: 'not-observed', detail: 'No mode indicator was found on the page.' },
  activePlayer: 'self',
  turnNumber: 3,
  phase: {
    unknown: 'unsupported-field',
    detail: 'This adapter version has no verified way to read the phase.',
  },
  selfScore: 2,
  opponentScore: 1,
  selfResourcesAvailable: {
    unknown: 'unsupported-field',
    detail: 'This adapter version has no verified way to read resources.',
  },
  selfResourcesExhausted: {
    unknown: 'unsupported-field',
    detail: 'This adapter version has no verified way to read resources.',
  },
  opponentHandCount: 4,
  hand: ['F-001', 'F-002', 'F-003'],
  battlefields: [
    { name: 'Sunken Arcade', self: [], opponent: [{ cardId: 'F-006' }] },
    { name: 'Ashfall Terrace', self: [], opponent: [] },
  ],
};

export const DEMO_SCENARIOS: readonly DemoScenario[] = [
  {
    id: 'solo-mid',
    tab: 'Solo practice',
    title: 'Solo practice, turn 5',
    blurb:
      'The player is practising alone and controls both sides. The sample page shows a mode indicator, so the panel reports Solo.',
    changeLabel: 'Play Glasswing Courier',
    changeDescription: 'You play Glasswing Courier to Ashfall Terrace.',
    boards: [
      SOLO_BEFORE,
      {
        ...SOLO_BEFORE,
        selfResourcesAvailable: 3,
        selfResourcesExhausted: 3,
        hand: ['F-003', 'F-004', 'F-008'],
        battlefields: [
          SOLO_BEFORE.battlefields[0],
          { name: 'Ashfall Terrace', self: [{ cardId: 'F-002' }], opponent: [] },
        ],
      },
    ],
    plays: [
      {
        id: 'solo-spread',
        summary:
          'Play Glasswing Courier to Ashfall Terrace, then use Signal Flare on Emberwake Scout at Sunken Arcade.',
        rationale:
          'The Courier takes the empty battlefield for 1 resource. Signal Flare lifts the Scout from 2 to 4 might, ahead of the Sentry’s 3. That spends 2 of your 4 resources and leaves 2 for Quiet Bargain.',
        steps: [
          'Play Glasswing Courier (cost 1) to Ashfall Terrace.',
          'Play Signal Flare (cost 1) on Emberwake Scout.',
          'Keep 2 resources available.',
        ],
        when: 'If you want presence on both battlefields this turn.',
        cost: 2,
        requiresInHand: ['F-002', 'F-004'],
        contest: { battlefield: 'Sunken Arcade', addedMight: 2 },
        noteId: 'FN-01',
      },
      {
        id: 'solo-warden',
        summary: 'Play Hollow Oak Warden to Sunken Arcade.',
        rationale:
          'One large unit settles Sunken Arcade outright, at the price of all 4 resources and no presence at Ashfall Terrace.',
        steps: ['Play Hollow Oak Warden (cost 4) to Sunken Arcade.'],
        when: 'If you would rather commit one large unit than spread across both battlefields.',
        cost: 4,
        requiresInHand: ['F-003'],
        contest: { battlefield: 'Sunken Arcade', addedMight: 5 },
      },
      {
        id: 'solo-flare',
        summary: 'Use Signal Flare on Emberwake Scout at Sunken Arcade.',
        rationale:
          'With the Courier already on Ashfall Terrace, Signal Flare is the cheapest way to get ahead at Sunken Arcade: Scout 2 + 2 against the Sentry’s 3.',
        steps: ['Play Signal Flare (cost 1) on Emberwake Scout.', 'Keep the rest of your resources available.'],
        when: 'If you only want to spend 1 resource.',
        cost: 1,
        requiresInHand: ['F-004'],
        contest: { battlefield: 'Sunken Arcade', addedMight: 2 },
        noteId: 'FN-02',
      },
      {
        id: 'solo-bargain',
        summary: 'Play Quiet Bargain to draw a card.',
        rationale: 'No battlefield changes hands, but you refill your hand.',
        steps: ['Play Quiet Bargain (cost 2).'],
        when: 'If you would rather build your hand than contest a battlefield.',
        cost: 2,
        requiresInHand: ['F-008'],
      },
    ],
  },
  {
    id: 'live-late',
    tab: 'Live multiplayer',
    title: 'Live multiplayer, turn 7',
    blurb:
      'The player is in a live game against another person and asks for advice on their own turn. Only what is face-up on their screen is read; the opponent’s hand is a count.',
    changeLabel: 'Opponent adds a unit',
    changeDescription: 'The opponent plays Brasswork Golem to Ashfall Terrace.',
    boards: [
      LIVE_BEFORE,
      {
        ...LIVE_BEFORE,
        opponentHandCount: 1,
        battlefields: [
          LIVE_BEFORE.battlefields[0],
          {
            name: 'Ashfall Terrace',
            self: [{ cardId: 'F-002' }],
            opponent: [{ cardId: 'F-006' }, { cardId: 'F-007' }],
          },
        ],
      },
    ],
    plays: [
      {
        id: 'live-adept-ashfall',
        summary:
          'Play Tidecaller Adept to Ashfall Terrace and hold Signal Flare with 2 resources in reserve.',
        rationale:
          'Adept 3 plus Courier 1 gives 4 might against the Sentry’s 3 at Ashfall Terrace. The Warden already leads at Sunken Arcade, so the 2 spare resources stay available for Signal Flare if the opponent adds a unit.',
        steps: [
          'Play Tidecaller Adept (cost 3) to Ashfall Terrace.',
          'Keep Signal Flare and 2 resources in reserve.',
        ],
        when: 'If you want to hold both battlefields this turn.',
        cost: 3,
        requiresInHand: ['F-005'],
        contest: { battlefield: 'Ashfall Terrace', addedMight: 3 },
        noteId: 'FN-02',
      },
      {
        id: 'live-flare-courier',
        summary: 'Use Signal Flare on Glasswing Courier at Ashfall Terrace.',
        rationale: 'Cheap, and it keeps Tidecaller Adept in hand, but it only matches the Sentry.',
        steps: ['Play Signal Flare (cost 1) on Glasswing Courier.'],
        when: 'If you want to keep Tidecaller Adept in hand.',
        cost: 1,
        requiresInHand: ['F-004'],
        contest: { battlefield: 'Ashfall Terrace', addedMight: 2 },
      },
      {
        id: 'live-adept-sunken',
        summary: 'Play Tidecaller Adept to Sunken Arcade instead of Ashfall Terrace.',
        rationale:
          'Ashfall Terrace can no longer be won this turn with the cards in hand. Adding the Adept to the Warden puts 8 might against the Golem’s 4 and makes Sunken Arcade safe.',
        steps: [
          'Play Tidecaller Adept (cost 3) to Sunken Arcade.',
          'Keep Signal Flare and 2 resources in reserve.',
        ],
        when: 'If you prefer to secure the battlefield you already lead.',
        cost: 3,
        requiresInHand: ['F-005'],
        contest: { battlefield: 'Sunken Arcade', addedMight: 3 },
        noteId: 'FN-03',
      },
      {
        id: 'live-bargain',
        summary: 'Play Quiet Bargain to draw a card.',
        rationale: 'No battlefield changes hands, but you refill your hand.',
        steps: ['Play Quiet Bargain (cost 2).'],
        when: 'If you would rather build your hand than contest a battlefield.',
        cost: 2,
        requiresInHand: ['F-008'],
      },
    ],
  },
  {
    id: 'partial-read',
    tab: 'Partial read',
    title: 'Mode unknown, turn 3',
    blurb:
      'The sample page does not show whether this is a solo or a multiplayer game, and resources cannot be read. The panel reports those as unknown, still reads everything else, and asks for a correction before advising.',
    changeLabel: 'Opponent adds a unit',
    changeDescription: 'The opponent plays Brasswork Golem to Ashfall Terrace.',
    boards: [
      PARTIAL_BEFORE,
      {
        ...PARTIAL_BEFORE,
        opponentHandCount: 3,
        battlefields: [
          PARTIAL_BEFORE.battlefields[0],
          { name: 'Ashfall Terrace', self: [], opponent: [{ cardId: 'F-007' }] },
        ],
      },
    ],
    plays: [
      {
        id: 'partial-two-units',
        summary: 'Play Emberwake Scout and Glasswing Courier to Ashfall Terrace.',
        rationale: 'Two cheap units claim the open battlefield for 3 resources in total.',
        steps: [
          'Play Emberwake Scout (cost 2) to Ashfall Terrace.',
          'Play Glasswing Courier (cost 1) to Ashfall Terrace.',
        ],
        when: 'If you have 3 resources and want the open battlefield.',
        cost: 3,
        requiresInHand: ['F-001', 'F-002'],
        contest: { battlefield: 'Ashfall Terrace', addedMight: 3 },
        noteId: 'FN-01',
      },
      {
        id: 'partial-warden',
        summary: 'Play Hollow Oak Warden to Sunken Arcade.',
        rationale: 'The Warden’s 5 might beats the Sentry’s 3 on its own.',
        steps: ['Play Hollow Oak Warden (cost 4) to Sunken Arcade.'],
        when: 'If you have 4 resources and would rather contest Sunken Arcade.',
        cost: 4,
        requiresInHand: ['F-003'],
        contest: { battlefield: 'Sunken Arcade', addedMight: 5 },
      },
      {
        id: 'partial-scout',
        summary: 'Play Emberwake Scout to Ashfall Terrace.',
        rationale: 'A single unit is enough to claim an empty battlefield.',
        steps: ['Play Emberwake Scout (cost 2) to Ashfall Terrace.'],
        when: 'If you have 2 resources.',
        cost: 2,
        requiresInHand: ['F-001'],
        contest: { battlefield: 'Ashfall Terrace', addedMight: 2 },
      },
      {
        id: 'partial-courier',
        summary: 'Play Glasswing Courier to Ashfall Terrace.',
        rationale: 'The cheapest way to put a unit on the open battlefield.',
        steps: ['Play Glasswing Courier (cost 1) to Ashfall Terrace.'],
        when: 'If you have only 1 resource.',
        cost: 1,
        requiresInHand: ['F-002'],
        contest: { battlefield: 'Ashfall Terrace', addedMight: 1 },
      },
    ],
  },
];

export function demoScenario(id: DemoScenarioId): DemoScenario {
  const scenario = DEMO_SCENARIOS.find((s) => s.id === id);
  if (!scenario) throw new Error(`Unknown scenario ${id}`);
  return scenario;
}

export function scenarioIdFromMatchKey(matchKey: string): DemoScenarioId | null {
  const id = matchKey.replace(/^demo:/, '');
  return DEMO_SCENARIOS.some((s) => s.id === id) ? (id as DemoScenarioId) : null;
}
