import type {
  EveningCost,
  EventBody,
  EventStatus,
  NewsKind,
} from '@ah/products/lasertag/domain';
import type { TournamentFormat } from '@ah/products/lasertag/domain/tournament';
import { EVENING_EN } from '../../i18n/evening-words';

/** Evenings in the arena, their news, and the tournament. */
export const EVENTS_EN = {
  /** After "Back to". */
  one: 'the event',
  next: 'Next event',
  ahead: 'Coming up',
  none: 'No event yet. A demo evening with friends is a good first one.',
  create: 'New event',
  past: 'Past events',
  pastSum: (n: string) => (n === '1' ? '1 event' : `${n} events`),
  gone: 'This event isn’t here any more.',
  kinds: EVENING_EN.kinds,
  kindHints: {
    demo: 'People you know try the game, and tell you what to change.',
    open: 'Anyone comes and plays, one game after another.',
    tournament: 'Teams, a draw, a table and a winner.',
  } satisfies Record<EventBody['kind'], string>,
  statuses: {
    draft: 'Draft',
    announced: 'Announced',
    cancelled: 'Cancelled',
  } satisfies Record<EventStatus, string>,
  over: 'Over',
  going: (going: string, places: string) =>
    `${going} of ${places} places taken`,
  people: (n: string) => (n === '1' ? '1 person' : `${n} people`),

  reach: 'Who hears about it',
  followers: 'Follow your events',
  phones: 'Phones that ring',
  reachNote:
    'Players choose this themselves, on the Events page of their app. Share an event’s link so that they find it.',
  phonesOff:
    'Phones can’t ring yet. News already waits in each player’s inbox. To make phones ring, run this once on the computer that publishes BARQ:',
  phonesCommand: 'node tools/scripts/lasertag-push.mjs',

  form: {
    title: 'New event',
    kind: 'What kind of evening?',
    name: 'Name',
    nameHint: 'What people read first, like “Laser tag under the stars”.',
    day: 'Day',
    time: 'Starts at',
    timeHint: 'After sunset the sensors see best.',
    hours: 'How long',
    place: 'Where',
    placeHint:
      'Words that help people find it: the street, what is next to it.',
    map: 'Link to the map (optional)',
    mapHint: 'In Google Maps, press Share, then copy the link here.',
    places: 'Places',
    placesHint: 'Everyone who plays that evening, not only in one game.',
    price: 'Price for one player',
    priceHint: 'Leave it empty to say nothing. 0 means free.',
    theme: 'Theme',
    themeNone: 'No theme',
    themeHint: 'The players’ app wears it on that day.',
    note: 'A few words (optional)',
    noteHint: 'What to bring, how the evening goes, who can play.',
    create: 'Save the draft',
    save: 'Save the changes',
    stop: 'Leave it as it was',
    draftNote:
      'Only the team sees a draft. You announce it when you are ready.',
    wrong: {
      kind: 'Choose one.',
      title: 'Give it a name of three letters or more.',
      place: 'Say where it is.',
      mapUrl: 'Paste the whole link, from https:// on.',
      start: 'Choose a day and a time.',
      hours: 'Between half an hour and 14 hours.',
      places: 'Between 2 and 200 places.',
      price: 'Check the price.',
      theme: 'Choose one.',
      note: 'That is too long.',
    } satisfies Record<keyof EventBody, string>,
  },

  when: 'When',
  where: 'Where',
  map: 'See it on the map',
  price: 'Price',
  free: 'Free',
  places: 'Places',
  theme: 'Theme',
  change: 'Change it',
  saved: 'Saved.',

  draft: 'Only the team sees this draft.',
  announce: 'Announce it',
  announceTitle: 'Announce this event?',
  announceBody: (people: string, phones: string) =>
    `Everyone sees it in the app. People who follow your events find it in their inbox: ${people}. Phones that ring: ${phones}.`,
  announceNote:
    'You can still change it later. To take it back you cancel it, and people read why.',
  delete: 'Delete the draft',
  deleteTitle: 'Delete this draft?',
  deleteBody: 'Nobody saw it yet. It can’t be brought back.',
  keep: 'Not now',

  share: 'Share it',
  shareText:
    'At first nobody follows you yet: send this link on WhatsApp or Facebook. It opens without an account.',
  copy: 'Copy the link',
  copied: 'Copied.',
  copyFailed: 'Select the link and copy it by hand.',
  look: 'See it as a player',

  tell: 'Tell the people who are coming',
  tellHint: 'A change of place, what to bring, a delay. 160 letters at most.',
  tellLabel: 'Your message',
  send: (people: string) => `Send to ${people}`,
  tellNobody: 'Nobody said they are coming yet.',

  news: 'What you told them',
  newsKinds: {
    announced: 'Announced',
    message: 'Message',
    cancelled: 'Cancelled',
  } satisfies Record<NewsKind, string>,
  read: (people: string) => `In the inbox of ${people}`,
  // Sent, not "rang": a phone that is off gets it later, a silent one quietly.
  sent: (phones: string) =>
    phones === '1' ? 'Sent to 1 phone' : `Sent to ${phones} phones`,
  missed: (phones: string) => `${phones} couldn’t be reached`,
  waking: 'Sending to the phones…',
  goOn: 'Send to the other phones',

  cancel: 'Cancel the event',
  cancelTitle: 'Cancel this event?',
  cancelBody: (people: string) =>
    `The people who are coming read why: ${people}. This can’t be undone.`,
  cancelLabel: 'Why?',
  cancelHint: 'For example: “Too much wind tonight. New date soon.”',

  tournament: {
    title: 'Tournament',
    open: 'Open the tournament',
    text: 'Type the teams, draw the games, keep the scores.',
    drawnText: 'The games are drawn. Keep the scores here.',
    teams: 'Teams',
    team: 'Team name',
    teamHint: 'Press Enter after each one. You can paste a whole list.',
    add: 'Add',
    remove: (team: string) => `Remove ${team}`,
    count: (n: string) => (n === '1' ? '1 team' : `${n} teams`),
    few: 'Three teams at least.',
    full: 'Sixteen teams at most.',
    twice: 'This team is already on the list.',
    format: 'How they play',
    formats: {
      league: 'League',
      groups: 'Groups',
      knockout: 'Knockout',
    } satisfies Record<TournamentFormat, string>,
    formatHints: {
      league:
        'Everyone plays everyone. Best for few teams: nobody goes home early.',
      groups: 'Small groups first, then the best teams play for the cup.',
      knockout: 'Who loses is out. The shortest one.',
    } satisfies Record<TournamentFormat, string>,
    start: 'First game at',
    game: 'Minutes in a game',
    rest: 'Minutes between games',
    restHint: 'To give back the kits, charge, explain.',
    plan: (games: string, end: string) =>
      `${games} games, one after another. The last one ends at about ${end}.`,
    late: (end: string) =>
      `That is after the end of the event, at ${end}. Shorter games, or another way to play, would fit.`,
    draw: 'Draw the games',
    drawNote: 'Chance decides who meets whom. You can draw again.',
    score: 'Write a score',
    scoreOf: (game: string, stage: string) => `Game ${game} · ${stage}`,
    wears: (team: string, colour: string) => `${team} (${colour})`,
    save: 'Save the score',
    clear: 'Take the score back',
    winner: 'This game needs a winner. Play one more minute.',
    fix: 'Press a game to write or correct its score.',
    waiting: 'Its two teams aren’t known yet.',
    again: 'Draw again',
    againTitle: 'Start the tournament again?',
    againBody: 'The games and every score go away. The teams stay.',
    onPhones: 'Players follow the table and the games on their phones.',
  },

  money: {
    title: 'Does an evening pay?',
    lead: 'Type your own numbers. The app has none of its own.',
    evening: 'The evening',
    price: 'What a player pays',
    players: 'Players that evening',
    each: 'What each player costs you',
    eachHint: 'Water, a small prize.',
    share: 'What the place keeps of each ticket',
    shareHint: 'When a partner lends you the place.',
    costs: 'What the evening costs',
    cost: {
      place: 'The place',
      people: 'People who help',
      transport: 'Transport',
      power: 'Power and light',
      other: 'Anything else',
    } satisfies Record<EveningCost, string>,
    before: 'Before the first evening',
    spent: 'Spent so far: kits, papers, arena',
    ask: 'Type a price and a number of players.',
    leaves: (money: string) => `An evening like this leaves you ${money}.`,
    short: (money: string) =>
      `An evening like this costs ${money} more than it brings.`,
    even: (players: string) =>
      players === '1'
        ? 'It pays for itself from the first player.'
        : `It pays for itself from ${players} players.`,
    never: 'It never pays for itself: a player costs more than they pay.',
    back: (evenings: string) =>
      `What you spent is back after ${evenings === '1' ? '1 evening' : `${evenings} evenings`} like this.`,
    note: 'Your own pay and taxes are not in it. These numbers stay on this device.',
  },
};
