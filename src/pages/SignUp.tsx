import { useState } from 'react'
import { IoEyeOffOutline, IoEyeOutline } from 'react-icons/io5'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout, { authButton, AuthError, authInput } from '../components/auth/AuthLayout'
import { LegalLink } from '../components/common/LegalSheet'
import { useAuth } from '../contexts/AuthContext'

export default function SignUp() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const { signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError('The two passwords don’t match.')
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    if (!agreedToTerms) {
      setError('Agree to the Terms of Service and Privacy Policy to continue.')
      return
    }

    setLoading(true)

    try {
      await signUp(email.trim(), password)
      navigate('/feed', { replace: true })
    } catch (err: any) {
      const code = err?.code || ''
      if (code === 'auth/email-already-in-use') {
        setError('An account with this email already exists.')
      } else if (code === 'auth/weak-password') {
        setError('Choose a stronger password: longer, with numbers or symbols.')
      } else if (code === 'auth/invalid-email') {
        setError('Enter a valid email address.')
      } else {
        setError('Sign up didn’t go through. Try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Join Cultiva"
      subtitle="Create your account. You’ll set up your profile next."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/signin" className="font-medium text-ink underline-offset-4 transition hover:text-primary hover:underline">
            Sign in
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
              autoComplete="new-password"
              className={`${authInput} pr-12`}
              placeholder="At least 8 characters"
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

        <div>
          <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-medium text-ink-2">
            Confirm password
          </label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
            className={authInput}
          />
        </div>

        <label className="flex items-start gap-3 pt-1 text-sm">
          <input
            type="checkbox"
            checked={agreedToTerms}
            onChange={(e) => setAgreedToTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-primary"
          />
          <span className="text-ink-3">
            I agree to the{' '}
            <LegalLink doc="terms" className="text-ink underline underline-offset-4 hover:text-primary">
              Terms of Service
            </LegalLink>{' '}
            and{' '}
            <LegalLink doc="privacy" className="text-ink underline underline-offset-4 hover:text-primary">
              Privacy Policy
            </LegalLink>
          </span>
        </label>

        <button
          type="submit"
          disabled={loading || !email || !password || !confirmPassword || !agreedToTerms}
          className={`${authButton} mt-2`}
        >
          {loading ? 'Creating your account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  )
}
