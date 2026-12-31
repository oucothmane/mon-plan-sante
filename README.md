# Mon Plan Santé

Application PWA (installable sur iPhone, fonctionne hors ligne) : https://oucothmane.github.io/mon-plan-sante/

## Où trouver les données (fichiers JSON)

Toute la configuration et les données du plan sont centralisées dans des fichiers JSON dédiés (lus par l'application) :

- **[plan-rules.json](plan-rules.json)** — Règles, objectif par défaut (`2 100 kcal/jour`), plancher strict (`2 000 kcal`), macros (`160 g` prot · `95 g` lipides), plafonds aliments et cardio (trajet salle `20 + 20 min` en Jour ON · `0 min` OFF, séances optionnelles **Tapis incliné** et **Elliptique** `20 / 30 / 45 min`, paliers 0–2 et suivi 7 jours).
- **[foods.json](foods.json)** — Base des aliments et valeurs nutritionnelles **pour 100 g** (`kcal`, `P`, `G`, `L`, `Fibres`) utilisée par le moteur de base.
- **[meals.json](meals.json)** — Recettes saines (*Courses → Recettes*) et référentiel des 3 prises utilisé pour pré-remplir les quantités quotidiennes de courses (suivi repas géré sur Foodvisor).
- **[courses.json](courses.json)** — Liste de courses dynamique (4 / 6 / 8 / 10 jours) calculée depuis *Courses → Par jour* ; tous les compléments restent **hors calcul** avec leur moment de prise (`Matin`, `Midi`, `Shaker`, `Soir`).
- **[split.json](split.json)** — Programme d'entraînement Upper / Lower A-B sur 8 jours (`Upper A` / `Lower A` / `Upper B` / `Lower B`, `J1`–`J8`, 1 ON / 1 OFF) : **7 blocs · 19 séries / séance** (Upper A : Tirage vertical neutre 70 kg, DI 60 kg, Face Pull corde 2s, Pec-Deck 45 kg 2s, Élév. latérales, Barre au front 12 kg, Curl EZ 17 kg ; Upper B : Rowing large 60 kg, DC 60 kg, Rowing unilatéral machine 2s, Écarté poulie haute 2s, Élév. latérales, Curl marteau 19 kg, Ext. triceps corde 25 kg ; Lower A : Presse 140 kg, Step-up haltères, Leg Curl 55 kg, Leg Extension 50 kg, Mollets 40 kg, Wrist Curls 2s, Reverse Wrist Curls 2s ; Lower B : RDL 60 kg, Step-up haltères, Leg Curl 55 kg, Leg Extension 50 kg, Mollets 40 kg, Wrist Curls 2s, Reverse Wrist Curls 2s), tempo `2-0-X` poly / `2-1-1` iso, repos `2′30` Presse & RDL · `2′` autres poly · `1′30` iso · `1′` mollets & avant-bras, routine Posture 6 exos les jours OFF (~14 min : Pecs, Psoas, Levé de bassin, `Planche ⇄ Planche latérale` en alternance 1 OFF sur 2, Anaconda posture, Bird dog) et deload 8 jours.

## Règles de mise à jour (workflow & invariants)

- **Workflow choisi** : toutes les modifications durables des cibles, macros, aliments, repas, cardio ou charges se font **directement dans ces 5 fichiers JSON** avec l'assistant puis par commit sur `main` (pas d'écriture automatique vers GitHub depuis l'interface de l'app).
- **Zéro valeur en dur dans le code** : [`app.js`](app.js), [`nutritionEngine.js`](nutritionEngine.js) et [`index.html`](index.html) doivent toujours lire toutes les règles, cibles, plafonds, fibres, swaps protéines, cardio et règles d'entraînement depuis les 5 JSON.
- **Féculents de base** : pâtes Barilla Protein+ crues + patate douce crue.
- **Après modification** : vérifier avec `node --check app.js && node --check nutritionEngine.js && node --check sw.js && node nutritionEngine.test.js`. Garder `README.md` comme seul fichier Markdown du dépôt, et incrémenter `CACHE` dans [`sw.js`](sw.js) dès qu'un fichier de code change.

