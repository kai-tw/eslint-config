/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'constAssertion' | 'stringUnion' | 'nullableStringUnion' | 'convertToEnum'} PreferEnumMessageId */

/** Statements that hold a declaration the suggestion can replace with an enum. */
const declarationParents = new Set([
  'Program',
  'BlockStatement',
  'StaticBlock',
  'TSModuleBlock',
  'ExportNamedDeclaration',
]);
const identifierName = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

class StringSetReporter {
  /** @param {Readonly<TSESLint.RuleContext<PreferEnumMessageId, []>>} context */
  constructor(context) {
    this.context = context;
  }

  /** @param {TSESTree.TSAsExpression} assertion */
  reportConstAssertion(assertion) {
    const { expression, typeAnnotation } = assertion;
    const isConstAssertion =
      typeAnnotation.type === 'TSTypeReference' &&
      typeAnnotation.typeName.type === 'Identifier' &&
      typeAnnotation.typeName.name === 'const';
    if (!isConstAssertion) {
      return;
    }
    if (expression.type !== 'ObjectExpression' && expression.type !== 'ArrayExpression') {
      return;
    }
    this.context.report({
      node: assertion,
      messageId: 'constAssertion',
      suggest: this.enumSuggestions(assertion, expression),
    });
  }

  /**
   * An enum for `const Name = { a: 'a', b: 'b' } as const`, when the object holds only
   * string and number literals under names an enum member can have. It is a suggestion,
   * not a fix: the type of the values changes from a literal to the enum member.
   * @param {TSESTree.TSAsExpression} assertion
   * @param {TSESTree.Expression} expression
   * @returns {TSESLint.ReportSuggestionArray<PreferEnumMessageId>}
   */
  enumSuggestions(assertion, expression) {
    const target = this.suggestionTarget(assertion);
    if (target === null || expression.type !== 'ObjectExpression') {
      return [];
    }
    const members = this.enumMembers(expression);
    if (members === null) {
      return [];
    }
    const { name, statement } = target;
    const indent = /^\s*/.exec(this.context.sourceCode.lines[statement.loc.start.line - 1])?.[0] ?? '';
    const body = members.map((member) => `${indent}  ${member},`).join('\n');
    return [
      {
        messageId: 'convertToEnum',
        data: { name },
        fix: (fixer) => fixer.replaceText(statement, `enum ${name} {\n${body}\n${indent}}`),
      },
    ];
  }

  /**
   * The statement `const Name = <assertion>;` when the assertion is the whole value of one
   * variable of its own, without a type annotation, in a place where an enum can stand.
   * @param {TSESTree.TSAsExpression} assertion
   * @returns {{ name: string, statement: TSESTree.VariableDeclaration } | null}
   */
  suggestionTarget(assertion) {
    const declarator = assertion.parent;
    if (
      declarator.type !== 'VariableDeclarator' ||
      declarator.init !== assertion ||
      declarator.id.type !== 'Identifier' ||
      declarator.id.typeAnnotation !== undefined
    ) {
      return null;
    }
    const statement = declarator.parent;
    return this.isOnlyConst(statement) ? { name: declarator.id.name, statement } : null;
  }

  /** @param {TSESTree.Node} statement */
  isOnlyConst(statement) {
    return (
      statement.type === 'VariableDeclaration' &&
      statement.kind === 'const' &&
      !statement.declare &&
      statement.declarations.length === 1 &&
      declarationParents.has(statement.parent.type)
    );
  }

  /**
   * The members `name = value` of an object of literals; null when anything else is in it.
   * @param {TSESTree.ObjectExpression} object
   * @returns {string[] | null}
   */
  enumMembers(object) {
    if (object.properties.length === 0) {
      return null;
    }
    /** @type {string[]} */
    const members = [];
    for (const property of object.properties) {
      const member = this.enumMember(property);
      if (member === null) {
        return null;
      }
      members.push(member);
    }
    return members;
  }

  /**
   * The member `name = value` for a property; null for anything but a plain name holding a literal.
   * @param {TSESTree.ObjectLiteralElement} property
   * @returns {string | null}
   */
  enumMember(property) {
    if (property.type !== 'Property' || property.kind !== 'init' || property.computed || property.method) {
      return null;
    }
    const name = this.memberName(property.key);
    const { value } = property;
    if (name === null || !this.isStringOrNumber(value)) {
      return null;
    }
    return `${name} = ${this.context.sourceCode.getText(value)}`;
  }

  /** @param {TSESTree.Node} value */
  isStringOrNumber(value) {
    return value.type === 'Literal' && (typeof value.value === 'string' || typeof value.value === 'number');
  }

  /**
   * The name of an enum member for a key; null for a key that is not a plain identifier.
   * @param {TSESTree.Node} key
   * @returns {string | null}
   */
  memberName(key) {
    if (key.type === 'Identifier') {
      return key.name;
    }
    if (key.type === 'Literal' && typeof key.value === 'string' && identifierName.test(key.value)) {
      return key.value;
    }
    return null;
  }

  /**
   * Reports a union of two or more string literals whose other members are only `null` or
   * `undefined`; one literal is not a set.
   * @param {TSESTree.TSUnionType} union
   */
  reportUnion(union) {
    const parts = this.partsOf(union);
    if (parts === null || parts.stringLiteralCount < 2) {
      return;
    }
    if (parts.emptyMembers.length === 0) {
      this.context.report({ node: union, messageId: 'stringUnion' });
      return;
    }
    this.context.report({
      node: union,
      messageId: 'nullableStringUnion',
      data: { emptyMembers: parts.emptyMembers.join(' | ') },
    });
  }

  /**
   * How many string literals a union has, and which of `null` and `undefined`; null when it
   * has a member of any other kind.
   * @param {TSESTree.TSUnionType} union
   * @returns {{ stringLiteralCount: number, emptyMembers: string[] } | null}
   */
  partsOf(union) {
    let stringLiteralCount = 0;
    /** @type {string[]} */
    const emptyMembers = [];
    for (const member of union.types) {
      if (this.isStringLiteral(member)) {
        stringLiteralCount += 1;
      } else if (member.type === 'TSNullKeyword') {
        emptyMembers.push('null');
      } else if (member.type === 'TSUndefinedKeyword') {
        emptyMembers.push('undefined');
      } else {
        return null;
      }
    }
    return { stringLiteralCount, emptyMembers };
  }

  /** @param {TSESTree.TypeNode} member */
  isStringLiteral(member) {
    return (
      member.type === 'TSLiteralType' &&
      member.literal.type === 'Literal' &&
      typeof member.literal.value === 'string'
    );
  }
}

/** @type {TSESLint.RuleModule<PreferEnumMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    hasSuggestions: true,
    docs: {
      description: 'Require an enum for a finite set of values instead of `as const` or a string literal union',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/prefer-enum.md',
    },
    schema: [],
    messages: {
      constAssertion: 'Declare an enum for this set of values instead of marking a literal `as const`.',
      stringUnion: 'Declare an enum for these string literals instead of a union type.',
      convertToEnum:
        'Convert `{{name}}` to an enum. Its values become enum members, so check the places that use its type.',
      nullableStringUnion:
        'Declare an enum for these string literals, and keep `| {{emptyMembers}}` where the type is used.',
    },
  },
  create(context) {
    const reporter = new StringSetReporter(context);
    return {
      TSAsExpression: (node) => reporter.reportConstAssertion(node),
      TSUnionType: (node) => reporter.reportUnion(node),
    };
  },
};
