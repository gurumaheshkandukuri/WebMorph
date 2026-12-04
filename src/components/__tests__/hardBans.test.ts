import { describe, expect, it } from 'vitest';
import indexHtmlRaw from '../../../index.html?raw';
import indexCssRaw from '../../index.css?raw';

describe('Presentation Layer Hard Bans', () => {
  it('index.html and index.css contain zero gradients, blur, shimmer, cream/beige, or external font links', () => {
    for (const content of [indexHtmlRaw, indexCssRaw]) {
      expect(content).not.toMatch(/linear-gradient|radial-gradient|conic-gradient|backdrop-blur|shimmer/i);
      expect(content).not.toMatch(/#F6F5F1|#EFECE6|#FAF9F6|fonts\.googleapis\.com/i);
    }
  });
});
