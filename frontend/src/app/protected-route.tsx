import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/hooks/useAuth'
import { Loader } from '../components/ui/Loader'

export default function ProtectedRoute() {
  const { token, user } = useAuth()
  const location = useLocation()
  if (!token) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  if (!user) return <Loader />
  return <Outlet />
}
