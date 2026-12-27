import type { ByteSource } from "../../../scripts/recording-player/byte-source";

export const bytesOf = (text: string) => new TextEncoder().encode(text);

export const sourceOf = (text: string): ByteSource => {
  const bytes = bytesOf(text);
  return {
    size: bytes.length,
    read: async (start, end) => bytes.slice(start, end),
  };
};

/** One instruction the way a desktop recording holds it. */
export const instruction = (...elements: (string | number)[]) =>
  `${elements.map((each) => `${[...String(each)].length}.${each}`).join(",")};`;

export const cast = (...rows: [number, string, string][]) =>
  [{ version: 2, width: 80, height: 24 }, ...rows]
    .map((row) => JSON.stringify(row))
    .join("\n") + "\n";
