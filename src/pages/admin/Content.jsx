import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../supabaseClient'
import { friendly } from '../../errors'
import LocationPicker from '../../components/LocationPicker'
import { inp, btn, btn2, useFlash, Flash, Lbl } from './ui'

const SECTIONS = [
  { key: 'menu', name: 'Menu', nav: true, text: true },
  { key: 'boxes', name: 'Coffrets', nav: true, text: true },
  { key: 'build', name: 'Composer mon coffret', nav: true, text: false },
  { key: 'visit', name: 'Nous rendre visite', nav: true, text: true },
  { key: 'find', name: 'Nous trouver', nav: false, text: true },
]

export default function Content() {
  const [rows, setRows] = useState({})
  const [pos, setPos] = useState(null)
  const [msg, flash] = useFlash()

  useEffect(() => {
    supabase.from('page_sections').select('*').then(({ data }) => setRows(Object.fromEntries((data ?? []).map((r) => [r.key, r]))))
    supabase.from('store_settings').select('latitude, longitude').eq('id', 1).maybeSingle()
      .then(({ data }) => data?.latitude && data?.longitude && setPos({ lat: Number(data.latitude), lng: Number(data.longitude) }))
  }, [])

  const set = (key, k, v) => setRows({ ...rows, [key]: { ...rows[key], key, [k]: v } })
  const saveSection = async (s) => {
    const r = rows[s.key] ?? {}
    if ((r.nav_label ?? '').length > 30 || (r.title ?? '').length > 80 || (r.body ?? '').length > 600) return flash('Texte trop long.', true)
    const { error } = await supabase.from('page_sections').upsert({
      key: s.key, nav_label: s.nav ? r.nav_label?.trim() || null : null, title: r.title?.trim() || null, body: r.body?.trim() || null,
    })
    error ? flash(friendly(error), true) : flash(`« ${s.name} » enregistré.`)
  }
  const saveMap = async (p) => {
    const { error } = await supabase.from('store_settings').update({ latitude: p?.lat ?? null, longitude: p?.lng ?? null }).eq('id', 1)
    if (error) return flash(friendly(error), true)
    setPos(p); flash(p ? 'Position de la carte enregistrée.' : 'Carte retirée du site.')
  }

  return (
    <div>
      <Flash msg={msg} />
      <p className="text-pine/70">Les textes laissés vides gardent le texte d’origine. L’adresse, le téléphone et les horaires se modifient dans l’onglet <Link to="/admin/boutique" className="underline">Boutique</Link>.</p>
      <div className="mt-6 space-y-6">
        {SECTIONS.map((s) => (
          <section key={s.key} className="border-2 border-pine bg-cup p-4">
            <h2 className="font-display text-2xl">{s.name}</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {s.nav && <Lbl t="Nom dans le menu du haut"><input className={inp} maxLength={30} value={rows[s.key]?.nav_label ?? ''} onChange={(e) => set(s.key, 'nav_label', e.target.value)} /></Lbl>}
              {s.text && <Lbl t="Titre de la section"><input className={inp} maxLength={80} value={rows[s.key]?.title ?? ''} onChange={(e) => set(s.key, 'title', e.target.value)} /></Lbl>}
              {s.text && <div className="md:col-span-2"><Lbl t="Texte de présentation"><textarea className={inp} rows={3} maxLength={600} value={rows[s.key]?.body ?? ''} onChange={(e) => set(s.key, 'body', e.target.value)} /></Lbl></div>}
            </div>
            <button className={`${btn} mt-3`} onClick={() => saveSection(s)}>Enregistrer</button>
          </section>
        ))}

        <section className="border-2 border-pine bg-cup p-4">
          <h2 className="font-display text-2xl">Carte de « Nous trouver »</h2>
          <p className="mt-1 text-sm text-pine/70">Cliquez sur la carte pour placer la boutique. La carte s’affiche sur le site dès qu’une position est enregistrée.</p>
          <div className="mt-3"><LocationPicker value={pos} onChange={setPos} /></div>
          <div className="mt-3 flex gap-3">
            <button className={btn} onClick={() => pos ? saveMap(pos) : flash('Placez d’abord la boutique sur la carte.', true)}>Enregistrer la position</button>
            <button className={btn2} onClick={() => saveMap(null)}>Retirer la carte</button>
          </div>
        </section>
      </div>
    </div>
  )
}
