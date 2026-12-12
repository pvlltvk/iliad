import type { Dataset } from './data/types.ts';
import type { Lang } from './lang.ts';
import type { Route } from './router.ts';
import type { Store } from './state.ts';

export interface ViewContext {
  route: Route;
  lang: Lang;
  /** The reader's progress; views are only rendered once it is set. */
  book: number;
  dataset: Dataset;
  store: Store;
}
