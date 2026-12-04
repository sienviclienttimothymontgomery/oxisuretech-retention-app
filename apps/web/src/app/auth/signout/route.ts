import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const supabase = await createClient()

  await supabase.auth.signOut()

  // Build the public-facing origin from forwarded headers (Firebase Hosting → Cloud Run)
  // Default to http on localhost so local sign-out doesn't redirect to https://localhost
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

  return NextResponse.redirect(`${publicOrigin}/web/start`, { status: 302 })
}
