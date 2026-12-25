/** @jsx jsx */
import { MarkDownPlugin } from '../../../../src/basic-sdk/extension/plugins';
import { jsx, createSdocEditor, formatChildren } from '../../../core';

describe('toggle code-block test', () => {

  it('blockquote', () => {
    const input = (
      <editor>
        <hp><htext><cursor />aaaa</htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hblockquote>
          <hp>
            <htext>aaaa</htext>
          </hp>
        </hblockquote>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText('>');
    editor.insertText(' ');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('bold', () => {
    const input = (
      <editor>
        <hp><htext><cursor /></htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hp>
          <htext bold={true}>bbb</htext>
        </hp>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText('**bbb**');
    editor.insertText(' ');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('italic', () => {
    const input = (
      <editor>
        <hp><htext><cursor /></htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hp>
          <htext italic={true}>bbb</htext>
        </hp>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText('*bbb*');
    editor.insertText(' ');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('bold and italic', () => {
    const input = (
      <editor>
        <hp><htext><cursor /></htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hp>
          <htext italic={true} bold={true}>bbb</htext>
        </hp>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText('***bbb***');
    editor.insertText(' ');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('unordered_list', () => {
    const input = (
      <editor>
        <hp><htext><cursor /></htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hul>
          <hli>
            <hp>bbb</hp>
          </hli>
        </hul>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText('*');
    editor.insertText(' ');
    editor.insertText('bbb');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('restores normal style after bold markdown shortcut', () => {
    const input = (
      <editor>
        <hp><htext><cursor /></htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hp>
          <htext>Normal </htext>
          <htext bold={true}>bold</htext>
          <htext> next</htext>
        </hp>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText('Normal **bold**');
    editor.insertText(' ');
    editor.insertText(' ');
    editor.insertText('next');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('restores normal style after italic and bold-italic markdown shortcuts', () => {
    const input = (
      <editor>
        <hp><htext><cursor /></htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hp>
          <htext italic={true}>it</htext>
          <htext> and </htext>
          <htext bold={true} italic={true}>both</htext>
          <htext> done</htext>
        </hp>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText('*it*');
    editor.insertText(' ');
    editor.insertText(' and ***both***');
    editor.insertText(' ');
    editor.insertText(' done');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('preserves existing italic mark after converting bold shortcut inside italic text', () => {
    const input = (
      <editor>
        <hp><htext italic={true}>hello **aa**<cursor /></htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hp>
          <htext italic={true}>hello </htext>
          <htext bold={true} italic={true}>aa</htext>
          <htext italic={true}> world</htext>
        </hp>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText(' ');
    editor.insertText(' world');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('supports multiple inline shortcuts in the same paragraph', () => {
    const input = (
      <editor>
        <hp><htext><cursor /></htext></hp>
      </editor>
    );

    const output = (
      <editor>
        <hp>
          <htext bold={true}>first</htext>
          <htext> mid </htext>
          <htext bold={true}>second</htext>
          <htext> end</htext>
        </hp>
      </editor>
    );

    const plugins = [MarkDownPlugin.editorPlugin];
    const editor = createSdocEditor(input, plugins);

    editor.insertText('**first**');
    editor.insertText(' ');
    editor.insertText(' mid **second**');
    editor.insertText(' ');
    editor.insertText(' end');
    expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
  });

  it('ignores unmatched or empty asterisk delimiters', () => {
    ['abc***', '****', '******'].forEach((raw) => {
      const input = (
        <editor>
          <hp><htext><cursor /></htext></hp>
        </editor>
      );

      const output = (
        <editor>
          <hp><htext>{`${raw} `}</htext></hp>
        </editor>
      );

      const plugins = [MarkDownPlugin.editorPlugin];
      const editor = createSdocEditor(input, plugins);

      editor.insertText(raw);
      editor.insertText(' ');
      expect(formatChildren(editor.children)).toEqual(formatChildren(output.children));
    });
  });
});
