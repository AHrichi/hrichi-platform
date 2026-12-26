import type { TeamCopy } from './team-copy.en';

export const TEAM_FR: TeamCopy = {
  title: 'Équipe et accès',
  lead: 'Qui peut se connecter, quel rôle a chaque personne, et ce que chaque rôle peut faire. La base de données vérifie chaque changement.',
  takesEffect:
    'Les changements s’appliquent tout de suite sur le serveur. Les menus de la personne suivent à la prochaine ouverture de son application.',
  needsSignal: 'Cette page a besoin d’une connexion.',
  tabs: { people: 'Personnes', add: 'Ajouter une personne', roles: 'Rôles' },
  people: {
    title: 'Personnes',
    count: (active: string, all: string) => `${active} actives sur ${all}`,
    you: 'Vous',
    active: 'Active',
    inactive: 'Désactivée',
    signsInAs: (name: string) => `Se connecte comme ${name}`,
    role: (name: string) => `Rôle de ${name}`,
    reset: 'Nouveau mot de passe à usage unique',
    deactivate: 'Désactiver',
    reactivate: 'Réactiver',
    none: 'Personne pour l’instant. Ajoutez la première personne ci-dessous.',
  },
  add: {
    open: 'Ajouter une personne',
    title: 'Ajouter une personne',
    lead: 'Pas besoin d’e-mail : elle se connecte avec un nom et un mot de passe à usage unique que vous lui remettez en main propre.',
    fullName: 'Nom complet',
    signInName: 'Nom de connexion',
    signInHint:
      'Lettres latines, chiffres, points ou tirets, de 2 à 31. Par exemple : ines.k',
    role: 'Rôle',
    create: 'Créer le compte',
    missingName: 'Écrivez le nom complet.',
    invalidName:
      'Utilisez de 2 à 31 lettres latines, chiffres, points ou tirets.',
    taken: 'Ce nom de connexion est déjà pris.',
  },
  handOver: {
    title: (name: string) => `À remettre à ${name} en main propre`,
    lead: 'Il ne s’affiche qu’une fois. La personne choisit son propre mot de passe à la première connexion, et celui-ci cesse de fonctionner.',
    signInName: 'Nom de connexion',
    password: 'Mot de passe à usage unique',
    done: 'C’est fait, je l’ai remis',
    copy: 'Copier le mot de passe',
    copied: 'Copié.',
  },
  signIns: {
    title: 'Connectés maintenant',
    lead: 'Qui a l’application ouverte, et sur quel appareil.',
    nobody: 'Personne n’a l’application ouverte en ce moment.',
    onNow: 'En ligne',
    seen: (ago) => `Vu ${ago}`,
    never: 'Jamais connecté',
    devices: 'Appareils connectés',
    noDevice: 'Connecté sur aucun appareil.',
    since: (day) => `connecté le ${day}`,
    last: (ago) => `utilisé ${ago}`,
    thisDevice: 'Cet appareil',
    quiet: 'Pas utilisé depuis un mois',
    signOutOne: 'Déconnecter cet appareil',
    signOutAll: 'Déconnecter tous les appareils',
    signOutOthers: 'Déconnecter mes autres appareils',
    confirmAll: (name) =>
      `Déconnecter ${name} de tous ses appareils ? Il lui faudra son mot de passe pour revenir.`,
    signedOut: (n) => `Appareils déconnectés : ${n}.`,
    takesEffect:
      'Un appareil déconnecté s’arrête dans l’heure. Pour arrêter quelqu’un tout de suite, désactivez-le.',
    oneTime: (ago) => `Mot de passe à usage unique, donné ${ago}`,
    oneTimeOld:
      'Donné il y a plus d’une semaine : remettez-en un nouveau en personne.',
    chosen: (ago) => `Mot de passe personnel, choisi ${ago}`,
    ownPassword: 'Mot de passe personnel',
    seeLog: 'Ce qu’il a fait',
    log: 'Journal des actions',
    resources: 'Ressources',
    confirmReset: (name) =>
      `Donner à ${name} un nouveau mot de passe à usage unique ? L’ancien ne marche plus et tous ses appareils sont déconnectés.`,
  },
  roles: {
    summary: (count: string) => `${count} rôles : ce que chacun peut faire.`,
    title: 'Les rôles et ce qu’ils peuvent faire',
    pick: 'Rôle',
    members: (n: string) => `${n} personnes`,
    locked:
      'Le rôle de propriétaire est verrouillé : il garde toujours toutes les permissions et au moins une personne active.',
    groups: {
      safety: 'Contrôles de sécurité',
      running: 'Faire tourner le parc',
      records: 'Matériel et registres',
      build: 'Construction',
      admin: 'Administration',
      website: 'Site web public',
    },
    names: {
      'checks.record': 'Enregistrer les contrôles',
      'checks.clear': 'Lever les contrôles échoués',
      'wind.record': 'Relever le vent',
      'drills.record': 'Enregistrer les exercices',
      'activities.manage': 'Gérer les activités',
      'rota.manage': 'Établir le planning',
      'screenings.manage': 'Gérer les soirées cinéma',
      'equipment.manage': 'Gérer le matériel',
      'inspections.manage': 'Gérer les inspections',
      'incidents.manage': 'Gérer les incidents',
      'qualifications.manage': 'Gérer les qualifications',
      'build.manage': 'Diriger le chantier',
      'build.record': 'Saisir sur le chantier',
      'site.manage': 'Modifier le site web',
      'bookings.manage': 'Répondre aux réservations',
      'tickets.scan': 'Scanner les billets à l’entrée',
      'camps.manage': 'Organiser les camps',
      'courses.manage': 'Organiser les formations',
      'team.locate': 'Voir où sont les collègues',
      'staff.manage': 'Gérer l’équipe',
    },
    hints: {
      'checks.record': 'Listes d’ouverture, de fermeture et de la journée',
      'checks.clear': 'Rouvrir une activité une fois son défaut réparé',
      'wind.record':
        'Rafales qui mettent en pause les activités sensibles au vent',
      'drills.record': 'Exercices d’urgence dans le registre des exercices',
      'activities.manage':
        'Activités, listes de contrôle, infos du parc et plan d’urgence',
      'rota.manage': 'Qui tient quel poste chaque jour',
      'screenings.manage': 'Films, horaires, capacité et licences',
      'equipment.manage': 'Le registre du matériel et ses vérifications',
      'inspections.manage': 'Plans et rapports d’inspection',
      'incidents.manage':
        'Lire tous les rapports, ajouter des notes, les clore',
      'qualifications.manage':
        'Certificats du personnel et leur date d’expiration',
      'build.manage':
        'Toute la construction : plan, palmiers, validations, stock',
      'build.record':
        'Équipe de construction : journal, relevés et photos, sans décisions',
      'site.manage':
        'Textes, photos, thème et mise en page du site public ; publier',
      'bookings.manage':
        'Demandes des visiteurs et réservations cinéma : confirmer, refuser, accueillir',
      'tickets.scan':
        'Vérifier les billets cinéma à l’entrée et faire entrer, même sans réseau',
      'camps.manage':
        'Régler le camping, préparer les camps, répondre aux inscrits et faire l’appel.',
      'courses.manage':
        'Écrire les formations, prévoir les dates, répondre aux demandes et donner les attestations de présence.',
      'team.locate':
        'Sur la carte, la position que chacun choisit de partager, et son dernier passage dans l’app',
      'staff.manage':
        'Comptes, rôles, permissions, tableau de bord et journal d’audit',
    },
    count: (on: string, all: string) => `${on} sur ${all} autorisées`,
    newRole: 'Nouveau rôle',
    nameIn: {
      ar: 'Nom en arabe',
      fr: 'Nom en français',
      en: 'Nom en anglais',
    },
    startFrom: 'Partir des permissions de',
    startEmpty: 'Aucune permission',
    create: 'Créer le rôle',
    rename: 'Enregistrer le nom',
    renamed: 'Nom enregistré.',
    created: (name: string) => `Rôle « ${name} » créé.`,
    remove: 'Supprimer ce rôle',
    removeBlocked: (n: string) =>
      `${n} personnes ont ce rôle. Passez-les d’abord à un autre rôle.`,
    removed: (name: string) => `Rôle « ${name} » supprimé.`,
    nameMissing: 'Donnez au rôle un nom en arabe, en français et en anglais.',
    edit: 'Nom de ce rôle',
  },
  confirm: {
    loseAccess:
      'Cela vous retire votre propre accès à cette page, et vous ne pourrez pas l’annuler vous-même.',
    remove: (name: string) =>
      `Supprimer le rôle « ${name} » ? Ses permissions partent avec lui.`,
    yes: 'Oui, le faire',
    cancel: 'Annuler',
  },
  errors: {
    offline: 'Pas de réseau. Rien n’a changé ; réessayez avec une connexion.',
    lastOwner: 'Le parc garde toujours un propriétaire actif.',
    notAllowed: 'Vous n’avez pas le droit de faire cela.',
    locked: 'Le rôle de propriétaire ne peut pas être modifié.',
    roleInUse: 'Quelqu’un a encore ce rôle.',
    roleTaken: 'Un rôle de ce nom existe déjà.',
    failed: 'Cela n’a pas marché. Réessayez.',
  },
  saved: 'Enregistré.',
};
