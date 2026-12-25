# Tombola-oro-public

## Tombola d’Oro

[Apri il gioco](https://tombola-d-oro.vercel.app)

Crea un tavolo dal browser, scegli il nome e le cartelle, poi condividi il link o il QR. Da 2 a 30 giocatori eleggono il cassiere. Prima di ogni partita il cassiere indica il prezzo di una cartella in euro e assegna i punti ai cinque premi. Ogni giocatore verifica il costo e si dichiara pronto. Il cassiere può quindi avviare la partita.

Ogni numero viene estratto sul server. Le cartelle si segnano automaticamente. Si gioca per ambo, terno, quaterna, cinquina e tombola. Il pulsante **Automatici** suggerisce quote del 10%, 15%, 20%, 25% e 30%, con eventuali resti alla tombola. Il cassiere può modificarle liberamente, assegnando almeno un punto per premio e distribuendo l’intero montepremi. Tutti devono riconfermare in caso di modifiche. Una riga può vincere più premi. La prima richiesta valida accettata dal server entro 12 secondi vince. La latenza può incidere. Se non arriva alcuna richiesta, il server assegna il premio a un giocatore idoneo estratto a sorte.

## Portafoglio e conti della sessione

Il prezzo si riferisce a una cartella intera. Un punto corrisponde a un centesimo di euro. Il gioco tiene i conti e non gestisce incassi, trasferimenti o prelievi.

- Scegli **Rivincita** per continuare nello stesso tavolo e mantenere le vincite. Una nuova sala ha conti separati.
- Prima della conferma puoi usare i punti disponibili per le tue nuove cartelle, fino al costo totale. Puoi anche deselezionare la casella per conservarli. I punti vengono scalati solo quando il cassiere avvia la partita.
- Il portafoglio mostra i punti rimasti, le spese e le vincite cumulative. Il saldo netto è la somma delle vincite meno il costo totale delle cartelle. Se vinci 200 punti e poi ne usi 75, nel portafoglio restano 125 punti. Il costo della nuova cartella entra nel saldo una sola volta.
- Tra due partite il cassiere o il creatore può scegliere **Chiudi sessione e fai i conti**. Il riepilogo compensa i saldi di tutti, compreso chi è uscito, e indica i pagamenti da fare. Presuppone che non siano stati scambiati soldi durante la sessione. Usa **Copia riepilogo** per conservarlo oltre la scadenza della sala.

I conti sono visibili ai partecipanti. Le partite già avviate con la vecchia versione in gettoni restano fuori dai saldi in euro.

## Sviluppo

Con Node.js 24 esegui `npm ci`, `npm test` e `npm run dev`. Per una build di produzione usa `npm run build` e `npm start`. Per simulare più giocatori sullo stesso dispositivo usa profili browser diversi. Le schede dello stesso profilo condividono l’identità sul tavolo.

Il progetto usa Next.js, TypeScript e Vercel Blob privato. In locale, senza credenziali, le stanze restano nella memoria di un singolo processo fino al riavvio. Su Vercel collega un archivio Blob privato in fra1 al progetto in produzione. La variabile BLOB_READ_WRITE_TOKEN resta sul server. Non inserirla nel codice. La sincronizzazione avviene tramite richieste periodiche e le scritture condizionali tramite ETag prevengono l’assegnazione doppia dello stesso premio.

I link di invito sono da condividere solo con le persone desiderate. Usa soprannomi. Il codice dà accesso alla sala, non alle cartelle private. Le stanze scadono dopo 24 ore senza aggiornamenti e i dati hanno un TTL di 2 giorni. L’identità per il rientro è salvata nel browser. Il gioco è pensato per piccoli gruppi di amici o famiglie e l’utilizzo è soggetto alle quote del piano Vercel.

Per rigenerare la grafica vettoriale esegui `node scripts/art.mjs`.
