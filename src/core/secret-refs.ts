/**
 * References to a secret manager entry, like op://vault/item/password. The
 * server looks them up; the phone never uses one as the secret itself.
 */
const SECRET_REF =
  /^(op|infisical|bws|bw|vault|kdbx|aws-sm|azkv|gcpsm):\/\/\S/i;

type Value = string | number | null | undefined | unknown;

export function isSecretRef(value: Value): boolean {
  return typeof value === "string" && SECRET_REF.test(value.trim());
}

export function hasSecretRef(...values: Value[]): boolean {
  return values.some(isSecretRef);
}

/** The value, or undefined when it is only a reference. */
export function realSecret<T extends string | null | undefined>(
  value: T,
): T | undefined {
  return isSecretRef(value) ? undefined : value;
}

const SECRET_FIELDS = [
  "password",
  "key",
  "keyPassword",
  "sudoPassword",
] as const;

/** A copy without references, so the server uses the ones it has saved. */
export function withoutSecretRefs<
  T extends Partial<Record<(typeof SECRET_FIELDS)[number], unknown>>,
>(config: T): T {
  if (!hasSecretRef(...SECRET_FIELDS.map((f) => config[f]))) return config;
  const out = { ...config };
  for (const field of SECRET_FIELDS) {
    if (isSecretRef(out[field])) delete out[field];
  }
  return out;
}
