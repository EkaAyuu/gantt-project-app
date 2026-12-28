import type { PointerEvent as ReactPointerEvent } from "react";
import type { Dependency, Task } from "@gantt/shared";
import { addDays, isWorkingDay } from "@gantt/shared";
import type { GanttRow, PreviewSchedules, TimelineBounds, Zoom } from "../../lib/gantt";
import {
  HEADER_HEIGHT,
  ROW_HEIGHT,
  barLeft,
  barWidth,
  diffDays,
  localTodayISO,
} from "../../lib/gantt";

const HOLIDAY_FILL = "#fef3c7";
const WEEKEND_FILL = "#eef2f4";
const GRID_STROKE = "#e1e8ea";
const CRITICAL = "#dc2626";

interface MonthGroup {
  label: string;
  startIndex: number;
  days: number;
}

function buildMonthGroups(bounds: TimelineBounds): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (let index = 0; index < bounds.totalDays; index += 1) {
    const date = addDays(bounds.start, index);
    const label = `${date.slice(0, 4)}-${date.slice(5, 7)}`;
    const last = groups[groups.length - 1];
    if (last?.label === label) last.days += 1;
    else groups.push({ label, startIndex: index, days: 1 });
  }
  return groups;
}

function monthLabel(label: string): string {
  const [year, month] = label.split("-");
  const names = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  return `${names[Number(month) - 1] ?? month} ${year}`;
}

export function GanttTimeline({
  rows,
  bounds,
  dayWidth,
  zoom,
  holidayDates,
  weekendDays,
  criticalIds,
  preview,
  dependencies,
  activeDragId,
  onBarPointerDown,
  onResizePointerDown,
}: {
  rows: GanttRow[];
  bounds: TimelineBounds;
  dayWidth: number;
  zoom: Zoom;
  holidayDates: ReadonlySet<string>;
  weekendDays: ReadonlySet<number>;
  criticalIds: Set<string> | null;
  preview: PreviewSchedules | null;
  dependencies: readonly Dependency[];
  activeDragId: string | null;
  onBarPointerDown?: (event: ReactPointerEvent<SVGRectElement>, task: Task) => void;
  onResizePointerDown?: (
    event: ReactPointerEvent<SVGRectElement>,
    task: Task,
  ) => void;
}) {
  const width = Math.max(bounds.totalDays * dayWidth, 320);
  const height = HEADER_HEIGHT + rows.length * ROW_HEIGHT + 8;
  const today = localTodayISO();
  const todayIndex = diffDays(bounds.start, today);
  const rowIndexById = new Map(rows.map((row, index) => [row.task.id, index]));
  const monthGroups = buildMonthGroups(bounds);

  const scheduleOf = (task: Task) =>
    preview?.get(task.id) ?? {
      scheduledStart: task.scheduledStart,
      scheduledEnd: task.scheduledEnd,
    };

  const rowTop = (index: number) => HEADER_HEIGHT + index * ROW_HEIGHT;

  return (
    <svg
      width={width}
      height={height}
      role="img"
      aria-label="Timeline Gantt proyek"
      className="block bg-surface"
    >
      <defs>
        <marker
          id="gantt-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={GRID_STROKE} stroke="none" />
        </marker>
        <marker
          id="gantt-arrow-critical"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={CRITICAL} stroke="none" />
        </marker>
      </defs>

      {/* Header: bulan dan (pada zoom hari) tanggal */}
      <rect x={0} y={0} width={width} height={HEADER_HEIGHT} fill="#f8fafc" />
      {monthGroups.map((group) => (
        <g key={group.label}>
          <line
            x1={group.startIndex * dayWidth}
            y1={0}
            x2={group.startIndex * dayWidth}
            y2={height}
            stroke={GRID_STROKE}
          />
          <text
            x={group.startIndex * dayWidth + 6}
            y={18}
            fontSize={11}
            fontWeight={600}
            fill="#475569"
          >
            {monthLabel(group.label)}
          </text>
        </g>
      ))}

      {zoom === "day"
        ? Array.from({ length: bounds.totalDays }, (_, index) => {
            const date = addDays(bounds.start, index);
            const weekend = !isWorkingDay(
              { weekendDays, holidays: holidayDates },
              date,
            );
            return (
              <text
                key={date}
                x={index * dayWidth + dayWidth / 2}
                y={44}
                fontSize={10}
                textAnchor="middle"
                fill={weekend ? "#64748b" : "#334155"}
              >
                {Number(date.slice(8, 10))}
              </text>
            );
          })
        : null}

      <line
        x1={0}
        y1={HEADER_HEIGHT}
        x2={width}
        y2={HEADER_HEIGHT}
        stroke={GRID_STROKE}
      />

      {/* Shading akhir pekan dan hari libur */}
      {Array.from({ length: bounds.totalDays }, (_, index) => {
        const date = addDays(bounds.start, index);
        const holiday = holidayDates.has(date);
        const weekend = weekendDays.has(new Date(`${date}T00:00:00Z`).getUTCDay());
        if (!holiday && !weekend) return null;
        return (
          <rect
            key={`shade-${date}`}
            x={index * dayWidth}
            y={HEADER_HEIGHT}
            width={dayWidth}
            height={height - HEADER_HEIGHT}
            fill={holiday ? HOLIDAY_FILL : WEEKEND_FILL}
          />
        );
      })}

      {/* Garis grid */}
      {zoom === "week"
        ? Array.from({ length: Math.ceil(bounds.totalDays / 7) }, (_, week) => {
            const x = week * 7 * dayWidth;
            return <line key={week} x1={x} y1={HEADER_HEIGHT} x2={x} y2={height} stroke={GRID_STROKE} />;
          })
        : null}
      {zoom === "month"
        ? monthGroups.map((group) => (
            <line
              key={`month-line-${group.label}`}
              x1={group.startIndex * dayWidth}
              y1={HEADER_HEIGHT}
              x2={group.startIndex * dayWidth}
              y2={height}
              stroke={GRID_STROKE}
            />
          ))
        : null}
      {zoom === "day"
        ? Array.from({ length: bounds.totalDays }, (_, index) => (
            <line
              key={`day-line-${index}`}
              x1={index * dayWidth}
              y1={HEADER_HEIGHT}
              x2={index * dayWidth}
              y2={height}
              stroke={GRID_STROKE}
              strokeOpacity={0.5}
            />
          ))
        : null}

      {/* Baris */}
      {rows.map((row, index) => (
        <line
          key={`row-${row.task.id}`}
          x1={0}
          y1={rowTop(index) + ROW_HEIGHT}
          x2={width}
          y2={rowTop(index) + ROW_HEIGHT}
          stroke={GRID_STROKE}
          strokeOpacity={0.6}
        />
      ))}

      {/* Garis hari ini */}
      {todayIndex >= 0 && todayIndex < bounds.totalDays ? (
        <g>
          <line
            x1={(todayIndex + 0.5) * dayWidth}
            y1={0}
            x2={(todayIndex + 0.5) * dayWidth}
            y2={height}
            stroke="#0d9488"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
          <text
            x={(todayIndex + 0.5) * dayWidth + 4}
            y={HEADER_HEIGHT - 6}
            fontSize={10}
            fill="#0f766e"
            fontWeight={600}
          >
            Hari ini
          </text>
        </g>
      ) : null}

      {/* Panah dependensi (digambar sebelum bar agar tidak menutupi) */}
      {dependencies.map((dependency) => {
        const predecessorIndex = rowIndexById.get(dependency.predecessorId);
        const successorIndex = rowIndexById.get(dependency.successorId);
        if (predecessorIndex === undefined || successorIndex === undefined) return null;
        const predecessor = rows[predecessorIndex]?.task;
        const successor = rows[successorIndex]?.task;
        if (!predecessor || !successor) return null;

        const predecessorSchedule = scheduleOf(predecessor);
        const successorSchedule = scheduleOf(successor);
        const startX =
          dependency.type === "FS"
            ? barLeft(predecessorSchedule.scheduledStart, bounds.start, dayWidth) +
              barWidth(
                predecessorSchedule.scheduledStart,
                predecessorSchedule.scheduledEnd,
                dayWidth,
              )
            : barLeft(predecessorSchedule.scheduledStart, bounds.start, dayWidth);
        const endX = barLeft(successorSchedule.scheduledStart, bounds.start, dayWidth) - 3;
        const y1 = rowTop(predecessorIndex) + ROW_HEIGHT / 2;
        const y2 = rowTop(successorIndex) + ROW_HEIGHT / 2;
        const gap = 12;

        const path =
          endX >= startX + 2 * gap
            ? `M ${startX} ${y1} H ${startX + gap} V ${y2} H ${endX}`
            : `M ${startX} ${y1} H ${startX + gap} V ${y1 + ROW_HEIGHT / 2} H ${endX - gap} V ${y2} H ${endX}`;

        const bothCritical =
          criticalIds !== null &&
          criticalIds.has(dependency.predecessorId) &&
          criticalIds.has(dependency.successorId);

        return (
          <path
            key={dependency.id}
            data-testid={`dependency-arrow-${dependency.id}`}
            data-type={dependency.type}
            d={path}
            fill="none"
            stroke={bothCritical ? CRITICAL : GRID_STROKE}
            strokeWidth={bothCritical ? 1.8 : 1.2}
            markerEnd={
              bothCritical ? "url(#gantt-arrow-critical)" : "url(#gantt-arrow)"
            }
          />
        );
      })}

      {/* Bar tugas */}
      {rows.map((row, index) => {
        const task = row.task;
        const schedule = scheduleOf(task);
        const left = barLeft(schedule.scheduledStart, bounds.start, dayWidth);
        const width = barWidth(schedule.scheduledStart, schedule.scheduledEnd, dayWidth);
        const top = rowTop(index);
        const isCritical = criticalIds?.has(task.id) ?? false;
        const dimmed = criticalIds !== null && !isCritical;
        const barTop = top + 12;
        const barHeight = 20;

        return (
          <g
            key={task.id}
            data-testid={`gantt-bar-${task.id}`}
            data-parent={row.hasChildren ? "true" : "false"}
            data-critical={isCritical ? "true" : "false"}
            opacity={dimmed ? 0.45 : 1}
          >
            <title>
              {task.name}: {schedule.scheduledStart} → {schedule.scheduledEnd}
            </title>

            {row.hasChildren ? (
              <path
                d={`M ${left} ${barTop + 2} H ${left + width} M ${left} ${barTop + 2} V ${barTop + 9} M ${left + width} ${barTop + 2} V ${barTop + 9}`}
                stroke={isCritical ? CRITICAL : task.color}
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <>
                <rect
                  x={left}
                  y={barTop}
                  width={Math.max(width, 3)}
                  height={barHeight}
                  rx={4}
                  fill={task.color}
                  fillOpacity={0.25}
                  stroke={isCritical ? CRITICAL : task.color}
                  strokeWidth={isCritical ? 2 : 1}
                  className={onBarPointerDown ? "cursor-grab" : undefined}
                  data-testid={`gantt-bar-body-${task.id}`}
                  onPointerDown={
                    onBarPointerDown
                      ? (event) => onBarPointerDown(event, task)
                      : undefined
                  }
                />
                <rect
                  x={left}
                  y={barTop}
                  width={Math.max((width * task.progress) / 100, 0)}
                  height={barHeight}
                  rx={4}
                  fill={task.color}
                  fillOpacity={activeDragId === task.id ? 0.85 : 0.95}
                  pointerEvents="none"
                />
                {onResizePointerDown ? (
                  <rect
                    x={left + Math.max(width, 3) - 8}
                    y={barTop}
                    width={8}
                    height={barHeight}
                    fill="transparent"
                    className="cursor-ew-resize"
                    data-testid={`gantt-resize-${task.id}`}
                    onPointerDown={(event) => onResizePointerDown(event, task)}
                  />
                ) : null}
              </>
            )}
          </g>
        );
      })}

      {/* Menu sayap kanan: ruang kosong agar scroll nyaman */}
      <rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill="transparent"
        pointerEvents="none"
      />
    </svg>
  );
}
