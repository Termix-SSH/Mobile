import { formBytes } from "@/core/api/send-file";
import { utf8Decode } from "@/core/db/bytes";

test("the fields come before the file, as the server reads them", () => {
  const { contentType, body } = formBytes(
    { sessionId: "s", path: "/a", fileName: 'b".txt' },
    new Uint8Array([104, 105]),
    "xx",
  );
  expect(contentType).toBe("multipart/form-data; boundary=xx");
  const text = utf8Decode(body);
  expect(text.indexOf('name="path"')).toBeLessThan(text.indexOf("filename="));
  expect(text).toContain('filename="b_.txt"');
  expect(text.endsWith("\r\n\r\nhi\r\n--xx--\r\n")).toBe(true);
});
