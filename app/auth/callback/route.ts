import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { safeReturnPath } from '@/lib/nav'
import { createClient } from '@/lib/supabase/server'

// لینک‌های ایمیل (تأیید ثبت‌نام و بازنشانی رمز) و ورود با گوگل با یک code به اینجا برمی‌گردند؛
// code با نشست کاربر عوض می‌شود و کاربر به مقصد اصلی می‌رود
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get('code')
  const next = safeReturnPath(searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) redirect(next)
  }

  // خطای گوگل (مثلاً لغو ورود) به‌صورت error در آدرس برمی‌گردد
  const failure = searchParams.has('error') ? 'oauth' : 'link'
  const login = new URLSearchParams({ error: failure })
  if (next !== '/') login.set('redirectTo', next)
  redirect(`/login?${login}`)
}
