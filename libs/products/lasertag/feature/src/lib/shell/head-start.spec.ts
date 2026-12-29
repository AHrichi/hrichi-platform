import { Component } from '@angular/core';
import type { Routes } from '@angular/router';
import { headStart } from './head-start';

@Component({ template: '' })
class Page {}

describe('headStart', () => {
  const asked: string[] = [];
  const page = (name: string) => () => {
    asked.push(name);
    return Promise.resolve(Page);
  };
  const routes: Routes = [
    { path: 'lobby', loadComponent: page('lobby') },
    {
      path: '',
      children: [
        { path: 'join', loadComponent: page('join') },
        {
          path: '',
          children: [
            { path: '', component: Page },
            { path: 'arena', component: Page },
            { path: 'arena/plan', loadComponent: page('plan') },
            { path: 'guides/:id', loadComponent: page('guide') },
            { path: 'guides/:id/print', loadComponent: page('print') },
          ],
        },
        { path: '**', redirectTo: '' },
      ],
    },
  ];
  const opened = (path: string) => {
    asked.length = 0;
    headStart(routes, path);
    return [...asked];
  };

  it('asks for the page at the address, and only that one', () => {
    expect(opened('/lobby')).toEqual(['lobby']);
    expect(opened('/join')).toEqual(['join']);
    expect(opened('/arena/plan')).toEqual(['plan']);
    expect(opened('/guides/first-evening')).toEqual(['guide']);
    expect(opened('/guides/first-evening/print')).toEqual(['print']);
  });

  it('asks for nothing when the page is already here, or is not a page', () => {
    for (const path of ['/', '/arena', '/guides', '/nowhere', '/join/more']) {
      expect(opened(path)).toEqual([]);
    }
  });

  it('stays quiet when the code does not come: the router will say so', async () => {
    const failed: Routes = [
      { path: 'join', loadComponent: () => Promise.reject(new Error('off')) },
    ];
    expect(() => headStart(failed, '/join')).not.toThrow();
    await Promise.resolve();
  });
});
