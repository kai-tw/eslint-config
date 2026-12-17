import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { TypedProject } from '../support/typed-project.js';

// Four rules of the configs read types, so a project that uses a config sets up type information.
const configNames = ['api', 'browser', 'next'];
const lanternFile = 'src/domain/lantern.ts';

/** @type {[string, string, string][]} title, code, the rule that reports it */
const reportedCases = [
  [
    'a check on a value and on its member that an optional chain replaces',
    [
      'export class Lantern {',
      '  label(owner: { name: string } | null): string | null {',
      '    return owner && owner.name;',
      '  }',
      '}',
    ].join('\n'),
    '@typescript-eslint/prefer-optional-chain',
  ],
  [
    'an || on a value that can be null',
    [
      'export class Lantern {',
      '  label(name: string | null): string {',
      "    return name || 'lantern';",
      '  }',
      '}',
    ].join('\n'),
    '@typescript-eslint/prefer-nullish-coalescing',
  ],
  [
    'a promise that nothing awaits or handles',
    [
      'export class Lantern {',
      '  light(): void {',
      '    Promise.resolve(1);',
      '  }',
      '}',
    ].join('\n'),
    '@typescript-eslint/no-floating-promises',
  ],
  [
    'a switch over an enum that leaves a member out',
    [
      "export enum Color { Red = 'red', Blue = 'blue' }",
      'export class Lantern {',
      '  code(color: Color): number {',
      '    switch (color) {',
      '      case Color.Red:',
      '        return 1;',
      '    }',
      '    return 0;',
      '  }',
      '}',
    ].join('\n'),
    '@typescript-eslint/switch-exhaustiveness-check',
  ],
  [
    'an enum compared with a string literal',
    [
      "export enum Color { Red = 'red', Blue = 'blue' }",
      'export class Lantern {',
      '  isRed(color: Color): boolean {',
      "    return color === 'red';",
      '  }',
      '}',
    ].join('\n'),
    '@typescript-eslint/no-unsafe-enum-comparison',
  ],
];

const followingCode = [
  "export enum Color { Red = 'red', Blue = 'blue' }",
  'export class Lantern {',
  '  label(owner: { name: string } | null, fallback: string | null): string {',
  "    return owner?.name ?? fallback ?? 'lantern';",
  '  }',
  '  code(color: Color): number {',
  '    switch (color) {',
  '      case Color.Red:',
  '        return 1;',
  '      case Color.Blue:',
  '        return 2;',
  '    }',
  '  }',
  '  async lightAsync(): Promise<void> {',
  '    await Promise.resolve(1);',
  '  }',
  '}',
].join('\n');

for (const configName of configNames) {
  for (const [title, code, ruleId] of reportedCases) {
    test(`configs.${configName} reports ${title}`, async (t) => {
      const project = new TypedProject(configName);
      t.after(() => project.closeAsync());
      const messages = await project.lintAsync(lanternFile, code);
      // The two `prefer-` rules pick a form and are warnings; the others catch defects.
      const severity = ruleId.includes('/prefer-') ? 1 : 2;
      assert.deepEqual(
        messages.map((message) => [message.ruleId, message.severity]),
        [[ruleId, severity]],
      );
    });
  }

  test(`configs.${configName} reports nothing on code that follows the type-aware rules`, async (t) => {
    const project = new TypedProject(configName);
    t.after(() => project.closeAsync());
    assert.deepEqual(await project.lintAsync(lanternFile, followingCode), []);
  });
}

test('a config used without type information makes ESLint say which rule needs it', async () => {
  const { default: plugin } = await import('@kai-tw/eslint-config');
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [tseslint.configs.base, { files: ['**/*.ts'] }, ...plugin.configs.api],
  });
  await assert.rejects(
    eslint.lintText('export const total = 1;', { filePath: 'src/domain/total.ts' }),
    /Error while loading rule '@typescript-eslint\/[a-z-]+'.*requires type information/s,
  );
});
