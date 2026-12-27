import { retry } from "../../store/capture/proc";

test("retry gives the first result that works", () => {
  const action = jest
    .fn()
    .mockImplementationOnce(() => {
      throw new Error("slow");
    })
    .mockReturnValue("open");
  expect(retry(3, action, 0)).toBe("open");
  expect(action).toHaveBeenCalledTimes(2);
});

test("retry throws the last error when nothing works", () => {
  const action = jest.fn(() => {
    throw new Error("stuck");
  });
  expect(() => retry(3, action, 0)).toThrow("stuck");
  expect(action).toHaveBeenCalledTimes(3);
});
