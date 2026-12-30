"use client";

import { IconFolder, IconX } from "@tabler/icons-react";
import { type FormEvent, useEffect, useState } from "react";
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
import { FORM_STACK_CLASS } from "@/components/ui/field";
import type { FolderOption } from "@/projects/collection";
import { FolderSelect } from "@/projects/folder-select";
import type { SaveResult } from "@/projects/types";

type CollectionMoveDialogProps = {
  open: boolean;
  entityId: string | null;
  itemName: string;
  currentParentId: string | null;
  options: FolderOption[];
  onClose: () => void;
  onSubmit: (folderId: string | null) => SaveResult;
};

export function CollectionMoveDialog({
  open,
  entityId,
  itemName,
  currentParentId,
  options,
  onClose,
  onSubmit,
}: CollectionMoveDialogProps) {
  const [folderId, setFolderId] = useState<string | null>(currentParentId);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFolderId(currentParentId);
    setError("");
    setSubmitting(false);
  }, [open, entityId, currentParentId]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const result = onSubmit(folderId);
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
      onOpenChange={(value) => {
        if (!value && !submitting) onClose();
      }}
    >
      <DialogContent size="wide" aria-busy={submitting || undefined}>
        <DialogHeader>
          <DialogIcon>
            <IconFolder size={22} stroke={1.75} aria-hidden />
          </DialogIcon>
          <div>
            <DialogTitle>Move</DialogTitle>
            <DialogDescription>
              Choose a folder for “{itemName.trim()}”.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form
          className={FORM_STACK_CLASS}
          onSubmit={handleSubmit}
          noValidate
          aria-busy={submitting || undefined}
        >
          <FolderSelect
            id="collection-move-folder"
            label="Destination"
            hint="Pick the project root or a folder."
            error={error || undefined}
            value={folderId}
            options={options}
            disabled={submitting}
            onChange={(next) => {
              setFolderId(next);
              if (error) setError("");
            }}
          />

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
              <span>{submitting ? "Moving…" : "Move"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
