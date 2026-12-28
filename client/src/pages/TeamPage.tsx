import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, Plus, Pencil, Trash2 } from "lucide-react";
import type { ProjectSnapshot, Resource } from "@gantt/shared";
import { api } from "../lib/api";
import { formatDate, money } from "../lib/format";
import { errorMessage, useAnalysisQuery, useInvalidateProject } from "../hooks/queries";
import { ProjectLayout } from "../components/layout/ProjectLayout";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { ConfirmDialog } from "../components/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/surface";
import { useToast } from "../components/ui/toast";
import { ResourceDialog } from "../components/team/ResourceDialog";

export function TeamPage() {
  const { id } = useParams<{ id: string }>();
  const projectId = id ?? "";
  const invalidate = useInvalidateProject(projectId);
  const { pushToast } = useToast();
  const analysisQuery = useAnalysisQuery(projectId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [resourceToDelete, setResourceToDelete] = useState<Resource | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (resourceId: string) => api.resources.remove(resourceId),
    onSuccess: () => {
      invalidate();
      pushToast("Anggota tim dihapus");
      setResourceToDelete(null);
    },
    onError: (error) => {
      pushToast(errorMessage(error, "Gagal menghapus anggota"), "error");
      setResourceToDelete(null);
    },
  });

  return (
    <ProjectLayout
      projectId={projectId}
      active="team"
      actions={
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <Plus aria-hidden className="size-4" />
          Tambah anggota
        </Button>
      }
    >
      {(snapshot: ProjectSnapshot) => (
        <TeamContent
          snapshot={snapshot}
          analysis={analysisQuery.data}
          analysisLoading={analysisQuery.isLoading}
          analysisError={analysisQuery.isError}
          onRetryAnalysis={() => void analysisQuery.refetch()}
          onEdit={(resource) => {
            setEditing(resource);
            setDialogOpen(true);
          }}
          onDelete={(resource) => setResourceToDelete(resource)}
        >
          <ResourceDialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            projectId={projectId}
            resource={editing}
          />
          <ConfirmDialog
            open={resourceToDelete !== null}
            title="Hapus anggota tim?"
            message={`Alokasi "${resourceToDelete?.name ?? ""}" pada seluruh tugas akan dihapus.`}
            loading={deleteMutation.isPending}
            onCancel={() => setResourceToDelete(null)}
            onConfirm={() => {
              if (resourceToDelete) deleteMutation.mutate(resourceToDelete.id);
            }}
          />
        </TeamContent>
      )}
    </ProjectLayout>
  );
}

function TeamContent({
  snapshot,
  analysis,
  analysisLoading,
  analysisError,
  onRetryAnalysis,
  onEdit,
  onDelete,
  children,
}: {
  snapshot: ProjectSnapshot;
  analysis: ReturnType<typeof useAnalysisQuery>["data"];
  analysisLoading: boolean;
  analysisError: boolean;
  onRetryAnalysis: () => void;
  onEdit: (resource: Resource) => void;
  onDelete: (resource: Resource) => void;
  children: React.ReactNode;
}) {
  const tasksById = useMemo(
    () => new Map(snapshot.tasks.map((task) => [task.id, task])),
    [snapshot.tasks],
  );

  const tasksByResource = useMemo(() => {
    const result = new Map<string, string[]>();
    for (const assignment of snapshot.assignments) {
      const task = tasksById.get(assignment.taskId);
      if (!task) continue;
      const names = result.get(assignment.resourceId) ?? [];
      names.push(task.name);
      result.set(assignment.resourceId, names);
    }
    return result;
  }, [snapshot.assignments, tasksById]);

  const statsByResource = useMemo(
    () => new Map((analysis?.resources ?? []).map((item) => [item.resourceId, item])),
    [analysis],
  );

  if (snapshot.resources.length === 0) {
    return (
      <>
        <EmptyState
          title="Belum ada anggota tim"
          description="Tambahkan anggota tim beserta peran dan gaji agar biaya serta beban kerja dapat dihitung."
        />
        {children}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {analysis && analysis.overAllocation.length > 0 ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-lg border border-warning/30 bg-warning-bg px-4 py-3 text-warning sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="text-sm font-semibold">Peringatan over-alokasi</p>
              <p className="text-sm">
                Ada {analysis.overAllocation.length} hari kerja dengan total alokasi
                lebih dari 100%. Periksa penugasan yang tumpang tindih.
              </p>
            </div>
          </div>
          <Badge tone="warning">
            {formatDate(analysis.overAllocation[0]?.date ?? "")} –{" "}
            {formatDate(analysis.overAllocation[analysis.overAllocation.length - 1]?.date ?? "")}
          </Badge>
        </div>
      ) : null}

      {analysisError ? (
        <ErrorState message="Biaya dan beban kerja gagal dihitung." onRetry={onRetryAnalysis} />
      ) : null}

      <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-2 text-left text-[11px] font-semibold tracking-wide text-ink-3 uppercase">
              <th scope="col" className="px-4 py-3">Anggota</th>
              <th scope="col" className="px-4 py-3">Peran</th>
              <th scope="col" className="px-4 py-3 text-right">Gaji / bulan</th>
              <th scope="col" className="px-4 py-3 text-right">Total biaya</th>
              <th scope="col" className="px-4 py-3">Tugas dialokasikan</th>
              <th scope="col" className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.resources.map((resource) => {
              const stats = statsByResource.get(resource.id);
              const tasks = tasksByResource.get(resource.id) ?? [];
              const warnings = stats?.overAllocation ?? [];
              return (
                <tr key={resource.id} className="border-b border-border/70 align-top last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{resource.name}</p>
                    <p className="text-xs text-ink-3">{resource.email}</p>
                    {warnings.length > 0 ? (
                      <Badge tone="warning" className="mt-1">
                        <AlertTriangle aria-hidden className="size-3" />
                        Over-alokasi {warnings.length} hari
                      </Badge>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-ink-2">{resource.role}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-ink-2">
                    {money(resource.salary)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">
                    {analysisLoading ? "…" : money(stats?.totalCost ?? 0)}
                  </td>
                  <td className="max-w-72 px-4 py-3">
                    {tasks.length === 0 ? (
                      <span className="text-xs text-ink-3">Belum ada tugas</span>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {tasks.map((name) => (
                          <Badge key={name} tone="neutral">
                            {name}
                          </Badge>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        aria-label={`Ubah ${resource.name}`}
                        onClick={() => onEdit(resource)}
                        className="rounded-md p-2 text-ink-3 hover:bg-surface-2 hover:text-ink"
                      >
                        <Pencil aria-hidden className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${resource.name}`}
                        onClick={() => onDelete(resource)}
                        className="rounded-md p-2 text-ink-3 hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {analysisLoading ? <LoadingState rows={2} label="Menghitung biaya tim" /> : null}

      {children}
    </div>
  );
}
