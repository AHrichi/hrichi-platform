import type { BuildCopy } from './build-copy.en';

export const BUILD_FR: BuildCopy = {
  common: {
    save: 'Enregistrer',
    cancel: 'Annuler',
    edit: 'Modifier',
    add: 'Ajouter',
    back: 'Retour',
    none: 'Aucun',
    saved: 'Enregistré sur ce téléphone.',
    failed: 'Ce n’est pas enregistré. Réessayez.',
    notSet: 'Non renseigné',
    source: 'Source',
    sourceHint: 'D’où vient la valeur : fiche technique, notice, plan.',
    planningOnly: 'Une aide à la préparation, pas une vérification de calcul.',
    photos: 'Photos',
    addPhoto: 'Ajouter une photo',
    photoFailed: 'Cette photo n’a pas pu être lue.',
    takePhoto: 'Prendre une photo',
    choosePhoto: 'Choisir une photo',
    camera: {
      title: 'Appareil photo',
      take: 'Prendre la photo',
      flip: 'Changer de caméra',
      close: 'Fermer l’appareil photo',
      denied:
        'La caméra n’est pas autorisée. Autorisez-la dans les réglages du site, ou utilisez l’appareil photo du téléphone.',
      missing: 'Aucune caméra ne peut s’ouvrir ici.',
      useApp: 'Utiliser l’appareil photo du téléphone',
      taken: (count: string) => `${count} prise(s) : une autre, ou fermez.`,
    },
    yes: 'Oui',
    no: 'Non',
    unknown: 'Pas sûr',
  },
  nav: {
    label: 'Chantier',
    home: 'Vue d’ensemble',
    guide: 'Guide',
    library: 'Bibliothèque',
    stock: 'Stock',
    elements: 'Éléments',
    plan: 'Plan',
    palms: 'Palmiers',
    calc: 'Calculateurs',
    measure: 'Mesurer',
    tests: 'Essais',
    weather: 'Météo',
    safety: 'Sécurité',
    howto: 'Vidéos pratiques',
    more: 'Plus',
    short: { calc: 'Calculs' },
  },
  home: {
    title: 'Construire le parcours',
    lead: 'Matériaux, palmiers, câbles et sécurité du chantier. Tout fonctionne sans réseau.',
    offlineTitle: 'Hors ligne',
    installed:
      'Toute l’application est sur ce téléphone : elle s’ouvre sans réseau.',
    notInstalled:
      'Ouvrez l’application une fois avec du réseau, puis elle marche hors ligne.',
    kept: 'Vos données sont gardées sur ce téléphone même si le stockage manque.',
    notKept: 'Le téléphone peut effacer ces données si le stockage manque.',
    keep: 'Garder les données sur ce téléphone',
    pending: (count: string) => `En attente d’envoi : ${count}`,
    allSent: 'Tout est envoyé.',
    demo: 'Démo : les données restent sur ce téléphone.',
    syncNow: 'Envoyer et mettre à jour',
    syncing: 'Envoi…',
    synced: (sent: string, received: string) =>
      `Envoyé ${sent}, reçu ${received}.`,
    syncOffline:
      'Pas de réseau : c’est gardé sur le téléphone et partira plus tard.',
    syncAuth: 'Reconnectez-vous pour envoyer.',
    syncServer: 'Le serveur n’a pas répondu. Nouvel essai plus tard.',
    rejected: (count: string) =>
      `${count} refusés par le serveur : voir dans Santé.`,
    progressTitle: 'Éléments',
    attention: 'À traiter',
    palmsClosed: (count: string) =>
      `${count} palmiers non vérifiés : les éléments qui y sont fixés restent fermés.`,
    shortItems: (count: string) => `${count} articles sous leur stock minimum.`,
    nothing: 'Rien ne vous attend.',
    drafts: (count: string) =>
      `${count} guides de sécurité à lire et approuver.`,
    facts: {
      elements: (count: string) => `${count} sur le parcours`,
      palms: (count: string, closed: string) =>
        `${count} palmiers, ${closed} non vérifiés`,
      calc: 'Câble, serre-câbles, bois, soudure, béton',
      measure: 'Niveau, inclinaison, hauteur, caméra, GPS',
      stock: (short: string) => `${short} sous le minimum`,
      library: (count: string) => `${count} articles`,
      weather: 'Prévisions face à vos limites',
      safety: (drafts: string) => `Guides, permis ; ${drafts} à approuver`,
    },
  },
  library: {
    title: 'Bibliothèque',
    lead: 'Chaque matériau et outil, avec comment le reconnaître. Les fiches de départ sont générales : vérifiez la fiche technique de ce que vous achetez.',
    search: 'Rechercher',
    searchHint: 'Nom dans une langue, taille, norme…',
    finder: 'Aidez-moi à le trouver',
    finderLead: 'Répondez à ce que vous pouvez ; passez le reste.',
    category: 'Quel genre d’objet ?',
    shape: 'À quoi ça ressemble ?',
    threaded: 'Est-ce fileté ?',
    diameter: 'Diamètre ou épaisseur (mm)',
    clear: 'Effacer',
    results: (count: string) => `${count} articles`,
    noResults: 'Rien ne correspond. Essayez avec moins de réponses.',
    starter: 'De départ',
    archived: 'Archivé',
    recognise: 'Comment le reconnaître',
    use: 'Usage',
    discard: 'À retirer quand',
    specs: 'Caractéristiques',
    guides: 'Guides',
    inStock: (quantity: string) => `En stock : ${quantity}`,
    minStock: 'Stock minimum',
    tracksBatches: 'Suivre les livraisons (lot, certificat)',
    isReel: 'Coupé sur une bobine',
    newItem: 'Nouvel article',
    editItem: (name: string) => `Modifier ${name}`,
    name: (lang: string) => `Nom (${lang})`,
    aliases: 'Autres noms (séparés par des virgules)',
    unit: 'Compté en',
    description: (lang: string) => `Description (${lang})`,
    archive: 'Archiver',
    restore: 'Restaurer',
    missingName: 'Donnez-lui un nom.',
    badMin: 'Le stock minimum est un nombre, 0 ou plus.',
    badSpec: (spec: string) => `${spec} doit être un nombre.`,
    photoCredits: 'Crédits photo',
    photoCreditsLead:
      'Vraies photos de Wikimedia Commons, sous licences libres. La page de chaque article indique l’auteur et la licence ; vos propres photos passent en premier.',
    allCategories: 'Toutes',
    categories: {
      cable: 'Câbles et cordes',
      connector: 'Connecteurs et accessoires',
      timber: 'Bois',
      fixing: 'Boulons et fixations',
      steel: 'Acier',
      concrete: 'Béton',
      ppe: 'Équipement de protection',
      tool: 'Outils',
      other: 'Autre',
    },
    shapes: {
      wire: 'Fil ou corde',
      loop: 'Boucle ou œil',
      'u-bolt': 'Étrier en U',
      shackle: 'Manille',
      hook: 'Crochet ou mousqueton',
      ring: 'Anneau ou rondelle',
      wheel: 'Roue ou poulie',
      rod: 'Tige ou boulon',
      plate: 'Plaque',
      plank: 'Planche ou poutre',
      post: 'Poteau',
      tube: 'Tube',
      bag: 'Sac ou seau',
      strap: 'Sangle',
      helmet: 'Casque',
      tool: 'Outil',
    },
    units: {
      piece: 'pièces',
      m: 'm',
      kg: 'kg',
      l: 'L',
      bag: 'sacs',
      box: 'boîtes',
      roll: 'rouleaux',
      sheet: 'feuilles',
      pair: 'paires',
    },
    specNames: {
      diameterMm: 'Diamètre (mm)',
      lengthMm: 'Longueur (mm)',
      widthMm: 'Largeur (mm)',
      thicknessMm: 'Épaisseur (mm)',
      construction: 'Construction',
      grade: 'Classe',
      material: 'Matière',
      finish: 'Finition',
      wllKg: 'Charge maximale d’utilisation (kg)',
      mblKn: 'Charge de rupture minimale (kN)',
      standard: 'Norme',
      thread: 'Filetage',
      weightKgPerM: 'Poids (kg/m)',
    },
  },
  stock: {
    title: 'Stock',
    lead: 'Ce qui est entré, ce qui est sorti, et où ça se trouve.',
    tiles: {
      items: 'Articles en stock',
      toBuy: 'À acheter',
      today: 'Mouvements du jour',
    },
    change: 'Changer',
    findItem: 'Trouver un article',
    lowStock: 'Sous son minimum',
    noLevels: 'Rien en stock pour l’instant : enregistrez ce qui est arrivé.',
    levels: 'Niveaux',
    shopping: 'À acheter',
    shoppingNone: 'Rien n’est sous son minimum.',
    short: (quantity: string) => `il manque ${quantity}`,
    record: 'Enregistrer un mouvement',
    item: 'Article',
    kind: 'Ce qui s’est passé',
    quantity: 'Quantité',
    store: 'Magasin',
    toStore: 'Vers le magasin',
    element: 'Pour l’élément',
    batch: 'Livraison (lot)',
    note: 'Note',
    overdraw:
      'Plus que ce que les registres montrent dans ce magasin : vérifiez l’étagère.',
    negative: 'Sous zéro : les registres sont en retard sur l’étagère.',
    kinds: {
      received: 'Reçu',
      issued: 'Utilisé sur un élément',
      returned: 'Retourné inutilisé',
      moved: 'Déplacé',
      scrapped: 'Mis au rebut',
      counted: 'Compté',
    },
    problems: {
      'missing-item': 'Choisissez un article.',
      'bad-quantity': 'Entrez une quantité au-dessus de 0.',
      'missing-store': 'Choisissez un magasin.',
      'missing-destination': 'Choisissez où ça est allé.',
      'same-store': 'C’est allé dans le même magasin.',
      'missing-element': 'Choisissez l’élément où ça a été posé.',
      'missing-batch': 'Choisissez la livraison (lot) d’origine.',
    },
    stores: 'Magasins',
    newStore: 'Nouveau magasin',
    storeName: 'Nom du magasin',
    noStores:
      'Ajoutez d’abord un magasin : un conteneur, un abri, le chantier.',
    newBatch: 'Nouvelle livraison',
    batchCode: 'Numéro de lot ou de bobine',
    supplier: 'Fournisseur',
    receivedOn: 'Reçu le',
    certificate: 'Référence du certificat',
    startLength: 'Longueur sur la bobine (m)',
    reelLeft: (metres: string) => `${metres} m restants sur la bobine`,
    history: 'Mouvements récents',
    noHistory: 'Aucun mouvement pour l’instant.',
  },
  elements: {
    title: 'Éléments du parcours',
    lead: 'Chaque plateforme, traversée et ancrage, du plan à la remise.',
    search: 'Chercher par code, nom, type ou palmier',
    all: 'Tous',
    noMatch:
      'Aucun résultat. Videz la recherche ou choisissez une autre étape.',
    materials: (n: number) => (n === 1 ? '1 matériau' : `${n} matériaux`),
    showOnPlan: 'Voir sur le plan',
    delete: 'Supprimer',
    deleteQ: (code: string) => `Supprimer ${code} ?`,
    deleted: (code: string) => `${code} supprimé.`,
    restored: 'Rétabli.',
    undo: 'Annuler',
    newElement: 'Nouvel élément',
    code: 'Code',
    name: 'Nom',
    kind: 'Type',
    stage: 'Étape',
    palms: 'Palmiers porteurs',
    plan: 'Matériaux prévus',
    addLine: 'Ajouter un matériau',
    note: 'Note',
    bill: 'Matériaux : prévus et posés',
    planned: 'Prévu',
    used: 'Posé',
    toGo: 'Reste',
    next: (stage: string) => `Passer à : ${stage}`,
    handover: 'Remettre au parc',
    handedOver: 'Remis : il est maintenant dans le registre des équipements.',
    blocked: 'Remise impossible pour l’instant :',
    openRegister: 'Ouvrir le registre des équipements',
    none: 'Aucun élément pour l’instant.',
    kinds: {
      tower: 'Tour',
      platform: 'Plateforme',
      'cable-span': 'Traversée',
      zipline: 'Tyrolienne',
      bridge: 'Pont',
      net: 'Filet',
      ladder: 'Échelle',
      pole: 'Poteau',
      'ground-anchor': 'Ancrage au sol',
      other: 'Autre',
      fence: 'Clôture',
      'main-gate': 'Entrée principale',
      'side-gate': 'Porte secondaire',
      toilet: 'Toilettes',
      kitchen: 'Cuisine',
      'meeting-room': 'Salle de conférence',
    },
    stages: {
      planned: 'Prévu',
      building: 'En construction',
      built: 'Construit',
      checked: 'Contrôlé',
      'handed-over': 'Remis',
    },
    blockers: {
      'not-checked': 'Il n’est pas encore contrôlé.',
      'palms-not-signed': 'Un palmier porteur n’est pas validé.',
      'materials-missing': 'Des matériaux prévus restent à poser.',
      'already-handed-over': 'Il est déjà remis.',
    },
    problems: {
      'missing-code': 'Donnez-lui un code court, comme P1.',
      'duplicate-code': 'Un autre élément a ce code.',
      'bad-plan': 'Chaque matériau prévu demande un article et une quantité.',
    },
  },
  palms: {
    title: 'Palmiers',
    lead: 'Chaque palmier utilisé comme ancrage : ses mesures, la traction de chaque câble, et sa validation.',
    rule: 'La solidité d’un palmier se vérifie de trois façons : l’estimation du tronc (une formule à partir de sa taille et de la résistance de son stipe), un essai de traction pour les racines, et la validation de la personne qui pèse les deux. Tant qu’aucune validation n’est enregistrée, le palmier reste « non vérifié » et chaque élément qui y est fixé reste fermé.',
    estimateTitle: 'Ce que le tronc peut porter (estimation)',
    estimate: (
      on: string,
      cap: string,
      at: string,
      strength: string,
      gamma: string,
    ) =>
      `Calculé le ${on} : le stipe supporte jusqu’à ${cap} kN de traction horizontale à ${at} m (résistance ${strength} N/mm², coefficient de sécurité ${gamma}).`,
    estimateNow: (kn: string, pct: string) =>
      `Les câbles enregistrés sur lui tirent maintenant ${kn} kN : ${pct} % de cette valeur.`,
    noEstimate: 'Pas encore d’estimation du tronc.',
    estimateLimits:
      'La formule ne couvre que le stipe. Les racines demandent un essai de traction ; la fixation et l’intérieur du tronc demandent un examen.',
    workOut: 'Calculer l’estimation du tronc',
    evidenceTitle: 'Ce dont dispose la personne qui valide :',
    evidenceEstimate: (cap: string, on: string) =>
      `Estimation du tronc : jusqu’à ${cap} kN (${on}).`,
    evidenceTest: (on: string, kn: string, tilt: string) =>
      `Essai de traction du ${on} : a tenu ${kn} kN, ${tilt}° d’inclinaison au pied.`,
    evidenceNoTest:
      'Pas encore d’essai de traction : rien ne dit comment tiennent les racines.',
    newPalm: 'Nouveau palmier',
    code: 'Code',
    species: 'Espèce',
    height: 'Hauteur (m)',
    circBase: 'Tour du tronc à la base (cm)',
    circAttach: 'Tour du tronc à la fixation (cm)',
    attachHeight: 'Hauteur de fixation (m)',
    lean: 'Inclinaison (°)',
    leanToward: 'Penche vers (° depuis le nord)',
    crown: 'Couronne',
    defects: 'Défauts observés',
    irrigation: 'Irrigation près des racines',
    digging: 'Creusement près des racines',
    soil: 'Sol',
    position: 'Position',
    coords: 'Position (à taper ou coller)',
    coordsHint:
      'Par exemple 33.881234, 10.098765, ou 33,881234 10,098765, ou un lien de carte. Toutes les décimales sont gardées.',
    coordsBad:
      'Ce n’est pas une position : deux nombres, latitude puis longitude.',
    usePosition: 'Utiliser la position du téléphone',
    note: 'Note',
    diameter: (cm: string) => `≈ ${cm} cm de diamètre`,
    pull: 'Traction des câbles',
    noLoads:
      'Aucun câble ne tire encore dessus. Enregistrez un câble depuis le calculateur.',
    horizontal: (kn: string, toward: string) =>
      `${kn} kN latéral, vers ${toward}`,
    down: (kn: string) => `${kn} kN vers le bas`,
    moment: (knm: string) => `${knm} kN·m de flexion à la base`,
    largest: (kn: string) => `Plus fort câble seul : ${kn} kN`,
    loadFrom: (element: string, kn: string) => `${element} : ${kn} kN`,
    flagsTitle: 'À présenter lors de l’évaluation',
    noFlags:
      'Rien de signalé. Ce n’est pas un verdict : il faut quand même une validation.',
    pullTests: 'Essais de traction',
    newPullTest: 'Enregistrer un essai de traction',
    testOn: 'Date',
    testBy: 'Réalisé par',
    ropeHeight: 'Hauteur de la corde sur le tronc (m)',
    testToward: 'Tiré vers (° depuis le nord)',
    steps: 'Paliers : traction (kN) et inclinaison (°), une paire par ligne',
    stepsBad:
      'Écrivez chaque palier en deux nombres : traction et inclinaison.',
    fit: (slope: string, r2: string) => `${slope}° par kN (ajustement ${r2})`,
    signOff: 'Validation',
    newSignOff: 'Enregistrer une validation',
    signName: 'Son nom',
    signQualification: 'Sa qualification',
    signOn: 'Évalué le',
    accepted: 'Traction acceptée (kN)',
    nextAssessment: 'Prochaine évaluation avant le',
    withdraw: 'Retirer cette validation',
    signedBy: (name: string, qualification: string, on: string) =>
      `Validé par ${name} (${qualification}) le ${on}`,
    acceptedUpTo: (kn: string, next: string) =>
      `Accepté jusqu’à ${kn} kN ; prochaine évaluation avant le ${next}`,
    badInput:
      'Donnez un code au palmier ; les mesures sont des nombres de 0 ou plus, la direction sous 360.',
    signProblem:
      'Remplissez chaque champ de la validation ; la traction acceptée doit dépasser 0.',
    states: {
      'not-verified': 'Non vérifié',
      signed: 'Validé',
      'over-accepted': 'Tiré au-delà de l’accepté',
      'assessment-due': 'Évaluation à refaire',
    },
    crowns: {
      healthy: 'Saine',
      thin: 'Clairsemée',
      dead: 'Morte',
      unknown: 'Non observée',
    },
    defectNames: {
      cavity: 'Cavité',
      rot: 'Pourriture',
      'insect-holes': 'Trous d’insectes (charançon)',
      cracks: 'Fissures',
      wounds: 'Blessures',
      'fire-damage': 'Dégâts de feu',
      'leaning-more': 'Penche plus qu’avant',
    },
    flags: {
      'missing-measurements': 'Des mesures ou une photo manquent.',
      defects: 'Des défauts ont été vus sur le tronc.',
      crown: 'La couronne est clairsemée ou morte.',
      'pull-with-lean': 'Les câbles tirent du côté où le tronc penche déjà.',
      'several-elements': 'Plusieurs éléments y sont fixés.',
      'roots-disturbed': 'Irrigation ou creusement près des racines.',
      'no-pull-test': 'Aucun essai de traction enregistré.',
    },
    none: 'Aucun palmier pour l’instant.',
  },
  calc: {
    title: 'Calculs',
    lead: 'Faites glisser le dessin ou tapez les valeurs : les résultats suivent. Chaque résistance, limite et coefficient est à vous de saisir, depuis une fiche technique ou le projet.',
    pick: 'Choisir un calcul',
    bar: {
      toFill: (n: number) =>
        n === 1 ? '1 valeur à saisir' : `${n} valeurs à saisir`,
      next: (label: string) => `Suivant : ${label}`,
      see: 'Voir les résultats',
    },
    tabs: {
      cable: 'Câble',
      palm: 'Tronc du palmier',
      clips: 'Serre-câbles',
      timber: 'Poutre bois',
      weld: 'Soudure d’angle',
      concrete: 'Béton',
      cuts: 'Liste de coupe',
      units: 'Unités',
    },
    groups: {
      site: 'Sur le terrain',
      datasheet: 'Depuis la fiche technique',
      maker: 'Depuis la notice du fabricant',
      design: 'Vos choix de conception',
    },
    groupNotes: {
      site: 'Ce que vous mesurez. Les curseurs partent d’un exemple : réglez les vôtres.',
      datasheet: 'Depuis le certificat ou la fiche de ce que vous avez acheté.',
      maker: 'Depuis la notice livrée avec la pièce.',
      design: 'Depuis le projet du parcours, avec sa source.',
    },
    notANumber: 'Saisissez un nombre',
    info: {
      about: (title: string) => `Qu’est-ce que « ${title} » ?`,
      close: 'Fermer',
      less: 'Un de moins',
      more: 'Un de plus',
      picks: (label: string) => `Valeurs courantes pour ${label}`,
      compass: { n: 'N', e: 'E', s: 'S', w: 'O' },
      terms: 'Mots utilisés ici :',
    },
    rope: {
      label: 'Type de câble',
      unknown: 'Inconnu',
      what: 'La composition du câble : 6 torons de 19 ou 36 fils autour d’une âme textile (FC) ou métallique (IWRC). Avec le diamètre, elle donne le poids au mètre.',
      how: 'Sur l’étiquette du touret et le certificat, par exemple « 6×36 IWRC ». Une âme métallique est plus lourde et plus résistante qu’une âme textile.',
      estimated: (type: string, mm: string, kg: string) =>
        `Estimé pour ${type} Ø${mm} mm : ${kg} kg/m (EN 12385-4). La fiche technique prime.`,
    },
    notes: {
      sagShare: (pct: string) => `${pct} % de la portée.`,
      across: (cm: string) => `≈ ${cm} cm de diamètre.`,
      throat: (mm: string) => `Gorge a ≈ ${mm} mm.`,
      eachHole: (one: string, all: string) =>
        `${one} m³ par trou, ${all} m³ en tout.`,
    },
    issues: {
      'below-own-ground': (max: string) =>
        `Doit être inférieur à ${max} m (hauteur de l’ancrage haut plus la dénivelée du sol), sinon l’ancrage bas est sous son propre sol.`,
      'sag-too-deep': (max: string) =>
        `Doit être inférieure à ${max} m, la moitié de la portée.`,
      'at-least-one': () => 'Au moins 1.',
      'weight-unlike-rope': (kg: string) =>
        `Ce type et ce diamètre pèsent environ ${kg} kg/m : la valeur est-elle au mètre, et non aux 100 m ?`,
      'feet-on-ground': (max: string) =>
        `Doit être inférieure à ${max} m, la hauteur de l’ancrage, sinon le pratiquant touche le sol.`,
      'laid-flat': () =>
        'Moins haute que large : la poutre est-elle posée à plat exprès ? Sur chant, elle est bien plus résistante.',
      'ratio-low': (min: string) =>
        `Tapez 300 pour portée/300, pas 0,003. Sous ${min}, la poutre fléchit beaucoup.`,
      'high-for-timber': (max: string) =>
        `Plus de ${max} N/mm² est inhabituel pour du bois : vérifiez la table de classe.`,
      'e-unusual': (lo: string, hi: string) =>
        `Le bois fait d’habitude ${lo} à ${hi} N/mm² : vérifiez l’unité (pas des GPa ni des kN/mm²).`,
      'thin-throat': (leg: string) =>
        `Une gorge de moins de 3 mm ne compte pas comme porteuse (EN 1993-1-8) : un côté d’au moins ${leg} mm.`,
      'too-short': (min: string) =>
        `Plus court que ${min} mm, il ne compte pas comme porteur : le plus grand de 30 mm et 6 gorges.`,
      'beta-range': (lo: string, hi: string) =>
        `βw est compris entre ${lo} et ${hi} (EN 1993-1-8, tableau 4.1).`,
      'fu-unusual': (lo: string, hi: string) =>
        `L’acier de construction fait d’habitude ${lo} à ${hi} N/mm² : vérifiez l’unité.`,
      'wc-unusual': (lo: string, hi: string) =>
        `D’habitude ${lo} à ${hi} : plus d’eau donne un béton plus faible.`,
      'whole-number': (min: string) => `Un nombre entier, au moins ${min}.`,
      'turn-back-short': (min: string) =>
        `Doit dépasser ${min} mm, deux largeurs de semelle, pour placer des serre-câbles.`,
      'hollow-too-big': (max: string) =>
        `Doit être inférieur à ${max} cm, le diamètre du tronc lui-même.`,
      'wider-higher': () =>
        'Plus épais là-haut qu’à 1 m : est-ce mesuré au bon endroit ?',
      'attach-above-palm': (max: string) =>
        `Au plus ${max} m, la hauteur du palmier.`,
      'lean-too-big': (max: string) =>
        `Plus de ${max}° : l’estimation ne couvre pas une telle inclinaison. Demandez à un arboriste.`,
      'deep-footing': (max: string) =>
        `Plus profond que ${max} m (6 fois sa largeur), c’est inhabituel : vérifiez l’unité.`,
    },
    explain: {
      cable: {
        span: {
          what: 'La distance horizontale entre les deux ancrages, en ligne droite.',
          how: 'Au mètre ou au laser, de tronc à tronc au niveau des ancrages, plus la moitié de la largeur de chaque tronc. Le plan du site peut la mesurer sur la carte.',
        },
        high: {
          what: 'La hauteur de l’ancrage haut au-dessus du sol juste en dessous.',
          how: 'Au mètre si vous l’atteignez. Sinon, Mesurer → Hauteur : visez le pied du palmier, puis l’ancrage.',
        },
        drop: {
          what: 'De combien l’ancrage bas est plus bas que le haut. C’est cette pente qui fait rouler le pratiquant.',
          how: 'Mesurez les deux hauteurs d’ancrage et soustrayez-les, en ajoutant la dénivelée du sol ci-dessous.',
        },
        groundDrop: {
          what: 'De combien le sol sous l’ancrage bas est plus bas que sous l’ancrage haut. Négatif s’il est plus haut.',
          how: 'Avec une ligne de niveau (niveau à eau, laser, ou le téléphone sur une planche droite) d’un pied à l’autre.',
        },
        sag: {
          what: 'De combien le câble descend sous la droite entre les ancrages, le pratiquant à mi-portée. Plus de flèche : moins de traction sur les palmiers, mais un trajet plus bas et plus lent.',
          how: 'Sur une ligne posée : suspendez une charge d’essai à mi-portée et mesurez depuis une ficelle tendue entre les ancrages. Sur une ligne neuve, c’est un choix : 2 à 5 % de la portée est courant.',
        },
        hang: {
          what: 'Du câble jusqu’aux pieds du pratiquant : poulie, longe et pratiquant ensemble.',
          how: 'Suspendez une personne en harnais à la poulie et mesurez du haut du câble aux semelles.',
        },
        bearing: {
          what: 'La direction à la boussole de l’ancrage haut vers le bas. Elle dit dans quel sens chaque palmier est tiré.',
          how: 'À l’ancrage haut, pointez la boussole du téléphone vers le bas et lisez les degrés : 0 nord, 90 est.',
        },
        diameter: {
          what: 'Le diamètre nominal du câble, comme sur le touret. Avec le type de câble ci-dessus, il donne le poids.',
          how: 'Sur l’étiquette, ou au pied à coulisse sur les points les plus larges (sommet à sommet), jamais sur les plats.',
        },
        weight: {
          what: 'Le poids d’un mètre de câble. Le poids propre du câble s’ajoute à la traction.',
          how: 'Sur la fiche technique en kg/m (certaines donnent des kg/100 m : divisez par 100). Choisissez le type et le diamètre, et l’app l’estime.',
        },
        mbl: {
          what: 'Charge de rupture minimale : la charge à laquelle ce câble est certifié rompre, au minimum. Pas une charge de travail.',
          how: 'Sur le certificat ou la fiche technique, en kN (1 tonne ≈ 9,81 kN). L’app ne la remplit jamais.',
        },
        ea: {
          what: 'La difficulté à allonger le câble. Un câble plus souple fléchit plus sous le pratiquant.',
          how: 'Sur la fiche technique, si elle la donne. Vide : le câble est pris comme inextensible, ce qui surestime un peu la traction.',
        },
        rider: {
          what: 'Le pratiquant le plus lourd admis, avec harnais, casque et poulie.',
          how: 'D’après le règlement du parcours (poids maximal), plus environ 5 kg d’équipement.',
        },
        dynamic: {
          what: 'De combien un pratiquant en mouvement tire plus qu’immobile : chocs, freinage, rebonds. 1 : rien de plus.',
          how: 'D’après la conception ou la norme suivie. L’app n’a pas de valeur à elle.',
        },
        required: {
          what: 'Le plus petit coefficient de sécurité accepté : charge de rupture divisée par la plus grande traction.',
          how: 'D’après la conception ou la norme. Laissez vide s’il n’y en a pas.',
        },
      },
      palm: {
        circBase: {
          what: 'Le tour du tronc à environ 1 m du sol. L’app en déduit le diamètre.',
          how: 'Passez un mètre ruban souple, à plat, autour du tronc à 1 m, bien serré, sur les anciennes bases de palmes.',
        },
        circAttach: {
          what: 'Le tour du tronc là où le câble ou la plateforme est fixé. Les palmiers peuvent y être plus minces.',
          how: 'Au mètre ruban depuis une échelle ou la plateforme. Laissez vide si le tronc est aussi épais.',
        },
        attach: {
          what: 'La hauteur de fixation du câble ou de la plateforme sur le tronc.',
          how: 'Au mètre depuis le sol, ou Mesurer → Hauteur avec le téléphone.',
        },
        hollow: {
          what: 'La largeur d’une cavité ou d’une pourriture dans le tronc. Une cavité fait vite perdre de la résistance.',
          how: 'Frappez au maillet et écoutez un son sourd ; un petit perçage de contrôle montre sa taille. 0 si sain.',
        },
        lean: {
          what: 'L’inclinaison du tronc par rapport à la verticale. Un palmier penché est tiré plus fort par sa propre couronne.',
          how: 'Mesurer → Niveau : tenez le téléphone contre le tronc, dans le sens de l’inclinaison, et lisez l’angle.',
        },
        height: {
          what: 'La hauteur du palmier jusqu’à la base de la couronne.',
          how: 'Mesurer → Hauteur : visez le pied, puis la base de la couronne.',
        },
        strength: {
          what: 'La résistance en flexion du stipe vivant de cette espèce.',
          how: 'D’un essai ou d’une étude publiée, avec sa source. L’app n’en fournit jamais.',
        },
        gamma: {
          what: 'De combien rester sous la résistance : elle est divisée par ce coefficient.',
          how: 'D’après la conception ou l’ingénieur.',
        },
        pull: {
          what: 'La traction latérale de tous les câbles sur ce palmier, à la fixation.',
          how: 'Enregistrée depuis le calcul de câble, ou tapée. Laissez vide pour voir la capacité seule.',
        },
        down: {
          what: 'La traction vers le bas des câbles : ils tirent vers le bas autant que de côté.',
          how: 'Enregistrée depuis le calcul de câble.',
        },
        crown: {
          what: 'Le poids de la couronne de palmes au sommet.',
          how: 'D’une étude de l’espèce, avec sa source. Vide s’il n’est pas compté.',
        },
        wind: {
          what: 'La poussée latérale du vent sur la couronne.',
          how: 'D’après le cas de vent de la conception. Elle s’ajoute à la traction des câbles.',
        },
      },
      clips: {
        turnBack: {
          what: 'La longueur de câble repliée autour de la cosse et tenue par les serre-câbles.',
          how: 'Dans le tableau du fabricant pour ce diamètre de câble.',
        },
        count: {
          what: 'Le nombre de serre-câbles nécessaires à la terminaison.',
          how: 'Dans le tableau du fabricant pour ce diamètre : jamais moins.',
        },
        saddle: {
          what: 'La largeur de la semelle du serre-câble, la pièce forgée posée sur le brin porteur.',
          how: 'Mesurez le serre-câble le long du câble, ou lisez-la sur la notice.',
        },
      },
      timber: {
        span: {
          what: 'La distance libre franchie par la poutre entre ses appuis.',
          how: 'Au mètre, de la face d’un appui à la face de l’autre.',
        },
        width: {
          what: 'L’épaisseur de la poutre, en travers.',
          how: 'Mesurez la vraie pièce : les sections rabotées sont plus petites que leur nom (un « 50 » fait souvent 45 mm).',
        },
        depth: {
          what: 'La hauteur de la poutre, sur chant. C’est elle qui compte le plus : deux fois plus haute, 4 fois plus résistante et 8 fois plus raide.',
          how: 'Mesurez la vraie pièce, debout comme elle sera posée.',
        },
        spacing: {
          what: 'La largeur de plancher portée par chaque poutre : d’habitude l’entraxe.',
          how: 'Du milieu d’une poutre au milieu de la suivante.',
        },
        allowable: {
          what: 'La contrainte de flexion admise pour ce bois, selon sa classe de résistance.',
          how: 'Dans la table de classe (par exemple C24, EN 338) avec les coefficients de la conception.',
        },
        shear: {
          what: 'La contrainte de cisaillement admise pour ce bois. Les poutres courtes et très chargées cèdent en cisaillement près des appuis.',
          how: 'Dans la même table de classe. Laissez vide pour ne pas faire cette vérification.',
        },
        e: {
          what: 'La raideur du bois. Elle fixe la flèche de la poutre.',
          how: 'Dans la table de classe, en N/mm² (C24 : environ 11 000).',
        },
        areaLoad: {
          what: 'La charge sur chaque mètre carré de plancher : personnes et tout ce qui s’y trouve.',
          how: 'D’après la conception ou la norme, en kN/m².',
        },
        point: {
          what: 'Une charge unique à mi-portée, comme une personne immobile.',
          how: 'D’après la conception. Laissez vide s’il n’y en a pas.',
        },
        ratio: {
          what: 'De combien la poutre peut fléchir : la portée divisée par ce nombre. 300 laisse une poutre de 3 m fléchir de 10 mm.',
          how: 'D’après la conception : 200 à 400 est courant.',
        },
      },
      weld: {
        leg: {
          what: 'La taille du cordon d’angle : la longueur de son côté sur chaque tôle.',
          how: 'Avec une jauge de soudure d’angle, sur le cordon fini.',
        },
        length: {
          what: 'La longueur de cordon qui porte la charge.',
          how: 'Au mètre le long du cordon, sans les cratères de début et de fin.',
        },
        fu: {
          what: 'La résistance à la traction de l’acier le plus faible assemblé.',
          how: 'Sur le certificat ou selon la nuance (S235 : 360, S355 : 470 N/mm²).',
        },
        betaW: {
          what: 'Un coefficient selon la nuance d’acier, qui ajuste la résistance du cordon.',
          how: 'EN 1993-1-8, tableau 4.1 : touchez la nuance de votre acier ci-dessous.',
        },
        gamma: {
          what: 'Un coefficient de sécurité pour les soudures : la résistance est divisée par lui.',
          how: 'L’EN 1993-1-8 recommande 1,25 ; l’annexe nationale peut différer.',
        },
        load: {
          what: 'La force que ce cordon doit porter.',
          how: 'D’après ce qu’il tient, par exemple la traction d’un ancrage de câble.',
        },
      },
      concrete: {
        count: {
          what: 'Le nombre de massifs de cette taille.',
          how: 'D’après le plan.',
        },
        size: {
          what: 'Le diamètre d’un trou rond, ou le côté d’un trou carré.',
          how: 'Au mètre, en travers du trou, en haut.',
        },
        depth: {
          what: 'La profondeur de chaque massif.',
          how: 'Au mètre, du sol au fond du trou.',
        },
        extra: {
          what: 'Un supplément de béton pour les pertes, les trous irréguliers et les chutes.',
          how: '5 à 15 % est habituel.',
        },
        bag: {
          what: 'Le poids d’un sac de ciment.',
          how: 'Imprimé sur le sac.',
        },
        cement: {
          what: 'Le dosage en volume, en parts : 1 : 2 : 3, c’est une part de ciment, deux de sable, trois de gravier.',
          how: 'D’après la formule du béton ou le fabricant du ciment.',
        },
        sand: {
          what: 'Les parts de sable du mélange, en volume.',
          how: 'D’après la formule du béton.',
        },
        gravel: {
          what: 'Les parts de gravier du mélange, en volume.',
          how: 'D’après la formule du béton.',
        },
        water: {
          what: 'Le poids d’eau sur le poids de ciment. Moins d’eau : béton plus résistant, mais plus dur à mettre en œuvre.',
          how: 'D’après la formule du béton ; 0,45 à 0,55 est habituel.',
        },
        moisture: {
          what: 'Eau déjà dans le sable, en % de son poids sec.',
          how: 'Mesurez-la dans Essais (Eau dans le sable) ; laissez vide pour un sable sec.',
        },
      },
      cuts: {
        stock: {
          what: 'La longueur des barres ou planches achetées.',
          how: 'Chez le fournisseur : 3 m, 4,8 m et 6 m sont courants.',
        },
        kerf: {
          what: 'La largeur que la lame transforme en sciure à chaque coupe.',
          how: 'Mesurez une fente de coupe, ou prenez l’épaisseur de la lame (2 à 4 mm).',
        },
      },
    },
    terms: {
      mbl: {
        word: 'CRM',
        title: 'Charge de rupture minimale',
        what: 'La charge à laquelle un câble neuf de ce type est certifié rompre, au minimum. On n’en approche jamais : le coefficient de sécurité garde la traction bien en dessous.',
      },
      ea: {
        word: 'EA',
        title: 'Rigidité axiale',
        what: 'La section d’acier (A) fois son module d’élasticité (E). Plus elle est grande, moins le câble s’allonge sous un pratiquant.',
      },
      dynamic: {
        word: 'k',
        title: 'Coefficient dynamique',
        what: 'Un multiplicateur du poids du pratiquant pour la traction en plus due au mouvement. 1,5 : un pratiquant en mouvement tire 50 % de plus qu’immobile.',
      },
      safety: {
        word: 'CS',
        title: 'Coefficient de sécurité',
        what: 'La résistance divisée par la plus grande charge. Un coefficient de 5 : la rupture viendrait à cinq fois la pire traction trouvée.',
      },
      pretension: {
        word: 'T₀',
        title: 'Prétension',
        what: 'La traction à mettre dans le câble vide au réglage, pour qu’il ait la flèche prévue une fois le pratiquant dessus.',
      },
      sagRatio: {
        word: 'f/L',
        title: 'Flèche sur portée',
        what: 'La flèche divisée par la portée. Au-delà de 1/8, le modèle de câble simple utilisé ici est moins précis.',
      },
      thimble: {
        word: 'Cosse',
        title: 'Cosse',
        what: 'L’œil métallique à gorge autour duquel le câble est plié dans une boucle, pour ne pas le plier trop serré ni l’user.',
      },
      sectionModulus: {
        word: 'W',
        title: 'Module de section',
        what: 'La capacité d’une forme à résister à la flexion. Pour un rectangle : largeur × hauteur² ÷ 6. La contrainte est le moment divisé par W.',
      },
      allowable: {
        word: 'σ',
        title: 'Contrainte admissible',
        what: 'La plus grande contrainte que le matériau peut prendre dans la conception, coefficients de sécurité compris.',
      },
      modulusE: {
        word: 'E',
        title: 'Module d’élasticité',
        what: 'La raideur d’un matériau : combien peu il s’allonge ou fléchit sous contrainte. Le bois est environ 20 fois moins raide que l’acier.',
      },
      deflection: {
        word: 'L/300',
        title: 'Limite de flèche',
        what: 'De combien une poutre peut fléchir sous charge : la portée divisée par un nombre. L/300 sur une poutre de 3 m, c’est 10 mm.',
      },
      shearStress: {
        word: 'τ',
        title: 'Contrainte de cisaillement',
        what: 'La contrainte de glissement en travers de la poutre, maximale aux appuis. Dans un rectangle, elle culmine à 1,5 × l’effort ÷ la section.',
      },
      throat: {
        word: 'a',
        title: 'Gorge',
        what: 'La partie la plus mince d’un cordon d’angle, de la racine à la surface : environ 0,7 × le côté. La résistance du cordon se calcule sur elle.',
      },
      fu: {
        word: 'fu',
        title: 'Résistance à la traction',
        what: 'La contrainte à laquelle l’acier rompt en traction. Un cordon se vérifie avec la plus faible des pièces assemblées.',
      },
      betaW: {
        word: 'βw',
        title: 'Facteur de corrélation βw',
        what: 'Un facteur de l’EN 1993-1-8 qui accorde la résistance du cordon à l’acier : 0,8 pour S235 jusqu’à 1,0 pour S420 et plus.',
      },
      gammaM2: {
        word: 'γM2',
        title: 'Coefficient partiel γM2',
        what: 'Un coefficient de sécurité qui divise la résistance du cordon. L’EN 1993-1-8 recommande 1,25.',
      },
      mix: {
        word: '1:2:3',
        title: 'Dosage',
        what: 'Les parts de ciment, sable et gravier en volume. Un mélange sec se tasse une fois mouillé : l’app compte 1,54 m³ de mélange sec par m³ de béton.',
      },
      wc: {
        word: 'E/C',
        title: 'Rapport eau/ciment',
        what: 'Le poids d’eau sur le poids de ciment. 0,5, c’est 25 litres d’eau pour un sac de 50 kg.',
      },
      kerf: {
        word: 'Trait de scie',
        title: 'Trait de scie',
        what: 'La largeur que la lame enlève à chaque coupe. Chaque coupe mange un peu de la barre.',
      },
      offcut: {
        word: 'Chute',
        title: 'Chute',
        what: 'Ce qui reste d’une barre après sa dernière coupe. Les longues peuvent retourner au stock.',
      },
    },
    values: 'Valeurs',
    how: 'Comment c’est calculé',
    results: 'Résultats',
    neededTitle: 'Pour voir le résultat, remplissez :',
    dragHint: 'Faites glisser les poignées rondes, ou tapez les valeurs.',
    save: 'Enregistrer',
    saveCalc: 'Enregistrer sur un élément',
    calcSaved: 'Enregistré sur l’élément.',
    advice: 'Proposer des solutions',
    bearingFromPhone: 'Direction prise à la boussole étalonnée du téléphone.',
    bearingWithPhone: 'Prendre la direction à la boussole du téléphone →',
    fromLibrary: 'Câble de la bibliothèque',
    filled: (fields: string) => `Rempli depuis la bibliothèque : ${fields}.`,
    notInLibrary:
      'Cet article n’a ni poids ni charge de rupture dans la bibliothèque : saisissez-les depuis sa fiche.',
    diagram: {
      cable: (span: string, sag: string, high: string) =>
        `Une ligne entre deux palmiers à ${span} m, l’ancrage haut à ${high} m, une flèche de ${sag} m avec le pratiquant au milieu.`,
      span: (m: string) => `portée ${m} m`,
      sag: (m: string) => `flèche ${m} m`,
      clearance: (m: string) => `${m} m`,
      dragSag: 'Flèche : faites glisser le pratiquant',
      dragSpan: 'Portée : faites glisser l’appui',
      beam: (span: string, w: string, d: string) =>
        `Une poutre de ${w} × ${d} mm sur deux appuis à ${span} m.`,
      point: (kn: string) => `${kn} kN`,
      weld: (leg: string, throat: string) =>
        `Une soudure d’angle de ${leg} mm de côté et ${throat} mm de gorge.`,
      leg: (mm: string) => `côté ${mm} mm`,
      length: (mm: string) => `${mm} mm`,
      dragLeg: 'Côté : faites glisser le pied de la soudure',
      footing: (count: string, size: string, depth: string) =>
        `${count} massifs de ${size} m de large et ${depth} m de profondeur.`,
      depth: (m: string) => `${m} m de profondeur`,
      dragDepth: 'Profondeur : faites glisser le fond',
      clips: 'Le câble retourné autour d’une cosse, avec les serre-câbles.',
      live: 'brin tendu',
      tail: 'brin mort',
      cuts: (count: string) =>
        `${count} barres, avec leurs pièces et leurs chutes.`,
      palm: (attach: string, circ: string) =>
        `Un palmier au tronc de ${circ} cm, tiré à ${attach} m ; le trait pointillé montre où il casserait d’abord.`,
      weakest: (m: string) => `point faible à ${m} m`,
      dragAttach: 'Hauteur de fixation : faites glisser la fixation',
    },
    labels: {
      cable: {
        span: 'Portée entre ancrages',
        high: 'Hauteur de l’ancrage haut',
        drop: 'L’ancrage bas est plus bas de',
        groundDrop: 'Le sol au bout bas est plus bas de',
        sag: 'Flèche, pratiquant au milieu',
        hang: 'Du câble aux pieds du pratiquant',
        bearing: 'Direction, ancrage haut vers bas',
        diameter: 'Diamètre du câble',
        weight: 'Poids du câble',
        mbl: 'Charge de rupture minimale',
        ea: 'Rigidité axiale EA',
        rider: 'Pratiquant, harnais et poulie',
        dynamic: 'Coefficient dynamique',
        required: 'Coefficient de sécurité exigé',
      },
      clips: {
        turnBack: 'Longueur de retour',
        count: 'Nombre de serre-câbles',
        saddle: 'Largeur de la selle',
      },
      timber: {
        span: 'Portée',
        width: 'Largeur',
        depth: 'Hauteur',
        spacing: 'Largeur de plancher par poutre',
        allowable: 'Contrainte de flexion admissible',
        shear: 'Contrainte de cisaillement admissible',
        e: 'Module d’élasticité',
        areaLoad: 'Charge au sol',
        point: 'Charge ponctuelle au milieu',
        ratio: 'Limite de flèche : portée sur',
      },
      weld: {
        leg: 'Côté de la soudure',
        length: 'Longueur de soudure',
        fu: 'Résistance ultime de la pièce la plus faible',
        betaW: 'Facteur de corrélation βw',
        gamma: 'Coefficient partiel γM2',
        load: 'Charge portée par cette soudure',
      },
      concrete: {
        count: 'Nombre de massifs',
        size: 'Diamètre ou côté',
        depth: 'Profondeur',
        extra: 'Supplément pour les pertes',
        bag: 'Sac de ciment',
        cement: 'Dosage : parts de ciment',
        sand: 'Dosage : parts de sable',
        gravel: 'Dosage : parts de gravier',
        water: 'Rapport eau/ciment',
        moisture: 'Eau dans le sable',
      },
      cuts: {
        stock: 'Longueur de barre',
        kerf: 'Trait de scie',
      },
      palm: {
        circBase: 'Circonférence à 1 m',
        circAttach: 'Circonférence à la fixation',
        attach: 'Hauteur de fixation',
        hollow: 'Creux ou pourriture à l’intérieur, diamètre',
        lean: 'Inclinaison par rapport à la verticale',
        height: 'Hauteur du palmier',
        strength: 'Résistance en flexion du stipe',
        gamma: 'Coefficient de sécurité',
        pull: 'Traction horizontale des câbles',
        down: 'Traction vers le bas des câbles',
        crown: 'Poids de la couronne',
        wind: 'Vent sur la couronne',
      },
    },
    hints: {
      cable: {
        bearing:
          'En degrés depuis le nord ; donne la direction de la traction sur chaque palmier.',
        ea: 'Laissez vide si la fiche ne la donne pas : le câble est alors considéré comme inextensible.',
        mbl: 'Nécessaire pour le coefficient de sécurité.',
        dynamic:
          '1 ou plus : combien un pratiquant en mouvement tire plus fort qu’immobile.',
        required: 'Laissez vide si le projet n’en donne pas.',
      },
      clips: {
        turnBack: 'Depuis le tableau du fabricant pour ce diamètre.',
        count: 'Depuis le tableau du fabricant pour ce diamètre.',
      },
      timber: {
        allowable: 'Selon la classe du bois.',
        e: 'Selon la classe du bois.',
        point: 'Laissez vide s’il n’y en a pas.',
        shear: 'Laissez vide pour ne pas vérifier le cisaillement.',
        ratio: 'Par exemple 300 pour portée/300, si le projet le dit.',
      },
      weld: {
        betaW: 'EN 1993-1-8, tableau 4.1, selon l’acier.',
        gamma: 'EN 1993-1-8, ou l’annexe nationale.',
        load: 'Laissez vide pour voir la résistance seule.',
      },
      concrete: {
        bag: 'Le poids imprimé sur le sac.',
        water: 'Depuis la formule du béton.',
        moisture: 'Depuis Essais ; vide pour un sable sec.',
      },
      palm: {
        circBase: 'Au mètre ruban, à environ 1 m du sol.',
        circAttach: 'Laissez vide si le tronc est aussi épais à cet endroit.',
        hollow:
          '0 si le tronc est sain. Un sondage au marteau ou à la mèche vous le dit.',
        height: 'Nécessaire pour le poids de la couronne et le vent.',
        strength:
          'Du stipe vert (vivant) de cette espèce, d’après un essai ou une étude publiée, avec sa source. L’application n’a aucune valeur à elle.',
        gamma: 'D’après la conception : de combien rester sous la résistance.',
        pull: 'Rempli à partir des câbles enregistrés sur le palmier. Laissez vide pour voir la capacité seule.',
        down: 'Rempli à partir des câbles enregistrés sur le palmier.',
        crown: 'Laissez vide si non compté.',
        wind: 'Laissez vide si non compté : il s’ajoute à la traction des câbles.',
      },
    },
    cable: {
      metrics: {
        high: 'Traction sur le palmier haut',
        low: 'Traction sur le palmier bas',
        factor: 'Coefficient de sécurité',
        clearance: 'Garde au sol minimale',
        length: 'Longueur de câble',
        total: 'Poids total du câble',
        pretension: 'Prétension à régler',
        sagRatio: 'Flèche / portée',
      },
      kgf: (kgf: string) => `≈ ${kgf} kgf`,
      totalHint: (kgm: string, m: string) => `${kgm} kg/m × ${m} m`,
      at: (m: string) => `à ${m} m du palmier haut`,
      required: (factor: string) => `le projet demande ${factor}`,
      verdictOk:
        'Les pieds passent au-dessus du sol et le coefficient est atteint.',
      verdictWarn: 'Calculé, avec un point à vérifier :',
      verdictBad: 'Pas acceptable en l’état :',
      inputProblems:
        'Vérifiez les nombres : portée, hauteurs, poids, pratiquant et flèche doivent être cohérents.',
      problems: {
        'below-required-factor':
          'Le coefficient de sécurité est sous celui exigé par le projet.',
        'no-clearance': 'Les pieds du pratiquant touchent le sol quelque part.',
        'deep-sag':
          'La flèche dépasse 1/8 de la portée : le modèle y est moins précis.',
        'no-breaking-load':
          'Saisissez la charge de rupture pour voir le coefficient de sécurité.',
      },
      steps: {
        load: 'La traction du pratiquant, avec le coefficient dynamique',
        length: 'La longueur de câble qui donne cette flèche',
        pulls:
          'La plus grande traction à chaque palmier, pratiquant en 11 points',
        factor: 'Coefficient de sécurité : rupture sur plus grande traction',
        clearance: 'Le plus petit écart entre les pieds et le sol',
      },
      savePull: 'Enregistrer ces tractions sur les palmiers',
      highPalm: 'Palmier au bout haut',
      lowPalm: 'Palmier au bout bas',
      element: 'Élément',
      pullSaved: 'Tractions enregistrées sur les palmiers.',
    },
    palm: {
      fromPalm: 'Palmier',
      filled: (code: string, fields: string) => `D’après ${code} : ${fields}.`,
      nothingMeasured: (code: string) =>
        `${code} n’a encore aucune mesure : mesurez-le ou saisissez les valeurs.`,
      rootsNoPalm:
        'Racines : choisissez le palmier pour voir son essai de traction. Aucune formule ne dit comment tiennent les racines.',
      rootsNone:
        'Racines : pas encore d’essai de traction sur ce palmier. Aucune formule ne dit comment tiennent les racines : un essai de traction, si.',
      rootsTested: (date: string, kn: string, tilt: string) =>
        `Racines : l’essai de traction du ${date} a tenu ${kn} kN avec ${tilt}° d’inclinaison au pied.`,
      notSignOff:
        'Une estimation du stipe seulement, pas une validation : le palmier reste fermé tant qu’une personne ne l’a pas validé.',
      inputProblems: 'Vérifiez les valeurs :',
      problems: {
        'hollow-too-big': 'Le creux est aussi large que le tronc.',
        'attach-above-palm':
          'La fixation est au-dessus de la hauteur du palmier.',
        'lean-too-big':
          'Une inclinaison de plus de 30° demande un arboriste, pas une formule.',
      },
      bad: 'Chaque dimension, la résistance et le coefficient doivent être supérieurs à 0.',
      capacityOnly: (cap: string, at: string) =>
        `Le stipe supporte jusqu’à ${cap} kN de traction horizontale à ${at} m, selon cette estimation.`,
      over: (pull: string, cap: string) =>
        `Les câbles tirent ${pull} kN : plus que les ${cap} kN que le stipe supporte selon cette estimation.`,
      within: (pull: string, cap: string, pct: string) =>
        `Les câbles tirent ${pull} kN sur les ${cap} kN que le stipe supporte selon cette estimation (${pct} %).`,
      metrics: {
        capacity: 'Traction maximale, stipe',
        used: 'Utilisé par les câbles',
        weakest: 'Section la plus faible',
        diameter: 'Diamètre à 1 m',
        modulus: 'Module de flexion à cet endroit',
        allowed: 'Contrainte admissible',
      },
      aboveGround: 'au-dessus du sol',
      steps: {
        diameter: 'Diamètre à partir de la circonférence',
        modulus: 'Module de flexion à la hauteur la plus faible (d : le creux)',
        allowed:
          'Contrainte admissible : résistance divisée par le coefficient de sécurité',
        moment: 'Moment de flexion à la hauteur z',
        capacity:
          'Traction horizontale maximale qui garde chaque section en dessous',
        used: 'La traction des câbles à la section la plus faible',
      },
      saveLead:
        'Enregistré sur la page du palmier, pour la personne qui le valide.',
      savePalm: 'Enregistrer sur le palmier',
      saved: 'Enregistré sur le palmier.',
    },
    clips: {
      clip: (n: string) => `Serre-câble ${n}`,
      bad: 'Deux serre-câbles ou plus, et un retour plus long qu’eux.',
      steps: {
        first: 'Le premier, contre la cosse',
        last: 'Le dernier, à une selle du bout',
        gap: 'Les autres, également répartis',
      },
    },
    timber: {
      metrics: {
        stress: 'Contrainte de flexion',
        deflection: 'Flèche',
        moment: 'Moment fléchissant',
        shear: 'Effort tranchant à l’appui',
        shearStress: 'Contrainte de cisaillement',
      },
      ofAllowable: (pct: string) => `${pct} % de l’admissible`,
      shearNotChecked: 'Non vérifié : pas de cisaillement admissible saisi.',
      limit: (mm: string) => `limite ${mm} mm`,
      ok: 'Dans les deux limites.',
      notOk:
        'Une limite est dépassée : une section plus forte ou une portée plus courte.',
      bad: 'Chaque valeur doit être supérieure à 0.',
      steps: {
        line: 'Charge le long de la poutre',
        moment: 'Moment, poutre sur deux appuis',
        modulus: 'Module de section',
        stress: 'Contrainte de flexion',
        deflection: 'Flèche face à sa limite',
        shear: 'Contrainte de cisaillement aux appuis',
      },
    },
    weld: {
      metrics: {
        resistance: 'Résistance',
        throat: 'Gorge',
        strength: 'Résistance de calcul',
      },
      ok: (kn: string) => `Tient la charge de ${kn} kN.`,
      notOk: (kn: string) =>
        `Moins que la charge de ${kn} kN : une soudure plus longue ou plus forte.`,
      noLoad: 'Saisissez la charge pour la comparer à la résistance.',
      notCounted:
        'L’EN 1993-1-8 ne compte pas un cordon aussi mince ou aussi court comme porteur : voyez les valeurs signalées.',
      bad: 'Chaque valeur doit être supérieure à 0.',
      steps: {
        throat: 'Gorge, la partie la plus mince',
        strength: 'Résistance au cisaillement (EN 1993-1-8, simplifiée)',
        resistance: 'Résistance de cette longueur',
      },
    },
    concrete: {
      shape: 'Massif',
      round: 'Rond',
      square: 'Carré',
      metrics: {
        volume: 'Béton',
        cement: 'Ciment',
        sand: 'Sable',
        gravel: 'Gravier',
        water: 'Eau',
        addWater: 'Eau à verser',
      },
      bags: (count: string) => `${count} sacs`,
      sandWater: (total: string, sand: string) =>
        `${total} L pour le rapport, moins ${sand} L apportés par le sable`,
      bad: 'Vérifiez les nombres.',
      steps: {
        volume: 'Volume, avec le supplément',
        dry: 'Les matériaux secs prennent plus de place',
        cement: 'Ciment, selon sa part du dosage',
        water: 'Eau',
        sandWater: 'Moins l’eau du sable humide',
      },
    },
    cuts: {
      pieces: 'Pièces',
      piecesHint:
        'Une par ligne : longueur en mm, combien, un nom. Par exemple : 1200, 4, lisse',
      empty: 'Écrivez les pièces pour voir les barres à acheter.',
      metrics: {
        bars: 'Barres à acheter',
        waste: 'Chutes au total',
      },
      tooLong: (labels: string) => `Plus long qu’une barre : ${labels}`,
      bad: 'Écrivez chaque pièce ainsi : longueur, nombre, nom.',
      steps: {
        rule: 'La plus longue d’abord, chacune dans la première barre où elle tient',
      },
    },
    units: {
      value: 'Valeur',
      from: 'De',
      to: 'Vers',
    },
  },
  advice: {
    title: 'Solutions proposées',
    lead: 'Tirées d’une liste fixe ; l’application calcule les chiffres de chacune, jamais l’assistant. C’est vous qui décidez.',
    asking: 'Question en cours…',
    off: 'L’assistant n’est pas configuré dans cette version.',
    offline: 'L’assistant a besoin de réseau.',
    busy: 'L’assistant est occupé ; réessayez dans une minute.',
    failed: 'Pas de réponse cette fois.',
    tryIt: 'Essayer',
    options: {
      'more-sag': 'Plus de flèche',
      'stronger-cable': 'Un câble plus résistant',
      'split-span': 'Couper la portée par un appui',
      'raise-high-anchor': 'Monter l’ancrage haut',
      'lower-low-anchor': 'Descendre l’ancrage bas',
      'lighter-rider-limit': 'Une limite de poids plus basse',
      'check-inputs': 'Vérifier les données',
      'lower-attachment': 'Fixer plus bas sur le tronc',
      'add-backstay': 'Ajouter un hauban pour équilibrer',
      'share-between-palms': 'Répartir la traction entre palmiers',
      'steel-post': 'Utiliser un poteau acier',
      'pull-test': 'Faire un essai de traction',
      'arborist-assessment':
        'Le faire évaluer par un arboriste ou un ingénieur',
      'fix-defect-first': 'Traiter d’abord le défaut',
      'move-element': 'Déplacer l’élément sur un autre palmier',
    },
  },
  sighting: {
    start: 'Viser avec la caméra',
    stop: 'Fermer la caméra',
    how: 'Tenez le téléphone droit et mettez la croix sur le pied, là où le tronc touche le sol.',
    eye: 'Hauteur de vos yeux',
    eyeHint:
      'Du sol à vos yeux, debout. Mesurez-la une fois : cela marche sur un sol plat.',
    take: 'Prendre cette distance',
    tooFlat: 'Visez plus bas : le pied est trop près de l’horizon.',
    noEye: 'Saisissez d’abord la hauteur de vos yeux.',
    noCompass: 'Pas de boussole sur ce téléphone : seule la distance est lue.',
    denied:
      'Le téléphone a refusé les capteurs de mouvement. Autorisez-les dans les réglages du navigateur.',
    noSensor: 'Cet appareil n’a pas de capteur de mouvement.',
  },
  tests: {
    title: 'Essais',
    lead: 'Essais de chantier pour le béton, le sable et le bois : comment les faire, la norme suivie, et les calculs.',
    libraryLead:
      'Ouvrez un essai pour voir le matériel, les étapes et la lecture. Chacun renvoie là où ses valeurs servent.',
    tabs: {
      library: 'Tous les essais',
      slump: 'Affaissement',
      strength: 'Résistance',
      moisture: 'Eau %',
    },
    kit: 'Matériel',
    how: 'Comment',
    read: 'Lecture',
    related: 'Liens',
    openTool: (tool: string) => `Ouvrir l’outil ${tool}`,
    howToTest: (name: string) => `Comment faire : ${name}`,
    fromDesign: 'Selon l’étude…',
    slumpMm: 'Affaissement mesuré',
    slumpTarget: 'Classe demandée par l’étude',
    slumpIs: (cls: string) => `Classe ${cls} (EN 206)`,
    between: (below: string) =>
      `Entre ${below} et la classe suivante : recommencez`,
    tooStiff: 'Moins de 10 mm : trop ferme pour cet essai',
    asAsked: 'conforme',
    notAsked: 'pas la classe demandée',
    slumpWater:
      'Trop liquide : n’ajoutez ni ciment ni eau sur place, voyez le fournisseur ou refaites. Trop ferme : n’ajoutez jamais simplement de l’eau.',
    specimen: 'Éprouvette',
    strengthClass: 'Classe demandée par l’étude',
    age: 'Âge à l’essai',
    days: 'jours',
    loads: 'Charges de rupture du labo, kN',
    loadsHint: 'Une par ligne ou séparées par des espaces : 690 705 672',
    specimenN: (n: number) => `Éprouvette ${n}`,
    mean: (mean: string, fck: string) => `Moyenne ${mean} MPa, fck ${fck} MPa`,
    meanRule: (min: string) =>
      `Moyenne d’au moins ${min} MPa (fck + 4, EN 206)`,
    eachRule: (min: string, lowest: string) =>
      `Chacune d’au moins ${min} MPa (fck − 4) ; la plus basse ${lowest}`,
    needThree:
      'EN 206 lit au moins 3 résultats : faites-en d’autres avant de décider.',
    early:
      'Avant 28 jours, ce n’est qu’un premier signe : les résultats à 28 jours décident.',
    fail: 'Sous la norme : ne chargez pas l’élément. Voyez l’ingénieur (cubes, carottage).',
    pickClass:
      'Choisissez la classe de l’étude pour lire les résultats selon EN 206.',
    material: 'Matériau',
    pan: 'Plat vide',
    panHint: 'Laissez vide si vous pesez sans plat.',
    wet: 'Plat + échantillon humide',
    dry: 'Plat + échantillon séché',
    moistureFormula: 'eau % = (humide − sec) / (sec − plat) × 100',
    moistureIs: (pct: string) => `${pct} % d’eau (du poids sec)`,
    moistureBad:
      'Le poids sec doit être inférieur au poids humide, et les deux au-dessus du plat.',
    useInMix: 'L’utiliser dans le calcul du béton',
    timberLimit:
      'La limite vient du classement du bois et de la fiche du traitement.',
    materials: {
      sand: 'Sable',
      gravel: 'Gravier',
      timber: 'Bois',
      soil: 'Sol',
    },
    specimens: {
      'cube-150': 'Cube 150',
      'cube-100': 'Cube 100',
      'cylinder-150': 'Cylindre 150',
      'cylinder-100': 'Cylindre 100',
    },
    forItem: 'Essais associés',
    forGuide: 'Essais',
    links: {
      calc: 'Calcul du béton',
      measure: 'Niveau du téléphone',
      weather: 'Limites météo pour le béton',
      library: 'Bibliothèque',
      safety: 'Guide de sécurité',
      measureSand: 'Mesurer l’eau du sable',
      slumpIt: 'Essai d’affaissement',
      cubes: 'Faire des cubes',
      beforePour: 'Vérifier une fondation avant de couler',
      fromLibrary: 'Essais de chantier (béton, sable, bois) →',
      temperature: 'Vérifier la température du béton',
    },
  },
  ar: {
    heightLead:
      'La hauteur du téléphone au-dessus du sol, avec ARCore : visez le sol et fixez-le, puis tenez le téléphone là où il faut la hauteur. Précis à quelques centimètres.',
    aimFloor: 'Visez le sol avec l’anneau, puis touchez Fixer le sol.',
    holdPhone:
      'Tenez le téléphone là où il faut la hauteur : c’est son bord haut qui compte.',
    aboveAimed: 'Au-dessus du point visé',
    aboveFloor: 'Téléphone au-dessus du sol',
    setFloor: 'Fixer le sol',
    setFloorAgain: 'Refixer le sol',
    useHeight: 'Garder cette hauteur',
    lead: 'Mesurez au sol avec la caméra, comme un mètre : posez l’anneau sur un point, touchez, marchez, touchez.',
    start: 'Lancer le mètre RA',
    close: 'Fermer',
    addPoint: 'Ajouter un point',
    undo: 'Annuler',
    clear: 'Effacer',
    checking: 'Vérification de la réalité augmentée…',
    scanning: 'Balayez lentement le sol jusqu’à voir l’anneau.',
    aim: 'Posez l’anneau sur le premier point et touchez « Ajouter un point ».',
    next: 'Posez l’anneau sur le point suivant et touchez « Ajouter un point ».',
    total: 'Total',
    last: 'Dernier segment',
    use: 'Utiliser cette distance',
    unsupported:
      'Le mètre RA demande Chrome sur un téléphone Android avec les services Google Play pour la RA. Sinon, visez avec la caméra ci-dessus.',
    failed: 'La RA n’a pas pu démarrer. Autorisez la caméra et réessayez.',
    accuracy:
      'En général à 1–2 % près sur un sol texturé en plein jour ; moins sûr sur un sol uni ou brillant et au-delà de 10 m.',
  },
  guide: {
    title: 'Guide',
    lead: 'La construction en huit étapes, d’un téléphone prêt pour le terrain à un parcours remis au parc. Chaque étape se coche d’elle-même d’après ce que vous enregistrez.',
    progress: (done: string, total: string) =>
      `${done} étapes faites sur ${total}`,
    done: 'Fait',
    nothingYet: 'Rien pour l’instant',
    count: (done: string, total: string) => `${done} sur ${total}`,
    cardTitle: 'Guide',
    cardNext: (i: string, total: string, title: string) =>
      `Étape ${i} sur ${total} : ${title}`,
    cardDone: 'Toutes les étapes sont faites.',
    gpsOk: (acc: string) => `Le GPS fonctionne ici (± ${acc} m).`,
    walkAdded: (code: string, acc: string) =>
      `${code} ajouté là où vous êtes (± ${acc} m). Mesurez maintenant sa circonférence.`,
    girth: (code: string) => `${code} : circonférence à 1 m`,
    saveGirth: 'Enregistrer, puis aller au palmier suivant',
    girthSaved: (code: string) =>
      `${code} enregistré. Allez au palmier suivant et ajoutez-le.`,
    morePalm: 'Plus sur ce palmier',
    stillNeeds: 'Palmiers que le relevé n’a pas terminés :',
    gaps: { place: 'pas de position', girth: 'pas de circonférence' },
    lineNotDrawn: 'n’atteint pas sa fin sur le plan',
    lineNoPull: 'aucune traction enregistrée depuis le calcul du câble',
    palmCol: 'Palmier',
    estimateCol: 'Tronc',
    pullCol: 'Essai de traction',
    signCol: 'Validé',
    phone: {
      offline: 'L’application est sur le téléphone et s’ouvre sans réseau',
      eye: 'La hauteur de vos yeux est saisie, pour les distances à la caméra',
      gps: 'Le GPS a donné une position ici',
      testGps: 'Tester le GPS',
      setEye: 'Saisir la hauteur de mes yeux',
    },
    steps: {
      phone: {
        title: 'Préparer le téléphone',
        why: 'Sur le terrain, il peut ne pas y avoir de réseau, et la caméra, la boussole et le GPS font les mesures.',
        todo: [
          'Ouvrez l’application une fois avec du réseau, puis ajoutez-la à l’écran d’accueil.',
          'Autorisez la caméra, les capteurs de mouvement et la localisation quand c’est demandé.',
          'Dans Mesurer, saisissez une fois la hauteur de vos yeux.',
        ],
        go: 'Mesurer',
      },
      walk: {
        title: 'Relever les palmiers',
        why: 'Chaque palmier qui peut porter quelque chose a besoin d’une étiquette, d’une position et de ses mesures.',
        todo: [
          'Tenez-vous contre le tronc et ajoutez le palmier là où vous êtes.',
          'Mesurez sa circonférence à 1 m du sol ; étiquetez le tronc avec son code.',
          'Plus tard, sur sa page : hauteur et hauteur de fixation (caméra), inclinaison (niveau), photos, défauts.',
        ],
        go: 'Palmiers',
      },
      plan: {
        title: 'Dessiner le parcours sur le plan',
        why: 'L’emplacement des tours, plateformes et lignes décide de chaque traction sur chaque palmier.',
        todo: [
          'Déposez les tours et plateformes du plateau sur la carte.',
          'Déposez chaque ligne sur son départ, puis touchez le palmier ou la tour où elle arrive.',
          'La longueur de chaque ligne s’affiche sur le plan.',
        ],
        go: 'Ouvrir le plan',
      },
      cables: {
        title: 'Dimensionner chaque ligne',
        why: 'Le calcul du câble donne la traction de chaque ligne sur ses palmiers, dont toutes les vérifications suivantes ont besoin.',
        todo: [
          'Depuis le plan, ouvrez chaque ligne dans le calcul du câble.',
          'Saisissez les valeurs de la fiche technique du câble et l’usager.',
          'Enregistrez les tractions sur les palmiers aux deux bouts.',
        ],
        go: 'Calculs',
      },
      palms: {
        title: 'Vérifier chaque palmier qui porte quelque chose',
        why: 'Un palmier n’ouvre que lorsqu’une personne le valide. Donnez-lui l’estimation du tronc et un essai de traction.',
        todo: [
          'Sur la page du palmier, calculez l’estimation du tronc.',
          'Faites un essai de traction et enregistrez ses paliers.',
          'Enregistrez la validation de la personne qui pèse les deux.',
        ],
        go: 'Palmiers',
      },
      stock: {
        title: 'Réunir le matériel',
        why: 'Ce dont les éléments ont besoin, face à ce qui est en stock.',
        todo: [
          'Donnez à chaque élément sa liste de pièces.',
          'Achetez ce que le stock montre manquant ; enregistrez-le à l’arrivée.',
        ],
        go: 'Stock',
      },
      safety: {
        title: 'La sécurité avant le travail',
        why: 'Le travail en hauteur, le travail à chaud et le levage demandent des guides approuvés et une causerie avec l’équipe.',
        todo: [
          'Lisez et approuvez chaque guide de sécurité dans votre langue.',
          'Tenez une causerie sécurité et enregistrez qui était là.',
          'Délivrez un permis avant tout travail à chaud ou en hauteur.',
        ],
        go: 'Sécurité',
      },
      build: {
        title: 'Construire et remettre',
        why: 'Chaque élément passe de prévu à construit, vérifié, puis remis au parc.',
        todo: [
          'Faites avancer chaque élément à mesure qu’il est construit et vérifié.',
          'Remettez-le quand ses palmiers sont validés.',
        ],
        go: 'Éléments',
      },
    },
  },
  plan: {
    gamesRow: 'Jeux',
    siteRow: 'Le site',
    gpsHere: 'J’y suis : le placer à ma position GPS',
    gpsStart: 'Je suis au départ : placer le départ par GPS',
    gpsPlaced: (code: string, acc: string) =>
      `${code} déplacé là où vous êtes (± ${acc} m).`,
    gpsTies: (code: string, acc: string) =>
      `Position GPS de ${code} enregistrée (± ${acc} m) : elle cale maintenant le plan sur la carte.`,
    gpsNeedsTie:
      'Pour le placer par GPS, enregistrez d’abord la position GPS d’un palmier ou d’un élément déjà sur le plan, en vous tenant à côté.',
    gpsHint:
      'Sur un grand site, le GPS le place mieux qu’un dépôt à l’œil. Tenez-vous à côté, à découvert : précis à quelques mètres.',
    armedGps: 'Là où je suis (GPS)',
    fenceTap: 'Touchez chaque angle de la clôture sur la carte…',
    addCorners: 'Ajouter des angles : touchez-les sur la carte',
    cornerHere: 'Ajouter un angle là où je suis (GPS)',
    cornerAdded: (code: string, n: number) => `${code} : angle ${n} ajouté.`,
    removeCorner: 'Retirer le dernier angle',
    fenceLead:
      'Longez la clôture et ajoutez un angle par GPS à chaque tournant, ou touchez-les sur la carte.',
    title: 'Plan du site',
    lead: 'Où sont les palmiers et où va chaque jeu, vu d’en haut. Glissez pour déplacer ; déposez un jeu du bac sur la carte.',
    addTitle: 'Ajouter au plan',
    close: 'Fermer',
    more: 'Plus',
    unplacedCount: (n: number) =>
      n === 1
        ? '1 palmier n’est pas encore sur la carte.'
        : `${n} palmiers ne sont pas encore sur la carte.`,
    tray: 'Glisser sur la carte',
    shifted: 'Placé juste à côté, pour ne rien recouvrir.',
    undo: 'Annuler',
    deleted: (code: string) => `${code} supprimé.`,
    restored: 'Rétabli.',
    delete: 'Supprimer ce jeu',
    cannotDelete: 'Réceptionné : il ne peut plus être supprimé.',
    nudge: 'Déplacer de 50 cm',
    nudgeDir: { n: 'Nord', s: 'Sud', w: 'Ouest', e: 'Est' },
    trayHint:
      'Glissez-en un sur la carte, ou touchez-le puis touchez la carte.',
    placeTap: (what: string) => `Touchez la carte pour placer : ${what}`,
    cancel: 'Annuler',
    unplaced: 'Palmiers pas encore sur la carte',
    allPlaced: 'Tous les palmiers sont sur la carte.',
    noPalms:
      'Pas encore de palmier : déposez un nouveau palmier sur le plan, ou ajoutez-en un là où vous êtes.',
    palms: 'Palmiers',
    newPalm: 'Nouveau palmier',
    palmAdded: (code: string) => `${code} ajouté. Ouvrez-le pour le mesurer.`,
    palmHereButton: 'Ajouter un palmier là où je suis',
    palmHereHint:
      'Tenez-vous contre le tronc : le téléphone écoute le GPS quelques secondes. Précis à quelques mètres.',
    palmHere: (code: string, acc: string) =>
      `${code} ajouté là où vous êtes (± ${acc} m).`,
    palmHereUnplaced: (code: string) =>
      `${code} ajouté avec sa position GPS. Pour le mettre sur ce plan, placez-vous d’abord à un palmier déjà sur le plan et enregistrez sa position.`,
    pinHere: 'Je suis à ce palmier : enregistrer sa position GPS',
    pinHint:
      'Pas encore de position GPS. En enregistrer une, au pied du palmier, relie le plan à la carte.',
    hasFix: (lat: string, lon: string) => `GPS : ${lat}, ${lon}`,
    pinned: (code: string, acc: string) =>
      `Position GPS de ${code} enregistrée (± ${acc} m).`,
    locating: 'Écoute du GPS…',
    gpsFailed: {
      unsupported: 'Ce téléphone ne donne pas de position GPS à l’application.',
      denied:
        'La localisation est bloquée pour cette application : autorisez-la dans les réglages du site du navigateur.',
      unavailable: 'Aucune position GPS reçue : réessayez à découvert.',
    },
    northUp: 'Nord en haut',
    turnLeft: 'Tourner le plan à gauche',
    turnRight: 'Tourner le plan à droite',
    layers: 'Fond de carte',
    noSatellite:
      'Pas de satellite : les offres gratuites exigent un compte payant ou une clé. Deux doigts font tourner le plan.',
    layerNames: {
      osm: 'Rues (OpenStreetMap)',
      hot: 'Humanitaire (plus de détails)',
      topo: 'Relief (OpenTopoMap)',
      none: 'Sans carte',
    },
    mapToggle: 'Carte sous le plan',
    contributors: 'contributeurs',
    mapHint:
      'Pour avoir la carte sous le plan, placez-vous à un palmier du plan et enregistrez sa position GPS (ou ajoutez un palmier là où vous êtes).',
    fromGps: (n: number) => `En placer ${n} par GPS`,
    gpsNote:
      'Le GPS est précis à quelques mètres : glissez-les là où ils sont vraiment.',
    zoomIn: 'Zoomer',
    zoomOut: 'Dézoomer',
    fit: 'Tout afficher',
    north: 'N',
    metres: (m: string) => `${m} m`,
    mapLabel: 'Plan du site : palmiers et jeux vus d’en haut, nord en haut',
    selected: 'Sélection',
    nothingSelected:
      'Touchez un palmier ou un jeu sur la carte pour le voir, le relier ou le déplacer.',
    length: (m: string) => `Longueur sur le plan : ${m} m`,
    incomplete: 'Un palmier de cette ligne n’est pas encore sur la carte.',
    hangsOn: 'Passe par',
    startsAt: (what: string) => `Part de ${what}`,
    addPalm: 'Ajouter un palmier : touchez-le sur la carte',
    pickPalm: 'Touchez le palmier sur la carte…',
    endsAt: (what: string) => `Arrive à ${what}`,
    nearbyEnds: 'Arrivées les plus proches, depuis son dernier point :',
    connected: (line: string, to: string) =>
      `${line} va maintenant jusqu’à ${to}.`,
    dragEnd: 'Glissez le bout de la ligne là où elle arrive',
    removeLast: 'Retirer le dernier palmier',
    unplace: 'Retirer de la carte',
    openPalm: 'Ouvrir le palmier',
    openElements: 'Ouvrir dans Éléments',
    toCable: 'Ouvrir dans le calcul du câble',
    sightFrom: 'Placer en visant',
    sightLead: (from: string) =>
      `Placez-vous à ${from}. Visez le pied du palmier à placer : sa distance et sa direction le mettent sur la carte.`,
    sightPick: 'Palmier à placer',
    sightNeedsPlaced:
      'Placez d’abord un palmier ou une tour en le glissant : on vise depuis lui.',
    sightPlaced: (code: string) => `${code} placé par la visée.`,
    created: (code: string) =>
      `${code} ajouté au plan. Nommez-le sous Éléments.`,
    moved: 'Déplacé.',
    scale:
      'Les distances sont une esquisse (GPS, visées, glisser) : mesurez au ruban tout ce qui compte.',
    status: {
      signed: 'Validé',
      other: 'Pas validé',
    },
  },
  measure: {
    title: 'Mesurer',
    lead: 'Le téléphone comme niveau, inclinomètre, boussole et télémètre. Calibrez-le, et gardez les mesures comme des notes, pas comme un relevé de géomètre.',
    tabs: {
      level: 'Niveau',
      lean: 'Inclinaison du tronc',
      height: 'Hauteur',
      compass: 'Boussole',
      gps: 'Distance',
    },
    start: 'Démarrer les capteurs',
    denied:
      'Le téléphone a refusé les capteurs de mouvement. Autorisez-les dans les réglages du navigateur.',
    noSensor: 'Cet appareil n’a pas de capteur de mouvement.',
    along: (deg: string) => `Longueur : ${deg}°`,
    across: (deg: string) => `Largeur : ${deg}°`,
    steady: 'Stable',
    moving: 'Ne bougez plus…',
    calibrate: 'Calibrer (retournement)',
    flipFirst:
      'Lisez, retournez le téléphone bout pour bout au même endroit, relisez.',
    faceDownNow:
      'Face contre la surface : posez-le sur l’écran, immobile. Il vibre quand il a la mesure ; relevez-le pour la lire.',
    heldReading: (along: string, across: string) =>
      `Mesuré écran vers le bas : ${along}° en long, ${across}° en travers.`,
    clearHeld: 'Effacer',
    bumpHint:
      'Bosse de caméra (Pixel, la plupart des téléphones) ? Le dos n’est pas plat : posez le téléphone sur l’écran, ou faites une fois le test du retournement ci-dessous.',
    offsetBoth: (along: string, across: string) =>
      `Inclinaison propre au téléphone : ${along}° en long, ${across}° en travers (retirée désormais).`,
    phoneHeightTitle: 'Hauteur du téléphone au-dessus du sol (RA)',
    phoneHeightResult: (m: string) => `Téléphone au-dessus du sol : ${m} m`,
    phoneHeightKept:
      'Gardée : c’est aussi votre hauteur d’œil pour la méthode des angles.',
    howto: {
      title: 'Comment mesurer',
      alt: {
        level:
          'Un téléphone posé sur le dos penche à cause de la bosse de caméra ; posé sur l’écran, il est à plat.',
        lean: 'Le téléphone tenu à plat contre le tronc ; l’angle avec la verticale est l’inclinaison.',
        height:
          'À une distance mesurée du palmier, visez son pied, puis son sommet.',
        'phone-height':
          'Le téléphone tenu en hauteur, l’anneau au sol, la hauteur entre les deux.',
        compass:
          'Le téléphone à plat, bord haut pointé dans la direction voulue.',
        sighting: 'La croix de la caméra sur le pied du palmier.',
        ar: 'Deux points posés au sol et la ligne entre eux.',
        gps: 'Deux repères GPS et la distance entre eux, à quelques mètres près.',
      },
      steps: {
        level: [
          'Touchez Démarrer et autorisez les capteurs de mouvement.',
          'Téléphone avec bosse de caméra : posez-le sur l’écran. Il vibre quand il a la mesure ; relevez-le pour la lire.',
          'Ou posez-le sur le dos et faites une fois le test du retournement : Lire, retournez-le bout pour bout au même endroit, Lire retourné.',
          '0° dans les deux sens, c’est de niveau.',
        ],
        lean: [
          'Touchez Démarrer.',
          'Plaquez le long bord du téléphone contre le tronc, écran vers vous, bord haut vers le haut.',
          'Restez immobile jusqu’à « stable ».',
          'Choisissez le palmier et enregistrez l’inclinaison.',
        ],
        height: [
          'Mesurez au mètre la distance jusqu’au pied du palmier (ou donnez votre hauteur d’œil).',
          'Touchez Viser avec la caméra ; mettez la croix sur le pied du tronc et touchez Pied.',
          'Mettez la croix sur le sommet (ou le point d’ancrage) et touchez Sommet.',
          'Lisez la hauteur, puis enregistrez-la sur le palmier.',
        ],
        'phone-height': [
          'Touchez Démarrer la RA (Android avec ARCore, comme un Pixel).',
          'Visez le sol près de vous avec l’anneau et touchez Fixer le sol.',
          'Levez le téléphone là où il faut la hauteur : c’est son bord haut qui compte.',
          'Touchez Garder cette hauteur. Elle remplit aussi votre hauteur d’œil.',
        ],
        compass: [
          'Touchez Démarrer et calibrez une fois avec le soleil ou deux palmiers (plus bas).',
          'Tenez le téléphone à plat, bord haut vers ce que vous visez.',
          'Lisez le cap ; éloignez-vous de l’acier, des voitures et des câbles.',
        ],
        sighting: [
          'Placez-vous à un palmier déjà sur le plan.',
          'Mettez la croix de la caméra sur le pied du palmier à placer.',
          'Sa distance et sa direction le placent sur la carte.',
        ],
        ar: [
          'Touchez Démarrer la RA et bougez lentement jusqu’à ce que l’anneau soit au sol.',
          'Touchez pour poser le premier point, marchez, touchez le suivant.',
          'Lisez chaque longueur et le total ; gardez la dernière comme distance.',
        ],
        gps: [
          'Au premier point, à découvert, marquez A.',
          'Marchez jusqu’au second et marquez B.',
          'Lisez la distance : précise à quelques mètres, mesurez au mètre ce qui compte.',
        ],
      },
    },
    readFirst: 'Première lecture',
    readTurned: 'Lecture retournée',
    offset: (deg: string) => `Décalage du capteur : ${deg}° (retiré désormais)`,
    lean: (deg: string) => `${deg}° de la verticale`,
    leanHow: 'Posez le long bord du téléphone à plat contre le tronc.',
    leanToward: 'Penche vers',
    heightHow:
      'Mesurez au mètre la distance au tronc. Visez le sommet avec le bord haut du téléphone, puis le pied.',
    distance: 'Distance au tronc, au mètre',
    distanceHint: 'Au sol, de là où vous êtes jusqu’au tronc.',
    eyeHeight: 'Pas de mètre ? Hauteur de vos yeux',
    eyeHint:
      'Sur sol plat, elle donne la distance depuis l’angle du pied. Laissez la distance vide pour l’utiliser.',
    fromEye: (m: string, error: string) =>
      `Distance depuis la hauteur des yeux : ${m} m (± ${error} m)`,
    footTooFlat:
      'Le pied est trop près de l’horizon pour donner une distance : approchez-vous, ou mesurez-la.',
    sightCamera: 'Viser avec la caméra',
    stopSighting: 'Fermer la caméra',
    sightHow:
      'Tenez le téléphone droit. Placez la croix sur le pied et prenez-le, puis sur le sommet.',
    aimTop: 'Prendre l’angle du sommet',
    aimFoot: 'Prendre l’angle du pied',
    topAngle: (deg: string) => `Sommet : ${deg}°`,
    footAngle: (deg: string) => `Pied : ${deg}°`,
    heightResult: (m: string, error: string) =>
      `Hauteur ≈ ${m} m (± ${error} m)`,
    heading: (deg: string, point: string) => `${deg}° ${point}`,
    noCompass: 'Ce téléphone ne donne pas de cap.',
    cal: {
      title: 'Étalonner la boussole',
      lead: 'La boussole d’un téléphone se trompe souvent de 5 à 15°, et autrement sur chaque téléphone. Étalonnez-la une fois sur une direction connue sans elle ; la correction est enregistrée sur ce téléphone et utilisée par tous les outils qui lisent une direction, la caméra et les calculateurs compris.',
      figureEight:
        'Loin des voitures, des fers à béton et des poteaux métalliques, faites trois lents « 8 » avec le téléphone : cela réveille sa boussole.',
      chooseReference: 'Choisissez le long de quoi viser :',
      references: { sun: 'Une ombre', palms: 'Deux palmiers du plan' },
      sunHow:
        'Suspendez une ficelle lestée (ou dressez un piquet mis d’aplomb avec Niveau) au soleil. Posez le téléphone à plat au sol le long de son ombre, le bord du haut pointé à l’opposé de la ficelle.',
      sunNow: (alt: string, az: string) =>
        `Le soleil est à ${alt}° de haut, vers ${az}° : l’ombre pointe à l’opposé.`,
      palmsHow:
        'Placez-vous au premier palmier, tenez le téléphone à plat, et pointez son bord du haut vers le tronc du second.',
      palmsNone:
        'Moins de deux palmiers ont une position GPS : utilisez une ombre, ou placez d’abord des palmiers sur le plan.',
      from: 'Debout au',
      to: 'Visez le',
      palmLine: (m: string, deg: string, err: string) =>
        `À ${m} m l’un de l’autre, vers ${deg}° ; leurs positions GPS laissent jusqu’à ±${err}°.`,
      hold: 'Restez immobile deux secondes, puis touchez Étalonner.',
      calibrate: 'Étalonner',
      forget: 'Oublier l’étalonnage',
      sunLow:
        'Le soleil est trop bas pour une ombre nette : attendez, ou utilisez deux palmiers.',
      sunHigh:
        'Le soleil est trop haut : l’ombre est trop courte pour viser. Utilisez deux palmiers, ou revenez plus tard dans la journée.',
      pickPalms: 'Choisissez le palmier où vous êtes et celui que vous visez.',
      palmsClose: (err: string) =>
        `Ces palmiers sont trop proches pour leurs positions GPS : la ligne peut être fausse de ±${err}°. Choisissez-en deux plus éloignés, ou utilisez une ombre.`,
      noReadings:
        'La boussole n’a pas encore donné assez de mesures : tenez le téléphone à plat un instant de plus.',
      shaky: (deg: string) =>
        `La mesure a bougé de ${deg}° : posez le téléphone ou tenez-le plus stable, puis recommencez.`,
      compassSaved: (deg: string, err: string) =>
        `Enregistré sur ce téléphone : chaque direction est corrigée de ${deg}° (±${err}°).`,
      corrected: (raw: string, deg: string) =>
        `Le téléphone lit ${raw}° ; corrigé de ${deg}°.`,
      notCalibrated:
        'Non étalonnée : les directions peuvent être fausses de 10° ou plus. Étalonnez ci-dessous.',
      stale: (days: string) =>
        `Étalonnée il y a ${days} jours : vérifiez-la, le téléphone a pu changer.`,
      savedOn: (date: string, ref: string, err: string) =>
        `Étalonnée le ${date} (${ref}), ±${err}°.`,
      toCable: 'Utiliser cette direction dans le calcul de câble',
      levelSaved: 'Étalonnage du niveau enregistré sur ce téléphone.',
      levelOn: (date: string) => `Enregistré le ${date}.`,
    },
    compassNote:
      'L’acier proche fausse la boussole : éloignez-vous des câbles et des véhicules.',
    camTitle: 'Avec la caméra',
    camLead:
      'Visez le pied d’un tronc pour savoir à quelle distance il est. Visez deux troncs depuis le même endroit pour avoir la distance entre eux.',
    sighted: (n: number, m: string, error: string) =>
      `${n}. ${m} m (± ${error} m)`,
    sightedToward: (deg: string, point: string) => `vers ${deg}° ${point}`,
    span: (m: string, error: string) =>
      `Entre les deux : ${m} m (± ${error} m)`,
    spanNeedsCompass:
      'La distance entre eux demande la boussole : ce téléphone n’a pas donné de direction.',
    clearSightings: 'Recommencer',
    toCable: 'Utiliser comme portée du câble',
    tapeUsed: 'Gardée comme distance mesurée, sous Hauteur.',
    arTitle: 'Mètre RA',
    gpsTitle: 'Avec le GPS',
    pinA: 'Placer le point A',
    pinB: 'Placer le point B',
    gpsDistance: (m: string, accuracy: string) =>
      `${m} m (chaque point ± ${accuracy} m)`,
    gpsBearing: (deg: string) => `Direction A → B : ${deg}°`,
    gpsNote:
      'Le GPS est précis à quelques mètres : mesurez au mètre ce qui compte.',
    noGps:
      'Pas de position : autorisez la localisation, ou allez à ciel ouvert.',
    saveTo: 'Enregistrer sur un palmier',
    savedReading: 'Mesure enregistrée sur le palmier.',
    points: {
      N: 'N',
      NE: 'NE',
      E: 'E',
      SE: 'SE',
      S: 'S',
      SW: 'SO',
      W: 'O',
      NW: 'NO',
    },
  },
  weather: {
    fromNorms:
      'Issues des normes, pas encore vérifiées par vous : la prévision s’y réfère jusqu’à ce que vous enregistriez les vôtres. Touchez Modifier pour les changer.',
    title: 'Météo du chantier',
    lead: 'La prévision du parc comparée à vos limites pour chaque type de travail. Pour préparer seulement : le jour même, le vent mesuré sur place décide.',
    task: 'Travail',
    limits: 'Vos limites',
    noLimits:
      'Fixez d’abord vos limites pour ce travail : selon la notice de la machine, de la grue ou du produit.',
    maxWind: 'Vent maximal (km/h)',
    maxRain: 'Pluie maximale (mm par heure)',
    minTemp: 'Température minimale (°C)',
    maxTemp: 'Température maximale (°C)',
    limitProblems: {
      'bad-number': 'Les limites sont des nombres ; vent et pluie à 0 ou plus.',
      'missing-source': 'Indiquez d’où viennent les limites.',
      'min-above-max': 'La température minimale dépasse la maximale.',
    },
    noForecast: 'Pas encore de prévision : elle arrive avec le réseau.',
    old: 'Cette prévision est ancienne.',
    gustNote:
      'Les rafales ne sont pas prévues ici : le vent moyen est affiché, les rafales sont plus fortes.',
    tasks: {
      welding: 'Soudure',
      height: 'Travail en hauteur',
      lifting: 'Levage',
      concrete: 'Coulage du béton',
      painting: 'Peinture et traitement',
    },
    states: {
      ok: 'Dans les limites',
      near: 'Proche d’une limite',
      off: 'Au-delà d’une limite',
      'no-limits': 'Pas de limites',
    },
    reasons: {
      wind: 'vent',
      rain: 'pluie',
      cold: 'froid',
      heat: 'chaleur',
    },
  },
  howto: {
    title: 'Vidéos pratiques',
    lead: 'De courtes vidéos pour utiliser les outils et travailler en hauteur en sécurité, par thème. Celles dans votre langue d’abord.',
    note: 'Ce sont les vidéos d’autres personnes : elles montrent la façon générale de faire. La notice du fabricant de votre produit précis, et une vraie formation au travail en hauteur, priment toujours. Les guides écrits sont dans Sécurité.',
    toGuides: 'Ouvrir les guides de sécurité',
    topic: 'Thème',
    language: 'Langue',
    all: 'Toutes',
    anyLanguage: 'Toutes les langues',
    topics: {
      height: 'Travail en hauteur',
      rescue: 'Secours',
      cable: 'Câbles',
      tools: 'Outils électriques',
      steel: 'Soudure',
      wood: 'Bois',
      fixing: 'Scellements',
    },
    count: (n: number) => (n === 1 ? '1 vidéo' : `${n} vidéos`),
    none: 'Aucune vidéo pour ce choix pour l’instant.',
    play: 'Lire',
    by: (channel: string) => `Par ${channel}`,
    openOnYoutube: 'Ouvrir sur YouTube',
    offline: 'Pas de réseau : les vidéos ont besoin d’internet.',
    related: 'Vidéos',
  },
  safety: {
    title: 'Sécurité',
    lead: 'Comment utiliser les outils, et les permis pour le travail à chaud et en hauteur.',
    guides: 'Guides',
    draft:
      'Brouillon : pas encore approuvé par le propriétaire dans cette langue.',
    approved: 'Approuvé par le propriétaire.',
    approve: 'Je l’ai lu : l’approuver',
    wear: 'Porter',
    before: 'Avant de commencer',
    steps: 'Étapes',
    never: 'Jamais',
    tabs: {
      guides: 'Guides',
      emergency: 'Urgence',
      permits: 'Permis',
      talks: 'Causeries',
    },
    allTopics: 'Tous',
    approveAll: (n: number) => `Approuver les ${n} brouillons`,
    approveAllConfirm: (n: number) =>
      `Approuver les ${n} guides encore en brouillon, dans cette langue ? Seulement si vous les avez lus : chacun sera marqué approuvé par vous.`,
    approveAllYes: 'Oui, je les ai lus : approuver',
    approvedCount: (n: number, total: number) =>
      `${n} guides sur ${total} approuvés dans cette langue.`,
    videos: (n: number) => (n === 1 ? '1 vidéo' : `${n} vidéos`),
    emergency: {
      title: 'Urgence',
      call: 'Appeler',
      numbers: {
        samu: 'Ambulance (SAMU)',
        civil: 'Pompiers et secours (Protection civile)',
        police: 'Police',
      },
      checkNumbers:
        'Numéros nationaux de la Tunisie. Vérifiez-les auprès des autorités locales et affichez-les aussi sur le chantier.',
      site: 'Indications pour l’ambulance',
      siteLead:
        'Ce qu’il faudra dire au téléphone, prêt avant tout accident. Gardé sur ce téléphone.',
      address: 'Comment trouver le site',
      hospital: 'Hôpital le plus proche',
      firstAider: 'Secouriste sur place',
      saved: 'Enregistré sur ce téléphone.',
      hanging: 'Quelqu’un est suspendu dans son harnais',
      hangingSteps: [
        'Appelez à l’aide et composez le 190 tout de suite.',
        'Rester suspendu immobile devient dangereux en quelques minutes : descendez-le vite.',
        'S’il est conscient, il bouge les jambes ou se tient dans une boucle de pied.',
        'Descendez-le avec le kit de secours, comme à l’entraînement. Ne montez jamais sans votre propre ancrage.',
        'Une fois au sol, traitez-le comme toute victime jusqu’à l’arrivée des secours.',
      ],
      rescueGuide: 'Ouvrir le guide de secours',
      beforeUp: 'Avant que quiconque monte aujourd’hui',
      beforeUpLead: 'Cochez chaque point ; la liste repart à zéro chaque jour.',
      beforeUpChecks: [
        'Kit de secours sur place, et quelqu’un au sol qui sait l’utiliser',
        'Harnais, longe et connecteurs contrôlés par leur porteur',
        'Permis de travail en hauteur ouvert, zone dessous fermée',
        'Vent dans la limite (voir Météo)',
        'Téléphone chargé, avec réseau ou une radio',
        'Trousse de premiers secours sur place',
      ],
      allTicked: 'Tout est coché : travaillez prudemment.',
    },
    topics: {
      cable: 'Câble',
      wood: 'Bois',
      steel: 'Acier',
      height: 'Hauteur',
      fixing: 'Fixations et outils',
      palms: 'Palmiers',
    },
    permits: 'Permis',
    newPermit: 'Nouveau permis',
    permitKind: 'Type',
    kinds: {
      'hot-work': 'Travail à chaud',
      height: 'Travail en hauteur',
    },
    place: 'Où',
    startsAt: 'Du',
    endsAt: 'Au',
    checks: 'Avant de délivrer, chaque contrôle :',
    issue: 'Délivrer le permis',
    notReady: 'Cochez chaque contrôle et indiquez où et quand.',
    open: 'Ouvert',
    closed: 'Fermé',
    close: 'Fermer le permis',
    closeNote: 'Comment c’est laissé',
    issuedBy: (name: string) => `Délivré par ${name}`,
    noPermits: 'Aucun permis pour l’instant.',
    talks: 'Causeries sécurité',
    newTalk: 'Enregistrer une causerie',
    topic: 'Sujet',
    points: 'Points abordés, un par ligne',
    attendees: 'Présents, séparés par des virgules',
    noTalks: 'Aucune causerie pour l’instant.',
  },
};
