import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { checkTour } from '@ah/platform/tour';
import { ALL_PERMISSIONS, type AppPermission } from '@ah/products/gabes/domain';
import {
  CHAPTERS,
  chaptersFor,
  minutesFor,
  wizardTour,
  type WizardViewer,
} from './gabes-wizard';
import { AREAS, PAGES } from '../build/app-areas';
import { TOUR_TEXT } from './tour-text';

const as = (
  permissions: readonly AppPermission[],
  focused = false,
): WizardViewer => ({ can: (p) => permissions.includes(p), focused });

const OWNER = as(ALL_PERMISSIONS);
const OPERATOR = as(['checks.record', 'wind.record']);
const BUILDER = as(['build.record'], true);

const allSteps = CHAPTERS.flatMap((c) => c.steps);

/** Every `data-tour` id the app's templates mark, dynamic ones expanded. */
function markedTargets(): Set<string> {
  const root = join(import.meta.dirname, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(html|ts)$/.test(name) && !name.endsWith('.spec.ts')) {
        files.push(path);
      }
    }
  };
  walk(root);
  const ids = new Set<string>();
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/data-tour="([a-z0-9 -]+)"/g)) {
      for (const id of (m[1] as string).split(' ')) ids.add(id);
    }
    for (const m of text.matchAll(/data-tour\]="[^"]*?'([a-z0-9-]+)'/g)) {
      ids.add(m[1] as string);
    }
  }
  // The menus' links, from the app's map: 'build-rail-' + page or area
  // (side menu), 'build-bar-' + area (phone).
  for (const area of AREAS) {
    ids.add(`build-rail-${area.key}`);
    ids.add(`build-bar-${area.key}`);
  }
  for (const page of PAGES) ids.add(`build-rail-${page.key}`);
  return ids;
}

describe('the app tour (wizard)', () => {
  it('is a valid tour, every step once across the chapters', () => {
    expect(
      checkTour(
        wizardTour(
          CHAPTERS.map((c) => c.id),
          OWNER,
        ),
      ),
    ).toEqual([]);
    const ids = allSteps.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has words for every chapter and step in every language, and no extra', () => {
    const steps = allSteps.map((s) => s.id).sort();
    const chapters = CHAPTERS.map((c) => c.id).sort();
    for (const text of Object.values(TOUR_TEXT)) {
      expect(Object.keys(text.steps).sort()).toEqual(steps);
      expect(Object.keys(text.chapters).sort()).toEqual(chapters);
      for (const s of Object.values(text.steps)) {
        expect(s.title.length).toBeGreaterThan(0);
        expect(s.body.length).toBeGreaterThan(20);
      }
    }
    for (const s of Object.values(TOUR_TEXT.ar.steps)) {
      expect(`${s.title} ${s.body}`).toMatch(/[\u0600-\u06ff]/);
    }
  });

  it('points only at elements the app marks', () => {
    const marked = markedTargets();
    const missing = allSteps
      .flatMap((s) => s.targets)
      .filter((t) => !marked.has(t));
    expect([...new Set(missing)]).toEqual([]);
  });

  it('shows each person the chapters and steps their role opens', () => {
    expect(chaptersFor(OWNER).map((c) => c.id)).toEqual([
      'basics',
      'daily',
      'info',
      'safety',
      'incidents',
      'planning',
      'admin',
      'today',
      'website',
      'site',
      'guides',
      'tools',
      'team',
      'signs',
    ]);
    const operator = chaptersFor(OPERATOR);
    expect(operator.map((c) => c.id)).toEqual([
      'basics',
      'daily',
      'info',
      'safety',
      'incidents',
    ]);
    const daily = operator.find((c) => c.id === 'daily');
    // No clearing a fault, no rota: not theirs.
    expect(daily?.steps.map((s) => s.id)).toEqual([
      'checks',
      'fault',
      'rides',
      'wind',
    ]);
  });

  it('keeps to the areas in this version, without the team for the crew', () => {
    const chapters = chaptersFor(BUILDER);
    expect(chapters.map((c) => c.id)).toEqual([
      'basics',
      'today',
      'site',
      'guides',
      'tools',
      'signs',
    ]);
    expect(chapters[0]?.steps.map((s) => s.id)).not.toContain('board');
  });

  it('takes the chosen parts in the app’s order, whatever order they were picked in', () => {
    const tour = wizardTour(['team', 'safety'], OWNER);
    const ids = tour.steps.map((s) => s.id);
    expect(ids[0]).toBe('emergency');
    expect(ids.at(-1)).toBe('build-resources');
    expect(ids).not.toContain('welcome');
    // The words' own permissions field never reaches the tour.
    expect(tour.steps.every((s) => !('needs' in s))).toBe(true);
  });

  it('says how long it takes', () => {
    expect(minutesFor(1)).toBe(1);
    expect(minutesFor(46)).toBe(16);
  });
});
