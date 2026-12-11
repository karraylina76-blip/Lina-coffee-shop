import { useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { STATUS_LABEL } from '../orderStatus'

// Shows a notification, on any page, when the shop changes the status of one of your orders.
export default function OrderNotifier() {
  const { user } = useAuth()
  const toast = useToast()
  const uid = user?.id

  useEffect(() => {
    if (!uid) return
    const last = {}
    supabase.from('orders').select('id, status').then(({ data }) => (data ?? []).forEach((o) => { last[o.id] = o.status }))
    const ch = supabase.channel(`my-order-status-${uid}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `user_id=eq.${uid}` }, ({ new: o }) => {
        if (last[o.id] && last[o.id] !== o.status) toast(`Commande n° ${o.order_number} : ${STATUS_LABEL[o.status] ?? o.status}`, 'success')
        last[o.id] = o.status
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [uid, toast])
  return null
}
