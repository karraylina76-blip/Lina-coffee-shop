import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { useMoney } from '../../useMoney'
import { useLang } from '../../i18n'

const RANGES = { day: [30, 'last30'], week: [84, 'last12w'], month: [365, 'last12m'] }

export default function Analytics() {
  const { t, locale } = useLang()
  const money = useMoney()
  const [g, setG] = useState('day')
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    setRows(null); setErr(null)
    const from = new Date(Date.now() - RANGES[g][0] * 864e5).toISOString().slice(0, 10)
    supabase.rpc('admin_sales_report', { p_granularity: g, p_from: from })
      .then(({ data, error }) => (error ? setErr(error.message) : setRows(data ?? [])))
  }, [g])

  const label = (p) => {
    const d = new Date(`${p}T00:00:00`)
    if (g === 'month') return d.toLocaleDateString(locale, { month: 'short', year: 'numeric' })
    const s = d.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
    return g === 'week' ? `${t('weekOf')} ${s}` : s
  }

  const orders = rows?.reduce((n, r) => n + Number(r.orders_count), 0) ?? 0
  const revenue = rows?.reduce((n, r) => n + Number(r.revenue), 0) ?? 0
  const max = Math.max(1, ...(rows ?? []).map((r) => Number(r.revenue)))
  const chrono = [...(rows ?? [])].reverse()

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {Object.keys(RANGES).map((k) => (
          <button key={k} onClick={() => setG(k)} aria-pressed={g === k}
            className={`rounded-full border px-4 py-1.5 text-sm ${g === k ? 'border-pine bg-pine text-oat' : 'border-pine/30'}`}>
            {t(k)}
          </button>
        ))}
        <span className="ml-2 text-sm text-pine/70">{t(RANGES[g][1])}</span>
      </div>
      {err && <p role="alert" className="mt-4 text-berry">{err}</p>}
      {!rows && !err && <p className="mt-6 text-pine/70">{t('loading')}</p>}

      {rows && (
        <>
          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            {[[t('ordersCount'), orders], [t('revenue'), money(revenue)], [t('avgOrder'), money(orders ? revenue / orders : 0)]].map(([k, v]) => (
              <div key={k} className="border-2 border-pine bg-cup p-4">
                <dt className="text-sm text-pine/70">{k}</dt>
                <dd className="font-display text-3xl tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>

          {!rows.length ? <p className="mt-8 text-pine/70">{t('noData')}</p> : (
            <>
              <div className="mt-8 flex h-48 items-end gap-1 border-b border-pine/30" role="img" aria-label={t('revenue')}>
                {chrono.map((r) => (
                  <div key={r.period_start} title={`${label(r.period_start)}: ${money(r.revenue)}`}
                    className="flex-1 bg-crema" style={{ height: `${Math.max(2, (Number(r.revenue) / max) * 100)}%` }} />
                ))}
              </div>
              <table className="mt-6 w-full text-left">
                <thead>
                  <tr className="border-b-2 border-pine text-sm">
                    <th className="py-2">{t('period')}</th>
                    <th className="py-2 text-right">{t('ordersCount')}</th>
                    <th className="py-2 text-right">{t('cancelledCount')}</th>
                    <th className="py-2 text-right">{t('revenue')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.period_start} className="border-b border-pine/15">
                      <td className="py-2">{label(r.period_start)}</td>
                      <td className="py-2 text-right tabular-nums">{r.orders_count}</td>
                      <td className="py-2 text-right tabular-nums">{r.cancelled_count}</td>
                      <td className="py-2 text-right tabular-nums">{money(r.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </div>
  )
}
