import '@angular/compiler';
import type { RoadmapSection } from '@ah/products/studylm/domain';
import { practiceNotice } from './studylm-notifications.service';

const section: RoadmapSection = {
  id: 's/1',
  code: '1.1',
  title: 'Closures',
  summary: '',
  subtopics: [],
  difficultyTier: 'beginner',
  officialDocs: [],
  flashcardsStatus: 'ready',
  quizStatus: 'error',
  lastError: 'The official pages can’t be read right now.',
  approved: true,
};

describe('Telling a learner who is elsewhere', () => {
  it('opens the cards when they are ready', () => {
    expect(practiceNotice('cards', 's/1', section)).toEqual({
      title: 'Flashcards ready',
      body: '1.1 Closures',
      url: '/flashcards?section=s%2F1',
      tag: 'studylm-flashcards',
    });
  });

  it('never calls a quiz ready that couldn’t be written', () => {
    expect(practiceNotice('quiz', 's/1', section)).toEqual({
      title: 'The quiz couldn’t be written',
      body: '1.1 Closures: The official pages can’t be read right now.',
      url: '/roadmap',
      tag: 'studylm-quiz',
    });
  });

  it('manages without the section, which may be gone', () => {
    expect(practiceNotice('quiz', 'x', undefined).title).toBe('Quiz ready');
  });
});
