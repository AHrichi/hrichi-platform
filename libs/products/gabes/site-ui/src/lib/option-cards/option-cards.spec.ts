import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type GsOptionCard, GsOptionCards } from './option-cards';

@Component({
  imports: [GsOptionCards],
  template: `
    <gs-option-cards
      label="Which date?"
      [hideLabel]="true"
      [options]="dates"
      [error]="error()"
      [(value)]="date"
    />
  `,
})
class Host {
  readonly date = signal<string | null>(null);
  readonly error = signal('');
  readonly dates: readonly GsOptionCard[] = [
    { value: 'a', title: '5 June', detail: '09:00 to 12:00', badge: '1 left' },
    { value: 'b', title: '6 June', badge: 'Full', disabled: true },
    { value: 'free', title: 'Another date' },
  ];
}

async function setUp() {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const radio = (value: string) =>
    root.querySelector(`input[value="${value}"]`) as HTMLInputElement;
  return { fixture, root, host: fixture.componentInstance, radio };
}

describe('GsOptionCards', () => {
  it('starts with nothing chosen, and keeps the one tapped', async () => {
    const { fixture, root, host, radio } = await setUp();
    expect(root.querySelector('.option.on')).toBeNull();
    radio('a').click();
    await fixture.whenStable();
    expect(host.date()).toBe('a');
    const on = root.querySelector('.option.on')?.textContent;
    expect(on?.replace(/\s+/g, ' ').trim()).toBe(
      '5 June 09:00 to 12:00 1 left',
    );
  });

  it('shows an option that can’t be chosen, without letting it be', async () => {
    const { fixture, host, radio } = await setUp();
    expect(radio('b').disabled).toBe(true);
    radio('b').click();
    await fixture.whenStable();
    expect(host.date()).toBeNull();
  });

  it('names the group, and says what is wrong with it', async () => {
    const { fixture, root, host } = await setUp();
    const group = root.querySelector('[role="radiogroup"]') as HTMLElement;
    const text = (attr: string) =>
      root.querySelector(`#${group.getAttribute(attr)}`)?.textContent?.trim();
    expect(text('aria-labelledby')).toBe('Which date?');
    expect(group.getAttribute('aria-invalid')).toBeNull();
    host.error.set('Choose a date.');
    await fixture.whenStable();
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(text('aria-describedby')).toBe('Choose a date.');
  });
});
