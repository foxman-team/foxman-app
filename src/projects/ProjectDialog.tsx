import {
  IconApi,
  IconCheck,
  IconCopy,
  IconFileDescription,
  IconTag,
  IconX,
} from "@tabler/icons-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { DialogIcon } from "@/components/DialogIcon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import {
  defaultProjectInput,
  projectInputFromItem,
  type ProjectInput,
  type ProjectItem,
  type SaveResult,
} from "./types";

const labelIcon = { size: 14, stroke: 1.75, "aria-hidden": true as const };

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
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initialProject) {
      setForm(projectInputFromItem(initialProject));
    } else if (initialValues) {
      setForm(initialValues);
    } else {
      setForm(defaultProjectInput());
    }
    setError("");
    setSubmitting(false);
    const id = window.setTimeout(() => {
      nameRef.current?.focus();
      nameRef.current?.select();
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, mode, initialProject, initialValues]);

  function updateField<K extends keyof ProjectInput>(
    key: K,
    value: ProjectInput[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!form.name.trim()) {
      const message = "Enter a project name.";
      setError(message);
      toast.error(message);
      nameRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const result = onSubmit(form);
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        nameRef.current?.focus();
        return;
      }
      onClose();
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
        : "Group your mock endpoints under one name";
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
          className="flex min-w-0 flex-col gap-3.5"
          onSubmit={handleSubmit}
          aria-busy={submitting || undefined}
        >
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="project-name"
              className="text-[0.78rem] font-semibold"
            >
              <IconTag {...labelIcon} /> Name
            </Label>
            <Input
              ref={nameRef}
              id="project-name"
              name="project-name"
              type="text"
              value={form.name}
              onChange={(e) => updateField("name", e.currentTarget.value)}
              placeholder="e.g. Billing API"
              autoComplete="off"
              required
              disabled={submitting}
              aria-invalid={error ? true : undefined}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="project-description"
              className="text-[0.78rem] font-semibold"
            >
              <IconFileDescription {...labelIcon} /> Description
              <span className="font-medium text-ink-muted">· optional</span>
            </Label>
            <Textarea
              id="project-description"
              name="project-description"
              rows={3}
              value={form.description}
              onChange={(e) =>
                updateField("description", e.currentTarget.value)
              }
              placeholder="What this project mocks"
              disabled={submitting}
            />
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
