import { beforeEach, describe, expect, it } from "vitest";
import {
  captureResponseCookies,
  cookieHeaderForUrl,
  cookiesFromResponse,
  loadCookies,
  parseSetCookie,
} from "./cookies";

describe("cookie jar", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("parses Set-Cookie and matches later requests", () => {
    const parsed = parseSetCookie(
      "sid=abc; Path=/; HttpOnly",
      "https://api.example.com/login",
    );
    expect(parsed?.name).toBe("sid");
    expect(parsed?.value).toBe("abc");

    captureResponseCookies("https://api.example.com/login", [
      { name: "set-cookie", value: "sid=abc; Path=/" },
    ]);
    expect(cookieHeaderForUrl("https://api.example.com/tasks")).toBe("sid=abc");
    expect(loadCookies()).toHaveLength(1);
    expect(
      cookiesFromResponse("https://api.example.com/login", [
        { name: "Set-Cookie", value: "theme=dark; Path=/" },
      ]),
    ).toHaveLength(1);
  });
});
