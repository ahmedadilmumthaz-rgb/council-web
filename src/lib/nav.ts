import type { NavItem } from './types';

// The bar only has room for a few links; the rest go under "More" in menu order.
const BAR_LIMIT = 4;

/** How the visible menu is laid out on wide screens. */
export function layoutNav(items: NavItem[]) {
  const visible = items.filter((item) => item.visible).sort((a, b) => a.sortOrder - b.sortOrder);
  const childrenOf = (parentId: string) => visible.filter((item) => item.parentId === parentId);
  // A group with nothing in it is not shown, so it takes no room.
  const topLevel = visible.filter((item) => !item.parentId && (!item.isGroup || childrenOf(item.id).length > 0));
  const fitsInBar = topLevel.length <= BAR_LIMIT + 1;
  return {
    topLevel,
    childrenOf,
    barItems: fitsInBar ? topLevel : topLevel.slice(0, BAR_LIMIT),
    moreItems: fitsInBar ? [] : topLevel.slice(BAR_LIMIT),
  };
}
