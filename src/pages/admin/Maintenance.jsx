import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { friendly } from '../../errors'
import { btn, useFlash, Flash } from './ui'

const MONTHS = 2

export default function Maintenance() {
  const [n, setN] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, flash] = useFlash()

  const load = async () => {
    const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - MONTHS)
    const [a, b] = await Promise.all([
      supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['delivered', 'cancelled']).lt('created_at', cutoff.toISOString()),
      supabase.from('orders_archive').select('id', { count: 'exact', head: true }),
    ])
    setN({ old: a.count ?? 0, archived: b.count ?? 0, err: a.error || b.error })
  }
  useEffect(() => { load() }, [])

  const run = async () => {
    if (!window.confirm(`Archiver les commandes livrées ou annulées de plus de ${MONTHS} mois ? Les articles, catégories, clients et réglages ne sont pas touchés.`)) return
    setBusy(true)
    const { data, error } = await supabase.rpc('admin_archive_old_orders', { p_months: MONTHS })
    setBusy(false)
    if (error) return flash(friendly(error), true)
    flash(`${data} commande(s) archivée(s).`); load()
  }

  if (!n) return <p>Chargement…</p>
  return (
    <div>
      <Flash msg={msg} />
      {n.err && <p role="alert" className="text-berry">Impossible de lire l’archive : le script 06_migration_v5.sql a-t-il été exécuté ?</p>}
      <section className="border-2 border-pine bg-cup p-4">
        <h2 className="font-display text-2xl">Archivage des anciennes commandes</h2>
        <p className="mt-2 text-sm text-pine/70">Les commandes livrées ou annulées de plus de {MONTHS} mois sont déplacées dans une archive. Les statistiques continuent de les compter. Le catalogue, les clients et les réglages ne changent pas. Les clients ne voient plus ces anciennes commandes dans « Mes commandes ».</p>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><dt className="text-sm text-pine/70">À archiver maintenant</dt><dd className="font-display text-3xl">{n.old}</dd></div>
          <div><dt className="text-sm text-pine/70">Déjà archivées</dt><dd className="font-display text-3xl">{n.archived}</dd></div>
        </dl>
        <button className={`${btn} mt-4`} disabled={busy || !n.old} onClick={run}>{busy ? 'Archivage…' : 'Archiver maintenant'}</button>
        <p className="mt-3 text-sm text-pine/70">Le script programme aussi cet archivage tous les 2 mois si l’extension pg_cron est active dans Supabase.</p>
      </section>
      <section className="mt-6 border-2 border-pine bg-cup p-4">
        <h2 className="font-display text-2xl">Éviter la mise en pause de Supabase</h2>
        <p className="mt-2 text-sm text-pine/70">Un projet gratuit est mis en pause après une semaine sans activité. Le fichier <code>.github/workflows/keepalive.yml</code> interroge la base tous les 3 jours. Dans GitHub, ajoutez les secrets <code>SUPABASE_URL</code> et <code>SUPABASE_ANON_KEY</code> (Settings, Secrets and variables, Actions). Les visites de vos clients comptent aussi comme activité.</p>
      </section>
    </div>
  )
}
