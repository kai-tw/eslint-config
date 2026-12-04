/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */
import BindingRenamer from '../support/binding-renamer.js';

/** @typedef {'missingSuffix' | 'notAnError' | 'renameClass'} ErrorSuffixMessageId */

/**
 * What a class descends from, as far as the file tells:
 * - `error`: an error class, which is `Error`, one of the built-in errors, a class of this
 *   file that descends from one, or a class from elsewhere whose name ends in `Error`;
 * - `other`: something that is not an error: no superclass, a class of this file that is
 *   not an error, or a global that is not one;
 * - `unknown`: a class from elsewhere that the name does not settle.
 * @typedef {'error' | 'other' | 'unknown'} Lineage
 */

const suffix = 'Error';
const builtInErrors = new Set([
  'Error',
  'AggregateError',
  'DOMException',
  'EvalError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'TypeError',
  'URIError',
]);

class ErrorSuffixReporter {
  /** @param {Readonly<TSESLint.RuleContext<ErrorSuffixMessageId, []>>} context */
  constructor(context) {
    this.context = context;
    this.renamer = new BindingRenamer(context.sourceCode);
  }

  /** @param {TSESTree.ClassDeclaration | TSESTree.ClassExpression} node */
  reportClass(node) {
    if (node.id === null) {
      return;
    }
    const { name } = node.id;
    const lineage = this.lineageOf(node, new Set());
    const hasSuffix = name.endsWith(suffix);
    if (lineage === 'error' && !hasSuffix) {
      const expected = this.expectedName(name);
      const rename = node.type === 'ClassDeclaration' ? this.renamer.planRename(node, name, expected) : null;
      this.context.report({
        node: node.id,
        messageId: 'missingSuffix',
        data: { name, expected },
        suggest: rename === null ? [] : [{ messageId: 'renameClass', data: { name, expected }, fix: rename }],
      });
    } else if (lineage === 'other' && hasSuffix) {
      this.context.report({ node: node.id, messageId: 'notAnError', data: { name } });
    }
  }

  /**
   * The name with the suffix: `LanternOut` is `LanternOutError`, and `LanternException`
   * is `LanternError`.
   * @param {string} name
   */
  expectedName(name) {
    const exception = 'Exception';
    return name.endsWith(exception) ? `${name.slice(0, -exception.length)}${suffix}` : `${name}${suffix}`;
  }

  /**
   * @param {TSESTree.ClassDeclaration | TSESTree.ClassExpression} node
   * @param {Set<TSESTree.Node>} seen the classes on the way up, so that a cycle ends the climb
   * @returns {Lineage}
   */
  lineageOf(node, seen) {
    const base = node.superClass;
    if (base === null) {
      return 'other';
    }
    if (seen.has(node)) {
      return 'unknown';
    }
    seen.add(node);
    if (base.type === 'Identifier') {
      return this.lineageOfName(base.name, node, seen);
    }
    if (base.type === 'MemberExpression' && !base.computed && base.property.type === 'Identifier') {
      return this.lineageByName(base.property.name);
    }
    return 'unknown';
  }

  /**
   * @param {string} name the name of the superclass
   * @param {TSESTree.ClassDeclaration | TSESTree.ClassExpression} owner the class that extends it
   * @param {Set<TSESTree.Node>} seen
   * @returns {Lineage}
   */
  lineageOfName(name, owner, seen) {
    const variable = this.findVariable(name, owner);
    const definition = variable?.defs[0];
    if (definition?.type === 'ClassName') {
      return this.lineageOf(definition.node, seen);
    }
    if (builtInErrors.has(name)) {
      return 'error';
    }
    if (variable !== null && variable.defs.length === 0 && !name.endsWith(suffix)) {
      return 'other';
    }
    return this.lineageByName(name);
  }

  /**
   * A class from elsewhere follows the same rule as this file does, so its name settles it.
   * @param {string} name
   * @returns {Lineage}
   */
  lineageByName(name) {
    return name.endsWith(suffix) ? 'error' : 'unknown';
  }

  /**
   * @param {string} name
   * @param {TSESTree.Node} from
   */
  findVariable(name, from) {
    /** @type {TSESLint.Scope.Scope | null} */
    let scope = this.context.sourceCode.getScope(from);
    while (scope !== null) {
      const variable = scope.set.get(name);
      if (variable !== undefined) {
        return variable;
      }
      scope = scope.upper;
    }
    return null;
  }
}

/** @type {TSESLint.RuleModule<ErrorSuffixMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    hasSuggestions: true,
    docs: {
      description: 'Name an error class with the suffix Error, and use that suffix only for error classes',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/require-error-suffix.md',
    },
    schema: [],
    messages: {
      missingSuffix: '`{{name}}` extends an error class, so its name ends in `Error`: `{{expected}}`.',
      notAnError: '`{{name}}` ends in `Error` but does not extend an error class. Extend `Error`, or rename it.',
      renameClass: 'Rename `{{name}}` to `{{expected}}`, here and in every use of it in this file.',
    },
  },
  create(context) {
    const reporter = new ErrorSuffixReporter(context);
    return {
      ClassDeclaration: (node) => reporter.reportClass(node),
      ClassExpression: (node) => reporter.reportClass(node),
    };
  },
};
