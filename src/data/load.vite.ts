import type { Character, Dataset, Meta, Place, Relation, Source } from './types.ts';
import relations from '../../data/relations.json';
import places from '../../data/places.json';
import sources from '../../data/sources.json';
import meta from '../../data/meta.json';

const characterModules = import.meta.glob<Character>('../../data/characters/*.json', {
  eager: true,
  import: 'default',
});

export const dataset: Dataset = {
  characters: Object.values(characterModules),
  relations: relations as Relation[],
  places: places as Place[],
  sources: sources as Source[],
  meta: meta as Meta,
};
