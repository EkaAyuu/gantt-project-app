import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { CalendarClock, Plus } from "lucide-react";
import type { ProjectSnapshot, Task } from "@gantt/shared";
import { api } from "../lib/api";
import { ZOOM_LABEL, type Zoom } from "../lib/gantt";
import { errorMessage, useAnalysisQuery, useInvalidateProject } from "../hooks/queries";
import { ProjectLayout } from "../components/layout/ProjectLayout";
import { Button } from "../components/ui/button";
import { EmptyState } from "../components/ui/surface";
import { useToast } from "../components/ui/toast";
import { GanttBoard } from "../components/gantt/GanttBoard";
import { TaskDialog } from "../components/tasks/TaskDialog";

const ZOOMS: Zoom[] = ["day", "week", "month"];

function readZoomPreference(): Zoom {
  try {
    const stored = window.localStorage.getItem("gantt.zoom");
    if (stored === "day" || stored === "week" || stored === "month") return stored;
  } catch {
    // abaikan: preferensi tampilan opsional
  }
  return "day";
}

export function GanttPage() {
  const { id } = useParams<{ id: string }>();
  const projectId = id ?? "";
  const invalidate = useInvalidateProject(projectId);
  const { pushToast } = useToast();

  const [zoom, setZoom] = useState<Zoom>(readZoomPreference);
  const [highlightCritical, setHighlightCritical] = useState(false);
  const [todayRequest, setTodayRequest] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTask, setDialogTask] = useState<Task | null>(null);

  const analysisQuery = useAnalysisQuery(projectId, highlightCritical);
  const criticalIds = highlightCritical
    ? new Set(analysisQuery.data?.criticalPath ?? [])
    : null;

  const patchMutation = useMutation({
    mutationFn: (input: {
      taskId: string;
      patch: { startDate?: string; durationDays?: number };
    }) => api.tasks.update(input.taskId, input.patch),
    onSuccess: (result, variables) => {
      invalidate();
      const updated = result.tasks.find((task) => task.id === variables.taskId);
      if (
        variables.patch.startDate &&
        updated &&
        updated.scheduledStart !== variables.patch.startDate
      ) {
        pushToast(
          "Bar kembali ke batas predecessor atau hari kerja terdekat.",
          "info",
        );
      } else {
        pushToast("Jadwal diperbarui");
      }
    },
    onError: (error) =>
      pushToast(errorMessage(error, "Gagal memperbarui jadwal"), "error"),
  });

  const changeZoom = (next: Zoom) => {
    setZoom(next);
    try {
      window.localStorage.setItem("gantt.zoom", next);
    } catch {
      // preferensi tampilan opsional
    }
  };

  const openCreate = () => {
    setDialogTask(null);
    setDialogOpen(true);
  };

  const openTask = (task: Task) => {
    setDialogTask(task);
    setDialogOpen(true);
  };

  return (
    <ProjectLayout
      projectId={projectId}
      active="gantt"
      actions={
        <Button onClick={openCreate}>
          <Plus aria-hidden className="size-4" />
          Tambah tugas
        </Button>
      }
    >
      {(snapshot: ProjectSnapshot) => (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Zoom timeline"
                className="inline-flex rounded-md border border-border bg-surface p-0.5 shadow-sm"
              >
                {ZOOMS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={zoom === option}
                    onClick={() => changeZoom(option)}
                    className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
                      zoom === option
                        ? "bg-brand-700 text-white"
                        : "text-ink-2 hover:bg-surface-2"
                    }`}
                  >
                    {ZOOM_LABEL[option]}
                  </button>
                ))}
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTodayRequest((value) => value + 1)}
              >
                <CalendarClock aria-hidden className="size-4" />
                Hari ini
              </Button>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink-2 shadow-sm">
                <input
                  type="checkbox"
                  checked={highlightCritical}
                  onChange={(event) => setHighlightCritical(event.target.checked)}
                  className="size-4 accent-brand-700"
                />
                Sorot jalur kritis
                <span aria-hidden className="inline-block h-2 w-4 rounded-full bg-danger/70" />
              </label>
            </div>

            <p className="text-xs text-ink-3">
              Geser bar untuk mengubah tanggal, tarik ujung kanan untuk durasi.
            </p>
          </div>

          {highlightCritical && analysisQuery.isError ? (
            <p role="alert" className="text-xs text-danger">
              Jalur kritis gagal dimuat. Coba matikan dan nyalakan ulang.
            </p>
          ) : null}

          {snapshot.tasks.length === 0 ? (
            <EmptyState
              title="Belum ada tugas"
              description="Tambahkan tugas pertama untuk mulai menyusun timeline, dependensi, dan jalur kritis proyek."
              action={
                <Button onClick={openCreate}>
                  <Plus aria-hidden className="size-4" />
                  Tambah tugas
                </Button>
              }
            />
          ) : (
            <GanttBoard
              projectStart={snapshot.project.startDate}
              tasks={snapshot.tasks}
              dependencies={snapshot.dependencies}
              holidays={snapshot.holidays}
              weekendDays={snapshot.project.weekendDays}
              resources={snapshot.resources}
              assignments={snapshot.assignments}
              zoom={zoom}
              criticalIds={criticalIds}
              todayRequest={todayRequest}
              onOpenTask={openTask}
              onPatchTask={(taskId, patch) =>
                patchMutation.mutate({ taskId, patch })
              }
            />
          )}

          <TaskDialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            projectId={projectId}
            projectStartDate={snapshot.project.startDate}
            task={
              dialogTask
                ? (snapshot.tasks.find((task) => task.id === dialogTask.id) ??
                  dialogTask)
                : null
            }
            tasks={snapshot.tasks}
            dependencies={snapshot.dependencies}
            resources={snapshot.resources}
            assignments={snapshot.assignments}
          />
        </div>
      )}
    </ProjectLayout>
  );
}
