import { requestPersistence } from './browser-storage';

/** Record a first visit off the main thread through the usual validated repository. */
export async function recordLessonOpened(lessonId: string): Promise<void> {
  if (typeof Worker === 'undefined') {
    const { lessonStorage } = await import('./lesson');
    await lessonStorage.updateProgress(lessonId);
    return;
  }
  const worker = new Worker(
    new URL('./lesson-open-worker.ts', import.meta.url),
    { type: 'module' },
  );
  try {
    await new Promise<void>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<unknown>) => {
        if (data === true) resolve();
        else reject(new Error('Could not record the lesson visit.'));
      };
      worker.onerror = () => {
        reject(new Error('Could not start study storage.'));
      };
      worker.onmessageerror = () => {
        reject(new Error('Could not read the study storage response.'));
      };
      worker.postMessage(lessonId);
    });
  } finally {
    worker.terminate();
  }
  void requestPersistence();
}
