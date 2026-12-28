/* How a bike is put together: assembly -> group -> parts. Used by the parts tree, the first stop of the take-apart
   slider, and "show only". `out` is where the whole assembly goes at the first stop, in metres. `first` sets the order:
   what comes off a real bike first moves first. */
export const ASSEMBLIES = [
  {
    id: 'body',
    name: 'Bodywork',
    out: [-0.05, 0.62, 0],
    first: 0,
    groups: [
      ['Tank', ['fuel-tank', 'fuel-cap']],
      ['Seat', ['seat', 'pillion-seat', 'seat-springs', 'grab-rail']],
      ['Panels and guards', ['side-panels', 'handguards', 'lamp-guard', 'sump-guard', 'saree-guard']],
    ],
  },
  {
    id: 'front',
    name: 'Front end',
    out: [0.42, 0.16, 0],
    first: 1,
    groups: [
      ['Fork', ['forks', 'gaiters', 'triple-clamp']],
      ['Handlebar', ['handlebar', 'grips', 'levers', 'mirrors', 'dials']],
      ['Lamp and guard', ['headlamp', 'front-mudguard']],
    ],
  },
  {
    id: 'fwheel',
    name: 'Front wheel',
    out: [0.86, 0, 0],
    first: 1,
    groups: [
      ['Wheel', ['front-wheel', 'front-tyre']],
      ['Brake', ['front-disc', 'front-caliper']],
    ],
  },
  {
    id: 'rwheel',
    name: 'Rear wheel',
    out: [-0.86, 0, 0],
    first: 1,
    groups: [
      ['Wheel', ['rear-wheel', 'rear-tyre', 'cush-drive']],
      ['Brake', ['rear-disc', 'rear-caliper']],
    ],
  },
  {
    id: 'rear',
    name: 'Rear end',
    out: [-0.44, 0.1, 0],
    first: 2,
    groups: [
      ['Swingarm and shocks', ['swingarm', 'shocks']],
      ['Tail', ['rear-mudguard', 'tail-lamp']],
    ],
  },
  {
    id: 'drive',
    name: 'Chain drive',
    out: [-0.3, -0.05, 0.42],
    side: 1,
    first: 1,
    groups: [['Chain and sprockets', ['chain', 'front-sprocket', 'rear-sprocket', 'chain-guard']]],
  },
  { id: 'exhaust', name: 'Exhaust', out: [0, -0.02, 0.5], first: 0, groups: [['Exhaust', ['exhaust-header', 'silencer']]] },
  {
    id: 'breathing',
    name: 'Fuel and air',
    out: [-0.3, 0.42, 0],
    first: 2,
    groups: [
      ['Air', ['airbox', 'air-filter']],
      ['Fuel', ['throttle-body', 'throttle-cover', 'fuel-pump']],
    ],
  },
  {
    id: 'engine',
    name: 'Engine',
    out: [0.1, -0.02, 0],
    first: 3,
    groups: [
      ['Top end', ['head-cover', 'camshaft', 'valves', 'spark-plug', 'cylinder-head', 'timing-chain', 'cylinder']],
      ['Bottom end', ['piston', 'conrod', 'crankshaft', 'balancer', 'crankcase', 'oil-filter']],
      ['Clutch and gearbox', ['clutch-pack', 'gearbox-input', 'gearbox-output', 'shift-drum']],
      ['Covers and ends', ['clutch-cover', 'alternator-cover', 'alternator', 'starter-motor']],
      ['Cooling', ['radiator']],
    ],
  },
  {
    id: 'electrics',
    name: 'Electrics',
    out: [0, 0.3, -0.5],
    first: 2,
    groups: [['Electrics', ['battery', 'ecu', 'horn', 'indicators', 'cables']]],
  },
  {
    id: 'chassis',
    name: 'Frame and controls',
    out: [0, 0, 0],
    first: 4,
    groups: [
      ['Frame', ['frame', 'subframe', 'side-stand']],
      ['Foot controls', ['footpegs', 'gear-lever', 'brake-pedal']],
    ],
  },
];
export const partsOf = a => a.groups.flatMap(g => g[1]);
export const assemblyOf = Object.fromEntries(ASSEMBLIES.flatMap(a => partsOf(a).map(p => [p, a])));

/* One tap: show only these. They cut across assemblies. */
export const ONLY = [
  ['Engine', partsOf(ASSEMBLIES.find(a => a.id === 'engine'))],
  [
    'Gearbox',
    [
      'clutch-pack',
      'gearbox-input',
      'gearbox-output',
      'shift-drum',
      'front-sprocket',
      'chain',
      'rear-sprocket',
      'cush-drive',
      'gear-lever',
    ],
  ],
  ['Suspension', ['forks', 'gaiters', 'triple-clamp', 'shocks', 'swingarm']],
  ['Brakes', ['front-disc', 'front-caliper', 'rear-disc', 'rear-caliper', 'levers', 'brake-pedal']],
  ['Chassis', ['frame', 'subframe', 'swingarm', 'triple-clamp', 'side-stand', 'footpegs']],
  [
    'Electrics',
    ['battery', 'ecu', 'horn', 'indicators', 'headlamp', 'tail-lamp', 'dials', 'alternator', 'starter-motor', 'spark-plug', 'cables'],
  ],
];
/* What "see inside" can turn to glass. The first two start on. */
export const GLASS = [
  {
    id: 'body',
    name: 'Bodywork',
    on: true,
    parts: [
      'fuel-tank',
      'fuel-cap',
      'side-panels',
      'sump-guard',
      'airbox',
      'throttle-cover',
      'throttle-body',
      'radiator',
      'horn',
      'cables',
      'battery',
    ],
  },
  {
    id: 'covers',
    name: 'Engine covers',
    on: true,
    parts: ['crankcase', 'clutch-cover', 'alternator-cover', 'cylinder', 'cylinder-head', 'head-cover', 'starter-motor'],
  },
  { id: 'frame', name: 'Frame', on: true, parts: ['frame', 'subframe', 'footpegs', 'gear-lever', 'brake-pedal'] },
  { id: 'exhaust', name: 'Exhaust', on: true, parts: ['exhaust-header', 'silencer'] },
  {
    id: 'ends',
    name: 'Wheels and forks',
    on: false,
    parts: [
      'front-wheel',
      'front-tyre',
      'rear-wheel',
      'rear-tyre',
      'forks',
      'gaiters',
      'triple-clamp',
      'swingarm',
      'front-mudguard',
      'rear-mudguard',
      'headlamp',
    ],
  },
];
/* Parts you cannot see on a whole bike. Picking one turns what covers it to glass. */
export const INNER = new Set([
  'piston',
  'conrod',
  'crankshaft',
  'balancer',
  'camshaft',
  'valves',
  'timing-chain',
  'oil-filter',
  'alternator',
  'clutch-pack',
  'gearbox-input',
  'gearbox-output',
  'shift-drum',
  'cush-drive',
  'air-filter',
  'fuel-pump',
  'battery',
  'ecu',
  'front-sprocket',
  'starter-motor',
]);
/* What carries the drive, in order from the piston to the road. `at` is where its label points: a point the drivetrain
   gives, or a part's own middle. */
export const PATH = [
  { name: 'Piston', at: 'piston', parts: ['piston', 'conrod'] },
  { name: 'Crankshaft', at: 'crank', parts: ['crankshaft'] },
  { name: 'Clutch', at: 'clutch', parts: ['clutch-pack'] },
  { name: 'Input shaft', at: 'input', parts: ['gearbox-input', 'shift-drum'] },
  { name: 'Output shaft', at: 'output', parts: ['gearbox-output', 'front-sprocket'] },
  { name: 'Chain', at: 'chain', parts: ['chain'] },
  { name: 'Rear sprocket', at: 'rear-sprocket', parts: ['rear-sprocket', 'cush-drive'] },
  { name: 'Tyre on the road', at: 'road', parts: ['rear-wheel', 'rear-tyre'] },
];
