"use client";

import { IconDownload, IconX } from "@tabler/icons-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { DialogIcon } from "@/components/dialog-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FORM_STACK_CLASS, fieldControlProps } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import {
  parsePostmanJson,
  type PostmanImportSuccess,
} from "@/projects/postmanImport";
import type { SaveResult } from "@/projects/types";

type PostmanImportDialogProps = {
  open: boolean;
  intoProject?: boolean;
  onClose: () => void;
  onImport: (parsed: PostmanImportSuccess) => SaveResult;
};

export function PostmanImportDialog({
  open,
  intoProject = false,
  onClose,
  onImport,
}: PostmanImportDialogProps) {
  const [json, setJson] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const jsonRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setJson("");
    setError("");
    setSubmitting(false);
    const id = window.setTimeout(() => jsonRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const parsed = parsePostmanJson(json);
    if (!parsed.ok) {
      setError(parsed.error);
      jsonRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const result = onImport(parsed.value);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      window.setTimeout(() => onClose(), 0);
    } finally {
      setSubmitting(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      setJson(text);
      if (error) setError("");
    } catch {
      setError("Could not read that file.");
    }
  }

  const title = intoProject ? "Import Postman JSON" : "Import Postman collection";
  const lede = intoProject
    ? "Paste a Collection v2.1 export to add folders and requests, or an environment export to merge variables."
    : "Create a project from a Postman Collection v2.1 export, or from an environment export.";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !submitting) onClose();
      }}
    >
      <DialogContent size="settings" aria-busy={submitting || undefined}>
        <DialogHeader>
          <DialogIcon>
            <IconDownload size={22} stroke={1.75} aria-hidden />
          </DialogIcon>
          <div>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{lede}</DialogDescription>
          </div>
        </DialogHeader>

        <form
          className={FORM_STACK_CLASS}
          onSubmit={handleSubmit}
          noValidate
          aria-busy={submitting || undefined}
        >
          <Field
            label="Postman JSON"
            htmlFor="postman-json"
            error={error || undefined}
            hint="Collection Format v2.1 or a current environment export. Older collection formats are rejected."
            help="Foxman reads a file from this device. It does not sign in to Postman or fetch collections from the cloud."
          >
            <Textarea
              ref={jsonRef}
              id="postman-json"
              name="postman-json"
              rows={10}
              value={json}
              onChange={(event) => {
                setJson(event.target.value);
                if (error) setError("");
              }}
              placeholder='{ "info": { "schema": "https://schema.postman.com/json/collection/v2.1.0/collection.json" } }'
              disabled={submitting}
              className="min-h-40 font-mono text-[0.78rem]"
              {...fieldControlProps("postman-json", error || undefined, {
                hint: !error,
              })}
            />
          </Field>

          <div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Choose Postman JSON file"
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => fileRef.current?.click()}
            >
              Choose JSON file
            </Button>
          </div>

          <DialogFooter className="mt-1">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={onClose}
            >
              <IconX size={16} stroke={1.75} aria-hidden />
              <span>Cancel</span>
            </Button>
            <Button type="submit" disabled={submitting}>
              <IconDownload size={16} stroke={1.75} aria-hidden />
              <span>{submitting ? "Importing…" : "Import"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
