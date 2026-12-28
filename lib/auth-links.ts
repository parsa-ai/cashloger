import { PASSWORD_RESET_PATH, safeReturnPath } from '@/lib/nav'

type AuthFlow = 'signup' | 'recovery' | 'oauth'

export function authCallbackUrl(origin: string, next: string, flow: AuthFlow) {
  const callback = new URL('/auth/callback', origin)
  callback.search = new URLSearchParams({ next: safeReturnPath(next), flow }).toString()
  return callback.href
}

export function authFailurePath(error: 'link' | 'oauth', next: string) {
  const query = new URLSearchParams({ error })
  const destination = safeReturnPath(next)
  if (destination !== '/' && destination !== PASSWORD_RESET_PATH) query.set('redirectTo', destination)
  return `/login?${query}`
}
