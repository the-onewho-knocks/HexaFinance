import { NavLink, Outlet } from 'react-router-dom'
import { CalendarDays, History, Layers, Receipt } from 'lucide-react'

const sections = {
  expenses: {
    title: 'Expenses',
    links: [
      { path: '/expenses', label: 'Recorded', icon: Receipt },
      { path: '/expenses/planned', label: 'Planned', icon: CalendarDays },
    ],
  },
  portfolio: {
    title: 'Portfolio',
    links: [
      { path: '/portfolio', label: 'Holdings', icon: Layers },
      { path: '/portfolio/activity', label: 'Activity', icon: History },
    ],
  },
}

export default function AccountSection({ section }: { section: keyof typeof sections }) {
  const { title, links } = sections[section]
  return <div className="mx-auto max-w-6xl space-y-5">
    <header className="account-section-heading">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <nav className="account-section-links" aria-label={title + ' views'}>
        {links.map(({ path, label, icon: Icon }) => <NavLink key={path} to={path} end>
          <Icon size={16} aria-hidden="true" />{label}
        </NavLink>)}
      </nav>
    </header>
    <Outlet />
  </div>
}
