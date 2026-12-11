import { formatDT } from './useMoney'

// Turns raw backend errors into short French messages.
const AUTH = {
  over_email_send_rate_limit: "Trop d'emails envoyés. Patientez quelques minutes puis réessayez.",
  over_request_rate_limit: 'Trop de tentatives. Patientez un instant puis réessayez.',
  invalid_credentials: 'Email ou mot de passe incorrect.',
  user_already_exists: 'Un compte existe déjà avec cet email. Essayez de vous connecter.',
  weak_password: 'Mot de passe trop faible : 8 caractères minimum, avec lettres et chiffres.',
  email_not_confirmed: "Veuillez d'abord confirmer votre email, puis vous connecter.",
  signup_disabled: "Les inscriptions sont fermées pour le moment.",
}

const DB = [
  [/Authentication required/, 'Veuillez vous connecter.'],
  [/account is suspended/, 'Votre compte est suspendu. Contactez la boutique.'],
  [/not accepting orders/, 'La boutique ne prend pas de commandes pour le moment.'],
  [/at least one item/, 'La commande doit contenir au moins un article.'],
  [/no longer available|not available any more/, "Un article de votre commande n'est plus disponible."],
  [/at least (\d+) items/, (m) => `Votre coffret doit contenir au moins ${m[1]} articles.`],
  [/Minimum order amount is ([\d.]+)/, (m) => `Commande minimum : ${formatDT(m[1])}.`],
  [/holds at most (\d+)/, (m) => `Ce coffret contient au maximum ${m[1]} articles.`],
  [/not allowed in a/, "Cet article n'est pas autorisé dans ce coffret."],
  [/already (been )?ordered/, 'Ce coffret a déjà été commandé.'],
  [/5 orders waiting/, 'Vous avez déjà 5 commandes en attente.'],
  [/Too many orders/, 'Trop de commandes en peu de temps. Réessayez plus tard.'],
  [/too many unfinished/, 'Trop de coffrets non terminés. Supprimez-en quelques-uns.'],
  [/up to 10 addresses/, 'Vous pouvez enregistrer 10 adresses au maximum.'],
  [/can be edited/, 'Cette commande ne peut plus être modifiée : elle est déjà en préparation ou terminée.'],
  [/pending orders can be cancelled/, 'Seules vos commandes en attente peuvent être annulées.'],
  [/can no longer change status/, 'Cette commande est terminée : son statut ne peut plus changer.'],
  [/required/, 'Le nom, le téléphone et l’adresse sont obligatoires.'],
]

export function friendly(err) {
  if (!err) return ''
  if (AUTH[err.code]) return AUTH[err.code]
  if (err.message === 'email rate limit exceeded') return AUTH.over_email_send_rate_limit
  if (err.code === 'P0001') {
    for (const [re, out] of DB) {
      const m = err.message.match(re)
      if (m) return typeof out === 'function' ? out(m) : out
    }
  }
  if (err.code === '23514') return 'Vérifiez vos informations : un champ est trop long ou invalide.'
  if (err.code === '23503') return 'Suppression impossible : cet élément est encore utilisé ailleurs.'
  if (err.code === '42501') return "Action non autorisée."
  console.error(err)
  return 'Une erreur est survenue. Veuillez réessayer.'
}
