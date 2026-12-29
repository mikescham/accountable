export type RecordData = Record<string, any>;
export class ApiError extends Error {
  fields: Record<string, string>;
  constructor(message: string, fields: Record<string, string> = {}) {
    super(message);
    this.fields = fields;
  }
}
export async function api<T = any>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Accountable-Request": "1", ...init?.headers },
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(data.message || "The request failed", data.fields);
  return data;
}
export const write = (path: string, method: string, body?: unknown) =>
  api(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
export const money = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
export const label = (s: string) =>
  s ? s.charAt(0).toUpperCase() + s.slice(1) : "";

export async function allChoices(path: string): Promise<RecordData[]> {
  const items: RecordData[] = [];
  for (let page = 1; ; page++) {
    const separator = path.includes("?") ? "&" : "?";
    const result = await api<{ items: RecordData[]; total: number }>(
      `${path}${separator}page_size=100&page=${page}`,
    );
    items.push(...result.items);
    if (items.length >= result.total || result.items.length === 0) return items;
  }
}
