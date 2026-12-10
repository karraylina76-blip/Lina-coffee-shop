export const NAME_RE = /^\p{L}+(?: \p{L}+)*$/u
export const PHONE_RE = /^\d{8}$/
export const nameError = (v) => (NAME_RE.test(v.trim()) ? '' : 'Le nom ne doit contenir que des lettres (sans chiffres ni caractères spéciaux).')
export const phoneError = (v) => (PHONE_RE.test(v) ? '' : 'Le numéro doit contenir exactement 8 chiffres.')
export const onlyLetters = (v) => v.replace(/[^\p{L} ]/gu, '').replace(/ {2,}/g, ' ')
export const onlyDigits = (v) => v.replace(/\D/g, '').slice(0, 8)
