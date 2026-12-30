"use client";

import {
  IconCheck,
  IconFolderPlus,
  IconPencil,
  IconPlugConnected,
  IconSend,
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
import type { CollectionKind } from "@/projects/collection";
import type { SaveResult } from "@/projects/types";

export type CollectionNodeDialogMode =
  | "create-folder"
  | "create-http"
  | "create-socket"
  | "rename";

type CollectionNodeDialogProps = {
  open: boolean;
  mode: CollectionNodeDialogMode;
  entityId?: string | null;
  initialName?: string;
  parentLabel?: string;
  onClose: () => void;
  onSubmit: (name: string) => SaveResult;
};

function copyFor(mode: CollectionNodeDialogMode, parentLabel?: string) {
  const where = parentLabel ? ` in ${parentLabel}` : "";
  if (mode === "create-folder") {
    return {
      title: "New folder",
      lede: `Group related requests${where}.`,
      submit: "Create",
      placeholder: "e.g. Auth",
    };
  }
  if (mode === "create-http") {
    return {
      title: "New HTTP request",
      lede: `Save an HTTP call${where}.`,
      submit: "Create",
      placeholder: "e.g. List tasks",
    };
  }
  if (mode === "create-socket") {
    return {
      title: "New WebSocket request",
      lede: `Save a socket session${where}.`,
      submit: "Create",
      placeholder: "e.g. Live feed",
    };
  }
  return {
    title: "Rename",
    lede: "Update the name shown in the collection tree.",
    submit: "Save",
    placeholder: "e.g. List tasks",
  };
}

export function collectionKindFromMode(
  mode: CollectionNodeDialogMode,
): CollectionKind | null {
  if (mode === "create-folder") return "folder";
  if (mode === "create-http") return "http";
  if (mode === "create-socket") return "socket";
  return null;
}

export function CollectionNodeDialog({
  open,
  mode,
  entityId = null,
  initialName = "",
  parentLabel,
  onClose,
  onSubmit,
}: CollectionNodeDialogProps) {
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

  function handleSubmit(event: FormEvent) {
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
      const result = onSubmit(name);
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
        : mode === "create-socket"
          ? IconPlugConnected
          : IconSend;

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
            htmlFor="collection-node-name"
            error={nameError || undefined}
          >
            <Input
              ref={nameRef}
              id="collection-node-name"
              name="collection-node-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError("");
              }}
              placeholder={copy.placeholder}
              autoComplete="off"
              disabled={submitting}
              {...fieldControlProps(
                "collection-node-name",
                nameError || undefined,
              )}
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
