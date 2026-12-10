// Turns raw backend errors into short, safe messages for users.
const AUTH = {
  over_email_send_rate_limit: 'Too many emails were sent. Please wait a few minutes and try again.',
  over_request_rate_limit: 'Too many attempts. Please wait a moment and try again.',
  invalid_credentials: 'Wrong email or password.',
  user_already_exists: 'An account with this email already exists. Try signing in.',
  weak_password: 'Password too weak. Use at least 8 characters with letters and numbers.',
  email_not_confirmed: 'Please confirm your email first, then sign in.',
  signup_disabled: 'Sign-ups are currently closed.',
}

export function friendly(err) {
  if (!err) return ''
  if (AUTH[err.code]) return AUTH[err.code]
  if (err.message === 'email rate limit exceeded') return AUTH.over_email_send_rate_limit
  if (err.code === 'P0001') return err.message // our own business rules, written for customers
  if (err.code === '23514') return 'Please check your details: a field is too long or not valid.'
  if (err.code === '42501') return 'You are not allowed to do this.'
  console.error(err) // technical detail stays in the console, not on screen
  return 'Something went wrong. Please try again.'
}
