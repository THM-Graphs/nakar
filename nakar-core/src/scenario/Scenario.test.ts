import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type z from 'zod';
import { Parameter, ParameterDataType, Scenario } from './index';

describe('Scenario', (): void => {
  describe('fromPlain', (): void => {
    it('supplies empty collections for a scenario without children', (): void => {
      // given
      const plain: z.input<typeof Scenario.schema> = {
        id: 's',
        title: 'People',
        description: 'Find people',
      };

      // when
      const actual: Scenario = Scenario.fromPlain(plain);

      // then
      assert.deepEqual(actual.toPlain(), {
        ...plain,
        queries: [],
        queryParameters: [],
        postActions: [],
      });
    });
    it('applies nested defaults and restores parameter instances', (): void => {
      // given
      const plain: z.input<typeof Scenario.schema> = {
        ...{ id: 's', title: 'People', description: 'Find people' },
        queries: [{ id: 'q' }],
        queryParameters: [
          {
            id: 'p',
            identifier: 'person',
            title: 'Person',
            defaultValue: null,
            dataType: ParameterDataType.sparqlUri,
            allowedLabels: ['Person'],
          },
        ],
        postActions: [{ id: 'a', type: 'layout' }],
      };

      // when
      const actual: Scenario = Scenario.fromPlain(plain);

      // then
      assert.deepEqual(actual.queries, [
        { id: 'q', query: null, databaseId: null, isTableQuery: false },
      ]);
      assert.ok(actual.queryParameters[0] instanceof Parameter);
      assert.equal(actual.postActions[0]?.layoutAlgorithm, null);
    });
  });

  describe('schema', (): void => {
    it('rejects a post action with an invalid color index', (): void => {
      // given
      const plain: unknown = {
        ...{ id: 's', title: 'People', description: 'Find people' },
        postActions: [{ id: 'a', colorIndex: 'c6' }],
      };

      // then
      assert.equal(Scenario.schema.safeParse(plain).success, false);
    });
  });
  describe('toPlain', (): void => {
    it('round trips a table query and a layout action', (): void => {
      // given
      const plain: z.input<typeof Scenario.schema> = {
        ...{ id: 's', title: 'People', description: 'Find people' },
        queries: [
          { id: 'q', query: 'RETURN 1', databaseId: 'db', isTableQuery: true },
        ],
        postActions: [
          {
            id: 'a',
            type: 'layout',
            layoutAlgorithm: 'circle',
            circleRadius: 40,
          },
        ],
      };

      // when
      const actual: ReturnType<Scenario['toPlain']> =
        Scenario.fromPlain(plain).toPlain();

      // then
      assert.deepEqual(actual, Scenario.schema.parse(plain));
    });
  });
  describe('copy', (): void => {
    it('copies mutable child entries and labels independently', (): void => {
      // given
      const original: Scenario = Scenario.fromPlain({
        ...{ id: 's', title: 'People', description: 'Find people' },
        queries: [{ id: 'q' }],
        queryParameters: [
          {
            id: 'p',
            identifier: 'person',
            title: 'Person',
            defaultValue: null,
            dataType: ParameterDataType.sparqlUri,
            allowedLabels: ['Person'],
          },
        ],
        postActions: [{ id: 'a', type: 'layout' }],
      });

      // when
      const copied: Scenario = original.copy();
      copied.queries[0].query = 'RETURN 1';
      copied.postActions[0].layoutAlgorithm = 'circle';
      copied.queryParameters[0].allowedLabels.push('Author');

      // then
      assert.equal(original.queries[0].query, null);
      assert.equal(original.postActions[0].layoutAlgorithm, null);
      assert.deepEqual(original.queryParameters[0].allowedLabels, ['Person']);
    });
  });
});
