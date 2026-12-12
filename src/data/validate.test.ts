import { describe, expect, it } from 'vitest';
import { SIDE_COUNTS } from './types.ts';
import type { Character, Dataset, Side } from './types.ts';
import { validateDataset } from './validate.ts';
import type { Issue, IssueCode } from './validate.ts';

type Segment = string | string[];

const CHARACTER_IDS: Record<Side, string[]> = {
  achaean: ['achilles', 'agamemnon', 'odysseus', 'ajax', 'diomedes', 'nestor', 'patroclus', 'menelaus'],
  trojan: ['hector', 'paris', 'priam', 'aeneas', 'andromache', 'hecuba'],
  god: ['zeus', 'hera', 'athena', 'apollo', 'thetis', 'poseidon'],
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
    role: [{ text: { en: 'Greatest of the Achaean warriors', ru: 'Величайший из ахейских воинов', el: 'Ο μεγαλύτερος των Αχαιών πολεμιστών' }, book: 0 }],
    moments: [
      { text: { en: 'Quarrels with Agamemnon', ru: 'Ссорится с Агамемноном', el: 'Τσακώνεται με τον Αγαμέμνονα' }, book: 1, ref: '1.121-129' },
    ],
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

function makeValidDataset(): Dataset {
  const characters = (Object.keys(SIDE_COUNTS) as Side[]).flatMap((side) =>
    CHARACTER_IDS[side].map((id) => makeCharacter(id, side)),
  );
  return {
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

function mutated(mutate: (data: Dataset) => void): Dataset {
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

  it('fixture has 20 characters split 8/6/6', () => {
    const data = makeValidDataset();
    expect(data.characters).toHaveLength(20);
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
    for (const key of ['characters', 'relations', 'places', 'sources', 'meta'] as const) {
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
  it('reports fewer than 20 characters in full mode', () => {
    const data = mutated((d) => {
      d.characters.pop();
    });
    expectIssue(validateDataset(data, 'full'), 'count', 'characters');
  });

  it('reports more than 20 characters in full mode', () => {
    const data = mutated((d) => {
      d.characters.push(makeCharacter('extra', 'god'));
    });
    expectIssue(validateDataset(data, 'full'), 'count', 'characters');
  });

  it('reports a wrong side split with 20 characters in full mode', () => {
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
