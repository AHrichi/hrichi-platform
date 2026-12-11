import {
  Component,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AhNumberField } from './number-field';

@Component({
  imports: [AhNumberField],
  template: `<ah-number-field
    label="Span"
    unit="m"
    [required]="true"
    [slider]="slider()"
    [min]="5"
    [max]="100"
    [problem]="problem()"
    [problemTone]="tone()"
    [(value)]="value"
  >
    <button ahFieldAside type="button">i</button>
  </ah-number-field>`,
})
class Host {
  readonly value = signal<number | null>(null);
  readonly slider = signal(true);
  readonly problem = signal<string | null>(null);
  readonly tone = signal<'error' | 'warn'>('error');
}

async function setup(start: number | null = null) {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.value.set(start);
  await fixture.whenStable();
  const host = fixture.nativeElement.querySelector(
    'ah-number-field',
  ) as HTMLElement;
  const field = host.querySelector('input.exact') as HTMLInputElement;
  const type = async (text: string) => {
    field.value = text;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  return { fixture, host, field, type };
}

describe('AhNumberField', () => {
  it('starts empty and marks a required value as still needed', async () => {
    const { host, field } = await setup();
    expect(field.value).toBe('');
    expect(field.getAttribute('aria-required')).toBe('true');
    expect(host.classList).toContain('is-needed');
  });

  it('reads a comma as the decimal mark', async () => {
    const { fixture, host, type } = await setup();
    await type('12,5');
    expect(fixture.componentInstance.value()).toBe(12.5);
    expect(host.classList).not.toContain('is-needed');
  });

  it('keeps the last good value while the text is not a number', async () => {
    const { fixture, host, field, type } = await setup(30);
    await type('3o');
    expect(fixture.componentInstance.value()).toBe(30);
    expect(host.classList).toContain('is-invalid');
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });

  it('goes back to empty when the text is cleared', async () => {
    const { fixture, type } = await setup(30);
    await type('');
    expect(fixture.componentInstance.value()).toBeNull();
  });

  it('keeps a typed value past the slider and rests the slider at its end', async () => {
    const { fixture, host, type } = await setup();
    await type('140');
    expect(fixture.componentInstance.value()).toBe(140);
    const slider = host.querySelector('input.slider') as HTMLInputElement;
    expect(slider.value).toBe('100');
  });

  it('sets the value from the slider', async () => {
    const { fixture, host } = await setup(30);
    const slider = host.querySelector('input.slider') as HTMLInputElement;
    slider.value = '42';
    slider.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(42);
  });

  it('has no slider unless asked', async () => {
    const { fixture, host } = await setup();
    fixture.componentInstance.slider.set(false);
    await fixture.whenStable();
    expect(host.querySelector('input.slider')).toBeNull();
  });

  it('shows a rule’s problem: an error marks it invalid, a warning does not', async () => {
    const { fixture, host, field } = await setup(16);
    fixture.componentInstance.problem.set('At most 15 m.');
    await fixture.whenStable();
    expect(host.querySelector('.problem')?.textContent?.trim()).toBe(
      'At most 15 m.',
    );
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toContain('-problem');
    fixture.componentInstance.tone.set('warn');
    await fixture.whenStable();
    expect(field.hasAttribute('aria-invalid')).toBe(false);
    expect(host.classList).toContain('is-warned');
  });

  it('puts an aside beside the label, outside it', async () => {
    const { host } = await setup();
    const aside = host.querySelector('[ahFieldAside]');
    expect(aside).not.toBeNull();
    expect(aside?.closest('label')).toBeNull();
  });

  it('reads Arabic digits, the Arabic decimal mark and a typeset minus', async () => {
    const { fixture, type } = await setup();
    await type('١٢٫٥');
    expect(fixture.componentInstance.value()).toBe(12.5);
    await type('−3,25');
    expect(fixture.componentInstance.value()).toBe(-3.25);
  });
});
