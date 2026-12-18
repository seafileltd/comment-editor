import slugid from 'slugid';
import { IMAGE, PARAGRAPH } from '../../constants';

const IGNORED_TAGS = new Set([
  'STYLE',
  'SCRIPT',
  'NOSCRIPT',
  'META',
  'LINK',
  'HEAD',
  'TITLE',
]);

const BLOCK_TAGS = new Set([
  'ADDRESS',
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'DD',
  'DIV',
  'DL',
  'DT',
  'FIELDSET',
  'FIGCAPTION',
  'FIGURE',
  'FOOTER',
  'FORM',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'HR',
  'LI',
  'MAIN',
  'NAV',
  'OL',
  'P',
  'PRE',
  'SECTION',
  'TABLE',
  'TBODY',
  'TD',
  'TFOOT',
  'TH',
  'THEAD',
  'TR',
  'UL',
]);

const isStructuralNewlineText = (node) => {
  return node.nodeType === 3 && /^\s*[\r\n]\s*$/.test(node.nodeValue || '');
};

const createParagraph = (children) => {
  return {
    id: slugid.nice(),
    type: PARAGRAPH,
    children: children.length > 0 ? children : [{ id: slugid.nice(), text: '' }],
  };
};

const extractBlocks = (domNodes) => {
  const blocks = [];
  let inlineBuffer = [];

  const flushInline = () => {
    if (inlineBuffer.length === 0) return;
    const hasMeaningfulContent = inlineBuffer.some((item) => {
      if (item.type === IMAGE) return true;
      return Boolean(item.text && item.text.length > 0);
    });
    if (hasMeaningfulContent) {
      blocks.push(createParagraph(inlineBuffer));
    }
    inlineBuffer = [];
  };

  const walkNode = (node) => {
    if (!node) return;

    if (node.nodeType === 3) {
      if (inlineBuffer.length === 0 && isStructuralNewlineText(node)) {
        return;
      }
      if (node.nodeValue) {
        inlineBuffer.push({
          id: slugid.nice(),
          text: node.nodeValue,
        });
      }
      return;
    }

    if (node.nodeType !== 1) return;

    const tagName = (node.nodeName || '').toUpperCase();
    if (IGNORED_TAGS.has(tagName)) return;

    if (tagName === 'BR') {
      flushInline();
      return;
    }

    if (tagName === 'IMG') {
      const src = (node.getAttribute('src') || '').trim();
      if (src) {
        inlineBuffer.push({
          id: slugid.nice(),
          type: IMAGE,
          data: { src },
          children: [{ id: slugid.nice(), text: '' }],
        });
      }
      return;
    }

    if (BLOCK_TAGS.has(tagName)) {
      flushInline();
      const childBlocks = extractBlocks(Array.from(node.childNodes));
      blocks.push(...childBlocks);
      return;
    }

    Array.from(node.childNodes).forEach(walkNode);
  };

  domNodes.forEach(walkNode);
  flushInline();

  return blocks;
};

export const hasImageNode = (nodes) => {
  if (!Array.isArray(nodes)) return false;
  return nodes.some((node) => {
    if (!node) return false;
    if (node.type === IMAGE) return Boolean(node.data?.src);
    return Array.isArray(node.children) && hasImageNode(node.children);
  });
};

export const deserializePlainTextHtml = (html) => {
  if (!html || typeof html !== 'string') return [];
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const body = parsed?.body;
  if (!body) return [];
  return extractBlocks(Array.from(body.childNodes));
};
