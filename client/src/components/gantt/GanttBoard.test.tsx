import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  SEED_START,
  seedDependencies,
  seedHolidays,
  seedTasks,
} from "../../tests/fixtures";
import { GanttBoard } from "./GanttBoard";

const HOLIDAY_IN_RANGE = {
  id: "holiday-in-range",
  projectId: "project-1",
  date: "2026-10-28",
  name: "Libur internal",
};

function renderBoard() {
  return render(
    <GanttBoard
      projectStart={SEED_START}
      tasks={seedTasks}
      dependencies={seedDependencies}
      holidays={[...seedHolidays, HOLIDAY_IN_RANGE]}
      weekendDays="0,6"
      resources={[]}
      assignments={[]}
      zoom="day"
      criticalIds={null}
      todayRequest={0}
      onOpenTask={() => undefined}
      onPatchTask={() => undefined}
    />,
  );
}

function rectBox(element: Element) {
  return {
    x: Number(element.getAttribute("x")),
    width: Number(element.getAttribute("width")),
  };
}

function pathStartX(path: Element) {
  const d = path.getAttribute("d") ?? "";
  const match = /^M\s+(-?[\d.]+)/.exec(d);
  expect(match).not.toBeNull();
  return Number(match?.[1]);
}

describe("GanttBoard", () => {
  it("menggambar bar untuk setiap tugas, termasuk bar induk bergaya bracket", () => {
    renderBoard();

    for (const task of seedTasks) {
      expect(screen.getByTestId(`gantt-bar-${task.id}`)).toBeInTheDocument();
    }

    expect(screen.getByTestId("gantt-bar-plan")).toHaveAttribute("data-parent", "true");
    expect(screen.getByTestId("gantt-bar-design")).toHaveAttribute("data-parent", "true");
    expect(screen.getByTestId("gantt-bar-kickoff")).toHaveAttribute("data-parent", "false");
    expect(screen.queryByTestId("gantt-bar-body-plan")).not.toBeInTheDocument();
    expect(screen.getByTestId("gantt-bar-body-kickoff")).toBeInTheDocument();
  });

  it("panah FS berangkat dari ujung kanan bar predecessor ke bar penerus", () => {
    renderBoard();

    const arrow = screen.getByTestId("dependency-arrow-dep-fs");
    expect(arrow).toHaveAttribute("data-type", "FS");

    const predecessor = rectBox(screen.getByTestId("gantt-bar-body-kickoff"));
    const successor = rectBox(screen.getByTestId("gantt-bar-body-spec"));

    expect(pathStartX(arrow)).toBeCloseTo(predecessor.x + predecessor.width, 5);
    expect(successor.x).toBeGreaterThanOrEqual(predecessor.x + predecessor.width);
  });

  it("panah SS berangkat dari ujung kiri bar predecessor", () => {
    renderBoard();

    const arrow = screen.getByTestId("dependency-arrow-dep-ss");
    expect(arrow).toHaveAttribute("data-type", "SS");

    const predecessor = rectBox(screen.getByTestId("gantt-bar-body-spec"));
    expect(pathStartX(arrow)).toBeCloseTo(predecessor.x, 5);
  });

  it("mengarsir hari libur dan menandai hari ini pada timeline", () => {
    renderBoard();

    const timeline = screen.getByRole("img", { name: "Timeline Gantt proyek" });
    expect(
      timeline.querySelectorAll("rect[fill='#fef3c7']").length,
    ).toBeGreaterThan(0);
    expect(
      timeline.querySelectorAll("rect[fill='#eef2f4']").length,
    ).toBeGreaterThan(0);
    expect(timeline.textContent).toContain("Okt 2026");
  });
});
