# Pokénclos — Prompt d'intégration des données pour Claude Code

Tu travailles sur Pokénclos (Next.js 14 / TypeScript / Zustand).
Remplace toutes les données hardcodées de lib/data.ts par les données du Design Document.
Implémente aussi la nouvelle mécanique d'extension d'enclos illimitée.

Règles :
- Lire lib/data.ts en entier avant de toucher quoi que ce soit
- Ne pas renommer les types TypeScript existants
- Ajouter les champs manquants sans supprimer les champs existants
- npx tsc --noEmit doit passer sans erreur à la fin
- Committer après chaque section

---

## SECTION 1 — ENCLOS ILLIMITÉ (priorité haute — impacte game-context et UI)

### 1a. Modifier le type et le state dans lib/game-context.tsx

Remplacer penCap (valeur fixe) et extended (booléen) par penExtensions : number dans le GameProvider state.

```ts
// Dans le state initial :
penExtensions: 0  // nombre d'extensions déjà réalisées

// Capacité calculée dynamiquement :
const penCap = 12 + penExtensions * 6

// Persister en localStorage :
localStorage.setItem('pk:penExtensions', JSON.stringify(penExtensions))
// Initialiser depuis localStorage :
penExtensions: JSON.parse(localStorage.getItem('pk:penExtensions') || '0')
```

### 1b. Créer la fonction extendPen() dans le GameProvider

```ts
function extendPen(): boolean {
  const n = penExtensions + 1  // numéro de la prochaine extension
  const hasEL7 = techState['EL-7'] === 'on'
  const discount = hasEL7 ? 0.7 : 1.0  // -30% si EL-7 débloquée

  const cost = {
    stone: Math.ceil(5 * n * discount),
    nut:   Math.ceil(4 * n * discount),
    silk:  Math.ceil(2 * n * discount),
  }

  // Vérifier les ressources
  const hasStone = getQty('stone') >= cost.stone
  const hasNut   = getQty('nut')   >= cost.nut
  const hasSilk  = getQty('silk')  >= cost.silk

  if (!hasStone || !hasNut || !hasSilk) return false

  // Consommer et étendre
  addRes('stone', -cost.stone)
  addRes('nut',   -cost.nut)
  addRes('silk',  -cost.silk)
  setPenExtensions(prev => prev + 1)
  return true
}
```

Exposer depuis le contexte : penExtensions, penCap, extendPen, nextPenCost.

Créer nextPenCost() : fonction pure qui calcule et retourne le coût de la prochaine extension sans modifier le state.

```ts
function nextPenCost() {
  const n = penExtensions + 1
  const discount = techState['EL-7'] === 'on' ? 0.7 : 1.0
  return {
    stone: Math.ceil(5 * n * discount),
    nut:   Math.ceil(4 * n * discount),
    silk:  Math.ceil(2 * n * discount),
  }
}
```

### 1c. Mettre à jour addToElevage() pour utiliser penCap dynamique

```ts
function addToElevage(entry: ElevageEntry): boolean {
  const cap = 12 + penExtensions * 6
  if (elevage.length >= cap) return false
  setElevage(prev => [...prev, entry])
  return true
}
```

### 1d. Mettre à jour app/elevage/page.tsx

Remplacer l'ancienne logique extended/setExtended par :

```tsx
const { penExtensions, penCap, extendPen, nextPenCost, elevage, inventory } = useGame()
const cost = nextPenCost()

const canExtend =
  (inventory.resources.find(r => r.id === 'stone')?.qty ?? 0) >= cost.stone &&
  (inventory.resources.find(r => r.id === 'nut')?.qty   ?? 0) >= cost.nut   &&
  (inventory.resources.find(r => r.id === 'silk')?.qty  ?? 0) >= cost.silk

// Afficher dans l'UI :
// "Enclos : {elevage.length} / {penCap} Pokémon"
// Bouton "+ Étendre l'enclos" avec onClick={extendPen} disabled={!canExtend}
// Sous le bouton : "Prochaine extension : 🪨x{cost.stone} + 🌰x{cost.nut} + 🕸️x{cost.silk} → +6 places"
// Si EL-7 active, ajouter un badge "−30% (tech EL-7)"
```

### 1e. Retirer pen2 de RECIPES et de INITIAL_RESOURCES

L'objet pen2 n'existe plus — l'extension se fait directement via le bouton dans /elevage.
Supprimer la recette id:'pen2' de RECIPES.
Supprimer l'entrée id:'pen2' de INITIAL_RESOURCES si elle existe.

---

## SECTION 2 — RESSOURCES (21 entrées)

Remplacer INITIAL_RESOURCES. Ajouter description et category au type Resource si absents.

```ts
export const INITIAL_RESOURCES: Resource[] = [
  { id:'oran',     label:'Baie Oran',         icon:'🫐', qty:5,  category:'nourriture', description:'Baie bleue commune. Restaure la faim des herbivores et omnivores. Base de la plupart des appâts.' },
  { id:'sitrus',   label:'Baie Sitrus',        icon:'🍊', qty:0,  category:'nourriture', description:'Grosse baie orange. Restaure plus de faim que la Baie Oran.' },
  { id:'pamtre',   label:'Baie Pamtre',        icon:'🫒', qty:0,  category:'nourriture', description:'Baie juteuse. Restaure faim et soif simultanément. Pokémon Eau uniquement.' },
  { id:'kika',     label:'Baie Kika',          icon:'🌶️', qty:0,  category:'nourriture', description:'Épicée. Réservée aux Pokémon Feu. Accélère leur production de +25%.' },
  { id:'peche',    label:'Baie Pêche',         icon:'🍑', qty:0,  category:'nourriture', description:'Douce et sucrée. Appréciée de tous. Augmente légèrement le bonheur.' },
  { id:'viande',   label:'Viande séchée',      icon:'🥩', qty:0,  category:'nourriture', description:'Produite par les Pokémon Combat et Normal carnivores.' },
  { id:'nectar',   label:'Nectar floral',      icon:'🌸', qty:0,  category:'nourriture', description:'Liquide sucré de Paras et Rafflesia. Restaure le bonheur en plus de la faim.' },
  { id:'water',    label:'Eau fraîche',        icon:'💧', qty:3,  category:'boisson',    description:'Restaure la soif de tous. Produite par les Pokémon Eau.' },
  { id:'seawater', label:'Eau de mer',         icon:'🌊', qty:0,  category:'boisson',    description:'Récoltée sur la Côte. Distillable en Eau fraîche x5 (tech CR-4).' },
  { id:'milk',     label:'Lait de Rondoudou',  icon:'🥛', qty:0,  category:'boisson',    description:'Produit par Rondoudou, Grodoudou, Leveinard. Restaure massivement tout.' },
  { id:'stone',    label:'Éclat de pierre',    icon:'🪨', qty:0,  category:'mineral',    description:'Fragment minéral des cavernes. Base des recettes avancées.' },
  { id:'stardust', label:"Poudre d'étoile",    icon:'✨', qty:0,  category:'mineral',    description:'Des Pokémon Roche évolués. Composant des Pokéballs spéciales.' },
  { id:'shell',    label:'Écaille nacrée',     icon:'🐚', qty:0,  category:'mineral',    description:'Des Pokémon Eau côtiers. Recettes d\'élevage et pièges.' },
  { id:'leaf',     label:'Feuille sèche',      icon:'🍂', qty:3,  category:'materiau',   description:'Matériau polyvalent de base pour appâts et pièges.' },
  { id:'silk',     label:'Toile de soie',      icon:'🕸️', qty:0,  category:'materiau',   description:'De Caterpie et Aspicot. Renforcement de pièges, abreuvoir et enclos.' },
  { id:'nut',      label:'Coque de noix',      icon:'🌰', qty:0,  category:'materiau',   description:'Enveloppe dure des Pokémon Plante. Renforcement d\'enclos et pièges.' },
  { id:'ecto',     label:'Ectoplasme',         icon:'👻', qty:0,  category:'materiau',   description:'De Fantominus, Spectrum, certains Poison. Pièges nocturnes.' },
  { id:'ember',    label:'Braise ardente',     icon:'🔥', qty:0,  category:'energie',    description:'Des Pokémon Feu. Énergie calorique pour recettes avancées.' },
  { id:'spark',    label:'Charge électrique',  icon:'⚡', qty:0,  category:'energie',    description:'Des Pokémon Électrik. Alimente les pièges électroniques.' },
  { id:'feather',  label:'Plume légère',       icon:'🪶', qty:0,  category:'materiau',   description:'Des Pokémon Vol. Allège les pièges pour une meilleure portée.' },
  { id:'mushroom', label:'Champignon mystère', icon:'🍄', qty:0,  category:'materiau',   description:'De Paras/Parasect et Pokémon Psy. Appâts spéciaux et recettes psy.' },
]
```

---

## SECTION 3 — RECETTES (23 entrées — pen2 retiré)

```ts
export const RECIPES: Recipe[] = [
  // APPÂTS
  { id:'bait_oran',   label:'Appât Baie Oran',   category:'bait',    unlockedBy:null,   ingredients:[{id:'oran',qty:3},{id:'leaf',qty:2}],                              output:{id:'bait_oran',qty:1},   effect:'Attire Plante, Eau, Normal +20% pendant 2h',                  description:'Appât polyvalent facile à fabriquer.' },
  { id:'bait_sitrus', label:'Appât Baie Sitrus',  category:'bait',    unlockedBy:null,   ingredients:[{id:'sitrus',qty:5},{id:'nut',qty:1}],                             output:{id:'bait_sitrus',qty:1}, effect:'Attire Feu, Sol, Roche +25%',                                 description:'Appât nutritif à forte odeur fruitée.' },
  { id:'bait_kika',   label:'Appât Baie Kika',    category:'bait',    unlockedBy:null,   ingredients:[{id:'kika',qty:4},{id:'ember',qty:2}],                             output:{id:'bait_kika',qty:1},   effect:'Attire Feu, Combat +40% (x2 la nuit)',                        description:'Appât épicé. Doublement efficace entre 20h–6h.' },
  { id:'bait_floral', label:'Appât Floral',        category:'bait',    unlockedBy:null,   ingredients:[{id:'nectar',qty:3},{id:'oran',qty:2}],                            output:{id:'bait_floral',qty:1}, effect:'Attire Insecte, Fée, Plante',                                 description:'Mélange de nectars. Idéal pour prairies et forêts.' },
  { id:'bait_water',  label:'Appât Aquatique',     category:'bait',    unlockedBy:null,   ingredients:[{id:'water',qty:4},{id:'shell',qty:2}],                            output:{id:'bait_water',qty:1},  effect:'Attire Eau, Roche +30%',                                      description:'Appât liquide aux écailles. Biomes humides.' },
  { id:'bait_cave',   label:'Appât Souterrain',    category:'bait',    unlockedBy:null,   ingredients:[{id:'stone',qty:3},{id:'nut',qty:2}],                              output:{id:'bait_cave',qty:1},   effect:'Attire Roche, Sol, Poison (Caverne/Montagne uniquement)',      description:'Appât minéral. Inutile en plein air.' },
  { id:'bait_night',  label:'Appât Nocturne',      category:'bait',    unlockedBy:'CR-1', ingredients:[{id:'ecto',qty:2},{id:'nectar',qty:2},{id:'leaf',qty:3}],           output:{id:'bait_night',qty:1},  effect:'Attire Spectre, Psy — apparitions x2 entre 20h–6h',           description:'Fonctionne uniquement la nuit.' },
  { id:'sweet',       label:'Appât Doux',          category:'bait',    unlockedBy:'CR-1', ingredients:[{id:'peche',qty:4},{id:'milk',qty:1}],                             output:{id:'sweet',qty:1},       effect:'Attire Normal, Fée, Vol +30%',                                description:'Appât sucré universel.' },
  // POKÉBALLS
  { id:'pokeball',    label:'Poké Ball',           category:'ball',    unlockedBy:null,   ingredients:[{id:'leaf',qty:5},{id:'stone',qty:2}],                             output:{id:'pokeball',qty:3},    effect:'x1.0 taux de base — produit x3',                              description:'Ball standard. À fabriquer en grande quantité.' },
  { id:'superball',   label:'Super Ball',          category:'ball',    unlockedBy:null,   ingredients:[{id:'leaf',qty:5},{id:'stardust',qty:2},{id:'water',qty:3}],        output:{id:'superball',qty:2},   effect:'x1.5 tous Pokémon',                                           description:'Mécanisme renforcé. Premier upgrade recommandé.' },
  { id:'hyperball',   label:'Hyper Ball',          category:'ball',    unlockedBy:null,   ingredients:[{id:'stardust',qty:4},{id:'spark',qty:2},{id:'stone',qty:3}],       output:{id:'hyperball',qty:1},   effect:'x2.0 tous Pokémon',                                           description:'Revêtement électromagnétique. Pour les rares.' },
  { id:'nightball',   label:'Nuit Ball',           category:'ball',    unlockedBy:null,   ingredients:[{id:'ecto',qty:3},{id:'nut',qty:2},{id:'stardust',qty:1}],          output:{id:'nightball',qty:1},   effect:'x3.0 entre 20h–6h / x1.0 le jour',                           description:'Inutile de jour, extrêmement puissante la nuit.' },
  { id:'chronoball',  label:'Chrono Ball',         category:'ball',    unlockedBy:'CA-2', ingredients:[{id:'silk',qty:4},{id:'spark',qty:3},{id:'stardust',qty:2}],        output:{id:'chronoball',qty:1},  effect:'x1.0 -> x4.0 (+0.1x par minute)',                             description:'30 minutes = x4.0. La récompense de la patience.' },
  { id:'floreball',   label:'Flore Ball',          category:'ball',    unlockedBy:'CR-1', ingredients:[{id:'nectar',qty:3},{id:'leaf',qty:4}],                             output:{id:'floreball',qty:1},   effect:'x2.5 en biome Forêt/Prairie',                                 description:'Spécialisée dans les biomes naturels.' },
  // ÉLEVAGE (pen2 retiré — extension via bouton dans /elevage)
  { id:'waterer',     label:'Abreuvoir basique',   category:'elevage', unlockedBy:null,   ingredients:[{id:'stone',qty:3},{id:'water',qty:2}],                             output:{id:'waterer',qty:1},     effect:'Soif décline -30%',                                           description:'Premier objet d\'élevage à crafter.' },
  { id:'wat2',        label:'Abreuvoir amélioré',  category:'elevage', unlockedBy:null,   ingredients:[{id:'silk',qty:2},{id:'stone',qty:4},{id:'water',qty:5}],           output:{id:'wat2',qty:1},        effect:'Soif décline -60%',                                           description:'Filtration en soie. Remplace l\'abreuvoir basique.' },
  { id:'feeder',      label:'Mangeoire standard',  category:'elevage', unlockedBy:null,   ingredients:[{id:'nut',qty:3},{id:'leaf',qty:3}],                                output:{id:'feeder',qty:1},      effect:'Faim décline -25%',                                           description:'Distributeur automatique.' },
  { id:'cushion',     label:'Coussin de bonheur',  category:'elevage', unlockedBy:null,   ingredients:[{id:'nectar',qty:3},{id:'milk',qty:1},{id:'peche',qty:4}],          output:{id:'cushion',qty:1},     effect:'Bonheur décline -50%',                                        description:'Ralentit fortement la décroissance du bonheur.' },
  { id:'nest',        label:'Nid douillet',        category:'elevage', unlockedBy:'CR-3', ingredients:[{id:'feather',qty:4},{id:'silk',qty:3}],                             output:{id:'nest',qty:1},        effect:'Cooldown reproduction -20%',                                  description:'Réduit délai de ponte et accélère l\'incubation.' },
  { id:'ghostlamp',   label:'Lampe à spectre',     category:'elevage', unlockedBy:'CR-5', ingredients:[{id:'ecto',qty:2},{id:'spark',qty:1},{id:'stardust',qty:2}],         output:{id:'ghostlamp',qty:1},   effect:'Drops de nuit x2',                                            description:'Double la production de 20h à 6h.' },
  // PIÈGES
  { id:'trap_basic',  label:'Piège basique',       category:'trap',    unlockedBy:null,   ingredients:[{id:'leaf',qty:4},{id:'nut',qty:2}],                                output:{id:'trap_basic',qty:1},  effect:'+15% capture, 1 slot',                                        description:'Piège d\'entrée de gamme.' },
  { id:'trap_strong', label:'Piège renforcé',      category:'trap',    unlockedBy:null,   ingredients:[{id:'stone',qty:3},{id:'silk',qty:2},{id:'leaf',qty:3}],             output:{id:'trap_strong',qty:1}, effect:'+25% capture, 2 slots',                                       description:'Deux Pokémon simultanément.' },
  { id:'trap_spec',   label:'Piège spécialisé',    category:'trap',    unlockedBy:'CR-1', ingredients:[{id:'stardust',qty:3},{id:'silk',qty:4},{id:'stone',qty:4}],         output:{id:'trap_spec',qty:1},   effect:'+40% sur un type choisi, 2 slots',                            description:'Haute technologie. Bonus sur le type sélectionné.' },
]
```

---

## SECTION 4 — TECHNOLOGIES (22 nœuds — EL-7 ajouté)

```ts
export const TECH_NODES: TechNode[] = [
  { id:'EX-1', branch:'exploration', cost:1, label:'Biome +1',        requires:[],              effect:'2e slot d\'exploration simultanée.' },
  { id:'EX-2', branch:'exploration', cost:2, label:'Piège x2',        requires:['EX-1'],        effect:'Deux pièges dans le même biome.' },
  { id:'EX-3', branch:'exploration', cost:3, label:'Radar biome',     requires:['EX-1'],        effect:'Affiche les Pokémon présents avant d\'entrer.' },
  { id:'EX-4', branch:'exploration', cost:4, label:'Biome +2',        requires:['EX-2','EX-3'], effect:'3e slot d\'exploration simultanée.' },
  { id:'EX-5', branch:'exploration', cost:3, label:'Confiance lente', requires:['EX-2'],        effect:'Décroissance confiance -50%.' },
  { id:'EL-1', branch:'elevage',     cost:2, label:'Jauges +30%',     requires:[],              effect:'Faim et Soif déclinent 30% moins vite.' },
  { id:'EL-2', branch:'elevage',     cost:2, label:'Reproduction',    requires:['EL-1'],        effect:'Débloque le système d\'oeufs.' },
  { id:'EL-3', branch:'elevage',     cost:3, label:'Incubation -25%', requires:['EL-2'],        effect:'Temps d\'éclosion 2h -> 1h30.' },
  { id:'EL-4', branch:'elevage',     cost:4, label:'Éclosion rare',   requires:['EL-2','EL-3'], effect:'5% de chance de forme rare/chromatique.' },
  { id:'EL-5', branch:'elevage',     cost:2, label:'Drops +1',        requires:['EL-1'],        effect:'+1 ressource par drop si bonheur >= 80%.' },
  { id:'EL-6', branch:'elevage',     cost:3, label:'Santé auto',      requires:['EL-1','EL-5'], effect:'Santé se régénère si Faim+Soif=100% pendant 30min.' },
  { id:'EL-7', branch:'elevage',     cost:3, label:'Coût enclos -30%',requires:['EL-1'],        effect:'Réduit de 30% le coût de chaque extension d\'enclos.' },
  { id:'CA-1', branch:'capture',     cost:1, label:'Taux +10%',       requires:[],              effect:'+10% sur le taux de capture final.' },
  { id:'CA-2', branch:'capture',     cost:2, label:'Chrono Ball',     requires:['CA-1'],        effect:'Débloque la recette Chrono Ball.' },
  { id:'CA-3', branch:'capture',     cost:3, label:'Bonus nocturne',  requires:['CA-1'],        effect:'+20% de capture entre 20h–6h.' },
  { id:'CA-4', branch:'capture',     cost:4, label:'Malus répétition',requires:['CA-2','CA-3'], effect:'Malus Pokémon déjà capturés réduit de 50%.' },
  { id:'CA-5', branch:'capture',     cost:2, label:'Prévision météo', requires:['CA-1'],        effect:'Affiche la météo du prochain cycle.' },
  { id:'CR-1', branch:'craft',       cost:1, label:'Recettes +3',     requires:[],              effect:'Débloque Appât Nocturne, Flore Ball, Piège Spécialisé.' },
  { id:'CR-2', branch:'craft',       cost:2, label:'Coût -20%',       requires:['CR-1'],        effect:'-20% sur toutes les recettes.' },
  { id:'CR-3', branch:'craft',       cost:2, label:'Horlogerie',      requires:['CR-1'],        effect:'Débloque Chrono Ball et Nid douillet.' },
  { id:'CR-4', branch:'craft',       cost:3, label:'Distillation',    requires:['CR-2'],        effect:'Eau de mer x1 -> Eau fraîche x5.' },
  { id:'CR-5', branch:'craft',       cost:4, label:'Forge avancée',   requires:['CR-3','CR-4'], effect:'Débloque Lampe à spectre et Piège spécialisé niv.2.' },
]
```

---

## SECTION 5 — BIOMES (8)

Ajouter les champs manquants au type Biome si nécessaire.
Le champ dex contient les IDs numériques des Pokémon de ce biome.

```ts
export const BIOMES: Biome[] = [
  { id:'forest',   label:'Forêt Émeraude',   weathers:['sunny','rainy','misty'],   types:['grass','bug','normal','flying','poison'],          optimalHour:[6,16],  spawnRate:'high',      unlockLevel:0,
    dex:[1,2,3,10,11,12,46,47,102,103,114,123,127] },
  { id:'prairie',  label:'Prairie Dorée',    weathers:['sunny','windy','cloudy'],  types:['normal','electric','flying','fairy','poison'],      optimalHour:[0,23],  spawnRate:'very_high', unlockLevel:0,
    dex:[16,17,18,19,20,21,22,23,24,25,26,29,30,31,32,33,34,35,36,39,40,43,44,45,48,52,53,58,59,69,70,71,83,84,85,100,101,108,113,115,128,133,135,143] },
  { id:'cave',     label:'Caverne de Mica',  weathers:[],                          types:['rock','ground','poison','flying','ghost'],          optimalHour:[20,6],  spawnRate:'medium',    unlockLevel:4,
    dex:[27,28,41,42,49,50,51,74,75,76,95,104,105,111,112] },
  { id:'swamp',    label:'Marécage Brumeux', weathers:['rainy','misty','stormy'],  types:['water','poison','ground','bug'],                    optimalHour:[18,23], spawnRate:'medium',    unlockLevel:6,
    dex:[13,14,15,54,55,60,61,62,79,80,88,89,116,117] },
  { id:'coast',    label:'Côte Rocheuse',    weathers:['sunny','windy','stormy'],  types:['water','rock','flying','dragon'],                   optimalHour:[12,17], spawnRate:'low',       unlockLevel:8,
    dex:[7,8,9,72,73,86,87,90,91,98,99,118,119,120,121,129,130,134,138,139,140,141,147,148,149] },
  { id:'mountain', label:'Montagne Neigeuse',weathers:['snowy','misty','windy'],   types:['ice','rock','fighting','dragon'],                   optimalHour:[6,10],  spawnRate:'low',       unlockLevel:10,
    dex:[56,57,66,67,68,81,82,124,125,131,142,144,145] },
  { id:'volcano',  label:'Volcan Ardent',    weathers:['ashes','extreme_heat'],    types:['fire','rock','ground'],                             optimalHour:[12,16], spawnRate:'low',       unlockLevel:10,
    dex:[4,5,6,37,38,58,59,77,78,126,136,146] },
  { id:'ruins',    label:'Ruines Oubliées',  weathers:['misty'],                   types:['ghost','psychic','dark'],                           optimalHour:[20,6],  spawnRate:'very_low',  unlockLevel:12,
    dex:[63,64,65,92,93,94,96,97,122,132,137,150,151] },
]
```

---

## SECTION 6 — POKÉMON GEN 1 (151 entrées)

Ajouter dropResource au type Pokemon si absent.
Rareté calculée depuis captureRate : >=200 very_common | >=100 common | >=46 uncommon | >=10 rare | >=4 very_rare | <4 legendary

```ts
export const POKEDEX: Pokemon[] = [
  {id:1,  name:'Bulbizarre',  types:['grass','poison'],          habitat:'grassland',   captureRate:45,  rarity:'uncommon',   biomeId:'forest',   dropResource:'leaf'},
  {id:2,  name:'Herbizarre',  types:['grass','poison'],          habitat:'grassland',   captureRate:45,  rarity:'uncommon',   biomeId:'forest',   dropResource:'leaf'},
  {id:3,  name:'Florizarre',  types:['grass','poison'],          habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'forest',   dropResource:'nectar'},
  {id:4,  name:'Salamèche',   types:['fire'],                    habitat:'mountain',    captureRate:45,  rarity:'uncommon',   biomeId:'volcano',  dropResource:'ember'},
  {id:5,  name:'Reptincel',   types:['fire'],                    habitat:'mountain',    captureRate:45,  rarity:'uncommon',   biomeId:'volcano',  dropResource:'ember'},
  {id:6,  name:'Dracaufeu',   types:['fire','flying'],           habitat:'mountain',    captureRate:45,  rarity:'rare',       biomeId:'volcano',  dropResource:'ember'},
  {id:7,  name:'Carapuce',    types:['water'],                   habitat:'waters-edge', captureRate:45,  rarity:'uncommon',   biomeId:'coast',    dropResource:'water'},
  {id:8,  name:'Carabaffe',   types:['water'],                   habitat:'waters-edge', captureRate:45,  rarity:'uncommon',   biomeId:'coast',    dropResource:'water'},
  {id:9,  name:'Tortank',     types:['water'],                   habitat:'waters-edge', captureRate:45,  rarity:'rare',       biomeId:'coast',    dropResource:'shell'},
  {id:10, name:'Caterpie',    types:['bug'],                     habitat:'forest',      captureRate:255, rarity:'very_common',biomeId:'forest',   dropResource:'silk'},
  {id:11, name:'Chrysacier',  types:['bug'],                     habitat:'forest',      captureRate:120, rarity:'common',     biomeId:'forest',   dropResource:'silk'},
  {id:12, name:'Papilusion',  types:['bug','flying'],            habitat:'forest',      captureRate:45,  rarity:'uncommon',   biomeId:'forest',   dropResource:'feather'},
  {id:13, name:'Aspicot',     types:['bug','poison'],            habitat:'forest',      captureRate:255, rarity:'very_common',biomeId:'swamp',    dropResource:'silk'},
  {id:14, name:'Coconfort',   types:['bug','poison'],            habitat:'forest',      captureRate:120, rarity:'common',     biomeId:'swamp',    dropResource:'silk'},
  {id:15, name:'Dardargnan',  types:['bug','poison'],            habitat:'forest',      captureRate:45,  rarity:'uncommon',   biomeId:'swamp',    dropResource:'ecto'},
  {id:16, name:'Roucool',     types:['normal','flying'],         habitat:'grassland',   captureRate:255, rarity:'very_common',biomeId:'prairie',  dropResource:'feather'},
  {id:17, name:'Roucoups',    types:['normal','flying'],         habitat:'grassland',   captureRate:120, rarity:'common',     biomeId:'prairie',  dropResource:'feather'},
  {id:18, name:'Roucarnage',  types:['normal','flying'],         habitat:'grassland',   captureRate:45,  rarity:'uncommon',   biomeId:'prairie',  dropResource:'feather'},
  {id:19, name:'Rattata',     types:['normal'],                  habitat:'grassland',   captureRate:255, rarity:'very_common',biomeId:'prairie',  dropResource:'viande'},
  {id:20, name:'Rattatac',    types:['normal'],                  habitat:'grassland',   captureRate:127, rarity:'common',     biomeId:'prairie',  dropResource:'viande'},
  {id:21, name:'Piaf',        types:['normal','flying'],         habitat:'grassland',   captureRate:255, rarity:'very_common',biomeId:'prairie',  dropResource:'feather'},
  {id:22, name:'Rapasdepic',  types:['normal','flying'],         habitat:'grassland',   captureRate:120, rarity:'common',     biomeId:'prairie',  dropResource:'feather'},
  {id:23, name:'Abo',         types:['poison'],                  habitat:'grassland',   captureRate:255, rarity:'common',     biomeId:'prairie',  dropResource:'ecto'},
  {id:24, name:'Arbok',       types:['poison'],                  habitat:'grassland',   captureRate:90,  rarity:'uncommon',   biomeId:'prairie',  dropResource:'ecto'},
  {id:25, name:'Pikachu',     types:['electric'],                habitat:'forest',      captureRate:190, rarity:'common',     biomeId:'prairie',  dropResource:'spark'},
  {id:26, name:'Raichu',      types:['electric'],                habitat:'grassland',   captureRate:75,  rarity:'uncommon',   biomeId:'prairie',  dropResource:'spark'},
  {id:27, name:'Sabelette',   types:['ground'],                  habitat:'rough-terrain',captureRate:255,rarity:'common',     biomeId:'cave',     dropResource:'stone'},
  {id:28, name:'Sablaireau',  types:['ground'],                  habitat:'rough-terrain',captureRate:90, rarity:'uncommon',   biomeId:'cave',     dropResource:'stone'},
  {id:29, name:'Nidoran-F',   types:['poison'],                  habitat:'grassland',   captureRate:235, rarity:'common',     biomeId:'prairie',  dropResource:'ecto'},
  {id:30, name:'Nidorina',    types:['poison'],                  habitat:'grassland',   captureRate:120, rarity:'common',     biomeId:'prairie',  dropResource:'ecto'},
  {id:31, name:'Nidoqueen',   types:['poison','ground'],         habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'stone'},
  {id:32, name:'Nidoran-M',   types:['poison'],                  habitat:'grassland',   captureRate:235, rarity:'common',     biomeId:'prairie',  dropResource:'ecto'},
  {id:33, name:'Nidorino',    types:['poison'],                  habitat:'grassland',   captureRate:120, rarity:'common',     biomeId:'prairie',  dropResource:'ecto'},
  {id:34, name:'Nidoking',    types:['poison','ground'],         habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'stone'},
  {id:35, name:'Mélofée',     types:['fairy'],                   habitat:'grassland',   captureRate:150, rarity:'common',     biomeId:'prairie',  dropResource:'nectar'},
  {id:36, name:'Mélodelfe',   types:['fairy'],                   habitat:'grassland',   captureRate:50,  rarity:'uncommon',   biomeId:'prairie',  dropResource:'nectar'},
  {id:37, name:'Goupix',      types:['fire'],                    habitat:'grassland',   captureRate:190, rarity:'common',     biomeId:'volcano',  dropResource:'ember'},
  {id:38, name:'Feunard',     types:['fire'],                    habitat:'grassland',   captureRate:75,  rarity:'uncommon',   biomeId:'volcano',  dropResource:'ember'},
  {id:39, name:'Rondoudou',   types:['normal','fairy'],          habitat:'grassland',   captureRate:170, rarity:'common',     biomeId:'prairie',  dropResource:'milk'},
  {id:40, name:'Grodoudou',   types:['normal','fairy'],          habitat:'grassland',   captureRate:60,  rarity:'uncommon',   biomeId:'prairie',  dropResource:'milk'},
  {id:41, name:'Nosferapti',  types:['poison','flying'],         habitat:'cave',        captureRate:255, rarity:'very_common',biomeId:'cave',     dropResource:'ecto'},
  {id:42, name:'Nosféralto',  types:['poison','flying'],         habitat:'cave',        captureRate:90,  rarity:'common',     biomeId:'cave',     dropResource:'ecto'},
  {id:43, name:'Mystherbe',   types:['grass','poison'],          habitat:'grassland',   captureRate:255, rarity:'common',     biomeId:'prairie',  dropResource:'leaf'},
  {id:44, name:'Ortide',      types:['grass','poison'],          habitat:'grassland',   captureRate:120, rarity:'common',     biomeId:'prairie',  dropResource:'leaf'},
  {id:45, name:'Rafflesia',   types:['grass','poison'],          habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'nectar'},
  {id:46, name:'Paras',       types:['bug','grass'],             habitat:'forest',      captureRate:190, rarity:'common',     biomeId:'forest',   dropResource:'mushroom'},
  {id:47, name:'Parasect',    types:['bug','grass'],             habitat:'forest',      captureRate:75,  rarity:'uncommon',   biomeId:'forest',   dropResource:'mushroom'},
  {id:48, name:'Mimitoss',    types:['bug','poison'],            habitat:'grassland',   captureRate:190, rarity:'common',     biomeId:'prairie',  dropResource:'ecto'},
  {id:49, name:'Aéromite',    types:['bug','poison'],            habitat:'grassland',   captureRate:75,  rarity:'uncommon',   biomeId:'cave',     dropResource:'silk'},
  {id:50, name:'Taupiqueur',  types:['ground'],                  habitat:'grassland',   captureRate:255, rarity:'common',     biomeId:'cave',     dropResource:'stone'},
  {id:51, name:'Triopikeur',  types:['ground'],                  habitat:'grassland',   captureRate:100, rarity:'common',     biomeId:'cave',     dropResource:'stone'},
  {id:52, name:'Miaouss',     types:['normal'],                  habitat:'urban',       captureRate:255, rarity:'common',     biomeId:'prairie',  dropResource:'viande'},
  {id:53, name:'Persian',     types:['normal'],                  habitat:'urban',       captureRate:90,  rarity:'uncommon',   biomeId:'prairie',  dropResource:'viande'},
  {id:54, name:'Psykokwak',   types:['water'],                   habitat:'waters-edge', captureRate:190, rarity:'common',     biomeId:'swamp',    dropResource:'water'},
  {id:55, name:'Akwakwak',    types:['water'],                   habitat:'waters-edge', captureRate:75,  rarity:'uncommon',   biomeId:'swamp',    dropResource:'water'},
  {id:56, name:'Férosinge',   types:['fighting'],                habitat:'mountain',    captureRate:190, rarity:'common',     biomeId:'mountain', dropResource:'viande'},
  {id:57, name:'Colossinge',  types:['fighting'],                habitat:'mountain',    captureRate:75,  rarity:'uncommon',   biomeId:'mountain', dropResource:'viande'},
  {id:58, name:'Caninos',     types:['fire'],                    habitat:'grassland',   captureRate:190, rarity:'common',     biomeId:'volcano',  dropResource:'ember'},
  {id:59, name:'Arcanin',     types:['fire'],                    habitat:'grassland',   captureRate:75,  rarity:'uncommon',   biomeId:'volcano',  dropResource:'ember'},
  {id:60, name:'Ptitard',     types:['water'],                   habitat:'waters-edge', captureRate:255, rarity:'common',     biomeId:'swamp',    dropResource:'water'},
  {id:61, name:'Têtarte',     types:['water'],                   habitat:'waters-edge', captureRate:120, rarity:'common',     biomeId:'swamp',    dropResource:'water'},
  {id:62, name:'Tartard',     types:['water','fighting'],        habitat:'waters-edge', captureRate:45,  rarity:'uncommon',   biomeId:'swamp',    dropResource:'shell'},
  {id:63, name:'Abra',        types:['psychic'],                 habitat:'urban',       captureRate:200, rarity:'common',     biomeId:'ruins',    dropResource:'mushroom'},
  {id:64, name:'Kadabra',     types:['psychic'],                 habitat:'urban',       captureRate:100, rarity:'uncommon',   biomeId:'ruins',    dropResource:'mushroom'},
  {id:65, name:'Alakazam',    types:['psychic'],                 habitat:'urban',       captureRate:50,  rarity:'uncommon',   biomeId:'ruins',    dropResource:'mushroom'},
  {id:66, name:'Machoc',      types:['fighting'],                habitat:'mountain',    captureRate:180, rarity:'common',     biomeId:'mountain', dropResource:'stone'},
  {id:67, name:'Machopeur',   types:['fighting'],                habitat:'mountain',    captureRate:90,  rarity:'common',     biomeId:'mountain', dropResource:'stone'},
  {id:68, name:'Mackogneur',  types:['fighting'],                habitat:'mountain',    captureRate:45,  rarity:'rare',       biomeId:'mountain', dropResource:'stone'},
  {id:69, name:'Chétiflor',   types:['grass','poison'],          habitat:'grassland',   captureRate:255, rarity:'common',     biomeId:'prairie',  dropResource:'leaf'},
  {id:70, name:'Boustiflor',  types:['grass','poison'],          habitat:'grassland',   captureRate:120, rarity:'common',     biomeId:'prairie',  dropResource:'leaf'},
  {id:71, name:'Empiflor',    types:['grass','poison'],          habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'nectar'},
  {id:72, name:'Tentacool',   types:['water','poison'],          habitat:'sea',         captureRate:190, rarity:'common',     biomeId:'coast',    dropResource:'shell'},
  {id:73, name:'Tentacruel',  types:['water','poison'],          habitat:'sea',         captureRate:60,  rarity:'uncommon',   biomeId:'coast',    dropResource:'shell'},
  {id:74, name:'Racaillou',   types:['rock','ground'],           habitat:'mountain',    captureRate:255, rarity:'common',     biomeId:'cave',     dropResource:'stone'},
  {id:75, name:'Gravalanch',  types:['rock','ground'],           habitat:'mountain',    captureRate:120, rarity:'common',     biomeId:'cave',     dropResource:'stone'},
  {id:76, name:'Grolem',      types:['rock','ground'],           habitat:'mountain',    captureRate:45,  rarity:'rare',       biomeId:'cave',     dropResource:'stardust'},
  {id:77, name:'Ponyta',      types:['fire'],                    habitat:'grassland',   captureRate:190, rarity:'common',     biomeId:'volcano',  dropResource:'ember'},
  {id:78, name:'Galopa',      types:['fire'],                    habitat:'grassland',   captureRate:60,  rarity:'uncommon',   biomeId:'volcano',  dropResource:'ember'},
  {id:79, name:'Ramoloss',    types:['water','psychic'],         habitat:'waters-edge', captureRate:190, rarity:'common',     biomeId:'swamp',    dropResource:'water'},
  {id:80, name:'Flagadoss',   types:['water','psychic'],         habitat:'waters-edge', captureRate:75,  rarity:'uncommon',   biomeId:'swamp',    dropResource:'shell'},
  {id:81, name:'Magnéti',     types:['electric','steel'],        habitat:'mountain',    captureRate:190, rarity:'common',     biomeId:'mountain', dropResource:'spark'},
  {id:82, name:'Magnéton',    types:['electric','steel'],        habitat:'mountain',    captureRate:60,  rarity:'uncommon',   biomeId:'mountain', dropResource:'spark'},
  {id:83, name:'Canarticho',  types:['normal','flying'],         habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'feather'},
  {id:84, name:'Doduo',       types:['normal','flying'],         habitat:'grassland',   captureRate:190, rarity:'common',     biomeId:'prairie',  dropResource:'feather'},
  {id:85, name:'Dodrio',      types:['normal','flying'],         habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'feather'},
  {id:86, name:'Otaria',      types:['water'],                   habitat:'sea',         captureRate:190, rarity:'common',     biomeId:'coast',    dropResource:'water'},
  {id:87, name:'Lamantine',   types:['water','ice'],             habitat:'sea',         captureRate:75,  rarity:'uncommon',   biomeId:'coast',    dropResource:'water'},
  {id:88, name:'Tadmorv',     types:['poison'],                  habitat:'urban',       captureRate:190, rarity:'common',     biomeId:'swamp',    dropResource:'ecto'},
  {id:89, name:'Grotadmorv',  types:['poison'],                  habitat:'urban',       captureRate:75,  rarity:'uncommon',   biomeId:'swamp',    dropResource:'ecto'},
  {id:90, name:'Amonita',     types:['water','rock'],            habitat:'sea',         captureRate:190, rarity:'common',     biomeId:'coast',    dropResource:'shell'},
  {id:91, name:'Amonistar',   types:['water','rock'],            habitat:'sea',         captureRate:60,  rarity:'uncommon',   biomeId:'coast',    dropResource:'stardust'},
  {id:92, name:'Fantominus',  types:['ghost','poison'],          habitat:'urban',       captureRate:190, rarity:'common',     biomeId:'ruins',    dropResource:'ecto'},
  {id:93, name:'Spectrum',    types:['ghost','poison'],          habitat:'urban',       captureRate:90,  rarity:'common',     biomeId:'ruins',    dropResource:'ecto'},
  {id:94, name:'Ectoplasma',  types:['ghost','poison'],          habitat:'urban',       captureRate:45,  rarity:'rare',       biomeId:'ruins',    dropResource:'ecto'},
  {id:95, name:'Onix',        types:['rock','ground'],           habitat:'mountain',    captureRate:45,  rarity:'rare',       biomeId:'cave',     dropResource:'stardust'},
  {id:96, name:'Soporifik',   types:['psychic'],                 habitat:'grassland',   captureRate:190, rarity:'common',     biomeId:'ruins',    dropResource:'mushroom'},
  {id:97, name:'Hypno',       types:['psychic'],                 habitat:'grassland',   captureRate:75,  rarity:'uncommon',   biomeId:'ruins',    dropResource:'mushroom'},
  {id:98, name:'Krabby',      types:['water'],                   habitat:'sea',         captureRate:225, rarity:'common',     biomeId:'coast',    dropResource:'shell'},
  {id:99, name:'Krabboss',    types:['water'],                   habitat:'sea',         captureRate:60,  rarity:'uncommon',   biomeId:'coast',    dropResource:'shell'},
  {id:100,name:'Voltorbe',    types:['electric'],                habitat:'grassland',   captureRate:190, rarity:'common',     biomeId:'prairie',  dropResource:'spark'},
  {id:101,name:'Électrode',   types:['electric'],                habitat:'grassland',   captureRate:60,  rarity:'uncommon',   biomeId:'prairie',  dropResource:'spark'},
  {id:102,name:'Noeunoeuf',   types:['grass','psychic'],         habitat:'grassland',   captureRate:90,  rarity:'uncommon',   biomeId:'forest',   dropResource:'leaf'},
  {id:103,name:'Noadkoko',    types:['grass','psychic'],         habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'forest',   dropResource:'nectar'},
  {id:104,name:'Osselait',    types:['ground'],                  habitat:'grassland',   captureRate:190, rarity:'common',     biomeId:'cave',     dropResource:'stone'},
  {id:105,name:'Ossatueur',   types:['ground'],                  habitat:'grassland',   captureRate:75,  rarity:'uncommon',   biomeId:'cave',     dropResource:'stone'},
  {id:106,name:'Kicklee',     types:['fighting'],                habitat:'urban',       captureRate:45,  rarity:'rare',       biomeId:'mountain', dropResource:'viande'},
  {id:107,name:'Tygnon',      types:['fighting'],                habitat:'urban',       captureRate:45,  rarity:'rare',       biomeId:'mountain', dropResource:'viande'},
  {id:108,name:'Excelangue',  types:['normal'],                  habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'viande'},
  {id:109,name:'Smogo',       types:['poison'],                  habitat:'urban',       captureRate:190, rarity:'common',     biomeId:'swamp',    dropResource:'ecto'},
  {id:110,name:'Smogogo',     types:['poison'],                  habitat:'urban',       captureRate:75,  rarity:'uncommon',   biomeId:'swamp',    dropResource:'ecto'},
  {id:111,name:'Rhinocorne',  types:['ground','rock'],           habitat:'grassland',   captureRate:120, rarity:'common',     biomeId:'cave',     dropResource:'stone'},
  {id:112,name:'Rhinoféros',  types:['ground','rock'],           habitat:'grassland',   captureRate:60,  rarity:'uncommon',   biomeId:'cave',     dropResource:'stardust'},
  {id:113,name:'Leveinard',   types:['normal'],                  habitat:'grassland',   captureRate:30,  rarity:'very_rare',  biomeId:'prairie',  dropResource:'milk'},
  {id:114,name:'Saquedeneu',  types:['grass'],                   habitat:'forest',      captureRate:45,  rarity:'uncommon',   biomeId:'forest',   dropResource:'leaf'},
  {id:115,name:'Kangourex',   types:['normal'],                  habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'viande'},
  {id:116,name:'Hypotrempe',  types:['water'],                   habitat:'sea',         captureRate:225, rarity:'common',     biomeId:'swamp',    dropResource:'water'},
  {id:117,name:'Hypocéan',    types:['water'],                   habitat:'sea',         captureRate:75,  rarity:'uncommon',   biomeId:'swamp',    dropResource:'water'},
  {id:118,name:'Poissirène',  types:['water'],                   habitat:'waters-edge', captureRate:225, rarity:'common',     biomeId:'coast',    dropResource:'water'},
  {id:119,name:'Poissoroy',   types:['water'],                   habitat:'waters-edge', captureRate:60,  rarity:'uncommon',   biomeId:'coast',    dropResource:'water'},
  {id:120,name:'Stari',       types:['water'],                   habitat:'sea',         captureRate:225, rarity:'common',     biomeId:'coast',    dropResource:'shell'},
  {id:121,name:'Staross',     types:['water','psychic'],         habitat:'sea',         captureRate:60,  rarity:'uncommon',   biomeId:'coast',    dropResource:'stardust'},
  {id:122,name:'M. Mime',     types:['psychic','fairy'],         habitat:'urban',       captureRate:45,  rarity:'rare',       biomeId:'ruins',    dropResource:'mushroom'},
  {id:123,name:'Insécateur',  types:['bug','flying'],            habitat:'forest',      captureRate:45,  rarity:'rare',       biomeId:'forest',   dropResource:'silk'},
  {id:124,name:'Lippoutou',   types:['ice','psychic'],           habitat:'urban',       captureRate:45,  rarity:'rare',       biomeId:'mountain', dropResource:'mushroom'},
  {id:125,name:'Élektek',     types:['electric'],                habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'mountain', dropResource:'spark'},
  {id:126,name:'Magmar',      types:['fire'],                    habitat:'mountain',    captureRate:45,  rarity:'rare',       biomeId:'volcano',  dropResource:'ember'},
  {id:127,name:'Scarabrute',  types:['bug'],                     habitat:'forest',      captureRate:45,  rarity:'rare',       biomeId:'forest',   dropResource:'silk'},
  {id:128,name:'Tauros',      types:['normal'],                  habitat:'grassland',   captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'viande'},
  {id:129,name:'Magicarpe',   types:['water'],                   habitat:'sea',         captureRate:255, rarity:'very_common',biomeId:'coast',    dropResource:'water'},
  {id:130,name:'Léviator',    types:['water','flying'],          habitat:'sea',         captureRate:45,  rarity:'very_rare',  biomeId:'coast',    dropResource:'shell'},
  {id:131,name:'Lokhlass',    types:['water','ice'],             habitat:'sea',         captureRate:45,  rarity:'rare',       biomeId:'mountain', dropResource:'water'},
  {id:132,name:'Métamorph',   types:['normal'],                  habitat:'grassland',   captureRate:35,  rarity:'very_rare',  biomeId:'ruins',    dropResource:'mushroom'},
  {id:133,name:'Évoli',       types:['normal'],                  habitat:'urban',       captureRate:45,  rarity:'uncommon',   biomeId:'prairie',  dropResource:'viande'},
  {id:134,name:'Aquali',      types:['water'],                   habitat:'urban',       captureRate:45,  rarity:'rare',       biomeId:'coast',    dropResource:'water'},
  {id:135,name:'Voltali',     types:['electric'],                habitat:'urban',       captureRate:45,  rarity:'rare',       biomeId:'prairie',  dropResource:'spark'},
  {id:136,name:'Pyroli',      types:['fire'],                    habitat:'urban',       captureRate:45,  rarity:'rare',       biomeId:'volcano',  dropResource:'ember'},
  {id:137,name:'Porygon',     types:['normal'],                  habitat:'urban',       captureRate:45,  rarity:'very_rare',  biomeId:'ruins',    dropResource:'spark'},
  {id:138,name:'Amonita-f',   types:['rock','water'],            habitat:'sea',         captureRate:45,  rarity:'rare',       biomeId:'coast',    dropResource:'shell'},
  {id:139,name:'Amonistar-f', types:['rock','water'],            habitat:'sea',         captureRate:45,  rarity:'rare',       biomeId:'coast',    dropResource:'stardust'},
  {id:140,name:'Kabuto',      types:['rock','water'],            habitat:'sea',         captureRate:45,  rarity:'rare',       biomeId:'coast',    dropResource:'stone'},
  {id:141,name:'Kabutops',    types:['rock','water'],            habitat:'sea',         captureRate:45,  rarity:'rare',       biomeId:'coast',    dropResource:'stardust'},
  {id:142,name:'Aérodactyl',  types:['rock','flying'],           habitat:'mountain',    captureRate:45,  rarity:'very_rare',  biomeId:'mountain', dropResource:'stardust'},
  {id:143,name:'Ronflex',     types:['normal'],                  habitat:'grassland',   captureRate:25,  rarity:'very_rare',  biomeId:'prairie',  dropResource:'milk'},
  {id:144,name:'Artikodin',   types:['ice','flying'],            habitat:'rare',        captureRate:3,   rarity:'legendary',  biomeId:'mountain', dropResource:'stone'},
  {id:145,name:'Électhor',    types:['electric','flying'],       habitat:'rare',        captureRate:3,   rarity:'legendary',  biomeId:'mountain', dropResource:'spark'},
  {id:146,name:'Sulfura',     types:['fire','flying'],           habitat:'rare',        captureRate:3,   rarity:'legendary',  biomeId:'volcano',  dropResource:'ember'},
  {id:147,name:'Minidraco',   types:['dragon'],                  habitat:'waters-edge', captureRate:45,  rarity:'very_rare',  biomeId:'coast',    dropResource:'stardust'},
  {id:148,name:'Draco',       types:['dragon'],                  habitat:'waters-edge', captureRate:45,  rarity:'very_rare',  biomeId:'coast',    dropResource:'stardust'},
  {id:149,name:'Dracolosse',  types:['dragon','flying'],         habitat:'waters-edge', captureRate:45,  rarity:'very_rare',  biomeId:'coast',    dropResource:'stardust'},
  {id:150,name:'Mewtwo',      types:['psychic'],                 habitat:'rare',        captureRate:3,   rarity:'legendary',  biomeId:'ruins',    dropResource:'mushroom'},
  {id:151,name:'Mew',         types:['psychic'],                 habitat:'rare',        captureRate:45,  rarity:'legendary',  biomeId:'ruins',    dropResource:'nectar'},
]
```

---

## SECTION 7 — METTRE À JOUR INITIAL_ELEVAGE

Pour chaque Pokémon de INITIAL_ELEVAGE, trouver son id dans POKEDEX et mettre à jour drop.resourceId, drop.icon, drop.label.

Exemple :
```ts
// Salamèche (id:4) -> dropResource:'ember'
drop: { resourceId:'ember', icon:'🔥', label:'Braise ardente', t: Date.now() + 3600000 }

// Pikachu (id:25) -> dropResource:'spark'  
drop: { resourceId:'spark', icon:'⚡', label:'Charge électrique', t: Date.now() + 3600000 }
```

---

## VÉRIFICATIONS FINALES

1. npx tsc --noEmit — zéro erreur
2. Chaque ingredient.id dans RECIPES existe dans INITIAL_RESOURCES
3. Chaque output.id dans RECIPES existe dans INITIAL_RESOURCES
4. Chaque unlockedBy dans RECIPES référence un ID existant dans TECH_NODES
5. Chaque requires dans TECH_NODES référence des IDs existants dans TECH_NODES
6. Chaque biomeId dans POKEDEX référence un id existant dans BIOMES
7. Chaque dropResource dans POKEDEX référence un id existant dans INITIAL_RESOURCES
8. Chaque id dans dex[] des BIOMES référence un id existant dans POKEDEX
9. penExtensions persisté correctement — recharger la page conserve la capacité
10. La formule nextPenCost(n) retourne des valeurs croissantes à chaque extension

---

## SECTION 8 — CORRECTIFS GAMEPLAY & BUGS UI

### F-01 · Piège : seule la baie influence les apparitions (pas la Pokéball)
**Fichier :** `app/biomes/[slug]/page.tsx` + `lib/game-context.tsx`

La Pokéball ne doit intervenir QUE dans le taux de capture, jamais dans les apparitions.

```ts
// Dans le panneau du piège, retirer le sélecteur de Pokéball
// Garder uniquement : trapBait (baie) + durée
// Dans seedSpawns() et le calcul d'apparitions, n'utiliser que trapBait

// Dans le GameProvider, simplifier trapConfig :
trapBait: BaitId | null   // seule variable influençant les apparitions
// trapBall reste disponible pour l'écran de capture uniquement
```

Dans l'UI du biome, afficher uniquement :
- "Appât actif : [icône baie] [nom baie]" ou "Aucun appât"
- Timer du piège
- Bouton "Modifier l'appât"

Le choix de Pokéball se fait uniquement sur l'écran de capture (`app/biomes/[slug]/capture/page.tsx`).

---

### F-02 · Silhouettes : Pokémon non découverts doivent être en ombre
**Fichier :** `app/biomes/[slug]/page.tsx` + `components/ui.tsx`

Le bug vient probablement de `dexFound` non lu depuis le GameProvider state (lu depuis `b.dexFound` statique).

```ts
// Dans le composant de spawn, vérifier correctement :
const { dexFound } = useGame()
const isDiscovered = dexFound[biome.id]?.has(pokemon.id) ?? false

// Dans PokeSprite ou le composant de spawn :
<img
  src={sprite(pokemon.id)}
  style={{ filter: isDiscovered ? 'none' : 'brightness(0)' }}
/>
```

Vérifier aussi que `markSeen` est bien appelé au moment de l'apparition (pas seulement à la capture).
Un Pokémon doit passer de silhouette à sprite normal dès qu'il apparaît dans le biome pour la première fois.

---

### F-03 · Heure des biomes en temps réel
**Fichier :** `lib/game-context.tsx` + `app/biomes/page.tsx` + `app/biomes/[slug]/page.tsx`

```ts
// Dans le GameProvider — ajouter gameHour au state :
const [gameHour, setGameHour] = useState(() => new Date().getHours())

useEffect(() => {
  const id = setInterval(() => {
    setGameHour(new Date().getHours())
  }, 60_000) // mise à jour chaque minute
  return () => clearInterval(id)
}, [])

const isNight = gameHour >= 20 || gameHour < 6

// Exposer gameHour et isNight depuis le contexte
// Dans les cartes biome et l'en-tête du biome, lire gameHour depuis useGame()
// Remplacer toute valeur d'heure hardcodée par {gameHour}h00
```

---

### F-04 · XP à la capture — basée sur la rareté du Pokémon
**Fichier :** `app/biomes/[slug]/capture/page.tsx` + `lib/game-context.tsx`

```ts
// Créer une fonction utilitaire dans lib/game-context.tsx :
function xpFromCapture(pokemon: Pokemon): number {
  // Basé sur le captureRate officiel — plus rare = plus d'XP
  if (pokemon.captureRate <= 3)   return 100  // Légendaire
  if (pokemon.captureRate <= 9)   return 60   // Très rare
  if (pokemon.captureRate <= 45)  return 30   // Rare
  if (pokemon.captureRate <= 99)  return 15   // Peu commun
  if (pokemon.captureRate <= 199) return 8    // Commun
  return 3                                     // Très commun
}

// Dans doThrow(), en cas de succès :
gainXP(xpFromCapture(selectedPokemon))
```

---

### F-05 · Hyper Ball verrouillée jusqu'au déblocage de la tech CA-1
**Fichier :** `lib/data.ts` — RECIPES

Ajouter `unlockedBy` sur les recettes de Pokéballs avancées :

```ts
{ id:'superball',  ..., unlockedBy: null  },   // disponible dès le départ
{ id:'hyperball',  ..., unlockedBy: 'CA-1' },  // nécessite CA-1
{ id:'nightball',  ..., unlockedBy: 'CA-1' },  // nécessite CA-1
{ id:'chronoball', ..., unlockedBy: 'CA-2' },  // nécessite CA-2 (inchangé)
{ id:'floreball',  ..., unlockedBy: 'CR-1' },  // nécessite CR-1 (inchangé)
```

---

### F-06 · Tech "Couveuse" débloquée si "Mangeoire" (EL-1) est active
**Fichier :** `lib/data.ts` — TECH_NODES + `app/tech/page.tsx`

Vérifier les `requires` de chaque nœud. Le nœud "Couveuse" (probablement EL-3 ou un nœud lié à la reproduction) doit avoir `requires: ['EL-2']` et non `requires: []`.

Vérifier l'intégralité de l'arbre : aucun nœud de niveau 2+ ne doit avoir `requires: []`.
Corriger tous les nœuds dont les prérequis sont vides alors qu'ils devraient en avoir.

---

### F-07 · Aucune technologie débloquée au démarrage
**Fichier :** `lib/game-context.tsx`

```ts
// L'état initial du tech tree doit tout avoir à 'lock' :
const INITIAL_TECH_STATE: Record<string, 'lock' | 'avail' | 'on'> = Object.fromEntries(
  TECH_NODES.map(n => [n.id, n.requires.length === 0 ? 'avail' : 'lock'])
)
// 'avail' = racines de chaque branche (EX-1, EL-1, CA-1, CR-1)
// 'lock'  = tous les autres
// Aucun nœud ne doit être 'on' au démarrage
```

Vérifier que `INITIAL_TECH_STATE` ou son équivalent est bien utilisé à l'init du GameProvider et non surchargé par un localStorage corrompu.
Si nécessaire, ajouter une migration : si `pk:techState` contient des nœuds 'on' non gagnés légitimement, le réinitialiser.

---

### F-08 · Points tech à 0 au démarrage
**Fichier :** `lib/game-context.tsx`

```ts
// L'état initial :
techPoints: 0  // jamais de points avant le premier niveau

// Dans gainXP(), le level-up accorde 1 point tech :
if (newXP >= xpToNext) {
  gainTechPoints(1)
  return { ...prev, xp: newXP - xpToNext, level: prev.level + 1 }
}
```

Si le localStorage contient des `techPoints > 0` alors que `trainer.level === 1`, réinitialiser `techPoints` à 0 au chargement.

---

### F-09 · Biome "Marécage Brumeux" verrouillé jusqu'au niveau requis
**Fichier :** `lib/data.ts` — BIOMES + `app/biomes/page.tsx`

Le déverrouillage des biomes se fait par niveau (`unlockLevel`), pas par technologie.
Vérifier que l'affichage dans `/biomes` compare bien `trainer.level >= biome.unlockLevel`.

```ts
// Dans app/biomes/page.tsx :
const isLocked = trainer.level < biome.unlockLevel

// Le Marécage doit avoir unlockLevel: 6
// Si le joueur est niveau 1 au démarrage, seuls forest et prairie sont accessibles
```

Si un biome est déverrouillé sans raison, c'est probablement que `unlockLevel` est à 0 dans les données ou que la condition de comparaison est inversée.

---

### F-10 · Craft : "Verrouillé" et "En stock" ne doivent pas se superposer
**Fichier :** `app/craft/page.tsx`

```tsx
// Logique d'affichage conditionnelle :
const locked = isLocked(recipe)
const craftable = !locked && hasEnoughResources(recipe)
const inStock = inventory.resources.some(r =>
  r.id === recipe.output.id && r.qty > 0
)

// Dans le rendu de la RecipeCard :
{locked ? (
  <span className="pill">🔒 Verrouillé — {recipe.unlockedBy}</span>
) : (
  <>
    {inStock && <span className="pill green">En stock ({getQty(recipe.output.id)})</span>}
    <button disabled={!craftable} onClick={() => craft(recipe.id)}>
      Crafter ×1
    </button>
  </>
)}
// Ne jamais afficher "En stock" si locked === true
```

---

### F-11 · Taux de capture basés sur captureRate officiel + baie + Pokéball
**Fichier :** `app/biomes/[slug]/capture/page.tsx`

Remplacer la formule actuelle par celle-ci :

```ts
function computeRate(pokemon: Pokemon, ball: BallId, bait: BaitId | null, waited: number, isNight: boolean, trustScore: number, hasTechCA1: boolean): number {
  // 1. Base officielle normalisée (0–1)
  const base = pokemon.captureRate / 255

  // 2. Multiplicateur Pokéball
  const ballMult: Record<BallId, number> = {
    pokeball:   1.0,
    superball:  1.5,
    hyperball:  2.0,
    nightball:  isNight ? 3.0 : 1.0,
    chronoball: Math.min(1.0 + Math.floor(waited / 60) * 0.1, 4.0),
    floreball:  2.5,  // géré à part (bonus biome)
  }
  const bm = ballMult[ball] ?? 1.0

  // 3. Multiplicateur baie (influence capture, pas apparitions)
  const baitCaptureMult: Record<string, number> = {
    bait_oran:   1.1,
    bait_sitrus: 1.15,
    bait_kika:   1.2,
    bait_floral: 1.1,
    bait_water:  1.1,
    bait_cave:   1.1,
    bait_night:  isNight ? 1.4 : 1.0,
    sweet:       1.15,
  }
  const bm2 = bait ? (baitCaptureMult[bait] ?? 1.0) : 1.0

  // 4. Bonus tech CA-1
  const techBonus = hasTechCA1 ? 1.1 : 1.0

  // 5. Confiance du biome (0.5 à 1.0)
  const trustMult = 0.5 + (trustScore / 100) * 0.5

  const raw = base * bm * bm2 * techBonus * trustMult
  return Math.min(Math.round(raw * 100), 95)
}
```

---

### F-12 · Fiche Pokémon : remplacer ATK/DEF par la ressource droppée
**Fichier :** `app/biomes/[slug]/capture/page.tsx`

```tsx
// Supprimer les lignes ATK et DEF
// Ajouter à la place :
const dropRes = INITIAL_RESOURCES.find(r => r.id === pokemon.dropResource)

<div style={{ display:'flex', alignItems:'center', gap:8 }}>
  <span style={{ fontSize:11, color:'var(--ink3)', width:80 }}>Ressource</span>
  <span>{dropRes?.icon} {dropRes?.label}</span>
</div>
```

HP et VIT peuvent être conservés comme indicateurs visuels du Pokémon.

---

### F-13 · Bonus XP pour complétion du Pokédex d'un biome
**Fichier :** `lib/game-context.tsx` + `app/biomes/[slug]/page.tsx`

```ts
// Dans markSeen(), après avoir ajouté le Pokémon au dexFound du biome :
function markSeen(biomeId: string, pokemonId: number) {
  setDexFound(prev => {
    const current = prev[biomeId] ?? new Set()
    if (current.has(pokemonId)) return prev
    const updated = new Set(current).add(pokemonId)

    // Vérifier si le Pokédex du biome est complet
    const biome = BIOMES.find(b => b.id === biomeId)
    if (biome && updated.size === biome.dex.length) {
      gainXP(50)  // bonus complétion biome
      // Optionnel : déclencher une notification "Pokédex [Biome] complété !"
    }

    return { ...prev, [biomeId]: updated }
  })
}
```

---

### F-14 · feedAll/waterAll : ne nourrit que les Pokémon qui ont réellement faim/soif
**Fichier :** `lib/game-context.tsx`

```ts
function feedAll() {
  setElevage(prev => {
    // Trier par faim croissante (plus affamés en premier)
    const sorted = [...prev].sort((a, b) => a.faim - b.faim)
    const hungry = sorted.filter(e => e.faim < 1.0)  // ignorer ceux à 100%

    const berryId = trapBait ?? 'oran'
    const available = getQty(berryId)
    const used = Math.min(hungry.length, available)

    if (used === 0) return prev

    addRes(berryId, -used)

    const fedIds = new Set(hungry.slice(0, used).map(e => e.id + e.nick))
    return prev.map(e =>
      fedIds.has(e.id + e.nick) ? { ...e, faim: 1.0 } : e
    )
  })
}

function waterAll() {
  setElevage(prev => {
    const thirsty = [...prev]
      .sort((a, b) => a.soif - b.soif)
      .filter(e => e.soif < 1.0)  // ignorer ceux à 100%

    const available = getQty('water')
    const used = Math.min(thirsty.length, available)

    if (used === 0) return prev

    addRes('water', -used)

    const wateredIds = new Set(thirsty.slice(0, used).map(e => e.id + e.nick))
    return prev.map(e =>
      wateredIds.has(e.id + e.nick) ? { ...e, soif: 1.0 } : e
    )
  })
}
```

---

### F-15 · Délai de drop croissant selon le bonheur
**Fichier :** `lib/game-context.tsx` (drop ticker)

```ts
// Quand un drop est réinitialisé, calculer le prochain délai selon le bonheur :
const BASE_DROP_INTERVAL = 3600_000  // 1h à bonheur 100%

function nextDropDelay(bonheur: number): number {
  // bonheur 1.0 → 1h  (×1.0)
  // bonheur 0.8 → 1h15 (×1.25)
  // bonheur 0.5 → 2h  (×2.0)
  // bonheur 0.0 → 4h  (×4.0)
  const mult = 1 + (1 - bonheur) * 3  // de 1.0 à 4.0
  return Math.round(BASE_DROP_INTERVAL * mult)
}

// Dans le ticker, au moment du drop :
const delay = nextDropDelay(pokemon.bonheur)
setElevage(prev => prev.map(e =>
  e.id === dropping.id
    ? { ...e, drop: { ...e.drop, t: Date.now() + delay } }
    : e
))
```

---

### F-16 · Bonheur décroît en parallèle de faim et soif
**Fichier :** `lib/game-context.tsx` (décroissance des jauges)

```ts
const DECAY_PER_SECOND = {
  soif:    1 / (60 * 30),    // vide en 30min
  faim:    1 / (60 * 60),    // vide en 60min
  bonheur: 1 / (60 * 75),    // vide en 75min (légèrement plus lent)
  sante:   1 / (60 * 120),   // vide en 2h (seulement si faim ou soif = 0)
}

// Dans le ticker setInterval(1000) :
setElevage(prev => prev.map(e => ({
  ...e,
  soif:    Math.max(0, e.soif - DECAY_PER_SECOND.soif),
  faim:    Math.max(0, e.faim - DECAY_PER_SECOND.faim),
  bonheur: Math.max(0, e.bonheur - DECAY_PER_SECOND.bonheur),  // toujours décline
  sante: (e.faim <= 0 || e.soif <= 0)
    ? Math.max(0, e.sante - DECAY_PER_SECOND.sante)
    : Math.min(1, e.sante + 1 / (60 * 120)),  // remonte doucement si bien nourri
})))
```

---

### F-17 · Confiance des biomes décroît à chaque capture
**Fichier :** `lib/game-context.tsx` + `app/biomes/[slug]/capture/page.tsx`

La confiance doit être dans le state global (pas local à la page).

```ts
// Dans le GameProvider state :
biomeTrust: Record<string, number>  // { forest: 100, prairie: 100, ... }

// Initialisation :
const INITIAL_TRUST = Object.fromEntries(BIOMES.map(b => [b.id, 100]))

// Dans addToElevage() ou doThrow() en cas de succès :
setBiomeTrust(prev => ({
  ...prev,
  [currentBiomeId]: Math.max(0, (prev[currentBiomeId] ?? 100) - 8)
}))

// Régénération passive — dans le ticker (toutes les 60s) :
setBiomeTrust(prev =>
  Object.fromEntries(
    Object.entries(prev).map(([id, trust]) => [id, Math.min(100, trust + 0.5)])
  )
)

// Persister en localStorage
// Exposer biomeTrust depuis le contexte
// Dans app/biomes/page.tsx et app/biomes/[slug]/page.tsx, lire biomeTrust[biome.id]
```

---

### F-18 · XP de vente proportionnelle à la rareté
**Fichier :** `lib/game-context.tsx` — fonction sellPokemon()

```ts
function xpFromSell(pokemon: Pokemon): number {
  // Même barème que la capture, légèrement réduit (vendre est moins méritoire)
  if (pokemon.captureRate <= 3)   return 60
  if (pokemon.captureRate <= 9)   return 40
  if (pokemon.captureRate <= 45)  return 20
  if (pokemon.captureRate <= 99)  return 10
  if (pokemon.captureRate <= 199) return 5
  return 2
}

function sellPokemon(elevageId: string) {
  const entry = elevage.find(e => e.id + e.nick === elevageId)
  if (!entry || entry.isStarter) return

  const pokemon = POKEDEX.find(p => p.id === entry.id)
  if (pokemon) gainXP(xpFromSell(pokemon))

  setElevage(prev => prev.filter(e => e.id + e.nick !== elevageId))
}
```

---

### F-19 · Découverte globale : capturer un Pokémon le marque vu dans tous ses biomes
**Fichier :** `lib/game-context.tsx` — fonction addToElevage() ou doThrow()

```ts
// Après une capture réussie, marquer le Pokémon comme découvert
// dans TOUS les biomes où il apparaît (pas seulement le biome actuel) :

function markSeenEverywhere(pokemonId: number) {
  const biomesWithPokemon = BIOMES.filter(b => b.dex.includes(pokemonId))
  setDexFound(prev => {
    const updated = { ...prev }
    for (const biome of biomesWithPokemon) {
      const current = prev[biome.id] ?? new Set()
      if (!current.has(pokemonId)) {
        updated[biome.id] = new Set(current).add(pokemonId)
        // Vérifier complétion biome (voir F-13)
        if (updated[biome.id].size === biome.dex.length) {
          gainXP(50)
        }
      }
    }
    return updated
  })
}

// Appeler markSeenEverywhere(pokemon.id) dans doThrow() en cas de succès
// (remplace ou complète le markSeen(currentBiomeId, pokemon.id) existant)
```

---

## VÉRIFICATIONS FINALES (mises à jour)

1. `npx tsc --noEmit` — zéro erreur
2. Chaque `ingredient.id` dans RECIPES existe dans INITIAL_RESOURCES
3. Chaque `output.id` dans RECIPES existe dans INITIAL_RESOURCES
4. Chaque `unlockedBy` dans RECIPES référence un ID existant dans TECH_NODES
5. Chaque `requires` dans TECH_NODES référence des IDs existants dans TECH_NODES
6. Chaque `biomeId` dans POKEDEX référence un `id` existant dans BIOMES
7. Chaque `dropResource` dans POKEDEX référence un `id` existant dans INITIAL_RESOURCES
8. Chaque `id` dans `dex[]` des BIOMES référence un `id` existant dans POKEDEX
9. `penExtensions` persisté — recharger la page conserve la capacité
10. La formule `nextPenCost(n)` retourne des valeurs croissantes
11. Aucun biome n'est accessible si `trainer.level < biome.unlockLevel`
12. Aucun nœud tech n'est `'on'` au démarrage d'une nouvelle partie
13. `techPoints === 0` pour un nouveau dresseur sans niveau gagné
14. Hyper Ball et Nuit Ball ne sont pas craftables sans CA-1
15. Le taux de capture affiche 0–95%, jamais 96–100%
16. feedAll ne consomme aucune ressource si tous les Pokémon sont à faim = 100%
17. La confiance d'un biome décroît bien après chaque capture et se régénère en idle
18. Un Pokémon capturé apparaît en sprite normal (non ombre) dans tous les biomes où il est présent
