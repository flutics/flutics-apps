import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MessageAttachments } from '../src/components/MessageAttachments';
import { attachmentLabel, safeAttachmentUrl } from '../src/utils/attachments';

describe('attachment rendering', () => {
  it('renders image and file links, but never an unsafe URL or an external image', () => {
    const html = renderToStaticMarkup(
      createElement(MessageAttachments, {
        items: [
          { kind: 'image', url: 'https://scontent.example/ig/foto.jpg', name: null },
          { kind: 'file', url: 'https://example.com/ficha.pdf', name: 'Ficha.pdf' },
          { kind: 'file', url: 'javascript:alert(1)', name: 'ruim.pdf' },
        ],
      }),
    );
    // The content iframe CSP only allows same-origin images, so an <img> would break.
    expect(html).not.toContain('<img');
    expect(html).toContain('href="https://scontent.example/ig/foto.jpg"');
    expect(html).toContain('Imagem');
    expect(html).toContain('href="https://example.com/ficha.pdf"');
    expect(html).toContain('ruim.pdf');
    expect(html).not.toContain('javascript:');
    expect((html.match(/<a /g) ?? []).length).toBe(2);
  });

  it('links only HTTP(S) urls from Meta events', () => {
    expect(safeAttachmentUrl('https://scontent.example/ig/foto.jpg')).toBe('https://scontent.example/ig/foto.jpg');
    expect(safeAttachmentUrl('http://example.com/ficha.pdf')).toBe('http://example.com/ficha.pdf');
    expect(safeAttachmentUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeAttachmentUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(safeAttachmentUrl('')).toBeUndefined();
    expect(safeAttachmentUrl(null)).toBeUndefined();
  });

  it('labels the Meta attachment kinds', () => {
    expect(attachmentLabel('image')).toBe('Imagem');
    expect(attachmentLabel('file')).toBe('Arquivo');
    expect(attachmentLabel('story_mention')).toBe('Menção em story');
    expect(attachmentLabel('unknown_kind')).toBe('Anexo');
  });
});
