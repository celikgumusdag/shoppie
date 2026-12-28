import { expect, it } from 'vitest';
import { safariLayout } from '../../src/install/iphone';

const agent = (device: string, version: string) =>
  `Mozilla/5.0 (${device}) AppleWebKit/605.1.15 (KHTML, like Gecko) ${version} Safari/604.1`;
const IPHONE = 'iPhone; CPU iPhone OS 18_7 like Mac OS X';
const MAC = 'Macintosh; Intel Mac OS X 10_15_7';

it.each([
  ['iOS 27', agent(IPHONE, 'Version/27.1 Mobile/15E148'), 5, { menu: 'lines', corner: 'left' }],
  ['iOS 26', agent(IPHONE, 'Version/26.0 Mobile/15E148'), 5, { menu: 'dots', corner: 'right' }],
  ['iOS 18', agent(IPHONE, 'Version/18.6 Mobile/15E148'), 5, { menu: null, corner: 'middle' }],
  ['iOS 17.2', agent(IPHONE, 'Version/17.2 Mobile/15E148'), 5, { menu: null, corner: 'middle' }],
  ['iOS 17.1', agent(IPHONE, 'Version/17.1 Mobile/15E148'), 5, null],
  ['an iPad', agent(MAC, 'Version/26.0'), 5, { menu: null, corner: null }],
  ['a Mac', agent(MAC, 'Version/26.0'), 0, null],
  ['Edge on an iPhone', agent(IPHONE, 'Version/27.0 EdgiOS/150.0 Mobile/15E148'), 5, null],
  ['Chrome on an iPhone', agent(IPHONE, 'CriOS/158.0 Mobile/15E148'), 5, null],
])('knows where the buttons are on %s', (_, text, touchPoints, layout) => {
  expect(safariLayout(text, touchPoints)).toEqual(layout);
});
