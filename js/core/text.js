// Text rules for Persian, Arabic and English: normalising, counting, phrase matching and typing fixes.
export const ZW = '\u200c';
const LET = 'A-Za-z\u00c0-\u024f\u0621-\u064a\u066e-\u06d3\u06d5\u06fa-\u06ff';
const FA = '\u0621-\u064a\u067e\u0686\u0698\u06a9\u06af\u06cc\u06c0';
export const toLatinDigits = s => s.replace(/[\u06f0-\u06f9]/g, c => c.charCodeAt(0) - 0x6f0).replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660);
/** For comparing and searching: one form for ی/ک, no vowel marks, half-spaces as spaces, lower case. */
export const norm = s => toLatinDigits((s || '').normalize('NFC')).replace(/[\u064b-\u065f\u0670\u0640\u200d-\u200f\u202a-\u202e\ufeff]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ؤ/g, 'و')
  .replace(/[\u200c\u00a0]/g, ' ').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Same, but with every space removed, so «دندان ها», «دندان‌ها» and «دندانها» are equal. */
export const squeeze = s => norm(s).replace(/ /g, '');
export const words = s => ((s || '').match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200c'’-]*/gu) || []);
export const wordCount = s => words(s).length;
export const sentences = s => (s || '').split(/(?<=[.!?؟…])\s+|\n+/).map(x => x.trim()).filter(x => wordCount(x) > 0);

const CLS = { 'ی': '[یيى]', 'ک': '[کك]', 'ا': '[اأإآٱ]', 'ه': '[هة]', 'و': '[وؤ]' };
/** A pattern that finds a phrase however its spaces and half-spaces are typed, with common endings allowed. */
export function phrasePattern(phrase, lang = 'fa') {
  const toks = norm(phrase).split(' ').filter(Boolean); if (!toks.length) return null;
  const M = '[\u064b-\u065f\u0670\u0640]*';
  const one = t => [...t].map(c => (CLS[c] || c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) + (lang === 'en' ? '' : M)).join('');
  if (lang === 'en') return new RegExp(`(?<![${LET}])${toks.map(one).join("[\\s\\-]+")}(?:'?s|es)?(?![${LET}])`, 'giu');
  const pre = lang === 'ar' ? '(?:[وفبلك]{0,2}ال|لل|[وبلف])?' : '';
  const end = lang === 'ar' ? '' : `(?:[\\s${ZW}]*(?:های|هایی|ها|هایش|هایتان)|ی|یی|[\\s${ZW}]ی)?`;
  return new RegExp(`(?<![${LET}])${toks.map(t => pre + one(t)).join(`[\\s${ZW}]*`)}${end}(?![${LET}])`, 'giu');
}
export const countPhrase = (text, phrase, lang) => { const p = phrasePattern(phrase, lang); return p ? (text.match(p) || []).length : 0; };

const STEMS = 'توان|شو|کن|گرد|گیر|باش|ده|رو|خور|یاب|مان|رس|ساز|خواه|بین|گذار|آور|افت|کش|پرداز|بخش|گوی|زن|بر|پذیر|کوش|نوش|جو|پوش|چسب|ریز|دار|آی|افزای|کاه|نمای';
const NOUNS = 'دندان|لثه|درمان|روکش|مراقبت|روش|عفونت|بافت|علت|علامت|نشانه|بیمار|بیماری|ایمپلنت|لمینت|کامپوزیت|بریس|پروتز|ریشه|آسیب|دارو|باکتری|سلول|متخصص|دندانپزشک|مشکل|عارضه|مزیت|نکته|سوال|هزینه|ماده|ویژگی|تکنیک|دستگاه|غذا|نوشیدنی|مقاله|مورد|گزینه|جراحی|کلینیک|کودک|خانم|انسان|فرد|سال|ماه|هفته|روز|ساعت|دقیقه';
/** Typing fixes. Each rule changes characters only; links and tags are never touched. */
export const RULES = [
  { id: 'arabicChars', langs: ['fa'], re: /[يك]/g, to: m => (m === 'ي' ? 'ی' : 'ک') },
  { id: 'nbsp', re: /\u00a0+/g, to: ' ' },
  { id: 'tatweel', langs: ['fa', 'ar'], re: /ـ+/g, to: '' },
  { id: 'mi', langs: ['fa'], re: new RegExp(`(?<![${FA}${ZW}])(ن?می) +(?=[${FA}])`, 'g'), to: '$1' + ZW },
  { id: 'miJoined', langs: ['fa'], re: new RegExp(`(?<![${FA}${ZW}])(ن?می)((?:(?:${STEMS})(?:م|د|یم|ید|ند)|توان|کرد(?:م|یم|ید|ند|ه)?|شد(?:م|یم|ید|ند|ه)?|گردد|دان(?:م|د|یم|ید|ند)))(?![${FA}])`, 'g'), to: '$1' + ZW + '$2' },
  { id: 'ha', langs: ['fa'], re: new RegExp(`([${FA}]) +(ها(?:ی|یی|یم|یت|یش|یمان|یتان|یشان)?)(?![${FA}])`, 'g'), to: '$1' + ZW + '$2' },
  { id: 'haJoined', langs: ['fa'], re: new RegExp(`(?<![${FA}${ZW}])(${NOUNS})(ها(?:ی|یی|یم|یت|یش|یمان|یتان|یشان)?)(?![${FA}])`, 'g'), to: '$1' + ZW + '$2' },
  { id: 'tar', langs: ['fa'], re: new RegExp(`([${FA}]{2,}) +(ترین(?:[${FA}]{0,2}))(?![${FA}])`, 'g'), to: '$1' + ZW + '$2' },
  { id: 'heYe', langs: ['fa'], re: new RegExp(`(ه) +(ی)(?![${FA}${ZW}])`, 'g'), to: '$1' + ZW + '$2' },
  { id: 'latinMarks', langs: ['fa', 'ar'], re: new RegExp(`(?<=[${FA}] ?)([?,;])(?= |$|[${FA}])`, 'g'), to: m => ({ '?': '؟', ',': '،', ';': '؛' })[m] },
  { id: 'spaceBefore', re: / +(?=[،؛؟!:,;)»\]]|\.(?!\w))/g, to: '' },
  { id: 'spaceAfterOpen', re: /(?<=[(«\[]) +/g, to: '' },
  { id: 'spaceAfter', langs: ['fa', 'ar'], re: new RegExp(`([،؛؟])(?=[${FA}])`, 'g'), to: '$1 ' },
  { id: 'doubleSpace', re: / {2,}/g, to: ' ' },
];
export const rulesFor = lang => RULES.filter(r => !r.langs || r.langs.includes(lang));
export function fixText(s, lang, counts) {
  for (const r of rulesFor(lang)) s = s.replace(r.re, (...a) => {
    const res = typeof r.to === 'function' ? r.to(a[0]) : r.to.replace(/\$(\d)/g, (x, n) => a[+n] ?? '');
    if (counts && res !== a[0]) counts[r.id] = (counts[r.id] || 0) + 1;
    return res;
  });
  return s;
}
const STOP = { fa: 'و در به از که این آن را با برای است هم یا تا بر یک های ها می شود شده چه چیست انواع'.split(' '), ar: 'و في من على إلى عن أن هذا هذه التي الذي هو هي ما أو مع'.split(' ').map(norm), en: 'the a an and or of to in for on with is are what how your you after before'.split(' ') };
export const keyTerms = (s, lang) => norm(s).split(' ').filter(w => w.length > 1 && !(STOP[lang] || []).includes(w));
/** Address part for a title: words joined with dashes, no half-spaces or marks. */
export const makeSlug = (s, lang) => {
  let x = toLatinDigits(s || '').replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[\u200c\u00a0_/]/g, ' ').replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim().replace(/[\s-]+/g, '-');
  if (lang !== 'ar') x = x.replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  return lang === 'en' ? x.toLowerCase() : x;
};
