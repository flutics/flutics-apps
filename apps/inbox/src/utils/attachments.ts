import type { InboxMessageRow } from '../flutics-ui';

export type MessageAttachment = InboxMessageRow['attachments'][number];

const LABELS: Record<string, string> = {
  image: 'Imagem',
  video: 'Vídeo',
  audio: 'Áudio',
  file: 'Arquivo',
  document: 'Documento',
  sticker: 'Figurinha',
  share: 'Compartilhamento',
  story_mention: 'Menção em story',
  ig_reel: 'Reel',
};

export function attachmentLabel(kind: string) {
  return LABELS[kind] ?? 'Anexo';
}

/** Attachment URLs come from Meta webhooks; only open HTTP(S) links from the renderer. */
export function safeAttachmentUrl(raw: string | null | undefined) {
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}
