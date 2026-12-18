import BlockquotePlugin from './blockquote';
import HtmlPlugin from './html';
import ImagePlugin from './image';
import LinkPlugin from './link';
import ListPlugin from './list';
import MarkDownPlugin from './markdown';
import MentionPlugin from './mention';
import ParagraphPlugin from './paragraph';
import PlainTextPlugin from './plain-text';
import TextPlugin from './text-style';

const CommentPlugins = [
  MarkDownPlugin,
  HtmlPlugin,
  ParagraphPlugin,
  TextPlugin,
  ListPlugin,
  ImagePlugin,
  LinkPlugin,
  MentionPlugin,
  BlockquotePlugin,
];

const PlainTextCommentPlugins = [
  ParagraphPlugin,
  ImagePlugin,
  MentionPlugin,
  PlainTextPlugin,
];

export {
  MarkDownPlugin,
  LinkPlugin,
  BlockquotePlugin,
  ListPlugin,
  ImagePlugin,
  TextPlugin,
  HtmlPlugin,
  ParagraphPlugin,
  MentionPlugin,
  PlainTextPlugin,
  CommentPlugins,
  PlainTextCommentPlugins,
};
