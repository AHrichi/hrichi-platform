import type { Localized } from '../models';
import type { HoldKind } from './climb-wall';

/**
 * The climbing wall's library (ADR-0037, climbing wall addendum): the
 * kinds of holds, what each is for and how it is usually set, and what a
 * wall is built from. General practice, like the knots: the hold and
 * wall makers' instructions and the installer win.
 */

const L = (en: string, fr: string, ar: string): Localized => ({ en, fr, ar });

export type WallLibraryGroup = 'holds' | 'build';

export interface WallLibraryEntry {
  readonly id: string;
  readonly group: WallLibraryGroup;
  /** The hold it places, for a hold. */
  readonly kind?: Exclude<HoldKind, 'custom'>;
  readonly name: Localized;
  readonly use: Localized;
  readonly tips: readonly Localized[];
}

export const WALL_LIBRARY: readonly WallLibraryEntry[] = [
  // --------------------------------------------------------- holds --
  {
    id: 'wall-jug',
    group: 'holds',
    kind: 'jug',
    name: L('Jug', 'Bac', 'مقبض الدلو (جَغ)'),
    use: L(
      'A deep, positive hold the whole hand closes on: the easiest to hold.',
      'Une prise franche et profonde où toute la main se referme : la plus facile à tenir.',
      'مقبض عميق تنغلق عليه اليد كلها: أسهل المقابض إمساكًا.',
    ),
    tips: [
      L(
        'Most of a beginners’ or children’s route: one about every 40 cm.',
        'L’essentiel d’une voie débutants ou enfants : un tous les 40 cm environ.',
        'معظم مسار المبتدئين أو الأطفال: واحد كل 40 سم تقريبًا.',
      ),
      L(
        'Turn the lip to face up: a jug turned sideways or down is a different, harder hold.',
        'Tournez la lèvre vers le haut : de côté ou vers le bas, c’est une autre prise, plus dure.',
        'وجّه الحافة إلى الأعلى: إذا أُديرت جانبًا أو إلى الأسفل صارت مقبضًا آخر أصعب.',
      ),
      L(
        'The top hold of an auto-belay route is usually a big jug, so climbers can let go calmly.',
        'La prise du sommet d’une voie en enrouleur est souvent un gros bac, pour lâcher calmement.',
        'المقبض الأخير في مسار جهاز التأمين الذاتي يكون عادةً جَغًا كبيرًا ليترك المتسلق بهدوء.',
      ),
    ],
  },
  {
    id: 'wall-crimp',
    group: 'holds',
    kind: 'crimp',
    name: L('Crimp (edge)', 'Réglette', 'الحافة الضيقة (كريمب)'),
    use: L(
      'A narrow edge held on the fingertips: hard on the fingers.',
      'Un bord étroit tenu du bout des doigts : dur pour les doigts.',
      'حافة ضيقة تُمسك بأطراف الأصابع: متعبة للأصابع.',
    ),
    tips: [
      L(
        'Few or none on beginners’ and children’s routes.',
        'Peu ou pas sur les voies débutants et enfants.',
        'قليلة أو معدومة في مسارات المبتدئين والأطفال.',
      ),
      L(
        'Small crimps make good footholds on an easy route.',
        'Les petites réglettes font de bons pieds sur une voie facile.',
        'الحواف الصغيرة تصلح مواطئ للقدم في المسار السهل.',
      ),
    ],
  },
  {
    id: 'wall-sloper',
    group: 'holds',
    kind: 'sloper',
    name: L('Sloper', 'Plat (arrondi)', 'المقبض المائل الأملس (سلوبر)'),
    use: L(
      'A rounded hold with no edge: it holds by friction, with the palm flat on it.',
      'Une prise arrondie sans bord : elle tient par frottement, la paume à plat.',
      'مقبض مستدير بلا حافة: يُمسك بالاحتكاك وراحة اليد منبسطة عليه.',
    ),
    tips: [
      L(
        'Harder in the heat and when the hands sweat: think of the Gabès summer.',
        'Plus dur à la chaleur et quand les mains transpirent : pensez à l’été de Gabès.',
        'أصعب في الحرّ وعند تعرّق اليدين: فكّر في صيف قابس.',
      ),
      L(
        'Best on a slab or an upright wall; on an overhang it is for strong climbers.',
        'Mieux sur une dalle ou un mur droit ; en dévers, c’est pour les grimpeurs forts.',
        'الأفضل على جدار مائل إلى الخلف أو قائم؛ على الجدار المائل إلى الأمام هو للمتسلقين الأقوياء.',
      ),
    ],
  },
  {
    id: 'wall-pinch',
    group: 'holds',
    kind: 'pinch',
    name: L('Pinch', 'Pince', 'مقبض القَرص (بِنش)'),
    use: L(
      'A hold squeezed between the thumb and the fingers.',
      'Une prise serrée entre le pouce et les doigts.',
      'مقبض يُضغط بين الإبهام والأصابع.',
    ),
    tips: [
      L(
        'Set upright, it is a pinch; turned flat, its top edge becomes a jug or a crimp.',
        'Debout, c’est une pince ; couchée, son bord du haut devient un bac ou une réglette.',
        'إذا وُضع قائمًا فهو للقرص؛ وإذا وُضع أفقيًا صار طرفه العلوي جَغًا أو حافة.',
      ),
    ],
  },
  {
    id: 'wall-pocket',
    group: 'holds',
    kind: 'pocket',
    name: L('Pocket', 'Trou (bidoigt)', 'الجيب (بوكيت)'),
    use: L(
      'A hole for one, two or three fingers.',
      'Un trou pour un, deux ou trois doigts.',
      'ثقب لإصبع أو إصبعين أو ثلاثة.',
    ),
    tips: [
      L(
        'One- and two-finger pockets strain the fingers: not for beginners or children.',
        'Les mono et bidoigts fatiguent les doigts : pas pour débutants ni enfants.',
        'الجيوب لإصبع أو إصبعين ترهق الأصابع: ليست للمبتدئين ولا للأطفال.',
      ),
    ],
  },
  {
    id: 'wall-foot',
    group: 'holds',
    kind: 'foot',
    name: L('Foothold (foot chip)', 'Pied (micro-prise)', 'موطئ القدم'),
    use: L(
      'A small hold for the feet; many are screwed on between the T-nuts.',
      'Une petite prise pour les pieds ; beaucoup se vissent entre les inserts.',
      'مقبض صغير للقدمين؛ كثير منها يُثبَّت بالبراغي بين صواميل T.',
    ),
    tips: [
      L(
        'Put feet where the climber’s feet will be: below and between the hand holds.',
        'Placez les pieds là où seront les pieds du grimpeur : sous et entre les prises de mains.',
        'ضع مواطئ القدم حيث ستكون قدما المتسلق: تحت مقابض اليدين وبينها.',
      ),
      L(
        'Screw-on holds take wood screws, about three each, into the plywood.',
        'Les prises à visser prennent des vis à bois, environ trois chacune, dans le contreplaqué.',
        'المقابض المثبتة بالبراغي تحتاج براغي خشب، نحو ثلاثة لكل واحد، في الخشب الرقائقي.',
      ),
    ],
  },
  {
    id: 'wall-large',
    group: 'holds',
    kind: 'large',
    name: L('Big hold (macro)', 'Grosse prise (macro)', 'مقبض كبير (ماكرو)'),
    use: L(
      'A large hold to grab, step on or stand on: makes a route look fun.',
      'Une grande prise à saisir, où poser le pied ou se tenir : rend la voie ludique.',
      'مقبض كبير يُمسك أو يُداس أو يُقف عليه: يجعل المسار ممتعًا.',
    ),
    tips: [
      L(
        'Big holds often take two bolts or a bolt and screws, so they can’t spin: follow the maker.',
        'Les grosses prises prennent souvent deux boulons ou un boulon et des vis, pour ne pas tourner : suivez le fabricant.',
        'المقابض الكبيرة تحتاج غالبًا مسمارين أو مسمارًا وبراغي كي لا تدور: اتبع تعليمات الصانع.',
      ),
    ],
  },
  {
    id: 'wall-volume',
    group: 'holds',
    kind: 'volume',
    name: L('Volume', 'Volume', 'المجسّم (فوليوم)'),
    use: L(
      'A big shape bolted to the wall, to stand on or to set holds on.',
      'Une grande forme boulonnée au mur, pour s’y tenir ou y poser des prises.',
      'شكل كبير يُثبَّت على الجدار، يُقف عليه أو تُركَّب عليه مقابض.',
    ),
    tips: [
      L(
        'Volumes take two or more bolts; their own T-nuts carry holds on them.',
        'Les volumes prennent deux boulons ou plus ; leurs propres inserts reçoivent des prises.',
        'المجسّمات تحتاج مسمارين أو أكثر؛ وفيها صواميل T خاصة تُركَّب عليها المقابض.',
      ),
      L(
        'On an auto-belay wall, keep big volumes out of the line the climber comes down: they must not hit them.',
        'Sur un mur en enrouleur, gardez les gros volumes hors de la ligne de descente : le grimpeur ne doit pas les heurter.',
        'على جدار التأمين الذاتي، أبعد المجسّمات الكبيرة عن خط النزول: يجب ألا يصطدم بها المتسلق.',
      ),
    ],
  },
  // --------------------------------------------------------- build --
  {
    id: 'wall-holds',
    group: 'build',
    name: L(
      'Hold sets and colours',
      'Lots de prises et couleurs',
      'مجموعات المقابض وألوانها',
    ),
    use: L(
      'Holds are sold in sets of one colour, resin or wood: one colour is one route.',
      'Les prises se vendent par lots d’une couleur, en résine ou en bois : une couleur, une voie.',
      'تُباع المقابض في مجموعات بلون واحد، من الراتنج أو الخشب: لون واحد لكل مسار.',
    ),
    tips: [
      L(
        'Buy holds made for climbing walls (EN 12572-3), never homemade or decorative ones.',
        'Achetez des prises faites pour les murs d’escalade (EN 12572-3), jamais artisanales ni décoratives.',
        'اشترِ مقابض مصنوعة لجدران التسلق (EN 12572-3)، لا مقابض منزلية الصنع أو للزينة.',
      ),
      L(
        'Wash the holds when they get slippery with chalk, sweat and sand.',
        'Lavez les prises quand elles glissent de magnésie, de sueur et de sable.',
        'اغسل المقابض حين تصبح زلقة من المغنيسيا والعرق والرمل.',
      ),
    ],
  },
  {
    id: 'wall-fixings',
    group: 'build',
    name: L(
      'Bolts, T-nuts and screws',
      'Boulons, inserts et vis',
      'المسامير وصواميل T والبراغي',
    ),
    use: L(
      'A hold is bolted (M10) into a T-nut set behind the plywood; foot chips are screwed on.',
      'Une prise se boulonne (M10) dans un insert posé derrière le contreplaqué ; les micro-prises se vissent.',
      'يُثبَّت المقبض بمسمار M10 في صامولة T مركّبة خلف الخشب الرقائقي؛ ومواطئ القدم الصغيرة تُثبَّت بالبراغي.',
    ),
    tips: [
      L(
        'Tighten every bolt until the hold can’t spin, without crushing the hold.',
        'Serrez chaque boulon jusqu’à ce que la prise ne tourne plus, sans l’écraser.',
        'شدّ كل مسمار حتى لا يدور المقبض، دون أن تكسره.',
      ),
      L(
        'Check the holds for spin and cracks every week, and after rain on an outside wall.',
        'Vérifiez chaque semaine que les prises ne tournent pas et ne sont pas fendues, et après la pluie sur un mur extérieur.',
        'افحص كل أسبوع أن المقابض لا تدور ولا تتشقق، وبعد المطر للجدار الخارجي.',
      ),
      L(
        'Bolt length: the hold’s depth plus about 25 mm into the T-nut.',
        'Longueur du boulon : l’épaisseur de la prise plus environ 25 mm dans l’insert.',
        'طول المسمار: سماكة المقبض زائد نحو 25 مم داخل الصامولة.',
      ),
    ],
  },
  {
    id: 'wall-panels',
    group: 'build',
    name: L(
      'Plywood panels and the T-nut grid',
      'Panneaux de contreplaqué et trame d’inserts',
      'ألواح الخشب الرقائقي وشبكة الصواميل',
    ),
    use: L(
      'The face is 18 mm plywood sheets, 1.22 × 2.44 m, drilled about every 20 cm for T-nuts, on a frame.',
      'La face est en contreplaqué 18 mm, plaques de 1,22 × 2,44 m, percées environ tous les 20 cm pour les inserts, sur une ossature.',
      'الواجهة ألواح خشب رقائقي سماكة 18 مم بقياس 1.22 × 2.44 م، مثقوبة كل 20 سم تقريبًا للصواميل، على هيكل.',
    ),
    tips: [
      L(
        'Outside, use exterior-grade plywood and seal the edges: sun and damp ruin the rest.',
        'Dehors, prenez un contreplaqué extérieur et protégez les chants : soleil et humidité abîment le reste.',
        'في الخارج، استعمل خشبًا رقائقيًا للاستعمال الخارجي واحمِ الحواف: الشمس والرطوبة تتلفان غيره.',
      ),
      L(
        'Set the T-nuts before the panels go up: they are put in from the back.',
        'Posez les inserts avant de monter les panneaux : ils se mettent par l’arrière.',
        'ركّب الصواميل قبل رفع الألواح: فهي تُركَّب من الخلف.',
      ),
      L(
        'The frame and its fixing to the tower are sized by the installer, not by this sketch.',
        'L’ossature et sa fixation à la tour sont dimensionnées par l’installateur, pas par ce croquis.',
        'الهيكل وتثبيته على البرج يحدّدهما المركّب، لا هذا الرسم.',
      ),
    ],
  },
  {
    id: 'wall-tower',
    group: 'build',
    name: L('A wall on a tower', 'Un mur sur une tour', 'جدار على برج'),
    use: L(
      'A face on the side of a course tower: climbers go up it to the platform, held by an auto-belay or a top rope.',
      'Une face sur le côté d’une tour du parcours : on y monte jusqu’à la plateforme, assuré par un enrouleur ou une moulinette.',
      'واجهة على جانب برج المسار: يصعدها المتسلقون إلى المنصة، مؤمَّنين بجهاز تأمين ذاتي أو حبل علوي.',
    ),
    tips: [
      L(
        'Above 4.5 m, a climber must be on a rope or an auto-belay: a bouldering wall stays lower (EN 12572-2).',
        'Au-dessus de 4,5 m, le grimpeur doit être sur corde ou enrouleur : un mur de bloc reste plus bas (EN 12572-2).',
        'فوق 4.5 م يجب أن يكون المتسلق على حبل أو جهاز تأمين ذاتي: جدار البولدر يبقى أقل ارتفاعًا (EN 12572-2).',
      ),
      L(
        'Keep the landing at the foot clear and soft; nobody waits under a climber.',
        'Gardez la zone d’arrivée au pied dégagée et souple ; personne n’attend sous un grimpeur.',
        'أبقِ منطقة الهبوط عند القاعدة خالية ولينة؛ لا ينتظر أحد تحت متسلق.',
      ),
      L(
        'One rope line per route: routes side by side, never crossing under another climber’s rope.',
        'Une ligne de corde par voie : les voies côte à côte, jamais sous la corde d’un autre.',
        'خط حبل واحد لكل مسار: المسارات متجاورة، ولا يمرّ أحدها تحت حبل متسلق آخر.',
      ),
    ],
  },
];

export function wallEntry(id: string): WallLibraryEntry | undefined {
  return WALL_LIBRARY.find((e) => e.id === id);
}
