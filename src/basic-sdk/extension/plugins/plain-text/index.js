import withPlainText, { sanitizePlainTextNodes, sanitizePlainTextDocument } from './plugin';

const PlainTextPlugin = {
  type: 'plain_text',
  editorPlugin: withPlainText,
};

export {
  sanitizePlainTextNodes,
  sanitizePlainTextDocument,
};

export default PlainTextPlugin;
