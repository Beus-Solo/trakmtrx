// An original set of sticker-style profile faces, drawn as SVG so they stay sharp at any size and add no image files.
// Each face is a recipe (colours plus hair, eyes, mouth and extras) put together from the parts below.

const INK = '#2a1a16';

export type AvatarGroup = 'female' | 'male';

interface Face {
  id: string;
  name: string;
  group: AvatarGroup;
  bg: string;
  skin: string;
  hair: string;
  shirt: string;
  style: 'short' | 'curly' | 'bob' | 'long' | 'buns' | 'spiky' | 'bowl' | 'fluffy' | 'ponytail' | 'pigtails' | 'buzz' | 'part';
  eyes: 'dot' | 'spark' | 'happy' | 'flat' | 'wink' | 'wide' | 'sleepy' | 'heart';
  mouth: 'flat' | 'smile' | 'grin' | 'open' | 'pout' | 'smirk' | 'tongue' | 'o' | 'frown' | 'laugh';
  brows?: 'angry' | 'raised' | 'sad';
  glasses?: 'round' | 'square' | 'shades';
  extras?: ('sprout' | 'stars' | 'cap' | 'hood' | 'hoops' | 'headphones' | 'witch' | 'beanie' | 'beard' | 'stubble' | 'bow' | 'flower' | 'freckles' | 'tear')[];
}

export const AVATARS: Face[] = [
  { id: 'mango', name: 'Mango', group: 'male', bg: '#f8de4b', skin: '#f2b98c', hair: '#221512', shirt: '#17171a', style: 'short', eyes: 'flat', mouth: 'flat' },
  { id: 'sprout', name: 'Sprout', group: 'female', bg: '#b1d27c', skin: '#e9a77c', hair: '#3a231b', shirt: '#f3ecd8', style: 'long', eyes: 'spark', mouth: 'pout', glasses: 'round', extras: ['sprout', 'stars'] },
  { id: 'cherry', name: 'Cherry', group: 'male', bg: '#e23b2e', skin: '#fdf1e8', hair: '#151114', shirt: '#17171a', style: 'spiky', eyes: 'dot', mouth: 'flat', glasses: 'round' },
  { id: 'cocoa', name: 'Cocoa', group: 'male', bg: '#f6ecd9', skin: '#eab48c', hair: '#6b442f', shirt: '#c7a58a', style: 'curly', eyes: 'dot', mouth: 'smile', glasses: 'round' },
  { id: 'berry', name: 'Berry', group: 'female', bg: '#e0526c', skin: '#f3bd97', hair: '#2f2140', shirt: '#dc8fc0', style: 'fluffy', eyes: 'happy', mouth: 'grin', glasses: 'round', extras: ['stars'] },
  { id: 'sky', name: 'Sky', group: 'male', bg: '#dbe9ff', skin: '#fbe3d0', hair: '#2a55a8', shirt: '#2a55a8', style: 'curly', eyes: 'flat', mouth: 'flat', glasses: 'square' },
  { id: 'skater', name: 'Skater', group: 'male', bg: '#ffffff', skin: '#e0a57c', hair: '#1c1412', shirt: '#3b5b8c', style: 'spiky', eyes: 'flat', mouth: 'pout', glasses: 'square', extras: ['cap'] },
  { id: 'frog', name: 'Froggy', group: 'female', bg: '#d9c193', skin: '#f0bd9a', hair: '#5b3a2a', shirt: '#7f92b8', style: 'long', eyes: 'spark', mouth: 'smile', extras: ['hood'] },
  { id: 'witch', name: 'Witch', group: 'female', bg: '#87713f', skin: '#eed3b4', hair: '#7a4326', shirt: '#3d2a23', style: 'buns', eyes: 'happy', mouth: 'smile', extras: ['witch'] },
  { id: 'sunny', name: 'Sunny', group: 'female', bg: '#86c9c2', skin: '#eeb083', hair: '#2b1b17', shirt: '#e9a332', style: 'fluffy', eyes: 'dot', mouth: 'open', glasses: 'round', extras: ['hoops'] },
  { id: 'beat', name: 'Beat', group: 'female', bg: '#b99ad8', skin: '#c98760', hair: '#191113', shirt: '#2b2b31', style: 'bob', eyes: 'happy', mouth: 'smile', extras: ['headphones'] },
  { id: 'cool', name: 'Cool', group: 'male', bg: '#e8883c', skin: '#b9784f', hair: '#17100e', shirt: '#f4f0e6', style: 'bowl', eyes: 'dot', mouth: 'grin', glasses: 'shades', extras: ['beanie'] },

  { id: 'peach', name: 'Peach', group: 'female', bg: '#ffc9c2', skin: '#f6c3a0', hair: '#8a4a24', shirt: '#ffffff', style: 'ponytail', eyes: 'wink', mouth: 'tongue', brows: 'raised', extras: ['freckles'] },
  { id: 'bloom', name: 'Bloom', group: 'female', bg: '#a8dcc0', skin: '#d99a70', hair: '#231512', shirt: '#f26d8d', style: 'pigtails', eyes: 'heart', mouth: 'smile', extras: ['flower'] },
  { id: 'grump', name: 'Grumpy', group: 'female', bg: '#5fb3b3', skin: '#fbe0cc', hair: '#3b2a55', shirt: '#2b2b31', style: 'long', eyes: 'dot', mouth: 'frown', brows: 'angry', glasses: 'square' },
  { id: 'doze', name: 'Dozy', group: 'female', bg: '#cdbcf0', skin: '#eab48c', hair: '#5a2d4f', shirt: '#7c6bd0', style: 'bob', eyes: 'sleepy', mouth: 'o', extras: ['freckles'] },
  { id: 'wow', name: 'Wow', group: 'female', bg: '#ffb45c', skin: '#a96c46', hair: '#1d1210', shirt: '#2f8f83', style: 'fluffy', eyes: 'wide', mouth: 'o', brows: 'raised', extras: ['hoops'] },
  { id: 'ribbon', name: 'Ribbon', group: 'female', bg: '#f3d6f2', skin: '#fbd9c0', hair: '#c8742e', shirt: '#e0526c', style: 'long', eyes: 'happy', mouth: 'laugh', extras: ['bow'] },

  { id: 'smirk', name: 'Smirk', group: 'male', bg: '#33406b', skin: '#eeb98f', hair: '#241815', shirt: '#e9e4d8', style: 'part', eyes: 'flat', mouth: 'smirk', brows: 'raised', extras: ['stubble'] },
  { id: 'joy', name: 'Joy', group: 'male', bg: '#ffd166', skin: '#9d6240', hair: '#1a100d', shirt: '#2d6cdf', style: 'curly', eyes: 'happy', mouth: 'laugh' },
  { id: 'fierce', name: 'Fierce', group: 'male', bg: '#7b2d2d', skin: '#f2c4a2', hair: '#d8c27a', shirt: '#17171a', style: 'spiky', eyes: 'dot', mouth: 'frown', brows: 'angry' },
  { id: 'wink', name: 'Wink', group: 'male', bg: '#9fd0f5', skin: '#f3c6a0', hair: '#7a3f1d', shirt: '#2a7a52', style: 'short', eyes: 'wink', mouth: 'grin', extras: ['freckles'] },
  { id: 'gasp', name: 'Gasp', group: 'male', bg: '#c9e265', skin: '#c08560', hair: '#241611', shirt: '#6b4fd1', style: 'buzz', eyes: 'wide', mouth: 'o', brows: 'raised' },
  { id: 'chill', name: 'Chill', group: 'male', bg: '#6fbfa8', skin: '#e6ad82', hair: '#3b251a', shirt: '#30343f', style: 'bowl', eyes: 'sleepy', mouth: 'smile', extras: ['beard', 'headphones'] },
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
  if (style === 'ponytail') return <path fill={hair} d="M68 30c20-6 24 16 18 30-3 9 0 16 5 20-14 4-24-6-22-20 1-9-2-14-8-18z" />;
  if (style === 'pigtails') return puffs([[19, 60, 9], [17, 73, 8], [81, 60, 9], [83, 73, 8]], hair);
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
    case 'ponytail': return <path fill={hair} d="M27 52c-3-22 8-31 23-31 16 0 26 10 23 31-4-12-10-17-17-21-6 9-17 15-29 21z" />;
    case 'pigtails': return <path fill={hair} d="M27 52c-3-22 9-31 23-31s26 9 23 31l-6-12-6 4-5-9-6 8-6-8-5 9-6-4z" />;
    case 'buzz': return <path fill={hair} d="M28 46c0-15 9-22 22-22s22 7 22 22c-6-8-12-10-22-10s-16 2-22 10z" />;
    case 'part': return <path fill={hair} d="M27 51c-6-24 8-33 26-31 14 1 24 12 20 31-2-9-6-15-12-18-2 4-2 6-1 9-7-8-16-9-23-6-5 3-8 8-10 15z" />;
    case 'fluffy': return <path fill={hair} d="M27 50c-1-18 9-26 23-26s24 8 23 26c-6-3-11-8-13-13-7 8-20 13-33 13z" />;
  }
}

function Eyes({ eyes }: Pick<Face, 'eyes'>) {
  return (
    <>
      {[40, 60].map(x => {
        if (eyes === 'sleepy') return <path key={x} fill="none" d={`M${x - 5} 55q5 5 10 0`} />;
        if (eyes === 'wink' && x === 60) return <path key={x} fill="none" d={`M${x - 5} 57q5-6 10 0`} />;
        if (eyes === 'heart') return <path key={x} fill="#e8436b" strokeWidth={1.2} d={`M${x} 61c-9-5-7-13-3-11 1.5 0.5 3 2.5 3 2.5s1.5-2 3-2.5c4-2 6 6-3 11z`} />;
        if (eyes === 'wide') return <g key={x}><circle cx={x} cy={55.5} r={5.6} fill="#fff" /><circle cx={x} cy={55.5} r={2.2} fill={INK} stroke="none" /></g>;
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
    case 'smirk': return <path fill="none" d="M44 68q8 2 13-4" />;
    case 'frown': return <path fill="none" d="M44 69q6-6 12 0" />;
    case 'o': return <ellipse cx={50} cy={68} rx={3.6} ry={4.4} fill="#8e3434" />;
    case 'tongue': return <><path fill="#8e3434" d="M43 65h14q-1 9-7 9t-7-9z" /><path fill="#f2808a" strokeWidth={1.2} d="M46 72q4-4 8 0v3q-4 5-8 0z" /></>;
    case 'laugh': return <><path fill="#8e3434" d="M40 63h20q-1 13-10 13t-10-13z" /><path fill="#fff" strokeWidth={1} d="M41.5 63.5h17l-1 3.5h-15z" /></>;
    case 'open': return <path fill="#8e3434" d="M43 65h14q-1 9-7 9t-7-9z" />;
  }
}

function Brows({ brows }: Pick<Face, 'brows'>) {
  const d = brows === 'angry' ? 'M35 45l10 4M65 45l-10 4' : brows === 'sad' ? 'M35 49l10-4M65 49l-10-4' : brows === 'raised' ? 'M35 45q5-5 10-1M55 44q5-4 10 1' : 'M36 47q4-2.5 8 0M56 47q4-2.5 8 0';
  return <path fill="none" strokeWidth={brows ? 2.4 : 1.8} d={d} />;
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
      {has('bow') && <g fill="#e8436b"><path d="M50 22c-4-9-17-10-17-2s13 8 17 2zM50 22c4-9 17-10 17-2s-13 8-17 2z" /><circle cx={50} cy={21} r={4} /></g>}
      {has('flower') && <g fill="#fff">{[0, 72, 144, 216, 288].map(a => <circle key={a} cx={72 + 6 * Math.cos((a * Math.PI) / 180)} cy={32 + 6 * Math.sin((a * Math.PI) / 180)} r={4.6} />)}<circle cx={72} cy={32} r={3.4} fill="#f5b63f" /></g>}
      {has('tear') && <path fill="#7cc4f5" strokeWidth={1.2} d="M34 61q5 8 0 10-5-2 0-10z" />}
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
        {extras?.includes('beard') && <path fill={hair} d="M29 60c1 16 10 22 21 22s20-6 21-22c-4 6-8 4-11 3-6-3-14-3-20 0-3 1-7 3-11-3z" />}
        {extras?.includes('stubble') && <g fill={INK} stroke="none" opacity={0.35}>{[[38, 70], [42, 74], [46, 76], [50, 77], [54, 76], [58, 74], [62, 70], [40, 66], [60, 66]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={0.9} />)}</g>}
        {extras?.includes('freckles') && <g fill="#a4583c" stroke="none">{[[34, 61], [37, 64], [32, 65], [66, 61], [63, 64], [68, 65]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={0.9} />)}</g>}
        <Brows brows={face.brows} />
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
