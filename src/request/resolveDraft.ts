import {
  collectDraftUnresolved,
  interpolateText,
  unresolvedVarError,
  type EnvVar,
} from "./vars";
import type { HttpAuth, HttpDraft, KvRow, SocketDraft } from "./types";

function interpolateRows(rows: KvRow[], vars: EnvVar[]): KvRow[] {
  return rows.map((row) => ({
    ...row,
    key: interpolateText(row.key, vars),
    value: interpolateText(row.value, vars),
  }));
}

function interpolateAuth(auth: HttpAuth, vars: EnvVar[]): HttpAuth {
  return {
    ...auth,
    token: interpolateText(auth.token, vars),
    username: interpolateText(auth.username, vars),
    password: interpolateText(auth.password, vars),
    apiKeyName: interpolateText(auth.apiKeyName, vars),
    apiKeyValue: interpolateText(auth.apiKeyValue, vars),
  };
}

function kvStrings(rows: KvRow[]): string[] {
  return rows.flatMap((row) => [row.key, row.value]);
}

export function resolveHttpDraft(
  draft: HttpDraft,
  vars: EnvVar[],
): { ok: true; draft: HttpDraft } | { ok: false; error: string } {
  const unresolved = collectDraftUnresolved(
    [
      draft.url,
      ...kvStrings(draft.params),
      ...kvStrings(draft.headers),
      draft.body,
      ...kvStrings(draft.urlencoded),
      ...kvStrings(draft.form),
      draft.auth.token,
      draft.auth.username,
      draft.auth.password,
      draft.auth.apiKeyName,
      draft.auth.apiKeyValue,
    ],
    vars,
  );
  if (unresolved.length) {
    return { ok: false, error: unresolvedVarError(unresolved) };
  }
  return {
    ok: true,
    draft: {
      ...draft,
      url: interpolateText(draft.url, vars),
      params: interpolateRows(draft.params, vars),
      headers: interpolateRows(draft.headers, vars),
      body: interpolateText(draft.body, vars),
      urlencoded: interpolateRows(draft.urlencoded, vars),
      form: interpolateRows(draft.form, vars),
      auth: interpolateAuth(draft.auth, vars),
    },
  };
}

export function resolveSocketDraft(
  draft: SocketDraft,
  vars: EnvVar[],
): { ok: true; draft: SocketDraft } | { ok: false; error: string } {
  const unresolved = collectDraftUnresolved(
    [
      draft.url,
      ...kvStrings(draft.params),
      ...kvStrings(draft.headers),
      draft.message,
      draft.subprotocols,
    ],
    vars,
  );
  if (unresolved.length) {
    return { ok: false, error: unresolvedVarError(unresolved) };
  }
  return {
    ok: true,
    draft: {
      ...draft,
      url: interpolateText(draft.url, vars),
      params: interpolateRows(draft.params, vars),
      headers: interpolateRows(draft.headers, vars),
      message: interpolateText(draft.message, vars),
      subprotocols: interpolateText(draft.subprotocols, vars),
    },
  };
}
