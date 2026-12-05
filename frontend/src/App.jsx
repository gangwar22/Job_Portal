import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { WorkerDashboard } from './pages/WorkerDashboard';
import { RecruiterDashboard } from './pages/RecruiterDashboard';
import { NearbyJobsPage } from './pages/NearbyJobsPage';
import { JobDetailsPage } from './pages/JobDetailsPage';
import { JobFormPage } from './pages/JobFormPage';
import { MyApplicationsPage } from './pages/MyApplicationsPage';
import { ApplicantsManagementPage } from './pages/ApplicantsManagementPage';
import { ProfilePage } from './pages/ProfilePage';
import { RatingsPage } from './pages/RatingsPage';
import { AskRozgarPage } from './pages/AskRozgarPage';
import { RagDebugPage } from './pages/RagDebugPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LocationProvider>
          <div className="min-h-screen bg-stone-50 text-slate-900">
            <Navbar />
            <main className="mx-auto max-w-6xl px-4 py-6">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<AuthPage />} />

                {/* Worker Routes */}
                <Route
                  path="/worker/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['worker']}>
                      <WorkerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/worker/applications"
                  element={
                    <ProtectedRoute allowedRoles={['worker']}>
                      <MyApplicationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/worker/profile"
                  element={
                    <ProtectedRoute allowedRoles={['worker']}>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Recruiter Routes */}
                <Route
                  path="/recruiter/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['recruiter']}>
                      <RecruiterDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/recruiter/jobs/new"
                  element={
                    <ProtectedRoute allowedRoles={['recruiter']}>
                      <JobFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/recruiter/jobs/:id/edit"
                  element={
                    <ProtectedRoute allowedRoles={['recruiter']}>
                      <JobFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/recruiter/jobs/:id/applicants"
                  element={
                    <ProtectedRoute allowedRoles={['recruiter']}>
                      <ApplicantsManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/recruiter/profile"
                  element={
                    <ProtectedRoute allowedRoles={['recruiter']}>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Shared Authenticated Routes */}
                <Route
                  path="/jobs"
                  element={
                    <ProtectedRoute>
                      <NearbyJobsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/jobs/:id"
                  element={
                    <ProtectedRoute>
                      <JobDetailsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/users/:id"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/ratings"
                  element={
                    <ProtectedRoute>
                      <RatingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/assistant"
                  element={
                    <ProtectedRoute>
                      <AskRozgarPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/assistant/debug"
                  element={
                    <ProtectedRoute>
                      <RagDebugPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </LocationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
