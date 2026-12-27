import type { TourText } from './tour-text';

export const TOUR_FR: TourText = {
  chapters: {
    basics: {
      title: 'Les bases',
      body: 'Le tableau, le menu, le travail hors réseau, la langue et l’apparence.',
    },
    daily: {
      title: 'La journée au parc',
      body: 'Contrôles, pannes, passages, rafale et planning.',
    },
    info: {
      title: 'Informations',
      body: 'Infos du parc, prévisions, passages et cinéma.',
    },
    safety: {
      title: 'Registres de sécurité',
      body: 'Plan d’urgence, matériel, inspections et certificats.',
    },
    incidents: {
      title: 'Incidents',
      body: 'Lire et signaler les incidents.',
    },
    planning: {
      title: 'Configurer le parc',
      body: 'Activités, listes, prix, horaires et plan d’urgence.',
    },
    admin: {
      title: 'Gérer l’app',
      body: 'Tableau de bord, équipe, état du système et journal.',
    },
    today: {
      title: 'Aujourd’hui',
      body: 'Ce qu’il faut faire maintenant, ce qui attend d’être envoyé, et le journal de chantier.',
    },
    site: {
      title: 'Chantier',
      body: 'Ce qu’on construit : le plan, le parc en 3D, les éléments, les palmiers, les essais et les outils de conception.',
    },
    guides: {
      title: 'Guides',
      body: 'Comment faire chaque travail : commencer ici, les vidéos, les guides de sécurité, les nœuds et le matériel, et la bibliothèque.',
    },
    tools: {
      title: 'Outils',
      body: 'Les calculateurs, mesurer avec le téléphone, le stock et la météo.',
    },
    team: {
      title: 'Équipe et accès',
      body: 'Qui se connecte, son rôle, et ce que chaque rôle peut faire.',
    },
    website: {
      title: 'Visiteurs',
      body: 'Réservations, soirées cinéma, entrée des billets, camping et site web.',
    },
    signs: {
      title: 'Panneaux',
      body: 'Concevez les panneaux du parc : modèles, normes vérifiées en direct, impression à la taille réelle.',
    },
  },
  steps: {
    welcome: {
      title: 'Bienvenue dans l’app',
      body: 'Une courte visite des écrans que vous utilisez. Suivant avance, Retour revient, et vous pouvez arrêter quand vous voulez : la visite se reprend depuis la page Visite.',
    },
    board: {
      title: 'Le tableau de bord du parc',
      body: 'Chaque activité dit si elle peut tourner maintenant : ouverte, en pause ou fermée, et pourquoi. Elle se ferme d’elle-même sur un contrôle échoué, un poste vide, trop de vent ou une inspection due.',
    },
    gust: {
      title: 'Le vent à la tour',
      body: 'La dernière rafale mesurée sur place. Les activités sensibles au vent se mettent en pause au-dessus de leur limite ou si la mesure est trop ancienne : faites-en une nouvelle pour les rouvrir.',
    },
    menu: {
      title: 'Se repérer',
      body: 'L’app a quatre espaces. Aujourd’hui : ce qui vous attend. Visiteurs : réservations, cinéma, camping et site web. Chantier : les travaux. Guides : comment faire, avec les outils. Sur un téléphone, ce sont les onglets du bas, et Menu contient l’équipe et les réglages. Vous ne voyez que ce que votre rôle permet.',
    },
    search: {
      title: 'Tout rechercher',
      body: 'Tapez un nom, un code de réservation, la fin d’un téléphone ou une page, et ouvrez-le aussitôt. Sur un ordinateur, Ctrl et K l’ouvrent de partout.',
    },
    offline: {
      title: 'Marche sans réseau',
      body: 'Ce que vous enregistrez est d’abord gardé sur ce téléphone, puis envoyé dès qu’il y a du réseau. Tant que quelque chose attend, une barre le dit ici, avec un bouton pour l’envoyer.',
    },
    language: {
      title: 'Votre langue',
      body: 'Arabe, français ou anglais, de droite à gauche pour l’arabe. Le choix reste sur ce téléphone ; les textes du propriétaire existent dans les trois.',
    },
    look: {
      title: 'Clair, sombre et couleurs',
      body: 'Choisissez l’apparence de l’app sur ce téléphone : clair ou sombre, et les couleurs du parc. Rien d’autre ne change.',
    },
    again: {
      title: 'La visite, à tout moment',
      body: 'Le « ? » en haut explique la page où vous êtes, en trois étapes, et peut vous montrer sur la page. Toutes les visites et vidéos y sont aussi.',
    },
    checks: {
      title: 'Contrôles d’ouverture et de fermeture',
      body: 'Avant l’ouverture d’une activité, sa liste d’ouverture se fait ici, point par point ; en fin de journée, celle de fermeture. Le tableau ne l’ouvre qu’une fois le contrôle d’ouverture réussi.',
    },
    fault: {
      title: 'Signaler une panne',
      body: 'Un problème dans la journée ? Signalez-le ici : l’activité se ferme aussitôt, et les personnes habilitées sont prévenues.',
    },
    clear: {
      title: 'Lever un arrêt',
      body: 'Une fois la panne réparée, une personne habilitée lève l’arrêt ici, en disant ce qui a été fait. C’est seulement alors que l’activité peut rouvrir.',
    },
    rides: {
      title: 'Compter les passages',
      body: 'Touchez +1 à chaque passage sur une activité ouverte, −1 pour corriger. Les comptes usent le matériel qui a une limite de passages et montrent les activités les plus fréquentées.',
    },
    wind: {
      title: 'Noter une rafale',
      body: 'Lisez l’anémomètre à la tour et entrez la rafale ici. C’est elle qui décide si les activités sensibles au vent tournent, jamais les prévisions.',
    },
    rota: {
      title: 'Le planning du jour',
      body: 'Qui tient chaque poste aujourd’hui. Un poste qui demande un certificat ne prend que quelqu’un qui en a un valide ce jour-là.',
    },
    park: {
      title: 'Infos du parc',
      body: 'Les horaires du jour, les prix et les règles pour les visiteurs : ce qu’on dit à quelqu’un à l’entrée. Elles restent sur le téléphone en cas de coupure.',
    },
    forecast: {
      title: 'Prévisions météo',
      body: 'Une semaine de prévisions pour planifier le personnel et les visiteurs, chaque activité face à sa limite. Pour planifier seulement : la rafale à la tour décide le jour même.',
    },
    'rides-page': {
      title: 'Passages',
      body: 'Deux semaines de passages par jour et par activité, et la part de chacune sur le mois.',
    },
    screenings: {
      title: 'Soirées cinéma',
      body: 'Préparez une séance avec sa capacité et sa licence de projection, puis comptez les entrées et sorties à la porte. Personne n’entre au-delà de la capacité ou sans licence.',
    },
    emergency: {
      title: 'Le plan d’urgence',
      body: 'Que faire et qui appeler, en premier. Il s’ouvre sans réseau : ouvrez-le une fois sur chaque téléphone.',
    },
    equipment: {
      title: 'Matériel',
      body: 'Chaque harnais, poulie et casque, avec ses contrôles et sa date de fin d’usage. Le matériel à contrôler ou refusé est hors service jusqu’à un contrôle réussi.',
    },
    inspections: {
      title: 'Inspections',
      body: 'Les contrôles de routine et l’inspection annuelle par un organisme, avec leurs dates. Celle qui bloque l’ouverture ferme son activité quand elle est en retard.',
    },
    qualifications: {
      title: 'Qualifications',
      body: 'Qui détient quel certificat, et jusqu’à quand. Le planning et le tableau s’en servent : un poste sans certificat laisse l’activité fermée.',
    },
    incidents: {
      title: 'Incidents',
      body: 'Accidents, presque-accidents et pannes, gardés tels qu’écrits. Les personnes chargées du suivi ajoutent des notes et les clôturent.',
    },
    report: {
      title: 'Signaler un incident',
      body: 'Écrivez-le à chaud, avec des photos si elles aident. Il part dès qu’il y a du réseau, et seules les personnes chargées du suivi peuvent le lire.',
    },
    activities: {
      title: 'Activités',
      body: 'Ajoutez ou modifiez une activité : ses noms, les postes nécessaires et sa limite de vent, fixée avec l’inspecteur. Sans limite, une activité sensible au vent reste fermée.',
    },
    checklists: {
      title: 'Listes de contrôle',
      body: 'Rédigez les listes d’ouverture et de fermeture de chaque activité dans les trois langues. L’équipe les coche depuis le tableau.',
    },
    'park-editor': {
      title: 'Prix, horaires et textes',
      body: 'Les prix, la semaine habituelle et les jours particuliers, et les textes pour les visiteurs et l’équipe. Les infos du parc et le tableau les affichent.',
    },
    'emergency-editor': {
      title: 'Rédiger le plan d’urgence',
      body: 'Ses sections et les numéros à appeler, rédigés avec l’inspecteur dans les trois langues. Enregistrer remplace le plan entier pour tout le monde.',
    },
    dashboard: {
      title: 'Tableau de bord',
      body: 'Le parc en un coup d’œil sur 7 ou 30 jours : passages, incidents, sécurité et cinéma, et ce qu’il faut regarder d’abord.',
    },
    staff: {
      title: 'Équipe et rôles',
      body: 'Créez des comptes avec un mot de passe à usage unique, changez un rôle ou retirez quelqu’un de l’équipe. Les droits d’un rôle se modifient ici aussi.',
    },
    health: {
      title: 'État du système',
      body: 'La dernière sauvegarde, l’espace des offres gratuites, les erreurs sur les téléphones et ce qui attend sur ce téléphone. Un coup d’œil de temps en temps évite les surprises.',
    },
    audit: {
      title: 'Journal des modifications',
      body: 'Qui a changé quoi, et quand, écrit par la base de données elle-même. Personne ne peut modifier ni supprimer une entrée.',
    },
    'build-home': {
      title: 'Aujourd’hui',
      body: 'Là où l’app s’ouvre. D’abord ceux qui vous attendent, avec le bouton pour leur répondre. Puis ce qui se passe aujourd’hui et ensuite, et le chantier après.',
    },
    'build-tasks': {
      title: 'Tâches',
      body: 'Qui fait quoi aujourd’hui, où, et avec quel guide. Commencez une tâche, suivez son guide pas à pas et marquez-la faite ; si vous êtes bloqué, dites pourquoi.',
    },
    'build-teammates': {
      title: 'Collègues',
      body: 'Voyez sur la carte où est chaque personne qui partage sa position, et faites signe à qui vous voulez en deux touches : coucou, appelez-moi, venez me voir, où êtes-vous, ou vos propres mots. Son téléphone sonne et la réponse tient en une touche. Le bouton du haut fait signe à toute l’équipe d’un coup. Votre position, c’est vous qui la partagez, le temps choisi.',
    },
    'guides-search': {
      title: 'Trouver un guide',
      body: 'Tapez un mot en arabe, en français ou en anglais : chaque guide de sécurité et chaque fiche de nœud s’affiche, et chacun s’ouvre étape par étape : quoi porter, les vérifications avant, une étape à la fois, les vérifications après. Le téléphone garde votre place.',
    },
    'build-guide': {
      title: 'Commencer ici',
      body: 'Le chantier en huit étapes, d’un téléphone prêt pour le terrain à un parcours livré. Chaque étape se coche d’elle-même d’après ce que vous enregistrez.',
    },
    'build-plan': {
      title: 'Le plan du site',
      body: 'Palmiers, éléments et équipements du site sur une seule carte : placez-les au GPS ou à la main, et voyez le tracé du parcours. Annuler et rétablir (les flèches sous le bouton nord, ou Ctrl+Z et Ctrl+Y) restent sur ce téléphone une semaine, même après un rechargement ; une étape changée depuis par quelqu’un d’autre est laissée telle quelle.',
    },
    'build-park-3d': {
      title: 'Le parc en 3D',
      body: 'Tout le plan du site en volume : palmiers, tours, lignes, bâtiments, murs d’escalade et terrains de paintball. Glissez de nouveaux éléments au sol, déplacez ce qui tient seul, et touchez un élément pour ouvrir sa page. Il est dessiné d’après ce que vous notez : hauteur, tour de tronc, inclinaison et couronne de chaque palmier, hauteur de fixation de chaque ligne, taille et orientation des tours, plateformes, escaliers, bâtiments et portails. Touchez un palmier pour corriger ses mesures ici ; ce qui n’est que prévu est en transparence. L’annulation reste après un rechargement.',
    },
    'build-palms': {
      title: 'Palmiers',
      body: 'Chaque palmier servant d’ancrage : ses mesures, la traction de chaque câble et sa validation. Sa hauteur, son tour, son inclinaison et sa couronne le dessinent aussi dans le parc en 3D.',
    },
    'build-elements': {
      title: 'Éléments du parcours',
      body: 'Chaque plateforme, traversée et ancrage, du plan à la livraison, avec son dossier de tous les enregistrements.',
    },
    'build-calc': {
      title: 'Calculateurs',
      body: 'Flèche et tension des câbles, charges et plus : faites glisser le dessin ou tapez les valeurs. Chaque résistance et coefficient vient de vous, d’une fiche technique ou du projet. Le calculateur d’ancrage au sol pèse un bloc de béton contre le soulèvement et la traction d’un câble, avec votre frottement et votre coefficient de sécurité.',
    },
    'build-measure': {
      title: 'Mesurer avec le téléphone',
      body: 'Le téléphone en niveau, inclinomètre, boussole et télémètre. Étalonnez-le d’abord ; les mesures sont des notes, pas un relevé de géomètre.',
    },
    'build-tests': {
      title: 'Essais de chantier',
      body: 'Béton, sable et bois : comment faire chaque essai, la norme suivie et les calculs.',
    },
    'build-diary': {
      title: 'Journal de chantier',
      body: 'Une page par jour : l’app remplit ce qui a été enregistré, vous ajoutez qui a travaillé, la météo sur place et une note.',
    },
    'build-stock': {
      title: 'Stock',
      body: 'Ce qui est entré, ce qui est sorti, et où ça se trouve.',
    },
    'build-library': {
      title: 'Bibliothèque',
      body: 'Chaque matériau et outil, avec comment le reconnaître. Vérifiez la fiche technique de ce que vous achetez vraiment.',
    },
    'build-weather': {
      title: 'Météo des travaux',
      body: 'Les prévisions face à vos propres limites pour chaque type de travail : béton, levage, travail en hauteur. Pour planifier seulement : le vent mesuré sur place décide.',
    },
    'build-safety': {
      title: 'Sécurité du chantier',
      body: 'Comment utiliser les outils, et les permis de travail par point chaud et en hauteur.',
    },
    'build-howto': {
      title: 'Vidéos pratiques',
      body: 'De courtes vidéos pour utiliser l’appli et gérer le site. Le second onglet parle du chantier : les outils et la sécurité en hauteur.',
    },
    'build-knots': {
      title: 'Nœuds, poulies et matériel',
      body: 'Les nœuds du secours sur le parcours et du chantier, les mouflages pour soulever quelqu’un, et comment mettre et utiliser le matériel : baudrier, casque, longes, mousquetons, descendeurs. Avec photos et vidéos. Votre formation et le plan de secours du parc passent en premier.',
    },
    'build-walls': {
      title: 'Murs d’escalade',
      body: 'Dessinez un mur d’escalade : fixez sa taille, touchez pour poser des prises sur la grille d’inserts, créez des voies en couleurs, dessinez vos propres formes. Il se fixe sur une tour ou tient seul n’importe où sur le plan, avec vérifications et liste de matériaux.',
    },
    'build-paintball': {
      title: 'Terrains de paintball',
      body: 'Aménagez un terrain de paintball en 3D : des murs avec porte, fenêtre ou meurtrière, assemblés en pièces et en couloirs, puis bunkers, tours, drapeaux et départ de chaque équipe. Les bouts de murs qui se touchent s’assemblent, et les murs assemblés bougent ensemble. Annuler et rétablir restent sur ce téléphone une semaine, même après un rechargement.',
    },
    'build-houses': {
      title: 'Maisons',
      body: 'Le même kit de murs construit une maison : des murs avec portes et fenêtres assemblés en pièces, des cloisons posées contre les murs extérieurs, un toit à deux pans ou plat, puis des vérifications et une liste de matériaux. Chaque maison apparaît aussi sur le plan à plat et dans le parc en 3D. Annuler et rétablir restent sur ce téléphone une semaine, même après un rechargement.',
    },
    'build-team': {
      title: 'Équipe et accès',
      body: 'Qui se connecte et ce que chaque rôle peut faire. Ajoutez une personne avec un mot de passe à usage unique remis en main propre, changez quelqu’un de rôle ou désactivez-le. Chaque rôle a un interrupteur par permission ; le rôle de propriétaire est verrouillé et les garde toutes. La base de données vérifie chaque changement et le consigne.',
    },
    'build-log': {
      title: 'Journal des actions',
      body: 'Chaque changement sur le serveur, par qui et quand : billets payés ou annulés, demandes traitées, rôles, mots de passe et déconnexions. Filtrez par personne, par type ou par période ; personne ne peut le modifier.',
    },
    'build-resources': {
      title: 'Ressources',
      body: 'La base et les fichiers face aux limites des offres gratuites, les plus grandes tables, les connexions, la dernière sauvegarde, les erreurs vues sur les téléphones cette semaine, et la file et l’espace de ce téléphone.',
    },
    'build-calendar': {
      title: 'Le calendrier',
      body: 'Soirées cinéma, réservations, camps, formations, portes ouvertes et vos propres événements, au même endroit. Ce qui attend une réponse est en haut. Affichez le mois, une semaine ou une liste.',
    },
    'calendar-month': {
      title: 'Un jour à la fois',
      body: 'Touchez un jour pour voir ce qui s’y passe, et un élément pour répondre, le déplacer ou le modifier. Ajouter le place au jour choisi : une soirée cinéma, un camp, une réservation prise au téléphone ou votre propre événement.',
    },
    'build-website': {
      title: 'Le site web',
      body: 'Tout ce que voient les visiteurs : textes en trois langues, photos, ordre de la page d’accueil, ambiance de la saison (Nouvel An, Ramadan, Aïd, Mouled…), activités, offres et plan du cinéma. Enregistrez un brouillon au fil de l’eau ; Publier le met en ligne quand rien ne manque.',
    },
    'website-publish': {
      title: 'Brouillon, puis publication',
      body: 'Vos changements sont un brouillon tant que vous n’appuyez pas sur Publier. Enregistrez le brouillon au fur et à mesure ; Publier reste grisé tant qu’il manque quelque chose, et la liste au-dessus dit quoi.',
    },
    'website-view': {
      title: 'Le voir comme les visiteurs',
      body: 'Ouvre le site public dans un nouvel onglet, dans la langue de l’app.',
    },
    'website-guide': {
      title: 'Le guide',
      body: 'Un guide pas à pas de cette page, partie par partie. Chaque partie ouvre son onglet, ou lance cette visite à cette partie.',
    },
    'website-tabs': {
      title: 'Un onglet par partie du site',
      body: 'Saisons, mise en page, textes, activités, offres, portes ouvertes, questions, contact et cinéma. Commencez par le premier et avancez.',
    },
    'website-seasons': {
      title: 'L’ambiance de la saison',
      body: 'Choisissez l’ambiance selon les dates ou gardez-en une, donnez ses jours à chaque saison, et activez ou non les dessins et la décoration qui flotte.',
    },
    'website-layout': {
      title: 'Composer la page d’accueil',
      body: 'Faites glisser les sections par leur poignée pour les ordonner, touchez-en une pour changer son allure, et glissez une section toute faite pour ajouter la vôtre. Le croquis montre le résultat.',
    },
    'website-texts': {
      title: 'Les textes',
      body: 'Les mots de la page d’accueil en français, en arabe et en anglais, et le bandeau pour les nouvelles. Les trois langues sont demandées pour publier.',
    },
    'website-activities': {
      title: 'Les activités',
      body: 'Affichez ou masquez chaque activité, mettez-en en premier, et ajoutez une photo, les âges, la durée et des mots de recherche. Les prix viennent de la grille du parc.',
    },
    'website-offers': {
      title: 'Offres et formules',
      body: 'Chaque offre a sa page. Cochez ses activités, donnez un prix et le prix d’avant pour montrer l’économie, et un dernier jour pour la terminer.',
    },
    'website-events': {
      title: 'Portes ouvertes et nouveautés',
      body: 'Activez la journée portes ouvertes, avec son jour, ses heures, son entrée et ses places. Les inscriptions arrivent dans Demandes. Ajoutez un compte à rebours pour chaque nouveauté.',
    },
    'website-faq': {
      title: 'Questions',
      body: 'Ce que les visiteurs demandent le plus, dans l’ordre avec les flèches. Google peut les montrer sous le nom du parc.',
    },
    'website-contact': {
      title: 'Contact et recherche',
      body: 'Le téléphone et le numéro WhatsApp des boutons du site, le lien de la carte, les réseaux sociaux, et ce que Google affiche.',
    },
    'website-cinema': {
      title: 'Le cinéma',
      body: 'Le plan des places, les soirées sur le site, leurs bandes-annonces, et les billets par chaise avec un code QR pour l’entrée.',
    },
    'build-requests': {
      title: 'Demandes et billets',
      body: 'Les demandes de réservation du site et les places de cinéma réservées. Répondez sur WhatsApp en un geste : le message est prêt dans la langue du visiteur. Puis marquez-la confirmée, refusée ou faite.',
    },
    'requests-tabs': {
      title: 'Demandes, billets cinéma, portes ouvertes',
      body: 'Les demandes de réservation, les places de cinéma et les inscriptions aux portes ouvertes ont chacune leur onglet. Répondez sur WhatsApp, puis marquez chacune.',
    },
    'build-screenings': {
      title: 'Soirées cinéma',
      body: 'Préparez chaque soirée : le film, l’heure, votre capacité et la licence de projection. Puis mettez-la sur le site depuis la page Site web, onglet Cinéma, pour ouvrir la réservation. Le soir même, comptez les entrées et les sorties à la porte.',
    },
    'build-gate': {
      title: 'Entrée des billets',
      body: 'Avant l’ouverture, téléchargez la liste de ce soir sur le téléphone : il vérifie ensuite le QR code de chaque billet, même sans réseau. Payé, déjà entré, annulé : il le dit tout de suite, et ce qu’il faut encaisser. Un billet entré sur deux téléphones est signalé à l’équipe des réservations.',
    },
    'build-camps': {
      title: 'Camping',
      body: 'Préparez un camp en une minute : un nom, la première nuit, le nombre de places. Chaque camp montre ensuite ce qui reste à faire : réservations à traiter, tentes à donner, matériel à préparer. Ouvrez-le pour ses inscrits, son programme, son équipe et l’appel, et imprimez sa feuille pour la nuit.',
    },
    'camps-site': {
      title: 'Le camping',
      body: 'À régler une fois : le nombre de couchages, les horaires, les prix, vos tentes et ce que lisent les visiteurs. Activez-le : la page Camping du site l’affiche avec les camps ouverts.',
    },
    'build-courses': {
      title: 'Formations',
      body: 'Sécurité, premiers secours, travail en hauteur : tout ce que vous enseignez. En haut, les demandes sans date ; dessous, chaque date montre ce qui reste à faire. Ouvrez-en une pour répondre, dire qui est venu et imprimer les attestations de présence.',
    },
    'courses-taught': {
      title: 'Ce que vous enseignez',
      body: 'Ajoutez une formation ici, quand vous voulez : son nom, ce que les visiteurs doivent savoir, le prix par personne ou pour un groupe. Les mots sont les vôtres, ou ceux de la personne qualifiée qui la donne. Activez-la : le site l’affiche.',
    },
    'build-notifications': {
      title: 'Notifications',
      body: 'Activez-les une fois sur chaque téléphone : il vous prévient quand quelqu’un réserve ou demande à venir, ou qu’un collègue vous fait signe, même quand l’app est fermée. Un toucher ouvre la page. Sur un iPhone, ajoutez d’abord l’app à l’écran d’accueil.',
    },
    'signs-open': {
      title: 'Le créateur de panneaux',
      body: 'Tous les panneaux du parc : mode d’emploi de chaque jeu, panneaux de sécurité, règlement, directions. Il est avec les écrans du chantier.',
    },
    'signs-templates': {
      title: 'Partir d’un modèle',
      body: 'Un par type de panneau, par activité du tableau et par élément du parcours. Touchez-en un : rien n’est gardé avant votre première modification.',
    },
    'signs-stations': {
      title: 'Les pastilles des ateliers',
      body: 'Une pastille ronde par atelier, faite en série pour qu’elles se ressemblent : son numéro, combien de personnes à la fois, les deux mousquetons sur la ligne et l’image de l’atelier. Mettez vos propres images à la place des dessins.',
    },
    'signs-canvas': {
      title: 'Touchez le panneau pour le modifier',
      body: 'Le panneau à ses vraies proportions. Touchez le titre, le texte, les symboles ou le logo pour modifier cette partie.',
    },
    'signs-panels': {
      title: 'Tout le reste',
      body: 'Le texte dans chaque langue, les symboles, la mise en page, la taille, les couleurs de la norme, votre logo, l’ordre des langues et les fichiers à imprimer.',
    },
    'signs-checks': {
      title: 'Les contrôles des normes',
      body: 'Vérifiés pendant que vous modifiez : hauteur du texte pour la distance de lecture, contraste, bon symbole et bonne couleur. Un guide, pas une certification.',
    },
  },
};
