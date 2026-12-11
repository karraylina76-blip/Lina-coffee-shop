import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { friendly } from '../../errors'
import ImageUpload from '../../components/ImageUpload'
import { inp, btn, danger, slugify, useFlash, Flash, Lbl } from './ui'

const num = (v) => Number(String(v).replace(',', '.'))

function BoxForm({ initial, arts, isNew, onSave, onDelete }) {
  const [d, setD] = useState(initial)
  const [items, setItems] = useState(initial.items)
  const [pick, setPick] = useState('')
  const [err, setErr] = useState('')
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const name = (id) => arts.find((a) => a.id === id)?.name ?? 'Article supprimé'
  const addItem = () => pick && !items.some((i) => i.article_id === pick) && setItems([...items, { article_id: pick, quantity: 1 }])

  const save = async () => {
    if (d.name.trim().length < 2) return setErr('Le nom est obligatoire.')
    if (d.price === '' || !(num(d.price) >= 0)) return setErr('Prix invalide (exemple : 12,500).')
    if (!items.length) return setErr('Ajoutez au moins un article dans le coffret.')
    setErr('')
    const ok = await onSave({ name: d.name.trim(), price: num(d.price), description: d.description?.trim() || null, image_url: d.image_url || null, is_available: d.is_available }, items)
    if (ok && isNew) { setD(initial); setItems([]) }
  }
  return (
    <div className="border-2 border-pine bg-cup p-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Lbl t="Nom du coffret"><input className={inp} maxLength={100} value={d.name} onChange={set('name')} /></Lbl>
        <Lbl t="Prix (DT)"><input className={inp} inputMode="decimal" value={d.price} onChange={set('price')} placeholder="12,500" /></Lbl>
        <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={d.is_available} onChange={set('is_available')} />Disponible</label>
        <div className="md:col-span-2"><Lbl t="Description"><textarea className={inp} rows={2} maxLength={300} value={d.description ?? ''} onChange={set('description')} /></Lbl></div>
        <ImageUpload value={d.image_url} onChange={(u) => setD({ ...d, image_url: u })} folder="coffrets" />
      </div>
      <h3 className="mt-4 text-sm font-medium">Contenu du coffret</h3>
      <ul className="mt-1 space-y-1">
        {items.map((i) => (
          <li key={i.article_id} className="flex items-center gap-3 text-sm">
            <input type="number" min={1} max={20} className="w-16 rounded border border-pine/30 bg-white px-2 py-1" value={i.quantity}
              onChange={(e) => setItems(items.map((x) => (x === i ? { ...x, quantity: Math.min(20, Math.max(1, Number(e.target.value) || 1)) } : x)))} aria-label={`Quantité ${name(i.article_id)}`} />
            <span>× {name(i.article_id)}</span>
            <button type="button" className="underline" onClick={() => setItems(items.filter((x) => x !== i))}>Retirer</button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <select className="rounded border border-pine/30 bg-white px-2 py-1 text-sm" value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Ajouter un article…</option>
          {arts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <button type="button" className="rounded border border-pine/40 px-3 py-1 text-sm" onClick={addItem}>Ajouter</button>
      </div>
      {err && <p role="alert" className="mt-2 text-berry">{err}</p>}
      <div className="mt-3 flex gap-3">
        <button className={btn} onClick={save}>{isNew ? 'Créer le coffret' : 'Enregistrer'}</button>
        {!isNew && <button className={danger} onClick={onDelete}>Supprimer</button>}
      </div>
    </div>
  )
}

function SizeForm({ initial, isNew, onSave, onDelete }) {
  const [d, setD] = useState(initial)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const save = async () => {
    const [min, max] = [Number(d.min_items), Number(d.max_items)]
    if (d.name.trim().length < 1) return setErr('Le nom est obligatoire.')
    if (!(num(d.base_price) >= 0)) return setErr('Prix du coffret invalide.')
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 1 || max < min) return setErr('Nombres d’articles invalides (le maximum doit être au moins égal au minimum).')
    setErr('')
    const ok = await onSave({ name: d.name.trim(), description: d.description?.trim() || null, base_price: num(d.base_price), min_items: min, max_items: max, is_available: d.is_available })
    if (ok && isNew) setD(initial)
  }
  return (
    <div className="border-2 border-pine bg-cup p-4">
      <div className="grid gap-3 md:grid-cols-5">
        <Lbl t="Nom"><input className={inp} maxLength={40} value={d.name} onChange={set('name')} /></Lbl>
        <Lbl t="Prix du coffret vide (DT)"><input className={inp} inputMode="decimal" value={d.base_price} onChange={set('base_price')} /></Lbl>
        <Lbl t="Articles min."><input className={inp} type="number" min={0} value={d.min_items} onChange={set('min_items')} /></Lbl>
        <Lbl t="Articles max."><input className={inp} type="number" min={1} value={d.max_items} onChange={set('max_items')} /></Lbl>
        <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={d.is_available} onChange={set('is_available')} />Disponible</label>
      </div>
      {err && <p role="alert" className="mt-2 text-berry">{err}</p>}
      <div className="mt-3 flex gap-3">
        <button className={btn} onClick={save}>{isNew ? 'Ajouter la taille' : 'Enregistrer'}</button>
        {!isNew && <button className={danger} onClick={onDelete}>Supprimer</button>}
      </div>
    </div>
  )
}

const blankBox = { name: '', price: '', description: '', image_url: '', is_available: true, items: [] }
const blankSize = { name: '', description: '', base_price: '0', min_items: 1, max_items: 4, is_available: true }

export default function Boxes() {
  const [boxes, setBoxes] = useState([])
  const [sizes, setSizes] = useState([])
  const [arts, setArts] = useState([])
  const [msg, flash] = useFlash()

  const load = async () => {
    const [b, s, a] = await Promise.all([
      supabase.from('boxes').select('*, box_items(article_id, quantity)').order('name'),
      supabase.from('box_sizes').select('*').order('sort_order').order('max_items'),
      supabase.from('articles').select('id, name').order('name'),
    ])
    setBoxes(b.data ?? []); setSizes(s.data ?? []); setArts(a.data ?? [])
  }
  useEffect(() => { load() }, [])

  const fail = (error) => { flash(friendly(error), true); return false }
  const run = async (p, ok = 'Enregistré.') => { const { error } = await p; if (error) return fail(error); flash(ok); load(); return true }
  const del = (table, id, what) => window.confirm(`Supprimer définitivement ${what} ?`) && run(supabase.from(table).delete().eq('id', id), 'Supprimé.')

  const saveBox = async (vals, items, id) => {
    let boxId = id
    if (!id) {
      const { data, error } = await supabase.from('boxes').insert({ ...vals, slug: slugify(vals.name) }).select('id').single()
      if (error) return fail(error)
      boxId = data.id
    } else {
      const u = await supabase.from('boxes').update(vals).eq('id', id); if (u.error) return fail(u.error)
      const r = await supabase.from('box_items').delete().eq('box_id', id); if (r.error) return fail(r.error)
    }
    const { error } = await supabase.from('box_items').insert(items.map((i) => ({ box_id: boxId, article_id: i.article_id, quantity: i.quantity })))
    if (error) return fail(error)
    flash('Enregistré.'); load(); return true
  }

  return (
    <div>
      <Flash msg={msg} />
      <h2 className="font-display text-2xl">Nouveau coffret</h2>
      <div className="mt-4"><BoxForm initial={blankBox} arts={arts} isNew onSave={(v, it) => saveBox(v, it, null)} /></div>

      <h2 className="mt-12 font-display text-2xl">Coffrets ({boxes.length})</h2>
      <div className="mt-4 space-y-4">
        {boxes.map((b) => (
          <BoxForm key={b.id + b.updated_at + b.box_items.length} arts={arts}
            initial={{ ...b, price: String(b.price).replace('.', ','), items: b.box_items.map((i) => ({ article_id: i.article_id, quantity: i.quantity })) }}
            onSave={(v, it) => saveBox(v, it, b.id)} onDelete={() => del('boxes', b.id, `le coffret « ${b.name} »`)} />
        ))}
      </div>

      <h2 className="mt-12 font-display text-2xl">Tailles pour « Composer mon coffret »</h2>
      <div className="mt-4"><SizeForm initial={blankSize} isNew onSave={(v) => run(supabase.from('box_sizes').insert(v), 'Taille ajoutée.')} /></div>
      <div className="mt-4 space-y-4">
        {sizes.map((s) => (
          <SizeForm key={s.id + s.updated_at} initial={{ ...s, base_price: String(s.base_price).replace('.', ',') }}
            onSave={(v) => run(supabase.from('box_sizes').update(v).eq('id', s.id))} onDelete={() => del('box_sizes', s.id, `la taille « ${s.name} »`)} />
        ))}
      </div>
    </div>
  )
}
