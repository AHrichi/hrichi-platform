// Everything the videos say, show and type, in French. The names of pages
// and buttons are the apps' own (`*.fr.ts` in libs/products/gabes/feature).
export const WORDS = {
  voice: 'Microsoft Julie',
  voiceLang: 'fr-FR',
  rate: '+2%',
  /** Written like this, read like that. */
  sayAs: { '12 DT': '12 dinars', WhatsApp: 'Ouatsappe' },
  series: 'Gabès Adventure · vidéos pratiques',
  over: (n, all) => `Vidéo ${n} sur ${all}`,
  note: 'Filmé dans le parc de démonstration : noms, prix et réservations sont inventés.',
  next: 'Vidéo suivante',
  last: 'C’était la dernière vidéo',
  thanks: 'À vous de jouer',
  /** The apps' own words for what is clicked, in this language. */
  ui: {
    team: 'Appli de l’équipe',
    teamPhone: 'Appli de l’équipe, sur un téléphone',
    visitor: 'Site des visiteurs',
    visitorPhone: 'Le téléphone d’un visiteur',
    closeSearch: 'Fermer la recherche',
    closeHelp: 'Fermer l’aide',
    allThree: 'Les trois',
    toFix: /^À corriger/,
    saveDraft: 'Enregistrer le brouillon',
    publish: 'Publier',
    chairTickets: 'Imprimer les billets par chaise',
    saveNight: 'Enregistrer cette soirée',
    confirm: 'Confirmer',
    placeAll: 'Placer tout le monde',
    readyPlan: 'Partir d’un plan tout prêt',
    giveDate: 'Lui donner une date',
  },
  videos: {
    'find-your-way': {
      title: 'Prendre ses repères',
      lead: 'Un site pour vos visiteurs, une appli pour votre équipe.',
      typed: { search: 'Gharbi' },
      lines: {
        site: 'Voici votre site public. On y découvre le parc, et on y réserve.',
        team: 'Et voici l’appli de l’équipe. Tout ce qui est sur le site se gère d’ici.',
        needs:
          'La page Aujourd’hui montre d’abord ce qui vous attend : une réservation à confirmer, une question à traiter.',
        visitors:
          'Tout ce qui concerne les visiteurs est au même endroit. Ouvrez Visiteurs dans le menu.',
        tiles:
          'Il y a une page par tâche : calendrier, réservations, soirées cinéma, entrée, camping et formations.',
        website:
          'Et c’est dans Site web que vous changez ce que les gens lisent.',
        search:
          'Vous cherchez quelqu’un ? Tapez son nom, son téléphone ou le code de son billet.',
        help: 'Une page n’est pas claire ? Aide explique la page où vous êtes.',
        language:
          'L’appli existe en français, en arabe et en anglais. Choisissez ici.',
      },
      end: 'Ensuite, on change les textes du site.',
    },

    'change-the-words': {
      title: 'Changer les textes de votre site',
      lead: 'Dans les trois langues, sans rien casser.',
      typed: {
        title: {
          fr: 'Une journée d’aventure dans l’oasis',
          ar: 'يوم مغامرة في الواحة',
          en: 'A day of adventure in the oasis',
        },
      },
      lines: {
        parts:
          'La page Site web a quatre parties : l’apparence, le contenu, le cinéma et le côté pratique.',
        texts:
          'Choisissez Contenu, puis Textes. Ce sont les phrases de votre page d’accueil.',
        type: 'Voici le grand titre, tout en haut. Cliquez dessus et écrivez le vôtre.',
        three:
          'Votre site parle trois langues. Choisissez Les trois pour les écrire côte à côte.',
        second: 'Voici donc l’anglais.',
        missing:
          'S’il en manque une, l’appli vous le dit, et vous y emmène tout droit.',
        third: 'Écrivez-la, et l’alerte disparaît.',
        draft:
          'Pas fini ? Enregistrez un brouillon. Les visiteurs ne le voient pas.',
        publish:
          'Ça vous plaît ? Publiez. Les visiteurs le voient tout de suite.',
        site: 'Et voici votre nouveau titre sur le site…',
        thirdSite: '…et en arabe aussi.',
      },
      end: 'Ensuite, on change les couleurs et la mise en page.',
    },

    'change-the-look': {
      title: 'Donner un nouveau visage au site',
      lead: 'Les saisons, les sections et les annonces.',
      typed: {
        heading: 'Ouvert tard tout l’été',
        body: 'Tous les vendredis et samedis jusqu’à 23 h. Venez en famille.',
      },
      lines: {
        seasons:
          'Dans Apparence, Saisons change les couleurs et les dessins de tout le site.',
        auto: 'Selon le calendrier, il change tout seul : Ramadan, l’Aïd, Noël, l’été.',
        fixed: 'Ou choisissez un thème et gardez-le. Prenons l’été.',
        more: 'Vous pouvez aussi mettre peu de décorations, beaucoup, ou aucune.',
        layout:
          'Passons à Mise en page et photos. D’abord, choisissez le haut de la page.',
        builder:
          'Voici toutes les parties de la page d’accueil. Désactivez-en une pour la cacher, ou déplacez-la avec les flèches.',
        add: 'Vous pouvez ajouter vos propres sections. Voici une annonce.',
        write: 'Écrivez ce que vous voulez dire.',
        publish: 'Puis publiez.',
        site: 'Voici le site aux couleurs de l’été…',
        announcement: '…et votre annonce, visible par tous.',
      },
      end: 'Ensuite, on invite tout le monde à une journée portes ouvertes.',
    },

    'open-day': {
      title: 'Annoncer des portes ouvertes',
      lead: 'Avec un compte à rebours et la liste de ceux qui viennent.',
      typed: { name: 'Famille Trabelsi', phone: '20 000 005' },
      lines: {
        tab: 'Dans Contenu, ouvrez l’onglet Portes ouvertes et nouveautés.',
        on: 'Activez la journée, puis choisissez la date et les heures.',
        places:
          'Dites si c’est gratuit, combien de personnes peuvent venir, et combien par inscription.',
        banner:
          'Laissez ceci activé pour un compte à rebours en haut de chaque page.',
        publish: 'Puis publiez.',
        home: 'Maintenant, les visiteurs voient le compte à rebours dès qu’ils ouvrent le site.',
        sign: 'Ils le touchent, puis donnent un nom, un téléphone et le nombre de personnes.',
        done: 'Ils sont inscrits, et ils reçoivent une référence à garder.',
        list: 'Dans l’appli, tout le monde est dans Demandes et billets, Portes ouvertes.',
        count:
          'Vous voyez combien de places sont prises, et vous pouvez écrire aux gens sur WhatsApp.',
        came: 'Le jour même, touchez Venu à leur arrivée.',
      },
      end: 'Ensuite, on prépare une soirée cinéma.',
    },

    'movie-night': {
      title: 'Préparer une soirée cinéma',
      lead: 'De l’idée à la page où l’on choisit sa place.',
      typed: {
        film: 'L’Oasis, la nuit',
        licence: 'LICENCE-2027-014',
        story: {
          fr: 'Une nuit de contes sous les palmiers, pour toute la famille.',
          ar: 'ليلة حكايات تحت النخيل لكل العائلة.',
          en: 'A night of stories under the palms, for the whole family.',
        },
      },
      lines: {
        open: 'Ouvrez Soirées cinéma, et cliquez sur Prévoir une soirée cinéma.',
        film: 'Écrivez le nom du film, puis le jour, l’heure et le nombre de personnes.',
        licence:
          'Il faut le droit de montrer un film en public. Notez ici le numéro de licence. Sans lui, les portes restent fermées.',
        onSite: 'Laissez ceci activé, et le film va sur le site.',
        save: 'Enregistrez. Le film a maintenant sa page, qui montre ce qu’il reste à faire.',
        story:
          'Ouvrez Ce que voient les visiteurs, et dites en quelques mots de quoi parle le film.',
        saveStory:
          'Vous pouvez aussi ajouter une affiche et une bande-annonce. Puis enregistrez.',
        site: 'Et voici le film sur le site, prêt à être réservé.',
        seats: 'Il ne reste plus qu’à choisir ses places.',
      },
      end: 'Ensuite, un visiteur réserve sur son téléphone.',
    },

    'book-seats': {
      title: 'Comment un visiteur réserve un film',
      lead: 'Trois étapes sur un téléphone, et le billet est là.',
      typed: {
        film: 'Film de démo\u00a0: L’Oasis',
        name: 'Famille Gharbi',
        phone: '20 000 007',
      },
      lines: {
        home: 'Votre visiteur ouvre le site, et trouve le film de ce soir.',
        plan: 'Il voit vos chaises, exactement comme dans le parc.',
        pick: 'Il touche les places qu’il veut. Les grises sont déjà prises.',
        form: 'Puis un nom et un téléphone. Pas de compte à créer.',
        ticket: 'Et voici le billet, avec les places et un code.',
        open: 'Le billet a sa propre page. On peut le garder, l’imprimer, ou l’envoyer sur WhatsApp.',
        lost: 'Billet perdu ? On touche Suivre ma réservation, et on tape le code.',
        found: 'Et le billet est de retour.',
      },
      end: 'Ensuite, la soirée elle-même : on fait entrer les gens.',
    },

    'film-evening': {
      title: 'Le soir du film',
      lead: 'Les billets, les paiements et l’entrée.',
      lines: {
        tickets:
          'Avant le film, ouvrez Demandes et billets, puis Billets cinéma.',
        paid: 'Tous ceux qui ont réservé sont ici. Vous voyez qui a payé, et qui paie sur place.',
        chairs:
          'Vous vendez aussi sur place ? Imprimez des billets pour les chaises encore libres.',
        row: 'Choisissez une rangée, ou des chaises. Un billet imprimé réserve sa chaise : le site ne la vend plus.',
        gate: 'À l’entrée, prenez un téléphone. Ouvrez l’entrée du film de ce soir.',
        scan: 'Touchez Scanner un billet, et visez le code avec l’appareil photo.',
        valid:
          'Vert : la personne peut entrer. Vous voyez aussi le nom et les places.',
        cancelled:
          'Impossible de scanner ? Tapez le code. Rouge, c’est non : ce billet a été annulé.',
        collect:
          'Jaune : il reste à payer. Encaissez les 12 DT, puis laissez entrer.',
        offline:
          'Et sans réseau, l’entrée continue de marcher. Tout est envoyé plus tard.',
      },
      end: 'Ensuite, les groupes qui veulent visiter le parc.',
    },

    'visit-requests': {
      title: 'Répondre à une demande de visite',
      lead: 'Une entreprise, une école ou une famille veut venir.',
      typed: { name: 'Société exemple', phone: '20 000 003' },
      lines: {
        who: 'Sur le site, on touche Réserver, et on dit qui vient.',
        what: 'On choisit les activités, le jour, et le nombre de personnes.',
        send: 'On laisse un nom et un téléphone, et on envoie.',
        ref: 'On reçoit une référence. Rien n’est confirmé avant votre réponse.',
        list: 'Dans l’appli, la demande vous attend dans Demandes et billets.',
        confirm: 'Lisez-la, puis confirmez ou refusez.',
        whatsapp:
          'Maintenant, prévenez-les. Le message WhatsApp est déjà écrit, il n’y a qu’à l’envoyer.',
        calendar:
          'Une visite confirmée va dans le calendrier, avec les films, les camps et les formations.',
        track:
          'Et votre visiteur voit la réponse sur le site, avec sa référence.',
      },
      end: 'Ensuite, une nuit au parc : le camping.',
    },

    camping: {
      title: 'Organiser un camp',
      lead: 'Les réservations, les tentes et tout le matériel.',
      typed: {
        camp: 'Une nuit sous les palmiers',
        name: 'Famille Trabelsi',
        phone: '20 000 000',
      },
      lines: {
        site: 'Commencez par Le camping. Vous le réglez une seule fois : vos tentes, vos prix, vos règles.',
        plan: 'Puis prévoyez un camp : un nom, la première nuit, le nombre de personnes et le prix.',
        ready:
          'Sa page commence par ce qu’il reste à faire. Un plan tout prêt remplit le programme, le matériel et les vérifications.',
        visitor:
          'Les visiteurs trouvent les camps sur la page Camping du site.',
        book: 'Ils disent combien d’adultes et d’enfants viennent, et voient le prix avant d’envoyer.',
        sent: 'Ils reçoivent une référence, et la réservation arrive chez vous.',
        answer:
          'Ouvrez le camp. Tous ceux qui ont réservé sont là. Confirmez-les.',
        tents:
          'Dans Les tentes, un seul clic donne à chaque groupe une tente à sa taille.',
        sheet:
          'Imprimez la feuille du camp pour votre équipe. Et le soir, l’Appel permet de compter tout le monde.',
      },
      end: 'La dernière : les formations que vous donnez.',
    },

    courses: {
      title: 'Donner une formation',
      lead: 'Les dates, les demandes et les attestations.',
      typed: { name: 'Rim', phone: '20 000 000' },
      lines: {
        courses:
          'Dans Formations, l’onglet Les formations montre ce que vous enseignez. Chacune a son texte et son prix.',
        edit: 'Ouvrez-en une pour la changer, dans les trois langues.',
        dates: 'Dans Dates et demandes, prévoyez les jours où vous la donnez.',
        visitor:
          'Sur le site, on lit ce qu’on va apprendre, et on voit les dates où il reste des places.',
        ask: 'On choisit une date, on dit qui on est, et on envoie sa demande.',
        sent: 'On ne paie rien pour l’instant : vous répondez d’abord.',
        answer: 'Ouvrez la date. La demande est là. Confirmez-la.',
        waiting:
          'Quelqu’un qui n’a pas choisi de date attend ici. Donnez-lui une des vôtres.',
        after:
          'Après la formation, notez qui est venu, et imprimez les attestations.',
      },
      end: 'Vous avez vu tout le côté visiteurs. Si vous êtes bloqué, touchez Aide sur n’importe quelle page.',
    },
  },
};
