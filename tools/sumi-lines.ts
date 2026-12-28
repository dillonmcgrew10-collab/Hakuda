import { hasPun } from '../src/live/puns'
import { ARTIST, BUTS, GREW, LIKES, LINES, TASTE, TIPS, TITLES, VERDICTS } from '../src/live/lines'
export function report() {
  const all: string[] = [], put = (k: string, l: readonly (string | { t: string })[]) => { for (const x of l) all.push(k + ': ' + (typeof x === 'string' ? x : x.t)) }
  for (const [k, v] of Object.entries(LINES)) put(k, v.say); for (const [n, o] of Object.entries({ TIPS, LIKES, BUTS, ARTIST, TASTE })) for (const [k, v] of Object.entries(o)) put(n + '.' + k, v)
  for (const [n, l] of TITLES) put('title ' + n, l); for (const [n, , l] of VERDICTS) put('verdict ' + n, l); put('grew', GREW)
  const text = all.map(x => x.slice(x.indexOf(': ') + 2)), seen = new Set<string>(), twice = text.filter(t => seen.size === seen.add(t).size)
  // the check itself is checked: ordinary words must not pass for puns
  const wrong = ['Hello there.', 'This category has a location.', 'I educated the pawn.', 'Further information in the catalogue.', 'It is a nice song, {title}.', 'The spawn of a furious scatter.', 'Historic.'].filter(hasPun).concat(['Purrfect', 'Fur real', 'un-fur-gettable', 'I paws here', 'Claw-ver', 'Hiss-terical', 'feline good', 'I am a cat', 'Meowgical', 'paw-sitively', 'catnap'].filter(x => !hasPun(x)))
  return { count: all.length, bad: all.filter((_, i) => !hasPun(text[i])), twice, wrong }
}
