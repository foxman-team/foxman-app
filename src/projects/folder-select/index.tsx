"use client";

import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FolderOption } from "@/projects/collection";

const ROOT_VALUE = "__root__";

type FolderSelectProps = {
  id: string;
  label?: string;
  hint?: string;
  error?: string;
  value: string | null;
  options: FolderOption[];
  disabled?: boolean;
  onChange: (folderId: string | null) => void;
};

export function FolderSelect({
  id,
  label = "Folder",
  hint = "Optional. Leave at the project root if you prefer.",
  error,
  value,
  options,
  disabled,
  onChange,
}: FolderSelectProps) {
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={error ? undefined : hint}
      error={error || undefined}
    >
      <Select
        value={value ?? ROOT_VALUE}
        onValueChange={(next) => onChange(next === ROOT_VALUE ? null : next)}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.id ?? ROOT_VALUE}
              value={option.id ?? ROOT_VALUE}
            >
              {option.path}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
