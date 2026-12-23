// The sign designer's domain (ADR-0035, signs addendum), its own entry point:
// its symbol and template tables are built at load, so keeping them out of
// the main barrel keeps them out of the app's first download.
export * from './lib/signs/sign-sizes';
export * from './lib/signs/sign-colours';
export * from './lib/signs/sign-glyphs';
export * from './lib/signs/sign-symbols';
export * from './lib/signs/sign-model';
export * from './lib/signs/sign-text';
export * from './lib/signs/sign-layout';
export * from './lib/signs/sign-templates';
export * from './lib/signs/sign-norms';
export * from './lib/signs/station-scenes';
export * from './lib/signs/station-badge';
