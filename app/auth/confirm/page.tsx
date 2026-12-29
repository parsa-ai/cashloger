import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { Button } from '@/components/ui/button'
import { authFailurePath } from '@/lib/auth-links'
import { PASSWORD_RESET_PATH, safeReturnPath } from '@/lib/nav'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { referrer: 'no-referrer' }

type SearchParams = Record<string, string | string[] | undefined>

export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { token_hash: tokenHash, type, redirect_to: redirectTo } = await searchParams
  const recovery = type === 'recovery'
  const callback = typeof redirectTo === 'string' && URL.canParse(redirectTo) ? new URL(redirectTo) : null
  const returnPath = callback?.pathname === '/auth/callback' ? callback.searchParams.get('next') : null
  const next = recovery ? PASSWORD_RESET_PATH : safeReturnPath(returnPath)
  const failure = authFailurePath('link', next)

  if (typeof tokenHash !== 'string' || !tokenHash || (type !== 'signup' && !recovery)) {
    redirect(failure)
  }

  const confirm = async () => {
    'use server'

    const supabase = await createClient()
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: recovery ? 'recovery' : 'signup',
    })
    if (error || !data.session) redirect(failure)
    redirect(next)
  }

  return (
    <main className="flex min-h-app items-center justify-center px-4 py-8">
      <form action={confirm} className="w-full max-w-sm space-y-5 text-center">
        <h1 className="text-[24px] font-bold">{recovery ? 'بازیابی رمز عبور' : 'تأیید ایمیل'}</h1>
        <p className="text-[15px] leading-7 text-muted-foreground">
          {recovery ? 'ادامه بده تا رمز جدیدت رو وارد کنی.' : 'ایمیلت رو تأیید کن تا وارد کش لاگر بشی.'}
        </p>
        <Button type="submit" size="lg" className="w-full">
          {recovery ? 'ادامه به تغییر رمز' : 'تأیید ایمیل و ورود'}
        </Button>
      </form>
    </main>
  )
}
