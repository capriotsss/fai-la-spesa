# Lista della Spesa Familiare

Web app statica (PWA) con HTML5, CSS3, ES6+ e Firebase (Auth + Firestore) per condividere la lista della spesa in tempo reale con profili separati.

## Setup rapido
1. Crea un progetto su [Firebase Console](https://console.firebase.google.com/).
2. Attiva **Authentication** -> **Google** e **Email/Password**.
3. Crea un database **Cloud Firestore** e incolla le regole di `firestore.rules`.
4. Copia la configurazione web in `js/firebase-config.js` (mantenendo gli export `app`, `auth` e `db`).
5. Pubblica il repository su **GitHub** e attiva **GitHub Pages** (`Settings -> Pages`).
6. Aggiungi il dominio `*.workers.dev` (e `localhost` per test locali) in **Firebase Console -> Authentication -> Settings -> Authorized domains**.
7. Condividi il link GitHub Pages e il codice invito famiglia ai membri.