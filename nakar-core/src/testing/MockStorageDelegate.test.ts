import { TestHarness } from './TestHarness.test';
import type { CanvasData } from '../canvas/CanvasData';
import type { MergeData } from '../graph/MergeData';
import type { NoteData } from '../graph/NoteData';
import type { DatabaseSource } from '../database/DatabaseSource';
import type { ScenarioData } from '../scenario/ScenarioData';
import type { ScenarioGroupData } from '../scenario/ScenarioGroupData';
import type { CanvasStorageDelegate } from '../delegates/CanvasStorageDelegate';

export class MockStorageDelegate implements CanvasStorageDelegate {
  public data: CanvasData | null = TestHarness.canvasData();

  public sources: DatabaseSource[] = [
    { id: 'source', type: 'neo4j' },
    { id: 'other', type: 'neo4j' },
  ];

  public notes: NoteData[] = [];

  public groups: ScenarioGroupData[] = [];

  public rules: MergeData[] = [];

  public scenario: ScenarioData = {
    id: 'scenario',
    title: 'Scenario',
    parameters: [],
    queries: [{ sourceId: 'source', query: 'query', isTableQuery: false }],
    actions: [],
  };

  public saves: CanvasData[] = [];

  public savedCanvasIds: string[] = [];

  public loadError: Error | null = null;

  public saveError: Error | null = null;

  public notesError: Error | null = null;

  public loadGate: Promise<void> = Promise.resolve();

  public async load(): Promise<CanvasData | null> {
    await this.loadGate;
    if (this.loadError !== null) {
      throw this.loadError;
    }
    return structuredClone(this.data);
  }

  public save(id: string, data: CanvasData): Promise<void> {
    if (this.saveError !== null) {
      return Promise.reject(this.saveError);
    }
    this.saves.push(structuredClone(data));
    this.savedCanvasIds.push(id);
    return Promise.resolve();
  }

  public getSources(): Promise<DatabaseSource[]> {
    return Promise.resolve(structuredClone(this.sources));
  }

  public getNotes(): Promise<NoteData[]> {
    return this.notesError === null
      ? Promise.resolve(structuredClone(this.notes))
      : Promise.reject(this.notesError);
  }

  public getScenarioGroups(): Promise<ScenarioGroupData[]> {
    return Promise.resolve(structuredClone(this.groups));
  }

  public getMergeRules(): Promise<MergeData[]> {
    return Promise.resolve(structuredClone(this.rules));
  }

  public getScenario(): Promise<ScenarioData> {
    return Promise.resolve(structuredClone(this.scenario));
  }
}
