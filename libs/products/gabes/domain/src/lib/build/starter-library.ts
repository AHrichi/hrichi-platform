import type { Localized } from '../models';
import type {
  ItemShape,
  LibraryItem,
  MaterialCategory,
  Specs,
  StockUnit,
} from './models';

/**
 * The library the app ships with (ADR-0037): common materials and parts of
 * an acrobranche build, written as general guidance. Values that decide
 * safety (working loads, number of clips, torques, intervals) are never
 * given here: they come from the maker's datasheet, which the owner enters
 * on their own items. The Arabic needs a fluent reader before it is relied on.
 */

function L(en: string, fr: string, ar: string): Localized {
  return { en, fr, ar };
}

interface Starter {
  readonly id: string;
  readonly category: MaterialCategory;
  readonly shape: ItemShape;
  readonly threaded?: boolean;
  readonly unit: StockUnit;
  readonly name: Localized;
  readonly aliases?: readonly string[];
  readonly specs?: Specs;
  readonly description: Localized;
  readonly recognise: Localized;
  readonly use: Localized;
  readonly discard: Localized;
  readonly tracksBatches?: boolean;
  readonly isReel?: boolean;
  readonly guideIds?: readonly string[];
}

function item(s: Starter): LibraryItem {
  return {
    id: s.id,
    category: s.category,
    shape: s.shape,
    threaded: s.threaded ?? false,
    name: s.name,
    aliases: s.aliases ?? [],
    unit: s.unit,
    specs: s.specs ?? {},
    description: s.description,
    recognise: s.recognise,
    use: s.use,
    discard: s.discard,
    photoIds: [],
    minStock: null,
    tracksBatches: s.tracksBatches ?? false,
    isReel: s.isReel ?? false,
    guideIds: s.guideIds ?? [],
    starter: true,
    archived: false,
  };
}

const DATASHEET = L(
  'Follow the maker’s datasheet and your inspector.',
  'Suivez la fiche technique du fabricant et votre inspecteur.',
  'اتبع النشرة الفنية للصانع وتعليمات المفتش.',
);

export const STARTER_LIBRARY: readonly LibraryItem[] = [
  // ------------------------------------------------------------ cable --
  item({
    id: 'lib-wire-rope-6x19',
    category: 'cable',
    shape: 'wire',
    unit: 'm',
    isReel: true,
    tracksBatches: true,
    guideIds: ['guide-cable-cutting', 'guide-cable-inspection'],
    name: L(
      'Galvanised steel wire rope 6×19',
      'Câble acier galvanisé 6×19',
      'كابل فولاذي مجلفن 6×19',
    ),
    aliases: ['câble', 'filin', 'wire rope', 'كابل', 'سلك'],
    specs: { construction: '6×19', finish: 'galvanised' },
    description: L(
      'Six strands of 19 wires around a core. Stiffer than 6×36, it resists wear well: used for life lines, handrails and short spans.',
      'Six torons de 19 fils autour d’une âme. Plus raide que le 6×36, il résiste bien à l’usure : lignes de vie, mains courantes, petites portées.',
      'ستة جدائل من 19 سلكًا حول قلب. أكثر صلابة من 6×36 ويقاوم التآكل جيدًا: لخطوط الحياة والدرابزين والمسافات القصيرة.',
    ),
    recognise: L(
      'Count the strands (6) and the wires in one strand (about 19). The reel’s label gives the diameter, grade and minimum breaking load.',
      'Comptez les torons (6) et les fils d’un toron (environ 19). L’étiquette du touret donne le diamètre, la classe et la charge de rupture minimale.',
      'عُدّ الجدائل (6) والأسلاك في جديلة واحدة (نحو 19). بطاقة البكرة تذكر القطر والدرجة وحمل الكسر الأدنى.',
    ),
    use: L(
      'Keep the reel’s certificate with its batch. Cut with a rope cutter after taping both sides; never let it kink. Terminate it only as the course design says.',
      'Gardez le certificat du touret avec son lot. Coupez à la cisaille après avoir scotché les deux côtés ; ne le laissez jamais faire de coque. Terminaisons seulement selon la conception du parcours.',
      'احتفظ بشهادة البكرة مع دفعتها. اقطعه بمقص الكابلات بعد لف شريط على الجانبين، ولا تتركه يلتوي أبدًا. نفّذ النهايات كما في تصميم المسار فقط.',
    ),
    discard: L(
      'Broken wires, kinks, birdcaging, crushing, heavy rust or a thinner diameter: ISO 4309 sets the discard criteria.',
      'Fils cassés, coques, cage d’oiseau, écrasement, forte rouille ou diamètre réduit : l’ISO 4309 fixe les critères de dépose.',
      'أسلاك مكسورة أو التواء أو انتفاخ (قفص العصفور) أو سحق أو صدأ شديد أو نقص في القطر: معايير الاستبعاد في ISO 4309.',
    ),
  }),
  item({
    id: 'lib-wire-rope-6x36',
    category: 'cable',
    shape: 'wire',
    unit: 'm',
    isReel: true,
    tracksBatches: true,
    guideIds: ['guide-cable-cutting', 'guide-cable-inspection'],
    name: L(
      'Steel wire rope 6×36 with steel core',
      'Câble acier 6×36 à âme métallique',
      'كابل فولاذي 6×36 بقلب فولاذي',
    ),
    aliases: ['IWRC', 'câble tyrolienne', 'zipline cable'],
    specs: { construction: '6×36 IWRC' },
    description: L(
      'More, finer wires: more flexible, it bends round pulleys and trolleys better. Common for ziplines.',
      'Des fils plus nombreux et plus fins : plus souple, il passe mieux sur les poulies et chariots. Courant en tyrolienne.',
      'أسلاك أكثر وأدق: أكثر مرونة ويمر على البكرات والعربات بشكل أفضل. شائع في خطوط الانزلاق.',
    ),
    recognise: L(
      'Six strands with many thin wires each; the core is a small steel rope (IWRC), not fibre.',
      'Six torons de nombreux fils fins ; l’âme est un petit câble acier (IWRC), pas une fibre.',
      'ست جدائل في كل منها أسلاك رفيعة كثيرة، والقلب كابل فولاذي صغير وليس أليافًا.',
    ),
    use: L(
      'Its weight per metre and stiffness (EA) feed the cable calculator: take them from the datasheet.',
      'Son poids au mètre et sa raideur (EA) alimentent le calcul de câble : prenez-les sur la fiche technique.',
      'وزنه لكل متر وصلابته (EA) يدخلان في حاسبة الكابل: خذهما من النشرة الفنية.',
    ),
    discard: L(
      'Same criteria as any wire rope (ISO 4309); thin wires show wear earlier, so inspect where the trolley runs.',
      'Mêmes critères que tout câble (ISO 4309) ; les fils fins s’usent plus vite, inspectez le chemin du chariot.',
      'نفس معايير أي كابل (ISO 4309)، والأسلاك الرفيعة تبلى أسرع، فافحص مكان مرور العربة.',
    ),
  }),
  item({
    id: 'lib-static-rope',
    category: 'cable',
    shape: 'wire',
    unit: 'm',
    isReel: true,
    tracksBatches: true,
    name: L(
      'Low-stretch kernmantle rope',
      'Corde semi-statique',
      'حبل شبه ثابت',
    ),
    aliases: ['EN 1891', 'corde de secours', 'rescue rope'],
    specs: { standard: 'EN 1891' },
    description: L(
      'A textile rope with a sheath over a core, that stretches little: for rescue kits and lowering.',
      'Corde textile gaine et âme, peu élastique : kits de secours et descente.',
      'حبل نسيجي بغلاف فوق قلب، قليل التمدد: لعدّة الإنقاذ والإنزال.',
    ),
    recognise: L(
      'A smooth woven sheath; the label or tape at each end names EN 1891 type A or B.',
      'Gaine tressée lisse ; l’étiquette ou le ruban à chaque bout indique EN 1891 type A ou B.',
      'غلاف منسوج أملس، والبطاقة أو الشريط عند كل طرف يذكر EN 1891 النوع A أو B.',
    ),
    use: L(
      'Keep it away from sun, sand, acids and sharp edges; store it dry and coiled loosely.',
      'Tenez-la à l’abri du soleil, du sable, des acides et des arêtes ; rangez-la sèche et lovée sans serrer.',
      'أبعده عن الشمس والرمل والأحماض والحواف الحادة، وخزّنه جافًا وملفوفًا دون شد.',
    ),
    discard: L(
      'After a big fall or contact with chemicals, a damaged sheath, a stiff or soft spot, or past the maker’s life.',
      'Après une forte chute ou un contact chimique, gaine abîmée, zone dure ou molle, ou au-delà de la durée de vie du fabricant.',
      'بعد سقوط قوي أو ملامسة مواد كيميائية، أو غلاف تالف، أو نقطة صلبة أو لينة، أو بعد عمر الصانع.',
    ),
  }),

  // -------------------------------------------------------- connectors --
  item({
    id: 'lib-wire-rope-clip',
    category: 'connector',
    shape: 'u-bolt',
    threaded: true,
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-wire-rope-clips'],
    name: L('Wire rope clip', 'Serre-câble à étrier', 'مشبك كابل (كلامب)'),
    aliases: ['bulldog', 'DIN 741', 'EN 13411-5', 'serre-câble', 'كلامب'],
    specs: { standard: 'EN 13411-5' },
    description: L(
      'A U-bolt and a saddle, tightened with two nuts, that hold a rope back on itself to make an eye.',
      'Un étrier en U et une selle serrés par deux écrous, qui bloquent le câble replié pour former une boucle.',
      'مسمار على شكل U وسرج يُشدّان بصامولتين، يثبتان الكابل المثني على نفسه لصنع عين.',
    ),
    recognise: L(
      'A U-shaped threaded bolt through a forged or cast saddle. The size stamped on it matches the rope diameter.',
      'Un boulon fileté en U traversant une selle forgée ou moulée. La taille frappée correspond au diamètre du câble.',
      'مسمار ملولب على شكل U يمر عبر سرج مطروق أو مصبوب، والمقاس المختوم عليه يطابق قطر الكابل.',
    ),
    use: L(
      'Saddle on the live (loaded) rope, U-bolt on the tail. Number, spacing and torque from the maker’s table; re-tighten after the first load. Use them only where the course design allows clip ends.',
      'Selle sur le brin tendu, étrier sur le brin mort. Nombre, espacement et couple selon le tableau du fabricant ; resserrez après la première mise en charge. Seulement là où la conception autorise des serre-câbles.',
      'السرج على الجزء المحمّل من الكابل والـ U على الطرف الحر. العدد والتباعد وعزم الشد من جدول الصانع، وأعد الشد بعد أول تحميل. استعملها فقط حيث يسمح تصميم المسار.',
    ),
    discard: L(
      'Cracks, stretched threads, nuts that won’t hold torque, or a clip that has been on the wrong way round.',
      'Fissures, filets étirés, écrous qui ne tiennent plus le couple, ou serre-câble monté à l’envers.',
      'شقوق أو أسنان ممطوطة أو صواميل لا تحافظ على العزم أو مشبك رُكّب بالعكس.',
    ),
  }),
  item({
    id: 'lib-thimble',
    category: 'connector',
    shape: 'loop',
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-wire-rope-clips'],
    name: L('Heavy-duty thimble', 'Cosse cœur renforcée', 'كشتبان كابل ثقيل'),
    aliases: ['cosse', 'DIN 6899', 'EN 13411-1'],
    specs: { standard: 'EN 13411-1' },
    description: L(
      'A grooved metal heart that sits inside a rope eye, so the rope never bends too tightly.',
      'Un cœur métallique à gorge placé dans la boucle, pour que le câble ne se plie jamais trop serré.',
      'قلب معدني مُخدّد يوضع داخل عين الكابل حتى لا ينثني الكابل انثناءً حادًا.',
    ),
    recognise: L(
      'A teardrop shape with a groove the rope fits in; heavy-duty ones are solid, not pressed sheet.',
      'Forme de goutte avec une gorge pour le câble ; les renforcées sont massives, pas en tôle emboutie.',
      'شكل قطرة بأخدود يستقر فيه الكابل، والثقيلة منها مصمتة وليست من صفيح مضغوط.',
    ),
    use: L(
      'Pick the size for the rope diameter. The rope must sit fully in the groove before the clips or ferrule close the eye.',
      'Choisissez la taille selon le diamètre du câble. Le câble doit être bien dans la gorge avant de fermer la boucle.',
      'اختر المقاس حسب قطر الكابل، ويجب أن يستقر الكابل كاملًا في الأخدود قبل غلق العين.',
    ),
    discard: L(
      'Squashed, opened, cracked, or worn through in the groove.',
      'Écrasée, ouverte, fissurée ou usée dans la gorge.',
      'إذا انسحق أو انفتح أو تشقق أو تآكل في الأخدود.',
    ),
  }),
  item({
    id: 'lib-ferrule',
    category: 'connector',
    shape: 'tube',
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Pressed ferrule',
      'Manchon à sertir',
      'جلبة ضغط (فيريل)',
    ),
    aliases: ['EN 13411-3', 'manchon alu', 'sertissage'],
    specs: { standard: 'EN 13411-3', material: 'aluminium or steel' },
    description: L(
      'A short sleeve pressed round both parts of a rope eye with a swaging press: a neat, strong end.',
      'Un manchon court serti autour des deux brins de la boucle avec une presse : une terminaison nette et résistante.',
      'جلبة قصيرة تُضغط حول جزأي عين الكابل بمكبس: نهاية مرتبة وقوية.',
    ),
    recognise: L(
      'A smooth oval or round sleeve; its size and the die to press it with are marked on it or on the box.',
      'Un manchon lisse ovale ou rond ; sa taille et la matrice à utiliser sont marquées dessus ou sur la boîte.',
      'جلبة ملساء بيضاوية أو مستديرة، ومقاسها والقالب المناسب مكتوبان عليها أو على العلبة.',
    ),
    use: L(
      'Only with the press and die made for it; check the pressed size with the gauge. A wrong die gives an end that looks fine and slips.',
      'Uniquement avec la presse et la matrice prévues ; contrôlez la cote sertie au calibre. Une mauvaise matrice donne une terminaison qui a l’air bonne et qui glisse.',
      'فقط بالمكبس والقالب المخصصين، وتحقق من المقاس بعد الضغط بالمقياس. القالب الخطأ يعطي نهاية تبدو سليمة لكنها تنزلق.',
    ),
    discard: L(
      'Cracked, not fully pressed, or failing the gauge: cut the eye off and make a new one.',
      'Fissuré, mal serti ou hors calibre : coupez la boucle et refaites-la.',
      'إذا تشققت أو لم تُضغط كاملًا أو فشلت في المقياس: اقطع العين واصنع واحدة جديدة.',
    ),
  }),
  item({
    id: 'lib-bow-shackle',
    category: 'connector',
    shape: 'shackle',
    threaded: true,
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Bow shackle with screw pin',
      'Manille lyre à axe vissé',
      'شاكل قوسي بمسمار ملولب',
    ),
    aliases: ['EN 13889', 'manille', 'شاكل'],
    specs: { standard: 'EN 13889' },
    description: L(
      'A forged bow closed by a threaded pin: joins cables, slings and anchors.',
      'Un arceau forgé fermé par un axe fileté : relie câbles, élingues et ancrages.',
      'قوس مطروق يُغلق بمسمار ملولب: يربط الكابلات والحمالات والمراسي.',
    ),
    recognise: L(
      'Rounded bow, pin with an eye on one side; the working load limit and maker are forged into the body.',
      'Arceau arrondi, axe à œil d’un côté ; la charge maximale d’utilisation et le fabricant sont frappés dans le corps.',
      'قوس مستدير ومسمار بعين من جهة، وحد الحمل والصانع مطبوعان على الجسم.',
    ),
    use: L(
      'Screw the pin fully home and lock it with seizing wire on a permanent fitting. Load it in line; never replace the pin with a bolt.',
      'Vissez l’axe à fond et freinez-le au fil sur une installation permanente. Chargez-la dans l’axe ; ne remplacez jamais l’axe par un boulon.',
      'اربط المسمار حتى النهاية وأمّنه بسلك تثبيت في التركيبات الدائمة. حمّله على استقامته ولا تستبدل المسمار ببرغي أبدًا.',
    ),
    discard: L(
      'Bent, opened, worn more than the maker allows, unreadable marking, or a pin that doesn’t screw in by hand.',
      'Tordue, ouverte, usée au-delà de la limite du fabricant, marquage illisible, ou axe qui ne se visse pas à la main.',
      'إذا انثنى أو انفتح أو تآكل أكثر مما يسمح الصانع أو صارت العلامة غير مقروءة أو لا يُربط المسمار باليد.',
    ),
  }),
  item({
    id: 'lib-turnbuckle',
    category: 'connector',
    shape: 'rod',
    threaded: true,
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-tensioning'],
    name: L(
      'Turnbuckle with jaw ends',
      'Ridoir à chapes',
      'شدّاد (تيرنبكل) بنهايات فكّية',
    ),
    aliases: ['ridoir', 'rigging screw', 'DIN 1480', 'tendeur'],
    description: L(
      'A body with a left-hand and a right-hand thread: turning it pulls the two ends together to tension a cable.',
      'Un corps avec un filetage à gauche et un à droite : en le tournant, les deux bouts se rapprochent pour tendre un câble.',
      'جسم بسن يساري وسن يميني: تدويره يقرّب الطرفين لشد الكابل.',
    ),
    recognise: L(
      'An open or closed body with a threaded end at each side: jaws, eyes or hooks.',
      'Un corps ouvert ou fermé avec une extrémité filetée de chaque côté : chapes, œils ou crochets.',
      'جسم مفتوح أو مغلق بطرف ملولب من كل جهة: فكوك أو عيون أو خطاطيف.',
    ),
    use: L(
      'Jaw or eye ends on safety lines, never hooks. Keep enough thread inside the body, then lock it with its nuts or wire so it can’t unwind.',
      'Chapes ou œils sur les lignes de sécurité, jamais de crochets. Gardez assez de filet engagé, puis freinez-le (contre-écrous ou fil) pour qu’il ne se dévisse pas.',
      'استعمل نهايات فكّية أو عيونًا في خطوط الأمان وليس خطاطيف. أبقِ طولًا كافيًا من السن داخل الجسم، ثم أمّنه بالصواميل أو بالسلك كي لا ينفك.',
    ),
    discard: L(
      'Bent body, damaged threads, cracks, or rust that stops it turning.',
      'Corps tordu, filets abîmés, fissures, ou rouille qui l’empêche de tourner.',
      'جسم منثنٍ أو أسنان تالفة أو شقوق أو صدأ يمنع دورانه.',
    ),
  }),
  item({
    id: 'lib-eye-bolt',
    category: 'connector',
    shape: 'ring',
    threaded: true,
    unit: 'piece',
    tracksBatches: true,
    name: L('Forged eye bolt', 'Anneau de levage mâle', 'برغي بعين مطروق'),
    aliases: ['DIN 580', 'piton', 'eyebolt'],
    specs: { standard: 'DIN 580' },
    description: L(
      'A forged ring on a threaded shank, screwed into steel to give an anchor point.',
      'Un anneau forgé sur une tige filetée, vissé dans l’acier pour créer un point d’ancrage.',
      'حلقة مطروقة على ساق ملولبة تُربط في الفولاذ لإعطاء نقطة تثبيت.',
    ),
    recognise: L(
      'A thick ring with a collar and thread; the thread size and load are marked on the collar.',
      'Un anneau épais avec embase et filetage ; taille de filet et charge marquées sur l’embase.',
      'حلقة سميكة بطوق وسن، ومقاس السن والحمل مكتوبان على الطوق.',
    ),
    use: L(
      'Screw it until the collar sits flat. Its rated load is for a pull along the shank; a side pull lowers it a lot. Never into timber or a palm.',
      'Vissez jusqu’à ce que l’embase porte à plat. Sa charge vaut pour une traction dans l’axe ; une traction de biais la réduit beaucoup. Jamais dans le bois ni dans un palmier.',
      'اربطه حتى يستقر الطوق مستويًا. حمله المقرر للشد على امتداد الساق، والشد الجانبي يقلله كثيرًا. لا يُركّب أبدًا في الخشب أو في نخلة.',
    ),
    discard: L(
      'Bent, worn ring, damaged thread, or a collar that doesn’t sit flat.',
      'Tordu, anneau usé, filet abîmé, ou embase qui ne porte pas à plat.',
      'إذا انثنى أو تآكلت الحلقة أو تلف السن أو لم يستقر الطوق مستويًا.',
    ),
  }),
  item({
    id: 'lib-connector-en362',
    category: 'connector',
    shape: 'hook',
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Steel locking connector',
      'Connecteur acier à verrouillage',
      'موصل فولاذي بقفل',
    ),
    aliases: ['mousqueton', 'carabiner', 'EN 362', 'كارابينر'],
    specs: { standard: 'EN 362', material: 'steel' },
    description: L(
      'A carabiner with a gate that locks: joins harness, lanyards and anchors in fall protection.',
      'Un mousqueton à doigt verrouillable : relie harnais, longes et ancrages en antichute.',
      'كارابينر ببوابة تُقفل: يربط الحزام والحبال القصيرة والمراسي في الحماية من السقوط.',
    ),
    recognise: L(
      'EN 362 and its strengths along and across are marked on the spine.',
      'EN 362 et ses résistances en long et en travers sont marqués sur le dos.',
      'EN 362 وقوته طولًا وعرضًا مكتوبة على ظهره.',
    ),
    use: L(
      'Gate closed and locked every time; load it along the spine, never across the gate or over an edge.',
      'Doigt fermé et verrouillé à chaque fois ; chargez-le dans le grand axe, jamais sur le doigt ni sur une arête.',
      'البوابة مغلقة ومقفلة في كل مرة، وحمّله على امتداد الظهر، لا على البوابة ولا فوق حافة.',
    ),
    discard: L(
      'A gate that doesn’t close or lock by itself, cracks, deep wear, or after holding a fall.',
      'Doigt qui ne se ferme ou ne se verrouille plus seul, fissures, usure profonde, ou après une chute.',
      'إذا لم تُغلق البوابة أو تُقفل وحدها، أو ظهرت شقوق أو تآكل عميق، أو بعد إيقاف سقوط.',
    ),
  }),
  item({
    id: 'lib-trolley',
    category: 'connector',
    shape: 'wheel',
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Zipline trolley',
      'Poulie-chariot de tyrolienne',
      'عربة خط الانزلاق',
    ),
    aliases: ['poulie', 'chariot', 'pulley', 'بكرة'],
    description: L(
      'Side plates with one or two sheaves that roll on the cable and carry the rider.',
      'Des flasques avec une ou deux poulies qui roulent sur le câble et portent le pratiquant.',
      'صفيحتان جانبيتان ببكرة أو بكرتين تتدحرج على الكابل وتحمل المنزلق.',
    ),
    recognise: L(
      'Two side plates, sheaves sized for the cable, a hole or bar for the connector.',
      'Deux flasques, des réas adaptés au câble, un trou ou une barre pour le connecteur.',
      'صفيحتان جانبيتان وبكرات بمقاس الكابل وثقب أو قضيب للموصل.',
    ),
    use: L(
      'Only on the cable diameter it’s made for. Count its rides: the ops app tracks wear by rides once it’s handed over.',
      'Uniquement sur le diamètre de câble prévu. Comptez ses descentes : l’app d’exploitation suit l’usure par descentes après la remise.',
      'فقط على قطر الكابل المخصص له. عُدّ مرات الانزلاق: تطبيق التشغيل يتابع التآكل بعدد الرحلات بعد التسليم.',
    ),
    discard: L(
      'Worn sheave groove, play in the bearings, bent plates, or past the maker’s ride limit.',
      'Gorge de réa usée, jeu dans les roulements, flasques tordues, ou au-delà de la limite du fabricant.',
      'أخدود بكرة متآكل أو خلوص في المحامل أو صفائح منثنية أو تجاوز حد الصانع.',
    ),
  }),

  // ------------------------------------------------------------ timber --
  item({
    id: 'lib-plank',
    category: 'timber',
    shape: 'plank',
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-circular-saw', 'guide-timber-treatment'],
    name: L(
      'Treated pine plank',
      'Planche de pin traitée',
      'لوح صنوبر معالج',
    ),
    aliases: ['planche', 'lame', 'deck board', 'لوح'],
    specs: { material: 'pine', grade: 'C24' },
    description: L(
      'Sawn pine treated against rot and insects: platform decks, steps and bridge boards.',
      'Pin scié traité contre la pourriture et les insectes : platelages, marches et planches de pont.',
      'صنوبر منشور معالج ضد التعفن والحشرات: أرضيات المنصات والدرجات وألواح الجسور.',
    ),
    recognise: L(
      'Greenish or brownish tint from the treatment; the stamp or invoice gives the strength class and use class.',
      'Teinte verdâtre ou brune du traitement ; le marquage ou la facture donne la classe de résistance et la classe d’emploi.',
      'لون مخضر أو بني من المعالجة، والختم أو الفاتورة يذكران فئة المقاومة وفئة الاستعمال.',
    ),
    use: L(
      'Above the ground: use class 3. Re-treat every cut end. Leave gaps between deck boards for water and sand to fall through.',
      'Hors sol : classe d’emploi 3. Retraitez chaque coupe. Laissez un jour entre les lames pour l’eau et le sable.',
      'فوق الأرض: فئة الاستعمال 3. أعد معالجة كل طرف مقطوع، واترك فراغات بين الألواح لمرور الماء والرمل.',
    ),
    discard: L(
      'Soft or spongy wood, deep cracks at fixings, rot, or boards that bend under a foot.',
      'Bois mou ou spongieux, fentes profondes aux fixations, pourriture, ou lame qui fléchit sous le pied.',
      'خشب لين أو إسفنجي أو شقوق عميقة عند التثبيت أو تعفن أو لوح ينثني تحت القدم.',
    ),
  }),
  item({
    id: 'lib-beam',
    category: 'timber',
    shape: 'plank',
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-timber-treatment'],
    name: L(
      'Treated timber beam',
      'Poutre bois traitée',
      'عارضة خشبية معالجة',
    ),
    aliases: ['bastaing', 'madrier', 'joist', 'solive'],
    specs: { material: 'pine', grade: 'C24' },
    description: L(
      'A thicker section that carries the deck of a platform between its supports.',
      'Une section plus forte qui porte le platelage entre les appuis.',
      'مقطع أسمك يحمل أرضية المنصة بين الدعامات.',
    ),
    recognise: L(
      'Square or rectangular section, usually 63 mm thick or more; the strength class is on the stamp.',
      'Section carrée ou rectangulaire, souvent 63 mm d’épaisseur ou plus ; classe de résistance sur le marquage.',
      'مقطع مربع أو مستطيل، غالبًا بسماكة 63 مم أو أكثر، وفئة المقاومة على الختم.',
    ),
    use: L(
      'Stand it on edge (the tall side vertical). Size it with the timber calculator, from the strength class you were sold.',
      'Posez-la sur chant (grand côté vertical). Dimensionnez-la avec le calcul bois, selon la classe achetée.',
      'ضعها على حافتها (الجانب الأطول عموديًا) واحسب مقاسها بحاسبة الخشب حسب الفئة التي اشتريتها.',
    ),
    discard: L(
      'Rot, splits along the grain at bolts, insect holes, or a sag you can see.',
      'Pourriture, fentes dans le fil aux boulons, trous d’insectes, ou flèche visible.',
      'تعفن أو تشققات على طول الألياف عند البراغي أو ثقوب حشرات أو تقوّس ظاهر.',
    ),
  }),
  item({
    id: 'lib-round-pole',
    category: 'timber',
    shape: 'post',
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Treated round pole',
      'Poteau rond traité',
      'عمود خشبي مستدير معالج',
    ),
    aliases: ['rondin', 'mât', 'utility pole', 'poteau'],
    specs: { material: 'pine' },
    description: L(
      'A peeled, treated trunk set in the ground: a post instead of a palm, for high loads.',
      'Un tronc écorcé et traité planté dans le sol : un poteau au lieu d’un palmier, pour les fortes charges.',
      'جذع مقشور ومعالج يُثبّت في الأرض: عمود بدل النخلة للأحمال العالية.',
    ),
    recognise: L(
      'Round, peeled, often with a treatment tag at the top; the ground part is darker from deeper treatment.',
      'Rond, écorcé, souvent avec une étiquette de traitement en tête ; la partie enterrée est plus foncée.',
      'مستدير ومقشور، غالبًا ببطاقة معالجة في أعلاه، والجزء المدفون أغمق لمعالجة أعمق.',
    ),
    use: L(
      'In the ground: use class 4. Its depth, footing and guying come from the design; record it as a course element.',
      'Dans le sol : classe d’emploi 4. Profondeur, fondation et haubanage viennent de la conception ; enregistrez-le comme élément du parcours.',
      'في الأرض: فئة الاستعمال 4. العمق والأساس والتدعيم بالأسلاك من التصميم، وسجّله كعنصر في المسار.',
    ),
    discard: L(
      'Rot at ground level (probe it), deep cracks, or a lean that grows.',
      'Pourriture au ras du sol (sondez), fentes profondes, ou inclinaison qui augmente.',
      'تعفن عند مستوى الأرض (افحصه بالوخز) أو شقوق عميقة أو ميل يزداد.',
    ),
  }),
  item({
    id: 'lib-protection-batten',
    category: 'timber',
    shape: 'plank',
    unit: 'piece',
    guideIds: ['guide-palm-wrap'],
    name: L(
      'Trunk protection batten',
      'Latte de protection de tronc',
      'شريحة خشبية لحماية الجذع',
    ),
    aliases: ['cale', 'spacer', 'fourrure', 'باتن'],
    description: L(
      'Short timber strips placed round a trunk under a wrap, so the cable or sling never cuts into the palm.',
      'Courtes lattes posées autour du tronc sous le ceinturage, pour que le câble ou l’élingue n’entaille jamais le palmier.',
      'شرائح خشبية قصيرة توضع حول الجذع تحت الرباط حتى لا يقطع الكابل أو الحمالة النخلة.',
    ),
    recognise: L(
      'Untreated or lightly treated short battens, often joined by a cord into a mat.',
      'Lattes courtes peu ou pas traitées, souvent reliées par une cordelette en natte.',
      'شرائح قصيرة غير معالجة أو معالجة قليلًا، غالبًا مربوطة بحبل على شكل حصيرة.',
    ),
    use: L(
      'Spread them all round the trunk, never nailed or screwed into it. Check them as the palm grows and after storms.',
      'Répartissez-les sur tout le tour, jamais clouées ni vissées dans le tronc. Contrôlez-les quand le palmier grossit et après les tempêtes.',
      'وزّعها حول الجذع كله، ولا تُسمّر ولا تُبرغَ فيه أبدًا. افحصها مع نمو النخلة وبعد العواصف.',
    ),
    discard: L(
      'Crushed, split, rotten, or pressed into the bark.',
      'Écrasées, fendues, pourries, ou enfoncées dans l’écorce.',
      'إذا انسحقت أو تشققت أو تعفنت أو انغرزت في اللحاء.',
    ),
  }),

  // ----------------------------------------------------------- fixings --
  item({
    id: 'lib-hex-bolt',
    category: 'fixing',
    shape: 'rod',
    threaded: true,
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Hex bolt, grade 8.8, galvanised',
      'Boulon tête hexagonale 8.8 galvanisé',
      'برغي سداسي الرأس درجة 8.8 مجلفن',
    ),
    aliases: ['boulon', 'vis TH', 'برغي'],
    specs: { grade: '8.8', finish: 'hot-dip galvanised' },
    description: L(
      'Bolts that join beams and brackets, with a nut and washers.',
      'Boulons qui assemblent poutres et équerres, avec écrou et rondelles.',
      'براغٍ تربط العوارض والزوايا، مع صامولة وحلقات.',
    ),
    recognise: L(
      '“8.8” and the maker’s mark are stamped on the head; galvanised ones are dull grey and rough.',
      '« 8.8 » et la marque du fabricant sont frappés sur la tête ; galvanisés à chaud, ils sont gris mat et rugueux.',
      '«8.8» وعلامة الصانع مختومة على الرأس، والمجلفن على الساخن رمادي باهت وخشن.',
    ),
    use: L(
      'Large washers against timber. Matching galvanised nuts (hot-dip bolts need oversized nut threads). Tighten again after the wood dries.',
      'Grandes rondelles côté bois. Écrous galvanisés assortis (les boulons galvanisés à chaud demandent des écrous adaptés). Resserrez quand le bois a séché.',
      'حلقات كبيرة جهة الخشب، وصواميل مجلفنة مطابقة. أعد الشد بعد جفاف الخشب.',
    ),
    discard: L(
      'Bent, stretched thread, heavy rust, or a nut that turns but won’t tighten.',
      'Tordu, filet étiré, forte rouille, ou écrou qui tourne sans serrer.',
      'إذا انثنى أو انمط السن أو صدئ بشدة أو دارت الصامولة دون أن تُشدّ.',
    ),
  }),
  item({
    id: 'lib-threaded-rod',
    category: 'fixing',
    shape: 'rod',
    threaded: true,
    unit: 'piece',
    name: L(
      'Galvanised threaded rod',
      'Tige filetée galvanisée',
      'قضيب ملولب مجلفن',
    ),
    aliases: ['tige filetée', 'stud', 'studding'],
    description: L(
      'A rod threaded along its whole length, cut to size for through-fixings and chemical anchors.',
      'Une tige filetée sur toute sa longueur, coupée à la demande pour les traversées et scellements chimiques.',
      'قضيب ملولب على كامل طوله يُقطع بالمقاس للتثبيت النافذ والتثبيت الكيميائي.',
    ),
    recognise: L(
      'Thread all along, usually sold in 1 m lengths; the grade is on the label, rarely on the rod.',
      'Filetée sur toute la longueur, souvent en barres de 1 m ; la classe est sur l’étiquette, rarement sur la tige.',
      'ملولب على طوله، يُباع غالبًا بطول 1 م، والدرجة على البطاقة ونادرًا على القضيب.',
    ),
    use: L(
      'Clean the thread after cutting. Its grade is often lower than a bolt’s: check the label before using it for a load.',
      'Ébavurez le filet après coupe. Sa classe est souvent inférieure à celle d’un boulon : vérifiez l’étiquette avant de la charger.',
      'نظّف السن بعد القطع. درجته غالبًا أقل من البرغي، فتحقق من البطاقة قبل تحميله.',
    ),
    discard: DATASHEET,
  }),
  item({
    id: 'lib-coach-screw',
    category: 'fixing',
    shape: 'rod',
    threaded: true,
    unit: 'piece',
    name: L(
      'Coach screw (lag screw)',
      'Tire-fond',
      'برغي خشب كبير (تيرفون)',
    ),
    aliases: ['tire-fond', 'lag bolt', 'vis à bois'],
    description: L(
      'A big wood screw with a hex head, for fixing timber to timber.',
      'Une grosse vis à bois à tête hexagonale, pour fixer bois sur bois.',
      'برغي خشب كبير برأس سداسي لتثبيت الخشب بالخشب.',
    ),
    recognise: L(
      'Hex head, coarse pointed wood thread.',
      'Tête hexagonale, filet bois grossier et pointu.',
      'رأس سداسي وسن خشب خشن مدبب.',
    ),
    use: L(
      'Pre-drill a pilot hole. Never into a palm: palms can’t seal a wound, and the hole lets rot in.',
      'Pré-percez un avant-trou. Jamais dans un palmier : il ne cicatrise pas, et le trou laisse entrer la pourriture.',
      'اثقب ثقبًا تمهيديًا. لا يُركّب أبدًا في نخلة: النخلة لا تلتئم والثقب يُدخل التعفن.',
    ),
    discard: DATASHEET,
  }),
  item({
    id: 'lib-deck-screw',
    category: 'fixing',
    shape: 'rod',
    threaded: true,
    unit: 'box',
    name: L(
      'Stainless deck screws',
      'Vis inox pour terrasse',
      'براغي أرضيات من الفولاذ المقاوم للصدأ',
    ),
    aliases: ['vis terrasse', 'A2', 'A4'],
    specs: { material: 'stainless A2/A4' },
    description: L(
      'Screws for fixing deck boards that won’t rust or stain the timber.',
      'Vis pour fixer les lames, qui ne rouillent pas et ne tachent pas le bois.',
      'براغٍ لتثبيت ألواح الأرضية لا تصدأ ولا تبقّع الخشب.',
    ),
    recognise: L(
      'Shiny grey, not magnetic or only slightly; A2 or A4 on the box.',
      'Gris brillant, pas ou peu magnétique ; A2 ou A4 sur la boîte.',
      'رمادي لامع، غير مغناطيسي أو قليلًا، ومكتوب A2 أو A4 على العلبة.',
    ),
    use: L(
      'Two per board at each support. Pre-drill near board ends to stop splitting.',
      'Deux par lame sur chaque appui. Pré-percez près des bouts pour éviter les fentes.',
      'اثنان لكل لوح عند كل دعامة، واثقب مسبقًا قرب الأطراف لمنع التشقق.',
    ),
    discard: DATASHEET,
  }),
  item({
    id: 'lib-chemical-anchor',
    category: 'fixing',
    shape: 'tube',
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Chemical anchor resin',
      'Résine de scellement chimique',
      'راتنج تثبيت كيميائي',
    ),
    aliases: ['scellement chimique', 'resin', 'cartouche'],
    description: L(
      'Two-part resin in a cartridge that glues a threaded rod into concrete or rock.',
      'Résine bi-composant en cartouche qui scelle une tige filetée dans le béton ou la roche.',
      'راتنج بمكونين في خرطوشة يلصق قضيبًا ملولبًا في الخرسانة أو الصخر.',
    ),
    recognise: L(
      'A cartridge with a mixing nozzle; expiry date and curing times by temperature on the label.',
      'Une cartouche avec buse mélangeuse ; date de péremption et temps de prise selon la température sur l’étiquette.',
      'خرطوشة بفوهة خلط، وتاريخ الصلاحية وأزمنة التصلب حسب الحرارة على البطاقة.',
    ),
    use: L(
      'Blow and brush the hole clean, waste the first squirt, fill from the bottom. Don’t load it before the curing time for the temperature.',
      'Soufflez et brossez le trou, jetez le premier jet, remplissez depuis le fond. Ne chargez pas avant le temps de prise selon la température.',
      'نظّف الثقب بالنفخ والفرشاة، وتخلّص من أول دفعة، واملأ من القاع. لا تحمّله قبل زمن التصلب المناسب للحرارة.',
    ),
    discard: L(
      'Past its expiry date, or stored in the heat beyond the label’s range.',
      'Périmée, ou stockée à une chaleur hors de la plage de l’étiquette.',
      'بعد انتهاء الصلاحية أو إذا خُزّن في حرارة تتجاوز المدى المذكور.',
    ),
  }),
  item({
    id: 'lib-ground-anchor',
    category: 'fixing',
    shape: 'rod',
    threaded: true,
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Screw ground anchor',
      'Ancre de sol à visser',
      'مرساة أرضية لولبية',
    ),
    aliases: ['ancre hélicoïdale', 'earth anchor', 'pieu vissé'],
    description: L(
      'A steel shaft with helical plates screwed into the ground: takes a back-stay so a palm or post carries less.',
      'Un fût acier à hélices vissé dans le sol : reprend un hauban pour soulager un palmier ou un poteau.',
      'ساق فولاذية بصفائح حلزونية تُلف في الأرض: تحمل شدادًا خلفيًا لتخفيف الحمل عن نخلة أو عمود.',
    ),
    recognise: L(
      'A long shaft with one or more spiral plates and an eye or thread at the top.',
      'Un long fût avec une ou plusieurs hélices et un œil ou un filetage en tête.',
      'ساق طويلة بصفيحة حلزونية أو أكثر، وعين أو سن في الأعلى.',
    ),
    use: L(
      'Its holding depends on the soil: sandy oasis soil holds less. Test it to a known load with the dynamometer and record it.',
      'Sa tenue dépend du sol : le sable de l’oasis tient moins. Testez-la à une charge connue au dynamomètre et notez-la.',
      'قوة تثبيتها تعتمد على التربة، وتربة الواحة الرملية تمسك أقل. اختبرها بحمل معروف بالدينامومتر وسجّله.',
    ),
    discard: L(
      'Bent shaft, a plate torn off, or one that moved under load.',
      'Fût tordu, hélice arrachée, ou ancre qui a bougé sous charge.',
      'ساق منثنية أو صفيحة مقتلعة أو مرساة تحركت تحت الحمل.',
    ),
  }),

  // ------------------------------------------------------------- steel --
  item({
    id: 'lib-steel-plate',
    category: 'steel',
    shape: 'plate',
    unit: 'sheet',
    tracksBatches: true,
    guideIds: ['guide-stick-welding', 'guide-angle-grinder'],
    name: L('Steel plate', 'Tôle acier', 'صفيحة فولاذية'),
    aliases: ['tôle', 'plat', 'S235', 'S355'],
    specs: { grade: 'S235 / S355' },
    description: L(
      'Flat steel cut into brackets, gussets and anchor plates.',
      'Acier plat découpé en équerres, goussets et platines.',
      'فولاذ مسطح يُقطع إلى زوايا وصفائح تقوية وصفائح تثبيت.',
    ),
    recognise: L(
      'The grade (S235, S355) is on the mill certificate that came with the batch, not on the plate.',
      'La nuance (S235, S355) est sur le certificat d’usine du lot, pas sur la tôle.',
      'الدرجة (S235 أو S355) في شهادة المصنع المرفقة بالدفعة وليست على الصفيحة.',
    ),
    use: L(
      'Keep the certificate with the batch. Grind off mill scale and paint where you weld.',
      'Gardez le certificat avec le lot. Meulez calamine et peinture à l’endroit des soudures.',
      'احتفظ بالشهادة مع الدفعة، واجلخ القشرة والدهان في أماكن اللحام.',
    ),
    discard: DATASHEET,
  }),
  item({
    id: 'lib-hollow-section',
    category: 'steel',
    shape: 'tube',
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-stick-welding'],
    name: L(
      'Square hollow section',
      'Tube carré acier',
      'أنبوب فولاذي مربع',
    ),
    aliases: ['tube carré', 'SHS', 'RHS', 'profilé'],
    description: L(
      'Steel tube for frames, posts and railings.',
      'Tube acier pour cadres, poteaux et garde-corps.',
      'أنبوب فولاذي للهياكل والأعمدة والدرابزين.',
    ),
    recognise: L(
      'Square or rectangular tube; size and wall thickness on the invoice, e.g. 60×60×4.',
      'Tube carré ou rectangulaire ; dimension et épaisseur sur la facture, par ex. 60×60×4.',
      'أنبوب مربع أو مستطيل، والمقاس وسماكة الجدار في الفاتورة، مثل 60×60×4.',
    ),
    use: L(
      'Seal or drain the ends so water doesn’t collect inside and rust it from within.',
      'Obturez ou percez les bouts pour que l’eau ne stagne pas et ne la rouille pas de l’intérieur.',
      'أغلق الأطراف أو اثقبها للتصريف حتى لا يتجمع الماء داخله ويصدئه من الداخل.',
    ),
    discard: DATASHEET,
  }),
  item({
    id: 'lib-rebar',
    category: 'steel',
    shape: 'rod',
    unit: 'piece',
    tracksBatches: true,
    name: L(
      'Ribbed reinforcing bar',
      'Fer à béton HA',
      'حديد تسليح مضلع',
    ),
    aliases: ['fer à béton', 'rond à béton', 'B500', 'حديد'],
    specs: { grade: 'B500' },
    description: L(
      'Ribbed steel bars that reinforce concrete footings.',
      'Barres acier crénelées qui arment les fondations.',
      'قضبان فولاذية مضلعة تسلّح الأساسات الخرسانية.',
    ),
    recognise: L(
      'Raised ribs along the bar; the diameter is on the tag of the bundle.',
      'Nervures en relief ; le diamètre est sur l’étiquette de la botte.',
      'نتوءات بارزة على طول القضيب، والقطر على بطاقة الحزمة.',
    ),
    use: L(
      'Keep it at least the design’s cover inside the concrete, on spacers; tie it, don’t weld it unless it’s a weldable grade.',
      'Respectez l’enrobage prévu, sur cales ; ligaturez-le, ne le soudez pas sauf nuance soudable.',
      'احترم الغطاء الخرساني المصمم باستعمال فواصل، واربطه بالسلك ولا تلحمه إلا إذا كانت درجته قابلة للحام.',
    ),
    discard: L(
      'Flaking rust or bent and re-straightened bars.',
      'Rouille qui s’écaille, barres pliées puis redressées.',
      'صدأ متقشر أو قضبان ثُنيت ثم قُوّمت.',
    ),
  }),
  item({
    id: 'lib-electrode-7018',
    category: 'steel',
    shape: 'rod',
    unit: 'box',
    tracksBatches: true,
    guideIds: ['guide-stick-welding'],
    name: L(
      'Low-hydrogen electrodes E7018',
      'Électrodes basiques E7018',
      'أقطاب لحام منخفضة الهيدروجين E7018',
    ),
    aliases: ['baguettes', 'électrodes', 'E7018', 'أقطاب'],
    specs: { grade: 'E7018' },
    description: L(
      'Electrodes for strong structural welds in steel.',
      'Électrodes pour soudures structurelles résistantes.',
      'أقطاب للحامات إنشائية قوية في الفولاذ.',
    ),
    recognise: L(
      'E7018 printed near the bare end; thick, often grey coating.',
      'E7018 imprimé près du bout nu ; enrobage épais, souvent gris.',
      'E7018 مطبوع قرب الطرف العاري، وطلاء سميك غالبًا رمادي.',
    ),
    use: L(
      'Keep them dry: in the sealed tin or a rod oven. Damp ones give porous, brittle welds.',
      'Gardez-les au sec : boîte étanche ou étuve. Humides, elles donnent des soudures poreuses et fragiles.',
      'احفظها جافة: في العلبة المحكمة أو فرن الأقطاب. الرطبة تعطي لحامات مسامية وهشة.',
    ),
    discard: L(
      'Cracked or flaking coating, or left out in damp air.',
      'Enrobage fissuré ou qui s’effrite, ou laissées à l’air humide.',
      'طلاء متشقق أو متقشر، أو تُركت في هواء رطب.',
    ),
  }),
  item({
    id: 'lib-electrode-6013',
    category: 'steel',
    shape: 'rod',
    unit: 'box',
    guideIds: ['guide-stick-welding'],
    name: L(
      'General-purpose electrodes E6013',
      'Électrodes rutiles E6013',
      'أقطاب لحام عامة E6013',
    ),
    aliases: ['rutile', 'E6013'],
    specs: { grade: 'E6013' },
    description: L(
      'Easy-to-use electrodes for light, non-structural steel work.',
      'Électrodes faciles pour travaux légers non structurels.',
      'أقطاب سهلة الاستعمال لأعمال فولاذية خفيفة غير إنشائية.',
    ),
    recognise: L(
      'E6013 printed near the bare end; smooth light coating.',
      'E6013 imprimé près du bout nu ; enrobage lisse et clair.',
      'E6013 مطبوع قرب الطرف العاري، وطلاء فاتح أملس.',
    ),
    use: L(
      'Railings, brackets that carry no rider. Structural welds take the electrode the design names.',
      'Garde-corps, pattes qui ne portent personne. Les soudures structurelles prennent l’électrode prévue par la conception.',
      'للدرابزين والدعامات التي لا تحمل أحدًا. اللحامات الإنشائية تأخذ القطب المحدد في التصميم.',
    ),
    discard: L(
      'Damaged coating or damp.',
      'Enrobage abîmé ou humide.',
      'طلاء تالف أو رطوبة.',
    ),
  }),
  item({
    id: 'lib-cutting-disc',
    category: 'steel',
    shape: 'wheel',
    unit: 'piece',
    guideIds: ['guide-angle-grinder'],
    name: L(
      'Cutting and grinding discs',
      'Disques à tronçonner et à meuler',
      'أقراص قطع وجلخ',
    ),
    aliases: ['disque', 'meule', 'قرص'],
    description: L(
      'Abrasive discs for the angle grinder: thin ones cut, thick ones grind.',
      'Disques abrasifs pour meuleuse : fins pour couper, épais pour meuler.',
      'أقراص كاشطة للجلاخة: الرقيقة للقطع والسميكة للجلخ.',
    ),
    recognise: L(
      'Diameter, maximum speed (rpm) and expiry date are printed on the label.',
      'Diamètre, vitesse maximale (tr/min) et date de péremption sont sur l’étiquette.',
      'القطر وأقصى سرعة (دورة/دقيقة) وتاريخ الصلاحية مطبوعة على البطاقة.',
    ),
    use: L(
      'Never cut with a grinding disc or grind with the side of a cutting disc. The disc’s speed must be at least the grinder’s.',
      'Ne coupez jamais avec un disque à meuler, ne meulez jamais avec le flanc d’un disque à tronçonner. La vitesse du disque doit être au moins celle de la meuleuse.',
      'لا تقطع أبدًا بقرص جلخ ولا تجلخ بجانب قرص القطع. سرعة القرص يجب ألا تقل عن سرعة الجلاخة.',
    ),
    discard: L(
      'Past its date, dropped, chipped, cracked or damp.',
      'Périmé, tombé, ébréché, fissuré ou humide.',
      'منتهي الصلاحية أو سقط أو تكسّر أو تشقق أو ترطّب.',
    ),
  }),

  // ---------------------------------------------------------- concrete --
  item({
    id: 'lib-cement',
    category: 'concrete',
    shape: 'bag',
    unit: 'bag',
    tracksBatches: true,
    name: L(
      'Portland cement CEM II 42.5',
      'Ciment CEM II 42,5',
      'إسمنت بورتلاندي CEM II 42.5',
    ),
    aliases: ['ciment', 'sac de ciment', 'إسمنت'],
    specs: { grade: 'CEM II 42.5' },
    description: L(
      'Cement for the footings of posts and ground anchors.',
      'Ciment pour les fondations des poteaux et des ancrages.',
      'إسمنت لأساسات الأعمدة والمراسي الأرضية.',
    ),
    recognise: L(
      'The bag gives the class and the date it was made.',
      'Le sac indique la classe et la date de fabrication.',
      'الكيس يذكر الفئة وتاريخ الصنع.',
    ),
    use: L(
      'Store bags off the ground and covered. In summer heat, pour early and keep the concrete wet while it cures.',
      'Stockez les sacs surélevés et couverts. Par forte chaleur, coulez tôt et gardez le béton humide pendant la prise.',
      'خزّن الأكياس مرفوعة عن الأرض ومغطاة. في حر الصيف صُبّ مبكرًا وأبقِ الخرسانة رطبة أثناء التصلب.',
    ),
    discard: L(
      'Hard lumps that don’t crumble in the hand: it has taken damp.',
      'Grumeaux durs qui ne s’effritent pas à la main : il a pris l’humidité.',
      'كتل صلبة لا تتفتت باليد: لقد امتص الرطوبة.',
    ),
  }),

  // --------------------------------------------------------------- ppe --
  item({
    id: 'lib-harness',
    category: 'ppe',
    shape: 'strap',
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-harness'],
    name: L(
      'Full-body harness',
      'Harnais antichute complet',
      'حزام أمان كامل للجسم',
    ),
    aliases: ['harnais', 'EN 361', 'حزام'],
    specs: { standard: 'EN 361' },
    description: L(
      'The harness the builders wear for work at height, with a back or chest attachment for fall arrest.',
      'Le harnais des constructeurs pour le travail en hauteur, avec point d’accrochage dorsal ou sternal.',
      'الحزام الذي يرتديه البنّاؤون للعمل على ارتفاع، بنقطة ربط خلفية أو صدرية لإيقاف السقوط.',
    ),
    recognise: L(
      'Leg and shoulder straps, letter “A” marks the fall-arrest points; the label gives EN 361 and the date made.',
      'Cuissardes et bretelles ; la lettre « A » marque les points antichute ; l’étiquette donne EN 361 et la date de fabrication.',
      'أحزمة للساقين والكتفين، وحرف «A» يحدد نقاط إيقاف السقوط، والبطاقة تذكر EN 361 وتاريخ الصنع.',
    ),
    use: L(
      'Check it before each use. Adjust it snug: a flat hand slides under the straps, no more.',
      'Vérifiez-le avant chaque usage. Ajustez-le près du corps : une main à plat passe sous les sangles, pas plus.',
      'افحصه قبل كل استعمال واضبطه محكمًا: تمر كف مسطحة تحت الأحزمة لا أكثر.',
    ),
    discard: L(
      'After a fall, cut or burnt webbing, damaged stitching or buckles, or past the maker’s life.',
      'Après une chute, sangle coupée ou brûlée, coutures ou boucles abîmées, ou au-delà de la durée de vie.',
      'بعد سقوط، أو حزام مقطوع أو محروق، أو خياطة أو أبازيم تالفة، أو بعد عمر الصانع.',
    ),
  }),
  item({
    id: 'lib-lanyard',
    category: 'ppe',
    shape: 'strap',
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-harness'],
    name: L(
      'Energy-absorbing lanyard',
      'Longe avec absorbeur d’énergie',
      'حبل قصير بماص للطاقة',
    ),
    aliases: ['longe', 'EN 355', 'Y lanyard'],
    specs: { standard: 'EN 355' },
    description: L(
      'A lanyard with a tear-open pack that softens the stop of a fall.',
      'Une longe avec un absorbeur à déchirement qui amortit l’arrêt d’une chute.',
      'حبل قصير بحزمة تنفتح بالتمزق تخفف إيقاف السقوط.',
    ),
    recognise: L(
      'A sewn pack near the harness end; EN 355 on its label.',
      'Une poche cousue côté harnais ; EN 355 sur l’étiquette.',
      'حزمة مخيطة قرب طرف الحزام، ومكتوب EN 355 على البطاقة.',
    ),
    use: L(
      'Clip above you when you can. A fall needs clearance below: the absorber stretches.',
      'Accrochez-vous au-dessus quand c’est possible. Une chute demande du tirant d’air : l’absorbeur s’allonge.',
      'اربط نفسك فوقك قدر الإمكان. السقوط يحتاج مسافة خلوص تحتك لأن الماص يتمدد.',
    ),
    discard: L(
      'Once the pack has started to open, or after any fall.',
      'Dès que l’absorbeur a commencé à s’ouvrir, ou après toute chute.',
      'بمجرد أن تبدأ الحزمة بالانفتاح، أو بعد أي سقوط.',
    ),
  }),
  item({
    id: 'lib-helmet',
    category: 'ppe',
    shape: 'helmet',
    unit: 'piece',
    guideIds: ['guide-harness'],
    name: L(
      'Helmet for work at height',
      'Casque de travail en hauteur',
      'خوذة للعمل على ارتفاع',
    ),
    aliases: ['casque', 'EN 12492', 'EN 397', 'خوذة'],
    specs: { standard: 'EN 12492 / EN 397' },
    description: L(
      'A helmet with a chin strap that stays on in a fall and protects from falling tools.',
      'Un casque à jugulaire qui reste en place en cas de chute et protège des chutes d’objets.',
      'خوذة بحزام ذقن تبقى في مكانها عند السقوط وتحمي من الأدوات الساقطة.',
    ),
    recognise: L(
      'Chin strap and the standard number inside the shell, with the date made.',
      'Jugulaire, et la norme moulée dans la coque avec la date de fabrication.',
      'حزام ذقن، ورقم المعيار مطبوع داخل القشرة مع تاريخ الصنع.',
    ),
    use: L(
      'Everyone under or at height wears one, chin strap closed.',
      'Tout le monde en hauteur ou dessous en porte un, jugulaire fermée.',
      'كل من يعمل على ارتفاع أو تحته يرتديها وحزام الذقن مغلق.',
    ),
    discard: L(
      'After a heavy blow, cracks, a brittle shell from the sun, or past the maker’s life.',
      'Après un choc important, fissures, coque fragilisée par le soleil, ou au-delà de la durée de vie.',
      'بعد ضربة قوية أو شقوق أو قشرة هشة من الشمس أو بعد عمر الصانع.',
    ),
  }),
  item({
    id: 'lib-round-sling',
    category: 'ppe',
    shape: 'strap',
    unit: 'piece',
    tracksBatches: true,
    guideIds: ['guide-palm-wrap'],
    name: L('Round sling', 'Élingue ronde', 'حمّالة دائرية'),
    aliases: ['élingue', 'EN 1492-2', 'sling', 'حمالة'],
    specs: { standard: 'EN 1492-2' },
    description: L(
      'An endless polyester sling: wraps a trunk or post without cutting it, over protection battens.',
      'Une élingue polyester sans fin : ceinture un tronc ou un poteau sans l’entailler, sur des lattes de protection.',
      'حمالة بوليستر مغلقة: تلتف حول جذع أو عمود دون أن تقطعه، فوق شرائح الحماية.',
    ),
    recognise: L(
      'The sleeve colour shows the working load in a straight pull: violet 1 t, green 2 t, yellow 3 t, grey 4 t, red 5 t. The label confirms it.',
      'La couleur de la gaine indique la charge en traction droite : violet 1 t, vert 2 t, jaune 3 t, gris 4 t, rouge 5 t. L’étiquette le confirme.',
      'لون الغلاف يدل على حمل العمل في الشد المستقيم: بنفسجي 1 طن، أخضر 2، أصفر 3، رمادي 4، أحمر 5. البطاقة تؤكد ذلك.',
    ),
    use: L(
      'A choke or basket hitch changes its rating: read the label’s table. Keep it off sharp edges and out of the sun when stored.',
      'Un montage en nœud coulant ou en panier change sa charge : lisez le tableau de l’étiquette. Évitez les arêtes et le soleil au stockage.',
      'الربط الخانق أو السلّي يغيّر حمله: اقرأ جدول البطاقة. أبعدها عن الحواف الحادة والشمس عند التخزين.',
    ),
    discard: L(
      'A missing or unreadable label, cuts, burns, a damaged sleeve showing the core, or sun-faded and stiff.',
      'Étiquette absente ou illisible, coupures, brûlures, gaine abîmée laissant voir l’âme, ou décolorée et raide.',
      'بطاقة مفقودة أو غير مقروءة، أو قطع أو حروق، أو غلاف تالف يظهر القلب، أو باهتة وصلبة من الشمس.',
    ),
  }),
  item({
    id: 'lib-gloves',
    category: 'ppe',
    shape: 'strap',
    unit: 'pair',
    name: L(
      'Work gloves',
      'Gants de travail',
      'قفازات عمل',
    ),
    aliases: ['gants', 'EN 388', 'قفازات'],
    specs: { standard: 'EN 388' },
    description: L(
      'Gloves against cuts and abrasion, for handling wire rope and timber.',
      'Gants contre coupures et abrasion, pour manipuler câble et bois.',
      'قفازات ضد القطع والاحتكاك لمسك الكابلات والخشب.',
    ),
    recognise: L(
      'The EN 388 shield on the cuff with its performance numbers.',
      'Le pictogramme EN 388 sur le poignet avec ses niveaux.',
      'شعار EN 388 على المعصم مع أرقام الأداء.',
    ),
    use: L(
      'Always when handling wire rope: broken wires go through skin. Welding needs welding gloves instead.',
      'Toujours pour manipuler du câble : un fil cassé traverse la peau. Pour souder, des gants de soudeur.',
      'دائمًا عند مسك الكابلات لأن السلك المكسور يخترق الجلد. للحام استعمل قفازات اللحام.',
    ),
    discard: L(
      'Holes, worn palms, or soaked with oil.',
      'Trous, paumes usées, ou imprégnés d’huile.',
      'ثقوب أو كفوف بالية أو مشبعة بالزيت.',
    ),
  }),

  // ------------------------------------------------------------- tools --
  item({
    id: 'lib-rope-cutter',
    category: 'tool',
    shape: 'tool',
    unit: 'piece',
    guideIds: ['guide-cable-cutting'],
    name: L(
      'Wire rope cutter',
      'Coupe-câble',
      'مقص كابلات',
    ),
    aliases: ['cisaille', 'coupe-câble', 'مقص'],
    description: L(
      'Long-handled cutter that shears steel rope cleanly without fraying it.',
      'Cisaille à longs bras qui coupe le câble acier net sans l’effilocher.',
      'مقص بذراعين طويلين يقطع الكابل الفولاذي قطعًا نظيفًا دون تفكيكه.',
    ),
    recognise: L(
      'Curved jaws that close round the rope; the largest diameter is marked on the head.',
      'Mâchoires courbes qui entourent le câble ; diamètre maximal marqué sur la tête.',
      'فكّان منحنيان يحيطان بالكابل، وأكبر قطر مكتوب على الرأس.',
    ),
    use: L(
      'Tape the rope tightly each side of the cut first. Not for hardened bolts or chains.',
      'Scotchez serré de chaque côté de la coupe avant. Pas pour les boulons trempés ni les chaînes.',
      'لفّ شريطًا محكمًا على جانبي القطع أولًا. ليس للبراغي المقساة ولا للسلاسل.',
    ),
    discard: L(
      'Chipped jaws that crush instead of cut.',
      'Mâchoires ébréchées qui écrasent au lieu de couper.',
      'فكّان مثلومان يسحقان بدل أن يقطعا.',
    ),
  }),
  item({
    id: 'lib-torque-wrench',
    category: 'tool',
    shape: 'tool',
    unit: 'piece',
    guideIds: ['guide-wire-rope-clips'],
    name: L('Torque wrench', 'Clé dynamométrique', 'مفتاح عزم'),
    aliases: ['clé dynamo', 'torque', 'مفتاح عزم'],
    description: L(
      'A wrench that clicks at the torque you set: for clips, bolts and anchors.',
      'Une clé qui déclenche au couple réglé : serre-câbles, boulons et ancrages.',
      'مفتاح يطقطق عند العزم المضبوط: للمشابك والبراغي والمراسي.',
    ),
    recognise: L(
      'A scale on the handle and an adjusting grip; a calibration date on its label or case.',
      'Une échelle sur le manche et une molette de réglage ; une date d’étalonnage sur l’étiquette ou la boîte.',
      'تدريج على المقبض ومقبض ضبط، وتاريخ معايرة على البطاقة أو العلبة.',
    ),
    use: L(
      'Set the torque from the maker’s table; pull smoothly until it clicks, once. Wind it back to the lowest setting after use.',
      'Réglez le couple selon le tableau du fabricant ; tirez régulièrement jusqu’au déclic, une fois. Ramenez-la au minimum après usage.',
      'اضبط العزم من جدول الصانع واسحب بسلاسة حتى الطقة مرة واحدة، ثم أعده إلى أدنى قيمة بعد الاستعمال.',
    ),
    discard: L(
      'Dropped hard, or past its calibration date: have it checked.',
      'Tombée lourdement ou étalonnage dépassé : faites-la vérifier.',
      'إذا سقط بقوة أو انتهى تاريخ معايرته: افحصه.',
    ),
  }),
  item({
    id: 'lib-dynamometer',
    category: 'tool',
    shape: 'tool',
    unit: 'piece',
    guideIds: ['guide-tensioning', 'guide-pull-test'],
    name: L(
      'Dynamometer (load cell)',
      'Dynamomètre',
      'دينامومتر (خلية حمل)',
    ),
    aliases: ['peson', 'load cell', 'crane scale'],
    description: L(
      'Reads the pull in a cable: for pre-tension, ground anchor tests and pull tests.',
      'Mesure la traction dans un câble : prétension, essais d’ancrage et essais de traction.',
      'يقرأ قوة الشد في الكابل: للشد المسبق واختبار المراسي واختبارات السحب.',
    ),
    recognise: L(
      'A shackle at each end and a display; its range and calibration date are on the label.',
      'Une manille à chaque bout et un afficheur ; plage et date d’étalonnage sur l’étiquette.',
      'شاكل في كل طرف وشاشة، والمدى وتاريخ المعايرة على البطاقة.',
    ),
    use: L(
      'Stay inside its range and in line with the pull. Zero it before each test.',
      'Restez dans sa plage et dans l’axe de la traction. Faites le zéro avant chaque essai.',
      'ابقَ ضمن مداه وعلى خط الشد، واضبط الصفر قبل كل اختبار.',
    ),
    discard: L(
      'Overloaded, dropped, or past its calibration date.',
      'Surchargé, tombé, ou étalonnage dépassé.',
      'إذا حُمّل فوق طاقته أو سقط أو انتهت معايرته.',
    ),
  }),
  item({
    id: 'lib-cable-puller',
    category: 'tool',
    shape: 'tool',
    unit: 'piece',
    guideIds: ['guide-tensioning'],
    name: L(
      'Wire rope hoist (cable puller)',
      'Treuil à câble passant (tire-fort)',
      'رافعة كابل يدوية (تيرفور)',
    ),
    aliases: ['tirfor', 'tire-fort', 'come-along'],
    description: L(
      'A hand lever hoist that pulls its own rope through, to tension cables before terminating them.',
      'Un treuil à levier qui fait passer son propre câble, pour tendre les câbles avant de les terminer.',
      'رافعة يدوية بذراع تسحب كابلها الخاص لشد الكابلات قبل إنهائها.',
    ),
    recognise: L(
      'A metal box with a lever, a hook or pin at one end and its own wire rope through it.',
      'Un carter métallique avec levier, un crochet ou axe à un bout et son propre câble qui le traverse.',
      'صندوق معدني بذراع، وخطاف أو مسمار في طرف، وكابله الخاص يمر عبره.',
    ),
    use: L(
      'Only with its own rope. Its shear pins break on overload: replace them with the maker’s pins only.',
      'Seulement avec son propre câble. Ses goupilles cassent en surcharge : remplacez-les uniquement par celles du fabricant.',
      'فقط مع كابله الخاص. مساميره القصّية تنكسر عند التحميل الزائد، فاستبدلها بمسامير الصانع فقط.',
    ),
    discard: DATASHEET,
  }),
  item({
    id: 'lib-anemometer',
    category: 'tool',
    shape: 'tool',
    unit: 'piece',
    name: L('Hand anemometer', 'Anémomètre à main', 'مقياس رياح يدوي'),
    aliases: ['anémomètre', 'wind meter', 'مقياس الريح'],
    description: L(
      'Reads wind speed and gusts on site: the reading that decides go/no-go.',
      'Mesure le vent et les rafales sur place : la mesure qui décide d’y aller ou non.',
      'يقرأ سرعة الريح والهبات في الموقع: القراءة التي تقرر العمل أو التوقف.',
    ),
    recognise: L(
      'A small fan or cups with a display; set it to km/h.',
      'Une petite hélice ou des coupelles avec afficheur ; réglez-le en km/h.',
      'مروحة صغيرة أو أكواب بشاشة، اضبطها على كم/س.',
    ),
    use: L(
      'Take the reading at the working height, facing the wind, for a minute; record the highest gust.',
      'Mesurez à la hauteur de travail, face au vent, pendant une minute ; notez la plus forte rafale.',
      'خذ القراءة على ارتفاع العمل مواجهًا للريح لمدة دقيقة، وسجّل أقوى هبة.',
    ),
    discard: L(
      'A fan that sticks or readings far from a second meter.',
      'Hélice qui accroche ou mesures très différentes d’un second appareil.',
      'مروحة تعلق أو قراءات بعيدة عن جهاز ثانٍ.',
    ),
  }),
];

/** The starter item with this id, if there is one. */
export function starterItem(id: string): LibraryItem | undefined {
  return STARTER_LIBRARY.find((i) => i.id === id);
}
