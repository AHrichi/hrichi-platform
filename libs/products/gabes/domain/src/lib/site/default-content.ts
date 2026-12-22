import type { Localized } from '../models';
import type { SeatingPlan } from './cinema';
import { DEFAULT_OPEN_DAY, NO_DEAL, type OfferDeal } from './promos';
import { suggestedWindows } from './seasons';
import { DEFAULT_TICKETS } from './ticket-design';
import type { SiteActivity, SiteContent, SiteOffer } from './site-content';
import { SITE_SCHEMA } from './site-content';

/**
 * The site's starting content (ADR-0041): DRAFT WORDING for the owner to
 * check and change in the team app. It names no price, age, height or
 * record the venue hasn't given: those show as "ask us" until the owner
 * fills them in. No reviews, no photos of other places.
 */
const L = (fr: string, ar: string, en: string): Localized => ({ ar, fr, en });

const activity = (
  a: Omit<
    SiteActivity,
    | 'image'
    | 'visible'
    | 'minAge'
    | 'minHeightCm'
    | 'durationMin'
    | 'activityId'
    | 'featured'
  > &
    Partial<SiteActivity>,
): SiteActivity => ({
  activityId: null,
  featured: false,
  image: null,
  visible: true,
  minAge: null,
  minHeightCm: null,
  durationMin: null,
  ...a,
});

const offer = (
  o: Omit<SiteOffer, 'image' | 'visible' | 'activities' | keyof OfferDeal> &
    Partial<Pick<SiteOffer, 'activities' | keyof OfferDeal>>,
): SiteOffer => ({
  image: null,
  visible: true,
  activities: [],
  ...NO_DEAL,
  ...o,
});

/**
 * The park's own cinema: 50 chairs in two blocks of five per row, five
 * rows, an aisle in the middle. The owner changes it on the Website page.
 */
export const DEFAULT_CINEMA_PLAN: SeatingPlan = {
  zones: [
    {
      id: 'chairs',
      name: L('Chaises', 'الكراسي', 'Chairs'),
      blurb: L(
        'Deux blocs de chaises face à l’écran, une allée au milieu.',
        'كتلتان من الكراسي أمام الشاشة، وممرّ في الوسط.',
        'Two blocks of chairs facing the screen, an aisle down the middle.',
      ),
      kind: 'chair',
      priceMillimes: null,
      rows: 5,
      blocks: [5, 5],
      aisle: 1.5,
      seatsPer: 1,
      color: '#c2532a',
    },
  ],
};

const kw = (fr: string, ar: string, en: string) => L(fr, ar, en);

export const DEFAULT_ACTIVITIES: readonly SiteActivity[] = [
  activity({
    slug: 'accrobranche',
    kind: 'ropes',
    featured: true,
    name: L('Accrobranche', 'مسار المغامرة بين الأشجار', 'Ropes course'),
    short: L(
      'Ponts de singe, filets et passerelles entre les palmiers de l’oasis.',
      'جسور معلّقة وشباك وممرات بين نخيل الواحة.',
      'Rope bridges, nets and walkways between the oasis palms.',
    ),
    body: L(
      'Un parcours aventure suspendu entre les palmiers : ponts de singe, filets, poutres et passerelles, à faire en famille ou entre amis.\n\nChacun est équipé d’un baudrier et attaché à une ligne de vie du début à la fin. Un moniteur explique les gestes avant le départ et reste au pied du parcours.',
      'مسار مغامرة معلّق بين النخيل: جسور وشباك وعوارض وممرات، مع العائلة أو الأصدقاء.\n\nكل مشارك يرتدي حزام الأمان ويبقى مربوطًا بحبل الأمان من البداية إلى النهاية. يشرح المرافق الحركات قبل الانطلاق ويبقى عند أسفل المسار.',
      'An adventure course hung between the palms: rope bridges, nets, beams and walkways, for families and friends.\n\nEveryone wears a harness and stays clipped to a safety line from start to finish. An instructor explains the moves before you start and stays at the foot of the course.',
    ),
    keywords: kw(
      'accrobranche Gabès, parcours aventure Tunisie, accrobranche sud tunisien, parc aventure Gabès',
      'مسار المغامرة قابس, مغامرة بين الأشجار تونس, منتزه مغامرات قابس',
      'ropes course Gabes, adventure park Tunisia, tree climbing Tunisia',
    ),
  }),
  activity({
    slug: 'tyrolienne',
    kind: 'zipline',
    featured: true,
    name: L('Tyrolienne', 'الانزلاق المعلّق (زيبلاين)', 'Zipline'),
    short: L(
      'Glissez au-dessus de l’oasis, suspendu à un câble.',
      'انزلق فوق الواحة معلّقًا بكابل.',
      'Fly over the oasis, hanging from a cable.',
    ),
    body: L(
      'Le grand frisson du parc : on s’élance de la tour et on glisse au-dessus des palmiers jusqu’à l’arrivée.\n\nLa tyrolienne ouvre seulement quand le vent le permet et quand l’équipe au départ et à l’arrivée est en place. Le poids et la taille minimum sont vérifiés avant de monter.',
      'أقوى إحساس في المنتزه: تنطلق من البرج وتنزلق فوق النخيل حتى نقطة الوصول.\n\nلا يُفتح الزيبلاين إلا إذا سمحت الرياح وكان الفريق حاضرًا عند الانطلاق والوصول. يُتحقق من الوزن والطول قبل الصعود.',
      'The park’s big thrill: launch from the tower and glide over the palms to the landing.\n\nThe zipline opens only when the wind allows and the team is in place at both ends. Weight and height are checked before you climb.',
    ),
    keywords: kw(
      'tyrolienne Gabès, zipline Tunisie, tyrolienne Tunisie, tyrolienne sud tunisien',
      'زيبلاين قابس, انزلاق معلق تونس, زيبلاين تونس',
      'zipline Gabes, zipline Tunisia, zip line south Tunisia',
    ),
  }),
  activity({
    slug: 'escalade',
    kind: 'climbing',
    name: L('Escalade', 'التسلّق', 'Climbing'),
    short: L(
      'Un mur d’escalade pour débuter ou se dépasser, assuré par un moniteur.',
      'جدار تسلّق للمبتدئين ولمن يريد التحدّي، بتأمين من المرافق.',
      'A climbing wall to start or push yourself, belayed by an instructor.',
    ),
    body: L(
      'Des voies pour tous les niveaux, des premières prises aux passages plus durs.\n\nOn grimpe encordé, et un moniteur assure chaque grimpeur depuis le sol.',
      'مسارات لكل المستويات، من أول المقابض إلى الممرات الأصعب.\n\nيتسلق الجميع وهم مربوطون بالحبل، ويؤمّن المرافق كل متسلق من الأرض.',
      'Routes for every level, from first holds to harder moves.\n\nEveryone climbs on a rope, and an instructor belays each climber from the ground.',
    ),
    keywords: kw(
      'escalade Gabès, mur d’escalade Tunisie, escalade enfants Gabès',
      'تسلق قابس, جدار تسلق تونس, تسلق للأطفال',
      'climbing Gabes, climbing wall Tunisia',
    ),
  }),
  activity({
    slug: 'tir-a-l-arc',
    kind: 'archery',
    name: L('Tir à l’arc', 'الرماية بالقوس', 'Archery'),
    short: L(
      'Visez juste, avec les conseils d’un moniteur.',
      'صوّب بدقة مع نصائح المرافق.',
      'Take aim, with an instructor’s tips.',
    ),
    body: L(
      'Un pas de tir encadré, des arcs adaptés à chaque âge et des cibles à plusieurs distances.\n\nLe moniteur montre la position et la sécurité avant la première flèche.',
      'ساحة رماية بإشراف، وأقواس مناسبة لكل عمر وأهداف على مسافات مختلفة.\n\nيشرح المرافق الوضعية وقواعد السلامة قبل أول سهم.',
      'A supervised range, bows for every age and targets at several distances.\n\nThe instructor shows the stance and the safety rules before the first arrow.',
    ),
    keywords: kw(
      'tir à l’arc Gabès, tir à l’arc Tunisie',
      'رماية بالقوس قابس, رماية تونس',
      'archery Gabes, archery Tunisia',
    ),
  }),
  activity({
    slug: 'paintball',
    kind: 'paintball',
    name: L('Paintball', 'بينتبول', 'Paintball'),
    short: L(
      'Deux équipes, un terrain, des abris : la stratégie fait la différence.',
      'فريقان، ساحة ومخابئ: الخطة تصنع الفرق.',
      'Two teams, one field, cover everywhere: strategy wins.',
    ),
    body: L(
      'Un terrain de jeu avec murs et abris, pour les groupes d’amis, les équipes et les anniversaires.\n\nMasque, protection et briefing sécurité avant chaque partie.',
      'ساحة لعب بجدران ومخابئ، لمجموعات الأصدقاء والفرق وأعياد الميلاد.\n\nقناع وحماية وشرح للسلامة قبل كل جولة.',
      'A field with walls and cover, for friends, teams and birthdays.\n\nMask, protection and a safety briefing before every game.',
    ),
    keywords: kw(
      'paintball Gabès, paintball Tunisie, paintball sud tunisien',
      'بينتبول قابس, بينتبول تونس',
      'paintball Gabes, paintball Tunisia',
    ),
  }),
  activity({
    slug: 'mini-golf',
    kind: 'mini-golf',
    name: L('Mini-golf', 'الغولف المصغّر', 'Mini golf'),
    short: L(
      'Un parcours tranquille pour petits et grands.',
      'مسار هادئ للصغار والكبار.',
      'An easy course for young and old.',
    ),
    body: L(
      'Des trous à jouer en famille, à l’ombre des palmiers, entre deux aventures.',
      'حفر للعب مع العائلة تحت ظلال النخيل، بين مغامرة وأخرى.',
      'Holes to play as a family, in the shade of the palms, between two adventures.',
    ),
    keywords: kw(
      'mini golf Gabès, mini-golf Tunisie, activité famille Gabès',
      'غولف مصغر قابس, أنشطة عائلية قابس',
      'mini golf Gabes, family activities Gabes',
    ),
  }),
  activity({
    slug: 'cinema-plein-air',
    kind: 'cinema',
    featured: true,
    name: L('Cinéma en plein air', 'سينما في الهواء الطلق', 'Open-air cinema'),
    short: L(
      'Un film sous les étoiles, dans un transat ou un lit pour deux.',
      'فيلم تحت النجوم، على كرسي استلقاء أو سرير لشخصين.',
      'A film under the stars, from a deckchair or a daybed for two.',
    ),
    body: L(
      'Les soirées cinéma du parc : un grand écran, les palmiers, et votre place réservée à l’avance.\n\nChoisissez votre zone, votre place, et présentez votre billet à l’entrée.',
      'سهرات السينما في المنتزه: شاشة كبيرة ونخيل ومكانك محجوز مسبقًا.\n\nاختر منطقتك ومقعدك، وقدّم تذكرتك عند الدخول.',
      'The park’s movie nights: a big screen, the palms, and your seat booked ahead.\n\nPick your zone and your seat, and show your ticket at the gate.',
    ),
    keywords: kw(
      'cinéma plein air Gabès, soirée cinéma Gabès, cinéma Tunisie plein air',
      'سينما الهواء الطلق قابس, سهرة سينما قابس',
      'open air cinema Gabes, outdoor cinema Tunisia, movie night Gabes',
    ),
  }),
  activity({
    slug: 'camping',
    kind: 'camping',
    name: L('Camping', 'تخييم', 'Camping'),
    short: L(
      'Une nuit sous la tente, dans l’oasis, après une journée d’aventure.',
      'ليلة في الخيمة وسط الواحة، بعد يوم من المغامرة.',
      'A night under canvas in the oasis, after a day of adventure.',
    ),
    body: L(
      'Tentes, feu de camp et ciel étoilé : restez au parc pour la nuit, en groupe, en classe ou en famille.\n\nSur réservation. Dites-nous combien vous êtes et quand, nous vous répondons avec le programme.',
      'خيام ونار المخيم وسماء مرصّعة بالنجوم: ابقوا في المنتزه لليلة، مع المجموعة أو القسم أو العائلة.\n\nبالحجز المسبق. أخبرونا بعددكم وموعدكم، ونرد عليكم بالبرنامج.',
      'Tents, a campfire and a sky full of stars: stay at the park for the night, as a group, a class or a family.\n\nBy booking. Tell us how many you are and when, and we reply with the plan.',
    ),
    keywords: kw(
      'camping Gabès, camping oasis Gabès, camping Tunisie, nuit sous tente Gabès',
      'تخييم قابس, تخييم واحة قابس, تخييم تونس',
      'camping Gabes, oasis camping Tunisia, camping Tunisia',
    ),
  }),
];

export const DEFAULT_OFFERS: readonly SiteOffer[] = [
  offer({
    slug: 'team-building',
    name: L('Team building', 'بناء روح الفريق', 'Team building'),
    short: L(
      'Une journée d’aventure qui soude vos équipes.',
      'يوم مغامرة يقرّب بين أعضاء فريقك.',
      'An adventure day that brings your team together.',
    ),
    body: L(
      'Défis en équipe, accrobranche, tyrolienne, paintball : nous construisons avec vous un programme sur mesure pour votre entreprise, votre association ou votre club.\n\nDites-nous combien vous êtes et ce que vous cherchez, nous vous proposons une journée et un devis.',
      'تحديات جماعية، مسار المغامرة، زيبلاين، بينتبول: نصمم معكم برنامجًا على المقاس لشركتكم أو جمعيتكم أو ناديكم.\n\nأخبرونا بعددكم وما تبحثون عنه، ونقترح عليكم يومًا وعرض سعر.',
      'Team challenges, ropes course, zipline, paintball: we build a programme with you for your company, association or club.\n\nTell us how many you are and what you want, and we propose a day and a quote.',
    ),
    points: L(
      'Programme sur mesure\nEncadrement par notre équipe\nPossibilité de repas et de pause café\nUne soirée cinéma privée ou une nuit en camping\nDevis pour les groupes',
      'برنامج على المقاس\nإشراف من فريقنا\nإمكانية الغداء واستراحة القهوة\nسهرة سينما خاصة أو ليلة تخييم\nعرض سعر للمجموعات',
      'A programme made for you\nRun by our team\nMeals and coffee breaks on request\nA private movie night or a night camping\nGroup quotes',
    ),
    activities: [
      'accrobranche',
      'tyrolienne',
      'paintball',
      'cinema-plein-air',
      'camping',
    ],
    keywords: kw(
      'team building Gabès, team building Tunisie, team building sud tunisien, sortie entreprise Gabès, séminaire Gabès',
      'بناء روح الفريق قابس, تيم بيلدينغ تونس, خرجة شركة قابس',
      'team building Gabes, team building Tunisia, corporate outing Tunisia',
    ),
  }),
  offer({
    slug: 'anniversaires',
    name: L('Anniversaires', 'أعياد الميلاد', 'Birthdays'),
    short: L(
      'Un anniversaire d’aventurier, sans rien préparer.',
      'عيد ميلاد مغامر دون أي تحضير.',
      'An adventurer’s birthday, with nothing to prepare.',
    ),
    body: L(
      'Activités choisies selon l’âge, un espace pour le gâteau et une équipe qui s’occupe des enfants.\n\nRéservez la date, nous préparons le reste avec vous.',
      'أنشطة حسب العمر، ومكان للكعكة، وفريق يهتم بالأطفال.\n\nاحجزوا التاريخ ونحضّر الباقي معكم.',
      'Activities picked for their age, a spot for the cake and a team looking after the children.\n\nBook the date, and we prepare the rest with you.',
    ),
    points: L(
      'Activités adaptées à l’âge\nEspace pour le goûter\nÉquipe dédiée',
      'أنشطة مناسبة للعمر\nمكان للحلويات\nفريق مخصص',
      'Activities for their age\nA spot for the party food\nA team just for you',
    ),
    keywords: kw(
      'anniversaire enfant Gabès, idée anniversaire Tunisie, fête anniversaire Gabès',
      'عيد ميلاد أطفال قابس, حفلة عيد ميلاد تونس',
      'kids birthday Gabes, birthday party Tunisia',
    ),
  }),
  offer({
    slug: 'ecoles-et-colonies',
    activities: ['accrobranche', 'escalade', 'tir-a-l-arc', 'camping'],
    name: L('Écoles et colonies', 'المدارس والمخيمات', 'Schools and camps'),
    short: L(
      'Une sortie scolaire active, en plein air et encadrée.',
      'رحلة مدرسية نشيطة في الهواء الطلق وبإشراف.',
      'An active school trip, outdoors and supervised.',
    ),
    body: L(
      'Pour les écoles, les clubs et les colonies de vacances : des activités par groupes, encadrées par notre équipe, avec un programme adapté à l’âge.',
      'للمدارس والنوادي والمخيمات الصيفية: أنشطة جماعية بإشراف فريقنا وبرنامج مناسب للعمر.',
      'For schools, clubs and holiday camps: group activities run by our team, with a programme for their age.',
    ),
    points: L(
      'Programme par âge\nGroupes encadrés\nTarifs groupes',
      'برنامج حسب العمر\nمجموعات بإشراف\nأسعار للمجموعات',
      'A programme for each age\nSupervised groups\nGroup prices',
    ),
    keywords: kw(
      'sortie scolaire Gabès, colonie de vacances Tunisie, excursion école Gabès',
      'رحلة مدرسية قابس, مخيم صيفي تونس',
      'school trip Gabes, summer camp Tunisia',
    ),
  }),
  offer({
    slug: 'groupes-et-familles',
    name: L(
      'Groupes et familles',
      'المجموعات والعائلات',
      'Groups and families',
    ),
    short: L(
      'Une journée en plein air pour tous les âges.',
      'يوم في الهواء الطلق لكل الأعمار.',
      'A day outdoors for every age.',
    ),
    body: L(
      'Entre amis, en famille ou avec votre association : combinez les activités et profitez de l’oasis toute la journée.',
      'مع الأصدقاء أو العائلة أو الجمعية: اجمعوا بين الأنشطة واستمتعوا بالواحة طوال اليوم.',
      'With friends, family or your association: mix the activities and enjoy the oasis all day.',
    ),
    points: L(
      'Plusieurs activités en une visite\nAccueil des grands groupes sur réservation',
      'عدة أنشطة في زيارة واحدة\nاستقبال المجموعات الكبيرة بالحجز',
      'Several activities in one visit\nLarge groups welcome when booked',
    ),
    keywords: kw(
      'sortie famille Gabès, que faire à Gabès, loisirs Gabès, activités Gabès',
      'خرجة عائلية قابس, ماذا نفعل في قابس, ترفيه قابس',
      'things to do in Gabes, family day out Tunisia, Gabes activities',
    ),
  }),
];

export const DEFAULT_SITE_CONTENT: SiteContent = {
  schema: SITE_SCHEMA,
  brandName: 'Gabès Adventure',
  logoUrl: '',
  theme: {
    mode: 'auto',
    fixed: 'none',
    windows: suggestedWindows(2027),
    greetings: {},
    heroImages: {},
    particles: 'light',
    motifs: true,
  },
  layout: {
    sections: [
      { id: 'hero', visible: true },
      { id: 'openday', visible: true },
      { id: 'activities', visible: true },
      { id: 'cinema', visible: true },
      { id: 'offers', visible: true },
      { id: 'soon', visible: true },
      { id: 'why', visible: true },
      { id: 'gallery', visible: true },
      { id: 'hours', visible: true },
      { id: 'faq', visible: true },
      { id: 'location', visible: true },
    ],
    hero: 'cinematic',
    cards: 'grid',
    design: { font: 'sans', corners: 'soft' },
  },
  heroImage: null,
  texts: {
    tagline: L(
      'Le parc d’aventure de l’oasis de Gabès',
      'منتزه المغامرات في واحة قابس',
      'The adventure park in the Gabès oasis',
    ),
    heroTitle: L(
      'L’aventure entre mer et palmiers',
      'المغامرة بين البحر والنخيل',
      'Adventure between the sea and the palms',
    ),
    heroSubtitle: L(
      'Accrobranche, tyrolienne, escalade, paintball et cinéma en plein air, au cœur de l’oasis.',
      'مسار المغامرة، زيبلاين، تسلّق، بينتبول وسينما في الهواء الطلق، في قلب الواحة.',
      'Ropes course, zipline, climbing, paintball and open-air cinema, in the heart of the oasis.',
    ),
    heroCta: L('Réserver', 'احجز الآن', 'Book now'),
    activitiesTitle: L('Nos activités', 'أنشطتنا', 'Our activities'),
    activitiesIntro: L(
      'Pour les petits aventuriers comme pour les plus téméraires.',
      'للمغامرين الصغار وللأكثر جرأة.',
      'For little adventurers and the boldest alike.',
    ),
    cinemaTitle: L('Soirées cinéma', 'سهرات السينما', 'Movie nights'),
    cinemaIntro: L(
      'Choisissez votre zone, votre place, et regardez le film sous les étoiles.',
      'اختر منطقتك ومقعدك، وشاهد الفيلم تحت النجوم.',
      'Pick your zone and your seat, and watch the film under the stars.',
    ),
    offersTitle: L('Venir en groupe', 'تعالوا كمجموعة', 'Come as a group'),
    offersIntro: L(
      'Entreprises, anniversaires, écoles et familles : une journée faite pour vous.',
      'شركات، أعياد ميلاد، مدارس وعائلات: يوم مصمم لكم.',
      'Companies, birthdays, schools and families: a day made for you.',
    ),
    whyTitle: L(
      'Pourquoi Gabès Adventure',
      'لماذا Gabès Adventure',
      'Why Gabès Adventure',
    ),
    galleryTitle: L('En images', 'بالصور', 'In pictures'),
    hoursTitle: L('Horaires et tarifs', 'الأوقات والأسعار', 'Hours and prices'),
    hoursNote: L(
      'Certaines activités dépendent de la météo. Appelez-nous avant de venir en cas de vent fort.',
      'بعض الأنشطة تتعلق بالطقس. اتصلوا بنا قبل القدوم في حال الرياح القوية.',
      'Some activities depend on the weather. Call us before you come if it is very windy.',
    ),
    faqTitle: L('Questions fréquentes', 'أسئلة متكررة', 'Questions'),
    locationTitle: L('Nous trouver', 'كيف تصلون إلينا', 'Find us'),
    bookTitle: L('Demande de réservation', 'طلب حجز', 'Booking request'),
    bookIntro: L(
      'Dites-nous quand vous venez et combien vous êtes. Nous vous rappelons ou vous écrivons sur WhatsApp pour confirmer.',
      'أخبرونا متى تأتون وكم عددكم. نتصل بكم أو نراسلكم على واتساب للتأكيد.',
      'Tell us when you are coming and how many you are. We call you or write on WhatsApp to confirm.',
    ),
    banner: L('', '', ''),
  },
  why: [
    {
      title: L('Sécurité d’abord', 'السلامة أولًا', 'Safety first'),
      body: L(
        'Équipement vérifié chaque jour, moniteurs formés, et les activités qui dépendent du vent ferment quand il le faut.',
        'معدات تُفحص كل يوم، ومرافقون مدرَّبون، والأنشطة المرتبطة بالرياح تُغلق عند الحاجة.',
        'Gear checked every day, trained instructors, and wind-dependent activities close when they must.',
      ),
    },
    {
      title: L('Dans l’oasis', 'في قلب الواحة', 'In the oasis'),
      body: L(
        'Une des rares oasis maritimes au monde, entre la mer et les palmiers.',
        'واحدة من الواحات البحرية النادرة في العالم، بين البحر والنخيل.',
        'One of the world’s rare seaside oases, between the sea and the palms.',
      ),
    },
    {
      title: L('Pour tous les âges', 'لكل الأعمار', 'For every age'),
      body: L(
        'Des activités douces pour les petits et des sensations pour les grands.',
        'أنشطة هادئة للصغار وإثارة للكبار.',
        'Gentle activities for the little ones and thrills for the grown-ups.',
      ),
    },
  ],
  activities: DEFAULT_ACTIVITIES,
  offers: DEFAULT_OFFERS,
  gallery: [],
  faq: [
    {
      q: L('Faut-il réserver ?', 'هل يجب الحجز؟', 'Do I need to book?'),
      a: L(
        'Pour les groupes, les anniversaires, le team building et les soirées cinéma, oui. Pour une visite en famille, c’est conseillé le week-end.',
        'بالنسبة للمجموعات وأعياد الميلاد وبناء روح الفريق وسهرات السينما، نعم. وبالنسبة لزيارة عائلية، يُنصح بالحجز في نهاية الأسبوع.',
        'For groups, birthdays, team building and movie nights, yes. For a family visit, it is a good idea at weekends.',
      ),
    },
    {
      q: L(
        'Y a-t-il un âge ou une taille minimum ?',
        'هل هناك سن أو طول أدنى؟',
        'Is there a minimum age or height?',
      ),
      a: L(
        'Oui, selon l’activité. Ils sont indiqués sur la page de chaque activité, et l’équipe les vérifie sur place.',
        'نعم، حسب النشاط. هي مذكورة في صفحة كل نشاط، ويتحقق منها الفريق في المكان.',
        'Yes, it depends on the activity. Each activity’s page says, and the team checks on site.',
      ),
    },
    {
      q: L(
        'Que se passe-t-il s’il y a du vent ?',
        'ماذا يحدث إذا كانت هناك رياح؟',
        'What if it is windy?',
      ),
      a: L(
        'La tyrolienne et le tir à l’arc ferment quand le vent dépasse la limite fixée. Nous vous prévenons et vous proposons une autre date.',
        'يُغلق الزيبلاين والرماية عندما تتجاوز الرياح الحد المسموح. نعلمكم ونقترح عليكم تاريخًا آخر.',
        'The zipline and archery close when the wind goes over the set limit. We let you know and offer another date.',
      ),
    },
    {
      q: L('Comment payer ?', 'كيف أدفع؟', 'How do I pay?'),
      a: L(
        'Sur place, à l’accueil. La réservation en ligne est gratuite.',
        'في المكان، عند الاستقبال. الحجز عبر الإنترنت مجاني.',
        'On site, at the desk. Booking online is free.',
      ),
    },
    {
      q: L('Quoi porter ?', 'ماذا ألبس؟', 'What should I wear?'),
      a: L(
        'Des vêtements de sport et des chaussures fermées. Cheveux longs attachés.',
        'ملابس رياضية وأحذية مغلقة. يُربط الشعر الطويل.',
        'Sports clothes and closed shoes. Tie long hair back.',
      ),
    },
  ],
  contact: {
    phone: '',
    whatsapp: '',
    email: '',
    instagram: 'https://www.instagram.com/adventuresgabes/',
    facebook: '',
    tiktok: '',
    address: L(
      'Oasis de Gabès, Tunisie',
      'واحة قابس، تونس',
      'Gabès oasis, Tunisia',
    ),
    mapsUrl: '',
    lat: null,
    lng: null,
  },
  seo: {
    title: L(
      'Gabès Adventure · Accrobranche, tyrolienne et team building à Gabès',
      'Gabès Adventure · مغامرات، زيبلاين وبناء روح الفريق في قابس',
      'Gabès Adventure · Ropes course, zipline and team building in Gabès',
    ),
    description: L(
      'Parc d’aventure dans l’oasis de Gabès : accrobranche, tyrolienne, escalade, paintball, tir à l’arc et cinéma en plein air. Team building, anniversaires et groupes.',
      'منتزه مغامرات في واحة قابس: مسار المغامرة، زيبلاين، تسلّق، بينتبول، رماية وسينما في الهواء الطلق. بناء روح الفريق وأعياد الميلاد والمجموعات.',
      'Adventure park in the Gabès oasis: ropes course, zipline, climbing, paintball, archery and open-air cinema. Team building, birthdays and groups.',
    ),
    keywords: L(
      'Gabès, parc aventure, accrobranche, tyrolienne, zipline, escalade, paintball, tir à l’arc, team building, anniversaire, sortie famille, Tunisie, sud tunisien, loisirs',
      'قابس, منتزه مغامرات, زيبلاين, تسلق, بينتبول, رماية, بناء روح الفريق, عيد ميلاد, خرجة عائلية, تونس, ترفيه',
      'Gabes, adventure park, ropes course, zipline, climbing, paintball, archery, team building, birthday, family day out, Tunisia, things to do',
    ),
    shareImage: '',
  },
  cinema: DEFAULT_CINEMA_PLAN,
  openDay: DEFAULT_OPEN_DAY,
  countdowns: [],
  tickets: DEFAULT_TICKETS,
};
