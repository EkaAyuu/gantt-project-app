import { ChevronDown, ChevronRight } from "lucide-react";
import type { Task } from "@gantt/shared";
import type { GanttRow } from "../../lib/gantt";
import { HEADER_HEIGHT, ROW_HEIGHT } from "../../lib/gantt";
import { formatDate, priorityLabel } from "../../lib/format";
import { Badge } from "../ui/badge";

export const TABLE_WIDTH = 620;

const COLUMNS = "40px minmax(170px, 1fr) 44px 70px 74px 64px 76px 44px";

const PRIORITY_TONE = {
  HIGH: "danger",
  MEDIUM: "warning",
  LOW: "neutral",
} as const;

function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function TaskTable({
  rows,
  assigneesByTask,
  collapsed,
  criticalIds,
  onToggle,
  onOpenTask,
}: {
  rows: GanttRow[];
  assigneesByTask: Map<string, string[]>;
  collapsed: ReadonlySet<string>;
  criticalIds: Set<string> | null;
  onToggle: (taskId: string) => void;
  onOpenTask: (task: Task) => void;
}) {
  return (
    <div
      className="sticky left-0 z-20 shrink-0 border-r border-border bg-surface"
      style={{ width: TABLE_WIDTH }}
    >
      <div
        className="sticky top-0 z-10 grid items-end gap-2 border-b border-border bg-surface-2 px-2 pb-2 text-[11px] font-semibold tracking-wide text-ink-3 uppercase"
        style={{ height: HEADER_HEIGHT, gridTemplateColumns: COLUMNS }}
      >
        <span>WBS</span>
        <span>Tugas</span>
        <span className="text-right">Hari</span>
        <span>Mulai</span>
        <span>Selesai</span>
        <span>Prioritas</span>
        <span>Tim</span>
        <span className="text-right">%</span>
      </div>

      {rows.map((row) => {
        const task = row.task;
        const assignees = assigneesByTask.get(task.id) ?? [];
        const isCritical = criticalIds?.has(task.id) ?? false;

        return (
          <div
            key={task.id}
            data-testid={`task-row-${task.id}`}
            className={`grid items-center gap-2 border-b border-border/70 px-2 text-sm transition-colors hover:bg-surface-2 ${
              isCritical ? "bg-danger-bg/40" : ""
            }`}
            style={{ height: ROW_HEIGHT, gridTemplateColumns: COLUMNS }}
          >
            <span className="text-xs tabular-nums text-ink-3">{row.wbs}</span>

            <div className="flex min-w-0 items-center gap-1" style={{ paddingLeft: row.depth * 14 }}>
              {row.hasChildren ? (
                <button
                  type="button"
                  onClick={() => onToggle(task.id)}
                  aria-expanded={!collapsed.has(task.id)}
                  aria-label={`${collapsed.has(task.id) ? "Buka" : "Lipat"} ${task.name}`}
                  className="rounded p-0.5 text-ink-3 hover:bg-border/60 hover:text-ink"
                >
                  {collapsed.has(task.id) ? (
                    <ChevronRight aria-hidden className="size-4" />
                  ) : (
                    <ChevronDown aria-hidden className="size-4" />
                  )}
                </button>
              ) : (
                <span aria-hidden className="inline-block size-5" />
              )}
              <button
                type="button"
                onClick={() => onOpenTask(task)}
                className={`min-w-0 truncate text-left hover:text-brand-800 hover:underline ${
                  row.hasChildren ? "font-semibold text-ink" : "text-ink"
                }`}
                title={task.name}
              >
                {task.name}
              </button>
            </div>

            <span className="text-right text-xs tabular-nums text-ink-2">
              {task.durationDays}
            </span>
            <span className="text-xs text-ink-2">{formatDate(task.scheduledStart)}</span>
            <span className="text-xs text-ink-2">{formatDate(task.scheduledEnd)}</span>

            <span>
              <Badge tone={PRIORITY_TONE[task.priority]}>{priorityLabel(task.priority)}</Badge>
            </span>

            <span className="flex -space-x-1.5">
              {assignees.slice(0, 2).map((name) => (
                <span
                  key={name}
                  title={name}
                  className="flex size-6 items-center justify-center rounded-full border-2 border-surface bg-brand-100 text-[10px] font-semibold text-brand-800"
                >
                  {initials(name)}
                </span>
              ))}
              {assignees.length > 2 ? (
                <span className="flex size-6 items-center justify-center rounded-full border-2 border-surface bg-surface-2 text-[10px] font-semibold text-ink-3">
                  +{assignees.length - 2}
                </span>
              ) : null}
            </span>

            <span
              className="text-right text-xs tabular-nums text-ink-2"
              aria-label={`Progres ${task.progress}%`}
            >
              {task.progress}
            </span>
          </div>
        );
      })}
    </div>
  );
}
