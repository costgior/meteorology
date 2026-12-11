# Meteology — new site, art direction

**Kind:** software (a free weather app with live cameras). page-type software, site-kind software.

**Deal and departures.** The kit dealt the `film` hero, the `card-pastels` palette and Outfit + DM Mono.
- No film exists yet, so the hero is the `photo` hero: a storm photograph with the live wind canvas over it (the page's one effect).
- Pink clashes with the client's navy and wave-blue logo, so the palette comes from the logo: frost ground `#f4f6f8`, surface `#e7edf2`, navy ink `#0d1f33`, logo blue accent `#1d5fa8`, and a functional live red `#e2392f` (the app's own LIVE markers).
- Outfit and DM Mono have no Greek glyphs, so the type is **Commissioner** (a variable family by a Greek designer, full Greek) + **JetBrains Mono** (Greek) for data and timecodes.

**Moments:** (1) `liquid-type` on the big "200" statement; (2) `iris-opens` on the closing download section.

**Visual thesis.** The page is the monitoring room: every screen is a window onto real weather, with mono time codes and LIVE markers as the only ornament. The site shows the app's own screens (from meteology.gr) and photographs of the places the cameras watch.

**Generative art: "Meltemi"** (see `art/meltemi.md`). It is a seeded flow field of wind streamlines over the hero. The seed changes four times a day, the same as the app's wind map. The pointer acts as a low-pressure cell that turns counter-clockwise.

**Motion stack:** GSAP + ScrollTrigger, with Lenis as the only smooth-scroll engine. Headings reveal word by word. There are no card fade-ins. Under reduced motion, Lenis is off and everything renders in its final state.

**Three.js:** not used. The wind field is a 2D canvas, which is enough and much lighter.

## Sections (one screen each at 1440x900)
1. hero: what the app is, 200 cameras, store buttons; wind canvas
2. statement: "200": liquid type moment
3. cameras: the app's camera map screen + the 13 regions
4. places: six photographs of mountain, sea and city
5. app: the app menu screen + the 20 modules in four groups
6. maps: radar, wind, rain/snow, sea temperature (the app's own screens)
7. stations: the 15 weather stations
8. articles: the three latest posts
9. close: iris opens onto a storm; download + press + community
10. footer: contact, links, socials, credits
