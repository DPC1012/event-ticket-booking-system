import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AdminRoute } from './auth/AdminRoute'
import { AuthProvider } from './auth/AuthContext'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { AppLayout } from './layout/AppLayout'
import { queryClient } from './lib/queryClient'
import { ToastProvider } from './components/ToastProvider'
import { EventsPage } from './features/events/EventsPage'
import { MyBookingsPage } from './features/bookings/MyBookingsPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RegisterPage } from './pages/RegisterPage'

function Placeholder() {
  return (
    <div>
      <h1 className="text-4xl">What's on</h1>
      <p className="mt-2 text-ink/70">The programme is being printed.</p>
    </div>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route element={<AppLayout />}>
                <Route element={<ProtectedRoute />}>
                  <Route index element={<EventsPage />} />
                  <Route path="/bookings" element={<MyBookingsPage />} />

                  <Route element={<AdminRoute />}>
                    <Route path="/admin/events" element={<Placeholder />} />
                  </Route>
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}
