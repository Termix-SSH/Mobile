import axios, { type AxiosError } from "axios";
import { AppError } from "@/core/errors";
import { apiLogger, authLogger, type LogContext } from "@/core/log/logger";
import { t } from "@/i18n";

export class ApiError extends AppError {
  constructor(message: string, status?: number, code?: string) {
    super(message, code ?? "UNKNOWN_ERROR", status);
    this.name = "ApiError";
  }
}

/** What error handling needs from the client that made the request. */
export interface ErrorHooks {
  /** The session is gone on this server. */
  onAuthLost(): void;
  /** A plugin answered that it is off, so the feature list is stale. */
  refreshEnabledPlugins(): Promise<void>;
}

/**
 * Pulls a `connectionLogs` array off a connect response (or an axios error's
 * response body). Session connect endpoints return these on both success and
 * failure so the UI can surface a connection log. Returns [] when absent.
 */
export function extractConnectionLogs(
  source: unknown,
): { type: string; stage?: string; message: string }[] {
  const data = axios.isAxiosError(source)
    ? (source.response?.data as any)
    : (source as any);
  const logs = data?.connectionLogs;
  return Array.isArray(logs) ? logs : [];
}

/** What each status means to a person: code, text, and how it is logged. */
const BY_STATUS: Record<number, { code: string; text: string; log: string }> = {
  403: {
    code: "ACCESS_DENIED",
    text: t("api.errors.accessDeniedYouDoNot"),
    log: "Access denied",
  },
  404: {
    code: "NOT_FOUND",
    text: t("api.errors.resourceNotFoundTheRequested"),
    log: "Not found",
  },
  409: {
    code: "CONFLICT",
    text: t("api.errors.conflictTheResourceAlreadyExists"),
    log: "Conflict",
  },
  422: {
    code: "VALIDATION_ERROR",
    text: t("api.errors.validationErrorPleaseCheckYour"),
    log: "Validation error",
  },
};

/** A 401 on one of these means the session itself is gone. */
const SESSION_URLS = ["/db/host", "/users/me", "/login", "/websocket"];

function fromAxios(
  hooks: ErrorHooks,
  error: AxiosError<any>,
  context: LogContext,
): ApiError {
  const status = error.response?.status;
  const data = error.response?.data;
  const message = data?.error || error.message;
  const url = error.config?.url || "UNKNOWN";
  const method = error.config?.method?.toUpperCase() || "UNKNOWN";
  const details: LogContext = {
    ...context,
    method,
    url,
    status,
    errorCode: data?.code,
    errorMessage: message,
  };
  const warn = (what: string, log = apiLogger) =>
    log.warn(`${what}: ${method} ${url} - ${message}`, details);

  if (status === 401) {
    if (!data || typeof data !== "object") {
      // A proxy in front of the server answered, not Termix. The session is
      // fine, so never sign out over it.
      warn("Proxy asked to sign in", authLogger);
      return new ApiError(
        t("api.errors.theProxyInFrontOf"),
        401,
        "PROXY_LOGIN",
      );
    }
    warn("Auth failed", authLogger);
    if (SESSION_URLS.some((part) => url.includes(part))) hooks.onAuthLost();
    return new ApiError(
      t("api.errors.authenticationRequiredPleaseLogIn"),
      401,
      "AUTH_REQUIRED",
    );
  }
  if (status === 503 && data?.pluginId) {
    warn("Feature disabled");
    void hooks.refreshEnabledPlugins();
    return new ApiError(
      t("api.errors.thisFeatureIsTurnedOff"),
      503,
      "FEATURE_DISABLED",
    );
  }
  if (status === 404 && data?.code === "UNSUPPORTED_ENDPOINT") {
    warn("Unsupported endpoint");
    return new ApiError(
      t("api.errors.thisServerDoesNotSupport"),
      404,
      "UNSUPPORTED_ENDPOINT",
    );
  }
  const known = status ? BY_STATUS[status] : undefined;
  if (known) {
    warn(known.log);
    // The server's own words for a 422, like a size limit, when it sent some.
    const text = (status === 422 && data?.error) || known.text;
    return new ApiError(text, status, known.code);
  }

  apiLogger.error(`Failed: ${method} ${url} - ${message}`, error, details);
  if (status && status >= 500) {
    return new ApiError(
      t("api.errors.serverErrorOccurredPleaseTry"),
      status,
      "SERVER_ERROR",
    );
  }
  // What axios says when the request never got an answer.
  if (message === "Network Error") {
    return new ApiError(
      t("api.errors.networkErrorPleaseCheckYour"),
      undefined,
      "NETWORK_ERROR",
    );
  }
  return new ApiError(
    message ||
      t("api.errors.failedTo", { operation: String(context.errorOperation) }),
    status,
    data?.code,
  );
}

export function handleApiError(
  hooks: ErrorHooks,
  error: unknown,
  operation: string,
): never {
  const context: LogContext = {
    operation: "error_handling",
    errorOperation: operation,
  };
  if (axios.isAxiosError(error)) throw fromAxios(hooks, error, context);
  if (error instanceof AppError) throw error;

  const errorMessage =
    error instanceof Error ? error.message : t("api.errors.unknownError");
  apiLogger.error(
    `Unexpected error during ${operation}: ${errorMessage}`,
    error,
    context,
  );
  throw new ApiError(
    t("api.errors.unexpectedErrorDuring", { operation, errorMessage }),
    undefined,
    "UNKNOWN_ERROR",
  );
}
