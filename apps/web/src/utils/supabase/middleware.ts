import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  const isPrefetch = request.headers.get('x-middleware-prefetch') === '1'
  const path = request.nextUrl.pathname
  
  if (!isPrefetch) {
    console.log(`[Middleware] 🌐 Request for: ${path} (Method: ${request.method})`)
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        name: '__session',
      },
      cookieEncoding: 'raw',
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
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

  // refresh session if expired
  let user = null
  try {
    const { data } = await supabase.auth.getUser()
    user = data.user
  } catch (err) {
    console.warn('[Middleware] Supabase auth lookup failed:', err)
  }

  // Forward stray OAuth/PKCE ?code= landed on root to /auth/callback
  if (path === '/' && request.nextUrl.searchParams.has('code')) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/callback'
    if (!url.searchParams.has('next')) {
      url.searchParams.set('next', '/web/dashboard')
    }
    return NextResponse.redirect(url)
  }

  // Handle Magic Link error redirects from Supabase
  if (request.nextUrl.searchParams.has('error')) {
    const errorCode = request.nextUrl.searchParams.get('error_code');
    const errorDesc = request.nextUrl.searchParams.get('error_description');
    
    if (errorCode === 'otp_expired' || errorDesc?.includes('invalid')) {
      const url = request.nextUrl.clone();
      url.pathname = '/auth/auth-code-error';
      url.search = ''; // Clear search params
      return NextResponse.redirect(url);
    }
  }

  // ROUTE PROTECTION LOGIC
  const isAppDashboard = request.nextUrl.pathname.startsWith('/app/dashboard')
  const isAppOnboarding = request.nextUrl.pathname.startsWith('/app/user-type') ||
                          request.nextUrl.pathname.startsWith('/app/confirm-product') ||
                          request.nextUrl.pathname.startsWith('/app/quantity') ||
                          request.nextUrl.pathname.startsWith('/app/notifications')

  const isWebDashboard = request.nextUrl.pathname.startsWith('/web/dashboard')
  const isWebSettings = request.nextUrl.pathname.startsWith('/web/settings')
  const isWebAdmin = request.nextUrl.pathname.startsWith('/web/admin')
  const isWebOnboarding = request.nextUrl.pathname.startsWith('/web/onboarding')
  const isWebStart = request.nextUrl.pathname === '/web/start'
  const isWebEmail = request.nextUrl.pathname === '/web/check-email'

  if (!user && (isAppDashboard || isAppOnboarding)) {
    // protect app routes
    const url = request.nextUrl.clone()
    url.pathname = '/app/login'
    return NextResponse.redirect(url)
  }

  if (!user && (isWebDashboard || isWebSettings || isWebAdmin || isWebOnboarding)) {
    // protect web routes
    const url = request.nextUrl.clone()
    url.pathname = '/web/start'
    return NextResponse.redirect(url)
  }

  const isStarterRoute = request.nextUrl.pathname === '/' ||
                         request.nextUrl.pathname === '/app/welcome' ||
                         request.nextUrl.pathname === '/app/login' ||
                         isWebStart ||
                         isWebEmail

  // Root redirection for authenticated users trying to access starter pages
  if (user && isStarterRoute) {
    const url = request.nextUrl.clone()
    const nextParam = request.nextUrl.searchParams.get('next')
    if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
      const [nextPath, nextQuery] = nextParam.split('?')
      url.pathname = nextPath
      url.search = nextQuery ? `?${nextQuery}` : ''
      return NextResponse.redirect(url)
    }

    // Route based on which starter page they're on, not profile path_type
    // This allows mobile-registered users to also access the web dashboard
    if (isWebStart || isWebEmail || request.nextUrl.pathname === '/') {
      url.pathname = '/web/dashboard'
    } else {
      url.pathname = '/app/dashboard'
    }
    url.search = ''
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
