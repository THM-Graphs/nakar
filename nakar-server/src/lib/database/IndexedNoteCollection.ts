import type { SSet, SMap } from 'nakar-core';
import type { Modules } from '@strapi/strapi';

export interface IndexedNoteCollection {
  notes: SSet<Modules.Documents.Result<'api::note.note'>>;
  byNodeId: SMap<string, SSet<Modules.Documents.Result<'api::note.note'>>>;
}
