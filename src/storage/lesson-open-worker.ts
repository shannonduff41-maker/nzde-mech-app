/// <reference lib="webworker" />

import { lessonStorage } from './lesson';

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = ({ data }: MessageEvent<unknown>) => {
  if (typeof data !== 'string') {
    self.postMessage(false);
    return;
  }
  void lessonStorage.updateProgress(data).then(
    () => {
      self.postMessage(true);
    },
    () => {
      self.postMessage(false);
    },
  );
};
