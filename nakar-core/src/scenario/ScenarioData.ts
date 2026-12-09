import type { ParameterData } from './ParameterData';
import type { QueryData } from '../database/QueryData';
import type { ScenarioActionData } from './ScenarioActionData';

/**
 * Contains a scenario with parameter definitions, source queries and follow-up actions.
 */
export interface ScenarioData {
  /**
   * Canonical identity of this domain object.
   */
  id: string;

  /**
   * Display title of the object or action.
   */
  title: string | null;

  /**
   * Parameter definitions exposed by the scenario.
   */
  parameters: ParameterData[];

  /**
   * Source queries executed in scenario order.
   */
  queries: QueryData[];

  /**
   * Follow-up operations executed after the scenario queries.
   */
  actions: ScenarioActionData[];
}
