"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { EndpointKey, EndpointRule, MockResource } from "@/mock/types";

const KEYS: { key: EndpointKey; label: string }[] = [
  { key: "list", label: "GET list" },
  { key: "get", label: "GET by id" },
  { key: "create", label: "POST" },
  { key: "put", label: "PUT" },
  { key: "patch", label: "PATCH" },
  { key: "delete", label: "DELETE" },
];

type MockEndpointsProps = {
  resource: MockResource;
  basePath: string;
  nestedPath?: string | null;
  onChange: (resource: MockResource) => void;
};

export function MockEndpoints({
  resource,
  basePath,
  nestedPath,
  onChange,
}: MockEndpointsProps) {
  function update(key: EndpointKey, patch: Partial<EndpointRule>) {
    onChange({
      ...resource,
      endpoints: {
        ...resource.endpoints,
        [key]: { ...resource.endpoints[key], ...patch },
      },
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-md border border-line bg-[var(--field-bg)] px-3 py-2 font-mono text-[0.78rem] text-ink">
        <p className="m-0">GET {basePath}</p>
        <p className="m-0">GET {basePath}/:id</p>
        <p className="m-0">POST {basePath}</p>
        <p className="m-0">PUT/PATCH/DELETE {basePath}/:id</p>
        {nestedPath ? (
          <>
            <p className="mt-2 mb-0">GET {nestedPath}</p>
            <p className="m-0">GET {nestedPath}/:id</p>
          </>
        ) : null}
      </div>

      {KEYS.map(({ key, label }) => {
        const rule = resource.endpoints[key];
        return (
          <div
            key={key}
            className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[8rem_5rem_6rem_minmax(0,1fr)]"
          >
            <label className="flex items-center gap-2 text-[0.82rem] font-semibold text-ink">
              <Switch
                checked={rule.enabled}
                onCheckedChange={(enabled) => update(key, { enabled })}
                aria-label={`${label} enabled`}
              />
              {label}
            </label>
            <Field label="Status" htmlFor={`${key}-status`}>
              <Input
                id={`${key}-status`}
                value={String(rule.status)}
                onChange={(event) =>
                  update(key, {
                    status: Number.parseInt(event.target.value, 10) || rule.status,
                  })
                }
              />
            </Field>
            <Field label="Delay ms" htmlFor={`${key}-delay`}>
              <Input
                id={`${key}-delay`}
                value={String(rule.delayMs)}
                onChange={(event) =>
                  update(key, {
                    delayMs: Number.parseInt(event.target.value, 10) || 0,
                  })
                }
              />
            </Field>
            <Field
              label="Template"
              htmlFor={`${key}-template`}
              hint="Optional JSON. Use $mockData and $count."
            >
              <Textarea
                id={`${key}-template`}
                rows={2}
                value={rule.template}
                onChange={(event) => update(key, { template: event.target.value })}
                placeholder='{"data": $mockData, "total": $count}'
              />
            </Field>
          </div>
        );
      })}
    </div>
  );
}
