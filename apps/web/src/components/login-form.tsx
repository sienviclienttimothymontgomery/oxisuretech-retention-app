'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import Button from '@/components/ui/Button'
import InputField from '@/components/ui/InputField'
import { trackEvent } from '@/utils/ga'

interface LoginFormProps {
  type: 'app' | 'web'
  redirectTo?: string
  initialMode?: 'signin' | 'signup'
  showHeader?: boolean
  enabledProviders?: {
    google?: boolean
    apple?: boolean
  }
}

export default function LoginForm({
  type,
  redirectTo,
  initialMode = 'signin',
  showHeader = false,
  enabledProviders = { google: true, apple: false },
}: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [webMode, setWebMode] = useState<'password' | 'magic'>('password')
  const [formMode, setFormMode] = useState<'signin' | 'signup'>(initialMode)
  const supabase = createClient()
  const router = useRouter()

  const safeRedirect =
    redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')
      ? redirectTo
      : undefined
  const destination =
    safeRedirect ?? (type === 'web' ? '/web/dashboard' : '/app/dashboard')

  const handleOAuthLogin = async (provider: 'google' | 'apple') => {
    setLoading(true)
    setError(null)
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination)}`,
        },
      })
      if (error) {
        const providerName = provider === 'google' ? 'Google' : 'Apple'
        setError(
          error.message.toLowerCase().includes('not enabled') ||
            error.message.toLowerCase().includes('unsupported provider')
            ? `${providerName} sign-in is not enabled on the website yet. If you signed up with ${providerName} in the mobile app, please continue using the mobile app or sign in via Magic Link.`
            : error.message
        )
      } else {
        trackEvent('login', { method: provider })
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to start social sign-in.')
    }
    setLoading(false)
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setError('Please enter your email address.')
      return
    }
    setLoading(true)
    setError(null)
    setMessage(null)

    if (type === 'web' && webMode === 'magic') {
      let sent = false
      try {
        const { error, data } = await supabase.functions.invoke('send-magic-link', {
          body: {
            email: trimmedEmail,
            redirectTo: `${window.location.origin}/auth/verify-hash?next=${encodeURIComponent(destination)}`,
          },
        })
        if (error) throw error
        if (data?.error) throw new Error(data.error)
        sent = true
      } catch (err: unknown) {
        console.warn('Edge Function failed:', err instanceof Error ? err.message : err)
      }

      if (!sent) {
        try {
          const { error: otpError } = await supabase.auth.signInWithOtp({
            email: trimmedEmail,
            options: {
              emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination)}`,
            },
          })
          if (otpError) {
            setError(otpError.message)
            setLoading(false)
            return
          }
        } catch (err: unknown) {
          setError(
            err instanceof Error && err.message.includes('fetch')
              ? 'Unable to reach the authentication server. Please verify your Supabase configuration.'
              : err instanceof Error
              ? err.message
              : 'Could not send magic link. Please try again.'
          )
          setLoading(false)
          return
        }
      }

      trackEvent('login', { method: 'magic_link' })
      router.push('/web/check-email')
      return
    } else {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })
        if (error) {
          setError(
            error.message.toLowerCase().includes('invalid login credentials')
              ? 'Invalid email or password. If you signed up with Google or Apple in the mobile app, use the Google/Apple button below, Magic Link, or Forgot password.'
              : error.message
          )
        } else if (data?.session) {
          trackEvent('login', { method: 'password' })
          await new Promise((resolve) => setTimeout(resolve, 150))
          window.location.href = destination
          return
        } else {
          setError('Sign in succeeded but session could not be established. Please try again.')
        }
      } catch (err: unknown) {
        console.error('Password signin error:', err)
        const msg = err instanceof Error ? err.message : ''
        setError(
          msg.toLowerCase().includes('fetch')
            ? 'Unable to reach the authentication server. Please verify NEXT_PUBLIC_SUPABASE_URL in .env.local.'
            : msg || 'A connection error occurred. Please try again.'
        )
      }
    }
    setLoading(false)
  }

  const handleSignUp = async () => {
    const trimmedEmail = email.trim()
    if (formMode === 'signup' && !fullName.trim()) {
      setError('Please enter your full name.')
      return
    }
    if (!trimmedEmail) {
      setError('Please enter your email address to create an account.')
      return
    }
    if (!password || password.length < 6) {
      setError('Please enter a password (at least 6 characters) to create your account.')
      return
    }
    setLoading(true)
    setError(null)
    setMessage(null)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination)}`,
          data: {
            full_name: fullName.trim(),
          },
        },
      })
      if (error) {
        setError(error.message)
      } else if (data?.user?.identities?.length === 0) {
        setError('An account with this email already exists. Try signing in instead.')
      } else if (data?.session) {
        trackEvent('sign_up', { method: 'email' })
        window.location.href = destination
        return
      } else {
        trackEvent('sign_up', { method: 'email' })
        setMessage('Account created! Check your email to confirm, then sign in.')
      }
    } catch (err: unknown) {
      console.error('Signup error:', err)
      const msg = err instanceof Error ? err.message : ''
      setError(
        msg.toLowerCase().includes('fetch')
          ? 'Unable to reach the authentication server. Please verify NEXT_PUBLIC_SUPABASE_URL in .env.local.'
          : msg || 'A network error occurred. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setError('Please enter your email address first.')
      return
    }
    setLoading(true)
    setError(null)
    setMessage(null)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
      })
      if (error) setError(error.message)
      else setMessage('Password reset link sent to your email.')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      setError(
        msg.toLowerCase().includes('fetch')
          ? 'Unable to reach the authentication server. Please verify NEXT_PUBLIC_SUPABASE_URL in .env.local.'
          : msg || 'Failed to send password reset email.'
      )
    }
    setLoading(false)
  }

  const showPasswordField = type === 'app' || webMode === 'password' || formMode === 'signup'

  return (
    <div className="w-full flex flex-col gap-5">
      {showHeader && (
        <div className="mb-1">
          <h2 className="text-2xl lg:text-3xl font-bold text-[#0F172A] mb-2">
            {formMode === 'signup' ? 'Create your account' : 'Welcome back'}
          </h2>
          <p className="text-[#475569] text-sm leading-relaxed">
            {formMode === 'signup'
              ? 'Set up your OxiSureTech Solutions tracker in under a minute.'
              : 'Sign in with your password or a magic link to access your tracker dashboard.'}
          </p>
        </div>
      )}

      {/* Error / Success Messages */}
      {error && (
        <div
          role="alert"
          className="text-sm text-center p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 font-medium"
        >
          {error}
        </div>
      )}
      {message && (
        <div
          role="status"
          className="text-sm text-center p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-medium"
        >
          {message}
        </div>
      )}

      {/* Web mode toggle — pill style */}
      {type === 'web' && formMode === 'signin' && (
        <div className="flex p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
          <button
            type="button"
            className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 cursor-pointer min-h-[44px] ${
              webMode === 'password'
                ? 'bg-white text-[#0F172A] shadow-sm border border-[#E2E8F0]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
            onClick={() => setWebMode('password')}
          >
            Password
          </button>
          <button
            type="button"
            className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 cursor-pointer min-h-[44px] ${
              webMode === 'magic'
                ? 'bg-white text-[#0F172A] shadow-sm border border-[#E2E8F0]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
            onClick={() => setWebMode('magic')}
          >
            Magic Link
          </button>
        </div>
      )}

      {/* Form */}
      <form
        onSubmit={
          formMode === 'signin'
            ? handleEmailLogin
            : (e) => {
                e.preventDefault()
                handleSignUp()
              }
        }
        className="flex flex-col gap-4"
      >
        {formMode === 'signup' && (
          <InputField
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="e.g. John Doe"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        )}
        <InputField
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {showPasswordField && (
          <div>
            <InputField
              label="Password"
              type="password"
              autoComplete={formMode === 'signup' ? 'new-password' : 'current-password'}
              placeholder={formMode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {formMode === 'signin' && (
              <div className="flex justify-end mt-1.5">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] transition-colors cursor-pointer py-1"
                >
                  Forgot password?
                </button>
              </div>
            )}
          </div>
        )}
        <Button type="submit" loading={loading} fullWidth>
          {formMode === 'signup'
            ? 'Create Account'
            : type === 'web' && webMode === 'magic'
            ? 'Send Magic Link'
            : 'Sign In'}
        </Button>
      </form>

      {/* Sign Up / Sign In CTA */}
      <div className="text-center py-3 px-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
        <p className="text-sm text-[#475569]">
          {formMode === 'signin' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setMessage(null)
                  setFormMode('signup')
                }}
                className="font-bold text-[#1B365D] hover:text-[#0284C7] transition-colors cursor-pointer"
                disabled={loading}
              >
                Create one →
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setMessage(null)
                  setFormMode('signin')
                }}
                className="font-bold text-[#1B365D] hover:text-[#0284C7] transition-colors cursor-pointer"
                disabled={loading}
              >
                Sign in →
              </button>
            </>
          )}
        </p>
      </div>

      {formMode === 'signin' && (enabledProviders.google || enabledProviders.apple) && (
        <>
          <div className="relative my-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-[#E2E8F0]" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-[#64748B] font-medium tracking-wider">
                or continue with
              </span>
            </div>
          </div>

          <div className="flex gap-3">
            {enabledProviders.google && (
              <button
                type="button"
                onClick={() => handleOAuthLogin('google')}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2.5 py-3 px-4 bg-white border border-[#CBD5E1] rounded-xl text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-all shadow-sm cursor-pointer min-h-[48px]"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                {enabledProviders.apple ? 'Google' : 'Continue with Google'}
              </button>
            )}

            {enabledProviders.apple && (
              <button
                type="button"
                onClick={() => handleOAuthLogin('apple')}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2.5 py-3 px-4 bg-black border border-black rounded-xl text-sm font-semibold text-white hover:bg-[#1a1a1a] transition-all shadow-sm cursor-pointer min-h-[48px]"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M16.34 10.63c-.02-2.15 1.77-3.21 1.85-3.26-1-1.46-2.56-1.67-3.11-1.7-1.33-.14-2.59.78-3.27.78-.68 0-1.72-.75-2.82-.73-1.43.02-2.75.83-3.48 2.1-1.5 2.58-.38 6.4 1.07 8.5.72 1.03 1.56 2.17 2.66 2.13 1.07-.04 1.48-.69 2.78-.69 1.3 0 1.68.69 2.79.67 1.14-.02 1.88-1.06 2.58-2.09.81-1.18 1.15-2.32 1.16-2.38-.02-.01-2.2-8.5-2.21-3.33z" />
                  <path d="M14.95 6.53c.6-.72 1-1.72.89-2.72-.85.03-1.89.57-2.51 1.3-.55.63-1.02 1.66-.89 2.64.95.07 1.91-.49 2.51-1.22z" />
                </svg>
                {enabledProviders.google ? 'Apple' : 'Continue with Apple'}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
