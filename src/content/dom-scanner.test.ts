import { beforeEach, describe, expect, it } from 'vitest';
import { extractRestaurantData } from './dom-scanner';
import { getirAdapter } from './platforms/getir';
import { CSS_CLASSES } from '../shared/constants';

/**
 * jsdom has no layout, so `innerText` is supplied here the way a browser gives
 * it: one line per field while the card is rendered, `textContent` once hidden.
 */
function createCard(slug: string, distance: string): HTMLElement {
  const card = document.createElement('article');
  card.innerHTML = `<a href="/yemek/restoran/${slug}-istanbul/"><p>Demo</p><span>Min. ₺150</span><span>${distance}</span></a>`;
  Object.defineProperty(card, 'innerText', {
    get: () =>
      card.classList.contains(CSS_CLASSES.HIDDEN)
        ? card.textContent
        : Array.from(card.querySelectorAll('p, span'), (node) => node.textContent).join('\n'),
  });
  card.checkVisibility = () => !card.classList.contains(CSS_CLASSES.HIDDEN);
  document.body.appendChild(card);
  return card;
}

describe('extractRestaurantData', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('reads the same values from a card after it is hidden', () => {
    const card = createCard('far', '4.5 km');
    expect(extractRestaurantData(getirAdapter, card)?.distance).toBe(4.5);

    // What the extension itself does to a card between two passes
    const button = document.createElement('div');
    button.className = CSS_CLASSES.BLOCK_BUTTON_CONTAINER;
    button.textContent = '×';
    card.appendChild(button);
    card.classList.add(CSS_CLASSES.HIDDEN);

    expect(extractRestaurantData(getirAdapter, card)?.distance).toBe(4.5);
  });

  it('parses again when the site reuses the element', () => {
    const card = createCard('first', '4.5 km');
    expect(extractRestaurantData(getirAdapter, card)?.slug).toBe('first-istanbul');

    card.querySelector('a')!.setAttribute('href', '/yemek/restoran/second-istanbul/');
    card.querySelector('span:last-child')!.textContent = '0.7 km';

    const again = extractRestaurantData(getirAdapter, card);
    expect(again?.slug).toBe('second-istanbul');
    expect(again?.distance).toBe(0.7);
  });
});
