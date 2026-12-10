import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { friendly } from '../errors'
import { useMoney } from '../useMoney'

const STEPS = ['pending', 'preparing', 'out_for_delivery', 'delivered']
const LABEL = { pending: 'Received', preparing: 'Being prepared', out_for_delivery: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled' }

function Details({ d }) {
  const list = Array.isArray(d) ? d : d?.items
  if (!list) return null
  return (
    <ul className="ml-4 text-sm text-pine/70">
      {list.map((x, k) => <li key={k}>{x.quantity} x {x.name}</li>)}
    </ul>
  )
}

export default function MyOrders() {
  const money = useMoney()
  const [orders, setOrders] = useState(null)

  const load = () => supabase.from('orders').select('*, order_items(*)')
    .order('created_at', { ascending: false }).then(({ data }) => setOrders(data ?? []))

  useEffect(() => {
    load()
    const ch = supabase.channel('my-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  const cancel = async (id) => {
    if (!window.confirm('Cancel this order?')) return
    const { error } = await supabase.rpc('cancel_my_order', { p_order_id: id })
    if (error) alert(friendly(error))
    load()
  }

  if (!orders) return <p className="p-16 text-center text-pine/70">Loading your orders…</p>
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-display text-4xl">My orders</h1>
      {!orders.length && (
        <p className="mt-6">You have no orders yet. <Link to="/#menu" className="underline">Browse the menu</Link></p>
      )}
      <div className="mt-8 space-y-6">
        {orders.map((o) => {
          const at = STEPS.indexOf(o.status)
          return (
            <article key={o.id} className="border-2 border-pine bg-cup p-5">
              <header className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl">Order #{o.order_number}</h2>
                <span className="text-sm text-pine/70">{new Date(o.created_at).toLocaleString()}</span>
              </header>
              <p className={`mt-2 font-medium ${o.status === 'cancelled' ? 'text-berry' : ''}`}>{LABEL[o.status]}</p>
              {o.status !== 'cancelled' && (
                <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden>
                  {STEPS.map((s, k) => <span key={s} className={`h-1.5 ${k <= at ? 'bg-crema' : 'bg-pine/15'}`} />)}
                </div>
              )}
              <ul className="mt-4 space-y-1">
                {o.order_items.map((i) => (
                  <li key={i.id}>
                    <div className="flex justify-between"><span>{i.quantity} x {i.item_name}</span><span className="tabular-nums">{money(i.line_total)}</span></div>
                    <Details d={i.details} />
                  </li>
                ))}
              </ul>
              <dl className="mt-4 border-t border-pine/20 pt-3 text-sm">
                <div className="flex justify-between"><dt>Delivery</dt><dd className="tabular-nums">{money(o.delivery_fee)}</dd></div>
                <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(o.total_amount)}</dd></div>
              </dl>
              <p className="mt-3 text-sm text-pine/70">Delivered to {o.delivery_address}{o.delivery_city ? `, ${o.delivery_city}` : ''}</p>
              {o.status === 'pending' && <button onClick={() => cancel(o.id)} className="mt-3 text-sm underline">Cancel this order</button>}
            </article>
          )
        })}
      </div>
    </main>
  )
}
