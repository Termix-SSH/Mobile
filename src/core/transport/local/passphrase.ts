/**
 * Passphrases for locked SSH keys that are not saved. One typed in is kept in
 * memory for this run of the app only, per key, and never written down.
 */
import { AppError } from "@/core/errors";
import { SshError } from "@/modules/termix-ssh";
import { t } from "@/i18n";

export const PASSPHRASE_NEEDED = "PASSPHRASE_NEEDED";

export interface PassphraseRequest {
  hostName: string;
  /** The last passphrase was wrong. */
  retry: boolean;
}

/** Asks the user. Resolves null when they cancel. */
export type PassphrasePrompter = (
  request: PassphraseRequest,
) => Promise<string | null>;

let prompter: PassphrasePrompter | null = null;
const typed = new Map<string, string>();
const asking = new Map<string, Promise<string | null>>();
let queue: Promise<unknown> = Promise.resolve();

/** The UI sets this once; without it a passphrase can't be asked for. */
export function setPassphrasePrompter(
  next: PassphrasePrompter | null,
): () => void {
  prompter = next;
  return () => {
    if (prompter === next) prompter = null;
  };
}

export const forgetPassphrases = () => typed.clear();

/** One sheet at a time, and one answer for everything that waits on a key. */
function ask(key: string, request: PassphraseRequest): Promise<string | null> {
  const open = asking.get(key);
  if (open) return open;
  const answer = queue.then(() => (prompter ? prompter(request) : null));
  queue = answer.catch(() => {});
  asking.set(key, answer);
  const done = () => void asking.delete(key);
  answer.then(done, done);
  return answer;
}

const isLocked = (err: unknown) =>
  err instanceof SshError &&
  (err.kind === "passphraseRequired" || err.kind === "badPassphrase");

/**
 * Runs `open`, first with a passphrase typed earlier for this key. When the
 * key is still locked and `mayAsk`, asks until one opens it.
 */
export async function withPassphrase<T>(
  key: string | undefined,
  hostName: string,
  mayAsk: boolean,
  open: (passphrase?: string) => Promise<T>,
): Promise<T> {
  let passphrase = key ? typed.get(key) : undefined;
  for (;;) {
    try {
      return await open(passphrase);
    } catch (err) {
      if (!key || !isLocked(err)) throw err;
      const known = typed.get(key);
      if (known !== undefined && known !== passphrase) {
        passphrase = known;
        continue;
      }
      typed.delete(key);
      if (!mayAsk || !prompter) throw err;
      const retry = (err as SshError).kind === "badPassphrase";
      const answer = await ask(key, { hostName, retry });
      if (answer === null) {
        throw new AppError(
          t("transport.local.passphrase.theKeyIsLocked"),
          PASSPHRASE_NEEDED,
        );
      }
      typed.set(key, answer);
      passphrase = answer;
    }
  }
}
