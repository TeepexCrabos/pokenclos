# Ressources & Items — Pokénclos

## Ressources de base (21)

### Nourriture
| ID | Label | Icône | Qté départ | Description |
|----|-------|-------|-----------|-------------|
| oran | Baie Oran | 🫐 | 20 | Baie bleue commune. Base de la plupart des appâts. |
| sitrus | Baie Sitrus | 🍊 | 0 | Grosse baie orange. Restaure plus de faim. |
| pamtre | Baie Pamtre | 🫒 | 0 | Baie juteuse. Restaure faim et soif simultanément. |
| kika | Baie Kika | 🌶️ | 0 | Épicée. Réservée aux Pokémon Feu. |
| peche | Baie Pêche | 🍑 | 0 | Douce et sucrée. Augmente légèrement le bonheur. |
| viande | Viande séchée | 🥩 | 0 | Produite par les Pokémon Combat et Normal. |
| nectar | Nectar floral | 🌸 | 0 | De Paras et Rafflesia. Restaure le bonheur. |

### Boisson
| ID | Label | Icône | Qté départ | Description |
|----|-------|-------|-----------|-------------|
| water | Eau fraîche | 💧 | 20 | Restaure la soif de tous. |
| seawater | Eau de mer | 🌊 | 0 | Récoltée sur la Côte. Distillable (tech CR-4). |
| milk | Lait de Rondoudou | 🥛 | 0 | Restaure massivement tout. |

### Minéral
| ID | Label | Icône | Qté départ | Description |
|----|-------|-------|-----------|-------------|
| stone | Éclat de pierre | 🪨 | 0 | Fragment minéral des cavernes. |
| stardust | Poudre d'étoile | ✨ | 0 | Des Pokémon Roche évolués. |
| shell | Écaille nacrée | 🐚 | 0 | Des Pokémon Eau côtiers. |

### Matériau
| ID | Label | Icône | Qté départ | Description |
|----|-------|-------|-----------|-------------|
| leaf | Feuille sèche | 🍂 | 3 | Matériau polyvalent de base. |
| silk | Toile de soie | 🕸️ | 0 | De Caterpie et Aspicot. |
| nut | Coque de noix | 🌰 | 0 | Enveloppe dure des Pokémon Plante. |
| ecto | Ectoplasme | 👻 | 0 | De Fantominus et Spectrum. |
| feather | Plume légère | 🪶 | 0 | Des Pokémon Vol. |
| mushroom | Champignon mystère | 🍄 | 0 | De Paras/Parasect. |

### Énergie
| ID | Label | Icône | Qté départ | Description |
|----|-------|-------|-----------|-------------|
| ember | Braise ardente | 🔥 | 0 | Des Pokémon Feu. |
| spark | Charge électrique | ⚡ | 0 | Des Pokémon Électrik. |

---

## Appâts craftés (8)

| ID | Label | Icône | Effet | Multiplicateur capture |
|----|-------|-------|-------|----------------------|
| bait_oran | Appât Baie Oran | 🫐 | Attire Plante, Eau, Normal +20% pendant 2h | ×1.10 |
| bait_sitrus | Appât Baie Sitrus | 🍊 | Attire Feu, Sol, Roche +25% | ×1.15 |
| bait_kika | Appât Baie Kika | 🌶️ | Attire Feu, Combat +40% (×2 la nuit) | ×1.20 |
| bait_floral | Appât Floral | 🌸 | Attire Insecte, Fée, Plante | ×1.10 |
| bait_water | Appât Aquatique | 🌊 | Attire Eau, Roche +30% | ×1.10 |
| bait_cave | Appât Souterrain | 🪨 | Attire Roche, Sol, Poison (Caverne/Montagne) | ×1.10 |
| bait_night | Appât Nocturne | 👻 | Attire Spectre, Psy — apparitions ×2 entre 20h–6h | ×1.40 (nuit) |
| sweet | Appât Doux | 🍬 | Attire Normal, Fée, Vol +30% | ×1.15 |

---

## Pokéballs (6)

| ID | Nom | Qté départ | Multiplicateur | Note |
|----|-----|-----------|---------------|------|
| pokeball | Poké Ball | 20 | ×1.0 | Taux de base |
| superball | Super Ball | 10 | ×1.5 | Tous Pokémon |
| hyperball | Hyper Ball | 5 | ×2.0 | Tous Pokémon |
| nightball | Nuit Ball | 0 | ×3.0 / ×1.0 | ×3.0 nuit (20h–6h) / ×1.0 jour |
| chronoball | Chrono Ball | 0 | ×1.0 → ×4.0 | +0.1× par minute d'attente (max ×4) |
| floreball | Flore Ball | 0 | ×2.5 | Forêt / Prairie uniquement |

---

## Recettes de craft (15)

### Appâts (8)
| Recette | Ingrédients | Output | Débloquée par |
|---------|-------------|--------|--------------|
| Appât Baie Oran | 3× oran + 2× leaf | 1× bait_oran | — |
| Appât Baie Sitrus | 5× sitrus + 1× nut | 1× bait_sitrus | — |
| Appât Baie Kika | 4× kika + 2× ember | 1× bait_kika | — |
| Appât Floral | 3× nectar + 2× oran | 1× bait_floral | — |
| Appât Aquatique | 4× water + 2× shell | 1× bait_water | — |
| Appât Souterrain | 3× stone + 2× nut | 1× bait_cave | — |
| Appât Nocturne | 2× ecto + 2× nectar + 3× leaf | 1× bait_night | CR-1 |
| Appât Doux | 4× peche + 1× milk | 1× sweet | CR-1 |

### Pokéballs (6)
| Recette | Ingrédients | Output | Débloquée par |
|---------|-------------|--------|--------------|
| Poké Ball | 5× leaf + 2× stone | 3× pokeball | — |
| Super Ball | 5× leaf + 2× stardust + 3× water | 2× superball | — |
| Hyper Ball | 4× stardust + 2× spark + 3× stone | 1× hyperball | CA-1 |
| Nuit Ball | 3× ecto + 2× nut + 1× stardust | 1× nightball | CA-1 |
| Chrono Ball | 4× silk + 3× spark + 2× stardust | 1× chronoball | CA-2 |
| Flore Ball | 3× nectar + 4× leaf | 1× floreball | CR-1 |

### Élevage (6)
| Recette | Ingrédients | Output | Effet | Débloquée par |
|---------|-------------|--------|-------|--------------|
| Abreuvoir basique | 3× stone + 2× water | 1× waterer | Soif décline -30% | — |
| Abreuvoir amélioré | 2× silk + 4× stone + 5× water | 1× wat2 | Soif décline -60% | — |
| Mangeoire standard | 3× nut + 3× leaf | 1× feeder | Faim décline -25% | — |
| Coussin de bonheur | 3× nectar + 1× milk + 4× peche | 1× cushion | Bonheur décline -50% | — |
| Nid douillet | 4× feather + 3× silk | 1× nest | Cooldown reproduction -20% | CR-3 |
| Lampe à spectre | 2× ecto + 1× spark + 2× stardust | 1× ghostlamp | Drops de nuit ×2 | CR-5 |
