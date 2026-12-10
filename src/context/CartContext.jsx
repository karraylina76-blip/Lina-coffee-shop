import { createContext, useContext, useEffect, useState } from 'react'

const Ctx = createContext(null)
export const useCart = () => useContext(Ctx)
const KEY = 'cart-v1'

// item: { type: 'article' | 'box' | 'custom_box', id, name, price, quantity }
// Prices here are for display only: the server recomputes them when the order is placed.
export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? [] } catch { return [] }
  })
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* ignore */ } }, [items])

  const same = (x, type, id) => x.type === type && x.id === id
  const add = (it) => setItems((cur) => {
    const found = cur.find((x) => same(x, it.type, it.id))
    if (!found) return [...cur, { ...it, quantity: 1 }]
    if (it.type === 'custom_box') return cur
    return cur.map((x) => (same(x, it.type, it.id) ? { ...x, quantity: Math.min(x.quantity + 1, 50) } : x))
  })
  const setQty = (type, id, q) => setItems((cur) =>
    q <= 0 ? cur.filter((x) => !same(x, type, id)) : cur.map((x) => (same(x, type, id) ? { ...x, quantity: Math.min(q, 50) } : x)))

  const value = {
    items, add, setQty,
    clear: () => setItems([]),
    count: items.reduce((n, x) => n + x.quantity, 0),
    subtotal: items.reduce((n, x) => n + Number(x.price) * x.quantity, 0),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
