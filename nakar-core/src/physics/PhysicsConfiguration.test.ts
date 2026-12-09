import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { InvalidDataError } from '../error/InvalidDataError';
import { PhysicsConfiguration } from './PhysicsConfiguration';
import type { PhysicsOptions } from './PhysicsOptions';

describe('PhysicsConfiguration', (): void => {
  describe('constructor', (): void => {
    test('uses the established defaults', (): void => {
      const configuration: PhysicsConfiguration = new PhysicsConfiguration();
      assert.equal(configuration.fps, 16);
      assert.equal(configuration.maximumVelocity, 2000);
      assert.equal(configuration.maximumForce, 300);
      assert.equal(configuration.cooldownTime, 1000);
      assert.equal(configuration.frictionFactor, 0.4);
      assert.equal(configuration.targetPhysicsTickDuration, 15);
    });
    test('copies all overrides independently of subsequent caller mutations', (): void => {
      const options: PhysicsOptions = {
        fps: 30,
        maximumVelocity: 100,
        maximumForce: 50,
        cooldownTime: 200,
        frictionFactor: 0.2,
        targetPhysicsTickDuration: 10,
      };
      const configuration: PhysicsConfiguration = new PhysicsConfiguration(
        options,
      );
      assert.equal(configuration.fps, options.fps);
      assert.equal(configuration.maximumVelocity, options.maximumVelocity);
      assert.equal(configuration.maximumForce, options.maximumForce);
      assert.equal(configuration.cooldownTime, options.cooldownTime);
      assert.equal(configuration.frictionFactor, options.frictionFactor);
      assert.equal(
        configuration.targetPhysicsTickDuration,
        options.targetPhysicsTickDuration,
      );
      options.fps = 60;
      assert.equal(configuration.fps, 30);
    });
    test('rejects fps of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ fps: 0 });
      }, InvalidDataError);
    });
    test('rejects fps of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ fps: -1 });
      }, InvalidDataError);
    });
    test('rejects fps of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ fps: NaN });
      }, InvalidDataError);
    });
    test('rejects fps of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ fps: Infinity });
      }, InvalidDataError);
    });
    test('rejects maximumVelocity of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumVelocity: 0 });
      }, InvalidDataError);
    });
    test('rejects maximumVelocity of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumVelocity: -1 });
      }, InvalidDataError);
    });
    test('rejects maximumVelocity of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumVelocity: NaN });
      }, InvalidDataError);
    });
    test('rejects maximumVelocity of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumVelocity: Infinity });
      }, InvalidDataError);
    });
    test('rejects maximumForce of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumForce: 0 });
      }, InvalidDataError);
    });
    test('rejects maximumForce of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumForce: -1 });
      }, InvalidDataError);
    });
    test('rejects maximumForce of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumForce: NaN });
      }, InvalidDataError);
    });
    test('rejects maximumForce of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumForce: Infinity });
      }, InvalidDataError);
    });
    test('rejects cooldownTime of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ cooldownTime: 0 });
      }, InvalidDataError);
    });
    test('rejects cooldownTime of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ cooldownTime: -1 });
      }, InvalidDataError);
    });
    test('rejects cooldownTime of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ cooldownTime: NaN });
      }, InvalidDataError);
    });
    test('rejects cooldownTime of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ cooldownTime: Infinity });
      }, InvalidDataError);
    });
    test('rejects targetPhysicsTickDuration of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ targetPhysicsTickDuration: 0 });
      }, InvalidDataError);
    });
    test('rejects targetPhysicsTickDuration of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ targetPhysicsTickDuration: -1 });
      }, InvalidDataError);
    });
    test('rejects targetPhysicsTickDuration of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ targetPhysicsTickDuration: NaN });
      }, InvalidDataError);
    });
    test('rejects targetPhysicsTickDuration of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ targetPhysicsTickDuration: Infinity });
      }, InvalidDataError);
    });
    test('rejects friction of -0.1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ frictionFactor: -0.1 });
      }, InvalidDataError);
    });
    test('rejects friction of 1.1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ frictionFactor: 1.1 });
      }, InvalidDataError);
    });
    test('rejects friction of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ frictionFactor: NaN });
      }, InvalidDataError);
    });
    test('rejects friction of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ frictionFactor: Infinity });
      }, InvalidDataError);
    });
    test('accepts friction at the boundary 0', (): void => {
      assert.equal(
        new PhysicsConfiguration({ frictionFactor: 0 }).frictionFactor,
        0,
      );
    });
    test('accepts friction at the boundary 1', (): void => {
      assert.equal(
        new PhysicsConfiguration({ frictionFactor: 1 }).frictionFactor,
        1,
      );
    });
  });
});
