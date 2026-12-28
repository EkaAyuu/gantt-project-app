import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { loginSchema, type LoginInput } from "@gantt/shared";
import { useAuth } from "../auth/AuthProvider";
import { AuthLayout } from "../components/layout/AuthLayout";
import { Button } from "../components/ui/button";
import { Field, TextInput } from "../components/ui/fields";
import { errorMessage } from "../hooks/queries";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const redirectTo =
    (location.state as { from?: string } | null)?.from ?? "/projects";

  const onSubmit = handleSubmit(async (values) => {
    try {
      await login(values);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setError("root", { message: errorMessage(error, "Gagal masuk. Coba lagi.") });
    }
  });

  return (
    <AuthLayout
      title="Masuk ke akun Anda"
      description="Kelola jadwal dan tim proyek dari satu tempat."
      footer={
        <>
          Belum punya akun?{" "}
          <Link to="/register" className="font-medium text-brand-700 hover:underline">
            Buat akun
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

        <Field id="email" label="Email" required error={errors.email?.message}>
          <TextInput
            id="email"
            type="email"
            autoComplete="email"
            placeholder="demo@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
        </Field>

        <Field id="password" label="Password" required error={errors.password?.message}>
          <div className="relative">
            <TextInput
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Minimal 8 karakter"
              className="pr-10"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : undefined}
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
          Masuk
        </Button>
      </form>
    </AuthLayout>
  );
}
