import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Seo } from '@ah/portfolio/util-seo';
import { isAppEnabled } from '@ah/shared/content';
import { PreferencesStore, type SiteLanguage } from '@ah/shared/state';
import { AhButton, AhScrollHint, Badge, SectionHeading, Tag } from '@ah/ui';

interface AppItem {
  id: string;
  title: string;
  category: 'production' | 'lab';
  badge: {
    label: string;
    variant: 'success' | 'accent' | 'info' | 'warning' | 'neutral';
    pulse?: boolean;
  };
  eyebrow: string;
  summary: string;
  /** The app's page in the portfolio; none for a standalone-only app. */
  route?: string;
  stack: string[];
  features: string[];
  architectureNotes: string;
  credentialsNote?: string;
  icon: string;
  ctaLabel?: string;
}

type LabText = Pick<
  AppItem,
  'title' | 'eyebrow' | 'summary' | 'features' | 'architectureNotes'
> & {
  badge: string;
};

const LAB_COPY: Partial<Record<SiteLanguage, Record<string, LabText>>> = {
  fr: {
    sky: {
      title: 'Sky Lab · Planétarium 3D interactif et éphémérides',
      badge: '🌌 Moteur 3D WebGL',
      eyebrow: 'Astronomie et 3D · WebGL et Orekit Spring Boot',
      summary:
        'Choisissez un lieu sur Terre, plongez depuis l’orbite jusqu’au sol et explorez le ciel nocturne en temps réel : 5 000 étoiles réelles, constellations, phases exactes de la Lune, planètes visibles, Voie lactée et étoiles filantes.',
      features: [
        'Globe terrestre 3D avec plongée fluide jusqu’au point de vue de l’observateur',
        'Ciel de 5 000 étoiles réelles avec les figures des constellations',
        'Phase de la Lune et position des planètes pour n’importe quelle date',
        'Crépuscules, fenêtres de nuit noire et planificateur des meilleures nuits',
      ],
      architectureNotes:
        'Moteur Three.js sans framework, rendu à la demande, pause hors écran et adaptation automatique pour tenir 60 i/s sur mobile comme sur ordinateur.',
    },
    rxjs: {
      title: 'Labo RxJS · Opérateurs de flux et architecture réactive',
      badge: '🧪 Labo réactif',
      eyebrow: 'Programmation réactive · Diagrammes marbre et contre-pression',
      summary:
        'Un laboratoire interactif pour maîtriser les flux RxJS : diagrammes marbre animés, comparaison d’opérateurs, stratégies de contre-pression, sujets multicast et interopérabilité avec les signaux.',
      features: [
        'Diagrammes marbre en direct : émissions asynchrones et propagation des erreurs',
        'Contre-pression côte à côte : debounceTime, throttleTime, auditTime, sampleTime',
        'Simulateur d’opérateurs : switchMap, mergeMap, concatMap, exhaustMap',
        'Modèles robustes : nouvelle tentative exponentielle et dédoublonnage des requêtes',
      ],
      architectureNotes:
        'Visualiseur réactif sans zone.js reliant directement les Observables RxJS aux Signals Angular.',
    },
    ngrx: {
      title: 'Labo NgRx · SignalStore et architecture Redux',
      badge: '🏛️ Labo d’architecture',
      eyebrow: 'Architecture d’état · NgRx Store et @ngrx/signals',
      summary:
        'Un atelier complet sur les architectures d’état : flux Redux unidirectionnel visualisé, effets asynchrones, SignalStore déclaratif avec entités normalisées et matrice de comparaison.',
      features: [
        'Cycle Redux interactif en 4 étapes (action → reducer → sélecteur → effet)',
        'SignalStore déclaratif avec withEntities(), withComputed() et rxMethod()',
        'Débogage « voyage dans le temps » : instantanés, relecture et retour arrière',
        'Comparatif détaillé : NgRx Store, SignalStore et état par services',
      ],
      architectureNotes:
        'Montre les modèles d’état Angular modernes sans zone.js, entre composition fonctionnelle légère et invariants solides.',
    },
  },
  ar: {
    sky: {
      title: 'مختبر السماء · قبة فلكية ثلاثية الأبعاد ومحرّك تقويم فلكي',
      badge: '🌌 محرّك WebGL ثلاثي الأبعاد',
      eyebrow:
        'علم الفلك والرسوم ثلاثية الأبعاد · WebGL وOrekit مع Spring Boot',
      summary:
        'اختر أي مكان على الأرض، واهبط من المدار إلى سطح الأرض، واستكشف سماء الليل في الوقت الحقيقي: 5000 نجم حقيقي، والكوكبات، وأطوار القمر الدقيقة، والكواكب المرئية، ودرب التبانة، وزخات الشهب.',
      features: [
        'كرة أرضية ثلاثية الأبعاد مع هبوط سلس حتى منظور الراصد على الأرض',
        'سماء من 5000 نجم حقيقي مع رسوم الكوكبات',
        'طور القمر ومواقع الكواكب لأي تاريخ ماضٍ أو قادم',
        'الشفق ونوافذ الظلام ومخطِّط لأفضل ليالي الرصد',
      ],
      architectureNotes:
        'محرّك Three.js دون إطار عمل، يرسم عند الحاجة فقط ويتوقف خارج الشاشة ويتكيّف تلقائيًا ليحافظ على 60 إطارًا في الثانية على الهاتف والحاسوب.',
    },
    rxjs: {
      title: 'مختبر RxJS · مشغّلات التدفق والبنية التفاعلية',
      badge: '🧪 مختبر تفاعلي',
      eyebrow: 'البرمجة التفاعلية · مخططات الكرات والضغط العكسي',
      summary:
        'مختبر تفاعلي لإتقان تدفقات RxJS: مخططات كرات متحركة، ومقارنة المشغّلات، واستراتيجيات الضغط العكسي، والمواضيع متعددة البث، والتكامل مع الإشارات.',
      features: [
        'مخططات كرات حيّة للقيم غير المتزامنة وانتشار الأخطاء',
        'مقارنة الضغط العكسي جنبًا إلى جنب: debounceTime وthrottleTime وauditTime وsampleTime',
        'محاكي المشغّلات: switchMap وmergeMap وconcatMap وexhaustMap',
        'أنماط متينة: إعادة المحاولة بتأخير متزايد وإزالة الطلبات المكررة',
      ],
      architectureNotes:
        'أداة عرض تفاعلية دون zone.js تربط Observables من RxJS مباشرة بإشارات Angular.',
    },
    ngrx: {
      title: 'مختبر NgRx · SignalStore وبنية Redux',
      badge: '🏛️ مختبر البنية',
      eyebrow: 'بنية الحالة · NgRx Store و@ngrx/signals',
      summary:
        'ورشة شاملة لبُنى إدارة الحالة: تدفق Redux أحادي الاتجاه مرئيًا، والتأثيرات غير المتزامنة، وSignalStore التصريحي مع الكيانات المنظَّمة، ومصفوفة مقارنة.',
      features: [
        'دورة Redux تفاعلية من 4 مراحل (إجراء ← مُخفِّض ← مُحدِّد ← تأثير)',
        'SignalStore تصريحي مع withEntities() وwithComputed() وrxMethod()',
        'تصحيح بالسفر عبر الزمن: لقطات وإعادة تشغيل وتراجع',
        'مقارنة مفصّلة بين NgRx Store وSignalStore والحالة عبر الخدمات',
      ],
      architectureNotes:
        'يعرض أنماط الحالة الحديثة في Angular دون zone.js، بين التركيب الوظيفي الخفيف والثوابت المتينة.',
    },
  },
  it: {
    sky: {
      title: 'Sky Lab · Planetario 3D interattivo ed effemeridi celesti',
      badge: '🌌 Motore 3D WebGL',
      eyebrow: 'Astronomia e Grafica 3D · WebGL & Orekit Spring Boot',
      summary:
        'Scegli qualsiasi punto sulla Terra, scendi dall’orbita al suolo ed esplora la volta celeste in tempo reale: 5.000 stelle reali, costellazioni, fasi lunari esatte, pianeti visibili, Via Lattea e sciami meteorici.',
      features: [
        'Globo terrestre 3D con discesa orbitale fluida fino alla prospettiva dell’osservatore',
        'Cielo stellato in tempo reale con 5.000 stelle reali e tracciati delle costellazioni',
        'Effemeridi esatte di fasi lunari e posizioni planetarie per qualsiasi data storica o futura',
        'Crepuscoli astronomici, finestre di buio profondo e pianificatore delle migliori notti',
      ],
      architectureNotes:
        'Motore Three.js framework-free con rendering on-demand, pausa automatica fuori schermo e adattamento prestazionale per garantire 60 fps su smartphone e desktop.',
    },
    rxjs: {
      title: 'Laboratorio RxJS · Operatori di flusso e architettura reattiva',
      badge: '🧪 Lab Reattivo',
      eyebrow: 'Programmazione Reattiva · Diagrammi a biglie e contropressione',
      summary:
        'Un laboratorio interattivo per padroneggiare i flussi RxJS complessi: diagrammi a biglie (marble) animati, comparatore di operatori, strategie di contropressione, subject multicast e interoperabilità con i Signals.',
      features: [
        'Diagrammi marble dal vivo con emissioni asincrone e propagazione degli errori',
        'Confronto contropressione: debounceTime, throttleTime, auditTime, sampleTime',
        'Simulatore di combinazione operatori: switchMap, mergeMap, concatMap, exhaustMap',
        'Pattern di resilienza enterprise: retry con backoff esponenziale e deduplicazione richieste',
      ],
      architectureNotes:
        'Visualizzatore reattivo zoneless che collega gli Observable RxJS direttamente ai Signals di Angular senza overhead di zone.js.',
    },
    ngrx: {
      title: 'Laboratorio NgRx · SignalStore e architettura Redux',
      badge: '🏛️ Lab Architetturale',
      eyebrow: 'Architettura di Stato · NgRx Store e @ngrx/signals',
      summary:
        'Un banco di prova completo sulle architetture di stato: flusso unidirezionale Redux visualizzato, effetti asincroni, SignalStore dichiarativo con normalizzazione delle entità e matrice comparativa.',
      features: [
        'Ciclo Redux interattivo in 4 fasi (Dispatch Action → Reducer → Selector → Effect)',
        'SignalStore dichiarativo con withEntities(), withComputed() e pipeline rxMethod()',
        'Pannello di time-travel debugging: snapshot di stato, replay e rollback',
        'Confronto dettagliato: NgRx Store, SignalStore e stato basato su servizi',
      ],
      architectureNotes:
        'Dimostra i moderni pattern di stato di Angular senza zone.js, combinando composizione funzionale leggera e invarianti enterprise rigorosi.',
    },
  },
  de: {
    sky: {
      title: 'Sky Lab · Interaktives 3D-Planetarium & Himmelsephemeriden',
      badge: '🌌 3D-WebGL-Engine',
      eyebrow: 'Astronomie & 3D-Computergrafik · WebGL & Orekit Spring Boot',
      summary:
        'Wähle einen beliebigen Ort auf der Erde, tauche vom Orbit auf Bodenhöhe ab und erkunde den Nachthimmel in Echtzeit: 5.000 reale Sterne, Sternbilder, exakte Mondphasen, sichtbare Planeten, Milchstraße und Sternschnuppen.',
      features: [
        'Interaktiver 3D-Erdglobus mit stufenlosem Orbitalflug bis zur Beobachterperspektive',
        'Echtzeit-Sternenhimmel aus 5.000 realen Sternen mit projizierten Sternbildfiguren',
        'Exakte Mondphasen- und Planetenpositionsberechnungen für beliebige historische oder künftige Daten',
        'Astronomische Dämmerung, Dunkelfenster und Beobachtungsplaner',
      ],
      architectureNotes:
        'Framework-freie Three.js-Engine mit On-Demand-Rendering, Off-Screen-Pause und automatischer Leistungsskalierung für stabile 60 fps auf Mobilgeräten und Desktops.',
    },
    rxjs: {
      title: 'RxJS-Praxislabor · Stream-Operatoren & Reaktive Architektur',
      badge: '🧪 Reaktives Labor',
      eyebrow: 'Reaktive Programmierung · Marble-Diagramme & Gegendruck',
      summary:
        'Ein interaktives Experimentierfeld zur Beherrschung von RxJS-Datenströmen: Animierte Marble-Diagramme, Operator-Vergleiche, Backpressure-Strategien, Multicast-Subjects und Signal-Interoperabilität.',
      features: [
        'Interaktive Marble-Diagramme mit asynchronen Emissionen und Fehlerfortpflanzung',
        'Backpressure-Direktvergleich: debounceTime, throttleTime, auditTime, sampleTime',
        'Operator-Simulator im Vergleich: switchMap, mergeMap, concatMap, exhaustMap',
        'Resiliente Produktions-Muster: Exponentielles Retry-Backoff und Request-Deduplizierung',
      ],
      architectureNotes:
        'Zoneless reaktive Pipeline, die RxJS-Observables ohne Zone.js-Overhead direkt mit Angular Signals verbindet.',
    },
    ngrx: {
      title: 'NgRx-Zustandslabor · SignalStore & Redux-Workbench',
      badge: '🏛️ Architektur-Labor',
      eyebrow: 'State-Architektur · NgRx Store & @ngrx/signals',
      summary:
        'Umfassende Workbench für Enterprise-State-Architekturen: Unidirektionaler Redux-Datenfluss visualisiert, asynchrone Effekte, deklarativer SignalStore mit Entitäts-Normalisierung und Vergleichsmatrix.',
      features: [
        'Interaktiver 4-Stufen-Redux-Zyklus (Action Dispatch → Reducer Transition → Selector Query → Effect Execution)',
        'Deklarativer SignalStore mit withEntities(), withComputed() und rxMethod() Pipelines',
        'Time-Travel-Debugging: State-Snapshots, Replay-Steuerung und Rollback',
        'Architektur-Vergleich: NgRx Store vs. SignalStore vs. Service-basierter State',
      ],
      architectureNotes:
        'Demonstriert moderne Angular-State-Muster ohne Zone.js – verbindet leichtgewichtige funktionale Komposition mit robusten Enterprise-Invarianten.',
    },
  },
};

const STANDALONE_APP_ORIGINS: Readonly<
  Record<string, { readonly dev: string; readonly prod: string }>
> = {
  lighting: {
    dev: 'http://localhost:4309',
    prod: 'https://product-lighting.ahmed-hrichi.workers.dev',
  },
  strategy: {
    dev: 'http://localhost:4303',
    prod: 'https://product-strategy.ahmed-hrichi.workers.dev',
  },
  dispatch: {
    dev: 'http://localhost:4306',
    prod: 'https://product-dispatch.ahmed-hrichi.workers.dev',
  },
  studylm: {
    dev: 'http://localhost:4307',
    prod: 'https://product-studylm.ahmed-hrichi.workers.dev',
  },
  whatsapp: {
    dev: 'http://localhost:4308',
    prod: 'https://product-whatsapp.ahmed-hrichi.workers.dev',
  },
  basecamp: {
    dev: 'http://localhost:4310',
    prod: 'https://product-basecamp.ahmed-hrichi.workers.dev',
  },
  learning: {
    dev: 'http://localhost:4311',
    prod: 'https://product-learning.ahmed-hrichi.workers.dev',
  },
  'system-design': {
    dev: 'http://localhost:4312',
    prod: 'https://product-system-design.ahmed-hrichi.workers.dev',
  },
  greenhouse: {
    dev: 'http://localhost:4313',
    prod: 'https://product-greenhouse.ahmed-hrichi.workers.dev',
  },
  serracalc: {
    dev: 'http://localhost:4314',
    prod: 'https://product-serracalc.ahmed-hrichi.workers.dev',
  },
  'code-route': {
    dev: 'http://localhost:4321',
    prod: 'https://product-code-route.ahmed-hrichi.workers.dev',
  },
  studytrack: {
    dev: 'http://localhost:4316',
    prod: 'https://product-studytrack.ahmed-hrichi.workers.dev',
  },
  sky: {
    dev: 'http://localhost:4302',
    prod: 'https://lab-sky.ahmed-hrichi.workers.dev',
  },
  rxjs: {
    dev: 'http://localhost:4304',
    prod: 'https://lab-rxjs.ahmed-hrichi.workers.dev',
  },
  ngrx: {
    dev: 'http://localhost:4305',
    prod: 'https://lab-ngrx.ahmed-hrichi.workers.dev',
  },
};

/**
 * Resolves the standalone origin for a federated app or lab (`tools/federation/remotes.json`),
 * or `null` when an app runs only inside the portfolio shell.
 */
export function resolveStandaloneAppUrl(
  id: string,
  isLocalHost: boolean,
): string | null {
  const origin = STANDALONE_APP_ORIGINS[id];
  if (!origin) return null;
  return isLocalHost ? origin.dev : origin.prod;
}

const STANDALONE_COPY: Record<
  SiteLanguage,
  { readonly standaloneCta: string; readonly opensNewTab: string }
> = {
  ar: {
    standaloneCta: 'فتح التطبيق المستقل',
    opensNewTab: 'يفتح في تبويب جديد',
  },
  fr: {
    standaloneCta: 'Ouvrir en autonome',
    opensNewTab: 'ouvre un nouvel onglet',
  },
  it: {
    standaloneCta: 'Apri standalone',
    opensNewTab: 'si apre in una nuova scheda',
  },
  de: {
    standaloneCta: 'Eigenständig öffnen',
    opensNewTab: 'öffnet in einem neuen Tab',
  },
  en: {
    standaloneCta: 'Open standalone',
    opensNewTab: 'opens in a new tab',
  },
};

@Component({
  selector: 'ah-apps-page',
  standalone: true,
  imports: [
    AhButton,
    AhScrollHint,
    Badge,
    NgTemplateOutlet,
    RouterLink,
    SectionHeading,
    Tag,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './apps-page.html',
  styleUrl: './apps-page.scss',
})
export class AppsPage {
  private readonly document = inject(DOCUMENT);
  private readonly isLocalHost = signal(false);
  /** The site's language, set by the header's switch (PreferencesStore). */
  readonly currentLang = inject(PreferencesStore).language;
  protected readonly standaloneCopy = computed(
    () => STANDALONE_COPY[this.currentLang()] ?? STANDALONE_COPY.en,
  );
  /** "Go" arrows point the way the text reads. */
  protected readonly arrow = computed(() =>
    this.currentLang() === 'ar' ? '←' : '→',
  );
  /** External-launch arrows match reading direction. */
  protected readonly externalArrow = computed(() =>
    this.currentLang() === 'ar' ? '↖' : '↗',
  );

  standaloneUrl(id: string): string | null {
    return resolveStandaloneAppUrl(id, this.isLocalHost());
  }

  readonly t = computed(() => {
    const l = this.currentLang();
    switch (l) {
      case 'ar':
        return {
          heroEyebrow: 'هندسة المحفظة والحلول البرمجية',
          heroHeading: 'التطبيقات والمختبرات الهندسية التفاعلية',
          heroLead:
            'استكشف منصات الإنتاج والمختبرات الهندسية المتقدمة المبنية بتقنيات Angular 22 Zoneless وNative Federation وThree.js WebGL وNestJS وهياكل الحالة التفاعلية. جميع المنصات أدناه تفاعلية بالكامل وموثقة بدقة.',
          jumpProduction: 'تطبيقات الإنتاج',
          jumpLabs: 'المختبرات الهندسية التفاعلية',
          prodEyebrow: 'المنصات التجارية والهندسية',
          prodHeading: 'تطبيقات بيئة الإنتاج المباشرة',
          prodLead:
            'أنظمة برمجية متكاملة مصممة لسير العمل الواقعي، والعمليات الموزعة، والحوسبة التي تركز أولاً على الخصوصية.',
          labsEyebrow: 'البحوث التخصصية والأدوات',
          labsHeading: 'المختبرات الهندسية التفاعلية',
          labsLead:
            'بيئات عمل عملية توضح رسوميات الحاسوب ثلاثية الأبعاد WebGL، تدفقات البرمجة التفاعلية المعقدة، وهياكل الحالة الحديثة.',
          keyCapabilities: 'المميزات والقدرات الرئيسية',
          stack: 'التقنيات',
          jumpNav: 'أقسام الصفحة',
          interactiveExperiments: 'التجارب التفاعلية:',
          architectureTitle: 'الهندسة المعمارية والأمان:',
          howToTestTitle: 'طريقة التجربة:',
          launchPrefix: 'تشغيل',
          expandTicket: 'التفاصيل',
          collapseTicket: 'إخفاء التفاصيل',
          expandAll: 'إظهار كل التفاصيل',
          collapseAll: 'إخفاء كل التفاصيل',
        };
      case 'fr':
        return {
          heroEyebrow: 'Architecture de Portfolio & Solutions',
          heroHeading: 'Applications & Laboratoires Interactifs',
          heroLead:
            "Explorez des plateformes de production et des bancs d'essai d'ingénierie spécialisés conçus avec Angular 22 Zoneless, Native Federation, Three.js WebGL, NestJS et des architectures d'état réactives. Chaque système ci-dessous est 100% interactif et documenté.",
          jumpProduction: 'Applications de Production',
          jumpLabs: "Laboratoires d'Ingénierie",
          prodEyebrow: 'Plateformes Métier & Commerciales',
          prodHeading: 'Applications en Production',
          prodLead:
            'Systèmes complets conçus pour de véritables flux opérationnels, la logistique distribuée et la confidentialité des données.',
          labsEyebrow: 'Recherche Appliquée & Outillage',
          labsHeading: "Laboratoires d'Ingénierie Interactifs",
          labsLead:
            "Bancs d'essai interactifs démontrant le rendu 3D WebGL, les flux réactifs RxJS complexes et les architectures d'état modernes.",
          keyCapabilities: 'Capacités & Fonctionnalités Clés',
          stack: 'Stack',
          jumpNav: 'Sections de la page',
          interactiveExperiments: 'Expériences Interactives :',
          architectureTitle: 'Architecture & Sécurité :',
          howToTestTitle: 'Comment tester :',
          launchPrefix: 'Lancer',
          expandTicket: 'Détails',
          collapseTicket: 'Masquer les détails',
          expandAll: 'Tout afficher',
          collapseAll: 'Tout masquer',
        };
      case 'it':
        return {
          heroEyebrow: 'Architettura del Portfolio & Soluzioni',
          heroHeading: 'Applicazioni & Laboratori Interattivi',
          heroLead:
            'Esplora piattaforme pronte per la produzione e banchi di prova ingegneristici specializzati realizzati con Angular 22 Zoneless, Native Federation, Three.js WebGL, NestJS e architetture di stato reattive. Ogni sistema qui sotto è completamente interattivo e documentato.',
          jumpProduction: 'Applicazioni di Produzione',
          jumpLabs: 'Laboratori di Ingegneria',
          prodEyebrow: 'Piattaforme Aziendali & Industriali',
          prodHeading: 'Applicazioni in Produzione',
          prodLead:
            'Sistemi full-stack progettati per flussi operativi reali, logistica distribuita ed elaborazione orientata alla massima privacy.',
          labsEyebrow: 'Ricerca Applicata & Strumenti',
          labsHeading: 'Laboratori di Ingegneria Interattivi',
          labsLead:
            'Banchi di lavoro pratici che dimostrano la computer grafica 3D WebGL, complessi flussi reattivi RxJS e moderne architetture di stato.',
          keyCapabilities: 'Caratteristiche e Funzionalità Chiave',
          stack: 'Stack',
          jumpNav: 'Sezioni della pagina',
          interactiveExperiments: 'Esperimenti Interattivi:',
          architectureTitle: 'Architettura & Protezione Quote:',
          howToTestTitle: 'Come testare:',
          launchPrefix: 'Avvia',
          expandTicket: 'Dettagli',
          collapseTicket: 'Nascondi dettagli',
          expandAll: 'Mostra tutti i dettagli',
          collapseAll: 'Nascondi tutti i dettagli',
        };
      case 'de':
        return {
          heroEyebrow: 'Portfolio-Architektur & Softwarelösungen',
          heroHeading: 'Anwendungen & Interaktive Labore',
          heroLead:
            'Erkunden Sie produktionsreife Plattformen und spezialisierte Ingenieur-Workbenches, entwickelt mit zoneless Angular 22, Native Federation, Three.js WebGL, NestJS und reaktiven Zustandsarchitekturen. Jedes System ist vollständig interaktiv und dokumentiert.',
          jumpProduction: 'Produktionsanwendungen',
          jumpLabs: 'Ingenieur-Labore',
          prodEyebrow: 'Unternehmensplattformen & Industrie',
          prodHeading: 'Anwendungen im Produktiveinsatz',
          prodLead:
            'Ganzheitliche, domänengetriebene Systeme für reale Geschäftsprozesse, verteilte Abläufe und datenschutzorientierte Berechnungen.',
          labsEyebrow: 'Angewandte Forschung & Tooling',
          labsHeading: 'Interaktive Ingenieur-Labore',
          labsLead:
            'Praxisorientierte Workbenches zur Demonstration von 3D-WebGL-Computergrafik, komplexen reaktiven RxJS-Streams und modernen Zustandsarchitekturen.',
          keyCapabilities: 'Wesentliche Fähigkeiten & Funktionen',
          stack: 'Stack',
          jumpNav: 'Seitenabschnitte',
          interactiveExperiments: 'Interaktive Experimente:',
          architectureTitle: 'Architektur & Kontingentschutz:',
          howToTestTitle: 'Testanleitung:',
          launchPrefix: 'Starten',
          expandTicket: 'Details',
          collapseTicket: 'Details ausblenden',
          expandAll: 'Alle Details zeigen',
          collapseAll: 'Alle Details ausblenden',
        };
      case 'en':
      default:
        return {
          heroEyebrow: 'Portfolio Architecture & Solutions',
          heroHeading: 'Applications & Interactive Labs',
          heroLead:
            'Explore production-grade platforms and specialized engineering workbenches built with modern zoneless Angular 22, Native Federation, Three.js WebGL, NestJS, and reactive state architectures. Every platform below is fully interactive and documented.',
          jumpProduction: 'Production Applications',
          jumpLabs: 'Interactive Engineering Labs',
          prodEyebrow: 'Commercial Platforms',
          prodHeading: 'Production Applications',
          prodLead:
            'Full-stack, domain-driven systems designed for real business workflows, distributed operations, and privacy-first computation.',
          labsEyebrow: 'Specialized Research & Tooling',
          labsHeading: 'Interactive Engineering Labs',
          labsLead:
            'Hands-on interactive workbenches demonstrating 3D WebGL computer graphics, complex reactive streams, and modern state architectures.',
          keyCapabilities: 'Key Capabilities & Features',
          stack: 'Stack',
          jumpNav: 'Page sections',
          interactiveExperiments: 'Interactive Experiments:',
          architectureTitle: 'Architecture & Quota Safeguards:',
          howToTestTitle: 'How to test:',
          launchPrefix: 'Launch',
          expandTicket: 'Details',
          collapseTicket: 'Hide details',
          expandAll: 'Show all details',
          collapseAll: 'Hide all details',
        };
    }
  });

  /**
   * Cards open compact (what it is, and how to launch it); "Details" adds
   * the stack, capabilities and architecture notes. These are the open ones.
   */
  readonly expandedCardIds = signal<Set<string>>(new Set());

  isCollapsed(id: string): boolean {
    return !this.expandedCardIds().has(id);
  }

  toggleCard(id: string, event?: Event): void {
    event?.stopPropagation();
    this.expandedCardIds.update((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  readonly allAppIds = computed(() => [
    ...this.productionApps().map((a) => a.id),
    ...this.engineeringLabs().map((l) => l.id),
  ]);

  readonly areAllCollapsed = computed(() => {
    const all = this.allAppIds();
    return all.length > 0 && all.every((id) => this.isCollapsed(id));
  });

  toggleAll(): void {
    this.expandedCardIds.set(
      this.areAllCollapsed() ? new Set(this.allAppIds()) : new Set(),
    );
  }

  private filterApps(apps: AppItem[]): AppItem[] {
    return apps.filter((app) => isAppEnabled(app.id));
  }

  protected readonly productionApps = computed<AppItem[]>(() => {
    const l = this.currentLang();
    if (l === 'ar') {
      return this.filterApps([
        {
          id: 'lighting',
          title:
            'LuxPath (SolarLux) · منصة هندسة الإنارة العمومية والطاقة الشمسية',
          category: 'production',
          badge: {
            label: '☀️ الإنارة والطاقة الشمسية',
            variant: 'success',
            pulse: true,
          },
          eyebrow:
            'الهندسة المدنية والضوئية الميدانية · EN 13201 / Eurocode 7 / NF EN 206',
          summary:
            'منصة هندسية ميدانية متكاملة لمهندسي ومشرفي تركيب الإنارة العامة (الشبكة التقليدية والأعمدة الشمسية المستقلة). حساب تباعد الأعمدة وفق EN 13201، التحقق من عمق الحفر والكتل الخرسانية وفق Eurocode 7، اختبار هبوط الخرسانة ومقاومة 7 أيام، ميزان شاقولي رقمي لانحراف الأعمدة (EN 40)، مقياس مسافات وارتفاع بالكاميرا، وخريطة تفاعلية لتحديد مواقع الأعمدة دون إنترنت.',
          route: '/apps/lighting',
          icon: '💡',
          ctaLabel: 'LuxPath',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Leaflet OpenStreetMap',
            'DeviceOrientation Gyroscope',
            'Camera WebRTC',
            'IndexedDB Local Storage',
            'Trilingual RTL (FR/AR/EN)',
            'NgRx SignalStore',
          ],
          features: [
            'حساب تباعد الأعمدة والشدة الضوئية وفق معيار EN 13201 (فئات الطرق M و C و P)',
            'التحقق من كتل الأساس الخرسانية ومقاومة الرياح تحت معيار Eurocode 7',
            'التحقق من جودة الخرسانة واختبار مخروط أبرامز ومقاومة 7 أيام وفق NF EN 206',
            'ميزان شاقولي رقمي لانحراف واستقامة العمود مع خطوات تعديل الصواميل (EN 40)',
            'مقياس مسافات وارتفاع الأعمدة عبر كاميرا الهاتف وزاوية الميلان',
            'خريطة جغرافية تفاعلية لتحديد مواقع الأعمدة وحساب المسافات بنظام GPS',
            'حساب أحجام الألواح الشمسية وبطاريات LiFePO4 مع فترات التعتيم الليلي',
            'تصدير تذكيرات المواعيد للتقويم (.ics) وإرسال البريد بنقرة واحدة',
          ],
          architectureNotes:
            'معمارية تعمل 100% دون الحاجة إلى إنترنت، مع حفظ المشاريع وسجلات الفحص محلياً في IndexedDB.',
        },
        {
          id: 'autosphere',
          title:
            'AutoSphere · صالة عرض رقمية وتطبيق ضبط سيارات كهربائية ثلاثي الأبعاد',
          category: 'production',
          badge: {
            label: '🚗 Contentful CDA + سيارات 800V',
            variant: 'accent',
            pulse: true,
          },
          eyebrow:
            'التجربة الرقمية للسيارات · إدارة المحتوى دون رأس Contentful وتكوين فوري',
          summary:
            'صالة عرض سيارات وتطبيق ضبط سيارات كهربائية فوري مبني لتحقيق صفر تحول في التصميم (CLS = 0) وسرعة استجابة فائقة (INP < 50ms). يتكامل مع CMS بدون رأس Contentful مع معاينة مباشرة وتزامن في الكتالوج، واختيار محركات 800V، وعينات ألوان طلاء متعددة، وحساب تأثير العجلات على مدى WLTP، وحسابات تأجير فوري.',
          route: '/apps/autosphere',
          icon: '⚡',
          ctaLabel: 'AutoSphere',
          stack: [
            'Zoneless Angular 22 Signals',
            'Contentful CDA & Live Preview',
            'Design System (@ah/ui)',
            'Vector SVG Zero-CLS Engine',
            'Core Web Vitals Optimized',
          ],
          features: [
            'تكامل Contentful Headless CMS: معاينة المسودات وتزامن بيانات الفئات والألوان والخيارات',
            'منصة عرض متجهية Zero-CLS بنسبة 16:9 وزوايا ثلاثية الأبعاد ومخطط هندسي',
            'محرك دهان ديناميكي بتأثيرات لماعة وميتاليك ومطفأة عبر نظام التصميم',
            'إعادة حساب مدى WLTP فوري وفق ديناميكا الهواء وأبعاد العجلات',
            'حساب خطة التمويل والتأجير الشهري التفاعلي',
            'إصدار كود حجز وتخصيص سيارة مع دفعة مقدمة رمزية',
          ],
          architectureNotes:
            'مخزن إشارات تفاعلي zoneless متصل مباشرة بـ Contentful CDA بدون أي طلبات صور معطلة للحصول على LCP < 0.4 ثانية.',
        },
        {
          id: 'basecamp',
          title: 'Basecamp · مخطط رحلات التخييم',
          category: 'production',
          badge: { label: '🏕️ تخييم ونجوم', variant: 'success' },
          eyebrow: 'الطقس · رصد السماء · قوائم الحقيبة · يعمل دون اتصال',
          summary:
            'خطّط لرحلة تخييم على هاتفك: حدّد مكان المخيم على الخريطة، وتابع توقعات الطقس حتى 16 يومًا مع تنبيهات الصقيع والرياح والمطر، واعرف أفضل ليلة لرصد النجوم (ساعات الظلام، القمر، زخات الشهب)، وجهّز قائمة حقيبة على مقاس المجموعة، ثم شارك الرحلة مع أصدقائك برابط دون حساب ولا خادم.',
          route: '/apps/basecamp',
          icon: '🏕️',
          ctaLabel: 'Basecamp',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Leaflet OpenStreetMap',
            'Open-Meteo API',
            'astronomy-engine',
            'CompressionStream share links',
            'IndexedDB Local Storage',
            'Trilingual RTL (FR/AR/EN)',
            'NgRx SignalStore',
          ],
          features: [
            'مكان المخيم على خريطة OpenStreetMap مع البحث وتحديد الموقع',
            'توقعات Open-Meteo يومًا بيوم مع تنبيهات الصقيع والرياح والمطر والحر',
            'ليالي الرحلة محسوبة على الهاتف: الظلام التام، طور القمر، الشهب، ونتيجة للرصد',
            'رابط إلى مختبر السماء لرؤية نجوم أفضل ليلة',
            'قائمة حقيبة حسب نوع الرحلة وعدد المشاركين والليالي، مع توزيع من يحضر ماذا',
            'أغراض يضيفها الطقس تلقائيًا (غطاء مشمّع، طبقة دافئة، حبال شدّ)',
            'جرد المعدات الشخصية لمعرفة ما يجب شراؤه أو استعارته',
            'مشاركة الرحلة برابط مضغوط في جزء العنوان، ونسخة احتياطية JSON',
          ],
          architectureNotes:
            'يعمل دون اتصال: الرحلات والمعدات وآخر توقعات في IndexedDB، وحسابات السماء على الجهاز.',
        },
        {
          id: 'alarm-engine',
          title: 'Nightly Alarm Decision Engine · محرك قرارات المنبه الليلي',
          category: 'production',
          badge: { label: '🌙 بروتوكول النوم', variant: 'accent', pulse: true },
          eyebrow: 'التكرار المتباعد وجدولة العادات اليومية · د-3 / د-7 / د-14',
          summary:
            'خوارزمية ليلية دقيقة تنظم مواعيد الاستيقاظ والمراجعة الذكية وتنهي العشوائية. أجب عن استبيان سريع حول أداء التعلم اليوم، ليحسب المحرك مراجعات التكرار المتباعد (بعد 3 و 7 و 14 يوماً)، ويكتشف محطات التثبيت كل 6 فصول، ويولد عناوين منبهات الغد الجاهزة للنسخ بنقرة واحدة.',
          route: '/apps/alarm-engine',
          icon: '⏰',
          ctaLabel: 'المنبهات الليلية',
          stack: [
            'Zoneless Angular 22',
            'Spaced Repetition Engine',
            'IndexedDB & Local Storage',
            '@ah/ui Design Tokens',
            'Mobile-First Dark Mode',
          ],
          features: [
            'قائمة تفاعلية لطقوس النوم في 9 خطوات مع شريط تقدم لحظي',
            'استبيان تشخيصي قبل النوم يقيس إنجاز الفصول ونتائج الاختبارات',
            'تحديد تلقائي للفصول الضعيفة والمهام البرمجية المرحلة للغد',
            'قاعدة الترحيل التلقائي: ترحيل المراجعات الفائتة لمنبه 06:00 دون تشويه تواريخ الدراسة الأصلية',
            'اكتشاف أيام التثبيت الشامل (محطة 6 فصول أو 3 فصول ضعيفة فأكثر)',
            'قوالب طاقة أيام الأسبوع: العادي، الصيام (إغلاق IDE في 15:15)، والاستشفاء',
            'زر نسخ عنوان المنبه بنقرة واحدة لكل فترة ونسخ الجدول الكامل المنسق',
            'جدول تتبع دراسي تفاعلي مع تبديل حالات المراجعة ونسخ احتياطي واستعادة JSON',
            'دليل مرجعي دائم للمنبهات الثمانية لضبط تطبيق الساعة على هاتفك',
          ],
          architectureNotes:
            'حوسبة محلية وخاصة 100% في التخزين المحلي للمتصفح دون إرسال أي بيانات لأي خادم.',
        },
        {
          id: 'dispatch',
          title: 'PulseOps · مركز التحكم اللوجستي وعمليات التوزيع',
          category: 'production',
          badge: {
            label: '🟢 مباشر بالإنتاج',
            variant: 'success',
            pulse: true,
          },
          eyebrow: 'إدارة اللوجستيات والمقاولين الفرعيين · لندن',
          summary:
            'مركز قيادة متكامل للتنسيق اللوجستي التجاري وإدارة المغاسل والفنادق. إدارة الاستلام اليومي، وتخطيط مسارات السائقين، وبيانات المقاولين الفرعيين، وتتبع القطع المفقودة، وتقارير تسليم الورديات آلياً.',
          route: '/apps/dispatch',
          icon: '🧺',
          ctaLabel: 'PulseOps',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NestJS REST API',
            'MongoDB Atlas M0',
            'AES-256-GCM',
            'PBKDF2 Auth',
            'NgRx SignalStore',
          ],
          features: [
            'لوحة كانبان بـ 6 مراحل لحظية لتتبع الطلبيات من الاستلام حتى الفوترة',
            'توزيع أسطول السائقين وترتيب محطات التوصيل مع طلب رحلات الطوارئ',
            'إدارة مصانع المقاولين الفرعيين وتتبع السعة وجودة الغسيل',
            'محاكاة مركز رسائل واتساب مع العملاء والسائقين ووحدات الإنتاج',
            'إثبات التسليم الرقمي (POD) مع التقاط التوقيع ورمز بوابة التحميل',
            'تقارير تسليم الوردية التلقائية مع قائمة الحوادث والمتابعات',
          ],
          architectureNotes:
            'حماية مشددة لقواعد البيانات مع تشفير AES-256-GCM للبيانات الحساسة كأرقام الهواتف والتواقيع.',
        },
        {
          id: 'strategy',
          title: 'StrategyApp · محرك التخطيط المالي وتوقعات الثروة',
          category: 'production',
          badge: { label: '⚡ منصة تفاعلية', variant: 'accent' },
          eyebrow: 'التكنولوجيا المالية · محاكاة السيناريوهات وموازنة التدفقات',
          summary:
            'منصة استشراف مالي متعددة السيناريوهات تحسب صافي الثروة، وفترات الأمان المالي، ومعدلات الادخار وصناديق الطوارئ عبر سنوات دون إرسال أي بيانات مالية حساسة لخوادم خارجية.',
          route: '/apps/strategy',
          icon: '📈',
          ctaLabel: 'StrategyApp',
          stack: [
            'Angular 22',
            'NgRx SignalStore',
            'Chart.js',
            'IndexedDB Local Storage',
            'PDF Export Engine',
            '@ah/ui Design Tokens',
          ],
          features: [
            'محاكاة السيناريوهات المالية (الأساسي، الادخار المكثف، المحافظ، التحول المهني)',
            'دفتر أستاذ تفاعلي بقيد مزدوج مع تتبع بنود الدخل والمصروفات',
            'توقعات بيانية لحظية لصافي الثروة ورسوم تفاعلية',
            'تصدير تقرير مالي تنفيذي بصيغة PDF بنقرة واحدة',
          ],
          architectureNotes:
            'حوسبة محلية 100% مع خصوصية مطلقة للبيانات في IndexedDB دون أي اتصال خارجي.',
        },
        {
          id: 'studylm',
          title: 'StudyLM · منصة التقييم والتدريب الهندسي بالذكاء الاصطناعي',
          category: 'production',
          badge: {
            label: 'دروس تفاعلية بدون اتصال وتدريبات برمجية',
            variant: 'accent',
          },
          eyebrow: 'دروس تطبيقية مرئية ومسارات تدريبية خطوة بخطوة',
          summary:
            'منصة تعليمية تفاعلية تتضمن 7 دروس مبنية بدون اتصال بالإنترنت، مع محاكاة مرئية متدرجة، وتتبع لتنفيذ الشيفرة البرمجية، بالإضافة إلى تدريبات ذكية وبطاقات استذكار موثقة.',
          route: '/apps/studylm',
          icon: '📚',
          ctaLabel: 'StudyLM',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'n8n AI Workflow Engine',
            'Multi-Model AI (Llama & Qwen)',
            'NgRx SignalStore',
            'Dexie IndexedDB',
          ],
          features: [
            'حاجز ذكي يضمن اقتصار المواضيع على هندسة البرمجيات وتطوير الأنظمة',
            'تفكيك المناهج إلى فصول وأقسام ذرية مستندة إلى التوثيق الرسمي (MDN, React, PostgreSQL)',
            'بطاقات استذكار فنية مع أمثلة برمجية، ودروس تفاعلية خطوة بخطوة',
            'اختبارات تشخيصية بـ 4 خيارات مع شرح مفصل لسبب صحة الجواب وخطأ الخيارات الأخرى',
          ],
          architectureNotes:
            'تنسيق ذكاء اصطناعي متعدد المستويات عبر n8n مع تبديل تلقائي بين النماذج لضمان التوافر.',
        },
        {
          id: 'system-design',
          title: 'System Design · افهم كيف تكبر الأنظمة',
          category: 'production',
          badge: {
            label: 'دورة تفاعلية مع مختبر لحركة المرور',
            variant: 'info',
          },
          eyebrow: 'دروس خطوة بخطوة على مخطط متساوي القياس متحرك',
          summary:
            'دورة تفاعلية في تصميم الأنظمة والبنية البرمجية: يشرح كل درس فكرة واحدة خطوة بخطوة على مخطط متساوي القياس متحرك مع مقاييس حية، ثم أسئلة تدريب وملخصات ومختبر تصميم يحاكي حركة المرور في النظام الذي تبنيه. يبقى كل شيء هنا في متصفحك.',
          route: '/apps/system-design',
          icon: '🧊',
          ctaLabel: 'System Design',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'Dexie IndexedDB',
            'SVG + Web Animations',
            'Design tokens (paper look)',
          ],
          features: [
            '44 درسًا في 9 وحدات، من طلب واحد إلى تصميم نظام محادثة',
            'كل خطوة تغيّر المخطط ومقاييسه، مع التحكم من لوحة المفاتيح',
            'اختبارات تدريب وملخصات قابلة للطباعة ومختبر تصميم بتحديات',
            'تنضم الأفكار الأساسية إلى مراجعاتك اليومية في Learning Engine',
          ],
          architectureNotes:
            'محتوى الدروس شيفرة مضبوطة الأنواع تُحمَّل عند الحاجة، درس لكل جزء؛ ومخطط كل خطوة دالة نقية تُعاد من عمليات المشهد، فإضافة الدروس لا تغيّر المحرك أبدًا.',
        },
        {
          id: 'greenhouse',
          title: 'Greenhouse Labor Planner · تخطيط يد عاملة الجني',
          category: 'production',
          badge: {
            label: 'لوحة قيادة + تطبيق ميداني دون اتصال',
            variant: 'info',
          },
          eyebrow: 'خطة أسبوعية، نقص العمّال، الأداء والنظافة',
          summary:
            'مخطِّط لليد العاملة في جني البيوت المحمية: حوّل الكيلوغرامات المنتظرة إلى خطة أسبوعية وعدد عمّال، واطّلع على نقص كل يوم وأرسله إلى الموارد البشرية، وتابع الكيلوغرامات في الساعة والصناديق المرفوضة وكلفة اليد العاملة للكيلوغرام مقارنة بالهدف، وراجع مراقبات النظافة التي يمضيها رؤساء الفرق على هواتفهم. يعمل هذا العرض في متصفحك على ضيعة طماطم وهمية مساحتها 32 هكتارًا.',
          route: '/apps/greenhouse',
          icon: '🍅',
          ctaLabel: 'Labour Planner',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'Supabase (Postgres RLS, Auth, Storage)',
            'Dexie IndexedDB (offline field app)',
            'Arabic RTL · French · English',
          ],
          features: [
            'خطة أسبوعية لكل بيت محمي، مع عدد العمّال اللازم كل يوم حسب سرعة الفريق',
            'تقرير النقص للموارد البشرية عبر واتساب أو البريد أو الطباعة',
            'الأداء: كغ في الساعة والصناديق المرفوضة والكلفة للكيلوغرام، مع ترتيب الفرق والعمّال',
            'مراقبة نظافة يومية بالصور والإمضاء، تُراجع بيتًا محميًا بعد آخر',
          ],
          architectureNotes:
            'منافذ ومحوّلات: المخازن نفسها تعمل على Supabase مع أمان على مستوى الأسطر أو على ضيعة تجريبية في الذاكرة، وتطبيق رؤساء الفرق يحفظ دون اتصال ثم يزامن عند توفّر الشبكة.',
        },
        {
          id: 'serracalc',
          title: 'SerraCalc · تدفئة البيوت المحمية ومياهها ومناخها',
          category: 'production',
          badge: {
            label: 'حاسبات هندسية · دون اتصال',
            variant: 'success',
          },
          eyebrow:
            'التدفئة، الأنابيب الجيوحرارية، التهوئة، الوسادة والمراوح، الري، مياه الأمطار',
          summary:
            'عدّة ميدانية لمهندسي البيوت المحمية: صف البيت مرة واحدة، ثم احسب قدرة التدفئة لأبرد ليلة، واستهلاك سنة من الوقود وكلفتها وثاني أكسيد الكربون شهراً بشهر، ومدّ أنابيب الماء الساخن للمياه الجيوحرارية أو للمرجل، وحدّد فتحات التهوئة والمراوح والوسائد المبللة ليوم حار، واحسب ما تشربه الزراعة ونظام الري قطرة قطرة وما يمكن أن تغطيه أمطار السقف. كل معادلة تعرض أرقامها، وتُحفظ النتائج في مشاريع على هاتفك.',
          route: '/apps/serracalc',
          icon: '🌿',
          ctaLabel: 'SerraCalc',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'IndexedDB (offline)',
            'Pure TypeScript engineering domain',
            'Arabic RTL · French · English · Italian · German',
          ],
          features: [
            'قدرة التدفئة القصوى (ASAE EP406) والتدفئة خلال السنة شهراً بشهر، مع الوقود والكلفة وثاني أكسيد الكربون',
            'أنابيب الماء الساخن للمياه الجيوحرارية أو للمرجل: التدفق وأمتار الأنابيب والحلقات والمضخة',
            'التهوئة والتبريد بالوسادة والمراوح: تدفق الهواء والفتحات والمراوح وجدار الوسادة والماء',
            'مياه الزراعة حسب الشمس، وتصميم الري قطرة قطرة، ومياه الأمطار مع حوض يُحاكى شهراً بشهر',
          ],
          architectureNotes:
            'الهندسة في مكتبة TypeScript خالصة مختبرة مقابل حسابات يدوية. النتائج رموز لا جمل، فتتكلم الحسابات نفسها ثلاث لغات، والمشاريع تحفظ المعطيات لا النتائج، فيُعاد حساب النتيجة عند فتحها بالقواعد الحالية.',
        },
        {
          id: 'code-route',
          title: 'قانون الطرقات · دروس وتدريب على القيادة',
          category: 'production',
          badge: { label: 'تعلّم · محاكاة', variant: 'success' },
          eyebrow:
            'القواعد، العلامات، التقاطعات، محاكي قيادة، سيارات قديمة بأعطالها',
          summary:
            'قانون الطرقات التونسي في أحد عشر فصلاً مع اختبارات و183 علامة مرسومة، ومحاكي قيادة يقيس دقّة قراراتك: متى تضغط البنزين، ومتى تغيّر السرعة، وهل تمرّ السيارة من المضيق، ومتى تفرمل. ثلاث عشرة سيارة، من الصغيرة إلى الشاحنة، منها أربع قديمة تتأخر في التشغيل أو تنطفئ أو تسخن.',
          route: '/apps/code-route',
          icon: '🚗',
          ctaLabel: 'قانون الطرقات',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Three.js',
            'Pure TypeScript simulation',
            'Offline',
            'Arabic RTL · French · English',
          ],
          features: [
            'محاكي ثلاثي الأبعاد: قابض وعلبة سرعات ومنحدرات وإشارات ومواقف',
            'كل قرار يُحكم عليه ويُشرح بأرقامه: الأمتار والثواني ودورات المحرّك',
            'عشرة قرارات سريعة: لحظة على الطريق وبضع ثوانٍ واختيار واحد',
            'سيارات قديمة ببطارية ضعيفة أو محرّك يسخن أو فرامل رخوة',
          ],
          architectureNotes:
            'المحاكاة مكتبة TypeScript صرفة: عزم المحرّك والقابض والتماسك والفرامل، مختبَرة دون متصفّح. وترتيب المرور في التقاطعات يحسبه برنامج واحد للدروس والاختبارات والطريق.',
        },
        {
          id: 'studytrack',
          title: 'Study Track · خطة دراسة من 37 أسبوعًا، متزامنة بين أجهزتك',
          category: 'production',
          badge: {
            label: 'خطة دراسة · مزامنة بين الأجهزة',
            variant: 'success',
          },
          eyebrow: 'ساعات اليوم، المصادر، المراحل، التقدّم وفرص التوظيف',
          summary:
            'خطة دراسة من 37 أسبوعًا، من Java وSpring Boot إلى مشروع Full-Stack منشور ووكلاء الذكاء الاصطناعي وتصميم الأنظمة، في تطبيق يعمل دون اتصال: سجّل جلسة بلمسة واحدة، واعرف ممّا تدرس اليوم، وأشّر على المعالم وشروط اجتياز كل مرحلة، وراقب تاريخ الانتهاء المتوقع وهو يتحرك مع تراكم الساعات. يُظهر خط مترو موقعك مقارنة بما تتوقعه الخطة، وتُظهر خريطة كيف ترتبط المهارات ببعضها. يتزامن بين الهاتف والحاسوب دون حساب. واجهة التطبيق بالإنجليزية.',
          // No route: it is a standalone PWA, so Launch opens it in a new tab.
          icon: '🚆',
          ctaLabel: 'Study Track',
          stack: [
            'Zoneless Angular 22',
            'Standalone PWA (service worker, offline)',
            'Signals store with a sync outbox',
            'Sync spaces: Cloudflare Worker and D1, no accounts',
            'Pure TypeScript schedule model',
            'English',
          ],
          features: [
            'اليوم: ساعات الخطة مع تسجيل بلمسة، وما تدرس منه، والمهام المرحّلة، والمعالم القريبة',
            'الأسبوع والتعلّم والخطة: ساعات كل يوم، و72 مصدرًا حسب المرحلة، وخطة فصول كتاب Fluent Python، والتقديرات وشروط الاجتياز',
            'التقدّم: منحنى الإنجاز، والمراحل، وتاريخ الانتهاء المتوقع حسب الساعات المخطّطة أو وتيرة آخر 14 يومًا',
            'الوظائف: الطلبات، ونسبة المقابلات، وفرص الحصول على عرض عند آخر مرحلة',
          ],
          architectureNotes:
            'محلي أولًا في localStorage: كل حفظ يكتب دفعة واحدة المتتبِّع وأوقات تعديله وصندوق المزامنة الصادر. يُقسَّم المتتبِّع إلى سجلات، فتبقى التعديلات التي تتم على جهازين في الوقت نفسه كلها، ويلتحق الجهاز بمساحة مزامنة برمز يُستعمل مرة واحدة بدل الحساب.',
        },
        {
          id: 'learning',
          title: 'Learning Engine · التقط أي فكرة وراجعها في 3 دقائق',
          category: 'production',
          badge: {
            label: 'تكرار متباعد مع شروحات بالذكاء الاصطناعي',
            variant: 'success',
          },
          eyebrow: 'مجموعات يومية بخوارزمية FSRS، وشرح بصوتك، وحديقة للمعرفة',
          summary:
            'محرّك شخصي للتكرار المتباعد تلتقط فيه كل التطبيقات الأفكار: اكتب فكرة أو قلها، فتحصل على شرح قصير بأسلوب فاينمان وأسئلة استرجاع، ثم راجع مجموعة يومية محدودة تستغرق نحو 3 دقائق تُجدولها خوارزمية FSRS. يبدأ هنا فارغًا ويبقى في متصفحك، مع دليل لاستخدامه ولطريقة عمله مع StudyLM.',
          route: '/apps/learning',
          icon: '🧠',
          ctaLabel: 'Learning Engine',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'ts-fsrs (FSRS-6)',
            'NgRx SignalStore',
            'Dexie IndexedDB',
            'NestJS · Cloudflare Workers',
          ],
          features: [
            'مجموعة يومية من 5 إلى 10 بطاقات، تُسحب يمينًا أو أعلى أو يسارًا، مع لوحة المفاتيح والأزرار',
            'شروحات بأسلوب فاينمان وأسئلة استرجاع يكتبها الذكاء الاصطناعي وتتحقق منها مخططات صارمة',
            'سلاسل متسامحة مع أيام تجميد ونافذة إصلاح، ونقاط خبرة، وحديقة تُرسم من مستويات الذاكرة',
            'شرح بالصوت أو بالكتابة، وبطاقات مقارنة، وبطاقات من StudyLM تنضم إلى المراجعات',
          ],
          architectureNotes:
            'محلي أولًا: Dexie على كل جهاز مع صندوق صادر ومزامنة آمنة عند التكرار عبر NestJS؛ وتُشتق ذاكرة FSRS والسلاسل ونقاط الخبرة من أحداث مراجعة تُضاف فقط ولا تُخزَّن أبدًا.',
        },
        {
          id: 'whatsapp',
          title: 'ChatPulse · محلل محادثات واتساب وذكاء العلاقات',
          category: 'production',
          badge: {
            label: '💬 تحليل محلي + ذكاء اصطناعي n8n',
            variant: 'success',
            pulse: true,
          },
          eyebrow: 'تحليلات المراسلة الفورية المعززة بالخصوصية',
          summary:
            'جناح استخباراتي للمحادثات يحلل أرشيفات واتساب (.zip / .txt) في الذاكرة دون رفع الوسائط، ويحسب أوقات الردود، وخريطة النشاط الأسبوعية، وبطاقة الملخص السنوية مع ربط مباشر بـ n8n للتحليل السلوكي.',
          route: '/apps/whatsapp',
          icon: '💬',
          ctaLabel: 'ChatPulse',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Web DecompressionStream',
            'NgRx SignalStore',
            'n8n AI Webhook',
          ],
          features: [
            'فك ضغط وقراءة المحادثات في الذاكرة مع تخطي ملفات الصور والفيديو الكبيرة',
            'كشف تلقائي لتنسيق التاريخ (يوم/شهر مقابل شهر/يوم) لأجهزة iOS و Android',
            'تحليل سرعة الرد ومبادرة المحادثات ومؤشر الرسائل المتتالية',
            'خريطة نشاط أسبوعية 7×24 مع بطاقة ملخص قابلة للمشاركة',
          ],
          architectureNotes:
            'معالجة سحابية صفرية؛ يتم التحليل بالكامل داخل متصفح المستخدم دون تخزين على أي خادم.',
        },
      ]);
    }

    if (l === 'fr') {
      return this.filterApps([
        {
          id: 'lighting',
          title:
            "LuxPath (SolarLux) · Plateforme d'Ingénierie Éclairage Public & Solaire",
          category: 'production',
          badge: {
            label: '☀️ Éclairage Solaire & Réseau',
            variant: 'success',
            pulse: true,
          },
          eyebrow:
            'Génie Civil & Photométrie de Terrain · EN 13201 / Eurocode 7 / NF EN 206',
          summary:
            "Suite technique tout-en-un pour ingénieurs et superviseurs de chantiers d'éclairage public (réseau AC et candélabres solaires autonomes). Calcul d'espacement EN 13201, validation de profondeur de fouille et massifs béton Eurocode 7, formule béton & cône d'Abrams NF EN 206, jauge d'aplomb EN 40, télémètre optique caméra et cartographie GPS hors-ligne.",
          route: '/apps/lighting',
          icon: '💡',
          ctaLabel: 'LuxPath',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Leaflet OpenStreetMap',
            'DeviceOrientation Gyroscope',
            'Camera WebRTC',
            'IndexedDB Local Storage',
            'Trilingual RTL (FR/AR/EN)',
            'NgRx SignalStore',
          ],
          features: [
            "Calcul d'implantation et d'éclairement EN 13201-2 (Ratios S/H, lux moyen et uniformité U0)",
            'Validation géotechnique des massifs béton et prise au vent panneau solaire Eurocode 7',
            "Contrôle formulation béton C25/30, affaissement cône d'Abrams et levage J+7 sous NF EN 206",
            "Niveau à bulle numérique et contrôle de verticalité EN 40 avec correction des écrous d'ancrage",
            'Télémètre optique caméra & clinomètre trigonométrique pour distance sol et hauteur mât',
            'Cartographie terrain GPS OpenStreetMap avec calcul des distances réelles inter-candélabres',
            "Dimensionnement panneau photovoltaïque Wc et batterie LiFePO4 avec profils d'abaissement nocturne",
            'Rappels jalons de chantier par email en 1 clic et téléchargement calendrier (.ics)',
          ],
          architectureNotes:
            'Architecture 100% hors-ligne avec persistance locale IndexedDB et calculs locaux sans aucun serveur externe requis.',
        },
        {
          id: 'autosphere',
          title:
            'AutoSphere · Showroom Digital Automobile Headless & Configurateur 3D',
          category: 'production',
          badge: {
            label: '🚗 Contentful CDA + VE 800V',
            variant: 'accent',
            pulse: true,
          },
          eyebrow:
            'Expérience Numérique Automobile · CMS Headless & Configurateur VE',
          summary:
            'Showroom automobile haute performance et configurateur VE en temps réel conçu pour un CLS nul (CLS = 0) et une réactivité optimale (INP < 50ms). Intègre le CMS headless Contentful (CDA & Live Preview) pour la gestion dynamique du catalogue, le choix des motorisations 800V, des nuanciers multi-finitions, le calcul de l’impact aérodynamique sur l’autonomie WLTP et la simulation de leasing.',
          route: '/apps/autosphere',
          icon: '⚡',
          ctaLabel: 'AutoSphere',
          stack: [
            'Zoneless Angular 22 Signals',
            'Contentful CDA & Live Preview',
            'Design System (@ah/ui)',
            'Moteur Vectoriel SVG Zero-CLS',
            'Optimisation Core Web Vitals',
            'Tokens Design System',
          ],
          features: [
            'Intégration CMS Headless Contentful : Live Preview des brouillons et synchronisation des finitions, teintes et options',
            'Visualiseur Responsive Zero-CLS : Scène vectorielle 16:9 avec angles 3/4 dynamique, profil aérodynamique et plan CAD blueprint',
            'Moteur de Teintes Dynamique : Finitions vernies, métallisées, mates et nacrées via le composant ColorSwatch du Design System',
            'Autonomie WLTP & Aérodynamisme : Recalcul instantané de l’autonomie selon le diamètre des jantes et la traînée aéro',
            'Moteur Financier & Leasing : Mensualité de leasing calculée en temps réel selon l’apport, la durée et les packs d’options',
            'Fiche de Spécification & Réservation : Modal avec récapitulatif complet et génération de jeton de fabrication unique',
          ],
          architectureNotes:
            'Store réactif zoneless Signals sous Angular 22 connecté à Contentful. Rendu vectoriel instantané sans requêtes d’images bloquantes pour un LCP < 0,4s.',
        },
        {
          id: 'basecamp',
          title: 'Basecamp · Planificateur de sorties camping',
          category: 'production',
          badge: { label: '🏕️ Camping & étoiles', variant: 'success' },
          eyebrow: 'Météo · Observation du ciel · Listes de sac · Hors ligne',
          summary:
            'Préparez une sortie camping sur votre téléphone : placez le camp sur la carte, suivez jusqu’à 16 jours de prévisions avec alertes gel, vent et pluie, trouvez la meilleure nuit pour les étoiles (nuit noire, Lune, étoiles filantes), préparez un sac à la taille du groupe, puis partagez la sortie par un lien, sans compte ni serveur.',
          route: '/apps/basecamp',
          icon: '🏕️',
          ctaLabel: 'Basecamp',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Leaflet OpenStreetMap',
            'Open-Meteo API',
            'astronomy-engine',
            'CompressionStream share links',
            'IndexedDB Local Storage',
            'Trilingual RTL (FR/AR/EN)',
            'NgRx SignalStore',
          ],
          features: [
            'Lieu de camp sur une carte OpenStreetMap, avec recherche et position',
            'Prévisions Open-Meteo jour par jour, avec alertes gel, vent, pluie et chaleur',
            'Nuits calculées sur le téléphone : nuit noire, phase de la Lune, étoiles filantes et score d’observation',
            'Lien vers le Sky lab pour voir les étoiles de la meilleure nuit',
            'Liste de sac selon le type de sortie, le groupe et les nuits, avec qui apporte quoi',
            'Articles ajoutés par la météo (bâche, couche chaude, haubans)',
            'Inventaire du matériel pour savoir quoi acheter ou emprunter',
            'Partage par lien compressé dans le fragment de l’URL, et sauvegarde JSON',
          ],
          architectureNotes:
            'Conçu hors ligne : sorties, matériel et dernières prévisions dans IndexedDB, calculs du ciel sur l’appareil.',
        },
        {
          id: 'alarm-engine',
          title: 'Nightly Alarm Decision Engine · Moteur de Décision de Réveil',
          category: 'production',
          badge: { label: '🌙 Protocole Soir', variant: 'accent', pulse: true },
          eyebrow:
            'Répétition Espacée & Planification des Habitudes · J-3 / J-7 / J-14',
          summary:
            "Un algorithme structuré pour la routine du coucher éliminant les réveils aléatoires. Répondez à un court questionnaire sur l'étude du jour : le moteur calcule les révisions J-3/J-7/J-14, signale les faiblesses, détecte les paliers de consolidation à 6 chapitres et génère les intitulés exacts des réveils de demain, prêts à copier en 1 clic.",
          route: '/apps/alarm-engine',
          icon: '⏰',
          ctaLabel: 'Réveils du Soir',
          stack: [
            'Zoneless Angular 22',
            'Spaced Repetition Engine',
            'Stockage Local & Sauvegarde JSON',
            '@ah/ui Design Tokens',
            'Dark Mode Mobile-First',
          ],
          features: [
            'Checklist interactive du rituel du soir en 9 étapes avec barre de progression',
            'Questionnaire diagnostique avec validation des chapitres et scores de quiz',
            'Détection automatique des chapitres critiques (≥ 3 erreurs ou score < 75%) et reports de code',
            'Règle de report Rollover : les révisions non effectuées glissent au réveil de 06h00 sans fausser les dates',
            'Détection des journées de consolidation (palier de 6 chapitres ou ≥ 3 chapitres faibles)',
            'Gabarits énergétiques : Standard, Jeûne (fermeture IDE 15h15) et Récupération (pause totale dès 15h15)',
            'Bouton Copier l’intitulé en 1 clic par créneau et Copier tout le planning formaté',
            'Tableau de suivi d’apprentissage interactif avec bascule des révisions et sauvegarde/restauration JSON',
            'Guide de référence permanent des 8 réveils pour l’application Horloge native',
          ],
          architectureNotes:
            '100% privé et hors-ligne dans le localStorage avec export/import JSON. Architecture réactive par signaux Angular 22 Zoneless.',
        },
        {
          id: 'dispatch',
          title:
            'PulseOps · Centre de Contrôle Opérationnel & Dispatch Logistique',
          category: 'production',
          badge: {
            label: '🟢 Production Live',
            variant: 'success',
            pulse: true,
          },
          eyebrow: 'Logistique Commerciale & Hub Sous-traitance · Londres',
          summary:
            "Centre de commande pour coordinateur logistique dans le secteur hôtelier et pressing commercial. Gestion des réceptions, optimisation des tournées chauffeurs, manifestes d'ateliers sous-traitants et rapports automatiques de fin de shift.",
          route: '/apps/dispatch',
          icon: '🧺',
          ctaLabel: 'PulseOps',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NestJS REST API',
            'MongoDB Atlas M0',
            'AES-256-GCM',
            'PBKDF2 Auth',
            'NgRx SignalStore',
          ],
          features: [
            'Kanban temps réel en 6 étapes (Réception, Lavage, Prêt, Dispatché, Livré, Facturé)',
            "Dispatch flotte chauffeurs avec ordonnancement des arrêts et coursiers d'urgence",
            "Gestion des usines sous-traitantes avec suivi de capacité et fiches d'incidents qualité",
            'Hub de communication WhatsApp simulé (canaux Clients, Chauffeurs et Production)',
            "Preuve de livraison numérique (POD) avec signature et code d'accès quai de chargement",
            'Rapports de transmission de shift automatisés avec récapitulatif des litiges',
          ],
          architectureNotes:
            'Chiffrement AES-256-GCM des données sensibles et régulation stricte des quotas MongoDB Atlas Free Tier.',
        },
        {
          id: 'strategy',
          title:
            'StrategyApp · Simulateur de Projection Financière & Patrimoine',
          category: 'production',
          badge: { label: '⚡ Plateforme Interactive', variant: 'accent' },
          eyebrow: 'Fintech · Modélisation de Scénarios & Trésorerie',
          summary:
            "Plateforme de prévision financière multi-scénarios projetant le patrimoine net, le runway d'urgence et les taux d'épargne sur plusieurs années sans transmettre la moindre donnée financière vers l'extérieur.",
          route: '/apps/strategy',
          icon: '📈',
          ctaLabel: 'StrategyApp',
          stack: [
            'Angular 22',
            'NgRx SignalStore',
            'Chart.js',
            'IndexedDB Local Storage',
            'PDF Export Engine',
            '@ah/ui Design Tokens',
          ],
          features: [
            'Simulations financières multi-scénarios (Base, Épargne offensive, Prudent, Reconversion)',
            'Grand livre interactif en partie double avec ventilation budgétaire',
            'Projections du patrimoine net en temps réel et visualisations graphiques',
            'Export automatisé de rapport de synthèse patrimoniale au format PDF',
          ],
          architectureNotes:
            'Confidentialité absolue : calcul 100% côté client avec base locale IndexedDB et zéro télémétrie.',
        },
        {
          id: 'studylm',
          title:
            "StudyLM · Moteur d'Évaluation & Parcours d'Ingénierie Logicielle IA",
          category: 'production',
          badge: {
            label: 'Leçons interactives hors-ligne & entraînements',
            variant: 'accent',
          },
          eyebrow: 'Leçons visuelles progressives & traceur de code',
          summary:
            "Plateforme d'apprentissage interactive incluant 7 leçons intégrées hors-ligne, des simulations visuelles séquencées, des prédictions actives et un traceur d'exécution de code — accompagnés de parcours et flashcards techniques.",
          route: '/apps/studylm',
          icon: '📚',
          ctaLabel: 'StudyLM',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'n8n AI Workflow Engine',
            'Multi-Model AI (Llama & Qwen)',
            'NgRx SignalStore',
            'Dexie IndexedDB',
          ],
          features: [
            "Garde-fou thématique validant rigoureusement les sujets d'ingénierie logicielle",
            'Décomposition en chapitres et sections atomiques adossées aux documentations officielles',
            'Flashcards techniques approfondies avec extraits de code, et leçons interactives pas à pas',
            'Quiz diagnostiques à 4 choix avec explications détaillées de chaque distracteur',
          ],
          architectureNotes:
            'Orchestration IA multi-paliers via n8n avec basculement automatique Groq 120B / Qwen 27B.',
        },
        {
          id: 'system-design',
          title: 'System Design · Comprendre comment les systèmes grandissent',
          category: 'production',
          badge: {
            label: 'Cours interactif avec un labo de trafic',
            variant: 'info',
          },
          eyebrow: 'Des leçons pas à pas sur un schéma isométrique animé',
          summary:
            'Un cours interactif de conception de systèmes et d’architecture : chaque leçon déroule une idée pas à pas sur un schéma isométrique animé, avec des métriques en direct, puis des questions d’entraînement, des fiches et un Design Lab qui simule le trafic dans le système que vous construisez. Ici, tout reste dans votre navigateur.',
          route: '/apps/system-design',
          icon: '🧊',
          ctaLabel: 'System Design',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'Dexie IndexedDB',
            'SVG + Web Animations',
            'Design tokens (paper look)',
          ],
          features: [
            '44 leçons en 9 modules, d’une simple requête à la conception d’une messagerie',
            'Chaque étape modifie le schéma et ses métriques, au clavier aussi',
            'Quiz d’entraînement, fiches imprimables et un Design Lab avec des défis',
            'Les idées clés rejoignent vos révisions quotidiennes dans le Learning Engine',
          ],
          architectureNotes:
            'Le contenu des leçons est du code typé, chargé à la demande, une leçon par fragment ; le schéma de chaque étape est une fonction pure rejouée à partir d’opérations de scène, si bien qu’ajouter des leçons ne modifie jamais le moteur.',
        },
        {
          id: 'greenhouse',
          title: 'Greenhouse Labor Planner · Main-d’œuvre de récolte',
          category: 'production',
          badge: {
            label: 'Tableau de bord + application terrain hors ligne',
            variant: 'info',
          },
          eyebrow:
            'Plan hebdomadaire, manque d’effectif, performance et hygiène',
          summary:
            'Un planificateur de main-d’œuvre pour la récolte sous serre : transformer les kilos attendus en plan hebdomadaire et en effectif, voir le manque de chaque jour et l’envoyer aux RH, suivre les kg par heure, les caisses refusées et le coût de main-d’œuvre par kg face à l’objectif, et relire les contrôles d’hygiène que les chefs d’équipe signent sur leur téléphone. Cette démo tourne dans votre navigateur sur une ferme de tomates fictive de 32 hectares.',
          route: '/apps/greenhouse',
          icon: '🍅',
          ctaLabel: 'Labour Planner',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'Supabase (Postgres RLS, Auth, Storage)',
            'Dexie IndexedDB (offline field app)',
            'Arabic RTL · French · English',
          ],
          features: [
            'Plan hebdomadaire par serre, avec les ouvriers nécessaires chaque jour selon la cadence de l’équipe',
            'Rapport de manque pour les RH, par WhatsApp, e-mail ou impression',
            'Performance : kg par heure, caisses refusées et coût par kg, équipes et ouvriers classés',
            'Contrôle d’hygiène quotidien avec photos et signature, relu serre par serre',
          ],
          architectureNotes:
            'Ports et adaptateurs : les mêmes stores tournent sur Supabase avec la sécurité au niveau des lignes ou sur une ferme de démonstration en mémoire, et l’application des chefs d’équipe enregistre hors ligne puis synchronise dès qu’il y a du réseau.',
        },
        {
          id: 'serracalc',
          title: 'SerraCalc · Chauffage, eau et climat des serres',
          category: 'production',
          badge: {
            label: 'Calculateurs d’ingénierie · hors ligne',
            variant: 'success',
          },
          eyebrow:
            'Chauffage, tuyaux géothermiques, aération, pad et ventilateurs, irrigation, eau de pluie',
          summary:
            'Une boîte à outils de terrain pour les ingénieurs de serres : décrivez la serre une fois, puis dimensionnez la chaufferie pour la nuit la plus froide, comptez une année de combustible, de coût et de CO₂ mois par mois, posez les tuyaux d’eau chaude pour l’eau géothermale ou une chaudière, dimensionnez ouvrants, ventilateurs et pads pour une journée chaude, et calculez ce que boit la culture, le goutte-à-goutte et la part que la pluie du toit peut couvrir. Chaque formule montre ses chiffres et les résultats s’enregistrent dans des projets sur votre téléphone.',
          route: '/apps/serracalc',
          icon: '🌿',
          ctaLabel: 'SerraCalc',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'IndexedDB (offline)',
            'Pure TypeScript engineering domain',
            'Arabic RTL · French · English · Italian · German',
          ],
          features: [
            'Puissance de chauffage de pointe (ASAE EP406) et chauffage sur l’année mois par mois, avec combustible, coût et CO₂',
            'Tuyaux d’eau chaude pour l’eau géothermale ou une chaudière : débit, mètres de tuyau, boucles et pompe',
            'Aération et refroidissement par pad : débit d’air, ouvrants, ventilateurs, mur de pad et eau',
            'Eau de la culture selon le soleil, goutte-à-goutte, et eau de pluie avec un bassin simulé mois par mois',
          ],
          architectureNotes:
            'L’ingénierie vit dans une bibliothèque TypeScript pure, testée contre des calculs faits à la main. Les résultats portent des codes, pas des phrases : les mêmes calculs parlent trois langues, et les projets gardent les données, jamais les résultats, pour qu’un calcul rouvert soit refait avec les règles actuelles.',
        },
        {
          id: 'code-route',
          title: 'Code de la Route · Cours et simulateur de conduite',
          category: 'production',
          badge: { label: 'Apprentissage · simulation', variant: 'success' },
          eyebrow:
            'Règles, panneaux, carrefours, simulateur, vieilles voitures et leurs pannes',
          summary:
            'Le code de la route tunisien en onze chapitres, avec des tests et 183 panneaux dessinés, et un simulateur qui mesure la justesse de vos décisions : quand accélérer, quand changer de vitesse, si la voiture passe dans un passage étroit, quand freiner. Treize véhicules, de la citadine au camion, dont quatre anciens qui démarrent mal, calent au ralenti ou chauffent.',
          route: '/apps/code-route',
          icon: '🚗',
          ctaLabel: 'Code de la Route',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Three.js',
            'Pure TypeScript simulation',
            'Offline',
            'Arabic RTL · French · English',
          ],
          features: [
            'Un simulateur 3D : embrayage, boîte, côtes, feux, priorités et stationnement',
            'Chaque décision est jugée et expliquée avec ses chiffres : mètres, secondes, tours par minute',
            'Dix décisions rapides : un instant de route, quelques secondes, un choix',
            'De vieilles voitures à la batterie faible, au moteur qui chauffe ou aux freins mous',
          ],
          architectureNotes:
            'La simulation est une bibliothèque TypeScript pure : couple moteur, embrayage, adhérence et freins, testés sans navigateur. Un seul programme calcule l’ordre de passage aux carrefours, pour le cours, les tests et la route.',
        },
        {
          id: 'studytrack',
          title: 'Study Track · Un plan d’études de 37 semaines, synchronisé',
          category: 'production',
          badge: {
            label: 'Plan d’études · synchro entre appareils',
            variant: 'success',
          },
          eyebrow:
            'Heures du jour, ressources, étapes, progression et chances d’embauche',
          summary:
            'Un plan d’études de 37 semaines, de Java et Spring Boot à un projet full-stack déployé, aux agents IA et à la conception de systèmes, en application hors ligne : enregistrez une séance d’un geste, voyez avec quoi étudier aujourd’hui, cochez jalons et critères de passage, et regardez la date de fin projetée bouger à mesure que les heures s’accumulent. Une ligne de métro montre où vous en êtes par rapport au plan, et une carte montre comment les compétences se relient. Il se synchronise entre téléphone et ordinateur, sans compte. L’application est en anglais.',
          // No route: it is a standalone PWA, so Launch opens it in a new tab.
          icon: '🚆',
          ctaLabel: 'Study Track',
          stack: [
            'Zoneless Angular 22',
            'Standalone PWA (service worker, offline)',
            'Signals store with a sync outbox',
            'Sync spaces: Cloudflare Worker and D1, no accounts',
            'Pure TypeScript schedule model',
            'English',
          ],
          features: [
            'Aujourd’hui : les heures prévues avec saisie d’un geste, avec quoi étudier, les tâches reportées et les jalons à portée',
            'Semaine, Apprendre et Plan : les heures de chaque jour, 72 ressources par phase, un plan de lecture de Fluent Python, les estimations et les critères de passage',
            'Progression : courbe d’avancement, étapes, et date de fin projetée selon les heures prévues ou le rythme des 14 derniers jours',
            'Emploi : candidatures, taux d’entretiens et chances d’une offre à la dernière étape',
          ],
          architectureNotes:
            'Local d’abord, dans localStorage : chaque enregistrement écrit en une fois le suivi, l’heure de ses modifications et la file de synchronisation. Le suivi est découpé en enregistrements, si bien que des modifications faites en même temps sur deux appareils sont toutes conservées, et un appareil rejoint un espace de synchronisation avec un code à usage unique plutôt qu’un compte.',
        },
        {
          id: 'learning',
          title: 'Learning Engine · Tout capturer, réviser en 3 minutes',
          category: 'production',
          badge: {
            label: 'Répétition espacée avec explications IA',
            variant: 'success',
          },
          eyebrow:
            'Séries quotidiennes FSRS, restitution orale et jardin des connaissances',
          summary:
            'Un moteur personnel de répétition espacée dans lequel chaque app peut capturer : tapez ou dites une idée, recevez une courte explication à la Feynman et des questions de rappel, puis révisez une série quotidienne plafonnée d’environ 3 minutes, planifiée avec FSRS. Ici, il démarre vide et reste dans votre navigateur, avec un guide d’utilisation et de son fonctionnement avec StudyLM.',
          route: '/apps/learning',
          icon: '🧠',
          ctaLabel: 'Learning Engine',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'ts-fsrs (FSRS-6)',
            'NgRx SignalStore',
            'Dexie IndexedDB',
            'NestJS · Cloudflare Workers',
          ],
          features: [
            'Série quotidienne de 5 à 10 cartes, à glisser à droite, en haut ou à gauche, avec clavier et boutons',
            'Explications à la Feynman et questions de rappel écrites par l’IA, validées par des schémas stricts',
            'Séries indulgentes avec jokers et fenêtre de réparation, XP et un jardin dessiné à partir de la mémoire',
            'Restitution à voix haute ou par écrit, cartes de contraste, et cartes StudyLM qui rejoignent les révisions',
          ],
          architectureNotes:
            'Local d’abord : Dexie sur chaque appareil avec une file d’envoi et une synchronisation idempotente via NestJS ; la mémoire FSRS, les séries et l’XP sont déduits d’événements de révision en ajout seul, jamais stockés.',
        },
        {
          id: 'whatsapp',
          title:
            'ChatPulse · Analyseur de Conversations WhatsApp & Intelligence Relationnelle',
          category: 'production',
          badge: {
            label: '💬 Analyse ZIP Locale + IA n8n',
            variant: 'success',
            pulse: true,
          },
          eyebrow: 'Télémétrie Relationnelle & Respect Strict de la Vie Privée',
          summary:
            "Suite d'analyse d'exports WhatsApp (.txt / .zip) directement dans la mémoire vive sans téléversement de médias. Calcule les temps de latence de réponse, les matrices d'activité 7×24, et se connecte à un webhook n8n pour l'analyse comportementale.",
          route: '/apps/whatsapp',
          icon: '💬',
          ctaLabel: 'ChatPulse',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Web DecompressionStream',
            'NgRx SignalStore',
            'n8n AI Webhook',
          ],
          features: [
            "Extraction d'archive en mémoire via DecompressionStream ignorant les médias lourds",
            'Détection intelligente des formats de date iOS et Android (JJ/MM vs MM/JJ)',
            'Statistiques de vitesse de réponse, initiateurs de conversations et double-texting',
            "Matrice heatmap d'activité 7×24 et carte Wrapped récapitulative partageable",
          ],
          architectureNotes:
            'Traitement localisé en RAM sans stockage distant pour une sécurité et une confidentialité maximales.',
        },
      ]);
    }

    if (l === 'it') {
      return this.filterApps([
        {
          id: 'lighting',
          title:
            'LuxPath (SolarLux) · Piattaforma di Ingegneria per Illuminazione Pubblica e Solare',
          category: 'production',
          badge: {
            label: '☀️ Suite Campo Solare & Rete',
            variant: 'success',
            pulse: true,
          },
          eyebrow:
            'Ingegneria Civile e Fotometria sul Campo · EN 13201 / Eurocode 7 / NF EN 206',
          summary:
            "Suite tecnica per ingegneri e supervisori di cantieri di illuminazione pubblica (rete AC e pali solari fotovoltaici autonomi). Calcolo dell'interdistanza EN 13201, verifica geotecnica della profondità di scavo e dei plinti Eurocode 7, controllo dell'impasto calcestruzzo e cono di Abrams NF EN 206, livella digitale per la verticalità dei pali (EN 40), telemetro ottico da fotocamera e cartografia GPS offline.",
          route: '/apps/lighting',
          icon: '💡',
          ctaLabel: 'LuxPath',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Leaflet OpenStreetMap',
            'DeviceOrientation Gyroscope',
            'Camera WebRTC',
            'IndexedDB Local Storage',
            'Multilingue (IT/DE/FR/AR/EN)',
            'NgRx SignalStore',
          ],
          features: [
            'Motore fotometrico e spaziatura EN 13201-2: valutazione rapporti S/H, illuminamento medio ed uniformità U0 per classi stradali M, C e P',
            'Verifica geotecnica dei plinti di fondazione Eurocode 7: momento ribaltante da vento, spinta aerodinamica del pannello e tirafondi M16-M24',
            'Formulazione calcestruzzo e cono di Abrams NF EN 206: verifica dosaggio 350 kg/m³, Rck, rapporto A/C ≤ 0,50 e curva di disarmo a 7 giorni',
            'Controllo verticalità e piombo EN 40: livella a bolla digitale 2D con inclinometro giroscopico e compensazione con dadi di ancoraggio',
            'Telemetro ottico con fotocamera & clinometro trigonometrico per distanza al suolo e altezza del palo',
            'Mappa di cantiere GPS interattiva: OpenStreetMap con posizionamento punti luce e calcolo distanze inter-palo',
            'Dimensionamento solare fotovoltaico e batterie LiFePO4 con profili di dimmerazione notturna',
            'Esportazione scadenze di cantiere in calendario (.ics) e invio promemoria email con un clic',
          ],
          architectureNotes:
            'Architettura da campo 100% offline-first con memorizzazione locale in IndexedDB. Tutti i calcoli tecnici vengono eseguiti localmente sul dispositivo.',
        },
        {
          id: 'autosphere',
          title:
            'AutoSphere · Showroom Digitale Headless & Configuratore Auto Elettriche 3D',
          category: 'production',
          badge: {
            label: '🚗 Contentful CDA + EV 800V',
            variant: 'accent',
            pulse: true,
          },
          eyebrow:
            'Automotive Digital Experience · Headless CMS & Configuratore Real-Time',
          summary:
            'Showroom digitale ad alte prestazioni e configuratore dinamico per veicoli elettrici con Cumulative Layout Shift nullo (CLS = 0) e latenza ultra-bassa (INP < 50ms). Integrazione con Contentful Headless CMS (CDA & Live Preview), architettura 800V, campioni colore multi-finitura, impatto aerodinamico dei cerchi su autonomia WLTP e calcolatore leasing istantaneo.',
          route: '/apps/autosphere',
          icon: '⚡',
          ctaLabel: 'AutoSphere',
          stack: [
            'Zoneless Angular 22 Signals',
            'Contentful CDA & Live Preview',
            'Design System (@ah/ui)',
            'Vector SVG Zero-CLS Engine',
            'Core Web Vitals Optimized',
          ],
          features: [
            'Integrazione CMS Headless Contentful: Live preview e sincronizzazione schema catalogo',
            'Visualizzatore Responsive Zero-CLS: Canvas 16:9 con vista 3/4 dinamica, profilo aerodinamico e blueprint CAD',
            'Motore Finiture Dinamico: Vernici lucide, metallizzate, opache e perlate tramite AhColorSwatch',
            'Autonomia WLTP & Aerodinamica: Ricalcolo in tempo reale in base a diametro cerchi e resistenza aerodinamica',
            'Calcolatore Leasing e Finanziamento: Rata mensile stimata istantanea in base ad anticipo e durata',
            'Riepilogo Specifica & Prenotazione: Finestra modale interattiva con generazione build token',
          ],
          architectureNotes:
            'Store reattivo con Angular Signals privo di zone.js connesso a Contentful CDA per un LCP < 0,4s.',
        },
        {
          id: 'basecamp',
          title: 'Basecamp · Pianificatore di Spedizioni e Campeggio',
          category: 'production',
          badge: { label: '🏕️ Campeggio & Stelle', variant: 'success' },
          eyebrow:
            'Meteo · Osservazione Astronomica · Liste Bagagli · Offline-first',
          summary:
            "Organizza una spedizione in tenda direttamente dallo smartphone: posiziona il campo sulla mappa, monitora fino a 16 giorni di previsioni con avvisi per gelo, raffiche di vento e pioggia, individua la notte ideale per osservare le stelle (finestra di buio astronomico, fase lunare, sciami meteorici), genera la checklist per l'attrezzatura e condividi il viaggio con gli amici tramite link, senza registrazione né server.",
          route: '/apps/basecamp',
          icon: '🏕️',
          ctaLabel: 'Basecamp',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Leaflet OpenStreetMap',
            'Open-Meteo API',
            'astronomy-engine',
            'CompressionStream share links',
            'IndexedDB Local Storage',
            'Multilingue (IT/DE/FR/AR/EN)',
            'NgRx SignalStore',
          ],
          features: [
            'Posizione del campo su mappa OpenStreetMap, con ricerca toponomastica e geolocalizzazione',
            'Previsioni dettagliate Open-Meteo con allerte automatiche per gelate, raffiche di vento, precipitazioni e ondate di calore',
            'Calcolo astronomico su smartphone: buio astronomico profondo, fase lunare, sciami di meteore e punteggio di visibilità',
            'Collegamento diretto al laboratorio Sky Lab per visualizzare le costellazioni della notte prescelta',
            'Checklist dinamica personalizzata in base al tipo di uscita, numero di persone e notti, con assegnazione dei compiti',
            'Suggerimenti automatici legati alle condizioni meteo (teli antivento, strati termici, tiranti rinforzati)',
            "Inventario dell'attrezzatura personale con identificazione immediata di elementi mancanti da noleggiare o acquistare",
            'Condivisione istantanea tramite link compresso nel frammento URL e backup completo in formato JSON',
          ],
          architectureNotes:
            'Concepito offline-first: viaggi, equipaggiamento e bollettini meteo salvati in IndexedDB; effemeridi celesti calcolate sul dispositivo.',
        },
        {
          id: 'alarm-engine',
          title:
            'Nightly Alarm Decision Engine · Algoritmo di Pianificazione Sveglie',
          category: 'production',
          badge: {
            label: '🌙 Protocollo Notturno',
            variant: 'accent',
            pulse: true,
          },
          eyebrow:
            'Ripetizione Spaziata & Abitudini Quotidiane · D-3 / D-7 / D-14',
          summary:
            "Un algoritmo rigoroso per la routine serale che elimina le sveglie casuali. Rispondendo a un breve questionario sull'andamento dello studio odierno, il motore calcola le sessioni di ripetizione spaziata D-3 / D-7 / D-14, segnala gli argomenti critici, individua i traguardi di consolidamento a 6 capitoli e genera le etichette esatte per le sveglie di domani, pronte per la copia con 1 clic.",
          route: '/apps/alarm-engine',
          icon: '⏰',
          ctaLabel: 'Sveglie Notturne',
          stack: [
            'Zoneless Angular 22',
            'Spaced Repetition Engine',
            'Local Storage Persistence & JSON Backup',
            '@ah/ui Design Tokens',
            'Mobile-First Dark Mode',
          ],
          features: [
            'Checklist interattiva del rituale notturno in 9 passaggi con barra di avanzamento in tempo reale',
            'Questionario diagnostico pre-sonno con verifica del completamento dei capitoli e punteggio del quiz',
            'Segnalazione automatica dei capitoli CRITICI (≥ 3 errori o punteggio < 75%) e dei task pratici in sospeso',
            'Regola di recupero Rollover: i capitoli non ripassati slittano automaticamente alla sveglia delle 06:00 senza alterare le date originali',
            'Rilevamento delle giornate di Consolidamento (traguardo di 6 capitoli o ≥ 3 capitoli deboli) con intervallo Cap. A–B',
            'Template energetici per i giorni feriali: Standard, Digiuno (chiusura IDE 15:15) e Recupero (stacco totale dopo le 15:15)',
            "Pulsante di copia del titolo con 1 clic per ciascuno slot e copia dell'intero programma sveglie formattato",
            'Tabella interattiva per il monitoraggio dello studio con attivazione manuale dei ripassi ed esportazione/ripristino JSON',
            "Guida di riferimento permanente alle 8 sveglie per la configurazione nell'app Orologio nativa dello smartphone",
          ],
          architectureNotes:
            '100% confidenziale e offline-first in localStorage con esportazione/importazione JSON. Architettura reattiva con Signals Zoneless di Angular 22.',
        },
        {
          id: 'dispatch',
          title:
            'PulseOps · Centro di Controllo Operativo e Smistamento Logistico',
          category: 'production',
          badge: {
            label: '🟢 Produzione Live',
            variant: 'success',
            pulse: true,
          },
          eyebrow: 'Logistica Commerciale e Hub Subappalti · Zone 1–4 Londra',
          summary:
            'Centro di comando per la supervisione logistica nel settore alberghiero e delle lavanderie commerciali. Gestione delle prese giornaliere, pianificazione degli itinerari autisti, manifesti dei laboratori in subappalto, gestione capi smarriti e reportistica automatica di fine turno.',
          route: '/apps/dispatch',
          icon: '🧺',
          ctaLabel: 'PulseOps',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NestJS REST API',
            'MongoDB Atlas M0',
            'AES-256-GCM',
            'PBKDF2 Auth',
            'NgRx SignalStore',
          ],
          features: [
            'Kanban in tempo reale a 6 fasi (Ingresso, Lavaggio, Pronto, In Consegna, Consegnato, Fatturato)',
            'Gestione flotta autisti in tempo reale con ottimizzazione tappe e prenotazione corrieri urgenti',
            'Supervisione stabilimenti in subappalto con monitoraggio capacità produttiva e contestazioni qualità',
            'Hub simulato di comunicazioni WhatsApp (canali Clienti, Autisti e Produzione con buffer circolare FIFO)',
            'Prova di consegna digitale (POD) con firma su schermo e codice di sicurezza banchina di carico',
            'Report automatici di cambio turno con riepilogo ordini completati, incidenti e pendenze aperte',
          ],
          architectureNotes:
            'Crittografia AES-256-GCM dei dati sensibili a riposo e protezione rigorosa dei limiti di carico del database MongoDB Atlas Free Tier.',
        },
        {
          id: 'strategy',
          title:
            'StrategyApp · Simulatore di Pianificazione Finanziaria & Patrimonio',
          category: 'production',
          badge: { label: '⚡ Piattaforma Interattiva', variant: 'accent' },
          eyebrow: 'Fintech · Modelli di Scenario & Flussi di Cassa',
          summary:
            'Piattaforma di previsione finanziaria multi-scenario che proietta patrimonio netto, runway di emergenza e tasso di risparmio su più anni, senza mai trasmettere dati finanziari sensibili a server esterni.',
          route: '/apps/strategy',
          icon: '📈',
          ctaLabel: 'StrategyApp',
          stack: [
            'Angular 22',
            'NgRx SignalStore',
            'Chart.js',
            'IndexedDB Local Storage',
            'PDF Export Engine',
            '@ah/ui Design Tokens',
          ],
          features: [
            'Simulazioni finanziarie multi-scenario (Base, Risparmio aggressivo, Conservativo, Transizione di carriera)',
            'Mastro contabile a partita doppia interattivo con tracciamento per categorie di entrate e uscite',
            'Proiezioni del patrimonio netto in tempo reale con visualizzazioni grafiche interattive',
            'Calcolo del fondo di emergenza e avanzamento verso i traguardi finanziari',
            'Esportazione automatizzata del report esecutivo di sintesi finanziaria in formato PDF',
          ],
          architectureNotes:
            'Riservatezza assoluta: calcolo 100% lato client con persistenza locale IndexedDB e zero telemetria remota.',
        },
        {
          id: 'studylm',
          title:
            'StudyLM · Piattaforma di Formazione ed Esercitazione in Ingegneria del Software con IA',
          category: 'production',
          badge: {
            label: 'Lezioni interattive offline ed esercitazioni',
            variant: 'accent',
          },
          eyebrow: 'Simulazioni visive progressive e tracciatore di codice',
          summary:
            'Piattaforma di apprendimento interattiva con 7 lezioni integrate offline, simulazioni visive a step, verifiche predittive e tracciatore di esecuzione del codice — abbinati a percorsi didattici e flashcard tecniche.',
          route: '/apps/studylm',
          icon: '📚',
          ctaLabel: 'StudyLM',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'n8n AI Workflow Engine',
            'Multi-Model AI (Llama & Qwen)',
            'NgRx SignalStore',
            'Dexie IndexedDB',
          ],
          features: [
            'Guardrail tematico intelligente che convalida rigorosamente solo argomenti di ingegneria del software',
            'Scomposizione didattica strutturata su documentazioni ufficiali (MDN, React, PostgreSQL)',
            'Flashcard tecniche dettagliate con snippet di codice e lezioni interattive passo-passo',
            'Quiz diagnostici a 4 opzioni con spiegazioni approfondite per ciascun distrattore',
          ],
          architectureNotes:
            'Orchestrazione IA multi-livello via n8n con modello principale Groq 120B e failover automatico su Qwen 27B.',
        },
        {
          id: 'system-design',
          title: 'System Design · Capire come crescono i sistemi',
          category: 'production',
          badge: {
            label: 'Corso interattivo con un laboratorio di traffico',
            variant: 'info',
          },
          eyebrow: 'Lezioni passo passo su un diagramma isometrico animato',
          summary:
            'Un corso interattivo di system design e architettura: ogni lezione segue un’idea passo passo su un diagramma isometrico animato, con metriche dal vivo, poi domande di pratica, schede riassuntive e un Design Lab che simula il traffico nel sistema che costruisci. Qui tutto resta nel tuo browser.',
          route: '/apps/system-design',
          icon: '🧊',
          ctaLabel: 'System Design',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'Dexie IndexedDB',
            'SVG + Web Animations',
            'Design tokens (paper look)',
          ],
          features: [
            '44 lezioni in 9 moduli, da una singola richiesta alla progettazione di una chat',
            'Ogni passo cambia il diagramma e le sue metriche, anche da tastiera',
            'Quiz di pratica, schede stampabili e un Design Lab con sfide',
            'Le idee chiave entrano nei tuoi ripassi quotidiani nel Learning Engine',
          ],
          architectureNotes:
            'Il contenuto delle lezioni è codice tipizzato, caricato su richiesta una lezione per chunk; il diagramma di ogni passo è una funzione pura ricostruita dalle operazioni di scena, quindi aggiungere lezioni non cambia mai il motore.',
        },
        {
          id: 'greenhouse',
          title: 'Greenhouse Labor Planner · Personale per la raccolta',
          category: 'production',
          badge: {
            label: 'Dashboard + app da campo offline',
            variant: 'info',
          },
          eyebrow:
            'Piano settimanale, carenza di personale, rendimento e igiene',
          summary:
            'Un pianificatore del lavoro per la raccolta in serra: trasforma i chili attesi in un piano settimanale e in personale, mostra la carenza di ogni giorno da inviare alle risorse umane, segue i kg all’ora, le cassette scartate e il costo del lavoro per kg rispetto all’obiettivo, e raccoglie i controlli igienici che i capisquadra firmano sul telefono. Questa demo gira nel tuo browser su un’azienda di pomodori inventata di 32 ettari.',
          route: '/apps/greenhouse',
          icon: '🍅',
          ctaLabel: 'Labour Planner',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'Supabase (Postgres RLS, Auth, Storage)',
            'Dexie IndexedDB (offline field app)',
            'Arabic RTL · French · English',
          ],
          features: [
            'Piano settimanale per serra, con i lavoratori necessari ogni giorno al ritmo della squadra',
            'Rapporto di carenza per le risorse umane, via WhatsApp, e-mail o stampa',
            'Rendimento: kg all’ora, cassette scartate e costo per kg, squadre e lavoratori in classifica',
            'Checklist igienica quotidiana con foto e firma, rivista serra per serra',
          ],
          architectureNotes:
            'Porte e adattatori: gli stessi store girano su Supabase con sicurezza a livello di riga o su un’azienda demo in memoria, e l’app dei capisquadra salva offline e sincronizza quando c’è segnale.',
        },
        {
          id: 'serracalc',
          title: 'SerraCalc · Riscaldamento, acqua e clima delle serre',
          category: 'production',
          badge: {
            label: 'Calcolatori di ingegneria · offline',
            variant: 'success',
          },
          eyebrow:
            'Riscaldamento, tubi geotermici, ventilazione, pad e ventilatori, irrigazione, acqua piovana',
          summary:
            'Un kit da campo per chi progetta serre: descrivi la serra una volta, poi dimensiona la centrale termica per la notte più fredda, conta un anno di combustibile, costi e CO₂ mese per mese, posa i tubi ad acqua calda per acqua geotermica o caldaia, dimensiona aperture, ventilatori e pannelli evaporativi per una giornata calda, e calcola quanto beve la coltura, l’impianto a goccia e quanto può coprire la pioggia del tetto. Ogni formula mostra i suoi numeri e i risultati si salvano in progetti sul telefono.',
          route: '/apps/serracalc',
          icon: '🌿',
          ctaLabel: 'SerraCalc',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'IndexedDB (offline)',
            'Pure TypeScript engineering domain',
            'Arabic RTL · French · English · Italian · German',
          ],
          features: [
            'Potenza termica di punta (ASAE EP406) e riscaldamento annuale mese per mese, con combustibile, costi e CO₂',
            'Tubi ad acqua calda per acqua geotermica o caldaia: portata, metri di tubo, circuiti e pompa',
            'Ventilazione e raffrescamento con pad: portata d’aria, aperture, ventilatori, parete di pad e acqua',
            'Acqua della coltura dalla radiazione, impianto a goccia e acqua piovana con una vasca simulata mese per mese',
          ],
          architectureNotes:
            'L’ingegneria vive in una libreria TypeScript pura, testata contro calcoli fatti a mano. I risultati portano codici, non frasi, così gli stessi calcoli parlano tre lingue; i progetti salvano i dati, mai i risultati, quindi un calcolo riaperto si ricalcola con le regole attuali.',
        },
        {
          id: 'code-route',
          title: 'Code de la Route · Corso e simulatore di guida',
          category: 'production',
          badge: { label: 'Apprendimento · simulazione', variant: 'success' },
          eyebrow:
            'Regole, segnali, incroci, simulatore, auto vecchie e i loro guasti',
          summary:
            'Il codice della strada tunisino in undici capitoli, con test e 183 segnali disegnati, e un simulatore che misura quanto sono giuste le tue decisioni: quando accelerare, quando cambiare marcia, se l’auto passa in uno spazio stretto, quando frenare. Tredici veicoli, dalla citycar al camion, quattro dei quali vecchi: partono a fatica, si spengono al minimo o si surriscaldano.',
          route: '/apps/code-route',
          icon: '🚗',
          ctaLabel: 'Code de la Route',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Three.js',
            'Pure TypeScript simulation',
            'Offline',
            'Arabic RTL · French · English',
          ],
          features: [
            'Un simulatore 3D: frizione, cambio, salite, semafori, precedenze e parcheggio',
            'Ogni decisione è giudicata e spiegata con i suoi numeri: metri, secondi, giri al minuto',
            'Dieci decisioni rapide: un attimo di strada, pochi secondi, una scelta',
            'Auto vecchie con la batteria debole, il motore che scalda o i freni molli',
          ],
          architectureNotes:
            'La simulazione è una libreria TypeScript pura: coppia motore, frizione, aderenza e freni, testati senza browser. Un solo programma calcola l’ordine di passaggio agli incroci, per il corso, i test e la strada.',
        },
        {
          id: 'studytrack',
          title:
            'Study Track · Un piano di studio di 37 settimane, sincronizzato',
          category: 'production',
          badge: {
            label: 'Piano di studio · sincronizzato tra dispositivi',
            variant: 'success',
          },
          eyebrow:
            'Ore del giorno, materiali, tappe, progressi e probabilità di assunzione',
          summary:
            'Un piano di studio di 37 settimane, da Java e Spring Boot a un progetto full-stack pubblicato, agli agenti IA e alla progettazione di sistemi, come app offline: registra una sessione con un tocco, vedi su cosa studiare oggi, spunta traguardi e verifiche di tappa, e guarda la data di fine prevista muoversi man mano che le ore crescono. Una linea della metropolitana mostra dove sei rispetto al piano, e una mappa mostra come si collegano le competenze. Si sincronizza tra telefono e computer senza account. L’app è in inglese.',
          // No route: it is a standalone PWA, so Launch opens it in a new tab.
          icon: '🚆',
          ctaLabel: 'Study Track',
          stack: [
            'Zoneless Angular 22',
            'Standalone PWA (service worker, offline)',
            'Signals store with a sync outbox',
            'Sync spaces: Cloudflare Worker and D1, no accounts',
            'Pure TypeScript schedule model',
            'English',
          ],
          features: [
            'Oggi: le ore del piano con registrazione in un tocco, su cosa studiare, i compiti riportati e i traguardi a portata',
            'Settimana, Studio e Piano: le ore di ogni giorno, 72 materiali per fase, un piano dei capitoli di Fluent Python, stime e verifiche di tappa',
            'Progressi: grafico di avanzamento, tappe e data di fine prevista dalle ore pianificate o dal ritmo degli ultimi 14 giorni',
            'Lavoro: candidature, tasso di colloqui e probabilità di un’offerta all’ultima tappa',
          ],
          architectureNotes:
            'Prima in locale, in localStorage: ogni salvataggio scrive in un colpo il tracker, l’ora delle sue modifiche e la coda di sincronizzazione. Il tracker è diviso in record, così le modifiche fatte nello stesso momento su due dispositivi restano tutte, e un dispositivo entra in uno spazio di sincronizzazione con un codice monouso invece che con un account.',
        },
        {
          id: 'learning',
          title: 'Learning Engine · Cattura tutto, ripassa in 3 minuti',
          category: 'production',
          badge: {
            label: 'Ripetizione dilazionata con spiegazioni IA',
            variant: 'success',
          },
          eyebrow:
            'Set quotidiani FSRS, spiegazione a voce e giardino della conoscenza',
          summary:
            'Un motore personale di ripetizione dilazionata in cui ogni app può catturare: scrivi o di’ un’idea, ricevi una breve spiegazione alla Feynman e domande di richiamo, poi ripassa un set quotidiano limitato di circa 3 minuti, pianificato con FSRS. Qui parte vuoto e resta nel tuo browser, con una guida all’uso e al funzionamento con StudyLM.',
          route: '/apps/learning',
          icon: '🧠',
          ctaLabel: 'Learning Engine',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'ts-fsrs (FSRS-6)',
            'NgRx SignalStore',
            'Dexie IndexedDB',
            'NestJS · Cloudflare Workers',
          ],
          features: [
            'Set quotidiano di 5–10 schede, da scorrere a destra, in alto o a sinistra, con tastiera e pulsanti',
            'Spiegazioni alla Feynman e domande di richiamo scritte dall’IA, validate da schemi rigorosi',
            'Serie indulgenti con jolly e finestra di recupero, XP e un giardino disegnato dalla memoria',
            'Spiegazione a voce o per iscritto, schede di confronto e schede StudyLM che entrano nei ripassi',
          ],
          architectureNotes:
            'Local-first: Dexie su ogni dispositivo con una coda di invio e una sincronizzazione idempotente tramite NestJS; memoria FSRS, serie e XP derivano da eventi di ripasso solo in aggiunta, mai salvati.',
        },
        {
          id: 'whatsapp',
          title:
            'ChatPulse · Analizzatore di Chat WhatsApp & Intelligence Relazionale con IA',
          category: 'production',
          badge: {
            label: '💬 Elaborazione ZIP Locale + IA n8n',
            variant: 'success',
            pulse: true,
          },
          eyebrow:
            'Analisi Messaggistica Privacy-First · Telemetria Comportamentale',
          summary:
            "Suite di analisi per archivi WhatsApp (.txt/.zip) eseguita direttamente nella RAM del browser senza caricare file multimediali. Calcola la distribuzione dei tempi di risposta, mappe termiche delle attività 7×24, schede riassuntive stile Wrapped e integrazione webhook n8n per l'analisi comportamentale con IA.",
          route: '/apps/whatsapp',
          icon: '💬',
          ctaLabel: 'ChatPulse',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Web DecompressionStream',
            'NgRx SignalStore',
            'n8n AI Webhook',
          ],
          features: [
            'Importazione ed elaborazione in-memory di archivi ZIP e TXT ignorando file multimediali pesanti',
            'Rilevamento intelligente del formato data per iOS e Android (GG/MM vs MM/GG)',
            'Dinamiche di risposta: tempi di reazione, promotori delle conversazioni e indice di messaggi consecutivi',
            'Mappa termica di attività settimanale 7×24 e scheda di riepilogo annuale condivisibile',
          ],
          architectureNotes:
            'Estrazione e analisi 100% lato client senza alcun caricamento di dati su server esterni.',
        },
      ]);
    }

    if (l === 'de') {
      return this.filterApps([
        {
          id: 'lighting',
          title:
            'LuxPath (SolarLux) · Feld-Engineering-Plattform für Straßen- und Solarbeleuchtung',
          category: 'production',
          badge: {
            label: '☀️ Solar- & Netzbeleuchtung',
            variant: 'success',
            pulse: true,
          },
          eyebrow:
            'Bauingenieurwesen & Feld-Photometrie · EN 13201 / Eurocode 7 / NF EN 206',
          summary:
            'Mobile All-in-One-Engineering-Suite für Bauleiter und Ingenieure im Bereich der Straßenbeleuchtung (konventionelles Netz und autarke Solarleuchten). Berechnung von Mastabständen nach EN 13201, geotechnische Bemessung von Fundamentblöcken nach Eurocode 7, Betonkonsistenzprüfung mit Setzkegel nach NF EN 206, digitale Mastlot-Wasserwaage (EN 40), optischer Kamera-Entfernungsmesser und Offline-GPS-Kartierung.',
          route: '/apps/lighting',
          icon: '💡',
          ctaLabel: 'LuxPath',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Leaflet OpenStreetMap',
            'DeviceOrientation Gyroscope',
            'Camera WebRTC',
            'IndexedDB Local Storage',
            'Mehrsprachig (DE/IT/FR/AR/EN)',
            'NgRx SignalStore',
          ],
          features: [
            'Photometrie- und Abstandsrechner nach EN 13201-2: Berechnung von S/H-Verhältnissen, mittlerer Beleuchtungsstärke und Gleichmäßigkeit U0 (Beleuchtungsklassen M, C, P)',
            'Fundamentbemessung nach Eurocode 7: Windlastmoment, aerodynamische Segelfläche des Solarmoduls, Aushubtiefe und Ankerbolzendimensionierung (M16–M24)',
            'Betontechnologische Prüfung nach NF EN 206: Verifizierung von Bindemittelgehalt, W/Z-Wert ≤ 0,50, Setzmaßprüfung und 7-Tage-Ausschalreife',
            'Mastlot- und Vertikalitätsprüfung nach EN 40: Digitale 2D-Wasserwaage mit Neigungssensor, Auslenkung in mm und Justieranweisung für Fundamentmuttern',
            'Optischer Kamera-Entfernungsmesser: Fadenkreuz-Klinometer zur trigonometrischen Ermittlung von Mastabständen und Lichthöhen',
            'Interaktive GPS-Feldkarte: OpenStreetMap mit Markern, automatischem Geotagging und exakter intermuraler Distanzberechnung',
            'Auslegung autonomer Photovoltaik- und LiFePO4-Batteriesysteme mit Nachtabsenkungsprofilen und Wintersolstitium-Reserven',
            'Projektmeilensteine & E-Mail-Erinnerungen: 1-Klick-Export für Kalenderdateien (.ics) und automatische E-Mail-Verteiler an Auftraggeber',
          ],
          architectureNotes:
            '100% Offline-First-Architektur mit lokaler IndexedDB-Persistenz. Sämtliche ingenieurtechnischen Berechnungen laufen clientseitig ohne Serverlatenz.',
        },
        {
          id: 'autosphere',
          title:
            'AutoSphere · Headless Digital Showroom & 3D-Fahrzeugkonfigurator',
          category: 'production',
          badge: {
            label: '🚗 Contentful CDA + 800V EV',
            variant: 'accent',
            pulse: true,
          },
          eyebrow:
            'Automotive Digital Experience · Headless CMS & Echtzeit-Konfigurator',
          summary:
            'Leistungsstarker digitaler Showroom und dynamischer EV-Konfigurator mit garantiertem Null-CLS (CLS = 0) und minimaler Latenz (INP < 50ms). Nahtlose Contentful Headless-CMS-Integration (CDA & Live Preview) zur Echtzeit-Katalogverwaltung, 800V-Antriebswahl, dynamische Mehrschichtlack-Swatches, Aero-Radeinfluss auf WLTP-Reichweite und Leasingrechner.',
          route: '/apps/autosphere',
          icon: '⚡',
          ctaLabel: 'AutoSphere',
          stack: [
            'Zoneless Angular 22 Signals',
            'Contentful CDA & Live Preview',
            'Design System (@ah/ui)',
            'Vector SVG Zero-CLS Engine',
            'Core Web Vitals Optimiert',
            'Design System Tokens',
          ],
          features: [
            'Contentful Headless CMS: Live-Entwurfsvorschau und CDA-Katalogsynchronisierung für Modellvarianten, Farben und Pakete',
            'Zero-CLS Visualizer: Reaktionsschnelle 16:9-Bühne mit 3/4-Perspektive, Seitenprofil und technischer CAD-Blueprint-Ansicht',
            'Lackierungs-Shader: Mehrschicht-Gloss, Metallic, Matt und Perleffekt über das Design-System AhColorSwatch',
            'WLTP-Reichweitenanpassung: Berechnung aerodynamischer Einflüsse je nach Felgengröße und Rollwiderstand',
            'Echtzeit-Finanzierungsrechner: Sofortige Leasingratenberechnung basierend auf Anzahlung, Laufzeit und Ausstattung',
            'Konfigurationsabschluss & Reservierung: Interaktives Datenblatt mit Bau-Token-Generierung und 500 € Anzahlung',
          ],
          architectureNotes:
            'Zoneless Angular 22 SignalStore direkt an Contentful CDA angebunden. Vektorielle Vorausschau ohne blockierende Bilddownloads für LCP < 0,4s.',
        },
        {
          id: 'basecamp',
          title: 'Basecamp · Camping- & Outdoor-Tourenplaner',
          category: 'production',
          badge: { label: '🏕️ Camping & Sternenhimmel', variant: 'success' },
          eyebrow: 'Wetter · Himmelsbeobachtung · Packlisten · Offline-First',
          summary:
            'Planen Sie Outdoor-Touren direkt auf dem Smartphone: Stecken Sie das Camp auf der Karte ab, verfolgen Sie bis zu 16 Tage Wetterprognosen mit Frost-, Wind- und Regenwarnungen, finden Sie die ideale Nacht zur Sternenbeobachtung (astronomische Dunkelheit, Mondphase, Meteorströme), packen Sie eine bedarfsgerechte Ausrüstungsliste und teilen Sie die Tour per Link – ohne Nutzerkonto und ohne Server.',
          route: '/apps/basecamp',
          icon: '🏕️',
          ctaLabel: 'Basecamp',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Leaflet OpenStreetMap',
            'Open-Meteo API',
            'astronomy-engine',
            'CompressionStream share links',
            'IndexedDB Local Storage',
            'Mehrsprachig (DE/IT/FR/AR/EN)',
            'NgRx SignalStore',
          ],
          features: [
            'Camp-Standort auf OpenStreetMap mit Ortssuche und GPS-Zentrierung',
            'Tagesgenaue Open-Meteo-Vorhersagen mit automatischen Warnungen vor Bodenfrost, Sturm, Starkregen und Hitze',
            'Auf dem Gerät berechnete Beobachtungsfenster: Astronomische Dunkelheit, Mondphase, Sternschnuppen und Himmels-Score',
            'Direkte Verlinkung ins Sky Lab zur Vorschau des Sternenhimmels der besten Nacht',
            'Modulare Packliste nach Tourenart, Teilnehmerzahl und Übernachtungen mit individueller Zuteilung',
            'Wetterabhängige Ausrüstungszusätze (Abspannleinen, Tarp, Kälteschutzschichten)',
            'Persönliches Ausrüstungsinventar zur schnellen Prüfung von Leih- und Anschaffungsbedarf',
            'Tourenfreigabe über komprimierte URL-Hash-Links und vollständige JSON-Sicherung',
          ],
          architectureNotes:
            'Konsequentes Offline-First-Design: Touren, Ausrüstung und Wetterdaten in IndexedDB; Himmelsmechanik wird direkt auf dem Endgerät berechnet.',
        },
        {
          id: 'alarm-engine',
          title:
            'Nightly Alarm Decision Engine · Entscheidungsalgorithmus für Weckzeiten',
          category: 'production',
          badge: {
            label: '🌙 Abend-Protokoll',
            variant: 'accent',
            pulse: true,
          },
          eyebrow: 'Spaced Repetition & Tagesroutinen · D-3 / D-7 / D-14',
          summary:
            'Ein strukturierter Abend-Entscheidungsalgorithmus, der willkürliche Wecker überflüssig macht. Ein kurzer Fragebogen zur heutigen Lernleistung genügt: Die Engine berechnet automatisch Spaced-Repetition-Wiederholungen nach dem D-3/D-7/D-14-Schema, markiert Schwachstellen, erkennt 6-Kapitel-Konsolidierungsmeilensteine und generiert exakte Wecker-Titeltexte für den Folgetag mit 1-Klick-Kopierfunktion.',
          route: '/apps/alarm-engine',
          icon: '⏰',
          ctaLabel: 'Abend-Wecker',
          stack: [
            'Zoneless Angular 22',
            'Spaced Repetition Engine',
            'Local Storage Persistence & JSON Backup',
            '@ah/ui Design Tokens',
            'Mobile-First Dark Mode',
          ],
          features: [
            '9-stufige interaktive Abend-Checkliste mit Live-Fortschrittsbalken',
            'Diagnostischer Abend-Fragebogen mit Überprüfung abgeschlossener Kapitel und Quiz-Ergebnissen',
            'Automatische Kennzeichnung SCHWACHER Kapitel (≥ 3 Fehler oder Score < 75%) sowie offener Coding-Aufgaben',
            'Rollover-Wiederholungsregel: Ausstehende Wiederholungen wandern in den 06:00-Uhr-Slot, ohne das ursprüngliche Lerndatum zu verfälschen',
            'Erkennung von Konsolidierungstagen (6-Kapitel-Meilenstein oder ≥ 3 schwache Kapitel) mit Meilensteinbereich Kap. A–B',
            'Wochentags-Energievorlagen: Standard, Fasten (IDE-Schluss 15:15 Uhr) und Erholung (ab 15:15 Uhr komplett frei)',
            '1-Klick-Kopierfunktion für Weckertitel pro Zeitfenster sowie Gesamtexport des formatierten Weckplans',
            'Interaktiver Lernfortschritts-Tracker mit manuellen Wiederholungs-Schaltern und vollständigem JSON-Backup/Restore',
            'Permanenter 8-Wecker-Leitfaden für die native Uhr-App auf dem Smartphone',
          ],
          architectureNotes:
            '100% lokal und privat im Browser-LocalStorage mit JSON-Export/Import. Reaktive zoneless Signals-Architektur auf Angular-22-Basis.',
        },
        {
          id: 'dispatch',
          title: 'PulseOps · Operatives Logistik- und Dispositions-Leitzentrum',
          category: 'production',
          badge: {
            label: '🟢 Produktivbetrieb',
            variant: 'success',
            pulse: true,
          },
          eyebrow:
            'Gewerbliche Logistik & Subunternehmer-Hub · London Zonen 1–4',
          summary:
            'Umfassende Leitstelle für die logistische Koordination im Bereich gewerblicher Wäschereien und Hotellerie. Steuerung von täglichen Warenannahmen, Tourenplanung der Fahrerflotte, Lohnwäsche-Manifeste für Subunternehmer, Nachverfolgung vermisster Artikel und automatische Schichtübergabeberichte.',
          route: '/apps/dispatch',
          icon: '🧺',
          ctaLabel: 'PulseOps',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NestJS REST API',
            'MongoDB Atlas M0',
            'AES-256-GCM',
            'PBKDF2 Auth',
            'NgRx SignalStore',
          ],
          features: [
            '6-stufiges Echtzeit-Kanban-Board (Annahme, Wäsche, Fertig, Disponiert, Zugestellt, Abgerechnet)',
            'Live-Flottendisposition für Fahrer mit Tourenoptimierung und Notfallkurier-Buchung',
            'Subunternehmer-Management mit Kapazitätsüberwachung und Qualitätsreklamations-Tracking',
            'Simulierter WhatsApp-Kommunikations-Hub (Kunden-, Fahrer- und Produktionskanäle im FIFO-Ringspeicher)',
            'Digitaler Abliefernachweis (POD) mit digitaler Unterschrift und Rampen-Zugangscode',
            'Automatisierte Schichtübergabe-Berichte mit abgeschlossenen Aufträgen, Vorfällen und Nachfassaktionen',
          ],
          architectureNotes:
            'Strikter Schutz vor Datenbanküberlastung im MongoDB-Atlas-Free-Tier. Sensible Felder werden im Ruhezustand via AES-256-GCM verschlüsselt.',
        },
        {
          id: 'strategy',
          title: 'StrategyApp · Finanzplanungs- und Vermögensprognose-Engine',
          category: 'production',
          badge: { label: '⚡ Interaktive Plattform', variant: 'accent' },
          eyebrow: 'Fintech · Szenariomodellierung & Cashflow-Buchhaltung',
          summary:
            'Plattform für mehrjährige finanzielle Mehr-Szenarien-Prognosen von Nettovermögen, Liquiditätsreichweite (Runway) und Sparquoten – ohne Übertragung sensibler Finanzdaten an externe Server.',
          route: '/apps/strategy',
          icon: '📈',
          ctaLabel: 'StrategyApp',
          stack: [
            'Angular 22',
            'NgRx SignalStore',
            'Chart.js',
            'IndexedDB Local Storage',
            'PDF Export Engine',
            '@ah/ui Design Tokens',
          ],
          features: [
            'Mehr-Szenarien-Finanzsimulationen (Basis, Offensives Sparen, Konservativ, Berufliche Neuorientierung)',
            'Interaktive doppelte Buchführung mit kategorisierter Erfassung von Einnahmen und Ausgaben',
            'Echtzeit-Vermögensprognosen mit interaktiven SVG-/Chart-Visualisierungen',
            'Berechnung der Notgroschen-Reichweite und Fortschrittsanzeige für finanzielle Meilensteine',
            'Automatisierter PDF-Export für Management-Finanzberichte auf Knopfdruck',
          ],
          architectureNotes:
            'Keine externe Datenübertragung: 100% clientseitige Berechnungen mit lokaler IndexedDB-Persistenz.',
        },
        {
          id: 'studylm',
          title:
            'StudyLM · KI-gestützte Plattform für Software-Engineering-Curricula & Drill-Training',
          category: 'production',
          badge: {
            label: 'Interaktive Offline-Lektionen & Übungen',
            variant: 'accent',
          },
          eyebrow: 'Schrittweise visuelle Simulationen & Code-Tracer',
          summary:
            'Interaktive Lernplattform mit 7 integrierten Offline-Lektionen, schrittweisen visuellen Simulationen, interaktiven Vorhersagen und einem Code-Ausführungs-Tracer — ergänzt durch didaktische Roadmaps und Fach-Flashcards.',
          route: '/apps/studylm',
          icon: '📚',
          ctaLabel: 'StudyLM',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'n8n AI Workflow Engine',
            'Multi-Model AI (Llama & Qwen)',
            'NgRx SignalStore',
            'Dexie IndexedDB',
          ],
          features: [
            'Intelligenter thematischer Guardrail: Schließt Nicht-Software-Engineering-Themen verlässlich aus',
            'Didaktische Dekonstruktion auf Basis offizieller Dokumentationen (MDN, React, PostgreSQL)',
            'Tiefgehende technische Flashcards mit Code-Beispielen und interaktive Schritt-für-Schritt-Lektionen',
            'Diagnostische Multiple-Choice-Quizze mit detaillierter didaktischer Begründung aller Antwortoptionen',
          ],
          architectureNotes:
            'Mehrstufige KI-Orchestrierung über n8n mit Groq-120B-Reasoning und automatischem Failover auf Qwen 27B.',
        },
        {
          id: 'system-design',
          title: 'System Design · Verstehen, wie Systeme wachsen',
          category: 'production',
          badge: {
            label: 'Interaktiver Kurs mit Traffic-Labor',
            variant: 'info',
          },
          eyebrow:
            'Schritt-für-Schritt-Lektionen auf einem animierten isometrischen Diagramm',
          summary:
            'Ein interaktiver Kurs zu Systemdesign und Architektur: Jede Lektion führt eine Idee Schritt für Schritt auf einem animierten isometrischen Diagramm mit Live-Metriken vor, dazu Übungsfragen, Spickzettel und ein Design Lab, das den Traffic durch das von dir gebaute System simuliert. Hier bleibt alles in deinem Browser.',
          route: '/apps/system-design',
          icon: '🧊',
          ctaLabel: 'System Design',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'Dexie IndexedDB',
            'SVG + Web Animations',
            'Design tokens (paper look)',
          ],
          features: [
            '44 Lektionen in 9 Modulen, von einer einzelnen Anfrage bis zum Entwurf eines Chat-Systems',
            'Jeder Schritt verändert das Diagramm und seine Metriken, auch per Tastatur',
            'Übungsquiz, druckbare Spickzettel und ein Design Lab mit Aufgaben',
            'Kernideen landen in deinen täglichen Wiederholungen im Learning Engine',
          ],
          architectureNotes:
            'Lektionsinhalte sind typisierter Code, bei Bedarf geladen, eine Lektion pro Chunk; das Diagramm jedes Schritts ist eine reine Funktion, die aus Szenenoperationen nachgespielt wird, daher ändern neue Lektionen nie die Engine.',
        },
        {
          id: 'greenhouse',
          title: 'Greenhouse Labor Planner · Personal für die Ernte',
          category: 'production',
          badge: {
            label: 'Dashboard + Offline-Feld-App',
            variant: 'info',
          },
          eyebrow: 'Wochenplan, Personallücke, Leistung und Hygiene',
          summary:
            'Ein Arbeitsplaner für die Gewächshausernte: erwartete Kilos werden zu Wochenplan und Personalbedarf, die Lücke jedes Tages geht an die Personalabteilung, Kilo pro Stunde, abgelehnte Kisten und Lohnkosten pro Kilo werden gegen das Ziel verfolgt, und die Hygieneprüfungen, die Vorarbeiter auf dem Handy unterschreiben, sind nachlesbar. Diese Demo läuft in deinem Browser auf einem erfundenen Tomatenbetrieb mit 32 Hektar.',
          route: '/apps/greenhouse',
          icon: '🍅',
          ctaLabel: 'Labour Planner',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'Supabase (Postgres RLS, Auth, Storage)',
            'Dexie IndexedDB (offline field app)',
            'Arabic RTL · French · English',
          ],
          features: [
            'Wochenplan pro Gewächshaus, mit den Arbeitskräften, die jeder Tag beim Tempo des Teams braucht',
            'Lückenbericht für die Personalabteilung per WhatsApp, E-Mail oder Druck',
            'Leistung: Kilo pro Stunde, abgelehnte Kisten und Kosten pro Kilo, Teams und Arbeitskräfte im Ranking',
            'Tägliche Hygiene-Checkliste mit Fotos und Unterschrift, je Gewächshaus geprüft',
          ],
          architectureNotes:
            'Ports und Adapter: dieselben Stores laufen auf Supabase mit Row-Level Security oder auf einem Demo-Betrieb im Speicher, und die App der Vorarbeiter speichert offline und synchronisiert, sobald Netz da ist.',
        },
        {
          id: 'serracalc',
          title: 'SerraCalc · Heizung, Wasser und Klima im Gewächshaus',
          category: 'production',
          badge: {
            label: 'Ingenieur-Rechner · offline',
            variant: 'success',
          },
          eyebrow:
            'Heizung, Geothermie-Rohre, Lüftung, Pad und Ventilatoren, Bewässerung, Regenwasser',
          summary:
            'Ein Feldwerkzeug für Gewächshaus-Ingenieure: das Haus einmal beschreiben, dann die Heizleistung für die kälteste Nacht auslegen, ein Jahr Brennstoff, Kosten und CO₂ Monat für Monat rechnen, Warmwasserrohre für Thermalwasser oder einen Kessel verlegen, Lüftungsklappen, Ventilatoren und Verdunstungspads für einen heißen Tag bemessen und berechnen, was die Kultur trinkt, die Tropfbewässerung und wie viel davon das Regenwasser vom Dach deckt. Jede Formel zeigt ihre Zahlen, und Ergebnisse werden in Projekten auf dem Handy gespeichert.',
          route: '/apps/serracalc',
          icon: '🌿',
          ctaLabel: 'SerraCalc',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'NgRx SignalStore',
            'IndexedDB (offline)',
            'Pure TypeScript engineering domain',
            'Arabic RTL · French · English · Italian · German',
          ],
          features: [
            'Spitzen-Heizlast (ASAE EP406) und Heizung übers Jahr Monat für Monat, mit Brennstoff, Kosten und CO₂',
            'Warmwasserrohre für Thermalwasser oder Kessel: Durchfluss, Rohrmeter, Kreise und Pumpe',
            'Lüftung und Pad-Kühlung: Luftmenge, Lüftungsklappen, Ventilatoren, Pad-Wand und Wasser',
            'Wasserbedarf der Kultur aus der Strahlung, Tropfbewässerung und Regenwasser mit monatlich simuliertem Becken',
          ],
          architectureNotes:
            'Die Ingenieurrechnung steckt in einer reinen TypeScript-Bibliothek, getestet gegen Handrechnungen. Ergebnisse tragen Codes statt Sätze, damit dieselbe Mathematik drei Sprachen spricht; Projekte speichern Eingaben, nie Ergebnisse, sodass eine wieder geöffnete Rechnung mit den aktuellen Regeln neu rechnet.',
        },
        {
          id: 'code-route',
          title: 'Code de la Route · Fahrkurs und Fahrsimulator',
          category: 'production',
          badge: { label: 'Lernen · Simulation', variant: 'success' },
          eyebrow:
            'Regeln, Schilder, Kreuzungen, Simulator, alte Autos und ihre Macken',
          summary:
            'Die tunesische Straßenverkehrsordnung in elf Kapiteln, mit Tests und 183 gezeichneten Schildern, und ein Simulator, der misst, wie gut Sie entscheiden: wann Gas geben, wann schalten, ob das Auto durch die Engstelle passt, wann bremsen. Dreizehn Fahrzeuge vom Kleinwagen bis zum Lkw, davon vier alte, die schlecht anspringen, im Leerlauf ausgehen oder heiß werden.',
          route: '/apps/code-route',
          icon: '🚗',
          ctaLabel: 'Code de la Route',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Three.js',
            'Pure TypeScript simulation',
            'Offline',
            'Arabic RTL · French · English',
          ],
          features: [
            'Ein 3D-Simulator: Kupplung, Getriebe, Berge, Ampeln, Vorfahrt und Einparken',
            'Jede Entscheidung wird bewertet und mit Zahlen erklärt: Meter, Sekunden, Drehzahl',
            'Zehn schnelle Entscheidungen: ein Moment auf der Straße, wenige Sekunden, eine Wahl',
            'Alte Autos mit schwacher Batterie, heißem Motor oder weichen Bremsen',
          ],
          architectureNotes:
            'Die Simulation ist eine reine TypeScript-Bibliothek: Motormoment, Kupplung, Haftung und Bremsen, ohne Browser getestet. Ein einziges Programm berechnet die Reihenfolge an Kreuzungen, für Kurs, Tests und Straße.',
        },
        {
          id: 'studytrack',
          title: 'Study Track · Ein 37-Wochen-Lernplan, synchronisiert',
          category: 'production',
          badge: {
            label: 'Lernplan · geräteübergreifend synchronisiert',
            variant: 'success',
          },
          eyebrow:
            'Tagesstunden, Materialien, Etappen, Fortschritt und Jobchancen',
          summary:
            'Ein 37-wöchiger Lernplan von Java und Spring Boot über ein veröffentlichtes Full-Stack-Projekt bis zu KI-Agenten und Systemdesign, als Offline-App: eine Lerneinheit mit einem Tippen erfassen, sehen, womit heute gelernt wird, Meilensteine und Etappenprüfungen abhaken und zusehen, wie sich das voraussichtliche Enddatum mit jeder Stunde verschiebt. Eine U-Bahn-Linie zeigt, wo man im Vergleich zum Plan steht, und eine Karte, wie die Fähigkeiten zusammenhängen. Synchronisiert zwischen Handy und Laptop, ohne Konto. Die App ist auf Englisch.',
          // No route: it is a standalone PWA, so Launch opens it in a new tab.
          icon: '🚆',
          ctaLabel: 'Study Track',
          stack: [
            'Zoneless Angular 22',
            'Standalone PWA (service worker, offline)',
            'Signals store with a sync outbox',
            'Sync spaces: Cloudflare Worker and D1, no accounts',
            'Pure TypeScript schedule model',
            'English',
          ],
          features: [
            'Heute: die Stunden des Plans mit Erfassen per Tippen, die Lernquellen, übertragene Aufgaben und erreichbare Meilensteine',
            'Woche, Lernen und Plan: die Stunden jedes Tages, 72 Materialien nach Phase, ein Kapitelplan für Fluent Python, Schätzungen und Etappenprüfungen',
            'Fortschritt: Verlaufsdiagramm, Etappen und das Enddatum, hochgerechnet aus den geplanten Stunden oder dem Tempo der letzten 14 Tage',
            'Jobs: Bewerbungen, Interviewquote und die Chance auf ein Angebot bis zur letzten Etappe',
          ],
          architectureNotes:
            'Local-first in localStorage: Jedes Speichern schreibt den Tracker, die Zeiten seiner Änderungen und die Sync-Warteschlange in einem Schritt. Der Tracker ist in Datensätze aufgeteilt, sodass gleichzeitige Änderungen auf zwei Geräten erhalten bleiben, und ein Gerät tritt einem Sync-Bereich mit einem Einmalcode statt mit einem Konto bei.',
        },
        {
          id: 'learning',
          title: 'Learning Engine · Alles erfassen, in 3 Minuten wiederholen',
          category: 'production',
          badge: {
            label: 'Verteilte Wiederholung mit KI-Erklärungen',
            variant: 'success',
          },
          eyebrow:
            'Tägliche FSRS-Sets, Erklären mit eigenen Worten und ein Wissensgarten',
          summary:
            'Eine persönliche Engine für verteilte Wiederholung, in die jede App Ideen erfasst: Tippe oder sprich eine Idee, erhalte eine kurze Feynman-Erklärung und Abruffragen und wiederhole dann ein begrenztes Tagesset von etwa 3 Minuten, geplant mit FSRS. Hier startet sie leer und bleibt in deinem Browser, mit einer Anleitung zur Nutzung und zum Zusammenspiel mit StudyLM.',
          route: '/apps/learning',
          icon: '🧠',
          ctaLabel: 'Learning Engine',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'ts-fsrs (FSRS-6)',
            'NgRx SignalStore',
            'Dexie IndexedDB',
            'NestJS · Cloudflare Workers',
          ],
          features: [
            'Tagesset mit 5–10 Karten, nach rechts, oben oder links wischen, mit Tastatur und Schaltflächen',
            'Von der KI geschriebene Feynman-Erklärungen und Abruffragen, geprüft mit strengen Schemas',
            'Nachsichtige Serien mit Freezes und Reparaturfenster, XP und ein Garten aus den Gedächtnisstufen',
            'Erklären per Stimme oder Text, Kontrastkarten und StudyLM-Karten, die in die Wiederholungen kommen',
          ],
          architectureNotes:
            'Local-first: Dexie auf jedem Gerät mit Ausgangswarteschlange und idempotenter Synchronisierung über NestJS; FSRS-Gedächtnis, Serien und XP werden aus nur angehängten Wiederholungsereignissen abgeleitet, nie gespeichert.',
        },
        {
          id: 'whatsapp',
          title: 'ChatPulse · WhatsApp-Chat-Analyse & KI-Beziehungsanalytik',
          category: 'production',
          badge: {
            label: '💬 Lokale ZIP-Verarbeitung + n8n-KI',
            variant: 'success',
            pulse: true,
          },
          eyebrow: 'Datenschutzorientierte Chat-Analytik · Verhaltensmetriken',
          summary:
            'Browserbasierte Suite zur Analyse exportierter WhatsApp-Chats (.txt/.zip) direkt im Arbeitsspeicher, ohne Upload von Mediendateien. Berechnet Antwortlatenzen, 7×24-Aktivitäts-Heatmaps, teilbare Jahresrückblick-Karten (Wrapped) und verbindet sich für KI-gestützte Einblicke mit einem n8n-Webhook.',
          route: '/apps/whatsapp',
          icon: '💬',
          ctaLabel: 'ChatPulse',
          stack: [
            'Zoneless Angular 22',
            'Native Federation',
            'Web DecompressionStream',
            'NgRx SignalStore',
            'n8n AI Webhook',
          ],
          features: [
            'Direkte ZIP- und TXT-Verarbeitung im RAM unter Auslassung speicherintensiver Mediendateien',
            'Automatische Erkennung von iOS- und Android-Datumsformaten (TT/MM vs. MM/TT)',
            'Analyse von Reaktionszeiten, Gesprächsinitiatoren und Double-Texting-Raten',
            '7×24-Aktivitäts-Heatmap und teilbare interaktive Jahresrückblicks-Karte',
          ],
          architectureNotes:
            'Vollständig clientseitige Archiv-Entpackung und Auswertung ohne externe Serverübertragung.',
        },
      ]);
    }

    // Default: English
    return this.filterApps([
      {
        id: 'lighting',
        title:
          'LuxPath (SolarLux) · Public & Solar Street Lighting Field Engineering Platform',
        category: 'production',
        badge: {
          label: '☀️ Solar & AC Field Suite',
          variant: 'success',
          pulse: true,
        },
        eyebrow:
          'Field Civil & Photometric Engineering · EN 13201 / Eurocode 7 / NF EN 206',
        summary:
          'A mobile-first on-site engineering suite for public lighting supervisors installing autonomous photovoltaic solar and conventional AC streetlights. Features real-time EN 13201 pole spacing calculations, Eurocode 7 excavation massif depth validation, Abrams slump & concrete mix verification, digital bubble level verticality audit (EN 40 plumb tolerance ≤ 1.0°), optical camera rangefinder, interactive OpenStreetMap pole placement, commercial equipment catalog (BOM), and 1-click milestone calendar export (.ics) and email reminders.',
        route: '/apps/lighting',
        icon: '💡',
        ctaLabel: 'LuxPath',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'Leaflet OpenStreetMap',
          'DeviceOrientation Gyroscope',
          'Camera WebRTC',
          'IndexedDB Local Storage',
          'Trilingual RTL (FR/AR/EN)',
          'NgRx SignalStore',
        ],
        features: [
          'EN 13201-2 Photometrics & Spacing Engine: Evaluates S/H ratios, average lux, and overall uniformity across M1-M6, C0-C5, and P1-P6 road classes',
          'Eurocode 7 Foundation Massif Validator: Wind moment, aerodynamic solar sail drag, minimum excavation depth, and anchor bolt sizing (M16–M24)',
          'NF EN 206 Concrete Formulation & Abrams Cone: Verifies 350 kg/m³ dosage, W/C ≤ 0.50, and Eurocode 2 7-day erection permit curve',
          'EN 40 Pole Verticality & Plumb Gauge: 2D digital spirit level with real-time accelerometer tilt degrees, tip deflection mm, and nut adjustment steps',
          'Optical Camera Rangefinder: Phone camera reticle with trigonometric pitch inclinometer to measure ground distance and pole height',
          'Interactive GPS Field Map: OpenStreetMap with tap-to-place markers, inter-pole distance calculation, and geolocation centering',
          'Autonomous Solar PV & LiFePO4 Sizing: Photovoltaic peak watts, battery Ah/Wh with multi-step dimming profiles and winter solstice coverage',
          'Project Milestones & Email Reminders: 1-click .ics calendar export and mailto: reminder dispatch to clients and municipal supervisors',
        ],
        architectureNotes:
          '100% offline-first field architecture storing projects, poles, and calculation logs in local IndexedDB. All calculations execute locally on device with zero required cloud roundtrips.',
      },
      {
        id: 'autosphere',
        title:
          'AutoSphere · Headless Digital Automotive Showroom & 3D Configurator',
        category: 'production',
        badge: {
          label: '🚗 Contentful CDA + 800V EV',
          variant: 'accent',
          pulse: true,
        },
        eyebrow:
          'Automotive Digital Experience · Headless CMS & Real-time EV Configurator',
        summary:
          'A high-performance automotive digital showroom and dynamic EV configurator engineered for zero Cumulative Layout Shift (CLS = 0) and sub-50ms Interaction to Next Paint (INP). Integrates Contentful Headless CMS (Content Delivery API & Live Preview) for real-time catalog changes, reactive 800V powertrain selection, interactive multi-finish paint swatches with sheen shaders, aerodynamic wheel drag impact on WLTP range, autonomous driving packages, and instant lease financing calculations.',
        route: '/apps/autosphere',
        icon: '⚡',
        ctaLabel: 'AutoSphere',
        stack: [
          'Zoneless Angular 22 Signals',
          'Contentful CDA & Live Preview',
          'Design System (@ah/ui)',
          'Vector SVG Zero-CLS Engine',
          'Core Web Vitals Optimized',
          'Tailwind CSS & Token System',
        ],
        features: [
          'Contentful Headless CMS Integration: Live draft preview and CDA GraphQL/REST schema synchronization for vehicle trims, colorways, and option packs',
          'Zero CLS Responsive Visualizer: 16:9 vector stage with perspective 3/4 view, side aero profile, and CAD engineering blueprint modes',
          'Dynamic Exterior Paint Engine: Multi-coat gloss, metallic, matte, and pearl finish shaders driven by design system color swatches',
          'Real-Time WLTP Range & Aero Sizing: Dynamically recalculates usable battery range based on wheel diameter and aerodynamic drag factors',
          'Instant Leasing & Financing Engine: Live monthly rate computation based on down payment, term duration, and optional equipment packages',
          'Direct Build Spec & Reservation: Interactive modal specification sheet generating unique factory build tokens and €500 deposit allocation',
        ],
        architectureNotes:
          'Pure Angular 22 zoneless Signals reactive store directly linked to Contentful CDA. Zero blocking image requests on initial render ensures exceptional Largest Contentful Paint (LCP < 0.4s).',
      },
      {
        id: 'basecamp',
        title: 'Basecamp · Camping Trip Planner',
        category: 'production',
        badge: { label: '🏕️ Camping & stars', variant: 'success' },
        eyebrow: 'Weather · Stargazing · Packing lists · Offline-first',
        summary:
          'Plan a camping trip on your phone: pin the campsite on a map, follow up to 16 days of forecast with frost, wind and rain warnings, find the best night for stargazing (true darkness, the Moon, meteor showers), pack a list sized to the group, then share the trip with friends as a link, with no account and no server.',
        route: '/apps/basecamp',
        icon: '🏕️',
        ctaLabel: 'Basecamp',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'Leaflet OpenStreetMap',
          'Open-Meteo API',
          'astronomy-engine',
          'CompressionStream share links',
          'IndexedDB Local Storage',
          'Trilingual RTL (FR/AR/EN)',
          'NgRx SignalStore',
        ],
        features: [
          'Campsite on an OpenStreetMap map, with place search and your location',
          'Open-Meteo forecast day by day, with frost, wind, rain and heat warnings',
          'Nights worked out on the phone: astronomical darkness, Moon phase, meteor showers and a stargazing score',
          'A link into the Sky lab to see the best night’s stars',
          'Packing list by trip type, sized to the people and nights, with who brings what',
          'Items the weather calls for added automatically (tarp, warm layer, guy lines)',
          'Your own gear inventory, showing what to buy or borrow',
          'Trips shared as a link compressed into the URL fragment, plus JSON backups',
        ],
        architectureNotes:
          'Offline-first: trips, gear and the last forecast live in IndexedDB, and the sky is computed on the device.',
      },
      {
        id: 'alarm-engine',
        title: 'Nightly Alarm Decision Engine',
        category: 'production',
        badge: { label: '🌙 Bedtime Protocol', variant: 'accent', pulse: true },
        eyebrow:
          'Spaced Repetition & Daily Habit Scheduling · D-3 / D-7 / D-14',
        summary:
          'A repeatable bedtime decision algorithm that eliminates random alarms. Answer a short questionnaire about today’s study performance, and the engine calculates D-3/D-7/D-14 spaced repetition reviews, flags weak subtopics, detects 6-chapter Consolidation milestones, and generates the exact alarm title strings for tomorrow with 1-click copy.',
        route: '/apps/alarm-engine',
        icon: '⏰',
        ctaLabel: 'Nightly Alarms',
        stack: [
          'Zoneless Angular 22',
          'Spaced Repetition Engine',
          'Local Storage Persistence & JSON Backup',
          '@ah/ui Design Tokens',
          'Mobile-First Dark Mode',
        ],
        features: [
          '9-Step Interactive Nightly Ritual Checklist with real-time progress bar',
          'Bedtime Diagnostic Questionnaire with chapter completion and quiz scoring',
          'Auto-flags WEAK chapters (missed ≥ 3 or score < 75%) and unfinished coding carryover',
          'Rollover Review Rule: unreviewed chapters roll into 06:00 alarm without altering original study dates',
          'Consolidation Day detection (6-chapter milestone or ≥3 weak chapters) with milestone range Ch. A–B',
          'Weekday energy templates: Standard, Fasting (15:15 IDE close), and Recovery (15:15 onward OFF)',
          '1-Click Copy Title button per slot and Copy All formatted alarm schedule',
          'Interactive Study Tracker Table with direct review toggles and full JSON backup/restore',
          'Permanent 8-Alarm Phone Reference Guide for native Clock app setup',
        ],
        architectureNotes:
          '100% private and offline-first in browser localStorage with JSON export/import. Reactive Angular 22 Zoneless signals architecture.',
      },
      {
        id: 'dispatch',
        title: 'PulseOps · Commercial Operations & Dispatch Control Center',
        category: 'production',
        badge: { label: '🟢 Production Live', variant: 'success', pulse: true },
        eyebrow: 'Commercial Logistics & Subcontractor Hub · London Zones 1–4',
        summary:
          'A comprehensive remote coordinator command center for commercial laundry and hospitality logistics. Manages daily intake, route planning, driver transport, subcontractor wash manifests, missing item chases, and automated shift handovers.',
        route: '/apps/dispatch',
        icon: '🧺',
        ctaLabel: 'PulseOps',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'NestJS REST API',
          'MongoDB Atlas M0',
          'AES-256-GCM',
          'PBKDF2 Auth',
          'NgRx SignalStore',
        ],
        features: [
          '6-Stage Real-Time Order Kanban (Intake, Wash, Ready, Dispatched, Delivered, Invoiced)',
          'Live Fleet Driver Dispatch with stop sequence ordering and emergency courier booking',
          'Subcontractor Plant Management with capacity tracking, wash claims, and QA defect flags',
          'Simulated WhatsApp Comms Hub (Customer, Driver, and Production channels with FIFO ring buffers)',
          'Digital Proof of Delivery (POD) with signature capture and Loading Bay Gate Code security',
          'Shift Handover Automated Reporting with completed orders, incidents, and pending chases',
        ],
        architectureNotes:
          'Enforces strict database overload protection for MongoDB Atlas Free Tier. Sensitive fields are encrypted with AES-256-GCM at rest.',
      },
      {
        id: 'strategy',
        title: 'StrategyApp · Financial Planning & Wealth Projection Engine',
        category: 'production',
        badge: { label: '⚡ Interactive Platform', variant: 'accent' },
        eyebrow: 'Fintech · Scenario Modeling & Cashflow Ledgers',
        summary:
          'Multi-scenario financial forecasting platform that projects net worth, runway, savings rates, and emergency fund coverage over multi-year horizons without transmitting sensitive financial data to any external server.',
        route: '/apps/strategy',
        icon: '📈',
        ctaLabel: 'StrategyApp',
        stack: [
          'Angular 22',
          'NgRx SignalStore',
          'Chart.js',
          'IndexedDB Local Storage',
          'PDF Export Engine',
          '@ah/ui Design Tokens',
        ],
        features: [
          'Multi-Scenario Financial Simulations (Base, Aggressive Savings, Conservative, Career Transition)',
          'Interactive Double-Entry Ledger with categorical income and expense budget tracking',
          'Real-time Net Worth Projections and interactive SVG/Chart visualizers',
          'Emergency Fund Runway & Milestone Target progress calculation',
          'Automated Executive Financial PDF report export',
        ],
        architectureNotes:
          'Zero external data transmission: 100% client-side privacy-first computation with IndexedDB local persistence.',
      },
      {
        id: 'studylm',
        title:
          'StudyLM · Grounded AI Software Engineering Curriculum & Drill Engine',
        category: 'production',
        badge: {
          label: 'Interactive Offline Lessons & Drills',
          variant: 'accent',
        },
        eyebrow: 'Stepped Architectural Visuals & Execution Code Tracer',
        summary:
          'An interactive learning platform featuring 7 built-in offline lessons, stepped visual simulations, prediction checks, and a live code execution tracer — paired with an optional AI curriculum engine for grounded roadmaps and quizzes.',
        route: '/apps/studylm',
        icon: '📚',
        ctaLabel: 'StudyLM',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'n8n AI Workflow Engine',
          'Multi-Model AI (Llama & Qwen)',
          'NgRx SignalStore',
          'Dexie IndexedDB',
        ],
        features: [
          '7 interactive offline lessons with stepped architectural visuals and execution code tracer',
          'Software Engineering Topic Guardrail: Intelligent validator rejecting non-SE subjects',
          'Pedagogical Roadmap Deconstruction citing official documentation (MDN, React, PostgreSQL)',
          'Technical flashcards with verified code snippets and diagnostic 4-option quizzes',
        ],
        architectureNotes:
          'Multi-tier AI orchestration via n8n with automated failover and zero telemetry without consent.',
      },
      {
        id: 'system-design',
        title: 'System Design · Learn How Systems Grow',
        category: 'production',
        badge: {
          label: 'Interactive Course with a Traffic Lab',
          variant: 'info',
        },
        eyebrow: 'Step-by-step lessons on an animated isometric diagram',
        summary:
          'An interactive course on system design and architecture: each lesson walks one idea step by step on an animated isometric diagram, with live metrics, then practice questions, cheatsheets and a Design Lab that simulates traffic through the system you build. Here it stays in your browser.',
        route: '/apps/system-design',
        icon: '🧊',
        ctaLabel: 'System Design',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'NgRx SignalStore',
          'Dexie IndexedDB',
          'SVG + Web Animations',
          'Design tokens (paper look)',
        ],
        features: [
          '44 lessons in 9 modules, from one request to designing a chat system',
          'Each step changes the diagram and its metrics, with keyboard controls',
          'Practice quizzes, printable cheatsheets and a Design Lab with challenges',
          'Key ideas join your daily reviews in the Learning Engine',
        ],
        architectureNotes:
          'Lesson content is typed code, lazily loaded one chunk per lesson; the diagram at each step is a pure function replayed from scene operations, so adding lessons never changes the engine.',
      },
      {
        id: 'greenhouse',
        title: 'Greenhouse Labor Planner · Harvest Staffing',
        category: 'production',
        badge: {
          label: 'Manager Dashboard + Offline Field App',
          variant: 'info',
        },
        eyebrow: 'Weekly plan, staffing gap, performance and hygiene',
        summary:
          'A labour planner for a greenhouse harvest: turn expected kilos into a weekly plan and headcount, see each day’s shortage and send it to HR, track kg per hour, rejected crates and labour cost per kg against target, and review the hygiene checks supervisors sign on their phones. This demo runs a made-up 32-hectare tomato farm in your browser.',
        route: '/apps/greenhouse',
        icon: '🍅',
        ctaLabel: 'Labour Planner',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'NgRx SignalStore',
          'Supabase (Postgres RLS, Auth, Storage)',
          'Dexie IndexedDB (offline field app)',
          'Arabic RTL · French · English',
        ],
        features: [
          'Weekly plan per greenhouse, with the workers each day needs at the team’s picking rate',
          'Shortage report for HR, by WhatsApp, email or print',
          'Performance: kg per hour, rejected crates and cost per kg, teams and workers ranked',
          'Daily hygiene checklist with photos and sign-off, reviewed per greenhouse',
        ],
        architectureNotes:
          'Ports and adapters: the same stores run on Supabase with row-level security or on an in-memory demo farm, and the supervisors’ app saves offline and syncs when there is signal.',
      },
      {
        id: 'serracalc',
        title: 'SerraCalc · Greenhouse Heat, Water & Climate',
        category: 'production',
        badge: {
          label: 'Engineering calculators · offline',
          variant: 'success',
        },
        eyebrow:
          'Heating, geothermal pipes, ventilation, fan and pad, irrigation, rainwater',
        summary:
          'A field kit for greenhouse engineers: describe the house once, then size the heating plant for the coldest night, count a year of fuel, cost and CO₂ month by month, lay out hot-water pipes for geothermal water or a boiler, size roof vents, fans and evaporative pads for a hot day, and work out what the crop drinks, the drip system and how much of it the roof’s rain can cover. Every formula shows its numbers, and results save to projects on your phone.',
        route: '/apps/serracalc',
        icon: '🌿',
        ctaLabel: 'SerraCalc',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'NgRx SignalStore',
          'IndexedDB (offline)',
          'Pure TypeScript engineering domain',
          'Arabic RTL · French · English · Italian · German',
        ],
        features: [
          'Peak heating load (ASAE EP406) and a year of heating month by month, with fuel, cost and CO₂',
          'Hot-water pipes for geothermal water or a boiler: flow, metres of pipe, loops and pump',
          'Ventilation and fan-and-pad cooling: air flow, roof vents, fans, pad wall and water',
          'Crop water from sunlight, drip design, and rainwater with a month-by-month basin',
        ],
        architectureNotes:
          'The engineering lives in a pure TypeScript library tested against hand-worked numbers. Results carry codes, not sentences, so the same maths speaks three languages, and projects store inputs, never results, so a reopened calculation recomputes with the current rules.',
      },
      {
        id: 'code-route',
        title: 'Code de la Route · Driving Course & Simulator',
        category: 'production',
        badge: { label: 'Learning · simulation', variant: 'success' },
        eyebrow:
          'Rules, signs, crossroads, a driving simulator, old cars and their faults',
        summary:
          'The Tunisian highway code in eleven chapters, with tests and 183 hand-drawn signs, and a simulator that measures how good your decisions are: when to press the gas, when to change gear, whether the car fits a narrow space, when to brake. Thirteen vehicles from a city car to a lorry, four of them old ones that are slow to start, cut out at idle or overheat.',
        route: '/apps/code-route',
        icon: '🚗',
        ctaLabel: 'Code de la Route',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'Three.js',
          'Pure TypeScript simulation',
          'Offline',
          'Arabic RTL · French · English',
        ],
        features: [
          'A 3D simulator: clutch, gearbox, hills, traffic lights, priority and parking',
          'Every decision is judged and explained with its figures: metres, seconds, engine revs',
          'Ten quick decisions: a moment on the road, a few seconds, one choice',
          'Old cars with a weak battery, an engine that runs hot or soft brakes',
        ],
        architectureNotes:
          'The simulation is a pure TypeScript library: engine torque, clutch, grip and brakes, tested without a browser. One program works out who goes first at a crossroads, for the course, the tests and the road.',
      },
      {
        id: 'studytrack',
        title: 'Study Track · A 37-Week Study Plan, Synced',
        category: 'production',
        badge: {
          label: 'Study plan · syncs across devices',
          variant: 'success',
        },
        eyebrow: 'Daily hours, materials, gates, progress and job odds',
        summary:
          'A 37-week study plan from Java and Spring Boot to a deployed full-stack project, AI agents and system design, as an offline app: log a session in one tap, see what to study from today, tick milestones and gate checks, and watch the projected end date move as the hours come in. A metro line shows where you are against where the plan expects you, and a map shows how every skill connects. It syncs between phone and laptop without an account.',
        // No route: it is a standalone PWA, so Launch opens it in a new tab.
        icon: '🚆',
        ctaLabel: 'Study Track',
        stack: [
          'Zoneless Angular 22',
          'Standalone PWA (service worker, offline)',
          'Signals store with a sync outbox',
          'Sync spaces: Cloudflare Worker and D1, no accounts',
          'Pure TypeScript schedule model',
          'English',
        ],
        features: [
          'Today: the plan’s hours with one-tap logging, what to study from, to-dos carried over, and the milestones in reach',
          'Week, Learn and Plan: each day’s hours, 72 materials by phase, a Fluent Python chapter plan, estimates and gate checks',
          'Progress: a burn chart, the gates, and the end date projected from the planned hours or the last 14 days’ pace',
          'Jobs: applications, the interview rate and the odds of an offer by the last gate',
        ],
        architectureNotes:
          'Local-first in localStorage: each save writes the tracker, its edit times and the sync outbox in one go. The tracker splits into records, so edits made on two devices at once both survive, and a device joins a sync space with a one-use code instead of an account.',
      },
      {
        id: 'learning',
        title: 'Learning Engine · Capture Anything, Review in 3 Minutes',
        category: 'production',
        badge: {
          label: 'Spaced Repetition with AI Explanations',
          variant: 'success',
        },
        eyebrow: 'FSRS Daily Sets, Teach-Back and a Knowledge Garden',
        summary:
          'A personal spaced-repetition engine every app captures into: type or say an idea, get a short Feynman explanation and recall questions, then review a capped Daily Set of about 3 minutes, scheduled with FSRS. Here it starts empty and stays in your browser, with a guide to using it and to how it works with StudyLM.',
        route: '/apps/learning',
        icon: '🧠',
        ctaLabel: 'Learning Engine',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'ts-fsrs (FSRS-6)',
          'NgRx SignalStore',
          'Dexie IndexedDB',
          'NestJS · Cloudflare Workers',
        ],
        features: [
          'A Daily Set of 5–10 cards, swiped right, up or left, with keyboard and button fallbacks',
          'AI-written Feynman explanations and recall prompts, validated against strict schemas',
          'Forgiving streaks with freezes and a repair window, XP and a Knowledge Garden drawn from memory tiers',
          'Teach-back by voice or text, contrast cards, and StudyLM cards that join the reviews',
        ],
        architectureNotes:
          'Local-first: Dexie on each device with an outbox and idempotent sync through NestJS; FSRS memory, streaks and XP are derived from append-only review events, never stored.',
      },
      {
        id: 'whatsapp',
        title:
          'ChatPulse · WhatsApp Chat & AI Relationship Intelligence Analyzer',
        category: 'production',
        badge: {
          label: '💬 In-Browser ZIP + n8n AI',
          variant: 'success',
          pulse: true,
        },
        eyebrow: 'Privacy-First Messaging Analytics · Behavioral Telemetry',
        summary:
          'In-browser WhatsApp export (.txt/.zip) intelligence suite. Extracts transcripts in RAM while bypassing media, computes reply latency distributions, 7×24 activity heatmaps, shareable Wrapped summary cards, and connects to an n8n webhook for AI analysis.',
        route: '/apps/whatsapp',
        icon: '💬',
        ctaLabel: 'ChatPulse',
        stack: [
          'Zoneless Angular 22',
          'Native Federation',
          'Web DecompressionStream',
          'NgRx SignalStore',
          'n8n AI Webhook',
        ],
        features: [
          'In-Memory ZIP & TXT Ingestion: Extracts text while skipping heavy media files',
          'Multi-Format iOS & Android Parser: Auto-detects DD/MM vs MM/DD ordering',
          'Reply & Initiation Dynamics: Turnaround times, session starters, and double-texting index',
          '7×24 Activity Heatmap and shareable Wrapped card',
        ],
        architectureNotes:
          '100% client-side archive extraction and parsing with zero server uploads.',
      },
    ]);
  });

  private readonly labsEn: AppItem[] = [
    {
      id: 'sky',
      title:
        'Sky Lab · Interactive 3D Planetarium & Celestial Ephemeris Engine',
      category: 'lab',
      badge: { label: '🌌 3D WebGL Engine', variant: 'info' },
      eyebrow: 'Astronomy & 3D Graphics · WebGL & Orekit Spring Boot',
      summary:
        'Pick any location on Earth, dive down from orbit to ground level, and explore the night sky in real time: 5,000 accurate stars, constellations, exact Moon phases, visible planets, the Milky Way, and meteor showers.',
      route: '/labs/sky',
      icon: '✨',
      ctaLabel: 'Sky Lab',
      stack: [
        'Three.js WebGL',
        'Custom GLSL Shaders',
        'Astronomy Engine',
        'Spring Boot 4 + Orekit',
        'Render Hosted Orbit API',
      ],
      features: [
        'Interactive 3D Earth Globe with smooth orbital dive down to ground observer perspective',
        'Real-Time Starfield of 5,000 real stars with constellation figure projections',
        'True Moon Phase & Planet ephemerides calculations for any historical or future date',
        'Astronomical Twilight, darkness windows, and observation condition planner',
      ],
      architectureNotes:
        'Framework-free Three.js engine with on-demand frame rendering, off-screen pausing, and automated tier scaling for 60fps performance across mobile and desktop.',
    },
    {
      id: 'rxjs',
      title: 'RxJS Interactive Lab · Stream Operators & Reactive Architecture',
      category: 'lab',
      badge: { label: '🧪 Reactive Lab', variant: 'warning' },
      eyebrow: 'Reactive Programming · Marble Visualizers & Backpressure',
      summary:
        'An interactive laboratory for mastering complex RxJS stream mechanics: animated marble diagrams, operator comparisons, backpressure strategies, multicast subjects, and signal interoperability.',
      route: '/labs/rxjs',
      icon: '⚡',
      ctaLabel: 'RxJS Lab',
      stack: [
        'Angular 22 Zoneless',
        'RxJS 7+',
        'SVG Animated Pipelines',
        'Signal-to-Observable Interop',
      ],
      features: [
        'Live Marble Diagrams showing asynchronous value emission and error propagation',
        'Side-by-Side Backpressure Showdown: debounceTime vs throttleTime vs auditTime vs sampleTime',
        'Combination Operator Simulator: switchMap vs mergeMap vs concatMap vs exhaustMap',
        'Production Resilient Patterns: exponential backoff retry and request deduplication',
      ],
      architectureNotes:
        'Zoneless reactive pipeline visualizer connecting RxJS Observables directly to Angular Signals without zone.js overhead.',
    },
    {
      id: 'ngrx',
      title: 'NgRx State Architecture Lab · SignalStore & Redux Workbench',
      category: 'lab',
      badge: { label: '🏛️ Architecture Lab', variant: 'neutral' },
      eyebrow: 'State Architecture · NgRx Store & @ngrx/signals',
      summary:
        'Comprehensive workbench exploring enterprise state architectures: visual Redux unidirectional data flow, asynchronous side-effects, declarative SignalStore with entity normalization, and an architectural comparison matrix.',
      route: '/labs/ngrx',
      icon: '🧠',
      ctaLabel: 'NgRx Lab',
      stack: [
        'Angular 22',
        '@ngrx/signals',
        '@ngrx/signals/entities',
        'NgRx Store & Effects',
        '@ah/ui Design System',
      ],
      features: [
        'Interactive 4-Stage Redux Cycle (Dispatch Action → Reducer Transition → Selector Query → Effect Execution)',
        'Declarative SignalStore with withEntities(), withComputed(), and rxMethod() async pipelines',
        'Time-Travel Debugging Panel with state snapshots, replay controls, and rollback capability',
        'Architectural Showdown: In-depth comparison matrix of NgRx Store vs SignalStore vs Service-based state',
      ],
      architectureNotes:
        'Demonstrates modern Angular state patterns with zero zone.js overhead, combining lightweight functional composition with robust enterprise invariants.',
    },
  ];

  /** The labs in the site's language: English, with French and Arabic text over it. */
  protected readonly engineeringLabs = computed<AppItem[]>(() => {
    const copy = LAB_COPY[this.currentLang()];
    const all = this.labsEn.map((lab) => {
      const text = copy?.[lab.id];
      return text
        ? { ...lab, ...text, badge: { ...lab.badge, label: text.badge } }
        : lab;
    });
    return all.filter((lab) => isAppEnabled(lab.id));
  });

  constructor() {
    inject(Seo).update({
      title: 'Applications & Interactive Engineering Labs · Ahmed Hrichi',
      description:
        'Explore live production applications and interactive engineering laboratories: LuxPath public lighting, Basecamp camping planner, PulseOps commercial dispatch, StrategyApp financial planning, Sky Lab 3D planetarium, RxJS and NgRx architectures.',
      path: '/apps',
    });

    afterNextRender(() => {
      const host = this.document.defaultView?.location.hostname ?? '';
      this.isLocalHost.set(host === 'localhost' || host === '127.0.0.1');
    });
  }
}
