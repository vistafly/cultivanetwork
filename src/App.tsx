import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import AuthGate from './components/auth/AuthGate'
import LoadingSpinner from './components/common/LoadingSpinner'
import AppShell from './components/layout/AppShell'
import PublicOrPrivateShell from './components/layout/PublicOrPrivateShell'
import { LegalProvider } from './components/common/LegalSheet'
import { AuthProvider } from './contexts/AuthContext'

// Each page loads when it is first visited, so the landing page's animation code and the app's pages
// don't weigh on each other.
const Landing = lazy(() => import('./pages/Landing'))
const SignIn = lazy(() => import('./pages/SignIn'))
const SignUp = lazy(() => import('./pages/SignUp'))
const Feed = lazy(() => import('./pages/Feed'))
const Discover = lazy(() => import('./pages/Discover'))
const Manage = lazy(() => import('./pages/Manage'))
const Events = lazy(() => import('./pages/Events'))
const Messages = lazy(() => import('./pages/Messages'))
const Profile = lazy(() => import('./pages/Profile'))
const ProfileEdit = lazy(() => import('./pages/ProfileEdit'))
const Settings = lazy(() => import('./pages/Settings'))
const Admin = lazy(() => import('./pages/Admin'))
// the founders' faces on their own, to tune their motion: only while developing, never in the built site
const FoundersLab = import.meta.env.DEV ? lazy(() => import('./pages/FoundersLab')) : null

const PageFallback = () => (
  <div className="flex min-h-[60vh] items-center justify-center">
    <LoadingSpinner />
  </div>
)

export default function App() {
  return (
    <AuthProvider>
      <LegalProvider>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Landing />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          {FoundersLab && <Route path="/lab/founders" element={<FoundersLab />} />}

          {/* Public profile (viewable signed-out, interactions gated) */}
          <Route element={<PublicOrPrivateShell />}>
            <Route path="/profile/:id" element={<Profile />} />
          </Route>

          {/* Protected routes */}
          <Route element={<AuthGate />}>
            <Route element={<AppShell />}>
              <Route path="/feed" element={<Feed />} />
              <Route path="/discover" element={<Discover />} />
              <Route path="/manage" element={<Manage />} />
              <Route path="/events" element={<Events />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/profile/edit" element={<ProfileEdit />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/admin" element={<Admin />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
      </LegalProvider>
    </AuthProvider>
  )
}
