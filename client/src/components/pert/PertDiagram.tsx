import type { AnalysisResponse, AnalysisTask, Dependency } from "@gantt/shared";

const NODE_WIDTH = 172;
const NODE_HEIGHT = 96;
const GAP_X = 64;
const GAP_Y = 24;
const PADDING = 16;

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function PertDiagram({
  analysis,
  dependencies,
  scale = 1,
}: {
  analysis: AnalysisResponse;
  dependencies: readonly Dependency[];
  scale?: number;
}) {
  if (analysis.tasks.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-ink-3">
        Belum ada tugas daun untuk digambar.
      </p>
    );
  }

  const columns = new Map<number, AnalysisTask[]>();
  for (const task of analysis.tasks) {
    const column = task.pertColumn;
    const items = columns.get(column) ?? [];
    items.push(task);
    columns.set(column, items);
  }
  for (const items of columns.values()) {
    items.sort((a, b) => a.es - b.es || a.name.localeCompare(b.name));
  }

  const columnCount = Math.max(...columns.keys()) + 1;
  const maxRows = Math.max(...[...columns.values()].map((items) => items.length));

  const position = new Map<string, { x: number; y: number }>();
  for (const [column, items] of columns) {
    items.forEach((task, row) => {
      position.set(task.id, {
        x: PADDING + column * (NODE_WIDTH + GAP_X),
        y: PADDING + row * (NODE_HEIGHT + GAP_Y),
      });
    });
  }

  const width = PADDING * 2 + columnCount * NODE_WIDTH + (columnCount - 1) * GAP_X;
  const height = PADDING * 2 + maxRows * NODE_HEIGHT + (maxRows - 1) * GAP_Y;

  const criticalIds = new Set(analysis.criticalPath);

  return (
    <svg
      role="img"
      aria-label="Diagram PERT jaringan tugas"
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${width} ${height}`}
      className="block"
    >
      <defs>
        <marker
          id="pert-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3a8" />
        </marker>
        <marker
          id="pert-arrow-critical"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#dc2626" />
        </marker>
      </defs>

      {dependencies.map((dependency) => {
        const from = position.get(dependency.predecessorId);
        const to = position.get(dependency.successorId);
        if (!from || !to) return null;

        const x1 = from.x + NODE_WIDTH;
        const y1 = from.y + NODE_HEIGHT / 2;
        const x2 = to.x;
        const y2 = to.y + NODE_HEIGHT / 2;
        const midX = x1 + (x2 - x1) / 2;
        const path = `M ${x1} ${y1} H ${midX} V ${y2} H ${x2 - 3}`;
        const critical =
          criticalIds.has(dependency.predecessorId) &&
          criticalIds.has(dependency.successorId);

        return (
          <path
            key={dependency.id}
            data-testid={`pert-edge-${dependency.id}`}
            d={path}
            fill="none"
            stroke={critical ? "#dc2626" : "#94a3a8"}
            strokeWidth={critical ? 1.8 : 1.2}
            markerEnd={critical ? "url(#pert-arrow-critical)" : "url(#pert-arrow)"}
          />
        );
      })}

      {analysis.tasks.map((task) => {
        const point = position.get(task.id);
        if (!point) return null;
        const critical = criticalIds.has(task.id);

        return (
          <g
            key={task.id}
            data-testid={`pert-node-${task.id}`}
            data-critical={critical ? "true" : "false"}
          >
            <title>{`${task.name} — ES ${task.es}, EF ${task.ef}, LS ${task.ls}, LF ${task.lf}, slack ${task.totalFloat}`}</title>
            <rect
              x={point.x}
              y={point.y}
              width={NODE_WIDTH}
              height={NODE_HEIGHT}
              rx={8}
              fill={critical ? "#fee2e2" : "#ffffff"}
              stroke={critical ? "#dc2626" : "#cbd5e1"}
              strokeWidth={critical ? 2 : 1}
            />
            <text
              x={point.x + 12}
              y={point.y + 20}
              fontSize={12}
              fontWeight={600}
              fill="#0f172a"
            >
              {truncate(task.name, 24)}
            </text>
            <text x={point.x + 12} y={point.y + 38} fontSize={10} fill="#475569">
              Durasi {task.durationDays} hari
            </text>
            <text x={point.x + 12} y={point.y + 54} fontSize={10} fill="#475569">
              ES {task.es} · EF {task.ef}
            </text>
            <text x={point.x + 12} y={point.y + 70} fontSize={10} fill="#475569">
              LS {task.ls} · LF {task.lf}
            </text>
            <text
              x={point.x + 12}
              y={point.y + 86}
              fontSize={10}
              fontWeight={600}
              fill={critical ? "#b91c1c" : "#64748b"}
            >
              {critical ? "Kritis" : `Slack ${task.totalFloat}`}
              {task.expectedDays !== null ? ` · te ${task.expectedDays.toFixed(1)}` : ""}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
