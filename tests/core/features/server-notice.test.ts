import {
  noticeServerOnly,
  resetServerNotices,
} from "@/core/features/server-notice";
import { toast } from "@/utils/toast";

jest.mock("@/utils/toast", () => ({ toast: { info: jest.fn() } }));

test("says once per host and account that the server connects", () => {
  resetServerNotices();
  const reason = { title: "OPKSSH", message: "" };
  noticeServerOnly("a", { id: 1 }, undefined);
  noticeServerOnly("a", { id: 1 }, reason);
  noticeServerOnly("a", { id: 1 }, reason);
  noticeServerOnly("a", { id: 2 }, reason);
  noticeServerOnly("b", { id: 1 }, reason);
  expect(toast.info).toHaveBeenCalledTimes(3);
  expect(toast.info).toHaveBeenCalledWith(
    "Connecting through the server",
    expect.stringMatching(/^OPKSSH only works from there/),
  );
});
