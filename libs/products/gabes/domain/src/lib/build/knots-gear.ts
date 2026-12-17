import type { Localized } from '../models';
import type { Knot } from './knots';

/**
 * Pulleys, hauling systems and the gear a rescuer and a participant wear
 * and use (ADR-0037, knots addendum), on the knots page: how to put each
 * on or use it, what to check, what never to do. General practice; the
 * makers' instructions, the park's rescue plan and the training win.
 * Each stays a draft in each language until the owner approves it there.
 */

const L = (en: string, fr: string, ar: string): Localized => ({ en, fr, ar });

const MAKER = L(
  'Read its maker’s instructions: they come first, and say how to check it and when to retire it.',
  'Lisez la notice du fabricant : elle passe avant tout, et dit comment le vérifier et quand le réformer.',
  'اقرأ تعليمات الصانع: هي المرجع الأول، وتبيّن كيف تفحصه ومتى تُخرجه من الخدمة.',
);
const BACKUP = L(
  'Never without a backup on the person: a second rope or their own lanyards still clipped.',
  'Jamais sans sécurité sur la personne : une deuxième corde, ou ses longes encore mousquetonnées.',
  'لا يُستعمل أبدًا دون تأمين إضافي للشخص: حبل ثانٍ، أو حبال ربطه ما زالت معلّقة.',
);
const RECORD = L(
  'It is in the equipment register, inspected and in date.',
  'Il est dans le registre des équipements, contrôlé et dans sa durée de vie.',
  'مسجَّل في سجل المعدّات، ومفحوص، وضمن مدة صلاحيته.',
);
const BUDDY = L(
  'A second person checks it on you before you leave the ground.',
  'Une deuxième personne le vérifie sur vous avant de quitter le sol.',
  'يتحقّق منه شخص آخر عليك قبل أن تغادر الأرض.',
);

export const ROPE_GEAR: readonly Knot[] = [
  // -------------------------------------------- pulleys and hauling --
  {
    id: 'haul-pulleys',
    group: 'haul',
    name: L('Pulleys', 'Poulies', 'البكرات'),
    use: L(
      'A wheel the rope runs over with little friction: for hauling systems and to change a rope’s direction.',
      'Une roue sur laquelle la corde court avec peu de frottement : pour les mouflages et pour renvoyer une corde.',
      'عجلة يجري عليها الحبل باحتكاك قليل: لأنظمة السحب ولتغيير اتجاه الحبل.',
    ),
    when: [
      L(
        'Lifting a stuck participant a few centimetres, so their lanyard can be unclipped before lowering.',
        'Soulever de quelques centimètres un participant bloqué, pour décrocher sa longe avant de le descendre.',
        'رفع مشارك عالق بضعة سنتيمترات حتى تُفكّ حبال ربطه قبل إنزاله.',
      ),
      L(
        'Hauling material up a tower during the build.',
        'Hisser du matériel en haut d’une tour pendant le chantier.',
        'رفع المعدّات إلى أعلى برج أثناء البناء.',
      ),
    ],
    steps: [
      L(
        'Open the side plates, lay the rope on the wheel, and close them.',
        'Ouvrez les flasques, posez la corde sur la roue, refermez.',
        'افتح الصفيحتين الجانبيتين، ضع الحبل على العجلة، ثم أغلقهما.',
      ),
      L(
        'Clip a locking carabiner through the plates’ hole, and lock it.',
        'Mousquetonnez un mousqueton à verrouillage dans le trou des flasques, et verrouillez.',
        'علّق كارابينًا مقفلًا في ثقب الصفيحتين وأقفله.',
      ),
      L(
        'A pulley with a cam (progress capture) holds the load when you stop pulling: check which way it locks before loading.',
        'Une poulie à bloqueur retient la charge quand on arrête de tirer : vérifiez dans quel sens elle bloque avant de charger.',
        'البكرة ذات الكامة (المانعة للرجوع) تمسك الحمل عند توقّف السحب: تحقّق من اتجاه إقفالها قبل التحميل.',
      ),
    ],
    check: [
      L(
        'The wheel turns freely, the plates close, and it is made for the rope’s diameter (EN 12278).',
        'La roue tourne librement, les flasques ferment, et elle est faite pour ce diamètre de corde (EN 12278).',
        'العجلة تدور بحرّية، والصفيحتان تُغلقان، وهي مصنوعة لقطر الحبل (EN 12278).',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never a hardware-store pulley for people.',
        'Jamais une poulie de quincaillerie pour des personnes.',
        'لا تستعمل أبدًا بكرة من محلّ العُدد للأشخاص.',
      ),
      L(
        'A rope pulley is not a zip-line trolley: never on a steel cable unless it is made for it.',
        'Une poulie de corde n’est pas une poulie de tyrolienne : jamais sur un câble acier si elle n’est pas faite pour.',
        'بكرة الحبل ليست بكرة حبل انزلاق: لا تُستعمل أبدًا على كابل فولاذي إلا إذا صُنعت لذلك.',
      ),
    ],
    limits: [
      L(
        'A pulley only cuts friction; it does not make a system strong or safe: the anchor and the rope still decide.',
        'Une poulie réduit seulement le frottement ; elle ne rend pas un système solide ni sûr : l’ancrage et la corde décident toujours.',
        'البكرة تقلّل الاحتكاك فقط؛ ولا تجعل النظام متينًا أو آمنًا: نقطة التثبيت والحبل هما الحاسمان.',
      ),
    ],
  },
  {
    id: 'haul-2to1',
    group: 'haul',
    name: L('2:1 hauling system', 'Mouflage 2:1', 'نظام السحب 2:1'),
    use: L(
      'A pulley on the load halves the pull: you pull two metres, the load rises one.',
      'Une poulie sur la charge divise l’effort par deux : vous tirez deux mètres, la charge monte d’un.',
      'بكرة على الحمل تقسم قوّة السحب على اثنين: تسحب مترين فيرتفع الحمل مترًا.',
    ),
    when: [
      L(
        'A short lift, when the rescuer can reach the participant: to take the weight off their lanyard.',
        'Un petit levage, quand le sauveteur atteint le participant : pour soulager sa longe.',
        'رفع قصير حين يصل المنقذ إلى المشارك: لتخفيف الحمل عن حبل ربطه.',
      ),
    ],
    steps: [
      L(
        'Tie one end of the rope to an anchor above the load.',
        'Attachez un bout de la corde à un ancrage au-dessus de la charge.',
        'اربط أحد طرفي الحبل بنقطة تثبيت فوق الحمل.',
      ),
      L(
        'Run the rope down through a pulley clipped to the load (the rescue attachment), and back up.',
        'Faites descendre la corde dans une poulie mousquetonnée à la charge (le point de secours), et remontez.',
        'مرّر الحبل نزولًا عبر بكرة معلّقة بالحمل (نقطة الإنقاذ)، ثم صعودًا.',
      ),
      L(
        'Pull the free end; catch what you gain with a friction hitch or a cam pulley at the anchor.',
        'Tirez le bout libre ; gardez le gain avec un autobloquant ou une poulie bloqueur à l’ancrage.',
        'اسحب الطرف الحر؛ واحتفظ بما تكسبه بعقدة احتكاك أو بكرة مانعة للرجوع عند نقطة التثبيت.',
      ),
    ],
    check: [
      L(
        'The anchor is strong and checked; the person is still on a backup.',
        'L’ancrage est solide et vérifié ; la personne est toujours sur une sécurité.',
        'نقطة التثبيت قوية ومفحوصة؛ والشخص ما زال على تأمين إضافي.',
      ),
    ],
    never: [
      BACKUP,
      L(
        'Never pull on a participant’s lanyard: lift by their harness’s rescue point.',
        'Ne tirez jamais sur la longe d’un participant : soulevez par le point de secours du harnais.',
        'لا تسحب أبدًا حبل ربط المشارك: ارفعه من نقطة الإنقاذ في حزامه.',
      ),
    ],
    limits: [
      L(
        'Friction eats part of the gain: in real life expect to pull more than half the load.',
        'Le frottement mange une partie du gain : en réalité, attendez-vous à tirer plus de la moitié de la charge.',
        'الاحتكاك يلتهم جزءًا من الفائدة: في الواقع توقّع أن تشدّ أكثر من نصف الحمل.',
      ),
    ],
  },
  {
    id: 'haul-3to1',
    group: 'haul',
    name: L(
      '3:1 hauling system (Z-drag)',
      'Mouflage 3:1 (en Z)',
      'نظام السحب 3:1 (على شكل Z)',
    ),
    use: L(
      'Two pulleys and a rope grab in a Z: about three times the pull, less what friction takes.',
      'Deux poulies et un bloqueur en Z : environ trois fois l’effort, moins ce que prend le frottement.',
      'بكرتان وماسكة حبل على شكل Z: نحو ثلاثة أضعاف قوّة السحب، ناقص ما يأخذه الاحتكاك.',
    ),
    when: [
      L(
        'Lifting a heavier person, or from further away, when a 2:1 is not enough.',
        'Soulever une personne plus lourde, ou de plus loin, quand un 2:1 ne suffit pas.',
        'رفع شخص أثقل، أو من مسافة أبعد، حين لا يكفي نظام 2:1.',
      ),
    ],
    steps: [
      L(
        'At the anchor, run the load rope through a cam pulley (progress capture).',
        'À l’ancrage, passez la corde de la charge dans une poulie bloqueur.',
        'عند نقطة التثبيت، مرّر حبل الحمل في بكرة مانعة للرجوع.',
      ),
      L(
        'Put a friction hitch or rope grab on the load rope, as far down as you can reach, with a second pulley on it.',
        'Placez un autobloquant ou un bloqueur sur la corde de la charge, le plus bas possible, avec une deuxième poulie dessus.',
        'ضع عقدة احتكاك أو ماسكة حبل على حبل الحمل في أبعد نقطة تصلها نزولًا، وعليها بكرة ثانية.',
      ),
      L(
        'Run the free end through that pulley, back towards the anchor: the rope makes a Z.',
        'Passez le bout libre dans cette poulie, en revenant vers l’ancrage : la corde dessine un Z.',
        'مرّر الطرف الحر في تلك البكرة عائدًا نحو نقطة التثبيت: يرسم الحبل حرف Z.',
      ),
      L(
        'Pull. When the second pulley reaches the anchor, let the cam pulley hold, slide the grab back down, and pull again.',
        'Tirez. Quand la deuxième poulie arrive à l’ancrage, laissez le bloqueur tenir, redescendez le bloqueur mobile et recommencez.',
        'اسحب. حين تصل البكرة الثانية إلى نقطة التثبيت، دع البكرة المانعة تمسك، وأنزل الماسكة مجددًا، ثم اسحب من جديد.',
      ),
    ],
    check: [
      L(
        'Before each reset, the cam pulley holds the load on its own.',
        'Avant chaque reprise, le bloqueur tient la charge tout seul.',
        'قبل كل إعادة، البكرة المانعة تمسك الحمل وحدها.',
      ),
      L(
        'Someone talks to the participant the whole time and watches where they go.',
        'Quelqu’un parle au participant tout le temps et regarde où il va.',
        'يتحدّث أحدهم إلى المشارك طوال الوقت ويراقب أين يتحرّك.',
      ),
    ],
    never: [
      BACKUP,
      L(
        'Stop the moment something jams: with several people pulling, a 3:1 can overload the anchor and the person.',
        'Arrêtez dès que quelque chose coince : à plusieurs, un 3:1 peut surcharger l’ancrage et la personne.',
        'توقّف فور أن يعلق شيء: مع عدة أشخاص يسحبون، قد يحمّل نظام 3:1 نقطة التثبيت والشخص فوق طاقتهما.',
      ),
    ],
    limits: [
      L(
        'It pulls three times as hard on the anchor side as you do on the rope: an anchor or a person can be overloaded without anyone feeling it.',
        'Il tire trois fois plus fort côté ancrage que vous sur la corde : un ancrage ou une personne peut être surchargé sans qu’on le sente.',
        'يشدّ من جهة التثبيت ثلاثة أضعاف شدّك للحبل: قد يُحمَّل التثبيت أو الشخص فوق طاقته دون أن يشعر أحد.',
      ),
    ],
  },
  // ----------------------------------------------- how to wear it --
  {
    id: 'gear-harness',
    group: 'wear',
    name: L('Sit harness', 'Baudrier cuissard', 'حزام الجلوس (حزام التسلق)'),
    use: L(
      'The harness round the waist and legs that the lanyards or the rope clip to.',
      'Le baudrier autour de la taille et des cuisses, où se fixent les longes ou la corde.',
      'الحزام حول الخصر والفخذين الذي تُربط به حبال الربط أو الحبل.',
    ),
    when: [
      L(
        'Every participant tall enough for it, every guide, every rescuer.',
        'Chaque participant assez grand, chaque moniteur, chaque sauveteur.',
        'كل مشارك بطول مناسب، وكل مرشد، وكل منقذ.',
      ),
    ],
    steps: [
      L(
        'Hold it by the waist belt, belay loop in front, leg loops hanging untwisted.',
        'Tenez-le par la ceinture, pontet devant, tours de cuisse pendants et non vrillés.',
        'أمسكه من حزام الخصر، وحلقة التأمين في الأمام، وحلقتا الفخذين متدلّيتان دون التواء.',
      ),
      L(
        'Step into the leg loops, one leg each, and pull it up.',
        'Enfilez les tours de cuisse, une jambe dans chacun, et remontez-le.',
        'أدخل ساقيك في حلقتي الفخذين، ساقًا في كل حلقة، واسحبه إلى الأعلى.',
      ),
      L(
        'Tighten the waist belt above the hip bones: a flat hand slides under it, not a fist.',
        'Serrez la ceinture au-dessus des os des hanches : une main à plat passe dessous, pas un poing.',
        'شدّ حزام الخصر فوق عظمتي الوركين: تمرّ تحته كفّ منبسطة لا قبضة.',
      ),
      L(
        'Tighten the leg loops the same way, then close or double back every buckle as its maker shows.',
        'Serrez les tours de cuisse de même, puis fermez ou repassez chaque boucle comme le montre le fabricant.',
        'شدّ حلقتي الفخذين بالطريقة نفسها، ثم أغلق كل إبزيم أو أعِد تمرير شريطه كما يبيّن الصانع.',
      ),
    ],
    check: [
      L(
        'Buckles closed, with some strap past each; belay loop not twisted.',
        'Boucles fermées, avec de la sangle qui dépasse ; pontet non vrillé.',
        'الإبزيمات مغلقة ويبرز من كل منها جزء من الشريط؛ وحلقة التأمين غير ملتوية.',
      ),
      BUDDY,
      RECORD,
    ],
    never: [
      L(
        'Never clip a lanyard or a rope to a gear loop: they are for carrying gear only.',
        'Ne fixez jamais une longe ou une corde à un porte-matériel : il ne sert qu’à porter du matériel.',
        'لا تربط أبدًا حبل ربط أو حبلًا بحلقة حمل المعدّات: هي لحمل المعدّات فقط.',
      ),
      L(
        'Never on a child it doesn’t fit: use a full-body harness.',
        'Jamais sur un enfant à qui il ne va pas : prenez un harnais complet.',
        'لا يُلبس أبدًا لطفل لا يناسبه: استعمل الحزام الكامل.',
      ),
    ],
    limits: [
      L(
        'It stops a fall only if it is fitted and the person is clipped: it does nothing on its own.',
        'Il n’arrête une chute que s’il est bien réglé et la personne reliée : seul, il ne fait rien.',
        'لا يوقف السقوط إلا إذا ضُبط جيدًا وكان الشخص مربوطًا: وحده لا يفعل شيئًا.',
      ),
      L(
        'Not for small children without a full-body or chest harness: they can tip over.',
        'Pas pour les petits enfants sans harnais complet ou de torse : ils peuvent basculer.',
        'ليس للأطفال الصغار دون حزام كامل أو حزام صدر: قد ينقلبون.',
      ),
    ],
  },
  {
    id: 'gear-full-body',
    group: 'wear',
    name: L(
      'Full-body harness (children, chest harness)',
      'Harnais complet (enfants, torse)',
      'الحزام الكامل (للأطفال، وحزام الصدر)',
    ),
    use: L(
      'A harness with shoulder straps and a chest attachment, so a small child can’t tip upside down or slip out.',
      'Un harnais avec bretelles et attache au torse, pour qu’un petit enfant ne bascule pas tête en bas ni ne glisse dehors.',
      'حزام بأحزمة كتف ونقطة ربط على الصدر، كي لا ينقلب الطفل الصغير رأسًا على عقب ولا ينزلق منه.',
    ),
    when: [
      L(
        'Young children whose hips don’t hold a sit harness; the park’s size rules decide.',
        'Les jeunes enfants dont les hanches ne retiennent pas un cuissard ; les règles de taille du parc décident.',
        'الأطفال الصغار الذين لا تثبّت أوراكهم حزام الجلوس؛ وقواعد المقاسات في المنتزه هي الحكم.',
      ),
      L(
        'Staff working at height on the build, as the work requires.',
        'Le personnel qui travaille en hauteur sur le chantier, selon le travail.',
        'العاملون على ارتفاع في البناء، حسب ما يتطلّبه العمل.',
      ),
    ],
    steps: [
      L(
        'Hold it by the attachment point at the back or chest; let it hang so the straps sort themselves out.',
        'Tenez-le par le point d’attache au dos ou au torse ; laissez-le pendre pour démêler les sangles.',
        'أمسكه من نقطة الربط في الظهر أو الصدر؛ ودعه يتدلّى لتنفكّ الأحزمة.',
      ),
      L(
        'Put the shoulder straps on like a jacket.',
        'Enfilez les bretelles comme une veste.',
        'البس أحزمة الكتفين كما تلبس سترة.',
      ),
      L(
        'Bring the leg straps between the legs and buckle them, untwisted.',
        'Passez les sangles de cuisse entre les jambes et fermez-les, sans vriller.',
        'مرّر أحزمة الفخذين بين الساقين وأغلقها دون التواء.',
      ),
      L(
        'Close the chest strap at chest height and tighten everything snug.',
        'Fermez la sangle de poitrine à hauteur du torse et serrez le tout.',
        'أغلق حزام الصدر عند مستوى الصدر وشدّ كل شيء بإحكام.',
      ),
    ],
    check: [
      L(
        'Lift it gently by the attachment point: the child can’t slip out of it.',
        'Soulevez doucement par le point d’attache : l’enfant ne peut pas en sortir.',
        'ارفعه برفق من نقطة الربط: لا يستطيع الطفل الانزلاق منه.',
      ),
      L(
        'The lanyard is on the attachment point the maker marks, not on another loop.',
        'La longe est sur le point d’attache marqué par le fabricant, pas sur une autre boucle.',
        'حبل الربط على نقطة الربط التي يحدّدها الصانع، لا على حلقة أخرى.',
      ),
      BUDDY,
    ],
    never: [
      L(
        'Never adjust it on a child already off the ground.',
        'Ne le réglez jamais sur un enfant qui a déjà quitté le sol.',
        'لا تضبطه أبدًا على طفل غادر الأرض.',
      ),
    ],
    limits: [
      L(
        'A back attachment stops a fall but leaves the person unable to reach their own lanyards or help themselves.',
        'Une attache dorsale arrête la chute mais la personne ne peut plus atteindre ses longes ni s’aider elle-même.',
        'الربط من الظهر يوقف السقوط لكن الشخص لا يصل إلى حبال ربطه ولا يستطيع مساعدة نفسه.',
      ),
    ],
  },
  {
    id: 'gear-helmet',
    group: 'wear',
    name: L('Climbing helmet', 'Casque d’escalade', 'خوذة التسلق'),
    use: L(
      'Protects the head from falling objects and from knocks on the course.',
      'Protège la tête des chutes d’objets et des chocs sur le parcours.',
      'تحمي الرأس من الأشياء الساقطة ومن الارتطام على المسار.',
    ),
    when: [
      L(
        'Everyone on the course where the park asks for it, every rescuer, and anyone under work at height.',
        'Tout le monde sur le parcours là où le parc le demande, chaque sauveteur, et quiconque est sous un travail en hauteur.',
        'كل من على المسار حيث يطلبها المنتزه، وكل منقذ، وكل من يقف تحت عمل على ارتفاع.',
      ),
    ],
    steps: [
      L(
        'Open the adjuster at the back and put it on level, its front just above the eyebrows.',
        'Ouvrez le réglage à l’arrière et posez-le droit, l’avant juste au-dessus des sourcils.',
        'افتح أداة الضبط في الخلف وضعها مستوية، ومقدّمتها فوق الحاجبين مباشرة.',
      ),
      L(
        'Tighten the back adjuster until it stays put when you shake your head.',
        'Serrez le réglage arrière jusqu’à ce qu’il ne bouge plus quand vous secouez la tête.',
        'شدّ أداة الضبط الخلفية حتى تثبت حين تهزّ رأسك.',
      ),
      L(
        'Buckle the chin strap: the side straps make a V under each ear, one finger fits under the chin.',
        'Fermez la jugulaire : les sangles forment un V sous chaque oreille, un doigt passe sous le menton.',
        'أغلق حزام الذقن: يشكّل الشريطان الجانبيان حرف V تحت كل أذن، ويمرّ إصبع واحد تحت الذقن.',
      ),
    ],
    check: [
      L(
        'No cracks or dents in the shell, the straps and buckle whole; it is a climbing helmet (EN 12492).',
        'Coque sans fissure ni enfoncement, sangles et boucle intactes ; c’est un casque d’escalade (EN 12492).',
        'لا شقوق ولا انبعاجات في القشرة، والأحزمة والإبزيم سليمة؛ وهي خوذة تسلق (EN 12492).',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never keep a helmet that took a hard knock: retire it, even if it looks fine.',
        'Ne gardez jamais un casque qui a pris un choc violent : réformez-le, même s’il paraît intact.',
        'لا تُبقِ أبدًا خوذة تلقّت ضربة قوية: أخرجها من الخدمة حتى لو بدت سليمة.',
      ),
      L(
        'Never a cap or a hood under it.',
        'Jamais de casquette ni de capuche dessous.',
        'لا قبعة ولا غطاء رأس تحتها أبدًا.',
      ),
    ],
    limits: [
      L(
        'It lowers the risk of head injuries; it does not make a fall safe.',
        'Il réduit le risque de blessure à la tête ; il ne rend pas une chute sans danger.',
        'تقلّل خطر إصابة الرأس؛ لكنها لا تجعل السقوط آمنًا.',
      ),
    ],
  },
  {
    id: 'gear-lanyard',
    group: 'wear',
    name: L(
      'Lanyards and connectors (the participant’s “longes”)',
      'Longes et connecteurs',
      'حبال الربط والموصلات',
    ),
    use: L(
      'Two short arms from the harness, each ending in a connector, that keep the participant clipped to the safety line.',
      'Deux bras courts partant du baudrier, chacun terminé par un connecteur, qui gardent le participant relié à la ligne de vie.',
      'ذراعان قصيران من الحزام، في طرف كل منهما موصل، يُبقيان المشارك مربوطًا بخط الحياة.',
    ),
    when: [
      L(
        'From the first platform to the last, on every element of the course.',
        'De la première à la dernière plateforme, sur chaque atelier du parcours.',
        'من المنصة الأولى إلى الأخيرة، على كل عنصر في المسار.',
      ),
    ],
    steps: [
      L(
        'Staff fit the lanyards to the harness’s belay loop, the way the park’s system needs, and check them.',
        'Le personnel fixe les longes au pontet du baudrier, comme le demande le système du parc, et les vérifie.',
        'يثبّت العاملون حبال الربط في حلقة التأمين بالحزام كما يتطلّب نظام المنتزه، ويتحقّقون منها.',
      ),
      L(
        'Clip both connectors to the safety line before stepping off the platform.',
        'Mousquetonnez les deux connecteurs à la ligne de vie avant de quitter la plateforme.',
        'علّق الموصلين بخط الحياة قبل أن تغادر المنصة.',
      ),
      L(
        'To pass a palm or a change of line, move one connector at a time: unclip one, clip it on the next line, then the other.',
        'Pour passer un palmier ou un changement de ligne, un connecteur à la fois : décrochez-en un, accrochez-le à la ligne suivante, puis l’autre.',
        'لتجاوز نخلة أو تغيّر في الخط، حرّك موصلًا واحدًا في كل مرة: افكك واحدًا وعلّقه على الخط التالي، ثم الآخر.',
      ),
      L(
        'With a “smart” system (connectors that can’t both open), follow its colours and its briefing.',
        'Avec un système « intelligent » (connecteurs qui ne peuvent pas s’ouvrir ensemble), suivez ses couleurs et son briefing.',
        'مع النظام «الذكي» (موصلات لا يمكن فتحهما معًا)، اتّبع ألوانه وتعليماته.',
      ),
    ],
    check: [
      L(
        'Both connectors are on the safety line, not on a step, a rope or a decoration.',
        'Les deux connecteurs sont sur la ligne de vie, pas sur un barreau, une corde ou une décoration.',
        'الموصلان على خط الحياة، لا على درجة أو حبل أو زينة.',
      ),
      L(
        'Each gate closes and locks by itself; the lanyard has no cuts or burns.',
        'Chaque doigt se ferme et se verrouille seul ; la longe n’a ni coupure ni brûlure.',
        'كل بوابة تُغلق وتُقفل وحدها؛ ولا قطع ولا حروق في حبل الربط.',
      ),
      BUDDY,
    ],
    never: [
      L(
        'Never unclip both connectors at once, even for a second.',
        'Ne décrochez jamais les deux connecteurs en même temps, même une seconde.',
        'لا تفكّ الموصلين معًا أبدًا، ولو لثانية.',
      ),
      L(
        'Never clip the connectors to each other or to the harness’s gear loops.',
        'Ne mousquetonnez jamais les connecteurs l’un à l’autre ni aux porte-matériel du baudrier.',
        'لا تعلّق الموصلين أبدًا ببعضهما ولا بحلقات حمل المعدّات في الحزام.',
      ),
    ],
    limits: [
      L(
        'A plain lanyard with slack, clipped below the waist, gives a hard shock in a fall: keep the anchor high.',
        'Une longe simple avec du mou, reliée sous la taille, donne un choc violent en cas de chute : gardez l’ancrage haut.',
        'حبل الربط العادي مع ارتخاء ومربوط تحت الخصر يعطي صدمة قوية عند السقوط: أبقِ التثبيت عاليًا.',
      ),
    ],
  },
  {
    id: 'gear-gloves',
    group: 'wear',
    name: L('Rope gloves', 'Gants de corde', 'قفازات الحبال'),
    use: L(
      'Leather or reinforced gloves that keep a running rope and a frayed cable off the skin.',
      'Des gants en cuir ou renforcés qui protègent la peau d’une corde qui file et d’un câble effiloché.',
      'قفازات جلدية أو مقوّاة تحمي الجلد من الحبل الجاري ومن الكابل المتفرّع.',
    ),
    when: [
      L(
        'Lowering someone or abseiling on a rescue.',
        'Descendre quelqu’un ou descendre en rappel pendant un secours.',
        'إنزال شخص أو النزول بالحبل أثناء الإنقاذ.',
      ),
      L(
        'Handling steel cable on the build or the upkeep: broken wires cut.',
        'Manipuler du câble acier au chantier ou à l’entretien : les fils cassés coupent.',
        'التعامل مع الكابل الفولاذي أثناء البناء أو الصيانة: الأسلاك المكسورة تجرح.',
      ),
    ],
    steps: [
      L(
        'Choose a snug pair: loose fingers can be pulled into a device.',
        'Choisissez une paire bien ajustée : des doigts trop lâches peuvent être aspirés dans un appareil.',
        'اختر زوجًا مُحكمًا: الأصابع الواسعة قد تُسحب داخل الجهاز.',
      ),
      L(
        'Put them on before the rescue starts, with sleeves and long hair kept away from the devices.',
        'Mettez-les avant de commencer le secours, manches et cheveux longs loin des appareils.',
        'البسها قبل بدء الإنقاذ، وأبعد الأكمام والشعر الطويل عن الأجهزة.',
      ),
    ],
    check: [
      L(
        'No holes or worn-through palms.',
        'Pas de trou ni de paume usée.',
        'لا ثقوب ولا راحة يد مهترئة.',
      ),
    ],
    never: [
      L(
        'Gloves don’t make a brake: never let the rope run through your hand faster than you can stop it.',
        'Les gants ne freinent pas : ne laissez jamais la corde filer dans la main plus vite que vous ne pouvez l’arrêter.',
        'القفازات ليست كابحًا: لا تدع الحبل يجري في يدك أسرع مما تستطيع إيقافه.',
      ),
    ],
    limits: [
      L(
        'Gloves protect from burns and wire; they don’t replace a brake hand on the rope.',
        'Les gants protègent des brûlures et des fils ; ils ne remplacent pas la main de freinage.',
        'القفازات تحمي من الحروق والأسلاك؛ لكنها لا تحلّ محلّ يد الكبح على الحبل.',
      ),
    ],
  },
  // ---------------------------------------------- gear and devices --
  {
    id: 'gear-carabiner',
    group: 'tools',
    name: L('Carabiners', 'Mousquetons', 'الكارابينات'),
    use: L(
      'Metal links with a gate: locking ones for anything that holds a person.',
      'Des maillons à doigt : à verrouillage pour tout ce qui retient une personne.',
      'حلقات معدنية ذات بوابة: المقفلة منها لكل ما يحمل شخصًا.',
    ),
    when: [
      L(
        'Every rescue anchor, pulley, descender and attachment to a harness.',
        'Chaque ancrage de secours, poulie, descendeur et liaison à un baudrier.',
        'كل نقطة تثبيت إنقاذ وبكرة وجهاز نزول وربط بالحزام.',
      ),
    ],
    steps: [
      L(
        'Choose the shape for the job: pear (HMS) for a munter hitch, oval for pulleys, D for strength.',
        'Choisissez la forme selon l’usage : poire (HMS) pour le demi-cabestan, ovale pour les poulies, D pour la résistance.',
        'اختر الشكل حسب العمل: الكمّثري (HMS) لعقدة مونتر، والبيضاوي للبكرات، والـD للمتانة.',
      ),
      L(
        'Clip it so the load pulls along its back (the spine), the long way.',
        'Placez-le pour que la charge tire le long de son dos, dans le grand axe.',
        'ضعه بحيث يسحب الحمل على طول ظهره، في محوره الطويل.',
      ),
      L(
        'Close the gate and lock it; squeeze the gate to check it doesn’t open.',
        'Fermez le doigt et verrouillez ; pressez le doigt pour vérifier qu’il ne s’ouvre pas.',
        'أغلق البوابة وأقفلها؛ واضغط عليها لتتأكّد أنها لا تنفتح.',
      ),
    ],
    check: [
      L(
        'Its strengths are marked on it (kN, long way, cross way, gate open) and it is a PPE connector (EN 362) or a climbing one (EN 12275).',
        'Ses résistances sont gravées (kN, grand axe, petit axe, doigt ouvert) et c’est un connecteur EPI (EN 362) ou d’escalade (EN 12275).',
        'قيم متانته محفورة عليه (كيلو نيوتن، المحور الطويل، العرضي، البوابة مفتوحة) وهو موصل معدّات حماية (EN 362) أو تسلق (EN 12275).',
      ),
      L(
        'The gate snaps shut by itself; no grooves, cracks or sharp edges.',
        'Le doigt se referme seul d’un coup ; ni rainure, ni fissure, ni arête vive.',
        'البوابة تنغلق وحدها بسرعة؛ ولا أخاديد ولا شقوق ولا حواف حادّة.',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never loaded across the gate or pulled three ways at once.',
        'Jamais chargé en travers du doigt ni tiré dans trois directions.',
        'لا يُحمَّل أبدًا عرضيًا على البوابة ولا يُسحب في ثلاثة اتجاهات.',
      ),
      L(
        'Never keep one that fell from height or that a steel cable grooved: retire it.',
        'Ne gardez jamais un mousqueton tombé de haut ou rainuré par un câble : réformez-le.',
        'لا تُبقِ أبدًا كارابينًا سقط من ارتفاع أو حفر فيه كابل أخدودًا: أخرجه من الخدمة.',
      ),
    ],
    limits: [
      L(
        'Full strength only along its back with the gate closed and locked.',
        'Résistance totale seulement dans le grand axe, doigt fermé et verrouillé.',
        'المتانة الكاملة فقط على طول ظهره والبوابة مغلقة ومقفلة.',
      ),
    ],
  },
  {
    id: 'gear-descender',
    group: 'tools',
    name: L(
      'Self-braking descender (I’D, GRIGRI…)',
      'Descendeur autofreinant (I’D, GRIGRI…)',
      'جهاز النزول ذاتي الكبح (I’D، GRIGRI…)',
    ),
    use: L(
      'A device the rope runs through to lower a person or abseil, braking by itself if the hands let go.',
      'Un appareil où passe la corde pour descendre une personne ou descendre en rappel, qui freine tout seul si on lâche.',
      'جهاز يمرّ فيه الحبل لإنزال شخص أو للنزول بالحبل، ويكبح وحده إذا أُفلت.',
    ),
    when: [
      L(
        'Lowering a participant from a platform or a cable to the ground.',
        'Descendre un participant d’une plateforme ou d’un câble jusqu’au sol.',
        'إنزال مشارك من منصة أو كابل إلى الأرض.',
      ),
    ],
    steps: [
      L(
        'Open it and thread the rope as drawn on the device: the load side and the brake side are not the same.',
        'Ouvrez-le et passez la corde comme le dessin gravé dessus : le côté charge et le côté frein ne sont pas les mêmes.',
        'افتحه ومرّر الحبل كما في الرسم المحفور عليه: جهة الحمل وجهة الكبح ليستا واحدة.',
      ),
      L(
        'Close it and clip it with a locking carabiner, locked.',
        'Fermez-le et mousquetonnez-le avec un mousqueton à verrouillage, verrouillé.',
        'أغلقه وعلّقه بكارابين مقفل، مقفلًا.',
      ),
      L(
        'Test it: pull the load side hard; it must lock.',
        'Testez : tirez fort le côté charge ; il doit bloquer.',
        'اختبره: اسحب جهة الحمل بقوة؛ يجب أن يُقفل.',
      ),
      L(
        'Lower slowly with the handle, the brake hand always on the rope; tie a stopper knot in the rope’s end.',
        'Descendez lentement avec la poignée, la main de freinage toujours sur la corde ; faites un nœud d’arrêt en bout de corde.',
        'أنزل ببطء بالمقبض، ويد الكبح دائمًا على الحبل؛ واربط عقدة توقف في طرف الحبل.',
      ),
    ],
    check: [
      L(
        'The rope’s diameter is in the range marked on the device.',
        'Le diamètre de la corde est dans la plage gravée sur l’appareil.',
        'قطر الحبل ضمن المدى المحفور على الجهاز.',
      ),
      RECORD,
      MAKER,
    ],
    never: [
      L(
        'Never let go of the brake side, even though it brakes by itself.',
        'Ne lâchez jamais le côté frein, même s’il freine tout seul.',
        'لا تُفلت جهة الكبح أبدًا، حتى لو كان يكبح وحده.',
      ),
      L(
        'Never use one you weren’t trained on.',
        'N’utilisez jamais un appareil sur lequel vous n’avez pas été formé.',
        'لا تستعمل أبدًا جهازًا لم تتدرّب عليه.',
      ),
    ],
    limits: [
      L(
        'Each device takes only the rope diameters marked on it, and a set maximum load.',
        'Chaque appareil ne prend que les diamètres de corde gravés dessus, et une charge maximale fixée.',
        'كل جهاز يقبل أقطار الحبال المحفورة عليه فقط، وحملًا أقصى محدّدًا.',
      ),
      L(
        'Self-braking is a backup, not a reason to let go of the brake rope.',
        'L’autofreinage est une sécurité, pas une raison de lâcher la corde côté frein.',
        'الكبح الذاتي تأمين إضافي، لا سبب لإفلات حبل الكبح.',
      ),
    ],
  },
  {
    id: 'gear-ascender',
    group: 'tools',
    name: L(
      'Rope clamps (ascenders)',
      'Bloqueurs (poignées)',
      'ماسكات الحبل (الصاعدات)',
    ),
    use: L(
      'A cam with teeth that slides up a rope and grips when pulled down: to climb a rope or hold a hauling system.',
      'Une came à dents qui monte sur la corde et bloque quand on tire vers le bas : pour remonter une corde ou tenir un mouflage.',
      'كامة ذات أسنان تنزلق صعودًا على الحبل وتمسك عند السحب نزولًا: للصعود على حبل أو للإمساك في نظام سحب.',
    ),
    when: [
      L(
        'A rescuer climbing a fixed rope to a participant.',
        'Un sauveteur qui remonte une corde fixe jusqu’à un participant.',
        'منقذ يصعد على حبل ثابت إلى مشارك.',
      ),
      L(
        'The moving grab in a 3:1 hauling system.',
        'Le bloqueur mobile d’un mouflage 3:1.',
        'الماسكة المتحرّكة في نظام سحب 3:1.',
      ),
    ],
    steps: [
      L(
        'Open the cam, put the rope in, and close the cam on it.',
        'Ouvrez la came, mettez la corde, refermez la came dessus.',
        'افتح الكامة، أدخل الحبل، وأغلق الكامة عليه.',
      ),
      L(
        'Clip it with a locking carabiner, then pull down to check it grips.',
        'Mousquetonnez-le avec un mousqueton à verrouillage, puis tirez vers le bas pour vérifier qu’il bloque.',
        'علّقه بكارابين مقفل، ثم اسحب نزولًا لتتأكّد أنه يمسك.',
      ),
    ],
    check: [
      L(
        'The teeth are clean and sharp, the cam springs back by itself.',
        'Les dents sont propres et vives, la came revient seule.',
        'الأسنان نظيفة وحادّة، والكامة ترتدّ وحدها.',
      ),
      MAKER,
    ],
    never: [
      L(
        'Never let it take a fall: a shock load can strip the rope’s sheath.',
        'Ne lui faites jamais prendre une chute : un choc peut déchirer la gaine de la corde.',
        'لا تجعله يتلقّى سقوطًا أبدًا: الصدمة قد تمزّق غلاف الحبل.',
      ),
      L(
        'Never to lower with, and never on a steel cable.',
        'Jamais pour descendre, et jamais sur un câble acier.',
        'لا يُستعمل أبدًا للإنزال، ولا على كابل فولاذي.',
      ),
    ],
    limits: [
      L(
        'Not a fall arrester: a fall onto it can tear the rope’s sheath.',
        'Ce n’est pas un antichute : une chute dessus peut déchirer la gaine de la corde.',
        'ليس مانع سقوط: السقوط عليه قد يمزّق غلاف الحبل.',
      ),
    ],
  },
  {
    id: 'gear-autobelay',
    group: 'tools',
    name: L(
      'Auto-belay',
      'Enrouleur (assureur automatique)',
      'جهاز التأمين الذاتي',
    ),
    use: L(
      'A device at the top of a climbing wall that takes the rope in as the climber goes up and lowers them slowly when they let go.',
      'Un appareil en haut d’un mur qui ravale la corde quand le grimpeur monte et le redescend doucement quand il lâche.',
      'جهاز في أعلى جدار التسلق يسحب الحبل مع صعود المتسلق ويُنزله ببطء حين يترك.',
    ),
    when: [
      L(
        'The climbing wall on a tower, with no staff belaying each climber.',
        'Le mur d’escalade sur une tour, sans moniteur pour assurer chaque grimpeur.',
        'جدار التسلق على البرج، دون مرشد يؤمّن كل متسلق.',
      ),
    ],
    steps: [
      L(
        'Before opening: check the device was inspected that day and its strap runs out and in smoothly.',
        'Avant l’ouverture : vérifiez que l’appareil a été contrôlé le jour même et que la sangle sort et rentre bien.',
        'قبل الافتتاح: تحقّق أن الجهاز فُحص في اليوم نفسه وأن الشريط يخرج ويعود بسلاسة.',
      ),
      L(
        'Clip its carabiner to the belay loop of the climber’s harness and lock it; a staff member checks.',
        'Mousquetonnez son mousqueton au pontet du baudrier du grimpeur et verrouillez ; un moniteur vérifie.',
        'علّق كارابينه بحلقة التأمين في حزام المتسلق وأقفله؛ ويتحقّق منه أحد العاملين.',
      ),
      L(
        'Climb in its line. To come down, let go and sit back, feet on the wall.',
        'Grimpez dans son axe. Pour redescendre, lâchez et asseyez-vous, pieds contre le mur.',
        'اصعد في خطه. للنزول، اترك واجلس إلى الخلف وقدماك على الجدار.',
      ),
      L(
        'At the bottom, unclip and clip the carabiner back on its holder by the wall.',
        'En bas, décrochez-vous et remettez le mousqueton sur son support près du mur.',
        'في الأسفل، افكك نفسك وأعد الكارابين إلى حامله بجانب الجدار.',
      ),
    ],
    check: [
      L(
        'Nobody climbs unclipped: many walls have a barrier at the start that opens only once the climber is clipped.',
        'Personne ne grimpe sans être relié : beaucoup de murs ont une barrière au départ qui ne s’ouvre qu’une fois le grimpeur mousquetonné.',
        'لا يصعد أحد دون أن يكون مربوطًا: في كثير من الجدران حاجز عند البداية لا يُفتح إلا بعد ربط المتسلق.',
      ),
      L(
        'The landing at the foot is clear.',
        'La zone d’arrivée au pied est dégagée.',
        'منطقة الهبوط عند القاعدة خالية.',
      ),
      MAKER,
    ],
    never: [
      L(
        'Never climb above it, or off to the side out of its line.',
        'Ne grimpez jamais au-dessus de lui, ni sur le côté hors de son axe.',
        'لا تصعد أبدًا فوقه، ولا جانبًا خارج خطه.',
      ),
      L(
        'Never let its strap fly back up empty; never two climbers on one.',
        'Ne laissez jamais la sangle remonter seule ; jamais deux grimpeurs sur un appareil.',
        'لا تدع الشريط يرتدّ صاعدًا فارغًا أبدًا؛ ولا متسلقين اثنين على جهاز واحد.',
      ),
    ],
    limits: [
      L(
        'It only works if the climber is clipped to it: the biggest risk is climbing without clipping in.',
        'Il ne marche que si le grimpeur y est relié : le plus grand risque est de grimper sans s’attacher.',
        'لا يعمل إلا إذا كان المتسلّق مربوطًا به: أكبر خطر هو التسلّق دون الربط.',
      ),
      L(
        'It has a weight range and a service interval set by its maker.',
        'Il a une plage de poids et des révisions fixées par son fabricant.',
        'له مدى أوزان وفترات صيانة يحدّدها صانعه.',
      ),
    ],
  },
  {
    id: 'gear-mats',
    group: 'tools',
    name: L('Crash mats', 'Tapis de réception', 'فرش الهبوط'),
    use: L(
      'Thick mats under a low bouldering wall, where climbers fall without a rope.',
      'Des tapis épais sous un mur de bloc bas, où l’on tombe sans corde.',
      'فرش سميكة تحت جدار بولدر منخفض، حيث يسقط المتسلقون دون حبل.',
    ),
    when: [
      L(
        'A bouldering wall for children by the reception.',
        'Un mur de bloc pour enfants près de l’accueil.',
        'جدار بولدر للأطفال قرب الاستقبال.',
      ),
    ],
    steps: [
      L(
        'Cover the whole fall zone in front of the wall and past its sides, mats touching, no gaps.',
        'Couvrez toute la zone de chute devant le mur et au-delà de ses côtés, tapis jointifs, sans trou.',
        'غطِّ منطقة السقوط كلها أمام الجدار وما بعد جانبيه، والفرش متلاصقة دون فراغات.',
      ),
      L(
        'Each morning, push them back together and look at the covers and the foam.',
        'Chaque matin, resserrez-les et regardez les housses et la mousse.',
        'كل صباح، أعِد ضمّها وافحص الأغطية والإسفنج.',
      ),
    ],
    check: [
      L(
        'No gaps, tears or flattened foam.',
        'Ni trou, ni déchirure, ni mousse tassée.',
        'لا فراغات ولا تمزّقات ولا إسفنج منضغط.',
      ),
    ],
    never: [
      L(
        'Never stand or sit on the mats under someone climbing.',
        'Ne restez jamais debout ou assis sur les tapis sous quelqu’un qui grimpe.',
        'لا تقف ولا تجلس أبدًا على الفرش تحت شخص يتسلّق.',
      ),
      L(
        'Mats don’t make a high wall safe: above 4.5 m a climber is on a rope or an auto-belay.',
        'Les tapis ne rendent pas sûr un mur haut : au-dessus de 4,5 m, on grimpe sur corde ou enrouleur.',
        'الفرش لا تجعل الجدار العالي آمنًا: فوق 4.5 م يكون المتسلق على حبل أو جهاز تأمين ذاتي.',
      ),
    ],
    limits: [
      L(
        'Mats soften a fall from bouldering height; they don’t make a higher fall safe.',
        'Les tapis amortissent une chute de hauteur de bloc ; ils ne rendent pas sûre une chute plus haute.',
        'البُسط تخفّف السقوط من ارتفاع البولدر؛ ولا تجعل السقوط الأعلى آمنًا.',
      ),
    ],
  },
  {
    id: 'gear-slings',
    group: 'tools',
    name: L(
      'Slings and trunk protectors',
      'Sangles et protège-troncs',
      'الأحزمة الحلقية وواقيات الجذوع',
    ),
    use: L(
      'Sewn loops of webbing to make an anchor round a palm or a beam; a protector under them saves the bark and the sling.',
      'Des anneaux de sangle cousus pour faire un ancrage autour d’un palmier ou d’une poutre ; un protège-tronc dessous préserve l’écorce et la sangle.',
      'حلقات شريط مخيطة لعمل نقطة تثبيت حول نخلة أو عارضة؛ والواقي تحتها يحمي اللحاء والحزام.',
    ),
    when: [
      L(
        'A rescue anchor round a palm, or a quick anchor for hauling material.',
        'Un ancrage de secours autour d’un palmier, ou un ancrage rapide pour hisser du matériel.',
        'نقطة تثبيت إنقاذ حول نخلة، أو نقطة سريعة لرفع المعدّات.',
      ),
    ],
    steps: [
      L(
        'Put the protector round the trunk first, then the sling over it.',
        'Placez d’abord le protège-tronc, puis la sangle par-dessus.',
        'ضع الواقي حول الجذع أولًا، ثم الحزام فوقه.',
      ),
      L(
        'Girth-hitch it, or wrap it and clip both ends (a basket), with a locking carabiner.',
        'Faites une tête d’alouette, ou entourez et mousquetonnez les deux bouts ensemble, avec un mousqueton à verrouillage.',
        'اربطه بعقدة الطوق، أو لفّه وعلّق طرفيه معًا، بكارابين مقفل.',
      ),
    ],
    check: [
      L(
        'Its label is readable and in date; no cuts, burns or fluff.',
        'Son étiquette est lisible et dans sa durée de vie ; ni coupure, ni brûlure, ni peluche.',
        'بطاقته مقروءة وضمن مدة صلاحيته؛ ولا قطوع ولا حروق ولا تنسيل.',
      ),
      RECORD,
    ],
    never: [
      L(
        'Never knot a sewn sling to shorten it: use a shorter one.',
        'Ne faites jamais de nœud dans une sangle cousue pour la raccourcir : prenez-en une plus courte.',
        'لا تربط عقدة في حزام مخيط لتقصيره أبدًا: استعمل حزامًا أقصر.',
      ),
      L(
        'Never round a sharp edge without padding.',
        'Jamais sur une arête vive sans protection.',
        'لا تلفّه أبدًا على حافة حادّة دون حماية.',
      ),
    ],
    limits: [
      L(
        'Weaker knotted or choked round something; Dyneema melts with rope running over it.',
        'Plus faible noué ou en tête d’alouette ; le Dyneema fond si une corde frotte dessus.',
        'أضعف إذا عُقد أو لُفّ خانقًا حول شيء؛ والداينيما تذوب إذا احتكّ بها حبل.',
      ),
    ],
  },
];
