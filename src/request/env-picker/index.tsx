"use client";

import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectItem } from "@/projects/types";

const NONE = "__none__";

type EnvPickerProps = {
  id: string;
  projects: ProjectItem[];
  value: string | null;
  disabled?: boolean;
  onChange: (projectId: string | null) => void;
};

export function EnvPicker({
  id,
  projects,
  value,
  disabled = false,
  onChange,
}: EnvPickerProps) {
  if (projects.length === 0) return null;
  const selected =
    value && projects.some((project) => project.id === value) ? value : NONE;

  return (
    <Field
      className="min-w-[12rem]"
      label="Environment"
      htmlFor={id}
      hint="Resolve {{variables}} from a project."
    >
      <Select
        value={selected}
        disabled={disabled}
        onValueChange={(next) => onChange(next === NONE ? null : next)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>No environment</SelectItem>
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id}>
              {project.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
