export const DEFAULT_THEME = {
  color_primary: '#17302a', color_secondary: '#efe8d8', color_text: '#17302a',
  color_button: '#d9a441', color_surface: '#fbf9f3',
}

// Applies the colors / background chosen in the dashboard to the whole site.
export function applyTheme(t) {
  const th = { ...DEFAULT_THEME }
  for (const k of Object.keys(DEFAULT_THEME)) if (t?.[k]) th[k] = t[k]
  const s = document.documentElement.style
  s.setProperty('--color-pine', th.color_primary)
  s.setProperty('--color-oat', th.color_secondary)
  s.setProperty('--color-ink', th.color_text)
  s.setProperty('--color-crema', th.color_button)
  s.setProperty('--color-cup', th.color_surface)
  const bg = t?.background_image_url
  s.setProperty('--page-bg-image', bg ? `url("${String(bg).replace(/"/g, '%22')}")` : 'none')
}
