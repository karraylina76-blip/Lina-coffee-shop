import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { friendly } from '../../errors'
import { useMoney } from '../../useMoney'
import { useLang } from '../../i18n'

const STATUSES = ['pending', 'preparing', 'out_for_delivery', 'delivered', 'cancelled']
const FILTERS = {
  fOpen: ['pending', 'preparing', 'out_for_delivery'],
  fDone: ['delivered'],
  fCancelled: ['cancelled'],
  fAll: STATUSES,
}

function Details({ d }) {
  const list = Array.isArray(d) ? d : d?.items
  if (!list) return null
  return <ul className="ml-4 text-sm text-pine/70">{list.map((x, k) => <li key={k}>{x.quantity} x {x.name}</li>)}</ul>
}

export default function Orders() {
  const { t, locale } = useLang()
  const money = useMoney()
  const [orders, setOrders] = useState(null)
  const [filter, setFilter] = useState('fOpen')
  const [err, setErr] = useState(null)

  const load = () => supabase.from('orders').select('*, order_items(*)')
    .order('created_at', { ascending: false }).limit(200).then(({ data }) => setOrders(data ?? []))

  useEffect(() => {
    load()
    const ch = supabase.channel('admin-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'order_items' }, load)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  const setStatus = async (id, status) => {
    setErr(null)
    const { error } = await supabase.from('orders').update({ status }).eq('id', id)
    if (error) setErr(friendly(error))
    load()
  }

  if (!orders) return <p className="text-pine/70">{t('loading')}</p>
  const shown = orders.filter((o) => FILTERS[filter].includes(o.status))
  const pending = orders.filter((o) => o.status === 'pending').length

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {Object.keys(FILTERS).map((k) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
            className={`rounded-full border px-4 py-1.5 text-sm ${filter === k ? 'border-pine bg-pine text-oat' : 'border-pine/30'}`}>
            {t(k)}
          </button>
        ))}
        {pending > 0 && <span className="ml-2 rounded-full bg-crema px-3 py-1 text-sm font-medium">{pending} {t('newOrder')}</span>}
      </div>
      {err && <p role="alert" className="mt-4 text-berry">{err}</p>}
      {!shown.length && <p className="mt-8 text-pine/70">{t('noOrders')}</p>}

      <div className="mt-6 space-y-6">
        {shown.map((o) => {
          const final = o.status === 'delivered' || o.status === 'cancelled'
          return (
            <article key={o.id} className={`border-2 bg-cup p-5 ${o.status === 'pending' ? 'border-crema' : 'border-pine'}`}>
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl">#{o.order_number}</h2>
                  <p className="text-sm text-pine/70">{new Date(o.created_at).toLocaleString(locale)}</p>
                </div>
                <select value={o.status} disabled={final} onChange={(e) => setStatus(o.id, e.target.value)}
                  aria-label="Statut" className="rounded border border-pine/40 bg-white px-3 py-2 font-medium disabled:opacity-60">
                  {STATUSES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
                </select>
              </header>

              <div className="mt-4 grid gap-6 md:grid-cols-2">
                <section>
                  <h3 className="font-medium">{t('customer')}</h3>
                  <p>{o.customer_name}</p>
                  <p>{t('phone')}: <a className="underline" href={`tel:${o.customer_phone}`}>{o.customer_phone}</a></p>
                  {o.customer_email && <p>{t('email')}: {o.customer_email}</p>}
                  <h3 className="mt-3 font-medium">{t('address')}</h3>
                  <p>{o.delivery_address}</p>
                  <p>{[o.delivery_postal_code, o.delivery_city].filter(Boolean).join(' ')}</p>
                  {o.delivery_notes && <p className="mt-2"><span className="font-medium">{t('notes')}:</span> {o.delivery_notes}</p>}
                </section>
                <section>
                  <h3 className="font-medium">{t('items')}</h3>
                  <ul className="space-y-1">
                    {o.order_items.map((i) => (
                      <li key={i.id}>
                        <div className="flex justify-between gap-2"><span>{i.quantity} x {i.item_name}</span><span className="tabular-nums">{money(i.line_total)}</span></div>
                        <Details d={i.details} />
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-3 space-y-1 border-t border-pine/20 pt-2 text-sm">
                    <div className="flex justify-between"><dt>{t('subtotal')}</dt><dd className="tabular-nums">{money(o.subtotal)}</dd></div>
                    <div className="flex justify-between"><dt>{t('delivery')}</dt><dd className="tabular-nums">{money(o.delivery_fee)}</dd></div>
                    <div className="flex justify-between text-base font-semibold"><dt>{t('total')}</dt><dd className="tabular-nums">{money(o.total_amount)}</dd></div>
                    <div className="flex justify-between"><dt>{t('payment')}</dt><dd>{o.payment_method === 'cash_on_delivery' ? t('cash') : t('online')}</dd></div>
                  </dl>
                </section>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
