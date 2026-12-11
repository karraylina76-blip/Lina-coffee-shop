import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { friendly } from '../../errors'
import ImageUpload from '../../components/ImageUpload'
import { DEFAULT_THEME, applyTheme } from '../../theme'
import { btn, btn2, useFlash, Flash } from './ui'

const COLORS = [['color_primary', 'Couleur principale (en-tête, titres)'], ['color_secondary', 'Fond des pages'], ['color_text', 'Texte'],
  ['color_button', 'Boutons et accents'], ['color_surface', 'Cartes et zones claires']]

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

export default function Appearance() {
  const [d, setD] = useState(null)
  const [msg, flash] = useFlash()

  useEffect(() => {
    supabase.from('site_theme').select('*').eq('id', 1).maybeSingle().then(({ data }) => setD({ ...DEFAULT_THEME, ...Object.fromEntries(Object.entries(data ?? {}).filter(([, v]) => v)) }))
  }, [])
  if (!d) return <p>Chargement…</p>

  const change = (patch) => { const n = { ...d, ...patch }; setD(n); applyTheme(n) } // live preview
  const checks = [
    ['le texte sur le fond des pages', contrast(d.color_text, d.color_secondary)],
    ['le texte clair sur l’en-tête', contrast(d.color_secondary, d.color_primary)],
    ['le texte des boutons d’accent', contrast(d.color_primary, d.color_button)],
  ].filter(([, r]) => r < 4.5)

  const save = async () => {
    const { error } = await supabase.from('site_theme').upsert({ id: 1, ...d })
    error ? flash(friendly(error), true) : flash('Apparence enregistrée. Elle est visible par tous les visiteurs.')
  }

  return (
    <div>
      <Flash msg={msg} />
      <p className="text-sm text-pine/70">Les changements s’affichent tout de suite sur cette page. Ils ne sont visibles par les clients qu’après « Enregistrer ».</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {COLORS.map(([k, label]) => (
          <label key={k} className="flex items-center gap-3 text-sm font-medium">
            <input type="color" value={d[k]} onChange={(e) => change({ [k]: e.target.value })} className="h-10 w-14 cursor-pointer" />
            <span>{label}<span className="block font-normal text-pine/60">{d[k]}</span></span>
          </label>
        ))}
      </div>
      {checks.length > 0 && (
        <p role="alert" className="mt-4 text-berry">Attention, contraste faible pour : {checks.map(([l]) => l).join(' ; ')}. Le texte risque d’être difficile à lire.</p>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <ImageUpload label="Photo de la bannière (accueil)" value={d.banner_image_url} folder="banniere" onChange={(u) => change({ banner_image_url: u || null })} />
        <ImageUpload label="Image de fond du site" value={d.background_image_url} folder="fond" onChange={(u) => change({ background_image_url: u || null })} />
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button className={btn} onClick={save}>Enregistrer</button>
        <button className={btn2} onClick={() => change({ ...DEFAULT_THEME })}>Rétablir les couleurs d’origine</button>
      </div>
    </div>
  )
}
