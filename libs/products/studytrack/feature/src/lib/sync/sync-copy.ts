import type { DeviceKind } from '@ah/platform/sync';

/** The words of the device-sync card (ADR-0034). */
export const SYNC_COPY = {
  lead: 'Keep your tracker on your phone, tablet and computer. It is kept on a Cloudflare server with no account: another device joins with a code from one already linked. Turn it off, or delete the cloud copy, at any time; a copy unused for a year is deleted.',
  deviceName: 'This device’s name',
  kinds: {
    android: 'Android phone',
    iphone: 'iPhone',
    ipad: 'iPad',
    windows: 'Windows computer',
    mac: 'Mac',
    linux: 'Linux computer',
    other: 'This device',
  } satisfies Record<DeviceKind, string>,
  turnOn: 'Turn on device sync',
  haveCode: 'I have a code',
  code: 'Code from your other device',
  codeHint:
    'On a device already linked: Plan → Your devices → Link another device.',
  join: 'Link this device',
  cancel: 'Cancel',
  syncing: 'Syncing…',
  synced: (when: string) => `Synced ${when}`,
  never: 'Not synced yet',
  offline: 'Offline: your changes sync when you’re back online.',
  waiting: 'Sync will try again shortly.',
  unavailable:
    'Device sync isn’t available right now. Your tracker is safe on this device.',
  removed: 'This device was removed from device sync. Its tracker stays here.',
  clock: 'This device’s clock is ahead: set the right time, then sync again.',
  full: 'The cloud copy is full: delete old tasks or sessions.',
  tooLarge: 'Something is too large to sync.',
  syncNow: 'Sync now',
  usage: (used: string, max: string) => `${used} of ${max} used`,
  link: 'Link another device',
  linkLead:
    'On the other device, open Study Track, go to Plan → Your devices → I have a code, and type:',
  validFor: (time: string) => `Works once, for ${time}`,
  expired: 'This code has expired.',
  copyLink: 'Copy a link instead',
  copied: 'Link copied',
  devices: 'Linked devices',
  thisDevice: 'this device',
  lastSeen: (date: string) => `Last synced ${date}`,
  remove: 'Remove',
  removeConfirm: (name: string) =>
    `Remove “${name}” from device sync? It keeps its tracker but stops syncing.`,
  turnOff: 'Turn off on this device',
  turnOffConfirm:
    'Turn off device sync on this device? Its tracker stays here.',
  deleteCloud: 'Delete the cloud copy',
  deleteConfirm:
    'Delete the cloud copy of your tracker? Every device keeps its own copy but stops syncing. This can’t be undone.',
  errors: {
    code: 'That code is wrong, used or expired. Ask for a new one on the other device.',
    network: 'Couldn’t reach the cloud. Check the connection and try again.',
    unavailable: 'Device sync isn’t available right now.',
    busy: 'Too many tries: wait a minute and try again.',
  },
} as const;

/** One line on where sync stands, for the header. */
export const SYNC_LINE = {
  off: 'Saved on this device',
  syncing: 'Syncing…',
  synced: 'Synced across your devices',
  offline: 'Offline: saved on this device',
  waiting: 'Saved here; sync will retry',
  unavailable: 'Saved on this device; sync unavailable',
  attention: 'Sync needs attention',
  removed: 'Removed from sync; saved here',
} as const;
