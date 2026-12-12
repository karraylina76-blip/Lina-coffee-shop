import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../supabaseClient'
import { useAuth } from '../../context/AuthContext'
import { useMoney } from '../../useMoney'

export default function Dashboard() {
  const { profile } = useAuth()
  const money = useMoney()
  const [d, setD] = useState(null)

  useEffect(() => {
    const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local date
    const count = (q) => q.then(({ count: n }) => n ?? 0)
    Promise.all([
      count(supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
      supabase.rpc('admin_sales_report', { p_granularity: 'day', p_from: today, p_to: today }),
      count(supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer')),
      count(supabase.from('articles').select('id', { count: 'exact', head: true }).eq('is_available', true)),
      supabase.from('orders').select('id, order_number, customer_name, total_amount, created_at').eq('status', 'pending').order('created_at').limit(5),
    ]).then(([pending, sales, customers, articles, list]) => {
      const t = sales.data?.[0]
      setD({ pending, orders: t?.orders_count ?? 0, revenue: t?.revenue ?? 0, customers, articles, list: list.data ?? [] })
    })
  }, [])

  if (!d) return <p>Chargement…</p>
  const cards = [['Commandes en attente', d.pending], ['Commandes aujourd’hui', d.orders], ['Revenus aujourd’hui', money(d.revenue)], ['Clients inscrits', d.customers], ['Articles disponibles', d.articles]]
  return (
    <div>
      <h2 className="font-display text-3xl">Bonjour{profile?.full_name ? `, ${profile.full_name}` : ''}</h2>
      <p className="mt-1 text-pine/70">Voici ce qui demande votre attention aujourd’hui.</p>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([k, v]) => (
          <div key={k} className="border-2 border-pine bg-cup p-4"><dt className="text-sm text-pine/70">{k}</dt><dd className="font-display text-3xl tabular-nums">{v}</dd></div>
        ))}
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/admin/catalogue" className="btn btn-primary">Nouvel article</Link>
        <Link to="/admin/coffrets" className="btn btn-outline">Nouveau coffret</Link>
        <Link to="/admin/boutique" className="btn btn-outline">Horaires et livraison</Link>
      </div>
      <section className="mt-10">
        <div className="flex items-baseline justify-between"><h3 className="font-display text-2xl">Commandes à traiter</h3><Link to="/admin/commandes" className="underline">Tout voir</Link></div>
        {!d.list.length ? <p className="mt-4 text-pine/70">Aucune commande en attente.</p> : (
          <ul className="mt-4 divide-y divide-pine/15 border-2 border-pine bg-cup">
            {d.list.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <span><strong>n° {o.order_number}</strong> · {o.customer_name}</span>
                <span className="tabular-nums">{money(o.total_amount)} · {new Date(o.created_at).toLocaleString('fr-FR')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
