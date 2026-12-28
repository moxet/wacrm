import { createHmac, timingSafeEqual } from 'node:crypto'
import { evolutionRequest } from './evolution-api'

function token(instance: string) {
  const key = process.env.EVOLUTION_API_KEY
  if (!key) throw new Error('Missing Evolution API key')
  return createHmac('sha256', key).update('wcrm:webhook:' + instance).digest('hex')
}

export function validWebhook(instance: string, supplied: string) {
  if (!process.env.EVOLUTION_API_KEY || !/^wacrm-[a-f0-9-]{36}$/.test(instance) ||
      !/^[a-f0-9]{64}$/.test(supplied)) return false
  return timingSafeEqual(Buffer.from(token(instance)), Buffer.from(supplied))
}

export function registerWebhook(instance: string) {
  const base = process.env.APP_URL || 'https://wcrm.softemblems.com'
  const url = new URL('/api/whatsapp/webhook', base)
  if (url.protocol !== 'https:') throw new Error('APP_URL must use HTTPS')
  return evolutionRequest('/webhook/set/' + encodeURIComponent(instance), {
    method: 'POST',
    body: JSON.stringify({ webhook: {
      enabled: true, url: url.href, byEvents: false, base64: false,
      headers: { 'x-evolution-token': token(instance) },
      events: ['MESSAGES_UPSERT', 'CONNECTION_UPDATE', 'MESSAGES_UPDATE'],
    } }),
  })
}

export type RecordData = {
  key?: { id?: string; remoteJid?: string; remoteJidAlt?: string; fromMe?: boolean }
  message?: { conversation?: string; extendedTextMessage?: { text?: string; contextInfo?: { stanzaId?: string } } }
  messageTimestamp?: number
  state?: string
  status?: string
  keyId?: string
  fromMe?: boolean
}

export function incomingText(data: RecordData) {
  const { key, message } = data
  if (key?.fromMe !== false || !key.id || !key.remoteJid) return
  const jid = key.remoteJid.endsWith('@lid') ? key.remoteJidAlt : key.remoteJid
  const from = jid?.match(/^(\d{6,15})@s\.whatsapp\.net$/)?.[1]
  const body = message?.conversation || message?.extendedTextMessage?.text
  if (!from || typeof body !== 'string' || !body) return
  const timestamp = String(data.messageTimestamp || Math.floor(Date.now()/1000))
  const parent = message?.extendedTextMessage?.contextInfo?.stanzaId
  return { from, id: key.id, timestamp, type: 'text', text: { body },
    context: parent ? { id: parent } : undefined }
}
