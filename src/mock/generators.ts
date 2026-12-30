import type { FieldType, MockField, MockRecord } from "./types";

export type GeneratorOption = {
  id: string;
  label: string;
};

const FIRST = ["Ada", "Grace", "Linus", "Alan", "Edsger", "Barbara", "Ken"];
const LAST = ["Lovelace", "Hopper", "Torvalds", "Turing", "Dijkstra", "Liskov"];
const WORDS = ["alpha", "bravo", "delta", "ember", "folio", "glyph", "harbor"];
const CITIES = ["Tehran", "Berlin", "Lisbon", "Osaka", "Nairobi", "Austin"];

export const GENERATOR_CATALOG: GeneratorOption[] = [
  { id: "", label: "None" },
  { id: "datatype.uuid", label: "datatype.uuid" },
  { id: "datatype.boolean", label: "datatype.boolean" },
  { id: "datatype.number", label: "datatype.number" },
  { id: "person.fullName", label: "person.fullName" },
  { id: "name.fullName", label: "name.fullName" },
  { id: "person.firstName", label: "person.firstName" },
  { id: "name.firstName", label: "name.firstName" },
  { id: "person.lastName", label: "person.lastName" },
  { id: "internet.email", label: "internet.email" },
  { id: "internet.userName", label: "internet.userName" },
  { id: "internet.url", label: "internet.url" },
  { id: "internet.avatar", label: "internet.avatar" },
  { id: "image.avatar", label: "image.avatar" },
  { id: "phone.number", label: "phone.number" },
  { id: "location.city", label: "location.city" },
  { id: "address.city", label: "address.city" },
  { id: "lorem.word", label: "lorem.word" },
  { id: "lorem.sentence", label: "lorem.sentence" },
  { id: "lorem.paragraph", label: "lorem.paragraph" },
  { id: "date.recent", label: "date.recent" },
  { id: "date.past", label: "date.past" },
  { id: "date.future", label: "date.future" },
  { id: "commerce.productName", label: "commerce.productName" },
  { id: "commerce.price", label: "commerce.price" },
  { id: "company.name", label: "company.name" },
  { id: "finance.amount", label: "finance.amount" },
];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)] as T;
}

function isoDaysFromNow(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

export function generateValue(generator: string, fieldType: FieldType): unknown {
  switch (generator) {
    case "datatype.uuid":
      return crypto.randomUUID();
    case "datatype.boolean":
      return Math.random() > 0.5;
    case "datatype.number":
      return Math.floor(Math.random() * 1000);
    case "person.fullName":
    case "name.fullName":
      return `${pick(FIRST)} ${pick(LAST)}`;
    case "person.firstName":
    case "name.firstName":
      return pick(FIRST);
    case "person.lastName":
      return pick(LAST);
    case "internet.email":
      return `${pick(FIRST).toLowerCase()}.${pick(LAST).toLowerCase()}@example.com`;
    case "internet.userName":
      return `${pick(FIRST).toLowerCase()}${Math.floor(Math.random() * 90 + 10)}`;
    case "internet.url":
      return `https://example.com/${pick(WORDS)}`;
    case "internet.avatar":
    case "image.avatar":
      return `https://api.dicebear.com/9.x/identicon/svg?seed=${pick(WORDS)}`;
    case "phone.number":
      return `+1-555-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    case "location.city":
    case "address.city":
      return pick(CITIES);
    case "lorem.word":
      return pick(WORDS);
    case "lorem.sentence":
      return `${pick(WORDS)} ${pick(WORDS)} ${pick(WORDS)}.`;
    case "lorem.paragraph":
      return `${pick(WORDS)} ${pick(WORDS)}. ${pick(WORDS)} ${pick(WORDS)}.`;
    case "date.recent":
      return isoDaysFromNow(-Math.floor(Math.random() * 7));
    case "date.past":
      return isoDaysFromNow(-Math.floor(Math.random() * 120 + 1));
    case "date.future":
      return isoDaysFromNow(Math.floor(Math.random() * 120 + 1));
    case "commerce.productName":
      return `${pick(WORDS)} ${pick(["kit", "pack", "suite"])}`;
    case "commerce.price":
    case "finance.amount":
      return Number((Math.random() * 200 + 1).toFixed(2));
    case "company.name":
      return `${pick(LAST)} ${pick(["Labs", "Works", "Studio"])}`;
    default:
      return fallbackForType(fieldType);
  }
}

function fallbackForType(fieldType: FieldType): unknown {
  switch (fieldType) {
    case "number":
      return Math.floor(Math.random() * 100);
    case "boolean":
      return Math.random() > 0.5;
    case "date":
      return new Date().toISOString();
    case "object":
      return {};
    case "array":
      return [];
    default:
      return pick(WORDS);
  }
}

export function generateRecords(
  fields: MockField[],
  count: number,
  startId: number,
): { records: MockRecord[]; nextId: number } {
  const records: MockRecord[] = [];
  let nextId = startId;
  for (let i = 0; i < count; i += 1) {
    const record: MockRecord = { id: String(nextId) };
    nextId += 1;
    for (const field of fields) {
      if (field.name === "id") continue;
      record[field.name] = generateValue(field.generator, field.fieldType);
    }
    records.push(record);
  }
  return { records, nextId };
}

export function filterGenerators(query: string): GeneratorOption[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return GENERATOR_CATALOG;
  return GENERATOR_CATALOG.filter(
    (item) =>
      item.id.toLowerCase().includes(needle) ||
      item.label.toLowerCase().includes(needle),
  );
}
