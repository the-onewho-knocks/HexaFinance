import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { ArrowUpRight, Menu } from 'lucide-react'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { logout } from '../../features/auth/store/authSlice'
import { BrandLogo } from './BrandLogo'

export default function Header({ sidebarOpen, onToggleSidebar }: { sidebarOpen: boolean; onToggleSidebar: () => void }) {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { token, user, isAuthenticated } = useAuth()
  const { pathname } = useLocation()
  const page = pathname === '/' ? 'Markets' : pathname.split('/')[1].replaceAll('-', ' ')

  return (
    <header className="workspace-header">
      <div className="workspace-header-title">
        <button type="button" onClick={onToggleSidebar} aria-label="Toggle navigation" aria-expanded={sidebarOpen} aria-controls="workspace-sidebar" className="workspace-menu" id="workspace-menu">
          <Menu size={20} />
        </button>
        <Link className="workspace-mobile-brand" to="/"><BrandLogo /></Link>
        <div className="workspace-breadcrumb"><span>Workspace</span><span>/</span><strong>{page}</strong></div>
      </div>
      <div className="workspace-header-actions">
        {token ? <>
          <Link className="workspace-signin" to="/profile">{user?.name || 'Profile'}</Link>
          <button type="button" className="workspace-action" onClick={() => { dispatch(logout()); navigate('/') }}>Sign out</button>
        </> : <>
          <Link className="workspace-signin" to="/login">Sign in</Link>
          <Link className="workspace-action" to={isAuthenticated ? '/trade' : '/login?guest=1'}>{isAuthenticated ? 'Paper trade' : 'Explore as guest'} <ArrowUpRight size={14} /></Link>
        </>}
      </div>
    </header>
  )
}
