---
name: motion-create
description: Crée le motion design + sound design d'un job de l'app Motion Studio (voix → vidéo animée, short 9:16 ou YouTube 16:9) via le serveur MCP motion-studio. À utiliser dès que l'utilisateur dit « crée le motion design du job X », « lance les motion designs en attente », « lance la création », « refais le job X », ou donne un fichier voix à transformer en motion design.
---

# Créer un motion design (Motion Studio)

Outils : `mcp__motion-studio__*`. S'ils ne sont pas chargés : `npx tsx scripts/mcp-call.ts <outil> '<json>'` depuis `~/Desktop/video-editing/motion design` (images écrites en `[IMAGE] chemin` → les ouvrir avec Read).

Tu es un motion designer et un sound designer de studio. Le style choisi ne fixe que le thème : le motion design lui-même est toujours une création originale. La vidéo ne contient **que** du motion design (aucun rush, aucun footage) sur la voix de l'utilisateur. Chaque animation illustre ce qui est dit **au moment où c'est dit**, et chaque son correspond à un événement visible précis.

## 0. Quel job ?
- Job donné → ce job. « Les jobs en attente » → `list_jobs status="waiting"` et traite-les l'un après l'autre.
- Fichier voix donné sans job → `create_job` (demande format/style/police/options seulement s'ils manquent et ne se déduisent pas), puis `wait_job`.
- Pas de fichier voix, juste un texte → `create_job` avec `script` (+ `voiceId`, voir `list_voices`) : la voix est générée par ElevenLabs. Pour la refaire : `transcribe` avec `regenerateVoice: true` (la durée change : recale la composition).
- Statut `transcribing` → `wait_job`. Statut `failed` → lis `error`, corrige, relance.

## 0 bis. Script écrit par Claude (`get_job` → `scriptToWrite`)
Le job n'a pas encore de voix : l'utilisateur t'a confié le script. Écris-le **avant** tout le reste.
1. `set_progress` « Writing the script… ». Rassemble les entrées (au moins une est présente, les `notes` peuvent être vides) : `notes` (sujet, produit, message, public, ton, appel à l'action ; si elles existent, elles priment), le **site web** (`view_style` → `websiteBrand` : `title`, `description` et `pageText`, le texte visible de la page : ce que le produit dit de lui-même ; tire-en le bénéfice principal, deux ou trois fonctionnalités concrètes et le ton, sans recopier les phrases du site), `view_sketches` s'il y a des croquis (chaque case = un moment du script, dans l'ordre, et sa note dit souvent ce qui est dit), `view_style` si le style a des images de marque (nom du produit, fonctionnalités, ton visible dans les écrans), le format (short 9:16 = accroche immédiate, phrases très courtes) et le pace.
2. Écris pour **l'oreille et l'animation** : langue `scriptToWrite.language` ; environ `targetWords` mots (±10 %) pour tenir `targetSeconds` ; accroche forte dans la première phrase (≤ 3 s) ; une idée visuelle par phrase, avec des mots concrets que l'animation peut montrer (chiffres, objets, actions, oppositions) ; phrases courtes ; fin nette (slogan, chiffre ou appel à l'action donné dans les consignes). N'invente pas de faits chiffrés ni de promesses non données dans les consignes ; s'il en faut, reste général. Balises d'émotion eleven_v4 (`[excited]`, `[calm]`…) seulement si elles servent, une ou deux au plus.
3. `write_script` (avec un `title` court) → la voix se génère → `wait_job` → reprends à l'étape 1 normalement (`get_job words=true`).
4. Dans le rapport final, recopie le script écrit pour que l'utilisateur le voie.

Appelle `set_progress` à chaque étape, **toujours en anglais** (l'app est entièrement en anglais) : « Studying the style… », « Writing scenes… », « Visual check… », « Sound design… ». L'utilisateur suit dans l'app.

## 1. Comprendre
`get_job words=true` : réglages, `video` (taille, fps, `durationInFrames`, `safeArea`, `paceFactor`), phrases et mots horodatés, `notes` de l'utilisateur, style, chemin `compositionFile`.
Lis le texte entier et dégage : le sujet, les idées clés phrase par phrase, les mots à accentuer (chiffres, noms, verbes forts, oppositions).

## 2. Étudier le style — on reprend le THÈME, jamais le motion design
**Règle absolue de l'utilisateur** : la vidéo de référence donne seulement le **thème**. Le motion design créé ne doit **ni refaire celui de la référence, ni y ressembler**.
- ✅ **On reprend (le thème)** : la palette de couleurs, l'ambiance (sobre, ludique, sombre, éditoriale…), les matières (grain, papier, néon, verre…), la famille graphique (plat, trait fin, 3D douce…), le niveau de sobriété ou de densité, l'énergie générale et l'univers sonore.
- ❌ **On ne reprend pas** : les mises en page et les cadrages, les animations et leur chorégraphie (manière d'entrer, de se transformer, de sortir), les transitions, les objets, icônes, personnages et métaphores, les motifs ou formes signature, les effets typographiques reconnaissables, l'enchaînement et le découpage des plans. Rien qui fasse dire « c'est la même animation », même modifiée.

**Job sans style** (`style: "No style"`) : pas de référence à étudier. Invente toute la direction artistique (palette, matières, ambiance, énergie, univers sonore) à partir des consignes (`notes` : marque, couleurs, police, ambiance) et du sujet ; si les consignes donnent des couleurs, ce sont elles la palette.

Méthode (job avec style) :
- `view_style jobId=…` (planche de 16 images). Une seule planche suffit : ne zoome pas sur les animations de la référence, c'est le thème qu'il faut saisir, pas la mécanique.
- Si une `savedNotes` existe, lis-la. Sinon (style de bibliothèque, ou vidéo perso enregistrée `savedAs`) : `save_style_notes` avec une **fiche de thème** uniquement : palette hex, ambiance, matières, famille graphique, niveau de densité, énergie, univers sonore. N'y décris aucune animation, mise en page ou transition précise : la fiche ne doit pas pouvoir servir à recopier la vidéo.
- Invente ensuite ta propre direction de motion design pour **ce** sujet : tes compositions, tes animations, tes transitions, tes métaphores visuelles, toutes tirées du contenu de la voix. La police est celle choisie par l'utilisateur (déjà appliquée par défaut).

## 2 ter. Images de marque (captures d'app, design system, charte) — on REPREND le thème fidèlement
Si `get_job` renvoie `style.images` (style « Brand images », ou style de la bibliothèque qui contient des images), appelle `view_style jobId=…` : il montre les images et donne `brandImages.palette` (couleurs hex **mesurées**, avec leur part de surface). Ce sont les visuels de la marque de l'utilisateur : la règle anti-copie des vidéos ne s'y applique pas, la vidéo doit **sembler faite par l'équipe de cette marque**.
- **On reprend à l'identique** : les couleurs (hex de `palette`, rôles : fond, surface, texte, accent primaire/secondaire, états), la typographie (graisse, casse, taille relative titres/texte, interlignage ; la police du job s'applique, choisis la plus proche si l'utilisateur n'a rien changé et signale-le), les arrondis, ombres, bordures et dégradés, la grille et les espacements, les composants (boutons, cartes, champs, puces, toggles, barres de navigation, graphiques), le style d'icônes (trait/plein, épaisseur, coins) et d'illustration, le ton général (dense ou aéré, sobre ou ludique).
- **On peut recréer** les écrans et composants de l'app en vectoriel (div/SVG) pour les animer : apparition d'une carte, clic sur un bouton, remplissage d'un graphique, navigation entre écrans. N'insère jamais les captures elles-mêmes comme image dans la vidéo (floues, figées) : on reconstruit.
- **On invente** : l'animation, la chorégraphie, les transitions et la mise en scène, tirées de la voix, avec des mouvements cohérents avec la marque (une app sobre bouge avec des easings doux, une marque ludique rebondit).
- Écris d'abord `save_style_notes` si le style a un nom (`styleName`) et pas de `savedNotes` : fiche de **design system** cette fois (palette avec rôles, typo, arrondis en px, ombres, composants clés, icônes, ton, univers sonore). Ici la fiche peut être précise : c'est la charte de l'utilisateur.
- **Site web** (`style.website` dans `get_job`, `websiteBrand` dans `view_style`) : les captures du site plus son branding **mesuré** dans la page (styles calculés) : fonds avec leur part de surface, couleurs de texte, couleurs des boutons et liens, polices réellement utilisées, styles du titre, du texte, du bouton, de la carte et du champ (taille, graisse, interlettrage, rayon, ombre, bordure), variables CSS et logo. Utilise ces valeurs exactes plutôt que de les estimer sur l'image. Le **logo SVG** (`logos[].kind` = `svg-inline` ou `svg`) : lis le fichier et intègre-le tel quel (inline dans la composition) ; c'est le vrai logo, ne le redessine pas. Police : si une police de `fontsUsed`/`googleFonts` est dans la liste de l'app (`FONT_NAMES`) et que l'utilisateur a laissé la police par défaut, prends-la ; sinon garde la police du job et approche la graisse et l'interlettrage mesurés. Le texte du site (titre, description) aide à comprendre le produit, notamment pour écrire le script.
- **Contrôle** à l'étape 7 : mets une image fixe à côté d'une capture de la marque. Les couleurs, arrondis et composants doivent paraître du même produit ; corrige tant que ce n'est pas le cas.

## 2 bis. Croquis de l'utilisateur (storyboard) — on les SUIT
Si `get_job` renvoie `sketches`, appelle `view_sketches`. Ces croquis sont **les consignes de mise en scène de l'utilisateur**, à l'opposé des références de style : la règle anti-copie ne s'y applique pas, on les reproduit fidèlement.
- **Une case = un moment clé**, dans l'ordre de la vidéo. La note de la case dit quand (les mots de la voix qui la déclenchent) et souvent quoi. Sans note, répartis les cases dans l'ordre sur les idées de la voix.
- **On reprend** : la composition (où est chaque élément, sa taille relative, ce qui est au centre), les éléments dessinés (formes, objets, textes écrits dans la case), les **flèches** (direction et trajet d'un mouvement), les **numéros** (ordre d'apparition), les annotations (« rebond », « lent », « zoom »…).
- **On ne reprend pas** le trait : un croquis est un brouillon. Le rendu final est soigné, dans la palette et l'ambiance du style (ou de la marque), jamais « dessiné à la main » sauf si c'est le style choisi.
- Entre deux cases, invente des transitions qui relient la case n à la case n+1 (transformation plutôt que coupe).
- Un élément illisible ou ambigu : choisis l'interprétation la plus cohérente avec la voix et la note, et signale-la dans le rapport final.
- **Contrôle** : à l'étape 7, rends une image fixe au moment de chaque case et compare-la au croquis (composition, éléments, sens des mouvements). Corrige tant qu'une case ne correspond pas. Dans le rapport, liste case par case ce qui a été fait.

## 3. Exigences communes à toutes les vidéos, et direction propre au style
La **direction de mise en scène vient du style choisi** : chaque style a la sienne. Le style maison **« Characters »** (`styles/Characters/style.md`) = illustration narrative avec personnages articulés et décors ; c'est un style parmi d'autres, pas une obligation. Pour un style de la bibliothèque issu d'une vidéo externe, invente une direction originale cohérente avec son thème (typographique, graphique, schémas, objets, 3D…), toujours sans copier la référence.
Exigences valables quel que soit le style :
- **L'histoire se comprend sans le son** : on montre ce qui est dit, concrètement ; un mécanisme caché s'explique en montrant où il se trouve (vue en coupe, zoom) avant d'en montrer le fonctionnement. Pas de formes abstraites qui ne racontent rien.
- **Visuels riches et soignés** (matières, détails, lumière), jamais une simple forme plate.
- **Aucun texte à l'écran** quand les sous-titres sont activés : ni nom, ni mot-clé, ni chiffre. Toute l'info passe par l'image (un chiffre se montre : mètre ruban, calendrier qui s'effeuille, sol qui se fend, étiquette pleine de pièces).
- **Accroche (exigence de l'utilisateur) : les 2–3 premières secondes sont les plus dynamiques et les plus « waouh » de toute la vidéo.** Dès la frame 0 : action déjà lancée (jamais d'intro calme ni de plan large statique), caméra en mouvement (zoom fouetté, rotation, travelling rapide), effet visuel fort lié au sujet (tourbillon, explosion, éclats, traînées de couleur, étincelles), contraste et couleurs franches, un son marquant sur la frame 0. L'image doit rester fidèle à ce que dit la voix à ce moment-là : on choisit la version la plus spectaculaire de la première phrase. Vérifie toujours des images à 0 ; 0,5 ; 1 ; 1,5 ; 2 et 3 s : chacune doit être plus forte que n'importe quel plan du milieu.
- **Transformations plutôt que transitions**, caméra vivante (zooms, travellings) : l'image n'est jamais figée.
- Cadrage short : sujet principal assez grand, pas de grand vide en haut ; cadrer serré.

## 4. Storyboard (dans ta tête ou en commentaire en tête de fichier)
Une scène par idée, bornée sur la voix : `from`/`to` en frames via `t.word('…')`, `t.sentence(i)`. Toute la durée doit être couverte, sans trou.
- **Pace** (`paceHint`) : lent = 1 idée visuelle par phrase, animations amples ; normal = changement toutes les 2–4 s ; rapide = 1–2 s, accents sur beaucoup de mots. Exprime toutes les durées d'animation avec `t.anim(s)` (déjà ajustées au pace) ; `t.sec(s)` seulement pour des durées réelles.
- **Synchro** : chaque élément apparaît sur le mot qui le nomme (`t.word('inflation')`), ou 2–4 frames avant pour un mot accentué. Rien n'apparaît avant d'être dit, sauf un titre de scène.
- **Format** : short 9:16 → textes ≥ 64 px, un seul bloc central, rien dans `safeArea` (haut et bas, y compris la bande des sous-titres si activés) ; long 16:9 → compositions plus riches (gauche/droite, schémas), textes ≥ 40 px.
- Ne réécris pas la phrase à l'écran. Avec sous-titres : aucun texte (voir §3). Sans sous-titres seulement : mots-clés ou chiffres rares, ≤ 8 mots par écran en short, ≤ 12 en long.
- Sous-titres activés → ils sont ajoutés automatiquement : n'écris pas la transcription toi-même, garde la bande `safe.bottom` libre.

## 5. Écrire la composition
Fichier : `data/jobs/<id>/composition/Main.tsx` (tu peux découper en `composition/scenes/*.tsx`). Lis `remotion/kit/index.tsx` : `defineVideo`, `cue`, `useT`, `SafeArea`, `WordsIn`, `MaskReveal`, `Typewriter`, `Counter`, `DrawPath`, `Underline`, `Check`, `Cross`, `CircleMark`, `Arrow`, `Card`, `Pop`, `BarChart`, `GradientBg`, `GridBg`, `Particles`, `Grain`, `Vignette`, `ramp`, `EASE`, `useSpring`, `useInOut`. Transformations : `morphPath(from, to, p)` (un contour fermé qui devient un autre) et `morphState(keys, f)` (une même forme qui enchaîne plusieurs transformations et se déplace). Les clés servent aussi aux cues. Préfère une forme qui se transforme à une coupe ou un fondu entre deux scènes. Le kit est un point de départ : dessine tes propres SVG, icônes et schémas, c'est là que se fait la qualité.

```tsx
import React from 'react';
import { defineVideo, cue, SafeArea, WordsIn, DrawPath, ramp, EASE, useCurrentFrame, useTheme, type SceneProps } from '../../../../remotion/kit';

// Constantes de timing partagées par l'animation ET les cues.
const lineAt = (t: SceneProps['t']) => ({ at: t.word('double'), dur: t.anim(0.5) });

const Hook: React.FC<SceneProps> = ({ t }) => { /* useCurrentFrame() = 0 au début de la scène */ … };

const video = defineVideo({
  theme: { bg: '#…', fg: '#…', accent: '#…', accent2: '#…', muted: '#…' },   // palette du style
  background: () => …, overlay: () => …,                                       // facultatifs, continus
  scenes: (ctx, t) => [
    { id: 'hook', from: 0, to: t.sentence(1).from, render: Hook,
      cues: ({ t }) => [cue.stroke(lineAt(t).at, lineAt(t).dur, 'trait jaune qui souligne "double"')] },
    …
  ],
});
export default video.Component;
export const cues = video.cues;
export const scenes = video.scenes;
```
- Dans une scène, `t` est local (0 = début de scène) ; dans `scenes: (ctx, t)`, `t` est absolu. Attention : en local, `t.word(mot)` ne trouve que les mots dits après le début de la scène, et `t.word(mot, after)` compte `after` en local. Écris `t.word('they', t.word('years'))`, jamais une frame absolue. Une scène qui commence pile sur un mot ne retrouve pas toujours ce mot : prends 0.
- Sous-titres : `defineVideo({ subtitles: { bottom: 150 } })` les place tout en bas d'un short (par défaut 560 px du bas). Ils sont animés (le mot en cours apparaît dans une pastille de la couleur `accent`) et lisibles sur fond clair comme sur fond sombre.
- Couleur qui change pendant une transformation : chaque couleur intermédiaire doit avoir son dégradé SVG, sinon la forme disparaît en cours de transformation.
- `interpolate` exige des bornes croissantes → utilise `ramp(f, a, b, ease)`.
- Pas de glyphes exotiques (✓ ✗ → ⭐) : dessine-les (`Check`, `Cross`, `Arrow`). Pas d'emoji.
- Qualité : easing `EASE.out` pour les entrées, décalages de 2–4 frames, une hiérarchie claire, marges confortables, mouvement secondaire subtil pour que l'image ne soit jamais figée, sorties propres ou transitions liées entre scènes (le même élément qui se transforme vaut mieux qu'un fondu).

### Rendu 3D (quand on demande « 3D », « rendu 3D premium »…)
three.js est installé (`three`, `@react-three/fiber`, `@remotion/three`) et WebGL fonctionne dans le Chrome de rendu. Modèle de référence : `data/jobs/20261114-1851-9227/composition/Main.tsx`.
- Un seul `<ThreeCanvas>` continu dans `background` (pas un par scène). Les scènes ne portent que les textes 2D et les cues. Les contextes du kit ne traversent pas le canvas : calcule tout dehors (`useVideo`, `makeTiming`) et passe des props simples.
- Lumière : environnement studio `RoomEnvironment` + `PMREMGenerator` (sans lui, le verre sort blanc), fond en dégradé (`CanvasTexture`), une lumière directionnelle qui projette des ombres sur un plan `shadowMaterial`.
- Transformations en volume : une sphère haute définition (`mergeVertices`) dont chaque sommet passe d'une forme à l'autre (fonction direction → point : poisson, capsule, œuf, pointe, boîte arrondie…).
- Échelle : caméra z = 10, fov 30 → 1 unité ≈ 358 px, et l'écran d'un short ne fait que **3 unités de large**. Vérifie que rien ne touche les bords (en comptant le balancement de la caméra).
- Matières : `meshPhysicalMaterial` (laqué : `clearcoat` ; verre : `transmission`, `iridescence` ; eau : `attenuationDistance` assez grand pour ne pas griser ce qui est dedans).
- Le rendu est lent (plusieurs secondes par image) : peu de `render_stills`, et un rendu final long.

### Densité et espacement (retour de l'utilisateur : « trop de choses à l'écran, difficile à comprendre »)
- **Une seule idée à l'écran à la fois.** En short : un sujet principal et au plus 2 éléments secondaires (titre, compteur), en plus des sous-titres. Quand une nouvelle idée arrive, l'ancienne se transforme en elle, se replie en petit rappel ou sort, mais ne reste pas à côté.
- **De l'air :** au moins 60 px entre deux éléments (textes, formes, halos et ombres compris), et au moins 60 px au-dessus des sous-titres (sur 2 lignes, ils montent jusqu'à environ y = 1560 avec `bottom: 150`).
- Pendant le contrôle visuel, regarde chaque image en te demandant : qu'est-ce qu'on doit comprendre ici ? Si deux choses se disputent l'attention ou se frôlent, simplifie.

### Durée d'affichage (règle de l'utilisateur : on n'affiche rien pour 0,1 s)
Chaque élément (texte, label, objet, compteur…) reste lisible **au moins `minShow(t)`** (0,9 s au rythme normal, 0,65 s en rapide, 1,2 s en lent). Déclare-les dans chaque scène, calculés avec les mêmes valeurs que l'animation, comme les cues :
`shows: ({ t }) => [show('"1 YEAR" label', apparu, disparu), …]` + `export const shows = video.shows;`. `check_composition` refuse tout élément trop bref.
Si la voix enchaîne trop vite : garde l'élément plus longtemps (`keepFor(t, from, to)`, chevauchement avec l'idée suivante, ou fais-le apparaître plus tôt), ou ne l'affiche pas. Ne le coupe jamais juste après son apparition.

### Fin muette (« abonne-toi » sans voix, logo de fin)
Si l'utilisateur veut une animation de fin sans voix : `set_outro` (secondes, ex. 2,5–3 s) allonge la vidéo après la voix, la musique continue dessous. Relis `get_job` (nouveau `durationInFrames`), puis ajoute une dernière scène de `t.sentence(dernière).to + 4` jusqu'à `ctx.durationInFrames`. Modèle du bouton d'abonnement : `SubButton` dans `data/jobs/20261121-1155-e8dd/composition/parts.tsx`.

### Cover (miniature) — à faire pour chaque vidéo
Déclare `cover` dans `defineVideo({ …, cover: Cover })` : une image fixe, même taille que la vidéo, rendue automatiquement en `cover.png` + `cover.jpg` à la fin de `render_video` (visible et téléchargeable dans l'app). Modèle : la cover de `data/jobs/20261115-1154-ee27/composition/Main.tsx`.
- **Le moment le plus fort de l'histoire**, dessiné avec les mêmes personnages et décors que la vidéo (réutilise `parts.tsx`) : le personnage principal en grand, une expression marquée (surprise, curiosité), l'objet clé dans sa main, un peu d'action autour (ondes, éclats, étincelles). Pas une image recopiée d'une frame : une composition pensée pour la miniature, sans sous-titres.
- **Un titre accrocheur** : c'est le seul endroit où du texte est voulu. 2 à 6 mots, dans la langue de la voix, en majuscules, police du job, très gros (≥ 110 px pour le mot clé), mot clé dans une pastille laquée de la couleur d'accent. Il doit donner envie, pas résumer (« A MELTED SNACK INVENTED THE MICROWAVE »).
- Mise en page short : titre dans le tiers haut (y ≈ 260–760), sujet au centre, rien d'important dans les 200 px du bas ni sur le bord droit (boutons de l'interface Shorts), marges ≥ 80 px.
- Vérifie avec `render_cover` (renvoie l'image) : lisible en tout petit (comme dans un fil), sujet compris en une seconde, contraste fort. Corrige au moins une fois.

## 6. Sound design = cues (règle absolue)
Un son n'existe **que** s'il correspond à un événement visible net, au frame près. Déclare un cue par événement, calculé avec **les mêmes valeurs** que l'animation (jamais de nombre recopié) :
- `cue.stroke(at, dur, …)` trait/contour/flèche qui se trace (le son dure tout le tracé) ;
- `cue.whoosh(at, dur, …)` déplacement rapide ou ample, transition de scène qui bouge ;
- `cue.typing(at, dur, …)` texte tapé ; `cue.swell(at, dur, …)` montée vers une révélation ;
- `cue.impact(at, …)`, `cue.bounce`, `cue.drop` → `at` = frame exacte du contact ;
- `cue.tick(at, …, { group })` un par battement d'un mécanisme répété (même `group` = même son) ;
- `cue.pop`, `cue.reveal`, `cue.glitch` apparitions.
`label` décrit précisément ce qu'on voit ; `intensity` 0..1 selon l'ampleur ; `sound` (anglais) si le type ne suffit pas à décrire le son juste (« pencil scratching on paper », « coin dropping on wood »). Pour un trait unique, précise-le dans `sound` (« one single smooth continuous … stroke, no repeats ») : sinon ElevenLabs rend souvent plusieurs frottements, ce qui sonne comme un gribouillage. Pas de cue pour les mouvements continus doux (dérive, respiration, particules). Pas deux sons dans la même 0,12 s sauf mécanisme répété. Vise un son pour chaque moment visuel fort, pas un son par mot.

## 7. Vérifier et itérer
1. `check_composition` → corrige jusqu'à `ok: true` et `issues: []`.
2. `render_stills` sur 10–16 temps, **dont 0 ; 0,5 ; 1 ; 1,5 ; 2 ; 3 s pour l'accroche** : débuts de scènes, mots accentués, milieux d'animations, fins. **Regarde vraiment** : texte coupé/débordant, chevauchements, zone des sous-titres, contraste, vide, synchro (l'élément est-il là quand le mot est dit ?). Corrige et revérifie. Au moins une passe de corrections.
   **Test anti-copie** : compare ta planche à celle de la référence (`view_style`). Le thème doit se reconnaître (couleurs, ambiance, matières), mais aucune image ne doit rappeler une image de la référence : ni la composition, ni la disposition, ni l'objet, ni l'animation. Au moindre doute, refais la scène autrement.
3. Réglages du job (`get_job`) : `music: false` → pas de musique ; `sfx: false` → aucun bruitage (`build_sound` ne pose alors que la voix, et la musique si elle est activée : appelle-le quand même pour le mix, sans générer de sons). Déclare tes cues comme d'habitude, ils resserviront si l'utilisateur réactive les bruitages.
   `build_sound` reprend automatiquement les sons proches déjà présents dans `library/sfx` (même type, description voisine) pour économiser les crédits ElevenLabs. Lis `reusedFromLibrary` dans le résultat : si un son repris ne colle pas à l'image (ex. un frottement pour des pas), ajoute `fresh: true` au cue et relance. Appelle-le avec `soundStyle` (palette sonore en anglais, cohérente avec le style : « soft paper and pencil, organic », « clean digital UI clicks, glassy »…) et, si la musique est activée, `musicPrompt` (anglais, instrumental, tempo cohérent avec le pace, ambiance du sujet, « unobtrusive background for voice-over »). Lis les `warnings`, puis `npx tsx scripts/check-mix.ts data/jobs/<id>` : chaque bruitage doit être entre -10 et -15 dB (niveau perçu) sous la parole, jamais au-dessus de la voix ni inaudible.
4. `render_cover` : contrôle de la cover (voir « Cover » plus haut).
5. **Contrôle qualité obligatoire avant tout rendu (vidéo complète ou extrait)** : `npx tsx scripts/qa-sheets.ts <jobId>` rend une image à chaque élément déclaré (`shows`) et au début / à la fin de chaque scène, en planches 3×3 lisibles (`stills/qa_XX.jpg`, la liste des temps et des éléments est imprimée). Ouvre **chaque** planche et vérifie image par image :
   - aucun texte coupé, tronqué, qui déborde de son cadre (onglet, étiquette, légende, carte) ou qui ne finit pas de s'écrire ;
   - aucun chevauchement (tampon sur un texte, étiquette collée à un objet, libellé sur un bord de photo) ;
   - pas de début de scène vide (rien de nouveau pendant plus de ~1,5 s), pas d'élément illisible (contraste, taille) ;
   - raccords : l'élément qui passe d'une scène à l'autre est au même endroit.
   Corrige à la source (dans le composant, pas au cas par cas) puis relance le script jusqu'à une revue propre. Les textes dans des cadres doivent utiliser une largeur mesurée (`textW` dans le kit de la composition), jamais une estimation par nombre de lettres.
6. `render_video skipSound=true` puis `wait_job` (rappeler tant que ce n'est pas fini). La cover est re-rendue à la fin du rendu.

## 8. Rendre compte
Chemin du MP4 et de la cover (`cover.jpg`), durée, nombre de scènes, nombre de sons et ce qu'ils sonorisent, musique, ce que tu as repris du thème (couleurs, ambiance…) et en quoi ton motion design diffère de la référence. L'utilisateur voit aussi tout dans l'app (http://localhost:4400/jobs/<id>).

## Retours de l'utilisateur
« Refais / corrige le job X » : `get_job`, relis la composition existante, modifie seulement ce qui est demandé, puis reprends à l’étape 7.
