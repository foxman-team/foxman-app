"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SecretInput } from "@/components/ui/secret-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { HttpAuth, HttpAuthAddTo, HttpAuthType } from "@/request/types";

type HttpAuthPanelProps = {
  auth: HttpAuth;
  onChange: (auth: HttpAuth) => void;
};

export function HttpAuthPanel({ auth, onChange }: HttpAuthPanelProps) {
  function patch(next: Partial<HttpAuth>) {
    onChange({ ...auth, ...next });
  }

  return (
    <div className="flex flex-col gap-3">
      <Field
        label="Auth type"
        htmlFor="http-auth-type"
        hint="Applied when you send. A matching header or query row you already set is kept."
      >
        <Select
          value={auth.type}
          onValueChange={(value) => patch({ type: value as HttpAuthType })}
        >
          <SelectTrigger id="http-auth-type" className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No auth</SelectItem>
            <SelectItem value="bearer">Bearer token</SelectItem>
            <SelectItem value="basic">Basic</SelectItem>
            <SelectItem value="apikey">API key</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      {auth.type === "bearer" ? (
        <Field label="Token" htmlFor="http-auth-token">
          <SecretInput
            id="http-auth-token"
            value={auth.token}
            placeholder="token"
            autoComplete="off"
            onChange={(event) => patch({ token: event.target.value })}
          />
        </Field>
      ) : null}

      {auth.type === "basic" ? (
        <>
          <Field label="Username" htmlFor="http-auth-user">
            <Input
              id="http-auth-user"
              value={auth.username}
              placeholder="ada"
              autoComplete="off"
              onChange={(event) => patch({ username: event.target.value })}
            />
          </Field>
          <Field label="Password" htmlFor="http-auth-pass">
            <SecretInput
              id="http-auth-pass"
              value={auth.password}
              autoComplete="off"
              onChange={(event) => patch({ password: event.target.value })}
            />
          </Field>
        </>
      ) : null}

      {auth.type === "apikey" ? (
        <>
          <Field label="Key" htmlFor="http-auth-key">
            <Input
              id="http-auth-key"
              value={auth.apiKeyName}
              placeholder="X-API-Key"
              onChange={(event) => patch({ apiKeyName: event.target.value })}
            />
          </Field>
          <Field label="Value" htmlFor="http-auth-value">
            <SecretInput
              id="http-auth-value"
              value={auth.apiKeyValue}
              autoComplete="off"
              onChange={(event) => patch({ apiKeyValue: event.target.value })}
            />
          </Field>
          <Field label="Add to" htmlFor="http-auth-in">
            <Select
              value={auth.apiKeyIn}
              onValueChange={(value) =>
                patch({ apiKeyIn: value as HttpAuthAddTo })
              }
            >
              <SelectTrigger id="http-auth-in" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="header">Header</SelectItem>
                <SelectItem value="query">Query</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </>
      ) : null}
    </div>
  );
}
