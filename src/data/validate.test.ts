import { describe, expect, it } from 'vitest';
import { SIDE_COUNTS } from './types.ts';
import type { BookEntry, Catalogue, Character, Contingent, Dataset, Place, Side } from './types.ts';
import { CATALOGUE_COMPLETE, validateDataset, validateDictionaries } from './validate.ts';
import type { Issue, IssueCode } from './validate.ts';

type Segment = string | string[];

const CHARACTER_IDS: Record<Side, string[]> = {
  achaean: [
    'achilles', 'agamemnon', 'odysseus', 'ajax', 'diomedes', 'nestor', 'patroclus', 'menelaus',
    'calchas', 'idomeneus', 'phoenix', 'antilochus', 'teucer', 'meriones', 'thersites', 'briseis',
  ],
  trojan: [
    'hector', 'paris', 'priam', 'aeneas', 'andromache', 'hecuba',
    'sarpedon', 'glaucus', 'polydamas', 'helen', 'pandarus', 'antenor', 'deiphobus', 'astyanax',
  ],
  god: [
    'zeus', 'hera', 'athena', 'apollo', 'thetis', 'poseidon',
    'ares', 'hephaestus', 'hermes', 'aphrodite', 'iris', 'artemis', 'leto', 'hypnos',
  ],
};

function makeCharacter(id: string, side: Side): Character {
  return {
    id,
    side,
    name: { en: 'Achilles', ru: 'Ахиллес', el: 'Αχιλλέας', grc: 'Ἀχιλλεύς' },
    firstBook: 1,
    epithets: [
      { grc: 'ποδάρκης', text: { en: 'swift-footed', ru: 'быстроногий', el: 'γοργοπόδαρος' }, book: 1, ref: '1.58' },
    ],
    role: [
      { text: { en: 'Greatest of the Achaean warriors', ru: 'Величайший из ахейских воинов', el: 'Ο μεγαλύτερος των Αχαιών πολεμιστών' }, book: 0 },
      { text: { en: 'Withdraws from the fighting', ru: 'Отходит от битвы', el: 'Αποσύρεται από τη μάχη' }, book: 1, ref: '1.488' },
    ],
    moments: Array.from({ length: 4 }, (_, i) => ({
      text: { en: 'Quarrels with Agamemnon', ru: 'Ссорится с Агамемноном', el: 'Τσακώνεται με τον Αγαμέμνονα' },
      book: 1,
      ref: `1.${121 + i}-129`,
    })),
    fate: { text: { en: 'Fate foretold', ru: 'Предсказанная судьба', el: 'Προφητευμένη μοίρα' }, book: 18, ref: '18.96' },
    quotes: [
      {
        grc: 'μῆνιν ἄειδε θεὰ',
        en: 'Sing, goddess, the wrath',
        ru: 'Гнев, богиня, воспой',
        el: 'Τον θυμό τραγούδα, θεά',
        book: 1,
        ref: '1.1',
      },
    ],
    image: {
      file: `${id}.jpg`,
      title: { en: 'Vase painting', ru: 'Вазопись', el: 'Αγγειογραφία' },
      sourceId: 'src-image',
      credit: 'Museum',
      license: 'CC0',
      sourceUrl: 'https://example.org/image',
      book: 0,
    },
  };
}

function makePlace(id: string): Place {
  return {
    id,
    name: { en: 'Place', ru: 'Место', el: 'Τόπος', grc: 'Τόπος' },
    lat: 38,
    lon: 24,
    certainty: 'probable',
    kind: 'city',
    characters: [],
    mentions: [],
  };
}

type Fixture = Dataset & { books: BookEntry[]; catalogue: Catalogue };

const CATALOGUE_SHIPS = [50, 30, 40, 40, 40, 50, 12, 80, 100, 60, 90, 60, 40, 40, 12, 40, 80, 9, 3, 30, 50, 40, 11, 7, 30, 40, 40, 22, 40];

function makeContingent(order: number, ref: string, overrides: Partial<Contingent> = {}): Contingent {
  return {
    id: `people-${order}`,
    order,
    ref,
    ships: 40,
    people: { grc: 'Βοιωτοί', en: 'Boeotians', ru: 'Беотяне', el: 'Βοιωτοί' },
    leaders: [{ characterId: 'ajax', name: { grc: 'Αἴας', en: 'Ajax', ru: 'Аякс', el: 'Αίας' } }],
    home: { name: { grc: 'Ἰθάκη', en: 'Ithaca', ru: 'Итака', el: 'Ιθάκη' }, lat: 38.36, lon: 20.72, placeId: 'ithaca' },
    ...overrides,
  };
}

function makeValidDataset(): Fixture {
  const characters = (Object.keys(SIDE_COUNTS) as Side[]).flatMap((side) =>
    CHARACTER_IDS[side].map((id) => makeCharacter(id, side)),
  );
  return {
    catalogue: {
      book: 2,
      ref: '2.494-759',
      contingents: CATALOGUE_SHIPS.map((ships, i) =>
        makeContingent(i + 1, `2.${494 + i * 9}-${502 + i * 9}`, { ships }),
      ),
    },
    books: Array.from({ length: 24 }, (_, i) => ({
      book: i + 1,
      title: { en: 'Plague', ru: 'Мор', el: 'Λοιμός', grc: 'Λοιμός' },
      summary: { en: 'A plague strikes the camp', ru: 'Мор поражает лагерь', el: 'Λοιμός πλήττει το στρατόπεδο' },
      characters: ['achilles'],
      places: ['troy'],
    })),
    characters,
    relations: [
      {
        id: 'rel-1',
        from: 'achilles',
        to: 'hector',
        type: 'killed',
        book: 22,
        ref: '22.361',
        note: { en: 'Avenges Patroclus', ru: 'Мстит за Патрокла', el: 'Εκδικείται τον Πάτροκλο' },
      },
      { id: 'rel-2', from: 'thetis', to: 'achilles', type: 'parent', book: 0 },
    ],
    places: [
      {
        id: 'troy',
        name: { en: 'Troy', ru: 'Троя', el: 'Τροία', grc: 'Τροίη' },
        lat: 39.957,
        lon: 26.239,
        certainty: 'certain',
        kind: 'city',
        characters: [{ id: 'hector', book: 0 }],
        mentions: [
          { text: { en: 'Besieged city', ru: 'Осаждённый город', el: 'Πολιορκημένη πόλη' }, book: 1, ref: '1.129' },
        ],
      },
      {
        id: 'ithaca',
        name: { en: 'Ithaca', ru: 'Итака', el: 'Ιθάκη', grc: 'Ἰθάκη' },
        lat: 38.36,
        lon: 20.72,
        certainty: 'probable',
        kind: 'island',
        characters: [{ id: 'odysseus', book: 2, ref: '2.173' }],
        mentions: [],
      },
      ...Array.from({ length: 33 }, (_, i) => makePlace(`place-${i + 1}`)),
    ],
    sources: [
      { id: 'src-text', kind: 'text', title: 'Iliad', author: 'Homer', license: 'CC0', url: 'https://example.org/text' },
      { id: 'src-image', kind: 'image', title: 'Vase', author: 'Museum', license: 'CC0', url: 'https://example.org/image' },
      { id: 'src-font', kind: 'font', title: 'Font', author: 'Foundry', license: 'OFL', url: 'https://example.org/font' },
      { id: 'src-tiles', kind: 'tiles', title: 'Tiles', author: 'Mappers', license: 'ODbL', url: 'https://example.org/tiles' },
      { id: 'src-geo', kind: 'geo', title: 'Pleiades', author: 'Pleiades', license: 'CC-BY', url: 'https://example.org/geo' },
      { id: 'src-lib', kind: 'library', title: 'Leaflet', author: 'Leaflet', license: 'BSD-2', url: 'https://example.org/lib' },
    ],
    meta: {
      reviewed: { en: true, ru: false, el: false },
      assets: [
        { kind: 'font', name: 'Font', sourceId: 'src-font' },
        { kind: 'tiles', name: 'Tiles', sourceId: 'src-tiles' },
        { kind: 'geo', name: 'Pleiades', sourceId: 'src-geo' },
        { kind: 'library', name: 'Leaflet', sourceId: 'src-lib' },
      ],
    },
  };
}

function mutated(mutate: (data: Fixture) => void): Fixture {
  const data = structuredClone(makeValidDataset());
  mutate(data);
  return data;
}

function achilles(data: Dataset): Character {
  return data.characters[0]!;
}

function matches(issue: Issue, code: IssueCode, segments: Segment[]): boolean {
  return (
    issue.code === code &&
    segments.every((segment) =>
      (Array.isArray(segment) ? segment : [segment]).some((alternative) => issue.path.includes(alternative)),
    )
  );
}

function expectIssue(issues: Issue[], code: IssueCode, ...segments: Segment[]): void {
  const found = issues.some((issue) => matches(issue, code, segments));
  expect(found, `expected ${code} at ${JSON.stringify(segments)}, got ${JSON.stringify(issues)}`).toBe(true);
}

function expectMessage(issues: Issue[], code: IssueCode, text: string): void {
  const found = issues.some((issue) => issue.code === code && issue.message.includes(text));
  expect(found, `expected ${code} mentioning ${text}, got ${JSON.stringify(issues)}`).toBe(true);
}

function expectNoCode(issues: Issue[], code: IssueCode): void {
  expect(issues.filter((issue) => issue.code === code)).toEqual([]);
}

const relation = (id: string, index: number): Segment => [`relations[${id}]`, `relations[${index}]`];
const place = (id: string, index: number): Segment => [`places[${id}]`, `places[${index}]`];
const source = (id: string, index: number): Segment => [`sources[${id}]`, `sources[${index}]`];

describe('validateDataset: valid input', () => {
  it('accepts a complete valid dataset in full mode', () => {
    expect(validateDataset(makeValidDataset(), 'full')).toEqual([]);
  });

  it('accepts a complete valid dataset in partial mode', () => {
    expect(validateDataset(makeValidDataset(), 'partial')).toEqual([]);
  });

  it('fixture has 44 characters split 16/14/14', () => {
    const data = makeValidDataset();
    expect(data.characters).toHaveLength(44);
    for (const side of Object.keys(SIDE_COUNTS) as Side[]) {
      expect(data.characters.filter((c) => c.side === side)).toHaveLength(SIDE_COUNTS[side]);
    }
  });

  it('accepts a partial dataset with only characters in partial mode', () => {
    const partial = { characters: [makeCharacter('achilles', 'achaean')] };
    expect(validateDataset(partial, 'partial')).toEqual([]);
  });

  it('reports count and schema for a characters-only dataset in full mode', () => {
    const issues = validateDataset({ characters: [makeCharacter('achilles', 'achaean')] }, 'full');
    expectIssue(issues, 'count');
    expectIssue(issues, 'schema');
  });

  it('reports schema for each missing top-level collection in full mode', () => {
    for (const key of ['books', 'catalogue', 'characters', 'relations', 'places', 'sources', 'meta'] as const) {
      const data: Record<string, unknown> = structuredClone(makeValidDataset()) as unknown as Record<string, unknown>;
      delete data[key];
      expectIssue(validateDataset(data, 'full'), 'schema', key);
    }
  });
});

describe('validateDataset: garbage input', () => {
  it.each([
    ['null', null],
    ['a number', 42],
    ['a string', 'x'],
    ['an array', []],
    ['characters as a string', { characters: 'x' }],
  ])('does not throw and reports schema for %s', (_label, input) => {
    for (const mode of ['full', 'partial'] as const) {
      let issues: Issue[] = [];
      expect(() => {
        issues = validateDataset(input, mode);
      }).not.toThrow();
      expectIssue(issues, 'schema');
    }
  });

  it('reports schema when a collection item is not an object', () => {
    const data = mutated((d) => {
      (d.characters as unknown[])[3] = 'oops';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', 'characters');
  });
});

describe('validateDataset: schema', () => {
  it('reports an invalid side', () => {
    const data = mutated((d) => {
      (achilles(d) as unknown as { side: string }).side = 'amazon';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', 'achilles', 'side');
  });

  it('reports an invalid relation type', () => {
    const data = mutated((d) => {
      (d.relations[0] as unknown as { type: string }).type = 'rival';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', relation('rel-1', 0), 'type');
  });

  it('reports an invalid place certainty', () => {
    const data = mutated((d) => {
      (d.places[0] as unknown as { certainty: string }).certainty = 'maybe';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', place('troy', 0), 'certainty');
  });

  it('reports an invalid source kind', () => {
    const data = mutated((d) => {
      (d.sources[0] as unknown as { kind: string }).kind = 'video';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', source('src-text', 0), 'kind');
  });

  it('reports an invalid asset kind', () => {
    const data = mutated((d) => {
      (d.meta.assets[0] as unknown as { kind: string }).kind = 'audio';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', 'assets[0]', 'kind');
  });

  it('reports a missing required field', () => {
    const data = mutated((d) => {
      delete (achilles(d) as Partial<Character>).fate;
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', 'achilles', 'fate');
  });

  it('reports a wrongly typed field', () => {
    const data = mutated((d) => {
      (achilles(d) as unknown as { firstBook: unknown }).firstBook = '1';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', 'achilles', 'firstBook');
  });

  it('reports a non-array where an array is expected', () => {
    const data = mutated((d) => {
      (achilles(d) as unknown as { quotes: unknown }).quotes = 'not an array';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', 'achilles', 'quotes');
  });

  it('reports a non-array top-level collection', () => {
    const data = mutated((d) => {
      (d as unknown as { places: unknown }).places = {};
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', 'places');
  });

  it('reports a non-numeric latitude', () => {
    const data = mutated((d) => {
      (d.places[0] as unknown as { lat: unknown }).lat = '39.9';
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', place('troy', 0), 'lat');
  });

  it('accepts a partial dataset that omits every collection except meta', () => {
    const { meta } = makeValidDataset();
    expect(validateDataset({ meta }, 'partial')).toEqual([]);
  });
});

describe('validateDataset: duplicate-id', () => {
  it('reports duplicate character ids', () => {
    const data = mutated((d) => {
      d.characters[1]!.id = 'achilles';
    });
    expectIssue(validateDataset(data, 'partial'), 'duplicate-id', 'characters', 'achilles');
  });

  it('reports duplicate relation ids', () => {
    const data = mutated((d) => {
      d.relations[1]!.id = 'rel-1';
    });
    expectIssue(validateDataset(data, 'partial'), 'duplicate-id', 'relations', 'rel-1');
  });

  it('reports duplicate place ids', () => {
    const data = mutated((d) => {
      d.places[1]!.id = 'troy';
    });
    expectIssue(validateDataset(data, 'partial'), 'duplicate-id', 'places', 'troy');
  });

  it('reports duplicate source ids', () => {
    const data = mutated((d) => {
      d.sources[1]!.id = 'src-text';
    });
    expectIssue(validateDataset(data, 'partial'), 'duplicate-id', 'sources', 'src-text');
  });
});

describe('validateDataset: l10n', () => {
  it.each(['en', 'ru', 'el'] as const)('reports a missing %s in a character name', (lang) => {
    const data = mutated((d) => {
      delete (achilles(d).name as unknown as Partial<Record<string, string>>)[lang];
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'name', lang);
  });

  it.each(['en', 'ru', 'el'] as const)('reports a whitespace-only %s in a character name', (lang) => {
    const data = mutated((d) => {
      achilles(d).name[lang] = '   ';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'name', lang);
  });

  it('reports a blank epithet text', () => {
    const data = mutated((d) => {
      achilles(d).epithets[0]!.text.en = '';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'epithets[0]', 'en');
  });

  it('reports a blank role text', () => {
    const data = mutated((d) => {
      achilles(d).role[0]!.text.ru = ' ';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'role[0]', 'ru');
  });

  it('reports a blank moment text', () => {
    const data = mutated((d) => {
      achilles(d).moments[0]!.text.el = '';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'moments[0]', 'el');
  });

  it('reports a blank fate text', () => {
    const data = mutated((d) => {
      achilles(d).fate.text.en = '\t';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'fate', 'en');
  });

  it('reports a blank image title', () => {
    const data = mutated((d) => {
      achilles(d).image.title.ru = '';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'image', 'title', 'ru');
  });

  it('reports a blank relation note', () => {
    const data = mutated((d) => {
      d.relations[0]!.note!.el = '';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', relation('rel-1', 0), 'note', 'el');
  });

  it('reports a blank place name', () => {
    const data = mutated((d) => {
      d.places[0]!.name.en = '';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', place('troy', 0), 'name', 'en');
  });

  it('reports a blank place mention', () => {
    const data = mutated((d) => {
      d.places[0]!.mentions[0]!.text.ru = '';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', place('troy', 0), 'mentions[0]', 'ru');
  });

  it.each(['en', 'ru', 'el'] as const)('reports a blank %s in a quote', (lang) => {
    const data = mutated((d) => {
      achilles(d).quotes[0]![lang] = '  ';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'quotes[0]', lang);
  });
});

describe('validateDataset: script', () => {
  it('reports an ru string without Cyrillic letters', () => {
    const data = mutated((d) => {
      achilles(d).name.ru = 'Achilles';
    });
    expectIssue(validateDataset(data, 'partial'), 'script', 'achilles', 'name', 'ru');
  });

  it('reports an el string without Greek letters', () => {
    const data = mutated((d) => {
      achilles(d).name.el = 'Achilles';
    });
    expectIssue(validateDataset(data, 'partial'), 'script', 'achilles', 'name', 'el');
  });

  it('reports an untranslated ru epithet', () => {
    const data = mutated((d) => {
      achilles(d).epithets[0]!.text.ru = 'swift-footed';
    });
    expectIssue(validateDataset(data, 'partial'), 'script', 'achilles', 'epithets[0]', 'ru');
  });

  it('reports an untranslated el quote', () => {
    const data = mutated((d) => {
      achilles(d).quotes[0]!.el = 'Sing, goddess, the wrath';
    });
    expectIssue(validateDataset(data, 'partial'), 'script', 'achilles', 'quotes[0]', 'el');
  });

  it('reports an untranslated ru place mention', () => {
    const data = mutated((d) => {
      d.places[0]!.mentions[0]!.text.ru = 'Besieged city';
    });
    expectIssue(validateDataset(data, 'partial'), 'script', place('troy', 0), 'mentions[0]', 'ru');
  });

  it('does not report script for a blank value, which is an l10n issue', () => {
    const data = mutated((d) => {
      achilles(d).name.ru = '';
    });
    expectIssue(validateDataset(data, 'partial'), 'l10n', 'achilles', 'name', 'ru');
  });
});

describe('validateDataset: grc', () => {
  it('reports a blank name.grc', () => {
    const data = mutated((d) => {
      achilles(d).name.grc = ' ';
    });
    expectIssue(validateDataset(data, 'partial'), 'grc', 'achilles', 'name', 'grc');
  });

  it('reports a name.grc without Greek letters', () => {
    const data = mutated((d) => {
      achilles(d).name.grc = 'Achilleus';
    });
    expectIssue(validateDataset(data, 'partial'), 'grc', 'achilles', 'name', 'grc');
  });

  it('reports an epithet grc without Greek letters', () => {
    const data = mutated((d) => {
      achilles(d).epithets[0]!.grc = 'podarkes';
    });
    expectIssue(validateDataset(data, 'partial'), 'grc', 'achilles', 'epithets[0]', 'grc');
  });

  it('reports a blank quote grc', () => {
    const data = mutated((d) => {
      achilles(d).quotes[0]!.grc = '';
    });
    expectIssue(validateDataset(data, 'partial'), 'grc', 'achilles', 'quotes[0]', 'grc');
  });

  it('reports a place name.grc without Greek letters', () => {
    const data = mutated((d) => {
      d.places[0]!.name.grc = 'Troie';
    });
    expectIssue(validateDataset(data, 'partial'), 'grc', place('troy', 0), 'name', 'grc');
  });
});

describe('validateDataset: book-range', () => {
  it.each([-1, 25, 1.5, Number.NaN])('reports a character item with book %s', (book) => {
    const data = mutated((d) => {
      achilles(d).moments[0]!.book = book;
    });
    expectIssue(validateDataset(data, 'partial'), 'book-range', 'achilles', 'moments[0]', 'book');
  });

  it('accepts the boundary books 0 and 24', () => {
    const data = mutated((d) => {
      achilles(d).role[0]!.book = 0;
      const moment = achilles(d).moments[0]!;
      moment.book = 24;
      moment.ref = '24.10';
    });
    expect(validateDataset(data, 'partial')).toEqual([]);
  });

  it('reports a relation with book 25', () => {
    const data = mutated((d) => {
      d.relations[0]!.book = 25;
    });
    expectIssue(validateDataset(data, 'partial'), 'book-range', relation('rel-1', 0), 'book');
  });

  it('reports a place mention with a negative book', () => {
    const data = mutated((d) => {
      d.places[0]!.mentions[0]!.book = -3;
    });
    expectIssue(validateDataset(data, 'partial'), 'book-range', place('troy', 0), 'mentions[0]', 'book');
  });

  it.each([0, 25, 2.5])('reports firstBook %s', (firstBook) => {
    const data = mutated((d) => {
      achilles(d).firstBook = firstBook;
    });
    expectIssue(validateDataset(data, 'partial'), 'book-range', 'achilles', 'firstBook');
  });

  it('reports a quote with book 0', () => {
    const data = mutated((d) => {
      const quote = achilles(d).quotes[0]!;
      quote.book = 0;
      delete quote.ref;
    });
    expectIssue(validateDataset(data, 'partial'), 'book-range', 'achilles', 'quotes[0]', 'book');
  });
});

describe('validateDataset: book-ref', () => {
  it('reports a missing ref when book is above 0', () => {
    const data = mutated((d) => {
      delete achilles(d).quotes[0]!.ref;
    });
    expectIssue(validateDataset(data, 'partial'), 'book-ref', 'achilles', 'quotes[0]', 'ref');
  });

  it.each(['1', '1.', 'abc', '1.12345', '123.4', '1.5-', '1.5-12345', '1:5'])(
    'reports a malformed ref %j',
    (ref) => {
      const data = mutated((d) => {
        achilles(d).quotes[0]!.ref = ref;
      });
      expectIssue(validateDataset(data, 'partial'), 'book-ref', 'achilles', 'quotes[0]', 'ref');
    },
  );

  it.each(['1.1', '1.121-129', '1.1234'])('accepts the ref %j', (ref) => {
    const data = mutated((d) => {
      achilles(d).quotes[0]!.ref = ref;
    });
    expect(validateDataset(data, 'partial')).toEqual([]);
  });

  it('reports a ref whose book part differs from book', () => {
    const data = mutated((d) => {
      const quote = achilles(d).quotes[0]!;
      quote.book = 16;
      quote.ref = '17.5';
    });
    expectIssue(validateDataset(data, 'partial'), 'book-ref', 'achilles', 'quotes[0]', 'ref');
  });

  it('reports a book-ref mismatch on a relation', () => {
    const data = mutated((d) => {
      d.relations[0]!.ref = '21.361';
    });
    expectIssue(validateDataset(data, 'partial'), 'book-ref', relation('rel-1', 0), 'ref');
  });

  it('reports a missing ref on a place link above book 0', () => {
    const data = mutated((d) => {
      delete d.places[1]!.characters[0]!.ref;
    });
    expectIssue(validateDataset(data, 'partial'), 'book-ref', place('ithaca', 1), 'characters[0]', 'ref');
  });
});

describe('validateDataset: ref-on-background', () => {
  it('reports a ref on a book 0 item', () => {
    const data = mutated((d) => {
      const role = achilles(d).role[0]!;
      role.book = 0;
      role.ref = '1.1';
    });
    expectIssue(validateDataset(data, 'partial'), 'ref-on-background', 'achilles', 'role[0]', 'ref');
  });

  it('reports a ref on a book 0 relation', () => {
    const data = mutated((d) => {
      d.relations[1]!.ref = '1.1';
    });
    expectIssue(validateDataset(data, 'partial'), 'ref-on-background', relation('rel-2', 1), 'ref');
  });
});

describe('validateDataset: nfc', () => {
  it('reports a Greek name built from combining accents', () => {
    const data = mutated((d) => {
      achilles(d).name.el = 'Αχιλλέας'.normalize('NFD');
    });
    expectIssue(validateDataset(data, 'partial'), 'nfc', 'achilles', 'name', 'el');
  });

  it('reports a decomposed Ancient Greek quote', () => {
    const data = mutated((d) => {
      achilles(d).quotes[0]!.grc = 'μῆνιν ἄειδε θεὰ'.normalize('NFD');
    });
    expectIssue(validateDataset(data, 'partial'), 'nfc', 'achilles', 'quotes[0]', 'grc');
  });

  it('reports a decomposed Russian letter', () => {
    const data = mutated((d) => {
      achilles(d).name.ru = 'Ахиллес й'.normalize('NFD');
    });
    expectIssue(validateDataset(data, 'partial'), 'nfc', 'achilles', 'name', 'ru');
  });

  it('reports a non-NFC string outside characters', () => {
    const data = mutated((d) => {
      d.sources[0]!.title = 'Ἰλιάς'.normalize('NFD');
    });
    expectIssue(validateDataset(data, 'partial'), 'nfc', source('src-text', 0), 'title');
  });

  it('reports a non-NFC place name', () => {
    const data = mutated((d) => {
      d.places[1]!.name.grc = 'Ἰθάκη'.normalize('NFD');
    });
    expectIssue(validateDataset(data, 'partial'), 'nfc', place('ithaca', 1), 'name', 'grc');
  });
});

describe('validateDataset: coordinates', () => {
  it.each([29.9, 46.1, Number.NaN, Number.POSITIVE_INFINITY])('reports lat %s', (lat) => {
    const data = mutated((d) => {
      d.places[0]!.lat = lat;
    });
    expectIssue(validateDataset(data, 'partial'), 'coordinates', place('troy', 0), 'lat');
  });

  it.each([11.9, 45.1, Number.NaN])('reports lon %s', (lon) => {
    const data = mutated((d) => {
      d.places[0]!.lon = lon;
    });
    expectIssue(validateDataset(data, 'partial'), 'coordinates', place('troy', 0), 'lon');
  });

  it('reports swapped lat and lon', () => {
    const data = mutated((d) => {
      const troy = d.places[0]!;
      [troy.lat, troy.lon] = [troy.lon, troy.lat];
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'coordinates', place('troy', 0));
  });

  it('accepts coordinates on the window boundary', () => {
    const data = mutated((d) => {
      d.places[0]!.lat = 30;
      d.places[0]!.lon = 45;
      d.places[1]!.lat = 46;
      d.places[1]!.lon = 12;
    });
    expect(validateDataset(data, 'partial')).toEqual([]);
  });
});

describe('validateDataset: count (full only)', () => {
  it('reports fewer than 44 characters in full mode', () => {
    const data = mutated((d) => {
      d.characters.pop();
    });
    expectIssue(validateDataset(data, 'full'), 'count', 'characters');
  });

  it('reports more than 44 characters in full mode', () => {
    const data = mutated((d) => {
      d.characters.push(makeCharacter('extra', 'god'));
    });
    expectIssue(validateDataset(data, 'full'), 'count', 'characters');
  });

  it('reports a wrong side split with 44 characters in full mode', () => {
    const data = mutated((d) => {
      d.characters[0]!.side = 'trojan';
    });
    expectIssue(validateDataset(data, 'full'), 'count');
  });

  it('does not report count in partial mode', () => {
    const data = mutated((d) => {
      d.characters.pop();
      d.characters[0]!.side = 'trojan';
      d.relations = [];
      d.places = [];
    });
    expectNoCode(validateDataset(data, 'partial'), 'count');
  });
});

function nameForms(overrides: Record<string, Partial<Record<'en' | 'ru' | 'el', string>>> = {}): Record<string, Record<string, string>> {
  const never = '(?!)';
  const ids = Object.values(CHARACTER_IDS).flat();
  return Object.fromEntries(ids.map((id) => [id, { en: never, ru: never, el: never, ...overrides[id] }]));
}

const HECTOR_FORMS = { hector: { en: '(?<!\\p{L})Hector' } };

function character(data: Dataset, id: string): Character {
  return data.characters.find((c) => c.id === id)!;
}

describe('validateDataset: name-leak', () => {
  it('accepts a dataset whose texts respect the name rule', () => {
    expect(validateDataset(makeValidDataset(), 'full', { nameForms: nameForms(HECTOR_FORMS) })).toEqual([]);
  });

  it('catches a name used before the character first appears', () => {
    const data = mutated((d) => {
      character(d, 'hector').firstBook = 6;
      achilles(d).moments[0]!.text.en = 'Quarrels with Hector';
    });
    const issues = validateDataset(data, 'full', { nameForms: nameForms(HECTOR_FORMS) });
    expectIssue(issues, 'name-leak', 'characters[achilles].moments[0].text.en');
    expectMessage(issues, 'name-leak', 'Hector');
  });

  it('allows the name once the item book reaches the first book', () => {
    const data = mutated((d) => {
      character(d, 'hector').firstBook = 6;
      const moment = achilles(d).moments[0]!;
      moment.text.en = 'Quarrels with Hector';
      moment.book = 6;
      moment.ref = '6.121-129';
    });
    expectNoCode(validateDataset(data, 'full', { nameForms: nameForms(HECTOR_FORMS) }), 'name-leak');
  });

  it('allows a character to name themself in background text', () => {
    const data = mutated((d) => {
      const hector = character(d, 'hector');
      hector.firstBook = 6;
      hector.role[0]!.text.en = 'Hector, son of Priam';
    });
    expectNoCode(validateDataset(data, 'full', { nameForms: nameForms(HECTOR_FORMS) }), 'name-leak');
  });

  it('limits a relation note by the later of its book and both endpoints', () => {
    const data = mutated((d) => {
      character(d, 'hector').firstBook = 6;
      d.relations[1]!.note = { en: 'Hector watches', ru: 'Смотрит', el: 'Κοιτάζει' };
    });
    expectIssue(validateDataset(data, 'full', { nameForms: nameForms(HECTOR_FORMS) }), 'name-leak', relation('rel-2', 1));
    const reached = mutated((d) => {
      character(d, 'hector').firstBook = 1;
      d.relations[1]!.note = { en: 'Hector watches', ru: 'Смотрит', el: 'Κοιτάζει' };
    });
    expectNoCode(validateDataset(reached, 'full', { nameForms: nameForms(HECTOR_FORMS) }), 'name-leak');
  });

  it('checks place mentions against the mention book', () => {
    const data = mutated((d) => {
      character(d, 'hector').firstBook = 6;
      d.places[0]!.mentions[0]!.text.en = 'Home of Hector';
    });
    expectIssue(validateDataset(data, 'full', { nameForms: nameForms(HECTOR_FORMS) }), 'name-leak', place('troy', 0));
  });

  it('limits book titles and summaries to the book number', () => {
    const data = mutated((d) => {
      character(d, 'hector').firstBook = 6;
      d.books[2]!.summary.en = 'Hector is mentioned';
      d.books[3]!.title.en = 'Hector';
    });
    const issues = validateDataset(data, 'full', { nameForms: nameForms(HECTOR_FORMS) });
    expectIssue(issues, 'name-leak', 'books[3].summary.en');
    expectIssue(issues, 'name-leak', 'books[4].title.en');
    const reached = mutated((d) => {
      character(d, 'hector').firstBook = 6;
      d.books[5]!.summary.en = 'Hector is mentioned';
    });
    expectNoCode(validateDataset(reached, 'full', { nameForms: nameForms(HECTOR_FORMS) }), 'name-leak');
  });

  it('reports a character without a name-forms entry', () => {
    const forms = nameForms();
    delete forms.hector;
    expectIssue(validateDataset(makeValidDataset(), 'full', { nameForms: forms }), 'name-leak', 'name-forms[hector]');
  });

  it('reports a pattern that does not compile', () => {
    const forms = nameForms({ hector: { ru: '(' } });
    expectIssue(validateDataset(makeValidDataset(), 'full', { nameForms: forms }), 'name-leak', 'name-forms[hector].ru');
  });

  it('reports an entry for an unknown character', () => {
    const forms = { ...nameForms(), nobody: { en: 'x', ru: 'x', el: 'x' } };
    expectIssue(validateDataset(makeValidDataset(), 'full', { nameForms: forms }), 'name-leak', 'name-forms[nobody]');
  });

  it('is skipped when no name forms are given', () => {
    expectNoCode(validateDataset(makeValidDataset(), 'full'), 'name-leak');
  });
});

describe('validateDataset: dangling-relation (full only)', () => {
  it('reports an unknown from endpoint in full mode', () => {
    const data = mutated((d) => {
      d.relations[0]!.from = 'nobody';
    });
    expectIssue(validateDataset(data, 'full'), 'dangling-relation', relation('rel-1', 0), 'from');
  });

  it('reports an unknown to endpoint in full mode', () => {
    const data = mutated((d) => {
      d.relations[0]!.to = 'nobody';
    });
    expectIssue(validateDataset(data, 'full'), 'dangling-relation', relation('rel-1', 0), 'to');
  });

  it('reports a self-relation in full mode', () => {
    const data = mutated((d) => {
      d.relations[0]!.to = d.relations[0]!.from;
    });
    expectIssue(validateDataset(data, 'full'), 'dangling-relation', relation('rel-1', 0));
  });

  it('does not report dangling-relation in partial mode', () => {
    const data = mutated((d) => {
      d.relations[0]!.from = 'nobody';
      d.relations[1]!.to = d.relations[1]!.from;
    });
    expectNoCode(validateDataset(data, 'partial'), 'dangling-relation');
  });
});

describe('validateDataset: dangling-place-link (full only)', () => {
  it('reports an unknown character link in full mode', () => {
    const data = mutated((d) => {
      d.places[0]!.characters[0]!.id = 'nobody';
    });
    expectIssue(validateDataset(data, 'full'), 'dangling-place-link', place('troy', 0), 'characters[0]');
  });

  it('does not report dangling-place-link in partial mode', () => {
    const data = mutated((d) => {
      d.places[0]!.characters[0]!.id = 'nobody';
    });
    expectNoCode(validateDataset(data, 'partial'), 'dangling-place-link');
  });
});

describe('validateDataset: missing-source (full only)', () => {
  it('reports an image sourceId that is not in sources in full mode', () => {
    const data = mutated((d) => {
      achilles(d).image.sourceId = 'src-unknown';
    });
    expectIssue(validateDataset(data, 'full'), 'missing-source', 'achilles', 'image', 'sourceId');
  });

  it('reports an asset sourceId that is not in sources in full mode', () => {
    const data = mutated((d) => {
      d.meta.assets[1]!.sourceId = 'src-unknown';
    });
    expectIssue(validateDataset(data, 'full'), 'missing-source', 'assets[1]', 'sourceId');
  });

  it.each(['font', 'tiles', 'geo', 'library'] as const)('reports no asset of kind %s in full mode', (kind) => {
    const data = mutated((d) => {
      d.meta.assets = d.meta.assets.filter((asset) => asset.kind !== kind);
    });
    expectIssue(validateDataset(data, 'full'), 'missing-source', 'assets');
  });

  it('does not report missing-source in partial mode', () => {
    const data = mutated((d) => {
      achilles(d).image.sourceId = 'src-unknown';
      d.meta.assets = [{ kind: 'font', name: 'Font', sourceId: 'src-unknown' }];
    });
    expectNoCode(validateDataset(data, 'partial'), 'missing-source');
  });
});

describe('validateDataset: source-kind (full only)', () => {
  it('reports an image whose source is not an image source in full mode', () => {
    const data = mutated((d) => {
      achilles(d).image.sourceId = 'src-lib';
    });
    expectIssue(validateDataset(data, 'full'), 'source-kind', 'achilles', 'image', 'sourceId');
  });

  it('reports an asset whose source has a different kind in full mode', () => {
    const data = mutated((d) => {
      d.meta.assets[3]!.sourceId = 'src-image';
    });
    expectIssue(validateDataset(data, 'full'), 'source-kind', 'assets[3]', 'sourceId');
  });

  it('does not report source-kind in partial mode', () => {
    const data = mutated((d) => {
      achilles(d).image.sourceId = 'src-lib';
    });
    expectNoCode(validateDataset(data, 'partial'), 'source-kind');
  });
});

describe('validateDataset: required assets (full only)', () => {
  const requiredAssets = [
    { kind: 'font', sourceId: 'src-font' },
    { kind: 'library', sourceId: 'src-lib' },
    { kind: 'tiles' },
    { kind: 'geo' },
  ] as const;

  it('accepts a dataset that credits every required asset', () => {
    expect(validateDataset(makeValidDataset(), 'full', { requiredAssets: [...requiredAssets] })).toEqual([]);
  });

  it('reports a shipped library or font without a credit naming its source', () => {
    for (const required of [requiredAssets[0], requiredAssets[1]]) {
      const data = mutated((d) => {
        d.meta.assets = d.meta.assets.filter((asset) => asset.sourceId !== required.sourceId);
      });
      const issues = validateDataset(data, 'full', { requiredAssets: [...requiredAssets] });
      expectMessage(issues, 'missing-source', `credits "${required.sourceId}"`);
    }
  });

  it('reports a second library whose credit is missing', () => {
    const data = mutated((d) => {
      d.sources.push({ id: 'cytoscape', kind: 'library', title: 'Cytoscape', author: 'Cytoscape', license: 'MIT', url: 'https://example.org/cy' });
    });
    const issues = validateDataset(data, 'full', { requiredAssets: [{ kind: 'library', sourceId: 'cytoscape' }] });
    expectMessage(issues, 'missing-source', 'credits "cytoscape"');
  });

  it.each(['tiles', 'geo'] as const)('reports a missing %s asset in full mode', (kind) => {
    const data = mutated((d) => {
      d.meta.assets = d.meta.assets.filter((asset) => asset.kind !== kind);
    });
    expectMessage(validateDataset(data, 'full', { requiredAssets: [...requiredAssets] }), 'missing-source', `no ${kind} asset`);
  });
});

describe('validateDataset: profile cardinalities and places (full only)', () => {
  const cases: [string, string, (c: Character) => void][] = [
    ['epithets', '0 epithets', (c) => (c.epithets = [])],
    ['epithets', '4 epithets', (c) => (c.epithets = Array.from({ length: 4 }, () => c.epithets[0]!))],
    ['role', '1 role paragraph', (c) => (c.role = [c.role[0]!])],
    ['moments', '3 moments', (c) => (c.moments = c.moments.slice(0, 3))],
    ['moments', '9 moments', (c) => (c.moments = Array.from({ length: 9 }, () => c.moments[0]!))],
    ['quotes', '0 quotes', (c) => (c.quotes = [])],
    ['quotes', '3 quotes', (c) => (c.quotes = Array.from({ length: 3 }, () => c.quotes[0]!))],
  ];

  it.each(cases)('reports %s out of range with %s', (field, _name, mutate) => {
    const data = mutated((d) => mutate(achilles(d)));
    expectIssue(validateDataset(data, 'full'), 'count', 'achilles', field);
  });

  it.each([
    ['1 epithet', (c: Character) => (c.epithets = [c.epithets[0]!])],
    ['3 epithets', (c: Character) => (c.epithets = Array.from({ length: 3 }, () => c.epithets[0]!))],
    ['8 moments', (c: Character) => (c.moments = Array.from({ length: 8 }, () => c.moments[0]!))],
    ['2 quotes', (c: Character) => (c.quotes = [c.quotes[0]!, c.quotes[0]!])],
    ['3 role paragraphs', (c: Character) => (c.role = [c.role[0]!, c.role[1]!, c.role[1]!])],
  ])('accepts %s', (_name, mutate) => {
    const data = mutated((d) => mutate(achilles(d)));
    expect(validateDataset(data, 'full')).toEqual([]);
  });

  it('reports a first role paragraph that is not background', () => {
    const data = mutated((d) => {
      achilles(d).role.reverse();
    });
    expectIssue(validateDataset(data, 'full'), 'book-range', 'achilles', 'role[0].book');
  });

  it.each([34, 46])('reports %i places in full mode', (total) => {
    const data = mutated((d) => {
      d.places = Array.from({ length: total }, (_, i) => makePlace(`p-${i}`));
    });
    expectIssue(validateDataset(data, 'full'), 'count', 'places');
  });

  it.each([35, 45])('accepts %i places', (total) => {
    const data = mutated((d) => {
      d.places = Array.from({ length: total }, (_, i) => makePlace(`p-${i}`));
    });
    expectNoCode(validateDataset(data, 'full'), 'count');
  });

  it('does not enforce cardinalities in partial mode', () => {
    const data = mutated((d) => {
      achilles(d).epithets = [];
      achilles(d).role = [];
      achilles(d).quotes = [];
      d.places = [];
    });
    expectNoCode(validateDataset(data, 'partial'), 'count');
  });
});

describe('validateDataset: id-format', () => {
  it.each(['Achilles', 'a_b', 'a b', 'ахилл', 'a/b'])('reports a character id "%s"', (id) => {
    const data = mutated((d) => {
      achilles(d).id = id;
    });
    expectIssue(validateDataset(data, 'partial'), 'id-format', 'characters', '.id');
  });

  it('reports a bad relation, place and source id', () => {
    const data = mutated((d) => {
      d.relations[0]!.id = 'Rel 1';
      d.places[0]!.id = 'Troy';
      d.sources[0]!.id = 'src_text';
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'id-format', relation('Rel 1', 0));
    expectIssue(issues, 'id-format', place('Troy', 0));
    expectIssue(issues, 'id-format', source('src_text', 0));
  });
});

describe('validateDataset: url', () => {
  it.each([
    ['source url', (d: Dataset) => (d.sources[0]!.url = 'http://example.org/text')],
    ['source url scheme', (d: Dataset) => (d.sources[0]!.url = 'javascript:alert(1)')],
    ['image sourceUrl', (d: Dataset) => (achilles(d).image.sourceUrl = 'http://example.org/image')],
    ['pleiades', (d: Dataset) => (d.places[0]!.pleiades = 'ftp://pleiades.stoa.org/places/1')],
  ])('reports a non-https %s', (_name, mutate) => {
    expectIssue(validateDataset(mutated(mutate), 'partial'), 'url');
  });

  it('allows an http url for a tiles source only', () => {
    const data = mutated((d) => {
      d.sources[3]!.url = 'http://cawm.lib.uiowa.edu/';
    });
    expectNoCode(validateDataset(data, 'partial'), 'url');
    const other = mutated((d) => {
      d.sources[4]!.url = 'http://example.org/geo';
    });
    expectIssue(validateDataset(other, 'partial'), 'url', source('src-geo', 4));
  });

  it('accepts an https pleiades url', () => {
    const data = mutated((d) => {
      d.places[0]!.pleiades = 'https://pleiades.stoa.org/places/550595';
    });
    expectNoCode(validateDataset(data, 'partial'), 'url');
  });
});

describe('validateDataset: books', () => {
  const entry = (data: Fixture, book: number) => data.books[book - 1]!;

  it('reports a wrong number of entries', () => {
    const data = mutated((d) => {
      d.books.pop();
    });
    expectIssue(validateDataset(data, 'full'), 'count', 'books');
  });

  it('reports a book that appears twice and the book it displaced', () => {
    const data = mutated((d) => {
      entry(d, 24).book = 23;
    });
    const issues = validateDataset(data, 'full');
    expectIssue(issues, 'count', 'books[23]');
    expectIssue(issues, 'count', 'books[24]');
  });

  it('reports a book number outside 1-24', () => {
    const data = mutated((d) => {
      entry(d, 1).book = 25;
    });
    expectIssue(validateDataset(data, 'partial'), 'book-range', 'books[25].book');
  });

  it.each(['en', 'ru', 'el'] as const)('reports a blank %s title and summary', (lang) => {
    const data = mutated((d) => {
      entry(d, 3).title[lang] = ' ';
      entry(d, 3).summary[lang] = '';
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'l10n', 'books[3].title', lang);
    expectIssue(issues, 'l10n', 'books[3].summary', lang);
  });

  it('reports a title without Ancient Greek', () => {
    const data = mutated((d) => {
      entry(d, 2).title.grc = 'Plague';
    });
    expectIssue(validateDataset(data, 'partial'), 'grc', 'books[2].title.grc');
  });

  it('reports text that is not NFC-normalized', () => {
    const data = mutated((d) => {
      entry(d, 2).summary.ru = 'Мор поражает лагерь и\u0306';
    });
    expectIssue(validateDataset(data, 'partial'), 'nfc', 'books[2].summary.ru');
  });

  it('reports an unknown character or place', () => {
    const data = mutated((d) => {
      entry(d, 4).characters = ['nobody'];
      entry(d, 4).places = ['nowhere'];
    });
    const issues = validateDataset(data, 'full');
    expectIssue(issues, 'dangling-book-link', 'books[4].characters[0]');
    expectIssue(issues, 'dangling-book-link', 'books[4].places[0]');
  });

  it('reports a character who first appears after the book', () => {
    const data = mutated((d) => {
      achilles(d).firstBook = 5;
      entry(d, 4).characters = ['achilles'];
    });
    expectIssue(validateDataset(data, 'full'), 'book-range', 'books[4].characters[0]');
  });

  it('reports too many characters or places', () => {
    const data = mutated((d) => {
      entry(d, 6).characters = Array.from({ length: 9 }, (_, i) => `character-${i}`);
      entry(d, 6).places = Array.from({ length: 5 }, (_, i) => `place-${i}`);
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'count', 'books[6].characters');
    expectIssue(issues, 'count', 'books[6].places');
  });

  it('reports a repeated character or place within one entry', () => {
    const data = mutated((d) => {
      entry(d, 6).characters = ['achilles', 'hector', 'achilles'];
      entry(d, 6).places = ['troy', 'troy'];
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'duplicate-id', 'books[6].characters[2]');
    expectIssue(issues, 'duplicate-id', 'books[6].places[1]');
  });
});

describe('validateDataset: catalogue', () => {
  const contingent = (data: Fixture, index: number) => data.catalogue.contingents[index]!;

  it('accepts a catalogue stub in both modes', () => {
    expect(validateDataset(makeValidDataset(), 'full')).toEqual([]);
    expect(validateDataset({ catalogue: makeValidDataset().catalogue }, 'partial')).toEqual([]);
  });

  it('requires the book and the whole-catalogue ref', () => {
    const data = mutated((d) => {
      (d.catalogue as { book: number }).book = 3;
      d.catalogue.ref = '2.494-700';
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'schema', 'catalogue.book');
    expectIssue(issues, 'schema', 'catalogue.ref');
  });

  it('reports duplicate ids', () => {
    const data = mutated((d) => {
      contingent(d, 1).id = contingent(d, 0).id;
    });
    expectIssue(validateDataset(data, 'partial'), 'duplicate-id', 'catalogue.contingents');
  });

  it('requires order 1..n without gaps', () => {
    const data = mutated((d) => {
      contingent(d, 2).order = 4;
    });
    expectIssue(validateDataset(data, 'partial'), 'catalogue-order', 'people-3', 'order');
  });

  it('keeps refs inside 2.494-759, in the Catalogue book', () => {
    const data = mutated((d) => {
      contingent(d, 0).ref = '2.480-502';
      contingent(d, 1).ref = '2.503-800';
      contingent(d, 2).ref = '3.512-520';
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'book-ref', 'people-1', 'ref');
    expectIssue(issues, 'book-ref', 'people-2', 'ref');
    expectIssue(issues, 'book-ref', 'people-3', 'ref');
  });

  it('rejects overlapping or out-of-order ranges', () => {
    const data = mutated((d) => {
      contingent(d, 1).ref = '2.500-511';
    });
    expectIssue(validateDataset(data, 'partial'), 'catalogue-order', 'people-2', 'ref');
  });

  it('rejects non-positive ship counts', () => {
    const data = mutated((d) => {
      contingent(d, 0).ships = 0;
    });
    expectIssue(validateDataset(data, 'partial'), 'schema', 'people-1', 'ships');
  });

  it('keeps homes in the Aegean world', () => {
    const data = mutated((d) => {
      contingent(d, 0).home.lat = 33;
      contingent(d, 1).home.lon = 30;
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'coordinates', 'people-1', 'home.lat');
    expectIssue(issues, 'coordinates', 'people-2', 'home.lon');
  });

  it('requires localized names with Greek', () => {
    const data = mutated((d) => {
      contingent(d, 0).people.ru = '';
      contingent(d, 1).leaders[0]!.name.grc = 'Ajax';
      contingent(d, 2).home.name.el = '';
    });
    const issues = validateDataset(data, 'partial');
    expectIssue(issues, 'l10n', 'people-1', 'people.ru');
    expectIssue(issues, 'grc', 'people-2', 'leaders[0].name.grc');
    expectIssue(issues, 'l10n', 'people-3', 'home.name.el');
  });

  it('requires NFC strings', () => {
    const data = mutated((d) => {
      contingent(d, 0).people.en = 'Boeotians'.replace('o', 'o\u0301');
    });
    expectIssue(validateDataset(data, 'partial'), 'nfc', 'people-1');
  });

  it('requires https pleiades urls', () => {
    const data = mutated((d) => {
      contingent(d, 0).home.pleiades = 'http://pleiades.stoa.org/places/1';
    });
    expectIssue(validateDataset(data, 'partial'), 'url', 'people-1', 'home.pleiades');
  });

  it('checks characterId and placeId in full mode', () => {
    const data = mutated((d) => {
      contingent(d, 0).leaders[0]!.characterId = 'nobody';
      contingent(d, 1).home.placeId = 'nowhere';
    });
    expect(validateDataset(data, 'partial')).toEqual([]);
    const issues = validateDataset(data, 'full');
    expectIssue(issues, 'dangling-catalogue-link', 'people-1', 'leaders[0].characterId');
    expectIssue(issues, 'dangling-catalogue-link', 'people-2', 'home.placeId');
  });

  it('does not allow a leader who first appears after Book 2', () => {
    const data = mutated((d) => {
      character(d, 'ajax').firstBook = 7;
    });
    expectIssue(validateDataset(data, 'full'), 'book-range', 'people-1', 'leaders[0].characterId');
  });

  it('applies the name rule at book 2', () => {
    const data = mutated((d) => {
      character(d, 'hector').firstBook = 6;
      contingent(d, 0).leaders[0]!.name.en = 'Hector';
    });
    expectIssue(validateDataset(data, 'full', { nameForms: nameForms(HECTOR_FORMS) }), 'name-leak', 'people-1', 'leaders[0].name.en');
  });

  it.runIf(CATALOGUE_COMPLETE)('requires 29 contingents and 1186 ships once the catalogue is complete', () => {
    const data = mutated((d) => {
      d.catalogue.contingents.pop();
    });
    const issues = validateDataset(data, 'partial');
    expectMessage(issues, 'count', '29 contingents');
    expectMessage(issues, 'count', '1186 ships');
  });

  it.skipIf(CATALOGUE_COMPLETE)('does not check the 29 contingents and 1186 ships while the catalogue is a stub', () => {
    expectNoCode(validateDataset(makeValidDataset(), 'partial'), 'count');
  });
});

describe('validateDictionaries', () => {
  const dictionaries = (): Record<string, Record<string, string>> => ({
    en: { 'a.title': 'Title', 'a.book': 'Book {n}' },
    ru: { 'a.title': 'Заголовок', 'a.book': 'Книга {n}' },
    el: { 'a.title': 'Τίτλος', 'a.book': 'Βιβλίο {n}' },
  });

  it('accepts matching dictionaries', () => {
    expect(validateDictionaries(dictionaries())).toEqual([]);
  });

  it('reports a key missing from one language', () => {
    const data = dictionaries();
    delete data.ru!['a.book'];
    expectIssue(validateDictionaries(data), 'i18n', 'ru', 'a.book');
  });

  it('reports a blank value', () => {
    const data = dictionaries();
    data.el!['a.title'] = '  ';
    expectIssue(validateDictionaries(data), 'i18n', 'el', 'a.title');
  });

  it('reports a placeholder mismatch', () => {
    const data = dictionaries();
    data.ru!['a.book'] = 'Книга {m}';
    expectMessage(validateDictionaries(data), 'i18n', 'placeholders differ');
  });

  it('reports a missing dictionary', () => {
    const data: Record<string, unknown> = dictionaries();
    delete data.el;
    expectIssue(validateDictionaries(data), 'i18n', 'i18n.el');
  });
});
