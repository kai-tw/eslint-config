import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConsumerConfig } from '../support/consumer-config.js';

const ruleId = '@kai-tw/no-top-level-function';
const nextConsumer = new ConsumerConfig(['next'], []);
const testZone = {
  files: ['test/**'],
  rules: { '@kai-tw/no-top-level-function': 'off' },
};
const wiredConsumer = new ConsumerConfig(['next'], [testZone]);

const helperCode = [
  'function buildWidget() { return {}; }',
  'export function makeWidget() { return buildWidget(); }',
].join('\n');

const pageExemption = {
  allowExports: ['default', 'generateMetadata', 'generateStaticParams'],
  allowComponents: true,
};
const componentExemption = { allowExports: [], allowComponents: true };
const routeExemption = {
  allowExports: ['GET', 'POST', 'generateStaticParams'],
  allowComponents: false,
};
const defaultExportExemption = { allowExports: ['default'], allowComponents: false };
const imageExemption = { allowExports: ['default'], allowComponents: true };

const exemptionCases = [
  ['S4', 'src/presentation/price_tag.tsx', componentExemption],
  ['S4', 'src/presentation/price_tag.jsx', componentExemption],
  ['B4', 'src/app/x/page.tsx', pageExemption],
  ['S3', 'src/app/layout.tsx', pageExemption],
  ['S3', 'src/app/x/page.ts', pageExemption],
  ['S7', 'app/api/x/route.ts', routeExemption],
  ['S7', 'app/robots.ts', defaultExportExemption],
  ['S7', 'app/sitemap.ts', defaultExportExemption],
  ['S7', 'app/x/opengraph-image.tsx', imageExemption],
];

for (const [id, filePath, expected] of exemptionCases) {
  test(`[${id}] configs.next gives ${filePath} both options of its file convention`, async () => {
    const [severity, options] = await nextConsumer.ruleEntryAsync(filePath, ruleId);
    assert.equal(severity, 2);
    assert.deepEqual(
      { allowExports: [...options.allowExports].sort(), allowComponents: options.allowComponents },
      { allowExports: [...expected.allowExports].sort(), allowComponents: expected.allowComponents },
    );
  });
}

test('[S2] configs.next exempts nothing in a plain .ts file', async () => {
  const [severity, options] = await nextConsumer.ruleEntryAsync('src/domain/total.ts', ruleId);
  assert.equal(severity, 2);
  assert.notEqual(options?.allowComponents, true);
  assert.deepEqual(options?.allowExports ?? [], []);
});

test('[S3] page.tsx under configs.next reports only the helper beside the page exports', async () => {
  const messages = await nextConsumer.lintAsync(
    'src/app/x/page.tsx',
    [
      'export default function Page() { return <main />; }',
      'export async function generateMetadata() { return {}; }',
      'export function generateStaticParams() { return []; }',
      'function formatTitle(title: string) { return title; }',
    ].join('\n'),
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 4]],
  );
});

test('[B4] page.tsx under configs.next reports neither generateMetadata nor a PascalCase component', async () => {
  const messages = await nextConsumer.lintAsync(
    'src/app/x/page.tsx',
    [
      'function Heading() { return <h1 />; }',
      'export async function generateMetadata() { return {}; }',
      'export default function Page() { return <Heading />; }',
    ].join('\n'),
  );
  assert.deepEqual(messages, []);
});

test('[B2] page.tsx under configs.next does not report an export default async function', async () => {
  const messages = await nextConsumer.lintAsync(
    'src/app/x/page.tsx',
    'export default async function Page() { return <main />; }',
  );
  assert.deepEqual(messages, []);
});

test('[B2] page.tsx under configs.next does not report an export default arrow function', async () => {
  const messages = await nextConsumer.lintAsync('src/app/x/page.tsx', 'export default () => <main />;');
  assert.deepEqual(messages, []);
});

test('[B2] a plain file under configs.next reports an export default async function', async () => {
  const messages = await nextConsumer.lintAsync(
    'src/domain/load.ts',
    'export default async function loadAsync() { return 1; }',
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 1]],
  );
});

test('[B2] a plain file under configs.next reports an export default arrow function', async () => {
  const messages = await nextConsumer.lintAsync('src/domain/load.ts', 'export default () => 1;');
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 1]],
  );
});

test('[S7] route.ts under configs.next reports only the helper beside GET, POST and generateStaticParams', async () => {
  const messages = await nextConsumer.lintAsync(
    'app/api/x/route.ts',
    [
      'export async function GET() { return new Response(); }',
      'export async function POST() { return new Response(); }',
      'export function generateStaticParams() { return []; }',
      'async function parseWidgetAsync(request: Request) { return request.text(); }',
    ].join('\n'),
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 4]],
  );
});

test('[S7] robots.ts under configs.next reports only the helper beside the default export', async () => {
  const messages = await nextConsumer.lintAsync(
    'app/robots.ts',
    [
      'export default function robots() { return { rules: [] }; }',
      'function readHost() { return "widget.example"; }',
    ].join('\n'),
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 2]],
  );
});

test('[S7] sitemap.ts under configs.next reports only the helper beside the default export', async () => {
  const messages = await nextConsumer.lintAsync(
    'app/sitemap.ts',
    [
      'export default function sitemap() { return []; }',
      'function toEntry(path: string) { return { url: path }; }',
    ].join('\n'),
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 2]],
  );
});

test('[S7] opengraph-image.tsx under configs.next reports only the helper beside the default export', async () => {
  const messages = await nextConsumer.lintAsync(
    'app/x/opengraph-image.tsx',
    [
      'export default function Image() { return new ImageFrame(<div />); }',
      'function readTitle() { return "widget"; }',
    ].join('\n'),
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 2]],
  );
});

test('[S4] a .tsx file under configs.next reports the lowercase helper and not the component', async () => {
  const messages = await nextConsumer.lintAsync(
    'src/presentation/price_tag.tsx',
    [
      'export function PriceTag() { return <span />; }',
      'function priceLabel(price: number) { return `${price}`; }',
    ].join('\n'),
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 2]],
  );
});

test('[S4] a .tsx file under configs.next reports a component bound to an arrow function, by prefer-function-declaration and naming-convention but not no-top-level-function', async () => {
  const messages = await nextConsumer.lintAsync(
    'src/presentation/price_tag.tsx',
    'export const PriceTag = () => <span />;',
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]).sort(),
    [
      ['@kai-tw/prefer-function-declaration', 1],
      ['@typescript-eslint/naming-convention', 1],
    ],
  );
});

test('[B1] a test zone after configs.next silences top-level helpers under test/', async () => {
  const tsMessages = await wiredConsumer.lintAsync('test/helpers.ts', helperCode);
  const tsxMessages = await wiredConsumer.lintAsync('test/price_tag.test.tsx', helperCode);
  assert.deepEqual([...tsMessages, ...tsxMessages], []);
});

test('[B1] the same helpers outside the test zone are still reported', async () => {
  const messages = await wiredConsumer.lintAsync('src/helpers.ts', helperCode);
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [
      ['@kai-tw/no-top-level-function', 1],
      ['@kai-tw/no-top-level-function', 2],
    ],
  );
});

test('[S1] a consumer wired with configs.next and a test zone reports nothing on code that follows the rules', async () => {
  const files = [
    [
      'src/domain/lantern.ts',
      [
        "export enum ParcelStatus { Sent = 'sent', Stowed = 'stowed' }",
        'export const MAX_ITEMS = 50;',
        'export class Lantern {',
        '  constructor(private readonly items: number[]) {}',
        '  total(): number { return this.items.reduce((sum, item) => sum + item, 0); }',
        '}',
      ].join('\n'),
    ],
    [
      'src/app/x/page.tsx',
      [
        'function Heading() { return <h1 />; }',
        'export async function generateMetadata() { return {}; }',
        'export function generateStaticParams() { return []; }',
        'export default function Page() { return <Heading />; }',
      ].join('\n'),
    ],
    ['src/presentation/price_tag.tsx', 'export function PriceTag() { return <span />; }'],
    ['app/api/x/route.ts', 'export async function GET() { return new Response(); }'],
    ['app/robots.ts', 'export default function robots() { return { rules: [] }; }'],
    ['test/lantern.test.ts', helperCode],
  ];

  const messages = [];
  for (const [filePath, code] of files) {
    messages.push(...(await wiredConsumer.lintAsync(filePath, code)));
  }

  assert.deepEqual(messages, []);
});

const namingRuleId = '@typescript-eslint/naming-convention';

const asyncNextNames = [
  ['a route handler GET', 'app/api/x/route.ts', 'export async function GET() { return new Response(); }'],
  ['a route handler POST', 'app/api/x/route.ts', 'export async function POST() { return new Response(); }'],
  ['an async page', 'src/app/x/page.tsx', 'export default async function Page() { return <main />; }'],
  ['an async layout', 'src/app/layout.tsx', 'export default async function Layout() { return <main />; }'],
  ['generateMetadata', 'src/app/x/page.tsx', 'export async function generateMetadata() { return {}; }'],
  ['generateStaticParams', 'src/app/x/page.tsx', 'export async function generateStaticParams() { return []; }'],
  ['an async server component', 'src/presentation/price_tag.tsx', 'export async function PriceTag() { return <span />; }'],
];

for (const [title, filePath, code] of asyncNextNames) {
  test(`configs.next does not ask ${title} for the suffix Async`, async () => {
    assert.deepEqual(await nextConsumer.lintAsync(filePath, code), []);
  });
}

const asyncNextNamesWithoutExemption = [
  ['an async helper in a plain file', 'src/domain/lantern.ts', 'export class Lantern { run() { async function load() { return 1; } return load; } }'],
  ['an async helper in a page', 'src/app/x/page.tsx', 'export class Lantern { run() { async function load() { return 1; } return load; } }'],
  ['a function that only starts with generate', 'src/domain/lantern.ts', 'export class Lantern { run() { async function generateThing() { return 1; } return generateThing; } }'],
  ['an async method named GET', 'src/domain/lantern.ts', 'export class Lantern { async GET() { return 1; } }'],
  ['an async method named generateMetadata', 'src/domain/lantern.ts', 'export class Lantern { async generateMetadata() { return {}; } }'],
];

for (const [title, filePath, code] of asyncNextNamesWithoutExemption) {
  test(`configs.next still asks ${title} for the suffix Async`, async () => {
    const messages = await nextConsumer.lintAsync(filePath, code);
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]),
      [[namingRuleId, 2]],
    );
  });
}

test('configs.next accepts a route handler beside an async helper that ends in Async', async () => {
  const messages = await nextConsumer.lintAsync(
    'app/api/x/route.ts',
    [
      'export async function GET() { return new Response(await readWidgetAsync()); }',
      'async function readWidgetAsync() { return "widget"; }',
    ].join('\n'),
  );
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.line]),
    [[ruleId, 2]],
  );
});
