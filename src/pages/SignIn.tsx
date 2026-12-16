import { useState } from 'react'
import { IoEyeOffOutline, IoEyeOutline } from 'react-icons/io5'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout, { authButton, AuthError, authInput } from '../components/auth/AuthLayout'
import { useAuth } from '../contexts/AuthContext'

/** Where to go after signing in: a path on this site only (never another site) */
const safeReturnTo = (v: string | null): string =>
  v && v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') ? v : '/feed'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await signIn(email.trim(), password)
      navigate(safeReturnTo(params.get('returnTo')), { replace: true })
    } catch (err: any) {
      const code = err?.code || ''
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setError('That email and password don’t match an account.')
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Wait a few minutes, then try again.')
      } else if (code === 'auth/network-request-failed') {
        setError('No connection. Check your network and try again.')
      } else {
        setError('Sign in didn’t go through. Try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your Cultiva account."
      footer={
        <>
          New to Cultiva?{' '}
          <Link to="/signup" className="font-medium text-ink underline-offset-4 transition hover:text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthError message={error} />

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink-2">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            className={authInput}
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink-2">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className={`${authInput} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 transition hover:text-ink"
            >
              {showPassword ? <IoEyeOffOutline size={20} /> : <IoEyeOutline size={20} />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading || !email || !password} className={`${authButton} mt-2`}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  )
}
