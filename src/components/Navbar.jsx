import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { brand } from '../brand'
import { CartIcon, CloseIcon, MenuIcon } from './Icons'

const LINKS = [
  { key: 'menu', label: 'Menu', to: '/#menu', section: 'menu' },
  { key: 'boxes', label: 'Coffrets', to: '/#boxes', section: 'boxes' },
  { key: 'build', label: 'Composer mon coffret', to: '/build', route: '/build' },
  { key: 'visit', label: 'Nous rendre visite', to: '/#visit', section: 'visit' },
]

export default function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth()
  const { count } = useCart()
  const { pathname } = useLocation()
  const [name, setName] = useState('')
  const [logo, setLogo] = useState(null)
  const [labels, setLabels] = useState({})
  const [section, setSection] = useState('')
  const [drawer, setDrawer] = useState(false)
  const [menu, setMenu] = useState(false)
  const drawerRef = useRef(null)
  const closeRef = useRef(null)
  const menuRef = useRef(null)

  const links = user ? [...LINKS, { label: 'Mes commandes', to: '/orders', route: '/orders' }] : LINKS
  const isActive = (l) => (l.section ? pathname === '/' && section === l.section : pathname.startsWith(l.route))
  const who = profile?.full_name || user?.email || ''
  const text = (l) => labels[l.key] || l.label

  useEffect(() => {
    supabase.from('store_settings').select('shop_name, logo_url').eq('id', 1).maybeSingle()
      .then(({ data }) => { if (data) { setName(data.shop_name); setLogo(data.logo_url) } })
  }, [])

  // Names of the menu items, editable in the dashboard (tab "Contenu du site")
  useEffect(() => {
    supabase.from('page_sections').select('key, nav_label').then(({ data }) =>
      setLabels(Object.fromEntries((data ?? []).filter((r) => r.nav_label).map((r) => [r.key, r.nav_label]))))
  }, [])

  // Highlights the section you are reading on the home page (scroll spy)
  useEffect(() => {
    if (pathname !== '/') { setSection(''); return }
    let io, tries = 0
    const live = new Set()
    const timer = setInterval(() => {
      const els = ['menu', 'boxes', 'visit'].map((id) => document.getElementById(id)).filter(Boolean)
      if (els.length < 3 && ++tries < 25) return
      clearInterval(timer)
      io = new IntersectionObserver((entries) => {
        entries.forEach((e) => (e.isIntersecting ? live.add(e.target.id) : live.delete(e.target.id)))
        setSection([...live].pop() ?? '')
      }, { rootMargin: '-45% 0px -50% 0px' })
      els.forEach((el) => io.observe(el))
    }, 200)
    return () => { clearInterval(timer); io?.disconnect() }
  }, [pathname])

  useEffect(() => { setDrawer(false); setMenu(false) }, [pathname])

  // Mobile drawer: lock page scroll, block tabbing while closed, close with Escape
  useEffect(() => {
    drawerRef.current?.toggleAttribute('inert', !drawer)
    document.body.style.overflow = drawer ? 'hidden' : ''
    if (drawer) closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && (setDrawer(false), setMenu(false))
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [drawer])

  useEffect(() => {
    if (!menu) return
    const off = (e) => !menuRef.current?.contains(e.target) && setMenu(false)
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [menu])

  const Brand = () => (
    <Link to="/" className="flex items-center gap-2 font-display text-xl">
      {(logo || brand.logo) && <img src={logo || brand.logo} alt="" className="h-8" />}
      {name || 'LINA Coffee Shop'}
    </Link>
  )

  return (
    <>
      <header className="site-header sticky top-0 z-30 bg-pine text-oat">
        <nav className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3" aria-label="Navigation principale">
          <button className="icon-btn md:hidden" onClick={() => setDrawer(true)} aria-label="Ouvrir le menu" aria-expanded={drawer} aria-controls="mobile-drawer"><MenuIcon /></button>
          <Brand />
          <ul className="hidden items-center gap-1 text-sm md:flex">
            {links.map((l) => (
              <li key={l.label}><Link to={l.to} className="nav-link" data-active={isActive(l)} aria-current={isActive(l) ? 'page' : undefined}>{text(l)}</Link></li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <Link to="/checkout" className="cart-link" data-active={pathname === '/checkout'} aria-label={`Panier, ${count} article${count > 1 ? 's' : ''}`}>
              <CartIcon />
              {count > 0 && <span className="cart-badge">{count}</span>}
            </Link>
            <div className="hidden md:block">
              {user ? (
                <div className="account" ref={menuRef}>
                  <button className="account-btn" onClick={() => setMenu(!menu)} aria-haspopup="menu" aria-expanded={menu} aria-label="Mon compte">{who.trim()[0]?.toUpperCase() ?? '?'}</button>
                  {menu && (
                    <div className="account-menu" role="menu">
                      <p className="account-menu-name">{who}</p>
                      <p className="account-menu-mail">{user.email}</p>
                      <Link role="menuitem" to="/orders" className="account-item">Mes commandes</Link>
                      {isAdmin && <Link role="menuitem" to="/admin" className="account-item">Tableau de bord</Link>}
                      <button role="menuitem" className="account-item" onClick={signOut}>Se déconnecter</button>
                    </div>
                  )}
                </div>
              ) : (
                <Link to="/auth" className="btn btn-accent">Connexion</Link>
              )}
            </div>
          </div>
        </nav>
      </header>

      <div className="drawer-backdrop" data-open={drawer} onClick={() => setDrawer(false)} aria-hidden="true" />
      <aside id="mobile-drawer" ref={drawerRef} className="drawer" data-open={drawer} aria-label="Menu de navigation">
        <div className="mb-6 flex items-center justify-between">
          <Brand />
          <button ref={closeRef} className="icon-btn" onClick={() => setDrawer(false)} aria-label="Fermer le menu"><CloseIcon /></button>
        </div>
        <ul className="flex flex-col gap-1">
          {links.map((l) => (
            <li key={l.label}><Link to={l.to} onClick={() => setDrawer(false)} className="drawer-link" data-active={isActive(l)} aria-current={isActive(l) ? 'page' : undefined}>{text(l)}</Link></li>
          ))}
          <li><Link to="/checkout" onClick={() => setDrawer(false)} className="drawer-link" data-active={pathname === '/checkout'}><CartIcon /> Panier{count > 0 && ` (${count})`}</Link></li>
          {isAdmin && <li><Link to="/admin" onClick={() => setDrawer(false)} className="drawer-link" data-active={pathname.startsWith('/admin')}>Tableau de bord</Link></li>}
        </ul>
        <div className="mt-auto border-t border-oat/20 pt-4">
          {user ? (
            <>
              <p className="account-menu-name !text-oat">{who}</p>
              <p className="mb-3 text-sm text-oat/70">{user.email}</p>
              <button className="btn btn-outline w-full" onClick={signOut}>Se déconnecter</button>
            </>
          ) : (
            <Link to="/auth" onClick={() => setDrawer(false)} className="btn btn-accent block text-center">Connexion</Link>
          )}
        </div>
      </aside>
    </>
  )
}
