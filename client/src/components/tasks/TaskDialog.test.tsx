import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "@gantt/shared";
import { seedTasks } from "../../tests/fixtures";
import { ToastProvider } from "../ui/toast";
import { TaskDialog } from "./TaskDialog";

const removeMock = vi.fn().mockResolvedValue({ tasks: [] });

vi.mock("../../lib/api", () => ({
  api: {
    tasks: {
      remove: (...args: unknown[]) => removeMock(...args),
      update: vi.fn(),
      create: vi.fn(),
      move: vi.fn(),
      addDependency: vi.fn(),
      addAssignment: vi.fn(),
    },
    dependencies: { update: vi.fn(), remove: vi.fn() },
    assignments: { update: vi.fn(), remove: vi.fn() },
  },
}));

const kickoff: Task = (() => {
  const task = seedTasks.find((candidate) => candidate.id === "kickoff");
  if (!task) throw new Error("Fixture kickoff tidak ditemukan");
  return task;
})();

function renderDialog(onClose = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <TaskDialog
        open
        onClose={onClose}
        projectId="project-1"
        projectStartDate="2026-10-19"
        task={kickoff}
        tasks={seedTasks}
        dependencies={[]}
        resources={[]}
        assignments={[]}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { onClose };
}

describe("TaskDialog", () => {
  beforeEach(() => {
    removeMock.mockClear();
  });

  it("menghapus tugas hanya setelah konfirmasi", async () => {
    const user = userEvent.setup();
    const { onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Hapus tugas" }));
    expect(removeMock).not.toHaveBeenCalled();

    const dialogs = screen.getAllByRole("dialog");
    const confirmDialog = dialogs.at(-1);
    if (!confirmDialog) throw new Error("Dialog konfirmasi tidak ditemukan");
    const confirmButton = Array.from(
      confirmDialog.querySelectorAll("button"),
    ).find((button) => button.textContent?.trim() === "Hapus tugas");
    if (!confirmButton) throw new Error("Tombol konfirmasi tidak ditemukan");

    await user.click(confirmButton);

    await waitFor(() => {
      expect(removeMock).toHaveBeenCalledWith("kickoff");
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("tidak menghapus bila konfirmasi dibatalkan", async () => {
    const user = userEvent.setup();
    const { onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Hapus tugas" }));
    const dialogs = screen.getAllByRole("dialog");
    const confirmDialog = dialogs.at(-1);
    if (!confirmDialog) throw new Error("Dialog konfirmasi tidak ditemukan");
    const cancelButton = Array.from(
      confirmDialog.querySelectorAll("button"),
    ).find((button) => button.textContent?.trim() === "Batal");
    if (!cancelButton) throw new Error("Tombol batal tidak ditemukan");
    await user.click(cancelButton);

    expect(removeMock).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
