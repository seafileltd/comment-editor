import React, { act } from 'react';
import { initReactI18next } from 'react-i18next';
import i18n from 'i18next';
import { createRoot } from 'react-dom/client';
import SeafileCommentEditor from '../../src/pages/seafile-comment-editor';

let mockCapturedEditors = [];

jest.mock('@seafile/slate-react', () => {
  const React = require('react');
  const actual = jest.requireActual('@seafile/slate-react');
  return {
    ...actual,
    Slate: (props) => {
      mockCapturedEditors.push(props.editor);
      return React.createElement(actual.Slate, props);
    },
  };
});

jest.mock('../../src/basic-sdk/components/tooltip', () => () => null);

describe('SeafileCommentEditor toolMenus-driven plain-text mode', () => {
  let container;
  let root;
  let previousActEnvironment;

  beforeAll(async () => {
    if (!i18n.isInitialized) {
      await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { 'comment-editor': {} } },
      });
    }
  });

  beforeEach(() => {
    mockCapturedEditors = [];
    previousActEnvironment = global.IS_REACT_ACT_ENVIRONMENT;
    global.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    global.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  });

  it('enables plain-text mode for toolMenus={["image"]} and preserves editor instance across re-renders', async () => {
    const insertContent = jest.fn();
    const renderEditor = () => (
      <SeafileCommentEditor
        type="comment"
        settings={{ name: 'Test User', mediaUrl: '/media/' }}
        hiddenUserInfo={true}
        toolMenus={['image']}
        insertContent={insertContent}
      />
    );

    await act(async () => root.render(renderEditor()));
    const firstEditor = mockCapturedEditors[mockCapturedEditors.length - 1];

    await act(async () => {
      firstEditor.insertText('Normal **bold**');
      firstEditor.insertText(' ');
      firstEditor.insertText(' ');
      firstEditor.insertText('after');
    });

    expect(firstEditor.children[0].children).toHaveLength(1);
    expect(firstEditor.children[0].children[0].text).toBe('Normal **bold**  after');
    expect(firstEditor.children[0].children[0].bold).toBeUndefined();

    // Re-render with a fresh inline toolMenus={['image']} array reference
    await act(async () => root.render(renderEditor()));
    const secondEditor = mockCapturedEditors[mockCapturedEditors.length - 1];
    expect(secondEditor).toBe(firstEditor);

    await act(async () => container.querySelector('.sdoc-comment-btn').click());
    expect(insertContent).toHaveBeenCalledTimes(1);
    expect(insertContent.mock.calls[0][0]).toContain('Normal \\*\\*bold\\*\\*');
  });
});
