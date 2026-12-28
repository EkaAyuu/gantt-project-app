import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { Assignment, Dependency, Holiday, Resource, Task } from "@gantt/shared";
import {
  buildGanttRows,
  buildPreview,
  calculateDayWidth,
  computeTimelineBounds,
  diffDays,
  localTodayISO,
  proposedMoveStart,
  proposedResizeDuration,
  toProjectCalendar,
  type PreviewSchedules,
  type Zoom,
} from "../../lib/gantt";
import { GanttTimeline } from "./GanttTimeline";
import { TaskTable, TABLE_WIDTH } from "./TaskTable";

interface DragState {
  task: Task;
  mode: "move" | "resize";
  startX: number;
}

export function GanttBoard({
  projectStart,
  tasks,
  dependencies,
  holidays,
  weekendDays,
  resources,
  assignments,
  zoom,
  criticalIds,
  todayRequest,
  onOpenTask,
  onPatchTask,
}: {
  projectStart: string;
  tasks: Task[];
  dependencies: Dependency[];
  holidays: Holiday[];
  weekendDays: string;
  resources: Resource[];
  assignments: Assignment[];
  zoom: Zoom;
  criticalIds: Set<string> | null;
  todayRequest: number;
  onOpenTask: (task: Task) => void;
  onPatchTask: (
    taskId: string,
    patch: { startDate?: string; durationDays?: number },
  ) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const lastDeltaRef = useRef(0);

  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [preview, setPreview] = useState<PreviewSchedules | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const dayWidth = calculateDayWidth(zoom);
  const bounds = useMemo(
    () => computeTimelineBounds(tasks, projectStart),
    [tasks, projectStart],
  );
  const rows = useMemo(() => buildGanttRows(tasks, collapsed), [tasks, collapsed]);
  const calendar = useMemo(
    () => toProjectCalendar(weekendDays, holidays),
    [weekendDays, holidays],
  );
  const holidayDates = useMemo(
    () => new Set(holidays.map((holiday) => holiday.date)),
    [holidays],
  );

  const assigneesByTask = useMemo(() => {
    const resourceNameById = new Map(
      resources.map((resource) => [resource.id, resource.name]),
    );
    const result = new Map<string, string[]>();
    for (const assignment of assignments) {
      const name = resourceNameById.get(assignment.resourceId);
      if (!name) continue;
      const names = result.get(assignment.taskId) ?? [];
      names.push(name);
      result.set(assignment.taskId, names);
    }
    return result;
  }, [resources, assignments]);

  const toggleCollapse = (taskId: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  useEffect(() => {
    const handleMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const deltaDays = Math.round((event.clientX - drag.startX) / dayWidth);
      if (deltaDays === lastDeltaRef.current) return;
      lastDeltaRef.current = deltaDays;

      if (deltaDays === 0) {
        setPreview(null);
        return;
      }

      if (drag.mode === "move") {
        setPreview(
          buildPreview(tasks, dependencies, calendar, {
            taskId: drag.task.id,
            startDate: proposedMoveStart(calendar, drag.task, deltaDays),
          }),
        );
      } else {
        setPreview(
          buildPreview(tasks, dependencies, calendar, {
            taskId: drag.task.id,
            durationDays: proposedResizeDuration(calendar, drag.task, deltaDays),
          }),
        );
      }
    };

    const finish = () => {
      const drag = dragRef.current;
      if (!drag) return;
      const deltaDays = lastDeltaRef.current;

      if (deltaDays !== 0) {
        if (drag.mode === "move") {
          onPatchTask(drag.task.id, {
            startDate: proposedMoveStart(calendar, drag.task, deltaDays),
          });
        } else {
          onPatchTask(drag.task.id, {
            durationDays: proposedResizeDuration(calendar, drag.task, deltaDays),
          });
        }
      } else {
        onOpenTask(drag.task);
      }

      dragRef.current = null;
      lastDeltaRef.current = 0;
      setActiveDragId(null);
      setPreview(null);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
  }, [tasks, dependencies, calendar, dayWidth, onOpenTask, onPatchTask]);

  useEffect(() => {
    if (todayRequest === 0) return;
    const container = scrollRef.current;
    if (!container) return;
    const dayIndex = diffDays(bounds.start, localTodayISO());
    const target =
      TABLE_WIDTH + dayIndex * dayWidth - container.clientWidth / 2;
    container.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [todayRequest, bounds.start, dayWidth]);

  const beginDrag = (
    event: ReactPointerEvent<SVGRectElement>,
    task: Task,
    mode: "move" | "resize",
  ) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = { task, mode, startX: event.clientX };
    lastDeltaRef.current = 0;
    setActiveDragId(task.id);
  };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
      <div className="thin-scrollbar relative max-h-[72vh] overflow-auto" ref={scrollRef}>
        <div className="flex w-max min-w-full">
          <TaskTable
            rows={rows}
            assigneesByTask={assigneesByTask}
            collapsed={collapsed}
            criticalIds={criticalIds}
            onToggle={toggleCollapse}
            onOpenTask={onOpenTask}
          />
          <GanttTimeline
            rows={rows}
            bounds={bounds}
            dayWidth={dayWidth}
            zoom={zoom}
            holidayDates={holidayDates}
            weekendDays={calendar.weekendDays}
            criticalIds={criticalIds}
            preview={preview}
            dependencies={dependencies}
            activeDragId={activeDragId}
            onBarPointerDown={(event, task) => beginDrag(event, task, "move")}
            onResizePointerDown={(event, task) => beginDrag(event, task, "resize")}
          />
        </div>
      </div>
    </div>
  );
}
