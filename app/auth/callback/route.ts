import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { authFailurePath } from '@/lib/auth-links'
import { PASSWORD_RESET_PATH, safeReturnPath } from '@/lib/nav'
import { createClient } from '@/lib/supabase/server'

// لینک‌های ایمیل (تأیید ثبت‌نام و بازنشانی رمز) و ورود با گوگل با یک code به اینجا برمی‌گردند؛
// code با نشست کاربر عوض می‌شود و کاربر به مقصد اصلی می‌رود
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get('code')
  const flow = searchParams.get('flow')
  const next = flow === 'recovery' ? PASSWORD_RESET_PATH : safeReturnPath(searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) redirect(next)
  }

  const emailError = ['otp_expired', 'otp_disabled'].includes(searchParams.get('error_code') ?? '')
  const legacyOAuthError = !flow && next !== PASSWORD_RESET_PATH && !emailError && searchParams.has('error')
  redirect(authFailurePath(flow === 'oauth' || legacyOAuthError ? 'oauth' : 'link', next))
}
