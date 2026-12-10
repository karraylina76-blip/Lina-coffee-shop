import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { friendly } from '../errors'

export default function Auth() {
  const nav = useNavigate()
  const from = useLocation().state?.from || '/'
  const [mode, setMode] = useState('signin')
  const [f, setF] = useState({ full_name: '', phone: '', email: '', password: '' })
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password })
      if (error) setMsg({ bad: true, text: friendly(error) })
      else nav(from)
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: f.email,
        password: f.password,
        options: { data: { full_name: f.full_name, phone: f.phone } },
      })
      if (error) setMsg({ bad: true, text: friendly(error) })
      else if (!data.session) setMsg({ text: 'Account created. Check your email to confirm it, then sign in.' })
      else nav(from)
    }
    setBusy(false)
  }

  const input = 'w-full rounded border border-pine/30 bg-cup px-3 py-2.5'
  return (
    <main className="mx-auto max-w-md px-5 py-14">
      <h1 className="font-display text-3xl">{mode === 'signin' ? 'Sign in to order' : 'Create your account'}</h1>
      <p className="mt-2 text-pine/70">You need an account to place an order and follow its delivery.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        {mode === 'signup' && (
          <>
            <label className="block text-sm font-medium">Full name
              <input required maxLength={100} className={input} value={f.full_name} onChange={set('full_name')} />
            </label>
            <label className="block text-sm font-medium">Phone number
              <input required type="tel" maxLength={30} pattern="[0-9+ .\-]{5,30}" title="Digits only, for example +000 00 000 000" className={input} value={f.phone} onChange={set('phone')} />
            </label>
          </>
        )}
        <label className="block text-sm font-medium">Email
          <input required type="email" className={input} value={f.email} onChange={set('email')} />
        </label>
        <label className="block text-sm font-medium">Password
          <input required type="password" minLength={8} className={input} value={f.password} onChange={set('password')} />
        </label>
        {msg && <p role="alert" className={msg.bad ? 'text-berry' : 'text-pine'}>{msg.text}</p>}
        <button disabled={busy} className="w-full rounded bg-pine py-3 font-medium text-oat disabled:opacity-60">
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </form>
      <button onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMsg(null) }}
              className="mt-5 text-sm underline">
        {mode === 'signin' ? 'New here? Create an account' : 'Already have an account? Sign in'}
      </button>
    </main>
  )
}
