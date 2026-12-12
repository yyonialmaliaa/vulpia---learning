"use client";

import { Save, Send } from "lucide-react";
import { useActionState, useState } from "react";
import { FilePicker, type UploadRules } from "@/components/courses/file-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import type { TicketCategory, TicketPriority, TicketStatus } from "@/generated/prisma/enums";
import { submitWith } from "@/lib/form-submit";
import { TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS } from "@/lib/labels";
import { createTicket, replyTicket, updateTicket, type TicketState } from "@/lib/ticket-actions";

export function NewTicketForm({ as, rules }: { as: string; rules: UploadRules }) {
  const [state, action, pending] = useActionState(createTicket, undefined);
  const errors = state?.errors ?? {};
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="as" value={as} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="category">Jenis kendala</Label>
        <Select id="category" name="category" defaultValue="" aria-invalid={errors.category ? true : undefined} aria-describedby="category-error">
          <option value="">Pilih jenis</option>
          {(Object.keys(TICKET_CATEGORY) as TicketCategory[]).map((key) => (
            <option key={key} value={key}>
              {TICKET_CATEGORY[key]}
            </option>
          ))}
        </Select>
        <FieldError id="category-error" message={errors.category} />
      </div>
      <div>
        <Label htmlFor="title">Judul singkat</Label>
        <Input id="title" name="title" placeholder="Misalnya: tidak bisa mengunggah tugas" aria-invalid={errors.title ? true : undefined} aria-describedby="title-error" />
        <FieldError id="title-error" message={errors.title} />
      </div>
      <div>
        <Label htmlFor="description">Ceritakan kendalanya</Label>
        <Textarea
          id="description"
          name="description"
          rows={5}
          placeholder="Apa yang kamu lakukan, apa yang muncul di layar, dan kapan terjadinya."
          aria-invalid={errors.description ? true : undefined}
          aria-describedby="description-error"
        />
        <FieldError id="description-error" message={errors.description} />
      </div>
      <FilePicker rules={rules} error={errors.files} label="Lampirkan tangkapan layar (opsional)" />
      <Button type="submit" disabled={pending}>
        <Send aria-hidden />
        {pending ? "Mengirim..." : "Kirim laporan"}
      </Button>
    </form>
  );
}

export function ReplyForm({ ticketId }: { ticketId: string }) {
  const [round, setRound] = useState(0);
  const [state, action, pending] = useActionState(async (prev: TicketState, formData: FormData) => {
    const result = await replyTicket(prev, formData);
    if (result?.message) setRound((r) => r + 1);
    return result;
  }, undefined);
  return (
    <form key={round} onSubmit={submitWith(action)} className="space-y-3" noValidate>
      <input type="hidden" name="ticketId" value={ticketId} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <Label htmlFor="message">Balas</Label>
      <Textarea id="message" name="message" rows={3} />
      <Button type="submit" disabled={pending}>
        <Send aria-hidden />
        {pending ? "Mengirim..." : "Kirim balasan"}
      </Button>
    </form>
  );
}

export function TicketControls({
  ticketId,
  defaults,
  admins,
}: {
  ticketId: string;
  defaults: { status: TicketStatus; priority: TicketPriority; assignee: string };
  admins: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(updateTicket, undefined);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="ticketId" value={ticketId} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="status">Status</Label>
        <Select id="status" name="status" defaultValue={defaults.status}>
          {(Object.keys(TICKET_STATUS) as TicketStatus[]).map((key) => (
            <option key={key} value={key}>
              {TICKET_STATUS[key].label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor="priority">Prioritas</Label>
        <Select id="priority" name="priority" defaultValue={defaults.priority}>
          {(Object.keys(TICKET_PRIORITY) as TicketPriority[]).map((key) => (
            <option key={key} value={key}>
              {TICKET_PRIORITY[key].label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor="assignee">Ditangani oleh</Label>
        <Select id="assignee" name="assignee" defaultValue={defaults.assignee}>
          <option value="">Belum ada</option>
          {admins.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" variant="inverted" disabled={pending}>
        <Save aria-hidden />
        {pending ? "Menyimpan..." : "Simpan"}
      </Button>
    </form>
  );
}
