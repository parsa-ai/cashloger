import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { ACCOUNT_PATH, isAppView, safeReturnPath } from '@/lib/nav'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Do not run code between createServerClient and supabase.auth.getUser()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Session cookies and authenticated responses must never be shared by an HTTP cache.
  supabaseResponse.headers.set('Cache-Control', 'private, no-store')
  const redirect = (url: URL) => {
    const response = NextResponse.redirect(url)
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie))
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }

  const { pathname, search, origin } = request.nextUrl

  if (!user && (pathname === ACCOUNT_PATH || pathname.startsWith(`${ACCOUNT_PATH}/`))) {
    const login = new URL('/login', origin)
    login.searchParams.set('redirectTo', pathname + search)
    return redirect(login)
  }

  const loginError = request.nextUrl.searchParams.get('error')
  if (user && pathname === '/login' && loginError !== 'link' && loginError !== 'oauth') {
    const destination = new URL(safeReturnPath(request.nextUrl.searchParams.get('redirectTo')), origin)
    return redirect(isAppView(destination.pathname) ? destination : new URL('/', origin))
  }

  return supabaseResponse
}
