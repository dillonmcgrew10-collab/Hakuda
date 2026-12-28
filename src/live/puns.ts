/* The rule of the house: Sumi never says a line without a cat in it. Used by the check before every build, and once more right before she speaks. */
/** what counts. A real cat word, not merely a word with "cat" inside: "category" and "location" do not */
export const PUN = /purr|\bpaw(?!n)|\w*paw(some|sitive|sible|se\b|don\b|ty\b)|\bclaw|meow|\bmew\b|mrow|mrrp|whisker|feline|\bfur\b|\bfur-|\bfurr|fur(real|tunate|ther-ever)|\bun-?fur|\bhiss|\bcats?\b|\bcat-|\bkitt(y|en)|\bkit-|\blitter|nine lives|\btabby|\byarn\b|scratching post|cat(nip|naps?|walk|itude)\b/i
/** blanks are for names of songs, and those do not count: a band called Cats is not her pun */
export const hasPun = (text: string) => PUN.test(text.replace(/\{\w+\}/g, ' '))
const TAILS = ['Purr-iod.', 'Meow you know.', 'And that is the cat\'s whole report.', 'Fur real.', 'Paw on heart.', 'I am not kitten.']
let n = 0
/** should a line ever slip through without one, it gets one */
export const catify = (text: string) => { if (hasPun(text)) return text; console.error('Sumi was about to speak without a cat pun:', text); return `${text.trim()} ${TAILS[n++ % TAILS.length]}` }
