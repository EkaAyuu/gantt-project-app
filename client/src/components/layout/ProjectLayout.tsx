import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Activity, CalendarDays, ChartGantt, ChevronRight, Users } from "lucide-react";
import type { ProjectSnapshot } from "@gantt/shared";
import { useProjectQuery } from "../../hooks/queries";
import { errorMessage } from "../../hooks/queries";
import { ErrorState, LoadingState, PageHeader, Skeleton } from "../ui/surface";

const TABS = [
  { key: "gantt", label: "Gantt", icon: ChartGantt },
  { key: "team", label: "Tim", icon: Users },
  { key: "calendar", label: "Kalender", icon: CalendarDays },
  { key: "analysis", label: "Analisis", icon: Activity },
] as const;

export type ProjectTab = (typeof TABS)[number]["key"];

export function ProjectLayout({
  projectId,
  active,
  actions,
  children,
}: {
  projectId: string;
  active: ProjectTab;
  actions?: ReactNode;
  children: (snapshot: ProjectSnapshot) => ReactNode;
}) {
  const query = useProjectQuery(projectId);

  if (query.isLoading) {
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-2/3 max-w-md" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <LoadingState rows={4} label="Memuat proyek" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="flex flex-col gap-4">
        <Link to="/projects" className="text-sm font-medium text-brand-700 hover:underline">
          ← Kembali ke daftar proyek
        </Link>
        <ErrorState
          message={errorMessage(query.error, "Proyek tidak ditemukan atau gagal dimuat.")}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const snapshot = query.data;

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-ink-3">
        <Link to="/projects" className="hover:text-ink hover:underline">
          Proyek
        </Link>
        <ChevronRight aria-hidden className="size-4" />
        <span aria-current="page" className="truncate font-medium text-ink-2">
          {snapshot.project.name}
        </span>
      </nav>

      <PageHeader
        eyebrow="Proyek"
        title={snapshot.project.name}
        description={
          snapshot.project.description ??
          "Kelola jadwal, tim, kalender, dan analisis proyek."
        }
        actions={actions}
      />

      <div className="thin-scrollbar -mx-1 overflow-x-auto border-b border-border">
        <div className="flex min-w-max gap-1 px-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.key === active;
            return (
              <Link
                key={tab.key}
                to={`/projects/${projectId}/${tab.key}`}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2 rounded-t-md border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "border-brand-700 text-brand-800"
                    : "border-transparent text-ink-2 hover:border-border-strong hover:text-ink"
                }`}
              >
                <Icon aria-hidden className="size-4" />
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>

      {children(snapshot)}
    </div>
  );
}
