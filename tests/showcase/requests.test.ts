import { onShowcaseRequest, requestShowcase } from "@/showcase/requests";

test("a request reaches only its own listeners, until they leave", () => {
  const menu = jest.fn();
  const list = jest.fn();
  const off = onShowcaseRequest("menu", menu);
  onShowcaseRequest("sideList", list);
  requestShowcase("menu", "a");
  off();
  requestShowcase("menu", "b");
  expect(menu.mock.calls).toEqual([["a"]]);
  expect(list).not.toHaveBeenCalled();
});
