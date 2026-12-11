import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useMoney } from '../useMoney'
import { friendly } from '../errors'
import { useToast } from '../context/ToastContext'
import { STATUS_LABEL, STATUS_STEPS } from '../orderStatus'

function Details({ d }) {
  const list = Array.isArray(d) ? d : d?.items
  if (!list) return null
  return <ul className="ml-4 text-sm text-pine/70">{list.map((x, k) => <li key={k}>{x.quantity} × {x.name}</li>)}</ul>
}

// Edit an order that is still "Reçue" (pending): change quantities, remove or add items.
function Editor({ order, onDone, onCancel }) {
  const money = useMoney()
  const toast = useToast()
  const [lines, setLines] = useState(() => order.order_items.map((i) => ({
    type: i.item_type, name: i.item_name, price: Number(i.unit_price), quantity: i.quantity,
    id: i.item_type === 'article' ? i.article_id : i.item_type === 'box' ? i.box_id : i.custom_box_id,
  })).filter((l) => l.id))
  const [cat, setCat] = useState({ articles: [], boxes: [] })
  const [pick, setPick] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('articles').select('id, name, price').eq('is_available', true).order('name'),
      supabase.from('boxes').select('id, name, price').eq('is_available', true).order('name'),
    ]).then(([a, b]) => setCat({ articles: a.data ?? [], boxes: b.data ?? [] }))
  }, [])

  const setQty = (l, q) => setLines((ls) => (q < 1 ? ls.filter((x) => x !== l) : ls.map((x) => (x === l ? { ...x, quantity: Math.min(q, 50) } : x))))
  const add = () => {
    if (!pick) return
    const [type, id] = pick.split(':')
    const src = (type === 'article' ? cat.articles : cat.boxes).find((x) => x.id === id)
    setLines((ls) => {
      const f = ls.find((x) => x.type === type && x.id === id)
      return f ? ls.map((x) => (x === f ? { ...x, quantity: Math.min(x.quantity + 1, 50) } : x)) : [...ls, { type, id, name: src.name, price: Number(src.price), quantity: 1 }]
    })
    setPick('')
  }
  const save = async () => {
    if (!lines.length) return setErr('La commande doit contenir au moins un article. Pour tout supprimer, utilisez « Annuler la commande ».')
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('edit_pending_order', {
      p_order_id: order.id, p_items: lines.map(({ type, id, quantity }) => ({ type, id, quantity })),
    })
    setBusy(false)
    if (error) return setErr(friendly(error))
    toast(`Commande n° ${order.order_number} modifiée.`, 'success'); onDone()
  }

  return (
    <div className="mt-4 border-t border-pine/20 pt-4">
      <p className="text-sm text-pine/70">Vous pouvez modifier votre commande tant qu’elle n’est pas en préparation. Les prix sont mis à jour avec ceux de la boutique.</p>
      <ul className="mt-3 space-y-2">
        {lines.map((l) => (
          <li key={`${l.type}-${l.id}`} className="flex items-center justify-between gap-2">
            <span>{l.name}</span>
            {l.type === 'custom_box'
              ? <button className="text-sm underline" onClick={() => setQty(l, 0)}>Retirer</button>
              : (
                <span className="flex items-center gap-2 text-sm">
                  <button className="h-7 w-7 rounded-full border border-pine/40" onClick={() => setQty(l, l.quantity - 1)} aria-label={`Retirer un ${l.name}`}>-</button>
                  <span className="tabular-nums">{l.quantity}</span>
                  <button className="h-7 w-7 rounded-full border border-pine/40" onClick={() => setQty(l, l.quantity + 1)} aria-label={`Ajouter un ${l.name}`}>+</button>
                </span>
              )}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <select value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-0 flex-1 rounded border border-pine/30 bg-white px-2 py-2 text-sm">
          <option value="">Ajouter un article ou un coffret…</option>
          <optgroup label="Articles">{cat.articles.map((a) => <option key={a.id} value={`article:${a.id}`}>{a.name} — {money(a.price)}</option>)}</optgroup>
          <optgroup label="Coffrets">{cat.boxes.map((b) => <option key={b.id} value={`box:${b.id}`}>{b.name} — {money(b.price)}</option>)}</optgroup>
        </select>
        <button className="btn btn-outline" onClick={add}>Ajouter</button>
      </div>
      <p className="mt-3 text-sm">Sous-total estimé : <strong className="tabular-nums">{money(lines.reduce((n, l) => n + l.price * l.quantity, 0))}</strong></p>
      {err && <p role="alert" className="mt-2 text-berry">{err}</p>}
      <div className="mt-3 flex gap-3">
        <button className="btn btn-primary disabled:opacity-50" disabled={busy} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
        <button className="btn btn-outline" onClick={onCancel}>Fermer</button>
      </div>
    </div>
  )
}

export default function MyOrders() {
  const money = useMoney()
  const toast = useToast()
  const placedId = useLocation().state?.placedId
  const [orders, setOrders] = useState(null)
  const [editId, setEditId] = useState(null)

  const load = () => supabase.from('orders').select('*, order_items(*)')
    .order('created_at', { ascending: false }).then(({ data }) => setOrders(data ?? []))

  useEffect(() => {
    load()
    const ch = supabase.channel('my-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  const cancel = async (o) => {
    if (!window.confirm('Annuler cette commande ?')) return
    const { error } = await supabase.rpc('cancel_my_order', { p_order_id: o.id })
    if (error) toast(friendly(error), 'info'); else toast(`Commande n° ${o.order_number} annulée.`, 'success')
    load()
  }

  if (!orders) return <p className="p-16 text-center text-pine/70">Chargement de vos commandes…</p>
  const placed = orders.find((o) => o.id === placedId)
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-display text-4xl">Mes commandes</h1>
      {placed && (
        <div className="order-banner" role="status">
          <strong>Merci ! Votre commande n° {placed.order_number} a bien été reçue.</strong>
          <span>Total : {money(placed.total_amount)}, paiement à la livraison. Vous serez prévenu dès qu’elle passe en préparation.</span>
        </div>
      )}
      {!orders.length && <p className="mt-6">Vous n’avez pas encore de commande. <Link to="/#menu" className="underline">Voir le menu</Link></p>}
      <div className="mt-8 space-y-6">
        {orders.map((o) => {
          const at = STATUS_STEPS.indexOf(o.status)
          return (
            <article key={o.id} className="border-2 border-pine bg-cup p-5">
              <header className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl">Commande n° {o.order_number}</h2>
                <span className="text-sm text-pine/70">{new Date(o.created_at).toLocaleString('fr-FR')}</span>
              </header>
              <p className={`mt-2 font-medium ${o.status === 'cancelled' ? 'text-berry' : ''}`}>{STATUS_LABEL[o.status]}</p>
              {o.status !== 'cancelled' && (
                <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden>
                  {STATUS_STEPS.map((s, k) => <span key={s} className={`h-1.5 ${k <= at ? 'bg-crema' : 'bg-pine/15'}`} />)}
                </div>
              )}
              <ul className="mt-4 space-y-1">
                {o.order_items.map((i) => (
                  <li key={i.id}>
                    <div className="flex justify-between"><span>{i.quantity} × {i.item_name}</span><span className="tabular-nums">{money(i.line_total)}</span></div>
                    <Details d={i.details} />
                  </li>
                ))}
              </ul>
              <dl className="mt-4 border-t border-pine/20 pt-3 text-sm">
                <div className="flex justify-between"><dt>Livraison</dt><dd className="tabular-nums">{money(o.delivery_fee)}</dd></div>
                <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(o.total_amount)}</dd></div>
              </dl>
              <p className="mt-3 text-sm text-pine/70">Livraison à : {o.delivery_address}</p>
              {o.status === 'pending' && editId !== o.id && (
                <div className="mt-3 flex gap-4 text-sm">
                  <button className="underline" onClick={() => setEditId(o.id)}>Modifier la commande</button>
                  <button className="underline" onClick={() => cancel(o)}>Annuler la commande</button>
                </div>
              )}
              {o.status === 'pending' && editId === o.id && <Editor order={o} onCancel={() => setEditId(null)} onDone={() => { setEditId(null); load() }} />}
            </article>
          )
        })}
      </div>
    </main>
  )
}
