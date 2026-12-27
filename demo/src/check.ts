/** The part of JSON Schema that the server uses (server/src/schemas.ts). */
interface Schema {
  readonly type?: string | readonly string[];
  readonly enum?: readonly unknown[];
  readonly const?: unknown;
  readonly anyOf?: readonly Schema[];
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly pattern?: string;
  readonly format?: 'uuid' | 'date';
  readonly minimum?: number;
  readonly maximum?: number;
  readonly properties?: Readonly<Record<string, Schema>>;
  readonly required?: readonly string[];
  readonly additionalProperties?: boolean;
  readonly items?: Schema;
  readonly minItems?: number;
  readonly maxItems?: number;
  readonly uniqueItems?: boolean;
}

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** Names the type of a value the way a schema does. */
function typeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return Number.isInteger(value) ? 'integer' : typeof value;
}

/** Tells whether a text is a day that exists, written YYYY-MM-DD. */
function isDay(text: string): boolean {
  const day = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(text) && text.length === 10;
}

/** Tells whether a value is what a schema describes, as the server would. */
export function fits(schema: object, value: unknown): boolean {
  const wanted = schema as Schema;
  const type = typeOf(value);
  const types = typeof wanted.type === 'string' ? [wanted.type] : wanted.type;
  if (types && !types.includes(type) && !(type === 'integer' && types.includes('number')))
    return false;
  if ('const' in wanted && value !== wanted.const) return false;
  if (wanted.enum && !wanted.enum.includes(value)) return false;
  if (wanted.anyOf && !wanted.anyOf.some((one) => fits(one, value))) return false;
  if (typeof value === 'string') return fitsText(wanted, value);
  if (typeof value === 'number')
    return value >= (wanted.minimum ?? -Infinity) && value <= (wanted.maximum ?? Infinity);
  if (Array.isArray(value)) return fitsList(wanted, value);
  return value === null || typeof value !== 'object' || fitsObject(wanted, value);
}

/** Checks the length and the form of a text. */
function fitsText({ minLength = 0, maxLength = Infinity, pattern, format }: Schema, text: string) {
  const { length } = [...text];
  if (length < minLength || length > maxLength) return false;
  if (pattern && !new RegExp(pattern, 'u').test(text)) return false;
  if (format === 'uuid') return UUID.test(text);
  return format !== 'date' || isDay(text);
}

/** Checks the lines of a list. */
function fitsList(schema: Schema, list: readonly unknown[]): boolean {
  const { items, minItems = 0, maxItems = Infinity, uniqueItems } = schema;
  if (list.length < minItems || list.length > maxItems) return false;
  if (uniqueItems && new Set(list).size !== list.length) return false;
  return !items || list.every((one) => fits(items, one));
}

/** Checks the properties of an object. */
function fitsObject(schema: Schema, value: object): boolean {
  const { properties = {}, required = [], additionalProperties = true } = schema;
  const given = Object.entries(value).filter(([, one]) => one !== undefined);
  const names = given.map(([name]) => name);
  if (!required.every((name) => names.includes(name))) return false;
  return given.every(([name, one]) => {
    const wanted = Object.hasOwn(properties, name) ? properties[name] : undefined;
    return wanted ? fits(wanted, one) : additionalProperties;
  });
}
