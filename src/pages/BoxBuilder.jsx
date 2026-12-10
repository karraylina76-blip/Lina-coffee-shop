import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { friendly } from '../errors'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useMoney } from '../useMoney'

export default function BoxBuilder() {
  const { user, isSuspended } = useAuth()
  const { add } = useCart()
  const money = useMoney()
  const [sizes, setSizes] = useState([])
  const [cats, setCats] = useState([])
  const [arts, setArts] = useState([])
  const [rules, setRules] = useState([])
  const [size, setSize] = useState(null)
  const [qty, setQty] = useState({})
  const [label, setLabel] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('box_sizes').select('*').eq('is_available', true).order('sort_order'),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('articles').select('*').eq('is_available', true).order('sort_order'),
      supabase.from('box_size_categories').select('*'),
    ]).then(([s, c, a, r]) => {
      setSizes(s.data ?? []); setCats(c.data ?? []); setArts(a.data ?? []); setRules(r.data ?? [])
      if (s.data?.length) setSize(s.data[0])
    })
  }, [])

  const allowed = useMemo(() => {
    const ids = rules.filter((r) => r.box_size_id === size?.id).map((r) => r.category_id)
    return ids.length ? cats.filter((c) => ids.includes(c.id)) : cats
  }, [rules, cats, size])

  const picked = arts.filter((a) => qty[a.id] > 0)
  const count = picked.reduce((n, a) => n + qty[a.id], 0)
  const itemsTotal = picked.reduce((n, a) => n + Number(a.price) * qty[a.id], 0)
  const total = size ? Number(size.base_price) + itemsTotal : 0
  const valid = size && count >= size.min_items && count <= size.max_items

  const chooseSize = (s) => { setSize(s); setQty({}); setMsg(null) }
  const step = (id, d) => setQty((q) => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + d) }))

  const addToCart = async () => {
    setBusy(true); setMsg(null)
    const { data: box, error } = await supabase.from('custom_boxes')
      .insert({ box_size_id: size.id, name: label || null }).select().single()
    if (error) { setMsg(friendly(error)); setBusy(false); return }
    const rows = picked.map((a) => ({ custom_box_id: box.id, article_id: a.id, quantity: qty[a.id] }))
    const { error: e2 } = await supabase.from('custom_box_items').insert(rows)
    if (e2) {
      await supabase.from('custom_boxes').delete().eq('id', box.id)
      setMsg(friendly(e2)); setBusy(false); return
    }
    const { data: saved } = await supabase.from('custom_boxes').select('total_price').eq('id', box.id).single()
    add({ type: 'custom_box', id: box.id, name: `Coffret personnalisé ${size.name}${label ? ` (${label})` : ''}`, price: saved.total_price })
    setQty({}); setLabel(''); setMsg('Coffret ajouté à votre panier.'); setBusy(false)
  }

  if (!size) return <p className="p-16 text-center text-pine/70">Chargement…</p>

  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-5 py-12 lg:grid-cols-[1fr_320px]">
      <div>
        <h1 className="font-display text-4xl">Composez votre coffret</h1>
        <h2 className="mt-8 font-medium">1. Choisissez une taille</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {sizes.map((s) => (
            <button key={s.id} onClick={() => chooseSize(s)} aria-pressed={size.id === s.id}
              className={`border-2 px-4 py-3 text-left ${size.id === s.id ? 'border-pine bg-pine text-oat' : 'border-pine/30'}`}>
              <span className="block font-display text-xl">{s.name}</span>
              <span className="text-sm opacity-80">{s.min_items} à {s.max_items} articles, coffret {money(s.base_price)}</span>
            </button>
          ))}
        </div>

        <h2 className="mt-10 font-medium">2. Remplissez-le</h2>
        {allowed.map((c) => (
          <div key={c.id} className="mt-5">
            <h3 className="font-display text-xl">{c.name}</h3>
            <ul className="mt-2 divide-y divide-pine/15">
              {arts.filter((a) => a.category_id === c.id).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{a.name} <span className="text-pine/60">{money(a.price)}</span></span>
                  <span className="flex items-center gap-2">
                    <button onClick={() => step(a.id, -1)} disabled={!qty[a.id]} aria-label={`Retirer un ${a.name}`}
                      className="h-8 w-8 rounded-full border border-pine/40 disabled:opacity-30">-</button>
                    <span className="w-5 text-center tabular-nums">{qty[a.id] ?? 0}</span>
                    <button onClick={() => step(a.id, 1)} disabled={count >= size.max_items} aria-label={`Ajouter un ${a.name}`}
                      className="h-8 w-8 rounded-full border border-pine/40 disabled:opacity-30">+</button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <aside className="h-fit border-2 border-pine bg-cup p-5 lg:sticky lg:top-20">
        <h2 className="font-display text-2xl">Votre coffret</h2>
        <p className="mt-1 text-sm text-pine/70">{size.name}, {count} sur {size.max_items} articles</p>
        <ul className="mt-4 space-y-1 text-sm">
          {picked.map((a) => (
            <li key={a.id} className="flex justify-between"><span>{qty[a.id]} x {a.name}</span><span className="tabular-nums">{money(a.price * qty[a.id])}</span></li>
          ))}
          {!picked.length && <li className="text-pine/60">Rien d’ajouté pour le moment.</li>}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-pine/20 pt-3 text-sm">
          <div className="flex justify-between"><dt>Coffret</dt><dd className="tabular-nums">{money(size.base_price)}</dd></div>
          <div className="flex justify-between"><dt>Articles</dt><dd className="tabular-nums">{money(itemsTotal)}</dd></div>
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(total)}</dd></div>
        </dl>
        {count < size.min_items && <p className="mt-3 text-sm text-berry">Ajoutez au moins {size.min_items} articles.</p>}
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nom du coffret (facultatif)" maxLength={40}
          className="mt-4 w-full rounded border border-pine/30 bg-white px-3 py-2 text-sm" />
        {!user ? (
          <Link to="/auth" state={{ from: '/build' }} className="mt-4 block rounded bg-pine py-3 text-center font-medium text-oat">Connectez-vous pour ajouter ce coffret</Link>
        ) : (
          <button onClick={addToCart} disabled={!valid || busy || isSuspended}
            className="mt-4 w-full rounded bg-pine py-3 font-medium text-oat disabled:opacity-40">
            {busy ? 'Ajout…' : 'Ajouter le coffret au panier'}
          </button>
        )}
        {msg && <p role="status" className="mt-3 text-sm">{msg} {msg.includes('panier') && <Link to="/checkout" className="underline">Voir le panier</Link>}</p>}
      </aside>
    </main>
  )
}
