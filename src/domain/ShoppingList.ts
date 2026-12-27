export interface ShoppingList {
  id: number;
  /** Empty for the first list, until somebody names it. */
  name: string;
  /** The ID in the share link; null until the list has reached the database. */
  remoteId: string | null;
  remaining: number;
}
