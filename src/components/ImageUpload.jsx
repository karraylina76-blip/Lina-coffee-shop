import { useState } from 'react'
import { supabase } from '../supabaseClient'

// Uploads a photo to the public "site-media" bucket and returns its URL.
export default function ImageUpload({ value, onChange, folder = 'images', label = 'Photo' }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErr('')
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setErr('Formats acceptés : JPG, PNG ou WebP.')
    if (file.size > 5 * 1024 * 1024) return setErr('Image trop lourde (5 Mo maximum).')
    setBusy(true)
    const path = `${folder}/${crypto.randomUUID()}.${file.type.split('/')[1].replace('jpeg', 'jpg')}`
    const { error } = await supabase.storage.from('site-media').upload(path, file, { contentType: file.type, cacheControl: '31536000' })
    setBusy(false)
    if (error) return setErr("Envoi impossible. Vérifiez que le script migration_v3.sql a bien été exécuté.")
    onChange(supabase.storage.from('site-media').getPublicUrl(path).data.publicUrl)
  }

  return (
    <div className="text-sm">
      <span className="font-medium">{label}</span>
      {value && <img src={value} alt="" className="mt-1 h-24 w-full max-w-xs rounded object-cover" />}
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={busy} />
        {value && <button type="button" onClick={() => onChange('')} className="underline">Retirer la photo</button>}
      </div>
      {busy && <p>Envoi en cours…</p>}
      {err && <p role="alert" className="text-berry">{err}</p>}
    </div>
  )
}
