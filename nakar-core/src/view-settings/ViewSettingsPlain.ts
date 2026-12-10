import type { z } from 'zod';
import type { ViewSettings } from './ViewSettings';

/** Persisted representation of canvas view settings. */
export type ViewSettingsPlain = z.infer<typeof ViewSettings.schema>;
