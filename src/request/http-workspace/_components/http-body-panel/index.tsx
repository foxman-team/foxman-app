"use client";

import { KvEditor } from "@/components/kv-editor";
import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { HttpBodyMode, HttpDraft } from "@/request/types";

type HttpBodyPanelProps = {
  draft: HttpDraft;
  bodyError: string;
  onChange: (patch: Partial<HttpDraft>) => void;
};

export function HttpBodyPanel({ draft, bodyError, onChange }: HttpBodyPanelProps) {
  return (
    <div className="flex flex-col gap-3">
      <Field label="Body type" htmlFor="http-body-mode">
        <Select
          value={draft.bodyMode}
          onValueChange={(value) => onChange({ bodyMode: value as HttpBodyMode })}
        >
          <SelectTrigger id="http-body-mode" className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            <SelectItem value="json">JSON</SelectItem>
            <SelectItem value="text">Text</SelectItem>
            <SelectItem value="urlencoded">URL-encoded</SelectItem>
            <SelectItem value="form">Form data</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      {draft.bodyMode === "urlencoded" ? (
        <KvEditor
          rows={draft.urlencoded}
          keyPlaceholder="name"
          valuePlaceholder="Ada"
          onChange={(urlencoded) => onChange({ urlencoded })}
        />
      ) : null}

      {draft.bodyMode === "form" ? (
        <KvEditor
          rows={draft.form}
          keyPlaceholder="field"
          valuePlaceholder="value"
          onChange={(form) => onChange({ form })}
        />
      ) : null}

      {draft.bodyMode === "none" ||
      draft.bodyMode === "json" ||
      draft.bodyMode === "text" ? (
        <Field
          label="Body"
          htmlFor="http-body"
          error={bodyError}
          hint={
            draft.bodyMode === "none"
              ? "Choose JSON, Text, URL-encoded, or Form data to send a payload."
              : undefined
          }
        >
          <Textarea
            id="http-body"
            value={draft.body}
            disabled={draft.bodyMode === "none"}
            placeholder={
              draft.bodyMode === "json" ? '{\n  "name": "Ada"\n}' : "Raw body"
            }
            className="min-h-32 font-mono text-[0.8rem]"
            onChange={(event) => onChange({ body: event.target.value })}
          />
        </Field>
      ) : null}
    </div>
  );
}
