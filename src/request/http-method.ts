import type { HttpMethod } from "./types";

export const HTTP_METHOD_CLASS: Record<HttpMethod, string> = {
  GET: "text-leaf",
  POST: "text-fox",
  PUT: "text-fox-deep",
  PATCH: "text-fox-bright",
  DELETE: "text-destructive",
  HEAD: "text-ink-muted",
  OPTIONS: "text-ink-muted",
};
