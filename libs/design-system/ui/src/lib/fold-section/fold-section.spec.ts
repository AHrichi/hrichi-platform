import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { FoldSection } from './fold-section';

@Component({
  imports: [FoldSection],
  template: `
    <ah-fold-section heading="Checks" key="spec-checks">
      <span fold-meta class="meta">2</span>
      <p class="body">Inside</p>
    </ah-fold-section>
    <ah-fold-section
      heading="Materials"
      summary="Rope, 40 m"
      [level]="3"
      [open]="false"
    >
      <p>More</p>
    </ah-fold-section>
  `,
})
class Host {}

async function render() {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  return fixture;
}

describe('FoldSection', () => {
  afterEach(() => localStorage.clear());

  it('is a real heading holding the disclosure button', async () => {
    const root = (await render()).nativeElement as HTMLElement;
    const button = root.querySelector('h2 > button') as HTMLButtonElement;
    expect(button.textContent).toContain('Checks');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const body = root.querySelector(
      '#' + button.getAttribute('aria-controls'),
    ) as HTMLElement;
    expect(body.hidden).toBe(false);
    expect(body.textContent).toContain('Inside');
    // The meta sits beside the heading, not inside the button.
    expect(button.querySelector('.meta')).toBeNull();
    expect(
      root.querySelector('h3 > button')?.getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it('says what is in it while it is folded', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;
    const button = root.querySelector('h3 > button') as HTMLButtonElement;
    expect(button.querySelector('.ah-fold-summary')?.textContent).toBe(
      'Rope, 40 m',
    );
    button.click();
    await fixture.whenStable();
    expect(button.querySelector('.ah-fold-summary')).toBeNull();
  });

  it('folds and opens, and remembers it under its key', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;
    const button = root.querySelector('h2 > button') as HTMLButtonElement;
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector<HTMLElement>('.ah-fold-body')?.hidden).toBe(true);
    expect(localStorage.getItem('ah-fold:spec-checks')).toBe('closed');

    TestBed.resetTestingModule();
    const again = (await render()).nativeElement as HTMLElement;
    expect(
      again.querySelector('h2 > button')?.getAttribute('aria-expanded'),
    ).toBe('false');
  });
});
