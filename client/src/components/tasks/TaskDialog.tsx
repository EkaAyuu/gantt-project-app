import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import type { Assignment, Dependency, Resource, Task } from "@gantt/shared";
import { api } from "../../lib/api";
import { errorMessage, useInvalidateProject } from "../../hooks/queries";
import { useToast } from "../ui/toast";
import { Button } from "../ui/button";
import { ConfirmDialog, Modal } from "../ui/modal";
import {
  NEW_TASK_DEFAULTS,
  TaskForm,
  taskToFormValues,
  type TaskFormValues,
} from "./TaskForm";
import { AssignmentEditor, PredecessorEditor } from "./TaskLinkEditors";

function descendantsOf(tasks: readonly Task[], taskId: string): Set<string> {
  const result = new Set<string>();
  const stack = [taskId];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) continue;
    for (const task of tasks) {
      if (task.parentId === current && !result.has(task.id)) {
        result.add(task.id);
        stack.push(task.id);
      }
    }
  }
  return result;
}

export function TaskDialog({
  open,
  onClose,
  projectId,
  projectStartDate,
  task,
  tasks,
  dependencies,
  resources,
  assignments,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  projectStartDate: string;
  task: Task | null;
  tasks: Task[];
  dependencies: Dependency[];
  resources: Resource[];
  assignments: Assignment[];
}) {
  const invalidate = useInvalidateProject(projectId);
  const { pushToast } = useToast();
  const [serverError, setServerError] = useState<string | undefined>();
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setServerError(undefined);
  }, [task?.id, open]);

  const hasChildren = task
    ? tasks.some((candidate) => candidate.parentId === task.id)
    : false;

  const blocked = task ? descendantsOf(tasks, task.id) : new Set<string>();
  const parentOptions = tasks
    .filter((candidate) => candidate.id !== task?.id && !blocked.has(candidate.id))
    .map((candidate) => ({ id: candidate.id, name: candidate.name }));

  const defaultValues: TaskFormValues = task
    ? taskToFormValues(task, projectStartDate)
    : { ...NEW_TASK_DEFAULTS, startDate: projectStartDate };

  const deleteMutation = useMutation({
    mutationFn: (taskId: string) => api.tasks.remove(taskId),
    onSuccess: () => {
      invalidate();
      setConfirmDelete(false);
      pushToast("Tugas dihapus");
      onClose();
    },
    onError: (error) => {
      setConfirmDelete(false);
      setServerError(errorMessage(error, "Gagal menghapus tugas"));
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: TaskFormValues) => {
      const description =
        values.description.trim() === "" ? null : values.description;

      if (!task) {
        return api.tasks.create(projectId, {
          name: values.name,
          description,
          parentId: values.parentId === "" ? null : values.parentId,
          durationDays: values.durationDays,
          startDate: values.startDate,
          priority: values.priority,
          color: values.color,
          progress: values.progress,
          optimisticDays: values.optimisticDays,
          pessimisticDays: values.pessimisticDays,
        });
      }

      const nextParentId = values.parentId === "" ? null : values.parentId;
      if (nextParentId !== task.parentId) {
        await api.tasks.move(task.id, {
          parentId: nextParentId,
          position: task.position,
        });
      }

      return api.tasks.update(
        task.id,
        hasChildren
          ? {
              name: values.name,
              description,
              priority: values.priority,
              color: values.color,
            }
          : {
              name: values.name,
              description,
              durationDays: values.durationDays,
              startDate: values.startDate,
              priority: values.priority,
              color: values.color,
              progress: values.progress,
              optimisticDays: values.optimisticDays,
              pessimisticDays: values.pessimisticDays,
            },
      );
    },
    onSuccess: () => {
      invalidate();
      pushToast(task ? "Perubahan tugas disimpan" : "Tugas ditambahkan");
      onClose();
    },
    onError: (error) => setServerError(errorMessage(error, "Gagal menyimpan tugas")),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={task ? "Ubah tugas" : "Tugas baru"}
      description={
        task
          ? "Perubahan akan menghitung ulang seluruh jadwal proyek."
          : "Durasi dihitung dalam hari kerja dan mengikuti kalender proyek."
      }
    >
      <div className="flex flex-col gap-6">
        <TaskForm
          key={task?.id ?? "new"}
          id="task-form"
          defaultValues={defaultValues}
          parentOptions={parentOptions}
          isParentTask={hasChildren}
          submitting={saveMutation.isPending}
          serverError={serverError}
          onSubmit={(values) => saveMutation.mutate(values)}
          onCancel={onClose}
          formStartDate={projectStartDate}
        />

        {task && !hasChildren ? (
          <>
            <PredecessorEditor
              task={task}
              tasks={tasks}
              dependencies={dependencies}
            />
            <AssignmentEditor
              task={task}
              assignments={assignments}
              resources={resources}
            />
          </>
        ) : null}

        {task && hasChildren ? (
          <p className="rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-ink-2">
            Predecessor dan alokasi hanya tersedia untuk tugas daun.
          </p>
        ) : null}

        {!task ? (
          <p className="rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-ink-2">
            Setelah tugas disimpan, Anda dapat menambahkan predecessor dan
            penanggung jawab melalui tombol ubah.
          </p>
        ) : null}

        {task ? (
          <div className="flex flex-col gap-2 rounded-md border border-danger/30 bg-danger-bg/40 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-danger">Hapus tugas</p>
              <p className="text-xs text-ink-2">
                Sub-tugas, dependensi, dan alokasi pada tugas ini ikut terhapus.
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmDelete(true)}
              className="self-start sm:self-auto"
            >
              <Trash2 aria-hidden className="size-4" />
              Hapus tugas
            </Button>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus tugas?"
        message={`"${task?.name ?? ""}" beserta sub-tugas, dependensi, dan alokasinya akan dihapus. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus tugas"
        loading={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (task) deleteMutation.mutate(task.id);
        }}
      />
    </Modal>
  );
}
