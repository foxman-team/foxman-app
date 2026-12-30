"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

type HttpImportCurlDialogProps = {
  open: boolean;
  onClose: () => void;
  onImport: (command: string) => void;
};

export function HttpImportCurlDialog({
  open,
  onClose,
  onImport,
}: HttpImportCurlDialogProps) {
  const [command, setCommand] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setCommand("");
    setError("");
  }, [open]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!command.trim()) {
      setError("Paste a curl command.");
      return;
    }
    try {
      onImport(command);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse cURL.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent size="wide">
        <DialogHeader>
          <div>
            <DialogTitle>Import cURL</DialogTitle>
            <DialogDescription>
              Paste a curl command to fill method, URL, headers, and body.
            </DialogDescription>
          </div>
        </DialogHeader>
        <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
          <Field
            label="cURL command"
            htmlFor="http-curl"
            error={error}
            hint="Example: curl -X POST 'https://api.example.com/tasks'"
          >
            <Textarea
              id="http-curl"
              value={command}
              placeholder="curl -X POST 'https://api.example.com/tasks'"
              className="min-h-28 font-mono text-[0.78rem]"
              onChange={(event) => {
                setCommand(event.target.value);
                if (error) setError("");
              }}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Import</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
