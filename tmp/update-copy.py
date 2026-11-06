from pathlib import Path
root=Path('site')
p=root/'src/components.mjs'
s=p.read_text(encoding='utf-8')
s=s.replace('>Get tickets <span','>Book tickets <span')
s=s.replace('<a href="#lineup">Lineup</a><a href="#venue">','<a href="#lineup">Lineup</a><a href="#night">The Night</a><a href="#venue">')
s=s.replace('<span>Independent music</span><span class="tiny-star" aria-hidden="true">✦</span><span>Bengaluru, India</span>','<span>Independent</span><span class="tiny-star" aria-hidden="true">✦</span><span>Original</span><span class="tiny-star" aria-hidden="true">✦</span><span>Bengaluru</span>')
s=s.replace('<span>The sound is</span><em>coming back.</em>','<span>${escape(event.copy.heroLines[0])}</span><em>${escape(event.copy.heroLines[1])}</em>')
s=s.replace('<p class="hero-description">Indian rock. Original music. One night.</p>','<p class="hero-description">${escape(event.copy.subline)}</p>')
s=s.replace('${event.dateLabel}</time>', 'SUNDAY, ${event.dateLabel}</time>')
s=s.replace('<span>THE HUMMING TREE · BENGALURU</span>','<span>THE HUMMING TREE, INDIRANAGAR</span>')
s=s.replace('<a class="text-link" href="#festival">The Festival</a>','<a class="text-link" href="#festival">Why Reincarrock</a>')
s=s.replace('<span>Three bands. One night.</span><span>Originals at heart.</span>','<span>Three bands. One room.</span><span>Edition one. First life.</span>')
s=s.replace('A date worth<br>making noise about.','The wait is part of it.')
start=s.index('export function festival('); end=s.index('export function lineup(',start)
s=s[:start]+'''export function festival(event) {
  return `<section id="festival" class="festival section-pad" aria-labelledby="festival-title"><div class="festival-copy"><p class="eyebrow section-label">01 / The festival</p><h2 id="festival-title">Born old.<br>Played loud.<br><em>Made here.</em></h2><p class="body-copy">${escape(event.copy.introduction)}</p><p class="body-copy">${escape(event.copy.introductionEnd)}</p></div><aside class="festival-statement"><span class="statement-asterisk" aria-hidden="true">✳</span><p>${escape(event.copy.pullLine[0])}<br><em>${escape(event.copy.pullLine[1])}</em></p><span class="eyebrow">Edition one. First life.</span></aside></section>`;
}
''' + s[end:]
s=s.replace('Three bands.<br><em>One night.</em>','Three bands.<br><em>Three rebirths.</em>')
s=s.replace("'The lineup is under wraps.'", "'The lineup is still in the womb.'")
s=s.replace('Four places on the bill. Numbers do not indicate running order.','Announcing one band at a time. Numbers do not indicate running order.')
start=s.index('export function sound('); end=s.index('export function venue(',start)
s=s[:start]+'''export function sound(event) {
  return `<section class="sound section-pad" aria-labelledby="sound-title"><p class="eyebrow">Indian rock, reborn</p><span class="sound-ornament" aria-hidden="true">✳</span><h2 id="sound-title"><span>The raga<br>remembers.</span><em>The riff<br>reborn.</em></h2><p>${escape(event.copy.sound)}</p><div class="sound-pillars">${event.copy.pillars.map(pillar => `<div><h3>${escape(pillar.title)}</h3><p>${escape(pillar.body)}</p></div>`).join('')}</div></section>`;
}
export function night(event) {
  return `<section id="night" class="night section-pad" aria-labelledby="night-title"><p class="eyebrow section-label">03 / The night</p><h2 id="night-title">How a sound<br><em>comes back.</em></h2><ol class="night-steps">${event.copy.nightSteps.map((step,index) => `<li><span class="night-number" aria-hidden="true">${String(index + 1).padStart(2,'0')}</span><h3>${escape(step.title)}</h3><p>${escape(step.body)}</p></li>`).join('')}</ol><p class="night-closing">${escape(event.copy.nightClosing)}</p></section>`;
}
''' + s[end:]
s=s.replace('<p class="venue-address">','<p class="venue-intro">${escape(event.copy.venue)}</p><p class="venue-address">')
s=s.replace('One room. A whole lot of sound.','One room. Three lives. All of it loud.')
s=s.replace("event.doors || 'To be announced'", "event.doors || 'Announcing soon'")
s=s.replace('<dt>Show time</dt>','<dt>First band</dt>')
s=s.replace('<dt>Entry restrictions</dt>','<dt>Entry</dt>')
s=s.replace("event.entryRestrictions || 'To be announced'", "event.entryRestrictions || 'Details with tickets'")
s=s.replace('Tickets via Skillbox. Official link to follow.', 'Tickets drop on Skillbox. Official link to follow.')
start=s.index('  const entries = [',s.index('export function faq(')); end=s.index('  return `<section id="faq"',start)
s=s[:start]+'''  const entries = [
    ['When is REINCARROCK?', 'Sunday, 15 November 2026. Doors and set times will be posted here once they’re locked.'],
    ['Where is it happening?', `${event.venue.name}, 100 Feet Road, ${event.venue.area}, ${event.venue.city}. One room, one stage.`],
    ['Who is playing?', revealed.length ? artistAnswer : 'Three independent bands. We’re revealing them one at a time.'],
    ['What kind of music is it?', 'Indian rock with classical roots — independent bands playing their own songs, live. If you like your riffs with a little raga in them, you’re in the right place.'],
    ['Where can I get tickets?', event.ticketUrl ? 'Tickets are available through the official Skillbox link below.' : 'Through Skillbox; the official link will be added here when available.'],
    ['Why “Reincarrock”?', 'Because the sounds we grew up with never really left. They just needed a new body. This is it.'],
    ['Is there an age limit?', event.entryRestrictions || 'Entry rules will be shared with ticket details, in line with the venue’s policy.'],
    ['What time does the event start?', time],
    ['Can I come for just one band?', 'You can. But we built the night to be heard start to finish, and we think you’ll stay.'],
  ];
''' + s[end:]
s=s.replace('<p>Indian rock.<br>Original music. One night.</p>','<p>${escape(event.copy.footer)}</p>')
s=s.replace('<span>15 NOVEMBER 2026 · BENGALURU</span><a href="#">Back to top</a>','<span>Edition one. Not the last life.</span><a href="#">Back to top</a>')
p.write_text(s,encoding='utf-8')
p=root/'src/countdown.mjs'; s=p.read_text(encoding='utf-8').replace('DAYS\'} TO GO','DAYS\'} TO REBIRTH'); p.write_text(s,encoding='utf-8')
p=root/'scripts/build.mjs'; s=p.read_text(encoding='utf-8').replace('lineup, sound, venue','lineup, sound, night, venue'); s=s.replace('const description = `Indian rock. Original music. One night. REINCARROCK, 15 November 2026 at The Humming Tree, Bengaluru. ${bands.every(b => !b.revealed) ? \'Three bands. Lineup to be announced.\' : \'Explore the announced lineup.\'}`;', 'const description = event.copy.seoDescription;'); s=s.replace('REINCARROCK — The sound is coming back.', '${escape(event.copy.shareLine)}'); s=s.replace('poster-655.webp','social-preview.png').replace('content="655"','content="1200"').replace('content="823"','content="630"').replace('Original REINCARROCK festival poster','REINCARROCK — Every sound gets a second life.'); s=s.replace('#bd8d57','#191919').replace('%23bd8d57','%23191919').replace('%23601c18','%23f4f1ee'); s=s.replace('<title>REINCARROCK — 15 November 2026 · Bengaluru</title>','<title>${escape(event.copy.seoTitle)}</title>'); s=s.replace('${lineup(bands)}${sound(event)}','${sound(event)}${lineup(bands)}${night(event)}'); p.write_text(s,encoding='utf-8')
p=root/'src/assets.json'; import json; d=json.loads(p.read_text()); d['poster']['files']=[]; d['poster']['note']='Original preserved locally; no longer published following the charcoal/red direction.'; d['social']={'files':['social-preview.png'],'note':'Typographic social card in the user-supplied charcoal/red palette.'}; p.write_text(json.dumps(d,indent=2)+'\n')
p=root/'tests/site.test.mjs'; s=p.read_text(encoding='utf-8').replace("length,6);","length,9);"); p.write_text(s,encoding='utf-8')
