"use client";

import { IconCheck, IconVariable, IconX } from "@tabler/icons-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { DialogIcon } from "@/components/dialog-icon";
import { KvEditor } from "@/components/kv-editor";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FORM_STACK_CLASS } from "@/components/ui/field";
import { duplicateEnvKeys, persistableEnv, type EnvVar } from "@/projects/env";
import type { ProjectItem, SaveResult } from "@/projects/types";
import { createKvRow, ensureTrailingKvRow } from "@/request/kv";

type ProjectEnvDialogProps = {
  open: boolean;
  project: ProjectItem | null;
  onClose: () => void;
  onSave: (env: EnvVar[]) => SaveResult;
};

export function ProjectEnvDialog({
  open,
  project,
  onClose,
  onSave,
}: ProjectEnvDialogProps) {
  const [rows, setRows] = useState<EnvVar[]>(() =>
    ensureTrailingKvRow([createKvRow()]),
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const projectRef = useRef(project);
  projectRef.current = project;
  const projectId = project?.id ?? null;

  useEffect(() => {
    if (!open) return;
    const current = projectRef.current;
    const next = current?.env?.length
      ? current.env.map((row) => ({ ...row }))
      : [createKvRow()];
    setRows(ensureTrailingKvRow(next));
    setError("");
    setSubmitting(false);
  }, [open, projectId]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const dupes = duplicateEnvKeys(rows);
    if (dupes.length) {
      setError(
        dupes.length === 1
          ? `Variable “${dupes[0]}” is listed more than once.`
          : "Each variable key must be unique.",
      );
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const result = onSave(persistableEnv(rows));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      window.setTimeout(() => onClose(), 0);
    } finally {
      setSubmitting(false);
    }
  }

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
            <IconVariable size={22} stroke={1.75} aria-hidden />
          </DialogIcon>
          <div>
            <DialogTitle>Environment</DialogTitle>
            <DialogDescription>
              {project
                ? `Variables for “${project.name}”. Use {{name}} in URLs and requests.`
                : "Project variables"}
            </DialogDescription>
          </div>
        </DialogHeader>

        <form
          className={FORM_STACK_CLASS}
          onSubmit={handleSubmit}
          noValidate
          aria-busy={submitting || undefined}
        >
          <Field
            label="Variables"
            htmlFor="project-env"
            error={error || undefined}
            hint="Disabled rows are ignored when a request is sent."
            help="Use tokens such as {{baseUrl}}. Unresolved names stay in the editor and show an error under the URL at send time."
          >
            <div id="project-env">
              <KvEditor
                rows={rows}
                keyPlaceholder="baseUrl"
                valuePlaceholder="https://api.example.com"
                onChange={(next) => {
                  setRows(next);
                  if (error) setError("");
                }}
              />
            </div>
          </Field>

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
              <IconCheck size={16} stroke={1.75} aria-hidden />
              <span>{submitting ? "Saving…" : "Save"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
