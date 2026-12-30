"use client";

import { IconApi, IconCheck, IconX } from "@tabler/icons-react";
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
import { slugify } from "@/mock/slug";
import type { MockProject, SaveResult } from "@/mock/types";
import {
  DEFAULT_MOCK_PORT,
  isValidPort,
  SERVER_PORT_MAX,
  SERVER_PORT_MIN,
} from "@/settings/serverPrefs";

export type MockProjectDialogMode = "create" | "edit";

export type MockProjectInput = {
  name: string;
  slug: string;
  description: string;
  port: number;
};

type MockProjectDialogProps = {
  open: boolean;
  mode: MockProjectDialogMode;
  initialProject?: MockProject | null;
  suggestedPort?: number;
  onClose: () => void;
  onSubmit: (input: MockProjectInput) => SaveResult | Promise<SaveResult>;
};

export function MockProjectDialog({
  open,
  mode,
  initialProject,
  suggestedPort = DEFAULT_MOCK_PORT,
  onClose,
  onSubmit,
}: MockProjectDialogProps) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [portText, setPortText] = useState(String(suggestedPort));
  const [nameError, setNameError] = useState("");
  const [portError, setPortError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const portRef = useRef<HTMLInputElement | null>(null);
  const initialProjectRef = useRef(initialProject);
  initialProjectRef.current = initialProject;
  const initialProjectId = initialProject?.id ?? null;

  useEffect(() => {
    if (!open) return;
    const project = initialProjectRef.current;
    if (mode === "edit" && project) {
      setName(project.name);
      setSlug(project.slug);
      setDescription(project.description);
      setPortText(String(project.port));
      setSlugTouched(true);
    } else {
      setName("");
      setSlug("");
      setDescription("");
      setPortText(String(suggestedPort));
      setSlugTouched(false);
    }
    setNameError("");
    setPortError("");
    setSubmitting(false);
    const id = window.setTimeout(() => {
      nameRef.current?.focus();
      nameRef.current?.select();
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, mode, initialProjectId, suggestedPort]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!name.trim()) {
      setNameError("Enter a project name.");
      nameRef.current?.focus();
      return;
    }
    const parsedPort = Number.parseInt(portText.trim(), 10);
    if (!isValidPort(parsedPort)) {
      setPortError(`Pick a port between ${SERVER_PORT_MIN} and ${SERVER_PORT_MAX}.`);
      portRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setNameError("");
    setPortError("");
    try {
      const result = await onSubmit({
        name,
        slug: slug.trim() || slugify(name),
        description,
        port: parsedPort,
      });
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

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value && !submitting) onClose();
      }}
    >
      <DialogContent size="wide" aria-busy={submitting || undefined}>
        <DialogHeader>
          <DialogIcon>
            <IconApi size={22} stroke={1.75} aria-hidden />
          </DialogIcon>
          <div>
            <DialogTitle>
              {mode === "edit" ? "Edit mock project" : "New mock project"}
            </DialogTitle>
            <DialogDescription>
              {mode === "edit"
                ? `Update “${initialProject?.name ?? ""}”`
                : "Give this mock a name and listen port."}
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
            label="Name"
            htmlFor="mock-project-name"
            error={nameError || undefined}
          >
            <Input
              ref={nameRef}
              id="mock-project-name"
              name="mock-project-name"
              type="text"
              value={name}
              onChange={(event) => {
                const next = event.target.value;
                setName(next);
                if (!slugTouched) setSlug(slugify(next));
                if (nameError) setNameError("");
              }}
              placeholder="e.g. Billing API"
              autoComplete="off"
              disabled={submitting}
              {...fieldControlProps("mock-project-name", nameError || undefined)}
            />
          </Field>

          <Field
            label="Port"
            htmlFor="mock-project-port"
            error={portError || undefined}
            hint="This mock listens on its own port. Stop it before changing the port."
          >
            <Input
              ref={portRef}
              id="mock-project-port"
              name="mock-project-port"
              type="text"
              inputMode="numeric"
              value={portText}
              onChange={(event) => {
                setPortText(event.target.value);
                if (portError) setPortError("");
              }}
              placeholder="4545"
              autoComplete="off"
              disabled={submitting}
              {...fieldControlProps("mock-project-port", portError || undefined, {
                hint: true,
              })}
            />
          </Field>

          <Field
            label="Slug"
            htmlFor="mock-project-slug"
            hint="Internal identifier. Request URLs use the project port, not this slug."
          >
            <Input
              id="mock-project-slug"
              name="mock-project-slug"
              type="text"
              value={slug}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(event.target.value);
              }}
              placeholder="billing-api"
              autoComplete="off"
              disabled={submitting}
              {...fieldControlProps("mock-project-slug", undefined, {
                hint: true,
              })}
            />
          </Field>

          <Field
            label="Description"
            htmlFor="mock-project-description"
            hint="Optional"
          >
            <Textarea
              id="mock-project-description"
              name="mock-project-description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What this mock serves"
              disabled={submitting}
              {...fieldControlProps("mock-project-description", undefined, {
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
              <IconCheck size={16} stroke={1.75} aria-hidden />
              <span>{submitting ? "Saving…" : mode === "edit" ? "Save" : "Create"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
