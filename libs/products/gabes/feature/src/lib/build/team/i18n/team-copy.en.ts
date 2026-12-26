import type { AppPermission, PermissionGroup } from '@ah/products/gabes/domain';

/**
 * The team page's words in English. Only that page imports them, so they
 * load with it. French and Arabic follow this shape.
 */
export const TEAM_EN = {
  title: 'Team and access',
  lead: 'Who can sign in, which role each person holds, and what each role may do. The database checks every change.',
  takesEffect:
    'Changes apply at once on the server. A person’s menus follow the next time their app opens.',
  needsSignal: 'This page needs a connection.',
  tabs: { people: 'People', add: 'Add a person', roles: 'Roles' },
  people: {
    title: 'People',
    count: (active: string, all: string) => `${active} active of ${all}`,
    you: 'You',
    active: 'Active',
    inactive: 'Deactivated',
    signsInAs: (name: string) => `Signs in as ${name}`,
    role: (name: string) => `Role of ${name}`,
    reset: 'New one-time password',
    deactivate: 'Deactivate',
    reactivate: 'Reactivate',
    none: 'Nobody yet. Add the first person below.',
  },
  add: {
    open: 'Add a person',
    title: 'Add a person',
    lead: 'No email is needed: they sign in with a name and a one-time password you hand over in person.',
    fullName: 'Full name',
    signInName: 'Sign-in name',
    signInHint:
      'Latin letters, digits, dots or dashes, 2 to 31 of them. For example: ines.k',
    role: 'Role',
    create: 'Create the account',
    missingName: 'Write the full name.',
    invalidName: 'Use 2 to 31 Latin letters, digits, dots or dashes.',
    taken: 'That sign-in name is taken.',
  },
  handOver: {
    title: (name: string) => `Hand this to ${name} in person`,
    lead: 'It shows only once. They choose their own password at first sign-in, and this one stops working.',
    signInName: 'Sign-in name',
    password: 'One-time password',
    done: 'Done, I handed it over',
    copy: 'Copy the password',
    copied: 'Copied.',
  },
  signIns: {
    title: 'Signed in now',
    lead: 'Who has the app open, and on which device.',
    nobody: 'Nobody has the app open right now.',
    onNow: 'On now',
    seen: (ago: string) => `Seen ${ago}`,
    never: 'Never signed in',
    devices: 'Signed-in devices',
    noDevice: 'Signed in on no device.',
    since: (day: string) => `signed in ${day}`,
    last: (ago: string) => `used ${ago}`,
    thisDevice: 'This device',
    quiet: 'Not used for a month',
    signOutOne: 'Sign out this device',
    signOutAll: 'Sign out every device',
    signOutOthers: 'Sign out my other devices',
    confirmAll: (name: string) =>
      `Sign ${name} out of every device? They need their password to come back in.`,
    signedOut: (n: string) => `Devices signed out: ${n}.`,
    takesEffect:
      'A device signed out stops within the hour. To stop someone at once, deactivate them.',
    oneTime: (ago: string) => `One-time password, given ${ago}`,
    oneTimeOld: 'Given over a week ago: hand them a new one in person.',
    chosen: (ago: string) => `Own password, chosen ${ago}`,
    ownPassword: 'Own password',
    seeLog: 'What they did',
    log: 'Action log',
    resources: 'Resources',
    confirmReset: (name: string) =>
      `Give ${name} a new one-time password? Their old password stops working and every device of theirs is signed out.`,
  },
  roles: {
    summary: (count: string) => `${count} roles: what each one may do.`,
    title: 'Roles and what they may do',
    pick: 'Role',
    members: (n: string) => `${n} people`,
    locked:
      'The owner role is locked: it always keeps every permission and at least one active person.',
    groups: {
      safety: 'Safety checks',
      running: 'Running the park',
      records: 'Equipment and records',
      build: 'Construction',
      admin: 'Administration',
      website: 'Public website',
    } satisfies Record<PermissionGroup, string>,
    names: {
      'checks.record': 'Record checks',
      'checks.clear': 'Clear failed checks',
      'wind.record': 'Record wind',
      'drills.record': 'Record drills',
      'activities.manage': 'Manage activities',
      'rota.manage': 'Plan the rota',
      'screenings.manage': 'Manage movie nights',
      'equipment.manage': 'Manage equipment',
      'inspections.manage': 'Manage inspections',
      'incidents.manage': 'Manage incidents',
      'qualifications.manage': 'Manage qualifications',
      'build.manage': 'Run the build',
      'build.record': 'Record on site',
      'site.manage': 'Edit the website',
      'bookings.manage': 'Answer bookings',
      'tickets.scan': 'Scan tickets at the gate',
      'camps.manage': 'Organise camps',
      'courses.manage': 'Organise courses',
      'team.locate': 'See where teammates are',
      'staff.manage': 'Manage the team',
    } satisfies Record<AppPermission, string>,
    hints: {
      'checks.record': 'Opening, closing and daytime checklists',
      'checks.clear': 'Reopen an activity once its fault is fixed',
      'wind.record': 'Gust readings that pause wind-sensitive activities',
      'drills.record': 'Emergency drills in the drill log',
      'activities.manage':
        'Activities, checklists, park info and the emergency plan',
      'rota.manage': 'Who holds which post each day',
      'screenings.manage': 'Films, times, capacity and licences',
      'equipment.manage': 'The gear register and gear checks',
      'inspections.manage': 'Inspection plans and records',
      'incidents.manage': 'Read every report, add notes, close them',
      'qualifications.manage': 'Staff certificates and when they expire',
      'build.manage': 'All of construction: plan, palms, sign-offs, stock',
      'build.record': 'Building crew: diary, readings and photos, no decisions',
      'site.manage':
        'Texts, photos, theme and layout of the public site; publish',
      'bookings.manage':
        'Visitors’ requests and movie bookings: confirm, decline, check in',
      'tickets.scan':
        'Check movie tickets at the door and let their holders in, even with no signal',
      'camps.manage':
        'Set up the camping site, plan camps, answer who wants to come, and count people in.',
      'courses.manage':
        'Write the courses, plan their dates, answer who asks, and give certificates of attendance.',
      'team.locate':
        'On the map, the place each person chooses to share, and when they were last on the app',
      'staff.manage': 'Accounts, roles, permissions, dashboard and audit log',
    } satisfies Record<AppPermission, string>,
    count: (on: string, all: string) => `${on} of ${all} allowed`,
    newRole: 'New role',
    nameIn: {
      ar: 'Name in Arabic',
      fr: 'Name in French',
      en: 'Name in English',
    },
    startFrom: 'Start with the permissions of',
    startEmpty: 'No permissions',
    create: 'Create the role',
    rename: 'Save the name',
    renamed: 'Name saved.',
    created: (name: string) => `Role “${name}” created.`,
    remove: 'Delete this role',
    removeBlocked: (n: string) =>
      `${n} people hold this role. Move them to another role first.`,
    removed: (name: string) => `Role “${name}” deleted.`,
    nameMissing: 'Give the role a name in Arabic, French and English.',
    edit: 'Name of this role',
  },
  confirm: {
    loseAccess:
      'This takes away your own access to this page, and you can’t undo it yourself.',
    remove: (name: string) =>
      `Delete the role “${name}”? Its permissions go with it.`,
    yes: 'Yes, do it',
    cancel: 'Cancel',
  },
  errors: {
    offline: 'No signal. Nothing was changed; try again with a connection.',
    lastOwner: 'The park always keeps one active owner.',
    notAllowed: 'You are not allowed to do this.',
    locked: 'The owner role can’t be changed.',
    roleInUse: 'Someone still holds this role.',
    roleTaken: 'A role with that name already exists.',
    failed: 'That didn’t work. Try again.',
  },
  saved: 'Saved.',
};

export type TeamCopy = typeof TEAM_EN;
