import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import type { AnalysisResponse, Project, ProjectSnapshot } from "@gantt/shared";
import { ApiError, api } from "../lib/api";

export function errorMessage(error: unknown, fallback = "Data gagal dimuat."): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function useProjectsQuery() {
  return useQuery<Project[]>({
    queryKey: ["projects"],
    queryFn: api.projects.list,
  });
}

export function useProjectQuery(projectId: string | undefined) {
  return useQuery<ProjectSnapshot>({
    queryKey: ["project", projectId],
    queryFn: () => api.projects.snapshot(projectId as string),
    enabled: Boolean(projectId),
  });
}

export function useAnalysisQuery(projectId: string | undefined, enabled = true) {
  return useQuery<AnalysisResponse>({
    queryKey: ["analysis", projectId],
    queryFn: () => api.analysis.get(projectId as string),
    enabled: Boolean(projectId) && enabled,
  });
}

export function useInvalidateProject(projectId: string) {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    void queryClient.invalidateQueries({ queryKey: ["analysis", projectId] });
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
  }, [queryClient, projectId]);
}
