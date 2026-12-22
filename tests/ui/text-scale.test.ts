import { classSize, scaledTextStyle } from "@/ui/text-scale";

describe("text scale", () => {
  it("reads the size class", () => {
    expect(classSize("text-normal text-fg")).toEqual([13, 18]);
    expect(classSize("flex-1")).toBeNull();
    expect(classSize(undefined)).toBeNull();
  });

  it("uses the last size class", () => {
    expect(classSize("text-medium text-small")).toEqual([12, 17]);
  });

  it("scales font and line height", () => {
    const large = scaledTextStyle("text-normal", 1.15)!;
    expect(large.fontSize).toBeCloseTo(15, 0);
    expect(large.lineHeight).toBeCloseTo(20.7, 1);
    const small = scaledTextStyle("text-normal", 0.9)!;
    expect(small.fontSize).toBeLessThan(13);
    expect(small.lineHeight).toBeLessThan(17);
  });

  it("leaves text alone at the default size or with no size class", () => {
    expect(scaledTextStyle("text-normal", 1)).toBeNull();
    expect(scaledTextStyle("flex-1", 1.15)).toBeNull();
  });
});
