// screens.jsx — Critter Keep / Pokémon idle capture mockup
// 7 screens: login, biomes, biome, capture, elevage, craft, tech.
// Uses PokéAPI sprites (cached). Tailwind-ish utility-free; we use plain
// inline styles + a small CSS sheet so it stays pure HTML/JSX.

// ─── Design tokens ───────────────────────────────────────────────
const T = {
  bg:    'var(--bg, #f7f5f0)',
  panel: 'var(--panel, #ffffff)',
  ink:   'var(--ink, #1c1a16)',
  ink2:  'var(--ink2, #5b564c)',
  ink3:  'var(--ink3, #8a8478)',
  line:  'var(--line, rgba(28,26,22,0.08))',
  line2: 'var(--line2, rgba(28,26,22,0.16))',
  accent:'var(--accent, #c96442)',
  green: 'var(--green, #6a9b5a)',
  amber: 'var(--amber, #d49a3a)',
  red:   'var(--red, #c45a4a)',
  blue:  'var(--blue, #5a7fb0)',
  font:  '"Inter Tight", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif',
  display: '"Fraunces", "Inter Tight", ui-serif, Georgia, serif',
};

if (typeof document !== 'undefined' && !document.getElementById('app-styles')) {
  const s = document.createElement('style');
  s.id = 'app-styles';
  s.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&display=swap');
    :root{--bg:#f7f5f0;--panel:#ffffff;--ink:#1c1a16;--ink2:#5b564c;--ink3:#8a8478;
      --line:rgba(28,26,22,.08);--line2:rgba(28,26,22,.16);
      --accent:#c96442;--green:#6a9b5a;--amber:#d49a3a;--red:#c45a4a;--blue:#5a7fb0}
    html.dark{--bg:#16140f;--panel:#1f1c16;--ink:#f1ece1;--ink2:#b8b1a2;--ink3:#8a8478;
      --line:rgba(241,236,225,.08);--line2:rgba(241,236,225,.18)}
    body{margin:0;font-family:${T.font};background:${T.bg};color:${T.ink};
      -webkit-font-smoothing:antialiased;font-feature-settings:"ss01","cv11"}
    *{box-sizing:border-box}
    .app{width:100vw;height:100vh;overflow:hidden;display:flex;flex-direction:column}
    .display{font-family:${T.display};letter-spacing:-.01em;font-weight:500}
    .tab-num{font-variant-numeric:tabular-nums}
    .btn{appearance:none;border:1px solid ${T.line2};background:${T.panel};color:${T.ink};
      padding:9px 14px;border-radius:10px;font:inherit;font-weight:500;cursor:pointer;
      transition:transform .08s,background .12s,border-color .12s;display:inline-flex;
      align-items:center;justify-content:center;gap:6px}
    .btn:hover{border-color:${T.ink2}}
    .btn:active{transform:translateY(1px)}
    .btn.primary{background:${T.ink};color:${T.bg};border-color:${T.ink}}
    .btn.primary:hover{background:#000}
    .btn.accent{background:${T.accent};color:#fff;border-color:${T.accent}}
    .btn.ghost{background:transparent;border-color:transparent}
    .btn.ghost:hover{background:${T.line}}
    .btn:disabled{opacity:.4;cursor:not-allowed}
    .card{background:${T.panel};border:1px solid ${T.line};border-radius:16px}
    .pill{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;
      background:${T.line};font-size:11.5px;font-weight:500;line-height:1.6;color:${T.ink2}}
    .pill.solid{background:${T.ink};color:${T.bg}}
    .input{appearance:none;border:1px solid ${T.line2};background:${T.panel};color:${T.ink};
      padding:11px 14px;border-radius:10px;font:inherit;outline:none;width:100%}
    .input:focus{border-color:${T.ink}}
    .label{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:${T.ink3}}
    .gauge{height:6px;background:${T.line};border-radius:999px;overflow:hidden;position:relative}
    .gauge>i{display:block;height:100%;background:${T.ink};border-radius:999px;transition:width .4s ease}
    .gauge.crit>i{background:${T.red}}
    .gauge.warn>i{background:${T.amber}}
    .gauge.ok>i{background:${T.green}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:.55}}
    .pulse{animation:pulse 1.4s ease-in-out infinite}
    @keyframes fadein{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
    .fadein{animation:fadein .35s ease-out both}
    @keyframes spawnIn{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:scale(1)}}
    @keyframes spawnOut{to{opacity:0;transform:scale(.95)}}
    .silhouette{filter:brightness(0)}
    .scrolly::-webkit-scrollbar{width:8px;height:8px}
    .scrolly::-webkit-scrollbar-thumb{background:${T.line2};border-radius:4px}
    .scrolly::-webkit-scrollbar-track{background:transparent}
    .row{display:flex;align-items:center;gap:8px}
    .typeChip{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:6px;
      font-size:10.5px;font-weight:600;letter-spacing:.02em;text-transform:capitalize;color:#fff}
    .grid-bg{background-image:radial-gradient(${T.line2} 1px,transparent 1px);background-size:14px 14px}
    .glow{box-shadow:0 0 0 0 ${T.accent}66; animation: halo 2.4s ease-in-out infinite}
    @keyframes halo{
      0%,100%{box-shadow:0 0 0 0 ${T.accent}66}
      50%{box-shadow:0 0 0 8px ${T.accent}00}
    }
  `;
  document.head.appendChild(s);
}

// Type colors (subdued, harmonized w/ accent)
const TYPE_COLORS = {
  normal:'#9b9684', fire:'#c95a3a', water:'#4d7eb0', electric:'#d4a82a',
  grass:'#6a9b5a', ice:'#7ab1bf', fighting:'#a85542', poison:'#8a5aa0',
  ground:'#b48a4d', flying:'#8aa3c8', psychic:'#c47798', bug:'#9a9c4a',
  rock:'#a09478', ghost:'#6e639a', dragon:'#5a6db0', dark:'#5a4f44',
  steel:'#9095a3', fairy:'#d49bb6',
};
const tColor = (t) => TYPE_COLORS[t] || T.ink2;

// ─── PokéAPI helpers (with fallback) ─────────────────────────────
const sprite = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
const spriteHome = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${id}.png`;

// 30 hand-picked starter-and-cute species so we don't depend on network
const POKEDEX = [
  { id:1,  name:'Bulbizarre',  types:['grass','poison'],   stats:{hp:45,atk:49,def:49}, capture:45 },
  { id:4,  name:'Salamèche',   types:['fire'],             stats:{hp:39,atk:52,def:43}, capture:45 },
  { id:7,  name:'Carapuce',    types:['water'],            stats:{hp:44,atk:48,def:65}, capture:45 },
  { id:25, name:'Pikachu',     types:['electric'],         stats:{hp:35,atk:55,def:40}, capture:190 },
  { id:133,name:'Évoli',       types:['normal'],           stats:{hp:55,atk:55,def:50}, capture:45 },
  { id:54, name:'Psykokwak',   types:['water'],            stats:{hp:50,atk:52,def:48}, capture:190 },
  { id:43, name:'Mystherbe',   types:['grass','poison'],   stats:{hp:45,atk:50,def:55}, capture:255 },
  { id:50, name:'Taupiqueur',  types:['ground'],           stats:{hp:10,atk:55,def:25}, capture:255 },
  { id:74, name:'Racaillou',   types:['rock','ground'],    stats:{hp:40,atk:80,def:100},capture:255 },
  { id:92, name:'Fantominus',  types:['ghost','poison'],   stats:{hp:30,atk:35,def:30}, capture:190 },
  { id:104,name:'Osselait',    types:['ground'],           stats:{hp:50,atk:50,def:95}, capture:190 },
  { id:147,name:'Minidraco',   types:['dragon'],           stats:{hp:41,atk:64,def:45}, capture:45 },
  { id:152,name:'Germignon',   types:['grass'],            stats:{hp:45,atk:49,def:65}, capture:45 },
  { id:155,name:'Héricendre',  types:['fire'],             stats:{hp:39,atk:52,def:43}, capture:45 },
  { id:158,name:'Kaiminus',    types:['water'],            stats:{hp:50,atk:65,def:64}, capture:45 },
  { id:172,name:'Pichu',       types:['electric'],         stats:{hp:20,atk:40,def:15}, capture:190 },
  { id:179,name:'Wattouat',    types:['electric'],         stats:{hp:55,atk:40,def:40}, capture:235 },
  { id:194,name:'Axoloto',     types:['water','ground'],   stats:{hp:55,atk:45,def:45}, capture:255 },
  { id:200,name:'Feuforêve',   types:['ghost'],            stats:{hp:60,atk:60,def:60}, capture:45 },
  { id:204,name:'Pomdepik',    types:['bug'],              stats:{hp:50,atk:65,def:90}, capture:190 },
  { id:213,name:'Caratroc',    types:['bug','rock'],       stats:{hp:20,atk:10,def:230},capture:255 },
];

const TYPE_FR = {
  grass:'Plante', fire:'Feu', water:'Eau', electric:'Élec.', normal:'Normal',
  poison:'Poison', ground:'Sol', rock:'Roche', bug:'Insecte', ghost:'Spectre',
  dragon:'Dragon', psychic:'Psy', dark:'Tén.', steel:'Acier', fairy:'Fée',
  ice:'Glace', flying:'Vol', fighting:'Combat',
};

// ─── Game state seed ─────────────────────────────────────────────
const BIOMES = [
  { id:'foret',     name:'Forêt Émeraude',  hour:14, weather:'sun',  trust:82, locked:false, dex:[1,43,152,204,213,200], dexFound:[1,152,204] },
  { id:'plaine',    name:'Plaine d\'Aurore', hour:10, weather:'sun',  trust:71, locked:false, dex:[25,133,172,179,158], dexFound:[25,133,172] },
  { id:'caverne',   name:'Caverne de Mica', hour:0,  weather:'mist', trust:64, locked:false, dex:[74,50,104,194,213], dexFound:[74,50] },
  { id:'marecage',  name:'Marécage Brume',  hour:21, weather:'rain', trust:38, locked:false, dex:[54,194,92,200], dexFound:[54] },
  { id:'ruines',    name:'Ruines Oubliées', hour:23, weather:'storm',trust:0,  locked:true,  req:'Niv. 12', dex:[92,200,147,213] },
  { id:'volcan',    name:'Versant Cendre',  hour:12, weather:'sun',  trust:0,  locked:true,  req:'Clé volcanique', dex:[4,155] },
];

const STARTER_POOL = [1,4,7,25,152,155,158]; // we pick 3

// Inventory / resources
const INITIAL_INVENTORY = {
  balls: [
    { id:'poke',   name:'Poké Ball',  count:12, mult:1.0,  color:'#c45a4a' },
    { id:'super',  name:'Super Ball', count:5,  mult:1.5,  color:'#5a7fb0' },
    { id:'hyper',  name:'Hyper Ball', count:2,  mult:2.0,  color:'#d49a3a' },
    { id:'nuit',   name:'Nuit Ball',  count:3,  mult:3.0,  color:'#3a3470', note:'nuit ×3.0 / jour ×1.0' },
    { id:'chrono', name:'Chrono Ball',count:1,  mult:'×t', color:'#6a9b5a', note:'+0.1× / minute' },
  ],
  resources: [
    { id:'oran',  name:'Baie Oran',  count:14, icon:'🍒' },
    { id:'sitrus',name:'Baie Sitrus',count:6,  icon:'🍋' },
    { id:'eau',   name:'Eau pure',   count:22, icon:'💧' },
    { id:'ecaille',name:'Écaille',   count:4,  icon:'🪶' },
    { id:'poudre',name:'Poudre',     count:9,  icon:'✨' },
    { id:'pierre',name:'Pierre',     count:11, icon:'🪨' },
  ],
};

const INITIAL_ELEVAGE = [
  { id:25, nick:'Sparky', faim:.62, soif:.28, bonheur:.84, sante:.95, drop:{name:'Poudre éclair', t:142, icon:'✨'} },
  { id:1,  nick:'Chloro', faim:.81, soif:.74, bonheur:.62, sante:.88, drop:{name:'Baie Oran',     t:38,  icon:'🍒'} },
  { id:54, nick:'Drowzy', faim:.10, soif:.04, bonheur:.18, sante:.40, drop:{name:'Eau filtrée',   t:9,   icon:'💧'} },
  { id:74, nick:'Boulder',faim:.55, soif:.45, bonheur:.52, sante:.78, drop:{name:'Pierre lisse',  t:301, icon:'🪨'} },
  { id:172,nick:'Pichu',  faim:.78, soif:.64, bonheur:.91, sante:.99, drop:{name:'Poudre éclair', t:212, icon:'✨'} },
  { id:194,nick:'Axo',    faim:.42, soif:.30, bonheur:.70, sante:.85, drop:{name:'Écaille',       t:88,  icon:'🪶'} },
  { id:204,nick:'Conk',   faim:.66, soif:.51, bonheur:.45, sante:.80, drop:{name:'Coque',         t:421, icon:'🌰'} },
  { id:43, nick:'Mysti',  faim:.22, soif:.12, bonheur:.30, sante:.60, drop:{name:'Pollen',        t:16,  icon:'🌼'} },
];

// ─── Game state context ──────────────────────────────────────────
const GameCtx = React.createContext(null);
function useGame() { return React.useContext(GameCtx); }

function GameProvider({ children }) {
  const [inventory, setInventory] = React.useState(INITIAL_INVENTORY);
  const [elevage, setElevage] = React.useState(INITIAL_ELEVAGE);
  const [trapBait, setTrapBait] = React.useState('oran'); // berry id used by deployed trap
  const [trapBall, setTrapBall] = React.useState('super');

  // helpers
  function addRes(id, delta) {
    setInventory(inv => ({
      ...inv,
      resources: inv.resources.map(r => r.id === id ? { ...r, count: Math.max(0, r.count + delta) } : r),
    }));
  }
  function addBall(id, delta) {
    setInventory(inv => ({
      ...inv,
      balls: inv.balls.map(b => b.id === id ? { ...b, count: Math.max(0, b.count + delta) } : b),
    }));
  }
  function getRes(id) {
    const r = inventory.resources.find(x => x.id === id);
    return r ? r.count : 0;
  }
  function getBall(id) {
    const b = inventory.balls.find(x => x.id === id);
    return b ? b.count : 0;
  }

  // élevage actions
  function feedAll() {
    setElevage(list => list.map(e => {
      if (getRes('oran') <= 0) return e;
      addRes('oran', -1);
      return { ...e, faim: Math.min(1, e.faim + .35), bonheur: Math.min(1, e.bonheur + .04) };
    }));
  }
  function waterAll() {
    setElevage(list => list.map(e => {
      if (getRes('eau') <= 0) return e;
      addRes('eau', -1);
      return { ...e, soif: Math.min(1, e.soif + .4), sante: Math.min(1, e.sante + .03) };
    }));
  }
  function feedOne(idx) {
    if (getRes('oran') <= 0) return;
    addRes('oran', -1);
    setElevage(list => list.map((e,i) => i===idx ? { ...e, faim: Math.min(1, e.faim + .45), bonheur: Math.min(1, e.bonheur + .06) } : e));
  }
  function waterOne(idx) {
    if (getRes('eau') <= 0) return;
    addRes('eau', -1);
    setElevage(list => list.map((e,i) => i===idx ? { ...e, soif: Math.min(1, e.soif + .5), sante: Math.min(1, e.sante + .04) } : e));
  }

  // craft action — consumes materials, gives output
  function craft(recipe) {
    // verify
    for (const [id, n] of recipe.mat) if (getRes(id) < n) return false;
    // consume
    for (const [id, n] of recipe.mat) addRes(id, -n);
    // produce
    if (recipe.cat === 'ball') addBall(recipe.out, recipe.q);
    else addRes(recipe.out, recipe.q);
    return true;
  }

  const value = {
    inventory, elevage, trapBait, trapBall,
    setTrapBait, setTrapBall,
    addRes, addBall, getRes, getBall,
    feedAll, waterAll, feedOne, waterOne, craft,
  };
  return <GameCtx.Provider value={value}>{children}</GameCtx.Provider>;
}


// Recipes
const RECIPES = [
  { cat:'bait',  name:'Baie Oran',    out:'oran',   q:1, mat:[['poudre',1],['eau',1]],   time:'30s', stock:14 },
  { cat:'bait',  name:'Baie Sitrus',  out:'sitrus', q:1, mat:[['oran',2],['poudre',1]],  time:'1m',  stock:6  },
  { cat:'bait',  name:'Appât doux',   out:'sweet',  q:3, mat:[['oran',2],['eau',1]],     time:'2m',  stock:0  },
  { cat:'ball',  name:'Super Ball',   out:'super',  q:1, mat:[['pierre',2],['poudre',1]],time:'5m',  stock:5  },
  { cat:'ball',  name:'Hyper Ball',   out:'hyper',  q:1, mat:[['pierre',3],['ecaille',1]],time:'10m', stock:2  },
  { cat:'ball',  name:'Nuit Ball',    out:'nuit',   q:1, mat:[['pierre',2],['poudre',2]],time:'15m', stock:3, locked:false },
  { cat:'ball',  name:'Chrono Ball',  out:'chrono', q:1, mat:[['pierre',2],['ecaille',2]],time:'20m', stock:1, locked:true, req:'Tech: horlogerie' },
  { cat:'house', name:'Abreuvoir+',   out:'wat2',   q:1, mat:[['pierre',4],['eau',6]],   time:'30m', stock:0, locked:false },
  { cat:'house', name:'Enclos élargi',out:'pen2',   q:1, mat:[['pierre',8],['ecaille',3]],time:'1h',  stock:0, locked:true, req:'Niv. 8' },
];

// Tech tree
const TECH = {
  nodes: [
    { id:'root',   x:50, y:50, branch:'root',   name:'Centre',          desc:'Votre dressage initial.',                cost:0,  state:'on' },
    // exploration (top-left)
    { id:'ex1',    x:30, y:25, branch:'explor', name:'Œil de cartographe',desc:'+1 slot de piège.',                     cost:2,  state:'on',     req:'root' },
    { id:'ex2',    x:14, y:14, branch:'explor', name:'Boussole',        desc:'Débloque le Marécage.',                  cost:3,  state:'avail', req:'ex1' },
    { id:'ex3',    x:18, y:36, branch:'explor', name:'Sentier sûr',     desc:'Confiance −10 % plus lente.',            cost:3,  state:'lock',  req:'ex1' },
    // élevage (top-right)
    { id:'br1',    x:70, y:25, branch:'breed',  name:'Mangeoire',       desc:'Faim baisse 20 % moins vite.',           cost:2,  state:'on',     req:'root' },
    { id:'br2',    x:86, y:14, branch:'breed',  name:'Source pure',     desc:'Soif baisse 25 % moins vite.',           cost:2,  state:'avail', req:'br1' },
    { id:'br3',    x:82, y:38, branch:'breed',  name:'Couvée',          desc:'Œufs débloqués.',                       cost:5,  state:'lock',  req:'br1' },
    // craft (bottom-right)
    { id:'cr1',    x:70, y:75, branch:'craft',  name:'Mortier',         desc:'-15 % matériaux pour appâts.',           cost:2,  state:'on',    req:'root' },
    { id:'cr2',    x:86, y:86, branch:'craft',  name:'Forge légère',    desc:'Hyper Ball déverrouillée.',              cost:4,  state:'avail',req:'cr1' },
    { id:'cr3',    x:82, y:62, branch:'craft',  name:'Horlogerie',      desc:'Chrono Ball déverrouillée.',            cost:6,  state:'lock', req:'cr1' },
    // capture (bottom-left)
    { id:'ca1',    x:30, y:75, branch:'capt',   name:'Souffle calme',   desc:'+5 % taux de base.',                     cost:3,  state:'avail',req:'root' },
    { id:'ca2',    x:14, y:86, branch:'capt',   name:'Œil nocturne',    desc:'Nuit Ball ×3.5 la nuit.',                cost:4,  state:'lock', req:'ca1' },
    { id:'ca3',    x:18, y:62, branch:'capt',   name:'Patience',        desc:'Chrono Ball : +0.15 / min.',             cost:4,  state:'lock', req:'ca1' },
  ],
  edges: [['root','ex1'],['ex1','ex2'],['ex1','ex3'],
          ['root','br1'],['br1','br2'],['br1','br3'],
          ['root','cr1'],['cr1','cr2'],['cr1','cr3'],
          ['root','ca1'],['ca1','ca2'],['ca1','ca3']],
};
const BRANCH_COLOR = { root:T.ink, explor:'#5a7fb0', breed:'#6a9b5a', craft:'#d49a3a', capt:'#c96442' };
const BRANCH_LABEL = { explor:'🗺️ Exploration', breed:'🧬 Élevage', craft:'⚗️ Craft', capt:'🔮 Capture' };

// ─── Atomic UI ───────────────────────────────────────────────────
function PokeSprite({ id, size=120, silhouette=false, style }) {
  const [src, setSrc] = React.useState(sprite(id));
  return (
    <img
      src={src}
      onError={() => setSrc(spriteHome(id))}
      alt=""
      width={size} height={size}
      className={silhouette ? 'silhouette' : ''}
      style={{ display:'block', imageRendering:'auto', userSelect:'none', ...style }}
      draggable={false}
    />
  );
}
function TypeChip({ t }) {
  return <span className="typeChip" style={{ background: tColor(t) }}>{TYPE_FR[t] || t}</span>;
}
function WeatherIcon({ w, size=14 }) {
  const map = { sun:'☀', moon:'☾', rain:'☂', mist:'≋', storm:'⚡' };
  return <span style={{ fontSize:size, lineHeight:1 }}>{map[w] || '·'}</span>;
}
function TimeIcon({ hour, size=14 }) {
  const day = hour >= 6 && hour < 19;
  return <span style={{ fontSize:size, lineHeight:1 }}>{day ? '☀' : '☾'}</span>;
}
function Gauge({ value, kind }) {
  const k = kind || (value < .25 ? 'crit' : value < .5 ? 'warn' : 'ok');
  return (
    <div className={`gauge ${k}`}>
      <i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}
function fmtCountdown(s) {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s/60)}m ${s%60}s`;
  return `${Math.floor(s/3600)}h ${Math.floor((s%3600)/60)}m`;
}

// ─── App shell ───────────────────────────────────────────────────
function Shell({ trainer, route, setRoute, children, onLogout, ballCount, dexCount }) {
  const NAV = [
    { id:'biomes', label:'Biomes',    icon:'🗺️' },
    { id:'elevage',label:'Élevage',   icon:'🧬' },
    { id:'craft',  label:'Atelier',   icon:'⚗️' },
    { id:'tech',   label:'Tech',      icon:'🔮' },
  ];
  return (
    <div className="app">
      <header style={{
        display:'flex', alignItems:'center', gap:14, padding:'12px 22px',
        borderBottom:`1px solid ${T.line}`, background:T.panel, flex:'none',
      }}>
        <div className="row" style={{ gap:10 }}>
          <div style={{ width:30, height:30, borderRadius:8, background:T.ink, color:T.bg,
            display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontFamily:T.display }}>P</div>
          <div className="display" style={{ fontSize:16 }}>Pokénclos</div>
          <span className="pill" style={{ marginLeft:6 }}>idle · sans combat</span>
        </div>
        <nav className="row" style={{ marginLeft:24, gap:2 }}>
          {NAV.map(n => (
            <button key={n.id} className="btn ghost"
              onClick={() => setRoute({ name:n.id })}
              style={{
                padding:'7px 12px', fontWeight:500,
                background: route.name === n.id || (n.id==='biomes' && route.name==='biome') || (n.id==='biomes' && route.name==='capture') ? T.line : 'transparent',
              }}>
              <span style={{ marginRight:4 }}>{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
        <div style={{ flex:1 }} />
        <div className="row" style={{ gap:14, color:T.ink2, fontSize:13 }}>
          <span className="row" style={{ gap:4 }}><span>📕</span><b className="tab-num" style={{ color:T.ink }}>{dexCount}</b><span style={{ color:T.ink3 }}>/151</span></span>
          <span className="row" style={{ gap:4 }}><span>⚪</span><b className="tab-num" style={{ color:T.ink }}>{ballCount}</b></span>
          <span className="row" style={{ gap:4 }}><span>✦</span><b className="tab-num" style={{ color:T.ink }}>4</b><span style={{ color:T.ink3 }}>pts</span></span>
        </div>
        <div className="row" style={{ gap:8, paddingLeft:14, borderLeft:`1px solid ${T.line}` }}>
          <PokeSprite id={trainer.starter} size={28} />
          <div>
            <div style={{ fontSize:13, fontWeight:600, lineHeight:1 }}>{trainer.name}</div>
            <div style={{ fontSize:11, color:T.ink3 }}>Niv. 7 · Dresseur</div>
          </div>
          <button className="btn ghost" style={{ padding:'5px 8px', marginLeft:6 }} onClick={onLogout} title="Se déconnecter">↩</button>
        </div>
      </header>
      <main style={{ flex:1, minHeight:0, overflow:'auto' }} className="scrolly">
        {children}
      </main>
    </div>
  );
}

// ─── 1 · Login ───────────────────────────────────────────────────
function ScreenLogin({ onLogin }) {
  const [name, setName] = React.useState('');
  // pick 3 random starters
  const choices = React.useMemo(() => {
    const pool = [...STARTER_POOL].sort(() => Math.random() - .5).slice(0, 3);
    return pool.map(id => POKEDEX.find(p => p.id === id) || { id, name:`#${id}`, types:['normal'] });
  }, []);
  const [picked, setPicked] = React.useState(choices[0].id);

  return (
    <div style={{ minHeight:'100%', display:'flex', alignItems:'center', justifyContent:'center', padding:'60px 24px' }}>
      <div style={{ width:'min(620px, 100%)', textAlign:'center' }}>
        <div className="display" style={{ fontSize:14, color:T.ink3, letterSpacing:'.18em', textTransform:'uppercase' }}>Pokénclos</div>
        <h1 className="display" style={{ fontSize:40, margin:'8px 0 6px', lineHeight:1.05 }}>Bienvenue, dresseur.</h1>
        <p style={{ color:T.ink2, fontSize:15, margin:'0 0 28px' }}>
          Posez des pièges. Élevez vos Pokémon. Aucun combat — tout est dans la patience.
        </p>

        <div className="card" style={{ padding:28, textAlign:'left' }}>
          <div className="label" style={{ marginBottom:6 }}>Nom du dresseur</div>
          <input className="input" placeholder="Ex. Erika" value={name} onChange={e => setName(e.target.value)} />

          <div className="label" style={{ margin:'22px 0 10px' }}>Choisissez votre Pokémon de départ</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
            {choices.map(c => {
              const sel = picked === c.id;
              return (
                <button key={c.id}
                  onClick={() => setPicked(c.id)}
                  className="card"
                  style={{
                    padding:14, border:`2px solid ${sel ? T.ink : T.line}`,
                    background: sel ? T.bg : T.panel, cursor:'pointer', textAlign:'center',
                    transition:'border-color .15s, background .15s',
                  }}>
                  <div style={{ display:'flex', justifyContent:'center' }}>
                    <PokeSprite id={c.id} size={96} />
                  </div>
                  <div className="display" style={{ fontSize:18, marginTop:4 }}>{c.name}</div>
                  <div className="row" style={{ justifyContent:'center', gap:5, marginTop:6 }}>
                    {c.types.map(t => <TypeChip key={t} t={t} />)}
                  </div>
                </button>
              );
            })}
          </div>

          <button className="btn primary" disabled={!name.trim()}
            onClick={() => onLogin({ name: name.trim(), starter: picked })}
            style={{ marginTop:22, width:'100%', padding:'13px 16px', fontSize:15 }}>
            Commencer l'aventure  →
          </button>
        </div>

        <div style={{ color:T.ink3, fontSize:12, marginTop:16 }}>Profil sauvegardé localement · aucun compte requis</div>
      </div>
    </div>
  );
}

function ScreenWelcomeBack({ trainer, onResume, onReset }) {
  const sp = POKEDEX.find(p => p.id === trainer.starter) || { name:'?', types:[] };
  return (
    <div style={{ minHeight:'100%', display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div className="card" style={{ padding:36, textAlign:'center', width:'min(440px, 92%)' }}>
        <PokeSprite id={trainer.starter} size={140} style={{ margin:'0 auto' }} />
        <div className="display" style={{ fontSize:13, color:T.ink3, letterSpacing:'.16em', textTransform:'uppercase' }}>Bon retour</div>
        <h2 className="display" style={{ fontSize:28, margin:'4px 0 4px' }}>{trainer.name} !</h2>
        <div style={{ color:T.ink2, fontSize:13 }}>Votre {sp.name} vous attend.</div>
        <div className="row" style={{ justifyContent:'center', gap:8, marginTop:18 }}>
          <button className="btn primary" onClick={onResume} style={{ padding:'12px 22px', whiteSpace:'nowrap' }}>Reprendre →</button>
          <button className="btn ghost" onClick={onReset}>Recommencer</button>
        </div>
      </div>
    </div>
  );
}

// ─── 2 · Biome list ──────────────────────────────────────────────
function ScreenBiomes({ go }) {
  return (
    <div style={{ padding:'30px 36px', maxWidth:1280, margin:'0 auto' }}>
      <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', marginBottom:20 }}>
        <div>
          <div className="label">Carte du monde</div>
          <h1 className="display" style={{ fontSize:32, margin:'4px 0 2px' }}>Choisir un biome</h1>
          <div style={{ color:T.ink2 }}>Chaque biome a son heure, sa météo et sa confiance.</div>
        </div>
        <div className="row" style={{ gap:6 }}>
          <span className="pill"><span>⏱</span> 3 pièges actifs</span>
          <span className="pill"><span>📕</span> 7 / 151 vus</span>
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:18 }}>
        {BIOMES.map(b => {
          const trustClass = b.trust < 40 ? 'crit' : b.trust < 65 ? 'warn' : 'ok';
          return (
            <button key={b.id} className="card"
              disabled={b.locked}
              onClick={() => !b.locked && go({ name:'biome', id:b.id })}
              style={{
                padding:0, textAlign:'left', cursor: b.locked ? 'not-allowed' : 'pointer',
                opacity: b.locked ? .55 : 1, overflow:'hidden', border:`1px solid ${T.line}`,
                background:T.panel, position:'relative',
              }}>
              <div style={{ height:96, background:`linear-gradient(135deg, ${biomeBg(b)} 0%, ${biomeBg(b, true)} 100%)`, position:'relative' }}>
                <div style={{ position:'absolute', inset:0, opacity:.16 }} className="grid-bg" />
                <div className="row" style={{ position:'absolute', top:10, left:12, gap:8, color:'#fff', textShadow:'0 1px 2px rgba(0,0,0,.25)' }}>
                  <TimeIcon hour={b.hour} size={15} />
                  <span className="tab-num" style={{ fontSize:13, fontWeight:600 }}>{String(b.hour).padStart(2,'0')}:00</span>
                  <span style={{ opacity:.6 }}>·</span>
                  <WeatherIcon w={b.weather} size={15} />
                </div>
                {b.locked && (
                  <div style={{ position:'absolute', right:12, top:10 }} className="pill solid">🔒 {b.req}</div>
                )}
              </div>

              <div style={{ padding:'14px 16px 16px' }}>
                <div className="row" style={{ justifyContent:'space-between', alignItems:'baseline' }}>
                  <div className="display" style={{ fontSize:18 }}>{b.name}</div>
                  {!b.locked && <span className="tab-num" style={{ fontSize:12, color:T.ink3 }}>{(b.dexFound||[]).length}/{b.dex.length} vus</span>}
                </div>

                <div style={{ marginTop:10 }}>
                  <div className="row" style={{ justifyContent:'space-between', marginBottom:4 }}>
                    <span className="label">Confiance</span>
                    <span className="tab-num" style={{ fontSize:12, color:T.ink2 }}>{b.trust}%</span>
                  </div>
                  <Gauge value={b.trust/100} kind={trustClass} />
                </div>

                <div style={{ display:'flex', gap:6, marginTop:12, alignItems:'center', minHeight:48 }}>
                  {b.dex.map(id => {
                    const found = (b.dexFound||[]).includes(id);
                    return (
                      <div key={id} style={{
                        width:40, height:40, borderRadius:8, background:T.bg,
                        border:`1px solid ${T.line}`, display:'flex', alignItems:'center', justifyContent:'center',
                      }}>
                        <PokeSprite id={id} size={36} silhouette={!found} />
                      </div>
                    );
                  })}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
function biomeBg(b, alt=false) {
  // soft pastel per biome
  const m = {
    foret:    ['#a8c8a4','#7ea089'],
    plaine:   ['#e6d2a8','#c8a878'],
    caverne:  ['#6e7383','#4a4e5e'],
    marecage: ['#8a9b8e','#5e6b66'],
    ruines:   ['#8a7a8a','#5a4e5a'],
    volcan:   ['#d4895a','#a85e3a'],
  };
  return (m[b.id] || ['#9b9684','#6e6b62'])[alt ? 1 : 0];
}

// ─── 3 · Inside biome ────────────────────────────────────────────
function ScreenBiome({ biomeId, go, back }) {
  const { trapBait, trapBall, inventory, setTrapBait, setTrapBall } = useGame();
  const b = BIOMES.find(x => x.id === biomeId);
  const [spawns, setSpawns] = React.useState(() => seedSpawns(b));

  // periodically rotate spawns
  React.useEffect(() => {
    const t = setInterval(() => {
      setSpawns(prev => {
        const drop = Math.random() < .55 && prev.length > 1
          ? prev.slice(1) : prev;
        if (drop.length < 4 && Math.random() < .8) {
          const cand = b.dex[Math.floor(Math.random()*b.dex.length)];
          const found = (b.dexFound || []).includes(cand);
          const sp = POKEDEX.find(p => p.id === cand) || { id:cand, name:'???', types:['normal'] };
          return [...drop, {
            ...sp, found, key: Date.now()+Math.random(),
            x: 10 + Math.random()*78, y: 14 + Math.random()*60,
          }];
        }
        return drop;
      });
    }, 2400);
    return () => clearInterval(t);
  }, [biomeId]);

  const [trapLeft, setTrapLeft] = React.useState(842);
  React.useEffect(() => {
    const t = setInterval(() => setTrapLeft(s => Math.max(0, s-1)), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div style={{ padding:'24px 36px', maxWidth:1280, margin:'0 auto' }}>
      <div className="row" style={{ marginBottom:14, gap:10 }}>
        <button className="btn ghost" onClick={back} style={{ whiteSpace:'nowrap' }}>← Biomes</button>
        <div style={{ flex:1 }} />
        <span className="pill"><TimeIcon hour={b.hour} /> {String(b.hour).padStart(2,'0')}:00</span>
        <span className="pill"><WeatherIcon w={b.weather} /> {weatherFR(b.weather)}</span>
        <span className="pill">Confiance {b.trust}%</span>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 280px', gap:18 }}>
        {/* Field */}
        <div className="card" style={{
          padding:0, position:'relative', overflow:'hidden', minHeight:520, height:'calc(100vh - 220px)',
          background:`linear-gradient(180deg, ${biomeBg(b)}33 0%, ${biomeBg(b,true)}55 100%)`,
        }}>
          <div className="grid-bg" style={{ position:'absolute', inset:0, opacity:.4 }} />

          {/* biome title overlay */}
          <div style={{ position:'absolute', top:18, left:22 }}>
            <div className="label" style={{ color:T.ink2 }}>Biome</div>
            <div className="display" style={{ fontSize:26 }}>{b.name}</div>
          </div>

          {/* spawns */}
          {spawns.map(s => (
            <button key={s.key}
              onClick={() => go({ name:'capture', biomeId, target:s.id })}
              style={{
                position:'absolute', left:`${s.x}%`, top:`${s.y}%`, transform:'translate(-50%,-50%)',
                background:'transparent', border:'none', cursor:'pointer', padding:6, borderRadius:14,
                transition:'background .15s', whiteSpace:'nowrap',
              }}
              onMouseEnter={e => e.currentTarget.style.background=T.line}
              onMouseLeave={e => e.currentTarget.style.background='transparent'}>
              <PokeSprite id={s.id} size={92} silhouette={!s.found} />
              <div style={{ textAlign:'center', marginTop:-4 }}>
                <div className="display" style={{ fontSize:13 }}>{s.found ? s.name : '???'}</div>
                <div className="row" style={{ justifyContent:'center', gap:4, marginTop:3 }}>
                  {s.found && s.types.map(t => <TypeChip key={t} t={t} />)}
                  {!s.found && <span className="pill" style={{ fontSize:10, padding:'1px 7px' }}>non vu</span>}
                </div>
              </div>
            </button>
          ))}

          {/* trap pin */}
          <div style={{ position:'absolute', left:'50%', bottom:24, transform:'translateX(-50%)' }}>
            <div className="card" style={{ padding:'9px 14px', display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:18, height:18, borderRadius:'50%',
                background:`linear-gradient(180deg, #fff 50%, ${T.red} 50%)`,
                border:`1px solid ${T.ink}`, position:'relative' }}>
                <div style={{ position:'absolute', left:'50%', top:'50%', transform:'translate(-50%,-50%)',
                  width:5, height:5, borderRadius:'50%', background:'#fff', border:`1px solid ${T.ink}` }} />
              </div>
              <div style={{ fontSize:13, lineHeight:1.2 }}>
                <div style={{ fontWeight:600 }}>Piège · Super Ball + Baie Oran</div>
                <div className="tab-num" style={{ color:T.ink3, fontSize:11 }}>reste {fmtCountdown(trapLeft)}</div>
              </div>
              <button className="btn ghost" style={{ padding:'4px 8px', fontSize:12 }}>Modifier</button>
            </div>
          </div>
        </div>

        {/* Side */}
        <aside style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div className="card" style={{ padding:14 }}>
            <div className="label" style={{ marginBottom:8 }}>Apparitions récentes</div>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {spawns.slice(0,4).map(s => (
                <div key={s.key+'mini'} className="row" style={{ gap:10, padding:'4px 0', borderBottom:`1px solid ${T.line}` }}>
                  <PokeSprite id={s.id} size={32} silhouette={!s.found} />
                  <div style={{ flex:1, fontSize:13 }}>{s.found ? s.name : '???'}</div>
                  <button className="btn" style={{ padding:'4px 10px', fontSize:12 }} onClick={() => go({ name:'capture', biomeId, target:s.id })}>Capturer</button>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding:14 }}>
            <div className="label" style={{ marginBottom:8 }}>Conseils</div>
            <ul style={{ margin:0, padding:'0 0 0 18px', color:T.ink2, fontSize:13, lineHeight:1.55 }}>
              <li>Confiance basse ? Évitez le surcroît.</li>
              <li>{b.weather === 'rain' ? 'Pluie : Pokémon Eau plus actifs.' : b.weather === 'mist' ? 'Brume : raretés ↑.' : 'Météo claire : tous types.'}</li>
              <li>{b.hour < 6 || b.hour >= 19 ? 'Nuit : Nuit Ball ×3.0.' : 'Jour : Pokéballs classiques.'}</li>
            </ul>
          </div>

          <div className="card" style={{ padding:14, background:T.bg, border:`1px dashed ${T.line2}` }}>
            <div className="label" style={{ marginBottom:6 }}>Codex du biome</div>
            <div className="row" style={{ flexWrap:'wrap', gap:6 }}>
              {b.dex.map(id => {
                const found = (b.dexFound||[]).includes(id);
                return <PokeSprite key={id} id={id} size={28} silhouette={!found} />;
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
function seedSpawns(b) {
  const ids = b.dex.slice(0, 3);
  return ids.map((id, i) => {
    const sp = POKEDEX.find(p => p.id === id) || { id, name:'???', types:['normal'] };
    return { ...sp, found:(b.dexFound||[]).includes(id), key:i, x: 22 + i*26, y: 30 + (i%2)*22 };
  });
}
function weatherFR(w){return {sun:'Ciel clair',rain:'Pluie',mist:'Brume',storm:'Tempête',moon:'Nuit'}[w]||w;}

// ─── 4 · Capture ─────────────────────────────────────────────────
function ScreenCapture({ biomeId, target, back, onCaptured }) {
  const { inventory, trapBait, trapBall, addBall, addRes } = useGame();
  const b = BIOMES.find(x => x.id === biomeId);
  const sp = POKEDEX.find(p => p.id === target) || { id:target, name:'???', types:['normal'], stats:{hp:0,atk:0,def:0}, capture:45 };
  const [ball, setBall] = React.useState('poke');
  const [bait, setBait] = React.useState('oran');
  const [waited, setWaited] = React.useState(0);
  const [result, setResult] = React.useState(null);

  const BERRIES = [
    { id:null,     name:'Aucun',       icon:'∅', mult:1.0, hint:'pas d\'appât' },
    { id:'oran',   name:'Baie Oran',   icon:'🍒', mult:1.4, hint:'standard' },
    { id:'sitrus', name:'Baie Sitrus', icon:'🍋', mult:1.8, hint:'puissante' },
  ];
  const baitMeta = BERRIES.find(x => x.id === bait) || BERRIES[0];
  const baitInv = bait ? inventory.resources.find(x => x.id === bait) : null;
  const baitOut = bait && (!baitInv || baitInv.count === 0);
  React.useEffect(() => { const t = setInterval(() => setWaited(s=>s+1), 1000); return () => clearInterval(t); }, []);

  const isNight = b.hour < 6 || b.hour >= 19;

  function effMult(b) {
    const ball = inventory.balls.find(x => x.id === b);
    if (!ball) return 1;
    if (ball.id === 'nuit') return isNight ? 3.0 : 1.0;
    if (ball.id === 'chrono') return 1.0 + 0.1 * Math.floor(waited/30); // +0.1 / 30s for demo
    return ball.mult;
  }
  function rate(ballId) {
    const base = sp.capture / 255; // 0..1
    const trust = b.trust / 100;
    const baitBonus = baitMeta.mult;
    const m = effMult(ballId);
    return Math.min(.99, base * m * baitBonus * (.6 + .4*trust));
  }
  const r = rate(ball);
  const pct = Math.round(r*100);
  const tone = pct > 60 ? 'ok' : pct > 35 ? 'warn' : 'crit';
  const toneColor = tone === 'ok' ? T.green : tone === 'warn' ? T.amber : T.red;
  const rarityLabel = sp.capture > 200 ? 'Commun' : sp.capture > 100 ? 'Peu commun' : sp.capture > 60 ? 'Rare' : 'Très rare';

  return (
    <div style={{ padding:'24px 36px', maxWidth:1280, margin:'0 auto' }}>
      <div className="row" style={{ marginBottom:10 }}>
        <button className="btn ghost" onClick={back} style={{ whiteSpace:'nowrap' }}>← {b.name}</button>
      </div>

      {/* Pokémon stage */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 360px', gap:24 }}>
        <div className="card" style={{ position:'relative', minHeight:460, padding:28, overflow:'hidden',
          background:`radial-gradient(ellipse at 50% 70%, ${biomeBg(b)}33, transparent 60%), ${T.panel}` }}>
          <div className="grid-bg" style={{ position:'absolute', inset:0, opacity:.25 }} />
          <div style={{ position:'relative', display:'flex', alignItems:'center', justifyContent:'center', height:'100%' }}>
            <div style={{ textAlign:'center' }}>
              <PokeSprite id={sp.id} size={260} silhouette={!sp.found && false} />
              <div className="display" style={{ fontSize:34, marginTop:6 }}>{sp.name}</div>
              <div className="row" style={{ justifyContent:'center', gap:6, marginTop:8 }}>
                {sp.types.map(t => <TypeChip key={t} t={t} />)}
                <span className="pill">{rarityLabel}</span>
              </div>
              <div className="row" style={{ justifyContent:'center', gap:14, marginTop:14, color:T.ink2, fontSize:13 }}>
                <span>HP <b className="tab-num" style={{ color:T.ink }}>{sp.stats.hp}</b></span>
                <span>ATK <b className="tab-num" style={{ color:T.ink }}>{sp.stats.atk}</b></span>
                <span>DEF <b className="tab-num" style={{ color:T.ink }}>{sp.stats.def}</b></span>
              </div>
            </div>
          </div>

          {result && (
            <div className="fadein" style={{
              position:'absolute', inset:0, background:'rgba(28,26,22,.6)', backdropFilter:'blur(2px)',
              display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', textAlign:'center', padding:30,
            }}>
              <div>
                <div className="display" style={{ fontSize:48 }}>{result === 'success' ? 'Capturé !' : 'Évadé...'}</div>
                <div style={{ marginTop:8, opacity:.85 }}>
                  {result === 'success' ? `${sp.name} a rejoint votre élevage.` : 'Réessayez avec une meilleure ball.'}
                </div>
                <div className="row" style={{ justifyContent:'center', gap:8, marginTop:18 }}>
                  <button className="btn primary" onClick={() => result === 'success' ? onCaptured() : setResult(null)}>
                    {result === 'success' ? 'Aller à l\'élevage' : 'Continuer'}
                  </button>
                  <button className="btn" onClick={back}>Retour au biome</button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Selector */}
        <aside style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div className="card" style={{ padding:16 }}>
            <div className="label" style={{ marginBottom:10 }}>Conditions</div>
            <div className="row" style={{ gap:6, flexWrap:'wrap' }}>
              <span className="pill"><TimeIcon hour={b.hour} /> {isNight ? 'Nuit' : 'Jour'}</span>
              <span className="pill"><WeatherIcon w={b.weather} /> {weatherFR(b.weather)}</span>
              <span className="pill">Confiance {b.trust}%</span>
              <span className="pill">+ {baitMeta.name} ×{baitMeta.mult.toFixed(1)}</span>
            </div>
          </div>

          <div className="card" style={{ padding:16 }}>
            <div className="label" style={{ marginBottom:10 }}>Choisir une baie</div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:6 }}>
              {BERRIES.map(berry => {
                const inv = berry.id ? inventory.resources.find(x => x.id === berry.id) : null;
                const cnt = inv ? inv.count : (berry.id ? 0 : '∞');
                const sel = bait === berry.id;
                const dis = berry.id && (!inv || inv.count === 0);
                return (
                  <button key={String(berry.id)} disabled={dis} onClick={() => setBait(berry.id)}
                    className="card" style={{
                      padding:'8px 6px', cursor:dis?'not-allowed':'pointer', opacity:dis?.4:1,
                      border:`2px solid ${sel ? T.ink : T.line}`, background:T.panel, textAlign:'center',
                    }}>
                    <div style={{ fontSize:18, lineHeight:1 }}>{berry.icon}</div>
                    <div style={{ fontSize:11, fontWeight:600, marginTop:3 }}>{berry.name}</div>
                    <div className="row" style={{ justifyContent:'center', gap:5, marginTop:3 }}>
                      <span className="tab-num" style={{ fontSize:10, color:T.ink3 }}>×{berry.mult.toFixed(1)}</span>
                      <span className="tab-num" style={{ fontSize:10, color:T.ink3 }}>· {cnt}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize:11, color:T.ink3, marginTop:8 }}>{baitMeta.hint} · {bait ? 'consommée au lancer' : 'aucun bonus'}</div>
          </div>

          <div className="card" style={{ padding:16 }}>
            <div className="row" style={{ justifyContent:'space-between', marginBottom:12 }}>
              <div className="label">Choisir une Ball</div>
              <div className="tab-num" style={{ fontSize:11, color:T.ink3 }}>attente {waited}s</div>
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {inventory.balls.map(b2 => {
                const r2 = rate(b2.id);
                const pct2 = Math.round(r2*100);
                const tone2 = pct2 > 60 ? 'ok' : pct2 > 35 ? 'warn' : 'crit';
                const c2 = tone2 === 'ok' ? T.green : tone2 === 'warn' ? T.amber : T.red;
                const sel = ball === b2.id;
                const out = b2.count === 0;
                const m = effMult(b2.id);
                return (
                  <button key={b2.id} className="card" disabled={out}
                    onClick={() => setBall(b2.id)}
                    style={{
                      padding:'10px 12px', textAlign:'left', cursor:out?'not-allowed':'pointer',
                      border:`2px solid ${sel ? T.ink : T.line}`, background:T.panel, opacity: out ? .45 : 1,
                    }}>
                    <div className="row" style={{ gap:10 }}>
                      <BallIcon color={b2.color} size={26} />
                      <div style={{ flex:1, minWidth:0 }}>
                        <div className="row" style={{ justifyContent:'space-between' }}>
                          <div style={{ fontWeight:600, fontSize:14 }}>{b2.name}</div>
                          <div className="tab-num" style={{ fontSize:12, color:T.ink3 }}>×{m === 1 || m % 1 === 0 ? m.toFixed(1) : m.toFixed(2)}</div>
                        </div>
                        <div className="row" style={{ justifyContent:'space-between', marginTop:5 }}>
                          <div style={{ flex:1, marginRight:10 }}>
                            <Gauge value={r2} kind={tone2} />
                          </div>
                          <div className="tab-num" style={{ fontSize:13, color:c2, fontWeight:600 }}>{pct2}%</div>
                        </div>
                        <div className="row" style={{ justifyContent:'space-between', marginTop:4 }}>
                          <span style={{ fontSize:11, color:T.ink3 }}>{b2.note || ''}</span>
                          <span className="tab-num" style={{ fontSize:11, color:T.ink3 }}>×{b2.count} en stock</span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="row" style={{ gap:8 }}>
            <button className="btn ghost" onClick={back} style={{ flex:1 }}>Laisser partir</button>
            <button className="btn accent" onClick={() => {
              const success = Math.random() < r;
              if (addBall) addBall(ball, -1);
              if (bait && addRes) addRes(bait, -1);
              setResult(success ? 'success' : 'fail');
            }} style={{ flex:2 }}>
              Lancer {inventory.balls.find(x=>x.id===ball).name}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
function BallIcon({ color='#c45a4a', size=26 }) {
  return (
    <div style={{
      width:size, height:size, borderRadius:'50%', flex:'none',
      background:`linear-gradient(180deg, #fff 0 50%, ${color} 50% 100%)`,
      border:`1.5px solid ${T.ink}`, position:'relative',
    }}>
      <div style={{ position:'absolute', left:0, right:0, top:`calc(50% - 1px)`, height:1.5, background:T.ink }} />
      <div style={{ position:'absolute', left:'50%', top:'50%', transform:'translate(-50%,-50%)',
        width:size*0.32, height:size*0.32, borderRadius:'50%', background:'#fff', border:`1.5px solid ${T.ink}` }} />
    </div>
  );
}

// ─── 5 · Élevage ────────────────────────────────────────────────
function ScreenElevage() {
  const { elevage, feedAll, waterAll, feedOne, waterOne, getRes } = useGame();
  const list = elevage.map(e => ({ ...e, sp: POKEDEX.find(p => p.id === e.id) || { name:'?', types:['normal'] } }));
  const oranLeft = getRes('oran');
  const eauLeft = getRes('eau');
  return (
    <div style={{ padding:'30px 36px', maxWidth:1280, margin:'0 auto' }}>
      <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', marginBottom:18 }}>
        <div>
          <div className="label">Enclos</div>
          <h1 className="display" style={{ fontSize:32, margin:'4px 0 2px' }}>Élevage · {list.length}/12</h1>
          <div style={{ color:T.ink2 }}>Nourrir · abreuver · récolter.</div>
        </div>
        <div className="row" style={{ gap:6 }}>
          <button className="btn" onClick={feedAll} disabled={oranLeft===0}>🌿 Nourrir tout <span className="tab-num" style={{ marginLeft:6, color:T.ink3, fontSize:11 }}>×{oranLeft}</span></button>
          <button className="btn" onClick={waterAll} disabled={eauLeft===0}>💧 Abreuver tout <span className="tab-num" style={{ marginLeft:6, color:T.ink3, fontSize:11 }}>×{eauLeft}</span></button>
          <button className="btn primary">+ Étendre l'enclos</button>
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(4, 1fr)', gap:14 }}>
        {list.map((e, i) => {
          const critical = e.faim < .15 || e.soif < .15 || e.sante < .35;
          return (
            <div key={i} className="card" style={{ padding:14, position:'relative', borderColor: critical ? T.red+'66' : T.line }}>
              {critical && (
                <span className="pill pulse" style={{
                  position:'absolute', right:12, top:12, background:T.red, color:'#fff', fontSize:10,
                }}>! urgent</span>
              )}

              <div className="row" style={{ gap:10 }}>
                <div style={{ width:64, height:64, borderRadius:12, background:T.bg, border:`1px solid ${T.line}`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <PokeSprite id={e.id} size={56} />
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div className="display" style={{ fontSize:17, lineHeight:1 }}>{e.nick}</div>
                  <div style={{ fontSize:11, color:T.ink3, marginBottom:5 }}>{e.sp.name}</div>
                  <div className="row" style={{ gap:4, flexWrap:'wrap' }}>
                    {e.sp.types && e.sp.types.map(t => <TypeChip key={t} t={t} />)}
                  </div>
                </div>
              </div>

              <div style={{ marginTop:14, display:'flex', flexDirection:'column', gap:7 }}>
                {[
                  { k:'Faim',    v:e.faim,    icon:'🌿' },
                  { k:'Soif',    v:e.soif,    icon:'💧' },
                  { k:'Bonheur', v:e.bonheur, icon:'⭐' },
                  { k:'Santé',   v:e.sante,   icon:'❤️' },
                ].map((g, j) => (
                  <div key={j} className="row" style={{ gap:8 }}>
                    <span style={{ fontSize:13, width:18, textAlign:'center' }}>{g.icon}</span>
                    <div style={{ flex:1 }}><Gauge value={g.v} /></div>
                    <span className="tab-num" style={{ fontSize:11, color:T.ink3, width:32, textAlign:'right' }}>{Math.round(g.v*100)}%</span>
                  </div>
                ))}
              </div>

              <div className="row" style={{ marginTop:12, padding:'8px 10px', background:T.bg, borderRadius:8, gap:8 }}>
                <span style={{ fontSize:14 }}>{e.drop.icon}</span>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:12, fontWeight:600 }}>{e.drop.name}</div>
                  <div className="tab-num" style={{ fontSize:10.5, color:T.ink3 }}>prochain · {fmtCountdown(e.drop.t)}</div>
                </div>
              </div>

              <div className="row" style={{ marginTop:10, gap:6 }}>
                <button className="btn" onClick={() => feedOne(i)} disabled={oranLeft===0} style={{ flex:1, padding:'7px 0', fontSize:12 }}>🌿 Nourrir</button>
                <button className="btn" onClick={() => waterOne(i)} disabled={eauLeft===0} style={{ flex:1, padding:'7px 0', fontSize:12 }}>💧 Abreuver</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── 6 · Craft ───────────────────────────────────────────────────
function ScreenCraft() {
  const { inventory, craft } = useGame();
  const [cat, setCat] = React.useState('all');
  const [flash, setFlash] = React.useState(null); // recipe name just crafted
  const cats = [
    { id:'all', label:'Tout' }, { id:'bait', label:'Appâts' },
    { id:'ball',label:'Pokéballs' }, { id:'house',label:'Élevage' },
  ];
  const filt = cat === 'all' ? RECIPES : RECIPES.filter(r => r.cat === cat);
  return (
    <div style={{ padding:'30px 36px', maxWidth:1280, margin:'0 auto' }}>
      <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', marginBottom:18 }}>
        <div>
          <div className="label">Atelier</div>
          <h1 className="display" style={{ fontSize:32, margin:'4px 0 2px' }}>Craft</h1>
          <div style={{ color:T.ink2 }}>Transformez vos ressources en outils.</div>
        </div>
      </div>

      <div className="card" style={{ padding:14, marginBottom:16 }}>
        <div className="label" style={{ marginBottom:10 }}>Inventaire</div>
        <div className="row" style={{ gap:10, flexWrap:'wrap' }}>
          {inventory.resources.map(r => (
            <div key={r.id} className="row" style={{ gap:7, padding:'7px 11px', background:T.bg, border:`1px solid ${T.line}`, borderRadius:10 }}>
              <span style={{ fontSize:14 }}>{r.icon}</span>
              <span style={{ fontSize:13 }}>{r.name}</span>
              <span className="tab-num" style={{ fontSize:13, fontWeight:600 }}>×{r.count}</span>
            </div>
          ))}
          {inventory.balls.map(b => (
            <div key={'b'+b.id} className="row" style={{ gap:7, padding:'7px 11px', background:T.bg, border:`1px solid ${T.line}`, borderRadius:10 }}>
              <BallIcon color={b.color} size={16} />
              <span style={{ fontSize:13 }}>{b.name}</span>
              <span className="tab-num" style={{ fontSize:13, fontWeight:600 }}>×{b.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'160px 1fr', gap:18 }}>
        <aside>
          <div className="label" style={{ marginBottom:8 }}>Catégorie</div>
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            {cats.map(c => (
              <button key={c.id} onClick={() => setCat(c.id)}
                className="btn ghost" style={{
                  justifyContent:'flex-start', padding:'9px 12px', fontSize:13,
                  background: cat === c.id ? T.line : 'transparent', fontWeight: cat === c.id ? 600 : 500,
                }}>{c.label} <span style={{ marginLeft:'auto', color:T.ink3, fontSize:11 }}>{c.id==='all'?RECIPES.length:RECIPES.filter(r=>r.cat===c.id).length}</span></button>
            ))}
          </div>
        </aside>

        <div style={{ display:'grid', gridTemplateColumns:'repeat(2, 1fr)', gap:12 }}>
          {filt.map((r, i) => {
            const enough = r.mat.every(([id, n]) => {
              const inv = inventory.resources.find(x => x.id === id);
              return inv && inv.count >= n;
            });
            const out = r.out;
            const isBall = r.cat === 'ball';
            const ballMeta = isBall ? inventory.balls.find(x=>x.id===r.out) : null;
            return (
              <div key={i} className="card" style={{ padding:14, opacity: r.locked ? .55 : 1, position:'relative' }}>
                {r.locked && (
                  <span className="pill" style={{ position:'absolute', top:12, right:12, fontSize:10 }}>🔒 {r.req}</span>
                )}
                <div className="row" style={{ gap:12 }}>
                  <div style={{ width:52, height:52, borderRadius:12, background:T.bg, border:`1px solid ${T.line}`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                    {isBall ? <BallIcon color={ballMeta ? ballMeta.color : T.red} size={32} />
                            : <span style={{ fontSize:24 }}>{inventory.resources.find(x=>x.id===r.out)?.icon || '✦'}</span>}
                  </div>
                  <div style={{ flex:1 }}>
                    <div className="row" style={{ justifyContent:'space-between' }}>
                      <div className="display" style={{ fontSize:17 }}>{r.name}</div>
                      <span className="tab-num" style={{ fontSize:12, color:T.ink3 }}>en stock · {r.stock}</span>
                    </div>
                    <div className="row" style={{ gap:6, marginTop:6, flexWrap:'wrap' }}>
                      {r.mat.map(([id, n]) => {
                        const inv = inventory.resources.find(x => x.id === id);
                        const has = inv ? inv.count : 0;
                        const ok = has >= n;
                        return (
                          <span key={id} className="pill" style={{
                            background: ok ? T.green+'22' : T.red+'22',
                            color: ok ? T.green : T.red, fontWeight:600,
                          }}>
                            {inv?.icon} {inv?.name} <span className="tab-num">{has}/{n}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <div className="row" style={{ marginTop:12, gap:8 }}>
                  <span className="pill">⏱ {r.time}</span>
                  <span className="pill">+{r.q}</span>
                  <div style={{ flex:1 }} />
                  <button className="btn primary" disabled={!enough || r.locked}
                    onClick={() => { if (craft(r)) setFlash(r.name); setTimeout(() => setFlash(null), 1200); }}>
                    {flash === r.name ? '✓ Crafté' : 'Crafter'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── 7 · Tech tree ───────────────────────────────────────────────
function ScreenTech() {
  const [hover, setHover] = React.useState(null);
  const sel = TECH.nodes.find(n => n.id === hover) || TECH.nodes.find(n => n.id === 'br2');
  return (
    <div style={{ padding:'24px 36px', maxWidth:1280, margin:'0 auto' }}>
      <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', marginBottom:14 }}>
        <div>
          <div className="label">Recherche</div>
          <h1 className="display" style={{ fontSize:32, margin:'4px 0 2px' }}>Arbre de technologies</h1>
          <div style={{ color:T.ink2 }}>Investissez vos points pour étendre votre dressage.</div>
        </div>
        <div className="row" style={{ gap:6 }}>
          <span className="pill solid">✦ 4 points disponibles</span>
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:16 }}>
        <div className="card" style={{ padding:0, overflow:'hidden', position:'relative', height:'calc(100vh - 200px)', minHeight:520 }}>
          <div className="grid-bg" style={{ position:'absolute', inset:0, opacity:.6 }} />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position:'absolute', inset:0, width:'100%', height:'100%' }}>
            {TECH.edges.map(([a,b], i) => {
              const A = TECH.nodes.find(n=>n.id===a), B = TECH.nodes.find(n=>n.id===b);
              const active = A.state === 'on' && (B.state === 'on' || B.state === 'avail');
              return <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y}
                stroke={active ? BRANCH_COLOR[B.branch] : T.ink3}
                strokeWidth={active ? 0.4 : 0.25} strokeDasharray={B.state === 'lock' ? '1 1' : '0'} opacity={B.state === 'lock' ? .35 : .8} vectorEffect="non-scaling-stroke" />;
            })}
          </svg>

          {/* branch labels in corners */}
          <div style={{ position:'absolute', top:14, left:18, color:BRANCH_COLOR.explor, fontSize:12, fontWeight:600 }}>{BRANCH_LABEL.explor}</div>
          <div style={{ position:'absolute', top:14, right:18, color:BRANCH_COLOR.breed, fontSize:12, fontWeight:600 }}>{BRANCH_LABEL.breed}</div>
          <div style={{ position:'absolute', bottom:14, left:18, color:BRANCH_COLOR.capt, fontSize:12, fontWeight:600 }}>{BRANCH_LABEL.capt}</div>
          <div style={{ position:'absolute', bottom:14, right:18, color:BRANCH_COLOR.craft, fontSize:12, fontWeight:600 }}>{BRANCH_LABEL.craft}</div>

          {TECH.nodes.map(n => {
            const c = BRANCH_COLOR[n.branch] || T.ink;
            const bg = n.state === 'on' ? c : n.state === 'avail' ? T.panel : T.bg;
            const border = n.state === 'on' ? c : n.state === 'avail' ? c : T.line2;
            const ink = n.state === 'on' ? '#fff' : n.state === 'lock' ? T.ink3 : T.ink;
            return (
              <button key={n.id}
                onMouseEnter={() => setHover(n.id)} onFocus={() => setHover(n.id)}
                style={{
                  position:'absolute', left:`${n.x}%`, top:`${n.y}%`, transform:'translate(-50%,-50%)',
                  background:bg, color:ink, border:`2px solid ${border}`, borderRadius:14, padding:'8px 12px',
                  fontFamily:T.font, fontSize:12, fontWeight:600, cursor:n.state==='lock'?'not-allowed':'pointer',
                  minWidth: n.id === 'root' ? 90 : 110, textAlign:'center',
                }}
                className={n.state === 'avail' ? 'glow' : ''}>
                <div style={{ fontSize: n.id === 'root' ? 14 : 12 }}>{n.name}</div>
                {n.id !== 'root' && (
                  <div style={{ fontSize:10, opacity: n.state === 'on' ? .85 : .65, marginTop:2 }}>
                    {n.state === 'on' ? '✓ acquis' : n.state === 'avail' ? `✦ ${n.cost} pt${n.cost>1?'s':''}` : `🔒 ${n.cost} pt${n.cost>1?'s':''}`}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <aside className="card" style={{ padding:16, height:'fit-content' }}>
          <div className="label">Détail</div>
          <div className="row" style={{ marginTop:6, gap:8 }}>
            <span className="pill" style={{ background:BRANCH_COLOR[sel.branch]+'22', color:BRANCH_COLOR[sel.branch] }}>
              {BRANCH_LABEL[sel.branch] || 'Centre'}
            </span>
            {sel.state === 'on' && <span className="pill solid">✓ acquis</span>}
            {sel.state === 'avail' && <span className="pill" style={{ background:T.accent, color:'#fff' }}>disponible</span>}
            {sel.state === 'lock' && <span className="pill">🔒 verrouillé</span>}
          </div>
          <h3 className="display" style={{ fontSize:22, margin:'10px 0 6px' }}>{sel.name}</h3>
          <p style={{ color:T.ink2, fontSize:14, margin:'0 0 14px', lineHeight:1.5 }}>{sel.desc}</p>

          <div className="row" style={{ justifyContent:'space-between', padding:'10px 0', borderTop:`1px solid ${T.line}`, borderBottom:`1px solid ${T.line}` }}>
            <span style={{ fontSize:13, color:T.ink3 }}>Coût</span>
            <span className="tab-num" style={{ fontSize:14, fontWeight:600 }}>✦ {sel.cost} point{sel.cost>1?'s':''}</span>
          </div>
          {sel.req && sel.id !== 'root' && (
            <div className="row" style={{ justifyContent:'space-between', padding:'10px 0', borderBottom:`1px solid ${T.line}` }}>
              <span style={{ fontSize:13, color:T.ink3 }}>Requis</span>
              <span style={{ fontSize:13 }}>{TECH.nodes.find(n => n.id === sel.req)?.name || '—'}</span>
            </div>
          )}
          <button className="btn primary" disabled={sel.state !== 'avail'} style={{ width:'100%', marginTop:14, padding:'11px' }}>
            {sel.state === 'on' ? 'Déjà acquis' : sel.state === 'lock' ? 'Verrouillé' : 'Débloquer'}
          </button>
        </aside>
      </div>
    </div>
  );
}

// ─── Router ──────────────────────────────────────────────────────
function App() {
  return (
    <GameProvider>
      <AppInner />
    </GameProvider>
  );
}

function AppInner() {
  const { inventory, elevage } = useGame();
  const [t, setTweak] = useTweaks(window.TWEAK_DEFAULTS);
  const [trainer, setTrainer] = React.useState(() => {
    try { return JSON.parse(localStorage.getItem('pk:trainer')); } catch { return null; }
  });
  const [welcomedBack, setWelcomedBack] = React.useState(!!trainer);
  const [route, setRoute] = React.useState({ name: trainer ? 'biomes' : 'login' });

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', !!t.dark);
    document.documentElement.style.setProperty('--accent', t.accent);
  }, [t.dark, t.accent]);

  function login(profile) {
    localStorage.setItem('pk:trainer', JSON.stringify(profile));
    setTrainer(profile); setWelcomedBack(false); setRoute({ name:'biomes' });
  }
  function logout() {
    localStorage.removeItem('pk:trainer');
    setTrainer(null); setRoute({ name:'login' });
  }
  function resume() { setWelcomedBack(false); setRoute({ name:'biomes' }); }

  if (!trainer) {
    return (
      <>
        <ScreenLogin onLogin={login} />
        <Tweaks t={t} setTweak={setTweak} />
      </>
    );
  }
  if (welcomedBack) {
    return (
      <>
        <ScreenWelcomeBack trainer={trainer} onResume={resume} onReset={logout} />
        <Tweaks t={t} setTweak={setTweak} />
      </>
    );
  }

  const ballCount = inventory.balls.reduce((s,b)=>s+b.count,0);
  const dexCount = 7 + elevage.length;

  let view;
  if (route.name === 'biomes') view = <ScreenBiomes go={setRoute} />;
  else if (route.name === 'biome') view = <ScreenBiome biomeId={route.id} go={setRoute} back={() => setRoute({ name:'biomes' })} />;
  else if (route.name === 'capture') view = <ScreenCapture biomeId={route.biomeId} target={route.target} back={() => setRoute({ name:'biome', id:route.biomeId })} onCaptured={() => setRoute({ name:'elevage' })} />;
  else if (route.name === 'elevage') view = <ScreenElevage />;
  else if (route.name === 'craft') view = <ScreenCraft />;
  else if (route.name === 'tech') view = <ScreenTech />;
  else view = <ScreenBiomes go={setRoute} />;

  return (
    <>
      <Shell trainer={trainer} route={route} setRoute={setRoute} onLogout={logout} ballCount={ballCount} dexCount={dexCount}>
        {view}
      </Shell>
      <Tweaks t={t} setTweak={setTweak} />
    </>
  );
}

function Tweaks({ t, setTweak }) {
  return (
    <TweaksPanel>
      <TweakSection label="Apparence" />
      <TweakToggle label="Mode sombre" value={t.dark} onChange={v => setTweak('dark', v)} />
      <TweakColor  label="Accent" value={t.accent} onChange={v => setTweak('accent', v)} />
      <TweakSection label="Démo" />
      <TweakButton label="Réinitialiser le profil" onClick={() => { localStorage.removeItem('pk:trainer'); location.reload(); }} />
    </TweaksPanel>
  );
}

window.PK_App = App;
