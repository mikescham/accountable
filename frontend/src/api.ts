export type RecordData = {
  id: string;
  name?: string;
  description?: string;
  archived_at?: string | null;
  occurred_at?: string;
  follow_up_date?: string | null;
  done?: boolean;
  type?: string;
  stage?: string;
  previous_stage?: string;
  new_stage?: string;
  entry_type?: string;
  deal_name?: string;
  subject_name?: string;
  subject_archived?: boolean;
  subject_type?: string;
  subject_id?: string;
  value_cents?: number;
  probability?: number;
  expected_close_date?: string;
  actual_close_date?: string | null;
  organization_id?: string;
  main_contact_id?: string;
  organization_name?: string;
  main_contact_name?: string;
  organization_archived_at?: string | null;
  main_contact_archived_at?: string | null;
  contact_count?: number;
  deal_count?: number;
  status?: string;
  industry?: string;
  website?: string;
  notes?: string;
  email?: string;
  phone?: string;
  job_title?: string;
  organization?: RecordData;
  main_contact?: RecordData;
  contacts?: RecordData[];
  deals?: RecordData[];
  items?: RecordData[];
  total?: number;
  page_size?: number;
  count?: number;
  expected_cents?: number | null;
  late?: boolean;
  open_value_cents?: number;
  open_expected_cents?: number;
  open_count?: number;
  overdue_count?: number;
  funnel?: Array<{ stage: string; value_cents: number }>;
  won_months?: Array<{ month: string; count: number; value_cents: number }>;
  overdue?: RecordData[];
  upcoming?: RecordData[];
  recent_activity?: RecordData[];
  columns?: Array<{
    stage: string;
    deals: RecordData[];
    count: number;
    value_cents: number;
    expected_cents: number | null;
  }>;
  [key: string]: unknown;
};
export type RecordDraft = Partial<RecordData> & { [key: string]: unknown };
export type FunnelStage = { stage: string; value_cents: number };
export type WonMonth = { month: string; count: number; value_cents: number };
export type DashboardData = {
  open_value_cents: number;
  expected_cents: number;
  open_count: number;
  overdue_count: number;
  funnel: FunnelStage[];
  won_months: WonMonth[];
  overdue: RecordData[];
  upcoming: RecordData[];
  recent_activity: RecordData[];
};
export type DealCard = RecordData & {
  id: string;
  name: string;
  stage: string;
  value_cents: number;
  probability: number;
  expected_close_date: string;
  organization_name: string;
  late: boolean;
};
export type PipelineColumn = {
  stage: string;
  deals: DealCard[];
  count: number;
  value_cents: number;
  expected_cents: number | null;
};
export type PipelineData = {
  columns: PipelineColumn[];
  open_value_cents: number;
  open_expected_cents: number;
  open_count: number;
};
export class ApiError extends Error {
  fields: Record<string, string>;
  constructor(message: string, fields: Record<string, string> = {}) {
    super(message);
    this.fields = fields;
  }
}
export async function api<T = RecordData>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Accountable-Request": "1",
      ...init?.headers,
    },
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    const payload =
      typeof data === "object" && data !== null
        ? (data as { message?: unknown; fields?: unknown })
        : {};
    const message =
      typeof payload.message === "string"
        ? payload.message
        : "The request failed";
    const fields =
      typeof payload.fields === "object" && payload.fields !== null
        ? Object.fromEntries(
            Object.entries(payload.fields).filter(
              (entry): entry is [string, string] =>
                typeof entry[1] === "string",
            ),
          )
        : {};
    throw new ApiError(message, fields);
  }
  return data as T;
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
