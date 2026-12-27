
"use strict";

// ==========================================
// ZERO SCORE – GEMEINSAME SPIELLOGIK
// Für Spiel 1 bis Spiel 4
// ==========================================

// Spielnummer automatisch erkennen
const spielNummer = Number(
    window.location.pathname.match(/Spiel([1-4])\.html/i)?.[1] || 1
);

const SPEICHER_SCHLUESSEL = `zeroScoreSpiel${spielNummer}`;
const STATUS_SCHLUESSEL = `zeroScoreSpiel${spielNummer}Status`;

const MAX_SPIELER = 15;

let spieler = [];
let spielPhase = "aufbau";
let wertung = null; // "niedrig" oder "hoch"

let wakeLock = null;
let bildschirmAktiv = false;
let feierBereitsGezeigt = false;

// ==========================================
// HTML-ELEMENTE
// ==========================================

const aufbau = document.getElementById("aufbau");
const spielbereich = document.getElementById("spielbereich");
const ergebnis = document.getElementById("ergebnis");

const spielerListe = document.getElementById("spielerListe");
const spielerHinzufuegen = document.getElementById("spielerHinzufuegen");
const spielStarten = document.getElementById("spielStarten");

const rundenanzeige = document.getElementById("rundenanzeige");
const rundenTitel = document.getElementById("rundenTitel");
const punkteEingabe = document.getElementById("punkteEingabe");
const rundeSpeichern = document.getElementById("rundeSpeichern");
const zwischenstand = document.getElementById("zwischenstand");

const bildschirmKnopf = document.getElementById("bildschirmKnopf");
const neustart = document.getElementById("neustart");

const siegerName = document.getElementById("siegerName");
const platzierungen = document.getElementById("platzierungen");
const neuesSpielErgebnis = document.getElementById("neuesSpielErgebnis");

// ==========================================
// WERTUNG AUSWÄHLEN
// ==========================================

function wertungAuswahlAnzeigen() {
    let bereich = document.getElementById("wertungAuswahl");

    if (!bereich) {
        bereich = document.createElement("section");
        bereich.id = "wertungAuswahl";
        bereich.style.marginBottom = "22px";

        const ueberschrift = document.createElement("h2");
        ueberschrift.textContent = "Wie wird gewertet?";
        bereich.appendChild(ueberschrift);

        const beschreibung = document.createElement("p");
        beschreibung.className = "hinweis";
        beschreibung.textContent =
            "Legt vor dem Spiel fest, wer gewinnen soll.";
        bereich.appendChild(beschreibung);

        const niedrig = document.createElement("button");
        niedrig.type = "button";
        niedrig.id = "wertungNiedrig";
        niedrig.className = "knopf knopf-gruen knopf-voll";
        niedrig.textContent = "↓ Niedrigste Punktzahl gewinnt";

        const hoch = document.createElement("button");
        hoch.type = "button";
        hoch.id = "wertungHoch";
        hoch.className = "knopf knopf-gelb knopf-voll";
        hoch.textContent = "↑ Höchste Punktzahl gewinnt";

        niedrig.addEventListener("click", () => wertungWaehlen("niedrig"));
        hoch.addEventListener("click", () => wertungWaehlen("hoch"));

        bereich.appendChild(niedrig);
        bereich.appendChild(hoch);

        aufbau.insertBefore(bereich, spielerListe);
    }

    bereich.classList.remove("versteckt");
}

function wertungWaehlen(neueWertung) {
    wertung = neueWertung;

    const niedrig = document.getElementById("wertungNiedrig");
    const hoch = document.getElementById("wertungHoch");

    if (niedrig && hoch) {
        niedrig.style.outline =
            neueWertung === "niedrig" ? "4px solid #F7D94C" : "none";

        hoch.style.outline =
            neueWertung === "hoch" ? "4px solid #F7D94C" : "none";
    }
}

// ==========================================
// SPIELSTAND SPEICHERN
// ==========================================

function speichern() {
    const daten = {
        spieler,
        spielPhase,
        wertung
    };

    try {
        localStorage.setItem(
            SPEICHER_SCHLUESSEL,
            JSON.stringify(daten)
        );

        if (spielPhase === "spielen") {
            localStorage.setItem(STATUS_SCHLUESSEL, "laeuft");
        } else if (spielPhase === "fertig") {
            localStorage.setItem(STATUS_SCHLUESSEL, "beendet");
        } else {
            localStorage.removeItem(STATUS_SCHLUESSEL);
        }

        const status = document.getElementById("speicherStatus");

        if (status) {
            status.textContent = "✓ Spielstand automatisch gespeichert";
        }

    } catch (fehler) {
        console.error("Spielstand konnte nicht gespeichert werden:", fehler);
        alert("Der Spielstand konnte leider nicht gespeichert werden.");
    }
}

// ==========================================
// SPIELSTAND LADEN
// ==========================================

function laden() {
    try {
        const gespeichert = localStorage.getItem(SPEICHER_SCHLUESSEL);

        if (!gespeichert) return false;

        const daten = JSON.parse(gespeichert);

        if (
            !daten ||
            !Array.isArray(daten.spieler) ||
            daten.spieler.length < 2 ||
            daten.spieler.length > MAX_SPIELER
        ) {
            return false;
        }

        const geladen = daten.spieler.map((person, index) => {
            if (
                !person ||
                typeof person.name !== "string" ||
                !Array.isArray(person.punkte)
            ) {
                throw new Error("Ungültige Spielerdaten");
            }

            return {
                id: Number(person.id) || index + 1,
                name: person.name,
                punkte: person.punkte.map(Number)
            };
        });

        const anzahlRunden = geladen[0].punkte.length;

        if (
            !geladen.every(person =>
                person.punkte.length === anzahlRunden &&
                person.punkte.every(punkt =>
                    Number.isInteger(punkt) && punkt >= 0
                )
            )
        ) {
            throw new Error("Ungültige Rundendaten");
        }

        spieler = geladen;

        wertung =
            daten.wertung === "hoch" || daten.wertung === "niedrig"
                ? daten.wertung
                : "niedrig";

        spielPhase =
            daten.spielPhase === "fertig" ||
            daten.spielPhase === "spielen"
                ? daten.spielPhase
                : "spielen";

        if (spielPhase === "fertig") {
            localStorage.setItem(STATUS_SCHLUESSEL, "beendet");
        } else {
            spielPhase = "spielen";
            localStorage.setItem(STATUS_SCHLUESSEL, "laeuft");
        }

        speichern();

        return true;

    } catch (fehler) {
        console.error("Spielstand konnte nicht geladen werden:", fehler);
        return false;
    }
}

// ==========================================
// SPIELER VERWALTEN
// ==========================================

function spielerZeileErstellen(name = "") {
    if (spielerListe.children.length >= MAX_SPIELER) return;

    const zeile = document.createElement("div");
    zeile.className = "spielerzeile";

    const eingabe = document.createElement("input");
    eingabe.type = "text";
    eingabe.maxLength = 24;
    eingabe.placeholder = "Name des Spielers";
    eingabe.value = name;
    eingabe.className = "spielername";

    const entfernen = document.createElement("button");
    entfernen.type = "button";
    entfernen.className = "knopf knopf-rot knopf-klein";
    entfernen.textContent = "✕";
    entfernen.setAttribute("aria-label", "Spieler entfernen");

    entfernen.addEventListener("click", () => {
        zeile.remove();
        spielerKnopfAktualisieren();
    });

    zeile.appendChild(eingabe);
    zeile.appendChild(entfernen);

    spielerListe.appendChild(zeile);

    spielerKnopfAktualisieren();
}

function spielerKnopfAktualisieren() {
    spielerHinzufuegen.disabled =
        spielerListe.children.length >= MAX_SPIELER;
}

spielerHinzufuegen.addEventListener("click", () => {
    spielerZeileErstellen();
});

spielStarten.addEventListener("click", () => {
    if (!wertung) {
        alert("Bitte wählt zuerst die Wertung aus.");
        return;
    }

    const namen = [
        ...document.querySelectorAll(".spielername")
    ].map(eingabe => eingabe.value.trim());

    if (namen.length < 2) {
        alert("Ihr benötigt mindestens zwei Spieler.");
        return;
    }

    if (namen.some(name => !name)) {
        alert("Bitte gebt allen Spielern einen Namen.");
        return;
    }

    const doppelteNamen = namen.some((name, index) =>
        namen.findIndex(
            anderer => anderer.toLowerCase() === name.toLowerCase()
        ) !== index
    );

    if (doppelteNamen) {
        alert("Bitte verwendet unterschiedliche Spielernamen.");
        return;
    }

    spieler = namen.map((name, index) => ({
        id: index + 1,
        name,
        punkte: []
    }));

    spielPhase = "spielen";
    feierBereitsGezeigt = false;

    speichern();
    anzeigen();
});

// ==========================================
// RUNDE UND PUNKTE
// ==========================================

function aktuelleRunde() {
    return spieler.length
        ? spieler[0].punkte.length + 1
        : 1;
}

function gesamtpunkte(person) {
    return person.punkte.reduce((summe, wert) => summe + wert, 0);
}

function sortierteSpieler() {
    return [...spieler].sort((a, b) => {
        const unterschied = gesamtpunkte(a) - gesamtpunkte(b);

        if (wertung === "hoch") {
            return -unterschied;
        }

        return unterschied;
    });
}

function punkteeingabeAnzeigen() {
    const runde = aktuelleRunde();

    rundenanzeige.textContent = `Runde ${runde}`;
    rundenTitel.textContent = `Punkte für Runde ${runde}`;

    punkteEingabe.innerHTML = "";

    spieler.forEach(person => {
        const zeile = document.createElement("div");
        zeile.className = "spieler-punkte";

        const label = document.createElement("label");
        label.textContent = person.name;

        const eingabe = document.createElement("input");
        eingabe.type = "number";
        eingabe.min = "0";
        eingabe.step = "1";
        eingabe.inputMode = "numeric";
        eingabe.placeholder = "0";
        eingabe.id = "punkte-" + person.id;
        eingabe.setAttribute("aria-label", "Punkte für " + person.name);

        zeile.appendChild(label);
        zeile.appendChild(eingabe);

        punkteEingabe.appendChild(zeile);
    });

    rundeSpeichern.disabled = false;
}

// ==========================================
// ZWISCHENSTAND
// ==========================================

function zwischenstandAnzeigen() {
    zwischenstand.innerHTML = "";

    sortierteSpieler().forEach(person => {
        const zeile = document.createElement("div");
        zeile.className = "zwischenstand";

        const name = document.createElement("span");
        name.textContent = person.name;

        const punkte = document.createElement("span");
        punkte.className = "punktezahl";
        punkte.textContent = gesamtpunkte(person) + " Punkte";

        zeile.appendChild(name);
        zeile.appendChild(punkte);

        zwischenstand.appendChild(zeile);
    });

    const hinweis = document.querySelector(".bereich .kleiner-text");

    if (hinweis) {
        hinweis.textContent = wertung === "hoch"
            ? "Die höchste Punktzahl liegt vorne."
            : "Die niedrigste Punktzahl liegt vorne.";
    }
}

// ==========================================
// RUNDE SPEICHERN
// ==========================================

rundeSpeichern.addEventListener("click", () => {
    const neuePunkte = [];

    for (const person of spieler) {
        const feld = document.getElementById("punkte-" + person.id);
        const wert = feld.value.trim();

        if (
            wert === "" ||
            !Number.isInteger(Number(wert)) ||
            Number(wert) < 0
        ) {
            alert("Bitte tragt für jeden Spieler eine gültige Punktzahl ein.");
            feld.focus();
            return;
        }

        neuePunkte.push(Number(wert));
    }

    spieler.forEach((person, index) => {
        person.punkte.push(neuePunkte[index]);
    });

    speichern();
    zwischenstandAnzeigen();
    rundenUebersichtAnzeigen();

    punkteeingabeAnzeigen();
});

// ==========================================
// RUNDENÜBERSICHT UND BEARBEITEN
// ==========================================

function rundenUebersichtAnzeigen() {
    let bereich = document.getElementById("rundenUebersicht");

    if (!bereich) {
        const abschnitt = document.createElement("section");
        abschnitt.className = "bereich";
        abschnitt.style.marginTop = "18px";

        const titel = document.createElement("h2");
        titel.textContent = "Bisherige Runden";

        bereich = document.createElement("div");
        bereich.id = "rundenUebersicht";

        abschnitt.appendChild(titel);
        abschnitt.appendChild(bereich);

        const speicherhinweis = document.querySelector(".speicherhinweis");
        spielbereich.insertBefore(abschnitt, speicherhinweis);
    }

    bereich.innerHTML = "";

    if (aktuelleRunde() === 1) {
        bereich.textContent = "Noch keine Runde gespielt.";
        return;
    }

    const anzahlRunden = aktuelleRunde() - 1;

    for (let r = 0; r < anzahlRunden; r++) {
        const zeile = document.createElement("div");
        zeile.className = "zwischenstand";
        zeile.style.alignItems = "center";

        const titel = document.createElement("strong");
        titel.textContent = `Runde ${r + 1}`;

        const bearbeiten = document.createElement("button");
        bearbeiten.type = "button";
        bearbeiten.className = "knopf knopf-hell knopf-klein";
        bearbeiten.textContent = "Ändern";

        bearbeiten.addEventListener("click", () => {
            rundeBearbeiten(r);
        });

        zeile.appendChild(titel);
        zeile.appendChild(bearbeiten);
        bereich.appendChild(zeile);
    }
}

function rundeBearbeiten(rundenIndex) {
    const neuePunkte = [];

    for (const person of spieler) {
        const bisher = person.punkte[rundenIndex];

        const eingabe = prompt(
            `Neue Punkte für ${person.name} in Runde ${rundenIndex + 1}:`,
            bisher
        );

        if (eingabe === null) return;

        const wert = Number(eingabe);

        if (
            eingabe.trim() === "" ||
            !Number.isInteger(wert) ||
            wert < 0
        ) {
            alert("Bitte eine gültige Punktzahl ab null eingeben.");
            return;
        }

        neuePunkte.push(wert);
    }

    spieler.forEach((person, index) => {
        person.punkte[rundenIndex] = neuePunkte[index];
    });

    speichern();
    zwischenstandAnzeigen();
    rundenUebersichtAnzeigen();
}

// ==========================================
// SPIELENDE – MANUELL
// ==========================================

function spielendeKnopfErstellen() {
    if (document.getElementById("spielendeKnopf")) return;

    const knopf = document.createElement("button");
    knopf.id = "spielendeKnopf";
    knopf.type = "button";
    knopf.className = "knopf knopf-gelb knopf-voll";
    knopf.textContent = "Spielende – Siegerehrung anzeigen";

    knopf.addEventListener("click", () => {
        if (aktuelleRunde() === 1) {
            if (!confirm("Es wurde noch keine Runde gespielt. Möchtet ihr das Spiel trotzdem beenden?")) {
                return;
            }
        }

        spielAbschliessen(true);
    });

    const bereich = document.querySelector(".speicherhinweis");

    spielbereich.insertBefore(knopf, bereich);
}

// ==========================================
// SIEGESFANFARE
// ==========================================

function fanfareAbspielen() {
    const AudioContext =
        window.AudioContext || window.webkitAudioContext;

    if (!AudioContext) return;

    try {
        const audio = new AudioContext();

        audio.resume();

        const melodie = [
            { ton: 523.25, zeit: 0.00, dauer: 0.22 },
            { ton: 659.25, zeit: 0.23, dauer: 0.22 },
            { ton: 783.99, zeit: 0.46, dauer: 0.22 },
            { ton: 1046.50, zeit: 0.72, dauer: 0.55 },
            { ton: 783.99, zeit: 1.32, dauer: 0.20 },
            { ton: 1046.50, zeit: 1.55, dauer: 0.70 }
        ];

        melodie.forEach(note => {
            const oszillator = audio.createOscillator();
            const lautstaerke = audio.createGain();

            oszillator.type = "triangle";
            oszillator.frequency.value = note.ton;

            const start = audio.currentTime + note.zeit;
            const ende = start + note.dauer;

            lautstaerke.gain.setValueAtTime(0.001, start);
            lautstaerke.gain.linearRampToValueAtTime(0.22, start + 0.04);
            lautstaerke.gain.setValueAtTime(0.22, ende - 0.08);
            lautstaerke.gain.exponentialRampToValueAtTime(0.001, ende);

            oszillator.connect(lautstaerke);
            lautstaerke.connect(audio.destination);

            oszillator.start(start);
            oszillator.stop(ende + 0.02);
        });

        setTimeout(() => audio.close(), 3000);

    } catch (fehler) {
        console.log("Die Fanfare konnte nicht abgespielt werden.", fehler);
    }
}

// ==========================================
// KONFETTI
// ==========================================

function konfettiStarten() {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    canvas.style.position = "fixed";
    canvas.style.inset = "0";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = "99999";

    document.body.appendChild(canvas);

    const breite = window.innerWidth;
    const hoehe = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = breite * dpr;
    canvas.height = hoehe * dpr;

    ctx.scale(dpr, dpr);

    const farben = [
        "#F44336", "#FFC107", "#2196F3",
        "#4CAF50", "#FF69B4", "#9C27B0", "#FF9800"
    ];

    const teilchen = [];

    for (let i = 0; i < 160; i++) {
        teilchen.push({
            x: Math.random() * breite,
            y: -Math.random() * hoehe,
            groesse: Math.random() * 8 + 4,
            geschwindigkeit: Math.random() * 4 + 2,
            seitwaerts: Math.random() * 4 - 2,
            drehung: Math.random() * 360,
            drehGeschwindigkeit: Math.random() * 8 - 4,
            farbe: farben[Math.floor(Math.random() * farben.length)]
        });
    }

    let startZeit = null;

    function zeichnen(zeit) {
        if (!startZeit) startZeit = zeit;

        const vergangen = zeit - startZeit;

        ctx.clearRect(0, 0, breite, hoehe);

        teilchen.forEach(stueck => {
            stueck.y += stueck.geschwindigkeit;
            stueck.x += stueck.seitwaerts;
            stueck.drehung += stueck.drehGeschwindigkeit;

            if (stueck.y > hoehe + 20) {
                stueck.y = -20;
                stueck.x = Math.random() * breite;
            }

            ctx.save();
            ctx.translate(stueck.x, stueck.y);
            ctx.rotate(stueck.drehung * Math.PI / 180);
            ctx.fillStyle = stueck.farbe;

            ctx.fillRect(
                -stueck.groesse / 2,
                -stueck.groesse / 2,
                stueck.groesse,
                stueck.groesse * 0.65
            );

            ctx.restore();
        });

        if (vergangen < 4500) {
            requestAnimationFrame(zeichnen);
        } else {
            canvas.remove();
        }
    }

    requestAnimationFrame(zeichnen);
}

// ==========================================
// SIEGEREHRUNG
// ==========================================

function siegerehrungAnzeigen(mitFeier = false) {
    const sortiert = sortierteSpieler();
    const sieger = sortiert[0];

    siegerName.textContent = `🎉 ${sieger.name} gewinnt! 🎉`;

    platzierungen.innerHTML = "";

    let letzterPunktestand = null;
    let letzterPlatz = 0;

    sortiert.forEach((person, index) => {
        const punkte = gesamtpunkte(person);

        const platz = punkte === letzterPunktestand
            ? letzterPlatz
            : index + 1;

        letzterPunktestand = punkte;
        letzterPlatz = platz;

        const zeile = document.createElement("div");
        zeile.className = "platzzeile";

        const nummer = document.createElement("span");
        nummer.className = "platznummer";

        const medaillen = ["🥇", "🥈", "🥉"];
        nummer.textContent = medaillen[platz - 1] || `${platz}.`;

        const name = document.createElement("span");
        name.className = "platzname";
        name.textContent = `${platz}. Platz – ${person.name}`;

        const punktzahl = document.createElement("span");
        punktzahl.className = "platzpunkte";
        punktzahl.textContent = `${punkte} P.`;

        zeile.appendChild(nummer);
        zeile.appendChild(name);
        zeile.appendChild(punktzahl);

        platzierungen.appendChild(zeile);
    });

    if (mitFeier && !feierBereitsGezeigt) {
        feierBereitsGezeigt = true;
        fanfareAbspielen();
        konfettiStarten();
    }
}

function spielAbschliessen(mitFeier = true) {
    bildschirmAusschalten();

    spielPhase = "fertig";
    speichern();

    anzeigen();

    siegerehrungAnzeigen(mitFeier);
}

// ==========================================
// ANZEIGE STEUERN
// ==========================================

function anzeigen() {
    aufbau.classList.add("versteckt");
    spielbereich.classList.add("versteckt");
    ergebnis.classList.add("versteckt");

    if (spielPhase === "aufbau") {
        aufbau.classList.remove("versteckt");
        wertungAuswahlAnzeigen();
    }

    if (spielPhase === "spielen") {
        spielbereich.classList.remove("versteckt");

        punkteeingabeAnzeigen();
        zwischenstandAnzeigen();
        rundenUebersichtAnzeigen();
        spielendeKnopfErstellen();
    }

    if (spielPhase === "fertig") {
        ergebnis.classList.remove("versteckt");
        siegerehrungAnzeigen(false);
    }
}

// ==========================================
// NEUES SPIEL
// ==========================================

function neuesSpiel() {
    if (!confirm(
        "Möchtet ihr wirklich ein neues Spiel starten? Der alte Spielstand wird gelöscht."
    )) {
        return;
    }

    bildschirmAusschalten();

    spieler = [];
    wertung = null;
    spielPhase = "aufbau";
    feierBereitsGezeigt = false;

    localStorage.removeItem(SPEICHER_SCHLUESSEL);
    localStorage.removeItem(STATUS_SCHLUESSEL);

    spielerListe.innerHTML = "";

    const alteAuswahl = document.getElementById("wertungAuswahl");
    if (alteAuswahl) alteAuswahl.remove();

    spielerZeileErstellen();
    spielerZeileErstellen();

    anzeigen();
}

neustart.addEventListener("click", neuesSpiel);
neuesSpielErgebnis.addEventListener("click", neuesSpiel);

// ==========================================
// BILDSCHIRM WACH HALTEN
// ==========================================

async function bildschirmEinschalten() {
    if (!("wakeLock" in navigator)) {
        alert("Dein Browser unterstützt den Bildschirmmodus leider nicht.");
        return;
    }

    try {
        if (wakeLock && !wakeLock.released) return;

        wakeLock = await navigator.wakeLock.request("screen");
        bildschirmAktiv = true;
        bildschirmKnopf.textContent = "Bildschirm: AN";

        wakeLock.addEventListener("release", () => {
            bildschirmAktiv = false;
            wakeLock = null;
            bildschirmKnopf.textContent = "Bildschirm: AUS";
        });

    } catch (fehler) {
        bildschirmAktiv = false;
        wakeLock = null;
        alert("Der Bildschirmmodus konnte nicht aktiviert werden.");
    }
}

async function bildschirmAusschalten() {
    bildschirmAktiv = false;

    if (wakeLock) {
        try {
            await wakeLock.release();
        } catch (fehler) {
            // Sperre wurde möglicherweise bereits freigegeben.
        }

        wakeLock = null;
    }

    bildschirmKnopf.textContent = "Bildschirm: AUS";
}

bildschirmKnopf.addEventListener("click", async () => {
    if (bildschirmAktiv) {
        await bildschirmAusschalten();
    } else {
        await bildschirmEinschalten();
    }
});

document.addEventListener("visibilitychange", async () => {
    if (
        document.visibilityState === "visible" &&
        bildschirmAktiv &&
        (!wakeLock || wakeLock.released)
    ) {
        await bildschirmEinschalten();
    }
});

// ==========================================
// START
// ==========================================

if (laden()) {
    anzeigen();
} else {
    spielerZeileErstellen();
    spielerZeileErstellen();
    anzeigen();
}
