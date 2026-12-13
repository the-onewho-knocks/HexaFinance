import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { authApi } from '../../features/auth/api/authApi'
import { setUser, setToken, setGuest } from '../../features/auth/store/authSlice'
import { AuthLayout } from '../../features/auth/components/AuthLayout'
import { Input } from '../../components/ui/Input'
import type { AppDispatch } from '../../app/store'
import { APP_NAME } from '../../lib/constants'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const destination = (location.state as { from?: string } | null)?.from || '/dashboard'
  const dispatch = useDispatch<AppDispatch>()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setLocalError] = useState('')

  useEffect(() => {
    if (searchParams.get('guest') === '1') {
      dispatch(setGuest())
      navigate('/', { replace: true })
    }
  }, [searchParams, dispatch, navigate])

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setLocalError('Please fill in all fields')
      return
    }
    setLoading(true)
    setLocalError('')
    try {
      const { token, user } = await authApi.login(email.trim(), password)
      dispatch(setToken(token))
      dispatch(setUser(user))
      navigate(destination, { replace: true })
    } catch {
      setLocalError('Login failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  const handleGuest = () => {
    dispatch(setGuest())
    navigate('/', { replace: true })
  }

  return (
    <AuthLayout
      title="Sign in"
      description="Access your portfolio and paper trades."
      guestAction={handleGuest}
      alternate={<>New to {APP_NAME}? <Link to="/signup">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit} className="auth-form">
        <Input label="Email address" name="email" type="email" autoComplete="username" placeholder="you@example.com" required
          value={email} onChange={(event) => setEmail(event.target.value)} />
        <Input label="Password" name="password" type="password" autoComplete="current-password" required
          value={password} onChange={(event) => setPassword(event.target.value)} />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="auth-primary" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </AuthLayout>
  )
}
