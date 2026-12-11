import { createContext, useCallback, useContext, useState } from 'react'

const Ctx = createContext(() => {})
export const useToast = () => useContext(Ctx) // toast('Message', 'success' | 'info')

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const drop = (id) => setItems((l) => l.filter((t) => t.id !== id))
  const toast = useCallback((text, kind = 'info') => {
    const id = crypto.randomUUID()
    setItems((l) => [...l.slice(-2), { id, text, kind }])
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 6000)
  }, [])
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="toast" data-kind={t.kind}>
            <span>{t.text}</span>
            <button onClick={() => drop(t.id)} aria-label="Fermer la notification">×</button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
