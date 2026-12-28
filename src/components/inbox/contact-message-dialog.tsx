"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function ContactMessageDialog({ contactId, onClose, onSent }: {
  contactId: string;
  onClose: () => void;
  onSent?: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const response = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact_id: contactId, message_type: "text", content_text: text.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Message failed");
      toast.success("Message sent");
      onClose();
      if (data.conversation_id) onSent?.(data.conversation_id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Message failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !sending) onClose(); }}>
      <DialogContent>
        <DialogTitle>Send WhatsApp message</DialogTitle>
        <Textarea autoFocus aria-label="Message" placeholder="Type a message…" value={text}
          disabled={sending} onChange={(event) => setText(event.target.value)} />
        <Button disabled={sending || !text.trim()} onClick={send}>
          {sending ? "Sending…" : "Send"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
