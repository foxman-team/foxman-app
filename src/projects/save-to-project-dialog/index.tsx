"use client";

import { IconDeviceFloppy, IconX } from "@tabler/icons-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listFolderOptions } from "@/projects/collection";
import { FolderSelect } from "@/projects/folder-select";
import type { ProjectItem, SaveResult } from "@/projects/types";

export type SaveToProjectInput = {
  projectId: string;
  folderId: string | null;
  name: string;
};

type SaveToProjectDialogProps = {
  open: boolean;
  kind: "http" | "socket";
  projects: ProjectItem[];
  defaultName?: string;
  onClose: () => void;
  onSubmit: (input: SaveToProjectInput) => SaveResult;
};

export function SaveToProjectDialog({
  open,
  kind,
  projects,
  defaultName = "",
  onClose,
  onSubmit,
}: SaveToProjectDialogProps) {
  const [projectId, setProjectId] = useState("");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [name, setName] = useState(defaultName);
  const [nameError, setNameError] = useState("");
  const [projectError, setProjectError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const defaultNameRef = useRef(defaultName);
  defaultNameRef.current = defaultName;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  useEffect(() => {
    if (!open) return;
    const first = projectsRef.current[0];
    setProjectId(first?.id ?? "");
    setFolderId(null);
    setName(defaultNameRef.current);
    setNameError("");
    setProjectError("");
    setSubmitting(false);
    const id = window.setTimeout(() => {
      nameRef.current?.focus();
      nameRef.current?.select();
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, kind]);

  const selected = projects.find((item) => item.id === projectId) ?? null;
  const folderOptions = listFolderOptions(selected?.tree ?? []);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!projectId) {
      setProjectError("Choose a project.");
      return;
    }
    if (!name.trim()) {
      setNameError("Enter a name.");
      nameRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setNameError("");
    setProjectError("");
    try {
      const result = onSubmit({
        projectId,
        folderId,
        name: name.trim(),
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
            <IconDeviceFloppy size={22} stroke={1.75} aria-hidden />
          </DialogIcon>
          <div>
            <DialogTitle>Save to project</DialogTitle>
            <DialogDescription>
              Store this {kind === "socket" ? "WebSocket" : "HTTP"} request in a
              project collection. Scratch drafts stay as they are.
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
            label="Project"
            htmlFor="save-to-project"
            error={projectError || undefined}
            hint={
              projects.length === 0
                ? "Create a project first."
                : "Requests stay in this project until you delete them."
            }
          >
            <Select
              value={projectId || undefined}
              onValueChange={(next) => {
                setProjectId(next);
                setFolderId(null);
                if (projectError) setProjectError("");
              }}
              disabled={submitting || projects.length === 0}
            >
              <SelectTrigger id="save-to-project" className="w-full">
                <SelectValue placeholder="Choose a project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <FolderSelect
            id="save-to-folder"
            value={folderId}
            options={folderOptions}
            disabled={submitting || !selected}
            onChange={setFolderId}
          />

          <Field
            label="Name"
            htmlFor="save-to-name"
            error={nameError || undefined}
          >
            <Input
              ref={nameRef}
              id="save-to-name"
              name="save-to-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError("");
              }}
              placeholder={kind === "socket" ? "e.g. Live feed" : "e.g. List tasks"}
              autoComplete="off"
              disabled={submitting}
              {...fieldControlProps("save-to-name", nameError || undefined)}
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
              disabled={submitting || projects.length === 0}
              aria-busy={submitting || undefined}
            >
              <IconDeviceFloppy size={16} stroke={1.75} aria-hidden />
              <span>{submitting ? "Saving…" : "Save"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
