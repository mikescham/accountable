import {
  FormEvent,
  ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { State } from "../App";
import {
  allChoices,
  ApiError,
  api,
  label,
  money,
  RecordData,
  RecordDraft,
  write,
} from "../api";

type Kind = "organizations" | "contacts" | "deals";
const stages = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
const probabilities: Record<string, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};
const columns: Record<Kind, [string, string][]> = {
  organizations: [
    ["name", "Name"],
    ["industry", "Industry"],
    ["website", "Website"],
    ["contact_count", "Contacts"],
    ["deal_count", "Deals"],
  ],
  contacts: [
    ["name", "Name"],
    ["organization", "Organization"],
    ["email", "Email"],
    ["phone", "Phone"],
    ["status", "Status"],
  ],
  deals: [
    ["name", "Name"],
    ["organization", "Organization"],
    ["main_contact", "Main contact"],
    ["stage", "Stage"],
    ["value_cents", "Value"],
    ["probability", "Probability"],
    ["expected_close_date", "Expected close"],
    ["actual_close_date", "Actual close"],
  ],
};
const singular: Record<Kind, string> = {
  organizations: "organization",
  contacts: "contact",
  deals: "deal",
};
const archiveMessage: Record<string, string> = {
  organizations:
    "Existing contacts and deals remain active, as do unfinished follow-ups.",
  contacts: "Existing linked records and unfinished follow-ups remain active.",
  deals:
    "Existing linked records and unfinished follow-ups remain active. The deal leaves the active pipeline; won history remains.",
  activities:
    "This activity leaves recent activity and follow-up tasks. Its history remains available to restore.",
};
function ActionIcon({ kind }: { kind: "edit" | "archive" | "restore" }) {
  const paths = {
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z" />
      </>
    ),
    archive: (
      <>
        <path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4" />
      </>
    ),
    restore: (
      <>
        <path d="M3 4h18v4H3zM5 8v12h14V8M12 16v-5m-3 3 3-3 3 3" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[kind]}
    </svg>
  );
}
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}
function Modal({
  labelledBy,
  close,
  children,
}: {
  labelledBy: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    return () => {
      if (typeof dialog.close === "function" && dialog.open) dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Tab") return;
        const controls = Array.from(
          e.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (!controls.length) {
          e.preventDefault();
          return;
        }
        const first = controls[0],
          last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }}
    >
      {children}
    </dialog>
  );
}
function Display({ field, row }: { field: string; row: RecordData }) {
  const rawValue =
    row[field] ??
    (field === "organization"
      ? row.organization_name
      : field === "main_contact"
        ? row.main_contact_name
        : null);
  const value = formatFieldValue(field, rawValue);
  if ((field === "stage" || field === "status") && typeof rawValue === "string")
    return <span className={`record-tag tag-${rawValue}`}>{value}</span>;
  if (field === "organization" && row.organization_id)
    return (
      <LinkedRecord
        kind="organizations"
        id={row.organization_id}
        name={value}
        archived={!!row.organization_archived_at}
      />
    );
  if (field === "main_contact" && row.main_contact_id)
    return (
      <LinkedRecord
        kind="contacts"
        id={row.main_contact_id}
        name={value}
        archived={!!row.main_contact_archived_at}
      />
    );
  return (
    <>
      {value}
      {field === "expected_close_date" && row.late && (
        <>
          {" "}
          <span className="late">Late</span>
        </>
      )}
    </>
  );
}

function formatFieldValue(field: string, value: unknown): string | number {
  if (field === "value_cents" && typeof value === "number") return money(value);
  if (field === "probability" && typeof value === "number") return `${value}%`;
  if ((field === "stage" || field === "status") && typeof value === "string")
    return label(value);
  if (typeof value === "string" || typeof value === "number") return value;
  return "—";
}

function LinkedRecord({
  kind,
  id,
  name,
  archived,
}: {
  kind: "organizations" | "contacts" | "deals";
  id: unknown;
  name: string | number;
  archived: boolean;
}) {
  return (
    <>
      <Link to={`/${kind}/${String(id)}`}>{name}</Link>{" "}
      {archived && <span className="badge">Archived</span>}
    </>
  );
}
export function ArchiveButton({
  kind,
  row,
  refresh,
}: {
  kind: string;
  row: RecordData;
  refresh: () => void | Promise<unknown>;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const archived = !!row.archived_at;
  async function act() {
    if (busy) return;
    if (
      !archived &&
      !window.confirm(
        `Archive ${row.name || row.description}? ${archiveMessage[kind]}`,
      )
    )
      return;
    setBusy(true);
    try {
      await write(
        `/${kind}/${row.id}/${archived ? "restore" : "archive"}`,
        "POST",
      );
      setError("");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="link-button" onClick={act} disabled={busy}>
        <ActionIcon kind={archived ? "restore" : "archive"} />
        {archived ? "Restore" : "Archive"}
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}

type RecordFieldProps = {
  values: RecordDraft;
  set: (key: string, value: string | number) => void;
  fieldError: (field: string) => ReactNode;
  error: ApiError | null;
  formId: string;
  record?: RecordData;
  organizations: RecordData[];
  organizationsError?: string;
  people: RecordData[];
  peopleError?: string;
  setValues: React.Dispatch<React.SetStateAction<RecordDraft>>;
};

function OrganizationSelector(props: RecordFieldProps) {
  const { values, error, formId, record, organizations, organizationsError } =
    props;
  return (
    <label>
      Organization
      <select
        aria-label="Organization"
        aria-invalid={!!error?.fields?.organization_id}
        aria-describedby={
          error?.fields?.organization_id
            ? `${formId}-organization_id-error`
            : undefined
        }
        required
        value={String(values.organization_id ?? "")}
        disabled={!!record}
        onChange={(event) =>
          props.setValues((current) => ({
            ...current,
            organization_id: event.target.value,
            main_contact_id: "",
          }))
        }
      >
        <option value="">Select organization</option>
        {record?.organization &&
          typeof record.organization === "object" &&
          "archived_at" in record.organization &&
          record.organization.archived_at && (
            <option value={String(record.organization.id)}>
              {String(record.organization.name)} (Archived)
            </option>
          )}
        {organizations.map((organization) => (
          <option key={String(organization.id)} value={String(organization.id)}>
            {String(organization.name)}
          </option>
        ))}
      </select>
      {organizationsError && (
        <span role="alert">
          Could not load organizations: {organizationsError}
        </span>
      )}
      {props.fieldError("organization_id")}
    </label>
  );
}

function OrganizationFields({ values, set, fieldError }: RecordFieldProps) {
  return (
    <>
      {["website", "industry", "notes"].map((field) => (
        <label key={field}>
          {label(field)}
          {field === "notes" ? (
            <textarea
              aria-label="Notes"
              value={String(values.notes ?? "")}
              onChange={(event) => set("notes", event.target.value)}
            />
          ) : (
            <input
              aria-label={label(field)}
              value={String(values[field] ?? "")}
              onChange={(event) => set(field, event.target.value)}
            />
          )}
          {fieldError(field)}
        </label>
      ))}
    </>
  );
}

function ContactFields({ values, set, fieldError }: RecordFieldProps) {
  return (
    <>
      <label>
        Status
        <select
          aria-label="Status"
          value={String(values.status)}
          onChange={(event) => set("status", event.target.value)}
        >
          {["lead", "qualified", "customer"].map((status) => (
            <option key={status} value={status}>
              {label(status)}
            </option>
          ))}
        </select>
        {fieldError("status")}
      </label>
      {["email", "phone", "job_title"].map((field) => (
        <label key={field}>
          {label(field.replaceAll("_", " "))}
          <input
            aria-label={label(field.replaceAll("_", " "))}
            type={field === "email" ? "email" : "text"}
            value={String(values[field] ?? "")}
            onChange={(event) => set(field, event.target.value)}
          />
          {fieldError(field)}
        </label>
      ))}
    </>
  );
}

function DealFields(props: RecordFieldProps) {
  const { values, error, formId, record, people, peopleError, set, setValues } =
    props;
  return (
    <>
      <label>
        Main contact
        <select
          aria-label="Main contact"
          aria-invalid={!!error?.fields?.main_contact_id}
          aria-describedby={
            error?.fields?.main_contact_id
              ? `${formId}-main_contact_id-error`
              : undefined
          }
          required
          value={String(values.main_contact_id ?? "")}
          onChange={(event) => set("main_contact_id", event.target.value)}
        >
          <option value="">Select contact</option>
          {record?.main_contact &&
            typeof record.main_contact === "object" &&
            "archived_at" in record.main_contact &&
            record.main_contact.archived_at && (
              <option value={String(record.main_contact.id)}>
                {String(record.main_contact.name)} (Archived)
              </option>
            )}
          {people.map((person) => (
            <option key={String(person.id)} value={String(person.id)}>
              {String(person.name)}
            </option>
          ))}
        </select>
        {peopleError && (
          <span role="alert">Could not load contacts: {peopleError}</span>
        )}
        {props.fieldError("main_contact_id")}
      </label>
      <label>
        Stage
        <select
          aria-label="Stage"
          value={String(values.stage)}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              stage: event.target.value,
              probability: probabilities[event.target.value],
            }))
          }
        >
          {stages.map((stage) => (
            <option key={stage} value={stage}>
              {label(stage)}
            </option>
          ))}
        </select>
        {props.fieldError("stage")}
      </label>
      <label>
        Value (USD)
        <input
          aria-label="Value (USD)"
          required
          type="number"
          min="0"
          step="0.01"
          value={Number(values.value_cents) / 100}
          onChange={(event) =>
            set("value_cents", Math.round(Number(event.target.value) * 100))
          }
        />
        {props.fieldError("value_cents")}
      </label>
      <label>
        Probability (%)
        <input
          aria-label="Probability (%)"
          required
          type="number"
          min="0"
          max="100"
          step="1"
          value={Number(values.probability)}
          onChange={(event) => set("probability", Number(event.target.value))}
        />
        {props.fieldError("probability")}
      </label>
      <label>
        Expected close date
        <input
          aria-label="Expected close date"
          required
          type="date"
          value={String(values.expected_close_date ?? "")}
          onChange={(event) => set("expected_close_date", event.target.value)}
        />
        {props.fieldError("expected_close_date")}
      </label>
    </>
  );
}

function RecordFields({ kind, ...props }: RecordFieldProps & { kind: Kind }) {
  if (kind === "organizations") return <OrganizationFields {...props} />;
  return (
    <>
      <OrganizationSelector {...props} />
      {kind === "contacts" ? (
        <ContactFields {...props} />
      ) : (
        <DealFields {...props} />
      )}
    </>
  );
}

function RecordNameField({
  values,
  error,
  formId,
  set,
  fieldError,
}: Pick<
  RecordFieldProps,
  "values" | "error" | "formId" | "set" | "fieldError"
>) {
  return (
    <label>
      Name{" "}
      <input
        aria-label="Name"
        aria-invalid={!!error?.fields?.name}
        aria-describedby={
          error?.fields?.name ? `${formId}-name-error` : undefined
        }
        required
        value={String(values.name ?? "")}
        onChange={(event) => set("name", event.target.value)}
      />
      {fieldError("name")}
    </label>
  );
}

function RecordForm({
  kind,
  record,
  initialStage,
  close,
}: {
  kind: Kind;
  record?: RecordData;
  initialStage?: string;
  close: () => void;
}) {
  const refresh = useRefresh();
  const initial = {
    name: "",
    website: "",
    industry: "",
    notes: "",
    email: "",
    phone: "",
    job_title: "",
    status: "lead",
    organization_id: "",
    main_contact_id: "",
    stage: initialStage || "new",
    value_cents: 0,
    probability: probabilities[initialStage || "new"],
    expected_close_date: "",
    ...record,
  };
  const [values, setValues] = useState<RecordDraft>(initial);
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const formId = useId();
  const orgs = useQuery({
    queryKey: ["choices", "organizations"],
    queryFn: () => allChoices("/organizations"),
    enabled: kind !== "organizations",
  });
  const people = useQuery({
    queryKey: ["choices", "contacts", values.organization_id],
    queryFn: () =>
      allChoices(
        `/contacts?organization_id=${encodeURIComponent(String(values.organization_id ?? ""))}`,
      ),
    enabled: kind === "deals" && !!values.organization_id,
  });
  const set = (key: string, value: string | number) =>
    setValues((v) => ({ ...v, [key]: value }));
  const fieldError = (field: string) =>
    error?.fields?.[field] ? (
      <small id={`${formId}-${field}-error`} className="field-error">
        {error.fields[field]}
      </small>
    ) : null;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setSaving(true);
    const keys =
      kind === "organizations"
        ? ["name", "website", "industry", "notes"]
        : kind === "contacts"
          ? ["name", "organization_id", "status", "email", "phone", "job_title"]
          : [
              "name",
              "organization_id",
              "main_contact_id",
              "stage",
              "value_cents",
              "probability",
              "expected_close_date",
            ];
    const data = Object.fromEntries(
      keys.map((key) => [
        key,
        values[key] === "" &&
        [
          "email",
          "website",
          "industry",
          "notes",
          "phone",
          "job_title",
        ].includes(key)
          ? null
          : values[key],
      ]),
    );
    if (record) delete data.organization_id;
    try {
      await write(
        `/${kind}${record ? `/${record.id}` : ""}`,
        record ? "PATCH" : "POST",
        data,
      );
      refresh();
      close();
    } catch (e) {
      setError(e as ApiError);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal labelledBy="form-title" close={close}>
      <div className="panel-heading">
        <h2 id="form-title">
          {record ? "Edit" : "Add"} {singular[kind]}
        </h2>
        <button aria-label="Close" onClick={close}>
          ×
        </button>
      </div>
      <form onSubmit={submit}>
        <RecordNameField
          values={values}
          error={error}
          formId={formId}
          set={set}
          fieldError={fieldError}
        />
        <RecordFields
          kind={kind}
          values={values}
          set={set}
          setValues={setValues}
          error={error}
          formId={formId}
          record={record}
          fieldError={fieldError}
          organizations={orgs.data ?? []}
          organizationsError={orgs.error?.message}
          people={people.data ?? []}
          peopleError={people.error?.message}
        />
        {error && <div role="alert">{error.message}</div>}
        <div className="actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="button" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
type RecordList = { items: RecordData[]; total: number; page_size: number };

function RecordsToolbar({
  kind,
  query,
  archived,
  status,
  setQuery,
  setArchived,
  setStatus,
  setPage,
}: {
  kind: Kind;
  query: string;
  archived: boolean;
  status: string;
  setQuery: (value: string) => void;
  setArchived: (value: boolean) => void;
  setStatus: (value: string) => void;
  setPage: (value: number) => void;
}) {
  return (
    <div className="toolbar">
      <input
        aria-label={`Search ${kind}`}
        placeholder={`Search ${kind}`}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(1);
        }}
      />
      <button
        onClick={() => {
          setArchived(!archived);
          setPage(1);
        }}
      >
        {archived ? "Show active" : "Show archived"}
      </button>
      {kind === "contacts" && (
        <select
          aria-label="Status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {["lead", "qualified", "customer"].map((item) => (
            <option key={item} value={item}>
              {label(item)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function RecordTableRow({
  kind,
  row,
  archived,
  edit,
  refresh,
}: {
  kind: Kind;
  row: RecordData;
  archived: boolean;
  edit: (id: string) => void;
  refresh: () => void | Promise<unknown>;
}) {
  return (
    <tr>
      {columns[kind].map(([key]) => (
        <td key={key} className={`field-${key}`}>
          {key === "name" ? (
            <Link to={`/${kind}/${row.id}`}>{row.name}</Link>
          ) : (
            <Display field={key} row={row} />
          )}
        </td>
      ))}
      <td className="row-actions">
        {!archived && (
          <button className="link-button" onClick={() => edit(row.id)}>
            <ActionIcon kind="edit" />
            Edit
          </button>
        )}
        <ArchiveButton kind={kind} row={row} refresh={refresh} />
      </td>
    </tr>
  );
}

function RecordsResults({
  kind,
  data,
  rows,
  archived,
  sort,
  direction,
  page,
  setPage,
  changeSort,
  edit,
  refresh,
}: {
  kind: Kind;
  data: RecordList;
  rows: RecordData[];
  archived: boolean;
  sort: string;
  direction: string;
  page: number;
  setPage: (value: number) => void;
  changeSort: (field: string) => void;
  edit: (id: string) => void;
  refresh: () => void | Promise<unknown>;
}) {
  return (
    <>
      <div className="table-wrap">
        <table className={`records-table records-${kind}`}>
          <thead>
            <tr>
              {columns[kind].map(([key, title]) => (
                <th key={key} className={`field-${key}`}>
                  <button className="sort" onClick={() => changeSort(key)}>
                    {title}
                    {sort === key ? (direction === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <RecordTableRow
                key={row.id}
                kind={kind}
                row={row}
                archived={archived}
                edit={edit}
                refresh={refresh}
              />
            ))}
          </tbody>
        </table>
      </div>
      {data.total === 0 && (
        <p>
          No {archived ? "archived " : ""}
          {kind} found.
        </p>
      )}
      <div className="pagination">
        <span>
          {data.total} results · Page {page}
        </span>
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <button
          disabled={page * data.page_size >= data.total}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}

export function Records({ kind }: { kind: Kind }) {
  const [params] = useSearchParams();
  const [editing, setEditing] = useState<RecordData | RecordDraft | null>(
    params.get("new") ? {} : null,
  );
  const [editError, setEditError] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("name");
  const [direction, setDirection] = useState("asc");
  const [page, setPage] = useState(1);
  const [archived, setArchived] = useState(false);
  const [status, setStatus] = useState("");
  const search = new URLSearchParams({
    q,
    sort,
    direction,
    page: String(page),
    archive: archived ? "archived" : "active",
    ...(status ? { status } : {}),
  });
  const list = useQuery({
    queryKey: [kind, search.toString()],
    queryFn: () => api<RecordList>(`/${kind}?${search}`),
  });
  const refresh = useRefresh();
  const table = useReactTable<RecordData>({
    data: list.data?.items ?? [],
    columns: columns[kind].map(([key]) => ({
      id: key,
      accessorFn: (row) => row[key],
    })),
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    manualPagination: true,
  });
  async function editRow(id: string) {
    try {
      setEditing(await api<RecordData>(`/${kind}/${id}`));
      setEditError("");
    } catch (e) {
      setEditError((e as Error).message);
    }
  }
  function changeSort(field: string) {
    setDirection(field === sort && direction === "asc" ? "desc" : "asc");
    setSort(field);
    setPage(1);
  }
  return (
    <div className="record-list">
      <div className="page-title">
        <div>
          <h1>{label(kind)}</h1>
          <p className="list-subtitle">
            {kind === "organizations"
              ? "Companies and their relationships"
              : kind === "contacts"
                ? "People and their next steps"
                : "Opportunities across your pipeline"}
          </p>
        </div>
        <button className="button" onClick={() => setEditing({})}>
          + Add {singular[kind]}
        </button>
      </div>
      <section className="panel">
        <div className="list-heading">
          <h2>
            {archived ? "Archived" : "All"} {kind}
          </h2>
          <span className="badge">{list.data?.total ?? "…"} records</span>
        </div>
        {editError && <p role="alert">Could not open record: {editError}</p>}
        <RecordsToolbar
          kind={kind}
          query={q}
          archived={archived}
          status={status}
          setQuery={setQ}
          setArchived={setArchived}
          setStatus={setStatus}
          setPage={setPage}
        />
        <State pending={list.isPending} error={list.error}>
          {list.data && (
            <RecordsResults
              kind={kind}
              data={list.data}
              rows={table.getRowModel().rows.map(({ original }) => original)}
              archived={archived}
              sort={sort}
              direction={direction}
              page={page}
              setPage={setPage}
              changeSort={changeSort}
              edit={editRow}
              refresh={refresh}
            />
          )}
        </State>
      </section>
      {editing && (
        <RecordForm
          kind={kind}
          record={
            typeof editing.id === "string" ? (editing as RecordData) : undefined
          }
          close={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function ActivityForm({
  kind,
  subjectId,
  record,
  close,
}: {
  kind: "contacts" | "deals";
  subjectId: string;
  record?: RecordData;
  close: () => void;
}) {
  const refresh = useRefresh();
  const [values, setValues] = useState<RecordDraft>({
    type: "note",
    description: "",
    occurred_at: new Date()
      .toLocaleString("sv-SE")
      .slice(0, 16)
      .replace(" ", "T"),
    follow_up_date: "",
    done: false,
    ...record,
    ...(record
      ? {
          occurred_at: new Date(record.occurred_at ?? "")
            .toLocaleString("sv-SE")
            .slice(0, 16)
            .replace(" ", "T"),
        }
      : {}),
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const body: RecordDraft = {
      type: values.type,
      description: values.description,
      follow_up_date: values.follow_up_date || null,
      done: values.done,
    };
    const originalTime =
      record &&
      new Date(record.occurred_at ?? "")
        .toLocaleString("sv-SE")
        .slice(0, 16)
        .replace(" ", "T");
    if (!record || values.occurred_at !== originalTime)
      body.occurred_at = new Date(
        String(values.occurred_at ?? ""),
      ).toISOString();
    if (!record)
      body[kind === "contacts" ? "contact_id" : "deal_id"] = subjectId;
    try {
      await write(
        `/activities${record ? `/${record.id}` : ""}`,
        record ? "PATCH" : "POST",
        body,
      );
      refresh();
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal labelledBy="activity-title" close={close}>
      <h2 id="activity-title">{record ? "Edit activity" : "Log activity"}</h2>
      <form onSubmit={submit}>
        <label>
          Type
          <select
            value={String(values.type ?? "note")}
            onChange={(e) => setValues({ ...values, type: e.target.value })}
          >
            {["note", "call", "email"].map((x) => (
              <option key={x} value={x}>
                {label(x)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Description
          <textarea
            required
            value={String(values.description ?? "")}
            onChange={(e) =>
              setValues({ ...values, description: e.target.value })
            }
          />
        </label>
        <label>
          When
          <input
            required
            type="datetime-local"
            value={String(values.occurred_at ?? "")}
            onChange={(e) =>
              setValues({ ...values, occurred_at: e.target.value })
            }
          />
        </label>
        <label>
          Follow-up date
          <input
            type="date"
            value={String(values.follow_up_date ?? "")}
            onChange={(e) =>
              setValues({ ...values, follow_up_date: e.target.value })
            }
          />
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={Boolean(values.done)}
            onChange={(e) => setValues({ ...values, done: e.target.checked })}
          />{" "}
          Done
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="button" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function DetailFields({ row }: { row: RecordData }) {
  const fields = [
    "website",
    "industry",
    "notes",
    "email",
    "phone",
    "job_title",
    "status",
    "stage",
    "value_cents",
    "probability",
    "expected_close_date",
    "actual_close_date",
  ];
  return (
    <dl>
      {Object.entries(row)
        .filter(([key]) => fields.includes(key))
        .map(([key]) => (
          <div key={key}>
            <dt>
              {key === "value_cents"
                ? "Value (USD)"
                : label(key.replaceAll("_", " "))}
            </dt>
            <dd>
              <Display field={key} row={row} />
            </dd>
          </div>
        ))}
      {row.organization && (
        <div>
          <dt>Organization</dt>
          <dd>
            <LinkedRecord
              kind="organizations"
              id={row.organization.id}
              name={row.organization.name ?? ""}
              archived={!!row.organization.archived_at}
            />
          </dd>
        </div>
      )}
      {row.main_contact && (
        <div>
          <dt>Main contact</dt>
          <dd>
            <LinkedRecord
              kind="contacts"
              id={row.main_contact.id}
              name={row.main_contact.name ?? ""}
              archived={!!row.main_contact.archived_at}
            />
          </dd>
        </div>
      )}
    </dl>
  );
}

function RelatedItems({
  title,
  kind,
  items,
}: {
  title: string;
  kind: "contacts" | "deals";
  items: RecordData[];
}) {
  return (
    <>
      <h3>
        {title} <span className="badge">{items.length}</span>
      </h3>
      {items.length ? (
        items.map((item) => (
          <p key={item.id}>
            <LinkedRecord
              kind={kind}
              id={item.id}
              name={item.name ?? ""}
              archived={!!item.archived_at}
            />
          </p>
        ))
      ) : (
        <p>No {title.toLowerCase()}.</p>
      )}
    </>
  );
}

function RecordDetailsPanel({ kind, row }: { kind: Kind; row: RecordData }) {
  return (
    <section className="panel">
      <h2>Details</h2>
      <DetailFields row={row} />
      {kind === "contacts" && (
        <RelatedItems title="Deals" kind="deals" items={row.deals ?? []} />
      )}
    </section>
  );
}

function OrganizationRelationships({ row }: { row: RecordData }) {
  return (
    <section className="panel related-panel">
      <h2>Relationships</h2>
      <RelatedItems
        title="Contacts"
        kind="contacts"
        items={row.contacts ?? []}
      />
      <RelatedItems title="Deals" kind="deals" items={row.deals ?? []} />
    </section>
  );
}

function TimelineEvent({
  event,
  edit,
  done,
  refresh,
}: {
  event: RecordData;
  edit: (event: RecordData) => void;
  done: (id: string) => void;
  refresh: () => void | Promise<unknown>;
}) {
  return (
    <div className="event" key={event.id}>
      <strong>
        {event.entry_type === "stage_event"
          ? `Moved from ${label(event.previous_stage ?? "")} to ${label(event.new_stage ?? "")}`
          : `${label(event.type ?? "")}: ${event.description ?? ""}`}
      </strong>
      {event.deal_name && <p>{event.deal_name}</p>}
      <p>{new Date(event.occurred_at ?? "").toLocaleString()}</p>
      {event.follow_up_date && (
        <p>
          Follow-up: {event.follow_up_date} {event.done ? "· Done" : ""}
        </p>
      )}
      {event.entry_type === "activity" && (
        <div className="actions">
          {!event.archived_at && (
            <>
              <button onClick={() => edit(event)}>
                <ActionIcon kind="edit" /> Edit
              </button>
              {!event.done && (
                <button onClick={() => done(event.id)}>Done</button>
              )}
            </>
          )}
          <ArchiveButton kind="activities" row={event} refresh={refresh} />
        </div>
      )}
    </div>
  );
}

function TimelinePanel({
  row,
  timeline,
  pending,
  error,
  actionError,
  archived,
  setArchived,
  edit,
  log,
  done,
  refresh,
}: {
  row: RecordData;
  timeline: RecordData[];
  pending: boolean;
  error: Error | null;
  actionError: string;
  archived: boolean;
  setArchived: (archived: boolean) => void;
  edit: (event: RecordData) => void;
  log: () => void;
  done: (id: string) => void;
  refresh: () => void | Promise<unknown>;
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Timeline</h2>
        <div className="actions">
          <button onClick={() => setArchived(!archived)}>
            {archived ? "Active activity" : "Archived activity"}
          </button>
          {!row.archived_at && (
            <button className="button" onClick={log}>
              + Log activity
            </button>
          )}
        </div>
      </div>
      <State pending={pending} error={error}>
        {actionError && <p role="alert">{actionError}</p>}
        {timeline.length === 0 && <p>No activity yet.</p>}
        {timeline.map((event) => (
          <TimelineEvent
            key={event.id}
            event={event}
            edit={edit}
            done={done}
            refresh={refresh}
          />
        ))}
      </State>
    </section>
  );
}

function RecordDetailView({
  kind,
  id,
  row,
  timeline,
  timelinePending,
  timelineError,
  actionError,
  archivedActivities,
  setArchivedActivities,
  refresh,
  done,
}: {
  kind: Kind;
  id: string;
  row: RecordData;
  timeline: RecordData[];
  timelinePending: boolean;
  timelineError: Error | null;
  actionError: string;
  archivedActivities: boolean;
  setArchivedActivities: (archived: boolean) => void;
  refresh: () => void | Promise<unknown>;
  done: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [activity, setActivity] = useState<RecordData | RecordDraft | null>(
    null,
  );
  return (
    <div className="record-detail">
      <div className="page-title">
        <div>
          <Link to={`/${kind}`}>← {label(kind)}</Link>
          <h1>
            {row.name}{" "}
            {row.archived_at && <span className="badge">Archived</span>}
          </h1>
        </div>
        <div className="actions">
          {!row.archived_at && (
            <button onClick={() => setEditing(true)}>
              <ActionIcon kind="edit" /> Edit
            </button>
          )}
          <ArchiveButton kind={kind} row={row} refresh={refresh} />
        </div>
      </div>
      <div className="detail-grid">
        <RecordDetailsPanel kind={kind} row={row} />
        {kind === "organizations" ? (
          <OrganizationRelationships row={row} />
        ) : (
          <TimelinePanel
            row={row}
            timeline={timeline}
            pending={timelinePending}
            error={timelineError}
            actionError={actionError}
            archived={archivedActivities}
            setArchived={setArchivedActivities}
            edit={setActivity}
            log={() => setActivity({})}
            done={done}
            refresh={refresh}
          />
        )}
      </div>
      {editing && (
        <RecordForm kind={kind} record={row} close={() => setEditing(false)} />
      )}
      {activity && kind !== "organizations" && (
        <ActivityForm
          kind={kind}
          subjectId={id}
          record={
            typeof activity.id === "string"
              ? (activity as RecordData)
              : undefined
          }
          close={() => setActivity(null)}
        />
      )}
    </div>
  );
}

export function Detail({ kind }: { kind: Kind }) {
  const { id = "" } = useParams();
  const refresh = useRefresh();
  const [archivedActivities, setArchivedActivities] = useState(false);
  const [actionError, setActionError] = useState("");
  const item = useQuery({
    queryKey: [kind, id],
    queryFn: () => api<RecordData>(`/${kind}/${id}`),
  });
  const timeline = useQuery({
    queryKey: [kind, id, "timeline", archivedActivities],
    queryFn: () =>
      api<{ items: RecordData[] }>(
        `/${kind}/${id}/timeline?archive=${archivedActivities ? "archived" : "active"}`,
      ),
    enabled: kind !== "organizations",
  });
  async function done(activityId: string) {
    try {
      await write(`/activities/${activityId}`, "PATCH", { done: true });
      await refresh();
    } catch (reason) {
      setActionError((reason as Error).message);
    }
  }
  return (
    <State pending={item.isPending} error={item.error}>
      {item.data && (
        <RecordDetailView
          kind={kind}
          id={id}
          row={item.data}
          timeline={timeline.data?.items ?? []}
          timelinePending={timeline.isPending}
          timelineError={timeline.error}
          actionError={actionError}
          archivedActivities={archivedActivities}
          setArchivedActivities={setArchivedActivities}
          refresh={refresh}
          done={done}
        />
      )}
    </State>
  );
}
export { ActivityForm, RecordForm };
