import { useState } from 'react'

export const inp = 'mt-1 w-full rounded border border-pine/30 bg-white px-3 py-2'
export const btn = 'rounded bg-pine px-4 py-2 font-medium text-oat disabled:opacity-50'
export const btn2 = 'rounded border border-pine/40 px-4 py-2'
export const danger = 'rounded border border-berry px-4 py-2 text-berry'
export const slugify = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  + '-' + Math.random().toString(36).slice(2, 6)

export function useFlash() {
  const [msg, setMsg] = useState(null)
  return [msg, (text, bad = false) => setMsg({ text, bad })]
}
export const Flash = ({ msg }) => (msg ? <p role="status" className={`mt-3 font-medium ${msg.bad ? 'text-berry' : ''}`}>{msg.text}</p> : null)
export const Lbl = ({ t, children }) => <label className="block text-sm font-medium">{t}{children}</label>
