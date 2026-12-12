import { renderMarkdown, markdownToText, sanitizeHtml } from './markdown';

describe('markdown sanitisation', () => {
  it('renders basic markdown', () => {
    const html = renderMarkdown('# Title\n\n**bold** and `code`');
    expect(html).toContain('<h1');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<code>code</code>');
  });

  it('escapes raw HTML instead of rendering it', () => {
    const html = renderMarkdown('<script>alert(1)</script><img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script');
    expect(html).not.toMatch(/<img[^>]*onerror/i);
  });

  it('removes javascript: and data: links', () => {
    const html = renderMarkdown('[x](javascript:alert(1)) [y](data:text/html,hi)');
    expect(html).not.toMatch(/href="javascript:/i);
    expect(html).not.toMatch(/href="data:/i);
  });

  it('hardens external links', () => {
    const html = renderMarkdown('[site](https://example.com)');
    expect(html).toContain('target="_blank"');
    expect(html).toMatch(/rel="noopener noreferrer nofollow"/);
  });

  it('sanitizeHtml strips dangerous tags and attributes', () => {
    const out = sanitizeHtml('<p onclick="x()">ok</p><iframe src="https://evil"></iframe><style>*{}</style>');
    expect(out).toBe('<p>ok</p>');
  });

  it('markdownToText produces a plain excerpt', () => {
    expect(markdownToText('## Hello **world**', 50)).toBe('Hello world');
  });
});
