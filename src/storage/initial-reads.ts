import { databaseVersion, studyDatabaseName } from './database-info';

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
    weak ? ['drafts', 'profile', 'evidence'] : ['drafts', 'profile'],
    async (tx) => {
      const [drafts, profile, count] = await Promise.all([
        result<unknown[]>(tx.objectStore('drafts').getAll()),
        result<unknown>(tx.objectStore('profile').get('me')),
        weak ? result(tx.objectStore('evidence').count()) : 0,
      ]);
      return {
        text: recent(drafts, scope, `practice:${version}`)?.text,
        hasEvidence: count > 0,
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
    const [saved, hasEvidence, profile] = await Promise.all([
      readPracticeDraft(scope, version),
      weak &&
        import('./mastery-snapshot').then(({ hasMasteryEvidence }) =>
          hasMasteryEvidence(),
        ),
      import('./repositories').then(({ studyRepositories }) =>
        studyRepositories.profile.get('me'),
      ),
    ]);
    return {
      saved,
      hasEvidence,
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
