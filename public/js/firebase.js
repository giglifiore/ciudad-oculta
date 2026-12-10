
(function () {
  if (!window.CIUDAD_CONFIG || !window.CIUDAD_CONFIG.firebase) {
    console.error("No se encontró firebase-config.js");
    return;
  }

  if (typeof firebase === "undefined") {
    console.error("Firebase SDK no está cargado");
    return;
  }

  if (!firebase.apps.length) {
    firebase.initializeApp(window.CIUDAD_CONFIG.firebase);
  }

  window.auth = firebase.auth();

  console.log("Firebase inicializado:", firebase.SDK_VERSION);
  console.log("Auth disponible:", !!window.auth);
})();
