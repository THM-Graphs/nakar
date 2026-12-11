import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Parameter, ParameterDataType } from './index';

describe('Parameter', (): void => {
  describe('fromPlain', (): void => {
    it('restores the parameter fields and allowed labels', (): void => {
      // given
      const plain: ReturnType<Parameter['toPlain']> = {
        id: 'p',
        identifier: 'person',
        title: 'Person',
        defaultValue: null,
        dataType: ParameterDataType.sparqlUri,
        allowedLabels: ['Person'],
      };

      // when
      const parameter: Parameter = Parameter.fromPlain(plain);

      // then
      assert.equal(parameter.id, plain.id);
      assert.equal(parameter.identifier, plain.identifier);
      assert.equal(parameter.title, plain.title);
      assert.equal(parameter.defaultValue, null);
      assert.equal(parameter.dataType, ParameterDataType.sparqlUri);
      assert.deepEqual(parameter.allowedLabels, plain.allowedLabels);
    });
  });
  describe('toPlain', (): void => {
    it('serializes a parameter with a default value', (): void => {
      // given
      const parameter: Parameter = new Parameter({
        ...{
          id: 'p',
          identifier: 'person',
          title: 'Person',
          defaultValue: null,
          dataType: ParameterDataType.sparqlUri,
          allowedLabels: ['Person'],
        },
        defaultValue: 'https://example.org/person',
      });

      // when
      const plain: ReturnType<Parameter['toPlain']> = parameter.toPlain();

      // then
      assert.deepEqual(plain, {
        ...{
          id: 'p',
          identifier: 'person',
          title: 'Person',
          defaultValue: null,
          dataType: ParameterDataType.sparqlUri,
          allowedLabels: ['Person'],
        },
        defaultValue: 'https://example.org/person',
      });
    });
  });
  describe('copy', (): void => {
    it('copies the allowed labels independently', (): void => {
      // given
      const parameter: Parameter = new Parameter({
        id: 'p',
        identifier: 'person',
        title: 'Person',
        defaultValue: null,
        dataType: ParameterDataType.sparqlUri,
        allowedLabels: ['Person'],
      });

      // when
      const copied: Parameter = parameter.copy();
      copied.allowedLabels.push('Author');

      // then
      assert.deepEqual(parameter.allowedLabels, ['Person']);
      assert.deepEqual(copied.allowedLabels, ['Person', 'Author']);
    });
  });
});
