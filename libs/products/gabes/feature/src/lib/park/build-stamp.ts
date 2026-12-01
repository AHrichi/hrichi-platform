import { buildOf } from '@ah/products/gabes/domain';

/**
 * This build of the app. After the build, tools/scripts/stamp-build.mjs
 * replaces the placeholder in the built files with the commit and day
 * ("efdb672 2026-12-01"); a dev server or a test keeps it and reads "dev".
 * The placeholder is passed through a function the optimiser can't fold
 * away, so it survives in the bundle for the script to find.
 */
const STAMP = '__GABES_BUILD_STAMP__';

export const BUILD = buildOf(STAMP);
