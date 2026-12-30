"use client";

import { IconPlus, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Field, fieldControlProps } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GENERATOR_CATALOG } from "@/mock/generators";
import {
  createId,
  FIELD_TYPES,
  type FieldType,
  type MockField,
  type MockResource,
} from "@/mock/types";

type MockSchemaEditorProps = {
  resource: MockResource;
  parents: { id: string; name: string }[];
  onChange: (resource: MockResource) => void;
};

export function MockSchemaEditor({
  resource,
  parents,
  onChange,
}: MockSchemaEditorProps) {
  function updateField(id: string, patch: Partial<MockField>) {
    onChange({
      ...resource,
      fields: resource.fields.map((field) =>
        field.id === id ? { ...field, ...patch } : field,
      ),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Path" htmlFor="mock-resource-path" hint="URL segment">
          <Input
            id="mock-resource-path"
            value={resource.path}
            onChange={(event) =>
              onChange({ ...resource, path: event.target.value })
            }
            {...fieldControlProps("mock-resource-path", undefined, { hint: true })}
          />
        </Field>
        <Field label="Parent resource" htmlFor="mock-resource-parent" hint="Optional nested routes">
          <Select
            value={resource.parentId ?? "none"}
            onValueChange={(value) =>
              onChange({
                ...resource,
                parentId: value === "none" ? null : value,
              })
            }
          >
            <SelectTrigger id="mock-resource-parent" className="w-full">
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {parents
                .filter((parent) => parent.id !== resource.id)
                .map((parent) => (
                  <SelectItem key={parent.id} value={parent.id}>
                    {parent.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-[0.82rem] font-semibold text-ink">Fields</p>
        <Button
          type="button"
          variant="outline"
          className="h-8"
          onClick={() =>
            onChange({
              ...resource,
              fields: [
                ...resource.fields,
                {
                  id: createId(),
                  name: `field${resource.fields.length}`,
                  fieldType: "string",
                  generator: "",
                },
              ],
            })
          }
        >
          <IconPlus size={14} stroke={1.75} aria-hidden />
          Add field
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        {resource.fields.map((field) => (
          <div
            key={field.id}
            className="grid gap-2 rounded-md border border-line bg-[var(--field-bg)] p-2 sm:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1fr)_auto]"
          >
            <Input
              aria-label={`${field.name} name`}
              value={field.name}
              disabled={field.name === "id"}
              onChange={(event) =>
                updateField(field.id, { name: event.target.value })
              }
            />
            <Select
              value={field.fieldType}
              onValueChange={(value) =>
                updateField(field.id, { fieldType: value as FieldType })
              }
              disabled={field.name === "id"}
            >
              <SelectTrigger className="w-full" aria-label={`${field.name} type`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FIELD_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={field.generator || "none"}
              onValueChange={(value) =>
                updateField(field.id, {
                  generator: value === "none" ? "" : value,
                })
              }
              disabled={field.name === "id"}
            >
              <SelectTrigger className="w-full" aria-label={`${field.name} generator`}>
                <SelectValue placeholder="Generator" />
              </SelectTrigger>
              <SelectContent>
                {GENERATOR_CATALOG.map((item) => (
                  <SelectItem key={item.id || "none"} value={item.id || "none"}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={field.name === "id"}
              aria-label={`Remove ${field.name}`}
              onClick={() =>
                onChange({
                  ...resource,
                  fields: resource.fields.filter((item) => item.id !== field.id),
                })
              }
            >
              <IconTrash size={14} stroke={1.75} aria-hidden />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
