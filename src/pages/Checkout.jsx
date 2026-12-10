import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { friendly } from '../errors'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useMoney } from '../useMoney'

const empty = { name: '', phone: '', address: '', city: '', postal: '', notes: '' }

export default function Checkout() {
  const { user, profile, isSuspended } = useAuth()
  const { items, setQty, clear, subtotal } = useCart()
  const money = useMoney()
  const nav = useNavigate()
  const [s, setS] = useState(null)
  const [addrs, setAddrs] = useState([])
  const [f, setF] = useState(empty)
  const [save, setSave] = useState(true)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const fill = (a) => setF({ name: a.recipient_name, phone: a.phone, address: a.address_line,
    city: a.city ?? '', postal: a.postal_code ?? '', notes: a.delivery_notes ?? '' })

  useEffect(() => {
    supabase.from('store_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setS(data))
    supabase.from('customer_addresses').select('*').order('is_default', { ascending: false })
      .then(({ data }) => { setAddrs(data ?? []); if (data?.[0]) fill(data[0]) })
  }, [])
  useEffect(() => {
    if (profile) setF((p) => ({ ...p, name: p.name || profile.full_name || '', phone: p.phone || profile.phone || '' }))
  }, [profile])

  const fee = s && s.free_delivery_threshold && subtotal >= s.free_delivery_threshold ? 0 : Number(s?.delivery_fee ?? 0)

  const place = async (e) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('create_order', {
      p_items: items.map(({ type, id, quantity }) => ({ type, id, quantity })),
      p_customer_name: f.name, p_customer_phone: f.phone, p_delivery_address: f.address,
      p_delivery_city: f.city || null, p_delivery_postal_code: f.postal || null,
      p_delivery_notes: f.notes || null, p_payment_method: 'cash_on_delivery',
    })
    if (error) { setErr(friendly(error)); setBusy(false); return }
    const known = addrs.some((a) => a.address_line === f.address && a.phone === f.phone)
    if (save && !known) {
      await supabase.from('customer_addresses').insert({
        user_id: user.id, label: addrs.length ? 'Other' : 'Home', recipient_name: f.name, phone: f.phone,
        address_line: f.address, city: f.city || null, postal_code: f.postal || null,
        delivery_notes: f.notes || null, is_default: addrs.length === 0,
      })
    }
    clear(); nav('/orders')
  }

  if (!items.length) return (
    <main className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="font-display text-3xl">Your cart is empty</h1>
      <Link to="/#menu" className="mt-6 inline-block rounded bg-pine px-5 py-3 font-medium text-oat">Browse the menu</Link>
    </main>
  )

  const input = 'w-full rounded border border-pine/30 bg-cup px-3 py-2.5'
  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-5 py-12 md:grid-cols-[1fr_340px]">
      <form onSubmit={place} className="space-y-4">
        <h1 className="font-display text-4xl">Delivery details</h1>
        {isSuspended && <p role="alert" className="text-berry">Your account is suspended. Please contact the shop to order.</p>}
        {addrs.length > 1 && (
          <label className="block text-sm font-medium">Saved addresses
            <select className={input} onChange={(e) => fill(addrs.find((a) => a.id === e.target.value))}>
              {addrs.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.address_line}</option>)}
            </select>
          </label>
        )}
        <label className="block text-sm font-medium">Full name<input required className={input} value={f.name} onChange={set('name')} /></label>
        <label className="block text-sm font-medium">Phone number<input required type="tel" className={input} value={f.phone} onChange={set('phone')} /></label>
        <label className="block text-sm font-medium">Delivery address<input required className={input} value={f.address} onChange={set('address')} /></label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block text-sm font-medium">City<input className={input} value={f.city} onChange={set('city')} /></label>
          <label className="block text-sm font-medium">Postal code<input className={input} value={f.postal} onChange={set('postal')} /></label>
        </div>
        <label className="block text-sm font-medium">Notes for the delivery
          <textarea rows={3} className={input} value={f.notes} onChange={set('notes')} placeholder="Floor, door code, best time to call" />
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />Save these details for next time</label>
        <p className="text-sm text-pine/70">Payment: cash on delivery.</p>
        {err && <p role="alert" className="text-berry">{err}</p>}
        <button disabled={busy || isSuspended} className="w-full rounded bg-pine py-3 font-medium text-oat disabled:opacity-50">
          {busy ? 'Placing order…' : `Place order, ${money(subtotal + fee)}`}
        </button>
      </form>

      <aside className="h-fit border-2 border-pine bg-cup p-5">
        <h2 className="font-display text-2xl">Your order</h2>
        <ul className="mt-4 space-y-3">
          {items.map((i) => (
            <li key={`${i.type}-${i.id}`}>
              <div className="flex justify-between gap-2"><span>{i.name}</span><span className="tabular-nums">{money(i.price * i.quantity)}</span></div>
              {i.type !== 'custom_box' ? (
                <span className="mt-1 flex items-center gap-2 text-sm">
                  <button type="button" onClick={() => setQty(i.type, i.id, i.quantity - 1)} aria-label={`Remove one ${i.name}`} className="h-7 w-7 rounded-full border border-pine/40">-</button>
                  <span className="tabular-nums">{i.quantity}</span>
                  <button type="button" onClick={() => setQty(i.type, i.id, i.quantity + 1)} aria-label={`Add one ${i.name}`} className="h-7 w-7 rounded-full border border-pine/40">+</button>
                </span>
              ) : (
                <button type="button" onClick={() => setQty(i.type, i.id, 0)} className="mt-1 text-sm underline">Remove</button>
              )}
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-1 border-t border-pine/20 pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd className="tabular-nums">{fee ? money(fee) : 'Free'}</dd></div>
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(subtotal + fee)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-pine/60">Final prices are confirmed by the shop when you place the order.</p>
      </aside>
    </main>
  )
}
