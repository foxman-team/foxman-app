"use client";

import { IconCopy } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";
import { copyText } from "@/request/clipboard";
import { cookiesFromResponse } from "@/request/cookies";
import {
  formatBytes,
  formatDuration,
  prettyBody,
  statusTone,
} from "@/request/format";
import type { HttpResponse } from "@/request/types";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";

type HttpResponsePanelProps = {
  sending: boolean;
  requestError: string;
  response: HttpResponse | null;
  requestUrl: string;
};

export function HttpResponsePanel({
  sending,
  requestError,
  response,
  requestUrl,
}: HttpResponsePanelProps) {
  const [pretty, setPretty] = useState(true);
  const [query, setQuery] = useState("");
  const cookies = response
    ? cookiesFromResponse(requestUrl, response.headers)
    : [];
  const bodyText = response
    ? pretty
      ? prettyBody(response.body)
      : response.body
    : "";
  const visibleBody = useMemo(() => {
    if (!query.trim()) return bodyText;
    return bodyText
      .split("\n")
      .filter((line) => line.toLowerCase().includes(query.trim().toLowerCase()))
      .join("\n");
  }, [bodyText, query]);

  async function copy(value: string, label: string) {
    try {
      await copyText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}.`);
    }
  }

  return (
    <section className="flex min-h-[14rem] min-w-0 flex-1 flex-col rounded-lg border border-line bg-surface p-3 shadow-(--panel-shadow)">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="m-0 text-sm font-semibold text-ink">Response</h2>
        {response ? (
          <>
            <span
              className={cn(
                "rounded-sm px-1.5 py-0.5 font-mono text-xs font-bold",
                statusTone(response.status) === "success" &&
                  "bg-success/12 text-success",
                statusTone(response.status) === "redirect" &&
                  "bg-fox/12 text-fox",
                statusTone(response.status) === "error" &&
                  "bg-destructive/12 text-destructive",
              )}
            >
              {response.status} {response.statusText}
            </span>
            <span className="text-xs text-ink-muted">
              {formatDuration(response.durationMs)}
            </span>
            <span className="text-xs text-ink-muted">
              {formatBytes(response.sizeBytes)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => void copy(response.body, "Response")}
            >
              <IconCopy size={16} stroke={1.75} aria-hidden />
              Copy
            </Button>
          </>
        ) : sending ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
            <Spinner size={14} />
            Waiting for the response…
          </span>
        ) : (
          <span className="text-xs text-ink-muted">
            Send a request to see status, timing, headers, and body.
          </span>
        )}
      </div>
      {requestError ? (
        <p className="m-0 text-sm text-destructive" role="alert">
          {requestError}
        </p>
      ) : null}
      {!response && !sending && !requestError ? (
        <div className="flex min-h-32 flex-1 items-center justify-center rounded-md border border-dashed border-line px-4 text-center text-sm text-ink-muted">
          The response body, headers, and cookies will show here.
        </div>
      ) : null}
      {response ? (
        <Tabs defaultValue="body" className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <TabsList>
              <TabsTrigger value="body">Body</TabsTrigger>
              <TabsTrigger value="headers">
                Headers{response.headers.length ? ` ${response.headers.length}` : ""}
              </TabsTrigger>
              <TabsTrigger value="cookies">
                Cookies{cookies.length ? ` ${cookies.length}` : ""}
              </TabsTrigger>
            </TabsList>
            <div className="ml-auto flex items-center gap-1">
              <Button
                type="button"
                variant={pretty ? "outline" : "ghost"}
                size="sm"
                onClick={() => setPretty(true)}
              >
                Pretty
              </Button>
              <Button
                type="button"
                variant={!pretty ? "outline" : "ghost"}
                size="sm"
                onClick={() => setPretty(false)}
              >
                Raw
              </Button>
            </div>
          </div>
          <TabsContent value="body" className="flex min-h-0 flex-1 flex-col pt-3">
            {response.truncated ? (
              <p className="mt-0 mb-2 text-xs text-ink-muted">
                Body truncated to 2 MB.
              </p>
            ) : null}
            <Input
              value={query}
              placeholder="Search body"
              aria-label="Search response body"
              className="mb-2"
              onChange={(event) => setQuery(event.target.value)}
            />
            <pre className="m-0 min-h-32 flex-1 overflow-auto rounded-md border border-line bg-[var(--field-bg)] p-3 font-mono text-[0.78rem] leading-relaxed whitespace-pre-wrap text-ink">
              {visibleBody || (query ? "No matching lines" : "Empty body")}
            </pre>
          </TabsContent>
          <TabsContent value="headers" className="pt-3">
            <dl className="m-0 grid gap-1.5">
              {response.headers.map((header) => (
                <div
                  key={`${header.name}:${header.value}`}
                  className="grid grid-cols-[minmax(8rem,12rem)_1fr] gap-2 text-[0.78rem]"
                >
                  <dt className="font-semibold text-ink">{header.name}</dt>
                  <dd className="m-0 break-all text-ink-muted">{header.value}</dd>
                </div>
              ))}
            </dl>
          </TabsContent>
          <TabsContent value="cookies" className="pt-3">
            {cookies.length === 0 ? (
              <p className="m-0 text-sm text-ink-muted">No cookies in this response.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[0.78rem]">
                {cookies.map((cookie) => (
                  <li key={cookie.id} className="rounded-md border border-line px-2 py-1.5">
                    <span className="font-semibold text-ink">
                      {cookie.name}={cookie.value}
                    </span>
                    <span className="ml-2 text-ink-muted">
                      {cookie.domain}
                      {cookie.path}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      ) : null}
    </section>
  );
}
