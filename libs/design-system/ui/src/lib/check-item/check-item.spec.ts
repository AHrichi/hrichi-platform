import {
  Component,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CheckItem } from './check-item';

@Component({
  imports: [CheckItem],
  template: `
    <ah-check-item
      label="Gloves on"
      hint="Work gloves"
      [checked]="on()"
      (changed)="on.set($event); asked.push($event)"
    />
    <ah-check-item label="Refused" (changed)="refused.push($event)" />
    <ah-check-item label="Locked" [disabled]="true" />
  `,
})
class Host {
  readonly on = signal(false);
  readonly asked: boolean[] = [];
  readonly refused: boolean[] = [];
}

async function render() {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const boxes = Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]',
    ),
  );
  return { fixture, boxes };
}

describe('CheckItem', () => {
  it('is a named checkbox with its hint that ticks when the page keeps it', async () => {
    const { fixture, boxes } = await render();
    const [box] = boxes;
    const root = fixture.nativeElement as HTMLElement;
    const label = root.querySelector(`label[for="${box?.id}"]`);
    expect(label?.textContent).toContain('Gloves on');
    expect(
      root.querySelector('#' + box?.getAttribute('aria-describedby'))
        ?.textContent,
    ).toBe('Work gloves');

    box?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.asked).toEqual([true]);
    expect(box?.checked).toBe(true);
    expect(label?.classList.contains('is-checked')).toBe(true);
  });

  it('shows what the page keeps, not what was asked', async () => {
    const { fixture, boxes } = await render();
    boxes[1]?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.refused).toEqual([true]);
    expect(boxes[1]?.checked).toBe(false);
  });

  it('does nothing while disabled', async () => {
    const { boxes } = await render();
    expect(boxes[2]?.disabled).toBe(true);
    expect(boxes[2]?.getAttribute('aria-describedby')).toBeNull();
  });
});
