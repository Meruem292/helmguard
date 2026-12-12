import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "@helmguard/ui";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { SiteDataProvider } from "@/lib/site-data-context";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { AttendancePage } from "@/pages/AttendancePage";
import { MapPage } from "@/pages/MapPage";
import { EmergenciesPage } from "@/pages/EmergenciesPage";
import { EmergencyDetailPage } from "@/pages/EmergencyDetailPage";
import { WorkersPage } from "@/pages/WorkersPage";
import { WorkerDetailPage } from "@/pages/WorkerDetailPage";
import { DevicesPage } from "@/pages/DevicesPage";
import { WorkerDevicePage } from "@/pages/WorkerDevicePage";
import { SchedulesPage } from "@/pages/SchedulesPage";
import { GeofencesPage } from "@/pages/GeofencesPage";
import { SmsPage } from "@/pages/SmsPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { ProfilePage } from "@/pages/ProfilePage";

function RootRedirect() {
  const { session, loading } = useAuth();
  if (loading) {
    return (
      <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center" }}>
        <p style={{ color: "var(--hg-text-muted)" }}>Loading Helmguard…</p>
      </main>
    );
  }
  return <Navigate to={session ? "/dashboard" : "/login"} replace />;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SiteDataProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/emergencies" element={<EmergenciesPage />} />
              <Route path="/emergencies/:id" element={<EmergencyDetailPage />} />
              <Route path="/workers" element={<WorkersPage />} />
              <Route path="/workers/:id" element={<WorkerDetailPage />} />
              <Route path="/devices" element={<DevicesPage />} />
              <Route path="/device" element={<WorkerDevicePage />} />
              <Route path="/schedules" element={<SchedulesPage />} />
              <Route path="/geofences" element={<GeofencesPage />} />
              <Route path="/sms" element={<SmsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </SiteDataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
