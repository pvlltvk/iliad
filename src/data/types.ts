import type { Lang } from '../lang.ts';

export type { Lang };

export type L10n = Record<Lang, string>;

/** 0 = background known before the poem's action; 1–24 = the book where the item is established. */
export type Book = number;

export interface Tagged {
  book: Book;
  /** Greek `book.line` or `book.line-line`; required when book > 0, forbidden when book is 0. */
  ref?: string;
}

export type Side = 'achaean' | 'trojan' | 'god';

export interface LocalizedName extends L10n {
  grc: string;
}

export interface Epithet extends Tagged {
  grc: string;
  text: L10n;
}

export interface TextItem extends Tagged {
  text: L10n;
}

export interface Quote extends Tagged {
  grc: string;
  en: string;
  ru: string;
  el: string;
}

export interface CharacterImage extends Tagged {
  file: string;
  title: L10n;
  sourceId: string;
  credit: string;
  license: string;
  sourceUrl: string;
}

export interface Character {
  id: string;
  side: Side;
  name: LocalizedName;
  firstBook: Book;
  epithets: Epithet[];
  role: TextItem[];
  moments: TextItem[];
  fate: TextItem;
  quotes: Quote[];
  image: CharacterImage;
}

export type RelationType = 'parent' | 'spouse' | 'sibling' | 'friend' | 'enemy' | 'patron' | 'killed';

export interface Relation extends Tagged {
  id: string;
  /** For `parent`: the parent. For `killed`: the killer. For `patron`: the god. */
  from: string;
  to: string;
  type: RelationType;
  note?: L10n;
}

export type Certainty = 'certain' | 'probable' | 'disputed';

export interface PlaceCharacterLink extends Tagged {
  id: string;
}

export interface Place {
  id: string;
  name: LocalizedName;
  lat: number;
  lon: number;
  certainty: Certainty;
  kind: string;
  characters: PlaceCharacterLink[];
  mentions: TextItem[];
  pleiades?: string;
}

export type SourceKind = 'text' | 'data' | 'image' | 'tiles' | 'font' | 'geo' | 'library';

export interface Source {
  id: string;
  kind: SourceKind;
  title: string;
  author: string;
  license: string;
  url: string;
}

export type AssetKind = 'font' | 'tiles' | 'geo' | 'library';

export interface AssetCredit {
  kind: AssetKind;
  name: string;
  sourceId: string;
}

export interface Meta {
  reviewed: Record<Lang, boolean>;
  assets: AssetCredit[];
}

export interface BookEntry {
  book: number;
  title: LocalizedName;
  summary: L10n;
  characters: string[];
  places: string[];
}

export interface CatalogueLeader {
  characterId?: string;
  name: LocalizedName;
}

export interface CatalogueHome {
  name: LocalizedName;
  lat: number;
  lon: number;
  placeId?: string;
  pleiades?: string;
}

export interface Contingent {
  id: string;
  /** 1–29, Homer's order. */
  order: number;
  /** Greek `2.line-line`. */
  ref: string;
  ships: number;
  people: LocalizedName;
  leaders: CatalogueLeader[];
  home: CatalogueHome;
}

export interface Catalogue {
  book: 2;
  ref: string;
  contingents: Contingent[];
}

export interface Dataset {
  characters: Character[];
  relations: Relation[];
  places: Place[];
  sources: Source[];
  meta: Meta;
}

export const SIDE_COUNTS: Record<Side, number> = { achaean: 16, trojan: 14, god: 14 };
export const MAX_BOOK = 24;
