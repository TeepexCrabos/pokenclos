# Référence complète — TECH_NODES

22 nœuds répartis en 4 branches. Coût en **techPoints** (TP).
Chaque nœud nécessite que ses prérequis soient débloqués.

Légende statut effet :
- ✅ **Implémenté** — l'effet est actif dans le code
- 🔧 **À implémenter** — décrit dans `effect` mais pas encore codé
- 🔑 **Verrou de donnée** — l'effet est une clé `unlockedBy` dans RECIPES/BIOMES

---

## Branche Exploration (EX)

### EX-1 — Clairière Sauvage
- **Coût :** 1 TP
- **Prérequis :** aucun (nœud racine)
- **Effet :** 🔑 Débloque l'accès au biome **Clairière** (`meadow`)
- **Implémentation :** `unlocksbiome: 'meadow'` — `app/biomes/page.tsx` vérifie `getTechState('EX-1') !== 'on'` pour verrouiller le biome
- **Liens sortants :** → EX-2, → EX-3

---

### EX-2 — Piège ×2
- **Coût :** 2 TP
- **Prérequis :** EX-1
- **Effet :** 🔧 Permet de poser deux pièges simultanément dans un même biome
- **Implémentation :** Non codé — le système de pièges n'existe plus (remplacé par les appâts)
- **Liens sortants :** → EX-4, → EX-5

---

### EX-3 — Radar biome
- **Coût :** 3 TP
- **Prérequis :** EX-1
- **Effet :** 🔧 Affiche les Pokémon présents dans un biome avant d'y entrer
- **Implémentation :** Non codé
- **Liens sortants :** → EX-4

---

### EX-4 — Caverne de Mica
- **Coût :** 4 TP
- **Prérequis :** EX-2 + EX-3
- **Effet :** 🔑 Débloque l'accès au biome **Caverne** (`cave`)
- **Implémentation :** `unlocksbiome: 'cave'` — même logique que EX-1
- **Liens sortants :** aucun (feuille)

---

### EX-5 — Confiance lente
- **Coût :** 3 TP
- **Prérequis :** EX-2
- **Effet :** 🔧 La décroissance de confiance est réduite de 50%
- **Implémentation :** Non codé — la confiance baisse actuellement de 5 fixes par échec de capture
- **Liens sortants :** aucun (feuille)

---

## Branche Élevage (EL)

### EL-1 — Jauges +30%
- **Coût :** 2 TP
- **Prérequis :** aucun (nœud racine)
- **Effet :** 🔧 Faim et Soif déclinent 30% moins vite
- **Implémentation :** Non codé — les constantes DECAY dans `game-context.tsx` ne vérifient pas EL-1
- **Liens sortants :** → EL-2, → EL-5, → EL-6, → EL-7

---

### EL-2 — Reproduction
- **Coût :** 2 TP
- **Prérequis :** EL-1
- **Effet :** 🔧 Débloque le système d'œufs
- **Implémentation :** Non codé — la reproduction (`tryBreed`) est accessible sans vérifier EL-2
- **Liens sortants :** → EL-3, → EL-4

---

### EL-3 — Incubation -25%
- **Coût :** 3 TP
- **Prérequis :** EL-2
- **Effet :** 🔧 Temps d'éclosion 2h → 1h30 (réduction de 25%)
- **Implémentation :** Non codé — `HATCH_DURATION` est une constante fixe dans `data.ts`
- **Liens sortants :** → EL-4

---

### EL-4 — Éclosion rare
- **Coût :** 4 TP
- **Prérequis :** EL-2 + EL-3
- **Effet :** 🔧 5% de chance de forme rare/chromatique à l'éclosion
- **Implémentation :** Non codé — aucun système de forme chromatique
- **Liens sortants :** aucun (feuille)

---

### EL-5 — Drops +1
- **Coût :** 2 TP
- **Prérequis :** EL-1
- **Effet :** ✅ +1 ressource par drop si le bonheur du Pokémon est ≥ 80%
- **Implémentation :** `game-context.tsx` ticker — `techStateRef.current['EL-5'] === 'on' && e.bonheur >= 0.8 ? 1 : 0` ajouté à la quantité du drop primaire
- **Liens sortants :** → EL-6

---

### EL-6 — Santé auto
- **Coût :** 3 TP
- **Prérequis :** EL-1 + EL-5
- **Effet :** 🔧 La santé se régénère automatiquement si Faim + Soif sont à 100%, toutes les 30 min
- **Implémentation :** Non codé
- **Liens sortants :** aucun (feuille)

---

### EL-7 — Enclos -30%
- **Coût :** 3 TP
- **Prérequis :** EL-1
- **Effet :** ✅ Réduit de 30% le coût en ressources de chaque extension d'enclos
- **Implémentation :** `app/elevage/page.tsx` — `el7Active` applique `Math.ceil(cost * 0.7)` sur stone/nut/silk ; `game-context.tsx` `nextPenCost()` et `extendPen()` vérifient aussi `getTechState('EL-7')`
- **Liens sortants :** aucun (feuille)

---

## Branche Capture (CA)

### CA-1 — Taux +10%
- **Coût :** 1 TP
- **Prérequis :** aucun (nœud racine)
- **Effet :** ✅ +10% sur le taux de capture final (multiplicateur ×1.1)
- **Implémentation :** `app/biomes/[slug]/capture/page.tsx` — `const ca1Bonus = hasTechCA1 ? 1.1 : 1.0`
- **Recettes débloquées :** 🔑 Hyper Ball (`unlockedBy: 'CA-1'`), Nuit Ball (`unlockedBy: 'CA-1'`)
- **Liens sortants :** → CA-2, → CA-3, → CA-5

---

### CA-2 — Chrono Ball
- **Coût :** 2 TP
- **Prérequis :** CA-1
- **Effet :** 🔑 Débloque la recette **Chrono Ball** (`unlockedBy: 'CA-2'`)
- **Implémentation :** Verrou de recette uniquement — l'effet progressif de la Chrono Ball (×1.0→×4.0 selon attente) est codé dans `computeRate()`
- **Liens sortants :** → CA-4

---

### CA-3 — Bonus nocturne
- **Coût :** 3 TP
- **Prérequis :** CA-1
- **Effet :** ✅ +20% sur le taux de capture entre 20h et 6h
- **Implémentation :** `app/biomes/[slug]/capture/page.tsx` — `const ca3Bonus = hasTechCA3 && isNight ? 1.2 : 1.0`
- **Liens sortants :** → CA-4

---

### CA-4 — Malus répétition
- **Coût :** 4 TP
- **Prérequis :** CA-2 + CA-3
- **Effet :** 🔧 Réduit de 50% le malus appliqué aux Pokémon déjà capturés
- **Implémentation :** Non codé — il n'existe pas de malus de répétition dans `computeRate()`
- **Liens sortants :** aucun (feuille)

---

### CA-5 — Prévision météo
- **Coût :** 2 TP
- **Prérequis :** CA-1
- **Effet :** 🔧 Affiche la météo du prochain cycle dans le biome
- **Implémentation :** Non codé — la météo actuelle est `b.weathers[0]`, il n'y a pas de cycle dynamique
- **Liens sortants :** aucun (feuille)

---

## Branche Craft (CR)

### CR-1 — Recettes +2
- **Coût :** 1 TP
- **Prérequis :** aucun (nœud racine)
- **Effet :** 🔑 Débloque les recettes **Appât Nocturne** et **Appât Doux** (`unlockedBy: 'CR-1'`) + **Flore Ball** (`unlockedBy: 'CR-1'`)
- **Implémentation :** Verrou de recette dans `app/craft/page.tsx` — `isLocked = getTechState(r.unlockedBy) !== 'on'`
- **Liens sortants :** → CR-2, → CR-3

---

### CR-2 — Coût -20%
- **Coût :** 2 TP
- **Prérequis :** CR-1
- **Effet :** 🔧 Réduit de 20% le coût de toutes les recettes
- **Implémentation :** Non codé — `app/craft/page.tsx` n'applique aucune réduction
- **Liens sortants :** → CR-4

---

### CR-3 — Horlogerie
- **Coût :** 2 TP
- **Prérequis :** CR-1
- **Effet :** 🔑 Débloque les recettes **Chrono Ball** (aussi liée à CA-2) et **Nid douillet** (`unlockedBy: 'CR-3'`)
- **Note :** La Chrono Ball a `unlockedBy: 'CA-2'` dans les données — CR-3 n'est pas référencé pour elle. Le Nid douillet a bien `unlockedBy: 'CR-3'`.
- **Liens sortants :** → CR-5

---

### CR-4 — Distillation
- **Coût :** 3 TP
- **Prérequis :** CR-2
- **Effet :** 🔧 Convertit 1 Eau de mer → 5 Eau fraîche
- **Implémentation :** Non codé — aucune recette `seawater` dans RECIPES
- **Liens sortants :** → CR-5

---

### CR-5 — Forge avancée
- **Coût :** 4 TP
- **Prérequis :** CR-3 + CR-4
- **Effet :** 🔑 Débloque la recette **Lampe à spectre** (`unlockedBy: 'CR-5'`) + "Piège niv.2" (non implémenté)
- **Implémentation :** Verrou de recette pour la Lampe à spectre uniquement
- **Liens sortants :** aucun (feuille)

---

## Résumé par statut

### ✅ Effets actifs (5)
| ID | Effet |
|---|---|
| EX-1 | Débloque biome Clairière |
| EX-4 | Débloque biome Caverne |
| CA-1 | +10% taux de capture |
| CA-3 | +20% taux de capture la nuit |
| EL-5 | +1 ressource par drop si bonheur ≥ 80% |
| EL-7 | -30% coût extensions d'enclos |
| CR-1 | Débloque Appât Nocturne, Appât Doux, Flore Ball |
| CA-2 | Débloque Chrono Ball |
| CR-3 | Débloque Nid douillet |
| CR-5 | Débloque Lampe à spectre |

### 🔧 À implémenter (12)
| ID | Effet à coder |
|---|---|
| EX-2 | (obsolète — système pièges supprimé) |
| EX-3 | Prévisualisation Pokémon du biome |
| EX-5 | Confiance : décroissance ×0.5 sur échec |
| EL-1 | DECAY faim/soif ×0.7 |
| EL-2 | Gater `tryBreed` derrière ce nœud |
| EL-3 | `HATCH_DURATION` → 90 min si actif |
| EL-4 | 5% chance chromatique à l'éclosion |
| EL-6 | Regen santé si faim=1 & soif=1 |
| CA-4 | Aucun malus actuel, à concevoir |
| CA-5 | Météo prochain cycle |
| CR-2 | Appliquer ×0.8 sur qty d'ingrédients |
| CR-4 | Recette seawater→water×5 |

---

## Graphe des dépendances

```
EX: EX-1 → EX-2 → EX-4
              ↓       ↑
         EX-5  EX-3 ──┘

EL: EL-1 → EL-2 → EL-3 → EL-4
     ↓  ↘         ↗
    EL-5  EL-6 ← EL-5
     ↓
    EL-7

CA: CA-1 → CA-2 → CA-4
     ↓  ↘         ↑
    CA-5  CA-3 ───┘

CR: CR-1 → CR-2 → CR-4 → CR-5
     ↓               ↗    ↑
    CR-3 ────────────    CR-3
```

Coût total pour tout débloquer : **55 TP**
(EX: 1+2+3+4+3=13 · EL: 2+2+3+4+2+3+3=19 · CA: 1+2+3+4+2=12 · CR: 1+2+2+3+4=12 — total : 56)
