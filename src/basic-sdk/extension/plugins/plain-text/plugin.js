import { Text, Node } from '@seafile/slate';
import isHotkey from 'is-hotkey';
import { IMAGE, IMAGE_BLOCK, MENTION, MENTION_TEMP, LINK, PARAGRAPH } from '../../constants';
import { generateDefaultParagraph } from '../../core';

const INLINE_TYPES = [IMAGE, MENTION, MENTION_TEMP, LINK];

const sanitizeTextLeaf = (node) => {
  const cleanLeaf = { text: node.text || '' };
  if (node.id) {
    cleanLeaf.id = node.id;
  }
  return cleanLeaf;
};

const sanitizeInlineNodes = (children = []) => {
  const result = [];
  children.forEach((child) => {
    if (!child) return;

    if (Text.isText(child)) {
      result.push(sanitizeTextLeaf(child));
      return;
    }

    if (child.type === IMAGE) {
      const textChild = Array.isArray(child.children) && child.children[0]
        ? sanitizeTextLeaf(child.children[0])
        : { text: '' };
      result.push({
        ...child,
        children: [textChild],
      });
      return;
    }

    if (child.type === MENTION) {
      const mentionChildren = Array.isArray(child.children) && child.children.length > 0
        ? child.children.map((item) => (Text.isText(item) ? sanitizeTextLeaf(item) : { text: Node.string(item) }))
        : [{ text: '' }];
      result.push({
        ...child,
        children: mentionChildren,
      });
      return;
    }

    if (Array.isArray(child.children)) {
      result.push(...sanitizeInlineNodes(child.children));
    }
  });
  return result;
};

const isBlockElement = (node) => {
  return Boolean(node && !Text.isText(node) && Array.isArray(node.children) && !INLINE_TYPES.includes(node.type));
};

const createCleanParagraph = (children, id) => {
  const cleanChildren = children.length > 0 ? children : [{ text: '' }];
  return {
    ...(id ? { id } : {}),
    type: PARAGRAPH,
    children: cleanChildren,
  };
};

const sanitizeBlockNode = (node) => {
  if (!node) return [];

  if (Text.isText(node)) {
    return [sanitizeTextLeaf(node)];
  }

  if (INLINE_TYPES.includes(node.type)) {
    return sanitizeInlineNodes([node]);
  }

  if (node.type === IMAGE_BLOCK) {
    const cleanChildren = sanitizeInlineNodes(node.children || []);
    return [{
      ...(node.id ? { id: node.id } : {}),
      type: IMAGE_BLOCK,
      children: cleanChildren.length > 0 ? cleanChildren : [{ text: '' }],
    }];
  }

  if (node.type === PARAGRAPH) {
    return [createCleanParagraph(sanitizeInlineNodes(node.children || []), node.id)];
  }

  if (Array.isArray(node.children)) {
    const hasBlockChildren = node.children.some(isBlockElement);
    if (hasBlockChildren) {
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

    return [createCleanParagraph(sanitizeInlineNodes(node.children), node.id)];
  }

  return [];
};

export const sanitizePlainTextNodes = (nodes) => {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return [];
  }

  const sanitized = [];
  nodes.forEach((node) => {
    sanitized.push(...sanitizeBlockNode(node));
  });
  return sanitized;
};

export const sanitizePlainTextDocument = (nodes) => {
  const sanitized = sanitizePlainTextNodes(nodes);
  if (sanitized.length === 0) {
    return [generateDefaultParagraph()];
  }
  return sanitized.map((node) => {
    if (node.type === PARAGRAPH || node.type === IMAGE_BLOCK) {
      return node;
    }
    return createCleanParagraph([node]);
  });
};

const withPlainText = (editor) => {
  const { insertFragment } = editor;
  const newEditor = editor;

  newEditor.addMark = () => {};

  newEditor.handleTab = (event) => {
    event.preventDefault();
    if (isHotkey('tab', event)) {
      newEditor.insertText('  ');
    }
  };

  newEditor.insertFragment = (data) => {
    const sanitizedData = sanitizePlainTextNodes(data);
    if (sanitizedData.length === 0) return;
    return insertFragment(sanitizedData);
  };

  return newEditor;
};

export default withPlainText;
