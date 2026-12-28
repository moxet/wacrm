const DEFAULT_EVOLUTION_API_URL = 'https://whatsapp.softemblems.com'

export type EvolutionInstanceState = 'open' | 'connecting' | 'close' | string

export type EvolutionInstance = {
  instance: { instanceName: string; state: EvolutionInstanceState }
  hash?: string
}

export type EvolutionQrResponse = {
  pairingCode?: string
  code?: string
  base64?: string
  qrcode?: { base64?: string; code?: string; pairingCode?: string }
}

function evolutionUrl(path: string) {
  const base = (process.env.EVOLUTION_API_URL || DEFAULT_EVOLUTION_API_URL).replace(/\/$/, '')
  return `${base}${path}`
}

function apiKey() {
  const key = process.env.EVOLUTION_API_KEY
  if (!key) throw new Error('EVOLUTION_API_KEY is not configured')
  return key
}

export async function evolutionRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(evolutionUrl(path), {
    ...init,
    headers: {
      apikey: apiKey(),
      'content-type': 'application/json',
      ...(init.headers || {}),
    },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  const body = await response.text()
  let payload: unknown = null
  try { payload = body ? JSON.parse(body) : null } catch { payload = body }
  if (!response.ok) {
    const message = typeof payload === 'object' && payload && 'message' in payload
      ? String((payload as { message: unknown }).message)
      : `Evolution API request failed (${response.status})`
    throw Object.assign(new Error(message), { status: response.status })
  }
  return payload as T
}

export function evolutionInstanceName(accountId: string) {
  return `wacrm-${accountId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)}`
}

export async function createEvolutionInstance(instanceName: string) {
  return evolutionRequest<{ instance: { instanceName: string; status: string }; hash?: string }>('/instance/create', {
    method: 'POST',
    body: JSON.stringify({
      instanceName,
      integration: 'WHATSAPP-BAILEYS',
      qrcode: true,
    }),
  })
}

export function connectEvolutionInstance(instanceName: string) {
  return evolutionRequest<EvolutionQrResponse>(`/instance/connect/${encodeURIComponent(instanceName)}`)
}

export function getEvolutionInstance(instanceName: string) {
  return evolutionRequest<EvolutionInstance | EvolutionInstance[]>(`/instance/connectionState/${encodeURIComponent(instanceName)}`)
}

export function sendEvolutionText(instanceName: string, number: string, text: string) {
  return evolutionRequest<{ key?: { id?: string }; message?: unknown }>(`/message/sendText/${encodeURIComponent(instanceName)}`, {
    method: 'POST',
    body: JSON.stringify({ number, text }),
  })
}

export function sendEvolutionMedia(instanceName: string, number: string, media: { mediatype: string; media: string; caption?: string; fileName?: string }) {
  return evolutionRequest<{ key?: { id?: string }; message?: unknown }>(`/message/sendMedia/${encodeURIComponent(instanceName)}`, {
    method: 'POST',
    body: JSON.stringify({ number, ...media }),
  })
}

export function sendEvolutionReaction(instanceName: string, remoteJid: string, messageId: string, reaction: string) {
  return evolutionRequest<{ key?: { id?: string }; message?: unknown }>(`/message/sendReaction/${encodeURIComponent(instanceName)}`, {
    method: 'POST',
    body: JSON.stringify({
      reactionMessage: reaction,
      reactionKey: { remoteJid, fromMe: false, id: messageId },
    }),
  })
}
