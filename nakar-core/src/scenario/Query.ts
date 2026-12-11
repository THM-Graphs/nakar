import z from 'zod';

// eslint-disable-next-line @typescript-eslint/typedef
export const querySchema = z.object({
  id: z.string(),
  query: z.string().nullable().default(null),
  databaseId: z.string().nullable().default(null),
  isTableQuery: z.boolean().default(false),
});

export type Query = z.infer<typeof querySchema>;
