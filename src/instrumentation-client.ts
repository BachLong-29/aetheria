import { z } from 'zod';

// Zod probes `new Function` to decide whether it may compile schemas. The CSP forbids eval, so
// the probe would only log a violation before falling back.
z.config({ jitless: true });
