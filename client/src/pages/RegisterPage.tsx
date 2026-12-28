import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { registerSchema, type RegisterInput } from "@gantt/shared";
import { useAuth } from "../auth/AuthProvider";
import { AuthLayout } from "../components/layout/AuthLayout";
import { Button } from "../components/ui/button";
import { Field, TextInput } from "../components/ui/fields";
import { errorMessage } from "../hooks/queries";

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await registerUser(values);
      navigate("/projects", { replace: true });
    } catch (error) {
      setError("root", { message: errorMessage(error, "Gagal mendaftar. Coba lagi.") });
    }
  });

  return (
    <AuthLayout
      title="Buat akun baru"
      description="Mulai rencanakan proyek pertama Anda dalam beberapa menit."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link to="/login" className="font-medium text-brand-700 hover:underline">
            Masuk
          </Link>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        {errors.root?.message ? (
          <div role="alert" className="rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-sm text-danger">
            {errors.root.message}
          </div>
        ) : null}

        <Field id="name" label="Nama lengkap" required error={errors.name?.message}>
          <TextInput
            id="name"
            autoComplete="name"
            placeholder="Nama Anda"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
        </Field>

        <Field id="email" label="Email" required error={errors.email?.message}>
          <TextInput
            id="email"
            type="email"
            autoComplete="email"
            placeholder="nama@contoh.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
        </Field>

        <Field
          id="password"
          label="Password"
          required
          hint="Minimal 8 karakter."
          error={errors.password?.message}
        >
          <div className="relative">
            <TextInput
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className="pr-10"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-3 hover:text-ink"
            >
              {showPassword ? (
                <EyeOff aria-hidden className="size-4" />
              ) : (
                <Eye aria-hidden className="size-4" />
              )}
            </button>
          </div>
        </Field>

        <Button type="submit" loading={isSubmitting} className="mt-1 w-full">
          Buat akun
        </Button>
      </form>
    </AuthLayout>
  );
}
