import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('prefer-enum');

const parcelFile = 'src/domain/parcel.ts';

test('[S5] reports an object literal marked as const', async () => {
  await rule.invalidAsync({
    code: "const ParcelStatus = { sent: 'sent' } as const;",
    filename: parcelFile,
    errors: [
      {
        messageId: 'constAssertion',
        suggestions: [
          {
            messageId: 'convertToEnum',
            data: { name: 'ParcelStatus' },
            output: "enum ParcelStatus {\n  sent = 'sent',\n}",
          },
        ],
      },
    ],
  });
});

test('[S5] reports an exported object literal marked as const', async () => {
  await rule.invalidAsync({
    code: "export const ParcelStatus = { sent: 'sent', stowed: 'stowed' } as const;",
    filename: parcelFile,
    errors: [
      {
        messageId: 'constAssertion',
        suggestions: [
          {
            messageId: 'convertToEnum',
            data: { name: 'ParcelStatus' },
            output: "export enum ParcelStatus {\n  sent = 'sent',\n  stowed = 'stowed',\n}",
          },
        ],
      },
    ],
  });
});

test('[S5] reports the as const object that stands in for a string enum', async () => {
  await rule.invalidAsync({
    code: "const KiteShapes = { delta: 'delta', box: 'box' } as const;",
    filename: parcelFile,
    errors: [
      {
        messageId: 'constAssertion',
        suggestions: [
          {
            messageId: 'convertToEnum',
            data: { name: 'KiteShapes' },
            output: "enum KiteShapes {\n  delta = 'delta',\n  box = 'box',\n}",
          },
        ],
      },
    ],
  });
});

test('[S5] reports an object literal of numbers marked as const', async () => {
  await rule.invalidAsync({
    code: 'const InvoiceDueDays = { first: 1 } as const;',
    filename: parcelFile,
    errors: [
      {
        messageId: 'constAssertion',
        suggestions: [
          {
            messageId: 'convertToEnum',
            data: { name: 'InvoiceDueDays' },
            output: "enum InvoiceDueDays {\n  first = 1,\n}",
          },
        ],
      },
    ],
  });
});

test('[S5] reports an array literal marked as const', async () => {
  await rule.invalidAsync({
    code: "const sizes = ['S', 'M'] as const;",
    filename: parcelFile,
    errors: [{ messageId: 'constAssertion' }],
  });
});

test('[S5] reports a named type that is a union of string literals', async () => {
  await rule.invalidAsync({
    code: "type ParcelSize = 'S' | 'M';",
    filename: parcelFile,
    errors: [{ messageId: 'stringUnion' }],
  });
});

test('[S5] reports an exported named union of three string literals', async () => {
  await rule.invalidAsync({
    code: "export type ParcelSize = 'S' | 'M' | 'L';",
    filename: parcelFile,
    errors: [{ messageId: 'stringUnion' }],
  });
});

test('[S5] reports an inline union of string literals in a parameter type', async () => {
  await rule.invalidAsync({
    code: "export class Lantern { ship(size: 'S' | 'M'): void {} }",
    filename: parcelFile,
    errors: [{ messageId: 'stringUnion' }],
  });
});

test('[S5] does not report a numeric enum', async () => {
  await rule.validAsync({ code: 'enum InvoiceDueDay { first = 1 }', filename: parcelFile });
});

test('[S5] does not report the string enum that replaces an as const object', async () => {
  await rule.validAsync({
    code: "enum KiteShape { delta = 'delta', box = 'box' }",
    filename: parcelFile,
  });
});

test('[S5] does not report a string enum', async () => {
  await rule.validAsync({
    code: "export enum ParcelStatus { Sent = 'sent', Stowed = 'stowed' }",
    filename: parcelFile,
  });
});

test('[S5] does not report a string literal marked as const', async () => {
  await rule.validAsync({ code: "const region = 'coastal' as const;", filename: parcelFile });
});

test('[S5] does not report an object literal without as const', async () => {
  await rule.validAsync({ code: "const parcelDefaults = { size: 'S' };", filename: parcelFile });
});

test('[S5] does not report a union that mixes a string literal with another type', async () => {
  await rule.validAsync({ code: "type ParcelKey = 'S' | number;", filename: parcelFile });
});

test('[S5] does not report a union of numeric literals', async () => {
  await rule.validAsync({ code: 'type ParcelCount = 1 | 2;', filename: parcelFile });
});

// The suggested enum keeps the union's own empty member at the use site.
const keepsNull = /^(?=[\s\S]*\benum\b)(?=[\s\S]*\|\s*null\b)(?![\s\S]*\|\s*undefined\b)/i;
const keepsUndefined = /^(?=[\s\S]*\benum\b)(?=[\s\S]*\|\s*undefined\b)(?![\s\S]*\|\s*null\b)/i;

test('[B5] reports a named union of string literals and null, keeping | null at the use site', async () => {
  await rule.invalidAsync({
    code: "type ParcelSize = 'S' | 'M' | null;",
    filename: parcelFile,
    errors: [{ message: keepsNull }],
  });
});

test('[B5] reports an inline union of string literals and undefined, keeping | undefined at the use site', async () => {
  await rule.invalidAsync({
    code: "let size: 'S' | 'M' | undefined;",
    filename: parcelFile,
    errors: [{ message: keepsUndefined }],
  });
});

test('[B5] reports a named union of string literals and undefined, keeping | undefined at the use site', async () => {
  await rule.invalidAsync({
    code: "export type ParcelSize = 'S' | 'M' | undefined;",
    filename: parcelFile,
    errors: [{ message: keepsUndefined }],
  });
});

test('[B5] reports an inline union of string literals and null in a parameter type, keeping | null', async () => {
  await rule.invalidAsync({
    code: "export class Lantern { ship(size: 'S' | 'M' | null): void {} }",
    filename: parcelFile,
    errors: [{ message: keepsNull }],
  });
});

test('[B5] does not report a single string literal with null', async () => {
  await rule.validAsync({ code: "type ParcelMark = 'S' | null;", filename: parcelFile });
});

test('[B5] does not report a single string literal with undefined', async () => {
  await rule.validAsync({ code: "let mark: 'S' | undefined;", filename: parcelFile });
});

test('[B5] does not report string literals mixed with another type', async () => {
  await rule.validAsync({ code: "type ParcelWeight = 'S' | 'M' | number;", filename: parcelFile });
});

test('[S5] suggests an enum for an indented const object, keeping its indentation', async () => {
  await rule.invalidAsync({
    code: "namespace Lantern {\n  export const Shape = { delta: 'delta' } as const;\n}",
    filename: parcelFile,
    errors: [
      {
        messageId: 'constAssertion',
        suggestions: [
          {
            messageId: 'convertToEnum',
            data: { name: 'Shape' },
            output: "namespace Lantern {\n  export enum Shape {\n    delta = 'delta',\n  }\n}",
          },
        ],
      },
    ],
  });
});

test('[S5] suggests an enum with a quoted key that is a plain identifier', async () => {
  await rule.invalidAsync({
    code: "const Shape = { 'delta': 'delta' } as const;",
    filename: parcelFile,
    errors: [
      {
        messageId: 'constAssertion',
        suggestions: [
          {
            messageId: 'convertToEnum',
            data: { name: 'Shape' },
            output: "enum Shape {\n  delta = 'delta',\n}",
          },
        ],
      },
    ],
  });
});

/** @type {[string, string][]} reported by prefer-enum, with no enum to suggest for it */
const noSuggestionCases = [
  ['a key that needs quotes', "const Shape = { 'two-part': 'two' } as const;"],
  ['a computed key', "const Shape = { [key]: 'a' } as const;"],
  ['a value that is not a literal', 'const Shape = { a: first } as const;'],
  ['a spread element', 'const Shape = { ...base } as const;'],
  ['a method', 'const Shape = { a() { return 1; } } as const;'],
  ['an empty object', 'const Shape = {} as const;'],
  ['a variable with a type annotation', "const Shape: Shapes = { a: 'a' } as const;"],
  ['a declaration of two variables', "const Shape = { a: 'a' } as const, other = 1;"],
  ['an object that is also checked with satisfies', "const Shape = { a: 'a' } as const satisfies Shapes;"],
  ['an object that is returned', "function shapes() { return { a: 'a' } as const; }"],
];

for (const [title, code] of noSuggestionCases) {
  test(`[S5] reports an as const object with ${title}, and suggests no enum`, async () => {
    await rule.invalidAsync({
      code,
      filename: parcelFile,
      errors: [{ messageId: 'constAssertion', suggestions: [] }],
    });
  });
}
