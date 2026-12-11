import z from 'zod';
import { Parameter } from './Parameter';
import {
  type ScenarioPostAction,
  scenarioPostActionSchema,
} from './ScenarioPostAction';
import { type Query, querySchema } from './Query';

export class Scenario {
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    queries: z.array(querySchema).default([]),
    queryParameters: z.array(Parameter.schema).default([]),
    postActions: z.array(scenarioPostActionSchema).default([]),
  });

  public readonly id: string;
  public readonly title: string;
  public readonly description: string;
  public readonly queries: Query[];
  public readonly queryParameters: Parameter[];
  public readonly postActions: ScenarioPostAction[];

  public constructor(data: {
    id: string;
    title: string;
    description: string;
    queries: Query[];
    queryParameters: Parameter[];
    postActions: ScenarioPostAction[];
  }) {
    this.id = data.id;
    this.title = data.title;
    this.description = data.description;
    this.queries = data.queries;
    this.queryParameters = data.queryParameters;
    this.postActions = data.postActions;
  }

  public static fromPlain(data: z.input<typeof Scenario.schema>): Scenario {
    const scenario: z.infer<typeof Scenario.schema> =
      Scenario.schema.parse(data);
    return new Scenario({
      ...scenario,
      queryParameters: scenario.queryParameters.map(
        (parameter: z.infer<typeof Parameter.schema>): Parameter =>
          Parameter.fromPlain(parameter),
      ),
    });
  }

  public toPlain(): z.infer<typeof Scenario.schema> {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      queries: this.queries,
      queryParameters: this.queryParameters.map(
        (parameter: Parameter): z.infer<typeof Parameter.schema> =>
          parameter.toPlain(),
      ),
      postActions: this.postActions,
    };
  }

  public copy(): Scenario {
    return Scenario.fromPlain(this.toPlain());
  }
}
