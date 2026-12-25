import { Text, Node } from '@seafile/slate';
import isHotkey from 'is-hotkey';
import slugid from 'slugid';
import { getSlateFragmentAttribute } from '../../../utils/document-utils';
import { CLIPBOARD_FORMAT_KEY, IMAGE, IMAGE_BLOCK, MENTION, MENTION_TEMP, LINK, PARAGRAPH } from '../../constants';
import { generateDefaultParagraph } from '../../core';
import { deserializeHtml } from '../html/helper';
import imageRule from '../html/rules/image';
import paragraphRule from '../html/rules/paragraph';

const INLINE_TYPES = [IMAGE, MENTION, MENTION_TEMP, LINK];
const HTML_IMG_REGEX = /<img[\s>]/i;

const plainTextRule = (element) => {
  if (element.nodeType === 3) {
    return { id: slugid.nice(), text: element.nodeValue };
  }
  return;
};

const PLAIN_TEXT_HTML_RULES = [imageRule, paragraphRule, plainTextRule];

const sanitizeTextLeaf = (node) => ({
  ...(node.id ? { id: node.id } : {}),
  text: node.text || '',
});

const sanitizeInlineNodes = (children = []) => {
  const result = [];
  children.forEach((child) => {
    if (!child) return;

    if (Text.isText(child)) {
      result.push(sanitizeTextLeaf(child));
    } else if (child.type === IMAGE) {
      if (child.data?.src?.trim()) {
        const textChild = child.children?.[0] ? sanitizeTextLeaf(child.children[0]) : { text: '' };
        result.push({ ...child, children: [textChild] });
      }
    } else if (child.type === MENTION) {
      const mentionChildren = child.children?.length
        ? child.children.map(item => (Text.isText(item) ? sanitizeTextLeaf(item) : { text: Node.string(item) }))
        : [{ text: '' }];
      result.push({ ...child, children: mentionChildren });
    } else if (Array.isArray(child.children)) {
      result.push(...sanitizeInlineNodes(child.children));
    }
  });
  return result;
};

const isBlockElement = (node) => Boolean(
  node && !Text.isText(node) && Array.isArray(node.children) && !INLINE_TYPES.includes(node.type)
);

const createCleanParagraph = (children, id) => ({
  ...(id ? { id } : {}),
  type: PARAGRAPH,
  children: children.length > 0 ? children : [{ text: '' }],
});

const sanitizeBlockNode = (node) => {
  if (!node) return [];
  if (Text.isText(node)) return [sanitizeTextLeaf(node)];
  if (INLINE_TYPES.includes(node.type)) return sanitizeInlineNodes([node]);

  if (node.type === IMAGE_BLOCK) {
    const cleanChildren = sanitizeInlineNodes(node.children);
    return [{
      ...(node.id ? { id: node.id } : {}),
      type: IMAGE_BLOCK,
      children: cleanChildren.length > 0 ? cleanChildren : [{ text: '' }],
    }];
  }

  if (node.type === PARAGRAPH) {
    return [createCleanParagraph(sanitizeInlineNodes(node.children), node.id)];
  }

  if (Array.isArray(node.children)) {
    const blocks = [];
    let pendingInline = [];
    const flushInline = () => {
      if (pendingInline.length > 0) {
        blocks.push(createCleanParagraph(pendingInline));
        pendingInline = [];
      }
    };

    node.children.forEach((child) => {
      if (isBlockElement(child)) {
        flushInline();
        blocks.push(...sanitizeBlockNode(child));
      } else {
        pendingInline.push(...sanitizeInlineNodes([child]));
      }
    });
    flushInline();
    return blocks;
  }

  return [];
};

const hasImageNode = (nodes) => Array.isArray(nodes) && nodes.some(
  node => node && ((node.type === IMAGE && Boolean(node.data?.src?.trim())) || hasImageNode(node.children))
);

export const sanitizePlainTextNodes = (nodes) => {
  if (!Array.isArray(nodes) || nodes.length === 0) return [];
  return nodes.flatMap(sanitizeBlockNode);
};

export const sanitizePlainTextDocument = (nodes) => {
  const sanitized = sanitizePlainTextNodes(nodes);
  if (sanitized.length === 0) return [generateDefaultParagraph()];
  return sanitized.map(node => (
    node.type === PARAGRAPH || node.type === IMAGE_BLOCK ? node : createCleanParagraph([node])
  ));
};

const withPlainText = (editor) => {
  const { insertData, insertFragment } = editor;
  const newEditor = editor;

  newEditor.addMark = () => {};

  newEditor.handleTab = (event) => {
    event.preventDefault();
    if (isHotkey('tab', event)) {
      newEditor.insertText('  ');
    }
  };

  newEditor.insertData = (data) => {
    const hasImageFile = data.types?.includes('Files') && data.files?.[0]?.type?.includes(IMAGE);
    const hasSlateFragment = Boolean(
      data.getData(`application/${CLIPBOARD_FORMAT_KEY}`) || getSlateFragmentAttribute(data)
    );
    if (hasImageFile || hasSlateFragment) {
      insertData(data);
      return;
    }

    const htmlContent = data.getData('text/html') || '';
    if (htmlContent && HTML_IMG_REGEX.test(htmlContent)) {
      const nodes = deserializeHtml(htmlContent, PLAIN_TEXT_HTML_RULES);
      if (hasImageNode(nodes)) {
        newEditor.insertFragment(nodes);
        return;
      }
    }

    insertData(data);
  };

  newEditor.insertFragment = (data) => {
    const sanitizedData = sanitizePlainTextNodes(data);
    if (sanitizedData.length === 0) return;
    return insertFragment(sanitizedData);
  };

  return newEditor;
};

export default withPlainText;
