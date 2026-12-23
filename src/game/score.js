// The music, as data: twenty short pieces in the spirit of the Nutcracker, grouped into playlists.
// Older tunes are all in the public domain; "after" means only the opening theme is quoted and the rest was written for the game.
// Everything without a composer is new music for Bloom Valley.
// Notation: "note:length" in beats; a length stays in force until the next one; "." = rest; "[a b c]" = chord. Bars are only for reading.
// Two kinds of score: written-out parts (one string per instrument), or sections { m: melody, c: one chord symbol per bar (or two, split evenly) }
// that orchestra.js dresses in a different orchestration each time round.
export const SCORE = {
  winter: { vol: 0.9, name: 'Dance of the Sugar Plum Fairy', by: 'after Tchaikovsky, The Nutcracker, 1892', bpm: 88, beats: 2, // 2/4, E minor
    celesta: `.:.5 g5:.25 e5:.25 g5:.5 f#5:.5 | d#5:.5 e5:.5 d5:.25 d5:.25 d5:.5 | c#5:.25 c#5:.25 c#5:.5 c5:.25 c5:.25 c5:.5 | b4:.25 e5:.25 c5:.25 e5:.25 b4:.5 .:.5 |
      .:.5 g4:.25 e4:.25 g4:.5 f#4:.5 | c5:.5 b4:.5 g5:.25 g5:.25 g5:.5 | f#5:.25 f#5:.25 f#5:.5 e5:.25 e5:.25 e5:.5 | d#5:.25 f#5:.25 e5:.25 f#5:.25 d#5:.5 .:.5 |
      .:.5 g5:.25 e5:.25 g5:.5 f#5:.5 | d#5:.5 e5:.5 d5:.25 d5:.25 d5:.5 | c#5:.25 c#5:.25 c#5:.5 c5:.25 c5:.25 c5:.5 | b4:.25 e5:.25 c5:.25 e5:.25 b4:.5 .:.5 |
      .:.5 b4:.25 g4:.25 b4:.5 a4:.5 | c5:.5 b4:.5 d#5:.5 f#5:.5 | b5:.25 g5:.25 e5:.25 g5:.25 b5:.25 g5:.25 e6:.5 | b5:.5 e5:.5 [e4 g4 b4]:.5 .:.5`,
    pizz: `e3:.5 [g3 b3]:.5 e3:.5 [g3 b3]:.5 | e3:.5 [g3 b3]:.5 g3:.5 [b3 d4]:.5 | a2:.5 [g3 c#4]:.5 a2:.5 [e3 c4]:.5 | b2:.5 [g3 e4]:.5 b2:.5 [f#3 d#4]:.5 |
      e3:.5 [g3 b3]:.5 e3:.5 [g3 b3]:.5 | a2:.5 [e3 c4]:.5 b2:.5 [g3 e4]:.5 | c3:.5 [e3 a3]:.5 c#3:.5 [e3 a#3]:.5 | b2:.5 [f#3 a3]:.5 b2:.5 .:.5 |
      e3:.5 [g3 b3]:.5 e3:.5 [g3 b3]:.5 | e3:.5 [g3 b3]:.5 g3:.5 [b3 d4]:.5 | a2:.5 [g3 c#4]:.5 a2:.5 [e3 c4]:.5 | b2:.5 [g3 e4]:.5 b2:.5 [f#3 d#4]:.5 |
      g2:.5 [d3 b3]:.5 g2:.5 [d3 b3]:.5 | a2:.5 [e3 c4]:.5 b2:.5 [f#3 a3]:.5 | e3:.5 [g3 b3]:.5 b2:.5 [g3 b3]:.5 | e3:.5 b2:.5 e2:.5 .:.5` },
  spring: { name: 'Waltz of the Blossoms', bpm: 150, beats: 3, // D major
    horn: `a4:1 d5:1 f#5:1 | f#5:2 e5:1 | d5:1 c#5:1 b4:1 | a4:3 | b4:1 d5:1 g5:1 | g5:2 f#5:1 | e5:1 d5:1 e5:1 | c#5:2 .:1 |
      a4:1 d5:1 f#5:1 | a5:2 g5:1 | f#5:1 e5:1 d5:1 | b4:3 | g4:1 b4:1 e5:1 | d5:1 c#5:1 e5:1 | d5:3 | d5:2 .:1 |
      .:3 | .:3 | .:3 | .:3 | .:3 | .:3 | .:3 | .:3 | f#5:3 | e5:3 | d5:3 | a4:3 | b4:3 | c#5:3 | d5:3 | .:3`,
    strings: `.:3 | .:3 | .:3 | .:3 | .:3 | .:3 | .:3 | .:3 | f#4:3 | a4:3 | d4:3 | g4:3 | e4:3 | g4:3 | f#4:3 | f#4:2 a5:1 |
      b5:1.5 a5:.5 g#5:.5 a5:.5 | f#6:2 e6:1 | d6:1.5 c#6:.5 b5:.5 c#6:.5 | a5:2 f#5:1 | g5:1.5 f#5:.5 e5:.5 g5:.5 | b5:2 a5:1 | g#5:1 a5:1 b5:1 | a5:2 a5:1 |
      d6:1.5 c#6:.5 d6:.5 f#6:.5 | e6:1.5 c#6:.5 a5:1 | b5:1.5 a5:.5 b5:.5 d6:.5 | c#6:1.5 a5:.5 f#5:1 | g5:1 b5:1 d6:1 | c#6:1 e6:1 g6:1 | f#6:1 d6:1 a5:1 | d6:2 .:1`,
    pizz: `d3:1 [f#3 a3]:1 [f#3 a3]:1 | a2:1 [g3 c#4]:1 [g3 c#4]:1 | b2:1 [f#3 d4]:1 [f#3 d4]:1 | f#2:1 [f#3 a3]:1 [f#3 a3]:1 | g2:1 [g3 b3]:1 [g3 b3]:1 | d3:1 [f#3 a3]:1 [f#3 a3]:1 | e3:1 [g#3 b3]:1 [g#3 d4]:1 | a2:1 [g3 c#4]:1 [e3 a3]:1 |
      d3:1 [f#3 a3]:1 [f#3 a3]:1 | f#3:1 [a3 d4]:1 [a3 d4]:1 | b2:1 [f#3 d4]:1 [f#3 d4]:1 | g2:1 [g3 b3]:1 [g3 b3]:1 | e3:1 [g3 b3]:1 [g3 b3]:1 | a2:1 [g3 c#4]:1 [g3 c#4]:1 | d3:1 [f#3 a3]:1 a2:1 | d3:1 [f#3 a3]:1 .:1 |
      d3:1 [f#3 a3]:1 [f#3 a3]:1 | d3:1 [f#3 a3]:1 [f#3 a3]:1 | f#3:1 [a3 d4]:1 [a3 d4]:1 | b2:1 [f#3 d4]:1 [f#3 d4]:1 | g2:1 [g3 b3]:1 [g3 b3]:1 | g2:1 [g3 d4]:1 [g3 d4]:1 | e3:1 [g#3 d4]:1 [g#3 d4]:1 | a2:1 [e3 c#4]:1 [g3 c#4]:1 |
      d3:1 [f#3 a3]:1 [f#3 a3]:1 | a2:1 [g3 c#4]:1 [g3 c#4]:1 | g2:1 [g3 b3]:1 [g3 b3]:1 | f#2:1 [f#3 a3]:1 [f#3 a3]:1 | e3:1 [g3 b3]:1 [g3 b3]:1 | a2:1 [g3 c#4]:1 [g3 c#4]:1 | d3:1 [f#3 a3]:1 a2:1 | d2:1 .:2`,
    harp: `.:3 | .:3 | .:3 | d4:.5 f#4:.5 a4:.5 d5:.5 f#5:.5 a5:.5 | .:3 | .:3 | .:3 | a3:.5 c#4:.5 e4:.5 g4:.5 a4:.5 c#5:.5 |
      .:3 | .:3 | .:3 | g3:.5 b3:.5 d4:.5 g4:.5 b4:.5 d5:.5 | .:3 | .:3 | d4:.5 a4:.5 d5:.5 f#5:.5 a5:.5 d6:.5 | .:3 | .:3 | .:3 | .:3 | f#4:.5 a4:.5 d5:.5 f#5:.5 a5:.5 d6:.5 | .:3 | .:3 | .:3 | a4:.5 c#5:.5 e5:.5 a5:.5 c#6:.5 e6:.5 | .:3 | .:3 | .:3 | .:3 | .:3 | .:3 | d5:.5 f#5:.5 a5:.5 d6:.5 f#6:.5 a6:.5 | .:3` },
  summer: { name: 'Flutes on Mirror Lake', bpm: 84, beats: 2, // G major, staccato flute trio over pizzicato
    flute: `d6:.25 .:.25 b5:.125 c6:.125 b5:.125 a5:.125 b5:.25 .:.25 g5:.5 | a5:.25 .:.25 f#5:.125 g5:.125 f#5:.125 e5:.125 d5:.5 .:.5 | e5:.25 g5:.25 c6:.25 e6:.25 d6:.25 b5:.25 g5:.5 | a5:.25 b5:.125 a5:.125 g5:.25 f#5:.25 g5:.5 .:.5 |
      d6:.25 .:.25 b5:.125 c6:.125 b5:.125 a5:.125 b5:.25 .:.25 g5:.5 | a5:.25 .:.25 f#5:.125 g5:.125 f#5:.125 e5:.125 d5:.5 .:.5 | e5:.25 g5:.25 c6:.25 e6:.25 d6:.25 b5:.25 g6:.5 | f#6:.25 d6:.25 c6:.25 a5:.25 g5:.5 .:.5 |
      b5:.5 .:.25 e5:.25 g5:.25 f#5:.25 e5:.5 | a5:.5 .:.25 d5:.25 f#5:.25 e5:.25 d5:.5 | g5:.25 a5:.25 b5:.25 c6:.25 d6:.5 b5:.5 | a5:.25 b5:.25 c6:.25 c#6:.25 d6:.5 .:.5`,
    flute2: `b5:.25 .:.25 g5:.125 a5:.125 g5:.125 f#5:.125 g5:.25 .:.25 d5:.5 | f#5:.25 .:.25 d5:.125 e5:.125 d5:.125 c5:.125 a4:.5 .:.5 | c5:.25 e5:.25 g5:.25 c6:.25 b5:.25 g5:.25 d5:.5 | f#5:.25 g5:.125 f#5:.125 e5:.25 d5:.25 b4:.5 .:.5 |
      b5:.25 .:.25 g5:.125 a5:.125 g5:.125 f#5:.125 g5:.25 .:.25 d5:.5 | f#5:.25 .:.25 d5:.125 e5:.125 d5:.125 c5:.125 a4:.5 .:.5 | c5:.25 e5:.25 g5:.25 c6:.25 b5:.25 g5:.25 b5:.5 | a5:.25 f#5:.25 a5:.25 f#5:.25 d5:.5 .:.5 |
      g5:.5 .:.25 b4:.25 e5:.25 d5:.25 b4:.5 | f#5:.5 .:.25 a4:.25 d5:.25 c5:.25 a4:.5 | b4:.25 c5:.25 d5:.25 e5:.25 g5:.5 d5:.5 | f#5:.25 g5:.25 a5:.25 a5:.25 f#5:.5 .:.5`,
    pizz: `g3:.5 [b3 d4]:.5 g3:.5 [b3 d4]:.5 | d3:.5 [a3 c4]:.5 d3:.5 [f#3 c4]:.5 | c3:.5 [g3 e4]:.5 g3:.5 [b3 d4]:.5 | d3:.5 [a3 c4]:.5 g3:.5 .:.5 | g3:.5 [b3 d4]:.5 g3:.5 [b3 d4]:.5 | d3:.5 [a3 c4]:.5 d3:.5 [f#3 c4]:.5 | c3:.5 [g3 e4]:.5 g3:.5 [b3 d4]:.5 | d3:.5 [a3 c4]:.5 g3:.5 d3:.5 |
      e3:.5 [g3 b3]:.5 e3:.5 [g3 b3]:.5 | d3:.5 [f#3 a3]:.5 d3:.5 [f#3 a3]:.5 | g3:.5 [b3 d4]:.5 b2:.5 [g3 d4]:.5 | a2:.5 [g3 c#4]:.5 d3:.5 [f#3 c4]:.5` },
  autumn: { name: 'Harvest Trepak', bpm: 132, beats: 2, // A major romp
    strings: `e5:.5 a5:.25 g#5:.25 a5:.5 c#6:.5 | b5:.25 a5:.25 g#5:.25 a5:.25 b5:.5 e5:.5 | f#5:.5 b5:.25 a5:.25 b5:.5 d6:.5 | c#6:.25 b5:.25 a5:.25 b5:.25 c#6:.5 .:.5 | e5:.5 a5:.25 g#5:.25 a5:.5 c#6:.5 | e6:.25 d6:.25 c#6:.25 b5:.25 a5:.5 f#5:.5 | g#5:.25 a5:.25 b5:.25 c#6:.25 d6:.25 b5:.25 g#5:.25 e5:.25 | a5:.5 [a5 c#6]:.5 a5:.5 .:.5 |
      c#5:.25 d5:.25 c#5:.25 b4:.25 a4:.5 e4:.5 | c#5:.25 d5:.25 c#5:.25 b4:.25 a4:.5 a5:.5 | f#5:.25 g#5:.25 f#5:.25 e5:.25 d5:.5 a4:.5 | b4:.25 c#5:.25 d5:.25 d#5:.25 e5:.5 .:.5 | e5:.5 a5:.25 g#5:.25 a5:.5 c#6:.5 | e6:.25 d6:.25 c#6:.25 b5:.25 a5:.5 f#5:.5 | g#5:.25 a5:.25 b5:.25 c#6:.25 d6:.25 b5:.25 g#5:.25 b5:.25 | a5:.5 [c#6 e6]:.5 a6:.5 .:.5`,
    pizz: `a2:.5 [c#4 e4]:.5 a2:.5 [c#4 e4]:.5 | e3:.5 [g#3 d4]:.5 e3:.5 [g#3 d4]:.5 | b2:.5 [f#3 d4]:.5 b2:.5 [f#3 d4]:.5 | e3:.5 [g#3 d4]:.5 a2:.5 [c#4 e4]:.5 | a2:.5 [c#4 e4]:.5 a2:.5 [c#4 e4]:.5 | c#3:.5 [e3 a3]:.5 d3:.5 [f#3 a3]:.5 | e3:.5 [g#3 d4]:.5 e3:.5 [g#3 d4]:.5 | a2:.5 [c#4 e4]:.5 a2:.5 .:.5 |
      a2:.5 [c#4 e4]:.5 e3:.5 [c#4 e4]:.5 | a2:.5 [c#4 e4]:.5 c#3:.5 [e3 a3]:.5 | d3:.5 [f#3 a3]:.5 d3:.5 [f#3 a3]:.5 | b2:.5 [f#3 a3]:.5 e3:.5 [g#3 b3]:.5 | a2:.5 [c#4 e4]:.5 a2:.5 [c#4 e4]:.5 | c#3:.5 [e3 a3]:.5 d3:.5 [f#3 a3]:.5 | e3:.5 [g#3 d4]:.5 e3:.5 [g#3 d4]:.5 | a2:.5 [c#4 e4]:.5 a2:.5 .:.5`,
    bell: `.:2 | .:2 | .:2 | .:2 | .:2 | .:2 | .:2 | a6:.5 c#7:.5 a6:.5 .:.5 | .:2 | .:2 | .:2 | .:1 e6:.5 .:.5 | .:2 | .:2 | .:2 | a6:.5 e7:.5 a7:.5 .:.5` },
};

Object.assign(SCORE, {
  overture: { name: 'Bloom Valley Overture', bpm: 104, beats: 2, style: 'polka', lead: ['strings', 'flute', 'clarinet', 'oboe'], form: 'A B A C C A', // G major
    A: { c: 'G | G | C | G D7 | G | G | Am D7 | G', m: `g5:.5 d5:.25 d5 e5:.5 f#5 | g5:.5 b5:.25 a5 g5:.5 d5 | e5:.5 c5:.25 c5 d5:.5 e5 | d5:1 .:.5 d5 | g5:.5 d5:.25 d5 e5:.5 f#5 | g5:.5 b5:.25 c6 d6:.5 b5 | c6:.25 b5 a5 g5 a5:.5 f#5 | g5:1 .` },
    B: { c: 'Em | Em | Am | Am B7 | Em | G | A7 | D7', m: `e5:.5 g5:.25 f#5 e5:.5 b4 | e5:.25 f#5 g5 a5 b5:.5 g5 | a5:.5 c6:.25 b5 a5:.5 e5 | g5:.25 f#5 e5 d#5 f#5:.5 . | e5:.5 g5:.25 f#5 e5:.5 b4 | d5:.25 e5 f#5 g5 b5:.5 d5 | c#5:.25 d5 e5 f#5 g5:.5 e5 | f#5:.5 e5:.25 c5 a4:.5 d5` },
    C: { style: 'arp', c: 'G | Em | C | G | D7 | D7 | C D7 | G', m: `b5:1.5 a5:.5 | g5:1 d5 | e5:1.5 f#5:.5 | g5:2 | a5:1.5 g5:.5 | f#5:1 a5 | c6:.5 b5 a5 f#5 | g5:1.5 .:.5` } },
  vivaldi: { name: 'Spring, from The Four Seasons', by: 'Antonio Vivaldi, 1725', bpm: 98, beats: 4, style: 'march', lead: ['strings', 'strings', 'flute', 'strings'], form: 'A B D B A', // E major
    A: { c: 'E | E | E | E B7 | E | E | E | E B7', m: `.:3.5 e5:.5 | g#5 g#5 g#5 f#5:.25 e5 b5:1.5 b5:.25 a5 | g#5:.5 g#5 g#5 f#5:.25 e5 b5:1.5 b5:.25 a5 | g#5:.5 a5:.25 b5 a5:.5 g#5 f#5 d#5 b4 e5 | g#5 g#5 g#5 f#5:.25 e5 b5:1.5 b5:.25 a5 | g#5:.5 g#5 g#5 f#5:.25 e5 b5:1.5 b5:.25 a5 | g#5:.5 a5:.25 b5 a5:.5 g#5 f#5 d#5 b4 . | e5:1 b4 e5 .` },
    B: { c: 'E A | E A | A E | B7 | E A | E A | A B7 | E', m: `b5:.5 a5:.25 g#5 a5:.5 b5 c#6 b5:1 e5:.5 | b5:.5 a5:.25 g#5 a5:.5 b5 c#6 b5:1 e5:.5 | c#6:.5 b5 a5 g#5 b5 a5 g#5 e5 | f#5:1 g#5:.5 a5 f#5:1 b4:.5 e5 | b5:.5 a5:.25 g#5 a5:.5 b5 c#6 b5:1 e5:.5 | b5:.5 a5:.25 g#5 a5:.5 b5 c#6 b5:1 e5:.5 | c#6:.5 b5 a5 g#5 f#5 e5 d#5 f#5 | e5:2 .:2` },
    D: { style: 'pad', lead: 'flute', c: 'E | E | E | E | B7 | B7 | E | E', m: `e6:.25 f#6 e6 f#6 e6:.5 . b5:.25 c#6 b5 c#6 b5:.5 . | g#6:.5 e6:.25 e6 g#6:.5 e6 b5:1 . | e6:.25 f#6 g#6 f#6 e6:.5 b5 e6:.25 f#6 g#6 f#6 e6:.5 b5 | g#5:.25 a5 b5 c#6 d#6 e6 f#6 g#6 e6:1 . | d#6:.25 e6 d#6 e6 d#6:.5 . a5:.25 b5 a5 b5 a5:.5 . | f#6:.5 d#6:.25 d#6 f#6:.5 d#6 b5:1 . | e6:.25 d#6 e6 f#6 g#6:.5 e6 b5:.25 a5 b5 c#6 b5:.5 g#5 | e5:.25 g#5 b5 e6 g#6 e6 b5 g#5 e5:1 .` } },
  morning: { name: 'Morning Mood', by: 'after Edvard Grieg, 1875', bpm: 92, beats: 3, style: 'pad', lead: ['flute', 'oboe', 'clarinet', 'strings'], form: 'A A B A', // E major, 6/8 written as 3
    A: { c: 'E | E | E C#m | E | E | E | A | E', m: `b5:.5 g#5 f#5 e5 f#5 g#5 | b5 g#5 f#5 e5 f#5 g#5:.25 f#5 | b5:.5 g#5 b5 c#6 g#5 c#6 | b5 g#5 f#5 e5:1.5 | b4:.5 g#4 f#4 e4 f#4 g#4 | b4 g#4 f#4 e4 f#4 g#4:.25 f#4 | b4:.5 c#5 e5 a5 g#5 e5 | f#5:1 g#5:.5 e5:1.5` },
    B: { style: 'six', c: 'A | E | F#m | B7 | A | G#m | F#m B7 | E', m: `e6:1.5 c#6:1 a5:.5 | b5:1.5 g#5:1 e5:.5 | a5:1 b5:.5 c#6:1 a5:.5 | f#5:1.5 b5:1.5 | e6:1.5 c#6:1 e6:.5 | d#6:1 b5:.5 g#5:1.5 | a5:1 c#6:.5 b5:1 d#5:.5 | e5:3` } },
  reed: { name: 'Dance of the Reed Flutes', by: 'after Tchaikovsky, The Nutcracker, 1892', bpm: 70, beats: 2, style: 'polka', lead: ['flute'], double: 'flute', form: 'I A A B A', // D major
    I: { c: 'D | D', m: `.:4` },
    A: { c: 'D A7 | D | G D | Gm A | D A7 | D | Em A7 | D', m: `d5:.25 c#5 d5 c#5 d5:.5 c#5 | e5:.5 d5:.125 f#5 a5 d6 f#6:1 | g6:.25 f#6 g6 f#6 e6 d6 a5 f#5 | d5:1 c#6 | d5:.25 c#5 d5 c#5 d5:.5 c#5 | e5:.5 d5:.125 f#5 a5 d6 f#6:1 | g6:.25 f#6 e6 d6 c#6 b5 a5 g5 | f#5:.25 a5 d5 f#5 d5:.5 .`, t: `a4:.25 g4 a4 g4 a4:.5 g4 | a4:.5 a4:.125 d5 f#5 a5 d6:1 | d6:.25 c#6 d6 c#6 b5 a5 f#5 d5 | a#4:1 a5 | a4:.25 g4 a4 g4 a4:.5 g4 | a4:.5 a4:.125 d5 f#5 a5 d6:1 | b5:.25 a5 g5 f#5 e5 d5 c#5 c#5 | d5:.25 f#5 a4 d5 a4:.5 .` },
    B: { style: 'march', lead: 'oboe', c: 'F#m | F#m | Bm | C#7 | F#m | D | Bm C#7 | F#m A7', m: `c#5:.25 c#5 c#5 d5 c#5 b4 a4 g#4 | f#4:.5 a4:.25 c#5 f#5:.5 c#5 | d5:.25 d5 d5 e5 d5 c#5 b4 a#4 | c#5:.5 g#4 c#5 . | c#5:.25 c#5 c#5 d5 c#5 b4 a4 g#4 | f#4:.5 a4:.25 d5 f#5:.5 d5 | b4:.25 c#5 d5 b4 g#4 b4 c#5 f5 | f#5:.5 c#5 e5:.25 d5 c#5 b4` } },
  grandfather: { vol: 1.05, name: "Grandfather's Dance", by: 'traditional, 17th century; Tchaikovsky quotes it in The Nutcracker', bpm: 120, beats: 2, style: 'polka', lead: ['strings', 'oboe', 'flute', 'clarinet'], form: 'A A B B C B C B', // G major
    A: { beats: 1.5, bpm: 84, style: 'waltz3', c: 'G | G | D | D | G | G | D7 | D7', m: `g5:.75 g5:.25 g5:.5 | g5 a5 b5 | b5 a5 a5 | a5:1 a5:.5 | b5:.75 c6:.25 d6:.5 | d6 c6 b5 | b5 a5 a5 | a5:1 d5:.5` },
    B: { c: 'G D7 | G | G D7 | G | G D7 | G | G D7 | G', m: `b5:.5 g5 a5 f#5 | g5:.25 f#5 g5 a5 g5:.5 d6 | b5 g5 a5 f#5 | g5:1 .:.5 d6 | b5 g5 a5 f#5 | g5:.25 f#5 g5 a5 g5:.5 d6 | b5 g5 a5 f#5 | g5:1 .` },
    C: { c: 'G | G D7 | G D7 | G | G | G D7 | G D7 | G', m: `g5:.5 a5 b5 c6 | d6:.25 e6 d6 c#6 d6:.5 c6 | b5 g5 a5 f#5 | g5:1 .:.5 d5 | g5 a5 b5 c6 | d6:.25 e6 d6 c#6 d6:.5 c6 | b5 g5 a5 f#5 | g5:1 .:.5 d6` } },
  skaters: { name: "The Skaters' Waltz", by: 'Emile Waldteufel, 1882', bpm: 168, beats: 3, style: 'waltz', lead: ['horn', 'strings', 'clarinet', 'flute'], form: 'A A B A', // A major
    A: { c: 'A | A | E7 | E7 | E7 | E7 | A | A | F#m | F#m | Bm7 | Bm7 | E7 | E7 | A | A', m: `c#5:3 | e5:2 f#5:1 | f#5:6 | d5:3 | f#5:2 g#5:1 | g#5:6 | b5:3 | a5:2 c#5:1 | e5:3 | f#5:2 c#5:1 | g#5:3 | g#5:3 | a5:4 .:2` },
    B: { c: 'A | A | A | D#dim | E7 | E7 | E7 | A | Bm | Bm | C#7 | C#7 | E7 | E7 | A | E7', m: `c#6:3 | e5:3 | e5:3 | d#5:3 | b5:3 | d5:3 | d5:3 | c#5:3 | b4:2 c#5:1 | d5:1 g#5:1.5 f#5:.5 | f#5:3 | f5:3 | b4:2 c#5:1 | d5:1 c#6:1.5 b5:.5 | a5:3 | g#5:3` } },
  swan: { vol: 0.92, name: 'Swan Lake', by: 'after Tchaikovsky, 1876', bpm: 80, beats: 4, style: 'six4', lead: ['oboe', 'strings', 'clarinet', 'strings'], form: 'A B A', // B minor
    A: { c: 'Bm | Bm | Bm G | Em F#7 | Bm | Bm | Bm G | Bm', m: `f#5:2 b4:.5 c#5 d5 e5 | f#5:1.5 d5:.5 f#5:1.5 d5:.5 | f#5:1.5 b4:.5 d5 b4 g4 d5 | b4:2.5 e5:.5 d5 c#5 | f#5:2 b4:.5 c#5 d5 e5 | f#5:1.5 d5:.5 f#5:1.5 d5:.5 | f#5:1.5 b4:.5 d5 b4 g4 d5 | b4:3 .:1` },
    B: { c: 'F#7 | Bm | G | F#7 | D | Em | C#dim | F#7', m: `c#5:1 d5 e5:1.5 g5:.5 | f#5:1.5 e5:.5 d5:2 | b4:1 c#5 d5:1.5 f#5:.5 | e5:1.5 d5:.5 c#5:2 | d5:1 e5 f#5:1.5 a5:.5 | g5:1.5 f#5:.5 e5:2 | c#5:1 e5 g5 b5 | a#5:2 f#5` } },
  fifth: { name: 'Waltz from the Fifth Symphony', by: 'Tchaikovsky, 1888', bpm: 132, beats: 3, style: 'waltz', lead: ['strings', 'oboe', 'flute', 'strings'], form: 'A B A C A', // A major
    A: { c: 'A | A | D | E7 | B7 | A | F#m | B7 E7 | A | A | D | E7 | B7 | A | E7 | A', m: `c#5:1.5 b4:.5 a4 g#4 | f#4:1 e4:2 | f#4:1.5 g#4:.5 a4 f#4 | b4:3 | d#4:1.5 e4:.5 f#4 g#4 | b4:1 a4:2 | c#4:1.5 d#4:.5 e4 f#4 | a4:1.5 g#4:.5 f#4 e4 | c#5:1.5 b4:.5 a4 g#4 | f#4:1 e4:2 | f#4:1.5 g#4:.5 a4 f#4 | b4:3 | d#4:1.5 e4:.5 f#4 g#4 | b4:1 a4:2 | g#4:1.5 a4:.5 b4 d5 | a4:3` },
    B: { c: 'E7 | E7 | E7 | A | D | B7 | B7 | E7', m: `d5:1.5 c#5:.5 b4 a#4 | c#5:1 b4:2 | d5:1.5 c#5:.5 b4 a#4 | c#5:1.5 b4:.5 c#5 d5 | f#5:1.5 e5:.5 f#5 g#5 | a5 g#5 f#5 e5 d#5 c#5 | d#5 c#5 b4 a4 g#4 f#4 | c#5 b4 a4 g#4 f#4 e4` },
    C: { style: 'arp', lead: 'clarinet', c: 'F#m | F#m | C#7 | C#7 | Bm | F#m | C#7 | F#m | D | D | A | A | Bm | E7 | A | E7', m: `f#4:.25 g#4 f#4 g#4 a4 g#4 f#4 e4 d4 e4 f#4 g#4 | a4:2 c#5:1 | b4:.25 c#5 b4 c#5 d5 c#5 b4 a4 g#4 a4 b4 c#5 | g#4:3 | d5:1 c#5:.5 b4 a4 f#4 | a4:2 f#4:1 | f4:1 g#4 c#5 | f#4:3 | f#5:1.5 e5:.5 d5:1 | a4:2 d5:1 | e5:1.5 d5:.5 c#5:1 | a4:3 | d5:1.5 c#5:.5 b4 d5 | g#4:1 b4 e5 | c#5:2 a4:1 | b4:3` } },
  danube: { vol: 1.05, name: 'The Blue Danube', by: 'Johann Strauss II, 1866', bpm: 160, beats: 3, style: 'waltz', lead: ['strings', 'horn', 'strings', 'clarinet'], form: 'A B A', // D major
    A: { c: 'N | D | D | D | D | D | A7 | A7 | A7 | A7 | A7 | A7 | A7 | A7 | D | D | D | D | D | D | D | D | D | G | G | Em | Em | D | D | A7 | A7 | D', m: `.:2 d4:1 | d4 f#4 a4 | a4 . [f#5 a5] | [f#5 a5] . [d5 f#5] | [d5 f#5] . d4 | d4 f#4 a4 | a4 . [g5 a5] | [g5 a5] . [c#5 g5] | [c#5 g5] . c#4 | c#4 e4 b4 | b4 . [g5 b5] | [g5 b5] . [c#5 g5] | [c#5 g5] . c#4 | c#4 e4 b4 | b4 . [f#5 b5] | [f#5 b5] . [d5 f#5] | [d5 f#5] . d4 | d4 f#4 a4 | d5 . [a5 d6] | [a5 d6] . [f#5 a5] | [f#5 a5] . d4 | d4 f#4 a4 | d5 . [b5 d6] | [b5 d6] . [g5 b5] | [g5 b5] . e4 | e4 g4 b4 | b4 g#4 a4 | f#5:3 | f#5:2 d5:1 | f#4:2 e4:1 | b4:2 a4:1 | d4:2 .:1` },
    B: { c: 'A7 | A7 | D | D | A7 | A7 | D | D | G | G | D | D | E7 | A7 | D | D', m: `e5:1 c#5 a4 | g5:2 e5:1 | f#5:1 d5 a4 | a5:2 f#5:1 | e5:1 c#5 a4 | b5:2 g5:1 | f#5:1 a5 d6 | a5:3 | b5:1 g5 d5 | d6:2 b5:1 | a5:1 f#5 d5 | f#5:2 a5:1 | g#5:1 b5 e5 | g5:2 e5:1 | d5:1 f#5 a5 | d6:2 .:1` } },
  horn: { vol: 0.8, name: 'Evening Horn', by: 'after Tchaikovsky, Fifth Symphony, 1888', bpm: 80, beats: 6, style: 'pad', lead: ['horn', 'clarinet', 'cello'], form: 'A B A', // D major, 12/8 written as 6
    A: { c: 'N | D F#m | A7 Bm | Em A7 | D', m: `.:4.5 d5:.5 c#5 b4 | d5:1.5 c#5:3 a4:.5 b4 c#5 | e5:1.5 d5:3 d5:.5 e5 f#5 | g5:1.5 g5:1 g5:.5 g5:2.5 g5:.5 | g5:1.5 f#5:4.5` },
    B: { c: 'D Em | G D | Em A7 | D', m: `a5:1.5 g5:3 f#5:.5 g5 a5 | b5:1.5 a5:3 f#5:.5 e5 d5 | g5:1 f#5:.5 e5:1.5 c#5 e5 | d5:6` } },
  express: { name: 'The Viaduct Express', bpm: 134, beats: 2, style: 'train', lead: ['clarinet', 'flute', 'strings', 'horn'], form: 'A A B A C A', // C major
    A: { c: 'C | C | G7 | G7 | C | F | G7 | C', m: `e5:.25 f5 g5 g5 g5:.5 c6 | b5:.25 a5 g5:.5 e5 . | d5:.25 e5 f5 f5 f5:.5 b5 | a5:.25 g5 f5:.5 d5 . | e5:.25 f5 g5 g5 g5:.5 c6 | e6:.5 d6:.25 c6 a5:.5 . | b5:.25 a5 g5 f5 e5:.5 d5 | c5:.5 g5 c6 .` },
    B: { c: 'Am | G | E7 | Am | F | C | D7 | G7', m: `a4:1 c5:.5 e5 | d5:1 b4 | g#4:1 b4:.5 d5 | c5:1.5 .:.5 | f5:1 a5:.5 g5 | e5:1 c5 | d5:.5 e5 f#5 a5 | g5:1.5 .:.5` },
    C: { c: 'F | F | C | C | Dm | G7 | C A7 | D7 G7', m: `a5:1.5 g5:.25 f5 | c6:1 a5 | g5:1.5 f5:.25 e5 | c5:2 | d5:.5 f5 a5 d6 | b5:1 g5 | e5:.5 g5 c#6 a5 | f#5:.5 a5 b5 g5` } },
  lullaby: { vol: 0.78, name: 'Lamplight Lullaby', bpm: 72, beats: 3, style: 'arp', lead: ['musicbox', 'choir', 'celesta', 'flute'], form: 'A B A', // F major
    A: { c: 'F | C7 | Bb | F | F | C7 | C7 | F', m: `c5:1 f5 a5 | g5:2 e5:1 | d5:1 f5 bb5 | a5:3 | c5:1 f5 a5 | c6:2 bb5:1 | g5:1 bb5 e5 | f5:3` },
    B: { c: 'F | Bb | C7 | F | Dm | Gm | C7 | F', m: `a5:1.5 bb5:.5 c6:1 | d6:2 bb5:1 | bb5:1 a5 g5 | a5:3 | f5:1.5 g5:.5 a5:1 | bb5:2 g5:1 | e5:1 f5 g5 | f5:3` } },
  galop: { vol: 1.12, name: 'Hurry-Scurry Galop', bpm: 146, beats: 2, style: 'galop', lead: ['strings', 'flute', 'oboe', 'strings'], form: 'A A B A', // A minor
    A: { c: 'Am E7 | Am | Dm E7 | Am | Dm | C | E7 | Am', m: `e5:.25 a5 c6 a5 b5 g#5 e5:.5 | a5:.25 b5 c6 d6 e6:.5 a5 | f6:.25 e6 d6 c6 b5 a5 g#5 b5 | a5:.5 e5 a5 . | d6:.25 d6 c6 b5 a5:.5 d5 | c6:.25 c6 b5 a5 g5:.5 c5 | b5:.25 a5 g#5 f#5 e5 f#5 g#5 b5 | a5:.5 c6 a5 .` },
    B: { c: 'C | C | F | C | D7 | G7 | E7 | E7', m: `c6:.5 g5:.25 g5 a5:.5 b5 | c6:.25 d6 c6 b5 c6:.5 e5 | f5:.5 a5:.25 a5 c6:.5 a5 | g5:1.5 .:.5 | d6:.5 a5:.25 a5 b5:.5 c6 | d6:.25 e6 d6 c6 b5:.5 g5 | e5:.25 f#5 g#5 a5 b5 c6 d6 b5 | e6:.5 b5 g#5 e5` } },
  polka: { vol: 1.12, name: 'Market-Day Polka', bpm: 110, beats: 2, style: 'polka', lead: ['clarinet', 'oboe', 'flute', 'strings'], form: 'A A B A', // G major
    A: { c: 'G | D7 | D7 | G | G | C | D7 | G', m: `d5:.5 b4:.25 c5 d5:.5 g5 | f#5:.25 e5 d5 c5 a4:.5 . | c5:.5 a4:.25 b4 c5:.5 f#5 | e5:.25 d5 c5 a4 b4:.5 . | d5:.5 b4:.25 c5 d5:.5 g5 | b5:.25 a5 g5 f#5 e5:.5 c5 | d5:.25 e5 f#5 g5 a5:.5 f#5 | g5:.5 b5 g5 .` },
    B: { c: 'Em | Em | Am B7 | Em | D7 | G | D7 | G', m: `e5:.5 g5 f#5:.25 e5 d#5 e5 | b5:1 g5:.5 . | a5:.5 c6 b5:.25 a5 g5 f#5 | e5:1.5 .:.5 | d5:.5 f#5 a5:.25 g5 f#5 e5 | d5:.5 g5 b5 . | c6:.25 b5 a5 g5 f#5 e5 d5 c5 | b4:.5 d5 g5 .` } },
  gavotte: { name: 'Watering-Can Gavotte', bpm: 112, beats: 4, style: 'march', lead: ['oboe', 'flute', 'clarinet', 'celesta'], form: 'A A B A', // F major
    A: { c: 'F | F Bb | C7 | F C7 | F | Bb F | C7 | F', m: `c5:1 f5 a5:.5 g5 f5 g5 | a5:1 c6 bb5:2 | g5:1 bb5 a5:.5 g5 f5 e5 | f5:1 a5 g5:2 | c5:1 f5 a5:.5 g5 f5 g5 | f5:1 d6 c6:2 | bb5:.5 a5 g5 f5 e5:1 g5 | f5:2 .:2` },
    B: { style: 'pad', c: 'Dm | A7 Dm | Gm Dm | A7 | Dm | Bb F | C7 | F', m: `d5:1 f5 e5:.5 d5 c#5 d5 | e5:1 a5 f5:2 | g5:1 f5:.5 e5 f5:1 d5 | c#5:2 a4 | d5:1 f5 e5:.5 d5 c#5 d5 | f5:1 bb5 a5:2 | g5:.5 f5 e5 d5 c5:1 e5 | f5:2 .:2` } },
  clockwork: { name: 'Clockwork', bpm: 100, beats: 4, style: 'tick', lead: ['celesta', 'musicbox', 'bell'], form: 'A A', // E minor
    A: { c: 'Em | Em | C D | B7 | Em | G | Am B7 | Em', m: `e5:.5 b5 g5 b5 e5 b5 g5 b5 | g5 e5 d5 b4 e5:1 . | c5:.5 g5 e5 g5 d5 a5 f#5 a5 | b4 d#5 f#5 a5 b5:1 f#5 | e5:.5 b5 g5 b5 e6 b5 g5 b5 | d6 b5 a5 g5 b5:1 . | c6:.5 b5 a5 e5 f#5 a5 d#5 f#5 | e5:2 .` } },
  barcarolle: { name: 'Little Boat Barcarolle', bpm: 74, beats: 3, style: 'six', lead: ['clarinet', 'flute', 'cello', 'oboe'], form: 'A B A', // G major, 6/8 written as 3
    A: { c: 'G | G | Em | C | Am | D7 | A7 | D7 | G | G | Em | C | Am | D7 | D7 | G', m: `d5:1 e5:.5 d5:1 b4:.5 | d5:1 e5:.5 d5:1.5 | g5:1 f#5:.5 e5:1 g5:.5 | e5:1.5 c5 | c5:1 d5:.5 c5:1 a4:.5 | c5:1 d5:.5 f#5:1.5 | a5:1 g5:.5 e5:1 c#5:.5 | d5:3 | d5:1 e5:.5 d5:1 b4:.5 | d5:1 e5:.5 d5:1.5 | g5:1 f#5:.5 e5:1 g5:.5 | e5:1.5 c5 | c5:1 e5:.5 a5:1 g5:.5 | f#5:1 d5:.5 b5:1 a5:.5 | c6:1 a5:.5 f#5:1 d5:.5 | g5:3` },
    B: { c: 'Em | Bm | C | G | Am | Em | F#7 | B7', m: `b5:1.5 g5:1 e5:.5 | f#5:1.5 d5:1.5 | e5:1 f#5:.5 g5:1 c5:.5 | d5:3 | c6:1.5 a5:1 e5:.5 | g5:1.5 b5 | a#5:1 g#5:.5 f#5:1 e5:.5 | d#5:1.5 f#5` } },
  snowflakes: { vol: 0.78, name: 'Choir of the Snowflakes', bpm: 156, beats: 3, style: 'waltz', lead: ['flute', 'choir', 'celesta', 'choir'], form: 'A A B A', // E minor
    A: { c: 'Em | Em | B7 | Em | Am | Am | B7 | Em', m: `.:1 b4 e5 | g5:2 e5:1 | .:1 b4 d#5 | f#5:2 e5:1 | .:1 c5 e5 | a5:2 g5:1 | f#5:1 a5 d#5 | e5:3` },
    B: { c: 'G | Em | G | C | Am | G | D7 | B7', m: `g5:3 | b5:2 g5:1 | g5:2 d5:1 | e5:3 | c6:3 | b5:2 g5:1 | a5:3 | b5:3` } },
});
/** What the band may play where. The player never repeats one of the last two pieces while it has a choice. */
export const PLAYLIST = {
  title: ['overture', 'spring', 'danube'], spring: ['spring', 'vivaldi', 'overture', 'polka', 'morning'], summer: ['summer', 'reed', 'barcarolle', 'polka', 'morning'], autumn: ['autumn', 'grandfather', 'gavotte', 'fifth', 'polka'], winter: ['winter', 'skaters', 'snowflakes', 'clockwork'],
  night: ['lullaby', 'horn', 'swan', 'winter'], fair: ['danube', 'grandfather', 'spring', 'autumn', 'overture'], train: ['express', 'autumn', 'fifth'], boat: ['swan', 'barcarolle', 'summer'], balloon: ['fifth', 'danube', 'morning'],
  hurry: ['galop', 'autumn', 'express'], snow: ['skaters', 'galop'], garden: ['gavotte', 'reed', 'vivaldi'], picnic: ['barcarolle', 'morning', 'gavotte'], clock: ['clockwork'],
};
const N = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export const midi = s => N[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' && s.length > 2 ? -1 : 0) + (+s.at(-1) + 1) * 12;
/** "g5:.5 a5 [a4 c5]:1 | …" → [{at, len, notes:[midi]}], total beats */
export function parse(src) { const out = []; let at = 0, len = 1; for (const m of src.matchAll(/(\[[^\]]+\]|[^\s|:\[\]]+)(?::([\d.]+))?/g)) { if (m[2]) len = +m[2]; if (m[1] !== '.') out.push({ at, len, notes: m[1].replace(/[\[\]]/g, '').split(' ').map(midi) }); at += len; } return { notes: out, beats: at }; }
