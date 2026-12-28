import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { seedAnalysis, seedDependencies } from "../../tests/fixtures";
import { PertDiagram } from "./PertDiagram";

describe("PertDiagram", () => {
  it("menandai node tugas kritis dan tidak menandai tugas non-kritis", () => {
    render(<PertDiagram analysis={seedAnalysis} dependencies={seedDependencies} />);

    expect(screen.getByTestId("pert-node-kickoff")).toHaveAttribute(
      "data-critical",
      "true",
    );
    expect(screen.getByTestId("pert-node-spec")).toHaveAttribute("data-critical", "true");
    expect(screen.getByTestId("pert-node-wireframe")).toHaveAttribute(
      "data-critical",
      "false",
    );

    const criticalRect = screen
      .getByTestId("pert-node-kickoff")
      .querySelector("rect");
    expect(criticalRect).toHaveAttribute("fill", "#fee2e2");

    const normalRect = screen
      .getByTestId("pert-node-wireframe")
      .querySelector("rect");
    expect(normalRect).toHaveAttribute("fill", "#ffffff");
  });

  it("mewarnai panah antar dua node kritis dengan merah", () => {
    render(<PertDiagram analysis={seedAnalysis} dependencies={seedDependencies} />);

    const criticalEdge = screen.getByTestId("pert-edge-dep-fs");
    expect(criticalEdge).toHaveAttribute("stroke", "#dc2626");

    const normalEdge = screen.getByTestId("pert-edge-dep-ss");
    expect(normalEdge).toHaveAttribute("stroke", "#94a3a8");
  });

  it("menampilkan pesan kosong bila belum ada tugas", () => {
    render(
      <PertDiagram
        analysis={{ ...seedAnalysis, tasks: [], criticalPath: [] }}
        dependencies={[]}
      />,
    );

    expect(
      screen.getByText("Belum ada tugas daun untuk digambar."),
    ).toBeInTheDocument();
  });
});
