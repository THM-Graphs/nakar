import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SMap } from 'nakar-core/map';
import { Parameter, ParameterDataType } from 'nakar-core/scenario';
import { GraphMetaData } from './index';

describe('GraphMetaData', (): void => {
  describe('reset', (): void => {
    it('replaces the selected scenario and its values', (): void => {
      // given
      const metadata: GraphMetaData = GraphMetaData.empty();
      const parameter: Parameter = Parameter.fromPlain({
        id: 'p',
        identifier: 'person',
        title: 'Person',
        defaultValue: null,
        dataType: ParameterDataType.string,
        allowedLabels: [],
      });

      // when
      metadata.reset('scenario', SMap.fromRecord({ person: 'Ada' }), [
        parameter,
      ]);

      // then
      assert.deepEqual(metadata.toPlain(), {
        scenarioId: 'scenario',
        arguments: { person: 'Ada' },
        parameters: [parameter.toPlain()],
      });
    });
  });
  describe('clearCurrentScenario', (): void => {
    it('clears all saved scenario state', (): void => {
      // given
      const metadata: GraphMetaData = GraphMetaData.fromPlain({
        scenarioId: 'scenario',
        arguments: { person: 'Ada' },
        parameters: [],
      });

      // when
      metadata.clearCurrentScenario();

      // then
      assert.equal(metadata.scenarioId, null);
      assert.equal(metadata.arguments.size, 0);
      assert.deepEqual(metadata.parameters, []);
    });
  });
  describe('copy', (): void => {
    it('keeps the argument maps independent', (): void => {
      // given
      const metadata: GraphMetaData = GraphMetaData.fromPlain({
        scenarioId: 'scenario',
        arguments: { person: 'Ada' },
        parameters: [],
      });

      // when
      const copied: GraphMetaData = metadata.copy();
      copied.arguments.set('person', 'Grace');

      // then
      assert.equal(metadata.arguments.get('person'), 'Ada');
      assert.equal(copied.arguments.get('person'), 'Grace');
    });
  });
});
