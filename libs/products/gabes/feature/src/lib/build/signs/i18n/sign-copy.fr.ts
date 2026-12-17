import type { CheckValues, SignCopy } from './sign-copy.en';

/** Les mots du concepteur de panneaux, en français. */
export const SIGN_FR: SignCopy = {
  list: {
    title: 'Panneaux',
    lead: 'Concevez les panneaux du parc : comment utiliser chaque jeu, la signalisation de sécurité, le panneau des règles, les directions. Partez d’un modèle, changez tout, imprimez à la taille réelle.',
    mine: 'Vos panneaux',
    none: 'Aucun panneau pour l’instant. Partez d’un modèle ci-dessous.',
    start: 'Créer un panneau',
    search: 'Chercher un modèle',
    noMatch: 'Aucun modèle ne correspond. Effacez la recherche.',
    groups: {
      type: 'Par type de panneau',
      activity: 'Pour chaque activité',
      element: 'Pour chaque atelier du parcours',
    },
    yourActivities: 'Vos activités',
    yourElements: 'Vos ateliers',
    open: 'Ouvrir',
    duplicate: 'Copier',
    delete: 'Supprimer',
    deleteQ: (name: string) =>
      `Supprimer « ${name} » ? Impossible de le récupérer.`,
    deleted: (name: string) => `« ${name} » supprimé.`,
    edited: (day: string) => `Modifié le ${day}`,
    copyOf: (name: string) => `${name} (copie)`,
    keptHere:
      'Les panneaux restent sur ce téléphone. Exportez un fichier de conception pour en passer un à un autre téléphone.',
    cancel: 'Garder',
    importFile: 'Ouvrir un fichier de conception',
    importFailed: 'Ce fichier n’est pas un panneau.',
    blank: 'Panneau vierge',
  },
  types: {
    'how-to': {
      name: 'Mode d’emploi',
      hint: 'Les étapes numérotées d’un jeu ou d’une attraction.',
    },
    rules: {
      name: 'Panneau des règles',
      hint: 'Les règles à l’entrée ou d’un parcours (EN 15567-2).',
    },
    hazard: {
      name: 'Danger · Avertissement · Attention',
      hint: 'Un bandeau à mot-signal au-dessus d’un pictogramme.',
    },
    prohibition: {
      name: 'Interdiction',
      hint: 'Cercle et barre rouges : ce qui est interdit.',
    },
    mandatory: {
      name: 'Obligation',
      hint: 'Disque bleu : ce qu’il faut faire ou porter.',
    },
    warning: {
      name: 'Avertissement',
      hint: 'Triangle jaune : un danger à surveiller.',
    },
    emergency: {
      name: 'Secours et premiers soins',
      hint: 'Carré vert : premiers secours, sorties, point de rassemblement.',
    },
    fire: {
      name: 'Matériel incendie',
      hint: 'Carré rouge : extincteurs, alarmes.',
    },
    wayfinding: {
      name: 'Directions',
      hint: 'Des flèches vers les jeux, les sorties, les services.',
    },
    notice: { name: 'Information', hint: 'Horaires, météo, avis.' },
  },
  editor: {
    back: 'Tous les panneaux',
    notFound:
      'Ce panneau n’est pas sur ce téléphone. Il a peut-être été supprimé, ou créé sur un autre téléphone.',
    name: 'Nom du panneau',
    saved: 'Enregistré sur ce téléphone',
    unsaved: 'Pas encore enregistré : changez quelque chose pour le garder',
    preview: 'Le panneau',
    previewHint: 'Touchez une partie du panneau pour la changer.',
    zoomFit: 'Ajuster',
    realSize: (scale: string) => `Affiché à ${scale} de la taille réelle`,
    tools: 'Modifier le panneau',
    panels: {
      text: 'Texte',
      symbols: 'Pictogrammes',
      layout: 'Mise en page',
      size: 'Taille',
      colours: 'Couleurs',
      logo: 'Logo et photo',
      langs: 'Langues',
      checks: 'Normes',
      export: 'Imprimer, exporter',
    },
    pick: {
      signal: 'Modifier le mot-signal',
      title: 'Modifier le titre',
      body: 'Modifier le texte',
      steps: 'Modifier les étapes',
      footer: 'Modifier le pied',
      symbols: 'Changer les pictogrammes',
      logo: 'Changer le logo',
      photo: 'Changer la photo',
    },
    type: 'Type de panneau',
    undo: 'Annuler',
    redo: 'Rétablir',
  },
  text: {
    editing: 'Rédiger en',
    title: 'Titre',
    body: 'Texte',
    steps: 'Étapes',
    step: (n: number) => `Étape ${n}`,
    addStep: 'Ajouter une étape',
    removeStep: 'Retirer cette étape',
    moveUp: 'Monter',
    moveDown: 'Descendre',
    numbered: 'Numéroter les étapes',
    footer: 'Pied (exploitant, téléphone)',
    topic: 'Couvre',
    noTopic: 'Rien de particulier',
    missing: 'Pas encore écrit dans cette langue',
    signalWord: 'Mot-signal',
    noSignal: 'Aucun',
  },
  topics: {
    activity: 'Ce qu’est l’activité',
    limits: 'Limites : âge, taille, poids, santé',
    'safety-instructions': 'Suivre les consignes',
    equipment: 'Utiliser l’équipement (EPI)',
    trial: 'Le parcours d’essai d’abord',
    'stay-clipped': 'Toujours longé',
    supervision: 'Surveillance des enfants',
    markings: 'Le balisage des parcours et ateliers',
    instructors: 'Reconnaître les opérateurs',
    emergency: 'Que faire en cas d’urgence',
  },
  signal: {
    danger: 'DANGER',
    warning: 'AVERTISSEMENT',
    caution: 'ATTENTION',
    notice: 'AVIS',
  },
  signalHints: {
    danger:
      'Entraînera la mort ou une blessure grave si on l’ignore. À garder pour les pires dangers.',
    warning: 'Peut entraîner la mort ou une blessure grave.',
    caution: 'Peut entraîner une blessure légère ou modérée.',
    notice: 'Sans rapport avec une blessure : matériel ou pratique.',
  },
  frames: {
    prohibition: 'Interdiction',
    mandatory: 'Obligation',
    warning: 'Avertissement',
    safe: 'Sécurité, secours',
    fire: 'Matériel incendie',
    info: 'Information',
  },
  symbols: {
    title: 'Pictogrammes du panneau',
    hint: 'Dessinés pour l’application dans le style ISO 7010. Jusqu’à 6.',
    add: 'Ajouter un pictogramme',
    remove: 'Retirer',
    none: 'Aucun pictogramme sur ce panneau.',
    iso: (code: string) => `Même sens que l’ISO 7010 ${code}`,
    size: 'Taille des pictogrammes',
    full: 'Il y en a 6 : retirez-en un pour en ajouter un autre.',
    names: {
      'p-general': 'Interdit',
      'p-smoking': 'Interdiction de fumer',
      'p-flame': 'Flamme nue interdite',
      'p-entry': 'Accès interdit',
      'p-running': 'Ne pas courir',
      'p-climbing': 'Ne pas grimper',
      'p-jumping': 'Ne pas sauter',
      'p-food': 'Ni boire ni manger',
      'p-alcohol': 'Alcool interdit',
      'p-phone': 'Téléphones interdits',
      'p-dog': 'Chiens interdits',
      'p-touch': 'Ne pas toucher',
      'p-unclip': 'Ne jamais ouvrir les deux',
      'm-general': 'Obligation',
      'm-instructions': 'Lire les consignes',
      'm-helmet': 'Casque obligatoire',
      'm-harness': 'Baudrier obligatoire',
      'm-gloves': 'Gants obligatoires',
      'm-shoes': 'Chaussures fermées',
      'm-clipped': 'Rester longé',
      'm-accompany': 'Enfants accompagnés',
      'w-general': 'Danger',
      'w-drop': 'Chute de hauteur',
      'w-slippery': 'Sol glissant',
      'w-trip': 'Risque de trébucher',
      'w-falling-objects': 'Chute d’objets',
      'w-projectiles': 'Tir de flèches',
      'w-head': 'Attention à la tête',
      'w-zipline': 'Tyrolienne en cours',
      'w-electricity': 'Électricité',
      'e-first-aid': 'Premiers secours',
      'e-exit': 'Sortie de secours',
      'e-assembly': 'Point de rassemblement',
      'e-phone': 'Téléphone d’urgence',
      'e-aed': 'Défibrillateur (DAE)',
      'f-extinguisher': 'Extincteur',
      'f-alarm': 'Déclencheur d’alarme',
      'f-phone': 'Téléphone incendie',
      'i-info': 'Information',
      'i-zipline': 'Tyrolienne',
      'i-climbing': 'Mur d’escalade',
      'i-archery': 'Tir à l’arc',
      'i-golf': 'Mini-golf',
      'i-cinema': 'Cinéma',
      'i-ropes': 'Parcours dans les arbres',
      'i-harness': 'Baudrier',
      'i-carabiner': 'Mousqueton',
      'i-height': 'Taille minimale',
      'i-weight': 'Poids maximal',
      'i-clock': 'Horaires',
      'i-wind': 'Vent',
      'i-storm': 'Orage',
      'i-one-person': 'Une personne',
      'i-group': 'Quelques personnes',
      'i-accompany': 'Avec un adulte',
      'i-toilet': 'Toilettes',
      'i-parking': 'Parking',
      'i-ticket': 'Billets',
    },
    arrows: {
      right: 'à droite',
      'down-right': 'en bas à droite',
      down: 'en bas',
      'down-left': 'en bas à gauche',
      left: 'à gauche',
      'up-left': 'en haut à gauche',
      up: 'en haut',
      'up-right': 'en haut à droite',
    },
    arrow: (frame: string, dir: string) => `Flèche ${dir} (${frame})`,
  },
  layout: {
    langs: 'Langues',
    stacked: 'L’une sous l’autre',
    columns: 'Côte à côte',
    align: 'Texte',
    start: 'Depuis le bord',
    center: 'Centré',
    symbolPlace: 'Pictogrammes',
    top: 'Au-dessus',
    left: 'À gauche',
    right: 'À droite',
  },
  size: {
    preset: 'Taille',
    paper: 'Papier',
    panels: 'Panneaux',
    custom: 'Sur mesure',
    width: 'Largeur (mm)',
    height: 'Hauteur (mm)',
    portrait: 'Portrait',
    landscape: 'Paysage',
    turn: 'Tourner',
    distance: 'Lu depuis (m)',
    distanceHint:
      'L’endroit le plus éloigné d’où on le lit. Les contrôles dimensionnent le texte et les pictogrammes pour cette distance.',
    lighting: 'Vu en',
    normal: 'Bonne lumière',
    dim: 'Faible lumière ou éblouissement',
    names: {
      a5: 'A5 · 148 × 210',
      a4: 'A4 · 210 × 297',
      a3: 'A3 · 297 × 420',
      a2: 'A2 · 420 × 594',
      a1: 'A1 · 594 × 841',
      p300x200: '300 × 200',
      p400x300: '400 × 300',
      p600x400: '600 × 400',
      p900x600: '900 × 600',
    },
  },
  colours: {
    title: 'Couleurs',
    hint: 'Seulement celles que son type de panneau permet. Les couleurs de sécurité gardent leur sens : rouge interdit, jaune danger, bleu obligation, vert sécurité.',
    custom: 'Votre couleur',
    customHint:
      'La couleur du lieu, pour les panneaux d’information et les directions. Éloignez-la des couleurs de sécurité.',
    themes: {
      plain: 'Blanc, texte noir',
      safety: 'Fond couleur de sécurité',
      blue: 'Bandeau bleu',
      neutral: 'Bandeau noir',
      green: 'Vert (sécurité)',
      red: 'Rouge (incendie)',
      custom: 'Votre couleur',
    },
    print: (ral: string) => `À imprimer en ${ral}`,
    screenNote:
      'Les écrans rendent les couleurs différemment : demandez à l’imprimeur la teinte RAL.',
  },
  logo: {
    title: 'Logo',
    hint: 'Le logo du lieu, depuis ce téléphone. Il reste sur ce téléphone et dans les fichiers exportés, jamais sur le serveur.',
    choose: 'Choisir un logo',
    replace: 'Changer',
    remove: 'Retirer',
    corner: 'Où',
    corners: {
      'top-start': 'En haut, au début',
      'top-end': 'En haut, à la fin',
      'bottom-start': 'En bas, au début',
      'bottom-end': 'En bas, à la fin',
    },
    photo: 'Photo',
    photoHint:
      'Une photo du jeu, près des pictogrammes. Pas sur un panneau de sécurité.',
    choosePhoto: 'Choisir une photo',
    failed:
      'Cette image n’a pas pu être lue. Essayez un PNG, un JPEG ou un SVG.',
    alt: 'Logo',
  },
  langs: {
    title: 'Langues du panneau',
    hint: 'Dans cet ordre. Gardez-en au moins une.',
    shown: 'Affichées',
    add: 'Ajouter',
    remove: 'Retirer',
    names: { ar: 'العربية', fr: 'Français', en: 'English' },
    moved: (name: string, n: number) =>
      `${name} est maintenant en position ${n}.`,
  },
  checks: {
    title: 'Contrôle des normes',
    disclaimer:
      'Des repères tirés des parties publiques des normes, pas une certification. Le texte complet de la norme, le fabricant du parcours et l’inspecteur ont le dernier mot.',
    allGood: 'Rien à corriger.',
    count: (fails: number, warns: number) =>
      [fails ? `${fails} à corriger` : '', warns ? `${warns} à vérifier` : '']
        .filter(Boolean)
        .join(', ') || 'Rien à corriger',
    levels: {
      pass: 'Bon',
      warn: 'À vérifier',
      fail: 'À corriger',
      info: 'Note',
    },
    normsTitle: 'Les normes de ce type de panneau',
    show: 'Montrer où',
    messages: {
      fits: {
        pass: 'Tout tient sur le panneau.',
        problem: () =>
          'Trop de texte pour cette taille : raccourcissez-le ou prenez plus grand.',
      },
      langs: {
        pass: 'Chaque langue affichée a son texte.',
        problem: (v: CheckValues) => `Pas encore écrit en : ${v['langs']}.`,
      },
      'needs-symbol': {
        pass: 'Il a son pictogramme de sécurité.',
        problem: () =>
          'Un panneau de sécurité a besoin de son pictogramme : le texte ne fait que le compléter.',
      },
      'symbol-frame': {
        pass: 'Les pictogrammes sont du bon type pour ce panneau.',
        problem: () =>
          'Un pictogramme appartient à un autre type de panneau : un panneau, un sens (forme et couleur).',
      },
      'symbol-size': {
        pass: 'Les pictogrammes se voient de cette distance.',
        problem: (v: CheckValues) =>
          `Les pictogrammes font ${v['have']} mm ; à ${v['metres']} m il faut au moins ${v['need']} mm (distance ÷ ${v['z']}). Agrandissez le panneau ou les pictogrammes.`,
      },
      'message-size': {
        pass: 'Le message principal se lit de cette distance.',
        problem: (v: CheckValues) =>
          `Ses majuscules font ${v['have']} mm ; à ${v['metres']} m il faut au moins ${v['need']} mm.`,
      },
      'text-size': {
        pass: 'Le texte se lit de cette distance.',
        problem: (v: CheckValues) =>
          `Les majuscules font ${v['have']} mm ; à ${v['metres']} m visez ${v['need']} mm. Moins de texte ou un panneau plus grand.`,
      },
      'signal-word': {
        pass: 'Il a un mot-signal dans chaque langue.',
        problem: () =>
          'Choisissez un mot-signal : danger, avertissement ou attention.',
      },
      'signal-size': {
        pass: 'Le mot-signal ressort du message.',
        problem: (v: CheckValues) =>
          `Le mot-signal (${v['have']} mm) devrait être une fois et demie plus haut que les majuscules du message (${v['need']} mm).`,
      },
      'signal-symbol': {
        pass: 'Un pictogramme de sécurité accompagne le mot-signal.',
        problem: () => 'Ajoutez le pictogramme du danger à côté du mot-signal.',
      },
      contrast: {
        pass: (v: CheckValues) => `Contraste du texte ${v['ratio']}:1.`,
        problem: (v: CheckValues) =>
          `Le contraste du texte est de ${v['ratio']}:1 ; il faut ${v['need']}:1.`,
      },
      'band-contrast': {
        pass: (v: CheckValues) => `Contraste du bandeau ${v['ratio']}:1.`,
        problem: (v: CheckValues) =>
          `Le bandeau du titre fait ${v['ratio']}:1 avec son texte ; il faut ${v['need']}:1. Prenez une couleur plus foncée ou plus claire.`,
      },
      'colour-meaning': {
        pass: 'Votre couleur est loin des couleurs de sécurité.',
        problem: (v: CheckValues) =>
          `Votre couleur ressemble au ${v['colour']} de sécurité, qui a déjà un sens. Prenez-en une autre pour un panneau qui n’est pas de sécurité.`,
      },
      arrow: {
        pass: 'La flèche montre la direction, du bon côté du pictogramme.',
        problem: () =>
          'Placez la flèche du côté où elle pointe (une flèche vers la droite après le pictogramme), ou ajoutez-en une.',
      },
      'rules-topics': {
        pass: 'Il couvre tout ce que l’EN 15567-2 demande de dire aux participants.',
        problem: (v: CheckValues) => `Pas encore couvert : ${v['topics']}.`,
      },
      'element-marking': {
        pass: 'L’EN 15567-1 demande d’identifier chaque atelier et de marquer la difficulté du parcours : gardez le code de l’atelier sur son panneau.',
        problem: () => '',
      },
      photo: {
        pass: '',
        problem: () =>
          'Pas de photo sur un panneau de sécurité : le pictogramme doit se suffire.',
      },
      numbers: {
        pass: 'Vérifiez chaque numéro auprès des autorités locales avant d’imprimer.',
        problem: () => '',
      },
    },
  },
  norms: {
    'iso-7010': {
      name: 'ISO 7010',
      about:
        'Les signaux de sécurité enregistrés : le sens de chaque pictogramme. Un panneau porte un seul sens ; le texte ne fait que le compléter.',
    },
    'iso-3864-1': {
      name: 'ISO 3864-1',
      about:
        'Formes et couleurs de sécurité : cercle et barre rouges pour interdire (couronne 10 %, barre 8 % du diamètre, à 45°), disque bleu pour obliger, triangle jaune pour avertir, carré vert pour la sécurité, carré rouge pour l’incendie. Texte complémentaire : blanc à texte noir, ou à la couleur du signal.',
    },
    'iso-3864-2': {
      name: 'ISO 3864-2',
      about:
        'Les bandeaux à mot-signal : DANGER sur rouge, AVERTISSEMENT sur orange, ATTENTION sur jaune.',
    },
    'iso-3864-4': {
      name: 'ISO 3864-4',
      about:
        'Les couleurs de sécurité par la mesure. Les imprimeurs suivent une teinte RAL : rouge 3001, jaune 1003, vert 6032, bleu 5005.',
    },
    'ansi-z535-2': {
      name: 'ANSI Z535.2',
      about:
        'Hauteur des lettres selon la distance (environ 1/300 de celle-ci en bonnes conditions, 1/145 en mauvaises) et un mot-signal une fois et demie plus haut que le message.',
    },
    'en-15567-1': {
      name: 'EN 15567-1',
      about:
        'Parcours acrobatiques, construction : chaque atelier identifié et marqué, la difficulté du parcours affichée, les consignes d’utilisation (annexe B). Le texte complet n’est pas public : vérifiez-le.',
    },
    'en-15567-2': {
      name: 'EN 15567-2',
      about:
        'Parcours acrobatiques, exploitation : on dit aux participants ce qu’est l’activité, ses limites, les consignes, l’usage de l’équipement, de rester longés, la surveillance et le balisage, et que faire en cas d’urgence, avec d’abord un parcours d’essai.',
    },
    'en-1176-7': {
      name: 'EN 1176-7',
      about:
        'Aires de jeux : un panneau avec le numéro d’urgence, qui appeler pour une réparation, le nom de l’aire et son adresse.',
    },
    'en-1838': {
      name: 'EN 1838',
      about:
        'Signaux d’évacuation : vus jusqu’à 100 fois leur hauteur quand ils sont éclairés de l’extérieur.',
    },
    'hse-signs': {
      name: 'Guide HSE (Royaume-Uni)',
      about:
        'Lettres des panneaux d’avertissement : 5 mm à 0,9 m, 9 mm à 1,8 m, 18 mm à 3,6 m, 30 mm à 6 m, puis distance ÷ 200.',
    },
    'wcag-2': {
      name: 'Contraste WCAG 2',
      about:
        'Texte d’au moins 4,5:1 sur son fond, 3:1 s’il est grand (18 pt et plus).',
    },
  },
  export: {
    title: 'Imprimer et exporter',
    lead: 'Des fichiers à la taille réelle du panneau, pour un imprimeur ou une imprimante.',
    pdf: 'PDF à imprimer',
    pdfHint: (dpi: number) => `Une page à la taille du panneau, ${dpi} ppp.`,
    png: 'Image PNG',
    pngHint: (dpi: number, w: number, h: number) =>
      `${w} × ${h} pixels, ${dpi} ppp.`,
    svg: 'SVG (vectoriel)',
    svgHint:
      'Net à toute taille : ce que préfèrent les fabricants de panneaux.',
    design: 'Fichier de conception',
    designHint: 'Pour ouvrir ce panneau sur un autre téléphone.',
    working: 'Préparation du fichier…',
    failed:
      'Le fichier n’a pas pu être créé. Réessayez, ou une taille plus petite.',
    fontNote:
      'Le texte utilise les polices de cet appareil. Ouvrez le SVG sur un ordinateur avec Noto Sans (et Noto Sans Arabic) pour garder le même rendu.',
    failsFirst:
      'Le contrôle des normes trouve encore quelque chose à corriger.',
  },
  templates: {
    'rules-board': {
      title: 'Règlement du parcours',
      body: 'Pour votre sécurité, respectez ces règles et les consignes des opérateurs à tout moment.',
      steps: [
        'Ceci est un parcours en hauteur : vous passez d’atelier en atelier, assuré par votre baudrier et vos longes.',
        'L’âge, la taille et le poids minimaux sont affichés à l’entrée. Interdit sous l’effet de l’alcool ou de drogues, ou en cas de malaise.',
        'Écoutez le briefing et suivez toutes les consignes du personnel.',
        'Portez le baudrier et le casque réglés par un opérateur. Chaussures fermées, cheveux attachés, rien dans les poches.',
        'Chacun fait le parcours d’essai avec un opérateur avant de monter.',
        'Restez toujours longé à la ligne de vie. N’ouvrez jamais les deux mousquetons.',
        'Les enfants sous l’âge indiqué sont surveillés depuis le sol par un adulte.',
        'Suivez les couleurs et le balisage : une personne par atelier, trois au plus par plateforme.',
        'Les opérateurs sont le personnel en tenue du parc. Appelez-les si vous êtes bloqué ou hésitant.',
        'En cas d’urgence : restez longé, restez calme, appelez un opérateur. Ne descendez pas seul.',
      ],
      footer:
        'Exploitant : Gabes Adventure · Urgence : demandez à un opérateur',
    },
    'how-to': {
      title: 'Comment ça marche',
      body: '',
      steps: ['Première étape.', 'Deuxième étape.', 'Troisième étape.'],
    },
    'hazard-danger': {
      title: 'Chute de hauteur',
      body: 'Restez longé à tout moment.',
      steps: [
        'N’ouvrez jamais les deux mousquetons.',
        'Seulement avec l’accord d’un opérateur.',
      ],
    },
    'hazard-warning': {
      title: 'Arrivée de tyrolienne',
      body: 'Les participants arrivent vite. Éloignez-vous de la ligne.',
      steps: ['Attendez derrière la barrière.'],
    },
    'hazard-caution': {
      title: 'Glissant par temps humide',
      body: 'Prudence sur les plateformes après la pluie.',
      steps: [],
    },
    'no-smoking': { title: 'Interdiction de fumer', body: '', steps: [] },
    'never-unclip': {
      title: 'N’ouvrez jamais les deux mousquetons',
      body: 'Un mousqueton reste toujours sur la ligne de vie.',
      steps: [],
    },
    'staff-only': {
      title: 'Réservé au personnel',
      body: 'Accès interdit au-delà sans opérateur.',
      steps: [],
    },
    'no-food-on-course': {
      title: 'Ni nourriture, ni boisson, ni téléphone sur le parcours',
      body: 'Laissez-les à l’entrée : un objet qui tombe blesse ceux d’en dessous.',
      steps: [],
    },
    'wear-equipment': {
      title: 'Baudrier, casque et chaussures fermées',
      body: 'Obligatoires sur tous les parcours.',
      steps: [],
    },
    'stay-clipped': {
      title: 'Restez longé',
      body: 'De la première à la dernière plateforme.',
      steps: [],
    },
    'children-accompanied': {
      title: 'Les enfants doivent être accompagnés',
      body: '',
      steps: [],
    },
    'fall-hazard': { title: 'Chute', body: 'Danger de chute.', steps: [] },
    'archery-range': {
      title: 'Pas de tir à l’arc',
      body: 'Ne traversez pas pendant le tir.',
      steps: [],
    },
    'first-aid': { title: 'Premiers secours', body: '', steps: [] },
    'assembly-point': { title: 'Point de rassemblement', body: '', steps: [] },
    'emergency-phone': {
      title: 'Urgence',
      body: 'SAMU 190 · Protection civile 198 · Police 197',
      steps: [
        'Dites où vous êtes : Gabes Adventure.',
        'Puis prévenez le personnel.',
      ],
    },
    extinguisher: { title: 'Extincteur', body: '', steps: [] },
    'emergency-exit': { title: 'Sortie de secours', body: '', steps: [] },
    direction: { title: 'Tyrolienne', body: '', steps: [] },
    'playground-board': {
      title: 'Aire de jeux',
      body: 'Aire de jeux de Gabes Adventure.',
      steps: [
        'Urgence : 190',
        'Quelque chose de cassé ? Prévenez le personnel à l’entrée.',
        'Adresse : Gabès',
        'Les enfants sont sous la surveillance d’un adulte.',
      ],
    },
    'opening-hours': {
      title: 'Horaires',
      body: '',
      steps: [
        'En semaine : 10 h – 18 h',
        'Le week-end : 9 h – 19 h',
        'Dernière entrée une heure avant la fermeture.',
      ],
    },
    'weather-closure': {
      title: 'Météo',
      body: 'Pour votre sécurité, les parcours ferment par vent fort et orage.',
      steps: [
        'Vent fort : la tyrolienne et les parcours ferment.',
        'Tonnerre : tout le monde descend aussitôt.',
      ],
    },
    'activity-zipline': {
      title: 'Comment descendre la {name}',
      body: '',
      steps: [
        'Mettez baudrier et casque ; un opérateur les vérifie.',
        'Montez à la tour avec un opérateur.',
        'L’opérateur vous accroche à la ligne. Ne touchez pas la poulie.',
        'Asseyez-vous dans le baudrier, mains sur les sangles, jambes en avant.',
        'À l’arrivée, attendez que le personnel vous décroche.',
      ],
    },
    'activity-climbing': {
      title: 'Comment grimper au {name}',
      body: '',
      steps: [
        'Mettez baudrier et casque ; un opérateur les vérifie.',
        'L’opérateur vous encorde ou vous accroche à l’assureur automatique.',
        'Grimpez avec les jambes, bras tendus.',
        'Pour descendre, lâchez et asseyez-vous dans le baudrier.',
        'Ne grimpez jamais au-dessus d’un autre grimpeur.',
      ],
    },
    'activity-archery': {
      title: 'Comment tirer au {name}',
      body: '',
      steps: [
        'Restez derrière la ligne de tir jusqu’à ce que l’opérateur dise « tirez ».',
        'Ne pointez l’arc que vers les cibles.',
        'N’encochez la flèche que sur la ligne.',
        'Ramassez les flèches seulement au signal, tous ensemble.',
        'Ne courez jamais avec des flèches à la main.',
      ],
    },
    'activity-mini-golf': {
      title: 'Comment jouer au {name}',
      body: '',
      steps: [
        'Prenez un club et une balle à l’accueil.',
        'Jouez les trous dans l’ordre.',
        'Vérifiez que personne n’est derrière vous avant de frapper.',
        'Comptez vos coups ; 6 au plus par trou.',
        'Rapportez le club et la balle à la fin.',
      ],
    },
    'activity-cinema': {
      title: '{name}',
      body: 'Bienvenue à la soirée cinéma.',
      steps: [
        'Laissez les allées et les sorties libres.',
        'Mettez les téléphones en silencieux.',
        'Les enfants restent avec leurs parents.',
        'En cas d’urgence, suivez le personnel vers les sorties.',
        'Merci d’emporter vos déchets.',
      ],
    },
    'element-tower': {
      title: '{code} Tour',
      body: 'Restez longé pendant la montée.',
      steps: [
        'Montez un par un.',
        'Trois personnes au plus sur la plateforme.',
        'Déplacez vos mousquetons un par un.',
      ],
    },
    'element-platform': {
      title: '{code} Plateforme',
      body: 'Attendez ici l’atelier suivant.',
      steps: [
        'Trois personnes au plus sur la plateforme.',
        'Restez longé à la ligne.',
        'Attendez que l’atelier suivant soit libre.',
      ],
    },
    'element-cable-span': {
      title: '{code} Câble',
      body: 'Une personne à la fois.',
      steps: [
        'Tenez la main courante.',
        'Petits pas, regard devant.',
        'Attendez que la plateforme suivante soit libre.',
      ],
    },
    'element-zipline': {
      title: '{code} Tyrolienne',
      body: 'Un participant à la fois.',
      steps: [
        'Accrochez la poulie, puis vos mousquetons.',
        'Asseyez-vous, jambes en avant.',
        'Attendez que la ligne soit libre pour partir.',
      ],
    },
    'element-bridge': {
      title: '{code} Pont de singe',
      body: 'Une personne à la fois.',
      steps: [
        'Tenez les cordes latérales.',
        'Marchez au milieu, sans sauter.',
        'Attendez que la plateforme suivante soit libre.',
      ],
    },
    'element-net': {
      title: '{code} Filet',
      body: 'Une personne à la fois.',
      steps: [
        'Mains et pieds sur les cordes, pas dans les trous.',
        'Avancez doucement.',
        'Restez longé.',
      ],
    },
    'element-plank-steps': {
      title: '{code} Marches suspendues',
      body: 'Une personne à la fois.',
      steps: [
        'Tenez la main courante.',
        'Posez le pied au milieu de chaque planche.',
        'Attendez que les marches ne bougent plus.',
      ],
    },
    'element-hanging-beams': {
      title: '{code} Poutres suspendues',
      body: 'Une personne à la fois.',
      steps: [
        'Enlacez chaque poutre, puis attrapez la suivante.',
        'Les pieds sur le câble du bas.',
        'Restez longé.',
      ],
    },
    'element-hanging-logs': {
      title: '{code} Rondins suspendus',
      body: 'Une personne à la fois.',
      steps: [
        'Tenez la main courante.',
        'Posez le pied au milieu de chaque rondin.',
        'Attendez que les rondins se calment.',
      ],
    },
    'element-barrel': {
      title: '{code} Tonneau',
      body: 'Une personne à la fois.',
      steps: [
        'Traversez à quatre pattes.',
        'Gardez vos mousquetons devant vous.',
        'Ne balancez pas le tonneau.',
      ],
    },
    'element-ladder': {
      title: '{code} Échelle',
      body: 'Une personne à la fois.',
      steps: [
        'Longez-vous avant de monter.',
        'Trois points d’appui en permanence.',
        'Attendez que la plateforme soit libre.',
      ],
    },
    'element-paintball-field': {
      title: '{code} Terrain de paintball',
      body: 'Masque sur le visage de l’entrée à la sortie.',
      steps: [
        'Gardez le masque dans le filet, même quand la partie s’arrête.',
        'Bouchon de canon et sécurité hors du terrain.',
        'Pas de tir à moins de 5 m : dites « rends-toi ».',
        'Touché ? Main levée, criez « touché » et sortez par le côté.',
      ],
    },
    'element-climbing-wall': {
      title: '{code} Mur d’escalade',
      body: 'Un grimpeur par ligne de corde.',
      steps: [
        'Mousquetonnez l’enrouleur au pontet de votre baudrier et vérifiez avant de grimper.',
        'Personne n’attend ni ne passe sous un grimpeur.',
        'En haut, lâchez et asseyez-vous : la corde vous redescend.',
      ],
    },
    'element-stairs': {
      title: '{code} Escalier',
      body: 'Tenez la rampe.',
      steps: [
        'Un seul sens à la fois.',
        'Ne courez pas.',
        'Baudrier mis, longes pendantes.',
      ],
    },
    'element-pole': {
      title: '{code} Ne pas grimper',
      body: 'Structure seulement.',
      steps: [],
    },
    'element-ground-anchor': {
      title: '{code} Ancrage : ne pas toucher',
      body: 'Ne pas y grimper, s’y asseoir ni y attacher quoi que ce soit.',
      steps: [],
    },
    'element-other': {
      title: '{code} {name}',
      body: 'Une personne à la fois.',
      steps: [
        'Restez longé.',
        'Suivez le balisage de couleur.',
        'Demandez à un opérateur en cas de doute.',
      ],
    },
  },
};
