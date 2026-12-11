import tseslint from 'typescript-eslint';
import plugin from './src/index.js';

export default [
  tseslint.configs.base,
  {
    // The type-aware rules of the configs read the types of every file this repository lints.
    languageOptions: { parserOptions: { project: './tsconfig.lint.json' } },
  },
  ...plugin.configs.api,
  {
    // An ESLint rule names the nodes it visits by their types, such as `MethodDefinition`, and
    // switches over the union of every node type, where only a `default` can cover the rest.
    // It also compares `node.type` with those names as strings, where the node types are an
    // enum of the typings.
    files: ['src/rules/**', 'src/support/**'],
    rules: {
      '@typescript-eslint/naming-convention': 'off',
      '@typescript-eslint/no-unsafe-enum-comparison': 'off',
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],
    },
  },
];
