import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { workspaceRoot } from '@nx/devkit';
import { expect, test } from '@playwright/test';

/**
 * The hosted apps' security policy, as their deploy writes it. The demo
 * builds the other tests use keep photos in the browser, so they never
 * load a picture from the hosted project: this reads the deploy itself.
 */

/** The values each flag of the deploy's prepare-hosting command is given. */
function hostingFlags(app: 'ops' | 'site'): Map<string, string[]> {
  const file = resolve(
    workspaceRoot,
    `apps/products/gabes/${app}/project.json`,
  );
  const project = JSON.parse(readFileSync(file, 'utf8')) as {
    targets: { deploy: { options: { commands: string[] } } };
  };
  const command = project.targets.deploy.options.commands.find((c) =>
    c.includes('prepare-hosting.mjs'),
  );
  if (!command) throw new Error(`${app}: no prepare-hosting in its deploy`);
  const words = command.split(/\s+/);
  const flags = new Map<string, string[]>();
  words.forEach((word, i) => {
    const value = words[i + 1];
    if (word.startsWith('--') && value && !value.startsWith('--')) {
      flags.set(word, [...(flags.get(word) ?? []), value]);
    }
  });
  return flags;
}

test.describe('the hosted apps show the pictures uploaded to them', () => {
  // One check of two files: the same on a phone and a desktop.
  test.skip(({ isMobile }) => isMobile, 'reads files, no browser');

  for (const app of ['ops', 'site'] as const) {
    test(`${app}: pictures may come from the project it talks to`, () => {
      const flags = hostingFlags(app);
      const projects = (flags.get('--connect') ?? []).filter((o) =>
        o.endsWith('.supabase.co'),
      );
      expect(projects.length, 'the hosted project').toBeGreaterThan(0);
      // Photos go to the project's public storage: without it in img-src,
      // the browser blocks every one of them (2026-12-22, team app).
      for (const origin of projects) {
        expect(flags.get('--img') ?? []).toContain(origin);
      }
    });
  }
});
