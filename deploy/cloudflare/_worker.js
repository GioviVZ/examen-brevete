// Dirección principal: https://www.examenbrevetesperu.com
// Redirige el dominio sin www (y http) conservando la ruta y los parámetros.
// _routes.json limita este código a las páginas: CSS, JS e imágenes no pasan por aquí.
const MAIN_HOST = "www.examenbrevetesperu.com";
const ROOT_HOST = "examenbrevetesperu.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isSite = url.hostname === MAIN_HOST || url.hostname === ROOT_HOST;
    if (isSite && (url.hostname !== MAIN_HOST || url.protocol !== "https:")) {
      url.hostname = MAIN_HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
