
const CACHE_NAME = "zero-score-v3";

const DATEIEN = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png"
];

// ==========================================
// INSTALLATION
// ==========================================

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(DATEIEN);
        })
    );

    self.skipWaiting();
});

// ==========================================
// AKTIVIEREN UND ALTE VERSIONEN LÖSCHEN
// ==========================================

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(cacheNamen => {
            return Promise.all(
                cacheNamen
                    .filter(name => name !== CACHE_NAME)
                    .map(name => caches.delete(name))
            );
        })
    );

    self.clients.claim();
});

// ==========================================
// DATEIEN LADEN
// ==========================================

self.addEventListener("fetch", event => {

    if (event.request.method !== "GET") return;

    // HTML-Seiten immer zuerst aktuell vom Server laden
    if (event.request.mode === "navigate") {

        event.respondWith(
            fetch(event.request)
                .then(antwort => {

                    if (antwort && antwort.ok) {
                        const kopie = antwort.clone();

                        caches.open(CACHE_NAME).then(cache => {
                            cache.put(event.request, kopie);
                        });
                    }

                    return antwort;
                })
                .catch(() => {
                    return caches.match(event.request)
                        .then(gespeichert => {
                            return gespeichert || caches.match("./index.html");
                        });
                })
        );

        return;
    }

    // Andere Dateien weiterhin aus dem Cache laden
    event.respondWith(
        caches.match(event.request).then(gespeichert => {

            if (gespeichert) {
                return gespeichert;
            }

            return fetch(event.request).then(antwort => {

                if (
                    !antwort ||
                    antwort.status !== 200 ||
                    antwort.type !== "basic"
                ) {
                    return antwort;
                }

                const kopie = antwort.clone();

                caches.open(CACHE_NAME).then(cache => {
                    cache.put(event.request, kopie);
                });

                return antwort;
            });
        })
    );
});