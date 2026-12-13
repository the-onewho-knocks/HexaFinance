import type { ReactNode } from 'react'
import { Activity, ArrowLeft, ArrowUpRight, FlaskConical } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '../../../components/layout/BrandLogo'
import { APP_NAME } from '../../../lib/constants'
import { GoogleLoginButton } from './GoogleLoginButton'
import './auth-layout.css'

interface AuthLayoutProps {
  title: string
  description: string
  children: ReactNode
  alternate: ReactNode
  guestAction?: () => void
}

export function AuthLayout({ title, description, children, alternate, guestAction }: AuthLayoutProps) {
  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <Link className="auth-brand" to="/"><BrandLogo /></Link>
        <Link className="auth-back" to="/"><ArrowLeft size={15} aria-hidden="true" /> Back to markets</Link>
      </header>

      <main className="auth-main">
        <section className="auth-card" aria-labelledby="auth-title">
          <div className="auth-heading">
            <h1 id="auth-title">{title}</h1>
            <p>{description}</p>
          </div>
          {children}
          <GoogleLoginButton />
          {guestAction && <button type="button" onClick={guestAction} className="auth-guest">
            Continue as guest <ArrowUpRight size={15} aria-hidden="true" />
          </button>}
          <div className="auth-alternate">{alternate}</div>
        </section>

        <aside className="auth-intro" aria-labelledby="auth-intro-title">
          <div className="auth-intro-content">
            <h2 id="auth-intro-title">Your market<br /> workspace</h2>
            <p>Follow stocks, research companies, and practice trading with a simulated balance.</p>
            <nav className="auth-market-links" aria-label={`Explore ${APP_NAME}`}>
              <Link to="/"><Activity size={17} aria-hidden="true" /> Market overview <ArrowUpRight size={15} aria-hidden="true" /></Link>
              <Link to="/research"><FlaskConical size={17} aria-hidden="true" /> Stock research <ArrowUpRight size={15} aria-hidden="true" /></Link>
            </nav>
          </div>
        </aside>
      </main>
    </div>
  )
}
