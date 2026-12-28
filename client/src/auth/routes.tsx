import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "./AuthProvider";

export function ProtectedRoute() {
  const { token, isLoading } = useAuth();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (isLoading) {
    return (
      <div
        role="status"
        className="flex min-h-screen items-center justify-center gap-2 text-sm text-ink-2"
      >
        <Loader2 aria-hidden className="size-5 animate-spin" />
        Memuat sesi…
      </div>
    );
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { token } = useAuth();
  if (token) return <Navigate to="/projects" replace />;
  return <Outlet />;
}
