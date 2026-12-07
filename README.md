# Calcio Arcade League 3D

Gioco di calcio low-poly per browser: 11 contro 11, partita contro AI o versus locale, camera ravvicinata da bordo campo e partita a schermo intero. Il campo segue l'azione, i giocatori hanno collisioni separate e il pallone usa inerzia, rimbalzo, altezza e rotazione.

## Avvio

Installa la dipendenza una volta:

```bash
npm install
```

Avvia il server dalla cartella del gioco:

```bash
python3 -m http.server 4173
```

Apri <http://127.0.0.1:4173>. Three.js è servito localmente dalla cartella `node_modules`.

## Squadre e partita

Sono selezionabili tutte le 20 squadre della Serie A 2026/27: Atalanta, Bologna, Cagliari, Como, Fiorentina, Frosinone, Genoa, Inter, Juventus, Lazio, Lecce, Milan, Monza, Napoli, Parma, Roma, Sassuolo, Torino, Udinese e Venezia. I numeri di maglia mostrati sul campo corrispondono alle formazioni titolari/probabili e alle numerazioni della stagione 2026/27, aggiornate al 5 dicembre 2026.

- VS AI oppure Versus locale per due giocatori.
- Difficoltà Tranquilla, Competitiva o Campione.
- Durata rapida, standard o lunga; intervallo, cambio campo, replay del gol e riepilogo finale.
- Passaggi, filtranti, tiro caricato, scatto con stamina e cambio automatico sul giocatore che riceve la palla, portiere compreso.
- Portieri controllabili quando hanno la palla, porte più ampie, pali e traversa con collisioni e reti attraversabili dagli omini.
- Le parate dipendono da posizione, altezza e velocità del tiro: la porta resta attaccabile anche contro la CPU.
- Il contrasto è un affondo direzionale: se entri nella traiettoria del pallone puoi recuperarlo anche contro la CPU, con una finestra di contatto più generosa per chi gioca. Il fallo viene fischiato solo per un intervento veloce da dietro che raggiunge il giocatore prima del pallone. Al fischio il cronometro si ferma, la palla viene piazzata e la punizione o il rigore si battono con i normali comandi di tiro e passaggio.

## Tastiera

| Azione | Giocatore 1 | Giocatore 2 |
| --- | --- | --- |
| Muovi | WASD o frecce | IJKL |
| Tiro caricato | Tieni Spazio, poi rilascia | Tieni U, poi rilascia |
| Passaggio rasoterra | E (tap) | O (tap) |
| Passaggio alto | Tieni E | Tieni O |
| Passaggio forte | Doppio tap E | Doppio tap O |
| Filtrante alto | R | Y |
| Contrasto | X | H |
| Cambio giocatore | Q | P |
| Scatto | Shift | N |

## Controller PS5

Collega il controller via USB o Bluetooth e premi un tasto nella pagina del gioco. La mappatura standard è: levetta sinistra movimento, ✕ passaggio rasoterra, ✕ tenuto premuto passaggio alto, doppio tap ✕ passaggio forte, △ filtrante, □ tiro caricato, ◯ contrasto, L1 cambio, R2 scatto. Se premi il passaggio mentre la palla sta arrivando a un compagno, può giocarla al primo tocco. La mappatura può variare in base a browser e sistema. Due controller consentono il versus locale.

Su telefono e tablet sono disponibili comandi touch. Il gioco è locale sul dispositivo e non include multiplayer online.

## Riferimenti rose e numeri

- [Numerazioni maglie Serie A 2026/27 — Lega Serie A](https://en.legaseriea.it/lega-serie-a/documentazione)
- [Formazioni e numeri della 14ª giornata — Sky Sport](https://sport.sky.it/calcio/serie-a/probabili-formazioni)
