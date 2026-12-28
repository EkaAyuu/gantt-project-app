import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NEW_TASK_DEFAULTS, TaskForm, type TaskFormValues } from "./TaskForm";

function renderForm({
  values = {},
  isParentTask = false,
}: {
  values?: Partial<TaskFormValues>;
  isParentTask?: boolean;
} = {}) {
  const onSubmit = vi.fn();
  render(
    <TaskForm
      id="task-form"
      defaultValues={{ ...NEW_TASK_DEFAULTS, startDate: "2026-10-19", ...values }}
      parentOptions={[]}
      isParentTask={isParentTask}
      submitting={false}
      onSubmit={onSubmit}
      onCancel={() => undefined}
      formStartDate="2026-10-19"
    />,
  );
  return { onSubmit };
}

describe("TaskForm", () => {
  it("menolak nama kosong dan tidak memanggil onSubmit", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm();

    await user.click(screen.getByRole("button", { name: "Simpan tugas" }));

    expect(await screen.findByText("Nama tugas wajib diisi")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("menolak durasi nol hari", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm({ values: { name: "Kickoff" } });

    const duration = screen.getByLabelText(/Durasi \(hari kerja\)/);
    await user.clear(duration);
    await user.type(duration, "0");
    await user.click(screen.getByRole("button", { name: "Simpan tugas" }));

    expect(await screen.findByText("Durasi minimal 1 hari")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("mengirim nilai yang valid", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm({ values: { name: "Kickoff dan kebutuhan" } });

    await user.click(screen.getByRole("button", { name: "Simpan tugas" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      name: "Kickoff dan kebutuhan",
      durationDays: 1,
      startDate: "2026-10-19",
      priority: "MEDIUM",
    });
  });

  it("membuat kolom terhitung read-only pada tugas induk", () => {
    renderForm({ values: { name: "Perencanaan" }, isParentTask: true });

    expect(screen.getByLabelText(/Durasi \(hari kerja\)/)).toBeDisabled();
    expect(screen.getByLabelText(/Mulai paling awal/)).toBeDisabled();
    expect(
      screen.getByText(/Durasi, tanggal, progres, dan estimasi dihitung otomatis/),
    ).toBeInTheDocument();
  });
});
