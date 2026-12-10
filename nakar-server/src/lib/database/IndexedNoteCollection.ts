import type { SSet } from 'nakar-core/set';
import type { SMap } from 'nakar-core/map';
import type { Modules } from '@strapi/strapi';

export interface IndexedNoteCollection {
  notes: SSet<Modules.Documents.Result<'api::note.note'>>;
  byNodeId: SMap<string, SSet<Modules.Documents.Result<'api::note.note'>>>;
}
