import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const SFAX = [34.7406, 10.7603]

// Click the map (or use "Ma position") to choose an exact point. value/onChange use { lat, lng }.
export default function LocationPicker({ value, onChange }) {
  const el = useRef(null)
  const map = useRef(null)
  const marker = useRef(null)
  const [note, setNote] = useState('')

  const put = (lat, lng, notify = true) => {
    if (marker.current) marker.current.setLatLng([lat, lng])
    else marker.current = L.circleMarker([lat, lng], { radius: 10, color: '#17302a', fillColor: '#d9a441', fillOpacity: 1 }).addTo(map.current)
    if (notify) onChange({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) })
  }

  useEffect(() => {
    const m = L.map(el.current).setView(value ? [value.lat, value.lng] : SFAX, value ? 17 : 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m)
    map.current = m
    if (value) put(value.lat, value.lng, false)
    m.on('click', (e) => put(e.latlng.lat, e.latlng.lng))
    return () => { m.remove(); marker.current = null }
  }, [])

  useEffect(() => { // value changed from outside (saved address, profile)
    if (!map.current || !value) return
    const cur = marker.current?.getLatLng()
    if (cur && Math.abs(cur.lat - value.lat) < 1e-6 && Math.abs(cur.lng - value.lng) < 1e-6) return
    put(value.lat, value.lng, false)
    map.current.setView([value.lat, value.lng], 17)
  }, [value?.lat, value?.lng])

  const locate = () => {
    setNote('')
    if (!navigator.geolocation) return setNote("La géolocalisation n'est pas disponible sur cet appareil.")
    navigator.geolocation.getCurrentPosition(
      (p) => { put(p.coords.latitude, p.coords.longitude); map.current.setView([p.coords.latitude, p.coords.longitude], 17) },
      () => setNote("Position refusée ou indisponible. Cliquez directement sur la carte."),
    )
  }

  return (
    <div>
      <div ref={el} className="mt-1 h-64 w-full border-2 border-pine" />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={locate} className="rounded border border-pine/40 px-3 py-1.5">Utiliser ma position</button>
        {value
          ? <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${value.lat},${value.lng}`}>Voir ma position sur Google Maps</a>
          : <span className="text-pine/70">Cliquez sur la carte pour placer votre position exacte.</span>}
      </div>
      {note && <p className="mt-1 text-sm text-berry">{note}</p>}
    </div>
  )
}
