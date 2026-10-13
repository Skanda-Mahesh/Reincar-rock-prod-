# REINCARROCK — Festival website build brief

Design and build a responsive, production-quality landing page for REINCARROCK, an Indian rock festival. The supplied Instagram poster is the primary visual reference. Translate its identity into a usable website: it should feel like the same festival across print, Instagram, and web.

## 1. Confirmed content and boundaries

- Event: REINCARROCK.
- Date: 15 November 2026.
- Venue: The Humming Tree, Indiranagar, Bengaluru, India.
- Backing studio: Catalyst Studio.
- Ticketing partner: Skillbox.
- Four performing bands; their identities remain secret on the initial public site.
- The poster reads “Produced by Surgeculture.” Preserve this as the supplied poster credit, distinct from Catalyst Studio’s backing role. Keep credits editable and flag final credit wording for organizer review.
- Doors, show time, prices, age restrictions, ticket URL, and official Google Maps URL have not been supplied. Never invent them.
- The venue adress is: 763, 100 Feet Road, HAL II Stage, Indiranagar, Bengaluru, Karnataka 560008, India.

Use the supplied reference and assets. Do not generate AI photographs, invent band identities, add unconfirmed festival features, or fabricate sponsor relationships.

## 2. Primary art direction: the poster brought to life

Reference: `Assets/reincarrock-instagram-poster-reference.png`.

The visual foundation is aged ochre paper and deep oxblood ink. Draw from the poster’s weathered print surface, irregular thin frame, small illustrated corner panels, winged bird emblem, organic lettering, and Indian illustrative motifs.

Suggested starting palette, to tune against the poster:
- Warm ochre paper: #B9854E.
- Deep oxblood ink: #651C18.
- Pale parchment: #E9D4AF.
- Charcoal: #211914, used sparingly.

Make the page feel like an independent Indian rock poster that has become an editorial website. It should be tactile, raw, human, and carefully composed. Premium should come from typography, spacing, and art direction.

Use the warm paper field as the dominant surface. Bring in dark sections selectively for rhythm. Use restrained grain, fine distressed rules, generous margins, and occasional ornamental dividers. Keep texture quiet behind body copy and controls.

Do not turn the site into a generic black-and-red concert template. Avoid EDM neon, glassmorphism, glossy gradients, repeated rounded cards, heavy shadows, and startup-style design.

The poster is a reference, not a finished full-page background. Build responsive sections with live, accessible text. Do not stretch the poster to fill the screen or flatten navigation and event information into an image.

Preserve any supplied identity artwork without redrawing it. If a clean standalone festival logo is unavailable, use a clearly replaceable typographic REINCARROCK wordmark. Do not approximate the intricate emblem with generated artwork or pretend that a low-resolution crop is a master logo. The full poster can appear as an editorial artwork inset if it fits the composition.

## 3. Typography and composition

Use a characterful display face with a vintage print or rock-poster feel for headings, balanced by a highly readable supporting face. Use a maximum of two font families, allowing a restrained serif for poster-like credits if needed.

Set the hero with a strong central composition and poster-like hierarchy. Vary later sections through large statements, split layouts, narrow editorial copy, and framed artwork. Avoid giving every section the same structure.

Display text may be expressive; paragraphs, dates, navigation, and buttons must remain easy to read. Do not apply aggressive distortion or distress to functional text.

## 4. Asset inventory and handling

All source assets are in `Assets/`. Preserve originals and reference the exact filenames through a central asset manifest. Produce optimized web derivatives when implementing; do not serve oversized originals directly.

Known assets:
- `Catalyst Logo.png`: Catalyst Studio logo; backing-studio credit.
- `THT - Venue.JPG`: The Humming Tree logo, not venue photography.
- `Skillbox - Ticketing.jpeg`: supplied Skillbox ticketing graphic. Inspect for a baked-in checkerboard; a JPEG cannot contain transparency. If unsuitable, use a clear text credit until a clean logo is supplied.
- `Black Horiz.png`: Gigman Live logo. Its role is unconfirmed; leave it out of public credits until clarified.

Private lineup assets, for a future authorized reveal only:
- `Eswara.PNG`: supplied Eeshwara logo. Confirm preferred public spelling before reveal.
- `Tarana Logo.PNG`: Tarana logo.
- `Copy of Tarana-portfolio-26-201.jpg` and `Copy of Tarana-portfolio-26-72.jpg`: Tarana band photos.
- `Kutcheri Logo Black@3x.png` and `Kutcheri Logo White@3x.png`: supplied logos for the band referred to as Kacheri in the organizer’s notes. Confirm preferred public spelling before reveal.
- `Kutcheri - 1.png`: corresponding band photo.
- `Param.jpeg`: Param logo.
- `1000166478.jpeg`, `1000168393.jpeg`, `1000231596.png`, and `1000231597.png`: band photographs with unconfirmed asset-to-band mapping. Do not infer identity from appearance or filenames.

Preserve logo proportions, clear space, and supplied colors. Choose existing light or dark variants for contrast. Do not stretch, crop, recolor, trace, or add effects to logos. Place opaque logos on compatible surfaces; do not assume every PNG is transparent.

No confirmed venue photograph or standalone REINCARROCK logo is currently mapped. Use restrained artwork or texture placeholders where necessary, never fake concert imagery. Future photo slots should support editable focal points and responsive crops.

## 5. Page structure and copy

### Navigation

Wordmark, The Festival, Lineup, Venue, FAQ, and Get Tickets. Use a compact desktop navigation and accessible mobile menu. Anchor links must account for a sticky header.

### Hero

Approximately one viewport tall, allowing content to expand naturally on small screens. Use an ochre paper field, oxblood typography, subtle distressed framing, and restrained poster-inspired ornament.

Show:
REINCARROCK
THE SOUND IS COMING BACK.
Indian rock. Original music. One night.
15 NOVEMBER 2026
THE HUMMING TREE · BENGALURU

Primary action: GET TICKETS, when the ticket URL is configured.
Secondary action: THE FESTIVAL, linking to the introduction.

Keep the title, date, venue, and primary action visible without decorative elements overpowering them. Include a subtle scroll cue only if useful.

### Countdown

Style it as part of the printed composition, using typography and fine rules rather than boxed dashboard counters.

Use the IANA timezone `Asia/Kolkata`. The event start time is unknown: initially display a date-based “X DAYS TO GO” count using calendar dates in that timezone. Do not imply a midnight event start or show a fabricated hours/minutes/seconds countdown.

Once a confirmed start time is configured, support DAYS / HOURS / MINUTES / SECONDS against an explicit timestamp with +05:30 offset. Prevent negative values and provide a configurable event-day and post-event state. Avoid per-second screen-reader announcements.

### The Festival

Heading: SOMETHING OLD. SOMETHING LOUD. SOMETHING OURS.

Copy: “REINCARROCK is a celebration of Indian rock and independent music — built around original songs, live musicianship and the feeling of being in a room with a band that means it.”

Keep the writing concise and human. Avoid generic event-marketing clichés.

### Lineup: secret until authorized

Heading: FOUR BANDS. ONE NIGHT.
Supporting line: THE LINEUP IS UNDER WRAPS.

Show four equally weighted positions:
01 — TO BE ANNOUNCED
02 — TO BE ANNOUNCED
03 — TO BE ANNOUNCED
04 — TO BE ANNOUNCED

Use typographic poster panels or editorial rows, not fake artist silhouettes, blurred recognizable photographs, or clues. Do not hint that one act is more famous or performs rarely. Numbering must not imply a running order.

Prepare a reusable revealed-band layout with logo, name, real photograph, and optional approved biography. Keep reveal status configurable per band through the content/build process.

Secrecy is a publication requirement: do not ship unrevealed names, photographs, logos, biographies, revealing filenames, or identity-bearing data in public assets, HTML, JavaScript bundles, source maps, metadata, alt text, structured data, or network responses. Hiding elements with CSS or a browser-side flag is insufficient. Store private lineup configuration and assets outside the publicly served build and include only authorized revealed content.

### The Sound

Use one bold editorial statement:
ROOTED IN INDIAN ROCK.
DRIVEN BY ORIGINAL MUSIC.

Support it with a short sentence about Indian/Hindustani rock, independent artists, and live musicianship. The festival is predominantly focused on originals; do not make an absolute “no covers” promise without confirmation.

Fold the experience into this section: live music, original songs, four bands, one night. Do not add unsupported claims about vendors, merchandise, multiple stages, activities, or amenities.

### Venue and event details

Combine venue and practical information into one strong section to avoid repetition.

THE HUMMING TREE
INDIRANAGAR · BENGALURU
15 NOVEMBER 2026

Use the supplied venue logo and a future venue-photo slot only if it improves the layout. Show doors, show time, and entry restrictions as “To be announced” where useful.

GET DIRECTIONS opens the organizer-supplied, verified Google Maps URL. Until configured, show a plain pending-location note instead of a dead or fabricated link.

### Tickets

Use Skillbox for ticket purchase. Place its supplied graphic or a clean text credit beside the action, with “Tickets via Skillbox · opens in a new tab.”

Keep the destination in one editable configuration field. Open configured external links with appropriate new-tab security attributes. Do not recreate checkout, invent APIs, handle payment data, or append personal information to the ticket URL.

If no ticket URL is configured, replace GET TICKETS consistently with the honest status “Ticket link coming soon.” Do not imply tickets are on sale or sold out. Avoid dead buttons and placeholder URLs.

Do not gate ticket access behind a registration form by default. An optional updates form should be added only after the organizer confirms required fields, purpose, consent copy, privacy policy, and a working submission destination. Never fake a successful submission or preselect marketing consent.

### FAQ

Use an accessible accordion with these initial answers:
- When is REINCARROCK? 15 November 2026.
- Where is it happening? The Humming Tree, Indiranagar, Bengaluru.
- Who is playing? Four bands. The lineup will be announced.
- When will the lineup be announced? To be announced.
- Where can I get tickets? Through Skillbox; the official link will be added here when available.
- What time does the event start? To be announced.

Update ticket and lineup answers from the same configuration used elsewhere.

### Footer and credits

Create a restrained credit strip with clear role labels. Keep Surgeculture’s supplied producer credit, Catalyst Studio’s backing credit, the venue, and Skillbox ticketing distinct. Do not give every logo an invented sponsor designation. No unconfirmed social links, contact details, or legal text.

## 6. Motion, mobile, and accessibility

Use slow, subtle movement and a small number of entrance transitions. Favor opacity and transform. Avoid scroll hijacking, flashing effects, cursor replacements, and continuously animated grain. Respect `prefers-reduced-motion`; content must remain visible if animation fails.

Recompose for mobile. Scale ornament down, preserve readable type, stack editorial layouts intentionally, and keep the main action easy to reach. A mobile ticket bar may appear when tickets are available; it must not obscure content or device safe areas.

Use semantic headings, keyboard-operable controls, visible focus, sufficient text contrast, useful image alt text, decorative images hidden from assistive technology, and comfortable touch targets. Mobile menus must manage focus and close with Escape. No horizontal overflow at 320px width.

## 7. Implementation and completion

Use the existing project stack if present. Keep dependencies and JavaScript modest. Use a central configuration for public event details, credits, links, countdown, and approved copy. Keep private lineup data separate from public configuration.

Compress public imagery, supply responsive sizes, reserve image dimensions, lazy-load below-the-fold media, and avoid layout shifts. Keep essential content readable without animation. Set accurate page metadata and a social preview that reveals no secret acts; do not invent event times, prices, or availability for structured data.

Deliver the implemented page, organized components, an asset manifest, and brief instructions for changing ticket links, confirming the event time, swapping artwork, and publishing lineup reveals. Before publishing, report unresolved organizer inputs clearly.

Check mobile and desktop layouts, keyboard navigation, reduced motion, configured and missing ticket-link states, date/time behavior, image loading, and the absence of unrevealed identities from the generated public output.

The final result should feel unmistakably connected to the supplied poster: warm, weathered, Indian, independent, and loud — with the clarity and responsiveness of a thoughtfully built website.
