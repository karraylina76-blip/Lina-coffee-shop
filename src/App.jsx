import { useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar'
import Storefront from './pages/Storefront'
import Auth from './pages/Auth'
import BoxBuilder from './pages/BoxBuilder'
import Checkout from './pages/Checkout'
import MyOrders from './pages/MyOrders'
import AdminLayout from './pages/admin/AdminLayout'
import AdminOrders from './pages/admin/Orders'
import AdminAnalytics from './pages/admin/Analytics'
import { useAuth } from './context/AuthContext'

function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <p className="p-16 text-center text-pine/70">Chargement…</p>
  return user ? children : <Navigate to="/auth" replace state={{ from: loc.pathname }} />
}

function RequireAdmin({ children }) {
  const { user, isAdmin, loading } = useAuth()
  if (loading) return <p className="p-16 text-center text-pine/70">Chargement…</p>
  if (!user) return <Navigate to="/auth" replace state={{ from: '/admin' }} />
  return isAdmin ? children : <Navigate to="/" replace />
}

function ScrollToHash() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return }
    let tries = 0
    const timer = setInterval(() => {
      const el = document.getElementById(hash.slice(1))
      if (el || ++tries > 20) { clearInterval(timer); el?.scrollIntoView() }
    }, 100)
    return () => clearInterval(timer)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
      <ScrollToHash />
      <Navbar />
      <Routes>
        <Route path="/" element={<Storefront />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/build" element={<BoxBuilder />} />
        <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
        <Route path="/orders" element={<RequireAuth><MyOrders /></RequireAuth>} />
        <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
          <Route index element={<AdminOrders />} />
          <Route path="analytics" element={<AdminAnalytics />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
