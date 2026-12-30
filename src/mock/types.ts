export const MOCK_STORE_KEY = "foxman-mock-store";
export const MOCK_UI_KEY = "foxman-mock-ui";

export const FIELD_TYPES = [
  "string",
  "number",
  "boolean",
  "date",
  "object",
  "array",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export type SaveResult = { ok: true } | { ok: false; error: string };

export type MockField = {
  id: string;
  name: string;
  fieldType: FieldType;
  generator: string;
};

export type EndpointRule = {
  enabled: boolean;
  status: number;
  delayMs: number;
  template: string;
};

export type EndpointKey =
  | "list"
  | "get"
  | "create"
  | "put"
  | "patch"
  | "delete";

export type EndpointRules = Record<EndpointKey, EndpointRule>;

export type MockRecord = Record<string, unknown> & { id: string };

export type MockFolder = {
  id: string;
  parentId: string | null;
  name: string;
};

export type MockResource = {
  id: string;
  folderId: string | null;
  parentId: string | null;
  name: string;
  path: string;
  fields: MockField[];
  records: MockRecord[];
  nextId: number;
  endpoints: EndpointRules;
};

export type MockEnvVar = {
  id: string;
  enabled: boolean;
  key: string;
  value: string;
};

export type MockProject = {
  id: string;
  name: string;
  slug: string;
  description: string;
  createdAt: number;
  port: number;
  env: MockEnvVar[];
  folders: MockFolder[];
  resources: MockResource[];
};

export type MockStore = {
  projects: MockProject[];
};

export type ProjectRunStatus = {
  id: string;
  running: boolean;
  port: number | null;
  host: string | null;
  baseUrl: string | null;
};

export type ServerStatus = {
  running: boolean;
  projects: ProjectRunStatus[];
};

export type MockLogEntry = {
  id: string;
  at: number;
  projectId: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  requestBody: string;
  responseBody: string;
};

export type MockTreeNode =
  | {
      kind: "folder";
      id: string;
      name: string;
      children: MockTreeNode[];
    }
  | {
      kind: "resource";
      id: string;
      name: string;
      path: string;
    };

export function createId(): string {
  return crypto.randomUUID();
}

export function defaultEndpointRule(status = 200): EndpointRule {
  return { enabled: true, status, delayMs: 0, template: "" };
}

export function defaultEndpointRules(): EndpointRules {
  return {
    list: defaultEndpointRule(200),
    get: defaultEndpointRule(200),
    create: defaultEndpointRule(201),
    put: defaultEndpointRule(200),
    patch: defaultEndpointRule(200),
    delete: defaultEndpointRule(200),
  };
}

export function emptyStore(): MockStore {
  return { projects: [] };
}

export function defaultFields(): MockField[] {
  return [
    { id: createId(), name: "id", fieldType: "string", generator: "" },
    {
      id: createId(),
      name: "name",
      fieldType: "string",
      generator: "person.fullName",
    },
    {
      id: createId(),
      name: "createdAt",
      fieldType: "date",
      generator: "date.recent",
    },
  ];
}
