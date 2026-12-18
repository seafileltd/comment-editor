import { Editor, Node, Transforms } from '@seafile/slate';
import { ReactEditor } from '@seafile/slate-react';
import { createCommentEditor } from '../../../../src/basic-sdk/extension';
import { IMAGE, IMAGE_BLOCK, MENTION, MENTION_TEMP, PARAGRAPH } from '../../../../src/basic-sdk/extension/constants';
import { sanitizePlainTextNodes, sanitizePlainTextDocument } from '../../../../src/basic-sdk/extension/plugins/plain-text';
import withNodeId from '../../../../src/basic-sdk/node-id';
import mdToHtml from '../../../../src/basic-sdk/slate-convert/md-to-html';
import slateToMdString from '../../../../src/basic-sdk/slate-convert/slate-to-md';
import EventProxy from '../../../../src/basic-sdk/utils/event-handler';

const createEditorWithParagraph = (options = {}, text = '') => {
  const editor = withNodeId(createCommentEditor(options));
  editor.children = [
    {
      id: 'p1',
      type: PARAGRAPH,
      children: [{ id: 't1', text }],
    },
  ];
  Transforms.select(editor, Editor.end(editor, []));
  return editor;
};

describe('CommentEditor disableRichText mode', () => {
  it('keeps default rich-text markdown behavior unchanged when disableRichText is false or omitted', () => {
    const editor = createEditorWithParagraph();
    editor.insertText('**bold**');
    editor.insertText(' ');

    expect(editor.children[0].children[0]).toMatchObject({
      text: 'bold',
      bold: true,
    });
    expect(typeof editor.toggleTextBold).toBe('function');
  });

  it('does not convert markdown bold, italic, heading, list, or blockquote shortcuts when disableRichText is true', () => {
    const cases = [
      ['Normal **bold**', ' ', 'next', 'Normal **bold** next'],
      ['*italic*', ' ', 'word', '*italic* word'],
      ['***both***', ' ', 'word', '***both*** word'],
      ['#', ' ', 'heading', '# heading'],
      ['*', ' ', 'bullet', '* bullet'],
      ['-', ' ', 'dash', '- dash'],
      ['1.', ' ', 'ordered', '1. ordered'],
      ['>', ' ', 'quote', '> quote'],
    ];

    cases.forEach(([beforeSpace, space, afterSpace, expected]) => {
      const editor = createEditorWithParagraph({ disableRichText: true });
      editor.insertText(beforeSpace);
      editor.insertText(space);
      editor.insertText(afterSpace);

      expect(editor.children).toHaveLength(1);
      expect(editor.children[0].type).toBe(PARAGRAPH);
      expect(editor.children[0].children).toHaveLength(1);
      expect(editor.children[0].children[0].text).toBe(expected);
      expect(editor.children[0].children[0].bold).toBeUndefined();
      expect(editor.children[0].children[0].italic).toBeUndefined();
    });
  });

  it('serializes plain-text asterisks safely so rendered HTML stays plain text', async () => {
    const editor = createEditorWithParagraph({ disableRichText: true });
    editor.insertText('Normal **bold**');
    editor.insertText(' ');
    editor.insertText('after');

    const mdString = slateToMdString(editor.children);
    const html = String(await mdToHtml.process(mdString));

    expect(html).not.toContain('<strong>');
    expect(html).toContain('Normal **bold** after');
  });

  it('ignores addMark and formatting keyboard shortcuts without throwing', () => {
    const editor = createEditorWithParagraph({ disableRichText: true }, 'hello');
    const eventProxy = new EventProxy(editor);

    Editor.addMark(editor, 'bold', true);
    editor.insertText(' world');
    expect(editor.children[0].children.every(leaf => !leaf.bold)).toBe(true);

    const shortcuts = [
      { key: 'b', ctrlKey: true },
      { key: 'i', ctrlKey: true },
      { key: 'k', ctrlKey: true },
      { key: '.', altKey: true },
      { key: ',', altKey: true },
    ];

    shortcuts.forEach((evtInit) => {
      const preventDefault = jest.fn();
      const event = { ...evtInit, preventDefault };
      expect(() => eventProxy.onKeyDown(event)).not.toThrow();
    });

    expect(editor.children[0].children.every(leaf => !leaf.bold && !leaf.italic)).toBe(true);
  });

  it('handles Tab without adding paragraph indent', () => {
    const editor = createEditorWithParagraph({ disableRichText: true }, 'hello');
    Transforms.select(editor, Editor.start(editor, []));
    const preventDefault = jest.fn();

    editor.handleTab({ key: 'Tab', keyCode: 9, which: 9, preventDefault });

    expect(preventDefault).toHaveBeenCalled();
    expect(editor.children[0].indent).toBeUndefined();
    expect(editor.children[0].children[0].text).toBe('  hello');
  });

  it('pastes rich HTML and URLs as plain text', () => {
    const editor = createEditorWithParagraph({ disableRichText: true });

    const htmlPasteData = {
      types: ['text/html', 'text/plain'],
      files: [],
      getData: (type) => {
        if (type === 'text/html') return '<p><strong>Bold</strong> and <a href="https://example.com">link</a></p>';
        if (type === 'text/plain') return 'Bold and link';
        return '';
      },
    };
    editor.insertData(htmlPasteData);
    expect(editor.children[0].children[0].text).toBe('Bold and link');
    expect(editor.children[0].children[0].bold).toBeUndefined();

    const urlPasteData = {
      types: ['text/plain'],
      files: [],
      getData: (type) => (type === 'text/plain' ? ' https://seatable.io' : ''),
    };
    editor.insertData(urlPasteData);
    expect(editor.children[0].children).toHaveLength(1);
    expect(editor.children[0].children[0].text).toBe('Bold and link https://seatable.io');
  });

  it('keeps both plain text and images when pasting rich HTML with <img> and strips other formatting', () => {
    const editor = createEditorWithParagraph({ disableRichText: true });

    const mixedHtmlPasteData = {
      types: ['text/html', 'text/plain'],
      files: [],
      getData: (type) => {
        if (type === 'text/html') {
          return '<style>.x{color:red}</style><blockquote><p><strong>caption</strong> <a href="https://example.com"><img src="https://example.com/pic.png" /></a></p></blockquote>';
        }
        if (type === 'text/plain') return 'caption';
        return '';
      },
    };

    editor.insertData(mixedHtmlPasteData);

    expect(editor.children.every(block => block.type === PARAGRAPH)).toBe(true);
    expect(editor.children.every(block => block.children.every(leaf => !leaf.bold && !leaf.italic && leaf.type !== 'link'))).toBe(true);

    const mdString = slateToMdString(editor.children);
    expect(mdString).toContain('caption');
    expect(mdString).toContain('![](https://example.com/pic.png)');
    expect(mdString).not.toContain('**caption**');
    expect(mdString).not.toContain('>');
  });

  it('keeps both text and image across multiple HTML blocks on paste and submit', () => {
    const editor = createEditorWithParagraph({ disableRichText: true });

    const multiBlockHtmlPasteData = {
      types: ['text/html', 'text/plain'],
      files: [],
      getData: (type) => {
        if (type === 'text/html') {
          return '<div><h2><em>caption</em></h2><p><img src="https://example.com/a.png" /></p></div>';
        }
        if (type === 'text/plain') return 'caption';
        return '';
      },
    };

    editor.insertData(multiBlockHtmlPasteData);

    const mdString = slateToMdString(editor.children);
    expect(mdString).toContain('caption');
    expect(mdString).toContain('![](https://example.com/a.png)');
    expect(mdString).not.toContain('#');
    expect(mdString).not.toContain('*caption*');
  });

  it('strips rich formatting from pasted Slate fragments while preserving images and mentions', () => {
    const editor = createEditorWithParagraph({ disableRichText: true });

    const richFragment = [
      {
        type: 'blockquote',
        children: [
          {
            type: PARAGRAPH,
            indent: true,
            children: [
              { text: 'Quoted ', bold: true, italic: true },
              { type: 'link', href: 'https://example.com', children: [{ text: 'site', bold: true }] },
            ],
          },
        ],
      },
      {
        type: 'unordered_list',
        children: [
          {
            type: 'list_item',
            children: [{ type: PARAGRAPH, children: [{ text: 'item 1', code: true }] }],
          },
        ],
      },
      {
        type: PARAGRAPH,
        children: [
          { text: '' },
          { type: IMAGE, data: { src: 'https://example.com/a.png' }, children: [{ text: '' }] },
          { text: '' },
          { type: MENTION, data: { username: 'alice' }, children: [{ text: '@Alice', bold: true }] },
          { text: '' },
        ],
      },
    ];

    const encoded = window.btoa(encodeURIComponent(JSON.stringify(richFragment)));
    const slatePasteData = {
      types: ['application/x-slate-fragment'],
      files: [],
      getData: (type) => (type === 'application/x-slate-fragment' ? encoded : ''),
    };

    editor.insertData(slatePasteData);

    expect(editor.children).toHaveLength(3);
    expect(editor.children[0].type).toBe(PARAGRAPH);
    expect(editor.children[0].indent).toBeUndefined();
    expect(Node.string(editor.children[0])).toBe('Quoted site');
    expect(editor.children[0].children.every(leaf => !leaf.bold && !leaf.italic)).toBe(true);

    expect(editor.children[1].type).toBe(PARAGRAPH);
    expect(Node.string(editor.children[1])).toBe('item 1');
    expect(editor.children[1].children.every(leaf => !leaf.code)).toBe(true);

    expect(editor.children[2].type).toBe(PARAGRAPH);
    const imageNode = editor.children[2].children.find(n => n.type === IMAGE);
    const mentionNode = editor.children[2].children.find(n => n.type === MENTION);
    expect(imageNode).toMatchObject({ type: IMAGE, data: { src: 'https://example.com/a.png' } });
    expect(mentionNode).toMatchObject({ type: MENTION, data: { username: 'alice' } });
    expect(mentionNode.children[0].bold).toBeUndefined();
  });

  it('keeps @ mention and image inline/void behaviors working in disableRichText mode', () => {
    const editor = createEditorWithParagraph({ disableRichText: true });

    expect(editor.isInline({ type: IMAGE })).toBe(true);
    expect(editor.isVoid({ type: IMAGE })).toBe(true);
    expect(editor.isInline({ type: MENTION })).toBe(true);
    expect(editor.isInline({ type: MENTION_TEMP })).toBe(true);

    const focusSpy = jest.spyOn(ReactEditor, 'focus').mockImplementation(() => {});
    try {
      editor.insertText('@');
      const hasMentionTemp = editor.children[0].children.some(n => n.type === MENTION_TEMP);
      expect(hasMentionTemp).toBe(true);
    } finally {
      focusSpy.mockRestore();
    }
  });

  it('sanitizes document nodes preserving image_block and stripping formatting', () => {
    const sanitized = sanitizePlainTextDocument([
      { type: 'header1', children: [{ text: 'Title', bold: true }] },
      { type: IMAGE_BLOCK, children: [{ text: '' }, { type: IMAGE, data: { src: '/a.png' }, children: [{ text: '' }] }, { text: '' }] },
    ]);

    expect(sanitized).toEqual([
      { type: PARAGRAPH, children: [{ text: 'Title' }] },
      { type: IMAGE_BLOCK, children: [{ text: '' }, { type: IMAGE, data: { src: '/a.png' }, children: [{ text: '' }] }, { text: '' }] },
    ]);

    expect(sanitizePlainTextNodes([{ type: 'link', href: 'https://a.com', children: [{ text: 'a', bold: true }] }])).toEqual([
      { text: 'a' },
    ]);
  });
});
