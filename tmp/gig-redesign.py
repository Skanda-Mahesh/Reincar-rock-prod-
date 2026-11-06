from pathlib import Path
import re,json
root=Path('site')
p=root/'src/config.mjs'; s=p.read_text(encoding='utf-8'); start=s.index('  copy: {'); end=s.index('  credits:',start)
s=s[:start]+'''  copy: {
    heroLines: ['Live at', 'The Humming Tree'],
    subline: '15 November 2026. Indiranagar, Bengaluru.',
    sound: 'Three bands. One night. 15 November at The Humming Tree, Indiranagar. Indian classical roots, played through real amps by bands writing their own songs.',
    venue: 'The festival takes place at The Humming Tree in Indiranagar.',
    footer: '15 November 2026. Bengaluru.',
    seoTitle: 'REINCARROCK 2026 | Hindustani rock at The Humming Tree, Bengaluru',
    seoDescription: 'Three bands playing Hindustani rock at The Humming Tree, Indiranagar, Bengaluru on 15 November 2026.',
    shareLine: 'REINCARROCK | 15 November 2026 | The Humming Tree',
  },
''' + s[end:]
s=s.replace('TODAY’S THE DAY.','REINCARROCK IS TODAY.').replace('THE SOUND IS HERE.','REINCARROCK HAS STARTED.').replace('UNTIL THE NEXT CHAPTER.','THE EVENT DATE HAS PASSED.'); p.write_text(s,encoding='utf-8')
p=root/'src/components.mjs'; s=p.read_text(encoding='utf-8')
s=s.replace('<span>Independent</span><span class="tiny-star" aria-hidden="true">✦</span><span>Original</span><span class="tiny-star" aria-hidden="true">✦</span><span>Bengaluru</span>','<span>Indian rock festival / Bengaluru</span>')
s=s.replace('Why Reincarrock','Festival details').replace('<span>Three bands. One room.</span><span>Edition one. First life.</span>','<span>3 bands</span><span>2026 / First edition</span>').replace('The wait is part of it.','15 November 2026')
start=s.index('export function festival('); end=s.index('export function lineup(',start)
s=s[:start]+'''export function festival(event, bands) {
  const announced = bands.filter(band => band.revealed).length;
  return `<section id="festival" class="gig-notice" aria-labelledby="gig-title"><div class="gig-paper"><h2 id="gig-title" class="gig-title"><span class="sr-only">Hindustani rock. Loud.</span><span class="gig-hindustani" aria-hidden="true">Hindustani</span><span class="gig-rock" aria-hidden="true">Rock.</span><span class="gig-loud" aria-hidden="true">Loud.</span><span class="gig-hindi" lang="hi" aria-hidden="true">रॉक</span></h2><div class="gig-bottom"><p class="gig-copy">${escape(event.copy.sound)}</p><aside class="gig-ticket" aria-label="Festival facts and tickets"><dl><div><dt>Date</dt><dd><time datetime="${event.date}">${event.dateLabel}</time></dd></div><div><dt>Venue</dt><dd>The Humming Tree<br><span>Indiranagar, Bengaluru</span></dd></div><div><dt>Lineup</dt><dd>3 headliners <span>(${announced ? `${announced} announced` : 'announced soon'})</span></dd></div></dl>${ticketAction(event, 'gig-ticket-button')}<p class="gig-ticket-credit">Skillbox / opens in a new tab</p></aside></div><div class="gig-reveal"><span>Lineup reveal</span><a href="#lineup">${announced ? 'View the announced bands' : 'Band announcements will appear here'}</a></div><span class="gig-edge-code" aria-hidden="true">REINCARROCK / 15.11.26</span></div></section>`;
}
''' + s[end:]
start=s.index('export function sound('); end=s.index('export function venue(',start);s=s[:start]+s[end:]
s=s.replace('<p class="eyebrow section-label">02 / The lineup</p><h2 id="lineup-title">Three bands.<br><em>Three rebirths.</em></h2>','<h2 id="lineup-title">Lineup</h2>')
s=s.replace('The lineup is still in the womb.','3 headliners. Announced soon.').replace('The lineup is unfolding.','More bands to be announced.').replace('One room. Three lives. All of it loud.','15 November 2026 / Bengaluru')
s=s.replace('See you<br><em>in the room.</em>','Tickets').replace('Good<br><em>to know.</em>','Questions')
s=s.replace('Indian rock with classical roots — independent bands playing their own songs, live. If you like your riffs with a little raga in them, you’re in the right place.','Hindustani rock. The bands write their own songs and play live.')
s=s.replace('Because the sounds we grew up with never really left. They just needed a new body. This is it.','The name combines reincarnation and rock.')
s=s.replace('You can. But we built the night to be heard start to finish, and we think you’ll stay.','Three bands are scheduled for the night. Check the Skillbox listing for entry conditions.')
s=s.replace('Edition one. Not the last life.','REINCARROCK 2026'); p.write_text(s,encoding='utf-8')
p=root/'scripts/build.mjs'; s=p.read_text(encoding='utf-8').replace('lineup, sound, venue','lineup, venue').replace('${festival(event, assets)}${sound(event)}','${festival(event, bands)}').replace('REINCARROCK — Every sound gets a second life.','REINCARROCK. Hindustani rock. 15 November 2026.').replace('REINCARROCK — 15 November 2026','REINCARROCK | 15 November 2026').replace('berkshire-swash-latin-400.woff2','anton-latin.woff2').replace('dm-sans-latin-variable-400-700.woff2','space-mono-latin.woff2').replace("font-family='Georgia'","font-family='Arial'"); p.write_text(s,encoding='utf-8')
p=root/'src/countdown.mjs'; s=p.read_text(encoding='utf-8').replace('TO REBIRTH','TO GO'); p.write_text(s,encoding='utf-8')
p=root/'src/assets.json'; d=json.loads(p.read_text(encoding='utf-8')); d['fonts']['files']=['anton-latin.woff2','rozha-one-devanagari.woff2','space-mono-latin.woff2','anton-OFL.txt','rozhaone-OFL.txt','spacemono-OFL.txt']; d['social']['note']='Typographic card using the blunt display face and paper/red/yellow print palette.';p.write_text(json.dumps(d,indent=2)+'\n',encoding='utf-8')
p=root/'src/styles.css'; s=p.read_text(encoding='utf-8'); s=re.sub(r'@font-face\{[^{}]*\}', '', s); s=s.replace("--serif:'Berkshire Swash',Georgia,serif;--sans:'DM Sans',Arial,sans-serif", "--serif:'Anton','Arial Narrow',Impact,sans-serif;--sans:'Space Mono','Courier New',monospace;--paper:#efeee8;--yellow:#e6c62b;--black:#171716")
s=re.sub(r'\.(?:sound|festival|statement-asterisk|body-copy)[^{}]*\{[^{}]*\}', '', s)
s=s.replace('/* A continuous editorial section between the festival introduction and lineup. */','')
s='''@font-face{font-family:'Anton';src:url('assets/anton-latin.woff2') format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'Rozha One';src:url('assets/rozha-one-devanagari.woff2') format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'Space Mono';src:url('assets/space-mono-latin.woff2') format('woff2');font-weight:400;font-display:swap}
'''+s
s+='''
/* Printed notice: type, paper, and a ticket stub. */
h2,.hero h1,.wordmark,.footer-wordmark{letter-spacing:0;font-variant-ligatures:none}
.site-header nav{font-size:.75rem;gap:20px}.wordmark{font-size:1.65rem}.hero h1{font-size:clamp(3.2rem,12vw,12rem);line-height:1.15}.hero-tagline{font-size:clamp(1rem,1.65vw,1.5rem);font-weight:400;letter-spacing:0}.hero-tagline em{font-family:var(--sans);font-size:1em;letter-spacing:0;margin-top:6px}.hero-description{font-size:.875rem}.hero-kicker{letter-spacing:.05em}.hero-date{font-size:.8rem}.band-row h3{font-family:var(--serif);letter-spacing:.02em;font-weight:400}.band-number{letter-spacing:.03em}.section-heading{align-items:center}.lineup-status{max-width:none}.big-date>span{letter-spacing:0}.footer-wordmark{font-size:clamp(2.5rem,6vw,6rem)}
.gig-notice{padding:90px 0 45px;overflow:clip;color:var(--black);color-scheme:light}
.gig-paper{position:relative;isolation:isolate;background:var(--paper);padding:75px 5% 70px;clip-path:polygon(0 .5%,4% .8%,8% .2%,14% .6%,19% 0,26% .5%,31% .1%,38% .7%,45% .2%,54% .8%,61% .1%,68% .5%,75% 0,83% .6%,91% .1%,97% .8%,100% .3%,100% 99.5%,95% 99%,89% 99.8%,81% 99.2%,74% 100%,67% 99.3%,59% 99.8%,50% 99.2%,41% 100%,33% 99.4%,26% 99.9%,19% 99.2%,11% 99.8%,4% 99.2%,0 99.7%)}
.gig-paper:before{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;opacity:.13;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='grain'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.7' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23171716' filter='url(%23grain)' d='M0 0h180v180H0z'/%3E%3C/svg%3E")}
.gig-title{position:relative;z-index:1;font-family:var(--serif);font-size:clamp(5rem,11.7vw,11.5rem);font-weight:400;line-height:1.04;letter-spacing:-.005em;text-transform:uppercase;transform:rotate(-2deg);margin-left:-1.5%;max-width:1100px;padding-bottom:20px}
.gig-hindustani{display:block;position:relative;text-shadow:2px 1px 0 var(--red)}
.gig-rock{display:inline-block;margin-left:3%;font-size:1.07em;line-height:1.1}
.gig-loud{display:inline-block;margin-left:3%;color:var(--red);text-shadow:-2px 1px 0 var(--black);transform:translateY(13px) rotate(1.5deg)}
.gig-hindi{position:absolute;right:1%;top:-6px;z-index:2;font-family:'Rozha One',serif;font-size:.72em;line-height:1.5;letter-spacing:0;color:var(--red);text-shadow:none;text-transform:none;transform:rotate(8deg) translateY(-18%);background:var(--yellow);padding:0 19px 2px;clip-path:polygon(2% 3%,98% 0,100% 91%,96% 100%,0 95%)}
.gig-bottom{position:relative;display:flex;align-items:flex-start;gap:7%;padding:0 4% 0 8%;margin-top:35px}
.gig-copy{font-family:var(--sans);font-size:clamp(.9375rem,1.25vw,1.1rem);line-height:1.85;flex:1;max-width:480px;margin-top:40px}
.gig-ticket{position:relative;flex:0 0 43%;max-width:460px;background:var(--yellow);padding:30px 30px 25px;transform:rotate(2deg);margin-top:-18px;border:1px solid var(--black)}
.gig-ticket:before{content:"";position:absolute;top:-15px;left:25%;width:40%;height:28px;transform:rotate(-6deg);background:#d1c9b2cc;clip-path:polygon(0 7%,99% 0,96% 96%,3% 100%)}
.gig-ticket:after{content:"";position:absolute;inset:0 16px 0 auto;border-left:2px dashed #17171666;pointer-events:none}
.gig-ticket dl{margin:0 0 25px}.gig-ticket dl>div{display:block;margin-bottom:16px}.gig-ticket dt{font-size:.65rem;letter-spacing:.1em;text-transform:uppercase;margin-bottom:3px}.gig-ticket dd{margin:0;font-size:.95rem;line-height:1.55;font-weight:400}.gig-ticket dd span{font-size:.75rem}.gig-ticket .button{display:flex;position:relative;z-index:4;width:calc(100% - 8px);background:var(--black);color:var(--paper);border:1px solid var(--black);font-weight:400;font-size:.85rem;letter-spacing:0;min-height:52px}.gig-ticket .button:hover{background:var(--red);border-color:var(--red)}.gig-ticket-credit{font-size:.625rem;margin-top:11px;max-width:90%}.gig-ticket .ticket-pending{background:var(--black);color:var(--paper)}
.gig-reveal{display:flex;align-items:center;justify-content:space-between;gap:24px;width:67%;margin:65px 0 0 2%;padding:18px 20px;border:1.5px dashed var(--black);transform:rotate(-.6deg)}.gig-reveal>span{font-family:var(--serif);font-size:1.35rem;line-height:1.25;text-transform:uppercase}.gig-reveal a{max-width:260px;font-size:.75rem;text-decoration:underline;text-underline-offset:4px}.gig-edge-code{position:absolute;right:-11px;bottom:70px;writing-mode:vertical-rl;font-size:1.15rem;letter-spacing:.12em;font-family:var(--serif)}
.gig-notice a:focus-visible{outline-color:var(--black);outline-offset:5px}.gig-ticket .button:focus-visible{outline:3px solid var(--black);outline-offset:5px}
@media(min-width:1600px){.gig-paper{padding-inline:max(5%,calc((100% - 1500px)/2))}.gig-title{max-width:1250px}}
@media(max-width:1000px){.gig-title{font-size:12vw}.gig-hindi{right:-1%;font-size:.72em;top:0}.gig-bottom{padding-left:3%;padding-right:1%;gap:6%}.gig-ticket{flex-basis:46%;padding:27px 24px 22px}.gig-copy{font-size:.875rem}.gig-reveal{width:76%;margin-top:50px}.site-header nav{gap:13px;font-size:.7rem}}
@media(max-width:700px){.gig-notice{padding-top:50px;padding-bottom:15px}.gig-paper{padding:80px 6% 60px}.gig-title{font-size:12.1vw;margin-left:-2%;padding-top:22px;padding-bottom:0}.gig-hindi{font-size:.9em;right:0;top:-44px;padding:0 12px;transform:rotate(7deg)}.gig-rock{margin-left:0}.gig-loud{margin-left:7%;transform:translateY(9px) rotate(1.5deg)}.gig-bottom{display:block;padding:0;margin-top:28px}.gig-copy{max-width:540px;margin:0 4% 35px 0;font-size:.9375rem;line-height:1.85}.gig-ticket{width:88%;max-width:450px;margin:0 0 0 auto;transform:rotate(1.4deg);padding:28px 24px 24px}.gig-ticket dd{font-size:.9375rem}.gig-reveal{width:93%;margin:42px 0 0;padding:17px;gap:18px;align-items:flex-start;flex-direction:column}.gig-reveal a{max-width:none;font-size:.75rem}.gig-edge-code{right:-6px;bottom:52px;font-size:.9rem}.hero h1{font-size:12vw}.hero-tagline{font-size:1rem}.hero-tagline em{font-size:1em}.wordmark{font-size:1.4rem}.footer-wordmark{font-size:11vw}.hero-footnote{font-size:.6875rem}.hero-date{font-size:.75rem}.hero-kicker{font-size:.75rem}}
@media(max-width:360px){.gig-title{font-size:12vw}.gig-paper{padding-inline:5%}.gig-ticket{width:94%}.gig-ticket dd{font-size:.85rem}.gig-copy{font-size:.875rem}.gig-reveal{width:94%}.hero-date{font-size:.6875rem}}
'''; p.write_text(s,encoding='utf-8')
