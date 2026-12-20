
const CACHE_NAME = "uno-zero-v1";

const DATEIEN = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./manifest.json",
    "./icons/icon-192.png",
    "./icons/icon-512.png"
];

// ==========================================
// INSTALLATION UND DATEIEN SPEICHERN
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
// DATEIEN AUS DEM CACHE LADEN
// ==========================================

self.addEventListener("fetch", event => {

    if (event.request.method !== "GET") return;

    event.respondWith(

        caches.match(event.request).then(gespeicherteDatei => {

            if (gespeicherteDatei) {
                return gespeicherteDatei;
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

            }).catch(() => {

                return caches.match("./index.html");

            });

        })

    );
});