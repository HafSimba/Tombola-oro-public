# Tombola-oro-public

## Tombola d’Oro

[Apri il gioco](https://tombola-d-oro.vercel.app)

Crea un tavolo dal browser, scegli il nome e le cartelle, poi condividi il link o il QR. Da 2 a 30 giocatori eleggono il cassiere. Il cassiere conferma il costo, tutti si dichiarano pronti e il cassiere avvia la partita. I gettoni sono virtuali e privi di valore monetario.

Ogni numero viene estratto sul server. Le cartelle si segnano automaticamente. I premi sono ambo (10%), terno (15%), quaterna (20%), cinquina (25%) e tombola (30%). Una riga può vincere più premi. La prima richiesta valida accettata dal server entro 12 secondi vince. La latenza può incidere. Se non arriva alcuna richiesta, il server assegna il premio a un giocatore idoneo estratto a sorte.

## Sviluppo

Con Node.js 24 esegui `npm ci`, `npm test` e `npm run dev`. Per una build di produzione usa `npm run build` e `npm start`. Per simulare più giocatori sullo stesso dispositivo usa profili browser diversi. Le schede dello stesso profilo condividono l’identità sul tavolo.

Il progetto usa Next.js, TypeScript e Vercel Blob privato. In locale, senza credenziali, le stanze restano nella memoria di un singolo processo fino al riavvio. Su Vercel collega un archivio Blob privato in fra1 al progetto in produzione. La variabile BLOB_READ_WRITE_TOKEN resta sul server. Non inserirla nel codice. La sincronizzazione avviene tramite richieste periodiche e le scritture condizionali tramite ETag prevengono l’assegnazione doppia dello stesso premio.

I link di invito sono da condividere solo con le persone desiderate. Usa soprannomi. Il codice dà accesso alla sala, non alle cartelle private. Le stanze scadono dopo 24 ore senza aggiornamenti e i dati hanno un TTL di 2 giorni. L’identità per il rientro è salvata nel browser. Il gioco è pensato per piccoli gruppi di amici o famiglie e l’utilizzo è soggetto alle quote del piano Vercel.

Per rigenerare la grafica vettoriale esegui `node scripts/art.mjs`.
