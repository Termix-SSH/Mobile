import {
  hostOs,
  loadHostOs,
  osLogoId,
  rememberHostOs,
  resetHostOs,
} from "@/core/hosts/host-os";
import { resetStorage } from "../../helpers/http";

beforeEach(async () => {
  await resetStorage();
  resetHostOs();
});

test("remembers the OS per account and host, across restarts", async () => {
  await rememberHostOs("a", 1, "  Ubuntu 24.04 ");
  await rememberHostOs("b", 1, "Debian 13");
  expect(hostOs("a", 1)).toBe("Ubuntu 24.04");
  expect(hostOs("b", 1)).toBe("Debian 13");
  resetHostOs();
  expect(hostOs("a", 1)).toBeNull();
  await loadHostOs();
  expect(hostOs("a", 1)).toBe("Ubuntu 24.04");
});

test("ignores anything that is not a name", async () => {
  await rememberHostOs("a", 1, undefined);
  await rememberHostOs("a", 2, "   ");
  await rememberHostOs("a", 3, 5);
  expect(hostOs("a", 1)).toBeNull();
  expect(hostOs("a", 2)).toBeNull();
  expect(hostOs("a", 3)).toBeNull();
});

test("the closer distro wins over its base", () => {
  expect(osLogoId("Pop!_OS 22.04 (Ubuntu)")).toBe("popos");
  expect(osLogoId("Proxmox VE (Debian 13)")).toBe("proxmox");
  expect(osLogoId("Raspbian GNU/Linux")).toBe("raspberrypi");
  expect(osLogoId("Arch Linux")).toBe("arch");
  expect(osLogoId("Plan 9")).toBeNull();
  expect(osLogoId(null)).toBeNull();
});
