/* What is known about a part on a particular bike, in one line, taken from that bike's own figures. */
import { BIKES } from './bikes.js';
const DO = { R: 'Replace', I: 'Inspect', C: 'Clean', L: 'Lubricate', A: 'Adjust' };
const r3 = n => +n.toFixed(3);
const nf = n => Number(n).toLocaleString('en-IN');

export function factFor(id, part, geo) {
  const { spec: s, fluids, service, ratios } = BIKES[id],
    fluid = n => fluids.find(x => x[0].toLowerCase().includes(n)),
    due = n => {
      const i = service.items.find(x => x[0].toLowerCase().includes(n));
      return i && `${DO[i[2]]} every ${nf(i[1])} km`;
    };
  const join = (...a) => a.filter(Boolean).join('. '),
    list = (...a) => a.filter(Boolean).join(', ');
  const M = {
    'front-tyre': () => list(s.tf, fluid('front')?.[1]),
    'rear-tyre': () => list(s.tr, fluid('rear')?.[1]),
    'front-disc': () => s.bf,
    'rear-disc': () => s.br,
    forks: () => s.sf,
    shocks: () => s.sr,
    piston: () => `${s.bore} mm bore`,
    crankshaft: () => `${s.stroke} mm stroke`,
    cylinder: () => `${s.cc} cc, ${s.bore} × ${s.stroke} mm`,
    'cylinder-head': () => `${s.valves}, ${s.cr}:1 compression`,
    valves: () => join(s.valves, due('valve')),
    'spark-plug': () => join(fluid('spark')?.[1], due('spark')),
    'oil-filter': () => due('oil filter'),
    crankcase: () => fluid('engine oil') && join(fluid('engine oil')[1], fluid('engine oil')[2]),
    'air-filter': () => due('air'),
    'fuel-tank': () => `${s.tank} litres`,
    seat: () => `${s.seat} mm high`,
    chain: () => due('chain'),
    'front-sprocket': () => geo && `${geo.sprF} teeth on this model`,
    'rear-sprocket': () => geo && `${geo.sprR} teeth on this model`,
    'gearbox-input': () => `${s.gears} speeds`,
    'gearbox-output': () => `${s.gears} speeds: ${ratios.g.map(r3).join(', ')}${ratios.est ? ' (estimated)' : ''}`,
    radiator: () => fluid('coolant') && `${fluid('coolant')[1]}, every 4 years`,
    battery: () => fluid('battery')?.[1] || '12 V',
    frame: () => `${s.wb} mm wheelbase, ${s.rake}° rake`,
    'triple-clamp': () => `${s.rake}° rake, ${s.trail} mm trail${id === 'meteor350' ? ' (both approximate)' : ''}`,
    'front-caliper': () => 'Fluid: DOT 4',
    'clutch-pack': () => 'Assist and slipper type',
    handlebar: () => s.wid && `${s.wid} mm overall width`,
  };
  return (M[part]?.() || '').replace(/[,. ]+$/, '').replace(/\.\. /g, '. ');
}

/* the figures sheet: [group, [[name, value], ...]] */
export function sheetFor(id) {
  const { spec: s, ratios: r } = BIKES[id],
    about = id === 'meteor350' ? ' (approximate)' : '',
    est = r.est ? ' (estimated)' : '',
    mm = v => v && `${nf(v)} mm`;
  const ps = Math.round(s.kw * 13.5962) / 10;
  return [
    [
      'Engine',
      [
        ['Capacity', `${s.cc} cc`],
        ['Bore × stroke', `${s.bore} × ${s.stroke} mm`],
        ['Compression', `${s.cr}:1`],
        ['Power', `${ps} PS at ${nf(s.pRpm)} rpm`],
        ['Torque', `${s.nm} Nm at ${nf(s.tRpm)} rpm`],
        ['Valves', s.valves],
        ['Cooling', s.cool],
      ],
    ],
    [
      'Gearbox',
      [
        ['Gears', s.gears],
        ['Ratios', r.g.map(r3).join(', ') + est],
        ['Primary, final', `${r3(r.primary)}, ${r3(r.final)}${est}`],
      ],
    ],
    [
      'Size and weight',
      [
        ['Wheelbase', mm(s.wb)],
        ['Seat height', mm(s.seat)],
        ['Ground clearance', mm(s.gc)],
        ['Length', mm(s.len)],
        ['Width', mm(s.wid)],
        ['Height', mm(s.hei)],
        ['Weight, ready to ride', `${s.kg} kg`],
        ['Fuel tank', `${s.tank} litres`],
      ],
    ],
    [
      'Chassis',
      [
        ['Rake, trail', `${s.rake}°, ${s.trail} mm${about}`],
        ['Front suspension', `${s.sf}, ${s.travelF} mm`],
        ['Rear suspension', `${s.sr}, ${s.travelR} mm`],
        ['Front brake', s.bf],
        ['Rear brake', s.br],
        ['Tyres', `${s.tf} and ${s.tr}`],
        ['Electronics', s.elec],
      ],
    ],
  ].map(([g, rows]) => [g, rows.filter(x => x[1] !== undefined && x[1] !== '')]);
}
