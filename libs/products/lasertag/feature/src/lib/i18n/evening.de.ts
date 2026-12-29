import type { EveningCopy } from './evening-words';

export const EVENING_DE: EveningCopy = {
  title: 'Events',
  all: 'Alle Events',
  none: 'Noch ist kein Abend geplant. Der nächste steht dann hier.',
  past: 'Vergangene Events',
  gone: 'Dieses Event gibt es hier nicht mehr.',
  on: 'Läuft gerade',
  over: 'Es ist vorbei. Danke an alle, die da waren.',
  results: 'Ergebnisse ansehen',
  map: 'Auf der Karte ansehen',
  free: 'Kostenlos',
  coming: 'Du kommst',
  keeps:
    'Dein Platz ist reserviert. Wenn sich etwas ändert, sag es hier, dann kann ihn jemand anderes haben.',
  full: 'Alle Plätze sind vergeben. Sagt jemand ab, wird hier ein Platz frei.',
  needsBadge:
    'Um einen Platz zu reservieren, brauchst du einen Pass. Das dauert eine Minute und kostet nichts.',
  share: 'An deine Freunde schicken',
  copied: 'Kopiert: Füg den Link ein, wo ihr schreibt.',
  copyFailed: 'Kopier diesen Link von Hand:',
  cup: 'Das Turnier',
  cupLive:
    'Die Ergebnisse aktualisieren sich von selbst, solange gespielt wird.',
  retry: 'Noch einmal versuchen',
  follow: {
    title: 'Erfahr von den nächsten Abenden',
    text: 'Wird ein neuer Abend angekündigt, kommt er hier in deine Post. Sonst nichts, und du kannst jederzeit aufhören.',
    on: 'Sag mir bei neuen Events Bescheid',
    following: 'Du folgst den Events: Neues kommt in deine Post.',
    off: 'Nicht mehr folgen',
    visitor:
      'Erstell deinen Pass, dann kann BARQ dir sagen, wann der nächste ist.',
    minor:
      'BARQ schreibt nur Erwachsenen. Ein Elternteil kann den Events auf dem eigenen Handy folgen und dir Bescheid sagen.',
  },
  phone: {
    ask: 'Soll dir auch dieses Handy Bescheid sagen, wenn die App zu ist? Es fragt dich um Erlaubnis und braucht dann ein paar Sekunden.',
    turnOn: 'Ja, auf diesem Handy',
    asking: 'Einen Moment…',
    on: 'Dieses Handy sagt dir Bescheid, wenn ein neuer Abend angekündigt wird.',
    turnOff: 'Auf diesem Handy nicht mehr',
    blocked:
      'Mitteilungen von BARQ sind in den Einstellungen dieses Handys aus. Erlaub sie dort und komm dann hierher zurück.',
    'install-first':
      'Ein iPhone meldet nur Apps, die auf dem Home-Bildschirm liegen. Tipp auf Teilen, dann auf „Zum Home-Bildschirm“, öffne BARQ von dort und komm auf diese Seite zurück.',
    unsupported:
      'Hier lassen sich Mitteilungen nicht einschalten. Neues kommt trotzdem in deine Post.',
    demo: 'In der Demo klingelt kein Handy. In der echten App fragt dich dein Handy an dieser Stelle.',
    failed:
      'Das hat nicht geklappt. Prüf deine Verbindung und versuch es noch einmal.',
  },
  install: {
    title: 'Hol BARQ auf dein Handy',
    text: 'Es öffnet sich wie jede andere App, und dein Pass funktioniert ohne Verbindung.',
    button: 'Hinzufügen',
    iphone: 'Tipp unten auf Teilen und dann auf „Zum Home-Bildschirm“.',
    later: 'Nicht jetzt',
  },
  soon: {
    title: 'Noch nicht offen',
    text: 'BARQ öffnet Schritt für Schritt, damit alle zuerst das Spiel lernen. Jedes Spiel zählt schon jetzt: Du verlierst nichts, wenn du wartest.',
    events: 'Events ansehen',
  },
  themes: {
    circus: 'Zirkus',
    neon: 'Neon',
    space: 'Weltraum',
    jungle: 'Dschungel',
  },
  kinds: {
    demo: 'Schnupperabend',
    open: 'Offener Abend',
    tournament: 'Turnier',
  },
  tournament: {
    table: 'Die Tabelle',
    group: (letter: string) => `Gruppe ${letter}`,
    stages: {
      league: 'Liga',
      group: 'Gruppe',
      last16: 'Achtelfinale',
      quarter: 'Viertelfinale',
      semi: 'Halbfinale',
      third: 'Spiel um Platz 3',
      final: 'Finale',
    },
    columns: {
      place: 'Platz',
      team: 'Team',
      played: ['Sp', 'Gespielt'],
      won: ['S', 'Siege'],
      drawn: ['U', 'Unentschieden'],
      lost: ['N', 'Niederlagen'],
      difference: ['+/−', 'Differenz'],
      points: ['Pkt', 'Punkte'],
    },
    games: 'Die Spiele',
    next: 'Als Nächstes',
    versus: 'gegen',
    winnerOf: (game: string) => `Sieger von Spiel ${game}`,
    loserOf: (game: string) => `Verlierer von Spiel ${game}`,
    firstOf: (group: string) => `Erster der Gruppe ${group}`,
    secondOf: (group: string) => `Zweiter der Gruppe ${group}`,
    champion: (team: string) => `${team} gewinnt das Turnier`,
  },
};
