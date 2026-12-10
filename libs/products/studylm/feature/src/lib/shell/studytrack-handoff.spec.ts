import { describe, expect, it } from 'vitest';
import type { StudySubject } from '@ah/products/studylm/domain';
import { readHandoff, subjectFor } from './studytrack-handoff';

const from = (query: string) => {
  const params = new URLSearchParams(query);
  return (name: string) => params.get(name);
};

describe('a hand-off from Study Track', () => {
  it('fills in New Subject from the link', () => {
    expect(
      readHandoff(
        from(
          'new=Python+for+backend&domain=languages-runtimes&focus=Phase+1.+Studying+from%3A+Fluent+Python.&from=studytrack',
        ),
      ),
    ).toEqual({
      title: 'Python for backend',
      domain: 'languages-runtimes',
      description: 'Phase 1. Studying from: Fluent Python.',
    });
  });

  it('needs a topic, and keeps the rest within bounds', () => {
    expect(readHandoff(from('domain=frontend-web'))).toBeNull();
    expect(readHandoff(from('new=%20x%20'))).toBeNull();
    const draft = readHandoff(
      from(
        `new=${'T'.repeat(300)}&domain=not-a-domain&focus=${'f'.repeat(2500)}`,
      ),
    );
    expect(draft?.title.length).toBe(120);
    expect(draft?.domain).toBe('languages-runtimes');
    expect(draft?.description.length).toBe(2000);
  });

  it('finds a subject of the same title, whatever its case', () => {
    const subjects = [
      { id: 's1', title: 'JavaScript Internals' },
      { id: 's2', title: ' Python for Backend ' },
    ] as StudySubject[];
    const draft = readHandoff(from('new=python+for+backend'));
    expect(draft && subjectFor(draft, subjects)?.id).toBe('s2');
    const other = readHandoff(from('new=Kubernetes'));
    expect(other && subjectFor(other, subjects)).toBeNull();
  });
});
