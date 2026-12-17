import type { Localized } from '../models';

/**
 * Knots for rescue on the course and for the build (ADR-0037). Plain,
 * general practice, the way climbing and rope-access schools teach it: the
 * park's rescue plan, the training staff were given and the makers'
 * instructions always win. Like the safety guides, each knot stays a draft
 * in each language until the owner has read and approved it there; the
 * screen says so. No strength figures are given: they depend on the rope,
 * the cord and how the knot is dressed.
 */

const L = (en: string, fr: string, ar: string): Localized => ({ en, fr, ar });

/** Rescue and life support, anchors, and site work (never for people). */
export type KnotGroup = 'rescue' | 'anchor' | 'work';

export const KNOT_GROUPS: readonly KnotGroup[] = ['rescue', 'anchor', 'work'];

export interface Knot {
  readonly id: string;
  readonly group: KnotGroup;
  readonly name: Localized;
  /** What it does, in one line. */
  readonly use: Localized;
  /** When to reach for it in the park. */
  readonly when: readonly Localized[];
  readonly steps: readonly Localized[];
  /** What to look at before trusting it. */
  readonly check: readonly Localized[];
  readonly never: readonly Localized[];
}

const PARTNER = L(
  'A partner checks it before anyone is loaded on it.',
  'Un équipier le vérifie avant que quiconque soit dessus.',
  'يتحقّق منها زميل قبل أن يُعلَّق عليها أي شخص.',
);
const NOT_CABLE = L(
  'Never tie it on the course’s steel cables: friction hitches only grip rope.',
  'Jamais sur les câbles acier du parcours : un autobloquant ne tient que sur une corde.',
  'لا تربطها أبدًا على كوابل المسار الفولاذية: عقد الاحتكاك لا تمسك إلا بالحبل.',
);
const NOT_PEOPLE = L(
  'Never for holding a person: it is for material and ropes only.',
  'Jamais pour retenir une personne : c’est pour le matériel et les cordes.',
  'لا تُستعمل أبدًا لحمل شخص: هي للمعدّات والحبال فقط.',
);
const TAIL = L(
  'The tail is at least as long as your fist is wide.',
  'Le brin libre fait au moins la largeur du poing.',
  'الطرف الحرّ بطول عرض قبضة اليد على الأقل.',
);
const DRESSED = L(
  'It is dressed: strands side by side, none crossing where they shouldn’t.',
  'Il est peigné : brins côte à côte, aucun ne croise où il ne faut pas.',
  'العقدة مرتّبة: الخيوط متجاورة ولا يتقاطع أي منها في غير مكانه.',
);

/**
 * Before any rescue: the few rules that come first, whatever the knot.
 * They don't replace the training; they remind.
 */
export const RESCUE_RULES: readonly Localized[] = [
  L(
    'Follow the park’s rescue plan and your training. This page reminds you; it does not train you.',
    'Suivez le plan de secours du parc et votre formation. Cette page rappelle, elle ne forme pas.',
    'اتّبع خطة الإنقاذ في المنتزه وما تدرّبت عليه. هذه الصفحة تذكّرك، ولا تُغني عن التدريب.',
  ),
  L(
    'Someone hanging in a harness must come down quickly: it becomes dangerous within minutes. Talk to them, call for help, act.',
    'Une personne suspendue dans un harnais doit descendre vite : cela devient dangereux en quelques minutes. Parlez-lui, appelez, agissez.',
    'الشخص المعلَّق في حزامه يجب أن يُنزَل بسرعة: يصبح ذلك خطرًا خلال دقائق. تحدّث إليه، اطلب المساعدة، وتحرّك.',
  ),
  L(
    'Attach the participant to your rescue system before you touch their lanyards. Never leave them unclipped, even for a moment.',
    'Reliez le participant à votre système de secours avant de toucher à ses longes. Ne le laissez jamais décroché, même un instant.',
    'اربط المشارك بنظام الإنقاذ قبل أن تلمس حبال ربطه. لا تتركه غير مربوط أبدًا ولو للحظة.',
  ),
  L(
    'Check every knot and every carabiner twice, out loud with a partner: knot dressed, carabiner locked, stopper on the end.',
    'Vérifiez chaque nœud et chaque mousqueton deux fois, à voix haute avec un équipier : nœud peigné, mousqueton verrouillé, nœud d’arrêt en bout.',
    'تحقّق من كل عقدة وكل كارابين مرتين، بصوت عالٍ مع زميل: العقدة مرتّبة، الكارابين مقفل، عقدة التوقف في الطرف.',
  ),
  L(
    'Prusik and klemheist hitches are for ropes, never for the course’s steel cables.',
    'Prusik et klemheist sont pour les cordes, jamais pour les câbles acier du parcours.',
    'عقدتا بروسيك وكليمهايست للحبال فقط، لا لكوابل المسار الفولاذية.',
  ),
  L(
    'Practise every knot on the ground each month, until you can tie it without looking.',
    'Entraînez-vous à chaque nœud au sol chaque mois, jusqu’à le faire sans regarder.',
    'تدرّب على كل عقدة على الأرض كل شهر حتى تستطيع ربطها دون أن تنظر.',
  ),
];

export const KNOTS: readonly Knot[] = [
  // ------------------------------------------------------ rescue --
  {
    id: 'knot-eight-follow',
    group: 'rescue',
    name: L(
      'Figure eight follow-through',
      'Nœud de huit tressé',
      'عقدة الثمانية المُعادة (بالتتبّع)',
    ),
    use: L(
      'Ties a rope straight into a harness, or around an anchor you can’t clip.',
      'Encorde directement un harnais, ou s’attache autour d’un point qu’on ne peut pas mousquetonner.',
      'تربط الحبل مباشرة بالحزام، أو حول نقطة تثبيت لا يمكن وضع كارابين عليها.',
    ),
    when: [
      L(
        'Tying a rescuer into the rescue rope, at the harness’s tie-in points.',
        'Encorder un sauveteur sur la corde de secours, aux points d’encordement du harnais.',
        'ربط المنقذ بحبل الإنقاذ عند نقاط الربط في الحزام.',
      ),
      L(
        'Tying the rope around a palm, a tree or a beam when there is no carabiner, with padding against rough edges.',
        'Attacher la corde autour d’un palmier, d’un arbre ou d’une poutre sans mousqueton, avec une protection contre les arêtes.',
        'ربط الحبل حول نخلة أو شجرة أو عارضة عند عدم توفّر كارابين، مع حماية من الحواف الخشنة.',
      ),
    ],
    steps: [
      L(
        'About an arm’s length from the end, tie a loose figure eight.',
        'À une longueur de bras du bout, faites un huit lâche.',
        'على بُعد طول ذراع من الطرف، اربط عقدة ثمانية غير مشدودة.',
      ),
      L(
        'Pass the end through both tie-in points of the harness (the same path as its belay loop), or around the anchor.',
        'Passez le bout dans les deux points d’encordement du harnais (le même trajet que le pontet), ou autour du point d’ancrage.',
        'مرّر الطرف عبر نقطتي الربط في الحزام (نفس مسار حلقة التأمين)، أو حول نقطة التثبيت.',
      ),
      L(
        'Follow the first eight back with the end, staying beside the first strand all the way, never crossing it.',
        'Suivez le premier huit avec le bout, en restant contre le premier brin sur tout le trajet, sans jamais le croiser.',
        'تتبّع عقدة الثمانية الأولى بالطرف، ملاصقًا للخيط الأول طوال المسار دون أن تقطعه.',
      ),
      L(
        'Dress it so every pair lies side by side, then pull all four strands tight.',
        'Peignez-le pour que chaque paire soit côte à côte, puis serrez les quatre brins.',
        'رتّبها بحيث يتجاور كل زوج من الخيوط، ثم شُدّ الخيوط الأربعة.',
      ),
      L(
        'Leave a tail of at least a fist’s width; tie a stopper with it if your training asks for one.',
        'Laissez un brin libre d’au moins un poing ; faites un nœud d’arrêt si votre formation le demande.',
        'اترك طرفًا حرًّا بعرض قبضة على الأقل، واربط به عقدة توقف إن طلب تدريبك ذلك.',
      ),
    ],
    check: [
      L(
        'You can count pairs of parallel strands all through the knot.',
        'On compte des paires de brins parallèles dans tout le nœud.',
        'ترى أزواجًا من الخيوط المتوازية في العقدة كلها.',
      ),
      L(
        'The loop is small and close to the harness, about the size of a fist.',
        'La boucle est petite et près du harnais, à peu près la taille d’un poing.',
        'الحلقة صغيرة وقريبة من الحزام، بحجم القبضة تقريبًا.',
      ),
      TAIL,
      PARTNER,
    ],
    never: [
      L(
        'Never through a gear loop: only the tie-in points the harness maker shows.',
        'Jamais dans un porte-matériel : seulement les points d’encordement indiqués par le fabricant.',
        'لا تمرّرها أبدًا في حلقة المعدّات: فقط نقاط الربط التي يحدّدها صانع الحزام.',
      ),
      L(
        'Never leave it loose or crossed: untie it and start again.',
        'Jamais lâche ou croisé : défaites-le et recommencez.',
        'لا تتركها مرتخية أو متقاطعة: فكّها وابدأ من جديد.',
      ),
    ],
  },
  {
    id: 'knot-eight-loop',
    group: 'rescue',
    name: L(
      'Figure eight loop',
      'Nœud de huit en double (boucle)',
      'عروة الثمانية (الثمانية المزدوجة)',
    ),
    use: L(
      'A strong fixed loop at the end or in the middle of a rope, to clip a carabiner into.',
      'Une boucle fixe et solide en bout ou au milieu d’une corde, pour y mousquetonner.',
      'عروة ثابتة ومتينة في طرف الحبل أو وسطه لتعليق كارابين بها.',
    ),
    when: [
      L(
        'Clipping the rescue rope to an anchor, or to a rescue harness, with a locking carabiner.',
        'Mousquetonner la corde de secours à un ancrage ou à un harnais de secours, avec un mousqueton à verrouillage.',
        'تعليق حبل الإنقاذ بنقطة تثبيت أو بحزام إنقاذ بكارابين مقفل.',
      ),
      L(
        'Sending the rescue bag up to a rescuer on the rope.',
        'Faire monter le sac de secours au sauveteur sur la corde.',
        'إرسال حقيبة الإنقاذ إلى المنقذ على الحبل.',
      ),
    ],
    steps: [
      L(
        'Fold the rope into a bight a hand longer than the loop you need.',
        'Pliez la corde en une ganse d’une main plus longue que la boucle voulue.',
        'اطوِ الحبل على شكل انحناءة أطول بكفّ من العروة المطلوبة.',
      ),
      L(
        'With the doubled rope, tie a figure eight: once around the standing part, then push the bight through the first loop.',
        'Avec la corde doublée, faites un huit : un tour autour du brin principal, puis passez la ganse dans la première boucle.',
        'بالحبل المزدوج اربط عقدة ثمانية: لفّة حول الجزء الثابت ثم ادفع الانحناءة عبر الحلقة الأولى.',
      ),
      L(
        'Dress it, strands side by side, and pull each of the four strands tight.',
        'Peignez-le, brins côte à côte, et serrez chacun des quatre brins.',
        'رتّبها بخيوط متجاورة، وشُدّ كل خيط من الخيوط الأربعة.',
      ),
      L(
        'Clip the loop with a locking carabiner and lock it.',
        'Mousquetonnez la boucle avec un mousqueton à verrouillage et verrouillez.',
        'علّق العروة بكارابين قابل للقفل وأقفله.',
      ),
    ],
    check: [
      DRESSED,
      L(
        'The carabiner is locked and loaded along its spine, not across the gate.',
        'Le mousqueton est verrouillé et travaille dans son grand axe, pas sur le doigt.',
        'الكارابين مقفل والحِمل على محوره الطويل لا على البوّابة.',
      ),
      TAIL,
    ],
    never: [
      L(
        'Never clip the tail instead of the loop.',
        'Ne mousquetonnez jamais le brin libre à la place de la boucle.',
        'لا تعلّق الطرف الحرّ بدل العروة أبدًا.',
      ),
    ],
  },
  {
    id: 'knot-butterfly',
    group: 'rescue',
    name: L('Alpine butterfly', 'Nœud papillon', 'عقدة الفراشة'),
    use: L(
      'A fixed loop in the middle of a rope that takes a pull from any side.',
      'Une boucle fixe au milieu d’une corde, qui tient quel que soit le sens de traction.',
      'عروة ثابتة في وسط الحبل تتحمّل السحب من أي اتجاه.',
    ),
    when: [
      L(
        'Clipping a bag or a second person in the middle of a rope.',
        'Accrocher un sac ou une deuxième personne au milieu d’une corde.',
        'تعليق حقيبة أو شخص ثانٍ في وسط الحبل.',
      ),
      L(
        'Taking a damaged length of rope out of use until it is replaced: the damage goes inside the loop.',
        'Isoler une partie abîmée de la corde en attendant de la remplacer : la partie abîmée va dans la boucle.',
        'عزل جزء تالف من الحبل حتى يُستبدل: يوضع الجزء التالف داخل العروة.',
      ),
      L(
        'The fixed loop of a trucker’s hitch during the build.',
        'La boucle fixe d’un nœud de camionneur pendant le chantier.',
        'العروة الثابتة لعقدة سائق الشاحنة أثناء البناء.',
      ),
    ],
    steps: [
      L(
        'Wrap the rope three times around your open hand.',
        'Enroulez la corde trois fois autour de la main ouverte.',
        'لُفّ الحبل ثلاث مرات حول كفّك المفتوحة.',
      ),
      L(
        'Take the turn nearest your fingertips and lay it back over the other two, towards your wrist.',
        'Prenez le tour le plus près du bout des doigts et ramenez-le par-dessus les deux autres, vers le poignet.',
        'خذ اللفّة الأقرب إلى أطراف أصابعك وأرجعها فوق اللفّتين الأخريين نحو المعصم.',
      ),
      L(
        'Pass it back under the other two turns, towards your fingertips, and pull it out as the loop.',
        'Repassez-le sous les deux autres tours, vers le bout des doigts, et tirez-le : c’est la boucle.',
        'أعِدها من تحت اللفّتين الأخريين نحو أطراف الأصابع واسحبها: هذه هي العروة.',
      ),
      L(
        'Slide it off your hand, hold the loop and pull both ends apart to set it.',
        'Sortez-le de la main, tenez la boucle et tirez les deux bouts pour le serrer.',
        'أخرجها من يدك، أمسك العروة واسحب الطرفين في اتجاهين متعاكسين لتثبيتها.',
      ),
    ],
    check: [
      L(
        'The two ends leave the knot on opposite sides, and pulling them apart doesn’t change the loop.',
        'Les deux bouts sortent du nœud de part et d’autre, et les tirer ne change pas la boucle.',
        'يخرج الطرفان من جانبين متقابلين، وسحبهما لا يغيّر العروة.',
      ),
      DRESSED,
    ],
    never: [
      L(
        'Never use a loop that slips when the ends are pulled: it is tied wrong; start again.',
        'N’utilisez jamais une boucle qui coulisse quand on tire les bouts : il est mal fait, recommencez.',
        'لا تستعمل عروة تنزلق عند سحب الطرفين: الربط خاطئ، أعِده.',
      ),
    ],
  },
  {
    id: 'knot-double-fisherman',
    group: 'rescue',
    name: L(
      'Double fisherman’s',
      'Nœud de pêcheur double',
      'عقدة الصيّاد المزدوجة',
    ),
    use: L(
      'Joins two ropes of similar size, or closes a cord into a loop for a prusik.',
      'Relie deux cordes de diamètre proche, ou ferme une cordelette en anneau pour un prusik.',
      'تصل حبلين متقاربين في السُّمك، أو تُغلق حبلًا رفيعًا في حلقة لعقدة بروسيك.',
    ),
    when: [
      L(
        'Making a prusik loop from cord, when no factory-sewn loop is at hand.',
        'Fabriquer un anneau de prusik en cordelette, faute d’anneau cousu en usine.',
        'صنع حلقة بروسيك من حبل رفيع عند عدم توفّر حلقة مخيطة من المصنع.',
      ),
      L(
        'Joining two ropes to make a longer one, when there is no other way.',
        'Abouter deux cordes pour en faire une plus longue, s’il n’y a pas d’autre solution.',
        'وصل حبلين للحصول على حبل أطول، إن لم يكن هناك حلّ آخر.',
      ),
    ],
    steps: [
      L(
        'Lay the two ends side by side, pointing opposite ways.',
        'Posez les deux bouts côte à côte, en sens opposés.',
        'ضع الطرفين متجاورين باتجاهين متعاكسين.',
      ),
      L(
        'With the first end, make two turns around the other rope, crossing over the first turn, then pass the end back through both turns.',
        'Avec le premier bout, faites deux tours autour de l’autre corde en croisant le premier tour, puis repassez le bout dans les deux tours.',
        'بالطرف الأول لُفّ لفّتين حول الحبل الآخر متقاطعًا فوق اللفّة الأولى، ثم مرّر الطرف داخل اللفّتين.',
      ),
      L(
        'Do the same with the second end around the first rope, going the other way.',
        'Faites de même avec le second bout autour de la première corde, dans l’autre sens.',
        'كرّر الشيء نفسه بالطرف الثاني حول الحبل الأول في الاتجاه المعاكس.',
      ),
      L(
        'Pull the two ropes apart so the two knots slide together and lock.',
        'Tirez les deux cordes pour que les deux nœuds viennent l’un contre l’autre.',
        'اسحب الحبلين بعكس بعضهما حتى تنزلق العقدتان وتلتصقا.',
      ),
    ],
    check: [
      L(
        'On one side you see two Xs; on the other, four parallel strands.',
        'D’un côté on voit deux X ; de l’autre, quatre brins parallèles.',
        'ترى من جهة علامتي X، ومن الجهة الأخرى أربعة خيوط متوازية.',
      ),
      L(
        'Both tails are at least as long as your thumb.',
        'Les deux brins libres font au moins la longueur du pouce.',
        'كل طرف حرّ بطول الإبهام على الأقل.',
      ),
    ],
    never: [
      L(
        'Never join two ropes of very different sizes with it.',
        'Jamais pour relier deux cordes de diamètres très différents.',
        'لا تصل بها حبلين مختلفين كثيرًا في السُّمك.',
      ),
    ],
  },
  {
    id: 'knot-prusik',
    group: 'rescue',
    name: L('Prusik', 'Nœud Prusik', 'عقدة بروسيك'),
    use: L(
      'A cord loop that grips the rope when pulled and slides when pushed: a backup, a grab or a handhold.',
      'Un anneau de cordelette qui bloque sur la corde quand on tire et glisse quand on pousse : sécurité, prise ou poignée.',
      'حلقة من حبل رفيع تمسك بالحبل عند السحب وتنزلق عند الدفع: احتياط أو ممسك أو مقبض.',
    ),
    when: [
      L(
        'A backup on a lowering rope, set up by trained staff.',
        'Une sécurité sur une corde de descente, installée par du personnel formé.',
        'احتياط على حبل الإنزال يضعه موظف مدرَّب.',
      ),
      L(
        'Holding the rope in a small haul system to lift a participant a little, so their lanyard can be unclipped.',
        'Tenir la corde dans un petit mouflage pour soulager un participant et décrocher sa longe.',
        'الإمساك بالحبل في نظام سحب صغير لرفع المشارك قليلًا كي تُفكّ حبال ربطه.',
      ),
      L(
        'Climbing a short way up a rope to reach someone.',
        'Remonter un peu sur une corde pour atteindre quelqu’un.',
        'الصعود مسافة قصيرة على الحبل للوصول إلى شخص.',
      ),
    ],
    steps: [
      L(
        'Take a prusik loop thinner than the rope (the maker gives the sizes that work together).',
        'Prenez un anneau de prusik plus fin que la corde (le fabricant donne les diamètres compatibles).',
        'خذ حلقة بروسيك أرفع من الحبل (الصانع يحدّد المقاسات المتوافقة).',
      ),
      L(
        'Lay the loop behind the rope, then wrap it around the rope and through itself.',
        'Placez l’anneau derrière la corde, puis enroulez-le autour de la corde et passez-le dans lui-même.',
        'ضع الحلقة خلف الحبل، ثم لُفّها حول الحبل ومرّرها داخل نفسها.',
      ),
      L(
        'Wrap again, inside the first wraps, until there are three neat wraps.',
        'Refaites un tour, à l’intérieur des premiers, jusqu’à avoir trois tours bien rangés.',
        'كرّر اللفّ داخل اللفّات الأولى حتى تحصل على ثلاث لفّات مرتّبة.',
      ),
      L(
        'Dress the wraps flat and side by side, then pull the loop hard: it must grip.',
        'Rangez les tours à plat, côte à côte, puis tirez fort sur l’anneau : il doit bloquer.',
        'رتّب اللفّات مسطّحة ومتجاورة، ثم اسحب الحلقة بقوة: يجب أن تمسك.',
      ),
    ],
    check: [
      L(
        'It grips when you pull the loop, and slides when you push the knot itself.',
        'Il bloque quand on tire l’anneau, et glisse quand on pousse le nœud lui-même.',
        'تمسك عند سحب الحلقة، وتنزلق عند دفع العقدة نفسها.',
      ),
      L(
        'Test it with a firm pull before anyone trusts it.',
        'Testez-le d’une traction ferme avant que quiconque s’y fie.',
        'اختبرها بسحبة قوية قبل أن يعتمد عليها أحد.',
      ),
    ],
    never: [
      NOT_CABLE,
      L(
        'Never hold the knot while it is loaded: your hand stops it gripping.',
        'Ne tenez jamais le nœud quand il est chargé : la main l’empêche de bloquer.',
        'لا تمسك العقدة وهي تحت الحِمل: يدك تمنعها من الإمساك.',
      ),
    ],
  },
  {
    id: 'knot-klemheist',
    group: 'rescue',
    name: L('Klemheist', 'Nœud Klemheist (Machard tressé)', 'عقدة كليمهايست'),
    use: L(
      'A friction hitch that can be tied with a sewn sling as well as cord; it grips in one direction.',
      'Un autobloquant qui se fait avec une sangle cousue comme avec une cordelette ; il bloque dans un seul sens.',
      'عقدة احتكاك تُربط بحزام مخيط أو بحبل رفيع، وتمسك في اتجاه واحد.',
    ),
    when: [
      L(
        'Where a prusik is needed but only a sling is at hand.',
        'Quand il faudrait un prusik mais qu’on n’a qu’une sangle.',
        'عند الحاجة إلى بروسيك مع توفّر حزام مخيط فقط.',
      ),
    ],
    steps: [
      L(
        'Hold the loop against the rope above where it must grip.',
        'Tenez l’anneau contre la corde au-dessus de l’endroit où il doit bloquer.',
        'ضع الحلقة على الحبل فوق المكان الذي يجب أن تمسك فيه.',
      ),
      L(
        'Wrap it upwards around the rope three or four times, each wrap neat beside the last.',
        'Enroulez-le vers le haut trois ou quatre fois, chaque tour contre le précédent.',
        'لُفّها نحو الأعلى حول الحبل ثلاث أو أربع مرات، كل لفّة بجانب السابقة.',
      ),
      L(
        'Pass the bottom end of the loop through the top end, and pull it down.',
        'Passez le bas de l’anneau dans le haut, et tirez vers le bas.',
        'مرّر الطرف السفلي للحلقة عبر الطرف العلوي، واسحبه نحو الأسفل.',
      ),
    ],
    check: [
      L(
        'It grips when pulled down, towards the end that passed through.',
        'Il bloque quand on tire vers le bas, du côté du brin passé dedans.',
        'تمسك عند السحب نحو الأسفل، نحو الطرف الذي مرّ داخلها.',
      ),
      L(
        'Test it with a firm pull before anyone trusts it.',
        'Testez-le d’une traction ferme avant que quiconque s’y fie.',
        'اختبرها بسحبة قوية قبل أن يعتمد عليها أحد.',
      ),
    ],
    never: [
      NOT_CABLE,
      L(
        'Never load it upwards: it only grips the way it was tied.',
        'Jamais chargé vers le haut : il ne bloque que dans le sens où il a été fait.',
        'لا تحمّلها نحو الأعلى: تمسك فقط في الاتجاه الذي رُبطت له.',
      ),
    ],
  },
  {
    id: 'knot-munter',
    group: 'rescue',
    name: L('Munter hitch', 'Demi-cabestan', 'عقدة مونتر (نصف الوتد)'),
    use: L(
      'Lowers or belays someone with only a rope and a locking carabiner, when the descender is missing.',
      'Descend ou assure quelqu’un avec seulement une corde et un mousqueton à verrouillage, quand le descendeur manque.',
      'تُنزل شخصًا أو تؤمّنه بحبل وكارابين مقفل فقط، عند غياب جهاز النزول.',
    ),
    when: [
      L(
        'Lowering a stuck participant to the ground when the rescue descender is missing or jammed, by trained staff only.',
        'Descendre au sol un participant bloqué quand le descendeur de secours manque ou est coincé, par du personnel formé seulement.',
        'إنزال مشارك عالق إلى الأرض عند غياب جهاز النزول أو تعطّله، من قِبل موظف مدرَّب فقط.',
      ),
      L(
        'Belaying a rescuer who climbs up to a platform.',
        'Assurer un sauveteur qui monte sur une plateforme.',
        'تأمين منقذ يصعد إلى منصّة.',
      ),
    ],
    steps: [
      L(
        'Clip a large pear-shaped (HMS) locking carabiner to the anchor.',
        'Mousquetonnez un grand mousqueton en poire (HMS) à verrouillage sur l’ancrage.',
        'علّق كارابين كبير على شكل كمّثرى (HMS) قابلًا للقفل بنقطة التثبيت.',
      ),
      L(
        'Make two loops in the rope side by side, both twisted the same way.',
        'Faites deux boucles côte à côte dans la corde, tournées dans le même sens.',
        'اصنع حلقتين متجاورتين في الحبل، ملتويتين في الاتجاه نفسه.',
      ),
      L(
        'Fold them together like closing a book, clip both into the carabiner and lock it.',
        'Rabattez-les l’une sur l’autre comme un livre qu’on ferme, mousquetonnez les deux et verrouillez.',
        'اطوِ إحداهما على الأخرى كإغلاق كتاب، علّقهما معًا في الكارابين وأقفله.',
      ),
      L(
        'Pull the rope going to the person: the loaded strand runs along the spine, away from the gate.',
        'Tirez le brin qui va vers la personne : le brin chargé passe côté dos du mousqueton, loin du doigt.',
        'اسحب الخيط المتّجه إلى الشخص: الخيط المحمَّل يمرّ على ظهر الكارابين بعيدًا عن البوّابة.',
      ),
      L(
        'Keep your brake hand on the free strand and feed the rope slowly, hand under hand.',
        'Gardez la main d’arrêt sur le brin libre et donnez la corde lentement, main après main.',
        'أبقِ يد الكبح على الخيط الحرّ، وأرخِ الحبل ببطء يدًا بعد يد.',
      ),
    ],
    check: [
      L(
        'The rope runs both ways and the hitch flips over when you change direction.',
        'La corde coulisse dans les deux sens et le nœud bascule quand on change de sens.',
        'ينزلق الحبل في الاتجاهين، وتنقلب العقدة عند تغيير الاتجاه.',
      ),
      L(
        'The carabiner is locked and the brake hand never leaves the rope.',
        'Le mousqueton est verrouillé et la main d’arrêt ne lâche jamais la corde.',
        'الكارابين مقفل ويد الكبح لا تترك الحبل أبدًا.',
      ),
    ],
    never: [
      L(
        'Never let go of the brake strand, not even for a moment.',
        'Ne lâchez jamais le brin d’arrêt, pas même un instant.',
        'لا تترك خيط الكبح أبدًا ولو للحظة.',
      ),
      L(
        'Never on a small or non-locking carabiner.',
        'Jamais sur un petit mousqueton ou un mousqueton sans verrouillage.',
        'لا تُستعمل على كارابين صغير أو غير قابل للقفل.',
      ),
    ],
  },
  {
    id: 'knot-mmo',
    group: 'rescue',
    name: L(
      'Munter mule overhand (tie-off)',
      'Demi-cabestan bloqué (nœud de mule et nœud simple)',
      'إقفال مونتر بعقدة البغل',
    ),
    use: L(
      'Locks a Munter hitch under load so your hands are free, and can be released under load.',
      'Bloque un demi-cabestan sous charge pour libérer les mains, et se défait sous charge.',
      'تقفل عقدة مونتر وهي تحت الحِمل لتحرير يديك، ويمكن فكّها وهي تحت الحِمل.',
    ),
    when: [
      L(
        'Holding a participant still while you set up the next step of the rescue.',
        'Immobiliser un participant le temps de préparer l’étape suivante du secours.',
        'تثبيت المشارك في مكانه ريثما تجهّز الخطوة التالية من الإنقاذ.',
      ),
    ],
    steps: [
      L(
        'Keep your brake hand on. Bring a bight of the brake strand behind the loaded strand.',
        'Gardez la main d’arrêt. Amenez une ganse du brin d’arrêt derrière le brin chargé.',
        'أبقِ يد الكبح. مرّر انحناءة من خيط الكبح خلف الخيط المحمَّل.',
      ),
      L(
        'Tie a slip knot (the mule) with it, snug against the carabiner.',
        'Faites avec elle un nœud coulant (la mule), contre le mousqueton.',
        'اربط بها عقدة منزلقة (عقدة البغل) ملاصقة للكارابين.',
      ),
      L(
        'Back it up: tie an overhand with the loop around the loaded strand.',
        'Sécurisez : faites un nœud simple avec la boucle autour du brin chargé.',
        'أمّنها: اربط عقدة بسيطة بالحلقة حول الخيط المحمَّل.',
      ),
      L(
        'To release: brake hand on, undo the overhand, then the mule; the load comes back onto the Munter.',
        'Pour défaire : main d’arrêt en place, défaites le nœud simple puis la mule ; la charge revient sur le demi-cabestan.',
        'للفكّ: يد الكبح في مكانها، فكّ العقدة البسيطة ثم عقدة البغل، فيعود الحِمل إلى عقدة مونتر.',
      ),
    ],
    check: [
      L(
        'Nothing moves when you slowly ease your brake hand.',
        'Rien ne bouge quand vous relâchez doucement la main d’arrêt.',
        'لا شيء يتحرّك عندما تُرخي يد الكبح ببطء.',
      ),
      L(
        'The backup overhand is there.',
        'Le nœud simple de sécurité est en place.',
        'العقدة البسيطة الاحتياطية موجودة.',
      ),
    ],
    never: [
      L(
        'Never release it without your brake hand on the rope.',
        'Ne le défaites jamais sans la main d’arrêt sur la corde.',
        'لا تفكّها أبدًا دون أن تكون يد الكبح على الحبل.',
      ),
    ],
  },
  {
    id: 'knot-stopper',
    group: 'rescue',
    name: L(
      'Stopper (double overhand)',
      'Nœud d’arrêt (double nœud simple)',
      'عقدة التوقّف (العقدة البسيطة المزدوجة)',
    ),
    use: L(
      'A knot at the end of a rope so it can’t run out of a descender, a Munter or your hands.',
      'Un nœud en bout de corde pour qu’elle ne puisse pas sortir d’un descendeur, d’un demi-cabestan ou des mains.',
      'عقدة في طرف الحبل كي لا يفلت من جهاز النزول أو عقدة مونتر أو من يديك.',
    ),
    when: [
      L(
        'On the free end of every rescue rope, before anyone is lowered.',
        'Sur le bout libre de chaque corde de secours, avant toute descente.',
        'على الطرف الحرّ لكل حبل إنقاذ، قبل إنزال أي شخص.',
      ),
      L(
        'After a figure eight follow-through, if your training asks for one.',
        'Après un huit tressé, si votre formation le demande.',
        'بعد عقدة الثمانية المُعادة، إن طلب تدريبك ذلك.',
      ),
    ],
    steps: [
      L(
        'Make a loop near the end of the rope.',
        'Faites une boucle près du bout de la corde.',
        'اصنع حلقة قرب طرف الحبل.',
      ),
      L(
        'Pass the end through the loop twice.',
        'Passez le bout deux fois dans la boucle.',
        'مرّر الطرف داخل الحلقة مرتين.',
      ),
      L(
        'Pull both sides so the turns bed down into a tight barrel.',
        'Tirez des deux côtés pour que les tours se serrent en un tonnelet.',
        'اسحب من الجانبين حتى تنضمّ اللفّات في عقدة مشدودة.',
      ),
    ],
    check: [
      L(
        'It is tight and close to the end, with a short tail beyond it.',
        'Il est serré et proche du bout, avec un court brin au-delà.',
        'العقدة مشدودة قرب الطرف، ويتجاوزها طرف قصير.',
      ),
    ],
    never: [
      L(
        'Never lower anyone on a rope whose free end has no stopper.',
        'Ne descendez jamais personne sur une corde dont le bout libre n’a pas de nœud d’arrêt.',
        'لا تُنزل أحدًا على حبل لا توجد عقدة توقّف في طرفه الحرّ.',
      ),
    ],
  },
  // ------------------------------------------------------ anchors --
  {
    id: 'knot-clove',
    group: 'anchor',
    name: L('Clove hitch', 'Nœud de cabestan', 'عقدة الوتد'),
    use: L(
      'Attaches a rope to a carabiner quickly, and lets you adjust its length without untying.',
      'Fixe vite une corde à un mousqueton, et permet d’en régler la longueur sans la défaire.',
      'تربط الحبل بالكارابين بسرعة، وتتيح ضبط طوله دون فكّها.',
    ),
    when: [
      L(
        'Holding yourself at the right distance from an anchor while you work on a platform.',
        'Se tenir à la bonne distance d’un ancrage pendant qu’on travaille sur une plateforme.',
        'تثبيت نفسك على المسافة المناسبة من نقطة التثبيت أثناء العمل على منصّة.',
      ),
      L(
        'Tying a rope to a post or a rail for a short while.',
        'Attacher une corde à un poteau ou une barre pour un moment.',
        'ربط حبل بعمود أو قضيب لفترة قصيرة.',
      ),
    ],
    steps: [
      L(
        'Make two loops in the rope, twisted the same way.',
        'Faites deux boucles dans la corde, tournées dans le même sens.',
        'اصنع حلقتين في الحبل ملتويتين في الاتجاه نفسه.',
      ),
      L(
        'Put the second loop behind the first.',
        'Placez la deuxième boucle derrière la première.',
        'ضع الحلقة الثانية خلف الأولى.',
      ),
      L(
        'Clip both into the carabiner, lock it, and pull both strands to set the hitch.',
        'Mousquetonnez les deux, verrouillez, et tirez les deux brins pour serrer.',
        'علّقهما معًا في الكارابين، أقفله، واسحب الخيطين لتثبيت العقدة.',
      ),
    ],
    check: [
      L(
        'The two strands leave in opposite directions, crossing in an X over the carabiner.',
        'Les deux brins partent en sens opposés, en X sur le mousqueton.',
        'يخرج الخيطان باتجاهين متعاكسين متقاطعين على شكل X فوق الكارابين.',
      ),
      L(
        'It sits on the carabiner’s spine side, not on the gate.',
        'Il est côté dos du mousqueton, pas sur le doigt.',
        'تقع على ظهر الكارابين لا على البوّابة.',
      ),
    ],
    never: [
      L(
        'Never as your only tie-in to life: it can slip, so keep a second attachment.',
        'Jamais comme seul point d’attache vital : il peut glisser, gardez une deuxième attache.',
        'لا تعتمد عليها وحدها لحياتك: قد تنزلق، فأبقِ ربطًا ثانيًا.',
      ),
    ],
  },
  {
    id: 'knot-girth',
    group: 'anchor',
    name: L('Girth hitch', 'Tête d’alouette', 'عقدة الطوق (رأس القُبّرة)'),
    use: L(
      'Fixes a sewn sling around a palm, a tree, a beam or a harness.',
      'Fixe une sangle cousue autour d’un palmier, d’un arbre, d’une poutre ou d’un harnais.',
      'تثبّت حزامًا مخيطًا حول نخلة أو شجرة أو عارضة أو بالحزام.',
    ),
    when: [
      L(
        'A quick rescue anchor around a palm or a tree, with padding where the bark is rough.',
        'Un ancrage de secours rapide autour d’un palmier ou d’un arbre, avec une protection où l’écorce est rugueuse.',
        'نقطة تثبيت سريعة للإنقاذ حول نخلة أو شجرة، مع حماية حيث يكون اللحاء خشنًا.',
      ),
      L(
        'Fixing a lanyard to a harness, where its maker says so.',
        'Fixer une longe à un harnais, quand son fabricant l’indique.',
        'ربط حبل الأمان بالحزام، حين يذكر صانعه ذلك.',
      ),
    ],
    steps: [
      L(
        'Pass the sling around the anchor.',
        'Passez la sangle autour du point d’ancrage.',
        'مرّر الحزام حول نقطة التثبيت.',
      ),
      L(
        'Pass one end through the other end.',
        'Passez un bout dans l’autre bout.',
        'مرّر أحد الطرفين داخل الطرف الآخر.',
      ),
      L(
        'Pull it snug around the anchor and clip the end with a locking carabiner.',
        'Serrez-la autour de l’ancrage et mousquetonnez le bout avec un mousqueton à verrouillage.',
        'شُدّه حول نقطة التثبيت وعلّق الطرف بكارابين مقفل.',
      ),
    ],
    check: [
      L(
        'Nothing sharp touches the sling.',
        'Rien de coupant ne touche la sangle.',
        'لا شيء حادّ يلامس الحزام.',
      ),
      L(
        'Where you can, clip both ends instead (a basket): a girth hitch makes the sling weaker.',
        'Quand c’est possible, mousquetonnez plutôt les deux bouts (en panier) : la tête d’alouette affaiblit la sangle.',
        'إن أمكن، علّق الطرفين معًا بدلًا منها (كالسلّة): عقدة الطوق تُضعف الحزام.',
      ),
    ],
    never: [
      L(
        'Never girth-hitch two slings together to make one longer without need.',
        'Ne reliez jamais deux sangles en tête d’alouette pour rallonger sans nécessité.',
        'لا تصل حزامين بعقدة الطوق لإطالتهما دون حاجة.',
      ),
    ],
  },
  {
    id: 'knot-water',
    group: 'anchor',
    name: L(
      'Water knot (tape knot)',
      'Nœud de sangle (nœud d’eau)',
      'عقدة الشريط (عقدة الماء)',
    ),
    use: L(
      'Joins the two ends of flat tape into a loop.',
      'Relie les deux bouts d’une sangle plate en anneau.',
      'تصل طرفي شريط مسطّح لتكوين حلقة.',
    ),
    when: [
      L(
        'Making a tape loop for an anchor around a palm when no sewn sling is at hand.',
        'Faire un anneau de sangle pour un ancrage autour d’un palmier, faute de sangle cousue.',
        'صنع حلقة من الشريط لنقطة تثبيت حول نخلة عند عدم توفّر حزام مخيط.',
      ),
    ],
    steps: [
      L(
        'Tie a loose overhand in one end of the tape, flat, without a twist.',
        'Faites un nœud simple lâche dans un bout de la sangle, à plat, sans vrille.',
        'اربط عقدة بسيطة مرتخية في أحد طرفي الشريط، مسطّحة دون التواء.',
      ),
      L(
        'Follow it back with the other end, coming from the opposite side, staying flat against the first.',
        'Suivez-le avec l’autre bout, en venant de l’autre côté, bien à plat contre le premier.',
        'تتبّعها بالطرف الآخر من الجهة المقابلة، مسطّحًا وملاصقًا للأول.',
      ),
      L(
        'Pull all four strands tight.',
        'Serrez les quatre brins.',
        'شُدّ الخيوط الأربعة.',
      ),
    ],
    check: [
      L(
        'Both tails are at least three fingers long.',
        'Les deux bouts libres font au moins trois doigts.',
        'كل طرف حرّ بطول ثلاثة أصابع على الأقل.',
      ),
      L(
        'Look at it before every use: a water knot can creep loose. A sewn sling is better.',
        'Regardez-le avant chaque usage : un nœud de sangle peut se desserrer. Une sangle cousue vaut mieux.',
        'افحصها قبل كل استعمال: قد ترتخي عقدة الشريط تدريجيًا. الحزام المخيط أفضل.',
      ),
    ],
    never: [
      L(
        'Never on a rope: it is for flat tape only.',
        'Jamais sur une corde : c’est pour la sangle plate seulement.',
        'لا تُستعمل على الحبل: هي للشريط المسطّح فقط.',
      ),
      L(
        'Never with short tails.',
        'Jamais avec des bouts trop courts.',
        'لا تتركها بأطراف قصيرة.',
      ),
    ],
  },
  {
    id: 'knot-bowline',
    group: 'anchor',
    name: L(
      'Bowline (with a finish)',
      'Nœud de chaise (avec arrêt)',
      'عقدة الكرسي (البولين) مع تأمين',
    ),
    use: L(
      'A loop around something big that unties easily after a heavy pull.',
      'Une boucle autour d’un gros objet, facile à défaire même après une forte traction.',
      'حلقة حول جسم كبير يسهل فكّها حتى بعد سحب قوي.',
    ),
    when: [
      L(
        'Around a palm or a tree to haul material up during the build.',
        'Autour d’un palmier ou d’un arbre pour hisser du matériel pendant le chantier.',
        'حول نخلة أو شجرة لرفع المعدّات أثناء البناء.',
      ),
    ],
    steps: [
      L(
        'Make a small loop in the standing part, with the part going to the end on top.',
        'Faites une petite boucle dans le brin principal, la partie vers le bout par-dessus.',
        'اصنع حلقة صغيرة في الجزء الثابت، والجزء المتّجه إلى الطرف فوقها.',
      ),
      L(
        'Pass the end around the object, then up through the small loop.',
        'Passez le bout autour de l’objet, puis vers le haut dans la petite boucle.',
        'مرّر الطرف حول الجسم، ثم إلى الأعلى عبر الحلقة الصغيرة.',
      ),
      L(
        'Take it around behind the standing part and back down through the small loop.',
        'Faites-le passer derrière le brin principal et redescendre dans la petite boucle.',
        'مرّره خلف الجزء الثابت ثم أعِده إلى الأسفل عبر الحلقة الصغيرة.',
      ),
      L(
        'Pull tight, then finish the tail: a Yosemite finish (see the video) or a double overhand around the loop’s side.',
        'Serrez, puis arrêtez le bout : finition Yosemite (voir la vidéo) ou double nœud simple autour du brin de la boucle.',
        'شُدّها، ثم أمّن الطرف: إنهاء يوسيميتي (انظر الفيديو) أو عقدة بسيطة مزدوجة حول جانب الحلقة.',
      ),
    ],
    check: [
      L(
        'The tail sits inside the loop and is tied off.',
        'Le bout est à l’intérieur de la boucle et arrêté.',
        'الطرف الحرّ داخل الحلقة ومؤمَّن.',
      ),
      DRESSED,
    ],
    never: [
      L(
        'Never to tie a person in: use a figure eight follow-through. A bowline can shake loose when it isn’t loaded.',
        'Jamais pour encorder une personne : utilisez le huit tressé. Un nœud de chaise peut se défaire quand il n’est pas chargé.',
        'لا تربط بها شخصًا: استعمل عقدة الثمانية المُعادة. قد ترتخي عقدة الكرسي حين لا تكون تحت الحِمل.',
      ),
    ],
  },
  // ------------------------------------------------------ site work --
  {
    id: 'knot-round-turn',
    group: 'work',
    name: L(
      'Round turn and two half hitches',
      'Tour mort et deux demi-clés',
      'لفّة كاملة ونصفا عقدة',
    ),
    use: L(
      'Ties a rope to a post, ring, palm or rail so it holds a steady pull and unties easily.',
      'Attache une corde à un poteau, un anneau, un palmier ou une barre : tient une traction continue et se défait facilement.',
      'تربط الحبل بعمود أو حلقة أو نخلة أو قضيب، فتتحمّل سحبًا ثابتًا ويسهل فكّها.',
    ),
    when: [
      L(
        'Tying off a guide line, a tarp or a hauling line during the build.',
        'Amarrer une corde de guidage, une bâche ou une corde de hissage pendant le chantier.',
        'تثبيت حبل توجيه أو غطاء أو حبل رفع أثناء البناء.',
      ),
    ],
    steps: [
      L(
        'Take the end twice around the post: that is the round turn.',
        'Faites passer le bout deux fois autour du poteau : c’est le tour mort.',
        'لُفّ الطرف مرتين حول العمود: هذه هي اللفّة الكاملة.',
      ),
      L(
        'Pass the end around the standing part and through: the first half hitch.',
        'Passez le bout autour du brin principal et dedans : la première demi-clé.',
        'مرّر الطرف حول الجزء الثابت ثم داخل اللفّة: نصف العقدة الأولى.',
      ),
      L(
        'Make a second one the same way, then pull it snug.',
        'Faites la deuxième de la même façon, puis serrez.',
        'اصنع الثانية بالطريقة نفسها، ثم شُدّها.',
      ),
    ],
    check: [
      L(
        'The two half hitches go the same way and sit against each other.',
        'Les deux demi-clés tournent dans le même sens et sont l’une contre l’autre.',
        'نصفا العقدة في الاتجاه نفسه ومتلاصقان.',
      ),
    ],
    never: [NOT_PEOPLE],
  },
  {
    id: 'knot-timber',
    group: 'work',
    name: L(
      'Timber hitch',
      'Nœud de bois (de grume)',
      'عقدة الحطّاب (عقدة الخشب)',
    ),
    use: L(
      'Lifts or drags a log, beam or pole, and falls apart when the pull stops.',
      'Soulève ou traîne une grume, une poutre ou un poteau, et se défait quand on arrête de tirer.',
      'ترفع أو تجرّ جذعًا أو عارضة أو عمودًا، وتنفكّ عند توقّف السحب.',
    ),
    when: [
      L(
        'Hauling beams, poles and planks up to a platform during the build.',
        'Hisser poutres, poteaux et planches sur une plateforme pendant le chantier.',
        'رفع العوارض والأعمدة والألواح إلى منصّة أثناء البناء.',
      ),
    ],
    steps: [
      L(
        'Pass the rope around the log.',
        'Passez la corde autour de la grume.',
        'مرّر الحبل حول الجذع.',
      ),
      L(
        'Take the end around the standing part.',
        'Faites le tour du brin principal avec le bout.',
        'لُفّ الطرف حول الجزء الثابت.',
      ),
      L(
        'Twist the end around its own part three times or more, then pull the standing part so it bites.',
        'Enroulez le bout sur lui-même trois fois ou plus, puis tirez le brin principal pour qu’il morde.',
        'لُفّ الطرف حول نفسه ثلاث مرات أو أكثر، ثم اسحب الجزء الثابت لتنقبض العقدة.',
      ),
      L(
        'To lift it level, add a half hitch around the log near its leading end.',
        'Pour le lever droit, ajoutez une demi-clé autour de la grume près de son bout avant.',
        'لرفعه مستويًا، أضف نصف عقدة حول الجذع قرب طرفه الأمامي.',
      ),
    ],
    check: [
      L(
        'The twists lie against the log, under the pull.',
        'Les tours sont contre la grume, sous la traction.',
        'اللفّات ملاصقة للجذع وتحت السحب.',
      ),
    ],
    never: [
      NOT_PEOPLE,
      L(
        'Never stand under a load being lifted.',
        'Ne restez jamais sous une charge qu’on lève.',
        'لا تقف أبدًا تحت حِمل يُرفع.',
      ),
    ],
  },
  {
    id: 'knot-truckers',
    group: 'work',
    name: L('Trucker’s hitch', 'Nœud de camionneur', 'عقدة سائق الشاحنة'),
    use: L(
      'Pulls a rope very tight and ties it off, using a loop as a simple pulley.',
      'Tend une corde très fort et l’arrête, en se servant d’une boucle comme d’une poulie.',
      'تشدّ الحبل بقوة وتثبّته، مستعملة عروة كبكرة بسيطة.',
    ),
    when: [
      L(
        'Tensioning a guide rope, a fence rope, a tarp or a load on a trailer.',
        'Tendre une corde de guidage, une corde de clôture, une bâche ou une charge sur une remorque.',
        'شدّ حبل توجيه أو حبل سياج أو غطاء أو حِمل على مقطورة.',
      ),
    ],
    steps: [
      L(
        'Tie a fixed loop in the standing part (an alpine butterfly or a figure eight loop).',
        'Faites une boucle fixe dans le brin principal (nœud papillon ou huit en double).',
        'اربط عروة ثابتة في الجزء الثابت (عقدة الفراشة أو عروة الثمانية).',
      ),
      L(
        'Pass the end around the anchor and back through the loop.',
        'Passez le bout autour de l’ancrage et revenez dans la boucle.',
        'مرّر الطرف حول نقطة التثبيت ثم أعِده عبر العروة.',
      ),
      L(
        'Pull the end: the rope tightens. Pinch it at the loop.',
        'Tirez le bout : la corde se tend. Pincez-la à la boucle.',
        'اسحب الطرف فيشتدّ الحبل، ثم اقرصه عند العروة.',
      ),
      L(
        'Tie it off with two half hitches below the loop.',
        'Arrêtez-le avec deux demi-clés sous la boucle.',
        'ثبّته بنصفي عقدة أسفل العروة.',
      ),
    ],
    check: [
      L(
        'The loop is a fixed one that doesn’t slip.',
        'La boucle est fixe et ne coulisse pas.',
        'العروة ثابتة لا تنزلق.',
      ),
    ],
    never: [
      L(
        'Never on the course’s steel cables: they have their own tensioners and tension figures.',
        'Jamais sur les câbles acier du parcours : ils ont leurs propres tendeurs et leurs valeurs de tension.',
        'لا تُستعمل على كوابل المسار الفولاذية: لها شدّاداتها وقيم الشدّ الخاصة بها.',
      ),
      NOT_PEOPLE,
    ],
  },
];

export function knotById(id: string): Knot | undefined {
  return KNOTS.find((k) => k.id === id);
}
