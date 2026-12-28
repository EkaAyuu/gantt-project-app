import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import {
  DEPENDENCY_TYPES,
  type Assignment,
  type Dependency,
  type DependencyType,
  type Resource,
  type Task,
} from "@gantt/shared";
import { api } from "../../lib/api";
import { errorMessage, useInvalidateProject } from "../../hooks/queries";
import { useToast } from "../ui/toast";
import { Button } from "../ui/button";
import { Select, TextInput } from "../ui/fields";

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-2">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="text-xs text-ink-3">{description}</p>
    </div>
  );
}

export function PredecessorEditor({
  task,
  tasks,
  dependencies,
}: {
  task: Task;
  tasks: Task[];
  dependencies: Dependency[];
}) {
  const projectId = task.projectId;
  const invalidate = useInvalidateProject(projectId);
  const { pushToast } = useToast();

  const incoming = dependencies.filter(
    (dependency) => dependency.successorId === task.id,
  );
  const parentIds = new Set(
    tasks
      .map((candidate) => candidate.parentId)
      .filter((parentId): parentId is string => parentId !== null),
  );
  const options = tasks.filter(
    (candidate) =>
      candidate.id !== task.id &&
      !parentIds.has(candidate.id) &&
      !incoming.some((dependency) => dependency.predecessorId === candidate.id),
  );

  const [predecessorId, setPredecessorId] = useState("");
  const [type, setType] = useState<DependencyType>("FS");
  const [lag, setLag] = useState("0");

  const onError = (error: unknown) =>
    pushToast(errorMessage(error, "Gagal menyimpan dependensi"), "error");

  const addMutation = useMutation({
    mutationFn: () =>
      api.tasks.addDependency(task.id, {
        predecessorId,
        type,
        lagDays: Number(lag) || 0,
      }),
    onSuccess: () => {
      invalidate();
      pushToast("Predecessor ditambahkan");
      setPredecessorId("");
      setLag("0");
    },
    onError,
  });

  const updateMutation = useMutation({
    mutationFn: (input: { id: string; type?: DependencyType; lagDays?: number }) =>
      api.dependencies.update(input.id, {
        type: input.type,
        lagDays: input.lagDays,
      }),
    onSuccess: () => {
      invalidate();
      pushToast("Dependensi diperbarui");
    },
    onError,
  });

  const removeMutation = useMutation({
    mutationFn: (dependencyId: string) => api.dependencies.remove(dependencyId),
    onSuccess: () => {
      invalidate();
      pushToast("Dependensi dihapus");
    },
    onError,
  });

  const nameById = new Map(tasks.map((candidate) => [candidate.id, candidate.name]));

  return (
    <section>
      <SectionHeading
        title="Predecessor"
        description="Hubungan FS/SS dengan jeda hari kerja. Hanya untuk tugas daun."
      />

      {incoming.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-ink-3">
          Belum ada dependensi.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {incoming.map((dependency) => (
            <li
              key={dependency.id}
              className="flex flex-wrap items-end gap-2 rounded-md border border-border bg-surface-2/60 px-3 py-2"
            >
              <span className="min-w-0 flex-1 truncate text-sm text-ink">
                {nameById.get(dependency.predecessorId) ?? "Tugas"}
              </span>
              <div className="flex items-end gap-1.5">
                <label className="flex flex-col gap-0.5 text-[11px] text-ink-3">
                  Tipe
                  <Select
                    aria-label={`Tipe dependensi ${nameById.get(dependency.predecessorId) ?? ""}`}
                    value={dependency.type}
                    onChange={(event) =>
                      updateMutation.mutate({
                        id: dependency.id,
                        type: event.target.value as DependencyType,
                      })
                    }
                    className="h-8 w-20 py-0 text-xs"
                  >
                    {DEPENDENCY_TYPES.map((dependencyType) => (
                      <option key={dependencyType} value={dependencyType}>
                        {dependencyType}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex flex-col gap-0.5 text-[11px] text-ink-3">
                  Lag
                  <TextInput
                    type="number"
                    step={1}
                    defaultValue={dependency.lagDays}
                    aria-label={`Lag dependensi ${nameById.get(dependency.predecessorId) ?? ""}`}
                    className="h-8 w-16 py-0 text-xs"
                    onBlur={(event) => {
                      const lagDays = Number(event.target.value) || 0;
                      if (lagDays !== dependency.lagDays) {
                        updateMutation.mutate({ id: dependency.id, lagDays });
                      }
                    }}
                  />
                </label>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Hapus dependensi"
                  onClick={() => removeMutation.mutate(dependency.id)}
                  className="text-danger hover:bg-danger-bg"
                >
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {options.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-ink-3">
            Tugas sebelumnya
            <Select
              value={predecessorId}
              onChange={(event) => setPredecessorId(event.target.value)}
              className="h-9 py-1 text-sm"
            >
              <option value="">Pilih tugas…</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-3">
            Tipe
            <Select
              value={type}
              onChange={(event) => setType(event.target.value as DependencyType)}
              className="h-9 w-20 py-1 text-sm"
            >
              {DEPENDENCY_TYPES.map((dependencyType) => (
                <option key={dependencyType} value={dependencyType}>
                  {dependencyType}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-3">
            Lag
            <TextInput
              type="number"
              step={1}
              min={-365}
              max={365}
              value={lag}
              onChange={(event) => setLag(event.target.value)}
              className="h-9 w-20 py-1 text-sm"
            />
          </label>
          <Button
            type="button"
            size="sm"
            loading={addMutation.isPending}
            disabled={!predecessorId}
            onClick={() => addMutation.mutate()}
          >
            <Plus aria-hidden className="size-4" />
            Tambah
          </Button>
        </div>
      ) : null}
    </section>
  );
}

export function AssignmentEditor({
  task,
  assignments,
  resources,
}: {
  task: Task;
  assignments: Assignment[];
  resources: Resource[];
}) {
  const projectId = task.projectId;
  const invalidate = useInvalidateProject(projectId);
  const { pushToast } = useToast();

  const current = assignments.filter((assignment) => assignment.taskId === task.id);
  const available = resources.filter(
    (resource) => !current.some((assignment) => assignment.resourceId === resource.id),
  );
  const [resourceId, setResourceId] = useState("");
  const [allocation, setAllocation] = useState("100");

  const onError = (error: unknown) =>
    pushToast(errorMessage(error, "Gagal menyimpan alokasi"), "error");

  const addMutation = useMutation({
    mutationFn: () =>
      api.tasks.addAssignment(task.id, {
        resourceId,
        allocationPercent: Math.min(100, Math.max(1, Number(allocation) || 100)),
      }),
    onSuccess: () => {
      invalidate();
      pushToast("Anggota dialokasikan");
      setResourceId("");
      setAllocation("100");
    },
    onError,
  });

  const updateMutation = useMutation({
    mutationFn: (input: { id: string; allocationPercent: number }) =>
      api.assignments.update(input.id, input.allocationPercent),
    onSuccess: () => {
      invalidate();
      pushToast("Alokasi diperbarui");
    },
    onError,
  });

  const removeMutation = useMutation({
    mutationFn: (assignmentId: string) => api.assignments.remove(assignmentId),
    onSuccess: () => {
      invalidate();
      pushToast("Alokasi dihapus");
    },
    onError,
  });

  const nameById = new Map(resources.map((resource) => [resource.id, resource.name]));

  return (
    <section>
      <SectionHeading
        title="Penanggung jawab"
        description="Alokasikan anggota tim beserta persentase beban kerja."
      />

      {current.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-ink-3">
          Belum ada anggota dialokasikan.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {current.map((assignment) => (
            <li
              key={assignment.id}
              className="flex items-center gap-2 rounded-md border border-border bg-surface-2/60 px-3 py-2"
            >
              <span className="min-w-0 flex-1 truncate text-sm text-ink">
                {nameById.get(assignment.resourceId) ?? "Anggota"}
              </span>
              <label className="flex items-center gap-1 text-xs text-ink-3">
                <TextInput
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  defaultValue={assignment.allocationPercent}
                  aria-label={`Alokasi ${nameById.get(assignment.resourceId) ?? ""}`}
                  className="h-8 w-16 py-0 text-xs"
                  onBlur={(event) => {
                    const allocationPercent = Math.min(
                      100,
                      Math.max(1, Number(event.target.value) || 1),
                    );
                    if (allocationPercent !== assignment.allocationPercent) {
                      updateMutation.mutate({
                        id: assignment.id,
                        allocationPercent,
                      });
                    }
                  }}
                />
                %
              </label>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Hapus alokasi"
                onClick={() => removeMutation.mutate(assignment.id)}
                className="text-danger hover:bg-danger-bg"
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {available.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-ink-3">
            Anggota
            <Select
              value={resourceId}
              onChange={(event) => setResourceId(event.target.value)}
              className="h-9 py-1 text-sm"
            >
              <option value="">Pilih anggota…</option>
              {available.map((resource) => (
                <option key={resource.id} value={resource.id}>
                  {resource.name} — {resource.role}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-3">
            Alokasi (%)
            <TextInput
              type="number"
              min={1}
              max={100}
              step={1}
              value={allocation}
              onChange={(event) => setAllocation(event.target.value)}
              className="h-9 w-20 py-1 text-sm"
            />
          </label>
          <Button
            type="button"
            size="sm"
            loading={addMutation.isPending}
            disabled={!resourceId}
            onClick={() => addMutation.mutate()}
          >
            <Plus aria-hidden className="size-4" />
            Alokasikan
          </Button>
        </div>
      ) : null}
    </section>
  );
}
