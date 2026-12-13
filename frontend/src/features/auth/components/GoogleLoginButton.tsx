import { useEffect, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../api/authApi'
import { setUser, setToken } from '../store/authSlice'
import type { AppDispatch } from '../../../app/store'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

export function GoogleLoginButton() {
  const dispatch = useDispatch<AppDispatch>()
  const navigate = useNavigate()
  const buttonRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!CLIENT_ID) return
    let active = true

    async function handleCredential(credential: string) {
      try {
        const { token, user } = await authApi.googleLogin(credential)
        if (!active) return
        dispatch(setToken(token))
        dispatch(setUser(user))
        navigate('/dashboard')
      } catch {
        if (active) setError('Google sign-in failed. Try again or use email and password.')
      }
    }

    function renderButton() {
      const google = window.google?.accounts?.id
      if (!google || !buttonRef.current) return
      google.initialize({
        client_id: CLIENT_ID,
        callback: ({ credential }: { credential: string }) => void handleCredential(credential),
        cancel_on_tap_outside: false,
      })
      google.renderButton(buttonRef.current, {
        type: 'standard',
        shape: 'rectangular',
        theme: 'outline',
        text: 'signin_with',
        size: 'large',
        width: buttonRef.current.clientWidth || 280,
        logo_alignment: 'left',
      })
    }

    if (window.google?.accounts?.id) {
      renderButton()
      return () => { active = false }
    }

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = renderButton
    script.onerror = () => setError('Google sign-in is unavailable. You can use email and password.')
    document.head.appendChild(script)
    return () => {
      active = false
      script.onload = null
      script.onerror = null
      script.remove()
    }
  }, [dispatch, navigate])

  if (!CLIENT_ID) return null

  return <div className="auth-google">
    <div className="auth-google-label">or</div>
    <div ref={buttonRef} />
    {error && <p role="alert" className="auth-error mt-2">{error}</p>}
  </div>
}
