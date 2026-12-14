// www.omniarch.space → omniarch.space (one address for everything).
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.hostname = 'omniarch.space';
    return Response.redirect(url.toString(), 301);
  },
};
