import type { WebsiteGuideCopy } from './website-guide.en';

export const GUIDE_FR: WebsiteGuideCopy = {
  title: 'Guide d’utilisation',
  lead: 'Mettez en place le site du parc en une heure environ, puis tenez-le à jour en quelques minutes. La première fois, suivez les parties dans l’ordre ; ensuite, allez directement à celle qu’il vous faut.',
  tour: 'Faire la visite guidée de cette page',
  tourHint:
    'Elle montre chaque partie de la page, l’une après l’autre. Vous pouvez l’arrêter à tout moment.',
  contents: 'Dans ce guide',
  open: 'Ouvrir cet onglet',
  showMe: 'Montrez-moi',
  toRequests: 'Ouvrir Demandes et billets',
  tipLabel: 'Astuce :',
  parts: {
    start: {
      title: '1. Brouillon, puis publication',
      steps: [
        'Chaque modification faite ici est un brouillon : les visiteurs ne la voient pas encore.',
        'Appuyez sur « Enregistrer le brouillon » au fur et à mesure. Vous pouvez fermer l’app et continuer plus tard, sur ce téléphone ou un autre.',
        'Quand tout est bon, appuyez sur « Publier ». Les visiteurs voient la nouvelle version tout de suite.',
        'Publier reste grisé tant qu’il manque quelque chose. La liste « À corriger avant de publier » dit où et quoi ; « Me montrer » (ou « À corriger » à côté de Publier) ouvre la case, qui s’allume et dit quoi ajouter.',
        'Chaque texte a une seule case, dans la langue de « Écrire en ». Les autres langues sont les pastilles sous son nom : ✓ écrit, ! manquant ; un appui en ouvre une. « Les trois » montre toutes les cases.',
        '« Ouvrir le site » montre le site tel que les visiteurs le voient, dans un nouvel onglet.',
      ],
      tip: 'Vous avez changé d’avis avant d’enregistrer ? « Annuler les modifications » revient au dernier brouillon enregistré.',
    },
    theme: {
      title: '2. Choisir l’ambiance de la saison',
      steps: [
        'Dans Saisons, choisissez comment l’ambiance est choisie : selon les dates (automatique), ou une saison quelle que soit la date.',
        'En automatique, donnez à chaque saison son premier et son dernier jour (Ramadan, Aïd, Mouled, été…). En dehors, l’ambiance habituelle s’affiche.',
        'Activez ou non les dessins de la saison et la décoration qui flotte.',
        'Chaque saison peut avoir sa propre photo en haut de la page d’accueil.',
      ],
    },
    layout: {
      title: '3. Composer la page d’accueil',
      steps: [
        'Dans Mise en page et photos, choisissez le nom du parc, son logo et sa photo principale.',
        'Dans le constructeur de page, faites glisser une section par sa poignée pour la déplacer, ou utilisez les flèches. Le haut de la page reste toujours en premier.',
        'Touchez une section pour choisir son allure : fond, largeur, espace autour, alignement. Le croquis montre le résultat.',
        'Pour ajouter votre propre section, faites glisser une section toute faite (annonce, texte et photo, points forts, citation, appel à l’action) sur la page, ou touchez-la. Changez ensuite ses mots et sa photo.',
        'Choisissez le style du haut de la page et des cartes d’activités, puis la police des titres et les coins pour tout le site.',
      ],
      tip: 'Masquez une section plutôt que de la supprimer : désactivez « Affiché » et elle revient d’une touche.',
    },
    texts: {
      title: '4. Écrire les textes',
      steps: [
        'Dans Textes, écrivez le titre, la phrase d’accueil et le titre de chaque section, en français, en arabe et en anglais.',
        'Chaque texte est demandé dans les trois langues avant de pouvoir publier.',
        'Le bandeau est une ligne en haut de chaque page, pour les nouvelles (« Fermé vendredi à cause du vent »). Laissez-le vide pour ne rien afficher.',
      ],
    },
    activities: {
      title: '5. Montrer les activités',
      steps: [
        'Dans Activités, chaque activité a sa propre page, que les moteurs de recherche trouvent.',
        'Activez ou non « Sur le site », et « En premier » pour celles à montrer en premier.',
        'Ajoutez une photo, une phrase courte, l’âge et la taille minimum, la durée et quelques mots de recherche.',
        'Les prix viennent de la grille tarifaire du parc quand l’activité y est liée.',
      ],
    },
    offers: {
      title: '6. Offres et formules',
      steps: [
        'Dans Offres, chaque offre (team building, anniversaires, écoles…) a sa propre page.',
        'Cochez les activités qu’elle comprend : sa page les liste et le formulaire de demande les choisit.',
        'Pour une formule, donnez un prix et ce qu’il couvre (« par personne »). Ajoutez le prix d’avant et le site montre l’économie (« -18 % »).',
        'Donnez un dernier jour et l’offre quitte le site ensuite.',
      ],
    },
    events: {
      title: '7. Portes ouvertes et nouveautés',
      steps: [
        'Dans Portes ouvertes et nouveautés, activez la journée portes ouvertes, puis choisissez le jour et les heures.',
        'Écrivez son titre et de quoi il s’agit, et choisissez une entrée gratuite ou un prix spécial.',
        'Fixez les places pour tout le monde et combien une inscription peut amener. Quand les places sont prises, le site affiche « complet ».',
        'Activez la ligne en haut de chaque page pour montrer son compte à rebours partout.',
        'Sous Bientôt au parc, ajoutez un compte à rebours pour chaque nouveauté (une nouvelle attraction, une ouverture de saison). Il s’affiche sur l’accueil jusqu’au lendemain.',
      ],
      tip: 'Rien ne s’affiche sur le site avant de publier, même avec la journée portes ouvertes activée.',
    },
    faq: {
      title: '8. Répondre aux questions habituelles',
      steps: [
        'Dans Questions, ajoutez ce que les visiteurs demandent le plus (prix, âges, tenue, parking).',
        'Mettez-les dans l’ordre avec les flèches. Google peut les montrer sous le nom du parc.',
      ],
    },
    contact: {
      title: '9. Contact et moteurs de recherche',
      steps: [
        'Dans Contact et recherche, donnez le téléphone et le numéro WhatsApp avec l’indicatif (+216…). Les boutons WhatsApp du site l’utilisent.',
        'Collez le lien Google Maps de l’entrée : sur Google Maps, Partager, puis Copier le lien.',
        'Ajoutez les pages Instagram, Facebook et TikTok du parc.',
        'Sous Moteurs de recherche, écrivez ce que Google montre pour la page d’accueil, et les mots de recherche du site.',
      ],
    },
    cinema: {
      title: '10. Le cinéma en plein air',
      steps: [
        'Dans Cinéma, dessinez le plan des places : les zones, leurs rangées et leurs chaises, et l’allée.',
        'Les soirées viennent de la page Soirées cinéma. Mettez une soirée sur le site pour ouvrir sa réservation.',
        'Ajoutez une bande-annonce : un lien YouTube, ou une courte vidéo que vous envoyez.',
        'Imprimez des billets par chaise pour ceux qui paient à l’entrée : chacun a son code QR, et l’impression réserve la chaise.',
        'Donnez à une soirée un délai pour payer (par exemple 6 h) : les réservations du site non payées à temps sont remises en vente. Marquez chaque réservation payée dans Demandes et billets.',
        'Dans Billets, dessinez le billet une fois : format, couleurs, image et ce qu’il montre. Les billets de chaise imprimés et ceux des visiteurs l’utilisent.',
      ],
    },
    after: {
      title: '11. Une fois en ligne',
      steps: [
        'Les demandes de réservation et les inscriptions aux portes ouvertes arrivent dans Demandes et billets.',
        'Répondez sur WhatsApp d’une touche : le message est prêt dans la langue du visiteur. Puis marquez-la confirmée, refusée ou terminée.',
        'Les visiteurs suivent leur demande sur le site avec leur référence (« Ma réservation »).',
      ],
    },
  },
};
