import { expect, it, vi } from 'vitest'
import { incomingText, registerWebhook, validWebhook } from './evolution-webhook'

it('accepts direct and alternate phone IDs but ignores groups and echoes', () => {
  const remoteJidAlt = '123456789@s.whatsapp.net'
  const parse = (remoteJid: string, fromMe = false) => incomingText({
    key: { id: 'm1', fromMe, remoteJid, remoteJidAlt },
    message: { extendedTextMessage: { text: 'hello' } },
  })
  expect(parse('123@lid')?.from).toBe('123456789')
  expect(parse(remoteJidAlt)?.text.body).toBe('hello')
  expect(parse('123@g.us')).toBeUndefined()
  expect(parse(remoteJidAlt, true)).toBeUndefined()
})

it('registers a credential scoped to one instance', async () => {
  const name = 'wacrm-' + 'a'.repeat(36)
  vi.stubEnv('EVOLUTION_API_KEY', 'test-only')
  vi.stubEnv('APP_URL', 'https://wcrm.softemblems.com')
  const request = vi.fn(async (_url: string, _options: RequestInit) => new Response('{}'))
  vi.stubGlobal('fetch', request)
  try {
    await registerWebhook(name)
    const { webhook } = JSON.parse(String(request.mock.calls[0][1].body))
    expect(webhook.url).toBe('https://wcrm.softemblems.com/api/whatsapp/webhook')
    const token = webhook.headers['x-evolution-token']
    expect(validWebhook(name, token)).toBe(true)
    expect(validWebhook('wacrm-' + 'b'.repeat(36), token)).toBe(false)
    expect(validWebhook(name, '')).toBe(false)
  } finally {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  }
})
