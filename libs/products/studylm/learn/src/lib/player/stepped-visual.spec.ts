import { TestBed } from '@angular/core/testing';
import type { Block, BlockOf } from '@ah/products/studylm/lessons';
import { SteppedVisual } from './stepped-visual';

const step = (id: string, ops: object[]) => ({
  id,
  title: id,
  narration: `${id} happens.`,
  focus: [],
  ops,
  pauseFor: null,
});

async function show(block: object) {
  const fixture = TestBed.createComponent(SteppedVisual);
  fixture.componentRef.setInput('block', block as Block);
  await fixture.whenStable();
  return fixture;
}

describe('SteppedVisual', () => {
  const map = {
    id: 'm',
    kind: 'concept-map',
    title: 'Map',
    nodes: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
    ],
    links: [{ id: 'ab', from: 'a', to: 'b', label: 'leads to' }],
  };
  const reveal = (node: string) => ({ op: 'reveal', node, link: null });

  it('says so when the picture starts empty', async () => {
    const { nativeElement } = await show({
      ...map,
      steps: [step('one', [reveal('a')]), step('two', [reveal('b')])],
    });
    expect(nativeElement.textContent).toContain('It starts empty');
    expect(nativeElement.textContent).not.toContain('Look it over');
  });

  it('asks to look the picture over when something is there', async () => {
    const { nativeElement } = await show({
      ...map,
      steps: [step('one', [reveal('b')])],
    });
    expect(nativeElement.textContent).toContain('Look it over');
    expect(nativeElement.textContent).not.toContain('It starts empty');
  });

  it('leaves room for every Git label, without moving between steps', async () => {
    const op = (fields: object) => ({
      op: 'commit',
      ref: null,
      commit: null,
      message: null,
      ...fields,
    });
    const long = 'feature/a-rather-long-name';
    const fixture = await show({
      id: 'g',
      kind: 'git-graph',
      title: 'Git',
      start: { commit: 'c0', branch: 'main' },
      steps: [
        step('branch', [op({ op: 'branch', ref: long })]),
        step('tag', [op({ op: 'tag', ref: 'v1' })]),
        step('switch', [op({ op: 'checkout', ref: long })]),
        step('commit', [op({ commit: 'c1' })]),
      ],
    } as unknown as BlockOf<'git-graph'>);

    const firstCommit = new Set<string | null>();
    for (let n = -1; n < 4; n++) {
      fixture.componentInstance.timeline.seek(n);
      await fixture.whenStable();
      const svg: SVGElement =
        fixture.nativeElement.querySelector('svg.diagram');
      const [, , width] = (svg.getAttribute('viewBox') ?? '')
        .split(' ')
        .map(Number);
      const groups = [...svg.querySelectorAll('g')];
      firstCommit.add(groups[0].getAttribute('transform'));
      for (const g of groups.filter((g) => !g.querySelector('circle'))) {
        const [x, y] = (
          g.getAttribute('transform')?.match(/-?[\d.]+/g) ?? []
        ).map(Number);
        const half = ((g.textContent ?? '').trim().length * 7) / 2;
        expect(x - half).toBeGreaterThanOrEqual(0);
        expect(x + half).toBeLessThanOrEqual(width);
        expect(y).toBeGreaterThanOrEqual(7);
      }
    }
    expect(firstCommit.size).toBe(1);
  });
});
