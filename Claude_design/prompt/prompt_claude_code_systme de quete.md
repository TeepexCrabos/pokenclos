# Prompt pour Claude Code — Système de Quêtes & Achievements Pokénclos

> Copie tout ce qui suit (en commençant par "# Mission") dans Claude Code à la racine du projet Pokénclos.

---

# Mission

Implémenter un système complet de **Quêtes** et d'**Achievements** dans le jeu Pokénclos. Le système doit s'intégrer proprement à l'architecture existante (React + TS, Context API, persistance LocalStorage) et être livré avec des **tests** (mets en place Vitest si ce n'est pas déjà fait).

## Avant de coder : phase de découverte obligatoire

1. **Lis `CLAUDE.md` et `README.md`** à la racine. Respecte strictement les conventions qui y figurent (nommage, structure de dossiers, style, patterns).
2. Cartographie l'arborescence : repère où sont les **données statiques** (Pokémon, biomes, ressources, recettes), les **Contexts existants**, les **hooks**, les **composants UI**, et la couche de **persistance LocalStorage**.
3. Identifie comment les events de jeu sont déjà émis/écoutés (capture d'un Pokémon, éclosion d'œuf, craft, récolte de ressource, montée de niveau, etc.). **Si un bus d'events n'existe pas, propose une approche minimale en t'inspirant des patterns déjà présents** — ne réinvente pas tout.
4. Avant d'écrire la moindre ligne, **résume-moi en 5-10 lignes** ce que tu as trouvé et confirme le plan d'attaque. **Ne code rien tant que je n'ai pas validé.**

## Contraintes techniques

- **Stack** : React + TypeScript + Context API. Pas d'ajout de lib de state mgmt.
- **Persistance** : LocalStorage uniquement. Clés préfixées (ex: `pokenclos.quests.v1`, `pokenclos.achievements.v1`). **Prévois une migration/version** pour éviter de casser les sauvegardes existantes.
- **Tests** : si Vitest n'est pas installé, ajoute-le (avec `@testing-library/react` pour les hooks/composants). Couvre la logique métier (progression, déblocage, récompenses) en priorité.
- **Pas de dépendance externe lourde** sans m'en parler. Réutilise ce qui existe.
- **Types stricts** : pas de `any`. Toutes les données doivent être typées.

---

# Architecture cible

```
src/
  data/
    quests/
      dailyQuests.ts          # Pool de ~20 quotidiennes (rotation)
      weeklyQuests.ts         # Pool de ~10 hebdomadaires
      mainQuests.ts           # Chaîne linéaire (14 paliers)
    achievements/
      achievements.ts         # Tous les achievements (paliers Bronze/Argent/Or/Platine)
  features/
    quests/
      QuestContext.tsx        # State + provider
      QuestProvider.tsx
      useQuests.ts            # Hook public
      questEngine.ts          # Logique pure (progression, completion, reset)
      questEvents.ts          # Mapping events -> objectifs
      __tests__/
    achievements/
      AchievementContext.tsx
      AchievementProvider.tsx
      useAchievements.ts
      achievementEngine.ts
      __tests__/
  components/
    quests/                   # UI: liste, détail, claim, progression bar
    achievements/             # UI: liste, paliers, badges débloqués
```

> Adapte la structure si tes conventions diffèrent — mais garde la **séparation data / logique pure / context / UI**.

---

# Modèle de données

## Types TypeScript de référence

```ts
// Récompenses : XP + items existants du jeu (clés = IDs ressources/balls/items)
export type Reward = {
  xp?: number;
  items?: Partial<Record<ItemId, number>>; // ItemId vient des données existantes
  unlocks?: string[]; // ex: "biome:cave", "recipe:bait_night"
  cosmetic?: string;
};

export type ObjectiveType =
  | "capture_count"             // params: { count: number, filter?: PokemonFilter }
  | "capture_in_biome"          // params: { biomeId: BiomeId, count: number }
  | "capture_type"              // params: { type: PokemonType, count: number }
  | "capture_rarity"            // params: { rarity: Rarity, count: number }
  | "capture_with_ball"         // params: { ballId: BallId, count: number }
  | "hatch_eggs"                // params: { count: number }
  | "breed_species"             // params: { count: number, distinct?: boolean }
  | "feed_pokemon"              // params: { count: number }
  | "harvest_resource"          // params: { resourceId?: ItemId, count: number }
  | "craft_item"                // params: { category?: "bait"|"ball"|"breeding"|"any", count: number, recipeId?: string }
  | "happiness_threshold"       // params: { threshold: number, durationMinutes: number }
  | "weather_capture"           // params: { weather: Weather, count: number }
  | "time_window_capture"       // params: { startHour: number, endHour: number, count: number }
  | "player_level"              // params: { level: number }
  | "biome_unlocked"            // params: { biomeId: BiomeId }
  | "pokedex_count";            // params: { count: number }

export type Objective = {
  id: string;
  type: ObjectiveType;
  params: Record<string, unknown>;
  current: number;
  target: number;
};

export type QuestStatus = "locked" | "available" | "active" | "completed" | "claimed" | "expired";

export type QuestKind = "daily" | "weekly" | "main";

export type Quest = {
  id: string;
  kind: QuestKind;
  title: string;
  description: string;
  objectives: Objective[];
  reward: Reward;
  status: QuestStatus;
  unlock?: {
    minPlayerLevel?: number;
    requiredQuestId?: string;       // pour chaîne main
    requiredBiomeId?: string;
  };
  expiresAt?: number;               // timestamp pour daily/weekly
};

export type AchievementTier = "bronze" | "silver" | "gold" | "platinum";

export type AchievementPalier = {
  tier: AchievementTier;
  target: number;
  reward: Reward;
  unlocked: boolean;
  unlockedAt?: number;
};

export type Achievement = {
  id: string;
  category: "capture" | "biome" | "breeding" | "economy" | "craft" | "meta" | "secret";
  title: string;
  description: string;
  hidden?: boolean;                 // pour les secrets
  objective: Objective;             // un seul tracker, plusieurs paliers
  paliers: AchievementPalier[];
  currentTier?: AchievementTier;
};
```

> Adapte `ItemId`, `BiomeId`, `BallId`, `PokemonType`, `Rarity`, `Weather` aux types **déjà définis** dans le projet. **Ne dupplique pas les types existants.**

---

# Données à intégrer

Les quêtes et achievements détaillés sont fournis ci-dessous. Tu dois les transcrire en fichiers TypeScript typés dans `src/data/quests/` et `src/data/achievements/`. **Toutes les récompenses doivent utiliser les IDs réels d'items du projet** (vérifie dans `ressources_et_items.md` ou équivalent dans le repo).

## Quêtes Quotidiennes (pool de rotation)

Capture (faciles)
- `daily_forest_hunt` — Capturer 3 Pokémon en Forêt Émeraude → 80 XP + 2 leaf + 1 silk
- `daily_prairie_full` — Capturer 5 Pokémon en Prairie Dorée → 100 XP + 3 oran + 2 feather
- `daily_first_ball` — Capturer 1 Pokémon avec une Poké Ball basique → 60 XP + 3 pokeball
- `daily_sharp_eye` — Capturer 1 Pokémon uncommon → 120 XP + 1 superball

Capture (moyennes, conditionnées au niveau/biome)
- `daily_diver` — Capturer 3 Pokémon Eau (Marécage/Plage/Côte) → 150 XP + 3 water + 1 shell
- `daily_spelunker` — Capturer 2 Pokémon en Caverne de Mica → 200 XP + 3 stone + 1 stardust
- `daily_peak_runner` — Capturer 1 Pokémon en Montagne Neigeuse → 250 XP + 2 stardust + 1 hyperball
- `daily_ember_seeker` — Capturer 2 Pokémon Feu → 200 XP + 3 ember + 1 bait_kika

Ressources / Élevage
- `daily_harvester` — Récolter 20 ressources depuis l'enclos → 100 XP + 2 oran + 2 sitrus
- `daily_caretaker` — Nourrir 10 Pokémon → 80 XP + 3 oran + 1 nectar
- `daily_quench` — Abreuver 8 Pokémon → 80 XP + 5 water + 1 shell
- `daily_happiness` — Maintenir bonheur > 80% dans 1 enclos pendant 4h → 150 XP + 1 cushion
- `daily_cradle` — Faire éclore 1 œuf → 200 XP + 1 nest + 2 feather

Craft
- `daily_small_artisan` — Crafter 3 appâts → 120 XP + 2 leaf + 2 nut
- `daily_armorer` — Crafter 5 Poké Balls → 100 XP + 3 stone + 2 leaf
- `daily_mixer` — Crafter 1 appât rare (Nocturne/Doux/Kika) → 250 XP + 1 superball

Spécial météo / heure
- `daily_rainy` — Capturer 1 Pokémon sous la pluie → 150 XP + 2 water
- `daily_night_hunter` — Capturer 2 Pokémon entre 20h–6h → 200 XP + 1 nightball
- `daily_dawn` — Capturer 1 Pokémon entre 6h–9h → 120 XP + 1 bait_oran

**Rotation** : 3 à 5 quotidiennes actives par jour. Reset à 6h du matin (heure locale). Privilégier celles dont les pré-requis sont remplis (biome débloqué, niveau atteint).

## Quêtes Hebdomadaires (reset chaque lundi 6h)

- `weekly_biome_master` — Capturer 1 Pokémon dans 5 biomes différents → 1500 XP + 1 hyperball + 5 stardust
- `weekly_complete_line` — Posséder une famille évolutive complète → 2000 XP + 1 nest + 1 ghostlamp
- `weekly_industrial` — Récolter 200 ressources cumulées → 1200 XP + 1 wat2 + 5 nectar
- `weekly_egg_chain` — Faire éclore 5 œufs → 2500 XP + 2 nest + 1 cushion
- `weekly_type_collector` — Capturer 1 Pokémon de 6 types différents → 1800 XP + 1 bait_night + 1 floreball
- `weekly_mysteries` — Capturer 3 Pokémon dans les Ruines Oubliées → 3000 XP + 1 hyperball + 5 mushroom
- `weekly_rarity` — Capturer 2 Pokémon rare ou plus → 2500 XP + 1 chronoball + 3 stardust
- `weekly_crafter` — Crafter 1 item de chaque catégorie (appât/ball/élevage) → 2000 XP + 5 leaf + 5 stone + 5 silk

**Rotation** : 2 à 3 hebdo actives. Reset lundi 6h.

## Quêtes Principales (chaîne linéaire, 14 paliers)

| # | id | Titre | Objectif | Récompense | Unlock |
|---|---|---|---|---|---|
| 1 | `main_welcome` | Bienvenue à Pokénclos | 1ère capture | 100 XP + 5 pokeball + 3 leaf | — |
| 2 | `main_first_home` | Mon premier foyer | Placer 3 Pokémon dans l'enclos | 200 XP + 1 feeder + 1 waterer | tutoriel enclos |
| 3 | `main_grow` | Récolter pour grandir | Récolter 10 ressources | 300 XP + 5 oran + 5 water | système craft |
| 4 | `main_artisan` | Petit artisan | Crafter ton premier appât | 400 XP + 1 superball + 2 silk | tech tree |
| 5 | `main_beyond_plains` | Au-delà des plaines | Niveau 1 + Marécage débloqué | 500 XP + 3 water + 3 ecto | biome: swamp |
| 6 | `main_on_sand` | Sur le sable | Niveau 4 + capture en Plage | 800 XP + 1 hyperball + 5 shell | biome: shore |
| 7 | `main_first_brood` | Première portée | Reproduire 1 Pokémon | 1000 XP + 1 nest + 1 cushion | système reproduction |
| 8 | `main_to_coast` | Vers la côte | Niveau 8 + capture Côte Rocheuse | 1500 XP + 5 stardust + 2 hyperball | biome: coast |
| 9 | `main_peaks_flames` | Cimes et flammes | Niveau 9 + capture Montagne ET Volcan | 2000 XP + 1 chronoball + 1 bait_kika | biome: mountain + volcano |
| 10 | `main_under_stone` | Sous la pierre | Débloquer Caverne via Tech EX-4 | 2500 XP + 1 ghostlamp + 5 stardust | biome: cave |
| 11 | `main_echo_ruins` | L'écho des Ruines | Niveau 11 + capture Ruines | 3000 XP + 1 nightball + 5 mushroom | biome: ruins |
| 12 | `main_biome_master` | Maître des biomes | 1 capture par biome | 5000 XP + 3 hyperball | endgame |
| 13 | `main_legend` | Légende | Capturer 1 légendaire | 8000 XP + cosmétique "Couronne du Maître" | titre |
| 14 | `main_pokedex` | Le Pokédex | Compléter le Pokédex Gen 1 | 15000 XP + cosmétique légendaire | fin de chaîne |

Chaque quête main est verrouillée tant que la précédente n'est pas claim.

## Achievements

(Liste complète plus bas — pour gagner de la place ici je liste les IDs et catégories, le détail des paliers/récompenses doit être pris dans le **document de design** que tu trouveras en parallèle de ce prompt, ou que je te transmettrai.)

### Capture
`ach_first_trainer`, `ach_collector` (B/A/O/P : 25/75/125/151), `ach_shiny_hunter` (1/10/50), `ach_ball_master`, `ach_precision`, `ach_lucky`, `ach_legend_alive` (1/3/5), `ach_insomniac`, `ach_early_bird`, `ach_fisherman`

### Biomes
`ach_forester`, `ach_prairian`, `ach_marsh`, `ach_beach`, `ach_coastal`, `ach_alpine`, `ach_pyro`, `ach_spelunker`, `ach_archaeologist`, `ach_wildling`, `ach_globe_trotter` (5/8/10 biomes), `ach_biome_master`

### Élevage
`ach_first_egg`, `ach_hatcher` (10/100/1000), `ach_perfect_genetics`, `ach_stable_line`, `ach_master_breeder` (25/50)

### Économie / Enclos
`ach_builder` (1/5/15/30), `ach_biodiversity`, `ach_cohabitation`, `ach_perfect_happiness`, `ach_beekeeper` (1000 nectar), `ach_miner` (1000 stone), `ach_dairy` (100 milk), `ach_distillery` (500 water), `ach_fire_smith` (500 ember), `ach_silk_grower` (500 silk), `ach_astronomer` (100 stardust)

### Craft
`ach_apprentice_crafter`, `ach_master_crafter` (100/500/2000), `ach_all_recipes`, `ach_bait_specialist`, `ach_chief_armorer`, `ach_tech_tree`

### Méta
`ach_welcome`, `ach_regular` (7/30/100/365), `ach_centurion_daily`, `ach_perfect_month`, `ach_weekly_warrior`, `ach_player_level` (5/10/15/max), `ach_storyteller`

### Secrets (hidden: true)
`ach_perfect_cycle`, `ach_economical`, `ach_golden_patience`, `ach_magikarp_fan`, `ach_mew_everywhere`, `ach_morning_coffee`, `ach_phoenix`, `ach_ghost_breeder`

> **Le détail complet (titres, descriptions, paliers, récompenses précises)** est dans le doc de design Pokénclos que je te fournirai en complément (ou que tu retrouveras dans `docs/` du repo). **Si tu ne le trouves pas, demande-le moi avant de coder les achievements.**

---

# Logique métier à implémenter

## `questEngine.ts` (fonctions pures, testables)

- `evaluateObjective(obj: Objective, event: GameEvent): Objective` — incrémente `current` si l'event matche les params.
- `isQuestComplete(quest: Quest): boolean`
- `pickDailyQuests(pool: Quest[], playerState, rng): Quest[]` — pioche 3-5 quêtes éligibles (pré-requis ok) sans doublon.
- `pickWeeklyQuests(pool, playerState, rng): Quest[]` — 2-3 quêtes.
- `shouldResetDaily(now: number, lastReset: number): boolean` — true si on a passé 6h locale.
- `shouldResetWeekly(now, lastReset): boolean` — true si on a passé le lundi 6h.
- `claimQuest(quest, playerState): { newState, granted: Reward }` — vérifie complétion, applique récompense.

## `achievementEngine.ts`

- `evaluateAchievement(ach: Achievement, event: GameEvent): Achievement` — met à jour le tracker, débloque automatiquement les paliers franchis et stocke la récompense en attente de claim.
- `claimTier(ach, tier, playerState): { newState, granted: Reward }`

## `QuestContext` / `AchievementContext`

- Expose : `quests`, `achievements`, `dailyQuests`, `weeklyQuests`, `mainQuest`, `claim(id)`, `claimTier(id, tier)`.
- À l'init : charge depuis LocalStorage, applique les resets si nécessaire, vérifie la version de schéma.
- Écoute un **GameEventBus** (à créer ou réutiliser) : sur chaque event, fait tourner les engines et persiste.

## `GameEventBus`

Si rien d'équivalent n'existe, crée un petit bus simple :

```ts
type GameEvent =
  | { type: "pokemon_captured", pokemonId: number, biomeId: BiomeId, ballId: BallId, weather: Weather, timestamp: number }
  | { type: "egg_hatched", pokemonId: number, timestamp: number }
  | { type: "pokemon_fed", pokemonId: number }
  | { type: "resource_harvested", resourceId: ItemId, amount: number }
  | { type: "item_crafted", recipeId: string, category: "bait"|"ball"|"breeding" }
  | { type: "biome_unlocked", biomeId: BiomeId }
  | { type: "player_leveled_up", level: number }
  // ...
```

Tous les systèmes existants (capture, craft, etc.) doivent émettre ces events. **Identifie les points d'émission dans le code existant et ajoute les appels au bus.**

## Persistance LocalStorage

- Clés : `pokenclos.quests.v1`, `pokenclos.achievements.v1`, `pokenclos.questEvents.v1`.
- Versionning : si on lit `v1` mais que le schéma a évolué, prévoir une migration (pour l'instant juste log + reset propre).
- Throttle d'écriture : ne pas écrire à chaque event, batcher avec un debounce de ~500ms.

---

# UI à livrer (minimaliste mais propre)

1. **Onglet "Quêtes"** avec 3 sous-onglets : Quotidiennes / Hebdomadaires / Histoire.
   - Chaque carte : titre, description, barre(s) de progression, récompense visible, bouton "Réclamer" actif uniquement quand complétée.
2. **Onglet "Succès"** avec filtres par catégorie.
   - Affichage par achievement : titre, description (cachée pour les `hidden`), paliers en chips (bronze/argent/or/platine) avec état, bouton de claim par palier.
3. **Notifications inline** : quand une quête est complétée ou un palier atteint, toast non-bloquant.

> **Respecte le design system du projet.** Si un système de toast / cards / tabs existe déjà, réutilise-le.

---

# Tests

Installer **Vitest** + **@testing-library/react** si absents. Couvrir au minimum :

- `questEngine.test.ts` : evaluateObjective pour chaque ObjectiveType (au moins un cas pass + un cas no-match), pickDaily déterministe avec rng seedé, reset timing.
- `achievementEngine.test.ts` : franchissement de paliers, hidden, claim.
- `QuestContext.test.tsx` : init depuis LocalStorage, reaction à un GameEvent, claim met à jour le state et persiste.
- `AchievementContext.test.tsx` : similaire.

Coverage cible : **80% sur les engines**, 60% sur les contexts.

---

# Livraison attendue, par étapes

Avance **étape par étape** et **demande validation** entre chaque :

1. **Découverte + plan** (résumé du repo, types existants à réutiliser, plan détaillé). → STOP, j'attends ma validation.
2. **Types + données statiques** (`src/data/quests/*`, `src/data/achievements/*`, types partagés). → STOP.
3. **Engines purs + tests engines**. → STOP.
4. **GameEventBus + intégration des émetteurs dans le code existant**. → STOP.
5. **Contexts + persistance + tests contexts**. → STOP.
6. **UI Quêtes + UI Succès**. → STOP.
7. **Récap final** : ce qui marche, ce qui reste, points d'attention.

À chaque étape : code minimal, lisible, **aucun fichier généré sans utilité**. Si une décision t'embête, **pose la question, ne devine pas**.

---

# Points d'attention

- **N'efface pas les sauvegardes existantes** des joueurs en testant la migration.
- Si un Pokémon "très_rare" ou "legendary" est concerné par une quête/achievement, sois sûr de gérer le cas où le joueur en a 0 (la quête ne doit pas spawn dans les quotidiennes par exemple).
- Les achievements `hidden` ne doivent jamais apparaître dans l'UI tant qu'ils ne sont pas débloqués au moins en bronze.
- Pour les bonus de chaîne (X jours d'affilée), prévois un compteur `streak` qui se reset si un jour est sauté.
- Les récompenses doivent **vraiment** ajouter les items à l'inventaire du joueur via les actions existantes — ne crée pas un système parallèle.

---

# Pour démarrer

Commence par l'**étape 1 (découverte + plan)**. Lis `CLAUDE.md`, `README.md`, scanne `src/`, et reviens-moi avec ton résumé + plan avant d'écrire du code.
