import {
  Component,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Switch } from './switch';

@Component({
  imports: [Switch],
  template: `
    <ah-switch
      label="Record checks"
      hint="Opening and closing checklists"
      [checked]="on()"
      (changed)="on.set($event); flips.push($event)"
    />
    <ah-switch label="Locked" [checked]="true" [disabled]="true" />
  `,
})
class Host {
  readonly on = signal(false);
  readonly flips: boolean[] = [];
}

@Component({
  imports: [Switch],
  template: `<ah-switch label="Refused" (changed)="asked.push($event)" />`,
})
class Refuses {
  readonly asked: boolean[] = [];
}

async function render() {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  return fixture;
}

describe('Switch', () => {
  it('is a named switch that flips and says so', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;
    const [button] = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[role="switch"]'),
    );
    const name = root.querySelector(
      '#' + button?.getAttribute('aria-labelledby'),
    );
    expect(name?.textContent).toBe('Record checks');
    const hint = root.querySelector(
      '#' + button?.getAttribute('aria-describedby'),
    );
    expect(hint?.textContent).toContain('checklists');
    expect(button?.getAttribute('aria-checked')).toBe('false');

    button?.click();
    await fixture.whenStable();
    expect(button?.getAttribute('aria-checked')).toBe('true');
    expect(fixture.componentInstance.on()).toBe(true);
    expect(fixture.componentInstance.flips).toEqual([true]);
  });

  it('shows what the page keeps, not what was asked', async () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
    const fixture = TestBed.createComponent(Refuses);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      '[role="switch"]',
    ) as HTMLButtonElement;
    button.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.asked).toEqual([true]);
    expect(button.getAttribute('aria-checked')).toBe('false');
  });

  it('does nothing while disabled', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;
    const locked =
      root.querySelectorAll<HTMLButtonElement>('[role="switch"]')[1];
    expect(locked?.disabled).toBe(true);
    expect(locked?.getAttribute('aria-describedby')).toBeNull();
    locked?.click();
    await fixture.whenStable();
    expect(locked?.getAttribute('aria-checked')).toBe('true');
  });
});
