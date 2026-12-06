import * as Crypto from 'expo-crypto';

/** RFC 4122 v4 identifier generated from the platform's secure RNG. */
export function createId(): string {
  return Crypto.randomUUID();
}
