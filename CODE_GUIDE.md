# Code samajhne ki guide

## Website ka flow

```text
Browser opens /
  → routes/index.tsx page dikhata hai
  → data/bouquets.ts se content leta hai
  → scroll / keyboard / swipe target stage chunta hai
  → stages.ts valid transition shuru karta hai
  → FloristScene.tsx har frame par time aage badhata hai
  → rig.ts us state ko 3D flowers aur ribbon mein dikhata hai
```

## Stages ka matlab

- `0`: ranunculus intro
- `1–6`: ek-ek bouquet
- `7`: saare six bouquets ek saath
- `8`: apni letter choose karne wala final screen

Development mein `/?stage=3` kholkar seedha teesra bouquet dekh sakte hain. Browser console mein `window.__florist.finish()` transition jaldi finish karne ka debugging helper hai; production mein yeh helper nahi hota.

## Sabse aam edits

### Naam, price aur wording

`src/data/bouquets.ts` mein ek bouquet ka object badlein. `name`, `price`, `title`, `line`, `stems`, `sendFor` aur `card` visible content hain. `price` sirf display text hai, payment calculation nahi.

Shop ka naam badalne ke liye `src/routes/index.tsx` aur `src/routes/__root.tsx` mein `Billet Doux` dekhein. Header, intro aur circular stamp ka text bhi update karein.

### Colors aur fonts

Har bouquet ke `bg`, `accent`, `dark`, `ribbon` aur `paper` fields us scene ka look set karte hain. Page ke styles `src/styles.css` mein `fl-` se shuru hote hain. `--fl-bg`, `--fl-ink` aur `--fl-accent` shared color variables hain.

### Animation speed

`src/florist/stages.ts` mein `INTRO_SECONDS` aur `transitionSeconds()` dekhien. Chhote values se animations jaldi hoti hain. Ek transition ke dauran doosra start nahi hota: isse flowers ki state mix nahi hoti.

### Scroll ki sensitivity

`consumeWheel()` chhote trackpad events ko jodta hai. Threshold `12` reach hone par ek step move hota hai. Ek continuous burst mein sirf ek bouquet badalta hai; `GESTURE_GAP_MS` quiet gap ke baad naya burst allow karta hai. Pinch zoom aur sideways scroll navigation nahi karte.

Is rule ko badlein to `src/test/florist-stages.test.ts` ke expected results bhi soch-samajh kar update karein.

### 3D ko halka karna

`rig.ts` mein `STORM`, `BLUR` aur `SEG` particle counts / ribbon resolution hain. Kam counts se workload kam hota hai, visual detail bhi kam ho sakti hai. `FloristScene.tsx` mein `dpr` rendering resolution control karta hai. Actual speed device ke GPU par depend karti hai.

## Common code terms

- **Component**: screen ka ek hissa, jaise 3D scene.
- **Hook**: React ka helper jo state ya listeners manage karta hai.
- **Director**: current animation ka plain data object: `from`, `to`, `t`, `active`, `duration`.
- **Rig**: 3D objects ka group aur unhe update/dispose karne wale functions.
- **Instanced mesh**: ek hi shape ki bahut saari copies ko efficiently draw karne ka Three.js feature.
- **Pure function**: same input par same output; browser ya GPU ke bina test ho sakta hai.

## Files jinhe manually edit nahi karna

- `src/routeTree.gen.ts`: routes se automatically generate hota hai.
- `bun.lock`: package manager generate karta hai; package badalne ke liye `bun add` / `bun remove` use karein.
- `.output/`, `dist/`, `node_modules/`: generated files; source edits yahan na karein.

## Safe editing routine

1. Ek chhota edit karein.
2. `bun run dev` par result dekhein.
3. Scroll neeche/upar aur finale test karein.
4. `bun run build`, `bun run typecheck`, `bun run test` chalayein.
5. Checks pass hone par Git commit karein.

Website ke shapes aur animations advanced 3D code hain. Guide edits ke entry points batati hai; poora renderer simple HTML/CSS nahi hai.
