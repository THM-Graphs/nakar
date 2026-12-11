import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scenario, ScenarioGroup } from './index';

describe('ScenarioGroup', (): void => {
  describe('fromPlain', (): void => {
    it('hydrates nested scenarios', (): void => {
      // given
      const plain: ReturnType<ScenarioGroup['toPlain']> = {
        id: 'g',
        title: 'Group',
        scenarios: [
          {
            ...{ id: 's', title: 'People', description: 'Find people' },
            queries: [],
            queryParameters: [],
            postActions: [],
          },
        ],
      };

      // when
      const group: ScenarioGroup = ScenarioGroup.fromPlain(plain);

      // then
      assert.ok(group.scenarios[0] instanceof Scenario);
      assert.deepEqual(group.toPlain(), plain);
    });
  });
  describe('toPlain', (): void => {
    it('preserves an empty group', (): void => {
      // given
      const group: ScenarioGroup = new ScenarioGroup({
        id: 'g',
        title: 'Group',
        scenarios: [],
      });

      // when
      const plain: ReturnType<ScenarioGroup['toPlain']> = group.toPlain();

      // then
      assert.deepEqual(plain, { id: 'g', title: 'Group', scenarios: [] });
    });
  });
  describe('copy', (): void => {
    it('copies scenarios independently', (): void => {
      // given
      const group: ScenarioGroup = new ScenarioGroup({
        id: 'g',
        title: 'Group',
        scenarios: [
          Scenario.fromPlain({
            id: 's',
            title: 'People',
            description: 'Find people',
          }),
        ],
      });

      // when
      const copied: ScenarioGroup = group.copy();
      copied.scenarios[0].queries.push({
        id: 'q',
        query: null,
        databaseId: null,
        isTableQuery: false,
      });

      // then
      assert.deepEqual(group.scenarios[0].queries, []);
      assert.equal(copied.scenarios[0].queries.length, 1);
    });
  });
});
