// The REINCAROCK Worker serves dist/ at reincarock.surgeculture.com. It also answers for the bare domain
// (surgeculture.com and www), which forwards to the next festival's site.
//
// The forward is a 302 (temporary) on purpose: browsers don't remember it, so the bare domain can be pointed
// somewhere else later just by changing FORWARD_TO and redeploying.
const FORWARD_FROM = new Set(['surgeculture.com', 'www.surgeculture.com']);
const FORWARD_TO = 'https://slaughterfest.surgeculture.com/';

export default {
  fetch(request, env) {
    if (FORWARD_FROM.has(new URL(request.url).hostname)) return Response.redirect(FORWARD_TO, 302);
    return env.ASSETS.fetch(request);
  },
};
