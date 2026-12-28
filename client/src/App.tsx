import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute, PublicOnlyRoute } from "./auth/routes";
import { AppLayout } from "./components/layout/AppLayout";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { GanttPage } from "./pages/GanttPage";
import { TeamPage } from "./pages/TeamPage";
import { CalendarPage } from "./pages/CalendarPage";
import { AnalysisPage } from "./pages/AnalysisPage";

export function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<Navigate to="gantt" replace />} />
          <Route path="/projects/:id/gantt" element={<GanttPage />} />
          <Route path="/projects/:id/team" element={<TeamPage />} />
          <Route path="/projects/:id/calendar" element={<CalendarPage />} />
          <Route path="/projects/:id/analysis" element={<AnalysisPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/projects" replace />} />
    </Routes>
  );
}
