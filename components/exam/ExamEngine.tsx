/* eslint-disable @next/next/no-img-element -- Exam source crops have unknown intrinsic dimensions and use authenticated media URLs; preserve direct browser requests and natural sizing. */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Flag, Eye, EyeOff, CheckCircle2, AlertTriangle, RotateCcw } from "lucide-react";
import { QuestionSection } from "@/generated/prisma/enums";
import { resetAttemptForDevelopment, saveAttemptProgress, submitAttempt } from "@/app/exam/[slug]/attempt/actions";
import { QuestionBody } from "./QuestionBody";
import { QuestionMaterialImage } from "./QuestionMaterialImage";
import { QuestionOptionText } from "./QuestionOptionText";
import { PaperAudioPlayer } from "./PaperAudioPlayer";
import { GlowingExamCard } from "./GlowingExamCard";
import { useOptionalExamAudio } from "./ExamAudioProvider";
import { ExamPaintedBackground } from "./ExamPaintedBackground";
import { canEditPaperSection, getPaperPhase, type PaperConfig, type QuestionPresentation } from "@/lib/hsk-paper";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import {
  reconcileExamAnswers,
  createLocalAttemptState,
  getAttemptRecovery,
  getProgressSnapshot,
  parseLocalAttemptState,
} from "@/lib/exam-attempt-storage";
import type { AttemptWriteResult, DatabaseAttemptState, ExamSheet } from "@/lib/exam-attempt";
import {
  getAutosaveDebounceMs,
  getSubmissionFailureAction,
  isAttemptEditingLocked,
  isTerminalAttemptStatus,
  shouldClearLocalAttemptBackup,
} from "@/lib/exam-submit-state";
import { guardExamBack } from "@/lib/exam-navigation-guard";
import { getSubmissionSummary } from "@/lib/exam-submission";
import { getRemainingSecondsFromDeadline } from "@/lib/exam-timer";
import { useExamTimer } from "./useExamTimer";

export type MockQuestion = {
  id: number;
  section: QuestionSection;
  question: string;
  pinyin: string | null;
  audioUrl: string | null;
  options: string[];
  presentation?: QuestionPresentation | null;
};

type ExamEngineProps = {
  paperConfig?: PaperConfig | null;
  serverTimeMs?: number;
  slug: string;
  title: string;
  categoryTitle: string;
  showDeveloperReset: boolean;
  durationSeconds: number;
  allowPinyinToggle: boolean;
  initialAttempt: DatabaseAttemptState;
  questions: MockQuestion[];
};

type ExamConflict = { local: ExamSheet; saved: ExamSheet; revision: number; deadlineChanged: boolean };
const optionLabels = ["A", "B", "C", "D", "E", "F"];
const LEAVE_EXAM_WARNING = "Your exam timer will continue while you’re away.";

function hasUnconfirmedAnswers(sheet: ExamSheet, result: AttemptWriteResult, lastSnapshot: string) {
  if (!result.savedState) return getProgressSnapshot(sheet) !== lastSnapshot;
  return JSON.stringify(sheet.selectedAnswers) !== JSON.stringify(result.savedState.selectedAnswers);
}

// The shared recovery slot may already hold a newer draft from another tab.
function removeMatchingDraft(key: string, sheet: ExamSheet) {
  try {
    const stored = parseLocalAttemptState(window.localStorage.getItem(key));
    if (stored && getProgressSnapshot(stored) === getProgressSnapshot(sheet)) {
      window.localStorage.removeItem(key);
    }
  } catch { /* Storage is optional. */ }
}

function formatClock(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ExamEngine({
  paperConfig,
  serverTimeMs,
  durationSeconds,
  showDeveloperReset,
  allowPinyinToggle,
  categoryTitle,
  initialAttempt,
  questions,
  slug,
  title,
}: ExamEngineProps) {
  const router = useRouter();
  const examAudio = useOptionalExamAudio();
  const pendingHistoryLeaveRef = useRef<(() => void) | null>(null);
  const leaveDialogRef = useRef<HTMLDialogElement>(null);
  const submitDialogRef = useRef<HTMLDialogElement>(null);
  const deadlineMs = Date.parse(initialAttempt.expiresAt);
  const { remainingSeconds, setRemainingSeconds, getNowMs, clockOffsetMs } = useExamTimer({
    deadlineMs,
    serverTimeMs,
    onTick: (remainingMs, nextRemaining) => {
      if (remainingMs > 0 && remainingMs <= 2000 && !isFinalizedRef.current) {
        void flushAutosaveRef.current();
      }
      if (nextRemaining <= 0) {
        hasExpiredRef.current = true;
        if (!isFinalizedRef.current) void submitRef.current("auto");
      }
    },
  });
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(() =>
    Math.min(initialAttempt.currentQuestionIndex, Math.max(questions.length - 1, 0)),
  );
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number | string>>(
    initialAttempt.selectedAnswers,
  );
  const [reviewQuestionIds, setReviewQuestionIds] = useState<Set<number>>(
    () => new Set(initialAttempt.reviewQuestionIds),
  );
  const [showPinyin, setShowPinyin] = useState(allowPinyinToggle);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [pendingLeaveUrl, setPendingLeaveUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStartingReading, setIsStartingReading] = useState(false);
  const [isReadingConfirmOpen, setIsReadingConfirmOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isFinalized, setIsFinalized] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [expiredWithUnsavedChanges, setExpiredWithUnsavedChanges] = useState(false);
  const [readingError, setReadingError] = useState<string | null>(null);
  const [lockedAnswers, setLockedAnswers] = useState<number[]>([]);
  const [recoveryConflict, setRecoveryConflict] = useState<ExamConflict | null>(null);
  const [reapplyIds, setReapplyIds] = useState<number[]>([]);
  const [backupReady, setBackupReady] = useState(false);
  const conflictRef = useRef<ExamConflict | null>(null);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "offline" | "conflict">("saved");


  const attemptStorageKey = `mandario:exam-attempt:${initialAttempt.id}`;
  const startedAtMs = deadlineMs - durationSeconds * 1000;
  const paperPhase = paperConfig ? getPaperPhase(paperConfig, startedAtMs, deadlineMs - remainingSeconds * 1000) : null;
  const questionAvailable = (index: number) => !paperConfig || canEditPaperSection(questions[index]?.section, paperConfig, startedAtMs, deadlineMs - remainingSeconds * 1000);
  const availableIndices = questions.map((_, index) => index);
  const displayIndex = currentQuestionIndex;
  const currentQuestion = questions[displayIndex];
  const sourcePageImages = currentQuestion?.presentation?.imageUrls ?? [];
  const sourcePageImage = sourcePageImages.length > 0;
  const binarySourceQuestion = Boolean(currentQuestion?.presentation && currentQuestion.options.length === 2);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const goToQuestion = (index: number) => {
    if (!questions[index]) return;
    setCurrentQuestionIndex(index);
    // Move back to the prompt after explicit navigation, not on initial load or autosave.
    requestAnimationFrame(() => questionHeading.current?.focus());
  };

  useEffect(() => {
    if (paperConfig && paperPhase?.phase !== "LISTENING") {
      examAudio?.stopAudio();
    }
  }, [examAudio, paperConfig, paperPhase?.phase]);

  const preloadedMediaUrlsRef = useRef<Set<string>>(new Set());
  const inflightPreloadImagesRef = useRef<Set<HTMLImageElement>>(new Set());
  const isExamSessionActive = !isFinalized && !isSubmitting && remainingSeconds > 0;

  useEffect(() => {
    const inflight = inflightPreloadImagesRef.current;
    return () => {
      for (const image of inflight) {
        image.onload = null;
        image.onerror = null;
      }
      inflight.clear();
    };
  }, []);

  useEffect(() => {
    if (!isExamSessionActive) return;
    // Prefetch only the next question's images while the exam session is active.
    const nextQuestion = questions[displayIndex + 1];
    const presentation = nextQuestion?.presentation;
    if (!presentation) return;

    const urls = new Set<string>();
    if (presentation.imageUrl) urls.add(presentation.imageUrl);
    presentation.imageUrls?.forEach((url) => urls.add(url));
    presentation.optionImages?.forEach((url) => urls.add(url));
    presentation.exampleImages?.forEach((url) => urls.add(url));

    for (const url of urls) {
      if (preloadedMediaUrlsRef.current.has(url)) continue;
      preloadedMediaUrlsRef.current.add(url);
      const image = new Image();
      image.decoding = "async";
      inflightPreloadImagesRef.current.add(image);
      image.onload = image.onerror = () => {
        inflightPreloadImagesRef.current.delete(image);
      };
      image.src = url;
    }
  }, [isExamSessionActive, displayIndex, questions]);

  const sheet = useMemo<ExamSheet>(() => ({
    currentQuestionIndex, reviewQuestionIds: [...reviewQuestionIds].sort((a,b)=>a-b), selectedAnswers,
  }), [currentQuestionIndex, reviewQuestionIds, selectedAnswers]);
  const attemptSnapshot = useMemo(() => getProgressSnapshot(sheet), [sheet]);
  const latestSheet = useRef(sheet);
  useEffect(() => { latestSheet.current = sheet; }, [sheet]);
  const lastSavedSnapshot = useRef(getProgressSnapshot(initialAttempt));
  const lastAcceptedRevision = useRef(initialAttempt.progressRevision);
  const [ackRevision, setAckRevision] = useState(initialAttempt.progressRevision);
  const autosaveDone = useRef<Promise<void> | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const autosaveInFlightRef = useRef(false);
  const autosaveQueuedRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const isResettingRef = useRef(false);
  const isFinalizedRef = useRef(false);
  const isLeavingRef = useRef(false);
  const hasExpiredRef = useRef(remainingSeconds <= 0);
  const pendingAutoSubmitRef = useRef(false);
  const retryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const dialog = leaveDialogRef.current;
    if (!dialog) return;
    if (pendingLeaveUrl && !dialog.open) dialog.showModal();
    else if (!pendingLeaveUrl && dialog.open) dialog.close();
  }, [pendingLeaveUrl]);

  useEffect(() => {
    const dialog = submitDialogRef.current;
    if (!dialog) return;
    if (isSubmitModalOpen && !dialog.open) dialog.showModal();
    else if (!isSubmitModalOpen && dialog.open) dialog.close();
  }, [isSubmitModalOpen]);

  const confirmLeave = () => {
    if (!pendingLeaveUrl) return;
    const historyLeave = pendingHistoryLeaveRef.current;
    pendingHistoryLeaveRef.current = null;
    if (historyLeave) {
      isLeavingRef.current = true;
      setPendingLeaveUrl(null);
      historyLeave();
      return;
    }
    const destination = new URL(pendingLeaveUrl, window.location.href);
    setPendingLeaveUrl(null);
    isLeavingRef.current = true;
    if (destination.origin === window.location.origin) {
      router.push(`${destination.pathname}${destination.search}${destination.hash}`);
    } else {
      window.location.assign(destination.href);
    }
  };

  const isEditingLocked = Boolean(recoveryConflict) || isAttemptEditingLocked({
    remainingSeconds,
    isSubmitting,
    isFinalized,
    expiresAtMs: deadlineMs,
    nowMs: getNowMs(),
  });

  const canEditNow = useCallback(() => {
    if (isResettingRef.current || conflictRef.current) return false;
    const nowMs = getNowMs();
    const locked = isAttemptEditingLocked({
      remainingSeconds: getRemainingSecondsFromDeadline(deadlineMs, nowMs),
      isSubmitting: isSubmittingRef.current,
      isFinalized: isFinalizedRef.current,
      expiresAtMs: deadlineMs,
      nowMs,
    });
    if (locked && nowMs >= deadlineMs) {
      hasExpiredRef.current = true;
      setRemainingSeconds(0);
    }
    return !locked;
  }, [deadlineMs, getNowMs, setRemainingSeconds]);

  const handleSelectAnswer = useCallback(
    (questionId: number, optionIdx: number) => {
      if (!canEditNow()) return;
      const question = questions.find(q => q.id === questionId);
      if (paperConfig && (!question || !canEditPaperSection(question.section, paperConfig, startedAtMs, getNowMs()))) return;
      setSelectedAnswers((prev) => ({
        ...prev,
        [questionId]: optionIdx,
      }));
    },
    [canEditNow, getNowMs, paperConfig, questions, startedAtMs],
  );

  const handleTextAnswer = useCallback((questionId: number, value: string) => {
    if (!canEditNow()) return;
    const question = questions.find(q => q.id === questionId);
    if (!question?.presentation?.responseMode || (paperConfig && !canEditPaperSection(question.section, paperConfig, startedAtMs, getNowMs()))) return;
    setSelectedAnswers(previous => {
      const next = { ...previous };
      if (value.trim()) next[questionId] = value;
      else delete next[questionId];
      return next;
    });
  }, [canEditNow, getNowMs, paperConfig, questions, startedAtMs]);

  const handleToggleReviewFlag = useCallback(
    (questionId: number) => {
      if (!canEditNow()) return;
      setReviewQuestionIds((prev) => {
        const next = new Set(prev);
        if (next.has(questionId)) {
          next.delete(questionId);
        } else {
          next.add(questionId);
        }
        return next;
      });
    },
    [canEditNow],
  );

  const applySheet = useCallback((state: ExamSheet) => {
    setCurrentQuestionIndex(Math.min(state.currentQuestionIndex, Math.max(questions.length - 1, 0)));
    setSelectedAnswers(state.selectedAnswers);
    setReviewQuestionIds(new Set(state.reviewQuestionIds));
    latestSheet.current = state;
  }, [questions.length]);

  const openConflict = useCallback((conflict: ExamConflict) => {
    conflictRef.current = conflict;
    setRecoveryConflict(conflict);
    setReapplyIds(Object.keys(conflict.local.selectedAnswers).map(Number).filter(id => conflict.saved.selectedAnswers[id] === undefined));
    setSaveStatus("conflict");
    setIsSubmitModalOpen(false);
    setIsReadingConfirmOpen(false);
    setSubmitError(null);
    setReadingError(null);
  }, []);
  const reconcileConflict = useCallback((result: AttemptWriteResult) => {
    if (!result.savedState) return;
    // A response can be lost after commit. Identical state is already
    // reconciled; never ask the learner to choose between the same answers.
    if (result.expiresAt === initialAttempt.expiresAt && getProgressSnapshot(result.savedState) === getProgressSnapshot(latestSheet.current)) {
      lastAcceptedRevision.current = result.progressRevision;
      lastSavedSnapshot.current = getProgressSnapshot(result.savedState);
      setAckRevision(result.progressRevision);
      setSaveStatus("saved");
      return;
    }
    openConflict({ local: latestSheet.current, saved: result.savedState, revision: result.progressRevision,
      deadlineChanged: result.expiresAt !== initialAttempt.expiresAt });
  }, [initialAttempt.expiresAt, openConflict]);

  const loadedBackup = useRef(false);
  useEffect(() => {
    if (loadedBackup.current) return;
    loadedBackup.current = true;
    try {
      // Prefer this tab's draft. Another tab can update the cross-session backup.
      let raw: string | null = null;
      try { raw = window.sessionStorage.getItem(attemptStorageKey); } catch { /* optional */ }
      if (!raw) { try { raw = window.localStorage.getItem(attemptStorageKey); } catch { /* optional */ } }
      const recovery = getAttemptRecovery(initialAttempt, raw, getNowMs());
      if (recovery.backup) {
        if (recovery.conflict) openConflict({ local: recovery.backup, saved: initialAttempt, revision: initialAttempt.progressRevision, deadlineChanged: false });
        else applySheet(recovery.backup);
      }
    } catch { /* Storage can be unavailable. */ }
    setBackupReady(true);
  }, [attemptStorageKey, initialAttempt, applySheet, getNowMs, openConflict]);

  useEffect(() => {
    if (!backupReady || conflictRef.current || isFinalizedRef.current) return;
    const localState = createLocalAttemptState({
      attemptId: initialAttempt.id, expiresAt: initialAttempt.expiresAt, baseRevision: ackRevision, ...sheet,
    });
    const raw = JSON.stringify(localState);
    if (attemptSnapshot !== lastSavedSnapshot.current) {
      try { window.sessionStorage.setItem(attemptStorageKey, raw); } catch { /* optional */ }
      try { window.localStorage.setItem(attemptStorageKey, raw); } catch { /* optional */ }
    } else {
      try { window.sessionStorage.removeItem(attemptStorageKey); } catch { /* optional */ }
      removeMatchingDraft(attemptStorageKey, sheet);
    }
  }, [backupReady, attemptStorageKey, ackRevision, attemptSnapshot, sheet, initialAttempt.expiresAt, initialAttempt.id]);

  function canReapply(id: number) {
    const question = questions.find(item => item.id === id);
    return Boolean(question && (!paperConfig || canEditPaperSection(question.section, paperConfig, startedAtMs, getNowMs())));
  }

  function chooseConflictAnswers(merge: boolean) {
    const conflict = conflictRef.current;
    if (!conflict || conflict.deadlineChanged || isFinalizedRef.current || hasExpiredRef.current) return;
    removeMatchingDraft(attemptStorageKey, conflict.local);
    lastAcceptedRevision.current = conflict.revision;
    setAckRevision(conflict.revision);
    lastSavedSnapshot.current = getProgressSnapshot(conflict.saved);
    applySheet(merge ? reconcileExamAnswers(conflict.saved, conflict.local, reapplyIds.filter(canReapply)) : conflict.saved);
    conflictRef.current = null;
    setRecoveryConflict(null);
    setSaveStatus("saved");
  }

  const acknowledge = useCallback((result: AttemptWriteResult) => {
    if (!result.savedState) return;
    const saved = result.savedState;
    lastAcceptedRevision.current = result.progressRevision;
    setAckRevision(result.progressRevision);
    lastSavedSnapshot.current = getProgressSnapshot(saved);
    const rejected = result.rejectedQuestionIds ?? [];
    if (rejected.length) {
      setLockedAnswers(previous => [...new Set([...previous, ...rejected])].sort((a,b)=>a-b));
      // Preserve any unrelated answers the learner entered while awaiting this save.
      const canonicalLockedAnswers = (current: ExamSheet["selectedAnswers"]) => {
        const next = { ...current };
        for (const id of rejected) {
          if (saved.selectedAnswers[id] === undefined) delete next[id];
          else next[id] = saved.selectedAnswers[id];
        }
        return next;
      };
      latestSheet.current = {...latestSheet.current, selectedAnswers: canonicalLockedAnswers(latestSheet.current.selectedAnswers)};
      setSelectedAnswers(canonicalLockedAnswers);
    }
    setSaveStatus("saved");
  }, []);

  const flushAutosave = useCallback(async () => {
    if (isFinalizedRef.current || isSubmittingRef.current || isResettingRef.current || conflictRef.current) {
      return;
    }
    if (attemptSnapshot === lastSavedSnapshot.current) {
      return;
    }
    if (autosaveInFlightRef.current) {
      autosaveQueuedRef.current = true;
      return;
    }

    autosaveInFlightRef.current = true;
    autosaveQueuedRef.current = false;
    setSaveStatus("saving");
    let finishAutosave!: () => void;
    autosaveDone.current = new Promise<void>(resolve => { finishAutosave = resolve; });

    try {
      const result = await saveAttemptProgress({
        id: initialAttempt.id,
        expiresAt: initialAttempt.expiresAt,
        currentQuestionIndex,
        baseRevision: lastAcceptedRevision.current,
        reviewQuestionIds: Array.from(reviewQuestionIds),
        selectedAnswers,
      });

      if (isTerminalAttemptStatus(result.status)) {
        isFinalizedRef.current = true;
        setIsFinalized(true);
        const hasUnsavedLocalChanges = hasUnconfirmedAnswers(latestSheet.current, result, lastSavedSnapshot.current);
        if (shouldClearLocalAttemptBackup(result, hasUnsavedLocalChanges)) {
          try {
            removeMatchingDraft(attemptStorageKey, latestSheet.current);
            window.sessionStorage.removeItem(attemptStorageKey);
          } catch {
            // Ignore
          }
          router.push(`/results/${initialAttempt.id}`);
        } else {
          setIsSubmitModalOpen(false);
          setExpiredWithUnsavedChanges(true);
          setSubmitError(
            "The exam ended before your latest changes were submitted. Those changes are on this device, not in your results.",
          );
        }
        return;
      }

      if (result.accepted) acknowledge(result);
      else reconcileConflict(result);
    } catch {
      setSaveStatus("offline");
    } finally {
      autosaveInFlightRef.current = false;
      autosaveDone.current = null;
      finishAutosave();
      if (autosaveQueuedRef.current && !isFinalizedRef.current && !isSubmittingRef.current) {
        autosaveQueuedRef.current = false;
        void flushAutosaveRef.current();
      }
    }
  }, [
    attemptSnapshot,
    attemptStorageKey,
    currentQuestionIndex,
    initialAttempt.id,
    initialAttempt.expiresAt,
    acknowledge,
    reconcileConflict,
    reviewQuestionIds,
    router,
    selectedAnswers,
  ]);

  const flushAutosaveRef = useRef(flushAutosave);
  useEffect(() => {
    flushAutosaveRef.current = flushAutosave;
  }, [flushAutosave]);

  useEffect(() => {
    const retry = () => { void flushAutosaveRef.current(); };
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);

  useEffect(() => {
    if (
      attemptSnapshot === lastSavedSnapshot.current ||
      recoveryConflict ||
      isFinalizedRef.current
    ) {
      return;
    }

    const nowMs = getNowMs();
    const remainingMs = deadlineMs - nowMs;
    const phaseRemainingMs = paperConfig ? getPaperPhase(paperConfig, startedAtMs, nowMs).secondsLeft * 1000 : remainingMs;
    const delayMs = getAutosaveDebounceMs(Math.min(remainingMs, phaseRemainingMs));

    if (delayMs === 0) {
      void flushAutosave();
      return;
    }

    const timer = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      void flushAutosave();
    }, delayMs);
    autosaveTimerRef.current = timer;

    return () => {
      window.clearTimeout(timer);
      if (autosaveTimerRef.current === timer) {
        autosaveTimerRef.current = null;
      }
    };
  }, [ackRevision, attemptSnapshot, deadlineMs, flushAutosave, recoveryConflict, getNowMs, paperConfig, startedAtMs]);

  const scheduleExpiredRetry = useCallback(() => {
    if (isFinalizedRef.current || retryTimerRef.current !== null) return;
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      if (!isFinalizedRef.current && hasExpiredRef.current) {
        void submitRef.current("auto");
      }
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  const handleFinalSubmit = useCallback(
    async (trigger: "manual" | "auto" = "manual") => {
      if (isFinalizedRef.current || isResettingRef.current || (conflictRef.current && trigger !== "auto")) return;
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      if (isSubmittingRef.current) {
        if (trigger === "auto") {
          pendingAutoSubmitRef.current = true;
        }
        return;
      }

      isSubmittingRef.current = true;
      if (trigger === "auto") {
        pendingAutoSubmitRef.current = false;
      }
      setIsSubmitting(true);
      setSubmitError(null);

      try {
        if (autosaveDone.current) await autosaveDone.current;
        if (isFinalizedRef.current || (conflictRef.current && trigger !== "auto")) {
          isSubmittingRef.current = false; setIsSubmitting(false); return;
        }
        const currentSheet = latestSheet.current;
        const result = await submitAttempt({
          ...currentSheet, id: initialAttempt.id, expiresAt: initialAttempt.expiresAt,
          // At expiry a conflicted tab may finalize only the server's existing sheet.
          baseRevision: conflictRef.current ? -1 : lastAcceptedRevision.current,
        });

        const hasUnsavedLocalChanges = hasUnconfirmedAnswers(conflictRef.current?.local ?? currentSheet, result, lastSavedSnapshot.current);
        if (shouldClearLocalAttemptBackup(result, hasUnsavedLocalChanges)) {
          isFinalizedRef.current = true;
          setIsFinalized(true);
          try {
            removeMatchingDraft(attemptStorageKey, currentSheet);
            window.sessionStorage.removeItem(attemptStorageKey);
          } catch {
            // Ignore
          }
        }

        if (isTerminalAttemptStatus(result.status)) {
          isFinalizedRef.current = true;
          setIsFinalized(true);
          if (result.accepted || !hasUnsavedLocalChanges) {
            router.push(`/results/${initialAttempt.id}`);
          } else {
            setIsSubmitModalOpen(false);
            setExpiredWithUnsavedChanges(true);
            setSubmitError(
              "The exam ended before your latest changes were submitted. Those changes are on this device, not in your results.",
            );
            isSubmittingRef.current = false;
            setIsSubmitting(false);
          }
          return;
        }

        if (result.accepted) {
          acknowledge(result);
          setIsSubmitModalOpen(false);
        } else {
          reconcileConflict(result);
          if (!conflictRef.current) setSubmitError("Your answers are saved. Confirm submission to finish the exam.");
        }
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        if (trigger === "auto" || hasExpiredRef.current) scheduleExpiredRetry();
      } catch (error) {
        setSubmitError(
          error instanceof Error && !/unexpected response|failed to fetch|fetch failed|server components render|server action/i.test(error.message)
            ? error.message
            : "We couldn’t confirm your submission. Keep this page open, check your connection, and try again.",
        );
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        if (
          getSubmissionFailureAction({
            hasExpired: hasExpiredRef.current,
            hasPendingAutoSubmit: pendingAutoSubmitRef.current,
          }) === "retry_expired"
        ) {
          scheduleExpiredRetry();
        }
      }
    },
    [
      acknowledge, attemptStorageKey, initialAttempt.id, initialAttempt.expiresAt,
      reconcileConflict, router, scheduleExpiredRetry,
    ],
  );

  async function handleStartReading() {
    if (isSubmittingRef.current || isStartingReading || conflictRef.current) return;
    isSubmittingRef.current = true;
    setIsStartingReading(true);
    setIsSubmitting(true);
    setReadingError(null);
    if (autosaveTimerRef.current !== null) window.clearTimeout(autosaveTimerRef.current);
    try {
      if (autosaveDone.current) await autosaveDone.current;
      if (isFinalizedRef.current || conflictRef.current) {
        isSubmittingRef.current = false; setIsSubmitting(false); setIsStartingReading(false); return;
      }
      const result = await saveAttemptProgress({
        ...latestSheet.current, id: initialAttempt.id, expiresAt: initialAttempt.expiresAt,
        baseRevision: lastAcceptedRevision.current,
      }, true);
      if (isTerminalAttemptStatus(result.status)) {
        window.location.reload();
        return;
      }
      if (!result.accepted) {
        reconcileConflict(result);
        if (!conflictRef.current) {
          setIsReadingConfirmOpen(false);
          setReadingError("Your answers are saved. Retry to start reading.");
        }
        isSubmittingRef.current = false; setIsSubmitting(false); setIsStartingReading(false); return;
      }
      window.location.reload();
    } catch {
      setReadingError("Reading couldn’t start. Try again, or wait for review time to end.");
      isSubmittingRef.current = false;
      setIsStartingReading(false);
      setIsSubmitting(false);
      setIsReadingConfirmOpen(false);
    }
  }

  const submitRef = useRef(handleFinalSubmit);
  useEffect(() => {
    submitRef.current = handleFinalSubmit;
  }, [handleFinalSubmit]);

  const handleDevelopmentReset = async () => {
    if (
      !showDeveloperReset ||
      isResettingRef.current ||
      isSubmittingRef.current ||
      isFinalizedRef.current
    ) return;

    const confirmed = window.confirm(
      "Reset this development attempt? All answers and review flags will be cleared, and the timer and listening audio will restart from the beginning.",
    );
    if (!confirmed) return;

    isResettingRef.current = true;
    setIsResetting(true);
    setResetError(null);
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    try {
      await resetAttemptForDevelopment({
        attemptId: initialAttempt.id,
        expectedExpiresAt: initialAttempt.expiresAt,
      });
      try {
        window.localStorage.removeItem(attemptStorageKey);
      } catch {
        // Ignore local storage errors.
      }
      router.refresh();
    } catch (error) {
      isResettingRef.current = false;
      setIsResetting(false);
      setResetError(error instanceof Error ? error.message : "Could not reset this attempt.");
    }
  };



  useEffect(() => {
    const isActiveExam = () =>
      !isFinalizedRef.current &&
      !isSubmittingRef.current &&
      !isResettingRef.current &&
      !isLeavingRef.current &&
      !hasExpiredRef.current;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isActiveExam()) return;
      event.preventDefault();
      event.returnValue = LEAVE_EXAM_WARNING;
    };

    const handleDocumentClick = (event: MouseEvent) => {
      if (!isActiveExam()) return;
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(target instanceof HTMLAnchorElement)) return;
      if (target.target === "_blank" || target.hasAttribute("download")) return;
      const nextUrl = new URL(target.href, window.location.href);
      if (
        nextUrl.origin === window.location.origin &&
        nextUrl.pathname === window.location.pathname &&
        nextUrl.search === window.location.search
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      pendingHistoryLeaveRef.current = null;
      setPendingLeaveUrl(nextUrl.href);
    };

    const removeBackGuard = guardExamBack(window, isActiveExam, leave => {
      pendingHistoryLeaveRef.current = leave;
      setPendingLeaveUrl("history-back");
    });
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      removeBackGuard();
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, []);

  if (!currentQuestion) {
    return (
      <main className="min-h-screen bg-paper px-5 py-16">
        <div className="mx-auto max-w-2xl rounded-3xl border border-zinc-200 bg-white p-8 text-center">
          <p className="text-lg font-bold text-ink">No questions found for this exam.</p>
        </div>
      </main>
    );
  }

  const summary = getSubmissionSummary(questions.length, selectedAnswers);
  const isFlagged = reviewQuestionIds.has(currentQuestion.id);
  const answerLocked = isEditingLocked || !questionAvailable(displayIndex);

  return (
    <main className="exam-attempt-page relative isolate min-h-screen bg-paper px-4 py-8 sm:px-8" data-exam-slug={slug}>
      <ExamPaintedBackground />
      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Top bar */}
        <GlowingExamCard variant="paper">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl px-6 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-vermilion-600">
              {categoryTitle}
            </p>
            <h1 className="text-lg font-black text-ink sm:text-xl">{title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {allowPinyinToggle ? (
              <button
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs font-bold text-zinc-700 transition hover:bg-zinc-50"
                onClick={() => setShowPinyin((prev) => !prev)}
                type="button"
              >
                {showPinyin ? <EyeOff size={14} /> : <Eye size={14} />}
                {showPinyin ? "Hide Pinyin" : "Show Pinyin"}
              </button>
            ) : null}

            {showDeveloperReset ? (
              <button
                className="inline-flex items-center gap-1.5 rounded-full border border-vermilion-200 px-3.5 py-1.5 text-xs font-bold text-vermilion-700 transition hover:bg-vermilion-50 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isResetting || isSubmitting || isFinalized || isSubmitModalOpen}
                onClick={() => void handleDevelopmentReset()}
                type="button"
              >
                <RotateCcw size={13} />
                {isResetting ? "Resetting..." : "Reset (dev)"}
              </button>
            ) : null}

            {(saveStatus === "offline" || saveStatus === "conflict") && (
              <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900" role="status">
                {saveStatus === "offline"
                  ? "Your latest answers couldn’t be saved. Keep this page open and check your connection."
                  : "This exam changed elsewhere. Review your answers before submitting."}
                {saveStatus === "offline" && <button type="button" className="ml-2 font-bold underline" disabled={isEditingLocked} onClick={() => void flushAutosaveRef.current()}>Retry saving answers</button>}
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-black ${
                remainingSeconds < 120
                  ? "bg-vermilion-100 text-vermilion-700"
                  : "bg-ink text-white"
              }`}
            >
              <Clock size={15} />
              {formatClock(remainingSeconds)}
            </span>

            <button
              className="rounded-full bg-jade-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-jade-700 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isEditingLocked}
              onClick={() => setIsSubmitModalOpen(true)}
              type="button"
            >
              {isSubmitting ? "Submitting..." : "Submit Exam"}
            </button>
          </div>
        </header>
        </GlowingExamCard>

        {resetError ? <p className="mt-3 rounded-xl border border-vermilion-200 bg-vermilion-50 px-4 py-3 text-sm text-vermilion-800" role="alert">{resetError}</p> : null}

        {paperConfig && paperPhase ? <GlowingExamCard variant="paper" className="mt-4"><section className="space-y-3 rounded-3xl p-5">
          <h2 className="font-bold">{paperPhase.phase === "TRANSFER" ? "Listening finished · Review time" : paperPhase.phase === "WRITING" ? "Writing section" : paperPhase.phase === "READING" ? "Reading section" : paperPhase.phase === "FINISHED" ? "Time ended" : "Listening section"} · {formatClock(paperPhase.secondsLeft)}</h2>
          <p className="text-sm text-zinc-600">Check listening answers during review time. Reading starts automatically when review time ends; listening answers then lock.</p>
          {paperPhase.phase === "TRANSFER" ? <button type="button" className="rounded-full bg-jade-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={isEditingLocked || isStartingReading || Boolean(recoveryConflict)} onClick={() => setIsReadingConfirmOpen(true)}>Start reading now →</button> : null}
          {paperPhase.phase === "LISTENING" ? <PaperAudioPlayer src={paperConfig.audioUrl} startedAtMs={startedAtMs} listeningSeconds={paperConfig.listeningSeconds} clockOffsetMs={clockOffsetMs} /> : null}
        </section></GlowingExamCard> : null}

        {readingError && paperPhase?.phase === "TRANSFER" && <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-amber-50 p-4 text-amber-900" role="alert">
          <span>{readingError}</span><button type="button" className="font-bold underline" disabled={isEditingLocked || isStartingReading} onClick={() => void handleStartReading()}>Retry starting reading</button>
        </div>}
        {lockedAnswers.length > 0 && <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-amber-900" role="alert">
          Changes to {lockedAnswers.length === 1 ? "question" : "questions"} {lockedAnswers.join(", ")} arrived after the section closed. The answers shown are the ones that count.
          <button type="button" className="ml-3 font-bold underline" onClick={() => setLockedAnswers([])}>Dismiss</button>
        </div>}

        {submitError && !isSubmitModalOpen ? (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-vermilion-300 bg-vermilion-50 p-4 text-sm text-vermilion-800"
            role="alert"
          >
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={18} />
              <span>{submitError}</span>
            </div>
            {expiredWithUnsavedChanges ? (
              <button
                className="rounded-full bg-vermilion-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-vermilion-700"
                onClick={() => router.push(`/results/${initialAttempt.id}`)}
                type="button"
              >
                View Submitted Results
              </button>
            ) : (
              <button
                className="rounded-full bg-vermilion-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-vermilion-700 disabled:opacity-50"
                disabled={isSubmitting}
                onClick={() => void handleFinalSubmit("manual")}
                type="button"
              >
                {isSubmitting ? "Retrying..." : "Retry Submit"}
              </button>
            )}
          </div>
        ) : null}

        {recoveryConflict ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={18} />
              {recoveryConflict.deadlineChanged ? "The exam timer changed in another session. Reload to continue with the current timer." : "This exam changed elsewhere. Compare the answers and choose which changes to keep."}
            </div>
            {!recoveryConflict.deadlineChanged && <fieldset className="w-full space-y-1">
              <legend className="sr-only">Device answers to apply</legend>
              {Object.entries(recoveryConflict.local.selectedAnswers).filter(([key, value]) => value !== recoveryConflict.saved.selectedAnswers[Number(key)]).map(([key, local]) => {
                const id = Number(key);
                const saved = recoveryConflict.saved.selectedAnswers[id];
                const format = (value: typeof saved | undefined) => typeof value === "number" ? optionLabels[value] : value ?? "unanswered";
                const editable = canReapply(id);
                return <label key={key} className="flex items-start gap-2">
                  <input type="checkbox" checked={editable && reapplyIds.includes(id)} disabled={!editable} onChange={event => {
                    const checked = event.target.checked;
                    setReapplyIds(ids => checked ? [...ids, id] : ids.filter(old => old !== id));
                  }} />
                  <span>Question {id}: saved {format(saved)}; this device {format(local)}{editable ? "." : ". Section closed."}</span>
                </label>;
              })}
            </fieldset>}
            <div className="flex gap-2">
              {recoveryConflict.deadlineChanged ? <button type="button" className="font-bold underline" onClick={() => window.location.reload()}>Reload exam</button> : <>
                <button type="button" className="rounded-full bg-amber-900 px-4 py-1.5 text-xs font-bold text-white" onClick={() => chooseConflictAnswers(true)}>Apply selected answers</button>
                <button type="button" className="rounded-full border border-amber-400 bg-white px-4 py-1.5 text-xs font-bold" onClick={() => chooseConflictAnswers(false)}>Keep saved answers</button>
              </>}
            </div>
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]">
          {/* Question card */}
          <GlowingExamCard variant="paper">
          <section className="rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 ref={questionHeading} tabIndex={-1} className="scroll-mt-24 rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">
                  Question {displayIndex + 1} of {questions.length}
                </h2>
                <span className="rounded-full bg-vermilion-50 px-3 py-1 text-xs font-bold text-vermilion-700">
                  {currentQuestion.section}
                </span>
              </div>

              <button
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isFlagged
                    ? "bg-amber-100 text-amber-800"
                    : "border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                }`}
                aria-pressed={isFlagged}
                disabled={isEditingLocked}
                onClick={() => handleToggleReviewFlag(currentQuestion.id)}
                type="button"
              >
                <Flag size={13} aria-hidden="true" fill={isFlagged ? "currentColor" : "none"} />
                Flag for review
              </button>
            </div>

            {!paperConfig && currentQuestion.section === QuestionSection.LISTENING ? (
              <AudioPromptPlayer
                audioUrl={currentQuestion.audioUrl}
                key={currentQuestion.id}
                speechText={currentQuestion.question}
              />
            ) : null}

            {currentQuestion.presentation && (currentQuestion.presentation.part || currentQuestion.presentation.exampleImages?.length || sourcePageImages.length > 0 || currentQuestion.presentation.imageUrl) ? <div className="mt-5 space-y-3">
              {currentQuestion.presentation.part ? <p className="text-sm font-bold text-zinc-600">{currentQuestion.presentation.part}</p> : null}
              {currentQuestion.presentation.exampleImages?.length ? <details className="rounded-xl border border-zinc-200 bg-zinc-50 p-4" key={`example-${currentQuestion.id}`}>
                <summary className="cursor-pointer text-sm font-bold text-ink">View example</summary>
                <p className="mt-2 text-xs text-zinc-600">Original worked example. This is not a question to answer.</p>
                {currentQuestion.presentation.exampleImages.map(url => <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 block" key={url}>
                  <img src={url} alt="Original worked example, including the sample answer" loading="lazy" className="max-h-[420px] w-auto max-w-full rounded-lg object-contain" />
                </a>)}
              </details> : null}
              {sourcePageImages.map((url, index) => <a href={url} target="_blank" rel="noopener noreferrer" className="block" key={url}>
                <QuestionMaterialImage src={url} alt={`Original ${paperConfig?.code ?? "HSK"} question material ${index + 1} of ${sourcePageImages.length} for question ${currentQuestion.id}`} />
                <span className="mt-2 inline-block text-xs font-semibold text-vermilion-700 underline">{url.includes("-page-") ? `Enlarge page ${url.match(/-page-(\d+)\.webp$/)?.[1]}` : "Enlarge question material"} to zoom</span>
              </a>)}
              {currentQuestion.presentation.imageUrl && <img src={currentQuestion.presentation.imageUrl} alt={`Original paper question ${currentQuestion.id}, including printed pinyin`} className="max-h-[420px] w-auto max-w-full rounded-xl border border-zinc-100 object-contain" />}
            </div> : null}
            <div className="mt-6">
              <p className={currentQuestion.presentation?.body ? "text-sm font-medium leading-relaxed text-zinc-600" : "text-xl font-bold leading-relaxed text-ink sm:text-2xl"}>
                {currentQuestion.presentation?.body ? currentQuestion.question.replace(/^Question \d+: /, "").replace(/^./, letter => letter.toUpperCase()) : currentQuestion.question}
              </p>
              {currentQuestion.presentation?.body && <QuestionBody showPinyin={showPinyin} presentation={currentQuestion.presentation} />}
              {showPinyin && currentQuestion.pinyin && (currentQuestion.section !== QuestionSection.LISTENING || /[\u4e00-\u9fff]/.test(currentQuestion.question)) ? (
                <p className="mt-2 text-base font-medium text-vermilion-600">
                  {currentQuestion.pinyin}
                </p>
              ) : null}
            </div>

            {currentQuestion.presentation?.responseMode ? <div className="mt-6">
              <label className="mb-2 block text-sm font-bold text-ink" htmlFor={`answer-${currentQuestion.id}`}>
                {currentQuestion.presentation.responseMode === "TEXT_EXACT" ? "Enter the order of A, B, C" : "Write your answer in Chinese"}
              </label>
              <textarea id={`answer-${currentQuestion.id}`} className="min-h-24 w-full rounded-2xl border border-zinc-300 bg-white p-4 text-base text-ink focus:border-vermilion-500 focus:outline-none focus:ring-2 focus:ring-vermilion-200 disabled:opacity-60" maxLength={500} disabled={answerLocked} value={typeof selectedAnswers[currentQuestion.id] === "string" ? selectedAnswers[currentQuestion.id] as string : ""} onChange={event => handleTextAnswer(currentQuestion.id, event.target.value)} />
              {currentQuestion.presentation.responseMode === "TEXT_REVIEW" ? <p className="mt-2 text-xs text-zinc-600">Review your written response with the answer guide after submission.</p> : null}
            </div> : <fieldset className={`mt-6 grid min-w-0 grid-cols-1 gap-3 ${currentQuestion.presentation?.optionImages ? "sm:grid-cols-2" : ""}`}>
              <legend className="sr-only">Question {displayIndex + 1}: choose one answer</legend>
              {currentQuestion.options.map((option, optionIdx) => {
                const isSelected = selectedAnswers[currentQuestion.id] === optionIdx;
                return (
                  <label
                    className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink ${
                      answerLocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                    } ${
                      isSelected
                        ? "border-vermilion-500 bg-vermilion-50/70 ring-2 ring-vermilion-200"
                        : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50"
                    }`}
                    key={`${currentQuestion.id}-${optionIdx}`}
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={`answer-${currentQuestion.id}`}
                      value={optionIdx}
                      checked={isSelected}
                      disabled={answerLocked}
                      onChange={() => handleSelectAnswer(currentQuestion.id, optionIdx)}
                    />
                    <span
                      className={`relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                        isSelected
                          ? "bg-vermilion-500 text-white"
                          : "bg-zinc-100 text-zinc-700"
                      }`}
                    >
                      {optionLabels[optionIdx]}
                      {isSelected && <CheckCircle2 aria-hidden="true" className="absolute -right-1.5 -top-1.5 rounded-full bg-white text-vermilion-600" size={15} />}
                    </span>
                    <span className="min-w-0 whitespace-pre-line pt-0.5 text-base font-medium text-ink">{currentQuestion.presentation?.optionImages?.[optionIdx] ? <img src={currentQuestion.presentation.optionImages[optionIdx]} alt={option} className="h-36 max-w-full object-contain" /> : sourcePageImage && !binarySourceQuestion ? <span className="sr-only">{option}</span> : <QuestionOptionText showPinyin={showPinyin} text={option} pinyin={currentQuestion.presentation?.optionPinyin?.[optionIdx]} segments={currentQuestion.presentation?.optionRuby?.[optionIdx]} />}</span>
                  </label>
                );
              })}
            </fieldset>}

            <div className="mt-8 flex items-center justify-between border-t border-zinc-100 pt-6">
              <button
                className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-bold text-ink transition hover:bg-zinc-50 disabled:opacity-40"
                disabled={displayIndex === availableIndices[0]}
                onClick={() => goToQuestion(availableIndices[availableIndices.indexOf(displayIndex) - 1])}
                type="button"
              >
                Previous
              </button>

              {displayIndex < availableIndices[availableIndices.length - 1] ? (
                <button
                  className="rounded-full bg-ink px-6 py-2.5 text-sm font-bold text-white transition hover:bg-vermilion-600"
                  onClick={() =>
                    goToQuestion(availableIndices[availableIndices.indexOf(displayIndex) + 1] ?? displayIndex)
                  }
                  type="button"
                >
                  Next Question
                </button>
              ) : (
                <button
                  className="rounded-full bg-jade-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-jade-700 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isEditingLocked}
                  onClick={() => setIsSubmitModalOpen(true)}
                  type="button"
                >
                  {isSubmitting ? "Submitting..." : "Review & Submit"}
                </button>
              )}
            </div>
          </section>
          </GlowingExamCard>

          {/* Navigator */}
          <GlowingExamCard variant="paper" className="self-start">
          <aside className="rounded-3xl p-5">
            <h2 className="text-sm font-black uppercase tracking-wider text-zinc-700">
              Question Navigator
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              {summary.answeredCount} / {summary.totalQuestions} answered
            </p>
            <div className="mt-4 grid grid-cols-5 gap-2">
              {questions.map((question, idx) => {
                const answered = selectedAnswers[question.id] !== undefined;
                const flagged = reviewQuestionIds.has(question.id);
                const isCurrent = idx === displayIndex;

                return (
                  <button
                    className={`relative h-10 rounded-xl text-xs font-bold transition ${
                      isCurrent
                        ? "bg-ink text-white ring-2 ring-vermilion-400"
                        : answered
                          ? "bg-jade-100 text-jade-700"
                          : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                    }`}
                    key={question.id}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-label={`Question ${idx + 1}, ${answered ? "answered" : "unanswered"}${flagged ? ", flagged" : ""}`}
                    disabled={isSubmitting}
                    onClick={() => goToQuestion(idx)}
                    type="button"
                  >
                    {idx + 1}
                    {flagged ? (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </aside>
          </GlowingExamCard>
        </div>

        {isReadingConfirmOpen ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div role="dialog" aria-modal="true" aria-labelledby="reading-confirm-title" className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl">
          <h2 id="reading-confirm-title" className="text-2xl font-black">Start reading?</h2>
          <p className="mt-3 text-sm text-zinc-600">Your listening answers will be saved and locked. You will have the full reading time; unused review time will be skipped.</p>
          <div className="mt-6 flex justify-end gap-3"><button type="button" disabled={isStartingReading} onClick={() => setIsReadingConfirmOpen(false)}>Keep reviewing</button><button type="button" disabled={isStartingReading} className="rounded-full bg-jade-600 px-5 py-2 text-white" onClick={() => void handleStartReading()}>{isStartingReading ? "Starting…" : "Start reading"}</button></div>
        </div></div> : null}
        {/* Submit Modal */}
        <dialog
          ref={submitDialogRef}
          aria-labelledby="submit-exam-title"
          aria-describedby="submit-exam-description"
          onCancel={(event) => {
            event.preventDefault();
            if (!isSubmitting) setIsSubmitModalOpen(false);
          }}
          className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-3xl border-0 bg-white p-7 shadow-xl backdrop:bg-black/50"
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-jade-100 text-jade-700">
            <CheckCircle2 size={24} />
          </span>
          <h2 id="submit-exam-title" className="mt-4 text-2xl font-black text-ink">
            Submit {title}?
          </h2>
          <p id="submit-exam-description" className="mt-2 text-sm leading-6 text-zinc-600">
            You have answered {summary.answeredCount} of {summary.totalQuestions} questions.
            {summary.hasUnanswered
              ? ` ${summary.unansweredCount} question(s) remain unanswered.`
              : " All questions are answered."}
          </p>

          {submitError ? (
            <p className="mt-3 rounded-xl bg-vermilion-50 p-3 text-xs font-semibold text-vermilion-700" role="alert">
              {submitError}
            </p>
          ) : null}

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-bold text-ink"
              disabled={isSubmitting}
              onClick={() => setIsSubmitModalOpen(false)}
              type="button"
            >
              Keep Working
            </button>
            <button
              className="rounded-full bg-vermilion-500 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-vermilion-600 disabled:opacity-50"
              disabled={isSubmitting}
              onClick={() => void handleFinalSubmit("manual")}
              type="button"
            >
              {isSubmitting ? "Submitting..." : "Confirm Submit"}
            </button>
          </div>
        </dialog>

        <dialog
          ref={leaveDialogRef}
          aria-labelledby="leave-exam-title"
          aria-describedby="leave-exam-description"
          onCancel={event => { event.preventDefault(); setPendingLeaveUrl(null); pendingHistoryLeaveRef.current = null; }}
          className="m-auto max-h-[90svh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto border-0 bg-transparent p-0 text-white shadow-none backdrop:bg-black/60"
        >
          <GlowingExamCard className="mt-0 w-full">
            <p className="text-xs font-bold uppercase tracking-widest text-[#ffb1ce]">Before you leave</p>
            <h2 id="leave-exam-title" className="mt-3 text-2xl font-black text-white">Leave this exam?</h2>
            <p id="leave-exam-description" className="mt-3 text-sm leading-6 text-white/75">
              Your exam timer will keep running while you’re away.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                autoFocus
                className="rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/10"
                onClick={() => { setPendingLeaveUrl(null); pendingHistoryLeaveRef.current = null; }}
                type="button"
              >
                Stay in exam
              </button>
              <button
                className="rounded-full bg-[#e44747] px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
                onClick={confirmLeave}
                type="button"
              >
                Leave exam
              </button>
            </div>
          </GlowingExamCard>
        </dialog>
      </div>
    </main>
  );
}
