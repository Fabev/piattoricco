# PiattoRicco · il conto del tavolo

App (PWA installabile sul telefono) per gestire i soldi di una serata a carte: piatto, puntate, saldo di ogni giocatore, classifica, statistiche e, a fine serata, chi deve pagare chi. Gira su GitHub Pages; la sincronizzazione in tempo reale tra i telefoni passa da Firebase.

## App installabile (PWA) e uso da telefono

PiattoRicco è pensata per il telefono; solo il pannello admin è comodo da PC.

- **Installazione**: su Android con Chrome compare il pulsante «Installa PiattoRicco sul telefono» nella schermata iniziale; su iPhone, da Safari: Condividi → Aggiungi alla schermata Home (l'app mostra le istruzioni).
- **Si apre senza rete**: il service worker (`sw.js`) tiene in memoria tutta l'app. Al tavolo, se la connessione cade, il pallino accanto al codice diventa rosso e le giocate vengono inviate appena torna la rete.
- **Schermo sempre acceso** mentre sei al tavolo (dove il telefono lo permette).
- **Sempre in verticale**: l'app è pensata per il telefono tenuto in verticale; installata su Android lo schermo resta bloccato in verticale.
- **Vibrazione** a ogni giocata registrata e in caso di errore (Android).
- I pannelli salgono dal basso e si chiudono trascinandoli giù; scorciatoie dall'icona: «Nuova sessione» e «Le mie sessioni».

**Quando pubblichi una nuova versione** cambia `VERSION` in cima a `sw.js`: chi ha l'app aperta vedrà «È disponibile una nuova versione · Aggiorna». Se aggiungi file all'app, aggiungili anche all'elenco `ASSETS` di `sw.js`.

GitHub Pages serve tutto in HTTPS, che è un requisito delle PWA: non serve altro.

## Provarla subito (modalità demo)

Finché `js/config.js` contiene il segnaposto `INSERISCI_LA_TUA_API_KEY`, l'app funziona in **modalità demo**: i dati restano nel browser e ogni scheda è un giocatore diverso.

```bash
cd piatto
python3 -m http.server 8000
# apri http://localhost:8000 in 2-3 schede
```

(Serve un server locale: aprire `index.html` con doppio clic non funziona per via dei moduli JavaScript.)

## Configurare Firebase (una volta sola, ~10 minuti)

1. Vai su <https://console.firebase.google.com> → **Aggiungi progetto** (Google Analytics non serve).
2. **Build → Authentication → Inizia → Metodo di accesso → Anonimo → Attiva.**
3. **Build → Realtime Database → Crea database** → posizione `europe-west1` → avvia in *modalità bloccata*.
4. Nella scheda **Regole** del database incolla il contenuto di `database.rules.json` e premi **Pubblica**.
5. **Impostazioni progetto (⚙) → Le tue app → icona Web `</>`** → registra l'app (niente Hosting). Copia l'oggetto `firebaseConfig` in `js/config.js` al posto di `FIREBASE_CONFIG`. Controlla che ci sia anche `databaseURL`.
6. **Authentication → Impostazioni → Domini autorizzati** → aggiungi `TUO-UTENTE.github.io`.

La chiave `apiKey` di Firebase non è un segreto: identifica il progetto, la protezione la fanno le regole del database.

## Pubblicare su GitHub Pages

1. Crea un repository (es. `piattoricco`) e carica il contenuto di questa cartella nella radice.
2. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root → Save.**
3. Dopo un minuto l'app è su `https://TUO-UTENTE.github.io/piattoricco/`.


## Pannello admin (giochi predefiniti)

L'admin decide quali giochi trovano gli host in «Parti da»; gli host possono poi adattarli al tavolo.

**Password**: il pannello (`#/admin`) chiede una password, all'inizio `piattoricco`. **Cambiala prima di pubblicare**: dal pannello premi «Cambia password», scegli la nuova e incolla la riga che ti viene data in `js/config.js` (`ADMIN_PASSWORD_SHA256`). Nel codice c'è solo l'impronta SHA-256, non la password in chiaro. Lo sblocco dura finché resta aperta la scheda (o premi «Esci dal pannello»).

La password è un blocco lato app: chi legge il codice sul repository pubblico vede l'impronta e, se la password è debole, potrebbe indovinarla provando. Per questo, con Firebase, resta valida anche la protezione vera delle regole del database: solo i dispositivi in `admins` possono salvare i modelli.

1. Apri `…/#/admin` dal dispositivo che vuoi rendere admin: la pagina mostra il suo identificativo.
2. In Firebase → Realtime Database → Dati aggiungi `admins` → `<identificativo>` = `true` (valore booleano).
3. Ricarica `#/admin`: puoi copiare i predefiniti nel database, modificarli, crearne di nuovi, riordinarli o eliminarli.

In modalità demo il pannello admin è sempre accessibile.

## Come si usa

- **Profilo**: al primo avvio si sceglie un nickname e un animale (16 animali disegnati) e si preme *Entra*. Il profilo resta salvato sul telefono: riaprendo l'app si è già dentro. Dalla home (⚙ o tocco sul proprio nome) si cambiano nickname e animale, che si aggiornano anche nei tavoli ancora aperti, oppure si esce dal profilo. In modalità demo il profilo vale per la singola scheda, così ogni scheda è un giocatore diverso.
- **Home**: in alto *Crea una sessione* o entra con un codice; sotto i tavoli ancora aperti e lo storico delle sessioni chiuse con il saldo complessivo.
- **Host**: *Crea una sessione* → condivide codice, link o QR (*Invita*, nel Menu).
- **Giocatori**: aprono il link (se non hanno ancora un profilo lo creano e vengono fatti sedere subito) o inseriscono il codice. Prima dell'avvio si siedono in ordine di arrivo; a gioco iniziato restano in attesa e l'host li fa sedere nel posto giusto.
- **Gioco**: l'host preme *Scegli il gioco* e tocca uno dei pulsantoni (i giochi predefiniti oppure *Personalizzato*). Il gioco scelto compare sul tavolo con *Avvia gioco*; prima di avviarlo, con *Impostazioni* si regolano puntate, rotazione del cartaro, pulsanti e regole. A partita in corso, il gioco scelto dopo aspetta in una barra «Prossimo» finché l'host non preme *Avvia*.
- **Pulsanti di gioco**: ognuno registra la propria giocata. L'host e il cartaro possono giocare anche per gli altri con «Giocata per» (utile per chi è al tavolo senza telefono, aggiunto dal pannello host). Ogni giocata si può annullare per 8 secondi dal messaggio in alto; dopo, solo l'host può annullarla dalle *Giocate*.
- **Sit out / Rientra**: il giocatore si mette da parte o chiede di rientrare; l'host approva.
- **Pannello host**: ordine dei posti (↑ ↓), sit out, cartaro, giocatori senza app, passaggio del ruolo di host, fine sessione.
- **Fine sessione**: se il piatto non è vuoto l'host decide come distribuirlo, poi tutti vedono il riepilogo e i trasferimenti minimi per saldare i debiti.
- **Menu**: sul tavolo restano solo saldo e pulsanti di gioco; tutto il resto (giocate, classifica, statistiche, giochi, regole, invita, sit out, esci e, per l'host, pannello host, cambio gioco, impostazioni e passaggio del cartaro) è nel pulsante *Menu* in alto a destra, che apre un pannello dal basso.
- **Sempre in verticale**: l'app è pensata per il telefono tenuto in verticale; installata su Android lo schermo resta bloccato in verticale.

## Creare pulsanti personalizzati

Ogni pulsante è una sequenza di passi. Tipi di passo:

| Passo | Effetto |
|---|---|
| Giocatore → piatto | chi preme mette l'importo nel piatto |
| Piatto → giocatore | chi preme prende l'importo dal piatto (al massimo quello che c'è) |
| Tutti gli attivi → piatto | invito/ante di ogni giocatore attivo |
| Cartaro → piatto | il cartaro mette l'importo |
| Giocatore → cartaro / Cartaro → giocatore | pagamento diretto col banco (es. Sette e mezzo) |
| Ogni altro attivo → giocatore / Giocatore → ogni altro attivo | pagamenti a/da tutti |
| Passa il cartaro / Il giocatore diventa cartaro | rotazione del mazzo |
| Nuova mano | incrementa la mano, ruota il cartaro se la rotazione è automatica, fissa la base |

Gli importi si scrivono in un **campo formula a tag**: scrivendo le prime lettere di un valore (es. `basepre`) compare il suggerimento con descrizione e valore attuale; toccandolo diventa un'etichetta grigia che Backspace cancella intera. Numeri e operatori si scrivono da tastiera; sotto il campo attivo ci sono i pulsanti delle funzioni (min, max, round…), e sotto ogni campo compare il risultato calcolato con i valori di adesso. Nella sezione «Come si scrivono gli importi» ci sono tutti i valori disponibili con il loro valore attuale: toccandone uno lo si inserisce nel campo in uso. L'host trova nel Menu la voce **Variabili**, con i valori attuali e l'importo che ogni pulsante sposterebbe in quel momento.

Gli importi sono formule in euro. Variabili disponibili: i parametri del gioco (es. `puntata`), `piatto`, `base` (piatto a inizio mano), `basePrec` (base della mano precedente, cambia solo con «Nuova mano»), `attivi`, `input` (importo chiesto a chi preme). Funzioni: `min`, `max`, `round`, `floor`, `ceil`, `abs`, e `condizione ? a : b`.
Esempi: `input*2`, `base/3`, `limiteBestia > 0 ? min(base, limiteBestia) : base`.

**Vite**: nelle impostazioni di un gioco si può dare a ogni giocatore un numero di vite (0 = gioco senza vite). Le vite compaiono come cuori sopra ogni posto; chi le finisce appare «fuori». Passi dedicati: *il giocatore perde una vita*, *il giocatore guadagna una vita*, *tutti tornano alle vite iniziali*; variabili: `vite` (di chi preme), `viteIniziali`, `inGioco` (attivi con ancora vite). Le vite ripartono da capo quando si avvia un nuovo gioco. Il modello **Gioco a vite** usa «Posta di tutti» (posta + vite piene), «Pago una vita» (valore della vita nel piatto, −1 vita, una volta per mano), «Rientro» (solo senza vite: si ripaga la posta e si torna con una vita) e «Vinco il piatto».

**Disponibile solo se**: ogni pulsante può avere una condizione (es. `vite > 0`, `vite == 0`, `piatto > 0`); quando è falsa per il giocatore, il pulsante appare spento.

**Limite per mano**: ogni pulsante può essere *senza limite* o *1 volta per mano* per ciascun giocatore (si azzera con «Nuova mano»). I pulsanti con lo stesso **gruppo** condividono l'unico utilizzo: nel Sette e mezzo «Ho vinto», «Ho perso» e «7½ reale» sono nel gruppo `esito`, quindi chi ne usa uno non può usare gli altri nella stessa mano. Un pulsante già usato appare spento con ✓; se la giocata viene annullata torna disponibile. Il limite conta solo i pulsanti che spostano soldi.

La casella **fissa base** su un passo fa sì che, dopo quel passo, il piatto attuale diventi la «base della mano» (usata ad esempio dalla Bestia per calcolare il valore di una presa).

## Struttura

```
index.html            pagina unica (routing con #)
manifest.webmanifest  dati della PWA (nome, icone, scorciatoie, screenshot)
sw.js                 service worker: funzionamento offline e aggiornamenti
icons/                icone dell'app e screenshot per la finestra di installazione
css/style.css         grafica (tavolo verde, banconote, fiches)
js/app.js             interfaccia e azioni
js/engine.js          calcoli: saldi, piatto, pulsanti, statistiche, saldo debiti
js/templates.js       giochi predefiniti integrati
js/db.js              Firebase o modalità demo locale
js/config.js          configurazione Firebase
js/sha256.js          impronta SHA-256 della password admin
js/pwa.js             installazione, schermo acceso, blocco orientamento, vibrazione
database.rules.json   regole di sicurezza del Realtime Database
```

Gli importi sono salvati in centesimi; ogni movimento è una voce del registro della sessione (mai cancellata, al massimo segnata come annullata), quindi saldi e statistiche si possono sempre ricalcolare.
