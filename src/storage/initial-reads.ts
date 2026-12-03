import { databaseVersion, studyDatabaseName } from './database-info';
import { isStudioDraft } from './studio-keys';

import type { BackupTables } from './schema';

type ColdRead<T> =
  { status: 'ready'; value?: T | undefined } | { status: 'upgrade' };

/** Read the current schema without creating or migrating a database. */
function readExisting<T>(
  stores: string[],
  read: (transaction: IDBTransaction) => Promise<T>,
): Promise<ColdRead<T>> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(studyDatabaseName);
    let missing = false;
    open.onupgradeneeded = () => {
      missing = true;
      open.transaction?.abort();
    };
    open.onerror = () => {
      if (missing) resolve({ status: 'ready' });
      else reject(open.error ?? new Error('Could not open study storage.'));
    };
    open.onsuccess = () => {
      const db = open.result;
      // Dexie stores its schema versions as native IndexedDB versions multiplied by ten.
      if (db.version !== databaseVersion * 10) {
        db.close();
        resolve({ status: 'upgrade' });
        return;
      }
      void Promise.resolve()
        .then(() => read(db.transaction(stores)))
        .then((value) => {
          resolve({ status: 'ready', value });
        }, reject)
        .finally(() => {
          db.close();
        });
    };
  });
}

function result<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('Could not read study storage.'));
    };
  });
}

function recent(rows: readonly unknown[], scope?: string, artefact?: string) {
  const candidates = rows.flatMap((row) => {
    if (
      !row ||
      typeof row !== 'object' ||
      (scope !== undefined &&
        (!('caseId' in row) ||
          row.caseId !== scope ||
          !('artefactId' in row) ||
          row.artefactId !== artefact)) ||
      !('id' in row) ||
      typeof row.id !== 'number' ||
      !('updatedAt' in row) ||
      typeof row.updatedAt !== 'string' ||
      !('text' in row) ||
      typeof row.text !== 'string'
    )
      return [];
    return [
      {
        id: row.id,
        updatedAt: row.updatedAt,
        text: row.text,
        bookmarked: 'bookmarked' in row && row.bookmarked === true,
      },
    ];
  });
  return candidates.sort(
    (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id,
  )[0];
}

/** Inspect practice drafts and evidence in one read-only transaction. */
export async function readPracticeStart(
  scope: string,
  version: string,
  weak: boolean,
) {
  const lookup = await readExisting(
    weak
      ? ['drafts', 'profile', 'mistakes', 'evidence']
      : ['drafts', 'profile', 'mistakes'],
    async (tx) => {
      const [drafts, profile, count, mistakes] = await Promise.all([
        result<unknown[]>(tx.objectStore('drafts').getAll()),
        result<unknown>(tx.objectStore('profile').get('me')),
        weak ? result(tx.objectStore('evidence').count()) : 0,
        result(tx.objectStore('mistakes').count()),
      ]);
      return {
        text: recent(drafts, scope, `practice:${version}`)?.text,
        hasEvidence: count > 0,
        hasMistakes: mistakes > 0,
        showRailContext: !(
          profile &&
          typeof profile === 'object' &&
          'settings' in profile &&
          profile.settings &&
          typeof profile.settings === 'object' &&
          'showRailContext' in profile.settings &&
          profile.settings.showRailContext === false
        ),
      };
    },
  );
  if (lookup.status === 'upgrade') {
    const { readPracticeDraft } = await import('./practice');
    const [saved, hasEvidence, profile, hasMistakes] = await Promise.all([
      readPracticeDraft(scope, version),
      weak &&
        import('./mastery-snapshot').then(({ hasMasteryEvidence }) =>
          hasMasteryEvidence(),
        ),
      import('./repositories').then(({ studyRepositories }) =>
        studyRepositories.profile.get('me'),
      ),
      import('./db').then(
        async ({ studyDatabase }) => (await studyDatabase.mistakes.count()) > 0,
      ),
    ]);
    return {
      saved,
      hasEvidence,
      hasMistakes,
      showRailContext: profile?.settings.showRailContext !== false,
    };
  }
  const text = lookup.value?.text;
  const draft =
    text === undefined
      ? undefined
      : (await import('./practice-schema')).practiceDraft.parse(
          JSON.parse(text),
        );
  return {
    saved: { text, draft },
    hasEvidence: lookup.value?.hasEvidence ?? false,
    hasMistakes: lookup.value?.hasMistakes ?? false,
    showRailContext: lookup.value?.showRailContext ?? true,
  };
}

/** Read the fields needed to display the lesson without loading write validation. */
export async function readLessonStart(lessonId: string, reportId: string) {
  const lookup = await readExisting(
    ['lessonProgress', 'drafts', 'notes'],
    async (tx) => {
      const [progress, drafts, notes] = await Promise.all([
        result<unknown>(tx.objectStore('lessonProgress').get(lessonId)),
        result<unknown[]>(tx.objectStore('drafts').getAll()),
        result<unknown[]>(
          tx.objectStore('notes').index('lessonId').getAll(lessonId),
        ),
      ]);
      const row =
        progress && typeof progress === 'object' ? progress : undefined;
      return {
        opened: !!row,
        completed:
          !!row && 'completed' in row && typeof row.completed === 'string',
        scrollPosition:
          row &&
          'scrollPosition' in row &&
          typeof row.scrollPosition === 'number'
            ? row.scrollPosition
            : 0,
        note: recent(notes),
        report: recent(drafts, lessonId, reportId),
      };
    },
  );
  if (lookup.status === 'upgrade') {
    const { lessonStorage } = await import('./lesson');
    const [progress, note, report] = await Promise.all([
      lessonStorage.updateProgress(lessonId),
      lessonStorage.getNote(lessonId),
      lessonStorage.getDraft(lessonId, reportId),
    ]);
    return {
      opened: true,
      completed: !!progress.completed,
      scrollPosition: progress.scrollPosition,
      note,
      report,
    };
  }
  return lookup.value ?? { opened: false, completed: false, scrollPosition: 0 };
}

/** Avoid loading the assessment reader when storage contains no sittings for this paper. */
export async function hasStoredAssessment(paper: string) {
  const lookup = await readExisting(['exams'], (tx) =>
    result(tx.objectStore('exams').index('paper').count(paper)),
  );
  return lookup.status === 'upgrade' || (lookup.value ?? 0) > 0;
}

/** Decide whether the dashboard needs to open the full study repositories. */
export async function hasDashboardRecords() {
  const stores = [
    'profile',
    'lessonProgress',
    'evidence',
    'checkpoints',
    'exams',
    'attempts',
    'reviewLog',
    'drafts',
  ];
  const lookup = await readExisting(stores, async (transaction) => {
    const counts = await Promise.all(
      stores.map((name) => result(transaction.objectStore(name).count())),
    );
    return counts.some((count) => count > 0);
  });
  return lookup.status === 'upgrade' || lookup.value === true;
}

type MasteryStart = {
  profile:
    | Pick<
        BackupTables['profile'][number],
        'settings' | 'officialResults' | 'paperCompletion'
      >
    | undefined;
  evidence: BackupTables['evidence'];
  checkpoints: BackupTables['checkpoints'];
  exams: BackupTables['exams'];
  studioDrafts?: BackupTables['drafts'];
  progress: Pick<
    BackupTables['lessonProgress'][number],
    'lessonId' | 'opened' | 'completed'
  >[];
};

function hasNoEntries(value: unknown) {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0
  );
}

/** Read the records used by study gates. Older stores still open through Dexie. */
export async function readMasteryStart(): Promise<MasteryStart> {
  const lookup = await readExisting(
    ['profile', 'evidence', 'checkpoints', 'lessonProgress', 'exams', 'drafts'],
    async (transaction) => {
      const [profile, evidence, checkpoints, progress, exams] =
        await Promise.all([
          result<unknown>(transaction.objectStore('profile').get('me')),
          result<unknown[]>(transaction.objectStore('evidence').getAll()),
          result<unknown[]>(transaction.objectStore('checkpoints').getAll()),
          result<unknown[]>(transaction.objectStore('lessonProgress').getAll()),
          result<unknown[]>(transaction.objectStore('exams').getAll()),
        ]);
      const studioDrafts = evidence.length
        ? (
            await result<unknown[]>(transaction.objectStore('drafts').getAll())
          ).filter(isStudioDraft)
        : [];
      return { profile, evidence, checkpoints, progress, exams, studioDrafts };
    },
  );
  if (lookup.status === 'upgrade') {
    const { readMasterySnapshot } = await import('./mastery-snapshot');
    return readMasterySnapshot();
  }
  const empty = {
    profile: undefined,
    evidence: [],
    checkpoints: [],
    progress: [],
    exams: [],
  };
  if (!lookup.value) return empty;
  const { profile, evidence, checkpoints, progress, exams, studioDrafts } =
    lookup.value;

  // Visiting lessons and changing a preference does not require the assessment schema.
  // Keep every visit's completion and preserve the full validation path for scored records.
  if (
    !evidence.length &&
    !checkpoints.length &&
    !exams.length &&
    (profile === undefined ||
      (profile !== null &&
        typeof profile === 'object' &&
        'officialResults' in profile &&
        hasNoEntries(profile.officialResults) &&
        (!('paperCompletion' in profile) ||
          profile.paperCompletion === undefined ||
          hasNoEntries(profile.paperCompletion))))
  ) {
    const visits = progress.flatMap((row) => {
      if (
        !row ||
        typeof row !== 'object' ||
        !('lessonId' in row) ||
        typeof row.lessonId !== 'string' ||
        !('opened' in row) ||
        typeof row.opened !== 'string'
      )
        return [];
      return [
        {
          lessonId: row.lessonId,
          opened: row.opened,
          completed:
            'completed' in row && typeof row.completed === 'string'
              ? row.completed
              : undefined,
        },
      ];
    });
    if (visits.length === progress.length) {
      const ahead =
        !!profile &&
        'settings' in profile &&
        !!profile.settings &&
        typeof profile.settings === 'object' &&
        'studyAhead' in profile.settings &&
        profile.settings.studyAhead === true;
      return {
        ...empty,
        profile: profile && {
          officialResults: {},
          settings: { studyAhead: ahead },
        },
        progress: visits,
      };
    }
  }
  const {
    profileRow,
    evidenceRow,
    checkpointRow,
    lessonProgressRow,
    examRow,
    draftRow,
  } = await import('./schema');
  return {
    profile: profileRow.optional().parse(profile),
    evidence: evidenceRow.array().parse(evidence),
    checkpoints: checkpointRow.array().parse(checkpoints),
    progress: lessonProgressRow.array().parse(progress),
    exams: examRow.array().parse(exams),
    ...(studioDrafts.length
      ? { studioDrafts: draftRow.array().parse(studioDrafts) }
      : {}),
  };
}
