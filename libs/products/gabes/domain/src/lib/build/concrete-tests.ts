import type { Localized } from '../models';

/**
 * Site tests for concrete, sand and timber (ADR-0037). The arithmetic is
 * the norms' own (area, a ratio, a class table); every acceptance figure
 * is named with its norm. What a footing needs (its class, its slump) is
 * the design's: the app checks a result against it, never picks it.
 */

const L = (en: string, fr: string, ar: string): Localized => ({ en, fr, ar });

// ------------------------------------------------------------- slump --

export interface SlumpClass {
  readonly cls: 'S1' | 'S2' | 'S3' | 'S4' | 'S5';
  readonly minMm: number;
  /** null: no upper bound. */
  readonly maxMm: number | null;
}

/** EN 206, table 3: consistence classes by slump (EN 12350-2). */
export const SLUMP_CLASSES: readonly SlumpClass[] = [
  { cls: 'S1', minMm: 10, maxMm: 40 },
  { cls: 'S2', minMm: 50, maxMm: 90 },
  { cls: 'S3', minMm: 100, maxMm: 150 },
  { cls: 'S4', minMm: 160, maxMm: 210 },
  { cls: 'S5', minMm: 220, maxMm: null },
];

export type SlumpReading =
  | { readonly kind: 'class'; readonly cls: SlumpClass['cls'] }
  /** Between two classes' ranges (41–49 mm, for example). */
  | { readonly kind: 'between'; readonly below: SlumpClass['cls'] }
  | { readonly kind: 'too-stiff' };

export function slumpClass(mm: number): SlumpReading | null {
  if (!Number.isFinite(mm) || mm < 0) return null;
  if (mm < SLUMP_CLASSES[0].minMm) return { kind: 'too-stiff' };
  for (const c of SLUMP_CLASSES) {
    if (mm >= c.minMm && (c.maxMm === null || mm <= c.maxMm)) {
      return { kind: 'class', cls: c.cls };
    }
  }
  const below = [...SLUMP_CLASSES]
    .reverse()
    .find((c) => c.maxMm !== null && mm > c.maxMm);
  return below ? { kind: 'between', below: below.cls } : null;
}

// ---------------------------------------------------------- strength --

export type Specimen =
  'cube-150' | 'cube-100' | 'cylinder-150' | 'cylinder-100';

export const SPECIMENS: readonly Specimen[] = [
  'cube-150',
  'cube-100',
  'cylinder-150',
  'cylinder-100',
];

/** The loaded face, mm² (EN 12390-1 sizes). */
export function specimenArea(s: Specimen): number {
  switch (s) {
    case 'cube-150':
      return 150 * 150;
    case 'cube-100':
      return 100 * 100;
    case 'cylinder-150':
      return (Math.PI * 150 ** 2) / 4;
    case 'cylinder-100':
      return (Math.PI * 100 ** 2) / 4;
  }
}

export function isCube(s: Specimen): boolean {
  return s.startsWith('cube');
}

/** EN 12390-3: strength = load / area, N/mm² (MPa), to 0.1. */
export function crushStrength(loadKn: number, s: Specimen): number | null {
  if (!Number.isFinite(loadKn) || loadKn <= 0) return null;
  return Math.round(((loadKn * 1000) / specimenArea(s)) * 10) / 10;
}

export interface StrengthClass {
  readonly name: string;
  /** Characteristic strength on cylinders, MPa. */
  readonly fckCyl: number;
  /** And on cubes, MPa. */
  readonly fckCube: number;
}

/** EN 206, table 12: the usual classes for footings. */
export const STRENGTH_CLASSES: readonly StrengthClass[] = [
  { name: 'C16/20', fckCyl: 16, fckCube: 20 },
  { name: 'C20/25', fckCyl: 20, fckCube: 25 },
  { name: 'C25/30', fckCyl: 25, fckCube: 30 },
  { name: 'C30/37', fckCyl: 30, fckCube: 37 },
  { name: 'C35/45', fckCyl: 35, fckCube: 45 },
];

export interface Conformity {
  readonly mean: number;
  readonly lowest: number;
  /** The fck the results are read against, MPa. */
  readonly fck: number;
  /** EN 206, 8.2.1.3, initial production, n = 3: mean ≥ fck + 4. */
  readonly meanOk: boolean;
  /** And every result ≥ fck − 4. */
  readonly eachOk: boolean;
  /** Fewer than 3 results: the norm's check can't be made yet. */
  readonly enough: boolean;
}

/** Results read against a class, as EN 206 does for a few results. */
export function conformity(
  strengths: readonly number[],
  cls: StrengthClass,
  specimen: Specimen,
): Conformity | null {
  const ok = strengths.filter((v) => Number.isFinite(v) && v > 0);
  if (ok.length === 0) return null;
  const fck = isCube(specimen) ? cls.fckCube : cls.fckCyl;
  const mean =
    Math.round((ok.reduce((a, b) => a + b, 0) / ok.length) * 10) / 10;
  const lowest = Math.min(...ok);
  return {
    mean,
    lowest,
    fck,
    meanOk: mean >= fck + 4,
    eachOk: lowest >= fck - 4,
    enough: ok.length >= 3,
  };
}

// ---------------------------------------------------------- moisture --

export type MoistureMaterial = 'sand' | 'gravel' | 'timber' | 'soil';

export const MOISTURE_MATERIALS: readonly MoistureMaterial[] = [
  'sand',
  'gravel',
  'timber',
  'soil',
];

/**
 * Water in a sample by drying it (ASTM C566 for aggregate, EN 13183-1 for
 * timber, ASTM D2216 for soil): water over the dry weight, %. Weighed in
 * the same pan, which is taken off.
 */
export function moisturePercent(
  wetWithPanG: number,
  dryWithPanG: number,
  panG = 0,
): number | null {
  const wet = wetWithPanG - panG;
  const dry = dryWithPanG - panG;
  if (![wet, dry].every((v) => Number.isFinite(v) && v > 0) || dry > wet) {
    return null;
  }
  return Math.round(((wet - dry) / dry) * 1000) / 10;
}

/**
 * Dry sand's loose weight, kg/m³, for turning the mix's sand volume into
 * the water it carries. A typical figure (from about 1500 to 1700): the
 * result is an estimate to adjust the water by, then the slump decides.
 */
export const SAND_KG_PER_M3 = 1600;

/** Water the damp sand brings to the mix, L. */
export function waterInSand(sandM3: number, moisturePct: number): number {
  if (!(sandM3 > 0) || !(moisturePct > 0)) return 0;
  return (sandM3 * SAND_KG_PER_M3 * moisturePct) / 100;
}

// ----------------------------------------------------------- library --

/** Where a test's numbers are worked out in the app. */
export type TestTool = 'slump' | 'strength' | 'moisture';

/** A link out of a test card. */
export type TestLink =
  | { readonly to: 'calc'; readonly tab: 'concrete' }
  | { readonly to: 'measure'; readonly tab: 'level' }
  | { readonly to: 'weather'; readonly task: 'concrete' }
  | { readonly to: 'library'; readonly id: string }
  | { readonly to: 'safety'; readonly id: string };

export interface ConcreteTest {
  readonly id: string;
  readonly title: Localized;
  /** The norm it follows. */
  readonly norm: string;
  /** What it tells you. */
  readonly tells: Localized;
  readonly kit: Localized;
  readonly steps: readonly Localized[];
  /** How to read the result, with the norm's figure where there is one. */
  readonly read: Localized;
  readonly tool?: TestTool;
  readonly links: readonly TestLink[];
}

const CEMENT: TestLink = { to: 'library', id: 'lib-cement' };
const REBAR: TestLink = { to: 'library', id: 'lib-rebar' };
const MIX: TestLink = { to: 'calc', tab: 'concrete' };

export const CONCRETE_TESTS: readonly ConcreteTest[] = [
  {
    id: 'test-slump',
    norm: 'EN 12350-2 · ASTM C143',
    title: L(
      'Slump test',
      'Essai d’affaissement (cône d’Abrams)',
      'اختبار الهبوط (مخروط أبرامز)',
    ),
    tells: L(
      'How wet and workable the fresh concrete is: too much water makes it weak.',
      'La consistance du béton frais : trop d’eau l’affaiblit.',
      'قوام الخرسانة الطازجة: الماء الزائد يضعفها.',
    ),
    kit: L(
      'Slump cone (300 mm high), steel rod 16 mm, a flat plate, a tape.',
      'Cône d’Abrams (300 mm), tige d’acier de 16 mm, plaque plane, mètre.',
      'مخروط أبرامز (300 مم)، قضيب فولاذي 16 مم، لوح مستوٍ، شريط قياس.',
    ),
    steps: [
      L(
        'Wet the cone and plate; stand on the cone’s feet.',
        'Humidifiez le cône et la plaque ; tenez le cône avec les pieds.',
        'رطّب المخروط واللوح وثبّت المخروط بقدميك.',
      ),
      L(
        'Fill in 3 layers, 25 rod strokes each.',
        'Remplissez en 3 couches, 25 coups de tige chacune.',
        'املأه على 3 طبقات، 25 ضربة بالقضيب لكل طبقة.',
      ),
      L(
        'Strike off the top; lift the cone straight up in 5 to 10 s.',
        'Arasez ; soulevez le cône bien droit en 5 à 10 s.',
        'سوِّ السطح وارفع المخروط مستقيمًا خلال 5 إلى 10 ثوانٍ.',
      ),
      L(
        'Measure from the cone’s top to the highest point of the concrete.',
        'Mesurez du haut du cône au point le plus haut du béton.',
        'قِس من أعلى المخروط إلى أعلى نقطة في الخرسانة.',
      ),
    ],
    read: L(
      'EN 206 classes: S1 10–40 mm, S2 50–90, S3 100–150, S4 160–210, S5 ≥ 220. Compare with the class the design asks for. If it shears sideways or collapses, test again.',
      'Classes EN 206 : S1 10–40 mm, S2 50–90, S3 100–150, S4 160–210, S5 ≥ 220. Comparez à la classe demandée. S’il s’affaisse de côté ou s’effondre, recommencez.',
      'فئات EN 206: ‏S1 ‏10–40 مم، S2 ‏50–90، S3 ‏100–150، S4 ‏160–210، S5 ‏≥ 220. قارن بالفئة المطلوبة في التصميم. إن انزلق جانبيًا أو انهار، أعد الاختبار.',
    ),
    tool: 'slump',
    links: [MIX, CEMENT],
  },
  {
    id: 'test-temperature',
    norm: 'ASTM C1064 · EN 206',
    title: L(
      'Fresh concrete temperature',
      'Température du béton frais',
      'حرارة الخرسانة الطازجة',
    ),
    tells: L(
      'Whether it is too hot or too cold to set properly.',
      'S’il fait trop chaud ou trop froid pour une bonne prise.',
      'هل هي أسخن أو أبرد من أن تتصلب جيدًا.',
    ),
    kit: L(
      'A probe thermometer.',
      'Un thermomètre à sonde.',
      'ميزان حرارة بمسبار.',
    ),
    steps: [
      L(
        'Push the probe 75 mm into the fresh concrete.',
        'Enfoncez la sonde de 75 mm dans le béton frais.',
        'أدخل المسبار 75 مم في الخرسانة الطازجة.',
      ),
      L(
        'Wait 2 minutes, until the reading stops moving.',
        'Attendez 2 minutes, jusqu’à ce que la valeur se stabilise.',
        'انتظر دقيقتين حتى تثبت القراءة.',
      ),
    ],
    read: L(
      'Usually 5 to 35 °C at placing (EN 206 / ACI 305.1). In summer heat, pour early and keep it wet; see the weather page.',
      'En général 5 à 35 °C à la mise en place (EN 206 / ACI 305.1). Par forte chaleur, coulez tôt et gardez-le humide ; voir la météo.',
      'عادة 5 إلى 35 °م عند الصب (EN 206 / ACI 305.1). في الحر، صُبّ مبكرًا وأبقها رطبة؛ راجع صفحة الطقس.',
    ),
    links: [{ to: 'weather', task: 'concrete' }, MIX],
  },
  {
    id: 'test-cubes',
    norm: 'EN 12390-2 · EN 12390-3',
    title: L(
      'Cubes for strength',
      'Cubes pour la résistance',
      'مكعبات لاختبار المقاومة',
    ),
    tells: L(
      'How strong the concrete really is, at 7 and 28 days.',
      'La résistance réelle du béton, à 7 et 28 jours.',
      'مقاومة الخرسانة الفعلية بعد 7 و28 يومًا.',
    ),
    kit: L(
      'Steel cube moulds 150 mm (or 100 mm), a rod or poker, release oil, a water tank.',
      'Moules cubiques 150 mm (ou 100 mm), tige ou aiguille vibrante, huile de décoffrage, bac d’eau.',
      'قوالب مكعبة 150 مم (أو 100 مم)، قضيب أو هزاز، زيت فك القوالب، حوض ماء.',
    ),
    steps: [
      L(
        'Take the sample from the middle of the batch.',
        'Prélevez au milieu de la gâchée.',
        'خذ العينة من منتصف الخلطة.',
      ),
      L(
        'Fill in 2 layers, compacting each until no more bubbles rise.',
        'Remplissez en 2 couches, compactées jusqu’à ce qu’aucune bulle ne remonte.',
        'املأ على طبقتين ودكّ كل طبقة حتى تتوقف الفقاعات.',
      ),
      L(
        'Label them (element, date), cover, leave 24 h in the shade.',
        'Étiquetez (élément, date), couvrez, laissez 24 h à l’ombre.',
        'ضع عليها بطاقة (العنصر، التاريخ)، غطّها واتركها 24 ساعة في الظل.',
      ),
      L(
        'Demould and cure under water at 20 ± 2 °C until the lab crushes them.',
        'Démoulez et conservez sous l’eau à 20 ± 2 °C jusqu’à l’écrasement en laboratoire.',
        'أخرجها من القوالب واحفظها تحت الماء عند 20 ± 2 °م حتى يكسرها المختبر.',
      ),
    ],
    read: L(
      'Make at least 3 per age. Only the 28-day results count; 7-day ones are an early sign. Enter the lab’s loads in the strength tool.',
      'Au moins 3 par échéance. Seuls les résultats à 28 jours comptent ; ceux à 7 jours sont un premier signe. Saisissez les charges du labo dans l’outil résistance.',
      'اصنع 3 على الأقل لكل عمر. نتائج 28 يومًا فقط هي المعتمدة؛ نتائج 7 أيام مؤشر مبكر. أدخل أحمال المختبر في أداة المقاومة.',
    ),
    tool: 'strength',
    links: [MIX],
  },
  {
    id: 'test-strength',
    norm: 'EN 12390-3 · EN 206',
    title: L(
      'Reading crushing results',
      'Lire les résultats d’écrasement',
      'قراءة نتائج الكسر',
    ),
    tells: L(
      'Whether the concrete reached the class the design asks for.',
      'Si le béton atteint la classe demandée par l’étude.',
      'هل بلغت الخرسانة الفئة التي يطلبها التصميم.',
    ),
    kit: L(
      'The lab’s report: the load at failure for each cube or cylinder.',
      'Le rapport du labo : la charge de rupture de chaque éprouvette.',
      'تقرير المختبر: حمل الكسر لكل عينة.',
    ),
    steps: [
      L(
        'Pick the specimen size and the design’s class.',
        'Choisissez la taille d’éprouvette et la classe de l’étude.',
        'اختر حجم العينة وفئة التصميم.',
      ),
      L(
        'Enter each failure load in kN.',
        'Saisissez chaque charge de rupture en kN.',
        'أدخل كل حمل كسر بالكيلونيوتن.',
      ),
    ],
    read: L(
      'Strength = load / area. EN 206 for 3 results: the mean at least fck + 4 MPa and each at least fck − 4 MPa (cube fck for cubes). Below that: stop loading, ask the engineer.',
      'Résistance = charge / surface. EN 206 pour 3 résultats : moyenne ≥ fck + 4 MPa et chacun ≥ fck − 4 MPa (fck cube pour les cubes). En dessous : ne chargez pas, appelez l’ingénieur.',
      'المقاومة = الحمل / المساحة. EN 206 لثلاث نتائج: المتوسط ≥ fck + 4 ميغاباسكال وكل نتيجة ≥ fck − 4 (fck المكعب للمكعبات). إن كانت أقل: لا تحمّل، واتصل بالمهندس.',
    ),
    tool: 'strength',
    links: [MIX],
  },
  {
    id: 'test-sand-moisture',
    norm: 'ASTM C566 · EN 1097-5',
    title: L('Water in the sand', 'Eau dans le sable', 'الماء في الرمل'),
    tells: L(
      'How much water the damp sand already brings, so less is added to the mix.',
      'L’eau qu’apporte déjà le sable humide, pour en ajouter moins au mélange.',
      'كمية الماء التي يجلبها الرمل الرطب، لتضيف أقل منها للخلطة.',
    ),
    kit: L(
      'Kitchen scale (to 1 g), a metal pan, a stove or gas burner (or an oven at 110 °C).',
      'Balance (au gramme), plat métallique, réchaud (ou four à 110 °C).',
      'ميزان (بدقة 1 غ)، وعاء معدني، موقد (أو فرن عند 110 °م).',
    ),
    steps: [
      L('Weigh the empty pan.', 'Pesez le plat vide.', 'زِن الوعاء فارغًا.'),
      L(
        'Add about 500 g of sand from the heap’s middle; weigh.',
        'Ajoutez environ 500 g de sable pris au cœur du tas ; pesez.',
        'أضف نحو 500 غ من رمل وسط الكومة وزِنه.',
      ),
      L(
        'Dry it, stirring, until it runs free and stops steaming.',
        'Séchez en remuant jusqu’à ce qu’il coule librement et ne fume plus.',
        'جففه مع التحريك حتى ينساب ويتوقف البخار.',
      ),
      L(
        'Let it cool a little; weigh again. Weigh until two weighings agree.',
        'Laissez tiédir ; pesez. Recommencez jusqu’à deux pesées égales.',
        'اتركه يبرد قليلًا وزِنه. كرر حتى تتطابق وزنتان.',
      ),
    ],
    read: L(
      'Water % = (wet − dry) / dry. Put it in the concrete calculator: it takes the sand’s water off the water to add. Then check the slump.',
      'Eau % = (humide − sec) / sec. Reportez-la dans le calcul du béton : il retire l’eau du sable de l’eau à ajouter. Puis vérifiez l’affaissement.',
      'نسبة الماء = (الرطب − الجاف) / الجاف. أدخلها في حاسبة الخرسانة: تطرح ماء الرمل من الماء المضاف. ثم تحقق من الهبوط.',
    ),
    tool: 'moisture',
    links: [MIX, CEMENT],
  },
  {
    id: 'test-timber-moisture',
    norm: 'EN 13183-1 · EN 13183-2',
    title: L('Water in timber', 'Humidité du bois', 'رطوبة الخشب'),
    tells: L(
      'Whether the wood is dry enough to treat, fix and load.',
      'Si le bois est assez sec pour être traité, fixé et chargé.',
      'هل الخشب جاف بما يكفي للمعالجة والتثبيت والتحميل.',
    ),
    kit: L(
      'A pin moisture meter (quick), or a scale and an oven at 103 °C (exact).',
      'Un humidimètre à pointes (rapide), ou balance et four à 103 °C (exact).',
      'جهاز قياس رطوبة بإبر (سريع)، أو ميزان وفرن عند 103 °م (دقيق).',
    ),
    steps: [
      L(
        'Meter: push the pins along the grain, a third of the way in, away from the ends.',
        'Humidimètre : pointes dans le sens du fil, au tiers de l’épaisseur, loin des bouts.',
        'الجهاز: أدخل الإبر مع الألياف إلى ثلث السماكة بعيدًا عن الأطراف.',
      ),
      L(
        'Oven: weigh a slice, dry it at 103 °C until its weight stops changing, weigh again.',
        'Four : pesez une tranche, séchez-la à 103 °C jusqu’à poids constant, repesez.',
        'الفرن: زِن شريحة وجففها عند 103 °م حتى يثبت وزنها ثم زِنها مجددًا.',
      ),
    ],
    read: L(
      'Same sum as the sand: water over dry weight. The limit comes from the timber’s grade and the treatment’s sheet.',
      'Même calcul que le sable : eau sur poids sec. La limite vient du classement du bois et de la fiche du traitement.',
      'نفس حساب الرمل: الماء على الوزن الجاف. الحد يأتي من درجة الخشب وورقة المعالجة.',
    ),
    tool: 'moisture',
    links: [{ to: 'safety', id: 'guide-timber-treatment' }],
  },
  {
    id: 'test-rebound',
    norm: 'EN 12504-2',
    title: L('Rebound hammer', 'Scléromètre', 'مطرقة الارتداد'),
    tells: L(
      'A quick comparison of surface hardness between footings. Not a strength.',
      'Une comparaison rapide de la dureté de surface entre fondations. Pas une résistance.',
      'مقارنة سريعة لصلابة السطح بين الأساسات. ليست مقاومة.',
    ),
    kit: L(
      'A rebound hammer and its test anvil.',
      'Un scléromètre et son enclume d’étalonnage.',
      'مطرقة ارتداد وسندانها للمعايرة.',
    ),
    steps: [
      L(
        'Grind a smooth spot; hold the hammer square to it.',
        'Poncez une zone lisse ; tenez le scléromètre perpendiculaire.',
        'اصقل بقعة ملساء وأمسك المطرقة عمودية عليها.',
      ),
      L(
        'Take 9 readings at least 25 mm apart; drop the odd ones out.',
        'Faites 9 mesures espacées d’au moins 25 mm ; écartez les valeurs aberrantes.',
        'خذ 9 قراءات متباعدة 25 مم على الأقل واستبعد الشاذة.',
      ),
    ],
    read: L(
      'Only compares concrete with concrete. It never replaces cubes or a core.',
      'Sert seulement à comparer. Ne remplace jamais des cubes ni un carottage.',
      'للمقارنة فقط. لا يغني أبدًا عن المكعبات أو العيّنة الأسطوانية.',
    ),
    links: [],
  },
  {
    id: 'test-formwork',
    norm: '',
    title: L(
      'Before the pour: hole, steel, level',
      'Avant de couler : fouille, armatures, niveau',
      'قبل الصب: الحفرة والحديد والاستواء',
    ),
    tells: L(
      'That the footing will be the size, depth and level drawn.',
      'Que la fondation aura la taille, la profondeur et le niveau prévus.',
      'أن الأساس سيكون بالحجم والعمق والاستواء المرسومين.',
    ),
    kit: L(
      'Tape, the phone’s level, spacers.',
      'Mètre, le niveau du téléphone, cales.',
      'شريط قياس، ميزان الهاتف، فواصل.',
    ),
    steps: [
      L(
        'Measure the hole’s width and depth against the calculator.',
        'Mesurez largeur et profondeur de la fouille selon le calcul.',
        'قِس عرض الحفرة وعمقها وفق الحاسبة.',
      ),
      L(
        'Check the steel sits on spacers, with the design’s cover all round.',
        'Vérifiez que les armatures sont sur cales, avec l’enrobage prévu.',
        'تأكد أن الحديد على فواصل مع الغطاء المطلوب من كل جانب.',
      ),
      L(
        'Check the top of the form or the anchor plate is level.',
        'Vérifiez que le haut du coffrage ou la platine est de niveau.',
        'تأكد أن أعلى القالب أو صفيحة التثبيت مستوية.',
      ),
    ],
    read: L(
      'Any doubt: fix it before the pour, it can’t be fixed after.',
      'Au moindre doute : corrigez avant de couler, après c’est trop tard.',
      'عند أي شك: أصلح قبل الصب، فبعده لا يمكن.',
    ),
    links: [{ to: 'measure', tab: 'level' }, MIX, REBAR],
  },
];

export function testById(id: string): ConcreteTest | undefined {
  return CONCRETE_TESTS.find((t) => t.id === id);
}

/** Tests that point at a library item. */
export function testsForItem(itemId: string): ConcreteTest[] {
  return CONCRETE_TESTS.filter((t) =>
    t.links.some((l) => l.to === 'library' && l.id === itemId),
  );
}
