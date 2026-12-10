import { createContext, useContext } from 'react'

// The whole site is in French. Texts used by the dashboard live here.
const fr = {
  admin: 'Gestion', orders: 'Commandes', analytics: 'Statistiques', loading: 'Chargement…',
  fOpen: 'En cours', fDone: 'Livrées', fCancelled: 'Annulées', fAll: 'Toutes',
  noOrders: 'Aucune commande pour le moment.', customer: 'Client', phone: 'Téléphone', email: 'Email',
  address: 'Adresse de livraison', notes: 'Notes de livraison', items: 'Articles', delivery: 'Livraison',
  subtotal: 'Sous-total', total: 'Total', payment: 'Paiement', cash: 'Espèces à la livraison', online: 'En ligne',
  pending: 'Reçue', preparing: 'En préparation', out_for_delivery: 'En livraison', delivered: 'Livrée', cancelled: 'Annulée',
  day: 'Jour', week: 'Semaine', month: 'Mois', ordersCount: 'Commandes', revenue: 'Revenus',
  avgOrder: 'Panier moyen', period: 'Période', noData: 'Pas encore de données.', weekOf: 'Semaine du',
  cancelledCount: 'Annulées', last30: '30 derniers jours', last12w: '12 dernières semaines', last12m: '12 derniers mois',
  newOrder: 'nouvelle(s)', position: 'Position GPS', openMap: 'Ouvrir dans Google Maps',
}
const value = { lang: 'fr', locale: 'fr-FR', t: (k) => fr[k] ?? k }
const Ctx = createContext(value)
export const useLang = () => useContext(Ctx)
export const LangProvider = ({ children }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>
