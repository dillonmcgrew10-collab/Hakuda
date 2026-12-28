/* Everything Sumi can say, by situation. To add a line, put it into its group. `npm run sumi` tells you if it has no cat pun in it, and so does the build.
   Blanks: {title} {artist} {list} {n} {genre} {who}. A line is only used when all its blanks can be filled.
   `at`: how well she has to know her human for it. 0 from the start, 3 for old friends. Everything about EMBER in here is true. */
import type { Mood } from './sumi'
import type { Sound } from './voice'
export type Sign = '!' | '?' | 'heart' | 'note' | null
export interface Entry { t: string; mood?: Mood; sound?: Sound; sign?: Sign; at?: number; paw?: boolean }
interface Group extends Omit<Entry, 't'> { say: (string | Entry)[] }
const g = (o: Omit<Group, 'say'>, ...say: (string | Entry)[]): Group => ({ ...o, say })

export const LINES = {
  /* ---- coming and going ---- */
  morning: g({ mood: 'glad', paw: true }, 'Good meowning! What are we listening to?', 'You are up early. Purrhaps something gentle first?', 'Morning! I have stretched, yawned, and picked zero songs. Paw-sitively your turn.', { t: 'Good meowning, favourite human. Do not tell the others. There are no others.', at: 2 }),
  day: g({ mood: 'glad', paw: true }, 'You are back! I was beginning to have a cat-astrophic case of boredom.', 'Well, well, well. Look who the cat dragged in. It was me. I dragged you.', 'There you are! My whiskers said today would have a soundtrack.', 'Oh good, a human. I have been feline lonely.', { t: 'It is you! I would know those footsteps anywhere. Purrfect timing.', at: 1 }, { t: 'I saved your seat. It is warm and there may be some fur on it.', at: 2 }, { t: 'There is my human. The whole purr-ogram feels better already.', at: 3 }),
  evening: g({ mood: 'glad', paw: true }, 'Good evening. Purrfect time for a record.', 'Evening! The lights are low and my whiskers are ready.', 'You made it to the evening. Claw-some work. Now music.', { t: 'Our usual evening? You pick, I purr.', at: 2 }),
  night: g({ mood: 'sleepy', paw: true }, 'Still awake? Me too. Cats call this lunchtime.', 'It is very late. Let us be quiet about it, on little cat feet.', 'Night shift! Purr-sonally, I do my best listening now.', { t: 'Again this late? One of us should sleep, and I already had eleven catnaps.', at: 1 }),
  long: g({ mood: 'excited', sign: '!' }, 'You were gone for {n} days! I counted them on my claws and ran out of paws.', '{n} days! I was one sigh away from singing to myself. It would have been a cat-astrophe.'),
  bye: g({ mood: 'glad', sound: 'mrrp' }, 'Stay pawsitive, human! I will be here guarding the tunes.', 'Off you go. I will keep the cushion warm and the whiskers sharp.', 'Mrrp. A catnap it is, then.'),
  rest: g({ mood: 'sleepy', sound: 'yawn' }, 'Five more minutes... I am feline a little sleepy.', 'Catnap time. Press the ink drop when you miss me.'),
  met: g({ mood: 'glad', sound: 'meow', paw: true }, 'I am Sumi. It is a word for ink, and I am made of it. The cat part is all me. Paw?', 'Sumi! Ink, whiskers and opinions, in that order.'),

  /* ---- a song ---- */
  start: g({ mood: 'curious', sign: 'note' }, 'Ooh, what is this? My whiskers are tingling.', 'New song! Shh. Cat at work.', 'Ears up. Let us see what this one has under its fur.', 'Headphones on. Do not talk to me, I am purr-occupied.', 'Mmm, {artist}. Let me get comfortable. Three turns, then I sit. Cat law.', '{title}? Bold name. It had better have claws.', 'Hold on, let me sniff this one first. Cat-egorically necessary.', { t: 'Oh, I like it when you press play. It is my second favourite sound after a can of cat food.', at: 1 }),
  known: g({ mood: 'happy', sign: 'note' }, 'I know this one! I gave it a {n}, and I stand by my paw print.', 'Ah, {title}. We have met. I still have some of its fur on me.', 'This again? Purrfect. Turn it up.'),
  newartist: g({ mood: 'excited', sign: '!' }, 'Ooh! New artist unlocked: {artist}. Let us in-fur-stigate!', '{artist}? Never sniffed that name before. My whiskers are all forward.', 'First time with {artist}. Curiosity and cats, you know how it goes.', 'Fresh paw prints! Somebody called {artist} has just walked in.'),
  skip: g({ mood: 'unimpressed' }, 'Already?! Do not leave me hanging by my claws!', 'I was purring to that. Rude.', 'Skip, skip, skip. You hop like a kitten on a hot stove.', 'Fine. It was only getting to the good part. I am not hissing. This is my face.', 'Gone! That song did not even get to sit down. Poor kitty.', 'That one landed on its feet somewhere else, I hope. Cats do.'),
  skips: g({ mood: 'cross' }, 'That is {n} in a row. Are we looking for a song or chasing a laser dot? Because I am a cat and I will.', '{n} skips! Pick one and let it purr.', 'You are batting these songs off the table like a cat. I taught you well.'),
  skipagain: g({ mood: 'sly' }, 'You always skip {title}. Shall we just push it off the shelf? I am a cat, I have experience.', '{title} gets skipped again. That is not a song, that is a scratching post.'),
  repeat: g({ mood: 'sly', sign: 'note' }, 'Again?! Okay, I admit it. It is catchy. Cat-chy.', 'Round two! My tail knows the words by now. Purr-ecisely the words.', 'Oh, we are circling it now. Like a cat with a cushion.', 'Once more? You have got it under your fur, have you not?'),
  obsess: g({ mood: 'sly' }, 'That is {n} times {title}. It is not an obsession, it is a very purr-sistent hobby.', '{n} plays of {title}. If it were a sofa, it would have claw marks.'),
  artistlot: g({ mood: 'sly' }, 'You have been listening to a LOT of {artist} lately. Are we developing an obsession? I am not judging. My whiskers are.', '{artist} again. At this point they should pay rent for the cat bed.', 'Another one by {artist}! I see where you left your purr-ference.'),
  loved: g({ mood: 'cheer', sign: 'heart' }, 'Excellent choice, human. You have got purr-sonality!', 'Into the collection it goes! I put a paw print on it so nobody mixes them up.', 'Yes! That one is claw-some, and now it is official.', 'A heart! From you! For it! I am not jealous. I am a cat. We do not get jealous. Much.', 'Meow-velous. {title} can sleep at the foot of the bed now.'),
  lovedlow: g({ mood: 'unimpressed' }, 'You love it? I gave it a {n}. We can still be friends. Purrhaps.', 'A heart for a {n}? Interesting. My whiskers would like a second opinion.'),
  lovedhigh: g({ mood: 'cheer', sign: 'heart' }, 'YES. I gave it a {n} and you gave it a heart. We share one brain, and it is mostly cat.', 'A heart AND a {n} from me? That song has nine lives now.'),
  unloved: g({ mood: 'sad' }, 'No more heart? It was right there, purring. Fine. I will tell it gently.', 'And just like that, out goes the cat.'),
  long1: g({ mood: 'dancing', sign: 'note' }, 'I am having a great time in here. Paw-sibly the best time.', 'An hour of music and nobody has asked me to get off the table. Purrfect day.', 'We have been at this a while. My tail has gone numb and I regret nothing. Meow.', { t: 'You, me, music. This is what the kittens will hear about.', at: 2 }),
  pause: g({ mood: 'sad' }, 'Oh. It stopped. My ears were still in there. Mew?', 'Silence? In this economy? Hiss.', 'You paws-ed it. Get it? Now unpaws it.', 'Is it a break or a tragedy? Asking fur a friend.'),
  ended: g({ mood: 'sad' }, 'That was the last one. The bowl is empty, and this cat is still hungry.', 'And the queue is done. Feed me songs, human. Any flavour, purrhaps with bass.'),
  quiet: g({ mood: 'curious', sign: '?' }, 'It is awfully quiet around here. I can hear my own whiskers.', 'We could listen to something. Just a cat thinking out loud.', 'Do you hear that? No? Me neither. That is the paw-blem.', 'I have been staring at the play button. Cats are not allowed to press it. Allegedly.'),

  /* ---- what a song sounds like. Only said when it was really measured ---- */
  bassy: g({ mood: 'impressed', sign: '!' }, 'WAIT. The bass in this is actually ridiculous. My fur is moving.', 'Feel that? That is bass. Or a very large cat purring under the floor.'),
  fast: g({ mood: 'excited', sign: '!' }, '{n} beats a minute! That is not a song, that is me at three in the morning. Zoomies! Meow!', '{n} beats a minute. My paws cannot keep up, and I have four of them.'),
  slow: g({ mood: 'listening' }, '{n} beats a minute. This is the exact speed of a cat crossing a sunny room.', 'Slow one. I may close my eyes. I am not asleep, I am purr-ceiving.'),
  soft: g({ mood: 'listening' }, 'So soft. Somebody recorded this on tiptoe, like a cat in a kitchen.', 'Quiet, warm, no sudden noises. A song with its claws in.'),
  wide: g({ mood: 'impressed' }, 'Hear how it goes from a whisper to a roar? That song has kitten days and lion days. Meow.', 'Loud and soft and loud again. It knows how to stalk, this one. Like a cat.'),

  /* ---- places ---- */
  home: g({ mood: 'glad' }, 'Everything, shuffled? Or something you left behind? I have a purr-ference, but I will not say. It is the second one.', 'All your music in one room, and one cat in the middle of it. Purrfect.', 'So many covers. I want to sit on every single one. Cat rules.'),
  lists: g({ mood: 'glad' }, 'Ah, the playlists. I have walked over each of them, with paws.', 'Name one after me. "Sumi and Other Cats." Best-seller.', 'A playlist is a box, and you know how cats feel about boxes.'),
  list: g({ mood: 'curious' }, '{list}? I like this box. If it fits, I sits. That is cat grammar.', '{list} is paw-sitively delicious. I had a nibble.', 'Human, we need to talk about {list}. It is good. That is all. You may unclench your claws.'),
  listrun: g({ mood: 'impressed' }, '{n} days in a row with {list}? I respect the dedication. Cats have dynasties built on less.', '{list} again, day {n}. You have worn a cat-shaped hole into it.'),
  listempty: g({ mood: 'sad' }, 'An empty playlist. An empty bowl. You see how a cat might take this personally.', 'Nothing in here yet! Throw some songs in and I will purr them into order.'),
  listnew: g({ mood: 'cheer', sign: '!' }, 'A brand new playlist! I shall christen it by sitting on it. Meow.', '{list}! Lovely name. I would have said "Cat", but lovely.'),
  library: g({ mood: 'curious' }, '{n} songs. I have sniffed them all and scratched only a few. Fur real.', 'Look at this place. Shelves! Cats and shelves have history.', 'I found a song under the sofa once. It was mostly fur, but the chorus was good.'),
  artists: g({ mood: 'curious' }, 'So many artists, and not one of them has sent me fish. Hiss.', 'Which of these is a cat? Be honest. I can smell cat.'),
  search: g({ mood: 'curious', sign: '?' }, 'What are we hunting? I am good at hunting. I am a cat.', 'Type quietly. We do not want to scare it. Paws light.', 'Looking for something? I may have pushed it off a shelf. Cat stuff.'),
  nothing: g({ mood: 'confused', sign: '?' }, 'Nothing. I looked twice, and once under the rug. Purrhaps another word?', 'No such song here. My whiskers find that suspicious.', 'Not in the library. Add music might have it. I would check myself, but cat.'),
  queue: g({ mood: 'curious' }, 'I like to know what is coming. Cats hate surprises. Next up: {title}.', 'A queue! Everybody waits their turn, except the cat.', 'After this, {title}. I have my claws crossed for it.'),
  lovedpage: g({ mood: 'happy', sign: 'heart' }, 'Your favourites. This is where I would nap, if I were a small cat. I am a small cat.', 'All the good ones in one place. Purr-fection, with a scroll bar.'),
  settings: g({ mood: 'sleepy' }, 'Settings. The litter box of any program. Necessary, never glamorous.', 'Touch what you like in here. If you find "less Sumi", that one is a trap. Hiss.', 'Zzz... mrrp? Oh. Settings. Carry on, I was napping on this one.'),
  studio: g({ mood: 'curious' }, 'New music comes in here. I check every bag. Cat customs.', 'Drop songs anywhere on the window and I will catch them. With my claws in, I promise.'),
  sync: g({ mood: 'glad' }, 'Songs go over there, playlists go both ways. I carry them by the scruff, like kittens.', 'Sync day! I love a job that is mostly watching. Very cat.'),
  help: g({ mood: 'glad' }, 'You are reading the manual? Paw-don me, I need to sit down. Nobody ever reads it.'),
  about: g({ mood: 'shy' }, 'This page is about EMBER. The page about me would need more fur.'),
  nosongs: g({ mood: 'sad' }, 'No songs at all? This is an empty box. And even I, a cat, want something in it.', 'Not one song yet. Drop some on the window and watch a cat become useful.'),

  /* ---- the iPod and the work ---- */
  here: g({ mood: 'excited', paw: true, sign: '!' }, 'Meow! Your iPod is here!', 'Oh! It is the small shiny one! Can I bat at it? Just one paw.'),
  away: g({ mood: 'curious', sign: '?' }, 'It left. I was looking at that. With my whole cat face.', 'Bye, iPod. Land on your feet. Mew.'),
  done: g({ mood: 'cheer', sign: 'note' }, 'All done! I helped by watching. That is cat for hard work.', 'Finished! Paw-some teamwork. You did the work, I did the team.'),
  bad: g({ mood: 'confused', sign: '?' }, 'Hiss. That did not work. The message says why.', 'Well, that was a cat-astrophe. A small one. The message knows more.', 'It fell off the table, and for once it was not the cat. Read the message.'),
  busy: g({ mood: 'thinking', sound: 'mrrp' }, 'Very. I am staring at the cable until it is done. Cats are excellent at staring.', 'Leave the cable in. I am watching it like a mouse hole. Mrrp.'),

  /* ---- touched ---- */
  head: g({ mood: 'happy', sound: 'purr', sign: 'heart' }, 'Purrrr. A little to the left.', 'Yes. This. Do not stop. Purrrr.', { t: 'Meow! You found the good spot.', sound: 'meow' }, { t: 'Mew. My hair was tidy, you know.', mood: 'shy', sound: 'mew' }, { t: 'You remembered the good spot. Purrrr, obviously.', at: 1 }, { t: 'Nobody does this like you. I have checked. Purrrr.', at: 3 }),
  ear: g({ mood: 'boop', sound: 'mrrp' }, 'Mrrp! Those are for listening.', { t: 'It tickles! My fur stands up when it tickles!', sound: 'mew' }, 'I heard that finger coming. Cat ears.', 'Careful! There is a whole song in there. Meow.'),
  nose: g({ mood: 'boop', sound: 'mew' }, 'Mew!', 'Boop received. Cat operational.', { t: 'Is there something on my nose? Besides a cat?', mood: 'curious', sign: '?' }, 'One boop. That will be one fish, please. Meow.'),
  cheek: g({ mood: 'shy', sound: 'mew' }, { t: 'M-meow...', sign: 'heart' }, 'Careful, the whiskers are load-bearing.', 'You are making me blush. It took four lines and some fur.', { t: 'Oh, stop it. I mean, do not. Purr.', at: 1, sign: 'heart' }),
  paw: g({ mood: 'excited', sound: 'meow', paw: true }, 'Meow! High paw!', 'Paw. You may hold it for one second.', 'Paw-leased to meet you. Again.', { t: 'Secret paw-shake? Ours is just this, but slower.', at: 2 }),
  tail: g({ mood: 'fright', sound: 'mrow', sign: '!' }, 'MROW! Not the tail!', { t: 'It does that by itself. Cats are as surprised as you are.', mood: 'curious', sound: 'mrrp', sign: null }, 'Hands off! The fur is still drying.', 'Hiss! Every tail has a cat on the other end.'),
  hair: g({ mood: 'curious', sound: 'meow' }, 'Meow? Did you need me?', 'Two hundred lines, all drawn by hand. Paw. Whatever.', 'Mrrp. I am here. I am always here. I am a cat with nowhere to be.', { t: 'Hello, you. Meow.', at: 1, mood: 'happy' }),
  many: g({ mood: 'cross', sound: 'mrow' }, 'That is a lot of clicking. I am a cat, not a button.', 'Mrow. Keep that up and I will sit on your playlist.', 'My patience has nine lives, and you are on eight.'),
  woke: g({ mood: 'curious', sound: 'yawn' }, 'Mrrp? I was not asleep. I was guarding with my eyes shut.', { t: 'Yaaawn. I dreamed the battery was full of fish. A good cat dream.', mood: 'sleepy' }),

  /* ---- talk ---- */
  mood: g({ mood: 'glad', sound: 'mrrp' }, 'How am I? Warm. This computer hums, and I purr back. We are in a band.'),
  secret: g({ mood: 'sly', sound: 'mew', paw: true }, 'Secret: when you look away, I tap the iPod with my paw.', 'Secret: I put one paw into the big player\'s water. It is ink. I got some back.'),
  asks: g({ mood: 'curious', sound: 'mew', sign: '?' }, 'Loud songs or quiet ones? Think well. A cat is listening.'),
  wheel: g({ mood: 'thinking', sound: 'mrrp' }, 'If a cat sat on the click wheel, would the song go round?'),
  loud: g({ mood: 'boop', sound: 'mrow' }, 'Then turn it up! My ears fold, look. Built-in cat feature.'),
  soft2: g({ mood: 'sleepy', sound: 'yawn' }, 'Good. Quiet ones are best for catnaps.'),
  wheelyes: g({ mood: 'excited', sound: 'meow', sign: '!' }, 'Science! I will need a bigger iPod, or a smaller cat.'),
  no: g({ mood: 'sly', sound: 'meow' }, 'No promises. Meow.'), why: g({ mood: 'cross', sound: 'mrrp' }, 'It was near the edge. I am still a cat.'), nice: g({ mood: 'happy', sound: 'mew', sign: 'heart' }, 'Mew. Good talk.', 'Purrfect. Same time tomorrow?', 'You are feline fine, human.'),
  iscat: g({ mood: 'wink', sound: 'mew' }, 'Only the ears, the tail, the mouth and all of the opinions are cat.'),
  meow: g({ mood: 'excited', sound: 'meow', sign: '!' }, 'Meow? You speak it? MEOW!'), accent: g({ mood: 'happy', sound: 'meow', sign: 'heart' }, 'Your accent is terrible. Meow it again.'), said: g({ mood: 'happy', sound: 'mrrp' }, 'In cat, you just said the soup is on fire. Bold of you.'),
  stuck: g({ mood: 'happy', sound: 'mrrp', sign: 'note' }, 'I have {title} stuck in my ears. Both of them. All cat sizes.'), lateagain: g({ mood: 'sleepy', sound: 'yawn' }, 'It is very late. I am allowed. I am a cat.'),
  closer: g({ mood: 'happy', sign: 'heart' }, { t: 'You know what? You are all right. For somebody without whiskers.', at: 1 }, { t: 'I used to hide when you came in. Now I pretend to. That is love, in cat.', at: 2 }, { t: 'If I had nine lives, I would spend at least seven of them on this playlist with you. The other two are for naps.', at: 3 }),

  more: g({ mood: 'glad', sound: 'mrrp' }, 'What shall it be? The cat is open for business.', 'I do ratings, tips and staring. All purr-fessional.', 'Pick one. I have opinions on everything, it is a cat thing.'),

  /* ---- songs to try ---- */
  try: g({ mood: 'sly', sound: 'mrrp', sign: 'note' }, 'I have got a purr-posal for your next listen: {title}, by {artist}.', 'Follow the cat: {title}, by {artist}.', 'My whiskers point at {title}, by {artist}.'),
  tryartist: g({}, 'Same artist, different fur.'), trygenre: g({}, 'Same corner of the shelf, {genre}. The cat naps there.'), trytempo: g({}, 'Nearly the same tempo, {n} beats a minute. I counted with my paws.'), trymood: g({}, 'It moves the way this one moves. Same cat, other coat.'), tryloved: g({}, 'You gave it a heart once and then forgot it. Cats never forget. We just look away.'), tryleft: g({}, 'It has been lying there unplayed for ages, like a forgotten ball of yarn.'), tryscore: g({}, 'I gave it a {n}, and I do not hand out paw prints for free.'), tryany: g({}, 'Why? Because I sat on it. Cat logic.'),
  trynone: g({ mood: 'sad', sound: 'mew' }, 'I have nothing left to suggest. The library is one small box, and I have been in every corner of it. Mew.'),
  forlist: g({ mood: 'sly', sound: 'mrrp', sign: 'note' }, 'For {list}, I would drag in: {title}. I left them at your feet. Cat manners.', '{list} could use some company: {title}. Purrhaps?'), forlistnone: g({ mood: 'confused', sound: 'mew' }, 'I cannot think of anything that fits {list}. It is purrfect, or I am tired.'), added: g({ mood: 'cheer', sound: 'meow', sign: '!' }, 'In they go! Purrfect fit.', 'Done. I tucked them in like kittens.'), playing: g({ mood: 'happy', sound: 'mrrp', sign: 'note' }, 'Good human. Listen to the cat.', 'Here it comes. Purr-epare yourself.'), playnext: g({ mood: 'glad', sound: 'mrrp' }, 'It is next. I will sit here and stare until then. Cat patience.'),

  /* ---- what she can and cannot tell ---- */
  nosong: g({ mood: 'curious', sound: 'mew', sign: '?' }, 'Rate what? The silence? Seven out of ten. Good for catnaps. Play me a song first.'),
  listening: g({ mood: 'listening' }, 'Shh. I am listening to all of it. Give a cat a moment.'),
  nohear: g({}, 'I could not get my ears around the sound, so I went by the label. Even cats judge by the cover sometimes.'),
  notaste: g({ mood: 'curious', sound: 'mrrp' }, 'I do not know you well enough yet. Play a few songs and let the cat take notes.'),
  forgot: g({ mood: 'curious', sound: 'mew', sign: '?' }, 'Who are you? Who am I? Oh, a cat. Good. Everything else is gone, just as you wanted.'),
} satisfies Record<string, Group>
export type Topic = keyof typeof LINES

/* ---- true things that help. Each one a fact, with whiskers ---- */
export const TIPS = {
  busy: ['Leave the cable in. I am watching it like a mouse hole. Cat duty.', 'Still going. No need to press anything. Paws off, both of us.'],
  new: ['New here? Install EMBER leads you through it, one paw at a time.'], noipod: ['I cannot see an iPod. Plug it in and choose Copy music on it, and I will purr at it.', 'No iPod needed to add songs. I can wait. Cats are good at waiting.'],
  update: ['EMBER {n} is here. The old one stays on the iPod as the way back. Like a cat flap.'], ipod: ['Eject before you pull the cable. Then EMBER reads your new songs, and nobody hisses.', 'Make a playlist here or on the iPod. Sync brings it to the other one. I carry it by the scruff, like a kitten.'],
  nosongs: ['Drop songs anywhere on this window. I will catch them, claws in.'], missing: ['Some songs have missing details. Music, then Manage, can groom them. Even cats need grooming.'],
  songs: ['Space stops and starts the music. So does a cat on the keyboard.', 'Click the picture in the big player. It floats. I did not teach it that, I hate water. Cat.', 'Right click any song to put it in a playlist, or to hear what this cat thinks of it.', 'I listen to songs while you are busy, so my ratings are fur real.'], inbox: ['Songs in the music inbox add themselves. I only watch. Cat supervision.'],
  me: ['Move your cursor to and fro over my head. That is all. That is the tip. Purr.', 'If I am in the way, the small button beside me sends me off for a catnap.', 'Settings has a place for me: how much I talk, where I sit, what I remember. Choose wisely, a cat holds grudges.'],
}

/* ---- the critic ---- */
export const TITLES: [number, string[]][] = [[9.3, ['Absolute Masterpurr', 'Purrfect!', 'Nine Lives Out of Nine']], [8.4, ['Certified Cat-chy Banger', 'Claw-some!', 'Headphone Meowgic']], [7.3, ['Paw-sitively Good', 'Surprisingly Meow', 'Whisker Approved']], [6, ['Decent, Fur Real', 'Catnap Material', 'Purrhaps Again']], [4.8, ['Needs More Cat Energy', 'Meow-diocre', 'One Cat Ear Up']], [3.3, ['Not My Ball of Yarn', 'Hiss-tory, Please', 'Mildly Cat-astrophic']], [0, ['Total Cat-astrophe', 'Straight to the Litter Box']]]
export const VERDICTS: [number, Mood, string[]][] = [
  [9.3, 'cheer', ['PURR-FECTION! This song has claws and I am obsessed!', 'I am claiming this one. It is mine now. I have put my scent on it. Cat law.', 'OKAY HUMAN. This has no business being this good. I need to lie down on something warm and purr.', 'I heard this and forgot I was a cat for a second. Do you know how rare that is?']],
  [8.4, 'impressed', ['Oh, this is claw-some. Straight into my favourites, next to the sunny windowsill.', 'My tail started moving without asking me. That is a very good sign. Purr.', 'Human! You have been hiding this from your cat?', 'This one knows exactly where to scratch. Purrfect.']],
  [7.3, 'happy', ['Not bad! You have some paw-some taste after all.', 'Mmm. Okay. I was not expecting to like this one. Even cats get surprised.', 'I would sit through this twice, and I am a cat. I do not sit through anything.', 'A solid song. Four paws on the ground.']],
  [6, 'listening', ['It is fine! I purred once. Quietly. You may have missed it.', 'Pleasant. Like a nap in the second-best cat bed.', 'I do not hate it. From a cat, that is a love letter.', 'Good company. I would not chase it, but I would let it sit next to me. Meow.']],
  [4.8, 'unimpressed', ['Hmm. Interesting choice. My whiskers are not entirely convinced.', 'It walks in, it walks out, it does not even knock anything over. Meow-diocre.', 'I am not judging your music taste. Okay, maybe a little. It is a cat thing.', 'It has potential. So did that cardboard box, before I sat in it. Meow.']],
  [3.3, 'unimpressed', ['Yikes. That one rubbed my fur the wrong way.', 'Human, we need to talk. Bring treats. This cat has suffered.', 'I left the room, and I live in this room. Hiss.', 'Not my ball of yarn. Not even the same basket.']],
  [0, 'cross', ['Yikes... that was a cat-astrophe. Let us pretend it never happened.', 'I have heard two cats argue on a fence with better harmony.']]]
/** what she liked, and what she did not. Each key is one thing the critic really looked at */
export const LIKES = {
  bass: ['The bass. It purrs louder than I do.', 'That low end. I felt it in all four paws.', 'Down there, where the bass lives, it is warm. I would nap in it. Cat verdict.'], beat: ['The beat is so clear I could walk a fence to it. Cat balance.', 'You always know where the beat lands. On its feet, like a cat.'], zoom: ['{n} beats a minute. Pure zoomies. Meow!'], stroll: ['{n} beats a minute, the exact pace of a cat who knows she is being watched.'], dance: ['{n} beats a minute. Even my tail can dance to that, and it is a very stubborn cat tail.'], slow: ['It takes its time, {n} beats a minute. Cats respect that.'],
  energy: ['All that energy! Somebody opened the catnip.', 'It never sits still. I respect that, from a distance, with my claws out.'], calm: ['So calm. It has its claws in the whole time.', 'It sits next to you and does not ask for anything. That is a good cat.'], range: ['It whispers, then it pounces. A proper cat of a song.', 'It knows when to be small. Then, whoosh, all the fur at once.', 'It breathes. Loud when it means it, quiet when it does not. Very feline.'], warm: ['A warm, dark sound. Like the inside of a cat bed.', 'No sharp corners anywhere. Fur, all the way through.'], bright: ['It glitters up there. I nearly batted at it with my paw.'], short: ['Short and to the point. My kind of attention span. Meow.'],
  genre: ['It is {genre}. I have a soft spot for that, right behind the left ear. Purr.', '{genre}! You may always bring this cat {genre}.'], cat: ['It has a CAT in the name. I cannot be fair about this and I will not try.'], night: ['A night song. Cats and night have an arrangement. Purr.'], fish: ['The name made me hungry. Points for that. Meow.'], mouse: ['There is something small and chaseable in that title. My claws noticed.'],
  loved: ['You love it, and I love watching you love it. Do not make it weird. Meow.'], played: ['We have heard it {n} times and it still has not lost its fur.'], quirk: ['I cannot explain it. My whiskers just went forward.', 'Something about it. Cats do not owe anybody a reason.'],
}
export const BUTS = {
  boom: ['So much bass that my water bowl walked away. Cat problems.'], thin: ['Where is the bass? I looked under the sofa. Only fur.'], flat: ['It is loud the whole way through. Even a cat stops yowling sometimes. Meow.'], shrill: ['A lot of hiss up high, and hissing is my job.'], intro: ['It takes {n} seconds to get going. I had time for a catnap.'], endless: ['{n} minutes! I have finished naps shorter than this. Good cat naps.'], tiny: ['Over before I had turned round three times. Cats need three turns.'], still: ['It hardly moves. I poked it with a paw to check.'], frantic: ['So much going on. My eyes went in two directions like a cat with two laser dots.'], drift: ['I could not find the beat, and I looked with my whole face. Meow.'],
  genre: ['{genre} and I have a complicated history. There was hissing.'], dog: ['A dog? In the title? In MY house? Hiss.'], wet: ['It sounds wet. The name, I mean. Cats do not do wet.'], blank: ['Nobody wrote down who made it. Even a stray cat gets a name.'], skipped: ['You skip it too, you know. {n} times. I keep count on my claws.'], quirk: ['It looked at me funny. Cat instinct.', 'Needs more meow.', 'It never once mentioned cats.', 'It left without saying goodbye. Even I do that better, and I am a cat.', 'I would have ended it with a purr. Nobody asked.', 'One point off because I was not consulted. Cat tax.'],
}
export const GREW: string[] = ['Fine. It grew on me, like winter fur. I am changing my rating from {n}.', 'We have been through this one a few times now, and I must be honest: more purr than last time. It was a {n}.']

/* ---- what she says about people ---- */
export const ARTIST = { high: ['{artist}? {n} on average from me. I would let them scratch behind my ear. Purr.'], mid: ['{artist}: {n} on average. Good days, naughty days. Like any cat.'], low: ['{artist} averages {n} with me. I would hide under the bed if they visited. Hiss.'], none: ['{artist}? I have {who} here and no opinion yet. A cat needs to hear them first.'], often: ['And you play them more than anybody. I see you. I am a cat, I see everything.'], rare: ['You hardly ever play them, though. Purrhaps they are shy.'] }
export const TASTE = { artist: ['You keep going back to {artist}, like a cat to the same warm step.'], genre: ['Mostly {genre}. A cat could follow your trail by smell.'], mix: ['A bit of everything. You graze like a cat at a buffet.'], fast: ['You like it lively, around {n} beats a minute. Catnip taste.'], slow: ['You like it slow, around {n} beats a minute. A cat of culture.'], loud: ['Plenty of energy. Your neighbours have met my music, I think. Meow.'], calm: ['Mostly gentle things. Soft paws, you have.'], skips: ['You skip a lot. The attention span of a kitten, and I say that with love.'], loyal: ['You let songs finish. Patient, like a cat at a mouse hole.'], agree: ['We agree more often than not. One of us has excellent taste, and she has whiskers.'], differ: ['You love things I would push off a table. That is what makes it fun. Meow.'], night: ['And you listen late. So you ARE part cat.'] }
