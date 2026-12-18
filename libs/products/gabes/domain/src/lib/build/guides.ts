import type { Localized } from '../models';
import type { GuideApproval, PermitKind } from './models';

/**
 * Tool how-tos and permit checklists (ADR-0037). Plain, general practice:
 * no torque, no clip count, no distance is given here, because those come
 * from the maker's instructions for the exact product, which always win.
 * Every guide is a draft until the owner has read and approved it in that
 * language; the screen says so.
 */

const L = (en: string, fr: string, ar: string): Localized => ({ en, fr, ar });

export type GuideTopic =
  'height' | 'cable' | 'fixing' | 'wood' | 'steel' | 'palms';

export const GUIDE_TOPICS: readonly GuideTopic[] = [
  'height',
  'cable',
  'fixing',
  'wood',
  'steel',
  'palms',
];

export interface Guide {
  readonly id: string;
  readonly topic: GuideTopic;
  readonly title: Localized;
  readonly use: Localized;
  /** Protective gear to wear. */
  readonly wear: readonly Localized[];
  /** Before starting. */
  readonly before: readonly Localized[];
  readonly steps: readonly Localized[];
  readonly never: readonly Localized[];
}

const GLOVES = L('Work gloves', 'Gants de travail', 'قفازات عمل');
const GLASSES = L('Safety glasses', 'Lunettes de protection', 'نظارات واقية');
const BOOTS = L('Safety boots', 'Chaussures de sécurité', 'حذاء السلامة');
const EARS = L('Ear protection', 'Protection auditive', 'واقي الأذنين');
const HELMET = L('Helmet', 'Casque', 'خوذة');
const MAKER = L(
  "Read the maker's instructions for this exact product: they win over this guide.",
  'Lisez la notice du fabricant pour ce produit précis : elle prime sur ce guide.',
  'اقرأ تعليمات الصانع لهذا المنتج بالذات: هي المرجع قبل هذا الدليل.',
);

export const GUIDES: readonly Guide[] = [
  {
    id: 'guide-cable-cutting',
    topic: 'cable',
    title: L(
      'Cutting wire rope',
      'Couper un câble acier',
      'قص الكابل الفولاذي',
    ),
    use: L(
      'Cut a steel cable cleanly without it unravelling.',
      'Couper un câble acier proprement sans qu’il se détoronne.',
      'قص كابل فولاذي بشكل نظيف دون أن تنفك أسلاكه.',
    ),
    wear: [GLOVES, GLASSES],
    before: [
      MAKER,
      L(
        'Measure twice and mark the cut.',
        'Mesurez deux fois et marquez la coupe.',
        'قِس مرتين وعلّم مكان القص.',
      ),
    ],
    steps: [
      L(
        'Wrap tape tightly on both sides of the mark.',
        'Enroulez du ruban serré des deux côtés de la marque.',
        'لُفّ شريطًا لاصقًا بإحكام على جانبي العلامة.',
      ),
      L(
        'Hold the cable firmly so the cut end cannot whip.',
        'Tenez le câble fermement pour que le bout ne fouette pas.',
        'أمسك الكابل جيدًا حتى لا يرتد الطرف المقطوع.',
      ),
      L(
        'Cut through the middle of the tape with a cable cutter in one go.',
        'Coupez au milieu du ruban avec un coupe-câble, d’un seul coup.',
        'اقطع في وسط الشريط بقاطع الكابل دفعة واحدة.',
      ),
      L(
        'Check both ends: no loose wires. Note the length cut against the reel.',
        'Vérifiez les deux bouts : aucun fil lâche. Notez la longueur coupée sur la bobine.',
        'افحص الطرفين: لا أسلاك سائبة. سجّل الطول المقطوع من البكرة.',
      ),
    ],
    never: [
      L(
        'Never cut cable with a grinder without eye protection and a clear area.',
        'Ne coupez jamais à la meuleuse sans lunettes ni zone dégagée.',
        'لا تقطع الكابل بالجلاخة أبدًا دون نظارات وبدون إخلاء المكان.',
      ),
    ],
  },
  {
    id: 'guide-cable-inspection',
    topic: 'cable',
    title: L('Inspecting a cable', 'Inspecter un câble', 'فحص الكابل'),
    use: L(
      'Look for damage that takes a cable out of use.',
      'Repérer les dommages qui mettent un câble hors service.',
      'البحث عن الأضرار التي تُخرج الكابل من الخدمة.',
    ),
    wear: [GLOVES],
    before: [
      MAKER,
      L(
        'Use the discard criteria from the maker or the course designer.',
        'Utilisez les critères de rebut du fabricant ou du concepteur.',
        'استعمل معايير الاستبعاد من الصانع أو مصمم المسار.',
      ),
    ],
    steps: [
      L(
        'Run a rag along the cable slowly: it snags on broken wires.',
        'Passez lentement un chiffon le long du câble : il accroche aux fils cassés.',
        'مرّر قطعة قماش ببطء على الكابل: تعلق بالأسلاك المكسورة.',
      ),
      L(
        'Look for kinks, crushing, bird-caging, rust and heat marks.',
        'Cherchez coques, écrasements, cages d’oiseau, rouille et traces de chaleur.',
        'ابحث عن الالتواء والسحق والانتفاخ والصدأ وآثار الحرارة.',
      ),
      L(
        'Check terminations: clips, thimbles, ferrules and where the cable meets them.',
        'Contrôlez les terminaisons : serre-câbles, cosses, manchons et leur entrée.',
        'افحص النهايات: المشابك والحلقات والجلب ومكان دخول الكابل فيها.',
      ),
      L(
        'Record what you found, with a photo, in the log.',
        'Notez ce que vous trouvez, avec une photo, dans le journal.',
        'سجّل ما وجدته مع صورة في السجل.',
      ),
    ],
    never: [
      L(
        'Never keep a cable in use when in doubt: mark it and take it out.',
        'Au moindre doute, ne gardez pas le câble en service : marquez-le et retirez-le.',
        'عند الشك لا تُبقِ الكابل في الخدمة: علّمه وأخرجه.',
      ),
    ],
  },
  {
    id: 'guide-wire-rope-clips',
    topic: 'cable',
    title: L(
      'Fitting wire rope clips',
      'Poser des serre-câbles',
      'تركيب مشابك الكابل',
    ),
    use: L(
      'Make an eye at the end of a cable with clips and a thimble.',
      'Faire une boucle en bout de câble avec serre-câbles et cosse.',
      'صنع عروة في طرف الكابل بالمشابك والحلقة.',
    ),
    wear: [GLOVES, GLASSES],
    before: [
      MAKER,
      L(
        'Take the number of clips, the turn-back and the torque from the maker’s table for this diameter.',
        'Prenez le nombre de serre-câbles, le retour et le couple dans le tableau du fabricant pour ce diamètre.',
        'خذ عدد المشابك وطول الثني وعزم الشد من جدول الصانع لهذا القطر.',
      ),
    ],
    steps: [
      L(
        'Fit the thimble and turn the cable back by the maker’s length.',
        'Placez la cosse et repliez le câble de la longueur du fabricant.',
        'ركّب الحلقة واثنِ الكابل بالطول الذي يحدده الصانع.',
      ),
      L(
        'Saddle on the live (loaded) side, U-bolt on the dead end: "never saddle a dead horse".',
        'Étrier côté brin tendu, U côté brin mort.',
        'ضع القاعدة على الجهة المحمّلة والحرف U على الطرف الحر.',
      ),
      L(
        'Place the first clip next to the thimble, the last near the tail, the others evenly between. The clip calculator lays them out.',
        'Premier serre-câble près de la cosse, le dernier près du bout, les autres à intervalles égaux. Le calculateur les place.',
        'المشبك الأول قرب الحلقة والأخير قرب الطرف والبقية بمسافات متساوية. الحاسبة تحدد المواضع.',
      ),
      L(
        'Tighten each nut evenly with a torque wrench to the maker’s value.',
        'Serrez chaque écrou régulièrement à la clé dynamométrique, à la valeur du fabricant.',
        'شُدّ كل صامولة بالتساوي بمفتاح العزم حسب قيمة الصانع.',
      ),
      L(
        'Load the cable, then re-tighten to the same value.',
        'Mettez le câble en charge, puis resserrez à la même valeur.',
        'حمّل الكابل ثم أعد الشد بنفس القيمة.',
      ),
    ],
    never: [
      L(
        'Never mix clip sizes, or reuse clips that were deformed.',
        'Ne mélangez jamais les tailles, ne réutilisez pas un serre-câble déformé.',
        'لا تخلط مقاسات المشابك ولا تُعِد استعمال مشبك مشوّه.',
      ),
    ],
  },
  {
    id: 'guide-tensioning',
    topic: 'cable',
    title: L('Tensioning a cable', 'Tendre un câble', 'شد الكابل'),
    use: L(
      'Bring a cable to the pre-tension from the cable calculator.',
      'Amener un câble à la pré-tension du calculateur.',
      'إيصال الكابل إلى الشد المسبق الذي تعطيه الحاسبة.',
    ),
    wear: [GLOVES, GLASSES, HELMET],
    before: [
      MAKER,
      L(
        'Both anchors are ready, and palms on the line are signed off.',
        'Les deux ancrages sont prêts et les palmiers de la ligne sont validés.',
        'المرساتان جاهزتان والنخيل على الخط معتمد.',
      ),
      L(
        'Nobody stands in line with the cable or under it.',
        'Personne dans l’axe du câble ni dessous.',
        'لا أحد يقف على امتداد الكابل أو تحته.',
      ),
    ],
    steps: [
      L(
        'Fit the dynamometer in line with the puller.',
        'Montez le dynamomètre dans l’axe du tire-câble.',
        'ركّب مقياس القوة على خط واحد مع الساحبة.',
      ),
      L(
        'Pull slowly, watching the reading and both anchors.',
        'Tirez lentement en surveillant la lecture et les deux ancrages.',
        'اسحب ببطء مع مراقبة القراءة والمرساتين.',
      ),
      L(
        'Stop at the calculated pre-tension; lock with the turnbuckle.',
        'Arrêtez à la pré-tension calculée ; bloquez au tendeur.',
        'توقف عند الشد المحسوب وثبّت بالمشدّ.',
      ),
      L(
        'Measure the sag and record it with the reading.',
        'Mesurez la flèche et notez-la avec la lecture.',
        'قِس التدلي وسجّله مع القراءة.',
      ),
    ],
    never: [
      L(
        'Never pull past the calculated value to "be sure": more tension means more load on the palms.',
        'Ne tirez jamais au-delà « pour être sûr » : plus de tension, plus de charge sur les palmiers.',
        'لا تتجاوز القيمة المحسوبة "للاحتياط": شد أكبر يعني حملًا أكبر على النخيل.',
      ),
    ],
  },
  {
    id: 'guide-circular-saw',
    topic: 'wood',
    title: L('Circular saw', 'Scie circulaire', 'المنشار الدائري'),
    use: L(
      'Straight cuts in planks and beams.',
      'Coupes droites dans planches et poutres.',
      'قص مستقيم في الألواح والعوارض.',
    ),
    wear: [GLASSES, EARS, BOOTS],
    before: [
      MAKER,
      L(
        'Check the guard springs back and the blade is sharp and the right way round.',
        'Vérifiez que le carter revient et que la lame est affûtée et dans le bon sens.',
        'تأكد أن الواقي يعود لمكانه وأن الشفرة حادة ومركّبة بالاتجاه الصحيح.',
      ),
      L(
        'Clamp the work; support both sides of the cut.',
        'Bridez la pièce ; soutenez les deux côtés.',
        'ثبّت القطعة وادعم جانبي القص.',
      ),
    ],
    steps: [
      L(
        'Set the blade depth just below the wood.',
        'Réglez la profondeur juste sous le bois.',
        'اضبط عمق الشفرة أسفل الخشب بقليل.',
      ),
      L(
        'Let the saw reach full speed before touching the wood.',
        'Laissez la scie prendre sa vitesse avant de toucher le bois.',
        'دع المنشار يصل لسرعته الكاملة قبل لمس الخشب.',
      ),
      L(
        'Push steadily; stand to the side of the blade line.',
        'Avancez régulièrement ; tenez-vous à côté de l’axe de la lame.',
        'ادفع بثبات وقف بجانب خط الشفرة.',
      ),
      L(
        'Wait for the blade to stop before lifting.',
        'Attendez l’arrêt de la lame avant de relever.',
        'انتظر توقف الشفرة قبل رفع المنشار.',
      ),
    ],
    never: [
      L(
        'Never pin the guard open.',
        'Ne bloquez jamais le carter ouvert.',
        'لا تثبّت الواقي مفتوحًا أبدًا.',
      ),
      L(
        'Never cut with the wood resting on your leg or hand.',
        'Ne coupez jamais une pièce posée sur votre jambe ou main.',
        'لا تقطع أبدًا والخشب على ساقك أو يدك.',
      ),
    ],
  },
  {
    id: 'guide-timber-treatment',
    topic: 'wood',
    title: L(
      'Treating cut timber',
      'Traiter le bois coupé',
      'معالجة الخشب المقطوع',
    ),
    use: L(
      'Protect cut ends and holes of treated timber.',
      'Protéger les coupes et perçages du bois traité.',
      'حماية أطراف القص والثقوب في الخشب المعالج.',
    ),
    wear: [GLOVES, GLASSES],
    before: [
      MAKER,
      L(
        'Read the product’s safety sheet; work in open air.',
        'Lisez la fiche de sécurité du produit ; travaillez à l’air libre.',
        'اقرأ ورقة سلامة المنتج واعمل في الهواء الطلق.',
      ),
    ],
    steps: [
      L(
        'Brush off dust from the cut.',
        'Brossez la sciure de la coupe.',
        'أزل نشارة الخشب عن القص.',
      ),
      L(
        'Apply the end-grain treatment generously, coats as the maker says.',
        'Appliquez le traitement de bout généreusement, en couches selon le fabricant.',
        'ضع مادة المعالجة بسخاء على المقطع بعدد الطبقات الذي يحدده الصانع.',
      ),
      L(
        'Let it dry before fitting.',
        'Laissez sécher avant la pose.',
        'اتركه يجف قبل التركيب.',
      ),
    ],
    never: [
      L(
        'Never burn treated offcuts.',
        'Ne brûlez jamais les chutes traitées.',
        'لا تحرق بقايا الخشب المعالج أبدًا.',
      ),
    ],
  },
  {
    id: 'guide-palm-wrap',
    topic: 'palms',
    title: L(
      'Protecting a palm trunk',
      'Protéger un tronc de palmier',
      'حماية جذع النخلة',
    ),
    use: L(
      'Fit attachments on a palm without cutting into the trunk.',
      'Fixer sur un palmier sans entailler le tronc.',
      'تثبيت التجهيزات على النخلة دون جرح الجذع.',
    ),
    wear: [GLOVES, HELMET],
    before: [
      L(
        'A palm carries nothing until it is signed off in the app.',
        'Un palmier ne porte rien tant qu’il n’est pas validé dans l’application.',
        'لا تحمل النخلة شيئًا قبل اعتمادها في التطبيق.',
      ),
      L(
        'Follow the course designer’s attachment detail.',
        'Suivez le détail de fixation du concepteur.',
        'اتبع تفاصيل التثبيت من مصمم المسار.',
      ),
    ],
    steps: [
      L(
        'Fit protection battens all round the trunk under any cable or band.',
        'Posez des liteaux de protection tout autour du tronc sous tout câble ou sangle.',
        'ضع ألواح الحماية حول الجذع كله تحت أي كابل أو حزام.',
      ),
      L(
        'Spread the load over the widest band the detail allows.',
        'Répartissez la charge sur la plus large bande permise.',
        'وزّع الحمل على أعرض حزام تسمح به التفاصيل.',
      ),
      L(
        'Photograph the trunk before and after, and log it on the palm.',
        'Photographiez le tronc avant et après, et notez-le sur le palmier.',
        'صوّر الجذع قبل وبعد وسجّل ذلك في صفحة النخلة.',
      ),
    ],
    never: [
      L(
        'Never drill or nail into a palm unless the signed-off detail says so.',
        'Ne percez ni ne clouez jamais un palmier sauf si le détail validé le prévoit.',
        'لا تثقب النخلة ولا تدق فيها مسامير إلا إذا نصّت التفاصيل المعتمدة على ذلك.',
      ),
      L(
        'Never climb a palm with a dead or thin crown.',
        'Ne grimpez jamais sur un palmier à couronne morte ou clairsemée.',
        'لا تتسلق نخلة تاجها ميت أو ضعيف.',
      ),
    ],
  },
  {
    id: 'guide-stick-welding',
    topic: 'steel',
    title: L('Stick welding', 'Soudure à l’électrode', 'اللحام بالقطب'),
    use: L(
      'Weld steel plates and sections with coated electrodes.',
      'Souder tôles et profilés à l’électrode enrobée.',
      'لحام الصفائح والمقاطع الفولاذية بالأقطاب المغلفة.',
    ),
    wear: [
      L(
        'Welding helmet with the right shade',
        'Masque de soudure à la bonne teinte',
        'قناع لحام بدرجة التعتيم المناسبة',
      ),
      L(
        'Leather gloves and apron, no synthetics',
        'Gants et tablier en cuir, pas de synthétique',
        'قفازات ومريلة جلدية، لا ملابس صناعية',
      ),
      BOOTS,
    ],
    before: [
      MAKER,
      L(
        'A hot-work permit is open for this place.',
        'Un permis de feu est ouvert pour ce lieu.',
        'تصريح أعمال ساخنة مفتوح لهذا المكان.',
      ),
      L(
        'Dry electrodes, a clean earth close to the weld, cables not damaged.',
        'Électrodes sèches, masse propre près de la soudure, câbles intacts.',
        'أقطاب جافة، أرضي نظيف قرب اللحام، كابلات سليمة.',
      ),
    ],
    steps: [
      L(
        'Set the current from the electrode box for its diameter.',
        'Réglez l’intensité selon la boîte d’électrodes pour ce diamètre.',
        'اضبط التيار حسب علبة الأقطاب لهذا القطر.',
      ),
      L(
        'Clean the joint to bare metal.',
        'Nettoyez le joint jusqu’au métal nu.',
        'نظّف الوصلة حتى يظهر المعدن.',
      ),
      L(
        'Tack both ends, check alignment, then run the weld.',
        'Pointez les deux bouts, vérifiez l’alignement, puis soudez.',
        'نقّط الطرفين وتأكد من الاستقامة ثم أكمل اللحام.',
      ),
      L(
        'Chip the slag with glasses on; inspect for cracks and holes.',
        'Piquez le laitier avec lunettes ; cherchez fissures et soufflures.',
        'أزل الخبث مع لبس النظارات وافحص الشقوق والثقوب.',
      ),
      L(
        'Stay for the fire watch after the last weld.',
        'Restez pour la surveillance incendie après la dernière soudure.',
        'ابقَ لمراقبة الحريق بعد آخر لحام.',
      ),
    ],
    never: [
      L(
        'Never weld near dry palm fronds, fuel or gas.',
        'Ne soudez jamais près de palmes sèches, carburant ou gaz.',
        'لا تلحم أبدًا قرب سعف يابس أو وقود أو غاز.',
      ),
      L(
        'Never look at the arc without a helmet.',
        'Ne regardez jamais l’arc sans masque.',
        'لا تنظر إلى القوس دون قناع أبدًا.',
      ),
    ],
  },
  {
    id: 'guide-angle-grinder',
    topic: 'steel',
    title: L('Angle grinder', 'Meuleuse d’angle', 'الجلاخة الزاوية'),
    use: L(
      'Cut and grind steel.',
      'Couper et meuler l’acier.',
      'قص وجلخ الفولاذ.',
    ),
    wear: [
      GLASSES,
      L('Face shield', 'Écran facial', 'واقي الوجه'),
      EARS,
      GLOVES,
    ],
    before: [
      MAKER,
      L(
        'The disc’s speed rating is above the grinder’s; disc not chipped; guard fitted.',
        'La vitesse du disque dépasse celle de la meuleuse ; disque intact ; carter monté.',
        'سرعة القرص أعلى من سرعة الجلاخة، والقرص سليم، والواقي مركّب.',
      ),
      L(
        'Sparks fall on nothing that burns.',
        'Les étincelles ne tombent sur rien d’inflammable.',
        'الشرر لا يسقط على شيء قابل للاشتعال.',
      ),
    ],
    steps: [
      L(
        'Hold with both hands, side handle fitted.',
        'Tenez à deux mains, poignée latérale montée.',
        'أمسكها باليدين مع تركيب المقبض الجانبي.',
      ),
      L(
        'Start it away from the work; let it reach speed.',
        'Démarrez hors de la pièce ; laissez monter la vitesse.',
        'شغّلها بعيدًا عن القطعة ودعها تصل لسرعتها.',
      ),
      L(
        'Cut with the disc turning away from you; don’t force it.',
        'Coupez avec le disque tournant vers l’extérieur ; ne forcez pas.',
        'اقطع والقرص يدور بعيدًا عنك ولا تضغط بقوة.',
      ),
    ],
    never: [
      L(
        'Never remove the guard.',
        'Ne retirez jamais le carter.',
        'لا تنزع الواقي أبدًا.',
      ),
      L(
        'Never grind with a cutting disc’s side.',
        'Ne meulez jamais avec le flanc d’un disque à tronçonner.',
        'لا تجلخ أبدًا بجانب قرص القص.',
      ),
    ],
  },
  {
    id: 'guide-harness',
    topic: 'height',
    title: L('Working at height', 'Travail en hauteur', 'العمل على ارتفاع'),
    use: L(
      'Put on and use a harness and lanyard while building.',
      'Mettre et utiliser harnais et longe pendant la construction.',
      'لبس واستعمال الحزام والحبل أثناء البناء.',
    ),
    wear: [HELMET, GLOVES, BOOTS],
    before: [
      MAKER,
      L(
        'A height permit is open.',
        'Un permis de travail en hauteur est ouvert.',
        'تصريح العمل على ارتفاع مفتوح.',
      ),
      L(
        'Check the harness, lanyard and connectors: stitching, webbing, gates. Nothing past its date.',
        'Contrôlez harnais, longe et connecteurs : coutures, sangles, doigts. Rien de périmé.',
        'افحص الحزام والحبل والوصلات: الخياطة والأشرطة والبوابات. لا شيء منتهي الصلاحية.',
      ),
      L(
        'Someone stays on the ground who can reach and lower you.',
        'Quelqu’un reste au sol et peut vous atteindre et vous descendre.',
        'شخص يبقى على الأرض ويستطيع الوصول إليك وإنزالك.',
      ),
    ],
    steps: [
      L(
        'Fit the harness snug; buckles as the maker shows.',
        'Ajustez le harnais ; boucles comme le montre le fabricant.',
        'اضبط الحزام جيدًا والأبازيم كما يبين الصانع.',
      ),
      L(
        'Clip to an anchor above you before leaving the ground.',
        'Mousquetonnez un ancrage au-dessus de vous avant de quitter le sol.',
        'اربط نفسك بمرساة فوقك قبل مغادرة الأرض.',
      ),
      L(
        'Move with one connector always clipped.',
        'Déplacez-vous avec toujours un connecteur clippé.',
        'تحرّك ووصلة واحدة على الأقل مربوطة دائمًا.',
      ),
      L(
        'Tie tools to you or the structure.',
        'Attachez les outils à vous ou à la structure.',
        'اربط الأدوات بك أو بالهيكل.',
      ),
    ],
    never: [
      L(
        'Never clip to a palm or cable that is not signed off.',
        'Ne vous attachez jamais à un palmier ou câble non validé.',
        'لا ترتبط أبدًا بنخلة أو كابل غير معتمد.',
      ),
      L(
        'Never work at height alone.',
        'Ne travaillez jamais seul en hauteur.',
        'لا تعمل على ارتفاع وحدك أبدًا.',
      ),
    ],
  },
  {
    id: 'guide-pull-test',
    topic: 'palms',
    title: L(
      'Pull test on a palm',
      'Essai de traction sur un palmier',
      'اختبار السحب على النخلة',
    ),
    use: L(
      'Record how a palm tilts under a measured pull, as evidence for its assessment.',
      'Enregistrer comment un palmier s’incline sous une traction mesurée, comme élément de son évaluation.',
      'تسجيل ميل النخلة تحت سحب مُقاس كدليل لتقييمها.',
    ),
    wear: [HELMET, GLOVES, GLASSES],
    before: [
      L(
        'Done with, or as agreed with, the person who will assess the palm.',
        'À faire avec la personne qui évaluera le palmier, ou selon son accord.',
        'يُجرى مع الشخص الذي سيقيّم النخلة أو بموافقته.',
      ),
      L(
        'The maximum pull is theirs to set, below the cable’s planned load.',
        'La traction maximale est fixée par eux, sous la charge prévue du câble.',
        'هو من يحدد أقصى سحب، دون الحمل المخطط للكابل.',
      ),
      L(
        'Clear the fall zone of the palm in every direction.',
        'Dégagez la zone de chute du palmier dans toutes les directions.',
        'أخلِ منطقة سقوط النخلة في كل الاتجاهات.',
      ),
    ],
    steps: [
      L(
        'Pull at the attachment height, in the cable’s direction, through the dynamometer.',
        'Tirez à la hauteur de fixation, dans la direction du câble, via le dynamomètre.',
        'اسحب من ارتفاع التثبيت في اتجاه الكابل عبر مقياس القوة.',
      ),
      L(
        'Put the phone on the trunk with the inclinometer at zero.',
        'Posez le téléphone sur le tronc, inclinomètre à zéro.',
        'ضع الهاتف على الجذع ومقياس الميل على الصفر.',
      ),
      L(
        'Increase the pull in steps; at each, note pull and tilt.',
        'Augmentez par paliers ; à chacun, notez traction et inclinaison.',
        'زِد السحب على مراحل وسجّل عند كل مرحلة السحب والميل.',
      ),
      L(
        'Release and check the trunk comes back; note any crack or root movement.',
        'Relâchez et vérifiez le retour du tronc ; notez fissure ou mouvement des racines.',
        'أرخِ السحب وتأكد من عودة الجذع وسجّل أي شق أو حركة في الجذور.',
      ),
    ],
    never: [
      L(
        'Never treat a pull test alone as a sign-off.',
        'Un essai de traction seul n’est jamais une validation.',
        'اختبار السحب وحده ليس اعتمادًا أبدًا.',
      ),
    ],
  },
  {
    id: 'guide-ppe-check',
    topic: 'height',
    title: L(
      'Checking harness and lanyard before use',
      'Contrôler harnais et longe avant usage',
      'فحص الحزام والحبل قبل الاستعمال',
    ),
    use: L(
      'The look-and-feel check each person does on their own gear, every time.',
      'Le contrôle visuel et tactile que chacun fait sur son matériel, à chaque fois.',
      'الفحص بالنظر واللمس الذي يقوم به كل شخص لمعداته في كل مرة.',
    ),
    wear: [],
    before: [
      MAKER,
      L(
        'Each harness, lanyard and connector has its own record: when it came, and its last check by a competent person.',
        'Chaque harnais, longe et connecteur a sa fiche : date d’arrivée et dernier contrôle par une personne compétente.',
        'لكل حزام وحبل ووصلة سجلّه: تاريخ وصوله وآخر فحص من شخص مختص.',
      ),
    ],
    steps: [
      L(
        'Webbing: run it through your hands. No cuts, burns, fraying, hard or shiny spots, paint or chemicals.',
        'Sangles : passez-les entre vos mains. Ni coupure, brûlure, effilochage, zone dure ou brillante, peinture ou produit.',
        'الأشرطة: مرّرها بين يديك. لا قطع ولا حرق ولا تنسّل ولا مواضع صلبة أو لامعة ولا طلاء أو مواد كيميائية.',
      ),
      L(
        'Stitching: every seam whole, no pulled or broken threads.',
        'Coutures : toutes entières, aucun fil tiré ou cassé.',
        'الخياطة: كل الدروز سليمة، لا خيوط مشدودة أو مقطوعة.',
      ),
      L(
        'Buckles and rings: no cracks, rust or bending; buckles close and hold.',
        'Boucles et anneaux : ni fissure, rouille ou déformation ; les boucles ferment et tiennent.',
        'الأبازيم والحلقات: لا شقوق ولا صدأ ولا انحناء، والأبازيم تُغلق وتثبت.',
      ),
      L(
        'Connectors: the gate closes by itself and locks; nothing sticks.',
        'Connecteurs : le doigt se referme seul et se verrouille ; rien ne colle.',
        'الوصلات: البوابة تُغلق وحدها وتُقفل، ولا شيء يعلق.',
      ),
      L(
        'Energy absorber: its cover is whole and has not been opened.',
        'Absorbeur d’énergie : sa housse est entière et n’a pas été ouverte.',
        'ماصّ الصدمات: غطاؤه سليم ولم يُفتح.',
      ),
    ],
    never: [
      L(
        'Never use gear that has held a fall: take it out of use and label it.',
        'N’utilisez jamais un matériel qui a arrêté une chute : retirez-le et étiquetez-le.',
        'لا تستعمل أبدًا معدات أوقفت سقوطًا: أخرجها من الاستعمال وضع عليها علامة.',
      ),
      L(
        'If in doubt, it does not go up.',
        'Dans le doute, il ne monte pas.',
        'عند الشك، لا تصعد بها.',
      ),
    ],
  },
  {
    id: 'guide-ladder',
    topic: 'height',
    title: L('Using a ladder', 'Utiliser une échelle', 'استعمال السلّم'),
    use: L(
      'Short climbs and access, not a place to work from for long.',
      'Accès et montées courtes, pas un poste de travail prolongé.',
      'للصعود القصير والوصول، لا للعمل عليه مدة طويلة.',
    ),
    wear: [HELMET, BOOTS],
    before: [
      MAKER,
      L(
        'Check the rungs, feet and locks; no bends or cracks.',
        'Contrôlez barreaux, pieds et verrous ; ni pliure ni fissure.',
        'افحص الدرجات والأرجل والأقفال: لا انحناء ولا شقوق.',
      ),
      L(
        'Firm, level ground; sand is soft: use a board under the feet.',
        'Sol ferme et plat ; le sable est mou : mettez une planche sous les pieds.',
        'أرض صلبة ومستوية؛ الرمل لين: ضع لوحًا تحت الأرجل.',
      ),
    ],
    steps: [
      L(
        'Set it at the angle the maker marks, and tie the top or have it footed.',
        'Placez-la à l’angle marqué par le fabricant ; attachez le haut ou faites-la tenir au pied.',
        'ضعه بالزاوية التي يحددها الصانع، واربط أعلاه أو اجعل أحدًا يثبّته من الأسفل.',
      ),
      L(
        'Face the ladder; keep three points of contact.',
        'Face à l’échelle ; gardez trois points d’appui.',
        'واجه السلّم وحافظ على ثلاث نقاط تماس.',
      ),
      L(
        'Carry tools in a belt or bag, not in your hands.',
        'Portez les outils à la ceinture ou dans un sac, pas à la main.',
        'احمل الأدوات في حزام أو حقيبة، لا في يديك.',
      ),
    ],
    never: [
      L(
        'Never lean out: move the ladder instead.',
        'Ne vous penchez jamais : déplacez plutôt l’échelle.',
        'لا تمِل جانبًا أبدًا: حرّك السلّم بدلًا من ذلك.',
      ),
      L(
        'Never lean a ladder on a cable or a palm frond.',
        'N’appuyez jamais une échelle sur un câble ou une palme.',
        'لا تُسند السلّم أبدًا على كابل أو سعفة.',
      ),
    ],
  },
  {
    id: 'guide-rescue',
    topic: 'height',
    title: L('Rescue from height', 'Secours en hauteur', 'الإنقاذ من الارتفاع'),
    use: L(
      'What to do when someone is hanging in their harness. Plan it before anyone goes up.',
      'Que faire quand quelqu’un est suspendu dans son harnais. À prévoir avant que quiconque monte.',
      'ماذا تفعل إذا عَلِق شخص في حزامه. خطّط لذلك قبل أن يصعد أحد.',
    ),
    wear: [HELMET, GLOVES],
    before: [
      L(
        'A rescue kit is at the work, and someone on the ground is trained to use it.',
        'Un kit de secours est sur place, et une personne au sol est formée à l’utiliser.',
        'عُدّة إنقاذ في موقع العمل، وشخص على الأرض مدرّب على استعمالها.',
      ),
      L(
        'Everyone knows the emergency numbers and the site’s address: see Emergency.',
        'Tout le monde connaît les numéros d’urgence et l’adresse du site : voir Urgence.',
        'الجميع يعرف أرقام الطوارئ وعنوان الموقع: انظر الطوارئ.',
      ),
      L(
        'Practise the rescue on the ground before the build starts.',
        'Entraînez-vous au secours au sol avant le début du chantier.',
        'تدرّبوا على الإنقاذ على الأرض قبل بدء البناء.',
      ),
    ],
    steps: [
      L(
        'Shout for help and call the emergency number at once.',
        'Appelez à l’aide et composez tout de suite le numéro d’urgence.',
        'اطلب النجدة واتصل برقم الطوارئ فورًا.',
      ),
      L(
        'Hanging still in a harness becomes dangerous within minutes: get them down fast.',
        'Rester suspendu immobile devient dangereux en quelques minutes : descendez la personne vite.',
        'البقاء معلّقًا بلا حركة في الحزام يصبح خطيرًا خلال دقائق: أنزِل الشخص بسرعة.',
      ),
      L(
        'If they are awake, tell them to move their legs or stand in a foot loop while you reach them.',
        'S’il est conscient, dites-lui de bouger les jambes ou de se tenir dans une boucle de pied en attendant.',
        'إن كان واعيًا، اطلب منه تحريك ساقيه أو الوقوف في حلقة قدم ريثما تصل إليه.',
      ),
      L(
        'Lower them with the rescue kit as you practised; never climb up without your own anchor.',
        'Descendez-le avec le kit comme à l’entraînement ; ne montez jamais sans votre propre ancrage.',
        'أنزِله بعُدّة الإنقاذ كما تدرّبت، ولا تصعد أبدًا دون مرساتك الخاصة.',
      ),
      L(
        'Once down, treat them as any casualty and follow your first aid training until help arrives.',
        'Une fois au sol, traitez-le comme toute victime et suivez votre formation aux premiers secours jusqu’à l’arrivée des secours.',
        'بعد إنزاله، عامله كأي مصاب واتبع تدريبك في الإسعافات الأولية حتى وصول المساعدة.',
      ),
    ],
    never: [
      L(
        'Never start work at height without a rescue plan and the kit there.',
        'Ne commencez jamais un travail en hauteur sans plan de secours ni kit sur place.',
        'لا تبدأ العمل على ارتفاع أبدًا دون خطة إنقاذ والعُدّة في المكان.',
      ),
    ],
  },
  {
    id: 'guide-cable-puller',
    topic: 'cable',
    title: L(
      'Using a cable puller',
      'Utiliser un tire-câble',
      'استعمال ساحبة الكابل',
    ),
    use: L(
      'Pull a cable or a load with a ratchet puller (come-along) or a lever hoist.',
      'Tirer un câble ou une charge avec un tire-câble à cliquet ou un palan à levier.',
      'سحب كابل أو حمل بساحبة ذات سقاطة أو رافعة بذراع.',
    ),
    wear: [GLOVES, GLASSES, HELMET],
    before: [
      MAKER,
      L(
        'Its rated load, from its plate, is above the pull you plan.',
        'Sa charge nominale, sur sa plaque, dépasse la traction prévue.',
        'حمله المقرر، المكتوب على لوحته، أكبر من السحب المخطط.',
      ),
      L(
        'Check its own cable, hooks and latches; no kinks or broken wires.',
        'Contrôlez son câble, ses crochets et linguets ; ni coque ni fil cassé.',
        'افحص كابله وخطاطيفه ومزالجه: لا التواء ولا أسلاك مقطوعة.',
      ),
      L(
        'Anchor it to a point rated for the pull, never to an unchecked palm.',
        'Ancrez-le à un point prévu pour la traction, jamais à un palmier non validé.',
        'ثبّتها بنقطة تتحمل السحب، لا بنخلة غير معتمدة أبدًا.',
      ),
    ],
    steps: [
      L(
        'Pull through a dynamometer to know the force.',
        'Tirez à travers un dynamomètre pour connaître la force.',
        'اسحب عبر مقياس القوة لتعرف مقدارها.',
      ),
      L(
        'Work the handle in steady strokes; stand to the side of the line.',
        'Actionnez le levier par coups réguliers ; tenez-vous sur le côté de la ligne.',
        'حرّك الذراع بضربات منتظمة وقف جانب خط الكابل.',
      ),
      L(
        'Release slowly in the order the maker shows, one notch at a time.',
        'Relâchez lentement dans l’ordre indiqué, un cran à la fois.',
        'أرخِ ببطء بالترتيب الذي يبيّنه الصانع، سنًّا واحدًا في كل مرة.',
      ),
    ],
    never: [
      L(
        'Never lengthen the handle with a pipe.',
        'Ne rallongez jamais le levier avec un tube.',
        'لا تُطِل الذراع بأنبوب أبدًا.',
      ),
      L(
        'Never stand in line with a cable under tension.',
        'Ne vous tenez jamais dans l’axe d’un câble tendu.',
        'لا تقف أبدًا على امتداد كابل مشدود.',
      ),
    ],
  },
  {
    id: 'guide-torque-wrench',
    topic: 'fixing',
    title: L(
      'Using a torque wrench',
      'Utiliser une clé dynamométrique',
      'استعمال مفتاح العزم',
    ),
    use: L(
      'Tighten bolts and clip nuts to the torque the maker gives.',
      'Serrer boulons et écrous de serre-câbles au couple donné par le fabricant.',
      'شدّ البراغي وصواميل المشابك بالعزم الذي يحدده الصانع.',
    ),
    wear: [GLOVES],
    before: [
      MAKER,
      L(
        'The torque comes from the datasheet of the exact bolt or clip.',
        'Le couple vient de la fiche du boulon ou serre-câble précis.',
        'قيمة العزم من ورقة بيانات البرغي أو المشبك بالذات.',
      ),
      L(
        'The wrench is within its calibration date.',
        'La clé est dans sa date d’étalonnage.',
        'المفتاح ضمن تاريخ معايرته.',
      ),
    ],
    steps: [
      L(
        'Set the torque on the scale and lock it.',
        'Réglez le couple sur l’échelle et verrouillez.',
        'اضبط العزم على التدريج وأقفله.',
      ),
      L(
        'Pull smoothly on the handle grip until it clicks, then stop.',
        'Tirez doucement sur la poignée jusqu’au déclic, puis arrêtez.',
        'اسحب المقبض بسلاسة حتى تسمع النقرة ثم توقّف.',
      ),
      L(
        'Tighten clip nuts in turns, side to side.',
        'Serrez les écrous des serre-câbles en alternant.',
        'شدّ صواميل المشابك بالتناوب من جانب لآخر.',
      ),
      L(
        'Set it back to its lowest mark when done.',
        'Remettez-la au plus bas après usage.',
        'أعِده إلى أدنى قيمة بعد الانتهاء.',
      ),
    ],
    never: [
      L(
        'Never use it to loosen bolts.',
        'Ne l’utilisez jamais pour desserrer.',
        'لا تستعمله أبدًا لفك البراغي.',
      ),
    ],
  },
  {
    id: 'guide-chemical-anchor',
    topic: 'fixing',
    title: L(
      'Setting a chemical anchor',
      'Poser un scellement chimique',
      'تثبيت مرساة كيميائية',
    ),
    use: L(
      'Fix a threaded rod in concrete or stone with resin.',
      'Fixer une tige filetée dans le béton ou la pierre avec de la résine.',
      'تثبيت قضيب ملولب في الخرسانة أو الحجر بالراتنج.',
    ),
    wear: [GLASSES, GLOVES, EARS],
    before: [
      MAKER,
      L(
        'Hole size, depth, edge distance and curing time come from the resin’s datasheet.',
        'Diamètre, profondeur, distance au bord et temps de prise viennent de la fiche de la résine.',
        'قطر الثقب وعمقه والمسافة من الحافة وزمن التصلّب من ورقة بيانات الراتنج.',
      ),
      L(
        'Check the resin is in date; heat and cold change its curing time.',
        'Vérifiez la date de la résine ; chaleur et froid changent sa prise.',
        'تأكد من صلاحية الراتنج؛ الحر والبرد يغيّران زمن تصلّبه.',
      ),
    ],
    steps: [
      L(
        'Drill the hole straight to depth.',
        'Percez droit à la profondeur.',
        'اثقب بشكل مستقيم حتى العمق المطلوب.',
      ),
      L(
        'Clean it as the maker says: blow, brush, blow. Dust weakens the hold.',
        'Nettoyez comme indiqué : souffler, brosser, souffler. La poussière affaiblit la tenue.',
        'نظّفه كما يقول الصانع: نفخ ثم فرشاة ثم نفخ. الغبار يُضعف التثبيت.',
      ),
      L(
        'Fill from the bottom, then turn the rod in slowly.',
        'Remplissez depuis le fond, puis enfoncez la tige en la tournant lentement.',
        'املأ من القاع ثم أدخل القضيب ببطء وأنت تديره.',
      ),
      L(
        'Leave it untouched for the full curing time; note the time on the element.',
        'Ne la touchez pas pendant toute la prise ; notez l’heure sur l’élément.',
        'لا تلمسه طوال زمن التصلّب وسجّل الوقت على العنصر.',
      ),
    ],
    never: [
      L(
        'Never load it before the curing time has passed.',
        'Ne la chargez jamais avant la fin de la prise.',
        'لا تحمّله أبدًا قبل انتهاء زمن التصلّب.',
      ),
    ],
  },
  {
    id: 'guide-ground-anchor',
    topic: 'fixing',
    title: L(
      'Setting a concrete ground anchor',
      'Couler un ancrage au sol en béton',
      'صبّ مرساة أرضية خرسانية',
    ),
    use: L(
      'Hold a cable’s end in the ground with a concrete block (a deadman), on the surface or buried.',
      'Tenir le bout d’un câble dans le sol avec un bloc de béton (corps mort), posé ou enterré.',
      'تثبيت طرف كابل في الأرض بكتلة خرسانية (ثقل ميت)، على السطح أو مدفونة.',
    ),
    wear: [GLOVES, BOOTS, GLASSES],
    before: [
      MAKER,
      L(
        'The block’s size comes from the design: check it in Calculators, Ground anchor, with the cable’s pull and angle, the soil report’s friction and your safety factor.',
        'La taille du bloc vient du projet : vérifiez-la dans Calculateurs, Ancrage au sol, avec la traction et l’angle du câble, le frottement de l’étude de sol et votre coefficient de sécurité.',
        'مقاس الكتلة من التصميم: تحقّق منه في الحاسبات، مرساة أرضية، بشدّ الكابل وزاويته واحتكاك تقرير التربة ومعامل الأمان الخاص بك.',
      ),
      L(
        'Ask for the buried pipes and cables before digging.',
        'Demandez où passent les réseaux enterrés avant de creuser.',
        'اسأل عن الأنابيب والكابلات المدفونة قبل الحفر.',
      ),
      L(
        'The eye or rod, its size and how deep it goes into the block come from the engineer or the maker.',
        'L’œil ou la tige, sa taille et sa longueur dans le bloc viennent de l’ingénieur ou du fabricant.',
        'العروة أو القضيب ومقاسه وعمقه داخل الكتلة من المهندس أو الصانع.',
      ),
    ],
    steps: [
      L(
        'Dig the hole to the size in the design, its long side along the cable.',
        'Creusez le trou à la taille du projet, son grand côté dans l’axe du câble.',
        'احفر الحفرة بالمقاس الذي في التصميم، وضلعها الطويل على امتداد الكابل.',
      ),
      L(
        'Set the rod or eye so it points along the cable’s line and angle; tie it to the reinforcement.',
        'Placez la tige ou l’œil dans l’axe et l’angle du câble ; attachez-le aux armatures.',
        'ضع القضيب أو العروة على خط الكابل وزاويته، واربطه بحديد التسليح.',
      ),
      L(
        'Pour and vibrate the concrete; make test cubes and note the pour on the element.',
        'Coulez et vibrez le béton ; faites des cubes d’essai et notez la coulée sur l’élément.',
        'اصبب الخرسانة ورجّها؛ اصنع مكعبات اختبار وسجّل الصبّ على العنصر.',
      ),
      L(
        'Fill back over a buried block in layers, packed down, as thick as the design’s cover.',
        'Remblayez un bloc enterré par couches compactées, sur l’épaisseur prévue.',
        'ارْدم فوق الكتلة المدفونة على طبقات مدكوكة، بالسُمك الذي في التصميم.',
      ),
    ],
    never: [
      L(
        'Never load it before the concrete has reached the strength the design asks for.',
        'Ne le chargez jamais avant que le béton ait atteint la résistance du projet.',
        'لا تحمّلها أبدًا قبل أن تبلغ الخرسانة المقاومة التي يطلبها التصميم.',
      ),
      L(
        'Never count the soil over it if it may be dug away or washed out.',
        'Ne comptez jamais la terre dessus si elle peut être creusée ou emportée par l’eau.',
        'لا تحتسب التراب فوقها أبدًا إن كان قد يُحفر أو يجرفه الماء.',
      ),
    ],
  },
];

export function guideById(id: string): Guide | undefined {
  return GUIDES.find((g) => g.id === id);
}

/** A guide's approval in a language, from the event log. */
export function isApproved(
  approvals: ReadonlyMap<string, GuideApproval>,
  guideId: string,
  lang: 'ar' | 'fr' | 'en',
): boolean {
  return approvals.has(`${guideId}:${lang}`);
}

// ------------------------------------------------------------ permits --

export interface PermitCheck {
  readonly id: string;
  readonly text: Localized;
}

export const PERMIT_CHECKS: Readonly<
  Record<PermitKind, readonly PermitCheck[]>
> = {
  'hot-work': [
    {
      id: 'area-clear',
      text: L(
        'No dry fronds, fuel or gas nearby',
        'Pas de palmes sèches, carburant ni gaz à proximité',
        'لا سعف يابس ولا وقود ولا غاز في المكان',
      ),
    },
    {
      id: 'extinguisher',
      text: L(
        'Extinguisher at hand, checked',
        'Extincteur à portée, vérifié',
        'طفاية حريق في المتناول ومفحوصة',
      ),
    },
    {
      id: 'gear',
      text: L(
        'Welding gear and PPE checked',
        'Poste et EPI vérifiés',
        'معدات اللحام ومعدات الوقاية مفحوصة',
      ),
    },
    {
      id: 'weather',
      text: L(
        'Wind within the welding limit',
        'Vent dans la limite de soudure',
        'الرياح ضمن حد اللحام',
      ),
    },
    {
      id: 'fire-watch',
      text: L(
        'Fire watch named for after the work',
        'Surveillance incendie désignée après les travaux',
        'تعيين مراقب للحريق بعد العمل',
      ),
    },
  ],
  height: [
    {
      id: 'anchors',
      text: L(
        'Anchors used are signed off',
        'Les ancrages utilisés sont validés',
        'المرساة المستعملة معتمدة',
      ),
    },
    {
      id: 'ppe',
      text: L(
        'Harness, lanyard, helmet checked',
        'Harnais, longe, casque vérifiés',
        'الحزام والحبل والخوذة مفحوصة',
      ),
    },
    {
      id: 'ground',
      text: L(
        'Someone on the ground who can help',
        'Quelqu’un au sol pour aider',
        'شخص على الأرض للمساعدة',
      ),
    },
    {
      id: 'rescue',
      text: L(
        'Rescue plan known by both',
        'Plan de secours connu des deux',
        'خطة الإنقاذ معروفة للطرفين',
      ),
    },
    {
      id: 'weather',
      text: L(
        'Wind within the height limit',
        'Vent dans la limite pour la hauteur',
        'الرياح ضمن حد العمل على ارتفاع',
      ),
    },
    {
      id: 'zone',
      text: L(
        'Area under the work closed off',
        'Zone sous les travaux fermée',
        'المنطقة تحت العمل مغلقة',
      ),
    },
  ],
};

/** A permit can be issued only with every check ticked. */
export function permitReady(
  kind: PermitKind,
  checks: readonly string[],
): boolean {
  return PERMIT_CHECKS[kind].every((c) => checks.includes(c.id));
}
