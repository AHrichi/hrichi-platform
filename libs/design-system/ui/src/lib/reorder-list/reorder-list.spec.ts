import {
  Component,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReorderList } from './reorder-list';

@Component({
  imports: [ReorderList],
  template: `<ah-reorder-list label="Languages" [(items)]="items">
    <ng-template let-item let-i="index"
      ><span class="name">{{ i + 1 }}. {{ item }}</span></ng-template
    >
  </ah-reorder-list>`,
})
class Host {
  readonly items = signal<readonly string[]>(['Arabic', 'French', 'English']);
}

async function setup() {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const names = () =>
    Array.from(el.querySelectorAll('.name')).map((n) => n.textContent?.trim());
  return { fixture, host: fixture.componentInstance, el, names };
}

describe('ReorderList', () => {
  it('draws each row with the given template', async () => {
    const { names } = await setup();
    expect(names()).toEqual(['1. Arabic', '2. French', '3. English']);
  });

  it('moves a row with its buttons and announces it', async () => {
    const { fixture, host, el } = await setup();
    const down = el.querySelectorAll<HTMLButtonElement>('.move')[1];
    down?.click();
    await fixture.whenStable();
    expect(host.items()).toEqual(['French', 'Arabic', 'English']);
    expect(el.querySelector('.live')?.textContent).toContain(
      'Arabic: position 2',
    );
  });

  it('disables moving the first row up and the last row down', async () => {
    const { el } = await setup();
    const moves = el.querySelectorAll<HTMLButtonElement>('.move');
    expect(moves[0]?.disabled).toBe(true);
    expect(moves[moves.length - 1]?.disabled).toBe(true);
  });

  it('moves a row with the arrow keys on its handle', async () => {
    const { fixture, host, el } = await setup();
    const handle = el.querySelectorAll<HTMLButtonElement>('.handle')[2];
    handle?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await fixture.whenStable();
    expect(host.items()).toEqual(['Arabic', 'English', 'French']);
  });

  it('names the handle and buttons after the row', async () => {
    const { el } = await setup();
    const handle = el.querySelector('.handle');
    expect(handle?.getAttribute('aria-label')).toContain('Arabic');
    expect(el.querySelector('ol')?.getAttribute('aria-label')).toBe(
      'Languages',
    );
  });
});
