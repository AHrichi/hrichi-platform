import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GsChoiceGroup } from './choice-group/choice-group';
import { GsNumberStepper } from './number-stepper/number-stepper';
import { GsStepCard } from './step-card/step-card';
import { GsToggleChips } from './toggle-chips/toggle-chips';

@Component({
  imports: [GsStepCard, GsNumberStepper, GsChoiceGroup, GsToggleChips],
  template: `
    <gs-step-card [n]="3" title="When?" [problem]="problem()">
      <gs-number-stepper
        label="People"
        decreaseLabel="One person fewer"
        increaseLabel="One more person"
        [min]="1"
        [max]="3"
        [error]="error()"
        [(value)]="people"
      />
      <gs-choice-group label="Time of day" [options]="slots" [(value)]="slot" />
      <gs-toggle-chips
        label="Activities"
        [hideLabel]="true"
        [options]="activities"
        [(selected)]="chosen"
      />
    </gs-step-card>
  `,
})
class Host {
  readonly people = signal(2);
  readonly slot = signal('any');
  readonly chosen = signal<readonly string[]>([]);
  readonly problem = signal(false);
  readonly error = signal('');
  readonly slots = [
    { value: 'morning', label: 'Morning' },
    { value: 'afternoon', label: 'Afternoon' },
    { value: 'evening', label: 'Evening' },
    { value: 'any', label: 'Any time' },
  ];
  readonly activities = [
    { value: 'zip', label: 'Zip line' },
    { value: 'golf', label: 'Mini golf' },
  ];
}

async function setUp() {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const settle = () => fixture.whenStable();
  return { fixture, root, host: fixture.componentInstance, settle };
}

const buttonNamed = (root: HTMLElement, name: string) =>
  [...root.querySelectorAll('button')].find(
    (b) =>
      b.getAttribute('aria-label') === name || b.textContent?.trim() === name,
  ) as HTMLButtonElement;

describe('the site form controls', () => {
  it('shows a numbered step, with a red ring when something is wrong', async () => {
    const { root, host, settle } = await setUp();
    const legend = root.querySelector('legend');
    expect(legend?.textContent?.replace(/\s+/g, ' ').trim()).toBe('3 When?');
    expect(root.querySelector('fieldset')?.classList).not.toContain('problem');
    host.problem.set(true);
    await settle();
    expect(root.querySelector('fieldset')?.classList).toContain('problem');
  });

  it('counts between the minimum and the maximum, and takes what is typed', async () => {
    const { root, host, settle } = await setUp();
    const less = buttonNamed(root, 'One person fewer');
    const more = buttonNamed(root, 'One more person');
    const box = root.querySelector(
      'gs-number-stepper input',
    ) as HTMLInputElement;

    less.click();
    await settle();
    expect(host.people()).toBe(1);
    expect(less.disabled).toBe(true);

    more.click();
    more.click();
    more.click();
    await settle();
    expect(host.people()).toBe(3);
    expect(more.disabled).toBe(true);

    box.value = '12 people';
    box.dispatchEvent(new Event('input'));
    await settle();
    expect(host.people()).toBe(12);

    // An emptied box is 0 and stays empty, so the form can say what's missing.
    box.value = '';
    box.dispatchEvent(new Event('input'));
    host.error.set('Say how many you will be.');
    await settle();
    expect(host.people()).toBe(0);
    expect(box.value).toBe('');
    expect(box.getAttribute('aria-invalid')).toBe('true');
    const said = box.getAttribute('aria-describedby') ?? '';
    expect(root.querySelector(`#${said}`)?.textContent).toBe(
      'Say how many you will be.',
    );
  });

  it('shows 0 where none is an answer, as with children', async () => {
    const fixture = TestBed.createComponent(GsNumberStepper);
    fixture.componentRef.setInput('label', 'Children');
    fixture.componentRef.setInput('decreaseLabel', 'One fewer');
    fixture.componentRef.setInput('increaseLabel', 'One more');
    fixture.componentRef.setInput('min', 0);
    fixture.componentRef.setInput('value', 0);
    await fixture.whenStable();
    const box = fixture.nativeElement.querySelector('input');
    expect(box.value).toBe('0');
  });

  it('keeps one time of day, labelled by the group', async () => {
    const { root, host, settle } = await setUp();
    const group = root.querySelector('[role="radiogroup"]') as HTMLElement;
    const labelledBy = group.getAttribute('aria-labelledby') ?? '';
    expect(root.querySelector(`#${labelledBy}`)?.textContent).toBe(
      'Time of day',
    );
    expect(group.dataset['count']).toBe('4');

    const evening = [...group.querySelectorAll('input')].find(
      (i) => i.value === 'evening',
    ) as HTMLInputElement;
    evening.click();
    await settle();
    expect(host.slot()).toBe('evening');
    expect(group.querySelector('.seg.on')?.textContent?.trim()).toBe('Evening');
  });

  it('toggles any number of chips', async () => {
    const { root, host, settle } = await setUp();
    const zip = buttonNamed(root, 'Zip line');
    const golf = buttonNamed(root, 'Mini golf');
    zip.click();
    golf.click();
    await settle();
    expect(host.chosen()).toEqual(['zip', 'golf']);
    expect(zip.getAttribute('aria-pressed')).toBe('true');
    zip.click();
    await settle();
    expect(host.chosen()).toEqual(['golf']);
    expect(zip.getAttribute('aria-pressed')).toBe('false');
    // The group keeps its name for screen readers when the label is hidden.
    const group = root.querySelector('gs-toggle-chips [role="group"]');
    const name = group?.getAttribute('aria-labelledby') ?? '';
    expect(root.querySelector(`#${name}`)?.textContent?.trim()).toBe(
      'Activities',
    );
  });
});
