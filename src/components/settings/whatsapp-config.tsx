'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SettingsPanelHead } from './settings-panel-head'

export function WhatsAppConfig() {
  const { accountId, canEditSettings } = useAuth()
  return accountId ? <Connection key={accountId} admin={canEditSettings} /> : null
}

function Connection({ admin }: { admin: boolean }) {
  const [connected, setConnected] = useState<boolean>()
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)

  const check = useCallback(async (method: 'GET' | 'POST') => {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    try {
      const response = await fetch('/api/whatsapp/config/evolution', {
        method, cache: 'no-store', signal: controller.signal
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Connection check failed')
      setConnected(data.connected)
      if (method === 'POST' && data.connected) toast.success('Incoming messages enabled')
      if (data.connected) setQr('')
      else if (method === 'POST') setQr(data.base64)
      setError('')
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Connection check failed')
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setBusy(false)
      }
    }
  }, [])

  useEffect(() => {
    void check('GET')
    return () => {
      pending.current?.abort()
      pending.current = null
    }
  }, [check])

  useEffect(() => {
    const refresh = () => { if (!document.hidden) void check('GET') }
    const timer = setInterval(refresh, qr ? 3000 : 30000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [check, qr])

  return <section>
    <SettingsPanelHead title="WhatsApp" description="Manage the WhatsApp connection for this CRM account." />
    <Card className="max-w-xl">
      <CardHeader><CardTitle aria-live="polite">
        {error ? 'Could not verify connection' : connected === undefined ? 'Checking connection…' :
          connected ? 'WhatsApp connected' : 'Connect WhatsApp'}
      </CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {error ? <p role="alert">{error}</p> : connected === false && (admin ? <>
          <p>In WhatsApp, open Linked devices → Link a device and scan the QR code.</p>
          {qr && <img src={qr} alt="WhatsApp pairing QR code" className="size-64 rounded-md bg-white p-2" />}
          <Button disabled={busy} onClick={() => check('POST')}>{qr ? 'Refresh QR code' : 'Generate QR code'}</Button>
        </> : <p>Ask an account administrator to link WhatsApp.</p>)}
        {admin && connected && <Button disabled={busy} onClick={() => check('POST')}>Enable incoming messages</Button>}
        <Button variant="outline" disabled={busy} onClick={() => check('GET')}>Refresh status</Button>
      </CardContent>
    </Card>
  </section>
}
