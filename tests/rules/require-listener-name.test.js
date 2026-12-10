import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('require-listener-name');

const filename = 'src/presentation/lantern.ts';

class ExpectedErrors {
  /**
   * A function that is registered as a listener and is not named as one.
   * @param {string} name
   * @param {string} method the registering method it is passed to
   * @param {string} expected the name that the message asks for
   * @param {string | null} output the code after the rename suggestion; null when there is none
   * @param {string} [prefix]
   */
  notListenerName(name, method, expected, output, prefix = 'on') {
    return {
      messageId: 'notListenerName',
      data: { name, method, prefix, expected },
      suggestions: output === null ? [] : [{ messageId: 'renameListener', data: { name, expected }, output }],
    };
  }
}

const expected = new ExpectedErrors();
const notListenerName = expected.notListenerName.bind(expected);

/** @type {[string, string, object[], object[]?][]} title, code, errors, options */
const invalidCases = [
  // Where a listener is registered.
  [
    'a function declaration passed to addEventListener',
    "function scroll() {}\nwindow.addEventListener('scroll', scroll);",
    [notListenerName('scroll', 'addEventListener', 'onScroll', "function onScroll() {}\nwindow.addEventListener('scroll', onScroll);")],
  ],
  [
    'an arrow function in a variable passed to addEventListener',
    "const handleClick = () => {};\nbutton.addEventListener('click', handleClick);",
    [notListenerName('handleClick', 'addEventListener', 'onClick', "const onClick = () => {};\nbutton.addEventListener('click', onClick);")],
  ],
  [
    'a function expression in a variable passed to addEventListener',
    "const scroll = function () {};\nwindow.addEventListener('scroll', scroll);",
    [notListenerName('scroll', 'addEventListener', 'onScroll', "const onScroll = function () {};\nwindow.addEventListener('scroll', onScroll);")],
  ],
  [
    'a function passed to removeEventListener',
    "function scroll() {}\nwindow.removeEventListener('scroll', scroll);",
    [notListenerName('scroll', 'removeEventListener', 'onScroll', "function onScroll() {}\nwindow.removeEventListener('scroll', onScroll);")],
  ],
  [
    'a function passed to a method that ends in Listener',
    'function resize() {}\nobserver.addResizeListener(resize);',
    [notListenerName('resize', 'addResizeListener', 'onResize', 'function onResize() {}\nobserver.addResizeListener(onResize);')],
  ],
  [
    'a function passed to on',
    "function handleData() {}\nstream.on('data', handleData);",
    [notListenerName('handleData', 'on', 'onData', "function onData() {}\nstream.on('data', onData);")],
  ],
  [
    'a function passed to once',
    "function ready() {}\nemitter.once('ready', ready);",
    [notListenerName('ready', 'once', 'onReady', "function onReady() {}\nemitter.once('ready', onReady);")],
  ],
  [
    'a function passed to off',
    "function ready() {}\nemitter.off('ready', ready);",
    [notListenerName('ready', 'off', 'onReady', "function onReady() {}\nemitter.off('ready', onReady);")],
  ],
  [
    'a function passed to subscribe',
    'const render = () => {};\nstore.subscribe(render);',
    [notListenerName('render', 'subscribe', 'onRender', 'const onRender = () => {};\nstore.subscribe(onRender);')],
  ],
  [
    'a function registered and removed, reported once and renamed in both calls',
    "function resize() {}\nwindow.addEventListener('resize', resize);\nwindow.removeEventListener('resize', resize);",
    [
      notListenerName(
        'resize',
        'addEventListener',
        'onResize',
        "function onResize() {}\nwindow.addEventListener('resize', onResize);\nwindow.removeEventListener('resize', onResize);",
      ),
    ],
  ],
  // What the name becomes.
  [
    'a name that starts with the prefix and no capital',
    "function onscroll() {}\nwindow.addEventListener('scroll', onscroll);",
    [notListenerName('onscroll', 'addEventListener', 'onScroll', "function onScroll() {}\nwindow.addEventListener('scroll', onScroll);")],
  ],
  [
    'a name with a leading underscore',
    "function _scroll() {}\nwindow.addEventListener('scroll', _scroll);",
    [notListenerName('_scroll', 'addEventListener', '_onScroll', "function _onScroll() {}\nwindow.addEventListener('scroll', _onScroll);")],
  ],
  [
    'a name that is only the prefix, which has no suggestion',
    "function on() {}\nemitter.on('ready', on);",
    [notListenerName('on', 'on', 'on…', null)],
  ],
  [
    'a function that is named for the prefix of the option',
    "function scroll() {}\nwindow.addEventListener('scroll', scroll);",
    [notListenerName('scroll', 'addEventListener', 'handleScroll', "function handleScroll() {}\nwindow.addEventListener('scroll', handleScroll);", 'handle')],
    [{ prefix: 'handle' }],
  ],
  // Methods of the class around the call.
  [
    'a private method passed as this.method, renamed in the class',
    [
      'class Lantern {',
      '  private handleScroll(): void {}',
      "  start(): void { window.addEventListener('scroll', this.handleScroll); }",
      "  stop(): void { window.removeEventListener('scroll', this.handleScroll); }",
      '}',
    ].join('\n'),
    [
      notListenerName(
        'handleScroll',
        'addEventListener',
        'onScroll',
        [
          'class Lantern {',
          '  private onScroll(): void {}',
          "  start(): void { window.addEventListener('scroll', this.onScroll); }",
          "  stop(): void { window.removeEventListener('scroll', this.onScroll); }",
          '}',
        ].join('\n'),
      ),
    ],
  ],
  [
    'a #private method',
    "class Lantern { #scroll(): void {} start(): void { window.addEventListener('scroll', this.#scroll); } }",
    [
      notListenerName(
        'scroll',
        'addEventListener',
        'onScroll',
        "class Lantern { #onScroll(): void {} start(): void { window.addEventListener('scroll', this.#onScroll); } }",
      ),
    ],
  ],
  [
    'a private method that is bound to this',
    "class Lantern { private scroll(): void {} start(): void { window.addEventListener('scroll', this.scroll.bind(this)); } }",
    [
      notListenerName(
        'scroll',
        'addEventListener',
        'onScroll',
        "class Lantern { private onScroll(): void {} start(): void { window.addEventListener('scroll', this.onScroll.bind(this)); } }",
      ),
    ],
  ],
  [
    'a private field that holds an arrow function',
    "class Lantern { private scroll = (): void => {}; start(): void { window.addEventListener('scroll', this.scroll); } }",
    [
      notListenerName(
        'scroll',
        'addEventListener',
        'onScroll',
        "class Lantern { private onScroll = (): void => {}; start(): void { window.addEventListener('scroll', this.onScroll); } }",
      ),
    ],
  ],
  [
    'a public method, which subclasses and other files can reach',
    "class Lantern { scroll(): void {} start(): void { window.addEventListener('scroll', this.scroll); } }",
    [notListenerName('scroll', 'addEventListener', 'onScroll', null)],
  ],
  [
    'a private method whose new name is a member already',
    "class Lantern { private scroll(): void {} onScroll(): void {} start(): void { window.addEventListener('scroll', this.scroll); } }",
    [notListenerName('scroll', 'addEventListener', 'onScroll', null)],
  ],
  // No suggestion where the rename would break the code.
  [
    'an exported function',
    "export function scroll() {}\nwindow.addEventListener('scroll', scroll);",
    [notListenerName('scroll', 'addEventListener', 'onScroll', null)],
  ],
  [
    'a function whose new name is already declared',
    "function scroll() {}\nconst onScroll = 1;\nwindow.addEventListener('scroll', scroll);",
    [notListenerName('scroll', 'addEventListener', 'onScroll', null)],
  ],
];

/** @type {[string, string, object[]?][]} title, code, options */
const validCases = [
  ['a function named as a listener', "function onScroll() {}\nwindow.addEventListener('scroll', onScroll);"],
  ['a function with a leading underscore named as a listener', "function _onScroll() {}\nwindow.addEventListener('scroll', _onScroll);"],
  ['a method named as a listener', "class Lantern { private onScroll(): void {} start(): void { window.addEventListener('scroll', this.onScroll); } }"],
  ['a closure passed to addEventListener', "window.addEventListener('scroll', () => {});"],
  ['a function expression passed to addEventListener', "window.addEventListener('scroll', function () {});"],
  ['a parameter passed on as a listener', "function watch(callback: () => void) { window.addEventListener('scroll', callback); }"],
  ['an imported function passed as a listener', "import { scroll } from './scroll.js';\nwindow.addEventListener('scroll', scroll);"],
  ['a name that nothing in the file declares', "window.addEventListener('scroll', somewhereElse);"],
  ['a variable that does not hold a function', "const scroll = 1;\nemitter.on('ready', scroll);"],
  ['a function that is not registered', 'function scroll() {}\nscroll();'],
  ['a function passed to a call that registers nothing', 'function scroll() {}\nrun(scroll);'],
  ['a function passed to listen, which starts a server', 'function ready() {}\nserver.listen(ready);'],
  ['a member that the class does not declare', "class Lantern { start(): void { window.addEventListener('scroll', this.scroll); } }"],
  ['a member that another object holds', "class Lantern { start(): void { window.addEventListener('scroll', this.owner.scroll); } }"],
  ['a function named for the prefix of the option', "function handleScroll() {}\nwindow.addEventListener('scroll', handleScroll);", [{ prefix: 'handle' }]],
];

for (const [title, code, errors, options = []] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors, options });
  });
}

for (const [title, code, options = []] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename, options });
  });
}
