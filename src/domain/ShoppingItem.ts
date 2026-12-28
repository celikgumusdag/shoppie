/** What the list shows: enough for your own items and for shared ones. */
export interface ListItem {
  /** Absent for items that were shared as a copy. */
  id?: number | null;
  name: string;
  picture: string | null;
  done: boolean;
}

/** An item as it travels in a share link. */
export interface SharedItem {
  name: string;
  picture: string | null;
}

export class ShoppingItem implements ListItem {
  id: number | null;
  name: string;
  picture: string | null;
  done: boolean;

  constructor({
    id = null,
    name,
    picture = null,
    done = false,
  }: {
    id?: number | null;
    name: string;
    picture?: string | null;
    done?: boolean | number;
  }) {
    this.id = id;
    this.name = name;
    this.picture = picture;
    this.done = Boolean(done);
  }
}
