import { localized, type InboxMessageRow } from '../flutics-ui';
import '../i18n';
import { t } from '../i18n';

export type MessageAttachment = InboxMessageRow['attachments'][number];

const LABELS: Record<string, string> = localized({
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  file: 'File',
  document: 'Document',
  sticker: 'Sticker',
  share: 'Share',
  story_mention: 'Story mention',
  ig_reel: 'Reel',
});

export function attachmentLabel(kind: string) {
  return LABELS[kind] ?? t('Attachment');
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
