import type { z } from 'zod';
import type { LabelViewSettings } from './LabelViewSettings';

/** Persisted representation of label view settings. */
export type LabelViewSettingsPlain = z.infer<typeof LabelViewSettings.schema>;
