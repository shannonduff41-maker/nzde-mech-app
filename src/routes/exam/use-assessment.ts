import { useEffect, useEffectEvent, useRef, useState } from 'react';

import {
  assessmentStorage,
  emptyResponse,
  markAssessment,
  pendingRubrics,
  responsesFor,
} from './assessment-data';
import { countedSections } from '../../engine/exams/assembly';
import {
  assessmentClock,
  questionTime,
  timerWarning,
} from '../../engine/exams/clock';
import { useUpdateGuard } from '../../pwa/update-guard';
import { assessmentRevision } from '../../storage/assessment';
import { useDraftSave } from '../../ui/practice/use-draft-save';

import type { AssessmentQuestion, PreparedAssessment } from './assessment-data';
import type { AssessmentSource } from './loader';
import type { Response } from '../../engine/marking';
import type { AssessmentDraft } from '../../storage/assessment';

function moveTime(
  draft: AssessmentDraft,
  leaving: AssessmentQuestion,
  now: number,
) {
  const { session } = draft;
  const elapsed = questionTime(session, session.visitedAt, now);
  return {
    ...session,
    visitedAt: now,
    itemTimes: {
      ...session.itemTimes,
      [leaving.key]: (session.itemTimes[leaving.key] ?? 0) + elapsed,
    },
  };
}

function activeQuestion(prepared: PreparedAssessment, index: number) {
  const question = prepared.questions[index] ?? prepared.questions[0];
  if (!question) throw new Error('The assessment has no questions.');
  return question;
}

/** Keep the latest input in memory while serialising every assessment write to storage. */
export function useAssessment(
  source: AssessmentSource,
  initial: AssessmentDraft,
  prepared: PreparedAssessment,
) {
  const [draft, setDraft] = useState(initial);
  const current = useRef(draft);
  const [now, setNow] = useState(Date.now);
  const [announcement, setAnnouncement] = useState('');
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState('');
  const { save, status } = useDraftSave(
    assessmentStorage.save,
    assessmentRevision(initial),
  );
  const { session } = draft;
  const running = draft.phase === 'reading' || draft.phase === 'writing';
  const clock = assessmentClock(session, now);
  const question = activeQuestion(prepared, session.question);
  useUpdateGuard(draft.phase !== 'submitted' || pending);

  function show(next: AssessmentDraft) {
    current.current = next;
    setDraft(next);
  }

  function saveRunning(time: number, next: AssessmentDraft) {
    const actual = assessmentClock(next.session, time);
    const updated = {
      ...next,
      phase: actual.phase,
      remainingMs: actual.remaining,
      updatedAt: new Date(time).toISOString(),
    };
    show(updated);
    void save(updated);
  }

  function jump(index: number) {
    const saved = current.current;
    if (busy.current || index === saved.session.question) return;
    if (!running) {
      show({ ...saved, session: { ...saved.session, question: index } });
      return;
    }
    const time = Date.now();
    if (time >= saved.session.writingEndsAt) return;
    saveRunning(time, {
      ...saved,
      session: { ...moveTime(saved, question, time), question: index },
    });
  }

  function flag() {
    const saved = current.current;
    const time = Date.now();
    if (!running || busy.current || time >= saved.session.writingEndsAt) return;
    const flags = saved.session.flags;
    saveRunning(time, {
      ...saved,
      session: {
        ...saved.session,
        flags: flags.includes(question.key)
          ? flags.filter((key) => key !== question.key)
          : [...flags, question.key],
      },
    });
  }

  function choose() {
    const saved = current.current;
    const time = Date.now();
    if (!running || busy.current || time >= saved.session.writingEndsAt) return;
    const selected = saved.session.selected;
    const id = question.section.id;
    const next = selected.includes(id)
      ? selected.filter((section) => section !== id)
      : [...selected, id];
    if (next.length > source.chooseN) return;
    saveRunning(time, {
      ...saved,
      session: { ...saved.session, selected: next },
    });
  }

  function edit(stepId: string, patch: Partial<Response>, unit?: string) {
    const saved = current.current;
    const time = Date.now();
    const actual = assessmentClock(saved.session, time);
    if (
      !running ||
      busy.current ||
      actual.phase !== 'writing' ||
      !actual.remaining ||
      (!question.section.compulsory &&
        !saved.session.selected.includes(question.section.id))
    )
      return;
    const responses = responsesFor(saved, question);
    const previous =
      responses.find((response) => response.stepId === stepId) ??
      emptyResponse(stepId);
    const units = saved.session.units;
    saveRunning(time, {
      ...saved,
      responses: {
        ...saved.responses,
        [question.key]: [
          ...responses.filter((response) => response.stepId !== stepId),
          { ...previous, ...patch },
        ],
      },
      session: {
        ...saved.session,
        units:
          unit === undefined
            ? units
            : {
                ...units,
                [question.key]: { ...units[question.key], [stepId]: unit },
              },
      },
    });
  }

  function judge(stepId: string, points: string[]) {
    const saved = current.current;
    if (busy.current || saved.phase !== 'review') return;
    const rubric = saved.session.rubric;
    const next = {
      ...saved,
      updatedAt: new Date().toISOString(),
      session: {
        ...saved.session,
        rubric: {
          ...rubric,
          [question.key]: { ...rubric[question.key], [stepId]: points },
        },
      },
    };
    show(next);
    void save(next);
  }

  async function submit() {
    const saved = current.current;
    if (busy.current || saved.phase === 'submitted') return;
    const time = Date.now();
    const actual = assessmentClock(saved.session, time);
    const expired = actual.remaining === 0;
    if (
      running &&
      (actual.phase === 'reading' ||
        (!expired && saved.session.selected.length !== source.chooseN))
    )
      return;
    busy.current = true;
    setPending(true);
    setError('');
    try {
      const updatedAt = new Date(time).toISOString();
      const lockedAt = Math.min(time, saved.session.writingEndsAt);
      const locked: AssessmentDraft = running
        ? {
            ...saved,
            phase: 'review',
            remainingMs: 0,
            updatedAt,
            session: {
              ...moveTime(saved, question, lockedAt),
              lockedAt,
              autoSubmitted: expired,
            },
          }
        : { ...saved, updatedAt };
      const counted = countedSections(
        prepared.plan,
        locked.session.selected,
        source.chooseN,
      );
      const hasRubrics = prepared.questions.some(
        (entry) =>
          counted.includes(entry.section.id) &&
          pendingRubrics(locked, entry).length > 0,
      );
      if (running && hasRubrics) {
        if (await save(locked)) show(locked);
      } else {
        const { loadStudyGates } = await import('../study-gates');
        const gates = await loadStudyGates();
        const { marked, completion } = markAssessment(
          source,
          locked,
          prepared,
          gates,
        );
        if (await save(marked, completion)) show(marked);
      }
    } catch {
      setError(
        'The assessment could not be marked. Your answers are still available. Try again.',
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const updateClock = useEffectEvent(() => {
    const time = Date.now();
    const next = assessmentClock(current.current.session, time);
    const previous = assessmentClock(current.current.session, now);
    if (previous.phase === 'reading' && next.phase === 'writing')
      setAnnouncement('Writing time has started.');
    if (next.phase === 'writing') {
      const before =
        previous.phase === 'writing'
          ? previous.remaining
          : current.current.session.writingEndsAt -
            current.current.session.readingEndsAt;
      const warning = timerWarning(before, next.remaining);
      if (warning !== undefined)
        setAnnouncement(
          `${String(warning)} minutes of writing time remaining.`,
        );
    }
    setNow(time);
  });

  const autoSubmit = useEffectEvent(() => {
    void submit();
  });
  const expired = running && clock.remaining === 0;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(updateClock, 250);
    const refresh = () => {
      updateClock();
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [running]);
  useEffect(() => {
    if (expired) autoSubmit();
  }, [expired]);

  return {
    draft,
    question,
    clock,
    running,
    expired,
    announcement,
    pending,
    status: error || status,
    jump,
    flag,
    choose,
    edit,
    judge,
    submit,
    retry: () => {
      void save(current.current);
    },
  };
}
