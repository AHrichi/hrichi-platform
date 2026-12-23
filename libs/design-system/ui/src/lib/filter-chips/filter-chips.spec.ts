import { TestBed } from '@angular/core/testing';
import { FilterChips } from './filter-chips';

describe('FilterChips', () => {
  const chips = [
    { value: 'film', label: 'Movie nights', tone: 'accent' as const },
    { value: 'camp', label: 'Camps' },
  ];

  it('takes a kind out with a tap, and puts it back with another', () => {
    const f = TestBed.createComponent(FilterChips);
    f.componentRef.setInput('chips', chips);
    f.componentRef.setInput('label', 'Show');
    f.componentRef.setInput('value', ['film', 'camp']);
    const toggled: string[] = [];
    f.componentInstance.toggled.subscribe((v) => toggled.push(v));
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;
    const [film, camp] = root.querySelectorAll('button');
    expect(root.querySelector('[role=group]')?.ariaLabel).toBe('Show');
    expect(film.getAttribute('aria-pressed')).toBe('true');
    expect(film.dataset['tone']).toBe('accent');

    film.click();
    f.detectChanges();
    expect(f.componentInstance.value()).toEqual(['camp']);
    expect(film.getAttribute('aria-pressed')).toBe('false');
    expect(camp.getAttribute('aria-pressed')).toBe('true');

    film.click();
    expect(f.componentInstance.value()).toEqual(['camp', 'film']);
    expect(toggled).toEqual(['film', 'film']);
  });
});
