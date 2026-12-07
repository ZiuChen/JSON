declare module "json-bigint" {
  export interface JSONBig {
    parse: (text: string, reviver?: (key: string, value: unknown) => unknown) => unknown;
    stringify: (value: unknown, replacer?: unknown, space?: number | string) => string;
  }
  export default function JSONBigFactory(options?: Record<string, unknown>): JSONBig;
}
