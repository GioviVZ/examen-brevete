// Publicidad pequeña (Google AdSense). Solo en inicio, catálogo de señales y
// resultados del simulacro; nunca mientras se responde una pregunta.
// Para activarla, cuando Google apruebe el sitio: poner "enabled" en true.
// Mientras tanto los espacios quedan ocultos y no se carga nada de Google. No activar "anuncios automáticos" en AdSense: Google podría
// colocarlos dentro del simulacro.
(function(){
"use strict";
var ADS = {
  enabled: false,
  client: "ca-pub-4421328521803370",
  host: "www.examenbrevetesperu.com",
  slots: { inicio: "6869119387", catalogo: "6375487330", resultados: "5062405666" }
};
var scriptRequested = false;

function loadScript(){
  if (scriptRequested) return;
  scriptRequested = true;
  var s = document.createElement("script");
  s.async = true;
  s.crossOrigin = "anonymous";
  s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + ADS.client;
  document.head.appendChild(s);
}

// Llena los espacios vacíos que haya en pantalla. Se llama una vez por vista,
// siempre por una acción de la persona: no hay recarga automática.
window.mountAds = function(){
  if (!ADS.enabled || location.hostname !== ADS.host) return;
  if (document.body.classList.contains("is-running")) return;
  document.querySelectorAll(".ad-slot[hidden]").forEach(function(box){
    var slot = ADS.slots[box.dataset.ad];
    if (!slot) return;
    var ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.dataset.adClient = ADS.client;
    ins.dataset.adSlot = slot;
    box.appendChild(ins);
    box.hidden = false;
    loadScript();
    try{ (window.adsbygoogle = window.adsbygoogle || []).push({}); }catch(e){}
  });
};
window.mountAds();
})();
