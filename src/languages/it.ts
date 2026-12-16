/**
 *   _____                      __         __
 *  / ___/__ ___  ___ _______ _/ /____ ___/ /
 * / (_ / -_) _ \/ -_) __/ _ \`/ __/ -_) _  /
 * \___/\__/_//_/\__/_/  \_,_/\__/\__/\_,_/
 *
 * This file was automatically generated. Please consider these alternatives before manually editing it:
 *
 * - Improve the prompts in prompts/translation, or
 * - Improve context annotations in src/languages/en.ts
 */
import type {OnboardingTask} from '@libs/actions/Welcome/OnboardingFlow';
import startsWithVowel from '@libs/StringUtils/startsWithVowel';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import type {OnyxInputOrEntry, ReportAction} from '@src/types/onyx';
import type {DelegateRole} from '@src/types/onyx/Account';
import type {OriginalMessageReportPreview, OriginalMessageSettlementAccountLocked, PersonalRulesModifiedFields, PolicyRulesModifiedFields} from '@src/types/onyx/OriginalMessage';
import type {AllConnectionName, ConnectionName, PolicyConnectionSyncStage, SageIntacctMappingName} from '@src/types/onyx/Policy';
import type {ViolationDataType} from '@src/types/onyx/TransactionViolation';

import type {ValueOf} from 'type-fest';

import {CONST as COMMON_CONST, Str} from 'expensify-common';
import startCase from 'lodash/startCase';

import type en from './en';
import type {CompanyCardBalanceParams} from './params';
import type {ReportNextStepMessageParams} from './TranslationTypes';
import type {TranslationDeepObject} from './types';
type StateValue = {
    stateISO: string;
    stateName: string;
};
type States = Record<keyof typeof COMMON_CONST.STATES, StateValue>;
type AllCountries = Record<Country, string>;
const translations: TranslationDeepObject<typeof en> = {
    billPay: {
        billCreated: ({sender}) => `ha creato questa fattura per conto di ${sender}`,
        billSubmitted: ({receiver}) => `ha inviato questa fattura a ${receiver}`,
        invoiceCreated: ({sender}) => `ha creato questa fattura per conto di ${sender}`,
        invoiceSubmitted: ({receiver}) => `ha inviato questa fattura a ${receiver}`,
        paymentFailed: 'Non è stato possibile pagare questa fattura. Riprova.',
    },
    common: {
        durationDays: ({count}: {count: number}) => ({
            one: `1 giorno`,
            other: `${count} giorni`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: `1 ora`,
            other: `${count} ore`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: `1 minuto`,
            other: `${count} minuti`,
        }),
        count: 'Conteggio',
        cancel: 'Annulla',
        dismiss: 'Chiudi',
        resizeColumn: ({columnName}: {columnName: string}) => `Ridimensiona la colonna ${columnName}`,
        resizePanel: 'Ridimensiona il pannello',
        widthInPixels: ({width}: {width: number}) => `${width} pixel`,
        proceed: 'Continua',
        unshare: 'Rimuovi condivisione',
        yes: 'Sì',
        no: 'No',
        approve: 'Approva',
        deny: 'Nega',
        dontChange: 'Non modificare',
        ok: 'OK',
        notNow: 'Non ora',
        noThanks: 'No, grazie',
        learnMore: 'Scopri di più',
        buttonConfirm: 'Ho capito',
        name: 'Nome',
        attachment: 'Allegato',
        attachments: 'Allegati',
        center: 'Centro',
        resetMapToNorth: 'Riporta la mappa a nord',
        from: 'Da',
        to: 'A',
        in: 'In',
        optional: 'Facoltativo',
        new: 'Nuovo',
        newFeature: 'Nuova funzionalità',
        beta: 'Beta',
        search: 'Cerca',
        reports: 'Report',
        spend: 'Spese',
        insights: 'Analisi',
        find: 'Trova',
        searchWithThreeDots: 'Cerca...',
        next: 'Avanti',
        previous: 'Precedente',
        goBack: 'Indietro',
        create: 'Crea',
        add: 'Aggiungi',
        resend: 'Invia di nuovo',
        save: 'Salva',
        select: 'Seleziona',
        deselect: 'Deseleziona',
        selectMultiple: 'Selezione multipla',
        saveChanges: 'Salva modifiche',
        submit: 'Invia',
        submitAnyway: 'Invia comunque',
        approveAnyway: 'Approva comunque',
        markAsDone: 'Segna come completata',
        markAsDoneAnyway: 'Segna comunque come completata',
        submitted: 'Inviato',
        markedAsDoneStatus: 'Contrassegnato come completato',
        rotate: 'Ruota',
        zoom: 'Zoom',
        password: 'Password',
        securityCode: 'Codice di sicurezza',
        digits: 'cifre',
        twoFactorCode: 'Codice di verifica in due passaggi',
        workspaces: 'Area di lavoro',
        home: 'Home',
        inbox: 'Posta in arrivo',
        yourReviewIsRequired: 'È richiesta la tua revisione',
        actionBadge: {
            submit: 'Invia',
            approve: 'Approva',
            pay: 'Paga',
            fix: 'Correggi',
            task: 'Attività',
            add: 'Aggiungi',
        },
        success: 'Operazione riuscita',
        group: 'Gruppo',
        profile: 'Profilo',
        referral: 'Referral',
        payments: 'Pagamenti',
        approvals: 'Approvazioni',
        wallet: 'Portafoglio',
        preferences: 'Preferenze',
        view: 'Visualizza',
        review: (amount?: string) => `Revisione${amount ? ` ${amount}` : ''}`,
        not: 'Non',
        signIn: 'Accedi',
        signInWithGoogle: 'Accedi con Google',
        signInWithApple: 'Accedi con Apple',
        signInWith: 'Accedi con',
        continue: 'Continua',
        firstName: 'NomeNome di battesimo',
        lastName: 'Cognome',
        scanning: 'Scansione',
        analyzing: 'Analisi in corso...',
        thinking: 'Concierge sta pensando...',
        agentThinking: 'Sto pensando...',
        addCardTermsOfService: 'Termini di servizio di Expensify',
        perPerson: 'per persona',
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `1 notte • ${nightlyRate} a notte`,
            other: `${count} notti • ${nightlyRate} a notte`,
        }),
        phone: 'Telefono',
        phoneNumber: 'Numero di telefono',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: 'Email',
        and: 'e',
        or: 'oppure',
        details: 'Dettagli',
        privacy: 'Privacy',
        privacyPolicy: 'Informativa sulla privacy',
        hidden: 'Nascosto',
        visible: 'Visibile',
        delete: 'Elimina',
        archived: 'archiviato',
        contacts: 'Contatti',
        recents: 'Recenti',
        close: 'Chiudi',
        comment: 'Commento',
        download: 'Scarica',
        downloading: 'Download in corso',
        uploading: 'Caricamento in corso',
        pin: 'Blocca',
        unPin: 'Sblocca dalla parte superiore',
        back: 'Indietro',
        saveAndContinue: 'Salva e continua',
        settings: 'Impostazioni',
        termsOfService: 'Termini di servizio',
        members: 'Membri',
        invite: 'Invita',
        here: 'qui',
        date: 'Data',
        dob: 'Data di nascita',
        currentYear: 'Anno corrente',
        currentMonth: 'Mese corrente',
        todayDateLabel: (date: string) => `${date}, oggi`,
        ssnLast4: 'Ultime 4 cifre del SSN',
        ssnFull9: 'Tutte le 9 cifre del SSN',
        addressLine: (lineNumber: number) => `Riga indirizzo ${lineNumber}`,
        personalAddress: 'Indirizzo personale',
        companyAddress: 'Indirizzo dell’azienda',
        noPO: 'Niente caselle postali o indirizzi di recapito postale, per favore.',
        city: 'Città',
        state: 'Stato',
        streetAddress: 'Indirizzo (via e numero civico)',
        stateOrProvince: 'Stato / Provincia',
        country: 'Paese',
        zip: 'CAP',
        zipPostCode: 'CAP / CAP estero',
        whatThis: "Che cos'è?",
        iAcceptThe: 'Accetto i',
        acceptTermsAndPrivacy: `Accetto i <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termini di servizio di Expensify</a> e l'<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Informativa sulla privacy</a>`,
        acceptTermsAndConditions: `Accetto i <a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">termini e condizioni</a>`,
        acceptTermsOfService: `Accetto i <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termini di servizio di Expensify</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: 'Non puoi esportare un rapporto vuoto.',
            other: () => 'Non puoi esportare rapporti vuoti.',
        }),
        remove: 'Rimuovi',
        admin: 'Amministrazione',
        owner: 'Proprietario',
        dateFormat: 'YYYY-MM-DD',
        calendarOpened: 'calendario aperto',
        dialogOpened: 'finestra di dialogo',
        send: 'Invia',
        na: 'N/D',
        noResultsFound: 'Nessun risultato trovato',
        noResultsFoundMatching: (searchString: string) => `Nessun risultato trovato per "${searchString}"`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `Suggerimenti disponibili per "${searchString}".` : 'Suggerimenti disponibili.'),
        recentDestinations: 'Destinazioni recenti',
        timePrefix: 'È',
        conjunctionFor: 'per',
        todayAt: 'Oggi alle',
        tomorrowAt: 'Domani alle',
        yesterdayAt: 'Ieri alle',
        conjunctionAt: 'alle',
        conjunctionTo: 'a',
        genericErrorMessage: 'Ops... qualcosa è andato storto e la tua richiesta non può essere completata. Riprova più tardi.',
        genericErrorMessageWithoutRetry: 'Ops... qualcosa è andato storto e la tua richiesta non può essere completata.',
        percentage: 'Percentuale',
        converted: 'Convertito',
        error: {
            invalidAmount: 'Importo non valido',
            acceptTerms: 'Devi accettare i Termini di servizio per continuare',
            phoneNumber: `Inserisci un numero di telefono completo
(ad es. ${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER})`,
            fieldRequired: 'Questo campo è obbligatorio',
            requestModified: 'Questa richiesta viene modificata da un altro membro',
            characterLimitExceedCounter: (length: number, limit: number) => `Limite di caratteri superato (${length}/${limit})`,
            dateInvalid: 'Seleziona una data valida',
            invalidDateShouldBeFuture: 'Scegli una data di oggi o futura',
            invalidTimeShouldBeFuture: 'Scegli un orario almeno un minuto nel futuro',
            invalidCharacter: 'Carattere non valido',
            invalidField: (fieldName) => `Campo non valido: ${fieldName}`,
            enterMerchant: 'Inserisci il nome di un esercente',
            enterAmount: 'Inserisci un importo',
            missingMerchantName: 'Nome esercente mancante',
            missingAmount: 'Importo mancante',
            missingDate: 'Data mancante',
            enterDate: 'Inserisci una data',
            invalidTimeRange: 'Inserisci un orario usando il formato a 12 ore (ad es. 2:30 PM)',
            pleaseCompleteForm: 'Completa il modulo sopra per continuare',
            pleaseSelectOne: 'Seleziona un’opzione sopra',
            invalidRateError: 'Inserisci un tasso valido',
            lowRateError: 'La tariffa non può essere negativa',
            email: 'Inserisci un indirizzo email valido',
            login: 'Si è verificato un errore durante l’accesso. Riprova.',
        },
        comma: 'virgola',
        semicolon: 'punto e virgola',
        please: 'Per favore',
        contactUs: 'contattaci',
        pleaseEnterEmailOrPhoneNumber: "Inserisci un'email o un numero di telefono",
        fixTheErrors: 'correggi gli errori',
        inTheFormBeforeContinuing: 'nel modulo prima di continuare',
        confirm: 'Conferma',
        reset: 'Reimposta',
        done: 'Completato',
        more: 'Altro',
        other: 'Altro',
        debitCard: 'Carta di debito',
        bankAccount: 'Conto bancario',
        personalBankAccount: 'Conto bancario personale',
        businessBankAccount: 'Conto bancario aziendale',
        join: 'Partecipa',
        leave: 'Esci',
        decline: 'Rifiuta',
        reject: 'Rifiuta',
        transferBalance: 'Trasferisci saldo',
        enterManually: 'Inseriscilo manualmente',
        message: 'Messaggio',
        leaveThread: 'Abbandona conversazione',
        you: 'Tu',
        me: 'io',
        youAfterPreposition: 'tu',
        your: 'il tuo',
        conciergeHelp: 'Contatta Concierge per assistenza.',
        youAppearToBeOffline: 'Sembra che tu sia offline.',
        thisFeatureRequiresInternet: 'Questa funzione richiede una connessione Internet attiva.',
        attachmentWillBeAvailableOnceBackOnline: 'L’allegato sarà disponibile quando tornerai online.',
        errorOccurredWhileTryingToPlayVideo: 'Si è verificato un errore durante il tentativo di riprodurre questo video.',
        areYouSure: 'Sei sicuro?',
        verify: 'Verifica',
        yesContinue: 'Sì, continua',
        websiteExample: 'es. https://www.expensify.com',
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `ad es. ${zipSampleFormat}` : ''),
        description: 'Descrizione',
        title: 'Titolo',
        assignee: 'Assegnatario',
        with: 'con',
        shareCode: 'Condividi codice',
        share: 'Condividi',
        per: 'for',
        mi: 'miglio',
        km: 'chilometro',
        milesAbbreviated: 'mi',
        kilometersAbbreviated: 'km',
        copied: 'Copiato!',
        someone: 'Qualcuno',
        total: 'Totale',
        edit: 'Modifica',
        letsDoThis: `Facciamolo!`,
        letsStart: `Iniziamo`,
        showMore: 'Mostra di più',
        showLess: 'Mostra meno',
        plusMore: ({count}: {count: number}) => `+${count} altri`,
        merchant: 'Esercente',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Google ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `Cerca ${merchant} su Google`,
        change: 'Modifica',
        category: 'Categoria',
        vendor: 'Fornitore',
        report: 'Report',
        billable: 'Fatturabile',
        nonBillable: 'Non fatturabile',
        tag: 'Etichetta',
        violations: 'Violazioni',
        receipt: 'Ricevuta',
        verified: 'Verificato',
        replace: 'Sostituisci',
        distance: 'Distanza',
        mile: 'miglio',
        miles: 'miglia',
        kilometer: 'chilometro',
        kilometers: 'chilometri',
        recent: 'Recenti',
        all: 'Tutto',
        am: 'AM',
        pm: 'PM',
        tbd: 'Da definire',
        selectCurrency: 'Seleziona una valuta',
        any: 'Qualsiasi',
        anyCurrency: 'Qualsiasi valuta',
        selectSymbolOrCurrency: 'Seleziona un simbolo o una valuta',
        card: 'Carta',
        mcc: 'MCC',
        categoryGLCode: 'Codice CO categoria',
        whyDoWeAskForThis: 'Perché lo chiediamo?',
        required: 'Obbligatorio',
        automatic: 'Automatico',
        showing: 'Mostrando',
        of: 'di',
        default: 'Predefinito',
        update: 'Aggiorna',
        member: 'Membro',
        auditor: 'Revisore',
        role: 'Ruolo',
        roleCannotBeChanged: (workflowsLinkPage: string) =>
            `Il ruolo non può essere modificato perché questo membro è un <a href="${workflowsLinkPage}">pagatore</a> in questo spazio di lavoro.`,
        currency: 'Valuta',
        groupCurrency: 'Valuta del gruppo',
        rate: 'Valuta',
        emptyLHN: {
            title: 'Fantastico! Sei in pari con tutto.',
            subtitleText1: 'Trova una chat usando la',
            subtitleText2: 'pulsante sopra oppure crea qualcosa utilizzando il',
            subtitleText3: 'pulsante qui sotto.',
            noUnreadChats: 'Nessuna chat non letta',
            noTodos: 'Nessuna attività da fare',
            caughtUp: 'Hai gestito tutto. Ben fatto!',
            seeAllChats: 'Vedi tutte le chat',
        },
        businessName: 'Nome azienda',
        clear: 'Pulisci',
        type: 'Tipo',
        reportName: 'Nome report',
        action: 'Azione',
        expenses: 'Spese',
        totalSpend: 'Spesa totale',
        tax: 'Imposta',
        shared: 'Condiviso',
        drafts: 'Bozze',
        draft: 'Bozza',
        finished: 'Completato',
        upgrade: 'Aggiorna',
        downgradeWorkspace: 'Declassa spazio di lavoro',
        companyID: 'ID azienda',
        userID: 'ID utente',
        tenantID: 'ID tenant',
        environmentName: 'Nome ambiente',
        clientID: 'ID client',
        clientSecret: 'Segreto client',
        disable: 'Disattiva',
        export: 'Esporta',
        initialValue: 'Valore iniziale',
        currentDate: 'Data odierna',
        value: 'Valore',
        downloadFailedTitle: 'Download non riuscito',
        downloadFailedDescription: 'Il tuo download non può essere completato. Riprova più tardi.',
        filterLogs: 'Filtra registri',
        network: 'Rete',
        reportID: 'ID report',
        longReportID: 'ID report dettagliato',
        withdrawalID: 'ID prelievo',
        transactionID: 'ID transazione',
        internationalReimbursementIDs: 'ID di rimborso internazionale',
        amountDebited: 'Importo addebitato',
        amountReimbursed: 'Importo rimborsato',
        withdrawalStatus: 'Stato del prelievo',
        paidStatus: 'Stato di pagamento',
        bankAccounts: 'Conti bancari',
        chooseFile: 'Scegli file',
        chooseFiles: 'Scegli file',
        dropTitle: 'Rilascia qui',
        dropMessage: 'Rilascia qui il file',
        ignore: 'Ignora',
        enabled: 'Abilitato',
        disabled: 'Disattivato',
        import: 'Importa',
        offlinePrompt: 'Non puoi eseguire questa azione in questo momento.',
        outstanding: 'In sospeso',
        chats: 'Chat',
        tasks: 'Attività',
        unread: 'Non letti',
        sent: 'Inviato',
        links: 'Link',
        day: 'giorno',
        days: 'giorni',
        rename: 'Rinomina',
        address: 'Indirizzo',
        dayAbbreviation: 'g',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: 's',
        skip: 'Salta',
        workEmail: 'Email di lavoro',
        destination: 'Destinazione',
        subrate: 'Tariffa secondaria',
        perDiem: 'Diaria',
        validate: 'Convalida',
        downloadReport: () => ({
            one: 'Scarica report',
            other: 'Scarica report',
        }),
        downloadReceipt: () => ({
            one: 'Scarica ricevuta',
            other: 'Scarica ricevute',
        }),
        downloadAsCSV: 'Scarica come CSV',
        submitViaPDF: 'Invia tramite PDF',
        print: 'Stampa',
        help: 'Aiuto',
        collapsed: 'Comprresso',
        expand: 'Espandi',
        expanded: 'Espanso',
        expenseReport: 'Nota spese',
        rateOutOfPolicy: 'Tariffa fuori dalla policy',
        leaveWorkspace: 'Esci dallo spazio di lavoro',
        leaveWorkspaceTitle: (workspaceName: string) => `Lasciare ${workspaceName}?`,
        leaveWorkspaceConfirmation: 'Se lasci questo spazio di lavoro, non potrai più inviarvi note spese.',
        leaveWorkspaceConfirmationAuditor: 'Se lasci questo spazio di lavoro, non potrai visualizzarne i report e le impostazioni.',
        leaveWorkspaceConfirmationAdmin: 'Se lasci questo spazio di lavoro, non potrai più gestirne le impostazioni.',
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) =>
            `Se lasci questo spazio di lavoro, verrai sostituito nel flusso di approvazione da ${workspaceOwner}, il proprietario dello spazio di lavoro.`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) =>
            `Se lasci questo spazio di lavoro, verrai sostituito come esportatore preferito con ${workspaceOwner}, il proprietario dello spazio di lavoro.`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) =>
            `Se lasci questo workspace, verrai sostituito come referente tecnico con ${workspaceOwner}, il proprietario del workspace.`,
        leaveWorkspaceReimburser:
            'Non puoi lasciare questo spazio di lavoro come rimborsatore. Imposta un nuovo rimborsatore in Spazi di lavoro > Effettua o monitora pagamenti, quindi riprova.',
        reimbursable: 'Rimborsabile',
        nonReimbursable: 'Non rimborsabile',
        editYourProfile: 'Modifica il tuo profilo',
        comments: 'Commenti',
        sharedIn: 'Condiviso in',
        unreported: 'Non rendicontato',
        invoice: 'Fattura',
        expense: 'Spesa',
        chat: 'Chat',
        task: 'Attività',
        trip: 'Viaggio',
        apply: 'Applica',
        status: 'Stato',
        on: 'Attivo',
        before: 'Prima',
        after: 'Dopo',
        range: 'Intervallo',
        reschedule: 'Ripianifica',
        general: 'Generale',
        workspacesTabTitle: 'Area di lavoro',
        headsUp: 'Attenzione!',
        submitTo: 'Invia a',
        forwardTo: 'Inoltra a',
        approvalLimit: 'Limite di approvazione',
        overLimitForwardTo: 'Inoltra se supera il limite',
        merge: 'Unisci',
        none: 'Nessuno',
        unstableInternetConnection: 'Connessione Internet instabile. Controlla la rete e riprova.',
        enableGlobalReimbursements: 'Abilita rimborsi globali',
        corpayPayModalTitle: 'Paga nota spese',
        corpayPayModalPrompt: 'Questa persona ha un conto bancario non in USD. Abilita i rimborsi globali per pagare la nota spese, o chiedi di aggiungere un conto bancario in USD.',
        purchaseAmount: "Importo dell'acquisto",
        convertedAmount: 'Importo convertito',
        originalAmount: 'Importo originale',
        frequency: 'Frequenza',
        link: 'Collega',
        pinned: 'In evidenza',
        read: 'Letta',
        copyToClipboard: 'Copia negli appunti',
        thisIsTakingLongerThanExpected: 'Sta impiegando più tempo del previsto...',
        domains: 'Domini',
        duplicate: 'Duplica',
        duplicated: 'Duplicato',
        duplicateExpense: 'Spesa duplicata',
        exchangeRate: 'Tasso di cambio',
        reimbursableTotal: 'Totale rimborsabile',
        nonReimbursableTotal: 'Totale non rimborsabile',
        opensInNewTab: 'Si apre in una nuova scheda',
        locked: 'Bloccato',
        month: 'Mese',
        week: 'Settimana',
        year: 'Anno',
        quarter: 'Trimestre',
        vacationDelegate: 'Delega ferie',
        expensifyLogo: 'Logo Expensify',
        concierge: {
            subtitle: 'Il tuo assistente AI personale',
            welcomeDescription: 'Concierge può rispondere a domande, aggiornare spese e altro ancora.',
            viewChatHistory: 'Mostra cronologia chat',
            hideChatHistory: 'Nascondi cronologia chat',
            askNewQuestion: 'Fai una nuova domanda',
            newChat: 'Nuova chat',
            composerPlaceholders: {
                spendLastMonth: 'Quanto ho speso il mese scorso?',
                topExpenses: 'Mostrami le mie spese più alte di questo mese',
                spendDrivers: 'Cosa ha determinato le mie spese lo scorso trimestre?',
                travelSpendChange: 'Come sono cambiate le mie spese di viaggio rispetto al mese scorso?',
                topSpender: 'Chi ha speso di più questo mese?',
                missingCategory: 'Quali spese non hanno una categoria?',
                awaitingApproval: 'Quali report sono in attesa della mia approvazione?',
                notReimbursed: 'Cosa non mi è ancora stato rimborsato?',
                unsubmitted: 'Quali delle mie spese non sono ancora state inviate?',
                leftToPay: 'Cosa resta da pagare questo mese?',
                createExpense: 'Crea una spesa di 30 $ per un pranzo',
                combineExpenses: 'Unisci tutte le mie spese aperte in un unico report',
                exportPdf: 'Esporta il mio ultimo report in PDF',
                exportCsv: 'Dammi un CSV delle mie spese superiori a 50 $',
            },
        },
        duplicateReport: 'Report duplicato',
        approver: 'Approvante',
        goToConcierge: 'Vai a Concierge',
        allSet: 'Tutto pronto!',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `inserire la cifra ${digitIndex} di ${totalDigits}`,
        copyOfReportName: (reportName: string) => `Copia di ${reportName}`,
        previousMonth: 'Mese precedente',
        nextMonth: 'Il prossimo mese',
        previousYear: 'Anno precedente',
        nextYear: "L'anno prossimo",
        avatar: 'Avatar',
        currentOfTotal: ({current, total}: {current: number; total: number}) => `${current} di ${total}`,
        editor: 'Editor',
        restrictions: 'Restrizioni',
        tryAgain: 'Riprova',
        tagGLCode: 'Tag codice GL',
        off: 'Disattivato',
        commuter: 'pendolare',
        noResultsFoundSubtitle: 'Nessun risultato. Prova a modificare i filtri o la ricerca',
        unableToDisplayChart: 'Impossibile visualizzare il grafico',
        webGLNotSupported: 'Il tuo browser non supporta WebGL. Abilitalo oppure passa a un altro browser.',
        webAssemblyNotSupported: 'WebAssembly non è disponibile nel tuo browser. Prova un altro browser per visualizzare i grafici.',
        chartFailedToLoad: 'Impossibile caricare il grafico. Aggiorna la pagina e riprova.',
        apiKey: 'Chiave API',
        exportsTo: 'Esporta in',
        shareReport: 'Condividi report',
        reportShared: 'Report condiviso',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} giorno`,
            other: (count: number) => `${formattedCount ?? count} giorni`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} ora`,
            other: (count: number) => `${formattedCount ?? count} ore`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} minuto`,
            other: (count: number) => `${formattedCount ?? count} minuti`,
        }),
        amount: 'Importo',
        submitter: 'Mittente',
        clearField: (fieldName: string) => `Cancella ${fieldName}`,
        merchants: 'Esercenti',
        spenders: 'Utenti che spendono',
        previousExpense: 'Spesa precedente',
        nextExpense: 'Spesa successiva',
        previousReport: 'Report precedente',
        nextReport: 'Report successivo',
    },
    socials: {
        podcast: 'Seguici su Podcast',
        twitter: 'Seguici su Twitter',
        instagram: 'Seguici su Instagram',
        facebook: 'Seguici su Facebook',
        linkedin: 'Seguici su LinkedIn',
    },
    concierge: {
        hasAnAnswer: 'Concierge ha una risposta!',
        collapseReasoning: 'Comprimi ragionamento',
        expandReasoning: 'Espandi ragionamento',
        enableNotifications: {prompt: 'Vuoi ricevere una notifica quando Concierge risponde?', cta: 'Notifica'},
        feedback: {prompt: 'È stato utile?', useful: 'Risposta utile', notUseful: 'Risposta non utile', thanks: 'Grazie per il tuo feedback!'},
    },
    supportalNoAccess: {
        title: 'Non così in fretta',
        descriptionWithCommand: (command?: string) =>
            `Non sei autorizzato a eseguire questa azione quando il supporto ha effettuato l’accesso (comando: ${command ?? ''}). Se ritieni che Success debba poter eseguire questa azione, avvia una conversazione in Slack.`,
    },
    lockedAccount: {
        title: 'Account bloccato',
        description: 'Non puoi completare questa azione perché questo account è stato bloccato. Contatta concierge@expensify.com per i prossimi passi.',
    },
    location: {
        useCurrent: 'Usa posizione attuale',
        notFound: 'Impossibile trovare la tua posizione. Riprova oppure inserisci un indirizzo manualmente.',
        permissionDenied: 'Sembra che tu abbia negato l’accesso alla tua posizione.',
        please: 'Per favore',
        allowPermission: 'consenti l’accesso alla posizione nelle impostazioni',
        tryAgain: 'e riprova.',
    },
    contact: {
        importContacts: 'Importa contatti',
        importContactsTitle: 'Importa i tuoi contatti',
        importContactsText: 'Importa i contatti dal tuo telefono così le persone preferite sono sempre a portata di tocco.',
        importContactsExplanation: 'così le tue persone preferite sono sempre a portata di tocco.',
        importContactsNativeText: 'Ancora un ultimo passaggio! Dacci il via libera per importare i tuoi contatti.',
    },
    anonymousReportFooter: {
        logoTagline: 'Partecipa alla discussione.',
    },
    attachmentPicker: {
        cameraPermissionRequired: 'Accesso alla fotocamera',
        expensifyDoesNotHaveAccessToCamera: 'Expensify non può scattare foto senza l’accesso alla fotocamera. Tocca impostazioni per aggiornare le autorizzazioni.',
        attachmentError: 'Errore allegato',
        errorWhileSelectingAttachment: 'Si è verificato un errore durante la selezione di un allegato. Riprova.',
        errorWhileSelectingCorruptedAttachment: 'Si è verificato un errore durante la selezione di un allegato danneggiato. Riprova con un altro file.',
        errorWhileConvertingImage: 'Non è stato possibile elaborare questa immagine. Riprova o carica la foto in un altro formato.',
        takePhoto: 'Scatta foto',
        retake: 'Ripeti',
        usePhoto: 'Usa foto',
        capturedPhotoPreview: 'Anteprima foto',
        photoTakenAnnouncement: 'Foto scattata. Scegli Ripeti o Usa foto.',
        chooseFromGallery: 'Scegli dalla galleria',
        chooseDocument: 'Scegli file',
        attachmentTooLarge: 'L’allegato è troppo grande',
        sizeExceeded: 'La dimensione dell’allegato supera il limite di 24 MB',
        sizeExceededWithLimit: (maxUploadSizeInMB: number) => `La dimensione dell'allegato supera il limite di ${maxUploadSizeInMB} MB`,
        attachmentTooSmall: 'L’allegato è troppo piccolo',
        sizeNotMet: "La dimensione dell'allegato deve essere maggiore di 240 byte",
        wrongFileType: 'Tipo di file non valido',
        notAllowedExtension: 'Questo tipo di file non è consentito. Prova con un tipo di file diverso.',
        folderNotAllowedMessage: 'Il caricamento di una cartella non è consentito. Prova con un file diverso.',
        protectedPDFNotSupported: 'I PDF protetti da password non sono supportati',
        attachmentImageResized: 'Questa immagine è stata ridimensionata per l’anteprima. Scarica per la risoluzione completa.',
        attachmentImageTooLarge: 'Questa immagine è troppo grande per essere visualizzata in anteprima prima del caricamento.',
        imageDimensionsTooLarge: "Le dimensioni dell'immagine sono troppo grandi per essere elaborate. Utilizza un'immagine più piccola.",
        tooManyFiles: (fileLimit: number) => `Puoi caricare al massimo ${fileLimit} file alla volta.`,
        fileAlreadyAdded: 'È già stato aggiunto un file con lo stesso nome.',
        sizeExceededWithValue: (maxUploadSizeInMB: number) => `I file superano ${maxUploadSizeInMB} MB. Riprova.`,
        someFilesCantBeUploaded: 'Impossibile caricare alcuni file',
        sizeLimitExceeded: (maxUploadSizeInMB: number) => `I file devono essere inferiori a ${maxUploadSizeInMB} MB. I file più grandi non verranno caricati.`,
        maxFileLimitExceeded: 'Puoi caricare fino a 30 ricevute alla volta. Le eventuali aggiuntive non verranno caricate.',
        unsupportedFileType: (fileType: string) => `I file ${fileType} non sono supportati. Verranno caricati solo i tipi di file supportati.`,
        learnMoreAboutSupportedFiles: 'Ulteriori informazioni sui formati supportati.',
        passwordProtected: 'I PDF protetti da password non sono supportati. Verranno caricati solo i file supportati.',
    },
    dropzone: {
        addAttachments: 'Aggiungi allegati',
        addReceipt: 'Aggiungi ricevuta',
        scanReceipts: 'Scansiona ricevute',
        replaceReceipt: 'Sostituisci ricevuta',
    },
    filePicker: {
        fileError: 'Errore file',
        errorWhileSelectingFile: 'Si è verificato un errore durante la selezione di un file. Riprova.',
    },
    connectionComplete: {
        title: 'Connessione completata',
        supportingText: 'Puoi chiudere questa finestra e tornare all’app Expensify.',
    },
    avatarCropModal: {
        title: 'Modifica foto',
        description: 'Trascina, ingrandisci e ruota la tua immagine come preferisci.',
    },
    composer: {
        noExtensionFoundForMimeType: 'Nessuna estensione trovata per il tipo MIME',
        problemGettingImageYouPasted: "Si è verificato un problema nel recuperare l'immagine che hai incollato",
        commentExceededMaxLength: (formattedMaxLength: string) => `La lunghezza massima del commento è di ${formattedMaxLength} caratteri.`,
        taskTitleExceededMaxLength: (formattedMaxLength: string) => `La lunghezza massima del titolo dell'attività è di ${formattedMaxLength} caratteri.`,
    },
    deeplinkWrapper: {
        launching: 'Avvio di Expensify',
        expired: 'La tua sessione è scaduta.',
        signIn: 'Accedi di nuovo.',
        notValid: 'Link non valido.',
        sessionMismatch: 'Il link che hai cliccato non è valido per la tua sessione attuale.',
        switchAccount: {
            title: 'Passare ad un altro account?',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) =>
                `Hai eseguito l’accesso come ${currentEmail}. Questa azione ti farà accedere come ${newEmail} invece.`,
            confirm: 'Cambia account',
            staySignedIn: 'Non cambiare account',
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: 'Verifica transazione',
            pleaseReview: 'Esamina questa transazione',
            requiresYourReview: 'Una transazione con Expensify Card richiede la tua revisione qui sotto.',
            transactionDetails: 'Dettagli transazione',
            deny: 'Nega',
            approve: 'Approva',
            denyTransaction: 'Rifiuta transazione',
            transactionDenied: 'Transazione rifiutata',
            transactionApproved: 'Transazione approvata!',
            areYouSureToDeny: 'Sei sicuro? La transazione verrà rifiutata se chiudi questa schermata.',
            youCanTryAgainAtMerchantOrReachOut:
                'Puoi riprovare presso l’esercente. Se non hai effettuato tu questa transazione, <concierge-link>contatta Concierge</concierge-link> per segnalare un possibile uso fraudolento.',
            youNeedToTryAgainAtMerchant: 'Questa transazione non è stata verificata, quindi l’abbiamo rifiutata. Dovrai riprovare direttamente presso l’esercente.',
            goBackToTheMerchant: 'Torna al sito dell’esercente per continuare la transazione.',
            attemptedTransaction: 'Transazione tentata',
            transactionFailed: 'Transazione non riuscita',
            transactionCouldNotBeCompleted: 'Impossibile completare la transazione. Riprova presso l’esercente.',
            transactionCouldNotBeCompletedReachOut:
                'La tua transazione non può essere completata. Se non hai tentato questa transazione, <concierge-link>contatta Concierge</concierge-link> per segnalare un possibile tentativo di frode.',
            reviewFailed: 'Revisione non riuscita',
            alreadyReviewedSubtitle:
                'Hai già verificato questa transazione. Controlla la tua <transaction-history-link>cronologia transazioni</transaction-history-link> oppure contatta <concierge-link>Concierge</concierge-link> per segnalare eventuali problemi.',
        },
        biometricsTest: {
            biometricsTest: 'Test biometrico',
            authenticationSuccessful: 'Autenticazione riuscita',
            successfullyAuthenticatedUsing: (authType?: string) => `Hai effettuato l’autenticazione con successo usando ${authType}.`,
            troubleshootBiometricsStatus: ({status}: {status?: string}) => `Dati biometrici (${status})`,
            yourAttemptWasUnsuccessful: 'Il tentativo di autenticazione non è andato a buon fine.',
            youCouldNotBeAuthenticated: 'Autenticazione non riuscita',
            areYouSureToReject: 'Sei sicuro? Il tentativo di autenticazione verrà rifiutato se chiudi questa schermata.',
            rejectAuthentication: 'Rifiuta autenticazione',
            test: 'Test',
            biometricsAuthentication: 'Autenticazione biometrica',
            authType: {
                unknown: 'Sconosciuto',
                none: 'Nessuno',
                credentials: 'Credenziali',
                biometrics: 'Biometria',
                faceId: 'Face ID',
                touchId: 'Touch ID',
                opticId: 'Optic ID',
                passkey: 'Passkey',
            },
            statusNeverRegistered: 'Mai registrato',
            statusNotRegistered: 'Non registrato',
            statusRegisteredThisDevice: 'Registrato',
            statusRegisteredOtherDevice: () => ({one: 'Un altro dispositivo registrato', other: 'Altri dispositivi registrati'}),
        },
        pleaseEnableInSystemSettings: {
            start: 'Abilita la verifica tramite volto/impronta digitale oppure imposta un codice di sblocco del dispositivo nel tuo',
            link: 'impostazioni di sistema',
            end: '.',
        },
        oops: 'Ops, qualcosa è andato storto',
        looksLikeYouRanOutOfTime: 'Sembra che il tempo sia scaduto! Riprova presso l’esercente.',
        youRanOutOfTime: 'Il tempo è scaduto',
        letsVerifyItsYou: 'Verifichiamo che sia tu',
        nowLetsAuthenticateYou: 'Ora procediamo con l’autenticazione...',
        letsAuthenticateYou: 'Autentichiamo la tua identità...',
        verifyYourself: {biometrics: 'Verificati con il volto o l’impronta digitale', passkeys: 'Verificati con una passkey'},
        enableQuickVerification: {
            biometrics: 'Attiva una verifica rapida e sicura utilizzando il volto o l’impronta digitale. Nessuna password o codice richiesto.',
            passkeys: 'Abilita una verifica rapida e sicura usando una passkey. Nessuna password o codice richiesto.',
        },
        revoke: {
            title: 'Volto/impronta digitale e passkey',
            explanation:
                'La verifica con volto/impronta digitale o passkey è abilitata su uno o più dispositivi. Revocare l’accesso richiederà un codice di sicurezza per la prossima verifica su quel dispositivo.',
            confirmationPrompt: 'Sei sicuro? Avrai bisogno di un codice di sicurezza per la prossima verifica su quel dispositivo.',
            cta: 'Revoca accesso',
            noDevices:
                'Non hai alcun dispositivo registrato per il riconoscimento facciale/impronta digitale o la verifica tramite passkey. Se ne registri qualcuno, potrai revocare qui tale accesso.',
            dismiss: 'Ricevuto',
            error: 'Richiesta non riuscita. Riprova più tardi.',
            revoke: 'Revoca',
            confirmationPromptAll: 'Sei sicuro? Ti servirà un codice di sicurezza per la prossima verifica su qualsiasi dispositivo.',
            ctaAll: 'Revoca tutto',
            thisDevice: 'Questo dispositivo',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['Uno', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: 'Un altro dispositivo',
                    other: `${displayCount} altri dispositivi`,
                };
            },
            confirmationPromptThisDevice: 'Sei sicuro? Avrai bisogno di un codice di sicurezza per la prossima verifica su questo dispositivo.',
            confirmationPromptMultiple: 'Sei sicuro? Ti servirà un codice di sicurezza per la prossima verifica su quei dispositivi.',
        },
        fraudReview: {
            doYouRecognizeTransaction: 'Riconosci questa transazione?',
            weDeclinedSuspiciousTransaction: 'Abbiamo rifiutato una transazione sospetta sulla tua Carta Expensify. Controlla i dettagli e facci sapere se la riconosci.',
            unrecognizedButton: 'No, non sono stato io',
            recognizedButton: 'Sì, la riconosco',
            tryAgain: 'Riprova',
            giveItAnotherTry: 'Fai un altro tentativo',
            thankYouForConfirming: "Grazie per aver confermato di aver effettuato la transazione. Riprova presso l'esercente.",
            ifYouCloseWeWillFreezeCard: 'Se chiudi questa schermata, dovremo bloccare la tua carta. Dovrai sbloccarla per poterla usare di nuovo.',
            frozenCard: 'Carta bloccata',
            yourCardHasBeenFrozen: 'La tua carta è stata bloccata',
            weFrozeYourCard:
                'Abbiamo bloccato la tua carta per evitare ulteriori addebiti. Contatta <concierge-link>Concierge</concierge-link> se temi che i dati della tua carta siano stati compromessi.',
        },
        unsupportedDevice: {
            unsupportedDevice: 'Dispositivo non supportato',
            pleaseDownloadMobileApp: `Questa azione non è supportata sul tuo dispositivo. Scarica l'app Expensify dall'<a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a> o da <a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Google Play Store</a> e riprova.`,
            pleaseUseWebApp: `Questa azione non è supportata sul tuo dispositivo. Utilizza l'<a href="${CONST.NEW_EXPENSIFY_URL}">app web Expensify</a> e riprova.`,
        },
        verificationFailed: 'Verifica non riuscita',
        setPin: {didNotShipCard: 'Non abbiamo spedito la tua carta. Riprova.'},
        revealPin: {couldNotReveal: 'Non siamo riusciti a mostrare il tuo PIN. Riprova.'},
        changePin: {didNotChange: 'Non abbiamo modificato il tuo PIN. Riprova.'},
        addToWallet: {
            failedHeader: 'Impossibile aggiungere la carta',
            failedTitle: 'Non siamo riusciti ad aggiungere la tua carta al tuo portafoglio',
            failedSubtitle: "Qualcosa è andato storto durante l'aggiunta della carta. Se è già nel tuo portafoglio, puoi usarla da lì.",
        },
        revealCardDetail: {couldNotReveal: 'Non siamo riusciti a mostrare i dettagli della tua carta. Riprova.'},
    },
    validateCodeModal: {
        successfulSignInTitle: Str.dedent(`
            Abracadabra,
            hai effettuato l'accesso!
        `),
        successfulSignInDescription: 'Torna alla scheda originale per continuare.',
        title: 'Ecco il tuo codice di sicurezza',
        description: Str.dedent(`
            Inserisci il codice dal dispositivo
            in cui è stato originariamente richiesto
        `),
        doNotShare: Str.dedent(`
            Non condividere il tuo codice con nessuno.
            Expensify non te lo chiederà mai!
        `),
        or: ', oppure',
        signInHere: 'accedi qui',
        expiredCodeTitle: 'Codice di sicurezza scaduto',
        expiredCodeDescription: 'Torna al dispositivo originale e richiedi un nuovo codice',
        successfulNewCodeRequest: 'Codice richiesto. Controlla il tuo dispositivo.',
        tfaRequiredTitle: Str.dedent(`
            Autenticazione a due fattori
            obbligatoria
        `),
        tfaRequiredDescription: Str.dedent(`
            Inserisci il codice di autenticazione a due fattori nel dispositivo da cui stai tentando di accedere.
        `),
        requestOneHere: 'richiedine una qui.',
    },
    moneyRequestConfirmationList: {
        paidBy: 'Pagato da',
        whatsItFor: 'A cosa serve?',
    },
    selectionList: {
        nameEmailOrPhoneNumber: 'Nome, email o numero di telefono',
        findMember: 'Trova un membro',
        searchForSomeone: 'Cerca qualcuno',
        userSelected: (username: string) => `${username} selezionato`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: 'Invia una spesa, invita il tuo team',
            subtitleText: 'Vuoi che anche il tuo team usi Expensify? Invia loro una spesa e noi ci occuperemo del resto.',
        },
    },
    videoChatButtonAndMenu: {
        tooltip: 'Prenota una chiamata',
    },
    hello: 'Ciao',
    phoneCountryCode: '1',
    welcomeText: {
        getStarted: 'Inizia qui sotto.',
        anotherLoginPageIsOpen: 'Un’altra pagina di accesso è aperta.',
        anotherLoginPageIsOpenExplanation: 'Hai aperto la pagina di accesso in una scheda separata. Accedi da quella scheda.',
        welcome: 'Benvenuto!',
        welcomeWithoutExclamation: 'Benvenuto',
        phrase2: 'I soldi parlano. E ora che chat e pagamenti sono in un unico posto, è anche facile.',
        phrase3: 'I tuoi rimborsi arrivano veloci quanto riesci a farti capire.',
        enterPassword: 'Inserisci la tua password',
        welcomeNewFace: (login: string) => `${login}, è sempre un piacere vedere un volto nuovo da queste parti!`,
        welcomeEnterSecurityCode: (login: string) => `Inserisci il codice di sicurezza inviato a ${login}. Dovrebbe arrivare entro uno o due minuti.`,
    },
    login: {
        hero: {
            header: 'Viaggi e spese, alla velocità della chat',
            body: 'Benvenuto nella nuova generazione di Expensify, dove viaggi e spese diventano più veloci grazie a una chat contestuale in tempo reale.',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: 'Continua ad accedere con single sign-on:',
        orContinueWithSecurityCode: 'Puoi anche accedere con un codice di sicurezza',
        useSingleSignOn: 'Usa l’accesso Single Sign-On',
        useSecurityCode: 'Usa codice di sicurezza',
        launching: 'Avvio in corso...',
        oneMoment: 'Un momento mentre ti reindirizziamo al portale single sign-on della tua azienda.',
    },
    reportActionCompose: {
        dropToUpload: 'Rilascia per caricare',
        sendAttachment: 'Invia allegato',
        addAttachment: 'Aggiungi allegato',
        writeSomething: 'Scrivi qualcosa...',
        blockedFromConcierge: 'Comunicazione bloccata',
        fileUploadFailed: 'Caricamento non riuscito. File non supportato.',
        localTime: (user: string, time: string) => `Sono le ${time} per ${user}`,
        edited: '(modificato)',
        emoji: 'Emoji',
        collapse: 'Comprimi',
        expand: 'Espandi',
        askConciergeToUpdate: 'Prova con "Aggiorna una spesa"...',
        askConciergeToCorrect: 'Prova con "Correggi una spesa"...',
        askConciergeForHelp: 'Chiedi aiuto a Concierge AI...',
    },
    reportActionContextMenu: {
        copyMessage: 'Copia messaggio',
        copied: 'Copiato!',
        copyLink: 'Copia link',
        copyURLToClipboard: 'Copia URL negli appunti',
        copyEmailToClipboard: 'Copia email negli appunti',
        markAsUnread: 'Segna come non letto',
        markAsRead: 'Segna come letto',
        editAction: (action: OnyxInputOrEntry<ReportAction>) => `Modifica ${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? 'spesa' : 'commento'}`,
        deleteAction: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'commento';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Elimina ${type}`;
        },
        deleteConfirmation: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'commento';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Sei sicuro di voler eliminare questo/questa ${type}?${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? ' Tutte le spese in questo report risulteranno non rendicontate.' : ''}`;
        },
        onlyVisible: 'Visibile solo a',
        explain: 'Spiega',
        explainMessage: 'Per favore spiegamelo.',
        replyInThread: 'Rispondi nel thread',
        joinThread: 'Partecipa al thread',
        leaveThread: 'Abbandona conversazione',
        copyOnyxData: 'Copia dati Onyx',
        viewAgentZeroTrace: 'Visualizza traccia AgentZero',
        flagAsOffensive: 'Segnala come offensivo',
        menu: 'Menu',
    },
    emojiReactions: {
        addReactionTooltip: 'Aggiungi reazione',
        reactedWith: 'ha reagito con',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName: string, reportDetailsLink: string) =>
            `Ti sei perso la festa in <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>, non c’è niente da vedere qui.`,
        beginningOfChatHistoryDomainRoom: (domainRoom: string) =>
            `Questa chat include tutti i membri di Expensify sul dominio <strong>${domainRoom}</strong>. Usala per parlare con i colleghi, condividere suggerimenti e fare domande.`,
        beginningOfChatHistoryAdminRoom: (workspaceName: string) =>
            `Questa chat è con l’amministratore di <strong>${workspaceName}</strong>. Usala per parlare della configurazione dello spazio di lavoro e altro ancora.`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName: string) => `Questa chat è con tutti in <strong>${workspaceName}</strong>. Usala per gli annunci più importanti.`,
        beginningOfChatHistoryUserRoom: (reportName: string, reportDetailsLink: string) =>
            `Questa chat è per tutto ciò che riguarda <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>.`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer: string, invoiceReceiver: string) =>
            `Questa chat è per le fatture tra <strong>${invoicePayer}</strong> e <strong>${invoiceReceiver}</strong>. Usa il pulsante + per inviare una fattura.`,
        beginningOfChatHistory: (users: string) => `Questa chat è con ${users}.`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName: string, submitterDisplayName: string) =>
            `Qui è dove <strong>${submitterDisplayName}</strong> invierà le spese a <strong>${workspaceName}</strong>. Usa semplicemente il pulsante +.`,
        beginningOfChatHistoryPolicyExpenseChatTrack: 'Qui è dove terrai traccia delle spese',
        beginningOfChatHistorySelfDM: 'Questo è il tuo spazio personale. Usalo per note, attività, bozze e promemoria.',
        beginningOfChatHistorySystemDM: 'Benvenuto/a! Procediamo con la configurazione.',
        chatWithAccountManager: 'Chatta qui con il tuo account manager',
        askMeAnything: 'Chiedimi qualsiasi cosa!',
        sayHello: 'Di’ ciao!',
        yourSpace: 'Il tuo spazio',
        welcomeToRoom: (roomName: string) => `Benvenuto in ${roomName}!`,
        usePlusButton: (additionalText: string) => `Usa il pulsante + per ${additionalText} una spesa.`,
        askConcierge: 'Concierge può rispondere alle domande, aggiornare le spese e altro ancora.',
        conciergeSupport: 'Il tuo agente IA personale',
        create: 'crea',
        iouTypes: {
            pay: 'paga',
            split: 'dividi',
            submit: 'invia',
            track: 'tieni traccia',
            invoice: 'fattura',
        },
    },
    adminOnlyCanPost: 'Solo gli amministratori possono inviare messaggi in questa stanza.',
    readOnlyConversation: 'Questa conversazione è di sola lettura.',
    reportAction: {
        asCopilot: 'come copilota per',
        assistedBy: (agentName: string) => `assistito da ${agentName}`,
        humanSupportAgent: 'un agente di supporto umano',
        harvestCreatedExpenseReport: (reportUrl: string, reportName: string) =>
            `ha creato questo report per raccogliere tutte le spese da <a href="${reportUrl}">${reportName}</a> che non potevano essere inviate con la frequenza scelta`,
        createdReportForUnapprovedTransactions: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `ha creato questo rendiconto per tutte le spese in sospeso dal rendiconto eliminato n. ${reportID}`
                : `ha creato questo report per tutte le spese in sospeso da <a href="${reportUrl}">${reportName}</a>`,
        createdReportForPartialApproval: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `ha creato questo report per le spese ancora da esaminare del report eliminato n. ${reportID}`
                : `ha creato questo report per le spese ancora da esaminare di <a href="${reportUrl}">${reportName}</a>`,
    },
    mentionSuggestions: {
        hereAlternateText: 'Notifica tutti in questa conversazione',
    },
    newMessages: 'Nuovi messaggi',
    latestMessages: 'Messaggi recenti',
    youHaveBeenBanned: 'Nota: Sei stato/a bannato/a dalla chat in questo canale.',
    reportTypingIndicator: {
        isTyping: 'sta scrivendo...',
        areTyping: 'sta scrivendo...',
        multipleMembers: 'Più membri',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: 'Questa chat room è stata archiviata.',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}: {displayName: string}) => `Questa chat non è più attiva perché ${displayName} ha chiuso il proprio account.`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}: {displayName: string; oldDisplayName: string}) =>
            `Questa chat non è più attiva perché ${oldDisplayName} ha unito il proprio account con quello di ${displayName}.`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}: {displayName: string; policyName: string; shouldUseYou?: boolean}) =>
            shouldUseYou
                ? `Questa chat non è più attiva perché <strong>tu</strong> non fai più parte dello spazio di lavoro ${policyName}.`
                : `Questa chat non è più attiva perché ${displayName} non fa più parte dello spazio di lavoro ${policyName}.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}: {policyName: string}) => `Questa chat non è più attiva perché ${policyName} non è più uno spazio di lavoro attivo.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}: {policyName: string}) => `Questa chat non è più attiva perché ${policyName} è uno spazio di lavoro archiviato.`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}: {policyName: string}) =>
            `Questa chat non è più attiva perché ${policyName} non è più uno spazio di lavoro attivo.`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: 'Questa prenotazione è archiviata.',
    },
    writeCapabilityPage: {
        label: 'Chi può pubblicare',
        writeCapability: {
            all: 'Tutti i membri',
            admins: 'Solo amministratori',
        },
    },
    supportalSwitcher: {
        title: 'Supportal in un altro account',
        navigationLabel: 'Supportal',
        emailLabel: 'Indirizzo email',
        reasonLabel: 'Motivo accesso assistenza',
        reasonHint: 'Nessun ticket recente trovato per questo account.',
        login: 'Accedi',
    },
    sidebarScreen: {
        buttonFind: 'Trova qualcosa...',
        buttonMySettings: 'Le mie impostazioni',
        fabNewChat: 'Avvia chat',
        fabScanReceiptExplained: 'Scansiona ricevuta',
        chatPinned: 'Chat fissata',
        draftedMessage: 'Bozza di messaggio',
        listOfChatMessages: 'Elenco dei messaggi della chat',
        listOfChats: 'Elenco chat',
        saveTheWorld: 'Salva il mondo',
        tooltip: 'Inizia qui!',
    },
    homePage: {
        toDos: 'Attività da fare',
        timeSensitiveSection: {
            title: 'Sensibile al tempo',
            addShippingAddress: {title: 'Ci serve il tuo indirizzo di spedizione', subtitle: 'Fornisci un indirizzo per ricevere la tua Carta Expensify.', cta: 'Aggiungi'},
            addPaymentCard: {title: 'Aggiungi una carta di pagamento per continuare a usare Expensify', subtitle: 'Account > Abbonamento', cta: 'Aggiungi'},
            addBankAccount: {title: 'Aggiungi un conto bancario per ricevere il rimborso'},
            addDepositAccount: {title: 'Aggiungi un conto bancario per ricevere pagamenti'},
            activateCard: {title: 'Attiva la tua Carta Expensify', subtitle: 'Convalida la tua carta e inizia a spendere.', cta: 'Attiva'},
            confirmDigitalWalletAddition: {
                subtitle: 'Carta Expensify',
            },
            reviewCardFraud: {
                title: 'Esamina una possibile frode sulla tua Carta Expensify',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `Verifica ${amount} di potenziale frode presso ${merchant}`,
                subtitle: 'Carta Expensify',
                cta: 'Rivedi',
            },
            ctaFix: 'Correggi',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `Correggi la connessione della carta aziendale ${feedName}` : 'Correggi connessione carta aziendale'),
                defaultSubtitle: 'Area di lavoro',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Carte aziendali`,
            },
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `Correggi connessione ${integrationName}`,
                defaultSubtitle: 'Area di lavoro',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Contabilità`,
            },
            fixPersonalCardConnection: {
                title: ({cardName}: {cardName?: string}) => (cardName ? `Correggi la connessione della carta personale ${cardName}` : 'Correggi connessione carta personale'),
                subtitle: 'Portafoglio',
            },
            addHomeAddress: {title: 'Aggiungi il tuo indirizzo di casa per il tracciamento delle distanze', subtitle: 'Account', cta: 'Aggiungi'},
            fixFailedBilling: {title: 'Non abbiamo potuto addebitare la carta salvata nel profilo', subtitle: 'Abbonamento'},
            unlockBankAccount: {
                workspaceTitle: 'Il conto bancario della tua azienda è stato bloccato',
                personalTitle: 'Il tuo conto bancario è stato bloccato',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: 'Portafoglio',
            },
            addVirtualCardPersonalDetails: {title: 'Aggiungi i tuoi dati per visualizzare e iniziare a usare la tua Carta Expensify.', subtitle: 'Carta Expensify', cta: 'Aggiungi'},
            enterSignerInfo: {title: 'Informazioni del firmatario necessarie', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Conto bancario ${bankAccountLastFour}`},
            payOverdueInvoice: {
                cta: 'Rivedi',
                dueSoonTitle: ({date}: {date: string}) => `Paga la tua fattura entro il ${date} per evitare l’interruzione del servizio`,
                overdueTitle: 'Il tuo pagamento è in ritardo, ti preghiamo di saldare la fattura',
            },
            renewSubscription: {
                title: 'Attiva il rinnovo automatico per mantenere il tuo prezzo attuale',
                subtitle: ({date}: {date: string}) => `L’abbonamento termina il ${date}`,
                cta: 'Gestisci',
            },
            emailDeliveryFailure: {title: 'Non possiamo inviarti notifiche via email', subtitle: 'Account'},
            upgradeNetSuiteConnection: {title: 'Aggiorna la connessione a NetSuite'},
            verifyWiseBankAccount: {
                title: 'Verifica il conto bancario',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Conto bancario che termina con ${bankAccountLastFour}`,
                directDebitTitle: 'Autorizza addebito diretto',
            },
        },
        forYouSection: {
            submit: ({count}: {count: number}) => ({
                one: 'Invia 1 report',
                other: `Invia ${count} report`,
            }),
            approve: ({count}: {count: number}) => ({
                one: 'Approva 1 report',
                other: `Approva ${count} report`,
            }),
            pay: ({count}: {count: number}) => ({
                one: 'Paga 1 report',
                other: `Paga ${count} report`,
            }),
            export: ({count}: {count: number}) => ({
                one: 'Esporta 1 report',
                other: `Esporta ${count} report`,
            }),
            begin: 'Inizia',
            emptyStateMessages: {
                thumbsUpStarsTitle: 'Hai finito!',
                thumbsUpStarsDescription: 'Pollice in su per te, resta in attesa di altre attività.',
                smallRocketTitle: 'Tutto a posto',
                smallRocketDescription: 'Le prossime attività da fare verranno visualizzate qui.',
                cowboyHatTitle: 'Hai finito!',
                cowboyHatDescription: 'Tutte le attività sono sotto controllo, tieni d’occhio le prossime.',
                trophy1Title: 'Niente da mostrare',
                trophy1Description: 'Ce l’hai fatta! Tieni d’occhio le prossime cose da fare.',
                palmTreeTitle: 'Tutto a posto',
                palmTreeDescription: 'È il momento di rilassarsi, ma resta in attesa di future attività.',
                fishbowlBlueTitle: 'Hai finito!',
                fishbowlBlueDescription: 'Le future attività appariranno qui.',
                targetTitle: 'Tutto a posto',
                targetDescription: 'Ottimo, resti sulla giusta rotta. Ricontrolla per altre attività!',
                chairTitle: 'Niente da mostrare',
                chairDescription: 'Vai a rilassarti, elencheremo le prossime cose da fare qui.',
                broomTitle: 'Hai finito!',
                broomDescription: 'Le attività sono a posto, ma resta in attesa di altre cose da fare.',
                houseTitle: 'Tutto a posto',
                houseDescription: 'Questa è la tua base per le prossime cose da fare.',
                conciergeBotTitle: 'Niente da mostrare',
                conciergeBotDescription: 'Beep boop beep boop, ricontrolla per altre attività!',
                checkboxTextTitle: 'Tutto a posto',
                checkboxTextDescription: 'Spunta qui le tue prossime cose da fare.',
                flashTitle: 'Hai finito!',
                flashDescription: 'Qui mostreremo le tue future attività.',
                sunglassesTitle: 'Niente da mostrare',
                sunglassesDescription: 'È il momento di rilassarti, ma resta in attesa di ciò che arriva!',
                f1FlagsTitle: 'Tutto a posto',
                f1FlagsDescription: 'Hai completato tutte le attività in sospeso.',
            },
            reviewExpenses: ({count}: {count: number}) => ({
                one: 'Esamina 1 spesa',
                other: `Esamina ${count} spese`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: 'Esamina 1 richiesta di amministratore del dominio',
                other: `Esamina ${count} richieste di amministratore del dominio`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: 'Approva 1 richiesta di unione account',
                other: `Approva ${count} richieste di unione dell’account`,
            }),
            reportSubmitted: 'Report inviato',
            reportApproved: 'Report approvato',
            reportPaid: 'Report pagato',
            reportExported: 'Report esportato',
            allDone: 'Tutto fatto!',
            allReportsSubmitted: 'Hai completato tutte le tue attività di invio. Ottimo lavoro.',
            allReportsApproved: 'Hai completato tutte le tue attività di approvazione. Ottimo lavoro.',
            allReportsPaid: 'Hai completato tutte le tue attività di pagamento. Ottimo lavoro.',
            allReportsExported: 'Hai completato tutte le tue attività di esportazione. Ottimo lavoro.',
            reportMarkedAsDone: 'Report contrassegnato come completato',
            allReportsMarkedAsDone: 'Hai contrassegnato tutti i tuoi report come completati, bel lavoro.',
        },
        upcomingTravel: 'Prossimi viaggi',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `Volo per ${destination}`,
            trainTo: ({destination}: {destination: string}) => `Treno per ${destination}`,
            hotelIn: ({destination}: {destination: string}) => `Hotel a ${destination}`,
            carRentalIn: ({destination}: {destination: string}) => `Noleggio auto a ${destination}`,
            inOneWeek: 'Tra 1 settimana',
            inDays: () => ({one: 'Tra 1 giorno', other: (count: number) => `Tra ${count} giorni`}),
            today: 'Oggi',
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: `Prova gratuita: 1 giorno rimanenti!`,
                other: `Prova gratuita: ${count} giorni rimanenti!`,
            }),
            offer50Body: 'Ottieni il 50% di sconto sul tuo primo anno',
            offer25Body: 'Ottieni il 25% di sconto sul tuo primo anno',
            addCardBody: 'Aggiungi una carta di pagamento',
            ctaClaim: 'Richiesta',
            ctaAdd: 'Aggiungi carta',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `Tempo rimanente: ${formattedTime}`,
            timeRemainingDays: () => ({
                one: 'Tempo rimanente: 1 giorno',
                other: (pluralCount: number) => `Tempo rimanente: ${pluralCount} giorni`,
            }),
        },
        gettingStartedSection: {
            title: 'Per iniziare',
            createWorkspace: 'Crea uno spazio di lavoro',
            connectAccounting: ({integrationName}: {integrationName: string}) => `Connetti a ${integrationName}`,
            connectAccountingDefault: 'Connetti alla contabilità',
            customizeCategories: 'Personalizza le categorie contabili',
            linkCompanyCards: 'Collega carte aziendali',
            issueExpensifyCards: 'Emetti carte Expensify',
            issueExpensifyCardsSubtitle: 'Personalizza i controlli e semplifica le spese',
            setupRules: 'Configura le regole di spesa',
            inviteAccountant: 'Invita il tuo commercialista',
            customizeSpendCategories: 'Personalizza le categorie di spesa',
            customizeSpendCategoriesSubText: 'Organizza e classifica le spese',
            customizeExpenseCategories: 'Personalizza le tue categorie di spesa',
            customizeExpenseCategoriesSubText: 'Aggiungi le categorie della tua azienda per codificare le tue spese',
            linkPersonalCard: 'Collega carta personale',
            linkPersonalCardSubText: 'Importa le spese automaticamente',
            configureApprovals: 'Configura il flusso di approvazione',
            begin: 'Inizia',
            done: 'Fatto',
            createWorkspaceSubText: 'Spazio di lavoro pronto per la configurazione',
            connectAccountingSubText: 'Sincronizza il tuo piano dei conti e altro ancora',
            customizeCategoriesSubText: 'Aggiungi il tuo piano dei conti',
            inviteAccountantSubText: 'Accelera la contabilità di fine mese',
            linkCompanyCardsSubText: 'Importa le spese automaticamente',
            setupRulesSubText: 'Richiedi ricevute, segnala spese elevate e altro ancora',
            needHelp: 'Hai bisogno di aiuto?',
            talkToConcierge: 'Parla con Concierge',
            talkToAccountExecutive: 'Parla con il tuo account executive',
            forGuidedSetup: 'per la configurazione guidata.',
            configureApprovalsSubText: 'Definisci le approvazioni dei report',
            setupTravel: 'Configura viaggi',
            setupTravelSubText: 'Configura regole specifiche per i viaggi',
            addFirstReceipt: 'Aggiungi la tua prima ricevuta',
            addFirstReceiptSubText: 'Scansiona o inserisci manualmente una ricevuta',
            addName: 'Aggiungi il tuo nome',
            addNameSubText: 'Aiuta i tuoi colleghi a riconoscerti in Expensify.',
            downloadApp: 'Scarica l’app',
            downloadAppSubText: 'Scansiona ricevute, invia note spese e approva report ovunque ti trovi.',
        },
        yourSpend: {
            title: 'Le tue spese',
            awaitingApproval: 'In attesa di approvazione',
            repaidLast30Days: 'Rimborsato ultimi 30 giorni',
        },
        seeMore: ({count}: {count: number}) => `Vedi altri ${count}`,
        recentlyAddedSection: {
            title: 'Aggiunti di recente',
            viewAll: 'Visualizza tutte le spese',
            emptyStateTitle: 'Nessuna spesa recente',
            emptyStateMessage: 'Creane una o trascina qui una ricevuta',
        },
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `Buongiorno, ${name}.` : 'Buongiorno.'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `Buon pomeriggio, ${name}.` : 'Buon pomeriggio.'),
            goodEvening: ({name}: {name?: string}) => (name ? `Buonasera, ${name}.` : 'Buona sera.'),
            inputPlaceholder: 'Chiedi a Concierge di analizzare le tue spese o chiedi supporto',
            inputPlaceholderMobile: 'Chiedi qualsiasi cosa a Concierge',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount: string) => `${amount} per spesa`,
            flaggedExpenses: ({formattedCount}) => ({one: `Su ${formattedCount} spesa`, other: `Su ${formattedCount} spese`}),
            violationCount: ({formattedCount}) => ({one: `${formattedCount} violazione`, other: `${formattedCount} violazioni`}),
            timeToSubmit: (time) => `${time} per inviare`,
            timeToApprove: (time) => `${time} per approvare`,
            timeToPay: (time) => `${time} per pagare`,
            vsPreviousPeriod: (change) => `${change} rispetto al periodo precedente`,
        },
        tagLevel: (level: string) => `Livello tag ${level}`,
        tagLevelLabel: 'Livello tag',
        parent: 'Genitore',
        shareOfTotal: 'Quota del totale (%)',
        viewOnSpend: 'Visualizza in Spese',
        emptyState: {title: 'Niente da mostrare', subtitle: 'Prova a modificare i criteri qui sopra'},
        noExpensesState: {title: 'Scopri dove va il tuo denaro', subtitle: 'Una volta che avrai delle spese, troverai tendenze di spesa, principali esercenti e altro ancora.'},
        compare: {
            label: 'Confronta',
            previousPeriod: 'Periodo precedente',
            average: 'Media',
            dayLabel: (day?: number) => (day === undefined ? 'Giorno' : `Giorno ${day}`),
            weekLabel: (week?: number) => (week === undefined ? 'Settimana' : `Settimana ${week}`),
            monthLabel: (month?: number) => (month === undefined ? 'Mese' : `Mese ${month}`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? 'Trimestre' : `Trimestre ${quarter}`),
            yearLabel: (year?: number) => (year === undefined ? 'Anno' : `Anno ${year}`),
            increase: (percentage: string) => `In aumento del ${percentage}`,
            decrease: (percentage: string) => `In calo del ${percentage}`,
            dailyAverage: 'Media giornaliera',
            weeklyAverage: 'Media settimanale',
            monthlyAverage: 'Media mensile',
            quarterlyAverage: 'Media trimestrale',
            yearlyAverage: 'Media annuale',
            allSpenderAverage: 'Media per tuttə lə spender',
            allMerchantAverage: 'Media tutti gli esercenti',
            allCategoryAverage: 'Media di tutte le categorie',
            tagAverage: 'Media tag',
            averageValue: (amount: string) => `${amount} in media`,
            allViolationAverage: 'Media di tutte le violazioni',
            noChange: 'Nessuna modifica',
            percentChange: '% variazione',
            allApproverAverage: 'Media di tutti gli approvatori',
            allPayerAverage: 'Media di tutti i pagatori',
            allStageAverage: 'Media di tutte le fasi',
            dailyAverageValue: (amount: string) => `Media giornaliera di ${amount}`,
            weeklyAverageValue: (amount: string) => `${amount} media settimanale`,
            monthlyAverageValue: (amount: string) => `${amount} media mensile`,
            quarterlyAverageValue: (amount: string) => `media trimestrale di ${amount}`,
            yearlyAverageValue: (amount: string) => `media annua di ${amount}`,
            versusPreviousPeriod: (date: string) => `${date} vs periodo precedente`,
            versusAverage: (date: string) => `${date} vs media`,
        },
        compliance: 'Conformità',
        runningTotal: 'Totale progressivo',
        futureExpensesNotShown: (amount: string) => `Non mostrato: ${amount} in spese future.`,
        violationsTrackedFrom: (date: string) => `Le violazioni vengono tracciate a partire dal ${date}.`,
        upsellState: {
            title: 'Passa a Control per maggiori informazioni',
            subtitle: 'Tieni traccia delle tendenze di conformità alla policy spese e segnala i recidivi.',
            button: 'Passa a Control',
        },
        explain: 'Spiega',
        explainChartPrompt: (chartTitle: string) => `Spiega i dati in ${chartTitle}.`,
        violationsOverTime: 'Violazioni nel tempo',
        topViolations: 'Violazioni principali',
        violationsBySubmitter: 'Violazioni da parte di chi invia',
        violationsByApprover: "Violazioni da parte dell'approvatore",
        viewDetails: 'Vedi dettagli',
        viewAll: 'Vedi tutto',
        topExpenses: 'Spese principali',
        efficiency: 'Efficienza',
        workflowEfficiency: 'Efficienza del flusso di lavoro',
        averageProcessingTime: 'Tempo medio di elaborazione',
        longestToSubmit: 'Più lungo per l’invio',
        slowestToApprove: 'I più lenti ad approvare',
        mostTimeToPay: 'Tempo massimo per pagare',
        share: 'Quota%',
        averageDays: 'Giorni medi',
        summary: {
            shareOfDay: (percentage: string) => `${percentage} della spesa del giorno`,
            shareOfWeek: (percentage: string) => `${percentage} della spesa della settimana`,
            shareOfMonth: (percentage: string) => `${percentage} della spesa del mese`,
            shareOfQuarter: (percentage: string) => `${percentage} della spesa del trimestre`,
            shareOfYear: (percentage: string) => `${percentage} della spesa dell'anno`,
            averageDay: 'Giornata media',
            averageWeek: 'Settimana media',
            averageMonth: 'Mese medio',
            averageQuarter: 'Trimestre medio',
            inLine: 'In linea',
            withAverage: 'con la media',
            aboveAverage: 'sopra la media',
            belowAverage: 'sotto la media',
            farAbove: 'Molto sopra',
            farBelow: 'Molto sotto',
            average: 'la media',
            flaggedExpenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
                one: (count: number) => `${formattedCount ?? count} spesa segnalata`,
                other: (count: number) => `${formattedCount ?? count} spese segnalate`,
            }),
            violationRate: (percentage: string) => `tasso di violazione del ${percentage}`,
        },
        generatingAIInsights: 'Generazione di approfondimenti IA in corso...',
        generatingAIInsightsSubtitle: 'Non dovrebbe volerci più di un minuto',
        readingChart: (chartTitle: string) => `Lettura di ${chartTitle}`,
        comparingWithYourAverage: 'Confronto con la tua media',
        lookingForAnythingUnusual: 'Ricerca di eventuali anomalie',
        writingYourInsights: 'Scrivere le tue idee',
        violationStage: {
            label: 'Violazioni di',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: 'Mittenti',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: 'Approvatori',
            chartTitle: (title: string, stage: string) => `${title} (${stage})`,
        },
        explainChart: (chartTitle: string) => `Spiega ${chartTitle}`,
        moreForChart: (chartTitle: string) => `Altre opzioni per ${chartTitle}`,
        recentHistory: {
            title: 'Cronologia recente',
            dayAverageFor: (count: number, item: string) => `Media di ${count} giorni per ${item}`,
            weekAverageFor: (count: number, item: string) => `Media di ${count} settimane per ${item}`,
            monthAverageFor: (count: number, item: string) => `Media di ${count} mesi per ${item}`,
            quarterAverageFor: (count: number, item: string) => `Media di ${count} trimestri per ${item}`,
        },
        flaggedExpenses: 'Spese contrassegnate',
        noFlaggedExpensesInRange: 'Nessuna spesa contrassegnata in questo intervallo',
        biggestChanges: 'Cambiamenti principali',
        noSpenderData: 'Nessun dato sugli utenti che spendono per questo periodo.',
        chartEmptyState: {
            noExpenses: 'Nessuna spesa',
            noTaggedExpenses: 'Nessuna spesa con tag',
            noSubmittedReports: 'Nessun rapporto inviato',
            noApprovedReports: 'Nessun report approvato',
            noPaidReports: 'Nessun report a pagamento',
            noViolations: 'Nessuna violazione',
            noApprovedViolations: 'Nessuna violazione approvata',
            tryDifferentDateOrWorkspace: 'Prova con un’altra data o un altro workspace.',
            tryDifferentDate: 'Prova una data diversa.',
            noExpensesBrokeRule: 'Nessuna spesa ha infranto una regola.',
            noApprovedExpensesBrokeRule: 'Nessuno ha approvato spese che violavano una regola.',
        },
        exclude: {
            title: 'Escludi',
            titleWithCount: (count: number) => `Escludi (${count})`,
            subtitle: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Scegli i titolari di spesa da escludere. I totali negli altri grafici non cambiano.',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Scegli i fornitori da escludere. I totali sugli altri grafici non cambiano.',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Scegli le categorie da escludere. I totali sugli altri grafici non cambiano.',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Scegli i tag da escludere. I totali sugli altri grafici non cambiano.',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Scegli i richiedenti da escludere. I totali sugli altri grafici non cambiano.',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Scegli gli approvatori da escludere. I totali sugli altri grafici non cambiano.',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Scegli i pagatori da escludere. I totali sugli altri grafici non cambiano.',
            },
            excluding: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: ({count}: {count: number}) => ({one: '1 utente di spesa escluso', other: `${count} utenti di spesa esclusi`}),
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: ({count}: {count: number}) => ({one: '1 esercente escluso', other: `${count} esercenti esclusi`}),
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: ({count}: {count: number}) => ({one: '1 categoria esclusa', other: `${count} categorie escluse`}),
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: ({count}: {count: number}) => ({one: '1 tag escluso', other: `${count} tag esclusi`}),
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: ({count}: {count: number}) => ({one: '1 mittente escluso', other: `${count} mittenti esclusi`}),
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: ({count}: {count: number}) => ({one: '1 approvatore escluso', other: `${count} approvatori esclusi`}),
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: ({count}: {count: number}) => ({one: '1 pagatore escluso', other: `${count} pagatori esclusi`}),
            },
            allExcluded: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Tutti gli utenti di spesa sono esclusi',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Tutti gli esercenti sono esclusi',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Tutte le categorie sono escluse',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Tutti i tag sono esclusi',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Tutti i mittenti sono esclusi',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Tutti gli approvatori sono esclusi',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Tutti i pagatori sono esclusi',
            },
            removeAnExclusion: "Rimuovi un'esclusione per vederli qui.",
            editExclusions: 'Modifica esclusioni',
        },
        handledBy: {
            title: 'Chi sta facendo il lavoro',
            stageLabel: 'Fase',
            stage: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Approva',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Invia',
            },
            sourceColumn: 'Origine',
            averageTimeColumn: 'Tempo medio',
            averageHoursColumn: 'Ore medie',
            source: {
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.PEOPLE]: 'Membri',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT]: 'Agente AI',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.RULES]: 'Regole',
            },
            agentSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Configura un agente personalizzato per approvare i report in pochi minuti, non giorni.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Configura un agente personalizzato per inviare i report non appena sono pronti.',
            },
            ruleSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Crea regole per ottimizzare automaticamente il tuo processo di approvazione.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Crea regole per automatizzare e semplificare il tuo flusso di invio.',
            },
            setUp: 'Configura',
            create: 'Crea',
            lessThanHours: (formattedHours: string) => `<${formattedHours} ore`,
        },
    },
    allSettingsScreen: {
        subscription: 'Abbonamento',
        domains: 'Domini',
    },
    tabSelector: {
        chat: 'Chat',
        room: 'Stanza',
        distance: 'Distanza',
        manual: 'Manual',
        scan: 'Scansiona',
        map: 'Mappa',
        gps: 'GPS',
        odometer: 'Contachilometri',
    },
    spreadsheet: {
        upload: 'Carica un foglio di calcolo',
        import: 'Importa foglio di calcolo',
        dragAndDrop: '<muted-link>Trascina e rilascia qui il tuo foglio di calcolo oppure scegli un file qui sotto. Formati supportati: .csv, .txt, .xls e .xlsx.</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>Trascina e rilascia il tuo foglio di calcolo qui oppure scegli un file qui sotto. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Scopri di più</a> sui formati di file supportati.</muted-link>`,
        chooseSpreadsheet: '<muted-link>Seleziona un file di foglio di calcolo da importare. Formati supportati: .csv, .txt, .xls e .xlsx.</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>Seleziona un file di foglio di calcolo da importare. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Scopri di più</a> sui formati di file supportati.</muted-link>`,
        dragAndDropTransactions:
            '<muted-link>Trascina e rilascia qui il tuo foglio di calcolo o estratto conto oppure scegli un file qui sotto. Formati supportati: .csv, .txt, .xls, .xlsx, .ofx e .qfx.</muted-link>',
        chooseSpreadsheetTransactions:
            '<muted-link>Seleziona un file di foglio di calcolo o estratto conto da importare. Formati supportati: .csv, .txt, .xls, .xlsx, .ofx e .qfx.</muted-link>',
        fileContainsHeader: 'Il file contiene intestazioni di colonna',
        column: (name: string) => `Colonna ${name}`,
        fieldNotMapped: (fieldName: string) => `Ops! Un campo obbligatorio ("${fieldName}") non è stato mappato. Controlla e riprova.`,
        singleFieldMultipleColumns: (fieldName: string) => `Ops! Hai associato un singolo campo ("${fieldName}") a più colonne. Controlla e riprova.`,
        emptyMappedField: (fieldName: string) => `Ops! Il campo ("${fieldName}") contiene uno o più valori vuoti. Controlla e riprova.`,
        invalidApprovalLimit: 'I limiti di approvazione devono essere importi validi nella valuta dello spazio di lavoro.',
        invalidOverAmount: 'Gli importi massimi devono essere importi validi per la valuta dello spazio di lavoro.',
        approverColumn: (position: number) => `Approvatore ${position}`,
        approverApprovalTypeColumn: (position: number) => `Tipo di approvazione dell'approvatore ${position}`,
        approverLimitColumn: (position: number) => `Approvazione ${position} oltre l’importo`,
        approversOutOfOrder: (rowNumber: number) => `Ops! Alla riga ${rowNumber} manca un approvatore. Elenca gli approvatori in ordine, a partire da Approvatore 1, e riprova.`,
        approverRepeated: (rowNumber: number) => `Ops! La riga ${rowNumber} elenca lo stesso approvatore più di una volta. Controlla e riprova.`,
        invalidApprovalType: (rowNumber: number) => `Ops! La riga ${rowNumber} ha un tipo di approvazione che non è "Always" o "Over limit". Controlla e riprova.`,
        firstApproverOverLimit: (rowNumber: number) => `Ops! La riga ${rowNumber} imposta Approvatore 1 su "Over limit", ma ogni report va ad Approvatore 1. Controlla e riprova.`,
        approvalLimitMismatch: `C'è una discrepanza tra il tipo di approvazione e l'importo limite per questi approvatori. Gli approvatori con tipo "Over limit" devono avere un importo limite, mentre gli approvatori con tipo "Always" non possono averlo. Correggi e riprova. <a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">Scopri di più</a>.`,
        decreasingApprovalLimits: (rowNumber: number) =>
            `Ops! La riga ${rowNumber} ha un approvatore “Over limit” con un importo limite inferiore rispetto all’approvatore “Over limit” che lo precede. Controlla e riprova.`,
        fieldValueTooLong: (fieldName: string, limit: number) => `Ops! Il campo ("${fieldName}") contiene uno o più valori più lunghi di ${limit} caratteri. Controlla e riprova.`,
        importSuccessfulTitle: 'Importazione riuscita',
        importCategoriesNoneAddedOrUpdated: 'Nessuna categoria è stata aggiunta o aggiornata.',
        importCategoriesAdded: ({count}: {count: number}) => ({
            one: 'È stata aggiunta 1 categoria.',
            other: `Sono state aggiunte ${count} categorie.`,
        }),
        importCategoriesUpdated: ({count}: {count: number}) => ({
            one: 'È stata aggiornata 1 categoria.',
            other: `Sono state aggiornate ${count} categorie.`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} ${added === 1 ? 'categoria aggiunta' : 'categorie aggiunte'}, ${updated} ${updated === 1 ? 'categoria aggiornata' : 'categorie aggiornate'}.`,
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 transazione è stata aggiunta.',
            other: `${count} transazioni sono state aggiunte.`,
        }),
        importMembersNoneAddedOrUpdated: 'Non è stato aggiunto o aggiornato alcun membro.',
        importMembersAdded: ({count}: {count: number}) => ({
            one: 'È stato aggiunto 1 membro.',
            other: `${count} membri sono stati aggiunti.`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: '1 membro è stato aggiornato.',
            other: `${count} membri sono stati aggiornati.`,
        }),
        importMembersAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} membro${added > 1 ? 's' : ''} aggiunto, ${updated} membro${updated > 1 ? 's' : ''} aggiornato.`,
        importTagsSuccessfulDescription: ({count}: {count: number}) => ({
            one: 'È stato aggiunto 1 tag.',
            other: `Sono stati aggiunti ${count} tag.`,
        }),
        importMultiLevelTagsSuccessfulDescription: 'Sono state aggiunte etichette multilivello.',
        importPerDiemRatesSuccessfulDescription: ({count}: {count: number}) => ({
            one: 'È stata aggiunta 1 diaria giornaliera.',
            other: `Sono state aggiunte ${count} diarie giornaliere.`,
        }),
        importMerchantRulesSuccessfulDescription: ({count}: {count: number}) => {
            if (count === 0) {
                return 'Nessuna regola esercente è stata aggiunta, poiché esistono già tutte.';
            }
            return {
                one: 'È stata aggiunta 1 regola esercente.',
                other: `Sono state aggiunte ${count} regole esercente.`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: '1 categoria è stata ignorata perché non esiste in questo spazio di lavoro.',
            other: `${count} categorie sono state ignorate perché non esistono in questo spazio di lavoro.`,
        }),
        importMerchantRulesRequiredColumns: 'Ops! Devi mappare almeno una colonna “L’esercente è” o “L’esercente contiene”, oltre ad almeno un campo da aggiornare. Controlla e riprova.',
        importTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 transazione è stata importata.',
            other: `${count} transazioni sono state importate.`,
        }),
        importStatementSuccessfulDescription: 'Il tuo estratto conto è stato caricato.',
        importFailedTitle: 'Importazione non riuscita',
        importFailedDescription: 'Assicurati che tutti i campi siano compilati correttamente e riprova. Se il problema persiste, contatta Concierge.',
        importDescription: 'Scegli quali campi mappare dal tuo foglio di calcolo facendo clic sul menu a discesa accanto a ciascuna colonna importata qui sotto.',
        sizeNotMet: 'La dimensione del file deve essere maggiore di 0 byte',
        invalidFileMessage:
            'Il file che hai caricato è vuoto oppure contiene dati non validi. Assicurati che il file sia formattato correttamente e contenga le informazioni necessarie prima di caricarlo di nuovo.',
        importSpreadsheetLibraryError: 'Caricamento del modulo foglio di calcolo non riuscito. Controlla la connessione a Internet e riprova.',
        importSpreadsheet: 'Importa foglio di calcolo',
        importWorkflows: 'Importa flussi di lavoro',
        downloadWorkflows: 'Scarica flussi di lavoro',
        downloadCSV: 'Scarica CSV',
        importMemberConfirmation: () => ({
            one: `Conferma i dettagli seguenti per il nuovo membro dello spazio di lavoro che verrà aggiunto come parte di questo caricamento. I membri esistenti non riceveranno aggiornamenti di ruolo né messaggi di invito.`,
            other: (count: number) =>
                `Conferma i dettagli riportati di seguito per i ${count} nuovi membri dello spazio di lavoro che verranno aggiunti come parte di questo caricamento. I membri già esistenti non riceveranno aggiornamenti di ruolo o messaggi di invito.`,
        }),
        importCompanyCardTransactionsPendingMessage: 'Le nuove carte e transazioni potrebbero impiegare un po’ di tempo per apparire, attendi per favore.',
        importMembersRolePermissionWarning: "Non hai l'autorizzazione per assegnare alcuni ruoli ai membri. I nuovi membri interessati sono stati invitati come membri.",
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: '1 fornitore è stato ignorato perché non esiste in questo spazio di lavoro.',
            other: `${count} fornitori sono stati ignorati perché non esistono in questo spazio di lavoro.`,
        }),
    },
    receipt: {
        upload: 'Carica ricevuta',
        uploadMultiple: 'Carica ricevute',
        desktopSubtitleSingle: `o trascinalo qui dentro`,
        desktopSubtitleMultiple: `oppure trascinali qui`,
        alternativeMethodsTitle: 'Altri modi per aggiungere ricevute:',
        alternativeMethodsDownloadApp: ({downloadUrl}: {downloadUrl: string}) => `<label-text><a href="${downloadUrl}">Scarica l'app</a> per scansionare dal tuo telefono</label-text>`,
        alternativeMethodsForwardReceipts: ({email}: {email: string}) => `<label-text>Inoltra le ricevute a <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}: {phoneNumber: string; contactMethodsUrl: string}) =>
            `<label-text><a href="${contactMethodsUrl}">Aggiungi il tuo numero</a> per inviare ricevute via SMS a ${phoneNumber}</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}: {phoneNumber: string}) => `<label-text>Invia le ricevute via SMS al ${phoneNumber} (solo numeri USA)</label-text>`,
        takePhoto: 'Scatta una foto',
        cameraAccess: 'Per scattare foto delle ricevute è necessario l’accesso alla fotocamera.',
        deniedCameraAccess: `L’accesso alla fotocamera non è ancora stato concesso, segui per favore <a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">queste istruzioni</a>.`,
        cameraErrorTitle: 'Errore fotocamera',
        cameraErrorMessage: "Si è verificato un errore durante l'acquisizione della foto. Riprova.",
        locationAccessTitle: 'Consenti l’accesso alla posizione',
        locationAccessMessage: 'L’accesso alla posizione ci aiuta a mantenere fuso orario e valuta corretti ovunque tu vada.',
        locationErrorTitle: 'Consenti l’accesso alla posizione',
        locationErrorMessage: 'L’accesso alla posizione ci aiuta a mantenere fuso orario e valuta corretti ovunque tu vada.',
        allowLocationFromSetting: `L’accesso alla posizione ci aiuta a mantenere fuso orario e valuta corretti ovunque ti trovi. Consenti l’accesso alla posizione dalle impostazioni dei permessi del tuo dispositivo.`,
        dropTitle: 'Lascia perdere',
        dropMessage: 'Rilascia qui il tuo file',
        flash: 'Flash',
        flipCamera: 'Capovolgi fotocamera',
        multiScan: 'Scansione multipla',
        receiptEnhancements: 'Miglioramenti delle ricevute',
        receiptEnhancementsEnabled: 'Miglioramenti delle ricevute attivati',
        processingReceipt: 'Elaborazione della ricevuta...',
        receiptCaptured: 'Ricevuta acquisita',
        shutter: 'Scatta foto',
        gallery: 'Galleria',
        deleteReceipt: 'Elimina ricevuta',
        deleteConfirmation: 'Sei sicuro di voler eliminare questa ricevuta?',
        addReceipt: 'Aggiungi ricevuta',
        addAdditionalReceipt: 'Aggiungi ricevuta aggiuntiva',
        scanFailed: 'La ricevuta non può essere acquisita perché manca il nome dell’esercente, la data o l’importo.',
        crop: 'Ritaglia',
        addAReceipt: {
            phrase1: 'Aggiungi una ricevuta',
            phrase2: 'o trascinalo qui',
        },
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `Pagina ${page} di ${pageCount}`,
        addImage: 'Aggiungi immagine',
        addPageHint: 'Scatta una foto per pagina, in ordine. Per una ricevuta lunga, sovrapponi leggermente ogni parte.',
        deleteImage: 'Elimina immagine',
        deleteImageConfirmation: 'Sei sicuro di voler eliminare questa immagine?',
        translate: 'Traduci',
        viewOriginal: 'Vedi originale',
        translationDisclaimer: 'L’IA può commettere errori. Controlla di nuovo l’originale.',
        translationError: {
            unreadable: 'Non siamo riusciti a leggere chiaramente questa ricevuta per tradurla.',
            alreadyInLanguage: 'Questa ricevuta è già nella tua lingua.',
            generic: 'Non siamo riusciti a tradurre questa ricevuta. Riprova.',
        },
        translationCurrency: ({currency}: {currency: string}) => `Valuta: ${currency}`,
        translationTotalWithExpenseAmount: ({total, expenseAmount}: {total: string; expenseAmount: string}) => `${total} (${expenseAmount})`,
    },
    quickAction: {
        scanReceipt: 'Scansiona ricevuta',
        recordDistance: 'Traccia distanza',
        requestMoney: 'Crea spesa',
        perDiem: 'Crea diaria',
        splitBill: 'Dividi spesa',
        splitScan: 'Dividi ricevuta',
        splitDistance: 'Suddividi distanza',
        paySomeone: (name?: string) => `Paga ${name ?? 'qualcuno'}`,
        assignTask: 'Assegna attività',
        header: 'Azione rapida',
        noLongerHaveReportAccess: 'Non hai più accesso alla precedente destinazione dell’azione rapida. Selezionane una nuova qui sotto.',
        updateDestination: 'Aggiorna destinazione',
        createReport: 'Crea resoconto',
        createTimeExpense: 'Crea nota spese tempo',
    },
    iou: {
        homeAddressRequired: {
            title: "L'indirizzo di casa è obbligatorio",
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `Prima di registrare la distanza, devi aggiungere il tuo indirizzo di casa al tuo profilo privato. ${workspaceName} usa questo indirizzo per le detrazioni per pendolarismo.`
                    : 'Prima di poter registrare la distanza, devi aggiungere il tuo indirizzo di casa al tuo profilo privato. Questo spazio di lavoro utilizza questo indirizzo per le detrazioni per i pendolari.',
            cta: 'Aggiungi indirizzo di casa',
        },
        expenseAdded: 'Spesa aggiunta',
        invoiceSent: 'Fattura inviata',
        amount: 'Importo',
        percent: 'Percentuale',
        date: 'Data',
        taxAmount: 'Importo imposta',
        taxRate: 'Aliquota fiscale',
        approve: ({
            formattedAmount,
        }: {
            formattedAmount?: string;
        } = {}) => (formattedAmount ? `Approva ${formattedAmount}` : 'Approva'),
        approved: 'Approvato',
        cash: 'Contanti',
        card: 'Carta',
        purchase: 'Acquisto',
        split: 'Dividi',
        splitExpense: 'Dividi spesa',
        splitDates: 'Date divise',
        splitDateRange: (startDate: string, endDate: string, count: number) => `dal ${startDate} al ${endDate} (${count} giorni)`,
        splitExpenseSubtitle: (amount: string, merchant: string) => `${amount} da ${merchant}`,
        splitByPercentage: 'Dividi per percentuale',
        splitByDate: 'Dividi per data',
        addSplit: 'Aggiungi suddivisione',
        makeSplitsEven: 'Rendi divisioni uguali',
        editSplits: 'Modifica suddivisioni',
        totalAmountGreaterThanOriginal: (amount: string) => `L’importo totale è ${amount} superiore rispetto alla spesa originale.`,
        totalAmountLessThanOriginal: (amount: string) => `L’importo totale è di ${amount} inferiore rispetto alla spesa originale.`,
        splitExpenseZeroAmount: 'Inserisci un importo valido prima di continuare.',
        splitExpenseZeroDistance: 'Inserisci una distanza valida prima di continuare.',
        splitExpenseOneMoreSplit: 'Nessuna suddivisione aggiunta. Aggiungine almeno una per salvare.',
        splitExpenseEditTitle: (amount: string, merchant: string) => `Modifica ${amount} per ${merchant}`,
        removeSplit: 'Rimuovi suddivisione',
        splitExpenseCannotBeEditedModalTitle: 'Questa spesa non può essere modificata',
        splitExpenseCannotBeEditedModalDescription: 'Le spese approvate o pagate non possono essere modificate',
        splitExpenseDistanceErrorModalDescription: 'Correggi l’errore nella tariffa distanza e riprova.',
        splitExpensePerDiemRateErrorModalDescription: 'Correggi l’errore nella tariffa diaria e riprova.',
        paySomeone: (name?: string) => `Paga ${name ?? 'qualcuno'}`,
        expense: 'Spesa',
        categorize: 'Classifica',
        share: 'Condividi',
        participants: 'Partecipanti',
        createExpense: 'Crea spesa',
        trackDistance: 'Traccia distanza',
        createExpenses: (expensesNumber: number) => `Crea ${expensesNumber} spese`,
        removeExpense: 'Rimuovi spesa',
        removeThisExpense: 'Rimuovi questa spesa',
        removeExpenseConfirmation: 'Sei sicuro di voler rimuovere questa ricevuta? Questa azione non può essere annullata.',
        addExpense: 'Aggiungi spesa',
        createAnExpense: 'Crea una spesa',
        chooseRecipient: 'Scegli destinatario',
        createExpenseWithAmount: ({amount}: {amount: string}) => `Crea spesa da ${amount}`,
        confirmDetails: 'Conferma i dettagli',
        pay: 'Paga',
        cancelPayment: 'Annulla pagamento',
        cancelPaymentConfirmation: 'Sei sicuro di voler annullare questo pagamento?',
        viewDetails: 'Visualizza dettagli',
        pending: 'In sospeso',
        canceled: 'Annullato',
        posted: 'Pubblicato',
        deleteReceipt: 'Elimina ricevuta',
        findExpense: 'Trova spesa',
        deletedTransaction: (amount: string, merchant: string) => `ha eliminato una spesa (${amount} per ${merchant})`,
        movedFromReport: (reportName: string) => `ha spostato una spesa da ${reportName}`,
        movedFromReportNoName: 'ha spostato una spesa',
        movedTransactionTo: (reportUrl: string, reportName: string) => `ha spostato questa spesa su <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionToAnotherReport: 'ha spostato questa spesa in un altro report',
        movedTransactionFrom: (reportUrl: string, reportName: string) => `ha spostato questa spesa da <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionFromAnotherReport: 'ha spostato questa nota spese da un altro report',
        mergedReports: ({reportNames}: {reportNames: string}) => ({
            one: `ha unito ${reportNames} a questo report`,
            other: (count: number) => `ha unito ${count} report a questo report: ${reportNames}`,
        }),
        unreportedTransaction: (reportUrl: string) => `ha spostato questa spesa nel tuo <a href="${reportUrl}">spazio personale</a>`,
        movedAction: (shouldHideMovedReportUrl: boolean, movedReportUrl: string, newParentReportUrl: string, toPolicyName: string) => {
            if (shouldHideMovedReportUrl) {
                return `ha spostato questo report nello spazio di lavoro <a href="${newParentReportUrl}">${toPolicyName}</a>`;
            }
            return `ha spostato questo <a href="${movedReportUrl}">report</a> nello spazio di lavoro <a href="${newParentReportUrl}">${toPolicyName}</a>`;
        },
        pendingMatchWithCreditCard: 'Ricevuta in attesa di abbinamento con transazione della carta',
        pendingMatch: 'Corrispondenza in sospeso',
        pendingMatchWithCreditCardDescription: 'Ricevuta in attesa di abbinamento con la transazione della carta. Contrassegna come contante per annullare.',
        markAsCash: 'Segna come contante',
        confirmApproveReportViolations: {
            title: 'Approvi comunque?',
            description: 'Questo report presenta violazioni della policy. Vuoi davvero approvarlo senza apportare modifiche?',
        },
        confirmSubmitReportViolations: {
            title: 'Invia il rapporto?',
            description: 'Questo rapporto presenta violazioni delle norme. Sei sicuro di volerlo inviare senza apportare modifiche?',
            titleMarkAsDone: 'Segnare come completata?',
            descriptionMarkAsDone: 'Questo rapporto presenta violazioni delle norme. Sei sicuro di volerlo segnare come completata senza apportare modifiche?',
            rejectedExpense: 'Spesa rifiutata non contrassegnata come risolta',
            reportRejected: 'Rapporto precedentemente rifiutato',
            pendingCardMatch: 'Spesa in attesa di un possibile abbinamento con una transazione della carta',
        },
        routePending: 'Instradamento in sospeso...',
        automaticallyEnterExpenseDetails: 'Concierge compilerà i dettagli per te.',
        receiptScanning: () => ({
            one: 'Scansione della ricevuta in corso...',
            other: 'Scansione delle ricevute in corso...',
        }),
        scanMultipleReceipts: 'Scansiona più ricevute',
        scanMultipleReceiptsDescription: 'Scatta foto di tutte le tue ricevute in una volta sola, poi conferma i dettagli tu oppure lascia che ce ne occupiamo noi.',
        receiptScanInProgress: 'Scansione della ricevuta in corso',
        receiptScanInProgressDescription: 'Scansione della ricevuta in corso. Riprova più tardi o inserisci ora i dettagli.',
        removeFromReport: 'Rimuovi dal report',
        moveToPersonalSpace: 'Sposta le spese nel tuo spazio personale',
        duplicateTransaction: (isSubmitted: boolean) =>
            !isSubmitted
                ? 'Possibili spese duplicate individuate. Controlla i duplicati per poter inviare.'
                : 'Possibili spese duplicate individuate. Controlla i duplicati per consentire l’approvazione.',
        receiptIssuesFound: () => ({
            one: 'Problema rilevato',
            other: 'Problemi trovati',
        }),
        fieldPending: 'In sospeso...',
        defaultRate: 'Tariffa predefinita',
        receiptMissingDetails: 'Ricevuta con dettagli mancanti',
        missingAmount: 'Importo mancante',
        missingMerchant: 'Esercente mancante',
        receiptStatusTitle: 'Scansione in corso…',
        receiptStatusText: 'Solo tu puoi vedere questa ricevuta mentre viene scansionata. Controlla più tardi o inserisci i dettagli ora.',
        receiptScanningFailed: 'Scansione della ricevuta non riuscita. Inserisci i dettagli manualmente.',
        allTransactionsPendingNextStep: 'Tutte le transazioni sono in sospeso. Non puoi inviare questo rendiconto finché non saranno registrate tra qualche giorno.',
        companyInfo: 'Informazioni azienda',
        companyInfoDescription: 'Ci servono ancora alcuni dettagli prima che tu possa inviare la tua prima fattura.',
        yourCompanyName: 'Nome dell’azienda',
        yourCompanyWebsite: 'Sito web della tua azienda',
        yourCompanyWebsiteNote: 'Se non hai un sito web, puoi fornire invece il profilo LinkedIn o il profilo sui social media della tua azienda.',
        invalidDomainError: 'Hai inserito un dominio non valido. Per continuare, inserisci un dominio valido.',
        publicDomainError: 'Hai inserito un dominio pubblico. Per continuare, inserisci un dominio privato.',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `Spesa ${formattedCount ?? count}`,
                other: (count: number) => `${formattedCount ?? count} spese`,
            };
        },
        deleteExpense: () => ({
            one: 'Elimina spesa',
            other: 'Elimina spese',
        }),
        deleteConfirmation: () => ({
            one: 'Sei sicuro di voler eliminare questa spesa?',
            other: 'Sei sicuro di voler eliminare queste spese?',
        }),
        deleteReport: () => ({
            one: 'Elimina rapporto',
            other: 'Elimina rapporti',
        }),
        deleteReportConfirmation: () => ({
            one: 'Sei sicuro di voler eliminare questo report?',
            other: 'Sei sicuro di voler eliminare questi report?',
        }),
        deleteExpenseReportConfirmation: 'Sei sicuro di voler eliminare questo report? Tutte le spese in questo report risulteranno non rendicontate.',
        deleteAllSelectedExpensesConfirmation: 'Sei sicuro di voler eliminare tutte le spese selezionate, incluse quelle non ancora caricate?',
        deleteAllSelectedExpensesSomePendingConfirmation:
            'Sei sicuro di voler eliminare tutte le spese selezionate, incluse quelle non ancora caricate? Alcune sono in sospeso e potremmo importarle di nuovo se vengono contabilizzate.',
        deleteAllSelectedReportsConfirmation: 'Sei sicuro di voler eliminare tutti i report selezionati, inclusi quelli non ancora caricati?',
        settledExpensify: 'Pagato',
        paidStatusMarkedAsPaid: 'Segnato come pagato',
        paidStatusWithdrawing: 'Prelievo',
        paidStatusConfirmed: 'Confermato',
        done: 'Fatto',
        settledElsewhere: 'Pagato altrove',
        individual: 'Personale',
        business: 'Business',
        settlePersonal: (formattedAmount?: string) => (formattedAmount ? `Paga ${formattedAmount} come persona fisica` : `Paga con conto personale`),
        settleWallet: (formattedAmount?: string) => (formattedAmount ? `Paga ${formattedAmount} con il wallet` : `Paga con portafoglio`),
        settlePayment: (formattedAmount: string) => `Paga ${formattedAmount}`,
        settleBusiness: (formattedAmount?: string) => (formattedAmount ? `Paga ${formattedAmount} come azienda` : `Paga con conto aziendale`),
        payElsewhere: (formattedAmount?: string) => (formattedAmount ? `Segna ${formattedAmount} come pagato` : `Segna come pagata`),
        confirmPaymentReceivedModalTitle: 'Conferma la ricezione del pagamento',
        receivedPayment: 'Pagamento ricevuto',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}pagamento ricevuto`,
        receivedPaymentConfirmation: 'Procedi solo se hai già ricevuto il pagamento al di fuori di Expensify.',
        confirmReceivedPayment: 'Sì, ho ricevuto il pagamento.',
        settleInvoicePersonal: (amount?: string, last4Digits?: string) => (amount ? `pagato ${amount} con conto personale ${last4Digits}` : `Pagato con conto personale`),
        settleInvoiceBusiness: (amount?: string, last4Digits?: string) => (amount ? `ha pagato ${amount} con il conto aziendale ${last4Digits}` : `Pagato con conto aziendale`),
        payWithPolicy: (policyName: string, formattedAmount?: string) => (formattedAmount ? `Paga ${formattedAmount} tramite ${policyName}` : `Paga tramite ${policyName}`),
        bankPaySkippedReportsDescription:
            'Questi report non sono stati pagati tramite il conto bancario perché sono non rimborsabili oppure hanno un importo totale pari a zero o inferiore. Puoi contrassegnarli come pagati manualmente se preferisci.',
        bankPayAllReportsSkippedDescription:
            'I report selezionati non sono rimborsabili oppure hanno un importo totale pari a zero o inferiore. Se preferisci, puoi contrassegnare manualmente questi report come pagati.',
        bankPayReportSkippedDescription:
            'Questo resoconto non è rimborsabile oppure ha un importo totale pari a zero o inferiore. Puoi contrassegnarlo manualmente come pagato se preferisci.',
        businessBankAccount: (amount?: string, last4Digits?: string) => (amount ? `pagato ${amount} con il conto bancario ${last4Digits}` : `pagato con conto bancario ${last4Digits}`),
        automaticallyPaidWithBusinessBankAccount: (amount?: string, last4Digits?: string) =>
            `pagato ${amount ? `${amount} ` : ''} con il conto bancario ${last4Digits} tramite le <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regole dello spazio di lavoro</a>`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}: {paymentMessage: string; expectedDateMessage: string}) => `${paymentMessage}. ${expectedDateMessage}`,
        invoicePersonalBank: (lastFour: string) => `Account personale • ${lastFour}`,
        invoiceBusinessBank: (lastFour: string) => `Conto aziendale • ${lastFour}`,
        nextStep: 'Prossimi passaggi',
        finished: 'Completato',
        flip: 'Ruota',
        sendInvoice: (amount: string) => `Invia fattura da ${amount}`,
        expenseAmount: (formattedAmount: string, comment?: string) => `${formattedAmount}${comment ? `per ${comment}` : ''}`,
        submitted: (memo?: string) => `inviato${memo ? `, con nota: ${memo}` : ''}`,
        markedAsDone: (memo) => `contrassegnata come completata${memo ? `, dicendo ${memo}` : ''}`,
        automaticallySubmitted: `inviato tramite <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">invio posticipato</a>`,
        queuedToSubmitViaDEW: 'in coda per l’invio tramite flusso di approvazione personalizzato',
        queuedToApproveViaDEW: 'in coda per l’approvazione tramite flusso di approvazione personalizzato',
        trackedAmount: (formattedAmount: string, comment?: string) => `monitoraggio di ${formattedAmount}${comment ? `per ${comment}` : ''}`,
        splitAmount: (amount: string) => `dividi ${amount}`,
        didSplitAmount: (formattedAmount: string, comment?: string) => `suddividi ${formattedAmount}${comment ? `per ${comment}` : ''}`,
        yourSplit: (amount: string) => `La tua quota ${amount}`,
        payerOwesAmount: (amount: number | string, payer: string, comment?: string) => `${payer} deve ${amount}${comment ? `per ${comment}` : ''}`,
        payerOwes: (payer: string) => `${payer} deve:`,
        payerPaidAmount: (amount: number | string, payer?: string) => `${payer ? `${payer} ` : ''}ha pagato ${amount}`,
        payerPaid: (payer: string) => `${payer} ha pagato:`,
        payerSpentAmount: (amount: number | string, payer?: string) => `${payer} ha speso ${amount}`,
        payerSpent: (payer: string) => `${payer} ha speso:`,
        managerApproved: (manager: string) => `${manager} ha approvato:`,
        managerApprovedAmount: (manager: string, amount: number | string) => `${manager} ha approvato ${amount}`,
        payerSettled: (amount: number | string) => `pagato ${amount}`,
        automaticallyApproved: `approvata tramite le <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regole dello spazio di lavoro</a>`,
        approvedAmount: (amount: number | string) => `approvato ${amount}`,
        approvedMessage: `approvato`,
        unapproved: `non approvata`,
        automaticallyForwarded: `approvata tramite le <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regole dello spazio di lavoro</a>`,
        forwarded: (memo?: string) => `approvato${memo ? `, con nota: ${memo}` : ''}`,
        rejectedThisReport: 'rifiutato',
        waitingOnBankAccount: (submitterDisplayName: string) => `ha avviato il pagamento, ma sta aspettando che ${submitterDisplayName} aggiunga un conto bancario personale.`,
        waitingOnVendorBankAccount: (vendorDisplayName?: string) =>
            vendorDisplayName
                ? `ha avviato il pagamento, ma sta aspettando che ${vendorDisplayName} aggiunga un conto bancario.`
                : 'ha avviato il pagamento, ma sta aspettando che il fornitore aggiunga un conto bancario.',
        adminCanceledRequest: 'ha annullato il pagamento',
        canceledRequest: (amount: string, submitterDisplayName: string) =>
            `ha annullato il pagamento di ${amount}, perché ${submitterDisplayName} non ha abilitato il proprio Expensify Wallet entro 30 giorni`,
        settledAfterAddedBankAccount: (submitterDisplayName: string, amount: string) =>
            `${submitterDisplayName} ha aggiunto un conto bancario. Il pagamento di ${amount} è stato effettuato.`,
        paidElsewhere: (payer?: string, comment?: string) => `${payer ? `${payer} ` : ''}contrassegnato come pagato${comment ? `, dicendo «${comment}»` : ''}`,
        paidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}pagato con portafoglio`,
        automaticallyPaidWithExpensify: (payer?: string) =>
            `${payer ? `${payer} ` : ''}pagato con Expensify tramite le <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regole dello spazio di lavoro</a>`,
        reimbursedThisReport: 'ha rimborsato questo resoconto',
        paidThisBill: 'ha pagato questa fattura',
        reimbursedOnBehalfOf: (actor: string) => `per conto di ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `dal conto bancario che termina con ${debitBankAccount}`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `ha pagato ${amount} dal conto ${debitBankAccount} al conto ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) => `${submitter} ha aggiunto un conto bancario, rimuovendo il blocco sul resoconto. Il rimborso è stato avviato`,
        reimbursedWithFastACH: ({
            isCurrentUser,
            submitterLogin,
            creditBankAccount,
            expectedDate,
        }: {
            isCurrentUser: boolean;
            submitterLogin: string;
            creditBankAccount: string;
            expectedDate: string;
        }) =>
            isCurrentUser
                ? `. Il denaro è in arrivo sul tuo ${creditBankAccount ? `conto bancario che termina con ${creditBankAccount}` : 'conto'}. Rimborso previsto per il ${expectedDate}.`
                : `. Il denaro è in arrivo sul conto bancario di ${submitterLogin}${creditBankAccount ? ` che termina con ${creditBankAccount}` : ''}. Rimborso previsto per il ${expectedDate}.`,
        reimbursedWithCheck: ' tramite assegno.',
        reimbursedWithStripeConnect: ({
            isCurrentUser,
            submitterLogin,
            creditBankAccount,
            isCard,
        }: {
            isCurrentUser: boolean;
            submitterLogin: string;
            creditBankAccount: string;
            isCard: boolean;
        }) => {
            const paymentMethod = isCard ? 'carta' : 'conto bancario';
            return isCurrentUser
                ? `. Il denaro è in arrivo sul tuo ${creditBankAccount ? `conto bancario che termina con ${creditBankAccount}` : 'conto'} (pagato tramite ${paymentMethod}). In genere richiede 4-5 giorni lavorativi.`
                : `. Il denaro è in arrivo sul conto bancario di ${submitterLogin}${creditBankAccount ? ` che termina con ${creditBankAccount}` : ''} (pagato tramite ${paymentMethod}). In genere richiede 4-5 giorni lavorativi.`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            ` con accredito diretto (ACH)${creditBankAccount ? ` al conto bancario che termina con ${creditBankAccount}.` : '. '}${expectedDate ? `Il rimborso dovrebbe essere completato entro il ${expectedDate}.` : 'In genere richiede 4-5 giorni lavorativi.'}`,
        noReimbursableExpenses: 'Questo rendiconto contiene un importo non valido',
        pendingConversionMessage: 'Il totale verrà aggiornato quando torni online',
        changedTheExpense: 'ha modificato la spesa',
        addedReceipt: 'ha aggiunto una ricevuta',
        removedReceipt: 'ha rimosso una ricevuta',
        setTheRequest: (valueName: string, newValueToDisplay: string) => `${valueName} a ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, newAmountToDisplay: string) =>
            `imposta ${translatedChangedField} su ${newMerchant}, che ha impostato l’importo su ${newAmountToDisplay}`,
        removedTheRequest: (valueName: string, oldValueToDisplay: string) => `il/la ${valueName} (precedentemente ${oldValueToDisplay})`,
        updatedTheRequest: (valueName: string, newValueToDisplay: string, oldValueToDisplay: string) => `${valueName} a ${newValueToDisplay} (in precedenza ${oldValueToDisplay})`,
        updatedTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, oldMerchant: string, newAmountToDisplay: string, oldAmountToDisplay: string) =>
            `ha modificato ${translatedChangedField} in ${newMerchant} (precedentemente ${oldMerchant}), aggiornando l'importo a ${newAmountToDisplay} (precedentemente ${oldAmountToDisplay})`,
        basedOnAI: 'in base all’attività precedente',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) => (rulesLink ? `in base alle <a href="${rulesLink}">regole dello spazio di lavoro</a>` : 'in base alle regole della workspace'),
        threadExpenseReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} ${comment ? `per ${comment}` : 'spesa'}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `Report fattura n. ${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} inviato${comment ? `per ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName?: string, workspaceName?: string) => `ha spostato la spesa dallo spazio personale a ${workspaceName ?? `chatta con ${reportName}`}`,
        movedToPersonalSpace: 'ha spostato la spesa nello spazio personale',
        error: {
            invalidCategoryLength: 'Il nome della categoria supera i 255 caratteri. Accorcialo oppure scegli un’altra categoria.',
            invalidTagLength: 'Il nome del tag supera i 255 caratteri. Per favore accorcialo o scegli un tag diverso.',
            invalidAmount: 'Inserisci un importo valido prima di continuare',
            invalidDistance: 'Inserisci una distanza valida prima di continuare',
            invalidReadings: 'Inserisci sia la lettura iniziale che quella finale per continuare',
            negativeDistanceNotAllowed: 'La lettura finale deve essere maggiore della lettura iniziale',
            distanceAmountTooLarge: "L'importo totale è troppo alto. Riduci la distanza o abbassa la tariffa.",
            distanceAmountTooLargeReduceDistance: "L'importo totale è troppo alto. Riduci la distanza.",
            distanceAmountTooLargeReduceRate: "L'importo totale è troppo alto. Abbassa la tariffa.",
            odometerReadingTooLarge: (formattedMax: string) => `Le letture del contachilometri non possono superare ${formattedMax}.`,
            invalidIntegerAmount: 'Inserisci un importo in dollari intero prima di continuare',
            invalidTaxAmount: (amount: string) => `L’importo massimo dell’imposta è ${amount}`,
            invalidSplit: 'La somma delle suddivisioni deve essere uguale all’importo totale',
            invalidSplitParticipants: 'Inserisci un importo maggiore di zero per almeno due partecipanti',
            invalidSplitYourself: 'Inserisci un importo diverso da zero per la tua suddivisione',
            noParticipantSelected: 'Seleziona un partecipante',
            other: 'Errore imprevisto. Riprova più tardi.',
            payFailedExpenseDeleted: 'Il pagamento non è riuscito perché la nota spese è stata eliminata.',
            genericCreateFailureMessage: 'Errore imprevisto durante l’invio di questa nota spese. Riprova più tardi.',
            genericCreateInvoiceFailureMessage: 'Errore imprevisto nell’invio di questa fattura. Riprova più tardi.',
            genericHoldExpenseFailureMessage: 'Errore imprevisto durante il blocco di questa spesa. Riprova più tardi.',
            genericMergeDuplicatesFailureMessage: "Errore imprevisto durante l'unione di queste spese. Riprova più tardi.",
            genericUnholdExpenseFailureMessage: 'Errore imprevisto durante la rimozione della sospensione di questa spesa. Riprova più tardi.',
            receiptDeleteFailureError: 'Errore imprevisto durante l’eliminazione di questa ricevuta. Riprova più tardi.',
            receiptFailureMessage:
                '<rbr>Si è verificato un errore durante il caricamento della ricevuta. <a href="download">Salva la ricevuta</a> e <a href="retry">riprova</a> più tardi.</rbr>',
            receiptFailureMessageShort: 'Si è verificato un errore durante il caricamento della ricevuta.',
            receiptUploadFailedMessage: 'Caricamento non riuscito. Riprova o salva per dopo.',
            saveReceipt: 'Salva ricevuta',
            genericDeleteFailureMessage: 'Errore imprevisto durante l’eliminazione di questa spesa. Riprova più tardi.',
            genericEditFailureMessage: 'Errore imprevisto durante la modifica di questa spesa. Riprova più tardi.',
            descriptionTooLong: 'Questa descrizione è troppo lunga. Accorciala o rimuovi parte della formattazione.',
            genericSplitFailureMessage: 'Errore imprevisto durante la divisione di questa spesa. Riprova più tardi.',
            genericSmartscanFailureMessage: 'Alla transazione mancano dei campi',
            duplicateWaypointsErrorMessage: 'Rimuovi i punti di passaggio duplicati',
            atLeastTwoDifferentWaypoints: 'Inserisci almeno due indirizzi diversi',
            splitExpenseMultipleParticipantsErrorMessage: 'Una spesa non può essere suddivisa tra uno spazio di lavoro e altri membri. Aggiorna la tua selezione.',
            invalidMerchant: 'Inserisci un esercente valido',
            atLeastOneAttendee: 'Devi selezionare almeno un partecipante',
            invalidQuantity: 'Inserisci una quantità valida',
            quantityGreaterThanZero: 'La quantità deve essere maggiore di zero',
            invalidSubrateLength: 'Deve esserci almeno una sottotariffa',
            invalidRate: 'Tariffa non valida per questo workspace. Seleziona una tariffa disponibile dal workspace.',
            endDateBeforeStartDate: 'La data di fine non può essere precedente alla data di inizio',
            endDateSameAsStartDate: 'La data di fine non può essere uguale alla data di inizio',
            manySplitsProvided: `Il numero massimo di suddivisioni consentite è ${CONST.IOU.SPLITS_LIMIT}.`,
            unableToSubmitReport: 'Impossibile inviare il report',
            unableToMarkAsDone: 'Impossibile segnare come completato',
            allTransactionsPendingDescription: 'Non puoi inviare questo report perché tutte le transazioni sono in sospeso. Potrebbero volerci alcuni giorni prima che vengano registrate.',
            allTransactionsPendingMarkAsDoneDescription:
                'Non puoi segnare questo report come completato perché tutte le transazioni sono in sospeso. Potrebbero volerci alcuni giorni prima che vengano registrate.',
            allExpensesOnHoldDescription: 'Non puoi inviare questo report perché tutte le spese sono in sospeso. Rimuovi il blocco per inviarlo.',
            allExpensesOnHoldMarkAsDoneDescription: 'Non puoi segnare questo report come completato perché tutte le spese sono in sospeso. Rimuovi il blocco per continuare.',
            reportsNotSubmittedTitle: 'Invia report',
            reportsNotMarkedAsDoneTitle: 'Segna i report come completati',
            reportsNotSubmittedDescription: 'Questi report non possono essere inviati. Controlla che le spese non siano bloccate o in sospeso, poi riprova.',
            reportsNotMarkedAsDoneDescription: 'Non è stato possibile contrassegnare questi report come completati. Verifica che le spese non siano bloccate o in sospeso, poi riprova.',
            dateRangeExceedsMaxDays: `L’intervallo di date non può superare ${CONST.IOU.SPLITS_LIMIT} giorni.`,
            stitchOdometerImagesFailed: 'Impossibile combinare le immagini del contachilometri. Riprova più tardi.',
            failedToSaveOdometerDraft: 'Impossibile salvare la tua bozza del contachilometri. Riprova.',
            receiptUploadFailedSaveOnlyMessage: 'Caricamento non riuscito. Salva la ricevuta per conservarla.',
        },
        dismissReceiptError: 'Ignora errore',
        dismissReceiptErrorConfirmation: 'Attenzione! Chiudere questo errore rimuoverà completamente la ricevuta che hai caricato. Sei sicuro?',
        waitingOnEnabledWallet: (submitterDisplayName: string) =>
            `ha iniziato a saldare il conto. Il pagamento è in sospeso finché ${submitterDisplayName} non abilita il proprio portafoglio.`,
        enableWallet: 'Abilita portafoglio',
        hold: 'Metti in attesa',
        sendToSomeone: 'Invia a qualcuno',
        submitToEmployer: 'Invia al mio datore di lavoro',
        unhold: 'Rimuovi blocco',
        holdExpense: () => ({
            one: 'Metti in sospeso la spesa',
            other: 'Metti in sospeso le spese',
        }),
        unholdExpense: 'Sblocca spesa',
        heldExpense: 'ha messo in sospeso questa spesa',
        unheldExpense: 'ha sbloccato questa spesa',
        moveUnreportedExpense: 'Sposta spesa non rendicontata',
        addExistingExpense: 'Aggiungi spesa esistente',
        selectExistingExpense: 'Seleziona almeno una spesa da aggiungere al rapporto.',
        emptyStateExistingExpenseTitle: 'Nessuna spesa esistente',
        emptyStateExistingExpenseSubtitle: 'Sembra che tu non abbia alcuna spesa esistente. Prova a crearne una qui sotto.',
        addExistingExpenseConfirm: 'Aggiungi al report',
        newReport: 'Nuovo report',
        explainHold: () => ({
            one: 'Spiega perché stai trattenendo questa spesa.',
            other: 'Spiega perché stai trattenendo queste spese.',
        }),
        explainHoldApprover: () => ({
            one: 'Spiega cosa ti serve prima di approvare questa spesa.',
            other: 'Spiega cosa ti serve prima di approvare queste spese.',
        }),
        retracted: 'ritirato',
        retract: 'Revoca',
        reopened: 'riaperto',
        reopenReport: 'Riapri rapporto',
        reopenExportedReportConfirmation: ({connectionName}: {connectionName: string}) =>
            `Questo rapporto è già stato esportato su ${connectionName}. Modificarlo potrebbe causare discrepanze nei dati. Sei sicuro di voler riaprire questo rapporto?`,
        reason: 'Motivo',
        holdReasonRequired: 'È necessario fornire un motivo quando si mette in attesa.',
        expenseWasPutOnHold: 'La spesa è stata sospesa',
        expenseOnHold: 'Questa nota spese è stata messa in sospeso. Controlla i commenti per i prossimi passi.',
        expensesOnHold: 'Tutte le spese sono state messe in sospeso. Controlla i commenti per conoscere i prossimi passaggi.',
        expenseDuplicate: 'Questa spesa ha dettagli simili a un’altra. Controlla i duplicati per continuare.',
        someDuplicatesArePaid: 'Alcuni di questi duplicati sono già stati approvati o pagati.',
        someDuplicatesAreUnavailable: 'Non è stato possibile caricare alcuni di questi duplicati, quindi puoi solo conservarli tutti.',
        cardDuplicatesCannotBeMerged: 'Le spese con carta non possono essere unite tra loro, quindi puoi solo conservarle tutte.',
        keepCardDuplicate: 'Le spese con carta non possono essere rimosse, quindi conserva la spesa con carta.',
        reviewDuplicates: 'Controlla duplicati',
        keepAll: 'Mantieni tutto',
        keepSelected: 'Mantieni selezionati',
        noDuplicatesTitle: 'Tutto a posto!',
        noDuplicatesDescription: 'Non ci sono transazioni duplicate da verificare qui.',
        confirmApprove: 'Conferma l’importo approvato',
        confirmApprovalWithHeldAmount: "Il rapporto contiene spese in sospeso. Approvare solo le spese conformi o approvare l'intero rapporto?",
        confirmApprovalAllHoldAmount: 'Tutte le spese sono in sospeso. Approvare comunque?',
        confirmPay: 'Conferma l’importo del pagamento',
        wisePaymentSummary: {
            confirmPayment: 'Conferma pagamento',
            employeeWillReceive: 'Il dipendente riceverà',
            companyWillPay: 'L’azienda pagherà',
            totalFees: 'Commissioni totali',
            fxRate: 'Tasso di cambio',
            paymentDetails: 'Dettagli del pagamento',
            employeeReceived: 'Il dipendente ha ricevuto',
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>Il destinatario potrebbe ricevere meno a causa delle commissioni della sua banca e delle imposte estere. Facendo clic su ${buttonText}, accetto i <a href="${CONST.WISE.TERMS_URL}">Termini di utilizzo</a> e l’<a href="${CONST.WISE.PRIVACY_URL}">Informativa sulla privacy</a> di Wise.</muted-text-micro>`,
            payAll: 'Paga tutto',
            fxRateExpiredTitle: 'Tasso di cambio scaduto',
            fxRatesExpiredTitle: 'Tassi di cambio scaduti',
            fxRateExpiredPrompt: 'Controlla il tasso più recente prima di pagare.',
            fxRatesExpiredPrompt: 'Controlla i tassi più recenti prima di pagare.',
            getLatestRate: 'Ottieni il tasso più recente',
            getLatestRates: 'Ottieni i tassi più recenti',
            reportCount: ({count}: {count: number}) => ({
                one: '1 resoconto',
                other: `${count} resoconti`,
            }),
            amountAboveWiseMaximum: ({limit}: {limit: string}) => `L’importo massimo che puoi pagare tramite Wise è ${limit}. Paga in un altro modo e contrassegna il resoconto come pagato.`,
            amountBelowWiseMinimum: ({limit}: {limit: string}) => `L'importo minimo che puoi pagare tramite Wise è ${limit}. Paga in un altro modo e contrassegna il resoconto come pagato.`,
            amountTooSmallForWise: 'Questo importo è troppo basso per essere pagato tramite Wise. Paga in un altro modo e contrassegna il report come pagato.',
            paymentUnavailable: ({currency}: {currency: string}) =>
                `Non siamo riusciti a configurare questo pagamento. Al momento il nostro partner di pagamento non può inviare denaro a un conto bancario in ${currency} e siamo stati avvisati. Per pagare subito, usa un altro metodo di pagamento e contrassegna il report come pagato.`,
            downloadReceipt: 'Scarica ricevuta',
            paymentServicesProvidedByWise: 'Servizi di pagamento forniti da Wise',
            companyPaid: "A carico dell'azienda",
            vet: 'VET (tasso effettivo di cambio)',
            floatingRateNote: ({currency}: {currency: string}) => `Il tasso di cambio in ${currency} non è garantito, quindi l'importo che il dipendente riceverà è una stima.`,
            amountAboveRecipientMaximum: ({limit}: {limit: string}) => `L’importo massimo che puoi inviare a questo destinatario è ${limit}.`,
            amountAboveReportLimit: ({limit}: {limit: string}) => `Il limite di rimborso per un singolo report è ${limit}. Dividi il report in più report più piccoli per poterlo pagare.`,
        },
        confirmPayAmount: 'Paga le voci non in sospeso oppure paga l’intero resoconto.',
        confirmPayAllHoldAmount: () => ({
            one: 'Questa spesa è in sospeso. Vuoi pagarla comunque?',
            other: 'Queste spese sono in sospeso. Vuoi pagarle comunque?',
        }),
        payOnly: 'Paga solo',
        approveOnly: 'Solo approva',
        holdEducationalTitle: 'Dovresti tenere in sospeso questa spesa?',
        whatIsHoldExplain: 'La funzione “Metti in sospeso” è come premere “pausa” su una spesa finché non sei prontə a inviarla.',
        whatIsHoldExplainDM: "La funzione 'Metti in sospeso' e come premere 'pausa' su una spesa finche non sei prontə a inviarla.",
        holdIsLeftBehind: 'Le spese in sospeso vengono lasciate indietro anche se invii un intero resoconto.',
        holdIsLeftBehindDM: 'Le spese in sospeso non verranno inviate finche non rimuovi la sospensione.',
        unholdWhenReady: 'Sblocca le spese quando sei pronto a inviarle.',
        unholdWhenReadyDM: 'Rimuovi la sospensione dalle spese quando sei prontə a inviarle.',
        changePolicyEducational: {
            title: 'Hai spostato questo report!',
            description: 'Ricontrolla questi elementi, che tendono a cambiare quando si spostano i report in un nuovo workspace.',
            reCategorize: '<strong>Ricategorizza qualsiasi spesa</strong> per rispettare le regole dello spazio di lavoro.',
            workflows: 'Questo rimborso potrebbe ora essere soggetto a un diverso <strong>flusso di approvazione.</strong>',
        },
        changeWorkspace: 'Cambia spazio di lavoro',
        set: 'imposta',
        changed: 'modificato',
        removed: 'rimosso',
        transactionPending: 'Transazione in sospeso.',
        transactionPendingDescription: 'Transazione in sospeso. Potrebbe richiedere alcuni giorni per essere contabilizzata.',
        chooseARate: 'Seleziona una tariffa di rimborso per miglio o chilometro per lo spazio di lavoro',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} al ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `Valido dal ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `Valido fino al ${endDate}`,
        unapprove: 'Revoca approvazione',
        unapproveReport: 'Annulla approvazione rapporto',
        headsUp: 'Attenzione!',
        unapproveWithIntegrationWarning: (accountingIntegration: string) =>
            `Questo report è già stato esportato in ${accountingIntegration}. Modificarlo potrebbe causare discrepanze nei dati. Sei sicuro di voler revocare l’approvazione di questo report?`,
        reimbursable: 'rimborsabile',
        nonReimbursable: 'non rimborsabile',
        bookingPending: 'Questa prenotazione è in sospeso',
        bookingPendingDescription: 'Questa prenotazione è in sospeso perché non è stata ancora pagata.',
        bookingArchived: 'Questa prenotazione è archiviata',
        bookingArchivedDescription: 'Questa prenotazione è archiviata perché la data del viaggio è passata. Aggiungi una spesa per l’importo finale, se necessario.',
        attendees: 'Partecipanti',
        totalPerAttendee: 'Per partecipante',
        whoIsYourAccountant: 'Chi è il tuo commercialista?',
        paymentComplete: 'Pagamento completato',
        time: 'Ora',
        startDate: 'Data di inizio',
        endDate: 'Data di fine',
        startTime: 'Ora di inizio',
        endTime: 'Orario di fine',
        deleteSubrate: 'Elimina sotto-tariffa',
        deleteSubrateConfirmation: 'Sei sicuro di voler eliminare questa subtariffa?',
        quantity: 'Quantità',
        subrateSelection: 'Seleziona una sottotariffa e inserisci una quantità.',
        qty: 'Q.tà',
        firstDayText: () => ({
            one: `Primo giorno: 1 ora`,
            other: (count: number) => `Primo giorno: ${count.toFixed(2)} ore`,
        }),
        lastDayText: () => ({
            one: `Ultimo giorno: 1 ora`,
            other: (count: number) => `Ultimo giorno: ${count.toFixed(2)} ore`,
        }),
        tripLengthText: () => ({
            one: `Viaggio: 1 giorno intero`,
            other: (count: number) => `Viaggio: ${count} giorni interi`,
        }),
        dates: 'Date',
        rates: 'Tariffe',
        submitsTo: (name: string) => `Invia a ${name}`,
        reject: {
            educationalTitle: 'Vuoi mettere in sospeso o rifiutare?',
            educationalText: 'Se non sei prontə ad approvare o pagare una spesa, puoi metterla in sospeso o rifiutarla.',
            holdExpenseTitle: 'Metti in sospeso una spesa per chiedere maggiori dettagli prima dell’approvazione o del pagamento.',
            approveExpenseTitle: 'Approva le altre spese mentre le spese in sospeso restano assegnate a te.',
            heldExpenseLeftBehindTitle: 'Le spese in sospeso vengono escluse quando approvi l’intero report.',
            rejectExpenseTitle: 'Rifiuta una spesa che non intendi approvare o pagare.',
            reasonPageTitle: 'Rifiuta spesa',
            reasonPageDescription: 'Spiega perché non approverai questa spesa.',
            rejectReason: 'Motivo del rifiuto',
            markAsResolved: 'Segna come risolto',
            rejectedStatus: 'Questa spesa è stata rifiutata. In attesa che tu risolva i problemi e la contrassegni come risolta per consentirne l’invio.',
            reportActions: {
                rejectedExpense: 'ha rifiutato questa spesa',
                markedAsResolved: 'ha segnato il motivo del rifiuto come risolto',
            },
        },
        rejectReport: {
            title: () => ({
                one: 'Rifiuta rapporto',
                other: 'Rifiuta rapporti',
            }),
            description: () => ({
                one: 'Spiega perché non approverai questo report:',
                other: 'Spiega perché non approverai questi report:',
            }),
            rejectReason: 'Motivo del rifiuto',
            selectTarget: 'Scegli il membro a cui rimandare questo report per la revisione:',
            lastApprover: 'Ultimo approvatore',
            submitter: 'Proponente',
            rejectedReportMessage: 'Questo rendiconto è stato rifiutato.',
            rejectedNextStep: 'Questo report è stato rifiutato. In attesa che tu risolva i problemi e lo invii di nuovo manualmente.',
            selectMemberError: 'Seleziona un membro a cui rimandare indietro questo report per rifiutarlo.',
            couldNotReject: 'Non è stato possibile rifiutare il report. Riprova.',
            couldNotRejectExpense: 'La spesa non può essere rifiutata perché potrebbe essere già stata spostata o rifiutata.',
        },
        moveExpenses: 'Sposta nel report',
        autoReport: 'Report automatico',
        autoReportDescription: 'Aggiungi alle bozze dei report a nome del dipendente',
        moveExpensesMaxTransactionsError: `I report sono limitati a ${CONST.REPORT.MAX_TRANSACTIONS} spese. Spostane alcune in un altro report.`,
        moveExpensesError: 'Non puoi spostare le spese di diaria nei report di altri spazi di lavoro, perché le tariffe di diaria possono variare tra gli spazi di lavoro.',
        submitReportTo: {
            sendExpense: 'Invia a chiunque',
            sendExpenseSubtitle: 'Invita chiunque su Expensify usando il suo indirizzo email o numero di telefono.',
            selectRecipientError: 'Seleziona o inserisci un destinatario per continuare.',
        },
        changeApprover: {
            title: 'Cambia approvatore',
            header: (workflowSettingLink: string) =>
                `Scegli un'opzione per cambiare l'approvatore di questo report. (Aggiorna le <a href="${workflowSettingLink}">impostazioni dello spazio di lavoro</a> per cambiarlo in modo permanente per tutti i report.)`,
            changedApproverMessage: (managerID: number) => `ha cambiato l’approvatore in <mention-user accountID="${managerID}"/>`,
            changedFinalApproverMessage: (managerID: number) => `ha cambiato l’approvatore finale in <mention-user accountID="${managerID}"/>`,
            reassignedApproverMessage: (managerID: number) => `ha riassegnato l'approvatore a <mention-user accountID="${managerID}"/> tramite un aggiornamento del flusso di lavoro`,
            reassignedApprovalMessage: (newApproverID: number, previousApproverID?: number) =>
                previousApproverID
                    ? `ha cambiato l’approvatore in <mention-user accountID="${newApproverID}"/>, ha saltato <mention-user accountID="${previousApproverID}"/>`
                    : `ha cambiato l’approvatore in <mention-user accountID="${newApproverID}"/>`,
            actions: {
                addApprover: 'Aggiungi approvatore',
                addApproverSubtitle: 'Aggiungi un ulteriore approvatore al flusso di approvazione esistente.',
                bypassApprovers: 'Ignora approvatori',
                bypassApproversSubtitle: 'Impostati come approvatore finale e salta tutti gli approvatori rimanenti.',
                reassignApprover: 'Riassegna approvatore',
                reassignApproverSubtitle: 'Salta l’approvatore attuale e assegna un nuovo approvatore.',
                reassignApproverPageHeader: 'Scegli un approvatore sostitutivo e poi segui il resto del flusso di approvazione.',
            },
            addApprover: {
                subtitle: 'Scegli un approvatore aggiuntivo per questo report prima che venga instradato attraverso il resto del flusso di approvazione.',
                bulkSubtitle: 'Scegli un approvatore aggiuntivo per questi report prima che li instradiamo attraverso il resto del flusso di approvazione.',
            },
            bulkSubtitle: "Scegli un'opzione per cambiare l'approvatore di questi report.",
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `Questo report è stato inviato a <mention-user>@${originalManager}</mention-user> invece che a te (il loro Delegato per le ferie) perché non fai parte della policy di questo report`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `Questo report è stato inviato a te invece che al tuo delegato per le vacanze <mention-user>@${delegate}</mention-user> perché non è un membro della policy di questo report`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `Questo report è stato inviato a <mention-user>@${originalManager}</mention-user> invece che al/la suo/a delegato/a per le vacanze <mention-user>@${delegate}</mention-user> perché non è membro della policy di questo report`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) =>
                `Questo resoconto è stato inviato a <mention-user>@${originalManager}</mention-user> per l'approvazione, dato che non puoi approvare i tuoi stessi resoconti`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `Questo resoconto ti è stato inviato per l'approvazione perché il tuo delegato per le vacanze, <mention-user>@${delegate}</mention-user>, non può approvare i propri resoconti`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `Questo report è stato inviato a <mention-user>@${originalManager}</mention-user> per l'approvazione, dato che il/la suo/a Delegato/a per le ferie, <mention-user>@${delegate}</mention-user>, non può approvare i propri report`,
        },
        chooseWorkspace: 'Scegli uno spazio di lavoro',
        routedDueToDEW: (to: string, reason?: string) => `report indirizzato a ${to}${reason ? ` perché ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `1 ora @ ${rate} / ora`,
                other: `${count} ore @ ${rate} / ora`,
            }),
            hrs: 'ore',
            hours: 'Ore',
            ratePreview: (rate: string) => `${rate} / ora`,
            amountTooLargeError: 'L’importo totale è troppo alto. Riduci le ore o abbassa la tariffa.',
        },
        correctRateError: "Correggi l'errore di tariffa e riprova.",
        AskToExplain: `. <a href="${CONST.CONCIERGE_EXPLAIN_LINK_PATH}">Spiega<sparkles-icon/></a>`,
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge ha associato questa spesa al fornitore <strong>${vendorName}</strong>`,
        duplicateNonDefaultWorkspacePerDiemError: 'Non puoi duplicare le spese di diaria tra diversi spazi di lavoro perché le tariffe potrebbero essere diverse tra gli spazi di lavoro.',
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? 'ha contrassegnato la spesa come "rimborsabile"' : 'ha contrassegnato la spesa come "non rimborsabile"'),
            billable: (value: boolean) => (value ? 'ha contrassegnato la spesa come "fatturabile"' : 'ha contrassegnato la spesa come "non fatturabile"'),
            tax: (value: string, isFirst: boolean) => (isFirst ? `imposta l’aliquota fiscale su "${value}"` : `aliquota fiscale a "${value}"`),
            reportName: (value: string) => `ha spostato questa spesa nel report "${value}"`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `imposta ${field} su "${value}"` : `${field} a "${value}"`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} tramite <a href="${route}">regole spese personali</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} tramite <a href="${route}">regole spazio di lavoro</a>`,
        },
        failedToAutoSubmitViaDEW: (reason: string) => `invio del resoconto non riuscito tramite <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">rimanda invii</a>. ${reason}`,
        failedToSubmitViaDEW: (reason: string) => `invio del rapporto non riuscito. ${reason}`,
        failedToAutoApproveViaDEW: (reason: string) =>
            `approvazione non riuscita tramite le <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regole dello spazio di lavoro</a>. ${reason}`,
        failedToApproveViaDEW: (reason: string) => `approvazione non riuscita. ${reason}`,
        cannotDuplicateDistanceExpense: 'Non puoi duplicare le spese chilometriche tra diversi spazi di lavoro perché le tariffe potrebbero essere diverse.',
        taxDisabledAlert: {
            title: 'Imposta disattivata',
            prompt: 'Abilita il monitoraggio delle imposte nello spazio di lavoro per modificare i dettagli della spesa o eliminare l’imposta da questa spesa.',
            confirmText: 'Elimina imposta',
        },
        bulkDuplicateLimit: `Puoi duplicare fino a ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} spese alla volta. Seleziona meno spese e riprova.`,
        deleted: 'Eliminato',
        deletePendingExpense: 'Elimina spesa in attesa',
        deleteConfirmationPendingBYOC: 'Sei sicuro di voler eliminare questa spesa? È in sospeso e potremmo importarla di nuovo se viene contabilizzata.',
        deleteConfirmationSomePendingBYOC: 'Sei sicuro di voler eliminare queste spese? Alcune sono in sospeso e potremmo importarle di nuovo se vengono contabilizzate.',
        categoryDisabledAlert: {
            title: 'Categoria disattivata',
            prompt: 'Attiva le categorie nello spazio di lavoro per modificare i dettagli della spesa o eliminare la categoria da questa spesa.',
            confirmText: 'Elimina categoria',
        },
        tagDisabledAlert: {
            title: 'Tag disattivato',
            prompt: 'Abilita le etichette nello spazio di lavoro per modificare i dettagli della spesa o eliminare l’etichetta da questa spesa.',
            confirmText: 'Elimina tag',
        },
        undeletedExpense: 'ha ripristinato questa spesa',
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `tariffe chilometriche aggiornate per il nuovo spazio di lavoro - ${policyName}`,
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} report`,
                other: (count: number) => `${formattedCount ?? count} report`,
            };
        },
        payViaABA: 'Paga tramite ABA',
        missingABADepositAccount: ({name}: {name: string}) => `${name} non ha un conto bancario in AUD. Chiedi loro di aggiungerne uno e riprova.`,
        submittersMissingABADepositAccount: 'Uno o più mittenti non hanno un conto bancario in AUD. Chiedi loro di aggiungerne uno e riprova.',
        waitForABAFile: 'Attendi mentre generiamo il file ABA.',
        successABAFile: 'Il tuo file ABA è stato generato! Se non è stato scaricato automaticamente, usa il pulsante qui sotto.',
        reportsWithNothingToPayViaABA: 'Uno o più report non hanno nulla da pagare, quindi non sono stati inclusi nel file ABA.',
        reportsLeftOutOfABAFile: 'Uno o più report non sono stati inclusi nel file ABA. Riprova più tardi.',
        editMultipleDescription: 'Le modifiche verranno applicate a tutte le spese e sovrascriveranno i valori impostati in precedenza.',
        updatedExpenses: () => ({
            one: 'Aggiornata 1 spesa',
            other: (count: number) => `Spese aggiornate: ${count}`,
        }),
        payViaABADifferentWorkspaces: 'Puoi pagare solo i report nello stesso spazio di lavoro.',
        nothingToPayViaABA: 'I report selezionati non hanno nulla da pagare, quindi non è stato creato alcun file ABA.',
    },
    transactionMerge: {
        listPage: {
            header: 'Unisci spese',
            noEligibleExpenseFound: 'Nessuna spesa idonea trovata',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>Non hai alcuna spesa che possa essere unita a questa. <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">Scopri di più</a> sulle spese idonee.</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}: {reportName: string}) =>
                `Seleziona una <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">spesa idonea</a> da unire a <strong>${reportName}</strong>.`,
        },
        receiptPage: {
            header: 'Seleziona ricevuta',
            pageTitle: 'Seleziona la ricevuta che vuoi conservare:',
        },
        detailsPage: {
            header: 'Seleziona i dettagli',
            pageTitle: 'Seleziona i dettagli che vuoi mantenere:',
            noDifferences: 'Nessuna differenza trovata tra le transazioni',
            pleaseSelectError: ({field}: {field: string}) => {
                const article = startsWithVowel(field) ? 'un' : 'a';
                return `Seleziona ${article} ${field}`;
            },
            pleaseSelectAttendees: 'Seleziona i partecipanti',
            selectAllDetailsError: 'Seleziona tutti i dettagli prima di continuare.',
        },
        confirmationPage: {
            header: 'Conferma i dettagli',
            pageTitle: 'Conferma i dettagli che vuoi mantenere. I dettagli che non mantieni verranno eliminati.',
            confirmButton: 'Unisci spese',
            sourceExpenseDeleted: 'Una di queste spese è stata eliminata, quindi non possono essere unite.',
        },
    },
    share: {
        shareToExpensify: 'Condividi su Expensify',
        messageInputLabel: 'Messaggio',
    },
    notificationPreferencesPage: {
        header: 'Preferenze di notifica',
        label: 'Avvisami dei nuovi messaggi',
        notificationPreferences: {
            always: 'Immediatamente',
            daily: 'Quotidiano',
            mute: 'Disattiva audio',
            hidden: 'Nascosto',
        },
    },
    loginField: {
        numberHasNotBeenValidated: 'Il numero non è stato convalidato. Fai clic sul pulsante per inviare di nuovo il link di convalida tramite SMS.',
        emailHasNotBeenValidated: "L'email non è stata convalidata. Fai clic sul pulsante per inviare di nuovo il link di convalida via SMS.",
    },
    avatarWithImagePicker: {
        uploadPhoto: 'Carica foto',
        removePhoto: 'Rimuovi foto',
        editImage: 'Modifica foto',
        viewPhoto: 'Vedi foto',
        imageUploadFailed: 'Caricamento immagine non riuscito',
        deleteWorkspaceError: 'Spiacenti, si è verificato un problema imprevisto durante l’eliminazione dell’avatar del tuo workspace',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `L'immagine selezionata supera la dimensione massima di caricamento di ${maxUploadSizeInMB} MB.`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `Carica un'immagine più grande di ${minHeightInPx}x${minWidthInPx} pixel e più piccola di ${maxHeightInPx}x${maxWidthInPx} pixel.`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `L’immagine del profilo deve essere di uno dei seguenti tipi: ${allowedExtensions.join(', ')}.`,
    },
    avatarPage: {
        title: 'Modifica immagine del profilo',
        upload: 'Carica',
        uploadPhoto: 'Carica foto',
        selectAvatar: 'Seleziona avatar',
        choosePresetAvatar: 'Oppure scegli un avatar personalizzato',
    },
    modal: {
        backdropLabel: 'Sfondo modale',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `In attesa che <strong>tu</strong> aggiunga delle spese.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `In attesa che <strong>${actor}</strong> aggiunga le spese.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `In attesa che un admin aggiunga delle spese.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `In attesa che <strong>tu</strong> invii le spese.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `In attesa che <strong>${actor}</strong> invii le spese.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `In attesa che un amministratore invii le spese.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `In attesa che <strong>tu</strong> lo contrassegni come completato.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `In attesa che <strong>${actor}</strong> lo contrassegni come completato.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `In attesa che un amministratore lo contrassegni come completato.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `Nessuna azione aggiuntiva richiesta!`,
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `Cambia lo spazio di lavoro del report per ulteriori azioni.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) =>
                `Puoi solo approvare in questo spazio di lavoro. Sposta questo report in un altro per inviarlo.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `Conto bancario in ${requiredDepositCurrency}` : 'conto bancario';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `In attesa che <strong>tu</strong> aggiunga un ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `In attesa che <strong>${actor}</strong> aggiunga un ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `In attesa che un amministratore aggiunga un ${account}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `il ${eta} di ogni mese` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `In attesa che le tue spese vengano inviate automaticamente${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `In attesa che le spese di <strong>${actor}</strong> vengano inviate automaticamente${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `In attesa che le spese di un amministratore vengano inviate automaticamente${formattedETA}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `In attesa che <strong>tu</strong> risolva i problemi.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `In attesa che <strong>${actor}</strong> risolva i problemi.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `In attesa che un amministratore risolva i problemi.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `In attesa che <strong>tu</strong> approvi la fattura.` : `In attesa che <strong>tu</strong> approvi le spese.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `In attesa che <strong>${actor}</strong> approvi la fattura.` : `In attesa che <strong>${actor}</strong> approvi le spese.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `In attesa dell’approvazione del conto da parte di un amministratore.` : `In attesa che un amministratore approvi le spese.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `In attesa che <strong>tu</strong> esporti questo report.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `In attesa che <strong>${actor}</strong> esporti questo resoconto.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `In attesa che un amministratore esporti questo report.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `In attesa che <strong>tu</strong> paghi questa fattura.` : `In attesa che <strong>tu</strong> rimborsi le spese.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `In attesa che <strong>${actor}</strong> paghi questa fattura.` : `In attesa che <strong>${actor}</strong> rimborsi le spese.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `In attesa che un amministratore paghi questa fattura.` : `In attesa che un amministratore paghi le spese.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `entro le ${eta}` : ` ${eta}`;
                }
                return `In attesa che il pagamento venga completato${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `entro le ${eta}` : ` ${eta}`;
                }
                return `In attesa che il pagamento annullato completi l'elaborazione${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `Pagamento in sospeso, attendi un altro aggiornamento.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `Ops! Sembra che tu stia inviando a <strong>te stesso</strong>. L’approvazione dei tuoi stessi report è <strong>vietata</strong> dal tuo workspace. Invia questo report a qualcun altro oppure contatta il tuo amministratore per cambiare la persona a cui lo invii.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Questo report è stato rifiutato. In attesa che <strong>tu</strong> risolva i problemi e lo invii di nuovo manualmente.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Questo resoconto è stato rifiutato. In attesa che <strong>${actor}</strong> risolva i problemi e lo invii di nuovo manualmente.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Questo report è stato rifiutato. In attesa che un amministratore sistemi i problemi e lo invii di nuovo manualmente.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) =>
                `In attesa che tu risolva i problemi. I tuoi amministratori hanno limitato l’invio di spese con violazioni.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Questo rendiconto non può essere inviato. Controlla i commenti per risolvere.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Questo resoconto non può essere approvato. Controlla i commenti per risolvere.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) => `In attesa che tu torni online per decidere i prossimi passi.`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: 'presto',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: 'più tardi oggi',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: 'domenica',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: 'il 1º e il 16 di ogni mese',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: 'l’ultimo giorno lavorativo del mese',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: "l'ultimo giorno del mese",
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: 'alla fine del tuo viaggio',
        },
        scheduleEta: {
            weekly: {monday: 'lunedì', tuesday: 'di martedì', wednesday: 'mercoledì', thursday: 'giovedì', friday: 'venerdì', saturday: 'sabato', sunday: 'di domenica'},
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `il ${firstDay} e il ${secondDay} di ogni mese`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `il ${firstDay} e l'ultimo giorno di ogni mese`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'l’ultimo lunedì del mese',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: "l'ultimo martedì del mese",
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'l’ultimo mercoledì del mese',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: "l'ultimo giovedì del mese",
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: "l'ultimo venerdì del mese",
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'l’ultimo sabato del mese',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: "l'ultima domenica del mese",
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: "Questo report verrà esportato dopo l'approvazione finale.",
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: 'Le spese rimborsabili verranno esportate quando questo report sarà pagato.',
        },
    },
    profilePage: {
        profile: 'Profilo',
        preferredPronouns: 'Pronomi preferiti',
        selectYourPronouns: 'Seleziona i tuoi pronomi',
        selfSelectYourPronoun: 'Seleziona il tuo pronome',
        emailAddress: 'Indirizzo email',
        setMyTimezoneAutomatically: 'Imposta automaticamente il mio fuso orario',
        timezone: 'Fuso orario',
        invalidFileMessage: "File non valido. Prova con un'immagine diversa.",
        avatarUploadFailureMessage: 'Si è verificato un errore durante il caricamento dell’avatar. Riprova.',
        online: 'Online',
        offline: 'Offline',
        syncing: 'Sincronizzazione',
        profileAvatar: 'Avatar profilo',
        customInstructions: 'Istruzioni personalizzate',
        copilotIntoAccount: "Copilot nell'account",
        seeChatHistory: 'Vedi cronologia chat',
        viewAgentHistory: 'Visualizza cronologia agente',
        publicSection: {
            title: 'Pubblico',
            subtitle: 'Questi dettagli vengono visualizzati nel tuo profilo pubblico. Chiunque può vederli.',
        },
        privateSection: {
            title: 'Privato',
            subtitle: 'Questi dettagli vengono utilizzati per i viaggi e i pagamenti. Non vengono mai mostrati sul tuo profilo pubblico.',
        },
        aiPromptSection: {
            title: 'Prompt IA',
            subtitle: 'Scrivi istruzioni personalizzate',
            prompt: 'Prompt',
            editPrompt: 'Modifica prompt',
            promptCannotBeEmpty: 'Il prompt non può essere vuoto',
            saved: 'Salvato',
        },
    },
    securityPage: {title: 'Sicurezza', subtitle: 'Tieni al sicuro il tuo account.', goToSecurity: 'Torna alla pagina di sicurezza'},
    shareCodePage: {
        title: 'Il tuo codice',
        subtitle: 'Invita membri su Expensify condividendo il tuo codice QR personale o il tuo link di riferimento.',
    },
    pronounsPage: {
        pronouns: 'Pronomi',
        isShownOnProfile: 'I tuoi pronomi vengono mostrati sul tuo profilo.',
        placeholderText: 'Cerca per vedere le opzioni',
    },
    contacts: {
        contactMethods: 'Metodi di contatto',
        featureRequiresValidate: 'Questa funzione richiede la verifica del tuo account.',
        validateAccount: 'Verifica il tuo account',
        helpText: ({email}: {email: string}) =>
            `Aggiungi più modi per accedere e inviare ricevute a Expensify.<br/><br/>Aggiungi un indirizzo email per inoltrare le ricevute a <a href="mailto:${email}">${email}</a> oppure aggiungi un numero di telefono per inviare ricevute tramite SMS al 47777 (solo numeri statunitensi).`,
        pleaseVerify: 'Verifica questo metodo di contatto.',
        getInTouch: 'Useremo questo metodo per contattarti.',
        enterSecurityCode: (contactMethod: string) => `Inserisci il codice di sicurezza inviato a ${contactMethod}. Dovrebbe arrivare entro uno o due minuti.`,
        setAsDefault: 'Imposta come predefinito',
        yourDefaultContactMethod:
            'Questo è il tuo metodo di contatto predefinito attuale. Prima di poterlo eliminare, devi scegliere un altro metodo di contatto e fare clic su “Imposta come predefinito”.',
        removeContactMethod: 'Rimuovi metodo di contatto',
        removeAreYouSure: 'Sei sicuro di voler rimuovere questo metodo di contatto? Questa azione non può essere annullata.',
        failedNewContact: 'Impossibile aggiungere questo metodo di contatto.',
        genericFailureMessages: {
            requestContactMethodValidateCode: 'Invio di un nuovo codice di sicurezza non riuscito. Attendi un momento e riprova.',
            validateSecondaryLogin: 'Codice di sicurezza errato o non valido. Riprova oppure richiedi un nuovo codice.',
            deleteContactMethod: 'Impossibile eliminare il metodo di contatto. Contatta Concierge per ricevere aiuto.',
            setDefaultContactMethod: 'Impossibile impostare un nuovo metodo di contatto predefinito. Contatta Concierge per ricevere assistenza.',
            setAlertContactMethod: 'Errore durante l’aggiornamento del metodo di contatto. Riprova.',
            addContactMethod: 'Impossibile aggiungere questo metodo di contatto. Contatta Concierge per assistenza.',
            enteredMethodIsAlreadySubmitted: 'Questo metodo di contatto esiste già',
            passwordRequired: 'password obbligatoria.',
            contactMethodRequired: 'Il metodo di contatto è obbligatorio',
            invalidContactMethod: 'Metodo di contatto non valido',
        },
        newContactMethod: 'Nuovo metodo di contatto',
        yourContactMethods: 'I tuoi metodi di contatto',
        alerts: 'Avvisi',
        usedForNotifications: 'Usato per le notifiche',
        usedForAlerts: `Usato per gli <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">avvisi urgenti</a>`,
        usedForNotificationsAndAlerts: `Usato per notifiche e <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">avvisi urgenti</a>`,
        useForAlerts: 'Usa per gli avvisi',
        goBackContactMethods: 'Torna ai metodi di contatto',
        integrationServerLogin: {
            title: 'Integrazioni',
            description: "Viene usato per l'API di Integration Server.",
            removeDescription: "Rimuovendo questo accesso, verrà revocato l'accesso dell'API di Integration Server.",
            partnerDescription: ({partnerName}: {partnerName: string}) => `Viene usato per l'integrazione con ${partnerName}.`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `Rimuovendo questo accesso, verrà revocato l'accesso dell'integrazione con ${partnerName}.`,
        },
        yourDefaultContactMethodRestrictedSwitch: 'Questo è il tuo metodo di contatto predefinito attuale. La tua azienda ne ha limitato la rimozione o la modifica.',
    },
    pronouns: {
        coCos: 'Co / Cos',
        eEyEmEir: 'E / Ey / Em / Eir',
        faeFaer: 'Fae / Faer',
        heHimHis: 'Lui / Egli / Suo',
        heHimHisTheyThemTheirs: 'Lui / Lo / Suo / Loro / Li / Loro',
        sheHerHers: 'Lei / La / Sua',
        sheHerHersTheyThemTheirs: 'Lei / Lei / Suo / Loro / Loro / Loro',
        merMers: 'Mer / Mers',
        neNirNirs: 'Ne / Nir / Nirs',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: 'Per / Pers',
        theyThemTheirs: 'They / Them / Theirs',
        thonThons: 'Tonno / Tonni',
        veVerVis: 'Ve / Ver / Vis',
        viVir: 'Vi / Vir',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Ze / Hir',
        callMeByMyName: 'Chiamami per nome',
    },
    displayNamePage: {
        headerTitle: 'Nome visualizzato',
        isShownOnProfile: 'Il tuo nome visualizzato viene mostrato sul tuo profilo.',
        isShownOnMemberProfile: 'Il nome visualizzato apparirà sul profilo del membro. Una volta salvato, solo il membro potrà modificarlo.',
    },
    timezonePage: {
        timezone: 'Fuso orario',
        isShownOnProfile: 'Il tuo fuso orario è visualizzato nel tuo profilo.',
        getLocationAutomatically: 'Determina automaticamente la tua posizione',
    },
    updateRequiredView: {
        updateRequired: 'Aggiornamento richiesto',
        pleaseInstall: 'Aggiorna alla versione più recente di New Expensify',
        pleaseInstallExpensifyClassic: 'Installa l’ultima versione di Expensify',
        toGetLatestChanges: 'Per mobile, scarica e installa la versione più recente. Per il web, aggiorna il browser.',
        newAppNotAvailable: 'Aggiorna ora e ci ringrazierai più tardi.',
        updateAvailable: 'Aggiornamento disponibile',
        pleaseRefresh: 'Aggiorna questa pagina per ottenere la versione più recente di Expensify.',
        refreshPage: 'Aggiorna pagina',
    },
    initialSettingsPage: {
        about: 'Informazioni',
        aboutPage: {
            description: 'La nuova app Expensify è creata da una community di sviluppatori open source da tutto il mondo. Aiutaci a costruire il futuro di Expensify.',
            appDownloadLinks: 'Link per scaricare l’app',
            viewKeyboardShortcuts: 'Visualizza le scorciatoie da tastiera',
            viewTheCode: 'Visualizza il codice',
            viewOpenJobs: 'Visualizza offerte aperte',
            reportABug: 'Segnala un bug',
            troubleshoot: 'Risolvi i problemi',
        },
        appDownloadLinks: {
            android: {
                label: 'Android',
            },
            ios: {
                label: 'iOS',
            },
        },
        troubleshoot: {
            clearCacheAndRestart: 'Cancella la cache e riavvia',
            description:
                '<muted-text>Usa gli strumenti qui sotto per risolvere i problemi con Expensify. Se riscontri dei problemi, <concierge-link>invia una segnalazione di bug</concierge-link>.</muted-text>',
            confirmResetDescription: 'Tutti i messaggi in bozza non inviati andranno persi, ma il resto dei tuoi dati è al sicuro.',
            resetAndRefresh: 'Reimposta e aggiorna',
            clientSideLogging: 'Registrazione lato client',
            noLogsToShare: 'Nessun log da condividere',
            useProfiling: 'Usa il profiling',
            profileTrace: 'Traccia profilo',
            results: 'Risultati',
            testingPreferences: 'Preferenze di test',
            server: 'Server',
            servers: {
                production: {label: 'Produzione', description: "L'ambiente live che vedono gli utenti reali"},
                staging: {label: 'Staging', description: 'Copia della produzione. Usata per la validazione finale'},
                qa: {label: 'QA', description: 'Ambiente sperimentale usato per i test'},
            },
            confirmServerChangeDescription: 'Passando a questo server, uscirai dal tuo account e perderai tutte le modifiche offline.',
            serverPinnedDescription: 'Questa build comunica sempre con un solo server, quindi non può essere modificato qui.',
            forceOffline: 'Forza offline',
            simulatePoorConnection: 'Simula una connessione Internet scadente',
            simulateFailingNetworkRequests: 'Simula le richieste di rete non riuscite',
            authenticationStatus: 'Stato di autenticazione',
            deviceCredentials: 'Credenziali del dispositivo',
            invalidate: 'Rendi non valido',
            destroy: 'Distruggi',
            maskExportOnyxStateData: 'Offusca i dati sensibili dei membri durante l’esportazione dello stato di Onyx',
            exportOnyxState: 'Esporta stato Onyx',
            importOnyxState: 'Importa stato Onyx',
            testCrash: 'Test arresto anomalo',
            resetToOriginalState: 'Reimposta allo stato originale',
            usingImportedState: 'Stai utilizzando uno stato importato. Premi qui per cancellarlo.',
            debugMode: 'Modalità debug',
            invalidFile: 'File non valido',
            invalidFileDescription: 'Il file che stai tentando di importare non è valido. Riprova.',
            invalidateWithDelay: 'Invalidare con ritardo',
            leftHandNavCache: 'Cache di navigazione sinistra',
            clearleftHandNavCache: 'Pulisci',
            softKillTheApp: "Termina dolcemente l'app",
            testBusinessBankAccount: 'Verifica conto bancario aziendale in USD',
            testPersonalBankAccount: 'Verifica conto bancario personale in USD',
            kill: 'Termina',
            sentryDebug: 'Debug Sentry',
            sentrySendDescription: 'Invia dati a Sentry',
            sentryDebugDescription: 'Registra le richieste Sentry nella console',
            sentryHighlightedSpanOps: 'Nomi degli intervalli evidenziati',
            sentryHighlightedSpanOpsPlaceholder: 'ui.interaction.click, navigazione, ui.load',
            showBranchNameInTitle: 'Mostra nome del ramo nel titolo del browser',
            hideEnvironmentBadge: 'Nascondi badge dell’ambiente',
            betaOverrides: 'Sostituzioni delle beta',
            betaOverridesDescription:
                'Le sostituzioni si applicano solo a questo dispositivo e influiscono solo sui controlli del frontend. Una beta mantiene una sostituzione solo finché differisce dalle beta del tuo account, quindi riportandola indietro la sostituzione viene rimossa. «Reimposta tutte le sostituzioni» ripristina i valori del tuo account. Alcune beta sono controllate anche dal backend, quindi possono comunque fallire a livello di richiesta.',
            resetAllOverrides: 'Reimposta tutte le sostituzioni',
            overridden: 'Sostituita',
            qaAuth: 'Autenticazione QA (Cloudflare)',
            qaAuthRunProbe: 'Esegui probe',
            qaAuthSession: 'Sessione di autenticazione QA',
            qaAuthClearSession: 'Cancella sessione',
            qaAuthStatusSuccess: 'Probe riuscito',
            qaAuthStatusReauthRequired: 'Session scaduta: esegui di nuovo per accedere',
            qaAuthStatusSignInFailed: 'Accesso non completato: esegui di nuovo per riprovare',
            qaAuthStatusError: 'Sondaggio non riuscito',
        },
        security: 'Sicurezza',
        signOut: 'Esci',
        restoreStashed: 'Ripristina accesso nascosto',
        signOutConfirmationText: 'Perderai tutte le modifiche offline se esci.',
        saveReceiptsConfirmation: {
            title: 'Salvare le tue ricevute?',
            prompt: ({count}: {count: number}) => ({
                one: "C'è ancora 1 ricevuta in fase di caricamento. Se esci ora, la salveremo nelle tue foto così potrai aggiungerla a una nuova spesa più tardi.",
                other: `Ci sono ancora ${count} ricevute in fase di caricamento. Se esci ora, le salveremo nelle tue foto così potrai aggiungerle a una nuova spesa più tardi.`,
            }),
            confirm: 'Salva ed esci',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: 'Salvare le tue ricevute?',
            prompt: ({count}: {count: number}) => ({
                one: "C'è ancora 1 ricevuta in fase di caricamento. Se esci ora, la salveremo nelle tue foto così potrai aggiungerla a una nuova spesa più tardi. Perderai tutte le altre modifiche offline.",
                other: `Ci sono ancora ${count} ricevute in fase di caricamento. Se esci ora, le salveremo nelle tue foto così potrai aggiungerle a una nuova spesa più tardi. Perderai tutte le altre modifiche offline.`,
            }),
            confirm: 'Salva ed esci',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `Leggi i <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termini di servizio</a> e l’<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Informativa sulla privacy</a>.`,
        help: 'Aiuto',
        whatIsNew: 'Novità',
        accountSettings: 'Impostazioni account',
        account: 'Account',
        general: 'Generale',
        talkToAHuman: 'Parla con una persona',
        helpPage: {
            title: 'Aiuto e supporto',
            description: 'Siamo qui per aiutarti, a qualsiasi ora.',
            talkToAHumanDescription: 'Ricevi assistenza da una persona reale',
            helpSite: 'Sito di assistenza',
            helpSiteDescription: 'Articoli, tutorial e altro',
            conciergeChat: 'Concierge',
            conciergeChatDescription: 'Il tuo agente IA personale',
            accountManager: 'Responsabile account',
            yourAccountManager: 'Il tuo account manager',
            accountManagerDescription: 'Fai domande e ottieni assistenza clienti',
            partnerManager: 'Responsabile partner',
            yourPartnerManager: 'Il tuo partner manager',
            partnerManagerDescription: 'Massimizza la tua partnership e genera referral',
            guideDescription: 'Il tuo account executive',
            approvedPartnerTeamTitle: 'Incontra il tuo team partner Approved!',
            approvedPartnerTeamDescription:
                'Un team dedicato che ti aiuta a far crescere il tuo studio, ad attivare i clienti più velocemente e a ottenere supporto di esperti ogni volta che ne hai bisogno.',
            accountExecutive: 'Account Executive',
            accountExecutiveDescription: 'Configura correttamente i clienti',
            moreResources: 'Altre risorse',
        },
    },
    closeAccountPage: {
        closeAccount: 'Chiudi account',
        reasonForLeavingPrompt: 'Ci dispiacerebbe vederti andare via! Potresti gentilmente dirci il motivo, così possiamo migliorarci?',
        enterMessageHere: 'Inserisci il messaggio qui',
        closeAccountWarning: 'La chiusura del tuo account non può essere annullata.',
        closeAccountPermanentlyDeleteData: 'Sei sicuro di voler eliminare il tuo account? Questo eliminerà in modo permanente tutte le spese in sospeso.',
        enterDefaultContactToConfirm: 'Inserisci il tuo metodo di contatto predefinito per confermare che desideri chiudere il tuo account. Il tuo metodo di contatto predefinito è:',
        enterDefaultContact: 'Inserisci il tuo metodo di contatto predefinito',
        defaultContact: 'Metodo di contatto predefinito:',
        enterYourDefaultContactMethod: 'Inserisci il tuo metodo di contatto predefinito per chiudere il tuo account.',
    },
    mergeAccountsPage: {
        mergeAccount: 'Unisci account',
        accountDetails: {
            accountToMergeInto: (login: string) => `Inserisci l’account che vuoi unire a <strong>${login}</strong>.`,
            notReversibleConsent: 'Capisco che questa operazione non è reversibile',
        },
        accountValidate: {
            confirmMerge: 'Sei sicuro di voler unire gli account?',
            mergeIsIrreversible: (login: string) =>
                `Unire i tuoi account è irreversibile. Tutte le spese e i report di <strong>${login}</strong>, incluse le bozze e le spese non riportate, verranno spostati sull’account che manterrai.`,
            enterSecurityCode: (login: string) => `Per continuare, inserisci il codice di sicurezza inviato a <strong>${login}</strong>.`,
            errors: {incorrectSecurityCode: 'Codice di sicurezza errato o non valido. Riprova oppure richiedi un nuovo codice.', fallback: 'Si è verificato un errore. Riprova più tardi.'},
        },
        mergeSuccess: {
            accountsMerged: 'Account uniti!',
            description: (from: string, to: string) =>
                `<muted-text><centered-text>Hai unito correttamente tutti i dati da <strong>${from}</strong> a <strong>${to}</strong>. D’ora in poi puoi usare qualsiasi dei due login per questo account.</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: 'Ci stiamo lavorando',
            limitedSupport: 'Al momento non supportiamo ancora l’unione degli account in New Expensify. Esegui questa operazione su Expensify Classic.',
            reachOutForHelp: '<muted-text><centered-text>Sentiti liberə di <concierge-link>contattare Concierge</concierge-link> se hai domande!</centered-text></muted-text>',
            goToExpensifyClassic: 'Vai a Expensify Classic',
        },
        mergePendingDomainAdmin: {
            heading: 'Email con dominio limitato',
            description: '<muted-text><centered-text>Un amministratore di dominio è stato avvisato per approvare la richiesta di unione degli account.</centered-text></muted-text>',
            gotIt: 'Ricevuto',
        },
        mergeFailureSAMLDomainControlDescription: (email: string) =>
            `<muted-text><centered-text>Non puoi unire <strong>${email}</strong> perché è gestito da <strong>${email.split('@').at(1) ?? ''}</strong>. <concierge-link>Contatta Concierge</concierge-link> per ricevere assistenza.</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email: string) =>
            `<muted-text><centered-text>Non puoi unire <strong>${email}</strong> ad altri account perché l’amministratore del tuo dominio l’ha impostata come accesso principale. Unisci invece gli altri account a questa.</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email: string) =>
                `<muted-text><centered-text>Non puoi unire gli account perché <strong>${email}</strong> ha l’autenticazione a due fattori (2FA) abilitata. Disabilita la 2FA per <strong>${email}</strong> e riprova.</centered-text></muted-text>`,
            learnMore: 'Scopri di più sull’unione degli account.',
        },
        mergeFailureAccountLockedDescription: (email: string) =>
            `<muted-text><centered-text>Non puoi unire <strong>${email}</strong> perché è bloccata. <concierge-link>Contatta Concierge</concierge-link> per assistenza.</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email: string, contactMethodLink: string) =>
            `<muted-text><centered-text>Non puoi unire gli account perché <strong>${email}</strong> non ha un account Expensify. <a href="${contactMethodLink}">Aggiungilo come metodo di contatto</a> invece.</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email: string) =>
            `<muted-text><centered-text>Non puoi unire <strong>${email}</strong> ad altri account. Unisci invece gli altri account a questo.</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email: string) =>
            `<muted-text><centered-text>Non puoi unire account in <strong>${email}</strong> perché questo account possiede una relazione di fatturazione con fattura emessa.</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: 'Riprova più tardi',
            description: 'Sono stati effettuati troppi tentativi di unire gli account. Riprova più tardi.',
        },
        mergeFailureUnvalidatedAccount: {
            description: 'Non puoi unire in altri account perché non è convalidato. Convalida l’account e riprova.',
        },
        mergeFailureSelfMerge: {
            description: 'Non puoi unire un conto con se stesso.',
        },
        mergeFailureGenericHeading: 'Impossibile unire gli account',
    },
    lockAccountPage: {
        reportSuspiciousActivity: 'Segnala attività sospetta',
        lockAccount: 'Blocca account',
        lockMyAccount: 'Blocca il mio account',
        unlockAccount: 'Sblocca conto',
        pendingUnlockRequest: 'Richiesta di sblocco in sospeso',
        findYourSituation: 'La maggior parte dei problemi non richiede il blocco del tuo account! Trova la tua situazione qui sotto:',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">Carta smarrita o addebiti non riconosciuti</a>: Annulla la tua carta e contatta Concierge per contestare le transazioni sconosciute.',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">Accesso non autorizzato all’account</a>: Blocca il tuo account qui sotto. Questo blocca le nuove transazioni con la Carta Expensify, gli ordini di carte e le modifiche all’account. Se sei un amministratore di dominio, sospende anche tutta l’attività delle carte a livello di dominio e le azioni amministrative.',
        securityTeamFollowUp: 'Il nostro team di sicurezza ti ricontatterà da <a href="mailto:risk@expensify.com">risk@expensify.com</a> dopo il blocco.',
        areYouSure: 'Sei sicuro di voler bloccare il tuo account Expensify?',
        onceLocked: 'Una volta bloccato, il tuo account sarà limitato in attesa di una richiesta di sblocco e di una revisione di sicurezza',
        unlockTitle: 'Abbiamo ricevuto la tua richiesta',
        unlockDescription: 'Esamineremo l’account per verificare che sia sicuro sbloccarlo e ti contatteremo tramite Concierge per qualsiasi domanda.',
    },
    failedToLockAccountPage: {
        failedToLockAccount: 'Impossibile bloccare l’account',
        failedToLockAccountDescription: `Non siamo riusciti a bloccare il tuo account. Chatta con Concierge per risolvere questo problema.`,
        chatWithConcierge: 'Chatta con Concierge',
    },
    unlockAccountPage: {
        accountLocked: 'Account bloccato',
        yourAccountIsLocked: 'Il tuo account è bloccato',
        chatToConciergeToUnlock: 'Chatta con Concierge per risolvere i problemi di sicurezza e sbloccare il tuo account.',
        chatWithConcierge: 'Chatta con Concierge',
    },
    deviceManagementPage: {
        title: 'Gestione dei dispositivi',
        description:
            'Gestisci tutti i dispositivi su cui hai effettuato l\'accesso con il tuo account Expensify. <a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">Scopri di più</a>.',
        revoke: 'Revoca',
        unknownDevice: 'Dispositivo Sconosciuto',
        signOutAllDevices: 'Esci da tutti i dispositivi',
        signOutAllDevicesConfirmation: 'Uscirai da tutti i dispositivi, incluso questo. Dovrai accedere di nuovo per usare Expensify.',
        signOutAllDevicesError: 'Non è stato possibile disconnetterti da tutti i dispositivi. Riprova.',
        signOutAllDevicesSuccess: 'Hai effettuato la disconnessione da tutti i dispositivi.',
    },
    twoFactorAuth: {
        headerTitle: 'Autenticazione a due fattori',
        twoFactorAuthEnabled: 'Autenticazione a due fattori abilitata',
        whatIsTwoFactorAuth:
            'L’autenticazione a due fattori (2FA) contribuisce a mantenere il tuo account al sicuro. Quando effettui l’accesso, dovrai inserire un codice generato dalla tua app di autenticazione preferita.',
        disableTwoFactorAuth: 'Disattiva l’autenticazione a due fattori',
        explainProcessToRemove: 'Per disabilitare l’autenticazione a due fattori (2FA), inserisci un codice valido dalla tua app di autenticazione.',
        explainProcessToRemoveWithRecovery: 'Per disabilitare l’autenticazione a due fattori (2FA), inserisci un codice di recupero valido.',
        disabled: "L'autenticazione a due fattori è ora disattivata",
        noAuthenticatorApp: 'Non sarà più necessaria un’app di autenticazione per accedere a Expensify.',
        stepCodes: 'Codici di recupero',
        keepCodesSafe: 'Conserva questi codici al sicuro!',
        codesLoseAccess: Str.dedent(`
            Se perdi l’accesso alla tua app di autenticazione e non hai questi codici, verrà bloccato l’accesso al tuo account.<br><br>
            <strong>Nota</strong>: l’abilitazione della 2FA ti disconnette da tutte le altre sessioni.
        `),
        stepVerify: 'Verifica',
        scanCode: 'Scansiona il codice QR usando il tuo',
        authenticatorApp: 'app di autenticazione',
        addKey: 'Oppure aggiungi questa chiave segreta alla tua app di autenticazione:',
        secretKey: 'chiave segreta',
        enterCode: 'Quindi inserisci il codice a sei cifre generato dalla tua app di autenticazione.',
        stepSuccess: 'Completato',
        enabled: 'Autenticazione a due fattori abilitata',
        congrats: 'Complimenti! Ora hai quella sicurezza extra.',
        copy: 'Copia',
        disable: 'Disattiva',
        enableTwoFactorAuth: "Abilita l'autenticazione a due fattori",
        pleaseEnableTwoFactorAuth: 'Abilita l’autenticazione a due fattori.',
        twoFactorAuthIsRequiredDescription: 'Per motivi di sicurezza, Xero richiede l’autenticazione a due fattori per connettere l’integrazione.',
        twoFactorAuthIsRequiredForAdminsHeader: 'Autenticazione a due fattori richiesta',
        twoFactorAuthIsRequiredForAdminsTitle: 'Abilita l’autenticazione a due fattori',
        twoFactorAuthIsRequiredXero: 'La tua connessione contabile Xero richiede l’autenticazione a due fattori.',
        twoFactorAuthIsRequiredCompany: 'La tua azienda richiede l’autenticazione a due fattori (2FA).',
        twoFactorAuthCannotDisable: "Impossibile disabilitare l'autenticazione a due fattori",
        twoFactorAuthRequired: 'Per la connessione a Xero è richiesta l’autenticazione a due fattori (2FA) e non può essere disattivata.',
        replaceDevice: 'Sostituisci dispositivo',
        replaceDeviceTitle: 'Sostituisci dispositivo a due fattori',
        verifyOldDeviceTitle: 'Verifica il vecchio dispositivo',
        verifyOldDeviceDescription: 'Inserisci il codice a sei cifre dalla tua attuale app di autenticazione per confermare che hai accesso ad essa.',
        verifyOldDeviceDescriptionWithRecovery: 'Inserisci un codice di recupero valido per confermare che hai accesso al tuo account.',
        verifyNewDeviceTitle: 'Configura nuovo dispositivo',
        verifyNewDeviceDescription: 'Scansiona il codice QR con il tuo nuovo dispositivo, poi inserisci il codice per completare la configurazione.',
        downloadCodes: 'Scarica codici',
        copyCodes: 'Copia codici',
        enable2FA: 'Abilita',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: 'Inserisci il tuo codice di recupero',
            incorrectRecoveryCode: 'Codice di recupero non corretto. Riprova.',
        },
        useRecoveryCode: 'Usa codice di recupero',
        recoveryCode: 'Codice di recupero',
        use2fa: 'Usa il codice di autenticazione a due fattori',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: 'Inserisci il tuo codice di autenticazione a due fattori',
            incorrect2fa: 'Codice di autenticazione a due fattori non corretto. Riprova.',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: 'Password aggiornata!',
        allSet: 'Tutto pronto. Conserva al sicuro la tua nuova password.',
    },
    privateNotes: {
        title: 'Note private',
        personalNoteMessage: 'Tieni qui le note su questa chat. Solo tu puoi aggiungere, modificare o visualizzare queste note.',
        sharedNoteMessage: 'Tieni traccia delle note su questa chat qui. I dipendenti Expensify e gli altri membri con dominio team.expensify.com possono visualizzare queste note.',
        composerLabel: 'Note',
        myNote: 'La mia nota',
        error: {
            genericFailureMessage: 'Impossibile salvare le note private',
        },
    },
    billingCurrency: {
        error: {
            securityCode: 'Inserisci un codice di sicurezza valido',
        },
        securityCode: 'Codice di sicurezza',
        changeBillingCurrency: 'Cambia valuta di fatturazione',
        changePaymentCurrency: 'Modifica valuta di pagamento',
        paymentCurrency: 'Valuta di pagamento',
        paymentCurrencyDescription: 'Seleziona una valuta standardizzata a cui convertire tutte le spese personali',
        note: `Nota: cambiare la valuta di pagamento può influire sull’importo che pagherai per Expensify. Per tutti i dettagli, consulta la nostra <a href="${CONST.PRICING}">pagina dei prezzi</a>.`,
    },
    addDebitCardPage: {
        addADebitCard: 'Aggiungi una carta di debito',
        nameOnCard: 'Nome sulla carta',
        debitCardNumber: 'Numero carta di debito',
        expiration: 'Data di scadenza',
        expirationDate: 'MMYY',
        cvv: 'CVV',
        billingAddress: 'Indirizzo di fatturazione',
        growlMessageOnSave: 'La tua carta di debito è stata aggiunta con successo',
        expensifyPassword: 'Password Expensify',
        error: {
            invalidName: 'Il nome sulla carta non può contenere &lt; o &gt;',
            addressZipCode: 'Inserisci un codice postale valido',
            debitCardNumber: 'Inserisci un numero di carta di debito valido',
            expirationDate: 'Seleziona una data di scadenza valida',
            securityCode: 'Inserisci un codice di sicurezza valido',
            addressStreet: 'Inserisci un indirizzo di fatturazione valido che non sia una casella postale',
            addressState: 'Seleziona uno stato',
            addressCity: 'Inserisci una città',
            genericFailureMessage: 'Si è verificato un errore durante l’aggiunta della tua carta. Riprova.',
            password: 'Inserisci la tua password Expensify',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: 'Aggiungi carta di pagamento',
        nameOnCard: 'Nome sulla carta',
        paymentCardNumber: 'Numero carta',
        expiration: 'Data di scadenza',
        expirationDate: 'MM/AA',
        cvv: 'CVV',
        billingAddress: 'Indirizzo di fatturazione',
        growlMessageOnSave: 'La tua carta di pagamento è stata aggiunta correttamente',
        expensifyPassword: 'Password Expensify',
        error: {
            invalidName: 'Il nome sulla carta non può contenere &lt; o &gt;',
            addressZipCode: 'Inserisci un codice postale valido',
            paymentCardNumber: 'Inserisci un numero di carta valido',
            expirationDate: 'Seleziona una data di scadenza valida',
            securityCode: 'Inserisci un codice di sicurezza valido',
            addressStreet: 'Inserisci un indirizzo di fatturazione valido che non sia una casella postale',
            addressState: 'Seleziona uno stato',
            addressCity: 'Inserisci una città',
            genericFailureMessage: 'Si è verificato un errore durante l’aggiunta della tua carta. Riprova.',
            password: 'Inserisci la tua password Expensify',
        },
    },
    personalCard: {
        addPersonalCard: 'Aggiungi carta personale',
        addCompanyCard: 'Aggiungi carta aziendale',
        lookingForCompanyCards: 'Devi aggiungere carte aziendali?',
        lookingForCompanyCardsDescription: 'Collega le tue carte da oltre 10.000 banche in tutto il mondo.',
        personalCardAdded: 'Carta personale aggiunta!',
        personalCardAddedDescription: 'Congratulazioni, inizieremo a importare le transazioni dalla tua carta.',
        isPersonalCard: 'È una carta personale?',
        thisIsPersonalCard: 'Questa è una carta personale',
        thisIsCompanyCard: 'Questa è una carta aziendale',
        askAdmin: 'Chiedi al tuo amministratore',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `Se sì, ottimo! Ma se è una carta <strong>aziendale</strong>, ${isAdmin ? 'assegnala dal tuo spazio di lavoro.' : 'chiedi al tuo amministratore di assegnartela dallo spazio di lavoro.'}`,
        bankConnectionError: 'Problema di connessione bancaria',
        bankConnectionDescription: 'Riprova ad aggiungere le tue carte. Altrimenti puoi',
        connectWithPlaid: 'connetterti tramite Plaid.',
        fixCard: 'Correggi carta',
        brokenConnection: 'La connessione della tua carta è interrotta.',
        conciergeBrokenConnection: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `La connessione della tua carta ${cardName} non funziona. <a href="${connectionLink}">Accedi alla tua banca</a> per sistemare la carta.`
                : `La connessione della tua carta ${cardName} non funziona. Accedi alla tua banca per sistemare la carta.`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `La connessione della tua ${cardName} è interrotta da 30 giorni. <a href="${connectionLink}">Accedi alla tua banca</a> per sistemarla oppure <a href="${connectionLink}">rimuovi la carta</a> se non la usi più. Non perderai le spese già inviate se la rimuovi.`
                : `La connessione della tua ${cardName} è interrotta da 30 giorni. Accedi alla tua banca per sistemarla oppure rimuovi la carta se non la usi più. Non perderai nessuna spesa inviata se la rimuovi.`,
        addAdditionalCards: 'Aggiungi altre carte',
        upgradeDescription: 'Devi aggiungere altre carte? Crea uno spazio di lavoro per aggiungere carte personali o assegnare carte aziendali a tutto il team.',
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) => `<muted-text>Disponibile nel piano Collect, <strong>${formattedPrice}</strong> per membro al mese.</muted-text>`,
        note: (subscriptionLink: string) =>
            `<muted-text>Crea uno spazio di lavoro per usare questa funzione, o <a href="${subscriptionLink}">scopri di più</a> su piani e prezzi.</muted-text>`,
        workspaceCreated: 'Spazio di lavoro creato',
        newWorkspace: 'Hai creato uno spazio di lavoro!',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>Ora puoi aggiungere altre carte. <a href="${subscriptionLink}">Visualizza l'abbonamento</a> per i dettagli.</centered-text>`,
    },
    walletPage: {
        balance: 'Saldo',
        paymentMethodsTitle: 'Metodi di pagamento',
        setDefaultConfirmation: 'Imposta metodo di pagamento predefinito',
        setDefaultSuccess: 'Metodo di pagamento predefinito impostato!',
        deleteAccount: 'Elimina account',
        deleteConfirmation: 'Sei sicuro di voler eliminare questo account?',
        editNickname: 'Modifica soprannome',
        nickname: 'Nickname',
        editNicknameInstruction: 'Dai al conto bancario un nome descrittivo che lo distingua dagli altri.',
        deleteCard: 'Elimina carta',
        deleteCardConfirmation:
            'Tutte le transazioni con carta non inviate, incluse quelle nei report aperti, verranno rimosse. Sei sicuro di voler eliminare questa carta? Non puoi annullare questa azione.',
        error: {
            notOwnerOfBankAccount: "Si è verificato un errore durante l'impostazione di questo conto bancario come metodo di pagamento predefinito",
            invalidBankAccount: 'Questo conto bancario è temporaneamente sospeso',
            notOwnerOfFund: 'Si è verificato un errore durante l’impostazione di questa carta come metodo di pagamento predefinito',
            setDefaultFailure: 'Qualcosa è andato storto. Chatta con Concierge per ulteriore assistenza.',
        },
        addBankAccountFailure: 'Si è verificato un errore imprevisto durante il tentativo di aggiungere il tuo conto bancario. Riprova.',
        getPaidFaster: 'Ricevi i pagamenti più velocemente',
        addPaymentMethod: 'Aggiungi un metodo di pagamento per inviare e ricevere pagamenti direttamente nell’app.',
        getPaidBackFaster: 'Ricevi i rimborsi più velocemente',
        secureAccessToYourMoney: 'Accesso sicuro al tuo denaro',
        receiveMoney: 'Ricevi denaro nella tua valuta locale',
        expensifyWallet: 'Portafoglio Expensify (Beta)',
        sendAndReceiveMoney: 'Invia e ricevi denaro con gli amici. Solo conti bancari USA.',
        enableWallet: 'Abilita portafoglio',
        addBankAccountToSendAndReceive: 'Aggiungi un conto bancario per effettuare o ricevere pagamenti.',
        addDebitOrCreditCard: 'Aggiungi carta di debito o di credito',
        cardInactive: 'Inattivo',
        assignedCards: 'Carte',
        assignedCardsDescription: 'Le transazioni delle carte assegnate si sincronizzano automaticamente.',
        addVirtualCardPersonalDetails: {
            subtitle: 'Inserisci i tuoi dati personali per iniziare a usare la tua carta',
            cta: 'Aggiungi dettagli',
        },
        expensifyCard: 'Carta Expensify',
        walletActivationPending: 'Stiamo verificando le tue informazioni. Riprova tra qualche minuto!',
        walletActivationFailed: 'Sfortunatamente, il tuo portafoglio non può essere abilitato in questo momento. Chatta con Concierge per ulteriore assistenza.',
        addYourBankAccount: 'Aggiungi il tuo conto bancario',
        addBankAccountBody: 'Colleghiamo il tuo conto bancario a Expensify così sarà più facile che mai inviare e ricevere pagamenti direttamente nell’app.',
        chooseYourBankAccount: 'Scegli il tuo conto bancario',
        chooseAccountBody: 'Assicurati di selezionare quello giusto.',
        confirmYourBankAccount: 'Conferma il tuo conto bancario',
        personalBankAccounts: 'Conti bancari personali',
        businessBankAccounts: 'Conti bancari aziendali',
        shareBankAccount: 'Condividi conto bancario',
        bankAccountShared: 'Conto bancario condiviso',
        shareBankAccountTitle: 'Seleziona gli amministratori con cui condividere questo conto bancario:',
        shareBankAccountSuccess: 'Conto bancario condiviso!',
        shareBankAccountSuccessDescription: 'Gli amministratori selezionati riceveranno un messaggio di conferma da Concierge.',
        shareBankAccountFailure: 'Si è verificato un errore imprevisto durante il tentativo di condividere il conto bancario. Riprova.',
        shareBankAccountEmptyTitle: 'Nessun amministratore disponibile',
        shareBankAccountEmptyDescription: 'Non ci sono amministratori dello spazio di lavoro con cui puoi condividere questo conto bancario.',
        shareBankAccountNoAdminsSelected: 'Seleziona un amministratore prima di continuare',
        unshareBankAccount: 'Rimuovi condivisione conto bancario',
        unshareBankAccountDescription:
            'Tutte le persone elencate di seguito hanno accesso a questo conto bancario. Puoi revocare l’accesso in qualsiasi momento. Completeremo comunque tutti i pagamenti in corso.',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) => `${admin} perderà l’accesso a questo conto bancario aziendale. Completeremo comunque tutti i pagamenti in corso.`,
        reachOutForHelp: 'Viene utilizzata con la Carta Expensify. <concierge-link>Contatta Concierge</concierge-link> se hai bisogno di interrompere la condivisione.',
        unshareErrorModalTitle: 'Impossibile annullare la condivisione del conto bancario',
        travelCVV: {
            title: 'CVV di viaggio',
            subtitle: 'Usa questo quando prenoti viaggi',
            description: 'Usa questa carta per le tue prenotazioni con Expensify Travel. Verrà visualizzata come “Travel Card” al momento del pagamento.',
        },
        chaseAccountNumberDifferent: 'Perché il mio numero di conto è diverso?',
        cardLastSynced: (relativeDate: string) => `Sincronizzato il ${relativeDate}`,
        cardNeverSynced: 'Mai sincronizzato',
        cardStatus: {
            active: 'Attiva',
            inactive: 'Inattivo',
            fixConnection: 'Sistema questa connessione per favore',
            fixConnectionIn: (companyCardsRoute: string) => `Correggi questa connessione in <a href="${companyCardsRoute}">carte aziendali</a>`,
            askAdminToFixConnection: 'Chiedi a un amministratore di correggere questa connessione',
            reconnectBank: 'La connessione con la tua banca deve essere nuovamente autenticata',
            pending: 'In sospeso',
        },
        bankAccountStatus: {
            active: 'Attiva',
            incomplete: 'Incompleto',
            pending: 'In sospeso',
            verifying: 'Verifica in corso',
            reviewingDocumentation: 'Stiamo esaminando la tua documentazione',
            finishAddingBankAccount: 'Completa l’aggiunta del conto bancario',
            finish: 'Fine',
            confirmTestTransactions: 'Conferma le transazioni di prova',
            accountRequiresAttention: 'Questo conto richiede attenzione',
            unlock: 'Sblocca',
            plaidBrokenReconnect: 'Sistema la connessione Plaid per un limite della Carta Expensify più preciso',
            plaidConnectForLimit: 'Connettiti a Plaid per un limite della Carta Expensify più preciso',
            connect: 'Connetti',
        },
        linkPlaid: {
            title: 'Connetti a Plaid',
            successHeading: 'Connessione riuscita',
            successDescription: 'Grazie per esserti connesso a Plaid!',
            failureHeading: 'Connessione non riuscita',
            failureDescription: '<muted-text>Riprova oppure <concierge-link>contatta Concierge</concierge-link>.</muted-text>',
            wrongAccountHeading: 'Conto bancario errato',
            wrongAccountDescription: 'Seleziona il conto bancario corrispondente in Plaid.',
        },
        wiseOnboarding: {
            confirmationTitle: 'Verifichiamo che sia tutto corretto',
            representative: {
                title: 'Ci servono alcuni dati',
                description: 'Siamo tenuti a raccogliere queste informazioni per elaborare i pagamenti.',
                legalFirstName: 'Nome legale',
                legalLastName: 'Cognome legale',
                ssn: 'Numero di previdenza sociale o ITIN',
                hasNoSSN: 'Non ho un numero di previdenza sociale o un ITIN',
                hasSSN: 'Ho un numero di previdenza sociale o un ITIN',
                idDocument: "Verifica dell'identità",
                idDocumentDescription: 'Carica un documento d’identità rilasciato dal governo. Puoi aggiungere fino a 5 file.',
            },
            business: {
                title: "Inserisci i dati dell'azienda",
                legalName: 'Ragione sociale',
                companyRole: "Il tuo ruolo nell'azienda",
                companyRoleOwner: 'Titolare',
                companyRoleDirector: 'Amministratore',
                companyRoleOther: 'Altro',
                industryCategories: 'Categoria di settore',
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: 'Coltivazioni agricole',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: 'Coltivazione di tabacco, spezie e piante medicinali',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: 'Allevamento e produzione animale',
                    FORESTRY_LOGGING: 'Silvicoltura e utilizzo di aree forestali',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: 'Pesca commerciale e acquacoltura',
                    EXTRACTION_OF_FOSSIL_FUELS: 'Estrazione di combustibili fossili',
                    EXTRACTION_OF_METALS_GOLD_SILVER: 'Estrazione di metalli, inclusi oro e argento',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: 'Cave di minerali da costruzione e industriali',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: 'Estrazione di pietre preziose e minerali speciali',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: 'Produzione di alimenti e piatti pronti',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: 'Produzione di bevande alcoliche e malto',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: 'Produzione di bibite analcoliche e acque in bottiglia',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: 'Produzione di prodotti del tabacco',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: 'Produzione di tessili, abbigliamento e calzature',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: 'Produzione di articoli in pelliccia e pelle',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: 'Produzione di legno e prodotti in legno',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: 'Produzione di carta e prodotti di carta',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: 'Stampa e riproduzione di supporti',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: 'Produzione di prodotti chimici e derivati del petrolio',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: 'Produzione di vernici, inchiostri e pigmenti',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: 'Produzione di articoli in plastica e gomma',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: "Prodotti chimici per la casa, la cosmesi e l'agricoltura",
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: 'Produzione di prodotti farmaceutici e medicinali',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: 'Produzione e lavorazione di prodotti in vetro',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: 'Produzione di prodotti in ceramica e argilla',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: 'Produzione di prodotti in cemento, calcestruzzo e pietra',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: 'Produzione di ferro, acciaio e metalli non ferrosi',
                    PRODUCTION_OF_PRECIOUS_METALS: 'Produzione di metalli preziosi',
                    PROCESSING_OF_NUCLEAR_FUEL: 'Trattamento del combustibile nucleare',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: 'Fusione di metalli e fonderie',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: 'Produzione di elementi da costruzione in metallo',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: 'Produzione di cisterne, caldaie e generatori di vapore in metallo',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: 'Produzione di armi, munizioni e veicoli militari',
                    METAL_TREATMENT_PRECISION_MACHINING: 'Trattamento dei metalli e lavorazioni di precisione',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: 'Produzione di utensili, ferramenta e imballaggi metallici',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: 'Produzione di computer, elettronica e strumenti ottici',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: 'Produzione di gioielli e orologi',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: 'Produzione di apparecchiature elettriche ed elettrodomestici',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: 'Macchinari di impiego generale e trasmissione meccanica',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: 'Macchinari industriali per impieghi speciali',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: 'Produzione di autoveicoli, rimorchi e veicoli leggeri',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: 'Produzione di navi, materiale ferroviario e mezzi aerospaziali',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: 'Produzione di mobili, materassi e articoli per la pulizia',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: 'Produzione di strumenti musicali, articoli sportivi e per il tempo libero',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: 'Produzione di strumenti e forniture mediche e dentistiche',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: 'Riparazione e installazione di apparecchiature industriali',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: 'Produzione e fornitura di energia elettrica',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: 'Produzione, distribuzione e commercio di gas',
                    STEAM_AIR_CONDITIONING_SUPPLY: 'Fornitura di vapore e aria condizionata',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: 'Fornitura di acqua, reti fognarie e gestione dei rifiuti',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: 'Sviluppo e costruzione di edifici',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: 'Ingegneria civile e costruzione di infrastrutture',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: 'Impianti elettrici, idraulici e altri impianti edili',
                    BUILDING_COMPLETION_FINISHING_TRADES: 'Finiture edili',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: 'Coperture, ponteggi e altri lavori edili specializzati',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: 'Vendita, ricambi e riparazione di veicoli',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: "Commercio all'ingrosso di farmaci e forniture mediche",
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: "Commercio all'ingrosso di orologi e gioielli",
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: "Commercio all'ingrosso di combustibili industriali e prodotti chimici",
                    WHOLESALE_OF_METALS_METAL_ORES: "Commercio all'ingrosso di metalli e minerali metalliferi",
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: 'Agenti di commercio e intermediari commerciali',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: "Commercio all'ingrosso di alimenti freschi e deperibili",
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: "Commercio all'ingrosso di prodotti agricoli, sementi e fiori",
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: "Commercio all'ingrosso di bestiame e sottoprodotti animali",
                    WHOLESALE_OF_TEXTILES_CLOTHING: "Commercio all'ingrosso di tessuti e abbigliamento",
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: "Commercio all'ingrosso di succhi, tè, caffè e spezie",
                    WHOLESALE_OF_ALCOHOL: "Commercio all'ingrosso di alcolici",
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: "Commercio all'ingrosso di alimenti, bevande e tabacco",
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: "Commercio all'ingrosso di elettronica e articoli per la casa",
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: "Commercio all'ingrosso di macchinari industriali e agricoli",
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: "Commercio all'ingrosso di materiali edili e idraulici",
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: "Commercio all'ingrosso generale e altro",
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: 'Alimentari, supermercati e negozi di specialità alimentari',
                    ALCOHOL_TOBACCO_RETAIL: 'Commercio al dettaglio di alcolici e tabacchi',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: 'Commercio al dettaglio di orologi e gioielli',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: 'Commercio al dettaglio di arte, antiquariato e articoli specializzati',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: 'Farmacie e commercio al dettaglio di prodotti per la salute e la bellezza',
                    AUTOMOTIVE_FUEL_RETAIL: 'Stazioni di servizio e vendita di carburante',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: 'Commercio al dettaglio di elettronica',
                    RETAIL_OF_HOME_GARDEN_DIY: 'Commercio al dettaglio di articoli per casa, giardino e ferramenta',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: 'Commercio al dettaglio di libri, articoli sportivi e ricreativi',
                    RETAIL_OF_CLOTHING_FOOTWEAR: 'Commercio al dettaglio di abbigliamento e calzature',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: 'E-commerce e vendita diretta al consumatore',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: 'Trasporto pubblico',
                    PRIVATE_AVIATION_CHARTER_SERVICES: 'Aviazione privata e voli charter',
                    TAXIS_PRIVATE_HIRE_VEHICLES: 'Taxi e servizi di noleggio con conducente',
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: 'Trasporto merci e logistica',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: 'Trasporto spaziale e lancio di satelliti',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: 'Magazzinaggio, movimentazione merci e supporto ai trasporti',
                    POSTAL_COURIER_SERVICES: 'Servizi postali e di corriere',
                    HOTELS_SHORT_STAY_ACCOMMODATION: 'Hotel e alloggi per brevi soggiorni',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: 'Ristoranti, catering e bar',
                    MEDIA_CONTENT_PUBLISHING: 'Media ed editoria di contenuti',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: 'Sviluppo e pubblicazione di software',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: 'Produzione di film, radio, TV e musica',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: 'Telecomunicazioni',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'Consulenza IT e supporto tecnico',
                    DATA_HOSTING_WEB_PORTALS: 'Hosting di dati e portali web',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: 'Agenzie di stampa e servizi di informazione',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: 'Banche, credito e intermediazione finanziaria',
                    HOLDING_COMPANIES: 'Società holding',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: 'Fondi di investimento, intermediazione mobiliare e gestione patrimoniale',
                    INSURANCE_REINSURANCE: 'Assicurazioni e riassicurazioni',
                    PENSION_FUNDING_RETIREMENT_SERVICES: 'Servizi pensionistici e previdenziali',
                    REAL_ESTATE_OWNERSHIP_LETTING: 'Proprietà e locazione di immobili',
                    REAL_ESTATE_AGENCIES: 'Agenzie immobiliari',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: 'Gestione immobiliare',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: 'Servizi legali, contabili e di consulenza',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: 'Architettura, ingegneria e consulenza tecnica',
                    BUSINESS_STRATEGY_MANAGEMENT: 'Strategia e gestione aziendale',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: 'Ricerche di mercato e pubbliche relazioni',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: 'Pubblicità, design e fotografia',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: 'Ricerca scientifica e sviluppo',
                    TRANSLATION_INTERPRETATION_SERVICES: 'Traduzione e interpretariato',
                    VETERINARY_SERVICES: 'Servizi veterinari',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: 'Leasing di veicoli e attrezzature di trasporto',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: 'Licenze di proprietà intellettuale',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: 'Leasing di attrezzature industriali, edili e per ufficio',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: 'Noleggio di beni di consumo e per la casa',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: 'Selezione e fornitura di personale',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: 'Servizi di sicurezza e investigazione',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: 'Supporto amministrativo e ai processi aziendali',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: 'Call center e recupero crediti',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: 'Conferenze, esposizioni e fiere',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: 'Agenzie di viaggio e tour operator',
                    FACILITIES_MANAGEMENT_CLEANING: 'Gestione delle strutture e servizi di pulizia',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: 'Pubblica amministrazione e difesa',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: 'Giustizia, sicurezza pubblica e previdenza sociale',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: 'Scuole, istituti superiori e università',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: "Formazione e supporto all'istruzione",
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: 'Ospedali e studi medici',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: 'Strutture residenziali e case di cura',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: "Assistenza sociale, servizi per l'infanzia e servizi alla comunità",
                    GAMBLING_AND_BETTING_ACTIVITIES: "Gioco d'azzardo e scommesse",
                    ARTISTIC_CREATION_VENUES: 'Arti e spazi artistici',
                    PERFORMING_ARTS: 'Arti dello spettacolo',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: 'Musei, siti del patrimonio e riserve naturali',
                    THEME_PARKS_LEISURE_ATTRACTIONS: 'Parchi tematici e attrazioni',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: 'Squadre sportive professionistiche e atleti',
                    SPORTS_FACILITIES_FITNESS_CENTRES: 'Impianti sportivi e palestre',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: 'Associazioni imprenditoriali, professionali e sindacali',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: 'Organizzazioni religiose',
                    POLITICAL_ORGANISATIONS_ADVOCACY: 'Organizzazioni politiche e di advocacy',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: 'Riparazione di computer, elettronica e beni personali',
                    FUNERAL_CARE_RELATED_ACTIVITIES: 'Servizi funebri',
                    WELLBEING_PERSONAL_SERVICES: 'Benessere e servizi alla persona',
                    HAIRDRESSING_BEAUTY_TREATMENT: 'Parrucchieri e centri estetici',
                    LAUNDRY_DRY_CLEANING_SERVICES: 'Lavanderie e tintorie',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: 'Riparazione di orologi e gioielli',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: 'Famiglie con personale domestico',
                    RESIDENTS_PROPERTY_MANAGEMENT: 'Associazioni di residenti',
                    DIPLOMATIC_BODIES: 'Ambasciate e organizzazioni internazionali',
                },
                description: "Descrizione dell'azienda",
                descriptionHint: 'Descrivi brevemente di cosa si occupa la tua azienda.',
            },
            sourceOfWealth: {
                label: 'Da dove provengono i fondi della tua azienda?',
                description: 'Il nostro partner di pagamento deve verificare tutte le origini del patrimonio. Seleziona tutte le opzioni pertinenti.',
                options: {
                    REVENUE: 'Ricavi aziendali',
                    PERSONAL_FUNDING: 'Finanziamento personale',
                    BUSINESS_LOAN: 'Prestito aziendale',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Finanziamenti e investimenti dei soci',
                    INVESTMENT_INCOME: 'Redditi da investimenti',
                    DONATIONS: 'Donazioni',
                    GRANTS: 'Sovvenzioni',
                    LEGAL: 'Accordo legale',
                },
            },
            sourceOfFunds: {
                label: 'Quali fonti finanziano le tue attività quotidiane?',
                description: 'Il nostro partner di pagamento deve sapere quali fonti finanziano le tue attività. Seleziona tutte le opzioni pertinenti.',
            },
            sourceOfWealthProof: {
                title: 'Documenti sull’origine del patrimonio',
                description: 'Carica i documenti richiesti per ciascuna origine indicata di seguito.',
                hints: {
                    REVENUE: 'Carica una dichiarazione dei redditi, un bilancio certificato o gli estratti conto aziendali.',
                    PERSONAL_FUNDING: 'Carica una dichiarazione dei redditi personale, estratti di risparmio o bancari, o buste paga.',
                    BUSINESS_LOAN: 'Carica un contratto di finanziamento e un estratto conto.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Carica un accordo di partecipazione, un accordo di sottoscrizione o un certificato di vendita di azioni, più un estratto conto.',
                    INVESTMENT_INCOME: 'Carica un estratto degli investimenti personali, un certificato di vendita di azioni o un contratto di vendita di beni, più un estratto conto.',
                    DONATIONS: 'Carica una ricevuta di donazione, una conferma scritta o un contratto, più un estratto conto.',
                    GRANTS: 'Carica una lettera di concessione del contributo, una conferma scritta o un contratto, più un estratto conto.',
                    LEGAL: 'Carica un contratto, una conferma scritta o un contratto di vendita di beni.',
                },
                bankStatementHints: {
                    REVENUE: 'Deve mostrare i ricavi ricevuti.',
                    PERSONAL_FUNDING: 'Deve mostrare i fondi che hai versato.',
                    BUSINESS_LOAN: 'Deve mostrare i fondi del finanziamento ricevuti.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Deve mostrare i fondi dell’investimento ricevuti.',
                    INVESTMENT_INCOME: 'Deve mostrare i redditi da investimento ricevuti.',
                    DONATIONS: 'Deve mostrare la donazione ricevuta.',
                    GRANTS: 'Deve mostrare i fondi del contributo ricevuti.',
                    LEGAL: 'Deve mostrare i fondi della transazione ricevuti.',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: 'Carica dichiarazione dei redditi',
                    AUDITED_FINANCIAL_STATEMENTS: 'Carica bilancio certificato',
                    BANK_STATEMENT: 'Carica estratto conto',
                    E_COMMERCE_STATEMENTS: 'Carica estratti e-commerce',
                    INVOICES: 'Carica fatture',
                    CONTRACTS: 'Carica contratti',
                    PERSONAL_TAX_DECLARATION: 'Carica dichiarazione dei redditi personale',
                    SAVINGS_STATEMENT: 'Carica estratto del conto di risparmio',
                    PAYSLIP: 'Carica busta paga',
                    PERSONAL_LOAN_AGREEMENT: 'Carica contratto di prestito personale',
                    PERSONAL_INVESTMENT: 'Carica estratto degli investimenti personali',
                    ASSET_SALE_AGREEMENT: 'Carica contratto di vendita di beni',
                    LOAN_AGREEMENT: 'Carica contratto di finanziamento',
                    EQUITY_AGREEMENT: 'Carica accordo di partecipazione',
                    SUBSCRIPTION_AGREEMENT: 'Carica accordo di sottoscrizione',
                    SHARE_SALE_CERTIFICATE: 'Carica certificato di vendita di azioni',
                    DONATION_RECEIPTS: 'Carica ricevute di donazione',
                    WRITTEN_CONFIRMATION: 'Carica conferma scritta',
                    GRANT_APPROVAL_LETTER: 'Carica lettera di concessione del contributo',
                },
                documentTypes: {
                    TAX_DOCUMENTS: 'Dichiarazione dei redditi',
                    AUDITED_FINANCIAL_STATEMENTS: 'Bilancio certificato',
                    BANK_STATEMENT: 'Estratto conto bancario',
                    E_COMMERCE_STATEMENTS: 'Estratti conto e-commerce',
                    INVOICES: 'Fatture',
                    CONTRACTS: 'Contratti',
                    PERSONAL_TAX_DECLARATION: 'Dichiarazione dei redditi personale',
                    SAVINGS_STATEMENT: 'Estratto conto di risparmio',
                    PAYSLIP: 'Busta paga',
                    PERSONAL_LOAN_AGREEMENT: 'Contratto di prestito personale',
                    PERSONAL_INVESTMENT: 'Estratto degli investimenti personali',
                    ASSET_SALE_AGREEMENT: 'Contratto di vendita di beni',
                    LOAN_AGREEMENT: 'Contratto di prestito',
                    EQUITY_AGREEMENT: 'Accordo di partecipazione',
                    SUBSCRIPTION_AGREEMENT: 'Accordo di sottoscrizione',
                    SHARE_SALE_CERTIFICATE: 'Certificato di vendita di azioni',
                    DONATION_RECEIPTS: 'Ricevute delle donazioni',
                    WRITTEN_CONFIRMATION: 'Conferma scritta',
                    GRANT_APPROVAL_LETTER: 'Lettera di approvazione della sovvenzione',
                },
            },
            terms: {
                title: 'Accetta i termini',
                subtitle: 'Accetta i termini riportati di seguito.',
                certify: 'Certifico che le informazioni fornite sono vere e accurate.',
                expensifyTerms: `Accetto i <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">termini e condizioni</a> e l’<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">informativa sulla privacy</a> di Expensify.`,
                expensifyTermsAccessibilityLabel: 'Accetto i termini e condizioni e l’informativa sulla privacy di Expensify.',
                wiseTerms: `Facendo clic su Conferma, accetto i <a href="${CONST.WISE.TERMS_URL}">Termini di utilizzo</a> di Wise, acconsento a ricevere documenti elettronici come indicato nella <a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">Informativa sulle comunicazioni elettroniche</a> di Wise e accetto la sua <a href="${CONST.WISE.PRIVACY_URL}">Informativa sulla privacy</a>.`,
                wiseTermsAccessibilityLabel:
                    'Facendo clic su Conferma, accetto i Termini di utilizzo di Wise, acconsento a ricevere documenti elettronici come indicato nella Informativa sulle comunicazioni elettroniche di Wise e accetto la sua Informativa sulla privacy.',
                error: 'Accetta tutti i termini per continuare.',
            },
            moreInfoNeeded: {
                headerTitle: 'Ulteriori informazioni necessarie',
                title: 'Verifica informazioni aggiuntive',
                subtitle: 'Il nostro partner per i pagamenti ha bisogno di altre informazioni direttamente da te. Ci vorranno solo un paio di minuti.',
            },
            inReview: {
                title: 'In revisione',
                heading: 'Abbiamo ciò che ci serve.\nTi faremo sapere!',
                description: 'La maggior parte delle revisioni richiede da uno a due giorni. Ti invieremo un messaggio con un aggiornamento.',
                chatWithConcierge: 'Chatta con Concierge',
            },
            approved: {title: 'Account approvato', heading: 'Approvato per pagare in tutto il mondo', description: 'Paga i membri ovunque si trovino.'},
            rejected: {title: 'Conto bancario rifiutato', heading: 'Il nostro partner ha rifiutato il tuo conto bancario', description: 'Chatta con Concierge per maggiori informazioni.'},
            directDebitRequired: {
                headerTitle: 'Autorizza addebito diretto',
                title: 'Autorizza addebito diretto',
                subtitle:
                    'Il nostro partner per i pagamenti ha bisogno della tua autorizzazione per addebitare questo conto bancario quando rimborsi a livello globale. Ci vorrà solo un minuto.',
                authorizationFailed: "Non siamo riusciti a confermare l'autorizzazione per questo conto bancario. Riprova.",
            },
        },
        wiseSetupRow: {
            inProgress: {message: 'Configurazione dei rimborsi globali in corso.'},
            inReview: {message: 'Configurazione dei rimborsi globali in revisione.', action: 'Controlla lo stato'},
        },
        wiseGlobalReimbursementsIntro: {
            title: 'Configurare i rimborsi globali?',
            subtitle: 'Paga i membri in tutto il mondo nella loro valuta locale.',
            getStarted: 'Inizia',
            headerTitle: 'Rimborsi globali',
            payingReportSubtitle: 'I conti bancari dell’azienda e del dipendente utilizzano valute diverse.',
            payingMultipleReportsSubtitle: 'Nessuno di questi resoconti è stato pagato perché i conti bancari dell’azienda e del dipendente utilizzano valute diverse.',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `Paga con x${lastFour}` : 'Paga con conto bancario'),
            description: 'Questi resoconti non sono stati pagati con il conto bancario perché richiedono i rimborsi globali. Avvia la procedura qui sotto.',
        },
        wiseGlobalReimbursementsBanner: {title: 'Paga persone in tutto il mondo', subtitle: 'Abilita i rimborsi globali sul tuo conto in USD.'},
        wiseMoreInfoNeeded: 'Servono più informazioni per abilitare i rimborsi globali',
        globalReimbursementsEnabled: 'Rimborsi globali abilitati',
        wiseDirectDebitRequired: "Autorizza l'addebito diretto per abilitare i rimborsi globali",
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `Aggiungi carta a ${walletName}`,
        appleWallet: 'Apple Wallet',
        googleWallet: 'Google Wallet',
        digitalWallet: 'portafoglio digitale',
        digitalWalletCapitalized: 'Portafoglio digitale',
        approvalNeeded: ({walletName}: {walletName: string}) => `L’aggiunta della carta ${walletName} richiede la tua approvazione`,
        review: 'Rivedi',
        confirmHeading: 'Conferma la tua richiesta',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) =>
            `Vuoi aggiungere la tua Carta Expensify (che termina con ${lastFourDigits}) al tuo ${walletName}?`,
        deny: 'Rifiuta',
        confirm: 'Conferma',
        verifyTitle: 'Verifichiamo che sia tu',
        enterSecurityCode: (contactMethod: string) =>
            `Inserisci il codice di sicurezza inviato a ${contactMethod} per confermare questa richiesta. Dovrebbe arrivare entro uno o due minuti.`,
        successHeading: 'Operazione riuscita!',
        successDescription: ({walletName}: {walletName: string}) => `La tua carta è ora attiva per l’uso nel tuo ${walletName}.`,
        deniedHeading: 'Richiesta rifiutata',
        deniedDescription: ({walletName}: {walletName: string}) => `La tua carta non è stata aggiunta al tuo ${walletName}.`,
    },
    cardPage: {
        expensifyCard: 'Carta Expensify',
        expensifyTravelCard: 'Carta Viaggio Expensify',
        availableSpend: 'Limite rimanente',
        smartLimit: {
            name: 'Limite intelligente',
            title: (formattedLimit: string) => `Puoi spendere fino a ${formattedLimit} con questa carta e il limite verrà reimpostato man mano che le tue spese inviate vengono approvate.`,
        },
        fixedLimit: {
            name: 'Limite fisso',
            title: (formattedLimit: string) => `Puoi spendere fino a ${formattedLimit} con questa carta, dopodiché verrà disattivata.`,
        },
        monthlyLimit: {
            name: 'Limite mensile',
            title: (formattedLimit: string) => `Puoi spendere fino a ${formattedLimit} al mese con questa carta. Il limite verrà reimpostato il primo giorno di ogni mese di calendario.`,
        },
        virtualCardNumber: 'Numero carta virtuale',
        travelCardCvv: 'CVV carta viaggio',
        physicalCardNumber: 'Numero della carta fisica',
        physicalCardPin: 'PIN',
        getPhysicalCard: 'Richiedi carta fisica',
        reportFraud: 'Segnala frode con carta virtuale',
        reportTravelFraud: 'Segnala una frode sulla carta di viaggio',
        reviewTransaction: 'Verifica transazione',
        suspiciousBannerTitle: 'Transazione sospetta',
        suspiciousBannerDescription: 'Abbiamo notato transazioni sospette sulla tua carta. Tocca qui sotto per esaminarle.',
        cardLocked: 'La tua carta è temporaneamente bloccata mentre il nostro team esamina l’account della tua azienda.',
        markTransactionsAsReimbursable: 'Contrassegna le transazioni come rimborsabili',
        markTransactionsDescription: 'Quando è abilitata, le transazioni importate da questa carta sono contrassegnate come rimborsabili per impostazione predefinita.',
        csvCardDescription: 'Importazione CSV',
        cardDetails: {
            cardNumber: 'Numero carta virtuale',
            expiration: 'Scadenza',
            cvv: 'CVV',
            address: 'Indirizzo',
            reveal: 'Mostra',
            revealDetails: 'Mostra dettagli',
            revealCvv: 'Mostra CVV',
            copyCardNumber: 'Copia numero carta',
            copyCvv: 'Copia CVV',
            updateAddress: 'Aggiorna indirizzo',
        },
        cardAddedToWallet: ({platform}: {platform: 'Google' | 'Apple'}) => `Aggiunto al portafoglio ${platform}`,
        cardAddedToWalletPage: {
            title: 'Tutto pronto!',
            description: 'La tua carta è stata aggiunta ad Apple Wallet.',
            firstSupportingText: 'Apple Pay è un modo più semplice per pagare nei negozi, nelle app e online con iPhone, Apple Watch, iPad e Mac.',
            secondSupportingText: 'Usa Apple Pay dove vedi\nquesti simboli.',
            applePayMark: 'Apple Pay',
            contactlessMark: 'Pagamento contactless',
            buttonText: 'Ho capito',
        },
        cardDetailsLoadingFailure: 'Si è verificato un errore durante il caricamento dei dettagli della carta. Controlla la connessione a Internet e riprova.',
        validateCardTitle: 'Verifichiamo che sia davvero tu',
        enterSecurityCode: (contactMethod: string) =>
            `Inserisci il codice di sicurezza inviato a ${contactMethod} per visualizzare i dettagli della tua carta. Dovrebbe arrivare entro uno o due minuti.`,
        unexpectedError: 'Si è verificato un errore durante il recupero dei dettagli della tua carta Expensify. Riprova.',
        cardFraudAlert: {
            confirmButtonText: 'Sì, lo voglio',
            reportFraudButtonText: 'No, non ero io',
            clearedMessage: ({cardLastFour}: {cardLastFour: string}) =>
                `ha eliminato l’attività sospetta e riattivato la carta x${cardLastFour}. Tutto pronto per continuare a registrare spese!`,
            deactivatedMessage: ({cardLastFour}: {cardLastFour: string}) => `ha disattivato la carta che termina con ${cardLastFour}`,
            alertMessage: ({
                cardLastFour,
                amount,
                merchant,
                date,
            }: {
                cardLastFour: string;
                amount: string;
                merchant: string;
                date: string;
            }) => `attività sospetta rilevata sulla carta che termina con ${cardLastFour}. Riconosci questo addebito?

${amount} per ${merchant} - ${date}`,
        },
        setYourPin: 'Imposta il tuo PIN.',
        confirmYourPin: 'Conferma il tuo PIN.',
        changeYourPin: 'Inserisci un nuovo PIN per la tua carta.',
        confirmYourChangedPin: 'Conferma il tuo nuovo PIN.',
        pinMustBeFourDigits: 'Il PIN deve essere composto da esattamente 4 cifre.',
        invalidPin: 'Scegli un PIN più sicuro.',
        pinMismatch: 'I PIN non corrispondono. Riprova.',
        revealPin: 'Mostra PIN',
        hidePin: 'Nascondi PIN',
        pin: 'PIN',
        changePin: 'Cambia PIN',
        pinChanged: 'PIN cambiato!',
        pinChangedHeader: 'PIN modificato',
        pinChangedDescription: 'Ora sei pronto a usare il tuo PIN.',
        changePinAtATM: 'Cambia il tuo PIN a qualsiasi bancomat',
        changePinAtATMDescription: 'Questo è obbligatorio nella tua regione. <concierge-link>Contatta Concierge</concierge-link> se hai domande.',
        freezeCard: 'Blocca carta',
        unfreeze: 'Sblocca',
        unfreezeCard: 'Sblocca carta',
        askToUnfreeze: 'Richiedi sblocco',
        freezeDescription: 'Una carta bloccata non può essere usata per acquisti e transazioni. Puoi sbloccarla in qualsiasi momento.',
        unfreezeDescription: 'Sbloccando questa carta torneranno ad essere consentiti acquisti e transazioni. Procedi solo se sei sicuro che la carta sia sicura da usare.',
        frozen: 'Bloccata',
        youFroze: ({date}: {date: string}) => `Hai bloccato questa carta il ${date}.`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person} ha bloccato questa carta il ${date}.`,
        frozenByAdminPrefix: ({date}: {date: string}) => `Questa carta è stata bloccata il ${date} da `,
        frozenByAdminNeedsUnfreezePrefix: 'Questa carta è stata bloccata da ',
        frozenByAdminNeedsUnfreezeSuffix: '. Contatta un amministratore per sbloccarla.',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `Questa carta è stata bloccata da ${person}. Contatta un amministratore per sbloccarla.`,
        spendRules: 'Regole di spesa',
        editSpendRules: 'Modifica regole di spesa',
        cardUnblocked: 'Carta sbloccata!',
        cardUnblockedDescription: 'Potrebbe esserti richiesto di inserire la carta nel lettore la prossima volta che effettui un acquisto.',
        pinBlocked: 'La tua carta è stata bloccata a causa di PIN inseriti in modo errato.',
        unblock: 'Sblocca',
        unblockCard: 'Sblocca carta',
    },
    workflowsPage: {
        workflowTitle: 'Spesa',
        workflowDescription: 'Configura un flusso di lavoro dal momento in cui si verifica la spesa, includendo approvazione e pagamento.',
        submissionFrequency: 'Invii',
        submissionFrequencyDescription: 'Scegli una pianificazione personalizzata per l’invio delle spese.',
        submissionFrequencyDateOfMonth: 'Data del mese',
        disableApprovalPromptDescription: 'La disattivazione delle approvazioni eliminerà tutti i flussi di lavoro di approvazione esistenti.',
        addApprovalsTitle: 'Approvazioni',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `spese di ${members} e l'approvatore è ${approvers}`,
        addApprovalButton: 'Aggiungi flusso di approvazione',
        loadMoreWorkflows: ({count}: {count: number}) => `Carica altri ${count}`,
        editWorkflowAction: 'Modifica',
        findWorkflow: 'Cerca flusso di lavoro',
        addApprovalTip: 'Questo flusso di lavoro predefinito si applica a tutti i membri, a meno che non esista un flusso di lavoro più specifico.',
        approver: 'Approvante',
        addApprovalsDescription: 'Richiedi un’approvazione aggiuntiva prima di autorizzare un pagamento.',
        makeOrTrackPaymentsTitle: 'Pagamenti',
        makeOrTrackPaymentsDescription: 'Aggiungi un pagatore autorizzato per i pagamenti effettuati in Expensify o tieni traccia dei pagamenti effettuati altrove.',
        collectEmployeeBankDetails: 'Raccogli i dati del conto bancario',
        collectEmployeeBankDetailsDescription: 'Raccogli i dati bancari dei membri dello spazio di lavoro, così puoi rimborsarli al di fuori di Expensify.',
        disablePaymentsTitle: 'Disattivare i pagamenti?',
        disablePaymentsPrompt: 'Questo rimuoverà tutte le tue impostazioni di pagamento.',
        businessBankAccountCountries: 'Paesi del conto bancario aziendale',
        businessBankAccountCountriesDescription: 'I dipendenti in questi paesi forniscono i dati per i bonifici locali. Tutti gli altri forniscono i dati per i bonifici internazionali.',
        businessBankAccountCountriesError: 'L’aggiornamento dei paesi di rimborso non è riuscito. Riprova.',
        customApprovalWorkflowEnabled:
            '<muted-text-label>In questo spazio di lavoro è attivato un processo di approvazione personalizzato. Per rivedere o modificare questo processo, contatta il tuo <account-manager-link>Account Manager</account-manager-link> o <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            '<muted-text-label>Un workflow di approvazione personalizzato è abilitato in questo spazio di lavoro. Per rivedere o modificare questo workflow, contatta <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        editor: {
            submissionFrequency: 'Scegli per quanto tempo Expensify deve attendere prima di condividere le spese senza errori.',
        },
        frequencyDescription: 'Scegli la frequenza con cui desideri inviare automaticamente le spese oppure imposta l’invio manuale',
        frequencies: {
            instant: 'Istantaneamente',
            weekly: 'Settimanale',
            monthly: 'Mensile',
            twiceAMonth: 'Due volte al mese',
            byTrip: 'Per viaggio',
            manually: 'Manualmente',
            daily: 'Quotidiano',
            lastDayOfMonth: 'Ultimo giorno del mese',
            lastBusinessDayOfMonth: 'Ultimo giorno lavorativo del mese',
            ordinals: {
                '1': 'Primo',
                '2': 'Secondo',
                '3': 'Terzo',
                '4': 'Quarto',
                '5': 'Quinto',
                '6': 'Sesto',
                '7': 'Settimo',
                '8': 'Ottavo',
                '9': 'Nono',
                '10': 'Decimo',
            },
            lastMondayOfMonth: 'Lunedì scorso',
            lastTuesdayOfMonth: 'Martedì scorso',
            lastWednesdayOfMonth: 'Mercoledì scorso',
            lastThursdayOfMonth: 'Giovedì scorso',
            lastFridayOfMonth: 'Venerdì scorso',
            lastSaturdayOfMonth: 'Sabato scorso',
            lastSundayOfMonth: 'Domenica scorsa',
        },
        approverInMultipleWorkflows: 'Questo membro appartiene già a un altro flusso di approvazione. Qualsiasi aggiornamento effettuato qui verrà applicato anche lì.',
        approverNotWorkspaceMember: 'Questo approvatore non è più un membro dello spazio di lavoro. Scegli un nuovo approvatore oppure elimina questo workflow.',
        defaultWorkflowApproverNotWorkspaceMember: 'Questo approvatore non è più un membro dello spazio di lavoro. Scegli un nuovo approvatore.',
        overLimitAmountBelowPreviousApprover: 'Inserisci un totale del report almeno pari a quello dell’approvatore precedente.',
        overLimitAmountAboveNextApprover: 'Inserisci un totale del report non superiore a quello dell’approvatore successivo.',
        approverCircularReference: (name1: string, name2: string) =>
            `<strong>${name1}</strong> approva già i report per <strong>${name2}</strong>. Scegli un altro approvatore per evitare un flusso di lavoro circolare.`,
        emptyContent: {
            title: 'Nessun membro da visualizzare',
            expensesFromSubtitle: 'Tutti i membri dello spazio di lavoro appartengono già a un flusso di approvazione esistente.',
            approverSubtitle: 'Tutti gli approvatori appartengono a un workflow esistente.',
            bulkApproverSubtitle: 'Nessun approvatore corrisponde ai criteri per i report selezionati.',
        },
        configureViaProvider: ({provider}: {provider: string}) => `Configura tramite ${provider}.`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) =>
            `Le approvazioni sono gestite dalla tua integrazione con ${provider}. Per aggiornare il flusso di approvazione, vai alle impostazioni di connessione di ${provider}.`,
        goToProviderSettings: ({provider}: {provider: string}) => `Vai alle impostazioni di ${provider}`,
        approverFromProvider: ({provider}: {provider: string}) => `da ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `Se il report supera ${amount}`,
        finalApprover: 'Approvazione finale',
        approvalForkTooltip: 'C’è un problema con questo flusso di lavoro. Fai clic per visualizzarlo.',
        manager: 'Responsabile',
        submitFrequency: 'Frequenza di invio',
        submitOn: 'Invia il',
        dayOfTheWeek: 'Giorno della settimana',
        dayOfTheMonth: 'Giorno del mese',
        firstSubmission: 'Prima invio',
        secondSubmission: 'Secondo invio',
        submissionDatesOrderError: 'La prima data di invio deve essere precedente alla seconda data di invio',
        daysOfWeek: {monday: 'Lunedì', tuesday: 'Martedì', wednesday: 'Mercoledì', thursday: 'Giovedì', friday: 'Venerdì', saturday: 'Sabato', sunday: 'Domenica'},
        frequencySummary: {
            weekly: {
                monday: 'Ogni settimana di lunedì',
                tuesday: 'Ogni settimana il martedì',
                wednesday: 'Ogni settimana il mercoledì',
                thursday: 'Ogni settimana il giovedì',
                friday: 'Settimanalmente il venerdì',
                saturday: 'Ogni settimana di sabato',
                sunday: 'Ogni settimana la domenica',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `Due volte al mese il ${firstDay} e il ${secondDay}`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `Due volte al mese il ${firstDay} e l'ultimo giorno`,
            monthly: ({day}: {day: string}) => `Mensile il giorno ${day}`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: 'Mensile l’ultimo giorno',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: 'Mensile nell’ultimo giorno lavorativo',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: "Mensile, l'ultimo lunedì",
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: "Mensile l'ultimo martedì",
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'Mensile l’ultimo mercoledì',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'Mensile l’ultimo giovedì',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: "Mensile, l'ultimo venerdì",
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: "Mensile l'ultimo sabato",
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'Mensile, l’ultima domenica',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Le spese vengono inviate non appena vengono create',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'I report vengono inviati dopo due giorni senza spese',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'I report restano in bozza finché un membro non li invia',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Le spese vengono inviate immediatamente dopo la creazione.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) =>
                `I report vengono inviati automaticamente ogni giorno, in base al <a href="${timezoneLink}">fuso orario dello spazio di lavoro</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `I report vengono inviati automaticamente ogni settimana, in base al <a href="${timezoneLink}">fuso orario dello spazio di lavoro</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `I report vengono inviati automaticamente due volte al mese, in base al <a href="${timezoneLink}">fuso orario dello spazio di lavoro</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `I report vengono inviati automaticamente ogni mese, in base al <a href="${timezoneLink}">fuso orario dello spazio di lavoro</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'I rapporti vengono inviati dopo due giorni interi senza nuove spese.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'I report restano in bozza finché un membro non li invia.',
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: 'Impossibile modificare la frequenza di invio. Riprova oppure contatta l’assistenza.',
    },
    workflowsCurrencyConversionFeesPage: {
        title: 'Commissioni di conversione valuta',
        subtitle:
            'Quando rimborsi in una valuta diversa, potrebbero essere applicate commissioni di conversione. Seleziona di seguito chi pagherà le commissioni. Questo vale solo per le conversioni transfrontaliere.',
        companyPays: "Paga l'azienda",
        employeePays: 'Paga il dipendente',
        errorMessage: 'Impossibile modificare la preferenza sulle commissioni di conversione valuta. Riprova oppure contatta l’assistenza.',
    },
    workflowsCreateApprovalsPage: {
        title: 'Conferma',
        header: 'Aggiungi altri approvatori o conferma',
        additionalApprover: 'Approvazione aggiuntiva',
        submitButton: 'Aggiungi flusso di lavoro',
    },
    workflowsEditApprovalsPage: {
        title: 'Modifica il flusso di approvazione',
        deleteTitle: 'Elimina flusso di approvazione',
        deletePrompt: 'Sei sicuro di voler eliminare questo flusso di approvazione? Tutti i membri seguiranno successivamente il flusso predefinito.',
    },
    workflowsExpensesFromPage: {
        title: 'Spese dal',
        header: 'Quando i seguenti membri inviano note spese:',
        memberAlreadyInWorkflowTitle: 'Membro già in un flusso di lavoro',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName} è già in un flusso di approvazione che invia a ${approverName}. Aggiungendolo qui lo sposterà in questo flusso di lavoro.`,
        moveEveryoneToThisWorkflowTitle: 'Sposta tutti in questo flusso di lavoro',
        moveEveryoneToThisWorkflowPrompt:
            'Stai per spostare tutti in questo nuovo flusso di approvazione. Salvandolo, tutti gli altri flussi di approvazione verranno eliminati. Questa azione non può essere annullata.',
    },
    workflowsApproverPage: {
        genericErrorMessage: "Non è stato possibile modificare l'approvatore. Riprova o contatta l'assistenza.",
        title: 'Imposta approvatore',
        setFirstApprover: 'Imposta il primo approvatore',
        addApprover: 'Aggiungi approvatore',
        description: 'Questa persona approverà le spese.',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `Quando deve approvare ${approverName}?`,
        always: 'Sempre',
        overSetAmount: 'Solo per i report oltre un importo stabilito',
        reportTotal: 'Totale del report',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} approva solo i report oltre ${amount}.`,
        removeApprover: 'Rimuovi approvatore',
        next: 'Avanti',
        enterAmountError: 'Inserisci un importo valido',
    },
    workflowsApprovalForkPage: {
        title: 'Biforcazione di approvazione',
        description: () => ({
            one: 'Questo flusso di lavoro ha ereditato una biforcazione nel flusso di approvazione da Expensify Classic che è diversa dal flusso di lavoro configurato.',
            other: 'Questo flusso di lavoro ha ereditato delle biforcazioni nel flusso di approvazione da Expensify Classic che differiscono dal flusso di lavoro configurato.',
        }),
        forkNumber: ({number}: {number: number}) => `Biforcazione ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> approva i report in questo flusso di lavoro.`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) =>
            `<strong>${approver}</strong> approva i report superiori a ${amount} in questo flusso di lavoro.`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range ? `<strong>${approver}</strong> approva i report di <strong>${sender}</strong> ${range}.` : `<strong>${approver}</strong> approva i report di <strong>${sender}</strong>.`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> approva definitivamente i report ${range}.` : `<strong>${approver}</strong> approva definitivamente i report.`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> approva definitivamente i report di <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> approva definitivamente i report di <strong>${sender}</strong>.`,
        underAmount: ({amount}: {amount: string}) => `inferiori a ${amount}`,
        overAmount: ({amount}: {amount: string}) => `oltre ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `tra ${lowerAmount} e ${upperAmount}`,
        removeFork: 'Rimuovi biforcazione',
        removeForks: 'Rimuovi biforcazioni',
    },
    workflowsPayerPage: {
        title: 'Pagatore autorizzato',
        genericErrorMessage: 'Non è stato possibile modificare il pagatore autorizzato. Riprova.',
        admins: 'Amministratori',
        payer: 'Pagatore',
        paymentAccount: 'Conto di pagamento',
        shareBankAccount: {
            shareTitle: "Condividere l'accesso al conto bancario?",
            shareDescription: ({admin}: {admin: string}) => `Dovrai condividere l'accesso al conto bancario con ${admin} per renderlo il pagatore.`,
            validationTitle: 'Conto bancario in attesa di convalida',
            validationDescription: ({admin}: {admin: string}) =>
                `Devi <a href="#">convalidare questo conto bancario</a>. Una volta fatto, puoi condividere l'accesso al conto bancario con ${admin} per renderlo il pagatore.`,
            errorTitle: 'Impossibile cambiare il pagatore',
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} non ha accesso a questo conto bancario, quindi non puoi impostarlo come pagatore. <a href="#">Chatta con ${owner}</a> se il conto bancario deve essere condiviso.`,
        },
    },
    reportFraudPage: {
        title: 'Segnala frode con carta virtuale',
        description:
            'Se i dati della tua carta virtuale sono stati rubati o compromessi, disattiveremo definitivamente la tua carta esistente e ti forniremo una nuova carta virtuale con un nuovo numero.',
        deactivateCard: 'Disattiva carta',
        reportVirtualCardFraud: 'Segnala frode con carta virtuale',
    },
    reportFraudConfirmationPage: {
        title: 'Frode della carta segnalata',
        description: 'Abbiamo disattivato definitivamente la tua carta esistente. Quando tornerai a visualizzare i dettagli della carta, avrai a disposizione una nuova carta virtuale.',
        descriptionCardNotReplaced: 'La tua carta è stata disattivata permanentemente. Contatta un amministratore per emettere una nuova carta.',
        buttonText: 'Ricevuto, grazie!',
    },
    activateCardPage: {
        activateCard: 'Attiva carta',
        pleaseEnterLastFour: 'Inserisci le ultime quattro cifre della tua carta.',
        activatePhysicalCard: 'Attiva carta fisica',
        error: {
            thatDidNotMatch: 'Quello non corrispondeva alle ultime 4 cifre della tua carta. Riprova.',
        },
        fillInAllDetails: 'Compila tutti i dettagli qui sotto',
    },
    getPhysicalCard: {
        header: 'Richiedi carta fisica',
        nameMessage: 'Inserisci il tuo nome e cognome, poiché verranno mostrati sulla tua carta.',
        legalName: 'Nome legale',
        legalFirstName: 'Nome legale di battesimo',
        legalLastName: 'Cognome legale',
        phoneMessage: 'Inserisci il tuo numero di telefono.',
        phoneNumber: 'Numero di telefono',
        address: 'Indirizzo',
        addressMessage: 'Inserisci il tuo indirizzo di spedizione.',
        streetAddress: 'Indirizzo (via e numero)',
        city: 'Città',
        state: 'Stato',
        zipPostcode: 'CAP/Codice postale',
        country: 'Paese',
        confirmMessage: 'Conferma i tuoi dati qui sotto.',
        estimatedDeliveryMessage: 'La tua carta fisica arriverà entro 2-3 giorni lavorativi.',
        next: 'Avanti',
        getPhysicalCard: 'Richiedi carta fisica',
        shipCard: 'Spedisci carta',
    },
    transferAmountPage: {
        transfer: (amount: string) => `Trasferisci${amount ? ` ${amount}` : ''}`,
        instant: 'Immediato (carta di debito)',
        instantSummary: (rate: string, minAmount: string) => `Commissione del ${rate}% (${minAmount} minimo)`,
        ach: '1-3 giorni lavorativi (conto bancario)',
        achSummary: 'Nessuna commissione',
        whichAccount: 'Quale conto?',
        fee: 'Commissione',
        transferSuccess: 'Trasferimento riuscito!',
        transferDetailBankAccount: 'Il tuo denaro dovrebbe arrivare entro 1-3 giorni lavorativi.',
        transferDetailDebitCard: 'Il tuo denaro dovrebbe arrivare immediatamente.',
        failedTransfer: 'Il tuo saldo non è completamente saldato. Trasferisci i fondi su un conto bancario.',
        notHereSubTitle: 'Trasferisci il tuo saldo dalla pagina del portafoglio',
        goToWallet: 'Vai al Portafoglio',
    },
    chooseTransferAccountPage: {
        chooseAccount: 'Scegli account',
    },
    paymentMethodList: {
        addPaymentMethod: 'Aggiungi metodo di pagamento',
        addNewDebitCard: 'Aggiungi nuova carta di debito',
        addNewBankAccount: 'Aggiungi nuovo conto bancario',
        accountLastFour: 'Termina con',
        cardLastFour: 'Carta che termina con',
        addFirstPaymentMethod: 'Aggiungi un metodo di pagamento per inviare e ricevere pagamenti direttamente nell’app.',
        defaultPaymentMethod: 'Predefinito',
    },
    agentsPage: {
        title: 'Agenti',
        subtitle: `<muted-text>Gli agenti gestiscono i tuoi flussi di lavoro al posto tuo, così ti ritrovi ore in più nella tua giornata. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Scopri di più</a>.</muted-text>`,
        findAgent: 'Trova agente',
        deleteAgentsTitle: () => ({
            one: 'Elimina agente',
            other: 'Elimina agenti',
        }),
        deleteAgentsMessage: () => ({
            one: 'Sei sicuro di voler eliminare questo agente? Questa azione non può essere annullata.',
            other: 'Sei sicuro di voler eliminare questi agenti? Questa azione non può essere annullata.',
        }),
        newAgent: 'Nuovo agente',
        emptyAgents: {
            title: 'Nessun agente creato',
            subtitle: `<muted-text><centered-text>Smetti di fare le cose manualmente. Dai istruzioni a un agente e risparmia un sacco di tempo. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Scopri di più</a>.</centered-text></muted-text>`,
        },
        error: {
            genericAdd: "Si è verificato un problema durante l'aggiunta di questo agente",
            genericUpdate: "Si è verificato un problema durante l'aggiornamento di questo agente",
            updateName: "Si è verificato un problema durante l'aggiornamento del nome di questo agente",
            updatePrompt: "Si è verificato un problema durante l'aggiornamento delle istruzioni di questo agente",
            updateAvatar: "Si è verificato un problema durante l'aggiornamento dell'avatar di questo agente",
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} ha aggiornato le istruzioni di questo agente.\nIstruzioni precedenti:\n${previousPrompt}\nNuove istruzioni:\n${newPrompt}`,
    newAgentPage: {
        title: 'Nuovo agente',
        buildCustomAgent: 'Crea un agente personalizzato',
        orStartWithTemplate: 'Oppure inizia con un modello:',
        role: 'Agente',
        emptyTemplatesTitle: 'Ancora nessun modello',
        emptyTemplatesSubtitle: 'Crea un agente personalizzato per iniziare.',
    },
    addAgentPage: {
        title: 'Crea un agente personalizzato',
        agentName: 'Nome agente',
        instructions: 'Scrivi istruzioni personalizzate',
        createAgent: 'Crea agente',
        editAvatar: 'Cambia avatar',
        defaultAgentName: (displayName: string) => `Agente di ${displayName}`,
        defaultPrompt:
            'Per ogni soggiorno in hotel, imposta la descrizione sulla città che ho visitato.\n\nPer ogni corsa rideshare, imposta la descrizione su "Viaggio cliente".\n\nCommenta qualsiasi pasto superiore a 100 $ chiedendo chi ha partecipato.\n\nContrassegna qualsiasi spesa a cui manca una ricevuta così posso aggiungerla prima di inviarla.',
        copilotNote: 'Questo agente verrà aggiunto come Copilot con accesso completo al tuo account, così potrà agire per tuo conto.',
    },
    editAgentPage: {
        title: 'Modifica agente',
        agentName: 'Nome agente',
        instructions: 'Scrivi istruzioni personalizzate',
        chatWithAgent: 'Chatta con l’agente',
        viewAgentHistory: 'Visualizza cronologia agente',
        copilotIntoAccount: 'Copilot nell’account',
        deleteAgent: 'Elimina agente',
        deleteAgentTitle: 'Eliminare agente?',
        deleteAgentMessage: 'Sei sicuro di voler eliminare questo agente? Questa azione non può essere annullata.',
    },
    editAgentAvatarPage: {title: 'Modifica avatar'},
    editAgentNamePage: {title: 'Nome agente'},
    editAgentPromptPage: {title: 'Scrivi istruzioni personalizzate', error: {emptyPrompt: 'Inserisci le istruzioni per il tuo agente.'}},
    expenseRulesPage: {
        title: 'Regole spese',
        findRule: 'Trova regola',
        emptyRules: {title: 'Ancuna nessuna regola', subtitle: 'Aggiungi una regola per automatizzare la rendicontazione delle spese.'},
        changes: {
            billableUpdate: (value: boolean) => `Aggiorna spesa ${value ? 'fatturabile' : 'non fatturabile'}`,
            categoryUpdate: (value: string) => `Aggiorna categoria in “${value}”`,
            commentUpdate: (value: string) => `Aggiorna la descrizione in "${value}"`,
            merchantUpdate: (value: string) => `Aggiorna esercente in "${value}"`,
            reimbursableUpdate: (value: boolean) => `Aggiorna spesa ${value ? 'rimborsabile' : 'non rimborsabile'}`,
            tagUpdate: (value: string) => `Aggiorna tag in "${value}"`,
            taxUpdate: (value: string) => `Aggiorna l’aliquota fiscale a "${value}"`,
            billable: (value: boolean) => `spesa ${value ? 'fatturabile' : 'non fatturabile'}`,
            category: (value: string) => `categoria in "${value}"`,
            comment: (value: string) => `descrizione in "${value}"`,
            merchant: (value: string) => `esercente in "${value}"`,
            reimbursable: (value: boolean) => `spesa ${value ? 'rimborsabile' : 'non rimborsabile'}`,
            tag: (value: string) => `etichetta come "${value}"`,
            tax: (value: string) => `aliquota fiscale a "${value}"`,
            report: (value: string) => `aggiungi a un report chiamato «${value}»`,
        },
        newRule: 'Nuova regola',
        addRule: {
            title: 'Aggiungi regola',
            expenseContains: 'Se la spesa contiene:',
            applyUpdates: 'Quindi applica questi aggiornamenti:',
            merchantHint: 'Digita . per creare una regola che si applica a tutti gli esercenti',
            addToReport: 'Aggiungi a un report chiamato',
            createReport: 'Crea il report se necessario',
            applyToExistingExpenses: 'Applica alle spese esistenti non inviate',
            confirmError: 'Inserisci l’esercente e applica almeno un aggiornamento',
            confirmErrorMerchant: 'Inserisci l’esercente',
            confirmErrorUpdate: 'Applica almeno un aggiornamento',
            saveRule: 'Salva regola',
        },
        editRule: {
            title: 'Modifica regola',
        },
        deleteRule: {
            deleteSingle: 'Elimina regola',
            deleteMultiple: 'Elimina regole',
            deleteSinglePrompt: 'Sei sicuro di voler eliminare questa regola?',
            deleteMultiplePrompt: 'Sei sicuro di voler eliminare queste regole?',
        },
        subtitle: 'Queste regole verranno applicate alle tue spese.',
    },
    preferencesPage: {
        appSection: {
            title: 'Preferenze app',
        },
        distanceSection: {title: 'Preferenze distanza'},
        testSection: {
            title: 'Preferenze di test',
            subtitle: 'Impostazioni per aiutare a eseguire il debug e testare l’app in staging.',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: 'Ricevi aggiornamenti rilevanti sulle funzionalità e notizie su Expensify',
        muteAllSounds: 'Disattiva tutti i suoni da Expensify',
    },
    priorityModePage: {
        priorityMode: 'Modalità prioritaria',
        explainerText: 'Scegli se #concentrarti solo sulle chat non lette e fissate, oppure mostrare tutto con le chat più recenti e fissate in alto.',
        priorityModes: {
            default: {
                label: 'Più recenti',
                description: 'Mostra tutte le chat ordinate dalla più recente',
            },
            gsd: {
                label: '#focus',
                description: 'Mostra solo i non letti in ordine alfabetico',
            },
        },
    },
    focusModeUpdateModal: {
        title: 'Benvenuto nella modalità #focus!',
        prompt: (priorityModePageUrl: string) =>
            `Tieniti al passo vedendo solo le chat non lette o quelle che richiedono la tua attenzione. Non preoccuparti, puoi cambiare questa impostazione in qualsiasi momento nelle <a href="${priorityModePageUrl}">impostazioni</a>.`,
    },
    inboxTabs: {
        all: 'Tutti',
        todo: 'Attività da fare',
        unread: 'Non letti',
        markAllAsRead: 'Segna tutto come letto',
        markAllAsReadConfirmationPrompt: 'Vuoi davvero segnare tutte le chat come lette?',
        markAllTodosAsReadConfirmationPrompt: 'Vuoi davvero segnare come lette tutte le chat da gestire?',
    },
    reportDetailsPage: {
        inWorkspace: (policyName: string) => `in ${policyName}`,
        generatingPDF: 'Genera PDF',
        waitForPDF: 'Attendi mentre generiamo il PDF.',
        errorPDF: 'Si è verificato un errore durante il tentativo di generare il tuo PDF',
        successPDF: 'Il tuo PDF è stato generato! Se non è stato scaricato automaticamente, usa il pulsante qui sotto.',
        goToRoom: 'Vai alla stanza',
    },
    reportDescriptionPage: {
        roomDescription: 'Descrizione stanza',
        roomDescriptionOptional: 'Descrizione della stanza (facoltativa)',
        explainerText: 'Imposta una descrizione personalizzata per la stanza.',
    },
    groupChat: {
        lastMemberTitle: 'Attenzione!',
        lastMemberWarning: 'Dato che sei l’ultima persona qui, se lasci la chat diventerà inaccessibile a tutti i membri. Sei sicuro di voler uscire?',
        defaultReportName: (displayName: string) => `Chat di gruppo di ${displayName}`,
    },
    languagePage: {
        language: 'Lingua',
        aiGenerated: 'Le traduzioni per questa lingua sono generate automaticamente e potrebbero contenere errori.',
    },
    themePage: {
        theme: 'Tema',
        themes: {
            dark: {
                label: 'Scuro',
            },
            light: {
                label: 'Chiaro',
            },
            system: {
                label: 'Usa le impostazioni del dispositivo',
            },
        },
        highContrastMode: 'Modalità alto contrasto',
        enableHighContrast: 'Attiva alto contrasto',
        disableHighContrast: 'Disattiva alto contrasto',
        chooseThemeBelowOrSync: 'Scegli un tema qui sotto o sincronizza con le impostazioni del tuo dispositivo.',
    },
    termsOfUse: {
        terms: `<muted-text-xs>Accedendo, accetti i <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termini di servizio</a> e l’<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Informativa sulla privacy</a>.</muted-text-xs>`,
        license: `L’attività di trasmissione di denaro è fornita da ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} (NMLS ID:2017010) in conformità alle sue <a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">licenze</a>.`,
    },
    validateCodeForm: {
        securityCodeNotReceived: 'Non hai ricevuto un codice di sicurezza?',
        avoidScamsMessage:
            '<strong>Evita le truffe. Non condividere il tuo codice con nessuno.</strong> Il nostro team non ti chiamerà, invierà SMS o manderà email per chiederti questo codice.',
        enterAuthenticatorCode: "Inserisci il tuo codice dell'autenticatore",
        enterRecoveryCode: 'Inserisci il tuo codice di recupero',
        requiredWhen2FAEnabled: 'Obbligatorio quando l’autenticazione a due fattori è abilitata',
        requestNewCode: ({timeRemaining}: {timeRemaining: string}) => `Richiedi un nuovo codice tra <a>${timeRemaining}</a>`,
        requestNewCodeAfterErrorOccurred: 'Richiedi un nuovo codice',
        timeRemainingAnnouncement: ({count}) => ({
            one: 'Tempo rimanente: 1 secondo',
            other: `Tempo rimanente: ${count} secondi`,
        }),
        timeExpiredAnnouncement: 'Il tempo è scaduto',
        error: {
            pleaseFillSecurityCode: 'Inserisci il tuo codice di sicurezza',
            tooManyAttempts: 'Troppi tentativi. Riprova più tardi.',
            incorrectSecurityCode: 'Codice di sicurezza errato o non valido. Riprova oppure richiedi un nuovo codice.',
            pleaseFillTwoFactorAuth: 'Inserisci il tuo codice di autenticazione a due fattori',
        },
        requestNewCodeAccessibilityLabel: ({count}: {count: number}) => ({
            one: 'Richiedi un nuovo codice tra 1 secondo',
            other: `Richiedi un nuovo codice tra ${count} secondi`,
        }),
    },
    passwordForm: {
        pleaseFillOutAllFields: 'Compila tutti i campi',
        pleaseFillPassword: 'Inserisci la tua password',
        pleaseFillTwoFactorAuth: 'Inserisci il tuo codice a due fattori',
        enterYourTwoFactorAuthenticationCodeToContinue: 'Inserisci il tuo codice di autenticazione a due fattori per continuare',
        forgot: 'Hai dimenticato?',
        requiredWhen2FAEnabled: 'Obbligatorio quando l’autenticazione a due fattori è abilitata',
        error: {
            incorrectPassword: 'Password errata. Riprova.',
            incorrectLoginOrPassword: 'Login o password non corretti. Riprova.',
            incorrect2fa: 'Codice di autenticazione a due fattori non corretto. Riprova.',
            twoFactorAuthenticationEnabled: 'Hai l’autenticazione a due fattori (2FA) abilitata su questo account. Accedi usando la tua email o il tuo numero di telefono.',
            invalidLoginOrPassword: 'Accesso o password non validi. Riprova oppure reimposta la password.',
            unableToResetPassword:
                'Non siamo riusciti a cambiare la tua password. Questo probabilmente è dovuto a un link di reimpostazione della password scaduto in una vecchia email di reimpostazione della password. Ti abbiamo inviato una nuova email con un link, così puoi riprovare. Controlla la Posta in arrivo e la cartella Spam; dovrebbe arrivare entro pochi minuti.',
            noAccess: 'Non hai accesso a questa applicazione. Aggiungi il tuo nome utente GitHub per ottenere l’accesso.',
            accountLocked: 'Il tuo account è stato bloccato dopo troppi tentativi non riusciti. Riprova tra 1 ora.',
            fallback: 'Si è verificato un errore. Riprova più tardi.',
        },
    },
    loginForm: {
        phoneOrEmail: 'Telefono o email',
        error: {
            agentSignInBlocked: 'Non puoi accedere direttamente agli account agente. Per usare un agente, accedi con il tuo account e raggiungilo tramite Copilot.',
            invalidFormatEmailLogin: 'L’email inserita non è valida. Correggi il formato e riprova.',
        },
        cannotGetAccountDetails: 'Impossibile recuperare i dettagli dell’account. Attendi qualche minuto e riprova.',
        loginForm: 'Modulo di accesso',
        notYou: (user: string) => `Non sei ${user}?`,
    },
    onboarding: {
        welcome: 'Benvenuto!',
        welcomeSignOffTitleManageTeam: 'Una volta completate le attività sopra, potremo esplorare altre funzionalità come i flussi di approvazione e le regole!',
        welcomeSignOffTitle: 'È un piacere conoscerti!',
        getStarted: 'Inizia',
        whatsYourName: 'Come ti chiami?',
        peopleYouMayKnow: 'Verifica se il tuo team è su Expensify',
        workspaceYouMayJoin: (domain: string, email: string) => `Inserisci il codice inviato a ${email} per verificare se qualcuno di ${domain} ha uno spazio di lavoro a cui puoi unirti.`,
        joinAWorkspace: 'Unisciti a uno spazio di lavoro',
        listOfWorkspaces: "Ecco l'elenco degli spazi di lavoro a cui puoi unirti.",
        skipForNow: 'Salta per ora',
        workspaceMemberList: ({count, policyOwner}: {count: number; policyOwner: string}) => ({
            one: `1 membro • ${policyOwner}`,
            other: `${count} membri • ${policyOwner}`,
        }),
        whereYouWork: 'Dove lavori?',
        errorSelection: 'Seleziona un’opzione per procedere',
        purpose: {
            title: 'Cosa vuoi fare oggi?',
            errorContinue: 'Premi Continua per completare la configurazione',
            errorBackButton: 'Completa le domande di configurazione per iniziare a usare l’app',
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: 'Unisciti allo spazio di lavoro della mia azienda',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: 'Invia le spese al mio datore di lavoro',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: 'Gestisci le spese del mio team',
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: 'Tieni traccia delle spese per la mia attività',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: 'Organizza le mie spese personali',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: 'Altro',
        },
        personalTrackGoal: {
            title: 'Che cosa vuoi tenere traccia?',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: 'Costi per un immobile a scopo di investimento',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: 'Spese domestiche',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: 'Spese per progetti secondari',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: 'Altro',
            somethingElsePlaceholder: 'Cosa stai monitorando?',
        },
        employees: {
            title: 'Quanti dipendenti hai?',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1-4 dipendenti',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5-9 dipendenti',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10-50 dipendenti',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51-100 dipendenti',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: 'Da 101 a 1.000 dipendenti',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: 'Più di 1.000 dipendenti',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5-10 dipendenti',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1-10 dipendenti',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11-50 dipendenti',
        },
        accounting: {
            title: 'Usi un software di contabilità?',
            otherAccountingSoftware: 'Nome del software',
            soon: 'Presto',
            waitlistNotice: 'Continuando, ti iscrivi alla lista di attesa. Concierge ti invierà un messaggio quando questa integrazione sarà pronta.',
            unsupportedTitle: (software: string) => `Non supportiamo ancora «${software}»`,
            unsupportedSubtitle: 'Usa il pulsante qui sotto e valuteremo di supportarlo in futuro',
            confirmSoftware: (software: string) => `Sì, uso «${software}»`,
        },
        interestedFeatures: {
            title: 'Seleziona le funzionalità che desideri',
            featuresAlreadyEnabled: 'Il tuo spazio di lavoro ha già attivato quanto segue:',
            featureYouMayBeInterestedIn: 'Abilita funzionalità aggiuntive che potrebbero interessarti:',
        },
        error: {
            requiredFirstName: 'Inserisci il tuo nome per continuare',
        },
        workEmail: {
            title: 'Qual è la tua email di lavoro?',
            subtitle: 'Expensify funziona al meglio quando colleghi la tua email di lavoro.',
            explanationModal: {
                descriptionOne: 'Inoltra a receipts@expensify.com per la scansione',
                descriptionTwo: 'Unisciti ai tuoi colleghi che già usano Expensify',
                descriptionThree: 'Goditi un’esperienza più personalizzata',
            },
            addWorkEmail: 'Aggiungi email di lavoro',
        },
        workEmailValidation: {
            title: 'Verifica la tua email di lavoro',
            securityCodeSent: (workEmail: string | undefined) => `Inserisci il codice di sicurezza inviato a ${workEmail}. Dovrebbe arrivare tra uno o due minuti.`,
        },
        workEmailValidationError: {
            publicEmail: 'Inserisci un’email di lavoro valida con dominio privato, ad es. mitch@company.com',
            sameAsSignupEmail: 'Inserisci un’email diversa da quella con cui ti sei registrato',
            offline: 'Non è stato possibile aggiungere la tua email di lavoro perché sembri offline',
        },
        mergeBlockScreen: {
            title: "Impossibile aggiungere l'email di lavoro",
            subtitle: (workEmail: string | undefined) =>
                `Non è stato possibile aggiungere ${workEmail}. Riprova più tardi in Impostazioni oppure chatta con Concierge per ricevere assistenza.`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) => `Accedi con ${workEmail} e unisci questo account da Account > Sicurezza > Unisci account.`,
            workAccountClosedSubtitle:
                'L’account di lavoro associato a questa email è chiuso. Contatta l’amministratore della tua azienda per riattivarlo oppure registrati con un’altra email.',
            domainControlledSubtitle: (workEmail: string | undefined) => `${workEmail} è un accesso controllato dal dominio per un account Expensify esistente.`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `Fai un [giro di prova](${testDriveURL})`,
                description: ({testDriveURL}) => `[Fai un breve tour del prodotto](${testDriveURL}) per scoprire perché Expensify è il modo più veloce per gestire le tue spese.`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `Fai un [giro di prova](${testDriveURL})`,
                description: ({testDriveURL}) => `Fai un [test drive](${testDriveURL}) con noi e ottieni per il tuo team *3 mesi gratis di Expensify!*`,
            },
            addExpenseApprovalsTask: {
                title: 'Aggiungi approvazioni spese',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *Aggiungi le approvazioni delle spese* per controllare le spese del tuo team e tenerle sotto controllo.

                        Ecco come fare:

                        1. Vai su *Spazi di lavoro*.
                        2. Seleziona il tuo spazio di lavoro.
                        3. Clicca su *Altre funzionalità*.
                        4. Abilita *Flussi di lavoro*.
                        5. Vai a *Flussi di lavoro* nell’editor dello spazio di lavoro.
                        6. Abilita *Approvazioni*.
                        7. Verrai impostato come approvatore delle spese. Potrai cambiarlo in qualsiasi amministratore dopo aver invitato il tuo team.

                        [Portami alle altre funzionalità](${workspaceMoreFeaturesLink}).`),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[Crea](${workspaceConfirmationLink}) uno spazio di lavoro`,
                description: 'Crea uno spazio di lavoro e configura le impostazioni con l’aiuto del tuo account executive!',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `Crea uno [spazio di lavoro](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *Crea uno spazio di lavoro* per monitorare le spese, scannerizzare le ricevute, chattare e altro ancora.

                        1. Fai clic su *Spazi di lavoro* > *Nuovo spazio di lavoro*.

                        *Il tuo nuovo spazio di lavoro è pronto!* [Dai un’occhiata](${workspaceSettingsLink}).`),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `Configura le [categorie](${workspaceCategoriesLink})`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *Configura le categorie* in modo che il tuo team possa codificare le spese per creare report facilmente.

                        1. Fai clic su *Spazi di lavoro*.
                        2. Seleziona il tuo spazio di lavoro.
                        3. Fai clic su *Categorie*.
                        4. Disattiva le categorie di cui non hai bisogno.
                        5. Aggiungi le tue categorie in alto a destra.

                        [Portami alle impostazioni delle categorie del workspace](${workspaceCategoriesLink}).
                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: 'Crea una spesa',
                description: Str.dedent(`
                    *Crea una spesa* inserendo un importo o scansionando una ricevuta.


                    1. Fai clic sul pulsante *+*.
                    2. Scegli *Crea spesa*.
                    3. Inserisci un importo o scansiona una ricevuta.
                    4. Aggiungi l’email o il numero di telefono del tuo responsabile.
                    5. Fai clic su *Crea*.

                    E il gioco è fatto!
                `),
            },
            adminSubmitExpenseTask: {
                title: 'Crea una spesa',
                description: Str.dedent(`
                    *Crea una spesa* inserendo un importo o scansionando una ricevuta.


                    1. Fai clic sul pulsante *+*.
                    2. Scegli *Crea spesa*.
                    3. Inserisci un importo o scansiona una ricevuta.
                    4. Conferma i dettagli.
                    5. Fai clic su *Crea*.

                    E hai finito!
                `),
            },
            trackExpenseTask: {
                title: 'Traccia una spesa',
                description: Str.dedent(`
                    *Registra una spesa* in qualsiasi valuta, che tu abbia una ricevuta o meno.

                    1. Fai clic sul pulsante *+*.
                    2. Scegli *Crea spesa*.
                    3. Inserisci un importo oppure scansiona una ricevuta.
                    4. Scegli il tuo spazio *personale*.
                    5. Fai clic su *Crea*.

                    E il gioco è fatto! Sì, è davvero così semplice.
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `Collega${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : 'a'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'il tuo' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        Collega ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'il tuo' : 'a'} ${integrationName} per la codifica automatica delle spese e la sincronizzazione che rendono la chiusura di fine mese semplicissima.

                        1. Fai clic su *Spazi di lavoro*.
                        2. Seleziona il tuo spazio di lavoro.
                        3. Fai clic su *Connessioni*.
                        4. Trova ${integrationName}.
                        5. Fai clic su *Connetti*.

                        [Portami alla contabilità](${workspaceAccountingLink}).
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `Collega [le tue carte aziendali](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        Collega le carte che hai già per importare automaticamente le transazioni, abbinare le ricevute e riconciliare i movimenti.

                        1. Fai clic su *Spazi di lavoro*.
                        2. Seleziona il tuo spazio di lavoro.
                        3. Fai clic su *Carte aziendali*.
                        4. Segui le istruzioni per collegare le tue carte.

                        [Portami alle carte aziendali](${corporateCardLink}).`),
            },
            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `Invita [il tuo team](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Invita il tuo team* su Expensify così potrà iniziare a tracciare le spese oggi stesso.

                        1. Fai clic su *Workspaces*.
                        2. Seleziona il tuo workspace.
                        3. Fai clic su *Members* > *Invite member*.
                        4. Inserisci email o numeri di telefono.
                        5. Aggiungi un messaggio di invito personalizzato se vuoi!

                        [Portami ai membri dello spazio di lavoro](${workspaceMembersLink}).
                    `),
            },
            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `Configura [categorie](${workspaceCategoriesLink}) e [tag](${workspaceTagsLink})`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *Configura categorie e tag* così il tuo team può codificare le spese per una reportistica semplice.

                        Importale automaticamente [collegando il tuo software di contabilità](${workspaceAccountingLink}) oppure configurale manualmente nelle [impostazioni dello spazio di lavoro](${workspaceCategoriesLink}).`),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `Configura i [tag](${workspaceTagsLink})`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        Usa i tag per aggiungere dettagli extra alle spese, come progetti, clienti, sedi e reparti. Se ti servono più livelli di tag, puoi passare al piano Control.

                        1. Fai clic su *Spazi di lavoro*.
                        2. Seleziona il tuo spazio di lavoro.
                        3. Fai clic su *Altre funzionalità*.
                        4. Attiva *Tag*.
                        5. Vai su *Tag* nell’editor dello spazio di lavoro.
                        6. Fai clic su *+ Aggiungi tag* per creare i tuoi.

                        [Portami alle altre funzionalità](${workspaceMoreFeaturesLink}).

                    `),
            },
            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `Invita il tuo [commercialista](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Invita il tuo commercialista* a collaborare nel tuo workspace e a gestire le spese della tua azienda.

                        1. Fai clic su *Workspaces*.
                        2. Seleziona il tuo workspace.
                        3. Fai clic su *Members*.
                        4. Fai clic su *Invite member*.
                        5. Inserisci l'indirizzo email del tuo commercialista.

                        [Invita il tuo commercialista ora](${workspaceMembersLink}).`),
            },
            startChatTask: {
                title: 'Avvia una chat',
                description: Str.dedent(`
                    *Avvia una chat* con chiunque utilizzando la sua email o il suo numero di telefono.

                    1. Fai clic sul pulsante *+*.
                    2. Scegli *Avvia chat*.
                    3. Inserisci un'email o un numero di telefono.

                    Se non stanno già usando Expensify, riceveranno automaticamente un invito.

                    Ogni chat verrà anche trasformata in un'email o in un messaggio di testo a cui potranno rispondere direttamente.
                `),
            },
            splitExpenseTask: {
                title: 'Dividi una spesa',
                description: Str.dedent(`
                    *Dividi le spese* con una o più persone.

                    1. Fai clic sul pulsante *+*.
                    2. Scegli *Avvia chat*.
                    3. Inserisci email o numeri di telefono.
                    4. Fai clic sul pulsante *+* grigio nella chat > *Dividi spesa*.
                    5. Crea la spesa selezionando *Manuale*, *Scansione* o *Distanza*.

                    Se vuoi, puoi aggiungere altri dettagli oppure inviarla subito. Così verrai rimborsato in un attimo!
                `),
            },
            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `Controlla le impostazioni del tuo [spazio di lavoro](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        Ecco come rivedere e aggiornare le impostazioni del tuo spazio di lavoro:
                        1. Fai clic su Spazi di lavoro.
                        2. Seleziona il tuo spazio di lavoro.
                        3. Rivedi e aggiorna le tue impostazioni.
                        [Vai al tuo spazio di lavoro.](${workspaceSettingsLink})`),
            },
            createReportTask: {
                title: 'Crea il tuo primo report',
                description: Str.dedent(`
                    Ecco come creare un report:

                    1. Fai clic sul pulsante *+*.
                    2. Scegli *Crea report*.
                    3. Fai clic su *Aggiungi spesa*.
                    4. Aggiungi la tua prima spesa.

                    E hai finito!
                `),
            },
            addWorkEmailTask: {
                title: 'Aggiungi la tua email di lavoro',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. Apri [Aggiungi email di lavoro](${workEmailLink}).
                        2. Inserisci l’indirizzo email della tua azienda.
                        3. Inserisci il codice che ti abbiamo inviato via email.
                        4. Scegli uno spazio di lavoro a cui unirti oppure fai clic su *Chiedi di unirti* per inviare una richiesta al proprietario dello spazio di lavoro.
                    `),
            },
            validateEmailTask: {
                title: 'Conferma la tua email',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. Apri [Conferma il tuo account](${validateEmailLink}).
                        2. Inserisci il codice che abbiamo inviato a ${workEmail}.
                        3. Scegli uno spazio di lavoro a cui unirti oppure fai clic su *Chiedi di unirti* per inviare una richiesta al proprietario dello spazio di lavoro.
                    `),
            },
            joinWorkspaceTask: {
                title: 'Unisciti allo spazio di lavoro della tua azienda',
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. Apri [Partecipa a uno spazio di lavoro](${joinWorkspaceLink}).
                        2. Trova il tuo team nell'elenco. Ogni voce mostra il proprietario e quante persone ne fanno parte, dalle più numerose alle più piccole. Clicca su *Mostra di più* se non vedi il tuo.
                        3. Clicca su *Partecipa ora* o su *Chiedi di partecipare* se è necessaria l’approvazione di un amministratore.
                    `),
            },
        } satisfies Record<string, Pick<OnboardingTask, 'title' | 'description'>>,
        testDrive: {
            name: ({testDriveURL}: {testDriveURL?: string}) => (testDriveURL ? `Fai un [giro di prova](${testDriveURL})` : 'Fai un giro di prova'),
            embeddedDemoIframeTitle: 'Prova su strada',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: 'Essere rimborsati è facile quanto inviare un messaggio. Vediamo le basi.',
            onboardingPersonalSpendMessage: 'Ecco come tenere traccia delle tue spese in pochi clic.',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # La tua prova gratuita è iniziata! Configuriamo il tuo account.
                        👋 Ciao, sono il tuo account executive di Expensify. Ho già creato uno spazio di lavoro per aiutarti a gestire le ricevute e le spese del tuo team. Per sfruttare al meglio i tuoi 30 giorni di prova gratuita, segui semplicemente i passaggi di configurazione qui sotto!
                    `)
                    : Str.dedent(`
                        # La tua prova gratuita è iniziata! Configuriamo il tuo account.
                        👋 Ciao, sono il tuo account executive di Expensify. Ora che hai creato uno spazio di lavoro, sfrutta al massimo i tuoi 30 giorni di prova gratuita seguendo i passaggi qui sotto!
                    `),
            onboardingTrackWorkspaceMessage: 'Per sfruttare al massimo la tua prova gratuita di 30 giorni, segui i passaggi rimanenti qui sotto:',
            onboardingChatSplitMessage: 'Dividere le spese con gli amici è facile come inviare un messaggio. Ecco come fare.',
            onboardingAdminMessage: 'Scopri come gestire lo spazio di lavoro del tuo team come amministratore e inviare le tue spese.',
            onboardingTestDriveReceiverMessage: '*Hai 3 mesi gratis! Inizia qui sotto.*',
            onboardingJoinWorkspaceAddWorkEmailMessage:
                'Dato che stai cercando di unirti allo spazio di lavoro della tua azienda, non ne ho creato uno per te. Aggiungi la tua email di lavoro e verificherò a quali spazi di lavoro della tua azienda puoi unirti.',
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `Dato che vuoi unirti allo spazio di lavoro della tua azienda, non ne ho creato uno per te. Verifica la tua email e controllerò a quali spazi di lavoro su ${companyDomain} puoi unirti.`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `Dato che vuoi entrare nello spazio di lavoro della tua azienda, non ne ho creato uno per te. Il tuo team su ${companyDomain} è già su Expensify. [Dai un'occhiata agli spazi di lavoro a cui puoi unirti.](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage:
                'Sembra che la tua azienda non abbia nessuna workspace a cui puoi unirti. Contatta il tuo amministratore e chiedigli di invitarti nella sua workspace.',
        },
        workspace: {
            title: 'Resta organizzato con uno spazio di lavoro',
            subtitle: 'Sblocca potenti strumenti per semplificare la gestione delle spese, tutto in un unico posto. Con un workspace puoi:',
            explanationModal: {
                descriptionOne: 'Tieni traccia e organizza le ricevute',
                descriptionTwo: 'Classifica e tagga le spese',
                descriptionThree: 'Crea e condividi report',
            },
            price: (price?: string) => `Provalo gratis per 30 giorni, poi passa al piano a soli <strong>${price ?? '$5'}/utente/mese</strong>.`,
            createWorkspace: 'Crea spazio di lavoro',
        },
        confirmWorkspace: {
            title: 'Conferma spazio di lavoro',
            subtitle: 'Crea uno spazio di lavoro per tenere traccia delle ricevute, rimborsare le spese, gestire i viaggi, creare report e altro ancora, tutto alla velocità della chat.',
        },
        inviteMembers: {
            title: 'Invita membri',
            subtitle: 'Aggiungi il tuo team o invita il tuo commercialista. Più siamo, meglio è!',
        },
        workEmail2FAError: 'Questo login è associato a un account esistente con l’Autenticazione a Due Fattori (2FA) abilitata.',
        singleSignOnError: 'Questo login è un account esistente con SSO/SAML abilitato.',
    },
    featureTraining: {
        doNotShowAgain: 'Non mostrarmelo più',
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: 'Il nome non può contenere caratteri speciali',
            containsReservedWord: 'Il nome non può contenere le parole Expensify o Concierge',
            hasInvalidCharacter: 'Il nome non può contenere una virgola o un punto e virgola',
            requiredFirstName: 'Il nome non può essere vuoto',
        },
    },
    privatePersonalDetails: {
        enterLegalName: 'Qual è il tuo nome legale?',
        enterDateOfBirth: 'Qual è la tua data di nascita?',
        enterAddress: 'Qual è il tuo indirizzo?',
        enterPhoneNumber: 'Qual è il tuo numero di telefono?',
        personalDetails: 'Dati personali',
        privateDataMessage: 'Questi dettagli vengono utilizzati per viaggi e pagamenti. Non vengono mai mostrati sul tuo profilo pubblico.',
        basicDetails: 'Dettagli di base',
        legalName: 'Nome legale',
        legalFirstName: 'Nome legale di battesimo',
        legalLastName: 'Cognome legale',
        address: 'Indirizzo di casa',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} utilizza questo indirizzo per le esclusioni pendolari.`,
        error: {
            dateShouldBeBefore: (dateString: string) => `La data deve essere precedente a ${dateString}`,
            dateShouldBeAfter: (dateString: string) => `La data deve essere successiva a ${dateString}`,
            cannotIncludeCommaOrSemicolon: 'Il nome non può contenere una virgola o un punto e virgola',
            incorrectZipFormat: (zipFormat?: string) => `Formato del codice postale non valido${zipFormat ? `Formato accettabile: ${zipFormat}` : ''}`,
            invalidPhoneNumber: `Assicurati che il numero di telefono sia valido (ad es. ${CONST.EXAMPLE_PHONE_NUMBER})`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: 'Il link è stato reinviato',
        weSentYouSecuritySignInLink: (login: string, loginType: string) => `Ho inviato un link di accesso sicuro a ${login}. Controlla il tuo ${loginType} per accedere.`,
        resendLink: 'Invia di nuovo il link',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) =>
            `Per convalidare ${secondaryLogin}, per favore reinvia il codice di sicurezza dalle Impostazioni account di ${primaryLogin}.`,
        noLongerHaveAccess: (primaryLogin: string) => `Se non hai più accesso a ${primaryLogin}, scollega i tuoi account.`,
        unlink: 'Scollega',
        linkSent: 'Link inviato!',
        successfullyUnlinkedLogin: 'Accesso secondario scollegato correttamente!',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login: string) =>
            `Il nostro provider di posta ha temporaneamente sospeso le email verso ${login} a causa di problemi di consegna. Per sbloccare il tuo accesso, segui questi passaggi:`,
        confirmThat: (login: string) =>
            `<strong>Conferma che ${login} sia scritto correttamente e che sia un indirizzo email reale e recapitabile.</strong> Gli alias email come "expenses@domain.com" devono avere accesso alla propria casella di posta per essere un login Expensify valido.`,
        ensureYourEmailClient: `<strong>Assicurati che il tuo client di posta accetti le email da expensify.com.</strong> Puoi trovare le istruzioni per completare questo passaggio <a href="${CONST.SET_NOTIFICATION_LINK}">qui</a>, ma potresti aver bisogno del reparto IT per configurare le impostazioni della posta elettronica.`,
        onceTheAbove: `Una volta completati i passaggi sopra, contatta <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a> per sbloccare il tuo accesso.`,
    },
    openAppFailureModal: {
        title: 'Qualcosa è andato storto...',
        subtitle: `Non siamo riusciti a caricare tutti i tuoi dati. Siamo stati informati e stiamo esaminando il problema. Se persiste, contatta`,
        refreshAndTryAgain: 'Aggiorna e riprova',
    },
    cloudflareChallengeModal: {
        title: 'Controllo di sicurezza',
        body: 'Completa il controllo per continuare',
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login: string) =>
            `Non siamo riusciti a recapitare i messaggi SMS a ${login}, quindi lo abbiamo sospeso temporaneamente. Prova a convalidare il tuo numero:`,
        validationSuccess: 'Il tuo numero è stato convalidato! Clicca qui sotto per inviare un nuovo codice di sicurezza per l’accesso.',
        validationFailed: ({timeText}: {timeText: string}) =>
            timeText ? `Tieni duro! Devi aspettare ${timeText} prima di provare a convalidare di nuovo il tuo numero.` : 'Attendi un momento prima di riprovare.',
    },
    welcomeSignUpForm: {
        join: 'Partecipa',
        smsConsentIntro: 'Fornendo il mio numero di telefono:',
        transactionalSMSConsent: "Accetto di ricevere da Expensify avvisi transazionali relativi all'account.",
        marketingSMSConsent: 'Accetto di ricevere SMS di marketing da Expensify.',
        termsWithSMSRates: `<muted-text-xs>Accedendo, accetti i <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termini di servizio</a> e l’<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Informativa sulla privacy</a>. Potrebbero essere applicate le tariffe standard per messaggi e dati. La frequenza dei messaggi varia. Rispondi HELP per ricevere assistenza. Rispondi STOP per annullare l'iscrizione.</muted-text-xs>`,
    },
    detailsPage: {
        localTime: 'Ora locale',
    },
    newChatPage: {startGroup: 'Avvia gruppo', addToGroup: 'Aggiungi al gruppo', addUserToGroup: (username: string) => `Aggiungi ${username} al gruppo`},
    yearPickerPage: {
        year: 'Anno',
        selectYear: 'Seleziona un anno',
    },
    notFound: {
        chatYouLookingForCannotBeFound: 'La chat che stai cercando non può essere trovata.',
        getMeOutOfHere: 'Fammi uscire di qui',
        iouReportNotFound: 'Impossibile trovare i dettagli di pagamento che stai cercando.',
        notHere: 'Mh... non è qui',
        pageNotFound: 'Ops, questa pagina non può essere trovata',
        noAccess: 'Questa chat o questa spesa potrebbero essere state eliminate oppure non hai accesso a questo contenuto.\n\nPer qualsiasi domanda contatta concierge@expensify.com',
        goBackHome: 'Torna alla home page',
        commentYouLookingForCannotBeFound: 'Il commento che stai cercando non può essere trovato.',
        goToChatInstead: 'Vai invece alla chat.',
        contactConcierge: 'Per qualsiasi domanda, contatta concierge@expensify.com',
    },
    errorPage: {
        title: ({isBreakLine}: {isBreakLine: boolean}) => `Ops... ${isBreakLine ? '\n' : ''}Qualcosa è andato storto`,
        subtitle: 'La tua richiesta non può essere completata. Riprova più tardi.',
        wrongTypeSubtitle: 'Questa ricerca non è valida. Prova a modificare i criteri di ricerca.',
    },
    statusPage: {
        status: 'Stato',
        statusExplanation: "Imposta il tuo stato con un'emoji e un messaggio facoltativo.",
        today: 'Oggi',
        clearStatus: 'Cancella stato',
        save: 'Salva',
        message: 'Messaggio',
        timePeriods: {
            never: 'Mai',
            thirtyMinutes: '30 minuti',
            oneHour: '1 ora',
            afterToday: 'Oggi',
            afterWeek: 'Una settimana',
            custom: 'Personalizzato',
        },
        untilTomorrow: 'Fino a domani',
        untilTime: (time: string) => `Fino alle ${time}`,
        date: 'Data',
        time: 'Ora',
        clearAfter: 'Cancella dopo',
        whenClearStatus: 'Quando dovremmo cancellare il tuo stato?',
        setVacationDelegate: `Imposta un delegato per le ferie per approvare i report per tuo conto mentre sei fuori ufficio.`,
        cannotSetVacationDelegate: `Non puoi impostare un delegato per le ferie perché al momento sei il delegato per i seguenti membri:`,
        addVacationDelegate: 'Aggiungi delegato per le ferie',
        vacationDelegateError: 'Si è verificato un errore durante l’aggiornamento del tuo delegato per le ferie.',
        asVacationDelegate: (nameOrEmail: string) => `come delegato per le ferie di ${nameOrEmail}`,
        toAsVacationDelegate: (submittedToName: string, vacationDelegateName: string) => `a ${submittedToName} come delegato ferie per ${vacationDelegateName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate: string) =>
                `<strong>${delegate}</strong> non è membro degli spazi di lavoro elencati di seguito. Agli amministratori degli spazi di lavoro che non gestisci verrà chiesto di aggiungerlo.`,
            notAMemberInviteThemNow: (delegate: string) => `<strong>${delegate}</strong> non è membro degli spazi di lavoro elencati di seguito. Vuoi invitarlo ora?`,
            notAMemberMixed: (delegate: string) =>
                `<strong>${delegate}</strong> non è membro degli spazi di lavoro elencati di seguito. Agli amministratori degli spazi di lavoro che non gestisci verrà chiesto di aggiungerlo. Vuoi invitarlo ora in quelli di cui sei amministratore?`,
            youAreAMemberOf: 'Sei membro di questi spazi di lavoro:',
            youAreAnAdminOf: 'Sei amministratore di questi spazi di lavoro:',
            chooseDelegate: 'Scegli delegato',
            clearAfterRecommended: 'Cancella dopo (consigliato)',
            willClearOn: (date: string) => `La delega ferie verrà rimossa il ${date}`,
            until: (date: string) => `Fino al ${date}`,
            removeDelegate: 'Rimuovi delega ferie',
            unsupportedTimezone: 'Impossibile impostare una data di cancellazione perché il fuso orario del profilo non è riconosciuto. Aggiorna il fuso orario nel Profilo e riprova.',
            unsupportedMemberTimezone:
                'Impossibile impostare una data di cancellazione perché il fuso orario del profilo di questo membro non è riconosciuto. Chiedigli di aggiornare il fuso orario nel suo Profilo oppure rimuovi la data di cancellazione.',
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}, completato`,
    stepCounter: (step: number, total?: number, text?: string) => {
        let result = `Passaggio ${step}`;
        if (total) {
            result = `${result} of ${total}`;
        }
        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: 'Dati bancari',
        confirmBankInfo: 'Conferma le informazioni bancarie',
        manuallyAdd: 'Aggiungi manualmente il tuo conto bancario',
        letsDoubleCheck: 'Controlliamo che sia tutto corretto.',
        accountEnding: 'Conto che termina con',
        thisBankAccount: 'Questo conto bancario sarà utilizzato per i pagamenti aziendali nel tuo spazio di lavoro',
        accountNumber: 'Numero di conto',
        routingNumber: 'Numero di instradamento',
        chooseAnAccountBelow: 'Scegli un account qui sotto',
        addBankAccount: 'Aggiungi conto bancario',
        chooseAnAccount: 'Scegli un account',
        connectOnlineWithPlaid: 'Accedi al tuo conto bancario',
        connectManually: 'Connetti manualmente',
        desktopConnection: 'Nota: per collegarti con Chase, Wells Fargo, Capital One o Bank of America, fai clic qui per completare questo processo in un browser.',
        yourDataIsSecure: 'I tuoi dati sono al sicuro',
        toGetStarted: 'Aggiungi un conto bancario per rimborsare le spese, emettere Carte Expensify, riscuotere i pagamenti delle fatture e pagare le bollette tutto da un unico posto.',
        plaidBodyCopy: 'Offri ai tuoi dipendenti un modo più semplice per pagare — e farsi rimborsare — le spese aziendali.',
        checkHelpLine: 'Il numero di instradamento e il numero di conto si trovano su un assegno relativo al conto.',
        bankAccountPurposeTitle: 'Cosa vuoi fare con il tuo conto bancario?',
        getReimbursed: 'Ottenere rimborsi',
        getReimbursedDescription: 'Dal datore di lavoro o altri',
        makePayments: 'Effettua pagamenti aziendali',
        makePaymentsDescription: 'Paga le spese o emetti Carte Expensify',
        hasPhoneLoginError: (contactMethodRoute: string) =>
            `Per collegare un conto bancario, <a href="${contactMethodRoute}">aggiungi un’email come accesso principale</a> e riprova. Puoi aggiungere il tuo numero di telefono come accesso secondario.`,
        hasBeenThrottledError: 'Si è verificato un errore durante l’aggiunta del tuo conto bancario. Attendi qualche minuto e riprova.',
        hasCurrencyError: (workspaceRoute: string) =>
            `Ops! Sembra che la valuta del tuo workspace sia impostata su una valuta diversa da USD. Per procedere, vai alle <a href="${workspaceRoute}">impostazioni del tuo workspace</a>, impostala su USD e riprova.`,
        bbaAdded: 'Conto bancario aziendale aggiunto!',
        bbaAddedDescription: 'È pronto per essere utilizzato per i pagamenti.',
        lockedBankAccount: 'Conto bancario bloccato',
        unlockBankAccount: 'Sblocca conto bancario',
        youCantPayThis: `Non puoi pagare questo report perché hai un <a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">conto bancario bloccato</a>. Tocca qui sotto e il Concierge ti aiuterà con i prossimi passi per sbloccarlo.`,
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Expensify Business Bank Account ${maskedAccountNumber}</h1><p>Grazie per aver inviato una richiesta di sblocco del tuo conto bancario. Le richieste di prelievo possono essere rifiutate a causa di fondi insufficienti o se il conto bancario non è stato abilitato per l'addebito diretto. Esamineremo il tuo caso e ti contatteremo se avremo bisogno di ulteriori informazioni per risolvere questo problema.</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Expensify Business Bank Account ${maskedAccountNumber}\nGrazie per aver inviato una richiesta di sblocco del tuo conto bancario. Le richieste di prelievo possono essere rifiutate a causa di fondi insufficienti o se il conto bancario non è stato abilitato per l'addebito diretto. Esamineremo il tuo caso e ti contatteremo se avremo bisogno di ulteriori informazioni per risolvere questo problema.`,
        error: {
            youNeedToSelectAnOption: "Seleziona un'opzione per continuare",
            noBankAccountAvailable: 'Spiacenti, non è disponibile alcun conto bancario',
            noBankAccountSelected: 'Scegli un account per favore',
            taxID: 'Inserisci un numero di codice fiscale valido',
            website: 'Inserisci un sito web valido',
            zipCode: `Inserisci un CAP valido usando il formato: ${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}`,
            phoneNumber: 'Inserisci un numero di telefono valido',
            email: 'Inserisci un indirizzo email valido',
            companyName: 'Inserisci un nome aziendale valido',
            addressCity: 'Inserisci una città valida',
            addressStreet: 'Inserisci un indirizzo stradale valido',
            physicalAddressRequired: 'È richiesto un indirizzo fisico. Non sono accettate caselle postali o servizi di inoltro posta.',
            addressState: 'Seleziona uno stato valido',
            incorporationDateFuture: 'La data di costituzione non può essere nel futuro',
            incorporationState: 'Seleziona uno stato valido',
            industryCode: 'Inserisci un codice di classificazione del settore valido di sei cifre',
            restrictedBusiness: 'Conferma che l’azienda non sia nell’elenco delle attività soggette a restrizioni',
            routingNumber: 'Inserisci un numero di instradamento valido',
            accountNumber: 'Inserisci un numero di conto valido',
            routingAndAccountNumberCannotBeSame: 'I numeri di routing e di conto non possono coincidere',
            companyType: 'Seleziona un tipo di azienda valido',
            tooManyAttempts: 'A causa di un numero elevato di tentativi di accesso, questa opzione è stata disabilitata per 24 ore. Riprova più tardi o inserisci invece i dati manualmente.',
            address: 'Inserisci un indirizzo valido',
            dob: 'Seleziona una data di nascita valida',
            age: 'Devi avere più di 18 anni',
            ssnLast4: 'Inserisci le ultime 4 cifre valide del SSN',
            firstName: 'Inserisci un nome di battesimo valido',
            lastName: 'Inserisci un cognome valido',
            noDefaultDepositAccountOrDebitCardAvailable: 'Aggiungi un conto di deposito predefinito o una carta di debito',
            validationAmounts: 'Gli importi di verifica inseriti non sono corretti. Controlla nuovamente il tuo estratto conto bancario e riprova.',
            ownershipPercentage: 'Inserisci una percentuale valida',
            deletePaymentBankAccount:
                'Questo conto bancario non può essere eliminato perché viene utilizzato per i pagamenti con Carta Expensify. Se desideri comunque eliminare questo conto, contatta Concierge.',
            sameDepositAndWithdrawalAccount: 'I conti di deposito e prelievo sono gli stessi.',
            bsbNumber: 'Inserisci un BSB valido, ad esempio 123-456',
        },
        unlockAlreadyRequestedTitle: 'Richiesta già inviata',
        unlockAlreadyRequestedDescription: 'La tua richiesta di sblocco di questo conto bancario è già stata inviata. Concierge ti contatterà se servirà altro.',
        bsbNumber: 'BSB',
    },
    listField: {
        editItem: ({name}: {name: string}) => `Modifica ${name}`,
        removeItem: ({name}: {name: string}) => `Rimuovi ${name}`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `Esempio: ${example}`,
        fileCount: ({count}: {count: number}) => ({
            one: '1 file',
            other: `${count} file`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `Deve contenere almeno ${minLength} caratteri`,
            invalidFormat: ({example}: {example?: string}) => (example ? `Formato non valido. Esempio: ${example}` : 'Formato non valido'),
            invalidOption: 'Scegli una delle opzioni disponibili',
            outOfRange: ({min, max}: {min: number; max: number}) => `Inserisci un valore tra ${min} e ${max}`,
            tooFewItems: ({min}: {min: number}) => `Aggiungi almeno ${min}`,
            tooManyItems: ({max}: {max: number}) => `Aggiungi al massimo ${max}`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}, ${field}: ${error}`,
        },
        uploadFile: 'Carica file',
        selectDocumentToUpload: 'Seleziona il documento da caricare',
        addItem: ({item}: {item: string}) => `Aggiungi ${item}`,
        removeItemTitle: ({item}: {item: string}) => `Rimuovere ${item}?`,
        removeItemPrompt: ({name}: {name: string}) => `Vuoi davvero rimuovere ${name}?`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `${label} che termina con ${ending}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item} ${number}`,
        questionsChanged: 'Le domande di questa pagina sono cambiate',
        onFile: 'Registrato',
        continueOffline: {
            title: 'Non puoi continuare offline',
            prompt: 'Per compilare questo modulo è necessaria una connessione a Internet. Non preoccuparti, salveremo i tuoi progressi e potrai continuare quando tornerai online.',
            saveForLater: 'Salva e compila più tardi',
            progressSaved: 'I tuoi progressi sono stati salvati',
            promptWithSensitiveAnswers:
                'È necessaria una connessione a Internet per compilare questo modulo. Salveremo i tuoi progressi così potrai continuare quando tornerai online. Per la tua sicurezza, i dati sensibili non vengono salvati e dovranno essere inseriti di nuovo.',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'Lo SWIFT/BIC deve essere lungo 8 o 11 caratteri, con 6 lettere seguite da 2 oppure 5 lettere o numeri.',
        countrySelectionStepHeader: 'Dove si trova il tuo conto bancario?',
        accountDetailsStepHeader: 'Quali sono i dettagli del tuo account?',
        accountTypeStepHeader: 'Che tipo di conto è questo?',
        bankInformationStepHeader: 'Quali sono i tuoi dati bancari?',
        accountHolderInformationStepHeader: 'Quali sono i dati dell’intestatario del conto?',
        howDoWeProtectYourData: 'Come proteggiamo i tuoi dati?',
        currencyHeader: 'Qual è la valuta del tuo conto bancario?',
        confirmationStepHeader: 'Controlla le tue informazioni.',
        confirmationStepSubHeader: 'Controlla attentamente i dettagli qui sotto e seleziona la casella delle condizioni per confermare.',
        toGetStarted: 'Aggiungi un conto bancario personale per ricevere rimborsi, pagare fatture o attivare l’Expensify Wallet.',
        updatePersonalInfo: 'Aggiorna conto bancario',
        updatePersonalInfoFailure: 'Impossibile aggiornare le informazioni del conto bancario. Riprova più tardi.',
        updateSuccessTitle: 'Conto bancario aggiornato!',
        updateSuccessHeader: 'Conto bancario aggiornato',
        updateSuccessMessage: 'Complimenti, il tuo conto bancario è configurato e pronto a ricevere rimborsi.',
        bankDetails: 'Coordinate bancarie',
        accountHolderDetails: "Dettagli del titolare dell'account",
        notices: {
            katakanaName:
                'Inserisci il tuo nome esattamente come appare sul tuo conto bancario giapponese. Di solito è scritto in カタカナ (katakana). Una non corrispondenza potrebbe ritardare o far rifiutare il pagamento.',
            alipayRecipients: 'Solo i destinatari nella Cina continentale, a Hong Kong o a Macao possono essere pagati tramite Alipay.',
            alipayLimits:
                "Alipay può ricevere fino a 50.000 CNY per pagamento e tra 300.000 e 600.000 CNY all'anno. A seconda dello scopo del pagamento, possono anche essere applicati limiti mensili al numero di pagamenti.",
            malaysianNonResidentLimit:
                'I non residenti con un conto bancario in Malesia possono ricevere solo 10.000 ringgit malesi al giorno. Un pagamento superiore a questo limite potrebbe portare la banca a chiudere il conto.',
        },
        nameCheckMismatch: (nameOnAccount: string) => `Questo non corrisponde al nome sul conto: ${nameOnAccount}. Correggilo oppure conferma di nuovo per usare comunque questi dati.`,
        nameCheckUnmatched: 'Non siamo riusciti ad associarlo al conto. Controlla i dati oppure conferma di nuovo per usare comunque queste informazioni.',
    },
    addPersonalBankAccountPage: {
        enterPassword: 'Inserisci la password di Expensify',
        alreadyAdded: 'Questo conto è già stato aggiunto.',
        chooseAccountLabel: 'Account',
        successTitle: 'Conto bancario personale aggiunto!',
        successMessage: 'Complimenti, il tuo conto bancario è configurato ed è pronto a ricevere i rimborsi.',
        bankAccountAddedTitle: 'Conto bancario aggiunto!',
        bankAccountAddedMessage: 'Complimenti, il tuo conto bancario personale è stato configurato ed è pronto per ricevere rimborsi.',
    },
    attachmentView: {
        unknownFilename: 'Nome file sconosciuto',
        passwordRequired: 'Inserisci una password',
        passwordIncorrect: 'Password errata. Riprova.',
        failedToLoadPDF: 'Caricamento del file PDF non riuscito',
        pdfPasswordForm: {
            title: 'PDF protetto da password',
            infoText: 'Questo PDF è protetto da password.',
            beforeLinkText: 'Per favore',
            linkText: 'inserisci la password',
            afterLinkText: 'per visualizzarlo.',
            formLabel: 'Visualizza PDF',
        },
        attachmentNotFound: 'Allegato non trovato',
        loadTimedOut: 'Questa immagine impiega troppo tempo per caricarsi.',
        retry: 'Riprova',
    },
    messages: {
        errorMessageInvalidPhone: `Inserisci un numero di telefono valido senza parentesi né trattini. Se ti trovi fuori dagli Stati Uniti, includi il prefisso internazionale del tuo paese (ad es. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
        errorMessageInvalidEmail: 'Email non valida',
        userIsAlreadyMember: (login: string, name: string) => `${login} è già membro di ${name}`,
        userIsAlreadyAnAdmin: (login: string, name: string) => `${login} è già un amministratore di ${name}`,
    },
    onfidoStep: {
        acceptTerms: 'Continuando con la richiesta di attivazione del tuo Expensify Wallet, confermi di aver letto, compreso e accettato',
        facialScan: 'Informativa e liberatoria per la scansione facciale di Onfido',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Informativa e consenso per la scansione facciale di Onfido</a>, <a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>Informativa sulla privacy</a> e <a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>Condizioni di servizio</a>.</muted-text-micro>`,
        verifyIdentity: 'Verifica identità',
        letsVerifyIdentity: 'Verifichiamo la tua identità',
        butFirst: `Ma prima, le cose noiose. Leggi il gergo legale nel prossimo passaggio e fai clic su "Accetta" quando sei prontə.`,
        genericError: 'Si è verificato un errore durante l’elaborazione di questo passaggio. Riprova.',
        cameraPermissionsNotGranted: 'Abilita l’accesso alla fotocamera',
        cameraRequestMessage: 'Abbiamo bisogno di accedere alla fotocamera per completare la verifica del conto bancario. Abilitala in Impostazioni > New Expensify.',
        microphonePermissionsNotGranted: 'Abilita l’accesso al microfono',
        microphoneRequestMessage: 'Abbiamo bisogno di accedere al tuo microfono per completare la verifica del conto bancario. Abilitalo tramite Impostazioni > New Expensify.',
        originalDocumentNeeded: 'Carica un’immagine originale del tuo documento d’identità invece di uno screenshot o di una scansione.',
        documentNeedsBetterQuality:
            'Il tuo documento d’identità sembra danneggiato o privo di alcuni elementi di sicurezza. Carica un’immagine originale di un documento integro, completamente visibile.',
        imageNeedsBetterQuality: 'C’è un problema con la qualità dell’immagine del tuo documento. Carica una nuova immagine in cui l’intero documento sia visibile chiaramente.',
        selfieIssue: 'C’è un problema con il tuo selfie/video. Carica un selfie/video in diretta.',
        selfieNotMatching: 'Il tuo selfie/video non corrisponde al tuo documento d’identità. Carica un nuovo selfie/video in cui il tuo viso sia chiaramente visibile.',
        selfieNotLive: 'Il tuo selfie/video non sembra essere una foto/video in tempo reale. Carica un selfie/video in tempo reale.',
    },
    additionalDetailsStep: {
        headerTitle: 'Dettagli aggiuntivi',
        helpText: 'Dobbiamo confermare le seguenti informazioni prima che tu possa inviare e ricevere denaro dal tuo wallet.',
        helpTextIdologyQuestions: 'Dobbiamo farti ancora poche domande per completare la verifica della tua identità.',
        helpLink: 'Scopri di più sul motivo per cui ne abbiamo bisogno.',
        legalFirstNameLabel: 'Nome legale di battesimo',
        legalMiddleNameLabel: 'Secondo nome legale',
        legalLastNameLabel: 'Cognome legale',
        selectAnswer: 'Seleziona una risposta per continuare',
        ssnFull9Error: 'Inserisci un SSN valido di nove cifre',
        needSSNFull9: 'Non riusciamo a verificare il tuo SSN. Inserisci tutte e nove le cifre del tuo SSN.',
        weCouldNotVerify: 'Non siamo riusciti a verificare',
        pleaseFixIt: 'Correggi queste informazioni prima di continuare',
        failedKYCMessage: ({conciergeEmail}: {conciergeEmail: string}) =>
            `Non siamo riusciti a verificare la tua identità. Riprova più tardi oppure contatta <a href="mailto:${conciergeEmail}">${conciergeEmail}</a> se hai domande.`,
    },
    termsStep: {
        headerTitle: 'Termini e commissioni',
        headerTitleRefactor: 'Commissioni e condizioni',
        haveReadAndAgreePlain: 'Ho letto e accetto di ricevere comunicazioni elettroniche.',
        haveReadAndAgree: `Ho letto e accetto di ricevere le <a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">informative elettroniche</a>.`,
        agreeToThePlain: 'Accetto l’Informativa sulla privacy e l’Accordo sul portafoglio.',
        agreeToThe: (walletAgreementUrl: string) =>
            `Accetto l’<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">informativa sulla privacy</a> e il <a href="${walletAgreementUrl}">contratto del Wallet</a>.`,
        enablePayments: 'Abilita pagamenti',
        monthlyFee: 'Commissione mensile',
        inactivity: 'Inattività',
        noOverdraftOrCredit: 'Nessuna funzione di scoperto/credito.',
        electronicFundsWithdrawal: 'Prelievo di fondi elettronico',
        standard: 'Standard',
        reviewTheFees: "Dai un'occhiata ad alcune commissioni.",
        checkTheBoxes: 'Seleziona le caselle qui sotto.',
        agreeToTerms: 'Accetta i termini e sarai pronto per iniziare!',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram: string) => `Il Portafoglio Expensify è emesso da ${walletProgram}.`,
            perPurchase: 'Per acquisto',
            atmWithdrawal: 'Prelievo bancomat',
            cashReload: 'Ricarica in contanti',
            inNetwork: 'in rete',
            outOfNetwork: 'fuori rete',
            atmBalanceInquiry: 'Consultazione saldo bancomat (in rete o fuori rete)',
            customerService: 'Assistenza clienti (automatica o con operatore)',
            inactivityAfterTwelveMonths: 'Inattività (dopo 12 mesi senza transazioni)',
            weChargeOneFee: 'Addebitiamo 1 altro tipo di commissione. È:',
            fdicInsurance: 'I tuoi fondi hanno diritto alla copertura assicurativa FDIC.',
            generalInfo: `Per informazioni generali sui conti prepagati, visita <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>.`,
            conditionsDetails: `Per dettagli e condizioni relativi a tutte le commissioni e ai servizi, visita <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> o chiama il numero +1 833-400-0904.`,
            electronicFundsWithdrawalInstant: 'Prelievo elettronico di fondi (immediato)',
            electronicFundsInstantFeeMin: (amount: string) => `(min ${amount})`,
        },
        longTermsForm: {
            listOfAllFees: 'Elenco di tutte le commissioni del Wallet Expensify',
            typeOfFeeHeader: 'Tutte le commissioni',
            feeAmountHeader: 'Importo',
            moreDetailsHeader: 'Dettagli',
            openingAccountTitle: 'Apertura di un conto',
            openingAccountDetails: 'Non è prevista alcuna commissione per aprire un conto.',
            monthlyFeeDetails: 'Non c’è alcun costo mensile.',
            customerServiceTitle: 'Servizio clienti',
            customerServiceDetails: 'Non sono previsti costi per il servizio clienti.',
            inactivityDetails: 'Non è prevista alcuna commissione di inattività.',
            sendingFundsTitle: 'Invio di fondi a un altro titolare di conto',
            sendingFundsDetails: 'Non è prevista alcuna commissione per inviare fondi a un altro titolare di conto utilizzando il tuo saldo, conto bancario o carta di debito.',
            electronicFundsStandardDetails:
                'Non è prevista alcuna commissione per trasferire fondi dal tuo Expensify Wallet al tuo conto bancario utilizzando l’opzione standard. Questo trasferimento di solito viene completato entro 1-3 giorni lavorativi.',
            electronicFundsInstantDetails: (percentage: string, amount: string) =>
                'È prevista una commissione per trasferire fondi dal tuo Portafoglio Expensify alla carta di debito collegata utilizzando l’opzione di trasferimento istantaneo. Questo trasferimento di solito viene completato entro pochi minuti.' +
                `La commissione è pari al ${percentage}% dell’importo del trasferimento (con una commissione minima di ${amount}).`,
            fdicInsuranceBancorp: (amount: string) =>
                `I tuoi fondi sono idonei per l’assicurazione FDIC. I tuoi fondi saranno detenuti presso o trasferiti a ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, un’istituzione assicurata dalla FDIC.` +
                `Una volta lì, i tuoi fondi sono assicurati fino a ${amount} dalla FDIC nel caso in cui ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK} fallisca, se sono soddisfatti i requisiti specifici per l’assicurazione dei depositi e la tua carta è registrata. Consulta ${CONST.TERMS.FDIC_PREPAID} per i dettagli.`,
            contactExpensifyPayments: `Contatta ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} chiamando il numero +1 833-400-0904, via email all'indirizzo ${CONST.EMAIL.CONCIERGE} oppure accedi su ${CONST.NEW_EXPENSIFY_URL}.`,
            generalInformation: `Per informazioni generali sui conti prepagati, visita ${CONST.TERMS.CFPB_PREPAID}. Se hai un reclamo riguardante un conto prepagato, chiama il Consumer Financial Protection Bureau al 1-855-411-2372 o visita ${CONST.TERMS.CFPB_COMPLAINT}.`,
            printerFriendlyView: 'Visualizza versione stampabile',
            automated: 'Automatizzato',
            liveAgent: 'Agente in tempo reale',
            instant: 'Immediato',
            electronicFundsInstantFeeMin: (amount: string) => `Min ${amount}`,
        },
    },
    activateStep: {
        headerTitle: 'Abilita pagamenti',
        activatedTitle: 'Wallet attivato!',
        activatedMessage: 'Complimenti, il tuo portafoglio è configurato ed è pronto per effettuare pagamenti.',
        checkBackLaterTitle: 'Solo un minuto...',
        checkBackLaterMessage: 'Stiamo ancora esaminando le tue informazioni. Per favore, riprova più tardi.',
        continueToPayment: 'Continua al pagamento',
        continueToTransfer: 'Continua il trasferimento',
    },
    companyStep: {
        headerTitle: 'Informazioni sull’azienda',
        subtitle: 'Quasi finito! Per motivi di sicurezza, dobbiamo confermare alcune informazioni:',
        legalBusinessName: 'Ragione sociale legale',
        companyWebsite: 'Sito web aziendale',
        taxIDNumber: 'Partita IVA',
        taxIDNumberPlaceholder: '9 cifre',
        companyType: 'Tipo di azienda',
        incorporationDate: 'Data di costituzione',
        incorporationState: 'Stato di costituzione',
        industryClassificationCode: "Codice di classificazione dell'industria",
        confirmCompanyIsNot: 'Confermo che questa azienda non è presente nell’elenco',
        listOfRestrictedBusinesses: 'elenco delle attività soggette a restrizioni',
        incorporationDatePlaceholder: 'Data di inizio (aaaa-mm-gg)',
        incorporationTypes: {
            LLC: 'LLC',
            CORPORATION: 'Società',
            PARTNERSHIP: 'Partnership',
            COOPERATIVE: 'Cooperativa',
            SOLE_PROPRIETORSHIP: 'Ditta individuale',
            OTHER: 'Altro',
        },
        industryClassification: 'A quale settore è classificata l’azienda?',
        industryClassificationCodePlaceholder: 'Cerca il codice di classificazione dell’industria',
    },
    requestorStep: {
        headerTitle: 'Informazioni personali',
        learnMore: 'Scopri di più',
        isMyDataSafe: 'I miei dati sono al sicuro?',
    },
    personalInfoStep: {
        personalInfo: 'Informazioni personali',
        enterYourLegalFirstAndLast: 'Qual è il tuo nome legale?',
        legalFirstName: 'Nome legale di battesimo',
        legalLastName: 'Cognome legale',
        legalName: 'Nome legale',
        legalNameSubtitle: 'Inserisci il tuo nome legale completo come appare sul tuo documento d’identità.',
        enterYourDateOfBirth: 'Qual è la tua data di nascita?',
        enterTheLast4: 'Quali sono le ultime quattro cifre del tuo codice di previdenza sociale?',
        dontWorry: 'Non preoccuparti, non effettuiamo alcun controllo del credito personale!',
        last4SSN: 'Ultime 4 cifre del SSN',
        enterYourAddress: 'Qual è il tuo indirizzo?',
        address: 'Indirizzo',
        addressSubtitle: 'È richiesto un indirizzo fisico. Non sono accettate caselle postali o servizi di inoltro posta.',
        letsDoubleCheck: 'Controlliamo che sia tutto corretto.',
        byAddingThisBankAccount: 'Aggiungendo questo conto bancario, confermi di aver letto, compreso e accettato',
        whatsYourLegalName: 'Qual è il tuo nome legale?',
        whatsYourDOB: 'Qual è la tua data di nascita?',
        whatsYourAddress: 'Qual è il tuo indirizzo?',
        whatsYourSSN: 'Quali sono le ultime quattro cifre del tuo codice di previdenza sociale?',
        noPersonalChecks: 'Non preoccuparti, qui non facciamo controlli del credito personale!',
        whatsYourPhoneNumber: 'Qual è il tuo numero di telefono?',
        weNeedThisToVerify: 'Ci serve per verificare il tuo portafoglio.',
    },
    businessInfoStep: {
        businessInfo: 'Informazioni azienda',
        enterTheNameOfYourBusiness: 'Come si chiama la tua azienda?',
        businessName: 'Ragione sociale dell’azienda',
        enterYourCompanyTaxIdNumber: 'Qual è il numero di partita IVA della tua azienda?',
        taxIDNumber: 'Partita IVA',
        taxIDNumberPlaceholder: '9 cifre',
        enterYourCompanyWebsite: 'Qual è il sito web della tua azienda?',
        companyWebsite: 'Sito web aziendale',
        enterYourCompanyPhoneNumber: 'Qual è il numero di telefono della tua azienda?',
        enterYourCompanyAddress: 'Qual è l’indirizzo della tua azienda?',
        selectYourCompanyType: 'Che tipo di azienda è?',
        companyType: 'Tipo di azienda',
        incorporationType: {
            LLC: 'LLC',
            CORPORATION: 'Società',
            PARTNERSHIP: 'Partnership',
            COOPERATIVE: 'Cooperativa',
            SOLE_PROPRIETORSHIP: 'Ditta individuale',
            OTHER: 'Altro',
        },
        selectYourCompanyIncorporationDate: 'Qual è la data di costituzione della tua azienda?',
        incorporationDate: 'Data di costituzione',
        incorporationDatePlaceholder: 'Data di inizio (aaaa-mm-gg)',
        incorporationState: 'Stato di costituzione',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: 'In quale stato è stata costituita la tua azienda?',
        letsDoubleCheck: 'Controlliamo che sia tutto corretto.',
        companyAddress: 'Indirizzo dell’azienda',
        listOfRestrictedBusinesses: 'elenco delle attività soggette a restrizioni',
        confirmCompanyIsNot: 'Confermo che questa azienda non è presente nell’elenco',
        businessInfoTitle: 'Informazioni aziendali',
        legalBusinessName: 'Ragione sociale legale',
        whatsTheBusinessName: 'Qual è il nome dell’azienda?',
        whatsTheBusinessAddress: 'Qual è l’indirizzo dell’azienda?',
        whatsTheBusinessContactInformation: 'Quali sono le informazioni di contatto dell’azienda?',
        whatsTheBusinessRegistrationNumber: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return 'Qual è il numero di registrazione dell’azienda (CRN)?';
                default:
                    return 'Qual è il numero di registrazione dell’azienda?';
            }
        },
        whatsTheBusinessTaxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'Che cos’è il numero di identificazione del datore di lavoro (EIN)?';
                case CONST.COUNTRY.CA:
                    return 'Cos’è il numero aziendale (BN)?';
                case CONST.COUNTRY.GB:
                    return 'Qual è il numero di partita IVA (VRN)?';
                case CONST.COUNTRY.AU:
                    return 'Che cos’è l’Australian Business Number (ABN)?';
                default:
                    return 'Qual è il numero di partita IVA UE?';
            }
        },
        whatsThisNumber: 'Che numero è?',
        whereWasTheBusinessIncorporated: 'Dove è stata costituita l’azienda?',
        whatTypeOfBusinessIsIt: 'Che tipo di attività è?',
        whatsTheBusinessAnnualPayment: 'Qual è il volume annuo dei pagamenti dell’azienda?',
        whatsYourExpectedAverageReimbursements: 'Qual è l’importo medio di rimborso previsto?',
        registrationNumber: 'Numero di registrazione',
        taxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'EIN';
                case CONST.COUNTRY.CA:
                    return 'BN';
                case CONST.COUNTRY.GB:
                    return 'VRN';
                case CONST.COUNTRY.AU:
                    return 'ABN';
                default:
                    return 'IVA UE';
            }
        },
        businessAddress: 'Indirizzo aziendale',
        businessType: 'Tipo di attività',
        incorporation: 'Costituzione',
        incorporationCountry: 'Paese di costituzione',
        incorporationTypeName: 'Tipo di costituzione',
        businessCategory: 'Categoria aziendale',
        annualPaymentVolume: 'Volume di pagamento annuale',
        annualPaymentVolumeInCurrency: (currencyCode: string) => `Volume annuo dei pagamenti in ${currencyCode}`,
        averageReimbursementAmount: 'Importo medio del rimborso',
        averageReimbursementAmountInCurrency: (currencyCode: string) => `Importo medio del rimborso in ${currencyCode}`,
        selectIncorporationType: 'Seleziona il tipo di costituzione',
        selectBusinessCategory: 'Seleziona categoria aziendale',
        selectAnnualPaymentVolume: 'Seleziona il volume di pagamento annuale',
        selectIncorporationCountry: 'Seleziona il paese di costituzione',
        selectIncorporationState: 'Seleziona lo stato di costituzione',
        selectAverageReimbursement: 'Seleziona l’importo medio del rimborso',
        selectBusinessType: 'Seleziona il tipo di attività',
        findIncorporationType: 'Trova tipo di costituzione',
        findBusinessCategory: 'Trova categoria aziendale',
        findAnnualPaymentVolume: 'Trova il volume annuale dei pagamenti',
        findIncorporationState: 'Trova lo stato di costituzione',
        findAverageReimbursement: 'Trova l’importo medio di rimborso',
        findBusinessType: 'Trova tipo di attività',
        error: {
            registrationNumber: 'Fornisci un numero di registrazione valido',
            taxIDEIN: (country: string) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return 'Inserisci un valido Employer Identification Number (EIN)';
                    case CONST.COUNTRY.CA:
                        return 'Fornisci un numero di partita IVA (BN) valido';
                    case CONST.COUNTRY.GB:
                        return 'Inserisci un numero di partita IVA (VRN) valido';
                    case CONST.COUNTRY.AU:
                        return 'Inserisci un Australian Business Number (ABN) valido';
                    default:
                        return 'Inserisci un numero di partita IVA UE valido';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName: string) => `Possiedi il 25% o più di ${companyName}?`,
        doAnyIndividualOwn25percent: (companyName: string) => `Alcuna persona possiede il 25% o più di ${companyName}?`,
        areThereMoreIndividualsWhoOwn25percent: (companyName: string) => `Ci sono altre persone che possiedono il 25% o più di ${companyName}?`,
        regulationRequiresUsToVerifyTheIdentity: 'La normativa ci impone di verificare l’identità di ogni persona fisica che possiede più del 25% dell’attività.',
        companyOwner: 'Titolare d’azienda',
        enterLegalFirstAndLastName: 'Qual è il nome legale del titolare?',
        legalNameSubtitle: 'Inserisci il nome legale completo del titolare come appare sul suo documento d’identità.',
        legalFirstName: 'Nome legale di battesimo',
        legalLastName: 'Cognome legale',
        enterTheDateOfBirthOfTheOwner: 'Qual è la data di nascita del titolare?',
        enterTheSSN: 'Quali sono le ultime 4 cifre del codice di previdenza sociale del titolare?',
        dontWorry: 'Non preoccuparti, non effettuiamo alcun controllo del credito personale!',
        enterTheOwnersAddress: "Qual è l'indirizzo del proprietario?",
        letsDoubleCheck: 'Controlliamo che sia tutto a posto.',
        legalName: 'Nome legale',
        address: 'Indirizzo',
        byAddingThisBankAccount: 'Aggiungendo questo conto bancario, confermi di aver letto, compreso e accettato',
        owners: 'Proprietari',
    },
    ownershipInfoStep: {
        ownerInfo: 'Info proprietario',
        businessOwner: 'Titolare d’azienda',
        signerInfo: 'Informazioni firmatario',
        doYouOwn: (companyName: string) => `Possiedi il 25% o più di ${companyName}?`,
        doesAnyoneOwn: (companyName: string) => `Alcuna persona possiede il 25% o più di ${companyName}?`,
        regulationsRequire: 'I regolamenti ci impongono di verificare l’identità di ogni persona fisica che possiede oltre il 25% dell’azienda.',
        legalFirstName: 'Nome legale di battesimo',
        legalLastName: 'Cognome legale',
        whatsTheOwnersName: 'Qual è il nome legale del titolare?',
        whatsYourName: 'Qual è il tuo nome legale?',
        whatPercentage: "Quale percentuale dell'azienda appartiene al titolare?",
        whatsYoursPercentage: 'Qual è la percentuale dell’azienda che possiedi?',
        ownership: 'Proprietà',
        whatsTheOwnersDOB: 'Qual è la data di nascita del titolare?',
        whatsYourDOB: 'Qual è la tua data di nascita?',
        whatsTheOwnersAddress: "Qual è l'indirizzo del proprietario?",
        whatsYourAddress: 'Qual è il tuo indirizzo?',
        whatsTheOwnersSSN: 'Qual è il numero di Previdenza Sociale del titolare?',
        whatsYourSSN: 'Qual è il tuo numero di previdenza sociale?',
        whatsYourNationality: 'Qual è il tuo Paese di cittadinanza?',
        whatsTheOwnersNationality: 'Qual è il paese di cittadinanza del titolare?',
        countryOfCitizenship: 'Paese di cittadinanza',
        dontWorry: 'Non preoccuparti, non effettuiamo alcun controllo del credito personale!',
        whyDoWeAsk: 'Perché lo chiediamo?',
        letsDoubleCheck: 'Controlliamo che sia tutto a posto.',
        legalName: 'Nome legale',
        ownershipPercentage: 'Percentuale di proprietà',
        areThereOther: (companyName: string) => `Ci sono altre persone che possiedono il 25% o più di ${companyName}?`,
        owners: 'Proprietari',
        addCertified: 'Aggiungi un organigramma certificato che mostri i titolari effettivi',
        regulationRequiresChart:
            'Le normative ci impongono di raccogliere una copia certificata dell’organigramma della proprietà che mostri ogni persona fisica o entità che possiede almeno il 25% dell’azienda.',
        uploadEntity: 'Carica l’organigramma di proprietà dell’entità',
        noteEntity: 'Nota: il diagramma di proprietà dell’entità deve essere firmato dal tuo commercialista, dal tuo legale o essere notarizzato.',
        certified: 'Schema di proprietà dell’entità certificata',
        selectCountry: 'Seleziona paese',
        findCountry: 'Trova paese',
        address: 'Indirizzo',
        chooseFile: 'Scegli file',
        uploadDocuments: 'Carica documentazione aggiuntiva',
        pleaseUpload: 'Carica qui sotto la documentazione aggiuntiva per aiutarci a verificare la tua identità come titolare diretto o indiretto del 25% o più dell’entità aziendale.',
        acceptedFiles: 'Formati di file accettati: PDF, PNG, JPEG. La dimensione totale dei file per ogni sezione non può superare 5 MB.',
        proofOfBeneficialOwner: 'Prova del titolare effettivo',
        proofOfBeneficialOwnerDescription:
            'Fornisci un’attestazione firmata e un organigramma da parte di un commercialista, notaio o avvocato che verifichi la titolarità del 25% o più dell’azienda. Il documento deve essere datato negli ultimi tre mesi e includere il numero di licenza del firmatario.',
        proofOfBeneficialOwnerDescriptionCA:
            'Fornisci il tuo modulo Schedule 50 (Informazioni sugli azionisti) dalla più recente dichiarazione T2 dell’imposta sul reddito societario, che mostri ogni persona fisica che possiede il 25% o più dell’attività.',
        copyOfID: 'Copia del documento d’identità del titolare effettivo',
        copyOfIDDescription: 'Esempi: passaporto, patente di guida, ecc.',
        proofOfAddress: 'Prova di indirizzo per il titolare effettivo',
        proofOfAddressDescription: 'Esempi: bolletta delle utenze, contratto d’affitto, ecc.',
        codiceFiscale: 'Codice fiscale/Partita IVA',
        codiceFiscaleDescription:
            'Carica un video di una visita in sede o di una chiamata registrata con il firmatario autorizzato. Il firmatario deve fornire: nome e cognome, data di nascita, ragione sociale, numero di registrazione, codice fiscale, sede legale, settore di attività e finalità del conto.',
    },
    completeVerificationStep: {
        completeVerification: 'Completa la verifica',
        confirmAgreements: 'Conferma i seguenti accordi.',
        certifyTrueAndAccurate: 'Dichiaro che le informazioni fornite sono veritiere e accurate',
        certifyTrueAndAccurateError: 'Conferma che le informazioni siano veritiere e accurate',
        isAuthorizedToUseBankAccount: 'Sono autorizzato/a a utilizzare questo conto bancario aziendale per spese aziendali',
        isAuthorizedToUseBankAccountError: 'Devi essere un responsabile con autorizzazione a operare sul conto bancario aziendale',
        termsAndConditions: 'termini e condizioni',
    },
    connectBankAccountStep: {
        validateYourBankAccount: 'Convalida il tuo conto bancario',
        validateButtonText: 'Convalida',
        validationInputLabel: 'Transazione',
        maxAttemptsReached: 'La verifica per questo conto bancario è stata disattivata a causa di troppi tentativi non corretti.',
        description: `Entro 1-2 giorni lavorativi invieremo tre (3) piccoli addebiti sul tuo conto bancario da un nome simile a “Expensify, Inc. Validation”.`,
        descriptionCTA: 'Inserisci l’importo di ogni transazione nei campi sottostanti. Esempio: 1,51.',
        letsChatText: 'Ci siamo quasi! Abbiamo bisogno del tuo aiuto per verificare le ultime informazioni in chat. Pronto?',
        enable2FATitle: 'Previeni le frodi, abilita l’autenticazione a due fattori (2FA)',
        enable2FAText: 'Prendiamo molto sul serio la tua sicurezza. Configura ora l’autenticazione a due fattori (2FA) per aggiungere un ulteriore livello di protezione al tuo account.',
        secureYourAccount: 'Proteggi il tuo account',
    },
    countryStep: {
        confirmBusinessBank: 'Conferma valuta e paese del conto bancario aziendale',
        confirmCurrency: 'Conferma valuta e paese',
        yourBusiness: 'La valuta del conto bancario della tua azienda deve corrispondere alla valuta del tuo spazio di lavoro.',
        youCanChange: 'Puoi cambiare la valuta dello spazio di lavoro nelle tue',
        findCountry: 'Trova paese',
        selectCountry: 'Seleziona paese',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `Questo conto bancario deve essere collegato a uno spazio di lavoro. Vai su <a href="${workspaceRoute}">Spazi di lavoro</a>, seleziona il tuo spazio di lavoro, quindi vai su Flussi di lavoro > Pagamenti > Aggiungi conto bancario.`,
        },
    },
    bankInfoStep: {
        whatAreYour: 'Quali sono i dati del tuo conto bancario aziendale?',
        letsDoubleCheck: 'Controlliamo ancora una volta che sia tutto a posto.',
        thisBankAccount: 'Questo conto bancario sarà utilizzato per i pagamenti aziendali nel tuo spazio di lavoro',
        accountNumber: 'Numero di conto',
        accountHolderNameDescription: 'Nome completo del firmatario autorizzato',
    },
    signerInfoStep: {
        signerInfo: 'Informazioni firmatario',
        areYouDirector: (companyName: string) => `Sei un direttore presso ${companyName}?`,
        regulationRequiresUs: 'La normativa ci impone di verificare che la persona firmataria abbia l’autorità per intraprendere questa azione per conto dell’azienda.',
        whatsYourName: 'Qual è il tuo nome legale',
        fullName: 'Nome legale completo',
        whatsYourJobTitle: 'Qual è la tua qualifica professionale?',
        jobTitle: 'Titolo di lavoro',
        whatsYourDOB: 'Qual è la tua data di nascita?',
        uploadID: 'Carica documento d’identità e prova di indirizzo',
        personalAddress: 'Prova dell’indirizzo personale (ad es. bolletta di utenze)',
        letsDoubleCheck: 'Controlliamo che sia tutto a posto.',
        legalName: 'Nome legale',
        proofOf: 'Prova di indirizzo personale',
        enterOneEmail: (companyName: string) => `Inserisci l’email di un direttore di ${companyName}`,
        regulationRequiresOneMoreDirector: 'La normativa richiede almeno un altro direttore come firmatario.',
        bothSignersMustBeOnIllionReport:
            'Entrambi i firmatari devono essere indicati come amministratori nel report illion dell’azienda. Non possono essere due persone qualsiasi dell’azienda.',
        signerMustBeOnIllionReport: "Il direttore che aggiungi come firmatario deve essere indicato nel report illion dell'azienda.",
        hangTight: 'Un attimo...',
        enterTwoEmails: (companyName: string) => `Inserisci le email di due direttori di ${companyName}`,
        sendReminder: 'Invia un promemoria',
        chooseFile: 'Scegli file',
        weAreWaiting: 'Stiamo aspettando che altre persone verifichino la loro identità come dirigenti dell’azienda.',
        id: "Copia di documento d'identità",
        proofOfDirectors: 'Prova del/i direttore/i',
        proofOfDirectorsDescription: 'Esempi: profilo aziendale Oncorp o registrazione dell’impresa.',
        codiceFiscale: 'Codice fiscale',
        codiceFiscaleDescription: 'Codice fiscale per firmatari, utenti autorizzati e titolari effettivi.',
        PDSandFSG: 'Documentazione informativa PDS, FSG + TMD',
        PDSandFSGDescription: Str.dedent(`
            La nostra partnership con Corpay utilizza una connessione API per sfruttare la loro vasta rete di partner bancari internazionali e alimentare i Rimborsi Globali in Expensify. In conformità con la normativa australiana, ti forniamo la Financial Services Guide (FSG), il Product Disclosure Statement (PDS) e il Target Market Determination (TMD) di Corpay.

            Leggi attentamente i documenti FSG, PDS e TMD, perché contengono tutti i dettagli e informazioni importanti sui prodotti e servizi offerti da Corpay. Conserva questi documenti per riferimento futuro.
        `),
        pleaseUpload: 'Carica ulteriore documentazione qui sotto per aiutarci a verificare la tua identità come amministratore dell’azienda.',
        enterSignerInfo: 'Inserisci le informazioni del firmatario',
        thisStep: 'Questo passaggio è stato completato',
        isConnecting: (bankAccountLastFour: string | undefined, currency: string | undefined) =>
            `ha aggiunto un conto bancario in ${currency} che termina con ${bankAccountLastFour}. Inserisci le tue informazioni di firmatario come direttore in modo che questo conto bancario possa essere utilizzato per pagare i dipendenti.`,
        error: {
            emailsMustBeDifferent: 'Le email devono essere diverse',
        },
    },
    agreementsStep: {
        bankStatement: 'Estratto conto bancario',
        bankStatementDescription: 'Fornisci un estratto conto bancario recente, datato negli ultimi tre mesi, per il conto bancario aziendale che stai collegando.',
        agreements: 'Accordi',
        pleaseConfirm: 'Conferma gli accordi qui sotto',
        regulationRequiresUs: 'La normativa ci impone di verificare l’identità di ogni persona fisica che possiede più del 25% dell’attività.',
        iAmAuthorized: 'Sono autorizzato/a a usare il conto bancario aziendale per le spese aziendali.',
        iCertify: 'Dichiaro che le informazioni fornite sono veritiere e accurate.',
        iAcceptTheTermsAndConditions: `Accetto i <a href="https://www.corpay.com/cross-border/terms">termini e condizioni</a>.`,
        iAcceptTheTermsAndConditionsAccessibility: 'Accetto i termini e le condizioni.',
        accept: 'Accetta e aggiungi conto bancario',
        iConsentToThePrivacyNotice: 'Acconsento all’<a href="https://www.corpay.com/privacy-policy">informativa sulla privacy</a>.',
        iConsentToThePrivacyNoticeAccessibility: 'Acconsento all’informativa sulla privacy.',
        error: {
            authorized: 'Devi essere un responsabile con autorizzazione a operare sul conto bancario aziendale',
            certify: 'Conferma che le informazioni siano veritiere e accurate',
            consent: 'Acconsenti all’informativa sulla privacy',
        },
    },
    docusignStep: {
        subheader: 'Modulo DocuSign',
        pleaseComplete:
            'Completa il modulo di autorizzazione ACH tramite il link Docusign qui sotto e carica qui la copia firmata, così potremo prelevare i fondi direttamente dal tuo conto bancario',
        pleaseCompleteTheBusinessAccount: 'Completa l’Applicazione di Conto Business per l’Accordo di Addebito Diretto',
        pleaseCompleteTheDirect:
            'Completa l’accordo di addebito diretto utilizzando il link Docusign qui sotto e poi carica qui la copia firmata, così potremo prelevare i fondi direttamente dal tuo conto bancario.',
        takeMeTo: 'Portami su DocuSign',
        uploadAdditional: 'Carica documentazione aggiuntiva',
        pleaseUpload: 'Carica il modulo DEFT e la pagina con la firma Docusign',
        pleaseUploadTheDirect: 'Carica la disposizione di addebito diretto e la pagina della firma DocuSign',
    },
    finishStep: {
        letsFinish: 'Finisciamo in chat!',
        thanksFor:
            'Grazie per queste informazioni. Un agente di supporto dedicato esaminerà ora i tuoi dati. Ti ricontatteremo se avremo bisogno di altro, ma nel frattempo non esitare a scriverci per qualsiasi domanda.',
        iHaveA: 'Ho una domanda',
        enable2FA: 'Abilita l’autenticazione a due fattori (2FA) per prevenire le frodi',
        weTake: 'Prendiamo molto sul serio la tua sicurezza. Configura ora l’autenticazione a due fattori (2FA) per aggiungere un ulteriore livello di protezione al tuo account.',
        secure: 'Proteggi il tuo account',
    },
    documentsStep: {
        beforeYouGo: 'Prima di continuare, abbiamo bisogno di alcuni documenti per verificare alcune informazioni',
        subheader: 'Verifica',
        verificationFailed: 'La verifica non è riuscita, quindi avremo bisogno di documenti aggiuntivi per verificare te e la tua azienda',
        taxIDVerification: 'Verifica dell’ID fiscale',
        taxIDVerificationDescription: Str.dedent(`
            Carica uno dei seguenti file:
            • Lettera di assegnazione TIN/EIN dell’IRS
            • Conferma della richiesta TIN/EIN dell’IRS (di solito indica "Congratulations! The EIN has been successfully assigned")
            • Lettera di esenzione fiscale dell’IRS con nome dell’azienda ed EIN
        `),
        nameChangeDocument: 'Documento di cambio nome',
        nameChangeDocumentDescription:
            'Se il nome della tua azienda è cambiato dopo la richiesta del TIN/EIN, abbiamo bisogno di questo documento per verificare il numero di ID fiscale fornito',
        companyAddressVerification: 'Verifica dell’indirizzo aziendale',
        companyAddressVerificationDescription: Str.dedent(`
            Carica uno dei seguenti file:
            • Bolletta recente con nome e indirizzo dell’azienda
            • Estratto conto bancario con nome e indirizzo dell’azienda
            • Contratto di locazione attuale con pagina firme che mostri nome e indirizzo attuale dell’azienda
            • Documento assicurativo con nome e indirizzo dell’azienda
            • Documento di assegnazione TIN con nome e indirizzo dell’azienda
        `),
        userAddressVerification: 'Verifica dell’indirizzo',
        userAddressVerificationDescription: Str.dedent(`
            Carica uno dei seguenti file:
            • Tessera elettorale
            • Patente di guida
            • Estratto conto bancario
            • Bolletta
        `),
        userDOBVerification: 'Verifica della data di nascita',
        userDOBVerificationDescription: 'Carica un documento di identità rilasciato negli Stati Uniti',
        finishViaChat: 'Completa via chat',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: 'Un momento',
        explanationLine: 'Stiamo esaminando le tue informazioni. Potrai procedere con i prossimi passaggi a breve.',
    },
    session: {
        offlineMessageRetry: 'Sembra che tu sia offline. Controlla la connessione e riprova.',
    },
    travel: {
        header: 'Prenota viaggio',
        title: 'Viaggia in modo intelligente',
        subtitle: 'Usa Expensify Travel per ottenere le migliori offerte di viaggio e gestire tutte le tue spese aziendali in un unico posto.',
        features: {
            saveMoney: 'Risparmia denaro sulle tue prenotazioni',
            alerts: 'Ricevi avvisi in tempo reale se i tuoi piani di viaggio cambiano',
        },
        bookTravel: 'Prenota viaggio',
        bookDemo: 'Prenota demo',
        bookADemo: 'Prenota una demo',
        toLearnMore: 'per saperne di più.',
        termsAndConditions: {
            header: 'Prima di continuare...',
            title: 'Rivedi termini e condizioni',
            label: 'Accetto i termini e le condizioni',
            subtitle: `Accetta i <a href="${CONST.TRAVEL_TERMS_URL}">termini e condizioni</a> di Expensify Travel.`,
            error: 'Devi accettare i termini e le condizioni di Expensify Travel per continuare',
            defaultWorkspaceError:
                'Devi impostare uno spazio di lavoro predefinito per abilitare Expensify Travel. Vai su Impostazioni > Spazi di lavoro > fai clic sui tre puntini verticali accanto a uno spazio di lavoro > Imposta come spazio di lavoro predefinito, quindi riprova!',
        },
        flight: 'Volo',
        flightDetails: {
            passenger: 'Passeggero',
            layover: (layover: string) => `<muted-text-label>Hai uno <strong>scalo di ${layover}</strong> prima di questo volo</muted-text-label>`,
            takeOff: 'Decollo',
            landing: 'Pagina iniziale',
            seat: 'Posto',
            class: 'Classe cabina',
            recordLocator: 'Codice di prenotazione',
            cabinClasses: {
                unknown: 'Sconosciuto',
                economy: 'Economy',
                premiumEconomy: 'Premium Economy',
                business: 'Business',
                first: 'Primo',
            },
        },
        hotel: 'Hotel',
        hotelDetails: {
            guest: 'Ospite',
            checkIn: 'Check-in',
            checkOut: 'Check-out',
            roomType: 'Tipo di camera',
            cancellation: 'Politica di cancellazione',
            cancellationUntil: 'Cancellazione gratuita fino al',
            hotelLocalTime: 'ora locale dell’hotel',
            confirmation: 'Numero di conferma',
            cancellationPolicies: {
                unknown: 'Sconosciuto',
                nonRefundable: 'Non rimborsabile',
                freeCancellationUntil: 'Cancellazione gratuita fino al',
                partiallyRefundable: 'Parzialmente rimborsabile',
            },
        },
        car: 'Auto',
        carDetails: {
            rentalCar: 'Noleggio auto',
            pickUp: 'Ritiro',
            dropOff: 'Consegna',
            driver: 'Autista',
            carType: 'Tipo di auto',
            cancellation: 'Politica di cancellazione',
            cancellationUntil: 'Cancellazione gratuita fino al',
            freeCancellation: 'Cancellazione gratuita',
            confirmation: 'Numero di conferma',
        },
        train: 'Binario',
        trainDetails: {
            passenger: 'Passeggero',
            departs: 'Partenza',
            arrives: 'Arriva',
            coachNumber: 'Numero carrozza',
            seat: 'Posto',
            fareDetails: 'Dettagli tariffa',
            confirmation: 'Numero di conferma',
        },
        viewTrip: 'Visualizza viaggio',
        modifyTrip: 'Modifica viaggio',
        tripSupport: 'Supporto viaggio',
        tripDetails: 'Dettagli del viaggio',
        viewTripDetails: 'Visualizza dettagli del viaggio',
        trip: 'Viaggio',
        trips: 'Viaggi',
        tripSummary: 'Riepilogo viaggio',
        departs: 'Partenza',
        errorMessage: 'Si è verificato un errore. Riprova più tardi.',
        phoneError: (phoneErrorMethodsRoute: string) => `<rbr>Per prenotare viaggi, <a href="${phoneErrorMethodsRoute}">aggiungi un’email di lavoro come login principale</a>.</rbr>`,
        domainSelector: {headline: 'Quale dominio vuoi configurare?', title: 'Dominio', subtitle: 'Scegli un dominio per la configurazione di Expensify Travel.', recommended: 'Consigliato'},
        workspaceAddress: {headline: 'Qual è l’indirizzo della tua azienda?'},
        domainPermissionInfo: {
            title: 'Dominio',
            restriction: (domain: string) =>
                `Non hai l'autorizzazione per abilitare Expensify Travel per il dominio <strong>${domain}</strong>. Dovrai invece chiedere a qualcuno di quel dominio di abilitare Travel.`,
            accountantInvitation: `Se sei un contabile, valuta di aderire al <a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">programma per contabili ExpensifyApproved!</a> per abilitare i viaggi per questo dominio.`,
        },
        publicDomainError: {
            title: 'Inizia con Expensify Travel',
            message: `Dovrai usare la tua email di lavoro (ad es. nome@azienda.com) con Expensify Travel, non la tua email personale (ad es. nome@gmail.com).`,
        },
        blockedFeatureModal: {
            title: 'Expensify Travel è stato disattivato',
            message: `Il tuo amministratore ha disattivato Expensify Travel. Segui la policy di prenotazione viaggi della tua azienda per organizzare gli spostamenti.`,
        },
        verifyCompany: {
            title: 'Stiamo esaminando la tua richiesta...',
            message: `Stiamo effettuando alcuni controlli da parte nostra per verificare che il tuo account sia pronto per Expensify Travel. Ti ricontatteremo a breve!`,
            confirmText: 'Ho capito',
            conciergeMessage: ({domain}: {domain: string}) => `Abilitazione dei viaggi non riuscita per il dominio: ${domain}. Verifica e abilita i viaggi per questo dominio.`,
        },
        updates: {
            bookingTicketed: (airlineCode: string, origin: string, destination: string, startDate: string, confirmationID = '') =>
                `Il tuo volo ${airlineCode} (${origin} → ${destination}) del ${startDate} è stato prenotato. Codice di conferma: ${confirmationID}`,
            ticketVoided: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Il tuo biglietto per il volo ${airlineCode} (${origin} → ${destination}) del ${startDate} è stato annullato.`,
            ticketRefunded: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Il tuo biglietto per il volo ${airlineCode} (${origin} → ${destination}) del ${startDate} è stato rimborsato o sostituito.`,
            flightCancelled: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Il tuo volo ${airlineCode} (${origin} → ${destination}) del ${startDate}} è stato cancellato dalla compagnia aerea.`,
            flightScheduleChangePending: (airlineCode: string) => `La compagnia aerea ha proposto una modifica dell’orario per il volo ${airlineCode}; siamo in attesa di conferma.`,
            flightScheduleChangeClosed: (airlineCode: string, startDate?: string) => `Cambio di programma confermato: il volo ${airlineCode} ora parte alle ${startDate}.`,
            flightUpdated: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Il tuo volo ${airlineCode} (${origin} → ${destination}) del ${startDate} è stato aggiornato.`,
            flightCabinChanged: (airlineCode: string, cabinClass?: string) => `La tua classe di cabina è stata aggiornata a ${cabinClass} sul volo ${airlineCode}.`,
            flightSeatConfirmed: (airlineCode: string) => `La tua assegnazione del posto sul volo ${airlineCode} è stata confermata.`,
            flightSeatChanged: (airlineCode: string) => `La tua assegnazione del posto sul volo ${airlineCode} è stata modificata.`,
            flightSeatCancelled: (airlineCode: string) => `La tua assegnazione del posto sul volo ${airlineCode} è stata rimossa.`,
            paymentDeclined: 'Il pagamento per la tua prenotazione aerea non è andato a buon fine. Riprova.',
            bookingCancelledByTraveler: (type: string, id = '') => `Hai annullato la tua prenotazione ${type} ${id}.`,
            bookingCancelledByVendor: (type: string, id = '') => `Il fornitore ha annullato la tua prenotazione ${type} ${id}.`,
            bookingRebooked: (type: string, id = '') => `La tua prenotazione ${type} è stata nuovamente effettuata. Nuovo numero di conferma: ${id}.`,
            bookingUpdated: (type: string) => `La tua prenotazione ${type} è stata aggiornata. Controlla i nuovi dettagli nell’itinerario.`,
            railTicketRefund: (origin: string, destination: string, startDate: string) =>
                `Il tuo biglietto ferroviario per ${origin} → ${destination} del ${startDate} è stato rimborsato. Un accredito verrà elaborato.`,
            railTicketExchange: (origin: string, destination: string, startDate: string) => `Il tuo biglietto ferroviario per ${origin} → ${destination} del ${startDate} è stato cambiato.`,
            railTicketUpdate: (origin: string, destination: string, startDate: string) => `Il tuo biglietto del treno per ${origin} → ${destination} del ${startDate} è stato aggiornato.`,
            defaultUpdate: (type: string) => `La tua prenotazione ${type} è stata aggiornata.`,
            hotelBooked: (hotelName: string, startDate: string) => `La tua prenotazione in hotel presso ${hotelName} (check-in ${startDate}) è stata effettuata.`,
            carBooked: (vendor: string, startDate: string) => `La tua auto a noleggio con ${vendor} (ritiro il ${startDate}) è stata prenotata.`,
            railTicketBooked: (origin: string, destination: string, startDate: string) => `Il tuo biglietto del treno per ${origin} → ${destination} del ${startDate} è stato prenotato.`,
            defaultBooked: (type: string) => `La tua prenotazione ${type} è stata confermata.`,
        },
        flightTo: 'Volo per',
        trainTo: 'Treno per',
        carRental: 'autonoleggio',
        nightIn: 'notte in',
        nightsIn: 'notti a',
        taxID: {
            headline: 'Qual è la tua partita IVA aziendale?',
            title: 'Codice fiscale',
            subtitle: 'Inserisci il codice fiscale della tua entità legale così possiamo configurare la fatturazione dei viaggi nella tua valuta locale.',
            inputLabel: 'Partita IVA dell’entità legale',
            error: {required: 'Inserisci il codice fiscale/partita IVA della tua entità legale.'},
        },
        nudge: {
            airfareManual:
                'Sapevi che puoi prenotare i voli direttamente in Expensify e continuare ad accumulare miglia con i tuoi programmi frequent flyer? La prossima volta evita la seccatura di creare la spesa manualmente e prenota semplicemente tramite <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            airfareCard:
                'Lo sapevi che puoi prenotare i voli direttamente in Expensify e continuare a guadagnare miglia con i tuoi programmi frequent flyer? Carica automaticamente anche le ricevute per te. La prossima volta prenota semplicemente tramite <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            hotelManual:
                'Sapevi che puoi prenotare i soggiorni in hotel direttamente in Expensify e continuare a usare i tuoi programmi fedeltà degli hotel? La prossima volta evita la seccatura di creare manualmente la tua nota spese e prenota semplicemente tramite <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelCard:
                'Lo sapevi che puoi prenotare i soggiorni in hotel direttamente in Expensify e continuare a usare i tuoi programmi fedeltà degli hotel? La prossima volta ti basta prenotare tramite <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            carManual:
                'Lo sapevi che puoi prenotare il noleggio auto direttamente in Expensify e continuare a usare i tuoi programmi fedeltà per il noleggio? La prossima volta evita la seccatura di creare la spesa manualmente e prenota semplicemente tramite <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            carCard:
                'Sapevi che puoi prenotare il noleggio auto direttamente in Expensify e continuare a usare i tuoi programmi fedeltà per il noleggio? La prossima volta ti basta prenotare tramite <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            railManual:
                'Sapevi che puoi prenotare i viaggi in treno direttamente in Expensify continuando a usare i tuoi programmi fedeltà ferroviari e le tue railcard? La prossima volta evita la seccatura di creare la spesa manualmente e prenota semplicemente tramite <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            railCard:
                'Sapevi che puoi prenotare i viaggi in treno direttamente in Expensify e continuare a usare i tuoi programmi fedeltà ferroviari e le railcard? Carica automaticamente anche le ricevute per te. La prossima volta, prenota semplicemente tramite <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            hotelBlockManual:
                'Sapevi che puoi prenotare e gestire viaggi di gruppo come questo direttamente in Expensify? Evita lo stress la prossima volta e prova il nostro strumento <a href="https://help.expensify.com/travel/hubs/event-management/">Eventi di viaggio</a>.',
            hotelBlockCard:
                'Sapevi che puoi prenotare e gestire viaggi di gruppo come questo direttamente in Expensify? Evita lo stress la prossima volta e prova il nostro strumento <a href="https://help.expensify.com/travel/hubs/event-management/">Eventi di viaggio</a>.',
        },
        memberAccessDisabledModal: {
            title: 'Viaggi è disattivato per te',
            message: 'L’amministratore del tuo spazio di lavoro ha disattivato Expensify Travel per te. Contatta il tuo amministratore per ottenere l’accesso.',
            adminMessage: 'Expensify Travel è disattivato per te in questo workspace. Puoi attivarlo in Membri > Accesso a Travel.',
        },
        defaultWorkspaceTravelDisabled: {
            title: 'Non puoi ancora prenotare viaggi',
            message:
                'Sei membro di uno spazio di lavoro con viaggi abilitati, ma non è il tuo spazio di lavoro predefinito. Per prenotare, abilita i viaggi sul tuo spazio di lavoro predefinito oppure imposta come predefinito uno spazio di lavoro con viaggi abilitati.',
        },
        approval: {
            status: {outstanding: 'In sospeso', approved: 'Approvato', rejected: 'Rifiutato', canceled: 'Annullata'},
            deadline: {
                softApproval: (time: string) => `Approvazione automatica tra ${time}. Cancellazione gratuita fino ad allora.`,
                hardApproval: (time: string) => `Annullamento automatico tra ${time} se non approvata.`,
                passed: "La scadenza per l'approvazione è passata.",
            },
            genericError: 'Impossibile aggiornare questa prenotazione. Riprova.',
            noLongerNeedsApproval: 'Questa prenotazione non richiede più la tua approvazione.',
            approveAll: 'Approva tutto',
            rejectBookingTitle: 'Rifiuta prenotazione',
            rejectBookingDescription: 'Spiega loro perché questa prenotazione non può andare.',
            rejectReasonOptional: 'Motivo del rifiuto (facoltativo)',
        },
        bookingCount: ({count}: {count: number}) => ({
            one: '1 prenotazione',
            other: `${count} prenotazioni`,
        }),
        flightBooking: {
            roundTrip: 'Andata e ritorno',
            oneWay: 'Solo andata',
            multiCity: 'Multi-città',
        },
    },
    workspace: {
        common: {
            card: 'Carte',
            expensifyCard: 'Carta Expensify',
            companyCards: 'Carte aziendali',
            personalCards: 'Carte personali',
            workflows: 'Flussi di lavoro',
            workspace: 'Spazio di lavoro',
            findWorkspace: 'Trova spazio di lavoro',
            active: 'Attivo',
            archived: 'Archiviato',
            workspaceStatus: 'Stato dello spazio di lavoro',
            findRoom: 'Trova stanza',
            emptyRoomsTitle: 'Nessuna stanza da mostrare',
            emptyRoomsSubtitle: 'Le stanze di questo spazio di lavoro verranno visualizzate qui.',
            emptyRoomsArchivedTitle: 'Queste stanze sono archiviate',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">Annulla l’archiviazione di questo workspace</a> per usarle di nuovo.</centered-text></muted-text>`,
            edit: 'Modifica spazio di lavoro',
            enabled: 'Abilitato',
            disabled: 'Disattivato',
            everyone: 'Tutti',
            delete: 'Elimina spazio di lavoro',
            settings: 'Impostazioni',
            categories: 'Categorie',
            vendors: 'Fornitori',
            noVendorsFound: 'Nessun fornitore trovato',
            noVendorsFoundDescription: 'Aggiungi fornitori nel tuo software di contabilità e sincronizza di nuovo la connessione.',
            tags: 'Tag',
            customField1: 'Campo personalizzato 1',
            customField2: 'Campo personalizzato 2',
            customFieldHint: 'Aggiungi una codifica personalizzata che si applichi a tutte le spese di questo membro.',
            reports: 'Report',
            reportFields: 'Campi del report',
            invoiceFields: 'Campi fattura',
            reportTitle: 'Titolo del report',
            reportField: 'Campo report',
            taxes: 'Tasse',
            bills: 'Fatture',
            invoices: 'Fatture',
            perDiem: 'Diaria',
            travel: 'Viaggi',
            members: 'Membri',
            accounting: 'Contabilità',
            mcp: 'MCP',
            receiptPartners: 'Partner ricevute',
            rules: 'Regole',
            displayedAs: 'Visualizzato come',
            plan: 'Piano',
            profile: 'Panoramica',
            bankAccount: 'Conto bancario',
            testTransactions: 'Transazioni di prova',
            issueAndManageCards: 'Emetti e gestisci carte',
            reconcileCards: 'Riconcilia carte',
            selectAll: 'Seleziona tutto',
            selected: () => ({
                one: '1 selezionato',
                other: (count: number) => `${count} selezionati`,
            }),
            settlementFrequency: 'Frequenza di regolamento',
            setAsDefault: 'Imposta come spazio di lavoro predefinito',
            defaultNote: `Le ricevute inviate a ${CONST.EMAIL.RECEIPTS} verranno visualizzate in questo workspace.`,
            archive: 'Archivia spazio di lavoro',
            archiveConfirmation: 'Sei sicuro di voler archiviare questo spazio di lavoro?',
            archiveWithThirdPartyCardsConfirmation:
                'Sei sicuro di voler archiviare questo spazio di lavoro? Questa azione annullerà l’assegnazione di tutte le carte di credito agli utenti ed eliminerà definitivamente le spese con carta non inviate.',
            archiveWithExpensifyCardsConfirmation:
                'Sei sicuro di voler archiviare questo spazio di lavoro? Questa azione imposterà tutti i limiti delle Expensify Card a 0 $ e rifiuterà automaticamente qualsiasi nuovo tentativo di acquisto.',
            unarchive: 'Ripristina dall’archivio',
            unarchiveWorkspace: 'Ripristina spazio di lavoro dall’archivio',
            unarchiveConfirmation: 'Sei sicuro di voler ripristinare questo spazio di lavoro dall’archivio?',
            deleteWorkspaceTitle: (workspaceName: string) => `Eliminare ${workspaceName}?`,
            deleteConfirmation: 'Sei sicuro di voler eliminare questo spazio di lavoro?',
            deleteWithCardsConfirmation: 'Sei sicuro di voler eliminare questo spazio di lavoro? Questa azione rimuoverà tutti i feed delle carte e le carte assegnate.',
            deleteOpenExpensifyCardsError: 'La tua azienda ha ancora delle Carte Expensify. Per favore, <concierge-link>contatta Concierge</concierge-link> per rimuoverle.',
            deleteTravelBillingError: 'La tua azienda ha ancora la Fatturazione Viaggi Consolidata attivata.',
            outstandingBalanceWarning:
                'Hai un saldo in sospeso che deve essere saldato prima di eliminare il tuo ultimo workspace. Vai alle impostazioni dell’abbonamento per risolvere il pagamento.',
            settleBalance: 'Vai all’abbonamento',
            unavailable: 'Spazio di lavoro non disponibile',
            memberNotFound: 'Membro non trovato. Per invitare un nuovo membro allo spazio di lavoro, usa il pulsante di invito qui sopra.',
            notAuthorized: `Non hai accesso a questa pagina. Se stai cercando di unirti a questo workspace, chiedi al proprietario del workspace di aggiungerti come membro. Qualcos'altro? Contatta ${CONST.EMAIL.CONCIERGE}.`,
            goToWorkspace: 'Vai allo spazio di lavoro',
            duplicateWorkspace: 'Duplica spazio di lavoro',
            duplicateWorkspacePrefix: 'Duplica',
            goToWorkspaces: 'Vai agli spazi di lavoro',
            clearFilter: 'Cancella filtro',
            workspaceName: 'Nome workspace',
            workspaceOwner: 'Proprietario',
            keepMeAsAdmin: 'Mantienimi come amministratore',
            workspaceType: 'Tipo di workspace',
            workspaceAvatar: 'Avatar spazio di lavoro',
            clientID: 'ID cliente',
            clientIDInputHint: "Inserisci l'identificativo univoco del cliente",
            mustBeOnlineToViewMembers: 'Devi essere online per visualizzare i membri di questo spazio di lavoro.',
            moreFeatures: 'Altre funzionalità',
            requested: 'Richiesto',
            distanceRates: 'Tariffe chilometriche',
            defaultDescription: 'Un unico posto per tutte le tue ricevute e spese.',
            descriptionHint: 'Condividi informazioni su questo workspace con tutti i membri.',
            welcomeNote: 'Usa Expensify per inviare le tue ricevute per il rimborso, grazie!',
            invitedYouToWorkspace: (inviterName: string, workspaceName: string) => `# ${inviterName} ti ha invitato a ${workspaceName}`,
            subscription: 'Abbonamento',
            markAsEntered: 'Segna come inserito manualmente',
            markAsExported: 'Segna come esportato',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}) => `Esporta in ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: 'Controlliamo che sia tutto corretto.',
            lineItemLevel: 'Livello voce di dettaglio',
            reportLevel: 'Livello report',
            topLevel: 'Primo livello',
            appliedOnExport: 'Non importato in Expensify, applicato all’esportazione',
            shareNote: {
                preApproveJoinRequests: (domain: string) => `Pre-approva automaticamente le richieste di adesione da <strong>${domain}</strong>`,
                header: 'Condividi il tuo spazio di lavoro con altri membri',
                content: (adminsRoomLink: string) =>
                    `Condividi questo codice QR o copia il link qui sotto per facilitare ai membri la richiesta di accesso al tuo spazio di lavoro. Tutte le richieste di adesione allo spazio di lavoro verranno visualizzate nella stanza <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a> per la tua revisione.`,
            },
            connectTo: (connectionName: AllConnectionName) => `Connetti a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            createNewConnection: 'Crea nuova connessione',
            reuseExistingConnection: 'Riutilizza connessione esistente',
            existingConnections: 'Connessioni esistenti',
            existingConnectionsDescription: (connectionName: AllConnectionName) =>
                `Poiché ti sei già connesso a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} in passato, puoi scegliere di riutilizzare una connessione esistente o crearne una nuova.`,
            lastSyncDate: (connectionName: string, formattedDate: string) => `${connectionName} - Ultima sincronizzazione ${formattedDate}`,
            authenticationError: (connectionName: string) => `Impossibile connettersi a ${connectionName} a causa di un errore di autenticazione.`,
            learnMore: 'Scopri di più',
            memberAlternateText: 'Invia e approva i report.',
            adminAlternateText: 'Gestisci i report e le impostazioni dello spazio di lavoro.',
            auditorAlternateText: 'Visualizza e commenta i report.',
            guestAlternateText: 'Invia i report con visibilità limitata.',
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return 'Amministratore dello spazio di lavoro';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return 'Revisore';
                    case CONST.POLICY.ROLE.GUEST:
                        return 'Ospite';
                    case CONST.POLICY.ROLE.EDITOR:
                        return 'Editor';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return 'Amministrazione carta';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return 'Gestione persone';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return 'Amministratore pagamenti';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return 'Solo approvazione';
                    case CONST.POLICY.ROLE.USER:
                        return 'Membro';
                    default:
                        return 'Membro';
                }
            },
            frequency: {
                manual: 'Manualmente',
                instant: 'Immediato',
                immediate: 'Quotidiano',
                trip: 'Per viaggio',
                weekly: 'Settimanale',
                semimonthly: 'Due volte al mese',
                monthly: 'Mensile',
            },
            planType: 'Tipo di piano',
            youCantDowngradeInvoicing:
                'Non puoi effettuare il downgrade del tuo piano su un abbonamento fatturato. Per discutere o apportare modifiche al tuo abbonamento, contatta il tuo account manager o Concierge per ricevere assistenza.',
            defaultCategory: 'Categoria predefinita',
            viewTransactions: 'Visualizza transazioni',
            policyExpenseChatName: (displayName: string) => `Spese di ${displayName}`,
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: 'Diretto',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: 'Nessuno',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: 'Indiretto',
            },
            budgetFrequency: {monthly: 'mensile', yearly: 'annuale'},
            budgetFrequencyUnit: {monthly: 'mese', yearly: 'anno'},
            budgetTypeForNotificationMessage: {tag: 'etichetta', category: 'categoria'},
            deepDiveExpensifyCard: `<muted-text-label>Le transazioni della Carta Expensify verranno esportate automaticamente in un "Conto Passivo Carta Expensify" creato con <a href="${CONST.DEEP_DIVE_EXPENSIFY_CARD}">la nostra integrazione</a>.</muted-text-label>`,
            travelBilling: 'Esporta le spese di fatturazione viaggio consolidate come',
            travelBillingVendor: 'Fornitore di viaggi',
            travelBillingPayableAccount: 'Conto debiti per viaggi',
            hr: 'Risorse umane',
            recruiting: 'Assunzioni',
            rooms: 'Stanze',
            findDomain: 'Trova dominio',
            cardAdminAlternateText: 'Gestisci le carte dello spazio di lavoro.',
            peopleAdminAlternateText: 'Gestisci i membri e i flussi di approvazione.',
            paymentsAdminAlternateText: 'Gestisci i pagamenti del flusso di lavoro.',
            approveOnlyAlternateText: 'Approva solo i report.',
            readOnlyActionTitle: 'Non così in fretta...',
            readOnlyActionPrompt: 'Il tuo ruolo nello spazio di lavoro può visualizzare queste impostazioni, ma non può modificarle.',
            noAccessActionPrompt: 'Il tuo ruolo nello spazio di lavoro non ha accesso a queste impostazioni. Chiedi a un amministratore se ne hai bisogno.',
            connections: 'Connessioni',
            newRoles: 'Nuovi ruoli',
            adminRoles: 'Ruoli amministratore',
            otherRoles: 'Altri ruoli',
            roleSelectorDescription: `Assegna un ruolo per gestire le autorizzazioni di spazio di lavoro di un membro. <a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">Confronta i ruoli dello spazio di lavoro</a>.`,
            roleSelectorFeedback: 'Non vedi il ruolo che ti serve?',
            roleSelectorFeedbackLink: 'Facci sapere',
        },
        createdForClient: {
            title: 'Hai creato uno spazio di lavoro per il tuo cliente!',
            description: 'Ottime notizie 🎉. Contattaci se hanno bisogno di aiuto con la configurazione.',
        },
        mcp: {
            claude: {
                title: 'Claude',
            },
            cursor: {
                title: 'Cursor',
            },
            chatgpt: {
                title: 'ChatGPT',
            },
            grok: {
                title: 'Grok',
            },
        },
        connections: {
            tabs: {
                [CONST.TAB.CONNECTIONS.ALL]: 'Tutto',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: 'Contabilità',
                [CONST.TAB.CONNECTIONS.PEOPLE]: 'Risorse umane e persone',
                [CONST.TAB.CONNECTIONS.RECRUITING]: 'Assunzioni',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: 'Ricevute',
                [CONST.TAB.CONNECTIONS.AI]: 'IA e MCP',
            },
            findConnections: 'Trova connessioni',
            configure: 'Configura',
            fix: 'Correggi',
            active: 'Attivo',
            broken: 'Guasto',
            brokenConnection: 'Impossibile sincronizzare a causa di una connessione interrotta',
            replaceConnectionTitle: 'Sostituire la connessione?',
            offer: 'Offerta',
            replaceConnectionPrompt: (connectionName: string) => `Questo rimuoverà la tua connessione ${connectionName} attuale.`,
            hrisListing: (providerName: string) => `${providerName} (HRIS)`,
            atsListing: (providerName: string) => `${providerName} (ATS)`,
            suggestIntegration: "Non vedi la tua? Suggerisci un'integrazione, la valuteremo.",
            noResultsPrompt: `<muted-text><centered-text>Modifica la tua ricerca oppure <a href="#">suggerisci un'integrazione</a>.</centered-text></muted-text>`,
            allConnectedTitle: 'Sei tutto connesso',
            allConnectedPrompt: `<muted-text><centered-text>Qui è già tutto collegato. Puoi anche <a href="#">suggerire un'integrazione</a>.</centered-text></muted-text>`,
        },
        receiptPartners: {
            lyft: {title: 'Lyft'},
            instacart: {title: 'Instacart'},
            doordash: {title: 'DoorDash'},
            americanAirlines: {title: 'American Airlines'},
            united: {title: 'United'},
            delta: {title: 'Delta'},
            kayak: {title: 'KAYAK'},
            uber: {
                subtitle: (organizationName: string) =>
                    organizationName ? `Connesso a ${organizationName}` : 'Automatizza le spese di viaggio e di consegna dei pasti in tutta la tua organizzazione.',
                sendInvites: 'Invia inviti',
                sendInvitesDescription:
                    'Questi membri dello spazio di lavoro non hanno ancora un account Uber for Business. Deseleziona i membri che non desideri invitare in questo momento.',
                confirmInvite: 'Conferma invito',
                manageInvites: 'Gestisci inviti',
                confirm: 'Conferma',
                allSet: 'Tutto pronto',
                readyToRoll: 'Sei pronto per iniziare',
                takeBusinessRideMessage: 'Fai una corsa di lavoro e le tue ricevute Uber verranno importate in Expensify. Vai!',
                all: 'Tutto',
                linked: 'Collegato',
                outstanding: 'In sospeso',
                status: {
                    resend: 'Invia di nuovo',
                    invite: 'Invita',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: 'Collegato',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: 'In sospeso',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: 'Sospeso',
                },
                centralBillingAccount: 'Account di fatturazione centrale',
                centralBillingDescription: 'Scegli dove importare tutte le ricevute Uber.',
                invitationFailure: 'Invito del membro a Uber for Business non riuscito',
                autoInvite: 'Invita nuovi membri del workspace a Uber for Business',
                autoRemove: 'Disattiva i membri rimossi dello spazio di lavoro da Uber for Business',
                emptyContent: {
                    title: 'Nessun invito in sospeso',
                    subtitle: 'Urrà! Abbiamo cercato ovunque e non abbiamo trovato alcun invito in sospeso.',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>Imposta le tariffe di diaria per controllare la spesa giornaliera dei dipendenti. <a href="${CONST.DEEP_DIVE_PER_DIEM}">Scopri di più</a>.</muted-text>`,
            amount: 'Importo',
            deleteRates: () => ({
                one: 'Elimina tariffa',
                other: 'Elimina tariffe',
            }),
            deletePerDiemRate: 'Elimina tariffa di diaria',
            deleteRatesError: 'Non è stato possibile eliminare le tariffe di diaria. Riprova.',
            findPerDiemRate: 'Trova tariffa diaria',
            areYouSureDelete: () => ({
                one: 'Sei sicuro di voler eliminare questa tariffa?',
                other: 'Sei sicuro di voler eliminare queste tariffe?',
            }),
            emptyList: {
                title: 'Diaria',
                subtitle: 'Imposta le tariffe di diaria per controllare la spesa giornaliera dei dipendenti. Importa le tariffe da un foglio di calcolo per iniziare.',
            },
            requestEmptyList: {
                title: 'Ancuna nessuna tariffa di diaria',
                subtitle: (workspaceName?: string) =>
                    workspaceName
                        ? `${workspaceName} non ha nessuna tariffa di diaria. Chiedi a un amministratore di aggiungerne.`
                        : 'Questo spazio di lavoro non ha nessuna tariffa di diaria. Chiedi a un amministratore di aggiungerne.',
                adminSubtitle: 'Aggiungi le tariffe giornaliere per organizzare le tue spese.',
            },
            importPerDiemRates: 'Importa tariffe di diaria',
            editPerDiemRate: 'Modifica tariffa diaria',
            editPerDiemRates: 'Modifica le tariffe di diaria',
            editDestinationSubtitle: (destination: string) => `L’aggiornamento di questa destinazione la modificherà per tutte le sottotariffe di diaria ${destination}.`,
            editCurrencySubtitle: (destination: string) => `L’aggiornamento di questa valuta la modificherà per tutte le sottotariffe di diaria ${destination}.`,
            missingPerDiemUnit: 'Il per diem non è configurato correttamente in questo workspace. Contatta Concierge per ricevere aiuto.',
        },
        qbd: {
            exportOutOfPocketExpensesDescription: 'Imposta come esportare le spese anticipate in QuickBooks Desktop.',
            exportOutOfPocketExpensesCheckToggle: 'Contrassegna assegni come "stampa in seguito"',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in QuickBooks Desktop.',
            date: 'Data di esportazione',
            exportInvoices: 'Esporta fatture in',
            exportExpensifyCard: 'Esporta le transazioni Carta Expensify come',
            account: 'Account',
            accountDescription: 'Scegli dove registrare le scritture contabili.',
            accountsPayable: 'Debiti verso fornitori',
            accountsPayableDescription: 'Scegli dove creare le fatture fornitore.',
            bankAccount: 'Conto bancario',
            notConfigured: 'Non configurato',
            bankAccountDescription: 'Scegli da dove inviare gli assegni.',
            creditCardAccount: 'Conto della carta di credito',
            exportDate: {
                label: 'Data di esportazione',
                description: 'Usa questa data quando esporti i report in QuickBooks Desktop.',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: "Data dell'ultima spesa",
                        description: 'Data della spesa più recente nel rendiconto.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data di esportazione',
                        description: 'Data in cui il resoconto è stato esportato in QuickBooks Desktop.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data di invio',
                        description: "Data in cui il report è stato inviato per l'approvazione.",
                    },
                },
            },
            exportCheckDescription: 'Creeremo un assegno dettagliato per ogni report di Expensify e lo invieremo dal conto bancario qui sotto.',
            exportJournalEntryDescription: 'Creeremo una registrazione contabile dettagliata per ogni report di Expensify e la registreremo sul conto qui sotto.',
            exportVendorBillDescription:
                'Creeremo una fattura fornitore dettagliata per ogni report di Expensify e la aggiungeremo al conto qui sotto. Se questo periodo è chiuso, registreremo al 1º del periodo aperto successivo.',
            outOfPocketTaxEnabledDescription:
                'QuickBooks Desktop non supporta le imposte nelle esportazioni di registrazioni contabili. Poiché le imposte sono abilitate nel tuo spazio di lavoro, questa opzione di esportazione non è disponibile.',
            outOfPocketTaxEnabledError: 'Le registrazioni contabili non sono disponibili quando le imposte sono abilitate. Scegli un’altra opzione di esportazione.',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Carta di credito',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Fattura fornitore',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Registrazione contabile',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Assegno',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]:
                    'Creeremo un assegno dettagliato per ogni report di Expensify e lo invieremo dal conto bancario qui sotto.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    'Abbineremo automaticamente il nome dell’esercente sulla transazione con carta di credito a qualsiasi fornitore corrispondente in QuickBooks. Se non esistono fornitori, creeremo un fornitore “Varie carta di credito” per l’associazione.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Creeremo una fattura dettagliata del fornitore per ogni report Expensify con la data dell’ultima spesa e la aggiungeremo al conto qui sotto. Se questo periodo è chiuso, registreremo al 1º del periodo aperto successivo.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Scegli dove esportare le transazioni della carta di credito.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Scegli un fornitore da applicare a tutte le transazioni con carta di credito.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: 'Scegli da dove inviare gli assegni.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Le note fornitore non sono disponibili quando le sedi sono abilitate. Scegli un’opzione di esportazione diversa.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]:
                    'Gli assegni non sono disponibili quando le sedi sono abilitate. Scegli un’opzione di esportazione diversa.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Le registrazioni contabili non sono disponibili quando le imposte sono abilitate. Scegli un’altra opzione di esportazione.',
            },
            noAccountsFound: 'Nessun account trovato',
            noAccountsFoundDescription: 'Aggiungi il conto in QuickBooks Desktop e sincronizza di nuovo la connessione',
            qbdSetup: 'Configurazione QuickBooks Desktop',
            requiredSetupDevice: {
                title: 'Impossibile connettersi da questo dispositivo',
                body1: 'Dovrai configurare questa connessione dal computer che ospita il file aziendale di QuickBooks Desktop.',
                body2: 'Una volta connesso, potrai sincronizzare ed esportare da qualsiasi luogo.',
            },
            setupPage: {
                title: 'Apri questo link per connetterti',
                body: 'Per completare la configurazione, apri il seguente link sul computer in cui è in esecuzione QuickBooks Desktop.',
                setupErrorTitle: 'Qualcosa è andato storto',
                setupErrorBody: (conciergeLink: string) =>
                    `<muted-text><centered-text>Al momento la connessione a QuickBooks Desktop non funziona. Riprova più tardi oppure <a href="${conciergeLink}">contatta Concierge</a> se il problema persiste.</centered-text></muted-text>`,
            },
            importDescription: 'Scegli quali configurazioni di codifica importare da QuickBooks Desktop in Expensify.',
            classes: 'Classi',
            items: 'Elementi',
            customers: 'Clienti/progetti',
            exportCompanyCardsDescription: 'Imposta come le spese con carta aziendale vengono esportate in QuickBooks Desktop.',
            defaultVendorDescription: 'Imposta un fornitore predefinito che verrà applicato a tutte le transazioni con carta di credito al momento dell’esportazione.',
            accountsDescription: 'Il tuo piano dei conti di QuickBooks Desktop verrà importato in Expensify come categorie.',
            accountsSwitchTitle: 'Scegli se importare i nuovi conti come categorie abilitate o disabilitate.',
            accountsSwitchDescription: 'Le categorie abilitate saranno disponibili per i membri da selezionare quando creano le loro spese.',
            classesDescription: 'Scegli come gestire le classi di QuickBooks Desktop in Expensify.',
            tagsDisplayedAsDescription: 'Livello voce di dettaglio',
            reportFieldsDisplayedAsDescription: 'Livello report',
            customersDescription: 'Scegli come gestire i clienti/progetti di QuickBooks Desktop in Expensify.',
            advancedConfig: {
                autoSyncDescription: 'Expensify si sincronizzerà automaticamente con QuickBooks Desktop ogni giorno.',
                createEntities: 'Crea automaticamente le entità',
                createEntitiesDescription: 'Crea automaticamente le anagrafiche fornitori dei dipendenti in QuickBooks Desktop se non esistono già.',
                fxExpenseAccount: 'Conto commissioni di conversione valutaria',
                fxExpenseAccountDescription:
                    'Quando la tua azienda copre il costo di conversione valutaria su un rimborso pagato all’estero, lo aggiungeremo all’esportazione come riga extra codificata su questo conto.',
            },
            itemsDescription: 'Scegli come gestire gli elementi di QuickBooks Desktop in Expensify.',
            accountingMethods: {
                label: 'Quando esportare',
                description: 'Scegli quando esportare le spese:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate una volta approvate definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                },
            },
            noVendorsFoundDescription: 'Aggiungi i fornitori in QuickBooks Desktop e sincronizza di nuovo la connessione',
        },
        qbo: {
            connectedTo: 'Collegato a',
            entity: 'Entità',
            entitySelectDescription: 'Seleziona l’entità da sincronizzare con questo spazio di lavoro.',
            connectNewEntity: 'Collega una nuova entità',
            importDescription: (integrationName = 'QuickBooks Online') => `Scegli quali configurazioni di codifica importare da ${integrationName} in Expensify.`,
            classes: 'Classi',
            locations: 'Sedi',
            customers: 'Clienti/progetti',
            items: 'Articoli',
            accountsDescription: (integrationName = 'QuickBooks Online') => `Il tuo piano dei conti di ${integrationName} verrà importato in Expensify come categorie.`,
            accountsSwitchTitle: 'Scegli se importare i nuovi conti come categorie abilitate o disabilitate.',
            accountsSwitchDescription: 'Le categorie abilitate saranno disponibili per i membri da selezionare quando creano le loro spese.',
            classesDescription: (integrationName = 'QuickBooks Online') => `Scegli come gestire le classi di ${integrationName} in Expensify.`,
            customersDescription: (integrationName = 'QuickBooks Online') => `Scegli come gestire i clienti/progetti di ${integrationName} in Expensify.`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `Scegli come gestire le sedi di ${integrationName} in Expensify.`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `Scegli come gestire gli articoli di ${integrationName} in Expensify.`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `Scegli come gestire le imposte di ${integrationName} in Expensify.`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} non supporta le sedi a livello di riga per assegni o fatture fornitori. Se desideri avere le sedi a livello di riga, assicurati di utilizzare registrazioni contabili e spese con carta di credito/debito.`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') =>
                `${integrationName} non supporta le imposte sulle registrazioni contabili. Modifica l’opzione di esportazione in fattura fornitore o assegno.`,
            exportDescription: (integrationName = 'QuickBooks Online') => `Configura come i dati di Expensify vengono esportati in ${integrationName}.`,
            date: 'Data di esportazione',
            exportInvoices: 'Esporta fatture in',
            exportExpensifyCard: 'Esporta le transazioni Carta Expensify come',
            exportDate: {
                label: 'Data di esportazione',
                description: (integrationName = 'QuickBooks Online') => `Usa questa data quando esporti i report in ${integrationName}.`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: "Data dell'ultima spesa",
                        description: 'Data della spesa più recente nel rendiconto.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data di esportazione',
                        description: (integrationName = 'QuickBooks Online') => `Data in cui il report è stato esportato in ${integrationName}.`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data di invio',
                        description: "Data in cui il report è stato inviato per l'approvazione.",
                    },
                },
            },
            receivable: 'Crediti verso clienti',
            archive: 'Archivio crediti verso clienti',
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `Usa questo conto quando esporti le fatture in ${integrationName}.`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `Imposta come esportare gli acquisti con carta aziendale in ${integrationName}.`,
            vendor: 'Fornitore',
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `Imposta come esportare le spese anticipate in ${integrationName}.`,
            exportCheckDescription: 'Creeremo un assegno dettagliato per ogni report di Expensify e lo invieremo dal conto bancario qui sotto.',
            exportJournalEntryDescription: 'Creeremo una registrazione contabile dettagliata per ogni report di Expensify e la registreremo sul conto qui sotto.',
            exportVendorBillDescription:
                'Creeremo una fattura fornitore dettagliata per ogni report di Expensify e la aggiungeremo al conto qui sotto. Se questo periodo è chiuso, registreremo al 1º del periodo aperto successivo.',
            account: 'Account',
            accountDescription: 'Scegli dove registrare le scritture contabili.',
            accountsPayable: 'Debiti verso fornitori',
            accountsPayableDescription: 'Scegli dove creare le fatture fornitore.',
            bankAccount: 'Conto bancario',
            notConfigured: 'Non configurato',
            bankAccountDescription: 'Scegli da dove inviare gli assegni.',
            creditCardAccount: 'Conto della carta di credito',
            travelBillingDescription: (integrationName = 'QuickBooks Online') =>
                `Le spese di viaggio verranno esportate come addebiti su carta di credito nel conto ${integrationName} specificato di seguito.`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} non supporta le sedi nelle esportazioni di fatture fornitore quando le sedi sono importate come tag. Poiché nel tuo spazio di lavoro hai sedi importate come tag, questa opzione di esportazione non è disponibile.`,
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} non supporta le imposte nelle esportazioni delle registrazioni contabili. Poiché hai le imposte abilitate nel tuo spazio di lavoro, questa opzione di esportazione non è disponibile.`,
            outOfPocketTaxEnabledError: 'Le registrazioni contabili non sono disponibili quando le imposte sono abilitate. Scegli un’altra opzione di esportazione.',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `Expensify si sincronizzerà automaticamente con ${integrationName} ogni giorno.`,
                inviteEmployees: 'Invita dipendenti',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') => `Importa i record dei dipendenti da ${integrationName} e invita i dipendenti a questo workspace.`,
                createEntities: 'Crea automaticamente le entità',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') =>
                    `Crea automaticamente le anagrafiche fornitori dei dipendenti in ${integrationName} se non esistono già e crea automaticamente i clienti quando si esportano le fatture.`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') =>
                    `Ogni volta che un report viene pagato tramite Expensify ACH, il corrispondente pagamento della fattura verrà creato nell’account ${integrationName} qui sotto.`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `Conto pagamenti fatture ${integrationName}`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `Conto incassi fatture ${integrationName}`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') => `Scegli da dove pagare le fatture e creeremo il pagamento in ${integrationName}.`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') => `Scegli dove ricevere i pagamenti delle fatture e creeremo il pagamento in ${integrationName}.`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `Conto commissioni di conversione valutaria ${integrationName}`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') =>
                    `Quando la tua azienda copre il costo di conversione valutaria su un pagamento effettuato all’estero, registreremo quel costo su questo conto in ${integrationName} come registrazione contabile.`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Abbineremo automaticamente il nome dell'esercente sulla transazione con carta di debito ai fornitori corrispondenti in ${integrationName}. Se non esistono fornitori, creeremo un fornitore “Spese varie carta di debito” per l’associazione.`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Abbineremo automaticamente il nome dell’esercente sulla transazione con carta di credito a qualsiasi fornitore corrispondente in ${integrationName}. Se non esistono fornitori, creeremo un fornitore “Varie carta di credito” per l’associazione.`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: 'Carta di debito',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Carta di credito',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Fattura fornitore',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Registrazione contabile',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Assegno',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Creeremo una fattura dettagliata del fornitore per ogni report Expensify con la data dell’ultima spesa e la aggiungeremo al conto qui sotto. Se questo periodo è chiuso, registreremo al 1º del periodo aperto successivo.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: 'Scegli dove esportare le transazioni della carta di debito.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Scegli dove esportare le transazioni della carta di credito.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Scegli un fornitore da applicare a tutte le transazioni con carta di credito.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Le note fornitore non sono disponibili quando le sedi sono abilitate. Scegli un’opzione di esportazione diversa.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Gli assegni non sono disponibili quando le sedi sono abilitate. Scegli un’opzione di esportazione diversa.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Le registrazioni contabili non sono disponibili quando le imposte sono abilitate. Scegli un’altra opzione di esportazione.',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Scegli un conto valido per l’esportazione delle fatture fornitore',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Scegli un conto valido per l’esportazione della registrazione contabile',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Scegli un conto valido per l’esportazione degli assegni',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `Per utilizzare l’esportazione delle fatture fornitore, configura un conto debiti verso fornitori in ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') =>
                    `Per utilizzare l’esportazione delle registrazioni contabili, configura un conto contabile in ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') =>
                    `Per usare l’esportazione degli assegni, configura un conto bancario in ${integrationName}`,
            },
            noAccountsFound: 'Nessun account trovato',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `Aggiungi il conto in ${integrationName} e sincronizza nuovamente la connessione.`,
            accountingMethods: {
                label: 'Quando esportare',
                description: 'Scegli quando esportare le spese:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate una volta approvate definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                },
            },
        },
        workspaceList: {
            joinNow: 'Iscriviti ora',
            askToJoin: 'Chiedi di unirti',
        },
        xero: {
            organization: 'Organizzazione Xero',
            organizationDescription: "Scegli l'organizzazione Xero da cui desideri importare i dati.",
            importDescription: 'Scegli quali configurazioni di codifica importare da Xero in Expensify.',
            accountsDescription: 'Il tuo piano dei conti Xero verrà importato in Expensify come categorie.',
            accountsSwitchTitle: 'Scegli se importare i nuovi conti come categorie abilitate o disabilitate.',
            accountsSwitchDescription: 'Le categorie abilitate saranno disponibili per i membri da selezionare quando creano le loro spese.',
            trackingCategories: 'Categorie di monitoraggio',
            trackingCategoriesDescription: 'Scegli come gestire le categorie di monitoraggio Xero in Expensify.',
            mapTrackingCategoryTo: (categoryName: string) => `Mappa ${categoryName} di Xero a`,
            mapTrackingCategoryToDescription: (categoryName: string) => `Scegli dove mappare ${categoryName} quando esporti in Xero.`,
            customers: 'Riaddebita ai clienti',
            customersDescription:
                'Scegli se rifatturare i clienti in Expensify. I tuoi contatti cliente di Xero possono essere associati alle spese ed esportati in Xero come fatture di vendita.',
            taxesDescription: 'Scegli come gestire le imposte Xero in Expensify.',
            notImported: 'Non importato',
            notConfigured: 'Non configurato',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Predefinito contatto Xero',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: 'Tag',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: 'Campi del report',
            },
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Xero.',
            purchaseBill: 'Fattura di acquisto',
            exportDeepDiveCompanyCard:
                'Le spese esportate verranno registrate come transazioni bancarie sul conto bancario Xero indicato di seguito e le date delle transazioni corrisponderanno alle date sul tuo estratto conto bancario.',
            bankTransactions: 'Transazioni bancarie',
            travelBillingDescription: 'Le spese di viaggio verranno esportate come transazioni bancarie nel conto Xero specificato di seguito.',
            xeroBankAccount: 'Conto bancario Xero',
            bankAccount: 'Conto bancario',
            xeroBankAccountDescription: 'Scegli dove registrare le spese come transazioni bancarie.',
            exportExpensesDescription: 'I report verranno esportati come note di acquisto con la data e lo stato selezionati di seguito.',
            purchaseBillDate: 'Data fattura di acquisto',
            exportInvoices: 'Esporta fatture come',
            salesInvoice: 'Fattura di vendita',
            exportInvoicesDescription: 'Le fatture di vendita mostrano sempre la data in cui la fattura è stata inviata.',
            advancedConfig: {
                autoSyncDescription: 'Expensify si sincronizzerà automaticamente con Xero ogni giorno.',
                purchaseBillStatusTitle: 'Stato della fattura di acquisto',
                reimbursedReportsDescription: 'Ogni volta che un report viene pagato tramite Expensify ACH, il corrispondente pagamento della fattura verrà creato nel conto Xero qui sotto.',
                xeroBillPaymentAccount: 'Conto di pagamento fatture Xero',
                xeroInvoiceCollectionAccount: 'Conto incassi fatture Xero',
                xeroBillPaymentAccountDescription: 'Scegli da dove pagare le fatture e creeremo il pagamento in Xero.',
                invoiceAccountSelectorDescription: 'Scegli dove ricevere i pagamenti delle fatture e creeremo il pagamento in Xero.',
                xeroFxExpenseAccount: 'Conto commissioni conversione valuta Xero',
                fxExpenseAccountDescription:
                    'Quando la tua azienda copre il costo di conversione valutaria su un pagamento effettuato all’estero, registreremo quel costo su questo conto in Xero come transazione di tipo “spesa di denaro”.',
            },
            exportDate: {
                label: 'Data fattura di acquisto',
                description: 'Usa questa data quando esporti i report su Xero.',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: "Data dell'ultima spesa",
                        description: 'Data della spesa più recente nel rendiconto.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data di esportazione',
                        description: 'Data in cui il report è stato esportato in Xero.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data di invio',
                        description: "Data in cui il report è stato inviato per l'approvazione.",
                    },
                },
            },
            invoiceStatus: {
                label: 'Stato della fattura di acquisto',
                description: 'Usa questo stato quando esporti le fatture di acquisto in Xero.',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: 'Bozza',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: 'In attesa di approvazione',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: 'In attesa di pagamento',
                },
            },
            noAccountsFound: 'Nessun account trovato',
            noAccountsFoundDescription: 'Aggiungi l’account in Xero e sincronizza nuovamente la connessione',
            noVendorsFoundDescription: 'Aggiungi fornitori in Xero e sincronizza di nuovo la connessione',
            accountingMethods: {
                label: 'Quando esportare',
                description: 'Scegli quando esportare le spese:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate una volta approvate definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                },
            },
        },
        sageIntacct: {
            preferredExporter: 'Esportatore preferito',
            taxSolution: 'Soluzione fiscale',
            notConfigured: 'Non configurato',
            exportDate: {
                label: 'Data di esportazione',
                description: 'Usa questa data quando esporti i report su Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: "Data dell'ultima spesa",
                        description: 'Data della spesa più recente nel rendiconto.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data di esportazione',
                        description: 'Data in cui il report è stato esportato in Sage Intacct.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data di invio',
                        description: "Data in cui il report è stato inviato per l'approvazione.",
                    },
                },
            },
            reimbursableExpenses: {
                description: 'Imposta come esportare le spese anticipate in Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: 'Note spese',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Fatture fornitori',
                },
            },
            nonReimbursableExpenses: {
                description: 'Imposta come esportare in Sage Intacct gli acquisti effettuati con carte aziendali.',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: 'Carte di credito',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Fatture fornitori',
                },
            },
            travelBillingDescription: 'Le spese di viaggio verranno esportate come addebiti su carta di credito nel conto Sage Intacct specificato di seguito.',
            creditCardAccount: 'Conto della carta di credito',
            defaultVendor: 'Fornitore predefinito',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable
                    ? `Imposta un fornitore predefinito che verrà applicato alle spese rimborsabili che non hanno un fornitore corrispondente in Sage Intacct.`
                    : `Le spese che non possono essere abbinate ai tuoi fornitori Sage Intacct verranno associate per impostazione predefinita a questo fornitore.`,
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Sage Intacct.',
            noAccountsFound: 'Nessun account trovato',
            noAccountsFoundDescription: `Aggiungi l’account in Sage Intacct e sincronizza di nuovo la connessione`,
            autoSync: 'Sincronizzazione automatica',
            autoSyncDescription: 'Expensify si sincronizzerà automaticamente con Sage Intacct ogni giorno.',
            inviteEmployees: 'Invita dipendenti',
            inviteEmployeesDescription:
                'Importa i record dei dipendenti da Sage Intacct e invita i dipendenti a questo spazio di lavoro. Il tuo workflow di approvazione avrà come impostazione predefinita l’approvazione del responsabile e potrà essere ulteriormente configurato nella pagina Membri.',
            syncReimbursedReports: 'Sincronizza i report rimborsati',
            syncReimbursedReportsDescription:
                'Ogni volta che un report viene pagato tramite Expensify ACH, il corrispondente pagamento della fattura verrà creato nel conto Sage Intacct qui sotto.',
            paymentAccount: 'Conto di pagamento Sage Intacct',
            accountingMethods: {
                label: 'Quando esportare',
                description: 'Scegli quando esportare le spese:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate una volta approvate definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                },
            },
            fxExpenseAccount: 'Conto commissioni conversione valuta Sage Intacct',
            fxExpenseAccountDescription:
                'Quando la tua azienda copre il costo di conversione valutaria su un pagamento effettuato all’estero, registreremo quel costo su questo conto in Sage Intacct come scrittura contabile.',
        },
        certinia: {
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: 'Azienda',
            autoSyncDescription: 'Expensify si sincronizzerà automaticamente con Certinia ogni giorno.',
            syncReimbursedReportsDescription:
                'Con questa opzione abilitata, ogni volta che una fattura da pagare viene saldata in FFA, il relativo report Expensify sarà automaticamente contrassegnato come rimborsato.',
            taxNonBillable: 'Esporta imposte come non fatturabili',
            taxNonBillableDescription:
                'Quando esporti spese fatturabili codificate con aliquote fiscali da Expensify, la parte relativa alle imposte verrà contrassegnata come non fatturabile durante l’esportazione in Certinia PSA.',
            foreignCurrencyAmount: 'Esporta importo in valuta estera',
            foreignCurrencyAmountDescription:
                'Se esporti le spese rimborsabili come note spese, esporteremo in Certinia l’importo originale in valuta estera di ogni transazione, se esiste.',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Certinia.',
            payableInvoices: 'Fatture da pagare',
            exportStatus: {
                label: 'Stato fattura da pagare',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: 'Completa',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: 'In corso',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: 'Approvato',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: 'Inviato',
                },
            },
            reportExportStatus: {
                label: 'Stato della nota spese',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: 'Approvato',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: 'Inviato',
                },
            },
            exportDate: {
                label: 'Data fattura da pagare',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: "Data dell'ultima spesa",
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: 'Data di invio del report',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: 'Data di esportazione',
                },
            },
            exportReimbursable: {
                label: 'Esporta le spese rimborsabili come',
                helperText: 'Le spese contrassegnate come rimborsabili verranno esportate come fatture passive intestate al dipendente.',
            },
            exportNonReimbursable: {label: 'Esporta le spese non rimborsabili come'},
            expenseReports: 'Note spese',
            exportReimbursableExpenseReports: {helperText: 'Le spese contrassegnate come rimborsabili verranno esportate come note spese intestate al dipendente.'},
            exportNonReimbursableExpenseReports: {helperText: 'Le spese contrassegnate come non rimborsabili verranno esportate come note spese intestate al dipendente.'},
            noVendorsFoundDescription: 'Sincronizza di nuovo la connessione dopo che i fornitori sono stati aggiunti in Certinia.',
            noCompaniesFound: 'Nessuna azienda trovata',
            noCompaniesFoundDescription: 'Sincronizza di nuovo la connessione dopo che le aziende sono state aggiunte in Certinia.',
            prerequisites: {
                title: 'Prima di connetterti',
                installBundle: 'Installa il bundle Expensify',
                installBundlePSAHeader: 'Per le connessioni PSA/SRP:',
                installBundleDescription: 'Installa il bundle Expensify in Salesforce cliccando su questo link:',
                installBundlePSALink: ({version}: {version: string}) => `Installa il bundle PSA/SRP Expensify (versione ${version})`,
                installBundleFFAHeader: 'Per le connessioni FFA:',
                installBundleFFALink: ({version}: {version: string}) => `Installa il bundle Expensify per FFA (versione ${version})`,
                installBundleConfirm: 'Ho installato il pacchetto',
                setupContacts: 'Configura utente e contatti',
                setupContactsBullet1:
                    'Crea sia un Utente che un Contatto per te se non esistono già in Certinia, assicurandoti che l’email corrisponda alla tua email principale in Expensify.',
                setupContactsBullet2:
                    'Crea contatti per ogni dipendente che invierà note spese e per ogni approvatore di report. Assicurati che l’indirizzo email di ciascun contatto corrisponda all’indirizzo email dell’account Expensify del dipendente.',
                setupContactsBullet3: 'Imposta i controlli di autorizzazione per il tuo utente per ogni contatto/risorsa.',
                setupContactsConfirm: 'Ho configurato l’utente e i contatti',
                oauth: 'Accedi tramite Salesforce',
                oauthDescription: 'Per completare la configurazione, dovrai accedere tramite Salesforce e Certinia.\n\nUsa il pulsante qui sotto per continuare.',
                connectButton: 'Connetti a Certinia',
                connectSandboxButton: 'Connetti a Certinia Sandbox',
            },
            import: {
                chartOfAccounts: 'Piano dei conti',
                chartOfAccountsDescription: 'Il piano dei conti viene importato in Expensify come categorie.',
                dimensionMapping: ({n}: {n: number}) => `Dimensione ${n}`,
                dimensions: {dimension1: 'Dimensione 1', dimension2: 'Dimensione 2', dimension3: 'Dimensione 3', dimension4: 'Dimensione 4'},
                doNotMap: 'Non mappare',
                doNotMapSubtitle: 'Usa come predefinita la risorsa dipendente',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: 'Non mappare',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: 'Importato come tag',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: 'Importato come campi del report',
                },
                expenseTypeGlaMappings: 'Mappature GLA per tipo di spesa',
                expenseTypeGlaMappingsDescription: 'Le mappature GLA dei tipi di spesa di FinancialForce vengono importate in Expensify come categorie.',
                tagsMappedTo: 'I tag dovrebbero essere mappati a',
                milestones: 'Traguardi',
                milestonesDescription: 'Quando è attivata, le milestone associate ai progetti PSA vengono sincronizzate in Expensify.',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: 'Progetti e incarichi',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: 'Progetti',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: 'Assegnazioni',
                },
            },
            fxExpenseAccount: 'Conto commissioni di conversione valuta',
            fxExpenseAccountDescription:
                'Quando la tua azienda copre il costo di conversione valuta su un pagamento effettuato all’estero, aggiungeremo tale costo alla Fattura da pagare come voce contabilizzata su questo conto.',
            noExpenseAccountsFound: 'Nessun conto trovato',
            noExpenseAccountsFoundDescription: 'Sincronizza di nuovo la connessione dopo che i conti del libro mastro generale sono stati aggiunti in Certinia.',
        },
        netsuite: {
            subsidiary: 'Filiale',
            subsidiarySelectDescription: 'Scegli la consociata in NetSuite da cui desideri importare i dati.',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in NetSuite.',
            exportInvoices: 'Esporta fatture in',
            journalEntriesTaxPostingAccount: 'Conto di registrazione imposte nelle scritture contabili',
            journalEntriesProvTaxPostingAccount: 'Conto di registrazione contabile dell’imposta provinciale',
            foreignCurrencyAmount: 'Esporta importo in valuta estera',
            exportToNextOpenPeriod: 'Esporta nel prossimo periodo aperto',
            exportToNextOpenPeriodLockedSubtitle: "Per disattivare l'esportazione nel prossimo periodo aperto, disattiva prima la divisione delle esportazioni non rimborsabili per periodo.",
            splitExportsByPostingPeriod: 'Dividi le esportazioni per periodo di registrazione',
            splitExportsByPostingPeriodSubtitle: "Attiva l'esportazione nel prossimo periodo aperto per abilitare la divisione delle esportazioni non rimborsabili per periodo in NetSuite",
            nonReimbursableJournalPostingAccount: 'Conto di registrazione per spese non rimborsabili',
            reimbursableJournalPostingAccount: 'Conto di registrazione per rimborsabili',
            journalPostingPreference: {
                label: 'Preferenze di registrazione delle scritture contabili',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: 'Voce singola per ogni spesa',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: 'Voce singola e dettagliata per ogni report',
                },
            },
            invoiceItem: {
                label: 'Voce della fattura',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: 'Creane uno per me',
                        description: 'Creeremo una “voce di riga fattura Expensify” per te all’esportazione (se non ne esiste già una).',
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: 'Seleziona esistente',
                        description: 'Collegheremo le fatture da Expensify all’elemento selezionato qui sotto.',
                    },
                },
            },
            exportDate: {
                label: 'Data di esportazione',
                description: 'Usa questa data quando esporti i report in NetSuite.',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: "Data dell'ultima spesa",
                        description: 'Data della spesa più recente nel rendiconto.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: 'Data di esportazione',
                        description: 'Data in cui il report è stato esportato su NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: 'Data di invio',
                        description: "Data in cui il report è stato inviato per l'approvazione.",
                    },
                },
            },
            creditCardAccount: 'Conto carta di credito',
            creditCardAccountHelperText: (isSet: boolean) =>
                isSet
                    ? 'Useremo questo conto per le carte che non hanno un proprio conto di esportazione.'
                    : 'Scegli un conto predefinito. Lo useremo per le carte che non hanno un proprio conto di esportazione.',
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) =>
                isSet ? 'Useremo questo fornitore per le spese che non hanno un fornitore.' : 'Scegli un fornitore predefinito. Lo useremo per le spese che non hanno un fornitore.',
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: 'Addebiti sulla carta di credito',
                        nonReimbursableDescription:
                            'Le spese con le carte aziendali verranno esportate in NetSuite come singoli addebiti sulla carta di credito, con la data di ogni acquisto.',
                        legacyTaxHelper: 'Gli addebiti sulla carta di credito non supportano il NetSuite legacy tax. Se usi il legacy tax, scegli un altro tipo di esportazione.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: 'Note spese',
                        reimbursableDescription: 'Le spese anticipate dal dipendente verranno esportate come note spese in NetSuite.',
                        nonReimbursableDescription: 'Le spese con carta aziendale verranno esportate come note spese in NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: 'Fatture fornitori',
                        reimbursableDescription: Str.dedent(`
                            Le spese anticipate verranno esportate come fatture pagabili al fornitore NetSuite specificato di seguito.

                            Se desideri impostare un fornitore specifico per ciascuna carta, vai su *Impostazioni > Domini > Carte aziendali*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Le spese con carta aziendale verranno esportate come fatture pagabili al fornitore NetSuite specificato di seguito.

                            Se desideri impostare un fornitore specifico per ciascuna carta, vai su *Impostazioni > Domini > Carte aziendali*.
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: 'Registrazioni contabili',
                        reimbursableDescription: Str.dedent(`
                            Le spese vive verranno esportate come registrazioni contabili nel conto NetSuite specificato di seguito.

                            Se desideri impostare un fornitore specifico per ogni carta, vai su *Impostazioni > Domini > Carte aziendali*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Le spese con carta aziendale verranno esportate come registrazioni contabili sul conto NetSuite specificato qui sotto.

                            Se desideri impostare un fornitore specifico per ogni carta, vai su *Impostazioni > Domini > Carte aziendali*.
                        `),
                        travelDescription: 'Le spese di viaggio verranno esportate come registrazioni contabili sull’account NetSuite specificato di seguito.',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    'Se passi l’impostazione di esportazione delle carte aziendali a note spese, i fornitori NetSuite e i conti di registrazione per le singole carte verranno disabilitati.\n\nNon preoccuparti, salveremo comunque le tue selezioni precedenti nel caso volessi tornare indietro più tardi.',
            },
            advancedConfig: {
                autoSyncDescription: 'Expensify si sincronizzerà automaticamente con NetSuite ogni giorno.',
                reimbursedReportsDescription:
                    'Ogni volta che un report viene pagato usando Expensify ACH, il corrispondente pagamento della fattura verrà creato nel conto NetSuite qui sotto.',
                reimbursementsAccount: 'Conto rimborsi',
                reimbursementsAccountDescription: 'Scegli il conto bancario che utilizzerai per i rimborsi e creeremo il pagamento associato in NetSuite.',
                collectionsAccount: 'Account di riscossione',
                collectionsAccountDescription: 'Una volta che una fattura è contrassegnata come pagata in Expensify ed esportata in NetSuite, verrà visualizzata nel conto sottostante.',
                approvalAccount: 'Conto approvazione A/P',
                approvalAccountDescription:
                    'Scegli il conto rispetto al quale saranno approvate le transazioni in NetSuite. Se stai sincronizzando i report rimborsati, questo è anche il conto sul quale verranno creati i pagamenti delle note di addebito.',
                defaultApprovalAccount: 'Predefinito NetSuite',
                inviteEmployees: 'Invita i dipendenti e imposta le approvazioni',
                inviteEmployeesDescription:
                    'Importa i record dei dipendenti NetSuite e invita i dipendenti a questo spazio di lavoro. Il tuo flusso di approvazione predefinito sarà l’approvazione del responsabile e potrà essere ulteriormente configurato nella pagina *Membri*.',
                autoCreateEntities: 'Crea automaticamente dipendenti/fornitori',
                enableCategories: 'Abilita le categorie appena importate',
                customFormID: 'ID modulo personalizzato',
                customFormIDDescription:
                    'Per impostazione predefinita, Expensify creerà le registrazioni utilizzando il modello di transazione preferito impostato in NetSuite. In alternativa, puoi indicare un modello di transazione specifico da utilizzare.',
                customFormIDReimbursable: 'Spesa fuori tasca',
                customFormIDNonReimbursable: 'Spesa con carta aziendale',
                exportReportsTo: {
                    label: 'Livello di approvazione del report spese',
                    description:
                        'Una volta che un resoconto spese è stato approvato in Expensify ed esportato in NetSuite, puoi impostare un ulteriore livello di approvazione in NetSuite prima della registrazione.',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'Preferenza predefinita NetSuite',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: 'Solo supervisore approvato',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: 'Solo contabilità approvata',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: 'Approvato da supervisore e contabilità',
                    },
                },
                accountingMethods: {
                    label: 'Quando esportare',
                    description: 'Scegli quando esportare le spese:',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate una volta approvate definitivamente',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                    },
                },
                exportVendorBillsTo: {
                    label: 'Livello di approvazione delle fatture fornitore',
                    description:
                        'Una volta che una fattura fornitore è approvata in Expensify ed esportata in NetSuite, puoi impostare un ulteriore livello di approvazione in NetSuite prima della registrazione.',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'Preferenza predefinita NetSuite',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: 'Approvazione in sospeso',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: 'Approvato per la registrazione',
                    },
                },
                exportJournalsTo: {
                    label: 'Livello di approvazione della registrazione contabile',
                    description:
                        'Una volta che una registrazione contabile è stata approvata in Expensify ed esportata in NetSuite, puoi impostare un ulteriore livello di approvazione in NetSuite prima della registrazione.',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'Preferenza predefinita NetSuite',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: 'Approvazione in sospeso',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: 'Approvato per la registrazione',
                    },
                },
                error: {
                    customFormID: 'Inserisci un ID del modulo personalizzato numerico valido',
                },
                fxExpenseAccount: 'Conto commissioni di conversione valutaria',
                fxExpenseAccountDescription:
                    'Quando la tua azienda copre il costo di conversione valutaria per un rimborso pagato all’estero, registreremo quel costo nel conto NetSuite qui sotto come registrazione contabile.',
            },
            noAccountsFound: 'Nessun account trovato',
            noAccountsFoundDescription: 'Aggiungi l’account in NetSuite e sincronizza nuovamente la connessione',
            noVendorsFoundDescription: 'Aggiungi fornitori in NetSuite e sincronizza di nuovo la connessione',
            exportGuestReportsTo: 'Esporta i report del ruolo Ospite in',
            matchEmail: 'Abbina email',
            inactiveGuestEntity: 'Record inattivo',
            inactiveGuestEmployeeDescription: 'Questo dipendente non è più attivo in NetSuite. Seleziona un altro dipendente o passa ad Abbina email.',
            inactiveGuestVendorDescription: 'Questo fornitore non è più attivo in NetSuite. Seleziona un altro fornitore o passa ad Abbina email.',
            noEmployeesFound: 'Nessun dipendente trovato',
            noEmployeesFoundDescription: 'Aggiungi dipendenti in NetSuite e sincronizza di nuovo la connessione',
            noItemsFound: 'Nessuna voce di fattura trovata',
            noItemsFoundDescription: 'Aggiungi le voci della fattura in NetSuite e sincronizza di nuovo la connessione',
            noSubsidiariesFound: 'Nessuna consociata trovata',
            noSubsidiariesFoundDescription: 'Aggiungi una consociata in NetSuite e sincronizza di nuovo la connessione',
            tokenInput: {
                title: 'Configurazione NetSuite',
                tokenAuthenticationPrompt: {
                    beforeLink: 'Oppure connettiti con',
                    link: 'autenticazione basata su token',
                    afterLink: '(SOAP).',
                },
                formSteps: {
                    installBundle: {
                        title: 'Installa il pacchetto Expensify',
                        description: 'In NetSuite, vai su *Customization > SuiteBundler > Search & Install Bundles* > cerca "Expensify" > installa il bundle.',
                    },
                    enableTokenAuthentication: {
                        title: 'Abilita l’autenticazione basata su token',
                        description: 'In NetSuite, vai a *Setup > Company > Enable Features > SuiteCloud* > abilita *token-based authentication*.',
                    },
                    enableSoapServices: {
                        title: 'Abilita i servizi web SOAP',
                        description: 'In NetSuite, vai a *Setup > Company > Enable Features > SuiteCloud* > abilita *SOAP Web Services*.',
                    },
                    createAccessToken: {
                        title: 'Crea un token di accesso',
                        description:
                            'In NetSuite, vai su *Setup > Users/Roles > Access Tokens* > crea un token di accesso per l\'app "Expensify" e il ruolo "Expensify Integration" o "Administrator".\n\n*Importante:* Assicurati di salvare il *Token ID* e il *Token Secret* generati in questo passaggio. Ti serviranno per il passaggio successivo.',
                    },
                    enterCredentials: {
                        title: 'Inserisci le tue credenziali NetSuite',
                        formInputs: {
                            netSuiteAccountID: 'ID account NetSuite',
                            netSuiteTokenID: 'ID token',
                            netSuiteTokenSecret: 'Token segreto',
                        },
                        netSuiteAccountIDDescription: 'In NetSuite, vai a *Setup > Integration > SOAP Web Services Preferences*.',
                    },
                    enableOAuth: {
                        title: 'Abilita OAuth 2.0',
                        description: 'In NetSuite, vai su *Setup > Company > Enable Features > SuiteCloud* > sotto *Manage Authentication*, abilita *OAuth 2.0*.',
                    },
                    enableRestWebServices: {
                        title: 'Abilita servizi web REST',
                        description: 'In NetSuite, vai su *Setup > Company > Enable Features > SuiteCloud* > sotto *SuiteTalk (Web Services)*, abilita *REST Web Services*.',
                    },
                },
            },
            import: {
                expenseCategories: 'Categorie di spesa',
                expenseCategoriesDescription: 'Le tue categorie di spesa NetSuite verranno importate in Expensify come categorie.',
                crossSubsidiaryCustomers: 'Clienti/progetti inter-sussidiaria',
                importFields: {
                    departments: {
                        title: 'Reparti',
                        subtitle: 'Scegli come gestire i *dipartimenti* di NetSuite in Expensify.',
                    },
                    classes: {
                        title: 'Classi',
                        subtitle: 'Scegli come gestire le *classi* in Expensify.',
                    },
                    locations: {
                        title: 'Sedi',
                        subtitle: 'Scegli come gestire le *posizioni* in Expensify.',
                    },
                },
                customersOrJobs: {
                    title: 'Clienti/progetti',
                    subtitle: 'Scegli come gestire i *clienti* e i *progetti* di NetSuite in Expensify.',
                    importCustomers: 'Importa clienti',
                    importJobs: 'Importa progetti',
                    customers: 'clienti',
                    jobs: 'progetti',
                    label: (importFields: string[], importType: string) => `${importFields.join('e')}, ${importType}`,
                },
                importTaxDescription: 'Importa gruppi di imposte da NetSuite.',
                importCustomFields: {
                    chooseOptionBelow: 'Scegli un’opzione qui sotto:',
                    label: (importedTypes: string[]) => `Importato come ${importedTypes.join('e')}`,
                    requiredFieldError: (fieldName: string) => `Inserisci ${fieldName}`,
                    customSegments: {
                        title: 'Segmenti/record personalizzati',
                        addText: 'Aggiungi segmento/record personalizzato',
                        recordTitle: 'Segmento/registro personalizzato',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: 'Visualizza istruzioni dettagliate',
                        helpText: 'sulla configurazione di segmenti/record personalizzati.',
                        emptyTitle: 'Aggiungi un segmento personalizzato o un record personalizzato',
                        fields: {
                            segmentName: 'Nome',
                            internalID: 'ID interno',
                            scriptID: 'ID script',
                            customRecordScriptID: 'ID colonna transazione',
                            mapping: 'Visualizzato come',
                        },
                        removeTitle: 'Rimuovi segmento/record personalizzato',
                        removePrompt: 'Sei sicuro di voler rimuovere questo segmento/record personalizzato?',
                        addForm: {
                            customSegmentName: 'nome segmento personalizzato',
                            customRecordName: 'nome record personalizzato',
                            segmentTitle: 'Segmento personalizzato',
                            customSegmentAddTitle: 'Aggiungi segmento personalizzato',
                            customRecordAddTitle: 'Aggiungi record personalizzato',
                            recordTitle: 'Record personalizzato',
                            segmentRecordType: 'Vuoi aggiungere un segmento personalizzato o un record personalizzato?',
                            customSegmentNameTitle: 'Qual è il nome del segmento personalizzato?',
                            customRecordNameTitle: 'Qual è il nome del record personalizzato?',
                            customSegmentNameFooter: `Puoi trovare i nomi dei segmenti personalizzati in NetSuite nella pagina *Customizations > Links, Records & Fields > Custom Segments*.

_Per istruzioni più dettagliate, [visita il nostro sito di assistenza](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customRecordNameFooter: `Puoi trovare i nomi dei record personalizzati in NetSuite inserendo "Transaction Column Field" nella ricerca globale.

_Per istruzioni più dettagliate, [visita il nostro sito di assistenza](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentInternalIDTitle: 'Qual è l’ID interno?',
                            customSegmentInternalIDFooter: `Per prima cosa, assicurati di aver abilitato gli ID interni in NetSuite in *Home > Set Preferences > Show Internal ID.*

Puoi trovare gli ID interni dei segmenti personalizzati in NetSuite in:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Fai clic su un segmento personalizzato.
3. Fai clic sul collegamento ipertestuale accanto a *Custom Record Type*.
4. Trova l’ID interno nella tabella in basso.

_Per istruzioni più dettagliate, [visita il nostro sito di assistenza](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordInternalIDFooter: `Puoi trovare gli ID interni dei record personalizzati in NetSuite seguendo questi passaggi:

1. Inserisci "Transaction Line Fields" nella ricerca globale.
2. Apri un record personalizzato.
3. Trova l’ID interno sul lato sinistro.

_Per istruzioni più dettagliate, [visita il nostro sito di assistenza](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentScriptIDTitle: "Qual è l'ID dello script?",
                            customSegmentScriptIDFooter: `Puoi trovare gli ID script dei segmenti personalizzati in NetSuite in:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Fai clic su un segmento personalizzato.
3. Fai clic sulla scheda *Application and Sourcing* vicino al fondo della pagina, quindi:
    a. Se vuoi visualizzare il segmento personalizzato come *tag* (a livello di voce di riga) in Expensify, fai clic sulla sotto-scheda *Transaction Columns* e utilizza il *Field ID*.
    b. Se vuoi visualizzare il segmento personalizzato come *campo di report* (a livello di report) in Expensify, fai clic sulla sotto-scheda *Transactions* e utilizza il *Field ID*.

_Per istruzioni più dettagliate, [visita il nostro sito di assistenza](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordScriptIDTitle: "Qual è l'ID della colonna della transazione?",
                            customRecordScriptIDFooter: `Puoi trovare gli ID di script dei record personalizzati in NetSuite in:

1. Inserisci "Transaction Line Fields" nella ricerca globale.
2. Apri un record personalizzato.
3. Trova l’ID di script sul lato sinistro.

_Per istruzioni più dettagliate, [visita il nostro sito di assistenza](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentMappingTitle: 'Come deve essere visualizzato questo segmento personalizzato in Expensify?',
                            customRecordMappingTitle: 'Come deve essere visualizzato questo record personalizzato in Expensify?',
                        },
                        errors: {
                            uniqueFieldError: (fieldName: string) => `Esiste già un segmento/record personalizzato con questo ${fieldName?.toLowerCase()}`,
                        },
                    },
                    customLists: {
                        title: 'Elenchi personalizzati',
                        addText: 'Aggiungi elenco personalizzato',
                        recordTitle: 'Elenco personalizzato',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: 'Visualizza istruzioni dettagliate',
                        helpText: 'sulla configurazione di elenchi personalizzati.',
                        emptyTitle: 'Aggiungi un elenco personalizzato',
                        fields: {
                            listName: 'Nome',
                            internalID: 'ID interno',
                            transactionFieldID: 'ID campo transazione',
                            mapping: 'Visualizzato come',
                        },
                        removeTitle: 'Rimuovi elenco personalizzato',
                        removePrompt: 'Sei sicuro di voler rimuovere questa lista personalizzata?',
                        addForm: {
                            listNameTitle: 'Scegli un elenco personalizzato',
                            transactionFieldIDTitle: "Qual è l'ID del campo transazione?",
                            transactionFieldIDFooter: `Puoi trovare gli ID dei campi transazione in NetSuite seguendo questi passaggi:

1. Inserisci "Transaction Line Fields" nella ricerca globale.
2. Clicca su un elenco personalizzato.
3. Trova l’ID del campo transazione sul lato sinistro.

_Per istruzioni più dettagliate, [visita il nostro sito di assistenza](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            mappingTitle: 'Come deve essere visualizzato questo elenco personalizzato in Expensify?',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `Esiste già un elenco personalizzato con questo ID di campo transazione`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'Impostazione predefinita dipendente NetSuite',
                        description: 'Non importato in Expensify, applicato all’esportazione',
                        footerContent: (importField: string) =>
                            `Se utilizzi ${importField} in NetSuite, applicheremo il valore predefinito impostato sulla scheda dipendente all’esportazione verso il Report spese o la Registrazione contabile.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: 'Tag',
                        description: 'Livello voce di dettaglio',
                        footerContent: (importField: string) => `${startCase(importField)} sarà selezionabile per ogni singola spesa nel report di un dipendente.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: 'Campi del report',
                        description: 'Livello report',
                        footerContent: (importField: string) => `La selezione ${startCase(importField)} verrà applicata a tutte le spese nel report di un dipendente.`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Configurazione Sage Intacct',
            prerequisitesTitle: 'Prima di connetterti...',
            downloadExpensifyPackage: 'Scarica il pacchetto Expensify per Sage Intacct',
            followSteps: 'Segui i passaggi nelle nostre istruzioni della guida: Come connettersi a Sage Intacct',
            enterCredentials: 'Inserisci le tue credenziali Sage Intacct',
            entity: 'Entità',
            employeeDefault: 'Impostazione predefinita dipendente Sage Intacct',
            employeeDefaultDescription: 'Il reparto predefinito del dipendente verrà applicato alle sue spese in Sage Intacct, se esiste.',
            displayedAsTagDescription: 'Il reparto sarà selezionabile per ogni singola spesa nel report di un dipendente.',
            displayedAsReportFieldDescription: 'La selezione del reparto verrà applicata a tutte le spese nel report di un dipendente.',
            toggleImportTitle: (mappingTitle: string) => `Scegli come gestire Sage Intacct <strong>${mappingTitle}</strong> in Expensify.`,
            expenseTypes: 'Tipi di spesa',
            expenseTypesDescription: 'I tuoi tipi di spesa Sage Intacct verranno importati in Expensify come categorie.',
            accountTypesDescription: 'Il tuo piano dei conti di Sage Intacct verrà importato in Expensify come categorie.',
            importTaxDescription: "Importa l'aliquota dell'imposta sugli acquisti da Sage Intacct.",
            userDefinedDimensions: 'Dimensioni definite dall’utente',
            addUserDefinedDimension: 'Aggiungi dimensione definita dall’utente',
            integrationName: 'Nome integrazione',
            dimensionExists: 'Una dimensione con questo nome esiste già.',
            removeDimension: 'Rimuovi dimensione definita dall’utente',
            removeDimensionPrompt: 'Sei sicuro di voler rimuovere questa dimensione definita dall’utente?',
            userDefinedDimension: 'Dimensione definita dall’utente',
            addAUserDefinedDimension: 'Aggiungi una dimensione definita dall’utente',
            detailedInstructionsLink: 'Visualizza istruzioni dettagliate',
            detailedInstructionsRestOfSentence: 'sull’aggiunta di dimensioni definite dall’utente.',
            userDimensionsAdded: () => ({
                one: '1 UDD aggiunto',
                other: (count: number) => `${count} UDD aggiunti`,
            }),
            mappingTitle: (mappingName: SageIntacctMappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return 'reparti';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return 'classi';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return 'sedi';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return 'clienti';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return 'progetti (incarichi)';
                    default:
                        return 'mappature';
                }
            },
        },
        rillet: {
            rilletSetup: 'Configurazione Rillet',
            enterCredentials: 'Inserisci la tua chiave API Rillet',
            howToFindAPIKey:
                '<strong>Come trovare la tua chiave API.</strong><ol><li>Accedi a Rillet</li><li>Vai a [nome organizzazione] -> Impostazioni organizzazione -> Accesso API</li><li>Crea una chiave API</li><li>Incolla la chiave API qui sotto</li></ol>',
            entity: 'Entità',
            entitySelectDescription: 'Scegli l’entità in Rillet da cui vuoi importare i dati.',
            noEntitiesFound: 'Nessuna entità trovata',
            noEntitiesFoundDescription: "Aggiungi un'entità in Rillet e sincronizza di nuovo la connessione",
            accountTypesDescription: 'I tuoi conti Rillet verranno importati come categorie.',
            enableNewAccountsTitle: 'Abilita i conti appena importati',
            enableNewAccountsDescription: 'I nuovi conti Rillet saranno disponibili come categorie.',
            dimensionsImport: 'Tutte le dimensioni Rillet vengono importate come tag',
            importDescription: 'Scegli quali configurazioni di codifica importare da Rillet.',
            noVendorsFoundDescription: 'Aggiungi fornitori in Rillet e sincronizza di nuovo la connessione',
            noAccountsFound: 'Nessun conto trovato',
            noAccountsFoundDescription: 'Aggiungi degli account in Rillet e sincronizza di nuovo la connessione',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Rillet.',
            exportReimbursable: {
                label: 'Esporta le spese rimborsabili come',
                values: {
                    REIMBURSEMENT: {label: 'Rimborsi dettagliati'},
                    VENDOR_BILL: {label: 'Fatture fornitore dettagliate'},
                },
                description: 'Creeremo una fattura fornitore dettagliata o un rimborso per ogni report di Expensify. Se il periodo è chiuso, registreremo nel periodo aperto successivo.',
            },
            exportDate: {
                label: 'Data di impatto GL',
                description: 'Usa questa data quando esporti i report su Rillet.',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: "Data dell'ultima spesa",
                        description: 'Data della spesa più recente riportata nel report.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data di esportazione',
                        description: 'Data di esportazione del report a Rillet.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data di invio',
                        description: "Data di invio del report per l'approvazione.",
                    },
                },
            },
            exportNonReimbursable: {label: 'Esporta le spese della carta aziendale come', values: {[CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {label: 'Carte di credito'}}},
            defaultCompanyCardVendor: {
                label: 'Fornitore predefinito della carta aziendale',
                description: 'Scegli un fornitore Rillet predefinito per le spese che non vengono abbinate automaticamente.',
            },
            companyCardAccount: {label: 'Conto carta aziendale', description: 'Scegli dove esportare le transazioni delle carte aziendali.'},
            noBankAccountsFound: 'Nessun conto bancario trovato',
            noBankAccountsFoundDescription: 'Aggiungi i conti bancari in Rillet e sincronizza di nuovo la connessione',
            autoSyncDescription: 'Sincronizza automaticamente Rillet ed Expensify ogni giorno. I report si sincronizzano in tempo reale.',
            accountingMethods: {
                label: 'Metodo di esportazione',
                description: 'Scegli quando esportare le spese.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate dopo l’approvazione finale',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate quando saranno rimborsate',
                },
            },
            syncReimbursedReports: 'Sincronizza i report rimborsati',
            syncReimbursedReportsDescription: 'Quando un rapporto viene pagato tramite ACH o contrassegnato come pagato, verrà generato un pagamento in questo conto.',
            syncExpensifyCardSettlements: 'Sincronizza le liquidazioni della Carta Expensify',
            settlementAccount: {label: 'Conto di regolamento Carta Expensify', description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Rillet.'},
            syncTravelBillingSettlements: 'Sincronizza i pagamenti di fatturazione di viaggio consolidati',
            travelBillingSettlementAccount: {
                label: 'Conto di regolamento fatturazione viaggi consolidata',
                description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Rillet.',
            },
            exportToMultipleAccounts: 'Configura l’esportazione su più conti',
            cardProgramAccount: {
                label: 'Conto del programma carta',
                description: 'Sostituisci il conto dell’area di lavoro per questi programmi di carta.',
                descriptionLevel2: 'Ignora il conto della workspace per questo programma di carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tutti i programmi usano il conto predefinito';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programma con conto personalizzato`;
                    }
                    return `${customAccountsCount} programmi con conti personalizzati`;
                },
            },
            cardAccount: {
                label: 'Conto per carta',
                description: 'Ignora il conto del programma per le singole carte.',
                descriptionLevel2: 'Ignora il conto del programma per queste carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tutte le carte usano conti di programma';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} carta con conto personalizzato`;
                    }
                    return `${customAccountsCount} carte con conti personalizzati`;
                },
            },
            fxExpenseAccount: {
                label: 'Conto commissioni conversione valuta Rillet',
                description:
                    'Quando la tua azienda copre il costo di conversione valutaria su un pagamento effettuato all’estero, registreremo tale costo su questo conto in Rillet come registrazione contabile.',
            },
            reimbursementAccount: {label: 'Conto di rimborso', description: 'Scegli dove esportare le spese rimborsabili.', accountRequiredError: 'Seleziona un conto di rimborso Rillet.'},
            autoCreateVendor: 'Crea automaticamente i fornitori',
            autoCreateVendorDescription: 'Crea automaticamente le anagrafiche fornitori dei dipendenti in Rillet se non esistono già.',
            achPaymentAccount: {label: 'Conto di pagamento ACH', description: 'Scegli da dove pagare i report e creeremo il pagamento in Rillet.'},
        },
        dualEntry: {
            dualEntrySetup: 'Configurazione DualEntry',
            enterCredentials: 'Inserisci la tua chiave API DualEntry',
            howToFindAPIKey:
                '<strong>Trova la tua chiave API.</strong><ol><li>Accedi a DualEntry</li><li>Vai a [organization name] -> Impostazioni -> Accesso sviluppatore -> Chiavi API</li><li>Crea una chiave API</li><li>Incolla la chiave API qui sotto</li></ol>',
            company: 'Azienda',
            companySelectDescription: "Scegli l'azienda in DualEntry da cui vuoi importare i dati.",
            noCompaniesFound: 'Nessuna azienda trovata',
            noCompaniesFoundDescription: 'Aggiungi un’azienda in DualEntry e sincronizza di nuovo la connessione',
            noVendorsFoundDescription: 'Aggiungi i fornitori in DualEntry e sincronizza di nuovo la connessione',
            noAccountsFound: 'Nessun conto trovato',
            noAccountsFoundDescription: 'Aggiungi i conti in DualEntry e sincronizza di nuovo la connessione',
            accountTypesDescription: 'I tuoi conti DualEntry verranno importati come categorie.',
            enableNewAccountsTitle: 'Abilita i conti appena importati',
            enableNewAccountsDescription: 'I nuovi conti DualEntry saranno disponibili come categorie.',
            classificationsImport: 'Tutte le classificazioni DualEntry vengono importate come tag',
            importDescription: 'Scegli quali configurazioni di codifica importare da DualEntry.',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in DualEntry.',
            exportReimbursable: {
                label: 'Esporta le spese rimborsabili come',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: 'Fatture fornitori',
                    },
                },
            },
            exportDate: {
                label: 'Data fattura fornitore',
                description: 'Usa questa data quando esporti i report su DualEntry.',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data dell’ultima spesa',
                        description: 'Data della spesa più recente riportata nel report.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data di esportazione',
                        description: 'Data di esportazione del report a DualEntry.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data di invio',
                        description: 'Data di invio del report per l’approvazione.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Esporta le spese della carta aziendale come',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: 'Spese dirette',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Fornitore predefinito per tutte le carte aziendali',
                description: 'Scegli un fornitore DualEntry predefinito per le spese che non vengono abbinate automaticamente.',
            },
            companyCardAccount: {
                label: 'Conto carta aziendale',
                description: 'Scegli dove esportare le transazioni delle carte aziendali.',
            },
            exportToMultipleAccounts: 'Configura l’esportazione su più conti',
            cardProgramAccount: {
                label: 'Conto del programma carta',
                description: 'Sostituisci il conto dell’area di lavoro per questi programmi di carta.',
                descriptionLevel2: 'Ignora il conto della workspace per questo programma di carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tutti i programmi usano il conto predefinito';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programma con conto personalizzato`;
                    }
                    return `${customAccountsCount} programmi con conti personalizzati`;
                },
            },
            cardAccount: {
                label: 'Conto per carta',
                description: 'Ignora il conto del programma per le singole carte.',
                descriptionLevel2: 'Ignora il conto del programma per queste carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tutte le carte usano conti di programma';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} carta con conto personalizzato`;
                    }
                    return `${customAccountsCount} carte con conti personalizzati`;
                },
            },
            autoSyncDescription: 'Sincronizza DualEntry ed Expensify automaticamente, ogni giorno. I report si sincronizzano in tempo reale.',
            accountingMethods: {
                label: 'Metodo di esportazione',
                description: 'Scegli quando esportare le spese.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese vive saranno esportate dopo l’approvazione finale',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                },
            },
            autoCreateVendor: 'Crea automaticamente i fornitori',
            autoCreateVendorDescription: 'Crea automaticamente le anagrafiche fornitori dei dipendenti in DualEntry se non esistono già.',
            syncReimbursedReports: 'Sincronizza i report rimborsati',
            syncReimbursedReportsDescription: 'Quando un report viene pagato tramite ACH o contrassegnato come pagato, in questo conto verrà generato un pagamento di fattura.',
            billPaymentAccount: {label: 'Conto per il pagamento delle fatture', description: 'Scegli da dove pagare le fatture e creeremo il pagamento in DualEntry.'},
            fxExpenseAccount: {
                label: 'Conto commissioni conversione valuta DualEntry',
                description:
                    'Quando la tua azienda copre il costo di conversione valutaria su un pagamento effettuato all’estero, registreremo tale costo su questo conto in DualEntry come registrazione contabile.',
            },
            syncExpensifyCardSettlements: 'Sincronizza le liquidazioni della Carta Expensify',
            settlementAccount: {label: 'Conto di regolamento Carta Expensify', description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in DualEntry.'},
            settlementStream: {
                sync: (currency: string) => `Sincronizza le liquidazioni della Carta Expensify in ${currency}`,
                description: (currency: string) => `Creeremo ogni liquidazione in ${currency} in DualEntry come trasferimento tra i due conti qui sotto.`,
                selectAccountsFirst: 'Seleziona entrambi i conti per attivare questa opzione.',
                bankAccount: {
                    label: (currency: string) => `Conto di regolamento in ${currency}`,
                    description: (currency: string) => `Scegli il conto bancario in ${currency} da cui vengono pagate le liquidazioni della tua Carta Expensify.`,
                },
                cardAccount: {
                    label: (currency: string) => `Conto della Carta Expensify in ${currency}`,
                    description: (currency: string) => `Scegli il conto in ${currency} che tiene traccia del saldo della tua Carta Expensify in DualEntry.`,
                },
            },
            syncTravelBillingSettlements: 'Sincronizza le liquidazioni della fatturazione di viaggio consolidata',
            travelBillingSettlementAccount: {
                label: 'Conto di regolamento per la fatturazione di viaggio consolidata',
                description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in DualEntry.',
            },
            travelBillingPayableAccount: {label: 'Conto debiti per fatturazione viaggi consolidata'},
        },
        type: {
            free: 'Gratis',
            control: 'Controllo',
            collect: 'Riscuoti',
            submit: 'Invia',
        },
        companyCards: {
            balance: {
                currentBalance: 'Saldo attuale',
                remainingLimit: 'Limite rimanente',
                notAvailable: 'Non disponibile',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) =>
                    `Il saldo attuale è comunicato dalla tua banca ed è stato aggiornato l’ultima volta il ${lastUpdated}.`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) => `Il limite residuo è comunicato dalla tua banca e aggiornato l’ultima volta il ${lastUpdated}.`,
                currentBalanceDescriptionNoTimestamp: 'Il saldo attuale è riportato dalla tua banca.',
                remainingLimitDescriptionNoTimestamp: 'Il limite residuo è riportato dalla tua banca.',
            },
            addCards: 'Aggiungi carte',
            selectCards: 'Seleziona carte',
            fromOtherWorkspaces: 'Da altri spazi di lavoro',
            addWorkEmail: 'Aggiungi la tua email di lavoro',
            addWorkEmailDescription: 'Aggiungi la tua email di lavoro e impostala come metodo di contatto principale per poter utilizzare i feed esistenti di altri workspace.',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: 'Impossibile caricare i feed della carta',
                workspaceFeedsCouldNotBeLoadedMessage:
                    'Si è verificato un errore durante il caricamento dei feed delle carte dello spazio di lavoro. Riprova o contatta il tuo amministratore.',
                feedCouldNotBeLoadedTitle: 'Impossibile caricare questo feed',
                feedCouldNotBeLoadedMessage: 'Si è verificato un errore durante il caricamento di questo feed. Riprova oppure contatta il tuo amministratore.',
            },
            addNewCard: {
                other: 'Altro',
                fileImport: 'Importa transazioni da file',
                createFileFeedHelpText: {
                    instructionStart: 'Nella pagina successiva, caricherai un CSV delle transazioni della tua carta. ',
                    templateLink: 'Scarica il nostro modello',
                    instructionMiddle: ' oppure consulta la nostra ',
                    helpGuideLink: 'guida di supporto',
                    instructionEnd: ' prima di caricarlo.',
                },
                companyCardLayoutName: 'Nome layout carta aziendale',
                cardLayoutNameRequired: 'Il nome del layout della carta aziendale è obbligatorio',
                downloadTemplate: 'Scarica il nostro modello',
                cardProviders: {
                    gl1025: 'Carte Corporate American Express',
                    cdf: 'Carte Commerciali Mastercard',
                    vcf: 'Carte Commerciali Visa',
                    stripe: 'Carte Stripe',
                },
                yourCardProvider: `Chi è l’emittente della tua carta?`,
                whoIsYourBankAccount: 'Qual è la tua banca?',
                whereIsYourBankLocated: 'Dove si trova la tua banca?',
                howDoYouWantToConnect: 'Come vuoi collegarti alla tua banca?',
                learnMoreAboutOptions: `<muted-text>Scopri di più su queste <a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">opzioni</a>.</muted-text>`,
                commercialFeedDetails:
                    'Richiede una configurazione con la tua banca. È in genere utilizzato dalle aziende più grandi ed è spesso l’opzione migliore se soddisfi i requisiti.',
                commercialFeedPlaidDetails: `Richiede la configurazione con la tua banca, ma ti guideremo noi. Di solito è limitata alle aziende più grandi.`,
                directFeedDetails: 'L’approccio più semplice. Connettiti subito utilizzando le tue credenziali principali. Questo metodo è il più comune.',
                enableFeed: {
                    title: (provider: string) => `Abilita il tuo feed ${provider}`,
                    heading:
                        "Abbiamo un'integrazione diretta con l'emittente della tua carta e possiamo importare rapidamente e con precisione i dati delle tue transazioni in Expensify.\n\nPer iniziare, ti basta:",
                    visa: 'Abbiamo integrazioni globali con Visa, anche se l’idoneità varia in base alla banca e al programma della carta.\n\nPer iniziare, è sufficiente:',
                    mastercard: "Abbiamo integrazioni globali con Mastercard, anche se l'idoneità varia in base alla banca e al programma della carta.\n\nPer iniziare, è sufficiente:",
                    vcf: `1. Visita [questo articolo della guida](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP}) per istruzioni dettagliate su come configurare le tue Visa Commercial Cards.

2. Contatta la tua banca per verificare che supporti un feed commerciale per il tuo programma e chiedi che venga abilitato.

3. *Una volta che il feed è stato abilitato e disponi dei relativi dettagli, continua alla schermata successiva.*`,
                    gl1025: `1. Visita [questo articolo di supporto](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP}) per scoprire se American Express può abilitare un feed commerciale per il tuo programma.

2. Una volta che il feed è stato abilitato, Amex ti invierà una lettera di produzione.

3. *Una volta che hai le informazioni sul feed, continua alla schermata successiva.*`,
                    cdf: `1. Visita [questo articolo della guida](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS}) per istruzioni dettagliate su come configurare le tue Mastercard Commercial Cards.

 2. Contatta la tua banca per verificare che supporti un flusso commerciale per il tuo programma e chiedi che lo attivino.

3. *Una volta che il flusso è stato attivato e ne hai i dettagli, continua alla schermata successiva.*`,
                    stripe: `1. Visita la Dashboard di Stripe e vai su [Settings](${CONST.COMPANY_CARDS_STRIPE_HELP}).

2. In Product Integrations, fai clic su Enable accanto a Expensify.

3. Una volta che il feed è abilitato, fai clic su Invia qui sotto e noi ci occuperemo di aggiungerlo.`,
                },
                whatBankIssuesCard: 'Quale banca emette queste carte?',
                enterNameOfBank: 'Inserisci il nome della banca',
                feedDetails: {
                    vcf: {
                        title: 'Quali sono i dettagli del feed Visa?',
                        processorLabel: 'ID processore',
                        bankLabel: 'ID dell’istituto finanziario (banca)',
                        companyLabel: 'ID azienda',
                        helpLabel: 'Dove trovo questi ID?',
                    },
                    gl1025: {
                        title: `Qual è il nome del file di consegna Amex?`,
                        fileNameLabel: 'Nome file di consegna',
                        helpLabel: 'Dove posso trovare il nome del file di consegna?',
                    },
                    cdf: {
                        title: `Qual è l’ID di distribuzione Mastercard?`,
                        distributionLabel: 'ID di distribuzione',
                        helpLabel: "Dove posso trovare l'ID di distribuzione?",
                    },
                },
                amexCorporate: 'Seleziona questa opzione se sul fronte delle tue carte è presente la dicitura “Corporate”',
                amexBusiness: 'Seleziona questa opzione se sul fronte delle tue carte è presente la dicitura “Business”',
                amexPersonal: 'Seleziona questa opzione se le tue carte sono personali',
                error: {
                    pleaseSelectProvider: 'Seleziona un fornitore di carte prima di continuare',
                    pleaseSelectBankAccount: 'Seleziona un conto bancario prima di continuare',
                    pleaseSelectBank: 'Seleziona una banca prima di continuare',
                    pleaseSelectCountry: 'Seleziona un paese prima di continuare',
                    pleaseSelectFeedType: 'Seleziona un tipo di feed prima di continuare',
                },
                exitModal: {
                    title: 'Qualcosa non funziona?',
                    prompt: 'Abbiamo notato che non hai finito di aggiungere le tue carte. Se hai riscontrato un problema, faccelo sapere così possiamo aiutarti a rimettere le cose in carreggiata.',
                    confirmText: 'Segnala problema',
                    cancelText: 'Salta',
                },
                csvColumns: {
                    cardNumber: 'Numero di carta',
                    cardName: 'Nome carta',
                    postedDate: 'Data',
                    merchant: 'Esercente',
                    amount: 'Importo',
                    currency: 'Valuta',
                    ignore: 'Ignora',
                    originalTransactionDate: 'Data originale della transazione',
                    originalAmount: 'Importo dell’acquisto',
                    originalCurrency: 'Valuta dell’acquisto',
                    comment: 'Descrizione',
                    category: 'Categoria',
                    tag: 'Tag',
                    uniqueID: 'ID univoco',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `Assegna una colonna a ciascuno degli attributi: ${missingColumns}.`,
                    duplicateColumns: (duplicateColumn: string) => `Ops! Hai associato un singolo campo ("${duplicateColumn}") a più colonne. Controlla e riprova.`,
                    cardIdentityColumn: 'Abbina un numero di carta o un nome della carta così le transazioni potranno essere associate a una carta.',
                },
                fileImportDescription: "Un'opzione manuale se la tua banca non può inviare un feed.",
                duplicateFeedModal: {title: 'Feed carta già collegato', prompt: 'Non puoi aggiungere due volte lo stesso feed della carta allo stesso spazio di lavoro.'},
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: 'Ultimo giorno del mese',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: 'Ultimo giorno lavorativo del mese',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: 'Giorno personalizzato del mese',
            },
            reimbursable: {
                title: 'Rimborsabile',
                description: 'Scegli come devono essere create le transazioni con carta. Le nuove transazioni seguiranno queste regole.',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: 'Sempre rimborsabile',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: 'Sempre rimborsato ai dipendenti',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: 'Sempre non rimborsabile',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: 'Mai rimborsato ai dipendenti',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: 'Rimborsabile',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: 'Più spesso rimborsato ai dipendenti',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: 'Non rimborsabile',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: 'Occasionalmente rimborsato ai dipendenti',
            },
            assign: 'Assegna',
            assignCard: 'Assegna carta',
            findCompanyCard: 'Trova carta aziendale',
            cardNumber: 'Numero carta',
            commercialFeed: 'Feed commerciale',
            feedName: (feedName: string) => `Carte ${feedName}`,
            directFeed: 'Flusso diretto',
            whoNeedsCardAssigned: 'Chi ha bisogno di una carta assegnata?',
            chooseTheCardholder: 'Scegli il titolare della carta',
            pleaseSelectACardholder: 'Seleziona un titolare della carta per continuare',
            chooseCard: 'Scegli una carta',
            chooseCardFor: (assignee: string) =>
                `Scegli una carta per <strong>${assignee}</strong>. Non riesci a trovare la carta che stai cercando? <concierge-link>Facci sapere.</concierge-link>`,
            noActiveCards: 'Nessuna carta attiva in questo feed',
            somethingMightBeBroken:
                '<muted-text><centered-text>Oppure potrebbe esserci un problema. In ogni caso, se hai domande, <concierge-link>contatta Concierge</concierge-link>.</centered-text></muted-text>',
            chooseTransactionStartDate: 'Scegli una data di inizio transazione',
            startDateDescription: 'Scegli la data di inizio per l’importazione. Sincronizzeremo tutte le transazioni da questa data in poi.',
            editStartDateDescription: 'Scegli una nuova data di inizio transazione. Sincronizzeremo tutte le transazioni da quella data in poi, escludendo quelle già importate.',
            bulkEditStartDateDescription:
                'Scegli una data di inizio transazione per tutte le carte selezionate. Sincronizzeremo le transazioni da quella data in poi, escludendo quelle già importate.',
            bulkStartDateUpdated: 'Data di inizio transazione aggiornata',
            fromTheBeginning: "Dall'inizio",
            customStartDate: 'Data di inizio personalizzata',
            customCloseDate: 'Data di chiusura personalizzata',
            letsDoubleCheck: 'Controlliamo che sia tutto corretto.',
            confirmationDescription: 'Inizieremo immediatamente a importare le transazioni.',
            card: 'Carta',
            cardName: 'Nome della carta',
            brokenConnectionError: '<rbr>La connessione al feed della carta è interrotta. Per favore <a href="#">accedi alla tua banca</a> così possiamo ristabilire la connessione.</rbr>',
            assignedCard: (assignee: string, link: string) => `ha assegnato a ${assignee} un ${link}! Le transazioni importate appariranno in questa chat.`,
            companyCard: 'carta aziendale',
            chooseCardFeed: 'Scegli il feed carta',
            ukRegulation:
                'Expensify Limited è un agente di Plaid Financial Ltd., un istituto di pagamento autorizzato regolato dalla Financial Conduct Authority ai sensi del Payment Services Regulations 2017 (Numero di riferimento dell’impresa: 804718). Plaid ti fornisce servizi regolamentati di informazione sui conti tramite Expensify Limited in qualità di suo agente.',
            deletedFeed: 'Feed eliminato',
            assignCardFailedError: 'Assegnazione della carta non riuscita.',
            unassignCardFailedError: 'Assegnazione della carta non riuscita.',
            cardAlreadyAssignedError: 'Questa carta è già assegnata a un utente in un altro spazio di lavoro.',
            importTransactions: {
                title: 'Importa transazioni da file',
                description: 'Modifica le impostazioni per il tuo file che verranno applicate durante l’importazione.',
                cardDisplayName: 'Nome visualizzato della carta',
                currency: 'Valuta',
                transactionsAreReimbursable: 'Le transazioni sono rimborsabili',
                flipAmountSign: 'Inverti segno importo',
                importButton: 'Importa transazioni',
            },
            assignNewCards: {title: 'Assegna nuove carte', description: 'Ottieni le ultime carte da assegnare dalla tua banca'},
            unavailableCard: 'Carta non disponibile',
        },
        expensifyCard: {
            issueAndManageCards: 'Emetti e gestisci le tue Carte Expensify',
            getStartedIssuing: 'Inizia emettendo la tua prima carta virtuale o fisica.',
            verificationInProgress: 'Verifica in corso...',
            verifyingTheDetails: 'Stiamo verificando alcuni dettagli. Concierge ti avviserà quando le Carte Expensify saranno pronte per essere emesse.',
            disclaimer:
                'La carta commerciale Expensify Visa® è emessa da The Bancorp Bank, N.A., membro FDIC, in virtù di una licenza di Visa U.S.A. Inc. e potrebbe non essere accettata da tutti gli esercenti che accettano carte Visa. Apple® e il logo Apple® sono marchi di Apple Inc., registrati negli Stati Uniti e in altri Paesi. App Store è un marchio di servizio di Apple Inc. Google Play e il logo Google Play sono marchi di Google LLC.',
            euUkDisclaimer:
                'Le carte fornite ai residenti SEE sono emesse da Transact Payments Malta Limited e le carte fornite ai residenti del Regno Unito sono emesse da Transact Payments Limited in virtù di una licenza concessa da Visa Europe Limited. Transact Payments Malta Limited è debitamente autorizzata e regolamentata dalla Malta Financial Services Authority come Istituto Finanziario ai sensi del Financial Institution Act 1994. Numero di registrazione C 91879. Transact Payments Limited è autorizzata e regolamentata dalla Gibraltar Financial Service Commission.',
            issueCard: 'Emetti carta',
            findCard: 'Trova carta',
            newCard: 'Nuova carta',
            name: 'Nome',
            lastFour: 'Ultime 4',
            statusPendingOrder: 'Ordine in attesa',
            statusShipped: 'Spedita',
            statusActive: 'Attiva',
            statusInactive: 'Inattiva',
            limit: 'Limite',
            currentBalance: 'Saldo attuale',
            currentBalanceDescription: 'Il saldo attuale è la somma di tutte le transazioni contabilizzate della Carta Expensify che si sono verificate dalla data dell’ultima liquidazione.',
            balanceWillBeSettledOn: (settlementDate: string) => `Il saldo sarà regolato il ${settlementDate}`,
            settleBalance: 'Saldo da saldare',
            settleBalanceConfirmationPrompt:
                'Questa operazione salderà il tuo saldo attuale il giorno lavorativo successivo. Una volta completata, l’importo verrà aggiunto nuovamente al tuo limite rimanente.',
            cardLimit: 'Limite carta',
            remaining: 'Rimanente',
            remainingLimit: 'Limite rimanente',
            requestLimitIncrease: 'Richiedi aumento limite',
            remainingLimitDescription:
                'Consideriamo diversi fattori quando calcoliamo il tuo limite residuo: la tua anzianità come cliente, le informazioni aziendali fornite durante la registrazione e la liquidità disponibile sul conto bancario della tua azienda. Il tuo limite residuo può variare su base giornaliera.',
            earnedCashback: 'Cashback',
            earnedCashbackDescription: 'Il saldo del cashback si basa sulle spese mensili consolidate della Carta Expensify nel tuo spazio di lavoro.',
            issueNewCard: 'Emetti nuova carta',
            finishSetup: 'Completa configurazione',
            chooseBankAccount: 'Scegli il conto bancario',
            chooseExistingBank: 'Scegli un conto bancario aziendale esistente per pagare il saldo della tua Carta Expensify oppure aggiungi un nuovo conto bancario',
            chooseExistingBankForTravelBilling:
                'Scegli un conto bancario aziendale esistente per pagare il saldo della fatturazione di viaggio consolidata oppure aggiungi un nuovo conto bancario',
            accountEndingIn: 'Conto che termina con',
            addNewBankAccount: 'Aggiungi un nuovo conto bancario',
            settlementAccount: 'Conto di regolamento',
            settlementAccountDescription: 'Scegli un conto da cui pagare il saldo della tua Carta Expensify.',
            settlementAccountInfo: (reconciliationAccountSettingsLink: string, accountNumber: string) =>
                `Assicurati che questo conto corrisponda al tuo <a href="${reconciliationAccountSettingsLink}">Conto di riconciliazione</a> (${accountNumber}) affinché la Riconciliazione continua funzioni correttamente.`,
            settlementFrequency: 'Frequenza di regolamento',
            settlementFrequencyDescription: 'Scegli con quale frequenza pagherai il saldo della tua Carta Expensify.',
            settlementFrequencyInfo:
                'Se desideri passare alla liquidazione mensile, dovrai collegare il tuo conto bancario tramite Plaid e avere uno storico del saldo positivo di 90 giorni.',
            monthlySettlementDate: (date: string) => `Le Carte Expensify verranno saldate il ${date} di ogni mese.`,
            applyCashbackToBill: 'Applica il cashback alla mia fattura Expensify',
            applyCashbackToBillDescription: 'Il cashback della Carta Expensify verrà utilizzato per il pagamento della tua fattura Expensify.',
            frequency: {
                daily: 'Quotidiano',
                monthly: 'Mensile',
            },
            cardDetails: 'Dettagli carta',
            virtual: 'Virtuale',
            physical: 'Fisico',
            deactivate: 'Disattiva carta',
            changeCardLimit: 'Modifica limite carta',
            changeLimit: 'Modifica limite',
            smartLimitWarning: (limit: number | string) =>
                `Se modifichi il limite di questa carta a ${limit}, le nuove transazioni verranno rifiutate finché non approverai altre spese sulla carta.`,
            monthlyLimitWarning: (limit: number | string) => `Se cambi il limite di questa carta a ${limit}, le nuove transazioni verranno rifiutate fino al mese prossimo.`,
            fixedLimitWarning: (limit: number | string) => `Se cambi il limite di questa carta a ${limit}, le nuove transazioni verranno rifiutate.`,
            changeCardLimitType: 'Modifica tipo di limite carta',
            changeLimitType: 'Modifica tipo di limite',
            changeCardSmartLimitTypeWarning: (limit: number | string) =>
                `Se modifichi il tipo di limite di questa carta in Smart Limit, le nuove transazioni verranno rifiutate perché il limite non approvato di ${limit} è già stato raggiunto.`,
            changeCardMonthlyLimitTypeWarning: (limit: number | string) =>
                `Se cambi il tipo di limite di questa carta a Mensile, le nuove transazioni verranno rifiutate perché il limite mensile di ${limit} è già stato raggiunto.`,
            addShippingDetails: 'Aggiungi dettagli di spedizione',
            addPersonalDetails: 'Aggiungi dati personali',
            issuedCard: (assignee: string) => `ha emesso una Carta Expensify per ${assignee}! La carta arriverà entro 2-3 giorni lavorativi.`,
            issuedCardNoShippingDetails: (assignee: string) => `ha assegnato a ${assignee} una Carta Expensify! La carta sarà spedita una volta confermati i dettagli di spedizione.`,
            issuedCardVirtual: (assignee: string, link: string) => `ha emesso una Carta Expensify virtuale per ${assignee}! Puoi usare subito il ${link}.`,
            addedShippingDetails: (assignee: string) => `${assignee} ha aggiunto i dettagli di spedizione. La Carta Expensify arriverà in 2-3 giorni lavorativi.`,
            replacedCard: (assignee: string) => `${assignee} ha sostituito la propria Carta Expensify. La nuova carta arriverà tra 2-3 giorni lavorativi.`,
            replacedVirtualCard: (assignee: string, link: string) => `${assignee} ha sostituito la sua Carta Expensify virtuale! Il ${link} può essere usato subito.`,
            card: 'carta',
            replacementCard: 'carta sostitutiva',
            verifyingHeader: 'Verifica in corso',
            bankAccountVerifiedHeader: 'Conto bancario verificato',
            verifyingBankAccount: 'Verifica del conto bancario in corso...',
            verifyingBankAccountDescription: 'Attendi mentre verifichiamo che questo conto possa essere usato per emettere Carte Expensify.',
            bankAccountVerified: 'Conto bancario verificato!',
            bankAccountVerifiedDescription: 'Ora puoi emettere Carte Expensify ai membri del tuo spazio di lavoro.',
            oneMoreStep: 'Ancora un passo...',
            oneMoreStepDescription: 'Sembra che dobbiamo verificare manualmente il tuo conto bancario. Vai su Concierge, dove ti aspettano le istruzioni.',
            gotIt: 'Ho capito',
            goToConcierge: 'Vai a Concierge',
            exportAsCSV: 'Esporta come CSV',
            csvColumnType: 'Tipo',
            csvColumnLimitType: 'Tipo di limite',
            csvColumnLimit: 'Limite',
            noCardFeedsAvailable: 'Nessun feed carta disponibile',
            noCardFeedsAvailableDescription: 'Non sono disponibili flussi di carte per questo spazio di lavoro.',
            partialBalanceWillBeSettledOn: (amount: string, settlementDate: string) => `${amount} verrà saldato il ${settlementDate}`,
            settleBalanceDescription: 'Scegli come vuoi saldare il saldo della tua Carta Expensify.',
            settleCurrentBalance: 'Saldo attuale da regolare',
            settlePartialBalance: 'Regola saldo parziale',
            settlePartialBalanceAmount: 'Importo',
            settleBalanceAmountAboveMaximum: (maximum: string) => `Inserisci un importo fino a ${maximum}`,
            settleBalanceError: 'Non siamo riusciti a mettere in coda il regolamento. Riprova.',
            settleBalanceFailedSettlementError: 'Non puoi saldare un saldo parziale mentre una precedente chiusura è non riuscita.',
            settleBalanceAlreadyQueuedError: 'Una liquidazione è già in coda per questo spazio di lavoro.',
            settlementFrequencyPartialWarningTitle: 'Salvare il saldo attuale?',
            settlementFrequencyPartialWarningPrompt:
                'Cambiare la frequenza di regolamento salderà per intero il saldo attuale nel giorno lavorativo. Tutti i regolamenti parziali in coda verranno ignorati.',
            settlePartialBalanceAmountHint: 'L’importo parziale verrà arrotondato per eccesso all’importo più vicino che corrisponde a un numero intero di transazioni contabilizzate.',
            settlePartialBalanceAmountTooLow: (zeroAmount: string) => `L'importo parziale deve essere maggiore di ${zeroAmount}`,
            settlePartialBalanceAmountAboveBalance: "L'importo parziale non può superare il saldo attuale",
            settlePartialBalanceExplanation:
                'Questo salderà una parte del tuo saldo attuale nel giorno lavorativo successivo. Una volta completata l’operazione, l’importo verrà aggiunto di nuovo al tuo limite residuo.',
            addCardFeed: 'Aggiungi flusso carta',
            shareCardFeedPrompt: 'Conferma che vuoi condividere questo feed di carte e le transazioni con gli amministratori di questo spazio di lavoro.',
            settlePartialBalanceConfirmTitle: 'Conferma importo',
            settlePartialBalanceRoundedUp: (requestedAmount: string) =>
                `L’importo inserito di ${requestedAmount} è stato arrotondato per corrispondere a un numero intero di transazioni saldate.`,
            settlePartialBalanceConfirmAmount: (roundedAmount: string) => `L'importo del tuo saldo parziale sarà di <strong>${roundedAmount}</strong>.`,
        },
        categories: {
            deleteCategories: 'Elimina categorie',
            deleteCategoriesPrompt: 'Sei sicuro di voler eliminare queste categorie?',
            deleteCategory: 'Elimina categoria',
            deleteCategoryPrompt: 'Sei sicuro di voler eliminare questa categoria?',
            disableCategories: 'Disattiva categorie',
            disableCategory: 'Disattiva categoria',
            enableCategories: 'Abilita categorie',
            enableCategory: 'Abilita categoria',
            defaultSpendCategories: 'Categorie di spesa predefinite',
            spendCategoriesDescription: 'Personalizza come viene categorizzata la spesa dei fornitori per le transazioni con carta di credito e le ricevute scansionate.',
            deleteFailureMessage: 'Si è verificato un errore durante l’eliminazione della categoria, riprova per favore',
            categoryName: 'Nome categoria',
            requiresCategory: 'I membri devono categorizzare tutte le spese',
            autoCategorizeNewExpenses: 'Categorizza automaticamente le nuove spese',
            enableAtLeastOneCategory: 'Abilita almeno una categoria.',
            showCategoryGLCodes: 'Mostra i codici CO.GE. quando classifichi le spese',
            needCategoryForExportToIntegration: (connectionName: string) => `Tutte le spese devono essere categorizzate per poterle esportare su ${connectionName}.`,
            subtitle: 'Ottieni una panoramica migliore di dove viene speso il denaro. Usa le nostre categorie predefinite oppure aggiungi le tue.',
            emptyCategories: {
                title: 'Nessuna categoria ancora',
                subtitle: 'Aggiungi una categoria per organizzare le tue spese.',
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Le tue categorie sono attualmente importate da una connessione contabile.${canManage ? ` Vai alla sezione <a href="${accountingPageURL}">contabilità</a> per apportare modifiche.` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: 'Si è verificato un errore durante l’aggiornamento della categoria, riprova per favore',
            createFailureMessage: 'Si è verificato un errore durante la creazione della categoria, riprova per favore',
            addCategory: 'Aggiungi categoria',
            createCategoryFromSearch: (categoryName: string) => `Crea categoria «${categoryName}»`,
            availableToMember: (memberName: string) => `Disponibile per ${memberName}`,
            notAvailableToMember: (memberName: string) => `Non disponibile per ${memberName}`,
            editCategory: 'Modifica categoria',
            editCategories: 'Modifica categorie',
            findCategory: 'Trova categoria',
            categoryRequiredError: 'Il nome della categoria è obbligatorio',
            existingCategoryError: 'Esiste già una categoria con questo nome',
            invalidCategoryName: 'Nome categoria non valido',
            importedFromAccountingSoftware: 'Le categorie sottostanti sono importate dal tuo',
            payrollCode: 'Codice paghe',
            updatePayrollCodeFailureMessage: 'Si è verificato un errore durante l’aggiornamento del codice paghe, riprova.',
            glCode: 'Codice CO',
            updateGLCodeFailureMessage: 'Si è verificato un errore durante l’aggiornamento del codice GL, riprova',
            importCategories: 'Importa categorie',
            cannotDeleteOrDisableAllCategories: {
                title: 'Impossibile eliminare o disattivare tutte le categorie',
                description: `Almeno una categoria deve rimanere abilitata perché il tuo spazio di lavoro richiede le categorie.`,
            },
            visibleTo: 'Visibile a',
            editVisibility: 'Modifica visibilità',
            membersCount: ({count}: {count: number}) => ({
                one: '1 membro',
                other: `${count} membri`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) => `Scegli quali membri possono usare la categoria ${categoryName} quando inviano le spese.`,
            bulkVisibleToDescription: 'Scegli quali membri possono usare queste categorie quando inviano le note spese.',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `Impossibile disabilitare ${categoryName}`,
                bulkTitle: 'Impossibile disattivare queste categorie',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `Impossibile rimuovere l’accesso a ${categoryName}`,
                bulkRemoveAccessTitle: 'Impossibile rimuovere l’accesso a queste categorie',
                description: ({count}: {count: number}) => ({
                    one: '1 membro resterebbe senza categorie tra cui scegliere. Aggiorna la visibilità delle sue categorie, quindi riprova:',
                    other: `A ${count} membri non rimarrebbe alcuna categoria tra cui scegliere. Aggiorna la visibilità delle loro categorie, poi riprova:`,
                }),
                andMore: ({count}: {count: number}) => `e altri ${count}`,
            },
        },
        moreFeatures: {
            subtitle:
                'Usa i selettori qui sotto per abilitare altre funzionalità man mano che cresci. Ogni funzionalità verrà mostrata nel menu di navigazione per ulteriori personalizzazioni.',
            spendSection: {
                title: 'Spesa',
                subtitle: 'Abilita funzionalità che ti aiutano a far crescere il tuo team su larga scala.',
            },
            manageSection: {
                title: 'Gestisci',
                subtitle: 'Aggiungi controlli che aiutino a mantenere le spese entro il budget.',
            },
            earnSection: {
                title: 'Guadagna',
                subtitle: 'Ottimizza le tue entrate e fatti pagare più velocemente.',
            },
            organizeSection: {
                title: 'Organizza',
                subtitle: 'Raggruppa e analizza le spese, registra ogni imposta pagata.',
            },
            configureSection: {
                title: 'Configura',
            },
            distanceRates: {
                title: 'Tariffe chilometriche',
                subtitle: 'Aggiungi, aggiorna e applica le tariffe.',
                commuterExclusionsOnTitle: 'Le esclusioni del tragitto casa-lavoro sono attive',
                disableLockedByCommuterExclusionsPrompt: 'Per disattivare le tariffe distanza, prima imposta Escludi spostamenti casa-lavoro su “Non escludere spostamenti casa-lavoro”.',
            },
            perDiem: {
                title: 'Diaria',
                subtitle: 'Imposta le indennità giornaliere per controllare le spese quotidiane dei dipendenti.',
            },
            travel: {
                title: 'Viaggi',
                subtitle: 'Prenota, gestisci e riconcilia tutti i viaggi di lavoro.',
                disableTravelTitle: 'Disattiva prima la fatturazione viaggio consolidata',
                disableTravelPrompt: 'La fatturazione di viaggio consolidata è abilitata per questo spazio di lavoro. Disattivala prima di poter disabilitare Viaggi.',
                disableTravelButton: 'Vai alle impostazioni Viaggio',
                getStarted: {
                    title: 'Inizia con Expensify Travel',
                    subtitle: 'Ci servono solo ancora alcune informazioni sulla tua attività, poi sarai pronto al decollo.',
                    ctaText: 'Andiamo',
                },
                reviewingRequest: {
                    title: 'Prepara le valigie, abbiamo ricevuto la tua richiesta...',
                    subtitle: 'Stiamo attualmente esaminando la tua richiesta di abilitare Expensify Travel. Non preoccuparti, ti faremo sapere quando sarà pronto.',
                    ctaText: 'Richiesta inviata',
                },
                bookOrManageYourTrip: {
                    title: 'Prenotazione di viaggio',
                    subtitle: 'Complimenti! Ora sei pronto per prenotare e gestire i viaggi in questo spazio di lavoro.',
                    ctaText: 'Gestisci viaggi',
                },
                settings: {
                    autoAddTripName: {
                        title: 'Aggiungi nomi di viaggi alle spese',
                        subtitle: 'Aggiungi automaticamente i nomi dei viaggi alle descrizioni delle spese per i viaggi prenotati in Expensify.',
                    },
                    codingSync: {
                        title: 'Sincronizza la codifica con Expensify Travel',
                        subtitle:
                            'Invia le categorie, i tag e i campi di rendiconto di questo spazio di lavoro a Expensify Travel così che chi viaggia li compili al momento della prenotazione.',
                    },
                },
                members: {offDescription: 'Impossibile prenotare viaggi', onDescription: 'Può prenotare viaggi', travelAccess: 'Accesso ai viaggi'},
                travelBilling: {
                    travelBookingSection: {
                        title: 'Prenotazione viaggi',
                        subtitle: 'Complimenti! Ora sei prontə per prenotare e gestire i viaggi in questo spazio di lavoro.',
                        manageTravelLabel: 'Gestisci viaggi',
                    },
                    travelBillingSection: {
                        title: 'Fatturazione viaggio consolidata',
                        subtitle: 'Centralizza tutte le spese di viaggio in una fattura mensile invece di pagarle al momento dell’acquisto.',
                        learnHow: 'Scopri come.',
                        subsections: {
                            currentTravelSpendLabel: 'Spesa di viaggio attuale',
                            currentTravelSpendPaymentQueued: (amount: string) => `Il pagamento di ${amount} è in coda e verrà elaborato a breve.`,
                            currentTravelSpendInvoiceQueued: 'Una nuova fattura per le tue spese di viaggio verrà creata e ti sarà inviata a breve.',
                            currentTravelSpendInvoicePending: (amount: string) => `Una fattura di ${amount} è stata inviata ed è in attesa di pagamento.`,
                            currentTravelSpendCta: 'Paga saldo',
                            viewOnSpend: 'Visualizza in Spese',
                            currentTravelLimitLabel: 'Limite di viaggio attuale',
                            settlementAccountLabel: 'Conto di regolamento',
                            settlementFrequencyLabel: 'Frequenza di regolamento',
                            settlementFrequencyDescription:
                                'Con quale frequenza Expensify preleverà dal tuo conto bancario aziendale per saldare le recenti transazioni di Expensify Travel.',
                            monthlySpendLimitLabel: 'Limite di spesa mensile per membro',
                            monthlySpendLimitDescription: "L'importo massimo che ciascun membro può spendere in viaggi al mese.",
                            reduceLimitTitle: 'Ridurre il limite di spesa per i viaggi?',
                            reduceLimitWarning:
                                'Se riduci il limite, i membri che hanno già speso più di questo importo non potranno effettuare nuove prenotazioni di viaggio fino al mese prossimo.',
                            provisioningError:
                                'Non siamo riusciti a effettuare il provisioning di alcuni membri del tuo workspace per la Fatturazione Viaggi Consolidata. Riprova più tardi oppure contatta Concierge per assistenza.',
                            sendInvoiceNowCta: 'Invia fattura ora',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) =>
                                `Il limite di spesa mensile per membro non può superare l’attuale limite di viaggio di ${travelLimit}.`,
                        },
                        setUpNewFeed: 'Configura un nuovo feed di viaggio',
                        feedSelectorIntro:
                            'La tua organizzazione ha già configurato un feed di fatturazione viaggio consolidata. Selezionalo per mantenere le spese di viaggio di questo spazio di lavoro nello stesso conto mensile.',
                    },
                    disableModal: {
                        title: 'Disattivare la fatturazione di viaggio consolidata?',
                        body: 'Le prossime prenotazioni di hotel e autonoleggio potrebbero dover essere rifatte con un diverso metodo di pagamento per evitare la cancellazione.',
                        confirm: 'Disattiva',
                    },
                    outstandingBalanceModal: {
                        title: 'Impossibile disattivare la fatturazione viaggio consolidata',
                        body: 'Hai ancora un saldo di viaggio in sospeso. Paga prima il tuo saldo.',
                        confirm: 'Capito',
                    },
                    payBalanceModal: {
                        title: (amount: string) => `Pagare il saldo di ${amount}?`,
                        body: 'Il pagamento verrà messo in coda ed elaborato a breve. Questa azione non può essere annullata una volta avviata.',
                    },
                    exportToPDF: 'Esporta in PDF',
                    exportToCSV: 'Esporta in CSV',
                    selectDateRangeError: 'Seleziona un intervallo di date da esportare',
                    invalidDateRangeError: 'La data di inizio deve essere precedente alla data di fine',
                    enabled: 'Fatturazione viaggio consolidata abilitata!',
                    enabledDescription: 'Tutte le spese di viaggio in questo spazio di lavoro saranno ora accentrate in una fattura mensile.',
                    sendInvoiceModal: {
                        title: (amount: string) => `Inviare la fattura per ${amount}?`,
                        body: 'Creeremo una fattura per le tue spese di viaggio attuali. Il tuo limite di viaggio si libera una volta che la fattura è stata pagata.',
                    },
                },
                personalDetailsDescription: 'Per prenotare il viaggio, inserisci il tuo nome legale così come appare sul tuo documento d’identità rilasciato dal governo.',
            },
            expensifyCard: {
                title: 'Carta Expensify',
                subtitle: 'Ottieni informazioni dettagliate e controllo sulle spese.',
                disableCardTitle: 'Disattiva Carta Expensify',
                disableCardPrompt: 'Non puoi disattivare la Carta Expensify perché è già in uso. Contatta Concierge per i prossimi passi.',
                disableCardButton: 'Chatta con Concierge',
                feed: {
                    title: 'Ottieni la Carta Expensify',
                    subTitle: 'Ottimizza le spese aziendali e risparmia fino al 50% sulla tua fattura Expensify, oltre a:',
                    features: {
                        cashBack: 'Cashback su ogni acquisto negli USA',
                        unlimited: 'Carte virtuali illimitate',
                        spend: 'Controlli di spesa e limiti personalizzati',
                    },
                    ctaTitle: 'Emetti nuova carta',
                    existingFeedTitle: 'Gestisci le tue Carte Expensify',
                    viewCards: 'Mostra carte',
                },
            },
            companyCards: {
                title: 'Carte aziendali',
                subtitle: 'Collega le carte che hai già.',
                feed: {
                    title: 'Porta le tue carte (BYOC)',
                    subtitle: 'Collega le carte che hai già per l’importazione automatica delle transazioni, l’abbinamento delle ricevute e la riconciliazione.',
                    features: {
                        support: 'Collega carte da oltre 10.000 banche',
                        assignCards: 'Collega le carte esistenti del tuo team',
                        automaticImport: 'Importeremo automaticamente le transazioni',
                    },
                },
                bankConnectionError: 'Problema di connessione bancaria',
                connectWithPlaid: 'collega tramite Plaid',
                connectWithExpensifyCard: 'prova la Carta Expensify.',
                bankConnectionDescription: `Prova ad aggiungere di nuovo le tue carte. Altrimenti, puoi`,
                disableCardTitle: 'Disattiva carte aziendali',
                disableCardPrompt: 'Non puoi disattivare le carte aziendali perché questa funzionalità è in uso. Contatta Concierge per sapere come procedere.',
                disableCardButton: 'Chatta con Concierge',
                cardDetails: 'Dettagli carta',
                cardNumber: 'Numero carta',
                cardholder: 'Titolare della carta',
                cardName: 'Nome della carta',
                allCards: 'Tutte le carte',
                assignedCards: 'Assegnato',
                unassignedCards: 'Non assegnato',
                matchesLastFourDigitsOnly: 'Corrisponde solo alle ultime 4 cifre',
                integrationExport: (integration: string, type?: string) => (integration && type ? `esportazione ${integration} ${type.toLowerCase()}` : `Esportazione ${integration}`),
                integrationExportTitle: (integration: string, exportPageLink?: string) =>
                    `Scegli il conto ${integration} in cui esportare le transazioni.${exportPageLink ? ` Seleziona un’altra <a href="${exportPageLink}">opzione di esportazione</a> per modificare i conti disponibili.` : ''}`,
                lastUpdated: 'Ultimo aggiornamento',
                transactionStartDate: 'Data di inizio transazione',
                bulkUpdateTransactionStartDate: 'Aggiorna data di inizio transazione',
                updateCard: 'Aggiorna carta',
                unassignCard: 'Rimuovi carta',
                unassignCards: 'Rimuovi carte',
                unassign: 'Rimuovi assegnazione',
                unassignCardDescription: (transactionsUrl: string) =>
                    `La rimozione dell’assegnazione di questa carta eliminerà definitivamente tutte le sue <a href="${transactionsUrl}">transazioni non inviate</a>, incluse le transazioni non rendicontate e quelle nei report in bozza. Questa azione non può essere annullata.`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `La rimozione dell’assegnazione eliminerà definitivamente tutte le <a href="${transactionsUrl}">transazioni non inviate</a> dalle carte selezionate, incluse le transazioni non rendicontate e quelle nei report in bozza. Questa azione non può essere annullata.`,
                assignCard: 'Assegna carta',
                removeCard: 'Rimuovi carta',
                remove: 'Rimuovi',
                removeCardDescription: (transactionsUrl: string) =>
                    `La rimozione di questa carta eliminerà definitivamente tutte le sue <a href="${transactionsUrl}">transazioni non inviate</a>, incluse le transazioni non rendicontate e quelle nei report in bozza. Questa azione non può essere annullata.`,
                cardFeedName: 'Nome feed carta',
                cardFeedNameDescription: 'Dai al feed della carta un nome univoco, così puoi distinguerlo dagli altri.',
                cardFeedTransaction: 'Elimina transazioni',
                cardFeedTransactionDescription: 'Scegli se i titolari di carta possono eliminare le transazioni della carta. Le nuove transazioni seguiranno queste regole.',
                cardFeedRestrictDeletingTransaction: 'Limita l’eliminazione delle transazioni',
                cardFeedAllowDeletingTransaction: 'Consenti l’eliminazione delle transazioni',
                removeCardFeed: 'Rimuovi flusso carta',
                removeCardFeedTitle: (feedName: string) => `Rimuovi feed ${feedName}`,
                removeCardFeedDescription:
                    'Sei sicuro di voler rimuovere questo collegamento della carta? Questo rimuoverà l’assegnazione di tutte le carte ed eliminerà le transazioni non inviate.',
                error: {
                    feedNameRequired: 'Il nome del feed della carta è obbligatorio',
                    statementCloseDateRequired: 'Seleziona una data di chiusura dell’estratto conto.',
                },
                corporate: 'Limita l’eliminazione delle transazioni',
                personal: 'Permetti ai titolari di carta di eliminare le transazioni',
                setFeedNameDescription: 'Dai al feed della carta un nome univoco così potrai distinguerlo dagli altri',
                setTransactionLiabilityDescription: 'Si applica solo alle nuove transazioni. Gli amministratori possono eliminare le transazioni con questa impostazione disattivata.',
                emptyAddedFeedTitle: 'Nessuna carta in questo feed',
                emptyAddedFeedDescription: 'Assicurati che ci siano carte nel flusso di carte della tua banca.',
                pendingFeedTitle: `Stiamo esaminando la tua richiesta...`,
                pendingFeedDescription: `Al momento stiamo esaminando i dettagli del tuo feed. Una volta terminato, ti contatteremo tramite`,
                pendingBankTitle: 'Controlla la finestra del browser',
                pendingBankDescription: (bankName: string) => `Connettiti a ${bankName} tramite la finestra del browser che si è appena aperta. Se non se ne è aperta una,`,
                pendingBankLink: 'fai clic qui',
                giveItNameInstruction: 'Dai alla carta un nome che la distingua dalle altre.',
                updating: 'Aggiornamento in corso...',
                neverUpdated: 'Mai',
                noAccountsFound: 'Nessun account trovato',
                defaultCard: 'Carta predefinita',
                downgradeTitle: `Impossibile eseguire il downgrade dello spazio di lavoro`,
                downgradeSubTitle: `Questo spazio di lavoro non può essere declassato perché sono collegati più flussi di carte (escluse le Carte Expensify). Per procedere, <a href="#">mantieni un solo flusso di carte</a>.`,
                noAccountsFoundDescription: (connection: string) => `Aggiungi l’account in ${connection} e sincronizza nuovamente la connessione`,
                expensifyCardBannerTitle: 'Ottieni la Carta Expensify',
                expensifyCardBannerSubtitle:
                    'Goditi il cashback su ogni acquisto negli Stati Uniti, fino al 50% di sconto sulla tua fattura Expensify, carte virtuali illimitate e molto altro ancora.',
                expensifyCardBannerLearnMoreButton: 'Scopri di più',
                statementCloseDateTitle: 'Data di chiusura dell’estratto conto',
                statementCloseDateDescription: 'Facci sapere quando si chiude l’estratto conto della tua carta e creeremo un estratto conto corrispondente in Expensify.',
                exportAccount: 'Esporta conto',
            },
            workflows: {
                title: 'Flussi di lavoro',
                subtitle: 'Configura come le spese vengono approvate e pagate.',
                disableApprovalPrompt:
                    'Le Carte Expensify di questo spazio di lavoro al momento si basano sulle approvazioni per definire i loro Smart Limits. Modifica i tipi di limite di tutte le Carte Expensify con Smart Limits prima di disattivare le approvazioni.',
            },
            invoices: {
                title: 'Fatture',
                subtitle: 'Invia e ricevi fatture.',
            },
            categories: {
                title: 'Categorie',
                subtitle: 'Tieni traccia e organizza le spese.',
            },
            tags: {
                title: 'Tag',
                subtitle: 'Classifica i costi e monitora le spese fatturabili.',
            },
            taxes: {
                title: 'Tasse',
                subtitle: 'Documenta e recupera le imposte idonee.',
            },
            reportFields: {
                title: 'Campi del report',
                subtitle: 'Configura campi personalizzati per le spese.',
            },
            connections: {
                title: 'Contabilità',
                subtitle: 'Sincronizza il tuo piano dei conti e altro ancora.',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: 'Partner ricevute',
            },
            connectionsWarningModal: {
                featureEnabledTitle: 'Non così in fretta...',
                featureEnabledText: 'Per attivare o disattivare questa funzionalità, devi modificare le impostazioni di importazione contabile.',
                manageSettings: 'Gestisci impostazioni',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: 'Disconnetti Uber',
                description: 'Sei sicuro di voler disconnettere questa integrazione?',
            },
            workflowWarningModal: {
                featureEnabledTitle: 'Non così in fretta...',
                featureEnabledText:
                    'Le Carte Expensify in questo spazio di lavoro si basano sui flussi di approvazione per definire i loro Limiti Smart.\n\nModifica i tipi di limite di tutte le carte con Limiti Smart prima di disattivare i flussi di lavoro.',
                confirmText: 'Vai a Carte Expensify',
            },
            rules: {
                title: 'Regole',
                subtitle: 'Richiedi ricevute, segnala spese elevate e altro ancora.',
            },
            timeTracking: {
                title: 'Ora',
                subtitle: 'Imposta una tariffa oraria fatturabile per il rilevamento del tempo.',
                defaultHourlyRate: 'Tariffa oraria predefinita',
            },
            hr: {
                subtitle: 'Collega gli strumenti HR e mantieni sincronizzate le approvazioni dei dipendenti.',
            },
            vendors: {
                title: 'Fornitori',
                subtitle: 'Abbina le spese della carta ai fornitori importati dal tuo software di contabilità.',
                disabledTitle: 'Non così in fretta...',
                disabledMessage: 'Per abilitare o disabilitare questa funzione, dovrai modificare le impostazioni di importazione della contabilità.',
            },
        },
        reports: {
            reportsCustomTitleExamples: 'Esempi:',
            customReportNamesSubtitle: `<muted-text>Personalizza i titoli dei report usando le nostre <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">formula avanzate</a>.</muted-text>`,
            customNameTitle: 'Titolo predefinito del report',
            customNameDescription: `Scegli un nome personalizzato per i report di spesa usando le nostre <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">ampie formule</a>.`,
            customNameInputLabel: 'Nome',
            customNameEmailPhoneExample: 'Email o telefono del membro: {report:submit:from}',
            customNameStartDateExample: 'Data inizio report: {report:startdate}',
            customNameWorkspaceNameExample: 'Nome spazio di lavoro: {report:workspacename}',
            customNameReportIDExample: 'ID rapporto: {report:id}',
            customNameTotalExample: 'Totale: {report:total}.',
            preventMembersFromChangingCustomNamesTitle: 'Impedisci ai membri di modificare i titoli personalizzati dei report',
        },
        reportFields: {
            addField: 'Aggiungi campo',
            delete: 'Elimina campo',
            deleteFields: 'Elimina campi',
            findReportField: 'Trova campo report',
            deleteConfirmation: 'Sei sicuro di voler eliminare questo campo del report?',
            deleteFieldsConfirmation: 'Sei sicuro di voler eliminare questi campi del resoconto?',
            emptyReportFields: {title: 'Nessun campo di report ancora', subtitle: 'Aggiungi un campo personalizzato (testo, data o menu a discesa) che appare nei report.'},
            subtitle: 'I campi del report si applicano a tutte le spese e possono essere utili quando desideri richiedere informazioni aggiuntive.',
            disableReportFields: 'Disattiva campi del report',
            disableReportFieldsConfirmation: 'Sei sicuro? I campi di testo e data verranno eliminati e gli elenchi verranno disattivati.',
            cannotDisableImportedReportFields: 'I campi del report importati dalla tua connessione contabile non possono essere disattivati.',
            importedFromAccountingSoftware: 'I campi del report riportati di seguito sono importati dal tuo',
            textType: 'Testo',
            dateType: 'Data',
            dropdownType: 'Elenco',
            formulaType: 'Formula',
            textAlternateText: 'Aggiungi un campo per l’inserimento di testo libero.',
            dateAlternateText: 'Aggiungi un calendario per la selezione della data.',
            dropdownAlternateText: 'Aggiungi un elenco di opzioni tra cui scegliere.',
            formulaAlternateText: 'Aggiungi un campo formula.',
            nameInputSubtitle: 'Scegli un nome per il campo del report.',
            typeInputSubtitle: 'Scegli quale tipo di campo report usare.',
            initialValueInputSubtitle: 'Inserisci un valore iniziale da mostrare nel campo del report.',
            listValuesInputSubtitle: 'Questi valori verranno visualizzati nel menu a discesa del campo del tuo report. I valori abilitati possono essere selezionati dai membri.',
            listInputSubtitle: 'Questi valori verranno visualizzati nell’elenco dei campi del tuo report. I valori abilitati possono essere selezionati dai membri.',
            deleteValue: 'Elimina valore',
            deleteValues: 'Elimina valori',
            disableValue: 'Disabilita valore',
            disableValues: 'Disabilita valori',
            enableValue: 'Abilita valore',
            enableValues: 'Abilita valori',
            emptyReportFieldsValues: {title: 'Nessun valore in elenco ancora', subtitle: 'Aggiungi valori personalizzati da visualizzare nei report.'},
            deleteValuePrompt: "Sei sicuro di voler eliminare questo valore dell'elenco?",
            deleteValuesPrompt: "Sei sicuro di voler eliminare questi valori dell'elenco?",
            listValueRequiredError: 'Inserisci il nome di un valore dell’elenco',
            existingListValueError: 'Un valore dell’elenco con questo nome esiste già',
            editValue: 'Modifica valore',
            listValues: 'Elenca valori',
            addValue: 'Aggiungi valore',
            existingReportFieldNameError: 'Un campo del report con questo nome esiste già',
            reportFieldNameRequiredError: 'Inserisci un nome per il campo del report',
            reportFieldTypeRequiredError: 'Scegli un tipo di campo del report',
            circularReferenceError: 'Questo campo non può fare riferimento a se stesso. Aggiorna per favore.',
            unsupportedFormulaValueError: (value: string) => `Campo formula ${value} non riconosciuto`,
            reportFieldInitialValueRequiredError: 'Scegli un valore iniziale per il campo del resoconto',
            genericFailureMessage: 'Si è verificato un errore durante l’aggiornamento del campo del report. Riprova.',
        },
        invoiceFields: {
            subtitle: 'I campi della fattura possono essere utili quando vuoi includere informazioni aggiuntive.',
            importedFromAccountingSoftware: 'I campi della fattura riportati di seguito sono importati dal tuo',
            disableInvoiceFields: 'Disattiva i campi della fattura',
            disableInvoiceFieldsConfirmation: 'Sei sicuro? I campi della fattura verranno disattivati nelle fatture.',
            delete: 'Elimina campo della fattura',
            deleteConfirmation: 'Sei sicuro di voler eliminare questo campo della fattura?',
            findInvoiceField: 'Trova campo della fattura',
            nameInputSubtitle: 'Scegli un nome per il campo della fattura.',
            typeInputSubtitle: 'Scegli il tipo di campo della fattura da utilizzare.',
            initialValueInputSubtitle: 'Inserisci un valore iniziale da mostrare nel campo della fattura.',
            listValuesInputSubtitle: 'Questi valori appariranno nel menu a discesa del campo della fattura. I valori abilitati possono essere selezionati dai membri.',
            listInputSubtitle: 'Questi valori appariranno nell’elenco del campo della fattura. I valori abilitati possono essere selezionati dai membri.',
            emptyInvoiceFieldsValues: {
                title: 'Nessun valore elenco ancora',
                subtitle: 'Aggiungi valori personalizzati da mostrare sulle fatture.',
            },
            existingInvoiceFieldNameError: 'Esiste già un campo della fattura con questo nome',
            invoiceFieldNameRequiredError: 'Inserisci un nome per il campo della fattura',
            invoiceFieldTypeRequiredError: 'Scegli un tipo di campo della fattura',
            invoiceFieldInitialValueRequiredError: 'Scegli un valore iniziale per il campo della fattura',
            addField: 'Aggiungi campo',
        },
        vendors: {
            emptyTitle: 'Nessun fornitore ancora',
            emptySubtitle: 'I fornitori verranno visualizzati qui al termine della sincronizzazione contabile.',
            findVendor: 'Trova fornitore',
            managedInAccountingSoftware: 'I fornitori sono gestiti nel tuo',
            enableVendor: 'Abilita fornitore',
            enableVendors: 'Abilita fornitori',
            disableVendor: 'Disabilita fornitore',
            disableVendors: 'Disattiva fornitori',
            updateFailureMessage: "Si è verificato un errore durante l'aggiornamento del fornitore, riprova per favore",
            externalID: 'ID esterno',
            defaultVendorTooltipPrefix: 'Per disabilitare questo fornitore, modifica le tue',
            accountingExportSettings: 'impostazioni di esportazione contabile',
        },
        tags: {
            tagName: 'Nome tag',
            requiresTag: 'I membri devono etichettare tutte le spese',
            trackBillable: 'Tieni traccia delle spese fatturabili',
            customTagName: 'Nome tag personalizzato',
            enableTag: 'Abilita tag',
            enableTags: 'Attiva tag',
            requireTag: 'Tag obbligatorio',
            requireTags: 'Tag obbligatorie',
            notRequireTags: 'Non richiedere',
            disableTag: 'Disattiva tag',
            disableTags: 'Disattiva tag',
            addTag: 'Aggiungi tag',
            editTag: 'Modifica etichetta',
            editTags: 'Modifica tag',
            findTag: 'Trova tag',
            subtitle: 'I tag aggiungono modi più dettagliati per classificare i costi.',
            subtitleWithDependentTags: (importSpreadsheetLink: string, canReimport = true) =>
                `<muted-text>I tag aggiungono modi più dettagliati per classificare i costi. Stai usando i <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">tag dipendenti</a>.${canReimport ? ` Puoi <a href="${importSpreadsheetLink}">importare nuovamente un foglio di calcolo</a> per aggiornare i tuoi tag.` : ''}</muted-text>`,
            emptyTags: {
                title: 'Nessun tag ancora',
                subtitle: 'Aggiungi un tag per tenere traccia di progetti, sedi, reparti e altro ancora.',
                subtitleHTML: `<muted-text><centered-text>Aggiungi tag per tenere traccia di progetti, sedi, reparti e altro ancora. <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">Scopri di più</a> sulla formattazione dei file dei tag da importare.</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>I tuoi tag vengono attualmente importati da una connessione di contabilità.${canManage ? ` Vai alla sezione <a href="${accountingPageURL}">Contabilità</a> per apportare qualsiasi modifica.` : ''}</centered-text></muted-text>`,
            },
            deleteTag: 'Elimina tag',
            deleteTags: 'Elimina tag',
            deleteTagConfirmation: 'Sei sicuro di voler eliminare questo tag?',
            deleteTagsConfirmation: 'Sei sicuro di voler eliminare questi tag?',
            deleteFailureMessage: 'Si è verificato un errore durante l’eliminazione del tag, riprova per favore',
            tagRequiredError: 'Il nome del tag è obbligatorio',
            existingTagError: 'Esiste già un tag con questo nome',
            invalidTagNameError: 'Il nome del tag non può essere 0. Scegli un valore diverso.',
            genericFailureMessage: 'Si è verificato un errore durante l’aggiornamento del tag, riprova',
            importedFromAccountingSoftware: 'I tag sono gestiti nelle tue',
            employeesSeeTagsAs: 'I dipendenti vedono le etichette come',
            glCode: 'Codice CO',
            updateGLCodeFailureMessage: 'Si è verificato un errore durante l’aggiornamento del codice GL, riprova',
            tagRules: 'Regole dei tag',
            approverDescription: 'Approvante',
            importTags: 'Importa tag',
            appendCustomTagList: 'Aggiungi elenco di tag personalizzato',
            importTagsSupportingText: 'Codifica le tue spese con un solo tipo di tag o con molti.',
            configureMultiLevelTags: 'Configura il tuo elenco di tag per la codifica multilivello.',
            importMultiLevelTagsSupportingText: `Ecco un’anteprima dei tuoi tag. Se ti sembra tutto corretto, fai clic qui sotto per importarli.`,
            importMultiLevelTags: {
                firstRowTitle: 'La prima riga è il titolo per ogni elenco di tag',
                independentTags: 'Queste sono etichette indipendenti',
                glAdjacentColumn: 'C’è un codice GL nella colonna adiacente',
            },
            tagLevel: {
                singleLevel: 'Livello singolo di tag',
                multiLevel: 'Tag multilivello',
            },
            switchSingleToMultiLevelTagWarning: {
                title: 'Cambia livelli tag',
                prompt1: 'Cambiare i livelli dei tag cancellerà tutti i tag attuali.',
                prompt2: 'Ti suggeriamo innanzitutto di',
                prompt3: 'scarica un backup',
                prompt4: 'esportando i tuoi tag.',
                prompt5: 'Scopri di più',
                prompt6: 'sui livelli dei tag.',
            },
            overrideMultiTagWarning: {
                title: 'Importa tag',
                prompt1: 'Sei sicuro?',
                prompt2: 'I tag esistenti verranno sovrascritti, ma puoi',
                prompt3: 'scarica un backup',
                prompt4: 'per prima cosa.',
            },
            importedTagsMessage: (columnCounts: number) =>
                `Abbiamo trovato *${columnCounts} colonne* nel tuo foglio di calcolo. Seleziona *Nome* accanto alla colonna che contiene i nomi dei tag. Puoi anche selezionare *Abilitato* accanto alla colonna che imposta lo stato dei tag.`,
            cannotDeleteOrDisableAllTags: {
                title: 'Impossibile eliminare o disattivare tutti i tag',
                description: `Almeno un tag deve rimanere abilitato perché il tuo spazio di lavoro richiede i tag.`,
            },
            cannotMakeAllTagsOptional: {
                title: 'Impossibile rendere tutti i tag facoltativi',
                description: `Almeno un tag deve rimanere obbligatorio perché le impostazioni del tuo workspace richiedono i tag.`,
            },
            cannotMakeTagListRequired: {
                title: "Impossibile rendere obbligatorio l'elenco dei tag",
                description: 'Puoi rendere obbligatorio un elenco di tag solo se nella tua polizza sono configurati più livelli di tag.',
            },
            tagCount: () => ({
                one: '1 giorno',
                other: (count: number) => `${count} tag`,
            }),
            showTagGLCodes: 'Mostra i codici GL quando selezioni un tag',
            showTagGLCodesSubtitle: 'Se un codice GL non viene visualizzato, non è disponibile per quel tag nel tuo sistema contabile.',
        },
        taxes: {
            subtitle: 'Aggiungi nomi e aliquote delle imposte e imposta i valori predefiniti.',
            addRate: 'Aggiungi tariffa',
            workspaceDefault: 'Valuta predefinita della workspace',
            foreignDefault: 'Valuta estera predefinita',
            customTaxName: 'Nome imposta personalizzata',
            value: 'Valore',
            taxReclaimableOn: 'Imposta rimborsabile su',
            taxRate: 'Aliquota fiscale',
            findTaxRate: 'Trova aliquota fiscale',
            error: {
                taxRateAlreadyExists: 'Questo nome di imposta è già in uso',
                taxCodeAlreadyExists: 'Questo codice fiscale è già in uso',
                valuePercentageRange: 'Inserisci una percentuale valida compresa tra 0 e 100',
                customNameRequired: 'Il nome fiscale personalizzato è obbligatorio',
                deleteFailureMessage: 'Si è verificato un errore durante l’eliminazione dell’aliquota fiscale. Riprova oppure chiedi aiuto a Concierge.',
                updateFailureMessage: 'Si è verificato un errore durante l’aggiornamento dell’aliquota fiscale. Riprova oppure chiedi aiuto a Concierge.',
                createFailureMessage: 'Si è verificato un errore durante la creazione dell’aliquota fiscale. Riprova oppure chiedi aiuto a Concierge.',
                updateTaxClaimableFailureMessage: 'La parte rimborsabile non può essere superiore all’importo della tariffa chilometrica',
            },
            deleteTaxConfirmation: 'Sei sicuro di voler eliminare questa imposta?',
            deleteMultipleTaxConfirmation: (taxAmount: number) => `Sei sicuro di voler eliminare ${taxAmount} imposte?`,
            actions: {
                delete: 'Elimina tariffa',
                deleteMultiple: 'Elimina tariffe',
                enable: 'Abilita tariffa',
                disable: 'Disattiva tariffa',
                enableTaxRates: () => ({
                    one: 'Abilita tariffa',
                    other: 'Abilita tariffe',
                }),
                disableTaxRates: () => ({
                    one: 'Disattiva tariffa',
                    other: 'Disattiva tariffe',
                }),
            },
            importedFromAccountingSoftware: 'Le imposte sottostanti sono importate dal tuo',
            taxCode: 'Codice fiscale',
            updateTaxCodeFailureMessage: 'Si è verificato un errore durante l’aggiornamento del codice fiscale, riprova.',
            taxRates: 'Aliquote fiscali',
        },
        duplicateWorkspace: {
            title: 'Dai un nome al tuo nuovo workspace',
            selectFeatures: 'Seleziona le funzionalità da copiare',
            whichFeatures: 'Quali funzionalità vuoi copiare nel tuo nuovo workspace?',
            confirmDuplicate: 'Vuoi continuare?',
            categories: 'categorie e le tue regole di categorizzazione automatica',
            reimbursementAccount: 'conto di rimborso',
            welcomeNote: 'Inizia a usare il mio nuovo workspace',
            delayedSubmission: 'invio posticipato',
            merchantRules: 'Impostazioni predefinite spese',
            merchantRulesCount: () => ({
                one: '1 spesa predefinita',
                other: (count: number) => `${count} predefiniti di spesa`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}: {newWorkspaceName?: string; totalMembers?: number}) =>
                `Stai per creare e condividere ${newWorkspaceName ?? ''} con ${totalMembers ?? 0} membri dello spazio di lavoro originale.`,
            error: 'Si è verificato un errore durante la duplicazione del tuo nuovo workspace. Riprova.',
        },
        copyPolicySettings: {
            title: 'Copia impostazioni',
            error: 'Si è verificato un errore durante la copia delle impostazioni dello spazio di lavoro. Riprova.',
            selectWorkspaces: {
                title: 'Seleziona gli spazi di lavoro',
                description: 'Scegli gli spazi di lavoro a cui vuoi copiare le impostazioni, poi seleziona le impostazioni che desideri copiare.',
                searchPlaceholder: 'Cerca spazio di lavoro',
            },
            selectSettings: {
                title: 'Seleziona le funzionalità da copiare',
                description: 'Seleziona le impostazioni da sovrascrivere nei tuoi workspace esistenti.',
                accountingMismatch: ({part}: {part: string}) =>
                    `Puoi copiare ${part} solo se tutti gli spazi di lavoro usano lo stesso sistema di contabilità e la stessa connessione aziendale.`,
                travelAddressMismatch: 'Puoi copiare i viaggi solo se ogni spazio di lavoro selezionato ha un indirizzo aziendale.',
                currencyBlockedByBankAccount:
                    'Puoi copiare la valuta solo se ogni spazio di lavoro selezionato con un conto bancario collegato utilizza la valuta dello spazio di lavoro di origine.',
            },
            confirmSettings: {
                title: 'Assicuriamoci che sia tutto corretto.',
                description: ({workspaceName}: {workspaceName: string}) => `Copieremo le seguenti impostazioni da <strong>${workspaceName}</strong> agli spazi di lavoro che hai specificato`,
            },
            confirmWorkflows: {
                continue: 'Continua senza membri',
                description: 'Copiare Flussi di lavoro senza Membri non copierà i flussi di lavoro di approvazione. Le impostazioni di invio e pagamento verranno comunque copiate.',
            },
            confirmMembers: {
                title: 'Copia membri',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `Sei sicuro di voler sostituire i membri di ${targetWorkspaceName} con i membri di questo spazio di lavoro?`,
                    other: `Sei sicuro di voler sostituire i membri di ${count} spazi di lavoro con i membri di questo spazio di lavoro?`,
                }),
            },
            progress: {
                copyInProgressTitle: 'Copia in corso...',
                copyInProgressDescription: 'Puoi aspettare che il processo finisca oppure Concierge può avvisarti quando è terminato.',
                letMeKnowPrompt: 'Fammi sapere quando hai finito',
                conciergeNotificationTitle: 'Concierge ti farà sapere',
                conciergeNotificationDescription: 'Quando il processo sarà completato, Concierge ti invierà un messaggio.',
                copyCompleted: 'Le impostazioni dello spazio di lavoro sono state copiate.',
                copyFailedTitle: 'Copia non riuscita',
            },
            upgrade: {
                title: 'Alcune funzionalità richiedono un piano Control',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) => `${workspaceName} utilizza ${features}, che richiedono un piano Control.

Per portare queste funzionalità negli altri tuoi spazi di lavoro, esegui l’upgrade per continuare.

Il piano Control parte da 9 $ al mese per ogni membro attivo.`,
            },
        },
        emptyWorkspace: {
            title: 'Non hai nessuna area di lavoro',
            subtitle: 'Tieni traccia delle ricevute, rimborsa le spese, gestisci i viaggi, invia le fatture e altro ancora.',
            createAWorkspaceCTA: 'Inizia',
            features: {
                trackAndCollect: 'Monitora e raccogli le ricevute',
                reimbursements: 'Rimborsa i dipendenti',
                companyCards: 'Gestisci carte aziendali',
            },
            notFound: 'Nessuno spazio di lavoro trovato',
            description: 'Le stanze sono un ottimo posto per discutere e lavorare con più persone. Per iniziare a collaborare, crea o unisciti a uno spazio di lavoro',
        },
        new: {
            newWorkspace: 'Nuovo spazio di lavoro',
            getTheExpensifyCardAndMore: 'Ottieni la Carta Expensify e altro ancora',
            confirmWorkspace: 'Conferma spazio di lavoro',
            myGroupWorkspace: ({workspaceNumber}: {workspaceNumber?: number}) => `Il mio spazio di lavoro di gruppo${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName: string, workspaceNumber?: number) => `Workspace di ${userName}${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
        },
        people: {
            genericFailureMessage: 'Si è verificato un errore durante la rimozione di un membro dallo spazio di lavoro, riprova per favore',
            approveOnlyRoleBlockedTitle: 'Impossibile modificare questo ruolo',
            approveOnlyRoleBlockedConfirm: 'Capito',
            approveOnlyRoleBlockedDescription: 'I membri con solo approvazione non possono creare spese in questo spazio di lavoro. Questi problemi devono essere risolti prima:',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: 'Hanno una carta assegnata in questo spazio di lavoro. Un amministratore dello spazio di lavoro o delle carte deve prima rimuoverla.',
                isRestrictedByDomainGroup:
                    'Questo spazio di lavoro è lo spazio di lavoro preferito per un gruppo di dominio di cui fanno parte. Un amministratore di dominio deve prima modificarlo.',
                isDefaultPolicy: 'Questo è il loro spazio di lavoro predefinito. Dovranno impostarne uno diverso prima che tu possa aggiornare il loro ruolo.',
            },
            removeMembersPrompt: ({memberName}: {memberName: string}) => ({
                one: `Sei sicuro di voler rimuovere ${memberName}?`,
                other: 'Sei sicuro di voler rimuovere questi membri?',
            }),
            removeMembersWarningPrompt: (memberName: string, ownerName: string) =>
                `${memberName} è un approvatore in questo spazio di lavoro. Quando smetti di condividere questo spazio di lavoro con loro, li sostituiremo nel flusso di approvazione con il proprietario dello spazio di lavoro, ${ownerName}`,
            removeMembersTitle: () => ({
                one: 'Rimuovi membro',
                other: 'Rimuovi membri',
            }),
            findMember: 'Trova membro',
            removeWorkspaceMemberButtonTitle: 'Rimuovi dallo spazio di lavoro',
            removeGroupMemberButtonTitle: 'Rimuovi dal gruppo',
            removeRoomMemberButtonTitle: 'Rimuovi dalla chat',
            removeMemberPrompt: (memberName: string) => `Sei sicuro di voler rimuovere ${memberName}?`,
            removeMemberTitle: 'Rimuovi membro',
            transferOwner: 'Trasferisci proprietario',
            makeMember: () => ({
                one: 'Rendi membro',
                other: 'Rendi membri',
            }),
            makeAdmin: () => ({
                one: 'Rendi amministratore dello spazio di lavoro',
                other: 'Rendi amministratori dello spazio di lavoro',
            }),
            makeGroupAdmin: () => ({
                one: 'Rendi amministratore',
                other: 'Rendi amministratori',
            }),
            makeAuditor: () => ({
                one: 'Rendi revisore',
                other: 'Crea revisori',
            }),
            makeGuest: () => ({
                one: 'Rendi ospite',
                other: 'Rendi ospiti',
            }),
            makePeopleAdmin: () => ({
                one: 'Rendi amministratore persone',
                other: 'Rendi amministratori persone',
            }),
            makePaymentsAdmin: () => ({
                one: 'Rendi amministratore pagamenti',
                other: 'Rendi amministratori pagamenti',
            }),
            selectAll: 'Seleziona tutto',
            error: {
                genericAdd: "Si è verificato un problema nell'aggiungere questo membro dello spazio di lavoro",
                cannotRemove: 'Non puoi rimuovere te stessə o il proprietario dello spazio di lavoro',
                genericRemove: 'Si è verificato un problema durante la rimozione di quel membro dello spazio di lavoro',
            },
            makeApproveOnly: () => ({
                one: 'Imposta come solo approvazione',
                other: 'Imposta come solo approvazione',
            }),
            addedWithPrimary: 'Alcuni membri sono stati aggiunti con i loro accessi principali.',
            invitedBySecondaryLogin: (secondaryLogin: string) => `Aggiunto dall’accesso secondario ${secondaryLogin}.`,
            workspaceMembersCount: (count: number) => `Totale membri dello spazio di lavoro: ${count}`,
            importMembers: 'Importa membri',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) =>
                `Se rimuovi ${approver} da questo workspace, lo sostituiremo nel flusso di approvazione con ${workspaceOwner}, il proprietario del workspace.`,
            removeMemberPromptPendingApproval: (memberName: string) =>
                `${memberName} ha note spese in sospeso da approvare. Chiedi loro di approvarle o di prendere il controllo delle loro note spese prima di rimuoverli dallo spazio di lavoro.`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) =>
                `Non puoi rimuovere ${memberName} da questo workspace. Imposta un nuovo rimborsatore in Flussi di lavoro > Effettua o tieni traccia dei pagamenti, quindi riprova.`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `Non puoi rimuovere ${memberName} da questo spazio di lavoro finché ha una Carta Expensify. Disattiva prima la sua carta in Spazio di lavoro > Carta Expensify, quindi riprova.`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Se rimuovi ${memberName} da questo spazio di lavoro, lo sostituiremo come esportatore preferito con ${workspaceOwner}, il proprietario dello spazio di lavoro.`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Se rimuovi ${memberName} da questo spazio di lavoro, lo sostituiremo come referente tecnico con ${workspaceOwner}, il proprietario dello spazio di lavoro.`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) =>
                `${memberName} ha un rapporto in sospeso su cui deve intervenire. Chiedi loro di completare l’azione richiesta prima di rimuoverlə dallo spazio di lavoro.`,
            allMembers: 'Tutti i membri',
            admins: 'Amministratori dello spazio di lavoro',
            approvers: 'Approvatori',
            auditors: 'Revisori',
            approveOnly: 'Solo approvazione',
            guests: 'Ospiti',
            editors: 'Editori',
            emptyRoleFilter: {title: 'Nessun membro corrisponde a questo filtro', subtitle: 'Invita un membro o modifica il filtro qui sopra.'},
            configureHRSync: (providerName: string) => `Configura la sincronizzazione di ${providerName}.`,
            syncWithHR: (providerName: string) => `Sincronizza con ${providerName}`,
            makeCardAdmin: () => ({one: 'Rendi amministratore carta', other: 'Rendi amministratori carta'}),
            cardAdmins: 'Amministratori carta',
            peopleAdmins: 'Amministratori persone',
            paymentsAdmins: 'Amministratori pagamenti',
            members: 'Membri',
            workArrangement: 'Modalità di lavoro',
            officeBased: 'In ufficio',
            noRegularWorkspace: 'Remoto o mobile',
            workArrangementPage: {
                title: 'Modalità di lavoro',
                optionOfficeBasedHelp: 'Il membro si reca in ufficio per il tragitto casa-lavoro. I tragitti ordinari casa-lavoro sono esclusi dal rimborso.',
                optionNoRegularWorkspaceHelp:
                    'Il membro lavora da casa o si sposta tra diverse sedi senza un ufficio fisso, quindi le regole relative al tragitto casa-lavoro non si applicano.',
                futureOnlyNote: 'Le modifiche si applicano solo ai calcoli chilometrici futuri. Le spese chilometriche esistenti non vengono ricalcolate.',
            },
            officeLocation: 'Sede ufficio',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name} (${address})`,
            categoryVisibility: 'Visibilità categoria',
            allCategories: 'Tutte le categorie',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 categoria',
                other: `${count} categorie`,
            }),
            categoryVisibilityRequiredModal: {title: 'I membri devono avere almeno una categoria', description: 'Seleziona almeno una categoria che questo membro può usare.'},
            changeOfficeLocation: 'Cambia sede dell’ufficio',
            changeWorkArrangement: 'Modifica modalità di lavoro',
            editCategoryVisibility: 'Modifica visibilità categoria',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `Imposta ${categoryCount} per ${memberCount}. Questo sostituisce le categorie attualmente visibili.`,
            changeRole: 'Cambia ruolo',
            newRolesBanner: {
                title: 'Nuovi ruoli disponibili',
                subtitle: '<label-text>Dai ai membri solo l’accesso di cui hanno bisogno con i nuovi ruoli <strong>Solo approvazione</strong> e <strong>Ospite</strong>.</label-text>',
            },
        },
        card: {
            getStartedIssuing: 'Inizia emettendo la tua prima carta virtuale o fisica.',
            issueCard: 'Emetti carta',
            chooseRule: 'Scegli una regola',
            issueNewCard: {
                whoNeedsCard: 'Chi ha bisogno di una carta?',
                inviteNewMember: 'Invita nuovo membro',
                findMember: 'Trova membro',
                chooseCardType: 'Scegli un tipo di carta',
                physicalCard: 'Carta fisica',
                physicalCardDescription: 'Ottimo per chi spende spesso',
                virtualCard: 'Carta virtuale',
                virtualCardDescription: 'Immediato e flessibile',
                chooseLimitType: 'Scegli un tipo di limite',
                smartLimit: 'Limite intelligente',
                smartLimitDescription: 'Spendi fino a un certo importo prima di richiedere l’approvazione',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>Spendi fino a un certo importo prima di richiedere l’approvazione. ${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">Abilita le approvazioni</a>` : 'Abilita le approvazioni'} per selezionare questa opzione.</muted-text-label>`,
                monthly: 'Mensile',
                monthlyDescription: 'Spendi fino a un certo importo al mese',
                fixedAmount: 'Importo fisso',
                fixedAmountDescription: 'Spendi fino a un certo importo una volta',
                setLimit: 'Imposta un limite',
                cardLimitError: 'Inserisci un importo inferiore a 21.474.836 $',
                giveItName: 'Dagli un nome',
                giveItNameInstruction: 'Rendila abbastanza unica da poterla distinguere dalle altre carte. Casi d’uso specifici sono ancora meglio!',
                cardName: 'Nome della carta',
                letsDoubleCheck: 'Controlliamo che sia tutto a posto.',
                willBeReadyToUse: 'Questa carta sarà pronta all’uso immediatamente.',
                willBeReadyToShip: 'Questa carta sarà pronta per la spedizione immediatamente.',
                cardholder: 'Titolare della carta',
                cardholderName: 'Nome del titolare della carta',
                cardholderContact: 'Contatto del titolare della carta',
                cardType: 'Tipo di carta',
                limit: 'Limite',
                limitType: 'Tipo di limite',
                disabledApprovalForSmartLimitError: 'Abilita le approvazioni in <strong>Flussi di lavoro > Aggiungi approvazioni</strong> prima di configurare i limiti intelligenti',
                singleUse: 'Monouso',
                singleUseDescription: 'Scade dopo una transazione',
                validFrom: 'Valido dal',
                startDate: 'Data di inizio',
                endDate: 'Data di fine',
                noExpirationHint: 'Una carta senza data di scadenza non scadrà',
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `Valido dal ${startDate} al ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} al ${endDate}`,
                combineWithExpiration: 'Combina con le opzioni di scadenza per un controllo aggiuntivo delle spese',
                enterValidDate: 'Inserisci una data valida',
                expirationDate: 'Data di scadenza',
                limitAmount: 'Importo del limite',
                setCardRules: 'Imposta regole carta',
                addSpendRule: 'Aggiungi regola di spesa',
                addExpirationDate: 'Aggiungi data di scadenza',
                addExpirationDateDescription: 'Se non viene impostata una data specifica, la carta scadrà in base alla data di scadenza già presente sulla carta',
                amount: 'Importo',
                copyExisting: 'Copia esistente',
                createNew: 'Crea nuovo',
                spendRulesEmptyStateTitle: 'Nessuna regola tra cui scegliere',
                spendRulesEmptyStateSubtitle: 'Ancuna nessuna regola. Puoi crearne una dalla schermata precedente.',
                enterShippingAddress: 'Inserisci l’indirizzo di spedizione',
                shippingAddressDescription: 'Dicci dove dobbiamo inviare la nuova carta.',
                promptCardholder: 'Richiedi al titolare della carta',
                promptCardholderDescription: 'Al titolare della carta verrà chiesto di inserire o confermare il proprio indirizzo di spedizione.',
                enterAddress: "Inserisci l'indirizzo",
                enterAddressDescription: 'Inserisci un indirizzo di spedizione per la carta (ad esempio l’indirizzo di casa del titolare della carta o un indirizzo dell’ufficio).',
                shippingAddress: 'Indirizzo di spedizione',
                enterPhoneNumber: 'Inserisci il numero di telefono',
                phoneNumberDescription: 'Il titolare della carta non ha ancora un numero di telefono e ne abbiamo bisogno per spedire la carta.',
            },
            deactivateCardModal: {
                deactivate: 'Disattiva',
                deactivateCard: 'Disattiva carta',
                deactivateConfirmation: 'La disattivazione di questa carta rifiuterà tutte le transazioni future e non può essere annullata.',
            },
            searchRules: 'Trova regola di spesa',
        },
        accounting: {
            settings: 'impostazioni',
            title: 'Connessioni',
            qbo: 'QuickBooks Online',
            intuitEnterpriseSuite: 'Intuit Enterprise Suite',
            qbd: 'QuickBooks Desktop',
            xero: 'Xero',
            netsuite: 'NetSuite',
            intacct: 'Sage Intacct',
            rillet: 'Rillet',
            dualEntry: 'DualEntry',
            sap: 'SAP',
            oracle: 'Oracle',
            microsoftDynamics: 'Microsoft Dynamics',
            connectionName: (connectionName: AllConnectionName) => {
                switch (connectionName) {
                    case CONST.POLICY.CONNECTIONS.NAME.QBO:
                        return 'QuickBooks Online';
                    case CONST.POLICY.CONNECTIONS.NAME.XERO:
                        return 'Xero';
                    case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
                        return 'NetSuite';
                    case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
                        return 'Sage Intacct';
                    case CONST.POLICY.CONNECTIONS.NAME.RILLET:
                        return 'Rillet';
                    case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY:
                        return 'DualEntry';
                    case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE:
                        return 'Campfire';
                    case CONST.POLICY.CONNECTIONS.NAME.DIGITS:
                        return 'Digits';
                    case CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS:
                        return 'Zoho Books';
                    case CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL:
                        return 'Dynamics 365 Business Central';
                    case CONST.POLICY.CONNECTIONS.NAME.ODOO:
                        return 'Odoo';
                    case CONST.POLICY.CONNECTIONS.NAME.COUNT:
                        return 'COUNT';
                    default: {
                        return '';
                    }
                }
            },
            errorODIntegration: (oldDotPolicyConnectionsURL: string) =>
                `Si è verificato un errore con una connessione configurata in Expensify Classic. [Vai a Expensify Classic per risolvere questo problema.](${oldDotPolicyConnectionsURL})`,
            goToODToSettings: 'Vai a Expensify Classic per gestire le tue impostazioni.',
            integrationWaitlist: {
                comingSoon: 'Presto in arrivo',
                joinWaitlist: 'Unisciti alla lista d’attesa',
                onWaitlist: 'Sei in lista d’attesa',
                onWaitlistButton: 'In lista d’attesa',
                onTheList: 'Sei in lista!',
                waitlistDescription: 'Concierge ti invierà un messaggio per farti sapere quando questa integrazione sarà pronta e come collegarla.',
            },
            setup: 'Connetti',
            connectToSandbox: 'Connetti alla sandbox',
            lastSync: (relativeDate: string) => `Ultima sincronizzazione ${relativeDate}`,
            notSync: 'Non sincronizzato',
            import: 'Importa',
            export: 'Esporta',
            advanced: 'Avanzate',
            other: 'Altro',
            syncNow: 'Sincronizza ora',
            disconnect: 'Disconnetti',
            reinstall: 'Reinstalla connettore',
            disconnectTitle: (connectionName = 'integrazione') => `Disconnetti ${connectionName}`,
            syncError: (connectionName) => `Impossibile connettersi a ${connectionName}`,
            accounts: 'Piano dei conti',
            taxes: 'Tasse',
            imported: 'Importato',
            notImported: 'Non importato',
            importAsCategory: 'Importato come categorie',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: 'Importato',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: 'Importato come tag',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: 'Importato',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: 'Non importato',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: 'Non importato',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: 'Importato come campi del report',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'Impostazione predefinita dipendente NetSuite',
            },
            disconnectPrompt: (connectionName = 'questa integrazione') => `Sei sicuro di voler disconnettere ${connectionName}?`,
            enterCredentials: 'Inserisci le tue credenziali',
            reconnect: 'Riconnetti',
            updateCredentials: 'Aggiorna credenziali',
            claimOffer: {
                xero: {
                    headline: 'Ottieni Xero gratis per 6 mesi!',
                    description: '<muted-text><centered-text>Nuovo su Xero? I clienti Expensify ricevono 6 mesi gratis. Richiedi la tua offerta qui sotto.</centered-text></muted-text>',
                    connectButton: 'Connetti a Xero',
                },
                uber: {
                    headerTitle: 'Uber for Business',
                    headline: 'Ottieni il 5% di sconto sulle corse Uber',
                    description: `<muted-text><centered-text>Attiva Uber for Business tramite Expensify e risparmia il 5% su tutte le corse di lavoro fino a giugno. <a href="${CONST.UBER_TERMS_LINK}">Si applicano i termini.</a></centered-text></muted-text>`,
                    connectButton: 'Connetti Uber for Business',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return 'Importazione clienti';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return 'Importazione dipendenti';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return 'Importazione conti';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return 'Importazione delle classi';
                        case 'quickbooksOnlineImportLocations':
                            return 'Importazione delle sedi';
                        case 'quickbooksOnlineImportProcessing':
                            return 'Elaborazione dei dati importati';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return 'Sincronizzazione dei report rimborsati e dei pagamenti delle fatture';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return 'Importazione dei codici fiscali';
                        case 'quickbooksOnlineCheckConnection':
                            return `Verifica della connessione ${integrationName}`;
                        case 'quickbooksOnlineImportMain':
                            return `Importazione dei dati ${integrationName}`;
                        case 'startingImportXero':
                            return 'Importazione dati Xero';
                        case 'startingImportQBO':
                            return `Importazione dei dati ${integrationName}`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return 'Importazione dei dati di QuickBooks Desktop';
                        case 'quickbooksDesktopImportTitle':
                            return "Titolo dell'importazione";
                        case 'quickbooksDesktopImportApproveCertificate':
                            return 'Importazione del certificato di approvazione';
                        case 'quickbooksDesktopImportDimensions':
                            return 'Importazione dimensioni';
                        case 'quickbooksDesktopImportSavePolicy':
                            return 'Importazione della politica di salvataggio';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return 'Sincronizzazione dei dati con QuickBooks ancora in corso... Assicurati che il Web Connector sia in esecuzione';
                        case 'quickbooksOnlineSyncTitle':
                            return `Sincronizzazione dei dati di ${integrationName}`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return 'Caricamento dei dati';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return 'Aggiornamento categorie';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return 'Aggiornamento clienti/progetti';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return 'Aggiornamento elenco persone';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return 'Aggiornamento dei campi del report';
                        case 'jobDone':
                            return 'In attesa del caricamento dei dati importati';
                        case 'xeroSyncImportChartOfAccounts':
                            return 'Sincronizzazione piano dei conti';
                        case 'xeroSyncImportCategories':
                            return 'Sincronizzazione categorie';
                        case 'xeroSyncImportCustomers':
                            return 'Sincronizzazione clienti';
                        case 'xeroSyncXeroReimbursedReports':
                            return 'Contrassegnare i report di Expensify come rimborsati';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return 'Contrassegnare le fatture e le note di credito Xero come pagate';
                        case 'xeroSyncImportTrackingCategories':
                            return 'Sincronizzazione delle categorie di tracciamento';
                        case 'xeroSyncImportBankAccounts':
                            return 'Sincronizzazione dei conti bancari';
                        case 'xeroSyncImportTaxRates':
                            return 'Sincronizzazione delle aliquote fiscali';
                        case 'xeroCheckConnection':
                            return 'Verifica della connessione a Xero';
                        case 'xeroSyncTitle':
                            return 'Sincronizzazione dei dati Xero';
                        case 'netSuiteSyncConnection':
                            return 'Inizializzazione della connessione a NetSuite';
                        case 'netSuiteSyncCustomers':
                            return 'Importazione clienti';
                        case 'netSuiteSyncInitData':
                            return 'Recupero dei dati da NetSuite';
                        case 'netSuiteSyncImportTaxes':
                            return 'Importazione delle imposte';
                        case 'netSuiteSyncImportItems':
                            return 'Importazione articoli';
                        case 'netSuiteSyncData':
                            return 'Importazione dei dati in Expensify';
                        case 'netSuiteSyncAccounts':
                            return 'Sincronizzazione degli account';
                        case 'netSuiteSyncCurrencies':
                            return 'Sincronizzazione valute';
                        case 'netSuiteSyncCategories':
                            return 'Sincronizzazione categorie';
                        case 'netSuiteSyncReportFields':
                            return 'Importazione dei dati come campi del report Expensify';
                        case 'netSuiteSyncTags':
                            return 'Importazione dei dati come tag di Expensify';
                        case 'netSuiteSyncUpdateConnectionData':
                            return 'Aggiornamento delle informazioni di connessione';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return 'Contrassegnare i report di Expensify come rimborsati';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return 'Contrassegnare le fatture e le note di addebito NetSuite come pagate';
                        case 'netSuiteImportVendorsTitle':
                            return 'Importazione fornitori';
                        case 'netSuiteImportCustomListsTitle':
                            return 'Importazione di elenchi personalizzati';
                        case 'netSuiteSyncImportCustomLists':
                            return 'Importazione di elenchi personalizzati';
                        case 'netSuiteSyncImportSubsidiaries':
                            return 'Importazione controllate';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return 'Importazione fornitori';
                        case 'intacctCheckConnection':
                            return 'Verifica della connessione a Sage Intacct';
                        case 'intacctImportDimensions':
                            return 'Importazione delle dimensioni Sage Intacct';
                        case 'intacctImportTitle':
                            return 'Importazione dei dati Sage Intacct';
                        case 'financialForceSyncTitle':
                            return 'Sincronizzazione dei dati Certinia';
                        case 'financialForceSyncStep':
                            return 'Sincronizzazione della connessione Certinia';
                        case 'financialForceSyncCategories':
                            return 'Importazione categorie';
                        case 'financialForceSyncTags':
                            return 'Importazione tag';
                        case 'financialForceSyncVendors':
                            return 'Importazione fornitori';
                        case 'financialForceSyncContacts':
                            return 'Importazione contatti';
                        case 'financialForceSyncCompanies':
                            return 'Importazione aziende';
                        case 'financialForceSyncUsers':
                            return 'Importazione utenti';
                        case 'financialForceSyncDimensions':
                            return 'Importazione dimensioni';
                        case 'financialForceMarkAsReimbursed':
                            return 'Contrassegnare i report come rimborsati';
                        case 'rilletSyncTitle':
                            return 'Sincronizzazione dei dati Rillet';
                        case 'rilletSyncConnection':
                            return 'Inizializzazione della connessione a Rillet';
                        case 'rilletSyncImportData':
                            return 'Caricamento dei dati';
                        case 'dualEntrySyncTitle':
                            return 'Sincronizzazione dei dati DualEntry';
                        case 'dualEntrySyncConnection':
                            return 'Inizializzazione della connessione a DualEntry';
                        case 'dualEntrySyncImportData':
                            return 'Caricamento dei dati';
                        case 'dualEntrySyncPayments':
                            return 'Sincronizzazione dei pagamenti ai fornitori';
                        case 'dualEntrySyncCardSettlements':
                            return 'Sincronizzazione delle chiusure carta';
                        case 'dualEntrySyncTravelSettlements':
                            return 'Sincronizzazione dei conguagli di viaggio';
                        case 'campfireSyncTitle':
                            return 'Sincronizzazione dei dati Campfire';
                        case 'campfireSyncConnection':
                            return 'Inizializzazione della connessione a Campfire';
                        case 'zohoBooksSyncTitle':
                            return 'Sincronizzazione dei dati Zoho Books';
                        case 'zohoBooksSyncConnection':
                            return 'Inizializzazione della connessione a Zoho Books';
                        case 'odooSyncSubsidiaries':
                            return 'Sincronizzazione aziende';
                        case 'odooSyncAccounts':
                            return 'Sincronizzazione piano dei conti';
                        case 'odooSyncAnalyticPlans':
                            return 'Sincronizzazione dei piani di analisi';
                        case 'odooSyncTaxRates':
                            return 'Sincronizzazione delle aliquote fiscali';
                        case 'odooSyncVendors':
                            return 'Sincronizzazione fornitori';
                        case 'odooSyncConnection':
                            return 'Inizializzazione della connessione a Odoo';
                        case 'countSyncTitle':
                            return 'Sincronizzazione dei dati COUNT';
                        case 'countSyncConnection':
                            return 'Inizializzazione della connessione a COUNT';
                        case 'countSyncImportData':
                            return 'Caricamento dei dati';
                        case 'countSyncPayments':
                            return 'Sincronizzazione pagamenti fornitori';
                        case 'campfireSyncImportData':
                            return 'Caricamento dei dati';
                        case 'campfireSyncPayments':
                            return 'Sincronizzazione dei pagamenti ai fornitori';
                        case 'campfireSyncCardSettlements':
                            return 'Sincronizzazione delle chiusure carta';
                        case 'campfireSyncTravelSettlements':
                            return 'Sincronizzazione dei conguagli di viaggio';
                        case 'digitsSyncTitle':
                            return 'Sincronizzazione dei dati Digits';
                        case 'digitsSyncConnection':
                            return 'Inizializzazione della connessione a Digits';
                        case 'digitsSyncImportData':
                            return 'Caricamento dei dati';
                        case 'digitsSyncPayments':
                            return 'Sincronizzazione dei pagamenti ai fornitori';
                        case 'digitsSyncCardSettlements':
                            return 'Sincronizzazione delle chiusure carta';
                        case 'digitsSyncTravelSettlements':
                            return 'Sincronizzazione dei conguagli di viaggio';
                        case 'businessCentralSyncTitle':
                            return 'Sincronizzazione dei dati Dynamics 365 Business Central';
                        case 'businessCentralSyncConnection':
                            return 'Inizializzazione della connessione a Dynamics 365 Business Central';
                        case 'businessCentralSyncImportData':
                            return 'Caricamento dei dati';
                        default: {
                            return `Traduzione mancante per fase: ${stage}`;
                        }
                    }
                },
            },
            preferredExporter: 'Esportatore preferito',
            exportPreferredExporterNote: 'L’esportatore preferito può essere qualsiasi amministratore dello spazio di lavoro.',
            exportPreferredExporterSubNote: 'Una volta impostato, l’esportatore preferito vedrà nel proprio account i report da esportare.',
            exportAs: 'Esporta come',
            exportOutOfPocket: 'Esporta le spese anticipate come',
            exportCompanyCard: 'Esporta le spese con carta aziendale come',
            exportDate: 'Data di esportazione',
            defaultVendor: 'Fornitore predefinito',
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName
                    ? `Le spese che non vengono abbinate automaticamente verranno associate per impostazione predefinita a questo fornitore.`
                    : `Le spese che non vengono abbinate automaticamente avranno questo fornitore predefinito. In caso contrario, verranno esportate come ${fallbackVendorName}.`,
            defaultVendorSelectHeader: `Scegli un fornitore predefinito per le spese che non vengono abbinate automaticamente.`,
            defaultAccount: 'Conto predefinito',
            autoSync: 'Sincronizzazione automatica',
            autoSyncDescription: 'Sincronizza automaticamente NetSuite ed Expensify ogni giorno. Esporta i report finalizzati in tempo reale',
            reimbursedReports: 'Sincronizza i report rimborsati',
            cardReconciliation: 'Riconciliazione carta',
            reconciliationAccount: 'Conto di riconciliazione',
            continuousReconciliation: 'Riconciliazione continua',
            saveHoursOnReconciliation:
                'Risparmia ore di riconciliazione a ogni periodo contabile lasciando che Expensify riconcili in modo continuo gli estratti conto e i regolamenti della Carta Expensify per tuo conto.',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink: string, connectionName: string) =>
                `<muted-text-label>Per abilitare la Riconciliazione continua, abilita la <a href="${accountingAdvancedSettingsLink}">sincronizzazione automatica</a> per ${connectionName}.</muted-text-label>`,
            chooseReconciliationAccount: {
                chooseBankAccount: 'Scegli il conto bancario con cui verranno riconciliati i pagamenti della tua Carta Expensify.',
                settlementAccountReconciliation: (settlementAccountUrl: string, lastFourPAN: string) =>
                    `Assicurati che questo conto corrisponda al tuo <a href="${settlementAccountUrl}">conto di regolamento della Carta Expensify</a> (con finale ${lastFourPAN}) affinché la Riconciliazione continua funzioni correttamente.`,
                chooseTravelBillingBankAccount: 'Scegli il conto bancario su cui verranno riconciliate le tue pagine di fatturazione di viaggio consolidate.',
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) =>
                    `Assicurati che questo conto corrisponda al conto di regolamento della tua Consolidated Travel Billing (che termina con ${lastFourPAN}) affinché il Riconcilio Continuo funzioni correttamente.`,
            },
            syncTravelBillingSettlements: 'Sincronizza i regolamenti di fatturazione viaggio consolidata',
            syncTravelBillingSettlementsNoAccountTooltip: 'Per sbloccare, imposta un conto per le tue esportazioni.',
            syncTravelBillingSettlementsNoAutoSyncTooltip: 'Per sbloccare, abilita la sincronizzazione automatica.',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            continuousReconciliationFeedSelection:
                '<muted-text-label>La Riconciliazione continua è configurata per ogni flusso di carte. Seleziona un flusso per cambiare quello che stai configurando.</muted-text-label>',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
            qboConnectionExpiring: ({date}: {date: string}) => `La tua connessione a QuickBooks Online scade il ${date}.`,
            qboConnectionExpired: ({date}: {date: string}) => `La tua connessione a QuickBooks Online è scaduta il ${date}.`,
            netSuiteOAuthMigrationRequired: 'Aggiorna la tua connessione NetSuite a OAuth 2.0 entro febbraio 2027.',
            netSuiteOAuthMigrationRequiredUrgent: 'La tua connessione NetSuite richiede un aggiornamento immediato a OAuth 2.0.',
            netSuiteOAuthUpgradeNow: 'Aggiorna ora',
            connectPage: {
                title: (integrationName: string) => `Connetti a ${integrationName}`,
                importChartOfAccounts: 'Importa piano dei conti',
                importCodingFields: 'Importa campi di codifica',
                exportApprovedExpenses: 'Esporta le spese approvate',
                exportPaymentsAndSettlements: 'Esporta pagamenti e liquidazioni',
            },
        },
        export: {
            notReadyHeading: 'Non pronto per l’esportazione',
            notReadyDescription: 'I report spesa in bozza o in sospeso non possono essere esportati nel sistema contabile. Approva o rimborsa queste spese prima di esportarle.',
        },
        invoices: {
            sendInvoice: 'Invia fattura',
            sendFrom: 'Invia da',
            invoicingDetails: 'Dettagli di fatturazione',
            invoicingDetailsDescription: 'Queste informazioni appariranno sulle tue fatture.',
            companyName: 'Nome azienda',
            companyWebsite: 'Sito web aziendale',
            paymentMethods: {
                personal: 'Personale',
                business: 'Business',
                chooseInvoiceMethod: 'Scegli un metodo di pagamento qui sotto:',
                payingAsIndividual: 'Pagamento come individuo',
                payingAsBusiness: 'Pagamento come azienda',
            },
            invoiceBalance: 'Saldo della fattura',
            invoiceBalanceSubtitle: 'Questo è il tuo saldo attuale derivante dall’incasso delle fatture. Verrà trasferito automaticamente sul tuo conto bancario se ne hai aggiunto uno.',
            bankAccountsSubtitle: 'Aggiungi un conto bancario per effettuare e ricevere pagamenti di fatture.',
        },
        invite: {
            member: 'Invita membro',
            members: 'Invita membri',
            invitePeople: 'Invita nuovi membri',
            genericFailureMessage: 'Si è verificato un errore durante l’invito del membro allo spazio di lavoro. Riprova.',
            pleaseEnterValidLogin: `Assicurati che l'email o il numero di telefono siano validi (ad es. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
            user: 'utente',
            users: 'utenti',
            invited: 'invitato',
            removed: 'rimosso',
            to: 'a',
            from: 'da',
        },
        inviteMessage: {
            confirmDetails: 'Conferma i dettagli',
            inviteMessagePrompt: 'Rendi il tuo invito ancora più speciale aggiungendo un messaggio qui sotto!',
            personalMessagePrompt: 'Messaggio',
            genericFailureMessage: 'Si è verificato un errore durante l’invito del membro allo spazio di lavoro. Riprova.',
            inviteNoMembersError: 'Seleziona almeno un membro da invitare',
            joinRequest: ({user, workspaceName}: {user: string; workspaceName: string}) => `${user} ha richiesto di unirsi a ${workspaceName}`,
        },
        distanceRates: {
            oopsNotSoFast: 'Ops! Non così in fretta...',
            workspaceNeeds: 'Uno spazio di lavoro necessita di almeno una tariffa distanza abilitata.',
            requireMapOrGPSDescription: 'L’inserimento manuale e tramite contachilometri sarà disabilitato.',
            requireMapOrGPSLockedByCommuterExclusions:
                'La funzione Escludi spostamenti casa-lavoro richiede i dati del percorso, quindi mentre è attiva è sempre necessaria la distanza dalla mappa o dal GPS. Per modificare questa impostazione, imposta Escludi spostamenti casa-lavoro su "Non escludere spostamenti casa-lavoro".',
            commuterExclusions: {
                title: 'Escludi spostamenti casa-lavoro',
                summaryDisabled: 'Nessuna esclusione per il tragitto',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `Escludi ${distance} ${unit} per rimborso`,
                optionDisabledTitle: 'Non escludere il tragitto per il lavoro',
                optionDisabledHelp: 'Nessun tragitto casa-lavoro viene rimosso dalle richieste.',
                optionFixedDistanceTitle: 'Rimuovi distanza fissa',
                optionFixedDistanceHelp: 'Sottrae la stessa distanza da ogni richiesta.',
                distanceLabel: 'Distanza',
                summaryHomeAndOffice: 'Usa gli indirizzi di casa e ufficio',
                optionHomeAndOfficeTitle: 'Escludi tragitto abituale',
                optionHomeAndOfficeHelp: 'Sottrae il tragitto casa-lavoro abituale di ogni membro in base alla sua casa, alla modalità di lavoro e all’ufficio.',
                workspaceAddressRequired: {
                    title: 'Non così in fretta...',
                    promptStart: 'Non puoi abilitare l’impostazione di calcolo per casa e ufficio finché non aggiungi prima una sede dell’ufficio in',
                    linkText: 'Panoramica',
                    promptEnd: '.',
                    cta: 'Ricevuto',
                },
                errors: {
                    distanceMustBePositive: 'La distanza deve essere un numero intero positivo.',
                    invalidAddress: 'Inserisci un indirizzo valido',
                    distanceTooLarge: 'La distanza è troppo grande.',
                },
                workArrangement: {
                    title: 'Impostazione di lavoro predefinita',
                    officeBasedTitle: 'In ufficio',
                    officeBasedHelp: 'Il membro si reca in ufficio per il tragitto casa-lavoro. I normali spostamenti casa-lavoro sono esclusi dal rimborso.',
                    noRegularWorkplaceTitle: 'In remoto o da mobile',
                    noRegularWorkplaceHelp: 'La persona lavora da casa o si sposta tra diverse sedi senza un ufficio fisso, quindi le regole sul pendolarismo non si applicano.',
                    startingPrompt: {
                        title: 'Imposta un tipico accordo di lavoro',
                        prompt: 'Scegli la disposizione che si applica alla maggior parte dei membri attuali. Potrai aggiornare i membri singolarmente o in blocco in un secondo momento.',
                        officeBasedHelp: 'La maggior parte dei membri si reca in ufficio. I tragitti ordinari casa-lavoro sono esclusi.',
                        noRegularWorkplaceHelp: 'La maggior parte dei membri lavora da remoto, quindi di solito le esclusioni casa-lavoro non si applicano.',
                        confirm: 'Applica',
                    },
                },
            },
            distance: 'Distanza',
            centrallyManage: 'Gestisci centralmente le tariffe, monitora in miglia o chilometri e imposta una categoria predefinita.',
            emptyRates: {title: 'Ancuna nessuna tariffa distanza', subtitle: 'Aggiungi una tariffa per rimborsare il chilometraggio a tariffe personalizzate.'},
            rate: 'Valuta',
            addRate: 'Aggiungi tariffa',
            findRate: 'Trova tariffa',
            trackTax: 'Tieni traccia delle imposte',
            deleteRates: () => ({
                one: 'Elimina tariffa',
                other: 'Elimina tariffe',
            }),
            enableRates: () => ({
                one: 'Abilita tariffa',
                other: 'Abilita tariffe',
            }),
            disableRates: () => ({
                one: 'Disattiva tariffa',
                other: 'Disattiva tariffe',
            }),
            enableRate: 'Abilita tariffa',
            status: 'Stato',
            statusActive: 'Attivo',
            statusFuture: 'Futuro',
            statusExpired: 'Scaduto',
            statusInactive: 'Inattivo',
            unit: 'Unit',
            ukFuelRateTaxError: 'Aggiungi un’aliquota del 20% per monitorare le imposte sulle tariffe carburante consigliate del Regno Unito.',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) =>
                `Aggiungi un’aliquota del 20% in ${integrationName} per monitorare le imposte sulle tariffe carburante consigliate del Regno Unito.`,
            taxFeatureNotEnabledMessage:
                '<muted-text>Per usare questa funzione devi abilitare le imposte nello spazio di lavoro. Vai su <a href="#">Altre funzionalità</a> per effettuare questa modifica.</muted-text>',
            deleteDistanceRate: 'Elimina tariffa chilometrica',
            areYouSureDelete: () => ({
                one: 'Sei sicuro di voler eliminare questa tariffa?',
                other: 'Sei sicuro di voler eliminare queste tariffe?',
            }),
            errors: {
                rateNameRequired: 'Il nome della tariffa è obbligatorio',
                existingRateName: 'Esiste già una tariffa distanza con questo nome',
                nameRequired: 'Il nome è obbligatorio.',
                startDateMustBeBeforeEndDate: 'La data di inizio deve essere precedente alla data di fine',
                amountRequired: "L'importo è obbligatorio.",
                taxReclaimableRequired: 'È obbligatorio indicare l’importo su cui l’imposta è recuperabile.',
                taxReclaimableMoreThanRate: (rate: string) => `L’imposta recuperabile non può essere superiore alla tariffa (${rate}).`,
            },
            amountPerUnit: (unit: string) => `Importo per ${unit}`,
            startDate: 'Data di inizio',
            endDate: 'Data di fine',
            autoGeneratedRateTooltip: 'Questa tariffa è generata automaticamente.',
            taxReclaimableOnAmount: (amount: string) => `Imposta rimborsabile su ${amount}`,
            automaticRates: 'Tariffe automatiche',
            autoUpdateGovernmentRate: 'Aggiorna automaticamente le aliquote governative',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) =>
                `Crea automaticamente nuove aliquote quando ${countryPhrase} pubblica nuove linee guida. Non modifica le aliquote esistenti.`,
            governmentRateCountries: {
                US: 'gli Stati Uniti',
                CA: 'Canada',
                GB: 'Gran Bretagna',
                AU: 'Australia',
                AT: "l'Austria",
                BE: 'il Belgio',
                FI: 'la Finlandia',
                DE: 'la Germania',
                NL: 'i Paesi Bassi',
                PT: 'il Portogallo',
                ES: 'la Spagna',
                NO: 'Norvegia',
                SE: 'Svezia',
                ZA: 'Sudafrica',
                CH: 'la Svizzera',
                DK: 'la Danimarca',
                PL: 'la Polonia',
            },
            governmentRateCountryGeneric: 'il tuo paese',
            governmentRateSourceCountry: 'Paese di origine delle aliquote chilometriche',
            governmentRateCountrySelectionPrompt:
                'Per continuare a usare la funzione di aggiornamento automatico delle aliquote chilometriche governative, conferma quale paese vuoi usare in futuro.',
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `Attenzione! Cambiando la valuta dello spazio di lavoro in ${currency}, verranno utilizzate le aliquote chilometriche governative che ${countryPhrase} pubblica. Sei sicuro di voler procedere?`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>In base sulla valuta predefinita impostata in <a href="#">Workspace &gt; Panoramica</a></muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>Imposta in <a href="#">Tariffe distanza &gt; Impostazioni</a></muted-text-label>',
                whichCountry: 'Per quale paese è questa tariffa?',
                otherCountry: 'Altro paese',
                whatKindOfRate: 'Che tipo di tariffa?',
                government: 'Governo',
                custom: 'Personalizzato',
                matchesAuthority: (authority: string) => `Corrisponde a ${authority} e si aggiorna automaticamente quando cambia.`,
                alreadyHasGovernmentRate: 'Questo spazio di lavoro ha già una tariffa governativa.',
                governmentRateAuthorities: {
                    US: 'l’IRS',
                    CA: "l'ARC",
                    GB: 'HMRC',
                    AU: 'l’ATO',
                    NO: "l'aliquota statale",
                    SE: 'Skatteverket',
                    ZA: 'SARS',
                    CH: 'quanto stabilito dall’AFC',
                    DK: 'quanto stabilito da Skattestyrelsen',
                    PL: 'quanto stabilito dal Ministero delle Infrastrutture polacco',
                    AT: 'il BMF',
                    BE: 'FPS BOSA',
                    FI: 'True',
                    DE: 'il BMF',
                    NL: "l'agenzia delle entrate olandese",
                    PT: "l'AT",
                    ES: 'l’AEAT',
                },
                noGovernmentRateNotes: {
                    FR: 'Il barème francese varia in base ai cavalli fiscali e alla distanza annua, con una formula specifica oltre i 5.000 km.',
                    IT: 'Le tariffe ACI italiane vengono consultate in base a marca, modello e tipo di carburante.',
                    GR: 'La Grecia non ha una tariffa governativa per i datori di lavoro privati.',
                    BG: 'La Bulgaria rimborsa il carburante in base al consumo dell’auto, non a una tariffa per km.',
                    SK: 'La Slovacchia paga un importo fisso più il carburante, il che non rientra in un’unica tariffa per km.',
                    CZ: 'La Cechia paga un importo fisso più il carburante, il che non corrisponde a un’unica tariffa per km.',
                    HU: 'L’Ungheria paga un importo fisso più il carburante ai prezzi ufficiali mensili, il che non corrisponde a una singola tariffa per km.',
                    RO: 'La Romania rimborsa il carburante in base a una norma di consumo, non a una tariffa per km.',
                    SG: 'Singapore non ha una tariffa governativa. I datori di lavoro stabiliscono la propria.',
                    HK: 'Hong Kong non ha una tariffa governativa. I datori di lavoro stabiliscono la propria.',
                },
                noGovernmentRateForOtherCountry: 'Non esiste ancora una tariffa governativa per questo Paese.',
                noGovernmentRateForCountry: (country: string) => `Non esiste ancora una tariffa governativa per ${country}.`,
                unitPaidIn: (unit: string, currency: string) => `${unit}, pagato in ${currency}`,
                governmentRateNotes: {
                    AU: 'Esente da imposte fino a 5.000 km all’anno. Oltre tale soglia, il PAYG viene trattenuto sull’eccedenza',
                    AT: 'Esente da tasse fino a 30.000 km all’anno. Oltre questa soglia, l’indennità è tassabile',
                    NL: 'Un’unica tariffa copre ogni tipo di trasporto, inclusi bicicletta e camminata',
                    NO: 'Esente da tasse fino a 3,50 NOK per km. Il resto è salario imponibile',
                    DK: 'Esente da imposte fino a 20.000 km all’anno. Oltre, si applica un’aliquota esente più bassa',
                    PL: 'Il massimo per le auto con motore oltre 900 cm³. I motori più piccoli hanno un massimo più basso',
                },
                governmentRateIndexedQuarterly: (date: string) => `Indicizzato ogni trimestre. Questo è il tasso dal ${date}`,
                governmentRatePerSwedishMil: (amount: string) => `Skatteverket pubblica per miglio svedese (10 km): ${amount} per miglio per un’auto`,
                tax: 'Imposta',
                reclaimVATOnFuel: 'Recupera l’IVA sul carburante',
                fuelType: 'Tipo di carburante',
                taxOnlyReclaimableOnFuel: 'L’imposta è rimborsabile solo sul carburante',
                savingTurnsOnTaxes: 'Il salvataggio attiva le imposte per questo workspace e aggiunge un’aliquota IVA standard (20%).',
                savingTurnsOffTrackTax: 'Il salvataggio disattiva Tieni traccia delle tasse per tutte le tariffe distanza in questo spazio di lavoro.',
                addTaxRateInIntegration: (integrationName: string) =>
                    `Aggiungi un’aliquota fiscale del 20% in ${integrationName} per recuperare l’IVA. La collegheremo automaticamente a queste tariffe.`,
                savingTurnsOnTaxesOnly: 'Salvando, attivi le imposte per questo spazio di lavoro.',
                savingAddsUKFuelVATTaxRate: 'Il salvataggio aggiunge un’aliquota IVA standard (20%).',
            },
        },
        editor: {
            descriptionInputLabel: 'Descrizione',
            nameInputLabel: 'Nome',
            typeInputLabel: 'Tipo',
            initialValueInputLabel: 'Valore iniziale',
            nameInputHelpText: 'Questo è il nome che vedrai sul tuo spazio di lavoro.',
            nameIsRequiredError: 'Dovrai dare un nome al tuo spazio di lavoro',
            currencyInputLabel: 'Valuta predefinita',
            currencyInputHelpText: 'Tutte le spese in questo workspace verranno convertite in questa valuta.',
            currencyInputDisabledText: (currency: string) => `La valuta predefinita non può essere modificata perché questo spazio di lavoro è collegato a un conto bancario in ${currency}.`,
            save: 'Salva',
            genericFailureMessage: 'Si è verificato un errore durante l’aggiornamento dello spazio di lavoro. Riprova.',
            avatarUploadFailureMessage: 'Si è verificato un errore durante il caricamento dell’avatar. Riprova.',
            addressContext: 'Per abilitare Expensify Travel è necessario un indirizzo dell’area di lavoro. Inserisci un indirizzo associato alla tua azienda.',
            policy: 'Politica di spesa',
            timezoneInputLabel: 'Fuso orario',
            timezoneInputHelpText: 'Il tuo fuso orario viene utilizzato per l’invio automatico dei report',
            timezoneErrorMessage: 'Impossibile modificare il fuso orario. Riprova o contatta l’assistenza.',
            directReimbursementCurrencyTitle: 'Valuta non disponibile con il rimborso diretto',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `Questo spazio di lavoro rimborsa i membri direttamente tramite Expensify, cosa non disponibile in ${currency}. Per usare ${currency}, vai su Flussi di lavoro e disattiva e riattiva Pagamenti, così i pagamenti vengono effettuati al di fuori di Expensify.`,
            goToWorkflows: 'Vai ai flussi di lavoro',
        },
        officeLocations: {
            title: 'Sedi degli uffici',
            subtitle: 'Aggiungi sedi dell’ufficio da assegnare ai membri per attività come il monitoraggio delle distanze.',
            addOfficeLocation: 'Aggiungi sede dell’ufficio',
            editOfficeLocation: 'Modifica sede ufficio',
            locationName: 'Nome località',
            locationNameHint: 'Scegli un nome abbreviato per la sede se stai aggiungendo più sedi di ufficio',
            defaultName: ({officeNumber}: {officeNumber: number}) => `Sede ${officeNumber}`,
            setAsPrimary: 'Imposta come principale',
            primary: 'Principale',
            deleteOfficeLocation: 'Eliminare la sede?',
            deleteOfficeLocationConfirmation: 'Vuoi davvero eliminare questa sede? I membri verranno riassegnati alla sede principale.',
            existingOfficeLocationError: 'Esiste già una sede con questo nome',
            setCompanyAddressAsPrimaryConfirmation: 'Impostare l’indirizzo dell’azienda come sede principale?',
        },
        bankAccount: {
            continueWithSetup: 'Continua configurazione',
            youAreAlmostDone: 'Hai quasi finito di configurare il tuo conto bancario, che ti permetterà di emettere carte aziendali, rimborsare spese, incassare fatture e pagare bollette.',
            streamlinePayments: 'Rendi i pagamenti più efficienti',
            connectBankAccountNote: 'Nota: i conti bancari personali non possono essere utilizzati per i pagamenti negli spazi di lavoro.',
            oneMoreThing: 'Un’ultima cosa!',
            allSet: 'Tutto pronto!',
            accountDescriptionWithCards: 'Questo conto bancario verrà utilizzato per emettere carte aziendali, rimborsare le spese, riscuotere le fatture e pagare i conti.',
            letsFinishInChat: 'Finisciamo in chat!',
            finishInChat: 'Termina in chat',
            almostDone: 'Quasi fatto!',
            disconnectBankAccount: 'Disconnetti conto bancario',
            startOver: 'Ricomincia',
            updateDetails: 'Aggiorna dettagli',
            yesDisconnectMyBankAccount: 'Sì, disconnetti il mio conto bancario',
            yesStartOver: 'Sì, ricomincia',
            disconnectYourBankAccount: (bankName: string) =>
                `Disconnetti il conto bancario <strong>${bankName}</strong>. Tutte le transazioni in sospeso per questo conto verranno comunque completate.`,
            clearProgress: 'Ricominciando da capo verranno cancellati i progressi fatti finora.',
            areYouSure: 'Sei sicuro?',
            workspaceCurrency: 'Valuta workspace',
            updateCurrencyPrompt: 'Sembra che al momento l’area di lavoro sia impostata su una valuta diversa da USD. Fai clic sul pulsante qui sotto per aggiornare ora la valuta a USD.',
            updateToUSD: 'Aggiorna a USD',
            updateWorkspaceCurrency: 'Aggiorna la valuta dello spazio di lavoro',
            workspaceCurrencyNotSupported: 'Valuta dello spazio di lavoro non supportata',
            notAllowedToAddBankAccount: 'Il tuo spazio di lavoro è impostato su una valuta non supportata. Contatta un amministratore dello spazio di lavoro autorizzato a modificarla.',
            yourWorkspace: `La tua area di lavoro è impostata su una valuta non supportata. Visualizza l’<a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">elenco delle valute supportate</a>.`,
            chooseAnExisting: 'Scegli un conto bancario esistente per pagare le spese oppure aggiungine uno nuovo.',
            changeBankAccount: 'Cambia conto bancario',
            updateCurrencyForExpensifyCardTitle: 'Ottieni la Carta Expensify',
            euUkUpdateCurrencyForExpensifyCard: 'La Carta Expensify è disponibile in USD, GBP ed EUR. Aggiorna questo workspace a una valuta supportata oppure usa un altro workspace.',
        },
        changeOwner: {
            changeOwnerPageTitle: 'Trasferisci proprietario',
            addPaymentCardTitle: 'Inserisci la tua carta di pagamento per trasferire la proprietà',
            addPaymentCardButtonText: 'Accetta i termini e aggiungi la carta di pagamento',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>Leggi e accetta i <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">termini</a> e l’<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">informativa sulla privacy</a> per aggiungere la tua carta.</muted-text-micro>`,
            addPaymentCardPciCompliant: 'Conforme allo standard PCI-DSS',
            addPaymentCardBankLevelEncrypt: 'Crittografia di livello bancario',
            addPaymentCardRedundant: 'Infrastruttura ridondante',
            addPaymentCardLearnMore: `<muted-text>Scopri di più sulla nostra <a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">sicurezza</a>.</muted-text>`,
            amountOwedTitle: 'Saldo in sospeso',
            amountOwedButtonText: 'OK',
            amountOwedText: 'Questo account ha un saldo in sospeso da un mese precedente.\n\nVuoi azzerare il saldo e prendere in carico la fatturazione di questo workspace?',
            ownerOwesAmountTitle: 'Saldo in sospeso',
            ownerOwesAmountButtonText: 'Trasferisci saldo',
            ownerOwesAmountText: (email: string, amount: string) => `L'account proprietario di questo spazio di lavoro (${email}) ha un saldo in sospeso da un mese precedente.

Vuoi trasferire questo importo (${amount}) per assumerti la fatturazione di questo spazio di lavoro? La tua carta di pagamento verrà addebitata immediatamente.`,
            subscriptionTitle: 'Subentra all’abbonamento annuale',
            subscriptionButtonText: 'Trasferisci abbonamento',
            subscriptionText: (usersCount: number, finalCount: number) =>
                `Assumere il controllo di questo workspace unirà il suo abbonamento annuale con il tuo abbonamento attuale. Questo aumenterà la dimensione del tuo abbonamento di ${usersCount} membri, rendendo la nuova dimensione del tuo abbonamento ${finalCount}. Vuoi continuare?`,
            duplicateSubscriptionTitle: 'Avviso di abbonamento duplicato',
            duplicateSubscriptionButtonText: 'Continua',
            duplicateSubscriptionText: (
                email: string,
                workspaceName: string,
            ) => `Sembra che tu stia cercando di assumere la fatturazione per gli spazi di lavoro di ${email}, ma per farlo devi prima essere amministratore di tutti i loro spazi di lavoro.

Fai clic su "Continua" se vuoi assumere la fatturazione solo per lo spazio di lavoro ${workspaceName}.

Se vuoi assumere la fatturazione per l'intero abbonamento, chiedi loro di aggiungerti prima come amministratore a tutti i loro spazi di lavoro, prima di assumere la fatturazione.`,
            hasFailedSettlementsTitle: 'Impossibile trasferire la proprietà',
            hasFailedSettlementsButtonText: 'Ho capito',
            hasFailedSettlementsText: (email: string) =>
                `Non puoi subentrare nella fatturazione perché ${email} ha una regolazione in sospeso della Carta Expensify. Chiedi loro di contattare concierge@expensify.com per risolvere il problema. Dopodiché potrai subentrare nella fatturazione di questo spazio di lavoro.`,
            failedToClearBalanceTitle: 'Impossibile azzerare il saldo',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: 'Non è stato possibile azzerare il saldo. Riprova più tardi.',
            successTitle: 'Fantastico! Tutto pronto.',
            successDescription: 'Ora sei il proprietario di questo spazio di lavoro.',
            errorTitle: 'Ops! Non così in fretta...',
            errorDescription: `<muted-text><centered-text>Si è verificato un problema durante il trasferimento della proprietà di questo spazio di lavoro. Riprova oppure <concierge-link>contatta Concierge</concierge-link> per assistenza.</centered-text></muted-text>`,
            takeOverAllWorkspacesTitle: 'Assumi il controllo degli spazi di lavoro',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} possiede 1 spazio di lavoro in cui sei amministratore. Vuoi prenderne il controllo?`,
                other: (count: number) => `${ownerName} possiede ${count} spazi di lavoro in cui sei amministratore. Vuoi prendere il controllo di tutti o solo di questo?`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: 'Sì, prendine il controllo',
                other: (count: number) => `Sì, tutti e ${count}`,
            }),
            takeOverThisWorkspaceButtonText: 'No, solo questo',
            successAllWorkspacesDescription: () => ({
                one: 'Tra pochi minuti sarai il proprietario di questo spazio di lavoro.',
                other: (count: number) => `Sarai il proprietario di tutti i ${count} spazi di lavoro tra pochi minuti.`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `Prendere il controllo di tutti unirà l’abbonamento annuale del proprietario al tuo. Questo aumenterà le dimensioni del tuo abbonamento di 1 membro, portando la nuova dimensione del tuo abbonamento a ${finalCount}.`,
                other: (count: number) =>
                    `Prendere il controllo di tutti unirà l’abbonamento annuale del proprietario al tuo. Questo aumenterà le dimensioni del tuo abbonamento di ${count} membri, portando la nuova dimensione del tuo abbonamento a ${finalCount}.`,
            }),
        },
        exportAgainModal: {
            title: 'Attenzione!',
            description: ({
                reportName,
                connectionName,
                connectionNameFriendly,
            }) => `I seguenti report sono già stati esportati in ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}. Sei sicuro di volerli esportare di nuovo?

${reportName}`,
            confirmText: 'Sì, esporta di nuovo',
            cancelText: 'Annulla',
        },
        exportDifferentCompaniesModal: {
            title: 'Attenzione!',
            description: (connectionName: ConnectionName, connectionNameFriendly?: string) =>
                `I report selezionati sono collegati a diverse aziende ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}, quindi non possono essere esportati insieme. Seleziona report collegati alla stessa azienda e riprova.`,
            confirmText: 'Ho capito',
        },
        exportPartialModal: {
            title: (exportableCount: number, selectedCount: number, integration: ConnectionName, connectionNameFriendly?: string) =>
                `Esportare ${exportableCount}/${selectedCount} report su ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]}?`,
            description: (integration: ConnectionName, hasReportsOnOtherIntegrations: boolean, hasIneligibleReports: boolean, connectionNameFriendly?: string) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`Solo i report collegati a ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} verranno esportati.`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`Verranno esportati solo i report idonei all’esportazione.`);
                }
                return `${reasons.join('\n\n')}\n\nVerranno esportati i seguenti report:`;
            },
            confirmText: () => ({
                one: `Esporta 1 report`,
                other: (count: number) => `Esporta ${count} report`,
            }),
            cancelText: 'Annulla',
        },
        upgrade: {
            reportFields: {
                title: 'Campi del report',
                description: `I campi del report ti permettono di specificare dettagli a livello di intestazione, distinti dai tag che si riferiscono alle spese delle singole voci. Questi dettagli possono includere nomi di progetti specifici, informazioni sui viaggi di lavoro, località e altro ancora.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I campi del report sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            invoiceFields: {
                title: 'Campi fattura',
                description: `I campi fattura ti consentono di includere dettagli aggiuntivi a livello di fattura.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I campi fattura sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `Approfitta della sincronizzazione automatica e riduci le registrazioni manuali con l’integrazione Expensify + NetSuite. Ottieni approfondimenti finanziari dettagliati e in tempo reale grazie al supporto di segmenti nativi e personalizzati, inclusa la mappatura di progetti e clienti.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con NetSuite è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `Approfitta della sincronizzazione automatizzata e riduci le registrazioni manuali con l’integrazione Expensify + Sage Intacct. Ottieni approfondite informazioni finanziarie in tempo reale con dimensioni definite dall’utente, oltre alla codifica delle spese per dipartimento, classe, sede, cliente e progetto (lavoro).`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con Sage Intacct è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `Approfitta della sincronizzazione automatizzata e riduci le registrazioni manuali con l’integrazione Expensify + QuickBooks Desktop. Ottieni la massima efficienza con una connessione bidirezionale in tempo reale e la codifica delle spese per classe, articolo, cliente e progetto.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con QuickBooks Desktop è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `Collega Intuit Enterprise Suite a Expensify per sincronizzare automaticamente i dati contabili e ridurre le registrazioni manuali.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>La nostra integrazione con Intuit Enterprise Suite è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `Approfitta della sincronizzazione automatizzata e riduci le registrazioni manuali con l’integrazione Expensify + Certinia. Allinea dimensioni di codifica delle spese e sincronizzazione fiscale alla tua configurazione Certinia per una maggiore visibilità finanziaria.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con Certinia è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `Approfitta della sincronizzazione automatizzata e riduci le registrazioni manuali con l’integrazione Expensify + Rillet. Allinea dimensioni di codifica delle spese e sincronizzazione fiscale alla tua configurazione Rillet per una maggiore visibilità finanziaria.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con Rillet è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `Approfitta della sincronizzazione automatizzata e riduci le registrazioni manuali con l’integrazione Expensify + DualEntry. Allinea dimensioni di codifica delle spese e sincronizzazione fiscale alla tua configurazione DualEntry per una maggiore visibilità finanziaria.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con DualEntry è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `Approfitta della sincronizzazione automatizzata e riduci le registrazioni manuali con l’integrazione Expensify + Campfire. Allinea dimensioni di codifica delle spese e sincronizzazione fiscale alla tua configurazione Campfire per una maggiore visibilità finanziaria.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con Campfire è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `Approfitta della sincronizzazione automatizzata e riduci le registrazioni manuali con l’integrazione Expensify + Digits. Allinea le dimensioni di codifica delle spese alla tua configurazione Digits per una maggiore visibilità finanziaria.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con Digits è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `Approfitta della sincronizzazione automatizzata e riduci le registrazioni manuali con l’integrazione Expensify + Dynamics 365 Business Central. Allinea dimensioni di codifica delle spese e sincronizzazione fiscale alla tua configurazione Dynamics 365 Business Central per una maggiore visibilità finanziaria.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La nostra integrazione con Dynamics 365 Business Central è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: 'Approvazioni avanzate',
                description: `Se desideri aggiungere altri livelli di approvazione al processo – o semplicemente assicurarti che le spese più elevate ricevano un ulteriore controllo – ci pensiamo noi. Le approvazioni avanzate ti aiutano a impostare i controlli giusti a ogni livello, così mantieni la spesa del tuo team sotto controllo.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Le approvazioni avanzate sono disponibili solo nel piano Control, che parte da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            categories: {
                title: 'Categorie',
                description: 'Le categorie ti permettono di tenere traccia e organizzare le spese. Usa le nostre categorie predefinite oppure aggiungi le tue.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Le categorie sono disponibili con il piano Collect, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            glCodes: {
                title: 'Codici CO',
                description: `Aggiungi i codici GL alle tue categorie e ai tuoi tag per esportare facilmente le spese nei tuoi sistemi di contabilità e paghe.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I codici del piano dei conti sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: 'Codici contabili e paghe',
                description: `Aggiungi codici contabili e paghe alle tue categorie per esportare facilmente le spese nei tuoi sistemi contabili e paghe.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I codici di contabilità generale e paga sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            taxCodes: {
                title: 'Codici fiscali',
                description: `Aggiungi i codici fiscali alle tue imposte per esportare facilmente le spese nei tuoi sistemi contabili e di elaborazione paghe.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I codici fiscali sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            companyCards: {
                title: 'Carte aziendali illimitate',
                description: `Hai bisogno di aggiungere altri flussi di carte? Sblocca carte aziendali illimitate per sincronizzare le transazioni da tutti i principali emittenti.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Questa funzione è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            rules: {
                title: 'Regole',
                description: `Le regole vengono eseguite in background e mantengono le tue spese sotto controllo, così non devi preoccuparti dei dettagli.

Richiedi dettagli sulle spese come ricevute e descrizioni, imposta limiti e valori predefiniti e automatizza approvazioni e pagamenti, tutto in un unico posto.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Le regole sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>L'accesso illimitato alle regole è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            perDiem: {
                title: 'Diaria',
                description:
                    'Il per diem è un ottimo modo per mantenere i costi giornalieri conformi e prevedibili ogni volta che i tuoi dipendenti viaggiano. Sfrutta funzionalità come tariffe personalizzate, categorie predefinite e dettagli più granulari come destinazioni e sotto-tariffe.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Le indennità giornaliere sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            travel: {
                title: 'Viaggi',
                description:
                    'Expensify Travel è una nuova piattaforma aziendale per la prenotazione e la gestione dei viaggi che consente ai membri di prenotare alloggi, voli, trasporti e altro ancora.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Viaggi è disponibile con il piano Collect, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            reports: {
                title: 'Report',
                description: 'I report ti permettono di raggruppare le spese per semplificarne il monitoraggio e l’organizzazione.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I report sono disponibili con il piano Collect, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            multiLevelTags: {
                title: 'Tag multilivello',
                description:
                    'I tag multilivello ti aiutano a monitorare le spese con maggiore precisione. Assegna più tag a ogni voce, ad esempio reparto, cliente o centro di costo, per acquisire il contesto completo di ogni spesa. Questo consente report più dettagliati, flussi di approvazione e esportazioni contabili.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I tag multilivello sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            distanceRates: {
                title: 'Tariffe chilometriche',
                description: 'Crea e gestisci le tue tariffe, monitora in miglia o chilometri e imposta le categorie predefinite per le spese di distanza.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Le tariffe chilometriche sono disponibili con il piano Collect, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: 'Livelli di approvazione multipli',
                description:
                    'Più livelli di approvazione sono uno strumento di workflow per le aziende che richiedono l’approvazione di un report da parte di più persone prima che possa essere rimborsato.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Più livelli di approvazione sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            pricing: {
                perActiveMember: 'per membro attivo al mese.',
                perMember: 'per utente al mese.',
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">Scopri di più</a> sui nostri piani e prezzi.</muted-text>`,
            upgradeToUnlock: 'Sblocca questa funzionalità',
            completed: {
                headline: `Hai aggiornato il tuo spazio di lavoro!`,
                successMessage: (policyName: string, planName: string, subscriptionLink: string) =>
                    `<centered-text>Hai effettuato l'upgrade di ${policyName} al piano ${planName}! <a href="${subscriptionLink}">Visualizza il tuo abbonamento</a> per maggiori dettagli.</centered-text>`,
                categorizeMessage: `Hai eseguito l’upgrade al piano Collect. Ora puoi categorizzare le tue spese!`,
                travelMessage: `Hai eseguito correttamente l’upgrade al piano Collect. Ora puoi iniziare a prenotare e gestire i viaggi!`,
                distanceRateMessage: `Hai eseguito correttamente l’upgrade al piano Collect. Ora puoi modificare il rimborso chilometrico!`,
                gotIt: 'Ricevuto, grazie',
                createdWorkspace: `Hai creato uno spazio di lavoro!`,
            },
            commonFeatures: {
                title: 'Passa al piano Control',
                collect: {
                    title: 'Passa al piano Collect',
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Il piano Collect parte da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`} <a href="${learnMoreMethodsRoute}">Scopri di più</a> sui nostri piani e prezzi.</muted-text>`,
                    note: 'Sblocca le funzioni essenziali per la tua attività, tra cui:',
                },
                note: 'Sblocca le nostre funzioni più potenti, tra cui:',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Il piano Control parte da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per utente al mese.` : `per membro attivo al mese.`} <a href="${learnMoreMethodsRoute}">Scopri di più</a> sui nostri piani e prezzi.</muted-text>`,
                    benefit1: 'Connessioni avanzate alla contabilità (NetSuite, Sage Intacct e altro)',
                    benefit2: 'Regole spesa intelligenti',
                    benefit3: 'Flussi di approvazione multilivello',
                    benefit4: 'Controlli di sicurezza avanzati',
                    toUpgrade: 'Per effettuare l’upgrade, fai clic',
                    selectWorkspace: 'seleziona uno spazio di lavoro e cambia il tipo di piano in',
                },
                upgradeWorkspaceWarning: `Impossibile eseguire l'upgrade dello spazio di lavoro`,
                createWorkspaceWarning: `Impossibile creare lo spazio di lavoro`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt: 'La tua azienda ha limitato la creazione degli spazi di lavoro. Contatta un amministratore per assistenza.',
            },
            hr: {
                title: 'Integrazioni HR',
                description:
                    'Collega il tuo provider HR per sincronizzare automaticamente i dipendenti e gestire i flussi di approvazione. Mantieni l’organigramma del tuo team e la struttura dei report sempre aggiornati senza lavoro manuale.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Le integrazioni HR sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            approvalSubmit: {
                title: 'Approvazioni',
                description: 'Configura centralmente a chi tutti i membri inviano le note spese abilitando le approvazioni.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Le approvazioni sono disponibili nei piani Collect e Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: 'Approva i report',
                description:
                    'Esamina, approva e mantieni le spese sotto controllo in un unico posto. I flussi di approvazione ti aiutano a controllare i costi, far rispettare le politiche aziendali e rimborsare più velocemente i tuoi dipendenti.',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>I flussi di approvazione sono disponibili solo nel piano Collect, a partire da <strong>${formattedPrice}</strong> per membro attivo al mese.</muted-text>`,
            },
            companyCardSubmit: {
                title: 'Carte aziendali',
                description: `Porta la tua carta aziendale in Expensify per ottenere importazione automatica, categorizzazione automatica, supporto per regole personalizzabili e riconciliazione integrata.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>L'importazione della carta aziendale è disponibile con i piani Collect e Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Expensify Travel',
                description:
                    'Prenota in tutto il mondo voli, hotel, auto e treni scontati direttamente da Expensify, con reportistica per il duty of care e gestione integrata delle note spese.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Expensify Travel è disponibile con i piani Collect e Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            roles: {
                title: 'Ruoli',
                description: 'Assegna ruoli diversi ai vari membri per aumentare o ridurre visibilità e controllo secondo le esigenze.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I ruoli sono disponibili nei piani Collect e Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            payments: {
                title: 'Pagamenti',
                description: 'Rimborsa i dipendenti direttamente dal conto bancario aziendale.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I pagamenti sono disponibili nei piani Collect e Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            accounting: {
                title: 'Contabilità',
                description:
                    'Sincronizza categorie, tag, aliquote fiscali e altro dal tuo sistema contabile a Expensify ed esporta anche note spese e transazioni con carta, senza bisogno di digitare nulla (né di rischiare errori di battitura)!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La contabilità è disponibile con i piani Collect e Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Carta Expensify',
                description:
                    'Emetti carte aziendali (incluse carte virtuali) direttamente dal tuo conto bancario per ottenere il controllo in tempo reale delle spese con una connessione infallibile e fino al 2% di cashback!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La Expensify Card è disponibile con i piani Collect e Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
                upgradeButton: 'Aggiorna e abilita',
            },
            invoicing: {
                title: 'Fatturazione',
                description:
                    'Crea, invia e monitora fatture professionali, tutto all’interno di Expensify. Ricevi i pagamenti più velocemente con pagamenti integrati e visibilità in tempo reale.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La fatturazione è disponibile nei piani Collect e Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            controlPolicyRoles: {
                title: 'Ruoli dei criteri di controllo',
                description: 'Concedi ai membri un accesso specifico assegnando ruoli come Revisore o Amministratore carte.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I ruoli specializzati dello spazio di lavoro sono disponibili solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            unlockFeatures: 'Sblocca queste funzionalità!',
            publicReceiptVisibility: {
                title: 'Visibilità pubblica della ricevuta',
                description: 'Se vuoi rendere i link alle tue ricevute accessibili a chiunque, ad esempio a un cliente o a un commercialista esterno, questa funzione fa per te.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La visibilità pubblica delle ricevute è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: 'Aggiorna automaticamente le aliquote governative',
                description:
                    'Se vuoi che Expensify mantenga aggiornate le tue tariffe chilometriche ogni volta che il tuo governo pubblica nuove indicazioni, questa funzionalità fa per te.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>L’aggiornamento automatico delle aliquote governative è disponibile solo con il piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per utente attivo al mese.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: 'Più livelli di approvazione',
                description:
                    'I livelli di approvazione multipli sono uno strumento di workflow per le aziende che richiedono l’approvazione di più persone per un report prima che possa essere rimborsato.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>I livelli di approvazione multipli sono disponibili solo nel piano Control, a partire da <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per membro al mese.` : `per membro attivo al mese.`}</muted-text>`,
            },
        },
        downgrade: {
            commonFeatures: {
                title: 'Passa a Collect',
                note: 'Perderai l’accesso alle seguenti funzionalità',
                benefits: {
                    confirm: 'Dovrai cambiare il “Tipo di piano” di ogni spazio di lavoro in “Collect” per poter ottenere la tariffa Collect.',
                    benefit1: 'NetSuite, Sage Intacct, QuickBooks Desktop, Oracle, Microsoft Dynamics, Certinia',
                    benefit2: 'Gusto, TriNet, Workday',
                    benefit3: 'SSO/SAML',
                    benefit4: 'Regole intelligenti per le spese, diarie, approvazioni multilivello, report personalizzati e budget',
                    headsUp: 'Attenzione!',
                    multiWorkspaceNote:
                        'Dovrai effettuare il downgrade di tutti i tuoi spazi di lavoro prima del primo pagamento mensile per iniziare un abbonamento alla tariffa Collect. Fai clic',
                    selectStep: '> seleziona ogni spazio di lavoro > cambia il tipo di piano in',
                    benefit1Label: 'Integrazioni ERP',
                    benefit2Label: 'Integrazioni HR',
                    benefit3Label: 'Sicurezza',
                    benefit4Label: 'Avanzate',
                    important: 'IMPORTANTE:',
                },
                noteAndMore: 'e altro:',
            },
            completed: {
                headline: 'Il tuo spazio di lavoro è stato declassato',
                description: 'Hai altre workspace con il piano Control. Per essere fatturato alla tariffa Collect, devi eseguire il downgrade di tutte le workspace.',
                gotIt: 'Ricevuto, grazie',
            },
        },
        payAndDowngrade: {
            title: 'Paga e declassa',
            payAndCloseAccount: 'Paga e chiudi account',
            headline: 'Il tuo pagamento finale',
            description1: (formattedAmount: string) => `L’importo finale per questo abbonamento sarà di <strong>${formattedAmount}</strong>`,
            description2: (date: string) => `Vedi il tuo dettaglio qui sotto per il ${date}:`,
            subscription:
                'Attenzione! Questa azione terminerà il tuo abbonamento a Expensify, eliminerà questo spazio di lavoro e rimuoverà tutti i membri dello spazio di lavoro. Se vuoi mantenere questo spazio di lavoro ed eliminare solo te stessə, fai prima subentrare un altro amministratore nella fatturazione.',
            genericFailureMessage: 'Si è verificato un errore durante il pagamento della tua fattura. Riprova.',
        },
        restrictedAction: {
            restricted: 'Limitato',
            actionsAreCurrentlyRestricted: (workspaceName: string) => `Le azioni nello spazio di lavoro ${workspaceName} sono attualmente limitate`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName: string) =>
                `Il/La proprietario/a dello spazio di lavoro, ${workspaceOwnerName}, deve aggiungere o aggiornare la carta di pagamento registrata per sbloccare la nuova attività dello spazio di lavoro.`,
            youWillNeedToAddOrUpdatePaymentCard: 'Dovrai aggiungere o aggiornare la carta di pagamento registrata per sbloccare le nuove attività dello spazio di lavoro.',
            addPaymentCardToUnlock: 'Aggiungi una carta di pagamento per sbloccare!',
            addPaymentCardToContinueUsingWorkspace: 'Aggiungi una carta di pagamento per continuare a usare questo spazio di lavoro',
            pleaseReachOutToYourWorkspaceAdmin: 'Per qualsiasi domanda, contatta l’amministratore del tuo spazio di lavoro.',
            chatWithYourAdmin: 'Chatta con il tuo amministratore',
            chatInAdmins: 'Chatta in #admins',
            addPaymentCard: 'Aggiungi carta di pagamento',
            goToSubscription: 'Vai all’abbonamento',
        },
        rules: {
            individualExpenseRules: {
                title: 'Spese',
                subtitle: (categoriesPageLink: string, tagsPageLink: string) =>
                    `<muted-text>Imposta controlli di spesa e valori predefiniti per le singole spese. Puoi anche creare regole per le <a href="${categoriesPageLink}">categorie</a> e i <a href="${tagsPageLink}">tag</a>.</muted-text>`,
                receiptRequiredAmount: 'Importo richiesto per la ricevuta',
                receiptRequiredAmountDescription: 'Richiedi ricevute quando la spesa supera questo importo, a meno che non sia sostituito da una regola di categoria.',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `L’importo non può essere superiore all’importo richiesto per la ricevuta dettagliata (${amount})`,
                itemizedReceiptRequiredAmount: 'Importo richiesto per ricevuta dettagliata',
                itemizedReceiptRequiredAmountDescription: 'Richiedi ricevute dettagliate quando la spesa supera questo importo, a meno che non venga sostituito da una regola di categoria.',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `L’importo non può essere inferiore all’importo richiesto per le ricevute normali (${amount})`,
                maxExpenseAmount: 'Importo massimo spesa',
                maxExpenseAmountDescription: 'Contrassegna le spese che superano questo importo, a meno che non siano sostituite da una regola di categoria.',
                maxAge: 'Età massima',
                maxExpenseAge: 'Età massima della spesa',
                maxExpenseAgeDescription: 'Segnala le spese più vecchie di un numero specifico di giorni.',
                maxExpenseAgeDays: () => ({
                    one: '1 giorno',
                    other: (count: number) => `${count} giorni`,
                }),
                cashExpenseDefault: 'Impostazione predefinita per le spese in contanti',
                cashExpenseDefaultDescription:
                    'Scegli come devono essere create le spese in contanti. Una spesa è considerata in contanti se non è una transazione importata da carta aziendale. Questo include spese create manualmente, ricevute, indennità giornaliere, spese per distanza e spese per tempo.',
                reimbursableDefault: 'Rimborsabile',
                reimbursableDefaultDescription: 'Le spese sono più spesso rimborsate ai dipendenti',
                nonReimbursableDefault: 'Non rimborsabile',
                nonReimbursableDefaultDescription: 'Le note spese vengono occasionalmente rimborsate ai dipendenti',
                alwaysReimbursable: 'Sempre rimborsabile',
                alwaysReimbursableDescription: 'Le spese sono sempre rimborsate ai dipendenti',
                alwaysNonReimbursable: 'Sempre non rimborsabile',
                alwaysNonReimbursableDescription: 'Le spese non vengono mai rimborsate ai dipendenti',
                billableDefaultDescription: 'Scegli se le spese in contanti e con carta di credito devono essere fatturabili per impostazione predefinita.',
                billable: 'Fatturabile',
                billableDescription: 'Le spese sono più spesso rifatturate ai clienti',
                nonBillable: 'Non fatturabile',
                nonBillableDescription: 'Le spese vengono occasionalmente riaddebitate ai clienti',
                eReceipts: 'Ricevute elettroniche',
                eReceiptsHint: `Le eReceipt vengono create automaticamente [per la maggior parte delle transazioni con carta in USD](${CONST.DEEP_DIVE_ERECEIPTS}).`,
                attendeeTracking: 'Monitoraggio partecipanti',
                attendeeTrackingHint: 'Tieni traccia del costo per persona per ogni spesa.',
                prohibitedDefaultDescription: 'Contrassegna le ricevute con queste voci di riga per una revisione manuale.',
                prohibitedExpenses: 'Spese vietate',
                alcohol: 'Alcol',
                hotelIncidentals: 'Spese accessorie dell’hotel',
                gambling: 'Gioco d’azzardo',
                tobacco: 'Tabacco',
                adultEntertainment: 'Intrattenimento per adulti',
                giftCard: 'Acquisto di carte regalo',
                handwrittenReceipt: 'Ricevute scritte a mano',
                requireCompanyCard: 'Richiedi le carte aziendali per tutti gli acquisti',
                requireCompanyCardDescription: 'Contrassegna tutte le spese in contanti, inclusi chilometraggio e indennità giornaliere.',
                requireCompanyCardDisabledTooltip: 'Abilita Carte aziendali (in Altre funzionalità) per sbloccare.',
                publicReceiptVisibility: 'Visibilità pubblica della ricevuta',
                publicReceiptVisibilityHintEnabled: 'Le ricevute sono visibili a chiunque abbia l’URL. Non è richiesto l’accesso al report che contiene la ricevuta.',
                publicReceiptVisibilityHintDisabled: 'Le ricevute possono essere visualizzate solo dai membri di Expensify che hanno accesso al report che contiene la ricevuta.',
                enableTagsToUnlockTitle: 'Abilitare i tag?',
                enableTagsToUnlockPrompt: 'Attiva i Tag (in Altre funzionalità) per sbloccare.',
                enableCategoriesToUnlockTitle: 'Abilitare le categorie?',
                enableCategoriesToUnlockPrompt: 'Attiva Categorie (in Altre funzionalità) per sbloccare.',
                enableCategoriesAndRequirePrompt: 'Sei sicuro di voler abilitare le categorie e renderle obbligatorie per tutte le spese?',
                enableTagsPrompt: 'Sei sicuro di voler abilitare i tag? Potrai renderli obbligatori per tutte le spese non appena avrai almeno un tag.',
                noTagsToRequirePrompt: 'Non hai ancora nessun tag. Crea un tag.',
                noCategoriesToRequirePrompt: 'Non hai ancora nessuna categoria. Crea una categoria.',
            },
            expenseReportRules: {
                title: 'Avanzate',
                subtitle: 'Automatizza la conformità, le approvazioni e il pagamento dei report spese.',
                preventSelfApprovalsTitle: 'Impedisci auto-approvazioni',
                preventSelfApprovalsSubtitle: 'Impedisci ai membri dello spazio di lavoro di approvare i propri report spese.',
                autoApproveCompliantReportsTitle: 'Approva automaticamente i report conformi',
                autoApproveCompliantReportsSubtitle: 'Configura quali note spese sono idonee per l’approvazione automatica.',
                autoApproveReportsUnderTitle: 'Approva automaticamente i report con tutte le spese inferiori a',
                autoApproveReportsUnderDescription: 'Le note spese completamente conformi in cui tutte le spese sono inferiori a questo importo verranno approvate automaticamente.',
                randomReportAuditTitle: 'Revisione casuale dei report',
                randomReportAuditDescription: 'Richiedi che alcuni report siano approvati manualmente, anche se idonei per l’approvazione automatica.',
                autoPayApprovedReportsTitle: 'Pagare automaticamente i resoconti approvati',
                autoPayApprovedReportsSubtitle: 'Configura quali note spese sono idonee per il pagamento automatico.',
                autoPayApprovedReportsLockedSubtitle: 'Vai su Altre funzionalità e abilita i flussi di lavoro, poi aggiungi i pagamenti per sbloccare questa funzione.',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink: string) =>
                    `Il pagamento automatico è disponibile solo con il piano Control. [Esegui l’upgrade](${upgradeLink}) per sbloccare questa funzione.`,
                autoPayReportsUnderTitle: 'Paga automaticamente i report sotto',
                autoPayReportsUnderDescription: 'Le note spese pienamente conformi inferiori a questo importo verranno rimborsate automaticamente.',
                autoPayCrossBorderFeesDisclosure:
                    'I pagamenti internazionali utilizzano il tasso di cambio medio di mercato al momento del pagamento. Su tutti i pagamenti internazionali si applica una commissione variabile dell’1%, tranne per le seguenti valute: CRC (1,32%), KES (1,01%), MAD (1,60%), NPR (1,05%), UGX (1,47%), UYU (1,12%).\n\nTassi e commissioni esatti non possono essere visualizzati prima del pagamento quando un report viene pagato automaticamente. Un riepilogo dettagliato completo (inclusi il tasso di cambio esatto, le commissioni e l’importo finale) è disponibile nel report subito dopo il pagamento.',
                unlockFeatureEnableWorkflowsSubtitle: (featureName: string) => `Aggiungi ${featureName} per sbloccare questa funzione.`,
                enableFeatureSubtitle: (featureName: string, moreFeaturesLink?: string) =>
                    `Vai su [altre funzionalità](${moreFeaturesLink}) e abilita ${featureName} per sbloccare questa funzione.`,
                preventPayoutNonReimbursableReportsTitle: 'Impedisci di contrassegnare come pagati i report non rimborsabili',
                preventPayoutNonReimbursableReportsSubtitle: 'Non consentire agli amministratori di contrassegnare come pagati i report non rimborsabili.',
                preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle: (paymentsLink: string) =>
                    `Per usare questa funzione, attiva i [pagamenti](${paymentsLink}). Finché i pagamenti sono disattivati, non puoi contrassegnare i report come pagati.`,
            },
            agentsPromoBanner: {
                title: 'Non vedi la regola che ti serve? Aggiungi un agente',
                subtitle: 'Aggiungi regole complesse e riduci le approvazioni manuali con agenti personalizzati.',
                cta: 'Prova ora',
            },
            quickbooksOnlineRulesImport: {
                title: 'Importa regole QuickBooks Online',
                instructionsTitle: 'Esporta le tue regole da QuickBooks Online',
                instructionsSteps:
                    '<ol><li>In QuickBooks Online, vai su Contabilità &gt; Regole.</li><li>Seleziona la freccia accanto a Nuova regola, poi seleziona Esporta regole.</li><li>Salva il file, quindi caricalo qui.</li></ol>',
                bankAccountNote: 'Una regola di QuickBooks Online per un conto bancario si applica a ogni spesa in questo spazio di lavoro.',
                invalidFile: "Questo file non è un'esportazione delle regole di QuickBooks Online. Esporta le tue regole da QuickBooks Online, poi carica quel file.",
                rulesFound: ({count}: {count: number}) => ({
                    one: 'Abbiamo trovato 1 regola nel tuo file.',
                    other: `Abbiamo trovato ${count} regole nel tuo file.`,
                }),
                rulesToImport: ({count}: {count: number}) => ({
                    one: '1 regola verrà importata',
                    other: `${count} regole verranno importate`,
                }),
                rulesWillOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 regola sostituirà una regola esistente che si trova sopra',
                    other: `${count} regole sostituiranno regole esistenti che si trovano sopra`,
                }),
                rulesNotImportable: ({count}: {count: number}) => ({
                    one: '1 regola non può essere importata',
                    other: `Impossibile importare ${count} regole`,
                }),
                rulesAlreadyInWorkspace: ({count}: {count: number}) => ({
                    one: 'Esiste già 1 regola',
                    other: `Esistono già ${count} regole`,
                }),
                fieldMappingTitle: 'Come sono mappati i campi',
                payee: 'Beneficiario',
                memo: 'Promemoria',
                class: 'Classe',
                customer: 'Cliente',
                location: 'Località',
                tagListTag: ({tagListName}: {tagListName: string}) => `Tag ${tagListName}`,
                rulesImported: ({count}: {count: number}) => ({
                    one: '1 regola importata.',
                    other: `${count} regole importate.`,
                }),
                rulesSkipped: ({count}: {count: number}) => ({
                    one: '1 regola ignorata. Le regole di Expensify non supportano le sue condizioni o azioni.',
                    other: `${count} regole saltate. Le regole di Expensify non supportano le loro condizioni o azioni.`,
                }),
                rulesSkippedForReportFields: ({count}: {count: number}) => ({
                    one: '1 regola ignorata. Imposta solo valori che sono campi del report in questo spazio di lavoro.',
                    other: `${count} regole ignorate. Impostano solo valori che sono campi di report in questo spazio di lavoro.`,
                }),
                rulesImportedWithoutSomeSettings: ({count}: {count: number}) => ({
                    one: '1 regola importata senza alcune impostazioni.',
                    other: `${count} regole importate senza alcune impostazioni.`,
                }),
                rulesOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 regola sostituisce una regola esistente che si trova sopra in QuickBooks Online. Per mantenere il loro ordine, elimina le regole importate e importa di nuovo.',
                    other: `${count} regole sostituiscono regole esistenti che si trovano sopra in QuickBooks Online. Per mantenere il loro ordine, elimina le regole importate e importa di nuovo.`,
                }),
                rulesAlreadyExist: ({count}: {count: number}) => ({
                    one: '1 regola esiste già.',
                    other: `Esistono già ${count} regole.`,
                }),
                classNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Classe non impostata in 1 regola. Le classi sono campi del report in questo spazio di lavoro.',
                    other: `Classe non impostata su ${count} regole. Le classi sono campi del report in questo spazio di lavoro.`,
                }),
                customerNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Cliente non impostato in 1 regola. I clienti sono campi del report in questo spazio di lavoro.',
                    other: `Cliente non impostato in ${count} regole. I clienti sono campi del report in questo spazio di lavoro.`,
                }),
                locationNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Località non impostata in 1 regola. Le località sono campi del report in questo spazio di lavoro.',
                    other: `Località non impostata in ${count} regole. Le località sono campi del report in questo spazio di lavoro.`,
                }),
            },
            merchantRules: {
                title: 'Esercente',
                subtitle: 'Imposta le regole per l’esercente in modo che le spese arrivino già codificate correttamente e richiedano meno correzioni.',
                addRule: 'Aggiungi regola esercente',
                addRuleTitle: 'Aggiungi regola',
                editRuleTitle: 'Modifica regola',
                importRulesTitle: 'Importa regole esercente',
                importRulesSupportingText:
                    'Mappa ogni colonna del tuo foglio di calcolo a un campo della regola esercente. Se ti sembra tutto corretto, fai clic qui sotto per importare le tue regole.',
                importColumnMerchantIs: 'L’esercente è',
                importColumnMerchantContains: 'L’esercente contiene',
                importColumnUpdatedMerchant: 'Esercente aggiornato',
                importColumnUpdatedCategory: 'Categoria aggiornata',
                importColumnUpdatedTag: 'Tag aggiornato',
                importColumnUpdatedDescription: 'Descrizione aggiornata',
                importColumnUpdatedVendor: 'Fornitore aggiornato',
                expensesWith: 'Per le spese con:',
                expensesExactlyMatching: 'Per le spese che corrispondono esattamente a:',
                applyUpdates: 'Applica questi aggiornamenti:',
                saveRule: 'Salva regola',
                previewMatches: 'Anteprima corrispondenze',
                previewMatchesDescription: 'Guarda come questa regola si applica alle tue spese',
                preview: 'Anteprima',
                confirmError: 'Inserisci l’esercente e applica almeno un aggiornamento',
                confirmErrorMerchant: 'Inserisci l’esercente',
                confirmErrorUpdate: 'Applica almeno un aggiornamento',
                previewMatchesEmptyStateTitle: 'Niente da mostrare',
                previewMatchesEmptyStateSubtitle: 'Nessuna spesa non inviata corrisponde a questa regola.',
                deleteRule: 'Elimina regola',
                deleteRuleConfirmation: 'Sei sicuro di voler eliminare questa regola?',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `Se l’esercente ${isExactMatch ? 'corrisponde esattamente' : 'contiene'} «${merchantName}»`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `Rinomina esercente in "${merchantName}"`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `Aggiorna ${fieldName} in "${fieldValue}"`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `Contrassegna come "${reimbursable ? 'rimborsabile' : 'non rimborsabile'}"`,
                ruleSummarySubtitleBillable: (billable: boolean) => `Contrassegna come "${billable ? 'fatturabile' : 'non fatturabile'}"`,
                matchType: 'Tipo di corrispondenza',
                matchTypeContains: 'Contiene',
                matchTypeExact: 'Corrisponde esattamente',
                duplicateRuleTitle: 'Esiste già una regola simile',
                duplicateRulePrompt: (conditionName: string) => `La regola esistente per "${conditionName}" avrà la priorità su questa. Salvare comunque?`,
                saveAnyway: 'Salva comunque',
                applyToExistingUnsubmittedExpenses: 'Applica alle spese esistenti non inviate',
                findRule: 'Trova regola esercente',
                expenseDefaultsTitle: 'Impostazioni predefinite spese',
                expenseDefaultsSubtitle: 'Aggiorna i campi senza che chi invia debba fare nulla',
                ifAnyExpenseMatches: 'Se una qualsiasi spesa corrisponde a:',
                thenApplyFollowingDefaults: 'Quindi applica le seguenti impostazioni predefinite:',
                vendorUnavailable: 'Fornitore non disponibile',
                confirmErrorCategory: 'Seleziona una categoria',
                confirmErrorCondition: 'Aggiungi almeno una condizione',
                confirmErrorConditionAndDefault: 'Aggiungi almeno una condizione e applica almeno un valore predefinito',
                createRuleFromExpenseAction: 'Crea una regola',
                createRuleFromExpensePrompt: 'per applicare le modifiche a tutte le spese che corrispondono ai tuoi criteri.',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: 'Compagnie aeree',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: 'Alcol e bar',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon e librerie',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: 'Automotive',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: 'Noleggio auto',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: 'Ristoranti',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: 'Carburante e gas',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: 'Pubblica amministrazione e non profit',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: 'Spesa',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: 'Palestre e fitness',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: 'Assistenza sanitaria',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: 'Hotel',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: 'Internet e telefono',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: 'Forniture per ufficio',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: 'Parcheggi e pedaggi',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: 'Servizi professionali',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: 'Vendita al dettaglio',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: 'Spedizione e consegna',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: 'Software',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: 'Trasporti e ride sharing',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: 'Agenzie di viaggio',
                },
                dateMatchTypeOn: 'Attivo',
                dateMatchTypeBefore: 'Prima',
                dateMatchTypeAfter: 'Dopo',
                hasOrDoesNotHave: 'Ha/Non ha',
                amountMatchTypeEqualTo: 'Uguale a',
                amountMatchTypeGreaterThan: 'Maggiore di',
                amountMatchTypeLessThan: 'Minore di',
                cardClearsAmountTitle: 'Rimuovere l’importo predefinito?',
                cardClearsAmountPrompt: "Le spese con carta hanno già un importo. Se scegli una carta, l'importo predefinito verrà rimosso da questa regola.",
                removeAmount: 'Rimuovi importo',
                amountClearsCardTitle: 'Rimuovere la condizione della carta?',
                amountClearsCardPrompt: 'Le spese con carta hanno già un importo. Impostare un importo rimuoverà la condizione sulla carta da questa regola.',
                removeCard: 'Rimuovi carta',
                savingClearsAmountPrompt: 'Le spese con carta hanno già un importo. Salvando questa regola verrà rimosso il valore predefinito dell’importo.',
            },
            categoryRules: {
                title: 'Regole di categoria',
                approver: 'Approvante',
                requireDescription: 'Descrizione obbligatoria',
                requireFields: 'Campi obbligatori',
                requiredFieldsTitle: 'Campi obbligatori',
                requiredFieldsDescription: (categoryName: string) => `Questo verrà applicato a tutte le spese categorizzate come <strong>${categoryName}</strong>.`,
                requireAttendees: 'Richiedi partecipanti',
                descriptionHint: 'Suggerimento descrizione',
                descriptionHintDescription: (categoryName: string) =>
                    `Ricorda alle persone dipendenti di fornire informazioni aggiuntive per le spese nella categoria “${categoryName}”. Questo suggerimento appare nel campo descrizione delle spese.`,
                descriptionHintLabel: 'Suggerimento',
                descriptionHintSubtitle: 'Suggerimento: più è breve, meglio è!',
                maxAmount: 'Importo massimo',
                flagAmountsOver: 'Contrassegna importi superiori a',
                flagAmountsOverDescription: (categoryName: string) => `Si applica alla categoria “${categoryName}”.`,
                flagAmountsOverSubtitle: 'Questo sostituisce l’importo massimo per tutte le spese.',
                expenseLimitType: 'Tipo di limite di spesa',
                expenseLimitTypes: {
                    expense: 'Spesa individuale',
                    expenseSubtitle:
                        'Evidenzia gli importi delle spese per categoria. Questa regola sostituisce la regola generale dello spazio di lavoro per l’importo massimo della spesa. Le prenotazioni di più giorni vengono valutate usando la media per notte.',
                    daily: 'Totale categoria',
                    dailySubtitle: 'Contrassegna la spesa giornaliera totale per categoria per ogni report spese.',
                },
                requireReceiptsOver: 'Richiedi ricevute superiori a',
                requireReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Predefinito`,
                    never: 'Non richiedere mai ricevute',
                    always: 'Richiedi sempre le ricevute',
                },
                requireItemizedReceiptsOver: 'Richiedi ricevute dettagliate oltre',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Predefinito`,
                    never: 'Non richiedere mai ricevute dettagliate',
                    always: 'Richiedi sempre ricevute dettagliate',
                },
                defaultTaxRate: 'Aliquota fiscale predefinita',
                enableWorkflows: (moreFeaturesLink: string) =>
                    `Vai su [Altre funzionalità](${moreFeaturesLink}) e abilita i flussi di lavoro, quindi aggiungi le approvazioni per sbloccare questa funzionalità.`,
                createNewRule: 'Crea nuova regola',
                contextualFlagForReview: (amount: string) => `Se l'importo è superiore a ${amount}, contrassegna per revisione`,
                contextualFlagForReviewDaily: (amount: string) => `Se il totale giornaliero della categoria supera ${amount}, segnala per revisione`,
            },
            customRules: {
                title: 'Politica di spesa',
                cardSubtitle: 'Carica la tua policy spese per assicurarti che tutti sappiano cosa possono e non possono mettere a rimborso.',
                policyDocument: 'Documento di politica',
                policyText: 'Testo della politica',
            },
            spendRules: {
                title: 'Spesa',
                subtitle: 'Approva o rifiuta le transazioni della Carta Expensify in tempo reale.',
                defaultRuleDescription: 'Tutte le carte',
                block: 'Blocca',
                defaultRuleTitle: 'Categorie: servizi per adulti, sportelli bancomat, gioco d’azzardo, trasferimenti di denaro',
                builtInProtectionModal: {
                    title: 'Le Carte Expensify offrono sempre una protezione integrata',
                    description: `Expensify rifiuta sempre questi addebiti:

  • Servizi per adulti
  • Bancomat
  • Gioco d’azzardo
  • Trasferimenti di denaro

Aggiungi altre regole di spesa per proteggere il flusso di cassa aziendale.`,
                },
                addSpendRule: 'Aggiungi regola di spesa',
                cardPageTitle: 'Carta',
                cardsSectionTitle: 'Carte',
                chooseCards: 'Scegli le carte',
                saveRule: 'Salva regola',
                allow: 'Consenti',
                spendRuleSectionTitle: 'Regole di spesa',
                addMerchant: 'Aggiungi esercente',
                merchantContains: 'Il commerciante contiene',
                merchantExactlyMatches: 'Il commerciante corrisponde esattamente',
                noBlockedMerchants: 'Nessun esercente bloccato',
                addMerchantToBlockSpend: 'Aggiungi un esercente da bloccare',
                noAllowedMerchants: 'Nessun esercente consentito',
                addMerchantToAllowSpend: 'Aggiungi un esercente per consentire la spesa',
                matchType: 'Tipo di corrispondenza',
                matchTypeContains: 'Contiene',
                matchTypeExact: 'Corrisponde esattamente',
                maxAmount: 'Importo massimo',
                maxAmountCurrencyMismatchTitle: 'Valuta non corrispondente',
                maxAmountCurrencyMismatchPrompt: 'Per impostare un importo massimo, seleziona carte che si regolano nella stessa valuta.',
                reviewSelectedCards: 'Controlla le carte selezionate',
                summaryMoreCount: ({summary, count}: {summary: string; count: number}) => (count > 0 ? `${summary}, +${count} altri` : summary),
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: 'Applica almeno una regola di spesa a una carta',
                confirmErrorCardRequired: 'Il campo Carta è obbligatorio',
                confirmErrorApplyAtLeastOneSpendRule: 'Applica almeno una regola di spesa',
                categories: 'Categorie',
                merchants: 'Esercenti',
                noAvailableCards: 'Tutte le carte hanno già una regola',
                noAvailableCardsSubtitle: 'Modifica una regola carta esistente per apportare modifiche',
                noCardsIssuedTitle: 'Nessuna Carta Expensify emessa',
                noCardsIssuedSubtitle: 'Emetti Carte Expensify per creare regole di spesa',
                max: 'Massimo',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: 'Compagnie aeree',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: 'Alcol e bar',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon e librerie',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: 'Automotive',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: 'Noleggio auto',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: 'Ristoranti',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: 'Carburante e gas',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: 'Pubblica amministrazione e non profit',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: 'Spesa supermercato',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: 'Palestre e fitness',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: 'Sanità',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: 'Hotel',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: 'Internet e telefono',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: "Materiale d'ufficio",
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: 'Parcheggi e pedaggi',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: 'Servizi professionali',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: 'Vendita al dettaglio',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: 'Spedizione e consegna',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: 'Software',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: 'Trasporti e ride sharing',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: 'Agenzie di viaggio',
                },
                editRuleTitle: 'Modifica regola',
                deleteRule: 'Elimina regola',
                deleteRuleConfirmation: 'Sei sicuro di voler eliminare questa regola?',
                summaryMerchants: ({
                    merchants,
                    hiddenCount,
                    shownCount,
                    action,
                }: {
                    merchants: string;
                    hiddenCount: number;
                    shownCount: number;
                    action: ValueOf<typeof CONST.SPEND_RULES.ACTION>;
                }) =>
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Bloccato' : 'Consentito'} ${shownCount > 1 ? 'esercenti' : 'esercente'}: ${merchants}${hiddenCount > 0 ? `, +${hiddenCount} in più` : ''}`,
                summaryCategories: ({
                    categories,
                    hiddenCount,
                    shownCount,
                    action,
                }: {
                    categories: string;
                    hiddenCount: number;
                    shownCount: number;
                    action: ValueOf<typeof CONST.SPEND_RULES.ACTION>;
                }) =>
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Bloccato' : 'Consentito'} ${shownCount > 1 ? 'categorie' : 'categoria'}: ${categories}${hiddenCount > 0 ? `, +${hiddenCount} in più` : ''}`,
                defaultRuleSummary: 'Categorie che includono servizi per adulti, bancomat, gioco d’azzardo e trasferimenti di denaro',
                findRule: 'Trova regola',
                defaultSection: 'Predefinito',
                customRulesSection: 'Regole personalizzate',
                tableColumnType: 'Tipo',
                tableColumnCard: 'Carta',
                tableColumnRule: 'Regola',
                cardRulesUpsell: {
                    title: 'Ottieni la Carta Expensify e controlla le spese',
                    subtitle:
                        'Con la Carta Expensify puoi impostare regole di spesa massima, bloccare o consentire determinati esercenti o tipi di acquisti. Inoltre ricevi il 2% di cashback.',
                    cta: 'Ottieni la carta',
                },
                restrictCardSpendTitle: 'Limita spesa carta',
                setRestrictions: 'Imposta restrizioni',
                merchantRestrictions: 'Limitazioni sugli esercenti',
                blockedMerchant: 'Esercente bloccato',
                blockedMerchantTypes: 'Tipologie di esercenti bloccate',
                maxAmountAbove: ({amount}: {amount: string}) => `sopra ${amount}`,
                restrictMerchants: 'Limita esercenti',
                merchantTypes: 'Tipi di esercenti',
                allowedMerchants: 'Esercenti consentiti',
                allowedMerchantTypes: 'Tipi di esercenti consentiti',
                blockedMerchants: 'Esercenti bloccati',
                currencies: 'Valute',
                permittedCurrencies: 'Valute consentite',
                allCurrencies: 'Tutte le valute',
                settlementCurrencyPermittedSubtitle: 'La valuta di regolamento della carta è sempre consentita',
                currenciesCurrencyMismatchTitle: 'Valuta non corrispondente',
                currenciesCurrencyMismatchPrompt: 'Per impostare le valute preferite, seleziona le carte che vengono regolate nella stessa valuta.',
                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `Consentito ${shownCount > 1 ? 'valute' : 'valuta'}: ${currencies}${hiddenCount > 0 ? `, +${hiddenCount} altri` : ''}`,
                defaultRulesCannotBeDeleted: 'Le regole predefinite non possono essere eliminate',
                tags: 'Tag',
                multipleConditions: 'Condizioni multiple',
            },
            agentRules: {
                title: 'Regole agente',
                subtitle: 'Imposta le regole su come gli agenti IA gestiscono le spese in questo spazio di lavoro.',
                enforcedBy: 'Le regole degli agenti sono applicate da',
                ruleBotName: 'RuleBot',
                addRule: 'Aggiungi regola agente',
                findRule: 'Trova regola agente',
                addRuleTitle: 'Aggiungi regola',
                newRuleTitle: 'Nuova regola',
                editRuleTitle: 'Modifica regola',
                deleteRule: 'Elimina regola',
                deleteRuleConfirmation: 'Sei sicuro di voler eliminare questa regola?',
                unableToRemoveTitle: 'Impossibile rimuovere',
                unableToRemovePrompt: (rulesRoute: string) =>
                    `Le <a href="${rulesRoute}">regole agente</a> applicate da RuleBot devono essere rimosse dal tuo spazio di lavoro prima di poter rimuovere questo agente.`,
                unableToCloseAccountTitle: 'Impossibile chiudere l’account',
                unableToCloseAccountPrompt: (rulesRoute: string) =>
                    `Le <a href="${rulesRoute}">regole agente</a> applicate da RuleBot devono essere rimosse dal tuo spazio di lavoro prima di poter chiudere questo account.`,
                unableToDeleteAgentTitle: 'Impossibile eliminare l’agente',
                unableToDeleteAgentPrompt: (rulesRoute: string) =>
                    `Le <a href="${rulesRoute}">regole agente</a> applicate da RuleBot devono essere rimosse dal tuo spazio di lavoro prima di poter eliminare questo agente.`,
                unableToChangeRoleTitle: 'Impossibile modificare il ruolo',
                unableToChangeRolePrompt: (rulesRoute: string) =>
                    `Le <a href="${rulesRoute}">regole agente</a> applicate da RuleBot devono essere rimosse dal tuo spazio di lavoro prima di poter modificare il ruolo di questo agente.`,
                describeRuleTitle: 'Descrivi la regola che il tuo agente AI deve seguire',
                describeRuleHeadline: 'Descrivi la tua regola',
                disclaimer: 'Gli agenti IA possono commettere errori.',
                agentCreatedTitle: 'RuleBot è stato aggiunto al tuo spazio di lavoro!',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>Per applicare le tue regole dell’agente, abbiamo creato un agente per te e lo abbiamo aggiunto come amministratore del tuo spazio di lavoro.<br><br>Modifica i dettagli del tuo agente in <a href="${agentsRoute}">Account &gt; Agenti</a>.</muted-text>`,
                suggestionsTab: 'Suggerimenti',
                writeTab: 'Personalizzato',
                findSuggestion: 'Trova una regola',
                emptySuggestionsTitle: 'Nessun suggerimento disponibile',
                emptySuggestionsSubtitle: 'Prova a scrivere la tua regola.',
                revampSubtitle: 'Descrivi regole flessibili che vengono eseguite quando ne hai bisogno.',
                describeRuleForConcierge: 'Descrivi la tua regola e Concierge la creerà',
                gotIt: 'Capito',
                createRule: 'Crea regola',
                saveAnyway: 'Salva comunque',
                checkingRule: 'Verifica della tua regola in corso...',
                standardRuleExplanation: 'Una regola standard può farlo senza un agente e puoi controllarla prima di salvarla.',
                useStandardRule: 'Usa regola standard',
                fallbackBanner:
                    'Questa non è una regola standard, quindi abbiamo creato una regola agente. Le regole agente vengono eseguite quando una spesa o un report viene creato o aggiornato.',
                fallbackBannerWithExplanation: (explanation: string) =>
                    `Questa non è una regola standard, quindi abbiamo creato una regola agente. Le regole agente vengono eseguite quando una spesa o un report viene creato o aggiornato. ${explanation}`,
            },
            tabs: {
                general: 'Generale',
                cardRestrictions: 'Limitazioni carta',
                expenseDefaults: 'Impostazioni predefinite spese',
                requireFields: 'Requisiti del campo',
                flagForReview: 'Contrassegna per revisione',
                agents: 'Agenti',
            },
            bulkActions: {
                deleteMultiple: () => ({
                    one: 'Elimina regola',
                    other: 'Elimina regole',
                }),
                deleteMultipleConfirmation: () => ({
                    one: 'Sei sicuro di voler eliminare questa regola?',
                    other: 'Sei sicuro di voler eliminare queste regole?',
                }),
            },
            generalTab: {
                title: 'Regole di base',
                subtitle: 'Regole comuni per controllare le spese',
                expensesOlderThan: 'Contrassegna le spese più vecchie di',
                expensesAboveAmount: 'Segnala le spese sopra l’importo',
                flagReceiptLineItems: 'Contrassegna le voci della ricevuta',
                receiptRequirements: 'Richiedi ricevute',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `Normale oltre ${regularAmount}, dettaglio oltre ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `Importo regolare superiore a ${regularAmount}, non richiede dettagli articolo`;
                    }
                    if (itemizedAmount) {
                        return `Non richiedere ricevute ordinarie, dettagliate sopra ${itemizedAmount}`;
                    }
                    return 'Non richiedere ricevute';
                },
                requireFieldsForAllExpenses: 'Rendi obbligatori i campi per tutte le spese',
                cashExpenses: 'Spese in contanti',
                cashExpensesReimbursableByDefault: 'Rimborsabile per impostazione predefinita',
                cashExpensesNonReimbursableByDefault: 'Non rimborsabile per impostazione predefinita',
                cashExpensesAlwaysReimbursable: 'Sempre rimborsabile',
                cashExpensesAlwaysNonReimbursable: 'Sempre non rimborsabile',
                billableExpenses: 'Spese fatturabili',
                billableExpensesBillable: 'Contanti e carta di credito fatturabili',
                billableExpensesNonBillable: 'Contanti e carta di credito non fatturabili',
            },
            requireReceipts: {
                title: 'Richiedi ricevute',
                description: 'Richiedi ricevute quando la spesa supera questo importo, salvo eccezioni definite da una regola di categoria.',
                requireReceipt: 'Richiedi ricevuta',
                requireItemizedReceipt: 'Richiedi ricevuta dettagliata',
                requireAboveAmount: 'Richiedi importo superiore',
                saveRule: 'Salva regola',
                emptyAmountError: 'Inserisci un importo valido prima di salvare',
                receiptAmountGreaterThanItemizedError: 'L’importo della ricevuta richiesta non può essere superiore all’importo della ricevuta analitica richiesta.',
            },
            requireFields: {title: 'Rendi obbligatori i campi per tutte le spese', category: 'Categoria', tag: 'Etichetta', save: 'Salva regola'},
            newRule: {
                title: 'Nuova regola',
                subtitle: 'Che cosa vuoi fare?',
                startWithTemplate: 'Inizia con un modello',
                restrictCardSpend: 'Limita spesa carta',
                restrictCardSpendDescription: 'Blocca o limita la spesa al punto vendita',
                applyExpenseDefaults: 'Applica impostazioni predefinite spese',
                applyExpenseDefaultsDescription: 'Aggiorna i campi automaticamente',
                flagForReview: 'Contrassegna per revisione',
                flagForReviewDescription: 'Avvisa quando le tue condizioni sono soddisfatte',
                requireFields: 'Richiedi campi',
                requireFieldsDescription: 'Ricevute, categorie, ecc.',
                describeItBelow: 'Oppure descrivila qui sotto',
                describeRulePlaceholder: 'Blocca tutte le spese superiori a 2.000 $',
                selectTemplateOrDescribe: 'Seleziona un modello o descrivi una regola per continuare',
                describe: 'Descrivi',
                describeRule: 'Descrivi la tua regola con parole semplici e Concierge la creerà per te',
                describeRuleInputLabel: 'Descrivi la regola',
                promptErrors: {
                    unsupported: 'Questa regola non è ancora supportata: ci stiamo lavorando. Per ora prova una regola diversa.',
                    unintelligible: 'Prova a formulare la regola così: se le spese superano i 100 $, richiedi una ricevuta.',
                    multipleRules: 'Una regola alla volta, per favore: prova a descrivere una singola regola, ad esempio bloccare gli acquisti al dettaglio su tutte le carte.',
                    categoryHasRule: "Questa categoria ha già una regola. Modifica la regola esistente o descrivi una regola per un'altra categoria.",
                },
                impossible: {
                    noTrigger: 'Le regole non possono iniziare da quell’evento.',
                    noCapability: 'Le regole non possono farlo.',
                    missingData: 'Expensify non ha queste informazioni.',
                    retroactive: 'Le regole si applicano solo alla nuova attività.',
                    historyLimit: 'Le regole non possono risalire così indietro.',
                    useSuggestion: 'Usa il suggerimento',
                    explanationWithSuggestion: (explanation: string) => `${explanation} Prova invece il suggerimento qui sotto:`,
                },
                quotedText: (text: string) => `"${text}"`,
                createAnyway: 'Crea comunque',
            },
            expenseDefaultsTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condizione',
                tableColumnRule: 'Regola',
                findRule: 'Trova regola',
                rename: 'Rinomina',
                update: 'Aggiorna',
                merchantTypeIs: (merchantType: string) => `Il tipo di esercente è "${merchantType}"`,
                categoryIs: (category: string) => `La categoria è "${category}"`,
                tagIs: (tag: string) => `Il tag è "${tag}"`,
                merchantContains: (merchant: string) => `L'esercente contiene "${merchant}"`,
                merchantExactlyMatches: (merchant: string) => `L’esercente corrisponde esattamente a "${merchant}"`,
                currencyIs: (currency: string) => `La valuta è "${currency}"`,
                cardIs: (card: string) => `La carta è "${card}"`,
                taxRateIs: (taxRate: string) => `L’aliquota fiscale è “${taxRate}”`,
                submitterIs: (submitter: string) => `Chi ha inviato è "${submitter}"`,
                reimbursableIs: (reimbursable: string) => `Rimborsabile è "${reimbursable}"`,
                billableIs: (billable: string) => `Fatturabile è "${billable}"`,
                dateIs: (comparison: string) => `La data è ${comparison}`,
                amountIs: (comparison: string) => `L’importo è ${comparison}`,
                hasValue: (value: string) => `Ha "${value}"`,
                doesNotHaveValue: (value: string) => `Non contiene "${value}"`,
            },
            merchantTypeRule: {merchantType: 'Tipo di esercente', saveRule: 'Salva regola', confirmErrorCategory: 'Seleziona una categoria.'},
            requireFieldsTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condizione',
                tableColumnRule: 'Regola',
                findRule: 'Trova regola',
                conditionCategoryIs: (category: string) => `La categoria è "${category}"`,
                requireDescription: 'Descrizione obbligatoria',
                requireAttendees: 'Richiedi partecipanti',
                requireItemizedReceipt: 'Richiedi ricevuta dettagliata',
                requireItemizedReceiptOver: (amount: string) => `Richiedi ricevuta dettagliata per importi superiori a ${amount}`,
                requireReceiptOver: (amount: string) => `Richiedi ricevuta sopra ${amount}`,
                requireReceipt: 'Richiedi ricevuta',
                doNotRequireReceipt: 'Non richiedere ricevuta',
                doNotRequireItemizedReceipt: 'Non richiedere ricevuta dettagliata',
                typeLabel: 'Richiedi',
            },
            requireFieldsEmptyState: {
                title: 'Individua subito i dettagli mancanti',
                subtitle: 'Rendi obbligatori o facoltativi i campi spesa per categorie specifiche.',
                cta: 'Crea regola di obbligatorietà del campo',
            },
            requireFieldsRule: {
                title: 'Requisiti del campo',
                subtitle: 'Richiedi campi specifici per le spese oppure rinuncia a renderli obbligatori.',
                itemizedReceipt: 'Ricevuta dettagliata',
                saveRule: 'Salva regola',
                confirmErrorCategory: 'Seleziona una categoria.',
                requireDirection: 'Richiedi',
                doNotRequireDirection: 'Non richiedere',
                doTheFollowing: 'Esegui quanto segue:',
                confirmErrorDoNotRequireField: 'Seleziona almeno un campo.',
                receiptDisabledWhenItemizedRequired: 'Le ricevute sono sempre obbligatorie quando sono richieste anche le ricevute con dettaglio.',
                itemizedDisabledWhenReceiptWaived: 'Le ricevute dettagliate non sono richieste se non è richiesta alcuna ricevuta.',
            },
            flagForReviewTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condizione',
                tableColumnRule: 'Regola',
                findRule: 'Trova regola',
                typeLabel: 'Segnala',
                conditionCategoryAndAmount: (category: string, amount: string) => `La categoria è "${category}" e l'importo è superiore a ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `La categoria è "${category}" e il totale giornaliero della categoria è superiore a ${amount}`,
                flagForReview: 'Contrassegna per revisione',
            },
            flagForReviewEmptyState: {
                title: 'Metti in evidenza le spese che richiedono un controllo più accurato',
                subtitle: 'Avvisa gli approvatori quando alcune spese meritano un controllo aggiuntivo.',
                cta: 'Crea regola di contrassegno',
            },
            flagForReviewRule: {
                title: 'Contrassegna per revisione',
                subtitle: 'Avvisa gli approvatori quando sono soddisfatte le seguenti condizioni.',
                saveRule: 'Salva regola',
                confirmErrorCategory: 'Seleziona una categoria.',
                confirmErrorAmount: 'Inserisci un importo.',
                thenFlagForReview: 'Poi segnala per revisione quando:',
                thenDoTheFollowing: 'Poi procedi così:',
                flagType: 'Tipo di segnalazione',
                flagTypeWarning: 'Avviso',
                flagTypeWarningDescription: 'Al segnalante verrà mostrato un avviso, ma potrà comunque inviare la spesa',
            },
            agentRulesEmptyState: {title: 'Nessuna regola agente aggiunta', subtitle: 'Crea una regola per automatizzare le policy del tuo workspace.', cta: 'Aggiungi regola IA'},
            categoriesDisabledEmptyState: {title: 'Le categorie non sono abilitate', subtitle: 'Attiva le categorie per avere un maggiore controllo sulle tue spese.'},
            taxesDisabledEmptyState: {title: 'Le imposte non sono abilitate', subtitle: 'Abilita le imposte per documentare e recuperare quelle ammissibili.', cta: 'Abilita imposte'},
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: 'Riscuoti',
                    description: 'Per i team che desiderano automatizzare i propri processi.',
                },
                corporate: {
                    label: 'Controllo',
                    description: 'Per le organizzazioni con requisiti avanzati.',
                },
                submit2026: {
                    label: 'Invia',
                    description: 'Per i dipendenti che desiderano inviare le spese al proprio datore di lavoro.',
                },
            },
            description: 'Scegli il piano più adatto a te.',
            subscriptionLink: 'Scopri di più',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `Ti sei impegnato per 1 membro attivo nel piano Control fino al termine dell’abbonamento annuale, il ${annualSubscriptionEndDate}. Puoi passare all’abbonamento a consumo e effettuare il downgrade al piano Collect a partire dal ${annualSubscriptionEndDate} disattivando il rinnovo automatico in`,
                other: `Ti sei impegnato per ${count} membri attivi nel piano Control fino alla fine dell’abbonamento annuale, il ${annualSubscriptionEndDate}. Puoi passare all’abbonamento a consumo e effettuare il downgrade al piano Collect a partire dal ${annualSubscriptionEndDate} disattivando il rinnovo automatico in`,
            }),
            subscriptions: 'Abbonamenti',
        },
        hr: {
            connectionsSubtitle:
                'Collega il tuo sistema HR per sincronizzare i dati dei dipendenti, abbinare automaticamente i rimborsi alle persone giuste e mantenere le spese del tuo team accurate senza lavoro manuale.',
            alreadyConnectedTitle: 'Impossibile connettersi a più piattaforme HR',
            alreadyConnectedPrompt: 'Devi disconnettere la tua attuale piattaforma HR prima di collegarne un’altra.',
            connectionDescription: (providerName: string) => `Collega ${providerName} per mantenere sincronizzate le approvazioni dei dipendenti con il tuo spazio di lavoro.`,
            providerApprovalMode: (providerName: string) => `Modalità di approvazione ${providerName}`,
            providerFinalApprover: (providerName: string) => `Approvatore finale ${providerName}`,
            syncing: 'Sincronizzazione dipendenti',
            approvalModeDescription: (providerName: string) => `I membri e i responsabili sono configurati per la sincronizzazione con ${providerName}.`,
            approvalModeDescriptions: {
                basic: 'Tutti gli utenti inviano a una singola persona per l’elaborazione e l’approvazione.',
                manager: (providerName: string) => `I dipendenti inviano i report al proprio responsabile diretto configurato in ${providerName}.`,
                custom: 'Imposterò manualmente i flussi di approvazione in Expensify.',
            },
            syncStageName: (stage: PolicyConnectionSyncStage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return 'Sincronizzazione dei dipendenti Gusto';
                    case 'gustoSyncLoadData':
                        return 'Caricamento dei dati da Gusto';
                    case 'gustoSyncProvisioning':
                        return 'Provisioning dei dipendenti nella policy';
                    case 'zenefitsSyncTitle':
                        return 'Sincronizzazione dipendenti TriNet';
                    case 'zenefitsSyncLoadData':
                        return 'Caricamento dei dati da TriNet';
                    case 'zenefitsSyncProvisioning':
                        return 'Provisioning dei dipendenti nella policy';
                    case 'jobDone':
                        return 'In attesa del caricamento dei dati importati';
                    default: {
                        return `Traduzione mancante per la fase: ${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 dipendente',
                    other: (count: number) => `${count} dipendenti`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Connesso. ${setupLink ? `<a href="${setupLink}">Completa la configurazione</a>` : 'Completa configurazione'} per importare i dipendenti.</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: 'Gruppi',
                    description: 'Scegli i gruppi di dipendenti che vuoi sincronizzare con questo spazio di lavoro',
                    staleSelectionError: (providerName: string) =>
                        `Alcuni dei gruppi che hai selezionato non esistono più in ${providerName}, quindi i rispettivi dipendenti hanno smesso di sincronizzarsi.`,
                    updateSelectionLink: 'Aggiorna i tuoi gruppi.',
                    noGroupsFound: 'Nessun gruppo trovato',
                    noGroupsFoundDescription:
                        'Al momento non ci sono gruppi da selezionare. Salva senza selezionare gruppi per sincronizzare tutti i dipendenti oppure sincronizza di nuovo la connessione quando esisteranno nuovi gruppi.',
                    unnamedGroup: (groupID: string) => `Gruppo senza nome (${groupID})`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle:
                'Connetti il tuo sistema di recruiting per sincronizzare i dati dei candidati, abbinare automaticamente i rimborsi alle persone giuste e mantenere le spese del team accurate senza lavoro manuale.',
            alreadyConnectedTitle: 'Impossibile connettersi a più piattaforme ATS',
            alreadyConnectedPrompt: 'Devi disconnettere il tuo ATS attuale prima di collegarne un altro.',
            syncing: 'Sincronizzazione candidati',
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Connesso. ${setupLink ? `<a href="${setupLink}">Completa la configurazione</a>` : 'Completa configurazione'} per importare i candidati.</muted-text-label>`,
            importSettings: 'Impostazioni di importazione',
            defaultApprover: 'Approvatore predefinito',
            approverFields: {recruiter: 'Recruiter', recruitingCoordinator: 'Coordinatore recruiting', hiringManager: 'Responsabile delle assunzioni'},
            filters: {
                description: (providerName: string) => `Seleziona quali membri importare da ${providerName}. Puoi scegliere in base alle fasi lavorative, ai tag e alle sedi.`,
                stages: {
                    title: 'Fase lavoro',
                    description: 'Scegli la fase del processo di selezione dei candidati che vuoi sincronizzare con questo spazio di lavoro',
                    toggleTitle: 'Fasi del lavoro',
                    allSelected: 'Tutte le fasi del lavoro',
                },
                tags: {
                    title: 'Tag',
                    description: 'Scegli i tag dei candidati che vuoi sincronizzare con questo spazio di lavoro',
                    toggleTitle: 'Tag',
                    allSelected: 'Tutti i tag',
                },
                offices: {
                    title: 'Ufficio',
                    description: 'Scegli gli uffici dei candidati che vuoi sincronizzare con questo spazio di lavoro',
                    toggleTitle: 'Uffici',
                    allSelected: 'Tutti gli uffici',
                },
                enableJobStagesOrTags: 'Seleziona almeno una fase del lavoro o un tag per continuare',
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 candidato',
                    other: (count: number) => `${count} candidati`,
                }),
            },
            approverField: `Primo approvatore`,
            finalApprover: `Approvatore finale`,
            finalApproverOptional: 'Approvatore finale (facoltativo)',
            approvalModeDescription: (providerName: string) => `Imposta il responsabile delle approvazioni per i nuovi membri importati da ${providerName} in Expensify.`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `il loro ${fieldNames.slice(0, -1).join(', ')} o ${lastFieldName}` : `o il loro ${fieldNames.join('o il loro')}`;
                return `Scegli il primo approvatore per i tuoi candidati: ${fieldList} assegnato in ${providerName}.`;
            },
            approvalModeDescriptions: {
                basic: 'Scegli un solo approvatore',
                advanced: `Il recruiter o il coordinatore del candidato diventa il suo approvatore di spese`,
                custom: 'Imposta manualmente gli approvatori in Expensify',
            },
        },
        merge: {
            syncNow: 'Sincronizza ora',
            disconnect: 'Disconnetti',
            disconnectTitle: (providerName: string) => `Disconnetti ${providerName}`,
            disconnectPrompt: (providerName: string) => `Sei sicuro di voler disconnettere ${providerName}?`,
            lastSync: (relativeDate: string) => `Ultima sincronizzazione ${relativeDate}`,
            notSync: 'Non sincronizzato',
            syncError: (providerName: string) => `Impossibile connettersi a ${providerName}`,
            authenticationError: (providerName: string) => `Impossibile connettersi a ${providerName} a causa di una connessione scaduta.`,
            reconnect: 'Riconnetti',
            reconnectLink: 'Riconnetti.',
            notSet: 'Non impostato',
            completeSetup: 'Completa configurazione',
            approvalMode: 'Modalità di approvazione',
            finalApprover: 'Approvatore finale',
            approvalModes: {
                basic: 'Approvazione di base',
                manager: 'Approvazione del responsabile',
                custom: 'Approvazione personalizzata',
                advanced: 'Approvazione avanzata',
            },
            approvalModeWarningTitle: 'Cambiare modalità di approvazione?',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Sei sicuro di voler cambiare la modalità di approvazione per questo spazio di lavoro? Scopri di più sulle diverse modalità di flusso di lavoro abilitate per ${providerName} nel nostro <a href="${helpSiteURL}">sito di assistenza</a>.`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `La modifica della modalità di approvazione eliminerà tutti i flussi di approvazione esistenti. Scopri di più sulle diverse modalità di flusso di lavoro abilitate da ${providerName} nel nostro <a href="${helpSiteURL}">sito di assistenza</a>.`,
            approvalModeWarningConfirm: 'Cambia modalità di approvazione',
            syncingModalTitle: 'La tua connessione è in sincronizzazione',
            syncingModalDescription: "La prima connessione può richiedere un po' di tempo. Ti verrà notificato qualsiasi errore.",
            syncLimitReached: {title: 'Riprova domani', prompt: 'Hai raggiunto il limite di sincronizzazioni per oggi.'},
            syncResults: {
                title: (provider: string) => `Sincronizzazione ${provider} completata`,
                successTitle: (provider: string) => `Connessione ${provider} sincronizzata correttamente!`,
                added: 'Aggiunto',
                removed: 'Rimosso',
                skipped: 'Saltato',
            },
        },
        emptyDomain: {
            title: 'Migliora la tua sicurezza con i domini',
            subtitle: 'Richiedi ai membri del tuo dominio di accedere tramite accesso Single Sign-On, limita la creazione di space di lavoro e altro ancora.',
        },
        campfire: {
            campfireSetup: 'Configurazione di Campfire',
            enterCredentials: 'Inserisci la tua chiave API Campfire',
            howToFindAPIKey:
                '<strong>Trova la tua chiave API.</strong><ol><li>Accedi a Campfire</li><li>Vai a Impostazioni -> Chiavi API</li><li>Crea una chiave API</li><li>Incolla la chiave API qui sotto</li></ol>',
            entity: 'Entità',
            entitySelectDescription: 'Scegli l’entità in Campfire da cui vuoi importare i dati.',
            noEntitiesFound: 'Nessuna entità trovata',
            noEntitiesFoundDescription: "Aggiungi un'entità in Campfire e sincronizza di nuovo la connessione",
            noVendorsFoundDescription: 'Aggiungi fornitori in Campfire e sincronizza di nuovo la connessione',
            importDescription: 'Scegli quali configurazioni di codifica importare da Campfire.',
            accountTypesDescription: 'I tuoi account Campfire verranno importati come categorie.',
            enableNewAccountsTitle: 'Abilita i conti appena importati',
            enableNewAccountsDescription: 'I nuovi account Campfire saranno disponibili come categorie.',
            dimensionsImport: 'Tutte le dimensioni Campfire vengono importate come tag',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Campfire.',
            exportReimbursable: {label: 'Esporta le spese rimborsabili come', values: {VENDOR_BILL: {label: 'Fatture fornitori'}}},
            exportDate: {
                label: 'Data fattura fornitore',
                description: 'Usa questa data quando esporti i report in Campfire.',
                values: {
                    LAST_EXPENSE: {label: 'Data dell’ultima spesa', description: 'Data della spesa più recente nel report.'},
                    REPORT_EXPORTED: {label: 'Data di esportazione', description: 'Data in cui il report è stato esportato su Campfire.'},
                    REPORT_SUBMITTED: {label: 'Data di invio', description: "Data in cui il report è stato inviato per l'approvazione."},
                },
            },
            exportNonReimbursable: {label: 'Esporta le spese con carta aziendale come', values: {JOURNAL_ENTRY: {label: 'Scritture contabili'}}},
            defaultCompanyCardVendor: {
                label: 'Fornitore predefinito per tutte le carte aziendali',
                description: 'Scegli un fornitore Campfire predefinito per le spese che non vengono abbinate automaticamente.',
            },
            companyCardAccount: {label: 'Conto carta aziendale', description: 'Scegli dove esportare le transazioni della carta aziendale.'},
            noAccountsFound: 'Nessun account trovato',
            noAccountsFoundDescription: 'Aggiungi degli account in Campfire e sincronizza di nuovo la connessione',
            autoSyncDescription: 'Sincronizza Campfire ed Expensify automaticamente, ogni giorno. I report si sincronizzano in tempo reale.',
            accountingMethods: {
                label: 'Metodo di esportazione',
                description: 'Scegli quando esportare le spese.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate al momento dell’approvazione finale',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                },
            },
            autoCreateVendor: 'Crea automaticamente i fornitori',
            autoCreateVendorDescription: 'Crea automaticamente le anagrafiche fornitori dei dipendenti in Campfire se non esistono già.',
            syncReimbursedReports: 'Sincronizza i report rimborsati',
            syncReimbursedReportsDescription: 'Quando un resoconto viene pagato tramite ACH, verrà generato un pagamento di fattura in questo conto.',
            billPaymentAccount: {
                label: 'Conto per il pagamento delle fatture',
                description: 'Scegli il conto di compensazione Campfire credits quando Expensify contrassegna una fattura come pagata.',
            },
            syncExpensifyCardSettlements: 'Sincronizza le liquidazioni della Carta Expensify',
            settlementAccount: {label: 'Conto di regolamento Carta Expensify', description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Campfire.'},
            syncTravelBillingSettlements: 'Sincronizza le liquidazioni della fatturazione di viaggio consolidata',
            travelBillingSettlementAccount: {
                label: 'Conto di regolamento per la fatturazione di viaggio consolidata',
                description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Campfire.',
            },
            travelBillingPayableAccount: {label: 'Conto debiti per fatturazione viaggi consolidata'},
            exportToMultipleAccounts: 'Configura l’esportazione su più conti',
            cardProgramAccount: {
                label: 'Conto del programma carta',
                description: 'Ignora il conto spazio di lavoro per questi programmi di carta.',
                descriptionLevel2: 'Ignora il conto dello spazio di lavoro per questo programma di carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tutti i programmi usano il conto predefinito';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programma con conto personalizzato`;
                    }
                    return `${customAccountsCount} programmi con conti personalizzati`;
                },
            },
            cardAccount: {
                label: 'Conto per carta',
                description: 'Sostituisci il conto del programma per le singole carte.',
                descriptionLevel2: 'Sostituisci il conto del programma per queste carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tutte le carte usano conti di programma';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} carta con conto personalizzato`;
                    }
                    return `${customAccountsCount} carte con conti personalizzati`;
                },
            },
        },
        digits: {
            entity: 'Entità',
            updateCurrencyTitle: 'Aggiornare la valuta dello spazio di lavoro?',
            updateCurrencyPrompt: 'Digits è attualmente disponibile solo per le aziende con sede negli Stati Uniti che operano in USD.',
            importDescription: 'Scegli quali configurazioni Digits importare.',
            accountTypesDescription: 'I tuoi conti Digits verranno importati come categorie.',
            enableNewAccountsTitle: 'Abilita i conti appena importati',
            enableNewAccountsDescription: 'I nuovi conti Digits saranno disponibili come categorie.',
            dimensionsImport: 'Tutte le dimensioni Digits vengono importate come tag.',
            departments: 'Reparti',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Digits.',
            exportReimbursable: {label: 'Esporta le spese rimborsabili come', values: {VENDOR_BILL: {label: 'Fatture fornitori'}}},
            exportDate: {
                label: 'Data fattura fornitore',
                description: 'Usa questa data quando esporti i report in Digits.',
                values: {
                    LAST_EXPENSE: {label: "Data dell'ultima spesa", description: 'Data della spesa più recente nel rapporto.'},
                    REPORT_EXPORTED: {label: 'Data di esportazione', description: 'Data in cui il report è stato esportato su Digits.'},
                    REPORT_SUBMITTED: {label: 'Data di invio', description: "Data di invio del rapporto per l'approvazione."},
                },
            },
            exportNonReimbursable: {label: 'Esporta le spese della carta aziendale come', values: {TRANSACTION: {label: 'Transazioni'}}},
            defaultCompanyCardVendor: {
                label: 'Fornitore predefinito per tutte le carte aziendali',
                description: 'Scegli un fornitore Digits predefinito per le spese che non vengono abbinate automaticamente.',
            },
            companyCardAccount: {label: 'Conto con carta aziendale', description: 'Scegli dove esportare le transazioni delle carte aziendali.'},
            noVendorsFound: 'Nessun fornitore trovato',
            noVendorsFoundDescription: 'Aggiungi i fornitori in Digits e sincronizza di nuovo la connessione',
            noAccountsFound: 'Nessun conto trovato',
            noAccountsFoundDescription: 'Aggiungi conti bancari o carte di credito in Digits e sincronizza di nuovo la connessione',
            noBankAccountsFoundDescription: 'Aggiungi i conti bancari in Digits e sincronizza di nuovo la connessione',
            noPayableAccountsFoundDescription: 'Aggiungi per favore conti di carte di credito o di passività correnti in Digits e sincronizza di nuovo la connessione',
            autoSyncDescription: 'Sincronizza automaticamente Digits ed Expensify ogni giorno. I report si sincronizzano in tempo reale.',
            accountingMethods: {
                label: 'Metodo di esportazione',
                description: 'Scegli quando esportare le spese.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate una volta approvate definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                },
            },
            syncReimbursedReports: 'Sincronizza i report rimborsati',
            syncReimbursedReportsDescription: 'Quando un report viene pagato tramite ACH o contrassegnato come pagato, in questo conto verrà generato un pagamento di fattura.',
            billPaymentAccount: {label: 'Conto per il pagamento delle bollette', description: 'Scegli da dove pagare le fatture e creeremo il pagamento in Digits.'},
            syncExpensifyCardSettlements: 'Sincronizza i regolamenti della Carta Expensify',
            settlementAccount: {label: 'Conto di regolamento Carta Expensify', description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Digits.'},
            syncTravelBillingSettlements: 'Sincronizza le liquidazioni di fatturazione viaggio consolidata',
            travelBillingSettlementAccount: {
                label: 'Conto di regolamento per fatturazione di viaggio consolidata',
                description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Digits.',
            },
            travelBillingPayableAccount: {label: 'Conto passivo per fatturazione di viaggio consolidata'},
            missingSettlementAccount: (accountName: string) => `Le regolazioni non verranno sincronizzate finché non scegli ${accountName}.`,
            exportToMultipleAccounts: "Configura l'esportazione su più conti",
            cardProgramAccount: {
                label: 'Conto del programma carte',
                description: 'Sostituisci il conto della workspace per questi programmi carta.',
                descriptionLevel2: 'Sostituisci il conto dell’area di lavoro per questo programma di carte.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Tutti i programmi usano il conto predefinito';
                    }
                    return {
                        one: `${count} programma con conto personalizzato`,
                        other: `${count} programmi con conti personalizzati`,
                    };
                },
            },
            cardAccount: {
                label: 'Conto per carta',
                description: 'Sostituisci il conto del programma per le singole carte.',
                descriptionLevel2: 'Sostituisci il conto del programma per queste carte.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Tutte le carte usano conti del programma';
                    }
                    return {
                        one: `${count} carta con conto personalizzato`,
                        other: `${count} carte con conti personalizzati`,
                    };
                },
            },
        },
        odoo: {
            odooSetup: 'Configurazione Odoo',
            enterCredentials: 'Inserisci il tuo URL Odoo e la chiave API',
            howToFindAPIKey:
                '<strong>Come trovare la tua chiave API.</strong><ol><li>Accedi a Odoo</li><li>Vai a Il mio profilo -> Sicurezza account</li><li>Fai clic su Nuova chiave API</li><li>Conferma la password, dai alla chiave un nome descrittivo e imposta Durata su Chiave persistente. Se Odoo richiede un ambito, scegli RPC</li><li>Copia la chiave API da Odoo e incollala qui sotto</li></ol>',
            persistentKeyNote:
                'Solo gli amministratori Odoo possono scegliere Chiave persistente. Gli altri utenti possono scegliere al massimo 3 mesi, così la loro chiave scade e devono riconnettersi con una nuova.',
            odooURL: 'URL Odoo',
            odooURLHint: 'Ad esempio, https://acme.odoo.com',
            invalidURL: 'Inserisci un URL Odoo valido, ad esempio https://acme.odoo.com',
            company: 'Azienda',
            companySelectDescription: 'Scegli l’azienda in Odoo da cui vuoi importare i dati.',
            noCompaniesFound: 'Nessuna azienda trovata',
            noCompaniesFoundDescription: 'Aggiungi un’azienda in Odoo e sincronizza di nuovo la connessione',
            importDescription: 'Scegli quali configurazioni di codifica importare da Odoo.',
            accountTypesDescription: 'I conti delle spese, delle attività correnti e delle immobilizzazioni di Odoo verranno importati come categorie.',
            enableNewAccountsTitle: 'Abilita i conti appena importati',
            enableNewAccountsDescription: 'I nuovi conti Odoo saranno disponibili come categorie.',
            analyticPlansImport: 'I piani analitici di Odoo che attivi vengono importati come tag',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Odoo.',
            exportReimbursable: {label: 'Esporta le spese rimborsabili come', values: {VENDOR_BILL: {label: 'Fatture fornitori'}}},
            exportDate: {
                label: 'Data fattura fornitore',
                description: 'Usa questa data quando esporti i report in Odoo.',
                values: {
                    LAST_EXPENSE: {label: 'Data dell’ultima spesa', description: 'Data della spesa più recente nel report.'},
                    REPORT_EXPORTED: {label: 'Data di esportazione', description: 'Data in cui il report è stato esportato su Odoo.'},
                    REPORT_SUBMITTED: {label: 'Data di invio', description: "Data in cui il report è stato inviato per l'approvazione."},
                },
            },
            exportNonReimbursable: {label: 'Esporta le spese con carta aziendale come', values: {JOURNAL_ENTRY: {label: 'Scritture contabili'}}},
            companyCardAccount: {label: 'Conto carta aziendale', description: 'Scegli dove esportare le transazioni della carta aziendale.'},
            noVendorsFoundDescription: 'Aggiungi fornitori in Odoo e sincronizza di nuovo la connessione',
            noAccountsFound: 'Nessun account trovato',
            noAccountsFoundDescription: 'Aggiungi degli account in Odoo e sincronizza di nuovo la connessione',
            defaultCompanyCardVendor: {
                label: 'Fornitore predefinito della carta aziendale',
            },
        },
        zohoBooks: {
            organization: 'Organizzazione Zoho Books',
            organizationSelectDescription: 'Scegli l’organizzazione in Zoho Books da cui desideri importare i dati.',
            noOrganizationsFound: 'Nessuna organizzazione trovata',
            noOrganizationsFoundDescription: 'Aggiungi un’organizzazione in Zoho Books e sincronizza di nuovo la connessione',
            multiLocationNotSupported: 'Le organizzazioni con più sedi non sono ancora supportate',
            importDescription: 'Scegli quali configurazioni di codifica importare da Zoho Books.',
            accountTypesDescription: 'I tuoi conti Zoho Books verranno importati come categorie.',
            enableNewAccountsTitle: 'Abilita i nuovi conti importati',
            enableNewAccountsDescription: 'I nuovi account Zoho Books saranno disponibili come categorie.',
            reportingTagsImport: 'Tutte le etichette dei report di Zoho Books vengono importate come etichette',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Zoho Books.',
            exportReimbursable: {label: 'Esporta le spese rimborsabili come', values: {VENDOR_BILL: {label: 'Fatture fornitori'}}},
            exportDate: {
                label: 'Data fattura fornitore',
                description: 'Usa questa data quando esporti i report in Zoho Books.',
                values: {
                    LAST_EXPENSE: {label: 'Data dell’ultima spesa', description: 'Data della spesa più recente nel report.'},
                    REPORT_EXPORTED: {label: 'Data di esportazione', description: 'Data in cui il report è stato esportato su Zoho Books.'},
                    REPORT_SUBMITTED: {label: 'Data di invio', description: "Data in cui il report è stato inviato per l'approvazione."},
                },
            },
            exportNonReimbursable: {label: 'Esporta le spese con carta aziendale come', values: {EXPENSE: {label: 'Spese'}}},
            defaultCompanyCardVendor: {
                label: 'Fornitore predefinito per tutte le carte aziendali',
                description: 'Scegli un fornitore Zoho Books predefinito per le spese che non vengono abbinate automaticamente.',
            },
            companyCardAccount: {label: 'Conto carta aziendale', description: 'Scegli dove esportare le transazioni della carta aziendale.'},
            exportToMultipleAccounts: 'Configura l’esportazione su più conti',
            cardProgramAccount: {
                label: 'Conto del programma carta',
                description: 'Ignora il conto spazio di lavoro per questi programmi di carta.',
                descriptionLevel2: 'Ignora il conto dello spazio di lavoro per questo programma di carte.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Tutti i programmi usano il conto predefinito';
                    }
                    return {
                        one: `${count} programma con conto personalizzato`,
                        other: `${count} programmi con conti personalizzati`,
                    };
                },
            },
            cardAccount: {
                label: 'Conto per carta',
                description: 'Sostituisci il conto del programma per le singole carte.',
                descriptionLevel2: 'Sostituisci il conto del programma per queste carte.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Tutte le carte usano conti di programma';
                    }
                    return {
                        one: `${count} carta con conto personalizzato`,
                        other: `${count} carte con conti personalizzati`,
                    };
                },
            },
            noVendorsFoundDescription: 'Aggiungi fornitori in Zoho Books e sincronizza di nuovo la connessione',
            noAccountsFound: 'Nessun account trovato',
            noAccountsFoundDescription: 'Aggiungi degli account in Zoho Books e sincronizza di nuovo la connessione',
            autoSyncDescription: 'Sincronizza automaticamente Zoho Books ed Expensify ogni giorno. I report si sincronizzano in tempo reale.',
            accountingMethods: {
                label: 'Metodo di esportazione',
                description: 'Scegli quando esportare le spese.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate dopo l’approvazione finale',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                },
            },
            syncReimbursedReports: 'Sincronizza i report rimborsati',
            syncReimbursedReportsDescription: 'Quando un report viene pagato tramite ACH, in questo conto verrà generato un pagamento di fattura.',
            billPaymentAccount: {
                label: 'Conto per il pagamento delle fatture',
                description: 'Scegli il conto di compensazione che Zoho Books accredita quando Expensify contrassegna una fattura come pagata.',
            },
            syncExpensifyCardSettlements: 'Sincronizza le chiusure della Carta Expensify',
            settlementAccount: {label: 'Conto di regolamento Carta Expensify', description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Zoho Books.'},
            syncTravelBillingSettlements: 'Sincronizza i regolamenti di fatturazione viaggio consolidata',
            travelBillingSettlementAccount: {
                label: 'Conto di regolamento per fatturazione viaggio consolidata',
                description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Zoho Books.',
            },
            travelBillingPayableAccount: {label: 'Conto passivo per fatturazione di viaggio consolidata'},
        },
        businessCentral: {
            businessCentralSetup: 'Configurazione Dynamics 365 Business Central',
            prerequisitesTitle: 'Prima di connetterti...',
            followSteps: 'Segui i passaggi nelle nostre istruzioni Come fare: Connettersi a Dynamics 365 Business Central',
            enterCredentials: 'Inserisci i tuoi dati di Dynamics 365 Business Central',
            helpArticle: `<muted-text>Fai riferimento a questo <a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">articolo della guida</a> per trovare queste informazioni.</muted-text>`,
            subsidiary: 'Filiale',
            subsidiarySelectDescription: 'Seleziona la consociata Dynamics 365 Business Central da sincronizzare con questo spazio di lavoro.',
            noCompaniesFound: 'Nessuna azienda trovata',
            noCompaniesFoundDescription: "Aggiungi un'azienda in Dynamics 365 Business Central e sincronizza di nuovo la connessione",
            noVendorsFoundDescription: 'Aggiungi i fornitori in Business Central e sincronizza di nuovo la connessione',
            importDescription: 'Scegli quali configurazioni di codifica importare da Dynamics 365 Business Central.',
            items: 'Articoli',
            enableNewCategories: 'Abilita le categorie appena importate',
            exportDescription: 'Configura come i dati di Expensify vengono esportati in Dynamics 365 Business Central.',
            exportDate: {
                label: 'Data della transazione',
                description: 'Usa questa data quando esporti i report su Dynamics 365 Business Central.',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: "Data dell'ultima spesa",
                        description: 'Data della spesa più recente riportata nel report.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data di esportazione',
                        description: 'Data di esportazione del report a Dynamics 365 Business Central.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data di invio',
                        description: "Data di invio del report per l'approvazione.",
                    },
                },
            },
            exportReimbursable: 'Esporta le spese rimborsabili come',
            exportNonReimbursable: 'Esporta le spese della carta aziendale come',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: 'Giornale generale',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: 'Fatture di acquisto',
            },
            reimbursableAccount: {
                label: 'Conto spese rimborsabili',
                description: 'Scegli dove esportare le spese rimborsabili.',
            },
            defaultCompanyCardVendor: {
                label: 'Fornitore predefinito della carta aziendale',
                description:
                    'Scegli un fornitore predefinito di Dynamics 365 Business Central per le spese che non vengono abbinate automaticamente. Il fornitore è facoltativo per le esportazioni del giornale generale quando è impostato un conto carta aziendale.',
            },
            companyCardAccount: {
                label: 'Conto carta aziendale',
                description: 'Scegli dove esportare le transazioni della carta aziendale.',
            },
            exportToMultipleAccounts: 'Configura l’esportazione su più conti',
            cardProgramAccount: {
                label: 'Conto del programma carta',
                description: 'Ignora il conto spazio di lavoro per questi programmi di carta.',
                descriptionLevel2: 'Ignora il conto dello spazio di lavoro per questo programma di carte.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Tutti i programmi usano il conto predefinito';
                    }
                    return {
                        one: `${count} programma con conto personalizzato`,
                        other: `${count} programmi con conti personalizzati`,
                    };
                },
            },
            cardAccount: {
                label: 'Conto per carta',
                description: 'Sostituisci il conto del programma per le singole carte.',
                descriptionLevel2: 'Sostituisci il conto del programma per queste carte.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Tutte le carte usano conti di programma';
                    }
                    return {
                        one: `${count} carta con conto personalizzato`,
                        other: `${count} carte con conti personalizzati`,
                    };
                },
            },
            paymentMethod: {
                label: 'Metodo di pagamento',
                description: 'Scegli un metodo di pagamento per le fatture di acquisto, così Dynamics 365 Business Central può riconciliarle con la tua banca.',
            },
            noBankAccountsFound: 'Nessun conto bancario trovato',
            noBankAccountsFoundDescription: 'Aggiungi conti bancari in Dynamics 365 Business Central e sincronizza di nuovo la connessione',
            noPaymentMethodsFound: 'Nessun metodo di pagamento trovato',
            noPaymentMethodsFoundDescription: 'Aggiungi metodi di pagamento in Dynamics 365 Business Central e sincronizza di nuovo la connessione',
            advanced: {
                autoSyncDescription: 'Sincronizza Dynamics 365 Business Central ed Expensify automaticamente, ogni giorno. I report si sincronizzano in tempo reale.',
                accountingMethods: {
                    label: 'Metodo di esportazione',
                    description: 'Scegli quando esportare le spese.',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Competenza',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contanti',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Le spese anticipate verranno esportate al momento dell’approvazione finale',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Le spese anticipate verranno esportate al momento del pagamento',
                    },
                },
                postingMode: {
                    label: 'Modalità di registrazione',
                    description: 'Scegli se le registrazioni vengono contabilizzate automaticamente o richiedono prima una revisione manuale.',
                    note: 'Nota: Expensify registra ogni giornale aperto nel batch di giornale generale che hai scelto nella pagina Expensify Setup di Business Central, non solo quelli che ha creato. Usa un batch dedicato solo a Expensify.',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: 'Crea e registra',
                            description: 'Registra automaticamente le scritture nella contabilità generale al momento dell’esportazione',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: 'Solo crea',
                            description: 'Registra manualmente le scritture in Dynamics 365 Business Central dopo l’esportazione',
                        },
                    },
                },
                autoCreateEntities: 'Crea automaticamente dipendenti/fornitori',
                exportToNextOpenPeriod: 'Esporta nel prossimo periodo aperto',
                exportToNextOpenPeriodDescription: 'Quando un report ha una data in un periodo chiuso di Dynamics 365 Business Central, viene esportato nel periodo aperto successivo.',
                syncReimbursedReports: 'Sincronizza i report rimborsati',
                syncReimbursedReportsDescription: 'Quando un report viene pagato tramite ACH, in questo conto verrà generata una riga di prima nota generale.',
                reimbursementBankAccount: {label: 'Conto bancario di pagamento', description: 'Scegli da dove pagare le fatture e creeremo il pagamento in Dynamics 365 Business Central.'},
                syncExpensifyCardSettlements: 'Sincronizza le liquidazioni della Carta Expensify',
                settlementsBankAccount: {
                    label: 'Conto di regolamento Carta Expensify',
                    description: 'Scegli il tuo conto di regolamento e creeremo il pagamento in Dynamics 365 Business Central.',
                },
            },
            accountsDescription: 'I tuoi conti Dynamics 365 Business Central verranno importati come categorie.',
            dimensionsImportAsTags: 'Tutte le dimensioni di Dynamics 365 Business Central vengono importate come tag',
            customers: 'Clienti',
            projects: 'Progetti',
            projectsAndCustomersCannotBeEnabled: 'Impossibile abilitare Progetti e Clienti',
            projectsAndCustomersCannotBeEnabledDescription: 'Progetti e clienti possono essere abilitati solo se l’opzione di esportazione è “Fattura di acquisto”',
            enableNewCategoriesDescription: 'I nuovi account Dynamics 365 Business Central saranno disponibili come categorie.',
        },
        count: {
            workspace: 'Spazio di lavoro',
            importDescription: 'Scegli quali configurazioni di codifica importare da COUNT.',
            accountTypesDescription: 'I tuoi conti spese COUNT attivi verranno importati come categorie.',
            enableNewAccountsTitle: 'Attiva i conti appena importati',
            enableNewAccountsDescription: 'I nuovi conti COUNT saranno disponibili come categorie.',
            tagGroupsImport: 'I gruppi di tag COUNT che attivi vengono importati come tag',
        },
    },
    getAssistancePage: {
        title: 'Ottieni assistenza',
        subtitle: 'Siamo qui per spianarti la strada verso la grandezza!',
        description: 'Scegli una delle opzioni di assistenza qui sotto:',
        chatWithConcierge: 'Chatta con Concierge',
        scheduleSetupCall: 'Pianifica una chiamata di configurazione',
        scheduleACall: 'Programma chiamata',
        questionMarkButtonTooltip: 'Ricevi assistenza dal nostro team',
        exploreHelpDocs: 'Esplora la guida',
        registerForWebinar: 'Webinar',
        onboardingHelp: 'Aiuto per la configurazione',
    },
    emojiPicker: {
        skinTonePickerLabel: 'Cambia il colore della pelle predefinito',
        headers: {
            frequentlyUsed: 'Utilizzati di frequente',
            smileysAndEmotion: 'Faccine ed emozioni',
            peopleAndBody: 'Persone e corpo',
            animalsAndNature: 'Animali e natura',
            foodAndDrink: 'Cibi e bevande',
            travelAndPlaces: 'Viaggi e luoghi',
            activities: 'Attività',
            objects: 'Oggetti',
            symbols: 'Simboli',
            flags: 'Segnalazioni',
        },
        emojiNotSelected: 'Emoji non selezionata',
    },
    newRoomPage: {
        newRoom: 'Nuova stanza',
        groupName: 'Nome gruppo',
        roomName: 'Nome stanza',
        visibility: 'Visibilità',
        restrictedDescription: 'Le persone nel tuo spazio di lavoro possono trovare questa stanza',
        privateDescription: 'Le persone invitate a questa stanza possono trovarla',
        publicDescription: 'Chiunque può trovare questa stanza',
        public_announceDescription: 'Chiunque può trovare questa stanza',
        createRoom: 'Crea stanza',
        roomAlreadyExistsError: 'Esiste già una stanza con questo nome',
        roomNameReservedError: (reservedName: string) => `${reservedName} è una stanza predefinita in tutti gli spazi di lavoro. Scegli un altro nome.`,
        roomNameInvalidError: 'I nomi delle stanze possono includere solo lettere minuscole, numeri e trattini',
        pleaseEnterRoomName: 'Inserisci un nome per la stanza',
        pleaseSelectWorkspace: 'Seleziona uno spazio di lavoro',
        renamedRoomAction: (oldName: string, newName: string, isExpenseReport: boolean, actorName?: string) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}rinominato in "${newName}" (in precedenza "${oldName}")` : `${actor} ha rinominato questa stanza in «${newName}» (in precedenza «${oldName}»)`;
        },
        roomRenamedTo: (newName: string) => `Stanza rinominata in ${newName}`,
        social: 'sociale',
        selectAWorkspace: 'Seleziona uno spazio di lavoro',
        growlMessageOnRenameError: 'Impossibile rinominare la stanza dello spazio di lavoro. Controlla la connessione e riprova.',
        visibilityOptions: {
            restricted: 'Spazio di lavoro',
            private: 'Privato',
            public: 'Pubblico',
            public_announce: 'Annuncio pubblico',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: 'Invia e chiudi',
        submitAndApprove: 'Invia e approva',
        advanced: 'AVANZATE',
        dynamicExternal: 'ESTERNO_DINAMICO',
        smartReport: 'SMARTREPORT',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `imposta il conto bancario aziendale predefinito su "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `ha rimosso il conto bancario aziendale predefinito "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
        changedDefaultBankAccount: ({
            bankAccountName,
            maskedBankAccountNumber,
            oldBankAccountName,
            oldMaskedBankAccountNumber,
        }: {
            bankAccountName: string;
            maskedBankAccountNumber: string;
            oldBankAccountName: string;
            oldMaskedBankAccountNumber: string;
        }) =>
            `ha modificato il conto bancario aziendale predefinito in "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}" (in precedenza "${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber}")`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `ha modificato l’indirizzo dell’azienda in "${newAddress}" (precedentemente "${previousAddress}")` : `imposta l’indirizzo dell’azienda su "${newAddress}"`,
        addApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `ha aggiunto ${approverName} (${approverEmail}) come approvatore per il campo ${field} «${name}»`,
        deleteApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `ha rimosso ${approverName} (${approverEmail}) come approvatore per il campo ${field} "${name}"`,
        updateApprovalRule: (field: string, name: string, newApproverEmail: string, newApproverName: string | undefined, oldApproverEmail: string, oldApproverName: string | undefined) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);
            return `ha modificato l’approvatore per il campo ${field} «${name}» in ${formatApprover(newApproverName, newApproverEmail)} (in precedenza ${formatApprover(oldApproverName, oldApproverEmail)})`;
        },
        addCategory: (categoryName: string) => `ha aggiunto la categoria "${categoryName}"`,
        deleteCategory: (categoryName: string) => `ha rimosso la categoria "${categoryName}"`,
        updateCategory: (categoryName: string, oldValue: boolean) => `${oldValue ? 'disattivato' : 'abilitato'} la categoria "${categoryName}"`,
        updateCategoryPayrollCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `ha aggiunto il codice paghe "${newValue}" alla categoria "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `ha rimosso il codice paghe "${oldValue}" dalla categoria "${categoryName}"`;
            }
            return `ha modificato il codice paghe della categoria "${categoryName}" in “${newValue}” (precedentemente “${oldValue}”)`;
        },
        updateCategoryGLCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `ha aggiunto il codice GL "${newValue}" alla categoria "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `ha rimosso il codice GL "${oldValue}" dalla categoria "${categoryName}"`;
            }
            return `ha modificato il codice GL della categoria “${categoryName}” in “${newValue}” (in precedenza “${oldValue}”)`;
        },
        updateAreCommentsRequired: (categoryName: string, oldValue: boolean) => {
            return `ha modificato la descrizione della categoria "${categoryName}" in ${!oldValue ? 'obbligatorio' : 'non obbligatorio'} (in precedenza ${!oldValue ? 'non obbligatorio' : 'obbligatorio'})`;
        },
        updateCategoryMaxExpenseAmount: (categoryName: string, newAmount?: string, oldAmount?: string) => {
            if (newAmount && !oldAmount) {
                return `ha aggiunto un importo massimo di ${newAmount} alla categoria "${categoryName}"`;
            }
            if (oldAmount && !newAmount) {
                return `ha rimosso l’importo massimo di ${oldAmount} dalla categoria "${categoryName}"`;
            }
            return `ha modificato l’importo massimo della categoria "${categoryName}" in ${newAmount} (precedentemente ${oldAmount})`;
        },
        updateCategoryExpenseLimitType: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `ha aggiunto un tipo di limite di ${newValue} alla categoria "${categoryName}"`;
            }
            return `ha modificato il tipo di limite della categoria "${categoryName}" in ${newValue} (precedentemente ${oldValue})`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `ha aggiornato la categoria "${categoryName}" modificando Ricevute in ${newValue}`;
            }
            return `ha modificato la categoria "${categoryName}" in ${newValue} (precedentemente ${oldValue})`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName: string, oldValue: string | undefined, newValue: string) => {
            if (!oldValue) {
                return `ha aggiornato la categoria "${categoryName}" modificando Ricevute dettagliate in ${newValue}`;
            }
            return `ha modificato le ricevute con voce di dettaglio della categoria "${categoryName}" in ${newValue} (in precedenza ${oldValue})`;
        },
        setCategoryName: (oldName: string, newName: string) => `ha rinominato la categoria "${oldName}" in "${newName}"`,
        setCategoryVisibility: (members: string, categories: string) => `ha impostato ${members} per vedere solo ${categories}`,
        changedCategoryVisibility: (members: string, categories: string) => `ha modificato ${members} in modo che possano vedere solo ${categories}`,
        clearedCategoryVisibility: (members: string) => `ha modificato ${members} per vedere tutte le categorie`,
        quotedCategoryName: (categoryName: string) => `"${categoryName}"`,
        oneCategory: (categoryName: string) => `la categoria ${categoryName}`,
        someCategories: (categoryList: string) => `le categorie ${categoryList}`,
        everyone: 'tutti',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 categoria',
            other: `${count} categorie`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 membro',
            other: `${count} membri`,
        }),
        categoryVisibilityCategoriesList: (categoryList: string) => `Categorie: ${categoryList}`,
        categoryVisibilityMembersList: (memberList: string) => `Membri: ${memberList}`,
        categoryVisibilityReasonDeleted: ', perché la loro unica categoria è stata eliminata. Aggiorna la visibilità della loro categoria se necessario.',
        categoryVisibilityReasonDisabled: ', perché la loro unica categoria è stata disattivata. Aggiorna la visibilità della loro categoria se necessario.',
        updatedDescriptionHint: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!newValue) {
                return `ha rimosso il suggerimento di descrizione "${oldValue}" dalla categoria "${categoryName}"`;
            }
            return !oldValue
                ? `ha aggiunto il suggerimento di descrizione "${newValue}" alla categoria "${categoryName}"`
                : `ha modificato il suggerimento della descrizione della categoria "${categoryName}" in “${newValue}” (in precedenza “${oldValue}”)`;
        },
        updateTagListName: (oldName: string, newName: string) => `ha modificato il nome dell’elenco di tag in "${newName}" (in precedenza "${oldName}")`,
        addTag: (tagListName: string, tagName?: string) => `ha aggiunto l’etichetta "${tagName}" all’elenco "${tagListName}"`,
        updateTagName: (tagListName: string, newName: string, oldName: string) => `ha aggiornato l'elenco dei tag "${tagListName}" cambiando il tag "${oldName}" in "${newName}"`,
        updateTagEnabled: (tagListName: string, tagName?: string, enabled?: boolean) => `${enabled ? 'abilitato' : 'disabilitato'} il tag "${tagName}" nella lista "${tagListName}"`,
        deleteTag: (tagListName: string, tagName?: string) => `ha rimosso il tag "${tagName}" dall'elenco "${tagListName}"`,
        deleteMultipleTags: (count?: string, tagListName?: string) => `rimosse le etichette "${count}" dall’elenco "${tagListName}"`,
        updateTag: (tagListName: string, newValue: string, tagName: string, updatedField: string, oldValue?: string) => {
            if (oldValue) {
                return `ha aggiornato l’etichetta "${tagName}" nell’elenco "${tagListName}" cambiando ${updatedField} in "${newValue}" (precedentemente "${oldValue}")`;
            }
            return `ha aggiornato il tag "${tagName}" nell'elenco "${tagListName}" aggiungendo un ${updatedField} di "${newValue}"`;
        },
        updateCustomUnit: (customUnitName: string, newValue: string, oldValue: string, updatedField: string) =>
            `ha modificato ${customUnitName} ${updatedField} in "${newValue}" (precedentemente "${oldValue}")`,
        updateCustomUnitTaxEnabled: (newValue: boolean) => `${newValue ? 'abilitato' : 'disabilitato'} monitoraggio delle tasse sulle tariffe chilometriche`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `ha aggiunto la tariffa ${customUnitName} "${rateName}"`,
        updatedCustomUnitRate: (customUnitName: string, customUnitRateName: string, updatedField: string, newValue: string, oldValue: string) =>
            `ha modificato il valore di ${customUnitName} ${updatedField} "${customUnitRateName}" in "${newValue}" (in precedenza "${oldValue}")`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `ha modificato l’aliquota fiscale sulla tariffa chilometrica "${customUnitRateName}" a "${newTaxRate}" (in precedenza "${oldTaxRate}")`;
            }
            return `ha aggiunto l’aliquota fiscale «${newTaxRate}» alla tariffa chilometrica «${customUnitRateName}»`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName: string, newValue: number, oldValue?: number) => {
            if (oldValue !== undefined) {
                return `ha modificato la parte di imposta recuperabile sulla tariffa distanza "${customUnitRateName}" a "${newValue}%" (in precedenza "${oldValue}%")`;
            }
            return `ha aggiunto una parte di imposta rimborsabile di "${newValue}%" alla tariffa distanza "${customUnitRateName}"`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `ha rinominato la tariffa ${customUnitName} da "${oldValue}" a "${newValue}"`,
        updatedCustomUnitRateEnabled: (customUnitName: string, customUnitRateName: string, newValue: boolean) => {
            return `${newValue ? 'abilitato' : 'disattivato'} la tariffa ${customUnitName} "${customUnitRateName}"`;
        },
        deleteCustomUnitRate: (customUnitName: string, rateName: string) => `ha rimosso la tariffa "${rateName}" per l'unità personalizzata "${customUnitName}"`,
        updateReportFieldDefaultValue: (defaultValue?: string, fieldName?: string) => `imposta il valore predefinito del campo report "${fieldName}" su "${defaultValue}"`,
        addedReportFieldOption: (fieldName: string, optionName: string) => `ha aggiunto l’opzione «${optionName}» al campo del rendiconto «${fieldName}»`,
        removedReportFieldOption: (fieldName: string, optionName: string) => `ha rimosso l’opzione «${optionName}» dal campo del report «${fieldName}»`,
        updateReportFieldOptionDisabled: (fieldName: string, optionName: string, optionEnabled: boolean) =>
            `${optionEnabled ? 'abilitato' : 'disattivato'} l'opzione "${optionName}" per il campo del report "${fieldName}"`,
        updateReportFieldAllOptionsDisabled: (fieldName: string, optionName: string, allEnabled: boolean, toggledOptionsCount?: number) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? 'abilitato' : 'disattivato'} tutte le opzioni per il campo di report "${fieldName}"`;
            }
            return `${allEnabled ? 'abilitato' : 'disattivato'} l’opzione “${optionName}” per il campo del report “${fieldName}”, rendendo tutte le opzioni ${allEnabled ? 'abilitato' : 'disattivato'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `ha rimosso il campo del report ${fieldType} "${fieldName}"`,
        preventSelfApproval: (oldValue: string, newValue: string) =>
            `aggiornato "Impedisci auto-approvazione" a "${newValue === 'true' ? 'Abilitato' : 'Disattivato'}" (precedentemente "${oldValue === 'true' ? 'Abilitato' : 'Disattivato'}")`,
        updateSecondSemiMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `imposta la seconda data di invio del report semimensile su "${newValue}"`;
            }
            return `ha aggiornato la seconda data di invio del report semimensile a "${newValue}" (in precedenza "${oldValue}")`;
        },
        updateMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `imposta la data di invio del report mensile su "${newValue}"`;
            }
            return `ha aggiornato la data di invio del report mensile a "${newValue}" (in precedenza "${oldValue}")`;
        },
        updateDefaultBillable: (oldValue: string, newValue: string) => `aggiornato "Ribillare le spese ai clienti" a "${newValue}" (precedentemente "${oldValue}")`,
        updateDefaultReimbursable: (oldValue: string, newValue: string) => `aggiornato "Impostazione predefinita spese in contanti" a "${newValue}" (in precedenza "${oldValue}")`,
        updateDefaultTitleEnforced: (value: boolean) => `ha attivato "Applica i titoli predefiniti dei report" ${value ? 'attivo' : 'disattivato'}`,
        changedCustomReportNameFormula: (oldValue: string, newValue: string) => `ha modificato la formula del nome del report personalizzato in "${newValue}" (in precedenza "${oldValue}")`,
        renamedWorkspaceNameAction: (oldName: string, newName: string) => `ha aggiornato il nome di questo spazio di lavoro in "${newName}" (in precedenza "${oldName}")`,
        updateWorkspaceDescription: (newDescription: string, oldDescription: string) =>
            !oldDescription
                ? `imposta la descrizione di questo spazio di lavoro su "${newDescription}"`
                : `ha aggiornato la descrizione di questo spazio di lavoro in "${newDescription}" (in precedenza "${oldDescription}")`,
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join('e');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} and ${submittersNames.at(-1)}`;
            }
            return {
                one: `ti ha rimosso dal flusso di approvazione e dalla chat delle spese di ${joinedNames}. I report precedentemente inviati resteranno disponibili per l’approvazione nella tua Posta in arrivo.`,
                other: `ti ha rimosso dai flussi di approvazione e dalle chat spese di ${joinedNames}. Le note spese già inviate resteranno disponibili per l'approvazione nella tua Posta in arrivo.`,
            };
        },
        demotedFromWorkspace: (policyName: string, oldRole: string, newRole: string) =>
            `ha aggiornato il tuo ruolo in ${policyName} da ${oldRole} a ${newRole}. Sei stato rimosso da tutte le chat delle note spese dei richiedenti, tranne che dalla tua.`,
        updatedWorkspaceCurrencyAction: (oldCurrency: string, newCurrency: string) => `ha aggiornato la valuta predefinita in ${newCurrency} (precedentemente ${oldCurrency})`,
        updatedWorkspaceFrequencyAction: (oldFrequency: string, newFrequency: string) =>
            `ha aggiornato la frequenza di creazione automatica dei report a "${newFrequency}" (in precedenza "${oldFrequency}")`,
        updateApprovalMode: (newValue: string, oldValue?: string) => `ha aggiornato la modalità di approvazione in "${newValue}" (in precedenza "${oldValue}")`,
        archivedWorkspace: 'ha archiviato questo spazio di lavoro',
        unarchivedWorkspace: 'ha ripristinato questo spazio di lavoro',
        upgradedWorkspace: 'ha aggiornato questo spazio di lavoro al piano Control',
        forcedCorporateUpgrade: `Questo spazio di lavoro è stato aggiornato al piano Control. Fai clic <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">qui</a> per maggiori informazioni.`,
        downgradedWorkspace: 'ha effettuato il downgrade di questo spazio di lavoro al piano Collect',
        updatedAuditRate: (oldAuditRate: number, newAuditRate: number) =>
            `ha modificato la percentuale di report indirizzati casualmente per l’approvazione manuale a ${Math.round(newAuditRate * 100)}% (in precedenza ${Math.round(oldAuditRate * 100)}%)`,
        updatedManualApprovalThreshold: (oldLimit: string, newLimit: string) =>
            `ha modificato il limite di approvazione manuale per tutte le spese a ${newLimit} (in precedenza ${oldLimit})`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? 'abilitato' : 'disattivato'} categorie`;
                case 'tags':
                    return `${enabled ? 'abilitato' : 'disattivato'} tag`;
                case 'workflows':
                    return `workflow ${enabled ? 'abilitato' : 'disattivato'}`;
                case 'distance rates':
                    return `tariffe chilometriche ${enabled ? 'abilitato' : 'disattivato'}`;
                case 'accounting':
                    return `${enabled ? 'abilitato' : 'disattivato'} contabilità`;
                case 'Expensify Cards':
                    return `${enabled ? 'abilitato' : 'disattivato'} Carte Expensify`;
                case 'travel invoicing':
                    return `${enabled ? 'abilitato' : 'disattivato'} fatturazione viaggi consolidata`;
                case 'company cards':
                    return `${enabled ? 'abilitato' : 'disattivato'} carte aziendali`;
                case 'invoicing':
                    return `Fatturazione ${enabled ? 'abilitato' : 'disattivato'}`;
                case 'per diem':
                    return `${enabled ? 'abilitato' : 'disattivato'} diaria`;
                case 'receipt partners':
                    return `partner ricevute ${enabled ? 'abilitato' : 'disattivato'}`;
                case 'rules':
                    return `${enabled ? 'abilitato' : 'disattivato'} regole`;
                case 'tax tracking':
                    return `Monitoraggio tasse ${enabled ? 'abilitato' : 'disattivato'}`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? 'attivato' : 'disattivato'} richiede il GPS o l’inserimento sulla mappa per le tariffe chilometriche`;
                default:
                    return `${enabled ? 'abilitato' : 'disattivato'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `tracciamento partecipanti ${enabled ? 'abilitato' : 'disattivato'}`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? 'abilitato' : 'disattivato'} report approvati per il pagamento automatico`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `imposta la soglia per l'approvazione automatica dei rapporti a "${newLimit}"`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) =>
            `ha modificato la soglia per l’approvazione automatica dei report pagati a "${newLimit}" (precedentemente "${oldLimit}")`,
        removedAutoPayApprovedReportsLimit: 'ha rimosso la soglia per l’approvazione automatica dei report di pagamento',
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover ? `ha modificato l'approvatore predefinito in ${newApprover} (in precedenza ${previousApprover})` : `ha modificato l'approvatore predefinito in ${newApprover}`,
        changedSubmitsToApprover: ({
            members,
            approver,
            previousApprover,
            wasDefaultApprover,
        }: {
            members: string;
            approver: string;
            previousApprover?: string;
            wasDefaultApprover?: boolean;
        }) => {
            let text = `ha modificato il flusso di approvazione per ${members} in modo che inviino i report a ${approver}`;
            if (wasDefaultApprover && previousApprover) {
                text += `(precedente approvatore predefinito ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(approvatore predefinito precedente)';
            } else if (previousApprover) {
                text += `(in precedenza ${previousApprover})`;
            }
            return text;
        },
        changedSubmitsToDefault: ({
            members,
            approver,
            previousApprover,
            wasDefaultApprover,
        }: {
            members: string;
            approver?: string;
            previousApprover?: string;
            wasDefaultApprover?: boolean;
        }) => {
            let text = approver
                ? `ha modificato il flusso di approvazione per ${members} per inviare i report all’approvatore predefinito ${approver}`
                : `ha modificato il workflow di approvazione per ${members} per inviare i report all'approvatore predefinito`;
            if (wasDefaultApprover && previousApprover) {
                text += `(precedente approvatore predefinito ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(approvatore predefinito precedente)';
            } else if (previousApprover) {
                text += `(in precedenza ${previousApprover})`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `ha modificato il flusso di approvazione per ${approver} in modo che i report approvati vengano inoltrati a ${forwardsTo} (in precedenza inoltrati a ${previousForwardsTo})`
                : `ha modificato il flusso di approvazione per ${approver} in modo da inoltrare i report approvati a ${forwardsTo} (in precedenza i report approvati finali)`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `ha modificato il flusso di approvazione per ${approver} in modo da interrompere l’inoltro delle note spese approvate (in precedenza inoltrate a ${previousForwardsTo})`
                : `ha modificato il flusso di approvazione per ${approver} per interrompere l’inoltro dei report approvati`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `ha modificato il nome della società in fattura in "${newValue}" (precedentemente "${oldValue}")` : `imposta il nome dell’azienda in fattura su «${newValue}»`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue
                ? `ha modificato il sito web dell’azienda in fattura in "${newValue}" (precedentemente "${oldValue}")`
                : `imposta il sito web dell’azienda della fattura su "${newValue}"`,
        changedReimburser: (newReimburser: string, previousReimburser?: string) =>
            previousReimburser
                ? `ha modificato il pagatore autorizzato in "${newReimburser}" (in precedenza "${previousReimburser}")`
                : `ha modificato il pagatore autorizzato in "${newReimburser}"`,
        updateReimbursementEnabled: (enabled: boolean) => `Rimborsi ${enabled ? 'abilitato' : 'disattivato'}`,
        updateCustomTaxName: (oldName: string, newName: string) => `ha cambiato il nome dell'imposta personalizzata in "${newName}" (precedentemente "${oldName}")`,
        updateCurrencyDefaultTax: (oldName: string, newName: string) =>
            `ha modificato l'aliquota fiscale predefinita della valuta dello spazio di lavoro in "${newName}" (in precedenza "${oldName}")`,
        updateForeignCurrencyDefaultTax: (oldName: string, newName: string) => `ha modificato l'aliquota fiscale predefinita per valuta estera in "${newName}" (in precedenza "${oldName}")`,
        addTax: (taxName: string) => `ha aggiunto l’imposta “${taxName}”`,
        deleteTax: (taxName: string) => `ha rimosso l'imposta "${taxName}"`,
        updateTax: (oldValue?: string | boolean | number, taxName?: string, updatedField?: string, newValue?: string | boolean | number) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `ha rinominato l’imposta da "${oldValue}" a "${newValue}"`;
                }
                case 'code': {
                    return `ha cambiato il codice fiscale per "${taxName}" da "${oldValue}" a "${newValue}"`;
                }
                case 'rate': {
                    return `ha modificato l’aliquota fiscale per "${taxName}" da "${oldValue}" a "${newValue}"`;
                }
                case 'enabled': {
                    return `${oldValue ? 'disattivato' : 'abilitato'} l’imposta «${taxName}»`;
                }
                default: {
                    return '';
                }
            }
        },
        setReceiptRequiredAmount: (newValue: string) => `imposta l’importo richiesto per la ricevuta su "${newValue}"`,
        changedReceiptRequiredAmount: (oldValue: string, newValue: string) => `ha modificato l’importo richiesto per la ricevuta in "${newValue}" (in precedenza "${oldValue}")`,
        removedReceiptRequiredAmount: (oldValue: string) => `ha rimosso l’importo richiesto per la ricevuta (in precedenza «${oldValue}»)`,
        setItemizedReceiptRequiredAmount: (newValue: string) => `imposta l’importo richiesto per la ricevuta con voci singole su "${newValue}"`,
        changedItemizedReceiptRequiredAmount: (oldValue: string, newValue: string) =>
            `ha modificato l’importo richiesto per la ricevuta con voci a "${newValue}" (in precedenza "${oldValue}")`,
        removedItemizedReceiptRequiredAmount: (oldValue: string) => `ha rimosso l’importo richiesto per la ricevuta dettagliata (precedentemente "${oldValue}")`,
        setMaxExpenseAmount: (newValue: string) => `imposta l’importo massimo della spesa su "${newValue}"`,
        changedMaxExpenseAmount: (oldValue: string, newValue: string) => `ha modificato l'importo massimo della spesa a "${newValue}" (precedentemente "${oldValue}")`,
        removedMaxExpenseAmount: (oldValue: string) => `importo massimo spesa rimosso (precedentemente "${oldValue}")`,
        setMaxExpenseAge: (newValue: string) => `imposta età massima della spesa a "${newValue}" giorni`,
        changedMaxExpenseAge: (oldValue: string, newValue: string) => `età massima della spesa cambiata a "${newValue}" giorni (in precedenza "${oldValue}")`,
        removedMaxExpenseAge: (oldValue: string) => `età massima spesa rimossa (precedentemente "${oldValue}" giorni)`,
        updateCategories: (count: number) => `categorie aggiornate: ${count}`,
        updateTagList: (tagListName: string) => `tag aggiornati nell’elenco "${tagListName}"`,
        updateTagListRequired: (tagListsName: string, isRequired: boolean) => `ha modificato l’elenco tag "${tagListsName}" in ${isRequired ? 'obbligatorio' : 'non obbligatorio'}`,
        importTags: 'tag importati da un foglio di calcolo',
        deletedAllTags: 'ha eliminato tutti i tag',
        updateCustomUnitDefaultCategory: (customUnitName: string, newValue?: string, oldValue?: string) =>
            `ha cambiato la categoria predefinita di ${customUnitName} in "${newValue}" ${oldValue ? `(precedentemente "${oldValue}")` : ''}`,
        importCustomUnitRates: (customUnitName: string) => `tariffe importate per l'unità personalizzata "${customUnitName}"`,
        updateCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, customUnitSubRateName: string, oldValue: string, newValue: string, updatedField: string) =>
            `ha modificato l’aliquota di "${customUnitName}", tariffa "${customUnitRateName}", sotto-tariffa "${customUnitSubRateName}" ${updatedField} in "${newValue}" (precedentemente "${oldValue}")`,
        removedCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, removedSubRateName: string) =>
            `rimossa tariffa "${customUnitName}" tariffa "${customUnitRateName}" sottotariffa "${removedSubRateName}"`,
        addBudget: (frequency: string, entityName: string, entityType: string, shared?: string, individual?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `con soglia di notifica pari al "${notificationThreshold}%"` : '';
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `aggiunto ${frequency} budget individuale di "${individual}" e ${frequency} budget condiviso di "${shared}"${thresholdSuffix} a ${entityType} "${entityName}"`;
            }
            if (typeof individual !== 'undefined') {
                return `ha aggiunto un budget individuale ${frequency} di "${individual}"${thresholdSuffix} al/alla ${entityType} "${entityName}"`;
            }
            return `ha aggiunto un budget condiviso ${frequency} di "${shared}"${thresholdSuffix} a ${entityType} "${entityName}"`;
        },
        updateBudget: (
            entityType: string,
            entityName: string,
            oldFrequency?: string,
            newFrequency?: string,
            oldIndividual?: string,
            newIndividual?: string,
            oldShared?: string,
            newShared?: string,
            oldNotificationThreshold?: number,
            newNotificationThreshold?: number,
        ) => {
            const frequencyChanged = !!(newFrequency && oldFrequency !== newFrequency);
            const sharedChanged = !!(newShared && oldShared !== newShared);
            const individualChanged = !!(newIndividual && oldIndividual !== newIndividual);
            const thresholdChanged = typeof newNotificationThreshold === 'number' && oldNotificationThreshold !== newNotificationThreshold;
            const changesList: string[] = [];
            if (frequencyChanged) {
                changesList.push(`ha modificato la frequenza del budget in "${newFrequency}" (precedentemente "${oldFrequency}")`);
            }
            if (sharedChanged) {
                changesList.push(`ha modificato il budget totale dello spazio di lavoro a "${newShared}" (in precedenza "${oldShared}")`);
            }
            if (individualChanged) {
                changesList.push(`ha modificato il budget individuale in "${newIndividual}" (in precedenza "${oldIndividual}")`);
            }
            if (thresholdChanged) {
                changesList.push(`ha modificato la soglia di notifica a "${newNotificationThreshold}%" (in precedenza "${oldNotificationThreshold}%")`);
            }
            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `ha aggiornato il budget per il/la ${entityType} "${entityName}"`;
            }
            if (changesList.length === 1) {
                if (frequencyChanged) {
                    return `ha modificato la frequenza del budget per ${entityType} «${entityName}» in «${newFrequency}» (precedentemente «${oldFrequency}»)`;
                }
                if (sharedChanged) {
                    return `ha modificato il budget totale del workspace per il/la ${entityType} «${entityName}» a «${newShared}» (in precedenza «${oldShared}»)`;
                }
                if (individualChanged) {
                    return `ha modificato il budget individuale per ${entityType} «${entityName}» a «${newIndividual}» (precedentemente «${oldIndividual}»)`;
                }
                return `ha modificato la soglia di notifica per ${entityType} "${entityName}" a "${newNotificationThreshold}%" (in precedenza "${oldNotificationThreshold}%")`;
            }
            return `budget aggiornato per ${entityType} «${entityName}»: ${changesList.join('; ')}`;
        },
        deleteBudget: (entityType: string, entityName: string, frequency?: string, individual?: string, shared?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `con soglia di notifica pari al "${notificationThreshold}%"` : '';
            if (shared && individual) {
                return `ha rimosso ${frequency} il budget condiviso di "${shared}" e il budget individuale di "${individual}"${thresholdSuffix} da ${entityType} "${entityName}"`;
            }
            if (shared) {
                return `ha rimosso il budget condiviso ${frequency} "${shared}"${thresholdSuffix} da ${entityType} "${entityName}"`;
            }
            if (individual) {
                return `ha rimosso ${frequency} budget individuale di "${individual}"${thresholdSuffix} dal ${entityType} "${entityName}"`;
            }
            return `ha rimosso il budget da ${entityType} «${entityName}»`;
        },
        updatedTimeEnabled: (enabled?: boolean) => {
            return `${enabled ? 'abilitato' : 'disabilitato'} monitoraggio del tempo`;
        },
        updatedTimeRate: (newRate?: string, oldRate?: string) => {
            return `ha modificato la tariffa oraria in "${newRate}" (in precedenza "${oldRate}")`;
        },
        addedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `ha aggiunto "${prohibitedExpense}" alle spese vietate`,
        removedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `ha rimosso "${prohibitedExpense}" dalle spese vietate`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `ha aggiunto la sede "${name}" (${address})`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `ha rinominato la sede "${oldName}" in "${newName}"`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `ha modificato l’indirizzo della sede "${name}" in "${newAddress}" (in precedenza "${oldAddress}")`,
            setAsPrimary: ({name}: {name: string}) => `imposta la sede "${name}" come principale`,
            setCompanyAddressAsPrimary: 'imposta l’indirizzo aziendale come principale',
            removed: ({name}: {name: string}) => `ha rimosso la sede "${name}"`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `ha cambiato la sede di ${displayName} in ${officeLocation} (in precedenza ${previousOfficeLocation})`,
            quotedName: ({name}: {name: string}) => `"${name}"`,
            companyAddress: 'l’indirizzo dell’azienda',
            primaryOffice: 'l’ufficio principale',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `imposta la modalità di lavoro predefinita su ${arrangement}`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) =>
                `ha modificato l’accordo di lavoro predefinito in ${arrangement} (in precedenza ${previousArrangement})`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) =>
                `ha modificato l’esclusione tragitti casa-lavoro a una distanza fissa per richiesta (in precedenza ${previousMethod})`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) =>
                `ha cambiato “escludi tragitti casa-lavoro” per calcolare in base a casa e ufficio (in precedenza ${previousMethod})`,
            previousMethod: {disabled: 'non escludere i tragitti casa-lavoro', fixedDistance: 'distanza fissa per richiesta', homeAndOffice: 'casa e ufficio'},
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `imposta un'esclusione fissa di distanza di ${formattedDistance} per richiesta`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `ha modificato l’esclusione a distanza fissa a ${formattedNewDistance} per richiesta (in precedenza ${formattedOldDistance})`,
            disabled: 'esclusione tragitti casa-lavoro per tariffe chilometriche disattivata',
        },
        updatedReimbursementChoice: (newReimbursementChoice: string, oldReimbursementChoice: string) =>
            `ha cambiato il metodo di rimborso in "${newReimbursementChoice}" (in precedenza "${oldReimbursementChoice}")`,
        setAutoJoin: ({enabled}: {enabled: boolean}) => `${enabled ? 'abilitato' : 'disabilitato'} pre-approvazione delle richieste di adesione allo spazio di lavoro`,
        updatedDefaultTitle: (newDefaultTitle: string, oldDefaultTitle: string) =>
            `ha modificato la formula del nome del report personalizzato in "${newDefaultTitle}" (in precedenza "${oldDefaultTitle}")`,
        updatedOwnership: (oldOwnerEmail: string, oldOwnerName: string, policyName: string) => `ha assunto la proprietà di ${policyName} da ${oldOwnerName} (${oldOwnerEmail})`,
        updatedIndividualBudgetNotification: (
            budgetAmount: string,
            budgetFrequency: string,
            budgetName: string,
            budgetTypeForNotificationMessage: string,
            thresholdPercentage: number,
            totalSpend: number,
            unsubmittedSpend: number,
            awaitingApprovalSpend: number,
            approvedReimbursedClosedSpend: number,
            summaryLink?: string,
            userEmail?: string,
        ) =>
            `Attenzione! Questo spazio di lavoro ha un budget ${budgetFrequency} di “${budgetAmount}” per il/la ${budgetTypeForNotificationMessage} “${budgetName}”. ${userEmail} è attualmente a ${approvedReimbursedClosedSpend}, che supera il ${thresholdPercentage}% del budget. Ci sono anche ${awaitingApprovalSpend} in attesa di approvazione e ${unsubmittedSpend} non ancora inviati, per un totale di ${totalSpend}.${summaryLink ? `<a href="${summaryLink}">Ecco un report</a> con tutte quelle spese per i tuoi archivi!` : ''}`,
        updatedSharedBudgetNotification: (
            budgetAmount: string,
            budgetFrequency: string,
            budgetName: string,
            budgetTypeForNotificationMessage: string,
            summaryLink: string | undefined,
            thresholdPercentage: number,
            totalSpend: number,
            unsubmittedSpend: number,
            awaitingApprovalSpend: number,
            approvedReimbursedClosedSpend: number,
        ) =>
            `Attenzione! Questo spazio di lavoro ha un budget ${budgetFrequency} di "${budgetAmount}" per il ${budgetTypeForNotificationMessage} "${budgetName}". Al momento sei a ${approvedReimbursedClosedSpend}, che supera il ${thresholdPercentage}% del budget. Ci sono anche ${awaitingApprovalSpend} in attesa di approvazione e ${unsubmittedSpend} non ancora inviati, per un totale di ${totalSpend}. ${summaryLink ? `<a href="${summaryLink}">Ecco un resoconto</a> con tutte quelle spese per i tuoi archivi!` : ''}`,
        addedCardFeed: (feedName: string) => `ha aggiunto il feed della carta "${feedName}"`,
        removedCardFeed: (feedName: string) => `ha rimosso il feed carta "${feedName}"`,
        renamedCardFeed: (newName: string, oldName: string) => `ha rinominato il feed della carta in "${newName}" (precedentemente "${oldName}")`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `ha assegnato ${email} ${feedName ? `"${feedName}" ` : ''}carta aziendale terminante in ${cardLastFour}`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `carta aziendale ${feedName ? `"${feedName}" ` : ''}non assegnata ${email} che termina con ${cardLastFour}`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) =>
            `${enabled ? 'abilitato' : 'disabilitato'} titolari di carta per eliminare le transazioni della carta per il flusso di carte "${feedName}"`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `ha modificato il giorno di fine periodo dell’estratto conto del flusso carta "${feedName}"${newValue ? ` a "${newValue}"` : ''}${previousValue ? ` (in precedenza "${previousValue}")` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `ha modificato l'impostazione di rimborsabilità del feed carte "${feedName}"${newValue ? ` in "${newValue}"` : ''}${previousValue ? ` (in precedenza "${previousValue}")` : ''}`,
        addedReportField: (fieldType: string, fieldName?: string, defaultValue?: string) =>
            `aggiunto campo di report ${fieldType} "${fieldName}"${defaultValue ? ` con valore predefinito "${defaultValue}"` : ''}`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `ha modificato la categoria di spesa predefinita per "${mccGroupName}" in "${newCategory}" (precedentemente "${oldCategory}")`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `${enabled ? 'abilitato' : 'disabilitato'} il requisito per gli acquisti con carta aziendale`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) =>
                title ? `ha aggiunto la regola dell’agente "${title}": ${prompt}` : `ha aggiunto una regola dell’agente: ${prompt}`,
            updated: ({title, prompt}: {title: string; prompt: string}) =>
                title ? `ha aggiornato la regola dell’agente "${title}" in: ${prompt}` : `ha aggiornato una regola dell’agente in: ${prompt}`,
            deleted: ({title}: {title: string}) => (title ? `ha rimosso la regola dell’agente "${title}"` : 'ha rimosso una regola dell’agente'),
        },
        addedRule: 'ha aggiunto una regola',
        updatedRule: 'ha aggiornato una regola',
        removedRule: 'ha rimosso una regola',
        expensifyCardRule: {
            actionVerb: {block: 'bloccato', allow: 'consentito'},
            amountOperator: {over: 'terminato', under: 'sotto'},
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `importi ${operator} ${amount}`,
            theCard: 'la carta',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 carta',
                other: `${count} carte`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` su ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `regola di spesa rimossa da ${cards}`,
            restrictionVerb: {block: 'blocca', allow: 'consenti solo'},
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) =>
                    `ha modificato la regola di spesa da ${fromAction} a ${toAction} su ${cards}`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'ha applicato la regola di spesa a 1 altra carta',
                    other: `ha applicato la regola di spesa ad altre ${count} carte`,
                }),
                phraseVerb: {added: 'aggiunto', removed: 'rimosso', changed: 'modificato', set: 'imposta', applied: 'applicata'},
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} esercente '${value}'` : `esercente '${value}'`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `commerciante ${adjective} da '${oldValue}' a '${newValue}'` : `esercente da '${oldValue}' a '${newValue}'`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) =>
                    adjective !== '' ? `Categoria di spesa ${adjective} '${value}'` : `categoria di spesa '${value}'`,
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `categoria di spesa ${adjective} da '${oldValue}' a '${newValue}'` : `categoria di spesa da '${oldValue}' a '${newValue}'`,
                bodyMaxAmount: 'importo massimo',
                bodyMaxAmountSet: ({value}: {value: string}) => `importo massimo a ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `importo massimo da ${oldValue} a ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'regola di spesa per 1 carta aggiuntiva',
                    other: `regola di spesa per ${count} carte aggiuntive`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `regola di spesa da ${cards}`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${content} su ${cards}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `${content} da ${cards}`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `Valuta ${adjective} '${value}'` : `valuta '${value}'`),
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `valuta ${adjective} da '${oldValue}' a '${newValue}'` : `valuta da '${oldValue}' a '${newValue}'`,
                bodyCurrencyRestriction: 'la restrizione sulla valuta',
            },
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `valute ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `valute non in ${currencies}`,
        },
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `ha cambiato l’aliquota fiscale predefinita della categoria "${categoryName}" in "${newTax}" (in precedenza "${oldTax}")`,
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `ha aggiunto la tariffa "${rateName}" di ${rateValue}`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) => `ha aggiunto l’aliquota "${rateName}" di ${rateValue}, valida dal ${startDate}`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `ha aggiunto la tariffa "${rateName}" di ${rateValue}, valida fino al ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `ha aggiunto la tariffa "${rateName}" di ${rateValue}, valida dal ${startDate} al ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `, con ${taxReclaimableAmount} di imposta recuperabile in "${taxRateName}"`,
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) =>
            `ha aggiornato la tariffa chilometrica "${rateName}" per applicarla a ${newDateRange} (in precedenza ${oldDateRange})`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `dal ${date}`,
        customUnitRateDateRangeUntilEnd: (date: string) => `fino al ${date}`,
        customUnitRateDateRangeAllDates: () => `per tutte le date`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `panoramica copiata da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `ha copiato la valuta da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `ha copiato i membri da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiato 1 campo del report da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiati ${count} campi del report da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `impostazioni contabili copiate da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) =>
                `ha copiato le impostazioni del partner di ricevute da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `impostazioni HR copiate da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiata 1 categoria da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiate ${count} categorie da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiato 1 tag da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiati ${count} tag da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiata 1 aliquota fiscale da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiate ${count} aliquote fiscali da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) =>
                `ha copiato le impostazioni di rilevazione del tempo da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `ha copiato i flussi di lavoro da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `regole copiate da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiata 1 regola esercente da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiate ${count} regole esercente da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiata 1 tariffa chilometrica da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiate ${count} tariffe chilometriche da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiata 1 indennità giornaliera da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiati ${count} tassi di diaria da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `impostazioni fattura copiate da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `impostazioni di viaggio copiate da <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
        },
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? 'attivato' : 'disattivato'} la categorizzazione automatica delle nuove spese`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? 'attivato' : 'disattivato'} il requisito di categorizzazione della spesa`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? 'attivato' : 'disattivato'} il requisito di assegnazione etichette alle spese`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `ha aggiornato l’impostazione della commissione di conversione valuta a "${preferenceLabel}"`,
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `ha modificato i partecipanti della categoria "${categoryName}" in ${newValue ? 'obbligatorio' : 'non obbligatorio'} (in precedenza ${newValue ? 'non obbligatorio' : 'obbligatorio'})`;
        },
        updatedAutoHarvesting: (enabled: boolean) => `invii ${enabled ? 'abilitato' : 'disattivato'}`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `ha aggiornato il tuo nome visualizzato in ${newName} (precedentemente “${oldName}”). <a href="${editProfileURL}">Modifica nel tuo profilo</a>`,
        changedOverLimitForwardsTo: ({
            member,
            approver,
            limit,
            previousApprover,
            previousLimit,
        }: {
            member: string;
            approver: string;
            limit: string;
            previousApprover?: string;
            previousLimit?: string;
        }) => {
            let text = previousApprover
                ? `ha modificato il flusso di approvazione per ${member} per inoltrare i report superiori a ${limit} a ${approver}`
                : `imposta il flusso di approvazione per ${member} in modo da inoltrare i report oltre ${limit} a ${approver}`;
            if (previousApprover && previousLimit) {
                text += ` (in precedenza inoltrava i report superiori a ${previousLimit} a ${previousApprover})`;
            } else if (previousApprover) {
                text += ` (precedentemente inoltrata a ${previousApprover})`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `ha modificato il flusso di approvazione per ${member} per interrompere l’inoltro dei report oltre ${previousLimit} (in precedenza inoltrati a ${previousApprover})`
                : `ha modificato il workflow di approvazione per ${member} per smettere di inoltrare i report oltre ${previousLimit}`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `ha modificato il flusso di approvazione per ${member} per inoltrare i report superiori a ${limit} (in precedenza ${previousLimit})`,
        updatedMemberTravelAccess: ({displayName, canUseTravel}: {displayName: string; canUseTravel: boolean}) =>
            canUseTravel ? `ha attivato la prenotazione viaggi per ${displayName}` : `ha disattivato la prenotazione viaggi per ${displayName}`,
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `ha modificato l'accordo di lavoro di ${displayName} in ${newArrangement} (in precedenza ${oldArrangement})`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `ha modificato la modalità di lavoro predefinita in ${newArrangement} (precedentemente ${oldArrangement})`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? 'ha sostituito il documento della policy di spesa' : 'ha aggiunto un documento della politica spese';
            return overviewURL ? `${message} in <a href="${overviewURL}">Spazio di lavoro &gt; Panoramica</a>` : message;
        },
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `aggiornato "Impedisci di contrassegnare come pagati i report non rimborsabili" in "${newValue === 'true' ? 'Abilitato' : 'Disabilitato'}" (precedentemente "${oldValue === 'true' ? 'Abilitato' : 'Disabilitato'}")`,
        addedExpensifyCardFeed: (feedName: string) => `aggiunto il feed Carta Expensify «${feedName}»`,
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `imposta il fuso orario dello spazio di lavoro su "${newValue}"`;
            }
            return `ha aggiornato il fuso orario dello spazio di lavoro a "${newValue}" (in precedenza "${oldValue}")`;
        },
    },
    roomMembersPage: {
        memberNotFound: 'Membro non trovato.',
        useInviteButton: 'Per invitare un nuovo membro alla chat, usa il pulsante di invito qui sopra.',
        notAuthorized: `Non hai accesso a questa pagina. Se stai cercando di entrare in questa stanza, chiedi a un membro della stanza di aggiungerti. Qualcos'altro? Contatta ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `Sembra che questa stanza sia stata archiviata. Per domande, contatta ${CONST.EMAIL.CONCIERGE}.`,
        removeMembersPrompt: ({memberName}: {memberName: string}) => ({
            one: `Sei sicuro di voler rimuovere ${memberName} dalla stanza?`,
            other: 'Sei sicuro di voler rimuovere i membri selezionati dalla stanza?',
        }),
        error: {
            genericAdd: "Si è verificato un problema nell'aggiunta di questo membro della stanza",
        },
    },
    newTaskPage: {
        assignTask: 'Assegna attività',
        assignMe: 'Assegna a me',
        confirmTask: 'Conferma attività',
        confirmError: 'Inserisci un titolo e seleziona una destinazione di condivisione',
        descriptionOptional: 'Descrizione (facoltativa)',
        pleaseEnterTaskName: 'Inserisci un titolo',
        pleaseEnterTaskDestination: 'Seleziona dove vuoi condividere questa attività',
    },
    task: {
        task: 'Attività',
        title: 'Titolo',
        description: 'Descrizione',
        assignee: 'Assegnatario',
        completed: 'Completato',
        action: 'Completa',
        messages: {
            created: (title: string) => `attività per ${title}`,
            completed: 'segnato come completato',
            canceled: 'attività eliminata',
            reopened: 'contrassegnato come incompleto',
            error: "Non hai l'autorizzazione per eseguire l'azione richiesta",
        },
        markAsComplete: 'Segna come completato',
        markAsIncomplete: 'Segna come incompleto',
        assigneeError: 'Si è verificato un errore durante l’assegnazione di questa attività. Prova con un altro assegnatario.',
        genericCreateTaskFailureMessage: 'Si è verificato un errore durante la creazione di questa attività. Riprova più tardi.',
        deleteTask: 'Elimina attività',
        deleteConfirmation: 'Sei sicuro di voler eliminare questa attività?',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `Ticket di assistenza, ${date}: ${customer} e ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `Ciao, sono ${supportRep} e lavorerò con te finché il problema non sarà completamente risolto. Se ci hai già fornito dei dettagli, li esaminerò prima di risponderti così non dovrai ripeterti. Se invece si tratta di un nuovo problema, fammi sapere di cosa hai bisogno.`,
        checkboxTooltip: 'Il tuo addetto all’assistenza lo contrassegnerà come risolto quando il problema sarà stato risolto.',
        genericCreateSupportTicketFailureMessage: 'Non siamo riusciti a creare questo ticket di supporto. Chiudi questo errore e riprova.',
        noSupportRepAvailable: 'Al momento non sono disponibili rappresentanti dell’assistenza. Puoi comunque inviare un messaggio a Concierge per ricevere aiuto.',
        fallbackTitle: 'Ticket di supporto',
        resolved: 'Questo ticket di assistenza è risolto.',
        surveyPrompt: 'Com’è stata la tua esperienza con l’assistenza?',
        great: 'Ottima',
        poor: 'Scarsa',
        reopenTicket: 'Riapri ticket',
    },
    statementPage: {
        title: (year: number | string, monthName: string) => `Estratto conto di ${monthName} ${year}`,
    },
    keyboardShortcutsPage: {
        title: 'Scorciatoie da tastiera',
        subtitle: 'Risparmia tempo con queste comode scorciatoie da tastiera:',
        shortcuts: {
            openShortcutDialog: 'Apre la finestra di scelta rapida da tastiera',
            markAllMessagesAsRead: 'Segna tutti i messaggi come letti',
            escape: 'Uscire dalle finestre di dialogo',
            search: 'Apri la finestra di ricerca',
            newChat: 'Nuova schermata chat',
            copy: 'Copia commento',
            openDebug: 'Apri la finestra delle preferenze di test',
            expenseReportSearch: 'Cerca i report spese',
            goToWorkspace: 'Vai allo spazio di lavoro del report corrente',
        },
    },
    guides: {
        screenShare: 'Condivisione schermo',
        screenShareRequest: 'Expensify ti sta invitando a una condivisione dello schermo',
    },
    search: {
        resultsAreLimited: 'I risultati di ricerca sono limitati.',
        viewResults: 'Visualizza risultati',
        applyFilters: 'Applica i filtri',
        appliedFilters: 'Filtri applicati',
        resetFilters: 'Reimposta filtri',
        searchResults: {
            tooManyKeywords: `La ricerca contiene troppe parole chiave. Usa al massimo ${CONST.SEARCH.MAX_KEYWORD_TOKENS} parole chiave e riprova.`,
            unsupportedGrouping: 'Questa ricerca non supporta il raggruppamento o le viste a grafico. Rimuovi il raggruppamento e usa la vista tabella.',
            invalidReportID: 'Inserisci un ID report valido. Per trovare le spese non rendicontate, usa status:unreported.',
            unsupportedFilter: 'Il filtro "is:" non è supportato per questa ricerca. Per trovare le spese non rendicontate, usa status:unreported.',
            unsupportedFilterForType: 'Uno o più filtri non sono supportati per questa ricerca.',
            emptyResults: {
                title: 'Niente da mostrare',
                subtitle: `Prova a modificare i criteri di ricerca o a creare qualcosa con il pulsante +.`,
            },
            emptyExpenseResults: {
                title: 'Ancuna nessuna spesa',
                subtitle: 'Crea una spesa o prova una demo di Expensify per saperne di più.',
                subtitleWithOnlyCreateButton: 'Usa il pulsante verde qui sotto per creare una spesa.',
            },
            emptyReportResults: {
                title: 'Nessun report ancora',
                subtitle: 'Crea un report o fai un giro di prova con Expensify per saperne di più.',
                subtitleWithOnlyCreateButton: 'Usa il pulsante verde qui sotto per creare un report.',
            },
            emptyInvoiceResults: {
                title: 'Nessuna fattura ancora',
                subtitle: 'Invia una fattura o fai un giro di prova con Expensify per saperne di più.',
                subtitleWithOnlyCreateButton: 'Usa il pulsante verde qui sotto per inviare una fattura.',
                subtitleCannotSend: 'Hai bisogno di uno spazio di lavoro con Invoices abilitato per inviare fatture.',
                subtitleCannotSendWithTestDrive: 'Hai bisogno di uno spazio di lavoro con Invoices abilitato per inviare fatture. Fai un giro di prova con Expensify per saperne di più.',
            },
            emptyTripResults: {title: 'Ancun viaggio ancora', subtitle: 'Inizia prenotando il tuo primo viaggio qui sotto.', buttonText: 'Prenota un viaggio'},
            emptySubmitResults: {
                title: 'Nessuna spesa da inviare',
                subtitle: 'Tutto a posto. Goditi il tuo giro d’onore!',
                buttonText: 'Crea resoconto',
            },
            emptyApproveResults: {
                title: 'Nessuna spesa da approvare',
                subtitle: 'Zero spese. Massimo relax. Ben fatto!',
            },
            emptyPayResults: {
                title: 'Nessuna spesa da pagare',
                subtitle: 'Congratulazioni! Hai tagliato il traguardo.',
            },
            emptyExportResults: {
                title: 'Nessuna spesa da esportare',
                subtitle: 'È il momento di rilassarsi, bel lavoro.',
            },
            emptyStatementsResults: {
                title: 'Nessuna spesa da visualizzare',
                subtitle: 'Nessun risultato. Prova a modificare i filtri.',
            },
            emptyViolationSnapshotResults: {
                subtitle: (formattedDate: string) => `Le violazioni vengono tracciate solo a partire dal ${formattedDate}. Prova a modificare i filtri data.`,
            },
            emptyUnapprovedResults: {
                title: 'Nessuna spesa da approvare',
                subtitle: 'Zero spese. Massimo relax. Ben fatto!',
            },
            staleResults: {title: 'Aggiornamento necessario', subtitle: 'Questa pagina non è aggiornata, ricarica per vedere le ultime novità', buttonText: 'Aggiorna'},
            emptyMissingReceiptResults: {title: 'Nessuna ricevuta mancante', subtitle: 'Ogni bozza e ogni spesa con carta in sospeso ha una ricevuta.'},
        },
        columns: 'Colonne',
        editColumns: 'Modifica colonne',
        resetColumns: 'Reimposta colonne',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `Opzioni della colonna ${columnName}`,
            sortAscending: 'Ordina in modo crescente',
            sortDescending: 'Ordina in modo decrescente',
            pinLeft: 'Fissa a sinistra',
            pinRight: 'Fissa a destra',
            unpin: 'Rimuovi fissaggio',
            hideColumn: 'Nascondi colonna',
            resetColumnSizes: 'Reimposta larghezza colonne',
        },
        groupColumns: 'Raggruppa colonne',
        expenseColumns: 'Colonne spese',
        saveView: 'Salva vista',
        deleteSavedSearch: 'Elimina ricerca salvata',
        deleteSavedSearchConfirm: 'Sei sicuro di voler eliminare questa ricerca?',
        searchName: 'Cerca nome',
        savedSearchesMenuItemTitle: 'Salvato',
        savedSearchesEmptyState: {
            title: 'Nessuna vista salvata',
            subtitle: 'Filtra le tue spese o i tuoi report, quindi salva la vista per trovarla qui.',
            goToExpenses: 'Vai alle spese',
        },
        mySavedSearch: 'Le mie spese',
        urlCopied: 'URL copiato',
        groupedExpenses: 'spese raggruppate',
        bulkActions: {
            editMultiple: 'Modifica multipli',
            editMultipleTitle: 'Modifica più spese',
            editFinalizedExpensesTitle: 'Modificare le spese finalizzate?',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `1 delle ${total} spese che hai selezionato si trova in un report approvato o pagato. Stai per modificare una spesa finalizzata. Sei sicuro?`,
                other: `${count} delle ${total} spese che hai selezionato si trovano in report approvati o pagati. Stai per modificare spese finalizzate. Sei sicuro?`,
            }),
            editMultipleDescription: 'Le modifiche verranno applicate a tutte le spese selezionate e sovrascriveranno qualsiasi valore impostato in precedenza.',
            approve: 'Approva',
            unapprove: 'Revoca approvazione',
            unapproveExportedReportsWarning: ({count}: {count: number}) => ({
                one: '1 di questi report è già stato esportato in un’integrazione contabile. Modificarlo potrebbe causare discrepanze nei dati. Sei sicuro di volerne revocare l’approvazione?',
                other: `${count} di questi report sono già stati esportati in un’integrazione contabile. Modificarli potrebbe causare discrepanze nei dati. Sei sicuro di volerne revocare l’approvazione?`,
            }),
            unapproveMayIncludeExportedReportsWarning:
                'Alcuni di questi report potrebbero essere già stati esportati in un’integrazione contabile. Modificarli potrebbe causare discrepanze nei dati. Sei sicuro di volerne revocare l’approvazione?',
            pay: 'Paga',
            delete: 'Elimina',
            hold: 'Metti in attesa',
            unhold: 'Rimuovi blocco',
            reject: 'Rifiuta',
            duplicateExpense: () => ({
                one: 'Duplica spesa',
                other: 'Duplica spese',
            }),
            noOptionsAvailable: 'Nessuna opzione disponibile per il gruppo di spese selezionato.',
            undelete: 'Ripristina',
            duplicateReport: () => ({
                one: 'Duplica report',
                other: 'Duplica report',
            }),
        },
        expensifyCardStatementPDF: {
            title: 'Scarica estratto conto',
            oneFeedAtATime: 'Seleziona le liquidazioni di un solo feed Expensify Card alla volta.',
        },
        filtersHeader: 'Filtri',
        filters: {
            requiredWithViolationFilter: 'Obbligatorio con il filtro delle violazioni',
            notAvailableWithViolationFilter: 'Non disponibile con il filtro delle violazioni',
            date: {
                before: (date?: string) => `Prima di ${date ?? ''}`,
                after: (date?: string) => `Dopo ${date ?? ''}`,
                on: (date?: string) => `Su ${date ?? ''}`,
                customDate: 'Data personalizzata',
                customRange: 'Intervallo personalizzato',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: 'Mai',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: 'Il mese scorso',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: 'Questo mese',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: 'Quest’anno',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: 'Ultimi 12 mesi',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: 'Questa settimana',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: 'La settimana scorsa',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: 'Questo trimestre',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: 'Il trimestre scorso',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: 'Quest’anno',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: 'L’anno scorso',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: 'Ultimi 30 giorni',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: 'Ultimi 90 giorni',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: 'Ultimi 6 mesi',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: 'Ultimo estratto conto',
                },
                customDay: 'Giorno personalizzato',
            },
            describeSearch: {
                title: 'Descrivi la tua ricerca',
                description: 'Descrivi in inglese semplice quali spese vuoi vedere e applicheremo automaticamente i filtri giusti.',
                inputLabel: 'Descrivi la tua ricerca',
                buttonText: 'Applica',
            },
            status: 'Stato',
            keyword: 'Parola chiave',
            keywords: 'Parole chiave',
            limit: 'Limite',
            limitDescription: 'Imposta un limite per i risultati della tua ricerca.',
            currency: 'Valuta',
            completed: 'Completato',
            amount: {
                lessThan: (amount?: string) => `Meno di ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `Minore o uguale a ${amount ?? ''}`,
                greaterThan: (amount?: string) => `Maggiore di ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `Maggiore o uguale a ${amount ?? ''}`,
                between: (greaterThan?: string, lessThan?: string) => {
                    if (greaterThan && lessThan) {
                        return `Tra ${greaterThan} e ${lessThan}`;
                    }
                    return 'Tra';
                },
                equalTo: (amount?: string) => `Uguale a ${amount ?? ''}`,
            },
            card: {
                expensify: 'Expensify',
                individualCards: 'Carte individuali',
                closedCards: 'Carte chiuse',
                cardFeeds: 'Flussi di carte',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}: {cardFeedBankName: string; cardFeedLabel?: string}) =>
                    `Tutti ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}: {cardFeedLabel?: string}) => `Tutte le carte CSV importate${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                travelBilling: 'Fatturazione viaggio consolidata',
            },
            bankAccount: {banks: 'Conti bancari', closedBankAccounts: 'Conti bancari chiusi'},
            workspace: {active: 'Attivo', archived: 'Archiviato', selectAll: 'Seleziona tutto'},
            reportField: (name: string, value: string) => `${name} è ${value}`,
            current: 'Attuale',
            past: 'Passato',
            submitted: 'Inviato',
            approved: 'Approvato',
            anyApproval: 'Qualsiasi approvazione',
            firstApprover: 'Primo approvatore',
            firstApproved: 'Approvato per primo',
            paidBy: 'Pagato da',
            paid: 'Pagato',
            exported: 'Esportato',
            posted: 'Pubblicato',
            withdrawn: 'Ritirata',
            billable: 'Fatturabile',
            rejected: 'Rifiutato',
            held: 'In sospeso',
            reimbursable: 'Rimborsabile',
            purchaseCurrency: 'Valuta di acquisto',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: 'In ordine crescente',
                [CONST.SEARCH.SORT_ORDER.DESC]: 'In discesa',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: 'Da',
                [CONST.SEARCH.GROUP_BY.CARD]: 'Carta',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'ID prelievo',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categoria',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Esercente',
                [CONST.SEARCH.GROUP_BY.TAG]: 'Etichetta',
                [CONST.SEARCH.GROUP_BY.DAY]: 'Giorno',
                [CONST.SEARCH.GROUP_BY.MONTH]: 'Mese',
                [CONST.SEARCH.GROUP_BY.WEEK]: 'Settimana',
                [CONST.SEARCH.GROUP_BY.YEAR]: 'Anno',
                [CONST.SEARCH.GROUP_BY.QUARTER]: 'Trimestre',
                [CONST.SEARCH.GROUP_BY.APPROVER]: 'Approvazione',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Violazione',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Pagato da',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Fase del workflow',
                [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Gestito da',
            },
            feed: 'Feed',
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Carta Expensify',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: 'Rimborso',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: 'Fatturazione viaggio consolidata',
            },
            is: 'È',
            has: {submittedViolation: 'Violazione inviata', approvedViolation: 'Violazione approvata'},
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: 'Invia',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: 'Approva',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: 'Paga',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: 'Esporta',
            },
            filterType: {label: 'Tipo di filtro', has: {positive: 'ha', negative: 'non ha'}, is: {positive: 'è', negative: 'non è'}},
            merchant: {
                matchType: 'Tipo di corrispondenza',
                contains: (merchant?: string) => (merchant ? `Contiene "${merchant}"` : 'Contiene'),
                equalTo: (merchant?: string) => (merchant ? `Uguale a "${merchant}"` : 'Uguale a'),
            },
            created: 'Creato',
            createdDate: 'Data di creazione',
            transactionStatus: {
                label: 'Stato transazione',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: 'In sospeso',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: 'Registrato',
                hint: 'Si applica solo alle transazioni con carta.',
            },
            searchFilters: 'Filtri di ricerca',
            noFiltersSelected: 'Nessun filtro selezionato',
            anySubmission: 'Qualsiasi invio',
            travelType: {
                label: 'Tipo di viaggio',
                [CONST.SEARCH.TRAVEL_TYPE.FLIGHT]: 'Volo',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL]: 'Hotel',
                [CONST.SEARCH.TRAVEL_TYPE.CAR]: 'Noleggio auto',
                [CONST.SEARCH.TRAVEL_TYPE.TRAIN]: 'Binario',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL_BLOCK]: 'Blocco hotel',
            },
            travelPlatform: {
                label: 'Piattaforma di viaggio',
                [CONST.SEARCH.TRAVEL_PLATFORM.EXPENSIFY_TRAVEL]: 'Expensify Travel',
                [CONST.SEARCH.TRAVEL_PLATFORM.AMEX_GBT]: 'Amex GBT/Egencia',
                [CONST.SEARCH.TRAVEL_PLATFORM.CONCUR]: 'SAP Concur',
                [CONST.SEARCH.TRAVEL_PLATFORM.NAVAN]: 'Navan',
                [CONST.SEARCH.TRAVEL_PLATFORM.FCM]: 'FCM',
                [CONST.SEARCH.TRAVEL_PLATFORM.FLIGHT_CENTRE]: 'Flight Centre',
                [CONST.SEARCH.TRAVEL_PLATFORM.SERKO]: 'Serko',
                [CONST.SEARCH.TRAVEL_PLATFORM.CTM]: 'CTM',
                [CONST.SEARCH.TRAVEL_PLATFORM.BCD_TRAVEL]: 'BCD Travel',
                [CONST.SEARCH.TRAVEL_PLATFORM.PERK]: 'Perk',
                [CONST.SEARCH.TRAVEL_PLATFORM.OTHER]: 'Altro',
            },
        },
        display: {
            label: 'Visualizza',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `Visualizza (${count})` : 'Visualizza'),
            sortBy: 'Ordina per',
            sortOrder: 'Ordine di visualizzazione',
            groupBy: 'Raggruppa per',
            limitResults: 'Limita i risultati',
        },
        has: 'Ha',
        view: {
            label: 'Visualizza',
            table: 'Tabella',
            bar: 'Bar',
            line: 'Linea',
            pie: 'Torta',
        },
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: 'Da',
            [CONST.SEARCH.GROUP_BY.CARD]: 'Carte',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Esportazioni',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categorie',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Esercenti',
            [CONST.SEARCH.GROUP_BY.TAG]: 'Tag',
            [CONST.SEARCH.GROUP_BY.DAY]: 'Giorni',
            [CONST.SEARCH.GROUP_BY.MONTH]: 'Mesi',
            [CONST.SEARCH.GROUP_BY.WEEK]: 'Settimane',
            [CONST.SEARCH.GROUP_BY.YEAR]: 'Anni',
            [CONST.SEARCH.GROUP_BY.QUARTER]: 'Trimestri',
            [CONST.SEARCH.GROUP_BY.APPROVER]: 'Approvatori',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Violazioni',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Pagatori',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Fasi del flusso di lavoro',
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Gestito da',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'Inviato',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'Approvato',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'Pagato',
        },
        moneyRequestReport: {emptyStateTitle: 'Nessuna spesa ancora', accessPlaceHolder: 'Apri per i dettagli'},
        noCategory: 'Nessuna categoria',
        noMerchant: 'Nessun esercente',
        noTag: 'Nessun tag',
        noVendor: 'Nessun fornitore',
        expenseType: 'Tipo di spesa',
        receiptType: 'Tipo di ricevuta',
        violation: 'Violazione',
        receiptTypeValues: {
            ereceipt: 'eRicevuta',
            itemized: 'Dettagliata',
            hotel: 'Hotel',
        },
        withdrawalType: 'Tipo di prelievo',
        recentSearches: 'Ricerche recenti',
        recentChats: 'Chat recenti',
        serverResults: 'Risultati di ricerca',
        searchIn: 'Cerca in',
        askConcierge: (message: string) => `Chiedi a Concierge “${message}”`,
        goTo: ({destination}: {destination: string}) => `Vai a ${destination}`,
        searchPlaceholder: 'Cerca qualcosa...',
        suggestions: 'Suggerimenti',
        suggestionsAvailable: (
            {
                count,
            }: {
                count: number;
            },
            query = '',
        ) => ({
            one: `Suggerimenti disponibili${query ? ` per ${query}` : ''}. ${count} risultato.`,
            other: (resultCount: number) => `Suggerimenti disponibili${query ? ` per ${query}` : ''}. ${resultCount} risultati.`,
        }),
        exportSearchResults: {
            title: 'Crea esportazione',
            description: 'Wow, sono davvero tanti elementi! Li raggrupperemo e Concierge ti invierà un file a breve.',
        },
        exportedTo: 'Esportato in',
        exportIntegrationAccessibilityLabel: (name: string) => `${name}, integrazione`,
        exportTemplateAccessibilityLabel: (name: string) => `${name}, modello di esportazione`,
        groupsSelected: () => ({
            one: '1 gruppo selezionato',
            other: (count: number) => `${count} gruppi selezionati`,
        }),
        exportAll: {
            selectAllMatchingItems: 'Seleziona tutti gli elementi corrispondenti',
            allMatchingItemsSelected: 'Tutti gli elementi corrispondenti selezionati',
            selectAllOnThisPage: 'Seleziona tutto in questa pagina',
        },
        errors: {
            pleaseSelectDatesForBothFromAndTo: 'Seleziona le date per Da e A',
        },
        spendOverTime: 'Spesa nel tempo',
        trip: {
            tripName: 'Nome del viaggio',
            traveler: 'Viaggiatore',
            status: {
                upcoming: 'In arrivo',
                done: 'Completato',
                canceled: 'Annullato',
                outstanding: 'In sospeso',
                rejected: 'Rifiutato',
            },
        },
        tabs: {
            expenseReports: 'Note spese',
            reports: 'Report',
            myReports: 'I miei report',
            expenses: 'Spese',
            myExpenses: 'Le mie spese',
            submit: 'Bozze',
            approve: 'Richiede approvazione',
            pay: 'Pronto per pagare',
            rejected: 'Rifiutato',
            held: 'In sospeso',
            accounting: 'Contabilità',
            export: 'In attesa di esportazione',
            unapprovedCash: 'Ratei e risconti in contanti',
            unapprovedCard: 'Ratei carta',
            statements: 'Estratti conto carta',
            reconciliation: 'Riconciliazione bancaria',
            insights: 'Analisi',
            topSpenders: 'Maggiori spendaccioni',
            topCategories: 'Categorie principali',
            topTags: 'Tag principali',
            topMerchants: 'Principali esercenti',
            violationsBySubmitter: 'Violazioni da parte dell’autore dell’invio',
            travel: 'Viaggi',
            trips: 'Viaggi',
            invoices: 'Fatture',
            monthEndClose: 'Chiusura di fine mese',
            exceptions: 'Eccezioni',
            missingReceipt: 'Ricevuta mancante',
        },
        mergeReports: {
            title: 'Unisci report',
            description: 'Seleziona il report da mantenere. Tutte le spese verranno spostate al suo interno e gli altri report verranno eliminati.',
            exportedWarning: 'Uno o più report selezionati sono già stati esportati in un’integrazione contabile. Fonderli potrebbe causare dati duplicati se vengono esportati di nuovo.',
            reportFieldsMismatch: '<strong>Questi report hanno valori diversi nei campi del report.</strong> Per unirli, prima fai in modo che i campi del report coincidano in ogni report.',
            listPage: {noEligibleReportsFound: 'Nessun report idoneo trovato', noEligibleReportsFoundSubtitle: 'Non hai nessun report che possa essere unito.'},
        },
        periodSoFar: ({period}: {period: string}) => `${period} finora`,
        weekOf: ({date}: {date: string}) => `Settimana del ${date}`,
        saveEdits: {
            title: 'Salva modifiche',
            prompt: ({name}: {name: string}) => `Aggiornare le modifiche a "${name}" o crearne una nuova?`,
            createNew: 'Crea nuovo',
            updateExisting: 'Aggiorna esistente',
        },
        chartValueUnavailable: 'Non disponibile',
    },
    genericErrorPage: {
        title: 'Oops, qualcosa è andato storto!',
        body: {
            helpTextMobile: 'Chiudi e riapri l’app oppure passa a',
            helpTextWeb: 'web.',
            helpTextConcierge: 'Se il problema persiste, contatta',
        },
        refresh: 'Aggiorna',
    },
    fileDownload: {
        inProgress: 'Download in corso...',
        success: {
            title: 'Scaricato!',
            message: 'Allegato scaricato correttamente!',
            open: 'Apri',
            qrMessage:
                'Controlla la cartella delle foto o dei download per una copia del tuo codice QR. Suggerimento: aggiungilo a una presentazione così il tuo pubblico potrà scannerizzarlo e connettersi direttamente con te.',
        },
        generalError: {
            title: 'Errore allegato',
            message: "Impossibile scaricare l'allegato",
        },
        permissionError: {
            title: "Accesso all'archiviazione",
            message: 'Expensify non può salvare gli allegati senza l’accesso all’archiviazione. Tocca Impostazioni per aggiornare le autorizzazioni.',
        },
    },
    settlement: {
        status: {pending: 'In sospeso', cleared: 'Compensato', failed: 'Non riuscito', never: 'Mai', cashBack: 'Cashback'},
        failedError: ({link}: {link: string}) => `Riproveremo a effettuare questa liquidazione quando <a href="${link}">sblocchi il tuo conto</a>.`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • ID prelievo: ${withdrawalID}`,
    },
    paidStatus: {markedAsPaid: 'Contrassegnato come pagato', withdrawing: 'Prelievo', confirmed: 'Confermato'},
    reportLayout: {
        switchToTableView: 'Passa alla vista tabella',
        switchToExpenseView: 'Passa alla vista spesa',
        reportLayout: 'Layout del report',
        groupByLabel: 'Raggruppa per:',
        selectGroupByOption: 'Seleziona come raggruppare le spese del rapporto',
        uncategorized: 'Senza categoria',
        noTag: 'Nessun tag',
        selectGroup: ({groupName}: {groupName: string}) => `Seleziona tutte le spese in ${groupName}`,
        groupBy: {
            category: 'Categoria',
            tag: 'Etichetta',
        },
    },
    report: {
        newReport: {
            createExpense: 'Crea spesa',
            createReport: 'Crea resoconto',
            chooseWorkspace: 'Scegli uno spazio di lavoro per questo report.',
            emptyReportConfirmationTitle: 'Hai già un report vuoto',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) =>
                `Sei sicuro di voler creare un altro report in ${workspaceName}? Puoi accedere ai tuoi report vuoti in`,
            emptyReportConfirmationDontShowAgain: 'Non mostrarmelo più',
            genericWorkspaceName: 'questo spazio di lavoro',
        },
        genericCreateReportFailureMessage: 'Errore imprevisto durante la creazione di questa chat. Riprova più tardi.',
        genericAddCommentFailureMessage: 'Errore imprevisto durante la pubblicazione del commento. Riprova più tardi.',
        genericUpdateReportFieldFailureMessage: "Errore imprevisto durante l'aggiornamento del campo. Riprova più tardi.",
        genericUpdateReportNameEditFailureMessage: 'Errore imprevisto durante la rinomina del report. Riprova più tardi.',
        noActivityYet: 'Ancuna nessuna attività',
        collapsedSystemMessages: () => ({
            one: 'mostra 1 aggiornamento',
            other: (count: number) => `mostra ${count} aggiornamenti`,
        }),
        connectionSettings: 'Impostazioni di connessione',
        actions: {
            type: {
                changeField: (oldValue: string | undefined, newValue: string, fieldName: string) => `ha modificato ${fieldName} in "${newValue}" (in precedenza "${oldValue}")`,
                changeFieldEmpty: (newValue: string, fieldName: string) => `imposta ${fieldName} su "${newValue}"`,
                changeFieldRemoved: (oldValue: string, fieldName: string) => `ha rimosso ${fieldName} (in precedenza "${oldValue}")`,
                changeFieldCleared: (fieldName: string) => `ha rimosso ${fieldName}`,
                changeReportPolicy: (toPolicyName: string, fromPolicyName?: string) => {
                    if (!toPolicyName) {
                        return `ha modificato il workspace${fromPolicyName ? `(precedentemente ${fromPolicyName})` : ''}`;
                    }
                    return `ha modificato lo spazio di lavoro in ${toPolicyName}${fromPolicyName ? `(precedentemente ${fromPolicyName})` : ''}`;
                },
                changeType: (oldType: string, newType: string) => `ha modificato il tipo da ${oldType} a ${newType}`,
                exportedToCSV: `esportato in CSV`,
                exportedToIntegration: {
                    automatic: (label: string) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `esportato in ${translatedLabel}`;
                    },
                    automaticActionOne: (label: string) => `esportato su ${label} tramite`,
                    automaticActionTwo: 'impostazioni di contabilità',
                    manual: (label: string) => `ha contrassegnato questo resoconto come esportato manualmente in ${label}.`,
                    automaticActionThree: 'e ha creato correttamente un record per',
                    reimburseableLink: 'spese vive',
                    nonReimbursableLink: 'spese con carta aziendale',
                    pending: (label: string) => `ha iniziato a esportare questo resoconto su ${label}...`,
                    travelCardLink: 'spese con carta di viaggio',
                },
                integrationsMessage: (errorMessage: string, label: string, linkText?: string, linkURL?: string) =>
                    `esportazione di questo report su ${label} non riuscita ("${errorMessage}${linkText ? `<a href="${linkURL}">${linkText}</a>` : ''}")`,
                managerAttachReceipt: `ha aggiunto una ricevuta`,
                managerDetachReceipt: `ha rimosso una ricevuta`,
                markedReimbursed: (amount: string, currency: string) => `pagato ${currency}${amount} altrove`,
                markedReimbursedFromIntegration: (amount: string, currency: string) => `pagato ${currency}${amount} tramite integrazione`,
                outdatedBankAccount: `impossibile elaborare il pagamento a causa di un problema con il conto bancario del pagatore`,
                reimbursementACHBounceDefault: `impossibile elaborare il pagamento a causa di un numero di instradamento/conto errato o di un conto chiuso`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `impossibile elaborare il pagamento: ${returnReason}`,
                reimbursementACHCancelled: `ha annullato il pagamento`,
                reimbursementAccountChanged: `impossibile elaborare il pagamento, poiché il pagatore ha cambiato conto bancario`,
                reimbursementDelayed: `Abbiamo elaborato il pagamento, ma è in ritardo di 1-2 giorni lavorativi.`,
                selectedForRandomAudit: `selezionato casualmente per la revisione`,
                selectedForRandomAuditMarkdown: `selezionato in modo casuale per la revisione`,
                share: (to: string) => `ha invitato il membro ${to}`,
                unshare: (to: string) => `ha rimosso il membro ${to}`,
                stripePaid: (amount: string, currency: string) => `ha pagato ${currency}${amount}`,
                takeControl: `ha preso il controllo`,
                integrationSyncFailed: (label: string, errorMessage: string, workspaceAccountingLink?: string) =>
                    `si è verificato un problema di sincronizzazione con ${label}${errorMessage ? ` ("${errorMessage}")` : ''}. Risolvi il problema nelle <a href="${workspaceAccountingLink}">impostazioni dello spazio di lavoro</a>.`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `(Ripetuto ${count} volte.)`,
                exportFailed: ({count, workspaceAccountingLink}: {count: number; workspaceAccountingLink: string}) => ({
                    one: `1 report non è stato esportato. Risolvi il problema nelle <a href="${workspaceAccountingLink}">impostazioni dello spazio di lavoro</a>.`,
                    other: `${count} report non sono stati esportati. Risolvi il problema nelle <a href="${workspaceAccountingLink}">impostazioni dello spazio di lavoro</a>.`,
                }),
                reExportFailedReports: 'Riesporta i report non riusciti',
                reExportQueued: 'Nuovo tentativo in coda',
                reportsAlreadyExporting: 'L’esportazione di questi report era già in corso.',
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `La connessione ${feedName} è interrotta. Per ripristinare le importazioni della carta, <a href='${workspaceCompanyCardRoute}'>accedi alla tua banca</a>.`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `La connessione ${feedName} è interrotta da 30 giorni. <a href='${workspaceCompanyCardRoute}'>Accedi alla tua banca</a> per risolvere il problema oppure <a href='${workspaceCompanyCardSettingsRoute}'>rimuovi la connessione</a> se non è più utilizzata. Non perderai nessuna spesa inviata se la rimuovi.`,
                companyCardConsentExpiring: ({
                    feedName,
                    warningDaysBeforeExpiry,
                    workspaceCompanyCardRoute,
                    mentionedAccountID,
                }: {
                    feedName: string;
                    warningDaysBeforeExpiry: number;
                    workspaceCompanyCardRoute: string;
                    mentionedAccountID?: number;
                }) => {
                    let warningTime = 'presto';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = 'tra un mese';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = 'tra due settimane';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = 'tra una settimana';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute
                        ? `<a href='${workspaceCompanyCardRoute}'>Riconnetti la carta prima della scadenza del consenso</a>.`
                        : 'Riconnetti la carta prima della scadenza del consenso.';
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>, la connessione della tua carta ` : 'La connessione della tua carta ';
                    return `${intro}<strong>${feedName}</strong> dovrà rinnovare il consenso ${warningTime}. Le transazioni vengono ancora sincronizzate, ma potrebbero smettere di essere importate se il consenso non viene rinnovato. ${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `la connessione Plaid al conto bancario della tua azienda non funziona. Per favore, <a href='${walletRoute}'>ricollega il conto bancario ${maskedAccountNumber}</a> così puoi continuare a usare le tue Carte Expensify.`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR ? 'un' : 'a';
                    return didJoinPolicy ? `${email} si è unito tramite il link di invito allo spazio di lavoro` : `ha aggiunto ${email} come ${article} ${translatedRole}`;
                },
                updateRole: (email: string, currentRole: string, newRole: string) => `ha aggiornato il ruolo di ${email} a ${newRole} (in precedenza ${currentRole})`,
                updatedCustomField1: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `rimossa la campo personalizzato 1 di ${email} (in precedenza “${previousValue}”)`;
                    }
                    return !previousValue
                        ? `ha aggiunto "${newValue}" al campo personalizzato 1 di ${email}`
                        : `ha modificato il campo personalizzato 1 di ${email} in "${newValue}" (precedentemente "${previousValue}")`;
                },
                updatedCustomField2: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `rimossa la sezione personalizzata 2 di ${email} (in precedenza “${previousValue}”)`;
                    }
                    return !previousValue
                        ? `aggiunto "${newValue}" al campo personalizzato 2 di ${email}`
                        : `ha modificato il campo personalizzato 2 di ${email} in "${newValue}" (in precedenza "${previousValue}")`;
                },
                leftWorkspace: (nameOrEmail: string) => `${nameOrEmail} ha lasciato lo spazio di lavoro`,
                removeMember: (email: string, role: string) => `ha rimosso ${role} ${email}`,
                removedConnection: (connectionName: AllConnectionName) => `rimossa connessione a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                addedConnection: (connectionName: AllConnectionName) => `collegato a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: 'ha lasciato la chat',
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `il conto bancario aziendale ${maskedBankAccountNumber} è stato bloccato automaticamente a causa di un problema con il rimborso o con il regolamento della Carta Expensify. Risolvi il problema nelle <a href="${linkURL}">impostazioni dello spazio di lavoro</a>.`,
                leftTheChatWithName: (nameOrEmail: string) => `${nameOrEmail ? `${nameOrEmail}: ` : ''} ha lasciato la chat`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `Apri l'app mobile di Expensify per esaminare la tua transazione di${amountAndMerchantText ? ` ${amountAndMerchantText}` : ''}`;
                },
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `I Rimborsi globali sono stati abilitati da ${adminName} sul conto ${bankName ? `${bankName} ` : ''} che termina con ${lastFour}. I tassi di cambio e le commissioni esatti non possono essere visualizzati in anteprima prima del pagamento quando i report transfrontalieri vengono pagati automaticamente. Consulta le tue <a href="${autoPaySettingsURL}">impostazioni di pagamento automatico</a> per maggiori informazioni su tassi e commissioni.`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `L’arrivo dei fondi è ora previsto per il ${expectedDate}.`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `Ottime notizie, i fondi dovrebbero arrivare entro il ${expectedDate}.`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `Fondi arrivati il ${arrivalDate}.`,
                reimbursementArrivedWithoutDate: 'Fondi arrivati.',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `Pagamento non riuscito: ${reason}. I fondi molto probabilmente verranno restituiti, anche se il pagamento potrebbe comunque essere completato in ritardo. Aspetta un nuovo aggiornamento. Chatta con <concierge-link>Concierge</concierge-link>.`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: 'la banca del destinatario l’ha rifiutato',
                    wrongAccountNumber: 'numero di conto non corretto',
                    wrongAccountDetails: 'numero di conto o codice bancario non corretto',
                    wrongBankCode: 'codice bancario non corretto',
                    wrongBranchCode: 'codice filiale errato',
                    wrongAccountType: 'tipo di conto non corretto',
                    wrongCardNumber: 'numero carta non corretto',
                    wrongCardType: 'la banca del destinatario non accetta questo tipo di carta',
                    wrongName: 'il nome del titolare del conto non corrisponde',
                    wrongPhoneNumber: 'numero di telefono del destinatario non corretto',
                    wrongIdNumber: 'numero ID destinatario non corretto',
                    wrongRutNumber: 'codice fiscale del destinatario errato',
                    taxIdNotMatching: 'il codice fiscale non corrisponde al nome del destinatario',
                    wrongCurrency: 'il conto del destinatario è in una valuta diversa',
                    accountDoesNotExist: 'il conto non esiste presso la banca del destinatario',
                    externalIdentifierDetailsHaveChanged: 'i dati bancari del destinatario sono cambiati',
                    accountClosed: 'il conto del destinatario è chiuso',
                    accountFrozen: 'il conto del destinatario è bloccato',
                    accountBlocked: 'il conto del destinatario è bloccato',
                    accountLimitReached: 'il conto del destinatario ha raggiunto un limite',
                    taxIdSuspended: 'il codice fiscale del destinatario è sospeso',
                    cannotAcceptFrom3rdParty: 'la banca del destinatario non accetta pagamenti di terzi',
                    creditingAccountForbidden: 'non è possibile accreditare il conto del destinatario',
                    businessPaymentsForbidden: 'il conto del destinatario non accetta pagamenti business',
                    returnRequestedByRecipient: 'il destinatario ne ha chiesto la restituzione',
                    fundsNotExpectedReturned: 'la banca del destinatario non se lo aspettava e lo ha restituito',
                    duplicateEntry: "la banca del destinatario l'ha considerato un pagamento duplicato",
                    mandateNotFilledIn: 'il destinatario non ha compilato in tempo il modulo della sua banca',
                    requestForInformationExpired: 'una richiesta di ulteriori informazioni è scaduta',
                    wrongReference: 'il riferimento di pagamento è stato rifiutato',
                    wrongPaymentPurpose: 'lo scopo del pagamento è stato rifiutato',
                    senderRequestedToCancel: 'il pagamento è stato annullato',
                    technicalIssue: 'un problema tecnico con il nostro partner per i pagamenti',
                    technicalIssueRetryable: 'un problema tecnico con il nostro partner per i pagamenti, che riproverà',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) =>
                    `I fondi sono stati restituiti al conto bancario ${bankAccountLastFour}. Puoi riprovare ad effettuare il pagamento.`,
                reimbursementRefundedWithoutBankAccount: 'I fondi sono stati restituiti. Puoi riprovare a effettuare il pagamento.',
                reimbursementHeld:
                    'Pagamento in sospeso mentre il nostro partner completa una verifica. Aspetta un altro aggiornamento. Chatta con <concierge-link>Concierge</concierge-link>.',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `Pagamento effettuato, i fondi dovrebbero arrivare entro il ${expectedDate}.`,
                reimbursementReleasedWithoutDate: 'Pagamento effettuato.',
            },
            error: {
                invalidCredentials: 'Credenziali non valide, controlla la configurazione della tua connessione.',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}: {summary: string; count: number; date: string}) => ({
            one: `${summary} per 1 giorno fino al ${date}`,
            other: `${summary} per ${count} giorni fino al ${date}`,
        }),
        oooEventSummaryPartialDay: (summary: string, timePeriod: string, date: string) => `${summary} dal ${timePeriod} del ${date}`,
        startTimer: 'Avvia timer',
        stopTimer: (duration: string) => `Ferma timer (${duration})`,
        scheduleOOO: 'Pianifica OOO',
        scheduleOOOTitle: 'Programma assenza dall’ufficio',
        date: 'Data di inizio',
        endDate: 'Data di fine',
        time: 'Ora (formato 24 ore)',
        durationAmount: 'Durata',
        durationUnit: 'Unità',
        leaveType: 'Tipo di permesso',
        normalOOO: 'Fuori sede normale',
        reason: 'Motivo',
        workingPercentage: 'Percentuale lavorativa',
        dateRequired: 'La data di inizio è obbligatoria.',
        endDateBeforeStart: 'La data di fine non può essere precedente alla data di inizio.',
        invalidTimeFormat: 'Inserisci un orario valido nel formato 24 ore (ad es. 14:30).',
        enterANumber: 'Inserisci un numero.',
        hour: 'ore',
        day: 'giorni',
        week: 'settimane',
        month: 'mesi',
    },
    footer: {
        features: 'Funzionalità',
        expenseManagement: 'Gestione spese',
        spendManagement: 'Gestione delle spese',
        expenseReports: 'Note spese',
        companyCreditCard: 'Carta di credito aziendale',
        receiptScanningApp: 'App per la scansione delle ricevute',
        billPay: 'Pagamento fatture',
        invoicing: 'Fatturazione',
        CPACard: 'Carta CPA',
        payroll: 'Libro paga',
        travel: 'Viaggi',
        resources: 'Risorse',
        expensifyApproved: 'Approvato da Expensify!',
        pressKit: 'Kit stampa',
        support: 'Assistenza',
        expensifyHelp: 'ExpensifyHelp',
        terms: 'Termini di servizio',
        privacy: 'Privacy',
        learnMore: 'Scopri di più',
        aboutExpensify: 'Informazioni su Expensify',
        blog: 'Blog',
        jobs: 'Lavori',
        expensifyOrg: 'Expensify.org',
        investorRelations: 'Relazioni con gli investitori',
        getStarted: 'Inizia',
        createAccount: 'Crea un nuovo account',
        logIn: 'Accedi',
    },
    allStates: COMMON_CONST.STATES as States,
    allCountries: CONST.ALL_COUNTRIES as AllCountries,
    accessibilityHints: {
        navigateToChatsList: 'Torna all’elenco delle chat',
        chatWelcomeMessage: 'Messaggio di benvenuto in chat',
        navigatesToChat: 'Va a una chat',
        newMessageLineIndicator: 'Indicatore di nuova riga di messaggio',
        chatMessage: 'Messaggio chat',
        lastChatMessagePreview: 'Anteprima ultimo messaggio chat',
        workspaceName: 'Nome workspace',
        chatUserDisplayNames: 'Nomi visualizzati dei membri della chat',
        scrollToNewestMessages: 'Scorri ai messaggi più recenti',
        scrollToActionBadgeTarget: "Scorri all'azione che richiede attenzione",
        preStyledText: 'Testo preformattato',
        viewAttachment: 'Visualizza allegato',
        contextMenuAvailable: 'Menu contestuale disponibile. Premi Shift+F10 per aprirlo.',
        contextMenuAvailableMacOS: 'Menu contestuale disponibile. Premi VO-Shift-M per aprirlo.',
        contextMenuAvailableNative: 'Menu contestuale disponibile. Tocca due volte e tieni premuto per aprirlo.',
        selectAllFeatures: 'Seleziona tutte le funzionalità',
        selectAllTransactions: 'Seleziona tutte le transazioni',
        selectAllItems: 'Seleziona tutti gli elementi',
        openActionsMenu: 'Apri menu azioni',
        selectAllCategories: 'Seleziona tutte le categorie',
        selectAllDistanceRates: 'Seleziona tutte le tariffe chilometriche',
        selectAllTags: 'Seleziona tutti i tag',
        selectAllTaxes: 'Seleziona tutte le imposte',
        selectAllPerDiemRates: 'Seleziona tutte le tariffe giornaliere',
        selectAllMembers: 'Seleziona tutti i membri',
        selectAllValues: 'Seleziona tutti i valori',
        selectAllRules: 'Seleziona tutte le regole',
        openConciergeActionsMenu: 'Apri il menu azioni di Concierge',
        chatDetails: (chatName: string) => `Dettagli ${chatName}`,
    },
    parentReportAction: {
        deletedReport: 'Report eliminato',
        deletedMessage: 'Messaggio eliminato',
        deletedExpense: 'Spesa eliminata',
        reversedTransaction: 'Transazione stornata',
        deletedTask: 'Attività eliminata',
        hiddenMessage: 'Messaggio nascosto',
    },
    threads: {
        thread: 'Thread',
        replies: 'Risposte',
        reply: 'Rispondi',
        from: 'Da',
        in: 'in',
        parentNavigationSummary: (reportName?: string, workspaceName?: string) => `Da ${reportName}${workspaceName ? `in ${workspaceName}` : ''}`,
    },
    qrCodes: {
        qrCode: 'Codice QR',
        copy: 'Copia URL',
        copied: 'Copiato!',
    },
    moderation: {
        flagDescription: 'Tutti i messaggi contrassegnati verranno inviati a un moderatore per la revisione.',
        chooseAReason: 'Scegli un motivo per la segnalazione qui sotto:',
        spam: 'Spam',
        spamDescription: 'Promozione non richiesta e fuori tema',
        inconsiderate: 'Sconsiderato',
        inconsiderateDescription: 'Frasi offensive o irrispettose, con intenzioni discutibili',
        intimidation: 'Intimidazione',
        intimidationDescription: 'Portare avanti un programma in modo aggressivo nonostante obiezioni fondate',
        bullying: 'Bullismo',
        bullyingDescription: 'Prendere di mira un individuo per ottenere obbedienza',
        harassment: 'Molestia',
        harassmentDescription: 'Comportamento razzista, misogino o comunque ampiamente discriminatorio',
        assault: 'Aggressione',
        assaultDescription: 'Attacco emotivo mirato specificamente con l’intenzione di causare danno',
        flaggedContent: 'Questo messaggio è stato segnalato per violazione delle nostre regole della community e il contenuto è stato nascosto.',
        hideMessage: 'Nascondi messaggio',
        revealMessage: 'Mostra messaggio',
        levelOneResult: 'Invia un avviso anonimo e il messaggio viene segnalato per revisione.',
        levelTwoResult: 'Messaggio nascosto dal canale, con avviso anonimo e segnalazione del messaggio per revisione.',
        levelThreeResult: 'Messaggio rimosso dal canale, avviso anonimo inviato e messaggio segnalato per revisione.',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: 'Invita a inviare le spese',
        inviteToChat: 'Invita solo alla chat',
        nothing: 'Non fare nulla',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: 'Accetta',
        decline: 'Rifiuta',
    },
    actionableMentionTrackExpense: {
        submitToFriend: 'Invia a un amico',
        submitToEmployer: 'Invia al mio datore di lavoro',
        categorize: 'Classificala',
        share: 'Condividilo con il mio commercialista',
        nothing: 'Niente per ora',
    },
    teachersUnitePage: {
        teachersUnite: 'Insegnanti uniti',
        joinExpensifyOrg:
            'Unisciti a Expensify.org per eliminare le ingiustizie in tutto il mondo. L’attuale campagna “Teachers Unite” supporta gli insegnanti ovunque, dividendo i costi delle forniture scolastiche essenziali.',
        iKnowATeacher: 'Conosco un insegnante',
        iAmATeacher: 'Sono un insegnante',
        personalKarma: {
            title: 'Attiva il Karma personale',
            description: 'Dona 1 $ a Expensify.org per ogni 500 $ che spendi ogni mese',
            stopDonationsPrompt: 'Sei sicuro di voler smettere di donare a Expensify.org?',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: 'Eccellente! Condividi le loro informazioni così possiamo metterci in contatto con loro.',
        introSchoolPrincipal: 'Introduzione al dirigente scolastico',
        schoolPrincipalVerifyExpense:
            'Expensify.org divide il costo del materiale scolastico essenziale affinché gli studenti provenienti da famiglie a basso reddito possano avere un’esperienza di apprendimento migliore. Al/Alla tuo/a preside verrà chiesto di verificare le tue spese.',
        principalFirstName: 'Nome di battesimo del titolare',
        principalLastName: 'Cognome del titolare',
        principalWorkEmail: 'Email di lavoro principale',
        updateYourEmail: 'Aggiorna il tuo indirizzo email',
        updateEmail: 'Aggiorna indirizzo email',
        schoolMailAsDefault: (contactMethodsRoute: string) =>
            `Prima di procedere, assicurati di impostare la tua email scolastica come metodo di contatto predefinito. Puoi farlo in Impostazioni > Profilo > <a href="${contactMethodsRoute}">Metodi di contatto</a>.`,
        error: {
            enterPhoneEmail: 'Inserisci un indirizzo email o un numero di telefono validi',
            enterEmail: "Inserisci un'email",
            enterValidEmail: "Inserisci un'email valida",
            tryDifferentEmail: 'Prova con un’altra email',
        },
    },
    cardTransactions: {
        notActivated: 'Non attivato',
        outOfPocket: 'Rimborsabile',
        companySpend: 'Non rimborsabile',
        personalCard: 'Carta personale',
        companyCard: 'Carta aziendale',
        expensifyCard: 'Carta Expensify',
        travelBilling: 'Fatturazione viaggio consolidata',
        travelCard: 'Carta Viaggio',
    },
    distance: {
        addStop: 'Aggiungi fermata',
        address: 'Indirizzo',
        reuseRoute: 'Riusa percorso',
        reusePriorRoute: 'Riusa percorso precedente',
        choosePreviousRoute: 'Scegli un percorso precedente qui sotto:',
        findARoute: 'Trova un percorso',
        lastUsed: ({date}: {date: string}) => `Ultimo utilizzo ${date}`,
        end: 'Fine',
        waypointDescription: {
            start: 'Avvia',
            stop: 'Interrompi',
        },
        mapPending: {
            title: 'Mappatura in sospeso',
            subtitle: 'La mappa verrà generata quando torni online',
            onlineSubtitle: 'Un momento mentre configuriamo la mappa',
            errorTitle: 'Errore mappa',
            errorSubtitle: 'Si è verificato un errore durante il caricamento della mappa. Riprova.',
        },
        error: {
            selectSuggestedAddress: 'Seleziona un indirizzo suggerito o usa la posizione attuale',
            mapOrGpsDistanceRequired: {
                title: 'Richiedi GPS o inserimento su mappa',
                description: 'Questo spazio di lavoro richiede spese chilometriche basate su mappa o tracciate tramite GPS.',
            },
        },
        odometer: {
            startReading: 'Inizia a leggere',
            endReading: 'Fine lettura',
            saveForLater: 'Salva per dopo',
            totalDistance: 'Distanza totale',
            startMessageWeb: 'Aggiungi una foto del contachilometri all’<strong>inizio</strong> del tuo viaggio. Trascina qui un file oppure scegli un file da caricare.',
            endMessageWeb: 'Aggiungi una foto del contachilometri scattata alla <strong>fine</strong> del viaggio. Trascina qui un file oppure scegli un file da caricare.',
            startTitle: 'Foto iniziale del contachilometri',
            endTitle: 'Foto contachilometri finale',
            deleteOdometerPhoto: 'Elimina foto del contachilometri',
            deleteOdometerPhotoConfirmation: 'Sei sicuro di voler eliminare questa foto del contachilometri?',
            cameraAccessRequired: 'Per scattare foto è necessario l’accesso alla fotocamera.',
            snapPhotoStart: "<muted-text-label>Scatta una foto del contachilometri all'<strong>inizio</strong> del viaggio.</muted-text-label>",
            snapPhotoEnd: '<muted-text-label>Scatta una foto del contachilometri alla <strong>fine</strong> del viaggio.</muted-text-label>',
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `Originale: ${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `Rimosso ${distance} miglio di tragitto pendolare`,
                    other: `Rimosse ${distance} miglia di pendolarismo`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `Rimosso ${distance} chilometro di tragitto pendolare`,
                    other: `Rimossi ${distance} chilometri di pendolarismo`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `Rimossi ${distance} ${unit} per il pendolarismo in base a ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">impostazioni distanza spazio di lavoro</a>` : 'impostazioni distanza spazio di lavoro'}.`,
        },
    },
    gps: {
        error: {
            failedToStart: 'Impossibile avviare il tracciamento della posizione.',
            failedToGetPermissions: 'Impossibile ottenere le autorizzazioni di posizione richieste.',
        },
        trackingDistance: 'Rilevamento della distanza in corso...',
        stopped: 'Interrotto',
        start: 'Avvia',
        stop: 'Interrompi',
        save: 'Salva',
        resume: 'Riprendi',
        discard: 'Scarta',
        edit: 'Modifica',
        editStop: 'Modifica fermata',
        totalDistance: 'Distanza totale',
        discardDistanceTrackingModal: {
            title: 'Annulla rilevamento distanza',
            prompt: 'Sei sicuro? Questo eliminerà il tuo percorso attuale e non potrà essere annullato.',
            confirm: 'Annulla rilevamento distanza',
        },
        zeroDistanceTripModal: {
            title: 'Impossibile creare la spesa',
            prompt: 'Non puoi creare una spesa con la stessa località di partenza e di arrivo.',
        },
        locationRequiredModal: {
            title: 'Accesso alla posizione richiesto',
            prompt: 'Consenti l’accesso alla posizione nelle impostazioni del dispositivo per iniziare il tracciamento della distanza GPS.',
            allow: 'Consenti',
        },
        androidBackgroundLocationRequiredModal: {
            title: 'Accesso alla posizione in background richiesto',
            prompt: 'Consenti l’accesso alla posizione in background nelle impostazioni del tuo dispositivo (opzione “Consenti sempre”) per avviare il tracciamento della distanza tramite GPS.',
        },
        preciseLocationRequiredModal: {
            title: 'Posizione precisa richiesta',
            prompt: 'Abilita "posizione precisa" nelle impostazioni del dispositivo per avviare il tracciamento della distanza tramite GPS.',
        },
        desktop: {
            title: 'Tieni traccia della distanza sul tuo telefono',
            subtitle: 'Registra automaticamente miglia o chilometri con il GPS e trasforma subito i viaggi in spese.',
            button: "Scarica l'app",
        },
        notification: {
            title: 'Monitoraggio GPS in corso',
            body: "Vai all'app per completare",
        },
        continueGpsTripModal: {
            title: 'Continuare la registrazione del viaggio GPS?',
            prompt: 'Sembra che l’app si sia chiusa durante il tuo ultimo viaggio GPS. Vuoi continuare la registrazione da quel viaggio?',
            confirm: 'Continua viaggio',
            cancel: 'Visualizza viaggio',
        },
        signOutWarningTripInProgress: {
            title: 'Monitoraggio GPS in corso',
            prompt: 'Sei sicuro di voler annullare il viaggio e disconnetterti?',
            confirm: 'Annulla e disconnetti',
        },
        switchToODWarningTripInProgress: {
            title: 'Monitoraggio GPS in corso',
            prompt: 'Sei sicuro di voler interrompere il tracciamento GPS e passare a Expensify Classic?',
            confirm: 'Interrompi e cambia',
        },
        switchAccountWarningTripInProgress: {
            title: 'Monitoraggio GPS in corso',
            prompt: 'Sei sicuro di voler interrompere il tracciamento GPS e cambiare account?',
            confirm: 'Interrompi e cambia',
        },
        locationServicesRequiredModal: {
            title: 'Accesso alla posizione richiesto',
            confirm: 'Apri impostazioni',
            prompt: 'Consenti l’accesso alla posizione nelle impostazioni del dispositivo per iniziare il tracciamento della distanza GPS.',
        },
        gpsFloatingPillText: 'Tracciamento GPS in corso...',
        liveActivity: {subtitle: 'Rilevamento distanza', button: 'Visualizza avanzamento', lockScreenBadgeText: 'Distanza', lockScreenTrackingText: 'Tracciamento in corso...'},
    },
    reportCardLostOrDamaged: {
        screenTitle: 'Pagella smarrita o danneggiata',
        nextButtonLabel: 'Avanti',
        reasonTitle: 'Perché ti serve una nuova carta?',
        cardDamaged: 'La mia carta è danneggiata',
        cardLostOrStolen: 'La mia carta è stata smarrita o rubata',
        confirmAddressTitle: 'Conferma l’indirizzo postale per la tua nuova carta.',
        cardDamagedInfo: 'La tua nuova carta arriverà tra 2-3 giorni lavorativi. La tua carta attuale continuerà a funzionare finché non attivi quella nuova.',
        cardLostOrStolenInfo:
            'La tua carta attuale verrà disattivata in modo permanente non appena l’ordine sarà effettuato. La maggior parte delle carte arriva entro pochi giorni lavorativi.',
        address: 'Indirizzo',
        deactivateCardButton: 'Disattiva carta',
        shipNewCardButton: 'Spedisci nuova carta',
        addressError: 'Indirizzo obbligatorio',
        reasonError: 'Il motivo è obbligatorio',
        successTitle: 'La tua nuova carta è in arrivo!',
        successDescription: 'Dovrai attivarla quando arriverà tra pochi giorni lavorativi. Nel frattempo, puoi usare una carta virtuale.',
    },
    eReceipt: {
        guaranteed: 'eReceipt garantita',
        transactionDate: 'Data transazione',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: 'Avvia una chat, <success><strong>presenta un amico</strong></success>.',
            header: 'Avvia una chat, invita un amico',
            closeAccessibilityLabel: 'Chiudi, avvia una chat, invita un amico, banner',
            body: 'Vuoi che anche i tuoi amici usino Expensify? Inizia una chat con loro e ci occuperemo noi del resto.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: 'Invia una nota spese, <success><strong>presenta il tuo team</strong></success>.',
            header: 'Invia una spesa, invita il tuo team',
            closeAccessibilityLabel: 'Chiudi, invia una spesa, invita il tuo team, banner',
            body: 'Vuoi che anche il tuo team usi Expensify? Invia loro una spesa e noi ci occuperemo del resto.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: 'Presenta un amico',
            body: 'Vuoi che anche i tuoi amici usino Expensify? Basta chattare, pagare o dividere una spesa con loro e noi ci occuperemo del resto. Oppure condividi semplicemente il tuo link di invito!',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: 'Presenta un amico',
            header: 'Presenta un amico',
            body: 'Vuoi che anche i tuoi amici usino Expensify? Basta chattare, pagare o dividere una spesa con loro e noi ci occuperemo del resto. Oppure condividi semplicemente il tuo link di invito!',
        },
        copyReferralLink: 'Copia link di invito',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `Chatta con il tuo account executive in <a href="${href}">${adminReportName}</a> per avere aiuto`,
        default: `Invia un messaggio a <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link> per ricevere aiuto con la configurazione`,
    },
    violations: {
        allTagLevelsRequired: 'Tutti i tag obbligatori',
        autoReportedRejectedExpense: 'Questa spesa è stata rifiutata.',
        billableExpense: 'Addebitabile non più valido',
        cashExpenseWithNoReceipt: (formattedLimit?: string) => `Ricevuta obbligatoria${formattedLimit ? `oltre ${formattedLimit}` : ''}`,
        categoryNotAllowed: 'Categoria non consentita',
        categoryOutOfPolicy: 'Categoria non più valida',
        conversionSurcharge: (surcharge: number) => `Applicato un sovrapprezzo di conversione del ${surcharge}%`,
        customUnitOutOfPolicy: 'Tariffa non valida per questo spazio di lavoro',
        duplicatedTransaction: 'Duplice potenziale',
        fieldRequired: 'I campi del report sono obbligatori',
        futureDate: 'Data futura non consentita',
        inactiveVendor: 'Fornitore non più valido',
        invoiceMarkup: (invoiceMarkup: number) => `Maggiorato del ${invoiceMarkup}%`,
        maxAge: (maxAge: number) => `Data precedente a ${maxAge} giorni`,
        missingCategory: 'Categoria mancante',
        missingComment: 'Descrizione obbligatoria per la categoria selezionata',
        missingAttendees: 'Per questa categoria sono richiesti più partecipanti',
        missingTag: (tagName?: string) => `Manca ${tagName ?? 'etichetta'}`,
        modifiedAmount: (type?: ViolationDataType, displayPercentVariance?: number) => {
            switch (type) {
                case 'distance':
                    return "L'importo differisce dalla distanza calcolata";
                case 'card':
                    return 'Importo maggiore della transazione con carta';
                default:
                    if (displayPercentVariance) {
                        return `Importo superiore del ${displayPercentVariance}% rispetto alla ricevuta scannerizzata`;
                    }
                    return 'Importo superiore alla ricevuta scansionata';
            }
        },
        modifiedDate: 'Data diversa dalla ricevuta scansionata',
        increasedDistance: (formattedRouteDistance?: string) =>
            formattedRouteDistance ? `La distanza supera il percorso calcolato di ${formattedRouteDistance}` : 'La distanza supera il percorso calcolato',
        nonExpensiworksExpense: 'Spesa non-Expensiworks',
        overAutoApprovalLimit: (formattedLimit: string) => `La spesa supera il limite di approvazione automatica di ${formattedLimit}`,
        overCategoryLimit: (formattedLimit: string) => `Importo superiore al limite di categoria di ${formattedLimit}/persona`,
        overLimit: (formattedLimit: string) => `Importo oltre il limite di ${formattedLimit}/persona`,
        overTripLimit: (formattedLimit: string) => `Importo oltre il limite di ${formattedLimit}/viaggio`,
        overLimitAttendee: (formattedLimit: string) => `Importo oltre il limite di ${formattedLimit}/persona`,
        perDayLimit: (formattedLimit: string) => `Importo oltre il limite giornaliero di categoria di ${formattedLimit}/persona`,
        receiptNotSmartScanned: 'Dettagli di ricevuta e spesa aggiunti manualmente.',
        receiptRequired: (formattedLimit?: string, category?: string) => {
            if (formattedLimit && category) {
                return `Ricevuta richiesta oltre il limite di categoria di ${formattedLimit}`;
            }
            if (formattedLimit) {
                return `Ricevuta obbligatoria oltre ${formattedLimit}`;
            }
            if (category) {
                return `Ricevuta obbligatoria oltre il limite di categoria`;
            }
            return 'Ricevuta obbligatoria';
        },
        itemizedReceiptRequired: (formattedLimit?: string) => `Ricevuta dettagliata richiesta${formattedLimit ? `oltre ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes: string | string[]) => {
            const preMessage = 'Spesa vietata:';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `alcol`;
                    case 'gambling':
                        return `gioco d’azzardo`;
                    case 'tobacco':
                        return `tabacco`;
                    case 'adultEntertainment':
                        return `intrattenimento per adulti`;
                    case 'hotelIncidentals':
                        return `spese accessorie dell’hotel`;
                    case 'giftCard':
                        return `acquisto di carte regalo`;
                    case 'handwrittenReceipt':
                        return `ricevute scritte a mano`;
                    default:
                        return `${prohibitedExpenseType}`;
                }
            };
            let types: string[] = [];
            if (Array.isArray(prohibitedExpenseTypes)) {
                types = prohibitedExpenseTypes;
            } else if (prohibitedExpenseTypes) {
                types = [prohibitedExpenseTypes];
            }
            if (types.length === 0) {
                return preMessage;
            }
            return `${preMessage} ${types.map(getProhibitedExpenseTypeText).join(', ')}`;
        },
        customRules: (message: string) => message,
        reviewRequired: 'Revisione richiesta',
        rter: (
            brokenBankConnection: boolean,
            isAdmin: boolean,
            isTransactionOlderThan7Days: boolean,
            member?: string,
            rterType?: ValueOf<typeof CONST.RTER_VIOLATION_TYPES>,
            companyCardPageURL?: string,
            connectionLink?: string,
            isPersonalCard?: boolean,
            isMarkAsCash?: boolean,
        ) => {
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_530) {
                return 'Impossibile abbinare automaticamente la ricevuta a causa di un problema di connessione con la banca.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return 'Impossibile associare automaticamente la ricevuta a causa di un problema temporaneo della banca. Riprova più tardi.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return 'Impossibile abbinare automaticamente la ricevuta perché la connessione bancaria richiede una nuova autenticazione.';
                    }
                    return isMarkAsCash
                        ? `Impossibile abbinare automaticamente la ricevuta perché il collegamento alla banca richiede una nuova autenticazione. Contrassegna come contante per ignorare oppure <a href="${connectionLink}">riconnetti</a> per abbinare la ricevuta.`
                        : `Impossibile abbinare automaticamente la ricevuta perché la connessione bancaria richiede una nuova autenticazione. <a href="${connectionLink}">Riconnetti</a> per abbinare la ricevuta.`;
                }
                return isAdmin
                    ? `La connessione bancaria richiede una nuova autenticazione. <a href="${companyCardPageURL}">Riconnetti per abbinare la ricevuta</a>`
                    : 'La connessione bancaria richiede una nuova autenticazione. Chiedi a un amministratore di riconnetterla per abbinarla alla ricevuta.';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return 'Impossibile abbinare automaticamente la ricevuta a causa di un problema di connessione con la banca.';
                }
                return isMarkAsCash
                    ? `Impossibile abbinare automaticamente la ricevuta a causa di un problema di connessione della carta. Contrassegna come contanti per ignorare oppure <a href="${connectionLink}">sistema la carta</a> per abbinarla alla ricevuta.`
                    : `Impossibile abbinare automaticamente la ricevuta a causa di un problema di connessione della carta. <a href="${connectionLink}">Sistema la carta</a> per abbinarla alla ricevuta.`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin
                    ? `Connessione bancaria interrotta. <a href="${companyCardPageURL}">Riconnetti per abbinare la ricevuta</a>`
                    : 'Connessione bancaria interrotta. Chiedi a un amministratore di riconnetterla per abbinare la ricevuta.';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin ? `Chiedi a ${member} di contrassegnarla come contante oppure aspetta 7 giorni e riprova` : 'In attesa di unire con la transazione della carta.';
            }
            return '';
        },
        brokenConnection530Error: 'Ricevuta in sospeso a causa di connessione bancaria interrotta',
        brokenConnection531Error: 'Impossibile associare automaticamente la ricevuta a causa di un problema temporaneo della banca. Riprova più tardi.',
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Ricevuta in sospeso a causa di un collegamento bancario interrotto. Risolvi il problema in <a href="${workspaceCompanyCardRoute}">Carte aziendali</a>.</muted-text-label>`,
        memberBrokenConnectionError: 'Ricevuta in sospeso a causa di un collegamento bancario interrotto. Chiedi a un amministratore dello spazio di lavoro di risolvere il problema.',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Ricevuta in sospeso perché la connessione bancaria deve essere ri-autenticata. Risolvi il problema in <a href="${workspaceCompanyCardRoute}">Carte aziendali</a>.</muted-text-label>`,
        memberReauthConnectionError:
            'Ricevuta in sospeso perché la connessione bancaria deve essere ri-autenticata. Chiedi a un amministratore dello spazio di lavoro di risolvere il problema.',
        markAsCashToIgnore: 'Segna come contante da ignorare e richiedi il pagamento.',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: 'esercente', date: 'data', amount: 'importo'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                const fieldList = translated.join(translated.length > 2 ? ', ' : ' e ');
                const verb = translated.length === 1 ? 'mancante' : 'mancanti';
                return `Scansione della ricevuta non riuscita — ${fieldList} ${verb}.${canEdit ? ' Inserisci i dettagli manualmente.' : ''}`;
            }
            return `Scansione della ricevuta non riuscita.${canEdit ? 'Inserisci i dettagli manualmente.' : ''}`;
        },
        receiptGeneratedWithAI: 'Ricevuta potenzialmente generata dall’IA',
        someTagLevelsRequired: (tagName?: string) => `Manca ${tagName ?? 'Etichetta'}`,
        tagOutOfPolicy: (tagName?: string) => `${tagName ?? 'Etichetta'} non è più valido`,
        taxAmountChanged: 'L’importo dell’imposta è stato modificato',
        taxOutOfPolicy: (taxName?: string) => `${taxName ?? 'Imposta'} non è più valido`,
        taxRateChanged: 'L’aliquota fiscale è stata modificata',
        taxRequired: 'Aliquota fiscale mancante',
        none: 'Nessuno',
        taxCodeToKeep: 'Scegli quale codice fiscale mantenere',
        tagToKeep: 'Scegli quale tag mantenere',
        isTransactionReimbursable: 'Scegli se la transazione è rimborsabile',
        merchantToKeep: 'Scegli quale esercente mantenere',
        descriptionToKeep: 'Scegli quale descrizione mantenere',
        categoryToKeep: 'Scegli quale categoria mantenere',
        isTransactionBillable: 'Scegli se la transazione è fatturabile',
        keepThisOne: 'Tieni questo',
        confirmDetails: `Conferma i dettagli che mantieni`,
        confirmDuplicatesInfo: `I duplicati che non mantieni saranno conservati affinché chi li ha inviati possa eliminarli.`,
        confirmDuplicatesRemovedInfo: `I duplicati che non mantieni verranno rimossi.`,
        hold: 'Questa spesa è stata messa in sospeso',
        resolvedDuplicates: 'ha risolto il duplicato',
        companyCardRequired: 'Acquisti con carta aziendale obbligatori',
        noRoute: 'Seleziona un indirizzo valido',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `La tariffa è valida solo dal ${startDate} al ${endDate}`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `La tariffa è valida solo a partire dal ${startDate}`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `La tariffa è valida solo fino al ${endDate}`,
        cannotMergeDuplicates: 'Puoi unire le spese solo nei report in bozza o in sospeso. Revoca il report e riprova.',
        cannotMergeCardDuplicates: 'Le spese con carta non possono essere unite tra loro. Torna indietro e scegli Mantieni tutto.',
        cannotRemoveCardDuplicate: 'Le spese con carta non possono essere rimosse. Torna indietro e conserva la spesa con carta.',
        overCategoryLimitPerNight: (formattedLimit: string) => `Tariffa notturna oltre il limite di categoria di ${formattedLimit}/persona`,
        shortName: {
            allTagLevelsRequired: 'Tutti i tag obbligatori',
            autoReportedRejectedExpense: 'Spesa rifiutata',
            billableExpense: 'Fatturabile non più valido',
            cashExpenseWithNoReceipt: 'Ricevuta obbligatoria',
            categoryNotAllowed: 'Categoria non consentita',
            categoryOutOfPolicy: 'Categoria non più valida',
            companyCardRequired: 'Carta aziendale richiesta',
            conversionSurcharge: 'Sovrapprezzo di conversione applicato',
            customUnitOutOfPolicy: 'Tariffa non valida per lo spazio di lavoro',
            customUnitRateOutOfDateRange: 'Tariffa fuori dalle date valide',
            duplicatedTransaction: 'Possibile duplicato',
            fieldRequired: 'Campo del report obbligatorio',
            futureDate: 'Data futura non consentita',
            hold: 'Spesa in sospeso',
            inactiveVendor: 'Fornitore non più valido',
            increasedDistance: 'La distanza supera il percorso',
            invoiceMarkup: 'Fattura maggiorata',
            itemizedReceiptRequired: 'Ricevuta dettagliata obbligatoria',
            maxAge: 'Data precedente al limite massimo per le spese',
            missingAttendees: 'Partecipanti obbligatori',
            missingCategory: 'Categoria mancante',
            missingComment: 'Descrizione obbligatoria',
            missingTag: 'Tag mancante',
            modifiedAmount: 'Importo modificato',
            modifiedDate: 'Data modifica',
            noRoute: 'Nessun percorso valido',
            nonExpensiworksExpense: 'Spesa non Expensiworks',
            overAutoApprovalLimit: 'Oltre il limite di approvazione automatica',
            overCategoryLimit: 'Oltre il limite di categoria',
            overLimit: 'Oltre il limite',
            overTripLimit: 'Oltre il limite del viaggio',
            perDayLimit: 'Supera il limite giornaliero',
            prohibitedExpense: 'Spesa vietata',
            receiptGeneratedWithAI: "Possibile ricevuta generata dall'IA",
            receiptNotSmartScanned: 'Ricevuta aggiunta manualmente',
            receiptRequired: 'Ricevuta obbligatoria',
            rter: 'In attesa di abbinamento carta',
            smartscanFailed: 'Scansione della ricevuta non riuscita',
            someTagLevelsRequired: 'Tag obbligatorio',
            tagOutOfPolicy: 'Tag non più valido',
            overLimitAttendee: 'Oltre il limite di persone',
            customRules: 'Violazione regola personalizzata',
            ruleViolation: 'Violazione regola',
            taxAmountChanged: 'Importo imposta modificato',
            taxOutOfPolicy: 'Aliquota fiscale non più valida',
            taxRateChanged: 'Aliquota fiscale modificata',
            taxRequired: 'Aliquota fiscale mancante',
            nonDefaultAmount: 'Importo non predefinito',
            nonDefaultBillable: 'Impostazione fatturabile non predefinita',
            nonDefaultCategory: 'Categoria non predefinita',
            nonDefaultComment: 'Descrizione non predefinita',
            nonDefaultMerchant: 'Esercente non predefinito',
            nonDefaultReimbursable: 'Impostazione rimborsabile non predefinita',
            nonDefaultTag: 'Tag non predefinito',
            nonDefaultTax: 'Imposta non predefinita',
            nonDefaultVendor: 'Fornitore non predefinito',
        },
        ruleViolation: {
            fallback: 'Viola la politica spese',
            anyExpense: 'Qualsiasi spesa',
            expense: (adjectives: string) => (adjectives ? `spesa ${adjectives}` : 'Spesa'),
            perDiem: 'indennità di trasferta',
            notExpenseType: (expenseType: string) => `non è un/una ${expenseType}`,
            billable: {enabled: 'Fatturabile', disabled: 'Non fatturabile'},
            reimbursable: {enabled: 'Rimborsabile', disabled: 'Non rimborsabile'},
            withoutCategory: 'senza categoria',
            fromMerchant: (merchant: string) => `da ${merchant}`,
            notFromMerchant: (merchant: string) => `non di ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `da esercenti che contengono ${merchant}`,
            notFromMerchantsContaining: (merchant: string) => `non da esercenti che contengono ${merchant}`,
            withVendor: (vendor: string) => `con il fornitore ${vendor}`,
            withoutVendor: (vendor: string) => `senza fornitore ${vendor}`,
            fromVendor: (vendor: string) => `da ${vendor}`,
            notFromVendor: (vendor: string) => `non di ${vendor}`,
            overAmount: (amount: string) => `oltre ${amount}`,
            amountOrMore: (amount: string) => `${amount} o più`,
            underAmount: (amount: string) => `meno di ${amount}`,
            amountOrLess: (amount: string) => `${amount} o meno`,
            withoutTag: 'senza un tag',
            tagged: (tag: string) => `contrassegnato con ${tag}`,
            inCurrency: (currency: string) => `in ${currency}`,
            notInCurrency: (currency: string) => `non in ${currency}`,
            paidInCurrency: (currency: string) => `pagato in ${currency}`,
            notPaidInCurrency: (currency: string) => `non pagato in ${currency}`,
            attachment: 'un allegato',
            attribute: (attribute: string) => `un*${attribute}*`,
            withAttributes: (attributes: string) => `con ${attributes}`,
            withoutAttributes: (attributes: string) => `senza ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `presso ${merchantCode}`,
        },
        nonDefaultAmount: 'L’importo è diverso da quello predefinito dello spazio di lavoro',
        nonDefaultBillable: 'Fatturabile diverso dal valore predefinito dello spazio di lavoro',
        nonDefaultCategory: 'La categoria è diversa da quella predefinita dello spazio di lavoro',
        nonDefaultComment: 'La descrizione è diversa da quella predefinita dello spazio di lavoro',
        nonDefaultMerchant: 'L’esercente è diverso da quello predefinito dello spazio di lavoro',
        nonDefaultReimbursable: 'Rimborsabile diverso dall’impostazione predefinita dello spazio di lavoro',
        nonDefaultTag: "L'etichetta è diversa da quella predefinita dello spazio di lavoro",
        nonDefaultTax: 'Imposta diversa da quella predefinita dello spazio di lavoro',
        nonDefaultVendor: 'Il fornitore è diverso da quello predefinito dello spazio di lavoro',
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName: string) => `${fieldName} è obbligatorio`,
        reportContainsExpensesWithViolations: 'Il report contiene spese con violazioni.',
        reportHasErrors: 'Il report contiene degli errori.',
    },
    violationDismissal: {
        rter: {
            manual: 'ha contrassegnato questa ricevuta come contanti',
        },
        duplicatedTransaction: {
            manual: 'ha risolto il duplicato',
        },
    },
    videoPlayer: {
        play: 'Riproduci',
        pause: 'Pausa',
        fullscreen: 'Schermo intero',
        playbackSpeed: 'Velocità di riproduzione',
        expand: 'Espandi',
        mute: 'Disattiva audio',
        unmute: 'Riattiva audio',
        normal: 'Normale',
    },
    exitSurvey: {
        header: 'Prima di andare',
        reasonPage: {
            title: 'Dicci perché ce ne stai lasciando',
            subtitle: 'Prima di continuare, dicci perché desideri passare a Expensify Classic.',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Ho bisogno di una funzione disponibile solo in Expensify Classic.',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Non capisco come usare il nuovo Expensify.',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Capisco come usare il nuovo Expensify, ma preferisco Expensify classico.',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Quale funzionalità ti serve che non è disponibile nella nuova Expensify?',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Cosa stai cercando di fare?',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Perché preferisci Expensify Classic?',
        },
        responsePlaceholder: 'La tua risposta',
        thankYou: 'Grazie per il feedback!',
        thankYouSubtitle: 'Le tue risposte ci aiuteranno a creare un prodotto migliore per portare a termine le attività. Grazie mille!',
        goToExpensifyClassic: 'Passa a Expensify Classic',
        offlineTitle: 'Sembra che tu sia bloccato qui...',
        offline:
            'Sembra che tu sia offline. Purtroppo Expensify Classic non funziona offline, ma la nuova Expensify sì. Se preferisci usare Expensify Classic, riprova quando avrai una connessione a Internet.',
        quickTip: 'Suggerimento rapido...',
        quickTipSubTitle: 'Puoi accedere direttamente a Expensify Classic visitando expensify.com. Aggiungilo ai preferiti per un accesso rapido!',
        bookACall: 'Prenota una chiamata',
        bookACallTitle: 'Vuoi parlare con un product manager?',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: 'Chatta direttamente su spese e report',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: 'Possibilità di fare tutto da mobile',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: 'Viaggi e spese alla velocità della chat',
        },
        bookACallTextTop: 'Passando a Expensify Classic, ti perderai:',
        bookACallTextBottom:
            'Saremmo felici di fare una chiamata con te per capirne il motivo. Puoi prenotare una chiamata con uno dei nostri senior product manager per discutere delle tue esigenze.',
        takeMeToExpensifyClassic: 'Portami a Expensify Classic',
        goBackJustOnce: 'Torna solo per questa volta',
    },
    systemMessage: {
        mergedWithCashTransaction: 'ha associato una ricevuta a questa transazione',
        mergedExpenseDeleted: 'ha unito delle spese e ne ha spostata una in Eliminate',
    },
    subscription: {
        authenticatePaymentCard: 'Autentica carta di pagamento',
        mobileReducedFunctionalityMessage: 'Non puoi apportare modifiche al tuo abbonamento nell’app mobile.',
        badge: {
            freeTrial: ({count}: {count: number}) => ({
                one: 'Prova gratuita: 1 giorno rimanente',
                other: `Prova gratuita: ${count} giorni rimanenti`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: 'Le tue informazioni di pagamento non sono aggiornate',
                subtitle: (date: string) => `Aggiorna la tua carta di pagamento entro il ${date} per continuare a utilizzare tutte le tue funzioni preferite.`,
            },
            policyOwnerAmountOwedOverdue: {
                title: 'Impossibile elaborare il tuo pagamento',
                subtitle: (date?: string, purchaseAmountOwed?: string) =>
                    date && purchaseAmountOwed
                        ? `L’addebito del ${date} di ${purchaseAmountOwed} non può essere elaborato. Aggiungi una carta di pagamento per saldare l’importo dovuto.`
                        : 'Aggiungi una carta di pagamento per saldare l’importo dovuto.',
            },
            policyOwnerUnderInvoicing: {
                title: 'Le tue informazioni di pagamento non sono aggiornate',
                subtitle: (date: string) => `Il tuo pagamento è scaduto. Paga la tua fattura entro il ${date} per evitare l’interruzione del servizio.`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: 'Le tue informazioni di pagamento non sono aggiornate',
                subtitle: 'Il tuo pagamento è scaduto. Ti preghiamo di pagare la tua fattura.',
            },
            billingDisputePending: {
                title: 'Non è stato possibile addebitare la tua carta',
                subtitle: (amountOwed: number, cardEnding: string) =>
                    `Hai contestato l’addebito di ${amountOwed} sulla carta che termina con ${cardEnding}. Il tuo account sarà bloccato finché la contestazione non sarà risolta con la tua banca.`,
            },
            cardAuthenticationRequired: {
                title: 'La tua carta di pagamento non è stata completamente autenticata.',
                subtitle: (cardEnding: string) => `Completa la procedura di autenticazione per attivare la tua carta di pagamento che termina con ${cardEnding}.`,
            },
            insufficientFunds: {
                title: 'Non è stato possibile addebitare la tua carta',
                subtitle: (amountOwed: number) =>
                    `La tua carta di pagamento è stata rifiutata per fondi insufficienti. Riprova oppure aggiungi una nuova carta di pagamento per saldare il saldo in sospeso di ${amountOwed}.`,
            },
            cardExpired: {
                title: 'Non è stato possibile addebitare la tua carta',
                subtitle: (amountOwed: number) => `La tua carta di pagamento è scaduta. Aggiungi una nuova carta di pagamento per saldare il tuo saldo in sospeso di ${amountOwed}.`,
            },
            cardExpireSoon: {
                title: 'La tua carta sta per scadere',
                subtitle:
                    'La tua carta di pagamento scadrà alla fine di questo mese. Fai clic sul menu con i tre puntini qui sotto per aggiornarla e continuare a usare tutte le tue funzionalità preferite.',
            },
            retryBillingSuccess: {
                title: 'Operazione riuscita!',
                subtitle: 'La tua carta è stata addebitata con successo.',
            },
            retryBillingError: {
                title: 'Non è stato possibile addebitare la tua carta',
                subtitle:
                    'Prima di riprovare, chiama direttamente la tua banca per autorizzare gli addebiti di Expensify e rimuovere eventuali blocchi. In alternativa, prova ad aggiungere un’altra carta di pagamento.',
            },
            cardOnDispute: (amountOwed: string, cardEnding: string) =>
                `Hai contestato l’addebito di ${amountOwed} sulla carta che termina con ${cardEnding}. Il tuo account sarà bloccato finché la contestazione non sarà risolta con la tua banca.`,
            preTrial: {
                title: 'Inizia una prova gratuita',
                subtitle: 'Come prossimo passo, <a href="#">completa la tua checklist di configurazione</a> così il tuo team può iniziare a registrare le spese.',
            },
            trialStarted: {
                title: ({count}: {count: number}) => ({
                    one: 'Prova: 1 giorno rimanente!',
                    other: `Prova: ${count} giorni rimanenti!`,
                }),
                badgeTitle: ({count}: {count: number}) => ({
                    one: '1 giorno rimanente!',
                    other: `${count} giorni rimanenti!`,
                }),
                subtitle: 'Aggiungi una carta di pagamento per continuare a usare tutte le tue funzionalità preferite.',
            },
            trialEnded: {
                title: 'La tua prova gratuita è terminata',
                subtitle: 'Aggiungi una carta di pagamento per continuare a usare tutte le tue funzionalità preferite.',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `Il tuo abbonamento termina il ${date}`,
                subtitle: 'Attiva il rinnovo automatico per mantenere il tuo prezzo attuale.',
                manage: 'Gestisci',
            },
            earlyDiscount: {
                claimOffer: 'Richiedi offerta',
                subscriptionPageTitle: (discountType: number) =>
                    `<strong>${discountType}% di sconto sul primo anno!</strong> Aggiungi una carta di pagamento e attiva un abbonamento annuale.`,
                onboardingChatTitle: (discountType: number) => `Offerta a tempo limitato: ${discountType}% di sconto sul primo anno!`,
                subtitle: (days: number, hours: number, minutes: number, seconds: number) => `Richiedi entro ${days > 0 ? `${days}g :` : ''}${hours}h : ${minutes}m : ${seconds}s`,
            },
            travelInvoiceOverdue: {
                title: 'La tua fattura di viaggio è scaduta',
                subtitle: (date: string) => `Paga la tua fattura di viaggio entro il ${date} per continuare a prenotare viaggi.`,
            },
            travelInvoiceOverdueLocked: {title: 'La prenotazione dei viaggi è in pausa', subtitle: 'La tua fattura di viaggio è scaduta. Pagala per poter ricominciare a prenotare viaggi.'},
        },
        cardSection: {
            title: 'Pagamento',
            subtitle: 'Aggiungi una carta per pagare il tuo abbonamento Expensify.',
            addCardButton: 'Aggiungi carta di pagamento',
            addPaymentCardTitle: 'Aggiungi una carta di pagamento',
            addCard: 'Aggiungi carta',
            cardInfo: (name: string, expiration: string, currency: string) => `Nome: ${name}, Scadenza: ${expiration}, Valuta: ${currency}`,
            cardNextPayment: (nextPaymentDate: string) => `La tua prossima data di pagamento è ${nextPaymentDate}.`,
            cardEnding: (cardNumber: string) => `Carta che termina con ${cardNumber}`,
            changeCard: 'Cambia carta di pagamento',
            changeCurrency: 'Modifica valuta di pagamento',
            cardNotFound: 'Nessuna carta di pagamento aggiunta',
            retryPaymentButton: 'Riprova pagamento',
            authenticatePayment: 'Autentica il pagamento',
            requestRefund: 'Richiedi rimborso',
            requestRefundModal: {
                full: 'Ottenere un rimborso è facile, ti basta effettuare il downgrade del tuo account prima della prossima data di fatturazione e riceverai un rimborso. <br /> <br /> Attenzione: Effettuare il downgrade del tuo account significa che il/i tuo/i workspace verrà/verranno eliminato/i. Questa azione non può essere annullata, ma puoi sempre creare un nuovo workspace se cambi idea.',
                confirm: 'Elimina area(e) di lavoro e esegui il downgrade',
            },
            viewPaymentHistory: 'Visualizza cronologia pagamenti',
        },
        yourPlan: {
            title: 'Il tuo piano',
            exploreAllPlans: 'Esplora tutti i piani',
            customPricing: 'Prezzi personalizzati',
            asLowAs: (price: string) => `a partire da ${price} per membro attivo/mese`,
            pricePerMemberMonth: (price: string) => `${price} per membro/mese`,
            pricePerMemberPerMonth: (price: string) => `${price} per membro al mese`,
            perMemberMonth: 'per membro/mese',
            collect: {
                title: 'Riscuoti',
                description: 'Il piano per piccole imprese che ti offre note spese, viaggi e chat.',
                priceAnnual: (lower: string, upper: string) => `Da ${lower} membro/attivo con la Carta Expensify, ${upper} membro/attivo senza la Carta Expensify.`,
                pricePayPerUse: (lower: string, upper: string) => `Da ${lower} membro/attivo con la Carta Expensify, ${upper} membro/attivo senza la Carta Expensify.`,
                benefit1: 'Scansione ricevute',
                benefit2: 'Rimborsi',
                benefit3: 'Gestione carte aziendali',
                benefit4: 'Approvazioni di spese e viaggi',
                benefit5: 'Prenotazioni di viaggio e regole',
                benefit6: 'Integrazioni con QuickBooks/Xero',
                benefit7: 'Chat su spese, report e stanze',
                benefit8: 'Assistenza IA e umana',
            },
            control: {
                title: 'Controllo',
                description: 'Spese, viaggi e chat per le aziende più grandi.',
                priceAnnual: (lower: string, upper: string) => `Da ${lower} membro/attivo con la Carta Expensify, ${upper} membro/attivo senza la Carta Expensify.`,
                pricePayPerUse: (lower: string, upper: string) => `Da ${lower} membro/attivo con la Carta Expensify, ${upper} membro/attivo senza la Carta Expensify.`,
                benefit1: 'Tutto ciò che è incluso nel piano Collect',
                benefit2: 'Flussi di approvazione multilivello',
                benefit3: 'Regole personalizzate per le spese',
                benefit4: 'Integrazioni ERP (NetSuite, Sage Intacct, Oracle, Certinia)',
                benefit5: 'Integrazioni HR (Gusto, TriNet, Workday)',
                benefit6: 'SAML/SSO',
                benefit7: 'Analisi personalizzate e reportistica',
                benefit8: 'Budgeting',
            },
            thisIsYourCurrentPlan: 'Questo è il tuo piano attuale',
            downgrade: 'Passa a Collect',
            upgrade: 'Passa a Control',
            addMembers: 'Aggiungi membri',
            saveWithExpensifyTitle: 'Risparmia con la Carta Expensify',
            saveWithExpensifyDescription: 'Usa il nostro calcolatore di risparmio per vedere come il cash back della Carta Expensify può ridurre la tua fattura Expensify.',
            saveWithExpensifyButton: 'Scopri di più',
            plan: 'Piano',
        },
        compareModal: {
            comparePlans: 'Confronta piani',
            subtitle: `<muted-text>Sblocca le funzionalità di cui hai bisogno con il piano più adatto a te. <a href="${CONST.PRICING}">Vai alla nostra pagina dei prezzi</a> per una panoramica completa delle funzionalità incluse in ciascun piano.</muted-text>`,
        },
        details: {
            title: 'Dettagli dell’abbonamento',
            annual: 'Abbonamento annuale',
            creditBalance: 'Saldo del credito',
            taxExempt: 'Richiedi esenzione fiscale',
            taxExemptEnabled: 'Esente da imposte',
            payPerUse: 'A consumo',
            subscriptionSize: 'Dimensione abbonamento',
            zeroCommitment: 'Nessun vincolo con il prezzo scontato dell’abbonamento annuale',
        },
        subscriptionSize: {
            title: 'Dimensione abbonamento',
            yourSize: 'La dimensione del tuo abbonamento è il numero di posti disponibili che possono essere occupati da qualsiasi membro attivo in un dato mese.',
            eachMonth:
                'Ogni mese, il tuo abbonamento copre fino al numero di membri attivi impostato sopra. Ogni volta che aumenti le dimensioni del tuo abbonamento, inizierai un nuovo abbonamento di 12 mesi con la nuova dimensione.',
            note: 'Nota: un membro attivo è chiunque abbia creato, modificato, inviato, approvato, rimborsato o esportato dati di spesa associati allo spazio di lavoro della tua azienda.',
            confirmDetails: 'Conferma i dettagli del tuo nuovo abbonamento annuale:',
            subscriptionSize: 'Dimensione abbonamento',
            activeMembers: (size: number) => `${size} membri attivi/mese`,
            subscriptionRenews: 'Rinnovo abbonamento',
            youCantDowngrade: 'Non puoi effettuare il downgrade durante l’abbonamento annuale.',
            youAlreadyCommitted: (size: number, date: string) =>
                `Hai già sottoscritto un abbonamento annuale per ${size} membri attivi al mese fino al ${date}. Puoi passare a un abbonamento a consumo il ${date} disattivando il rinnovo automatico.`,
            error: {
                size: 'Inserisci una dimensione di abbonamento valida',
                sameSize: 'Inserisci un numero diverso dalla dimensione attuale del tuo abbonamento',
            },
        },
        paymentCard: {
            addPaymentCard: 'Aggiungi carta di pagamento',
            enterPaymentCardDetails: 'Inserisci i dati della tua carta di pagamento',
            security: 'Expensify è conforme allo standard PCI-DSS, utilizza la crittografia a livello bancario e si avvale di un’infrastruttura ridondante per proteggere i tuoi dati.',
            learnMoreAboutSecurity: 'Scopri di più sulla nostra sicurezza.',
        },
        expensifyCode: {
            title: 'Codice Expensify',
            discountCode: 'Codice sconto',
            enterCode: 'Inserisci un codice Expensify da applicare al tuo abbonamento.',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `Riceverai uno sconto del ${promoDiscount}% sui tuoi prossimi ${validBillingCycles ? `${validBillingCycles} ` : ''}addebiti di fatturazione.`,
            apply: 'Applica',
            error: {
                invalid: 'Questo codice non è valido',
            },
        },
        paymentHistory: {
            title: 'Vedi cronologia pagamenti',
            subtitle: 'Il tuo storico completo dei pagamenti mensili addebitati su questo conto.',
            payments: 'Pagamenti',
            inclTax: 'incl. tasse',
            empty: 'Ancun pagamento finora.',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 utente attivo',
                other: `${count} utenti attivi`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 membro',
                other: `${count} membri`,
            }),
            state: {paid: 'Pagato', cleared: 'Compensato', failed: 'Non riuscito', refunded: 'Rimborsato', disputed: 'Contestata', balanceTransfer: 'Trasferimento di saldo'},
            details: 'Dettagli del pagamento',
            badge: {
                balanceTransferTo: ({email}: {email: string}) => `Trasferimento di saldo a ${email}`,
                balanceTransferFrom: ({email}: {email: string}) => `Trasferimento di saldo da ${email}`,
                disputedPending: ({date}: {date: string}) => `Contestato il ${date} (In sospeso)`,
                disputedRefunded: ({date}: {date: string}) => `Contestato il ${date} (Rimborsato)`,
                disputedClosed: ({date}: {date: string}) => `Contestato il ${date} (Chiuso)`,
                refundedOn: ({date}: {date: string}) => `Rimborsato il ${date}`,
                refundedAmountOn: ({amount, date}: {amount: string; date: string}) => `Rimborsati ${amount} il ${date}`,
            },
            billedTo: 'Fatturato a',
            activity: 'Attività',
            findActiveUser: 'Trova un utente attivo',
            findMember: 'Trova un membro',
            viewReceipt: 'Visualizza ricevuta',
            viewInvoice: 'Visualizza fattura',
        },
        subscriptionSettings: {
            title: 'Impostazioni abbonamento',
            annual: 'Annuale',
            autoRenew: 'Rinnovo automatico',
            autoIncrease: 'Aumento automatico dei posti annuali',
            disableAutoRenew: 'Disattiva rinnovo automatico',
            helpUsImprove: 'Aiutaci a migliorare Expensify',
            whatsMainReason: 'Qual è il motivo principale per cui stai disattivando il rinnovo automatico?',
            renewsOn: (date: string) => `Si rinnova il ${date}.`,
            pricingConfiguration: 'Il prezzo dipende dalla configurazione. Per il prezzo più basso, scegli un abbonamento annuale e richiedi la Carta Expensify.',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>Scopri di più sulla nostra <a href="${CONST.PRICING}">pagina dei prezzi</a> o chatta con il nostro team nel tuo ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">Stanza #admins.</a>` : 'stanza #admins.'}</muted-text>`,
            estimatedPrice: 'Prezzo stimato',
            changesBasedOn: "Questo cambia in base all'utilizzo della tua Carta Expensify e alle opzioni di abbonamento qui sotto.",
            collectBillingDescription: 'Gli spazi di lavoro Collect vengono fatturati mensilmente per membro, senza impegno annuale.',
            pricing: 'Prezzi',
            subscriptionType: 'Tipo di abbonamento',
            memberCount: ({count}: {count: number}) => ({
                one: '1 membro',
                other: `${count} membri`,
            }),
            sizeNotSet: `<muted-text-label>Se non imposti ora la dimensione dell'abbonamento, la imposteremo automaticamente in base al numero di membri attivi del primo mese. <a href="${CONST.PRICING}">Scopri di più</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `${code} applicato`,
            addExpensifyCode: 'Aggiungi il codice Expensify',
            saveWithAnnualSubscription: 'Risparmia con un abbonamento annuale',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `Risparmia fino a ${amountWithCurrency}/mese per ogni membro attivo. I posti extra vengono aggiunti automaticamente quando gli utenti attivi superano il tuo abbonamento, prolungando la tua data di fine annuale.`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>Per il prezzo più basso, scegli un abbonamento annuale e richiedi la Carta Expensify. Scopri di più sulla nostra <a href="${CONST.PRICING}">pagina dei prezzi</a> o chatta con il nostro team nel tuo ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">Stanza #admins.</a>` : 'stanza #admins.'}</muted-text>`,
            secretExpensifyCodeApplied: 'Codice Expensify applicato',
        },
        cancelSubscription: {
            title: 'Annulla abbonamento',
            subtitle: 'Qual è il motivo principale per cui vuoi annullare il tuo abbonamento?',
            subscriptionCanceled: {
                title: 'Abbonamento annullato',
                subtitle: 'Il tuo abbonamento annuale è stato annullato.',
                info: 'Se vuoi continuare a usare il tuo workspace (o i tuoi workspace) con pagamento a consumo, è tutto pronto.',
                preventFutureActivity: (workspacesListRoute: string) =>
                    `Se desideri evitare attività e addebiti futuri, devi <a href="${workspacesListRoute}">eliminare il tuo spazio di lavoro (o i tuoi spazi di lavoro)</a>. Tieni presente che, quando elimini il tuo spazio di lavoro (o i tuoi spazi di lavoro), ti verrà addebitata qualsiasi attività in sospeso sostenuta durante il mese di calendario in corso.`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `Per evitare attività e addebiti futuri, <a href="${workspacesListRoute}">archivia tutti i tuoi workspace a pagamento</a>. I workspace archiviati con attività fatturabile durante il mese in corso saranno comunque inclusi nella tua fattura.`,
            },
            requestSubmitted: {
                title: 'Richiesta inviata',
                subtitle:
                    'Grazie per averci informato che sei interessato/a a disdire il tuo abbonamento. Stiamo esaminando la tua richiesta e ti contatteremo presto tramite la tua chat con <concierge-link>Concierge</concierge-link>.',
            },
            acknowledgement: `Richiedendo la cancellazione, riconosco e accetto che Expensify non ha alcun obbligo di concedere tale richiesta ai sensi dei <a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>Termini di servizio</a> di Expensify o di altri contratti di servizio applicabili tra me ed Expensify e che Expensify mantiene esclusiva discrezionalità in merito alla concessione di qualsiasi tale richiesta.`,
        },
    },
    feedbackSurvey: {
        tooLimited: 'La funzionalità deve essere migliorata',
        tooExpensive: 'Troppo costoso',
        inadequateSupport: 'Assistenza clienti inadeguata',
        businessClosing: 'L’azienda chiude, riduce il personale o viene acquisita',
        additionalInfoTitle: 'A quale software stai passando e perché?',
        additionalInfoInputLabel: 'La tua risposta',
    },
    roomChangeLog: {
        updateRoomDescription: 'imposta la descrizione della stanza su:',
        clearRoomDescription: 'ha cancellato la descrizione della stanza',
        changedRoomAvatar: "ha modificato l'avatar della stanza",
        removedRoomAvatar: 'ha rimosso l’avatar della stanza',
    },
    delegate: {
        switchAccount: 'Cambia account:',
        switch: 'Cambia',
        copilot: 'Copilot',
        copilotDelegatedAccess: 'Copilot: Accesso delegato',
        copilotDelegatedAccessDescription: 'Consenti ad altri membri e agenti di accedere al tuo account.',
        learnMoreAboutDelegatedAccess: "Scopri di più sull'accesso delegato",
        addCopilot: 'Aggiungi un copilota',
        membersCanAccessYourAccount: 'Questi membri possono accedere al tuo account:',
        youCanAccessTheseAccounts: 'Puoi accedere a questi account:',
        role: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Pieno';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Limitato';
                default:
                    return '';
            }
        },
        genericError: 'Ops, qualcosa è andato storto. Riprova.',
        onBehalfOfMessage: (delegator: string) => `per conto di ${delegator}`,
        accessLevel: 'Livello di accesso',
        confirmCopilot: 'Conferma il tuo copilota qui sotto.',
        accessLevelDescription:
            'Scegli un livello di accesso qui sotto. Sia l’accesso Completo che quello Limitato consentono ai copiloti di visualizzare tutte le conversazioni e le spese.',
        roleDescription: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Consenti a un altro membro di eseguire tutte le azioni nel tuo account, per tuo conto. Include chat, invii, approvazioni, pagamenti, aggiornamenti delle impostazioni e altro ancora.';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Consenti a un altro membro di eseguire la maggior parte delle azioni nel tuo account per tuo conto. Esclude approvazioni, pagamenti, rifiuti e blocchi.';
                default:
                    return '';
            }
        },
        removeCopilot: 'Rimuovi copilota',
        removeCopilotConfirmation: 'Sei sicuro di voler rimuovere questo copilota?',
        changeAccessLevel: 'Modifica livello di accesso',
        makeSureItIsYou: 'Verifichiamo che sia davvero tu',
        enterSecurityCode: (contactMethod: string) => `Inserisci il codice di sicurezza inviato a ${contactMethod} per aggiungere un copilota. Dovrebbe arrivare entro uno o due minuti.`,
        enterSecurityCodeUpdate: (contactMethod: string) => `Inserisci il codice di sicurezza inviato a ${contactMethod} per aggiornare il tuo copilota.`,
        notAllowed: 'Non così in fretta...',
        noAccessMessage: Str.dedent(`
            Come copilota, non hai accesso a questa pagina. Spiacente!
        `),
        notAllowedMessage: (accountOwnerEmail: string) =>
            `Come <a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">copilota</a> per ${accountOwnerEmail}, non hai l'autorizzazione per eseguire questa azione. Spiacenti!`,
        removeCopilotAccess: 'Rimuovi il mio accesso copilota',
        removeCopilotAccessTitle: "Rimuovere l'accesso copilota?",
        removeCopilotAccessConfirmation: (delegatorName: string) =>
            `Sei sicuro di voler rimuovere il tuo accesso copilota all'account Expensify di ${delegatorName}? Questa azione non può essere annullata.`,
        removeCopilotAccessConfirm: 'Rimuovi accesso',
        copilotAccess: 'Accesso a Copilot',
        leaveAccount: 'Abbandona account',
        leaveAccountConfirmationText: 'Verrai reindirizzato al tuo account. Non verrai disconnesso completamente.',
    },
    debug: {
        debug: 'Debug',
        details: 'Dettagli',
        JSON: 'JSON',
        reportActions: 'Azioni',
        reportActionPreview: 'Anteprima',
        nothingToPreview: 'Niente da visualizzare',
        editJson: 'Modifica JSON:',
        preview: 'Anteprima:',
        missingProperty: ({propertyName}: {propertyName: string}) => `${propertyName} mancante`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `Proprietà non valida: ${propertyName} - Previsto: ${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `Valore non valido - previsto: ${expectedValues}`,
        missingValue: 'Valore mancante',
        createReportAction: 'Azione Crea Report',
        reportAction: 'Azione report',
        report: 'Report',
        transaction: 'Transazione',
        violations: 'Violazioni',
        transactionViolation: 'Violazione della transazione',
        hint: 'Le modifiche ai dati non verranno inviate al backend',
        textFields: 'Campi di testo',
        numberFields: 'Campi numerici',
        booleanFields: 'Campi booleani',
        constantFields: 'Campi costanti',
        dateTimeFields: 'Campi data/ora',
        date: 'Data',
        time: 'Ora',
        none: 'Nessuno',
        visibleInLHN: 'Visibile in LHN',
        GBR: 'GBR',
        RBR: 'RBR',
        true: 'vero',
        false: 'falso',
        viewReport: 'Visualizza report',
        viewTransaction: 'Visualizza transazione',
        createTransactionViolation: 'Crea violazione di transazione',
        reasonVisibleInLHN: {
            hasDraftComment: 'Ha commento in bozza',
            hasGBR: 'Ha GBR',
            hasRBR: 'Ha RBR',
            pinnedByUser: 'Appuntato da un membro',
            hasIOUViolations: 'Presenta violazioni IOU',
            hasAddWorkspaceRoomErrors: "Ha errori nell'aggiunta di una sala dello spazio di lavoro",
            isUnread: 'È non letto (modalità concentrazione)',
            isArchived: 'È archiviato (modalità più recente)',
            isSelfDM: 'È un DM a sé stessə',
            isFocused: 'È temporaneamente attivo',
        },
        reasonGBR: {
            hasJoinRequest: 'Ha richiesta di adesione (stanza admin)',
            isUnreadWithMention: 'È non letta con menzione',
            isWaitingForAssigneeToCompleteAction: 'In attesa che l’assegnatario completi l’azione',
            hasChildReportAwaitingAction: 'Ha un report figlio in attesa di azione',
            hasUnresolvedCardFraudAlert: 'Ha un avviso di frode sulla carta non risolto',
            hasDEWApproveFailed: 'Approvazione DEW non riuscita',
        },
        reasonRBR: {
            hasErrors: 'Presenta errori nei dati del report o delle azioni del report',
            hasViolations: 'Presenta violazioni',
            hasTransactionThreadViolations: 'Presenta violazioni del thread di transazione',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: 'È presente un report in attesa di azione',
            theresAReportWithErrors: 'C’è un resoconto con errori',
            theresAWorkspaceWithCustomUnitsErrors: 'C’è uno spazio di lavoro con errori nelle unità personalizzate',
            theresAProblemWithAWorkspaceMember: 'C’è un problema con un membro dello spazio di lavoro',
            theresAProblemWithAWorkspaceReimbursementExport: "Si è verificato un problema con un'impostazione di esportazione della connessione dello spazio di lavoro.",
            theresAProblemWithAContactMethod: "C'è un problema con un metodo di contatto",
            aContactMethodRequiresVerification: 'Un metodo di contatto richiede la verifica',
            theresAProblemWithAPaymentMethod: "C'è un problema con un metodo di pagamento",
            theresAProblemWithAWorkspace: "C'è un problema con uno spazio di lavoro",
            theresAProblemWithYourReimbursementAccount: 'Si è verificato un problema con il tuo conto di rimborso',
            theresABillingProblemWithYourSubscription: 'C’è un problema di fatturazione con il tuo abbonamento',
            yourSubscriptionHasBeenSuccessfullyRenewed: 'Il tuo abbonamento è stato rinnovato correttamente',
            theresWasAProblemDuringAWorkspaceConnectionSync: 'Si è verificato un problema durante la sincronizzazione della connessione dello spazio di lavoro',
            theresAProblemWithYourWallet: 'Si è verificato un problema con il tuo portafoglio',
            theresAProblemWithYourWalletTerms: 'C’è un problema con i termini del tuo portafoglio',
            aBankAccountIsLocked: 'Un conto bancario è bloccato',
            completeHrSetup: 'Completa la configurazione HR',
            theresAProblemWithAnHRConnection: 'C’è un problema con una connessione HR',
            theresAProblemWithYourAgent: "C'è un problema con il tuo agente/i tuoi agenti",
            theresAProblemWithAGmailConnection: 'Si è verificato un problema con una connessione Gmail',
        },
    },
    emptySearchView: {
        takeATestDrive: 'Fai un giro di prova',
    },
    migratedUserWelcomeModal: {
        title: 'Benvenuto nella nuova Expensify!',
        subtitle: 'Ha tutto ciò che ami della nostra esperienza classica, con un sacco di miglioramenti per renderti la vita ancora più semplice:',
        confirmText: 'Andiamo!',
        helpText: 'Prova demo di 2 minuti',
        features: {
            search: 'Ricerca più potente su mobile, web e desktop',
            concierge: 'Concierge AI integrato per aiutarti ad automatizzare le tue spese',
            chat: 'Chatta su qualsiasi spesa per risolvere rapidamente i dubbi',
        },
    },
    submitPlanWelcomeModal: {
        title: 'Vuoi un piano dipendente GRATUITO?',
        description: 'Non aspettare che la tua azienda adotti Expensify. Abbiamo creato un piano gratuito apposta per te:',
        confirmText: 'Ottieni il piano gratuito',
        dismissText: 'No, grazie',
        features: {
            getReimbursed: 'Ottieni il rimborso più velocemente, direttamente in Expensify',
            buildReports: 'Crea report di spesa in pochi secondi',
            categorize: 'Categorizza le tue spese',
            inviteBoss: 'Invita il tuo capo quando sei pronto',
        },
    },
    productMarketingWindow: {
        insights: {
            heading: 'Approfondimenti: le tue spese, spiegate.',
            body: 'Scopri dove va il tuo denaro, cosa rallenta la chiusura contabile e tutti i numeri dietro tutto questo in un solo clic.',
        },
        tryItOut: 'Provalo',
    },
    productTrainingTooltip: {
        conciergeLHNGBR: '<tooltip>Inizia <strong>qui!</strong></tooltip>',
        accountSwitcher: '<tooltip>Ora puoi fare da copilota in un altro account!</tooltip>',
        outstandingFilter: '<tooltip>Filtra per le spese\nche <strong>necessitano di approvazione</strong></tooltip>',
        scanTestDriveTooltip: '<tooltip>Invia questa ricevuta per\n<strong>completare il test drive!</strong></tooltip>',
        gpsTooltip: '<tooltip>Tracciamento GPS in corso! Quando hai finito, interrompi il tracciamento qui sotto.</tooltip>',
        hasFilterNegation: '<tooltip>Cerca le spese senza ricevute usando <strong>-has:receipt</strong>.</tooltip>',
        mileageRateAutoUpdated: '<tooltip>Abbiamo aggiornato il tasso in base alla tua data di viaggio.</tooltip>',
        markAllAsRead: '<tooltip>Fai clic destro per <strong>segnare tutto come letto</strong>.</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>Tieni premuto per <strong>segnare tutto come letto</strong>.</tooltip>',
        connectionsMoved: 'Tutte le tue connessioni in un unico posto',
    },
    discardChangesConfirmation: {
        title: 'Scartare le modifiche?',
        body: 'Sei sicuro di voler annullare le modifiche apportate?',
        confirmText: 'Annulla modifiche',
    },
    scheduledCall: {
        book: {
            title: 'Programma chiamata',
            description: 'Trova un orario che vada bene per te.',
            slots: ({date}: {date: string}) => `<muted-text>Orari disponibili per il <strong>${date}</strong></muted-text>`,
        },
        confirmation: {
            title: 'Conferma chiamata',
            description: 'Assicurati che i dettagli qui sotto ti sembrino corretti. Una volta confermata la chiamata, ti invieremo un invito con maggiori informazioni.',
            setupSpecialist: 'Il tuo account executive',
            meetingLength: 'Durata riunione',
            dateTime: 'Data e ora',
            minutes: '30 minuti',
        },
        callScheduled: 'Chiamata programmata',
    },
    autoSubmitModal: {
        title: 'Tutto chiaro e inviato!',
        description: 'Tutti gli avvisi e le violazioni sono stati risolti, quindi:',
        submittedExpensesTitle: 'Queste spese sono state inviate',
        submittedExpensesDescription: 'Queste spese sono state inviate al/la tuo/a approvatore/trice, ma possono ancora essere modificate finché non vengono approvate.',
        pendingExpensesTitle: 'Le spese in sospeso sono state spostate',
        pendingExpensesDescription: 'Eventuali spese in sospeso sulla carta sono state spostate in un report separato finché non verranno contabilizzate.',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: 'Fai una prova di 2 minuti',
        },
        banner: {
            currentlyTestDrivingExpensify: 'Al momento stai provando Expensify',
            readyForTheRealThing: 'Pronto per la cosa reale?',
            getStarted: 'Inizia',
        },
        employeeInviteMessage: (name: string) => `# ${name} ti ha invitato a provare Expensify
Ciao! Ho appena ottenuto *3 mesi gratis* per noi per provare Expensify, il modo più veloce per gestire le spese.

Ecco una *ricevuta di prova* per mostrarti come funziona:`,
    },
    export: {
        downloadStatementPDF: 'Scarica estratto conto',
        basicExport: 'Esportazione di base',
        reportLevelExport: 'Tutti i dati - livello report',
        expenseLevelExport: 'Tutti i dati - livello spesa',
        multipleTaxExport: 'Esportazione canadese con imposte multiple',
        reconciliationAllExpenses: 'Riconciliazione - Tutte le spese',
        exportInProgress: 'Esportazione in corso',
        conciergeWillSend: 'Concierge ti invierà il file a breve.',
        currentView: 'Vista corrente',
        currentViewGroupsOnly: 'Vista corrente (solo gruppi)',
        convertedCurrency: 'Valuta convertita',
        taxCurrency: "Valuta dell'imposta",
        totalPerAttendeeCurrency: 'Valuta per partecipante',
        reportCurrency: 'Valuta del report',
        reimbursableCurrency: 'Valuta rimborsabile',
        nonReimbursableCurrency: 'Valuta non rimborsabile',
        debitedCurrency: 'Valuta addebitata',
        reimbursedCurrency: 'Valuta rimborsata',
    },
    exportDownload: {
        preparingTitle: 'Preparing download...',
        preparingBody: 'You can either wait for the download to finish or Concierge can send it to you via chat.',
        sendFromConcierge: "Send me the file when it's ready",
        conciergeTitle: 'You bet!',
        conciergeBody: 'Concierge will send you a message when the file is ready.',
        goToConcierge: 'Go to Concierge',
        dismiss: 'Dismiss',
        readyTitle: 'Your file is ready!',
        readyBody: "If it didn't automatically download, use the button below.",
        downloadFile: 'Download file',
        failedTitle: 'Export failed',
        csvFailedBody: 'Your export could not be completed. Please try again later.',
        pdfFailedBody: 'Your file could not be generated. Try again, or reach out to Concierge for help.',
        receiptsFailedBody: 'Non è stato possibile scaricare le ricevute. Riprova più tardi.',
        noReceiptsTitle: 'Nessuna ricevuta da scaricare',
        noReceiptsBody: 'Nessuna delle spese in questo report ha ricevute scaricabili.',
        receiptsPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} ricevute su ${total} sono state esportate con successo. Se il download non è partito automaticamente, usa il pulsante qui sotto.`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Close',
        truncatedBody: 'Attenzione! Questa esportazione era troppo grande ed è stata limitata ai primi 50.000 report che corrispondono alla tua ricerca.',
    },
    domain: {
        notVerified: 'Non verificato',
        accountMergeRequests: 'Richieste di unione account',
        retry: 'Riprova',
        requestSent: 'Richiesta inviata',
        requestAccessError: 'Non siamo riusciti a inviare la tua richiesta. Riprova.',
        verifyDomain: {
            title: 'Verifica dominio',
            beforeProceeding: ({domainName}: {domainName: string}) =>
                `Prima di procedere, verifica di essere proprietario di <strong>${domainName}</strong> aggiornando le sue impostazioni DNS.`,
            accessYourDNS: ({domainName}: {domainName: string}) => `Accedi al tuo provider DNS e apri le impostazioni DNS per <strong>${domainName}</strong>.`,
            addTXTRecord: 'Aggiungi il seguente record TXT:',
            saveChanges: 'Salva le modifiche e torna qui per verificare il tuo dominio.',
            youMayNeedToConsult: `Potrebbe essere necessario consultare il reparto IT della tua organizzazione per completare la verifica. <a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">Scopri di più</a>.`,
            warning: 'Dopo la verifica, tutti i membri di Expensify nel tuo dominio riceveranno un’email che indica che il loro account sarà gestito sotto il tuo dominio.',
            codeFetchError: 'Impossibile recuperare il codice di verifica',
            genericError: 'Non siamo riusciti a verificare il tuo dominio. Riprova e contatta Concierge se il problema persiste.',
        },
        domainVerified: {
            title: 'Dominio verificato',
            header: 'Wooo! Il tuo dominio è stato verificato',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>Il dominio <strong>${domainName}</strong> è stato verificato correttamente e ora puoi configurare SAML e altre funzionalità di sicurezza.</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'Accesso Single Sign-On (SSO) SAML',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text><a href="${CONST.SAML_HELP_URL}">SAML SSO</a> è una funzionalità di sicurezza che ti offre un maggiore controllo sul modo in cui i membri con email <strong>${domainName}</strong> accedono a Expensify. Per abilitarla, dovrai verificare di essere un amministratore aziendale autorizzato.</muted-text>`,
            fasterAndEasierLogin: 'Accesso più veloce e semplice',
            moreSecurityAndControl: 'Maggiore sicurezza e controllo',
            onePasswordForAnything: "Un'unica password per tutto",
        },
        goToDomain: 'Vai al dominio',
        samlLogin: {
            title: 'Accesso SAML',
            subtitle: `<muted-text>Configura l’accesso dei membri con <a href="${CONST.SAML_HELP_URL}">accesso Single Sign-On (SSO) SAML</a>.</muted-text>`,
            enableSamlLogin: 'Abilita accesso SAML',
            allowMembers: 'Consenti ai membri di accedere con SAML.',
            requireSamlLogin: 'Richiedi accesso SAML',
            anyMemberWillBeRequired: 'Qualsiasi membro connesso con un metodo diverso dovrà eseguire nuovamente l’autenticazione utilizzando SAML.',
            enableError: "Impossibile aggiornare l'impostazione di abilitazione SAML",
            requireError: "Impossibile aggiornare l'impostazione dei requisiti SAML",
            disableSamlRequired: 'Disattiva richiesta SAML',
            oktaWarningPrompt: 'Sei sicuro? Questo disabiliterà anche Okta SCIM.',
            requireWithEmptyMetadataError: 'Aggiungi qui sotto i metadati del provider di identità per abilitare',
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>Disattiva <a href="${twoFactorAuthSettingsUrl}">l’obbligo dell’autenticazione a due fattori</a> per abilitare l’accesso SAML.</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'Dettagli configurazione SAML',
            subtitle: 'Utilizza questi dettagli per configurare SAML.',
            identityProviderMetadata: 'Metadati del provider di identità',
            entityID: 'ID entità',
            nameIDFormat: 'Formato ID nome',
            loginUrl: 'URL di accesso',
            acsUrl: 'URL ACS (Assertion Consumer Service)',
            logoutUrl: 'URL di logout',
            sloUrl: 'URL SLO (Single Logout)',
            serviceProviderMetaData: 'Metadati del Service Provider',
            oktaScimToken: 'Token SCIM Okta',
            revealToken: 'Mostra token',
            fetchError: 'Impossibile recuperare i dettagli della configurazione SAML',
            setMetadataGenericError: 'Impossibile impostare i metadati SAML',
        },
        accessRestricted: {
            headerTitle: 'Accesso limitato',
            title: 'Verifica richiesta',
            description: (domainName: string) =>
                `<muted-text><centered-text>Verificati come amministratore autorizzato dell’azienda per <strong>${domainName}</strong> oppure richiedi l’accesso agli amministratori esistenti.</centered-text></muted-text>`,
            requestAdminAccess: 'Richiedi accesso amministratore',
            verifyYourself: 'Verificati',
        },
        addDomain: {
            title: 'Aggiungi dominio',
            subtitle: 'Inserisci il nome del dominio privato a cui vuoi accedere (ad es. expensify.com).',
            domainName: 'Nome di dominio',
            newDomain: 'Nuovo dominio',
            alreadyHaveAccessError: 'Questo dominio esiste già nel tuo account.',
        },
        domainAlreadyExists: {
            headerTitle: 'Il dominio esiste già',
            title: "Dominio già configurato. Vuoi richiedere l'accesso?",
            description: "Qualcuno ha già configurato questo dominio in Expensify. Vuoi richiedere l'accesso come amministratore?",
            requestAccess: "Richiedi l'accesso come amministratore",
        },
        domainAdded: {
            title: 'Dominio aggiunto',
            description: 'Successivamente dovrai verificare la proprietà del dominio e regolare le impostazioni di sicurezza.',
            configure: 'Configura',
        },
        enhancedSecurity: {
            title: 'Sicurezza avanzata',
            subtitle: 'Richiedi ai membri del tuo dominio di accedere tramite Single Sign-On, limita la creazione di workspace e altro ancora.',
            enable: 'Abilita',
        },
        domainAdmins: 'Amministratori di dominio',
        admins: {
            title: 'Amministratori',
            findAdmin: 'Trova amministratore',
            primaryContact: 'Contatto principale',
            addPrimaryContact: 'Aggiungi contatto principale',
            setPrimaryContactError: 'Impossibile impostare il contatto principale. Riprova più tardi.',
            consolidatedDomainBilling: 'Fatturazione dominio consolidata',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>Se abilitata, la persona di contatto principale pagherà tutti gli spazi di lavoro di proprietà dei membri di <strong>${domainName}</strong> e riceverà tutte le ricevute di fatturazione.</muted-text-label></comment>`,
            consolidatedDomainBillingError: 'La fatturazione consolidata del dominio non può essere modificata. Riprova più tardi.',
            addAdmin: 'Aggiungi amministratore',
            addAdminError: 'Impossibile aggiungere questo membro come amministratore. Riprova.',
            requests: 'Richieste',
            approveRequestError: 'Impossibile approvare questa richiesta. Riprova.',
            declineRequestError: 'Impossibile negare questa richiesta. Riprova.',
            revokeAdminAccess: 'Revoca accesso amministratore',
            cantRevokeAdminAccess: 'Impossibile revocare l’accesso di amministratore al referente tecnico',
            error: {
                removeAdmin: 'Impossibile rimuovere questo utente come amministratore. Riprova.',
                removeDomain: 'Impossibile rimuovere questo dominio. Riprova.',
                removeDomainNameInvalid: 'Inserisci il nome del tuo dominio per reimpostarlo.',
            },
            resetDomain: 'Reimposta dominio',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `Digita <strong>${domainName}</strong> per confermare il ripristino del dominio.`,
            enterDomainName: 'Inserisci qui il tuo nome di dominio',
            resetDomainInfo: `Questa azione è <strong>definitiva</strong> e i seguenti dati verranno eliminati: <br/> <bullet-list><bullet-item>Connessioni alle carte aziendali e tutte le spese non rendicontate da tali carte</bullet-item><bullet-item>Impostazioni SAML e dei gruppi</bullet-item><bullet-item>Dati di viaggio e accesso a Expensify Travel</bullet-item></bullet-list> Tutti gli account, gli spazi di lavoro, i report, le spese e gli altri dati rimarranno. <br/><br/>Nota: puoi rimuovere questo dominio dall’elenco dei tuoi domini eliminando l’email associata dalle tue <a href="#">modalità di contatto</a>.`,
        },
        domainMembers: 'Membri del dominio',
        members: {
            title: 'Membri',
            findMember: 'Trova membro',
            addMember: 'Aggiungi membro',
            allMembers: 'Tutti i membri',
            email: 'Indirizzo email',
            closeAccount: () => ({
                one: 'Chiudi account',
                other: 'Chiudi account',
            }),
            closeAccountPrompt: 'Sei sicuro? Questa azione è permanente.',
            forceCloseAccount: () => ({
                one: 'Forza chiusura account',
                other: 'Forza chiusura account',
            }),
            safeCloseAccount: () => ({
                one: 'Chiudi il conto in sicurezza',
                other: 'Chiudi i conti in sicurezza',
            }),
            closeAccountInfo: () => ({
                one: 'Consigliamo di chiudere l’account in modo sicuro per evitare problemi in caso di: <bullet-list><bullet-item>Approvazioni in sospeso</bullet-item><bullet-item>Rimborsi attivi</bullet-item><bullet-item>Nessun metodo di accesso alternativo</bullet-item></bullet-list>In caso contrario, puoi ignorare le precauzioni di sicurezza sopra indicate e forzare la chiusura dell’account selezionato.',
                other: 'Consigliamo di chiudere gli account in modo sicuro per evitare problemi in caso di: <bullet-list><bullet-item>Approvazioni in sospeso</bullet-item><bullet-item>Rimborsi attivi</bullet-item><bullet-item>Nessun metodo di accesso alternativo</bullet-item></bullet-list>In caso contrario, puoi ignorare le precauzioni di sicurezza sopra indicate e forzare la chiusura degli account selezionati.',
            }),
            error: {
                removeMember: 'Impossibile rimuovere questo utente. Riprova.',
                addMember: 'Impossibile aggiungere questo membro. Riprova.',
                vacationDelegate: 'Impossibile impostare questo utente come delegato per le ferie. Riprova.',
                moveMember: 'Impossibile spostare questo membro. Riprova.',
                moveMemberNotPolicyAdmin:
                    'Impossibile spostare il membro nel gruppo di dominio. Devi essere Amministratore di Criteri per il Criterio Preferito impostato nel gruppo di dominio in cui stai cercando di spostare questo utente.',
            },
            cannotSetVacationDelegateForMember: (email: string) => `Non puoi impostare un delegato per le vacanze per ${email} perché al momento è il delegato per i seguenti membri:`,
            reportSuspiciousActivityPrompt: (email: string) =>
                `Sei sicuro? Questo bloccherà l’account di <strong>${email}</strong>. <br /><br /> Il nostro team esaminerà quindi l’account e rimuoverà qualsiasi accesso non autorizzato. Per riottenere l’accesso, dovranno collaborare con Concierge.`,
            signOutAllDevicesConfirmation: 'Questo membro verrà disconnesso da tutti i dispositivi. Dovrà accedere di nuovo per usare Expensify.',
            signOutAllDevicesError: 'Non è stato possibile disconnettere questo membro. Riprova.',
            signOutAllDevicesSuccess: 'Questo membro è stato disconnesso da tutti i dispositivi.',
            reportSuspiciousActivityConfirmationPrompt: 'Esamineremo l’account per verificare che sia sicuro sbloccarlo e ti contatteremo tramite Concierge per qualsiasi domanda.',
            emptyMembers: {title: 'Nessun membro in questo gruppo', subtitle: 'Aggiungi un membro o prova a cambiare il filtro qui sopra.'},
            moveToGroup: 'Sposta nel gruppo',
            noBulkActionsAvailable: 'Nessuna opzione disponibile per le righe selezionate.',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: 'Scegli dove spostare 1 membro.',
                other: `Scegli dove spostare ${count} membri.`,
            }),
            domainGroup: 'Gruppo di domini',
            chooseWhereToMoveName: ({name}: {name: string}) => `Scegli dove spostare ${name}.`,
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) =>
                    `<muted-text>Verifica il tuo dominio per avere un maggiore controllo sui membri di <strong>${domainName}</strong> in Expensify.</muted-text>`,
                controlPolicyCreation: 'Limita la creazione di workspace',
                enableSamlSso: 'Abilita SSO SAML',
                enforce2FA: 'Imponi 2FA',
            },
        },
        common: {
            settings: 'Impostazioni',
            forceTwoFactorAuth: 'Imponi l’autenticazione a due fattori',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) =>
                `<muted-text>Disabilita <a href="${samlPageUrl}">SAML</a> per imporre l’autenticazione a due fattori.</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>Richiedi l’autenticazione a due fattori per tutti i membri di questo dominio. Ai membri del dominio verrà chiesto di configurare l’autenticazione a due fattori sul proprio account quando effettuano l’accesso.</muted-text>`,
            forceTwoFactorAuthError: 'Impossibile modificare l’impostazione “Forza l’autenticazione a due fattori”. Riprova più tardi.',
            resetTwoFactorAuth: 'Reimposta l’autenticazione a due fattori',
            error: 'Impossibile salvare questa modifica. Riprova.',
            neverMind: 'Lascia perdere',
        },
        groups: {
            title: 'Gruppi',
            memberCount: () => ({one: '1 membro', other: (count: number) => `${count} membri`}),
            defaultGroup: 'Gruppo predefinito per i nuovi membri',
            defaultGroupPrompt: (currentName: string, newName: string) =>
                `Sei sicuro di voler impostare ${newName} come gruppo predefinito? I nuovi membri verranno invitati a questo gruppo invece del precedente gruppo predefinito (${currentName}). `,
            makeDefault: 'Imposta come predefinito',
            createGroupError: 'Impossibile creare questo gruppo. Riprova.',
            permissions: 'Autorizzazioni del gruppo',
            createNewGroupButton: 'Nuovo gruppo',
            createGroupSubmitButton: 'Crea gruppo',
            expensifyCardPreferredWorkspace: 'Spazio di lavoro preferito per la carta',
            expensifyCardPreferredWorkspaceDescription:
                'Tutte le transazioni effettuate con Carta Expensify e con carte aziendali verranno create nello spazio di lavoro Preferito per le carte invece che nello spazio di lavoro Preferito. Abilitando questa funzionalità, l’impostazione dello spazio di lavoro Preferito verrà ignorata solo per le transazioni con carta.',
            strictlyEnforceWorkspaceRules: 'Applica rigorosamente le regole dello spazio di lavoro',
            strictlyEnforceWorkspaceRulesDescription: 'Tutte le regole dello spazio di lavoro devono essere soddisfatte prima di inviare un rapporto. Non sono consentite eccezioni manuali.',
            restrictExpenseWorkspaceCreation: 'Limita la creazione/rimozione dell’area di lavoro spese',
            restrictExpenseWorkspaceCreationDescription:
                'Impedisci ai membri di poter creare un’area di lavoro spese o di rimuoversi da un’area di lavoro spese. Questo è utile per impedire alle persone di utilizzare Expensify per inviare report destinati a un uso al di fuori del tuo dominio, se combinato con un’applicazione rigorosa dell’area di lavoro.',
            deleteGroup: 'Elimina gruppo',
            deleteGroupDangerConfirmationModal: 'Elimina gruppo',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) =>
                `Sei sicuro? Questo riassegnerà tutti i membri al gruppo predefinito (${defaultGroupName}) e non potrà essere annullato.`,
            deleteGroupError: 'Impossibile eliminare questo gruppo. Riprova.',
            preferredWorkspace: 'Spazio di lavoro preferito',
            preferredWorkspaceDescription: (enabled: boolean) =>
                `Tutti i nuovi report e le spese verranno creati ${enabled ? 'nello spazio di lavoro preferito selezionato' : 'in questo spazio di lavoro'}.`,
            preferredWorkspaceSelectDescription: 'Tutte le nuove spese e i report verranno creati in questo spazio di lavoro.',
            noWorkspacesMessage: 'Non ci sono spazi di lavoro su questo dominio. È necessario uno spazio di lavoro per abilitare questa restrizione.',
            restrictDefaultLoginSelection: 'Limita la selezione di accesso predefinita',
            restrictDefaultLoginSelectionDescription: 'Impedisce ai membri di modificare l’email di accesso al di fuori del dominio aziendale per eludere le restrizioni delle policy.',
            expensifyCardPreferredWorkspaceDisabledMessage:
                'Per abilitare questa impostazione, prima abilita uno spazio di lavoro preferito e configura una Carta Expensify o un flusso di carte aziendali sul tuo dominio.',
            findGroup: 'Trova gruppo',
        },
    },
    proactiveAppReview: {
        title: 'Ti piace il nuovo Expensify?',
        description: 'Facci sapere così possiamo aiutarti a rendere ancora migliore la tua esperienza di gestione delle spese.',
        positiveButton: 'Sì!',
        negativeButton: 'Non proprio',
    },
    trialPaymentReminder: {
        title: 'Anticipa la scadenza',
        subtitle: "Non aspettare l'ultimo minuto, aggiungi il tuo metodo di pagamento oggi per garantire l'accesso continuo alle tue spese su Expensify.",
        trialEndsInDays: () => ({
            one: 'Il periodo di prova termina tra 1 giorno',
            other: (pluralCount: number) => `Il periodo di prova termina tra ${pluralCount} giorni`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `Il periodo di prova termina tra ${hours}h : ${minutes}m : ${seconds}s`,
        closeButton: 'Chiudi',
        addPaymentCardButton: 'Aggiungi carta di pagamento',
    },
    monthPickerPage: {month: 'Mese', selectMonth: 'Seleziona un mese'},
    emailIssuePage: {
        title: 'Problema email',
        intro: (login: string) => `Il nostro provider di posta elettronica ha sospeso l’invio a <strong>${login}</strong> a causa di problemi di consegna. Per risolvere questo problema:`,
        confirmEmailTitle: 'Conferma il tuo indirizzo email',
        confirmEmailDescription: (login: string) =>
            `Assicurati che <strong>${login}</strong> sia scritto correttamente e che sia una casella di posta reale. Gli alias come "expenses@domain.com" devono avere una propria casella di posta funzionante per accedere a Expensify.`,
        allowlistTitle: 'Metti expensify.com nella allowlist',
        allowlistDescription: `Aggiungi <strong>expensify.com</strong> alla allowlist del tuo client di posta elettronica. Potresti aver bisogno dell’IT per modificare le impostazioni del server seguendo <a href="${CONST.SET_NOTIFICATION_LINK}">queste istruzioni</a>.`,
        getHelpFromConcierge: 'Ottieni aiuto da Concierge',
        completedSteps: 'Ho completato i passaggi sopra',
        errorTitle: 'Qualcosa è andato storto. Riprova per favore',
        errorPrompt: 'Sembra che qualcosa non abbia funzionato. Riprova. Se il problema persiste, contatta Concierge.',
    },
    bulkAction: {
        approvingTitle: 'Approvazione dei report in corso...',
        unapprovingTitle: 'Revoca dell’approvazione dei report in corso...',
        submittingTitle: 'Invio dei report in corso...',
        payingTitle: 'Contrassegno dei report come pagati in corso...',
        payingWithBankTitle: 'Pagamento delle note spese in corso...',
        holdingTitle: 'Messa in attesa delle spese in corso...',
        unholdingTitle: 'Rimozione del blocco delle spese in corso...',
        rejectingTitle: 'Rifiuto delle spese in corso...',
        deletingTitle: 'Eliminazione dei report in corso...',
        deletingExpensesTitle: 'Eliminazione delle spese in corso...',
        runningBody: 'Aspetta qualche minuto oppure lascia che Concierge ti invii un messaggio quando ha finito.',
        changingWorkspaceTitle: 'Spostamento dei report in corso...',
        sendFromConcierge: 'Scrivimi quando hai finito',
        conciergeTitle: 'Ci puoi contare!',
        conciergeBody: 'Concierge ti manderà un messaggio quando avrà finito.',
        goToConcierge: 'Vai a Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Approvati ${doneCount} su ${count} report`,
            other: `Approvati ${doneCount} su ${count} report`,
        }),
        unapprovedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Approvazione revocata per ${doneCount} su ${count} report`,
            other: `Approvazione revocata per ${doneCount} su ${count} report`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Inviati ${doneCount} su ${count} report`,
            other: `Inviati ${doneCount} su ${count} report`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Contrassegnati ${doneCount} su ${count} report come pagati`,
            other: `Contrassegnati ${doneCount} su ${count} report come pagati`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Pagati ${doneCount} di ${count} report`,
            other: `Pagati ${doneCount} report su ${count}`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Spese messe in attesa in ${doneCount} su ${count} report`,
            other: `Spese messe in attesa in ${doneCount} su ${count} report`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Blocco rimosso dalle spese in ${doneCount} su ${count} report`,
            other: `Blocco rimosso dalle spese in ${doneCount} su ${count} report`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Spese rifiutate in ${doneCount} su ${count} report`,
            other: `Spese rifiutate in ${doneCount} su ${count} report`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Eliminati ${doneCount} su ${count} report`,
            other: `Eliminati ${doneCount} su ${count} report`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Spese eliminate in ${doneCount} su ${count} report`,
            other: `Spese eliminate in ${doneCount} su ${count} report`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Spazio di lavoro modificato su ${doneCount} di ${count} report`,
            other: `Spazio di lavoro modificato su ${doneCount} di ${count} report`,
        }),
        noReportsTitle: 'Nessun report corrispondente',
        noReportsBody: 'Nessuno dei report che hai selezionato richiedeva questa azione.',
        viewFailedReports: 'Visualizza report',
        viewUnreportedExpenses: 'Visualizza spese non rendicontate',
        failedTitle: 'Qualcosa è andato storto',
        failedBody: 'Questa azione non può essere avviata. Riprova più tardi.',
        notApprovedBody: ({count}: {count: number}) => ({
            one: '1 report non può essere approvato.',
            other: `${count} report non hanno potuto essere approvati.`,
        }),
        notUnapprovedBody: ({count}: {count: number}) => ({
            one: 'Non è stato possibile revocare l’approvazione di 1 report.',
            other: `Non è stato possibile revocare l’approvazione di ${count} report.`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: '1 report non può essere inviato.',
            other: `${count} report non hanno potuto essere inviati.`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: '1 report non può essere pagato.',
            other: `${count} report non hanno potuto essere pagati.`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: '1 report non è stato pagato tramite conto bancario perché non è rimborsabile oppure ha un importo totale pari a zero o inferiore. Puoi contrassegnarlo manualmente come pagato se preferisci.',
            other: `${count} report non sono stati rimborsati tramite il conto bancario perché sono non rimborsabili oppure hanno un importo totale pari a zero o inferiore. Puoi segnarli come pagati manualmente se preferisci.`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: 'Le spese di 1 report non hanno potuto essere messe in attesa.',
            other: `Le spese di ${count} report non hanno potuto essere messe in attesa.`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: 'Le spese di 1 report non hanno potuto essere sbloccate.',
            other: `Le spese di ${count} report non hanno potuto essere sbloccate.`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: 'Le spese di 1 report non hanno potuto essere rifiutate.',
            other: `Le spese di ${count} report non hanno potuto essere rifiutate.`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: '1 report non può essere eliminato.',
            other: `${count} report non hanno potuto essere eliminati.`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: 'Le spese di 1 report non hanno potuto essere eliminate.',
            other: `Le spese di ${count} report non hanno potuto essere eliminate.`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: '1 report non può essere spostato.',
            other: `${count} report non hanno potuto essere spostati.`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 report non è stato pagato perché prima è necessario configurare i rimborsi globali per il conto bancario.',
            other: `${count} report non sono stati rimborsati perché è necessario prima configurare i rimborsi globali per il conto bancario.`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 report non è stato rimborsato perché il conto bancario del membro non è ancora configurato per i rimborsi globali.',
            other: `${count} report non sono stati pagati perché i conti bancari dei membri non sono ancora configurati per i rimborsi internazionali.`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: "1 report non è stato pagato perché viene rimborsato in un'altra valuta. Pagalo dal report per confermare il tasso di cambio.",
            other: `${count} rendiconti non sono stati rimborsati perché sono pagati in un’altra valuta. Rimborsa ciascuno dal rendiconto per confermare il tasso di cambio.`,
        }),
    },
    earlyRenewal: {
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) => `Rinnova il tuo abbonamento per un periodo di 12 mesi, dal ${startDate} al ${endDate}.`,
        title: 'Rinnova il tuo abbonamento Expensify',
        subtitle: 'Una cosa in meno da fare prima del nuovo anno.',
        confirmTitle: 'Conferma rinnovo',
        renew: 'Rinnova',
        incentivizedTitle: 'Rinnova in anticipo, ottieni fino a 2 mesi gratis',
        incentivizedSubtitle: 'Richiedi uno sconto sul tuo abbonamento annuale.',
        claim: 'Richiesta',
        offer: {
            heading: 'Scegli il tuo sconto',
            subtitle: 'Due offerte imperdibili tra cui scegliere per te:',
            oneYear: 'Rinnova per 1 anno,  \nottieni 1 mese gratis',
            twoYears: 'Rinnova per 2 anni,  \nottieni 2 mesi gratis',
            bestDeal: 'Offerta migliore',
            disclaimer: 'L’offerta sopra verrà applicata come sconto del 9% al tuo abbonamento annuale. Le spese di eccedenza non sono incluse.',
            renewAndClaim: 'Rinnova e richiedi lo sconto',
            chooseOptionError: "Scegli un'opzione.",
        },
        adminTitle: 'Chiedi al tuo responsabile di fatturazione di rinnovare in anticipo',
        adminSubtitle: 'Possono ottenere fino a 2 mesi gratis con il tuo abbonamento annuale.',
        adminCTA: 'Promemoria',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}, puoi rinnovare in anticipo il nostro abbonamento Expensify? Otterremmo fino a 2 mesi gratis. Richiedilo qui: [pagina dell’abbonamento](${subscriptionURL})`,
        mobileRenewPrompt: 'Visita Expensify nel browser web per rinnovare in anticipo.',
        mobileClaimPrompt: 'Visita Expensify nel tuo browser web per richiedere lo sconto di rinnovo.',
    },
    bulkActionBar: {label: 'Azioni collettive', clearSelection: 'Cancella selezione', loadingSelection: 'Caricamento selezione'},
    reportHistoryPage: {
        title: 'Cronologia report',
        created: 'ha creato il report',
        submitted: 'ha inviato',
        approved: 'ha approvato',
        paid: 'ha pagato',
        toSubmit: 'inviare',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return 'inviare automaticamente';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `inviare automaticamente il ${eta} di ogni mese` : `inviare automaticamente ${eta}`;
        },
        toApprove: 'approvare',
        toPay: 'pagare',
        minutesAgo: (count: number) => `${count} min fa`,
        hoursAgo: (count: number) => `${count} h fa`,
        daysAgo: () => ({
            one: '1 g fa',
            other: (count: number) => `${count} g fa`,
        }),
        offlineMessage: 'Sei offline. La cronologia dei report potrebbe non essere aggiornata.',
        toMarkAsDone: 'segnare come completato',
        receivedPayment: 'pagamento ricevuto',
        markedAsManuallyExported: (label: string) => `ha contrassegnato questo resoconto come esportato manualmente su ${label}`,
    },
    connectionsPage: {
        title: 'Connessioni',
        gmail: {
            title: 'Gmail',
            description: 'Recupera automaticamente le ricevute via email direttamente dalla tua casella di posta.',
            active: 'Attivo',
            inactive: 'Inattivo',
            notSyncedYet: 'Mai sincronizzato',
            notSynced: 'Non sincronizzato',
            removeConnection: 'Rimuovi connessione',
            removeConnectionTitle: 'Rimuovi connessione Gmail',
            removeConnectionPrompt: (email: string) => `Sei sicuro di voler interrompere l’importazione delle ricevute per ${email}? Questa azione non può essere annullata.`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: 'Impossibile connettersi a Gmail a causa di credenziali non corrette.',
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: 'Il tuo amministratore di Google Workspace deve approvare Expensify.',
            },
        },
    },
    reimbursementIntentStep: {
        title: 'Come vuoi di solito pagare?',
        subtitle: 'Non preoccuparti, potrai configurare entrambi i metodi più tardi.',
        payViaExpensify: 'Paga con Expensify',
        payViaExpensifyDescription: 'Veloce, sicuro e facile',
        payViaABAFile: 'Paga altrove tramite file ABA',
        payViaABAFileDescription: 'Per i pagamenti manuali',
    },
    abaWithdrawalDetailsStep: {
        title: 'Quali sono i dati del tuo conto?',
        bankUserIdentificationNumber: 'Numero di identificazione utente bancario',
        companyName: 'Nome azienda',
        includeSelfBalancingTransaction: 'Includi la transazione auto-bilanciante nel file ABA',
        error: {bankUserIdentificationNumber: 'Inserisci un valido codice identificativo utente bancario di massimo 6 cifre'},
    },
};
export default translations;
