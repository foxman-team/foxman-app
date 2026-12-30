import { describe, expect, it } from "vitest";
import {
  encodeUrlencoded,
  requestBodyText,
  validateHttpBody,
  withBodyContentType,
} from "./body";
import { createKvRow } from "./kv";
import { DEFAULT_HTTP_DRAFT } from "./store";

describe("http body helpers", () => {
  it("encodes urlencoded rows and skips disabled keys", () => {
    const encoded = encodeUrlencoded({
      ...DEFAULT_HTTP_DRAFT,
      urlencoded: [
        createKvRow({ key: "name", value: "Ada Lovelace" }),
        createKvRow({ enabled: false, key: "skip", value: "1" }),
      ],
    });
    expect(encoded).toBe("name=Ada%20Lovelace");
  });

  it("rejects invalid JSON and sets content types", () => {
    expect(
      validateHttpBody({ ...DEFAULT_HTTP_DRAFT, bodyMode: "json", body: "{" }),
    ).toBe("Enter valid JSON.");
    expect(
      withBodyContentType([], "urlencoded").some(
        (item) => item.value === "application/x-www-form-urlencoded",
      ),
    ).toBe(true);
    expect(
      requestBodyText({
        ...DEFAULT_HTTP_DRAFT,
        bodyMode: "urlencoded",
        urlencoded: [createKvRow({ key: "q", value: "1" })],
      }),
    ).toBe("q=1");
  });
});
