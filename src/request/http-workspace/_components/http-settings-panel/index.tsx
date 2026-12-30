"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import type { CookieRecord, HttpSettings } from "@/request/types";

type HttpSettingsPanelProps = {
  settings: HttpSettings;
  timeoutText: string;
  timeoutError: string;
  cookies: CookieRecord[];
  onTimeoutTextChange: (value: string) => void;
  onSettingsChange: (settings: HttpSettings) => void;
  onClearCookies: () => void;
  onRemoveCookie: (id: string) => void;
};

export function HttpSettingsPanel({
  settings,
  timeoutText,
  timeoutError,
  cookies,
  onTimeoutTextChange,
  onSettingsChange,
  onClearCookies,
  onRemoveCookie,
}: HttpSettingsPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <Field
        label="Timeout (ms)"
        htmlFor="http-timeout"
        error={timeoutError}
        hint="How long to wait for a response. Default 30000."
      >
        <Input
          id="http-timeout"
          inputMode="numeric"
          value={timeoutText}
          onChange={(event) => onTimeoutTextChange(event.target.value)}
        />
      </Field>

      <label className="flex items-center justify-between gap-3 text-sm text-ink">
        <span>Follow redirects</span>
        <Switch
          checked={settings.followRedirects}
          onCheckedChange={(checked) =>
            onSettingsChange({ ...settings, followRedirects: checked === true })
          }
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm text-ink">
        <span>Validate SSL certificates</span>
        <Switch
          checked={settings.validateSsl}
          onCheckedChange={(checked) =>
            onSettingsChange({ ...settings, validateSsl: checked === true })
          }
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm text-ink">
        <span>Send stored cookies</span>
        <Switch
          checked={settings.sendCookies}
          onCheckedChange={(checked) =>
            onSettingsChange({ ...settings, sendCookies: checked === true })
          }
        />
      </label>

      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-sm font-semibold text-ink">Cookies</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={cookies.length === 0}
          onClick={onClearCookies}
        >
          Clear cookies
        </Button>
      </div>
      {cookies.length === 0 ? (
        <p className="m-0 text-xs text-ink-muted">
          Cookies from responses stay on this device.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {cookies.map((cookie) => (
            <li
              key={cookie.id}
              className="flex items-start justify-between gap-2 rounded-md border border-line px-2 py-1.5 text-[0.78rem]"
            >
              <div className="min-w-0">
                <p className="m-0 font-semibold text-ink">
                  {cookie.name}={cookie.value}
                </p>
                <p className="m-0 text-ink-muted">
                  {cookie.domain}
                  {cookie.path}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onRemoveCookie(cookie.id)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
