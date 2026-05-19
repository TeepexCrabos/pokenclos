import type { Achievement } from '@/lib/quests/types';
import { obj, palier } from '@/lib/quests/types';

export const ACHIEVEMENTS: Achievement[] = [

  // ── CAPTURE ──────────────────────────────────────────────────────────
  {
    id: 'ach_first_trainer',
    category: 'capture',
    title: 'Premier Dresseur',
    description: 'Réalisez votre toute première capture.',
    objective: obj('t', 'capture_count', 1, { count: 1 }),
    paliers: [
      palier('bronze', 1, { xp: 50, balls: { pokeball: 2 } }),
    ],
  },
  {
    id: 'ach_collector',
    category: 'capture',
    title: 'Collecteur',
    description: 'Complétez votre Pokédex.',
    objective: obj('t', 'pokedex_count', 151, { count: 151 }),
    paliers: [
      palier('bronze',   25,  { xp: 200,  balls: { superball: 1 } }),
      palier('silver',   75,  { xp: 600,  balls: { hyperball: 1 } }),
      palier('gold',    125,  { xp: 1500, balls: { hyperball: 2 }, items: { stardust: 5 } }),
      palier('platinum',151,  { xp: 5000, cosmetic: 'Maître Pokédex', balls: { hyperball: 3 } }),
    ],
  },
  {
    id: 'ach_shiny_hunter',
    category: 'capture',
    title: 'Chasseur de Raretés',
    description: 'Capturez des Pokémon très rares ou légendaires.',
    objective: obj('t', 'capture_rarity', 50, { rarity: 'very_rare', count: 50, includeHigher: true }),
    paliers: [
      palier('bronze',  1,  { xp: 150,  balls: { superball: 1 } }),
      palier('silver', 10,  { xp: 500,  balls: { hyperball: 1 } }),
      palier('gold',   50,  { xp: 2000, balls: { chronoball: 1 }, items: { stardust: 10 } }),
    ],
  },
  {
    id: 'ach_ball_master',
    category: 'capture',
    title: 'Maître des Balls',
    description: 'Utilisez chaque type de Pokéball pour une capture.',
    objective: obj('t', 'capture_with_ball', 6, { count: 6, distinct: true }),
    paliers: [
      palier('gold', 6, { xp: 1000, balls: { pokeball: 10, superball: 5, hyperball: 2 } }),
    ],
  },
  {
    id: 'ach_precision',
    category: 'capture',
    title: 'Précision',
    description: 'Réussissez 50 captures au premier lancer.',
    objective: obj('t', 'capture_count', 50, { count: 50 }),
    paliers: [
      palier('bronze',  10, { xp: 100, balls: { pokeball: 5 } }),
      palier('silver',  50, { xp: 400, balls: { superball: 3 } }),
    ],
  },
  {
    id: 'ach_lucky',
    category: 'capture',
    title: 'Coup de Chance',
    description: 'Réalisez 100 captures au total.',
    objective: obj('t', 'capture_count', 100, { count: 100 }),
    paliers: [
      palier('bronze',  10,  { xp: 100 }),
      palier('silver',  50,  { xp: 300, balls: { superball: 2 } }),
      palier('gold',   100,  { xp: 800, balls: { hyperball: 1 }, items: { stardust: 3 } }),
    ],
  },
  {
    id: 'ach_legend_alive',
    category: 'capture',
    title: 'Gardien des Légendes',
    description: 'Possédez des Pokémon légendaires dans votre enclos.',
    objective: obj('t', 'capture_rarity', 5, { rarity: 'legendary', count: 5 }),
    paliers: [
      palier('bronze', 1, { xp: 500,  items: { stardust: 5 } }),
      palier('silver', 3, { xp: 1500, items: { stardust: 10 }, balls: { hyperball: 2 } }),
      palier('gold',   5, { xp: 3000, cosmetic: 'Gardien Légendaire' }),
    ],
  },
  {
    id: 'ach_insomniac',
    category: 'capture',
    title: 'Insomniaque',
    description: 'Capturez des Pokémon entre 20h et 6h.',
    objective: obj('t', 'time_window_capture', 50, { startHour: 20, endHour: 6, count: 50 }),
    paliers: [
      palier('bronze',  5,  { xp: 100, balls: { nightball: 1 } }),
      palier('silver', 20,  { xp: 400, balls: { nightball: 2 } }),
      palier('gold',   50,  { xp: 1000, items: { ecto: 10 }, balls: { nightball: 3 } }),
    ],
  },
  {
    id: 'ach_early_bird',
    category: 'capture',
    title: 'Lève-tôt',
    description: 'Capturez des Pokémon entre 6h et 9h.',
    objective: obj('t', 'time_window_capture', 30, { startHour: 6, endHour: 9, count: 30 }),
    paliers: [
      palier('bronze',  5,  { xp: 80,  items: { bait_oran: 1 } }),
      palier('silver', 15,  { xp: 300, items: { bait_floral: 2 } }),
      palier('gold',   30,  { xp: 800, items: { nectar: 5 }, balls: { floreball: 1 } }),
    ],
  },
  {
    id: 'ach_fisherman',
    category: 'capture',
    title: 'Pêcheur',
    description: 'Capturez des Pokémon de type Eau.',
    objective: obj('t', 'capture_type', 50, { type: 'water', count: 50 }),
    paliers: [
      palier('bronze', 10, { xp: 100, items: { shell: 3 } }),
      palier('silver', 30, { xp: 400, items: { shell: 5, water: 5 } }),
      palier('gold',   50, { xp: 1000, items: { stardust: 5 }, balls: { superball: 3 } }),
    ],
  },

  // ── BIOMES ───────────────────────────────────────────────────────────
  {
    id: 'ach_forester',
    category: 'biome',
    title: 'Forestier',
    description: 'Capturez des Pokémon dans la Forêt Émeraude.',
    objective: obj('t', 'capture_in_biome', 30, { biomeId: 'forest', count: 30 }),
    paliers: [
      palier('bronze',  5,  { xp: 80,  items: { leaf: 5 } }),
      palier('silver', 15,  { xp: 300, items: { silk: 5 } }),
      palier('gold',   30,  { xp: 800, items: { leaf: 10, silk: 5, nectar: 3 } }),
    ],
  },
  {
    id: 'ach_prairian',
    category: 'biome',
    title: 'Enfant des Prairies',
    description: 'Capturez des Pokémon dans la Prairie Dorée.',
    objective: obj('t', 'capture_in_biome', 40, { biomeId: 'prairie', count: 40 }),
    paliers: [
      palier('bronze', 10,  { xp: 80,  items: { feather: 5 } }),
      palier('silver', 25,  { xp: 300, items: { feather: 8, oran: 5 } }),
      palier('gold',   40,  { xp: 800, items: { feather: 10, spark: 5 } }),
    ],
  },
  {
    id: 'ach_marsh',
    category: 'biome',
    title: 'Marécageux',
    description: 'Capturez des Pokémon dans le Marécage Brumeux.',
    objective: obj('t', 'capture_in_biome', 25, { biomeId: 'swamp', count: 25 }),
    paliers: [
      palier('bronze',  5,  { xp: 100, items: { water: 5 } }),
      palier('silver', 15,  { xp: 400, items: { ecto: 5, water: 5 } }),
      palier('gold',   25,  { xp: 900, items: { ecto: 8, shell: 5 } }),
    ],
  },
  {
    id: 'ach_beach',
    category: 'biome',
    title: 'Vacancier',
    description: 'Capturez des Pokémon sur la Plage de Sable.',
    objective: obj('t', 'capture_in_biome', 20, { biomeId: 'shore', count: 20 }),
    paliers: [
      palier('bronze',  5,  { xp: 100, items: { shell: 3 } }),
      palier('silver', 12,  { xp: 400, items: { shell: 5, water: 5 } }),
      palier('gold',   20,  { xp: 900, items: { shell: 8, stardust: 3 } }),
    ],
  },
  {
    id: 'ach_coastal',
    category: 'biome',
    title: 'Côtier',
    description: 'Capturez des Pokémon sur la Côte Rocheuse.',
    objective: obj('t', 'capture_in_biome', 20, { biomeId: 'coast', count: 20 }),
    paliers: [
      palier('bronze',  5,  { xp: 150, items: { shell: 3, stardust: 1 } }),
      palier('silver', 12,  { xp: 500, items: { stardust: 3 } }),
      palier('gold',   20,  { xp: 1200, items: { stardust: 5 }, balls: { hyperball: 1 } }),
    ],
  },
  {
    id: 'ach_alpine',
    category: 'biome',
    title: 'Alpiniste',
    description: 'Capturez des Pokémon dans la Montagne Neigeuse.',
    objective: obj('t', 'capture_in_biome', 15, { biomeId: 'mountain', count: 15 }),
    paliers: [
      palier('bronze',  3,  { xp: 200, items: { stone: 5 } }),
      palier('silver',  8,  { xp: 600, items: { stardust: 3, stone: 5 } }),
      palier('gold',   15,  { xp: 1500, items: { stardust: 8 }, balls: { hyperball: 2 } }),
    ],
  },
  {
    id: 'ach_pyro',
    category: 'biome',
    title: 'Pyroman',
    description: 'Capturez des Pokémon dans le Volcan Ardent.',
    objective: obj('t', 'capture_in_biome', 15, { biomeId: 'volcano', count: 15 }),
    paliers: [
      palier('bronze',  3,  { xp: 200, items: { ember: 5 } }),
      palier('silver',  8,  { xp: 600, items: { ember: 8 } }),
      palier('gold',   15,  { xp: 1500, items: { ember: 12 }, balls: { hyperball: 1 } }),
    ],
  },
  {
    id: 'ach_spelunker',
    category: 'biome',
    title: 'Spéléologue',
    description: 'Capturez des Pokémon dans la Caverne de Mica.',
    objective: obj('t', 'capture_in_biome', 20, { biomeId: 'cave', count: 20 }),
    paliers: [
      palier('bronze',  4,  { xp: 150, items: { stone: 5 } }),
      palier('silver', 10,  { xp: 500, items: { stone: 8, stardust: 2 } }),
      palier('gold',   20,  { xp: 1200, items: { stardust: 5 }, balls: { hyperball: 1 } }),
    ],
  },
  {
    id: 'ach_archaeologist',
    category: 'biome',
    title: 'Archéologue',
    description: 'Capturez des Pokémon dans les Ruines Oubliées.',
    objective: obj('t', 'capture_in_biome', 15, { biomeId: 'ruins', count: 15 }),
    paliers: [
      palier('bronze',  3,  { xp: 200, items: { mushroom: 3 } }),
      palier('silver',  8,  { xp: 700, items: { mushroom: 5, ecto: 3 } }),
      palier('gold',   15,  { xp: 1800, items: { mushroom: 8, stardust: 5 } }),
    ],
  },
  {
    id: 'ach_wildling',
    category: 'biome',
    title: 'Sauvage',
    description: 'Capturez des Pokémon dans la Clairière Sauvage.',
    objective: obj('t', 'capture_in_biome', 20, { biomeId: 'meadow', count: 20 }),
    paliers: [
      palier('bronze',  4,  { xp: 120, items: { nectar: 3 } }),
      palier('silver', 10,  { xp: 400, items: { nectar: 5, milk: 2 } }),
      palier('gold',   20,  { xp: 1000, items: { nectar: 8, stardust: 3 } }),
    ],
  },
  {
    id: 'ach_globe_trotter',
    category: 'biome',
    title: 'Globe-trotteur',
    description: 'Explorez tous les biomes.',
    objective: obj('t', 'capture_distinct_biomes', 10, { count: 10 }),
    paliers: [
      palier('bronze',  5,  { xp: 300, balls: { superball: 2 } }),
      palier('silver',  8,  { xp: 800, balls: { hyperball: 1 } }),
      palier('gold',   10,  { xp: 2000, balls: { hyperball: 2 }, items: { stardust: 5 } }),
    ],
  },
  {
    id: 'ach_biome_master',
    category: 'biome',
    title: 'Maître des Territoires',
    description: 'Capturez au moins 1 Pokémon dans chacun des 10 biomes.',
    objective: obj('t', 'capture_distinct_biomes', 10, { count: 10 }),
    paliers: [
      palier('platinum', 10, { xp: 5000, cosmetic: 'Explorateur Suprême', balls: { hyperball: 5 } }),
    ],
  },

  // ── ÉLEVAGE ──────────────────────────────────────────────────────────
  {
    id: 'ach_first_egg',
    category: 'breeding',
    title: 'Premier Œuf',
    description: 'Faites éclore votre premier œuf.',
    objective: obj('t', 'hatch_eggs', 1, { count: 1 }),
    paliers: [
      palier('bronze', 1, { xp: 150, items: { feather: 3 } }),
    ],
  },
  {
    id: 'ach_hatcher',
    category: 'breeding',
    title: 'Incubateur',
    description: 'Faites éclore de nombreux œufs.',
    objective: obj('t', 'hatch_eggs', 1000, { count: 1000 }),
    paliers: [
      palier('bronze',   10,  { xp: 200,  items: { nest: 1 } }),
      palier('silver',  100,  { xp: 800,  items: { nest: 2, cushion: 1 } }),
      palier('gold',   1000,  { xp: 3000, cosmetic: 'Grand Éleveur', items: { nest: 3 } }),
    ],
  },
  {
    id: 'ach_perfect_genetics',
    category: 'breeding',
    title: 'Génétique Parfaite',
    description: 'Faites éclore 5 espèces différentes.',
    objective: obj('t', 'breed_species', 5, { distinct: true }),
    paliers: [
      palier('gold', 5, { xp: 1000, items: { stardust: 5 }, balls: { hyperball: 1 } }),
    ],
  },
  {
    id: 'ach_stable_line',
    category: 'breeding',
    title: 'Lignée Stable',
    description: 'Faites éclore 3 espèces différentes.',
    objective: obj('t', 'breed_species', 3, { distinct: true }),
    paliers: [
      palier('silver', 3, { xp: 500, items: { nectar: 5, feather: 3 } }),
    ],
  },
  {
    id: 'ach_master_breeder',
    category: 'breeding',
    title: 'Maître Éleveur',
    description: 'Élevez et reproduisez de nombreuses espèces.',
    objective: obj('t', 'breed_species', 50, { count: 50, distinct: true }),
    paliers: [
      palier('bronze', 25, { xp: 600,  items: { nest: 1 } }),
      palier('silver', 50, { xp: 2000, items: { nest: 2, cushion: 2 }, balls: { hyperball: 1 } }),
    ],
  },

  // ── ÉCONOMIE ─────────────────────────────────────────────────────────
  {
    id: 'ach_builder',
    category: 'economy',
    title: 'Bâtisseur',
    description: 'Capturez des Pokémon et étendez votre domaine.',
    objective: obj('t', 'capture_count', 30, { count: 30 }),
    paliers: [
      palier('bronze',  1,  { xp: 100, items: { stone: 5 } }),
      palier('silver',  5,  { xp: 400, items: { stone: 10, nut: 5 } }),
      palier('gold',   15,  { xp: 1200, items: { stone: 15, silk: 8 } }),
      palier('platinum',30, { xp: 3000, cosmetic: 'Maître Bâtisseur' }),
    ],
  },
  {
    id: 'ach_biodiversity',
    category: 'economy',
    title: 'Biodiversité',
    description: 'Élevez de nombreuses espèces différentes.',
    objective: obj('t', 'pokedex_count', 50, { count: 50 }),
    paliers: [
      palier('bronze', 10, { xp: 200 }),
      palier('silver', 30, { xp: 800,  items: { oran: 10 } }),
      palier('gold',   50, { xp: 2000, items: { nectar: 10, milk: 5 } }),
    ],
  },
  {
    id: 'ach_cohabitation',
    category: 'economy',
    title: 'Cohabitation',
    description: 'Capturez vos 12 premiers Pokémon.',
    objective: obj('t', 'capture_count', 12, { count: 12 }),
    paliers: [
      palier('silver', 12, { xp: 500, items: { oran: 10, water: 10 } }),
    ],
  },
  {
    id: 'ach_perfect_happiness',
    category: 'economy',
    title: 'Paradis des Pokémon',
    description: 'Atteignez le bonheur maximal (100%) avec au moins un Pokémon.',
    objective: obj('t', 'happiness_threshold', 100, { threshold: 100 }),
    paliers: [
      palier('gold', 100, { xp: 600, items: { cushion: 1, nectar: 5 } }),
    ],
  },
  {
    id: 'ach_beekeeper',
    category: 'economy',
    title: 'Apiculteur',
    description: 'Récoltez 1000 nectars floraux.',
    objective: obj('t', 'harvest_resource', 1000, { resourceId: 'nectar', count: 1000 }),
    paliers: [
      palier('bronze',  100, { xp: 200, items: { nectar: 5 } }),
      palier('silver',  500, { xp: 600, items: { nectar: 10 } }),
      palier('gold',   1000, { xp: 1500, items: { nectar: 20 }, balls: { floreball: 1 } }),
    ],
  },
  {
    id: 'ach_miner',
    category: 'economy',
    title: 'Mineur',
    description: 'Récoltez 1000 éclats de pierre.',
    objective: obj('t', 'harvest_resource', 1000, { resourceId: 'stone', count: 1000 }),
    paliers: [
      palier('bronze',  100, { xp: 200, items: { stone: 5 } }),
      palier('silver',  500, { xp: 600, items: { stone: 10 } }),
      palier('gold',   1000, { xp: 1500, items: { stardust: 5 } }),
    ],
  },
  {
    id: 'ach_dairy',
    category: 'economy',
    title: 'Laitier',
    description: 'Récoltez 100 laits de Rondoudou.',
    objective: obj('t', 'harvest_resource', 100, { resourceId: 'milk', count: 100 }),
    paliers: [
      palier('bronze', 20,  { xp: 150, items: { milk: 3 } }),
      palier('silver', 60,  { xp: 500, items: { milk: 5 } }),
      palier('gold',  100,  { xp: 1200, items: { milk: 10, cushion: 1 } }),
    ],
  },
  {
    id: 'ach_distillery',
    category: 'economy',
    title: 'Distillateur',
    description: 'Récoltez 500 unités d\'eau fraîche.',
    objective: obj('t', 'harvest_resource', 500, { resourceId: 'water', count: 500 }),
    paliers: [
      palier('bronze', 100, { xp: 150, items: { water: 10 } }),
      palier('silver', 300, { xp: 500, items: { water: 20 } }),
      palier('gold',   500, { xp: 1000, items: { water: 30 }, balls: { superball: 2 } }),
    ],
  },
  {
    id: 'ach_fire_smith',
    category: 'economy',
    title: 'Forgeron du Feu',
    description: 'Récoltez 500 braises ardentes.',
    objective: obj('t', 'harvest_resource', 500, { resourceId: 'ember', count: 500 }),
    paliers: [
      palier('bronze', 100, { xp: 200, items: { ember: 5 } }),
      palier('silver', 300, { xp: 600, items: { ember: 10 } }),
      palier('gold',   500, { xp: 1500, items: { ember: 15, bait_kika: 2 } }),
    ],
  },
  {
    id: 'ach_silk_grower',
    category: 'economy',
    title: 'Tisserand',
    description: 'Récoltez 500 toiles de soie.',
    objective: obj('t', 'harvest_resource', 500, { resourceId: 'silk', count: 500 }),
    paliers: [
      palier('bronze', 100, { xp: 150, items: { silk: 5 } }),
      palier('silver', 300, { xp: 500, items: { silk: 10 } }),
      palier('gold',   500, { xp: 1200, items: { silk: 15 }, balls: { floreball: 1 } }),
    ],
  },
  {
    id: 'ach_astronomer',
    category: 'economy',
    title: 'Astronome',
    description: 'Récoltez 100 poudres d\'étoile.',
    objective: obj('t', 'harvest_resource', 100, { resourceId: 'stardust', count: 100 }),
    paliers: [
      palier('bronze', 20,  { xp: 200, items: { stardust: 3 } }),
      palier('silver', 60,  { xp: 600, items: { stardust: 5 } }),
      palier('gold',  100,  { xp: 1500, items: { stardust: 10 }, balls: { chronoball: 1 } }),
    ],
  },

  // ── CRAFT ────────────────────────────────────────────────────────────
  {
    id: 'ach_apprentice_crafter',
    category: 'craft',
    title: 'Apprenti Artisan',
    description: 'Réalisez votre premier craft.',
    objective: obj('t', 'craft_item', 1, { count: 1 }),
    paliers: [
      palier('bronze', 1, { xp: 50, items: { leaf: 3 } }),
    ],
  },
  {
    id: 'ach_master_crafter',
    category: 'craft',
    title: 'Maître Artisan',
    description: 'Craftez un grand nombre d\'items.',
    objective: obj('t', 'craft_item', 2000, { count: 2000 }),
    paliers: [
      palier('bronze',   100, { xp: 300,  items: { leaf: 5, stone: 5 } }),
      palier('silver',   500, { xp: 1000, items: { silk: 5, stardust: 3 } }),
      palier('gold',    2000, { xp: 3000, cosmetic: 'Grand Forgeron', balls: { hyperball: 2 } }),
    ],
  },
  {
    id: 'ach_all_recipes',
    category: 'craft',
    title: 'Encyclopédiste',
    description: 'Débloquez et craftez toutes les recettes disponibles.',
    objective: obj('t', 'craft_item', 15, { count: 15, distinct: true }),
    paliers: [
      palier('gold', 15, { xp: 2000, items: { stardust: 5 }, balls: { hyperball: 2 } }),
    ],
  },
  {
    id: 'ach_bait_specialist',
    category: 'craft',
    title: 'Spécialiste des Appâts',
    description: 'Craftez tous les types d\'appâts.',
    objective: obj('t', 'craft_item', 8, { category: 'bait', count: 8, distinct: true }),
    paliers: [
      palier('gold', 8, { xp: 800, items: { oran: 10, nectar: 5, leaf: 10 } }),
    ],
  },
  {
    id: 'ach_chief_armorer',
    category: 'craft',
    title: 'Armurier en Chef',
    description: 'Craftez tous les types de Pokéballs.',
    objective: obj('t', 'craft_item', 6, { category: 'ball', count: 6, distinct: true }),
    paliers: [
      palier('gold', 6, { xp: 1000, balls: { pokeball: 10, superball: 5 } }),
    ],
  },
  {
    id: 'ach_tech_tree',
    category: 'craft',
    title: 'Arbre Complet',
    description: 'Progressez et explorez l\'intégralité de l\'arbre de technologies.',
    objective: obj('t', 'capture_count', 22, { count: 22 }),
    paliers: [
      palier('platinum', 22, { xp: 5000, cosmetic: 'Chercheur Suprême', balls: { hyperball: 3 } }),
    ],
  },

  // ── MÉTA ─────────────────────────────────────────────────────────────
  {
    id: 'ach_welcome',
    category: 'meta',
    title: 'Bienvenue',
    description: 'Commencez votre aventure.',
    objective: obj('t', 'login_streak', 1, { count: 1 }),
    paliers: [
      palier('bronze', 1, { xp: 50, balls: { pokeball: 3 } }),
    ],
  },
  {
    id: 'ach_regular',
    category: 'meta',
    title: 'Habitué',
    description: 'Connectez-vous plusieurs jours de suite.',
    objective: obj('t', 'login_streak', 365, { count: 365 }),
    paliers: [
      palier('bronze',   7,   { xp: 200,   items: { oran: 5 } }),
      palier('silver',  30,   { xp: 800,   items: { oran: 10, water: 10 } }),
      palier('gold',   100,   { xp: 2500,  balls: { superball: 5 }, items: { stardust: 5 } }),
      palier('platinum',365,  { xp: 10000, cosmetic: 'Dresseur Légendaire', balls: { hyperball: 5 } }),
    ],
  },
  {
    id: 'ach_centurion_daily',
    category: 'meta',
    title: 'Centurion',
    description: 'Craftez 100 items — la marque d\'un artisan infatigable.',
    objective: obj('t', 'craft_item', 100, { count: 100 }),
    paliers: [
      palier('gold', 100, { xp: 3000, balls: { hyperball: 3 }, items: { stardust: 5 } }),
    ],
  },
  {
    id: 'ach_weekly_warrior',
    category: 'meta',
    title: 'Guerrier Hebdomadaire',
    description: 'Capturez 50 Pokémon avec régularité.',
    objective: obj('t', 'capture_count', 50, { count: 50 }),
    paliers: [
      palier('bronze', 10, { xp: 500,  balls: { superball: 2 } }),
      palier('silver', 30, { xp: 1500, balls: { hyperball: 1 } }),
      palier('gold',   50, { xp: 3000, balls: { hyperball: 2 }, items: { stardust: 8 } }),
    ],
  },
  {
    id: 'ach_player_level',
    category: 'meta',
    title: 'Montée en Puissance',
    description: 'Progressez en niveau.',
    objective: obj('t', 'player_level', 20, { level: 20 }),
    paliers: [
      palier('bronze',  5,  { xp: 0,    balls: { pokeball: 5 } }),
      palier('silver', 10,  { xp: 0,    balls: { superball: 3 } }),
      palier('gold',   15,  { xp: 0,    balls: { hyperball: 2 } }),
      palier('platinum',20, { xp: 0,    cosmetic: 'Champion', balls: { hyperball: 5 } }),
    ],
  },
  {
    id: 'ach_storyteller',
    category: 'meta',
    title: 'Conteur',
    description: 'Terminez la chaîne de quêtes principale.',
    objective: obj('t', 'pokedex_count', 151, { count: 151 }),
    paliers: [
      palier('platinum', 151, { xp: 15000, cosmetic: 'Légende Vivante' }),
    ],
  },

  // ── SECRETS ──────────────────────────────────────────────────────────
  {
    id: 'ach_perfect_cycle',
    category: 'secret',
    title: 'Cycle Parfait',
    description: '???',
    hidden: true,
    objective: obj('t', 'happiness_threshold', 60, { threshold: 100, durationMinutes: 60 }),
    paliers: [
      palier('gold', 60, { xp: 1000, cosmetic: 'Cycle Parfait', items: { nectar: 10 } }),
    ],
  },
  {
    id: 'ach_golden_patience',
    category: 'secret',
    title: 'Patience d\'Or',
    description: '???',
    hidden: true,
    objective: obj('t', 'capture_with_ball', 1, { ballId: 'chronoball' }),
    paliers: [
      palier('gold', 1, { xp: 500, balls: { chronoball: 2 } }),
    ],
  },
  {
    id: 'ach_magikarp_fan',
    category: 'secret',
    title: 'Fan de Magicarpe',
    description: '???',
    hidden: true,
    objective: obj('t', 'capture_count', 10, { count: 10, filter: { pokemonId: 129 } }),
    paliers: [
      palier('gold', 10, { xp: 300, cosmetic: 'Badge Magicarpe', items: { water: 20 } }),
    ],
  },
  {
    id: 'ach_mew_everywhere',
    category: 'secret',
    title: 'Mythe Vivant',
    description: '???',
    hidden: true,
    objective: obj('t', 'capture_count', 1, { count: 1, filter: { pokemonId: 151 } }),
    paliers: [
      palier('platinum', 1, { xp: 5000, cosmetic: 'Ami de Mew' }),
    ],
  },
  {
    id: 'ach_morning_coffee',
    category: 'secret',
    title: 'Café du Matin',
    description: '???',
    hidden: true,
    objective: obj('t', 'time_window_capture', 7, { startHour: 6, endHour: 8, count: 7 }),
    paliers: [
      palier('gold', 7, { xp: 500, items: { bait_oran: 3 } }),
    ],
  },
  {
    id: 'ach_phoenix',
    category: 'secret',
    title: 'Phénix',
    description: '???',
    hidden: true,
    objective: obj('t', 'hatch_eggs', 25, { count: 25 }),
    paliers: [
      palier('gold', 25, { xp: 800, items: { milk: 5, nectar: 5 } }),
    ],
  },
  {
    id: 'ach_ghost_breeder',
    category: 'secret',
    title: 'Éleveur Fantôme',
    description: '???',
    hidden: true,
    objective: obj('t', 'capture_count', 10, { count: 10, filter: { type: 'ghost' } }),
    paliers: [
      palier('gold', 10, { xp: 600, items: { ghostlamp: 1, ecto: 10 } }),
    ],
  },
];
