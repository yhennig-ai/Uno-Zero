
const spieleranzahl = document.getElementById("spieleranzahl");
const spielernamen = document.getElementById("spielernamen");
const spielStarten = document.getElementById("spielStarten");

const SPEICHER_SCHLUESSEL = "unoZeroSpielstand";

let spieler = [];
let runden = [];
let aktuelleRunde = 1;

// WACHHALTE-MODUS
let wakeLock = null;
let wachhaltenAktiv = false;

// ==========================================
// SICHERHEIT: HTML-SONDERZEICHEN ABSICHERN
// ==========================================

function escapeHTML(text) {
    return String(text).replace(/[&<>"']/g, zeichen => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[zeichen]);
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

            lautstaerke.gain.linearRampToValueAtTime(
                0.22,
                start + 0.04
            );

            lautstaerke.gain.setValueAtTime(
                0.22,
                ende - 0.08
            );

            lautstaerke.gain.exponentialRampToValueAtTime(
                0.001,
                ende
            );

            oszillator.connect(lautstaerke);
            lautstaerke.connect(audio.destination);

            oszillator.start(start);
            oszillator.stop(ende + 0.02);
        });

        setTimeout(() => {
            audio.close();
        }, 3000);

    } catch (fehler) {

        console.log("Die Fanfare konnte nicht abgespielt werden.", fehler);
    }
}

// ==========================================
// KONFETTI-REGEN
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
        "#F44336",
        "#FFC107",
        "#2196F3",
        "#4CAF50",
        "#FF69B4",
        "#9C27B0",
        "#FF9800"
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

            farbe: farben[
                Math.floor(Math.random() * farben.length)
            ]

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
// SPIELSTAND SPEICHERN
// ==========================================

function spielstandSpeichern() {

    const daten = {
        spieler,
        runden,
        aktuelleRunde
    };

    localStorage.setItem(
        SPEICHER_SCHLUESSEL,
        JSON.stringify(daten)
    );
}

// ==========================================
// SPIELSTAND LÖSCHEN
// ==========================================

function spielstandLoeschen() {
    localStorage.removeItem(SPEICHER_SCHLUESSEL);
}

// ==========================================
// WACHHALTE-MODUS
// ==========================================

async function wachhalteSperreAnfordern() {

    if (!wachhaltenAktiv) return;

    if (!("wakeLock" in navigator)) {

        wachhaltenAktiv = false;

        wachhalteAnzeigeAktualisieren(
            "Dein Browser unterstützt diese Funktion leider nicht."
        );

        return;
    }

    try {

        if (wakeLock && !wakeLock.released) return;

        wakeLock = await navigator.wakeLock.request("screen");

        wakeLock.addEventListener("release", () => {

            wakeLock = null;

            if (wachhaltenAktiv) {

                wachhalteAnzeigeAktualisieren(
                    "Wird beim Zurückkehren zur App wieder aktiviert."
                );
            }
        });

        wachhalteAnzeigeAktualisieren(
            "Dein Bildschirm bleibt während des Spiels eingeschaltet."
        );

    } catch (fehler) {

        wachhaltenAktiv = false;

        wakeLock = null;

        wachhalteAnzeigeAktualisieren(
            "Das Wachhalten konnte leider nicht aktiviert werden."
        );
    }
}

async function wachhalteModusUmschalten() {

    if (wachhaltenAktiv) {

        wachhaltenAktiv = false;

        if (wakeLock) {

            try {
                await wakeLock.release();
            } catch (fehler) {
                // Sperre konnte bereits freigegeben sein.
            }

            wakeLock = null;
        }

        wachhalteAnzeigeAktualisieren(
            "Der Bildschirm darf wieder automatisch ausgehen."
        );

    } else {

        wachhaltenAktiv = true;

        await wachhalteSperreAnfordern();
    }
}

async function wachhalteModusBeenden() {

    wachhaltenAktiv = false;

    if (wakeLock) {

        try {
            await wakeLock.release();
        } catch (fehler) {
            // Sperre konnte bereits freigegeben sein.
        }

        wakeLock = null;
    }
}

function wachhalteAnzeigeAktualisieren(nachricht) {

    const schalter = document.getElementById("wachhalteSchalter");
    const status = document.getElementById("wachhalteStatus");

    if (!schalter || !status) return;

    schalter.textContent = wachhaltenAktiv
        ? "Bildschirm-Wachhalten ausschalten"
        : "Bildschirm eingeschaltet lassen";

    schalter.style.background = wachhaltenAktiv
        ? "#299B55"
        : "#2587D5";

    status.textContent = nachricht;
}

// Wenn die App wieder sichtbar wird, Sperre erneut anfordern.

document.addEventListener("visibilitychange", () => {

    if (
        document.visibilityState === "visible" &&
        wachhaltenAktiv
    ) {
        wachhalteSperreAnfordern();
    }
});

// ==========================================
// SPIELERNAMEN-FELDER ERSTELLEN
// ==========================================

function namenFelderErstellen() {

    const anzahl = Number(spieleranzahl.value);

    spielernamen.innerHTML = "<h3>Wer spielt mit?</h3>";

    for (let i = 0; i < anzahl; i++) {

        spielernamen.innerHTML += `
            <label for="spieler${i}">
                Spieler ${i + 1}
            </label>

            <input
                type="text"
                id="spieler${i}"
                value="${spieler[i] ? escapeHTML(spieler[i]) : "Spieler " + (i + 1)}"
                maxlength="20"
                placeholder="Name eingeben"
            >
        `;
    }
}

// ==========================================
// SPIELERANZAHL ÄNDERN
// ==========================================

spieleranzahl.addEventListener("change", () => {

    spieler = [];

    namenFelderErstellen();
});

// ==========================================
// NEUES SPIEL STARTEN
// ==========================================

spielStarten.addEventListener("click", () => {

    const anzahl = Number(spieleranzahl.value);

    spieler = [];

    for (let i = 0; i < anzahl; i++) {

        const name = document
            .getElementById(`spieler${i}`)
            .value.trim();

        spieler.push(name || `Spieler ${i + 1}`);
    }

    runden = [];
    aktuelleRunde = 1;

    spielstandSpeichern();

    spielOeffnen();
});

// ==========================================
// SPIELÖBERFLÄCHE ANZEIGEN
// ==========================================

function spielOeffnen() {

    wachhaltenAktiv = false;
    wakeLock = null;

    document.getElementById("app").innerHTML = `

        <section class="seite aktiv" id="spielseite">

            <h1>Unser Spielstand</h1>

            <p class="untertitel">
                Runde <span id="rundenzahl">1</span> von 9
            </p>

            <div class="startkarte" style="margin-bottom:20px">

                <h2>Bildschirm-Wachhalte-Modus</h2>

                <button
                    id="wachhalteSchalter"
                    class="aendern-button"
                    style="width:100%; padding:13px; font-size:15px">

                    Bildschirm eingeschaltet lassen

                </button>

                <p
                    id="wachhalteStatus"
                    style="text-align:center; font-size:13px; color:#666; margin-top:12px">

                    Optional: Verhindert das automatische Ausschalten des Bildschirms.

                </p>

            </div>

            <div class="startkarte">

                <h2>Punkte dieser Runde</h2>

                <div id="punkteEingabe"></div>

                <button id="rundeSpeichern" class="haupt-button">
                    Runde speichern
                </button>

            </div>

            <div class="startkarte" style="margin-top:20px">

                <h2>Aktuelle Rangliste</h2>

                <div id="rangliste"></div>

            </div>

            <div class="startkarte" style="margin-top:20px">

                <h2>Bisherige Runden</h2>

                <div id="rundenUebersicht"></div>

            </div>

            <button id="neuesSpiel" class="haupt-button"
                style="margin-top:20px">
                Neues Spiel starten
            </button>

        </section>
    `;

    punkteEingabeAnzeigen();

    ranglisteAktualisieren();

    rundenUebersichtAktualisieren();

    document
        .getElementById("rundeSpeichern")
        .addEventListener("click", rundeSpeichern);

    document
        .getElementById("neuesSpiel")
        .addEventListener("click", neuesSpiel);

    document
        .getElementById("wachhalteSchalter")
        .addEventListener("click", wachhalteModusUmschalten);

}

// ==========================================
// PUNKTEINGABE ANZEIGEN
// ==========================================

function punkteEingabeAnzeigen() {

    const bereich = document.getElementById("punkteEingabe");

    document.getElementById("rundenzahl").textContent =
        aktuelleRunde;

    bereich.innerHTML = "";

    spieler.forEach((name, index) => {

        bereich.innerHTML += `

            <label for="punkte${index}">
                ${escapeHTML(name)}
            </label>

            <input
                type="number"
                id="punkte${index}"
                min="0"
                step="1"
                value="0"
                inputmode="numeric"
                placeholder="Punkte eintragen"
            >
        `;
    });
}

// ==========================================
// RUNDE SPEICHERN
// ==========================================

function rundeSpeichern() {

    const punkte = [];

    for (let i = 0; i < spieler.length; i++) {

        const feld = document.getElementById(`punkte${i}`);

        const wert = Number(feld.value);

        if (
            feld.value.trim() === "" ||
            !Number.isInteger(wert) ||
            wert < 0
        ) {

            alert("Bitte für alle Spieler gültige Punkte eintragen.");

            feld.focus();

            return;
        }

        punkte.push(wert);
    }

    runden.push(punkte);

    aktuelleRunde++;

    spielstandSpeichern();

    ranglisteAktualisieren();

    rundenUebersichtAktualisieren();

    if (aktuelleRunde <= 9) {

        punkteEingabeAnzeigen();

    } else {

        spielAbschliessen(true);
    }
}

// ==========================================
// GESAMTPUNKTE BERECHNEN
// ==========================================

function gesamtpunkte(spielerIndex) {

    return runden.reduce((summe, runde) => {

        return summe + runde[spielerIndex];

    }, 0);
}

// ==========================================
// RANGLISTE AKTUALISIEREN
// ==========================================

function ranglisteAktualisieren() {

    const bereich = document.getElementById("rangliste");

    const ergebnisse = spieler.map((name, index) => ({

        name: name,

        punkte: gesamtpunkte(index)

    }));

    ergebnisse.sort((a, b) => a.punkte - b.punkte);

    bereich.innerHTML = "";

    ergebnisse.forEach((eintrag, index) => {

        bereich.innerHTML += `

            <div class="ranglisten-zeile">

                <strong>
                    ${index + 1}. ${escapeHTML(eintrag.name)}
                </strong>

                <span>
                    ${eintrag.punkte} Punkte
                </span>

            </div>
        `;
    });
}

// ==========================================
// RUNDENÜBERSICHT ANZEIGEN
// ==========================================

function rundenUebersichtAktualisieren() {

    const bereich = document.getElementById("rundenUebersicht");

    bereich.innerHTML = "";

    if (runden.length === 0) {

        bereich.innerHTML = "<p>Noch keine Runde gespielt.</p>";

        return;
    }

    runden.forEach((runde, index) => {

        bereich.innerHTML += `

            <div class="runden-zeile">

                <div class="runden-kopf">

                    <strong>Runde ${index + 1}</strong>

                    <button
                        class="aendern-button"
                        data-runde="${index}">

                        Ändern

                    </button>

                </div>

                <div class="runden-punkte">

                    ${runde.map((punkte, i) => `

                        <span>
                            ${escapeHTML(spieler[i])}: ${punkte}
                        </span>

                    `).join(" · ")}

                </div>

            </div>
        `;
    });

    bereich
        .querySelectorAll(".aendern-button")
        .forEach(button => {

            button.addEventListener("click", () => {

                rundeBearbeiten(
                    Number(button.dataset.runde)
                );

            });
        });
}

// ==========================================
// RUNDE NACHTRÄGLICH BEARBEITEN
// ==========================================

function rundeBearbeiten(rundenIndex) {

    const neuePunkte = [];

    for (let i = 0; i < spieler.length; i++) {

        const eingabe = prompt(

            `Neue Punkte für ${spieler[i]} in Runde ${rundenIndex + 1}:`,

            runden[rundenIndex][i]

        );

        if (eingabe === null) {

            return;
        }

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

    runden[rundenIndex] = neuePunkte;

    spielstandSpeichern();

    ranglisteAktualisieren();

    rundenUebersichtAktualisieren();

    // Siegerehrung nach einer Korrektur neu berechnen,
    // aber keine zweite Fanfare abspielen.

    if (aktuelleRunde > 9) {

        document.querySelector(".siegerkarte")?.remove();

        spielAbschliessen(false);
    }
}

// ==========================================
// SIEGEREHRUNG NACH NEUN RUNDEN
// ==========================================

function spielAbschliessen(mitFeier = true) {

    wachhalteModusBeenden();

    const ergebnisse = spieler.map((name, index) => ({

        name: name,

        punkte: gesamtpunkte(index)

    }));

    ergebnisse.sort((a, b) => a.punkte - b.punkte);

    let vorherigePunkte = null;

    let vorherigerPlatz = 0;

    const platzierungen = ergebnisse.map((eintrag, index) => {

        let platz = index + 1;

        if (eintrag.punkte === vorherigePunkte) {

            platz = vorherigerPlatz;
        }

        vorherigePunkte = eintrag.punkte;

        vorherigerPlatz = platz;

        return {
            ...eintrag,
            platz
        };
    });

    const spielseite = document.getElementById("spielseite");

    const medaillen = {

        1: "🥇",

        2: "🥈",

        3: "🥉"
    };

    const siegerHTML = platzierungen.map(eintrag => `

        <div class="sieger-zeile platz-${eintrag.platz}"
            style="
                display:flex;
                align-items:center;
                gap:10px;
                padding:13px 10px;
                margin:8px 0;
                border-radius:12px;
                background:${eintrag.platz === 1 ? "#FFF0B8" : eintrag.platz === 2 ? "#EEF1F5" : eintrag.platz === 3 ? "#F8E3D2" : "#F7F7F7"};
                border:${eintrag.platz === 1 ? "2px solid #E6B422" : "1px solid #dddddd"};
            ">

            <span class="sieger-medaille"
                style="font-size:${eintrag.platz === 1 ? "36px" : "28px"}">

                ${medaillen[eintrag.platz] || "🏅"}

            </span>

            <strong style="min-width:65px">

                ${eintrag.platz}. Platz

            </strong>

            <span class="sieger-name" style="flex:1; font-weight:600">

                ${escapeHTML(eintrag.name)}

            </span>

            <strong class="sieger-punkte">

                ${eintrag.punkte} Punkte

            </strong>

        </div>

    `).join("");

    spielseite.insertAdjacentHTML("afterbegin", `

        <style>

            .siegerkarte {
                text-align: center;
                padding: 22px 14px;
                margin-bottom: 22px;
                border-radius: 20px;
                background: linear-gradient(145deg, #FFF4CF, #FFFFFF, #FFE5B5);
                box-shadow: 0 5px 18px rgba(0,0,0,0.13);
                animation: siegerErscheinen 0.8s ease-out;
            }

            .sieger-pokal {
                font-size: 76px;
                display: block;
                animation: pokalWackeln 1.2s ease-in-out infinite alternate;
            }

            .siegerkarte h1 {
                color: #B56A00;
                font-size: 27px;
                margin: 12px 0;
            }

            .siegerkarte h2 {
                color: #333;
                margin-bottom: 20px;
            }

            .sieger-abschluss {
                font-size: 21px;
                font-weight: bold;
                color: #B56A00;
                margin-top: 22px;
            }

            .sieger-konfetti {
                font-size: 30px;
                margin: 12px 0;
            }

            @keyframes siegerErscheinen {
                from {
                    opacity: 0;
                    transform: translateY(25px) scale(0.95);
                }
                to {
                    opacity: 1;
                    transform: translateY(0) scale(1);
                }
            }

            @keyframes pokalWackeln {
                from {
                    transform: rotate(-7deg) scale(1);
                }
                to {
                    transform: rotate(7deg) scale(1.08);
                }
            }

        </style>

        <div class="siegerkarte">

            <div class="sieger-konfetti">
                🎉 🎊 🃏 🎊 🎉
            </div>

            <span class="sieger-pokal">🏆</span>

            <h1>Das Spiel ist beendet!</h1>

            <h2>Unsere große Siegerehrung</h2>

            <div class="siegerliste">

                ${siegerHTML}

            </div>

            <p class="sieger-abschluss">

                Herzlichen Glückwunsch!

            </p>

            <div style="font-size:28px; margin-top:12px">
                🎺 🎉 🥳 🎉 🎺
            </div>

            <p style="font-size:15px; color:#555">
                UNO ZERO – Der Abend hat einen Sieger!
            </p>

        </div>

    `);

    document.getElementById("rundeSpeichern").style.display = "none";

    document.getElementById("punkteEingabe").style.display = "none";

    // Fanfare und Konfetti nur beim echten Spielabschluss.

    if (mitFeier) {

        fanfareAbspielen();

        konfettiStarten();
    }
}

// ==========================================
// NEUES SPIEL STARTEN
// ==========================================

function neuesSpiel() {

    if (!confirm(
        "Möchtest du wirklich ein neues Spiel beginnen? Der alte Spielstand wird gelöscht."
    )) {

        return;
    }

    wachhalteModusBeenden();

    spieler = [];

    runden = [];

    aktuelleRunde = 1;

    spielstandLoeschen();

    window.location.reload();
}

// ==========================================
// GESPEICHERTEN SPIELSTAND WIEDERHERSTELLEN
// ==========================================

function spielBeimOeffnenPruefen() {

    const gespeicherterStand = localStorage.getItem(
        SPEICHER_SCHLUESSEL
    );

    if (gespeicherterStand) {

        if (confirm(
            "Es gibt einen gespeicherten Spielstand. Möchtest du weiterspielen?"
        )) {

            try {

                const daten = JSON.parse(gespeicherterStand);

                if (
                    !Array.isArray(daten.spieler) ||
                    daten.spieler.length < 2 ||
                    daten.spieler.length > 8 ||
                    !Array.isArray(daten.runden) ||
                    !Number.isInteger(daten.aktuelleRunde) ||
                    daten.aktuelleRunde < 1 ||
                    daten.aktuelleRunde > 10
                ) {
                    throw new Error("Ungültiger Spielstand");
                }

                spieler = daten.spieler;

                runden = daten.runden;

                aktuelleRunde = daten.aktuelleRunde;

                spielOeffnen();

                if (aktuelleRunde > 9) {

                    spielAbschliessen(false);
                }

                return;

            } catch (fehler) {

                alert(
                    "Der gespeicherte Spielstand konnte nicht gelesen werden."
                );

                spielstandLoeschen();
            }

        } else {

            spielstandLoeschen();
        }
    }

    namenFelderErstellen();
}

// ==========================================
// APP STARTEN
// ==========================================

namenFelderErstellen();

spielBeimOeffnenPruefen();