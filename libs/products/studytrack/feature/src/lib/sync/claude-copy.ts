/** The words for connecting Claude to the applications (ADR-0064). */
export const CLAUDE_COPY = {
  title: 'Claude',
  lead: 'Tell Claude to add an application, to note a reply, or ask who to write to today. It sees your applications and their texts, and nothing else in this tracker. It can add and change them, never delete one.',
  privacy: 'What it reads goes to Anthropic, as part of your chat.',
  connect: 'Connect Claude',
  another: 'Make another key',
  ready: 'Your key is ready. It is shown only this once.',
  open: 'Open Claude’s connectors',
  openAfter: ' in a browser. Choose Add, then Add custom connector.',
  address: 'Address',
  addressStep: 'Give it this address:',
  key: 'Key',
  keyStep:
    'Choose API key as the way to sign in, sent as “Authorization: Bearer”, and paste this key:',
  noKeyChoice:
    'No API key choice? Choose No sign-in. Then, under Request headers, pick authorization, and type Bearer, a space, and the key.',
  tryStep:
    'Choose Add. Then ask Claude, on this device or on your phone: “What should I follow up on today?”',
  claudeCode: 'Claude Code instead',
  command: 'Command',
  commandStep: 'Run this in a terminal:',
  careful: (until: string) =>
    `The key works until ${until}. Whoever has it can read and change your applications, so keep it to yourself. To cut it off, remove Claude from the devices below.`,
  copy: 'Copy',
  the: { address: 'the address', key: 'the key', command: 'the command' },
  copied: (what: string) => `${what}: copied`,
  blocked: 'Copy was blocked: select the text and copy it',
  done: 'I added it',
  full: 'Too many devices and keys: remove one you no longer use.',
  badge: 'applications only',
  used: (date: string) => `Last used ${date}`,
  unused: 'Not used yet',
  until: (date: string) => `its key works until ${date}`,
  expired: 'Its key has expired: remove it, then connect Claude again',
  removeConfirm: (name: string) =>
    `Remove “${name}”? Its key stops working at once, and your applications stay as they are.`,
} as const;
