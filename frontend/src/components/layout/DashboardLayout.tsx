import { useEffect, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { APP_NAME } from '../../lib/constants'
import './workspace.css'

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (mobileOpen) document.getElementById('workspace-sidebar-close')?.focus()
  }, [mobileOpen])

  function closeNavigation() {
    setMobileOpen(false)
    document.getElementById('workspace-menu')?.focus()
  }

  return (
    <div className="workspace" onKeyDown={(event) => { if (event.key === 'Escape' && mobileOpen) closeNavigation() }}>
      <a className="workspace-skip" href="#workspace-main">Skip to content</a>
      <button type="button" tabIndex={-1} aria-hidden="true" className={`workspace-backdrop ${mobileOpen ? 'is-open' : ''}`} onClick={closeNavigation} />
      <Sidebar open={mobileOpen} onClose={closeNavigation} onNavigate={() => { if (mobileOpen) closeNavigation() }} />
      <div className="workspace-body">
        <Header sidebarOpen={mobileOpen} onToggleSidebar={() => setMobileOpen((value) => !value)} />
        <main className="workspace-main" id="workspace-main"><Outlet /></main>
        <footer className="workspace-footer"><span>{APP_NAME} · Paper trading</span><Link to="/about">About {APP_NAME}</Link></footer>
      </div>
    </div>
  )
}
