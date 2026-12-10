import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { brand } from '../brand'
import { useLang } from '../i18n'

export default function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth()
  const { lang, setLang, t } = useLang()
  const { count } = useCart()
  const [name, setName] = useState('')

  useEffect(() => {
    supabase.from('store_settings').select('shop_name').eq('id', 1).maybeSingle()
      .then(({ data }) => data && setName(data.shop_name))
  }, [])

  const link = 'rounded px-2 py-1 hover:bg-pine-soft'
  return (
    <header className="sticky top-0 z-20 bg-pine text-oat">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
        <Link to="/" className="flex items-center gap-2 font-display text-xl">
          {brand.logo && <img src={brand.logo} alt="" className="h-8" />}
          {name || 'Coffee shop'}
        </Link>
        <div className="flex flex-wrap items-center gap-1 text-sm">
          <Link to="/#menu" className={link}>Menu</Link>
          <Link to="/#boxes" className={link}>Boxes</Link>
          <Link to="/build" className={link}>Build a box</Link>
          <Link to="/#visit" className={link}>Visit us</Link>
          {isAdmin && <Link to="/admin" className="rounded bg-crema px-2 py-1 font-medium text-pine">{t('admin')}</Link>}
          {user && <Link to="/orders" className={link}>My orders</Link>}
          <Link to="/checkout" className={link}>Cart ({count})</Link>
          <button onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} className="ml-1 rounded border border-oat/40 px-2 py-1" aria-label="Language">
            {lang === 'fr' ? 'EN' : 'FR'}
          </button>
          {user ? (
            <>
              <span className="ml-2 hidden text-oat/70 md:inline">{profile?.full_name || user.email}</span>
              <button onClick={signOut} className="ml-2 rounded bg-oat px-3 py-1.5 font-medium text-pine">Sign out</button>
            </>
          ) : (
            <Link to="/auth" className="ml-2 rounded bg-crema px-3 py-1.5 font-medium text-pine">Sign in</Link>
          )}
        </div>
      </nav>
    </header>
  )
}
