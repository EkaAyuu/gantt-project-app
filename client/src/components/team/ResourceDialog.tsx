import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { emailSchema, type Resource } from "@gantt/shared";
import { api } from "../../lib/api";
import { errorMessage, useInvalidateProject } from "../../hooks/queries";
import { useToast } from "../ui/toast";
import { Modal } from "../ui/modal";
import { Button } from "../ui/button";
import { Field, TextInput } from "../ui/fields";

const resourceFormSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(100),
  email: emailSchema,
  role: z.string().trim().min(1, "Peran wajib diisi").max(100),
  salary: z
    .number({ error: "Gaji wajib diisi" })
    .int("Gaji harus bilangan bulat")
    .min(0, "Gaji tidak boleh negatif")
    .max(1_000_000_000, "Gaji terlalu besar"),
});

type ResourceFormValues = z.infer<typeof resourceFormSchema>;

export function ResourceDialog({
  open,
  onClose,
  projectId,
  resource,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  resource: Resource | null;
}) {
  const invalidate = useInvalidateProject(projectId);
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [serverError, setServerError] = useState<string | undefined>();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResourceFormValues>({
    resolver: zodResolver(resourceFormSchema),
    defaultValues: { name: "", email: "", role: "", salary: 0 },
  });

  useEffect(() => {
    setServerError(undefined);
    reset(
      resource
        ? {
            name: resource.name,
            email: resource.email,
            role: resource.role,
            salary: resource.salary,
          }
        : { name: "", email: "", role: "", salary: 0 },
    );
  }, [resource, open, reset]);

  const mutation = useMutation({
    mutationFn: (values: ResourceFormValues) =>
      resource
        ? api.resources.update(resource.id, values)
        : api.resources.create(projectId, values),
    onSuccess: () => {
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      pushToast(resource ? "Data anggota diperbarui" : "Anggota tim ditambahkan");
      onClose();
    },
    onError: (error) => setServerError(errorMessage(error, "Gagal menyimpan anggota")),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={resource ? "Ubah anggota tim" : "Anggota tim baru"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Batal
          </Button>
          <Button type="submit" form="resource-form" loading={mutation.isPending}>
            Simpan
          </Button>
        </>
      }
    >
      <form
        id="resource-form"
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        {serverError ? (
          <div role="alert" className="rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-sm text-danger">
            {serverError}
          </div>
        ) : null}

        <Field id="resource-name" label="Nama" required error={errors.name?.message}>
          <TextInput id="resource-name" {...register("name")} />
        </Field>
        <Field id="resource-email" label="Email" required error={errors.email?.message}>
          <TextInput id="resource-email" type="email" {...register("email")} />
        </Field>
        <Field id="resource-role" label="Peran" required error={errors.role?.message}>
          <TextInput id="resource-role" placeholder="Contoh: Backend Developer" {...register("role")} />
        </Field>
        <Field
          id="resource-salary"
          label="Gaji per bulan (Rp)"
          required
          hint="Dipakai untuk menghitung tarif harian (gaji / 22)."
          error={errors.salary?.message}
        >
          <TextInput
            id="resource-salary"
            type="number"
            min={0}
            step={100000}
            {...register("salary", { valueAsNumber: true })}
          />
        </Field>
      </form>
    </Modal>
  );
}
