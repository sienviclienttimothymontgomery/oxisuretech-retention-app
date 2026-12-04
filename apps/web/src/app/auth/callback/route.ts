import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { headers } from 'next/headers'
import type { EmailOtpType } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return '/web/dashboard'
  }
  return rawNext
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = getSafeNextPath(searchParams.get('next'))

  // Build the public-facing origin from forwarded headers (Firebase Hosting → Cloud Run)
  // Default to http on localhost so local OAuth / magic links don't redirect to https://localhost
  const headersList = await headers()
  const forwardedHost = headersList.get('x-forwarded-host') || headersList.get('host') || ''
  const isLocalHost =
    forwardedHost.startsWith('localhost') ||
    forwardedHost.startsWith('127.0.0.1') ||
    forwardedHost.startsWith('0.0.0.0')
  const forwardedProto =
    headersList.get('x-forwarded-proto') || (isLocalHost ? 'http' : 'https')
  const publicOrigin = forwardedHost
    ? `${forwardedProto}://${forwardedHost}`
    : new URL(request.url).origin

  const supabase = await createClient()

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${publicOrigin}${next}`)
    }
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    })
    if (!error) {
      return NextResponse.redirect(`${publicOrigin}${next}`)
    }
  }

  return NextResponse.redirect(`${publicOrigin}/auth/auth-code-error`)
}
