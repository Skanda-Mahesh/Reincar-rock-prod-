from pathlib import Path
import re
root=Path('site')
p=root/'src/config.mjs'; s=p.read_text(encoding='utf-8'); s=s.replace('ticketUrl: null,', "ticketUrl: 'https://www.skillboxes.com/events/reincarock-2026-sbtxnqgi',"); start=s.index('    nightSteps: ['); end=s.index('    venue:',start); s=s[:start]+s[end:]; s=s.replace(' Ticket link coming soon via Skillbox.',''); p.write_text(s,encoding='utf-8')
p=root/'src/components.mjs'; s=p.read_text(encoding='utf-8'); s=s.replace('<a href="#night">The Night</a>',''); start=s.index('export function sound('); end=s.index('export function venue(',start)
s=s[:start]+'''export function sound(event) {
  return `<section class="sound section-pad" aria-labelledby="sound-title"><div class="sound-layout"><div class="sound-heading"><p class="eyebrow section-label">The sound / Indian rock, reborn</p><h2 id="sound-title"><span>The raga remembers.</span><em>The riff reborn.</em></h2></div><p class="sound-copy">${escape(event.copy.sound)}</p></div><div class="sound-pillars">${event.copy.pillars.map(pillar => `<div><h3>${escape(pillar.title)}</h3><p>${escape(pillar.body)}</p></div>`).join('')}</div></section>`;
}
''' + s[end:]
s=s.replace('04 / Find the room','03 / Find the room').replace('05 / Be there','04 / Be there').replace('06 / A few things','05 / A few things'); p.write_text(s,encoding='utf-8')
p=root/'scripts/build.mjs'; s=p.read_text(encoding='utf-8').replace('sound, night, venue','sound, venue').replace('${night(event)}','').replace('const description = event.copy.seoDescription;', "const description = event.copy.seoDescription + (event.ticketUrl ? ' Book tickets on Skillbox.' : ' Ticket link coming soon via Skillbox.');"); p.write_text(s,encoding='utf-8')
p=root/'src/styles.css'; s=p.read_text(encoding='utf-8-sig'); s=re.sub(r'\.night[^{}]*\{[^{}]*\}', '', s); s=re.sub(r'\.sound[^{}]*\{[^{}]*\}', '', s); s+='''
/* A continuous editorial section between the festival introduction and lineup. */
.sound{background:var(--background);padding-top:0;padding-bottom:30px;text-align:left}
.sound-layout{display:grid;grid-template-columns:1.05fr 1fr;gap:9%;align-items:center;border-top:1px solid var(--line);padding-top:55px}
.sound-heading .section-label{display:flex;align-items:center;gap:12px;margin-bottom:24px}
.sound-heading .section-label:before{content:"";width:24px;height:3px;background:var(--red);flex:none}
.sound h2{font-size:clamp(2.35rem,3.65vw,3.85rem);line-height:1.2;letter-spacing:-.025em}
.sound h2 span,.sound h2 em{display:block}
.sound h2 em{margin-top:8px}
.sound-copy{max-width:540px;font-size:1rem;line-height:1.9;color:var(--muted)}
.sound-pillars{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:42px;border-bottom:1px solid var(--line);padding:45px 0}
.sound-pillars>div{border-left:2px solid var(--red-muted);padding-left:20px}
.sound-pillars h3{font-size:1rem;font-weight:600;margin-bottom:8px}
.sound-pillars p{font-size:.875rem;color:var(--muted);line-height:1.7;max-width:290px}
@media(max-width:900px){.sound-layout{grid-template-columns:1fr;gap:28px;padding-top:42px}.sound h2{font-size:clamp(2.5rem,5vw,3.5rem)}.sound-copy{max-width:650px}.sound-pillars{gap:25px;padding:35px 0}}
@media(max-width:600px){.sound{padding-top:0;padding-bottom:10px}.sound-layout{padding-top:35px;gap:24px}.sound h2{font-size:2.35rem;line-height:1.22}.sound-heading .section-label{font-size:.7rem;letter-spacing:.09em;gap:10px}.sound-copy{font-size:.9375rem;line-height:1.85}.sound-pillars{grid-template-columns:1fr;gap:25px;padding:30px 0 35px}.sound-pillars p{max-width:none}}
@media(max-width:360px){.sound h2{font-size:2.05rem}}
'''; p.write_text(s,encoding='utf-8')
p=root/'tests/site.test.mjs'; s=p.read_text(encoding='utf-8').replace('const config = structuredClone(event);','const config = { ...structuredClone(event), ticketUrl: null };'); p.write_text(s,encoding='utf-8')
p=root/'README.md'; s=p.read_text(encoding='utf-8').replace('the manifesto, The Night and expanded FAQ','the sound section and expanded FAQ').replace('The Night is an editorial sequence, not a published schedule or band running order.','The Night sequence and its navigation item were removed on 8 October at the organizer’s request.').replace('- Official Skillbox ticket URL, prices, doors and show time, and entry/age restrictions.','- Prices, doors and show time, and entry/age restrictions.'); s=s.replace('## Run and build','The organizer-supplied Skillbox link was activated on 8 October 2026. The sound section now continues the charcoal background with restrained red rules, smaller typography and an editorial split layout. Ticket actions and metadata derive their availability from `ticketUrl`.\n\n## Run and build'); p.write_text(s,encoding='utf-8')
