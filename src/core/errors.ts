import { t } from "@/i18n";

/**
 * One error type for the whole app. API calls, transports and features throw
 * this, and the UI shows `toUserMessage(error)`.
 */
export type AppErrorCode =
  | "NETWORK_ERROR"
  | "AUTH_REQUIRED"
  | "ACCESS_DENIED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "SERVER_ERROR"
  | "UNSUPPORTED_ENDPOINT"
  | "FEATURE_DISABLED"
  | "NO_SERVER"
  | "TRANSPORT_UNAVAILABLE"
  | "UNKNOWN_ERROR";

export class AppError extends Error {
  constructor(
    message: string,
    public code: AppErrorCode | (string & {}) = "UNKNOWN_ERROR",
    public status?: number,
    public cause?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

/** Text for a toast or an error line, the server's own words when it sent some. */
export function toUserMessage(
  error: unknown,
  fallback = t("core.errors.somethingWentWrong"),
): string {
  if (typeof error === "string") return error || fallback;
  if (!(error instanceof Error)) return fallback;
  // Straight from axios, it only says "Request failed with status code 409".
  const { response } = error as { response?: { data?: { error?: unknown } } };
  if (response) {
    const said = response.data?.error;
    return typeof said === "string" && said ? said : fallback;
  }
  return error.message || fallback;
}
