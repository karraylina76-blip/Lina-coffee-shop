import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { formatDT } from '../useMoney'

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const hhmm = (t) => (t ? t.slice(0, 5).replace(':', 'h') : '')

function openNow(hours) {
  const now = new Date()
  const h = hours.find((x) => x.day_of_week === now.getDay())
  if (!h || h.is_closed) return false
  const cur = now.getHours() * 60 + now.getMinutes()
  const [oh, om] = h.open_time.split(':').map(Number)
  const [ch, cm] = h.close_time.split(':').map(Number)
  const o = oh * 60 + om, c = ch * 60 + cm
  return c > o ? cur >= o && cur < c : cur >= o || cur < c
}

function MenuLine({ name, description, price, available, money, onAdd, image }) {
  return (
    <li className={`flex gap-3 ${available ? '' : 'opacity-55'}`}>
      {image && <img src={image} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded object-cover" />}
      <div className="min-w-0 flex-1">
      <div className="flex items-baseline gap-2">
        <span className={`font-medium ${available ? '' : 'line-through'}`}>{name}</span>
        <span aria-hidden className="flex-1 -translate-y-1 border-b border-dotted border-pine/40" />
        <span className="tabular-nums">{available ? money(price) : 'Épuisé'}</span>
        {available && <button onClick={onAdd} aria-label={`Ajouter ${name} au panier`} className="ml-1 h-7 w-7 rounded-full border border-pine/40 hover:bg-pine hover:text-oat">+</button>}
      </div>
      {description && <p className="mt-0.5 max-w-md text-sm text-pine/70">{description}</p>}
      </div>
    </li>
  )
}

export default function Storefront() {
  const { user } = useAuth()
  const { add } = useCart()
  const [d, setD] = useState(null)
  const [cat, setCat] = useState('all')

  useEffect(() => {
    Promise.all([
      supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('working_hours').select('*').order('day_of_week'),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('articles').select('*').order('sort_order'),
      supabase.from('boxes').select('*, box_items(quantity, articles(name))').order('sort_order'),
      supabase.from('site_theme').select('*').eq('id', 1).maybeSingle(),
      supabase.from('page_sections').select('*'),
    ]).then(([s, h, c, a, b, th, ps]) =>
      setD({ s: s.data, h: h.data ?? [], c: c.data ?? [], a: a.data ?? [], b: b.data ?? [], th: th.data, ps: ps.data ?? [] }),
    )
  }, [])

  if (!d) return <p className="p-16 text-center text-pine/70">Chargement du menu…</p>

  const { s, h, c, a, b, th, ps } = d
  const sec = Object.fromEntries(ps.map((r) => [r.key, r]))
  const money = formatDT
  const today = h.find((x) => x.day_of_week === new Date().getDay())
  const isOpen = openNow(h)
  const shown = cat === 'all' ? a : a.filter((x) => x.category_id === cat)
  const mapSrc = s?.latitude && s?.longitude ? `https://www.google.com/maps?q=${s.latitude},${s.longitude}&z=16&output=embed` : null

  return (
    <main>
      {/* Hero */}
      <section className="bg-pine text-oat"
        style={th?.banner_image_url ? { backgroundImage: `linear-gradient(rgba(0,0,0,.55), rgba(0,0,0,.55)), url("${th.banner_image_url.replace(/"/g, '%22')}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-16 md:grid-cols-[1.4fr_1fr] md:py-24">
          <div>
            <h1 className="font-display text-5xl leading-tight md:text-7xl">{s?.shop_name ?? 'LINA Coffee Shop'}</h1>
            <p className="mt-5 max-w-md text-lg text-oat/80">{s?.tagline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#menu" className="rounded bg-crema px-5 py-3 font-medium text-pine">Voir le menu</a>
              {!user && <Link to="/auth" className="rounded border border-oat/50 px-5 py-3 font-medium">Créer un compte pour commander</Link>}
            </div>
          </div>
          <div className="self-end rounded bg-pine-soft p-6">
            <p className="flex items-center gap-2 font-medium">
              <span className={`h-2.5 w-2.5 rounded-full ${isOpen ? 'bg-crema' : 'bg-berry'}`} />
              {isOpen ? 'Ouvert' : 'Fermé'}
            </p>
            <p className="mt-2 text-oat/80">
              {today && !today.is_closed ? `Aujourd’hui ${hhmm(today.open_time)} – ${hhmm(today.close_time)}` : 'Fermé aujourd’hui'}
            </p>
            {s?.delivery_fee > 0 && (
              <p className="mt-4 text-sm text-oat/70">
                Livraison {money(s.delivery_fee)}
                {s.free_delivery_threshold ? `, gratuite dès ${money(s.free_delivery_threshold)}` : ''}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Menu */}
      <section id="menu" className="mx-auto max-w-5xl scroll-mt-16 px-5 py-16">
        <h2 className="font-display text-3xl">{sec.menu?.title || 'Menu'}</h2>
        {sec.menu?.body && <p className="mt-2 whitespace-pre-line text-pine/70">{sec.menu.body}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {[{ id: 'all', name: 'Tout' }, ...c].map((x) => (
            <button key={x.id} onClick={() => setCat(x.id)} aria-pressed={cat === x.id}
              className={`rounded-full border px-4 py-1.5 text-sm ${cat === x.id ? 'border-pine bg-pine text-oat' : 'border-pine/30'}`}>
              {x.name}
            </button>
          ))}
        </div>
        <ul className="mt-8 grid gap-x-12 gap-y-6 md:grid-cols-2">
          {shown.map((x) => (
            <MenuLine key={x.id} name={x.name} description={x.description} image={x.image_url} price={x.price} available={x.is_available} money={money}
              onAdd={() => add({ type: 'article', id: x.id, name: x.name, price: x.price })} />
          ))}
        </ul>
        {shown.length === 0 && <p className="mt-8 text-pine/70">Rien dans cette catégorie pour le moment.</p>}
      </section>

      {/* Boxes */}
      <section id="boxes" className="scroll-mt-16 bg-cup">
        <div className="mx-auto max-w-5xl px-5 py-16">
          <h2 className="font-display text-3xl">{sec.boxes?.title || 'Coffrets'}</h2>
          <p className="mt-2 whitespace-pre-line text-pine/70">{sec.boxes?.body || 'À offrir, ou à partager à table.'}</p>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {b.map((x) => (
              <article key={x.id} className={`flex flex-col border-2 border-pine p-6 ${x.is_available ? '' : 'opacity-55'}`}>
                {x.image_url && <img src={x.image_url} alt="" loading="lazy" className="mb-4 h-40 w-full object-cover" />}
                <h3 className="font-display text-2xl">{x.name}</h3>
                <p className="mt-2 text-sm text-pine/75">{x.description}</p>
                <ul className="mt-4 flex-1 space-y-1 text-sm">
                  {x.box_items.map((i, k) => (
                    <li key={k}>{i.quantity} × {i.articles?.name}</li>
                  ))}
                </ul>
                <p className="mt-6 text-2xl font-semibold tabular-nums">{x.is_available ? money(x.price) : 'Épuisé'}</p>
                {x.is_available && <button onClick={() => add({ type: 'box', id: x.id, name: x.name, price: x.price })} className="mt-3 rounded bg-pine py-2 font-medium text-oat">Ajouter au panier</button>}
              </article>
            ))}
          </div>
          <Link to="/build" className="mt-8 inline-block rounded bg-pine px-5 py-3 font-medium text-oat">Composer mon coffret</Link>
        </div>
      </section>

      {/* Nous rendre visite / Nous trouver */}
      <section id="visit" className="mx-auto grid max-w-5xl scroll-mt-16 gap-10 px-5 py-16 md:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl">{sec.visit?.title || 'Nous rendre visite'}</h2>
          {sec.visit?.body && <p className="mt-3 whitespace-pre-line text-pine/70">{sec.visit.body}</p>}
          <p className="mt-4">{[s?.country, s?.city].filter(Boolean).join(', ')}</p>
          {s?.google_maps_url && (
            <a href={s.google_maps_url} target="_blank" rel="noreferrer" className="mt-2 inline-block underline">Ouvrir dans Google Maps</a>
          )}
          <h3 className="mt-8 font-medium">Horaires d’ouverture</h3>
          <table className="mt-2 w-full">
            <tbody>
              {[1, 2, 3, 4, 5, 6, 0].map((n) => {
                const x = h.find((y) => y.day_of_week === n)
                const isToday = n === new Date().getDay()
                return (
                  <tr key={n} className={`border-b border-pine/15 ${isToday ? 'font-semibold' : ''}`}>
                    <td className="py-2">{DAYS[n]}</td>
                    <td className="py-2 text-right tabular-nums">{!x || x.is_closed ? 'Fermé' : `${hhmm(x.open_time)} – ${hhmm(x.close_time)}`}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div id="trouver" className="scroll-mt-16">
          <h2 className="font-display text-3xl">{sec.find?.title || 'Nous trouver'}</h2>
          {sec.find?.body && <p className="mt-3 whitespace-pre-line text-pine/70">{sec.find.body}</p>}
          <address className="mt-4 not-italic leading-relaxed">
            {s?.contact_name && <span className="font-medium">{s.contact_name}</span>}
            {s?.phone && <> : <a className="underline" href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a></>}
            <br />{[s?.country, s?.city, s?.address_line].filter(Boolean).join(', ')}
          </address>
          {mapSrc && <iframe title="Carte" src={mapSrc} loading="lazy" className="mt-6 h-72 w-full border-2 border-pine" />}
        </div>
      </section>

      <footer className="bg-pine py-6 text-center text-sm text-oat/70">{s?.shop_name}</footer>
    </main>
  )
}
