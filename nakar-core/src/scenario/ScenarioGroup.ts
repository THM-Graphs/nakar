import { Scenario } from './Scenario';
import z from 'zod';

export class ScenarioGroup {
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    id: z.string(),
    title: z.string(),
    scenarios: z.array(Scenario.schema),
  });

  public readonly id: string;
  public readonly title: string;
  public readonly scenarios: Scenario[];

  public constructor(data: {
    id: string;
    title: string;
    scenarios: Scenario[];
  }) {
    this.id = data.id;
    this.title = data.title;
    this.scenarios = data.scenarios;
  }

  public static fromPlain(
    data: z.infer<typeof ScenarioGroup.schema>,
  ): ScenarioGroup {
    return new ScenarioGroup({
      id: data.id,
      title: data.title,
      scenarios: data.scenarios.map(
        (s: z.infer<typeof Scenario.schema>): Scenario => Scenario.fromPlain(s),
      ),
    });
  }

  public toPlain(): z.infer<typeof ScenarioGroup.schema> {
    return {
      id: this.id,
      title: this.title,
      scenarios: this.scenarios.map(
        (s: Scenario): z.infer<typeof Scenario.schema> => s.toPlain(),
      ),
    };
  }

  public copy(): ScenarioGroup {
    return new ScenarioGroup({
      id: this.id,
      title: this.title,
      scenarios: this.scenarios.map((s: Scenario): Scenario => s.copy()),
    });
  }
}
