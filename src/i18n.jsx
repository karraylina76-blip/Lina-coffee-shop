import { createContext, useContext, useEffect, useState } from 'react'

// Add new texts here. Keys used with t('key').
const dict = {
  fr: {
    admin: 'Gestion', orders: 'Commandes', analytics: 'Statistiques', loading: 'Chargement…',
    fOpen: 'En cours', fDone: 'Livrées', fCancelled: 'Annulées', fAll: 'Toutes',
    noOrders: 'Aucune commande pour le moment.', customer: 'Client', phone: 'Téléphone', email: 'Email',
    address: 'Adresse de livraison', notes: 'Notes de livraison', items: 'Articles', delivery: 'Livraison',
    subtotal: 'Sous-total', total: 'Total', payment: 'Paiement', cash: 'Espèces à la livraison', online: 'En ligne',
    pending: 'Reçue', preparing: 'En préparation', out_for_delivery: 'En livraison', delivered: 'Livrée', cancelled: 'Annulée',
    day: 'Jour', week: 'Semaine', month: 'Mois', ordersCount: 'Commandes', revenue: 'Revenus',
    avgOrder: 'Panier moyen', period: 'Période', noData: 'Pas encore de données.', weekOf: 'Semaine du',
    cancelledCount: 'Annulées', last30: '30 derniers jours', last12w: '12 dernières semaines', last12m: '12 derniers mois',
    newOrder: 'nouvelle(s)',
  },
  en: {
    admin: 'Admin', orders: 'Orders', analytics: 'Analytics', loading: 'Loading…',
    fOpen: 'Open', fDone: 'Delivered', fCancelled: 'Cancelled', fAll: 'All',
    noOrders: 'No orders yet.', customer: 'Customer', phone: 'Phone', email: 'Email',
    address: 'Delivery address', notes: 'Delivery notes', items: 'Items', delivery: 'Delivery',
    subtotal: 'Subtotal', total: 'Total', payment: 'Payment', cash: 'Cash on delivery', online: 'Online',
    pending: 'Received', preparing: 'Preparing', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled',
    day: 'Day', week: 'Week', month: 'Month', ordersCount: 'Orders', revenue: 'Revenue',
    avgOrder: 'Average order', period: 'Period', noData: 'No data yet.', weekOf: 'Week of',
    cancelledCount: 'Cancelled', last30: 'Last 30 days', last12w: 'Last 12 weeks', last12m: 'Last 12 months',
    newOrder: 'new',
  },
}

const Ctx = createContext(null)
export const useLang = () => useContext(Ctx)

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || 'fr')
  useEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.setItem('lang', lang) } catch { /* ignore */ }
  }, [lang])
  const t = (k) => dict[lang][k] ?? dict.en[k] ?? k
  return <Ctx.Provider value={{ lang, setLang, t, locale: lang === 'fr' ? 'fr-FR' : 'en-GB' }}>{children}</Ctx.Provider>
}
