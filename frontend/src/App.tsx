import { QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AdminRoute } from './auth/AdminRoute'
import { AuthProvider } from './auth/AuthContext'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { LoadingScreen } from './components/LoadingScreen'
import { ToastProvider } from './components/ToastProvider'
import { AppLayout } from './layout/AppLayout'
import { queryClient } from './lib/queryClient'
import { EventsPage } from './features/events/EventsPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RegisterPage } from './pages/RegisterPage'

const MyBookingsPage = lazy(() =>
  import('./features/bookings/MyBookingsPage').then((module) => ({
    default: module.MyBookingsPage,
  })),
)
const AdminEventsPage = lazy(() =>
  import('./features/admin/AdminEventsPage').then((module) => ({
    default: module.AdminEventsPage,
  })),
)
const CreateEventPage = lazy(() =>
  import('./features/admin/EventFormPage').then((module) => ({
    default: module.CreateEventPage,
  })),
)
const EditEventPage = lazy(() =>
  import('./features/admin/EventFormPage').then((module) => ({
    default: module.EditEventPage,
  })),
)

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <ToastProvider>
            <Suspense fallback={<LoadingScreen />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route element={<AppLayout />}>
                  <Route element={<ProtectedRoute />}>
                    <Route index element={<EventsPage />} />
                    <Route path="/bookings" element={<MyBookingsPage />} />

                    <Route element={<AdminRoute />}>
                      <Route path="/admin/events" element={<AdminEventsPage />} />
                      <Route path="/admin/events/new" element={<CreateEventPage />} />
                      <Route path="/admin/events/:id/edit" element={<EditEventPage />} />
                    </Route>
                  </Route>

                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </Suspense>
          </ToastProvider>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
