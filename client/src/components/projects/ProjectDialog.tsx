import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isValidISODate } from "@gantt/shared";
import { api } from "../../lib/api";
import { errorMessage } from "../../hooks/queries";
import { useToast } from "../ui/toast";
import { Modal } from "../ui/modal";
import { Button } from "../ui/button";
import { Field, TextInput, Textarea } from "../ui/fields";

const projectFormSchema = z.object({
  name: z.string().trim().min(1, "Nama proyek wajib diisi").max(150),
  description: z.string().max(2000),
  startDate: z
    .string()
    .refine((value) => isValidISODate(value), "Tanggal mulai tidak valid"),
});

type ProjectFormValues = z.infer<typeof projectFormSchema>;

export function ProjectDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (projectId: string) => void;
}) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: { name: "", description: "", startDate: "" },
  });

  useEffect(() => {
    if (open) reset({ name: "", description: "", startDate: "" });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: (values: ProjectFormValues) =>
      api.projects.create({
        name: values.name,
        description: values.description.trim() === "" ? null : values.description,
        startDate: values.startDate,
      }),
    onSuccess: (project) => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      pushToast("Proyek berhasil dibuat");
      onClose();
      onCreated?.(project.id);
    },
    onError: (error) => {
      setError("root", { message: errorMessage(error, "Gagal membuat proyek") });
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Proyek baru"
      description="Tentukan nama dan tanggal mulai. Akhir pekan dapat diubah di halaman Kalender."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Batal
          </Button>
          <Button
            type="submit"
            form="project-form"
            loading={mutation.isPending}
          >
            Buat proyek
          </Button>
        </>
      }
    >
      <form
        id="project-form"
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        {errors.root?.message ? (
          <div role="alert" className="rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-sm text-danger">
            {errors.root.message}
          </div>
        ) : null}

        <Field id="project-name" label="Nama proyek" required error={errors.name?.message}>
          <TextInput
            id="project-name"
            placeholder="Contoh: Peluncuran aplikasi mobile"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
        </Field>

        <Field id="project-description" label="Deskripsi" error={errors.description?.message}>
          <Textarea
            id="project-description"
            placeholder="Ringkasan singkat tujuan proyek (opsional)"
            {...register("description")}
          />
        </Field>

        <Field id="project-start" label="Tanggal mulai" required error={errors.startDate?.message}>
          <TextInput
            id="project-start"
            type="date"
            aria-invalid={Boolean(errors.startDate)}
            {...register("startDate")}
          />
        </Field>
      </form>
    </Modal>
  );
}
