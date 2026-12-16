import { useAuth } from '../contexts/AuthContext'
import { isAdminUser } from '../services/adminService'
import { Navigate } from 'react-router-dom'

export default function Admin() {
  const { user } = useAuth()

  if (!isAdminUser(user?.email)) {
    return <Navigate to="/feed" replace />
  }

  return (
    <div>
      <h1 className="mb-6 text-xl font-bold text-ink">Admin Dashboard</h1>
      <div className="rounded-2xl border border-line bg-surface p-6">
        <p className="text-sm text-ink-3">Admin dashboard coming soon.</p>
      </div>
    </div>
  )
}
