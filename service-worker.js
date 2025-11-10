const CACHE = "cuestionario-v2";
const FILES = [
    "./",
    "./index.html",
    "./styles.css",
    "./script.js",
    "./manifest.json",
    "./materias.json",
    "./icon-192.png",
    "./icon-512.png"
];
self.addEventListener("install", e => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});
self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    );
});
self.addEventListener("fetch", e => {
    const req = e.request;
    e.respondWith(
        caches.match(req).then(r => {
            return r || fetch(req).then(resp => {
                // Cache dinámico para archivos de materias
                if (req.url.includes('/materias/')) {
                    const clone = resp.clone();
                    caches.open(CACHE).then(c => c.put(req, clone));
                }
                return resp;
            }).catch(() => caches.match('./index.html'));
        })
    );
});
