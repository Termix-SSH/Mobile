import { cleanName, isRunning, stateLabel } from "@/features/docker/container";
import type { DockerContainer } from "@/types";

const box = (state: string, status = "") =>
  ({ id: "1", name: "/web", state, status }) as DockerContainer;

test("a container says its state in plain words", () => {
  expect(stateLabel(box("running"))).toBe("running");
  expect(stateLabel(box("", "Up 3 hours"))).toBe("running");
  expect(stateLabel(box("exited", "Exited (0)"))).toBe("stopped");
  expect(stateLabel(box(""))).toBe("stopped");
  expect(stateLabel(box("paused"))).toBe("paused");
  expect(stateLabel(box("restarting"))).toBe("restarting");
});

test("only a running container counts as up, and names lose the slash", () => {
  expect(isRunning(box("paused"))).toBe(false);
  expect(cleanName("/web")).toBe("web");
});
