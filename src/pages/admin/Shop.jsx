import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { friendly } from '../../errors'
import ImageUpload from '../../components/ImageUpload'
import { inp, btn, useFlash, Flash, Lbl } from './ui'

const TEXT = [['shop_name', 'Nom de la boutique'], ['tagline', 'Slogan'], ['contact_name', 'Nom du contact'], ['phone', 'Téléphone du contact'],
  ['email', 'Email'], ['country', 'Pays'], ['city', 'Ville'], ['address_line', 'Adresse'], ['google_maps_url', 'Lien Google Maps']]
const NUM = [['delivery_fee', 'Frais de livraison (DT)'], ['free_delivery_threshold', 'Livraison gratuite dès (DT, vide = jamais)'], ['min_order_amount', 'Commande minimum (DT)']]
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const t5 = (t) => (t ? t.slice(0, 5) : '')

export default function Shop() {
  const [s, setS] = useState(null)
  const [hours, setHours] = useState([])
  const [msg, flash] = useFlash()

  useEffect(() => {
    supabase.from('store_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setS(data ?? {}))
    supabase.from('working_hours').select('*').order('day_of_week').then(({ data }) => setHours(data ?? []))
  }, [])
  if (!s) return <p>Chargement…</p>

  const saveInfo = async () => {
    if (!s.shop_name?.trim()) return flash('Le nom de la boutique est obligatoire.', true)
    if (s.google_maps_url && !/^https:\/\/\S+$/.test(s.google_maps_url.trim())) return flash('Le lien Google Maps doit commencer par https://', true)
    const payload = { id: 1, logo_url: s.logo_url || null, accepting_orders: !!s.accepting_orders }
    for (const [k] of TEXT) payload[k] = s[k]?.toString().trim() || null
    for (const [k] of NUM) {
      const v = s[k] === '' || s[k] == null ? null : Number(String(s[k]).replace(',', '.'))
      if (v !== null && !(v >= 0)) return flash('Un des montants est invalide.', true)
      payload[k] = k === 'free_delivery_threshold' ? v : v ?? 0
    }
    const { error } = await supabase.from('store_settings').upsert(payload)
    error ? flash(friendly(error), true) : flash('Informations enregistrées.')
  }

  const saveHours = async () => {
    for (const h of hours) if (!h.is_closed && (!h.open_time || !h.close_time)) return flash(`Indiquez les horaires du ${DAYS[h.day_of_week].toLowerCase()}.`, true)
    const res = await Promise.all(hours.map((h) => supabase.from('working_hours').update({
      is_closed: h.is_closed, open_time: h.is_closed ? null : h.open_time, close_time: h.is_closed ? null : h.close_time,
    }).eq('id', h.id)))
    const bad = res.find((r) => r.error)
    bad ? flash(friendly(bad.error), true) : flash('Horaires enregistrés.')
  }
  const setH = (id, patch) => setHours(hours.map((h) => (h.id === id ? { ...h, ...patch } : h)))

  return (
    <div>
      <Flash msg={msg} />
      <h2 className="font-display text-2xl">Informations de la boutique</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {TEXT.map(([k, label]) => (
          <Lbl key={k} t={label}><input className={inp} maxLength={200} value={s[k] ?? ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></Lbl>
        ))}
        {NUM.map(([k, label]) => (
          <Lbl key={k} t={label}><input className={inp} inputMode="decimal" value={s[k] ?? ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></Lbl>
        ))}
        <ImageUpload label="Logo" value={s.logo_url} folder="logo" onChange={(u) => setS({ ...s, logo_url: u })} />
      </div>
      <label className="mt-4 flex items-center gap-2"><input type="checkbox" checked={!!s.accepting_orders} onChange={(e) => setS({ ...s, accepting_orders: e.target.checked })} />La boutique accepte les commandes</label>
      <button className={`${btn} mt-4`} onClick={saveInfo}>Enregistrer les informations</button>

      <h2 className="mt-12 font-display text-2xl">Horaires d’ouverture</h2>
      <ul className="mt-4 space-y-2">
        {[1, 2, 3, 4, 5, 6, 0].map((n) => {
          const h = hours.find((x) => x.day_of_week === n)
          if (!h) return null
          return (
            <li key={h.id} className="flex flex-wrap items-center gap-3">
              <span className="w-28 font-medium">{DAYS[n]}</span>
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={h.is_closed} onChange={(e) => setH(h.id, { is_closed: e.target.checked })} />Fermé</label>
              <input type="time" disabled={h.is_closed} value={t5(h.open_time)} onChange={(e) => setH(h.id, { open_time: e.target.value })} className="rounded border border-pine/30 bg-white px-2 py-1 disabled:opacity-40" aria-label={`Ouverture ${DAYS[n]}`} />
              <span>à</span>
              <input type="time" disabled={h.is_closed} value={t5(h.close_time)} onChange={(e) => setH(h.id, { close_time: e.target.value })} className="rounded border border-pine/30 bg-white px-2 py-1 disabled:opacity-40" aria-label={`Fermeture ${DAYS[n]}`} />
            </li>
          )
        })}
      </ul>
      <button className={`${btn} mt-4`} onClick={saveHours}>Enregistrer les horaires</button>
    </div>
  )
}
