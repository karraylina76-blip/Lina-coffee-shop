import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { friendly } from '../../errors'
import ImageUpload from '../../components/ImageUpload'
import { inp, btn, danger, slugify, useFlash, Flash, Lbl } from './ui'

const blank = (cid = '') => ({ name: '', category_id: cid, price: '', description: '', image_url: '', is_available: true })

function ArticleForm({ initial, cats, isNew, onSave, onDelete }) {
  const [d, setD] = useState(initial)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const save = async () => {
    const price = Number(String(d.price).replace(',', '.'))
    if (d.name.trim().length < 2) return setErr('Le nom est obligatoire (2 caractères minimum).')
    if (!d.category_id) return setErr('Choisissez une catégorie.')
    if (d.price === '' || !(price >= 0)) return setErr('Prix invalide (exemple : 3,500).')
    setErr('')
    const ok = await onSave({ name: d.name.trim(), category_id: d.category_id, price, description: d.description?.trim() || null, image_url: d.image_url || null, is_available: d.is_available })
    if (ok && isNew) setD(blank(d.category_id))
  }
  return (
    <div className="border-2 border-pine bg-cup p-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Lbl t="Nom"><input className={inp} maxLength={100} value={d.name} onChange={set('name')} /></Lbl>
        <Lbl t="Catégorie">
          <select className={inp} value={d.category_id} onChange={set('category_id')}>
            <option value="">Choisir…</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Lbl>
        <Lbl t="Prix (DT)"><input className={inp} inputMode="decimal" value={d.price} onChange={set('price')} placeholder="3,500" /></Lbl>
        <div className="md:col-span-2"><Lbl t="Description"><textarea className={inp} rows={2} maxLength={300} value={d.description ?? ''} onChange={set('description')} /></Lbl></div>
        <ImageUpload value={d.image_url} onChange={(u) => setD({ ...d, image_url: u })} folder="articles" />
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={d.is_available} onChange={set('is_available')} />Disponible à la vente</label>
      {err && <p role="alert" className="mt-2 text-berry">{err}</p>}
      <div className="mt-3 flex gap-3">
        <button className={btn} onClick={save}>{isNew ? 'Ajouter l’article' : 'Enregistrer'}</button>
        {!isNew && <button className={danger} onClick={onDelete}>Supprimer</button>}
      </div>
    </div>
  )
}

function CategoryRow({ c, onSave, onDelete, onMove, first, last }) {
  const [name, setName] = useState(c.name)
  const [on, setOn] = useState(c.is_active)
  return (
    <li className="flex flex-wrap items-center gap-3">
      <span className="flex gap-1">
        <button className="rounded border border-pine/40 px-2 py-1 disabled:opacity-30" disabled={first} onClick={() => onMove(-1)} aria-label={`Monter ${c.name}`}>↑</button>
        <button className="rounded border border-pine/40 px-2 py-1 disabled:opacity-30" disabled={last} onClick={() => onMove(1)} aria-label={`Descendre ${c.name}`}>↓</button>
      </span>
      <input className={`${inp} mt-0 max-w-xs`} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} aria-label="Nom de la catégorie" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />Visible</label>
      <button className={btn} onClick={() => name.trim().length >= 2 && onSave({ name: name.trim(), is_active: on })}>Enregistrer</button>
      <button className={danger} onClick={onDelete}>Supprimer</button>
    </li>
  )
}

export default function Catalog() {
  const [cats, setCats] = useState([])
  const [arts, setArts] = useState([])
  const [newCat, setNewCat] = useState('')
  const [msg, flash] = useFlash()

  const load = async () => {
    const [c, a] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order').order('name'),
      supabase.from('articles').select('*').order('name'),
    ])
    setCats(c.data ?? []); setArts(a.data ?? [])
  }
  useEffect(() => { load() }, [])

  const run = async (p, ok = 'Enregistré.') => {
    const { error } = await p
    if (error) { flash(friendly(error), true); return false }
    flash(ok); load(); return true
  }
  const move = async (i, d) => { // changes the display order without deleting anything
    const ids = cats.map((x) => x.id); const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    await run(supabase.rpc('admin_reorder_categories', { p_ids: ids }), 'Ordre enregistré.')
  }
  const del = (table, id, what) => window.confirm(`Supprimer définitivement ${what} ?`) && run(supabase.from(table).delete().eq('id', id), 'Supprimé.')

  return (
    <div>
      <Flash msg={msg} />
      <h2 className="font-display text-2xl">Catégories</h2>
      <ul className="mt-4 space-y-3">
        {cats.map((c, i) => (
          <CategoryRow key={c.id + c.updated_at} c={c} first={i === 0} last={i === cats.length - 1} onMove={(d) => move(i, d)}
            onSave={(v) => run(supabase.from('categories').update(v).eq('id', c.id))}
            onDelete={() => del('categories', c.id, 'cette catégorie')} />
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-3">
        <input className={`${inp} mt-0 max-w-xs`} maxLength={60} placeholder="Nouvelle catégorie" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
        <button className={btn} onClick={async () => {
          if (newCat.trim().length < 2) return flash('Nom de catégorie trop court.', true)
          if (await run(supabase.from('categories').insert({ name: newCat.trim(), slug: slugify(newCat), sort_order: Math.max(0, ...cats.map((x) => x.sort_order)) + 10 }), 'Catégorie ajoutée.')) setNewCat('')
        }}>Ajouter</button>
      </div>

      <h2 className="mt-12 font-display text-2xl">Nouvel article</h2>
      <div className="mt-4">
        <ArticleForm initial={blank()} cats={cats} isNew
          onSave={(v) => run(supabase.from('articles').insert({ ...v, slug: slugify(v.name) }), 'Article ajouté.')} />
      </div>

      <h2 className="mt-12 font-display text-2xl">Articles ({arts.length})</h2>
      <div className="mt-4 space-y-4">
        {arts.map((a) => (
          <ArticleForm key={a.id + a.updated_at} initial={{ ...a, price: String(a.price).replace('.', ',') }} cats={cats}
            onSave={(v) => run(supabase.from('articles').update(v).eq('id', a.id))}
            onDelete={() => del('articles', a.id, `l’article « ${a.name} »`)} />
        ))}
      </div>
    </div>
  )
}
