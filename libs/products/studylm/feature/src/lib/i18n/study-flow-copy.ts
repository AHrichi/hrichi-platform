import type { SiteLanguage } from '@ah/shared/state';

/**
 * Words for the bulk writer, the Today panel, review sessions and quiz
 * results (ADR-0062). Numbers stand after a colon or in brackets, so no
 * language needs plural forms. `{name}` is filled in by `fill`.
 */
export interface StudyFlowCopy {
  /** Asked before a roadmap is replaced. */
  rewriteRoadmap: string;
  bulk: {
    title: string;
    intro: string;
    /** The row of chips. */
    chooseLabel: string;
    lesson: string;
    cards: string;
    quiz: string;
    start: string;
    nothingLeft: string;
    chooseOne: string;
    demoCap: string;
    running: string;
    /** The run belongs to a subject that isn't open. */
    runningFor: string;
    canStudy: string;
    busyUntil: string;
    stop: string;
    done: string;
    stopped: string;
    stillBusy: string;
    /** As `stillBusy`, when it was the official pages that couldn't be read. */
    pagesBusy: string;
    restFromMemory: string;
    someFailed: string;
    retryFailed: string;
    close: string;
    listLabel: string;
    waiting: string;
    writing: string;
    ready: string;
    failed: string;
  };
  today: {
    title: string;
    review: string;
    reviewHint: string;
    newCards: string;
    newCardsHint: string;
    mistakes: string;
    mistakesHint: string;
    lesson: string;
    lessonHint: string;
    continueLesson: string;
    writeLesson: string;
    writeLessonHint: string;
    allDone: string;
    nextCards: string;
    first: string;
  };
  session: {
    progress: string;
    showAnswer: string;
    thinkFirst: string;
    howWell: string;
    thisSession: string;
    days: string;
    months: string;
    leave: string;
    doneTitle: string;
    doneText: string;
    forgotten: string;
    nextOn: string;
    moreNew: string;
    toQuiz: string;
    backToDeck: string;
    reviewToday: string;
    studySection: string;
  };
  quizResult: {
    title: string;
    score: string;
    perfect: string;
    retry: string;
    review: string;
    studyCards: string;
    readLesson: string;
    missedLabel: string;
    yourAnswer: string;
    rightAnswer: string;
    unanswered: string;
    retrying: string;
    allQuestions: string;
  };
  /** A page the AI read to write this. */
  writtenFrom: string;
  /** Official pages about the section; the AI didn't read them. */
  readMore: string;
  /** On AI-written material when the official pages could not be read. */
  fromMemory: string;
  /** While the official pages can't be read, and what the learner can do. */
  pages: {
    waiting: string;
    stillBusy: string;
    tryAgain: string;
    fromMemory: string;
    /** What it is about, before a colon. */
    lesson: string;
    cards: string;
    quiz: string;
  };
}

/** Puts values into a text's `{name}` places. */
export function fill(
  text: string,
  values: Record<string, string | number>,
): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

export const STUDY_FLOW_COPY: Record<SiteLanguage, StudyFlowCopy> = {
  en: {
    rewriteRoadmap:
      'Write a new roadmap? It replaces this one. Sections with the same title keep their lesson, cards and quiz. Cards of removed sections stay in your deck.',
    bulk: {
      title: 'Write the whole roadmap',
      intro:
        'The AI writes what is missing, section by section. You can study the first ones while it writes the rest.',
      chooseLabel: 'What to write',
      lesson: 'Lessons ({n})',
      cards: 'Flashcards ({n})',
      quiz: 'Quizzes ({n})',
      start: 'Write what is missing',
      nothingLeft: 'Every section has these already.',
      chooseOne: 'Choose at least one.',
      demoCap: 'In this demo, one click writes up to {n} pieces.',
      running: 'Writing: {done} of {total}',
      runningFor: 'Writing "{subject}": {done} of {total}',
      canStudy: 'You can keep studying. Each piece appears when it is ready.',
      busyUntil: 'The free AI is busy. Going on at {time}.',
      stop: 'Stop',
      done: 'All written.',
      stopped: 'Stopped. What was written is saved: {done} of {total}.',
      stillBusy:
        'The free AI has reached its limit for now. What was written is saved: {done} of {total}. Try the rest later today or tomorrow.',
      pagesBusy:
        'The official pages can’t be read right now. What was written is saved: {done} of {total}. Try the rest later, or have it written from memory. It may then contain mistakes.',
      restFromMemory: 'Write the rest from memory',
      someFailed: 'Written: {done} of {total}. Not written: {failed}.',
      retryFailed: 'Try those again',
      close: 'Close',
      listLabel: 'Progress by section',
      waiting: 'Waiting',
      writing: 'Writing',
      ready: 'Ready',
      failed: 'Not written',
    },
    today: {
      title: 'Today',
      review: 'Review cards ({n})',
      reviewHint:
        'You are about to forget these. A minute now saves relearning.',
      newCards: 'Learn new cards ({n})',
      newCardsHint:
        'A few a day is enough: each one comes back when it should.',
      mistakes: 'Retry quiz mistakes ({n})',
      mistakesHint: 'What you got wrong is what is worth another look.',
      lesson: 'Next lesson: {title}',
      lessonHint: 'Learn it first; the cards and the quiz make it stick.',
      continueLesson: 'Go on with: {title}',
      writeLesson: 'Write the next lesson: {title}',
      writeLessonHint: 'The AI needs a minute or two. You can follow along.',
      allDone: 'You are done for today.',
      nextCards: 'The next cards come back on {date}.',
      first: 'Start here',
    },
    session: {
      progress: 'Recalled: {done} of {total}',
      showAnswer: 'Show the answer',
      thinkFirst: 'Say the answer to yourself first.',
      howWell: 'How well did you know it?',
      thisSession: 'soon',
      days: '{n} d',
      months: '{n} mo',
      leave: 'Leave the review',
      doneTitle: 'Review done',
      doneText: 'Cards recalled: {n}.',
      forgotten: 'Needed another go: {n}. They come back sooner.',
      nextOn: 'Next review: {date}.',
      moreNew: 'Learn 10 more',
      toQuiz: 'Take a quiz',
      backToDeck: 'Browse all cards',
      reviewToday: 'Review today’s cards ({n})',
      studySection: 'Study this section',
    },
    quizResult: {
      title: 'Your result',
      score: '{correct} of {answered} right',
      perfect: 'All right. Come back in a few days to check it stuck.',
      retry: 'Retry my mistakes ({n})',
      review: 'Look at the answers',
      studyCards: 'Study the cards',
      readLesson: 'Open the lesson',
      missedLabel: 'What to go over',
      yourAnswer: 'You chose:',
      rightAnswer: 'Right:',
      unanswered: 'Not answered: {n}',
      retrying: 'Only your mistakes',
      allQuestions: 'Show all questions',
    },
    writtenFrom: 'Written from:',
    readMore: 'Read more:',
    fromMemory:
      'The AI wrote this from memory, not from the docs. It may be wrong.',
    pages: {
      waiting:
        'The free AI that reads the official pages is busy. Trying them again at {time}.',
      stillBusy:
        'The official pages still can’t be read, because the free AI that opens them is busy. Try again later, or have this written from memory. It may then contain mistakes.',
      tryAgain: 'Try the pages again',
      fromMemory: 'Write it from memory',
      lesson: 'Lesson',
      cards: 'Flashcards',
      quiz: 'Quiz',
    },
  },
  fr: {
    rewriteRoadmap:
      'Écrire un nouveau parcours ? Il remplace celui-ci. Les sections de même titre gardent leur leçon, leurs cartes et leur quiz. Les cartes des sections retirées restent dans votre paquet.',
    bulk: {
      title: 'Écrire toute la feuille de route',
      intro:
        'L’IA écrit ce qui manque, section par section. Vous pouvez étudier les premières pendant qu’elle écrit les autres.',
      chooseLabel: 'Que faut-il écrire',
      lesson: 'Leçons ({n})',
      cards: 'Cartes ({n})',
      quiz: 'Quiz ({n})',
      start: 'Écrire ce qui manque',
      nothingLeft: 'Toutes les sections les ont déjà.',
      chooseOne: 'Choisissez au moins un type.',
      demoCap: 'Dans cette démo, un clic écrit jusqu’à {n} éléments.',
      running: 'Écriture : {done} sur {total}',
      runningFor: 'Écriture de « {subject} » : {done} sur {total}',
      canStudy:
        'Vous pouvez continuer à étudier. Chaque élément apparaît dès qu’il est prêt.',
      busyUntil: 'L’IA gratuite est occupée. Reprise à {time}.',
      stop: 'Arrêter',
      done: 'Tout est écrit.',
      stopped: 'Arrêté. Ce qui est écrit est enregistré : {done} sur {total}.',
      stillBusy:
        'L’IA gratuite a atteint sa limite pour le moment. Ce qui est écrit est enregistré : {done} sur {total}. Réessayez plus tard ou demain.',
      pagesBusy:
        'Les pages officielles sont illisibles pour le moment. Ce qui est écrit est enregistré : {done} sur {total}. Réessayez plus tard, ou faites écrire le reste de mémoire. Il peut alors contenir des erreurs.',
      restFromMemory: 'Écrire le reste de mémoire',
      someFailed: 'Écrits : {done} sur {total}. Non écrits : {failed}.',
      retryFailed: 'Réessayer ceux-là',
      close: 'Fermer',
      listLabel: 'Avancement par section',
      waiting: 'En attente',
      writing: 'En cours',
      ready: 'Prêt',
      failed: 'Non écrit',
    },
    today: {
      title: 'Aujourd’hui',
      review: 'Réviser les cartes ({n})',
      reviewHint:
        'Vous êtes sur le point de les oublier. Une minute maintenant évite de tout réapprendre.',
      newCards: 'Apprendre de nouvelles cartes ({n})',
      newCardsHint:
        'Quelques-unes par jour suffisent : chacune revient au bon moment.',
      mistakes: 'Refaire les erreurs du quiz ({n})',
      mistakesHint: 'Ce que vous avez raté mérite un second regard.',
      lesson: 'Prochaine leçon : {title}',
      lessonHint: 'Apprenez d’abord ; les cartes et le quiz l’ancrent.',
      continueLesson: 'Continuer : {title}',
      writeLesson: 'Écrire la prochaine leçon : {title}',
      writeLessonHint:
        'L’IA a besoin d’une minute ou deux. Vous pouvez suivre.',
      allDone: 'C’est tout pour aujourd’hui.',
      nextCards: 'Les prochaines cartes reviennent le {date}.',
      first: 'Commencez ici',
    },
    session: {
      progress: 'Retrouvées : {done} sur {total}',
      showAnswer: 'Voir la réponse',
      thinkFirst: 'Dites-vous d’abord la réponse.',
      howWell: 'La saviez-vous bien ?',
      thisSession: 'bientôt',
      days: '{n} j',
      months: '{n} mois',
      leave: 'Quitter la révision',
      doneTitle: 'Révision terminée',
      doneText: 'Cartes retrouvées : {n}.',
      forgotten: 'À revoir : {n}. Elles reviendront plus tôt.',
      nextOn: 'Prochaine révision : {date}.',
      moreNew: 'En apprendre 10 de plus',
      toQuiz: 'Faire un quiz',
      backToDeck: 'Parcourir les cartes',
      reviewToday: 'Réviser les cartes du jour ({n})',
      studySection: 'Étudier cette section',
    },
    quizResult: {
      title: 'Votre résultat',
      score: '{correct} sur {answered} justes',
      perfect: 'Tout est juste. Revenez dans quelques jours pour vérifier.',
      retry: 'Refaire mes erreurs ({n})',
      review: 'Voir les réponses',
      studyCards: 'Étudier les cartes',
      readLesson: 'Ouvrir la leçon',
      missedLabel: 'À revoir',
      yourAnswer: 'Votre choix :',
      rightAnswer: 'Juste :',
      unanswered: 'Sans réponse : {n}',
      retrying: 'Vos erreurs seulement',
      allQuestions: 'Voir toutes les questions',
    },
    writtenFrom: 'Écrit à partir de :',
    readMore: 'En savoir plus :',
    fromMemory:
      'L’IA a écrit ceci de mémoire, sans lire la documentation. Cela peut être faux.',
    pages: {
      waiting:
        'L’IA gratuite qui lit les pages officielles est occupée. Nouvel essai à {time}.',
      stillBusy:
        'Les pages officielles restent illisibles, car l’IA gratuite qui les ouvre est occupée. Réessayez plus tard, ou faites écrire ceci de mémoire. Le texte peut alors contenir des erreurs.',
      tryAgain: 'Réessayer avec les pages',
      fromMemory: 'Écrire de mémoire',
      lesson: 'Leçon',
      cards: 'Cartes',
      quiz: 'Quiz',
    },
  },
  ar: {
    rewriteRoadmap:
      'هل تريد كتابة خارطة جديدة؟ ستحل محل هذه. الأقسام التي تحمل العنوان نفسه تحتفظ بدرسها وبطاقاتها واختبارها. وتبقى بطاقات الأقسام المحذوفة في مجموعتك.',
    bulk: {
      title: 'كتابة الخارطة كاملة',
      intro:
        'يكتب الذكاء الاصطناعي ما ينقص، قسمًا بعد قسم. يمكنك دراسة الأقسام الأولى بينما يكتب الباقي.',
      chooseLabel: 'ما الذي يُكتب',
      lesson: 'الدروس ({n})',
      cards: 'البطاقات ({n})',
      quiz: 'الاختبارات ({n})',
      start: 'اكتب ما ينقص',
      nothingLeft: 'كل الأقسام لديها هذا بالفعل.',
      chooseOne: 'اختر نوعًا واحدًا على الأقل.',
      demoCap: 'في هذه النسخة التجريبية، العدد الأقصى لكل نقرة: {n}.',
      running: 'جارٍ الكتابة: {done} من {total}',
      runningFor: 'جارٍ كتابة «{subject}»: {done} من {total}',
      canStudy: 'يمكنك متابعة الدراسة. يظهر كل جزء عندما يجهز.',
      busyUntil: 'الذكاء الاصطناعي المجاني مشغول. المتابعة عند {time}.',
      stop: 'إيقاف',
      done: 'اكتملت الكتابة.',
      stopped: 'توقفت الكتابة. ما كُتب محفوظ: {done} من {total}.',
      stillBusy:
        'بلغ الذكاء الاصطناعي المجاني حدّه الآن. ما كُتب محفوظ: {done} من {total}. جرّب الباقي لاحقًا اليوم أو غدًا.',
      pagesBusy:
        'تتعذّر قراءة الصفحات الرسمية الآن. ما كُتب محفوظ: {done} من {total}. جرّب الباقي لاحقًا، أو اطلب كتابته من الذاكرة، وقد يحتوي عندها على أخطاء.',
      restFromMemory: 'اكتب الباقي من الذاكرة',
      someFailed: 'كُتب: {done} من {total}. لم يُكتب: {failed}.',
      retryFailed: 'أعد المحاولة لهذه',
      close: 'إغلاق',
      listLabel: 'التقدم حسب القسم',
      waiting: 'في الانتظار',
      writing: 'قيد الكتابة',
      ready: 'جاهز',
      failed: 'لم يُكتب',
    },
    today: {
      title: 'اليوم',
      review: 'راجع البطاقات ({n})',
      reviewHint: 'أنت على وشك نسيانها. دقيقة الآن تغني عن التعلم من جديد.',
      newCards: 'تعلّم بطاقات جديدة ({n})',
      newCardsHint: 'القليل كل يوم يكفي: كل بطاقة تعود في وقتها.',
      mistakes: 'أعد أخطاء الاختبار ({n})',
      mistakesHint: 'ما أخطأت فيه هو ما يستحق نظرة أخرى.',
      lesson: 'الدرس التالي: {title}',
      lessonHint: 'تعلّم أولًا، ثم تثبّته البطاقات والاختبار.',
      continueLesson: 'تابع: {title}',
      writeLesson: 'اكتب الدرس التالي: {title}',
      writeLessonHint:
        'يحتاج الذكاء الاصطناعي دقيقة أو دقيقتين. يمكنك المتابعة.',
      allDone: 'انتهيت لهذا اليوم.',
      nextCards: 'تعود البطاقات التالية يوم {date}.',
      first: 'ابدأ من هنا',
    },
    session: {
      progress: 'تذكّرت: {done} من {total}',
      showAnswer: 'أظهر الإجابة',
      thinkFirst: 'قل الإجابة لنفسك أولًا.',
      howWell: 'إلى أي حد كنت تعرفها؟',
      thisSession: 'قريبًا',
      days: '{n} ي',
      months: '{n} ش',
      leave: 'اترك المراجعة',
      doneTitle: 'انتهت المراجعة',
      doneText: 'البطاقات التي تذكّرتها: {n}.',
      forgotten: 'احتاجت محاولة أخرى: {n}. ستعود أبكر.',
      nextOn: 'المراجعة التالية: {date}.',
      moreNew: 'تعلّم 10 أخرى',
      toQuiz: 'ابدأ اختبارًا',
      backToDeck: 'تصفح كل البطاقات',
      reviewToday: 'راجع بطاقات اليوم ({n})',
      studySection: 'ادرس هذا القسم',
    },
    quizResult: {
      title: 'نتيجتك',
      score: '{correct} من {answered} صحيحة',
      perfect: 'كلها صحيحة. عد بعد أيام لتتأكد أنها ثبتت.',
      retry: 'أعد أخطائي ({n})',
      review: 'انظر إلى الإجابات',
      studyCards: 'ادرس البطاقات',
      readLesson: 'افتح الدرس',
      missedLabel: 'ما يستحق المراجعة',
      yourAnswer: 'اخترت:',
      rightAnswer: 'الصحيح:',
      unanswered: 'دون إجابة: {n}',
      retrying: 'أخطاؤك فقط',
      allQuestions: 'أظهر كل الأسئلة',
    },
    writtenFrom: 'كُتب اعتمادًا على:',
    readMore: 'اقرأ المزيد:',
    fromMemory:
      'كتب الذكاء الاصطناعي هذا من ذاكرته دون قراءة الوثائق. قد يكون خاطئًا.',
    pages: {
      waiting:
        'الذكاء الاصطناعي المجاني الذي يقرأ الصفحات الرسمية مشغول. ستُعاد المحاولة عند {time}.',
      stillBusy:
        'ما زالت قراءة الصفحات الرسمية متعذّرة لأن الذكاء الاصطناعي المجاني الذي يفتحها مشغول. حاول لاحقًا، أو اطلب الكتابة من الذاكرة، وقد تحتوي عندها على أخطاء.',
      tryAgain: 'أعد محاولة قراءة الصفحات',
      fromMemory: 'اكتب من الذاكرة',
      lesson: 'الدرس',
      cards: 'البطاقات',
      quiz: 'الاختبار',
    },
  },
  it: {
    rewriteRoadmap:
      'Scrivere una nuova roadmap? Sostituisce questa. Le sezioni con lo stesso titolo conservano lezione, schede e quiz. Le schede delle sezioni rimosse restano nel tuo mazzo.',
    bulk: {
      title: 'Scrivi tutta la roadmap',
      intro:
        'L’IA scrive ciò che manca, sezione per sezione. Puoi studiare le prime mentre scrive le altre.',
      chooseLabel: 'Che cosa scrivere',
      lesson: 'Lezioni ({n})',
      cards: 'Flashcard ({n})',
      quiz: 'Quiz ({n})',
      start: 'Scrivi ciò che manca',
      nothingLeft: 'Tutte le sezioni li hanno già.',
      chooseOne: 'Scegline almeno uno.',
      demoCap: 'In questa demo un clic scrive fino a {n} elementi.',
      running: 'Scrittura: {done} di {total}',
      runningFor: 'Scrittura di "{subject}": {done} di {total}',
      canStudy:
        'Puoi continuare a studiare. Ogni elemento appare appena è pronto.',
      busyUntil: 'L’IA gratuita è occupata. Si riprende alle {time}.',
      stop: 'Ferma',
      done: 'Tutto scritto.',
      stopped: 'Fermato. Ciò che è scritto è salvato: {done} di {total}.',
      stillBusy:
        'L’IA gratuita ha raggiunto il limite per ora. Ciò che è scritto è salvato: {done} di {total}. Riprova più tardi o domani.',
      pagesBusy:
        'Ora le pagine ufficiali non si possono leggere. Ciò che è scritto è salvato: {done} di {total}. Riprova più tardi, oppure fai scrivere il resto a memoria. Potrebbe allora contenere errori.',
      restFromMemory: 'Scrivi il resto a memoria',
      someFailed: 'Scritti: {done} di {total}. Non scritti: {failed}.',
      retryFailed: 'Riprova quelli',
      close: 'Chiudi',
      listLabel: 'Avanzamento per sezione',
      waiting: 'In attesa',
      writing: 'In scrittura',
      ready: 'Pronto',
      failed: 'Non scritto',
    },
    today: {
      title: 'Oggi',
      review: 'Ripassa le carte ({n})',
      reviewHint:
        'Stai per dimenticarle. Un minuto ora evita di impararle da capo.',
      newCards: 'Impara nuove carte ({n})',
      newCardsHint: 'Poche al giorno bastano: ognuna torna al momento giusto.',
      mistakes: 'Rifai gli errori del quiz ({n})',
      mistakesHint: 'Ciò che hai sbagliato merita un altro sguardo.',
      lesson: 'Prossima lezione: {title}',
      lessonHint: 'Prima impara; le carte e il quiz la fissano.',
      continueLesson: 'Continua: {title}',
      writeLesson: 'Scrivi la prossima lezione: {title}',
      writeLessonHint: 'All’IA serve un minuto o due. Puoi seguirla.',
      allDone: 'Per oggi hai finito.',
      nextCards: 'Le prossime carte tornano il {date}.',
      first: 'Inizia da qui',
    },
    session: {
      progress: 'Ricordate: {done} di {total}',
      showAnswer: 'Mostra la risposta',
      thinkFirst: 'Prima prova a rispondere a mente.',
      howWell: 'Quanto bene la sapevi?',
      thisSession: 'tra poco',
      days: '{n} g',
      months: '{n} mesi',
      leave: 'Lascia il ripasso',
      doneTitle: 'Ripasso finito',
      doneText: 'Carte ricordate: {n}.',
      forgotten: 'Da rivedere: {n}. Torneranno prima.',
      nextOn: 'Prossimo ripasso: {date}.',
      moreNew: 'Imparane altre 10',
      toQuiz: 'Fai un quiz',
      backToDeck: 'Sfoglia tutte le carte',
      reviewToday: 'Ripassa le carte di oggi ({n})',
      studySection: 'Studia questa sezione',
    },
    quizResult: {
      title: 'Il tuo risultato',
      score: '{correct} di {answered} giuste',
      perfect: 'Tutto giusto. Torna tra qualche giorno per verificare.',
      retry: 'Rifai i miei errori ({n})',
      review: 'Guarda le risposte',
      studyCards: 'Studia le carte',
      readLesson: 'Apri la lezione',
      missedLabel: 'Da ripassare',
      yourAnswer: 'Hai scelto:',
      rightAnswer: 'Giusta:',
      unanswered: 'Senza risposta: {n}',
      retrying: 'Solo i tuoi errori',
      allQuestions: 'Mostra tutte le domande',
    },
    writtenFrom: 'Scritto a partire da:',
    readMore: 'Per saperne di più:',
    fromMemory:
      'L’IA ha scritto questo a memoria, senza leggere la documentazione. Potrebbe essere sbagliato.',
    pages: {
      waiting:
        'L’IA gratuita che legge le pagine ufficiali è occupata. Nuovo tentativo alle {time}.',
      stillBusy:
        'Le pagine ufficiali non si possono ancora leggere, perché l’IA gratuita che le apre è occupata. Riprova più tardi, oppure fai scrivere questo a memoria. Potrebbe allora contenere errori.',
      tryAgain: 'Riprova con le pagine',
      fromMemory: 'Scrivi a memoria',
      lesson: 'Lezione',
      cards: 'Flashcard',
      quiz: 'Quiz',
    },
  },
  de: {
    rewriteRoadmap:
      'Einen neuen Lehrplan schreiben? Er ersetzt diesen. Abschnitte mit gleichem Titel behalten Lektion, Karten und Quiz. Karten entfernter Abschnitte bleiben in deinem Stapel.',
    bulk: {
      title: 'Den ganzen Lehrplan schreiben',
      intro:
        'Die KI schreibt, was fehlt, Abschnitt für Abschnitt. Die ersten kannst du schon lernen, während sie den Rest schreibt.',
      chooseLabel: 'Was geschrieben wird',
      lesson: 'Lektionen ({n})',
      cards: 'Karten ({n})',
      quiz: 'Quizze ({n})',
      start: 'Fehlendes schreiben',
      nothingLeft: 'Alle Abschnitte haben das schon.',
      chooseOne: 'Wähle mindestens eines.',
      demoCap: 'In dieser Demo schreibt ein Klick bis zu {n} Teile.',
      running: 'Geschrieben: {done} von {total}',
      runningFor: 'Für „{subject}“ geschrieben: {done} von {total}',
      canStudy:
        'Du kannst weiterlernen. Jeder Teil erscheint, sobald er fertig ist.',
      busyUntil: 'Die kostenlose KI ist ausgelastet. Weiter um {time}.',
      stop: 'Anhalten',
      done: 'Alles geschrieben.',
      stopped: 'Angehalten. Geschriebenes ist gespeichert: {done} von {total}.',
      stillBusy:
        'Die kostenlose KI hat ihr Limit vorerst erreicht. Geschriebenes ist gespeichert: {done} von {total}. Versuche den Rest später oder morgen.',
      pagesBusy:
        'Die offiziellen Seiten lassen sich gerade nicht lesen. Geschriebenes ist gespeichert: {done} von {total}. Versuche den Rest später, oder lass ihn aus dem Gedächtnis schreiben. Er kann dann Fehler enthalten.',
      restFromMemory: 'Rest aus dem Gedächtnis schreiben',
      someFailed:
        'Geschrieben: {done} von {total}. Nicht geschrieben: {failed}.',
      retryFailed: 'Diese erneut versuchen',
      close: 'Schließen',
      listLabel: 'Fortschritt nach Abschnitt',
      waiting: 'Wartet',
      writing: 'Wird geschrieben',
      ready: 'Fertig',
      failed: 'Nicht geschrieben',
    },
    today: {
      title: 'Heute',
      review: 'Karten wiederholen ({n})',
      reviewHint:
        'Diese vergisst du gleich. Eine Minute jetzt erspart das Neulernen.',
      newCards: 'Neue Karten lernen ({n})',
      newCardsHint:
        'Ein paar am Tag genügen: Jede kommt zur richtigen Zeit wieder.',
      mistakes: 'Quizfehler wiederholen ({n})',
      mistakesHint: 'Was falsch war, ist einen zweiten Blick wert.',
      lesson: 'Nächste Lektion: {title}',
      lessonHint: 'Erst verstehen, dann festigen es Karten und Quiz.',
      continueLesson: 'Weiter mit: {title}',
      writeLesson: 'Nächste Lektion schreiben: {title}',
      writeLessonHint: 'Die KI braucht ein, zwei Minuten. Du kannst zusehen.',
      allDone: 'Für heute bist du fertig.',
      nextCards: 'Die nächsten Karten kommen am {date} wieder.',
      first: 'Hier anfangen',
    },
    session: {
      progress: 'Gewusst: {done} von {total}',
      showAnswer: 'Antwort zeigen',
      thinkFirst: 'Sag dir die Antwort zuerst selbst.',
      howWell: 'Wie gut wusstest du es?',
      thisSession: 'gleich',
      days: '{n} T',
      months: '{n} Mon.',
      leave: 'Wiederholung verlassen',
      doneTitle: 'Wiederholung fertig',
      doneText: 'Gewusste Karten: {n}.',
      forgotten: 'Noch einmal nötig: {n}. Sie kommen früher wieder.',
      nextOn: 'Nächste Wiederholung: {date}.',
      moreNew: '10 weitere lernen',
      toQuiz: 'Quiz machen',
      backToDeck: 'Alle Karten ansehen',
      reviewToday: 'Karten von heute wiederholen ({n})',
      studySection: 'Diesen Abschnitt lernen',
    },
    quizResult: {
      title: 'Dein Ergebnis',
      score: '{correct} von {answered} richtig',
      perfect: 'Alles richtig. Prüfe in ein paar Tagen, ob es sitzt.',
      retry: 'Meine Fehler wiederholen ({n})',
      review: 'Antworten ansehen',
      studyCards: 'Karten lernen',
      readLesson: 'Lektion öffnen',
      missedLabel: 'Das lohnt sich noch einmal',
      yourAnswer: 'Deine Wahl:',
      rightAnswer: 'Richtig:',
      unanswered: 'Nicht beantwortet: {n}',
      retrying: 'Nur deine Fehler',
      allQuestions: 'Alle Fragen zeigen',
    },
    writtenFrom: 'Geschrieben nach:',
    readMore: 'Mehr dazu:',
    fromMemory:
      'Die KI hat das aus dem Gedächtnis geschrieben, ohne die Doku zu lesen. Es kann falsch sein.',
    pages: {
      waiting:
        'Die kostenlose KI, die die offiziellen Seiten liest, ist ausgelastet. Neuer Versuch um {time}.',
      stillBusy:
        'Die offiziellen Seiten lassen sich noch immer nicht lesen, weil die kostenlose KI, die sie öffnet, ausgelastet ist. Versuche es später, oder lass dies aus dem Gedächtnis schreiben. Es kann dann Fehler enthalten.',
      tryAgain: 'Seiten erneut versuchen',
      fromMemory: 'Aus dem Gedächtnis schreiben',
      lesson: 'Lektion',
      cards: 'Karten',
      quiz: 'Quiz',
    },
  },
};
