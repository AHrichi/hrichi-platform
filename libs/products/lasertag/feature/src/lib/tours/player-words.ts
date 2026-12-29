import type { TourStepText } from '@ah/platform/tour';
import type { Lang } from '@ah/products/lasertag/domain';
import type { PLAYER_TOUR } from './player-tour';

/** What a player can do here: the tour's steps, and the home page's cards. */
export type PlayerPlace = (typeof PLAYER_TOUR)['steps'][number]['id'];

export const PLAYER_WORDS: Readonly<
  Record<Lang, Readonly<Record<PlayerPlace, TourStepText>>>
> = {
  en: {
    badge: {
      title: 'One badge for every game',
      body: 'Show this at the counter when you take your vest. The code changes all the time, so a photo of it is no use.',
    },
    book: {
      title: 'Book a slot',
      body: 'Pick a day and a time, come alone or as a private group, and invite your friends.',
    },
    games: {
      title: 'Every game you played',
      body: 'Open one to see your shots, your tags and where they happened.',
    },
    progress: {
      title: 'What your games are worth',
      body: 'Your level, the week’s goals and your badges. Nothing here can be bought.',
    },
    clan: {
      title: 'Play as a clan',
      body: 'Recruit, talk, draw a plan together, and challenge another clan.',
    },
    'other-side': {
      title: 'Now see the other side',
      body: 'This button shows the same venue as its manager sees it. That is the whole tour.',
    },
  },
  fr: {
    badge: {
      title: 'Un badge pour toutes vos parties',
      body: 'Montrez-le à l’accueil en prenant votre gilet. Le code change sans cesse : une photo ne sert à rien.',
    },
    book: {
      title: 'Réservez un créneau',
      body: 'Choisissez un jour et une heure, venez seul ou en groupe privé, et invitez vos amis.',
    },
    games: {
      title: 'Toutes vos parties',
      body: 'Ouvrez-en une pour voir vos tirs, vos touches et où elles ont eu lieu.',
    },
    progress: {
      title: 'Ce que valent vos parties',
      body: 'Votre niveau, les objectifs de la semaine et vos médailles. Rien ne s’achète ici.',
    },
    clan: {
      title: 'Jouez en clan',
      body: 'Recrutez, discutez, dessinez un plan ensemble et défiez un autre clan.',
    },
    'other-side': {
      title: 'Voyez l’autre côté',
      body: 'Ce bouton montre la même salle vue par son responsable. La visite est finie.',
    },
  },
  ar: {
    badge: {
      title: 'بطاقة واحدة لكل المباريات',
      body: 'أظهرها عند الاستقبال حين تأخذ سترتك. الرمز يتغيّر باستمرار، فصورته لا تنفع أحدًا.',
    },
    book: {
      title: 'احجز حصة',
      body: 'اختر اليوم والساعة، وتعال وحدك أو مع مجموعة خاصة، وادعُ أصدقاءك.',
    },
    games: {
      title: 'كل مبارياتك',
      body: 'افتح مباراة لترى طلقاتك وإصاباتك وأين حدثت.',
    },
    progress: {
      title: 'ما تساويه مبارياتك',
      body: 'مستواك وأهداف الأسبوع وأوسمتك. لا شيء هنا يُشترى.',
    },
    clan: {
      title: 'العب مع عشيرة',
      body: 'استقطب لاعبين وتحدّث وارسم خطة مع فريقك وتحدَّ عشيرة أخرى.',
    },
    'other-side': {
      title: 'شاهد الجهة الأخرى',
      body: 'هذا الزر يعرض القاعة نفسها كما يراها مسؤولها. انتهت الجولة.',
    },
  },
};
