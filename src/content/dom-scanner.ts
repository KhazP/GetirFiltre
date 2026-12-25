import { RestaurantCard } from '../shared/types';
import { CSS_CLASSES } from '../shared/constants';
import { PlatformAdapter } from './platforms';

/**
 * Scan the page for restaurant cards through the active platform adapter.
 * Already processed cards are skipped unless `includeProcessed` is set.
 */
export function scanRestaurantCards(
    adapter: PlatformAdapter,
    includeProcessed = false
): RestaurantCard[] {
    const cards: RestaurantCard[] = [];

    let elements: HTMLElement[];
    try {
        elements = adapter.findCardElements();
    } catch (error) {
        console.warn('[GetirFiltre] Card lookup failed:', error);
        return cards;
    }

    elements.forEach((element) => {
        if (!includeProcessed && element.classList.contains(CSS_CLASSES.PROCESSED)) {
            return;
        }

        const card = extractRestaurantData(adapter, element);
        if (card) {
            cards.push(card);
        }
    });

    return cards;
}

const parsed = new WeakMap<HTMLElement, { source: string; card: RestaurantCard }>();

/**
 * What a card was parsed from, in a form that reads the same while it is hidden.
 * Sites reuse elements, so a changed link or text means parsing again. Our own
 * block button is left out.
 */
function cardSource(element: HTMLElement): string {
    const link = element.matches('a') ? element : element.querySelector('a');
    const text = Array.from(element.childNodes)
        .filter((node) => !(node as Element).classList?.contains(CSS_CLASSES.BLOCK_BUTTON_CONTAINER))
        .map((node) => node.textContent)
        .join('');
    return `${link?.getAttribute('href')}\n${text}`;
}

/**
 * Parse a single card element. Never throws - a parse failure must not break
 * the host page.
 *
 * The result is kept per element: a hidden card has no layout, so its
 * `innerText` loses the line breaks the filters are parsed from.
 */
export function extractRestaurantData(
    adapter: PlatformAdapter,
    element: HTMLElement
): RestaurantCard | null {
    try {
        const source = cardSource(element);
        const known = parsed.get(element);
        if (known?.source === source) {
            return known.card;
        }

        const card = adapter.extract(element);
        // A card read while not rendered may be parsed wrongly, so do not keep it
        if (card && (element.checkVisibility?.() ?? true)) {
            parsed.set(element, { source, card });
        }
        return card;
    } catch (error) {
        console.warn('[GetirFiltre] Error extracting card data:', error);
        return null;
    }
}
