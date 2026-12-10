import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Encryption } from './Encryption';
import type { EncryptedPayload } from './EncryptedPayload';
import { NoKeysConfiguredError } from './errors/NoKeysConfiguredError';
import { UnknownKeyIdError } from './errors/UnknownKeyIdError';
import { EmptyKeyError } from './errors/EmptyKeyError';
import { KeyTooShortError } from './errors/KeyTooShortError';

describe('Encryption', (): void => {
  describe('constructor', (): void => {
    it('creates instance when config has a valid key that matches currentKeyId', (): void => {
      // when
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: '6536d336-0401-40b4-b0bf-2f894738446d',
        },
      });

      // then
      assert.ok(service instanceof Encryption);
    });

    it('throws NoKeysConfiguredError when keys object is empty', (): void => {
      // when
      let error: unknown;
      try {
        new Encryption({ currentKeyId: 'key1', keys: {} });
      } catch (caught: unknown) {
        error = caught;
      }

      // then
      assert.ok(error instanceof NoKeysConfiguredError);
    });

    it('throws UnknownKeyIdError when currentKeyId does not match any key id', (): void => {
      // when
      let error: unknown;
      try {
        new Encryption({
          currentKeyId: 'nonexistent',
          keys: {
            key1: '6e170327-c135-4f33-bac3-c4f7fffc2536',
          },
        });
      } catch (caught: unknown) {
        error = caught;
      }

      // then
      assert.ok(error instanceof UnknownKeyIdError);
    });

    it('throws EmptyKeyError when a key secret is an empty string', (): void => {
      // when
      let error: unknown;
      try {
        new Encryption({
          currentKeyId: 'key1',
          keys: {
            key1: '',
          },
        });
      } catch (caught: unknown) {
        error = caught;
      }

      // then
      assert.ok(error instanceof EmptyKeyError);
    });

    it('throws using short key', (): void => {
      // when
      let error: unknown;
      try {
        new Encryption({
          currentKeyId: 'key1',
          keys: {
            key1: 'short',
          },
        });
      } catch (caught: unknown) {
        error = caught;
      }

      // then
      assert.ok(error instanceof KeyTooShortError);
    });
  });

  describe('encrypt', (): void => {
    it('returns an EncryptedPayload with keyId, iv, authTag, and ciphertext for valid plaintext', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'bda10a7e-755e-4cef-95bc-bb885b64f041',
        },
      });

      // when
      const payload: EncryptedPayload = service.encrypt('Hello World');

      // then
      assert.strictEqual(payload.keyId, 'key1');
      assert.strictEqual(typeof payload.iv, 'string');
      assert.ok(payload.iv.length > 0);
      assert.strictEqual(typeof payload.authTag, 'string');
      assert.ok(payload.authTag.length > 0);
      assert.strictEqual(typeof payload.ciphertext, 'string');
      assert.ok(payload.ciphertext.length > 0);
      assert.strictEqual(payload.version, 1);
    });

    it('encrypts various characters', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: '55a7afa4-79d4-4023-90c4-54ffa0dd08ef',
        },
      });

      // when
      const payload: EncryptedPayload = service.encrypt(
        'ÄÖÜ23456§"$%&/()😀你好，世界！',
      );

      // then
      assert.ok(payload.ciphertext.length > 0);
      assert.strictEqual(
        service.decrypt(payload),
        'ÄÖÜ23456§"$%&/()😀你好，世界！',
      );
    });

    it('encrypts and decrypts an empty string', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'bda10a7e-755e-4cef-95bc-bb885b64f041',
        },
      });

      // when
      const payload: EncryptedPayload = service.encrypt('');

      // then
      assert.strictEqual(service.decrypt(payload), '');
    });

    it('encrypts with the new currentKeyId after rotation', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key2',
        keys: {
          key1: '164bc928-a67d-4c09-b8a7-33349eab34b9',
          key2: 'd14bcdb6-84a9-42b8-9eb5-72df83e86ae5',
        },
      });

      // when
      const payload: EncryptedPayload = service.encrypt('Hello World');

      // then
      assert.strictEqual(payload.keyId, 'key2');
      assert.strictEqual(service.decrypt(payload), 'Hello World');
    });
  });

  describe('decrypt', (): void => {
    it('returns original plaintext for a payload that was encrypted by this service', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'ecc1f5b9-0051-4983-9343-1fa3654dd05b',
        },
      });
      const payload: EncryptedPayload = service.encrypt('Hello World');

      // when
      const plainText: string = service.decrypt(payload);

      // then
      assert.strictEqual(plainText, 'Hello World');
    });

    it('returns original plaintext for a payload that was encrypted by another instance', (): void => {
      // given
      const service1: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'ecc1f5b9-0051-4983-9343-1fa3654dd05b',
        },
      });
      const payload: EncryptedPayload = service1.encrypt('Hello World');
      const service2: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'ecc1f5b9-0051-4983-9343-1fa3654dd05b',
        },
      });

      // when
      const plainText: string = service2.decrypt(payload);

      // then
      assert.strictEqual(plainText, 'Hello World');
    });

    it('throws UnknownKeyIdError when payload.keyId does not match any stored key', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'bd94b613-021a-4fee-b197-891a07eec48a',
        },
      });

      // when
      let error: unknown;
      try {
        service.decrypt({
          keyId: 'nonexistent',
          iv: 'AAAAAAAAAAAAAAAAAAAAAA==',
          authTag: 'AAAAAAAAAAAAAAAAAAAAAA==',
          ciphertext: 'AAAAAAAAAAAAAAAAAAAAAA==',
          version: 1,
        });
      } catch (caught: unknown) {
        error = caught;
      }

      // then
      assert.ok(error instanceof UnknownKeyIdError);
    });

    it('throws when the auth tag has been tampered with (GCM integrity check fails)', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'b876c4ba-a3f7-45d0-9953-15df7074943b',
        },
      });
      const payload: EncryptedPayload = service.encrypt('Hello World');
      const corrupted: EncryptedPayload = {
        ...payload,
        authTag: 'AAAAAAAAAAAAAAAAAAAAAA==',
      };

      // when
      let error: unknown;
      try {
        service.decrypt(corrupted);
      } catch (caught: unknown) {
        error = caught;
      }

      // then
      assert.ok(error instanceof Error);
    });

    it('rejects a payload with modified ciphertext and its original auth tag', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'b876c4ba-a3f7-45d0-9953-15df7074943b',
        },
      });
      const payload: EncryptedPayload = service.encrypt('Hello World');
      const ciphertext: Buffer = Buffer.from(payload.ciphertext, 'base64');
      ciphertext[0] ^= 1;
      const corrupted: EncryptedPayload = {
        ...payload,
        ciphertext: ciphertext.toString('base64'),
      };

      // when / then
      assert.throws((): string => service.decrypt(corrupted), Error);
    });

    it('throws when the payload contains non-base64 characters in the iv', (): void => {
      // given
      const service: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: 'b876c4ba-a3f7-45d0-9953-15df7074943b',
        },
      });

      // when
      let error: unknown;
      try {
        service.decrypt({
          keyId: 'key1',
          iv: '!!!',
          authTag: 'AAAAAAAAAAAAAAAAAAAAAA==',
          ciphertext: 'AAAAAAAAAAAAAAAAAAAAAA==',
          version: 1,
        });
      } catch (caught: unknown) {
        error = caught;
      }

      // then
      assert.ok(error instanceof Error);
    });

    it('decrypts old payload after rotating currentKeyId to a newer key', (): void => {
      // given
      const oldService: Encryption = new Encryption({
        currentKeyId: 'key1',
        keys: {
          key1: '164bc928-a67d-4c09-b8a7-33349eab34b9',
        },
      });
      const payload: EncryptedPayload = oldService.encrypt('Hello World');
      const rotatedService: Encryption = new Encryption({
        currentKeyId: 'key2',
        keys: {
          key1: '164bc928-a67d-4c09-b8a7-33349eab34b9',
          key2: 'd14bcdb6-84a9-42b8-9eb5-72df83e86ae5',
        },
      });

      // when
      const actual: string = rotatedService.decrypt(payload);

      // then
      assert.strictEqual(actual, 'Hello World');
    });
  });
});
