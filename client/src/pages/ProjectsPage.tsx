import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ChartGantt, Plus, Trash2 } from "lucide-react";
import { parseWeekendDays, type Project } from "@gantt/shared";
import { api } from "../lib/api";
import { WEEKDAY_LABELS, formatDate } from "../lib/format";
import { useProjectsQuery, errorMessage } from "../hooks/queries";
import { useToast } from "../components/ui/toast";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { ConfirmDialog } from "../components/ui/modal";
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "../components/ui/surface";
import { ProjectDialog } from "../components/projects/ProjectDialog";

function weekendSummary(weekendDays: string): string {
  try {
    const days = parseWeekendDays(weekendDays);
    if (days.length === 0) return "Tanpa akhir pekan";
    return days.map((day) => WEEKDAY_LABELS[day] ?? "").join(", ");
  } catch {
    return weekendDays;
  }
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const projectsQuery = useProjectsQuery();
  const [createOpen, setCreateOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (projectId: string) => api.projects.remove(projectId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      pushToast("Proyek dihapus");
      setProjectToDelete(null);
    },
    onError: (error) => {
      pushToast(errorMessage(error, "Gagal menghapus proyek"), "error");
      setProjectToDelete(null);
    },
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Ruang kerja"
        title="Proyek"
        description="Kelola seluruh proyek yang Anda miliki beserta jadwal dan timnya."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden className="size-4" />
            Proyek baru
          </Button>
        }
      />

      {projectsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="rounded-lg border border-border bg-surface p-5 shadow-sm">
              <LoadingState rows={2} label="Memuat proyek" />
            </div>
          ))}
        </div>
      ) : projectsQuery.isError ? (
        <ErrorState
          message={errorMessage(projectsQuery.error, "Daftar proyek gagal dimuat.")}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : (projectsQuery.data ?? []).length === 0 ? (
        <EmptyState
          title="Belum ada proyek"
          description="Buat proyek pertama Anda untuk mulai menyusun jadwal Gantt, mengalokasikan tim, dan menganalisis jalur kritis."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden className="size-4" />
              Buat proyek pertama
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(projectsQuery.data ?? []).map((project) => (
            <Card key={project.id} className="flex flex-col justify-between p-5 transition-shadow hover:shadow-md">
              <div>
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                    <ChartGantt aria-hidden className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-ink">
                      <Link
                        to={`/projects/${project.id}/gantt`}
                        className="hover:text-brand-800 hover:underline"
                      >
                        {project.name}
                      </Link>
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm text-ink-2">
                      {project.description ?? "Tanpa deskripsi."}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone="brand">
                    <CalendarDays aria-hidden className="size-3" />
                    Mulai {formatDate(project.startDate)}
                  </Badge>
                  <Badge tone="neutral">{weekendSummary(project.weekendDays)}</Badge>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/projects/${project.id}/gantt`)}
                >
                  Buka Gantt
                </Button>
                <button
                  type="button"
                  onClick={() => setProjectToDelete(project)}
                  aria-label={`Hapus proyek ${project.name}`}
                  className="rounded-md p-2 text-ink-3 transition-colors hover:bg-danger-bg hover:text-danger"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ProjectDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(projectId) => navigate(`/projects/${projectId}/gantt`)}
      />

      <ConfirmDialog
        open={projectToDelete !== null}
        title="Hapus proyek?"
        message={`Semua tugas, dependensi, tim, dan alokasi pada "${projectToDelete?.name ?? ""}" akan ikut terhapus. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus proyek"
        loading={deleteMutation.isPending}
        onCancel={() => setProjectToDelete(null)}
        onConfirm={() => {
          if (projectToDelete) deleteMutation.mutate(projectToDelete.id);
        }}
      />
    </div>
  );
}
