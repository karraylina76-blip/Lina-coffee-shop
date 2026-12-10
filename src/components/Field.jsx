export const inputClass = 'mt-1 w-full rounded border border-pine/30 bg-cup px-3 py-2.5'

export default function Field({ label, error, children }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
      {error && <span role="alert" className="mt-1 block font-normal text-berry">{error}</span>}
    </label>
  )
}
