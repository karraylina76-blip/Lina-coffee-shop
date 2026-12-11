import { NavLink, Outlet } from 'react-router-dom'
import { useLang } from '../../i18n'

export default function AdminLayout() {
  const { t } = useLang()
  const tab = ({ isActive }) => `border-b-2 px-4 py-2 font-medium ${isActive ? 'border-pine' : 'border-transparent text-pine/60'}`
  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <h1 className="font-display text-4xl">{t('admin')}</h1>
      <nav className="mt-6 flex flex-wrap border-b border-pine/20">
        <NavLink to="/admin" end className={tab}>Commandes</NavLink>
        <NavLink to="/admin/analytics" className={tab}>Statistiques</NavLink>
        <NavLink to="/admin/catalogue" className={tab}>Catalogue</NavLink>
        <NavLink to="/admin/coffrets" className={tab}>Coffrets</NavLink>
        <NavLink to="/admin/boutique" className={tab}>Boutique</NavLink>
        <NavLink to="/admin/apparence" className={tab}>Apparence</NavLink>
      </nav>
      <div className="mt-8"><Outlet /></div>
    </main>
  )
}
