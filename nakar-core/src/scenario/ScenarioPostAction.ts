import z from 'zod';

// eslint-disable-next-line @typescript-eslint/typedef
export const scenarioPostActionSchema = z.object({
  id: z.string(),
  type: z
    .enum([
      'connectResultNodes',
      'compressRelationships',
      'compressNodes',
      'layout',
      'resetVisualization',
      'setGrowNodesBasedOnDegree',
      'setRelationshipClusterSize',
      'setNodeColor',
      'setNodeRadius',
      'setNodeTitleProperty',
      'setRelationshipColor',
      'setRelationshipWidth',
    ])
    .nullable()
    .default(null),
  label: z.string().nullable().default(null),
  relationshipType: z.string().nullable().default(null),
  layoutAlgorithm: z
    .enum(['forceDirected', 'circle', 'hierarchy'])
    .nullable()
    .default(null),
  circleRadius: z.number().nullable().default(null),
  factor: z.number().nullable().default(null),
  width: z.number().nullable().default(null),
  colorIndex: z
    .enum(['c0', 'c1', 'c2', 'c3', 'c4', 'c5'])
    .nullable()
    .default(null),
  radius: z.number().nullable().default(null),
  property: z.string().nullable().default(null),
});

export type ScenarioPostAction = z.infer<typeof scenarioPostActionSchema>;
