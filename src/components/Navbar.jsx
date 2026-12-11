import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { brand } from '../brand'
import { useLang } from '../i18n'

export default function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth()
  const { t } = useLang()
  const { count } = useCart()
  const [name, setName] = useState('')
  const [logo, setLogo] = useState(null)

  useEffect(() => {
    supabase.from('store_settings').select('shop_name, logo_url').eq('id', 1).maybeSingle()
      .then(({ data }) => { if (data) { setName(data.shop_name); setLogo(data.logo_url) } })
  }, [])

  const link = 'rounded px-2 py-1 hover:bg-pine-soft'
  return (
    <header className="sticky top-0 z-20 bg-pine text-oat">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
        <Link to="/" className="flex items-center gap-2 font-display text-xl">
          {(logo || brand.logo) && <img src={logo || brand.logo} alt="" className="h-8" />}
          {name || 'LYNA Coffee Shop'}
        </Link>
        <div className="flex flex-wrap items-center gap-1 text-sm">
          <Link to="/#menu" className={link}>Menu</Link>
          <Link to="/#boxes" className={link}>Coffrets</Link>
          <Link to="/build" className={link}>Composer mon coffret</Link>
          <Link to="/#visit" className={link}>Nous rendre visite</Link>
          {isAdmin && <Link to="/admin" className="rounded bg-crema px-2 py-1 font-medium text-pine">{t('admin')}</Link>}
          {user && <Link to="/orders" className={link}>Mes commandes</Link>}
          <Link to="/checkout" className={link}>Panier ({count})</Link>
                    {user ? (
            <>
              <span className="ml-2 hidden text-oat/70 md:inline">{profile?.full_name || user.email}</span>
              <button onClick={signOut} className="ml-2 rounded bg-oat px-3 py-1.5 font-medium text-pine">Déconnexion</button>
            </>
          ) : (
            <Link to="/auth" className="ml-2 rounded bg-crema px-3 py-1.5 font-medium text-pine">Connexion</Link>
          )}
        </div>
      </nav>
    </header>
  )
}
