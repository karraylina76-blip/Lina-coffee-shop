import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { CloseIcon, MenuIcon } from '../../components/Icons'

const GROUPS = [
  ['Aperçu', [['/admin', 'Tableau de bord']]],
  ['Opérations', [['/admin/commandes', 'Commandes'], ['/admin/analytics', 'Statistiques']]],
  ['Contenu', [['/admin/catalogue', 'Catalogue'], ['/admin/coffrets', 'Coffrets'], ['/admin/contenu', 'Contenu du site']]],
  ['Système', [['/admin/boutique', 'Boutique'], ['/admin/apparence', 'Apparence'], ['/admin/maintenance', 'Maintenance']]],
]
const TITLES = Object.fromEntries(GROUPS.flatMap(([, l]) => l))

export default function AdminLayout() {
  const { user, profile, signOut } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])
  const who = profile?.full_name || user?.email || ''

  return (
    <div className="admin-shell">
      <div className="drawer-backdrop" data-open={open} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className="admin-sidebar" data-open={open} aria-label="Navigation du tableau de bord">
        <div className="flex items-center justify-between">
          <p className="font-display text-xl">Gestion</p>
          <button className="icon-btn md:hidden" onClick={() => setOpen(false)} aria-label="Fermer le menu"><CloseIcon /></button>
        </div>
        <nav className="mt-2 flex-1">
          {GROUPS.map(([group, links]) => (
            <div key={group}>
              <p className="admin-group-title">{group}</p>
              {links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/admin'} className="admin-link">{label}</NavLink>)}
            </div>
          ))}
        </nav>
        <div className="border-t border-oat/20 pt-4">
          <div className="mb-3 flex items-center gap-3">
            <span className="account-btn shrink-0">{who.trim()[0]?.toUpperCase() ?? '?'}</span>
            <span className="min-w-0 text-sm"><span className="block truncate font-medium">{who}</span><span className="opacity-70">Administrateur</span></span>
          </div>
          <button className="btn btn-outline w-full" onClick={signOut}>Se déconnecter</button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="flex items-center gap-2">
            <button className="icon-btn md:hidden" onClick={() => setOpen(true)} aria-label="Ouvrir le menu"><MenuIcon /></button>
            <h1 className="font-medium">{TITLES[pathname.replace(/\/$/, '')] ?? 'Gestion'}</h1>
          </div>
          <Link to="/" className="btn btn-outline">Voir le site</Link>
        </header>
        <main className="admin-content"><Outlet /></main>
      </div>
    </div>
  )
}
