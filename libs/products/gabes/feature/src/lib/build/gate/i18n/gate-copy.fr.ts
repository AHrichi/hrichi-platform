import type { GateCopy } from './gate-copy.en';

export const GATE_FR: GateCopy = {
  title: 'Entrée des billets',
  lead: 'Scannez chaque billet cinéma à l’entrée. Le téléphone le vérifie avec la liste de ce soir, même sans réseau, et envoie les entrées dès qu’il le peut.',
  nights: 'Soirées à préparer',
  noNights: 'Pas de soirée cinéma aujourd’hui ni dans les jours qui viennent.',
  tonight: 'Ce soir',
  ready: (time, count) =>
    `Liste sur ce téléphone depuis ${time} : ${count} billets`,
  notReady: 'Pas encore sur ce téléphone : ouvrez-la une fois avec du réseau.',
  open: 'Ouvrir l’entrée',
  back: 'Toutes les soirées',
  offlineList: (time) =>
    `Pas de réseau : liste de ${time}. Les billets réservés depuis n’y sont pas.`,
  noList:
    'Ce téléphone n’a pas encore la liste de cette soirée. Ouvrez cette page une fois avec du réseau, avant l’ouverture.',
  update: 'Mettre à jour la liste',
  updating: 'Mise à jour…',
  listAt: (time, count) => `Liste de ${time} · ${count} billets`,
  inside: 'Personnes entrées',
  ticketsIn: 'Billets utilisés',
  scan: 'Scanner un billet',
  stopScan: 'Arrêter la caméra',
  scanHint: 'Placez le QR code dans le cadre.',
  noCamera:
    'Ce navigateur ne lit pas les QR codes : tapez le code imprimé sous le QR code.',
  cameraRefused:
    'La caméra n’est pas autorisée. Autorisez-la dans les réglages du navigateur, ou tapez le code.',
  typeCode: 'Ou tapez le code',
  typeHint: '8 lettres et chiffres, sous le QR code',
  check: 'Vérifier',
  seats: (seats) => `Places ${seats}`,
  people: (count) => (count === '1' ? '1 personne' : `${count} personnes`),
  welcome: 'Billet valable',
  toCollect: (amount) => `À encaisser : ${amount}`,
  toCollectNoPrice: 'Non payé : encaissez le prix de la grille',
  letIn: (count) =>
    count === '1'
      ? 'Faire entrer 1 personne'
      : `Faire entrer ${count} personnes`,
  collectedLetIn: (count) =>
    count === '1'
      ? 'Encaissé, faire entrer 1'
      : `Encaissé, faire entrer ${count}`,
  cancel: 'Pas maintenant',
  admitted: (count) => (count === '1' ? '1 entré' : `${count} entrés`),
  used: (time) => `Déjà utilisé à ${time}`,
  usedHere: 'Entré sur ce téléphone.',
  usedElsewhere: 'Entré sur un autre téléphone de l’entrée.',
  cancelled: 'Billet annulé : ne pas faire entrer.',
  expired:
    'Pas payé à temps : ses places ont été remises en vente. Ne pas faire entrer.',
  unknown: 'Pas sur la liste de ce soir',
  unknownHint:
    'Il est peut-être pour une autre soirée, ou réservé après la mise à jour de la liste : mettez-la à jour.',
  notATicket: 'Ce n’est pas un billet du parc.',
  waiting: (count) =>
    count === '1'
      ? '1 entrée pas encore envoyée : elle partira dès qu’il y aura du réseau.'
      : `${count} entrées pas encore envoyées : elles partiront dès qu’il y aura du réseau.`,
  refused: (count) =>
    `${count} refusées par le serveur : voir la file du téléphone.`,
  conflicts: 'À vérifier',
  conflictsLead:
    'Billets entrés deux fois (deux téléphones sans réseau) ou entrés après leur annulation.',
  noConflicts: 'Rien à vérifier.',
  duplicate: 'Entré deux fois',
  refusedConflict: 'Entré après son annulation',
  firstScan: (time, who, device) => `D’abord : ${time}, ${who} (${device})`,
  thisScan: (time, who, device) => `Puis : ${time}, ${who} (${device})`,
  collectedThere: (amount) => `Encaissé à ce scan : ${amount}`,
  note: 'Ce qui a été fait (facultatif)',
  resolve: 'Marquer comme vu',
  resolved: 'Marqué comme vu.',
  failed: 'Ça n’a pas marché. Réessayez.',
};
