"use client";

import { IconCheck, IconFolderPlus, IconPencil, IconTable, IconX } from "@tabler/icons-react";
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
import type { SaveResult } from "@/mock/types";

export type MockNodeDialogMode = "create-folder" | "create-resource" | "rename";

type MockNodeDialogProps = {
  open: boolean;
  mode: MockNodeDialogMode;
  entityId?: string | null;
  initialName?: string;
  parentLabel?: string;
  onClose: () => void;
  onSubmit: (name: string) => SaveResult | Promise<SaveResult>;
};

function copyFor(mode: MockNodeDialogMode, parentLabel?: string) {
  const where = parentLabel ? ` in ${parentLabel}` : "";
  if (mode === "create-folder") {
    return {
      title: "New folder",
      lede: `Group related resources${where}.`,
      submit: "Create",
      placeholder: "e.g. Catalog",
    };
  }
  if (mode === "create-resource") {
    return {
      title: "New resource",
      lede: `Add a REST collection${where}.`,
      submit: "Create",
      placeholder: "e.g. tasks",
    };
  }
  return {
    title: "Rename",
    lede: "Update the name shown in the mock tree.",
    submit: "Save",
    placeholder: "e.g. tasks",
  };
}

export function MockNodeDialog({
  open,
  mode,
  entityId = null,
  initialName = "",
  parentLabel,
  onClose,
  onSubmit,
}: MockNodeDialogProps) {
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const initialNameRef = useRef(initialName);
  initialNameRef.current = initialName;

  useEffect(() => {
    if (!open) return;
    setName(initialNameRef.current);
    setNameError("");
    setSubmitting(false);
    const id = window.setTimeout(() => {
      nameRef.current?.focus();
      nameRef.current?.select();
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, mode, entityId]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!name.trim()) {
      setNameError("Enter a name.");
      nameRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setNameError("");
    try {
      const result = await onSubmit(name);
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

  const copy = copyFor(mode, parentLabel);
  const Icon =
    mode === "rename"
      ? IconPencil
      : mode === "create-folder"
        ? IconFolderPlus
        : IconTable;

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
            <Icon size={22} stroke={1.75} aria-hidden />
          </DialogIcon>
          <div>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.lede}</DialogDescription>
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
            htmlFor="mock-node-name"
            error={nameError || undefined}
          >
            <Input
              ref={nameRef}
              id="mock-node-name"
              name="mock-node-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError("");
              }}
              placeholder={copy.placeholder}
              autoComplete="off"
              disabled={submitting}
              {...fieldControlProps("mock-node-name", nameError || undefined)}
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
              <span>{submitting ? "Saving…" : copy.submit}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
