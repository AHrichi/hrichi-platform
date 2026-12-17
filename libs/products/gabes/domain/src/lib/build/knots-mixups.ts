import type { Localized } from '../models';
import type { GearSketch, Knot, KnotCompare } from './knots';

/**
 * Gear that is easy to mix up (ADR-0037, look-alikes addendum): a sit
 * harness and a full-body harness, the carabiners' shapes and gates, a
 * quick link and a hardware hook, the ropes, lanyards, devices, rope
 * grabs, helmets, slings, and what the kN on gear means. Each card lays
 * the look-alikes side by side: how to tell them apart, what each is for
 * and its limit. General practice; the makers' instructions, the park's
 * rescue plan and the training win. A draft in each language until the
 * owner approves it there.
 */

const L = (en: string, fr: string, ar: string): Localized => ({ en, fr, ar });

const C = (
  sketch: GearSketch,
  name: Localized,
  tell: Localized,
  use: Localized,
  limit: Localized,
): KnotCompare => ({ sketch, name, tell, use, limit });

const RECORD = L(
  'It is in the equipment register, inspected and in date.',
  'Il est dans le registre des équipements, contrôlé et dans sa durée de vie.',
  'مسجَّل في سجل المعدّات، ومفحوص، وضمن مدة صلاحيته.',
);
const LABEL = L(
  'Read the label or the marks: the standard and the type say what it is, whatever it is called.',
  'Lisez l’étiquette ou le marquage : la norme et le type disent ce que c’est, quel que soit son nom.',
  'اقرأ الملصق أو العلامات: المعيار والنوع يحدّدان ماهيته، أيًّا كان اسمه.',
);
const MAKER = L(
  'The maker’s instructions say what it may be used for: they come first.',
  'La notice du fabricant dit à quoi il peut servir : elle passe avant tout.',
  'تعليمات الصانع تحدّد ما يصلح له: هي المرجع الأول.',
);

export const MIXUPS: readonly Knot[] = [
  {
    id: 'mix-harness',
    group: 'mixups',
    name: L(
      'Sit harness or full-body harness',
      'Baudrier ou harnais complet',
      'حزام الجلوس أم الحزام الكامل',
    ),
    use: L(
      'Both are often called a “harness” (“harnais”), but they are not the same thing, nor for the same people.',
      'On dit souvent « harnais » pour les deux, mais ce n’est ni la même chose, ni pour les mêmes personnes.',
      'كثيرًا ما يُسمّى الاثنان «حزامًا»، لكنهما ليسا الشيء نفسه ولا للأشخاص أنفسهم.',
    ),
    when: [
      L(
        'Kitting out participants and staff, and buying harnesses.',
        'Équiper participants et personnel, et acheter des harnais.',
        'تجهيز المشاركين والعاملين، وشراء الأحزمة.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'harness-sit',
        L('Sit harness', 'Baudrier (cuissard)', 'حزام الجلوس'),
        L(
          'A waist belt and two leg loops; the tie-in point is at the belly.',
          'Une ceinture et deux tours de cuisse ; le point d’encordement est au ventre.',
          'حزام خصر وحلقتان للفخذين؛ ونقطة الربط عند البطن.',
        ),
        L(
          'Adults and older children on the course and the wall; rescuers on a rope (EN 12277, EN 813).',
          'Adultes et grands enfants sur le parcours et le mur ; sauveteurs sur corde (EN 12277, EN 813).',
          'البالغون والأطفال الأكبر سنًّا في المسار وعلى الجدار؛ والمنقذون على الحبل (EN 12277، EN 813).',
        ),
        L(
          'A small child, or someone without marked hips, can tip upside down or slip out of it.',
          'Un petit enfant, ou une personne sans hanches marquées, peut basculer tête en bas ou en glisser.',
          'قد ينقلب الطفل الصغير، أو من لا تبرز وركاه، رأسًا على عقب أو ينزلق منه.',
        ),
      ),
      C(
        'harness-full',
        L('Full-body harness', 'Harnais complet', 'الحزام الكامل'),
        L(
          'Leg loops, waist and shoulder straps in one piece; the tie-in point is at the chest or the back.',
          'Cuisses, taille et bretelles d’un seul tenant ; l’attache est au sternum ou dans le dos.',
          'الفخذان والخصر وحمّالات الكتفين قطعة واحدة؛ ونقطة الربط عند الصدر أو الظهر.',
        ),
        L(
          'Small children (EN 12277 type A) and work at height where a fall must be stopped (EN 361).',
          'Petits enfants (EN 12277 type A) et travail en hauteur avec arrêt de chute (EN 361).',
          'الأطفال الصغار (EN 12277 النوع A) والعمل على ارتفاع حيث يجب إيقاف السقوط (EN 361).',
        ),
        L(
          'Harder to fit well; with a back attachment the person can’t reach their own lanyards.',
          'Plus difficile à bien régler ; avec une attache dorsale, la personne n’atteint pas ses longes.',
          'أصعب في الضبط الجيد؛ ومع الربط من الظهر لا يصل الشخص إلى حبال ربطه.',
        ),
      ),
      C(
        'harness-chest',
        L('Chest harness', 'Harnais de torse (bretelles)', 'حزام الصدر'),
        L(
          'Shoulder straps only, with no leg loops.',
          'Seulement des bretelles, sans tours de cuisse.',
          'حمّالات كتفين فقط، دون حلقات للفخذين.',
        ),
        L(
          'Added to a sit harness to keep someone upright (EN 12277 type D).',
          'Ajouté à un baudrier pour garder la personne droite (EN 12277 type D).',
          'يُضاف إلى حزام الجلوس ليُبقي الشخص منتصبًا (EN 12277 النوع D).',
        ),
        L(
          'Never worn on its own: alone, it can strangle in a fall.',
          'Jamais porté seul : seul, il peut étrangler lors d’une chute.',
          'لا يُلبس وحده أبدًا: وحده قد يخنق عند السقوط.',
        ),
      ),
    ],
    check: [LABEL, RECORD],
    never: [
      L(
        'Never choose by name alone: check the size and the weight range the maker gives.',
        'Ne choisissez jamais au nom seul : vérifiez la taille et le poids admis par le fabricant.',
        'لا تختر بالاسم وحده أبدًا: تحقّق من المقاس والوزن الذي يسمح به الصانع.',
      ),
    ],
    limits: [
      L(
        'A harness only holds as well as it is fitted: check every buckle and strap, every time.',
        'Un harnais ne retient que s’il est bien réglé : vérifiez chaque boucle et sangle, à chaque fois.',
        'الحزام لا يمسك جيدًا إلا إذا ضُبط جيدًا: تحقّق من كل إبزيم وشريط في كل مرة.',
      ),
      L(
        'Hanging still in any harness becomes dangerous within minutes: plan to bring the person down quickly.',
        'Rester suspendu immobile dans n’importe quel harnais devient dangereux en quelques minutes : prévoyez de descendre la personne vite.',
        'البقاء معلّقًا دون حركة في أي حزام يصبح خطرًا خلال دقائق: خطّط لإنزال الشخص بسرعة.',
      ),
    ],
  },
  {
    id: 'mix-carabiner-shape',
    group: 'mixups',
    name: L(
      'Carabiner shapes: D, asymmetric D, oval, pear',
      'Formes de mousquetons : D, D asymétrique, ovale, poire',
      'أشكال الكارابينات: D، وD غير المتماثل، والبيضاوي، والكمّثري',
    ),
    use: L(
      'The shape decides what a carabiner is good at.',
      'La forme décide de ce pour quoi un mousqueton est bon.',
      'الشكل يحدّد ما يصلح له الكارابين.',
    ),
    when: [
      L(
        'Choosing a carabiner for a rescue kit, a pulley or a lanyard.',
        'Choisir un mousqueton pour un kit de secours, une poulie ou une longe.',
        'اختيار كارابين لحقيبة إنقاذ أو لبكرة أو لحبل ربط.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'carabiner-d',
        L('D', 'D', 'D'),
        L(
          'Shaped like a D: the load sits along the straight back.',
          'En forme de D : la charge se place le long du dos droit.',
          'على شكل D: يستقرّ الحمل على طول الظهر المستقيم.',
        ),
        L(
          'The strongest for its weight: anchors and lanyards.',
          'Le plus résistant pour son poids : ancrages et longes.',
          'الأمتن بالنسبة لوزنه: نقاط التثبيت وحبال الربط.',
        ),
        L(
          'A smaller opening: fewer ropes and slings fit.',
          'Une ouverture plus petite : moins de cordes et d’anneaux y passent.',
          'فتحة أصغر: يتّسع لعدد أقل من الحبال والحلقات.',
        ),
      ),
      C(
        'carabiner-offset',
        L('Asymmetric D', 'D asymétrique', 'D غير المتماثل'),
        L(
          'A D that widens towards the gate end.',
          'Un D qui s’élargit du côté de l’ouverture.',
          'شكل D يتّسع من جهة البوابة.',
        ),
        L(
          'Light, with a wide gate: quickdraws and general use.',
          'Léger, à grande ouverture : dégaines et usage courant.',
          'خفيف، وبوابته واسعة: الوصلات السريعة والاستعمال العام.',
        ),
        L(
          'Less room for a Munter hitch than a pear.',
          'Moins de place pour un demi-cabestan qu’une poire.',
          'مساحة أقل لعقدة مونتر من الكمّثري.',
        ),
      ),
      C(
        'carabiner-oval',
        L('Oval', 'Ovale', 'البيضاوي'),
        L(
          'Symmetrical: both ends the same.',
          'Symétrique : les deux bouts sont pareils.',
          'متماثل: طرفاه متشابهان.',
        ),
        L(
          'Pulleys, ascenders and devices that must sit centred.',
          'Poulies, bloqueurs et appareils qui doivent rester centrés.',
          'البكرات وأجهزة الصعود والأجهزة التي يجب أن تبقى في الوسط.',
        ),
        L(
          'Weaker than a D: the gate takes part of the load.',
          'Moins résistant qu’un D : le doigt reprend une partie de la charge.',
          'أقل متانة من D: البوابة تتحمّل جزءًا من الحمل.',
        ),
      ),
      C(
        'carabiner-hms',
        L('Pear (HMS)', 'Poire (HMS)', 'الكمّثري (HMS)'),
        L(
          'One wide, round end; marked with an H.',
          'Un gros bout arrondi ; marqué d’un H.',
          'طرف عريض مستدير؛ ويحمل الحرف H.',
        ),
        L(
          'The Munter hitch, belaying, several ropes at an anchor.',
          'Le demi-cabestan, l’assurage, plusieurs cordes à un relais.',
          'عقدة مونتر، والتأمين، وعدّة حبال عند نقطة التثبيت.',
        ),
        L(
          'Heavier, and it turns easily into a cross-load.',
          'Plus lourd, et il se met facilement en travers.',
          'أثقل، وينقلب بسهولة ليُحمَّل عرضيًا.',
        ),
      ),
    ],
    check: [
      L(
        'Its type letter and its strengths are marked on its back.',
        'Sa lettre de type et ses résistances sont gravées sur son dos.',
        'حرف نوعه وقيم متانته محفورة على ظهره.',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never load it across the gate: turn it so the load runs along the back.',
        'Jamais chargé en travers du doigt : tournez-le pour que la charge suive le dos.',
        'لا تحمّله أبدًا عرضيًا على البوابة: أدِره ليمرّ الحمل على طول الظهر.',
      ),
    ],
    limits: [
      L(
        'A carabiner is only at full strength along its back with the gate closed; across, or with the gate open, it holds a fraction of that.',
        'Un mousqueton n’a toute sa résistance que dans le grand axe, doigt fermé ; en travers ou doigt ouvert, il n’en garde qu’une fraction.',
        'لا تكتمل متانة الكارابين إلا على طول ظهره والبوابة مغلقة؛ عرضيًا أو والبوابة مفتوحة لا يبقى منها إلا جزء.',
      ),
    ],
  },
  {
    id: 'mix-carabiner-gate',
    group: 'mixups',
    name: L(
      'Carabiner gates: plain, screw, automatic',
      'Doigts de mousquetons : simple, à vis, automatique',
      'بوابات الكارابينات: عادية، ولولبية، وتلقائية',
    ),
    use: L(
      '“Closed” is not “locked”: only a locked gate stays shut when something presses on it.',
      '« Fermé » n’est pas « verrouillé » : seul un doigt verrouillé reste fermé quand quelque chose appuie dessus.',
      '«مغلقة» ليست «مقفلة»: وحدها البوابة المقفلة تبقى مغلقة إذا ضغط عليها شيء.',
    ),
    when: [
      L(
        'Clipping a person to anything: a lanyard, a descender, a rescue anchor.',
        'Relier une personne à quoi que ce soit : une longe, un descendeur, un ancrage de secours.',
        'ربط شخص بأي شيء: حبل ربط، أو جهاز نزول، أو نقطة تثبيت إنقاذ.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'gate-plain',
        L('Plain gate', 'Doigt simple', 'بوابة عادية'),
        L(
          'Nothing to turn: a push opens it.',
          'Rien à tourner : une poussée l’ouvre.',
          'لا شيء يُدار: دفعة تفتحها.',
        ),
        L(
          'Quickdraws and clipping material.',
          'Dégaines et matériel.',
          'الوصلات السريعة وتعليق المعدّات.',
        ),
        L(
          'Never alone for a person in a rescue: a rope or an edge can push it open.',
          'Jamais seul pour une personne en secours : une corde ou une arête peut l’ouvrir.',
          'لا يُستعمل وحده أبدًا لشخص في الإنقاذ: قد يفتحه حبل أو حافة.',
        ),
      ),
      C(
        'gate-screw',
        L('Screw gate', 'Doigt à vis', 'بوابة لولبية'),
        L(
          'A sleeve you screw shut by hand.',
          'Une bague qu’on visse à la main.',
          'حلقة تُشدّ باليد لإغلاقها.',
        ),
        L(
          'Anchors, descenders, connections that stay a while.',
          'Ancrages, descendeurs, liaisons qui restent en place.',
          'نقاط التثبيت وأجهزة النزول والوصلات التي تبقى مدة.',
        ),
        L(
          'Locked only if someone screwed it: it can work loose, so check it.',
          'Verrouillé seulement si on l’a vissé : il peut se dévisser, vérifiez-le.',
          'لا يكون مقفلًا إلا إذا شدّه أحد: قد يرتخي، فتحقّق منه.',
        ),
      ),
      C(
        'gate-auto',
        L(
          'Automatic gate (twist or triple lock)',
          'Doigt automatique (quart de tour, triple action)',
          'بوابة تلقائية (ربع دورة أو ثلاثية الحركة)',
        ),
        L(
          'The sleeve springs back by itself; opening takes two or three moves.',
          'La bague revient seule ; il faut deux ou trois gestes pour ouvrir.',
          'الحلقة تعود وحدها؛ ويتطلّب الفتح حركتين أو ثلاثًا.',
        ),
        L(
          'Lanyards and harness connections opened often: it can’t be left unlocked by mistake.',
          'Longes et liaisons au baudrier ouvertes souvent : on ne peut pas l’oublier déverrouillé.',
          'حبال الربط ووصلات الحزام التي تُفتح كثيرًا: لا يمكن نسيانها مفتوحة.',
        ),
        L(
          'Sand and dirt can jam it half open: clean it and check it snaps shut.',
          'Sable et saleté peuvent le bloquer à moitié ouvert : nettoyez-le et vérifiez qu’il se referme d’un coup.',
          'قد يعلقها الرمل والأوساخ نصف مفتوحة: نظّفها وتحقّق أنها تنغلق بسرعة.',
        ),
      ),
    ],
    check: [
      L(
        'After locking, squeeze the gate: it must not open.',
        'Après verrouillage, pressez le doigt : il ne doit pas s’ouvrir.',
        'بعد القفل، اضغط على البوابة: يجب ألّا تنفتح.',
      ),
    ],
    never: [
      L(
        'Never trust a gate you haven’t checked with your own hand.',
        'Ne vous fiez jamais à un doigt que vous n’avez pas vérifié de la main.',
        'لا تثق أبدًا ببوابة لم تتحقّق منها بيدك.',
      ),
    ],
    limits: [
      L(
        'A locking gate stops it opening by accident; it does not make the carabiner any stronger.',
        'Un verrouillage l’empêche de s’ouvrir par accident ; il ne rend pas le mousqueton plus résistant.',
        'القفل يمنع انفتاحها صدفة؛ لكنه لا يزيد الكارابين متانة.',
      ),
    ],
  },
  {
    id: 'mix-quicklink',
    group: 'mixups',
    name: L(
      'Quick link, carabiner or hardware hook',
      'Maillon rapide, mousqueton ou crochet de bricolage',
      'الحلقة السريعة أم الكارابين أم خطاف المتاجر',
    ),
    use: L(
      'They look alike; only some are made to hold a person.',
      'Ils se ressemblent ; seuls certains sont faits pour retenir une personne.',
      'متشابهة؛ وبعضها فقط مصنوع لحمل شخص.',
    ),
    when: [
      L(
        'Buying connectors, and checking what is already in the stores.',
        'Acheter des connecteurs, et vérifier ce qui est déjà en stock.',
        'شراء الموصلات، والتحقّق ممّا في المخزن.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'quick-link',
        L('Quick link', 'Maillon rapide', 'الحلقة السريعة (المايون)'),
        L(
          'A closed link with a threaded nut, no spring gate.',
          'Un maillon fermé par un écrou fileté, sans doigt à ressort.',
          'حلقة مغلقة بصامولة ملولبة، دون بوابة بنابض.',
        ),
        L(
          'Connections that stay in place, tightened with a spanner (EN 362 class Q).',
          'Liaisons qui restent en place, serrées à la clé (EN 362 classe Q).',
          'الوصلات التي تبقى مكانها، مشدودة بمفتاح (EN 362 الفئة Q).',
        ),
        L(
          'Strong only with the nut fully screwed shut; slow to open in a rescue.',
          'Résistant seulement écrou entièrement vissé ; lent à ouvrir en secours.',
          'متين فقط والصامولة مشدودة تمامًا؛ وبطيء الفتح في الإنقاذ.',
        ),
      ),
      C(
        'carabiner-d',
        L(
          'Climbing or PPE carabiner',
          'Mousqueton d’escalade ou EPI',
          'كارابين تسلق أو معدّات حماية',
        ),
        L(
          'A spring gate; its standard and kN are marked on it.',
          'Un doigt à ressort ; sa norme et ses kN sont gravés dessus.',
          'بوابة بنابض؛ ومعيارها وقيمها بالكيلو نيوتن محفورة عليها.',
        ),
        L(
          'Everything that holds a person and is clipped and unclipped.',
          'Tout ce qui retient une personne et se mousquetonne et se démousquetonne.',
          'كل ما يحمل شخصًا ويُعلَّق ويُفكّ.',
        ),
        L(
          'Its strength drops sharply across the gate or with the gate open.',
          'Sa résistance chute en travers du doigt ou doigt ouvert.',
          'تنخفض متانته كثيرًا عرضيًا أو والبوابة مفتوحة.',
        ),
      ),
      C(
        'snap-hook',
        L('Hardware-store hook', 'Crochet de bricolage', 'خطاف من متجر العُدد'),
        L(
          'No standard and no kN marked; often a thin wire gate.',
          'Ni norme ni kN gravés ; souvent un doigt en fil fin.',
          'لا معيار ولا قيم كيلو نيوتن محفورة؛ وغالبًا بوابة من سلك رفيع.',
        ),
        L(
          'Keys, tarps and tools: nothing on the course.',
          'Clés, bâches et outils : rien sur le parcours.',
          'المفاتيح والأغطية والأدوات: لا شيء في المسار.',
        ),
        L(
          'Never for a person, a rescue or an anchor: its strength is unknown.',
          'Jamais pour une personne, un secours ou un ancrage : sa résistance est inconnue.',
          'لا يُستعمل أبدًا لشخص أو إنقاذ أو تثبيت: متانته مجهولة.',
        ),
      ),
    ],
    check: [
      L(
        'Look for the standard (EN 362 or EN 12275) and the kN marks: no marks, never for people.',
        'Cherchez la norme (EN 362 ou EN 12275) et les kN gravés : sans marquage, jamais pour des personnes.',
        'ابحث عن المعيار (EN 362 أو EN 12275) وقيم الكيلو نيوتن: دون علامات، لا يُستعمل للأشخاص أبدًا.',
      ),
    ],
    never: [
      L(
        'Never leave a quick link half screwed, and never bring a hardware-store link onto the course.',
        'Ne laissez jamais un maillon à moitié vissé, et n’apportez jamais un maillon de bricolage sur le parcours.',
        'لا تترك أبدًا حلقة سريعة نصف مشدودة، ولا تُدخل أبدًا حلقة من متجر العُدد إلى المسار.',
      ),
    ],
    limits: [
      L(
        'A quick link is for connections meant to stay closed, not for clipping in and out.',
        'Un maillon rapide sert aux liaisons qui restent fermées, pas à se mousquetonner et se démousquetonner.',
        'الحلقة السريعة للوصلات التي تبقى مغلقة، لا للتعليق والفكّ المتكرّر.',
      ),
    ],
  },
  {
    id: 'mix-rope',
    group: 'mixups',
    name: L(
      'Dynamic rope, low-stretch rope, cord',
      'Corde dynamique, semi-statique, cordelette',
      'الحبل الديناميكي، والحبل قليل التمدّد، والحبل الرفيع',
    ),
    use: L(
      'Ropes look alike but stretch very differently, and that decides what each is for.',
      'Les cordes se ressemblent mais s’allongent très différemment, et cela décide de leur usage.',
      'الحبال متشابهة لكنها تتمدّد بشكل مختلف جدًّا، وهذا ما يحدّد استعمال كل منها.',
    ),
    when: [
      L(
        'Choosing the rope for a rescue kit, the wall or hauling.',
        'Choisir la corde d’un kit de secours, du mur ou d’un mouflage.',
        'اختيار حبل حقيبة الإنقاذ أو الجدار أو الرفع.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'rope-dynamic',
        L('Dynamic rope', 'Corde dynamique', 'الحبل الديناميكي'),
        L(
          'Stretches a lot under load; label EN 892, often with bright patterns.',
          'S’allonge beaucoup sous charge ; étiquette EN 892, souvent à motifs vifs.',
          'يتمدّد كثيرًا تحت الحمل؛ ملصقه EN 892، وغالبًا بنقوش زاهية.',
        ),
        L(
          'Belaying a climber who can fall onto it: it soaks up the fall.',
          'Assurer un grimpeur qui peut tomber dessus : elle amortit la chute.',
          'تأمين متسلّق قد يسقط عليه: يمتصّ السقوط.',
        ),
        L(
          'Bounces and stretches: poor for hauling, lowering or rope access.',
          'Rebondit et s’allonge : mauvaise pour mouflage, descente de victime ou travail sur corde.',
          'يرتدّ ويتمدّد: غير مناسب للرفع أو الإنزال أو العمل على الحبال.',
        ),
      ),
      C(
        'rope-static',
        L('Low-stretch rope', 'Corde semi-statique', 'الحبل قليل التمدّد'),
        L(
          'Barely stretches; label EN 1891 type A or B, often plain white or one colour.',
          'S’allonge à peine ; étiquette EN 1891 type A ou B, souvent blanche ou unie.',
          'يكاد لا يتمدّد؛ ملصقه EN 1891 النوع A أو B، وغالبًا أبيض أو بلون واحد.',
        ),
        L(
          'Rescue, lowering, hauling and abseiling.',
          'Secours, descente de victime, mouflage et rappel.',
          'الإنقاذ والإنزال والرفع والنزول بالحبل.',
        ),
        L(
          'Never for a climber who can fall from above the anchor: the shock is brutal.',
          'Jamais pour un grimpeur qui peut tomber au-dessus du point d’ancrage : le choc est brutal.',
          'لا يُستعمل أبدًا لمتسلّق قد يسقط من فوق نقطة التثبيت: الصدمة عنيفة.',
        ),
      ),
      C(
        'cord',
        L('Accessory cord', 'Cordelette', 'الحبل الرفيع'),
        L(
          'Thin, 4 to 8 mm, sold by the metre.',
          'Fine, de 4 à 8 mm, vendue au mètre.',
          'رفيع، من 4 إلى 8 مم، ويُباع بالمتر.',
        ),
        L(
          'Prusik and autoblock loops; tying material.',
          'Anneaux de prusik et d’autobloquant ; attacher du matériel.',
          'حلقات البروسيك والأوتوبلوك؛ وربط المعدّات.',
        ),
        L(
          'Never as the rope a person hangs on.',
          'Jamais comme la corde où une personne est suspendue.',
          'لا يُستعمل أبدًا كالحبل الذي يُعلَّق عليه شخص.',
        ),
      ),
    ],
    check: [
      L(
        'The label, or the tape at its end, gives the standard and the diameter.',
        'L’étiquette, ou le ruban en bout, donne la norme et le diamètre.',
        'الملصق، أو الشريط عند طرفه، يذكر المعيار والقطر.',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never mix ropes up in the store: label each one and keep them apart.',
        'Ne mélangez jamais les cordes au stock : étiquetez-les et rangez-les à part.',
        'لا تخلط الحبال أبدًا في المخزن: ضع ملصقًا على كل حبل واحفظها منفصلة.',
      ),
    ],
    limits: [
      L(
        'Every rope loses strength with knots, edges, sun, wet and age: follow the maker’s lifetime, and retire it after a big fall.',
        'Toute corde perd de sa résistance avec les nœuds, les arêtes, le soleil, l’humidité et l’âge : respectez la durée de vie du fabricant et réformez-la après une grosse chute.',
        'كل حبل يفقد متانته مع العقد والحواف والشمس والرطوبة والعمر: التزم بمدة صلاحية الصانع، وأخرجه من الخدمة بعد سقوط كبير.',
      ),
    ],
  },
  {
    id: 'mix-lanyard',
    group: 'mixups',
    name: L(
      'Lanyard, energy absorber, continuous lifeline',
      'Longe, absorbeur d’énergie, ligne de vie continue',
      'حبل الربط، وماصّ الطاقة، وخط الحياة المتواصل',
    ),
    use: L(
      'All three tie a person to the course, but they stop a fall very differently.',
      'Les trois relient une personne au parcours, mais arrêtent une chute très différemment.',
      'الثلاثة تربط الشخص بالمسار، لكنها توقف السقوط بطرق مختلفة جدًّا.',
    ),
    when: [
      L(
        'Choosing what participants and staff clip to the course with.',
        'Choisir avec quoi participants et personnel se relient au parcours.',
        'اختيار ما يربط به المشاركون والعاملون أنفسهم بالمسار.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'lanyard-plain',
        L('Plain lanyard', 'Longe simple', 'حبل ربط عادي'),
        L(
          'A rope or webbing strap with a connector, nothing else.',
          'Une corde ou une sangle avec un connecteur, rien d’autre.',
          'حبل أو شريط بموصل، لا شيء غير ذلك.',
        ),
        L(
          'Staying clipped where the anchor is at waist height or above.',
          'Rester relié quand l’ancrage est à hauteur de taille ou au-dessus.',
          'البقاء مربوطًا حيث نقطة التثبيت بمستوى الخصر أو أعلى.',
        ),
        L(
          'A fall with slack, the anchor below you, gives the body a huge shock.',
          'Une chute avec du mou, ancrage sous vous, donne un choc énorme au corps.',
          'السقوط مع ارتخاء والتثبيت تحتك يعطي الجسم صدمة هائلة.',
        ),
      ),
      C(
        'lanyard-absorber',
        L(
          'Lanyard with an energy absorber',
          'Longe avec absorbeur',
          'حبل ربط بماصّ طاقة',
        ),
        L(
          'A pouch that tears open in a fall (EN 355; EN 958 for via ferrata).',
          'Une pochette qui se déchire lors d’une chute (EN 355 ; EN 958 en via ferrata).',
          'جيب ينفتح بالتمزّق عند السقوط (EN 355؛ وEN 958 لمسارات الفيا فيراتا).',
        ),
        L(
          'Where a long fall is possible: via ferrata, ladders, work at height.',
          'Là où une longue chute est possible : via ferrata, échelles, travail en hauteur.',
          'حيث يمكن سقوط طويل: الفيا فيراتا والسلالم والعمل على ارتفاع.',
        ),
        L(
          'Needs clear space below to open; once torn, the whole lanyard is retired.',
          'Il faut un tirant d’air dessous pour qu’il s’ouvre ; une fois déchiré, toute la longe est réformée.',
          'يحتاج مسافة خالية تحته لينفتح؛ وبعد تمزّقه يُخرج الحبل كله من الخدمة.',
        ),
      ),
      C(
        'lanyard-smart',
        L(
          'Continuous lifeline (smart lanyards)',
          'Ligne de vie continue (longes intelligentes)',
          'خط حياة متواصل (حبال ربط ذكية)',
        ),
        L(
          'Two connectors that can’t both be open at once, or a trolley that never leaves the cable.',
          'Deux connecteurs qui ne peuvent pas être ouverts en même temps, ou un chariot qui ne quitte jamais le câble.',
          'موصلان لا يمكن فتحهما معًا، أو عربة لا تغادر الكابل أبدًا.',
        ),
        L(
          'Participants on the course: they can’t unclip by mistake (EN 15567).',
          'Participants sur le parcours : ils ne peuvent pas se décrocher par erreur (EN 15567).',
          'المشاركون في المسار: لا يمكنهم فكّ أنفسهم خطأً (EN 15567).',
        ),
        L(
          'Only as safe as its upkeep: check the interlock every day.',
          'Sûre seulement si elle est entretenue : vérifiez le verrouillage croisé chaque jour.',
          'آمن بقدر صيانته فقط: تحقّق من القفل المتبادل كل يوم.',
        ),
      ),
    ],
    check: [
      L(
        'Its length suits the place: short enough to keep any fall short.',
        'Sa longueur convient au lieu : assez courte pour qu’une chute reste courte.',
        'طوله يناسب المكان: قصير بما يكفي ليبقى أي سقوط قصيرًا.',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never shorten a lanyard with a knot: it weakens it.',
        'Ne raccourcissez jamais une longe avec un nœud : cela l’affaiblit.',
        'لا تقصّر حبل الربط أبدًا بعقدة: ذلك يضعفه.',
      ),
    ],
    limits: [
      L(
        'No lanyard stops someone hitting what is below them: the fall still needs room.',
        'Aucune longe n’empêche de heurter ce qui est en dessous : la chute a toujours besoin de place.',
        'لا يمنع أي حبل ربط الشخص من الارتطام بما تحته: السقوط يحتاج دائمًا إلى مسافة.',
      ),
    ],
  },
  {
    id: 'mix-devices',
    group: 'mixups',
    name: L(
      'Belay device, self-braking descender, figure eight',
      'Système d’assurage, descendeur autofreinant, huit',
      'جهاز التأمين، وجهاز النزول ذاتي الكبح، والثمانية',
    ),
    use: L(
      'All three let the rope run with friction; only some stop it if the hand lets go.',
      'Les trois font glisser la corde avec frottement ; seuls certains la bloquent si la main lâche.',
      'الثلاثة تُمرّر الحبل مع احتكاك؛ وبعضها فقط يوقفه إذا أفلتت اليد.',
    ),
    when: [
      L(
        'Choosing the device for the rescue kit and for the wall.',
        'Choisir l’appareil du kit de secours et du mur.',
        'اختيار جهاز حقيبة الإنقاذ وجهاز الجدار.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'device-tube',
        L('Tube belay device', 'Système d’assurage tube', 'جهاز تأمين أنبوبي'),
        L(
          'A small metal tube with one or two slots, no moving parts.',
          'Un petit tube métallique à une ou deux fentes, sans pièce mobile.',
          'أنبوب معدني صغير بفتحة أو فتحتين، دون أجزاء متحركة.',
        ),
        L(
          'Belaying a climber; abseiling (EN 15151-2).',
          'Assurer un grimpeur ; descendre en rappel (EN 15151-2).',
          'تأمين متسلّق؛ والنزول بالحبل (EN 15151-2).',
        ),
        L(
          'Doesn’t brake by itself: a hand always holds the brake rope.',
          'Ne freine pas seul : une main tient toujours la corde côté frein.',
          'لا يكبح وحده: يد تمسك دائمًا بحبل الكبح.',
        ),
      ),
      C(
        'device-autobrake',
        L(
          'Self-braking descender',
          'Descendeur autofreinant',
          'جهاز نزول ذاتي الكبح',
        ),
        L(
          'A box with a handle and a cam; the rope’s route is drawn on it.',
          'Un boîtier à poignée et came ; le passage de la corde est dessiné dessus.',
          'علبة بمقبض وكامة؛ ومسار الحبل مرسوم عليها.',
        ),
        L(
          'Lowering a person in a rescue; rope access (EN 341, EN 12841 type C).',
          'Descendre une personne en secours ; travail sur corde (EN 341, EN 12841 type C).',
          'إنزال شخص في الإنقاذ؛ والعمل على الحبال (EN 341، EN 12841 النوع C).',
        ),
        L(
          'Threaded the wrong way it doesn’t brake: test it before every use.',
          'Mal installé, il ne freine pas : testez-le avant chaque usage.',
          'إذا رُكّب بالعكس لا يكبح: اختبره قبل كل استعمال.',
        ),
      ),
      C(
        'device-eight',
        L('Figure eight', 'Huit', 'الثمانية'),
        L(
          'A metal 8 with a big ring and a small one.',
          'Un 8 métallique, un grand anneau et un petit.',
          'شكل 8 معدني بحلقة كبيرة وأخرى صغيرة.',
        ),
        L(
          'Old-style abseiling.',
          'Le rappel à l’ancienne.',
          'النزول بالحبل بالطريقة القديمة.',
        ),
        L(
          'Twists the rope and doesn’t brake by itself: not for rescue on the course.',
          'Vrille la corde et ne freine pas seul : pas pour le secours sur le parcours.',
          'يلوي الحبل ولا يكبح وحده: ليس للإنقاذ في المسار.',
        ),
      ),
    ],
    check: [
      L(
        'Before anyone is loaded: pull the load side hard and see it hold.',
        'Avant de charger quiconque : tirez fort côté charge et vérifiez qu’il bloque.',
        'قبل تحميل أي شخص: اسحب جهة الحمل بقوة وتحقّق أنه يثبت.',
      ),
      MAKER,
    ],
    never: [
      L(
        'Never let go of the brake rope on a device that does not brake by itself.',
        'Ne lâchez jamais la corde côté frein d’un appareil qui ne freine pas seul.',
        'لا تُفلت أبدًا حبل الكبح في جهاز لا يكبح وحده.',
      ),
    ],
    limits: [
      L(
        'A device works only with the rope diameters marked on it.',
        'Un appareil ne fonctionne qu’avec les diamètres de corde gravés dessus.',
        'لا يعمل الجهاز إلا مع أقطار الحبال المحفورة عليه.',
      ),
    ],
  },
  {
    id: 'mix-grabs',
    group: 'mixups',
    name: L(
      'Ascender, fall arrester, prusik',
      'Bloqueur, antichute mobile, prusik',
      'جهاز الصعود، ومانع السقوط المتحرّك، والبروسيك',
    ),
    use: L(
      'All grip the rope one way; only one is made to stop a fall.',
      'Tous bloquent la corde dans un sens ; un seul est fait pour arrêter une chute.',
      'كلها تمسك الحبل في اتجاه واحد؛ وواحد فقط مصنوع لإيقاف السقوط.',
    ),
    when: [
      L(
        'Climbing a rope, hauling, or backing someone up on a vertical line.',
        'Monter sur corde, mouflage, ou assurer quelqu’un sur une ligne verticale.',
        'الصعود على الحبل، أو الرفع، أو تأمين شخص على خط عمودي.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'ascender',
        L('Ascender', 'Bloqueur (poignée)', 'جهاز الصعود'),
        L(
          'A toothed cam in a frame, often with a handle.',
          'Une came à dents dans un corps, souvent avec une poignée.',
          'كامة مسنّنة في إطار، وغالبًا بمقبض.',
        ),
        L(
          'Climbing up a rope; holding progress when hauling (EN 567, EN 12841 type B).',
          'Monter sur corde ; retenir la progression en mouflage (EN 567, EN 12841 type B).',
          'الصعود على الحبل؛ والإمساك بالتقدّم عند الرفع (EN 567، EN 12841 النوع B).',
        ),
        L(
          'Not a fall arrester: a fall onto its teeth can tear the rope’s sheath.',
          'Ce n’est pas un antichute : une chute sur ses dents peut déchirer la gaine.',
          'ليس مانع سقوط: السقوط على أسنانه قد يمزّق غلاف الحبل.',
        ),
      ),
      C(
        'fall-arrester',
        L('Mobile fall arrester', 'Antichute mobile', 'مانع سقوط متحرّك'),
        L(
          'Slides along the line and locks when jerked; an arrow shows which way is up.',
          'Coulisse sur la ligne et bloque à la secousse ; une flèche indique le haut.',
          'ينزلق على الخط ويقفل عند الشدّ المفاجئ؛ وسهم يبيّن جهة الأعلى.',
        ),
        L(
          'Backing up a person on a vertical line (EN 353-2, EN 12841 type A).',
          'Sécuriser une personne sur une ligne verticale (EN 353-2, EN 12841 type A).',
          'تأمين شخص على خط عمودي (EN 353-2، EN 12841 النوع A).',
        ),
        L(
          'Works only the right way up, on the rope type marked on it.',
          'Fonctionne seulement dans le bon sens, sur le type de corde gravé dessus.',
          'لا يعمل إلا في الاتجاه الصحيح، وعلى نوع الحبل المحفور عليه.',
        ),
      ),
      C(
        'prusik',
        L(
          'Prusik or autoblock',
          'Prusik ou autobloquant',
          'البروسيك أو الأوتوبلوك',
        ),
        L(
          'A loop of thinner cord wrapped round the rope.',
          'Un anneau de cordelette plus fine enroulé autour de la corde.',
          'حلقة من حبل أرفع ملفوفة حول الحبل.',
        ),
        L(
          'A backup on a descent, or improvised hauling when nothing else is there.',
          'Sécurité en descente, ou mouflage improvisé quand rien d’autre n’est là.',
          'تأمين عند النزول، أو رفع مرتجل حين لا يوجد غيره.',
        ),
        L(
          'Can slip or melt under a hard load; never on a steel cable.',
          'Peut glisser ou fondre sous une forte charge ; jamais sur un câble acier.',
          'قد ينزلق أو يذوب تحت حمل قوي؛ ولا يوضع أبدًا على كابل فولاذي.',
        ),
      ),
    ],
    check: [
      L(
        'It is on the rope the right way: the arrow or the drawing points up.',
        'Il est sur la corde dans le bon sens : la flèche ou le dessin pointe vers le haut.',
        'هو على الحبل في الاتجاه الصحيح: السهم أو الرسم يشير إلى الأعلى.',
      ),
      MAKER,
    ],
    never: [
      L(
        'Never on the course’s steel cables: these grip rope only.',
        'Jamais sur les câbles acier du parcours : ils ne tiennent que sur une corde.',
        'لا تُستعمل أبدًا على كوابل المسار الفولاذية: هي تمسك الحبل فقط.',
      ),
    ],
    limits: [
      L(
        'Each rope grab is made for a range of rope diameters: outside it, it may not hold.',
        'Chaque bloqueur est fait pour une plage de diamètres : en dehors, il peut ne pas tenir.',
        'كل ماسك حبل مصنوع لمدى من الأقطار: خارجه قد لا يثبت.',
      ),
    ],
  },
  {
    id: 'mix-helmets',
    group: 'mixups',
    name: L(
      'Climbing, site and bike helmets',
      'Casques d’escalade, de chantier et de vélo',
      'خوذ التسلق والورشة والدراجة',
    ),
    use: L(
      'Each helmet is tested for one kind of blow; the wrong one can come off or crack.',
      'Chaque casque est testé pour un type de choc ; le mauvais peut tomber ou se fendre.',
      'كل خوذة مُختبرة لنوع واحد من الصدمات؛ والخوذة الخطأ قد تسقط أو تتشقّق.',
    ),
    when: [
      L(
        'Kitting out participants, staff on the course and the build crew.',
        'Équiper participants, personnel du parcours et équipe de chantier.',
        'تجهيز المشاركين وعاملي المسار وفريق البناء.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'helmet-climb',
        L('Climbing helmet', 'Casque d’escalade', 'خوذة التسلق'),
        L(
          'A chin strap that stays done up, vents; label EN 12492.',
          'Une jugulaire qui reste fermée, des aérations ; étiquette EN 12492.',
          'حزام ذقن يبقى مغلقًا، وفتحات تهوية؛ وملصق EN 12492.',
        ),
        L(
          'Participants and staff on the course, at the wall and at height.',
          'Participants et personnel sur le parcours, au mur et en hauteur.',
          'المشاركون والعاملون في المسار وعلى الجدار وعلى ارتفاع.',
        ),
        L(
          'Made against falling objects and some side blows, not every impact.',
          'Fait contre les chutes d’objets et certains chocs latéraux, pas contre tous les impacts.',
          'مصنوعة ضد الأجسام الساقطة وبعض الصدمات الجانبية، لا ضد كل الصدمات.',
        ),
      ),
      C(
        'helmet-site',
        L('Site hard hat', 'Casque de chantier', 'خوذة الورشة'),
        L(
          'A shell with a peak; label EN 397; its chin strap lets go easily.',
          'Une coque à visière ; étiquette EN 397 ; sa jugulaire se détache facilement.',
          'قشرة بحافة أمامية؛ ملصق EN 397؛ وحزام ذقنها ينفكّ بسهولة.',
        ),
        L(
          'Ground work under a crane or a building.',
          'Travail au sol sous une grue ou un bâtiment.',
          'العمل على الأرض تحت رافعة أو مبنى.',
        ),
        L(
          'It comes off in a fall: not for work at height unless the maker says so.',
          'Il tombe lors d’une chute : pas pour le travail en hauteur sauf si le fabricant le prévoit.',
          'تسقط عند السقوط: ليست للعمل على ارتفاع إلا إذا نصّ الصانع على ذلك.',
        ),
      ),
      C(
        'helmet-bike',
        L('Bike helmet', 'Casque de vélo', 'خوذة الدراجة'),
        L(
          'Long, with many vents; label EN 1078.',
          'Allongé, très aéré ; étiquette EN 1078.',
          'طويلة، وكثيرة الفتحات؛ وملصق EN 1078.',
        ),
        L('Cycling only.', 'Le vélo uniquement.', 'ركوب الدراجة فقط.'),
        L(
          'Not tested for things falling from above: never on the course.',
          'Pas testé contre les chutes d’objets : jamais sur le parcours.',
          'غير مختبرة ضد الأجسام الساقطة من الأعلى: لا تُستعمل في المسار أبدًا.',
        ),
      ),
    ],
    check: [
      L(
        'The strap is done up: two fingers fit under the chin, no more.',
        'La jugulaire est fermée : deux doigts passent sous le menton, pas plus.',
        'الحزام مغلق: يمرّ إصبعان تحت الذقن، لا أكثر.',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never keep a helmet that took a hard blow or is cracked: retire it.',
        'Ne gardez jamais un casque qui a pris un gros choc ou qui est fendu : réformez-le.',
        'لا تُبقِ أبدًا خوذة تلقّت صدمة قوية أو تشقّقت: أخرجها من الخدمة.',
      ),
    ],
    limits: [
      L(
        'A helmet lowers the risk of a head injury; it does not make a fall safe.',
        'Un casque réduit le risque de blessure à la tête ; il ne rend pas une chute sans danger.',
        'الخوذة تقلّل خطر إصابة الرأس؛ لكنها لا تجعل السقوط آمنًا.',
      ),
    ],
  },
  {
    id: 'mix-slings',
    group: 'mixups',
    name: L(
      'Nylon sling, Dyneema sling, tied cord loop',
      'Anneau nylon, anneau Dyneema, anneau de cordelette noué',
      'حلقة النايلون، وحلقة الداينيما، وحلقة الحبل الرفيع المعقودة',
    ),
    use: L(
      'Sewn loops look alike; the fibre changes how they behave.',
      'Les anneaux cousus se ressemblent ; la fibre change leur comportement.',
      'الحلقات المخيطة متشابهة؛ والألياف تغيّر سلوكها.',
    ),
    when: [
      L(
        'Making an anchor round a post, a palm or a beam.',
        'Faire un ancrage autour d’un poteau, d’un palmier ou d’une poutre.',
        'عمل نقطة تثبيت حول عمود أو نخلة أو عارضة.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'sling-nylon',
        L('Nylon sling', 'Anneau nylon (polyamide)', 'حلقة النايلون'),
        L(
          'Wider, often brightly coloured, a little stretch (EN 566).',
          'Plus large, souvent de couleur vive, un peu élastique (EN 566).',
          'أعرض، وغالبًا بلون زاهٍ، وفيها تمدّد بسيط (EN 566).',
        ),
        L(
          'Anchors round a post or a palm, with padding between.',
          'Ancrages autour d’un poteau ou d’un palmier, avec une protection entre les deux.',
          'التثبيت حول عمود أو نخلة، مع حماية بينهما.',
        ),
        L(
          'Sun and age weaken it: follow the maker’s lifetime.',
          'Le soleil et l’âge l’affaiblissent : respectez la durée de vie du fabricant.',
          'الشمس والعمر يضعفانها: التزم بمدة صلاحية الصانع.',
        ),
      ),
      C(
        'sling-dyneema',
        L('Dyneema sling', 'Anneau Dyneema', 'حلقة الداينيما'),
        L(
          'Thin and slippery, mostly white.',
          'Fin et glissant, surtout blanc.',
          'رفيعة وملساء، وغالبًا بيضاء.',
        ),
        L(
          'Light, strong anchors for climbing.',
          'Ancrages légers et résistants en escalade.',
          'نقاط تثبيت خفيفة ومتينة في التسلق.',
        ),
        L(
          'No stretch, and it melts at a low heat: no knots in it, no fall straight onto it, no rope running over it.',
          'Aucune élasticité, et il fond à basse température : pas de nœud dedans, pas de chute directe dessus, pas de corde qui frotte dessus.',
          'لا تتمدّد، وتذوب بحرارة منخفضة: لا عقد فيها، ولا سقوط مباشر عليها، ولا حبل يحتكّ بها.',
        ),
      ),
      C(
        'sling-cord',
        L(
          'Tied cord loop',
          'Anneau de cordelette noué',
          'حلقة حبل رفيع معقودة',
        ),
        L(
          'Cord closed with a double fisherman’s knot.',
          'Une cordelette fermée par un double nœud de pêcheur.',
          'حبل رفيع مغلق بعقدة الصياد المزدوجة.',
        ),
        L(
          'Prusik loops; a sling made on the spot.',
          'Anneaux de prusik ; un anneau fait sur place.',
          'حلقات البروسيك؛ وحلقة تُصنع في المكان.',
        ),
        L(
          'Only as good as its knot: check it every time.',
          'Ne vaut que par son nœud : vérifiez-le à chaque fois.',
          'قيمتها بقدر عقدتها: تحقّق منها في كل مرة.',
        ),
      ),
    ],
    check: [
      L(
        'Its sewn bar tacks are whole: no cut or fluffy threads.',
        'Ses coutures sont intactes : aucun fil coupé ou pelucheux.',
        'خياطاتها سليمة: لا خيوط مقطوعة أو منتفشة.',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never round a sharp edge or a steel cable without protection.',
        'Jamais autour d’une arête vive ou d’un câble acier sans protection.',
        'لا تُستعمل أبدًا حول حافة حادّة أو كابل فولاذي دون حماية.',
      ),
    ],
    limits: [
      L(
        'A sling is weaker knotted or choked round something: use it straight where you can.',
        'Un anneau est plus faible noué ou en tête d’alouette : utilisez-le droit dès que possible.',
        'الحلقة أضعف إذا عُقدت أو لُفّت خانقةً حول شيء: استعملها مستقيمة متى أمكن.',
      ),
    ],
  },
  {
    id: 'mix-strength',
    group: 'mixups',
    name: L(
      'Breaking strength, working load and kN',
      'Résistance à la rupture, charge d’utilisation et kN',
      'متانة الكسر، وحمل العمل، والكيلو نيوتن',
    ),
    use: L(
      'The kN marked on gear is what breaks it in a test, not what you may hang on it.',
      'Les kN gravés sur le matériel sont ce qui le casse en essai, pas ce qu’on peut y suspendre.',
      'قيم الكيلو نيوتن المحفورة على المعدّات هي ما يكسرها في الاختبار، لا ما يجوز تعليقه عليها.',
    ),
    when: [
      L(
        'Reading the marks on gear, and choosing gear for a rescue system.',
        'Lire le marquage du matériel, et choisir le matériel d’un système de secours.',
        'قراءة العلامات على المعدّات، واختيار معدّات نظام الإنقاذ.',
      ),
    ],
    steps: [],
    compare: [
      C(
        'strength-marks',
        L(
          'The marks on a carabiner',
          'Le marquage d’un mousqueton',
          'العلامات على الكارابين',
        ),
        L(
          'Three numbers in kN: along the back, across, and with the gate open.',
          'Trois nombres en kN : grand axe, petit axe, et doigt ouvert.',
          'ثلاثة أرقام بالكيلو نيوتن: على طول الظهر، وعرضيًا، والبوابة مفتوحة.',
        ),
        L(
          'Comparing gear and picking the right connector.',
          'Comparer le matériel et choisir le bon connecteur.',
          'مقارنة المعدّات واختيار الموصل المناسب.',
        ),
        L(
          'Lab values on new gear: wear, edges and the way it is loaded lower them.',
          'Valeurs de laboratoire sur du neuf : l’usure, les arêtes et la façon de charger les réduisent.',
          'قيم مختبرية لمعدّات جديدة: يخفّضها التآكل والحواف وطريقة التحميل.',
        ),
      ),
      C(
        'strength-work',
        L('Working load', 'Charge d’utilisation', 'حمل العمل'),
        L(
          'The load the maker allows in use, for example one or two people in a rescue.',
          'La charge que le fabricant autorise en usage, par exemple une ou deux personnes en secours.',
          'الحمل الذي يسمح به الصانع في الاستعمال، مثل شخص أو شخصين في الإنقاذ.',
        ),
        L(
          'Deciding what a system may hold, with a wide margin.',
          'Décider ce qu’un système peut retenir, avec une large marge.',
          'تحديد ما يمكن أن يحمله النظام، بهامش واسع.',
        ),
        L(
          'Only the maker sets it: never work it out yourself from the kN.',
          'Seul le fabricant la fixe : ne la calculez jamais vous-même à partir des kN.',
          'الصانع وحده يحدّده: لا تحسبه أبدًا بنفسك من قيم الكيلو نيوتن.',
        ),
      ),
      C(
        'strength-scale',
        L(
          '1 kN, about 100 kg',
          '1 kN, environ 100 kg',
          '1 كيلو نيوتن، نحو 100 كغ',
        ),
        L(
          'One kilonewton is about the weight of 100 kg.',
          'Un kilonewton, c’est à peu près le poids de 100 kg.',
          'الكيلو نيوتن الواحد يعادل تقريبًا وزن 100 كغ.',
        ),
        L(
          'Getting a feel for the numbers.',
          'Se faire une idée des chiffres.',
          'لفهم الأرقام تقريبيًا.',
        ),
        L(
          'A fall pulls far harder than a person’s weight: even a short one can reach several kN.',
          'Une chute tire bien plus fort que le poids de la personne : même courte, elle peut atteindre plusieurs kN.',
          'السقوط يشدّ أقوى بكثير من وزن الشخص: حتى القصير قد يبلغ عدة كيلو نيوتن.',
        ),
      ),
    ],
    check: [
      L(
        'The marks are still readable; if not, the gear is retired.',
        'Le marquage est encore lisible ; sinon, le matériel est réformé.',
        'العلامات ما زالت مقروءة؛ وإلا تُخرج المعدّات من الخدمة.',
      ),
    ],
    never: [
      L(
        'Never load a system close to its kN: the margin is there for falls, wear and mistakes.',
        'Ne chargez jamais un système près de ses kN : la marge est là pour les chutes, l’usure et les erreurs.',
        'لا تحمّل أبدًا نظامًا قريبًا من قيمه بالكيلو نيوتن: الهامش موجود للسقوط والتآكل والأخطاء.',
      ),
    ],
    limits: [
      L(
        'The app gives no strength for a system: that comes from the makers and the training.',
        'L’application ne donne aucune résistance de système : elle vient des fabricants et de la formation.',
        'التطبيق لا يعطي متانة أي نظام: مصدرها الصانعون والتدريب.',
      ),
    ],
  },
];
