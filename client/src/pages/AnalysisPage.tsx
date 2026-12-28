import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Activity, Route, Sigma, ZoomIn, ZoomOut } from "lucide-react";
import type { AnalysisResponse, AnalysisTask, ProjectSnapshot } from "@gantt/shared";
import { formatDate, formatDateLong, money } from "../lib/format";
import { useAnalysisQuery } from "../hooks/queries";
import { ProjectLayout } from "../components/layout/ProjectLayout";
import { Card, EmptyState, ErrorState, LoadingState } from "../components/ui/surface";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { PertDiagram } from "../components/pert/PertDiagram";

export function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const projectId = id ?? "";
  const query = useAnalysisQuery(projectId);

  return (
    <ProjectLayout projectId={projectId} active="analysis">
      {(snapshot: ProjectSnapshot) => (
        <div className="flex flex-col gap-5">
          {query.isLoading ? <LoadingState rows={4} label="Menghitung analisis" /> : null}

          {query.isError ? (
            <ErrorState
              message="Analisis proyek gagal dimuat. Pastikan server berjalan lalu coba lagi."
              onRetry={() => void query.refetch()}
            />
          ) : null}

          {query.data ? (
            <AnalysisContent analysis={query.data} snapshot={snapshot} />
          ) : null}
        </div>
      )}
    </ProjectLayout>
  );
}

function AnalysisContent({
  analysis,
  snapshot,
}: {
  analysis: AnalysisResponse;
  snapshot: ProjectSnapshot;
}) {
  const [scale, setScale] = useState(1);
  const tasksById = new Map(analysis.tasks.map((task) => [task.id, task]));
  const criticalSet = new Set(analysis.criticalPath);
  const criticalTasks = analysis.criticalPath
    .map((taskId) => tasksById.get(taskId))
    .filter((task): task is AnalysisTask => Boolean(task));

  if (analysis.tasks.length === 0) {
    return (
      <EmptyState
        title="Belum ada tugas daun untuk dianalisis"
        description="CPM dan PERT hanya menghitung tugas daun. Tambahkan tugas tanpa sub-tugas di halaman Gantt terlebih dahulu."
        action={
          <Link
            to={`/projects/${snapshot.project.id}/gantt`}
            className="inline-flex items-center gap-2 rounded-md bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800"
          >
            Buka halaman Gantt
          </Link>
        }
      />
    );
  }

  const { summary } = analysis;
  const pert = analysis.pert;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricTile
          label="Mulai"
          value={formatDate(summary.startDate)}
          hint={formatDateLong(summary.startDate)}
        />
        <MetricTile
          label="Selesai"
          value={formatDate(summary.endDate)}
          hint={formatDateLong(summary.endDate)}
        />
        <MetricTile
          label="Total hari kerja"
          value={String(summary.totalWorkingDays)}
          hint="Hari kerja efektif seluruh proyek"
        />
        <MetricTile
          label="Total biaya"
          value={money(summary.totalCost)}
          hint="Gaji harian × durasi × alokasi"
        />
        <MetricTile
          label="Tugas kritis"
          value={String(summary.criticalTaskCount)}
          hint={`dari ${analysis.tasks.length} tugas daun`}
          tone="danger"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <span className="flex size-9 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <Route aria-hidden className="size-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-ink">Jalur kritis</h2>
                <p className="text-sm text-ink-2">
                  Rangkaian tugas tanpa float — keterlambatan satu tugas menunda tanggal
                  selesai proyek.
                </p>
              </div>
            </div>
            <Badge tone="danger">{criticalTasks.length} tugas</Badge>
          </div>

          <ol className="mt-4 flex flex-col gap-2">
            {criticalTasks.map((task, index) => (
              <li key={task.id} className="flex items-start gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-danger-bg text-xs font-semibold text-danger tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{task.name}</p>
                  <p className="text-xs text-ink-3">
                    {formatDate(task.scheduledStart)} – {formatDate(task.scheduledEnd)} ·{" "}
                    {task.durationDays} hari · ES {task.es} · EF {task.ef}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-start gap-2">
            <span className="flex size-9 items-center justify-center rounded-full bg-info-bg text-info">
              <Sigma aria-hidden className="size-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Estimasi PERT</h2>
              <p className="text-sm text-ink-2">Te = (O + 4M + P) / 6 per tugas berestimasi.</p>
            </div>
          </div>

          {pert.expectedDuration === null ? (
            <p className="rounded-md border border-dashed border-border px-3 py-4 text-sm text-ink-3">
              Isi estimasi optimistis dan pesimistis pada dialog tugas agar durasi PERT
              dapat dihitung.
            </p>
          ) : (
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-2">Durasi harapan proyek</dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {pert.expectedDuration.toFixed(2)} hari
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-2">Total varians</dt>
                <dd className="tabular-nums text-ink">{pert.totalVariance?.toFixed(2) ?? "—"}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-2">Standar deviasi</dt>
                <dd className="tabular-nums text-ink">
                  {pert.standardDeviation?.toFixed(2) ?? "—"} hari
                </dd>
              </div>
            </dl>
          )}

          <p className="mt-auto text-xs text-ink-3">
            Contoh: estimasi 8 / 10 / 15 hari menghasilkan Te ≈ 10,50 hari.
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-ink">Tabel CPM</h2>
            <p className="text-sm text-ink-2">
              Earliest/Latest Start dan Finish dalam hari kerja sejak awal proyek.
            </p>
          </div>
          <Badge tone="neutral">{analysis.tasks.length} tugas daun</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="bg-surface-2 text-left text-[11px] font-semibold tracking-wide text-ink-3 uppercase">
                <th scope="col" className="px-4 py-2.5">Tugas</th>
                <th scope="col" className="px-3 py-2.5 text-right">Durasi</th>
                <th scope="col" className="px-3 py-2.5 text-right">ES</th>
                <th scope="col" className="px-3 py-2.5 text-right">EF</th>
                <th scope="col" className="px-3 py-2.5 text-right">LS</th>
                <th scope="col" className="px-3 py-2.5 text-right">LF</th>
                <th scope="col" className="px-3 py-2.5 text-right">Float</th>
                <th scope="col" className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {analysis.tasks.map((task) => {
                const critical = criticalSet.has(task.id) || task.isCritical;
                return (
                  <tr
                    key={task.id}
                    className={`border-t border-border/70 ${critical ? "bg-danger-bg/40" : ""}`}
                  >
                    <td className="px-4 py-2.5 font-medium text-ink">{task.name}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-ink-2">
                      {task.durationDays}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-ink-2">{task.es}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-ink-2">{task.ef}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-ink-2">{task.ls}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-ink-2">{task.lf}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium text-ink">
                      {task.totalFloat}
                    </td>
                    <td className="px-4 py-2.5">
                      {critical ? (
                        <Badge tone="danger">Kritis</Badge>
                      ) : (
                        <Badge tone="success">Non-kritis</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <span className="flex size-9 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Activity aria-hidden className="size-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Diagram PERT</h2>
              <p className="text-sm text-ink-2">
                Node merah menandai tugas kritis. Geser ke samping bila diagram lebih lebar
                dari layar.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-0.5 shadow-sm">
            <Button
              variant="ghost"
              size="sm"
              aria-label="Perkecil diagram"
              disabled={scale <= 0.6}
              onClick={() => setScale((value) => Math.max(0.6, Number((value - 0.2).toFixed(1))))}
            >
              <ZoomOut aria-hidden className="size-4" />
            </Button>
            <span className="min-w-12 text-center text-sm tabular-nums text-ink-2">
              {Math.round(scale * 100)}%
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Perbesar diagram"
              disabled={scale >= 1.8}
              onClick={() => setScale((value) => Math.min(1.8, Number((value + 0.2).toFixed(1))))}
            >
              <ZoomIn aria-hidden className="size-4" />
            </Button>
          </div>
        </div>

        <div className="thin-scrollbar mt-4 overflow-auto rounded-md border border-border bg-bg p-2">
          <PertDiagram
            analysis={analysis}
            dependencies={snapshot.dependencies}
            scale={scale}
          />
        </div>
      </Card>
    </>
  );
}

function MetricTile({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "danger";
}) {
  return (
    <div
      className={`rounded-lg border px-4 py-3 shadow-sm ${
        tone === "danger"
          ? "border-danger/25 bg-danger-bg/50"
          : "border-border bg-surface"
      }`}
    >
      <p className="text-xs font-medium tracking-wide text-ink-3 uppercase">{label}</p>
      <p
        className={`mt-1 text-lg font-semibold tabular-nums ${
          tone === "danger" ? "text-danger" : "text-ink"
        }`}
      >
        {value}
      </p>
      {hint ? <p className="mt-0.5 truncate text-xs text-ink-3">{hint}</p> : null}
    </div>
  );
}
