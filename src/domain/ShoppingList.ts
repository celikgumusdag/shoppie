export interface ShoppingList {
  id: number;
  /** Empty for the first list, until somebody names it. */
  name: string;
  /** The ID in the share link; null while the list is only on this device. */
  remoteId: string | null;
  remaining: number;
}
