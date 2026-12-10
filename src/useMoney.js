// Every price on the site is shown in Tunisian dinars, e.g. "12,500 DT".
export const formatDT = (n) =>
  new Intl.NumberFormat('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Number(n) || 0) + ' DT'

export const useMoney = () => formatDT
