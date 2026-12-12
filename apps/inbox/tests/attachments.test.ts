import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MessageAttachments } from '../src/components/MessageAttachments';
import { attachmentLabel, safeAttachmentUrl } from '../src/utils/attachments';

describe('attachment rendering', () => {
  it('renders an inline image and a file link, but never an unsafe URL', () => {
    const html = renderToStaticMarkup(
      createElement(MessageAttachments, {
        items: [
          { kind: 'image', url: 'https://scontent.example/ig/foto.jpg', name: null },
          { kind: 'file', url: 'https://example.com/ficha.pdf', name: 'Ficha.pdf' },
          { kind: 'file', url: 'javascript:alert(1)', name: 'ruim.pdf' },
        ],
      }),
    );
    expect(html).toContain('<img');
    expect(html).toContain('src="https://scontent.example/ig/foto.jpg"');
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
