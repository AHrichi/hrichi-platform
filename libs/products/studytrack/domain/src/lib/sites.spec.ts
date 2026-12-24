import { describe, expect, it } from 'vitest';
import { youtubeEmbed } from './library';
import { MATERIALS } from './materials.data';
import {
  isOwnSite,
  siteAddress,
  siteFit,
  siteHost,
  SITES_INSIDE,
  SITES_REFUSING,
} from './sites';

describe('siteFit', () => {
  it('knows how every material of the plan opens: a new one has to be checked', () => {
    const unknown = MATERIALS.filter(
      (m) => !youtubeEmbed(m.url) && siteFit(m.url) === 'ask',
    ).map((m) => m.url);
    expect(unknown).toEqual([]);
  });

  it('puts a site on one list only', () => {
    expect([...SITES_INSIDE].filter((h) => SITES_REFUSING.has(h))).toEqual([]);
  });

  it('goes by the site, whatever the page and with or without www', () => {
    expect(siteFit('https://react.dev/learn')).toBe('inside');
    expect(siteFit('https://www.rabbitmq.com/tutorials')).toBe('inside');
    expect(siteFit('https://RabbitMQ.com/')).toBe('inside');
    expect(siteFit('https://github.com/any/repository')).toBe('refuses');
    expect(siteFit('https://www.youtube.com/@channel')).toBe('refuses');
  });

  it("doesn't take a site for the one it only looks like", () => {
    expect(siteFit('https://react.dev.example.com/learn')).toBe('ask');
    expect(siteFit('https://example.com/react.dev')).toBe('ask');
    expect(siteFit('https://react.dev@example.com/')).toBe('ask');
  });

  it('gives Angular’s live editor a tab of its own, not its guides', () => {
    for (const path of ['tutorials/learn-angular', 'tutorials', 'playground']) {
      expect(siteFit(`https://angular.dev/${path}`)).toBe('own-tab');
    }
    expect(siteFit('https://angular.dev/guide/signals')).toBe('inside');
    expect(siteFit('https://angular.dev/tutorials-list')).toBe('inside');
  });

  it('knows our own apps refuse, unless they are on the list', () => {
    const app = (name: string) => `https://${name}.ahmed-hrichi.workers.dev/`;
    expect(siteFit(app('portfolio'))).toBe('inside');
    expect(siteFit(app('product-studytrack'))).toBe('refuses');
  });

  it('asks about a site it was never told about, and passes over what is not a web address', () => {
    expect(siteFit('https://example.com/course')).toBe('ask');
    for (const url of [
      '',
      'http://react.dev/learn',
      'javascript:alert(1)',
      'data:text/html,hello',
      'react.dev',
      'https://',
    ]) {
      expect(siteFit(url), url).toBe('none');
    }
  });
});

describe('siteAddress', () => {
  it('is the link itself, without a name or password in it', () => {
    expect(siteAddress('https://react.dev/learn?a=1#b')).toBe(
      'https://react.dev/learn?a=1#b',
    );
    expect(siteAddress('https://name:secret@react.dev/learn')).toBe(
      'https://react.dev/learn',
    );
  });

  it('is nothing for anything but https', () => {
    for (const url of [
      '',
      'http://react.dev',
      'javascript:alert(1)',
      'blob:https://react.dev/1',
    ]) {
      expect(siteAddress(url), url).toBeNull();
    }
  });
});

describe('siteHost', () => {
  it('names the site without www, and nothing when there is none', () => {
    expect(siteHost('https://www.bbc.co.uk/learningenglish')).toBe('bbc.co.uk');
    expect(siteHost('not a link')).toBe('');
  });
});

describe('isOwnSite', () => {
  it('knows the platform’s own apps, which keep one set of saved data', () => {
    expect(
      isOwnSite(
        'https://portfolio.ahmed-hrichi.workers.dev/apps/system-design',
      ),
    ).toBe(true);
    expect(isOwnSite('https://someone-else.workers.dev/')).toBe(false);
    expect(isOwnSite('https://notahmed-hrichi.workers.dev/')).toBe(false);
  });
});
