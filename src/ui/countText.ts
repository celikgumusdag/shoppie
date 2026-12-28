import type { ListItem } from '../domain/ShoppingItem';
import { t } from '../i18n';

/** Says how much there still is to buy. The bar below it shows how far along you are. */
export function countText(items: ListItem[], lang: string): string {
  if (!items.length) return t(lang, 'emptyCount');
  const count = items.filter((item) => !item.done).length;
  if (!count) return t(lang, 'allBought');
  if (count === items.length) return t(lang, count === 1 ? 'oneToBuy' : 'toBuy', { count });
  return t(lang, count === 1 ? 'oneLeft' : 'left', { count });
}
