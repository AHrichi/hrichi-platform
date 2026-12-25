import { inject } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  type,
  withMethods,
} from '@ngrx/signals';
import { carryOver } from './carry-over';
import { isPagesBusy, whenPagesOpen } from '../services/pages-wait';
import type { PagesWaitState, StudyLmState } from './studylm.state';
import {
  StudyLmApiService,
  WORKFLOW_FEATURES,
} from '../services/studylm-api.service';

/**
 * In-flight AI requests a learner can walk away from, per store instance:
 * closing the explanation modal or pressing "Cancel" aborts them, so a late
 * reply never lands on top of a newer one.
 */
const inFlight = new WeakMap<
  object,
  { roadmap?: AbortController; elaboration?: AbortController }
>();
function startRequest(
  store: object,
  kind: 'roadmap' | 'elaboration',
): AbortController {
  const slots = inFlight.get(store) ?? {};
  slots[kind]?.abort();
  const controller = new AbortController();
  slots[kind] = controller;
  inFlight.set(store, slots);
  return controller;
}
function cancelRequest(store: object, kind: 'roadmap' | 'elaboration'): void {
  inFlight.get(store)?.[kind]?.abort();
}

/** What a hint or deep dive is about. */
import type { SubjectDraft } from '../shell/studytrack-handoff';
export type ElaborationContext = Omit<
  ConceptElaborationRequest,
  'action' | 'mode'
>;
import { StudyLmStorageService } from '../services/studylm-storage.service';
import { StudyLmReviews } from '../services/studylm-reviews.service';
import {
  type AddSourceInput,
  type CompetencyTier,
  type ConceptElaborationRequest,
  type CreateFlashcardInput,
  type CreateQuizQuestionInput,
  type CreateSubjectInput,
  type CurriculumRoadmap,
  type MasteryRating,
  type N8nConnectionConfig,
  inRoadmapOrder,
  NEW_CARDS_PER_DAY,
  pagesFor,
  planStudySession,
  rateStudyCard,
  replaceSectionCards,
  type RoadmapSection,
  type SectionPractice,
  type StudyFlashcard,
  type StudyLmJsonImport,
  type StudyQuizQuestion,
  type StudySource,
  type StudySubject,
  type UpdateSourceInput,
  exportToAnkiCsv,
  exportToMarkdown,
} from '@ah/products/studylm/domain';

/** Saving runs in the background; a failure leaves the in-memory state intact. */
function warnStorageFailure(error: unknown): void {
  console.warn('[studylm] could not persist a change', error);
}

/** Keys in the settings table. */
export const ACTIVE_SUBJECT_SETTING = 'activeSubjectId';
export const N8N_SETTING = 'n8n';

function failureMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function withStudyLmMethods() {
  return signalStoreFeature(
    { state: type<StudyLmState>() },
    withMethods(
      (
        state,
        apiService = inject(StudyLmApiService),
        storageService = inject(StudyLmStorageService),
        // Optional: a store built outside the app (tests) has no link.
        reviews = inject(StudyLmReviews, { optional: true }),
      ) => {
        /**
         * A hint or a deep dive. The modal opens at once, empty: the previous
         * concept's explanation never shows under the new title. A newer
         * request, or closing the modal, aborts this one.
         */
        async function elaborate(
          mode: ConceptElaborationRequest['mode'],
          context: ElaborationContext,
        ): Promise<void> {
          const controller = startRequest(state, 'elaboration');
          patchState(state, {
            activeElaboration: null,
            isLoadingElaboration: true,
            showElaborationModal: true,
            elaborationError: null,
          });
          try {
            const res = await apiService.elaborateConcept(
              { action: 'elaborate_concept', mode, ...context },
              state.n8nConfig().activeEndpoint,
              controller.signal,
            );
            if (controller.signal.aborted) return;
            patchState(state, {
              activeElaboration: res.elaboration,
              isLoadingElaboration: false,
            });
          } catch (err) {
            if (controller.signal.aborted) return;
            patchState(state, {
              isLoadingElaboration: false,
              elaborationError:
                err instanceof Error
                  ? err.message
                  : 'The explanation couldn’t be loaded.',
            });
          }
        }

        /**
         * Replies change the subject that asked for them, by id: the
         * learner may have opened another subject while waiting.
         */
        function updateSubject(
          id: string,
          updater: (current: StudySubject) => StudySubject,
        ) {
          let targetSubject: StudySubject | null = null;
          const updatedList = state.subjects().map((s) => {
            if (s.id !== id) return s;
            const updated = updater(s);
            targetSubject = updated;
            return updated;
          });
          patchState(state, { subjects: updatedList });
          if (targetSubject) {
            storageService.saveSubject(targetSubject).catch(warnStorageFailure);
          }
        }

        function updateActiveSubject(
          updater: (current: StudySubject) => StudySubject,
        ) {
          updateSubject(state.activeSubjectId(), updater);
        }

        /** Changes one roadmap section of a subject. */
        function updateSection(
          subjectId: string,
          sectionId: string,
          change: Partial<RoadmapSection>,
        ) {
          updateSubject(subjectId, (curr) =>
            curr.roadmap
              ? {
                  ...curr,
                  roadmap: {
                    ...curr.roadmap,
                    branches: curr.roadmap.branches.map((b) => ({
                      ...b,
                      sections: b.sections.map((sec) =>
                        sec.id === sectionId ? { ...sec, ...change } : sec,
                      ),
                    })),
                  },
                }
              : curr,
          );
        }

        function clearAnswers(ids: ReadonlySet<string>) {
          updateActiveSubject((curr) => ({
            ...curr,
            quizQuestions: curr.quizQuestions.map((q) =>
              ids.has(q.id)
                ? {
                    ...q,
                    isAnswered: false,
                    userSelectedIndex: undefined,
                    isCorrect: undefined,
                  }
                : q,
            ),
          }));
        }

        /** Marks a section as being written, for each kind asked for. */
        function setGenerating(
          sectionId: string,
          { cards, quiz }: { cards: boolean; quiz: boolean },
          on: boolean,
        ) {
          const next = (ids: string[]) => {
            const others = ids.filter((id) => id !== sectionId);
            return on ? [...others, sectionId] : others;
          };
          patchState(state, (s) => ({
            ...(cards
              ? {
                  generatingFlashcardSectionIds: next(
                    s.generatingFlashcardSectionIds,
                  ),
                }
              : {}),
            ...(quiz
              ? { generatingQuizSectionIds: next(s.generatingQuizSectionIds) }
              : {}),
          }));
        }

        /** Puts a section's new cards and questions into its subject. */
        /** Says where the wait for the pages stands; `undefined` when over. */
        function setPagesWait(
          sectionId: string,
          { cards, quiz }: { cards: boolean; quiz: boolean },
          until: number | null | undefined,
        ) {
          patchState(state, ({ pagesWaits }) => ({
            pagesWaits: [
              ...pagesWaits.filter(
                (wait) =>
                  wait.sectionId !== sectionId ||
                  !((cards && wait.cards) || (quiz && wait.quiz)),
              ),
              ...(until === undefined
                ? []
                : [{ sectionId, cards, quiz, until }]),
            ],
          }));
        }

        function savePractice(
          subjectId: string,
          sectionId: string,
          { cards, quiz }: { cards: boolean; quiz: boolean },
          res: SectionPractice,
        ) {
          updateSubject(subjectId, (curr) => {
            const branches = curr.roadmap?.branches ?? [];
            const order = branches.flatMap((b) => b.sections.map((s) => s.id));
            return {
              ...curr,
              flashcards: cards
                ? inRoadmapOrder(
                    replaceSectionCards(
                      curr.flashcards,
                      sectionId,
                      res.flashcards,
                    ),
                    order,
                  )
                : curr.flashcards,
              quizQuestions: quiz
                ? inRoadmapOrder(
                    [
                      ...curr.quizQuestions.filter(
                        (q) =>
                          q.sectionId !== sectionId ||
                          q.sourceCitation === 'Manual Note',
                      ),
                      ...res.quiz,
                    ],
                    order,
                  )
                : curr.quizQuestions,
            };
          });
          updateSection(subjectId, sectionId, {
            approved: true,
            ...(cards
              ? {
                  flashcardsStatus: 'ready' as const,
                  flashcardsProvider: res.provider,
                }
              : {}),
            ...(quiz
              ? { quizStatus: 'ready' as const, quizProvider: res.provider }
              : {}),
            lastError: undefined,
          });
        }

        return {
          setActiveTier(activeTier: CompetencyTier | 'all') {
            patchState(state, {
              activeTier,
              activeCardIndex: 0,
              isCardFlipped: false,
              cardSession: null,
              activeQuizIndex: 0,
              quizFocusIds: null,
            });
          },

          setActiveSubject(activeSubjectId: string) {
            storageService
              .saveSetting(ACTIVE_SUBJECT_SETTING, activeSubjectId)
              .catch(warnStorageFailure);
            patchState(state, {
              activeSubjectId,
              selectedSectionId: null,
              activeCardIndex: 0,
              isCardFlipped: false,
              activeQuizIndex: 0,
              quizSubmitted: false,
              cardSession: null,
              quizFocusIds: null,
              cardFilter: { ...state.cardFilter(), sectionId: 'all' },
              quizFilter: { ...state.quizFilter(), sectionId: 'all' },
            });
          },

          setSelectedSection(sectionId: string | null) {
            patchState(state, { selectedSectionId: sectionId });
          },

          setCardSectionFilter(sectionId: string | 'all') {
            patchState(state, {
              cardFilter: { ...state.cardFilter(), sectionId },
              activeCardIndex: 0,
              isCardFlipped: false,
              cardSession: null,
            });
          },

          setQuizSectionFilter(sectionId: string | 'all') {
            patchState(state, {
              quizFilter: { ...state.quizFilter(), sectionId },
              activeQuizIndex: 0,
              quizSubmitted: false,
              quizFocusIds: null,
            });
          },

          createSubject(input: CreateSubjectInput) {
            const newSubj: StudySubject = {
              id: `subj-${Date.now()}`,
              title: input.title.trim() || 'Untitled Subject',
              domain: input.domain || 'languages-runtimes',
              description: input.description?.trim() || '',
              roadmap: null,
              sources: [],
              overview: null,
              flashcards: [],
              quizQuestions: [],
              createdAt: new Date().toISOString(),
            };

            patchState(state, {
              subjects: [...state.subjects(), newSubj],
              activeSubjectId: newSubj.id,
              showCreateSubjectModal: false,
              roadmapRejectionReason: null,
            });

            storageService.saveSubject(newSubj).catch(warnStorageFailure);
          },

          deleteSubject(subjectId: string) {
            const remaining = state
              .subjects()
              .filter((s) => s.id !== subjectId);
            storageService.deleteSubject(subjectId).catch(warnStorageFailure);
            storageService
              .deleteGeneratedLessons(subjectId)
              .catch(warnStorageFailure);

            if (remaining.length === 0) {
              const fresh: StudySubject = {
                id: `subj-${Date.now()}`,
                title: 'New Study Subject',
                domain: 'languages-runtimes',
                roadmap: null,
                sources: [],
                overview: null,
                flashcards: [],
                quizQuestions: [],
                createdAt: new Date().toISOString(),
              };
              patchState(state, {
                subjects: [fresh],
                activeSubjectId: fresh.id,
                activeCardIndex: 0,
                activeQuizIndex: 0,
                isCardFlipped: false,
                cardFilter: {
                  tier: 'all',
                  sectionId: 'all',
                  searchQuery: '',
                  onlyBookmarked: false,
                },
              });
              storageService.saveSubject(fresh).catch(warnStorageFailure);
            } else {
              patchState(state, {
                subjects: remaining,
                activeSubjectId:
                  state.activeSubjectId() === subjectId
                    ? remaining[0].id
                    : state.activeSubjectId(),
                activeCardIndex: 0,
                activeQuizIndex: 0,
                isCardFlipped: false,
                cardFilter: {
                  tier: 'all',
                  sectionId: 'all',
                  searchQuery: '',
                  onlyBookmarked: false,
                },
              });
            }
          },

          async generateRoadmapForSubject(subjectId?: string) {
            const id = subjectId || state.activeSubjectId();
            const subject = state.subjects().find((s) => s.id === id);
            if (!subject) return;

            patchState(state, {
              isGeneratingRoadmap: true,
              roadmapRejectionReason: null,
              roadmapError: null,
            });
            const controller = startRequest(state, 'roadmap');

            try {
              const endpoint = state.n8nConfig().activeEndpoint;
              const res = await apiService.generateRoadmap(
                subject.title,
                subject.domain || 'languages-runtimes',
                subject.description,
                endpoint,
                controller.signal,
              );
              if (controller.signal.aborted) return;

              if (res.code === 'NON_SE_TOPIC') {
                patchState(state, {
                  isGeneratingRoadmap: false,
                  roadmapRejectionReason:
                    res.message ||
                    'Subject rejected: Please provide a valid Software Engineering or Computer Science topic.',
                });
                return;
              }
              if (!res.success || !res.roadmap) {
                patchState(state, {
                  isGeneratingRoadmap: false,
                  roadmapError:
                    res.message || 'The AI replied without a usable roadmap.',
                });
                return;
              }

              const newRoadmap: CurriculumRoadmap = res.roadmap;

              updateSubject(id, (curr) => ({
                ...curr,
                title: newRoadmap.canonicalSubject || curr.title,
                domain: newRoadmap.domain || curr.domain,
                roadmap: carryOver(newRoadmap, curr.roadmap),
              }));

              patchState(state, {
                isGeneratingRoadmap: false,
                roadmapRejectionReason: null,
              });
            } catch (err) {
              if (controller.signal.aborted) return;
              const msg =
                err instanceof Error
                  ? err.message
                  : 'Roadmap generation failed';
              patchState(state, {
                isGeneratingRoadmap: false,
                roadmapError: msg,
              });
            }
          },

          /** Stop waiting for the roadmap; nothing the AI sends later is kept. */
          cancelRoadmapGeneration() {
            cancelRequest(state, 'roadmap');
            patchState(state, { isGeneratingRoadmap: false });
          },

          approveSection(sectionId: string) {
            updateActiveSubject((subj) => {
              if (!subj.roadmap) return subj;
              const updatedBranches = subj.roadmap.branches.map((branch) => ({
                ...branch,
                sections: branch.sections.map((sec) =>
                  sec.id === sectionId ? { ...sec, approved: true } : sec,
                ),
              }));
              return {
                ...subj,
                roadmap: { ...subj.roadmap, branches: updatedBranches },
              };
            });
          },

          approveAllSections() {
            updateActiveSubject((subj) => {
              if (!subj.roadmap) return subj;
              const updatedBranches = subj.roadmap.branches.map((branch) => ({
                ...branch,
                sections: branch.sections.map((sec) => ({
                  ...sec,
                  approved: true,
                })),
              }));
              return {
                ...subj,
                roadmap: { ...subj.roadmap, branches: updatedBranches },
              };
            });
          },

          /**
           * Writes a section's cards, quiz or both, and saves what arrives.
           * Rejects when it fails, so a bulk run can wait and try again; the
           * section keeps what it had and says why.
           */
          async generatePractice(
            sectionId: string,
            want: { cards: boolean; quiz: boolean },
            {
              subjectId = state.activeSubjectId(),
              lane,
              cancel,
              fromMemory = false,
              waits = true,
            }: {
              subjectId?: string;
              lane?: 0 | 1;
              cancel?: AbortSignal;
              /** Write without the official pages when they can't be read. */
              fromMemory?: boolean;
              /** False in a bulk run, which waits for all its jobs at once. */
              waits?: boolean;
            } = {},
          ): Promise<void> {
            const subject = state.subjects().find((s) => s.id === subjectId);
            const branch = subject?.roadmap?.branches.find((b) =>
              b.sections.some((s) => s.id === sectionId),
            );
            const section = branch?.sections.find((s) => s.id === sectionId);
            if (!subject || !branch || !section) return;

            const { activeEndpoint, features = [] } = state.n8nConfig();
            // One call for both, unless the workflow is older than that.
            const rounds =
              want.cards &&
              want.quiz &&
              !features.includes(WORKFLOW_FEATURES.practice)
                ? [
                    { cards: true, quiz: false },
                    { cards: false, quiz: true },
                  ]
                : [want];
            for (const round of rounds) {
              setGenerating(sectionId, round, true);
              setPagesWait(sectionId, round, undefined);
              const write = () =>
                apiService.generateSectionPractice(
                  subject.title,
                  subject.domain || 'languages-runtimes',
                  branch.title,
                  {
                    ...section,
                    officialDocs: pagesFor(
                      section,
                      subject.roadmap?.branches.flatMap((b) => b.sections) ??
                        [],
                    ),
                  },
                  activeEndpoint,
                  { ...round, lane, features, cancel, fromMemory },
                );
              try {
                const res = await (waits
                  ? whenPagesOpen(write, {
                      signal: cancel,
                      waiting: (until) =>
                        setPagesWait(sectionId, round, until ?? undefined),
                    })
                  : write());
                savePractice(subjectId, sectionId, round, res);
              } catch (err) {
                if (!cancel?.aborted) {
                  updateSection(subjectId, sectionId, {
                    ...(round.cards ? { flashcardsStatus: 'error' } : {}),
                    ...(round.quiz ? { quizStatus: 'error' } : {}),
                    lastError: failureMessage(err, 'Writing failed'),
                  });
                  if (waits && isPagesBusy(err)) {
                    setPagesWait(sectionId, round, null);
                  }
                }
                throw err;
              } finally {
                setGenerating(sectionId, round, false);
              }
            }
          },

          async generateFlashcardsForSection(sectionId: string) {
            // The section shows the error.
            await this.generatePractice(sectionId, {
              cards: true,
              quiz: false,
            }).catch(() => undefined);
          },

          async generateQuizForSection(sectionId: string) {
            await this.generatePractice(sectionId, {
              cards: false,
              quiz: true,
            }).catch(() => undefined);
          },

          /** The learner would rather have it now, without the pages. */
          async writePracticeFromMemory({
            sectionId,
            cards,
            quiz,
          }: PagesWaitState) {
            await this.generatePractice(
              sectionId,
              { cards, quiz },
              { fromMemory: true },
            ).catch(() => undefined);
          },

          async synthesizeCurriculum() {
            const subject = state
              .subjects()
              .find((s) => s.id === state.activeSubjectId());
            if (!subject) return;

            if (subject.roadmap && subject.roadmap.branches.length > 0) {
              await this.generateRoadmapForSubject(subject.id);
              return;
            }

            patchState(state, { isSynthesizing: true, synthesisError: null });
            try {
              const endpoint = state.n8nConfig().activeEndpoint;
              const res = await apiService.synthesize(
                {
                  subject: subject.title,
                  sources: subject.sources.map((s) => ({
                    title: s.title,
                    type: s.type,
                    content: s.content,
                  })),
                },
                endpoint,
              );

              updateSubject(subject.id, (curr) => ({
                ...curr,
                overview: res.overview,
                flashcards: res.flashcards,
                quizQuestions: res.quiz,
                lastSynthesizedAt: res.timestamp,
              }));

              patchState(state, {
                isSynthesizing: false,
                synthesisProvider: res.provider,
                activeCardIndex: 0,
                isCardFlipped: false,
                activeQuizIndex: 0,
                quizSubmitted: false,
              });
            } catch (err) {
              patchState(state, {
                isSynthesizing: false,
                synthesisError: failureMessage(err, 'Synthesis failed'),
              });
            }
          },

          addManualFlashcard(input: CreateFlashcardInput) {
            const newCard: StudyFlashcard = {
              id: `fc-${Date.now()}`,
              tier: input.tier,
              front: input.front.trim(),
              back: input.back.trim(),
              category: input.category.trim() || 'General',
              codeSnippet: input.codeSnippet?.trim() || undefined,
              codeLanguage: input.codeLanguage?.trim() || undefined,
              sourceCitation: input.sourceCitation?.trim() || 'Manual Note',
              sectionId: input.sectionId,
              masteryCount: 0,
              isBookmarked: false,
            };

            updateActiveSubject((curr) => ({
              ...curr,
              flashcards: [newCard, ...curr.flashcards],
            }));

            patchState(state, { showAddFlashcardModal: false });
          },

          addManualQuizQuestion(input: CreateQuizQuestionInput) {
            const safeOptions: [string, string, string, string] = [
              input.options[0]?.trim() || 'Option A',
              input.options[1]?.trim() || 'Option B',
              input.options[2]?.trim() || 'Option C',
              input.options[3]?.trim() || 'Option D',
            ];

            const newQ: StudyQuizQuestion = {
              id: `qz-${Date.now()}`,
              tier: input.tier,
              question: input.question.trim(),
              codeSnippet: input.codeSnippet?.trim() || undefined,
              codeLanguage: input.codeLanguage?.trim() || undefined,
              options: safeOptions,
              correctIndex: input.correctIndex,
              explanation: input.explanation.trim(),
              sourceCitation: input.sourceCitation?.trim() || 'Manual Note',
              sectionId: input.sectionId,
              isAnswered: false,
            };

            updateActiveSubject((curr) => ({
              ...curr,
              quizQuestions: [newQ, ...curr.quizQuestions],
            }));

            patchState(state, { showAddQuizModal: false });
          },

          importFromJson(data: StudyLmJsonImport) {
            updateActiveSubject((curr) => {
              const updatedTitle = data.subject?.trim() || curr.title;
              const updatedDomain = data.domain || curr.domain;

              const importedCards: StudyFlashcard[] = (
                data.flashcards || []
              ).map((c, i) => ({
                id: c.id || `fc-import-${Date.now()}-${i}`,
                tier: (c.tier as CompetencyTier) || 'intermediate',
                front: c.front || '',
                back: c.back || '',
                category: c.category || 'Imported',
                sectionId: c.sectionId,
                sectionCode: c.sectionCode,
                codeSnippet: c.codeSnippet,
                codeLanguage: c.codeLanguage,
                sourceCitation: c.sourceCitation || 'JSON Import',
                masteryCount: 0,
              }));

              const importedQuiz: StudyQuizQuestion[] = (data.quiz || []).map(
                (q, i) => {
                  const rawOpts = q.options || [];
                  const safeOptions: [string, string, string, string] = [
                    rawOpts[0] || 'Option A',
                    rawOpts[1] || 'Option B',
                    rawOpts[2] || 'Option C',
                    rawOpts[3] || 'Option D',
                  ];
                  return {
                    id: q.id || `qz-import-${Date.now()}-${i}`,
                    tier: (q.tier as CompetencyTier) || 'intermediate',
                    question: q.question || '',
                    options: safeOptions,
                    correctIndex: q.correctIndex ?? 0,
                    explanation: q.explanation || '',
                    sectionId: q.sectionId,
                    sectionCode: q.sectionCode,
                    codeSnippet: q.codeSnippet,
                    codeLanguage: q.codeLanguage,
                    sourceCitation: q.sourceCitation || 'JSON Import',
                    isAnswered: false,
                  };
                },
              );

              const mergedRoadmap: CurriculumRoadmap | null = data.roadmap
                ? {
                    canonicalSubject:
                      data.roadmap.canonicalSubject || updatedTitle,
                    domain:
                      data.roadmap.domain ||
                      updatedDomain ||
                      'languages-runtimes',
                    officialDocPortal:
                      data.roadmap.officialDocPortal ||
                      'Official Documentation',
                    overviewSummary: data.roadmap.overviewSummary || '',
                    branches: data.roadmap.branches || [],
                  }
                : (curr.roadmap ?? null);

              return {
                ...curr,
                title: updatedTitle,
                domain: updatedDomain,
                roadmap: mergedRoadmap,
                flashcards: [...importedCards, ...curr.flashcards],
                quizQuestions: [...importedQuiz, ...curr.quizQuestions],
              };
            });

            patchState(state, { showJsonImportModal: false });
          },

          setCardFlipped(isCardFlipped: boolean) {
            patchState(state, { isCardFlipped });
          },

          flipCard() {
            patchState(state, { isCardFlipped: !state.isCardFlipped() });
          },

          nextCard(totalFiltered: number) {
            if (totalFiltered <= 0) return;
            const nextIdx = (state.activeCardIndex() + 1) % totalFiltered;
            patchState(state, {
              activeCardIndex: nextIdx,
              isCardFlipped: false,
            });
          },

          prevCard(totalFiltered: number) {
            if (totalFiltered <= 0) return;
            const prevIdx =
              state.activeCardIndex() <= 0
                ? totalFiltered - 1
                : state.activeCardIndex() - 1;
            patchState(state, {
              activeCardIndex: prevIdx,
              isCardFlipped: false,
            });
          },

          /**
           * Starts a sitting: today's cards from the whole subject, or one
           * section's. `extraNew` goes past the daily number of new cards.
           */
          startCardSession({
            sectionId = 'all',
            extraNew = 0,
          }: { sectionId?: string; extraNew?: number } = {}) {
            const cards =
              state
                .subjects()
                .find((s) => s.id === state.activeSubjectId())
                ?.flashcards.filter(
                  (c) => sectionId === 'all' || c.sectionId === sectionId,
                ) ?? [];
            const now = Date.now();
            const plan = planStudySession(
              cards,
              new Date(now),
              // A section just learnt is studied whole.
              (sectionId === 'all' ? NEW_CARDS_PER_DAY : cards.length) +
                extraNew,
            );
            if (plan.cards.length === 0) return;
            patchState(state, {
              now,
              isCardFlipped: false,
              activeTier: 'all',
              cardFilter: { ...state.cardFilter(), sectionId },
              cardSession: {
                queue: plan.cards.map((c) => c.id),
                total: plan.cards.length,
                forgotten: [],
              },
            });
          },

          endCardSession() {
            patchState(state, {
              cardSession: null,
              isCardFlipped: false,
              activeCardIndex: 0,
              now: Date.now(),
            });
          },

          rateCard(
            cardId: string,
            rating: MasteryRating,
            totalFiltered: number,
          ) {
            const card = state
              .subjects()
              .find((subject) => subject.id === state.activeSubjectId())
              ?.flashcards.find((c) => c.id === cardId);
            if (!card) return;
            // Linked to the Learning Engine, the rating counts as a review.
            reviews?.cardRated(card, rating);
            const now = new Date();
            updateActiveSubject((curr) => ({
              ...curr,
              flashcards: curr.flashcards.map((c) =>
                c.id === cardId ? rateStudyCard(c, rating, now) : c,
              ),
            }));

            const session = state.cardSession();
            if (!session) {
              this.nextCard(totalFiltered);
              return;
            }
            const queue = session.queue.filter((id) => id !== cardId);
            // Forgotten: again a few cards later, until it is recalled.
            if (rating === 'again') queue.splice(3, 0, cardId);
            patchState(state, {
              isCardFlipped: false,
              cardSession: {
                ...session,
                queue,
                forgotten:
                  rating === 'again' && !session.forgotten.includes(cardId)
                    ? [...session.forgotten, cardId]
                    : session.forgotten,
              },
            });
          },

          toggleCardBookmark(cardId: string) {
            updateActiveSubject((curr) => ({
              ...curr,
              flashcards: curr.flashcards.map((c) => {
                if (c.id !== cardId) return c;
                return { ...c, isBookmarked: !c.isBookmarked };
              }),
            }));
          },

          setCardSearchQuery(searchQuery: string) {
            patchState(state, {
              cardFilter: { ...state.cardFilter(), searchQuery },
              activeCardIndex: 0,
            });
          },

          setCardFilterTier(tier: CompetencyTier | 'all') {
            patchState(state, {
              cardFilter: { ...state.cardFilter(), tier },
              activeCardIndex: 0,
            });
          },

          toggleOnlyBookmarked() {
            patchState(state, {
              cardFilter: {
                ...state.cardFilter(),
                onlyBookmarked: !state.cardFilter().onlyBookmarked,
              },
              activeCardIndex: 0,
            });
          },

          selectQuizAnswer(questionId: string, answerIndex: number) {
            const question = state
              .subjects()
              .find((subject) => subject.id === state.activeSubjectId())
              ?.quizQuestions.find((q) => q.id === questionId);
            // The first answer counts as a review once linked (design §9).
            if (question && !question.isAnswered) {
              reviews?.quizAnswered(
                question,
                answerIndex === question.correctIndex,
              );
            }
            updateActiveSubject((curr) => ({
              ...curr,
              quizQuestions: curr.quizQuestions.map((q) => {
                if (q.id !== questionId) return q;
                const isCorrect = answerIndex === q.correctIndex;
                return {
                  ...q,
                  isAnswered: true,
                  userSelectedIndex: answerIndex,
                  isCorrect,
                };
              }),
            }));
          },

          nextQuizQuestion(totalFiltered: number) {
            if (totalFiltered <= 0) return;
            const nextIdx = (state.activeQuizIndex() + 1) % totalFiltered;
            patchState(state, { activeQuizIndex: nextIdx });
          },

          prevQuizQuestion(totalFiltered: number) {
            if (totalFiltered <= 0) return;
            const prevIdx =
              state.activeQuizIndex() <= 0
                ? totalFiltered - 1
                : state.activeQuizIndex() - 1;
            patchState(state, { activeQuizIndex: prevIdx });
          },

          /** Clears the answers of the questions on show, not the others'. */
          resetQuiz(ids: readonly string[]) {
            clearAnswers(new Set(ids));
            patchState(state, {
              activeQuizIndex: 0,
              quizSubmitted: false,
              quizFocusIds: null,
            });
          },

          /** Asks again only what was answered wrong. */
          retryQuizMistakes(ids: readonly string[]) {
            if (ids.length === 0) return;
            clearAnswers(new Set(ids));
            patchState(state, {
              activeQuizIndex: 0,
              quizSubmitted: false,
              quizFocusIds: [...ids],
            });
          },

          submitQuizSession() {
            patchState(state, { quizSubmitted: true });
          },

          /** Back from the results to the questions. */
          reviewQuizSession() {
            patchState(state, { quizSubmitted: false });
          },

          addSource(input: AddSourceInput) {
            const wordCount = input.content
              .trim()
              .split(/\s+/)
              .filter(Boolean).length;
            const newSource: StudySource = {
              id: `src-${Date.now()}`,
              title: input.title.trim(),
              type: input.type,
              content: input.content.trim(),
              url: input.url,
              wordCount,
              addedAt: new Date().toISOString(),
            };

            updateActiveSubject((curr) => ({
              ...curr,
              sources: [...curr.sources, newSource],
            }));

            patchState(state, { showAddSourceModal: false });
          },

          updateSource(input: UpdateSourceInput) {
            const wordCount = input.content
              .trim()
              .split(/\s+/)
              .filter(Boolean).length;
            updateActiveSubject((curr) => ({
              ...curr,
              sources: curr.sources.map((s) => {
                if (s.id !== input.id) return s;
                return {
                  ...s,
                  title: input.title.trim(),
                  type: input.type,
                  content: input.content.trim(),
                  url: input.url,
                  wordCount,
                };
              }),
            }));

            patchState(state, { editingSource: null });
          },

          deleteSource(id: string) {
            updateActiveSubject((curr) => ({
              ...curr,
              sources: curr.sources.filter((s) => s.id !== id),
            }));
          },

          removeSource(id: string) {
            updateActiveSubject((curr) => ({
              ...curr,
              sources: curr.sources.filter((s) => s.id !== id),
            }));
          },

          setEditingSource(editingSource: StudySource | null) {
            patchState(state, { editingSource });
          },

          setSelectedSourceForPreview(
            selectedSourceForPreview: StudySource | null,
          ) {
            patchState(state, { selectedSourceForPreview });
          },

          setShowSettingsModal(showSettingsModal: boolean) {
            patchState(state, { showSettingsModal });
          },

          setShowAddSourceModal(showAddSourceModal: boolean) {
            patchState(state, { showAddSourceModal });
          },

          setShowCreateSubjectModal(showCreateSubjectModal: boolean) {
            patchState(state, { showCreateSubjectModal });
          },

          /** Opens New Subject filled in; nothing is created until Create. */
          openSubjectDraft(subjectDraft: SubjectDraft) {
            patchState(state, { subjectDraft, showCreateSubjectModal: true });
          },

          /** The modal took the draft into its form. */
          clearSubjectDraft() {
            patchState(state, { subjectDraft: null });
          },

          setShowAddFlashcardModal(showAddFlashcardModal: boolean) {
            patchState(state, { showAddFlashcardModal });
          },

          setShowAddQuizModal(showAddQuizModal: boolean) {
            patchState(state, { showAddQuizModal });
          },

          setShowJsonImportModal(showJsonImportModal: boolean) {
            patchState(state, { showJsonImportModal });
          },

          updateN8nConfig(config: Partial<N8nConnectionConfig>) {
            patchState(state, (s) => ({
              n8nConfig: { ...s.n8nConfig, ...config },
            }));
            if (config.mode !== undefined) {
              // The tunnel address comes from site config on each load, so
              // only the learner's own choices are kept.
              const { mode, localUrl, customUrl } = state.n8nConfig();
              storageService
                .saveSetting(N8N_SETTING, { mode, localUrl, customUrl })
                .catch(warnStorageFailure);
            }
          },

          exportAnki(subjectTitle: string, cards: StudyFlashcard[]) {
            const csv = exportToAnkiCsv(cards);
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${subjectTitle.toLowerCase().replace(/[^a-z0-9]/g, '_')}_anki.csv`;
            a.click();
            URL.revokeObjectURL(url);
          },

          exportMarkdown(
            subject: StudySubject,
            cards: StudyFlashcard[],
            quiz: StudyQuizQuestion[],
          ) {
            const md = exportToMarkdown(
              subject.title,
              subject.overview,
              cards,
              quiz,
            );
            const blob = new Blob([md], {
              type: 'text/markdown;charset=utf-8;',
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${subject.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_study_guide.md`;
            a.click();
            URL.revokeObjectURL(url);
          },

          requestHint(context: ElaborationContext) {
            return elaborate('hint', context);
          },

          requestDeepDive(context: ElaborationContext) {
            return elaborate('deep_dive', context);
          },

          closeElaborationModal() {
            cancelRequest(state, 'elaboration');
            patchState(state, {
              showElaborationModal: false,
              isLoadingElaboration: false,
            });
          },

          clearElaboration() {
            patchState(state, {
              activeElaboration: null,
              isLoadingElaboration: false,
              showElaborationModal: false,
              elaborationError: null,
            });
          },
        };
      },
    ),
  );
}
