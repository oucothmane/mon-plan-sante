# Mon Plan Santé

Application PWA (installable sur iPhone, fonctionne hors ligne) : https://oucothmane.github.io/mon-plan-sante/

## Où trouver les données (fichiers JSON)

Toute la configuration et les données du plan sont centralisées dans des fichiers JSON dédiés (lus par l'application) :

- **[plan-rules.json](plan-rules.json)** — Règles, objectif par défaut (`2 100 kcal/jour`), plancher strict (`2 000 kcal`), macros (`160 g` prot · `95 g` lipides), plafonds aliments et cardio (`50 min` ON · `30 min` OFF).
- **[foods.json](foods.json)** — Base des aliments et valeurs nutritionnelles **pour 100 g** (`kcal`, `P`, `G`, `L`, `Fibres`), exportable depuis *Réglages → Valeurs des aliments*.
- **[meals.json](meals.json)** — Les **3 prises** de la journée (2 repas + 1 shaker : Midi, Shaker, Soir).
- **[courses.json](courses.json)** — Liste de courses complète sur 8 jours (`4 ON + 4 OFF`).
- **[split.json](split.json)** — Programme d'entraînement PPL sur 6 jours (`Push` / `Pull` / `Legs`, `J1`–`J6`, 1 ON / 1 OFF), 6 exos · 16 séries/séance (+ dropset Élévations latérales, Face Pull, Mollets si en forme, alternance avant-bras en fin de Legs), RIR 2 strict RDL / 1–2 poly (3 séries) / 0–1 iso (3 séries) / RIR 0 sur les exos à 2 séries, routine Posture & gainage jours OFF (~12 min) et deload 6 jours.

## Règles de mise à jour (workflow & invariants)

- **Workflow choisi** : toutes les modifications durables des cibles, macros, aliments, repas, cardio ou charges se font **directement dans ces 5 fichiers JSON** avec l'assistant puis par commit sur `main` (pas d'écriture automatique vers GitHub depuis l'interface de l'app).
- **Zéro valeur en dur dans le code** : [`app.js`](app.js), [`nutritionEngine.js`](nutritionEngine.js) et [`index.html`](index.html) doivent toujours lire toutes les règles, cibles, plafonds, fibres, swaps protéines, cardio et règles d'entraînement depuis les 5 JSON.
- **Féculents de base** : riz basmati cru + patate douce crue.
- **Après modification** : vérifier avec `node --check app.js && node --check nutritionEngine.js && node --check sw.js && node nutritionEngine.test.js`. Garder `README.md` comme seul fichier Markdown du dépôt, et incrémenter `CACHE` dans [`sw.js`](sw.js) dès qu'un fichier de code change.

