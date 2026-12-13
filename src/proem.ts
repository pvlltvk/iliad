import type { Lang } from './lang.ts';

export const PROEM_GRC = 'μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';

export const PROEM_TRANSLATION: Record<Lang, { text: string; credit: string }> = {
  en: {
    text: 'Sing, O goddess, the anger of Achilles son of Peleus, that brought countless ills upon the Achaeans.',
    credit: 'Butler, 1898',
  },
  ru: { text: 'Гнев, богиня, воспой Ахиллеса, Пелеева сына,', credit: 'Гнедич' },
  el: { text: 'Ψάλλε, θεά, τὸν τρομερὸν θυμὸν τοῦ Ἀχιλλέως,', credit: 'Πολυλάς' },
};
