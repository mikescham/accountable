import { useState } from "react";
import {
  CollisionDetection,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { State } from "../App";
import {
  api,
  DashboardData,
  DealCard,
  label,
  money,
  PipelineColumn,
  PipelineData,
  write,
} from "../api";
import { RecordForm } from "./Records";
import { Funnel } from "./Funnel";

function Card({
  deal,
  columns,
  move,
  pending,
}: {
  deal: DealCard;
  columns: PipelineColumn[];
  move: (id: string, stage: string, position: number) => void;
  pending: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: deal.id, disabled: pending });
  const [stage, setStage] = useState(deal.stage);
  const [position, setPosition] = useState("0");
  return (
    <article
      ref={setNodeRef}
      className="deal-card"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
      }}
    >
      <div className="card-heading">
        <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
        <button
          className="drag"
          disabled={pending}
          aria-label={`Drag ${deal.name}`}
          {...attributes}
          {...listeners}
        >
          ⠿
        </button>
      </div>
      <p>
        {deal.organization_name}{" "}
        {deal.organization_archived_at && (
          <span className="badge">Archived</span>
        )}
      </p>
      <strong>{money(deal.value_cents)}</strong>
      <p>
        Close {deal.expected_close_date}{" "}
        {deal.late && <span className="late">Late</span>}
      </p>
      <div className="progress">
        <span style={{ width: `${deal.probability}%` }} />
      </div>
      <small>{deal.probability}% probability</small>
      <details>
        <summary>Move deal</summary>
        <label>
          Stage
          <select value={stage} onChange={(e) => setStage(e.target.value)}>
            {columns.map((c) => (
              <option value={c.stage} key={c.stage}>
                {label(c.stage)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Position
          <input
            type="number"
            min="1"
            value={Number(position) + 1}
            onChange={(e) =>
              setPosition(String(Math.max(0, Number(e.target.value) - 1)))
            }
          />
        </label>
        <button
          disabled={pending}
          onClick={() => move(deal.id, stage, Number(position))}
        >
          Move
        </button>
      </details>
    </article>
  );
}
function DragPreview({ deal }: { deal: DealCard }) {
  return (
    <article className="deal-card drag-preview" aria-hidden="true">
      <div className="card-heading">
        <b>{deal.name}</b>
        <span>⠿</span>
      </div>
      <p>
        {deal.organization_name}{" "}
        {deal.organization_archived_at && (
          <span className="badge">Archived</span>
        )}
      </p>
      <strong>{money(deal.value_cents)}</strong>
      <p>
        Close {deal.expected_close_date}{" "}
        {deal.late && <span className="late">Late</span>}
      </p>
      <div className="progress">
        <span style={{ width: `${deal.probability}%` }} />
      </div>
      <small>{deal.probability}% probability</small>
    </article>
  );
}
function DropPlaceholder({ stage, height }: { stage: string; height: number }) {
  const { setNodeRef } = useDroppable({ id: `preview-${stage}` });
  return (
    <div
      ref={setNodeRef}
      className="drop-placeholder"
      style={{ height }}
      aria-hidden="true"
    />
  );
}
export function Column({
  column,
  columns,
  move,
  add,
  pending,
  previewPosition,
  previewHeight,
}: {
  column: PipelineColumn;
  columns: PipelineColumn[];
  move: (id: string, stage: string, position: number) => void;
  add: (stage: string) => void;
  pending: boolean;
  previewPosition: number | null;
  previewHeight: number;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `column-${column.stage}` });
  return (
    <section
      className={`pipeline-column ${isOver ? "over" : ""}`}
      ref={setNodeRef}
    >
      <div className="column-heading">
        <h2>
          {label(column.stage)} <span className="badge">{column.count}</span>
        </h2>
        <strong>{money(column.value_cents)}</strong>
        <p>
          {column.expected_cents === null
            ? `${label(column.stage)} value`
            : `Expected ${money(column.expected_cents)}`}
        </p>
      </div>
      <SortableContext
        items={column.deals.map((d) => d.id)}
        strategy={verticalListSortingStrategy}
      >
        {column.deals.map((d, index) => (
          <div key={d.id}>
            {previewPosition === index && (
              <DropPlaceholder stage={column.stage} height={previewHeight} />
            )}
            <Card
              key={d.id}
              deal={d}
              columns={columns}
              move={move}
              pending={pending}
            />
          </div>
        ))}
        {previewPosition === column.deals.length && (
          <DropPlaceholder stage={column.stage} height={previewHeight} />
        )}
      </SortableContext>
      {column.deals.length === 0 && (
        <p className="empty-column">No deals in this stage.</p>
      )}
      <button className="add-card" onClick={() => add(column.stage)}>
        + Add deal
      </button>
    </section>
  );
}
export function optimistic(
  data: PipelineData,
  id: string,
  stage: string,
  position: number,
) {
  const copy = structuredClone(data);
  let deal: DealCard | undefined;
  for (const col of copy.columns) {
    const index = col.deals.findIndex((d) => d.id === id);
    if (index >= 0) deal = col.deals.splice(index, 1)[0];
  }
  if (!deal) return data;
  const defaults: Record<string, number> = {
    new: 10,
    qualified: 25,
    proposal: 50,
    negotiation: 75,
    won: 100,
    lost: 0,
  };
  if (deal.stage !== stage) {
    deal.stage = stage;
    deal.probability = defaults[stage];
  }
  const dest = copy.columns.find((c) => c.stage === stage);
  if (!dest) return data;
  dest.deals.splice(Math.min(position, dest.deals.length), 0, deal);
  for (const col of copy.columns) {
    col.count = col.deals.length;
    col.value_cents = col.deals.reduce((n, d) => n + d.value_cents, 0);
    col.expected_cents = ["won", "lost"].includes(col.stage)
      ? null
      : col.deals.reduce(
          (n, d) => n + Math.floor((d.value_cents * d.probability + 50) / 100),
          0,
        );
  }
  copy.open_count = copy.columns.slice(0, 4).reduce((n, c) => n + c.count, 0);
  copy.open_value_cents = copy.columns
    .slice(0, 4)
    .reduce((n, c) => n + c.value_cents, 0);
  copy.open_expected_cents = copy.columns
    .slice(0, 4)
    .reduce((n, c) => n + (c.expected_cents ?? 0), 0);
  return copy;
}

export function findDeal(columns: PipelineColumn[], id: string) {
  return columns
    .flatMap((column) => column.deals)
    .find((deal) => deal.id === id);
}

export function findDropColumn(columns: PipelineColumn[], target: string) {
  return columns.find(
    (column) =>
      `column-${column.stage}` === target ||
      column.deals.some((deal) => deal.id === target),
  );
}

export function insertionPosition(column: PipelineColumn, target: string) {
  const index = column.deals.findIndex((deal) => deal.id === target);
  return index < 0 ? column.deals.length : index;
}

export function reorderPosition(
  column: PipelineColumn,
  draggedId: string,
  target: string,
) {
  const ids = column.deals
    .filter((deal) => deal.id !== draggedId)
    .map((deal) => deal.id);
  const index = ids.indexOf(target);
  return index < 0 ? ids.length : index;
}

export function Pipeline() {
  const qc = useQueryClient();
  const [newStage, setNewStage] = useState("");
  const [error, setError] = useState("");
  const [draggedDeal, setDraggedDeal] = useState<DealCard | null>(null);
  const [dragWidth, setDragWidth] = useState<number | undefined>();
  const [dragHeight, setDragHeight] = useState(180);
  const [previewPosition, setPreviewPosition] = useState<{
    stage: string;
    position: number;
  } | null>(null);
  const query = useQuery({
    queryKey: ["pipeline"],
    queryFn: () => api<PipelineData>("/pipeline"),
  });
  const dashboard = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<DashboardData>("/dashboard"),
  });
  const move = useMutation({
    mutationFn: ({
      id,
      stage,
      position,
    }: {
      id: string;
      stage: string;
      position: number;
    }) => write(`/deals/${id}/move`, "POST", { stage, position }),
    onMutate: async (vars) => {
      setError("");
      await qc.cancelQueries({ queryKey: ["pipeline"] });
      const previous = qc.getQueryData<PipelineData>(["pipeline"]);
      if (previous)
        qc.setQueryData(
          ["pipeline"],
          optimistic(previous, vars.id, vars.stage, vars.position),
        );
      return { previous };
    },
    onError: (e, _v, context) => {
      if (context?.previous) qc.setQueryData(["pipeline"], context.previous);
      setError(`Could not move deal: ${e.message}`);
    },
    onSuccess: async (result) => {
      qc.setQueryData(["pipeline"], result.pipeline);
      await qc.invalidateQueries();
    },
  });
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const collision: CollisionDetection = (args) => {
    const hits = pointerWithin(args);
    const cards = hits.filter(
      (hit) =>
        !String(hit.id).startsWith("column-") && hit.id !== args.active.id,
    );
    return cards.length ? cards : hits;
  };
  function dragStart(event: DragStartEvent) {
    const deal = findDeal(query.data?.columns ?? [], String(event.active.id));
    setDraggedDeal(deal ?? null);
    setDragWidth(event.active.rect.current.initial?.width);
    setDragHeight(event.active.rect.current.initial?.height ?? 180);
    setPreviewPosition(null);
  }
  function dragOver(event: DragOverEvent) {
    if (!event.over || !query.data || !draggedDeal) return;
    const over = String(event.over.id);
    if (over.startsWith("preview-")) return;
    const column = findDropColumn(query.data.columns, over);
    if (!column || column.stage === draggedDeal.stage) {
      setPreviewPosition(null);
      return;
    }
    const next = {
      stage: column.stage,
      position: insertionPosition(column, over),
    };
    setPreviewPosition((current) =>
      current?.stage === next.stage && current?.position === next.position
        ? current
        : next,
    );
  }
  function dragEnd(event: DragEndEvent) {
    setDraggedDeal(null);
    const preview = previewPosition;
    setPreviewPosition(null);
    if (!event.over || !query.data) return;
    const id = String(event.active.id);
    if (preview) {
      move.mutate({ id, ...preview });
      return;
    }
    const over = String(event.over.id);
    if (over === id) return;
    const col = findDropColumn(query.data.columns, over);
    if (!col) return;
    move.mutate({
      id,
      stage: col.stage,
      position: reorderPosition(col, id, over),
    });
  }
  return (
    <>
      <div className="page-title">
        <div>
          <p className="eyebrow">YOUR SALES AT A GLANCE</p>
          <h1>Pipeline</h1>
        </div>
        <button className="button" onClick={() => setNewStage("new")}>
          + Add deal
        </button>
      </div>
      <State pending={query.isPending} error={query.error}>
        {query.data && (
          <>
            <div className="pipeline-overview">
              <div className="metrics pipeline-summary">
                <div className="metric tone-0">
                  <span>Open pipeline</span>
                  <strong>{money(query.data.open_value_cents)}</strong>
                </div>
                <div className="metric tone-1">
                  <span>Expected revenue</span>
                  <strong>{money(query.data.open_expected_cents)}</strong>
                </div>
                <div className="metric tone-2">
                  <span>Open deals</span>
                  <strong>{query.data.open_count}</strong>
                </div>
                <div className="metric tone-3">
                  <span>Overdue follow-ups</span>
                  <strong>{dashboard.data?.overdue_count ?? "—"}</strong>
                </div>
              </div>
              <section
                className="panel stage-breakdown"
                aria-label="Stage breakdown"
              >
                <Funnel stages={query.data.columns.slice(0, 4)} />
              </section>
            </div>
            {error && <p role="alert">{error}</p>}
            <DndContext
              sensors={sensors}
              collisionDetection={collision}
              onDragStart={dragStart}
              onDragOver={dragOver}
              onDragCancel={() => {
                setDraggedDeal(null);
                setPreviewPosition(null);
              }}
              onDragEnd={dragEnd}
            >
              <div className="pipeline-board">
                {query.data.columns.map((column) => (
                  <Column
                    key={column.stage}
                    column={column}
                    columns={query.data.columns}
                    pending={move.isPending}
                    previewPosition={
                      previewPosition?.stage === column.stage
                        ? (previewPosition?.position ?? null)
                        : null
                    }
                    previewHeight={dragHeight}
                    move={(id, stage, position) =>
                      move.mutate({ id, stage, position })
                    }
                    add={setNewStage}
                  />
                ))}
              </div>
              <DragOverlay zIndex={10} dropAnimation={null}>
                {draggedDeal && (
                  <div style={{ width: dragWidth }}>
                    <DragPreview deal={draggedDeal} />
                  </div>
                )}
              </DragOverlay>
            </DndContext>
          </>
        )}
      </State>
      {newStage && (
        <RecordForm
          kind="deals"
          initialStage={newStage}
          close={() => setNewStage("")}
        />
      )}
    </>
  );
}
