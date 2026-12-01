import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { appConfig } from './app.config';
import { ADVICE_PROVIDER } from './core/ports';
import { FixtureGameStateSource } from './demo/fixture-source';
import { SampleAdviceProvider } from './demo/sample-advice-provider';

describe('prototype page', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        ...appConfig.providers,
        // Same wiring as the page, without the artificial delays.
        { provide: FixtureGameStateSource, useFactory: () => new FixtureGameStateSource(0) },
        { provide: ADVICE_PROVIDER, useFactory: () => new SampleAdviceProvider(0) },
      ],
    }).compileComponents();
  });

  function render() {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  function button(page: HTMLElement, label: string): HTMLButtonElement {
    const match = Array.from(page.querySelectorAll('button')).find((b) => b.textContent?.trim() === label);
    if (!match) throw new Error(`No button labelled "${label}"`);
    return match;
  }

  async function settle(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await new Promise((resolve) => setTimeout(resolve, 40));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('says plainly that it is a prototype with fictional data and no AI', () => {
    const { page } = render();
    const text = page.textContent ?? '';
    expect(text).toContain('Prototype demo');
    expect(text).toContain('Fictional cards and sample data only');
    expect(text).toContain('No AI provider is connected');
    expect(text).toContain('Not reviewed or approved by Riot Games');
  });

  it('states that on-demand advice is intended for solo and live multiplayer', () => {
    const { page } = render();
    const text = (page.textContent ?? '').replace(/\s+/g, ' ');
    expect(text).toContain('On-demand advice is intended for both solo practice and live multiplayer games');
  });

  it('shows nothing as read before the user asks', () => {
    const { page } = render();
    expect(page.textContent).toContain('Nothing has been read');
    expect(button(page, 'Analyze this position').disabled).toBe(true);
  });

  it('walks the flow: read, analyze, change the board, stale', async () => {
    const { fixture, page } = render();

    button(page, 'Read visible state').click();
    await settle(fixture);
    expect(page.textContent).toContain('All fields known');

    button(page, 'Analyze this position').click();
    await settle(fixture);
    expect(page.textContent).toContain('Suggested play');
    expect(page.textContent).toContain('No AI model was called');
    expect(page.querySelector('rc-advice-view .badge-ok')?.textContent).toContain('Current');

    button(page, 'Play Glasswing Courier').click();
    await settle(fixture);
    expect(page.querySelector('rc-advice-view .badge-warn')?.textContent).toContain('Stale');
  });
});
