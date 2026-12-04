'use server'

import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import {
  DEFAULT_INTERVAL_DAYS,
  formatIsoDateOnly,
  getProductByIdOrSku,
} from '@/utils/tracker'

function addDays(base: Date, days: number): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return d
}

export async function submitUserType(formData: FormData) {
  const raw = formData.get('userType') as string
  if (!raw) return
  const userType = raw === 'caregiver' ? 'caregiver' : 'individual'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  await supabase
    .from('profiles')
    .upsert({ id: user.id, email: user.email, user_type: userType })

  redirect('/app/confirm-product')
}

export async function submitProduct(skuOrId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  const product = getProductByIdOrSku(skuOrId)
  const today = new Date()
  const nextDate = addDays(today, product.replacementIntervalDays)

  await supabase.from('tracked_products').insert({
    user_id: user.id,
    product_id: product.id,
    quantity: 1,
    purchase_date: formatIsoDateOnly(today),
    next_replacement_date: formatIsoDateOnly(nextDate),
    status: 'upcoming',
    purchase_source: 'web',
    avg_daily_use_hours: 12,
  })

  redirect('/app/quantity')
}

export async function submitQuantity(formData: FormData) {
  const quantity = Math.min(12, Math.max(1, parseInt(formData.get('quantity') as string) || 1))

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  const { data: latest } = await supabase
    .from('tracked_products')
    .select('id')
    .eq('user_id', user.id)
    .is('managed_person_id', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (latest?.id) {
    await supabase
      .from('tracked_products')
      .update({ quantity, updated_at: new Date().toISOString() })
      .eq('id', latest.id)
  }

  redirect('/app/notifications')
}

export async function submitNotifications(
  _pushEnabled: boolean,
  _emailEnabled: boolean,
  isOnboarding: boolean = true
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  if (isOnboarding) {
    revalidatePath('/web/dashboard')
    redirect('/web/dashboard')
  } else {
    revalidatePath('/web/settings')
    redirect('/web/settings?success=notifications')
  }
}

export async function submitWebOnboarding(formData: FormData) {
  const rawUserType = (formData.get('userType') as string) || 'individual'
  const userType = rawUserType === 'caregiver' ? 'caregiver' : 'individual'
  const quantity = Math.min(12, Math.max(1, parseInt(formData.get('quantity') as string) || 1))
  const rawProduct = (formData.get('product_sku') as string) || 'prod-001'
  const product = getProductByIdOrSku(rawProduct)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return redirect('/web/start')

  const { error: profErr } = await supabase.from('profiles').upsert({
    id: user.id,
    email: user.email,
    full_name: (user.user_metadata?.full_name as string) || null,
    user_type: userType,
    updated_at: new Date().toISOString(),
  })

  if (profErr) {
    redirect(`/web/onboarding?error=${encodeURIComponent(profErr.message)}`)
  }

  const today = new Date()
  const nextDate = addDays(today, product.replacementIntervalDays)

  const { error: tpErr } = await supabase.from('tracked_products').insert({
    user_id: user.id,
    product_id: product.id,
    quantity,
    purchase_date: formatIsoDateOnly(today),
    next_replacement_date: formatIsoDateOnly(nextDate),
    status: 'upcoming',
    purchase_source: 'web',
    avg_daily_use_hours: 12,
  })

  if (tpErr) {
    redirect(`/web/onboarding?error=${encodeURIComponent(tpErr.message)}`)
  }

  revalidatePath('/web/dashboard')
  redirect('/web/dashboard')
}

export async function completeOnboarding() {
  revalidatePath('/web/dashboard')
  redirect('/web/dashboard')
}

export async function completeOrderVerification(formData?: FormData) {
  const orderId = (formData?.get('orderId') as string)?.trim() || null
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    const nextUrl = orderId
      ? `/activate?orderId=${encodeURIComponent(orderId)}&verified=1`
      : '/activate'
    return redirect(`/web/start?mode=signup&next=${encodeURIComponent(nextUrl)}`)
  }

  await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      email: user.email,
      shopify_connected: true,
      updated_at: new Date().toISOString(),
    })

  revalidatePath('/web/dashboard')
  redirect('/web/onboarding')
}

/**
 * Persists "Log New Tubing Set" / "Mark as Replaced Today" to `tracked_products`
 * so the countdown reset is permanently saved to the user's account across web & mobile.
 */
export async function markSelfReplaced(formData?: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return redirect('/web/start')

  const requestedProduct = (formData?.get('product_id') as string) || null
  const requestedQty = parseInt((formData?.get('quantity') as string) || '', 10)

  const { data: latest } = await supabase
    .from('tracked_products')
    .select('id, product_id, quantity, avg_daily_use_hours')
    .eq('user_id', user.id)
    .is('managed_person_id', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const product = getProductByIdOrSku(requestedProduct || latest?.product_id || 'prod-001')
  const quantity = !Number.isNaN(requestedQty) && requestedQty > 0
    ? Math.min(12, requestedQty)
    : Math.max(1, latest?.quantity ?? 1)

  const today = new Date()
  const nextDate = addDays(today, product.replacementIntervalDays || DEFAULT_INTERVAL_DAYS)

  // Mark previous active/upcoming record as replaced if present
  if (latest?.id) {
    await supabase
      .from('tracked_products')
      .update({ status: 'replaced', updated_at: today.toISOString() })
      .eq('id', latest.id)
      .eq('user_id', user.id)
  }

  const { error } = await supabase.from('tracked_products').insert({
    user_id: user.id,
    managed_person_id: null,
    product_id: product.id,
    quantity,
    purchase_date: formatIsoDateOnly(today),
    next_replacement_date: formatIsoDateOnly(nextDate),
    status: 'upcoming',
    purchase_source: 'web',
    avg_daily_use_hours: latest?.avg_daily_use_hours ?? 12,
  })

  revalidatePath('/web/dashboard')
  revalidatePath('/reorder')

  if (error) {
    redirect(`/web/dashboard?error=${encodeURIComponent(error.message)}`)
  }
  redirect('/web/dashboard?replaced=1')
}

/**
 * Logs a website checkout to `orders` ("My Orders") when the user proceeds to Shopify checkout.
 */
export async function recordWebsiteCheckoutOrder(input: {
  productId: string
  quantity: number
  discountPercent: number
  discountCode: string
  subtotal: number
  totalAmount: number
  checkoutUrl: string
}): Promise<{ ok: boolean; orderId?: string; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Not authenticated' }

  const product = getProductByIdOrSku(input.productId)
  const qty = Math.min(12, Math.max(1, input.quantity))

  const { data: latestTracked } = await supabase
    .from('tracked_products')
    .select('id')
    .eq('user_id', user.id)
    .is('managed_person_id', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const { data, error } = await supabase
    .from('orders')
    .insert({
      user_id: user.id,
      tracked_product_id: latestTracked?.id ?? null,
      managed_person_id: null,
      quantity: qty,
      discount_percent: input.discountPercent,
      discount_code: input.discountCode,
      subtotal: Number(input.subtotal.toFixed(2)),
      total_amount: Number(input.totalAmount.toFixed(2)),
      status: 'pending',
      fulfillment_status: 'unfulfilled',
      checkout_url: input.checkoutUrl,
      purchase_source: 'web',
      items: [
        {
          product_id: product.id,
          variant_id: `gid://shopify/ProductVariant/${product.variantId}`,
          product_name: product.name,
          quantity: qty,
          unit_price: product.price,
        },
      ],
    })
    .select('id')
    .single()

  revalidatePath('/web/dashboard')

  if (error) {
    return { ok: false, error: error.message }
  }
  return { ok: true, orderId: data?.id }
}

/**
 * Confirms an order after returning from Shopify, records it in `orders` if not already logged,
 * and logs a fresh `tracked_products` replacement cycle.
 */
export async function confirmReorderAndReset(formData: FormData) {
  const quantity = Math.min(12, Math.max(1, parseInt(formData.get('quantity') as string) || 1))
  const productId = (formData.get('product_id') as string) || 'prod-001'
  const existingOrderId = (formData.get('order_id') as string) || null
  const discountPercent = parseFloat((formData.get('discount_percent') as string) || '0') || 0
  const discountCode = (formData.get('discount_code') as string) || ''
  const subtotal = parseFloat((formData.get('subtotal') as string) || '0') || 0
  const totalAmount = parseFloat((formData.get('total_amount') as string) || '0') || 0
  const checkoutUrl = (formData.get('checkout_url') as string) || ''

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return redirect('/web/start?next=/reorder')

  const product = getProductByIdOrSku(productId)
  const today = new Date()
  const nextDate = addDays(today, product.replacementIntervalDays || DEFAULT_INTERVAL_DAYS)

  // Log new tubing set to tracked_products
  const { data: newTracked } = await supabase
    .from('tracked_products')
    .insert({
      user_id: user.id,
      managed_person_id: null,
      product_id: product.id,
      quantity,
      purchase_date: formatIsoDateOnly(today),
      next_replacement_date: formatIsoDateOnly(nextDate),
      status: 'upcoming',
      purchase_source: 'web',
      avg_daily_use_hours: 12,
    })
    .select('id')
    .single()

  // Update existing pending order or create one in `orders` so it shows in My Orders
  if (existingOrderId) {
    await supabase
      .from('orders')
      .update({
        tracked_product_id: newTracked?.id ?? null,
        status: 'confirmed',
        updated_at: today.toISOString(),
      })
      .eq('id', existingOrderId)
      .eq('user_id', user.id)
  } else {
    await supabase.from('orders').insert({
      user_id: user.id,
      tracked_product_id: newTracked?.id ?? null,
      managed_person_id: null,
      quantity,
      discount_percent: discountPercent,
      discount_code: discountCode || null,
      subtotal: Number(subtotal.toFixed(2)),
      total_amount: Number((totalAmount || product.price * quantity).toFixed(2)),
      status: 'confirmed',
      fulfillment_status: 'unfulfilled',
      checkout_url: checkoutUrl || null,
      purchase_source: 'web',
      items: [
        {
          product_id: product.id,
          variant_id: `gid://shopify/ProductVariant/${product.variantId}`,
          product_name: product.name,
          quantity,
          unit_price: product.price,
        },
      ],
    })
  }

  revalidatePath('/web/dashboard')
  revalidatePath('/reorder')
  redirect(`/reorder/success?qty=${quantity}&days=${product.replacementIntervalDays}`)
}

export async function updateWebSettings(formData: FormData) {
  const quantity = Math.min(12, Math.max(1, parseInt(formData.get('quantity') as string) || 1))
  const rawUserType = formData.get('user_type') as string | null
  const productIdOrSku = (formData.get('product_sku') as string | null)?.trim()
  const product = getProductByIdOrSku(productIdOrSku)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return redirect('/web/start')

  const profilePayload: Record<string, unknown> = {
    id: user.id,
    email: user.email,
    updated_at: new Date().toISOString(),
  }
  if (rawUserType === 'caregiver' || rawUserType === 'individual' || rawUserType === 'self') {
    profilePayload.user_type = rawUserType === 'caregiver' ? 'caregiver' : 'individual'
  }

  const { error: profError } = await supabase.from('profiles').upsert(profilePayload)
  if (profError) {
    redirect(`/web/settings?error=${encodeURIComponent(profError.message)}`)
  }

  // Update latest tracked product or create one
  const { data: latest } = await supabase
    .from('tracked_products')
    .select('id')
    .eq('user_id', user.id)
    .is('managed_person_id', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const nowIso = new Date().toISOString()
  if (latest?.id) {
    const { error: tpErr } = await supabase
      .from('tracked_products')
      .update({
        product_id: product.id,
        quantity,
        updated_at: nowIso,
      })
      .eq('id', latest.id)
      .eq('user_id', user.id)

    if (tpErr) {
      redirect(`/web/settings?error=${encodeURIComponent(tpErr.message)}`)
    }
  } else {
    const today = new Date()
    const nextDate = addDays(today, product.replacementIntervalDays)
    await supabase.from('tracked_products').insert({
      user_id: user.id,
      product_id: product.id,
      quantity,
      purchase_date: formatIsoDateOnly(today),
      next_replacement_date: formatIsoDateOnly(nextDate),
      status: 'upcoming',
      purchase_source: 'web',
      avg_daily_use_hours: 12,
    })
  }

  revalidatePath('/web/dashboard')
  revalidatePath('/web/settings')
  redirect('/web/settings?success=tracker')
}

// ── Caregiver: Managed People (live `managed_people` + `tracked_products`) ──

export async function addDependent(formData: FormData) {
  const name = (formData.get('name') as string)?.trim()
  const rawProduct = (formData.get('product_sku') as string) || 'prod-001'
  const quantity = Math.min(12, Math.max(1, parseInt(formData.get('quantity') as string) || 1))
  const notes = (formData.get('notes') as string)?.trim() || null

  if (!name) return

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return redirect('/web/start')

  const { data: person } = await supabase
    .from('managed_people')
    .insert({
      caregiver_id: user.id,
      name,
      notes,
    })
    .select('id')
    .single()

  if (person?.id) {
    const product = getProductByIdOrSku(rawProduct)
    const today = new Date()
    const nextDate = addDays(today, product.replacementIntervalDays)
    await supabase.from('tracked_products').insert({
      user_id: user.id,
      managed_person_id: person.id,
      product_id: product.id,
      quantity,
      purchase_date: formatIsoDateOnly(today),
      next_replacement_date: formatIsoDateOnly(nextDate),
      status: 'upcoming',
      purchase_source: 'web',
      avg_daily_use_hours: 12,
    })
  }

  revalidatePath('/web/dashboard')
  redirect('/web/dashboard?view=caregiver')
}

export async function markDependentReplaced(formData: FormData) {
  const personId = formData.get('dependent_id') as string
  if (!personId) return

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return redirect('/web/start')

  const { data: latest } = await supabase
    .from('tracked_products')
    .select('id, product_id, quantity')
    .eq('user_id', user.id)
    .eq('managed_person_id', personId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const product = getProductByIdOrSku(latest?.product_id || 'prod-001')
  const today = new Date()
  const nextDate = addDays(today, product.replacementIntervalDays)

  if (latest?.id) {
    await supabase
      .from('tracked_products')
      .update({
        purchase_date: formatIsoDateOnly(today),
        next_replacement_date: formatIsoDateOnly(nextDate),
        status: 'upcoming',
        updated_at: today.toISOString(),
      })
      .eq('id', latest.id)
      .eq('user_id', user.id)
  } else {
    await supabase.from('tracked_products').insert({
      user_id: user.id,
      managed_person_id: personId,
      product_id: product.id,
      quantity: latest?.quantity ?? 1,
      purchase_date: formatIsoDateOnly(today),
      next_replacement_date: formatIsoDateOnly(nextDate),
      status: 'upcoming',
      purchase_source: 'web',
      avg_daily_use_hours: 12,
    })
  }

  revalidatePath('/web/dashboard')
  redirect('/web/dashboard?view=caregiver')
}

export async function deleteDependent(formData: FormData) {
  const personId = formData.get('dependent_id') as string
  if (!personId) return

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return redirect('/web/start')

  await supabase
    .from('tracked_products')
    .delete()
    .eq('managed_person_id', personId)
    .eq('user_id', user.id)

  await supabase
    .from('managed_people')
    .delete()
    .eq('id', personId)
    .eq('caregiver_id', user.id)

  revalidatePath('/web/dashboard')
  redirect('/web/dashboard?view=caregiver')
}
