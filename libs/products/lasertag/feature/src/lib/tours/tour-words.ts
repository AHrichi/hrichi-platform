import type { TourStepText } from '@ah/platform/tour';
import type { Lang } from '@ah/products/lasertag/domain';
import type { PLAYER_TOUR, TEAM_TOUR } from './tours';

type Words<T extends { readonly steps: readonly { readonly id: string }[] }> =
  Readonly<Record<T['steps'][number]['id'], TourStepText>>;

/** In English for everyone until the team pages speak more languages. */
export const TEAM_TOUR_EN: Words<typeof TEAM_TOUR> = {
  areas: {
    title: 'Five places, by what you came to do',
    body: 'Today, the counter, the Workshop, the Guides and the Venue. The “?” beside each title explains the page.',
  },
  today: {
    title: 'Start here every day',
    body: 'Is a session open? Who is coming? Is a kit broken? What is left before opening day?',
  },
  counter: {
    title: 'A player arrives',
    body: 'Scan their badge, then their vest. From now on every hit counts for them.',
  },
  match: {
    title: 'Run a match',
    body: 'Choose the mode and who plays the shots: the simulator, or the real gear. Scores go to every phone and the TV.',
  },
  workshop: {
    title: 'How the gear is made',
    body: 'Light from the blaster, radio from the vest, a cable to this computer. Each card explains one part.',
  },
  shot: {
    title: 'Follow one shot',
    body: 'Press Fire and watch it travel. Damage a flash: the vest refuses the shot, as the real one does.',
  },
  parts: {
    title: 'What to buy',
    body: 'Say how many kits. Type the prices you find: the total follows, and stays on this device.',
  },
  wiring: {
    title: 'How it is connected',
    body: 'Every wire, its colour and its pin. Tap one to read what it does.',
  },
  shell: {
    title: 'Shape the shell in 3D',
    body: 'Turn it, open it up, change its sizes. The checks say if everything fits and if it still looks like a toy.',
  },
  blender: {
    title: 'Go further with Blender and Claude',
    body: 'Save the file, open it in Blender, and tell Claude what to change. Bring the model back to see it here.',
  },
  test: {
    title: 'Try the gear, even without any',
    body: 'Pretend gear answers like the real kits. With real ones, test the lights and measure the range here.',
  },
  guides: {
    title: 'Every task, step by step',
    body: 'Open the venue, build a blaster, repair a kit. One step at a time, and it remembers where you stopped.',
  },
  opening: {
    title: 'Before the first day',
    body: 'What is left to do. The two law lines come first: they can stop the project.',
  },
  hours: {
    title: 'Your hours and prices',
    body: 'Change them here and players see them at once. That is the whole tour: now try anything.',
  },
};

const PLAYER: Readonly<Record<Lang, Words<typeof PLAYER_TOUR>>> = {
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

/** A step's words by id, and the language they are in. */
export function tourWords(
  side: string,
  lang: Lang,
): { readonly lang: Lang; readonly text: (id: string) => TourStepText } {
  const [spoken, words]: [Lang, Readonly<Record<string, TourStepText>>] =
    side === 'player' ? [lang, PLAYER[lang]] : ['en', TEAM_TOUR_EN];
  return {
    lang: spoken,
    text: (id) => words[id] ?? { title: id, body: '' },
  };
}
