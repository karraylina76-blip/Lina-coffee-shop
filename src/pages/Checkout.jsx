import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useMoney } from '../useMoney'
import { useToast } from '../context/ToastContext'
import { CartIcon } from '../components/Icons'
import { friendly } from '../errors'
import { nameError, phoneError, onlyLetters, onlyDigits } from '../validators'
import Field, { inputClass } from '../components/Field'
import LocationPicker from '../components/LocationPicker'

const pos = (a) => (a?.latitude && a?.longitude ? { lat: Number(a.latitude), lng: Number(a.longitude) } : null)

export default function Checkout() {
  const { user, profile, isSuspended } = useAuth()
  const { items, setQty, clear, subtotal } = useCart()
  const money = useMoney()
  const nav = useNavigate()
  const toast = useToast()
  const [s, setS] = useState(null)
  const [addrs, setAddrs] = useState([])
  const [f, setF] = useState({ name: '', phone: '', address: '', notes: '' })
  const [loc, setLoc] = useState(null)
  const [save, setSave] = useState(true)
  const [errs, setErrs] = useState({})
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const up = (k, clean = (v) => v) => (e) => { setF({ ...f, [k]: clean(e.target.value) }); setErrs({ ...errs, [k]: '' }) }

  const fill = (a) => { setF({ name: a.recipient_name, phone: a.phone, address: a.address_line, notes: a.delivery_notes ?? '' }); setLoc(pos(a)) }

  useEffect(() => {
    supabase.from('store_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setS(data))
    supabase.from('customer_addresses').select('*').order('is_default', { ascending: false })
      .then(({ data }) => { setAddrs(data ?? []); if (data?.[0]) fill(data[0]) })
  }, [])
  useEffect(() => {
    if (!profile) return
    setF((p) => ({ ...p, name: p.name || profile.full_name || '', phone: p.phone || profile.phone || '' }))
    setLoc((l) => l ?? pos(profile))
  }, [profile])

  const fee = s && s.free_delivery_threshold && subtotal >= s.free_delivery_threshold ? 0 : Number(s?.delivery_fee ?? 0)

  const place = async (e) => {
    e.preventDefault(); setErr(null)
    const er = {
      name: nameError(f.name), phone: phoneError(f.phone),
      address: f.address.trim().length >= 3 ? '' : 'Veuillez indiquer votre adresse (rue, repère…).',
      loc: loc ? '' : 'Veuillez choisir votre position sur la carte.',
    }
    setErrs(er)
    if (Object.values(er).some(Boolean)) return
    setBusy(true)
    const { data: orderId, error } = await supabase.rpc('create_order', {
      p_items: items.map(({ type, id, quantity }) => ({ type, id, quantity })),
      p_customer_name: f.name.trim(), p_customer_phone: f.phone, p_delivery_address: f.address.trim(),
      p_delivery_latitude: loc.lat, p_delivery_longitude: loc.lng,
      p_delivery_notes: f.notes || null, p_payment_method: 'cash_on_delivery',
    })
    if (error) { setErr(friendly(error)); setBusy(false); return }
    const known = addrs.some((a) => a.address_line === f.address.trim() && a.phone === f.phone)
    if (save && !known) {
      await supabase.from('customer_addresses').insert({
        user_id: user.id, label: addrs.length ? 'Autre' : 'Domicile', recipient_name: f.name.trim(), phone: f.phone,
        address_line: f.address.trim(), latitude: loc.lat, longitude: loc.lng,
        delivery_notes: f.notes || null, is_default: addrs.length === 0,
      })
    }
    clear(); toast('Votre commande a bien été envoyée.', 'success'); nav('/orders', { state: { placedId: orderId } })
  }

  if (!items.length) return (
    <main className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="font-display text-3xl">Votre panier est vide</h1>
      <Link to="/#menu" className="mt-6 inline-block rounded bg-pine px-5 py-3 font-medium text-oat">Voir le menu</Link>
    </main>
  )

  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-5 py-12 md:grid-cols-[1fr_340px]">
      <form noValidate onSubmit={place} className="space-y-4">
        <h1 className="font-display text-4xl">Informations de livraison</h1>
        {isSuspended && <p role="alert" className="text-berry">Votre compte est suspendu. Contactez la boutique pour commander.</p>}
        {addrs.length > 1 && (
          <Field label="Adresses enregistrées">
            <select className={inputClass} onChange={(e) => fill(addrs.find((a) => a.id === e.target.value))}>
              {addrs.map((a) => <option key={a.id} value={a.id}>{a.label} : {a.address_line}</option>)}
            </select>
          </Field>
        )}
        <Field label="Nom complet" error={errs.name}><input className={inputClass} maxLength={100} value={f.name} onChange={up('name', onlyLetters)} /></Field>
        <Field label="Téléphone (8 chiffres)" error={errs.phone}><input className={inputClass} inputMode="numeric" maxLength={8} value={f.phone} onChange={up('phone', onlyDigits)} /></Field>
        <Field label="Adresse de livraison" error={errs.address}><input className={inputClass} maxLength={200} value={f.address} onChange={up('address')} placeholder="Rue, immeuble, repère…" /></Field>
        <Field label="Ma position sur la carte" error={errs.loc}>
          <LocationPicker value={loc} onChange={(v) => { setLoc(v); setErrs({ ...errs, loc: '' }) }} />
        </Field>
        <Field label="Notes pour la livraison">
          <textarea rows={3} maxLength={500} className={inputClass} value={f.notes} onChange={up('notes')} placeholder="Étage, code de la porte, meilleur moment pour appeler" />
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />Enregistrer ces informations pour la prochaine fois</label>
        <p className="text-sm text-pine/70">Paiement : à la livraison, en espèces uniquement.</p>
        {err && <p role="alert" className="text-berry">{err}</p>}
        <button disabled={busy || isSuspended} className="w-full rounded bg-pine py-3 font-medium text-oat disabled:opacity-50">
          {busy ? 'Envoi de la commande…' : `Commander, ${money(subtotal + fee)}`}
        </button>
      </form>

      <aside className="h-fit border-2 border-pine bg-cup p-5">
        <h2 className="flex items-center gap-2 font-display text-2xl"><CartIcon /> Votre commande</h2>
        <ul className="mt-4 space-y-3">
          {items.map((i) => (
            <li key={`${i.type}-${i.id}`}>
              <div className="flex justify-between gap-2"><span>{i.name}</span><span className="tabular-nums">{money(i.price * i.quantity)}</span></div>
              {i.type !== 'custom_box' ? (
                <span className="mt-1 flex items-center gap-2 text-sm">
                  <button type="button" onClick={() => setQty(i.type, i.id, i.quantity - 1)} aria-label={`Retirer un ${i.name}`} className="h-7 w-7 rounded-full border border-pine/40">-</button>
                  <span className="tabular-nums">{i.quantity}</span>
                  <button type="button" onClick={() => setQty(i.type, i.id, i.quantity + 1)} aria-label={`Ajouter un ${i.name}`} className="h-7 w-7 rounded-full border border-pine/40">+</button>
                </span>
              ) : (
                <button type="button" onClick={() => setQty(i.type, i.id, 0)} className="mt-1 text-sm underline">Retirer</button>
              )}
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-1 border-t border-pine/20 pt-3 text-sm">
          <div className="flex justify-between"><dt>Sous-total</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Livraison</dt><dd className="tabular-nums">{fee ? money(fee) : 'Gratuite'}</dd></div>
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(subtotal + fee)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-pine/60">Les prix définitifs sont confirmés par la boutique lors de la commande.</p>
      </aside>
    </main>
  )
}
