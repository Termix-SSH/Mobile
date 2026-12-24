import { SHELL_CWD_COMMAND } from "@/core/transport/local/shell-cwd";

test("the command runs under sh", () => {
  expect(SHELL_CWD_COMMAND.startsWith("sh -c '")).toBe(true);
});
