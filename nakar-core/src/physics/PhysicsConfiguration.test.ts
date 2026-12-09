import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { InvalidDataError } from '../error/InvalidDataError';
import { PhysicsConfiguration } from './PhysicsConfiguration';
import type { PhysicsOptions } from './PhysicsOptions';

void describe('PhysicsConfiguration', (): void => {
  void describe('constructor', (): void => {
    void it('uses the established defaults', (): void => {
      const configuration: PhysicsConfiguration = new PhysicsConfiguration();
      assert.equal(configuration.fps, 16);
      assert.equal(configuration.maximumVelocity, 2000);
      assert.equal(configuration.maximumForce, 300);
      assert.equal(configuration.cooldownTime, 1000);
      assert.equal(configuration.frictionFactor, 0.4);
      assert.equal(configuration.targetPhysicsTickDuration, 15);
    });
    void it('copies all overrides independently of subsequent caller mutations', (): void => {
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
    void it('rejects fps of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ fps: 0 });
      }, InvalidDataError);
    });
    void it('rejects fps of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ fps: -1 });
      }, InvalidDataError);
    });
    void it('rejects fps of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ fps: NaN });
      }, InvalidDataError);
    });
    void it('rejects fps of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ fps: Infinity });
      }, InvalidDataError);
    });
    void it('rejects maximumVelocity of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumVelocity: 0 });
      }, InvalidDataError);
    });
    void it('rejects maximumVelocity of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumVelocity: -1 });
      }, InvalidDataError);
    });
    void it('rejects maximumVelocity of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumVelocity: NaN });
      }, InvalidDataError);
    });
    void it('rejects maximumVelocity of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumVelocity: Infinity });
      }, InvalidDataError);
    });
    void it('rejects maximumForce of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumForce: 0 });
      }, InvalidDataError);
    });
    void it('rejects maximumForce of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumForce: -1 });
      }, InvalidDataError);
    });
    void it('rejects maximumForce of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumForce: NaN });
      }, InvalidDataError);
    });
    void it('rejects maximumForce of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ maximumForce: Infinity });
      }, InvalidDataError);
    });
    void it('rejects cooldownTime of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ cooldownTime: 0 });
      }, InvalidDataError);
    });
    void it('rejects cooldownTime of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ cooldownTime: -1 });
      }, InvalidDataError);
    });
    void it('rejects cooldownTime of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ cooldownTime: NaN });
      }, InvalidDataError);
    });
    void it('rejects cooldownTime of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ cooldownTime: Infinity });
      }, InvalidDataError);
    });
    void it('rejects targetPhysicsTickDuration of 0', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ targetPhysicsTickDuration: 0 });
      }, InvalidDataError);
    });
    void it('rejects targetPhysicsTickDuration of -1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ targetPhysicsTickDuration: -1 });
      }, InvalidDataError);
    });
    void it('rejects targetPhysicsTickDuration of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ targetPhysicsTickDuration: NaN });
      }, InvalidDataError);
    });
    void it('rejects targetPhysicsTickDuration of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ targetPhysicsTickDuration: Infinity });
      }, InvalidDataError);
    });
    void it('rejects friction of -0.1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ frictionFactor: -0.1 });
      }, InvalidDataError);
    });
    void it('rejects friction of 1.1', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ frictionFactor: 1.1 });
      }, InvalidDataError);
    });
    void it('rejects friction of NaN', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ frictionFactor: NaN });
      }, InvalidDataError);
    });
    void it('rejects friction of Infinity', (): void => {
      assert.throws((): void => {
        new PhysicsConfiguration({ frictionFactor: Infinity });
      }, InvalidDataError);
    });
    void it('accepts friction at the boundary 0', (): void => {
      assert.equal(
        new PhysicsConfiguration({ frictionFactor: 0 }).frictionFactor,
        0,
      );
    });
    void it('accepts friction at the boundary 1', (): void => {
      assert.equal(
        new PhysicsConfiguration({ frictionFactor: 1 }).frictionFactor,
        1,
      );
    });
  });
});
