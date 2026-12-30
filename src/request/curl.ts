import { applyHttpAuth } from "./auth";
import { formParts, requestBodyText, withBodyContentType } from "./body";
import { createKvRow, enabledPairs, ensureTrailingKvRow } from "./kv";
import type { HttpDraft, HttpMethod } from "./types";
import { HTTP_METHODS } from "./types";
import { applyQueryParams } from "./url";
import { DEFAULT_HTTP_DRAFT } from "./store";

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

export function draftToCurl(draft: HttpDraft): string {
  const authed = applyHttpAuth(draft);
  const url = applyQueryParams(draft.url, authed.params);
  const headers = withBodyContentType(enabledPairs(authed.headers), draft.bodyMode);
  const parts = [`curl`, `-X`, draft.method, shellQuote(url)];
  if (!draft.settings.followRedirects) parts.push(`--max-redirs`, `0`);
  if (!draft.settings.validateSsl) parts.push(`-k`);
  parts.push(`--max-time`, String(Math.max(1, Math.round(draft.settings.timeoutMs / 1000))));

  for (const header of headers) {
    parts.push(`-H`, shellQuote(`${header.name}: ${header.value}`));
  }

  if (draft.bodyMode === "form") {
    for (const part of formParts(draft)) {
      parts.push(`-F`, shellQuote(`${part.name}=${part.value}`));
    }
  } else {
    const body = requestBodyText(draft);
    if (body) parts.push(`--data-raw`, shellQuote(body));
  }

  return parts.join(" ");
}

function tokenizeCurl(command: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < command.length; i += 1) {
    const char = command[i]!;
    if (quote) {
      if (char === quote) {
        quote = null;
      } else if (char === "\\" && quote === '"' && i + 1 < command.length) {
        current += command[i + 1];
        i += 1;
      } else {
        current += char;
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      continue;
    }
    if (/\s/.test(char)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
      continue;
    }
    current += char;
  }
  if (current) tokens.push(current);
  return tokens;
}

export function parseCurl(command: string): HttpDraft {
  const tokens = tokenizeCurl(command.trim().replace(/^\$\s*/, ""));
  if (!tokens.length || tokens[0] !== "curl") {
    throw new Error("Paste a curl command that starts with curl.");
  }

  const draft: HttpDraft = structuredClone(DEFAULT_HTTP_DRAFT);
  draft.headers = [];
  draft.params = [];
  let method: HttpMethod | null = null;
  let url = "";
  const data: string[] = [];
  const form: { key: string; value: string }[] = [];

  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i]!;
    const next = tokens[i + 1];
    if (token === "-X" || token === "--request") {
      const value = (next ?? "").toUpperCase();
      if (HTTP_METHODS.includes(value as HttpMethod)) method = value as HttpMethod;
      i += 1;
      continue;
    }
    if (token === "-H" || token === "--header") {
      const header = next ?? "";
      const split = header.indexOf(":");
      if (split > 0) {
        draft.headers.push(
          createKvRow({
            key: header.slice(0, split).trim(),
            value: header.slice(split + 1).trim(),
          }),
        );
      }
      i += 1;
      continue;
    }
    if (
      token === "-d" ||
      token === "--data" ||
      token === "--data-raw" ||
      token === "--data-binary" ||
      token === "--data-ascii"
    ) {
      data.push(next ?? "");
      i += 1;
      continue;
    }
    if (token === "-F" || token === "--form") {
      const field = next ?? "";
      const split = field.indexOf("=");
      if (split > 0) {
        form.push({ key: field.slice(0, split), value: field.slice(split + 1) });
      }
      i += 1;
      continue;
    }
    if (token === "-k" || token === "--insecure") {
      draft.settings.validateSsl = false;
      continue;
    }
    if (token === "-L" || token === "--location") {
      draft.settings.followRedirects = true;
      continue;
    }
    if (token.startsWith("-")) continue;
    if (!url) url = token;
  }

  if (!url) throw new Error("The curl command is missing a URL.");
  try {
    const parsed = new URL(url);
    draft.url = `${parsed.origin}${parsed.pathname}`;
    parsed.searchParams.forEach((value, key) => {
      draft.params.push(createKvRow({ key, value }));
    });
  } catch {
    draft.url = url;
  }

  if (form.length) {
    draft.method = method ?? "POST";
    draft.bodyMode = "form";
    draft.form = form.map((item) => createKvRow(item));
  } else if (data.length) {
    draft.method = method ?? "POST";
    const body = data.join("&");
    draft.body = body;
    const contentType = draft.headers.find(
      (row) => row.key.toLowerCase() === "content-type",
    )?.value;
    if (contentType?.includes("application/x-www-form-urlencoded")) {
      draft.bodyMode = "urlencoded";
      draft.urlencoded = body.split("&").map((pair) => {
        const [key, ...rest] = pair.split("=");
        return createKvRow({
          key: decodeURIComponent(key ?? ""),
          value: decodeURIComponent(rest.join("=")),
        });
      });
    } else if (contentType?.includes("json") || body.trim().startsWith("{") || body.trim().startsWith("[")) {
      draft.bodyMode = "json";
    } else {
      draft.bodyMode = "text";
    }
  } else {
    draft.method = method ?? "GET";
  }

  draft.headers = ensureTrailingKvRow(draft.headers);
  draft.params = ensureTrailingKvRow(draft.params);
  draft.form = ensureTrailingKvRow(draft.form);
  draft.urlencoded = ensureTrailingKvRow(draft.urlencoded);
  return draft;
}
