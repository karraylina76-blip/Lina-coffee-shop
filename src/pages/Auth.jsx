import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { friendly } from '../errors'
import { nameError, phoneError, onlyLetters, onlyDigits } from '../validators'
import Field, { inputClass } from '../components/Field'
import LocationPicker from '../components/LocationPicker'

export default function Auth() {
  const nav = useNavigate()
  const from = useLocation().state?.from || '/'
  const [mode, setMode] = useState('signin')
  const [f, setF] = useState({ full_name: '', phone: '', email: '', password: '' })
  const [loc, setLoc] = useState(null)
  const [errs, setErrs] = useState({})
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const signup = mode === 'signup'
  const up = (k, clean = (v) => v) => (e) => { setF({ ...f, [k]: clean(e.target.value) }); setErrs({ ...errs, [k]: '' }) }

  const submit = async (e) => {
    e.preventDefault(); setMsg(null)
    const er = {
      email: /^\S+@\S+\.\S+$/.test(f.email) ? '' : 'Adresse email invalide.',
      password: signup ? (f.password.length >= 8 ? '' : 'Le mot de passe doit contenir au moins 8 caractères.') : (f.password ? '' : 'Saisissez votre mot de passe.'),
    }
    if (signup) { er.full_name = nameError(f.full_name); er.phone = phoneError(f.phone); er.loc = loc ? '' : 'Veuillez choisir votre position sur la carte.' }
    setErrs(er)
    if (Object.values(er).some(Boolean)) return
    setBusy(true)
    if (!signup) {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password })
      if (error) setMsg({ bad: true, text: friendly(error) }); else nav(from)
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: f.email, password: f.password,
        options: { data: { full_name: f.full_name.trim(), phone: f.phone, latitude: loc.lat, longitude: loc.lng } },
      })
      if (error) setMsg({ bad: true, text: friendly(error) })
      else if (!data.session) setMsg({ text: `Inscription presque terminée : un email de vérification a été envoyé à ${f.email}. Cliquez sur le lien qu’il contient pour activer votre compte, puis connectez-vous.` })
      else nav(from)
    }
    setBusy(false)
  }

  return (
    <main className="mx-auto max-w-md px-5 py-14">
      <h1 className="font-display text-3xl">{signup ? 'Inscription' : 'Connexion'}</h1>
      <p className="mt-2 text-pine/70">Un compte est nécessaire pour commander et suivre votre livraison.</p>
      <form noValidate onSubmit={submit} className="mt-8 space-y-4">
        {signup && (
          <>
            <Field label="Nom complet" error={errs.full_name}>
              <input className={inputClass} maxLength={100} autoComplete="name" value={f.full_name} onChange={up('full_name', onlyLetters)} placeholder="Lettres uniquement" />
            </Field>
            <Field label="Numéro de téléphone (8 chiffres)" error={errs.phone}>
              <input className={inputClass} inputMode="numeric" maxLength={8} autoComplete="tel-national" value={f.phone} onChange={up('phone', onlyDigits)} placeholder="XX XXX XXX" />
            </Field>
          </>
        )}
        <Field label="Adresse email" error={errs.email}>
          <input type="email" className={inputClass} autoComplete="email" value={f.email} onChange={up('email')} />
        </Field>
        <Field label="Mot de passe" error={errs.password}>
          <input type="password" className={inputClass} autoComplete={signup ? 'new-password' : 'current-password'} value={f.password} onChange={up('password')} placeholder={signup ? '8 caractères minimum' : ''} />
        </Field>
        {signup && (
          <Field label="Ma position de livraison (Google Maps)" error={errs.loc}>
            <LocationPicker value={loc} onChange={(v) => { setLoc(v); setErrs({ ...errs, loc: '' }) }} />
          </Field>
        )}
        {msg && <p role="alert" className={msg.bad ? 'text-berry' : 'text-pine'}>{msg.text}</p>}
        <button disabled={busy} className="w-full rounded bg-pine py-3 font-medium text-oat disabled:opacity-60">
          {busy ? 'Veuillez patienter…' : signup ? 'Créer mon compte' : 'Se connecter'}
        </button>
      </form>
      <button onClick={() => { setMode(signup ? 'signin' : 'signup'); setMsg(null); setErrs({}) }} className="mt-5 text-sm underline">
        {signup ? 'Déjà un compte ? Se connecter' : 'Pas encore de compte ? S’inscrire'}
      </button>
    </main>
  )
}
