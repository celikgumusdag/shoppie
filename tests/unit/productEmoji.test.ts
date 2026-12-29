import { describe, expect, it } from 'vitest';
import { productEmoji } from '../../src/names/productEmoji';

describe('productEmoji', () => {
  it('knows a product in every language', () => {
    for (const name of ['Milk', 'melk', 'Süt', '牛乳']) expect(productEmoji(name)).toBe('🥛');
  });

  it('looks past amounts, plurals and words in front', () => {
    expect(productEmoji('2x Yumurta')).toBe('🥚');
    expect(productEmoji('banana')).toBe('🍌');
    expect(productEmoji('Organik süt')).toBe('🥛');
    expect(productEmoji('有機牛乳')).toBe('🥛');
  });

  it('keeps apart what looks different', () => {
    expect(productEmoji('Pomegranate')).toBe('🍇');
    expect(productEmoji('Pineapple')).toBe('🍍');
    expect(productEmoji('Sausages')).toBe('🌭');
  });

  it('says nothing about a name it does not know', () => {
    expect(productEmoji('Something for grandma')).toBeNull();
  });
});
