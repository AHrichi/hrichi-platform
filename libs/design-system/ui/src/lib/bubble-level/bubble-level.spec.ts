import {
  Component,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BubbleLevel } from './bubble-level';

@Component({
  imports: [BubbleLevel],
  template: `<ah-bubble-level
    label="Level"
    [along]="along()"
    [across]="across()"
    [range]="10"
    [tolerance]="0.5"
    [valueText]="text()"
  />`,
})
class Host {
  readonly along = signal(0);
  readonly across = signal(0);
  readonly text = signal('');
}

async function setup(change?: (host: Host) => void) {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Host);
  change?.(fixture.componentInstance);
  await fixture.whenStable();
  const host = fixture.nativeElement.querySelector(
    'ah-bubble-level',
  ) as HTMLElement;
  const bubble = () =>
    (host.querySelector('.bubble') as SVGCircleElement).style.transform;
  return { fixture, host, bubble };
}

describe('BubbleLevel', () => {
  it('is an image named by its label and reading', async () => {
    const { host } = await setup((h) => h.text.set('0.2° along'));
    expect(host.getAttribute('role')).toBe('img');
    expect(host.getAttribute('aria-label')).toBe('Level: 0.2° along');
  });

  it('sits in the middle and shows level within the tolerance', async () => {
    const { host, bubble } = await setup((h) => h.along.set(0.3));
    expect(host.classList).toContain('is-level');
    expect(bubble()).toContain('translate(0px');
  });

  it('drifts toward the raised side', async () => {
    const { host, bubble } = await setup((h) => {
      h.along.set(5);
      h.across.set(-5);
    });
    expect(host.classList).not.toContain('is-level');
    // Top raised: up (negative y). Left raised: left (negative x).
    expect(bubble()).toMatch(/translate\(-[\d.]+px, -[\d.]+px\)/);
  });

  it('stops at the rim past its range', async () => {
    const { bubble } = await setup((h) => h.across.set(90));
    const x = Number(/translate\(([\d.-]+)px/.exec(bubble())?.[1]);
    // Travel is the radius less the bubble and a margin: 54 - 11 - 2.
    expect(x).toBeCloseTo(41, 5);
  });

  it('ignores a reading that is not a number', async () => {
    const { bubble } = await setup((h) => h.along.set(Number.NaN));
    expect(bubble()).toBe('translate(0px, 0px)');
  });
});
