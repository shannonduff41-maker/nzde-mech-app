// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, test } from 'vitest';

import { readBackup } from './backup-format';
import { StudyDatabase } from './db';
import { exportBackup } from './export';
import { prepareImport } from './import';
import { StudyDraftConflict } from './record';
import { createStudioStorage } from './studio';
import {
  latestStudioDrafts,
  studioCaseId,
  studioDraftKey,
} from './studio-keys';

test('serialises studio writes and round-trips draft text, submitted band and rehearsal review in a backup', async () => {
  const options = { indexedDB: new IDBFactory(), IDBKeyRange };
  const db = new StudyDatabase('studio-source', options);
  const restored = new StudyDatabase('studio-restored', options);
  try {
    const studio = createStudioStorage(db);
    const caseId = studioCaseId('DE4103', 'shared-gauge-rack');
    const text = '{"text":"# Purpose\\nTrial a rack","submitted":false}';
    const reviewed =
      '{"text":"# Purpose\\nTrial a rack","submitted":true,"band":1}';
    await studio.save(caseId, 'report', undefined, text);
    await studio.save(caseId, 'report', text, reviewed);
    await expect(
      studio.save(caseId, 'report', text, 'Stale edit'),
    ).rejects.toBeInstanceOf(StudyDraftConflict);
    await studio.save(
      studioCaseId('DE4103', 'rehearsal'),
      'self-review',
      undefined,
      '{"observed":"Clear opening","improvement":"Pause after the plot","band":2}',
    );
    const { json } = await exportBackup('fixture-content', db);
    const backup = await readBackup(json);
    expect(backup.tables.drafts).toHaveLength(2);
    expect(
      backup.tables.drafts.find(({ artefactId }) => artefactId === 'report')
        ?.text,
    ).toBe(reviewed);
    const preview = await prepareImport(json, restored);
    await preview.apply('replace');
    expect(await createStudioStorage(restored).list()).toEqual(
      backup.tables.drafts,
    );
  } finally {
    db.close();
    restored.close();
  }
});

test('reads the newest row after independently created drafts are merged', () => {
  const draft = {
    id: 1,
    caseId: 'case',
    artefactId: 'email',
    text: 'first tab',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  const updated = {
    ...draft,
    id: 2,
    text: 'new tab',
    updatedAt: '2026-12-02T00:00:00.000Z',
  };
  expect(
    latestStudioDrafts([updated, draft]).get(studioDraftKey('case', 'email')),
  ).toEqual(updated);
  expect(
    latestStudioDrafts([draft, { ...updated, updatedAt: draft.updatedAt }]).get(
      'case/email',
    )?.text,
  ).toBe('new tab');
});
