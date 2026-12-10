import type { z } from 'zod';
import type { EdgeViewSettings } from './EdgeViewSettings';

/** Persisted representation of edge view settings. */
export type EdgeViewSettingsPlain = z.infer<typeof EdgeViewSettings.schema>;
