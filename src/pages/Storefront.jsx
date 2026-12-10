import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const hhmm = (t) => (t ? t.slice(0, 5) : '')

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

function MenuLine({ name, description, price, available, money, onAdd }) {
  return (
    <li className={available ? '' : 'opacity-55'}>
      <div className="flex items-baseline gap-2">
        <span className={`font-medium ${available ? '' : 'line-through'}`}>{name}</span>
        <span aria-hidden className="flex-1 -translate-y-1 border-b border-dotted border-pine/40" />
        <span className="tabular-nums">{available ? money(price) : 'Sold out'}</span>
        {available && <button onClick={onAdd} aria-label={`Add ${name} to cart`} className="ml-1 h-7 w-7 rounded-full border border-pine/40 hover:bg-pine hover:text-oat">+</button>}
      </div>
      {description && <p className="mt-0.5 max-w-md text-sm text-pine/70">{description}</p>}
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
    ]).then(([s, h, c, a, b]) =>
      setD({ s: s.data, h: h.data ?? [], c: c.data ?? [], a: a.data ?? [], b: b.data ?? [] }),
    )
  }, [])

  if (!d) return <p className="p-16 text-center text-pine/70">Loading the menu…</p>

  const { s, h, c, a, b } = d
  const money = (n) => new Intl.NumberFormat(undefined, { style: 'currency', currency: s?.currency || 'EUR' }).format(n)
  const today = h.find((x) => x.day_of_week === new Date().getDay())
  const isOpen = openNow(h)
  const shown = cat === 'all' ? a : a.filter((x) => x.category_id === cat)
  const mapSrc = s?.latitude && s?.longitude ? `https://www.google.com/maps?q=${s.latitude},${s.longitude}&z=16&output=embed` : null

  return (
    <main>
      {/* Hero */}
      <section className="bg-pine text-oat">
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-16 md:grid-cols-[1.4fr_1fr] md:py-24">
          <div>
            <h1 className="font-display text-5xl leading-tight md:text-7xl">{s?.shop_name ?? 'Our coffee shop'}</h1>
            <p className="mt-5 max-w-md text-lg text-oat/80">{s?.tagline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#menu" className="rounded bg-crema px-5 py-3 font-medium text-pine">See the menu</a>
              {!user && <Link to="/auth" className="rounded border border-oat/50 px-5 py-3 font-medium">Create an account to order</Link>}
            </div>
          </div>
          <div className="self-end rounded bg-pine-soft p-6">
            <p className="flex items-center gap-2 font-medium">
              <span className={`h-2.5 w-2.5 rounded-full ${isOpen ? 'bg-crema' : 'bg-berry'}`} />
              {isOpen ? 'Open now' : 'Closed now'}
            </p>
            <p className="mt-2 text-oat/80">
              {today && !today.is_closed ? `Today ${hhmm(today.open_time)} to ${hhmm(today.close_time)}` : 'Closed today'}
            </p>
            {s?.delivery_fee > 0 && (
              <p className="mt-4 text-sm text-oat/70">
                Delivery {money(s.delivery_fee)}
                {s.free_delivery_threshold ? `, free from ${money(s.free_delivery_threshold)}` : ''}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Menu */}
      <section id="menu" className="mx-auto max-w-5xl scroll-mt-16 px-5 py-16">
        <h2 className="font-display text-3xl">Menu</h2>
        <div className="mt-5 flex flex-wrap gap-2">
          {[{ id: 'all', name: 'Everything' }, ...c].map((x) => (
            <button key={x.id} onClick={() => setCat(x.id)} aria-pressed={cat === x.id}
              className={`rounded-full border px-4 py-1.5 text-sm ${cat === x.id ? 'border-pine bg-pine text-oat' : 'border-pine/30'}`}>
              {x.name}
            </button>
          ))}
        </div>
        <ul className="mt-8 grid gap-x-12 gap-y-6 md:grid-cols-2">
          {shown.map((x) => (
            <MenuLine key={x.id} name={x.name} description={x.description} price={x.price} available={x.is_available} money={money}
              onAdd={() => add({ type: 'article', id: x.id, name: x.name, price: x.price })} />
          ))}
        </ul>
        {shown.length === 0 && <p className="mt-8 text-pine/70">Nothing in this category yet.</p>}
      </section>

      {/* Boxes */}
      <section id="boxes" className="scroll-mt-16 bg-cup">
        <div className="mx-auto max-w-5xl px-5 py-16">
          <h2 className="font-display text-3xl">Boxes</h2>
          <p className="mt-2 text-pine/70">Ready to give, or ready for the table.</p>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {b.map((x) => (
              <article key={x.id} className={`flex flex-col border-2 border-pine p-6 ${x.is_available ? '' : 'opacity-55'}`}>
                <h3 className="font-display text-2xl">{x.name}</h3>
                <p className="mt-2 text-sm text-pine/75">{x.description}</p>
                <ul className="mt-4 flex-1 space-y-1 text-sm">
                  {x.box_items.map((i, k) => (
                    <li key={k}>{i.quantity} x {i.articles?.name}</li>
                  ))}
                </ul>
                <p className="mt-6 text-2xl font-semibold tabular-nums">{x.is_available ? money(x.price) : 'Sold out'}</p>
                {x.is_available && <button onClick={() => add({ type: 'box', id: x.id, name: x.name, price: x.price })} className="mt-3 rounded bg-pine py-2 font-medium text-oat">Add to cart</button>}
              </article>
            ))}
          </div>
          <Link to="/build" className="mt-8 inline-block rounded bg-pine px-5 py-3 font-medium text-oat">Build your own box</Link>
        </div>
      </section>

      {/* Visit */}
      <section id="visit" className="mx-auto grid max-w-5xl scroll-mt-16 gap-10 px-5 py-16 md:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl">Opening hours</h2>
          <table className="mt-5 w-full">
            <tbody>
              {[1, 2, 3, 4, 5, 6, 0].map((n) => {
                const x = h.find((y) => y.day_of_week === n)
                const isToday = n === new Date().getDay()
                return (
                  <tr key={n} className={`border-b border-pine/15 ${isToday ? 'font-semibold' : ''}`}>
                    <td className="py-2">{DAYS[n]}</td>
                    <td className="py-2 text-right tabular-nums">
                      {!x || x.is_closed ? 'Closed' : `${hhmm(x.open_time)} to ${hhmm(x.close_time)}`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <h2 className="mt-10 font-display text-3xl">Find us</h2>
          <address className="mt-4 not-italic leading-relaxed">
            {s?.address_line}<br />{[s?.postal_code, s?.city].filter(Boolean).join(' ')}<br />{s?.country}
            {s?.phone && <><br />{s.phone}</>}
            {s?.email && <><br />{s.email}</>}
          </address>
          {s?.google_maps_url && (
            <a href={s.google_maps_url} target="_blank" rel="noreferrer" className="mt-4 inline-block underline">Get directions</a>
          )}
        </div>
        {mapSrc && (
          <iframe title="Map" src={mapSrc} loading="lazy" className="h-80 w-full border-2 border-pine md:h-full md:min-h-80" />
        )}
      </section>

      <footer className="bg-pine py-6 text-center text-sm text-oat/70">{s?.shop_name}</footer>
    </main>
  )
}
