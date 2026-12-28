import { registerWebhook } from '@/lib/whatsapp/evolution-webhook'
import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { encrypt } from '@/lib/whatsapp/encryption'
import {
  connectEvolutionInstance, createEvolutionInstance, evolutionInstanceName, getEvolutionInstance,
} from '@/lib/whatsapp/evolution-api'

async function connection(pair: boolean) {
  const account = await (pair ? requireRole('admin') : getCurrentAccount()).catch(toErrorResponse)
  if (account instanceof Response) return account
  const { accountId, userId } = account
  const json = (data: object, status = 200) =>
    NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
  try {
    const db = supabaseAdmin()
    const { data: row, error } = await db.from('whatsapp_config')
      .select('evolution_instance_name,status').eq('account_id', accountId).maybeSingle()
    if (error) return json({ error: 'Could not load WhatsApp settings.' }, 500)
    const name = row?.evolution_instance_name || evolutionInstanceName(accountId)
    if (!process.env.EVOLUTION_API_KEY) return json({ error: 'Missing EVOLUTION_API_KEY.' }, 503)
    const result = await getEvolutionInstance(name).catch(err => {
      if (err.status === 404) return null
      throw err
    })
    const state = (Array.isArray(result) ? result[0] : result)?.instance?.state
    if (result && !state) throw new Error('Missing state')
    const connected = state === 'open'
    if (!row?.evolution_instance_name && pair) {
      const saved = await db.from('whatsapp_config').upsert({
        account_id: accountId, user_id: userId, phone_number_id: name,
        evolution_instance_name: name, access_token: encrypt('evolution-api'),
        status: connected ? 'connected' : 'disconnected',
        connected_at: connected ? new Date().toISOString() : null,
      }, { onConflict: 'account_id' })
      if (saved.error) return json({ error: 'Could not save WhatsApp settings.' }, 500)
    } else if (row?.evolution_instance_name && row.status !== (connected ? 'connected' : 'disconnected')) {
      const saved = await db.from('whatsapp_config').update({
        status: connected ? 'connected' : 'disconnected',
        connected_at: connected ? new Date().toISOString() : null,
      }).eq('account_id', accountId).eq('evolution_instance_name', name)
      if (saved.error) return json({ error: 'Could not save connection status.' }, 500)
    }
    if (!pair) return json({ connected })
    if (!result) await createEvolutionInstance(name)
    await registerWebhook(name)
    if (connected) return json({ connected })
    const qr = await connectEvolutionInstance(name)
    const base64 = qr.base64 || qr.qrcode?.base64
    if (!base64) return json({ error: 'QR code unavailable. Refresh status and try again.' }, 502)
    return json({ connected: false, base64 })
  } catch {
    return json({ error: 'Could not reach Evolution or verify the instance. Try refreshing status.' }, 502)
  }
}

export function GET() { return connection(false) }
export function POST() { return connection(true) }
