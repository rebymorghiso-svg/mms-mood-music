# MMS Music Connect — associazione locale v0.2 (specifica)
Obiettivo: un QR, conferma sul PC, nessun servizio cloud. Non ancora integrato.
## Architettura
Applicativo Windows locale con interfaccia su loopback, selezione esplicita cartelle e server di signaling sulla LAN. Il QR contiene URL locale temporaneo con token casuale di almeno 128 bit; scadenza 2 minuti, uso singolo. Fotocamera di sistema iOS apre il link. La pagina locale negozia un DataChannel WebRTC cifrato senza STUN/TURN. La pagina di controllo PC mostra un codice di verifica derivato dalle impronte della sessione: l'utente confronta e autorizza prima di qualsiasi accesso ai file. HTTP locale non autentica la pagina: non dichiarare protezione da attaccanti LAN; occorre una soluzione autenticata e testata prima della release.
## Vincoli
Niente porte WAN, UPnP, cloud, credenziali pubbliche o polling a riposo. Firewall solo rete privata previa autorizzazione. No accesso a file esterni alle cartelle scelte. Revoca, scadenza inviti, limiti richieste e trasferimenti. Nessun dato musicale modificato o cancellato.
## Blocco da verificare
Il browser iOS aperto su HTTP LAN può limitare WebRTC e API di contesto sicuro; l'origine locale non può accedere a IndexedDB della PWA HTTPS GitHub Pages. Valutare bridge mediante importazione esplicita o signaling autenticato da app nativa. Non promettere associazione persistente PWA finché il percorso reale non è collaudato. Se i requisiti non sono compatibili, non pubblicare e proporre alternative.
## Test di accettazione
Windows e iPhone fisici stessa Wi-Fi: un solo QR, conferma, invito scaduto/ripetuto rifiutato, nessun accesso non autorizzato, trasferimento MP3 verificato SHA-256, riproduzione dopo spegnimento PC, preservazione playlist, nessuna richiesta Cloudflare. Reti guest isolate possono impedire collegamento. Il laboratorio lab.html rimane test a due codici.
