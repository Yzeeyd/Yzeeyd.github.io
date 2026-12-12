import { Marked } from 'marked';
import DOMPurify from 'dompurify';

/**
 * Markdown → sanitised HTML.
 *
 * Content is written by the administrator, but it is still treated as
 * untrusted: the HTML produced by `marked` passes through DOMPurify with a
 * strict allow-list before it reaches the DOM. Raw HTML in Markdown is
 * escaped, scripts/iframes/styles/event handlers are removed, and only
 * http(s), mailto and relative URLs survive.
 */
const marked = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    // Escape raw HTML blocks instead of passing them through.
    html({ text }) {
      return escapeHtml(text);
    },
  },
});

const ALLOWED_TAGS = [
  'a', 'abbr', 'b', 'blockquote', 'br', 'code', 'del', 'details', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'hr', 'i', 'img', 'input', 'kbd', 'li', 'ol', 'p', 'pre', 's', 'span', 'strong', 'sub', 'summary', 'sup',
  'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul',
];
const ALLOWED_ATTR = ['href', 'title', 'src', 'alt', 'class', 'lang', 'dir', 'type', 'checked', 'disabled', 'colspan', 'rowspan', 'align'];

let hooksInstalled = false;
function installHooks() {
  if (hooksInstalled) return;
  hooksInstalled = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') ?? '';
      if (/^https?:\/\//i.test(href)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer nofollow');
      }
    }
    if (node.tagName === 'IMG') {
      node.setAttribute('loading', 'lazy');
      node.setAttribute('decoding', 'async');
      if (!node.getAttribute('alt')) node.setAttribute('alt', '');
    }
    if (node.tagName === 'INPUT' && node.getAttribute('type') !== 'checkbox') {
      node.remove();
    }
    if (node.hasAttribute('class')) {
      // Only allow highlight.js / language classes.
      const safe = (node.getAttribute('class') ?? '')
        .split(/\s+/)
        .filter((c) => /^(language-[\w+-]+|hljs[\w-]*)$/.test(c))
        .join(' ');
      if (safe) node.setAttribute('class', safe);
      else node.removeAttribute('class');
    }
  });
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function sanitizeHtml(html: string): string {
  installHooks();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
    FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form', 'svg', 'math'],
    FORBID_ATTR: ['style', 'srcset'],
  });
}

export function renderMarkdown(markdown: string | null | undefined): string {
  if (!markdown?.trim()) return '';
  const html = marked.parse(markdown, { async: false }) as string;
  return sanitizeHtml(html);
}

/** Plain-text excerpt from Markdown (for meta descriptions, cards). */
export function markdownToText(markdown: string | null | undefined, max = 200): string {
  if (!markdown) return '';
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
