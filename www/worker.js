// One address for everything: https://omniarch.space
// Catches www.omniarch.space and any plain-http request, and sends them there.
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.protocol = 'https:';
    url.hostname = 'omniarch.space';
    return Response.redirect(url.toString(), 301);
  },
};
