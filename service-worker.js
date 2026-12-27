
const CACHE_NAME = "zero-score-v5";

const DATEIEN = [
    "./",
    "./index.html",
    "./Spiel1.html",
    "./Spiel2.html",
    "./Spiel3.html",
    "./Spiel4.html",
    "./style.css",
    "./script.js",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png",
    "./waschbaer.svg"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(DATEIEN))
    );
    self.skipWaiting();
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(cacheNamen =>
            Promise.all(
                cacheNamen
                    .filter(name => name !== CACHE_NAME)
                    .map(name => caches.delete(name))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    if (event.request.mode === "navigate") {
        event.respondWith(
            fetch(event.request)
                .then(antwort => {
                    if (antwort && antwort.ok) {
                        const kopie = antwort.clone();
                        caches.open(CACHE_NAME).then(cache =>
                            cache.put(event.request, kopie)
                        );
                    }
                    return antwort;
                })
                .catch(() =>
                    caches.match(event.request).then(
                        gespeichert =>
                            gespeichert || caches.match("./index.html")
                    )
                )
        );
        return;
    }

    event.respondWith(
        caches.match(event.request).then(gespeichert => {
            if (gespeichert) return gespeichert;

            return fetch(event.request).then(antwort => {
                if (
                    !antwort ||
                    antwort.status !== 200 ||
                    antwort.type !== "basic"
                ) {
                    return antwort;
                }

                const kopie = antwort.clone();
                caches.open(CACHE_NAME).then(cache =>
                    cache.put(event.request, kopie)
                );

                return antwort;
            });
        })
    );
});