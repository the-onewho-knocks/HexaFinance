import { Link, NavLink } from 'react-router-dom'
import { Activity, Bell, ChartNoAxesCombined, CircleHelp, FlaskConical, History, LayoutDashboard, LayoutGrid, Newspaper, Receipt, User, Wallet, X } from 'lucide-react'
import { BrandLogo } from './BrandLogo'

const groups = [
  { label: 'Markets', items: [
    { to: '/', icon: LayoutGrid, label: 'Overview' },
    { to: '/market', icon: Activity, label: 'Heatmap' },
    { to: '/history', icon: History, label: 'Price history' },
    { to: '/news', icon: Newspaper, label: 'Market news' },
    { to: '/research', icon: FlaskConical, label: 'Research' },
  ] },
  { label: 'Account', items: [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/alerts', icon: Bell, label: 'Price alerts' },
    { to: '/portfolio', icon: Wallet, label: 'Portfolio' },
    { to: '/trade', icon: ChartNoAxesCombined, label: 'Paper trading' },
  ] },
  { label: 'Personal finance', items: [
    { to: '/expenses', icon: Receipt, label: 'Expenses' },
    { to: '/profile', icon: User, label: 'Profile' },
  ] },
]

export default function Sidebar({ open, onNavigate, onClose }: { open: boolean; onNavigate: () => void; onClose: () => void }) {
  return (
    <aside className={`workspace-sidebar ${open ? 'is-open' : ''}`} id="workspace-sidebar">
      <div className="workspace-brand-row">
        <Link to="/" className="workspace-brand" onClick={onNavigate}>
          <BrandLogo />
        </Link>
        <button type="button" className="workspace-sidebar-close" id="workspace-sidebar-close" aria-label="Close navigation" onClick={onClose}><X size={19} /></button>
      </div>
      <nav aria-label="Main navigation">
        {groups.map((group) => <div className="workspace-nav-group" key={group.label}>
          <p>{group.label}</p>
          {group.items.map((item) => <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={onNavigate}>
            <item.icon size={16} strokeWidth={1.8} />{item.label}
          </NavLink>)}
        </div>)}
      </nav>
      <Link to="/about" className="workspace-about" onClick={onNavigate}><CircleHelp size={16} /> About</Link>
    </aside>
  )
}
