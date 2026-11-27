import { z } from 'zod';

// Browsers use the schema interpreter so validation works under the app's CSP.
z.config({ jitless: true });

export { z };
