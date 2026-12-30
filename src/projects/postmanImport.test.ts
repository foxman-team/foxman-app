import { describe, expect, it } from "vitest";
import {
  appendImportedTree,
  isPostmanV21Schema,
  parsePostmanJson,
  POSTMAN_V21_SCHEMA,
} from "./postmanImport";

const v21 = {
  info: {
    name: "Billing",
    description: "Invoices",
    schema: POSTMAN_V21_SCHEMA,
  },
  auth: {
    type: "bearer",
    bearer: [{ key: "token", value: "{{token}}" }],
  },
  variable: [
    { key: "baseUrl", value: "https://api.example.com" },
    { key: "token", value: "secret", disabled: true },
  ],
  item: [
    {
      name: "Auth",
      item: [
        {
          name: "Login",
          request: {
            method: "POST",
            header: [{ key: "Content-Type", value: "application/json" }],
            body: {
              mode: "raw",
              raw: '{"user":"a"}',
              options: { raw: { language: "json" } },
            },
            url: {
              raw: "{{baseUrl}}/login?next=home",
              query: [{ key: "next", value: "home" }],
            },
            auth: { type: "inherit" },
          },
        },
      ],
    },
    {
      name: "Health",
      request: {
        method: "GET",
        url: "{{baseUrl}}/health",
        auth: { type: "noauth" },
      },
    },
    {
      name: "Echo",
      request: {
        url: "wss://{{host}}/socket",
        header: [{ key: "X-Trace", value: "1" }],
      },
    },
  ],
};

describe("postman import", () => {
  it("accepts Collection v2.1 schema URLs and v2.1.x markers", () => {
    expect(isPostmanV21Schema(POSTMAN_V21_SCHEMA)).toBe(true);
    expect(
      isPostmanV21Schema(
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
      ),
    ).toBe(true);
    expect(
      isPostmanV21Schema(
        "https://schema.postman.com/json/collection/v2.1.0/collection.json",
      ),
    ).toBe(true);
  });

  it("rejects Collection v1 and v2.0", () => {
    expect(
      parsePostmanJson(
        JSON.stringify({
          id: "1",
          name: "Old",
          requests: [{ name: "Ping", url: "https://example.com" }],
        }),
      ),
    ).toEqual({
      ok: false,
      error:
        "Foxman only imports Postman Collection v2.1 JSON. Collection v1 and v2.0 are not supported.",
    });
    expect(
      parsePostmanJson(
        JSON.stringify({
          info: {
            name: "Old v2",
            schema:
              "https://schema.getpostman.com/json/collection/v2.0.0/collection.json",
          },
          item: [],
        }),
      ).ok,
    ).toBe(false);
  });

  it("maps nested folders, HTTP fields, collection vars, and websockets", () => {
    const parsed = parsePostmanJson(JSON.stringify(v21));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.value.kind !== "collection") return;
    expect(parsed.value.name).toBe("Billing");
    expect(parsed.value.tree[0]?.kind).toBe("folder");
    const folder = parsed.value.tree[0];
    expect(folder?.kind === "folder" ? folder.children[0]?.name : "").toBe(
      "Login",
    );
    const login =
      folder?.kind === "folder" && folder.children[0]?.kind === "http"
        ? folder.children[0]
        : null;
    expect(login?.draft.method).toBe("POST");
    expect(login?.draft.url).toBe("{{baseUrl}}/login");
    expect(login?.draft.bodyMode).toBe("json");
    expect(login?.draft.auth.type).toBe("bearer");
    expect(login?.draft.auth.token).toBe("{{token}}");
    const health = parsed.value.tree[1];
    expect(health?.kind === "http" ? health.draft.auth.type : "").toBe("none");
    expect(parsed.value.tree[2]?.kind).toBe("socket");
    expect(parsed.value.env.find((row) => row.key === "token")?.enabled).toBe(
      false,
    );
  });

  it("imports urlencoded, form, apikey, basic, and unsupported bodies as text", () => {
    const parsed = parsePostmanJson(
      JSON.stringify({
        info: { name: "Modes", schema: POSTMAN_V21_SCHEMA },
        item: [
          {
            name: "Form",
            request: {
              method: "POST",
              url: "https://example.com/form",
              auth: {
                type: "apikey",
                apikey: [
                  { key: "key", value: "X-Key" },
                  { key: "value", value: "abc" },
                  { key: "in", value: "query" },
                ],
              },
              body: {
                mode: "urlencoded",
                urlencoded: [{ key: "a", value: "1" }],
              },
            },
          },
          {
            name: "Upload",
            request: {
              method: "PUT",
              url: "https://example.com/upload",
              auth: {
                type: "basic",
                basic: [
                  { key: "username", value: "u" },
                  { key: "password", value: "p" },
                ],
              },
              body: {
                mode: "formdata",
                formdata: [
                  { key: "note", value: "hi", type: "text" },
                  { key: "file", type: "file", src: "notes.txt" },
                ],
              },
            },
          },
          {
            name: "Gql",
            request: {
              method: "POST",
              url: "https://example.com/gql",
              body: {
                mode: "graphql",
                graphql: { query: "{ ping }", variables: {} },
              },
            },
          },
        ],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.value.kind !== "collection") return;
    const form = parsed.value.tree[0];
    expect(form?.kind === "http" ? form.draft.bodyMode : "").toBe("urlencoded");
    expect(form?.kind === "http" ? form.draft.auth.apiKeyIn : "").toBe("query");
    const upload = parsed.value.tree[1];
    expect(upload?.kind === "http" ? upload.draft.bodyMode : "").toBe("form");
    expect(upload?.kind === "http" ? upload.draft.auth.type : "").toBe("basic");
    const gql = parsed.value.tree[2];
    expect(gql?.kind === "http" ? gql.draft.bodyMode : "").toBe("text");
    expect(gql?.kind === "http" ? gql.draft.body : "").toContain("ping");
  });

  it("accepts a current environment export", () => {
    const parsed = parsePostmanJson(
      JSON.stringify({
        name: "Staging",
        values: [
          { key: "baseUrl", value: "https://staging.example.com", enabled: true },
          { key: "token", value: "x", enabled: false },
        ],
        _postman_variable_scope: "environment",
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.kind).toBe("environment");
    expect(parsed.value.env.find((row) => row.key === "token")?.enabled).toBe(
      false,
    );
  });

  it("rejects empty, invalid, and unknown JSON", () => {
    expect(parsePostmanJson("").ok).toBe(false);
    expect(parsePostmanJson("{").ok).toBe(false);
    expect(parsePostmanJson("[]").ok).toBe(false);
    expect(parsePostmanJson(JSON.stringify({ hello: true })).ok).toBe(false);
  });

  it("renames imported root items that collide with existing siblings", () => {
    const next = appendImportedTree(
      [{ id: "h1", kind: "http", name: "Health", draft: {} as never }],
      [{ id: "h2", kind: "http", name: "Health", draft: {} as never }],
    );
    expect(next.map((node) => node.name)).toEqual(["Health", "Health copy"]);
  });
});
