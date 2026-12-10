import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

let cached
export function useMoney() {
  const [cur, setCur] = useState(cached ?? 'EUR')
  useEffect(() => {
    if (cached) return
    supabase.from('store_settings').select('currency').eq('id', 1).maybeSingle()
      .then(({ data }) => { if (data) { cached = data.currency; setCur(cached) } })
  }, [])
  return (n) => new Intl.NumberFormat(undefined, { style: 'currency', currency: cur }).format(n)
}
