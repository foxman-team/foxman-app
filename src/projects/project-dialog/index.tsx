"use client";

import {
  IconApi,
  IconCheck,
  IconCopy,
  IconX,
} from "@tabler/icons-react";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultProjectInput,
  projectInputFromItem,
  type ProjectInput,
  type ProjectItem,
  type SaveResult,
} from "../types";

export type ProjectDialogMode = "create" | "edit" | "duplicate";

type ProjectDialogProps = {
  open: boolean;
  mode: ProjectDialogMode;
  initialProject?: ProjectItem | null;
  initialValues?: ProjectInput | null;
  onClose: () => void;
  onSubmit: (input: ProjectInput) => SaveResult;
};

export function ProjectDialog({
  open,
  mode,
  initialProject,
  initialValues,
  onClose,
  onSubmit,
}: ProjectDialogProps) {
  const [form, setForm] = useState<ProjectInput>(defaultProjectInput);
  const [nameError, setNameError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const initialProjectRef = useRef(initialProject);
  const initialValuesRef = useRef(initialValues);
  initialProjectRef.current = initialProject;
  initialValuesRef.current = initialValues;
  const initialProjectId = initialProject?.id ?? null;

  useEffect(() => {
    if (!open) return;
    const project = initialProjectRef.current;
    const values = initialValuesRef.current;
    if (mode === "edit" && project) {
      setForm(projectInputFromItem(project));
    } else if (values) {
      setForm(values);
    } else {
      setForm(defaultProjectInput());
    }
    setNameError("");
    setSubmitting(false);
    const id = window.setTimeout(() => {
      nameRef.current?.focus();
      nameRef.current?.select();
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, mode, initialProjectId]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!form.name.trim()) {
      setNameError("Enter a project name.");
      nameRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setNameError("");
    try {
      const result = onSubmit(form);
      if (!result.ok) {
        setNameError(result.error);
        nameRef.current?.focus();
        return;
      }
      window.setTimeout(() => onClose(), 0);
    } finally {
      setSubmitting(false);
    }
  }

  const title =
    mode === "edit"
      ? "Edit project"
      : mode === "duplicate"
        ? "Duplicate project"
        : "New project";
  const lede =
    mode === "edit"
      ? `Update “${initialProject?.name ?? ""}”`
      : mode === "duplicate"
        ? "Copy of an existing project"
        : "Collect HTTP and WebSocket requests under one name";
  const submitLabel =
    mode === "edit" ? "Save" : mode === "duplicate" ? "Duplicate" : "Create";
  const SubmitIcon = mode === "duplicate" ? IconCopy : IconCheck;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !submitting) onClose();
      }}
    >
      <DialogContent size="wide" aria-busy={submitting || undefined}>
        <DialogHeader>
          <DialogIcon>
            {mode === "duplicate" ? (
              <IconCopy size={22} stroke={1.75} aria-hidden />
            ) : (
              <IconApi size={22} stroke={1.75} aria-hidden />
            )}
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
            label="Name"
            htmlFor="project-name"
            error={nameError || undefined}
          >
            <Input
              ref={nameRef}
              id="project-name"
              name="project-name"
              type="text"
              value={form.name}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, name: e.target.value }));
                if (nameError) setNameError("");
              }}
              placeholder="e.g. Billing API"
              autoComplete="off"
              disabled={submitting}
              {...fieldControlProps("project-name", nameError || undefined)}
            />
          </Field>

          <Field
            label="Description"
            htmlFor="project-description"
            hint="Optional"
          >
            <Textarea
              id="project-description"
              name="project-description"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="What this project mocks"
              disabled={submitting}
              {...fieldControlProps("project-description", undefined, {
                hint: true,
              })}
            />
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
            <Button
              type="submit"
              disabled={submitting}
              aria-busy={submitting || undefined}
            >
              <SubmitIcon size={16} stroke={1.75} aria-hidden />
              <span>{submitting ? "Saving…" : submitLabel}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
