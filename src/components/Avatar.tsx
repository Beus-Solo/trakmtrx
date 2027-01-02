// An original set of sticker-style profile faces, drawn as SVG so they stay sharp at any size and add no image files.
// Each face is a recipe (colours plus hair, eyes, mouth and extras) put together from the parts below.

const INK = '#2a1a16';

interface Face {
  id: string;
  name: string;
  bg: string;
  skin: string;
  hair: string;
  shirt: string;
  style: 'short' | 'curly' | 'bob' | 'long' | 'buns' | 'spiky' | 'bowl' | 'fluffy';
  eyes: 'dot' | 'spark' | 'happy' | 'flat';
  mouth: 'flat' | 'smile' | 'grin' | 'open' | 'pout';
  glasses?: 'round' | 'square' | 'shades';
  extras?: ('sprout' | 'stars' | 'cap' | 'hood' | 'hoops' | 'headphones' | 'witch' | 'beanie')[];
}

export const AVATARS: Face[] = [
  { id: 'mango', name: 'Mango', bg: '#f8de4b', skin: '#f2b98c', hair: '#221512', shirt: '#17171a', style: 'short', eyes: 'flat', mouth: 'flat' },
  { id: 'sprout', name: 'Sprout', bg: '#b1d27c', skin: '#e9a77c', hair: '#3a231b', shirt: '#f3ecd8', style: 'long', eyes: 'spark', mouth: 'pout', glasses: 'round', extras: ['sprout', 'stars'] },
  { id: 'cherry', name: 'Cherry', bg: '#e23b2e', skin: '#fdf1e8', hair: '#151114', shirt: '#17171a', style: 'spiky', eyes: 'dot', mouth: 'flat', glasses: 'round' },
  { id: 'cocoa', name: 'Cocoa', bg: '#f6ecd9', skin: '#eab48c', hair: '#6b442f', shirt: '#c7a58a', style: 'curly', eyes: 'dot', mouth: 'smile', glasses: 'round' },
  { id: 'berry', name: 'Berry', bg: '#e0526c', skin: '#f3bd97', hair: '#2f2140', shirt: '#dc8fc0', style: 'fluffy', eyes: 'happy', mouth: 'grin', glasses: 'round', extras: ['stars'] },
  { id: 'sky', name: 'Sky', bg: '#dbe9ff', skin: '#fbe3d0', hair: '#2a55a8', shirt: '#2a55a8', style: 'curly', eyes: 'flat', mouth: 'flat', glasses: 'square' },
  { id: 'skater', name: 'Skater', bg: '#ffffff', skin: '#e0a57c', hair: '#1c1412', shirt: '#3b5b8c', style: 'spiky', eyes: 'flat', mouth: 'pout', glasses: 'square', extras: ['cap'] },
  { id: 'frog', name: 'Froggy', bg: '#d9c193', skin: '#f0bd9a', hair: '#5b3a2a', shirt: '#7f92b8', style: 'long', eyes: 'spark', mouth: 'smile', extras: ['hood'] },
  { id: 'witch', name: 'Witch', bg: '#87713f', skin: '#eed3b4', hair: '#7a4326', shirt: '#3d2a23', style: 'buns', eyes: 'happy', mouth: 'smile', extras: ['witch'] },
  { id: 'sunny', name: 'Sunny', bg: '#86c9c2', skin: '#eeb083', hair: '#2b1b17', shirt: '#e9a332', style: 'fluffy', eyes: 'dot', mouth: 'open', glasses: 'round', extras: ['hoops'] },
  { id: 'beat', name: 'Beat', bg: '#b99ad8', skin: '#c98760', hair: '#191113', shirt: '#2b2b31', style: 'bob', eyes: 'happy', mouth: 'smile', extras: ['headphones'] },
  { id: 'cool', name: 'Cool', bg: '#e8883c', skin: '#b9784f', hair: '#17100e', shirt: '#f4f0e6', style: 'bowl', eyes: 'dot', mouth: 'grin', glasses: 'shades', extras: ['beanie'] },
];

const star = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const d = i % 2 ? r * 0.48 : r;
    return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

// Puffy hair: outlined circles, then the same circles filled again so only the outer edge keeps its line.
const puffs = (list: [number, number, number][], fill: string) => (
  <>
    {list.map(([x, y, r], i) => <circle key={`o${i}`} cx={x} cy={y} r={r} fill={fill} />)}
    {list.map(([x, y, r], i) => <circle key={`f${i}`} cx={x} cy={y} r={r - 1.2} fill={fill} stroke="none" />)}
  </>
);

function BackHair({ style, hair }: Pick<Face, 'style' | 'hair'>) {
  if (style === 'long') return <path fill={hair} d="M23 52C19 14 81 14 77 52c0 12 8 24 5 36-8 5-15 0-16-8H34c-1 8-8 13-16 8-3-12 5-24 5-36z" />;
  if (style === 'bob') return <path fill={hair} d="M24 52C20 16 80 16 76 52l3 22c-8 6-15 1-15-4H36c0 5-7 10-15 4z" />;
  if (style === 'buns') return <>{puffs([[25, 66, 11], [75, 66, 11]], hair)}<path fill={hair} d="M26 58C20 18 80 18 74 58z" /></>;
  if (style === 'fluffy') return puffs([[27, 44, 13], [25, 60, 12], [28, 73, 10], [73, 44, 13], [75, 60, 12], [72, 73, 10], [38, 30, 13], [62, 30, 13], [50, 27, 14]], hair);
  return null;
}

function FrontHair({ style, hair }: Pick<Face, 'style' | 'hair'>) {
  switch (style) {
    case 'short': return <path fill={hair} d="M27 51C22 30 34 19 50 22c13-6 30 6 23 29-2-8-6-12-11-14-9 5-22 6-29 2-3 3-5 7-6 12z" />;
    case 'curly': return puffs([[30, 42, 9], [36, 31, 11], [48, 26, 12], [61, 28, 11], [70, 38, 10], [72, 48, 6], [28, 51, 6]], hair);
    case 'bob': return <path fill={hair} d="M27 50c0-19 10-28 23-28s24 8 23 28c-8-2-14-8-17-16-5 9-17 15-29 16z" />;
    case 'long': return <path fill={hair} d="M27 52c-2-20 9-30 23-30s25 9 23 30l-5-10-5 5-5-10-8 8-6-9-8 10-3-6z" />;
    case 'buns': return <path fill={hair} d="M27 53c-3-22 9-31 23-31s26 9 23 31c-6-9-14-15-23-20-9 5-17 11-23 20z" />;
    case 'spiky': return <path fill={hair} d="M27 52l-4-15 9 2-1-15 11 6 6-14 8 11 12-8-1 14 11 1-7 9 3 10c-6-12-15-16-24-14-10-3-18 2-23 13z" />;
    case 'bowl': return <path fill={hair} d="M25 55C18 12 82 12 75 55l-6-11c-12 2-26 2-38 0z" />;
    case 'fluffy': return <path fill={hair} d="M27 50c-1-18 9-26 23-26s24 8 23 26c-6-3-11-8-13-13-7 8-20 13-33 13z" />;
  }
}

function Eyes({ eyes }: Pick<Face, 'eyes'>) {
  return (
    <>
      {[40, 60].map(x => {
        if (eyes === 'happy') return <path key={x} fill="none" d={`M${x - 5} 57q5-6 10 0`} />;
        if (eyes === 'flat') return <g key={x}><path fill="none" d={`M${x - 5} 53h10`} /><circle cx={x} cy={56} r={2.6} fill={INK} stroke="none" /></g>;
        return (
          <g key={x} stroke="none">
            <ellipse cx={x} cy={56} rx={eyes === 'spark' ? 4.4 : 2.8} ry={eyes === 'spark' ? 5 : 3.6} fill={INK} />
            {eyes === 'spark' ? <polygon points={star(x + 0.6, 55, 2.4)} fill="#fff" /> : <circle cx={x + 1} cy={54.6} r={1} fill="#fff" />}
          </g>
        );
      })}
    </>
  );
}

function Mouth({ mouth }: Pick<Face, 'mouth'>) {
  switch (mouth) {
    case 'flat': return <path fill="none" d="M46 67h8" />;
    case 'smile': return <path fill="none" d="M44 66q6 6 12 0" />;
    case 'pout': return <path fill="none" d="M46 68q4-4 8 0" />;
    case 'grin': return <><path fill="#fff" d="M41 64h18q-2 10-9 10t-9-10z" /><path fill="none" strokeWidth={1} d="M50 64v10" /></>;
    case 'open': return <path fill="#8e3434" d="M43 65h14q-1 9-7 9t-7-9z" />;
  }
}

function Glasses({ glasses }: Pick<Face, 'glasses'>) {
  if (!glasses) return null;
  const dark = glasses === 'shades';
  return (
    <g fill={dark ? '#17171a' : 'rgba(255,255,255,0.16)'} strokeWidth={2}>
      {glasses === 'round'
        ? [40, 60].map(x => <circle key={x} cx={x} cy={56} r={8.5} />)
        : [31, 52].map(x => <rect key={x} x={x} y={49} width={17} height={13} rx={dark ? 4 : 3} />)}
      <path fill="none" d={glasses === 'round' ? 'M48.5 55h3M31.5 55l-5-2M68.5 55l5-2' : 'M48 54h4M31 53l-5-1M69 53l5-1'} />
      {dark && <path fill="none" stroke="#fff" strokeWidth={1.4} d="M35 53l4-2M56 53l4-2" />}
    </g>
  );
}

function Extras({ extras = [], side }: { extras?: Face['extras']; side: 'behind' | 'front' }) {
  const has = (e: NonNullable<Face['extras']>[number]) => extras.includes(e);
  if (side === 'behind') {
    return has('hood') ? <path fill="#8fa66a" d="M20 60C12 8 88 8 80 60l4 30H70L68 60H32l-2 30H16z" /> : null;
  }
  return (
    <>
      {has('hood') && (
        <>
          <path fill="#8fa66a" d="M25 45C22 10 78 10 75 45c-14-12-36-12-50 0z" />
          {[36, 64].map(x => <g key={x}><circle cx={x} cy={18} r={8} fill="#8fa66a" /><circle cx={x} cy={18} r={4} fill="#fff" /><circle cx={x} cy={18} r={2} fill={INK} stroke="none" /></g>)}
        </>
      )}
      {has('sprout') && <g fill="#5fae4e"><path fill="none" d="M50 23V12" /><path d="M50 13c-3-8-12-8-14-5 2 7 10 8 14 5zM50 13c3-8 12-8 14-5-2 7-10 8-14 5z" /></g>}
      {has('stars') && <g fill="#f5b63f"><polygon points={star(23, 48, 7)} /><polygon points={star(76, 67, 8)} /></g>}
      {has('hoops') && [26, 74].map(x => <circle key={x} cx={x} cy={66} r={4} fill="none" stroke="#e0a72e" strokeWidth={2.4} />)}
      {has('headphones') && (
        <>
          <path fill="none" stroke="#17171a" strokeWidth={4} d="M24 55C22 12 78 12 76 55" />
          {[18, 72].map(x => <rect key={x} x={x} y={48} width={10} height={17} rx={5} fill="#ff6b5e" />)}
        </>
      )}
      {has('cap') && (
        <>
          <path fill="#bcd3f2" d="M25 42C24 8 76 8 75 42c-16-7-34-7-50 0z" />
          <path fill="#bcd3f2" d="M68 35c10-1 19 3 21 10-8 2-16 0-22-4z" />
          <polygon points={star(50, 26, 6)} fill="#ffe27a" />
        </>
      )}
      {has('beanie') && <><path fill="#d8412f" d="M26 40C28 4 72 4 74 40z" /><rect x={24} y={34} width={52} height={9} rx={4} fill="#b93324" /></>}
      {has('witch') && <><path fill="#3a1d1d" d="M36 24L52 3l11 21z" /><ellipse cx={50} cy={24} rx={27} ry={4.5} fill="#3a1d1d" /><g fill="#f5d08a" strokeWidth={1.4}><polygon points={star(15, 40, 5)} /><polygon points={star(85, 30, 6)} /></g></>}
    </>
  );
}

function FaceArt({ face }: { face: Face }) {
  const { bg, skin, hair, shirt, style, eyes, mouth, glasses, extras } = face;
  return (
    <svg viewBox="0 0 100 100" className="block h-full w-full" aria-hidden>
      <rect width={100} height={100} fill={bg} />
      <g stroke={INK} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Extras extras={extras} side="behind" />
        <BackHair style={style} hair={hair} />
        <path fill={shirt} d="M22 102c1-18 14-22 28-22s27 4 28 22z" />
        <path fill={skin} d="M43 72h14v11q-7 5-14 0z" />
        {[28, 72].map(x => <circle key={x} cx={x} cy={58} r={5.5} fill={skin} />)}
        <path fill={skin} d="M28 50c0-17 10-24 22-24s22 7 22 24c0 18-10 28-22 28S28 68 28 50z" />
        {[34.5, 65.5].map(x => <ellipse key={x} cx={x} cy={64} rx={4.5} ry={2.8} fill="#f0706a" opacity={0.5} stroke="none" />)}
        <FrontHair style={style} hair={hair} />
        <path fill="none" d="M36 47q4-2.5 8 0M56 47q4-2.5 8 0" />
        <Eyes eyes={eyes} />
        <path fill="none" strokeWidth={1.3} d="M50 59l-1.5 4h2.5" />
        <Mouth mouth={mouth} />
        <Glasses glasses={glasses} />
        <Extras extras={extras} side="front" />
      </g>
    </svg>
  );
}

/** The chosen face, or the first letter of the name when none has been picked. Size and shape come from className. */
export default function Avatar({ id, name, className = '' }: { id?: string | null; name: string; className?: string }) {
  const face = AVATARS.find(a => a.id === id);
  return face ? (
    <span className={`block shrink-0 overflow-hidden rounded-full ${className}`}>
      <FaceArt face={face} />
    </span>
  ) : (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-slate-900 font-semibold text-white ${className}`}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
