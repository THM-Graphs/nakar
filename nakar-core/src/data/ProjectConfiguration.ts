import type {
  DatabaseSource,
  NodeConfiguration,
  RamenEdgeTitleRule,
} from './DatabaseSource';
import type { MergeData } from './MergeData';
import type { ScenarioData } from './ScenarioData';
import type { ScenarioGroupData } from './ScenarioGroupData';

export interface DatabaseConnectionInput {
  url: string;
  database?: string | null;
  username?: string | null;
  /** Omit to keep the stored password, or set null to clear it. */
  password?: string | null;
}

export interface ProjectConfiguration {
  sources: DatabaseSource[];
  scenarioGroups: ScenarioGroupData[];
  mergeRules: MergeData[];
}

export type ProjectConfigurationChange =
  | {
      type: 'saveSource';
      source: DatabaseSource;
      connection?: DatabaseConnectionInput;
    }
  | { type: 'deleteSource'; sourceId: string }
  | {
      type: 'setNodeConfigurations';
      sourceId: string;
      configurations: NodeConfiguration[];
    }
  | {
      type: 'setRamenEdgeTitleRules';
      sourceId: string;
      rules: RamenEdgeTitleRule[];
    }
  | { type: 'setWikidataLanguage'; sourceId: string; language: string | null }
  | { type: 'saveScenario'; scenario: ScenarioData }
  | { type: 'deleteScenario'; scenarioId: string }
  | {
      type: 'saveScenarioGroup';
      group: { id: string; title: string | null; scenarioIds: string[] };
    }
  | { type: 'deleteScenarioGroup'; groupId: string }
  | { type: 'setMergeRules'; rules: MergeData[] };
