/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'multiDocument'} NoMultiDocumentJsdocMessageId */

// A Markdown heading of level two or deeper, after the `*` that starts a JSDoc line.
const headingLine = /^\s*\*?\s*#{2,}(?:\s|$)/u;

class MultiDocumentReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoMultiDocumentJsdocMessageId, []>>} context */
  constructor(context) {
    this.context = context;
    this.sourceCode = context.sourceCode;
  }

  reportComments() {
    for (const comment of this.sourceCode.getAllComments()) {
      if (this.isJsdoc(comment) && comment.value.split('\n').some((line) => headingLine.test(line))) {
        this.context.report({ loc: comment.loc, messageId: 'multiDocument' });
      }
    }
  }

  /**
   * `/** … *\/`, and not `/*** … *\/` nor a line comment.
   * @param {TSESTree.Comment} comment
   */
  isJsdoc(comment) {
    return comment.type === 'Block' && comment.value.startsWith('*') && !comment.value.startsWith('**');
  }
}

/** @type {TSESLint.RuleModule<NoMultiDocumentJsdocMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow a Markdown heading in a JSDoc comment, which then holds several documents',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-multi-document-jsdoc.md',
    },
    schema: [],
    messages: {
      multiDocument:
        'A heading in a JSDoc comment means it holds more than one document. Move each section to the declaration it is about: the class keeps its contract, a method its behaviour, a field its reason.',
    },
  },
  create(context) {
    const reporter = new MultiDocumentReporter(context);
    return {
      Program: () => reporter.reportComments(),
    };
  },
};
