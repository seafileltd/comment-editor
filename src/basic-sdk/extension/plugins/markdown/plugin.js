import { Editor, Transforms, Range } from '@seafile/slate';
import { COMMENT_EDITOR } from '../../../constants';
import { HEADER1, UNORDERED_LIST, BLOCKQUOTE, TEXT_STYLE_MAP, PARAGRAPH } from '../../constants';
import { getSelectedNodeByType } from '../../core';
import { setBlockQuoteType } from '../blockquote/helpers';
import { toggleList } from '../list/transforms';

// Title shortcut
const TITLE_SHORT_CUT = {
  '#': HEADER1,
};

// List shortcut
const LIST_SHORT_CUT = {
  '*': UNORDERED_LIST,
  '-': UNORDERED_LIST,
};

// Reference shortcut key
const REFERENCE_SHORT_CUT = {
  '>': BLOCKQUOTE
};

const KEY_TO_TYPE_FOR_SPACE_DEFAULT_EDITOR = {
  ...TITLE_SHORT_CUT,
  ...LIST_SHORT_CUT,
  ...REFERENCE_SHORT_CUT
};

const KEY_TO_TYPE_FOR_SPACE_COMMENT_EDITOR = {
  ...LIST_SHORT_CUT,
};

const KEY_TO_INLINE_TYPE_FOR_SPACE = {
  // Inline shortcut keys
  '**': TEXT_STYLE_MAP.BOLD,
  '*': TEXT_STYLE_MAP.ITALIC,
  '***': TEXT_STYLE_MAP.BOLD_ITALIC,
};

const getBeforeText = (editor) => {
  const { selection } = editor;
  if (selection == null) return { beforeText: '', range: null, isFirstLeaf: false };
  const { anchor, focus } = selection;
  const lastIndex = focus.path[focus.path.length - 1];
  const range = {
    anchor,
    focus: {
      path: focus.path,
      offset: 0,
    }
  };
  const beforeText = Editor.string(editor, range) || '';
  return { beforeText, range, isFirstLeaf: lastIndex === 0 };
};

const withMarkDown = (editor) => {
  const { insertText } = editor;
  const newEditor = editor;
  const KEY_TO_TYPE_FOR_SPACE = newEditor.editorType === COMMENT_EDITOR ? KEY_TO_TYPE_FOR_SPACE_COMMENT_EDITOR : KEY_TO_TYPE_FOR_SPACE_DEFAULT_EDITOR;

  // When entering a space, convert markdown
  newEditor.insertText = text => {
    const { selection } = editor;
    if (selection == null) return insertText(text);
    if (Range.isExpanded(selection)) return insertText(text);
    if (getSelectedNodeByType(editor, PARAGRAPH) == null) return insertText(text); // It must be in paragraph
    if (text !== ' ') return insertText(text); // The value must be an input space

    // Gets the text before the space
    const { beforeText, range, isFirstLeaf } = getBeforeText(editor);
    if (!beforeText || !range) return insertText(text);

    // Based on the keyword, find the type of element you want to convert
    const type = isFirstLeaf ? KEY_TO_TYPE_FOR_SPACE[beforeText.trim()] : null;
    const italicAndBoldType = KEY_TO_INLINE_TYPE_FOR_SPACE[beforeText.slice(-3)];
    const boldType = KEY_TO_INLINE_TYPE_FOR_SPACE[beforeText.slice(-2)];
    const italicType = KEY_TO_INLINE_TYPE_FOR_SPACE[beforeText.slice(-1)];
    if (!type && !boldType && !italicType && !italicAndBoldType) return insertText(text);

    const applyInlineMarks = (marks, startOffset, endOffset, delimiterLength) => {
      const newText = beforeText.slice(startOffset + delimiterLength, endOffset - delimiterLength);
      if (!newText) return false;

      const prevMarks = Editor.marks(editor) || {};
      Transforms.delete(editor, {
        at: {
          anchor: {
            path: range.focus.path,
            offset: startOffset
          },
          focus: { ...selection.focus }
        },
        voids: true
      });

      marks.forEach(mark => Editor.addMark(editor, mark, true));
      insertText(newText);
      marks.forEach((mark) => {
        if (!prevMarks[mark]) {
          Editor.removeMark(editor, mark);
        }
      });
      return true;
    };

    if (italicAndBoldType === TEXT_STYLE_MAP.BOLD_ITALIC) {
      const restStr = beforeText?.slice(0, beforeText.length - 3);
      const startOffset = restStr?.lastIndexOf('***');
      const endOffset = beforeText?.lastIndexOf('***') + 3;

      if (startOffset !== -1) {
        if (applyInlineMarks([TEXT_STYLE_MAP.BOLD, TEXT_STYLE_MAP.ITALIC], startOffset, endOffset, 3)) {
          return;
        }
        return insertText(text);
      }
    }

    if (boldType === TEXT_STYLE_MAP.BOLD) {
      const restStr = beforeText.slice(0, beforeText.length - 2);
      const startOffset = restStr.lastIndexOf('**');
      const endOffset = beforeText.lastIndexOf('**') + 2;

      if (startOffset === -1) {
        return insertText(text);
      }

      if (applyInlineMarks([boldType.toLowerCase()], startOffset, endOffset, 2)) {
        return;
      }
      return insertText(text);
    }

    // demos
    // 1 '*'
    // 2 'acd * add *'
    if (italicType === TEXT_STYLE_MAP.ITALIC) {
      const restStr = beforeText?.slice(0, beforeText.length - 1);
      const startOffset = restStr?.lastIndexOf('*');
      const endOffset = beforeText?.lastIndexOf('*') + 1;

      if (startOffset === -1 && restStr.length > 0) {
        return insertText(text);
      }

      if (startOffset !== -1) {
        if (applyInlineMarks([italicType.toLowerCase()], startOffset, endOffset, 1)) {
          return;
        }
        return insertText(text);
      }
    }

    if (!type) return insertText(text);

    // Delete element
    Transforms.select(editor, range);
    Transforms.delete(editor);

    if (type === UNORDERED_LIST) {
      toggleList(editor, type, null, false);
      return;
    }

    if (type === BLOCKQUOTE) {
      setBlockQuoteType(editor, false);
      return;
    }

    Transforms.setNodes(editor, { type });
  };

  return newEditor;
};

export default withMarkDown;
