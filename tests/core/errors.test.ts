import axios from "axios";
import { AppError, toUserMessage } from "@/core/errors";
import {
  ApiError,
  extractConnectionLogs,
  handleApiError,
} from "@/core/api/errors";

function httpError(status: number, data: unknown, url = "/thing") {
  return new axios.AxiosError(
    "HTTP",
    "ERR",
    { url, headers: {} } as any,
    null,
    {
      status,
      data,
      statusText: "",
      headers: {},
      config: {} as any,
    },
  );
}

const hooks = () => ({
  onAuthLost: jest.fn(),
  refreshEnabledPlugins: jest.fn(async () => {}),
});

test("API errors are app errors with a code and status", () => {
  const e = new ApiError("Nope", 404, "NOT_FOUND");
  expect(e).toBeInstanceOf(AppError);
  expect([e.code, e.status, toUserMessage(e)]).toEqual([
    "NOT_FOUND",
    404,
    "Nope",
  ]);
});

test("toUserMessage falls back for things that are not errors", () => {
  expect(toUserMessage(new AppError("Shown"))).toBe("Shown");
  expect(toUserMessage(new Error("Plain"))).toBe("Plain");
  expect(toUserMessage(undefined, "Fallback")).toBe("Fallback");
});

test("toUserMessage prefers the server's words over what axios says", () => {
  expect(toUserMessage(httpError(409, { error: "Name taken" }), "No")).toBe(
    "Name taken",
  );
  expect(toUserMessage(httpError(500, "<html>"), "No")).toBe("No");
  expect(toUserMessage(new Error("The key changed"), "No")).toBe(
    "The key changed",
  );
});

test("a 401 on a critical endpoint ends the session, others do not", () => {
  const h = hooks();
  expect(() => handleApiError(h, httpError(401, {}, "/users/me"), "x")).toThrow(
    ApiError,
  );
  expect(h.onAuthLost).toHaveBeenCalledTimes(1);
  expect(() => handleApiError(h, httpError(401, {}, "/snippets"), "x")).toThrow(
    "Authentication required",
  );
  expect(h.onAuthLost).toHaveBeenCalledTimes(1);
});

test("a proxy login page on a 401 never ends the session", () => {
  const h = hooks();
  expect(() =>
    handleApiError(h, httpError(401, "<html>sign in</html>", "/users/me"), "x"),
  ).toThrow(expect.objectContaining({ code: "PROXY_LOGIN" }));
  expect(h.onAuthLost).not.toHaveBeenCalled();
});

test("a plugin that is off refreshes the feature list", () => {
  const h = hooks();
  try {
    handleApiError(h, httpError(503, { pluginId: "docker" }), "x");
  } catch (e) {
    expect((e as ApiError).code).toBe("FEATURE_DISABLED");
  }
  expect(h.refreshEnabledPlugins).toHaveBeenCalled();
});

test("app errors pass through unchanged", () => {
  const original = new AppError("Already handled", "NO_SERVER");
  expect(() => handleApiError(hooks(), original, "x")).toThrow(original);
});

test("connection logs are read from responses and errors", () => {
  const logs = [{ type: "info", message: "Connecting" }];
  expect(extractConnectionLogs({ connectionLogs: logs })).toEqual(logs);
  expect(
    extractConnectionLogs(httpError(500, { connectionLogs: logs })),
  ).toEqual(logs);
  expect(extractConnectionLogs(null)).toEqual([]);
});

test("a request without an answer says to check the connection", () => {
  const noAnswer = (message: string) =>
    new axios.AxiosError(message, "ERR_NETWORK", {
      url: "/thing",
      headers: {},
    } as any);
  expect(() => handleApiError(hooks(), noAnswer("Network Error"), "x")).toThrow(
    expect.objectContaining({
      code: "NETWORK_ERROR",
      message: "Network error. Please check your connection and try again.",
    }),
  );
  // The native network layer says more than that, so its words stay.
  expect(() =>
    handleApiError(hooks(), noAnswer("The server's key changed"), "x"),
  ).toThrow("The server's key changed");
});

test("a known status gets its own text, a 422 the server's words", () => {
  const thrown = (status: number, data: unknown) => {
    try {
      handleApiError(hooks(), httpError(status, data), "x");
    } catch (e) {
      return [(e as ApiError).code, (e as ApiError).status];
    }
  };
  expect(thrown(403, {})).toEqual(["ACCESS_DENIED", 403]);
  expect(thrown(404, {})).toEqual(["NOT_FOUND", 404]);
  expect(thrown(409, {})).toEqual(["CONFLICT", 409]);
  expect(thrown(502, {})).toEqual(["SERVER_ERROR", 502]);
  expect(() =>
    handleApiError(hooks(), httpError(422, { error: "Too big" }), "x"),
  ).toThrow("Too big");
});
