import LoginForm from '@/components/login-form'
import Link from 'next/link'
import { Clock, Bell, PackageCheck, Shield } from 'lucide-react'

async function getEnabledOAuthProviders() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return { google: true, apple: false }
  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      next: { revalidate: 60 },
    })
    if (!res.ok) return { google: true, apple: false }
    const data = await res.json()
    return {
      google: Boolean(data?.external?.google),
      apple: Boolean(data?.external?.apple),
    }
  } catch {
    return { google: true, apple: false }
  }
}

export default async function WebStart({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>
}) {
  const [resolved, enabledProviders] = await Promise.all([
    searchParams,
    getEnabledOAuthProviders(),
  ])
  const initialMode = resolved.mode === 'signup' ? 'signup' : 'signin'
  const nextPath = resolved.next

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* ── Left: Hero / Branding Panel ── */}
      <div className="relative lg:w-[55%] bg-gradient-to-br from-[#0B1120] via-[#152244] to-[#0f172a] text-white overflow-hidden">
        <div className="absolute top-20 -left-20 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/3 right-1/4 w-48 h-48 bg-indigo-400/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col justify-center min-h-full px-8 py-12 lg:px-16 xl:px-20">
          <div className="mb-10">
            <Link href="/" className="text-2xl font-bold tracking-tight text-white hover:opacity-90">
              OxiSure<span className="text-sky-400">Tech</span> Solutions
            </Link>
          </div>

          <div className="mb-10">
            <h1 className="text-3xl lg:text-4xl xl:text-5xl font-extrabold leading-[1.15] mb-5 tracking-tight text-white">
              Your Tubing.
              <br />
              Always Fresh.
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-blue-300">
                Never Forgotten.
              </span>
            </h1>
            <p className="text-base lg:text-lg max-w-lg leading-relaxed text-white/80">
              Track your oxygen tubing replacement schedule and reorder at the right time
              — automatically.
            </p>
          </div>

          <div className="space-y-3.5">
            {[
              { icon: Clock, text: 'Know exactly when to replace your tubing' },
              { icon: Bell, text: 'Get reminders before you run low' },
              { icon: PackageCheck, text: 'Reorder in one tap with exclusive savings' },
              { icon: Shield, text: 'Trusted by oxygen therapy users and caregivers' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-sm flex items-center justify-center border border-white/15 shrink-0">
                  <item.icon size={18} className="text-cyan-300" />
                </div>
                <span className="text-sm font-semibold text-white">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right: Login Panel ── */}
      <div className="flex-1 flex items-center justify-center bg-white px-6 py-12 lg:px-12 xl:px-16">
        <div className="w-full max-w-[420px]">
          <div className="flex items-center gap-2.5 mb-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-icon.png" alt="OxiSureTech Solutions" className="h-8 w-8 object-contain" />
            <span className="text-xs font-bold text-[#0284C7] uppercase tracking-[0.15em]">
              OxiSureTech Solutions
            </span>
          </div>

          <LoginForm
            type="web"
            initialMode={initialMode}
            redirectTo={nextPath}
            showHeader
            enabledProviders={enabledProviders}
          />

          <div className="mt-8 pt-6 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-center text-sm">
              <Link
                href="/"
                className="text-[#64748B] hover:text-[#1B365D] transition-colors font-medium"
              >
                ← Back to home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
