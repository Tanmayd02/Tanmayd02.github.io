export const QUIZ = [
  {
    q: 'It is 5 am on a Sunday and you are awake. Why?',
    a: [
      ['The road is empty and I have a plan', { speed: 3, power: 2 }],
      ['Chai at a place two hours away', { calm: 3, tour: 3 }],
      ['There is a track behind the dam I have not tried', { dirt: 4 }],
      ['I am not. I dreamed this', { city: 3, calm: 2 }],
    ],
  },
  {
    q: 'Someone overtakes you, hard.',
    a: [
      ['Good for them', { calm: 4 }],
      ['I drop a gear before I notice', { speed: 4, power: 2 }],
      ['I notice what they are riding', { style: 3, herit: 2 }],
      ['I take the next turning. It looked interesting', { dirt: 3, tour: 1 }],
    ],
  },
  {
    q: 'Your ideal parking spot.',
    a: [
      ['Where I can see it from the table', { style: 4, herit: 1 }],
      ['At the top of a pass', { tour: 4, dirt: 1 }],
      ['Any gap. It fits', { city: 4 }],
      ['Pit lane', { speed: 4, tech: 2 }],
    ],
  },
  {
    q: 'The sound you want.',
    a: [
      ['A slow heartbeat', { calm: 3, herit: 3 }],
      ['A snarl', { speed: 3, power: 2 }],
      ['A deep hum I forget about', { calm: 2, tech: 2, tour: 1 }],
      ['A scream', { speed: 3, power: 4 }],
    ],
  },
  {
    q: 'The road ends. There is gravel.',
    a: [
      ['Finally', { dirt: 5 }],
      ['Slowly, then', { calm: 2, tour: 2 }],
      ['I turn round', { style: 2, city: 2 }],
      ['Who planned this?', { speed: 2, tech: 1 }],
    ],
  },
  {
    q: 'What do you do with a free afternoon and a toolbox?',
    a: [
      ['Clean the chain. It is meditative', { herit: 3, calm: 1 }],
      ['Fit something shiny', { style: 4 }],
      ['Update the firmware', { tech: 4 }],
      ['What toolbox?', { city: 3, tech: 1 }],
    ],
  },
  {
    q: 'Who is on the back?',
    a: [
      ['Nobody. Ever', { speed: 3, power: 1 }],
      ['Someone who also likes silence', { calm: 3, tour: 2 }],
      ['A tent', { tour: 4, dirt: 2 }],
      ['Whoever needs a lift', { city: 4 }],
    ],
  },
  {
    q: 'Pick a sentence for your number plate frame.',
    a: [
      ['Older than you', { herit: 5 }],
      ['Slightly lost', { tour: 3, dirt: 3 }],
      ['Late, but beautiful', { style: 4, calm: 1 }],
      ['Blink', { speed: 4, power: 3 }],
    ],
  },
];
export const PERSONAS = [
  ['calm', 'tour', 'The long-way-rounder', 'You measure rides in conversations, not kilometres. Arriving is a side effect.'],
  ['calm', 'herit', 'The keeper', 'You like things that were already good before you got here, and you look after them.'],
  ['calm', 'style', 'The Sunday poet', 'Slow, polished, and absolutely aware of how the light is falling on the tank.'],
  ['calm', 'city', 'The unbothered commuter', 'The jam is the same length either way. You have made peace with it.'],
  ['speed', 'power', 'The late braker', 'You are happiest where the number is high and the thinking is quick.'],
  ['speed', 'tech', 'The lap-timer', 'You read the settings menu for pleasure and you can feel two psi.'],
  ['speed', 'style', 'The entrance', 'You arrive fast, park carefully, and pretend not to look back at it.'],
  ['dirt', 'tour', 'The map-folder', 'If the route has a name, you are already bored of it.'],
  ['dirt', 'speed', 'The dust maker', 'Traction is a suggestion.'],
  ['city', 'style', 'The city regular', 'Short hops, good jackets, a known tea stall on every corner.'],
  ['city', 'tech', 'The shortcut', 'You have a faster way. You always have a faster way.'],
  ['style', 'herit', 'The archivist', 'You can date a tank badge from across the road.'],
  ['tour', 'tech', 'The planner', 'Your packing list has version numbers.'],
  ['herit', 'tour', 'The storyteller', 'Every scratch has a place name.'],
];
