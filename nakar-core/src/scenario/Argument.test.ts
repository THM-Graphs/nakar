import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Argument, ParameterDataType } from './index';

describe('Argument', (): void => {
  describe('identifier', (): void => {
    it('returns the supplied identifier', (): void => {
      // given
      const argument: Argument = new Argument({
        identifier: 'person',
        value: null,
        dataType: ParameterDataType.string,
      });

      // when
      const actual: string = argument.identifier;

      // then
      assert.equal(actual, 'person');
    });
  });
  describe('value', (): void => {
    it('preserves an explicit null argument', (): void => {
      // given
      const argument: Argument = new Argument({
        identifier: 'person',
        value: null,
        dataType: ParameterDataType.string,
      });

      // when
      const actual: unknown = argument.value;

      // then
      assert.equal(actual, null);
    });
  });
  describe('dataType', (): void => {
    it('returns the declared parameter type', (): void => {
      // given
      const argument: Argument = new Argument({
        identifier: 'person',
        value: null,
        dataType: ParameterDataType.string,
      });

      // when
      const actual: ParameterDataType = argument.dataType;

      // then
      assert.equal(actual, ParameterDataType.string);
    });
  });
});
