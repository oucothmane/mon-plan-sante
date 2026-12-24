# Mon Plan Santé

Application PWA (installable sur iPhone, fonctionne hors ligne) : https://oucothmane.github.io/mon-plan-sante/

## Où trouver les données (fichiers JSON)

Toute la configuration et les données du plan sont centralisées dans des fichiers JSON dédiés (lus par l'application) :

- **[plan-rules.json](plan-rules.json)** — Règles, objectif par défaut (`2 100 kcal/jour`), plancher strict (`2 000 kcal`), macros (`160 g` prot · `95 g` lipides), plafonds aliments et cardio (`40 min` ON · `0 min` OFF, option `Tapis incliné 30 min` sur feu vert coach et paliers 0–2 pour l'onglet Cardio).
- **[foods.json](foods.json)** — Base des aliments et valeurs nutritionnelles **pour 100 g** (`kcal`, `P`, `G`, `L`, `Fibres`) utilisée par le moteur de base.
- **[meals.json](meals.json)** — Recettes saines (*Courses → Recettes*) et référentiel des 3 prises utilisé pour pré-remplir les quantités quotidiennes de courses (suivi repas géré sur Foodvisor).
- **[courses.json](courses.json)** — Liste de courses dynamique (4 / 6 / 8 / 10 jours) calculée depuis *Courses → Par jour* ; tous les compléments restent **hors calcul** avec leur moment de prise (`Matin`, `Midi`, `Shaker`, `Soir`).
- **[split.json](split.json)** — Programme d'entraînement Push / Pull / Legs 3 séances sur 6 jours (`Push` / `Pull` / `Legs`, `J1`–`J6`, 1 ON / 1 OFF) : **6 blocs · 16 séries + 1 dropset / séance** (Push : DI 60 kg, DC 60 kg, Pec-Deck 45 kg 2s, Élév. latérales + dropset, Barre au front 12 kg, Ext. triceps corde 25 kg 2s ; Pull : Tirage vertical neutre 70 kg, Rowing large 60 kg, Rowing unilatéral machine 2s, Face Pull corde + dropset, Curl EZ 17 kg, Curl marteau 19 kg 2s ; Legs : Presse 140 kg, RDL 60 kg, Leg Extension 50 kg 2s, Leg Curl 55 kg 2s, Step-up haltères, Mollets 40 kg + dropset), finisher Avant-bras en alternance 1 séance sur 2 (`Wrist Curls ⇄ Reverse Wrist Curls`, 2 × 15–20), tempo `2-0-X` poly / `2-1-1` iso, repos `2′30` Presse & RDL · `2′` autres poly · `1′30` iso · `1′` mollets & avant-bras, routine Posture 6 exos les jours OFF (~14 min : Pecs, Psoas, Levé de bassin, `Planche ⇄ Planche latérale` en alternance 1 OFF sur 2, Anaconda posture, Bird dog) et deload 6 jours.

## Règles de mise à jour (workflow & invariants)

- **Workflow choisi** : toutes les modifications durables des cibles, macros, aliments, repas, cardio ou charges se font **directement dans ces 5 fichiers JSON** avec l'assistant puis par commit sur `main` (pas d'écriture automatique vers GitHub depuis l'interface de l'app).
- **Zéro valeur en dur dans le code** : [`app.js`](app.js), [`nutritionEngine.js`](nutritionEngine.js) et [`index.html`](index.html) doivent toujours lire toutes les règles, cibles, plafonds, fibres, swaps protéines, cardio et règles d'entraînement depuis les 5 JSON.
- **Féculents de base** : pâtes Barilla Protein+ crues + patate douce crue.
- **Après modification** : vérifier avec `node --check app.js && node --check nutritionEngine.js && node --check sw.js && node nutritionEngine.test.js`. Garder `README.md` comme seul fichier Markdown du dépôt, et incrémenter `CACHE` dans [`sw.js`](sw.js) dès qu'un fichier de code change.

