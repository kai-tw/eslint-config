/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'suppression' | 'removeComment'} LintSuppressionMessageId */

// A comment that ESLint reads as a directive that switches rules off, as ESLint reads it:
// `eslint-disable` is for a block comment, the other two end the same way in either kind.
const disableDirective = /^(eslint-disable(?:-next-line|-line)?)(?:\s|$)/u;

class SuppressionReporter {
  /** @param {Readonly<TSESLint.RuleContext<LintSuppressionMessageId, []>>} context */
  constructor(context) {
    this.context = context;
  }

  reportComments() {
    for (const comment of this.context.sourceCode.getAllComments()) {
      const directive = disableDirective.exec(comment.value.trim())?.[1];
      if (directive === undefined) {
        continue;
      }
      this.context.report({
        loc: comment.loc,
        messageId: 'suppression',
        data: { directive },
        suggest: [
          {
            messageId: 'removeComment',
            data: { directive },
            fix: (fixer) => fixer.removeRange(this.removalRange(comment)),
          },
        ],
      });
    }
  }

  /**
   * What to cut so that the comment leaves nothing behind: the lines it fills when it has
   * them to itself, and otherwise the comment with the blanks that set it apart from the code.
   * @param {TSESTree.Comment} comment
   * @returns {[number, number]}
   */
  removalRange(comment) {
    const { text } = this.context.sourceCode;
    const [start, end] = comment.range;
    const lineStart = text.lastIndexOf('\n', start - 1) + 1;
    const lineBreak = text.indexOf('\n', end);
    const lineEnd = lineBreak === -1 ? text.length : lineBreak;
    const before = text.slice(lineStart, start);
    const after = text.slice(end, lineEnd);
    if (before.trim() === '' && after.trim() === '') {
      return [lineStart, lineBreak === -1 ? text.length : lineBreak + 1];
    }
    const blanksBefore = before.length - before.trimEnd().length;
    if (blanksBefore > 0) {
      return [start - blanksBefore, end];
    }
    return [start, end + after.length - after.trimStart().length];
  }
}

/** @type {TSESLint.RuleModule<LintSuppressionMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    hasSuggestions: true,
    docs: {
      description: 'Disallow comments that switch ESLint rules off',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-lint-suppression.md',
    },
    schema: [],
    messages: {
      suppression:
        "'{{directive}}' hides what a rule reports instead of fixing it. Change the code so the rule passes, or exempt the files in the config, with the reason beside it.",
      removeComment: "Remove the '{{directive}}' comment, so the rule reports again.",
    },
  },
  create(context) {
    const reporter = new SuppressionReporter(context);
    return { Program: () => reporter.reportComments() };
  },
};
