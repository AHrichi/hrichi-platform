import type { SceneCopy } from './scene-copy.en';

export const SCENE_FR: SceneCopy = {
  view: {
    label: 'Vue 3D',
    help: 'Touchez une pièce pour la choisir, puis glissez-la pour la déplacer. Glisser ailleurs tourne la vue : regarder autour ne déplace jamais rien. Pincez ou faites défiler pour zoomer, deux doigts ou le bouton droit pour faire glisser.',
    loading: 'Ouverture de la vue 3D…',
    off: 'Cet appareil ne peut pas afficher la 3D (WebGL 2 est coupé ou absent). Tout reste possible depuis les listes de cette page.',
    failed:
      'La vue 3D ne s’est pas ouverte sur cet appareil. Tout reste possible depuis les listes de cette page.',
    orbit: '3D',
    top: 'Vue de dessus',
    low: 'À hauteur d’yeux',
    fit: 'Tout voir',
    zoomIn: 'Zoomer',
    zoomOut: 'Dézoomer',
    turnLeft: 'Tourner la vue à gauche',
    turnRight: 'Tourner la vue à droite',
    views: 'Vue',
    keys: 'Touches sur la vue 3D : les flèches la tournent (avec une pièce choisie, elles la déplacent), + et − zooment, R tourne la pièce, Suppr l’enlève, Ctrl+Z annule et Ctrl+Y rétablit. L’historique reste sur ce téléphone une semaine, même après un rechargement.',
    tray: 'Glissez sur la vue 3D, ou touchez pour l’ajouter au milieu de la vue.',
    dragging: (name: string) => `Déposez ${name} au sol`,
    history: 'Annuler et rétablir',
    undo: 'Annuler',
    redo: 'Rétablir',
    undoWhat: (what: string) => `Annuler : ${what}`,
    redoWhat: (what: string) => `Rétablir : ${what}`,
    undone: (what: string) => (what ? `Annulé : ${what}` : 'Annulé.'),
    changedSince: (what: string) =>
      `Ce que « ${what} » touchait a changé depuis, sur un autre téléphone ou une autre page : rien n’a été touché.`,
    redone: (what: string) => (what ? `Rétabli : ${what}` : 'Rétabli.'),
  },
  park: {
    title: 'Le parc en 3D',
    lead: 'Tout ce qui est sur le plan du site, en volume : palmiers, tours, lignes, bâtiments, clôtures, murs d’escalade, terrains de paintball et maisons. Glissez de nouveaux éléments au sol et déplacez ce qui tient seul.',
    note: 'Une image pour préparer, pas un relevé. Elle est dessinée d’après ce qui a été noté : hauteur, tour de tronc, inclinaison et couronne de chaque palmier, hauteur de fixation de chaque ligne, taille et orientation des tours, bâtiments et portails. Ce qui n’est pas encore mesuré prend des valeurs simples (palmiers 9 m, plateformes de tour 4 m). En transparence : seulement prévu.',
    groups: {
      palm: 'Palmiers',
      games: 'Jeux',
      site: 'Site',
      fields: 'Paintball',
      houses: 'Maisons',
    },
    newPalm: 'Palmier',
    added: (code: string) => `${code} ajouté.`,
    shifted: 'Posé à côté de ce qui y était.',
    moved: (code: string) => `${code} déplacé.`,
    connectHint: (code: string) =>
      `Touchez maintenant le palmier ou la tour où ${code} arrive.`,
    connected: (a: string, b: string) => `${a} va maintenant jusqu’à ${b}.`,
    notEnd: 'Touchez un palmier, une tour ou une plateforme.',
    stopConnecting: 'Terminé',
    connect: 'La prolonger jusqu’à un palmier ou une tour',
    open: {
      palm: 'Fiche du palmier',
      wall: 'Dessiner ce mur',
      field: 'Dessiner ce terrain',
      house: 'Dessiner cette maison',
      element: 'Dossier de l’élément',
    },
    remove: 'Supprimer',
    removed: (code: string) => `${code} supprimé.`,
    handedOver: 'Remis à l’exploitation : il ne se supprime pas ici.',
    turned: (code: string) => `${code} tourné.`,
    resized: (code: string) => `${code} redimensionné.`,
    facing: (deg: string) => `Orientation : ${deg}°`,
    size: 'Taille',
    depth: 'Profondeur',
    fixed: 'Il suit ce à quoi il est accroché : déplacez plutôt celui-ci.',
    empty:
      'Rien sur le plan pour l’instant. Glissez un palmier, une tour ou un terrain de paintball au sol pour commencer.',
    list: 'Ce qu’il y a dans le parc',
    plan: 'Plan à plat',
    counts: (palms: number, things: number) =>
      `${palms} ${palms === 1 ? 'palmier' : 'palmiers'} · ${things} ${things === 1 ? 'élément' : 'éléments'} sur le plan`,
    readOnly: 'Vous pouvez regarder ; seul le propriétaire modifie le plan.',
    selected: 'Sélection',
    nothing: 'Touchez un élément dans la vue 3D pour voir ce que c’est.',
    palm: 'Palmier',
    deck: (m: string) => `Plateforme à ${m} m`,
    high: (m: string) => `${m} m de haut`,
    length: (m: string) => `${m} m de long`,
    notPlaced: (n: number) =>
      n === 1
        ? '1 palmier n’est pas encore sur le plan : glissez-le depuis la barre.'
        : `${n} palmiers ne sont pas encore sur le plan : glissez-les depuis la barre.`,
    anchorCalc: 'Calculer cet ancrage',
    measured: 'Tel que mesuré',
    palmSaved: (code: string) => `${code} mis à jour.`,
    crown: 'Couronne',
    leans: (deg: string, toward: string) => `penche de ${deg}° vers ${toward}°`,
    planned: 'Seulement prévu : dessiné en transparence.',
    sizeNotes: {
      tower: 'Hauteur : celle de sa plateforme, d’où partent les lignes.',
      platform:
        'La hauteur de sa plateforme vient de sa fixation sur le palmier.',
      stairs:
        'Profondeur : la longueur au sol ; hauteur : la hauteur à monter.',
    },
  },
  pb: {
    title: 'Terrains de paintball',
    lead: 'Aménagez un terrain de paintball en 3D : des murs avec porte, fenêtre ou meurtrière, assemblés en pièces et en couloirs, puis des bunkers, des tours, des drapeaux et le départ de chaque équipe. Glissez les pièces depuis la barre ; les bouts de murs qui se touchent s’assemblent, et les murs assemblés bougent ensemble.',
    note: 'Une esquisse pour construire et préparer les parties, pas un plan d’ingénieur. Les filets, l’ossature des murs et les règles de jeu relèvent du fournisseur de filets, du constructeur et de votre assureur.',
    newField: 'Nouveau terrain',
    start: 'Partir de',
    templates: {
      empty: {
        name: 'Terrain vide',
        lead: '40 × 60 m avec ses filets, rien dessus pour l’instant.',
      },
      village: {
        name: 'Village',
        lead: 'Des pièces, un couloir, des angles et des abris, un départ et un drapeau par équipe.',
      },
      speedball: {
        name: 'Speedball',
        lead: 'Des gonflables, en miroir pour que les deux équipes aient les mêmes.',
      },
    },
    none: 'Pas encore de terrain de paintball.',
    noneLead:
      'Commencez-en un à partir d’un modèle ci-dessus, ou déposez-en un dans le parc 3D.',
    back: 'Tous les terrains de paintball',
    park3d: 'Le voir dans le parc (3D)',
    notFound: 'Ce terrain de paintball n’est pas sur ce téléphone.',
    untitled: 'Terrain de paintball',
    name: 'Nom',
    saved: 'Enregistré',
    readOnly: 'Vous pouvez regarder ; seul le propriétaire modifie le terrain.',
    size: (w: string, l: string) => `${w} × ${l} m`,
    pieces: (n: number) => (n <= 1 ? `${n} pièce` : `${n} pièces`),
    walls: (m: string) => `${m} m de murs`,
    tray: 'Ajouter',
    groups: {
      walls: 'Murs',
      cover: 'Bunkers et abris',
      teams: 'Équipes',
      build: 'Tout prêts',
    },
    kinds: {
      solid: 'Mur plein',
      door: 'Mur avec porte',
      window: 'Mur avec fenêtre',
      'door-window': 'Porte et fenêtre',
      slot: 'Meurtrière',
      half: 'Demi-mur',
      mesh: 'Mur en filet',
      barrels: 'Fûts',
      tyres: 'Pile de pneus',
      pallets: 'Pile de palettes',
      spool: 'Touret de câble',
      can: 'Cylindre (gonflable)',
      dorito: 'Dorito (gonflable)',
      snake: 'Serpent (gonflable)',
      tower: 'Tour de guet',
      flag: 'Drapeau',
      'start-box': 'Zone de départ',
    },
    structures: {
      room: 'Pièce : une porte et deux fenêtres',
      corner: 'Angle',
      corridor: 'Couloir',
      'bunker-line': 'Ligne d’abris',
      fort: 'Fort : deux portes, deux meurtrières',
      'house-room': 'Pièce : une porte et deux fenêtres',
      partition: 'Cloison avec une porte',
    },
    materials: {
      plywood: 'Contreplaqué',
      osb: 'OSB',
      pallet: 'Palettes',
      mesh: 'Filet',
    },
    styles: {
      woodsball: 'Woodsball',
      speedball: 'Speedball',
      scenario: 'Scénario',
    },
    teams: { a: 'Équipe rouge', b: 'Équipe bleue' },
    team: 'Équipe',
    tabs: {
      piece: 'Pièce',
      field: 'Terrain',
      checks: 'Vérifications',
      materials: 'Matériaux',
    },
    selected: 'Sélection',
    nothing:
      'Touchez une pièce dans la vue 3D pour la modifier, ou glissez-en une depuis la barre.',
    length: 'Longueur',
    height: 'Hauteur',
    depth: 'Épaisseur',
    across: 'Largeur',
    width: 'Largeur',
    sill: 'Depuis le sol',
    offset: 'Depuis le milieu',
    material: 'Parement',
    m: 'm',
    deg: '°',
    openings: 'Ouvertures',
    opening: (n: number) => `Ouverture ${n}`,
    addOpening: 'Ajouter une ouverture',
    removeOpening: 'Enlever cette ouverture',
    turn: 'Rotation',
    turnLeft: 'Tourner de 15° à gauche',
    turnRight: 'Tourner de 15° à droite',
    quarter: 'Quart de tour',
    aboutTurn: 'Demi-tour',
    door: {
      label: 'Porte',
      hingeStart: 'Gonds à l’extrémité proche',
      hingeEnd: 'Gonds à l’extrémité éloignée',
      opensFront: 's’ouvre vers l’avant',
      opensBack: 's’ouvre vers l’arrière',
      flipHinge: 'Gonds de l’autre côté',
      flipSwing: 'Ouvrir dans l’autre sens',
    },
    move: 'Déplacer de 10 cm',
    moves: {
      left: 'Vers la gauche',
      right: 'Vers la droite',
      up: 'En s’éloignant',
      down: 'En se rapprochant',
    },
    joinedTo: (n: number) =>
      n === 1
        ? 'Assemblé à 1 autre mur : ils bougent et tournent ensemble.'
        : `Assemblé à ${n} autres murs : ils bougent et tournent ensemble.`,
    alone: 'Tient seul.',
    unlink: 'Désassembler',
    unlinked: 'Désassemblé : il bouge maintenant seul.',
    extend: 'Ajouter un mur à un bout',
    extendKind: 'Mur à ajouter',
    ends: { start: 'Bout proche', end: 'Bout éloigné' },
    turns: {
      straight: 'Tout droit',
      left: 'À gauche',
      right: 'À droite',
    },
    endsTaken: 'Les deux bouts sont assemblés.',
    extended: (name: string) => `${name} ajouté et assemblé.`,
    butted: 'Posé contre le mur qu’il rencontre.',
    joined: 'Assemblé au mur qu’il touche.',
    snapping: 'Lâchez pour l’assembler.',
    duplicate: 'Dupliquer',
    duplicated: 'Copié à côté.',
    remove: 'Enlever',
    removed: (name: string) => `${name} enlevé.`,
    undo: 'Annuler',
    added: (name: string) => `${name} ajouté.`,
    tooMany: (n: number) => `Un terrain contient au plus ${n} pièces.`,
    field: {
      size: 'Aire de jeu',
      width: 'Largeur',
      length: 'Longueur',
      buffer: 'Espace jusqu’aux filets',
      net: 'Hauteur des filets',
      style: 'Type de jeu',
      turn: 'Rotation sur le site',
    },
    checks: {
      outside: {
        title: 'Hors de l’aire de jeu',
        body: (n: number) =>
          `${n === 1 ? '1 pièce dépasse' : `${n} pièces dépassent`} les lignes du terrain. Rentrez-${n === 1 ? 'la' : 'les'}, ou agrandissez le terrain.`,
      },
      overlap: {
        title: 'Les unes sur les autres',
        body: (n: number) =>
          `${n} pièces se chevauchent. Laissez de la place pour circuler autour.`,
      },
      'door-narrow': {
        title: 'Portes étroites',
        body: (m: number) =>
          `Un passage de moins de ${m} m de large est étroit pour un joueur avec plastron et masque.`,
      },
      'door-low': {
        title: 'Portes basses',
        body: (m: number) =>
          `Sous ${m} m, les joueurs doivent se baisser ; c’est bien si c’est voulu.`,
      },
      freestanding: {
        title: 'Murs hauts isolés',
        body: (m: number) =>
          `Un mur de plus de ${m} m qui tient seul doit être contreventé ou ancré, ou assemblé à un autre mur.`,
      },
      'net-low': {
        title: 'Hauteur des filets',
        body: (m: number) =>
          `Beaucoup de terrains ont des filets de ${m} m ou plus autour du jeu. Vérifiez la hauteur et la maille avec le fournisseur de filets et votre assureur.`,
      },
      'buffer-small': {
        title: 'Peu d’espace jusqu’aux filets',
        body: (m: number) =>
          `Moins de ${m} m entre le jeu et les filets laisse peu de place pour circuler, et la peinture porte loin.`,
      },
      'start-boxes': {
        title: 'Zones de départ',
        body: () =>
          'Donnez à chaque équipe une zone de départ à son bout du terrain.',
      },
      'no-door': {
        title: 'Pas d’entrée',
        body: () => 'Aucun mur n’a encore de porte.',
      },
      empty: {
        title: 'Rien sur le terrain pour l’instant',
        body: () => 'Glissez des murs et des bunkers depuis la barre.',
      },
    },
    levels: {
      bad: 'À corriger',
      warn: 'À regarder',
      info: 'Note',
      ok: 'Bien',
    },
    checksNote:
      'À titre indicatif, à regarder avant de construire ou de jouer.',
    netOk: (m: string) => `Filets de ${m} m de haut.`,
    list: {
      boards: 'Panneaux (1220 × 2440 mm), contreplaqué ou OSB',
      pallets: 'Palettes',
      mesh: 'Filet pour les murs en filet',
      posts: 'Montants d’ossature',
      rails: 'Lisses',
      openings: 'Ouvertures à encadrer',
      drums: 'Fûts',
      tyres: 'Pneus',
      net: 'Filets autour du terrain',
      netPosts: 'Poteaux de filet (un tous les 4 m)',
      wall: 'Murs au total',
      props: 'Bunkers et accessoires',
      roof: 'Toiture à couvrir',
      floor: 'Sol entre les murs',
      doors: 'Portes',
      windows: 'Fenêtres',
    },
    listNote:
      'Une estimation pour commander, 10 % ajoutés aux panneaux pour les coupes. Le métré du constructeur fait foi.',
    m2: (v: string) => `${v} m²`,
    metres: (v: string) => `${v} m`,
    each: (n: number) => `× ${n}`,
    remove2: 'Supprimer ce terrain',
    confirmDelete: 'Supprimer ce terrain et tout ce qu’il contient ?',
    deleted: 'Terrain supprimé.',
    cancel: 'Annuler',
    list3d: 'Pièces sur le terrain',
  },
  house: {
    title: 'Maisons',
    lead: 'Dessinez une maison avec le même kit de murs : des murs avec portes et fenêtres, assemblés en pièces, des cloisons posées contre les murs extérieurs, et un toit par-dessus. Glissez les murs depuis la barre ; les bouts qui se touchent s’assemblent, et une cloison lâchée près d’un mur se pose contre lui.',
    note: 'Une esquisse pour préparer un cabanon ou un bâtiment du parc, pas un plan de permis de construire. La structure, les fondations, la charpente et les réseaux relèvent du constructeur, de l’ingénieur et de la mairie.',
    newField: 'Nouvelle maison',
    start: 'Partir de',
    templates: {
      'house-empty': {
        name: 'Terrain nu',
        lead: '12 × 10 m, rien de construit pour l’instant.',
      },
      'house-cabin': {
        name: 'Cabanon',
        lead: 'Une pièce de 4,8 × 3,6 m : une porte, trois fenêtres, un toit à deux pans.',
      },
      'house-two-rooms': {
        name: 'Deux pièces',
        lead: '7,2 × 4,8 m avec une cloison et une porte entre les pièces.',
      },
    },
    none: 'Pas encore de maison.',
    noneLead:
      'Partez d’un modèle ci-dessus, ou posez-en une sur le plan à plat.',
    back: 'Toutes les maisons',
    notFound: 'Cette maison n’est pas sur ce téléphone.',
    untitled: 'Maison',
    readOnly: 'Vous pouvez regarder ; seul le propriétaire modifie la maison.',
    size: (w: string, l: string) => `Terrain ${w} × ${l} m`,
    kinds: {
      slot: 'Fenêtre haute',
    },
    tabs: {
      piece: 'Mur',
      field: 'Maison',
      checks: 'Vérifications',
      materials: 'Matériaux',
    },
    field: {
      size: 'Le terrain',
      width: 'Largeur du terrain',
      length: 'Profondeur du terrain',
      roof: 'Toit',
    },
    roofs: {
      pitched: 'À deux pans',
      flat: 'Plat',
      none: 'Sans toit',
    },
    checks: {
      outside: {
        title: 'Hors du terrain',
        body: (n: number) =>
          `${n === 1 ? '1 mur dépasse' : `${n} murs dépassent`} le bord du terrain. Rentrez-${n === 1 ? 'le' : 'les'}, ou agrandissez le terrain.`,
      },
      'door-narrow': {
        title: 'Portes étroites',
        body: (m: number) =>
          `Un passage de moins de ${m} m de large est juste pour passer avec des affaires.`,
      },
      'door-low': {
        title: 'Portes basses',
        body: (m: number) =>
          `Un passage de moins de ${m} m de haut oblige à se baisser ; un bâti de porte fait en général 2,04 m.`,
      },
      freestanding: {
        title: 'Murs isolés',
        body: (m: number) =>
          `Un mur de plus de ${m} m qui ne touche rien doit être contreventé : assemblez-le à un autre mur ou posez son bout contre un mur.`,
      },
      empty: {
        title: 'Pas encore de murs',
        body: () =>
          'Glissez des murs ou une pièce toute prête depuis la barre.',
      },
    },
    nothing:
      'Touchez un mur dans la vue 3D pour le modifier, ou glissez-en un depuis la barre.',
    tooMany: (n: number) => `Une maison contient au plus ${n} pièces.`,
    allClear:
      'Rien à signaler : chaque mur haut est contreventé, et il y a une entrée.',
    checksNote:
      'À titre indicatif, à revoir avec le constructeur avant de bâtir.',
    listNote:
      'Une estimation pour commander : des panneaux sur les deux faces de chaque mur, 10 % ajoutés pour les coupes. La couverture, l’isolation, les fondations et les réseaux sont à métrer par le constructeur.',
    remove2: 'Supprimer cette maison',
    confirmDelete: 'Supprimer cette maison et ses murs ?',
    list3d: 'Murs de la maison',
  },
};
