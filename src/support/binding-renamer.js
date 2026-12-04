/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {(fixer: TSESLint.RuleFixer) => TSESLint.RuleFix[]} RenameFix */

/**
 * Renames a binding declared in one file: the declaration and every use of it. The rule that
 * asks for the new name offers the rename as a suggestion, so each answer here is either a
 * rename that keeps the code working or `null`.
 */
export default class BindingRenamer {
  /** @param {Readonly<TSESLint.SourceCode>} sourceCode */
  constructor(sourceCode) {
    this.sourceCode = sourceCode;
  }

  /**
   * The fix that renames what the declaration declares, or `null` when the rename could
   * change what the code means:
   * - the name is exported, or a script's global, and the files that use it keep the old name;
   * - the new name is declared or used somewhere the old name is visible, and would be
   *   captured by the renamed binding or would capture its uses.
   * @param {TSESTree.Node} declaration a class, a function or a variable declarator
   * @param {string} oldName
   * @param {string} newName
   * @returns {RenameFix | null}
   */
  planRename(declaration, oldName, newName) {
    const variables = this.sourceCode
      .getDeclaredVariables(declaration)
      .filter((variable) => variable.name === oldName);
    const outer = variables.find((variable) => variable.scope.type !== 'class') ?? variables[0];
    if (outer === undefined || outer.scope.type === 'global') {
      return null;
    }
    const identifiers = this.identifiersOf(variables);
    if (identifiers.some((identifier) => this.isExported(identifier)) || this.usesName(outer.scope, newName)) {
      return null;
    }
    return (fixer) =>
      identifiers.map((identifier) => fixer.replaceText(identifier, this.replacement(identifier, newName)));
  }

  /**
   * Every place the variables are written: where they are declared and where they are read,
   * once each. A class has an inner binding of its own name, so it has two variables.
   * @param {readonly TSESLint.Scope.Variable[]} variables
   * @returns {(TSESTree.Identifier | TSESTree.JSXIdentifier)[]}
   */
  identifiersOf(variables) {
    /** @type {Map<number, TSESTree.Identifier | TSESTree.JSXIdentifier>} */
    const byPosition = new Map();
    for (const variable of variables) {
      for (const identifier of [
        ...variable.identifiers,
        ...variable.references.map((reference) => reference.identifier),
      ]) {
        byPosition.set(identifier.range[0], identifier);
      }
    }
    return [...byPosition.values()];
  }

  /**
   * Whether the identifier exports its binding: `export class Lantern`, `export { Lantern }`
   * or `export default Lantern`.
   * @param {TSESTree.Identifier | TSESTree.JSXIdentifier} identifier
   */
  isExported(identifier) {
    const owner = identifier.parent;
    if (owner.type === 'ExportSpecifier' || owner.type === 'ExportDefaultDeclaration') {
      return true;
    }
    if (!('id' in owner) || owner.id !== identifier) {
      return false;
    }
    const statement = owner.type === 'VariableDeclarator' ? owner.parent.parent : owner.parent;
    return statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration';
  }

  /**
   * Whether the name is declared in the scope or below it, or read there, which includes a
   * name that nothing declares and the code takes from the global scope.
   * @param {TSESLint.Scope.Scope} scope
   * @param {string} name
   * @returns {boolean}
   */
  usesName(scope, name) {
    return (
      scope.set.has(name) ||
      scope.references.some((reference) => reference.identifier.name === name) ||
      scope.childScopes.some((child) => this.usesName(child, name))
    );
  }

  /**
   * The text that stands for the identifier once the binding has the new name. A shorthand
   * property such as `{ handler }` keeps its key.
   * @param {TSESTree.Identifier | TSESTree.JSXIdentifier} identifier
   * @param {string} newName
   */
  replacement(identifier, newName) {
    const owner = identifier.parent;
    const isShorthandValue = owner.type === 'Property' && owner.shorthand && owner.value === identifier;
    return isShorthandValue ? `${identifier.name}: ${newName}` : newName;
  }
}
