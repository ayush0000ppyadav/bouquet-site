# Billet Doux

Ek interactive 3D florist website. Scroll neeche karne par agla bouquet, aur upar karne par pichhla bouquet aata hai. Keyboard aur phone swipe bhi kaam karte hain.

## Pehli baar chalana

Node.js 22.12 ya usse naya aur Bun install karein. Terminal is folder mein kholein:

```sh
bun install --frozen-lockfile
bun run dev
```

Terminal mein diya local address browser mein kholein. Sirf HTML file double-click karne se website nahi chalegi.

## Files ka simple map

| File | Kya badal sakte hain |
| --- | --- |
| `src/data/bouquets.ts` | Bouquet ke naam, prices, text, rang aur flower recipes |
| `src/routes/index.tsx` | Page ka text, buttons, header aur scroll/keyboard/swipe listeners |
| `src/styles.css` | Fonts, spacing, colors aur phone layout |
| `src/florist/stages.ts` | Scroll rules, animation duration aur stage transitions |
| `src/florist/geometry.ts` | Petal, flower, wrap aur bow ki 3D shapes |
| `src/florist/rig.ts` | Flowers ki placement, ribbon aur petal storm animation |
| `src/components/florist/FloristScene.tsx` | Camera, lights aur rendering quality |
| `src/routes/__root.tsx` | Browser title, description, favicon aur error page |
| `public/favicon.svg` | Browser-tab icon |
| `src/test/florist-stages.test.ts` | Scroll aur transition rules ke tests |

Aur detail ke liye `CODE_GUIDE.md` padhein.

## Check aur production

```sh
bun run build
bun run typecheck
bun run test
bun run start
```

`build` ko `typecheck` aur tests se pehle chalayein: route list automatically generate hoti hai. `start` production server chalata hai; pehle build zaroor karein. Hosting ko Node.js support karna chahiye. Production output `.output/` mein milta hai.

## Apne naye GitHub repository par push

GitHub par ek **empty** repository banayein. README ya license wahan se pehle add na karein. ZIP unzip karke isi folder mein terminal kholein:

```sh
git init
git add .
git commit -m "Add florist website"
git branch -M main
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```

`YOUR_REPOSITORY_URL` ko apne repository ke actual URL se replace karein. GitHub login maang sakta hai. Password ya access token code mein na rakhein.

## Zaroori baatein

- React, TypeScript, TanStack Start aur Three.js open-source libraries hain. Inhe hata dene se 3D website nahi chalegi.
- Shop name, bouquets, card text aur prices abhi sample content hain. Real ordering ya payment nahi bana hua.
- Fonts Google Fonts se aate hain. Internet na hone par local fallback fonts dikhte hain.
- 3D shapes code se banti hain; kisi private service, API key ya account ki zaroorat nahi hai.
- Is source copy mein purani Git history, credentials, dependencies ke folders aur generated build output nahi hain.
- Source readable aur editable hai; ise insaan ka likha hua code hone ka proof na samjhein.
