# Hup

An online shop for instant ramen, built as a portfolio piece. **Hup is a made-up business.** The flavours, prices, story and orders are invented, no money is taken and nothing is delivered.

"Húp" is the Vietnamese word for slurping soup, so the site is built around that one movement: noodles shoot out of a 3D bowl and spell the name, a curtain of noodles passes between pages, and pulling is something you can really do with the pointer.

## What you can do

- Pick one of six flavours. The noodles are slurped back into the bowl, the bowl changes, and the name is written again in that flavour's cut of noodle.
- Grab the noodle letters and pull them.
- Scroll through a bowl being made: noodles, water, three minutes, toppings. It only ever moves forward.
- Browse and filter the shop, turn the finished bowl on each product page, and add packets that fly to the cart.
- Cook along with a real three-minute timer that keeps time in a background tab.
- Fill a carton of twelve, go through a demo checkout and watch the box close.

## Run it

```
npm install
npm run dev        # http://localhost:5195
npm test           # shop rules, and the rules that decide when the browser walk has passed
npm run typecheck
npm run build      # dist/ for the web, and hup-ramen.html, one file that opens with a double click
```

With the dev server running, `node tools/behaviour.mjs [url] [part of a scenario name]...` uses the whole shop with a mouse, a keyboard and phone sizes. For example, `node tools/behaviour.mjs http://localhost:5195/ keyboard` runs the three keyboard scenarios. It prints how many scenarios were selected, started, completed and failed, and how many checks were made. The exit code is 0 only if every selected scenario finished, checked something and had no failed check. It is 1 if not, and 2 if a name matches nothing, in which case no browser is opened and the names are listed. `LANES=1` runs one scenario at a time, and `ANGLE=d3d11-warp` draws without a graphics card.

`node tools/bake.mjs` redraws the still pictures from the 3D models.

## How it is made

React 19, TypeScript, three.js and Vite. There is no backend.

- `src/shop.ts` holds every rule about products, prices, delivery and addresses, with tests beside it. `src/store.ts` is the state and the addresses of the pages.
- `src/three/` draws all the models in code: noodles, bowls, toppings, printed packets, kettle and carton. No model or photo was downloaded.
- One canvas serves the whole site. A model stands on the HTML element that asks for it with a `data-3d` attribute, so layout stays in CSS. It draws only while something moves.
- On the web the page comes first, then the 3D code and the pictures. `vite build --mode single` puts everything in one script for the single file.
- Without WebGL the shop shows still pictures of the same models. With reduced motion switched on, pages and models change at once.

## Safety and privacy

- The checkout never asks for card details. The address stays in memory and is cleared when the order is placed. Only the cart and the last order's number, items and price are kept, in the visitor's own browser.
- Saved data is checked again whenever it is read, and prices are always worked out from the product list.
- The single file has a strict content security policy: only its own script may run and it cannot contact any server.

## Licences

Gasoek One and Wix Madefor Text are under the SIL Open Font License. React and three.js are under the MIT licence.
