import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { authApi } from '../../features/auth/api/authApi'
import { setUser, setToken } from '../../features/auth/store/authSlice'
import { AuthLayout } from '../../features/auth/components/AuthLayout'
import { Input } from '../../components/ui/Input'
import type { AppDispatch } from '../../app/store'

export default function SignupPage() {
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setLocalError] = useState('')

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setLocalError('Please fill in all fields')
      return
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match')
      return
    }
    if (password.length < 8) {
      setLocalError('Password must be at least 8 characters')
      return
    }
    setLoading(true)
    setLocalError('')
    try {
      const { token, user } = await authApi.register(name.trim(), email.trim(), password)
      dispatch(setToken(token))
      dispatch(setUser(user))
      navigate('/dashboard')
    } catch {
      setLocalError('Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Create an account"
      description="Save price alerts, track a portfolio, and place simulated trades."
      alternate={<>Already have an account? <Link to="/login">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit} className="auth-form">
        <Input label="Full name" name="name" autoComplete="name" placeholder="Your name" required
          value={name} onChange={(event) => setName(event.target.value)} />
        <Input label="Email address" name="email" type="email" autoComplete="username" placeholder="you@example.com" required
          value={email} onChange={(event) => setEmail(event.target.value)} />
        <Input label="Password" name="password" type="password" autoComplete="new-password" placeholder="At least 8 characters" minLength={8} required
          value={password} onChange={(event) => setPassword(event.target.value)} />
        <Input label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" required
          value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="auth-primary" disabled={loading}>{loading ? 'Creating account…' : 'Create account'}</button>
      </form>
    </AuthLayout>
  )
}
