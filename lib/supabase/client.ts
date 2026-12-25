'use client'

import { combineChunks, createBrowserClient, parseCookieHeader, stringFromBase64URL } from '@supabase/ssr'
import { createClient as createSupabaseClient, type Session } from '@supabase/supabase-js'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  )
}

// Read the current browser account for local snapshots, without refreshing its token.
export async function readOfflineAccount() {
  const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]
  const cookies = new Map(parseCookieHeader(document.cookie).map(({ name, value }) => [name, value]))
  const value = await combineChunks(`sb-${project}-auth-token`, (name) => cookies.get(name))
  if (!value) return null

  try {
    const saved: { access_token?: unknown; refresh_token?: unknown; user?: { id?: unknown; email?: unknown } } | null
      = JSON.parse(value.startsWith('base64-') ? stringFromBase64URL(value.slice('base64-'.length)) : value)
    if (typeof saved?.access_token !== 'string' || typeof saved?.refresh_token !== 'string') return null
    const user = saved.user
    if (typeof user?.id !== 'string' || !user.id) return null
    return { id: user.id, email: typeof user.email === 'string' ? user.email : null }
  } catch {
    return null
  }
}

// Keep every request in a sync cycle tied to the same authenticated account.
export function createSessionClient(session: Session) {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { accessToken: async () => session.access_token }
  )
}
