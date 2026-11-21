import { gzipSync } from 'node:zlib';

import type { Plugin } from 'vite';

const maxInitialBytes = 200_000;
const mathjsModule = /(?:^|[/\\])mathjs(?:[/\\]|$)/u;

/** Guard each production entry's static import graph, including shared chunks. */
export function initialJsBudget(): Plugin {
  return {
    name: 'initial-js-budget',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        for (const entry of Object.values(bundle)) {
          if (entry.type !== 'chunk' || !entry.isEntry) continue;

          const pending = new Set([entry.fileName]);
          let bytes = 0;
          for (const fileName of pending) {
            const chunk = bundle[fileName];
            if (
              mathjsModule.test(fileName) ||
              (chunk?.type === 'chunk' &&
                Object.keys(chunk.modules).some((id) => mathjsModule.test(id)))
            ) {
              this.error(
                `mathjs is in the initial JavaScript for ${entry.name} (${fileName}). Load maths in a lazy route.`,
              );
            }
            if (chunk?.type !== 'chunk') continue;
            bytes += gzipSync(chunk.code).byteLength;
            for (const dependency of chunk.imports) pending.add(dependency);
          }

          if (bytes > maxInitialBytes) {
            this.error(
              `Initial JavaScript for ${entry.name} is ${String(bytes)} B gzip. Budget is ${String(maxInitialBytes)} B.`,
            );
          }
          this.info(
            `Initial JavaScript for ${entry.name} is ${String(bytes)} B gzip of ${String(maxInitialBytes)} B. No mathjs in static imports.`,
          );
        }
      },
    },
  };
}
