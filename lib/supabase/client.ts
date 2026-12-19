'use client'

import { createBrowserClient } from '@supabase/ssr'
import { createClient as createSupabaseClient, type Session } from '@supabase/supabase-js'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  )
}

// Keep every request in a sync cycle tied to the same authenticated account.
export function createSessionClient(session: Session) {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { accessToken: async () => session.access_token }
  )
}
