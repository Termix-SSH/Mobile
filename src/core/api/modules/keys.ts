import type { AccountClient } from "../AccountClient";

export function createKeysApi(c: AccountClient) {
  /** The server can make RSA keys, which are too slow to make on the phone. */
  function canMakeRsa(): boolean {
    return c.supports({ plugin: "credential-tools", inCore: true });
  }

  async function makeRsaKeyPair(
    bits: number,
    options: { passphrase?: string; comment?: string } = {},
  ): Promise<{ privateKey: string; publicKey: string }> {
    const { passphrase, comment } = options;
    try {
      // Core makes keys itself since 27.1. Older servers keep the old route.
      const { data } = c.hasBuiltInFeatures()
        ? await c.http.auth.post("/credentials/keys/generate", {
            type: "ssh-rsa",
            bits,
            passphrase,
            comment,
          })
        : await c.http.auth.post("/credentials/generate-key-pair", {
            keyType: "ssh-rsa",
            keySize: bits,
            passphrase,
          });
      return {
        privateKey: data.privateKey ?? data.private_key ?? "",
        publicKey: data.publicKey ?? data.public_key ?? "",
      };
    } catch (error) {
      c.fail(error, "generate SSH key pair");
      throw error;
    }
  }

  return { canMakeRsa, makeRsaKeyPair };
}

export type KeysApi = ReturnType<typeof createKeysApi>;
