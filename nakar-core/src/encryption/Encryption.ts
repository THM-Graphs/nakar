import type { CipherGCM, DecipherGCM } from 'node:crypto';
import crypto from 'node:crypto';
import type { KeyConfig } from './KeyConfig';
import { SMap } from 'nakar-core/map';
import type { EncryptedPayload } from './EncryptedPayload';
import { NoKeysConfiguredError } from './errors/NoKeysConfiguredError';
import { UnknownKeyIdError } from './errors/UnknownKeyIdError';
import { EmptyKeyError } from './errors/EmptyKeyError';
import { KeyTooShortError } from './errors/KeyTooShortError';

/** Encrypts and decrypts UTF-8 strings using AES-256-GCM and configured key IDs. */
export class Encryption {
  private readonly _keys: SMap<string, Buffer> = new SMap<string, Buffer>();
  private readonly _currentKeyId: string;
  private readonly _currentKey: Buffer;

  /** Validates the key configuration and derives AES keys from the configured secrets. */
  public constructor(config: KeyConfig) {
    if (
      Object.keys(config.keys satisfies Record<string, string>).length === 0
    ) {
      throw new NoKeysConfiguredError();
    }

    this._currentKeyId = config.currentKeyId;

    for (const entry of Object.entries(
      config.keys satisfies Record<string, string>,
    )) {
      const id: string = entry[0];
      const secret: string = entry[1];
      if (secret.length === 0) {
        throw new EmptyKeyError(id);
      }
      if (secret.length < 32) {
        throw new KeyTooShortError(id);
      }

      const buffer: Buffer = crypto
        .createHash('sha256')
        .update(Buffer.from(secret))
        .digest();

      this._keys.set(id, buffer);
    }

    const currentKey: Buffer | undefined = this._keys.get(this._currentKeyId);
    if (currentKey == null) {
      throw new UnknownKeyIdError(this._currentKeyId);
    }

    this._currentKey = currentKey;
  }

  /** Encrypts text with the current key and a fresh random IV. */
  public encrypt(plainText: string): EncryptedPayload {
    const iv: Buffer = crypto.randomBytes(12);

    const cipher: CipherGCM = crypto.createCipheriv(
      'aes-256-gcm',
      this._currentKey,
      iv,
    );

    const ciphertext: Buffer = Buffer.concat([
      cipher.update(plainText, 'utf8'),
      cipher.final(),
    ]);

    return {
      keyId: this._currentKeyId,
      iv: iv.toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
      ciphertext: ciphertext.toString('base64'),
      version: 1,
    };
  }

  /**
   * Authenticates and decrypts the payload using its key ID. Throws if the key
   * is unavailable or authentication fails.
   */
  public decrypt(payload: EncryptedPayload): string {
    const key: Buffer | null = this._keys.get(payload.keyId) ?? null;
    if (key == null) {
      throw new UnknownKeyIdError(payload.keyId);
    }

    const decipher: DecipherGCM = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(payload.iv, 'base64'),
    );

    decipher.setAuthTag(Buffer.from(payload.authTag, 'base64'));

    const plainText: Buffer = Buffer.concat([
      decipher.update(Buffer.from(payload.ciphertext, 'base64')),
      decipher.final(),
    ]);

    return plainText.toString('utf8');
  }
}
