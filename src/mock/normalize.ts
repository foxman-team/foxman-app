import { isValidPort } from "@/settings/serverPrefs";
import { resourcePath, slugify, uniqueSlug } from "./slug";
import {
  createId,
  defaultEndpointRules,
  emptyStore,
  type EndpointRule,
  type EndpointRules,
  type FieldType,
  type MockEnvVar,
  type MockField,
  type MockFolder,
  type MockProject,
  type MockRecord,
  type MockResource,
  type MockStore,
  FIELD_TYPES,
} from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeRule(raw: unknown, status: number): EndpointRule {
  const item = asRecord(raw);
  if (!item) {
    return { enabled: true, status, delayMs: 0, template: "" };
  }
  return {
    enabled: item.enabled !== false,
    status: asNumber(item.status, status) || status,
    delayMs: Math.max(0, asNumber(item.delayMs, 0)),
    template: asString(item.template),
  };
}

function normalizeEndpoints(raw: unknown): EndpointRules {
  const item = asRecord(raw) ?? {};
  const defaults = defaultEndpointRules();
  return {
    list: normalizeRule(item.list, defaults.list.status),
    get: normalizeRule(item.get, defaults.get.status),
    create: normalizeRule(item.create, defaults.create.status),
    put: normalizeRule(item.put, defaults.put.status),
    patch: normalizeRule(item.patch, defaults.patch.status),
    delete: normalizeRule(item.delete, defaults.delete.status),
  };
}

function normalizeField(raw: unknown): MockField | null {
  const item = asRecord(raw);
  if (!item || typeof item.name !== "string" || !item.name.trim()) return null;
  const fieldType = FIELD_TYPES.includes(item.fieldType as FieldType)
    ? (item.fieldType as FieldType)
    : "string";
  return {
    id: asString(item.id, createId()),
    name: item.name.trim(),
    fieldType,
    generator: asString(item.generator),
  };
}

function normalizeRecord(raw: unknown, fallbackId: string): MockRecord | null {
  const item = asRecord(raw);
  if (!item) return null;
  const id =
    typeof item.id === "string" && item.id
      ? item.id
      : typeof item.id === "number"
        ? String(item.id)
        : fallbackId;
  return { ...item, id };
}

function nextRecordId(records: MockRecord[]): number {
  return (
    records.reduce((max, record) => {
      const parsed = Number.parseInt(record.id, 10);
      return Number.isFinite(parsed) ? Math.max(max, parsed) : max;
    }, 0) + 1
  );
}

function normalizeResource(raw: unknown): MockResource | null {
  const item = asRecord(raw);
  if (!item || typeof item.id !== "string" || typeof item.name !== "string") {
    return null;
  }
  const fields = Array.isArray(item.fields)
    ? item.fields.map(normalizeField).filter((field): field is MockField => field !== null)
    : [];
  if (!fields.some((field) => field.name === "id")) {
    fields.unshift({
      id: createId(),
      name: "id",
      fieldType: "string",
      generator: "",
    });
  }
  let nextId = asNumber(item.nextId, 1);
  const records = Array.isArray(item.records)
    ? item.records
        .map((record, index) => normalizeRecord(record, String(index + 1)))
        .filter((record): record is MockRecord => record !== null)
    : [];
  if (nextId < 1) nextId = nextRecordId(records);
  return {
    id: item.id,
    folderId: typeof item.folderId === "string" ? item.folderId : null,
    parentId: typeof item.parentId === "string" ? item.parentId : null,
    name: item.name,
    path: resourcePath(asString(item.path, item.name)),
    fields,
    records,
    nextId: Math.max(nextId, nextRecordId(records)),
    endpoints: normalizeEndpoints(item.endpoints),
  };
}

function normalizeEnv(raw: unknown): MockEnvVar[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const row = asRecord(item);
      if (!row) return null;
      return {
        id: asString(row.id, createId()),
        enabled: row.enabled !== false,
        key: asString(row.key),
        value: asString(row.value),
      };
    })
    .filter((row): row is MockEnvVar => row !== null);
}

function normalizeFolder(raw: unknown): MockFolder | null {
  const item = asRecord(raw);
  if (!item || typeof item.id !== "string" || typeof item.name !== "string") {
    return null;
  }
  return {
    id: item.id,
    parentId: typeof item.parentId === "string" ? item.parentId : null,
    name: item.name,
  };
}

function normalizeProject(raw: unknown, usedSlugs: string[]): MockProject | null {
  const item = asRecord(raw);
  if (!item || typeof item.id !== "string" || typeof item.name !== "string") {
    return null;
  }
  const slug = uniqueSlug(asString(item.slug, item.name) || slugify(item.name), usedSlugs);
  usedSlugs.push(slug);
  const folders = Array.isArray(item.folders)
    ? item.folders
        .map(normalizeFolder)
        .filter((folder): folder is MockFolder => folder !== null)
    : [];
  const folderIds = new Set(folders.map((folder) => folder.id));
  const resources = Array.isArray(item.resources)
    ? item.resources
        .map(normalizeResource)
        .filter((resource): resource is MockResource => resource !== null)
        .map((resource) => ({
          ...resource,
          folderId:
            resource.folderId && folderIds.has(resource.folderId)
              ? resource.folderId
              : null,
        }))
    : [];
  return {
    id: item.id,
    name: item.name,
    slug,
    description: asString(item.description),
    createdAt: asNumber(item.createdAt, Date.now()),
    port: isValidPort(asNumber(item.port, 0)) ? asNumber(item.port, 0) : 4545,
    env: normalizeEnv(item.env),
    folders,
    resources,
  };
}

export function normalizeStore(raw: unknown): MockStore {
  const item = asRecord(raw);
  if (!item || !Array.isArray(item.projects)) return emptyStore();
  const used: string[] = [];
  return {
    projects: item.projects
      .map((project) => normalizeProject(project, used))
      .filter((project): project is MockProject => project !== null),
  };
}
