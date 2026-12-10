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

export type GuideTopic = 'cable' | 'wood' | 'steel' | 'height' | 'palms';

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
