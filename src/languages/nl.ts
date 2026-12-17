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
        billCreated: ({sender}) => `heeft deze factuur aangemaakt namens ${sender}`,
        billSubmitted: ({receiver}) => `heeft deze factuur verzonden naar ${receiver}`,
        invoiceCreated: ({sender}) => `heeft deze factuur aangemaakt namens ${sender}`,
        invoiceSubmitted: ({receiver}) => `heeft deze factuur verzonden naar ${receiver}`,
        paymentFailed: 'We konden deze factuur niet betalen. Probeer het opnieuw.',
    },
    common: {
        dateSegments: {year: 'Jaar', month: 'Maand', day: 'Dag'},
        durationDays: ({count}: {count: number}) => ({
            one: `1 dag`,
            other: `${count} dagen`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: `1 uur`,
            other: `${count} uren`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: `1 minuut`,
            other: `${count} minuten`,
        }),
        count: 'Aantal',
        cancel: 'Annuleren',
        dismiss: 'Sluiten',
        resizeColumn: ({columnName}: {columnName: string}) => `Kolom ${columnName} vergroten of verkleinen`,
        resizePanel: 'Paneel vergroten of verkleinen',
        widthInPixels: ({width}: {width: number}) => `${width} pixels`,
        proceed: 'Doorgaan',
        unshare: 'Delen stoppen',
        yes: 'Ja',
        no: 'Nee',
        approve: 'Goedkeuren',
        deny: 'Weigeren',
        dontChange: 'Niet wijzigen',
        ok: 'OK',
        notNow: 'Nu niet',
        noThanks: 'Nee, dank je',
        learnMore: 'Meer informatie',
        buttonConfirm: 'Begrepen',
        name: 'Naam',
        attachment: 'Bijlage',
        attachments: 'Bijlagen',
        center: 'Centreren',
        resetMapToNorth: 'Kaart op het noorden zetten',
        from: 'Van',
        to: 'Aan',
        in: 'In',
        optional: 'Optioneel',
        new: 'Nieuw',
        newFeature: 'Nieuwe functie',
        beta: 'Bèta',
        search: 'Zoeken',
        reports: 'Rapporten',
        spend: 'Uitgaven',
        insights: 'Inzichten',
        find: 'Zoeken',
        searchWithThreeDots: 'Zoeken...',
        next: 'Volgende',
        previous: 'Vorige',
        goBack: 'Terug',
        create: 'Aanmaken',
        add: 'Toevoegen',
        resend: 'Opnieuw verzenden',
        save: 'Opslaan',
        select: 'Selecteer',
        deselect: 'Selectie opheffen',
        selectMultiple: 'Meerdere selecteren',
        saveChanges: 'Wijzigingen opslaan',
        submit: 'Verzenden',
        submitAnyway: 'Toch verzenden',
        approveAnyway: 'Toch goedkeuren',
        markAsDone: 'Markeren als voltooid',
        markAsDoneAnyway: 'Toch markeren als voltooid',
        submitted: 'Ingediend',
        markedAsDoneStatus: 'Als voltooid gemarkeerd',
        rotate: 'Draaien',
        zoom: 'Zoom',
        password: 'Wachtwoord',
        securityCode: 'Beveiligingscode',
        digits: 'cijfers',
        twoFactorCode: 'Tweeledige verificatiecode',
        workspaces: 'Werkruimtes',
        home: 'Home',
        inbox: 'Inbox',
        yourReviewIsRequired: 'Uw beoordeling is vereist',
        actionBadge: {
            submit: 'Verzenden',
            approve: 'Goedkeuren',
            pay: 'Betalen',
            fix: 'Oplossen',
            task: 'Taak',
            add: 'Toevoegen',
        },
        success: 'Gelukt',
        group: 'Groep',
        profile: 'Profiel',
        referral: 'Doorverwijzing',
        payments: 'Betalingen',
        approvals: 'Goedkeuringen',
        wallet: 'Wallet',
        preferences: 'Voorkeuren',
        view: 'Bekijken',
        review: (amount?: string) => `Beoordelen${amount ? ` ${amount}` : ''}`,
        not: 'Niet',
        signIn: 'Inloggen',
        signInWithGoogle: 'Aanmelden met Google',
        signInWithApple: 'Inloggen met Apple',
        signInWith: 'Inloggen met',
        continue: 'Doorgaan',
        firstName: 'Voornaam',
        lastName: 'Achternaam',
        scanning: 'Scannen',
        analyzing: 'Analyseren...',
        thinking: 'Concierge denkt na...',
        agentThinking: 'Bezig met nadenken...',
        addCardTermsOfService: 'Expensify-servicevoorwaarden',
        perPerson: 'per persoon',
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `1 nacht • ${nightlyRate} per nacht`,
            other: `${count} nachten • ${nightlyRate} per nacht`,
        }),
        phone: 'Telefoon',
        phoneNumber: 'Telefoonnummer',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: 'E-mail',
        and: 'en',
        or: 'of',
        details: 'Details',
        privacy: 'Privacy',
        privacyPolicy: 'Privacybeleid',
        hidden: 'Verborgen',
        visible: 'Zichtbaar',
        delete: 'Verwijderen',
        archived: 'gearchiveerd',
        contacts: 'Contacten',
        recents: 'Recent',
        close: 'Sluiten',
        comment: 'Opmerking',
        download: 'Download',
        downloading: 'Bezig met downloaden',
        uploading: 'Uploaden',
        pin: 'Vastmaken',
        unPin: 'Losmaken',
        back: 'Terug',
        saveAndContinue: 'Opslaan en doorgaan',
        settings: 'Instellingen',
        termsOfService: 'Servicevoorwaarden',
        members: 'Leden',
        invite: 'Uitnodigen',
        here: 'hier',
        date: 'Datum',
        dob: 'Geboortedatum',
        currentYear: 'Huidig jaar',
        currentMonth: 'Huidige maand',
        todayDateLabel: (date: string) => `${date}, vandaag`,
        ssnLast4: 'Laatste 4 cijfers van SSN',
        ssnFull9: 'Volledige 9 cijfers van SSN',
        addressLine: (lineNumber: number) => `Adresregel ${lineNumber}`,
        personalAddress: 'Persoonlijk adres',
        companyAddress: 'Adres van het bedrijf',
        noPO: 'Geen postbussen of doorstuuradressen, alstublieft.',
        city: 'Stad',
        state: 'Status',
        streetAddress: 'Straatadres',
        stateOrProvince: 'Staat / Provincie',
        country: 'Land',
        zip: 'Postcode',
        zipPostCode: 'Postcode / ZIP',
        whatThis: 'Wat is dit?',
        iAcceptThe: 'Ik ga akkoord met de',
        acceptTermsAndPrivacy: `Ik ga akkoord met de <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify-servicevoorwaarden</a> en het <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">privacybeleid</a>`,
        acceptTermsAndConditions: `Ik ga akkoord met de <a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">algemene voorwaarden</a>`,
        acceptTermsOfService: `Ik ga akkoord met de <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify-servicevoorwaarden</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: 'Je kunt geen leeg rapport exporteren.',
            other: () => 'Je kunt geen lege rapporten exporteren.',
        }),
        remove: 'Verwijderen',
        admin: 'Beheerder',
        owner: 'Eigenaar',
        dateFormat: 'JJJJ-MM-DD',
        calendarOpened: 'kalender geopend',
        dialogOpened: 'dialoog',
        send: 'Verzenden',
        na: 'n.v.t.',
        noResultsFound: 'Geen resultaten gevonden',
        noResultsFoundMatching: (searchString: string) => `Geen resultaten gevonden voor "${searchString}"`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `Suggesties beschikbaar voor "${searchString}".` : 'Suggesties beschikbaar.'),
        recentDestinations: 'Recente bestemmingen',
        timePrefix: 'Het is',
        conjunctionFor: 'voor',
        todayAt: 'Vandaag om',
        tomorrowAt: 'Morgen om',
        yesterdayAt: 'Gisteren om',
        conjunctionAt: 'om',
        conjunctionTo: 'naar',
        genericErrorMessage: 'Oeps... er is iets misgegaan en je verzoek kon niet worden voltooid. Probeer het later opnieuw.',
        genericErrorMessageWithoutRetry: 'Oeps... er is iets misgegaan en je verzoek kon niet worden voltooid.',
        percentage: 'Percentage',
        converted: 'Geconverteerd',
        error: {
            invalidAmount: 'Ongeldig bedrag',
            acceptTerms: 'Je moet de Servicevoorwaarden accepteren om verder te gaan',
            phoneNumber: `Voer een volledig telefoonnummer in
(bijv. ${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER})`,
            fieldRequired: 'Dit veld is verplicht',
            requestModified: 'Dit verzoek wordt bewerkt door een ander lid',
            characterLimitExceedCounter: (length: number, limit: number) => `Limiet voor aantal tekens overschreden (${length}/${limit})`,
            dateInvalid: 'Selecteer een geldige datum',
            invalidDateShouldBeFuture: 'Kies vandaag of een toekomstige datum',
            invalidTimeShouldBeFuture: 'Kies een tijd die minstens één minuut vooruit ligt',
            invalidCharacter: 'Ongeldig teken',
            invalidField: (fieldName) => `Ongeldig veld: ${fieldName}`,
            enterMerchant: 'Voer een naam van een leverancier in',
            enterAmount: 'Voer een bedrag in',
            missingMerchantName: 'Ontbrekende naam van handelaar',
            missingAmount: 'Ontbrekend bedrag',
            missingDate: 'Ontbrekende datum',
            enterDate: 'Voer een datum in',
            invalidTimeRange: 'Voer een tijd in met het 12-uursklokformaat (bijv. 2:30 PM)',
            pleaseCompleteForm: 'Vul het bovenstaande formulier in om door te gaan',
            pleaseSelectOne: 'Selecteer hierboven een optie',
            invalidRateError: 'Voer een geldige koers in',
            lowRateError: 'Tarief mag niet negatief zijn',
            email: 'Voer een geldig e-mailadres in',
            login: 'Er is een fout opgetreden tijdens het inloggen. Probeer het opnieuw.',
        },
        comma: 'komma',
        semicolon: 'puntkomma',
        please: 'Alstublieft',
        contactUs: 'neem contact met ons op',
        pleaseEnterEmailOrPhoneNumber: 'Voer een e-mailadres of telefoonnummer in',
        fixTheErrors: 'corrigeer de fouten',
        inTheFormBeforeContinuing: 'in het formulier voordat je verdergaat',
        confirm: 'Bevestigen',
        reset: 'Opnieuw instellen',
        done: 'Klaar',
        more: 'Meer',
        other: 'Overig',
        debitCard: 'Debetkaart',
        bankAccount: 'Bankrekening',
        personalBankAccount: 'Persoonlijke bankrekening',
        businessBankAccount: 'Zakelijke bankrekening',
        join: 'Deelnemen',
        leave: 'Verlof',
        decline: 'Weigeren',
        reject: 'Afwijzen',
        transferBalance: 'Saldo overboeken',
        enterManually: 'Voer het handmatig in',
        message: 'Bericht',
        leaveThread: 'Conversatie verlaten',
        you: 'Jij',
        me: 'ik',
        youAfterPreposition: 'jij',
        your: 'jouw',
        conciergeHelp: 'Neem contact op met Concierge voor hulp.',
        youAppearToBeOffline: 'Het lijkt erop dat je offline bent.',
        thisFeatureRequiresInternet: 'Voor deze functie is een actieve internetverbinding vereist.',
        attachmentWillBeAvailableOnceBackOnline: 'Bijlage wordt beschikbaar zodra je weer online bent.',
        errorOccurredWhileTryingToPlayVideo: 'Er is een fout opgetreden tijdens het afspelen van deze video.',
        areYouSure: 'Weet je het zeker?',
        verify: 'Verifiëren',
        yesContinue: 'Ja, ga door',
        websiteExample: 'bijv. https://www.expensify.com',
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `bijv. ${zipSampleFormat}` : ''),
        description: 'Beschrijving',
        title: 'Titel',
        assignee: 'Toegewezene',
        with: 'met',
        shareCode: 'Code delen',
        share: 'Delen',
        per: 'per',
        mi: 'mijl',
        km: 'kilometer',
        milesAbbreviated: 'mi',
        kilometersAbbreviated: 'km',
        copied: 'Gekopieerd!',
        someone: 'Iemand',
        total: 'Totaal',
        edit: 'Bewerken',
        letsDoThis: `Aan de slag!`,
        letsStart: `Laten we beginnen`,
        showMore: 'Meer weergeven',
        showLess: 'Toon minder',
        plusMore: ({count}: {count: number}) => `+${count} meer`,
        merchant: 'Handelaar',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Google ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `Zoek ${merchant} op Google`,
        change: 'Wijzigen',
        category: 'Categorie',
        vendor: 'Leverancier',
        report: 'Rapport',
        billable: 'Factureerbaar',
        nonBillable: 'Niet-factureerbaar',
        tag: 'Label',
        violations: 'Overtredingen',
        receipt: 'Bonnetje',
        verified: 'Geverifieerd',
        replace: 'Vervangen',
        distance: 'Afstand',
        mile: 'mijl',
        miles: 'mijlen',
        kilometer: 'kilometer',
        kilometers: 'kilometers',
        recent: 'Recent',
        all: 'Alle',
        am: 'AM',
        pm: 'PM',
        tbd: 'Nader te bepalen',
        selectCurrency: 'Selecteer een valuta',
        any: 'Alle',
        anyCurrency: 'Elke valuta',
        selectSymbolOrCurrency: 'Selecteer een symbool of valuta',
        card: 'Kaart',
        mcc: 'MCC',
        categoryGLCode: 'Categorie-grootboekcode',
        whyDoWeAskForThis: 'Waarom vragen we dit?',
        required: 'Vereist',
        automatic: 'Automatisch',
        showing: 'Wordt weergegeven',
        of: 'of',
        default: 'Standaard',
        update: 'Bijwerken',
        member: 'Lid',
        auditor: 'Auditor',
        role: 'Rol',
        roleCannotBeChanged: (workflowsLinkPage: string) => `De rol kan niet worden gewijzigd omdat dit lid een <a href="${workflowsLinkPage}">betaler</a> is in deze werkruimte.`,
        currency: 'Valuta',
        groupCurrency: 'Groepsvaluta',
        rate: 'Beoordeling',
        emptyLHN: {
            title: 'Woohoo! Helemaal bij.',
            subtitleText1: 'Zoek een chat met de',
            subtitleText2: 'knop hierboven, of maak iets met de',
            subtitleText3: 'knop hieronder.',
            noUnreadChats: 'Geen ongelezen chats',
            noTodos: 'Geen taken',
            caughtUp: 'Je bent helemaal bij. Goed gedaan!',
            seeAllChats: 'Alle chats bekijken',
        },
        businessName: 'Bedrijfsnaam',
        clear: 'Wissen',
        type: 'Type',
        reportName: 'Rapportnaam',
        action: 'Actie',
        expenses: 'Declaraties',
        totalSpend: 'Totale uitgaven',
        tax: 'Belasting',
        shared: 'Gedeeld',
        drafts: 'Concepten',
        draft: 'Conceptversie',
        finished: 'Voltooid',
        upgrade: 'Upgrade',
        downgradeWorkspace: 'Werkruimte downgraden',
        companyID: 'Bedrijfs-ID',
        userID: 'Gebruikers-ID',
        tenantID: 'Tenant-ID',
        environmentName: 'Naam van omgeving',
        clientID: 'Client-ID',
        clientSecret: 'Clientgeheim',
        disable: 'Uitschakelen',
        export: 'Exporteren',
        initialValue: 'Beginwaarde',
        currentDate: 'Huidige datum',
        value: 'Waarde',
        downloadFailedTitle: 'Download mislukt',
        downloadFailedDescription: 'Je download kon niet worden voltooid. Probeer het later opnieuw.',
        filterLogs: 'Logboeken filteren',
        network: 'Netwerk',
        reportID: 'Rapport-ID',
        longReportID: 'Lang rapport-ID',
        withdrawalID: 'Opname-ID',
        transactionID: 'Transactie-ID',
        internationalReimbursementIDs: 'Internationale terugbetalings-ID’s',
        amountDebited: 'Afgeschreven bedrag',
        amountReimbursed: 'Terugbetaald bedrag',
        withdrawalStatus: 'Opnamestatus',
        paidStatus: 'Betaald-status',
        bankAccounts: 'Bankrekeningen',
        chooseFile: 'Bestand kiezen',
        chooseFiles: 'Bestanden kiezen',
        dropTitle: 'Laat hier vallen',
        dropMessage: 'Zet je bestand hier neer',
        ignore: 'Negeren',
        enabled: 'Ingeschakeld',
        disabled: 'Uitgeschakeld',
        import: 'Importeren',
        offlinePrompt: 'Je kunt deze actie nu niet uitvoeren.',
        outstanding: 'Openstaand',
        chats: 'Chats',
        tasks: 'Taken',
        unread: 'Ongelezen',
        sent: 'Verzonden',
        links: 'Links',
        day: 'dag',
        days: 'dagen',
        rename: 'Naam wijzigen',
        address: 'Adres',
        dayAbbreviation: 'd',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: 's',
        skip: 'Overslaan',
        workEmail: 'Zakelijk e-mailadres',
        destination: 'Bestemming',
        subrate: 'Subtarief',
        perDiem: 'Dagvergoeding',
        validate: 'Valideren',
        downloadReport: () => ({
            one: 'Rapport downloaden',
            other: 'Rapporten downloaden',
        }),
        downloadReceipt: () => ({
            one: 'Bon downloaden',
            other: 'Bonnen downloaden',
        }),
        downloadAsCSV: 'Downloaden als CSV',
        submitViaPDF: 'Indienen via pdf',
        print: 'Afdrukken',
        help: 'Help',
        collapsed: 'Ingeklapt',
        expand: 'Uitklappen',
        expanded: 'Uitgeklapt',
        expenseReport: 'Declaratie',
        rateOutOfPolicy: 'Tarief buiten beleid',
        leaveWorkspace: 'Werkruimte verlaten',
        leaveWorkspaceTitle: (workspaceName: string) => `${workspaceName} verlaten?`,
        leaveWorkspaceConfirmation: 'Als je deze workspace verlaat, kun je er geen declaraties meer naartoe indienen.',
        leaveWorkspaceConfirmationAuditor: 'Als je deze workspace verlaat, kun je de bijbehorende rapporten en instellingen niet meer bekijken.',
        leaveWorkspaceConfirmationAdmin: 'Als je deze workspace verlaat, kun je de instellingen ervan niet meer beheren.',
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) =>
            `Als je deze workspace verlaat, word je in de goedkeuringsworkflow vervangen door ${workspaceOwner}, de eigenaar van de workspace.`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) =>
            `Als je deze workspace verlaat, word je als voorkeurs-exporteur vervangen door ${workspaceOwner}, de eigenaar van de workspace.`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) =>
            `Als je deze workspace verlaat, word je als technisch contactpersoon vervangen door ${workspaceOwner}, de eigenaar van de workspace.`,
        leaveWorkspaceReimburser: 'Je kunt deze werkruimte niet verlaten als betaler. Stel een nieuwe betaler in onder Workflows > Payments en probeer het daarna opnieuw.',
        reimbursable: 'Vergoedbaar',
        nonReimbursable: 'Niet-vergoedbaar',
        editYourProfile: 'Bewerk je profiel',
        comments: 'Opmerkingen',
        sharedIn: 'Gedeeld in',
        unreported: 'Niet gerapporteerd',
        invoice: 'Factuur',
        expense: 'Declaratie',
        chat: 'Chat',
        task: 'Taak',
        trip: 'Reis',
        apply: 'Toepassen',
        status: 'Status',
        on: 'Aan',
        before: 'Vooraf',
        after: 'Na',
        range: 'Bereik',
        reschedule: 'Opnieuw plannen',
        general: 'Algemeen',
        workspacesTabTitle: 'Werkruimtes',
        headsUp: 'Let op!',
        submitTo: 'Indienen bij',
        forwardTo: 'Doorsturen naar',
        approvalLimit: 'Goedkeuringslimiet',
        overLimitForwardTo: 'Doorsturen bij overschrijding limiet',
        merge: 'Samenvoegen',
        none: 'Geen',
        unstableInternetConnection: 'Onstabiele internetverbinding. Controleer je netwerk en probeer het opnieuw.',
        enableGlobalReimbursements: 'Wereldwijde terugbetalingen inschakelen',
        corpayPayModalTitle: 'Rapport betalen',
        corpayPayModalPrompt:
            'Deze indiener heeft een bankrekening die niet in USD is. Schakel wereldwijde terugbetalingen in om het rapport te betalen, of vraag hen een USD-bankrekening toe te voegen.',
        purchaseAmount: 'Aankoopsbedrag',
        convertedAmount: 'Omgerekend bedrag',
        originalAmount: 'Oorspronkelijk bedrag',
        frequency: 'Frequentie',
        link: 'Link',
        pinned: 'Vastgezet',
        read: 'Lezen',
        copyToClipboard: 'Kopieer naar klembord',
        thisIsTakingLongerThanExpected: 'Dit duurt langer dan verwacht...',
        domains: 'Domeinen',
        duplicate: 'Dupliceren',
        duplicated: 'Gedupliceerd',
        opensInNewTab: 'Opent in een nieuw tabblad',
        locked: 'Vergrendeld',
        duplicateExpense: 'Dubbele uitgave',
        exchangeRate: 'Wisselkoers',
        reimbursableTotal: 'Vergoedbaar totaal',
        nonReimbursableTotal: 'Niet-vergoedbaar totaal',
        month: 'Maand',
        week: 'Week',
        year: 'Jaar',
        quarter: 'Kwartaal',
        vacationDelegate: 'Vertegenwoordiger tijdens vakantie',
        expensifyLogo: 'Expensify-logo',
        concierge: {
            subtitle: 'Je persoonlijke AI-assistent',
            welcomeDescription: 'Concierge kan vragen beantwoorden, uitgaven bijwerken en meer.',
            viewChatHistory: 'Chatgeschiedenis weergeven',
            hideChatHistory: 'Chatgeschiedenis verbergen',
            askNewQuestion: 'Stel een nieuwe vraag',
            newChat: 'Nieuwe chat',
            composerPlaceholders: {
                spendLastMonth: 'Hoeveel heb ik vorige maand uitgegeven?',
                topExpenses: 'Laat mijn grootste uitgaven van deze maand zien',
                spendDrivers: 'Waardoor stegen mijn uitgaven vorig kwartaal?',
                travelSpendChange: 'Hoe zijn mijn reiskosten veranderd sinds vorige maand?',
                topSpender: 'Wie heeft deze maand het meest uitgegeven?',
                missingCategory: 'Welke uitgaven hebben geen categorie?',
                awaitingApproval: 'Welke rapporten wachten op mijn goedkeuring?',
                notReimbursed: 'Wat is nog niet aan mij vergoed?',
                unsubmitted: 'Welke van mijn uitgaven zijn nog niet ingediend?',
                leftToPay: 'Wat moet er deze maand nog betaald worden?',
                createExpense: 'Maak een uitgave van $30 voor een lunch',
                combineExpenses: 'Voeg al mijn open uitgaven samen in één rapport',
                exportPdf: 'Exporteer mijn laatste rapport naar PDF',
                exportCsv: 'Geef me een CSV van mijn uitgaven boven $50',
            },
        },
        duplicateReport: 'Dubbel rapport',
        approver: 'Fiatteur',
        goToConcierge: 'Ga naar Concierge',
        allSet: 'Helemaal klaar!',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `voer cijfer ${digitIndex} van ${totalDigits} in`,
        copyOfReportName: (reportName: string) => `Kopie van ${reportName}`,
        previousMonth: 'Vorige maand',
        nextMonth: 'Volgende maand',
        previousYear: 'Vorig jaar',
        nextYear: 'Volgend jaar',
        avatar: 'Avatar',
        currentOfTotal: ({current, total}: {current: number; total: number}) => `${current} van ${total}`,
        editor: 'Editor',
        restrictions: 'Beperkingen',
        tryAgain: 'Probeer het opnieuw',
        tagGLCode: 'GL-code labelen',
        off: 'Uit',
        commuter: 'forens',
        noResultsFoundSubtitle: 'Geen resultaten. Probeer je filters of zoekopdracht aan te passen',
        unableToDisplayChart: 'Grafiek kan niet worden weergegeven',
        webGLNotSupported: 'Je browser ondersteunt WebGL niet. Schakel het in of gebruik een andere browser.',
        webAssemblyNotSupported: 'WebAssembly is niet beschikbaar in je browser. Probeer een andere browser om grafieken te bekijken.',
        chartFailedToLoad: 'De grafiek kon niet worden geladen. Vernieuw de pagina en probeer het opnieuw.',
        apiKey: 'API-sleutel',
        exportsTo: 'Exporteert naar',
        shareReport: 'Rapport delen',
        reportShared: 'Rapport gedeeld',
        archive: 'Archiveren',
        leaveWorkspacesConfirmation: 'Als je deze werkruimtes verlaat:',
        leaveWorkspacesConsequenceMember: 'Je kunt geen onkosten bij hen indienen',
        leaveWorkspacesConsequenceAuditor: 'Je kunt hun rapporten en instellingen niet bekijken',
        leaveWorkspacesConsequenceAdmin: 'Je kunt hun instellingen niet beheren',
        leaveWorkspacesConsequenceApprover: 'De eigenaar van de workspace zal je vervangen in de goedkeuringsworkflow',
        leaveWorkspacesConsequenceExporter: 'De eigenaar van de workspace zal jou vervangen als de voorkeurs-exporteur',
        leaveWorkspacesConsequenceTechContact: 'De eigenaar van de workspace vervangt je als technisch contactpersoon',
        leaveWorkspacesFailed: 'Je kunt geen werkruimtes verlaten die je zelf bezit of waarvoor jij als betaler bent ingesteld. Controleer deze en probeer het opnieuw.',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} dag`,
            other: (count: number) => `${formattedCount ?? count} dagen`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} uur`,
            other: (count: number) => `${formattedCount ?? count} uur`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} minuut`,
            other: (count: number) => `${formattedCount ?? count} minuten`,
        }),
        amount: 'Bedrag',
        submitter: 'Indiener',
        clearField: (fieldName: string) => `Wis ${fieldName}`,
        merchants: 'Handelaars',
        spenders: 'Betalers',
        previousExpense: 'Vorige uitgave',
        nextExpense: 'Volgende uitgave',
        previousReport: 'Vorig rapport',
        nextReport: 'Volgend rapport',
        showCalendar: (fieldName: string) => `Toon kalender voor ${fieldName}`,
    },
    socials: {
        podcast: 'Volg ons op Podcast',
        twitter: 'Volg ons op Twitter',
        instagram: 'Volg ons op Instagram',
        facebook: 'Volg ons op Facebook',
        linkedin: 'Volg ons op LinkedIn',
    },
    concierge: {
        hasAnAnswer: 'Concierge heeft een antwoord!',
        collapseReasoning: 'Redenering inklappen',
        expandReasoning: 'Redenering uitklappen',
        enableNotifications: {prompt: 'Wil je een melding krijgen wanneer Concierge reageert?', cta: 'Melden'},
        feedback: {prompt: 'Was dit nuttig?', useful: 'Nuttig antwoord', notUseful: 'Niet nuttig antwoord', thanks: 'Bedankt voor je feedback!'},
    },
    supportalNoAccess: {
        title: 'Niet zo snel',
        descriptionWithCommand: (command?: string) =>
            `Je bent niet gemachtigd om deze actie uit te voeren wanneer support is ingelogd (opdracht: ${command ?? ''}). Als je denkt dat Success deze actie zou moeten kunnen uitvoeren, start dan een gesprek in Slack.`,
    },
    lockedAccount: {
        title: 'Geblokkeerde account',
        description: 'Je kunt deze actie niet uitvoeren omdat deze account is vergrendeld. Neem contact op met concierge@expensify.com voor de volgende stappen.',
    },
    location: {
        useCurrent: 'Gebruik huidige locatie',
        notFound: 'We konden je locatie niet vinden. Probeer het opnieuw of voer handmatig een adres in.',
        permissionDenied: 'Het lijkt erop dat je toegang tot je locatie hebt geweigerd.',
        please: 'Alstublieft',
        allowPermission: 'sta locatietoegang toe in de instellingen',
        tryAgain: 'en probeer het opnieuw.',
    },
    contact: {
        importContacts: 'Contacten importeren',
        importContactsTitle: 'Importeer je contacten',
        importContactsText: 'Importeer contacten van je telefoon zodat je favoriete mensen altijd maar één tik van je verwijderd zijn.',
        importContactsExplanation: 'zodat je favoriete mensen altijd maar één tik van je verwijderd zijn.',
        importContactsNativeText: 'Nog één stap! Geef ons groen licht om je contacten te importeren.',
    },
    anonymousReportFooter: {
        logoTagline: 'Doe mee aan de discussie.',
    },
    attachmentPicker: {
        cameraPermissionRequired: 'Camera-toegang',
        expensifyDoesNotHaveAccessToCamera: 'Expensify kan geen foto’s maken zonder toegang tot je camera. Tik op instellingen om de machtigingen bij te werken.',
        attachmentError: 'Bijlagefout',
        errorWhileSelectingAttachment: 'Er is een fout opgetreden bij het selecteren van een bijlage. Probeer het opnieuw.',
        errorWhileSelectingCorruptedAttachment: 'Er is een fout opgetreden bij het selecteren van een beschadigde bijlage. Probeer een ander bestand.',
        errorWhileConvertingImage: 'We konden deze afbeelding niet verwerken. Probeer het opnieuw of upload de foto in een ander formaat.',
        takePhoto: 'Maak foto',
        retake: 'Opnieuw',
        usePhoto: 'Foto gebruiken',
        capturedPhotoPreview: 'Fotovoorbeeld',
        photoTakenAnnouncement: 'Foto gemaakt. Kies Opnieuw of Foto gebruiken.',
        chooseFromGallery: 'Kies uit galerij',
        chooseDocument: 'Bestand kiezen',
        attachmentTooLarge: 'Bijlage is te groot',
        sizeExceeded: 'Bijlage is groter dan de limiet van 24 MB',
        sizeExceededWithLimit: (maxUploadSizeInMB: number) => `De bijlage is groter dan de limiet van ${maxUploadSizeInMB} MB`,
        attachmentTooSmall: 'Bijlage is te klein',
        sizeNotMet: 'Bijlagegrootte moet groter zijn dan 240 bytes',
        wrongFileType: 'Ongeldig bestandstype',
        notAllowedExtension: 'Dit bestandstype is niet toegestaan. Probeer een ander bestandstype.',
        folderNotAllowedMessage: 'Het uploaden van een map is niet toegestaan. Probeer een ander bestand.',
        protectedPDFNotSupported: 'Met wachtwoord beveiligde PDF wordt niet ondersteund',
        attachmentImageResized: 'Deze afbeelding is voor de voorbeeldweergave verkleind. Download voor volledige resolutie.',
        attachmentImageTooLarge: 'Deze afbeelding is te groot om een voorbeeld te tonen vóór het uploaden.',
        imageDimensionsTooLarge: 'De afmetingen van de afbeelding zijn te groot om te verwerken. Gebruik een kleinere afbeelding.',
        tooManyFiles: (fileLimit: number) => `Je kunt maximaal ${fileLimit} bestanden tegelijk uploaden.`,
        fileAlreadyAdded: 'Er is al een bestand met dezelfde naam toegevoegd.',
        sizeExceededWithValue: (maxUploadSizeInMB: number) => `Bestanden zijn groter dan ${maxUploadSizeInMB} MB. Probeer het opnieuw.`,
        someFilesCantBeUploaded: 'Sommige bestanden kunnen niet worden geüpload',
        sizeLimitExceeded: (maxUploadSizeInMB: number) => `Bestanden moeten kleiner zijn dan ${maxUploadSizeInMB} MB. Grotere bestanden worden niet geüpload.`,
        maxFileLimitExceeded: 'Je kunt tot 30 bonnetjes tegelijk uploaden. Extra bonnetjes worden niet geüpload.',
        unsupportedFileType: (fileType: string) => `${fileType}-bestanden worden niet ondersteund. Alleen ondersteunde bestandstypen worden geüpload.`,
        learnMoreAboutSupportedFiles: 'Meer informatie over ondersteunde indelingen.',
        passwordProtected: 'Met een wachtwoord beveiligde pdf’s worden niet ondersteund. Alleen ondersteunde bestanden worden geüpload.',
    },
    dropzone: {
        addAttachments: 'Bijlagen toevoegen',
        addReceipt: 'Bon toevoegen',
        scanReceipts: 'Bonnen scannen',
        replaceReceipt: 'Bon vervanging',
    },
    filePicker: {
        fileError: 'Bestandsfout',
        errorWhileSelectingFile: 'Er is een fout opgetreden bij het selecteren van een bestand. Probeer het opnieuw.',
    },
    connectionComplete: {
        title: 'Verbinding voltooid',
        supportingText: 'Je kunt dit venster sluiten en teruggaan naar de Expensify-app.',
    },
    avatarCropModal: {
        title: 'Foto bewerken',
        description: 'Sleep, zoom en roteer je afbeelding zoals jij wilt.',
    },
    composer: {
        noExtensionFoundForMimeType: 'Geen extensie gevonden voor mimetype',
        problemGettingImageYouPasted: 'Er is een probleem opgetreden bij het ophalen van de geplakte afbeelding',
        commentExceededMaxLength: (formattedMaxLength: string) => `De maximale lengte van een opmerking is ${formattedMaxLength} tekens.`,
        taskTitleExceededMaxLength: (formattedMaxLength: string) => `De maximale lengte van een taaknaam is ${formattedMaxLength} tekens.`,
    },
    deeplinkWrapper: {
        launching: 'Expensify wordt gestart',
        expired: 'Je sessie is verlopen.',
        signIn: 'Meld je opnieuw aan.',
        notValid: 'Ongeldige link.',
        sessionMismatch: 'De link waarop je hebt geklikt is niet geldig voor je huidige sessie.',
        switchAccount: {
            title: 'Van account wisselen?',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) =>
                `Je bent aangemeld als ${currentEmail}. Deze actie meldt je in plaats daarvan aan als ${newEmail}.`,
            confirm: 'Van account wisselen',
            staySignedIn: 'Niet van account wisselen',
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: 'Transactie controleren',
            pleaseReview: 'Controleer deze transactie alsjeblieft',
            requiresYourReview: 'Er is een Expensify Card-transactie hieronder die je moet beoordelen.',
            transactionDetails: 'Transactiegegevens',
            deny: 'Weigeren',
            approve: 'Goedkeuren',
            denyTransaction: 'Transactie weigeren',
            transactionDenied: 'Transactie geweigerd',
            transactionApproved: 'Transactie goedgekeurd!',
            areYouSureToDeny: 'Weet je het zeker? De transactie wordt geweigerd als je dit scherm sluit.',
            youCanTryAgainAtMerchantOrReachOut:
                'Je kunt het opnieuw proberen bij de winkelier. Als je deze transactie niet hebt geprobeerd uit te voeren, <concierge-link>neem dan contact op met Concierge</concierge-link> om mogelijke fraude te melden.',
            youNeedToTryAgainAtMerchant: 'Deze transactie is niet geverifieerd, dus we hebben haar geweigerd. Je moet het opnieuw proberen bij de handelaar.',
            goBackToTheMerchant: 'Ga terug naar de website van de verkoper om door te gaan met de transactie.',
            attemptedTransaction: 'Poging tot transactie',
            transactionFailed: 'Transactie mislukt',
            transactionCouldNotBeCompleted: 'Je transactie kon niet worden voltooid. Probeer het alsjeblieft opnieuw bij de verkoper.',
            transactionCouldNotBeCompletedReachOut:
                'Je transactie kon niet worden voltooid. Als je deze transactie niet hebt geprobeerd uit te voeren, <concierge-link>neem dan contact op met Concierge</concierge-link> om mogelijke fraude te melden.',
            reviewFailed: 'Beoordeling mislukt',
            alreadyReviewedSubtitle:
                'Je hebt deze transactie al gecontroleerd. Controleer je <transaction-history-link>transactiegeschiedenis</transaction-history-link> of neem contact op met <concierge-link>Concierge</concierge-link> om problemen te melden.',
        },
        biometricsTest: {
            biometricsTest: 'Biometrische test',
            authenticationSuccessful: 'Authenticatie geslaagd',
            successfullyAuthenticatedUsing: (authType?: string) => `Je bent succesvol geauthenticeerd met ${authType}.`,
            troubleshootBiometricsStatus: ({status}: {status?: string}) => `Biometrie (${status})`,
            yourAttemptWasUnsuccessful: 'Je verificatiepoging is niet gelukt.',
            youCouldNotBeAuthenticated: 'Je kon niet worden geverifieerd',
            areYouSureToReject: 'Weet je het zeker? De authenticatiepoging wordt geweigerd als je dit scherm sluit.',
            rejectAuthentication: 'Authenticatie weigeren',
            test: 'Test',
            biometricsAuthentication: 'Biometrische verificatie',
            authType: {
                unknown: 'Onbekend',
                none: 'Geen',
                credentials: 'Inloggegevens',
                biometrics: 'Biometrie',
                faceId: 'Face ID',
                touchId: 'Touch ID',
                opticId: 'Optic ID',
                passkey: 'Passkey',
            },
            statusNeverRegistered: 'Nooit geregistreerd',
            statusNotRegistered: 'Niet geregistreerd',
            statusRegisteredThisDevice: 'Geregistreerd',
            statusRegisteredOtherDevice: () => ({one: 'Ander apparaat geregistreerd', other: 'Andere geregistreerde apparaten'}),
        },
        pleaseEnableInSystemSettings: {
            start: 'Schakel gezichts-/vingerafdrukverificatie in of stel een toesteltoegangscode in op uw',
            link: 'systeeminstellingen',
            end: '.',
        },
        oops: 'Oeps, er is iets misgegaan',
        looksLikeYouRanOutOfTime: 'Het lijkt erop dat je tijd op is! Probeer het alsjeblieft opnieuw bij de handelaar.',
        youRanOutOfTime: 'Je tijd is op',
        letsVerifyItsYou: 'Laten we controleren of jij het bent',
        nowLetsAuthenticateYou: 'Laten we je nu verifiëren...',
        letsAuthenticateYou: 'We gaan je authenticeren...',
        verifyYourself: {biometrics: 'Verifieer jezelf met je gezicht of vingerafdruk', passkeys: 'Verifieer jezelf met een toegangssleutel'},
        enableQuickVerification: {
            biometrics: 'Schakel snelle, veilige verificatie in met je gezicht of vingerafdruk. Geen wachtwoorden of codes nodig.',
            passkeys: 'Schakel snelle, veilige verificatie in met een passkey. Geen wachtwoorden of codes nodig.',
        },
        revoke: {
            title: 'Gezicht/vingerafdruk & passkeys',
            explanation:
                'Gezichts-/vingerafdruk- of passkeys-verificatie is ingeschakeld op één of meer apparaten. Toegang intrekken betekent dat er bij de volgende verificatie op dat apparaat een beveiligingscode nodig is.',
            confirmationPrompt: 'Weet je het zeker? Je hebt een beveiligingscode nodig voor de volgende verificatie op dat apparaat.',
            cta: 'Toegang intrekken',
            noDevices: 'Je hebt geen apparaten geregistreerd voor gezichts-/vingerafdruk- of passkeys-verificatie. Als je er een registreert, kun je die toegang hier intrekken.',
            dismiss: 'Begrepen',
            error: 'Aanvraag mislukt. Probeer het later opnieuw.',
            revoke: 'Intrekken',
            confirmationPromptAll: 'Weet je het zeker? Je hebt een beveiligingscode nodig voor de volgende verificatie op elk apparaat.',
            ctaAll: 'Alles intrekken',
            thisDevice: 'Dit apparaat',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['Eén', 'Twee', 'Drie', 'Vier', 'Vijf', 'Zes', 'Zeven', 'Acht', 'Negen'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: `${displayCount} ander apparaat`,
                    other: `${displayCount} andere apparaten`,
                };
            },
            confirmationPromptThisDevice: 'Weet je het zeker? Je hebt een beveiligingscode nodig voor de volgende verificatie op dit apparaat.',
            confirmationPromptMultiple: 'Weet je het zeker? Je hebt een beveiligingscode nodig voor de volgende verificatie op die apparaten.',
        },
        fraudReview: {
            doYouRecognizeTransaction: 'Herken je deze transactie?',
            weDeclinedSuspiciousTransaction: 'We hebben een verdachte transactie met je Expensify Kaart geweigerd. Bekijk de details en laat ons weten of je de transactie herkent.',
            unrecognizedButton: 'Nee, dat was ik niet',
            recognizedButton: 'Ja, die herken ik',
            tryAgain: 'Probeer opnieuw',
            giveItAnotherTry: 'Probeer het nog eens',
            thankYouForConfirming: 'Bedankt dat je hebt bevestigd dat jij de transactie hebt uitgevoerd. Probeer het opnieuw bij de winkelier.',
            ifYouCloseWeWillFreezeCard: 'Als je dit scherm sluit, moeten we je kaart blokkeren. Je moet de kaart deblokkeren om deze weer te kunnen gebruiken.',
            frozenCard: 'Geblokkeerde kaart',
            yourCardHasBeenFrozen: 'Je kaart is geblokkeerd',
            weFrozeYourCard:
                'We hebben je kaart geblokkeerd om verdere afschrijvingen te voorkomen. Neem contact op met <concierge-link>Concierge</concierge-link> als je vermoedt dat je kaartgegevens in verkeerde handen zijn gevallen.',
        },
        unsupportedDevice: {
            unsupportedDevice: 'Niet-ondersteund apparaat',
            pleaseDownloadMobileApp: `Deze actie wordt niet ondersteund op jouw apparaat. Download de Expensify-app uit de <a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a> of de <a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Google Play Store</a> en probeer het opnieuw.`,
            pleaseUseWebApp: `Deze actie wordt niet ondersteund op jouw apparaat. Gebruik de <a href="${CONST.NEW_EXPENSIFY_URL}">Expensify-webapp</a> en probeer het opnieuw.`,
        },
        verificationFailed: 'Verificatie mislukt',
        setPin: {didNotShipCard: 'We hebben je kaart niet verzonden. Probeer het opnieuw.'},
        revealPin: {couldNotReveal: 'We konden je pincode niet tonen. Probeer het opnieuw.'},
        changePin: {didNotChange: 'We hebben je pincode niet gewijzigd. Probeer het opnieuw.'},
        addToWallet: {
            failedHeader: 'Kaart kon niet worden toegevoegd',
            failedTitle: 'We konden je kaart niet aan je wallet toevoegen',
            failedSubtitle: 'Er ging iets mis bij het toevoegen van de kaart. Als hij al in je wallet staat, kun je hem daar gebruiken.',
        },
        revealCardDetail: {couldNotReveal: 'We konden je kaartgegevens niet weergeven. Probeer het opnieuw.'},
    },
    validateCodeModal: {
        successfulSignInTitle: Str.dedent(`
            Abracadabra,
            je bent ingelogd!
        `),
        successfulSignInDescription: 'Ga terug naar je oorspronkelijke tabblad om verder te gaan.',
        title: 'Hier is je beveiligingscode',
        description: Str.dedent(`
            Voer de code in op het apparaat
            waar deze oorspronkelijk is aangevraagd
        `),
        doNotShare: Str.dedent(`
            Deel je code met niemand.
            Expensify zal er nooit om vragen!
        `),
        or: ', of',
        signInHere: 'meld je hier gewoon aan',
        expiredCodeTitle: 'Beveiligingscode verlopen',
        expiredCodeDescription: 'Ga terug naar het oorspronkelijke apparaat en vraag een nieuwe code aan',
        successfulNewCodeRequest: 'Code aangevraagd. Controleer je apparaat.',
        tfaRequiredTitle: Str.dedent(`
            Twee-factor-authenticatie vereist
        `),
        tfaRequiredDescription: Str.dedent(`
            Voer de tweestapsverificatiecode in
            op de plek waar je probeert in te loggen.
        `),
        requestOneHere: 'vraag er hier een aan.',
    },
    moneyRequestConfirmationList: {
        paidBy: 'Betaald door',
        whatsItFor: 'Waar is het voor?',
    },
    selectionList: {
        nameEmailOrPhoneNumber: 'Naam, e-mail of telefoonnummer',
        findMember: 'Lid zoeken',
        searchForSomeone: 'Iemand zoeken',
        userSelected: (username: string) => `${username} geselecteerd`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: 'Dien een uitgave in, verwijs je team',
            subtitleText: 'Wil je dat je team Expensify ook gebruikt? Dien gewoon een uitgave bij hen in en wij zorgen voor de rest.',
        },
    },
    videoChatButtonAndMenu: {
        tooltip: 'Plan een gesprek',
    },
    hello: 'Hallo',
    phoneCountryCode: '1',
    welcomeText: {
        getStarted: 'Begin hieronder.',
        anotherLoginPageIsOpen: 'Er is een andere inlogpagina geopend.',
        anotherLoginPageIsOpenExplanation: 'Je hebt de inlogpagina in een apart tabblad geopend. Log daar alsjeblieft in.',
        welcome: 'Welkom!',
        welcomeWithoutExclamation: 'Welkom',
        phrase2: 'Geld spreekt. En nu chatten en betalen op één plek samenkomen, is het ook nog eens eenvoudig.',
        phrase3: 'Je betalingen komen net zo snel bij je aan als jij je punt kunt maken.',
        enterPassword: 'Voer uw wachtwoord in',
        welcomeNewFace: (login: string) => `${login}, het is altijd leuk om een nieuw gezicht hier te zien!`,
        welcomeEnterSecurityCode: (login: string) => `Voer de beveiligingscode in die naar ${login} is gestuurd. Deze zou binnen een minuut of twee moeten aankomen.`,
    },
    login: {
        hero: {
            header: 'Reizen en uitgaven, met de snelheid van chat',
            body: 'Welkom bij de volgende generatie van Expensify, waar je reizen en uitgaven sneller verlopen met behulp van contextuele, realtime chat.',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: 'Ga verder met inloggen via single sign-on:',
        orContinueWithSecurityCode: 'Je kunt ook inloggen met een beveiligingscode',
        useSingleSignOn: 'Single sign-on gebruiken',
        useSecurityCode: 'Beveiligingscode gebruiken',
        launching: 'Opstarten...',
        oneMoment: 'Een moment terwijl we je doorsturen naar het single sign-onportaal van je bedrijf.',
    },
    reportActionCompose: {
        dropToUpload: 'Sleep hier om te uploaden',
        sendAttachment: 'Bijlage verzenden',
        addAttachment: 'Bijlage toevoegen',
        writeSomething: 'Schrijf iets...',
        blockedFromConcierge: 'Communicatie is geblokkeerd',
        fileUploadFailed: 'Upload mislukt. Bestand wordt niet ondersteund.',
        localTime: (user: string, time: string) => `Het is ${time} voor ${user}`,
        edited: '(bewerkt)',
        emoji: 'Emoji',
        collapse: 'Samenvouwen',
        expand: 'Uitklappen',
        askConciergeToUpdate: 'Probeer „Een uitgave bijwerken”…',
        askConciergeToCorrect: 'Probeer “Een uitgave corrigeren”…',
        askConciergeForHelp: 'Vraag Concierge AI om hulp...',
    },
    reportActionContextMenu: {
        copyMessage: 'Bericht kopiëren',
        copied: 'Gekopieerd!',
        copyLink: 'Link kopiëren',
        copyURLToClipboard: 'URL naar klembord kopiëren',
        copyEmailToClipboard: 'E-mailadres kopiëren naar klembord',
        markAsUnread: 'Markeren als ongelezen',
        markAsRead: 'Markeren als gelezen',
        editAction: (action: OnyxInputOrEntry<ReportAction>) => `Bewerken ${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? 'uitgave' : 'reactie'}`,
        deleteAction: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'reactie';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `${type} verwijderen`;
        },
        deleteConfirmation: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'reactie';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Weet je zeker dat je deze ${type} wilt verwijderen?${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? ' Alle uitgaven in dit rapport krijgen de status Niet gerapporteerd.' : ''}`;
        },
        onlyVisible: 'Alleen zichtbaar voor',
        explain: 'Uitleg',
        explainMessage: 'Leg dit alstublieft aan mij uit.',
        replyInThread: 'Reageren in thread',
        joinThread: 'Deelnemen aan gesprek',
        leaveThread: 'Conversatie verlaten',
        copyOnyxData: 'Onyx-gegevens kopiëren',
        viewAgentZeroTrace: 'AgentZero-trace weergeven',
        flagAsOffensive: 'Markeren als aanstootgevend',
        menu: 'Menu',
    },
    emojiReactions: {
        addReactionTooltip: 'Reactie toevoegen',
        reactedWith: 'reageerde met',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName: string, reportDetailsLink: string) =>
            `Je hebt het feest in <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong> gemist, er is hier niets te zien.`,
        beginningOfChatHistoryDomainRoom: (domainRoom: string) =>
            `Deze chat is met alle Expensify-leden op het domein <strong>${domainRoom}</strong>. Gebruik het om met collega’s te chatten, tips te delen en vragen te stellen.`,
        beginningOfChatHistoryAdminRoom: (workspaceName: string) =>
            `Deze chat is met de beheerder van <strong>${workspaceName}</strong>. Gebruik deze chat om te praten over de instellingen van de werkruimte en meer.`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName: string) => `Deze chat is met iedereen in <strong>${workspaceName}</strong>. Gebruik hem voor de belangrijkste aankondigingen.`,
        beginningOfChatHistoryUserRoom: (reportName: string, reportDetailsLink: string) =>
            `Deze chatruimte is voor alles wat met <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong> te maken heeft.`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer: string, invoiceReceiver: string) =>
            `Deze chat is voor facturen tussen <strong>${invoicePayer}</strong> en <strong>${invoiceReceiver}</strong>. Gebruik de +-knop om een factuur te sturen.`,
        beginningOfChatHistory: (users: string) => `Deze chat is met ${users}.`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName: string, submitterDisplayName: string) =>
            `Dit is waar <strong>${submitterDisplayName}</strong> declaraties indient bij <strong>${workspaceName}</strong>. Gebruik gewoon de +-knop.`,
        beginningOfChatHistoryPolicyExpenseChatTrack: 'Hier houd je je uitgaven bij',
        beginningOfChatHistorySelfDM: 'Dit is je persoonlijke ruimte. Gebruik het voor notities, taken, concepten en herinneringen.',
        beginningOfChatHistorySystemDM: 'Welkom! Laten we je instellen.',
        chatWithAccountManager: 'Chat hier met je accountmanager',
        askMeAnything: 'Vraag me alles!',
        sayHello: 'Zeg hallo!',
        yourSpace: 'Jouw ruimte',
        welcomeToRoom: (roomName: string) => `Welkom bij ${roomName}!`,
        usePlusButton: (additionalText: string) => `Gebruik de +-knop om een uitgave te ${additionalText}.`,
        askConcierge: 'Concierge kan vragen beantwoorden, uitgaven bijwerken en meer.',
        conciergeSupport: 'Jouw persoonlijke AI-agent',
        create: 'maken',
        iouTypes: {
            pay: 'betalen',
            split: 'splitsen',
            submit: 'indienen',
            track: 'bijhouden',
            invoice: 'factuur',
        },
    },
    adminOnlyCanPost: 'Alleen beheerders kunnen berichten sturen in deze ruimte.',
    readOnlyConversation: 'Deze conversatie is alleen-lezen.',
    reportAction: {
        asCopilot: 'als copiloot voor',
        assistedBy: (agentName: string) => `bijgestaan door ${agentName}`,
        humanSupportAgent: 'een menselijke medewerker',
        harvestCreatedExpenseReport: (reportUrl: string, reportName: string) =>
            `heeft dit rapport gemaakt om alle uitgaven van <a href="${reportUrl}">${reportName}</a> te bewaren die niet konden worden ingediend op de door jou gekozen frequentie`,
        createdReportForUnapprovedTransactions: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `heeft dit rapport gemaakt voor alle vastgehouden uitgaven uit verwijderd rapport nr. ${reportID}`
                : `heeft dit rapport gemaakt voor alle vastgehouden uitgaven van <a href="${reportUrl}">${reportName}</a>`,
        createdReportForPartialApproval: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `heeft dit rapport gemaakt voor de nog te beoordelen uitgaven uit verwijderd rapport nr. ${reportID}`
                : `heeft dit rapport gemaakt voor de nog te beoordelen uitgaven van <a href="${reportUrl}">${reportName}</a>`,
    },
    mentionSuggestions: {
        hereAlternateText: 'Laat iedereen in dit gesprek een melding krijgen',
    },
    newMessages: 'Nieuwe berichten',
    latestMessages: 'Nieuwste berichten',
    youHaveBeenBanned: 'Opmerking: je bent verbannen uit de chat in dit kanaal.',
    reportTypingIndicator: {
        isTyping: 'is aan het typen...',
        areTyping: 'zijn aan het typen...',
        multipleMembers: 'Meerdere leden',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: 'Deze chatruimte is gearchiveerd.',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}: {displayName: string}) => `Deze chat is niet meer actief omdat ${displayName} de account heeft gesloten.`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}: {displayName: string; oldDisplayName: string}) =>
            `Deze chat is niet langer actief omdat ${oldDisplayName} zijn of haar account heeft samengevoegd met ${displayName}.`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}: {displayName: string; policyName: string; shouldUseYou?: boolean}) =>
            shouldUseYou
                ? `Deze chat is niet meer actief omdat <strong>je</strong> geen lid meer bent van de ${policyName}-werkruimte.`
                : `Deze chat is niet meer actief omdat ${displayName} geen lid meer is van de ${policyName}-werkruimte.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}: {policyName: string}) => `Deze chat is niet langer actief omdat ${policyName} geen actief werkruimte meer is.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}: {policyName: string}) => `Deze chat is niet langer actief omdat ${policyName} een gearchiveerde werkruimte is.`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}: {policyName: string}) =>
            `Deze chat is niet langer actief omdat ${policyName} geen actief werkruimte meer is.`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: 'Deze boeking is gearchiveerd.',
    },
    writeCapabilityPage: {
        label: 'Wie kan plaatsen',
        writeCapability: {
            all: 'Alle leden',
            admins: 'Alleen beheerders',
        },
    },
    supportalSwitcher: {
        title: 'Supportal naar een ander account',
        navigationLabel: 'Supportal',
        emailLabel: 'E-mailadres',
        reasonLabel: 'Reden voor ondersteuning-login',
        reasonHint: 'Geen recente tickets gevonden voor dit account.',
        login: 'Inloggen',
    },
    sidebarScreen: {
        buttonFind: 'Zoek iets...',
        buttonMySettings: 'Mijn instellingen',
        fabNewChat: 'Chat starten',
        fabScanReceiptExplained: 'Bon scannen',
        chatPinned: 'Chat vastgezet',
        draftedMessage: 'Conceptbericht',
        listOfChatMessages: 'Lijst met chatberichten',
        listOfChats: 'Lijst met chats',
        saveTheWorld: 'Red de wereld',
        tooltip: 'Begin hier!',
    },
    homePage: {
        toDos: 'To-do’s',
        timeSensitiveSection: {
            title: 'Tijdgevoelig',
            addShippingAddress: {title: 'We hebben je verzendadres nodig', subtitle: 'Geef een adres op om je Expensify Kaart te ontvangen.', cta: 'Toevoegen'},
            addPaymentCard: {title: 'Voeg een betaalkaart toe om Expensify te blijven gebruiken', subtitle: 'Account > Abonnement', cta: 'Toevoegen'},
            addBankAccount: {title: 'Voeg een bankrekening toe om je terugbetaling te ontvangen'},
            addDepositAccount: {title: 'Voeg een bankrekening toe om betalingen te ontvangen'},
            activateCard: {title: 'Activeer je Expensify Kaart', subtitle: 'Valideer je kaart en begin met uitgeven.', cta: 'Activeren'},
            confirmDigitalWalletAddition: {
                subtitle: 'Expensify Kaart',
            },
            reviewCardFraud: {
                title: 'Controleer mogelijk misbruik van je Expensify Kaart',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `Controleer ${amount} aan mogelijke fraude bij ${merchant}`,
                subtitle: 'Expensify Kaart',
                cta: 'Beoordelen',
            },
            ctaFix: 'Repareren',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `Verbinding bedrijfskaart ${feedName} herstellen` : 'Verbinding van bedrijfskaart repareren'),
                defaultSubtitle: 'Werkruimte',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Bedrijfspassen`,
            },
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `Verbinding met ${integrationName} repareren`,
                defaultSubtitle: 'Werkruimte',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Boekhouding`,
            },
            fixPersonalCardConnection: {
                title: ({cardName}: {cardName?: string}) => (cardName ? `Verbinding van persoonlijke kaart ${cardName} herstellen` : 'Verbinding persoonlijke kaart herstellen'),
                subtitle: 'Portemonnee',
            },
            addHomeAddress: {title: 'Voeg je thuisadres toe voor afstandsregistratie', subtitle: 'Account', cta: 'Toevoegen'},
            fixFailedBilling: {title: 'We konden je kaart in ons bestand niet belasten', subtitle: 'Abonnement'},
            unlockBankAccount: {
                workspaceTitle: 'Je zakelijke bankrekening is geblokkeerd',
                personalTitle: 'Je bankrekening is vergrendeld',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: 'Portemonnee',
            },
            addVirtualCardPersonalDetails: {title: 'Voeg je gegevens toe om je Expensify Kaart te bekijken en te gebruiken.', subtitle: 'Expensify Kaart', cta: 'Toevoegen'},
            enterSignerInfo: {title: 'Ondertekenaargegevens vereist', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Bankrekening ${bankAccountLastFour}`},
            payOverdueInvoice: {
                cta: 'Beoordelen',
                dueSoonTitle: ({date}: {date: string}) => `Betaal je factuur vóór ${date} om onderbreking van de service te voorkomen`,
                overdueTitle: 'Je betaling is achterstallig, betaal alsjeblieft je factuur.',
            },
            renewSubscription: {
                title: 'Schakel automatische verlenging in om je huidige prijs te behouden',
                subtitle: ({date}: {date: string}) => `Abonnement eindigt op ${date}`,
                cta: 'Beheren',
            },
            emailDeliveryFailure: {title: 'We kunnen je geen e-mailmeldingen sturen', subtitle: 'Account'},
            upgradeNetSuiteConnection: {title: 'Upgrade je NetSuite-verbinding'},
            verifyWiseBankAccount: {
                title: 'Bankrekening verifiëren',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Bankrekening eindigend op ${bankAccountLastFour}`,
                directDebitTitle: 'Automatische incasso autoriseren',
            },
        },
        forYouSection: {
            submit: ({count}: {count: number}) => ({
                one: 'Verzend 1 rapport',
                other: `Verzend ${count} rapporten`,
            }),
            approve: ({count}: {count: number}) => ({
                one: 'Keur 1 rapport goed',
                other: `Keur ${count} rapporten goed`,
            }),
            pay: ({count}: {count: number}) => ({
                one: 'Betaal 1 rapport',
                other: `Betaal ${count} rapporten`,
            }),
            export: ({count}: {count: number}) => ({
                one: 'Exporteer 1 rapport',
                other: `Exporteer ${count} rapporten`,
            }),
            begin: 'Begin',
            emptyStateMessages: {
                thumbsUpStarsTitle: 'Je bent klaar!',
                thumbsUpStarsDescription: 'Duim omhoog voor jou, houd je klaar voor meer taken.',
                smallRocketTitle: 'Helemaal bij',
                smallRocketDescription: 'Aankomende taken verschijnen hier.',
                cowboyHatTitle: 'Je bent klaar!',
                cowboyHatDescription: 'Alle taken zijn geregeld, houd de volgende in de gaten.',
                trophy1Title: 'Niets om weer te geven',
                trophy1Description: "Je hebt het gedaan! Houd de volgende to-do's in de gaten.",
                palmTreeTitle: 'Helemaal bij',
                palmTreeDescription: 'Tijd om te ontspannen, maar houd je klaar voor toekomstige taken.',
                fishbowlBlueTitle: 'Je bent klaar!',
                fishbowlBlueDescription: 'Toekomstige taken verschijnen hier.',
                targetTitle: 'Helemaal bij',
                targetDescription: 'Goed bezig, je blijft op koers. Kom terug voor meer taken!',
                chairTitle: 'Niets om weer te geven',
                chairDescription: "Ga maar ontspannen, we zetten aankomende to-do's hier neer.",
                broomTitle: 'Je bent klaar!',
                broomDescription: "Taken zijn afgerond, maar houd je klaar voor meer to-do's.",
                houseTitle: 'Helemaal bij',
                houseDescription: "Dit is je thuisbasis voor aankomende to-do's.",
                conciergeBotTitle: 'Niets om weer te geven',
                conciergeBotDescription: 'Biep boep biep boep, kom terug voor meer taken!',
                checkboxTextTitle: 'Helemaal bij',
                checkboxTextDescription: 'Vink hier je komende taken af.',
                flashTitle: 'Je bent klaar!',
                flashDescription: 'We laten je toekomstige taken hier zien.',
                sunglassesTitle: 'Niets om weer te geven',
                sunglassesDescription: 'Tijd om te relaxen, maar houd je klaar voor wat er komt!',
                f1FlagsTitle: 'Helemaal bij',
                f1FlagsDescription: "Je hebt alle openstaande to-do's afgerond.",
            },
            reviewExpenses: ({count}: {count: number}) => ({
                one: 'Beoordeel 1 uitgave',
                other: `Beoordeel ${count} uitgaven`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: 'Beoordeel 1 domeinbeheerdersverzoek',
                other: `Beoordeel ${count} domeinbeheerdersverzoeken`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: '1 verzoek tot samenvoegen van accounts goedkeuren',
                other: `Keur ${count} verzoeken tot samenvoegen van accounts goed`,
            }),
            reportSubmitted: 'Declaratie ingediend',
            reportApproved: 'Rapport goedgekeurd',
            reportPaid: 'Rapport betaald',
            reportExported: 'Rapport geëxporteerd',
            allDone: 'Helemaal klaar!',
            allReportsSubmitted: "Je hebt al je indien-to-do's afgerond. Goed gedaan.",
            allReportsApproved: "Je hebt al je goedkeurings-to-do's afgerond. Goed gedaan.",
            allReportsPaid: "Je hebt al je betalings-to-do's afgerond. Goed gedaan.",
            allReportsExported: "Je hebt al je export-to-do's afgerond. Goed gedaan.",
            reportMarkedAsDone: 'Rapport als voltooid gemarkeerd',
            allReportsMarkedAsDone: 'Je hebt al je rapporten als voltooid gemarkeerd, goed bezig.',
        },
        upcomingTravel: 'Aankomende reizen',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `Vlucht naar ${destination}`,
            trainTo: ({destination}: {destination: string}) => `Trein naar ${destination}`,
            hotelIn: ({destination}: {destination: string}) => `Hotel in ${destination}`,
            carRentalIn: ({destination}: {destination: string}) => `Autoverhuur in ${destination}`,
            inOneWeek: 'Over 1 week',
            inDays: () => ({one: 'Over 1 dag', other: (count: number) => `Over ${count} dagen`}),
            today: 'Vandaag',
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: `Proefperiode: nog 1 dag!`,
                other: `Proefperiode: nog ${count} dagen!`,
            }),
            offer50Body: 'Krijg 50% korting op je eerste jaar',
            offer25Body: 'Krijg 25% korting op je eerste jaar',
            addCardBody: 'Betaalpas toevoegen',
            ctaClaim: 'Declareren',
            ctaAdd: 'Kaart toevoegen',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `Resterende tijd: ${formattedTime}`,
            timeRemainingDays: () => ({
                one: 'Resterende tijd: 1 dag',
                other: (pluralCount: number) => `Resterende tijd: ${pluralCount} dagen`,
            }),
        },
        gettingStartedSection: {
            title: 'Aan de slag',
            createWorkspace: 'Maak een werkruimte',
            connectAccounting: ({integrationName}: {integrationName: string}) => `Verbind met ${integrationName}`,
            connectAccountingDefault: 'Verbind met boekhouding',
            customizeCategories: 'Boekhoudcategorieën aanpassen',
            linkCompanyCards: 'Bedrijfspassen koppelen',
            issueExpensifyCards: 'Expensify-kaarten uitgeven',
            issueExpensifyCardsSubtitle: 'Pas controles aan en stroomlijn uitgaven',
            setupRules: 'Uitgavenregels instellen',
            inviteAccountant: 'Nodig je accountant uit',
            customizeSpendCategories: 'Uitgaven­categorieën aanpassen',
            customizeSpendCategoriesSubText: 'Orden en classificeer uitgaven',
            customizeExpenseCategories: 'Pas je uitgavencategorieën aan',
            customizeExpenseCategoriesSubText: 'Voeg de categorieën van je bedrijf toe om je uitgaven te coderen',
            linkPersonalCard: 'Koppel persoonlijke kaart',
            linkPersonalCardSubText: 'Importeer uitgaven automatisch',
            configureApprovals: 'Goedkeuringsworkflow instellen',
            begin: 'Begin',
            done: 'Klaar',
            createWorkspaceSubText: 'Werkruimte klaar voor configuratie',
            connectAccountingSubText: 'Synchroniseer je rekeningschema en meer',
            customizeCategoriesSubText: 'Voeg je grootboekschema toe',
            inviteAccountantSubText: 'Versnel de maandafsluiting',
            linkCompanyCardsSubText: 'Importeer uitgaven automatisch',
            setupRulesSubText: 'Vereis bonnen, markeer hoge uitgaven en meer',
            needHelp: 'Hulp nodig?',
            talkToConcierge: 'Praat met Concierge',
            talkToAccountExecutive: 'Praat met je accountmanager',
            forGuidedSetup: 'voor begeleide installatie.',
            configureApprovalsSubText: 'Definieer rapportgoedkeuringen',
            setupTravel: 'Reizen instellen',
            setupTravelSubText: 'Reisspecifieke regels instellen',
            addFirstReceipt: 'Voeg je eerste bon toe',
            addFirstReceiptSubText: 'Scan of voer handmatig een bon in',
            addName: 'Voeg je naam toe',
            addNameSubText: 'Help je teamgenoten je in Expensify te herkennen.',
            downloadApp: 'Download de app',
            downloadAppSubText: 'Scan bonnetjes, dien uitgaven in en keur rapporten goed, waar je ook bent.',
        },
        yourSpend: {
            title: 'Je uitgaven',
            awaitingApproval: 'In afwachting van goedkeuring',
            repaidLast30Days: 'Terugbetaald afgelopen 30 dagen',
        },
        seeMore: ({count}: {count: number}) => `Bekijk nog ${count}`,
        recentlyAddedSection: {
            title: 'Recent toegevoegd',
            viewAll: 'Alle uitgaven bekijken',
            emptyStateTitle: 'Geen recente uitgaven',
            emptyStateMessage: 'Maak er een aan of sleep hier een bonnetje naartoe',
        },
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `Goedemorgen, ${name}.` : 'Goedemorgen.'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `Goedemiddag, ${name}.` : 'Goedemiddag.'),
            goodEvening: ({name}: {name?: string}) => (name ? `Goedenavond, ${name}.` : 'Goedenavond.'),
            inputPlaceholder: 'Vraag Concierge om je uitgaven te analyseren of om hulp te krijgen',
            inputPlaceholderMobile: 'Stel Concierge alles gerust een vraag',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount: string) => `${amount} per onkostendeclaratie`,
            flaggedExpenses: ({formattedCount}) => ({one: `Bij ${formattedCount} uitgave`, other: `Bij ${formattedCount} uitgaven`}),
            violationCount: ({formattedCount}) => ({one: `${formattedCount} overtreding`, other: `${formattedCount} overtredingen`}),
            timeToSubmit: (time) => `${time} tot indiening`,
            timeToApprove: (time) => `${time} tot goedkeuring`,
            timeToPay: (time) => `${time} tot betaling`,
            vsPreviousPeriod: (change) => `${change} ten opzichte van de vorige periode`,
        },
        tagLevel: (level: string) => `Tagniveau ${level}`,
        tagLevelLabel: 'Tagniveau',
        parent: 'Ouder',
        shareOfTotal: 'Aandeel van totaal (%)',
        viewOnSpend: 'Bekijken in Uitgaven',
        emptyState: {title: 'Niets om weer te geven', subtitle: 'Probeer je criteria hierboven aan te passen'},
        noExpensesState: {title: 'Zie waar je geld naartoe gaat', subtitle: 'Zodra je uitgaven hebt, zie je bestedingspatronen, topverkopers en meer.'},
        compare: {
            label: 'Vergelijken',
            previousPeriod: 'Vorige periode',
            average: 'Gemiddeld',
            dayLabel: (day?: number) => (day === undefined ? 'Dag' : `Dag ${day}`),
            weekLabel: (week?: number) => (week === undefined ? 'Week' : `Week ${week}`),
            monthLabel: (month?: number) => (month === undefined ? 'Maand' : `Maand ${month}`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? 'Kwartaal' : `Kwartaal ${quarter}`),
            yearLabel: (year?: number) => (year === undefined ? 'Jaar' : `Jaar ${year}`),
            increase: (percentage: string) => `Gestegen met ${percentage}`,
            decrease: (percentage: string) => `Gedaald met ${percentage}`,
            dailyAverage: 'Dagelijks gemiddelde',
            weeklyAverage: 'Wekelijks gemiddelde',
            monthlyAverage: 'Maandelijks gemiddelde',
            quarterlyAverage: 'Driemaandelijks gemiddelde',
            yearlyAverage: 'Jaarlijks gemiddelde',
            allSpenderAverage: 'Gemiddelde per uitgave',
            allMerchantAverage: 'Gemiddelde voor alle handelaren',
            allCategoryAverage: 'Gemiddelde voor alle categorieën',
            tagAverage: 'Labelgemiddelde',
            averageValue: (amount: string) => `${amount} gem.`,
            allViolationAverage: 'Gemiddelde over alle overtredingen',
            noChange: 'Geen wijziging',
            percentChange: '% wijziging',
            allApproverAverage: 'Gemiddelde van alle fiatteurs',
            allPayerAverage: 'Gemiddelde voor alle betalers',
            allStageAverage: 'Gemiddelde over alle fasen',
            dailyAverageValue: (amount: string) => `${amount} dagelijkse gem.`,
            weeklyAverageValue: (amount: string) => `${amount} wekelijks gem.`,
            monthlyAverageValue: (amount: string) => `${amount} maandelijks gem.`,
            quarterlyAverageValue: (amount: string) => `${amount} kwartaalgemiddelde`,
            yearlyAverageValue: (amount: string) => `${amount} gemiddeld per jaar`,
            versusPreviousPeriod: (date: string) => `${date} vs vorige periode`,
            versusAverage: (date: string) => `${date} vs gemiddelde`,
        },
        compliance: 'Naleving',
        runningTotal: 'Doorlopend totaal',
        futureExpensesNotShown: (amount: string) => `Niet weergegeven: ${amount} aan toekomstige uitgaven.`,
        violationsTrackedFrom: (date: string) => `Overtredingen worden bijgehouden vanaf ${date}.`,
        upsellState: {
            title: 'Upgrade naar Control voor meer inzichten',
            subtitle: 'Volg trends in naleving van onkostenbeleid en markeer herhaalde overtreders.',
            button: 'Upgraden naar Control',
        },
        explain: 'Uitleg',
        explainChartPrompt: (chartTitle: string) => `Leg de gegevens in ${chartTitle} uit.`,
        violationsOverTime: 'Overtredingen in de loop van de tijd',
        topViolations: 'Belangrijkste overtredingen',
        violationsBySubmitter: 'Overtredingen door indiener',
        violationsByApprover: 'Overtredingen door fiatteur',
        viewDetails: 'Bekijk details',
        viewAll: 'Alles bekijken',
        topExpenses: 'Belangrijkste uitgaven',
        efficiency: 'Efficiëntie',
        workflowEfficiency: 'Workflow-efficiëntie',
        averageProcessingTime: 'Gemiddelde verwerkingstijd',
        longestToSubmit: 'Langste om in te dienen',
        slowestToApprove: 'Traagst om goed te keuren',
        mostTimeToPay: 'Meeste tijd om te betalen',
        share: 'Aandeel',
        averageDays: 'Gemiddeld aantal dagen',
        summary: {
            shareOfDay: (percentage: string) => `${percentage} van de uitgaven van de dag`,
            shareOfWeek: (percentage: string) => `${percentage} van de uitgaven van de week`,
            shareOfMonth: (percentage: string) => `${percentage} van de uitgaven van de maand`,
            shareOfQuarter: (percentage: string) => `${percentage} van de uitgaven van het kwartaal`,
            shareOfYear: (percentage: string) => `${percentage} van de uitgaven van het jaar`,
            averageDay: 'Gemiddelde dag',
            averageWeek: 'Gemiddelde week',
            averageMonth: 'Gemiddelde maand',
            averageQuarter: 'Gemiddeld kwartaal',
            inLine: 'In lijn',
            withAverage: 'met het gemiddelde',
            aboveAverage: 'boven het gemiddelde',
            belowAverage: 'onder het gemiddelde',
            farAbove: 'Ver boven',
            farBelow: 'Ver onder',
            average: 'het gemiddelde',
            flaggedExpenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
                one: (count: number) => `${formattedCount ?? count} gemarkeerde uitgave`,
                other: (count: number) => `${formattedCount ?? count} gemarkeerde uitgaven`,
            }),
            violationRate: (percentage: string) => `${percentage} overtredingspercentage`,
        },
        generatingAIInsights: 'AI-inzichten genereren...',
        generatingAIInsightsSubtitle: 'Dit duurt niet langer dan een minuut',
        readingChart: (chartTitle: string) => `${chartTitle} wordt geladen`,
        comparingWithYourAverage: 'Vergelijken met je gemiddelde',
        lookingForAnythingUnusual: 'Op zoek naar iets ongewoons',
        writingYourInsights: 'Je inzichten opschrijven',
        violationStage: {
            label: 'Overtredingen van',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: 'Indieners',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: 'Fiatteurs',
            chartTitle: (title: string, stage: string) => `${title} (${stage})`,
        },
        explainChart: (chartTitle: string) => `${chartTitle} uitleggen`,
        moreForChart: (chartTitle: string) => `Meer opties voor ${chartTitle}`,
        recentHistory: {
            title: 'Recente geschiedenis',
            dayAverageFor: (count: number, item: string) => `${count}-daags gemiddelde voor ${item}`,
            weekAverageFor: (count: number, item: string) => `Gemiddelde over ${count} weken voor ${item}`,
            monthAverageFor: (count: number, item: string) => `Gemiddelde over ${count} maanden voor ${item}`,
            quarterAverageFor: (count: number, item: string) => `${count}-kwartaalgemiddelde voor ${item}`,
        },
        flaggedExpenses: 'Gemarkeerde uitgaven',
        noFlaggedExpensesInRange: 'Geen gemarkeerde uitgaven in dit bereik',
        editRule: 'Regel bewerken',
        biggestChanges: 'Grootste veranderingen',
        noSpenderData: 'Geen gegevens over betalers voor deze periode.',
        chartEmptyState: {
            noExpenses: 'Geen uitgaven',
            noTaggedExpenses: 'Geen gelabelde uitgaven',
            noSubmittedReports: 'Geen ingediende rapporten',
            noApprovedReports: 'Geen goedgekeurde rapporten',
            noPaidReports: 'Geen betaalde rapporten',
            noViolations: 'Geen overtredingen',
            noApprovedViolations: 'Geen goedgekeurde overtredingen',
            tryDifferentDateOrWorkspace: 'Probeer een andere datum of werkruimte.',
            tryDifferentDate: 'Probeer een andere datum.',
            noExpensesBrokeRule: 'Geen enkele uitgave heeft een regel overtreden.',
            noApprovedExpensesBrokeRule: 'Niemand heeft onkosten goedgekeurd die een regel overtraden.',
        },
        exclude: {
            title: 'Uitsluiten',
            titleWithCount: (count: number) => `Uitsluiten (${count})`,
            subtitle: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Kies uitgaven om uit te sluiten. Totalen op andere grafieken veranderen niet.',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Kies handelaren om uit te sluiten. Totalen op andere grafieken veranderen niet.',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Kies categorieën om uit te sluiten. Totalen op andere grafieken veranderen niet.',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Kies labels om uit te sluiten. Totalen op andere grafieken veranderen niet.',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Kies indieners om uit te sluiten. Totalen op andere grafieken veranderen niet.',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Kies goedkeurders om uit te sluiten. Totalen op andere grafieken veranderen niet.',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Kies betalers om uit te sluiten. Totalen op andere grafieken veranderen niet.',
            },
            excluding: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: ({count}: {count: number}) => ({one: '1 gebruiker uitgesloten', other: `${count} gebruikers uitgesloten`}),
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: ({count}: {count: number}) => ({one: '1 handelaar uitgesloten', other: `${count} handelaren uitgesloten`}),
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: ({count}: {count: number}) => ({one: '1 categorie uitgesloten', other: `${count} categorieën uitgesloten`}),
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: ({count}: {count: number}) => ({one: '1 label uitgesloten', other: `${count} labels uitgesloten`}),
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: ({count}: {count: number}) => ({one: '1 indiener uitgesloten', other: `${count} indieners uitgesloten`}),
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: ({count}: {count: number}) => ({one: '1 fiatteur uitgesloten', other: `${count} fiatteurs uitgesloten`}),
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: ({count}: {count: number}) => ({one: '1 betaler uitgesloten', other: `${count} betalers uitgesloten`}),
            },
            allExcluded: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Alle gebruikers zijn uitgesloten',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Alle handelaren zijn uitgesloten',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Alle categorieën zijn uitgesloten',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Alle labels zijn uitgesloten',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Alle indieners zijn uitgesloten',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Alle fiatteurs zijn uitgesloten',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Alle betalers zijn uitgesloten',
            },
            removeAnExclusion: 'Verwijder een uitsluiting om ze hier te zien.',
            editExclusions: 'Uitsluitingen bewerken',
        },
        handledBy: {
            title: 'Wie doet het werk',
            stageLabel: 'Fase',
            stage: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Goedkeuren',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Indienen',
            },
            sourceColumn: 'Bron',
            averageTimeColumn: 'Gemiddelde tijd',
            averageHoursColumn: 'Gemiddeld aantal uren',
            source: {
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.PEOPLE]: 'Leden',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT]: 'AI-agent',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.RULES]: 'Regels',
            },
            agentSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Stel een aangepaste agent in om rapporten binnen enkele minuten in plaats van dagen goed te keuren.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Stel een aangepaste agent in om rapporten in te dienen zodra ze klaar zijn.',
            },
            ruleSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Maak regels om je goedkeuringsworkflow automatisch te stroomlijnen.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Maak regels om je indieningsworkflow automatisch te stroomlijnen.',
            },
            setUp: 'Instellen',
            create: 'Aanmaken',
            lessThanHours: (formattedHours: string) => `<${formattedHours} uur`,
        },
    },
    allSettingsScreen: {
        subscription: 'Abonnement',
        domains: 'Domeinen',
    },
    tabSelector: {
        chat: 'Chat',
        room: 'Ruimte',
        distance: 'Afstand',
        manual: 'Handleiding',
        scan: 'Scannen',
        map: 'Kaart',
        gps: 'GPS',
        odometer: 'Kilometerstand',
    },
    spreadsheet: {
        upload: 'Een spreadsheet uploaden',
        import: 'Spreadsheet importeren',
        dragAndDrop: '<muted-link>Sleep je spreadsheet hierheen of kies hieronder een bestand. Ondersteunde indelingen: .csv, .txt, .xls en .xlsx.</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>Sleep je spreadsheet hierheen of kies hieronder een bestand. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Meer informatie</a> over ondersteunde bestandsindelingen.</muted-link>`,
        chooseSpreadsheet: '<muted-link>Selecteer een spreadsheetbestand om te importeren. Ondersteunde formaten: .csv, .txt, .xls en .xlsx.</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>Selecteer een spreadsheetbestand om te importeren. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Meer informatie</a> over ondersteunde bestandsindelingen.</muted-link>`,
        dragAndDropTransactions:
            '<muted-link>Sleep je spreadsheet of bankafschrift hierheen of kies hieronder een bestand. Ondersteunde indelingen: .csv, .txt, .xls, .xlsx, .ofx en .qfx.</muted-link>',
        chooseSpreadsheetTransactions:
            '<muted-link>Selecteer een spreadsheet- of bankafschriftbestand om te importeren. Ondersteunde formaten: .csv, .txt, .xls, .xlsx, .ofx en .qfx.</muted-link>',
        fileContainsHeader: 'Bestand bevat kolomkoppen',
        column: (name: string) => `Kolom ${name}`,
        fieldNotMapped: (fieldName: string) => `Oeps! Een vereist veld ("${fieldName}") is niet toegewezen. Controleer het en probeer het opnieuw.`,
        singleFieldMultipleColumns: (fieldName: string) => `Oeps! Je hebt één veld (‘${fieldName}’) aan meerdere kolommen gekoppeld. Controleer dit en probeer het opnieuw.`,
        emptyMappedField: (fieldName: string) => `Oeps! Het veld („${fieldName}”) bevat een of meer lege waarden. Controleer het en probeer het opnieuw.`,
        invalidApprovalLimit: 'Goedkeuringslimieten moeten geldige bedragen in de valuta van de werkruimte zijn.',
        invalidOverAmount: 'Bovenstaande bedragen moeten geldige bedragen zijn in de valuta van de werkruimte.',
        approverColumn: (position: number) => `Fiatteur ${position}`,
        approverApprovalTypeColumn: (position: number) => `Goedkeurder ${position} type goedkeuring`,
        approverLimitColumn: (position: number) => `Fiatteur ${position} boven bedrag`,
        approversOutOfOrder: (rowNumber: number) => `Oeps! Rij ${rowNumber} mist een fiatteur. Geef de fiatteurs op in volgorde, beginnend met Fiatteur 1, en probeer het opnieuw.`,
        approverRepeated: (rowNumber: number) => `Oeps! Rij ${rowNumber} bevat dezelfde fiatteur meer dan één keer. Controleer het en probeer het opnieuw.`,
        invalidApprovalType: (rowNumber: number) => `Oeps! Rij ${rowNumber} heeft een goedkeuringstype dat niet “Always” of “Over limit” is. Controleer het en probeer het opnieuw.`,
        firstApproverOverLimit: (rowNumber: number) =>
            `Oeps! Rij ${rowNumber} stelt Goedkeurder 1 in op "Over limit", maar elk rapport gaat naar Goedkeurder 1. Controleer dit en probeer het opnieuw.`,
        approvalLimitMismatch: `Er is een mismatch tussen het goedkeurings­type en het overschrijdings­bedrag voor deze fiatteurs. “Over limit”-fiatteurs hebben een overschrijdings­bedrag nodig en “Always”-fiatteurs mogen er geen hebben. Corrigeer dit en probeer het opnieuw. <a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">Meer informatie</a>.`,
        decreasingApprovalLimits: (rowNumber: number) =>
            `Oeps! Rij ${rowNumber} heeft een "Over limit"-goedkeurder met een lagere overlimiet dan de "Over limit"-goedkeurder vlak ervoor. Controleer dit en probeer het opnieuw.`,
        fieldValueTooLong: (fieldName: string, limit: number) =>
            `Oeps! Het veld („${fieldName}”) bevat een of meer waarden die langer zijn dan ${limit} tekens. Controleer het en probeer het opnieuw.`,
        importSuccessfulTitle: 'Import geslaagd',
        importCategoriesNoneAddedOrUpdated: 'Er zijn geen categorieën toegevoegd of bijgewerkt.',
        importCategoriesAdded: ({count}: {count: number}) => ({
            one: '1 categorie is toegevoegd.',
            other: `${count} categorieën zijn toegevoegd.`,
        }),
        importCategoriesUpdated: ({count}: {count: number}) => ({
            one: '1 categorie is bijgewerkt.',
            other: `${count} categorieën zijn bijgewerkt.`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} ${added === 1 ? 'categorie' : 'categorieën'} toegevoegd, ${updated} ${updated === 1 ? 'categorie' : 'categorieën'} bijgewerkt.`,
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 transactie is toegevoegd.',
            other: `${count} transacties zijn toegevoegd.`,
        }),
        importMembersNoneAddedOrUpdated: 'Er zijn geen leden toegevoegd of bijgewerkt.',
        importMembersAdded: ({count}: {count: number}) => ({
            one: '1 lid is toegevoegd.',
            other: `${count} leden zijn toegevoegd.`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: '1 lid is bijgewerkt.',
            other: `${count} leden zijn bijgewerkt.`,
        }),
        importMembersAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} lid${added > 1 ? 's' : ''} toegevoegd, ${updated} lid${updated > 1 ? 's' : ''} bijgewerkt.`,
        importTagsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 tag is toegevoegd.',
            other: `${count} tags zijn toegevoegd.`,
        }),
        importMultiLevelTagsSuccessfulDescription: 'Tags met meerdere niveaus zijn toegevoegd.',
        importPerDiemRatesSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 per diem-tarief is toegevoegd.',
            other: `${count} per diem-tarieven zijn toegevoegd.`,
        }),
        importMerchantRulesSuccessfulDescription: ({count}: {count: number}) => {
            if (count === 0) {
                return 'Er zijn geen handelaarregels toegevoegd, omdat ze allemaal al bestaan.';
            }
            return {
                one: '1 handelaarregel is toegevoegd.',
                other: `${count} handelaarregels zijn toegevoegd.`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: '1 categorie is overgeslagen omdat deze niet bestaat in deze werkruimte.',
            other: `${count} categorieën zijn overgeslagen omdat ze niet bestaan in deze werkruimte.`,
        }),
        importMerchantRulesRequiredColumns:
            'Oeps! Je moet ten minste één kolom "Handelaar is" of "Handelaar bevat" toewijzen, plus ten minste één veld om bij te werken. Controleer het en probeer het opnieuw.',
        importTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 transactie is geïmporteerd.',
            other: `${count} transacties zijn geïmporteerd.`,
        }),
        importStatementSuccessfulDescription: 'Je bankafschrift is geüpload.',
        importFailedTitle: 'Import mislukt',
        importFailedDescription: 'Zorg dat alle velden correct zijn ingevuld en probeer het opnieuw. Neem als het probleem aanhoudt contact op met Concierge.',
        importDescription: 'Kies welke velden je uit je spreadsheet wilt koppelen door op het dropdownmenu naast elke geïmporteerde kolom hieronder te klikken.',
        sizeNotMet: 'Bestandsgrootte moet groter zijn dan 0 bytes',
        invalidFileMessage:
            'Het bestand dat je hebt geüpload is leeg of bevat ongeldige gegevens. Controleer voordat je het opnieuw uploadt of het bestand correct is opgemaakt en alle vereiste informatie bevat.',
        importSpreadsheetLibraryError: 'Laden van spreadsheetmodule mislukt. Controleer je internetverbinding en probeer het opnieuw.',
        importSpreadsheet: 'Spreadsheet importeren',
        importWorkflows: 'Workflows importeren',
        downloadWorkflows: 'Workflows downloaden',
        downloadCSV: 'CSV downloaden',
        importMemberConfirmation: () => ({
            one: `Bevestig hieronder de gegevens voor een nieuw werkruimte‑lid dat wordt toegevoegd als onderdeel van deze upload. Bestaande leden ontvangen geen rolupdates of uitnodigingsberichten.`,
            other: (count: number) =>
                `Bevestig hieronder de gegevens voor de ${count} nieuwe werkruimteleden die als onderdeel van deze upload worden toegevoegd. Bestaande leden ontvangen geen rolupdates of uitnodigingsberichten.`,
        }),
        importCompanyCardTransactionsPendingMessage: 'Nieuwe kaarten en transacties kunnen even duren voordat ze verschijnen, even geduld.',
        importMembersRolePermissionWarning: 'Je hebt geen toestemming om sommige ledensrollen toe te wijzen. Alle betrokken nieuwe leden zijn uitgenodigd als lid.',
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: '1 leverancier is overgeslagen omdat die niet bestaat in deze workspace.',
            other: `${count} leveranciers zijn overgeslagen omdat ze niet bestaan in deze workspace.`,
        }),
    },
    receipt: {
        upload: 'Bon uploaden',
        uploadMultiple: 'Bonnen uploaden',
        desktopSubtitleSingle: `of sleep het hierheenof sleep het hier naartoe`,
        desktopSubtitleMultiple: `of sleep ze hier naartoe`,
        alternativeMethodsTitle: 'Andere manieren om bonnen toe te voegen:',
        alternativeMethodsDownloadApp: ({downloadUrl}: {downloadUrl: string}) => `<label-text><a href="${downloadUrl}">Download de app</a> om te scannen vanaf je telefoon</label-text>`,
        alternativeMethodsForwardReceipts: ({email}: {email: string}) => `<label-text>Stuur bonnetjes door naar <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}: {phoneNumber: string; contactMethodsUrl: string}) =>
            `<label-text><a href="${contactMethodsUrl}">Voeg je nummer toe</a> om bonnetjes te sms’en naar ${phoneNumber}</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}: {phoneNumber: string}) => `<label-text>Stuur bonnen per sms naar ${phoneNumber} (alleen Amerikaanse nummers)</label-text>`,
        takePhoto: 'Maak een foto',
        cameraAccess: 'Cameratoegang is vereist om foto’s van bonnen te maken.',
        deniedCameraAccess: `Er is nog steeds geen cameratoegang verleend, volg alsjeblieft <a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">deze instructies</a>.`,
        cameraErrorTitle: 'Camerafout',
        cameraErrorMessage: 'Er is een fout opgetreden bij het maken van een foto. Probeer het opnieuw.',
        locationAccessTitle: 'Locatietoegang toestaan',
        locationAccessMessage: 'Locatietoegang helpt ons om je tijdzone en valuta overal waar je gaat nauwkeurig te houden.',
        locationErrorTitle: 'Locatietoegang toestaan',
        locationErrorMessage: 'Locatietoegang helpt ons om je tijdzone en valuta overal waar je gaat nauwkeurig te houden.',
        allowLocationFromSetting: `Locatietoegang helpt ons je tijdzone en valuta overal nauwkeurig te houden. Sta locatietoegang toe in de machtigingsinstellingen van je apparaat.`,
        dropTitle: 'Laat het los',
        dropMessage: 'Zet je bestand hier neer',
        flash: 'Flitser',
        flipCamera: 'Camera omdraaien',
        multiScan: 'Multi-scan',
        receiptEnhancements: 'Bonverbeteringen',
        receiptEnhancementsEnabled: 'Bonverbeteringen ingeschakeld',
        processingReceipt: 'Bon verwerken...',
        receiptCaptured: 'Bon vastgelegd',
        autoCaptureHoldStill: 'Stilhouden, bon wordt vastgelegd',
        shutter: 'Foto maken',
        gallery: 'Galerij',
        deleteReceipt: 'Bon verwijderen',
        deleteConfirmation: 'Weet je zeker dat je deze bon wilt verwijderen?',
        addReceipt: 'Bon toevoegen',
        addAdditionalReceipt: 'Voeg extra bon toe',
        scanFailed: 'De bon is niet gescand, omdat er een handelaar, datum of bedrag ontbreekt.',
        crop: 'Bijsnijden',
        addAReceipt: {
            phrase1: 'Voeg een bon toe',
            phrase2: 'of sleep ze hier naartoe',
        },
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `Pagina ${page} van ${pageCount}`,
        addImage: 'Afbeelding toevoegen',
        addPageHint: 'Maak één foto per pagina, op volgorde. Laat bij een lange bon elk deel een beetje overlappen.',
        deleteImage: 'Afbeelding verwijderen',
        deleteImageConfirmation: 'Weet je zeker dat je deze afbeelding wilt verwijderen?',
        translate: 'Vertalen',
        viewOriginal: 'Origineel weergeven',
        translationDisclaimer: 'AI kan fouten maken. Controleer alsjeblieft het origineel nog een keer.',
        translationError: {
            unreadable: 'We konden deze bon niet duidelijk genoeg lezen om hem te vertalen.',
            alreadyInLanguage: 'Deze bon is al in jouw taal.',
            generic: 'We konden deze bon niet vertalen. Probeer het opnieuw.',
        },
        translationCurrency: ({currency}: {currency: string}) => `Valuta: ${currency}`,
        translationTotalWithExpenseAmount: ({total, expenseAmount}: {total: string; expenseAmount: string}) => `${total} (${expenseAmount})`,
    },
    quickAction: {
        scanReceipt: 'Bon scannen',
        recordDistance: 'Afstand bijhouden',
        requestMoney: 'Uitgave aanmaken',
        perDiem: 'Dagvergoeding aanmaken',
        splitBill: 'Uitgave splitsen',
        splitScan: 'Bon splitsen',
        splitDistance: 'Afstand splitsen',
        paySomeone: (name?: string) => `Betaal ${name ?? 'iemand'}`,
        assignTask: 'Taak toewijzen',
        header: 'Snelle actie',
        noLongerHaveReportAccess: 'Je hebt geen toegang meer tot je vorige snelkoppelingsbestemming. Kies hieronder een nieuwe.',
        updateDestination: 'Bestemming bijwerken',
        createReport: 'Rapport maken',
        createTimeExpense: 'Tijdkosten aanmaken',
    },
    iou: {
        homeAddressRequired: {
            title: 'Woonadres is verplicht',
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `Voordat je afstand kunt bijhouden, moet je je huisadres toevoegen aan je privéprofiel. ${workspaceName} gebruikt dit adres voor woon-werk aftrek.`
                    : 'Voordat je afstand kunt bijhouden, moet je je huisadres toevoegen aan je privéprofiel. Deze werkruimte gebruikt dit adres voor woon-werkverkeeraftrek.',
            cta: 'Thuisadres toevoegen',
        },
        expenseAdded: 'Uitgave toegevoegd',
        invoiceSent: 'Factuur verzonden',
        amount: 'Bedrag',
        percent: 'Procent',
        date: 'Datum',
        taxAmount: 'Belastingbedrag',
        taxRate: 'Belastingtarief',
        approve: ({
            formattedAmount,
        }: {
            formattedAmount?: string;
        } = {}) => (formattedAmount ? `€${formattedAmount} goedkeuren` : 'Goedkeuren'),
        approved: 'Goedgekeurd',
        cash: 'Contant',
        card: 'Kaart',
        purchase: 'Aankoop',
        split: 'Splitsen',
        splitExpense: 'Uitgave splitsen',
        splitDates: 'Datums splitsen',
        splitDateRange: (startDate: string, endDate: string, count: number) => `${startDate} tot ${endDate} (${count} dagen)`,
        splitExpenseSubtitle: (amount: string, merchant: string) => `${amount} van ${merchant}`,
        splitByPercentage: 'Verdelen op percentage',
        splitByDate: 'Opsplitsen op datum',
        addSplit: 'Splits toevoegen',
        makeSplitsEven: 'Verdeel bedragen gelijk',
        editSplits: 'Splits bewerken',
        totalAmountGreaterThanOriginal: (amount: string) => `Het totale bedrag is ${amount} hoger dan de oorspronkelijke uitgave.`,
        totalAmountLessThanOriginal: (amount: string) => `Het totale bedrag is ${amount} minder dan de oorspronkelijke uitgave.`,
        splitExpenseZeroAmount: 'Voer een geldig bedrag in voordat je verdergaat.',
        splitExpenseZeroDistance: 'Voer een geldige afstand in voordat je verdergaat.',
        splitExpenseOneMoreSplit: 'Geen splitsingen toegevoegd. Voeg er minimaal één toe om op te slaan.',
        splitExpenseEditTitle: (amount: string, merchant: string) => `${amount} voor ${merchant} bewerken`,
        removeSplit: 'Splits verwijderen',
        splitExpenseCannotBeEditedModalTitle: 'Deze uitgave kan niet worden bewerkt',
        splitExpenseCannotBeEditedModalDescription: 'Goedgekeurde of betaalde onkosten kunnen niet worden bewerkt',
        splitExpenseDistanceErrorModalDescription: 'Los het foutieve afstandstarief op en probeer het opnieuw.',
        splitExpensePerDiemRateErrorModalDescription: 'Los het foutieve daggeldtarief op en probeer het opnieuw.',
        paySomeone: (name?: string) => `Betaal ${name ?? 'iemand'}`,
        expense: 'Declaratie',
        categorize: 'Categoriseren',
        share: 'Delen',
        participants: 'Deelnemers',
        createExpense: 'Uitgave aanmaken',
        trackDistance: 'Afstand bijhouden',
        createExpenses: (expensesNumber: number) => `Maak ${expensesNumber} uitgaven`,
        removeExpense: 'Uitgave verwijderen',
        removeThisExpense: 'Deze uitgave verwijderen',
        removeExpenseConfirmation: 'Weet je zeker dat je deze bon wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.',
        addExpense: 'Uitgave toevoegen',
        createAnExpense: 'Maak een uitgave',
        chooseRecipient: 'Kies ontvanger',
        createExpenseWithAmount: ({amount}: {amount: string}) => `${amount}-uitgave maken`,
        confirmDetails: 'Bevestig details',
        pay: 'Betalen',
        cancelPayment: 'Betaling annuleren',
        cancelPaymentConfirmation: 'Weet je zeker dat je deze betaling wilt annuleren?',
        viewDetails: 'Details bekijken',
        pending: 'In behandeling',
        canceled: 'Geannuleerd',
        posted: 'Gepost',
        deleteReceipt: 'Bon verwijderen',
        findExpense: 'Uitgave zoeken',
        deletedTransaction: (amount: string, merchant: string) => `heeft een uitgave verwijderd (${amount} voor ${merchant})`,
        movedFromReport: (reportName: string) => `heeft een uitgave verplaatst uit ${reportName}`,
        movedFromReportNoName: 'heeft een uitgave verplaatst',
        movedTransactionTo: (reportUrl: string, reportName: string) => `heeft deze uitgave verplaatst naar <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionToAnotherReport: 'heeft deze uitgave naar een ander rapport verplaatst',
        movedTransactionFrom: (reportUrl: string, reportName: string) => `heeft deze uitgave verplaatst van <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionFromAnotherReport: 'heeft deze uitgave van een ander rapport verplaatst',
        mergedReports: ({reportNames}: {reportNames: string}) => ({
            one: `heeft ${reportNames} samengevoegd met dit rapport`,
            other: (count: number) => `heeft ${count} rapporten samengevoegd met dit rapport: ${reportNames}`,
        }),
        unreportedTransaction: (reportUrl: string) => `heeft deze uitgave verplaatst naar je <a href="${reportUrl}">persoonlijke ruimte</a>`,
        movedAction: (shouldHideMovedReportUrl: boolean, movedReportUrl: string, newParentReportUrl: string, toPolicyName: string) => {
            if (shouldHideMovedReportUrl) {
                return `heeft dit rapport verplaatst naar de werkruimte <a href="${newParentReportUrl}">${toPolicyName}</a>`;
            }
            return `heeft dit <a href="${movedReportUrl}">rapport</a> verplaatst naar de workspace <a href="${newParentReportUrl}">${toPolicyName}</a>`;
        },
        pendingMatchWithCreditCard: 'Bon wordt nog gekoppeld aan kaarttransactie',
        pendingMatch: 'Overeenkomst in behandeling',
        pendingMatchWithCreditCardDescription: 'Bon wordt nog gekoppeld aan kaarttransactie. Markeer als contant om te annuleren.',
        markAsCash: 'Markeren als contant',
        confirmApproveReportViolations: {
            title: 'Toch goedkeuren?',
            description: 'Dit rapport bevat beleidsinbreuken. Weet je zeker dat je het wilt goedkeuren zonder wijzigingen aan te brengen?',
        },
        confirmSubmitReportViolations: {
            title: 'Rapport verzenden?',
            description: 'Dit rapport heeft beleidsschendingen. Weet u zeker dat u het wilt verzenden zonder wijzigingen aan te brengen?',
            titleMarkAsDone: 'Markeren als voltooid?',
            descriptionMarkAsDone: 'Dit rapport heeft beleidsschendingen. Weet u zeker dat u het wilt markeren als voltooid zonder wijzigingen aan te brengen?',
            rejectedExpense: 'Afgewezen uitgave niet als opgelost gemarkeerd',
            reportRejected: 'Rapport eerder afgewezen',
            pendingCardMatch: 'Uitgave wacht op mogelijke koppeling met een kaarttransactie',
        },
        routePending: 'Routeren in behandeling...',
        automaticallyEnterExpenseDetails: 'Concierge vult de gegevens voor je in.',
        receiptScanning: () => ({
            one: 'Bon wordt gescand...',
            other: 'Bonnetjes scannen...',
        }),
        scanMultipleReceipts: 'Meerdere bonnen scannen',
        scanMultipleReceiptsDescription: 'Maak in één keer foto’s van al je bonnen en bevestig daarna zelf de details, of laat ons dat voor je doen.',
        receiptScanInProgress: 'Bon-scan wordt verwerkt',
        receiptScanInProgressDescription: 'Bonnetjescan wordt uitgevoerd. Kom later terug of voer de details nu in.',
        removeFromReport: 'Van rapport verwijderen',
        moveToPersonalSpace: 'Verplaats uitgaven naar je persoonlijke ruimte',
        duplicateTransaction: (isSubmitted: boolean) =>
            !isSubmitted
                ? 'Mogelijke dubbele uitgaven gevonden. Controleer de dubbelen om indienen mogelijk te maken.'
                : 'Mogelijke dubbele uitgaven gevonden. Controleer de dubbelen om goedkeuring mogelijk te maken.',
        receiptIssuesFound: () => ({
            one: 'Probleem gevonden',
            other: 'Problemen gevonden',
        }),
        fieldPending: 'In behandeling...',
        defaultRate: 'Standaardtarief',
        receiptMissingDetails: 'Bon ontbreekt gegevens',
        missingAmount: 'Ontbrekend bedrag',
        missingMerchant: 'Ontbrekende handelaar',
        receiptStatusTitle: 'Scannen…',
        receiptStatusText: 'Alleen jij kunt deze bon zien terwijl hij wordt gescand. Kom later terug of voer de gegevens nu in.',
        receiptScanningFailed: 'Bon scannen mislukt. Voer de gegevens handmatig in.',
        allTransactionsPendingNextStep: 'Alle transacties zijn in behandeling. Je kunt dit rapport pas indienen als ze over een paar dagen zijn geboekt.',
        companyInfo: 'Bedrijfsgegevens',
        companyInfoDescription: 'We hebben nog een paar gegevens nodig voordat je je eerste factuur kunt versturen.',
        yourCompanyName: 'Naam van je bedrijf',
        yourCompanyWebsite: 'De website van uw bedrijf',
        yourCompanyWebsiteNote: 'Als u geen website hebt, kunt u in plaats daarvan het LinkedIn-profiel of een socialmediaprofiel van uw bedrijf opgeven.',
        invalidDomainError: 'Je hebt een ongeldig domein ingevoerd. Voer een geldig domein in om door te gaan.',
        publicDomainError: 'Je hebt een openbaar domein ingevoerd. Voer om door te gaan een privé‑domein in.',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} uitgave`,
                other: (count: number) => `${formattedCount ?? count} uitgaven`,
            };
        },
        deleteExpense: () => ({
            one: 'Declaratie verwijderen',
            other: 'Declaraties verwijderen',
        }),
        deleteConfirmation: () => ({
            one: 'Weet je zeker dat je deze uitgave wilt verwijderen?',
            other: 'Weet je zeker dat je deze onkosten wilt verwijderen?',
        }),
        deleteReport: () => ({
            one: 'Rapport verwijderen',
            other: 'Rapporten verwijderen',
        }),
        deleteReportConfirmation: () => ({
            one: 'Weet u zeker dat u dit rapport wilt verwijderen?',
            other: 'Weet u zeker dat u deze rapporten wilt verwijderen?',
        }),
        deleteExpenseReportConfirmation: 'Weet u zeker dat u dit rapport wilt verwijderen? Alle uitgaven in dit rapport krijgen de status Niet gerapporteerd.',
        deleteAllSelectedExpensesConfirmation: 'Weet je zeker dat je alle geselecteerde uitgaven wilt verwijderen, inclusief de uitgaven die nog niet zijn geladen?',
        deleteAllSelectedExpensesSomePendingConfirmation:
            'Weet je zeker dat je alle geselecteerde uitgaven wilt verwijderen, inclusief de uitgaven die nog niet zijn geladen? Sommige zijn in behandeling en we kunnen ze opnieuw importeren als ze worden geboekt.',
        deleteAllSelectedReportsConfirmation: 'Weet je zeker dat je alle geselecteerde rapporten wilt verwijderen, inclusief de rapporten die nog niet zijn geladen?',
        settledExpensify: 'Betaald',
        paidStatusMarkedAsPaid: 'Gemarkeerd als betaald',
        paidStatusWithdrawing: 'Opnemen',
        paidStatusConfirmed: 'Bevestigd',
        done: 'Gereed',
        settledElsewhere: 'Elders betaald',
        individual: 'Individueel',
        business: 'Zakelijk',
        settlePersonal: (formattedAmount?: string) => (formattedAmount ? `Betaal ${formattedAmount} als individu` : `Betalen met persoonlijke rekening`),
        settleWallet: (formattedAmount?: string) => (formattedAmount ? `Betaal ${formattedAmount} met wallet` : `Betalen met wallet`),
        settlePayment: (formattedAmount: string) => `Betaal ${formattedAmount}`,
        settleBusiness: (formattedAmount?: string) => (formattedAmount ? `Betaal ${formattedAmount} als bedrijf` : `Betalen met zakelijke rekening`),
        payElsewhere: (formattedAmount?: string) => (formattedAmount ? `Markeer ${formattedAmount} als betaald` : `Markeren als betaald`),
        confirmPaymentReceivedModalTitle: 'Ontvangst van betaling bevestigen',
        receivedPayment: 'Betaling ontvangen',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}betaling ontvangen`,
        receivedPaymentConfirmation: 'Ga alleen verder als je de betaling al buiten Expensify hebt ontvangen.',
        confirmReceivedPayment: 'Ja, ik heb de betaling ontvangen.',
        settleInvoicePersonal: (amount?: string, last4Digits?: string) => (amount ? `heeft ${amount} betaald met persoonlijke rekening ${last4Digits}` : `Betaald met privérekening`),
        settleInvoiceBusiness: (amount?: string, last4Digits?: string) => (amount ? `heeft ${amount} betaald met zakelijke rekening ${last4Digits}` : `Betaald met zakelijke rekening`),
        payWithPolicy: (policyName: string, formattedAmount?: string) => (formattedAmount ? `Betaal ${formattedAmount} via ${policyName}` : `Betaal via ${policyName}`),
        bankPaySkippedReportsDescription:
            'Deze declaraties zijn niet via de bankrekening betaald, omdat ze niet-vergoedbaar zijn of een totaalbedrag van nul of minder hebben. Je kunt ze handmatig als betaald markeren als je dat wilt.',
        bankPayAllReportsSkippedDescription:
            'De geselecteerde rapporten komen niet in aanmerking voor terugbetaling of hebben een totaalbedrag van nul of minder. Je kunt deze rapporten desgewenst handmatig als betaald markeren.',
        bankPayReportSkippedDescription:
            'Dit rapport komt niet in aanmerking voor terugbetaling of heeft een totaalbedrag van nul of minder. Je kunt het eventueel handmatig als betaald markeren.',
        businessBankAccount: (amount?: string, last4Digits?: string) => (amount ? `heeft ${amount} betaald met bankrekening ${last4Digits}` : `betaald met bankrekening ${last4Digits}`),
        automaticallyPaidWithBusinessBankAccount: (amount?: string, last4Digits?: string) =>
            `betaald ${amount ? `${amount} ` : ''} met bankrekening ${last4Digits} via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">werkruimteregels</a>`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}: {paymentMessage: string; expectedDateMessage: string}) => `${paymentMessage}. ${expectedDateMessage}`,
        invoicePersonalBank: (lastFour: string) => `Persoonlijke rekening • ${lastFour}`,
        invoiceBusinessBank: (lastFour: string) => `Zakelijke rekening • ${lastFour}`,
        nextStep: 'Volgende stappen',
        finished: 'Voltooid',
        flip: 'Omkeren',
        sendInvoice: (amount: string) => `Verzend factuur van ${amount}`,
        expenseAmount: (formattedAmount: string, comment?: string) => `${formattedAmount}${comment ? `voor ${comment}` : ''}`,
        submitted: (memo?: string) => `ingediend${memo ? `, met de omschrijving ${memo}` : ''}`,
        markedAsDone: (memo) => `gemarkeerd als voltooid${memo ? `, met als omschrijving ${memo}` : ''}`,
        automaticallySubmitted: `ingediend via <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">uitgestelde indieningen</a>`,
        queuedToSubmitViaDEW: 'in wachtrij om via aangepast goedkeuringsproces in te dienen',
        queuedToApproveViaDEW: 'in de wachtrij gezet voor goedkeuring via aangepaste goedkeuringsworkflow',
        trackedAmount: (formattedAmount: string, comment?: string) => `volgt ${formattedAmount}${comment ? `voor ${comment}` : ''}`,
        splitAmount: (amount: string) => `verdeel ${amount}`,
        didSplitAmount: (formattedAmount: string, comment?: string) => `splitsen ${formattedAmount}${comment ? `voor ${comment}` : ''}`,
        yourSplit: (amount: string) => `Jouw deel ${amount}`,
        payerOwesAmount: (amount: number | string, payer: string, comment?: string) => `${payer} is ${amount}${comment ? `voor ${comment}` : ''} verschuldigd`,
        payerOwes: (payer: string) => `${payer} is nog verschuldigd:`,
        payerPaidAmount: (amount: number | string, payer?: string) => `${payer ? `${payer} ` : ''}heeft ${amount} betaald`,
        payerPaid: (payer: string) => `${payer} heeft betaald:`,
        payerSpentAmount: (amount: number | string, payer?: string) => `${payer} heeft ${amount} uitgegeven`,
        payerSpent: (payer: string) => `${payer} heeft uitgegeven:`,
        managerApproved: (manager: string) => `${manager} heeft goedgekeurd:`,
        managerApprovedAmount: (manager: string, amount: number | string) => `${manager} heeft ${amount} goedgekeurd`,
        payerSettled: (amount: number | string) => `heeft ${amount} betaald`,
        automaticallyApproved: `goedgekeurd via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">werkruimteregels</a>`,
        approvedAmount: (amount: number | string) => `goedgekeurd ${amount}`,
        approvedMessage: `goedgekeurd`,
        unapproved: `niet-goedgekeurd`,
        automaticallyForwarded: `goedgekeurd via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">werkruimteregels</a>`,
        forwarded: (memo?: string) => `goedgekeurd${memo ? `, met de omschrijving ${memo}` : ''}`,
        rejectedThisReport: 'afgekeurd',
        waitingOnBankAccount: (submitterDisplayName: string) => `is met de betaling begonnen, maar wacht tot ${submitterDisplayName} een persoonlijke bankrekening toevoegt.`,
        waitingOnVendorBankAccount: (vendorDisplayName?: string) =>
            vendorDisplayName
                ? `is met de betaling begonnen, maar wacht tot ${vendorDisplayName} een bankrekening toevoegt.`
                : 'is met de betaling begonnen, maar wacht tot de leverancier een bankrekening toevoegt.',
        adminCanceledRequest: 'heeft de betaling geannuleerd',
        canceledRequest: (amount: string, submitterDisplayName: string) =>
            `heeft de betaling van ${amount} geannuleerd, omdat ${submitterDisplayName} hun Expensify Wallet niet binnen 30 dagen heeft geactiveerd`,
        settledAfterAddedBankAccount: (submitterDisplayName: string, amount: string) => `${submitterDisplayName} heeft een bankrekening toegevoegd. De betaling van ${amount} is voltooid.`,
        paidElsewhere: (payer?: string, comment?: string) => `${payer ? `${payer} ` : ''}gemarkeerd als betaald${comment ? `, met de opmerking: "${comment}"` : ''}`,
        paidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}betaald met wallet`,
        automaticallyPaidWithExpensify: (payer?: string) =>
            `${payer ? `${payer} ` : ''}betaald met Expensify via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">werkruimteregels</a>`,
        reimbursedThisReport: 'heeft dit rapport terugbetaald',
        paidThisBill: 'heeft deze rekening betaald',
        reimbursedOnBehalfOf: (actor: string) => `namens ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `van de bankrekening die eindigt op ${debitBankAccount}`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `${amount} betaald van rekening ${debitBankAccount} naar rekening ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) => `${submitter} heeft een bankrekening toegevoegd en het rapport van de wachtlijst gehaald. Terugbetaling is gestart`,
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
                ? `. Geld is onderweg naar je ${creditBankAccount ? `bankrekening eindigend op ${creditBankAccount}` : 'rekening'}. Terugbetaling wordt naar verwachting afgerond op ${expectedDate}.`
                : `. Geld is onderweg naar de bankrekening van ${submitterLogin}${creditBankAccount ? ` eindigend op ${creditBankAccount}` : ''}. Terugbetaling wordt naar verwachting afgerond op ${expectedDate}.`,
        reimbursedWithCheck: ' via cheque.',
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
            const paymentMethod = isCard ? 'kaart' : 'bankrekening';
            return isCurrentUser
                ? `. Het geld is onderweg naar je ${creditBankAccount ? `bankrekening eindigend op ${creditBankAccount}` : 'rekening'} (betaald via ${paymentMethod}). Dit duurt meestal 4-5 werkdagen.`
                : `. Geld is onderweg naar de bankrekening van ${submitterLogin}${creditBankAccount ? ` eindigend op ${creditBankAccount}` : ''} (betaald via ${paymentMethod}). Dit duurt meestal 4-5 werkdagen.`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            ` met directe storting (ACH)${creditBankAccount ? ` naar de bankrekening die eindigt op ${creditBankAccount}.` : '. '}${expectedDate ? `De terugbetaling wordt naar verwachting voltooid op ${expectedDate}.` : 'Dit duurt meestal 4-5 werkdagen.'}`,
        noReimbursableExpenses: 'Dit rapport bevat een ongeldig bedrag',
        pendingConversionMessage: 'Totaal wordt bijgewerkt zodra je weer online bent',
        changedTheExpense: 'heeft de uitgave gewijzigd',
        addedReceipt: 'heeft een bon toegevoegd',
        removedReceipt: 'heeft een bon verwijderd',
        setTheRequest: (valueName: string, newValueToDisplay: string) => `de ${valueName} naar ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, newAmountToDisplay: string) =>
            `stel ${translatedChangedField} in op ${newMerchant}, waarmee het bedrag is ingesteld op ${newAmountToDisplay}`,
        removedTheRequest: (valueName: string, oldValueToDisplay: string) => `de ${valueName} (voorheen ${oldValueToDisplay})`,
        updatedTheRequest: (valueName: string, newValueToDisplay: string, oldValueToDisplay: string) => `de ${valueName} in ${newValueToDisplay} (voorheen ${oldValueToDisplay})`,
        updatedTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, oldMerchant: string, newAmountToDisplay: string, oldAmountToDisplay: string) =>
            `heeft ${translatedChangedField} gewijzigd in ${newMerchant} (voorheen ${oldMerchant}), waardoor het bedrag is bijgewerkt naar ${newAmountToDisplay} (voorheen ${oldAmountToDisplay})`,
        basedOnAI: 'op basis van eerdere activiteit',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) => (rulesLink ? `op basis van <a href="${rulesLink}">werkruimteregels</a>` : 'op basis van werkruimteregel'),
        threadExpenseReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} ${comment ? `voor ${comment}` : 'uitgave'}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `Factuurrapport nr. ${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} verzonden${comment ? `voor ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName?: string, workspaceName?: string) => `heeft uitgave verplaatst van persoonlijke ruimte naar ${workspaceName ?? `chat met ${reportName}`}`,
        movedToPersonalSpace: 'heeft uitgave verplaatst naar persoonlijke ruimte',
        error: {
            invalidCategoryLength: 'De categorienaam is langer dan 255 tekens. Verkort deze of kies een andere categorie.',
            invalidTagLength: 'De tagnaam is langer dan 255 tekens. Maak deze korter of kies een andere tag.',
            invalidAmount: 'Voer een geldig bedrag in voordat je doorgaat',
            invalidDistance: 'Voer een geldige afstand in voordat je verdergaat',
            invalidReadings: 'Voer zowel de begin- als eindstanden in voordat je doorgaat',
            negativeDistanceNotAllowed: 'Eindstand moet hoger zijn dan beginstand',
            distanceAmountTooLarge: 'Het totale bedrag is te hoog. Verlaag de afstand of verlaag het tarief.',
            distanceAmountTooLargeReduceDistance: 'Het totale bedrag is te hoog. Verlaag de afstand.',
            distanceAmountTooLargeReduceRate: 'Het totale bedrag is te hoog. Verlaag het tarief.',
            odometerReadingTooLarge: (formattedMax: string) => `Kilometertellerstanden mogen niet hoger zijn dan ${formattedMax}.`,
            invalidIntegerAmount: 'Voer een volledig dollarbedrag in voordat je doorgaat',
            invalidTaxAmount: (amount: string) => `Maximale belastingbedrag is ${amount}`,
            invalidSplit: 'De som van de splitsingen moet gelijk zijn aan het totale bedrag',
            invalidSplitParticipants: 'Voer een bedrag groter dan nul in voor minstens twee deelnemers',
            invalidSplitYourself: 'Voer een ander bedrag dan nul in voor je verdeling',
            noParticipantSelected: 'Selecteer een deelnemer',
            other: 'Onverwachte fout. Probeer het later opnieuw.',
            payFailedExpenseDeleted: 'De betaling is mislukt omdat de declaratie is verwijderd.',
            genericCreateFailureMessage: 'Onverwachte fout bij het indienen van deze uitgave. Probeer het later opnieuw.',
            genericCreateInvoiceFailureMessage: 'Onverwachte fout bij het verzenden van deze factuur. Probeer het later opnieuw.',
            genericHoldExpenseFailureMessage: 'Onverwachte fout bij het vasthouden van deze uitgave. Probeer het later opnieuw.',
            genericMergeDuplicatesFailureMessage: 'Onverwachte fout bij het samenvoegen van deze uitgaven. Probeer het later opnieuw.',
            genericUnholdExpenseFailureMessage: 'Er is een onverwachte fout opgetreden bij het verwijderen van de blokkering van deze uitgave. Probeer het later opnieuw.',
            receiptDeleteFailureError: 'Onverwachte fout bij het verwijderen van deze bon. Probeer het later opnieuw.',
            receiptFailureMessage: '<rbr>Er is een fout opgetreden bij het uploaden van je bon. <a href="download">Sla de bon op</a> en <a href="retry">probeer het later opnieuw</a>.</rbr>',
            receiptFailureMessageShort: 'Er is een fout opgetreden bij het uploaden van je bon.',
            receiptUploadFailedMessage: 'Uploaden mislukt. Probeer het opnieuw of bewaar het voor later.',
            saveReceipt: 'Bon opslaan',
            genericDeleteFailureMessage: 'Onverwachte fout bij het verwijderen van deze uitgave. Probeer het later opnieuw.',
            genericEditFailureMessage: 'Onverwachte fout bij het bewerken van deze uitgave. Probeer het later opnieuw.',
            descriptionTooLong: 'Deze beschrijving is te lang. Kort de tekst in of verwijder een deel van de opmaak.',
            genericSplitFailureMessage: 'Onverwachte fout bij het splitsen van deze uitgave. Probeer het later opnieuw.',
            genericSmartscanFailureMessage: 'Transactie mist velden',
            duplicateWaypointsErrorMessage: 'Verwijder dubbele waypoints',
            atLeastTwoDifferentWaypoints: 'Voer minimaal twee verschillende adressen in',
            splitExpenseMultipleParticipantsErrorMessage: 'Een uitgave kan niet worden opgesplitst tussen een werkruimte en andere leden. Werk je selectie alsjeblieft bij.',
            invalidMerchant: 'Voer een geldige leverancier in',
            atLeastOneAttendee: 'Er moet ten minste één deelnemer worden geselecteerd',
            invalidQuantity: 'Voer een geldige hoeveelheid in',
            quantityGreaterThanZero: 'Hoeveelheid moet groter zijn dan nul',
            invalidSubrateLength: 'Er moet minstens één subtarief zijn',
            invalidRate: 'Tarief niet geldig voor deze werkruimte. Selecteer een beschikbaar tarief uit de werkruimte.',
            endDateBeforeStartDate: 'De einddatum mag niet vóór de startdatum liggen',
            endDateSameAsStartDate: 'De einddatum mag niet gelijk zijn aan de startdatum',
            manySplitsProvided: `Het maximale aantal toegestane splitsingen is ${CONST.IOU.SPLITS_LIMIT}.`,
            dateRangeExceedsMaxDays: `Het datumbereik mag niet meer dan ${CONST.IOU.SPLITS_LIMIT} dagen zijn.`,
            unableToSubmitReport: 'Rapport kan niet worden ingediend',
            unableToMarkAsDone: 'Kan niet worden gemarkeerd als voltooid',
            allTransactionsPendingDescription: 'Je kunt dit rapport niet indienen omdat alle transacties in behandeling zijn. Het kan een paar dagen duren voordat ze worden verwerkt.',
            allTransactionsPendingMarkAsDoneDescription:
                'Je kunt dit rapport niet markeren als voltooid omdat alle transacties in behandeling zijn. Het kan een paar dagen duren voordat ze worden verwerkt.',
            allExpensesOnHoldDescription: 'Je kunt dit rapport niet indienen omdat alle uitgaven zijn gepauzeerd. Verwijder de pauzering om het in te dienen.',
            allExpensesOnHoldMarkAsDoneDescription: 'Je kunt dit rapport niet markeren als voltooid omdat alle uitgaven zijn gepauzeerd. Verwijder de pauzering om door te gaan.',
            heldCorporateCardExpensesDescription:
                'Je kunt dit rapport niet indienen omdat de gepauzeerde bedrijfskaartuitgaven niet van dit kaartafschrift kunnen worden verplaatst. Verwijder de pauzering om het in te dienen.',
            heldCorporateCardExpensesMarkAsDoneDescription:
                'Je kunt dit rapport niet markeren als voltooid omdat de gepauzeerde bedrijfskaartuitgaven niet van dit kaartafschrift kunnen worden verplaatst. Verwijder de pauzering om door te gaan.',
            reportsNotSubmittedTitle: 'Rapporten indienen',
            reportsNotMarkedAsDoneTitle: 'Rapporten markeren als voltooid',
            reportsNotSubmittedDescription: 'Deze rapporten konden niet worden ingediend. Controleer of er geen onkosten vastgehouden of in behandeling zijn en probeer het dan opnieuw.',
            reportsNotMarkedAsDoneDescription:
                'Deze rapporten konden niet als voltooid worden gemarkeerd. Controleer of er geen onkostendeclaraties vastgehouden of in behandeling zijn en probeer het dan opnieuw.',
            stitchOdometerImagesFailed: 'Odometerafbeeldingen combineren mislukt. Probeer het later opnieuw.',
            failedToSaveOdometerDraft: 'De conceptkilometerstand kon niet worden opgeslagen. Probeer het opnieuw.',
            receiptUploadFailedSaveOnlyMessage: 'Upload is mislukt. Sla je bon op om hem te bewaren.',
        },
        dismissReceiptError: 'Foutmelding sluiten',
        dismissReceiptErrorConfirmation: 'Let op! Dit foutbericht negeren verwijdert je geüploade bon volledig. Weet je het zeker?',
        waitingOnEnabledWallet: (submitterDisplayName: string) => `is begonnen met afrekenen. Betaling wordt vastgehouden totdat ${submitterDisplayName} hun wallet inschakelt.`,
        enableWallet: 'Portemonnee inschakelen',
        hold: 'Vasthouden',
        sendToSomeone: 'Naar iemand sturen',
        submitToEmployer: 'Indienen bij mijn werkgever',
        unhold: 'Blokkering opheffen',
        holdExpense: () => ({
            one: 'Uitgave vasthouden',
            other: 'Uitgaven tegenhouden',
        }),
        unholdExpense: 'Blokkering uitgave opheffen',
        heldExpense: 'heeft deze uitgave vastgehouden',
        unheldExpense: 'heeft deze uitgave vrijgegeven',
        moveUnreportedExpense: 'Niet-gerapporteerde uitgave verplaatsen',
        addExistingExpense: 'Bestaande uitgave toevoegen',
        selectExistingExpense: 'Selecteer minimaal één uitgave om aan het rapport toe te voegen.',
        emptyStateExistingExpenseTitle: 'Geen bestaande uitgaven',
        emptyStateExistingExpenseSubtitle: 'Het lijkt erop dat je geen bestaande uitgaven hebt. Probeer er hieronder een aan te maken.',
        addExistingExpenseConfirm: 'Aan rapport toevoegen',
        newReport: 'Nieuw rapport',
        explainHold: () => ({
            one: 'Leg uit waarom je deze uitgave aanhoudt.',
            other: 'Leg uit waarom je deze uitgaven vasthoudt.',
        }),
        explainHoldApprover: () => ({
            one: 'Leg uit wat je nodig hebt voordat je deze uitgave goedkeurt.',
            other: 'Leg uit wat je nodig hebt voordat je deze uitgaven goedkeurt.',
        }),
        retracted: 'ingetrokken',
        retract: 'Intrekken',
        reopened: 'heropend',
        reopenReport: 'Rapport heropenen',
        reopenExportedReportConfirmation: ({connectionName}: {connectionName: string}) =>
            `Dit rapport is al geëxporteerd naar ${connectionName}. Het wijzigen ervan kan tot gegevensafwijkingen leiden. Weet je zeker dat je dit rapport opnieuw wilt openen?`,
        reason: 'Reden',
        holdReasonRequired: 'Een reden is vereist bij het vasthouden.',
        expenseWasPutOnHold: 'Declaratie is gepauzeerd',
        expenseOnHold: 'Deze uitgave is in de wacht gezet. Bekijk de opmerkingen voor de volgende stappen.',
        expensesOnHold: 'Alle declaraties zijn gepauzeerd. Bekijk de opmerkingen voor de volgende stappen.',
        expenseDuplicate: 'Deze uitgave heeft vergelijkbare details als een andere. Controleer de doublures om door te gaan.',
        someDuplicatesArePaid: 'Sommige van deze duplicaten zijn al goedgekeurd of betaald.',
        someDuplicatesAreUnavailable: 'Sommige van deze duplicaten konden niet worden geladen, dus je kunt ze alleen allemaal behouden.',
        cardDuplicatesCannotBeMerged: 'Kaartuitgaven kunnen niet met elkaar worden samengevoegd, dus je kunt ze alleen allemaal behouden.',
        keepCardDuplicate: 'Kaartuitgaven kunnen niet worden verwijderd, dus behoud de kaartuitgave.',
        reviewDuplicates: 'Dubbele items controleren',
        keepAll: 'Alles behouden',
        keepSelected: 'Selectie behouden',
        noDuplicatesTitle: 'Alles in orde!',
        noDuplicatesDescription: 'Er zijn hier geen dubbele transacties om te beoordelen.',
        confirmApprove: 'Bevestig goedkeuringsbedrag',
        confirmApprovalWithHeldAmount: 'Het rapport bevat uitgaven in de wacht. Alleen conforme uitgaven goedkeuren, of het hele rapport goedkeuren?',
        confirmApprovalAllHoldAmount: 'Alle uitgaven staan in de wacht. Toch goedkeuren?',
        confirmPay: 'Bevestig betalingsbedrag',
        wisePaymentSummary: {
            confirmPayment: 'Betaling bevestigen',
            employeeWillReceive: 'Werknemer ontvangt',
            companyWillPay: 'Bedrijf betaalt',
            totalFees: 'Totale kosten',
            fxRate: 'Wisselkoers',
            paymentDetails: 'Betalingsgegevens',
            employeeReceived: 'Medewerker ontving',
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>De ontvanger kan minder ontvangen door kosten van de bank van de ontvanger en buitenlandse belastingen. Door op ${buttonText} te klikken, accepteer ik de <a href="${CONST.WISE.TERMS_URL}">Gebruiksvoorwaarden</a> en het <a href="${CONST.WISE.PRIVACY_URL}">Privacybeleid</a> van Wise.</muted-text-micro>`,
            payAll: 'Alles betalen',
            fxRateExpiredTitle: 'Wisselkoers verlopen',
            fxRatesExpiredTitle: 'Wisselkoersen verlopen',
            fxRateExpiredPrompt: 'Controleer de nieuwste koers voordat je betaalt.',
            fxRatesExpiredPrompt: 'Controleer de nieuwste koersen voordat je betaalt.',
            getLatestRate: 'Nieuwste koers ophalen',
            getLatestRates: 'Nieuwste koersen ophalen',
            reportCount: ({count}: {count: number}) => ({
                one: '1 rapport',
                other: `${count} rapporten`,
            }),
            amountAboveWiseMaximum: ({limit}: {limit: string}) =>
                `Het hoogste bedrag dat je via Wise kunt betalen is ${limit}. Betaal op een andere manier en markeer het rapport als betaald.`,
            amountBelowWiseMinimum: ({limit}: {limit: string}) =>
                `Het minimumbedrag dat je via Wise kunt betalen is ${limit}. Betaal op een andere manier en markeer het rapport als betaald.`,
            amountTooSmallForWise: 'Dit bedrag is te klein om via Wise te betalen. Betaal op een andere manier en markeer het rapport als betaald.',
            paymentUnavailable: ({currency}: {currency: string}) =>
                `We konden deze betaling niet instellen. Onze betalingspartner kan op dit moment geen geld overmaken naar een bankrekening in ${currency}, en we zijn op de hoogte gesteld. Als je nu wilt betalen, betaal dan op een andere manier en markeer het rapport als betaald.`,
            downloadReceipt: 'Bon downloaden',
            paymentServicesProvidedByWise: 'Betaaldiensten geleverd door Wise',
            companyPaid: 'Door bedrijf betaald',
            vet: 'VET (effectieve koers)',
            floatingRateNote: ({currency}: {currency: string}) => `De wisselkoers voor ${currency} is niet gegarandeerd, dus het bedrag dat de medewerker ontvangt is een schatting.`,
            amountAboveRecipientMaximum: ({limit}: {limit: string}) => `Het maximale bedrag dat je naar deze ontvanger kunt sturen is ${limit}.`,
            amountAboveReportLimit: ({limit}: {limit: string}) => `De terugbetalingslimiet voor één rapport is ${limit}. Splits het rapport in kleinere rapporten om het te kunnen betalen.`,
        },
        confirmPayAmount: 'Betaal wat niet in de wacht staat, of betaal het volledige rapport.',
        confirmPayAllHoldAmount: () => ({
            one: 'Deze uitgave is gepauzeerd. Wil je toch betalen?',
            other: 'Deze uitgaven staan in de wacht. Wil je toch betalen?',
        }),
        payOnly: 'Alleen betalen',
        approveOnly: 'Alleen goedkeuren',
        holdEducationalTitle: 'Moet je deze uitgave aanhouden?',
        whatIsHoldExplain: 'Pauzeren is alsof je een uitgave op “pauze” zet totdat je klaar bent om die in te dienen.',
        whatIsHoldExplainDM: "Aanhouden is alsof je een uitgave op 'pauze' zet totdat je klaar bent om die te verzenden.",
        holdIsLeftBehind: 'Geblokkeerde uitgaven blijven achter, zelfs als je een volledig rapport indient.',
        holdIsLeftBehindDM: 'Aangehouden uitgaven worden niet verzonden totdat je de aanhouding opheft.',
        unholdWhenReady: 'Haal de blokkering van de uitgaven wanneer je klaar bent om ze in te dienen.',
        unholdWhenReadyDM: 'Hef de aanhouding van uitgaven op wanneer je klaar bent om ze te verzenden.',
        changePolicyEducational: {
            title: 'Je hebt dit rapport verplaatst!',
            description: 'Controleer deze onderdelen goed; ze veranderen vaak wanneer rapporten naar een nieuwe workspace worden verplaatst.',
            reCategorize: '<strong>Categoriseer uitgaven opnieuw</strong> om te voldoen aan de werkruimteregels.',
            workflows: 'Voor dit rapport kan nu een andere <strong>goedkeuringsworkflow</strong> gelden.',
        },
        changeWorkspace: 'Werkruimte wijzigen',
        set: 'instellen',
        changed: 'gewijzigd',
        removed: 'verwijderd',
        transactionPending: 'Transactie in behandeling.',
        transactionPendingDescription: 'Transactie in behandeling. Het kan een paar dagen duren voordat deze wordt geboekt.',
        chooseARate: 'Selecteer een workspace-vergoeding per mijl of kilometer',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} tot ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `Geldig vanaf ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `Geldig tot ${endDate}`,
        unapprove: 'Intrekken goedkeuring',
        unapproveReport: 'Goedkeuring rapport intrekken',
        headsUp: 'Let op!',
        unapproveWithIntegrationWarning: (accountingIntegration: string) =>
            `Dit rapport is al geëxporteerd naar ${accountingIntegration}. Het wijzigen ervan kan leiden tot gegevensafwijkingen. Weet je zeker dat je dit rapport wilt afkeuren?`,
        reimbursable: 'vergoedbaar',
        nonReimbursable: 'niet-vergoedbaar',
        bookingPending: 'Deze boeking is in behandeling',
        bookingPendingDescription: 'Deze boeking is in behandeling omdat deze nog niet is betaald.',
        bookingArchived: 'Deze boeking is gearchiveerd',
        bookingArchivedDescription: 'Deze boeking is gearchiveerd omdat de reisdatum is verstreken. Voeg indien nodig een uitgave toe voor het eindbedrag.',
        attendees: 'Deelnemers',
        totalPerAttendee: 'Per deelnemer',
        whoIsYourAccountant: 'Wie is jouw accountant?',
        paymentComplete: 'Betaling voltooid',
        time: 'Tijd',
        startDate: 'Startdatum',
        endDate: 'Einddatum',
        startTime: 'Starttijd',
        endTime: 'Eindtijd',
        deleteSubrate: 'Subtarief verwijderen',
        deleteSubrateConfirmation: 'Weet je zeker dat je dit subtarief wilt verwijderen?',
        quantity: 'Hoeveelheid',
        subrateSelection: 'Selecteer een subtarief en voer een hoeveelheid in.',
        qty: 'Aantal',
        firstDayText: () => ({
            one: `Eerste dag: 1 uur`,
            other: (count: number) => `Eerste dag: ${count.toFixed(2)} uur`,
        }),
        lastDayText: () => ({
            one: `Laatste dag: 1 uur`,
            other: (count: number) => `Laatste dag: ${count.toFixed(2)} uur`,
        }),
        tripLengthText: () => ({
            one: `Reis: 1 volledige dag`,
            other: (count: number) => `Reis: ${count} volledige dagen`,
        }),
        dates: 'Datums',
        rates: 'Tarieven',
        submitsTo: (name: string) => `Dient in bij ${name}`,
        reject: {
            educationalTitle: 'Moet je vasthouden of afwijzen?',
            educationalText: 'Als je nog niet klaar bent om een uitgave goed te keuren of te betalen, kun je deze in de wacht zetten of afwijzen.',
            holdExpenseTitle: 'Plaats een uitgave in de wacht om meer details te vragen vóór goedkeuring of betaling.',
            approveExpenseTitle: 'Keur andere declaraties goed terwijl aangehouden declaraties aan jou toegewezen blijven.',
            heldExpenseLeftBehindTitle: 'Vaste uitgaven blijven achter wanneer je een volledig rapport goedkeurt.',
            rejectExpenseTitle: 'Wijs een uitgave af die je niet van plan bent goed te keuren of te betalen.',
            reasonPageTitle: 'Uitgave afwijzen',
            reasonPageDescription: 'Leg uit waarom je deze uitgave niet zult goedkeuren.',
            rejectReason: 'Reden van afwijzing',
            markAsResolved: 'Markeren als opgelost',
            rejectedStatus: 'Deze uitgave is afgewezen. We wachten tot jij de problemen oplost en als opgelost markeert, zodat je deze opnieuw kunt indienen.',
            reportActions: {
                rejectedExpense: 'heeft deze uitgave afgewezen',
                markedAsResolved: 'heeft de afwijsreden als opgelost gemarkeerd',
            },
        },
        rejectReport: {
            title: () => ({
                one: 'Rapport afwijzen',
                other: 'Rapporten afwijzen',
            }),
            description: () => ({
                one: 'Leg uit waarom je dit rapport niet goedkeurt:',
                other: 'Leg uit waarom je deze rapporten niet goedkeurt:',
            }),
            rejectReason: 'Reden van afwijzing',
            selectTarget: 'Kies het lid naar wie je dit rapport wilt afkeuren voor beoordeling:',
            lastApprover: 'Laatste fiatteur',
            submitter: 'Indiener',
            rejectedReportMessage: 'Dit rapport is afgewezen.',
            rejectedNextStep: 'Dit rapport is afgekeurd. We wachten tot jij de problemen oplost en het handmatig opnieuw indient.',
            selectMemberError: 'Selecteer een lid om dit rapport naar terug te sturen.',
            couldNotReject: 'Het rapport kon niet worden afgewezen. Probeer het opnieuw.',
            couldNotRejectExpense: 'De uitgave kon niet worden afgewezen omdat deze mogelijk al is verplaatst of afgewezen.',
        },
        moveExpenses: 'Verplaatsen naar rapport',
        autoReport: 'Automatisch rapport',
        autoReportDescription: 'Toevoegen aan conceptrapporten namens de werknemer',
        moveExpensesMaxTransactionsError: `Rapporten zijn beperkt tot ${CONST.REPORT.MAX_TRANSACTIONS} uitgaven. Verplaats er enkele naar een ander rapport.`,
        moveExpensesError: 'Je kunt dagvergoedingdeclaraties niet naar rapporten in andere werkruimten verplaatsen, omdat de dagvergoedingsbedragen per werkruimte kunnen verschillen.',
        submitReportTo: {
            sendExpense: 'Indienen bij iedereen',
            sendExpenseSubtitle: 'Nodig iedereen uit voor Expensify met hun e-mailadres of telefoonnummer.',
            selectRecipientError: 'Selecteer of voer een ontvanger in om door te gaan.',
        },
        changeApprover: {
            title: 'Goedkeurder wijzigen',
            header: (workflowSettingLink: string) =>
                `Kies een optie om de fiatteur voor dit rapport te wijzigen. (Werk je <a href="${workflowSettingLink}">werkruimteninstellingen</a> bij om dit permanent voor alle rapporten te wijzigen.)`,
            changedApproverMessage: (managerID: number) => `heeft de goedkeurder gewijzigd naar <mention-user accountID="${managerID}"/>`,
            changedFinalApproverMessage: (managerID: number) => `heeft de definitieve goedkeurder gewijzigd naar <mention-user accountID="${managerID}"/>`,
            reassignedApproverMessage: (managerID: number) => `heeft de goedkeurder opnieuw toegewezen aan <mention-user accountID="${managerID}"/> via een workflow-update`,
            reassignedApprovalMessage: (newApproverID: number, previousApproverID?: number) =>
                previousApproverID
                    ? `heeft de goedkeurder gewijzigd naar <mention-user accountID="${newApproverID}"/>, <mention-user accountID="${previousApproverID}"/> overgeslagen`
                    : `heeft de goedkeurder gewijzigd naar <mention-user accountID="${newApproverID}"/>`,
            actions: {
                addApprover: 'Goedkeurder toevoegen',
                addApproverSubtitle: 'Voeg een extra fiatteur toe aan de bestaande workflow.',
                bypassApprovers: 'Fiatteurs overslaan',
                bypassApproversSubtitle: 'Wijs jezelf aan als laatste fiatteur en sla alle resterende fiatteurs over.',
                reassignApprover: 'Fiatteur opnieuw toewijzen',
                reassignApproverSubtitle: 'Sla de huidige fiatteur over en wijs een nieuwe fiatteur aan.',
                reassignApproverPageHeader: 'Kies een vervangende fiatteur en volg daarna de rest van de goedkeuringsworkflow.',
            },
            addApprover: {
                subtitle: 'Kies een extra fiatteur voor dit rapport voordat we het door de rest van de fiatteringsworkflow sturen.',
                bulkSubtitle: 'Kies een extra fiatteur voor deze rapporten voordat we ze door de rest van de goedkeuringsworkflow sturen.',
            },
            bulkSubtitle: 'Kies een optie om de fiatteur voor deze rapporten te wijzigen.',
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `Dit rapport is naar <mention-user>@${originalManager}</mention-user> gestuurd in plaats van naar jou (hun Vakantievertegenwoordiger), omdat je geen lid bent van het beleid van dit rapport`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `Dit rapport is naar jou gestuurd in plaats van naar je vakantiemandataris <mention-user>@${delegate}</mention-user>, omdat die geen lid is van het beleid van dit rapport`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `Dit rapport is naar <mention-user>@${originalManager}</mention-user> gestuurd in plaats van naar hun vervangend manager <mention-user>@${delegate}</mention-user>, omdat die geen lid is van het beleid van dit rapport`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) =>
                `Dit rapport is ter goedkeuring naar <mention-user>@${originalManager}</mention-user> gestuurd, omdat je je eigen rapporten niet kunt goedkeuren`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `Dit rapport is naar jou gestuurd voor goedkeuring omdat je Vakantieplaatsvervanger, <mention-user>@${delegate}</mention-user>, zijn of haar eigen rapporten niet kan goedkeuren`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `Dit rapport is ter goedkeuring naar <mention-user>@${originalManager}</mention-user> gestuurd, omdat hun vervanger tijdens vakantie, <mention-user>@${delegate}</mention-user>, hun eigen rapporten niet kan goedkeuren`,
        },
        chooseWorkspace: 'Kies een werkruimte',
        routedDueToDEW: (to: string, reason?: string) => `rapport doorgestuurd naar ${to}${reason ? ` omdat ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `1 uur @ ${rate} / uur`,
                other: `${count} uren @ ${rate} / uur`,
            }),
            hrs: 'uur',
            hours: 'Uren',
            ratePreview: (rate: string) => `${rate} / uur`,
            amountTooLargeError: 'Het totale bedrag is te hoog. Verlaag het aantal uren of verlaag het tarief.',
        },
        correctRateError: 'Los de tarieffout op en probeer het opnieuw.',
        AskToExplain: `. <a href="${CONST.CONCIERGE_EXPLAIN_LINK_PATH}">Uitleggen<sparkles-icon/></a>`,
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge heeft deze uitgave gekoppeld aan <strong>${vendorName}</strong>`,
        duplicateNonDefaultWorkspacePerDiemError: 'Je kunt dagvergoedingen niet dupliceren tussen werkruimtes, omdat de tarieven per werkruimte kunnen verschillen.',
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? 'markeerde de uitgave als „terugbetaalbaar”' : 'heeft de uitgave als ‘niet-vergoedbaar’ gemarkeerd'),
            billable: (value: boolean) => (value ? `heeft de uitgave gemarkeerd als ‘door te belasten’` : `heeft de uitgave gemarkeerd als ‘niet factureerbaar’`),
            tax: (value: string, isFirst: boolean) => (isFirst ? `stel het belastingtarief in op „${value}”` : `belastingtarief naar „${value}”`),
            reportName: (value: string) => `heeft deze uitgave verplaatst naar rapport „${value}”`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `stel de ${field} in op "${value}"` : `${field} naar "${value}"`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} via <a href="${route}">persoonlijke onkostregels</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} via <a href="${route}">werkruimte­regels</a>`,
        },
        failedToAutoSubmitViaDEW: (reason: string) => `rapport indienen via <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">indiening uitstellen</a> is mislukt. ${reason}`,
        failedToSubmitViaDEW: (reason: string) => `het is niet gelukt om het rapport in te dienen. ${reason}`,
        failedToAutoApproveViaDEW: (reason: string) => `goedkeuren via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">werkruimte­regels</a> is mislukt. ${reason}`,
        failedToApproveViaDEW: (reason: string) => `goedkeuren mislukt. ${reason}`,
        cannotDuplicateDistanceExpense: 'Je kunt afstandsvergoedingen niet dupliceren tussen werkruimtes, omdat de tarieven per werkruimte kunnen verschillen.',
        taxDisabledAlert: {
            title: 'Belasting uitgeschakeld',
            prompt: 'Schakel belastingregistratie in voor de workspace om de onkostendetails te bewerken of de belasting uit deze onkostendeclaratie te verwijderen.',
            confirmText: 'Belasting verwijderen',
        },
        bulkDuplicateLimit: `Je kunt maximaal ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} uitgaven tegelijk dupliceren. Selecteer minder uitgaven en probeer het opnieuw.`,
        deleted: 'Verwijderd',
        deletePendingExpense: 'Verwijder in behandeling zijnde uitgave',
        deleteConfirmationPendingBYOC: 'Weet je zeker dat je deze uitgave wilt verwijderen? Hij is in behandeling en we kunnen hem opnieuw importeren als hij wordt geboekt.',
        deleteConfirmationSomePendingBYOC: 'Weet je zeker dat je deze uitgaven wilt verwijderen? Sommige zijn in behandeling en we kunnen ze opnieuw importeren als ze worden geboekt.',
        categoryDisabledAlert: {
            title: 'Categorie uitgeschakeld',
            prompt: 'Schakel categorieën in de workspace in om de onkostendetails te bewerken of de categorie uit deze onkost te verwijderen.',
            confirmText: 'Categorie verwijderen',
        },
        tagDisabledAlert: {
            title: 'Label uitgeschakeld',
            prompt: 'Schakel tags in op de werkruimte om de onkostendetails te bewerken of de tag uit deze onkosten te verwijderen.',
            confirmText: 'Label verwijderen',
        },
        undeletedExpense: 'heeft deze uitgave teruggezet',
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `kilometervergoedingen bijgewerkt voor de nieuwe workspace - ${policyName}`,
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} rapport`,
                other: (count: number) => `${formattedCount ?? count} rapporten`,
            };
        },
        payViaABA: 'Betalen via ABA',
        missingABADepositAccount: ({name}: {name: string}) => `${name} heeft geen AUD-bankrekening. Vraag hen om er een toe te voegen en probeer het opnieuw.`,
        submittersMissingABADepositAccount: 'Een of meer indieners hebben geen AUD-bankrekening. Vraag hen om er een toe te voegen en probeer het opnieuw.',
        waitForABAFile: 'Even geduld terwijl we het ABA-bestand genereren.',
        successABAFile: 'Je ABA-bestand is gegenereerd! Als het niet automatisch is gedownload, gebruik dan de knop hieronder.',
        reportsWithNothingToPayViaABA: 'Een of meer rapporten hebben niets om uit te betalen en zijn daarom niet opgenomen in het ABA-bestand.',
        reportsLeftOutOfABAFile: 'Een of meer rapporten zijn niet opgenomen in het ABA-bestand. Probeer het later opnieuw.',
        editMultipleDescription: 'Wijzigingen worden toegepast op alle uitgaven en overschrijven alle eerder ingestelde waarden.',
        updatedExpenses: () => ({
            one: '1 uitgave bijgewerkt',
            other: (count: number) => `${count} uitgaven bijgewerkt`,
        }),
        payViaABADifferentWorkspaces: 'Je kunt alleen rapporten betalen binnen dezelfde workspace.',
        nothingToPayViaABA: 'De geselecteerde rapporten hebben niets om te betalen, dus er is geen ABA-bestand aangemaakt.',
    },
    transactionMerge: {
        listPage: {
            header: 'Declaraties samenvoegen',
            noEligibleExpenseFound: 'Geen in aanmerking komende uitgaven gevonden',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>Je hebt geen uitgaven die met deze kunnen worden samengevoegd. <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">Lees meer</a> over in aanmerking komende uitgaven.</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}: {reportName: string}) =>
                `Selecteer een <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">in aanmerking komende uitgave</a> om samen te voegen met <strong>${reportName}</strong>.`,
        },
        receiptPage: {
            header: 'Bon selecteren',
            pageTitle: 'Selecteer de bon die je wilt behouden:',
        },
        detailsPage: {
            header: 'Selecteer details',
            pageTitle: 'Selecteer de details die je wilt behouden:',
            noDifferences: 'Geen verschillen gevonden tussen de transacties',
            pleaseSelectError: ({field}: {field: string}) => {
                const article = startsWithVowel(field) ? 'een' : 'een';
                return `Selecteer alsjeblieft ${article} ${field}`;
            },
            pleaseSelectAttendees: 'Selecteer aanwezigen',
            selectAllDetailsError: 'Selecteer alle details voordat je verdergaat.',
        },
        confirmationPage: {
            header: 'Bevestig details',
            pageTitle: 'Bevestig de gegevens die je behoudt. De gegevens die je niet behoudt, worden verwijderd.',
            confirmButton: 'Declaraties samenvoegen',
            sourceExpenseDeleted: 'Een van deze uitgaven is verwijderd, dus ze kunnen niet worden samengevoegd.',
        },
    },
    share: {
        shareToExpensify: 'Delen met Expensify',
        messageInputLabel: 'Bericht',
    },
    notificationPreferencesPage: {
        header: 'Meldingsvoorkeuren',
        label: 'Stel me op de hoogte van nieuwe berichten',
        notificationPreferences: {
            always: 'Onmiddellijk',
            daily: 'Dagelijks',
            mute: 'Dempen',
            hidden: 'Verborgen',
        },
    },
    loginField: {
        numberHasNotBeenValidated: 'Het nummer is nog niet gevalideerd. Klik op de knop om de validatielink opnieuw via sms te versturen.',
        emailHasNotBeenValidated: 'Het e-mailadres is niet gevalideerd. Klik op de knop om de validatielink opnieuw via sms te versturen.',
    },
    avatarWithImagePicker: {
        uploadPhoto: 'Foto uploaden',
        removePhoto: 'Foto verwijderen',
        editImage: 'Foto bewerken',
        viewPhoto: 'Foto bekijken',
        imageUploadFailed: 'Uploaden van afbeelding is mislukt',
        deleteWorkspaceError: 'Sorry, er is een onverwacht probleem opgetreden bij het verwijderen van je workspace-avatar',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `De geselecteerde afbeelding overschrijdt de maximale uploadgrootte van ${maxUploadSizeInMB} MB.`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `Upload een afbeelding die groter is dan ${minHeightInPx}x${minWidthInPx} pixels en kleiner dan ${maxHeightInPx}x${maxWidthInPx} pixels.`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `Profielfoto moet een van de volgende typen zijn: ${allowedExtensions.join(', ')}.`,
    },
    avatarPage: {
        title: 'Profielfoto bewerken',
        upload: 'Uploaden',
        uploadPhoto: 'Foto uploaden',
        selectAvatar: 'Avatar selecteren',
        choosePresetAvatar: 'Of kies een aangepaste avatar',
    },
    modal: {
        backdropLabel: 'Modale achtergrond',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Wachten tot <strong>jij</strong> uitgaven toevoegt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Wachten tot <strong>${actor}</strong> onkosten toevoegt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Wachten tot een beheerder onkosten toevoegt.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Wacht tot <strong>jij</strong> onkosten indient.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Wachten tot <strong>${actor}</strong> de declaraties indient.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Wachten tot een beheerder de uitgaven indient.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Wacht tot <strong>jij</strong> dit als voltooid markeert.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Wachten tot <strong>${actor}</strong> dit als voltooid markeert.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Wachten tot een beheerder dit als voltooid markeert.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `Geen verdere actie vereist!`,
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `Wijzig de werkruimte van het rapport voor verdere acties.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) =>
                `Je kunt in deze workspace alleen goedkeuren. Verplaats dit rapport naar een andere om het in te dienen.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `${requiredDepositCurrency} bankrekening` : 'bankrekening';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Wachten tot <strong>jij</strong> een ${account} toevoegt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Wachten tot <strong>${actor}</strong> een ${account} toevoegt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Wachten tot een beheerder een ${account} toevoegt.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `op de ${eta} van elke maand` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Je uitgaven worden automatisch ingediend${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Wachten tot de onkosten van <strong>${actor}</strong> automatisch worden ingediend${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Wachten tot de onkostendeclaraties van een beheerder automatisch worden ingediend${formattedETA}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Wachten tot <strong>jij</strong> de problemen oplost.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Wachten tot <strong>${actor}</strong> de problemen oplost.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Wachten tot een beheerder de problemen oplost.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Wachten tot <strong>jij</strong> de rekening goedkeurt.` : `Wachten tot <strong>jij</strong> de uitgaven goedkeurt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Wachten tot <strong>${actor}</strong> de rekening goedkeurt.` : `Wachten tot <strong>${actor}</strong> onkosten goedkeurt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Wachten tot een beheerder de rekening goedkeurt.` : `Wachten tot een beheerder de declaraties goedkeurt.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Wachten tot <strong>jij</strong> dit rapport exporteert.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Wachten tot <strong>${actor}</strong> dit rapport exporteert.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Wachten tot een beheerder dit rapport exporteert.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Aan het wachten tot <strong>jij</strong> deze rekening betaalt.` : `Wachten tot <strong>jij</strong> onkostendeclaraties betaalt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Wachten tot <strong>${actor}</strong> deze rekening betaalt.` : `Wachten tot <strong>${actor}</strong> de uitgaven betaalt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Wachten tot een beheerder deze rekening betaalt.` : `Wachten tot een beheerder de onkosten betaalt.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `vóór ${eta}` : ` ${eta}`;
                }
                return `Wachten tot de betaling is voltooid${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `vóór ${eta}` : ` ${eta}`;
                }
                return `Wachten tot de geannuleerde betaling is verwerkt${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `Betaling in de wacht, wacht op een volgende update.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `Oeps! Het lijkt erop dat je deze indient bij <strong>jezelf</strong>. Het goedkeuren van je eigen rapporten is door je werkruimte <strong>verboden</strong>. Dien dit rapport in bij iemand anders of neem contact op met je beheerder om de persoon te wijzigen bij wie je indient.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Dit rapport is afgekeurd. We wachten op <strong>jou</strong> om de problemen op te lossen en het handmatig opnieuw in te dienen.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Dit rapport is afgekeurd. Wachten tot <strong>${actor}</strong> de problemen oplost en het handmatig opnieuw indient.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Dit rapport is afgewezen. Wacht op een beheerder om de problemen op te lossen en het handmatig opnieuw in te dienen.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) =>
                `We wachten tot je de problemen oplost. Je beheerders hebben het indienen van onkosten met overtredingen beperkt.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Dit rapport kan niet worden ingediend. Bekijk de opmerkingen om het op te lossen.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Dit rapport kan niet worden goedgekeurd. Bekijk de opmerkingen om dit op te lossen.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) => `We wachten tot je weer online bent om de volgende stappen te bepalen.`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: 'binnenkort',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: 'later vandaag',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: 'op zondag',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: 'op de 1e en 16e van elke maand',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: 'op de laatste werkdag van de maand',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: 'op de laatste dag van de maand',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: 'aan het einde van je reis',
        },
        scheduleEta: {
            weekly: {monday: 'op maandag', tuesday: 'op dinsdag', wednesday: 'op woensdag', thursday: 'op donderdag', friday: 'op vrijdag', saturday: 'op zaterdag', sunday: 'op zondag'},
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `op de ${firstDay} en ${secondDay} van elke maand`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `op de ${firstDay} en de laatste dag van elke maand`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'op de laatste maandag van de maand',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'op de laatste dinsdag van de maand',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'op de laatste woensdag van de maand',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'op de laatste donderdag van de maand',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'op de laatste vrijdag van de maand',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'op de laatste zaterdag van de maand',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'op de laatste zondag van de maand',
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: 'Dit rapport wordt geëxporteerd na de definitieve goedkeuring.',
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: 'Vergoedbare uitgaven worden geëxporteerd zodra dit rapport is betaald.',
        },
    },
    profilePage: {
        profile: 'Profiel',
        preferredPronouns: 'Voorkeursvoornaamwoorden',
        selectYourPronouns: 'Selecteer je voornaamwoorden',
        selfSelectYourPronoun: 'Kies zelf je voornaamwoord',
        emailAddress: 'E-mailadres',
        setMyTimezoneAutomatically: 'Stel mijn tijdzone automatisch in',
        timezone: 'Tijdzone',
        invalidFileMessage: 'Ongeldig bestand. Probeer een andere afbeelding.',
        avatarUploadFailureMessage: 'Er is een fout opgetreden bij het uploaden van de avatar. Probeer het opnieuw.',
        online: 'Online',
        offline: 'Offline',
        syncing: 'Synchroniseren',
        profileAvatar: 'Profielavatar',
        customInstructions: 'Aangepaste instructies',
        copilotIntoAccount: 'Copilot naar account',
        seeChatHistory: 'Chatgeschiedenis bekijken',
        viewAgentHistory: 'Agentgeschiedenis bekijken',
        publicSection: {
            title: 'Openbaar',
            subtitle: 'Deze gegevens worden weergegeven op je openbare profiel. Iedereen kan ze zien.',
        },
        privateSection: {
            title: 'Privé',
            subtitle: 'Deze gegevens worden gebruikt voor reizen en betalingen. Ze worden nooit getoond op je openbare profiel.',
        },
        aiPromptSection: {
            title: 'AI-prompt',
            subtitle: 'Schrijf aangepaste instructies',
            prompt: 'Prompt',
            editPrompt: 'Prompt bewerken',
            promptCannotBeEmpty: 'Prompt mag niet leeg zijn',
            saved: 'Opgeslagen',
        },
    },
    securityPage: {title: 'Beveiliging', subtitle: 'Houd je account veilig.', goToSecurity: 'Ga terug naar de beveiligingspagina'},
    shareCodePage: {
        title: 'Uw code',
        subtitle: 'Nodig leden uit voor Expensify door je persoonlijke QR-code of verwijzingslink te delen.',
    },
    pronounsPage: {
        pronouns: 'Voornaamwoorden',
        isShownOnProfile: 'Je voornaamwoorden worden weergegeven op je profiel.',
        placeholderText: 'Zoek om opties te zien',
    },
    contacts: {
        contactMethods: 'Contactmethoden',
        featureRequiresValidate: 'Voor deze functie moet je je account verifiëren.',
        validateAccount: 'Valideer je account',
        helpText: ({email}: {email: string}) =>
            `Voeg meer manieren toe om in te loggen en bonnetjes naar Expensify te sturen.<br/><br/>Voeg een e-mailadres toe om bonnetjes door te sturen naar <a href="mailto:${email}">${email}</a> of voeg een telefoonnummer toe om bonnetjes te sms'en naar 47777 (alleen voor Amerikaanse nummers).`,
        pleaseVerify: 'Verifieer deze contactmethode.',
        getInTouch: 'We gebruiken deze methode om contact met je op te nemen.',
        enterSecurityCode: (contactMethod: string) => `Voer de beveiligingscode in die is verstuurd naar ${contactMethod}. Die zou binnen één à twee minuten moeten aankomen.`,
        setAsDefault: 'Instellen als standaard',
        yourDefaultContactMethod:
            'Dit is je huidige standaardcontactmethode. Voordat je deze kunt verwijderen, moet je een andere contactmethode kiezen en op ‘Instellen als standaard’ klikken.',
        removeContactMethod: 'Contactmethode verwijderen',
        removeAreYouSure: 'Weet je zeker dat je deze contactmethode wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.',
        failedNewContact: 'Het toevoegen van deze contactmethode is mislukt.',
        genericFailureMessages: {
            requestContactMethodValidateCode: 'Versturen van een nieuwe beveiligingscode is mislukt. Wacht even en probeer het opnieuw.',
            validateSecondaryLogin: 'Onjuiste of ongeldige beveiligingscode. Probeer het opnieuw of vraag een nieuwe code aan.',
            deleteContactMethod: 'Verwijderen van contactmethode mislukt. Neem contact op met Concierge voor hulp.',
            setDefaultContactMethod: 'Het instellen van een nieuwe standaardcontactmethode is mislukt. Neem contact op met Concierge voor hulp.',
            setAlertContactMethod: 'Fout bij het bijwerken van de contactmethode. Probeer het opnieuw.',
            addContactMethod: 'Het is niet gelukt om deze contactmethode toe te voegen. Neem contact op met Concierge voor hulp.',
            enteredMethodIsAlreadySubmitted: 'Deze contactmethode bestaat al',
            passwordRequired: 'wachtwoord vereist.',
            contactMethodRequired: 'Contactmethode is verplicht',
            invalidContactMethod: 'Ongeldige contactmethode',
        },
        newContactMethod: 'Nieuwe contactmethode',
        yourContactMethods: 'Je contactmethoden',
        alerts: 'Waarschuwingen',
        usedForNotifications: 'Gebruikt voor meldingen',
        usedForAlerts: `Gebruikt voor <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">tijdgevoelige waarschuwingen</a>`,
        usedForNotificationsAndAlerts: `Gebruikt voor meldingen en <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">tijdgevoelige waarschuwingen</a>`,
        useForAlerts: 'Gebruiken voor waarschuwingen',
        goBackContactMethods: 'Ga terug naar contactmethoden',
        integrationServerLogin: {
            title: 'Integraties',
            description: 'Dit wordt gebruikt voor de Integration Server-API.',
            removeDescription: 'Als je deze login verwijdert, wordt de toegang van de Integration Server-API ingetrokken.',
            partnerDescription: ({partnerName}: {partnerName: string}) => `Dit wordt gebruikt voor de ${partnerName}-integratie.`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `Als je deze login verwijdert, wordt de toegang van de ${partnerName}-integratie ingetrokken.`,
        },
        yourDefaultContactMethodRestrictedSwitch: 'Dit is je huidige standaardcontactmethode. Je bedrijf heeft beperkt dat je deze kunt verwijderen of wijzigen.',
    },
    pronouns: {
        coCos: 'Co / Cos',
        eEyEmEir: 'E / Ey / Em / Eir',
        faeFaer: 'Fae / Faer',
        heHimHis: 'Hij / Hem / Zijn',
        heHimHisTheyThemTheirs: 'Hij / Hem / Zijn / Die / Hen / Hun',
        sheHerHers: 'Zij / Haar / Hare',
        sheHerHersTheyThemTheirs: 'Zij / Haar / Hare / Die / Hen / Hun',
        merMers: 'Mer / Mers',
        neNirNirs: 'Ne / Hen / Hens',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: 'Per / Pers',
        theyThemTheirs: 'Die / Hen / Hens',
        thonThons: 'Thon / Thons',
        veVerVis: 'Zij / Hen / Hun',
        viVir: 'Vi / Vir',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Die / Hun',
        callMeByMyName: 'Noem me bij mijn naam',
    },
    displayNamePage: {
        headerTitle: 'Weergavenaam',
        isShownOnProfile: 'Je weergavenaam wordt weergegeven op je profiel.',
        isShownOnMemberProfile: 'De schermnaam verschijnt op het profiel van het lid. Zodra die is opgeslagen, kan alleen het lid deze nog wijzigen.',
    },
    timezonePage: {
        timezone: 'Tijdzone',
        isShownOnProfile: 'Je tijdzone wordt weergegeven op je profiel.',
        getLocationAutomatically: 'Je locatie automatisch bepalen',
    },
    updateRequiredView: {
        updateRequired: 'Update vereist',
        pleaseInstall: 'Werk New Expensify bij naar de nieuwste versie',
        pleaseInstallExpensifyClassic: 'Installeer de nieuwste versie van Expensify',
        toGetLatestChanges: 'Voor mobiel: download en installeer de nieuwste versie. Voor web: vernieuw je browser.',
        newAppNotAvailable: 'Werk nu bij en je zult ons later dankbaar zijn.',
        updateAvailable: 'Update beschikbaar',
        pleaseRefresh: 'Ververs deze pagina om de nieuwste versie van Expensify te krijgen.',
        refreshPage: 'Pagina vernieuwen',
    },
    initialSettingsPage: {
        about: 'Over',
        aboutPage: {
            description: 'De nieuwe Expensify-app is opgebouwd door een gemeenschap van open-sourcontwikkelaars van over de hele wereld. Help ons de toekomst van Expensify te bouwen.',
            appDownloadLinks: 'Links om de app te downloaden',
            viewKeyboardShortcuts: 'Sneltoetsen bekijken',
            viewTheCode: 'Code bekijken',
            viewOpenJobs: 'Openstaande vacatures bekijken',
            reportABug: 'Meld een bug',
            troubleshoot: 'Probleemoplossing',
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
            clearCacheAndRestart: 'Cache wissen en opnieuw starten',
            description:
                '<muted-text>Gebruik de onderstaande tools om problemen met de Expensify-ervaring op te lossen. Als je problemen tegenkomt, <concierge-link>dien dan een bug in</concierge-link>.</muted-text>',
            confirmResetDescription: 'Alle niet-verzonden conceptberichten gaan verloren, maar de rest van je gegevens is veilig.',
            resetAndRefresh: 'Opnieuw instellen en vernieuwen',
            clientSideLogging: 'Client-side logging',
            noLogsToShare: 'Geen logboeken om te delen',
            useProfiling: 'Profiling gebruiken',
            profileTrace: 'Profieltracering',
            results: 'Resultaten',
            testingPreferences: 'Testvoorkeuren',
            server: 'Server',
            servers: {
                production: {label: 'Productie', description: 'De live-omgeving die echte gebruikers zien'},
                staging: {label: 'Staging', description: 'Kopie van productie. Wordt gebruikt voor de eindvalidatie'},
                qa: {label: 'QA', description: 'Experimentele omgeving voor tests'},
            },
            confirmServerChangeDescription: 'Als je overschakelt naar deze server, word je afgemeld en gaan al je offline wijzigingen verloren.',
            serverPinnedDescription: 'Deze build communiceert altijd met één server, dus dit kan hier niet worden gewijzigd.',
            forceOffline: 'Offline forceren',
            simulatePoorConnection: 'Slechte internetverbinding simuleren',
            simulateFailingNetworkRequests: 'Netwerkaanvragen mislukken simuleren',
            authenticationStatus: 'Authenticatiestatus',
            deviceCredentials: 'Apparaatgegevens',
            invalidate: 'Ongeldig maken',
            destroy: 'Vernietigen',
            maskExportOnyxStateData: 'Fragiele ledendata maskeren bij het exporteren van Onyx-status',
            exportOnyxState: 'Onyx-status exporteren',
            importOnyxState: 'Onyx-status importeren',
            testCrash: 'Testcrash',
            resetToOriginalState: 'Terugzetten naar oorspronkelijke staat',
            usingImportedState: 'Je gebruikt geïmporteerde status. Druk hier om deze te wissen.',
            debugMode: 'Debugmodus',
            invalidFile: 'Ongeldig bestand',
            invalidFileDescription: 'Het bestand dat u probeert te importeren is ongeldig. Probeer het opnieuw.',
            invalidateWithDelay: 'Ongeldig maken met vertraging',
            leftHandNavCache: 'Cache linkernavigatie',
            clearleftHandNavCache: 'Wissen',
            softKillTheApp: 'App zacht afsluiten',
            testBusinessBankAccount: 'Test zakelijke USD-bankrekening',
            testPersonalBankAccount: 'USD persoonlijke bankrekening testen',
            kill: 'Doden',
            sentryDebug: 'Sentry-debug',
            sentrySendDescription: 'Gegevens naar Sentry verzenden',
            sentryDebugDescription: 'Sentry-aanvragen naar console loggen',
            sentryHighlightedSpanOps: 'Gemarkeerde span-namen',
            sentryHighlightedSpanOpsPlaceholder: 'ui.interactie.klik, navigatie, ui.laden',
            showBranchNameInTitle: 'Toon branchnaam in titel van browser',
            hideEnvironmentBadge: 'Omgevingsbadge verbergen',
            betaOverrides: 'Bèta-overrides',
            betaOverridesDescription:
                "Overrides gelden alleen voor dit apparaat en zijn alleen van invloed op frontendcontroles. Een bèta houdt een override alleen zolang die afwijkt van de bèta's van je account, dus door hem terug te zetten wordt de override verwijderd. 'Alle overrides resetten' herstelt de waarden van je account. Sommige bèta's worden ook door de backend bepaald en kunnen dus alsnog mislukken op verzoekniveau.",
            resetAllOverrides: 'Alle overrides resetten',
            overridden: 'Overschreven',
            qaAuth: 'QA-authenticatie (Cloudflare)',
            qaAuthRunProbe: 'Probe uitvoeren',
            qaAuthSession: 'QA-authsessie',
            qaAuthClearSession: 'Sessie wissen',
            qaAuthStatusSuccess: 'Probe gelukt',
            qaAuthStatusReauthRequired: 'Sessie verlopen — voer het opnieuw uit om je aan te melden',
            qaAuthStatusSignInFailed: 'Aanmelden is niet voltooid — voer het opnieuw uit om het nog eens te proberen',
            qaAuthStatusError: 'Test is mislukt',
        },
        security: 'Beveiliging',
        signOut: 'Afmelden',
        restoreStashed: 'Opgeslagen login herstellen',
        signOutConfirmationText: 'Je verliest alle offline wijzigingen als je je afmeldt.',
        saveReceiptsConfirmation: {
            title: 'Bonnen opslaan?',
            prompt: ({count}: {count: number}) => ({
                one: "Er wordt nog 1 bon geüpload. Als je je nu afmeldt, slaan we deze op in je foto's zodat je deze later aan een nieuwe uitgave kunt toevoegen.",
                other: `Er worden nog ${count} bonnen geüpload. Als je je nu afmeldt, slaan we ze op in je foto's zodat je ze later aan een nieuwe uitgave kunt toevoegen.`,
            }),
            confirm: 'Opslaan en afmelden',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: 'Bonnen opslaan?',
            prompt: ({count}: {count: number}) => ({
                one: "Er wordt nog 1 bon geüpload. Als je je nu afmeldt, slaan we deze op in je foto's zodat je deze later aan een nieuwe uitgave kunt toevoegen. Je verliest alle andere offline wijzigingen.",
                other: `Er worden nog ${count} bonnen geüpload. Als je je nu afmeldt, slaan we ze op in je foto's zodat je ze later aan een nieuwe uitgave kunt toevoegen. Je verliest alle andere offline wijzigingen.`,
            }),
            confirm: 'Opslaan en afmelden',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `Lees de <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Servicevoorwaarden</a> en het <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacybeleid</a>.`,
        help: 'Help',
        whatIsNew: 'Wat is er nieuw',
        accountSettings: 'Accountinstellingen',
        account: 'Account',
        general: 'Algemeen',
        talkToAHuman: 'Praat met een medewerker',
        helpPage: {
            title: 'Hulp en ondersteuning',
            description: 'We zijn er 24/7 om je te helpen.',
            talkToAHumanDescription: 'Krijg hulp van een echt persoon',
            helpSite: 'Hulpwebsite',
            helpSiteDescription: 'Artikelen, handleidingen en meer',
            conciergeChat: 'Concierge',
            conciergeChatDescription: 'Je persoonlijke AI-agent',
            accountManager: 'Accountmanager',
            yourAccountManager: 'Je accountmanager',
            accountManagerDescription: 'Stel vragen en krijg ondersteuning voor klanten',
            partnerManager: 'Partner Manager',
            yourPartnerManager: 'Twój opiekun partnerski',
            partnerManagerDescription: 'Haal het maximale uit je partnership en stimuleer verwijzingen',
            guideDescription: 'Je accountmanager',
            approvedPartnerTeamTitle: 'Maak kennis met je Approved!-partnerteam',
            approvedPartnerTeamDescription:
                'Een toegewijd team dat zich richt op het laten groeien van je bedrijf, sneller onboarden van klanten en het bieden van deskundige ondersteuning wanneer je die nodig hebt.',
            accountExecutive: 'Accountmanager',
            accountExecutiveDescription: 'Klanten succesvol instellen',
            moreResources: 'Meer bronnen',
        },
    },
    closeAccountPage: {
        closeAccount: 'Account sluiten',
        reasonForLeavingPrompt: 'We zouden het jammer vinden als je vertrekt! Wil je ons alsjeblieft vertellen waarom, zodat we ons kunnen verbeteren?',
        enterMessageHere: 'Voer hier een bericht in',
        closeAccountWarning: 'Het sluiten van je account kan niet ongedaan worden gemaakt.',
        closeAccountPermanentlyDeleteData: 'Weet je zeker dat je je account wilt verwijderen? Hiermee worden alle openstaande uitgaven permanent verwijderd.',
        enterDefaultContactToConfirm: 'Voer uw standaard contactmethode in om te bevestigen dat u uw account wilt sluiten. Uw standaard contactmethode is:',
        enterDefaultContact: 'Voer je standaard contactmethode in',
        defaultContact: 'Standaard contactmethode:',
        enterYourDefaultContactMethod: 'Voer je standaard contactmethode in om je account te sluiten.',
    },
    mergeAccountsPage: {
        mergeAccount: 'Accounts samenvoegen',
        accountDetails: {
            accountToMergeInto: (login: string) => `Voer de account in die je wilt samenvoegen met <strong>${login}</strong>.`,
            notReversibleConsent: 'Ik begrijp dat dit niet onomkeerbaar is',
        },
        accountValidate: {
            confirmMerge: 'Weet je zeker dat je accounts wilt samenvoegen?',
            mergeIsIrreversible: (login: string) =>
                `Het samenvoegen van je accounts is onomkeerbaar. Alle uitgaven en rapporten van <strong>${login}</strong>, inclusief concepten en niet-gerapporteerde uitgaven, worden verplaatst naar het account dat je behoudt.`,
            enterSecurityCode: (login: string) => `Om door te gaan, voer de beveiligingscode in die is verzonden naar <strong>${login}</strong>.`,
            errors: {
                incorrectSecurityCode: 'Onjuiste of ongeldige beveiligingscode. Probeer het opnieuw of vraag een nieuwe code aan.',
                fallback: 'Er is iets misgegaan. Probeer het later opnieuw.',
            },
        },
        mergeSuccess: {
            accountsMerged: 'Accounts samengevoegd!',
            description: (from: string, to: string) =>
                `<muted-text><centered-text>Je hebt alle gegevens van <strong>${from}</strong> succesvol samengevoegd met <strong>${to}</strong>. Vanaf nu kun je voor deze account een van beide logins gebruiken.</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: 'We zijn ermee bezig',
            limitedSupport: 'We ondersteunen het samenvoegen van accounts nog niet in New Expensify. Voer deze actie in plaats daarvan uit in Expensify Classic.',
            reachOutForHelp: '<muted-text><centered-text>Neem gerust <concierge-link>contact op met Concierge</concierge-link> als je vragen hebt!</centered-text></muted-text>',
            goToExpensifyClassic: 'Ga naar Expensify Classic',
        },
        mergePendingDomainAdmin: {
            heading: 'Domeinbeperkte e-mail',
            description: '<muted-text><centered-text>Een domeinbeheerder is op de hoogte gebracht om het verzoek om accounts samen te voegen goed te keuren.</centered-text></muted-text>',
            gotIt: 'Begrepen',
        },
        mergeFailureSAMLDomainControlDescription: (email: string) =>
            `<muted-text><centered-text>Je kunt <strong>${email}</strong> niet samenvoegen omdat het wordt beheerd door <strong>${email.split('@').at(1) ?? ''}</strong>. Neem contact op met <concierge-link>Concierge</concierge-link> voor hulp.</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email: string) =>
            `<muted-text><centered-text>Je kunt <strong>${email}</strong> niet met andere accounts samenvoegen omdat je domeinbeheerder het als je primaire login heeft ingesteld. Voeg in plaats daarvan andere accounts hiermee samen.</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email: string) =>
                `<muted-text><centered-text>Je kunt geen accounts samenvoegen omdat voor <strong>${email}</strong> tweeledige verificatie (2FA) is ingeschakeld. Schakel 2FA voor <strong>${email}</strong> uit en probeer het opnieuw.</centered-text></muted-text>`,
            learnMore: 'Meer informatie over het samenvoegen van accounts.',
        },
        mergeFailureAccountLockedDescription: (email: string) =>
            `<muted-text><centered-text>Je kunt <strong>${email}</strong> niet samenvoegen omdat deze is vergrendeld. <concierge-link>Neem contact op met Concierge</concierge-link> voor hulp.</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email: string, contactMethodLink: string) =>
            `<muted-text><centered-text>Je kunt geen accounts samenvoegen omdat <strong>${email}</strong> geen Expensify-account heeft. <a href="${contactMethodLink}">Voeg het in plaats daarvan toe als contactmethode</a>.</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email: string) =>
            `<muted-text><centered-text>Je kunt <strong>${email}</strong> niet samenvoegen in andere accounts. Voeg in plaats daarvan andere accounts ermee samen.</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email: string) =>
            `<muted-text><centered-text>Je kunt geen accounts samenvoegen in <strong>${email}</strong>, omdat dit account een gefactureerde factureringsrelatie beheert.</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: 'Probeer het later opnieuw',
            description: 'Er zijn te veel pogingen gedaan om accounts samen te voegen. Probeer het later opnieuw.',
        },
        mergeFailureUnvalidatedAccount: {
            description: 'Je kunt niet samenvoegen met andere accounts omdat deze niet is gevalideerd. Valideer het account en probeer het opnieuw.',
        },
        mergeFailureSelfMerge: {
            description: 'Je kunt een account niet met zichzelf samenvoegen.',
        },
        mergeFailureGenericHeading: 'Kan accounts niet samenvoegen',
    },
    lockAccountPage: {
        reportSuspiciousActivity: 'Verdachte activiteit melden',
        lockAccount: 'Account vergrendelen',
        lockMyAccount: 'Account vergrendelen',
        unlockAccount: 'Account ontgrendelen',
        pendingUnlockRequest: 'In behandeling zijnde ontgrendelingsverzoek',
        findYourSituation: 'Voor de meeste problemen hoef je je account niet te blokkeren. Zoek hieronder jouw situatie:',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">Kaart kwijt of onbekende kosten</a>: Annuleer je kaart en neem contact op met Concierge om onbekende transacties te betwisten.',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">Onbevoegde accounttoegang</a>: Vergrendel hieronder je account. Dit blokkeert nieuwe Expensify Kaart-transacties, kaartbestellingen en accountwijzigingen. Als je domeinbeheerder bent, pauzeert dit ook alle domeinbrede kaartactiviteiten en beheerdersacties.',
        securityTeamFollowUp: 'Ons beveiligingsteam neemt na het blokkeren contact met je op vanaf <a href="mailto:risk@expensify.com">risk@expensify.com</a>.',
        areYouSure: 'Weet je zeker dat je je Expensify-account wilt vergrendelen?',
        onceLocked: 'Zodra deze wordt vergrendeld, wordt je account beperkt in afwachting van een deblokkeringsverzoek en een beveiligingscontrole',
        unlockTitle: 'We hebben je verzoek ontvangen',
        unlockDescription: 'We beoordelen de account om te verifiëren dat het veilig is om deze te ontgrendelen en nemen via Concierge contact op als we vragen hebben.',
    },
    failedToLockAccountPage: {
        failedToLockAccount: 'Account vergrendelen mislukt',
        failedToLockAccountDescription: `We konden je account niet vergrendelen. Chat alsjeblieft met Concierge om dit probleem op te lossen.`,
        chatWithConcierge: 'Chatten met Concierge',
    },
    unlockAccountPage: {
        accountLocked: 'Account vergrendeld',
        yourAccountIsLocked: 'Je account is vergrendeld',
        chatToConciergeToUnlock: 'Chat met Concierge om beveiligingsproblemen op te lossen en je account te ontgrendelen.',
        chatWithConcierge: 'Chatten met Concierge',
    },
    deviceManagementPage: {
        title: 'Apparaatbeheer',
        description:
            'Beheer alle apparaten waarop je bent ingelogd met je Expensify-account. <a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">Meer informatie</a>.',
        revoke: 'Intrekken',
        unknownDevice: 'Onbekend Apparaat',
        signOutAllDevices: 'Uitloggen op alle apparaten',
        signOutAllDevicesConfirmation: 'Je wordt uitgelogd op alle apparaten, inclusief dit apparaat. Je moet opnieuw inloggen om Expensify te gebruiken.',
        signOutAllDevicesError: 'We konden je niet op alle apparaten uitloggen. Probeer het opnieuw.',
        signOutAllDevicesSuccess: 'Je bent uitgelogd op alle apparaten.',
    },
    twoFactorAuth: {
        headerTitle: 'Tweeledige verificatie',
        twoFactorAuthEnabled: 'Authenticatie in twee stappen ingeschakeld',
        whatIsTwoFactorAuth:
            'Tweestapsverificatie (2FA) helpt je account veilig te houden. Bij het inloggen moet je een code invoeren die is gegenereerd door je voorkeursauthenticator-app.',
        disableTwoFactorAuth: 'Tweefactorauthenticatie uitschakelen',
        explainProcessToRemove: 'Voer een geldige code uit je authenticatie-app in om twee-factor-authenticatie (2FA) uit te schakelen.',
        explainProcessToRemoveWithRecovery: 'Voer een geldige herstelcode in om tweeledige verificatie (2FA) uit te schakelen.',
        disabled: 'Tweeledige verificatie is nu uitgeschakeld',
        noAuthenticatorApp: 'Je hebt geen authenticator-app meer nodig om in te loggen bij Expensify.',
        stepCodes: 'Herstelcodes',
        keepCodesSafe: 'Bewaar deze codes goed!',
        codesLoseAccess: Str.dedent(`
            Als je de toegang tot je authenticator-app kwijtraakt en deze codes niet hebt, word je uit je account afgesloten.<br><br>
            <strong>Let op</strong>: Het inschakelen van 2FA logt je uit in alle andere sessies.
        `),
        stepVerify: 'Verifiëren',
        scanCode: 'Scan de QR-code met je',
        authenticatorApp: 'authenticator-app',
        addKey: 'Of voeg deze geheime sleutel toe aan je authenticator-app:',
        secretKey: 'geheime sleutel',
        enterCode: 'Voer vervolgens de zescijferige code in die is gegenereerd door je authenticator-app.',
        stepSuccess: 'Voltooid',
        enabled: 'Authenticatie in twee stappen ingeschakeld',
        congrats: 'Gefeliciteerd! Nu heb je die extra beveiliging.',
        copy: 'Kopiëren',
        disable: 'Uitschakelen',
        enableTwoFactorAuth: 'Verificatie in twee stappen inschakelen',
        pleaseEnableTwoFactorAuth: 'Schakel alsjeblieft tweefactorauthenticatie in.',
        twoFactorAuthIsRequiredDescription: 'Om veiligheidsredenen vereist Xero twee-factor-authenticatie om de integratie te koppelen.',
        twoFactorAuthIsRequiredForAdminsHeader: 'Tweefactorauthenticatie vereist',
        twoFactorAuthIsRequiredForAdminsTitle: 'Schakel tweestapsverificatie in',
        twoFactorAuthIsRequiredXero: 'Je Xero-boekhoudkoppeling vereist tweefactorauthenticatie.',
        twoFactorAuthIsRequiredCompany: 'Je bedrijf vereist tweefactorauthenticatie (2FA).',
        twoFactorAuthCannotDisable: 'Kan 2FA niet uitschakelen',
        twoFactorAuthRequired: 'Tweestapsverificatie (2FA) is vereist voor je Xero-verbinding en kan niet worden uitgeschakeld.',
        replaceDevice: 'Apparaat vervangen',
        replaceDeviceTitle: 'Tweefactorauthenticatie-apparaat vervangen',
        verifyOldDeviceTitle: 'Oud apparaat verifiëren',
        verifyOldDeviceDescription: 'Voer de zescijferige code uit je huidige authenticator-app in om te bevestigen dat je daar toegang toe hebt.',
        verifyOldDeviceDescriptionWithRecovery: 'Voer een geldige herstelcode in om te bevestigen dat je toegang tot je account hebt.',
        verifyNewDeviceTitle: 'Nieuw apparaat instellen',
        verifyNewDeviceDescription: 'Scan de QR-code met je nieuwe apparaat en voer daarna de code in om de installatie te voltooien.',
        downloadCodes: 'Codes downloaden',
        copyCodes: 'Codes kopiëren',
        enable2FA: 'Inschakelen',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: 'Voer uw herstelcode in',
            incorrectRecoveryCode: 'Onjuiste herstelcode. Probeer het opnieuw.',
        },
        useRecoveryCode: 'Herstelcode gebruiken',
        recoveryCode: 'Herstelcode',
        use2fa: 'Gebruik tweeledige verificatiecode',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: 'Voer je twee-factor-authenticatiecode in',
            incorrect2fa: 'Onjuiste code voor tweeledige verificatie. Probeer het opnieuw.',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: 'Wachtwoord bijgewerkt!',
        allSet: 'Je bent klaar. Bewaar je nieuwe wachtwoord veilig.',
    },
    privateNotes: {
        title: 'Privénotities',
        personalNoteMessage: 'Bewaar notities over deze chat hier. Jij bent de enige die deze notities kan toevoegen, bewerken of bekijken.',
        sharedNoteMessage: 'Maak hier notities over deze chat. Expensify-medewerkers en andere leden met het team.expensify.com-domein kunnen deze notities bekijken.',
        composerLabel: 'Notities',
        myNote: 'Mijn notitie',
        error: {
            genericFailureMessage: 'Privénotities konden niet worden opgeslagen',
        },
    },
    billingCurrency: {
        error: {
            securityCode: 'Voer een geldige beveiligingscode in',
        },
        securityCode: 'Beveiligingscode',
        changeBillingCurrency: 'Factureringsvaluta wijzigen',
        changePaymentCurrency: 'Betaalvaluta wijzigen',
        paymentCurrency: 'Betaalvaluta',
        paymentCurrencyDescription: 'Selecteer een gestandaardiseerde valuta waarnaar alle persoonlijke uitgaven moeten worden omgerekend',
        note: `Let op: Het wijzigen van je betalingsvaluta kan van invloed zijn op hoeveel je voor Expensify betaalt. Raadpleeg onze <a href="${CONST.PRICING}">prijspagina</a> voor alle details.`,
    },
    addDebitCardPage: {
        addADebitCard: 'Voeg een debitcard toe',
        nameOnCard: 'Naam op kaart',
        debitCardNumber: 'Debetkaartnummer',
        expiration: 'Vervaldatum',
        expirationDate: 'MMJJ',
        cvv: 'CVV',
        billingAddress: 'Factuuradres',
        growlMessageOnSave: 'Je betaalpas is succesvol toegevoegd',
        expensifyPassword: 'Expensify-wachtwoord',
        error: {
            invalidName: 'Naam op kaart mag geen < of > bevatten',
            addressZipCode: 'Voer een geldige postcode in',
            debitCardNumber: 'Voer een geldig debitcardnummer in',
            expirationDate: 'Selecteer een geldige vervaldatum',
            securityCode: 'Voer een geldige beveiligingscode in',
            addressStreet: 'Voer een geldig factuuradres in dat geen postbus is',
            addressState: 'Selecteer een staat',
            addressCity: 'Voer een stad in',
            genericFailureMessage: 'Er is een fout opgetreden bij het toevoegen van je kaart. Probeer het opnieuw.',
            password: 'Voer je Expensify-wachtwoord in',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: 'Betaalkaart toevoegen',
        nameOnCard: 'Naam op kaart',
        paymentCardNumber: 'Kaartnummer',
        expiration: 'Vervaldatum',
        expirationDate: 'MM/JJ',
        cvv: 'CVV',
        billingAddress: 'Factuuradres',
        growlMessageOnSave: 'Je betalingskaart is succesvol toegevoegd',
        expensifyPassword: 'Expensify-wachtwoord',
        error: {
            invalidName: 'Naam op kaart mag geen < of > bevatten',
            addressZipCode: 'Voer een geldige postcode in',
            paymentCardNumber: 'Voer een geldig kaartnummer in',
            expirationDate: 'Selecteer een geldige vervaldatum',
            securityCode: 'Voer een geldige beveiligingscode in',
            addressStreet: 'Voer een geldig factuuradres in dat geen postbus is',
            addressState: 'Selecteer een staat',
            addressCity: 'Voer een stad in',
            genericFailureMessage: 'Er is een fout opgetreden bij het toevoegen van je kaart. Probeer het opnieuw.',
            password: 'Voer je Expensify-wachtwoord in',
        },
    },
    personalCard: {
        addPersonalCard: 'Persoonlijke kaart toevoegen',
        addCompanyCard: 'Bedrijfskaart toevoegen',
        lookingForCompanyCards: 'Bedrijfskaarten toevoegen?',
        lookingForCompanyCardsDescription: 'Koppel je eigen kaarten van meer dan 10.000 banken wereldwijd.',
        personalCardAdded: 'Persoonlijke kaart toegevoegd!',
        personalCardAddedDescription: 'Gefeliciteerd, we beginnen met het importeren van transacties van uw kaart.',
        isPersonalCard: 'Is dit een persoonlijke kaart?',
        thisIsPersonalCard: 'Dit is een persoonlijke kaart',
        thisIsCompanyCard: 'Dit is een bedrijfskaart',
        askAdmin: 'Vraag uw beheerder',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `Zo ja, prima! Maar als het een <strong>bedrijfs</strong>kaart is, ${isAdmin ? 'wijs deze dan toe vanuit je werkruimte.' : 'vraag je beheerder om deze vanuit de werkruimte aan je toe te wijzen.'}`,
        bankConnectionError: 'Probleem met bankverbinding',
        bankConnectionDescription: 'Probeer je kaarten opnieuw toe te voegen. Anders kun je',
        connectWithPlaid: 'verbinden via Plaid.',
        fixCard: 'Kaart herstellen',
        brokenConnection: 'Je kaartkoppeling is verbroken.',
        conciergeBrokenConnection: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Je verbinding met de kaart ${cardName} is verbroken. <a href="${connectionLink}">Log in bij je bank</a> om de kaart te herstellen.`
                : `Je verbinding met de kaart ${cardName} is verbroken. Log in bij je bank om de kaart te herstellen.`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Je verbinding met ${cardName} is al 30 dagen verbroken. <a href="${connectionLink}">Log in bij je bank</a> om dit op te lossen of <a href="${connectionLink}">verwijder de kaart</a> als deze niet meer wordt gebruikt. Je verliest geen ingediende uitgaven als je de kaart verwijdert.`
                : `Je verbinding met ${cardName} is al 30 dagen verbroken. Log in bij je bank om dit op te lossen of verwijder de kaart als je die niet meer gebruikt. Je raakt geen ingediende uitgaven kwijt als je haar verwijdert.`,
        addAdditionalCards: 'Extra kaarten toevoegen',
        upgradeDescription: 'Meer kaarten toevoegen? Maak een werkruimte om extra persoonlijke kaarten toe te voegen of bedrijfskaarten aan het hele team toe te wijzen.',
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
            `<muted-text>Beschikbaar in het Collect-abonnement, <strong>${formattedPrice}</strong> per lid per maand.</muted-text>`,
        note: (subscriptionLink: string) =>
            `<muted-text>Maak een werkruimte om deze functie te gebruiken, of <a href="${subscriptionLink}">meer informatie</a> over onze abonnementen en prijzen.</muted-text>`,
        workspaceCreated: 'Werkruimte aangemaakt',
        newWorkspace: 'Je hebt een werkruimte aangemaakt!',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>Je kunt nu extra kaarten toevoegen. <a href="${subscriptionLink}">Bekijk je abonnement</a> voor meer details.</centered-text>`,
    },
    walletPage: {
        balance: 'Saldo',
        paymentMethodsTitle: 'Betaalmethoden',
        setDefaultConfirmation: 'Instellen als standaardbetaalmethode',
        setDefaultSuccess: 'Standaardbetaalmethode ingesteld!',
        deleteAccount: 'Account verwijderen',
        deleteConfirmation: 'Weet je zeker dat je deze account wilt verwijderen?',
        editNickname: 'Bijnaam bewerken',
        nickname: 'Bijnaam',
        editNicknameInstruction: 'Geef de bankrekening een bijnaam waardoor die zich onderscheidt van de andere.',
        deleteCard: 'Kaart verwijderen',
        deleteCardConfirmation:
            'Alle niet-ingediende kaarttransacties, inclusief die op open rapporten, worden verwijderd. Weet je zeker dat je deze kaart wilt verwijderen? Je kunt deze actie niet ongedaan maken.',
        error: {
            notOwnerOfBankAccount: 'Er is een fout opgetreden bij het instellen van deze bankrekening als je standaardbetaalmethode',
            invalidBankAccount: 'Deze bankrekening is tijdelijk geblokkeerd',
            notOwnerOfFund: 'Er is een fout opgetreden bij het instellen van deze kaart als je standaardbetaalmethode',
            setDefaultFailure: 'Er is iets misgegaan. Chat met Concierge voor verdere hulp.',
        },
        addBankAccountFailure: 'Er is een onverwachte fout opgetreden bij het toevoegen van je bankrekening. Probeer het opnieuw.',
        getPaidFaster: 'Word sneller betaald',
        addPaymentMethod: 'Voeg een betaalmethode toe om rechtstreeks in de app betalingen te versturen en te ontvangen.',
        getPaidBackFaster: 'Word sneller terugbetaald',
        secureAccessToYourMoney: 'Veilige toegang tot je geld',
        receiveMoney: 'Ontvang geld in je lokale valuta',
        expensifyWallet: 'Expensify Wallet (bèta)',
        sendAndReceiveMoney: 'Stuur en ontvang geld met vrienden. Alleen voor Amerikaanse bankrekeningen.',
        enableWallet: 'Portemonnee inschakelen',
        addBankAccountToSendAndReceive: 'Voeg een bankrekening toe om betalingen te doen of te ontvangen.',
        addDebitOrCreditCard: 'Debet- of creditcard toevoegen',
        cardInactive: 'Inactief',
        assignedCards: 'Kaarten',
        assignedCardsDescription: 'Transacties van toegewezen kaarten worden automatisch gesynchroniseerd.',
        addVirtualCardPersonalDetails: {
            subtitle: 'Voer uw persoonlijke gegevens in om uw kaart te gebruiken',
            cta: 'Details toevoegen',
        },
        expensifyCard: 'Expensify Kaart',
        walletActivationPending: 'We controleren je gegevens. Kom over een paar minuten terug!',
        walletActivationFailed: 'Helaas kan je wallet op dit moment niet worden ingeschakeld. Chat met Concierge voor verdere hulp.',
        addYourBankAccount: 'Bankrekening toevoegen',
        addBankAccountBody: 'Laten we je bankrekening koppelen aan Expensify, zodat het nog makkelijker wordt om rechtstreeks in de app betalingen te verzenden en te ontvangen.',
        chooseYourBankAccount: 'Kies je bankrekening',
        chooseAccountBody: 'Zorg ervoor dat je de juiste selecteert.',
        confirmYourBankAccount: 'Bevestig je bankrekening',
        personalBankAccounts: 'Persoonlijke bankrekeningen',
        businessBankAccounts: 'Zakelijke bankrekeningen',
        shareBankAccount: 'Bankrekening delen',
        bankAccountShared: 'Bankrekening gedeeld',
        shareBankAccountTitle: 'Selecteer de beheerders om deze bankrekening mee te delen:',
        shareBankAccountSuccess: 'Bankrekening gedeeld!',
        shareBankAccountSuccessDescription: 'De geselecteerde beheerders ontvangen een bevestigingsbericht van Concierge.',
        shareBankAccountFailure: 'Er is een onverwachte fout opgetreden tijdens het proberen delen van de bankrekening. Probeer het alstublieft opnieuw.',
        shareBankAccountEmptyTitle: 'Geen beheerders beschikbaar',
        shareBankAccountEmptyDescription: 'Er zijn geen werkruimtebeheerders met wie je deze bankrekening kunt delen.',
        shareBankAccountNoAdminsSelected: 'Selecteer een beheerder voordat je verdergaat',
        unshareBankAccount: 'Bankrekening ontkoppelen',
        unshareBankAccountDescription:
            'Iedereen hieronder heeft toegang tot deze bankrekening. Je kunt de toegang op elk moment verwijderen. We zullen eventuele lopende betalingen nog steeds afronden.',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) =>
            `${admin} verliest de toegang tot deze zakelijke bankrekening. We verwerken nog steeds alle betalingen die al in behandeling zijn.`,
        reachOutForHelp: 'Hij wordt gebruikt met de Expensify Kaart. <concierge-link>Neem contact op met Concierge</concierge-link> als je hem niet meer wilt delen.',
        unshareErrorModalTitle: 'Kan betaalrekening niet meer ontkoppelen',
        travelCVV: {
            title: 'Reis-CVV',
            subtitle: 'Gebruik dit bij het boeken van reizen',
            description: 'Gebruik deze kaart voor je Expensify Travel-boekingen. Hij wordt weergegeven als “Travel Card” bij het afrekenen.',
        },
        chaseAccountNumberDifferent: 'Waarom is mijn rekeningnummer anders?',
        cardLastSynced: (relativeDate: string) => `Gesynchroniseerd op ${relativeDate}`,
        cardNeverSynced: 'Nooit gesynchroniseerd',
        cardStatus: {
            active: 'Actief',
            inactive: 'Inactief',
            fixConnection: 'Repareer deze verbinding alsjeblieft',
            fixConnectionIn: (companyCardsRoute: string) => `Repareer deze verbinding in <a href="${companyCardsRoute}">bedrijfskaarten</a>`,
            askAdminToFixConnection: 'Vraag een/beheerder om deze verbinding te herstellen',
            reconnectBank: 'Je bankverbinding moet opnieuw worden geverifieerd',
            pending: 'In behandeling',
        },
        bankAccountStatus: {
            active: 'Actief',
            incomplete: 'Onvolledig',
            pending: 'In behandeling',
            verifying: 'Bevestigen',
            reviewingDocumentation: 'We beoordelen je documentatie',
            finishAddingBankAccount: 'Bankrekening toevoegen afronden',
            finish: 'Afronden',
            confirmTestTransactions: 'Bevestig testtransacties alsjeblieft',
            accountRequiresAttention: 'Deze account vereist aandacht',
            unlock: 'Ontgrendelen',
            plaidBrokenReconnect: 'Herstel je Plaid-verbinding voor een nauwkeurigere limiet op je Expensify Kaart',
            plaidConnectForLimit: 'Maak verbinding met Plaid voor een nauwkeuriger limiet voor je Expensify Kaart',
            connect: 'Verbinding maken',
        },
        linkPlaid: {
            title: 'Verbinden met Plaid',
            successHeading: 'Verbinding geslaagd',
            successDescription: 'Bedankt dat je verbinding hebt gemaakt met Plaid!',
            failureHeading: 'Mislukte verbinding',
            failureDescription: '<muted-text>Probeer het opnieuw of <concierge-link>neem contact op met Concierge</concierge-link>.</muted-text>',
            wrongAccountHeading: 'Verkeerde bankrekening',
            wrongAccountDescription: 'Selecteer de overeenkomende bankrekening in Plaid.',
        },
        wiseOnboarding: {
            confirmationTitle: 'Laten we controleren of alles klopt',
            representative: {
                title: 'We hebben wat gegevens van je nodig',
                description: 'We zijn verplicht deze informatie te verzamelen om betalingen te verwerken.',
                legalFirstName: 'Wettelijke voornaam',
                legalLastName: 'Wettelijke achternaam',
                ssn: 'Amerikaans Social Security Number (SSN) of ITIN',
                hasNoSSN: 'Ik heb geen sociaalzekerheidsnummer of ITIN',
                hasSSN: 'Ik heb een sociaalzekerheidsnummer of ITIN',
                idDocument: 'Identiteitsverificatie',
                idDocumentDescription: 'Upload een door de overheid uitgegeven ID. Je kunt tot 5 bestanden toevoegen.',
            },
            business: {
                title: 'Voer je bedrijfsgegevens in',
                legalName: 'Wettelijke bedrijfsnaam',
                companyRole: 'Je rol in het bedrijf',
                companyRoleOwner: 'Eigenaar',
                companyRoleDirector: 'Directeur',
                companyRoleOther: 'Overig',
                industryCategories: 'Branchecategorie',
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: 'Akkerbouw',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: 'Teelt van tabak, specerijen en medicinale planten',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: 'Veeteelt en dierlijke productie',
                    FORESTRY_LOGGING: 'Bosbouw en houtkap',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: 'Commerciële visserij en aquacultuur',
                    EXTRACTION_OF_FOSSIL_FUELS: 'Winning van fossiele brandstoffen',
                    EXTRACTION_OF_METALS_GOLD_SILVER: 'Metaalwinning, waaronder goud en zilver',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: 'Steengroeven voor bouw- en industriële mineralen',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: 'Winning van edelstenen en speciale mineralen',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: 'Productie van voedingsmiddelen en kant-en-klaarmaaltijden',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: 'Productie van alcoholische dranken en mout',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: 'Productie van frisdranken en gebotteld water',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: 'Productie van tabaksproducten',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: 'Productie van textiel, kleding en schoeisel',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: 'Productie van bont- en lederwaren',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: 'Productie van hout en houtproducten',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: 'Productie van papier en papierwaren',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: 'Drukken en reproductie van media',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: 'Productie van chemicaliën en geraffineerde aardolieproducten',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: 'Productie van verf, inkt en pigmenten',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: 'Productie van kunststof- en rubberproducten',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: 'Chemicaliën voor huishouden, cosmetica en landbouw',
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: 'Productie van farmaceutische producten en geneesmiddelen',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: 'Productie en verwerking van glasproducten',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: 'Productie van keramiek- en kleiproducten',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: 'Productie van cement-, beton- en steenproducten',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: 'Productie van ijzer, staal en non-ferrometalen',
                    PRODUCTION_OF_PRECIOUS_METALS: 'Productie van edelmetalen',
                    PROCESSING_OF_NUCLEAR_FUEL: 'Verwerking van kernbrandstof',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: 'Gieten van metalen en gieterijen',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: 'Productie van metalen constructiewerken',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: 'Productie van metalen tanks, ketels en stoomgeneratoren',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: 'Productie van wapens, munitie en militaire voertuigen',
                    METAL_TREATMENT_PRECISION_MACHINING: 'Metaalbehandeling en precisiebewerking',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: 'Productie van gereedschap, ijzerwaren en metalen verpakkingen',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: 'Productie van computers, elektronica en optische instrumenten',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: 'Productie van sieraden en horloges',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: 'Productie van elektrische apparatuur en huishoudelijke apparaten',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: 'Machines voor algemeen gebruik en mechanische aandrijvingen',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: 'Industriële machines voor specifiek gebruik',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: 'Productie van motorvoertuigen, aanhangwagens en lichte voertuigen',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: 'Productie van scheeps-, spoor- en lucht- en ruimtevaartmaterieel',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: 'Productie van meubels, matrassen en schoonmaakartikelen',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: 'Productie van muziekinstrumenten, sport- en vrijetijdsartikelen',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: 'Productie van medische en tandheelkundige instrumenten en benodigdheden',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: 'Reparatie en installatie van industriële apparatuur',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: 'Opwekking en levering van elektriciteit',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: 'Productie, distributie en handel in gas',
                    STEAM_AIR_CONDITIONING_SUPPLY: 'Levering van stoom en gekoelde lucht',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: 'Watervoorziening, riolering en afvalbeheer',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: 'Projectontwikkeling en bouw van gebouwen',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: 'Civiele techniek en infrastructuurbouw',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: 'Elektrische installatie, loodgieterswerk en overige bouwinstallatie',
                    BUILDING_COMPLETION_FINISHING_TRADES: 'Afwerking van gebouwen',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: 'Dakdekken, steigerbouw en overige gespecialiseerde bouw',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: 'Verkoop, onderdelen en reparatie van voertuigen',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: 'Groothandel in farmaceutische producten en medische benodigdheden',
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: 'Groothandel in horloges en sieraden',
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: 'Groothandel in industriële brandstoffen en chemicaliën',
                    WHOLESALE_OF_METALS_METAL_ORES: 'Groothandel in metalen en metaalertsen',
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: 'Commissionairs en handelsbemiddelaars',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: 'Groothandel in verse en bederfelijke levensmiddelen',
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: 'Groothandel in landbouwgewassen, zaden en bloemen',
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: 'Groothandel in vee en dierlijke bijproducten',
                    WHOLESALE_OF_TEXTILES_CLOTHING: 'Groothandel in textiel en kleding',
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: 'Groothandel in sappen, thee, koffie en specerijen',
                    WHOLESALE_OF_ALCOHOL: 'Groothandel in alcoholische dranken',
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: 'Groothandel in voedingsmiddelen, dranken en tabak',
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: 'Groothandel in elektronica en huishoudelijke artikelen',
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: 'Groothandel in industriële en landbouwmachines',
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: 'Groothandel in bouw- en sanitairmaterialen',
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: 'Algemene en overige groothandel',
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: 'Kruidenierszaken, supermarkten en speciaalzaken in levensmiddelen',
                    ALCOHOL_TOBACCO_RETAIL: 'Detailhandel in alcohol en tabak',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: 'Detailhandel in horloges en sieraden',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: 'Detailhandel in kunst, antiek en speciaalartikelen',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: 'Apotheken en detailhandel in gezondheids- en schoonheidsproducten',
                    AUTOMOTIVE_FUEL_RETAIL: 'Tankstations en detailhandel in brandstoffen',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: 'Detailhandel in elektronica',
                    RETAIL_OF_HOME_GARDEN_DIY: 'Detailhandel in huis-, tuin- en doe-het-zelfartikelen',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: 'Detailhandel in boeken, sport- en recreatieartikelen',
                    RETAIL_OF_CLOTHING_FOOTWEAR: 'Detailhandel in kleding en schoenen',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: 'E-commerce en directe verkoop aan consumenten',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: 'Openbaar vervoer',
                    PRIVATE_AVIATION_CHARTER_SERVICES: 'Privéluchtvaart en chartervluchten',
                    TAXIS_PRIVATE_HIRE_VEHICLES: "Taxi's en ritdiensten",
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: 'Goederenvervoer en logistiek',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: 'Ruimtevaarttransport en satellietlanceringen',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: 'Opslag, vrachtafhandeling en dienstverlening voor vervoer',
                    POSTAL_COURIER_SERVICES: 'Post- en koeriersdiensten',
                    HOTELS_SHORT_STAY_ACCOMMODATION: 'Hotels en accommodatie voor kort verblijf',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: 'Restaurants, catering en bars',
                    MEDIA_CONTENT_PUBLISHING: 'Media en uitgeverijen',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: 'Softwareontwikkeling en -publicatie',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: 'Film-, radio-, tv- en muziekproductie',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: 'Telecommunicatie',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'IT-advies en technische ondersteuning',
                    DATA_HOSTING_WEB_PORTALS: 'Datahosting en webportalen',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: 'Persbureaus en informatiediensten',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: 'Bankwezen, kredietverlening en financiële bemiddeling',
                    HOLDING_COMPANIES: 'Holdingmaatschappijen',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: 'Beleggingsfondsen, effectenhandel en vermogensbeheer',
                    INSURANCE_REINSURANCE: 'Verzekeringen en herverzekeringen',
                    PENSION_FUNDING_RETIREMENT_SERVICES: 'Pensioenfondsen en pensioenvoorzieningen',
                    REAL_ESTATE_OWNERSHIP_LETTING: 'Eigendom en verhuur van vastgoed',
                    REAL_ESTATE_AGENCIES: 'Vastgoedmakelaars',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: 'Vastgoedbeheer',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: 'Juridische, boekhoudkundige en adviesdiensten',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: 'Architectuur, engineering en technisch advies',
                    BUSINESS_STRATEGY_MANAGEMENT: 'Bedrijfsstrategie en management',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: 'Marktonderzoek en public relations',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: 'Reclame, ontwerp en fotografie',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: 'Wetenschappelijk onderzoek en ontwikkeling',
                    TRANSLATION_INTERPRETATION_SERVICES: 'Vertalen en tolken',
                    VETERINARY_SERVICES: 'Veterinaire diensten',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: 'Leasing van voertuigen en transportmiddelen',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: 'Licentieverlening voor intellectueel eigendom',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: 'Leasing van industriële, bouw- en kantoorapparatuur',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: 'Verhuur van consumenten- en huishoudartikelen',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: 'Werving, selectie en uitzendwerk',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: 'Beveiligings- en recherchediensten',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: 'Bedrijfsprocessen en administratieve ondersteuning',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: 'Callcenters en incasso',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: 'Congressen, tentoonstellingen en beurzen',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: 'Reisbureaus en touroperators',
                    FACILITIES_MANAGEMENT_CLEANING: 'Facilitair management en schoonmaak',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: 'Openbaar bestuur en defensie',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: 'Justitie, openbare veiligheid en sociale zekerheid',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: 'Scholen, hogescholen en universiteiten',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: 'Opleidingen en onderwijsondersteuning',
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: 'Ziekenhuizen en artsenpraktijken',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: 'Woonzorg en verpleeghuizen',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: 'Maatschappelijk werk, kinderopvang en welzijnswerk',
                    GAMBLING_AND_BETTING_ACTIVITIES: 'Kansspelen en weddenschappen',
                    ARTISTIC_CREATION_VENUES: 'Kunst en kunstlocaties',
                    PERFORMING_ARTS: 'Podiumkunsten',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: 'Musea, erfgoedlocaties en natuurgebieden',
                    THEME_PARKS_LEISURE_ATTRACTIONS: 'Pretparken en attracties',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: 'Professionele sportteams en atleten',
                    SPORTS_FACILITIES_FITNESS_CENTRES: 'Sportfaciliteiten en sportscholen',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: 'Brancheverenigingen, beroepsverenigingen en vakbonden',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: 'Religieuze organisaties',
                    POLITICAL_ORGANISATIONS_ADVOCACY: 'Politieke en belangenorganisaties',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: 'Reparatie van computers, elektronica en persoonlijke artikelen',
                    FUNERAL_CARE_RELATED_ACTIVITIES: 'Uitvaartdiensten',
                    WELLBEING_PERSONAL_SERVICES: 'Wellness en persoonlijke dienstverlening',
                    HAIRDRESSING_BEAUTY_TREATMENT: 'Kappers en schoonheidssalons',
                    LAUNDRY_DRY_CLEANING_SERVICES: 'Wasserijen en stomerijen',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: 'Reparatie van horloges, klokken en sieraden',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: 'Huishoudens met huishoudelijk personeel',
                    RESIDENTS_PROPERTY_MANAGEMENT: 'Bewonersverenigingen',
                    DIPLOMATIC_BODIES: 'Ambassades en internationale organisaties',
                },
                description: 'Bedrijfsomschrijving',
                descriptionHint: 'Beschrijf kort wat je bedrijf doet.',
            },
            sourceOfWealth: {
                label: 'Waar komt het geld van je bedrijf vandaan?',
                description: 'Onze betaalpartner moet alle herkomst van het vermogen controleren. Selecteer alles wat van toepassing is.',
                options: {
                    REVENUE: 'Bedrijfsomzet',
                    PERSONAL_FUNDING: 'Eigen financiering',
                    BUSINESS_LOAN: 'Zakelijke lening',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Financiering en investeringen van aandeelhouders',
                    INVESTMENT_INCOME: 'Beleggingsinkomsten',
                    DONATIONS: 'Donaties',
                    GRANTS: 'Subsidies',
                    LEGAL: 'Juridische schikking',
                },
            },
            sourceOfFunds: {
                label: 'Welke bronnen financieren je dagelijkse bedrijfsvoering?',
                description: 'Onze betaalpartner moet weten welke bronnen je bedrijfsvoering financieren. Selecteer alles wat van toepassing is.',
            },
            sourceOfWealthProof: {
                title: 'Documenten over de herkomst van het vermogen',
                description: 'Upload de vereiste documenten voor elke herkomst die hieronder staat.',
                hints: {
                    REVENUE: 'Upload een belastingaangifte, een gecontroleerde jaarrekening of zakelijke bankafschriften.',
                    PERSONAL_FUNDING: 'Upload een persoonlijke belastingaangifte, spaar- of bankafschriften, of loonstroken.',
                    BUSINESS_LOAN: 'Upload een leningsovereenkomst en een bankafschrift.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Upload een participatieovereenkomst, inschrijvingsovereenkomst of bewijs van aandelenverkoop, plus een bankafschrift.',
                    INVESTMENT_INCOME: 'Upload een overzicht van persoonlijke beleggingen, een bewijs van aandelenverkoop of een koopovereenkomst voor activa, plus een bankafschrift.',
                    DONATIONS: 'Upload een donatiebewijs, schriftelijke bevestiging of overeenkomst, plus een bankafschrift.',
                    GRANTS: 'Upload een toekenningsbrief voor de subsidie, schriftelijke bevestiging of overeenkomst, plus een bankafschrift.',
                    LEGAL: 'Upload een overeenkomst, schriftelijke bevestiging of koopovereenkomst voor activa.',
                },
                bankStatementHints: {
                    REVENUE: 'Moet de ontvangen omzet tonen.',
                    PERSONAL_FUNDING: 'Moet het geld tonen dat je hebt ingebracht.',
                    BUSINESS_LOAN: 'Moet het ontvangen geleende geld tonen.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Moet het ontvangen investeringsgeld tonen.',
                    INVESTMENT_INCOME: 'Moet de ontvangen beleggingsinkomsten tonen.',
                    DONATIONS: 'Moet de ontvangen donatie tonen.',
                    GRANTS: 'Moet het ontvangen subsidiegeld tonen.',
                    LEGAL: 'Moet het ontvangen schikkingsbedrag tonen.',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: 'Belastingaangifte uploaden',
                    AUDITED_FINANCIAL_STATEMENTS: 'Gecontroleerde jaarrekening uploaden',
                    BANK_STATEMENT: 'Bankafschrift uploaden',
                    E_COMMERCE_STATEMENTS: 'E-commerceoverzichten uploaden',
                    INVOICES: 'Facturen uploaden',
                    CONTRACTS: 'Contracten uploaden',
                    PERSONAL_TAX_DECLARATION: 'Persoonlijke belastingaangifte uploaden',
                    SAVINGS_STATEMENT: 'Spaarafschrift uploaden',
                    PAYSLIP: 'Loonstrook uploaden',
                    PERSONAL_LOAN_AGREEMENT: 'Persoonlijke leningsovereenkomst uploaden',
                    PERSONAL_INVESTMENT: 'Overzicht van persoonlijke beleggingen uploaden',
                    ASSET_SALE_AGREEMENT: 'Koopovereenkomst voor activa uploaden',
                    LOAN_AGREEMENT: 'Leningsovereenkomst uploaden',
                    EQUITY_AGREEMENT: 'Participatieovereenkomst uploaden',
                    SUBSCRIPTION_AGREEMENT: 'Inschrijvingsovereenkomst uploaden',
                    SHARE_SALE_CERTIFICATE: 'Bewijs van aandelenverkoop uploaden',
                    DONATION_RECEIPTS: 'Donatiebewijzen uploaden',
                    WRITTEN_CONFIRMATION: 'Schriftelijke bevestiging uploaden',
                    GRANT_APPROVAL_LETTER: 'Toekenningsbrief voor subsidie uploaden',
                },
                documentTypes: {
                    TAX_DOCUMENTS: 'Belastingaangifte',
                    AUDITED_FINANCIAL_STATEMENTS: 'Gecontroleerde jaarrekening',
                    BANK_STATEMENT: 'Bankafschrift',
                    E_COMMERCE_STATEMENTS: 'E-commerce-overzichten',
                    INVOICES: 'Facturen',
                    CONTRACTS: 'Contracten',
                    PERSONAL_TAX_DECLARATION: 'Persoonlijke belastingaangifte',
                    SAVINGS_STATEMENT: 'Spaarafschrift',
                    PAYSLIP: 'Loonstrook',
                    PERSONAL_LOAN_AGREEMENT: 'Persoonlijke leningsovereenkomst',
                    PERSONAL_INVESTMENT: 'Persoonlijk beleggingsoverzicht',
                    ASSET_SALE_AGREEMENT: 'Overeenkomst voor verkoop van activa',
                    LOAN_AGREEMENT: 'Leningsovereenkomst',
                    EQUITY_AGREEMENT: 'Aandelenovereenkomst',
                    SUBSCRIPTION_AGREEMENT: 'Inschrijvingsovereenkomst',
                    SHARE_SALE_CERTIFICATE: 'Certificaat van aandelenverkoop',
                    DONATION_RECEIPTS: 'Donatiebewijzen',
                    WRITTEN_CONFIRMATION: 'Schriftelijke bevestiging',
                    GRANT_APPROVAL_LETTER: 'Subsidiebeschikking',
                },
            },
            terms: {
                title: 'Voorwaarden accepteren',
                subtitle: 'Accepteer de onderstaande voorwaarden.',
                certify: 'Ik verklaar dat de door mij verstrekte informatie waar en juist is.',
                expensifyTerms: `Ik ga akkoord met de <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">algemene voorwaarden</a> en het <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">privacybeleid</a> van Expensify.`,
                expensifyTermsAccessibilityLabel: 'Ik ga akkoord met de algemene voorwaarden en het privacybeleid van Expensify.',
                wiseTerms: `Door op Bevestigen te klikken, accepteer ik de <a href="${CONST.WISE.TERMS_URL}">Gebruiksvoorwaarden</a> van Wise, ga ik akkoord met het ontvangen van elektronische documenten zoals beschreven in het <a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">Beleid voor elektronische communicatie</a> van Wise, en accepteer ik het <a href="${CONST.WISE.PRIVACY_URL}">Privacybeleid</a>.`,
                wiseTermsAccessibilityLabel:
                    'Door op Bevestigen te klikken, accepteer ik de Gebruiksvoorwaarden van Wise, ga ik akkoord met het ontvangen van elektronische documenten zoals beschreven in het Beleid voor elektronische communicatie van Wise, en accepteer ik het Privacybeleid.',
                error: 'Accepteer alle voorwaarden om door te gaan.',
            },
            moreInfoNeeded: {
                headerTitle: 'Meer info nodig',
                title: 'Extra info verifiëren',
                subtitle: 'Onze betalingspartner heeft rechtstreeks meer info nodig. Dit kost maar een paar minuten.',
            },
            inReview: {
                title: 'In behandeling',
                heading: 'We hebben wat we nodig hebben.\nJe hoort van ons!',
                description: 'De meeste controles duren één tot twee dagen. We sturen je een bericht met een update.',
                chatWithConcierge: 'Chatten met Concierge',
            },
            approved: {title: 'Account goedgekeurd', heading: 'Goedgekeurd om wereldwijd te betalen', description: 'Betaal leden, waar ze ook zijn.'},
            rejected: {title: 'Bankrekening afgewezen', heading: 'Onze partner heeft je bankrekening afgewezen', description: 'Chat met Concierge voor meer informatie.'},
            directDebitRequired: {
                headerTitle: 'Automatische incasso autoriseren',
                title: 'Automatische incasso autoriseren',
                subtitle: 'Onze betalingspartner heeft je toestemming nodig om deze bankrekening te debiteren wanneer je wereldwijde terugbetalingen doet. Dit kost maar een minuut.',
                authorizationFailed: 'We konden de machtiging voor deze bankrekening niet bevestigen. Probeer het opnieuw.',
            },
        },
        wiseSetupRow: {
            inProgress: {message: 'Instellen van wereldwijde terugbetalingen bezig.'},
            inReview: {message: 'Instellen van wereldwijde terugbetalingen wordt beoordeeld.', action: 'Status bekijken'},
        },
        wiseGlobalReimbursementsIntro: {
            title: 'Wereldwijde terugbetalingen instellen?',
            subtitle: 'Betaal leden wereldwijd in hun eigen lokale valuta.',
            getStarted: 'Aan de slag',
            headerTitle: 'Wereldwijde terugbetalingen',
            payingReportSubtitle: 'De bankrekeningen van het bedrijf en de medewerker gebruiken verschillende valuta.',
            payingMultipleReportsSubtitle: 'Geen van deze rapporten kon worden betaald, omdat de bankrekeningen van het bedrijf en de medewerker verschillende valuta gebruiken.',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `Betalen met x${lastFour}` : 'Betalen met bankrekening'),
            description: 'Deze rapporten zijn niet met de bankrekening betaald, omdat ze wereldwijde terugbetalingen vereisen. Start het proces hieronder.',
        },
        wiseGlobalReimbursementsBanner: {title: 'Betaal mensen wereldwijd', subtitle: 'Schakel wereldwijde terugbetalingen in op je USD-rekening.'},
        wiseMoreInfoNeeded: 'Meer informatie nodig om wereldwijde terugbetalingen in te schakelen',
        globalReimbursementsEnabled: 'Wereldwijde terugbetalingen ingeschakeld',
        wiseDirectDebitRequired: 'Automatische incasso autoriseren om wereldwijde terugbetalingen in te schakelen',
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `Kaart toevoegen aan ${walletName}`,
        appleWallet: 'Apple Wallet',
        googleWallet: 'Google Wallet',
        digitalWallet: 'digitale portemonnee',
        digitalWalletCapitalized: 'Digitale portemonnee',
        approvalNeeded: ({walletName}: {walletName: string}) => `Toevoegen van ${walletName}-kaart vereist jouw goedkeuring`,
        review: 'Beoordelen',
        confirmHeading: 'Bevestig je verzoek',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) =>
            `Wil je je Expensify Kaart (eindigend op ${lastFourDigits}) toevoegen aan je ${walletName}?`,
        deny: 'Weigeren',
        confirm: 'Bevestigen',
        verifyTitle: 'Laten we controleren of jij het bent',
        enterSecurityCode: (contactMethod: string) =>
            `Voer de beveiligingscode in die is verzonden naar ${contactMethod} om dit verzoek te bevestigen. Die zou binnen een à twee minuten moeten aankomen.`,
        successHeading: 'Gelukt!',
        successDescription: ({walletName}: {walletName: string}) => `Je kaart is nu actief en klaar voor gebruik in je ${walletName}.`,
        deniedHeading: 'Verzoek geweigerd',
        deniedDescription: ({walletName}: {walletName: string}) => `Je kaart is niet toegevoegd aan je ${walletName}.`,
    },
    cardPage: {
        expensifyCard: 'Expensify Kaart',
        expensifyTravelCard: 'Expensify Travel Card',
        availableSpend: 'Resterende limiet',
        smartLimit: {
            name: 'Slimme limiet',
            title: (formattedLimit: string) => `Je kunt tot ${formattedLimit} uitgeven met deze kaart, en de limiet wordt opnieuw ingesteld zodra je ingediende uitgaven zijn goedgekeurd.`,
        },
        fixedLimit: {
            name: 'Vast limiet',
            title: (formattedLimit: string) => `Je kunt tot ${formattedLimit} uitgeven met deze kaart, daarna wordt hij gedeactiveerd.`,
        },
        monthlyLimit: {
            name: 'Maandlimiet',
            title: (formattedLimit: string) => `Je kunt met deze kaart tot ${formattedLimit} per maand uitgeven. De limiet wordt op de 1e dag van elke kalendermaand opnieuw ingesteld.`,
        },
        virtualCardNumber: 'Nummer van virtuele kaart',
        travelCardCvv: 'Reiskaart-CVV',
        physicalCardNumber: 'Fysiek kaartnummer',
        physicalCardPin: 'Pincode',
        getPhysicalCard: 'Fysieke kaart aanvragen',
        reportFraud: 'Fraude met virtuele kaart melden',
        reportTravelFraud: 'Reisbetaalkaartfraude melden',
        reviewTransaction: 'Transactie controleren',
        suspiciousBannerTitle: 'Verdachte transactie',
        suspiciousBannerDescription: 'We hebben verdachte transacties op je kaart opgemerkt. Tik hieronder om ze te bekijken.',
        cardLocked: 'Je kaart is tijdelijk geblokkeerd terwijl ons team het account van je bedrijf controleert.',
        markTransactionsAsReimbursable: 'Transacties markeren als terugbetaalbaar',
        markTransactionsDescription: 'Indien ingeschakeld, worden transacties die van deze kaart zijn geïmporteerd standaard als vergoedbaar gemarkeerd.',
        csvCardDescription: 'CSV-import',
        cardDetails: {
            cardNumber: 'Nummer van virtuele kaart',
            expiration: 'Vervaldatum',
            cvv: 'CVV',
            address: 'Adres',
            reveal: 'Weergeven',
            revealDetails: 'Details weergeven',
            revealCvv: 'CVV weergeven',
            copyCardNumber: 'Kaartnummer kopiëren',
            copyCvv: 'CVV kopiëren',
            updateAddress: 'Adres bijwerken',
        },
        cardAddedToWallet: ({platform}: {platform: 'Google' | 'Apple'}) => `Toegevoegd aan ${platform}-wallet`,
        cardAddedToWalletPage: {
            title: 'Alles is klaar!',
            description: 'Je kaart is toegevoegd aan Apple Wallet.',
            firstSupportingText: 'Apple Pay is een eenvoudigere manier om te betalen in winkels, in apps en online met je iPhone, Apple Watch, iPad en Mac.',
            secondSupportingText: 'Gebruik Apple Pay waar je deze\nsymbolen ziet.',
            applePayMark: 'Apple Pay',
            contactlessMark: 'Contactloos betalen',
            buttonText: 'Begrepen',
        },
        cardDetailsLoadingFailure: 'Er is een fout opgetreden bij het laden van de kaartgegevens. Controleer je internetverbinding en probeer het opnieuw.',
        validateCardTitle: 'We willen zeker weten dat jij het bent',
        enterSecurityCode: (contactMethod: string) =>
            `Voer de beveiligingscode in die naar ${contactMethod} is gestuurd om je kaartgegevens te bekijken. Deze zou binnen één à twee minuten moeten aankomen.`,
        unexpectedError: 'Er is een fout opgetreden bij het ophalen van de gegevens van je Expensify-kaart. Probeer het opnieuw.',
        cardFraudAlert: {
            confirmButtonText: 'Ja, dat doe ik',
            reportFraudButtonText: 'Nee, ik was het niet',
            clearedMessage: ({cardLastFour}: {cardLastFour: string}) =>
                `heeft de verdachte activiteit gewist en kaart x${cardLastFour} opnieuw geactiveerd. Alles klaar om weer te declareren!`,
            deactivatedMessage: ({cardLastFour}: {cardLastFour: string}) => `heeft de kaart met eindigend op ${cardLastFour} gedeactiveerd`,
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
            }) => `verdachte activiteit vastgesteld op kaart eindigend op ${cardLastFour}. Herken je deze afschrijving?

${amount} voor ${merchant} - ${date}`,
        },
        setYourPin: 'Stel je pincode in.',
        confirmYourPin: 'Bevestig je pincode.',
        changeYourPin: 'Voer een nieuwe pincode in voor je kaart.',
        confirmYourChangedPin: 'Bevestig je nieuwe pincode.',
        pinMustBeFourDigits: 'Pincode moet precies 4 cijfers bevatten.',
        invalidPin: 'Kies alsjeblieft een veiligere pincode.',
        pinMismatch: 'Pincodes komen niet overeen. Probeer het opnieuw.',
        revealPin: 'Pincode weergeven',
        hidePin: 'Pincode verbergen',
        pin: 'Pincode',
        changePin: 'Pincode wijzigen',
        pinChanged: 'Pincode gewijzigd!',
        pinChangedHeader: 'Pincode gewijzigd',
        pinChangedDescription: 'Je bent helemaal klaar om je pincode te gebruiken.',
        changePinAtATM: 'Wijzig je pincode bij elke geldautomaat',
        changePinAtATMDescription: 'Dit is vereist in jouw regio. <concierge-link>Neem contact op met Concierge</concierge-link> als je vragen hebt.',
        freezeCard: 'Kaart blokkeren',
        unfreeze: 'Deblokkeren',
        unfreezeCard: 'Kaart deblokkeren',
        askToUnfreeze: 'Vraag om deblokkering',
        freezeDescription: 'Een geblokkeerde kaart kan niet worden gebruikt voor aankopen en transacties. Je kunt deze op elk moment deblokkeren.',
        unfreezeDescription: 'Door deze kaart te deblokkeren worden aankopen en transacties weer toegestaan. Ga alleen verder als je zeker weet dat de kaart veilig is om te gebruiken.',
        frozen: 'Geblokkeerd',
        youFroze: ({date}: {date: string}) => `Je hebt deze kaart op ${date} geblokkeerd.`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person} heeft deze kaart op ${date} geblokkeerd.`,
        frozenByAdminPrefix: ({date}: {date: string}) => `Deze kaart is op ${date} bevroren door `,
        frozenByAdminNeedsUnfreezePrefix: 'Deze kaart is bevroren door ',
        frozenByAdminNeedsUnfreezeSuffix: '. Neem contact op met een beheerder om deze te deblokkeren.',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `Deze kaart is bevroren door ${person}. Neem contact op met een beheerder om deze te deblokkeren.`,
        spendRules: 'Bestedingsregels',
        editSpendRules: 'Uitgavenregels bewerken',
        cardUnblocked: 'Kaart gedeblokkeerd!',
        cardUnblockedDescription: 'Mogelijk wordt je de volgende keer dat je een aankoop doet gevraagd om je kaart in de lezer te steken.',
        pinBlocked: 'Je kaart is geblokkeerd vanwege onjuiste pincode-invoer.',
        unblock: 'Deblokkeren',
        unblockCard: 'Kaart deblokkeren',
    },
    workflowsPage: {
        workflowTitle: 'Uitgaven',
        workflowDescription: 'Configureer een workflow vanaf het moment dat uitgaven plaatsvinden, inclusief goedkeuring en betaling.',
        submissionFrequency: 'Inzendingen',
        submissionFrequencyDescription: 'Kies een aangepast schema voor het indienen van uitgaven.',
        submissionFrequencyDateOfMonth: 'Dag van de maand',
        disableApprovalPromptDescription: 'Het uitschakelen van goedkeuringen verwijdert alle bestaande goedkeuringsworkflows.',
        addApprovalsTitle: 'Goedkeuringen',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `de uitgaven van ${members}, en de goedkeurder is ${approvers}`,
        addApprovalButton: 'Goedkeuringsworkflow toevoegen',
        loadMoreWorkflows: ({count}: {count: number}) => `${count} meer laden`,
        editWorkflowAction: 'Bewerken',
        findWorkflow: 'Workflow zoeken',
        addApprovalTip: 'Deze standaardworkflow is van toepassing op alle leden, tenzij er een specifiekere workflow bestaat.',
        approver: 'Fiatteur',
        addApprovalsDescription: 'Extra goedkeuring vereisen voordat je een betaling autoriseert.',
        makeOrTrackPaymentsTitle: 'Betalingen',
        makeOrTrackPaymentsDescription: 'Voeg een gemachtigde betaler toe voor betalingen die in Expensify worden gedaan of volg betalingen die elders zijn gedaan.',
        collectEmployeeBankDetails: 'Bankrekeninggegevens verzamelen',
        collectEmployeeBankDetailsDescription: 'Verzamel bankgegevens van werkruimteleden, zodat je ze buiten Expensify kunt terugbetalen.',
        disablePaymentsTitle: 'Betalingen uitschakelen?',
        disablePaymentsPrompt: 'Hiermee verwijder je al je betaalinstellingen.',
        businessBankAccountCountries: 'Landen met zakelijke bankrekeningen',
        businessBankAccountCountriesDescription: 'Werknemers in deze landen geven lokale overboekingsgegevens op. Iedereen daarbuiten geeft internationale overschrijvingsgegevens op.',
        businessBankAccountCountriesError: 'Het bijwerken van je terugbetalingslanden is mislukt. Probeer het opnieuw.',
        customApprovalWorkflowEnabled:
            '<muted-text-label>Er is een aangepaste goedkeuringsworkflow ingeschakeld voor deze workspace. Neem contact op met je <account-manager-link>Accountmanager</account-manager-link> of <concierge-link>Concierge</concierge-link> om deze workflow te bekijken of te wijzigen.</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            '<muted-text-label>Er is een aangepast goedkeuringsproces ingeschakeld voor deze workspace. Neem contact op met <concierge-link>Concierge</concierge-link> om dit proces te bekijken of te wijzigen.</muted-text-label>',
        editor: {
            submissionFrequency: 'Kies hoelang Expensify moet wachten voordat foutloze uitgaven worden gedeeld.',
        },
        frequencyDescription: 'Kies hoe vaak je onkosten automatisch wilt laten indienen, of maak het handmatig',
        frequencies: {
            instant: 'DirectOnmiddellijk',
            weekly: 'Wekelijks',
            monthly: 'Maandelijks',
            twiceAMonth: 'Twee keer per maand',
            byTrip: 'Per reis',
            manually: 'Handmatig',
            daily: 'Dagelijks',
            lastDayOfMonth: 'Laatste dag van de maand',
            lastBusinessDayOfMonth: 'Laatste werkdag van de maand',
            ordinals: {
                '1': 'Eerste',
                '2': 'Tweede',
                '3': 'Derde',
                '4': 'Vierde',
                '5': 'Vijfde',
                '6': 'Zesde',
                '7': 'Zevende',
                '8': 'Achtste',
                '9': 'Negende',
                '10': 'Tiende',
            },
            lastMondayOfMonth: 'Afgelopen maandag',
            lastTuesdayOfMonth: 'Afgelopen dinsdag',
            lastWednesdayOfMonth: 'Afgelopen woensdag',
            lastThursdayOfMonth: 'Afgelopen donderdag',
            lastFridayOfMonth: 'Afgelopen vrijdag',
            lastSaturdayOfMonth: 'Afgelopen zaterdag',
            lastSundayOfMonth: 'Afgelopen zondag',
        },
        approverInMultipleWorkflows: 'Dit lid behoort al tot een andere goedkeuringsworkflow. Alle updates hier worden daar ook doorgevoerd.',
        approverNotWorkspaceMember: 'Deze fiatteur is geen lid meer van de workspace. Kies een nieuwe fiatteur of verwijder deze workflow.',
        defaultWorkflowApproverNotWorkspaceMember: 'Deze fiatteur is geen lid meer van de workspace. Kies een nieuwe fiatteur.',
        overLimitAmountBelowPreviousApprover: 'Voer een rapporttotaal in dat minstens zo hoog is als dat van de vorige fiatteur.',
        overLimitAmountAboveNextApprover: 'Voer een rapporttotaal in dat niet hoger is dan dat van de volgende fiatteur.',
        approverCircularReference: (name1: string, name2: string) =>
            `<strong>${name1}</strong> keurt al rapporten goed voor <strong>${name2}</strong>. Kies een andere fiatteur om een cirkelstroom te voorkomen.`,
        emptyContent: {
            title: 'Geen leden om weer te geven',
            expensesFromSubtitle: 'Alle werkruimteleden behoren al tot een bestaande goedkeuringsworkflow.',
            approverSubtitle: 'Alle fiatteurs behoren tot een bestaand workflow.',
            bulkApproverSubtitle: 'Geen goedkeurders komen overeen met de criteria voor de geselecteerde rapporten.',
        },
        configureViaProvider: ({provider}: {provider: string}) => `Configureren via ${provider}.`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) =>
            `Goedkeuringen worden beheerd door je ${provider}-integratie. Ga naar je ${provider}-verbindingsinstellingen om je goedkeuringsworkflow bij te werken.`,
        goToProviderSettings: ({provider}: {provider: string}) => `Ga naar ${provider}-instellingen`,
        approverFromProvider: ({provider}: {provider: string}) => `van ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `Als het rapport hoger is dan ${amount}`,
        finalApprover: 'Laatste fiatteur',
        approvalForkTooltip: 'Er is een probleem met deze workflow. Klik om te bekijken.',
        manager: 'Manager',
        submitFrequency: 'Frequentie van indienen',
        submitOn: 'Indienen op',
        dayOfTheWeek: 'Dag van de week',
        dayOfTheMonth: 'Dag van de maand',
        firstSubmission: 'Eerste indiening',
        secondSubmission: 'Tweede indiening',
        submissionDatesOrderError: 'De eerste indieningsdatum moet vóór de tweede indieningsdatum liggen',
        daysOfWeek: {monday: 'maandag', tuesday: 'dinsdag', wednesday: 'woensdag', thursday: 'donderdag', friday: 'vrijdag', saturday: 'zaterdag', sunday: 'zondag'},
        frequencySummary: {
            weekly: {
                monday: 'Wekelijks op maandag',
                tuesday: 'Wekelijks op dinsdag',
                wednesday: 'Wekelijks op woensdag',
                thursday: 'Wekelijks op donderdag',
                friday: 'Wekelijks op vrijdag',
                saturday: 'Wekelijks op zaterdag',
                sunday: 'Wekelijks op zondag',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `Twee keer per maand op de ${firstDay} en ${secondDay}`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `Twee keer per maand op de ${firstDay} en de laatste dag`,
            monthly: ({day}: {day: string}) => `Maandelijks op de ${day}`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: 'Maandelijks op de laatste dag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: 'Maandelijks op de laatste werkdag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'Maandelijks op de laatste maandag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'Maandelijks op de laatste dinsdag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'Maandelijks op de laatste woensdag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'Maandelijks op de laatste donderdag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'Maandelijks op de laatste vrijdag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'Maandelijks op de laatste zaterdag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'Maandelijks op de laatste zondag',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Declaraties worden ingediend zodra ze zijn aangemaakt',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Rapporten worden ingediend na twee dagen zonder uitgaven',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Rapporten blijven concept totdat een lid ze indient',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Declaraties worden direct na het aanmaken ingediend.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) =>
                `Rapporten worden elke dag automatisch ingediend, op basis van de <a href="${timezoneLink}">werkruimte‑tijdzone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Rapporten worden elke week automatisch ingediend, gebaseerd op de <a href="${timezoneLink}">tijdzone van de werkruimte</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Rapporten worden twee keer per maand automatisch ingediend, op basis van de <a href="${timezoneLink}">tijdzone van de workspace</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Rapporten worden elke maand automatisch ingediend, gebaseerd op de <a href="${timezoneLink}">tijdzone van de workspace</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Rapporten worden ingediend na twee volledige dagen zonder nieuwe uitgaven.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Rapporten blijven concept totdat een lid ze indient.',
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: 'Indienfrequentie kon niet worden gewijzigd. Probeer het opnieuw of neem contact op met support.',
    },
    workflowsCurrencyConversionFeesPage: {
        title: 'Valutaomrekeningskosten',
        subtitle:
            'Bij vergoedingen in een andere valuta kunnen omrekeningskosten van toepassing zijn. Selecteer hieronder wie de kosten betaalt. Dit geldt alleen voor grensoverschrijdende omrekeningen.',
        companyPays: 'Bedrijf betaalt',
        employeePays: 'Werknemer betaalt',
        errorMessage: 'De voorkeur voor valutaomrekeningskosten kon niet worden gewijzigd. Probeer het opnieuw of neem contact op met support.',
    },
    workflowsCreateApprovalsPage: {
        title: 'Bevestigen',
        header: 'Voeg meer fiatteurs toe of bevestig',
        additionalApprover: 'Extra fiatteur',
        submitButton: 'Workflow toevoegen',
    },
    workflowsEditApprovalsPage: {
        chooseWorkflow: 'Kies workflow',
        createNewWorkflow: 'Nieuwe workflow maken',
        memberNewWorkflowHeader: 'Voeg meer fiatteurs toe en bevestig.',
        createNewWorkflowDescription: ({member, approver}: {member: string; approver: string}) => `Voeg een nieuwe workflow toe voor ${member} met ${approver} als eerste fiatteur.`,
        chooseWorkflowDescription: ({approver, member}: {approver: string; member: string}) =>
            `${approver} is de eerste goedkeurder in meer dan één workflow. Kies degene waar ${member} zich bij moet aansluiten.`,
        memberChangeDescription: ({member}: {member: string}) => `Als je de eerste fiatteur wijzigt, wordt alleen ${member} naar een andere workflow verplaatst.`,
        memberJoinWorkflowDescription: ({member}: {member: string}) => `${member} neemt deel aan deze workflow.`,
        memberNewWorkflowDescription: ({member}: {member: string}) => `${member} gaat over naar deze nieuwe workflow.`,
        title: 'Goedkeuringsworkflow bewerken',
        deleteTitle: 'Goedkeuringsworkflow verwijderen',
        deletePrompt: 'Weet je zeker dat je deze goedkeuringsworkflow wilt verwijderen? Alle leden zullen daarna de standaardworkflow volgen.',
        hiddenRoutesTitle: 'Sommige rapporten worden anders gerouteerd',
        hiddenRoutesPrompt:
            'Deze workflow is ingesteld met fiatteurs die sommige rapporten, afhankelijk van het totaalbedrag, naar andere fiatteurs doorsturen. Als je dit opslaat, blijven alleen de hier getoonde fiatteurs behouden, zodat elk rapport via hen loopt.',
    },
    workflowsExpensesFromPage: {
        title: 'Uitgaven vanaf',
        header: 'Wanneer de volgende leden onkosten indienen:',
        memberAlreadyInWorkflowTitle: 'Lid bevindt zich al in een workflow',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName} bevindt zich al in een goedkeuringsworkflow die indient bij ${approverName}. Door het lid hier toe te voegen, wordt het naar deze workflow verplaatst.`,
        moveEveryoneToThisWorkflowTitle: 'Verplaats iedereen naar deze workflow',
        moveEveryoneToThisWorkflowPrompt:
            'Je staat op het punt om iedereen naar deze nieuwe goedkeuringsworkflow te verplaatsen. Als je deze opslaat, worden alle andere goedkeuringsworkflows verwijderd. Deze actie kan niet ongedaan worden gemaakt.',
    },
    workflowsApproverPage: {
        genericErrorMessage: 'De fiatteur kon niet worden gewijzigd. Probeer het opnieuw of neem contact op met support.',
        title: 'Stel fiatteur in',
        setFirstApprover: 'Stel eerste fiatteur in',
        addApprover: 'Fiatteur toevoegen',
        description: 'Deze persoon keurt de declaraties goed.',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `Wanneer moet ${approverName} goedkeuren?`,
        always: 'Altijd',
        overSetAmount: 'Alleen voor rapporten boven een vastgesteld bedrag',
        reportTotal: 'Rapporttotaal',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} keurt alleen rapporten boven ${amount} goed.`,
        removeApprover: 'Fiatteur verwijderen',
        next: 'Volgende',
        enterAmountError: 'Voer een geldig bedrag in',
    },
    workflowsApprovalForkPage: {
        title: 'Goedkeuringsvertakking',
        description: () => ({
            one: 'Deze workflow heeft een vertakking in de goedkeuringsworkflow uit Expensify Classic overgenomen die afwijkt van de geconfigureerde workflow.',
            other: 'Deze workflow heeft vertakkingen in de goedkeuringsworkflow uit Expensify Classic overgenomen die afwijken van de geconfigureerde workflow.',
        }),
        forkNumber: ({number}: {number: number}) => `Vertakking ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> keurt rapporten goed in deze workflow.`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) =>
            `<strong>${approver}</strong> keurt rapporten boven ${amount} goed in deze workflow.`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> keurt rapporten van <strong>${sender}</strong> ${range} goed.`
                : `<strong>${approver}</strong> keurt rapporten van <strong>${sender}</strong> goed.`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> keurt de rapporten ${range} definitief goed.` : `<strong>${approver}</strong> keurt de rapporten definitief goed.`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> keurt de rapporten van <strong>${sender}</strong> ${range} definitief goed.`
                : `<strong>${approver}</strong> keurt de rapporten van <strong>${sender}</strong> definitief goed.`,
        underAmount: ({amount}: {amount: string}) => `onder ${amount}`,
        overAmount: ({amount}: {amount: string}) => `boven ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `tussen ${lowerAmount} en ${upperAmount}`,
        removeFork: 'Vertakking verwijderen',
        removeForks: 'Vertakkingen verwijderen',
    },
    workflowsPayerPage: {
        title: 'Geautoriseerde betaler',
        genericErrorMessage: 'De gemachtigde betaler kon niet worden gewijzigd. Probeer het opnieuw.',
        admins: 'Beheerders',
        payer: 'Betaler',
        paymentAccount: 'Betaalrekening',
        shareBankAccount: {
            shareTitle: 'Bankrekeningtoegang delen?',
            shareDescription: ({admin}: {admin: string}) => `U moet bankrekeningtoegang delen met ${admin} om hem/haar de betaler te maken.`,
            validationTitle: 'Bankrekening wacht op validatie',
            validationDescription: ({admin}: {admin: string}) =>
                `U moet deze bankrekening <a href="#">valideren</a>. Zodra dat is gedaan, kunt u de toegang tot de bankrekening delen met ${admin} om hem/haar de betaler te maken.`,
            errorTitle: 'Betaler kan niet worden gewijzigd',
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} heeft geen toegang tot deze bankrekening, dus je kunt hem/haar niet als betaler instellen. <a href="#">Chat met ${owner}</a> als de bankrekening gedeeld moet worden.`,
        },
    },
    reportFraudPage: {
        title: 'Fraude met virtuele kaart melden',
        description:
            'Als de gegevens van je virtuele kaart zijn gestolen of gecompromitteerd, deactiveren we je bestaande kaart permanent en geven we je een nieuwe virtuele kaart met een nieuw nummer.',
        deactivateCard: 'Kaart deactiveren',
        reportVirtualCardFraud: 'Fraude met virtuele kaart melden',
    },
    reportFraudConfirmationPage: {
        title: 'Kaartfraude gemeld',
        description: 'We hebben je bestaande kaart permanent gedeactiveerd. Wanneer je teruggaat om je kaartgegevens te bekijken, heb je een nieuwe virtuele kaart beschikbaar.',
        descriptionCardNotReplaced: 'Je kaart is permanent gedeactiveerd. Neem contact op met een beheerder om een nieuwe kaart uit te geven.',
        buttonText: 'Begrepen, dank je!',
    },
    activateCardPage: {
        activateCard: 'Kaart activeren',
        pleaseEnterLastFour: 'Voer de laatste vier cijfers van je kaart in.',
        activatePhysicalCard: 'Fysieke kaart activeren',
        error: {
            thatDidNotMatch: 'Dat komt niet overeen met de laatste 4 cijfers van je kaart. Probeer het opnieuw.',
        },
        fillInAllDetails: 'Vul alle gegevens hieronder in',
    },
    getPhysicalCard: {
        header: 'Fysieke kaart aanvragen',
        nameMessage: 'Voer je voor- en achternaam in, zoals deze op je kaart wordt weergegeven.',
        legalName: 'Wettelijke naam',
        legalFirstName: 'Juridische voornaam',
        legalLastName: 'Wettelijke achternaam',
        phoneMessage: 'Vul je telefoonnummer in.',
        phoneNumber: 'Telefoonnummer',
        address: 'Adres',
        addressMessage: 'Voer je verzendadres in.',
        streetAddress: 'Straatadres',
        city: 'Stad',
        state: 'Status',
        zipPostcode: 'Postcode',
        country: 'Land',
        confirmMessage: 'Bevestig hieronder uw gegevens.',
        estimatedDeliveryMessage: 'Je fysieke kaart wordt binnen 2–3 werkdagen bezorgd.',
        next: 'Volgende',
        getPhysicalCard: 'Fysieke kaart aanvragen',
        shipCard: 'Kaart verzenden',
    },
    transferAmountPage: {
        transfer: (amount: string) => `Overboeken${amount ? ` ${amount}` : ''}`,
        instant: 'Direct (betaalpas)',
        instantSummary: (rate: string, minAmount: string) => `${rate}% vergoeding (minimum ${minAmount})`,
        ach: '1-3 werkdagen (bankrekening)',
        achSummary: 'Geen kosten',
        whichAccount: 'Welke rekening?',
        fee: 'Kosten',
        transferSuccess: 'Overboeking voltooid!',
        transferDetailBankAccount: 'Je geld zou binnen 1-3 werkdagen moeten aankomen.',
        transferDetailDebitCard: 'Je geld zou direct moeten aankomen.',
        failedTransfer: 'Je saldo is nog niet volledig vereffend. Maak een overboeking naar een bankrekening.',
        notHereSubTitle: 'Gelieve je saldo over te boeken vanaf de portemonneepagina',
        goToWallet: 'Ga naar Wallet',
    },
    chooseTransferAccountPage: {
        chooseAccount: 'Account kiezen',
    },
    paymentMethodList: {
        addPaymentMethod: 'Betaalmethode toevoegen',
        addNewDebitCard: 'Nieuwe debitcard toevoegen',
        addNewBankAccount: 'Nieuwe bankrekening toevoegen',
        accountLastFour: 'Eindigend op',
        cardLastFour: 'Kaart eindigend op',
        addFirstPaymentMethod: 'Voeg een betaalmethode toe om rechtstreeks in de app betalingen te versturen en te ontvangen.',
        defaultPaymentMethod: 'Standaard',
    },
    agentsPage: {
        title: 'Agenten',
        subtitle: `<muted-text>Agents verwerken je workflows voor je, zodat je uren per dag terugkrijgt. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Meer informatie</a>.</muted-text>`,
        findAgent: 'Agent zoeken',
        deleteAgentsTitle: () => ({
            one: 'Agent verwijderen',
            other: 'Agents verwijderen',
        }),
        deleteAgentsMessage: () => ({
            one: 'Weet je zeker dat je deze agent wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.',
            other: 'Weet je zeker dat je deze agents wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.',
        }),
        newAgent: 'Nieuwe medewerker',
        emptyAgents: {
            title: 'Geen agents aangemaakt',
            subtitle: `<muted-text><centered-text>Stop met dingen handmatig doen. Geef een agent instructies en bespaar jezelf veel tijd. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Meer informatie</a>.</centered-text></muted-text>`,
        },
        error: {
            genericAdd: 'Er was een probleem bij het toevoegen van deze agent',
            genericUpdate: 'Er is een probleem opgetreden bij het bijwerken van deze agent',
            updateName: 'Er is een probleem opgetreden bij het bijwerken van de naam van deze agent',
            updatePrompt: 'Er is een probleem opgetreden bij het bijwerken van de instructies van deze agent',
            updateAvatar: 'Er is een probleem opgetreden bij het bijwerken van de avatar van deze agent',
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} heeft de instructies van deze agent bijgewerkt.\nVorige instructies:\n${previousPrompt}\nNieuwe instructies:\n${newPrompt}`,
    newAgentPage: {
        title: 'Nieuwe agent',
        buildCustomAgent: 'Eigen agent bouwen',
        orStartWithTemplate: 'Of begin met een sjabloon:',
        role: 'Agent',
        emptyTemplatesTitle: 'Nog geen sjablonen',
        emptyTemplatesSubtitle: 'Maak een aangepaste agent om te beginnen.',
    },
    addAgentPage: {
        title: 'Eigen agent bouwen',
        agentName: 'Naam medewerker',
        instructions: 'Schrijf aangepaste instructies',
        createAgent: 'Agent aanmaken',
        editAvatar: 'Profielavatar wisselen',
        defaultAgentName: (displayName: string) => `Agent van ${displayName}`,
        defaultPrompt:
            'Stel voor elk hotelverblijf de omschrijving in op de stad die ik heb bezocht.\n\nStel voor elke ritdeeldienst de omschrijving in op "Reis voor klant".\n\nPlaats een opmerking bij elke maaltijd boven de $100 met de vraag wie erbij was.\n\nMarkeer elke uitgave zonder bon, zodat ik er een kan toevoegen voordat ik indien.',
        copilotNote: 'Deze agent wordt toegevoegd als Copilot met volledige toegang tot je account, zodat hij namens jou kan handelen.',
    },
    editAgentPage: {
        title: 'Agent bewerken',
        agentName: 'Naam medewerker',
        instructions: 'Aangepaste instructies schrijven',
        chatWithAgent: 'Chat met agent',
        viewAgentHistory: 'Agentgeschiedenis bekijken',
        copilotIntoAccount: 'Copilot in account',
        deleteAgent: 'Agent verwijderen',
        deleteAgentTitle: 'Agent verwijderen?',
        deleteAgentMessage: 'Weet je zeker dat je deze agent wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.',
    },
    editAgentAvatarPage: {title: 'Avatar bewerken'},
    editAgentNamePage: {title: 'Naam medewerker'},
    editAgentPromptPage: {title: 'Aangepaste instructies schrijven', error: {emptyPrompt: 'Voer instructies in voor je medewerker.'}},
    expenseRulesPage: {
        title: 'Declaratieregels',
        findRule: 'Regel zoeken',
        emptyRules: {title: 'Nog geen regels', subtitle: 'Voeg een regel toe om onkostendeclaraties te automatiseren.'},
        changes: {
            billableUpdate: (value: boolean) => `Declaratie ${value ? 'factureerbaar' : 'niet-factureerbaar'} bijwerken`,
            categoryUpdate: (value: string) => `Categorie bijwerken naar ‘${value}’`,
            commentUpdate: (value: string) => `Beschrijving bijgewerkt naar "${value}"`,
            merchantUpdate: (value: string) => `Winkel wijzigen in "${value}"`,
            reimbursableUpdate: (value: boolean) => `Uitgave ${value ? 'vergoedbaar' : 'niet-vergoedbaar'} bijwerken`,
            tagUpdate: (value: string) => `Label bijwerken naar "${value}"`,
            taxUpdate: (value: string) => `Belastingtarief bijwerken naar ‘${value}’`,
            billable: (value: boolean) => `declaratie ${value ? 'factureerbaar' : 'niet-factureerbaar'}`,
            category: (value: string) => `categorie naar "${value}"`,
            comment: (value: string) => `beschrijving naar "${value}"`,
            merchant: (value: string) => `handelaar naar "${value}"`,
            reimbursable: (value: boolean) => `uitgave ${value ? 'vergoedbaar' : 'niet-vergoedbaar'}`,
            tag: (value: string) => `tag naar "${value}"`,
            tax: (value: string) => `belastingtarief naar „${value}”`,
            report: (value: string) => `toevoegen aan een rapport met de naam "${value}"`,
        },
        newRule: 'Nieuwe regel',
        addRule: {
            title: 'Regel toevoegen',
            expenseContains: 'Als de uitgave bevat:',
            applyUpdates: 'Pas deze updates vervolgens toe:',
            merchantHint: 'Typ . om een regel te maken die van toepassing is op alle aanbieders',
            addToReport: 'Toevoegen aan een rapport met de naam',
            createReport: 'Maak indien nodig een rapport',
            applyToExistingExpenses: 'Toepassen op bestaande niet-ingediende uitgaven',
            confirmError: 'Voer handelaar in en pas minstens één wijziging toe',
            confirmErrorMerchant: 'Voer handelaar in',
            confirmErrorUpdate: 'Pas ten minste één wijziging toe',
            saveRule: 'Regel opslaan',
        },
        editRule: {
            title: 'Regel bewerken',
        },
        deleteRule: {
            deleteSingle: 'Regel verwijderen',
            deleteMultiple: 'Regels verwijderen',
            deleteSinglePrompt: 'Weet je zeker dat je deze regel wilt verwijderen?',
            deleteMultiplePrompt: 'Weet je zeker dat je deze regels wilt verwijderen?',
        },
        subtitle: 'Deze regels zijn van toepassing op je uitgaven.',
    },
    preferencesPage: {
        appSection: {
            title: 'App-voorkeuren',
        },
        distanceSection: {title: 'Afstandsvoorkeuren'},
        testSection: {
            title: 'Testvoorkeuren',
            subtitle: 'Instellingen om de app te debuggen en testen op staging.',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: 'Ontvang relevante functiewijzigingen en Expensify-nieuws',
        muteAllSounds: 'Alle geluiden van Expensify dempen',
    },
    priorityModePage: {
        priorityMode: 'Prioriteitsmodus',
        explainerText: 'Kies of je je wilt #focussen op alleen ongelezen en vastgezette chats, of alles wilt weergeven met de meest recente en vastgezette chats bovenaan.',
        priorityModes: {
            default: {
                label: 'Meest recent',
                description: 'Toon alle chats gesorteerd op meest recent',
            },
            gsd: {
                label: '#focus',
                description: 'Toon alleen ongelezen, alfabetisch gesorteerd',
            },
        },
    },
    focusModeUpdateModal: {
        title: 'Welkom in #focus-modus!',
        prompt: (priorityModePageUrl: string) =>
            `Blijf op de hoogte door alleen ongelezen chats of chats te zien die je aandacht nodig hebben. Geen zorgen, je kunt dit op elk moment wijzigen in de <a href="${priorityModePageUrl}">instellingen</a>.`,
    },
    inboxTabs: {
        all: 'Alles',
        todo: 'Te doen',
        unread: 'Ongelezen',
        markAllAsRead: 'Alles als gelezen markeren',
        markAllAsReadConfirmationPrompt: 'Weet je zeker dat je alle chats als gelezen wilt markeren?',
        markAllTodosAsReadConfirmationPrompt: 'Weet je zeker dat je alle openstaande chats als gelezen wilt markeren?',
    },
    reportDetailsPage: {
        inWorkspace: (policyName: string) => `in ${policyName}`,
        generatingPDF: 'PDF genereren',
        waitForPDF: 'Even geduld terwijl we de pdf genereren.',
        errorPDF: 'Er is een fout opgetreden bij het genereren van je PDF',
        successPDF: 'Je PDF is gegenereerd! Als het niet automatisch is gedownload, gebruik dan de knop hieronder.',
        goToRoom: 'Ga naar kamer',
    },
    reportDescriptionPage: {
        roomDescription: 'Kamerbeschrijving',
        roomDescriptionOptional: 'Kamerbeschrijving (optioneel)',
        explainerText: 'Stel een aangepaste beschrijving voor de kamer in.',
    },
    groupChat: {
        lastMemberTitle: 'Let op!',
        lastMemberWarning: 'Omdat jij de laatste persoon hier bent, wordt deze chat ontoegankelijk voor alle leden als je vertrekt. Weet je zeker dat je wilt vertrekken?',
        defaultReportName: (displayName: string) => `Groepschat van ${displayName}`,
    },
    languagePage: {
        language: 'Taal',
        aiGenerated: 'De vertalingen voor deze taal worden automatisch gegenereerd en kunnen fouten bevatten.',
    },
    themePage: {
        theme: 'Thema',
        themes: {
            dark: {
                label: 'Donker',
            },
            light: {
                label: 'Licht',
            },
            system: {
                label: 'Apparaatinstellingen gebruiken',
            },
        },
        highContrastMode: 'Hoog contrast',
        enableHighContrast: 'Hoog contrast inschakelen',
        disableHighContrast: 'Hoog contrast uitschakelen',
        chooseThemeBelowOrSync: 'Kies hieronder een thema, of synchroniseer met de instellingen van je apparaat.',
    },
    termsOfUse: {
        terms: `<muted-text-xs>Door in te loggen ga je akkoord met de <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Servicevoorwaarden</a> en het <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacybeleid</a>.</muted-text-xs>`,
        license: `Geldtransfers worden verzorgd door ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} (NMLS ID:2017010) volgens diens <a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">licenties</a>.`,
    },
    validateCodeForm: {
        securityCodeNotReceived: 'Geen beveiligingscode ontvangen?',
        avoidScamsMessage: '<strong>Voorkom oplichting. Deel je code met niemand.</strong> Ons team zal je nooit bellen, sms’en of e-mailen om deze code te vragen.',
        enterAuthenticatorCode: 'Voer je authenticatiecode in',
        enterRecoveryCode: 'Voer uw herstelcode in',
        requiredWhen2FAEnabled: 'Vereist wanneer 2FA is ingeschakeld',
        requestNewCode: ({timeRemaining}: {timeRemaining: string}) => `Vraag een nieuwe code aan over <a>${timeRemaining}</a>`,
        requestNewCodeAfterErrorOccurred: 'Een nieuwe code aanvragen',
        timeRemainingAnnouncement: ({count}) => ({
            one: 'Resterende tijd: 1 seconde',
            other: `Resterende tijd: ${count} seconden`,
        }),
        timeExpiredAnnouncement: 'De tijd is verstreken',
        error: {
            pleaseFillSecurityCode: 'Voer je beveiligingscode in',
            tooManyAttempts: 'Te veel pogingen. Probeer het later opnieuw.',
            incorrectSecurityCode: 'Onjuiste of ongeldige beveiligingscode. Probeer het opnieuw of vraag een nieuwe code aan.',
            pleaseFillTwoFactorAuth: 'Voer je twee-factor-authenticatiecode in',
        },
        requestNewCodeAccessibilityLabel: ({count}: {count: number}) => ({
            one: 'Vraag een nieuwe code aan over 1 seconde',
            other: `Vraag een nieuwe code aan over ${count} seconden`,
        }),
    },
    passwordForm: {
        pleaseFillOutAllFields: 'Vul alle velden in',
        pleaseFillPassword: 'Voer uw wachtwoord in',
        pleaseFillTwoFactorAuth: 'Voer uw tweestapsverificatiecode in',
        enterYourTwoFactorAuthenticationCodeToContinue: 'Voer je tweeledige verificatiecode in om door te gaan',
        forgot: 'Vergeten?',
        requiredWhen2FAEnabled: 'Vereist wanneer 2FA is ingeschakeld',
        error: {
            incorrectPassword: 'Onjuist wachtwoord. Probeer het opnieuw.',
            incorrectLoginOrPassword: 'Onjuiste login of wachtwoord. Probeer het opnieuw.',
            incorrect2fa: 'Onjuiste code voor tweeledige verificatie. Probeer het opnieuw.',
            twoFactorAuthenticationEnabled: 'Je hebt 2FA ingeschakeld voor deze account. Meld je aan met je e-mailadres of telefoonnummer.',
            invalidLoginOrPassword: 'Ongeldige inlognaam of wachtwoord. Probeer het opnieuw of reset uw wachtwoord.',
            unableToResetPassword:
                'We konden uw wachtwoord niet wijzigen. Waarschijnlijk komt dit door een verlopen wachtwoordherstelslink in een oude e-mail voor wachtwoordherstel. We hebben u een nieuwe link gemaild zodat u het opnieuw kunt proberen. Controleer uw inbox en uw spammap; de e-mail zou binnen enkele minuten moeten aankomen.',
            noAccess: 'Je hebt geen toegang tot deze applicatie. Voeg je GitHub-gebruikersnaam toe om toegang te krijgen.',
            accountLocked: 'Je account is vergrendeld na te veel mislukte pogingen. Probeer het over 1 uur opnieuw.',
            fallback: 'Er is iets misgegaan. Probeer het later opnieuw.',
        },
    },
    loginForm: {
        phoneOrEmail: 'Telefoon of e-mail',
        error: {
            invalidFormatEmailLogin: 'Het ingevoerde e-mailadres is ongeldig. Corrigeer de notatie en probeer het opnieuw.',
            agentSignInBlocked: 'Je kunt niet rechtstreeks inloggen op agent-accounts. Log in met je eigen account en gebruik de agent via Copilot.',
        },
        cannotGetAccountDetails: 'Accountgegevens ophalen is mislukt. Wacht een paar minuten en probeer het opnieuw.',
        loginForm: 'Aanmeldformulier',
        notYou: (user: string) => `Niet ${user}?`,
    },
    onboarding: {
        welcome: 'Welkom!',
        welcomeSignOffTitleManageTeam: 'Zodra je de bovenstaande taken hebt afgerond, kunnen we meer functionaliteit verkennen, zoals goedkeuringsworkflows en regels!',
        welcomeSignOffTitle: 'Leuk om je te ontmoeten!',
        getStarted: 'Aan de slag',
        whatsYourName: 'Hoe heet je?',
        peopleYouMayKnow: 'Kijk of je team al in Expensify zit',
        workspaceYouMayJoin: (domain: string, email: string) =>
            `Voer de code in die is verzonden naar ${email} om te controleren of iemand van ${domain} een workspace heeft waar je lid van kunt worden.`,
        joinAWorkspace: 'Lid worden van een workspace',
        listOfWorkspaces: 'Hier is de lijst met werkruimtes waartoe je je kunt aansluiten.',
        skipForNow: 'Voorlopig overslaan',
        workspaceMemberList: ({count, policyOwner}: {count: number; policyOwner: string}) => ({
            one: `1 lid • ${policyOwner}`,
            other: `${count} leden • ${policyOwner}`,
        }),
        whereYouWork: 'Waar werk je?',
        errorSelection: 'Selecteer een optie om verder te gaan',
        purpose: {
            title: 'Wat wil je vandaag doen?',
            errorContinue: 'Druk op doorgaan om alles in te stellen',
            errorBackButton: 'Beantwoord eerst de installatievragen om de app te gebruiken',
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: 'Word lid van de werkruimte van mijn bedrijf',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: 'Declaraties indienen bij mijn werkgever',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: 'Beheer de uitgaven van mijn team',
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: 'Uitgaven voor mijn bedrijf bijhouden',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: 'Mijn persoonlijke uitgaven organiseren',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: 'Iets anders',
        },
        personalTrackGoal: {
            title: 'Wat wil je bijhouden?',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: 'Kosten voor een beleggingspand',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: 'Huishoudelijke uitgaven',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: 'Kosten voor nevenproject',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: 'Iets anders',
            somethingElsePlaceholder: 'Wat volg je?',
        },
        employees: {
            title: 'Hoeveel medewerkers heb je?',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1-4 medewerkers',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5-9 medewerkers',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10-50 medewerkers',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51-100 medewerkers',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: '101-1.000 werknemers',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: 'Meer dan 1.000 medewerkers',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5-10 medewerkers',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1-10 medewerkers',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11-50 medewerkers',
        },
        accounting: {
            title: 'Gebruikt u een boekhoudprogramma?',
            otherAccountingSoftware: 'Naam van de software',
            soon: 'Binnenkort',
            waitlistNotice: 'Als je doorgaat, kom je op de wachtlijst. Concierge stuurt je een bericht zodra deze integratie klaar is.',
            unsupportedTitle: (software: string) => `We ondersteunen „${software}” nog niet`,
            unsupportedSubtitle: 'Gebruik de knop hieronder en we bekijken of we het in de toekomst kunnen ondersteunen',
            confirmSoftware: (software: string) => `Ja, ik gebruik „${software}”`,
        },
        interestedFeatures: {
            title: 'Selecteer de functies die je wilt',
            featuresAlreadyEnabled: 'Je werkruimte heeft het volgende al ingeschakeld:',
            featureYouMayBeInterestedIn: 'Schakel extra functies in die je mogelijk interesseren:',
        },
        error: {
            requiredFirstName: 'Voer je voornaam in om door te gaan',
        },
        workEmail: {
            title: 'Wat is je zakelijke e-mailadres?',
            subtitle: 'Expensify werkt het best wanneer je je werkmail koppelt.',
            explanationModal: {
                descriptionOne: 'Stuur door naar receipts@expensify.com voor scannen',
                descriptionTwo: 'Voeg je bij je collega’s die Expensify al gebruiken',
                descriptionThree: 'Geniet van een meer gepersonaliseerde ervaring',
            },
            addWorkEmail: 'Werkmail toevoegen',
        },
        workEmailValidation: {
            title: 'Verifieer je werk-e-mailadres',
            securityCodeSent: (workEmail: string | undefined) => `Voer de beveiligingscode in die is verzonden naar ${workEmail}. Die zou binnen een of twee minuten moeten aankomen.`,
        },
        workEmailValidationError: {
            publicEmail: 'Voer een geldig zakelijk e-mailadres in van een privédomein, bijv. mitch@company.com',
            sameAsSignupEmail: 'Voer een ander e-mailadres in dan het e-mailadres waarmee je je hebt aangemeld',
            offline: 'We konden je werk-e-mailadres niet toevoegen omdat je offline lijkt te zijn',
        },
        mergeBlockScreen: {
            title: 'Werkmail kon niet worden toegevoegd',
            subtitle: (workEmail: string | undefined) => `We konden ${workEmail} niet toevoegen. Probeer het later opnieuw in Instellingen of chat met Concierge voor hulp.`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) => `Log in met ${workEmail} en voeg deze account samen via Account > Beveiliging > Accounts samenvoegen.`,
            workAccountClosedSubtitle:
                'De zakelijke account die aan dit e-mailadres is gekoppeld, is gesloten. Neem contact op met de beheerder van je bedrijf om het opnieuw te activeren, of meld je aan met een ander e-mailadres.',
            domainControlledSubtitle: (workEmail: string | undefined) => `${workEmail} is een door het domein beheerde login voor een bestaand Expensify-account.`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `Maak een [proefrit](${testDriveURL})`,
                description: ({testDriveURL}) => `[Maak een korte producttour](${testDriveURL}) om te zien waarom Expensify de snelste manier is om je onkosten te verwerken.`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `Maak een [proefrit](${testDriveURL})`,
                description: ({testDriveURL}) => `Maak een [testrit](${testDriveURL}) met ons en geef je team *3 gratis maanden Expensify!*`,
            },
            addExpenseApprovalsTask: {
                title: 'Goedkeuringen voor uitgaven toevoegen',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *Voeg onkostengoedkeuringen toe* om de uitgaven van je team te beoordelen en onder controle te houden.

                        Zo doe je dat:

                        1. Ga naar *Workspaces*.
                        2. Selecteer je workspace.
                        3. Klik op *More features*.
                        4. Schakel *Workflows* in.
                        5. Ga naar *Workflows* in de workspace-editor.
                        6. Schakel *Approvals* in.
                        7. Jij wordt ingesteld als de onkostengoedkeurder. Je kunt dit wijzigen naar elke beheerder zodra je je team uitnodigt.

                        [Breng me naar More features](${workspaceMoreFeaturesLink}).`),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[Maak](${workspaceConfirmationLink}) een workspace`,
                description: 'Maak een workspace aan en stel de instellingen in met hulp van je accountmanager!',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `Maak een [werkruimte](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *Maak een werkruimte* om uitgaven bij te houden, bonnetjes te scannen, chatten en meer.

                        1. Klik op *Werkruimtes* > *Nieuwe werkruimte*.

                        *Je nieuwe werkruimte is klaar!* [Bekijk ‘m](${workspaceSettingsLink}).`),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `[categorieën instellen](${workspaceCategoriesLink})`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *Stel categorieën in* zodat je team uitgaven kan coderen voor eenvoudige rapportage.

                        1. Klik op *Workspaces*.
                        2. Selecteer je workspace.
                        3. Klik op *Categories*.
                        4. Schakel alle categorieën uit die je niet nodig hebt.
                        5. Voeg rechtsboven je eigen categorieën toe.

                        [Breng me naar de categorie-instellingen van de workspace](${workspaceCategoriesLink}).
                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: 'Maak een uitgave',
                description: Str.dedent(`
                    *Maak een uitgave* door een bedrag in te voeren of een bon te scannen.


                    1. Klik op de knop *+*.
                    2. Kies *Uitgave maken*.
                    3. Voer een bedrag in of scan een bon.
                    4. Voeg het e-mailadres of telefoonnummer van je manager toe.
                    5. Klik op *Maken*.

                    En je bent klaar!
                `),
            },
            adminSubmitExpenseTask: {
                title: 'Maak een uitgave',
                description: Str.dedent(`
                    *Maak een uitgave* door een bedrag in te voeren of een bon te scannen.


                    1. Klik op de knop *+*.
                    2. Kies *Uitgave maken*.
                    3. Voer een bedrag in of scan een bon.
                    4. Bevestig de details.
                    5. Klik op *Maken*.

                    En je bent klaar!
                `),
            },
            trackExpenseTask: {
                title: 'Een uitgave bijhouden',
                description: Str.dedent(`
                    *Volg een uitgave* in elke valuta, of je nu een bon hebt of niet.

                    1. Klik op de knop *+*.
                    2. Kies *Uitgave maken*.
                    3. Voer een bedrag in of scan een bon.
                    4. Kies je *persoonlijke* ruimte.
                    5. Klik op *Maken*.

                    En klaar ben je! Ja, zo eenvoudig is het.
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `Verbind${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : 'naar'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'jouw' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        Verbind ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'jouw' : 'naar'} ${integrationName} voor automatische kosten­codering en synchronisatie, zodat de maandafsluiting een fluitje van een cent wordt.

                        1. Klik op *Workspaces*.
                        2. Selecteer je workspace.
                        3. Klik op *Verbindingen*.
                        4. Zoek ${integrationName}.
                        5. Klik op *Connect*.

                        [Breng me naar boekhouding](${workspaceAccountingLink}).
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `Verbind [je zakelijke kaarten](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        Koppel de kaarten die je al hebt voor automatische transactie-import, bonkoppeling en reconciliatie.

                        1. Klik op *Workspaces*.
                        2. Selecteer je workspace.
                        3. Klik op *Company cards*.
                        4. Volg de stappen om je kaarten te koppelen.

                        [Breng me naar company cards](${corporateCardLink}).`),
            },
            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `Nodig [je team uit](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Nodig je team uit* voor Expensify zodat ze vandaag nog kunnen beginnen met het bijhouden van uitgaven.

                        1. Klik op *Workspaces*.
                        2. Selecteer je workspace.
                        3. Klik op *Members* > *Invite member*.
                        4. Voer e-mails of telefoonnummers in.
                        5. Voeg een aangepast uitnodigingsbericht toe als je wilt!

                        [Breng me naar workspaceleden](${workspaceMembersLink}).
                    `),
            },
            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `Stel [categorieën](${workspaceCategoriesLink}) en [labels](${workspaceTagsLink}) in`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *Stel categorieën en labels in* zodat je team uitgaven kan coderen voor eenvoudige rapportage.

                        Importeer ze automatisch door [je boekhoudsoftware te verbinden](${workspaceAccountingLink}), of stel ze handmatig in via je [werkruimte-instellingen](${workspaceCategoriesLink}).`),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `[Tags](${workspaceTagsLink}) instellen`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        Gebruik labels om extra details aan uitgaven toe te voegen, zoals projecten, klanten, locaties en afdelingen. Als je meerdere niveaus van labels nodig hebt, kun je upgraden naar het Control-abonnement.

                        1. Klik op *Workspaces*.
                        2. Selecteer je workspace.
                        3. Klik op *More features*.
                        4. Schakel *Tags* in.
                        5. Ga naar *Tags* in de workspace-editor.
                        6. Klik op *+ Add tag* om je eigen labels te maken.

                        [Breng me naar more features](${workspaceMoreFeaturesLink}).

                    `),
            },
            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `Nodig je [boekhouder](${workspaceMembersLink}) uit`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Nodig je accountant uit* om samen te werken in je workspace en je zakelijke uitgaven te beheren.

                        1. Klik op *Workspaces*.
                        2. Selecteer je workspace.
                        3. Klik op *Members*.
                        4. Klik op *Invite member*.
                        5. Voer het e‑mailadres van je accountant in.

                        [Nodig je accountant nu uit](${workspaceMembersLink}).`),
            },
            startChatTask: {
                title: 'Begin een chat',
                description: Str.dedent(`
                    *Start een chat* met iedereen via hun e-mailadres of telefoonnummer.

                    1. Klik op de knop *+*.
                    2. Kies *Chat starten*.
                    3. Voer een e-mailadres of telefoonnummer in.

                    Als ze Expensify nog niet gebruiken, worden ze automatisch uitgenodigd.

                    Elke chat wordt ook omgezet in een e-mail of sms waar zij direct op kunnen reageren.
                `),
            },
            splitExpenseTask: {
                title: 'Een uitgave splitsen',
                description: Str.dedent(`
                    *Kosten splitsen* met één of meer personen.

                    1. Klik op de knop *+*.
                    2. Kies *Chat starten*.
                    3. Voer e-mailadressen of telefoonnummers in.
                    4. Klik in de chat op de grijze knop *+* > *Kosten splitsen*.
                    5. Maak de uitgave aan door *Handmatig*, *Scan* of *Afstand* te selecteren.

                    Voeg gerust meer details toe als je wilt, of verstuur het meteen. Zo krijg je je geld terug!
                `),
            },
            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `Controleer je [werkruimte-instellingen](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        Zo kun je je werkruimte-instellingen bekijken en bijwerken:
                        1. Klik op Werkruimtes.
                        2. Selecteer je werkruimte.
                        3. Bekijk en werk je instellingen bij.
                        [Ga naar je werkruimte.](${workspaceSettingsLink})`),
            },
            createReportTask: {
                title: 'Maak je eerste rapport',
                description: Str.dedent(`
                    Zo maak je een rapport:

                    1. Klik op de knop *+*.
                    2. Kies *Rapport maken*.
                    3. Klik op *Uitgave toevoegen*.
                    4. Voeg je eerste uitgave toe.

                    En je bent klaar!
                `),
            },
            addWorkEmailTask: {
                title: 'Voeg je werk-e-mailadres toe',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. Open [Werkmail toevoegen](${workEmailLink}).
                        2. Voer je zakelijke e-mailadres in.
                        3. Voer de code in die we je mailen.
                        4. Kies een workspace om je bij aan te sluiten, of klik op *Verzoek om lid te worden* om een verzoek naar de eigenaar van de workspace te sturen.
                    `),
            },
            validateEmailTask: {
                title: 'Bevestig je e-mailadres',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. Open [Valideer je account](${validateEmailLink}).
                        2. Voer de code in die we naar ${workEmail} hebben gestuurd.
                        3. Kies een workspace om je bij aan te sluiten, of klik op *Verzoek om lid te worden* om een verzoek naar de eigenaar van de workspace te sturen.
                    `),
            },
            joinWorkspaceTask: {
                title: 'Word lid van de workspace van je bedrijf',
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. Open [Lid worden van een werkruimte](${joinWorkspaceLink}).
                        2. Zoek je team in de lijst. Bij elk team zie je de eigenaar en hoeveel mensen erin zitten, de grootste eerst. Klik op *Meer weergeven* als je die van jou niet ziet.
                        3. Klik op *Nu deelnemen*, of op *Verzoek om deelname* als er goedkeuring van een beheerder nodig is.
                    `),
            },
        } satisfies Record<string, Pick<OnboardingTask, 'title' | 'description'>>,
        testDrive: {
            name: ({testDriveURL}: {testDriveURL?: string}) => (testDriveURL ? `Maak een [proefrit](${testDriveURL})` : 'Maak een proefrit'),
            embeddedDemoIframeTitle: 'Proefrit',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: 'Terugbetaald worden is net zo eenvoudig als een bericht sturen. Laten we de basis doornemen.',
            onboardingPersonalSpendMessage: 'Zo volg je je uitgaven in een paar klikken.',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # Je gratis proefperiode is gestart! Laten we je account instellen.
                        👋 Hoi, ik ben je Expensify accountmanager. Ik heb al een workspace aangemaakt om de bonnen en uitgaven van je team te beheren. Volg de resterende configuratiestappen hieronder om het meeste uit je 30 dagen gratis proefperiode te halen!
                    `)
                    : Str.dedent(`
                        # Je gratis proefperiode is begonnen! Laten we je account instellen.
                        👋 Hoi, ik ben je Expensify accountmanager. Nu je een workspace hebt aangemaakt, haal alles uit je gratis proefperiode van 30 dagen door de onderstaande stappen te volgen!
                    `),
            onboardingTrackWorkspaceMessage: 'Haal het meeste uit je gratis proefperiode van 30 dagen door de volgende stappen te volgen:',
            onboardingChatSplitMessage: 'Rekeningen splitsen met vrienden is net zo makkelijk als het sturen van een bericht. Zo werkt het.',
            onboardingAdminMessage: 'Leer hoe je als beheerder de werkruimte van je team beheert en je eigen onkosten indient.',
            onboardingTestDriveReceiverMessage: '*Je krijgt 3 maanden gratis! Ga hieronder aan de slag.*',
            onboardingJoinWorkspaceAddWorkEmailMessage:
                'Omdat je je wilt aansluiten bij de workspace van je bedrijf, heb ik er geen voor je aangemaakt. Voeg je zakelijke e‑mail toe en dan kijk ik welke workspaces bij jouw bedrijf je kunt joinen.',
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `Omdat je je bij de workspace van je bedrijf wilt aansluiten, heb ik er geen voor je aangemaakt. Bevestig je e-mailadres, dan kijk ik welke workspaces bij ${companyDomain} je kunt joinen.`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `Omdat je je wilt aansluiten bij de workspace van je bedrijf, heb ik er geen voor je aangemaakt. Je team bij ${companyDomain} zit al op Expensify. [Bekijk de workspaces waarbij je je kunt aansluiten.](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage:
                'Het lijkt er niet op dat je bedrijf joinbare werkruimtes heeft. Neem contact op met je beheerder en vraag of die je wil uitnodigen voor de werkruimte.',
        },
        workspace: {
            title: 'Blijf georganiseerd met een werkruimte',
            subtitle: 'Ontgrendel krachtige tools om je onkostenbeheer te vereenvoudigen, allemaal op één plek. Met een workspace kun je:',
            explanationModal: {
                descriptionOne: 'Bonnen bijhouden en ordenen',
                descriptionTwo: 'Categoriseer en tag uitgaven',
                descriptionThree: 'Rapporten maken en delen',
            },
            price: (price?: string) => `Probeer het 30 dagen gratis, upgrade daarna voor slechts <strong>${price ?? '$5'}/gebruiker/maand</strong>.`,
            createWorkspace: 'Werkruimte maken',
        },
        confirmWorkspace: {
            title: 'Werkruimte bevestigen',
            subtitle: 'Maak een workspace om bonnen bij te houden, uitgaven te vergoeden, reizen te beheren, rapporten te maken en meer — allemaal op de snelheid van chat.',
        },
        inviteMembers: {
            title: 'Leden uitnodigen',
            subtitle: 'Voeg je team toe of nodig je accountant uit. Hoe meer zielen, hoe meer vreugd!',
        },
        workEmail2FAError: 'Deze inlog is een bestaand account met Two-Factor Authentication (2FA) ingeschakeld.',
        singleSignOnError: 'Deze login is een bestaand account met SSO/SAML ingeschakeld.',
    },
    featureTraining: {
        doNotShowAgain: 'Dit niet meer tonen',
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: 'Naam mag geen speciale tekens bevatten',
            containsReservedWord: 'Naam mag de woorden Expensify of Concierge niet bevatten',
            hasInvalidCharacter: 'Naam mag geen komma of puntkomma bevatten',
            requiredFirstName: 'Voornaam mag niet leeg zijn',
        },
    },
    privatePersonalDetails: {
        enterLegalName: 'Wat is je officiële naam?',
        enterDateOfBirth: 'Wat is je geboortedatum?',
        enterAddress: 'Wat is je adres?',
        enterPhoneNumber: 'Wat is je telefoonnummer?',
        personalDetails: 'Persoonlijke gegevens',
        privateDataMessage: 'Deze gegevens worden gebruikt voor reizen en betalingen. Ze worden nooit weergegeven op je openbare profiel.',
        basicDetails: 'Basisgegevens',
        legalName: 'Wettelijke naam',
        legalFirstName: 'Juridische voornaam',
        legalLastName: 'Wettelijke achternaam',
        address: 'Adres thuis',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} gebruikt dit adres voor woon-werkuitzonderingen.`,
        error: {
            dateShouldBeBefore: (dateString: string) => `Datum moet vóór ${dateString} zijn`,
            dateShouldBeAfter: (dateString: string) => `Datum moet na ${dateString} liggen`,
            cannotIncludeCommaOrSemicolon: 'Naam mag geen komma of puntkomma bevatten',
            incorrectZipFormat: (zipFormat?: string) => `Ongeldig postcodeformaat${zipFormat ? `Acceptabel formaat: ${zipFormat}` : ''}`,
            invalidPhoneNumber: `Zorg ervoor dat het telefoonnummer geldig is (bijv. ${CONST.EXAMPLE_PHONE_NUMBER})`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: 'Link is opnieuw verzonden',
        weSentYouSecuritySignInLink: (login: string, loginType: string) => `Ik heb een beveiligde inloglink naar ${login} gestuurd. Controleer je ${loginType} om in te loggen.`,
        resendLink: 'Link opnieuw verzenden',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) =>
            `Om ${secondaryLogin} te bevestigen, stuur de beveiligingscode dan opnieuw vanuit de Accountinstellingen van ${primaryLogin}.`,
        noLongerHaveAccess: (primaryLogin: string) => `Als je geen toegang meer hebt tot ${primaryLogin}, koppel dan je accounts los.`,
        unlink: 'Koppeling verbreken',
        linkSent: 'Link verzonden!',
        successfullyUnlinkedLogin: 'Secundaire login is succesvol ontkoppeld!',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login: string) =>
            `Onze e-mailprovider heeft e-mails naar ${login} tijdelijk opgeschort vanwege afleveringsproblemen. Volg deze stappen om je login weer te deblokkeren:`,
        confirmThat: (login: string) =>
            `<strong>Bevestig dat ${login} correct is gespeld en een echt, bezorgbaar e-mailadres is.</strong> E-mailaliassen zoals "expenses@domain.com" moeten toegang hebben tot hun eigen e-mailinbox om een geldige Expensify-login te zijn.`,
        ensureYourEmailClient: `<strong>Zorg ervoor dat je e-mailclient e-mails van expensify.com toestaat.</strong> Je kunt instructies over hoe je deze stap voltooit <a href="${CONST.SET_NOTIFICATION_LINK}">hier</a> vinden, maar mogelijk heb je de hulp van je IT-afdeling nodig om je e-mailinstellingen te configureren.`,
        onceTheAbove: `Zodra je de bovenstaande stappen hebt voltooid, neem dan contact op met <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a> om je inlog weer te deblokkeren.`,
    },
    openAppFailureModal: {
        title: 'Er is iets misgegaan...',
        subtitle: `We hebben niet alle gegevens kunnen laden. We zijn op de hoogte gebracht en onderzoeken het probleem. Neem als dit aanhoudt contact op met`,
        refreshAndTryAgain: 'Vernieuw en probeer het opnieuw',
    },
    cloudflareChallengeModal: {
        title: 'Beveiligingscontrole',
        body: 'Voltooi de controle om door te gaan',
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login: string) => `We kunnen geen sms-berichten afleveren naar ${login}, dus hebben we deze tijdelijk geblokkeerd. Probeer je nummer te valideren:`,
        validationSuccess: 'Je nummer is gevalideerd! Klik hieronder om een nieuwe beveiligingsaanmeldcode te versturen.',
        validationFailed: ({timeText}: {timeText: string}) =>
            timeText ? `Even geduld! Je moet ${timeText} wachten voordat je opnieuw kunt proberen je nummer te valideren.` : 'Wacht even voordat je het opnieuw probeert.',
    },
    welcomeSignUpForm: {
        join: 'Deelnemen',
        smsConsentIntro: 'Door mijn telefoonnummer op te geven:',
        transactionalSMSConsent: 'Ik ga akkoord met het ontvangen van transactionele accountmeldingen van Expensify.',
        marketingSMSConsent: 'Ik ga akkoord met het ontvangen van marketing-sms van Expensify.',
        termsWithSMSRates: `<muted-text-xs>Door in te loggen ga je akkoord met de <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Servicevoorwaarden</a> en het <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacybeleid</a>. Er kunnen standaardkosten voor berichten en data van toepassing zijn. De berichtfrequentie varieert. Antwoord HELP voor hulp. Antwoord STOP om je af te melden.</muted-text-xs>`,
    },
    detailsPage: {
        localTime: 'Lokale tijd',
    },
    newChatPage: {startGroup: 'Groep starten', addToGroup: 'Aan groep toevoegen', addUserToGroup: (username: string) => `${username} aan groep toevoegen`},
    yearPickerPage: {
        year: 'Jaar',
        selectYear: 'Selecteer een jaar',
    },
    notFound: {
        chatYouLookingForCannotBeFound: 'De chat die je zoekt, kan niet worden gevonden.',
        getMeOutOfHere: 'Haal me hier weg',
        iouReportNotFound: 'De betalingsgegevens die je zoekt, kunnen niet worden gevonden.',
        notHere: 'Hmm... het is er niet',
        pageNotFound: 'Oeps, deze pagina kan niet worden gevonden',
        noAccess: 'Deze chat of uitgave is mogelijk verwijderd of je hebt er geen toegang toe.\n\nVoor vragen kun je contact opnemen met concierge@expensify.com',
        goBackHome: 'Ga terug naar de startpagina',
        commentYouLookingForCannotBeFound: 'De opmerking die je zoekt, kan niet worden gevonden.',
        goToChatInstead: 'Ga in plaats daarvan naar de chat.',
        contactConcierge: 'Voor vragen kunt u contact opnemen met concierge@expensify.com',
    },
    errorPage: {
        title: ({isBreakLine}: {isBreakLine: boolean}) => `Oeps... ${isBreakLine ? '\n' : ''}Er is iets misgegaan`,
        subtitle: 'Je verzoek kon niet worden voltooid. Probeer het later opnieuw.',
        wrongTypeSubtitle: 'Die zoekopdracht is ongeldig. Probeer je zoekcriteria aan te passen.',
    },
    statusPage: {
        status: 'Status',
        statusExplanation: 'Stel je status in met een emoji en een optioneel bericht.',
        today: 'Vandaag',
        clearStatus: 'Status wissen',
        save: 'Opslaan',
        message: 'Bericht',
        timePeriods: {
            never: 'Nooit',
            thirtyMinutes: '30 minuten',
            oneHour: '1 uur',
            afterToday: 'Vandaag',
            afterWeek: 'Een week',
            custom: 'Aangepast',
        },
        untilTomorrow: 'Tot morgen',
        untilTime: (time: string) => `Tot ${time}`,
        date: 'Datum',
        time: 'Tijd',
        clearAfter: 'Wissen na',
        whenClearStatus: 'Wanneer moeten we je status wissen?',
        setVacationDelegate: `Stel een vervangende fiatteur in om rapporten namens jou goed te keuren terwijl je afwezig bent.`,
        cannotSetVacationDelegate: `Je kunt geen vakantiedelegaat instellen omdat je momenteel de delegaat bent voor de volgende leden:`,
        addVacationDelegate: 'Vakantiedelegaat toevoegen',
        vacationDelegateError: 'Er is een fout opgetreden bij het bijwerken van je vervanger tijdens vakantie.',
        asVacationDelegate: (nameOrEmail: string) => `als vakantiewaarnemer van ${nameOrEmail}`,
        toAsVacationDelegate: (submittedToName: string, vacationDelegateName: string) => `aan ${submittedToName} als vakantieplaatsvervanger voor ${vacationDelegateName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate: string) =>
                `<strong>${delegate}</strong> is geen lid van de onderstaande werkruimtes. Beheerders van de werkruimtes die je niet beheert, wordt gevraagd diegene toe te voegen.`,
            notAMemberInviteThemNow: (delegate: string) => `<strong>${delegate}</strong> is geen lid van de onderstaande werkruimtes. Wil je diegene nu uitnodigen?`,
            notAMemberMixed: (delegate: string) =>
                `<strong>${delegate}</strong> is geen lid van de onderstaande werkruimtes. Beheerders van de werkruimtes die je niet beheert, wordt gevraagd diegene toe te voegen. Wil je diegene nu uitnodigen voor de werkruimtes waar je beheerder van bent?`,
            youAreAMemberOf: 'Je bent lid van deze werkruimtes:',
            youAreAnAdminOf: 'Je bent beheerder van deze werkruimtes:',
            chooseDelegate: 'Vertegenwoordiger kiezen',
            clearAfterRecommended: 'Wissen na (aanbevolen)',
            willClearOn: (date: string) => `De vertegenwoordiger tijdens vakantie wordt gewist op ${date}`,
            until: (date: string) => `Tot ${date}`,
            removeDelegate: 'Vertegenwoordiger tijdens vakantie verwijderen',
            unsupportedTimezone: 'Er kan geen wisdatum worden ingesteld omdat de tijdzone van het profiel niet wordt herkend. Werk de tijdzone bij in Profiel en probeer het opnieuw.',
            unsupportedMemberTimezone:
                'Er kan geen wisdatum worden ingesteld omdat de tijdzone in het profiel van dit lid niet wordt herkend. Vraag het lid de tijdzone in zijn Profiel bij te werken, of verwijder de wisdatum.',
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}, voltooid`,
    stepCounter: (step: number, total?: number, text?: string) => {
        let result = `Stap ${step}`;
        if (total) {
            result = `${result} of ${total}`;
        }
        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: 'Bankgegevens',
        confirmBankInfo: 'Bankgegevens bevestigen',
        manuallyAdd: 'Voeg je bankrekening handmatig toe',
        letsDoubleCheck: 'Laten we nog even controleren of alles er goed uitziet.',
        accountEnding: 'Rekening eindigend op',
        thisBankAccount: 'Deze bankrekening wordt gebruikt voor zakelijke betalingen in je workspace',
        accountNumber: 'Rekeningnummer',
        routingNumber: 'Routingnummer',
        chooseAnAccountBelow: 'Kies een account hieronder',
        addBankAccount: 'Bankrekening toevoegen',
        chooseAnAccount: 'Kies een account',
        connectOnlineWithPlaid: 'Log in bij je bank',
        connectManually: 'Handmatig verbinden',
        desktopConnection: 'Opmerking: om verbinding te maken met Chase, Wells Fargo, Capital One of Bank of America, klik hier om dit proces in een browser te voltooien.',
        yourDataIsSecure: 'Je gegevens zijn beveiligd',
        toGetStarted: 'Voeg een bankrekening toe om onkosten terug te betalen, Expensify Kaarten uit te geven, facturen te innen en rekeningen te betalen – allemaal vanaf één plek.',
        plaidBodyCopy: 'Geef je medewerkers een eenvoudigere manier om bedrijfsuitgaven te betalen – en terugbetaald te worden.',
        checkHelpLine: 'Je bankcode en rekeningnummer staan op een cheque van de rekening.',
        bankAccountPurposeTitle: 'Wat wil je doen met je bankrekening?',
        getReimbursed: 'Vergoed worden',
        getReimbursedDescription: 'Door werkgever of anderen',
        makePayments: 'Doe zakelijke betalingen',
        makePaymentsDescription: 'Betaal uitgaven of geef Expensify Kaarten uit',
        hasPhoneLoginError: (contactMethodRoute: string) =>
            `Om een bankrekening te koppelen, <a href="${contactMethodRoute}">voeg eerst een e-mailadres toe als je primaire login</a> en probeer het daarna opnieuw. Je kunt je telefoonnummer toevoegen als secundaire login.`,
        hasBeenThrottledError: 'Er is een fout opgetreden bij het toevoegen van je bankrekening. Wacht een paar minuten en probeer het opnieuw.',
        hasCurrencyError: (workspaceRoute: string) =>
            `Oeps! Het lijkt erop dat de valuta van je workspace is ingesteld op een andere valuta dan USD. Ga naar <a href="${workspaceRoute}">de instellingen van je workspace</a>, stel deze in op USD en probeer het opnieuw.`,
        bbaAdded: 'Zakelijke bankrekening toegevoegd!',
        bbaAddedDescription: 'Het is klaar om voor betalingen te worden gebruikt.',
        lockedBankAccount: 'Geblokkeerde bankrekening',
        unlockBankAccount: 'Deblokkeer bankrekening',
        youCantPayThis: `Je kunt dit rapport niet betalen omdat je een <a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">geblokkeerde bankrekening</a> hebt. Tik hieronder en de Concierge helpt je met de volgende stappen om deze te deblokkeren.`,
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Expensify Business Bank Account ${maskedAccountNumber}</h1><p>Bedankt voor het indienen van een verzoek om je bankrekening te deblokkeren. Opnameverzoeken kunnen worden afgewezen vanwege onvoldoende saldo of als de bankrekening niet is geactiveerd voor automatische incasso. We zullen je zaak bekijken en contact met je opnemen als we aanvullende informatie nodig hebben om dit probleem op te lossen.</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Expensify Business Bank Account ${maskedAccountNumber}\nBedankt voor het indienen van een verzoek om je bankrekening te deblokkeren. Opnameverzoeken kunnen worden afgewezen vanwege onvoldoende saldo of als de bankrekening niet is geactiveerd voor automatische incasso. We zullen je zaak bekijken en contact met je opnemen als we aanvullende informatie nodig hebben om dit probleem op te lossen.`,
        error: {
            youNeedToSelectAnOption: 'Selecteer een optie om door te gaan',
            noBankAccountAvailable: 'Sorry, er is geen bankrekening beschikbaar',
            noBankAccountSelected: 'Kies een account',
            taxID: 'Voer een geldig btw-identificatienummer in',
            website: 'Voer een geldige website in',
            zipCode: `Voer een geldige postcode in met het volgende formaat: ${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}`,
            phoneNumber: 'Voer een geldig telefoonnummer in',
            email: 'Voer een geldig e-mailadres in',
            companyName: 'Voer een geldige bedrijfsnaam in',
            addressCity: 'Voer een geldige stad in',
            addressStreet: 'Voer een geldig straatadres in',
            physicalAddressRequired: 'Een fysiek adres is vereist. Postbussen en postdoorstuurdiensten worden niet geaccepteerd.',
            addressState: 'Selecteer een geldige staat',
            incorporationDateFuture: 'Oprichtingsdatum kan niet in de toekomst liggen',
            incorporationState: 'Selecteer een geldige staat',
            industryCode: 'Voer een geldige brancheclassificatiecode met zes cijfers in',
            restrictedBusiness: 'Bevestig dat het bedrijf niet op de lijst met beperkte bedrijven staat',
            routingNumber: 'Voer een geldig routingnummer in',
            accountNumber: 'Voer een geldig rekeningnummer in',
            routingAndAccountNumberCannotBeSame: 'Routing- en rekeningnummers mogen niet hetzelfde zijn',
            companyType: 'Selecteer een geldig bedrijfstype',
            tooManyAttempts: 'Vanwege een groot aantal inlogpogingen is deze optie voor 24 uur uitgeschakeld. Probeer het later opnieuw of voer de gegevens in plaats daarvan handmatig in.',
            address: 'Voer een geldig adres in',
            dob: 'Selecteer een geldige geboortedatum',
            age: 'Moet ouder dan 18 jaar zijn',
            ssnLast4: 'Voer de geldige laatste 4 cijfers van het BSN in',
            firstName: 'Voer een geldige voornaam in',
            lastName: 'Voer een geldige achternaam in',
            noDefaultDepositAccountOrDebitCardAvailable: 'Voeg een standaardstortingsrekening of betaalpas toe',
            validationAmounts: 'De verificatiebedragen die je hebt ingevoerd, zijn onjuist. Controleer je bankafschrift en probeer het opnieuw.',
            ownershipPercentage: 'Voer een geldig percentage in',
            deletePaymentBankAccount:
                'Deze bankrekening kan niet worden verwijderd omdat hij wordt gebruikt voor betalingen met de Expensify Kaart. Als je deze rekening toch wilt verwijderen, neem dan contact op met Concierge.',
            sameDepositAndWithdrawalAccount: 'De stortings- en opname­rekeningen zijn hetzelfde.',
            bsbNumber: 'Voer een geldige BSB in, zoals 123-456',
        },
        unlockAlreadyRequestedTitle: 'Verzoek al ingediend',
        unlockAlreadyRequestedDescription: 'Je verzoek om deze bankrekening te deblokkeren is al verzonden. Concierge neemt contact met je op als er nog iets anders nodig is.',
        bsbNumber: 'BSB',
    },
    listField: {
        editItem: ({name}: {name: string}) => `${name} bewerken`,
        removeItem: ({name}: {name: string}) => `${name} verwijderen`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `Voorbeeld: ${example}`,
        fileCount: ({count}: {count: number}) => ({
            one: '1 bestand',
            other: `${count} bestanden`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `Moet minimaal ${minLength} tekens bevatten`,
            invalidFormat: ({example}: {example?: string}) => (example ? `Ongeldige indeling. Voorbeeld: ${example}` : 'Ongeldige indeling'),
            invalidOption: 'Kies een van de beschikbare opties',
            outOfRange: ({min, max}: {min: number; max: number}) => `Voer een waarde in tussen ${min} en ${max}`,
            tooFewItems: ({min}: {min: number}) => `Voeg er minimaal ${min} toe`,
            tooManyItems: ({max}: {max: number}) => `Voeg er maximaal ${max} toe`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}, ${field}: ${error}`,
        },
        uploadFile: 'Bestand uploaden',
        selectDocumentToUpload: 'Selecteer het document om te uploaden',
        addItem: ({item}: {item: string}) => `${item} toevoegen`,
        removeItemTitle: ({item}: {item: string}) => `${item} verwijderen?`,
        removeItemPrompt: ({name}: {name: string}) => `Weet je zeker dat je ${name} wilt verwijderen?`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `${label} eindigend op ${ending}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item} ${number}`,
        questionsChanged: 'De vragen op deze pagina zijn gewijzigd',
        onFile: 'In bestand',
        continueOffline: {
            title: 'Je kunt offline niet doorgaan',
            prompt: 'Er is een internetverbinding nodig om dit formulier in te vullen. Maak je geen zorgen, we slaan je voortgang op en je kunt doorgaan zodra je weer online bent.',
            saveForLater: 'Opslaan en later invullen',
            progressSaved: 'Je voortgang is opgeslagen',
            promptWithSensitiveAnswers:
                'Er is een internetverbinding nodig om dit formulier in te vullen. We slaan je voortgang op zodat je verder kunt gaan zodra je weer online bent. Voor jouw veiligheid worden gevoelige gegevens niet opgeslagen en moet je ze opnieuw invoeren.',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'SWIFT/BIC moet 8 of 11 tekens lang zijn, met 6 letters gevolgd door 2 of 5 letters of cijfers.',
        countrySelectionStepHeader: 'Waar is je bankrekening gevestigd?',
        accountDetailsStepHeader: 'Wat zijn je accountgegevens?',
        accountTypeStepHeader: 'Wat voor type account is dit?',
        bankInformationStepHeader: 'Wat zijn je bankgegevens?',
        accountHolderInformationStepHeader: 'Wat zijn de gegevens van de rekeninghouder?',
        howDoWeProtectYourData: 'Hoe beschermen we je gegevens?',
        currencyHeader: 'Wat is de valuta van je bankrekening?',
        confirmationStepHeader: 'Controleer je gegevens.',
        confirmationStepSubHeader: 'Controleer de onderstaande gegevens goed en vink het vakje met de voorwaarden aan om te bevestigen.',
        toGetStarted: 'Voeg een persoonlijke bankrekening toe om terugbetalingen te ontvangen, facturen te betalen of de Expensify Wallet in te schakelen.',
        updatePersonalInfo: 'Bankrekening bijwerken',
        updatePersonalInfoFailure: 'Kan de bankrekeninggegevens niet bijwerken. Probeer het later opnieuw.',
        updateSuccessTitle: 'Bankrekening bijgewerkt!',
        updateSuccessHeader: 'Bankrekening bijgewerkt',
        updateSuccessMessage: 'Gefeliciteerd, je bankrekening is ingesteld en klaar om terugbetalingen te ontvangen.',
        bankDetails: 'Bankgegevens',
        accountHolderDetails: 'Gegevens rekeninghouder',
        notices: {
            katakanaName:
                'Vul je naam precies in zoals die op je Japanse bankrekening staat. Die wordt meestal in カタカナ (katakana) geschreven. Een verschil kan je betaling vertragen of laten afkeuren.',
            alipayRecipients: 'Alleen ontvangers in vasteland-China, Hongkong of Macau kunnen via Alipay worden betaald.',
            alipayLimits:
                'Alipay kan tot 50.000 CNY per betaling ontvangen en tussen 300.000 en 600.000 CNY per jaar. Afhankelijk van het doel van de betaling kunnen er ook maandelijkse limieten gelden voor het aantal betalingen.',
            malaysianNonResidentLimit:
                'Niet-ingezetenen met een bankrekening in Maleisië kunnen maximaal 10.000 Maleisische ringgit per dag ontvangen. Een betaling boven deze limiet kan ertoe leiden dat je bank je rekening sluit.',
        },
        nameCheckMismatch: (nameOnAccount: string) =>
            `Dit komt niet overeen met de naam op de rekening: ${nameOnAccount}. Pas het aan of bevestig nogmaals om deze gegevens toch te gebruiken.`,
        nameCheckUnmatched: 'We konden dit niet aan de rekening koppelen. Controleer het, of bevestig het opnieuw om deze gegevens toch te gebruiken.',
    },
    addPersonalBankAccountPage: {
        enterPassword: 'Voer Expensify-wachtwoord in',
        alreadyAdded: 'Deze account is al toegevoegd.',
        chooseAccountLabel: 'Account',
        successTitle: 'Persoonlijke bankrekening toegevoegd!',
        successMessage: 'Gefeliciteerd, je bankrekening is ingesteld en klaar om vergoedingen te ontvangen.',
        bankAccountAddedTitle: 'Bankrekening toegevoegd!',
        bankAccountAddedMessage: 'Gefeliciteerd, je persoonlijke bankrekening is ingesteld en klaar om terugbetalingen te ontvangen.',
    },
    attachmentView: {
        unknownFilename: 'Onbekende bestandsnaam',
        passwordRequired: 'Voer een wachtwoord in',
        passwordIncorrect: 'Onjuist wachtwoord. Probeer het opnieuw.',
        failedToLoadPDF: 'PDF-bestand laden mislukt',
        pdfPasswordForm: {
            title: 'Met wachtwoord beveiligde PDF',
            infoText: 'Deze PDF is met een wachtwoord beveiligd.',
            beforeLinkText: 'Alstublieft',
            linkText: 'voer het wachtwoord in',
            afterLinkText: 'om het te bekijken.',
            formLabel: 'PDF bekijken',
        },
        attachmentNotFound: 'Bijlage niet gevonden',
        loadTimedOut: 'Het laden van deze afbeelding duurt te lang.',
        retry: 'Opnieuw proberen',
    },
    messages: {
        errorMessageInvalidPhone: `Voer een geldig telefoonnummer in zonder haakjes of streepjes. Als je buiten de VS bent, voeg dan je landcode toe (bijv. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
        errorMessageInvalidEmail: 'Ongeldig e-mailadres',
        userIsAlreadyMember: (login: string, name: string) => `${login} is al lid van ${name}`,
        userIsAlreadyAnAdmin: (login: string, name: string) => `${login} is al een beheerder van ${name}`,
    },
    onfidoStep: {
        acceptTerms: 'Door verder te gaan met het verzoek om je Expensify Wallet te activeren, bevestig je dat je hebt gelezen, begrijpt en accepteert',
        facialScan: 'Beleid en toestemming voor gezichts­scan van Onfido',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Onfido’s beleid en toestemming voor gezichtsherkenning</a>, <a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>Privacybeleid</a> en <a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>Servicevoorwaarden</a>.</muted-text-micro>`,
        verifyIdentity: 'Identiteit verifiëren',
        letsVerifyIdentity: 'Laten we je identiteit verifiëren',
        butFirst: `Maar eerst het saaie gedeelte. Lees de juridische tekst in de volgende stap en klik op ‘Accepteren’ wanneer je klaar bent.`,
        genericError: 'Er is een fout opgetreden bij het verwerken van deze stap. Probeer het opnieuw.',
        cameraPermissionsNotGranted: 'Camera-toegang inschakelen',
        cameraRequestMessage: 'We hebben toegang tot je camera nodig om de verificatie van je bankrekening te voltooien. Schakel dit in via Instellingen > New Expensify.',
        microphonePermissionsNotGranted: 'Microfoontoegang inschakelen',
        microphoneRequestMessage: 'We hebben toegang tot je microfoon nodig om de verificatie van je bankrekening te voltooien. Schakel dit in via Instellingen > New Expensify.',
        originalDocumentNeeded: 'Upload een originele foto van je identiteitsbewijs in plaats van een screenshot of gescande afbeelding.',
        documentNeedsBetterQuality:
            'Uw identiteitsbewijs lijkt beschadigd of mist beveiligingskenmerken. Upload alstublieft een originele afbeelding van een onbeschadigd identiteitsbewijs dat volledig zichtbaar is.',
        imageNeedsBetterQuality: 'Er is een probleem met de beeldkwaliteit van je ID. Upload een nieuwe afbeelding waarop je volledige ID duidelijk zichtbaar is.',
        selfieIssue: 'Er is een probleem met je selfie/video. Upload alsjeblieft een live selfie/video.',
        selfieNotMatching: 'Je selfie/video komt niet overeen met je ID. Upload alsjeblieft een nieuwe selfie/video waarop je gezicht duidelijk zichtbaar is.',
        selfieNotLive: 'Je selfie/video lijkt geen live foto/video te zijn. Upload alsjeblieft een live selfie/video.',
    },
    additionalDetailsStep: {
        headerTitle: 'Aanvullende details',
        helpText: 'We moeten de volgende informatie bevestigen voordat je geld kunt versturen en ontvangen vanaf je wallet.',
        helpTextIdologyQuestions: 'We moeten je nog maar een paar vragen stellen om je identiteit volledig te verifiëren.',
        helpLink: 'Lees meer over waarom we dit nodig hebben.',
        legalFirstNameLabel: 'Juridische voornaam',
        legalMiddleNameLabel: 'Wettelijke tweede voornaam',
        legalLastNameLabel: 'Wettelijke achternaam',
        selectAnswer: 'Selecteer een reactie om door te gaan',
        ssnFull9Error: 'Voer een geldig sofinummer van negen cijfers in',
        needSSNFull9: 'We hebben moeite om uw BSN te verifiëren. Voer alstublieft alle negen cijfers van uw BSN in.',
        weCouldNotVerify: 'We konden dit niet verifiëren',
        pleaseFixIt: 'Corrigeer deze informatie voordat je verdergaat',
        failedKYCMessage: ({conciergeEmail}: {conciergeEmail: string}) =>
            `We konden je identiteit niet verifiëren. Probeer het later opnieuw of neem contact op met <a href="mailto:${conciergeEmail}">${conciergeEmail}</a> als je vragen hebt.`,
    },
    termsStep: {
        headerTitle: 'Voorwaarden en kosten',
        headerTitleRefactor: 'Kosten en voorwaarden',
        haveReadAndAgreePlain: 'Ik heb gelezen en ga ermee akkoord elektronische bekendmakingen te ontvangen.',
        haveReadAndAgree: `Ik heb gelezen en ga ermee akkoord om <a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">elektronische openbaarmakingen</a> te ontvangen.`,
        agreeToThePlain: 'Ik ga akkoord met het privacy- en walletcontract.',
        agreeToThe: (walletAgreementUrl: string) =>
            `Ik ga akkoord met het <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">privacybeleid</a> en de <a href="${walletAgreementUrl}">walletovereenkomst</a>.`,
        enablePayments: 'Betalingen inschakelen',
        monthlyFee: 'Maandelijkse vergoeding',
        inactivity: 'Inactiviteit',
        noOverdraftOrCredit: 'Geen mogelijkheid tot roodstaan/krediet.',
        electronicFundsWithdrawal: 'Elektronische geldopname',
        standard: 'Standaard',
        reviewTheFees: 'Bekijk enkele vergoedingen.',
        checkTheBoxes: 'Vink de onderstaande vakjes aan.',
        agreeToTerms: 'Ga akkoord met de voorwaarden en je bent klaar om te beginnen!',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram: string) => `De Expensify Wallet wordt uitgegeven door ${walletProgram}.`,
            perPurchase: 'Per aankoop',
            atmWithdrawal: 'Geldopname bij geldautomaat',
            cashReload: 'Cash-opwaardering',
            inNetwork: 'in netwerk',
            outOfNetwork: 'buiten het netwerk',
            atmBalanceInquiry: 'Saldo-opvraag bij geldautomaat (binnen of buiten het netwerk)',
            customerService: 'Klantenservice (geautomatiseerd of live medewerker)',
            inactivityAfterTwelveMonths: 'Inactiviteit (na 12 maanden zonder transacties)',
            weChargeOneFee: 'We rekenen 1 ander type vergoeding aan. Het is:',
            fdicInsurance: 'Je geld komt in aanmerking voor FDIC-dekking.',
            generalInfo: `Ga voor algemene informatie over prepaidrekeningen naar <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>.`,
            conditionsDetails: `Voor details en voorwaarden voor alle kosten en diensten, ga naar <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> of bel +1 833-400-0904.`,
            electronicFundsWithdrawalInstant: 'Elektronische geldafschrijving (direct)',
            electronicFundsInstantFeeMin: (amount: string) => `(min. ${amount})`,
        },
        longTermsForm: {
            listOfAllFees: 'Een lijst met alle Expensify Wallet-kosten',
            typeOfFeeHeader: 'Alle kosten',
            feeAmountHeader: 'Bedrag',
            moreDetailsHeader: 'Details',
            openingAccountTitle: 'Een rekening openen',
            openingAccountDetails: 'Er zijn geen kosten om een rekening te openen.',
            monthlyFeeDetails: 'Er zijn geen maandelijkse kosten.',
            customerServiceTitle: 'Klantendienst',
            customerServiceDetails: 'Er zijn geen kosten voor de klantenservice.',
            inactivityDetails: 'Er is geen inactiviteitsvergoeding.',
            sendingFundsTitle: 'Geld verzenden naar een andere rekeninghouder',
            sendingFundsDetails: 'Er zijn geen kosten verbonden aan het overmaken van geld naar een andere rekeninghouder met je saldo, bankrekening of betaalpas.',
            electronicFundsStandardDetails:
                'Er zijn geen kosten verbonden aan het overboeken van geld van je Expensify Wallet naar je bankrekening met de standaardoptie. Deze overboeking wordt meestal binnen 1–3 werkdagen voltooid.',
            electronicFundsInstantDetails: (percentage: string, amount: string) =>
                'Er wordt een vergoeding in rekening gebracht om geld van je Expensify Wallet naar je gekoppelde betaalpas over te maken met de optie voor directe overboeking. Deze overboeking wordt meestal binnen enkele minuten voltooid.' +
                `De vergoeding is ${percentage}% van het overboekingsbedrag (met een minimumvergoeding van ${amount}).`,
            fdicInsuranceBancorp: (amount: string) =>
                `Je geld komt in aanmerking voor FDIC-verzekering. Je geld wordt aangehouden bij of overgemaakt naar ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, een instelling die verzekerd is door de FDIC.` +
                `Daar zijn je tegoeden verzekerd tot ${amount} door de FDIC in het geval ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK} failliet gaat, mits aan specifieke eisen voor depositoverzekering is voldaan en je kaart is geregistreerd. Zie ${CONST.TERMS.FDIC_PREPAID} voor details.`,
            contactExpensifyPayments: `Neem contact op met ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} door te bellen naar +1 833-400-0904, een e-mail te sturen naar ${CONST.EMAIL.CONCIERGE} of meld je aan op ${CONST.NEW_EXPENSIFY_URL}.`,
            generalInformation: `Voor algemene informatie over prepaidrekeningen gaat u naar ${CONST.TERMS.CFPB_PREPAID}. Als u een klacht hebt over een prepaidrekening, bel dan het Consumer Financial Protection Bureau op 1-855-411-2372 of ga naar ${CONST.TERMS.CFPB_COMPLAINT}.`,
            printerFriendlyView: 'Bekijk printervriendelijke versie',
            automated: 'Geautomatiseerd',
            liveAgent: 'Live agent',
            instant: 'Direct',
            electronicFundsInstantFeeMin: (amount: string) => `Min. ${amount}`,
        },
    },
    activateStep: {
        headerTitle: 'Betalingen inschakelen',
        activatedTitle: 'Wallet geactiveerd!',
        activatedMessage: 'Gefeliciteerd, je wallet is ingesteld en klaar om betalingen te doen.',
        checkBackLaterTitle: 'Een momentje...',
        checkBackLaterMessage: 'We beoordelen je gegevens nog. Kom later terug om het opnieuw te proberen.',
        continueToPayment: 'Doorgaan naar betaling',
        continueToTransfer: 'Doorgaan met overboeken',
    },
    companyStep: {
        headerTitle: 'Bedrijfsinformatie',
        subtitle: 'Bijna klaar! Voor je veiligheid moeten we enkele gegevens bevestigen:',
        legalBusinessName: 'Wettelijke bedrijfsnaam',
        companyWebsite: 'Website van het bedrijf',
        taxIDNumber: 'Btw-nummer',
        taxIDNumberPlaceholder: '9 cijfers',
        companyType: 'Bedrijfstype',
        incorporationDate: 'Datum van oprichting',
        incorporationState: 'Incorporatiestaat',
        industryClassificationCode: 'Industrieclassificatiecode',
        confirmCompanyIsNot: 'Ik bevestig dat dit bedrijf niet op de',
        listOfRestrictedBusinesses: 'lijst met beperkt toegestane bedrijven',
        incorporationDatePlaceholder: 'Startdatum (jjjj-mm-dd)',
        incorporationTypes: {
            LLC: 'LLC',
            CORPORATION: 'Corp',
            PARTNERSHIP: 'Partnerschap',
            COOPERATIVE: 'Coöperatief',
            SOLE_PROPRIETORSHIP: 'Eenmanszaak',
            OTHER: 'Anders',
        },
        industryClassification: 'Onder welke bedrijfstak valt het bedrijf?',
        industryClassificationCodePlaceholder: 'Zoek naar branchecode',
    },
    requestorStep: {
        headerTitle: 'Persoonlijke gegevens',
        learnMore: 'Meer informatie',
        isMyDataSafe: 'Zijn mijn gegevens veilig?',
    },
    personalInfoStep: {
        personalInfo: 'Persoonlijke gegevens',
        enterYourLegalFirstAndLast: 'Wat is je officiële naam?',
        legalFirstName: 'Juridische voornaam',
        legalLastName: 'Wettelijke achternaam',
        legalName: 'Wettelijke naam',
        legalNameSubtitle: 'Voer je volledige wettelijke naam in zoals deze op je identiteitsbewijs staat.',
        enterYourDateOfBirth: 'Wat is je geboortedatum?',
        enterTheLast4: 'Wat zijn de laatste vier cijfers van uw sofinummer?',
        dontWorry: 'Geen zorgen, we voeren geen persoonlijke kredietcontroles uit!',
        last4SSN: 'Laatste 4 cijfers van SSN',
        enterYourAddress: 'Wat is je adres?',
        address: 'Adres',
        addressSubtitle: 'Een fysiek adres is vereist. Postbussen en postdoorstuurdiensten worden niet geaccepteerd.',
        letsDoubleCheck: 'Laten we nog even controleren of alles er goed uitziet.',
        byAddingThisBankAccount: 'Door deze bankrekening toe te voegen, bevestig je dat je hebt gelezen, begrijpt en akkoord gaat met',
        whatsYourLegalName: 'Wat is je wettelijke naam?',
        whatsYourDOB: 'Wat is je geboortedatum?',
        whatsYourAddress: 'Wat is uw adres?',
        whatsYourSSN: 'Wat zijn de laatste vier cijfers van uw sofinummer?',
        noPersonalChecks: 'Geen zorgen, hier worden geen persoonlijke kredietcontroles uitgevoerd!',
        whatsYourPhoneNumber: 'Wat is je telefoonnummer?',
        weNeedThisToVerify: 'We hebben dit nodig om je wallet te verifiëren.',
    },
    businessInfoStep: {
        businessInfo: 'Bedrijfsgegevens',
        enterTheNameOfYourBusiness: 'Wat is de naam van je bedrijf?',
        businessName: 'Wettelijke bedrijfsnaam',
        enterYourCompanyTaxIdNumber: 'Wat is het btw-identificatienummer van uw bedrijf?',
        taxIDNumber: 'Btw-nummer',
        taxIDNumberPlaceholder: '9 cijfers',
        enterYourCompanyWebsite: 'Wat is de website van je bedrijf?',
        companyWebsite: 'Website van het bedrijf',
        enterYourCompanyPhoneNumber: 'Wat is het telefoonnummer van je bedrijf?',
        enterYourCompanyAddress: 'Wat is het adres van je bedrijf?',
        selectYourCompanyType: 'Wat voor type bedrijf is het?',
        companyType: 'Bedrijfstype',
        incorporationType: {
            LLC: 'LLC',
            CORPORATION: 'Corp',
            PARTNERSHIP: 'Partnerschap',
            COOPERATIVE: 'Coöperatief',
            SOLE_PROPRIETORSHIP: 'Eenmanszaak',
            OTHER: 'Anders',
        },
        selectYourCompanyIncorporationDate: 'Wat is de oprichtingsdatum van je bedrijf?',
        incorporationDate: 'Datum van oprichting',
        incorporationDatePlaceholder: 'Startdatum (jjjj-mm-dd)',
        incorporationState: 'Incorporatiestaat',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: 'In welke staat is uw bedrijf opgericht?',
        letsDoubleCheck: 'Laten we nog even controleren of alles er goed uitziet.',
        companyAddress: 'Adres van het bedrijf',
        listOfRestrictedBusinesses: 'lijst met beperkt toegestane bedrijven',
        confirmCompanyIsNot: 'Ik bevestig dat dit bedrijf niet op de',
        businessInfoTitle: 'Bedrijfsgegevens',
        legalBusinessName: 'Wettelijke bedrijfsnaam',
        whatsTheBusinessName: 'Wat is de bedrijfsnaam?',
        whatsTheBusinessAddress: 'Wat is het zakelijke adres?',
        whatsTheBusinessContactInformation: 'Wat zijn de zakelijke contactgegevens?',
        whatsTheBusinessRegistrationNumber: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return 'Wat is het bedrijfsregistratienummer (CRN)?';
                default:
                    return 'Wat is het zakelijke registratienummer?';
            }
        },
        whatsTheBusinessTaxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'Wat is het Employer Identification Number (EIN)?';
                case CONST.COUNTRY.CA:
                    return 'Wat is het Business Number (BN)?';
                case CONST.COUNTRY.GB:
                    return 'Wat is het btw-registratienummer (VRN)?';
                case CONST.COUNTRY.AU:
                    return 'Wat is het Australian Business Number (ABN)?';
                default:
                    return 'Wat is het EU-btw-nummer?';
            }
        },
        whatsThisNumber: 'Wat is dit nummer?',
        whereWasTheBusinessIncorporated: 'Waar is het bedrijf opgericht?',
        whatTypeOfBusinessIsIt: 'Wat voor soort bedrijf is het?',
        whatsTheBusinessAnnualPayment: 'Wat is het jaarlijkse betalingsvolume van het bedrijf?',
        whatsYourExpectedAverageReimbursements: 'Wat is je verwachte gemiddelde terugbetalingsbedrag?',
        registrationNumber: 'Registratienummer',
        taxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'EIN';
                case CONST.COUNTRY.CA:
                    return 'BN';
                case CONST.COUNTRY.GB:
                    return 'btw-nummer';
                case CONST.COUNTRY.AU:
                    return 'ABN';
                default:
                    return 'btw van de EU';
            }
        },
        businessAddress: 'Zakelijk adres',
        businessType: 'Bedrijfstype',
        incorporation: 'Oprichtingsakte',
        incorporationCountry: 'Land van oprichting',
        incorporationTypeName: 'Type rechtspersoon',
        businessCategory: 'Zakelijke categorie',
        annualPaymentVolume: 'Jaarlijks betalingsvolume',
        annualPaymentVolumeInCurrency: (currencyCode: string) => `Jaarlijks betalingsvolume in ${currencyCode}`,
        averageReimbursementAmount: 'Gemiddeld terugbetalingsbedrag',
        averageReimbursementAmountInCurrency: (currencyCode: string) => `Gemiddeld terugbetalingsbedrag in ${currencyCode}`,
        selectIncorporationType: 'Selecteer ondernemingsvorm',
        selectBusinessCategory: 'Selecteer bedrijfscategorie',
        selectAnnualPaymentVolume: 'Selecteer jaarlijks betalingsvolume',
        selectIncorporationCountry: 'Selecteer oprichtingsland',
        selectIncorporationState: 'Selecteer oprichtingsstaat',
        selectAverageReimbursement: 'Selecteer gemiddelde terugbetalingsbedrag',
        selectBusinessType: 'Selecteer type bedrijf',
        findIncorporationType: 'Rechtsvorm zoeken',
        findBusinessCategory: 'Zoek bedrijfscategorie',
        findAnnualPaymentVolume: 'Zoek jaarlijks betalingsvolume',
        findIncorporationState: 'Vind oprichtingsstaat',
        findAverageReimbursement: 'Gemiddeld terugbetalingsbedrag zoeken',
        findBusinessType: 'Zoek bedrijfstype',
        error: {
            registrationNumber: 'Geef een geldig registratienummer op',
            taxIDEIN: (country: string) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return 'Geef een geldig werkgeversidentificatienummer (EIN) op';
                    case CONST.COUNTRY.CA:
                        return 'Geef een geldig bedrijfsnummer (BN) op';
                    case CONST.COUNTRY.GB:
                        return 'Geef een geldig btw-registratienummer (VRN) op';
                    case CONST.COUNTRY.AU:
                        return 'Geef een geldig Australisch Business Number (ABN) op';
                    default:
                        return 'Geef een geldig EU-btw-nummer op';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName: string) => `Bent u voor 25% of meer eigenaar van ${companyName}?`,
        doAnyIndividualOwn25percent: (companyName: string) => `Bezitten een of meer personen 25% of meer van ${companyName}?`,
        areThereMoreIndividualsWhoOwn25percent: (companyName: string) => `Zijn er meer personen die 25% of meer van ${companyName} bezitten?`,
        regulationRequiresUsToVerifyTheIdentity: 'Volgens de regelgeving moeten we de identiteit verifiëren van elke persoon die meer dan 25% van het bedrijf bezit.',
        companyOwner: 'Eigenaar van een bedrijf',
        enterLegalFirstAndLastName: 'Wat is de wettelijke naam van de eigenaar?',
        legalNameSubtitle: 'Voer de volledige wettelijke naam van de eigenaar in zoals deze op diens identiteitsbewijs staat.',
        legalFirstName: 'Juridische voornaam',
        legalLastName: 'Wettelijke achternaam',
        enterTheDateOfBirthOfTheOwner: 'Wat is de geboortedatum van de eigenaar?',
        enterTheSSN: 'Wat zijn de laatste 4 cijfers van het Amerikaanse Social Security Number (SSN) van de eigenaar?',
        dontWorry: 'Geen zorgen, we voeren geen persoonlijke kredietcontroles uit!',
        enterTheOwnersAddress: 'Wat is het adres van de eigenaar?',
        letsDoubleCheck: 'Laten we voor de zekerheid controleren of alles er goed uitziet.',
        legalName: 'Wettelijke naam',
        address: 'Adres',
        byAddingThisBankAccount: 'Door deze bankrekening toe te voegen, bevestig je dat je hebt gelezen, begrijpt en akkoord gaat met',
        owners: 'Eigenaren',
    },
    ownershipInfoStep: {
        ownerInfo: 'Eigenaarinformatie',
        businessOwner: 'Eigenaar van een bedrijf',
        signerInfo: 'Ondertekenaar-info',
        doYouOwn: (companyName: string) => `Bent u voor 25% of meer eigenaar van ${companyName}?`,
        doesAnyoneOwn: (companyName: string) => `Bezitten een of meer personen 25% of meer van ${companyName}?`,
        regulationsRequire: 'Regelgeving verplicht ons de identiteit te verifiëren van iedereen die meer dan 25% van het bedrijf bezit.',
        legalFirstName: 'Juridische voornaam',
        legalLastName: 'Wettelijke achternaam',
        whatsTheOwnersName: 'Wat is de wettelijke naam van de eigenaar?',
        whatsYourName: 'Wat is je officiële naam?',
        whatPercentage: 'Welk percentage van het bedrijf is eigendom van de eigenaar?',
        whatsYoursPercentage: 'Welk percentage van het bedrijf bezit je?',
        ownership: 'Eigendom',
        whatsTheOwnersDOB: 'Wat is de geboortedatum van de eigenaar?',
        whatsYourDOB: 'Wat is je geboortedatum?',
        whatsTheOwnersAddress: 'Wat is het adres van de eigenaar?',
        whatsYourAddress: 'Wat is je adres?',
        whatsTheOwnersSSN: 'Wat is het Amerikaanse Social Security Number (SSN) van de eigenaar?',
        whatsYourSSN: 'Wat is je Amerikaanse Social Security Number (SSN)?',
        whatsYourNationality: 'Wat is uw nationaliteit?',
        whatsTheOwnersNationality: 'Wat is het land van staatsburgerschap van de eigenaar?',
        countryOfCitizenship: 'Land van nationaliteit',
        dontWorry: 'Geen zorgen, we voeren geen persoonlijke kredietcontroles uit!',
        whyDoWeAsk: 'Waarom vragen we dit?',
        letsDoubleCheck: 'Laten we voor de zekerheid controleren of alles er goed uitziet.',
        legalName: 'Wettelijke naam',
        ownershipPercentage: 'Eigendomspercentage',
        areThereOther: (companyName: string) => `Zijn er andere personen die 25% of meer van ${companyName} bezitten?`,
        owners: 'Eigenaren',
        addCertified: 'Voeg een gewaarmerkt organigram toe dat de uiteindelijk belanghebbenden toont',
        regulationRequiresChart:
            'Vanwege regelgeving moeten we een gewaarmerkte kopie verzamelen van het eigendomsdiagram waarop elke persoon of entiteit staat die 25% of meer van het bedrijf bezit.',
        uploadEntity: 'Eigendomsschema entiteit uploaden',
        noteEntity: 'Opmerking: het eigendomsdiagram van de entiteit moet worden ondertekend door uw accountant, juridisch adviseur of notaris.',
        certified: 'Gecertificeerde eigendomsstructuur van entiteiten',
        selectCountry: 'Selecteer land',
        findCountry: 'Land zoeken',
        address: 'Adres',
        chooseFile: 'Bestand kiezen',
        uploadDocuments: 'Extra documentatie uploaden',
        pleaseUpload: 'Upload hieronder aanvullende documentatie zodat we uw identiteit kunnen verifiëren als directe of indirecte eigenaar van 25% of meer van de bedrijfsentiteit.',
        acceptedFiles: 'Geaccepteerde bestandsindelingen: PDF, PNG, JPEG. De totale bestandsgrootte per sectie mag niet groter zijn dan 5 MB.',
        proofOfBeneficialOwner: 'Bewijs van uiteindelijk belanghebbende',
        proofOfBeneficialOwnerDescription:
            'Geef een ondertekende verklaring en een organisatieschema van een openbare accountant, notaris of advocaat waarin wordt bevestigd wie 25% of meer van het bedrijf bezit. Deze moeten dateren van binnen de laatste drie maanden en het licentienummer van de ondertekenaar bevatten.',
        proofOfBeneficialOwnerDescriptionCA:
            'Upload alsjeblieft je Schedule 50 (aandeelhoudersinformatie) van je meest recente T2-vennootschapsbelastingaangifte, waarop iedere persoon staat die 25% of meer van het bedrijf bezit.',
        copyOfID: 'Kopie van identiteitsbewijs van uiteindelijk belanghebbende',
        copyOfIDDescription: 'Voorbeelden: paspoort, rijbewijs, enz.',
        proofOfAddress: 'Adresbewijs voor uiteindelijke belanghebbende',
        proofOfAddressDescription: 'Voorbeelden: energierekening, huurcontract, enz.',
        codiceFiscale: 'Codice fiscale/Belastingnummer',
        codiceFiscaleDescription:
            'Upload een video van een bezoek op locatie of een opgenomen gesprek met de tekeningsbevoegde. De functionaris moet het volgende vermelden: volledige naam, geboortedatum, bedrijfsnaam, registratienummer, fiscaal nummer, geregistreerd adres, aard van het bedrijf en doel van de rekening.',
    },
    completeVerificationStep: {
        completeVerification: 'Verificatie voltooien',
        confirmAgreements: 'Bevestig hieronder de overeenkomsten.',
        certifyTrueAndAccurate: 'Ik verklaar dat de verstrekte informatie waarheidsgetrouw en nauwkeurig is',
        certifyTrueAndAccurateError: 'Bevestig alstublieft dat de informatie juist en nauwkeurig is',
        isAuthorizedToUseBankAccount: 'Ik ben bevoegd om deze zakelijke bankrekening te gebruiken voor zakelijke uitgaven',
        isAuthorizedToUseBankAccountError: 'Je moet een tekenbevoegde functionaris zijn met machtiging om de zakelijke bankrekening te beheren',
        termsAndConditions: 'algemene voorwaarden',
    },
    connectBankAccountStep: {
        validateYourBankAccount: 'Valideer je bankrekening',
        validateButtonText: 'Valideren',
        validationInputLabel: 'Transactie',
        maxAttemptsReached: 'Validatie voor deze bankrekening is uitgeschakeld wegens te veel onjuiste pogingen.',
        description: `Binnen 1–2 werkdagen sturen we drie (3) kleine transacties naar je bankrekening vanaf een naam zoals “Expensify, Inc. Validation”.`,
        descriptionCTA: 'Voer hieronder voor elke transactie het bedrag in. Voorbeeld: 1.51.',
        letsChatText: 'Bijna klaar! We hebben je hulp nodig om nog een paar laatste gegevens via de chat te controleren. Klaar?',
        enable2FATitle: 'Voorkom fraude, schakel tweefactorauthenticatie (2FA) in',
        enable2FAText: 'We nemen je beveiliging serieus. Stel nu 2FA in om een extra beveiligingslaag aan je account toe te voegen.',
        secureYourAccount: 'Beveilig je account',
    },
    countryStep: {
        confirmBusinessBank: 'Bevestig de valuta en het land van de zakelijke bankrekening',
        confirmCurrency: 'Bevestig valuta en land',
        yourBusiness: 'De valuta van je zakelijke bankrekening moet overeenkomen met de valuta van je werkruimte.',
        youCanChange: 'Je kunt de valuta van je werkruimte wijzigen in je',
        findCountry: 'Land zoeken',
        selectCountry: 'Selecteer land',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `Deze bankrekening moet worden gekoppeld aan een werkruimte. Ga naar <a href="${workspaceRoute}">Werkruimtes</a>, selecteer je werkruimte en navigeer vervolgens naar Workflows > Betalingen > Bankrekening toevoegen.`,
        },
    },
    bankInfoStep: {
        whatAreYour: 'Wat zijn de gegevens van je zakelijke bankrekening?',
        letsDoubleCheck: 'Laten we nog even controleren of alles er goed uitziet.',
        thisBankAccount: 'Deze bankrekening wordt gebruikt voor zakelijke betalingen in je workspace',
        accountNumber: 'Rekeningnummer',
        accountHolderNameDescription: 'Volledige naam van de bevoegde ondertekenaar',
    },
    signerInfoStep: {
        signerInfo: 'Ondertekenaar-info',
        areYouDirector: (companyName: string) => `Ben je directeur bij ${companyName}?`,
        regulationRequiresUs: 'Volgens de regelgeving moeten we controleren of de ondertekenaar de bevoegdheid heeft om deze actie namens het bedrijf uit te voeren.',
        whatsYourName: 'Wat is je officiële naam',
        fullName: 'Volledige wettelijke naam',
        whatsYourJobTitle: 'Wat is je functietitel?',
        jobTitle: 'Functietitel',
        whatsYourDOB: 'Wat is je geboortedatum?',
        uploadID: 'Upload identiteitsbewijs en adresbewijs',
        personalAddress: 'Bewijs van woonadres (bijv. een energierekening)',
        letsDoubleCheck: 'Laten we voor de zekerheid controleren of alles er goed uitziet.',
        legalName: 'Wettelijke naam',
        proofOf: 'Bewijs van privéadres',
        enterOneEmail: (companyName: string) => `Voer het e-mailadres in van een directeur bij ${companyName}`,
        regulationRequiresOneMoreDirector: 'Volgens de regelgeving is minstens één extra directeur als ondertekenaar vereist.',
        bothSignersMustBeOnIllionReport:
            'Beide ondertekenaars moeten als directeur op het illion-rapport van het bedrijf staan. Het mogen niet zomaar twee willekeurige mensen binnen het bedrijf zijn.',
        signerMustBeOnIllionReport: 'De directeur die je toevoegt als ondertekenaar, moet vermeld staan in het illion‑rapport van het bedrijf.',
        hangTight: 'Even geduld...',
        enterTwoEmails: (companyName: string) => `Voer de e-mailadressen in van twee directeuren bij ${companyName}`,
        sendReminder: 'Stuur een herinnering',
        chooseFile: 'Bestand kiezen',
        weAreWaiting: 'We wachten tot anderen hun identiteit hebben bevestigd als directeur van het bedrijf.',
        id: 'Kopie van identiteitsbewijs',
        proofOfDirectors: 'Bewijs van directeur(s)',
        proofOfDirectorsDescription: 'Voorbeelden: Oncorp bedrijfsprofiel of bedrijfsregistratie.',
        codiceFiscale: 'Codice Fiscale',
        codiceFiscaleDescription: 'Codice Fiscale voor ondertekenaars, bevoegde gebruikers en uiteindelijk belanghebbenden.',
        PDSandFSG: 'PDS-, FSG- en TMD-openbaarmakingsdocumenten',
        PDSandFSGDescription: Str.dedent(`
            Onze samenwerking met Corpay maakt gebruik van een API-verbinding om te profiteren van hun uitgebreide netwerk van internationale bankpartners om Wereldwijde Vergoedingen in Expensify mogelijk te maken. In overeenstemming met de Australische regelgeving verstrekken we je hierbij Corpay's Financial Services Guide (FSG), Product Disclosure Statement (PDS) en Target Market Determination (TMD).

            Lees de FSG-, PDS- en TMD-documenten zorgvuldig, omdat ze volledige details en belangrijke informatie bevatten over de producten en diensten die Corpay aanbiedt. Bewaar deze documenten voor toekomstig gebruik.
        `),
        pleaseUpload: 'Upload hieronder extra documentatie om ons te helpen uw identiteit als directeur van het bedrijf te verifiëren.',
        enterSignerInfo: 'Voer ondertekenaargegevens in',
        thisStep: 'Deze stap is voltooid',
        isConnecting: (bankAccountLastFour: string | undefined, currency: string | undefined) =>
            `heeft een ${currency}-bankrekening die eindigt op ${bankAccountLastFour} toegevoegd. Voer je ondertekenaarsgegevens in als directeur zodat deze bankrekening kan worden gebruikt om werknemers te betalen.`,
        error: {
            emailsMustBeDifferent: 'E-mails moeten verschillend zijn',
        },
    },
    agreementsStep: {
        bankStatement: 'Bankafschrift',
        bankStatementDescription: 'Upload een recent bankafschrift, gedateerd binnen de laatste drie maanden, voor de zakelijke bankrekening die je koppelt.',
        agreements: 'Overeenkomsten',
        pleaseConfirm: 'Bevestig de onderstaande overeenkomsten',
        regulationRequiresUs: 'Volgens de regelgeving moeten we de identiteit verifiëren van elke persoon die meer dan 25% van het bedrijf bezit.',
        iAmAuthorized: 'Ik ben gemachtigd om de zakelijke bankrekening te gebruiken voor zakelijke uitgaven.',
        iCertify: 'Ik verklaar dat de verstrekte informatie waarheidsgetrouw en nauwkeurig is.',
        iAcceptTheTermsAndConditions: `Ik ga akkoord met de <a href="https://www.corpay.com/cross-border/terms">algemene voorwaarden</a>.`,
        iAcceptTheTermsAndConditionsAccessibility: 'Ik ga akkoord met de algemene voorwaarden.',
        accept: 'Accepteren en bankrekening toevoegen',
        iConsentToThePrivacyNotice: 'Ik ga akkoord met de <a href="https://www.corpay.com/privacy-policy">privacyverklaring</a>.',
        iConsentToThePrivacyNoticeAccessibility: 'Ik ga akkoord met de privacyverklaring.',
        error: {
            authorized: 'Je moet een tekenbevoegde functionaris zijn met machtiging om de zakelijke bankrekening te beheren',
            certify: 'Bevestig alstublieft dat de informatie juist en nauwkeurig is',
            consent: 'Geef alstublieft toestemming voor de privacyverklaring',
        },
    },
    docusignStep: {
        subheader: 'DocuSign-formulier',
        pleaseComplete:
            'Vul het ACH-machtigingsformulier in via de onderstaande Docusign-link en upload vervolgens de ondertekende versie hier, zodat we rechtstreeks geld van je bankrekening kunnen afschrijven.',
        pleaseCompleteTheBusinessAccount: 'Voltooi alstublieft de aanvraag voor een zakelijke rekening voor een automatische incasso-arrangement',
        pleaseCompleteTheDirect:
            'Voltooi de automatische incasso-overeenkomst via de onderstaande DocuSign-link en upload vervolgens de ondertekende versie hier, zodat we rechtstreeks geld van je bankrekening kunnen incasseren.',
        takeMeTo: 'Breng me naar DocuSign',
        uploadAdditional: 'Extra documentatie uploaden',
        pleaseUpload: 'Upload het DEFT-formulier en de Docusign-handtekeningpagina',
        pleaseUploadTheDirect: 'Upload de Direct Debit-overeenkomst en de Docusign-handtekeningpagina',
    },
    finishStep: {
        letsFinish: 'Laten we het in de chat afronden!',
        thanksFor:
            'Bedankt voor deze details. Een toegewezen supportmedewerker beoordeelt nu je informatie. We nemen opnieuw contact met je op als we nog iets van je nodig hebben, maar neem intussen gerust contact met ons op als je vragen hebt.',
        iHaveA: 'Ik heb een vraag',
        enable2FA: 'Schakel twee-factor-authenticatie (2FA) in om fraude te voorkomen',
        weTake: 'We nemen je beveiliging serieus. Stel nu 2FA in om een extra beveiligingslaag aan je account toe te voegen.',
        secure: 'Beveilig je account',
    },
    documentsStep: {
        beforeYouGo: 'Voordat je verdergaat, hebben we enkele documenten nodig om bepaalde gegevens te verifiëren',
        subheader: 'Verificatie',
        verificationFailed: 'De verificatie is mislukt, daarom hebben we extra documenten nodig om jou en je bedrijf te verifiëren',
        taxIDVerification: 'Belastingnummerverificatie',
        taxIDVerificationDescription: Str.dedent(`
            Upload een van de volgende bestanden:
            • IRS TIN/EIN-toewijzingsbrief
            • IRS TIN/EIN-aanvraagbevestiging (bevat meestal "Congratulations! The EIN has been successfully assigned")
            • IRS-belastingvrijstellingsbrief met bedrijfsnaam en EIN
        `),
        nameChangeDocument: 'Document naamswijziging',
        nameChangeDocumentDescription: 'Als de naam van je bedrijf is gewijzigd sinds de TIN/EIN-aanvraag, hebben we dit document nodig om het opgegeven belastingnummer te verifiëren',
        companyAddressVerification: 'Verificatie van bedrijfsadres',
        companyAddressVerificationDescription: Str.dedent(`
            Upload een van de volgende bestanden:
            • Recente energierekening met bedrijfsnaam en adres
            • Bankafschrift met bedrijfsnaam en adres
            • Huidige huur- of leaseovereenkomst inclusief ondertekeningspagina met bedrijfsnaam en huidig adres
            • Verzekeringsverklaring met bedrijfsnaam en adres
            • TIN-toewijzingsdocument met bedrijfsnaam en adres
        `),
        userAddressVerification: 'Adresverificatie',
        userAddressVerificationDescription: Str.dedent(`
            Upload een van de volgende bestanden:
            • Kiezersregistratiekaart
            • Rijbewijs
            • Bankafschrift
            • Energierekening
        `),
        userDOBVerification: 'Verificatie van geboortedatum',
        userDOBVerificationDescription: 'Upload een in de VS uitgegeven identiteitsbewijs',
        finishViaChat: 'Afronden via chat',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: 'Een ogenblik',
        explanationLine: 'We bekijken je gegevens. Je kunt binnenkort verdergaan met de volgende stappen.',
    },
    session: {
        offlineMessageRetry: 'Het lijkt erop dat je offline bent. Controleer je verbinding en probeer het opnieuw.',
    },
    travel: {
        header: 'Reis boeken',
        title: 'Reis slim',
        subtitle: 'Gebruik Expensify Travel om de beste reisaanbiedingen te krijgen en al je zakelijke uitgaven op één plek te beheren.',
        features: {
            saveMoney: 'Bespaar geld op je boekingen',
            alerts: 'Ontvang realtime meldingen als je reisplannen veranderen',
        },
        bookTravel: 'Reis boeken',
        bookDemo: 'Demo boeken',
        bookADemo: 'Plan een demo',
        toLearnMore: 'voor meer informatie.',
        termsAndConditions: {
            header: 'Voordat we verdergaan...',
            title: 'Voorwaarden bekijken',
            label: 'Ik ga akkoord met de algemene voorwaarden',
            subtitle: `Ga akkoord met de Expensify Travel <a href="${CONST.TRAVEL_TERMS_URL}">algemene voorwaarden</a>.`,
            error: 'Je moet akkoord gaan met de Expensify Travel-voorwaarden om door te gaan',
            defaultWorkspaceError:
                'Je moet een standaardwerkruimte instellen om Expensify Travel in te schakelen. Ga naar Instellingen > Werkruimtes > klik op de drie verticale puntjes naast een werkruimte > Stel in als standaardwerkruimte en probeer het daarna opnieuw!',
        },
        flight: 'Vlucht',
        flightDetails: {
            passenger: 'Passagier',
            layover: (layover: string) => `<muted-text-label>Je hebt een <strong>${layover} tussenstop</strong> vóór deze vlucht</muted-text-label>`,
            takeOff: 'Vertrek',
            landing: 'Landingspagina',
            seat: 'Stoel',
            class: 'Reisklasse',
            recordLocator: 'Reserveringsnummer',
            cabinClasses: {
                unknown: 'Onbekend',
                economy: 'Economie',
                premiumEconomy: 'Premium Economy',
                business: 'Zakelijk',
                first: 'Eerste',
            },
        },
        hotel: 'Hotel',
        hotelDetails: {
            guest: 'Gast',
            checkIn: 'Inchecken',
            checkOut: 'Uitchecken',
            roomType: 'Kamertype',
            cancellation: 'Annuleringsbeleid',
            cancellationUntil: 'Gratis annuleren tot',
            hotelLocalTime: 'lokale tijd van het hotel',
            confirmation: 'Bevestigingsnummer',
            cancellationPolicies: {
                unknown: 'Onbekend',
                nonRefundable: 'Niet-restitueerbaar',
                freeCancellationUntil: 'Gratis annuleren tot',
                partiallyRefundable: 'Gedeeltelijk restitueerbaar',
            },
        },
        car: 'Auto',
        carDetails: {
            rentalCar: 'Autohuur',
            pickUp: 'Ophalen',
            dropOff: 'Aflevering',
            driver: 'Bestuurder',
            carType: 'Autotype',
            cancellation: 'Annuleringsbeleid',
            cancellationUntil: 'Gratis annuleren tot',
            freeCancellation: 'Gratis annuleren',
            confirmation: 'Bevestigingsnummer',
        },
        train: 'Trein',
        trainDetails: {
            passenger: 'Passagier',
            departs: 'Vertrekt',
            arrives: 'Komt aan',
            coachNumber: 'Wagennummer',
            seat: 'Stoel',
            fareDetails: 'Details van tarief',
            confirmation: 'Bevestigingsnummer',
        },
        viewTrip: 'Reis bekijken',
        modifyTrip: 'Reis wijzigen',
        tripSupport: 'Reisondersteuning',
        tripDetails: 'Reisdetails',
        viewTripDetails: 'Reisdetails bekijken',
        trip: 'Reis',
        trips: 'Reizen',
        tripSummary: 'Reisoverzicht',
        departs: 'Vertrekt',
        errorMessage: 'Er is iets misgegaan. Probeer het later opnieuw.',
        phoneError: (phoneErrorMethodsRoute: string) => `<rbr>Voeg <a href="${phoneErrorMethodsRoute}">een werkmail toe als je primaire login</a> om reizen te boeken.</rbr>`,
        domainSelector: {headline: 'Welke domeinnaam wil je instellen?', title: 'Domein', subtitle: 'Kies een domein voor de Expensify Travel-configuratie.', recommended: 'Aanbevolen'},
        workspaceAddress: {headline: 'Wat is je zakelijke adres?'},
        domainPermissionInfo: {
            title: 'Domein',
            restriction: (domain: string) =>
                `Je hebt geen toestemming om Expensify Travel in te schakelen voor het domein <strong>${domain}</strong>. Vraag iemand van dat domein om reizen in te schakelen.`,
            accountantInvitation: `Als je accountant bent, overweeg dan om lid te worden van het programma <a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">ExpensifyApproved! accountants</a> om reizen voor dit domein in te schakelen.`,
        },
        publicDomainError: {
            title: 'Aan de slag met Expensify Travel',
            message: `Je moet je werk e-mailadres (bijv. naam@bedrijf.com) gebruiken met Expensify Travel, niet je persoonlijke e-mailadres (bijv. naam@gmail.com).`,
        },
        blockedFeatureModal: {
            title: 'Expensify Travel is uitgeschakeld',
            message: `Je beheerder heeft Expensify Travel uitgeschakeld. Volg het boekingsbeleid van je bedrijf voor reisregelingen.`,
        },
        verifyCompany: {
            title: 'We beoordelen je aanvraag...',
            message: `We voeren enkele controles uit om te verifiëren dat je account klaar is voor Expensify Travel. We nemen snel contact met je op!`,
            confirmText: 'Begrepen',
            conciergeMessage: ({domain}: {domain: string}) => `Reisinschakeling is mislukt voor domein: ${domain}. Controleer dit domein en schakel reizen in.`,
        },
        updates: {
            bookingTicketed: (airlineCode: string, origin: string, destination: string, startDate: string, confirmationID = '') =>
                `Je vlucht ${airlineCode} (${origin} → ${destination}) op ${startDate} is geboekt. Bevestigingscode: ${confirmationID}`,
            ticketVoided: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Je ticket voor vlucht ${airlineCode} (${origin} → ${destination}) op ${startDate} is geannuleerd.`,
            ticketRefunded: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Je ticket voor vlucht ${airlineCode} (${origin} → ${destination}) op ${startDate} is terugbetaald of omgeboekt.`,
            flightCancelled: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Uw vlucht ${airlineCode} (${origin} → ${destination}) op ${startDate}} is door de luchtvaartmaatschappij geannuleerd.`,
            flightScheduleChangePending: (airlineCode: string) => `De luchtvaartmaatschappij heeft een schemawijziging voorgesteld voor vlucht ${airlineCode}; we wachten op bevestiging.`,
            flightScheduleChangeClosed: (airlineCode: string, startDate?: string) => `Wijziging in reisschema bevestigd: vlucht ${airlineCode} vertrekt nu om ${startDate}.`,
            flightUpdated: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Je vlucht ${airlineCode} (${origin} → ${destination}) op ${startDate} is bijgewerkt.`,
            flightCabinChanged: (airlineCode: string, cabinClass?: string) => `Je cabineklasse is bijgewerkt naar ${cabinClass} op vlucht ${airlineCode}.`,
            flightSeatConfirmed: (airlineCode: string) => `Je stoeltoewijzing op vlucht ${airlineCode} is bevestigd.`,
            flightSeatChanged: (airlineCode: string) => `Uw stoeltoewijzing op vlucht ${airlineCode} is gewijzigd.`,
            flightSeatCancelled: (airlineCode: string) => `Je stoeltoewijzing op vlucht ${airlineCode} is verwijderd.`,
            paymentDeclined: 'De betaling voor je vluchtboeking is mislukt. Probeer het opnieuw.',
            bookingCancelledByTraveler: (type: string, id = '') => `Je hebt je ${type}-reservering ${id} geannuleerd.`,
            bookingCancelledByVendor: (type: string, id = '') => `De leverancier heeft je ${type}-reservering ${id} geannuleerd.`,
            bookingRebooked: (type: string, id = '') => `Je ${type}-reservering is opnieuw geboekt. Nieuwe bevestiging nr.: ${id}.`,
            bookingUpdated: (type: string) => `Je ${type}-boeking is bijgewerkt. Bekijk de nieuwe details in het reisschema.`,
            railTicketRefund: (origin: string, destination: string, startDate: string) =>
                `Je treinkaartje voor ${origin} → ${destination} op ${startDate} is terugbetaald. Een tegoed wordt verwerkt.`,
            railTicketExchange: (origin: string, destination: string, startDate: string) => `Uw treinticket voor ${origin} → ${destination} op ${startDate} is omgewisseld.`,
            railTicketUpdate: (origin: string, destination: string, startDate: string) => `Je treinkaartje voor ${origin} → ${destination} op ${startDate} is bijgewerkt.`,
            defaultUpdate: (type: string) => `Je ${type}reservering is bijgewerkt.`,
            hotelBooked: (hotelName: string, startDate: string) => `Je hotelreservering bij ${hotelName} (inchecken ${startDate}) is geboekt.`,
            carBooked: (vendor: string, startDate: string) => `Je ${vendor}-autoverhuur (ophalen op ${startDate}) is geboekt.`,
            railTicketBooked: (origin: string, destination: string, startDate: string) => `Je treinkaartje voor ${origin} → ${destination} op ${startDate} is geboekt.`,
            defaultBooked: (type: string) => `Je ${type}-reservering is geboekt.`,
        },
        flightTo: 'Vlucht naar',
        trainTo: 'Trein naar',
        carRental: 'autoverhuur',
        nightIn: 'nacht in',
        nightsIn: 'nachten in',
        taxID: {
            headline: 'Wat is je zakelijke belasting-ID?',
            title: 'Belastingnummer',
            subtitle: 'Voer het fiscale nummer van je rechtspersoon in zodat we reisfacturatie in je lokale valuta kunnen instellen.',
            inputLabel: 'Belastingnummer rechtspersoon',
            error: {required: 'Vul het fiscale identificatienummer van je rechtspersoon in.'},
        },
        nudge: {
            airfareManual:
                'Wist je dat je rechtstreeks in Expensify vluchten kunt boeken en nog steeds miles spaart met je frequent flyer-programma’s? Vermijd de volgende keer het gedoe van het handmatig aanmaken van je uitgave en boek gewoon via <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            airfareCard:
                'Wist je dat je rechtstreeks in Expensify vluchten kunt boeken en nog steeds miles verdient met je frequent flyer-programma’s? Het uploadt ook automatisch bonnetjes voor je. Boek de volgende keer gewoon via <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            hotelManual:
                'Wist je dat je hotelovernachtingen direct in Expensify kunt boeken en toch je hotelspaarprogramma’s kunt blijven gebruiken? Vermijd de volgende keer het gedoe van het handmatig aanmaken van je uitgave en boek eenvoudig via <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelCard:
                'Wist je dat je hotelovernachtingen rechtstreeks in Expensify kunt boeken en toch je hotel-loyaliteitsprogramma’s kunt gebruiken? Boek de volgende keer gewoon via <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            carManual:
                'Wist je dat je rechtstreeks in Expensify autoverhuur kunt boeken en toch je loyaliteitsprogramma’s voor huurauto’s kunt blijven gebruiken? Vermijd de volgende keer het gedoe van het handmatig aanmaken van je uitgave en boek gewoon via <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            carCard:
                'Wist je dat je autoverhuur direct in Expensify kunt boeken en toch je loyaliteitsprogramma’s voor autoverhuur kunt blijven gebruiken? Boek de volgende keer gewoon via <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            railManual:
                'Wist je dat je treinreizen direct in Expensify kunt boeken en toch je loyaliteitsprogramma’s voor de trein en je kortingskaarten kunt gebruiken? Bespaar jezelf de volgende keer de moeite van het handmatig aanmaken van je onkostendeclaratie en boek gewoon via <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            railCard:
                'Wist je dat je treinreizen direct in Expensify kunt boeken en toch je treinspaarprogramma’s en kortingskaarten kunt gebruiken? Bonnetjes worden ook automatisch voor je geüpload. Boek de volgende keer gewoon via <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            hotelBlockManual:
                'Wist je dat je groepsreizen zoals deze direct in Expensify kunt boeken en beheren? Bespaar jezelf de moeite de volgende keer en probeer onze tool <a href="https://help.expensify.com/travel/hubs/event-management/">Reisevenementen</a> eens uit.',
            hotelBlockCard:
                'Wist je dat je groepsreizen zoals deze direct in Expensify kunt boeken en beheren? Bespaar jezelf de moeite de volgende keer en probeer onze tool <a href="https://help.expensify.com/travel/hubs/event-management/">Reisevenementen</a> eens uit.',
        },
        memberAccessDisabledModal: {
            title: 'Reizen is voor jou uitgeschakeld',
            message: 'Je workspacebeheerder heeft Expensify Travel voor jou uitgeschakeld. Neem contact op met je beheerder om weer toegang te krijgen.',
            adminMessage: 'Expensify Travel is voor jou uitgeschakeld in deze werkruimte. Je kunt het inschakelen via Leden > Toegang tot Travel.',
        },
        defaultWorkspaceTravelDisabled: {
            title: 'Je kunt nog geen reizen boeken',
            message:
                'Je bent lid van een werkruimte met reizen ingeschakeld, maar dit is niet je standaardwerkruimte. Schakel reizen in op je standaardwerkruimte of stel een werkruimte met reizen als standaardwerkruimte in om te boeken.',
        },
        approval: {
            status: {outstanding: 'Uitstaand', approved: 'Goedgekeurd', rejected: 'Afgewezen', canceled: 'Geannuleerd'},
            deadline: {
                softApproval: (time: string) => `Wordt automatisch goedgekeurd over ${time}. Gratis annuleren tot die tijd.`,
                hardApproval: (time: string) => `Wordt automatisch geannuleerd over ${time} als deze niet is goedgekeurd.`,
                passed: 'De goedkeuringsdeadline is verstreken.',
            },
            genericError: 'Deze boeking kon niet worden bijgewerkt. Probeer het opnieuw.',
            noLongerNeedsApproval: 'Deze boeking heeft jouw goedkeuring niet meer nodig.',
            approveAll: 'Alles goedkeuren',
            rejectBookingTitle: 'Boeking afwijzen',
            rejectBookingDescription: 'Laat weten waarom deze boeking niet gaat vliegen.',
            rejectReasonOptional: 'Reden van afwijzing (optioneel)',
        },
        bookingCount: ({count}: {count: number}) => ({
            one: '1 boeking',
            other: `${count} boekingen`,
        }),
        flightBooking: {
            roundTrip: 'Retourvlucht',
            oneWay: 'Enkele reis',
            multiCity: 'Multi-stad',
        },
    },
    workspace: {
        common: {
            card: 'Kaarten',
            expensifyCard: 'Expensify Kaart',
            companyCards: 'Bedrijfskaarten',
            personalCards: 'Persoonlijke kaarten',
            workflows: 'Workflows',
            workspace: 'Werkruimte',
            findWorkspace: 'Werkruimte zoeken',
            active: 'Actief',
            archived: 'Gearchiveerd',
            workspaceStatus: 'Werkruimtestatus',
            findRoom: 'Kamer zoeken',
            emptyRoomsTitle: 'Geen kamers om weer te geven',
            emptyRoomsSubtitle: 'Ruimtes in deze werkruimte verschijnen hier.',
            emptyRoomsArchivedTitle: 'Deze rooms zijn gearchiveerd',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">Haal deze werkruimte uit het archief</a> om ze opnieuw te gebruiken.</centered-text></muted-text>`,
            edit: 'Werkruimte bewerken',
            enabled: 'Ingeschakeld',
            disabled: 'Uitgeschakeld',
            everyone: 'Iedereen',
            delete: 'Werkruimte verwijderen',
            settings: 'Instellingen',
            categories: 'Categorieën',
            vendors: 'Leveranciers',
            noVendorsFound: 'Geen leveranciers gevonden',
            noVendorsFoundDescription: 'Voeg leveranciers toe in je boekhoudsoftware en synchroniseer de verbinding opnieuw.',
            tags: 'Tags',
            customField1: 'Aangepast veld 1',
            customField2: 'Aangepast veld 2',
            customFieldHint: 'Voeg aangepaste codering toe die van toepassing is op alle uitgaven van dit lid.',
            reports: 'Rapporten',
            reportFields: 'Rapportvelden',
            invoiceFields: 'Factuurvelden',
            reportTitle: 'Rapporttitel',
            reportField: 'Rapportveld',
            taxes: 'Belastingen',
            bills: 'Rekeningen',
            invoices: 'Facturen',
            perDiem: 'Dagvergoeding',
            travel: 'Reizen',
            members: 'Leden',
            accounting: 'Boekhouding',
            mcp: 'MCP',
            receiptPartners: 'Bonpartners',
            rules: 'Regels',
            displayedAs: 'Weergegeven als',
            plan: 'Abonnement',
            profile: 'Overzicht',
            bankAccount: 'Bankrekening',
            testTransactions: 'Testtransacties',
            issueAndManageCards: 'Kaarten uitgeven en beheren',
            reconcileCards: 'Kaarten afletteren',
            selectAll: 'Alles selecteren',
            selected: () => ({
                one: '1 geselecteerd',
                other: (count: number) => `${count} geselecteerd`,
            }),
            settlementFrequency: 'Uitbetalingsfrequentie',
            setAsDefault: 'Instellen als standaardwerkruimte',
            defaultNote: `Bonnetjes die naar ${CONST.EMAIL.RECEIPTS} worden gestuurd, verschijnen in deze workspace.`,
            archive: 'Werkruimte archiveren',
            archiveConfirmation: 'Weet je zeker dat je deze werkruimte wilt archiveren?',
            archiveWithThirdPartyCardsConfirmation:
                'Weet je zeker dat je deze workspace wilt archiveren? Dit verwijdert alle creditcards bij leden en verwijdert definitief alle niet-ingediende kaartuitgaven.',
            archiveWithExpensifyCardsConfirmation:
                'Weet je zeker dat je deze werkruimte wilt archiveren? Hiermee worden alle Expensify Card-limieten op $0 gezet en worden nieuwe aankooppogingen automatisch geweigerd.',
            unarchive: 'Dearchiveren',
            unarchiveWorkspace: 'Werkruimte dearchiveren',
            unarchiveConfirmation: 'Weet je zeker dat je deze werkruimte wilt dearchiveren?',
            deleteWorkspaceTitle: (workspaceName: string) => `${workspaceName} verwijderen?`,
            deleteConfirmation: 'Weet je zeker dat je deze werkruimte wilt verwijderen?',
            deleteWithCardsConfirmation: 'Weet je zeker dat je deze werkruimte wilt verwijderen? Hiermee worden alle kaartfeeds en toegewezen kaarten verwijderd.',
            deleteOpenExpensifyCardsError: 'Je bedrijf heeft nog Expensify Kaarten. <concierge-link>Neem contact op met Concierge</concierge-link> om ze te verwijderen.',
            deleteTravelBillingError: 'Je bedrijf heeft nog steeds Geconsolideerde Reisfacturering ingeschakeld.',
            outstandingBalanceWarning:
                'Je hebt een openstaand saldo dat moet worden vereffend voordat je je laatste werkruimte kunt verwijderen. Ga naar je abonnementsinstellingen om de betaling af te ronden.',
            settleBalance: 'Ga naar abonnement',
            unavailable: 'Niet-beschikbare workspace',
            memberNotFound: 'Lid niet gevonden. Gebruik de uitnodigingsknop hierboven om een nieuw lid aan de werkruimte toe te voegen.',
            notAuthorized: `Je hebt geen toegang tot deze pagina. Als je wilt deelnemen aan deze werkruimte, vraag dan de eigenaar van de werkruimte om je als lid toe te voegen. Iets anders aan de hand? Neem contact op met ${CONST.EMAIL.CONCIERGE}.`,
            goToWorkspace: 'Ga naar werkruimte',
            duplicateWorkspace: 'Werkruimte dupliceren',
            duplicateWorkspacePrefix: 'Dupliceren',
            goToWorkspaces: 'Ga naar werkruimtes',
            clearFilter: 'Filter wissen',
            workspaceName: 'Naam werkruimte',
            workspaceOwner: 'Eigenaar',
            workspaceType: 'Werkruimtetype',
            workspaceAvatar: 'Workspace-avatar',
            keepMeAsAdmin: 'Houd mij als beheerder',
            clientID: 'Klant-ID',
            clientIDInputHint: 'Voer de unieke identificatie van de klant in',
            mustBeOnlineToViewMembers: 'Je moet online zijn om de leden van deze workspace te bekijken.',
            moreFeatures: 'Meer functies',
            requested: 'Aangevraagd',
            distanceRates: 'Kilometertarieven',
            defaultDescription: 'Eén plek voor al je bonnetjes en uitgaven.',
            descriptionHint: 'Deel informatie over deze werkruimte met alle leden.',
            welcomeNote: 'Gebruik Expensify om je kwitanties in te dienen voor vergoeding, bedankt!',
            invitedYouToWorkspace: (inviterName: string, workspaceName: string) => `# ${inviterName} heeft je uitgenodigd voor ${workspaceName}`,
            subscription: 'Abonnement',
            markAsEntered: 'Markeren als handmatig ingevoerd',
            markAsExported: 'Markeren als geëxporteerd',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}) =>
                `Exporteren naar ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: 'Laten we nog even controleren of alles er goed uitziet.',
            lineItemLevel: 'Op regelniveau',
            reportLevel: 'Rapportniveau',
            topLevel: 'Topniveau',
            appliedOnExport: 'Niet geïmporteerd in Expensify, toegepast bij export',
            shareNote: {
                preApproveJoinRequests: (domain: string) => `Aanmeldingsverzoeken van <strong>${domain}</strong> vooraf goedkeuren`,
                header: 'Deel je werkruimte met andere leden',
                content: (adminsRoomLink: string) =>
                    `Deel deze QR-code of kopieer de link hieronder om het leden makkelijk te maken toegang tot je werkruimte aan te vragen. Alle verzoeken om lid te worden van de werkruimte verschijnen in de <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a>-ruimte ter beoordeling.`,
            },
            connectTo: (connectionName: AllConnectionName) => `Verbind met ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            createNewConnection: 'Nieuwe verbinding maken',
            reuseExistingConnection: 'Bestaande verbinding hergebruiken',
            existingConnections: 'Bestaande verbindingen',
            existingConnectionsDescription: (connectionName: AllConnectionName) =>
                `Omdat je eerder verbinding hebt gemaakt met ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}, kun je ervoor kiezen een bestaande verbinding opnieuw te gebruiken of een nieuwe verbinding te maken.`,
            lastSyncDate: (connectionName: string, formattedDate: string) => `${connectionName} - Laatst gesynchroniseerd op ${formattedDate}`,
            authenticationError: (connectionName: string) => `Kan geen verbinding maken met ${connectionName} vanwege een verificatiefout.`,
            learnMore: 'Meer informatie',
            memberAlternateText: 'Dien rapporten in en keur ze goed.',
            adminAlternateText: 'Beheer rapporten en werkruimte-instellingen.',
            auditorAlternateText: 'Rapporten bekijken en erop reageren.',
            guestAlternateText: 'Dien rapporten in met beperkte zichtbaarheid.',
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return 'Beheerder van werkruimte';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return 'Auditor';
                    case CONST.POLICY.ROLE.GUEST:
                        return 'Gast';
                    case CONST.POLICY.ROLE.EDITOR:
                        return 'Editor';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return 'Kaartbeheer';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return 'Beheer personen';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return 'Beheerder betalingen';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return 'Alleen goedkeuren';
                    case CONST.POLICY.ROLE.USER:
                        return 'Lid';
                    default:
                        return 'Lid';
                }
            },
            frequency: {
                manual: 'Handmatig',
                instant: 'Direct',
                immediate: 'Dagelijks',
                trip: 'Per reis',
                weekly: 'Wekelijks',
                semimonthly: 'Twee keer per maand',
                monthly: 'Maandelijks',
            },
            planType: 'Type abonnement',
            youCantDowngradeInvoicing:
                'Je kunt je abonnement niet downgraden bij een gefactureerd abonnement. Neem contact op met je accountmanager of met Concierge om je abonnement te bespreken of aan te passen.',
            defaultCategory: 'Standaardcategorie',
            viewTransactions: 'Transacties bekijken',
            policyExpenseChatName: (displayName: string) => `Declaraties van ${displayName}`,
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: 'Direct',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: 'Geen',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: 'Indirect',
            },
            budgetFrequency: {monthly: 'maandelijks', yearly: 'jaarlijks'},
            budgetFrequencyUnit: {monthly: 'maand', yearly: 'jaar'},
            budgetTypeForNotificationMessage: {tag: 'tag', category: 'categorie'},
            deepDiveExpensifyCard: `<muted-text-label>Transacties met de Expensify Kaart worden automatisch geëxporteerd naar een "Expensify Kaart Passivarekening" dat wordt aangemaakt via <a href="${CONST.DEEP_DIVE_EXPENSIFY_CARD}">onze integratie</a>.</muted-text-label>`,
            travelBilling: 'Geconsolideerde reiskostenfacturatie exporteren als',
            travelBillingVendor: 'Reisaanbieder',
            travelBillingPayableAccount: 'Reiscrediteurenrekening',
            hr: 'HR',
            recruiting: 'Werving',
            rooms: 'Kamers',
            findDomain: 'Domein zoeken',
            cardAdminAlternateText: 'Werkruimtekaarten beheren.',
            peopleAdminAlternateText: 'Beheer leden en goedkeuringsworkflows.',
            paymentsAdminAlternateText: 'Workflowsbetalingen beheren.',
            approveOnlyAlternateText: 'Alleen rapporten goedkeuren.',
            readOnlyActionTitle: 'Niet zo snel...',
            readOnlyActionPrompt: 'Je rol in de workspace kan deze instellingen bekijken, maar niet bewerken.',
            noAccessActionPrompt: 'Je rol in deze workspace heeft geen toegang tot deze instellingen. Vraag een admin als je die nodig hebt.',
            connections: 'Verbindingen',
            newRoles: 'Nieuwe rollen',
            adminRoles: 'Beheerrollen',
            otherRoles: 'Andere rollen',
            roleSelectorDescription: `Wijs een rol toe om de werkruimte­rechten van een lid te beheren. <a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">Werkruimterollen vergelijken</a>.`,
            roleSelectorFeedback: 'Zie je de rol die je nodig hebt niet?',
            roleSelectorFeedbackLink: 'Laat het ons weten',
            archiveWorkspacesConfirmation: 'Weet je zeker dat je deze werkruimtes wilt archiveren?',
            archiveWorkspacesConfirmationWithConsequences: 'Weet je zeker dat je deze werkruimtes wilt archiveren? Dit zal:',
            archiveConsequenceExpensifyCardLimits: 'Stel alle Expensify Kaart-limieten in op $0',
            archiveConsequenceDeclinePurchases: 'Nieuwe aankooppogingen automatisch weigeren',
            archiveConsequenceUnassignCards: 'Alle kredietkaarten van leden loskoppelen',
            archiveConsequenceDeleteCardExpenses: 'Niet-ingediende kaartuitgaven permanent verwijderen',
            setAsDefaultShort: 'Instellen als standaard',
            exportMembers: 'Leden exporteren',
            archiveWorkspacesTitle: () => ({
                one: '1 workspace archiveren?',
                other: (count: number) => `${count} werkruimtes archiveren?`,
            }),
            leaveWorkspacesTitle: () => ({
                one: '1 workspace verlaten?',
                other: (count: number) => `${count} werkruimtes verlaten?`,
            }),
            leftWorkspacesTitle: (count: number, total: number) => `${count} van de ${total} werkruimtes verlaten`,
            archivedWorkspacesTitle: (count: number, total: number) => `${count} van de ${total} werkruimtes gearchiveerd`,
            archiveWorkspacesFailed: 'Je kunt geen werkruimtes archiveren die je niet bezit of die al gearchiveerd zijn. Controleer dit en probeer het opnieuw.',
            exportedMembersWorkspacesTitle: (count: number, total: number) => `Geëxporteerde leden van ${count} van de ${total} werkruimtes`,
            exportMembersFailed: 'Je kunt geen leden exporteren van werkruimtes waarvan je de leden niet kunt beheren. Controleer deze en probeer het opnieuw.',
        },
        createdForClient: {
            title: 'Je hebt een werkruimte voor je klant aangemaakt!',
            description: 'Geweldig nieuws 🎉. Neem contact met ons op als ze hulp nodig hebben bij de configuratie.',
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
            activeConnections: 'Actieve verbindingen',
            otherConnections: 'Overige verbindingen',
            connectionIdentifier: ({label, value}: {label: string; value: string}) => `${label}: ${value}`,
            tabs: {
                [CONST.TAB.CONNECTIONS.ALL]: 'Alles',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: 'Boekhouding',
                [CONST.TAB.CONNECTIONS.PEOPLE]: 'HR & People',
                [CONST.TAB.CONNECTIONS.RECRUITING]: 'Werving',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: 'Bonnetjes',
                [CONST.TAB.CONNECTIONS.AI]: 'AI & MCP',
            },
            findConnections: 'Verbindingen zoeken',
            configure: 'Configureren',
            fix: 'Oplossen',
            active: 'Actief',
            broken: 'Defect',
            brokenConnection: 'Kan niet synchroniseren vanwege een verbroken verbinding',
            replaceConnectionTitle: 'Verbinding vervangen?',
            offer: 'Aanbieding',
            replaceConnectionPrompt: (connectionName: string) => `Hiermee verwijder je je huidige ${connectionName}-verbinding.`,
            hrisListing: (providerName: string) => `${providerName} (HRIS)`,
            atsListing: (providerName: string) => `${providerName} (ATS)`,
            suggestIntegration: 'Zie je de jouwe niet? Stel een integratie voor, dan kijken we ernaar.',
            noResultsPrompt: '<muted-text><centered-text>Pas je zoekopdracht aan of <a href="#">stel een integratie voor</a>.</centered-text></muted-text>',
            allConnectedTitle: 'Je bent helemaal verbonden',
            allConnectedPrompt: '<muted-text><centered-text>Alles hier is al verbonden. Je kunt ook <a href="#">een integratie voorstellen</a>.</centered-text></muted-text>',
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
                subtitle: (organizationName: string) => (organizationName ? `Verbonden met ${organizationName}` : 'Automatiseer reis- en maaltijdbezorgingskosten in uw hele organisatie.'),
                sendInvites: 'Uitnodigingen versturen',
                sendInvitesDescription: 'Deze werkruimtedeelnemers hebben nog geen Uber for Business-account. Deselecteer alle deelnemers die je op dit moment niet wilt uitnodigen.',
                confirmInvite: 'Uitnodiging bevestigen',
                manageInvites: 'Uitnodigingen beheren',
                confirm: 'Bevestigen',
                allSet: 'Helemaal klaar',
                readyToRoll: 'Je bent er klaar voor',
                takeBusinessRideMessage: 'Maak een zakelijke rit en je Uber-bonnen worden in Expensify geïmporteerd. Scheur weg!',
                all: 'Alle',
                linked: 'Gekoppeld',
                outstanding: 'Openstaand',
                status: {
                    resend: 'Opnieuw verzenden',
                    invite: 'Uitnodigen',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: 'Gekoppeld',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: 'In behandeling',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: 'Opgeschort',
                },
                centralBillingAccount: 'Centraal facturatieaccount',
                centralBillingDescription: 'Kies waar je alle Uber-bonnen wilt importeren.',
                invitationFailure: 'Uitnodigen van lid voor Uber for Business is mislukt',
                autoInvite: 'Nieuwe werkruimteleden uitnodigen voor Uber for Business',
                autoRemove: 'Gedeactiveerde verwijderde werkruimteleden van Uber for Business',
                emptyContent: {
                    title: 'Geen openstaande uitnodigingen',
                    subtitle: 'Hoera! We hebben overal gezocht en geen openstaande uitnodigingen kunnen vinden.',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>Stel dagvergoedingen in om de dagelijkse uitgaven van werknemers te beheersen. <a href="${CONST.DEEP_DIVE_PER_DIEM}">Meer informatie</a>.</muted-text>`,
            amount: 'Bedrag',
            deleteRates: () => ({
                one: 'Tarief verwijderen',
                other: 'Tarieven verwijderen',
            }),
            deletePerDiemRate: 'Dagvergoeding verwijderen',
            deleteRatesError: 'We konden je dagvergoedingen niet verwijderen. Probeer het opnieuw.',
            findPerDiemRate: 'Vind dagvergoedingstarief',
            areYouSureDelete: () => ({
                one: 'Weet je zeker dat je dit tarief wilt verwijderen?',
                other: 'Weet je zeker dat je deze tarieven wilt verwijderen?',
            }),
            emptyList: {
                title: 'Dagvergoeding',
                subtitle: 'Stel dagvergoedingen in om de dagelijkse uitgaven van medewerkers te beheersen. Importeer tarieven uit een spreadsheet om te beginnen.',
            },
            requestEmptyList: {
                title: 'Nog geen dagvergoedingen',
                subtitle: (workspaceName?: string) =>
                    workspaceName
                        ? `${workspaceName} heeft geen dagvergoedingen. Vraag een beheerder om er een paar toe te voegen.`
                        : 'Deze workspace heeft geen dagvergoedingen. Vraag een beheerder om er een paar toe te voegen.',
                adminSubtitle: 'Voeg dagvergoedingen toe om je uitgaven te organiseren.',
            },
            importPerDiemRates: 'Daggeldtarieven importeren',
            editPerDiemRate: 'Dagvergoeding bewerken',
            editPerDiemRates: 'Dagvergoedingen bewerken',
            editDestinationSubtitle: (destination: string) => `Als je deze bestemming bijwerkt, wordt deze gewijzigd voor alle per diem-deeltarieven van ${destination}.`,
            editCurrencySubtitle: (destination: string) => `Als u deze valuta bijwerkt, wordt deze gewijzigd voor alle ${destination} daggeldsubtarieven.`,
            missingPerDiemUnit: 'Per diem is niet goed ingesteld in deze workspace. Neem contact op met Concierge voor hulp.',
        },
        qbd: {
            companyFile: 'Bedrijfsbestand',
            exportOutOfPocketExpensesDescription: 'Stel in hoe contante uitgaven worden geëxporteerd naar QuickBooks Desktop.',
            exportOutOfPocketExpensesCheckToggle: 'Markeer cheques als ‘later afdrukken’',
            exportDescription: 'Stel in hoe Expensify-gegevens worden geëxporteerd naar QuickBooks Desktop.',
            date: 'Exportdatum',
            exportInvoices: 'Facturen exporteren naar',
            exportExpensifyCard: 'Exporteer Expensify Kaart-transacties als',
            account: 'Account',
            accountDescription: 'Kies waar journaalposten moeten worden geboekt.',
            accountsPayable: 'Crediteuren',
            accountsPayableDescription: 'Kies waar je leveranciersfacturen wilt aanmaken.',
            bankAccount: 'Bankrekening',
            notConfigured: 'Niet geconfigureerd',
            bankAccountDescription: 'Kies vanaf waar cheques worden verzonden.',
            creditCardAccount: 'Creditcardrekening',
            exportDate: {
                label: 'Exportdatum',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar QuickBooks Desktop.',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum van laatste uitgave',
                        description: 'Datum van de meest recente uitgave in het rapport.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum waarop het rapport is geëxporteerd naar QuickBooks Desktop.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Ingediend op datum',
                        description: 'Datum waarop het rapport ter goedkeuring is ingediend.',
                    },
                },
            },
            exportCheckDescription: 'We maken een gespecificeerde cheque voor elk Expensify-rapport en versturen die vanaf de onderstaande bankrekening.',
            exportJournalEntryDescription: 'We maken een gespecificeerde journaalpost voor elk Expensify-rapport en boeken deze op de onderstaande rekening.',
            exportVendorBillDescription:
                'We maken een gespecificeerde leveranciersfactuur voor elk Expensify-rapport en voegen die toe aan de onderstaande rekening. Als deze periode is afgesloten, boeken we op de 1e dag van de eerstvolgende open periode.',
            outOfPocketTaxEnabledDescription:
                'QuickBooks Desktop ondersteunt geen belastingen op exports van journaalposten. Omdat je belastingen hebt ingeschakeld in je werkruimte, is deze exportoptie niet beschikbaar.',
            outOfPocketTaxEnabledError: 'Boekingen zijn niet beschikbaar wanneer belastingen zijn ingeschakeld. Kies een andere exportoptie.',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Creditcard',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Factuur van leverancier',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Boekingsstuk',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Controleren',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]:
                    'We maken een gespecificeerde cheque voor elk Expensify-rapport en versturen die vanaf de onderstaande bankrekening.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    'We koppelen automatisch de naam van de handelaar op de creditcardtransactie aan de bijbehorende leveranciers in QuickBooks. Als er geen leveranciers bestaan, maken we een leverancier ‘Credit Card Misc.’ aan voor de koppeling.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'We maken een gespecificeerde leveranciersfactuur voor elk Expensify-rapport met de datum van de laatste uitgave en voegen deze toe aan de onderstaande rekening. Als deze periode is afgesloten, boeken we op de 1e van de eerstvolgende open periode.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Kies waar je creditcardtransacties worden geëxporteerd.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Kies een leverancier om toe te passen op alle creditcardtransacties.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: 'Kies vanaf waar cheques worden verzonden.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Leveranciersfacturen zijn niet beschikbaar wanneer locaties zijn ingeschakeld. Kies een andere exportoptie.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Cheques zijn niet beschikbaar wanneer locaties zijn ingeschakeld. Kies een andere exportoptie.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Boekingen zijn niet beschikbaar wanneer belastingen zijn ingeschakeld. Kies een andere exportoptie.',
            },
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg de rekening toe in QuickBooks Desktop en synchroniseer de verbinding opnieuw',
            qbdSetup: 'QuickBooks Desktop-configuratie',
            requiredSetupDevice: {
                title: 'Kan geen verbinding maken vanaf dit apparaat',
                body1: 'Je moet deze verbinding instellen vanaf de computer waarop je QuickBooks Desktop-bedrijfsbestand wordt gehost.',
                body2: 'Zodra je bent verbonden, kun je overal synchroniseren en exporteren.',
            },
            setupPage: {
                title: 'Open deze link om te verbinden',
                body: 'Voltooi de installatie door de volgende link te openen op de computer waarop QuickBooks Desktop wordt uitgevoerd.',
                setupErrorTitle: 'Er is iets misgegaan',
                setupErrorBody: (conciergeLink: string) =>
                    `<muted-text><centered-text>De QuickBooks Desktop-verbinding werkt op dit moment niet. Probeer het later opnieuw of <a href="${conciergeLink}">neem contact op met Concierge</a> als het probleem blijft bestaan.</centered-text></muted-text>`,
            },
            importDescription: 'Kies welke coderingconfiguraties je wilt importeren van QuickBooks Desktop naar Expensify.',
            classes: 'Klassen',
            items: 'Items',
            customers: 'Klanten/projecten',
            exportCompanyCardsDescription: 'Stel in hoe aankopen met bedrijfskaarten worden geëxporteerd naar QuickBooks Desktop.',
            defaultVendorDescription: 'Stel een standaardleverancier in die bij export op alle creditcardtransacties wordt toegepast.',
            accountsDescription: 'Je rekeningschema uit QuickBooks Desktop wordt in Expensify geïmporteerd als categorieën.',
            accountsSwitchTitle: 'Kies of je nieuwe rekeningen wilt importeren als ingeschakelde of uitgeschakelde categorieën.',
            accountsSwitchDescription: 'Ingeschakelde categorieën zijn beschikbaar voor leden om te selecteren wanneer zij hun declaraties aanmaken.',
            classesDescription: 'Kies hoe je QuickBooks Desktop-klassen in Expensify wilt verwerken.',
            tagsDisplayedAsDescription: 'Regelniveau',
            reportFieldsDisplayedAsDescription: 'Rapportniveau',
            customersDescription: 'Kies hoe je QuickBooks Desktop-klanten/projecten in Expensify wilt verwerken.',
            advancedConfig: {
                autoSyncDescription: 'Expensify synchroniseert elke dag automatisch met QuickBooks Desktop.',
                createEntities: 'Entiteiten automatisch aanmaken',
                createEntitiesDescription: 'Maak automatisch leveranciersgegevens van werknemers aan in QuickBooks Desktop als ze nog niet bestaan.',
                fxExpenseAccount: 'Rekening voor valutaomrekeningskosten',
                fxExpenseAccountDescription:
                    'Wanneer je bedrijf de kosten voor valutaconversie dekt bij een terugbetaling die in het buitenland wordt betaald, voegen we deze toe aan de export als een extra regel die aan deze rekening wordt gekoppeld.',
            },
            itemsDescription: 'Kies hoe je QuickBooks Desktop-items in Expensify wilt verwerken.',
            accountingMethods: {
                label: 'Wanneer exporteren',
                description: 'Kies wanneer de onkosten moeten worden geëxporteerd:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Opbouw',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Contante uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uit eigen zak gemaakte uitgaven worden geëxporteerd zodra ze zijn betaald',
                },
            },
            noVendorsFoundDescription: 'Voeg leveranciers toe in QuickBooks Desktop en synchroniseer de verbinding daarna opnieuw',
        },
        qbo: {
            connectedTo: 'Verbonden met',
            entity: 'Entiteit',
            entitySelectDescription: 'Selecteer de entiteit om met deze workspace te synchroniseren.',
            connectNewEntity: 'Nieuwe entiteit koppelen',
            importDescription: (integrationName = 'QuickBooks Online') => `Kies welke coderingsconfiguraties je wilt importeren van ${integrationName} naar Expensify.`,
            classes: 'Klassen',
            locations: 'Locaties',
            customers: 'Klanten/projecten',
            items: 'Artikelen',
            accountsDescription: (integrationName = 'QuickBooks Online') => `Je ${integrationName}-rekeningschema wordt in Expensify geïmporteerd als categorieën.`,
            accountsSwitchTitle: 'Kies of je nieuwe rekeningen wilt importeren als ingeschakelde of uitgeschakelde categorieën.',
            accountsSwitchDescription: 'Ingeschakelde categorieën zijn beschikbaar voor leden om te selecteren wanneer zij hun declaraties aanmaken.',
            classesDescription: (integrationName = 'QuickBooks Online') => `Kies hoe je ${integrationName}‑klassen in Expensify wilt verwerken.`,
            customersDescription: (integrationName = 'QuickBooks Online') => `Kies hoe je ${integrationName}-klanten/-projecten in Expensify wilt afhandelen.`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `Kies hoe je ${integrationName}-locaties in Expensify wilt verwerken.`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `Kies hoe je ${integrationName}-artikelen in Expensify wilt verwerken.`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `Kies hoe je ${integrationName}-belastingen in Expensify wilt afhandelen.`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} ondersteunt geen locaties op regelniveau voor cheques of leveranciersfacturen. Als je locaties op regelniveau wilt gebruiken, zorg er dan voor dat je boekingen en creditcard-/debitcarduitgaven gebruikt.`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') =>
                `${integrationName} ondersteunt geen belastingen op journaalposten. Wijzig je exportoptie naar leveranciersfactuur of cheque.`,
            exportDescription: (integrationName = 'QuickBooks Online') => `Configureren hoe Expensify-gegevens worden geëxporteerd naar ${integrationName}.`,
            date: 'Exportdatum',
            exportInvoices: 'Facturen exporteren naar',
            exportExpensifyCard: 'Exporteer Expensify Kaart-transacties als',
            exportDate: {
                label: 'Exportdatum',
                description: (integrationName = 'QuickBooks Online') => `Gebruik deze datum bij het exporteren van rapporten naar ${integrationName}.`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum van laatste uitgave',
                        description: 'Datum van de meest recente uitgave in het rapport.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: (integrationName = 'QuickBooks Online') => `Datum waarop het rapport is geëxporteerd naar ${integrationName}.`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Ingediend op datum',
                        description: 'Datum waarop het rapport ter goedkeuring is ingediend.',
                    },
                },
            },
            receivable: 'Debiteuren',
            archive: 'Archief debiteuren',
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `Gebruik deze rekening bij het exporteren van facturen naar ${integrationName}.`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `Stel in hoe aankopen met bedrijfskaarten worden geëxporteerd naar ${integrationName}.`,
            vendor: 'Leverancier',
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `Stel in hoe contante uitgaven worden geëxporteerd naar ${integrationName}.`,
            exportCheckDescription: 'We maken een gespecificeerde cheque voor elk Expensify-rapport en versturen die vanaf de onderstaande bankrekening.',
            exportJournalEntryDescription: 'We maken een gespecificeerde journaalpost voor elk Expensify-rapport en boeken deze op de onderstaande rekening.',
            exportVendorBillDescription:
                'We maken een gespecificeerde leveranciersfactuur voor elk Expensify-rapport en voegen die toe aan de onderstaande rekening. Als deze periode is afgesloten, boeken we op de 1e dag van de eerstvolgende open periode.',
            account: 'Account',
            accountDescription: 'Kies waar journaalposten moeten worden geboekt.',
            accountsPayable: 'Crediteuren',
            accountsPayableDescription: 'Kies waar je leveranciersfacturen wilt aanmaken.',
            bankAccount: 'Bankrekening',
            notConfigured: 'Niet geconfigureerd',
            bankAccountDescription: 'Kies vanaf waar cheques worden verzonden.',
            creditCardAccount: 'Creditcardrekening',
            travelBillingDescription: (integrationName = 'QuickBooks Online') =>
                `Reiskosten worden als creditcardkosten geëxporteerd naar het hieronder opgegeven ${integrationName}-account.`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} ondersteunt geen locaties op leveranciersfactuur-exporten wanneer locaties als tags worden geïmporteerd. Omdat je in je werkruimte locaties als tags hebt geïmporteerd, is deze exportoptie niet beschikbaar.`,
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} ondersteunt geen belastingen op exports van journaalboekingen. Omdat je belastingen hebt ingeschakeld in je workspace, is deze exportoptie niet beschikbaar.`,
            outOfPocketTaxEnabledError: 'Boekingen zijn niet beschikbaar wanneer belastingen zijn ingeschakeld. Kies een andere exportoptie.',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `Expensify wordt elke dag automatisch gesynchroniseerd met ${integrationName}.`,
                inviteEmployees: 'Werknemers uitnodigen',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') => `Import ${integrationName}-medewerkersgegevens en nodig medewerkers uit naar deze werkruimte.`,
                createEntities: 'Entiteiten automatisch aanmaken',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') =>
                    `Maak automatisch leveranciersgegevens van werknemers aan in ${integrationName} als ze nog niet bestaan, en maak automatisch klanten aan bij het exporteren van facturen.`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') =>
                    `Elke keer dat een rapport wordt betaald via Expensify ACH, wordt de bijbehorende rekeningbetaling aangemaakt in de onderstaande ${integrationName}-account.`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `${integrationName}-betaalrekening voor rekeningen`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `${integrationName}-incassoaccount voor facturen`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') => `Kies vanwaar je rekeningen wilt betalen en wij maken de betaling aan in ${integrationName}.`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') =>
                    `Kies waar je factuurbetalingen wilt ontvangen en we maken de betaling aan in ${integrationName}.`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `Rekening voor wisselkoerskosten van ${integrationName}`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') =>
                    `Als je bedrijf de kosten voor valutaconversie dekt voor een betaling in het buitenland, boeken we die kosten als een journaalpost op deze rekening in ${integrationName}.`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `We koppelen de naam van de handelaar op de debetkaarttransactie automatisch aan alle bijbehorende leveranciers in ${integrationName}. Als er geen leveranciers bestaan, maken we een leverancier ‘Debit Card Misc.’ aan voor de koppeling.`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `We koppelen automatisch de naam van de handelaar op de creditcardtransactie aan de bijbehorende leveranciers in ${integrationName}. Als er geen leveranciers bestaan, maken we een leverancier ‘Credit Card Misc.’ aan voor de koppeling.`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: 'Debetkaart',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Creditcard',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Factuur van leverancier',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Boekingsstuk',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Controleren',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'We maken een gespecificeerde leveranciersfactuur voor elk Expensify-rapport met de datum van de laatste uitgave en voegen deze toe aan de onderstaande rekening. Als deze periode is afgesloten, boeken we op de 1e van de eerstvolgende open periode.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: 'Kies waar u de debetkaarttransacties wilt exporteren.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Kies waar je creditcardtransacties worden geëxporteerd.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Kies een leverancier om toe te passen op alle creditcardtransacties.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Leveranciersfacturen zijn niet beschikbaar wanneer locaties zijn ingeschakeld. Kies een andere exportoptie.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Cheques zijn niet beschikbaar wanneer locaties zijn ingeschakeld. Kies een andere exportoptie.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]: 'Boekingen zijn niet beschikbaar wanneer belastingen zijn ingeschakeld. Kies een andere exportoptie.',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Kies een geldig grootboekrekening voor export van leveranciersfacturen',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Kies een geldig rekeningnummer voor export van boekingen',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Kies een geldig rekeningnummer voor het exporteren van cheques',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `Om leveranciersfacturen te kunnen exporteren, moet je een crediteurenrekening instellen in ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') =>
                    `Om journaalboeking-export te gebruiken, stel een journaalrekening in in ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') =>
                    `Om de cheque-export te gebruiken, richt een bankrekening in in ${integrationName}`,
            },
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `Voeg de rekening toe in ${integrationName} en synchroniseer de verbinding opnieuw.`,
            accountingMethods: {
                label: 'Wanneer exporteren',
                description: 'Kies wanneer de onkosten moeten worden geëxporteerd:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Opbouw',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Contante uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uit eigen zak gemaakte uitgaven worden geëxporteerd zodra ze zijn betaald',
                },
            },
        },
        workspaceList: {
            joinNow: 'Nu lid worden',
            askToJoin: 'Toetreding vragen',
        },
        xero: {
            organization: 'Xero-organisatie',
            organizationDescription: 'Kies de Xero-organisatie waarvan je gegevens wilt importeren.',
            importDescription: 'Kies welke coderingsconfiguraties je wilt importeren van Xero naar Expensify.',
            accountsDescription: 'Je Xero-rekeningschema wordt in Expensify geïmporteerd als categorieën.',
            accountsSwitchTitle: 'Kies of je nieuwe rekeningen wilt importeren als ingeschakelde of uitgeschakelde categorieën.',
            accountsSwitchDescription: 'Ingeschakelde categorieën zijn beschikbaar voor leden om te selecteren wanneer zij hun declaraties aanmaken.',
            trackingCategories: 'Trackingcategorieën',
            trackingCategoriesDescription: 'Kies hoe je Xero-trackingcategorieën in Expensify wilt verwerken.',
            mapTrackingCategoryTo: (categoryName: string) => `Koppel Xero ${categoryName} aan`,
            mapTrackingCategoryToDescription: (categoryName: string) => `Kies waar je ${categoryName} aan wilt koppelen bij het exporteren naar Xero.`,
            customers: 'Klanten opnieuw factureren',
            customersDescription:
                'Kies of je klanten in Expensify opnieuw wilt factureren. Je Xero-klantcontacten kunnen aan onkosten worden gekoppeld en worden naar Xero geëxporteerd als een verkoopfactuur.',
            taxesDescription: 'Kies hoe je Xero-belastingen in Expensify wilt verwerken.',
            notImported: 'Niet geïmporteerd',
            notConfigured: 'Niet geconfigureerd',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Standaard Xero-contact',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: 'Tags',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: 'Rapportvelden',
            },
            exportDescription: 'Configureren hoe Expensify-gegevens worden geëxporteerd naar Xero.',
            purchaseBill: 'Inkoopfactuur',
            exportDeepDiveCompanyCard:
                'Geëxporteerde uitgaven worden als banktransacties geboekt op de onderstaande Xero-bankrekening, en transactiedata komen overeen met de data op je bankafschrift.',
            bankTransactions: 'Banktransacties',
            travelBillingDescription: 'Reiskosten worden als banktransacties geëxporteerd naar het hieronder opgegeven Xero-account.',
            xeroBankAccount: 'Xero-bankrekening',
            bankAccount: 'Bankrekening',
            xeroBankAccountDescription: 'Kies waar onkosten als banktransacties worden geboekt.',
            exportExpensesDescription: 'Rapporten worden geëxporteerd als een inkoopfactuur met de datum en status die hieronder zijn geselecteerd.',
            purchaseBillDate: 'Aankoopfactuurdatum',
            exportInvoices: 'Facturen exporteren als',
            salesInvoice: 'Verkoopfactuur',
            exportInvoicesDescription: 'Verkoopfacturen tonen altijd de datum waarop de factuur is verzonden.',
            advancedConfig: {
                autoSyncDescription: 'Expensify wordt elke dag automatisch met Xero gesynchroniseerd.',
                purchaseBillStatusTitle: 'Status van inkoopfactuur',
                reimbursedReportsDescription: 'Telkens wanneer een rapport wordt betaald via Expensify ACH, wordt de bijbehorende rekeningbetaling aangemaakt in de Xero-account hieronder.',
                xeroBillPaymentAccount: 'Xero-betaalrekening voor facturen',
                xeroInvoiceCollectionAccount: 'Xero-incasso rekening voor facturen',
                xeroBillPaymentAccountDescription: 'Kies vanwaar je rekeningen wilt betalen en wij maken de betaling aan in Xero.',
                invoiceAccountSelectorDescription: 'Kies waar je factuurbetalingen wilt ontvangen en wij maken de betaling aan in Xero.',
                xeroFxExpenseAccount: 'Xero-account voor valutaconversiekosten',
                fxExpenseAccountDescription:
                    'Wanneer je bedrijf de kosten voor valutaconversie dekt voor een betaling in het buitenland, boeken we die kosten op deze rekening in Xero als een ‘spend money’-transactie.',
            },
            exportDate: {
                label: 'Aankoopfactuurdatum',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar Xero.',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum van laatste uitgave',
                        description: 'Datum van de meest recente uitgave in het rapport.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum waarop het rapport naar Xero is geëxporteerd.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Ingediend op datum',
                        description: 'Datum waarop het rapport ter goedkeuring is ingediend.',
                    },
                },
            },
            invoiceStatus: {
                label: 'Status van inkoopfactuur',
                description: 'Gebruik deze status bij het exporteren van aankoopfacturen naar Xero.',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: 'Conceptversie',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: 'In afwachting van goedkeuring',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: 'In afwachting van betaling',
                },
            },
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg het account toe in Xero en synchroniseer de verbinding opnieuw',
            noVendorsFoundDescription: 'Voeg leveranciers toe in Xero en synchroniseer de verbinding opnieuw',
            accountingMethods: {
                label: 'Wanneer exporteren',
                description: 'Kies wanneer de onkosten moeten worden geëxporteerd:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Opbouw',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Contante uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uit eigen zak gemaakte uitgaven worden geëxporteerd zodra ze zijn betaald',
                },
            },
        },
        sageIntacct: {
            preferredExporter: 'Voorkeurs-exporteur',
            taxSolution: 'Belastingoplossing',
            notConfigured: 'Niet geconfigureerd',
            exportDate: {
                label: 'Exportdatum',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum van laatste uitgave',
                        description: 'Datum van de meest recente uitgave in het rapport.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum waarop het rapport is geëxporteerd naar Sage Intacct.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Ingediend op datum',
                        description: 'Datum waarop het rapport ter goedkeuring is ingediend.',
                    },
                },
            },
            reimbursableExpenses: {
                description: 'Stel in hoe uit eigen zak betaalde onkosten worden geëxporteerd naar Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: 'Onkostendeclaraties',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Leveranciersfacturen',
                },
            },
            nonReimbursableExpenses: {
                description: 'Stel in hoe aankopen met bedrijfskaarten worden geëxporteerd naar Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: 'Creditcards',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Leveranciersfacturen',
                },
            },
            travelBillingDescription: 'Reiskosten worden als creditcardkosten geëxporteerd naar het hieronder opgegeven Sage Intacct-account.',
            creditCardAccount: 'Creditcardrekening',
            defaultVendor: 'Standaardleverancier',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable
                    ? `Stel een standaardleverancier in die wordt toegepast op vergoedbare uitgaven waarvoor geen overeenkomende leverancier in Sage Intacct is.`
                    : `Declaraties die niet overeenkomen met je Sage Intacct-leveranciers worden standaard aan deze leverancier toegewezen.`,
            exportDescription: 'Configureer hoe Expensify-gegevens worden geëxporteerd naar Sage Intacct.',
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: `Voeg de rekening toe in Sage Intacct en synchroniseer de verbinding opnieuw`,
            autoSync: 'Automatisch synchroniseren',
            autoSyncDescription: 'Expensify wordt elke dag automatisch gesynchroniseerd met Sage Intacct.',
            inviteEmployees: 'Werknemers uitnodigen',
            inviteEmployeesDescription:
                'Importeren van Sage Intacct-medewerkersgegevens en medewerkers uitnodigen voor deze workspace. Je goedkeuringsworkflow wordt standaard ingesteld op goedkeuring door de manager en kan verder worden geconfigureerd op de pagina Leden.',
            syncReimbursedReports: 'Geverifieerde rapporten synchroniseren',
            syncReimbursedReportsDescription:
                'Elke keer dat een rapport wordt betaald via Expensify ACH, wordt de bijbehorende factuurbeta ling aangemaakt in de Sage Intacct-rekening hieronder.',
            paymentAccount: 'Sage Intacct-betaalrekening',
            accountingMethods: {
                label: 'Wanneer exporteren',
                description: 'Kies wanneer de onkosten moeten worden geëxporteerd:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Opbouw',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Contante uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uit eigen zak gemaakte uitgaven worden geëxporteerd zodra ze zijn betaald',
                },
            },
            fxExpenseAccount: 'Sage Intacct rekening voor kosten valutaconversie',
            fxExpenseAccountDescription:
                'Wanneer je bedrijf de kosten voor valutaconversie dekt voor een betaling in het buitenland, boeken we die kosten in Sage Intacct op deze rekening als een memoriaalboeking.',
        },
        certinia: {
            salesforceInstanceURL: 'Salesforce-instantie-URL',
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: 'Bedrijf',
            autoSyncDescription: 'Expensify wordt elke dag automatisch met Certinia gesynchroniseerd.',
            syncReimbursedReportsDescription:
                'Als deze optie is ingeschakeld, wordt elke keer dat een te betalen factuur in FFA wordt betaald, het bijbehorende Expensify-rapport automatisch als terugbetaald gemarkeerd.',
            taxNonBillable: 'Belasting als niet-factureerbaar exporteren',
            taxNonBillableDescription:
                'Bij het exporteren van factureerbare uitgaven die zijn gecodeerd met belastingtarieven uit Expensify, wordt het belastinggedeelte als niet-factureerbaar gemarkeerd bij export naar Certinia PSA.',
            foreignCurrencyAmount: 'Bedrag in vreemde valuta exporteren',
            foreignCurrencyAmountDescription:
                'Als je vergoedbare uitgaven als declaraties exporteert, exporteren we het oorspronkelijke vreemde-valutabedrag van elke transactie naar Certinia, als dit bestaat.',
            exportDescription: 'Stel in hoe Expensify-gegevens worden geëxporteerd naar Certinia.',
            payableInvoices: 'Te betalen facturen',
            exportStatus: {
                label: 'Status te betalen factuur',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: 'Voltooien',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: 'Bezig',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: 'Goedgekeurd',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: 'Ingediend',
                },
            },
            reportExportStatus: {
                label: 'Status van declaratie',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: 'Goedgekeurd',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: 'Ingediend',
                },
            },
            exportDate: {
                label: 'Vervaldatum factuur',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: 'Datum van laatste uitgave',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: 'Indiendatum rapport',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: 'Exportdatum',
                },
            },
            exportReimbursable: {
                label: 'Terugbetaalbare declaraties exporteren als',
                helperText: 'Declarabele uitgaven worden geëxporteerd als te betalen facturen op naam van de werknemer.',
            },
            exportNonReimbursable: {label: 'Niet-declarabele uitgaven exporteren als'},
            expenseReports: 'Declaraties',
            exportReimbursableExpenseReports: {helperText: 'Declarabele uitgaven worden geëxporteerd als declaraties op naam van de werknemer.'},
            exportNonReimbursableExpenseReports: {helperText: 'Niet-declarabele uitgaven worden geëxporteerd als declaraties op naam van de werknemer.'},
            noVendorsFoundDescription: 'Synchroniseer de verbinding opnieuw nadat leveranciers zijn toegevoegd in Certinia.',
            noCompaniesFound: 'Geen bedrijven gevonden',
            noCompaniesFoundDescription: 'Synchroniseer de verbinding opnieuw nadat bedrijven zijn toegevoegd in Certinia.',
            prerequisites: {
                title: 'Voordat je verbinding maakt',
                installBundle: 'Installeer het Expensify-pakket',
                installBundlePSAHeader: 'Voor PSA/SRP-koppelingen:',
                installBundleDescription: 'Installeer de Expensify-bundel in Salesforce door op deze link te klikken:',
                installBundlePSALink: ({version}: {version: string}) => `Installeer PSA/SRP Expensify-bundel (versie ${version})`,
                installBundleFFAHeader: 'Voor FFA-verbindingen:',
                installBundleFFALink: ({version}: {version: string}) => `Expensify-bundel voor FFA installeren (versie ${version})`,
                installBundleConfirm: 'Ik heb de bundel geïnstalleerd',
                setupContacts: 'Gebruiker en contacten instellen',
                setupContactsBullet1:
                    'Maak zowel een Gebruiker als een Contact voor jezelf aan in Certinia als deze nog niet bestaan en zorg ervoor dat het e‑mailadres overeenkomt met je primaire e‑mail in Expensify.',
                setupContactsBullet2:
                    'Maak contacten aan voor elke medewerker die declaraties gaat indienen en voor elke rapportgoedkeurder. Zorg ervoor dat het e-mailadres van elk contact overeenkomt met het e-mailadres van het Expensify-account van de medewerker.',
                setupContactsBullet3: 'Stel per contact/bron machtigingen in voor je gebruiker.',
                setupContactsConfirm: 'Ik heb de gebruiker en de contacten ingesteld',
                oauth: 'Log in via Salesforce',
                oauthDescription: 'Om de installatie te voltooien, moet je je aanmelden via Salesforce en Certinia.\n\nGebruik de knop hieronder om door te gaan.',
                connectButton: 'Verbind met Certinia',
                connectSandboxButton: 'Verbind met Certinia Sandbox',
            },
            import: {
                chartOfAccounts: 'Rekeningschema',
                chartOfAccountsDescription: 'Het grootboekschema wordt in Expensify geïmporteerd als categorieën.',
                dimensionMapping: ({n}: {n: number}) => `Dimensie ${n}`,
                dimensions: {dimension1: 'Dimensie 1', dimension2: 'Dimensie 2', dimension3: 'Dimensie 3', dimension4: 'Dimensie 4'},
                doNotMap: 'Niet toewijzen',
                doNotMapSubtitle: 'Standaard werknemersbron gebruiken',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: 'Niet toewijzen',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: 'Geïmporteerd als labels',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: 'Geïmporteerd als rapportvelden',
                },
                expenseTypeGlaMappings: 'Kosten-type GLA-koppelingen',
                expenseTypeGlaMappingsDescription: 'FinancialForce Expense Type GLA-koppelingen worden in Expensify geïmporteerd als categorieën.',
                tagsMappedTo: 'Tags moeten worden toegewezen aan',
                milestones: 'Mijlpalen',
                milestonesDescription: 'Als deze optie is ingeschakeld, worden met PSA-projecten gekoppelde mijlpalen gesynchroniseerd met Expensify.',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: 'Projecten en opdrachten',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: 'Projecten',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: 'Taken',
                },
            },
            fxExpenseAccount: 'Rekening voor wisselkoerskosten',
            fxExpenseAccountDescription:
                'Wanneer je bedrijf de kosten voor valutaomrekening dekt voor een betaling in het buitenland, voegen we die kosten toe aan de te betalen factuur als een regel die op deze rekening wordt geboekt.',
            noExpenseAccountsFound: 'Geen accounts gevonden',
            noExpenseAccountsFoundDescription: 'Synchroniseer de verbinding opnieuw nadat de grootboekrekeningen in Certinia zijn toegevoegd.',
        },
        netsuite: {
            subsidiary: 'Dochteronderneming',
            subsidiarySelectDescription: 'Kies de dochteronderneming in NetSuite waaruit je gegevens wilt importeren.',
            exportDescription: 'Configureer hoe Expensify-gegevens worden geëxporteerd naar NetSuite.',
            exportInvoices: 'Facturen exporteren naar',
            journalEntriesTaxPostingAccount: 'Belastingboekingrekening voor journaalposten',
            journalEntriesProvTaxPostingAccount: 'Boekingen provinciale belastingboekingsrekening',
            foreignCurrencyAmount: 'Bedrag in vreemde valuta exporteren',
            exportToNextOpenPeriod: 'Exporteren naar volgende open periode',
            exportToNextOpenPeriodLockedSubtitle: 'Om exporteren naar de volgende open periode uit te schakelen, schakel eerst het splitsen van niet-vergoedbare exports per periode uit.',
            splitExportsByPostingPeriod: 'Exports splitsen per boekingsperiode',
            splitExportsByPostingPeriodSubtitle: 'Schakel exporteren naar de volgende open periode in om het splitsen van niet-vergoedbare exports per periode in NetSuite in te schakelen',
            nonReimbursableJournalPostingAccount: 'Niet-vergoedbaar journaalboekkostenrekening',
            reimbursableJournalPostingAccount: 'Boekhoudrekening voor terugbetaalbare boeking',
            journalPostingPreference: {
                label: 'Voorkeur voor het boeken van journaalposten',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: 'Enkele boeking per uitgave',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: 'Enkele, uitgesplitste boeking per rapport',
                },
            },
            invoiceItem: {
                label: 'Factuurregel',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: 'Maak er één voor mij',
                        description: 'We maken een “Expensify-factuurregel” voor je aan bij het exporteren (als die nog niet bestaat).',
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: 'Selecteer bestaand',
                        description: 'We koppelen facturen van Expensify aan het item dat hieronder is geselecteerd.',
                    },
                },
            },
            exportDate: {
                label: 'Exportdatum',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar NetSuite.',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum van laatste uitgave',
                        description: 'Datum van de meest recente uitgave in het rapport.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum waarop het rapport is geëxporteerd naar NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: 'Ingediend op datum',
                        description: 'Datum waarop het rapport ter goedkeuring is ingediend.',
                    },
                },
            },
            creditCardAccount: 'Creditcardrekening',
            creditCardAccountHelperText: (isSet: boolean) =>
                isSet
                    ? 'We gebruiken deze rekening voor kaarten die geen eigen exportrekening hebben.'
                    : 'Kies een standaardrekening. We gebruiken deze voor kaarten die geen eigen exportrekening hebben.',
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) =>
                isSet ? 'We gebruiken deze leverancier voor uitgaven zonder leverancier.' : 'Kies een standaardleverancier. We gebruiken deze voor uitgaven zonder leverancier.',
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: 'Creditcardkosten',
                        nonReimbursableDescription: 'Uitgaven van bedrijfskaarten worden geëxporteerd naar NetSuite als afzonderlijke creditcardkosten, gedateerd met elke aankoop.',
                        legacyTaxHelper: 'Creditcardkosten ondersteunen geen NetSuite legacy tax. Als je legacy tax gebruikt, kies dan een ander exporttype.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: 'Onkostendeclaraties',
                        reimbursableDescription: 'Uit eigen zak betaalde onkosten worden als onkostendeclaraties geëxporteerd naar NetSuite.',
                        nonReimbursableDescription: 'Bedrijfspaskosten worden als onkostendeclaraties naar NetSuite geëxporteerd.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: 'Leveranciersfacturen',
                        reimbursableDescription: Str.dedent(`
                            Uitgaven uit eigen zak worden geëxporteerd als rekeningen die betaalbaar zijn aan de hieronder opgegeven NetSuite-leverancier.

                            Als je een specifieke leverancier voor elke kaart wilt instellen, ga dan naar *Instellingen > Domeinen > Bedrijfskaarten*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Uitgaven op bedrijfskaarten worden geëxporteerd als facturen die betaalbaar zijn aan de hieronder opgegeven NetSuite-leverancier.

                            Als je voor elke kaart een specifieke leverancier wilt instellen, ga dan naar *Instellingen > Domeinen > Bedrijfskaarten*.
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: 'Boekingen',
                        reimbursableDescription: Str.dedent(`
                            Uitgaven uit eigen zak worden als journaalposten geëxporteerd naar de hieronder opgegeven NetSuite‑rekening.

                            Als je voor elke kaart een specifieke leverancier wilt instellen, ga dan naar *Instellingen > Domeinen > Bedrijfskaarten*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Bedrijfspaskosten worden geëxporteerd als journaalposten naar de NetSuite-rekening die hieronder is opgegeven.

                            Als je voor elke kaart een specifieke leverancier wilt instellen, ga dan naar *Instellingen > Domeinen > Bedrijfspassen*.
                        `),
                        travelDescription: 'Reiskosten worden geëxporteerd als journaalposten naar de hieronder opgegeven NetSuite-rekening.',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    'Als je de exportinstelling voor bedrijfskaarten wijzigt naar onkostendeclaraties, worden NetSuite-leveranciers en boekingsrekeningen voor individuele kaarten uitgeschakeld.\n\nMaak je geen zorgen, we bewaren je vorige selecties voor het geval je later weer wilt terugschakelen.',
            },
            advancedConfig: {
                autoSyncDescription: 'Expensify synchroniseert elke dag automatisch met NetSuite.',
                reimbursedReportsDescription:
                    'Elke keer dat een rapport wordt betaald via Expensify ACH, wordt de bijbehorende rekeningbetaling aangemaakt in het onderstaande NetSuite-account.',
                reimbursementsAccount: 'Vergoedingenrekening',
                reimbursementsAccountDescription: 'Kies de bankrekening die je voor terugbetalingen wilt gebruiken, dan maken wij de bijbehorende betaling aan in NetSuite.',
                collectionsAccount: 'Incassorekening',
                collectionsAccountDescription: 'Zodra een factuur in Expensify als betaald is gemarkeerd en naar NetSuite is geëxporteerd, verschijnt deze bij de onderstaande rekening.',
                approvalAccount: 'Crediteurengoedkeuringsaccount',
                approvalAccountDescription:
                    'Kies de rekening waartegen transacties in NetSuite worden goedgekeurd. Als je terugbetaalde rapporten synchroniseert, is dit ook de rekening waartegen rekeningbetalingen worden aangemaakt.',
                defaultApprovalAccount: 'NetSuite-standaard',
                inviteEmployees: 'Nodig medewerkers uit en stel goedkeuringen in',
                inviteEmployeesDescription:
                    'Import NetSuite-medewerkersrecords en nodig werknemers uit naar deze werkruimte. Uw goedkeuringsworkflow wordt standaard ingesteld op goedkeuring door de manager en kan verder worden geconfigureerd op de pagina *Leden*.',
                inviteEmployeesWithApproversDescription:
                    'Import NetSuite-medewerkersrecords en nodig werknemers uit naar deze werkruimte. NetSuite stelt hun goedkeurders in, dus uw goedkeuringsworkflows worden in NetSuite beheerd.',
                autoCreateEntities: 'Medewerkers/leveranciers automatisch aanmaken',
                enableCategories: 'Nieuw geïmporteerde categorieën inschakelen',
                customFormID: 'Aangepaste formulier-ID',
                customFormIDDescription:
                    'Standaard maakt Expensify boekingen aan met behulp van het voorkeurs-transactieformulier dat is ingesteld in NetSuite. Als alternatief kun je een specifiek transactieformulier aanwijzen dat moet worden gebruikt.',
                customFormIDReimbursable: 'Uit eigen zak gemaakte uitgave',
                customFormIDNonReimbursable: 'Uitgave met bedrijfskaart',
                exportReportsTo: {
                    label: 'Goedkeuringsniveau van onkostendeclaratie',
                    description:
                        'Zodra een onkostendeclaratie in Expensify is goedgekeurd en naar NetSuite is geëxporteerd, kun je in NetSuite een extra goedkeuringsniveau instellen vóór het boeken.',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'Standaardvoorkeur voor NetSuite',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: 'Alleen door supervisor goedgekeurd',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: 'Alleen boekhouding goedgekeurd',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: 'Supervisor en boekhouding goedgekeurd',
                    },
                },
                accountingMethods: {
                    label: 'Wanneer exporteren',
                    description: 'Kies wanneer de onkosten moeten worden geëxporteerd:',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Opbouw',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Contante uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uit eigen zak gemaakte uitgaven worden geëxporteerd zodra ze zijn betaald',
                    },
                },
                exportVendorBillsTo: {
                    label: 'Goedkeuringsniveau voor leveranciersfacturen',
                    description:
                        'Zodra een leveranciersfactuur in Expensify is goedgekeurd en naar NetSuite is geëxporteerd, kun je in NetSuite een extra goedkeuringsniveau instellen vóór het boeken.',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'Standaardvoorkeur voor NetSuite',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: 'In afwachting van goedkeuring',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: 'Goedgekeurd voor plaatsing',
                    },
                },
                exportJournalsTo: {
                    label: 'Journaalpostgoedkeuringsniveau',
                    description:
                        'Zodra een journaalboeking in Expensify is goedgekeurd en naar NetSuite is geëxporteerd, kun je in NetSuite een extra goedkeuringsniveau instellen voordat je boekt.',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'Standaardvoorkeur voor NetSuite',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: 'In afwachting van goedkeuring',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: 'Goedgekeurd voor plaatsing',
                    },
                },
                error: {
                    customFormID: 'Voer een geldige numerieke aangepaste formulier-ID in',
                },
                fxExpenseAccount: 'Kostenrekening voor valutaconversie',
                fxExpenseAccountDescription:
                    'Wanneer je bedrijf de kosten voor valutaomrekening dekt bij een terugbetaling die in het buitenland wordt uitbetaald, boeken we die kosten als een journaalpost op de onderstaande NetSuite‑rekening.',
            },
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg het account toe in NetSuite en synchroniseer de verbinding opnieuw',
            noVendorsFoundDescription: 'Voeg leveranciers toe in NetSuite en synchroniseer de verbinding opnieuw',
            exportGuestReportsTo: 'Rapporten met gastrol exporteren naar',
            matchEmail: 'E-mailadres matchen',
            inactiveGuestEntity: 'Inactief record',
            inactiveGuestEmployeeDescription: 'Deze werknemer is niet meer actief in NetSuite. Selecteer een andere werknemer of schakel over naar E-mailadres matchen.',
            inactiveGuestVendorDescription: 'Deze leverancier is niet meer actief in NetSuite. Selecteer een andere leverancier of schakel over naar E-mailadres matchen.',
            noEmployeesFound: 'Geen werknemers gevonden',
            noEmployeesFoundDescription: 'Voeg werknemers toe in NetSuite en synchroniseer de verbinding opnieuw',
            noItemsFound: 'Geen factuurregels gevonden',
            noItemsFoundDescription: 'Voeg factuurregels toe in NetSuite en synchroniseer de verbinding opnieuw',
            noSubsidiariesFound: 'Geen dochterondernemingen gevonden',
            noSubsidiariesFoundDescription: 'Voeg een dochteronderneming toe in NetSuite en synchroniseer de verbinding opnieuw',
            tokenInput: {
                title: 'NetSuite-configuratie',
                tokenAuthenticationPrompt: {
                    beforeLink: 'Of maak in plaats daarvan verbinding met',
                    link: 'token-gebaseerde authenticatie',
                    afterLink: '(SOAP).',
                },
                formSteps: {
                    installBundle: {
                        title: 'Installeer de Expensify-bundel',
                        description: 'Ga in NetSuite naar *Customization > SuiteBundler > Search & Install Bundles* > zoek naar "Expensify" > installeer de bundle.',
                    },
                    enableTokenAuthentication: {
                        title: 'Token-gebaseerde verificatie inschakelen',
                        description: 'Ga in NetSuite naar *Setup > Company > Enable Features > SuiteCloud* en schakel *token-based authentication* in.',
                    },
                    enableSoapServices: {
                        title: 'SOAP-webservices inschakelen',
                        description: 'Ga in NetSuite naar *Setup > Company > Enable Features > SuiteCloud* en schakel *SOAP Web Services* in.',
                    },
                    createAccessToken: {
                        title: 'Een toegangstoken maken',
                        description:
                            'Ga in NetSuite naar *Setup > Users/Roles > Access Tokens* en maak een access token aan voor de app "Expensify" en de rol "Expensify Integration" of "Administrator".\n\n*Belangrijk:* Zorg dat je de *Token ID* en *Token Secret* van deze stap opslaat. Je hebt die nodig voor de volgende stap.',
                    },
                    enterCredentials: {
                        title: 'Voer je NetSuite-inloggegevens in',
                        formInputs: {
                            netSuiteAccountID: 'NetSuite-account-ID',
                            netSuiteTokenID: 'Token-ID',
                            netSuiteTokenSecret: 'Tokensleutel',
                        },
                        netSuiteAccountIDDescription: 'Ga in NetSuite naar *Setup > Integration > SOAP Web Services Preferences*.',
                    },
                    enableOAuth: {
                        title: 'OAuth 2.0 inschakelen',
                        description: 'Ga in NetSuite naar *Setup > Company > Enable Features > SuiteCloud* en schakel onder *Manage Authentication* de optie *OAuth 2.0* in.',
                    },
                    enableRestWebServices: {
                        title: 'REST-webservices inschakelen',
                        description: 'Ga in NetSuite naar *Setup > Company > Enable Features > SuiteCloud* en schakel onder *SuiteTalk (Web Services)* de optie *REST Web Services* in.',
                    },
                },
            },
            import: {
                expenseCategories: 'Onkostencategorieën',
                expenseCategoriesDescription: 'Je NetSuite-onkostencategorieën worden als categorieën in Expensify geïmporteerd.',
                crossSubsidiaryCustomers: 'Klantprojecten tussen dochterondernemingen',
                importFields: {
                    departments: {
                        title: 'Afdelingen',
                        subtitle: 'Kies hoe je de NetSuite-*afdelingen* in Expensify wilt afhandelen.',
                    },
                    classes: {
                        title: 'Klassen',
                        subtitle: 'Kies hoe je met *klassen* omgaat in Expensify.',
                    },
                    locations: {
                        title: 'Locaties',
                        subtitle: 'Kies hoe je *locaties* in Expensify wilt beheren.',
                    },
                },
                customersOrJobs: {
                    title: 'Klanten/projecten',
                    subtitle: 'Kies hoe je NetSuite-*customers* en *projects* in Expensify verwerkt.',
                    importCustomers: 'Klanten importeren',
                    importJobs: 'Projecten importeren',
                    customers: 'klanten',
                    jobs: 'projecten',
                    label: (importFields: string[], importType: string) => `${importFields.join('en')}, ${importType}`,
                },
                importTaxDescription: 'Belastinggroepen importeren uit NetSuite.',
                importCustomFields: {
                    chooseOptionBelow: 'Kies een optie hieronder:',
                    label: (importedTypes: string[]) => `Geïmporteerd als ${importedTypes.join('en')}`,
                    requiredFieldError: (fieldName: string) => `Voer de ${fieldName} in`,
                    customSegments: {
                        title: 'Aangepaste segmenten/records',
                        addText: 'Aangepast segment/record toevoegen',
                        recordTitle: 'Aangepast segment/record',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: 'Bekijk gedetailleerde instructies',
                        helpText: 'over het configureren van aangepaste segmenten/records.',
                        emptyTitle: 'Aangepast segment of aangepast record toevoegen',
                        fields: {
                            segmentName: 'Naam',
                            internalID: 'Interne ID',
                            scriptID: 'Script-ID',
                            customRecordScriptID: 'Transactiekolom-ID',
                            mapping: 'Weergegeven als',
                        },
                        removeTitle: 'Aangepast segment/record verwijderen',
                        removePrompt: 'Weet je zeker dat je dit aangepaste segment/record wilt verwijderen?',
                        addForm: {
                            customSegmentName: 'aangepaste segmentnaam',
                            customRecordName: 'aangepaste recordnaam',
                            segmentTitle: 'Aangepast segment',
                            customSegmentAddTitle: 'Aangepast segment toevoegen',
                            customRecordAddTitle: 'Aangepast record toevoegen',
                            recordTitle: 'Aangepast record',
                            segmentRecordType: 'Wil je een aangepast segment of een aangepast record toevoegen?',
                            customSegmentNameTitle: 'Wat is de naam van het aangepaste segment?',
                            customRecordNameTitle: 'Wat is de naam van het aangepaste record?',
                            customSegmentNameFooter: `Je kunt aangepaste segmentnamen in NetSuite vinden op de pagina *Customizations > Links, Records & Fields > Custom Segments*.

_Voor meer gedetailleerde instructies, [bezoek onze helppagina](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customRecordNameFooter: `Je kunt aangepaste recordnamen in NetSuite vinden door "Transaction Column Field" in de globale zoekopdracht in te voeren.

_Voor meer gedetailleerde instructies, [bezoek onze helpsite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentInternalIDTitle: 'Wat is de interne ID?',
                            customSegmentInternalIDFooter: `Zorg er eerst voor dat je interne ID’s hebt ingeschakeld in NetSuite onder *Home > Set Preferences > Show Internal ID.*

Je kunt interne ID’s van aangepaste segmenten in NetSuite vinden onder:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Klik op een aangepast segment.
3. Klik op de hyperlink naast *Custom Record Type*.
4. Zoek de interne ID in de tabel onderaan.

_Voor meer gedetailleerde instructies, [bezoek onze helppagina](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordInternalIDFooter: `Je kunt de interne ID’s van aangepaste records in NetSuite vinden door deze stappen te volgen:

1. Voer "Transaction Line Fields" in in de globale zoekbalk.
2. Klik een aangepast record open.
3. Zoek de interne ID aan de linkerkant.

_Voor meer gedetailleerde instructies, [bezoek onze helpsite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentScriptIDTitle: 'Wat is de script-ID?',
                            customSegmentScriptIDFooter: `Je kunt script-ID's van aangepaste segmenten in NetSuite vinden onder:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Klik op een aangepast segment.
3. Klik onderaan op het tabblad *Application and Sourcing* en doe het volgende:
    a. Als je het aangepaste segment als een *tag* (op regelniveau) in Expensify wilt weergeven, klik op het subtabblad *Transaction Columns* en gebruik de *Field ID*.
    b. Als je het aangepaste segment als een *report field* (op rapportniveau) in Expensify wilt weergeven, klik op het subtabblad *Transactions* en gebruik de *Field ID*.

_Voor meer gedetailleerde instructies, [bezoek onze helpomgeving](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordScriptIDTitle: 'Wat is de transactie-kolom-ID?',
                            customRecordScriptIDFooter: `Je kunt aangepaste recordscript-ID’s in NetSuite vinden onder:

1. Voer “Transaction Line Fields” in in de globale zoekfunctie.
2. Klik op een aangepast record.
3. Zoek de script-ID aan de linkerkant.

_Voor meer gedetailleerde instructies, [bezoek onze helpwebsite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentMappingTitle: 'Hoe moet dit aangepaste segment worden weergegeven in Expensify?',
                            customRecordMappingTitle: 'Hoe moet dit aangepaste record in Expensify worden weergegeven?',
                        },
                        errors: {
                            uniqueFieldError: (fieldName: string) => `Er bestaat al een aangepast segment/record met deze ${fieldName?.toLowerCase()}`,
                        },
                    },
                    customLists: {
                        title: 'Aangepaste lijsten',
                        addText: 'Aangepaste lijst toevoegen',
                        recordTitle: 'Aangepaste lijst',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: 'Bekijk gedetailleerde instructies',
                        helpText: 'over het configureren van aangepaste lijsten.',
                        emptyTitle: 'Aangepaste lijst toevoegen',
                        fields: {
                            listName: 'Naam',
                            internalID: 'Interne ID',
                            transactionFieldID: 'Transactieveld-ID',
                            mapping: 'Weergegeven als',
                        },
                        removeTitle: 'Aangepaste lijst verwijderen',
                        removePrompt: 'Weet je zeker dat je deze aangepaste lijst wilt verwijderen?',
                        addForm: {
                            listNameTitle: 'Kies een aangepaste lijst',
                            transactionFieldIDTitle: 'Wat is de transactievak-ID?',
                            transactionFieldIDFooter: `Je kunt transactieveld-ID’s in NetSuite vinden door deze stappen te volgen:

1. Voer "Transaction Line Fields" in de globale zoekopdracht in.
2. Klik op een aangepaste lijst.
3. Zoek de transactieveld-ID aan de linkerkant.

_Voor meer gedetailleerde instructies, [bezoek onze help-site](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            mappingTitle: 'Hoe moet deze aangepaste lijst worden weergegeven in Expensify?',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `Er bestaat al een aangepaste lijst met deze transactievast-ID`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'Standaard NetSuite-medewerker',
                        description: 'Niet geïmporteerd in Expensify, toegepast bij export',
                        footerContent: (importField: string) =>
                            `Als je ${importField} in NetSuite gebruikt, passen we de standaardwaarde die is ingesteld op het medewerkersrecord toe bij het exporteren naar Expense Report of Journal Entry.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: 'Tags',
                        description: 'Op regelniveau',
                        footerContent: (importField: string) => `${startCase(importField)} zal selecteerbaar zijn voor elke afzonderlijke uitgave op het rapport van een medewerker.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: 'Rapportvelden',
                        description: 'Rapportniveau',
                        footerContent: (importField: string) => `De selectie ${startCase(importField)} wordt toegepast op alle uitgaven in het rapport van een werknemer.`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Sage Intacct-configuratie',
            prerequisitesTitle: 'Voordat je verbinding maakt...',
            downloadExpensifyPackage: 'Download het Expensify-pakket voor Sage Intacct',
            followSteps: 'Volg de stappen in onze instructies ‘How-to: Connect to Sage Intacct’',
            enterCredentials: 'Voer je Sage Intacct-inloggegevens in',
            entity: 'Entiteit',
            employeeDefault: 'Sage Intacct standaardwerknemer',
            employeeDefaultDescription: 'De standaardafdeling van de werknemer wordt, indien aanwezig, toegepast op hun uitgaven in Sage Intacct.',
            displayedAsTagDescription: 'Afdeling kan worden geselecteerd voor elke afzonderlijke uitgave op het rapport van de werknemer.',
            displayedAsReportFieldDescription: 'Afdelingsselectie is van toepassing op alle uitgaven in het rapport van een medewerker.',
            toggleImportTitle: (mappingTitle: string) => `Kies hoe je Sage Intacct-<strong>${mappingTitle}</strong> in Expensify wilt verwerken.`,
            expenseTypes: 'Onkostypen',
            expenseTypesDescription: 'Je uitgavensoorten uit Sage Intacct worden in Expensify geïmporteerd als categorieën.',
            accountTypesDescription: 'Uw Sage Intacct-rekeningschema wordt in Expensify geïmporteerd als categorieën.',
            importTaxDescription: 'Importeer aankoopbelastingstarief uit Sage Intacct.',
            userDefinedDimensions: 'Door de gebruiker gedefinieerde dimensies',
            addUserDefinedDimension: 'Gebruikersgedefinieerde dimensie toevoegen',
            integrationName: 'Naam integratie',
            dimensionExists: 'Er bestaat al een dimensie met deze naam.',
            removeDimension: 'Gebruikersgedefinieerde dimensie verwijderen',
            removeDimensionPrompt: 'Weet je zeker dat je deze door de gebruiker gedefinieerde dimensie wilt verwijderen?',
            userDefinedDimension: 'Door de gebruiker gedefinieerde dimensie',
            addAUserDefinedDimension: 'Gebruikersgedefinieerde dimensie toevoegen',
            detailedInstructionsLink: 'Bekijk gedetailleerde instructies',
            detailedInstructionsRestOfSentence: 'over het toevoegen van door de gebruiker gedefinieerde dimensies.',
            userDimensionsAdded: () => ({
                one: '1 UDD toegevoegd',
                other: (count: number) => `${count} UDD's toegevoegd`,
            }),
            mappingTitle: (mappingName: SageIntacctMappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return 'afdelingen';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return 'klassen';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return 'locaties';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return 'klanten';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return 'projecten (jobs)';
                    default:
                        return 'koppelingen';
                }
            },
        },
        rillet: {
            rilletSetup: 'Rillet-instelling',
            enterCredentials: 'Voer je Rillet API-sleutel in',
            howToFindAPIKey:
                '<strong>Je API-sleutel vinden.</strong><ol><li>Log in bij Rillet</li><li>Ga naar [organisatienaam] -> Organisatie-instellingen -> API-toegang</li><li>Maak een API-sleutel aan</li><li>Plak de API-sleutel hieronder</li></ol>',
            entity: 'Entiteit',
            entitySelectDescription: 'Kies de entiteit in Rillet waarvan je gegevens wilt importeren.',
            noEntitiesFound: 'Geen entiteiten gevonden',
            noEntitiesFoundDescription: 'Voeg een entiteit toe in Rillet en synchroniseer de verbinding opnieuw',
            accountTypesDescription: 'Je Rillet-accounts worden geïmporteerd als categorieën.',
            enableNewAccountsTitle: 'Nieuw geïmporteerde accounts inschakelen',
            enableNewAccountsDescription: 'Nieuwe Rillet-rekeningen zijn beschikbaar als categorieën.',
            dimensionsImport: 'Alle Rillet-dimensies worden als tags geïmporteerd',
            importDescription: 'Kies welke codeerconfiguraties je uit Rillet wilt importeren.',
            noVendorsFoundDescription: 'Voeg leveranciers toe in Rillet en synchroniseer de verbinding opnieuw',
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg alsjeblieft rekeningen toe in Rillet en synchroniseer de verbinding opnieuw',
            exportDescription: 'Stel in hoe Expensify-gegevens worden geëxporteerd naar Rillet.',
            exportReimbursable: {
                label: 'Vergoedbare uitgaven exporteren als',
                values: {
                    REIMBURSEMENT: {label: 'Gespecificeerde vergoedingen'},
                    VENDOR_BILL: {label: 'Gespecificeerde leveranciersfacturen'},
                },
                description:
                    'We maken een gespecificeerde leveranciersfactuur of terugbetaling voor elk Expensify-rapport. Als de periode is afgesloten, boeken we naar de eerstvolgende open periode.',
            },
            exportDate: {
                label: 'Boekdatum grootboek',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar Rillet.',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum van de laatste uitgave',
                        description: 'Datum van de meest recente uitgave op het rapport.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum waarop het rapport naar Rillet is geëxporteerd.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Inleverdatum',
                        description: 'Datum waarop het rapport ter goedkeuring is ingediend.',
                    },
                },
            },
            exportNonReimbursable: {label: 'Bedrijfspaskosten exporteren als', values: {[CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {label: 'Creditcards'}}},
            defaultCompanyCardVendor: {label: 'Standaard leverancier bedrijfspas', description: 'Kies een standaard Rillet-leverancier voor uitgaven die niet automatisch worden gekoppeld.'},
            companyCardAccount: {label: 'Bedrijfskaartrekening', description: 'Kies waar je transacties van bedrijfskaarten naartoe wilt exporteren.'},
            noBankAccountsFound: 'Geen bankrekeningen gevonden',
            noBankAccountsFoundDescription: 'Voeg bankrekeningen toe in Rillet en synchroniseer de verbinding opnieuw',
            autoSyncDescription: 'Synchroniseer Rillet en Expensify automatisch, elke dag. Rapporten worden in realtime gesynchroniseerd.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Kies wanneer je onkosten wilt exporteren.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Toerekening',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Contante uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uitgaven uit eigen zak worden geëxporteerd zodra ze zijn betaald',
                },
            },
            syncReimbursedReports: 'Vergoede rapporten synchroniseren',
            syncReimbursedReportsDescription: 'Wanneer een rapport via ACH is betaald of als betaald is gemarkeerd, wordt er een betaling in deze rekening gegenereerd.',
            syncExpensifyCardSettlements: 'Expensify Kaartafrekeningen synchroniseren',
            settlementAccount: {label: 'Rekening voor verrekening van Expensify Kaart', description: 'Kies je vereffeningsrekening en we maken de betaling voor je aan in Rillet.'},
            settlementStream: {
                sync: (currency: string) => `Synchroniseer ${currency} Expensify Kaart-afwikkelingen`,
                description: (currency: string) => `We maken elke ${currency}-afrekening aan als een banktransactie op de onderstaande rekening.`,
                selectAccountFirst: 'Selecteer een bankrekening om dit in te schakelen.',
                selectActiveAccount: (currency: string) => `Selecteer een actieve bankrekening in ${currency} om dit in te schakelen.`,
                bankAccount: {
                    label: (currency: string) => `${currency}-afwikkelingsrekening`,
                    description: (currency: string) => `Kies de ${currency} bankrekening waarvan de afrekeningen van je Expensify Kaart worden betaald.`,
                },
            },
            syncTravelBillingSettlements: 'Geconsolideerde Travel Billing-afrekeningen synchroniseren',
            travelBillingSettlementAccount: {
                label: 'Afwikkelingsrekening voor geconsolideerde reiskostenfacturatie',
                description: 'Kies je vereffeningsrekening en we maken de betaling voor je aan in Rillet.',
            },
            exportToMultipleAccounts: 'Export naar meerdere rekeningen instellen',
            cardProgramAccount: {
                label: 'Kaartprogramma-account',
                description: "Overschrijf de werkruimte-account voor deze kaartprogramma's.",
                descriptionLevel2: 'Overschrijf het werkruimteaccount voor dit kaartprogramma.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle programma’s gebruiken de standaardrekening';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programma met aangepaste rekening`;
                    }
                    return `${customAccountsCount} programma's met aangepaste rekeningen`;
                },
            },
            cardAccount: {
                label: 'Account per kaart',
                description: 'Overschrijf de programmarekening voor individuele kaarten.',
                descriptionLevel2: 'Stel een andere programmarekening in voor deze kaarten.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle kaarten gebruiken programmarekeningen';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} kaart met aangepaste rekening`;
                    }
                    return `${customAccountsCount} kaarten met aangepaste rekeningen`;
                },
            },
            fxExpenseAccount: {
                label: 'Rillet-valutaconversiekostenrekening',
                description:
                    'Wanneer je bedrijf de kosten voor valutaomrekening dekt voor een betaling in het buitenland, boeken we die kosten in Rillet op deze rekening als een journaalpost.',
            },
            reimbursementAccount: {
                label: 'Vergoedingsrekening',
                description: 'Kies waar je terugbetaalbare uitgaven wilt exporteren.',
                accountRequiredError: 'Selecteer een Rillet-vergoedingsrekening.',
            },
            autoCreateVendor: 'Leveranciers automatisch aanmaken',
            autoCreateVendorDescription: 'Maak automatisch leveranciersgegevens van werknemers aan in Rillet als ze nog niet bestaan.',
            achPaymentAccount: {label: 'ACH-betaalrekening', description: 'Kies vanwaar je rapporten wilt betalen en wij maken de betaling aan in Rillet.'},
        },
        dualEntry: {
            dualEntrySetup: 'DualEntry-configuratie',
            enterCredentials: 'Voer je DualEntry API-sleutel in',
            howToFindAPIKey:
                '<strong>Je API-sleutel vinden.</strong><ol><li>Log in bij DualEntry</li><li>Ga naar [organisatienaam] -> Instellingen -> Ontwikkelaarstoegang -> API-sleutels</li><li>Maak een API-sleutel</li><li>Plak de API-sleutel hieronder</li></ol>',
            company: 'Bedrijf',
            companySelectDescription: 'Kies het bedrijf in DualEntry waarvan je gegevens wilt importeren.',
            noCompaniesFound: 'Geen bedrijven gevonden',
            noCompaniesFoundDescription: 'Voeg een bedrijf toe in DualEntry en synchroniseer de verbinding opnieuw',
            noVendorsFoundDescription: 'Voeg leveranciers toe in DualEntry en synchroniseer de verbinding opnieuw',
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg accounts toe in DualEntry en synchroniseer de verbinding opnieuw',
            accountTypesDescription: 'Je DualEntry-accounts worden als categorieën geïmporteerd.',
            enableNewAccountsTitle: 'Nieuw geïmporteerde rekeningen inschakelen',
            enableNewAccountsDescription: 'Nieuwe DualEntry-accounts zullen beschikbaar zijn als categorieën.',
            classificationsImport: 'Alle DualEntry-classificaties worden geïmporteerd als tags',
            importDescription: 'Kies welke coderingsconfiguraties je uit DualEntry wilt importeren.',
            exportDescription: 'Stel in hoe Expensify-gegevens worden geëxporteerd naar DualEntry.',
            exportReimbursable: {
                label: 'Vergoedbare uitgaven exporteren als',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: 'Leveranciersfacturen',
                    },
                },
            },
            exportDate: {
                label: 'Factuurdatum leverancier',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar DualEntry.',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum van de laatste uitgave',
                        description: 'Datum van de meest recente uitgave op het rapport.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum waarop het rapport naar DualEntry is geëxporteerd.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Inleverdatum',
                        description: 'Datum waarop het rapport ter goedkeuring is ingediend.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Bedrijfspaskosten exporteren als',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: 'Directe uitgaven',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Standaard leverancier voor alle bedrijfspassen',
                description: 'Kies een standaard DualEntry-leverancier voor uitgaven die niet automatisch worden gekoppeld.',
            },
            companyCardAccount: {
                label: 'Bedrijfskaartrekening',
                description: 'Kies waar je transacties van bedrijfskaarten naartoe wilt exporteren.',
            },
            exportToMultipleAccounts: 'Export naar meerdere rekeningen instellen',
            cardProgramAccount: {
                label: 'Kaartprogramma-account',
                description: "Overschrijf de werkruimte-account voor deze kaartprogramma's.",
                descriptionLevel2: 'Overschrijf het werkruimteaccount voor dit kaartprogramma.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle programma’s gebruiken de standaardrekening';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programma met aangepaste rekening`;
                    }
                    return `${customAccountsCount} programma's met aangepaste rekeningen`;
                },
            },
            cardAccount: {
                label: 'Account per kaart',
                description: 'Overschrijf de programmarekening voor individuele kaarten.',
                descriptionLevel2: 'Stel een andere programmarekening in voor deze kaarten.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle kaarten gebruiken programmarekeningen';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} kaart met aangepaste rekening`;
                    }
                    return `${customAccountsCount} kaarten met aangepaste rekeningen`;
                },
            },
            autoSyncDescription: 'Synchroniseer DualEntry en Expensify automatisch, elke dag. Rapporten worden in realtime gesynchroniseerd.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Kies wanneer je onkosten wilt exporteren.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Op transactiebasis',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Buitengewone onkosten worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contante uitgaven worden geëxporteerd zodra ze zijn betaald',
                },
            },
            autoCreateVendor: 'Leveranciers automatisch aanmaken',
            autoCreateVendorDescription: 'Maak automatisch leveranciersgegevens van werknemers aan in DualEntry als ze nog niet bestaan.',
            syncReimbursedReports: 'Terugbetaalde rapporten synchroniseren',
            syncReimbursedReportsDescription: 'Wanneer een rapport via ACH wordt betaald of als betaald wordt gemarkeerd, wordt in deze rekening een rekeningbetaling gegenereerd.',
            billPaymentAccount: {label: 'Rekening voor rekeningbetalingen', description: 'Kies vanwaar je rekeningen wilt betalen en wij maken de betaling aan in DualEntry.'},
            fxExpenseAccount: {
                label: 'DualEntry-valutaconversiekostenrekening',
                description:
                    'Wanneer je bedrijf de kosten voor valutaomrekening dekt voor een betaling in het buitenland, boeken we die kosten in DualEntry op deze rekening als een journaalpost.',
            },
            syncExpensifyCardSettlements: 'Expensify Kaart-afrekeningen synchroniseren',
            settlementAccount: {label: 'Rekening voor afwikkeling van Expensify Kaart', description: 'Kies je afwikkelingsrekening en wij maken de betaling aan in DualEntry.'},
            settlementStream: {
                sync: (currency: string) => `Expensify Kaart-afrekeningen in ${currency} synchroniseren`,
                description: (currency: string) => `We maken elke afrekening in ${currency} in DualEntry aan als overboeking tussen de twee onderstaande rekeningen.`,
                selectAccountsFirst: 'Selecteer beide rekeningen om dit in te schakelen.',
                bankAccount: {
                    label: (currency: string) => `Afwikkelingsrekening in ${currency}`,
                    description: (currency: string) => `Kies de bankrekening in ${currency} waarvan je Expensify Kaart-afrekeningen worden betaald.`,
                },
                cardAccount: {
                    label: (currency: string) => `Rekening voor Expensify Kaart in ${currency}`,
                    description: (currency: string) => `Kies de rekening in ${currency} die het saldo van je Expensify Kaart in DualEntry bijhoudt.`,
                },
            },
            syncTravelBillingSettlements: 'Geconsolideerde reisfactureringsafrekeningen synchroniseren',
            travelBillingSettlementAccount: {
                label: 'Rekening voor afwikkeling van geconsolideerde reisfacturatie',
                description: 'Kies je afwikkelingsrekening en wij maken de betaling aan in DualEntry.',
            },
            travelBillingPayableAccount: {label: 'Samengevoegde reisfacturatie te betalen rekening'},
        },
        type: {
            free: 'Gratis',
            control: 'Beheer',
            collect: 'Incasseren',
            submit: 'Indienen',
        },
        companyCards: {
            balance: {
                currentBalance: 'Huidige saldo',
                remainingLimit: 'Resterende limiet',
                notAvailable: 'Niet beschikbaar',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) => `Het huidige saldo wordt door je bank doorgegeven en is het laatst bijgewerkt op ${lastUpdated}.`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) => `Het resterende limiet wordt door je bank doorgegeven en is het laatst bijgewerkt op ${lastUpdated}.`,
                currentBalanceDescriptionNoTimestamp: 'De huidige saldo wordt door je bank doorgegeven.',
                remainingLimitDescriptionNoTimestamp: 'Het resterende limiet wordt door je bank doorgegeven.',
            },
            addCards: 'Kaarten toevoegen',
            selectCards: 'Kaarten selecteren',
            fromOtherWorkspaces: 'Uit andere workspaces',
            addWorkEmail: 'Voeg je werkmail toe',
            addWorkEmailDescription: 'Voeg je werkmailadres toe en stel het in als je primaire contactmethode om bestaande feeds van andere werkruimtes te gebruiken.',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: 'Kaartfeeds konden niet worden geladen',
                workspaceFeedsCouldNotBeLoadedMessage: 'Er is een fout opgetreden bij het laden van workspacekaartfeeds. Probeer het opnieuw of neem contact op met je beheerder.',
                feedCouldNotBeLoadedTitle: 'Deze feed kon niet worden geladen',
                feedCouldNotBeLoadedMessage: 'Er is een fout opgetreden bij het laden van deze feed. Probeer het opnieuw of neem contact op met je beheerder.',
            },
            addNewCard: {
                other: 'Anders',
                fileImport: 'Transacties uit bestand importeren',
                createFileFeedHelpText: {
                    instructionStart: 'Op de volgende pagina upload je een CSV van je kaarttransacties. ',
                    templateLink: 'Download ons sjabloon',
                    instructionMiddle: ' of bekijk onze ',
                    helpGuideLink: 'hulpgids',
                    instructionEnd: ' voordat je uploadt.',
                },
                companyCardLayoutName: 'Naam van lay-out van bedrijfskaart',
                cardLayoutNameRequired: 'De naam van de lay-out van de bedrijfskaart is verplicht',
                downloadTemplate: 'Download ons sjabloon',
                cardProviders: {
                    gl1025: 'American Express Corporate Cards',
                    cdf: 'Mastercard Zakelijke Kaarten',
                    vcf: 'Visa zakelijke kaarten',
                    stripe: 'Stripe-kaarten',
                },
                yourCardProvider: `Wie is je kaartaanbieder?`,
                whoIsYourBankAccount: 'Wat is je bank?',
                whereIsYourBankLocated: 'Waar is uw bank gevestigd?',
                howDoYouWantToConnect: 'Hoe wil je verbinding maken met je bank?',
                learnMoreAboutOptions: `<muted-text>Meer informatie over deze <a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">opties</a>.</muted-text>`,
                commercialFeedDetails: 'Vereist een instelling met je bank. Dit wordt meestal gebruikt door grotere bedrijven en is vaak de beste optie als je in aanmerking komt.',
                commercialFeedPlaidDetails: `Vereist een instelling met je bank, maar wij begeleiden je. Dit is meestal beperkt tot grotere bedrijven.`,
                directFeedDetails: 'De eenvoudigste aanpak. Maak direct verbinding met je hoofdinloggegevens. Deze methode komt het meest voor.',
                enableFeed: {
                    title: (provider: string) => `Schakel uw ${provider}-feed in`,
                    heading:
                        'We hebben een directe koppeling met de uitgever van je kaart en kunnen je transactiegegevens snel en nauwkeurig in Expensify importeren.\n\nOm te beginnen hoef je alleen maar:',
                    visa: 'We hebben wereldwijde integraties met Visa, al verschilt de geschiktheid per bank en kaartprogramma.\n\nOm te beginnen hoef je alleen maar:',
                    mastercard: 'We hebben wereldwijde integraties met Mastercard, al verschilt de geschiktheid per bank en kaartprogramma.\n\nGa als volgt aan de slag:',
                    vcf: `1. Bezoek [dit hulpartikel](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP}) voor gedetailleerde instructies over het instellen van je Visa zakelijke kaarten.

2. Neem contact op met je bank om te controleren of ze een commerciële feed voor je programma ondersteunen en vraag hen om deze in te schakelen.

3. *Zodra de feed is ingeschakeld en je de details hebt, ga je verder naar het volgende scherm.*`,
                    gl1025: `1. Bezoek [dit hulpartikel](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP}) om te zien of American Express een commerciële feed voor uw programma kan inschakelen.

2. Zodra de feed is ingeschakeld, stuurt Amex u een productiebrief.

3. *Zodra u de feedinformatie heeft, gaat u door naar het volgende scherm.*`,
                    cdf: `1. Bezoek [dit helpartikel](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS}) voor gedetailleerde instructies over het instellen van je Mastercard Commercial Cards.

2. Neem contact op met je bank om te controleren of zij een commerciële feed voor je programma ondersteunen, en vraag hen deze in te schakelen.

3. *Zodra de feed is ingeschakeld en je de details hebt, ga je verder naar het volgende scherm.*`,
                    stripe: `1. Ga naar het Stripe-dashboard en vervolgens naar [Settings](${CONST.COMPANY_CARDS_STRIPE_HELP}).

2. Klik onder Product Integrations op Enable naast Expensify.

3. Zodra de feed is ingeschakeld, klik je hieronder op Verzenden en gaan wij aan de slag om deze toe te voegen.`,
                },
                whatBankIssuesCard: 'Welke bank geeft deze kaarten uit?',
                enterNameOfBank: 'Voer de naam van de bank in',
                feedDetails: {
                    vcf: {
                        title: 'Wat zijn de details van de Visa-feed?',
                        processorLabel: 'Processor-ID',
                        bankLabel: 'ID financiële instelling (bank)',
                        companyLabel: 'Bedrijfs-ID',
                        helpLabel: "Waar vind ik deze ID's?",
                    },
                    gl1025: {
                        title: `Wat is de bestandsnaam van het Amex-leveringsbestand?`,
                        fileNameLabel: 'Naam bezorgbestand',
                        helpLabel: 'Waar vind ik de naam van het bezorgbestand?',
                    },
                    cdf: {
                        title: `Wat is de Mastercard-distributie-ID?`,
                        distributionLabel: 'Distributie-ID',
                        helpLabel: 'Waar vind ik de distributie-ID?',
                    },
                },
                amexCorporate: 'Selecteer dit als op de voorkant van je kaarten “Corporate” staat',
                amexBusiness: 'Selecteer dit als op de voorkant van je kaarten “Business” staat',
                amexPersonal: 'Selecteer dit als je kaarten privé zijn',
                error: {
                    pleaseSelectProvider: 'Selecteer een kaartaanbieder voordat je doorgaat',
                    pleaseSelectBankAccount: 'Selecteer een bankrekening voordat je verdergaat',
                    pleaseSelectBank: 'Selecteer een bank voordat je verdergaat',
                    pleaseSelectCountry: 'Selecteer een land voordat je verdergaat',
                    pleaseSelectFeedType: 'Selecteer een feedtype voordat je verdergaat',
                },
                exitModal: {
                    title: 'Werkt er iets niet?',
                    prompt: 'We hebben gemerkt dat je het toevoegen van je kaarten niet hebt afgerond. Als je een probleem bent tegengekomen, laat het ons weten zodat we je kunnen helpen alles weer op de rails te krijgen.',
                    confirmText: 'Probleem melden',
                    cancelText: 'Overslaan',
                },
                csvColumns: {
                    cardNumber: 'Kaartnummer',
                    cardName: 'Kaartnaam',
                    postedDate: 'Datum',
                    merchant: 'Handelaar',
                    amount: 'Bedrag',
                    currency: 'Valuta',
                    ignore: 'Negeren',
                    originalTransactionDate: 'Oorspronkelijke transactiedatum',
                    originalAmount: 'Aankoopbedrag',
                    originalCurrency: 'Aankoopvaluta',
                    comment: 'Omschrijving',
                    category: 'Categorie',
                    tag: 'Label',
                    uniqueID: 'Unieke ID',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `Wijs een kolom toe aan elk van de attributen: ${missingColumns}.`,
                    duplicateColumns: (duplicateColumn: string) =>
                        `Oeps! Je hebt één enkel veld (“${duplicateColumn}”) aan meerdere kolommen gekoppeld. Controleer dit en probeer het opnieuw.`,
                    cardIdentityColumn: 'Koppel een kaartnummer of een kaartnaam zodat transacties aan een kaart kunnen worden gekoppeld.',
                },
                fileImportDescription: 'Een handmatige optie als je bank geen feed kan versturen.',
                duplicateFeedModal: {title: 'Kaartfeed al verbonden', prompt: 'Je kunt dezelfde kaartfeed niet twee keer aan dezelfde workspace toevoegen.'},
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: 'Laatste dag van de maand',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: 'Laatste werkdag van de maand',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: 'Aangepaste dag van de maand',
            },
            reimbursable: {
                title: 'Vergoedbaar',
                description: 'Kies hoe kaarttransacties moeten worden aangemaakt. Nieuwe transacties volgen deze regels.',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: 'Altijd vergoedbaar',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: 'Wordt altijd aan werknemers terugbetaald',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: 'Altijd niet-vergoedbaar',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: 'Wordt nooit aan werknemers terugbetaald',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: 'Vergoedbaar',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: 'Wordt meestal aan werknemers terugbetaald',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: 'Niet-vergoedbaar',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: 'Wordt af en toe aan werknemers terugbetaald',
            },
            assign: 'Toewijzen',
            assignCard: 'Kaart toewijzen',
            findCompanyCard: 'Bedrijfskaart zoeken',
            cardNumber: 'Kaartnummer',
            commercialFeed: 'Commerciële feed',
            feedName: (feedName: string) => `${feedName}-kaarten`,
            directFeed: 'Directe feed',
            whoNeedsCardAssigned: 'Wie moet er een kaart toegewezen krijgen?',
            chooseTheCardholder: 'Kies de kaarthouder',
            pleaseSelectACardholder: 'Selecteer een kaarthouder om door te gaan',
            chooseCard: 'Kies een kaart',
            chooseCardFor: (assignee: string) =>
                `Kies een kaart voor <strong>${assignee}</strong>. Kun je de kaart die je zoekt niet vinden? <concierge-link>Laat het ons weten.</concierge-link>`,
            noActiveCards: 'Geen actieve kaarten in deze feed',
            somethingMightBeBroken:
                '<muted-text><centered-text>Of er er is iets kapot. Hoe dan ook, als je vragen hebt, <concierge-link>neem dan contact op met Concierge</concierge-link>.</centered-text></muted-text>',
            chooseTransactionStartDate: 'Kies een startdatum voor transacties',
            startDateDescription: 'Kies je importstartdatum. We synchroniseren alle transacties vanaf deze datum.',
            editStartDateDescription:
                'Kies een nieuwe startdatum voor transacties. We synchroniseren alle transacties vanaf die datum, met uitzondering van transacties die we al hebben geïmporteerd.',
            bulkEditStartDateDescription:
                'Kies een startdatum voor transacties voor alle geselecteerde kaarten. We synchroniseren transacties vanaf die datum, met uitzondering van transacties die we al hebben geïmporteerd.',
            bulkStartDateUpdated: 'Startdatum voor transacties bijgewerkt',
            fromTheBeginning: 'Vanaf het begin',
            customStartDate: 'Aangepaste startdatum',
            customCloseDate: 'Aangepaste sluitingsdatum',
            letsDoubleCheck: 'Laten we nog even controleren of alles er goed uitziet.',
            confirmationDescription: 'We beginnen direct met het importeren van transacties.',
            card: 'Kaart',
            cardName: 'Kaartnaam',
            brokenConnectionError: '<rbr>De kaartfeedverbinding is verbroken. Log alsjeblieft <a href="#">in bij je bank</a> zodat we de verbinding opnieuw kunnen tot stand brengen.</rbr>',
            assignedCard: (assignee: string, link: string) => `${assignee} een ${link} toegewezen! Geïmporteerde transacties verschijnen in deze chat.`,
            companyCard: 'bedrijfskaart',
            chooseCardFeed: 'Kies kaartfeed',
            ukRegulation:
                'Expensify Limited is een tussenpersoon van Plaid Financial Ltd., een erkende betalingsinstelling die wordt gereguleerd door de Financial Conduct Authority onder de Payment Services Regulations 2017 (firmreferentienummer: 804718). Plaid levert u gereguleerde rekeninginformatiediensten via Expensify Limited als zijn tussenpersoon.',
            deletedFeed: 'Verwijderde feed',
            assignCardFailedError: 'Toewijzing van kaart mislukt.',
            unassignCardFailedError: 'Toewijzing van kaart ongedaan maken is mislukt.',
            cardAlreadyAssignedError: 'Deze kaart is al toegewezen aan een gebruiker in een andere werkruimte.',
            importTransactions: {
                title: 'Transacties uit bestand importeren',
                description: 'Pas de instellingen voor je bestand aan die tijdens het importeren worden toegepast.',
                cardDisplayName: 'Kaartweergavenaam',
                currency: 'Valuta',
                transactionsAreReimbursable: 'Transacties zijn terug te betalen',
                flipAmountSign: 'Teken van bedrag omdraaien',
                importButton: 'Transacties importeren',
            },
            assignNewCards: {title: 'Nieuwe kaarten toewijzen', description: 'Haal de nieuwste kaarten op om toe te wijzen vanuit je bank'},
            unavailableCard: 'Niet-beschikbare kaart',
        },
        expensifyCard: {
            issueAndManageCards: 'Geef Expensify Kaarten uit en beheer ze',
            getStartedIssuing: 'Begin met het uitgeven van je eerste virtuele of fysieke kaart.',
            verificationInProgress: 'Verificatie wordt uitgevoerd...',
            verifyingTheDetails: 'We controleren een paar gegevens. Concierge laat je weten wanneer Expensify Kaarten klaar zijn om uit te geven.',
            disclaimer:
                'De Expensify Visa® Commercial Card wordt uitgegeven door The Bancorp Bank, N.A., lid FDIC, krachtens een licentie van Visa U.S.A. Inc. en kan niet bij alle handelaren worden gebruikt die Visa-kaarten accepteren. Apple® en het Apple‑logo® zijn handelsmerken van Apple Inc., geregistreerd in de VS en andere landen. App Store is een dienstmerk van Apple Inc. Google Play en het Google Play‑logo zijn handelsmerken van Google LLC.',
            euUkDisclaimer:
                'Kaarten uitgegeven aan ingezetenen van de EER worden uitgegeven door Transact Payments Malta Limited en kaarten uitgegeven aan ingezetenen van het VK worden uitgegeven door Transact Payments Limited krachtens een licentie van Visa Europe Limited. Transact Payments Malta Limited is naar behoren gemachtigd en gereguleerd door de Malta Financial Services Authority als een financiële instelling onder de Financial Institution Act 1994. Registratienummer C 91879. Transact Payments Limited is gemachtigd en gereguleerd door de Gibraltar Financial Service Commission.',
            issueCard: 'Kaart uitgeven',
            findCard: 'Kaart zoeken',
            newCard: 'Nieuwe kaart',
            name: 'Naam',
            lastFour: 'Laatste 4',
            statusPendingOrder: 'Bestelling in behandeling',
            statusShipped: 'Verzonden',
            statusActive: 'Actief',
            statusInactive: 'Inactief',
            limit: 'Limiet',
            currentBalance: 'Huidige saldo',
            currentBalanceDescription: 'Het huidige saldo is de som van alle geboekte Expensify Kaart-transacties die hebben plaatsgevonden sinds de laatste afwikkelingsdatum.',
            balanceWillBeSettledOn: (settlementDate: string) => `Saldo wordt vereffend op ${settlementDate}`,
            settleBalance: 'Saldo vereffenen',
            settleBalanceConfirmationTitle: 'Saldo vereffenen?',
            settleBalanceConfirmationPrompt:
                'Hiermee wordt je huidige saldo op de volgende werkdag vereffend. Zodra dit is gelukt, wordt het bedrag weer aan je resterende limiet toegevoegd.',
            cardLimit: 'Kaartlimiet',
            remaining: 'Resterend',
            remainingLimit: 'Resterende limiet',
            requestLimitIncrease: 'Verhoging van limiet aanvragen',
            remainingLimitDescription:
                'We houden rekening met een aantal factoren bij het berekenen van je resterende limiet: hoe lang je al klant bent, de zakelijke informatie die je tijdens het aanmelden hebt verstrekt en het beschikbare saldo op je zakelijke bankrekening. Je resterende limiet kan dagelijks schommelen.',
            earnedCashback: 'Cashback',
            earnedCashbackDescription: 'Cashbacksaldo is gebaseerd op de maandelijks vereffende uitgaven met de Expensify Kaart in je werkruimte.',
            issueNewCard: 'Nieuwe kaart uitgeven',
            finishSetup: 'Configuratie voltooien',
            chooseBankAccount: 'Kies bankrekening',
            chooseExistingBank: 'Kies een bestaande zakelijke bankrekening om je saldo van de Expensify Kaart te betalen, of voeg een nieuwe bankrekening toe',
            chooseExistingBankForTravelBilling: 'Kies een bestaande zakelijke bankrekening om je geconsolideerde reissaldi te betalen, of voeg een nieuwe bankrekening toe',
            accountEndingIn: 'Rekening eindigend op',
            addNewBankAccount: 'Nieuwe bankrekening toevoegen',
            settlementAccount: 'Verrekeningsrekening',
            settlementAccountDescription: 'Kies een rekening om je saldo van de Expensify Kaart te betalen.',
            settlementAccountInfo: (reconciliationAccountSettingsLink: string, accountNumber: string) =>
                `Zorg ervoor dat deze rekening overeenkomt met je <a href="${reconciliationAccountSettingsLink}">afstemmingsrekening</a> (${accountNumber}), zodat Continue Afstemming correct werkt.`,
            settlementFrequency: 'Uitbetalingsfrequentie',
            settlementFrequencyDescription: 'Kies hoe vaak je het saldo van je Expensify Kaart betaalt.',
            settlementFrequencyInfo: 'Als je wilt overschakelen naar maandelijkse afrekening, moet je je bankrekening koppelen via Plaid en een positieve saldohistorie van 90 dagen hebben.',
            monthlySettlementDate: (date: string) => `Expensify kaarten worden op de ${date} van elke maand vereffend.`,
            applyCashbackToBill: 'Cashback toepassen op mijn Expensify-factuur',
            applyCashbackToBillDescription: 'De cashback van de Expensify Kaart wordt gebruikt voor het betalen van je Expensify-factuur.',
            frequency: {
                daily: 'Dagelijks',
                monthly: 'Maandelijks',
            },
            cardDetails: 'Kaartgegevens',
            virtual: 'Virtueel',
            physical: 'Fysiek',
            deactivate: 'Kaart deactiveren',
            changeCardLimit: 'Limiet van kaart wijzigen',
            changeLimit: 'Limiet wijzigen',
            smartLimitWarning: (limit: number | string) =>
                `Als je de limiet van deze kaart wijzigt naar ${limit}, worden nieuwe transacties geweigerd totdat je meer uitgaven op de kaart goedkeurt.`,
            monthlyLimitWarning: (limit: number | string) => `Als je de limiet van deze kaart wijzigt naar ${limit}, worden nieuwe transacties tot volgende maand geweigerd.`,
            fixedLimitWarning: (limit: number | string) => `Als je de limiet van deze kaart wijzigt naar ${limit}, worden nieuwe transacties geweigerd.`,
            changeCardLimitType: 'Type kaartlimiet wijzigen',
            changeLimitType: 'Limiettype wijzigen',
            changeCardSmartLimitTypeWarning: (limit: number | string) =>
                `Als je het limiettype van deze kaart wijzigt naar Slimme limiet, worden nieuwe transacties geweigerd omdat de onbevestigde limiet van ${limit} al is bereikt.`,
            changeCardMonthlyLimitTypeWarning: (limit: number | string) =>
                `Als je het limiettype van deze kaart wijzigt naar Maandelijks, worden nieuwe transacties geweigerd omdat de maandelijkse limiet van ${limit} al is bereikt.`,
            addShippingDetails: 'Verzendgegevens toevoegen',
            addPersonalDetails: 'Persoonlijke gegevens toevoegen',
            issuedCard: (assignee: string) => `heeft ${assignee} een Expensify Kaart uitgegeven! De kaart wordt binnen 2-3 werkdagen bezorgd.`,
            issuedCardNoShippingDetails: (assignee: string) => `heeft ${assignee} een Expensify Kaart uitgegeven! De kaart wordt verstuurd zodra de verzendgegevens zijn bevestigd.`,
            issuedCardVirtual: (assignee: string, link: string) => `heeft ${assignee} een virtuele Expensify Kaart uitgegeven! De ${link} kan meteen worden gebruikt.`,
            addedShippingDetails: (assignee: string) => `${assignee} heeft verzendgegevens toegevoegd. Expensify Kaart komt over 2-3 werkdagen aan.`,
            replacedCard: (assignee: string) => `${assignee} heeft hun Expensify Kaart vervangen. De nieuwe kaart arriveert binnen 2-3 werkdagen.`,
            replacedVirtualCard: (assignee: string, link: string) => `${assignee} heeft zijn/haar virtuele Expensify Kaart vervangen! De ${link} kan meteen worden gebruikt.`,
            card: 'kaart',
            replacementCard: 'vervangende kaart',
            verifyingHeader: 'Bezig met verifiëren',
            bankAccountVerifiedHeader: 'Bankrekening geverifieerd',
            verifyingBankAccount: 'Bankrekening verifiëren...',
            verifyingBankAccountDescription: 'Wacht even terwijl we bevestigen dat deze rekening gebruikt kan worden om Expensify Kaarten uit te geven.',
            bankAccountVerified: 'Bankrekening geverifieerd!',
            bankAccountVerifiedDescription: 'Je kunt nu Expensify Kaarten uitgeven aan de leden van je werkruimte.',
            oneMoreStep: 'Nog één stap...',
            oneMoreStepDescription: 'Het lijkt erop dat we je bankrekening handmatig moeten verifiëren. Ga naar Concierge, waar de instructies voor je klaarstaan.',
            gotIt: 'Begrepen',
            goToConcierge: 'Ga naar Concierge',
            exportAsCSV: 'Exporteren als CSV',
            csvColumnType: 'Type',
            csvColumnLimitType: 'Limiettype',
            csvColumnLimit: 'Limiet',
            noCardFeedsAvailable: 'Geen kaartfeeds beschikbaar',
            noCardFeedsAvailableDescription: 'Er zijn geen kaartfeeds beschikbaar voor deze workspace.',
            addCardFeed: 'Kaartfeed toevoegen',
            shareCardFeedPrompt: 'Bevestig dat je deze kaartfeed en transacties wilt delen met de beheerders van deze werkruimte.',
        },
        categories: {
            deleteCategories: 'Categorieën verwijderen',
            deleteCategoriesPrompt: 'Weet je zeker dat je deze categorieën wilt verwijderen?',
            deleteCategory: 'Categorie verwijderen',
            deleteCategoryPrompt: 'Weet je zeker dat je deze categorie wilt verwijderen?',
            disableCategories: 'Categorieën uitschakelen',
            disableCategory: 'Categorie uitschakelen',
            enableCategories: 'Categorieën inschakelen',
            enableCategory: 'Categorie inschakelen',
            defaultSpendCategories: 'Standaard bestedingscategorieën',
            spendCategoriesDescription: 'Stel in hoe uitgaven bij handelaren worden gecategoriseerd voor creditcardtransacties en gescande bonnetjes.',
            deleteFailureMessage: 'Er is een fout opgetreden bij het verwijderen van de categorie, probeer het opnieuw',
            categoryName: 'Categorienaam',
            requiresCategory: 'Leden moeten alle uitgaven categoriseren',
            autoCategorizeNewExpenses: 'Nieuwe uitgaven automatisch categoriseren',
            enableAtLeastOneCategory: 'Schakel minstens één categorie in.',
            showCategoryGLCodes: 'Toon GL-codes bij het categoriseren van uitgaven',
            needCategoryForExportToIntegration: (connectionName: string) => `Alle onkosten moeten worden gecategoriseerd om te kunnen exporteren naar ${connectionName}.`,
            subtitle: 'Krijg beter inzicht in waar geld wordt uitgegeven. Gebruik onze standaardcategorieën of voeg je eigen categorieën toe.',
            emptyCategories: {
                title: 'Nog geen categorieën',
                subtitle: 'Voeg een categorie toe om je uitgaven te organiseren.',
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Je categorieën worden momenteel geïmporteerd vanuit een boekhoudkoppeling.${canManage ? ` Ga naar <a href="${accountingPageURL}">Boekhouding</a> om wijzigingen aan te brengen.` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: 'Er is een fout opgetreden bij het bijwerken van de categorie, probeer het opnieuw',
            createFailureMessage: 'Er is een fout opgetreden bij het aanmaken van de categorie, probeer het opnieuw.',
            addCategory: 'Categorie toevoegen',
            createCategoryFromSearch: (categoryName: string) => `Categorie „${categoryName}” aanmaken`,
            availableToMember: (memberName: string) => `Beschikbaar voor ${memberName}`,
            notAvailableToMember: (memberName: string) => `Niet beschikbaar voor ${memberName}`,
            editCategory: 'Categorie bewerken',
            editCategories: 'Categorieën bewerken',
            findCategory: 'Categorie zoeken',
            categoryRequiredError: 'Categorienaam is vereist',
            existingCategoryError: 'Er bestaat al een categorie met deze naam',
            invalidCategoryName: 'Ongeldige categorienaam',
            importedFromAccountingSoftware: 'De onderstaande categorieën zijn geïmporteerd uit je',
            payrollCode: 'Looncode',
            updatePayrollCodeFailureMessage: 'Er is een fout opgetreden bij het bijwerken van de looncode, probeer het opnieuw.',
            glCode: 'Grootboekcode',
            updateGLCodeFailureMessage: 'Er is een fout opgetreden bij het bijwerken van de GL-code, probeer het opnieuw.',
            importCategories: 'Categorieën importeren',
            cannotDeleteOrDisableAllCategories: {
                title: 'Kan niet alle categorieën verwijderen of uitschakelen',
                description: `Minstens één categorie moet ingeschakeld blijven, omdat je werkruimte categorieën vereist.`,
            },
            visibleTo: 'Zichtbaar voor',
            editVisibility: 'Zichtbaarheid bewerken',
            membersCount: ({count}: {count: number}) => ({
                one: '1 lid',
                other: `${count} leden`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) => `Kies welke leden de categorie ${categoryName} kunnen gebruiken bij het indienen van uitgaven.`,
            bulkVisibleToDescription: 'Kies welke leden deze categorieën kunnen gebruiken bij het indienen van declaraties.',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `Kan ${categoryName} niet uitschakelen`,
                bulkTitle: 'Deze categorieën kunnen niet worden uitgeschakeld',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `Toegang tot ${categoryName} kan niet worden verwijderd`,
                bulkRemoveAccessTitle: 'Toegang tot deze categorieën kan niet worden verwijderd',
                description: ({count}: {count: number}) => ({
                    one: '1 lid zou geen categorieën meer hebben om uit te kiezen. Werk de zichtbaarheid van diens categorieën bij en probeer het opnieuw:',
                    other: `${count} leden zouden geen categorieën meer hebben om uit te kiezen. Werk hun categoriezichtbaarheid bij en probeer het daarna opnieuw:`,
                }),
                andMore: ({count}: {count: number}) => `en nog ${count} andere`,
            },
        },
        moreFeatures: {
            subtitle: 'Gebruik de schakelaars hieronder om meer functies in te schakelen terwijl je groeit. Elke functie verschijnt in het navigatiemenu voor verdere aanpassing.',
            spendSection: {
                title: 'Uitgaven',
                subtitle: 'Schakel functionaliteit in die je helpt je team op te schalen.',
            },
            manageSection: {
                title: 'Beheren',
                subtitle: 'Voeg controles toe die helpen om uitgaven binnen het budget te houden.',
            },
            earnSection: {
                title: 'Verdienen',
                subtitle: 'Stroomlijn je inkomsten en word sneller betaald.',
            },
            organizeSection: {
                title: 'Organiseren',
                subtitle: 'Groepeer en analyseer uitgaven, leg elke betaalde belasting vast.',
            },
            configureSection: {
                title: 'Configureren',
            },
            distanceRates: {
                title: 'Kilometertarieven',
                subtitle: 'Tarieven toevoegen, bijwerken en afdwingen.',
                commuterExclusionsOnTitle: 'Woon-werkuitzonderingen zijn ingeschakeld',
                disableLockedByCommuterExclusionsPrompt: 'Om afstandstarieven uit te schakelen, stel je eerst Woon-werkverkeer uitsluiten in op ‘Woon-werkverkeer niet uitsluiten’.',
            },
            perDiem: {
                title: 'Dagvergoeding',
                subtitle: 'Stel dagvergoedingen in om de dagelijkse uitgaven van werknemers te beheersen.',
            },
            travel: {
                title: 'Reizen',
                subtitle: 'Boek, beheer en reconcilieer al je zakelijke reizen.',
                disableTravelTitle: 'Schakel eerst Geconsolideerde Reisfacturering uit',
                disableTravelPrompt: 'Geconsolideerde reisfacturatie is ingeschakeld voor deze werkruimte. Schakel het uit voordat je Reizen kunt uitschakelen.',
                disableTravelButton: 'Ga naar Reisinstellingen',
                getStarted: {
                    title: 'Aan de slag met Expensify Travel',
                    subtitle: 'We hebben nog maar een paar extra gegevens over je bedrijf nodig, dan ben je klaar voor vertrek.',
                    ctaText: 'Laten we gaan',
                },
                reviewingRequest: {
                    title: 'Pak je koffers, we hebben je verzoek ontvangen...',
                    subtitle: 'We beoordelen je aanvraag om Expensify Travel in te schakelen. Maak je geen zorgen, we laten je weten wanneer het klaar is.',
                    ctaText: 'Verzoek verzonden',
                },
                bookOrManageYourTrip: {
                    title: 'Boeking van reizen',
                    subtitle: 'Gefeliciteerd! Je bent helemaal klaar om reizen in deze workspace te boeken en te beheren.',
                    ctaText: 'Reizen beheren',
                },
                settings: {
                    autoAddTripName: {title: 'Reisnamen aan uitgaven toevoegen', subtitle: 'Voeg automatisch reisnamen toe aan onkostomemo’s voor reizen die in Expensify zijn geboekt.'},
                    codingSync: {
                        title: 'Synchroniseer codering met Expensify Travel',
                        subtitle: 'Push de categorieën, tags en rapportvelden van deze workspace naar Expensify Travel zodat reizigers ze bij het boeken invullen.',
                    },
                },
                members: {offDescription: 'Kan geen reis boeken', onDescription: 'Kan reizen boeken', travelAccess: 'Toegang tot reizen'},
                travelBilling: {
                    travelBookingSection: {
                        title: 'Reisboeking',
                        subtitle: 'Gefeliciteerd! Je bent helemaal klaar om reizen in deze workspace te boeken en te beheren.',
                        manageTravelLabel: 'Reizen beheren',
                    },
                    travelBillingSection: {
                        title: 'Geconsolideerde reisfacturatie',
                        subtitle: 'Centraliseer alle reiskosten op één maandelijkse factuur in plaats van bij aankoop te betalen.',
                        learnHow: 'Kom meer te weten.',
                        subsections: {
                            currentTravelSpendLabel: 'Huidige reiskosten',
                            currentTravelSpendPaymentQueued: (amount: string) => `Betaling van ${amount} staat in de wachtrij en wordt binnenkort verwerkt.`,
                            currentTravelSpendInvoiceQueued: 'Er wordt binnenkort een nieuwe factuur voor je reiskosten aangemaakt en naar je verzonden.',
                            currentTravelSpendInvoicePending: (amount: string) => `Er is een factuur voor ${amount} verzonden en deze wacht op betaling.`,
                            currentTravelSpendCta: 'Saldo betalen',
                            viewOnSpend: 'Bekijken in Uitgaven',
                            currentTravelLimitLabel: 'Huidige reisl imiet',
                            settlementAccountLabel: 'Verrekeningsrekening',
                            settlementFrequencyLabel: 'Uitbetalingsfrequentie',
                            settlementFrequencyDescription: 'Hoe vaak Expensify geld van uw zakelijke bankrekening zal incasseren om recente Expensify Travel-transacties te vereffenen.',
                            monthlySpendLimitLabel: 'Maandelijks bestedingslimiet per lid',
                            monthlySpendLimitDescription: 'Het maximale bedrag dat elk lid per maand aan reizen kan besteden.',
                            reduceLimitTitle: 'Reisbestedingslimiet verlagen?',
                            reduceLimitWarning: 'Als u het limiet verlaagt, kunnen leden die dit bedrag al hebben overschreden geen nieuwe reisboekingen maken tot volgende maand.',
                            provisioningError:
                                'We konden voor sommige leden van je werkruimte geen toegang instellen tot Geconsolideerde Reisfacturering. Probeer het later opnieuw of neem contact op met Concierge voor ondersteuning.',
                            sendInvoiceNowCta: 'Verzend factuur nu',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) =>
                                `De maandelijkse bestedingslimiet per lid mag de huidige reiskostenlimiet van ${travelLimit} niet overschrijden.`,
                        },
                        setUpNewFeed: 'Nieuwe reiskoppeling instellen',
                        feedSelectorIntro:
                            'Je organisatie heeft al een Consolidated Travel Billing-feed ingesteld. Selecteer die om de reiskosten van deze workspace op dezelfde maandelijkse factuur te houden.',
                    },
                    disableModal: {
                        title: 'Samengevoegde reiskostenfacturatie uitschakelen?',
                        body: 'Toekomstige hotel en autoverhuurreserveringen moeten mogelijk opnieuw worden geboekt met een andere betaalmethode om annulering te voorkomen.',
                        confirm: 'Uitschakelen',
                    },
                    outstandingBalanceModal: {
                        title: 'Kan geconsolideerde reisfacturering niet uitschakelen',
                        body: 'Je hebt nog een openstaand reissaldo. Betaal eerst je saldo.',
                        confirm: 'Begrepen',
                    },
                    payBalanceModal: {
                        title: (amount: string) => `Saldo van ${amount} betalen?`,
                        body: 'De betaling wordt in de wachtrij gezet en kort daarna verwerkt. Deze actie kan niet ongedaan worden gemaakt zodra ze is gestart.',
                    },
                    exportToPDF: 'Exporteren naar PDF',
                    exportToCSV: 'Exporteren naar CSV',
                    selectDateRangeError: 'Selecteer een datumbereik om te exporteren',
                    invalidDateRangeError: 'De begindatum moet vóór de einddatum liggen',
                    enabled: 'Geconsolideerde reiskostenfacturatie ingeschakeld!',
                    enabledDescription: 'Alle reiskosten in deze workspace worden nu gebundeld op één maandelijkse factuur.',
                    sendInvoiceModal: {
                        title: (amount: string) => `Factuur voor ${amount} versturen?`,
                        body: 'We maken een factuur aan voor je huidige reiskosten. Je reistegoed komt weer vrij zodra de factuur is betaald.',
                    },
                },
                personalDetailsDescription: 'Om een reis te boeken, voer je wettelijke naam in zoals deze op je door de overheid uitgegeven identiteitsbewijs staat.',
            },
            expensifyCard: {
                title: 'Expensify Kaart',
                subtitle: 'Krijg inzicht en grip op uitgaven.',
                disableCardTitle: 'Expensify Kaart uitschakelen',
                disableCardPrompt: 'Je kunt de Expensify Kaart niet deactiveren omdat deze al in gebruik is. Neem contact op met Concierge voor de volgende stappen.',
                disableCardButton: 'Chatten met Concierge',
                feed: {
                    title: 'Vraag de Expensify Kaart aan',
                    subTitle: 'Stroomlijn je zakelijke uitgaven en bespaar tot 50% op je Expensify‑rekening, plus:',
                    features: {
                        cashBack: 'Cashback op elke aankoop in de VS',
                        unlimited: 'Onbeperkt aantal virtuele kaarten',
                        spend: 'Bestedingslimieten en aangepaste limieten',
                    },
                    ctaTitle: 'Nieuwe kaart uitgeven',
                    existingFeedTitle: 'Beheer je Expensify Kaarten',
                    viewCards: 'Kaarten bekijken',
                },
            },
            companyCards: {
                title: 'Bedrijfskaarten',
                subtitle: 'Koppel de kaarten die je al hebt.',
                feed: {
                    title: 'Gebruik je eigen kaarten (BYOC)',
                    subtitle: 'Koppel de kaarten die je al hebt voor automatische transactie-import, bonkoppeling en afstemming.',
                    features: {
                        support: 'Koppel kaarten van meer dan 10.000 banken',
                        assignCards: 'Koppel de bestaande kaarten van je team',
                        automaticImport: 'We halen transacties automatisch op',
                    },
                },
                bankConnectionError: 'Probleem met bankverbinding',
                connectWithPlaid: 'verbinden via Plaid',
                connectWithExpensifyCard: 'probeer de Expensify Kaart.',
                bankConnectionDescription: `Probeer je kaarten opnieuw toe te voegen. Anders kun je`,
                disableCardTitle: 'Bedrijfskaarten uitschakelen',
                disableCardPrompt: 'Je kunt bedrijfskaarten niet uitschakelen omdat deze functie in gebruik is. Neem contact op met de Concierge voor de volgende stappen.',
                disableCardButton: 'Chatten met Concierge',
                cardDetails: 'Kaartgegevens',
                cardNumber: 'Kaartnummer',
                cardholder: 'Kaarthouder',
                cardName: 'Kaartnaam',
                allCards: 'Alle kaarten',
                assignedCards: 'Toegewezen',
                unassignedCards: 'Niet toegewezen',
                matchesLastFourDigitsOnly: 'Komt alleen overeen met de laatste 4 cijfers',
                integrationExport: (integration: string, type?: string) => (integration && type ? `${integration} ${type.toLowerCase()}-export` : `${integration}-export`),
                integrationExportTitle: (integration: string, exportPageLink?: string) =>
                    `Kies de ${integration}-rekening waarnaar transacties moeten worden geëxporteerd.${exportPageLink ? ` Selecteer een andere <a href="${exportPageLink}">exportoptie</a> om de beschikbare rekeningen te wijzigen.` : ''}`,
                lastUpdated: 'Laatst bijgewerkt',
                transactionStartDate: 'Begindatum transactie',
                bulkUpdateTransactionStartDate: 'Begindatum transactie bijwerken',
                updateCard: 'Kaart bijwerken',
                unassignCard: 'Kaart loskoppelen',
                unassignCards: 'Kaarten loskoppelen',
                unassign: 'Toewijzen ongedaan maken',
                unassignCardDescription: (transactionsUrl: string) =>
                    `Het loskoppelen van deze kaart verwijdert alle <a href="${transactionsUrl}">niet-ingediende transacties</a> van deze kaart permanent, inclusief niet-gerapporteerde transacties en transacties in conceptrapporten. Dit kan niet ongedaan worden gemaakt.`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `Loskoppelen verwijdert alle <a href="${transactionsUrl}">niet-ingediende transacties</a> van de geselecteerde kaarten permanent, inclusief niet-gerapporteerde transacties en transacties in conceptrapporten. Dit kan niet ongedaan worden gemaakt.`,
                removeCard: 'Kaart verwijderen',
                remove: 'Verwijderen',
                removeCardDescription: (transactionsUrl: string) =>
                    `Als je deze kaart verwijdert, worden alle <a href="${transactionsUrl}">niet-ingediende transacties</a> van deze kaart permanent verwijderd, inclusief niet-gerapporteerde transacties en transacties in conceptrapporten. Dit kan niet ongedaan worden gemaakt.`,
                assignCard: 'Kaart toewijzen',
                cardFeedName: 'Naam van kaartfeed',
                cardFeedNameDescription: 'Geef de kaartfeed een unieke naam zodat je deze kunt onderscheiden van de andere.',
                cardFeedTransaction: 'Transacties verwijderen',
                cardFeedTransactionDescription: 'Kies of kaarthouders kaarttransacties mogen verwijderen. Nieuwe transacties zullen deze regels volgen.',
                cardFeedRestrictDeletingTransaction: 'Beperken van het verwijderen van transacties',
                cardFeedAllowDeletingTransaction: 'Verwijderen van transacties toestaan',
                removeCardFeed: 'Kaartfeed verwijderen',
                removeCardFeedTitle: (feedName: string) => `Feed ${feedName} verwijderen`,
                removeCardFeedDescription: 'Weet je zeker dat je deze kaartfeed wilt verwijderen? Hiermee worden alle kaarten losgekoppeld en worden niet-ingediende transacties verwijderd.',
                error: {
                    feedNameRequired: 'Naam van kaartfeed is vereist',
                    statementCloseDateRequired: 'Selecteer een afsluitdatum voor het afschrift.',
                },
                corporate: 'Beperken van het verwijderen van transacties',
                personal: 'Kaarthouders toestaan transacties te verwijderen',
                setFeedNameDescription: 'Geef de kaartfeed een unieke naam zodat je deze van de andere kunt onderscheiden',
                setTransactionLiabilityDescription: 'Geldt alleen voor nieuwe transacties. Beheerders kunnen transacties verwijderen als deze instelling is uitgeschakeld.',
                emptyAddedFeedTitle: 'Geen kaarten in deze feed',
                emptyAddedFeedDescription: 'Controleer of er kaarten in de kaartfeed van je bank staan.',
                pendingFeedTitle: `We beoordelen je aanvraag...`,
                pendingFeedDescription: `We beoordelen momenteel je feedgegevens. Zodra dat klaar is, nemen we contact met je op via`,
                pendingBankTitle: 'Controleer je browservenster',
                pendingBankDescription: (bankName: string) => `Maak via het zojuist geopende browservenster verbinding met ${bankName}. Als er geen venster is geopend,`,
                pendingBankLink: 'klik hier alstublieft',
                giveItNameInstruction: 'Geef de kaart een naam die haar onderscheidt van andere kaarten.',
                updating: 'Bezig met bijwerken...',
                neverUpdated: 'Nooit',
                noAccountsFound: 'Geen accounts gevonden',
                defaultCard: 'Standaardkaart',
                downgradeTitle: `Kan werkruimte niet downgraden`,
                downgradeSubTitle: `Deze workspace kan niet worden gedowngradet omdat meerdere kaartfeeds zijn verbonden (met uitzondering van Expensify Kaarten). <a href="#">Beperk het aantal kaartfeeds tot één</a> om door te gaan.`,
                noAccountsFoundDescription: (connection: string) => `Voeg de rekening toe in ${connection} en synchroniseer de koppeling opnieuw`,
                expensifyCardBannerTitle: 'Vraag de Expensify Kaart aan',
                expensifyCardBannerSubtitle: 'Geniet van cashback op elke aankoop in de VS, tot 50% korting op je Expensify‑rekening, onbeperkte virtuele kaarten en nog veel meer.',
                expensifyCardBannerLearnMoreButton: 'Meer informatie',
                statementCloseDateTitle: 'Sluitingsdatum afschrift',
                statementCloseDateDescription: 'Laat ons weten wanneer je creditcardafschrift wordt afgesloten, dan maken wij een bijpassend afschrift in Expensify aan.',
                exportAccount: 'Account exporteren',
            },
            workflows: {
                title: 'Workflows',
                subtitle: 'Configureer hoe uitgaven worden goedgekeurd en betaald.',
                disableApprovalPrompt:
                    'Expensify Kaarten van deze workspace zijn op dit moment afhankelijk van goedkeuring om hun Smart Limits te bepalen. Pas de limiettypen van alle Expensify Kaarten met Smart Limits aan voordat je goedkeuringen uitschakelt.',
            },
            invoices: {
                title: 'Facturen',
                subtitle: 'Facturen verzenden en ontvangen.',
            },
            categories: {
                title: 'Categorieën',
                subtitle: 'Volg en organiseer uitgaven.',
            },
            tags: {
                title: 'Tags',
                subtitle: 'Classificeer kosten en volg factureerbare uitgaven.',
            },
            taxes: {
                title: 'Belastingen',
                subtitle: 'Documenteer en vorder in aanmerking komende belastingen terug.',
            },
            reportFields: {
                title: 'Rapportvelden',
                subtitle: 'Stel aangepaste velden in voor uitgaven.',
            },
            connections: {
                title: 'Boekhouding',
                subtitle: 'Synchroniseer je grootboekrekeningschema en meer.',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: 'Bonpartners',
            },
            connectionsWarningModal: {
                featureEnabledTitle: 'Niet zo snel...',
                featureEnabledText: 'Om deze functie in of uit te schakelen, moet je je instellingen voor boekhoudkundige import wijzigen.',
                manageSettings: 'Instellingen beheren',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: 'Verbinding met Uber verbreken',
                description: 'Weet je zeker dat je deze integratie wilt ontkoppelen?',
            },
            workflowWarningModal: {
                featureEnabledTitle: 'Niet zo snel...',
                featureEnabledText:
                    'Expensify Kaarten in deze workspace maken gebruik van goedkeuringsworkflows om hun Smart Limits te bepalen.\n\nWijzig het limiettype van alle kaarten met Smart Limits voordat je workflows uitschakelt.',
                confirmText: 'Ga naar Expensify Kaarten',
            },
            rules: {
                title: 'Regels',
                subtitle: 'Bonnen verplicht stellen, hoge uitgaven markeren en meer.',
            },
            timeTracking: {
                title: 'Tijd',
                subtitle: 'Stel een factureerbaar uurtarief in voor tijdregistratie.',
                defaultHourlyRate: 'Standaard uurtarief',
            },
            hr: {
                subtitle: 'Verbind HR-tools en houd goedkeuringen van werknemers gesynchroniseerd.',
            },
            vendors: {
                title: 'Leveranciers',
                subtitle: 'Koppel kaartuitgaven aan leveranciers die zijn geïmporteerd uit je boekhoudsoftware.',
                disabledTitle: 'Niet zo snel...',
                disabledMessage: 'Om deze functie in of uit te schakelen, moet je je boekhoudimportinstellingen wijzigen.',
            },
        },
        reports: {
            reportsCustomTitleExamples: 'Voorbeelden:',
            customReportNamesSubtitle: `<muted-text>Pas rapporttitels aan met onze <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">uitgebreide formules</a>.</muted-text>`,
            customNameTitle: 'Standaardtitel van rapport',
            customNameDescription: `Kies een aangepaste naam voor onkostendeclaraties met behulp van onze <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">uitgebreide formules</a>.`,
            customNameInputLabel: 'Naam',
            customNameEmailPhoneExample: 'E-mailadres of telefoonnummer van lid: {report:submit:from}',
            customNameStartDateExample: 'Startdatum rapport: {report:startdate}',
            customNameWorkspaceNameExample: 'Naam werkruimte: {report:workspacename}',
            customNameReportIDExample: 'Rapport-ID: {report:id}',
            customNameTotalExample: 'Totaal: {report:total}.',
            preventMembersFromChangingCustomNamesTitle: 'Leden verhinderen aangepaste rapporttitels te wijzigen',
        },
        reportFields: {
            addField: 'Veld toevoegen',
            delete: 'Veld verwijderen',
            deleteFields: 'Velden verwijderen',
            findReportField: 'Rapportveld zoeken',
            deleteConfirmation: 'Weet je zeker dat je dit rapportveld wilt verwijderen?',
            deleteFieldsConfirmation: 'Weet je zeker dat je deze rapportvelden wilt verwijderen?',
            emptyReportFields: {title: 'Nog geen rapportvelden', subtitle: 'Voeg een aangepast veld toe (tekst, datum of keuzemenu) dat op rapporten verschijnt.'},
            subtitle: 'Rapportvelden zijn van toepassing op alle uitgaven en kunnen nuttig zijn wanneer je om extra informatie wilt vragen.',
            disableReportFields: 'Rapportvelden uitschakelen',
            disableReportFieldsConfirmation: 'Weet je het zeker? Tekst- en datumvelden worden verwijderd en lijsten worden uitgeschakeld.',
            cannotDisableImportedReportFields: 'Rapportvelden die zijn geïmporteerd via je boekhoudkoppeling kunnen niet worden uitgeschakeld.',
            importedFromAccountingSoftware: 'De onderstaande rapportvelden worden geïmporteerd uit jouw',
            textType: 'Tekst',
            dateType: 'Datum',
            dropdownType: 'Lijst',
            formulaType: 'Formule',
            textAlternateText: 'Voeg een veld voor vrije tekstinvoer toe.',
            dateAlternateText: 'Voeg een kalender toe voor datumselectie.',
            dropdownAlternateText: 'Voeg een lijst met opties toe om uit te kiezen.',
            formulaAlternateText: 'Voeg een formuleveld toe.',
            nameInputSubtitle: 'Kies een naam voor het rapportveld.',
            typeInputSubtitle: 'Kies welk type rapportveld je wilt gebruiken.',
            initialValueInputSubtitle: 'Voer een startwaarde in om in het rapportveld weer te geven.',
            listValuesInputSubtitle: 'Deze waarden verschijnen in de vervolgkeuzelijst van je rapportveld. Ingeschakelde waarden kunnen worden geselecteerd door leden.',
            listInputSubtitle: 'Deze waarden verschijnen in de lijst met rapportvelden. Ingeschakelde waarden kunnen door leden worden geselecteerd.',
            deleteValue: 'Waarde verwijderen',
            deleteValues: 'Waarden verwijderen',
            disableValue: 'Waarde uitschakelen',
            disableValues: 'Waarden uitschakelen',
            enableValue: 'Waarde inschakelen',
            enableValues: 'Waarden inschakelen',
            emptyReportFieldsValues: {title: 'Nog geen lijstwaarden', subtitle: 'Voeg aangepaste waarden toe die op rapporten worden weergegeven.'},
            deleteValuePrompt: 'Weet je zeker dat je deze lijstwaarde wilt verwijderen?',
            deleteValuesPrompt: 'Weet je zeker dat je deze lijstwaarden wilt verwijderen?',
            listValueRequiredError: 'Voer een naam voor de lijstwaarde in',
            existingListValueError: 'Er bestaat al een lijstwaarde met deze naam',
            editValue: 'Waarde bewerken',
            listValues: 'Lijstwaarden',
            addValue: 'Waarde toevoegen',
            existingReportFieldNameError: 'Er bestaat al een rapportveld met deze naam',
            reportFieldNameRequiredError: 'Voer een naam voor een rapportveld in',
            reportFieldTypeRequiredError: 'Kies een veldtype voor het rapport',
            circularReferenceError: 'Dit veld kan niet naar zichzelf verwijzen. Werk het alsjeblieft bij.',
            unsupportedFormulaValueError: (value: string) => `Formuleveld ${value} niet herkend`,
            reportFieldInitialValueRequiredError: 'Kies een beginwaarde voor een rapportveld',
            genericFailureMessage: 'Er is een fout opgetreden bij het bijwerken van het rapportveld. Probeer het opnieuw.',
        },
        invoiceFields: {
            subtitle: 'Factuurvelden kunnen handig zijn als je extra informatie wilt toevoegen.',
            importedFromAccountingSoftware: 'De onderstaande factuurvelden zijn geïmporteerd uit je',
            disableInvoiceFields: 'Factuurvelden uitschakelen',
            disableInvoiceFieldsConfirmation: 'Weet je het zeker? Factuurvelden worden uitgeschakeld op facturen.',
            delete: 'Factuurveld verwijderen',
            deleteConfirmation: 'Weet je zeker dat je dit factuurveld wilt verwijderen?',
            findInvoiceField: 'Factuurveld zoeken',
            nameInputSubtitle: 'Kies een naam voor het factuurveld.',
            typeInputSubtitle: 'Kies welk type factuurveld je wilt gebruiken.',
            initialValueInputSubtitle: 'Voer een beginwaarde in om in het factuurveld weer te geven.',
            listValuesInputSubtitle: 'Deze waarden verschijnen in de vervolgkeuzelijst van je factuurveld. Ingeschakelde waarden kunnen door leden worden geselecteerd.',
            listInputSubtitle: 'Deze waarden verschijnen in je factuurveldenlijst. Ingeschakelde waarden kunnen door leden worden geselecteerd.',
            emptyInvoiceFieldsValues: {
                title: 'Nog geen lijstwaarden',
                subtitle: 'Voeg aangepaste waarden toe om op facturen te tonen.',
            },
            existingInvoiceFieldNameError: 'Er bestaat al een factuurveld met deze naam',
            invoiceFieldNameRequiredError: 'Voer een naam voor een factuurveld in',
            invoiceFieldTypeRequiredError: 'Kies een veldtype voor de factuur',
            invoiceFieldInitialValueRequiredError: 'Kies een beginwaarde voor een factuurveld',
            addField: 'Veld toevoegen',
        },
        vendors: {
            emptyTitle: 'Nog geen leveranciers',
            emptySubtitle: 'Leveranciers verschijnen hier zodra je boekhoudkundige synchronisatie is voltooid.',
            findVendor: 'Leverancier zoeken',
            managedInAccountingSoftware: 'Leveranciers worden beheerd in je',
            enableVendor: 'Leverancier inschakelen',
            enableVendors: 'Leveranciers inschakelen',
            disableVendor: 'Leverancier uitschakelen',
            disableVendors: 'Leveranciers uitschakelen',
            updateFailureMessage: 'Er is een fout opgetreden bij het bijwerken van de leverancier, probeer het alsjeblieft opnieuw',
            externalID: 'Externe ID',
            defaultVendorTooltipPrefix: 'Om deze leverancier uit te schakelen, wijzig je je',
            accountingExportSettings: 'boekhoudkundige exportinstellingen',
        },
        tags: {
            tagName: 'Tagnaam',
            requiresTag: 'Leden moeten alle uitgaven taggen',
            trackBillable: 'Factureerbare uitgaven bijhouden',
            customTagName: 'Aangepaste tagnaam',
            enableTag: 'Tag inschakelen',
            enableTags: 'Tags inschakelen',
            requireTag: 'Label vereist',
            requireTags: 'Labels verplicht',
            notRequireTags: 'Niet vereisen',
            disableTag: 'Tag uitschakelen',
            disableTags: 'Tags uitschakelen',
            addTag: 'Tag toevoegen',
            editTag: 'Tag bewerken',
            editTags: 'Tags bewerken',
            findTag: 'Tag zoeken',
            subtitle: 'Labels bieden meer gedetailleerde manieren om kosten te classificeren.',
            subtitleWithDependentTags: (importSpreadsheetLink: string, canReimport = true) =>
                `<muted-text>Labels bieden meer gedetailleerde manieren om kosten te classificeren. Je gebruikt <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">afhankelijke labels</a>.${canReimport ? ` Je kunt <a href="${importSpreadsheetLink}">een spreadsheet opnieuw importeren</a> om je labels bij te werken.` : ''}</muted-text>`,
            emptyTags: {
                title: 'Nog geen tags',
                subtitle: 'Voeg een tag toe om projecten, locaties, afdelingen en meer bij te houden.',
                subtitleHTML: `<muted-text><centered-text>Voeg tags toe om projecten, locaties, afdelingen en meer bij te houden. <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">Meer informatie</a> over het formatteren van tagbestanden voor import.</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Je tags worden momenteel geïmporteerd via een boekhoudkoppeling.${canManage ? ` Ga naar <a href="${accountingPageURL}">Boekhouding</a> om wijzigingen aan te brengen.` : ''}</centered-text></muted-text>`,
            },
            deleteTag: 'Tag verwijderen',
            deleteTags: 'Labels verwijderen',
            deleteTagConfirmation: 'Weet je zeker dat je deze tag wilt verwijderen?',
            deleteTagsConfirmation: 'Weet je zeker dat je deze labels wilt verwijderen?',
            deleteFailureMessage: 'Er is een fout opgetreden bij het verwijderen van de tag, probeer het alsjeblieft opnieuw',
            tagRequiredError: 'Tagnaam is verplicht',
            existingTagError: 'Er bestaat al een tag met deze naam',
            invalidTagNameError: 'Tagnaam mag niet 0 zijn. Kies een andere waarde.',
            genericFailureMessage: 'Er is een fout opgetreden bij het bijwerken van het label, probeer het opnieuw',
            importedFromAccountingSoftware: 'Tags worden beheerd in je',
            employeesSeeTagsAs: 'Werknemers zien tags als',
            glCode: 'Grootboekcode',
            updateGLCodeFailureMessage: 'Er is een fout opgetreden bij het bijwerken van de GL-code, probeer het opnieuw.',
            tagRules: 'Tagregels',
            approverDescription: 'Fiatteur',
            importTags: 'Labels importeren',
            appendCustomTagList: 'Aangepaste taglijst toevoegen',
            importTagsSupportingText: 'Codeer je onkosten met één type tag of met meerdere.',
            configureMultiLevelTags: 'Configureer je lijst met tags voor taggen op meerdere niveaus.',
            importMultiLevelTagsSupportingText: `Hier is een voorbeeldweergave van je tags. Als alles er goed uitziet, klik hieronder om ze te importeren.`,
            importMultiLevelTags: {
                firstRowTitle: 'De eerste rij is de titel voor elke taglijst',
                independentTags: 'Dit zijn onafhankelijke tags',
                glAdjacentColumn: 'Er staat een GL-code in de aangrenzende kolom',
            },
            tagLevel: {
                singleLevel: 'Enkel niveau van tags',
                multiLevel: 'Tags op meerdere niveaus',
            },
            switchSingleToMultiLevelTagWarning: {
                title: 'Niveaus van labels wisselen',
                prompt1: 'Als je van tagniveau wisselt, worden alle huidige tags gewist.',
                prompt2: 'We raden je aan eerst',
                prompt3: 'een back-up downloaden',
                prompt4: 'door je labels te exporteren.',
                prompt5: 'Meer informatie',
                prompt6: 'over tag-niveaus.',
            },
            overrideMultiTagWarning: {
                title: 'Labels importeren',
                prompt1: 'Weet je het zeker?',
                prompt2: 'De bestaande tags worden overschreven, maar je kunt',
                prompt3: 'een back-up downloaden',
                prompt4: 'eerst.',
            },
            importedTagsMessage: (columnCounts: number) =>
                `We hebben *${columnCounts} kolommen* in je spreadsheet gevonden. Selecteer *Naam* naast de kolom die de tagnamen bevat. Je kunt ook *Ingeschakeld* selecteren naast de kolom die de tagstatus instelt.`,
            cannotDeleteOrDisableAllTags: {
                title: 'Kan niet alle labels verwijderen of uitschakelen',
                description: `Er moet ten minste één tag ingeschakeld blijven omdat je workspace tags vereist.`,
            },
            cannotMakeAllTagsOptional: {
                title: 'Kan niet alle tags optioneel maken',
                description: `Minstens één tag moet verplicht blijven omdat je workspace-instellingen tags vereisen.`,
            },
            cannotMakeTagListRequired: {
                title: 'Kan taglijst niet verplicht maken',
                description: 'Je kunt een taglijst alleen verplicht maken als je beleid meerdere tag­niveaus heeft geconfigureerd.',
            },
            tagCount: () => ({
                one: '1 label',
                other: (count: number) => `${count} tags`,
            }),
            showTagGLCodes: 'GL-codes tonen bij het selecteren van een tag',
            showTagGLCodesSubtitle: 'Als een GL-code niet wordt weergegeven, is deze niet beschikbaar voor die tag in je boekhoudsysteem.',
        },
        taxes: {
            subtitle: 'Belastingnamen en -tarieven toevoegen en standaarden instellen.',
            addRate: 'Tarief toevoegen',
            workspaceDefault: 'Standaardvaluta voor workspace',
            foreignDefault: 'Standaard vreemde valuta',
            customTaxName: 'Aangepaste belastingnaam',
            value: 'Waarde',
            taxReclaimableOn: 'Terugvorderbare belasting op',
            taxRate: 'Belastingtarief',
            findTaxRate: 'Zoek belastingtarief',
            error: {
                taxRateAlreadyExists: 'Deze belastingnaam is al in gebruik',
                taxCodeAlreadyExists: 'Deze belastingcode is al in gebruik',
                valuePercentageRange: 'Voer een geldig percentage in tussen 0 en 100',
                customNameRequired: 'Aangepaste belastingnaam is vereist',
                deleteFailureMessage: 'Er is een fout opgetreden bij het verwijderen van het belastingtarief. Probeer het opnieuw of vraag Concierge om hulp.',
                updateFailureMessage: 'Er is een fout opgetreden bij het bijwerken van het belastingtarief. Probeer het opnieuw of vraag Concierge om hulp.',
                createFailureMessage: 'Er is een fout opgetreden bij het aanmaken van het belastingtarief. Probeer het opnieuw of vraag Concierge om hulp.',
                updateTaxClaimableFailureMessage: 'Het terugvorderbare deel mag niet hoger zijn dan het kilometervergoedingbedrag',
            },
            deleteTaxConfirmation: 'Weet je zeker dat je deze belasting wilt verwijderen?',
            deleteMultipleTaxConfirmation: (taxAmount: number) => `Weet je zeker dat je ${taxAmount} belastingen wilt verwijderen?`,
            actions: {
                delete: 'Tarief verwijderen',
                deleteMultiple: 'Tarieven verwijderen',
                enable: 'Tarief inschakelen',
                disable: 'Tarief uitschakelen',
                enableTaxRates: () => ({
                    one: 'Tarief inschakelen',
                    other: 'Tarieven inschakelen',
                }),
                disableTaxRates: () => ({
                    one: 'Tarief uitschakelen',
                    other: 'Tarieven uitschakelen',
                }),
            },
            importedFromAccountingSoftware: 'De onderstaande belastingen zijn geïmporteerd uit je',
            taxCode: 'Belastingcode',
            updateTaxCodeFailureMessage: 'Er is een fout opgetreden bij het bijwerken van de belastingcode, probeer het opnieuw.',
            taxRates: 'Belastingtarieven',
        },
        duplicateWorkspace: {
            title: 'Geef je nieuwe workspace een naam',
            selectFeatures: 'Selecteer functies om te kopiëren',
            whichFeatures: 'Welke functies wil je overzetten naar je nieuwe werkruimte?',
            confirmDuplicate: 'Wil je doorgaan?',
            categories: 'categorieën en je automatische categorisatieregels',
            reimbursementAccount: 'vergoedingsrekening',
            welcomeNote: 'Begin alsjeblieft mijn nieuwe werkruimte te gebruiken',
            delayedSubmission: 'vertraagde indiening',
            merchantRules: 'Standaardinstellingen voor uitgaven',
            merchantRulesCount: () => ({
                one: '1 standaarduitgave',
                other: (count: number) => `${count} standaardinstellingen voor uitgaven`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}: {newWorkspaceName?: string; totalMembers?: number}) =>
                `Je staat op het punt ${newWorkspaceName ?? ''} te maken en te delen met ${totalMembers ?? 0} leden van de oorspronkelijke werkruimte.`,
            error: 'Er is een fout opgetreden bij het dupliceren van je nieuwe werkruimte. Probeer het opnieuw.',
        },
        copyPolicySettings: {
            title: 'Instellingen kopiëren',
            error: 'Er is een fout opgetreden bij het kopiëren van de werkruimtainstellingen. Probeer het opnieuw.',
            selectWorkspaces: {
                title: 'Selecteer werkruimtes',
                description: 'Kies de werkruimtes waarnaar je instellingen wilt kopiëren en selecteer daarna de instellingen die je wilt kopiëren.',
                searchPlaceholder: 'Werkruimtes zoeken',
            },
            selectSettings: {
                title: 'Selecteer functies om te kopiëren',
                description: 'Selecteer de instellingen die je wilt overschrijven in je bestaande werkruimtes.',
                accountingMismatch: ({part}: {part: string}) => `Je kunt ${part} alleen kopiëren als alle werkruimtes hetzelfde boekhoudsysteem en dezelfde bedrijfsverbinding gebruiken.`,
                travelAddressMismatch: 'Je kunt reizen alleen kopiëren als elke geselecteerde werkruimte een bedrijfsadres heeft.',
                currencyBlockedByBankAccount:
                    'Je kunt de valuta alleen kopiëren als elke geselecteerde workspace met een gekoppelde bankrekening dezelfde valuta gebruikt als de bron-workspace.',
            },
            confirmSettings: {
                title: 'Laten we controleren of alles er goed uitziet.',
                description: ({workspaceName}: {workspaceName: string}) =>
                    `We kopiëren de volgende instellingen van <strong>${workspaceName}</strong> naar de werkruimtes die je hebt opgegeven`,
            },
            confirmWorkflows: {
                continue: 'Doorgaan zonder leden',
                description: 'Workflows kopiëren zonder leden zal goedkeuringsworkflows niet kopiëren. Instellingen voor indienen en betalen worden nog steeds gekopieerd.',
            },
            confirmMembers: {
                title: 'Leden kopiëren',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `Weet je zeker dat je de leden van ${targetWorkspaceName} wilt vervangen door de leden van deze werkruimte?`,
                    other: `Weet je zeker dat je de leden van ${count} werkruimtes wilt vervangen door de leden van deze werkruimte?`,
                }),
            },
            progress: {
                copyInProgressTitle: 'Kopie wordt gemaakt...',
                copyInProgressDescription: 'Je kunt wachten tot het proces is voltooid, of Concierge kan je laten weten wanneer het klaar is.',
                letMeKnowPrompt: 'Laat het me weten als het klaar is',
                conciergeNotificationTitle: 'Concierge laat je het weten',
                conciergeNotificationDescription: 'Wanneer het proces is afgerond, stuurt Concierge je een bericht.',
                copyCompleted: 'Je werkruimte-instellingen zijn gekopieerd.',
                copyFailedTitle: 'Kopiëren mislukt',
            },
            upgrade: {
                title: 'Voor sommige functies is een Control-abonnement vereist',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) => `${workspaceName} gebruikt ${features}, waarvoor een Control-abonnement nodig is.

Wil je deze functies ook in je andere werkruimtes gebruiken, upgrade die dan om door te gaan.

Het Control-abonnement begint bij $9 per actieve deelnemer per maand.`,
            },
        },
        emptyWorkspace: {
            title: 'Je hebt geen werkruimtes',
            subtitle: 'Volg bonnen, vergoed uitgaven, beheer reizen, verstuur facturen en meer.',
            createAWorkspaceCTA: 'Aan de slag',
            features: {
                trackAndCollect: 'Bonnen bijhouden en innen',
                reimbursements: 'Werknemers terugbetalen',
                companyCards: 'Bedrijfskaarten beheren',
            },
            notFound: 'Geen werkruimte gevonden',
            description: 'Ruimtes zijn een geweldige plek om te overleggen en samen te werken met meerdere mensen. Maak of neem deel aan een werkruimte om te beginnen met samenwerken',
        },
        new: {
            newWorkspace: 'Nieuwe workspace',
            getTheExpensifyCardAndMore: 'Krijg de Expensify Kaart en meer',
            confirmWorkspace: 'Werkruimte bevestigen',
            myGroupWorkspace: ({workspaceNumber}: {workspaceNumber?: number}) => `Mijn groepswerkruimte${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName: string, workspaceNumber?: number) => `Workspace van ${userName}${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
        },
        people: {
            genericFailureMessage: 'Er is een fout opgetreden bij het verwijderen van een lid uit de werkruimte, probeer het opnieuw.',
            approveOnlyRoleBlockedTitle: 'Kan deze rol niet wijzigen',
            approveOnlyRoleBlockedConfirm: 'Begrepen',
            approveOnlyRoleBlockedDescription: 'Leden met alleen goedkeuren kunnen geen uitgaven aanmaken in deze werkruimte. Deze moeten eerst worden opgelost:',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: 'Er is een kaart aan hen toegewezen in deze werkruimte. Een werkruimte- of kaartbeheerder moet deze eerst ontkoppelen.',
                isRestrictedByDomainGroup: 'Deze werkruimte is de voorkeurswerkruimte voor een domeingroep waarvan ze deel uitmaken. Een domeinbeheerder moet dit eerst wijzigen.',
                isDefaultPolicy: 'Dit is hun standaardwerkruimte. Ze moeten een andere instellen voordat je hun rol kunt bijwerken.',
            },
            removeMembersPrompt: ({memberName}: {memberName: string}) => ({
                one: `Weet je zeker dat je ${memberName} wilt verwijderen?`,
                other: 'Weet je zeker dat je deze leden wilt verwijderen?',
            }),
            removeMembersWarningPrompt: (memberName: string, ownerName: string) =>
                `${memberName} is een fiatteur in deze workspace. Wanneer je deze workspace niet meer met hen deelt, vervangen we hen in de goedkeuringsworkflow door de workspace-eigenaar, ${ownerName}`,
            removeMembersTitle: () => ({
                one: 'Lid verwijderen',
                other: 'Leden verwijderen',
            }),
            findMember: 'Lid zoeken',
            removeWorkspaceMemberButtonTitle: 'Uit werkruimte verwijderen',
            removeGroupMemberButtonTitle: 'Uit groep verwijderen',
            removeRoomMemberButtonTitle: 'Verwijderen uit chat',
            removeMemberPrompt: (memberName: string) => `Weet je zeker dat je ${memberName} wilt verwijderen?`,
            removeMemberTitle: 'Lid verwijderen',
            transferOwner: 'Eigenaar overdragen',
            makeMember: () => ({
                one: 'Lid maken',
                other: 'Leden maken',
            }),
            makeAdmin: () => ({
                one: 'Workspace-beheerder maken',
                other: 'Workspace-beheerders maken',
            }),
            makeGroupAdmin: () => ({
                one: 'Admin maken',
                other: 'Beheerders maken',
            }),
            makeAuditor: () => ({
                one: 'Auditeur maken',
                other: 'Auditors aanmaken',
            }),
            makeGuest: () => ({
                one: 'Gast maken',
                other: 'Gasten maken',
            }),
            makePeopleAdmin: () => ({
                one: 'People-beheerder maken',
                other: 'People-beheerders maken',
            }),
            makePaymentsAdmin: () => ({
                one: 'Betalingsbeheerder maken',
                other: 'Betalingsbeheerders maken',
            }),
            selectAll: 'Alles selecteren',
            error: {
                genericAdd: 'Er is een probleem opgetreden bij het toevoegen van dit werkruimtelid',
                cannotRemove: 'Je kunt jezelf of de eigenaar van de werkruimte niet verwijderen',
                genericRemove: 'Er is een probleem opgetreden bij het verwijderen van dat werkpleklid',
            },
            makeApproveOnly: () => ({
                one: 'Alleen goedkeuren maken',
                other: 'Alleen goedkeuren maken',
            }),
            addedWithPrimary: 'Sommige leden zijn toegevoegd met hun primaire login.',
            invitedBySecondaryLogin: (secondaryLogin: string) => `Toegevoegd door secundair login ${secondaryLogin}.`,
            workspaceMembersCount: (count: number) => `Totaal aantal werkruimteleden: ${count}`,
            importMembers: 'Leden importeren',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) =>
                `Als je ${approver} uit deze workspace verwijdert, vervangen we diegene in de goedkeuringsworkflow door ${workspaceOwner}, de eigenaar van de workspace.`,
            removeMemberPromptPendingApproval: (memberName: string) =>
                `${memberName} heeft openstaande onkostendeclaraties om goed te keuren. Vraag hen deze goed te keuren, of neem de controle over hun declaraties voordat je hen uit de workspace verwijdert.`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) =>
                `Je kunt ${memberName} niet uit deze werkruimte verwijderen. Stel eerst een nieuwe terugbetaler in via Workflows > Betalingen doen of volgen en probeer het dan opnieuw.`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `Je kunt ${memberName} niet uit deze werkruimte verwijderen zolang diegene een Expensify Kaart heeft. Deactiveer eerst hun kaart in Werkruimte > Expensify Kaart en probeer het daarna opnieuw.`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Als je ${memberName} uit deze werkruimte verwijdert, vervangen we hen als de voorkeursexporteur door ${workspaceOwner}, de eigenaar van de werkruimte.`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Als je ${memberName} uit deze workspace verwijdert, vervangen we hen als technisch contactpersoon door ${workspaceOwner}, de eigenaar van de workspace.`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) =>
                `${memberName} heeft een openstaand rapport in verwerking waarop actie moet worden ondernomen. Vraag hen dit vereiste actiepunt af te ronden voordat je hen uit de workspace verwijdert.`,
            allMembers: 'Alle leden',
            admins: 'Workspace-beheerders',
            approvers: 'Fiatteurs',
            auditors: 'Accountants',
            approveOnly: 'Alleen goedkeuren',
            guests: 'Gasten',
            editors: 'Bewerkers',
            emptyRoleFilter: {title: 'Geen leden komen overeen met dit filter', subtitle: 'Nodig een lid uit of wijzig het filter hierboven.'},
            configureHRSync: (providerName: string) => `Stel ${providerName}-synchronisatie in.`,
            syncWithHR: (providerName: string) => `Synchroniseren met ${providerName}`,
            makeCardAdmin: () => ({one: 'Kaartbeheerder maken', other: 'Kaartbeheerders maken'}),
            cardAdmins: 'Kaartbeheerders',
            peopleAdmins: 'People-beheerders',
            paymentsAdmins: 'Betalingsbeheerders',
            members: 'Leden',
            workArrangement: 'Werkregeling',
            officeBased: 'Op kantoor',
            noRegularWorkspace: 'Op afstand of mobiel',
            workArrangementPage: {
                title: 'Werkregeling',
                optionOfficeBasedHelp: 'Lid pendelt naar een kantoor. Gewone woon-werkverplaatsingen komen niet in aanmerking voor vergoeding.',
                optionNoRegularWorkspaceHelp: 'Lid werkt thuis of reist tussen locaties zonder vaste kantoorlocatie, waardoor woon-werkregels niet van toepassing zijn.',
                futureOnlyNote: 'Wijzigingen zijn alleen van toepassing op toekomstige kilometerberekeningen. Bestaande kilometerdeclaraties worden niet opnieuw berekend.',
            },
            officeLocation: 'Kantoorlocatie',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name} (${address})`,
            categoryVisibility: 'Categoriezichtbaarheid',
            allCategories: 'Alle categorieën',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 categorie',
                other: `${count} categorieën`,
            }),
            categoryVisibilityRequiredModal: {title: 'Leden moeten ten minste één categorie hebben', description: 'Selecteer minstens één categorie die dit lid kan gebruiken.'},
            changeOfficeLocation: 'Locatie kantoor wijzigen',
            changeWorkArrangement: 'Werkregeling wijzigen',
            editCategoryVisibility: 'Categoriezichtbaarheid bewerken',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `Stel ${categoryCount} in voor ${memberCount}. Dit vervangt hun huidige categorie‑zichtbaarheid.`,
            changeRole: 'Rol wijzigen',
            newRolesBanner: {
                title: 'Nieuwe rollen beschikbaar',
                subtitle: '<label-text>Geef leden precies de toegang die ze nodig hebben met de nieuwe rollen <strong>Alleen goedkeuren</strong> en <strong>Gast</strong>.</label-text>',
            },
        },
        card: {
            getStartedIssuing: 'Begin met het uitgeven van je eerste virtuele of fysieke kaart.',
            issueCard: 'Kaart uitgeven',
            chooseRule: 'Kies een regel',
            issueNewCard: {
                whoNeedsCard: 'Wie heeft er een kaart nodig?',
                inviteNewMember: 'Nieuw lid uitnodigen',
                findMember: 'Lid zoeken',
                chooseCardType: 'Kies een kaarttype',
                physicalCard: 'Fysieke kaart',
                physicalCardDescription: 'Ideaal voor de frequente spender',
                virtualCard: 'Virtuele kaart',
                virtualCardDescription: 'Direct en flexibel',
                chooseLimitType: 'Kies een limiettype',
                smartLimit: 'Slimme limiet',
                smartLimitDescription: 'Tot een bepaald bedrag uitgeven voordat goedkeuring vereist is',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>Tot een bepaald bedrag uitgeven voordat goedkeuring vereist is. ${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">Schakel goedkeuringen in</a>` : 'Schakel goedkeuringen in'} om deze optie te selecteren.</muted-text-label>`,
                monthly: 'Maandelijks',
                monthlyDescription: 'Geef per maand tot een bepaald bedrag uit',
                fixedAmount: 'Vast bedrag',
                fixedAmountDescription: 'Eénmalig tot een bepaald bedrag uitgeven',
                setLimit: 'Stel een limiet in',
                cardLimitError: 'Voer een bedrag in dat lager is dan $21.474.836',
                giveItName: 'Geef het een naam',
                giveItNameInstruction: 'Maak hem uniek genoeg om hem van andere kaarten te onderscheiden. Specifieke gebruikssituaties zijn nog beter!',
                cardName: 'Kaartnaam',
                letsDoubleCheck: 'Laten we voor de zekerheid controleren of alles er goed uitziet.',
                willBeReadyToUse: 'Deze kaart is direct klaar voor gebruik.',
                willBeReadyToShip: 'Deze kaart is meteen klaar om verzonden te worden.',
                cardholder: 'Kaarthouder',
                cardholderName: 'Naam kaarthouder',
                cardholderContact: 'Contactgegevens kaarthouder',
                cardType: 'Kaarttype',
                limit: 'Limiet',
                limitType: 'Limiettype',
                disabledApprovalForSmartLimitError: 'Schakel eerst goedkeuringen in via <strong>Workflows > Goedkeuringen toevoegen</strong> voordat je slimme limieten instelt',
                singleUse: 'Eenmalig gebruik',
                singleUseDescription: 'Verloopt na één transactie',
                validFrom: 'Geldig vanaf',
                startDate: 'Startdatum',
                endDate: 'Einddatum',
                noExpirationHint: 'Een kaart zonder vervaldatum verloopt niet',
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `Geldig van ${startDate} tot ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} tot ${endDate}`,
                combineWithExpiration: 'Combineer met vervalopties voor extra uitgavencontrole',
                enterValidDate: 'Voer een geldige datum in',
                expirationDate: 'Vervaldatum',
                limitAmount: 'Limietbedrag',
                setCardRules: 'Kaartregels instellen',
                addSpendRule: 'Uitgavenregel toevoegen',
                addExpirationDate: 'Vervaldatum toevoegen',
                addExpirationDateDescription: 'Als er geen specifieke datum is ingesteld, verloopt de kaart op basis van de bestaande vervaldatum op de kaart',
                amount: 'Bedrag',
                copyExisting: 'Bestaande kopiëren',
                createNew: 'Nieuw maken',
                spendRulesEmptyStateTitle: 'Geen regels om uit te kiezen',
                spendRulesEmptyStateSubtitle: 'Nog geen regels. Je kunt er een aanmaken vanaf het vorige scherm.',
                enterShippingAddress: 'Voer verzendadres in',
                shippingAddressDescription: 'Vertel ons waar we de nieuwe kaart naartoe moeten sturen.',
                promptCardholder: 'Kaarthouder vragen',
                promptCardholderDescription: 'De kaarthouder wordt gevraagd om het bezorgadres in te voeren of te bevestigen.',
                enterAddress: 'Voer adres in',
                enterAddressDescription: 'Voer een verzendadres in voor de kaart (bijv. het thuisadres van de kaarthouder of een kantooradres).',
                shippingAddress: 'Bezorgadres',
                enterPhoneNumber: 'Voer telefoonnummer in',
                phoneNumberDescription: 'De kaarthouder heeft nog geen telefoonnummer, en we hebben er een nodig om de kaart te versturen.',
            },
            deactivateCardModal: {
                deactivate: 'Deactiveren',
                deactivateCard: 'Kaart deactiveren',
                deactivateConfirmation: 'Als je deze kaart deactiveert, worden alle toekomstige transacties geweigerd en dit kan niet ongedaan worden gemaakt.',
            },
            searchRules: 'Uitgavenregel zoeken',
            deactivatedCard: {
                title: 'Kaart gedeactiveerd',
                heading: 'Kaart gedeactiveerd. Wil je een nieuwe uitgeven?',
                description: 'De kaart is succesvol gedeactiveerd. Wil je een nieuwe kaart aan dit lid uitgeven?',
            },
        },
        accounting: {
            settings: 'instellingen',
            title: 'Verbindingen',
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
                `Er is een fout opgetreden met een verbinding die is ingesteld in Expensify Classic. [Ga naar Expensify Classic om dit probleem op te lossen.](${oldDotPolicyConnectionsURL})`,
            goToODToSettings: 'Ga naar Expensify Classic om je instellingen te beheren.',
            integrationWaitlist: {
                comingSoon: 'Binnenkort beschikbaar',
                joinWaitlist: 'Aanmelden voor wachtlijst',
                onWaitlist: 'Je staat op de wachtlijst',
                onWaitlistButton: 'Op de wachtlijst',
                onTheList: 'Je staat op de lijst!',
                waitlistDescription: 'Concierge stuurt je een bericht om je te laten weten wanneer deze integratie klaar is en hoe je verbinding kunt maken.',
            },
            setup: 'Verbinden',
            connectToSandbox: 'Verbinden met sandbox',
            lastSync: (relativeDate: string) => `Laatst gesynchroniseerd ${relativeDate}`,
            notSync: 'Niet gesynchroniseerd',
            import: 'Importeren',
            export: 'Exporteren',
            advanced: 'Geavanceerd',
            other: 'Anders',
            syncNow: 'Nu synchroniseren',
            disconnect: 'Verbinding verbreken',
            reinstall: 'Connector opnieuw installeren',
            disconnectTitle: (connectionName = 'integratie') => `Verbinding met ${connectionName} verbreken`,
            syncError: (connectionName) => `Kan geen verbinding maken met ${connectionName}`,
            accounts: 'Rekeningschema',
            taxes: 'Belastingen',
            imported: 'Geïmporteerd',
            notImported: 'Niet geïmporteerd',
            importAsCategory: 'Geïmporteerd als categorieën',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: 'Geïmporteerd',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: 'Geïmporteerd als labels',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: 'Geïmporteerd',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: 'Niet geïmporteerd',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: 'Niet geïmporteerd',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: 'Geïmporteerd als rapportvelden',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'Standaard NetSuite-medewerker',
            },
            disconnectPrompt: (connectionName = 'deze integratie') => `Weet je zeker dat je ${connectionName} wilt ontkoppelen?`,
            enterCredentials: 'Voer je inloggegevens in',
            reconnect: 'Opnieuw verbinden',
            updateCredentials: 'Inloggegevens bijwerken',
            claimOffer: {
                xero: {
                    headline: 'Krijg Xero 6 maanden gratis!',
                    description: '<muted-text><centered-text>Nieuw bij Xero? Expensify-klanten krijgen 6 maanden gratis. Claim jouw aanbieding hieronder.</centered-text></muted-text>',
                    connectButton: 'Verbind met Xero',
                },
                uber: {
                    headerTitle: 'Uber for Business',
                    headline: 'Krijg 5% korting op Uber-ritten',
                    description: `<muted-text><centered-text>Activeer Uber for Business via Expensify en bespaar 5% op alle zakelijke ritten tot en met juni. <a href="${CONST.UBER_TERMS_LINK}">Voorwaarden van toepassing.</a></centered-text></muted-text>`,
                    connectButton: 'Verbind met Uber for Business',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return 'Klanten importeren';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return 'Werknemers importeren';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return 'Accounts importeren';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return 'Klassen importeren';
                        case 'quickbooksOnlineImportLocations':
                            return 'Locaties importeren';
                        case 'quickbooksOnlineImportProcessing':
                            return 'Geïmporteerde gegevens verwerken';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return 'Bezig met synchroniseren van vergoede rapporten en rekeningbetalingen';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return 'Belastingcodes importeren';
                        case 'quickbooksOnlineCheckConnection':
                            return `Verbinding met ${integrationName} controleren`;
                        case 'quickbooksOnlineImportMain':
                            return `${integrationName}-gegevens importeren`;
                        case 'startingImportXero':
                            return 'Xero-gegevens importeren';
                        case 'startingImportQBO':
                            return `${integrationName}-gegevens importeren`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return 'QuickBooks Desktop-gegevens importeren';
                        case 'quickbooksDesktopImportTitle':
                            return 'Titel importeren';
                        case 'quickbooksDesktopImportApproveCertificate':
                            return 'Certificaat voor goedkeuring importeren';
                        case 'quickbooksDesktopImportDimensions':
                            return 'Dimensies importeren';
                        case 'quickbooksDesktopImportSavePolicy':
                            return 'Beleid voor opslaan importeren';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return 'Gegevens worden nog steeds gesynchroniseerd met QuickBooks... Zorg ervoor dat de Web Connector actief is';
                        case 'quickbooksOnlineSyncTitle':
                            return `${integrationName}-gegevens synchroniseren`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return 'Gegevens laden';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return 'Categorieën bijwerken';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return 'Klanten/projecten bijwerken';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return 'Lijst met personen bijwerken';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return 'Rapportvelden bijwerken';
                        case 'jobDone':
                            return 'Wachten tot geïmporteerde gegevens zijn geladen';
                        case 'xeroSyncImportChartOfAccounts':
                            return 'Rekeningschema synchroniseren';
                        case 'xeroSyncImportCategories':
                            return 'Categorieën synchroniseren';
                        case 'xeroSyncImportCustomers':
                            return 'Klanten synchroniseren';
                        case 'xeroSyncXeroReimbursedReports':
                            return 'Expensify-rapporten als vergoed markeren';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return 'Xero-rekeningen en -facturen als betaald markeren';
                        case 'xeroSyncImportTrackingCategories':
                            return 'Trackingcategorieën synchroniseren';
                        case 'xeroSyncImportBankAccounts':
                            return 'Bankrekeningen synchroniseren';
                        case 'xeroSyncImportTaxRates':
                            return 'Belastingspercentages synchroniseren';
                        case 'xeroCheckConnection':
                            return 'Xero-verbinding controleren';
                        case 'xeroSyncTitle':
                            return 'Xero-gegevens synchroniseren';
                        case 'netSuiteSyncConnection':
                            return 'Verbinding met NetSuite initialiseren';
                        case 'netSuiteSyncCustomers':
                            return 'Klanten importeren';
                        case 'netSuiteSyncInitData':
                            return 'Gegevens ophalen uit NetSuite';
                        case 'netSuiteSyncImportTaxes':
                            return 'Belastingen importeren';
                        case 'netSuiteSyncImportItems':
                            return 'Items importeren';
                        case 'netSuiteSyncData':
                            return 'Gegevens in Expensify importeren';
                        case 'netSuiteSyncAccounts':
                            return 'Accounts synchroniseren';
                        case 'netSuiteSyncCurrencies':
                            return 'Valuta’s synchroniseren';
                        case 'netSuiteSyncCategories':
                            return 'Categorieën synchroniseren';
                        case 'netSuiteSyncReportFields':
                            return 'Gegevens importeren als Expensify-rapportvelden';
                        case 'netSuiteSyncTags':
                            return 'Data importeren als Expensify-tags';
                        case 'netSuiteSyncUpdateConnectionData':
                            return 'Verbindingsgegevens bijwerken';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return 'Expensify-rapporten als vergoed markeren';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return 'NetSuite-facturen en -rekeningen als betaald markeren';
                        case 'netSuiteImportVendorsTitle':
                            return 'Leveranciers importeren';
                        case 'netSuiteImportCustomListsTitle':
                            return 'Aangepaste lijsten importeren';
                        case 'netSuiteSyncImportCustomLists':
                            return 'Aangepaste lijsten importeren';
                        case 'netSuiteSyncImportSubsidiaries':
                            return 'Dochterondernemingen importeren';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return 'Leveranciers importeren';
                        case 'intacctCheckConnection':
                            return 'Verbinding met Sage Intacct controleren';
                        case 'intacctImportDimensions':
                            return 'Sage Intacct-dimensies importeren';
                        case 'intacctImportTitle':
                            return 'Sage Intacct-gegevens importeren';
                        case 'financialForceSyncTitle':
                            return 'Certinia-gegevens synchroniseren';
                        case 'financialForceSyncStep':
                            return 'Certinia-verbinding synchroniseren';
                        case 'financialForceSyncCategories':
                            return 'Categorieën importeren';
                        case 'financialForceSyncTags':
                            return 'Tags importeren';
                        case 'financialForceSyncVendors':
                            return 'Leveranciers importeren';
                        case 'financialForceSyncContacts':
                            return 'Contacten importeren';
                        case 'financialForceSyncCompanies':
                            return 'Bedrijven importeren';
                        case 'financialForceSyncUsers':
                            return 'Gebruikers importeren';
                        case 'financialForceSyncDimensions':
                            return 'Dimensies importeren';
                        case 'financialForceMarkAsReimbursed':
                            return 'Rapporten als vergoed markeren';
                        case 'rilletSyncTitle':
                            return 'Rillet-gegevens synchroniseren';
                        case 'rilletSyncConnection':
                            return 'Verbinding met Rillet initialiseren';
                        case 'rilletSyncImportData':
                            return 'Gegevens laden';
                        case 'dualEntrySyncTitle':
                            return 'DualEntry-gegevens synchroniseren';
                        case 'dualEntrySyncConnection':
                            return 'Verbinding met DualEntry initialiseren';
                        case 'dualEntrySyncImportData':
                            return 'Gegevens laden';
                        case 'dualEntrySyncPayments':
                            return 'Leveranciersbetalingen synchroniseren';
                        case 'dualEntrySyncCardSettlements':
                            return 'Kaartafrekeningen synchroniseren';
                        case 'dualEntrySyncTravelSettlements':
                            return 'Reisverrekeningen synchroniseren';
                        case 'campfireSyncTitle':
                            return 'Campfire-gegevens synchroniseren';
                        case 'campfireSyncConnection':
                            return 'Verbinding met Campfire initialiseren';
                        case 'zohoBooksSyncTitle':
                            return 'Zoho Books-gegevens synchroniseren';
                        case 'zohoBooksSyncConnection':
                            return 'Verbinding met Zoho Books initialiseren';
                        case 'odooSyncSubsidiaries':
                            return 'Bedrijven synchroniseren';
                        case 'odooSyncAccounts':
                            return 'Rekeningschema synchroniseren';
                        case 'odooSyncAnalyticPlans':
                            return 'Analytische plannen synchroniseren';
                        case 'odooSyncTaxRates':
                            return 'Belastingtarieven synchroniseren';
                        case 'odooSyncVendors':
                            return 'Leveranciers synchroniseren';
                        case 'odooSyncConnection':
                            return 'Verbinding met Odoo initialiseren';
                        case 'countSyncTitle':
                            return 'COUNT-gegevens synchroniseren';
                        case 'countSyncConnection':
                            return 'Verbinding met COUNT initialiseren';
                        case 'countSyncImportData':
                            return 'Gegevens laden';
                        case 'countSyncPayments':
                            return 'Leveranciersbetalingen synchroniseren';
                        case 'campfireSyncImportData':
                            return 'Gegevens laden';
                        case 'campfireSyncPayments':
                            return 'Leveranciersbetalingen synchroniseren';
                        case 'campfireSyncCardSettlements':
                            return 'Kaartafrekeningen synchroniseren';
                        case 'campfireSyncTravelSettlements':
                            return 'Reisverrekeningen synchroniseren';
                        case 'digitsSyncTitle':
                            return 'Digits-gegevens synchroniseren';
                        case 'digitsSyncConnection':
                            return 'Verbinding met Digits initialiseren';
                        case 'digitsSyncImportData':
                            return 'Gegevens laden';
                        case 'digitsSyncPayments':
                            return 'Leveranciersbetalingen synchroniseren';
                        case 'digitsSyncCardSettlements':
                            return 'Kaartafrekeningen synchroniseren';
                        case 'digitsSyncTravelSettlements':
                            return 'Reisverrekeningen synchroniseren';
                        case 'businessCentralSyncTitle':
                            return 'Dynamics 365 Business Central-gegevens synchroniseren';
                        case 'businessCentralSyncConnection':
                            return 'Verbinding met Dynamics 365 Business Central initialiseren';
                        case 'businessCentralSyncImportData':
                            return 'Gegevens laden';
                        default: {
                            return `Vertaling ontbreekt voor fase: ${stage}`;
                        }
                    }
                },
            },
            preferredExporter: 'Voorkeurs-exporteur',
            exportPreferredExporterNote: 'De voorkeurs-exporteur kan elke werkruimtebeheerder zijn.',
            exportPreferredExporterSubNote: 'Zodra dit is ingesteld, ziet de voorkeurs‑exporteur de rapporten om te exporteren in hun account.',
            exportAs: 'Exporteren als',
            exportOutOfPocket: 'Uitgaven uit eigen zak exporteren als',
            exportCompanyCard: 'Bedrijfspaskosten exporteren als',
            exportDate: 'Exportdatum',
            defaultVendor: 'Standaardleverancier',
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName
                    ? `Declaraties die niet automatisch worden gematcht, worden standaard aan deze leverancier gekoppeld.`
                    : `Declaraties die niet automatisch worden gekoppeld, worden standaard aan deze leverancier toegewezen. Anders worden ze geëxporteerd als ${fallbackVendorName}.`,
            defaultVendorSelectHeader: `Kies een standaardleverancier voor uitgaven die niet automatisch worden herkend.`,
            defaultAccount: 'Standaardrekening',
            autoSync: 'Automatisch synchroniseren',
            autoSyncDescription: 'Synchroniseer NetSuite en Expensify automatisch, elke dag. Exporteer een afgerond rapport in realtime',
            reimbursedReports: 'Geverifieerde rapporten synchroniseren',
            cardReconciliation: 'Kaartafstemming',
            reconciliationAccount: 'Rekening voor afstemming',
            continuousReconciliation: 'Continue reconciliëren',
            saveHoursOnReconciliation:
                'Bespaar elke boekhoudperiode uren op de reconciliatie door Expensify doorlopend de afschriften en afwikkelingen van je Expensify Kaart voor je te laten afstemmen.',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink: string, connectionName: string) =>
                `<muted-text-label>Schakel voor het inschakelen van Continuous Reconciliation de <a href="${accountingAdvancedSettingsLink}">automatische synchronisatie</a> in voor ${connectionName}.</muted-text-label>`,
            chooseReconciliationAccount: {
                chooseBankAccount: 'Kies de bankrekening waarop de betalingen met je Expensify Kaart worden afgestemd.',
                settlementAccountReconciliation: (settlementAccountUrl: string, lastFourPAN: string) =>
                    `Zorg ervoor dat deze rekening overeenkomt met je <a href="${settlementAccountUrl}">Expensify Kaart-afwikkelingsrekening</a> (eindigend op ${lastFourPAN}), zodat Continue Afstemming goed werkt.`,
                chooseTravelBillingBankAccount: 'Kies de bankrekening waarop je betalingen voor geconsolideerde reiskostenfacturatie worden afgestemd.',
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) =>
                    `Zorg ervoor dat deze rekening overeenkomt met je Consolidated Travel Billing-afwikkelingsrekening (eindigend op ${lastFourPAN}), zodat Continuous Reconciliation goed werkt.`,
            },
            syncTravelBillingSettlements: 'Geconsolideerde Travel Billing-afrekeningen synchroniseren',
            syncTravelBillingSettlementsNoAccountTooltip: 'Om dit te ontgrendelen, stel je een rekening in voor je exporten.',
            syncTravelBillingSettlementsNoAutoSyncTooltip: 'Schakel automatisch synchroniseren in om dit te ontgrendelen.',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            continuousReconciliationFeedSelection:
                '<muted-text-label>Doorlopende afstemming wordt per kaartfeed geconfigureerd. Selecteer een feed om te wijzigen welke je configureert.</muted-text-label>',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
            qboConnectionExpiring: ({date}: {date: string}) => `Je QuickBooks Online-verbinding verloopt op ${date}.`,
            qboConnectionExpired: ({date}: {date: string}) => `Je QuickBooks Online-verbinding is op ${date} verlopen.`,
            netSuiteOAuthMigrationRequired: 'Upgrade je NetSuite-verbinding naar OAuth 2.0 vóór februari 2027.',
            netSuiteOAuthMigrationRequiredUrgent: 'Je NetSuite-verbinding moet onmiddellijk worden bijgewerkt naar OAuth 2.0.',
            netSuiteOAuthUpgradeNow: 'Nu upgraden',
            connectPage: {
                title: (integrationName: string) => `Verbinden met ${integrationName}`,
                importChartOfAccounts: 'Rekeningschema importeren',
                importCodingFields: 'Boekingsvelden importeren',
                exportApprovedExpenses: 'Goedgekeurde uitgaven exporteren',
                exportPaymentsAndSettlements: 'Betalingen en verrekeningen exporteren',
            },
        },
        export: {
            notReadyHeading: 'Niet klaar om te exporteren',
            notReadyDescription:
                'Concept- of in behandeling zijnde onkostendeclaraties kunnen niet worden geëxporteerd naar het boekhoudsysteem. Keur deze onkosten goed of betaal ze voordat je ze exporteert.',
        },
        invoices: {
            sendInvoice: 'Factuur verzenden',
            sendFrom: 'Verzenden van',
            invoicingDetails: 'Factuurgegevens',
            invoicingDetailsDescription: 'Deze informatie verschijnt op je facturen.',
            companyName: 'Bedrijfsnaam',
            companyWebsite: 'Website van het bedrijf',
            paymentMethods: {
                personal: 'Persoonlijk',
                business: 'Zakelijk',
                chooseInvoiceMethod: 'Kies hieronder een betaalmethode:',
                payingAsIndividual: 'Betalen als individu',
                payingAsBusiness: 'Betalen als bedrijf',
            },
            invoiceBalance: 'Factuurbedrag saldo',
            invoiceBalanceSubtitle: 'Dit is je huidige saldo van geïnde factuurbetalingen. Het wordt automatisch naar je bankrekening overgemaakt als je er een hebt toegevoegd.',
            bankAccountsSubtitle: 'Voeg een bankrekening toe om facturen te betalen en te ontvangen.',
        },
        invite: {
            member: 'Lid uitnodigen',
            members: 'Leden uitnodigen',
            invitePeople: 'Nieuwe leden uitnodigen',
            genericFailureMessage: 'Er is een fout opgetreden bij het uitnodigen van het lid voor de workspace. Probeer het opnieuw.',
            pleaseEnterValidLogin: `Zorg ervoor dat het e-mailadres of telefoonnummer geldig is (bijv. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
            user: 'gebruiker',
            users: 'gebruikers',
            invited: 'uitgenodigd',
            removed: 'verwijderd',
            to: 'naar',
            from: 'van',
        },
        inviteMessage: {
            confirmDetails: 'Bevestig details',
            inviteMessagePrompt: 'Maak je uitnodiging extra bijzonder door hieronder een bericht toe te voegen!',
            personalMessagePrompt: 'Bericht',
            genericFailureMessage: 'Er is een fout opgetreden bij het uitnodigen van het lid voor de workspace. Probeer het opnieuw.',
            inviteNoMembersError: 'Selecteer ten minste één lid om uit te nodigen',
            joinRequest: ({user, workspaceName}: {user: string; workspaceName: string}) => `${user} heeft verzocht om lid te worden van ${workspaceName}`,
        },
        distanceRates: {
            oopsNotSoFast: 'Oeps! Niet zo snel...',
            workspaceNeeds: 'Een workspace heeft minstens één ingeschakelde afstandstarief nodig.',
            requireMapOrGPSDescription: 'Handmatige invoer en kilometertellerinvoer worden uitgeschakeld.',
            requireMapOrGPSLockedByCommuterExclusions:
                'Woon-werkverkeer uitsluiten heeft routedata nodig, dus een kaart- of GPS-afstand is altijd vereist zolang deze optie aanstaat. Om deze instelling te wijzigen, zet Woon-werkverkeer uitsluiten op ‘Woon-werkverkeer niet uitsluiten’.',
            commuterExclusions: {
                title: 'Woon-werkverkeer uitsluiten',
                summaryDisabled: 'Geen woon-werkuitzondering',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `Sluit ${distance} ${unit} per declaratie uit`,
                optionDisabledTitle: 'Woon-werkverkeer niet uitsluiten',
                optionDisabledHelp: 'Er is geen woon-werkverkeer uit declaraties verwijderd.',
                optionFixedDistanceTitle: 'Vaste afstand verwijderen',
                optionFixedDistanceHelp: 'Trekt dezelfde afstand van elke declaratie af.',
                distanceLabel: 'Afstand',
                summaryHomeAndOffice: 'Gebruik thuis- en kantoorlocaties',
                optionHomeAndOfficeTitle: 'Gebruikelijke woon-werkrit uitsluiten',
                optionHomeAndOfficeHelp: 'Trekt de gebruikelijke woon-werkrit van elk lid af op basis van hun thuisadres, werkafspraak en kantoor.',
                workspaceAddressRequired: {
                    title: 'Niet zo snel...',
                    promptStart: 'Je kunt de instelling ‘berekenen op basis van thuis en kantoor’ pas inschakelen nadat je eerst een kantoorlocatie hebt toegevoegd in',
                    linkText: 'Overzicht',
                    promptEnd: '.',
                    cta: 'Begrepen',
                },
                errors: {distanceMustBePositive: 'Afstand moet een positief geheel getal zijn.', invalidAddress: 'Voer een geldig adres in', distanceTooLarge: 'Afstand is te groot.'},
                workArrangement: {
                    title: 'Standaard werkafspraak',
                    officeBasedTitle: 'Op kantoor gebaseerd',
                    officeBasedHelp: 'Lid pendelt naar een kantoor. Gewone woon-werkverplaatsingen komen niet in aanmerking voor vergoeding.',
                    noRegularWorkplaceTitle: 'Op afstand of mobiel',
                    noRegularWorkplaceHelp: 'Lid werkt thuis of reist tussen locaties zonder vaste kantoorlocatie, waardoor woon-werkverkeersregels niet van toepassing zijn.',
                    startingPrompt: {
                        title: 'Stel een typische werkregeling in',
                        prompt: 'Kies de regeling die voor de meeste huidige leden geldt. Je kunt leden later afzonderlijk of in bulk bijwerken.',
                        officeBasedHelp: 'De meeste leden reizen naar een kantoor. Gewone woon-werkverplaatsingen zijn uitgesloten.',
                        noRegularWorkplaceHelp: 'De meeste leden werken op afstand, dus uitzonderingen voor woon-werkverkeer zijn meestal niet van toepassing.',
                        confirm: 'Toepassen',
                    },
                },
            },
            distance: 'Afstand',
            centrallyManage: 'Beheer tarieven centraal, volg in mijlen of kilometers en stel een standaardcategorie in.',
            emptyRates: {title: 'Nog geen afstandstarieven', subtitle: 'Voeg een tarief toe om kilometers tegen aangepaste tarieven te vergoeden.'},
            rate: 'Beoordeling',
            addRate: 'Tarief toevoegen',
            findRate: 'Tarief zoeken',
            trackTax: 'Belastingen bijhouden',
            deleteRates: () => ({
                one: 'Tarief verwijderen',
                other: 'Tarieven verwijderen',
            }),
            enableRates: () => ({
                one: 'Tarief inschakelen',
                other: 'Tarieven inschakelen',
            }),
            disableRates: () => ({
                one: 'Tarief uitschakelen',
                other: 'Tarieven uitschakelen',
            }),
            enableRate: 'Tarief inschakelen',
            status: 'Status',
            statusActive: 'Actief',
            statusFuture: 'Toekomstig',
            statusExpired: 'Verlopen',
            statusInactive: 'Inactief',
            unit: 'Eenheid',
            ukFuelRateTaxError: 'Voeg een belastingtarief van 20% toe om belasting bij te houden voor de Britse adviesbrandstoftarieven.',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) =>
                `Voeg een belastingtarief van 20% toe in ${integrationName} om belasting bij te houden voor de Britse adviesbrandstoftarieven.`,
            taxFeatureNotEnabledMessage:
                '<muted-text>Belastingen moeten in de workspace zijn ingeschakeld om deze functie te gebruiken. Ga naar <a href="#">Meer functies</a> om dat te wijzigen.</muted-text>',
            deleteDistanceRate: 'Afstandstarief verwijderen',
            areYouSureDelete: () => ({
                one: 'Weet je zeker dat je dit tarief wilt verwijderen?',
                other: 'Weet je zeker dat je deze tarieven wilt verwijderen?',
            }),
            errors: {
                rateNameRequired: 'Tariefnaam is verplicht',
                existingRateName: 'Er bestaat al een afstandstarief met deze naam',
                nameRequired: 'Naam is verplicht.',
                startDateMustBeBeforeEndDate: 'Begindatum moet vóór de einddatum liggen',
                amountRequired: 'Bedrag is verplicht.',
                taxReclaimableRequired: 'Belastingteruggave over is verplicht.',
                taxReclaimableMoreThanRate: (rate: string) => `Belasting die je kunt terugvorderen mag niet hoger zijn dan het tarief (${rate}).`,
            },
            amountPerUnit: (unit: string) => `Bedrag per ${unit}`,
            startDate: 'Startdatum',
            endDate: 'Einddatum',
            autoGeneratedRateTooltip: 'Dit tarief is automatisch gegenereerd.',
            taxReclaimableOnAmount: (amount: string) => `Terugvorderbare belasting op ${amount}`,
            automaticRates: 'Automatische tarieven',
            autoUpdateGovernmentRate: 'Overheidspercentages automatisch bijwerken',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) =>
                `Maak automatisch nieuwe tarieven aan wanneer ${countryPhrase} nieuwe richtlijnen publiceert. Bestaande tarieven worden niet gewijzigd.`,
            governmentRateCountries: {
                US: 'de Verenigde Staten',
                CA: 'Canada',
                GB: 'Groot-Brittannië',
                AU: 'Australië',
                AT: 'Oostenrijk',
                BE: 'België',
                FI: 'Finland',
                DE: 'Duitsland',
                NL: 'Nederland',
                PT: 'Portugal',
                ES: 'Spanje',
                NO: 'Noorwegen',
                SE: 'Zweden',
                ZA: 'Zuid-Afrika',
                CH: 'Zwitserland',
                DK: 'Denemarken',
                PL: 'Polen',
            },
            governmentRateCountryGeneric: 'uw land',
            governmentRateSourceCountry: 'Bronland voor afstandstarieven',
            governmentRateCountrySelectionPrompt:
                'Om de functie voor het automatisch bijwerken van overheidsafstandstarieven te blijven gebruiken, bevestig welk land je vanaf nu wilt gebruiken.',
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `Let op! Als je de valuta van de werkruimte wijzigt naar ${currency}, worden voortaan de overheidskilometertarieven gebruikt die ${countryPhrase} publiceert. Weet je zeker dat je door wilt gaan?`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>Gebaseerd op de standaardvaluta ingesteld in <a href="#">Werkruimte &gt; Overzicht</a></muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>Ingesteld in <a href="#">Kilometertarieven &gt; Instellingen</a></muted-text-label>',
                whichCountry: 'Voor welk land geldt dit tarief?',
                otherCountry: 'Ander land',
                whatKindOfRate: 'Wat voor tarief?',
                government: 'Overheid',
                custom: 'Aangepast',
                matchesAuthority: (authority: string) => `Komt overeen met ${authority} en wordt automatisch bijgewerkt wanneer deze verandert.`,
                alreadyHasGovernmentRate: 'Deze workspace heeft al een overheids­tarief.',
                governmentRateAuthorities: {
                    US: 'de IRS',
                    CA: 'de CRA',
                    GB: 'HMRC',
                    AU: 'de ATO',
                    NO: 'het staatstarief',
                    SE: 'Skatteverket',
                    ZA: 'SARS',
                    CH: 'de ESTV',
                    DK: 'Skattestyrelsen',
                    PL: 'het Poolse ministerie van Infrastructuur',
                    AT: 'de BMF',
                    BE: 'FPS BOSA',
                    FI: 'Vero',
                    DE: 'de BMF',
                    NL: 'de Belastingdienst',
                    PT: 'de AT',
                    ES: 'de AEAT',
                },
                noGovernmentRateNotes: {
                    FR: 'De Franse barème varieert per fiscaal vermogen en jaarlijkse afstand, met een aparte formule boven de 5.000 km.',
                    IT: 'De ACI-tarieven van Italië worden opgezocht per merk, model en brandstoftype.',
                    GR: 'Griekenland heeft geen overheidsvergoeding voor particuliere werkgevers.',
                    BG: 'Bulgarije vergoedt brandstof op basis van het verbruik van de auto, niet op basis van een kilometervergoeding.',
                    SK: 'Slowakije betaalt een vast bedrag plus brandstof, wat niet past bij één tarief per km.',
                    CZ: 'Tsjechië betaalt een vast bedrag plus brandstof, wat niet past bij één vergoeding per km.',
                    HU: 'Hongarije vergoedt een vast bedrag plus brandstof tegen de maandelijkse officiële prijzen, wat niet past in één kilometervergoeding.',
                    RO: 'Roemenië vergoedt brandstof op basis van een verbruiksnorm, niet met een vergoeding per kilometer.',
                    SG: 'Singapore heeft geen door de overheid vastgestelde vergoeding. Werkgevers bepalen hun eigen tarieven.',
                    HK: 'Hongkong heeft geen officiële kilometervergoeding. Werkgevers bepalen hun eigen tarief.',
                },
                noGovernmentRateForOtherCountry: 'Er is nog geen overheidsvergoeding voor dit land.',
                noGovernmentRateForCountry: (country: string) => `Er is nog geen overheidsvergoeding voor ${country}.`,
                unitPaidIn: (unit: string, currency: string) => `${unit}, betaald in ${currency}`,
                governmentRateNotes: {
                    AU: 'Belastingvrij tot 5.000 km per jaar. Daarboven wordt PAYG ingehouden over het meerdere',
                    AT: 'Onbelast tot 30.000 km per jaar. Daarboven is de vergoeding belastbaar',
                    NL: 'Eén tarief dekt elk soort vervoer, inclusief fiets en wandelen',
                    NO: 'Belastingvrij tot NOK 3,50 per km. De rest is belast loon',
                    DK: 'Belastingvrij tot 20.000 km per jaar. Daarboven geldt een lager belastingvrij tarief',
                    PL: 'Het maximum voor auto’s met een motor van meer dan 900 cm³. Voor kleinere motoren geldt een lager maximum',
                },
                governmentRateIndexedQuarterly: (date: string) => `Geïndexeerd elk kwartaal. Dit is de rente vanaf ${date}`,
                governmentRatePerSwedishMil: (amount: string) => `Skatteverket publiceert per Zweedse mijl (10 km): ${amount} per mijl voor een auto`,
                tax: 'Belasting',
                reclaimVATOnFuel: 'BTW op brandstof terugvorderen',
                fuelType: 'Brandstoftype',
                taxOnlyReclaimableOnFuel: 'Btw is alleen terug te vorderen op brandstof',
                savingTurnsOnTaxes: 'Opslaan schakelt belastingen in voor deze workspace en voegt een standaard-btw-tarief (20%) toe.',
                savingTurnsOffTrackTax: 'Als je opslaat, wordt Track belasting uitgeschakeld voor alle afstandstarieven in deze workspace.',
                addTaxRateInIntegration: (integrationName: string) =>
                    `Voeg een btw-tarief van 20% toe in ${integrationName} om btw terug te vorderen. We koppelen het automatisch aan deze tarieven.`,
                savingTurnsOnTaxesOnly: 'Opslaan schakelt belastingen in voor deze werkruimte.',
                savingAddsUKFuelVATTaxRate: 'Opslaan voegt een standaard btw-tarief (20%) toe.',
            },
        },
        editor: {
            descriptionInputLabel: 'Beschrijving',
            nameInputLabel: 'Naam',
            typeInputLabel: 'Type',
            initialValueInputLabel: 'Beginwaarde',
            nameInputHelpText: 'Dit is de naam die je in je workspace zult zien.',
            nameIsRequiredError: 'Je moet je werkruimte een naam geven',
            currencyInputLabel: 'Standaardvaluta',
            currencyInputHelpText: 'Alle uitgaven in deze workspace worden omgezet naar deze valuta.',
            currencyInputDisabledText: (currency: string) => `De standaardvaluta kan niet worden gewijzigd omdat deze workspace is gekoppeld aan een ${currency}-bankrekening.`,
            save: 'Opslaan',
            genericFailureMessage: 'Er is een fout opgetreden bij het bijwerken van de werkruimte. Probeer het opnieuw.',
            avatarUploadFailureMessage: 'Er is een fout opgetreden bij het uploaden van de avatar. Probeer het opnieuw.',
            addressContext: 'Een werkruimte-adres is vereist om Expensify Travel in te schakelen. Voer een adres in dat bij uw bedrijf hoort.',
            policy: 'Declaratiebeleid',
            timezoneInputLabel: 'Tijdzone',
            timezoneInputHelpText: 'Je tijdzone wordt gebruikt voor het automatisch indienen van rapporten',
            timezoneErrorMessage: 'Tijdzone kon niet worden gewijzigd. Probeer het opnieuw of neem contact op met support.',
            directReimbursementCurrencyTitle: 'Valuta niet beschikbaar met directe terugbetaling',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `Deze workspace betaalt leden rechtstreeks terug via Expensify, wat niet beschikbaar is in ${currency}. Ga naar Workflows en zet Betalingen uit en weer aan om ${currency} te gebruiken, zodat betalingen buiten Expensify plaatsvinden.`,
            goToWorkflows: 'Naar workflows',
        },
        officeLocations: {
            title: 'Kantoorlokaties',
            subtitle: 'Voeg kantoorlocaties toe om aan leden toe te wijzen voor zaken als afstandsregistratie.',
            addOfficeLocation: 'Kantoorlokatie toevoegen',
            editOfficeLocation: 'Kantoorlocatie bewerken',
            locationName: 'Locatienaam',
            locationNameHint: 'Kies een bijnaam voor de locatie als je meerdere kantoorlocaties toevoegt',
            defaultName: ({officeNumber}: {officeNumber: number}) => `Kantoorlocatie ${officeNumber}`,
            setAsPrimary: 'Als primair instellen',
            primary: 'Primair',
            deleteOfficeLocation: 'Kantoorlocatie verwijderen?',
            deleteOfficeLocationConfirmation: 'Wil je deze kantoorlocatie echt verwijderen? Leden worden opnieuw toegewezen aan het hoofdkantoor.',
            existingOfficeLocationError: 'Er bestaat al een kantoorlocatie met deze naam',
            setCompanyAddressAsPrimaryConfirmation: 'Het bedrijfsadres instellen als hoofdvestiging?',
        },
        bankAccount: {
            continueWithSetup: 'Setup voortzetten',
            youAreAlmostDone:
                'Je bent bijna klaar met het instellen van je bankrekening, waarmee je bedrijfskaarten kunt uitgeven, onkosten kunt vergoeden, facturen kunt innen en rekeningen kunt betalen.',
            streamlinePayments: 'Betalingen stroomlijnen',
            connectBankAccountNote: 'Opmerking: Persoonlijke bankrekeningen kunnen niet worden gebruikt voor betalingen in werkruimtes.',
            oneMoreThing: 'Nog één ding!',
            allSet: 'Je bent helemaal klaar!',
            accountDescriptionWithCards: 'Deze bankrekening wordt gebruikt om bedrijfskaarten uit te geven, onkosten te vergoeden, facturen te innen en rekeningen te betalen.',
            letsFinishInChat: 'Laten we het in de chat afronden!',
            finishInChat: 'In chat afronden',
            almostDone: 'Bijna klaar!',
            disconnectBankAccount: 'Bankrekening ontkoppelen',
            startOver: 'Opnieuw beginnen',
            updateDetails: 'Details bijwerken',
            yesDisconnectMyBankAccount: 'Ja, koppel mijn bankrekening los',
            yesStartOver: 'Ja, opnieuw beginnen',
            disconnectYourBankAccount: (bankName: string) => `Koppel je <strong>${bankName}</strong>-bankrekening los. Lopende transacties voor deze rekening worden nog steeds voltooid.`,
            clearProgress: 'Opnieuw beginnen wist de voortgang die je tot nu toe hebt gemaakt.',
            areYouSure: 'Weet je het zeker?',
            workspaceCurrency: 'Werkruimtevaluta',
            updateCurrencyPrompt: 'Het lijkt erop dat je werkruimte momenteel is ingesteld op een andere valuta dan USD. Klik op de knop hieronder om je valuta nu bij te werken naar USD.',
            updateToUSD: 'Bijwerken naar USD',
            updateWorkspaceCurrency: 'Werkruimtevaluta bijwerken',
            workspaceCurrencyNotSupported: 'Werkruimtevaluta wordt niet ondersteund',
            notAllowedToAddBankAccount: 'Je werkruimte is ingesteld op een niet-ondersteunde valuta. Neem contact op met een werkruimtebeheerder die toestemming heeft om deze te wijzigen.',
            yourWorkspace: `Je werkruimte is ingesteld op een niet-ondersteunde valuta. Bekijk de <a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">lijst met ondersteunde valuta's</a>.`,
            chooseAnExisting: 'Kies een bestaande bankrekening om onkosten te betalen of voeg een nieuwe toe.',
            changeBankAccount: 'Bankrekening wijzigen',
            updateCurrencyForExpensifyCardTitle: 'Vraag de Expensify Kaart aan',
            euUkUpdateCurrencyForExpensifyCard:
                'De Expensify Kaart kan worden uitgegeven in USD, GBP en EUR. Werk deze werkruimte bij naar een ondersteunde valuta of gebruik een andere werkruimte.',
        },
        changeOwner: {
            changeOwnerPageTitle: 'Eigenaar overdragen',
            addPaymentCardTitle: 'Voer je betaalkaart in om het eigendom over te dragen',
            addPaymentCardButtonText: 'Voorwaarden accepteren en betaalkaart toevoegen',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>Lees en accepteer de <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">voorwaarden</a> en het <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">privacybeleid</a> om je kaart toe te voegen.</muted-text-micro>`,
            addPaymentCardPciCompliant: 'PCI-DSS-conform',
            addPaymentCardBankLevelEncrypt: 'Encryptie op bankniveau',
            addPaymentCardRedundant: 'Redundante infrastructuur',
            addPaymentCardLearnMore: `<muted-text>Kom meer te weten over onze <a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">beveiliging</a>.</muted-text>`,
            amountOwedTitle: 'Openstaand saldo',
            amountOwedButtonText: 'OK',
            amountOwedText: 'Deze account heeft een openstaand saldo van een vorige maand.\n\nWil je het saldo vereffenen en de facturatie van deze workspace overnemen?',
            ownerOwesAmountTitle: 'Openstaand saldo',
            ownerOwesAmountButtonText: 'Saldo overboeken',
            ownerOwesAmountText: (email: string, amount: string) => `De account die eigenaar is van deze werkruimte (${email}) heeft een openstaand saldo van een vorige maand.

Wil je dit bedrag (${amount}) overnemen om de facturatie voor deze werkruimte op je naam te zetten? Je betaalkaart wordt onmiddellijk belast.`,
            subscriptionTitle: 'Jaarabonnement overnemen',
            subscriptionButtonText: 'Abonnement overzetten',
            subscriptionText: (usersCount: number, finalCount: number) =>
                `Het overnemen van deze workspace voegt het jaarlijkse abonnement van deze workspace samen met je huidige abonnement. Hierdoor wordt je abonnement vergroot met ${usersCount} leden en wordt de nieuwe abonnementsomvang ${finalCount}. Wil je doorgaan?`,
            duplicateSubscriptionTitle: 'Waarschuwing voor dubbele abonnementen',
            duplicateSubscriptionButtonText: 'Doorgaan',
            duplicateSubscriptionText: (
                email: string,
                workspaceName: string,
            ) => `Het lijkt erop dat je mogelijk de facturering voor de werkruimtes van ${email} wilt overnemen, maar om dat te doen, moet je eerst beheerder zijn van al hun werkruimtes.

Klik op ‘Doorgaan’ als je alleen de facturering voor de werkruimte ${workspaceName} wilt overnemen.

Als je de facturering voor hun volledige abonnement wilt overnemen, laat hen je dan eerst als beheerder toevoegen aan al hun werkruimtes voordat je de facturering overneemt.`,
            hasFailedSettlementsTitle: 'Kan eigendom niet overdragen',
            hasFailedSettlementsButtonText: 'Begrepen',
            hasFailedSettlementsText: (email: string) =>
                `Je kunt de facturering niet overnemen omdat ${email} een achterstallige afrekening voor de Expensify Kaart heeft. Vraag hen om contact op te nemen met concierge@expensify.com om het probleem op te lossen. Daarna kun je de facturering voor deze werkruimte overnemen.`,
            failedToClearBalanceTitle: 'Saldo wissen mislukt',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: 'We konden het saldo niet wissen. Probeer het later opnieuw.',
            successTitle: 'Woohoo! Helemaal klaar.',
            successDescription: 'Je bent nu de eigenaar van deze werkruimte.',
            errorTitle: 'Oeps! Niet zo snel...',
            errorDescription: `<muted-text><centered-text>Er is een probleem opgetreden bij het overdragen van het eigendom van deze werkruimte. Probeer het opnieuw of <concierge-link>neem contact op met Concierge</concierge-link> voor hulp.</centered-text></muted-text>`,
            takeOverAllWorkspacesTitle: 'Werkruimtes overnemen',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} is eigenaar van 1 werkruimte waar jij beheerder bent. Wil je die overnemen?`,
                other: (count: number) => `${ownerName} is eigenaar van ${count} werkruimtes waar jij beheerder bent. Wil je ze allemaal overnemen, of alleen deze?`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: 'Ja, overnemen',
                other: (count: number) => `Ja, alle ${count}`,
            }),
            takeOverThisWorkspaceButtonText: 'Nee, alleen deze',
            successAllWorkspacesDescription: () => ({
                one: 'Je bent over een paar minuten de eigenaar van deze werkruimte.',
                other: (count: number) => `Je wordt over een paar minuten de eigenaar van alle ${count} werkruimtes.`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `Als je ze allemaal overneemt, wordt het jaarabonnement van de eigenaar samengevoegd met dat van jou. Hierdoor wordt je abonnement met 1 lid vergroot en wordt je nieuwe abonnementsomvang ${finalCount}.`,
                other: (count: number) =>
                    `Als je ze allemaal overneemt, wordt het jaarabonnement van de eigenaar samengevoegd met dat van jou. Hierdoor wordt je abonnement met ${count} leden vergroot en wordt je nieuwe abonnementsomvang ${finalCount}.`,
            }),
        },
        exportAgainModal: {
            title: 'Voorzichtig!',
            description: ({
                reportName,
                connectionName,
                connectionNameFriendly,
            }) => `De volgende rapporten zijn al geëxporteerd naar ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}. Weet je zeker dat je ze opnieuw wilt exporteren?

${reportName}`,
            confirmText: 'Ja, opnieuw exporteren',
            cancelText: 'Annuleren',
        },
        exportDifferentCompaniesModal: {
            title: 'Voorzichtig!',
            description: (connectionName: ConnectionName, connectionNameFriendly?: string) =>
                `De geselecteerde rapporten zijn gekoppeld aan verschillende ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}-bedrijven, waardoor ze niet samen kunnen worden geëxporteerd. Selecteer rapporten die aan hetzelfde bedrijf zijn gekoppeld en probeer het opnieuw.`,
            confirmText: 'Begrepen',
        },
        exportPartialModal: {
            title: (exportableCount: number, selectedCount: number, integration: ConnectionName, connectionNameFriendly?: string) =>
                `Wil je ${exportableCount}/${selectedCount} rapporten exporteren naar ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]}?`,
            description: (integration: ConnectionName, hasReportsOnOtherIntegrations: boolean, hasIneligibleReports: boolean, connectionNameFriendly?: string) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`Alleen rapporten die zijn gekoppeld aan ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} worden geëxporteerd.`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`Alleen rapporten die in aanmerking komen om te exporteren, worden geëxporteerd.`);
                }
                return `${reasons.join('\n\n')}\n\nDe volgende rapporten worden geëxporteerd:`;
            },
            confirmText: () => ({
                one: `1 rapport exporteren`,
                other: (count: number) => `${count} rapporten exporteren`,
            }),
            cancelText: 'Annuleren',
        },
        upgrade: {
            reportFields: {
                title: 'Rapportvelden',
                description: `Rapportvelden laten je kopniveaugegevens opgeven, anders dan labels die betrekking hebben op uitgaven op afzonderlijke regels. Deze gegevens kunnen specifieke projectnamen, informatie over zakenreizen, locaties en meer omvatten.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Rapportvelden zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            invoiceFields: {
                title: 'Factuurvelden',
                description: `Met factuurvelden kun je extra gegevens op factuurniveau toevoegen aan facturen.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Factuurvelden zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + NetSuite-integratie. Krijg diepgaande realtime financiële inzichten met ondersteuning voor native en aangepaste segmenten, inclusief project- en klanttoewijzing.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze NetSuite-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + Sage Intacct-integratie. Krijg diepgaande, realtime financiële inzichten met door de gebruiker gedefinieerde dimensies, evenals kosten­codering per afdeling, klasse, locatie, klant en project (taak).`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze Sage Intacct-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + QuickBooks Desktop-integratie. Bereik maximale efficiëntie met een realtime tweerichtingsverbinding en uitgavencodering op basis van klasse, item, klant en project.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze QuickBooks Desktop-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `Koppel Intuit Enterprise Suite aan Expensify om je boekhoudgegevens automatisch te synchroniseren en handmatige invoer te verminderen.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Onze Intuit Enterprise Suite-integratie is alleen beschikbaar met het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actief lid per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + Certinia-integratie. Stem uitgavendimensies en belastingsynchronisatie af op je Certinia-configuratie voor helderder financieel inzicht.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze Certinia-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + Rillet-integratie. Stem uitgavendimensies en belastingsynchronisatie af op je Rillet-configuratie voor helderder financieel inzicht.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze Rillet-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + DualEntry-integratie. Stem uitgavendimensies en belastingsynchronisatie af op je DualEntry-configuratie voor helderder financieel inzicht.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze DualEntry-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + Campfire-integratie. Stem uitgavendimensies en belastingsynchronisatie af op je Campfire-configuratie voor helderder financieel inzicht.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze Campfire-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + Digits-integratie. Stem uitgavendimensies af op je Digits-configuratie voor helderder financieel inzicht.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze Digits-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `Profiteer van automatische synchronisatie en verminder handmatige invoer met de Expensify + Dynamics 365 Business Central-integratie. Stem uitgavendimensies en belastingsynchronisatie af op je Dynamics 365 Business Central-configuratie voor helderder financieel inzicht.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onze Dynamics 365 Business Central-integratie is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: 'Geavanceerde goedkeuringen',
                description: `Als je extra lagen van goedkeuring wilt toevoegen – of gewoon zeker wilt weten dat de hoogste uitgaven een extra controle krijgen – dan ben je bij ons aan het juiste adres. Geavanceerde goedkeuringen helpen je om op elk niveau de juiste controles in te bouwen, zodat je de uitgaven van je team onder controle houdt.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Geavanceerde goedkeuringen zijn alleen beschikbaar in het Control-abonnement, dat begint bij <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            categories: {
                title: 'Categorieën',
                description: 'Met categorieën kun je uitgaven bijhouden en organiseren. Gebruik onze standaardcategorieën of voeg je eigen categorieën toe.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Categorieën zijn beschikbaar met het Collect-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            glCodes: {
                title: 'Grootboekcodes',
                description: `Voeg GL-codes toe aan je categorieën en labels voor eenvoudige export van uitgaven naar je boekhoud- en salarisadministratiesystemen.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>GL-codes zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: 'GL- en payrollcodes',
                description: `Voeg grootboek- en loonadministratiecodes toe aan je categorieën voor het eenvoudig exporteren van onkosten naar je boekhoud- en loonadministratiesystemen.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>GL- en loonlijstcodes zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            taxCodes: {
                title: 'Belastingcodes',
                description: `Voeg belastingcodes toe aan je belastingen voor eenvoudige export van onkosten naar je boekhoud- en loonadministratiesystemen.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Belastingcodes zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            companyCards: {
                title: 'Onbeperkt aantal bedrijfskaarten',
                description: `Meer kaartfeeds nodig? Ontgrendel onbeperkte bedrijfskaarten om transacties van alle grote kaartuitgevers te synchroniseren.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Dit is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            rules: {
                title: 'Regels',
                description: `Regels worden op de achtergrond uitgevoerd en houden je uitgaven onder controle, zodat jij je niet druk hoeft te maken om de kleine dingen.

Vereis onkostendetails zoals bonnen en beschrijvingen, stel limieten en standaardwaarden in, en automatiseer goedkeuringen en betalingen – allemaal op één plek.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Regels zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Onbeperkte toegang tot regels is alleen beschikbaar met het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actief lid per maand.`}</muted-text>`,
            },
            perDiem: {
                title: 'Dagvergoeding',
                description:
                    'Per diem is een geweldige manier om je dagelijkse kosten compliant en voorspelbaar te houden wanneer je medewerkers op reis zijn. Profiteer van functies zoals aangepaste tarieven, standaardcategorieën en meer gedetailleerde informatie, zoals bestemmingen en subtarieven.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Dagvergoedingen zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            travel: {
                title: 'Reizen',
                description: 'Expensify Travel is een nieuw platform voor het boeken en beheren van zakelijke reizen, waarmee leden accommodaties, vluchten, vervoer en meer kunnen boeken.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Reizen is beschikbaar met het Collect-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            reports: {
                title: 'Rapporten',
                description: 'Met rapporten kun je uitgaven groeperen voor eenvoudigere opvolging en organisatie.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Rapporten zijn beschikbaar met het Collect-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            multiLevelTags: {
                title: 'Tags op meerdere niveaus',
                description:
                    'Met tags met meerdere niveaus kun je uitgaven nauwkeuriger bijhouden. Wijs meerdere tags toe aan elke regel, zoals afdeling, klant of kostenplaats, om de volledige context van elke uitgave vast te leggen. Dit maakt meer gedetailleerde rapportage, goedkeuringsworkflows en boekhoudexporten mogelijk.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Labels met meerdere niveaus zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            distanceRates: {
                title: 'Kilometertarieven',
                description: 'Maak en beheer je eigen tarieven, houd afstanden bij in mijlen of kilometers en stel standaardcategorieën in voor afstandskosten.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Afstandstarieven zijn beschikbaar in het Collect-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: 'Meerdere goedkeuringsniveaus',
                description:
                    'Meerdere goedkeuringsniveaus is een workflowtool voor bedrijven die meer dan één persoon nodig hebben om een rapport goed te keuren voordat het kan worden vergoed.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Meerdere goedkeuringsniveaus zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            pricing: {
                perActiveMember: 'per actieve deelnemer per maand.',
                perMember: 'per lid per maand.',
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">Lees meer</a> over onze abonnementen en prijzen.</muted-text>`,
            upgradeToUnlock: 'Deze functie ontgrendelen',
            completed: {
                headline: `Je hebt je workspace geüpgraded!`,
                successMessage: (policyName: string, planName: string, subscriptionLink: string) =>
                    `<centered-text>Je hebt ${policyName} succesvol geüpgraded naar het ${planName}-abonnement! <a href="${subscriptionLink}">Bekijk je abonnement</a> voor meer details.</centered-text>`,
                categorizeMessage: `Je bent succesvol overgestapt naar het Collect-abonnement. Nu kun je je uitgaven categoriseren!`,
                travelMessage: `Je bent succesvol geüpgraded naar het Collect-abonnement. Je kunt nu beginnen met het boeken en beheren van reizen!`,
                distanceRateMessage: `Je bent succesvol geüpgraded naar het Collect-abonnement. Nu kun je het kilometertarief wijzigen!`,
                gotIt: 'Begrepen, dank je',
                createdWorkspace: `Je hebt een workspace gemaakt!`,
            },
            commonFeatures: {
                title: 'Upgrade naar het Control-abonnement',
                collect: {
                    title: 'Upgrade naar het Collect-abonnement',
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Het Collect-abonnement begint bij <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`} <a href="${learnMoreMethodsRoute}">Meer informatie</a> over onze abonnementen en prijzen.</muted-text>`,
                    note: 'Ontgrendel essentiële functies voor je bedrijf, waaronder:',
                },
                note: 'Ontgrendel onze krachtigste functies, waaronder:',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Het Control-abonnement begint bij <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`} <a href="${learnMoreMethodsRoute}">Meer informatie</a> over onze abonnementen en prijzen.</muted-text>`,
                    benefit1: 'Geavanceerde boekhoudkoppelingen (NetSuite, Sage Intacct en meer)',
                    benefit2: 'Slimme uitgaveregels',
                    benefit3: 'Meerlagige goedkeuringsworkflows',
                    benefit4: 'Verbeterde beveiligingsinstellingen',
                    toUpgrade: 'Klik om te upgraden',
                    selectWorkspace: 'selecteer een werkruimte en wijzig het type abonnement in',
                },
                upgradeWorkspaceWarning: `Kan werkruimte niet upgraden`,
                createWorkspaceWarning: `Kan werkruimte niet aanmaken`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt: 'Je bedrijf heeft het aanmaken van werkruimtes beperkt. Neem contact op met een admin voor hulp.',
            },
            hr: {
                title: 'HR-integraties',
                description:
                    'Koppel je HR-provider om automatisch werknemers te synchroniseren en goedkeuringsworkflows te beheren. Houd je teamoverzicht en rapportagestructuur up-to-date zonder handmatig werk.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>HR-integraties zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actief lid per maand.`}</muted-text>`,
            },
            approvalSubmit: {
                title: 'Goedkeuringen',
                description: 'Configureer centraal naar wie alle leden indienen door goedkeuringen in te schakelen.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Goedkeuringen zijn beschikbaar in de Collect- en Control-abonnementen, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: 'Rapporten goedkeuren',
                description:
                    'Beoordeel, keur goed en bewaak alle uitgaven op één plek. Goedkeuringsworkflows helpen je kosten te beheersen, bedrijfsbeleid te handhaven en je medewerkers sneller terug te betalen.',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>Goedkeuringsworkflows zijn alleen beschikbaar in het Collect-abonnement, vanaf <strong>${formattedPrice}</strong> per actieve deelnemer per maand.</muted-text>`,
            },
            companyCardSubmit: {
                title: 'Bedrijfskaarten',
                description: `Neem je eigen bedrijfskaart mee naar Expensify voor automatische import, automatische categorisatie, ondersteuning voor aangepaste regels en geïntegreerde afstemming.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Bedrijfskaartimport is beschikbaar in de Collect- en Control-abonnementen, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Expensify Travel',
                description: 'Boek wereldwijd voordelige vluchten, hotels, auto’s en treinen vanuit Expensify, met duty-of-carerapportage en geïntegreerd onkostbeheer.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Expensify Travel is beschikbaar in de Collect- en Control-abonnementen, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            roles: {
                title: 'Rollen',
                description: 'Wijs verschillende rollen toe aan verschillende leden om de zichtbaarheid en controle naar behoefte te verhogen of te verlagen.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Rollen zijn beschikbaar in de Collect- en Control-abonnementen, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            payments: {
                title: 'Betalingen',
                description: 'Vergoed medewerkers rechtstreeks vanaf je zakelijke bankrekening.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Betalingen zijn beschikbaar in de abonnementen Collect en Control, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            accounting: {
                title: 'Boekhouding',
                description:
                    'Synchroniseer categorieën, labels, belastingtarieven en meer van je boekhoudsysteem naar Expensify, en exporteer onkostendeclaraties en kaarttransacties – zonder typwerk (of tikfouten)!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Boekhouding is beschikbaar in de Collect- en Control-abonnementen, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Expensify Card',
                description:
                    'Geef bedrijfskaarten (inclusief virtuele kaarten) direct uit vanaf je eigen bankrekening voor realtime controle over uitgaven met een onbreekbare koppeling en tot 2% cashback!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>De Expensify Card is beschikbaar bij de Collect- en Control-abonnementen, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
                upgradeButton: 'Upgrade en inschakelen',
            },
            invoicing: {
                title: 'Facturatie',
                description: 'Maak, verstuur en volg professionele facturen, allemaal in Expensify. Laat je sneller betalen met geïntegreerde betalingen en realtime inzicht.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Facturatie is beschikbaar in de Collect- en Control-abonnementen, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            controlPolicyRoles: {
                title: 'Beleidsrollen controleren',
                description: 'Geef leden specifieke toegang door rollen zoals Auditor of Kaartbeheerder toe te wijzen.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Gespecialiseerde werkruimterollen zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actief lid per maand.`}</muted-text>`,
            },
            unlockFeatures: 'Ontgrendel deze functies!',
            publicReceiptVisibility: {
                title: 'Openbare bonzichtbaarheid',
                description: 'Als je je bonlinks toegankelijk wilt maken voor iedereen, zoals een klant of externe boekhouder, dan is deze functie iets voor jou.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Publieke bonzichtbaarheid is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: 'Overheidspercentages automatisch bijwerken',
                description: 'Als je wilt dat Expensify je kilometertarieven automatisch bijwerkt zodra je overheid nieuwe richtlijnen publiceert, dan is deze functie iets voor jou.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Automatisch bijwerken van overheidspercentages is alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actief lid per maand.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: 'Meerdere goedkeuringsniveaus',
                description:
                    'Meerdere goedkeuringsniveaus is een workflowhulpmiddel voor bedrijven die meer dan één persoon nodig hebben om een rapport goed te keuren voordat het kan worden vergoed.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Meerdere goedkeuringsniveaus zijn alleen beschikbaar in het Control-abonnement, vanaf <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per lid per maand.` : `per actieve deelnemer per maand.`}</muted-text>`,
            },
        },
        downgrade: {
            commonFeatures: {
                title: 'Downgraden naar Collect',
                note: 'Je verliest toegang tot de volgende functies',
                benefits: {
                    confirm: 'Je moet het “Plan type” van elke workspace wijzigen naar “Collect” om het Collect-tarief veilig te stellen.',
                    benefit1: 'NetSuite, Sage Intacct, QuickBooks Desktop, Oracle, Microsoft Dynamics, Certinia',
                    benefit2: 'Gusto, TriNet, Workday',
                    benefit3: 'SSO/SAML',
                    benefit4: 'Slimme onkostregels, dagvergoedingen, goedkeuring op meerdere niveaus, aangepaste rapportage en budgettering',
                    headsUp: 'Let op!',
                    multiWorkspaceNote: 'Je moet al je werkruimtes downgraden vóór je eerste maandelijkse betaling om een abonnement tegen het Collect-tarief te starten. Klik',
                    selectStep: '> selecteer elke werkruimte > wijzig het abonnementstype naar',
                    benefit1Label: 'ERP-integraties',
                    benefit2Label: 'HR-integraties',
                    benefit3Label: 'Beveiliging',
                    benefit4Label: 'Geavanceerd',
                    important: 'BELANGRIJK:',
                },
                noteAndMore: 'en meer:',
            },
            completed: {
                headline: 'Je werkruimte is gedowngraded',
                description: 'Je hebt andere werkruimtes op het Control-abonnement. Om tegen het Collect-tarief gefactureerd te worden, moet je alle werkruimtes downgraden.',
                gotIt: 'Begrepen, dank je',
            },
        },
        payAndDowngrade: {
            title: 'Betalen en downgraden',
            payAndCloseAccount: 'Betalen en account sluiten',
            headline: 'Uw laatste betaling',
            description1: (formattedAmount: string) => `Je laatste factuur voor dit abonnement bedraagt <strong>${formattedAmount}</strong>`,
            description2: (date: string) => `Bekijk hieronder je uitsplitsing voor ${date}:`,
            subscription:
                'Let op! Met deze actie beëindig je je Expensify-abonnement, verwijder je deze workspace en verwijder je alle workspaceleden. Als je deze workspace wilt behouden en alleen jezelf wilt verwijderen, laat dan eerst een andere beheerder de facturatie overnemen.',
            genericFailureMessage: 'Er is een fout opgetreden bij het betalen van je rekening. Probeer het opnieuw.',
        },
        restrictedAction: {
            restricted: 'Beperkt',
            actionsAreCurrentlyRestricted: (workspaceName: string) => `Acties in de ${workspaceName}-werkruimte zijn momenteel beperkt`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName: string) =>
                `De eigenaar van de workspace, ${workspaceOwnerName}, moet de betaalkaart in het dossier toevoegen of bijwerken om nieuwe workspace-activiteit te ontgrendelen.`,
            youWillNeedToAddOrUpdatePaymentCard: 'Je moet de opgeslagen betaalkaart toevoegen of bijwerken om nieuwe werkruimte-activiteiten te ontgrendelen.',
            addPaymentCardToUnlock: 'Voeg een betaalkaart toe om te ontgrendelen!',
            addPaymentCardToContinueUsingWorkspace: 'Voeg een betaalkaart toe om deze werkruimte te blijven gebruiken',
            pleaseReachOutToYourWorkspaceAdmin: 'Neem bij vragen contact op met de beheerder van je werkruimte.',
            chatWithYourAdmin: 'Chat met je beheerder',
            chatInAdmins: 'Chatten in #admins',
            addPaymentCard: 'Betaalkaart toevoegen',
            goToSubscription: 'Ga naar abonnement',
        },
        rules: {
            individualExpenseRules: {
                title: 'Declaraties',
                subtitle: (categoriesPageLink: string, tagsPageLink: string) =>
                    `<muted-text>Stel bestedingslimieten en standaardinstellingen in voor afzonderlijke uitgaven. Je kunt ook regels maken voor <a href="${categoriesPageLink}">categorieën</a> en <a href="${tagsPageLink}">tags</a>.</muted-text>`,
                receiptRequiredAmount: 'Vereist bonbedrag',
                receiptRequiredAmountDescription: 'Bonnen vereisen wanneer de uitgave dit bedrag overschrijdt, tenzij overschreven door een categoriewaarde.',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `Bedrag mag niet hoger zijn dan het vereiste bedrag van de gespecificeerde bon (${amount})`,
                itemizedReceiptRequiredAmount: 'Bedrag waarvoor een gespecificeerde bon vereist is',
                itemizedReceiptRequiredAmountDescription:
                    'Gespecificeerde bonnen vereisen wanneer de uitgaven dit bedrag overschrijden, tenzij dit wordt overschreven door een categorienorm.',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `Bedrag mag niet lager zijn dan het bedrag dat vereist is voor reguliere bonnetjes (${amount})`,
                maxExpenseAmount: 'Maximaal onkostbedrag',
                maxExpenseAmountDescription: 'Markeer uitgaven die dit bedrag overschrijden, tenzij dit wordt overschreven door een categoriewaarde.',
                maxAge: 'Max. leeftijd',
                maxExpenseAge: 'Maximale onkostendatum',
                maxExpenseAgeDescription: 'Markeer uitgaven ouder dan een specifiek aantal dagen.',
                maxExpenseAgeDays: () => ({
                    one: '1 dag',
                    other: (count: number) => `${count} dagen`,
                }),
                cashExpenseDefault: 'Standaard contante uitgave',
                cashExpenseDefaultDescription:
                    'Kies hoe contante uitgaven moeten worden aangemaakt. Een uitgave wordt beschouwd als een contante uitgave als het geen geïmporteerde bedrijfskaarttransactie is. Dit omvat handmatig aangemaakte uitgaven, bonnetjes, dagvergoedingen, afstands- en tijdgerelateerde uitgaven.',
                reimbursableDefault: 'Vergoedbaar',
                reimbursableDefaultDescription: 'Declaraties worden meestal vergoed aan werknemers',
                nonReimbursableDefault: 'Niet-vergoedbaar',
                nonReimbursableDefaultDescription: 'Onkosten worden af en toe terugbetaald aan werknemers',
                alwaysReimbursable: 'Altijd vergoedbaar',
                alwaysReimbursableDescription: 'Onkosten worden altijd terugbetaald aan medewerkers',
                alwaysNonReimbursable: 'Altijd niet-declarabel',
                alwaysNonReimbursableDescription: 'Onkosten worden nooit aan medewerkers terugbetaald',
                billableDefaultDescription: 'Kies of contante en creditcarduitgaven standaard factureerbaar moeten zijn.',
                billable: 'Factureerbaar',
                billableDescription: 'Uitgaven worden meestal doorbelast aan klanten',
                nonBillable: 'Niet-factureerbaar',
                nonBillableDescription: 'Uitgaven worden af en toe opnieuw aan klanten gefactureerd',
                eReceipts: 'eReceipts',
                eReceiptsHint: `eReceipts worden automatisch aangemaakt [voor de meeste USD-credittransacties](${CONST.DEEP_DIVE_ERECEIPTS}).`,
                attendeeTracking: 'Deelnemersregistratie',
                attendeeTrackingHint: 'Houd de kosten per persoon bij voor elke uitgave.',
                prohibitedDefaultDescription: 'Markeer bonnen met deze regels voor handmatige controle.',
                prohibitedExpenses: 'Verboden uitgaven',
                alcohol: 'Alcohol',
                hotelIncidentals: 'Hotelnevenkosten',
                gambling: 'Gokken',
                tobacco: 'Tabak',
                adultEntertainment: 'Volwassenenentertainment',
                giftCard: 'Cadeaukaartaankopen',
                handwrittenReceipt: 'Handgeschreven bonnen',
                requireCompanyCard: 'Verplicht bedrijfskaarten voor alle aankopen',
                requireCompanyCardDescription: 'Markeer alle contante uitgaven, inclusief kilometer- en dagvergoedingen.',
                requireCompanyCardDisabledTooltip: 'Schakel Bedrijfskaarten in (onder Meer functies) om te ontgrendelen.',
                publicReceiptVisibility: 'Openbare bonzichtbaarheid',
                publicReceiptVisibilityHintEnabled: 'Bonnetjes zijn zichtbaar voor iedereen met de URL. Toegang tot het rapport met het bonnetje is niet vereist.',
                publicReceiptVisibilityHintDisabled: 'Bonnetjes zijn alleen zichtbaar voor Expensify-leden met toegang tot het rapport dat het bonnetje bevat.',
                enableTagsToUnlockTitle: 'Tags inschakelen?',
                enableTagsToUnlockPrompt: 'Schakel Labels in (onder Meer functies) om te ontgrendelen.',
                enableCategoriesToUnlockTitle: 'Categorieën inschakelen?',
                enableCategoriesToUnlockPrompt: 'Schakel Categorieën (onder Meer functies) in om te ontgrendelen.',
                enableCategoriesAndRequirePrompt: 'Weet je zeker dat je categorieën wilt inschakelen en ze verplicht wilt maken voor alle uitgaven?',
                enableTagsPrompt: 'Weet je zeker dat je labels wilt inschakelen? Je kunt ze verplicht maken voor alle uitgaven zodra je minstens één label hebt.',
                noTagsToRequirePrompt: 'Je hebt nog geen tags. Maak alsjeblieft een tag aan.',
                noCategoriesToRequirePrompt: 'Je hebt nog geen categorieën. Maak een categorie aan.',
            },
            expenseReportRules: {
                title: 'Geavanceerd',
                subtitle: 'Automatiseer de naleving, goedkeuring en betaling van onkostendeclaraties.',
                preventSelfApprovalsTitle: 'Zelfgoedkeuring voorkomen',
                preventSelfApprovalsSubtitle: 'Voorkom dat werkruimteleden hun eigen onkostendeclaraties goedkeuren.',
                autoApproveCompliantReportsTitle: 'Rapporten die voldoen automatisch goedkeuren',
                autoApproveCompliantReportsSubtitle: 'Configureren welke onkostendeclaraties in aanmerking komen voor automatische goedkeuring.',
                autoApproveReportsUnderTitle: 'Rapporten automatisch goedkeuren als alle onkosten onder',
                autoApproveReportsUnderDescription: 'Volledig conforme onkostendeclaraties waarvan alle onkosten onder dit bedrag liggen, worden automatisch goedgekeurd.',
                randomReportAuditTitle: 'Willekeurige rapportcontrole',
                randomReportAuditDescription: 'Vereisen dat sommige rapporten handmatig worden goedgekeurd, zelfs als ze in aanmerking komen voor automatische goedkeuring.',
                autoPayApprovedReportsTitle: 'Automatisch betalen van goedgekeurde rapporten',
                autoPayApprovedReportsSubtitle: 'Configureren welke onkostendeclaraties in aanmerking komen voor automatische betaling.',
                autoPayApprovedReportsLockedSubtitle: 'Ga naar Meer functies en schakel Workflows in, voeg vervolgens Betalingen toe om deze functie te ontgrendelen.',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink: string) =>
                    `Automatisch betalen is alleen beschikbaar met het Control-abonnement. [Upgrade](${upgradeLink}) om deze functie te ontgrendelen.`,
                autoPayReportsUnderTitle: 'Automatisch rapporten betalen onder',
                autoPayReportsUnderDescription: 'Volledig conforme onkostendeclaraties onder dit bedrag worden automatisch betaald.',
                autoPayCrossBorderFeesDisclosure:
                    'Internationale betalingen gebruiken de middenkoers op het moment van betaling. Op alle internationale betalingen geldt een variabele vergoeding van 1%, behalve voor de volgende valuta: CRC (1,32%), KES (1,01%), MAD (1,60%), NPR (1,05%), UGX (1,47%), UYU (1,12%).\n\nExacte koersen en kosten kunnen niet vooraf worden bekeken wanneer een rapport automatisch wordt betaald. Een volledig gespecificeerd overzicht (inclusief de exacte wisselkoers, kosten en het uiteindelijke bedrag) is direct na betaling beschikbaar in het rapport.',
                unlockFeatureEnableWorkflowsSubtitle: (featureName: string) => `Voeg ${featureName} toe om deze functie te ontgrendelen.`,
                enableFeatureSubtitle: (featureName: string, moreFeaturesLink?: string) =>
                    `Ga naar [meer functies](${moreFeaturesLink}) en schakel ${featureName} in om deze functie te ontgrendelen.`,
                preventPayoutNonReimbursableReportsTitle: 'Voorkom dat niet-declarabele rapporten als betaald worden gemarkeerd',
                preventPayoutNonReimbursableReportsSubtitle: 'Sta beheerders niet toe om niet-vergoedbare rapporten als betaald te markeren.',
                preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle: (paymentsLink: string) =>
                    `Schakel [betalingen](${paymentsLink}) in om deze functie te gebruiken. Zolang betalingen zijn uitgeschakeld, kun je rapporten niet als betaald markeren.`,
            },
            agentsPromoBanner: {
                title: 'Zie je de regel die je nodig hebt niet? Voeg een agent toe',
                subtitle: 'Voeg complexe regels toe en verminder handmatige goedkeuringen met aangepaste agents.',
                cta: 'Probeer het uit',
            },
            quickbooksOnlineRulesImport: {
                title: 'Regels uit QuickBooks Online importeren',
                instructionsTitle: 'Exporteer je regels uit QuickBooks Online',
                instructionsSteps:
                    '<ol><li>Ga in QuickBooks Online naar Boekhouding > Regels.</li><li>Selecteer de pijl naast Nieuwe regel en selecteer vervolgens Regels exporteren.</li><li>Sla het bestand op en upload het dan hier.</li></ol>',
                bankAccountNote: 'Een QuickBooks Online-regel voor één bankrekening is van toepassing op elke uitgave in deze workspace.',
                invalidFile: 'Dit bestand is geen QuickBooks Online-regels export. Exporteer je regels vanuit QuickBooks Online en upload daarna dat bestand.',
                rulesFound: ({count}: {count: number}) => ({
                    one: 'We hebben 1 regel in je bestand gevonden.',
                    other: `We hebben ${count} regels in je bestand gevonden.`,
                }),
                rulesToImport: ({count}: {count: number}) => ({
                    one: '1 regel wordt geïmporteerd',
                    other: `${count} regels worden geïmporteerd`,
                }),
                rulesWillOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 regel overschrijft een bestaande regel erboven',
                    other: `${count} regels overschrijven bestaande regels erboven`,
                }),
                rulesNotImportable: ({count}: {count: number}) => ({
                    one: '1 regel kan niet worden geïmporteerd',
                    other: `${count} regels kunnen niet worden geïmporteerd`,
                }),
                rulesAlreadyInWorkspace: ({count}: {count: number}) => ({
                    one: '1 regel bestaat al',
                    other: `Er bestaan al ${count} regels`,
                }),
                fieldMappingTitle: 'Hoe velden worden gekoppeld',
                payee: 'Begunstigde',
                memo: 'Memo',
                class: 'Klasse',
                customer: 'Klant',
                location: 'Locatie',
                tagListTag: ({tagListName}: {tagListName: string}) => `${tagListName}-label`,
                rulesImported: ({count}: {count: number}) => ({
                    one: '1 regel geïmporteerd.',
                    other: `${count} regels geïmporteerd.`,
                }),
                rulesSkipped: ({count}: {count: number}) => ({
                    one: '1 regel overgeslagen. Expensify-regels ondersteunen de bijbehorende voorwaarden of acties niet.',
                    other: `${count} regels overgeslagen. Expensify-regels ondersteunen hun voorwaarden of acties niet.`,
                }),
                rulesSkippedForReportFields: ({count}: {count: number}) => ({
                    one: '1 regel overgeslagen. Deze stelt alleen waarden in die rapportvelden zijn in deze workspace.',
                    other: `${count} regels overgeslagen. Ze stellen alleen waarden in die rapportvelden zijn in deze workspace.`,
                }),
                rulesImportedWithoutSomeSettings: ({count}: {count: number}) => ({
                    one: '1 regel geïmporteerd, maar niet alle instellingen zijn meegenomen.',
                    other: `${count} regels geïmporteerd zonder enkele instellingen.`,
                }),
                rulesOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 regel overschrijft een bestaande regel die er in QuickBooks Online boven staat. Verwijder de geïmporteerde regels en importeer opnieuw om hun volgorde te behouden.',
                    other: `${count} regels overschrijven bestaande regels die er in QuickBooks Online boven staan. Verwijder de geïmporteerde regels en importeer opnieuw om hun volgorde te behouden.`,
                }),
                rulesAlreadyExist: ({count}: {count: number}) => ({
                    one: 'Er bestaat al 1 regel.',
                    other: `Er bestaan al ${count} regels.`,
                }),
                classNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Klasse niet ingesteld bij 1 regel. Klassen zijn rapportvelden in deze workspace.',
                    other: `Klasse niet ingesteld bij ${count} regels. Klassen zijn rapportvelden in deze workspace.`,
                }),
                customerNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Klant niet ingesteld bij 1 regel. Klanten zijn rapportvelden in deze workspace.',
                    other: `Klant niet ingesteld bij ${count} regels. Klanten zijn rapportvelden in deze workspace.`,
                }),
                locationNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Locatie niet ingesteld bij 1 regel. Locaties zijn rapportvelden in deze workspace.',
                    other: `Locatie niet ingesteld bij ${count} regels. Locaties zijn rapportvelden in deze workspace.`,
                }),
            },
            merchantRules: {
                title: 'Handelaar',
                subtitle: 'Stel de leveranciersregels in zodat onkosten correct gecodeerd binnenkomen en er minder nabewerking nodig is.',
                addRule: 'Merchantregel toevoegen',
                addRuleTitle: 'Regel toevoegen',
                editRuleTitle: 'Regel bewerken',
                importRulesTitle: 'Handelaarregels importeren',
                importRulesSupportingText: 'Koppel elke kolom in je spreadsheet aan een veld van een handelaarregel. Als alles er goed uitziet, klik hieronder om je regels te importeren.',
                importColumnMerchantIs: 'Handelaar is',
                importColumnMerchantContains: 'Handelaar bevat',
                importColumnUpdatedMerchant: 'Bijgewerkte handelaar',
                importColumnUpdatedCategory: 'Bijgewerkte categorie',
                importColumnUpdatedTag: 'Bijgewerkte tag',
                importColumnUpdatedDescription: 'Bijgewerkte omschrijving',
                importColumnUpdatedVendor: 'Leverancier bijgewerkt',
                expensesWith: 'Voor declaraties met:',
                expensesExactlyMatching: 'Voor onkosten die exact overeenkomen met:',
                applyUpdates: 'Pas deze updates toe:',
                saveRule: 'Regel opslaan',
                previewMatches: 'Voorbeelden van overeenkomsten bekijken',
                previewMatchesDescription: 'Bekijk hoe deze regel op je uitgaven wordt toegepast',
                preview: 'Voorbeeld',
                confirmError: 'Voer handelaar in en pas minstens één wijziging toe',
                confirmErrorMerchant: 'Voer handelaar in',
                confirmErrorUpdate: 'Pas ten minste één wijziging toe',
                previewMatchesEmptyStateTitle: 'Niets om weer te geven',
                previewMatchesEmptyStateSubtitle: 'Geen niet-ingediende uitgaven komen overeen met deze regel.',
                deleteRule: 'Regel verwijderen',
                deleteRuleConfirmation: 'Weet je zeker dat je deze regel wilt verwijderen?',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `Als handelaar ${isExactMatch ? 'komt exact overeen' : 'bevat'} „${merchantName}”`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `Naam wijzigen van handelaar in „${merchantName}”`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `Werk ${fieldName} bij naar "${fieldValue}"`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `Markeren als "${reimbursable ? 'vergoedbaar' : 'niet-vergoedbaar'}"`,
                ruleSummarySubtitleBillable: (billable: boolean) => `Markeren als "${billable ? 'factureerbaar' : 'niet-factureerbaar'}"`,
                matchType: 'Overeenkomsttype',
                matchTypeContains: 'Bevat',
                matchTypeExact: 'Komt exact overeen',
                duplicateRuleTitle: 'Vergelijkbare regel bestaat al',
                duplicateRulePrompt: (conditionName: string) => `Je bestaande regel voor '${conditionName}' krijgt voorrang op deze regel. Toch opslaan?`,
                saveAnyway: 'Toch opslaan',
                applyToExistingUnsubmittedExpenses: 'Toepassen op bestaande niet-ingediende uitgaven',
                findRule: 'Zoek handelsregel',
                expenseDefaultsTitle: 'Standaardinstellingen voor uitgaven',
                expenseDefaultsSubtitle: 'Velden bijwerken zonder dat de indiener iets hoeft te doen',
                ifAnyExpenseMatches: 'Als een uitgave overeenkomt:',
                thenApplyFollowingDefaults: 'Pas vervolgens de volgende standaardinstellingen toe:',
                vendorUnavailable: 'Leverancier niet beschikbaar',
                confirmErrorCategory: 'Selecteer een categorie',
                confirmErrorCondition: 'Voeg minstens één voorwaarde toe',
                confirmErrorConditionAndDefault: 'Voeg minstens één voorwaarde toe en pas minstens één standaardinstelling toe',
                createRuleFromExpenseAction: 'Maak een regel',
                createRuleFromExpensePrompt: 'om je wijzigingen toe te passen op alle onkosten die aan je criteria voldoen.',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: 'Luchtvaartmaatschappijen',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: 'Alcohol en bars',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon en boekhandels',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: 'Auto-industrie',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: 'Autoverhuur',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: 'Uit eten',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: 'Brandstof en gas',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: 'Overheid en non-profitorganisaties',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: 'Boodschappen',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: 'Sportscholen en fitness',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: 'Gezondheidszorg',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: 'Hotels',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: 'Internet en telefoon',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: 'Kantoorbenodigdheden',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: 'Parkeren en tol',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: 'Professionele diensten',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: 'Detailhandel',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: 'Verzending en bezorging',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: 'Software',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: 'Openbaar vervoer en ritdiensten',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: 'Reisbureaus',
                },
                dateMatchTypeOn: 'Aan',
                dateMatchTypeBefore: 'Vooraf',
                dateMatchTypeAfter: 'Na',
                hasOrDoesNotHave: 'Heeft/Heeft niet',
                amountMatchTypeEqualTo: 'Gelijk aan',
                amountMatchTypeGreaterThan: 'Groter dan',
                amountMatchTypeLessThan: 'Minder dan',
                cardClearsAmountTitle: 'Standaardbedrag verwijderen?',
                cardClearsAmountPrompt: 'Kaartuitgaven hebben al een bedrag. Als je een kaart kiest, wordt het standaardbedrag uit deze regel verwijderd.',
                removeAmount: 'Bedrag verwijderen',
                amountClearsCardTitle: 'Kaartvoorwaarde verwijderen?',
                amountClearsCardPrompt: 'Kaartuitgaven hebben al een bedrag. Als je een bedrag instelt, wordt de kaartvoorwaarde uit deze regel verwijderd.',
                removeCard: 'Kaart verwijderen',
                savingClearsAmountPrompt: 'Kaartuitgaven hebben al een bedrag. Als je deze regel opslaat, wordt de standaard voor het bedrag hiervan verwijderd.',
            },
            categoryRules: {
                title: 'Categorisatieregels',
                approver: 'Fiatteur',
                requireDescription: 'Beschrijving vereist',
                requireFields: 'Vereiste velden',
                requiredFieldsTitle: 'Vereiste velden',
                requiredFieldsDescription: (categoryName: string) => `Dit is van toepassing op alle uitgaven met de categorie <strong>${categoryName}</strong>.`,
                requireAttendees: 'Deelnemers verplicht stellen',
                descriptionHint: 'Beschrijvingstip',
                descriptionHintDescription: (categoryName: string) =>
                    `Herinner werknemers eraan om extra informatie te geven voor uitgaven in de categorie „${categoryName}”. Deze hint verschijnt in het beschrijvingsveld bij onkostendeclaraties.`,
                descriptionHintLabel: 'Tip',
                descriptionHintSubtitle: 'Pro-tip: hoe korter, hoe beter!',
                maxAmount: 'Maximumbedrag',
                flagAmountsOver: 'Markeer bedragen boven',
                flagAmountsOverDescription: (categoryName: string) => `Is van toepassing op de categorie “${categoryName}”.`,
                flagAmountsOverSubtitle: 'Dit overschrijft het maximale bedrag voor alle onkosten.',
                expenseLimitType: 'Type onkostenlimiet',
                expenseLimitTypes: {
                    expense: 'Individuele uitgave',
                    expenseSubtitle:
                        'Markeer onkostbedragen per categorie. Deze regel overschrijft de algemene werkruimteregel voor het maximale onkostbedrag. Reserveringen voor meerdere dagen worden beoordeeld op basis van het gemiddelde per nacht.',
                    daily: 'Categorietotaal',
                    dailySubtitle: 'Markeer totale dagelijkse categorie-uitgaven per onkostendeclaratie.',
                },
                requireReceiptsOver: 'Bonnen vereisen boven',
                requireReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Standaard`,
                    never: 'Nooit bonnen vereisen',
                    always: 'Altijd bonnen vereisen',
                },
                requireItemizedReceiptsOver: 'Gespecificeerde bonnetjes vereist boven',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Standaard`,
                    never: 'Vraag nooit gespecificeerde bonnetjes',
                    always: 'Altijd gespecificeerde bonnetjes vereisen',
                },
                defaultTaxRate: 'Standaardbelastingtarief',
                enableWorkflows: (moreFeaturesLink: string) =>
                    `Ga naar [Meer functies](${moreFeaturesLink}) en schakel workflows in, voeg daarna goedkeuringen toe om deze functie te ontgrendelen.`,
                createNewRule: 'Nieuwe regel maken',
                contextualFlagForReview: (amount: string) => `Als het bedrag hoger is dan ${amount}, markeren voor controle`,
                contextualFlagForReviewDaily: (amount: string) => `Als het dagelijkse categorietotaal hoger is dan ${amount}, markeren voor controle`,
            },
            customRules: {
                title: 'Declaratiebeleid',
                cardSubtitle: 'Upload je onkostendeclaratiebeleid zodat iedereen weet wat ze wel en niet kunnen declareren.',
                policyDocument: 'Beleidsdocument',
                policyText: 'Beleidstekst',
            },
            spendRules: {
                title: 'Uitgaven',
                subtitle: 'Keur Expensify Kaart-transacties in realtime goed of af.',
                defaultRuleDescription: 'Alle kaarten',
                block: 'Blokkeren',
                defaultRuleTitle: 'Categorieën: diensten voor volwassenen, geldautomaten, gokken, geldoverdrachten',
                builtInProtectionModal: {
                    title: 'Expensify Kaarten bieden altijd ingebouwde bescherming',
                    description: `Expensify weigert deze uitgaven altijd:

  • Services voor volwassenen
  • Geldautomaten (ATM's)
  • Gokken
  • Geldoverschrijvingen
er bestedingsregels toe om de kasstroom van het bedrijf te beschermen.`,
                },
                addSpendRule: 'Uitgaveregel toevoegen',
                cardPageTitle: 'Kaart',
                cardsSectionTitle: 'Kaarten',
                chooseCards: 'Kaarten kiezen',
                saveRule: 'Regel opslaan',
                allow: 'Toestaan',
                spendRuleSectionTitle: 'Bestedingsregels',
                addMerchant: 'Handelaar toevoegen',
                merchantContains: 'Handelaar bevat',
                merchantExactlyMatches: 'Handelaar komt exact overeen',
                noBlockedMerchants: 'Geen geblokkeerde handelaren',
                addMerchantToBlockSpend: 'Voeg een handelaar toe om uitgaven te blokkeren',
                noAllowedMerchants: 'Geen toegestane handelaren',
                addMerchantToAllowSpend: 'Voeg een handelaar toe om uitgaven toe te staan',
                matchType: 'Overeenkomsttype',
                matchTypeContains: 'Bevat',
                matchTypeExact: 'Komt exact overeen',
                maxAmount: 'Maximumbedrag',
                maxAmountCurrencyMismatchTitle: 'Valutaverschil',
                maxAmountCurrencyMismatchPrompt: 'Om een maximumbedrag in te stellen, selecteer kaarten die in dezelfde valuta worden verrekend.',
                reviewSelectedCards: 'Geselecteerde kaarten bekijken',
                summaryMoreCount: ({summary, count}: {summary: string; count: number}) => (count > 0 ? `${summary}, +${count} meer` : summary),
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: 'Pas minstens één bestedingsregel toe op één kaart',
                confirmErrorCardRequired: 'Kaart is een verplicht veld',
                confirmErrorApplyAtLeastOneSpendRule: 'Pas minstens één bestedingsregel toe',
                categories: 'Categorieën',
                merchants: 'Handelaars',
                noAvailableCards: 'Alle kaarten hebben al een regel',
                noAvailableCardsSubtitle: 'Bewerk een bestaande kaartregel om wijzigingen aan te brengen',
                noCardsIssuedTitle: 'Geen Expensify Kaarten uitgegeven',
                noCardsIssuedSubtitle: 'Geef Expensify Kaarten uit om bestedingsregels te maken',
                max: 'Max',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: 'Luchtvaartmaatschappijen',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: 'Alcohol en bars',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon en boekhandels',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: 'Auto-industrie',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: 'Autoverhuur',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: 'Eten en drinken',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: 'Brandstof en gas',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: 'Overheid en non-profitorganisaties',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: 'Boodschappen',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: 'Sportscholen en fitness',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: 'Gezondheidszorg',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: 'Hotels',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: 'Internet en telefoon',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: 'Kantoorbenodigdheden',
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: 'Parkeren en tol',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: 'Professionele diensten',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: 'Detailhandel',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: 'Verzending en levering',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: 'Software',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: 'Openbaar vervoer en ritdiensten',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: 'Reisbureaus',
                },
                editRuleTitle: 'Regel bewerken',
                deleteRule: 'Regel verwijderen',
                deleteRuleConfirmation: 'Weet je zeker dat je deze regel wilt verwijderen?',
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Geblokkeerd' : 'Toegestaan'} ${shownCount > 1 ? 'handelaars' : 'handelaar'}: ${merchants}${hiddenCount > 0 ? `, +${hiddenCount} meer` : ''}`,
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Geblokkeerd' : 'Toegestaan'} ${shownCount > 1 ? 'categorieën' : 'categorie'}: ${categories}${hiddenCount > 0 ? `, +${hiddenCount} meer` : ''}`,
                defaultRuleSummary: 'Categorieën zoals diensten voor volwassenen, geldautomaten, gokken en geldoverdrachten',
                findRule: 'Regel zoeken',
                defaultSection: 'Standaard',
                customRulesSection: 'Aangepaste regels',
                tableColumnType: 'Type',
                tableColumnCard: 'Kaart',
                tableColumnRule: 'Regel',
                cardRulesUpsell: {
                    title: 'Vraag de Expensify Kaart aan en beheer uitgaven',
                    subtitle:
                        'Met de Expensify Kaart kun je regels instellen voor maximale uitgaven, bepaalde verkopers of soorten aankopen blokkeren of toestaan. Je krijgt bovendien 2% cashback.',
                    cta: 'Vraag de kaart aan',
                },
                restrictCardSpendTitle: 'Kaartuitgaven beperken',
                setRestrictions: 'Beperkingen instellen',
                merchantRestrictions: 'Handelaarsbeperkingen',
                blockedMerchant: 'Geblokkeerde handelaar',
                blockedMerchantTypes: 'Geblokkeerde handelaarstypen',
                maxAmountAbove: ({amount}: {amount: string}) => `boven ${amount}`,
                restrictMerchants: 'Handelaars beperken',
                merchantTypes: 'Handelaarstypen',
                allowedMerchants: 'Toegestane handelaren',
                allowedMerchantTypes: 'Toegestane merchanttypen',
                blockedMerchants: 'Geblokkeerde handelaren',
                currencies: 'Valuta’s',
                permittedCurrencies: 'Toegestane valuta',
                allCurrencies: 'Alle valuta',
                settlementCurrencyPermittedSubtitle: 'De afrekeningsvaluta van de kaart is altijd toegestaan',
                currenciesCurrencyMismatchTitle: 'Valutaverschil',
                currenciesCurrencyMismatchPrompt: 'Om voorkeursvaluta in te stellen, selecteer je kaarten die in dezelfde valuta worden afgerekend.',
                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `Toegestaan ${shownCount > 1 ? 'valuta’s' : 'valuta'}: ${currencies}${hiddenCount > 0 ? `, +${hiddenCount} meer` : ''}`,
                defaultRulesCannotBeDeleted: 'Standaardregels kunnen niet worden verwijderd',
                tags: 'Tags',
                multipleConditions: 'Meerdere voorwaarden',
            },
            agentRules: {
                title: 'Agentregels',
                subtitle: 'Stel regels in voor hoe AI-agenten met uitgaven omgaan in deze werkruimte.',
                enforcedBy: 'Agentregels worden afgedwongen door',
                ruleBotName: 'RuleBot',
                addRule: 'Agentregel toevoegen',
                findRule: 'Agentregel zoeken',
                addRuleTitle: 'Regel toevoegen',
                newRuleTitle: 'Nieuwe regel',
                editRuleTitle: 'Regel bewerken',
                deleteRule: 'Regel verwijderen',
                deleteRuleConfirmation: 'Weet je zeker dat je deze regel wilt verwijderen?',
                unableToRemoveTitle: 'Verwijderen niet mogelijk',
                unableToRemovePrompt: (rulesRoute: string) =>
                    `De <a href="${rulesRoute}">agentregels</a> die door RuleBot worden afgedwongen, moeten eerst uit je werkruimte worden verwijderd voordat je deze agent kunt verwijderen.`,
                unableToCloseAccountTitle: 'Account kan niet worden gesloten',
                unableToCloseAccountPrompt: (rulesRoute: string) =>
                    `De <a href="${rulesRoute}">agentregels</a> die door RuleBot worden afgedwongen, moeten eerst uit je werkruimte worden verwijderd voordat je dit account kunt sluiten.`,
                unableToDeleteAgentTitle: 'Agent kan niet worden verwijderd',
                unableToDeleteAgentPrompt: (rulesRoute: string) =>
                    `De <a href="${rulesRoute}">agentregels</a> die door RuleBot worden afgedwongen, moeten eerst uit je werkruimte worden verwijderd voordat je deze agent kunt verwijderen.`,
                unableToChangeRoleTitle: 'Rol kan niet worden gewijzigd',
                unableToChangeRolePrompt: (rulesRoute: string) =>
                    `De <a href="${rulesRoute}">agentregels</a> die door RuleBot worden afgedwongen, moeten eerst uit je werkruimte worden verwijderd voordat je de rol van deze agent kunt wijzigen.`,
                describeRuleTitle: 'Beschrijf de regel die je AI-agent moet volgen',
                describeRuleHeadline: 'Beschrijf je regel',
                disclaimer: 'AI-agents kunnen fouten maken.',
                agentCreatedTitle: 'RuleBot is toegevoegd aan je werkruimte!',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>Om je agentregels af te dwingen, hebben we een agent voor je gemaakt en deze als beheerder aan je werkruimte toegevoegd.<br><br>Bewerk de gegevens van je agent in <a href="${agentsRoute}">Account &gt; Agents</a>.</muted-text>`,
                suggestionsTab: 'Suggesties',
                writeTab: 'Aangepast',
                findSuggestion: 'Zoek een regel',
                emptySuggestionsTitle: 'Geen suggesties beschikbaar',
                emptySuggestionsSubtitle: 'Probeer je eigen regel te schrijven.',
                revampSubtitle: 'Beschrijf flexibele regels die worden uitgevoerd wanneer jij dat nodig hebt.',
                describeRuleForConcierge: 'Beschrijf je regel en Concierge bouwt hem voor je',
                gotIt: 'Begrepen',
                createRule: 'Regel maken',
                saveAnyway: 'Toch opslaan',
                checkingRule: 'Je regel wordt gecontroleerd...',
                standardRuleExplanation: 'Een standaardregel kan dit zonder agent doen, en je kunt hem controleren voordat je hem opslaat.',
                useStandardRule: 'Standaardregel gebruiken',
                fallbackBanner:
                    'Dit is geen standaardregel, dus hebben we een agentregel opgesteld. Agentregels worden uitgevoerd wanneer een declaratie of rapport wordt aangemaakt of bijgewerkt.',
                fallbackBannerWithExplanation: (explanation: string) =>
                    `Dit is geen standaardregel, dus hebben we een agentregel opgesteld. Agentregels worden uitgevoerd wanneer een declaratie of rapport wordt aangemaakt of bijgewerkt. ${explanation}`,
            },
            tabs: {
                general: 'Algemeen',
                cardRestrictions: 'Kaartbeperkingen',
                expenseDefaults: 'Standaardinstellingen voor uitgaven',
                requireFields: 'Veldvereisten',
                flagForReview: 'Markeren voor controle',
                agents: 'Agenten',
            },
            bulkActions: {
                deleteMultiple: () => ({
                    one: 'Regel verwijderen',
                    other: 'Regels verwijderen',
                }),
                deleteMultipleConfirmation: () => ({
                    one: 'Weet je zeker dat je deze regel wilt verwijderen?',
                    other: 'Weet je zeker dat je deze regels wilt verwijderen?',
                }),
            },
            generalTab: {
                title: 'Basisregels',
                subtitle: 'Algemene regels om uitgaven te beheersen',
                expensesOlderThan: 'Markeer onkosten ouder dan',
                expensesAboveAmount: 'Markeer uitgaven boven bedrag',
                flagReceiptLineItems: 'Regelitems van bon markeren',
                receiptRequirements: 'Bonnen verplicht stellen',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `Normaal boven ${regularAmount}, gespecificeerd boven ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `Regulier boven ${regularAmount}, itemisatie niet vereist`;
                    }
                    if (itemizedAmount) {
                        return `Vereis geen gewone, gespecificeerde bonnetjes boven ${itemizedAmount}`;
                    }
                    return 'Geen bonnen verplichten';
                },
                requireFieldsForAllExpenses: 'Velden vereisen voor alle uitgaven',
                cashExpenses: 'Contante uitgaven',
                cashExpensesReimbursableByDefault: 'Standaard declarabel',
                cashExpensesNonReimbursableByDefault: 'Standaard niet-declarabel',
                cashExpensesAlwaysReimbursable: 'Altijd te vergoeden',
                cashExpensesAlwaysNonReimbursable: 'Altijd niet-vergoedbaar',
                billableExpenses: 'Factureerbare uitgaven',
                billableExpensesBillable: 'Declarabel contant en creditcard',
                billableExpensesNonBillable: 'Contant en creditcard niet-declareerbaar',
            },
            requireReceipts: {
                title: 'Bonnen verplicht stellen',
                description: 'Bonnen verplichten wanneer de uitgaven dit bedrag overschrijden, tenzij dit wordt overschreven door een categorietoevoeging.',
                requireReceipt: 'Bon vereist',
                requireItemizedReceipt: 'Gespecificeerde bon vereist',
                requireAboveAmount: 'Bovenstaand bedrag verplicht stellen',
                saveRule: 'Regel opslaan',
                emptyAmountError: 'Voer een geldig bedrag in voordat je opslaat',
                receiptAmountGreaterThanItemizedError: 'Het vereiste bonbedrag mag niet hoger zijn dan het vereiste gespecificeerde bonbedrag.',
            },
            requireFields: {title: 'Velden vereisen voor alle uitgaven', category: 'Categorie', tag: 'Label', save: 'Regel opslaan'},
            newRule: {
                title: 'Nieuwe regel',
                subtitle: 'Wat wil je doen?',
                startWithTemplate: 'Begin met een sjabloon',
                restrictCardSpend: 'Kaartuitgaven beperken',
                restrictCardSpendDescription: 'Blokkeer of beperk uitgaven bij het verkooppunt',
                applyExpenseDefaults: 'Standaardinstellingen voor uitgaven toepassen',
                applyExpenseDefaultsDescription: 'Velden automatisch bijwerken',
                flagForReview: 'Markeren voor controle',
                flagForReviewDescription: 'Melding wanneer aan je voorwaarden is voldaan',
                requireFields: 'Velden verplichten',
                requireFieldsDescription: 'Bonnen, categorieën, enz.',
                describeItBelow: 'Of beschrijf hem hieronder',
                describeRulePlaceholder: 'Blokkeer alle uitgaven boven $2.000',
                selectTemplateOrDescribe: 'Selecteer een sjabloon of beschrijf een regel om door te gaan',
                describe: 'Beschrijven',
                describeRule: 'Beschrijf je regel en laat Concierge de regel voor je bouwen',
                describeRuleInputLabel: 'Beschrijf de regel',
                promptErrors: {
                    unsupported: 'Die regel wordt nog niet ondersteund — we werken eraan. Probeer voorlopig een andere regel.',
                    unintelligible: 'Formuleer je regel bijvoorbeeld zo: als uitgaven hoger zijn dan $100, vraag dan een bon.',
                    multipleRules: 'Eén regel per keer graag — beschrijf één enkele regel, bijvoorbeeld: retailaankopen op alle kaarten blokkeren.',
                    categoryHasRule: 'Deze categorie heeft al een regel. Bewerk de bestaande regel of beschrijf een regel voor een andere categorie.',
                },
                impossible: {
                    noTrigger: 'Regels kunnen niet vanaf die gebeurtenis beginnen.',
                    noCapability: 'Regels kunnen dat niet.',
                    missingData: 'Expensify heeft die informatie niet.',
                    retroactive: 'Regels zijn alleen van toepassing op nieuwe activiteit.',
                    historyLimit: 'Regels kunnen niet zo ver terugkijken.',
                    useSuggestion: 'Suggestie gebruiken',
                    explanationWithSuggestion: (explanation: string) => `${explanation} Probeer in plaats daarvan de suggestie hieronder:`,
                },
                quotedText: (text: string) => `‘${text}’`,
                createAnyway: 'Toch maken',
            },
            expenseDefaultsTable: {
                tableColumnType: 'Type',
                tableColumnCondition: 'Voorwaarde',
                tableColumnRule: 'Regel',
                findRule: 'Regel zoeken',
                rename: 'Naam wijzigen',
                update: 'Bijwerken',
                merchantTypeIs: (merchantType: string) => `Type leverancier is "${merchantType}"`,
                categoryIs: (category: string) => `Categorie is "${category}"`,
                tagIs: (tag: string) => `Tag is "${tag}"`,
                merchantContains: (merchant: string) => `Handelaar bevat "${merchant}"`,
                merchantExactlyMatches: (merchant: string) => `Handelaar komt exact overeen met "${merchant}"`,
                currencyIs: (currency: string) => `Valuta is "${currency}"`,
                cardIs: (card: string) => `Kaart is "${card}"`,
                taxRateIs: (taxRate: string) => `Belastingtarief is "${taxRate}"`,
                submitterIs: (submitter: string) => `Indiener is "${submitter}"`,
                reimbursableIs: (reimbursable: string) => `Vergoedbaar is "${reimbursable}"`,
                billableIs: (billable: string) => `Declarabel is "${billable}"`,
                dateIs: (comparison: string) => `Datum is ${comparison}`,
                amountIs: (comparison: string) => `Bedrag is ${comparison}`,
                hasValue: (value: string) => `Heeft "${value}"`,
                doesNotHaveValue: (value: string) => `Bevat geen "${value}"`,
            },
            merchantTypeRule: {merchantType: 'Type handelaar', saveRule: 'Regel opslaan', confirmErrorCategory: 'Selecteer een categorie.'},
            requireFieldsTable: {
                tableColumnType: 'Type',
                tableColumnCondition: 'Voorwaarde',
                tableColumnRule: 'Regel',
                findRule: 'Regel zoeken',
                conditionCategoryIs: (category: string) => `Categorie is "${category}"`,
                requireDescription: 'Beschrijving verplicht',
                requireAttendees: 'Aanwezigen verplicht stellen',
                requireItemizedReceipt: 'Gespecificeerde bon vereist',
                requireItemizedReceiptOver: (amount: string) => `Gespecificeerde bon vereist boven ${amount}`,
                requireReceiptOver: (amount: string) => `Bon vereisen voor bedragen boven ${amount}`,
                requireReceipt: 'Bon nodig',
                doNotRequireReceipt: 'Bon niet verplicht stellen',
                doNotRequireItemizedReceipt: 'Geen gespecificeerde bon vereist',
                typeLabel: 'Vereisen',
            },
            requireFieldsEmptyState: {
                title: 'Signaleer ontbrekende gegevens direct',
                subtitle: 'Vereis of schaf onkostvelden af voor specifieke categorieën.',
                cta: 'Veldvereistenregel maken',
            },
            requireFieldsRule: {
                title: 'Veldvereisten',
                subtitle: 'Specifieke onkostenvakken verplicht stellen of afzien van het verplicht stellen ervan.',
                itemizedReceipt: 'Gespecificeerde bon',
                saveRule: 'Regel opslaan',
                confirmErrorCategory: 'Selecteer een categorie.',
                requireDirection: 'Vereist',
                doNotRequireDirection: 'Niet verplicht stellen',
                doTheFollowing: 'Doe het volgende:',
                confirmErrorDoNotRequireField: 'Selecteer ten minste één veld.',
                receiptDisabledWhenItemizedRequired: 'Bonnen zijn altijd vereist wanneer gespecificeerde bonnen ook vereist zijn.',
                itemizedDisabledWhenReceiptWaived: 'Gespecificeerde bonnetjes zijn niet vereist als er ook helemaal geen bonnetje vereist is.',
            },
            flagForReviewTable: {
                tableColumnType: 'Type',
                tableColumnCondition: 'Voorwaarde',
                tableColumnRule: 'Regel',
                findRule: 'Regel zoeken',
                typeLabel: 'Markeer',
                conditionCategoryAndAmount: (category: string, amount: string) => `Categorie is "${category}" en bedrag boven ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `Categorie is "${category}" en dagelijkse categorietotaal boven ${amount}`,
                flagForReview: 'Markeren voor controle',
            },
            flagForReviewEmptyState: {
                title: 'Markeer onkosten die extra aandacht nodig hebben',
                subtitle: 'Waarschuw fiatteurs wanneer bepaalde onkosten een extra controle waard zijn.',
                cta: 'Vlagregel maken',
            },
            flagForReviewRule: {
                title: 'Markeren voor controle',
                subtitle: 'Stel goedkeurders op de hoogte wanneer aan de volgende voorwaarden is voldaan.',
                saveRule: 'Regel opslaan',
                confirmErrorCategory: 'Selecteer een categorie.',
                confirmErrorAmount: 'Voer een bedrag in.',
                thenFlagForReview: 'Vlag dan voor controle wanneer:',
                thenDoTheFollowing: 'Doe dan het volgende:',
                flagType: 'Vlagtype',
                flagTypeWarning: 'Waarschuwing',
                flagTypeWarningDescription: 'Indiener krijgt een waarschuwing, maar kan de uitgave nog steeds indienen',
            },
            agentRulesEmptyState: {title: 'Geen agentregels toegevoegd', subtitle: 'Maak een regel om je werkruimtebeleid te automatiseren.', cta: 'AI-regel toevoegen'},
            categoriesDisabledEmptyState: {title: 'Categorieën zijn niet ingeschakeld', subtitle: 'Schakel categorieën in om meer controle te krijgen over je uitgaven.'},
            taxesDisabledEmptyState: {
                title: 'Belastingen zijn niet ingeschakeld',
                subtitle: 'Activeer belastingen om in aanmerking komende belastingen vast te leggen en terug te vorderen.',
                cta: 'Belastingen inschakelen',
            },
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: 'Incasseren',
                    description: 'Voor teams die hun processen willen automatiseren.',
                },
                corporate: {
                    label: 'Beheer',
                    description: 'Voor organisaties met geavanceerde vereisten.',
                },
                submit2026: {
                    label: 'Indienen',
                    description: 'Voor werknemers die onkosten bij hun werkgever willen indienen.',
                },
            },
            description: 'Kies een abonnement dat bij je past.',
            subscriptionLink: 'Meer informatie',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `Je hebt je vastgelegd op 1 actief lid in het Control-abonnement tot je jaarlijkse abonnement afloopt op ${annualSubscriptionEndDate}. Je kunt overstappen op een pay-per-use-abonnement en downgraden naar het Collect-abonnement vanaf ${annualSubscriptionEndDate} door automatisch verlengen uit te schakelen in`,
                other: `Je hebt je vastgelegd op ${count} actieve leden op het Control-abonnement totdat je jaarlijkse abonnement eindigt op ${annualSubscriptionEndDate}. Je kunt overschakelen naar een betaling-per-gebruik-abonnement en downgraden naar het Collect-abonnement vanaf ${annualSubscriptionEndDate} door automatisch verlengen uit te schakelen in`,
            }),
            subscriptions: 'Abonnementen',
        },
        hr: {
            connectionsSubtitle:
                'Verbind met je HR-systeem om werknemersgegevens te synchroniseren, terugbetalingen automatisch aan de juiste personen te koppelen en de uitgaven van je team nauwkeurig te houden zonder handmatig werk.',
            alreadyConnectedTitle: 'Kan niet met meerdere HR-platformen verbinden',
            alreadyConnectedPrompt: 'Je moet je huidige HR-platform loskoppelen voordat je een ander kunt verbinden.',
            connectionDescription: (providerName: string) => `Verbind ${providerName} om goedkeuringen van werknemers gesynchroniseerd te houden met je werkruimte.`,
            providerApprovalMode: (providerName: string) => `${providerName}-goedkeuringsmodus`,
            providerFinalApprover: (providerName: string) => `Laatste ${providerName}-fiatteur`,
            syncing: 'Werknemers synchroniseren',
            approvalModeDescription: (providerName: string) => `Leden en managers zijn ingesteld om te synchroniseren met ${providerName}.`,
            approvalModeDescriptions: {
                basic: 'Alle gebruikers dienen bij één persoon in voor verwerking en goedkeuring.',
                manager: (providerName: string) => `Werknemers dienen rapporten in bij hun direct leidinggevende die is ingesteld in ${providerName}.`,
                custom: 'Ik stel goedkeuringsworkflows handmatig in in Expensify.',
            },
            syncStageName: (stage: PolicyConnectionSyncStage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return 'Gusto-medewerkers synchroniseren';
                    case 'gustoSyncLoadData':
                        return 'Gegevens laden van Gusto';
                    case 'gustoSyncProvisioning':
                        return 'Medewerkers toewijzen in beleid';
                    case 'zenefitsSyncTitle':
                        return 'TriNet-medewerkers synchroniseren';
                    case 'zenefitsSyncLoadData':
                        return 'Gegevens laden van TriNet';
                    case 'zenefitsSyncProvisioning':
                        return 'Medewerkers toewijzen in beleid';
                    case 'jobDone':
                        return 'Wachten tot geïmporteerde gegevens worden geladen';
                    default: {
                        return `Vertaling ontbreekt voor fase: ${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 werknemer',
                    other: (count: number) => `${count} medewerkers`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Verbonden. ${setupLink ? `<a href="${setupLink}">Instellen voltooien</a>` : 'Configuratie voltooien'} om werknemers te importeren.</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: 'Groepen',
                    description: 'Kies de groepen werknemers die je met deze workspace wilt synchroniseren',
                    staleSelectionError: (providerName: string) =>
                        `Een aantal van de groepen die je hebt geselecteerd bestaan niet meer in ${providerName}, waardoor de werknemers in die groepen niet meer worden gesynchroniseerd.`,
                    updateSelectionLink: 'Werk je groepen bij.',
                    noGroupsFound: 'Geen groepen gevonden',
                    noGroupsFoundDescription:
                        'Er zijn op dit moment geen groepen om te selecteren. Sla op zonder groepen te selecteren om alle werknemers te synchroniseren, of synchroniseer de verbinding opnieuw zodra er nieuwe groepen zijn.',
                    unnamedGroup: (groupID: string) => `Groep zonder naam (${groupID})`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle:
                'Koppel je recruitmentsysteem om kandidaatgegevens te synchroniseren, vergoedingen automatisch aan de juiste personen te koppelen en de uitgaven van je team nauwkeurig te houden zonder handmatig werk.',
            alreadyConnectedTitle: 'Kan niet met meerdere ATS-platformen verbinden',
            alreadyConnectedPrompt: 'Je moet je huidige ATS loskoppelen voordat je een andere verbindt.',
            syncing: 'Kandidaten synchroniseren',
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Verbonden. ${setupLink ? `<a href="${setupLink}">Installatie voltooien</a>` : 'Voltooi installatie'} om kandidaten te importeren.</muted-text-label>`,
            importSettings: 'Importinstellingen',
            defaultApprover: 'Standaardgoedkeurder',
            approverFields: {recruiter: 'Recruiter', recruitingCoordinator: 'Coördinator werving', hiringManager: 'Wervingsmanager'},
            filters: {
                description: (providerName: string) => `Selecteer welke leden worden geïmporteerd uit ${providerName}. Je kunt kiezen op basis van functieniveaus, tags en kantoren.`,
                stages: {
                    title: 'Functiefase',
                    description: 'Kies de sollicitatiefase van kandidaten die je met deze workspace wilt synchroniseren',
                    toggleTitle: 'Functiefasen',
                    allSelected: 'Alle functiestappen',
                },
                tags: {
                    title: 'Label',
                    description: 'Kies de tags van kandidaten die je met deze workspace wilt synchroniseren',
                    toggleTitle: 'Tags',
                    allSelected: 'Alle labels',
                },
                offices: {
                    title: 'Kantoor',
                    description: 'Kies de kantoren van kandidaten die je met deze workspace wilt synchroniseren',
                    toggleTitle: 'Kantoren',
                    allSelected: 'Alle kantoren',
                },
                enableJobStagesOrTags: 'Selecteer minstens één functiestap of tag om door te gaan',
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 kandidaat',
                    other: (count: number) => `${count} kandidaten`,
                }),
            },
            approverField: `Eerste goedkeurder`,
            finalApprover: `Laatste goedkeurder`,
            finalApproverOptional: 'Laatste fiatteur (optioneel)',
            approvalModeDescription: (providerName: string) => `Stel de fiatteur in voor nieuwe leden die vanuit ${providerName} in Expensify worden geïmporteerd.`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `hun ${fieldNames.slice(0, -1).join(', ')}, of ${lastFieldName}` : `hun ${fieldNames.join('of hun')}`;
                return `Kies de eerste fiatteur voor je kandidaten: ${fieldList} toegewezen in ${providerName}.`;
            },
            approvalModeDescriptions: {
                basic: 'Kies één fiatteur',
                advanced: `Recruiter of coördinator van de kandidaat wordt zijn/haar onkostengoedkeurder`,
                custom: 'Stel handmatig fiatteurs in in Expensify',
            },
        },
        merge: {
            syncNow: 'Nu synchroniseren',
            disconnect: 'Ontkoppelen',
            disconnectTitle: (providerName: string) => `${providerName} ontkoppelen`,
            manageConnection: 'Verbinding beheren',
            manageConnectionTitle: (providerName: string) => `Verbinding met ${providerName} beheren`,
            manageConnectionPrompt: (providerName: string) => `Je logt opnieuw in bij ${providerName}. Je instellingen blijven hetzelfde.`,
            disconnectPrompt: (providerName: string) => `Weet je zeker dat je ${providerName} wilt ontkoppelen?`,
            lastSync: (relativeDate: string) => `Laatst gesynchroniseerd ${relativeDate}`,
            notSync: 'Niet gesynchroniseerd',
            syncError: (providerName: string) => `Kan geen verbinding maken met ${providerName}`,
            authenticationError: (providerName: string) => `Kan geen verbinding maken met ${providerName} vanwege een verlopen koppeling.`,
            reconnect: 'Opnieuw verbinden',
            reconnectLink: 'Opnieuw verbinden.',
            notSet: 'Niet ingesteld',
            completeSetup: 'Configuratie voltooien',
            approvalMode: 'Goedkeuringsmodus',
            finalApprover: 'Eindgoedkeurder',
            approvalModes: {
                basic: 'Basisgoedkeuring',
                manager: 'Managergoedkeuring',
                custom: 'Aangepaste goedkeuring',
                advanced: 'Geavanceerde goedkeuring',
            },
            approvalModeWarningTitle: 'Goedkeuringsmodus wijzigen?',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Weet je zeker dat je de goedkeuringsmodus voor deze werkruimte wilt wijzigen? Lees meer over de verschillende ${providerName}-ondersteunde workflowmodi op onze <a href="${helpSiteURL}">help-site</a>.`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Als je de goedkeuringsmodus wijzigt, worden alle bestaande goedkeuringsworkflows gewist. Lees meer over de verschillende door ${providerName} ingeschakelde workflowmodi op onze <a href="${helpSiteURL}">help-site</a>.`,
            approvalModeWarningConfirm: 'Goedkeuringsmodus wijzigen',
            syncingModalTitle: 'Je verbinding wordt gesynchroniseerd',
            syncingModalDescription: 'De eerste verbinding kan even duren. Je krijgt een melding als er fouten optreden.',
            syncLimitReached: {title: 'Probeer het morgen opnieuw', prompt: 'Je hebt je synchronisatielimiet voor vandaag bereikt.'},
            syncResults: {
                title: (provider: string) => `Synchronisatie met ${provider} voltooid`,
                successTitle: (provider: string) => `Je ${provider}-verbinding is succesvol gesynchroniseerd!`,
                added: 'Toegevoegd',
                removed: 'Verwijderd',
                skipped: 'Overgeslagen',
            },
        },
        emptyDomain: {title: 'Verbeter je beveiliging met domeinen', subtitle: 'Vereis dat leden op je domein inloggen via single sign-on, beperk het aanmaken van werkruimtes en meer.'},
        campfire: {
            campfireSetup: 'Campfire-configuratie',
            enterCredentials: 'Voer je Campfire API-sleutel in',
            howToFindAPIKey:
                '<strong>Je API-sleutel vinden.</strong><ol><li>Log in bij Campfire</li><li>Ga naar Instellingen -> API-sleutels</li><li>Maak een API-sleutel aan</li><li>Plak de API-sleutel hieronder</li></ol>',
            entity: 'Entiteit',
            entitySelectDescription: 'Kies de entiteit in Campfire waarvan je gegevens wilt importeren.',
            noEntitiesFound: 'Geen entiteiten gevonden',
            noEntitiesFoundDescription: 'Voeg alsjeblieft een entiteit toe in Campfire en synchroniseer de verbinding opnieuw',
            noVendorsFoundDescription: 'Voeg leveranciers toe in Campfire en synchroniseer de verbinding opnieuw',
            importDescription: 'Kies welke boekhoudconfiguraties je wilt importeren uit Campfire.',
            accountTypesDescription: 'Je Campfire-accounts worden geïmporteerd als categorieën.',
            enableNewAccountsTitle: 'Nieuw geïmporteerde rekeningen inschakelen',
            enableNewAccountsDescription: 'Nieuwe Campfire-accounts zijn beschikbaar als categorieën.',
            dimensionsImport: 'Alle Campfire-dimensies worden als labels geïmporteerd',
            exportDescription: 'Stel in hoe Expensify-gegevens worden geëxporteerd naar Campfire.',
            exportReimbursable: {label: 'Vergoedbare uitgaven exporteren als', values: {VENDOR_BILL: {label: 'Leveranciersfacturen'}}},
            exportDate: {
                label: 'Factuurdatum leverancier',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar Campfire.',
                values: {
                    LAST_EXPENSE: {label: 'Datum van laatste uitgave', description: 'Datum van de meest recente uitgave in het rapport.'},
                    REPORT_EXPORTED: {label: 'Exportdatum', description: 'Datum waarop het rapport is geëxporteerd naar Campfire.'},
                    REPORT_SUBMITTED: {label: 'Indiendatum', description: 'Datum waarop het rapport ter goedkeuring is ingediend.'},
                },
            },
            exportNonReimbursable: {label: 'Bedrijfspaskosten exporteren als', values: {JOURNAL_ENTRY: {label: 'Boekingen'}}},
            defaultCompanyCardVendor: {
                label: 'Standaardleverancier voor alle bedrijfskaarten',
                description: 'Kies een standaard Campfire-leverancier voor uitgaven die niet automatisch worden gekoppeld.',
            },
            companyCardAccount: {label: 'Bedrijfskaartrekening', description: 'Kies waar je transacties van bedrijfskaarten naartoe wilt exporteren.'},
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg accounts toe in Campfire en synchroniseer de verbinding opnieuw',
            autoSyncDescription: 'Synchroniseer Campfire en Expensify elke dag automatisch. Rapporten worden in realtime gesynchroniseerd.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Kies wanneer je onkosten exporteert.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Transitorisch',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Uit eigen zak betaalde uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uitgaven uit eigen zak worden geëxporteerd zodra ze zijn betaald',
                },
            },
            autoCreateVendor: 'Leveranciers automatisch aanmaken',
            autoCreateVendorDescription: 'Maak automatisch leveranciersgegevens van werknemers aan in Campfire als ze nog niet bestaan.',
            syncReimbursedReports: 'Vergoede rapporten synchroniseren',
            syncReimbursedReportsDescription: 'Wanneer een rapport via ACH wordt betaald, wordt er in deze rekening een rekeningbetaling aangemaakt.',
            billPaymentAccount: {
                label: 'Rekening voor rekeningbetalingen',
                description: 'Kies de tussenrekening voor Campfire-tegoeden wanneer Expensify een rekening als betaald markeert.',
            },
            syncExpensifyCardSettlements: 'Expensify Kaartafrekeningen synchroniseren',
            settlementAccount: {label: 'Expensify Kaart-verrekeningsrekening', description: 'Kies je afrekenrekening en we maken de betaling aan in Campfire.'},
            syncTravelBillingSettlements: 'Geconsolideerde reisfactureringsafrekeningen synchroniseren',
            travelBillingSettlementAccount: {
                label: 'Rekening voor afwikkeling van geconsolideerde reisfacturatie',
                description: 'Kies je afrekenrekening en we maken de betaling aan in Campfire.',
            },
            travelBillingPayableAccount: {label: 'Samengevoegde reisfacturatie te betalen rekening'},
            exportToMultipleAccounts: 'Export naar meerdere rekeningen instellen',
            cardProgramAccount: {
                label: 'Kaartprogramma-account',
                description: 'Overschrijf de werkruimteaccount voor deze kaartprogramma’s.',
                descriptionLevel2: 'Overschrijf de workspace-account voor dit kaartprogramma.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle programma’s gebruiken de standaardrekening';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programma met aangepaste rekening`;
                    }
                    return `${customAccountsCount} programma’s met aangepaste rekeningen`;
                },
            },
            cardAccount: {
                label: 'Account per kaart',
                description: 'Overschrijf de programmarekening voor individuele kaarten.',
                descriptionLevel2: 'Overschrijf de programmarekening voor deze kaarten.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle kaarten gebruiken programmarekeningen';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} kaart met aangepast account`;
                    }
                    return `${customAccountsCount} kaarten met aangepaste rekeningen`;
                },
            },
        },
        digits: {
            entity: 'Entiteit',
            updateCurrencyTitle: 'Werkruimtevaluta bijwerken?',
            updateCurrencyPrompt: 'Digits is momenteel alleen beschikbaar voor in de VS gevestigde bedrijven die in USD werken.',
            importDescription: 'Kies welke Digits-configuraties je wilt importeren.',
            accountTypesDescription: 'Je Digits-accounts worden geïmporteerd als categorieën.',
            enableNewAccountsTitle: 'Nieuw geïmporteerde rekeningen inschakelen',
            enableNewAccountsDescription: 'Nieuwe Digits-accounts zullen beschikbaar zijn als categorieën.',
            dimensionsImport: 'Alle Digits-dimensies worden geïmporteerd als tags.',
            departments: 'Afdelingen',
            exportDescription: 'Configureer hoe Expensify-gegevens worden geëxporteerd naar Digits.',
            exportReimbursable: {label: 'Exporteer declareerbare uitgaven als', values: {VENDOR_BILL: {label: 'Facturen van leveranciers'}}},
            exportDate: {
                label: 'Datum leveranciersfactuur',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar Digits.',
                values: {
                    LAST_EXPENSE: {label: 'Datum van laatste uitgave', description: 'Datum van de meest recente uitgave in het rapport.'},
                    REPORT_EXPORTED: {label: 'Exportdatum', description: 'Datum waarop het rapport naar Digits is geëxporteerd.'},
                    REPORT_SUBMITTED: {label: 'Inzenddatum', description: 'Datum waarop het rapport is ingediend voor goedkeuring.'},
                },
            },
            exportNonReimbursable: {label: 'Bedrijfspaskosten exporteren als', values: {TRANSACTION: {label: 'Transacties'}}},
            defaultCompanyCardVendor: {
                label: 'Standaardleverancier voor alle bedrijfskaarten',
                description: 'Kies een standaard Digits-leverancier voor uitgaven die niet automatisch worden gematcht.',
            },
            companyCardAccount: {label: 'Zakelijke kaartrekening', description: 'Kies waar je transacties van de bedrijfskaart naartoe wilt exporteren.'},
            noVendorsFound: 'Geen leveranciers gevonden',
            noVendorsFoundDescription: 'Voeg leveranciers toe in Digits en synchroniseer de verbinding opnieuw',
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg bank- of creditcardrekeningen toe in Digits en synchroniseer de verbinding opnieuw',
            noBankAccountsFoundDescription: 'Voeg alsjeblieft bankrekeningen toe in Digits en synchroniseer de verbinding opnieuw',
            noPayableAccountsFoundDescription: 'Voeg creditcard- of kortlopende schuldenrekeningen toe in Digits en synchroniseer de koppeling opnieuw',
            autoSyncDescription: 'Synchroniseer Digits en Expensify elke dag automatisch. Rapporten worden in realtime gesynchroniseerd.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Kies wanneer je onkosten exporteert.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Transactiebasis',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Uitgaven uit eigen zak worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uit eigen zak betaalde uitgaven worden geëxporteerd zodra ze zijn betaald',
                },
            },
            syncReimbursedReports: 'Terugbetaalde rapporten synchroniseren',
            syncReimbursedReportsDescription: 'Wanneer een rapport via ACH wordt betaald of als betaald wordt gemarkeerd, wordt in deze rekening een rekeningbetaling gegenereerd.',
            billPaymentAccount: {label: 'Rekening voor factuurbetalingen', description: 'Kies vanwaar je rekeningen wilt betalen en wij maken de betaling aan in Digits.'},
            syncExpensifyCardSettlements: 'Expensify Kaart-afrekeningen synchroniseren',
            settlementAccount: {label: 'Afwikkelingsrekening voor Expensify Kaart', description: 'Kies je afwikkelingsrekening en wij maken de betaling aan in Digits.'},
            syncTravelBillingSettlements: 'Geconsolideerde Travel Billing-afrekeningen synchroniseren',
            travelBillingSettlementAccount: {label: 'Verzamelafrekeningrekening voor zakelijke reizen', description: 'Kies je afwikkelingsrekening en wij maken de betaling aan in Digits.'},
            travelBillingPayableAccount: {label: 'Te betalen rekening voor geconsolideerde reiskosten'},
            missingSettlementAccount: (accountName: string) => `Afrekeningen worden niet gesynchroniseerd totdat je de ${accountName} kiest.`,
            exportToMultipleAccounts: 'Instellen van exporteren naar meerdere rekeningen',
            cardProgramAccount: {
                label: 'Kaartprogramma-account',
                description: "Overschrijf de werkruimte-account voor deze kaartprogramma's.",
                descriptionLevel2: 'Overschrijf de werkruimte-account voor dit kaartprogramma.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle programma’s gebruiken de standaardrekening';
                    }
                    return {
                        one: `${count} programma met aangepaste rekening`,
                        other: `${count} programma’s met aangepaste rekeningen`,
                    };
                },
            },
            cardAccount: {
                label: 'Account per kaart',
                description: 'Overschrijf de programma-account voor individuele kaarten.',
                descriptionLevel2: 'Negeer de programma-rekening voor deze kaarten.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle kaarten gebruiken programma-accounts';
                    }
                    return {
                        one: `${count} kaart met aangepaste rekening`,
                        other: `${count} kaarten met aangepaste rekeningen`,
                    };
                },
            },
        },
        odoo: {
            odooSetup: 'Odoo-configuratie',
            enterCredentials: 'Voer je Odoo-URL en API-sleutel in',
            howToFindAPIKey:
                '<strong>Je API-sleutel vinden.</strong><ol><li>Log in op Odoo</li><li>Ga naar Mijn profiel -> Accountbeveiliging</li><li>Klik op Nieuwe API-sleutel</li><li>Bevestig je wachtwoord, geef je sleutel een beschrijvende naam en stel Duur in op Persistente sleutel. Als Odoo om een scope vraagt, kies dan RPC</li><li>Kopieer de API-sleutel uit Odoo en plak die hieronder</li></ol>',
            persistentKeyNote:
                'Alleen Odoo-beheerders kunnen een permanente sleutel kiezen. Andere gebruikers kunnen maximaal 3 maanden kiezen, waarna hun sleutel verloopt en ze opnieuw moeten verbinden met een nieuwe sleutel.',
            odooURL: 'Odoo-URL',
            odooURLHint: 'Bijvoorbeeld https://acme.odoo.com',
            invalidURL: 'Voer een geldige Odoo-URL in, zoals https://acme.odoo.com',
            company: 'Bedrijf',
            companySelectDescription: 'Kies het bedrijf in Odoo waarvan je gegevens wilt importeren.',
            noCompaniesFound: 'Geen bedrijven gevonden',
            noCompaniesFoundDescription: 'Voeg een bedrijf toe in Odoo en synchroniseer de verbinding opnieuw',
            importDescription: 'Kies welke boekhoudconfiguraties je wilt importeren uit Odoo.',
            accountTypesDescription: 'Je Odoo-rekeningen van het type kosten, vlottende activa en vaste activa worden geïmporteerd als categorieën.',
            enableNewAccountsTitle: 'Nieuw geïmporteerde rekeningen inschakelen',
            enableNewAccountsDescription: 'Nieuwe Odoo-rekeningen zijn beschikbaar als categorieën.',
            analyticPlansImport: 'Odoo-analyseplannen die je inschakelt, worden geïmporteerd als tags',
            exportDescription: 'Stel in hoe Expensify-gegevens worden geëxporteerd naar Odoo.',
            exportReimbursable: {label: 'Vergoedbare uitgaven exporteren als', values: {VENDOR_BILL: {label: 'Leveranciersfacturen'}}},
            exportDate: {
                label: 'Factuurdatum leverancier',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar Odoo.',
                values: {
                    LAST_EXPENSE: {label: 'Datum van laatste uitgave', description: 'Datum van de meest recente uitgave in het rapport.'},
                    REPORT_EXPORTED: {label: 'Exportdatum', description: 'Datum waarop het rapport is geëxporteerd naar Odoo.'},
                    REPORT_SUBMITTED: {label: 'Indiendatum', description: 'Datum waarop het rapport ter goedkeuring is ingediend.'},
                },
            },
            exportNonReimbursable: {label: 'Bedrijfspaskosten exporteren als', values: {JOURNAL_ENTRY: {label: 'Boekingen'}}},
            companyCardAccount: {label: 'Bedrijfskaartrekening', description: 'Kies waar je transacties van bedrijfskaarten naartoe wilt exporteren.'},
            noVendorsFoundDescription: 'Voeg leveranciers toe in Odoo en synchroniseer de verbinding opnieuw',
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg accounts toe in Odoo en synchroniseer de verbinding opnieuw',
            defaultCompanyCardVendor: {
                label: 'Standaardleverancier voor bedrijfskaarten',
            },
        },
        zohoBooks: {
            organization: 'Zoho Books-organisatie',
            organizationSelectDescription: 'Kies de organisatie in Zoho Books waaruit je gegevens wilt importeren.',
            noOrganizationsFound: 'Geen organisaties gevonden',
            noOrganizationsFoundDescription: 'Voeg een organisatie toe in Zoho Books en synchroniseer de verbinding opnieuw',
            multiLocationNotSupported: 'Organisaties met meerdere locaties worden nog niet ondersteund',
            importDescription: 'Kies welke boekhoudconfiguraties je wilt importeren uit Zoho Books.',
            accountTypesDescription: 'Je Zoho Books-rekeningen worden geïmporteerd als categorieën.',
            enableNewAccountsTitle: 'Nieuw geïmporteerde rekeningen inschakelen',
            enableNewAccountsDescription: 'Nieuwe Zoho Books-accounts zullen beschikbaar zijn als categorieën.',
            reportingTagsImport: 'Alle Zoho Books-rapportagetags worden geïmporteerd als tags',
            exportDescription: 'Stel in hoe Expensify-gegevens worden geëxporteerd naar Zoho Books.',
            exportReimbursable: {label: 'Vergoedbare uitgaven exporteren als', values: {VENDOR_BILL: {label: 'Leveranciersfacturen'}}},
            exportDate: {
                label: 'Factuurdatum leverancier',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar Zoho Books.',
                values: {
                    LAST_EXPENSE: {label: 'Datum van laatste uitgave', description: 'Datum van de meest recente uitgave in het rapport.'},
                    REPORT_EXPORTED: {label: 'Exportdatum', description: 'Datum waarop het rapport is geëxporteerd naar Zoho Books.'},
                    REPORT_SUBMITTED: {label: 'Indiendatum', description: 'Datum waarop het rapport ter goedkeuring is ingediend.'},
                },
            },
            exportNonReimbursable: {label: 'Bedrijfspaskosten exporteren als', values: {EXPENSE: {label: 'Uitgaven'}}},
            defaultCompanyCardVendor: {
                label: 'Standaardleverancier voor alle bedrijfskaarten',
                description: 'Kies een standaard Zoho Books-leverancier voor uitgaven die niet automatisch worden gekoppeld.',
            },
            companyCardAccount: {label: 'Bedrijfskaartrekening', description: 'Kies waar je transacties van bedrijfskaarten naartoe wilt exporteren.'},
            exportToMultipleAccounts: 'Export naar meerdere rekeningen instellen',
            cardProgramAccount: {
                label: 'Kaartprogramma-account',
                description: 'Overschrijf de werkruimteaccount voor deze kaartprogramma’s.',
                descriptionLevel2: 'Overschrijf de workspace-account voor dit kaartprogramma.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle programma’s gebruiken de standaardrekening';
                    }
                    return {
                        one: `${count} programma met aangepaste rekening`,
                        other: `${count} programma’s met aangepaste rekeningen`,
                    };
                },
            },
            cardAccount: {
                label: 'Account per kaart',
                description: 'Overschrijf de programmarekening voor individuele kaarten.',
                descriptionLevel2: 'Overschrijf de programmarekening voor deze kaarten.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle kaarten gebruiken programmarekeningen';
                    }
                    return {
                        one: `${count} kaart met aangepast account`,
                        other: `${count} kaarten met aangepaste rekeningen`,
                    };
                },
            },
            noVendorsFoundDescription: 'Voeg leveranciers toe in Zoho Books en synchroniseer de verbinding opnieuw',
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg accounts toe in Zoho Books en synchroniseer de verbinding opnieuw',
            autoSyncDescription: 'Synchroniseer Zoho Books en Expensify automatisch, elke dag. Rapporten worden in realtime gesynchroniseerd.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Kies wanneer je onkosten exporteert.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Toerekening',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Uit eigen zak betaalde uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Persoonlijke uitgaven worden geëxporteerd zodra ze zijn betaald',
                },
            },
            syncReimbursedReports: 'Terugbetaalde rapporten synchroniseren',
            syncReimbursedReportsDescription: 'Wanneer een rapport via ACH wordt betaald, wordt er in deze rekening een rekeningbetaling aangemaakt.',
            billPaymentAccount: {
                label: 'Rekening voor het betalen van rekeningen',
                description: 'Kies de tussenrekening waarop Zoho Books crediteert wanneer Expensify een factuur als betaald markeert.',
            },
            syncExpensifyCardSettlements: 'Expensify Kaartafwikkelingen synchroniseren',
            settlementAccount: {label: 'Expensify Kaart-afwikkelingsrekening', description: 'Kies je afwikkelingsrekening en wij maken de betaling aan in Zoho Books.'},
            syncTravelBillingSettlements: 'Consolidated Travel Billing-afrekeningen synchroniseren',
            travelBillingSettlementAccount: {
                label: 'Geconsolideerde reisfactureringsafwikkelingsrekening',
                description: 'Kies je afwikkelingsrekening en wij maken de betaling aan in Zoho Books.',
            },
            travelBillingPayableAccount: {label: 'Verzamelrekening te betalen voor reizen'},
        },
        businessCentral: {
            businessCentralSetup: 'Dynamics 365 Business Central-configuratie',
            prerequisitesTitle: 'Voordat je verbinding maakt...',
            followSteps: 'Volg de stappen in onze instructies ‘How-to: Connect to Dynamics 365 Business Central’',
            enterCredentials: 'Vul je Dynamics 365 Business Central-gegevens in',
            helpArticle: `<muted-text>Raadpleeg dit <a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">helpartikel</a> om deze informatie te vinden.</muted-text>`,
            subsidiary: 'Dochteronderneming',
            subsidiarySelectDescription: 'Selecteer de Dynamics 365 Business Central-dochteronderneming om met deze workspace te synchroniseren.',
            noCompaniesFound: 'Geen bedrijven gevonden',
            noCompaniesFoundDescription: 'Voeg een bedrijf toe in Dynamics 365 Business Central en synchroniseer de verbinding opnieuw',
            noVendorsFoundDescription: 'Voeg leveranciers toe in Business Central en synchroniseer de koppeling opnieuw',
            importDescription: 'Kies welke codeerconfiguraties je uit Dynamics 365 Business Central wilt importeren.',
            items: 'Artikelen',
            enableNewCategories: 'Nieuw geïmporteerde categorieën inschakelen',
            exportDescription: 'Stel in hoe Expensify-gegevens worden geëxporteerd naar Dynamics 365 Business Central.',
            exportDate: {
                label: 'Transactiedatum',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar Dynamics 365 Business Central.',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum van de laatste uitgave',
                        description: 'Datum van de meest recente uitgave op het rapport.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum waarop het rapport naar Dynamics 365 Business Central is geëxporteerd.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Inleverdatum',
                        description: 'Datum waarop het rapport ter goedkeuring is ingediend.',
                    },
                },
            },
            exportReimbursable: 'Vergoedbare uitgaven exporteren als',
            exportNonReimbursable: 'Bedrijfspaskosten exporteren als',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: 'Algemeen journaal',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: 'Inkoopfacturen',
            },
            reimbursableAccount: {
                label: 'Rekening voor vergoedbare uitgaven',
                description: 'Kies waarheen vergoedbare uitgaven worden geëxporteerd.',
            },
            defaultCompanyCardVendor: {
                label: 'Standaard leverancier bedrijfspas',
                description:
                    'Kies een standaard Dynamics 365 Business Central-leverancier voor onkosten die niet automatisch worden gematcht. Een leverancier is optioneel voor exports van de algemene journaalposten wanneer een bedrijfskaartrekening is ingesteld.',
            },
            companyCardAccount: {
                label: 'Bedrijfskaartrekening',
                description: 'Kies waarheen transacties met bedrijfspassen worden geëxporteerd.',
            },
            exportToMultipleAccounts: 'Export naar meerdere rekeningen instellen',
            cardProgramAccount: {
                label: 'Kaartprogramma-account',
                description: 'Overschrijf de werkruimteaccount voor deze kaartprogramma’s.',
                descriptionLevel2: 'Overschrijf de workspace-account voor dit kaartprogramma.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle programma’s gebruiken de standaardrekening';
                    }
                    return {
                        one: `${count} programma met aangepaste rekening`,
                        other: `${count} programma’s met aangepaste rekeningen`,
                    };
                },
            },
            cardAccount: {
                label: 'Account per kaart',
                description: 'Overschrijf de programmarekening voor individuele kaarten.',
                descriptionLevel2: 'Overschrijf de programmarekening voor deze kaarten.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle kaarten gebruiken programmarekeningen';
                    }
                    return {
                        one: `${count} kaart met aangepast account`,
                        other: `${count} kaarten met aangepaste rekeningen`,
                    };
                },
            },
            paymentMethod: {
                label: 'Betalingswijze',
                description: 'Kies een betalingswijze voor inkoopfacturen, zodat Dynamics 365 Business Central ze kan afstemmen met je bank.',
            },
            noBankAccountsFound: 'Geen bankrekeningen gevonden',
            noBankAccountsFoundDescription: 'Voeg bankrekeningen toe in Dynamics 365 Business Central en synchroniseer de verbinding opnieuw',
            noPaymentMethodsFound: 'Geen betalingswijzen gevonden',
            noPaymentMethodsFoundDescription: 'Voeg betalingswijzen toe in Dynamics 365 Business Central en synchroniseer de verbinding opnieuw',
            advanced: {
                autoSyncDescription: 'Synchroniseer Dynamics 365 Business Central en Expensify elke dag automatisch. Rapporten worden in realtime gesynchroniseerd.',
                accountingMethods: {
                    label: 'Exportmethode',
                    description: 'Kies wanneer je onkosten exporteert.',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Transitorisch',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Contant',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Uit eigen zak betaalde uitgaven worden geëxporteerd zodra ze definitief zijn goedgekeurd',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Uitgaven uit eigen zak worden geëxporteerd zodra ze zijn betaald',
                    },
                },
                postingMode: {
                    label: 'Boekingsmodus',
                    description: 'Kies of boekingen automatisch worden geboekt of eerst handmatig moeten worden gecontroleerd.',
                    note: 'Let op: Expensify boekt elk open dagboek in de batch van het algemeen dagboek die je hebt gekozen op de pagina Expensify Setup in Business Central, niet alleen de dagboeken die het zelf heeft gemaakt. Gebruik een batch alleen voor Expensify.',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: 'Maken en boeken',
                            description: 'Boekingen bij export automatisch in het grootboek boeken',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: 'Alleen maken',
                            description: 'Boekingen na export handmatig boeken in Dynamics 365 Business Central',
                        },
                    },
                },
                autoCreateEntities: 'Medewerkers/leveranciers automatisch aanmaken',
                exportToNextOpenPeriod: 'Exporteren naar volgende open periode',
                exportToNextOpenPeriodDescription:
                    'Als een rapport is gedateerd in een afgesloten periode in Dynamics 365 Business Central, wordt het geëxporteerd naar de volgende open periode.',
                syncReimbursedReports: 'Vergoede rapporten synchroniseren',
                syncReimbursedReportsDescription: 'Wanneer een rapport via ACH wordt betaald, wordt er in deze rekening een journaalpostregel aangemaakt.',
                reimbursementBankAccount: {
                    label: 'Betaalbankrekening',
                    description: 'Kies van waar je rekeningen wilt betalen en we maken de betaling aan in Dynamics 365 Business Central.',
                },
                syncExpensifyCardSettlements: 'Expensify Kaartafrekeningen synchroniseren',
                settlementsBankAccount: {
                    label: 'Expensify Kaart-verrekeningsrekening',
                    description: 'Kies je afrekenrekening en we maken de betaling aan in Dynamics 365 Business Central.',
                },
            },
            accountsDescription: 'Je Dynamics 365 Business Central-accounts worden geïmporteerd als categorieën.',
            dimensionsImportAsTags: 'Alle Dynamics 365 Business Central-dimensies worden als tags geïmporteerd',
            customers: 'Klanten',
            projects: 'Projecten',
            projectsAndCustomersCannotBeEnabled: 'Projecten en klanten kunnen niet worden ingeschakeld',
            projectsAndCustomersCannotBeEnabledDescription: 'Projecten en klanten kunnen alleen worden ingeschakeld als de exportoptie is ingesteld op “Inkoopfactuur”',
            enableNewCategoriesDescription: 'Nieuwe Dynamics 365 Business Central-accounts zijn beschikbaar als categorieën.',
        },
        count: {
            workspace: 'Werkruimte',
            importDescription: 'Kies welke coderingsconfiguraties je wilt importeren uit COUNT.',
            accountTypesDescription: 'Je actieve COUNT-uitgavenrekeningen worden geïmporteerd als categorieën.',
            enableNewAccountsTitle: 'Nieuw geïmporteerde rekeningen inschakelen',
            enableNewAccountsDescription: 'Nieuwe COUNT-rekeningen zijn beschikbaar als categorieën.',
            tagGroupsImport: 'COUNT-taggroepen die je inschakelt, worden als tags geïmporteerd',
            exportDescription: 'Configureer hoe Expensify-gegevens worden geëxporteerd naar COUNT.',
            exportReimbursable: {
                label: 'Exporteer declareerbare uitgaven als',
                value: 'Facturen van leveranciers',
            },
            exportDate: {
                label: 'Datum leveranciersfactuur',
                description: 'Gebruik deze datum bij het exporteren van rapporten naar COUNT.',
                values: {
                    LAST_EXPENSE: {
                        label: 'Datum van laatste uitgave',
                        description: 'Datum van de meest recente uitgave in het rapport.',
                    },
                    REPORT_EXPORTED: {
                        label: 'Exportdatum',
                        description: 'Datum waarop het rapport naar COUNT is geëxporteerd.',
                    },
                    REPORT_SUBMITTED: {
                        label: 'Inzenddatum',
                        description: 'Datum waarop het rapport is ingediend voor goedkeuring.',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Standaardleverancier voor alle bedrijfskaarten',
                description: 'Kies een standaard COUNT-leverancier voor uitgaven die niet automatisch worden gematcht.',
            },
            companyCardAccount: {
                label: 'Zakelijke kaartrekening',
                description: 'Kies waar je transacties van de bedrijfskaart naartoe wilt exporteren.',
            },
            noVendorsFound: 'Geen leveranciers gevonden',
            noVendorsFoundDescription: 'Voeg leveranciers toe in COUNT en synchroniseer de verbinding opnieuw',
            noAccountsFound: 'Geen accounts gevonden',
            noAccountsFoundDescription: 'Voeg bank- of creditcardrekeningen toe in COUNT en synchroniseer de verbinding opnieuw',
            cardFeedsWithBankFeed:
                'Schakel de kaartfeeds van bedrijfskaarten in die al een bankfeed in COUNT hebben. Hun uitgaven worden geëxporteerd als onkostenbonnen en de rest als transacties.',
        },
    },
    getAssistancePage: {
        title: 'Hulp krijgen',
        subtitle: 'We zijn hier om je pad naar grootsheid vrij te maken!',
        description: 'Kies uit de onderstaande ondersteuningsopties:',
        chatWithConcierge: 'Chatten met Concierge',
        scheduleSetupCall: 'Plan een installatiegesprek',
        scheduleACall: 'Afspraak plannen',
        questionMarkButtonTooltip: 'Krijg hulp van ons team',
        exploreHelpDocs: 'Bekijk helpdocs',
        registerForWebinar: 'Webinar',
        onboardingHelp: 'Onboardinghulp',
    },
    emojiPicker: {
        skinTonePickerLabel: 'Standaard huidskleur wijzigen',
        headers: {
            frequentlyUsed: 'Vaak gebruikt',
            smileysAndEmotion: 'Smileys & Emotie',
            peopleAndBody: 'Mensen & Lichaam',
            animalsAndNature: 'Dieren & Natuur',
            foodAndDrink: 'Eten en drinken',
            travelAndPlaces: 'Reizen & Plaatsen',
            activities: 'Activiteiten',
            objects: 'Objecten',
            symbols: 'Symbolen',
            flags: 'Vlaggen',
        },
        emojiNotSelected: 'Emoji niet geselecteerd',
    },
    newRoomPage: {
        newRoom: 'Nieuwe ruimte',
        groupName: 'Groepsnaam',
        roomName: 'Naam van ruimte',
        visibility: 'Zichtbaarheid',
        restrictedDescription: 'Mensen in je werkruimte kunnen deze ruimte vinden',
        privateDescription: 'Mensen die voor deze ruimte zijn uitgenodigd, kunnen deze vinden',
        publicDescription: 'Iedereen kan deze ruimte vinden',
        public_announceDescription: 'Iedereen kan deze ruimte vinden',
        createRoom: 'Ruimte maken',
        roomAlreadyExistsError: 'Er bestaat al een kamer met deze naam',
        roomNameReservedError: (reservedName: string) => `${reservedName} is een standaardruimte in alle werkruimtes. Kies een andere naam.`,
        roomNameInvalidError: 'Kamernamen mogen alleen kleine letters, cijfers en koppeltekens bevatten',
        pleaseEnterRoomName: 'Voer een kamernaam in',
        pleaseSelectWorkspace: 'Selecteer een werkruimte',
        renamedRoomAction: (oldName: string, newName: string, isExpenseReport: boolean, actorName?: string) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}hernoemd naar "${newName}" (voorheen "${oldName}")` : `${actor}heeft deze ruimte hernoemd naar "${newName}" (voorheen "${oldName}")`;
        },
        roomRenamedTo: (newName: string) => `Chatruimte hernoemd naar ${newName}`,
        social: 'sociaal',
        selectAWorkspace: 'Selecteer een werkruimte',
        growlMessageOnRenameError: 'Kan de werkruimtekamer niet hernoemen. Controleer je verbinding en probeer het opnieuw.',
        visibilityOptions: {
            restricted: 'Werkruimte',
            private: 'Privé',
            public: 'Openbaar',
            public_announce: 'Openbare aankondiging',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: 'Indienen en sluiten',
        submitAndApprove: 'Indienen en goedkeuren',
        advanced: 'GEAVANCEERD',
        dynamicExternal: 'DYNAMIC_EXTERNAL',
        smartReport: 'SMARTREPORT',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `stel de standaard zakelijke bankrekening in op "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `heeft de standaard zakelijke bankrekening “${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}” verwijderd`,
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
            `heeft de standaard zakelijke bankrekening gewijzigd naar "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}" (voorheen "${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber}")`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `heeft het bedrijfsadres gewijzigd in ‘${newAddress}’ (voorheen ‘${previousAddress}’)` : `stel het bedrijfsadres in op "${newAddress}"`,
        addApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `${approverName} (${approverEmail}) toegevoegd als fiatteur voor het veld ${field} "${name}"`,
        deleteApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `heeft ${approverName} (${approverEmail}) verwijderd als fiatteur voor het veld ${field} „${name}”`,
        updateApprovalRule: (field: string, name: string, newApproverEmail: string, newApproverName: string | undefined, oldApproverEmail: string, oldApproverName: string | undefined) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);
            return `heeft de fiatteur voor het ${field} „${name}” gewijzigd in ${formatApprover(newApproverName, newApproverEmail)} (voorheen ${formatApprover(oldApproverName, oldApproverEmail)})`;
        },
        addCategory: (categoryName: string) => `heeft de categorie ‘${categoryName}’ toegevoegd`,
        deleteCategory: (categoryName: string) => `heeft de categorie ‘${categoryName}’ verwijderd`,
        updateCategory: (categoryName: string, oldValue: boolean) => `${oldValue ? 'uitgeschakeld' : 'ingeschakeld'} de categorie ‘${categoryName}’`,
        updateCategoryPayrollCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `heeft de looncode „${newValue}” toegevoegd aan de categorie „${categoryName}”`;
            }
            if (!newValue && oldValue) {
                return `heeft de salariscode "${oldValue}" verwijderd uit de categorie "${categoryName}"`;
            }
            return `heeft de looncode van categorie „${categoryName}” gewijzigd in „${newValue}” (voorheen „${oldValue}”)`;
        },
        updateCategoryGLCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `heeft de GL-code "${newValue}” toegevoegd aan de categorie "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `heeft de GL-code "${oldValue}" verwijderd uit de categorie "${categoryName}"`;
            }
            return `heeft de GL-code van categorie ‘${categoryName}’ gewijzigd in ‘${newValue}’ (voorheen ‘${oldValue}’)`;
        },
        updateAreCommentsRequired: (categoryName: string, oldValue: boolean) => {
            return `heeft de beschrijving van categorie "${categoryName}" gewijzigd in ${!oldValue ? 'vereist' : 'niet vereist'} (voorheen ${!oldValue ? 'niet vereist' : 'vereist'})`;
        },
        updateCategoryMaxExpenseAmount: (categoryName: string, newAmount?: string, oldAmount?: string) => {
            if (newAmount && !oldAmount) {
                return `heeft een maximaal bedrag van ${newAmount} toegevoegd aan de categorie "${categoryName}"`;
            }
            if (oldAmount && !newAmount) {
                return `heeft het maximale bedrag van ${oldAmount} verwijderd uit de categorie "${categoryName}"`;
            }
            return `heeft het maximumbedrag van categorie „${categoryName}” gewijzigd in ${newAmount} (voorheen ${oldAmount})`;
        },
        updateCategoryExpenseLimitType: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `heeft een limiettType van ${newValue} toegevoegd aan de categorie "${categoryName}"`;
            }
            return `heeft het limiettype van categorie „${categoryName}” gewijzigd naar ${newValue} (voorheen ${oldValue})`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `heeft de categorie "${categoryName}" bijgewerkt door Bonnetjes te wijzigen naar ${newValue}`;
            }
            return `heeft de categorie „${categoryName}” gewijzigd naar ${newValue} (voorheen ${oldValue})`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName: string, oldValue: string | undefined, newValue: string) => {
            if (!oldValue) {
                return `heeft de categorie "${categoryName}" bijgewerkt door Gespecificeerde bonnetten te wijzigen in ${newValue}`;
            }
            return `heeft de categorie „${categoryName}” Itemized receipts gewijzigd naar ${newValue} (voorheen ${oldValue})`;
        },
        setCategoryName: (oldName: string, newName: string) => `heeft de categorie "${oldName}" hernoemd naar "${newName}"`,
        setCategoryVisibility: (members: string, categories: string) => `heeft ${members} zo ingesteld dat ze alleen ${categories} zien`,
        changedCategoryVisibility: (members: string, categories: string) => `heeft ${members} gewijzigd zodat ze alleen ${categories} zien`,
        clearedCategoryVisibility: (members: string) => `heeft ${members} gewijzigd zodat ze alle categorieën kunnen zien`,
        quotedCategoryName: (categoryName: string) => `"${categoryName}"`,
        oneCategory: (categoryName: string) => `de categorie ${categoryName}`,
        someCategories: (categoryList: string) => `de ${categoryList} categorieën`,
        everyone: 'iedereen',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 categorie',
            other: `${count} categorieën`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 lid',
            other: `${count} leden`,
        }),
        categoryVisibilityCategoriesList: (categoryList: string) => `Categorieën: ${categoryList}`,
        categoryVisibilityMembersList: (memberList: string) => `Leden: ${memberList}`,
        categoryVisibilityReasonDeleted: ', omdat hun enige categorie is verwijderd. Werk hun categoriezichtbaarheid bij indien nodig.',
        categoryVisibilityReasonDisabled: ', omdat hun enige categorie was uitgeschakeld. Werk indien nodig hun categoriezichtbaarheid bij.',
        updatedDescriptionHint: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!newValue) {
                return `heeft de beschrijvingshint "${oldValue}" verwijderd uit de categorie "${categoryName}"`;
            }
            return !oldValue
                ? `heeft de beschrijvingshint „${newValue}” toegevoegd aan de categorie „${categoryName}”`
                : `heeft de beschrijvingshint van categorie „${categoryName}” gewijzigd naar „${newValue}” (voorheen „${oldValue}”)`;
        },
        updateTagListName: (oldName: string, newName: string) => `heeft de naam van de taglijst gewijzigd in „${newName}” (voorheen „${oldName}”)`,
        addTag: (tagListName: string, tagName?: string) => `heeft de tag "${tagName}" toegevoegd aan de lijst "${tagListName}"`,
        updateTagName: (tagListName: string, newName: string, oldName: string) => `heeft de taglijst "${tagListName}" bijgewerkt door de tag "${oldName}" te veranderen in "${newName}"`,
        updateTagEnabled: (tagListName: string, tagName?: string, enabled?: boolean) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} de tag "${tagName}" in de lijst "${tagListName}"`,
        deleteTag: (tagListName: string, tagName?: string) => `heeft het label "${tagName}" verwijderd uit de lijst "${tagListName}"`,
        deleteMultipleTags: (count?: string, tagListName?: string) => `heeft “${count}” tags verwijderd uit de lijst “${tagListName}”`,
        updateTag: (tagListName: string, newValue: string, tagName: string, updatedField: string, oldValue?: string) => {
            if (oldValue) {
                return `heeft de tag "${tagName}" op de lijst "${tagListName}" bijgewerkt door ${updatedField} te wijzigen in "${newValue}" (voorheen "${oldValue}")`;
            }
            return `heeft de tag ‘${tagName}’ in de lijst ‘${tagListName}’ bijgewerkt door een ${updatedField} met de waarde ‘${newValue}’ toe te voegen`;
        },
        updateCustomUnit: (customUnitName: string, newValue: string, oldValue: string, updatedField: string) =>
            `heeft de ${customUnitName} ${updatedField} gewijzigd naar "${newValue}" (voorheen "${oldValue}")`,
        updateCustomUnitTaxEnabled: (newValue: boolean) => `${newValue ? 'ingeschakeld' : 'uitgeschakeld'} belastingregistratie op afstandstarieven`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `heeft ${customUnitName}-tarief „${rateName}” toegevoegd`,
        updatedCustomUnitRate: (customUnitName: string, customUnitRateName: string, updatedField: string, newValue: string, oldValue: string) =>
            `heeft het tarief van de ${customUnitName} ${updatedField} "${customUnitRateName}" gewijzigd naar "${newValue}" (voorheen "${oldValue}")`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `heeft het belastingtarief van het afstandstarief "${customUnitRateName}" gewijzigd naar "${newTaxRate}" (voorheen "${oldTaxRate}")`;
            }
            return `heeft het belastingtarief "${newTaxRate}" toegevoegd aan het afstandstarief "${customUnitRateName}"`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName: string, newValue: number, oldValue?: number) => {
            if (oldValue !== undefined) {
                return `heeft het terugvorderbare belastinggedeelte van het afstandstarief "${customUnitRateName}" gewijzigd naar "${newValue}%" (voorheen "${oldValue}%")`;
            }
            return `heeft een terugvorderbaar belastingdeel van „${newValue}%” toegevoegd aan het kilometertarief „${customUnitRateName}”`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `heeft het tarief voor ${customUnitName} hernoemd van „${oldValue}” naar „${newValue}”`,
        updatedCustomUnitRateEnabled: (customUnitName: string, customUnitRateName: string, newValue: boolean) => {
            return `${newValue ? 'ingeschakeld' : 'uitgeschakeld'} het ${customUnitName}-tarief "${customUnitRateName}"`;
        },
        deleteCustomUnitRate: (customUnitName: string, rateName: string) => `heeft het tarief „${rateName}” van de eenheid „${customUnitName}” verwijderd`,
        updateReportFieldDefaultValue: (defaultValue?: string, fieldName?: string) => `stel de standaardwaarde van rapportveld "${fieldName}" in op "${defaultValue}"`,
        addedReportFieldOption: (fieldName: string, optionName: string) => `heeft de optie ‘${optionName}’ toegevoegd aan het rapportveld ‘${fieldName}’`,
        removedReportFieldOption: (fieldName: string, optionName: string) => `heeft de optie "${optionName}" verwijderd uit het rapportveld "${fieldName}"`,
        updateReportFieldOptionDisabled: (fieldName: string, optionName: string, optionEnabled: boolean) =>
            `${optionEnabled ? 'ingeschakeld' : 'uitgeschakeld'} de optie "${optionName}" voor het rapportveld "${fieldName}"`,
        updateReportFieldAllOptionsDisabled: (fieldName: string, optionName: string, allEnabled: boolean, toggledOptionsCount?: number) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? 'ingeschakeld' : 'uitgeschakeld'} alle opties voor het rapportveld "${fieldName}"`;
            }
            return `${allEnabled ? 'ingeschakeld' : 'uitgeschakeld'} de optie „${optionName}” voor het rapportveld „${fieldName}”, waardoor alle opties ${allEnabled ? 'ingeschakeld' : 'uitgeschakeld'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `heeft ${fieldType}-rapportveld "${fieldName}" verwijderd`,
        preventSelfApproval: (oldValue: string, newValue: string) =>
            `heeft “Zelfgoedkeuring voorkomen” bijgewerkt naar “${newValue === 'true' ? 'Ingeschakeld' : 'Uitgeschakeld'}” (voorheen “${oldValue === 'true' ? 'Ingeschakeld' : 'Uitgeschakeld'}”)`,
        updateSecondSemiMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `stel de tweede rapportindieningsdatum bij tweemaal per maand indienen in op "${newValue}"`;
            }
            return `heeft de tweede rapportindieningsdatum bij tweemaal per maand indienen bijgewerkt naar "${newValue}" (voorheen "${oldValue}")`;
        },
        updateMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `stel de maandelijkse rapportindieningsdatum in op "${newValue}"`;
            }
            return `heeft de maandelijkse rapportindieningsdatum bijgewerkt naar "${newValue}" (voorheen "${oldValue}")`;
        },
        updateDefaultBillable: (oldValue: string, newValue: string) => `heeft ‘Onkosten opnieuw aan klanten doorberekenen’ bijgewerkt naar ‘${newValue}’ (voorheen ‘${oldValue}’)`,
        updateDefaultReimbursable: (oldValue: string, newValue: string) => `heeft ‘Contante uitgave standaard’ gewijzigd in ‘${newValue}’ (voorheen ‘${oldValue}’)`,
        updateDefaultTitleEnforced: (value: boolean) => `heeft ‘Standaardrapporttitels afdwingen’ ${value ? 'aan' : 'uit'} ingeschakeld`,
        changedCustomReportNameFormula: (oldValue: string, newValue: string) => `heeft de aangepaste rapportnaamsformule gewijzigd in „${newValue}” (voorheen „${oldValue}”)`,
        renamedWorkspaceNameAction: (oldName: string, newName: string) => `heeft de naam van deze workspace gewijzigd in „${newName}” (voorheen „${oldName}”)`,
        updateWorkspaceDescription: (newDescription: string, oldDescription: string) =>
            !oldDescription
                ? `stel de beschrijving van deze workspace in op "${newDescription}"`
                : `heeft de beschrijving van deze workspace bijgewerkt naar „${newDescription}” (voorheen „${oldDescription}”)`,
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join('en');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} and ${submittersNames.at(-1)}`;
            }
            return {
                one: `heeft je verwijderd uit de goedkeuringsworkflow en de onkostenchats van ${joinedNames}. Eerder ingediende rapporten blijven beschikbaar voor goedkeuring in je inbox.`,
                other: `heeft je verwijderd uit de goedkeuringsworkflows en onkostenchats van ${joinedNames}. Eerder ingediende rapporten blijven beschikbaar voor goedkeuring in je inbox.`,
            };
        },
        demotedFromWorkspace: (policyName: string, oldRole: string, newRole: string) =>
            `heeft je rol in ${policyName} bijgewerkt van ${oldRole} naar ${newRole}. Je bent verwijderd uit alle inzendingsdeclaratiechats, behalve uit je eigen.`,
        updatedWorkspaceCurrencyAction: (oldCurrency: string, newCurrency: string) => `heeft de standaardvaluta bijgewerkt naar ${newCurrency} (voorheen ${oldCurrency})`,
        updatedWorkspaceFrequencyAction: (oldFrequency: string, newFrequency: string) =>
            `heeft de frequentie van automatisch rapporteren gewijzigd naar ‘${newFrequency}’ (voorheen ‘${oldFrequency}’)`,
        updateApprovalMode: (newValue: string, oldValue?: string) => `heeft de goedkeuringsmodus gewijzigd naar ‘${newValue}’ (voorheen ‘${oldValue}’)`,
        archivedWorkspace: 'heeft deze workspace gearchiveerd',
        unarchivedWorkspace: 'heeft deze werkruimte gearchiveerd',
        upgradedWorkspace: 'heeft deze workspace geüpgraded naar het Control-abonnement',
        forcedCorporateUpgrade: `Deze werkruimte is geüpgraded naar het Control-abonnement. Klik <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">hier</a> voor meer informatie.`,
        downgradedWorkspace: 'heeft deze workspace teruggezet naar het Collect-abonnement',
        updatedAuditRate: (oldAuditRate: number, newAuditRate: number) =>
            `heeft het percentage rapporten dat willekeurig voor handmatige goedkeuring wordt doorgestuurd gewijzigd naar ${Math.round(newAuditRate * 100)}% (voorheen ${Math.round(oldAuditRate * 100)}%)`,
        updatedManualApprovalThreshold: (oldLimit: string, newLimit: string) =>
            `heeft de handmatige goedkeuringslimiet voor alle declaraties gewijzigd naar ${newLimit} (voorheen ${oldLimit})`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} categorieën`;
                case 'tags':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} labels`;
                case 'workflows':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} workflows`;
                case 'distance rates':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} afstandstarieven`;
                case 'accounting':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} boekhouding`;
                case 'Expensify Cards':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} Expensify Kaarten`;
                case 'travel invoicing':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} Geconsolideerde reisfacturatie`;
                case 'company cards':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} bedrijfskaarten`;
                case 'invoicing':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} facturatie`;
                case 'per diem':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} dagvergoeding`;
                case 'receipt partners':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} bonpartners`;
                case 'rules':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'}-regels`;
                case 'tax tracking':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} belastingregistratie`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} vereisen GPS of kaartinvoer voor afstandstarieven`;
                default:
                    return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} aanwezigheidsregistratie`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} automatisch betaalde goedgekeurde rapporten`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `stel de drempel voor automatisch betalen van goedgekeurde rapporten in op "${newLimit}"`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) =>
            `heeft de drempel voor automatisch betalen van goedgekeurde rapporten gewijzigd naar "${newLimit}" (voorheen "${oldLimit}")`,
        removedAutoPayApprovedReportsLimit: 'heeft de drempel voor automatische betaling van goedgekeurde rapporten verwijderd',
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover ? `heeft de standaardgoedkeurder gewijzigd in ${newApprover} (voorheen ${previousApprover})` : `heeft de standaardgoedkeurder gewijzigd in ${newApprover}`,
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
            let text = `heeft de goedkeuringsworkflow voor ${members} gewijzigd zodat zij rapporten indienen bij ${approver}`;
            if (wasDefaultApprover && previousApprover) {
                text += `(voorheen standaardgoedkeurder ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(voorheen standaardgoedkeurder)';
            } else if (previousApprover) {
                text += `(voorheen ${previousApprover})`;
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
                ? `heeft de goedkeuringsworkflow voor ${members} gewijzigd zodat rapporten worden ingediend bij de standaardgoedkeurder ${approver}`
                : `heeft de goedkeuringsworkflow voor ${members} gewijzigd zodat rapporten bij de standaardgoedkeurder worden ingediend`;
            if (wasDefaultApprover && previousApprover) {
                text += `(voorheen standaardgoedkeurder ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(voorheen standaardgoedkeurder)';
            } else if (previousApprover) {
                text += `(voorheen ${previousApprover})`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `heeft de goedkeuringsworkflow voor ${approver} gewijzigd om goedgekeurde rapporten door te sturen naar ${forwardsTo} (werd voorheen doorgestuurd naar ${previousForwardsTo})`
                : `heeft de goedkeuringsworkflow voor ${approver} gewijzigd om goedgekeurde rapporten door te sturen naar ${forwardsTo} (voorheen definitief goedgekeurde rapporten)`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `heeft de goedkeuringsworkflow voor ${approver} gewijzigd zodat goedgekeurde rapporten niet meer worden doorgestuurd (voorheen doorgestuurd naar ${previousForwardsTo})`
                : `heeft de goedkeuringsworkflow voor ${approver} gewijzigd zodat goedgekeurde rapporten niet meer worden doorgestuurd`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `heeft de naam van het factuurbedrijf gewijzigd naar ‘${newValue}’ (voorheen ‘${oldValue}’)` : `stel de bedrijfsnaam op de factuur in op ‘${newValue}’`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `heeft de bedrijfswebsite op de factuur gewijzigd naar "${newValue}" (voorheen "${oldValue}")` : `stel de bedrijfswebsite van de factuur in op "${newValue}"`,
        changedReimburser: (newReimburser: string, previousReimburser?: string) =>
            previousReimburser
                ? `heeft de gemachtigde betaler gewijzigd in „${newReimburser}” (voorheen „${previousReimburser}”)`
                : `heeft de gemachtigde betaler gewijzigd naar ‘${newReimburser}’`,
        updateReimbursementEnabled: (enabled: boolean) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} terugbetalingen`,
        updateCustomTaxName: (oldName: string, newName: string) => `de aangepaste belastingnaam gewijzigd in "${newName}" (voorheen "${oldName}")`,
        updateCurrencyDefaultTax: (oldName: string, newName: string) => `heeft het standaardbelastingtarief van de werkruimtevaluta gewijzigd in "${newName}" (voorheen "${oldName}")`,
        updateForeignCurrencyDefaultTax: (oldName: string, newName: string) => `heeft het standaardbelastingtarief voor vreemde valuta gewijzigd in '${newName}' (voorheen '${oldName}')`,
        addTax: (taxName: string) => `heeft de belasting ‘${taxName}’ toegevoegd`,
        deleteTax: (taxName: string) => `heeft de belasting ‘${taxName}’ verwijderd`,
        updateTax: (oldValue?: string | boolean | number, taxName?: string, updatedField?: string, newValue?: string | boolean | number) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `heeft de belasting "${oldValue}" hernoemd naar "${newValue}"`;
                }
                case 'code': {
                    return `heeft de belastingcode voor '${taxName}' gewijzigd van '${oldValue}' naar '${newValue}'`;
                }
                case 'rate': {
                    return `heeft het belastingtarief voor "${taxName}" gewijzigd van "${oldValue}" naar "${newValue}"`;
                }
                case 'enabled': {
                    return `${oldValue ? 'uitgeschakeld' : 'ingeschakeld'} de belasting "${taxName}"`;
                }
                default: {
                    return '';
                }
            }
        },
        setReceiptRequiredAmount: (newValue: string) => `stel het vereiste bonbedrag in op "${newValue}"`,
        changedReceiptRequiredAmount: (oldValue: string, newValue: string) => `heeft het vereiste bonbedrag gewijzigd naar "${newValue}" (voorheen "${oldValue}")`,
        removedReceiptRequiredAmount: (oldValue: string) => `vereiste bedrag op verwijderde bon (voorheen “${oldValue}”)`,
        setItemizedReceiptRequiredAmount: (newValue: string) => `stel het vereiste bedrag voor de gespecificeerde bon in op "${newValue}"`,
        changedItemizedReceiptRequiredAmount: (oldValue: string, newValue: string) =>
            `heeft het vereiste bedrag voor gespecificeerde bonnen gewijzigd naar "${newValue}" (voorheen "${oldValue}")`,
        removedItemizedReceiptRequiredAmount: (oldValue: string) => `vereist bedrag voor gespecificeerde bon verwijderd (voorheen "${oldValue}")`,
        setMaxExpenseAmount: (newValue: string) => `maximumbedrag voor uitgave instellen op "${newValue}"`,
        changedMaxExpenseAmount: (oldValue: string, newValue: string) => `maximale onkostensom gewijzigd naar "${newValue}" (voorheen "${oldValue}")`,
        removedMaxExpenseAmount: (oldValue: string) => `maximaal bedrag voor uitgave verwijderd (voorheen "${oldValue}")`,
        setMaxExpenseAge: (newValue: string) => `stel maximale leeftijd uitgave in op "${newValue}" dagen`,
        changedMaxExpenseAge: (oldValue: string, newValue: string) => `maximale uitgaafleeftijd gewijzigd naar "${newValue}" dagen (voorheen "${oldValue}")`,
        removedMaxExpenseAge: (oldValue: string) => `maximale onkostendatum verwijderd (voorheen "${oldValue}" dagen)`,
        updateCategories: (count: number) => `${count} categorieën bijgewerkt`,
        updateTagList: (tagListName: string) => `tags op de lijst "${tagListName}" bijgewerkt`,
        updateTagListRequired: (tagListsName: string, isRequired: boolean) => `heeft taglijst "${tagListsName}" gewijzigd naar ${isRequired ? 'vereist' : 'niet vereist'}`,
        importTags: 'geïmporteerde labels uit een spreadsheet',
        deletedAllTags: 'alle tags verwijderd',
        updateCustomUnitDefaultCategory: (customUnitName: string, newValue?: string, oldValue?: string) =>
            `heeft de standaardcategorie voor ${customUnitName} gewijzigd in „${newValue}” ${oldValue ? `(eerder "${oldValue}")` : ''}`,
        importCustomUnitRates: (customUnitName: string) => `geïmporteerde tarieven voor aangepaste eenheid "${customUnitName}"`,
        updateCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, customUnitSubRateName: string, oldValue: string, newValue: string, updatedField: string) =>
            `heeft "${customUnitName}" tarief "${customUnitRateName}" subtarief "${customUnitSubRateName}" ${updatedField} gewijzigd naar "${newValue}" (voorheen "${oldValue}")`,
        removedCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, removedSubRateName: string) =>
            `heeft subtarief „${removedSubRateName}” verwijderd uit tarief „${customUnitRateName}” van eenheid „${customUnitName}”`,
        addBudget: (frequency: string, entityName: string, entityType: string, shared?: string, individual?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `met een meldingsdrempel van "${notificationThreshold}%"` : '';
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `heeft ${frequency} individueel budget „${individual}” en ${frequency} gedeeld budget „${shared}”${thresholdSuffix} toegevoegd aan de ${entityType} „${entityName}”`;
            }
            if (typeof individual !== 'undefined') {
                return `heeft ${frequency} individueel budget van „${individual}”${thresholdSuffix} toegevoegd aan de ${entityType} „${entityName}”`;
            }
            return `heeft ${frequency} gedeeld budget van "${shared}"${thresholdSuffix} toegevoegd aan de ${entityType} "${entityName}"`;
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
                changesList.push(`budgetfrequentie gewijzigd naar "${newFrequency}" (voorheen "${oldFrequency}")`);
            }
            if (sharedChanged) {
                changesList.push(`totaalwerkruimtebudget gewijzigd naar ‘${newShared}’ (voorheen ‘${oldShared}’)`);
            }
            if (individualChanged) {
                changesList.push(`individueel budget gewijzigd naar „${newIndividual}” (voorheen „${oldIndividual}”)`);
            }
            if (thresholdChanged) {
                changesList.push(`meldingsdrempel gewijzigd naar "${newNotificationThreshold}%" (voorheen "${oldNotificationThreshold}%")`);
            }
            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `budget bijgewerkt voor de ${entityType} "${entityName}"`;
            }
            if (changesList.length === 1) {
                if (frequencyChanged) {
                    return `heeft de budgetfrequentie voor de ${entityType} "${entityName}" gewijzigd naar "${newFrequency}" (voorheen "${oldFrequency}")`;
                }
                if (sharedChanged) {
                    return `totaalwerkruimtebudget voor de ${entityType} "${entityName}" gewijzigd naar "${newShared}" (voorheen "${oldShared}")`;
                }
                if (individualChanged) {
                    return `individueel budget voor de ${entityType} „${entityName}” gewijzigd naar „${newIndividual}” (voorheen „${oldIndividual}”)`;
                }
                return `meldingsdrempel voor de ${entityType} „${entityName}” gewijzigd naar „${newNotificationThreshold}%” (voorheen „${oldNotificationThreshold}%”)`;
            }
            return `bijgewerkt budget voor de ${entityType} "${entityName}": ${changesList.join('; ')}`;
        },
        deleteBudget: (entityType: string, entityName: string, frequency?: string, individual?: string, shared?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `met een meldingsdrempel van "${notificationThreshold}%"` : '';
            if (shared && individual) {
                return `heeft ${frequency} gedeeld budget van „${shared}” en individueel budget van „${individual}”${thresholdSuffix} verwijderd uit de ${entityType} „${entityName}”`;
            }
            if (shared) {
                return `heeft ${frequency} gedeeld budget van ‘${shared}’${thresholdSuffix} verwijderd uit de ${entityType} ‘${entityName}’`;
            }
            if (individual) {
                return `heeft ${frequency} individueel budget van „${individual}”${thresholdSuffix} verwijderd uit de ${entityType} „${entityName}”`;
            }
            return `heeft budget verwijderd uit de ${entityType} "${entityName}"`;
        },
        updatedTimeEnabled: (enabled?: boolean) => {
            return `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} tijdregistratie`;
        },
        updatedTimeRate: (newRate?: string, oldRate?: string) => {
            return `uurloon gewijzigd naar ‘${newRate}’ (voorheen ‘${oldRate}’)`;
        },
        addedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `heeft ‘${prohibitedExpense}’ toegevoegd aan verboden uitgaven`,
        removedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `heeft „${prohibitedExpense}” verwijderd uit verboden uitgaven`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `heeft de kantoorlocatie "${name}" (${address}) toegevoegd`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `heeft de kantoorlokatie “${oldName}” gewijzigd in “${newName}”`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `heeft het adres van kantoorlocatie "${name}" gewijzigd naar "${newAddress}" (voorheen "${oldAddress}")`,
            setAsPrimary: ({name}: {name: string}) => `stel de kantoorlocatie "${name}" in als primair`,
            setCompanyAddressAsPrimary: 'stel het bedrijfsadres in als primair',
            removed: ({name}: {name: string}) => `heeft de kantoorlocatie "${name}" verwijderd`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `heeft de kantoorlokatie van ${displayName} gewijzigd naar ${officeLocation} (voorheen ${previousOfficeLocation})`,
            quotedName: ({name}: {name: string}) => `‘${name}’`,
            companyAddress: 'het bedrijfsadres',
            primaryOffice: 'het primaire kantoor',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `stel de standaard werkregeling in op ${arrangement}`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) =>
                `heeft de standaardwerkregeling gewijzigd naar ${arrangement} (voorheen ${previousArrangement})`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) => `heeft woon-werkverkeer wijzigen in een vaste afstand per declaratie (voorheen ${previousMethod})`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) =>
                `uitsluiten van woon-werkverkeer gewijzigd naar berekenen op basis van huis en kantoor (voorheen ${previousMethod})`,
            previousMethod: {disabled: 'woon-werkverkeer niet uitsluiten', fixedDistance: 'vast bedrag per declaratie', homeAndOffice: 'thuis en kantoor'},
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `stel vaste afstandsuitsluiting in op ${formattedDistance} per declaratie`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `vaste afstandsuitsluiting gewijzigd naar ${formattedNewDistance} per declaratie (voorheen ${formattedOldDistance})`,
            disabled: 'woon-werkverkeer uitsluiten voor afstandstarieven uitgeschakeld',
        },
        updatedReimbursementChoice: (newReimbursementChoice: string, oldReimbursementChoice: string) =>
            `vergoedingsmethode gewijzigd naar ‘${newReimbursementChoice}’ (voorheen ‘${oldReimbursementChoice}’)`,
        setAutoJoin: ({enabled}: {enabled: boolean}) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} vooraf goedkeuren van werkruimte-toevoegingsverzoeken`,
        updatedDefaultTitle: (newDefaultTitle: string, oldDefaultTitle: string) => `heeft aangepaste rapportnaamformule gewijzigd in "${newDefaultTitle}" (voorheen "${oldDefaultTitle}")`,
        updatedOwnership: (oldOwnerEmail: string, oldOwnerName: string, policyName: string) => `heeft het eigendom van ${policyName} overgenomen van ${oldOwnerName} (${oldOwnerEmail})`,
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
            `Let op! Deze workspace heeft een ${budgetFrequency}-budget van '${budgetAmount}' voor de ${budgetTypeForNotificationMessage} '${budgetName}'. ${userEmail} zit momenteel op ${approvedReimbursedClosedSpend}, wat meer is dan ${thresholdPercentage}% van het budget. Er staat ook nog ${awaitingApprovalSpend} in afwachting van goedkeuring en ${unsubmittedSpend} dat nog niet is ingediend, voor een totaal van ${totalSpend}.${summaryLink ? `<a href="${summaryLink}">Hier is een rapport</a> met al die uitgaven voor jouw administratie!` : ''}`,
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
            `Let op! Deze workspace heeft een ${budgetFrequency}-budget van ‘${budgetAmount}’ voor de ${budgetTypeForNotificationMessage} ‘${budgetName}’. Je zit nu op ${approvedReimbursedClosedSpend}, wat meer is dan ${thresholdPercentage}% van het budget. Er staat ook nog ${awaitingApprovalSpend} in afwachting van goedkeuring en ${unsubmittedSpend} is nog niet ingediend, voor een totaal van ${totalSpend}. ${summaryLink ? `<a href="${summaryLink}">Hier is een rapport</a> met al die onkosten voor je administratie!` : ''}`,
        addedCardFeed: (feedName: string) => `kaartfeed ‘${feedName}’ toegevoegd`,
        removedCardFeed: (feedName: string) => `kaartfeed "${feedName}" verwijderd`,
        renamedCardFeed: (newName: string, oldName: string) => `kaartfeed hernoemd naar ‘${newName}’ (voorheen ‘${oldName}’)`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `heeft ${feedName ? `"${feedName}" ` : ''}bedrijfskaart eindigend op ${cardLastFour} toegewezen aan ${email}`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `niet-toegewezen ${feedName ? `"${feedName}" ` : ''}bedrijfskaart van ${email} eindigend op ${cardLastFour}`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) =>
            `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} kaarthouders om kaarttransacties te verwijderen voor kaartfeed "${feedName}"`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `heeft de einddag van de afrekenperiode van kaartfeed "${feedName}" gewijzigd${newValue ? ` naar "${newValue}"` : ''}${previousValue ? ` (voorheen "${previousValue}")` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `heeft de instelling voor vergoedbaar van kaartfeed "${feedName}"${newValue ? ` naar "${newValue}"` : ''}${previousValue ? ` (eerder "${previousValue}")` : ''}`,
        addedReportField: (fieldType: string, fieldName?: string, defaultValue?: string) =>
            `heeft ${fieldType}-rapportveld "${fieldName}" toegevoegd${defaultValue ? ` met standaardwaarde "${defaultValue}"` : ''}`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `heeft de standaarduitgavencategorie voor ‘${mccGroupName}’ gewijzigd in ‘${newCategory}’ (voorheen ‘${oldCategory}’)`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `vereiste ${enabled ? 'ingeschakeld' : 'uitgeschakeld'} voor bedrijfskaarttransacties`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) => (title ? `heeft de agentregel ‘${title}’ toegevoegd: ${prompt}` : `heeft een agentregel toegevoegd: ${prompt}`),
            updated: ({title, prompt}: {title: string; prompt: string}) =>
                title ? `heeft de agentregel ‘${title}’ bijgewerkt naar: ${prompt}` : `heeft een agentregel bijgewerkt naar: ${prompt}`,
            deleted: ({title}: {title: string}) => (title ? `heeft de agentregel ‘${title}’ verwijderd` : 'heeft een agentregel verwijderd'),
        },
        addedRule: 'heeft een regel toegevoegd',
        updatedRule: 'heeft een regel bijgewerkt',
        removedRule: 'heeft een regel verwijderd',
        expensifyCardRule: {
            actionVerb: {block: 'geblokkeerd', allow: 'toegestaan'},
            amountOperator: {over: 'over', under: 'onder'},
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `bedragen ${operator} ${amount}`,
            theCard: 'de kaart',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 kaart',
                other: `${count} kaarten`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` op ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `besteedregel verwijderd van ${cards}`,
            restrictionVerb: {block: 'blokkeren', allow: 'alleen toestaan'},
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) =>
                    `heeft bestedingsregel gewijzigd van ${fromAction} naar ${toAction} op ${cards}`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'uitgavenregel toegepast op 1 extra kaart',
                    other: `uitgavenregel toegepast op ${count} extra kaarten`,
                }),
                phraseVerb: {added: 'toegevoegd', removed: 'verwijderd', changed: 'gewijzigd', set: 'instellen', applied: 'toegepast'},
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} handelaar '${value}'` : `handelaar '${value}'`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} verkoper gewijzigd van '${oldValue}' naar '${newValue}'` : `handelaar van '${oldValue}' naar '${newValue}'`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) =>
                    adjective !== '' ? `${adjective} uitgavencategorie '${value}'` : `uitgavencategorie ‘${value}’`,
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `‘${value}’`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} uitgavencategorie van '${oldValue}' naar '${newValue}'` : `uitgavencategorie van '${oldValue}' naar '${newValue}'`,
                bodyMaxAmount: 'maximum bedrag',
                bodyMaxAmountSet: ({value}: {value: string}) => `maximumbedrag tot ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `maximumbedrag van ${oldValue} naar ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'bestedingsregel naar 1 extra kaart',
                    other: `bestedingsregel naar ${count} extra kaarten`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `bestedingsregel van ${cards}`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${content} op ${cards}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `${content} van ${cards}`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} valuta '${value}'` : `valuta '${value}'`),
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} valuta van '${oldValue}' naar '${newValue}'` : `valuta van '${oldValue}' naar '${newValue}'`,
                bodyCurrencyRestriction: 'de valutabeperking',
            },
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `valuta's ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `valuta’s niet in ${currencies}`,
        },
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `heeft het standaardbelastingtarief van de categorie "${categoryName}" gewijzigd naar "${newTax}" (voorheen "${oldTax}")`,
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `heeft tarief „${rateName}” van ${rateValue} toegevoegd`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) => `tarief "${rateName}" van ${rateValue} toegevoegd, geldig vanaf ${startDate}`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `heeft tarief „${rateName}” van ${rateValue} toegevoegd, geldig tot ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `heeft tarief "${rateName}" van ${rateValue} toegevoegd, geldig van ${startDate} - ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `, met ${taxReclaimableAmount} terugvorderbare belasting onder "${taxRateName}"`,
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) =>
            `heeft het kilometertarief "${rateName}" bijgewerkt zodat het geldt van ${newDateRange} (voorheen ${oldDateRange})`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `vanaf ${date}`,
        customUnitRateDateRangeUntilEnd: (date: string) => `tot ${date}`,
        customUnitRateDateRangeAllDates: () => `voor alle data`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `overzicht gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `valuta gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `leden gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 rapportveld gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `${count} rapportvelden gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `boekhoudinstellingen gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) => `instelling bonpartner gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `HR-instellingen gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 categorie gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `${count} categorieën gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 label gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `${count} tags gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 belastingtarief gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `heeft ${count} btw-tarieven gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) => `tijdregistratie-instellingen gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `gekopieerde workflows van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `regels gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 leveranciersregel gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `heeft ${count} leveranciersregels gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 kilometervergoeding gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `heeft ${count} kilometertarieven gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 dagvergoeding gekopieerd uit <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `${count} dagvergoedingen gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `factuurinstellingen gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `reiskosteninstellingen gekopieerd van <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
        },
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} het automatisch categoriseren van nieuwe uitgaven`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} de vereiste voor uitgavencategorisatie`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} de vereiste voor het taggen van uitgaven`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `heeft de wisselkoerskostinstelling bijgewerkt naar ‘${preferenceLabel}’`,
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `heeft de deelnemers van categorie "${categoryName}" gewijzigd naar ${newValue ? 'verplicht' : 'niet verplicht'} (voorheen ${newValue ? 'niet verplicht' : 'verplicht'})`;
        },
        updatedAutoHarvesting: (enabled: boolean) => `${enabled ? 'ingeschakeld' : 'uitgeschakeld'} inzendingen`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `je schermnaam bijgewerkt naar ${newName} (voorheen "${oldName}"). <a href="${editProfileURL}">Bewerk dit in je profiel</a>`,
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
                ? `heeft de fiatteringsworkflow voor ${member} gewijzigd zodat rapporten boven ${limit} worden doorgestuurd naar ${approver}`
                : `stel de goedkeuringsworkflow voor ${member} in om rapporten boven ${limit} door te sturen naar ${approver}`;
            if (previousApprover && previousLimit) {
                text += ` (voorheen doorgestuurde rapporten boven ${previousLimit} naar ${previousApprover})`;
            } else if (previousApprover) {
                text += ` (eerder doorgestuurd naar ${previousApprover})`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `heeft de goedkeuringsworkflow voor ${member} gewijzigd zodat rapporten boven ${previousLimit} niet meer worden doorgestuurd (werd eerder doorgestuurd naar ${previousApprover})`
                : `heeft de goedkeuringsworkflow voor ${member} gewijzigd zodat rapporten boven ${previousLimit} niet meer worden doorgestuurd`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `heeft de goedkeuringsworkflow voor ${member} gewijzigd om rapporten boven ${limit} door te sturen (voorheen ${previousLimit})`,
        updatedMemberTravelAccess: ({displayName, canUseTravel}: {displayName: string; canUseTravel: boolean}) =>
            canUseTravel ? `heeft reisboekingen ingeschakeld voor ${displayName}` : `heeft reisreserveringen uitgezet voor ${displayName}`,
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `heeft de werkregeling van ${displayName} gewijzigd naar ${newArrangement} (voorheen ${oldArrangement})`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `heeft de standaardwerkregeling gewijzigd naar ${newArrangement} (voorheen ${oldArrangement})`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? 'heeft het onkostendeclaratiebeleid-document vervangen' : 'heeft een onkostendeclaratiebeleid-document toegevoegd';
            return overviewURL ? `${message} in <a href="${overviewURL}">Werkruimte &gt; Overzicht</a>` : message;
        },
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `heeft "Voorkom dat niet-vergoedbare rapporten als betaald worden gemarkeerd" bijgewerkt naar "${newValue === 'true' ? 'Ingeschakeld' : 'Uitgeschakeld'}" (voorheen "${oldValue === 'true' ? 'Ingeschakeld' : 'Uitgeschakeld'}")`,
        addedExpensifyCardFeed: (feedName: string) => `"${feedName}" Expensify Kaart-feed toegevoegd`,
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `stel de tijdzone van de werkruimte in op "${newValue}"`;
            }
            return `heeft de tijdzone van de werkruimte bijgewerkt naar "${newValue}" (voorheen "${oldValue}")`;
        },
    },
    roomMembersPage: {
        memberNotFound: 'Lid niet gevonden.',
        useInviteButton: 'Om een nieuw lid voor de chat uit te nodigen, gebruik de uitnodigingsknop hierboven.',
        notAuthorized: `Je hebt geen toegang tot deze pagina. Als je probeert deze ruimte te joinen, vraag dan gewoon een lid van de ruimte om je toe te voegen. Iets anders aan de hand? Neem contact op met ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `Het lijkt erop dat deze ruimte is gearchiveerd. Voor vragen kun je contact opnemen met ${CONST.EMAIL.CONCIERGE}.`,
        removeMembersPrompt: ({memberName}: {memberName: string}) => ({
            one: `Weet je zeker dat je ${memberName} uit de chatruimte wilt verwijderen?`,
            other: 'Weet je zeker dat je de geselecteerde leden uit de ruimte wilt verwijderen?',
        }),
        error: {
            genericAdd: 'Er is een probleem opgetreden bij het toevoegen van dit kamerlid',
        },
    },
    newTaskPage: {
        assignTask: 'Taak toewijzen',
        assignMe: 'Aan mij toewijzen',
        confirmTask: 'Taak bevestigen',
        confirmError: 'Voer een titel in en selecteer een bestemmingslocatie om te delen',
        descriptionOptional: 'Beschrijving (optioneel)',
        pleaseEnterTaskName: 'Voer een titel in',
        pleaseEnterTaskDestination: 'Selecteer waar je deze taak wilt delen',
    },
    task: {
        task: 'Taak',
        title: 'Titel',
        description: 'Beschrijving',
        assignee: 'Toegewezene',
        completed: 'Voltooid',
        action: 'Voltooien',
        messages: {
            created: (title: string) => `taak voor ${title}`,
            completed: 'gemarkeerd als voltooid',
            canceled: 'verwijderde taak',
            reopened: 'gemarkeerd als onvolledig',
            error: 'Je hebt geen toestemming om deze actie uit te voeren',
        },
        markAsComplete: 'Markeren als voltooid',
        markAsIncomplete: 'Markeren als onvolledig',
        assigneeError: 'Er is een fout opgetreden bij het toewijzen van deze taak. Probeer een andere toegewezene.',
        genericCreateTaskFailureMessage: 'Er is een fout opgetreden bij het maken van deze taak. Probeer het later opnieuw.',
        deleteTask: 'Taak verwijderen',
        deleteConfirmation: 'Weet je zeker dat je deze taak wilt verwijderen?',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `Supportticket, ${date}: ${customer} en ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `Hoi, ik ben ${supportRep}, en ik help je totdat dit helemaal is opgelost. Als je de details al met ons hebt gedeeld, bekijk ik die eerst voordat ik reageer, zodat je jezelf niet hoeft te herhalen. Als dit een nieuw probleem is, laat me dan weten waarmee je hulp nodig hebt.`,
        checkboxTooltip: 'Je supportmedewerker vinkt dit aan zodra het is opgelost.',
        genericCreateSupportTicketFailureMessage: 'We konden dit supportticket niet aanmaken. Sluit deze foutmelding en probeer het opnieuw.',
        noSupportRepAvailable: 'Er zijn momenteel geen supportmedewerkers beschikbaar. Je kunt Concierge nog steeds een bericht sturen voor hulp.',
        fallbackTitle: 'Supportticket',
        resolved: 'Dit supportticket is opgelost.',
        surveyPrompt: 'Hoe was je ervaring met de ondersteuning?',
        great: 'Geweldig',
        poor: 'Slecht',
        reopenTicket: 'Ticket opnieuw openen',
    },
    statementPage: {
        title: (year: number | string, monthName: string) => `Overzicht van ${monthName} ${year}`,
        notReadySubtitle: 'Dit overzicht is beschikbaar zodra de maand is afgelopen.',
    },
    keyboardShortcutsPage: {
        title: 'Sneltoetsen',
        subtitle: 'Bespaar tijd met deze handige sneltoetsen:',
        shortcuts: {
            openShortcutDialog: 'Opent het sneltoetsenvenster',
            markAllMessagesAsRead: 'Markeer alle berichten als gelezen',
            escape: 'Dialogvensters sluiten',
            search: 'Zoekvenster openen',
            newChat: 'Nieuw chatscherm',
            copy: 'Opmerking kopiëren',
            openDebug: 'Dialoogvenster testvoorkeuren openen',
            expenseReportSearch: 'Onkostendeclaraties zoeken',
            goToWorkspace: 'Ga naar de werkruimte van het huidige rapport',
        },
    },
    guides: {
        screenShare: 'Scherm delen',
        screenShareRequest: 'Expensify nodigt je uit voor een schermdeling',
    },
    search: {
        resultsAreLimited: 'Zoekresultaten zijn beperkt.',
        viewResults: 'Resultaten bekijken',
        applyFilters: 'Filters toepassen',
        appliedFilters: 'Toegepaste filters',
        resetFilters: 'Filters resetten',
        searchResults: {
            tooManyKeywords: `Je zoekopdracht bevat te veel trefwoorden. Gebruik maximaal ${CONST.SEARCH.MAX_KEYWORD_TOKENS} trefwoorden en probeer het opnieuw.`,
            unsupportedGrouping: 'Deze zoekopdracht ondersteunt geen groepering of grafiekweergave. Verwijder de groepering en gebruik de tabelweergave.',
            invalidReportID: 'Voer een geldige rapport-ID in. Gebruik status:unreported om niet-gerapporteerde uitgaven te zoeken.',
            unsupportedFilter: 'Het filter "is:" wordt niet ondersteund voor deze zoekopdracht. Gebruik status:unreported om niet-gerapporteerde uitgaven te zoeken.',
            unsupportedFilterForType: 'Een of meer filters worden niet ondersteund voor deze zoekopdracht.',
            emptyResults: {
                title: 'Niets om weer te geven',
                subtitle: `Probeer je zoekcriteria aan te passen of iets te maken met de knop +.`,
            },
            emptyExpenseResults: {
                title: 'Nog geen uitgaven',
                subtitle: 'Maak een uitgave aan of maak een testrit met Expensify om meer te leren.',
                subtitleWithOnlyCreateButton: 'Gebruik de groene knop hieronder om een uitgave aan te maken.',
            },
            emptyReportResults: {
                title: 'Nog geen rapporten',
                subtitle: 'Maak een rapport of probeer Expensify uit om meer te weten te komen.',
                subtitleWithOnlyCreateButton: 'Gebruik de groene knop hieronder om een rapport te maken.',
            },
            emptyInvoiceResults: {
                title: 'Nog geen facturen',
                subtitle: 'Stuur een factuur of maak een testrit met Expensify om meer te weten te komen.',
                subtitleWithOnlyCreateButton: 'Gebruik de groene knop hieronder om een factuur te versturen.',
                subtitleCannotSend: 'Je hebt een werkruimte met Invoices ingeschakeld nodig om facturen te versturen.',
                subtitleCannotSendWithTestDrive: 'Je hebt een werkruimte met Invoices ingeschakeld nodig om facturen te versturen. Maak een testrit met Expensify om meer te weten te komen.',
            },
            emptyTripResults: {title: 'Nog geen reizen', subtitle: 'Begin met het boeken van je eerste reis hieronder.', buttonText: 'Boek een reis'},
            emptySubmitResults: {
                title: 'Geen uitgaven om in te dienen',
                subtitle: 'Alles is in orde. Maak een ererondje!',
                buttonText: 'Rapport maken',
            },
            emptyApproveResults: {
                title: 'Geen declaraties om goed te keuren',
                subtitle: 'Nul uitgaven. Maximale chill. Goed gedaan!',
            },
            emptyPayResults: {
                title: 'Geen uitgaven om te betalen',
                subtitle: 'Gefeliciteerd! Je hebt de finish gehaald.',
            },
            emptyExportResults: {
                title: 'Geen uitgaven om te exporteren',
                subtitle: 'Tijd om rustig aan te doen, goed gedaan.',
            },
            emptyStatementsResults: {
                title: 'Geen uitgaven om weer te geven',
                subtitle: 'Geen resultaten. Pas je filters aan en probeer het opnieuw.',
            },
            emptyViolationSnapshotResults: {
                subtitle: (formattedDate: string) => `Overtredingen worden alleen bijgehouden vanaf ${formattedDate}. Probeer je datumfilters aan te passen.`,
            },
            emptyUnapprovedResults: {
                title: 'Geen declaraties om goed te keuren',
                subtitle: 'Nul uitgaven. Maximale chill. Goed gedaan!',
            },
            staleResults: {title: 'Vernieuwen nodig', subtitle: 'Deze pagina is verouderd, vernieuw om de laatste versie te zien', buttonText: 'Verversen'},
            emptyMissingReceiptResults: {title: 'Geen ontbrekende bonnetjes', subtitle: 'Elke concept- en openstaande kaartuitgave heeft een bon.'},
            emptyOutOfPolicyResults: {title: 'Geen declaraties buiten het beleid', subtitle: 'Er zijn in de afgelopen 30 dagen geen onkosten met een beleidsfout goedgekeurd.'},
        },
        columns: 'Kolommen',
        editColumns: 'Kolommen bewerken',
        resetColumns: 'Kolommen opnieuw instellen',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `Kolomopties voor ${columnName}`,
            sortAscending: 'Oplopend sorteren',
            sortDescending: 'Aflopend sorteren',
            pinLeft: 'Links vastzetten',
            pinRight: 'Rechts vastzetten',
            unpin: 'Losmaken',
            hideColumn: 'Kolom verbergen',
            resetColumnSizes: 'Kolombreedtes opnieuw instellen',
        },
        groupColumns: 'Kolommen groeperen',
        expenseColumns: 'Onkostencolommen',
        saveView: 'Weergave opslaan',
        deleteSavedSearch: 'Opgeslagen zoekopdracht verwijderen',
        deleteSavedSearchConfirm: 'Weet je zeker dat je deze zoekopdracht wilt verwijderen?',
        searchName: 'Zoeknaam',
        savedSearchesMenuItemTitle: 'Opgeslagen',
        savedSearchesEmptyState: {
            title: 'Geen opgeslagen weergaven',
            subtitle: 'Filter je uitgaven of rapporten en sla daarna de weergave op om die hier terug te vinden.',
            goToExpenses: 'Ga naar uitgaven',
        },
        mySavedSearch: 'Mijn uitgaven',
        urlCopied: 'URL gekopieerd',
        groupedExpenses: 'gegroepeerde uitgaven',
        bulkActions: {
            editMultiple: 'Meerdere bewerken',
            editMultipleTitle: 'Meerdere uitgaven bewerken',
            editFinalizedExpensesTitle: 'Afgeronde uitgaven bewerken?',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `1 van de ${total} uitgaven die je hebt geselecteerd staat op een goedgekeurd of betaald rapport. Je staat op het punt een afgeronde uitgave te bewerken. Weet je het zeker?`,
                other: `${count} van de ${total} uitgaven die je hebt geselecteerd staan op goedgekeurde of betaalde rapporten. Je staat op het punt afgeronde uitgaven te bewerken. Weet je het zeker?`,
            }),
            editMultipleDescription: 'Wijzigingen worden toegepast op alle geselecteerde uitgaven en overschrijven eerder ingestelde waarden.',
            approve: 'Goedkeuren',
            unapprove: 'Goedkeuring intrekken',
            unapproveExportedReportsWarning: ({count}: {count: number}) => ({
                one: '1 van deze rapporten is al geëxporteerd naar een boekhoudintegratie. Het wijzigen ervan kan leiden tot gegevensafwijkingen. Weet je zeker dat je de goedkeuring wilt intrekken?',
                other: `${count} van deze rapporten zijn al geëxporteerd naar een boekhoudintegratie. Het wijzigen ervan kan leiden tot gegevensafwijkingen. Weet je zeker dat je de goedkeuring wilt intrekken?`,
            }),
            unapproveMayIncludeExportedReportsWarning:
                'Sommige van deze rapporten zijn mogelijk al geëxporteerd naar een boekhoudintegratie. Het wijzigen ervan kan leiden tot gegevensafwijkingen. Weet je zeker dat je de goedkeuring wilt intrekken?',
            pay: 'Betalen',
            delete: 'Verwijderen',
            hold: 'Vasthouden',
            unhold: 'Blokkering opheffen',
            reject: 'Afwijzen',
            duplicateExpense: () => ({
                one: 'Declaratie dupliceren',
                other: 'Declaraties dupliceren',
            }),
            noOptionsAvailable: 'Geen opties beschikbaar voor de geselecteerde groep onkosten.',
            undelete: 'Terugzetten',
            duplicateReport: () => ({
                one: 'Rapport dupliceren',
                other: 'Rapporten dupliceren',
            }),
        },
        expensifyCardStatementPDF: {
            title: 'Afschrift downloaden',
            oneFeedAtATime: 'Selecteer afrekeningen van telkens slechts één Expensify Card-feed.',
        },
        filtersHeader: 'Filters',
        filters: {
            requiredWithViolationFilter: 'Vereist bij overtredingsfilter',
            notAvailableWithViolationFilter: 'Niet beschikbaar bij overtredingsfilter',
            date: {
                before: (date?: string) => `Voor ${date ?? ''}`,
                after: (date?: string) => `Na ${date ?? ''}`,
                on: (date?: string) => `Op ${date ?? ''}`,
                customDate: 'Aangepaste datum',
                customRange: 'Aangepast bereik',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: 'Nooit',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: 'Vorige maand',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: 'Deze maand',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: 'Dit jaar',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: 'Laatste 12 maanden',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: 'Deze week',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: 'Vorige week',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: 'Dit kwartaal',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: 'Vorig kwartaal',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: 'Dit jaar',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: 'Vorig jaar',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: 'Laatste 30 dagen',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: 'Laatste 90 dagen',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: 'Laatste 6 maanden',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: 'Laatste afschrift',
                },
                customDay: 'Aangepaste dag',
            },
            describeSearch: {
                title: 'Beschrijf je zoekopdracht',
                description: 'Beschrijf welke uitgaven je wilt zien, dan passen wij automatisch de juiste filters toe.',
                inputLabel: 'Beschrijf je zoekopdracht',
                buttonText: 'Toepassen',
            },
            status: 'Status',
            keyword: 'Trefwoord',
            keywords: 'Trefwoorden',
            limit: 'Limiet',
            limitDescription: 'Stel een limiet in voor de resultaten van je zoekopdracht.',
            currency: 'Valuta',
            completed: 'Voltooid',
            amount: {
                lessThan: (amount?: string) => `Minder dan ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `Kleiner dan of gelijk aan ${amount ?? ''}`,
                greaterThan: (amount?: string) => `Groter dan ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `Groter dan of gelijk aan ${amount ?? ''}`,
                between: (greaterThan?: string, lessThan?: string) => {
                    if (greaterThan && lessThan) {
                        return `Tussen ${greaterThan} en ${lessThan}`;
                    }
                    return 'Tussen';
                },
                equalTo: (amount?: string) => `Gelijk aan ${amount ?? ''}`,
            },
            card: {
                expensify: 'Expensify',
                individualCards: 'Individuele kaarten',
                closedCards: 'Gesloten kaarten',
                cardFeeds: 'Kaartfeeds',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}: {cardFeedBankName: string; cardFeedLabel?: string}) =>
                    `Alle ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}: {cardFeedLabel?: string}) => `Alle geïmporteerde CSV-kaarten${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                travelBilling: 'Geconsolideerde reisfacturatie',
            },
            bankAccount: {banks: 'Bankrekeningen', closedBankAccounts: 'Gesloten bankrekeningen'},
            workspace: {active: 'Actief', archived: 'Gearchiveerd', selectAll: 'Alles selecteren'},
            reportField: (name: string, value: string) => `${name} is ${value}`,
            current: 'Huidig',
            past: 'Verleden',
            submitted: 'Ingediend',
            approved: 'Goedgekeurd',
            anyApproval: 'Elke goedkeuring',
            firstApprover: 'Eerste gemachtigde',
            firstApproved: 'Eerst goedgekeurd',
            paidBy: 'Betaald door',
            paid: 'Betaald',
            exported: 'Geëxporteerd',
            exportFailed: 'Export mislukt',
            posted: 'Gepost',
            withdrawn: 'Ingetrokken',
            billable: 'Factureerbaar',
            rejected: 'Afgekeurd',
            held: 'In de wacht',
            reimbursable: 'Vergoedbaar',
            purchaseCurrency: 'Aankoopvaluta',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: 'Oplopend',
                [CONST.SEARCH.SORT_ORDER.DESC]: 'Aflopend',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: 'Van',
                [CONST.SEARCH.GROUP_BY.CARD]: 'Kaart',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Opname-ID',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categorie',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Verkoper',
                [CONST.SEARCH.GROUP_BY.TAG]: 'Label',
                [CONST.SEARCH.GROUP_BY.DAY]: 'Dag',
                [CONST.SEARCH.GROUP_BY.MONTH]: 'Maand',
                [CONST.SEARCH.GROUP_BY.WEEK]: 'Week',
                [CONST.SEARCH.GROUP_BY.YEAR]: 'Jaar',
                [CONST.SEARCH.GROUP_BY.QUARTER]: 'Kwartaal',
                [CONST.SEARCH.GROUP_BY.APPROVER]: 'Fiatteur',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Overtreding',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Betaald door',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Workflowfase',
                [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Afgehandeld door',
            },
            feed: 'Feed',
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Expensify Kaart',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: 'Terugbetaling',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: 'Geconsolideerde reisfacturatie',
            },
            is: 'Is',
            has: {submittedViolation: 'Ingediende overtreding', approvedViolation: 'Goedgekeurde schending'},
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: 'Verzenden',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: 'Goedkeuren',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: 'Betalen',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: 'Exporteren',
            },
            filterType: {label: 'Filtertype', has: {positive: 'heeft', negative: 'heeft niet'}, is: {positive: 'is', negative: 'is niet'}},
            merchant: {
                matchType: 'Overeenkomsttype',
                contains: (merchant?: string) => (merchant ? `Bevat "${merchant}"` : 'Bevat'),
                equalTo: (merchant?: string) => (merchant ? `Gelijk aan "${merchant}"` : 'Gelijk aan'),
            },
            created: 'Aangemaakt',
            createdDate: 'Aanmaakdatum',
            transactionStatus: {
                label: 'Transactiestatus',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: 'In behandeling',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: 'Geboekt',
                hint: 'Alleen van toepassing op kaarttransacties.',
            },
            searchFilters: 'Zoekfilters',
            noFiltersSelected: 'Geen filters geselecteerd',
            anySubmission: 'Iedere inzending',
            travelType: {
                label: 'Reistype',
                [CONST.SEARCH.TRAVEL_TYPE.FLIGHT]: 'Vlucht',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL]: 'Hotel',
                [CONST.SEARCH.TRAVEL_TYPE.CAR]: 'Autoverhuur',
                [CONST.SEARCH.TRAVEL_TYPE.TRAIN]: 'Trein',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL_BLOCK]: 'Hotelblok',
            },
            travelPlatform: {
                label: 'Reisplatform',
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
                [CONST.SEARCH.TRAVEL_PLATFORM.OTHER]: 'Overig',
            },
        },
        display: {
            label: 'Weergave',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `Weergave (${count})` : 'Weergave'),
            sortBy: 'Sorteren op',
            sortOrder: 'Sorteervolgorde',
            groupBy: 'Groeperen op',
            limitResults: 'Resultaten beperken',
        },
        has: 'Heeft',
        view: {
            label: 'Bekijken',
            table: 'Tabel',
            bar: 'Balk',
            line: 'Lijn',
            pie: 'Cirkeldiagram',
        },
        moneyRequestReport: {emptyStateTitle: 'Nog geen uitgaven', accessPlaceHolder: 'Open voor details'},
        noCategory: 'Geen categorie',
        noMerchant: 'Geen handelaar',
        noTag: 'Geen tag',
        noVendor: 'Geen leverancier',
        expenseType: 'Onkostentype',
        receiptType: 'Bontype',
        violation: 'Overtreding',
        receiptTypeValues: {
            ereceipt: 'eBon',
            itemized: 'Gespecificeerd',
            hotel: 'Hotel',
        },
        withdrawalType: 'Type opname',
        recentSearches: 'Recente zoekopdrachten',
        recentChats: 'Recente chats',
        serverResults: 'Zoekresultaten',
        searchIn: 'Zoeken in',
        askConcierge: (message: string) => `Vraag Concierge: “${message}”`,
        goTo: ({destination}: {destination: string}) => `Ga naar ${destination}`,
        searchPlaceholder: 'Zoek iets...',
        suggestions: 'Suggesties',
        suggestionsAvailable: (
            {
                count,
            }: {
                count: number;
            },
            query = '',
        ) => ({
            one: `Suggesties beschikbaar${query ? ` voor ${query}` : ''}. ${count} resultaat.`,
            other: (resultCount: number) => `Suggesties beschikbaar${query ? ` voor ${query}` : ''}. ${resultCount} resultaten.`,
        }),
        exportSearchResults: {
            title: 'Export maken',
            description: 'Wow, dat zijn veel items! We bundelen ze, en Concierge stuurt je binnenkort een bestand.',
        },
        exportedTo: 'Geëxporteerd naar',
        exportIntegrationAccessibilityLabel: (name: string) => `${name}, integratie`,
        exportTemplateAccessibilityLabel: (name: string) => `${name}, exportsjabloon`,
        groupsSelected: () => ({
            one: '1 groep geselecteerd',
            other: (count: number) => `${count} groepen geselecteerd`,
        }),
        exportAll: {
            selectAllMatchingItems: 'Selecteer alle overeenkomende items',
            allMatchingItemsSelected: 'Alle overeenkomende items geselecteerd',
            selectAllOnThisPage: 'Selecteer alles op deze pagina',
        },
        errors: {
            pleaseSelectDatesForBothFromAndTo: 'Selecteer datums voor Van en Tot',
        },
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: 'Van',
            [CONST.SEARCH.GROUP_BY.CARD]: 'Kaarten',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Exporten',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categorieën',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Winkels',
            [CONST.SEARCH.GROUP_BY.TAG]: 'Tags',
            [CONST.SEARCH.GROUP_BY.DAY]: 'Dagen',
            [CONST.SEARCH.GROUP_BY.MONTH]: 'Maanden',
            [CONST.SEARCH.GROUP_BY.WEEK]: 'Weken',
            [CONST.SEARCH.GROUP_BY.YEAR]: 'Jaren',
            [CONST.SEARCH.GROUP_BY.QUARTER]: 'Kwartalen',
            [CONST.SEARCH.GROUP_BY.APPROVER]: 'Accordeerders',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Overtredingen',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Betalers',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Workflowfasen',
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Afgehandeld door',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'Ingediend',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'Goedgekeurd',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'Betaald',
        },
        spendOverTime: 'Uitgaven in de tijd',
        trip: {
            tripName: 'Reisnaam',
            traveler: 'Reiziger',
            status: {
                upcoming: 'Gepland',
                done: 'Afgerond',
                canceled: 'Geannuleerd',
                outstanding: 'Uitstaand',
                rejected: 'Afgewezen',
            },
        },
        tabs: {
            expenseReports: 'Declaraties',
            reports: 'Rapporten',
            myReports: 'Mijn rapporten',
            expenses: 'Declaraties',
            myExpenses: 'Mijn declaraties',
            submit: 'Concepten',
            approve: 'Moet worden goedgekeurd',
            pay: 'Klaar om te betalen',
            rejected: 'Afgekeurd',
            held: 'In de wacht',
            accounting: 'Boekhouding',
            export: 'Wachten op export',
            unapprovedCash: 'Kasverplichtingen',
            unapprovedCard: 'Kaartoplopende posten',
            statements: 'Kaartafschriften',
            reconciliation: 'Bankafstemming',
            insights: 'Inzichten',
            topSpenders: 'Grootste uitgaven doeners',
            topCategories: 'Topcategorieën',
            topTags: 'Toplabels',
            topMerchants: 'Topverkopers',
            violationsBySubmitter: 'Overtredingen door indiener',
            travel: 'Reizen',
            trips: 'Reizen',
            invoices: 'Facturen',
            monthEndClose: 'Maandafsluiting',
            exceptions: 'Uitzonderingen',
            missingReceipt: 'Ontbrekende bon',
            audit: 'Audit',
            outOfPolicy: 'Buiten beleid',
        },
        mergeReports: {
            title: 'Rapporten samenvoegen',
            description: 'Selecteer het rapport dat je wilt behouden. Alle uitgaven worden daarheen verplaatst en de andere rapporten worden verwijderd.',
            exportedWarning:
                'Een of meer geselecteerde rapporten zijn al geëxporteerd naar een boekhoudintegratie. Deze samenvoegen kan dubbele gegevens veroorzaken als ze opnieuw worden geëxporteerd.',
            reportFieldsMismatch:
                '<strong>Deze rapporten hebben verschillende waarden voor rapportvelden.</strong> Om ze te combineren, zorg je er eerst voor dat de rapportvelden in elk rapport overeenkomen.',
            listPage: {noEligibleReportsFound: 'Geen in aanmerking komende rapporten gevonden', noEligibleReportsFoundSubtitle: 'Je hebt geen rapporten die kunnen worden samengevoegd.'},
        },
        periodSoFar: ({period}: {period: string}) => `${period} tot nu toe`,
        weekOf: ({date}: {date: string}) => `Week van ${date}`,
        saveEdits: {
            title: 'Wijzigingen opslaan',
            prompt: ({name}: {name: string}) => `Wijzigingen aan "${name}" bijwerken of een nieuwe aanmaken?`,
            createNew: 'Nieuw aanmaken',
            updateExisting: 'Bestaande bijwerken',
        },
        chartValueUnavailable: 'Niet beschikbaar',
        mergeReportsSuggestion: {
            title: 'Deze rapporten in plaats daarvan samenvoegen?',
            description: 'Je verplaatst nu alle onkosten uit dit rapport naar een ander rapport. Samenvoegen doet dat in één stap.',
            findMergeReports: 'Ga de volgende keer naar Uitgeven > Rapporten, selecteer beide rapporten en kies Rapporten samenvoegen.',
            deletesEmptyReport: 'Samenvoegen verwijdert ook het lege rapport.',
            justMove: 'Gewoon verplaatsen',
            mergeReports: 'Rapporten samenvoegen',
            destinationUnavailableTitle: 'Rapport niet beschikbaar',
            destinationUnavailableDescription: 'Het geselecteerde rapport is niet meer beschikbaar. Kies een ander rapport om je uitgaven te verplaatsen.',
            mergeBlockedTitle: 'Rapporten konden niet worden samengevoegd',
            mergeBlockedDescription: 'De rapporten of de geselecteerde uitgaven zijn gewijzigd. De rapporten kunnen daarom niet meer worden samengevoegd.',
        },
    },
    genericErrorPage: {
        title: 'Oeps, er is iets misgegaan!',
        body: {
            helpTextMobile: 'Sluit de app en open deze opnieuw, of schakel over naar',
            helpTextWeb: 'web.',
            helpTextConcierge: 'Als het probleem aanhoudt, neem contact op met',
        },
        refresh: 'Vernieuwen',
    },
    fileDownload: {
        inProgress: 'Bezig met downloaden...',
        success: {
            title: 'Gedownload!',
            message: 'Bijlage is gedownload!',
            open: 'Openen',
            qrMessage:
                'Controleer je foto- of downloadmap voor een kopie van je QR-code. Protip: voeg hem toe aan een presentatie, zodat je publiek hem kan scannen en direct met je kan verbinden.',
        },
        generalError: {
            title: 'Bijlagefout',
            message: 'Bijlage kan niet worden gedownload',
        },
        permissionError: {
            title: 'Toegang tot opslag',
            message: 'Expensify kan bijlagen niet opslaan zonder toegang tot opslag. Tik op instellingen om de machtigingen bij te werken.',
        },
    },
    settlement: {
        status: {pending: 'In behandeling', cleared: 'Verrekend', failed: 'Mislukt', never: 'Nooit', cashBack: 'Cashback'},
        failedError: ({link}: {link: string}) => `We proberen deze afrekening opnieuw zodra je <a href="${link}">je account ontgrendelt</a>.`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • Opname-ID: ${withdrawalID}`,
    },
    paidStatus: {markedAsPaid: 'Gemarkeerd als betaald', withdrawing: 'Opnemen', confirmed: 'Bevestigd'},
    reportLayout: {
        switchToTableView: 'Overschakelen naar tabelweergave',
        switchToExpenseView: 'Overschakelen naar uitgavenweergave',
        reportLayout: 'Rapportindeling',
        groupByLabel: 'Groeperen op:',
        selectGroupByOption: 'Selecteer hoe je rapportuitgaven wilt groeperen',
        uncategorized: 'Niet gecategoriseerd',
        noTag: 'Geen tag',
        selectGroup: ({groupName}: {groupName: string}) => `Selecteer alle onkosten in ${groupName}`,
        groupBy: {
            category: 'Categorie',
            tag: 'Label',
        },
    },
    report: {
        newReport: {
            createExpense: 'Uitgave aanmaken',
            createReport: 'Rapport maken',
            chooseWorkspace: 'Kies een workspace voor dit rapport.',
            emptyReportConfirmationTitle: 'Je hebt al een leeg rapport',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) =>
                `Weet je zeker dat je nog een rapport wilt maken in ${workspaceName}? Je kunt je lege rapporten openen in`,
            emptyReportConfirmationDontShowAgain: 'Dit niet meer tonen',
            genericWorkspaceName: 'deze workspace',
        },
        genericCreateReportFailureMessage: 'Onverwachte fout bij het aanmaken van deze chat. Probeer het later opnieuw.',
        genericAddCommentFailureMessage: 'Onverwachte fout bij het plaatsen van de opmerking. Probeer het later opnieuw.',
        genericUpdateReportFieldFailureMessage: 'Onverwachte fout bij het bijwerken van het veld. Probeer het later opnieuw.',
        genericUpdateReportNameEditFailureMessage: 'Onverwachte fout bij het hernoemen van het rapport. Probeer het later opnieuw.',
        noActivityYet: 'Nog geen activiteit',
        collapsedSystemMessages: () => ({
            one: '1 update tonen',
            other: (count: number) => `${count} updates tonen`,
        }),
        connectionSettings: 'Verbindingsinstellingen',
        actions: {
            type: {
                changeField: (oldValue: string | undefined, newValue: string, fieldName: string) => `heeft ${fieldName} gewijzigd in „${newValue}” (voorheen „${oldValue}”)`,
                changeFieldEmpty: (newValue: string, fieldName: string) => `stel ${fieldName} in op "${newValue}"`,
                changeFieldRemoved: (oldValue: string, fieldName: string) => `heeft ${fieldName} verwijderd (voorheen „${oldValue}”)`,
                changeFieldCleared: (fieldName: string) => `heeft ${fieldName} verwijderd`,
                changeReportPolicy: (toPolicyName: string, fromPolicyName?: string) => {
                    if (!toPolicyName) {
                        return `heeft de werkruimte${fromPolicyName ? `(voorheen ${fromPolicyName})` : ''} gewijzigd`;
                    }
                    return `heeft de workspace gewijzigd naar ${toPolicyName}${fromPolicyName ? `(voorheen ${fromPolicyName})` : ''}`;
                },
                changeType: (oldType: string, newType: string) => `type gewijzigd van ${oldType} naar ${newType}`,
                exportedToCSV: `geëxporteerd naar CSV`,
                exportedToIntegration: {
                    automatic: (label: string) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `geëxporteerd naar ${translatedLabel}`;
                    },
                    automaticActionOne: (label: string) => `geëxporteerd naar ${label} via`,
                    automaticActionTwo: 'boekhoudinstellingen',
                    manual: (label: string) => `heeft dit rapport gemarkeerd als handmatig geëxporteerd naar ${label}.`,
                    automaticActionThree: 'en met succes een record gemaakt voor',
                    reimburseableLink: 'uit eigen zak gemaakte uitgaven',
                    nonReimbursableLink: 'uitgaven met bedrijfskaart',
                    pending: (label: string) => `is begonnen dit rapport te exporteren naar ${label}...`,
                    travelCardLink: 'reiskartuitgaven',
                },
                integrationsMessage: (errorMessage: string, label: string, linkText?: string, linkURL?: string) =>
                    `het exporteren van dit rapport naar ${label} is mislukt ("${errorMessage}${linkText ? `<a href="${linkURL}">${linkText}</a>` : ''}")`,
                managerAttachReceipt: `heeft een bonnetje toegevoegd`,
                managerDetachReceipt: `heeft een bon verwijderd`,
                markedReimbursed: (amount: string, currency: string) => `elders ${currency}${amount} betaald`,
                markedReimbursedFromIntegration: (amount: string, currency: string) => `heeft ${currency}${amount} betaald via integratie`,
                outdatedBankAccount: `kon de betaling niet verwerken vanwege een probleem met de bankrekening van de betaler`,
                reimbursementACHBounceDefault: `kon de betaling niet verwerken vanwege een verkeerd bank-/rekeningnummer of een gesloten rekening`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `kon de betaling niet verwerken: ${returnReason}`,
                reimbursementACHCancelled: `heeft de betaling geannuleerd`,
                reimbursementAccountChanged: `kon de betaling niet verwerken omdat de betaler van bankrekening is veranderd`,
                reimbursementDelayed: `De betaling is verwerkt, maar wordt met 1-2 extra werkdagen vertraagd.`,
                selectedForRandomAudit: `willekeurig geselecteerd voor beoordeling`,
                selectedForRandomAuditMarkdown: `willekeurig geselecteerd voor controle`,
                share: (to: string) => `heeft lid ${to} uitgenodigd`,
                unshare: (to: string) => `heeft lid ${to} verwijderd`,
                stripePaid: (amount: string, currency: string) => `betaald ${currency}${amount}`,
                takeControl: `nam de controle over`,
                integrationSyncFailed: (label: string, errorMessage: string, workspaceAccountingLink?: string) =>
                    `er trad een probleem op bij het synchroniseren met ${label}${errorMessage ? ` ("${errorMessage}")` : ''}. Los het probleem op in de <a href="${workspaceAccountingLink}">werkruimte-instellingen</a>.`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `(${count} keer herhaald.)`,
                exportFailed: ({count, workspaceAccountingLink}: {count: number; workspaceAccountingLink: string}) => ({
                    one: `1 rapport kon niet worden geëxporteerd. Los het probleem op in de <a href="${workspaceAccountingLink}">werkruimte-instellingen</a>.`,
                    other: `${count} rapporten konden niet worden geëxporteerd. Los het probleem op in de <a href="${workspaceAccountingLink}">werkruimte-instellingen</a>.`,
                }),
                reExportFailedReports: 'Mislukte rapporten opnieuw exporteren',
                reExportQueued: 'Nieuwe poging in wachtrij',
                reportsAlreadyExporting: 'Deze rapporten werden al geëxporteerd.',
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `De verbinding met ${feedName} is verbroken. <a href='${workspaceCompanyCardRoute}'>Log in bij je bank</a> om kaartimports te herstellen.`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `De ${feedName}-verbinding is al 30 dagen verbroken. <a href='${workspaceCompanyCardRoute}'>Log in bij je bank</a> om dit op te lossen of <a href='${workspaceCompanyCardSettingsRoute}'>verwijder de verbinding</a> als deze niet meer wordt gebruikt. Je verliest geen ingediende uitgaven als je de verbinding verwijdert.`,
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
                    let warningTime = 'binnenkort';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = 'over een maand';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = 'over twee weken';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = 'over een week';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute
                        ? `<a href='${workspaceCompanyCardRoute}'>Verbind de kaart opnieuw voordat de toestemming verloopt</a>.`
                        : 'Verbind de kaart opnieuw voordat de toestemming verloopt.';
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>, voor je ` : 'Voor je ';
                    return `${intro}<strong>${feedName}</strong>-kaartverbinding is ${warningTime} opnieuw toestemming nodig. Transacties worden nog gesynchroniseerd, maar worden mogelijk niet meer geïmporteerd als de toestemming niet wordt vernieuwd. ${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `de Plaid-verbinding met je zakelijke bankrekening is verbroken. <a href='${walletRoute}'>Verbind je bankrekening ${maskedAccountNumber} opnieuw</a> zodat je je Expensify Kaarten kunt blijven gebruiken.`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR ? 'een' : 'een';
                    return didJoinPolicy ? `${email} is lid geworden via de uitnodigingslink voor de workspace` : `${email} toegevoegd als ${article} ${translatedRole}`;
                },
                updateRole: (email: string, currentRole: string, newRole: string) => `heeft de rol van ${email} bijgewerkt naar ${newRole} (voorheen ${currentRole})`,
                updatedCustomField1: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `heeft aangepaste veld 1 van ${email} verwijderd (voorheen "${previousValue}")`;
                    }
                    return !previousValue
                        ? `heeft "${newValue}" toegevoegd aan aangepast veld 1 van ${email}`
                        : `heeft aangepaste veld 1 van ${email} gewijzigd in "${newValue}" (voorheen "${previousValue}")`;
                },
                updatedCustomField2: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `heeft aangepaste veld 2 van ${email} verwijderd (voorheen "${previousValue}")`;
                    }
                    return !previousValue
                        ? `heeft „${newValue}” toegevoegd aan aangepast veld 2 van ${email}`
                        : `heeft aangepaste veld 2 van ${email} gewijzigd in "${newValue}" (voorheen "${previousValue}")`;
                },
                leftWorkspace: (nameOrEmail: string) => `${nameOrEmail} heeft de workspace verlaten`,
                removeMember: (email: string, role: string) => `${role} ${email} verwijderd`,
                removedConnection: (connectionName: AllConnectionName) => `verbinding met ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} verwijderd`,
                addedConnection: (connectionName: AllConnectionName) => `verbonden met ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: 'heeft de chat verlaten',
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `zakelijke bankrekening ${maskedBankAccountNumber} is automatisch vergrendeld vanwege een probleem met terugbetalingen of Expensify Kaart-afwikkeling. Los het probleem op in je <a href="${linkURL}">werkruimte-instellingen</a>.`,
                leftTheChatWithName: (nameOrEmail: string) => `${nameOrEmail ? `${nameOrEmail}: ` : ''}heeft de chat verlaten`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `Open de mobiele Expensify-app om je${amountAndMerchantText ? ` ${amountAndMerchantText}-` : ' '}transactie te bekijken`;
                },
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `Global Reimbursements is ingeschakeld door ${adminName} op de ${bankName ? `${bankName} ` : ''}rekening die eindigt op ${lastFour}. Exacte wisselkoersen en kosten kunnen niet vooraf worden bekeken wanneer grensoverschrijdende rapporten automatisch worden betaald. Bekijk je <a href="${autoPaySettingsURL}">automatische betaalinstellingen</a> voor meer informatie over tarieven en kosten.`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `Het wordt nu verwacht dat het geld uiterlijk op ${expectedDate} wordt bijgeschreven.`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `Goed nieuws, het geld wordt nu verwacht binnen te zijn op ${expectedDate}.`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `Geld is ontvangen op ${arrivalDate}.`,
                reimbursementArrivedWithoutDate: 'Geld is binnengekomen.',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `Betaling mislukt: ${reason}. Het geld wordt waarschijnlijk teruggestort, al kan de betaling alsnog vertraagd worden verwerkt. Wacht een volgende update af. Chat met <concierge-link>Concierge</concierge-link>.`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: 'de bank van de ontvanger heeft het geweigerd',
                    wrongAccountNumber: 'ongeldig rekeningnummer',
                    wrongAccountDetails: 'onjuist rekeningnummer of bankcode',
                    wrongBankCode: 'onjuiste bankcode',
                    wrongBranchCode: 'onjuiste branchcode',
                    wrongAccountType: 'onjuiste type account',
                    wrongCardNumber: 'ongeldig kaartnummer',
                    wrongCardType: 'de bank van de ontvanger accepteert dit type kaart niet',
                    wrongName: 'de naam van de rekeninghouder komt niet overeen',
                    wrongPhoneNumber: 'onjuist telefoonnummer ontvanger',
                    wrongIdNumber: 'ongeldig ontvangernummer',
                    wrongRutNumber: 'onjuist fiscaal identificatienummer ontvanger',
                    taxIdNotMatching: 'het belastingnummer komt niet overeen met de naam van de ontvanger',
                    wrongCurrency: 'de rekening van de ontvanger is in een andere valuta',
                    accountDoesNotExist: 'de rekening bestaat niet bij de bank van de ontvanger',
                    externalIdentifierDetailsHaveChanged: 'de bankgegevens van de ontvanger zijn gewijzigd',
                    accountClosed: 'de rekening van de ontvanger is gesloten',
                    accountFrozen: 'de rekening van de ontvanger is bevroren',
                    accountBlocked: 'de rekening van de ontvanger is geblokkeerd',
                    accountLimitReached: 'de rekening van de ontvanger heeft een limiet bereikt',
                    taxIdSuspended: 'het belastingnummer van de ontvanger is geschorst',
                    cannotAcceptFrom3rdParty: 'de bank van de ontvanger accepteert geen betalingen van derden',
                    creditingAccountForbidden: 'de ontvangersrekening kan niet worden gecrediteerd',
                    businessPaymentsForbidden: 'de rekening van de ontvanger accepteert geen zakelijke betalingen',
                    returnRequestedByRecipient: 'de ontvanger heeft gevraagd om het terug te sturen',
                    fundsNotExpectedReturned: 'de bank van de ontvanger verwachtte het niet en heeft het teruggestuurd',
                    duplicateEntry: 'de bank van de ontvanger zag het als een dubbele betaling',
                    mandateNotFilledIn: 'de ontvanger heeft het formulier van de bank niet op tijd ingevuld',
                    requestForInformationExpired: 'een verzoek om meer informatie is verlopen',
                    wrongReference: 'de betalingsreferentie is geweigerd',
                    wrongPaymentPurpose: 'het betalingsdoel is afgewezen',
                    senderRequestedToCancel: 'de betaling is geannuleerd',
                    technicalIssue: 'een technisch probleem bij onze betalingspartner',
                    technicalIssueRetryable: 'een technisch probleem bij onze betalingspartner, waarna het opnieuw wordt geprobeerd',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) =>
                    `De middelen zijn teruggestort op bankrekening ${bankAccountLastFour}. Je kunt de betaling opnieuw proberen.`,
                reimbursementRefundedWithoutBankAccount: 'Gelden zijn teruggestort. Je kunt de betaling opnieuw proberen.',
                reimbursementHeld: 'Betaling in de wacht terwijl onze partner een beoordeling afrondt. Wacht op een volgende update. Chat met <concierge-link>Concierge</concierge-link>.',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `Betaling vrijgegeven, het geld wordt verwacht uiterlijk ${expectedDate}.`,
                reimbursementReleasedWithoutDate: 'Betaling vrijgegeven.',
            },
            error: {
                invalidCredentials: 'Ongeldige inloggegevens, controleer de configuratie van je verbinding.',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}: {summary: string; count: number; date: string}) => ({
            one: `${summary} voor 1 dag tot ${date}`,
            other: `${summary} voor ${count} dagen tot ${date}`,
        }),
        oooEventSummaryPartialDay: (summary: string, timePeriod: string, date: string) => `${summary} van ${timePeriod} op ${date}`,
        startTimer: 'Timer starten',
        stopTimer: (duration: string) => `Timer stoppen (${duration})`,
        scheduleOOO: 'Afwezigheid plannen',
        scheduleOOOTitle: 'Afwezigheid plannen',
        date: 'Startdatum',
        endDate: 'Einddatum',
        time: 'Tijd (24-uursnotatie)',
        durationAmount: 'Duur',
        durationUnit: 'Eenheid',
        leaveType: 'Type verlof',
        normalOOO: 'Normale OOO',
        reason: 'Reden',
        workingPercentage: 'Werkpercentage',
        dateRequired: 'Startdatum is verplicht.',
        endDateBeforeStart: 'Einddatum kan niet vóór de startdatum liggen.',
        invalidTimeFormat: 'Voer een geldige 24-uurs tijd in (bijv. 14:30).',
        enterANumber: 'Voer een getal in.',
        hour: 'uren',
        day: 'dagen',
        week: 'weken',
        month: 'maanden',
    },
    footer: {
        features: 'Functies',
        expenseManagement: 'Declaratiebeheer',
        spendManagement: 'Uitgavenbeheer',
        expenseReports: 'Declaraties',
        companyCreditCard: 'Bedrijfscreditcard',
        receiptScanningApp: 'Bon App voor bonnenscans',
        billPay: 'Rekeningen betalen',
        invoicing: 'Facturatie',
        CPACard: 'CPA-kaart',
        payroll: 'Loonadministratie',
        travel: 'Reizen',
        resources: 'Hulpbronnen',
        expensifyApproved: 'Door Expensify goedgekeurd!',
        pressKit: 'Perskit',
        support: 'Ondersteuning',
        expensifyHelp: 'ExpensifyHelp',
        terms: 'Servicevoorwaarden',
        privacy: 'Privacy',
        learnMore: 'Meer informatie',
        aboutExpensify: 'Over Expensify',
        blog: 'Blog',
        jobs: 'Vacatures',
        expensifyOrg: 'Expensify.org',
        investorRelations: 'Investorrelaties',
        getStarted: 'Aan de slag',
        createAccount: 'Maak een nieuw account aan',
        logIn: 'Inloggen',
    },
    allStates: COMMON_CONST.STATES as States,
    allCountries: CONST.ALL_COUNTRIES as AllCountries,
    accessibilityHints: {
        navigateToChatsList: 'Navigeer terug naar chatlijst',
        chatWelcomeMessage: 'Welkomstbericht voor chat',
        navigatesToChat: 'Navigeert naar een chat',
        newMessageLineIndicator: 'Indicatie voor nieuwe berichtenregel',
        chatMessage: 'Chatbericht',
        lastChatMessagePreview: 'Voorvertoning laatste chatbericht',
        workspaceName: 'Naam werkruimte',
        chatUserDisplayNames: 'Weergavenamen van chatleden',
        scrollToNewestMessages: 'Scroll naar nieuwste berichten',
        scrollToActionBadgeTarget: 'Scroll naar actie die aandacht vereist',
        preStyledText: 'Vooraf opgemaakte tekst',
        viewAttachment: 'Bijlage bekijken',
        contextMenuAvailable: 'Contextmenu beschikbaar. Druk op Shift+F10 om het te openen.',
        contextMenuAvailableMacOS: 'Contextmenu beschikbaar. Druk op VO-Shift-M om het te openen.',
        contextMenuAvailableNative: 'Contextmenu beschikbaar. Dubbeltik en houd vast om het te openen.',
        selectAllFeatures: 'Selecteer alle functies',
        selectAllTransactions: 'Selecteer alle transacties',
        selectAllItems: 'Alle items selecteren',
        openActionsMenu: 'Acties-menu openen',
        selectAllCategories: 'Selecteer alle categorieën',
        selectAllDistanceRates: 'Selecteer alle afstandstarieven',
        selectAllTags: 'Alle tags selecteren',
        selectAllTaxes: 'Selecteer alle belastingen',
        selectAllPerDiemRates: 'Selecteer alle dagvergoedingen',
        selectAllMembers: 'Alle leden selecteren',
        selectAllValues: 'Selecteer alle waarden',
        selectAllRules: 'Selecteer alle regels',
        openConciergeActionsMenu: 'Actiemenu Concierge openen',
        chatDetails: (chatName: string) => `Details van ${chatName}`,
    },
    parentReportAction: {
        deletedReport: 'Verwijderd rapport',
        deletedMessage: 'Verwijderd bericht',
        deletedExpense: 'Verwijderde uitgave',
        reversedTransaction: 'Teruggedraaide transactie',
        deletedTask: 'Verwijderde taak',
        hiddenMessage: 'Verborgen bericht',
    },
    threads: {
        thread: 'Thread',
        replies: 'Antwoorden',
        reply: 'Beantwoorden',
        from: 'Van',
        in: 'in',
        parentNavigationSummary: (reportName?: string, workspaceName?: string) => `Van ${reportName}${workspaceName ? `in ${workspaceName}` : ''}`,
    },
    qrCodes: {
        qrCode: 'QR-code',
        copy: 'URL kopiëren',
        copied: 'Gekopieerd!',
    },
    moderation: {
        flagDescription: 'Alle gemarkeerde berichten worden ter beoordeling naar een moderator gestuurd.',
        chooseAReason: 'Kies hieronder een reden om te markeren:',
        spam: 'Spam',
        spamDescription: 'Ongevraagde off-topic promotie',
        inconsiderate: 'Onattent',
        inconsiderateDescription: 'Beledigende of respectloze formulering, met twijfelachtige bedoelingen',
        intimidation: 'Intimidatie',
        intimidationDescription: 'Een agenda agressief doordrukken ondanks geldige bezwaren',
        bullying: 'Pesten',
        bullyingDescription: 'Een individu doelwit maken om gehoorzaamheid af te dwingen',
        harassment: 'Intimidatie',
        harassmentDescription: 'Racistisch, vrouwonvriendelijk of ander breed discriminerend gedrag',
        assault: 'Aanval',
        assaultDescription: 'Specifiek gerichte emotionele aanval met de intentie om schade toe te brengen',
        flaggedContent: 'Dit bericht is gemarkeerd als in strijd met onze gemeenschapsregels en de inhoud is verborgen.',
        hideMessage: 'Bericht verbergen',
        revealMessage: 'Bericht weergeven',
        levelOneResult: 'Stuurt een anonieme waarschuwing en het bericht wordt ter beoordeling gemeld.',
        levelTwoResult: 'Bericht verborgen in kanaal, plus anonieme waarschuwing en bericht is gemeld voor beoordeling.',
        levelThreeResult: 'Bericht verwijderd uit kanaal, plus anonieme waarschuwing, en bericht is gemeld voor beoordeling.',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: 'Uitnodigen om onkosten in te dienen',
        inviteToChat: 'Alleen uitnodigen om te chatten',
        nothing: 'Niets doen',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: 'Accepteren',
        decline: 'Weigeren',
    },
    actionableMentionTrackExpense: {
        submitToFriend: 'Indienen bij een vriend',
        submitToEmployer: 'Indienen bij mijn werkgever',
        categorize: 'Categoriseer het',
        share: 'Deel het met mijn accountant',
        nothing: 'Niets voor nu',
    },
    teachersUnitePage: {
        teachersUnite: 'Leraren verenigd',
        joinExpensifyOrg:
            'Sluit je aan bij Expensify.org om onrecht overal ter wereld uit te bannen. De huidige campagne “Teachers Unite” ondersteunt onderwijzers overal door de kosten van essentiële schoolbenodigdheden te delen.',
        iKnowATeacher: 'Ik ken een leraar',
        iAmATeacher: 'Ik ben een leraar',
        personalKarma: {
            title: 'Persoonlijke karma inschakelen',
            description: 'Doneer $1 aan Expensify.org voor elke $500 die je elke maand uitgeeft',
            stopDonationsPrompt: 'Weet je zeker dat je wilt stoppen met doneren aan Expensify.org?',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: 'Uitstekend! Deel hun gegevens zodat we contact met hen kunnen opnemen.',
        introSchoolPrincipal: 'Introductie bij je schooldirecteur',
        schoolPrincipalVerifyExpense:
            'Expensify.org deelt de kosten van essentiële schoolspullen, zodat leerlingen uit gezinnen met een laag inkomen een betere leerervaring kunnen hebben. Je directeur zal worden gevraagd je uitgaven te verifiëren.',
        principalFirstName: 'Voornaam van de directeur',
        principalLastName: 'Achternaam hoofdverantwoordelijke',
        principalWorkEmail: 'Primair werk-e-mailadres',
        updateYourEmail: 'Werk je e-mailadres bij',
        updateEmail: 'E-mailadres bijwerken',
        schoolMailAsDefault: (contactMethodsRoute: string) =>
            `Voordat je verdergaat, zorg er alsjeblieft voor dat je je school-e-mailadres instelt als je standaardcontactmethode. Dat kun je doen via Instellingen > Profiel > <a href="${contactMethodsRoute}">Contactmethoden</a>.`,
        error: {
            enterPhoneEmail: 'Voer een geldig e-mailadres of telefoonnummer in',
            enterEmail: 'Voer een e-mailadres in',
            enterValidEmail: 'Voer een geldig e-mailadres in',
            tryDifferentEmail: 'Probeer een ander e-mailadres',
        },
    },
    cardTransactions: {
        notActivated: 'Niet geactiveerd',
        outOfPocket: 'Vergoedbaar',
        companySpend: 'Niet vergoedbaar',
        personalCard: 'Persoonlijke kaart',
        companyCard: 'Bedrijfskaart',
        expensifyCard: 'Expensify Kaart',
        travelBilling: 'Geconsolideerde reisfacturatie',
        travelCard: 'Reiskaart',
    },
    distance: {
        addStop: 'Stop toevoegen',
        address: 'Adres',
        reuseRoute: 'Route hergebruiken',
        reusePriorRoute: 'Vorige route hergebruiken',
        choosePreviousRoute: 'Kies hieronder een eerdere route:',
        findARoute: 'Zoek een route',
        lastUsed: ({date}: {date: string}) => `Laatst gebruikt op ${date}`,
        end: 'Einde',
        waypointDescription: {
            start: 'Start',
            stop: 'Stop',
        },
        mapPending: {
            title: 'Toewijzing in behandeling',
            subtitle: 'De kaart wordt gegenereerd zodra je weer online bent',
            onlineSubtitle: 'Een ogenblik terwijl we de kaart instellen',
            errorTitle: 'Kaartfout',
            errorSubtitle: 'Er is een fout opgetreden bij het laden van de kaart. Probeer het opnieuw.',
        },
        error: {
            selectSuggestedAddress: 'Selecteer een voorgesteld adres of gebruik de huidige locatie',
            mapOrGpsDistanceRequired: {
                title: 'GPS of kaartinvoer verplicht',
                description: 'Deze workspace vereist afstandsdeclaraties die zijn gebaseerd op een kaart of via GPS worden bijgehouden.',
            },
        },
        odometer: {
            startReading: 'Begin met lezen',
            endReading: 'Lezen beëindigen',
            startAndEndReadings: (startReading: string, endReading: string) => `Beginstand kilometerteller: ${startReading}, eindstand: ${endReading}`,
            saveForLater: 'Bewaren voor later',
            totalDistance: 'Totale afstand',
            startMessageWeb: 'Voeg een foto toe van de kilometerteller aan het <strong>begin</strong> van je reis. Sleep een bestand hierheen of kies er een om te uploaden.',
            endMessageWeb: 'Voeg een foto toe van je kilometerteller aan het <strong>einde</strong> van je reis. Sleep hier een bestand naartoe of kies er één om te uploaden.',
            startTitle: 'Kilometerstand beginfoto',
            endTitle: 'Eindfoto kilometerteller',
            deleteOdometerPhoto: 'Kilometerstandfoto verwijderen',
            deleteOdometerPhotoConfirmation: 'Weet je zeker dat je deze kilometertellerfoto wilt verwijderen?',
            cameraAccessRequired: 'Cameratoegang is nodig om foto’s te maken.',
            snapPhotoStart: '<muted-text-label>Maak een foto van je kilometerteller aan het <strong>begin</strong> van je rit.</muted-text-label>',
            snapPhotoEnd: '<muted-text-label>Maak een foto van je kilometerteller aan het <strong>einde</strong> van je rit.</muted-text-label>',
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `Origineel: ${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `${distance} woon-werkmijl verwijderd`,
                    other: `${distance} woon-werkmijlen verwijderd`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `${distance} woon-werk kilometer verwijderd`,
                    other: `${distance} woon-werkkilometers verwijderd`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `${distance} woon-werk-${unit} verwijderd op basis van ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">werkruimte-afstandsinstellingen</a>` : 'instelling voor werkruimte-afstand'}.`,
        },
    },
    gps: {
        error: {
            failedToStart: 'Locatietracking starten is mislukt.',
            failedToGetPermissions: 'Locatievereisten ophalen mislukt.',
        },
        trackingDistance: 'Afstand wordt bijgehouden...',
        stopped: 'Gestopt',
        start: 'Start',
        stop: 'Stop',
        save: 'Opslaan',
        resume: 'Hervatten',
        discard: 'Weggooien',
        edit: 'Bewerken',
        editStop: 'Stop bewerken',
        totalDistance: 'Totale afstand',
        discardDistanceTrackingModal: {
            title: 'Afstandsregistratie negeren',
            prompt: 'Weet je het zeker? Hiermee wordt je huidige proces afgebroken en dit kan niet ongedaan worden gemaakt.',
            confirm: 'Afstandsregistratie negeren',
        },
        zeroDistanceTripModal: {
            title: 'Kan declaratie niet aanmaken',
            prompt: 'Je kunt geen uitgave aanmaken met dezelfde begin- en eindlocatie.',
        },
        locationRequiredModal: {
            title: 'Locatietoegang vereist',
            prompt: 'Sta locatiestoegang toe in de instellingen van je apparaat om GPS-afstandsregistratie te starten.',
            allow: 'Toestaan',
        },
        androidBackgroundLocationRequiredModal: {
            title: 'Toegang tot locatie op de achtergrond vereist',
            prompt: 'Sta achtergrondlocatietoegang toe in de instellingen van je apparaat (optie ‘Altijd toestaan’) om GPS-afstandstracking te starten.',
        },
        preciseLocationRequiredModal: {
            title: 'Precieze locatie vereist',
            prompt: 'Schakel alsjeblieft ‘precieze locatie’ in de instellingen van je apparaat in om het bijhouden van GPS-afstand te starten.',
        },
        desktop: {
            title: 'Volg afstand op je telefoon',
            subtitle: 'Log automatisch kilometers of mijlen met GPS en zet ritten direct om in onkosten.',
            button: 'Download de app',
        },
        notification: {
            title: 'GPS-tracking bezig',
            body: 'Ga naar de app om te voltooien',
        },
        continueGpsTripModal: {
            title: 'GPS-ritregistratie voortzetten?',
            prompt: 'Het lijkt erop dat de app is afgesloten tijdens je laatste GPS-rit. Wil je het opnemen van die rit hervatten?',
            confirm: 'Reis hervatten',
            cancel: 'Reis bekijken',
        },
        signOutWarningTripInProgress: {
            title: 'GPS-tracking bezig',
            prompt: 'Weet je zeker dat je de reis wilt annuleren en uitloggen?',
            confirm: 'Verwerpen en afmelden',
        },
        switchToODWarningTripInProgress: {
            title: 'GPS-tracking bezig',
            prompt: 'Weet je zeker dat je het volgen via gps wilt stoppen en wilt overschakelen naar Expensify Classic?',
            confirm: 'Stoppen en overschakelen',
        },
        switchAccountWarningTripInProgress: {
            title: 'GPS-tracking bezig',
            prompt: 'Weet je zeker dat je GPS-tracking wilt stoppen en van account wilt wisselen?',
            confirm: 'Stoppen en overschakelen',
        },
        locationServicesRequiredModal: {
            title: 'Locatietoegang vereist',
            confirm: 'Instellingen openen',
            prompt: 'Sta locatiestoegang toe in de instellingen van je apparaat om GPS-afstandsregistratie te starten.',
        },
        gpsFloatingPillText: 'GPS-tracking bezig...',
        liveActivity: {subtitle: 'Afstand bijhouden', button: 'Voortgang bekijken', lockScreenBadgeText: 'Afstand', lockScreenTrackingText: 'Bezig met bijhouden...'},
    },
    reportCardLostOrDamaged: {
        screenTitle: 'Rapportkaart kwijt of beschadigd',
        nextButtonLabel: 'Volgende',
        reasonTitle: 'Waarom heb je een nieuwe kaart nodig?',
        cardDamaged: 'Mijn kaart is beschadigd',
        cardLostOrStolen: 'Mijn kaart is verloren of gestolen',
        confirmAddressTitle: 'Bevestig het postadres voor je nieuwe kaart.',
        cardDamagedInfo: 'Je nieuwe kaart wordt binnen 2-3 werkdagen bezorgd. Je huidige kaart blijft werken totdat je je nieuwe kaart activeert.',
        cardLostOrStolenInfo: 'Je huidige kaart wordt permanent gedeactiveerd zodra je bestelling is geplaatst. De meeste kaarten worden binnen enkele werkdagen bezorgd.',
        address: 'Adres',
        deactivateCardButton: 'Kaart deactiveren',
        shipNewCardButton: 'Nieuwe kaart verzenden',
        addressError: 'Adres is verplicht',
        reasonError: 'Reden is vereist',
        successTitle: 'Je nieuwe kaart is onderweg!',
        successDescription: 'Je moet hem activeren zodra hij over een paar werkdagen is aangekomen. In de tussentijd kun je een virtuele kaart gebruiken.',
    },
    eReceipt: {
        guaranteed: 'Gegarandeerde eReceipt',
        transactionDate: 'Transactiedatum',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: 'Begin een chat, <success><strong>verwijs een vriend</strong></success>.',
            header: 'Begin een chat, verwijs een vriend',
            closeAccessibilityLabel: 'Sluiten, een chat starten, een vriend doorverwijzen, banner',
            body: 'Wil je dat je vrienden ook Expensify gebruiken? Begin gewoon een chat met hen en wij regelen de rest.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: 'Dien een uitgave in, <success><strong>verwijs je team door</strong></success>.',
            header: 'Dien een uitgave in, verwijs je team',
            closeAccessibilityLabel: 'Sluiten, een uitgave indienen, je team uitnodigen, banner',
            body: 'Wil je dat je team Expensify ook gebruikt? Dien gewoon een uitgave bij hen in en wij zorgen voor de rest.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: 'Verwijs een vriend',
            body: 'Will je dat je vrienden Expensify ook gebruiken? Chat, betaal of splits gewoon een uitgave met hen en wij zorgen voor de rest. Of deel gewoon je uitnodigingslink!',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: 'Verwijs een vriend',
            header: 'Verwijs een vriend',
            body: 'Will je dat je vrienden Expensify ook gebruiken? Chat, betaal of splits gewoon een uitgave met hen en wij zorgen voor de rest. Of deel gewoon je uitnodigingslink!',
        },
        copyReferralLink: 'Uitnodigingslink kopiëren',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `Chat met je accountmanager in <a href="${href}">${adminReportName}</a> voor hulp`,
        default: `Stuur een bericht naar <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link> voor hulp bij de installatie`,
    },
    violations: {
        allTagLevelsRequired: 'Alle tags verplicht',
        autoReportedRejectedExpense: 'Deze uitgave is afgewezen.',
        billableExpense: 'Factureerbaar niet langer geldig',
        cashExpenseWithNoReceipt: (formattedLimit?: string) => `Bon vereist${formattedLimit ? `boven ${formattedLimit}` : ''}`,
        categoryNotAllowed: 'Categorie niet toegestaan',
        categoryOutOfPolicy: 'Categorie niet meer geldig',
        conversionSurcharge: (surcharge: number) => `${surcharge}% omrekeningsopslag toegepast`,
        customUnitOutOfPolicy: 'Tarief niet geldig voor deze werkruimte',
        duplicatedTransaction: 'Mogelijke duplicaat',
        fieldRequired: 'Rapportvelden zijn verplicht',
        futureDate: 'Toekomstige datum niet toegestaan',
        inactiveVendor: 'Leverancier niet meer geldig',
        invoiceMarkup: (invoiceMarkup: number) => `Met ${invoiceMarkup}% verhoogd`,
        maxAge: (maxAge: number) => `Datum ouder dan ${maxAge} dagen`,
        missingCategory: 'Ontbrekende categorie',
        missingComment: 'Beschrijving vereist voor geselecteerde categorie',
        missingAttendees: 'Meerdere deelnemers vereist voor deze categorie',
        missingTag: (tagName?: string) => `Ontbreekt ${tagName ?? 'label'}`,
        modifiedAmount: (type?: ViolationDataType, displayPercentVariance?: number) => {
            switch (type) {
                case 'distance':
                    return 'Bedrag wijkt af van berekende afstand';
                case 'card':
                    return 'Bedrag hoger dan kaarttransactie';
                default:
                    if (displayPercentVariance) {
                        return `Bedrag is ${displayPercentVariance}% hoger dan de gescande bon`;
                    }
                    return 'Bedrag hoger dan gescande bon';
            }
        },
        modifiedDate: 'Datum wijkt af van gescande bon',
        increasedDistance: (formattedRouteDistance?: string) =>
            formattedRouteDistance ? `Afstand overschrijdt de berekende route van ${formattedRouteDistance}` : 'Afstand overschrijdt de berekende route',
        nonExpensiworksExpense: 'Niet-Expensiworks-uitgave',
        overAutoApprovalLimit: (formattedLimit: string) => `Kosten overschrijden de automatische goedkeuringslimiet van ${formattedLimit}`,
        overCategoryLimit: (formattedLimit: string) => `Bedrag boven de categorielimiet van ${formattedLimit} per persoon`,
        overLimit: (formattedLimit: string) => `Bedrag boven de limiet van ${formattedLimit} per persoon`,
        overTripLimit: (formattedLimit: string) => `Bedrag boven limiet van ${formattedLimit} per reis`,
        overLimitAttendee: (formattedLimit: string) => `Bedrag boven de limiet van ${formattedLimit} per persoon`,
        perDayLimit: (formattedLimit: string) => `Bedrag boven de dagelijkse ${formattedLimit}/persoon-categorielimiet`,
        receiptNotSmartScanned: 'Ontvangst- en onkostendetails handmatig toegevoegd.',
        receiptRequired: (formattedLimit?: string, category?: string) => {
            if (formattedLimit && category) {
                return `Bon nodig boven categorielimiet van ${formattedLimit}`;
            }
            if (formattedLimit) {
                return `Bon vereist boven ${formattedLimit}`;
            }
            if (category) {
                return `Bon vereist boven categorielimiet`;
            }
            return 'Bon vereist';
        },
        itemizedReceiptRequired: (formattedLimit?: string) => `Gespecificeerde bon vereist${formattedLimit ? `boven ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes: string | string[]) => {
            const preMessage = 'Verboden uitgave:';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `alcohol`;
                    case 'gambling':
                        return `gokken`;
                    case 'tobacco':
                        return `tabak`;
                    case 'adultEntertainment':
                        return `entertainment voor volwassenen`;
                    case 'hotelIncidentals':
                        return `hotelincidentals`;
                    case 'giftCard':
                        return `cadeaukaartaankopen`;
                    case 'handwrittenReceipt':
                        return `handgeschreven bonnen`;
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
        reviewRequired: 'Beoordeling vereist',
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
                return 'Kan bon niet automatisch koppelen door een verbroken bankverbinding.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return 'Kan bon niet automatisch koppelen vanwege een tijdelijk bankprobleem. Probeer het later opnieuw.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return 'Kan de bon niet automatisch koppelen omdat je bankverbinding opnieuw moet worden geverifieerd.';
                    }
                    return isMarkAsCash
                        ? `Kan bon niet automatisch koppelen omdat je bankverbinding opnieuw moet worden geverifieerd. Markeer als contant om te negeren, of <a href="${connectionLink}">maak opnieuw verbinding</a> om de bon te koppelen.`
                        : `Kan de bon niet automatisch koppelen omdat je bankverbinding opnieuw moet worden geverifieerd. <a href="${connectionLink}">Verbind opnieuw</a> om de bon te koppelen.`;
                }
                return isAdmin
                    ? `Bankverbinding moet opnieuw worden geverifieerd. <a href="${companyCardPageURL}">Opnieuw verbinden om bon te koppelen</a>`
                    : 'Bankkoppeling moet opnieuw worden geverifieerd. Vraag een beheerder om opnieuw te verbinden zodat het overeenkomt met de bon.';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return 'Kan bon niet automatisch koppelen door een verbroken bankverbinding.';
                }
                return isMarkAsCash
                    ? `Kan bon niet automatisch koppelen vanwege een verbroken kaartverbinding. Markeer als contant om te negeren, of <a href="${connectionLink}">herstel de kaart</a> om de bon te koppelen.`
                    : `Kan bon niet automatisch koppelen vanwege een verbroken kaartverbinding. <a href="${connectionLink}">Herstel de kaart</a> om de bon te koppelen.`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin
                    ? `Bankverbinding verbroken. <a href="${companyCardPageURL}">Opnieuw verbinden om bon te koppelen</a>`
                    : 'Bankkoppeling verbroken. Vraag een admin om opnieuw te verbinden om de bon te koppelen.';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin ? `Vraag ${member} om deze als contant te markeren of wacht 7 dagen en probeer het opnieuw` : 'In afwachting van samenvoeging met kaarttransactie.';
            }
            return '';
        },
        brokenConnection530Error: 'Bonnetje in behandeling vanwege verbroken bankverbinding',
        brokenConnection531Error: 'Kan bon niet automatisch koppelen vanwege een tijdelijk bankprobleem. Probeer het later opnieuw.',
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Bon in behandeling vanwege een verbroken bankverbinding. Los dit op in <a href="${workspaceCompanyCardRoute}">Bedrijfspassen</a>.</muted-text-label>`,
        memberBrokenConnectionError: 'Bon wordt vastgehouden vanwege een verbroken bankkoppeling. Vraag een werkruimtebeheerder om dit op te lossen.',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Bon in behandeling omdat de bankverbinding opnieuw geverifieerd moet worden. Los dit op in <a href="${workspaceCompanyCardRoute}">Bedrijfspassen</a>.</muted-text-label>`,
        memberReauthConnectionError: 'Bon wordt vastgehouden omdat de bankkoppeling opnieuw geverifieerd moet worden. Vraag een werkruimtebeheerder om dit op te lossen.',
        markAsCashToIgnore: 'Markeren als contant om te negeren en betaling aan te vragen.',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: 'handelaar', date: 'datum', amount: 'bedrag'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                const fieldList = translated.join(translated.length > 2 ? ', ' : ' en ');
                const verb = translated.length === 1 ? 'ontbreekt' : 'ontbreken';
                return `Bon scannen mislukt — ${fieldList} ${verb}.${canEdit ? ' Voer gegevens handmatig in.' : ''}`;
            }
            return `Bon scannen mislukt.${canEdit ? 'Voer gegevens handmatig in.' : ''}`;
        },
        receiptGeneratedWithAI: 'Mogelijke AI-gegenereerde bon',
        someTagLevelsRequired: (tagName?: string) => `Ontbreekt ${tagName ?? 'Label'}`,
        tagOutOfPolicy: (tagName?: string) => `${tagName ?? 'Label'} niet meer geldig`,
        taxAmountChanged: 'Belastingbedrag is gewijzigd',
        taxOutOfPolicy: (taxName?: string) => `${taxName ?? 'Belasting'} niet meer geldig`,
        taxRateChanged: 'Belastingtarief is gewijzigd',
        taxRequired: 'Ontbrekend belastingtarief',
        none: 'Geen',
        taxCodeToKeep: 'Kies welke belastingcode je wilt behouden',
        tagToKeep: 'Kies welke tag je wilt behouden',
        isTransactionReimbursable: 'Kies of de transactie terugbetaalbaar is',
        merchantToKeep: 'Kies welke handelaar je wilt behouden',
        descriptionToKeep: 'Kies welke omschrijving je wilt behouden',
        categoryToKeep: 'Kies welke categorie je wilt behouden',
        isTransactionBillable: 'Kies of de transactie factureerbaar is',
        keepThisOne: 'Deze behouden',
        confirmDetails: `Bevestig de details die je bewaart`,
        confirmDuplicatesInfo: `De duplicaten die je niet bewaart, worden vastgehouden zodat de indiener ze kan verwijderen.`,
        confirmDuplicatesRemovedInfo: `De duplicaten die je niet bewaart, worden verwijderd.`,
        hold: 'Deze uitgave is gepauzeerd',
        resolvedDuplicates: 'dubbeling opgelost',
        companyCardRequired: 'Bedrijfspaskaarten vereist',
        noRoute: 'Selecteer een geldig adres',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `Tarief is alleen geldig van ${startDate} tot ${endDate}`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `Tarief is alleen geldig vanaf ${startDate}`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `Tarief is alleen geldig tot ${endDate}`,
        cannotMergeDuplicates: 'Je kunt alleen onkosten samenvoegen op concept- of openstaande rapporten. Trek het rapport in en probeer het opnieuw.',
        cannotMergeCardDuplicates: 'Kaartuitgaven kunnen niet met elkaar worden samengevoegd. Ga terug en kies Alles behouden.',
        cannotRemoveCardDuplicate: 'Kaartuitgaven kunnen niet worden verwijderd. Ga terug en behoud de kaartuitgave.',
        overCategoryLimitPerNight: (formattedLimit: string) => `Nachtelijk tarief boven de categorielimiet van ${formattedLimit}/persoon`,
        shortName: {
            allTagLevelsRequired: 'Alle labels verplicht',
            autoReportedRejectedExpense: 'Uitgave afgekeurd',
            billableExpense: 'Doorbelastbaar niet langer geldig',
            cashExpenseWithNoReceipt: 'Bon nodig',
            categoryNotAllowed: 'Categorie niet toegestaan',
            categoryOutOfPolicy: 'Categorie niet meer geldig',
            companyCardRequired: 'Bedrijfskaart vereist',
            conversionSurcharge: 'Toeslag voor omrekening toegepast',
            customUnitOutOfPolicy: 'Tarief niet geldig voor werkruimte',
            customUnitRateOutOfDateRange: 'Tarief buiten geldige datums',
            duplicatedTransaction: 'Mogelijke duplicaat',
            fieldRequired: 'Rapportveld verplicht',
            futureDate: 'Toekomstige datum niet toegestaan',
            hold: 'Declaratie in de wacht',
            inactiveVendor: 'Leverancier niet meer geldig',
            increasedDistance: 'Afstand overschrijdt route',
            invoiceMarkup: 'Factuur gecorrigeerd',
            itemizedReceiptRequired: 'Gespecificeerde bon vereist',
            maxAge: 'Datum ouder dan maximale onkostendatum',
            missingAttendees: 'Deelnemers verplicht',
            missingCategory: 'Ontbrekende categorie',
            missingComment: 'Beschrijving vereist',
            missingTag: 'Ontbrekende tag',
            modifiedAmount: 'Bedrag aangepast',
            modifiedDate: 'Wijzigingsdatum',
            noRoute: 'Geen geldige route',
            nonExpensiworksExpense: 'Niet-Expensiworks-uitgave',
            overAutoApprovalLimit: 'Boven automatische goedkeuringslimiet',
            overCategoryLimit: 'Bovencategorie-limiet',
            overLimit: 'Bovengrens overschreden',
            overTripLimit: 'Bovengrens per rit',
            perDayLimit: 'Boven daglimiet',
            prohibitedExpense: 'Verboden uitgave',
            receiptGeneratedWithAI: 'Mogelijke AI-gegenereerde bon',
            receiptNotSmartScanned: 'Bon toegevoegd handmatig',
            receiptRequired: 'Bon nodig',
            rter: 'Wachten op kaartovereenkomst',
            smartscanFailed: 'Bonnetjesscan mislukt',
            someTagLevelsRequired: 'Label vereist',
            tagOutOfPolicy: 'Tag niet meer geldig',
            overLimitAttendee: 'Limiet aantal personen overschreden',
            customRules: 'Schending van aangepaste regel',
            ruleViolation: 'Schending van regel',
            taxAmountChanged: 'Belastingbedrag gewijzigd',
            taxOutOfPolicy: 'Belastingtarief niet meer geldig',
            taxRateChanged: 'Belastingtarief gewijzigd',
            taxRequired: 'Ontbrekend belastingtarief',
            nonDefaultAmount: 'Niet-standaardbedrag',
            nonDefaultBillable: 'Niet-standaard factureerinstelling',
            nonDefaultCategory: 'Niet-standaardcategorie',
            nonDefaultComment: 'Niet-standaardbeschrijving',
            nonDefaultMerchant: 'Niet-standaard leverancier',
            nonDefaultReimbursable: 'Niet-standaard terugbetaalbare instelling',
            nonDefaultTag: 'Tag buiten de standaard',
            nonDefaultTax: 'Niet-standaardbelasting',
            nonDefaultVendor: 'Niet-standaard leverancier',
        },
        ruleViolation: {
            fallback: 'Schendt onkostenbeleid',
            anyExpense: 'Elke uitgave',
            expense: (adjectives: string) => (adjectives ? `${adjectives} uitgave` : 'Uitgave'),
            perDiem: 'dagvergoeding',
            notExpenseType: (expenseType: string) => `geen ${expenseType}`,
            billable: {enabled: 'Doorbelastbaar', disabled: 'Niet-factureerbaar'},
            reimbursable: {enabled: 'Vergoedbaar', disabled: 'Niet-vergoedbaar'},
            withoutCategory: 'zonder categorie',
            fromMerchant: (merchant: string) => `van ${merchant}`,
            notFromMerchant: (merchant: string) => `niet van ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `van handelaren met ${merchant}`,
            notFromMerchantsContaining: (merchant: string) => `niet van handelaren met ${merchant}`,
            withVendor: (vendor: string) => `met leverancier ${vendor}`,
            withoutVendor: (vendor: string) => `zonder leverancier ${vendor}`,
            fromVendor: (vendor: string) => `van ${vendor}`,
            notFromVendor: (vendor: string) => `niet van ${vendor}`,
            overAmount: (amount: string) => `boven ${amount}`,
            amountOrMore: (amount: string) => `${amount} of meer`,
            underAmount: (amount: string) => `onder ${amount}`,
            amountOrLess: (amount: string) => `${amount} of minder`,
            withoutTag: 'zonder een label',
            tagged: (tag: string) => `gelabeld met ${tag}`,
            inCurrency: (currency: string) => `in ${currency}`,
            notInCurrency: (currency: string) => `niet in ${currency}`,
            paidInCurrency: (currency: string) => `betaald in ${currency}`,
            notPaidInCurrency: (currency: string) => `niet betaald in ${currency}`,
            attachment: 'een bijlage',
            attribute: (attribute: string) => `een ${attribute}`,
            withAttributes: (attributes: string) => `met ${attributes}`,
            withoutAttributes: (attributes: string) => `zonder ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `bij ${merchantCode}`,
        },
        nonDefaultAmount: 'Bedrag wijkt af van werkruimte-standaard',
        nonDefaultBillable: 'Factureerbaar wijkt af van de standaardinstelling van de workspace',
        nonDefaultCategory: 'Categorie wijkt af van werkruimte-standaard',
        nonDefaultComment: 'Omschrijving wijkt af van standaard van de workspace',
        nonDefaultMerchant: 'Handelaar wijkt af van de standaard van de workspace',
        nonDefaultReimbursable: 'Vergoedbaar wijkt af van de standaardinstelling van de workspace',
        nonDefaultTag: 'Label wijkt af van werkruimte-standaard',
        nonDefaultTax: 'Belasting wijkt af van werkruimte-standaard',
        nonDefaultVendor: 'Leverancier wijkt af van standaardinstelling van de workspace',
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName: string) => `${fieldName} is verplicht`,
        reportContainsExpensesWithViolations: 'Rapport bevat onkosten met overtredingen.',
        reportHasErrors: 'Rapport bevat fouten.',
    },
    violationDismissal: {
        rter: {
            manual: 'heeft deze bon als contant gemarkeerd',
        },
        duplicatedTransaction: {
            manual: 'dubbeling opgelost',
        },
    },
    videoPlayer: {
        play: 'Afspelen',
        pause: 'Pauzeer',
        fullscreen: 'Volledig scherm',
        playbackSpeed: 'Afspeelsnelheid',
        expand: 'Uitklappen',
        mute: 'Dempen',
        unmute: 'Geluid aan',
        normal: 'Normaal',
    },
    exitSurvey: {
        header: 'Voor je gaat',
        reasonPage: {
            title: 'Vertel ons alstublieft waarom u weggaat',
            subtitle: 'Voordat je gaat, vertel ons alsjeblieft waarom je wilt overschakelen naar Expensify Classic.',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Ik heb een functie nodig die alleen beschikbaar is in Expensify Classic.',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Ik begrijp niet hoe ik New Expensify moet gebruiken.',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Ik begrijp hoe ik New Expensify moet gebruiken, maar ik geef de voorkeur aan Expensify Classic.',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Welke functie heb je nodig die niet beschikbaar is in New Expensify?',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Wat probeer je te doen?',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Waarom geef je de voorkeur aan Expensify Classic?',
        },
        responsePlaceholder: 'Je antwoord',
        thankYou: 'Bedankt voor de feedback!',
        thankYouSubtitle: 'Uw antwoorden helpen ons een beter product te bouwen om dingen gedaan te krijgen. Hartelijk dank!',
        goToExpensifyClassic: 'Overschakelen naar Expensify Classic',
        offlineTitle: 'Het lijkt erop dat je hier vastzit...',
        offline:
            'Je lijkt offline te zijn. Helaas werkt Expensify Classic niet offline, maar New Expensify wel. Als je de voorkeur geeft aan Expensify Classic, probeer het dan opnieuw wanneer je een internetverbinding hebt.',
        quickTip: 'Snelle tip...',
        quickTipSubTitle: 'Je kunt rechtstreeks naar Expensify Classic gaan door naar expensify.com te gaan. Maak er een bladwijzer van voor een handige snelkoppeling!',
        bookACall: 'Plan een gesprek',
        bookACallTitle: 'Wil je met een productmanager spreken?',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: 'Rechtstreeks chatten over declaraties en rapporten',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: 'Alles kunnen doen op mobiel',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: 'Reizen en declareren met de snelheid van chat',
        },
        bookACallTextTop: 'Als je overschakelt naar Expensify Classic, loop je het volgende mis:',
        bookACallTextBottom: 'We spreken graag met je om te begrijpen waarom. Je kunt een gesprek inplannen met een van onze senior productmanagers om je behoeften te bespreken.',
        takeMeToExpensifyClassic: 'Breng me naar Expensify Classic',
        goBackJustOnce: 'Eenmalig teruggaan',
    },
    systemMessage: {
        mergedWithCashTransaction: 'heeft een bonnetje aan deze transactie gekoppeld',
        mergedExpenseDeleted: 'heeft uitgaven samengevoegd en er één naar Verwijderd verplaatst',
    },
    subscription: {
        authenticatePaymentCard: 'Betalingskaart verifiëren',
        mobileReducedFunctionalityMessage: 'Je kunt je abonnement niet wijzigen in de mobiele app.',
        badge: {
            freeTrial: ({count}: {count: number}) => ({
                one: 'Gratis proefperiode: nog 1 dag over',
                other: `Gratis proefperiode: nog ${count} dagen over`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: 'Je betaalgegevens zijn verouderd',
                subtitle: (date: string) => `Werk je betaalkaart bij vóór ${date} om al je favoriete functies te blijven gebruiken.`,
            },
            policyOwnerAmountOwedOverdue: {
                title: 'Je betaling kon niet worden verwerkt',
                subtitle: (date?: string, purchaseAmountOwed?: string) =>
                    date && purchaseAmountOwed
                        ? `Je afschrijving van ${date} van ${purchaseAmountOwed} kon niet worden verwerkt. Voeg een betaalkaart toe om het openstaande bedrag te voldoen.`
                        : 'Voeg een betaalkaart toe om het openstaande bedrag te vereffenen.',
            },
            policyOwnerUnderInvoicing: {
                title: 'Je betaalgegevens zijn verouderd',
                subtitle: (date: string) => `Uw betaling is achterstallig. Betaal uw factuur vóór ${date} om onderbreking van de service te voorkomen.`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: 'Je betaalgegevens zijn verouderd',
                subtitle: 'Uw betaling is achterstallig. Betaal alstublieft uw factuur.',
            },
            billingDisputePending: {
                title: 'Je kaart kon niet worden belast',
                subtitle: (amountOwed: number, cardEnding: string) =>
                    `Je hebt bezwaar gemaakt tegen de ${amountOwed} afschrijving op de kaart die eindigt op ${cardEnding}. Je account wordt vergrendeld tot het bezwaar met je bank is afgehandeld.`,
            },
            cardAuthenticationRequired: {
                title: 'Uw betaalkaart is nog niet volledig geverifieerd.',
                subtitle: (cardEnding: string) => `Rond het verificatieproces af om je betaalkaart met eindigend op ${cardEnding} te activeren.`,
            },
            insufficientFunds: {
                title: 'Je kaart kon niet worden belast',
                subtitle: (amountOwed: number) =>
                    `Uw betaalkaart is geweigerd wegens onvoldoende saldo. Probeer het opnieuw of voeg een nieuwe betaalkaart toe om uw openstaand saldo van ${amountOwed} te vereffenen.`,
            },
            cardExpired: {
                title: 'Je kaart kon niet worden belast',
                subtitle: (amountOwed: number) => `Je betaalkaart is verlopen. Voeg een nieuwe betaalkaart toe om je openstaande saldo van ${amountOwed} te vereffenen.`,
            },
            cardExpireSoon: {
                title: 'Je kaart verloopt binnenkort',
                subtitle:
                    'Je betaalkaart verloopt aan het einde van deze maand. Klik op het menu met de drie puntjes hieronder om deze te vernieuwen en al je favoriete functies te blijven gebruiken.',
            },
            retryBillingSuccess: {
                title: 'Gelukt!',
                subtitle: 'Je kaart is succesvol belast.',
            },
            retryBillingError: {
                title: 'Je kaart kon niet worden belast',
                subtitle:
                    'Voordat je het opnieuw probeert, neem eerst rechtstreeks contact op met je bank om kosten van Expensify goed te keuren en eventuele blokkades te verwijderen. Probeer anders een andere betaalkaart toe te voegen.',
            },
            cardOnDispute: (amountOwed: string, cardEnding: string) =>
                `Je hebt bezwaar gemaakt tegen de ${amountOwed} afschrijving op de kaart die eindigt op ${cardEnding}. Je account wordt vergrendeld tot het bezwaar met je bank is afgehandeld.`,
            preTrial: {
                title: 'Begin een gratis proefperiode',
                subtitle: 'Als volgende stap kun je <a href="#">je configuratiechecklist voltooien</a>, zodat je team kan beginnen met declareren.',
            },
            trialStarted: {
                title: ({count}: {count: number}) => ({
                    one: 'Proefperiode: nog 1 dag!',
                    other: `Proefperiode: nog ${count} dagen!`,
                }),
                badgeTitle: ({count}: {count: number}) => ({
                    one: 'Nog 1 dag!',
                    other: `Nog ${count} dagen!`,
                }),
                subtitle: 'Voeg een betaalkaart toe om al je favoriete functies te blijven gebruiken.',
            },
            trialEnded: {
                title: 'Je gratis proefperiode is afgelopen',
                subtitle: 'Voeg een betaalkaart toe om al je favoriete functies te blijven gebruiken.',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `Je abonnement eindigt op ${date}`,
                subtitle: 'Schakel automatische verlenging in om je huidige prijs te behouden.',
                manage: 'Beheren',
            },
            earlyDiscount: {
                claimOffer: 'Aanbieding claimen',
                subscriptionPageTitle: (discountType: number) =>
                    `<strong>${discountType}% korting op je eerste jaar!</strong> Voeg gewoon een betaalkaart toe en start een jaarlijks abonnement.`,
                onboardingChatTitle: (discountType: number) => `Aanbieding voor beperkte tijd: ${discountType}% korting op je eerste jaar!`,
                subtitle: (days: number, hours: number, minutes: number, seconds: number) => `Dien in binnen ${days > 0 ? `${days}d :` : ''}${hours}u : ${minutes}m : ${seconds}s`,
            },
            travelInvoiceOverdue: {title: 'Je reisfactuur is verlopen', subtitle: (date: string) => `Betaal je reissfactuur vóór ${date} om reizen te blijven boeken.`},
            travelInvoiceOverdueLocked: {title: 'Reisboeking is gepauzeerd', subtitle: 'Je reisfactuur is verlopen. Betaal deze om weer reizen te kunnen boeken.'},
        },
        cardSection: {
            title: 'Betaling',
            subtitle: 'Voeg een kaart toe om je Expensify-abonnement te betalen.',
            addCardButton: 'Betaalkaart toevoegen',
            addPaymentCardTitle: 'Voeg een betaalkaart toe',
            addCard: 'Kaart toevoegen',
            cardInfo: (name: string, expiration: string, currency: string) => `Naam: ${name}, Vervaldatum: ${expiration}, Valuta: ${currency}`,
            cardNextPayment: (nextPaymentDate: string) => `Je volgende betaaldatum is ${nextPaymentDate}.`,
            cardEnding: (cardNumber: string) => `Kaart eindigend op ${cardNumber}`,
            changeCard: 'Betaalkaart wijzigen',
            changeCurrency: 'Betaalvaluta wijzigen',
            cardNotFound: 'Geen betaalkaart toegevoegd',
            retryPaymentButton: 'Betaling opnieuw proberen',
            authenticatePayment: 'Betaling verifiëren',
            requestRefund: 'Terugbetaling aanvragen',
            requestRefundModal: {
                full: 'Een terugbetaling krijgen is eenvoudig: downgrade je account vóór je volgende factureringsdatum en je ontvangt een terugbetaling. <br /> <br /> Let op: als je je account downgrade, worden je werkruimtes verwijderd. Deze actie kan niet ongedaan worden gemaakt, maar je kunt altijd een nieuwe werkruimte aanmaken als je van gedachten verandert.',
                confirm: 'Werkruimte(s) verwijderen en downgraden',
            },
            viewPaymentHistory: 'Betalingsgeschiedenis bekijken',
        },
        yourPlan: {
            title: 'Uw abonnement',
            exploreAllPlans: 'Bekijk alle abonnementen',
            customPricing: 'Aangepaste prijsstelling',
            asLowAs: (price: string) => `al vanaf ${price} per actieve deelnemer/maand`,
            pricePerMemberMonth: (price: string) => `${price} per lid/maand`,
            pricePerMemberPerMonth: (price: string) => `${price} per lid per maand`,
            perMemberMonth: 'per lid/maand',
            collect: {
                title: 'Incasseren',
                description: 'Het kleinzakelijke abonnement dat je onkosten, reizen en chat biedt.',
                priceAnnual: (lower: string, upper: string) => `Van ${lower}/actief lid met de Expensify Kaart, ${upper}/actief lid zonder de Expensify Kaart.`,
                pricePayPerUse: (lower: string, upper: string) => `Van ${lower}/actief lid met de Expensify Kaart, ${upper}/actief lid zonder de Expensify Kaart.`,
                benefit1: 'Bonnetjes scannen',
                benefit2: 'Terugbetalingen',
                benefit3: 'Beheer van bedrijfskaarten',
                benefit4: 'Declaraties en reisgoedkeuringen',
                benefit5: 'Boekingen en reisregels',
                benefit6: 'QuickBooks/Xero-integraties',
                benefit7: 'Chat over uitgaven, rapporten en ruimtes',
                benefit8: 'AI- en menselijke ondersteuning',
            },
            control: {
                title: 'Beheer',
                description: 'Declareren, reizen en chatten voor grotere bedrijven.',
                priceAnnual: (lower: string, upper: string) => `Van ${lower}/actief lid met de Expensify Kaart, ${upper}/actief lid zonder de Expensify Kaart.`,
                pricePayPerUse: (lower: string, upper: string) => `Van ${lower}/actief lid met de Expensify Kaart, ${upper}/actief lid zonder de Expensify Kaart.`,
                benefit1: 'Alles in het Collect-abonnement',
                benefit2: 'Meerlagige goedkeuringsworkflows',
                benefit3: 'Aangepaste onkostregels',
                benefit4: 'ERP-integraties (NetSuite, Sage Intacct, Oracle, Certinia)',
                benefit5: 'HR-integraties (Gusto, TriNet, Workday)',
                benefit6: 'SAML/SSO',
                benefit7: 'Aangepaste inzichten en rapportage',
                benefit8: 'Budgettering',
            },
            thisIsYourCurrentPlan: 'Dit is je huidige abonnement',
            downgrade: 'Downgraden naar Collect',
            upgrade: 'Upgraden naar Control',
            addMembers: 'Leden toevoegen',
            saveWithExpensifyTitle: 'Bespaar met de Expensify Kaart',
            saveWithExpensifyDescription: 'Gebruik onze besparingscalculator om te zien hoe cashback van de Expensify Kaart je Expensify‑rekening kan verlagen.',
            saveWithExpensifyButton: 'Meer informatie',
            plan: 'Plan',
        },
        compareModal: {
            comparePlans: 'Abonnementen vergelijken',
            subtitle: `<muted-text>Ontgrendel de functies die je nodig hebt met het pakket dat bij je past. <a href="${CONST.PRICING}">Bekijk onze prijspagina</a> voor een volledig overzicht van alle functies per pakket.</muted-text>`,
        },
        details: {
            title: 'Abonnementsgegevens',
            annual: 'Jaarabonnement',
            creditBalance: 'Creditsaldo',
            taxExempt: 'Vrijstelling van belasting aanvragen',
            taxExemptEnabled: 'Vrijgesteld van belasting',
            payPerUse: 'Betalen per gebruik',
            subscriptionSize: 'Abonnementsgrootte',
            zeroCommitment: 'Geen verplichtingen tegen het gereduceerde jaarlijkse abonnements­tarief',
        },
        subscriptionSize: {
            title: 'Abonnementsgrootte',
            yourSize: 'De grootte van je abonnement is het aantal open plaatsen dat in een bepaalde maand door actieve leden kan worden ingevuld.',
            eachMonth:
                'Elke maand dekt je abonnement tot het hierboven ingestelde aantal actieve leden. Telkens wanneer je je abonnementsomvang verhoogt, start je een nieuw 12-maandenabonnement met die nieuwe omvang.',
            note: 'Opmerking: Een actief lid is iedereen die onkostengegevens die aan de werkruimte van je bedrijf zijn gekoppeld heeft aangemaakt, bewerkt, ingediend, goedgekeurd, terugbetaald of geëxporteerd.',
            confirmDetails: 'Bevestig de details van je nieuwe jaarlijkse abonnement:',
            subscriptionSize: 'Abonnementsgrootte',
            activeMembers: (size: number) => `${size} actieve leden/maand`,
            subscriptionRenews: 'Abonnement wordt verlengd',
            youCantDowngrade: 'Je kunt je jaarlijkse abonnement niet downgraden.',
            youAlreadyCommitted: (size: number, date: string) =>
                `Je hebt je al vastgelegd op een jaarlijkse abonnementsomvang van ${size} actieve leden per maand tot ${date}. Je kunt op ${date} overstappen naar een gebruiksafhankelijk abonnement door automatisch verlengen uit te schakelen.`,
            error: {
                size: 'Voer een geldig abonnementsaantal in',
                sameSize: 'Voer een ander getal in dan de grootte van je huidige abonnement',
            },
        },
        paymentCard: {
            addPaymentCard: 'Betaalkaart toevoegen',
            enterPaymentCardDetails: 'Voer je betaalkaartgegevens in',
            security: 'Expensify is PCI-DSS-conform, gebruikt encryptie op bankniveau en maakt gebruik van redundante infrastructuur om je gegevens te beschermen.',
            learnMoreAboutSecurity: 'Meer informatie over onze beveiliging.',
        },
        expensifyCode: {
            title: 'Expensify-code',
            discountCode: 'Kortingscode',
            enterCode: 'Voer een Expensify-code in om toe te passen op je abonnement.',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `Je ontvangt ${promoDiscount}% korting op je volgende ${validBillingCycles ? `${validBillingCycles} ` : ''}factureringskosten.`,
            apply: 'Toepassen',
            error: {
                invalid: 'Deze code is ongeldig',
            },
        },
        paymentHistory: {
            title: 'Bekijk betalingsgeschiedenis',
            subtitle: 'Je volledige maandelijkse betalingsgeschiedenis die op deze rekening in rekening is gebracht.',
            payments: 'Betalingen',
            inclTax: 'incl. btw',
            empty: 'Nog geen betalingen.',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 actieve gebruiker',
                other: `${count} actieve gebruikers`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 lid',
                other: `${count} leden`,
            }),
            state: {paid: 'Betaald', cleared: 'Afgeboekt', failed: 'Mislukt', refunded: 'Terugbetaald', disputed: 'Betwist', balanceTransfer: 'Saldo-overboeking'},
            details: 'Betalingsgegevens',
            badge: {
                balanceTransferTo: ({email}: {email: string}) => `Saldo-overboeking naar ${email}`,
                balanceTransferFrom: ({email}: {email: string}) => `Saldo-overboeking van ${email}`,
                disputedPending: ({date}: {date: string}) => `Betwist op ${date} (In behandeling)`,
                disputedRefunded: ({date}: {date: string}) => `Betwist op ${date} (Terugbetaald)`,
                disputedClosed: ({date}: {date: string}) => `Betwist op ${date} (Gesloten)`,
                refundedOn: ({date}: {date: string}) => `Terugbetaald op ${date}`,
                refundedAmountOn: ({amount, date}: {amount: string; date: string}) => `${amount} terugbetaald op ${date}`,
            },
            billedTo: 'Gefactureerd aan',
            activity: 'Activiteit',
            findActiveUser: 'Zoek een actieve gebruiker',
            findMember: 'Zoek een lid',
            viewReceipt: 'Bon bekijken',
            viewInvoice: 'Factuur bekijken',
        },
        subscriptionSettings: {
            title: 'Abonnementsinstellingen',
            annual: 'Jaarlijks',
            autoRenew: 'Automatisch verlengen',
            autoIncrease: 'Automatisch jaarlijks aantal licenties verhogen',
            disableAutoRenew: 'Automatisch verlengen uitschakelen',
            helpUsImprove: 'Help ons Expensify verbeteren',
            whatsMainReason: 'Wat is de belangrijkste reden dat je automatische verlenging uitschakelt?',
            renewsOn: (date: string) => `Wordt verlengd op ${date}.`,
            pricingConfiguration: 'De prijs is afhankelijk van de configuratie. Kies voor de laagste prijs een jaarlijks abonnement en krijg de Expensify Kaart.',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>Lees meer op onze <a href="${CONST.PRICING}">prijspagina</a> of chat met ons team in je ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">#admins-kamer.</a>` : '#admins-kamer.'}</muted-text>`,
            estimatedPrice: 'Geschatte prijs',
            changesBasedOn: 'Dit verandert op basis van je gebruik van de Expensify Kaart en de abonnementsopties hieronder.',
            collectBillingDescription: 'Collect-werkruimtes worden maandelijks per lid gefactureerd, zonder jaarlijkse verplichting.',
            pricing: 'Prijzen',
            subscriptionType: 'Abonnementstype',
            memberCount: ({count}: {count: number}) => ({
                one: '1 lid',
                other: `${count} leden`,
            }),
            sizeNotSet: `<muted-text-label>Als je je abonnementsomvang nu niet instelt, stellen we die automatisch in op basis van het aantal actieve leden in je eerste maand. <a href="${CONST.PRICING}">Meer informatie</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `${code} toegepast`,
            addExpensifyCode: 'Expensify-code toevoegen',
            saveWithAnnualSubscription: 'Bespaar met een jaarlijks abonnement',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `Bespaar tot ${amountWithCurrency}/maand per actief lid. Extra plaatsen worden automatisch toegevoegd wanneer het aantal actieve gebruikers je abonnement overschrijdt, waardoor je jaarlijkse einddatum wordt verlengd.`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>Kies voor de laagste prijs een jaarlijks abonnement en vraag de Expensify Kaart aan. Lees meer op onze <a href="${CONST.PRICING}">prijspagina</a> of chat met ons team in je ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">#admins-kamer.</a>` : '#admins-kamer.'}</muted-text>`,
            secretExpensifyCodeApplied: 'Expensify-code toegepast',
        },
        cancelSubscription: {
            title: 'Abonnement opzeggen',
            subtitle: 'Wat is de belangrijkste reden dat je je abonnement opzegt?',
            subscriptionCanceled: {
                title: 'Abonnement geannuleerd',
                subtitle: 'Je jaarlijkse abonnement is opgezegd.',
                info: 'Als je je werkruimte(s) op basis van betalen-per-gebruik wilt blijven gebruiken, ben je helemaal klaar.',
                preventFutureActivity: (workspacesListRoute: string) =>
                    `Als je toekomstige activiteit en kosten wilt voorkomen, moet je je <a href="${workspacesListRoute}">werkruimte(s) verwijderen</a>. Let op: wanneer je je werkruimte(s) verwijdert, worden eventuele openstaande activiteiten die in de huidige kalendermaand hebben plaatsgevonden alsnog in rekening gebracht.`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `Om toekomstige activiteit en kosten te voorkomen, <a href="${workspacesListRoute}">archiveer al je betaalde werkruimtes</a>. Gearchiveerde werkruimtes met factureerbare activiteit in de huidige maand worden nog steeds in je factuur opgenomen.`,
            },
            requestSubmitted: {
                title: 'Aanvraag ingediend',
                subtitle:
                    'Bedankt dat je ons laat weten dat je je abonnement wilt opzeggen. We bekijken je verzoek en nemen binnenkort contact met je op via je chat met <concierge-link>Concierge</concierge-link>.',
            },
            acknowledgement: `Door het verzoek om opzegging erken en ga ik ermee akkoord dat Expensify volgens de Expensify <a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>Servicevoorwaarden</a> of een andere toepasselijke dienstverleningsovereenkomst tussen mij en Expensify niet verplicht is om een dergelijk verzoek te honoreren en dat Expensify de volledige beslissingsbevoegdheid behoudt met betrekking tot het al dan niet inwilligen van een dergelijk verzoek.`,
        },
    },
    feedbackSurvey: {
        tooLimited: 'Functionaliteit moet worden verbeterd',
        tooExpensive: 'Te duur',
        inadequateSupport: 'Onvoldoende klantenondersteuning',
        businessClosing: 'Bedrijf sluit, krimpt in, of is overgenomen',
        additionalInfoTitle: 'Naar welke software stap je over en waarom?',
        additionalInfoInputLabel: 'Je antwoord',
    },
    roomChangeLog: {
        updateRoomDescription: 'stel de kamerbeschrijving in op:',
        clearRoomDescription: 'heeft de kamerbeschrijving leeggemaakt',
        changedRoomAvatar: 'heeft de ruimte-avatar gewijzigd',
        removedRoomAvatar: 'heeft de kameravatar verwijderd',
    },
    delegate: {
        switchAccount: 'Van account wisselen:',
        switch: 'Wisselen',
        copilot: 'Copilot',
        copilotDelegatedAccess: 'Copilot: Gedelegeerde toegang',
        copilotDelegatedAccessDescription: 'Andere leden en medewerkers toegang geven tot je account.',
        learnMoreAboutDelegatedAccess: 'Meer informatie over gedelegeerde toegang',
        addCopilot: 'Co-piloot toevoegen',
        membersCanAccessYourAccount: 'Deze leden hebben toegang tot je account:',
        youCanAccessTheseAccounts: 'Je hebt toegang tot deze accounts:',
        role: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Volledig';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Beperkt';
                default:
                    return '';
            }
        },
        genericError: 'Oeps, er is iets misgegaan. Probeer het alsjeblieft opnieuw.',
        onBehalfOfMessage: (delegator: string) => `namens ${delegator}`,
        accessLevel: 'Toegangsniveau',
        confirmCopilot: 'Bevestig je copiloot hieronder.',
        accessLevelDescription: 'Kies hieronder een toegangs­niveau. Zowel Volledige als Beperkte toegang geven copilots de mogelijkheid om alle gesprekken en uitgaven te bekijken.',
        roleDescription: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Sta een ander lid toe om alle acties in je account namens jou uit te voeren. Omvat chatten, indienen, goedkeuren, betalingen, het bijwerken van instellingen en meer.';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Sta een ander lid toe om namens jou de meeste acties in je account uit te voeren. Goedgekeuringen, betalingen, afwijzingen en blokkeringen zijn uitgesloten.';
                default:
                    return '';
            }
        },
        removeCopilot: 'Copiloot verwijderen',
        removeCopilotConfirmation: 'Weet je zeker dat je deze copilot wilt verwijderen?',
        changeAccessLevel: 'Toegangsniveau wijzigen',
        makeSureItIsYou: 'We willen zeker weten dat jij het bent',
        enterSecurityCode: (contactMethod: string) =>
            `Voer de beveiligingscode in die naar ${contactMethod} is gestuurd om een copiloot toe te voegen. Deze zou binnen een of twee minuten moeten aankomen.`,
        enterSecurityCodeUpdate: (contactMethod: string) => `Voer de beveiligingscode in die naar ${contactMethod} is gestuurd om je copilot bij te werken.`,
        notAllowed: 'Niet zo snel...',
        noAccessMessage: Str.dedent(`
            Als copiloot heb je geen toegang tot
            deze pagina. Sorry!
        `),
        notAllowedMessage: (accountOwnerEmail: string) =>
            `Als <a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">copiloot</a> voor ${accountOwnerEmail} heb je geen toestemming om deze actie uit te voeren. Sorry!`,
        removeCopilotAccess: 'Mijn copilot-toegang verwijderen',
        removeCopilotAccessTitle: 'Copilot-toegang verwijderen?',
        removeCopilotAccessConfirmation: (delegatorName: string) =>
            `Weet je zeker dat je je copilot-toegang tot het Expensify-account van ${delegatorName} wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.`,
        removeCopilotAccessConfirm: 'Toegang verwijderen',
        copilotAccess: 'Copilot-toegang',
        leaveAccount: 'Account verlaten',
        leaveAccountConfirmationText: 'Je gaat terug naar je eigen account. Je wordt niet volledig uitgelogd.',
    },
    debug: {
        debug: 'Debug',
        details: 'Details',
        JSON: 'JSON',
        reportActions: 'Acties',
        reportActionPreview: 'Voorbeeld',
        nothingToPreview: 'Niets om te bekijken',
        editJson: 'JSON bewerken:',
        preview: 'Voorbeeld:',
        missingProperty: ({propertyName}: {propertyName: string}) => `${propertyName} ontbreekt`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `Ongeldige eigenschap: ${propertyName} - Verwacht: ${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `Ongeldige waarde - Verwacht: ${expectedValues}`,
        missingValue: 'Ontbrekende waarde',
        createReportAction: 'Actie rapport maken',
        reportAction: 'Rapportactie',
        report: 'Rapport',
        transaction: 'Transactie',
        violations: 'Overtredingen',
        transactionViolation: 'Transactieovertreding',
        hint: 'Gegevenswijzigingen worden niet naar de backend verzonden',
        textFields: 'Tekstvelden',
        numberFields: 'Getalvelden',
        booleanFields: 'Booleaanse velden',
        constantFields: 'Constante velden',
        dateTimeFields: 'Datum/tijd-velden',
        date: 'Datum',
        time: 'Tijd',
        none: 'Geen',
        visibleInLHN: 'Zichtbaar in LHN',
        GBR: 'GBR',
        RBR: 'RBR',
        true: 'waar',
        false: 'onwaar',
        viewReport: 'Rapport bekijken',
        viewTransaction: 'Transactie bekijken',
        createTransactionViolation: 'Transactieovertreding aanmaken',
        reasonVisibleInLHN: {
            hasDraftComment: 'Heeft conceptreactie',
            hasGBR: 'Heeft VK',
            hasRBR: 'Heeft RBR',
            pinnedByUser: 'Vastgezet door lid',
            hasIOUViolations: 'Heeft IOU-overtredingen',
            hasAddWorkspaceRoomErrors: 'Heeft fouten bij het toevoegen van werkruimtekamers',
            isUnread: 'Is ongelezen (focusmodus)',
            isArchived: 'Is gearchiveerd (meest recente modus)',
            isSelfDM: 'Is eigen DM',
            isFocused: 'Is tijdelijk gefocust',
        },
        reasonGBR: {
            hasJoinRequest: 'Heeft toetredingsverzoek (beheerderruimte)',
            isUnreadWithMention: 'Is ongelezen met vermelding',
            isWaitingForAssigneeToCompleteAction: 'Wacht totdat de verantwoordelijke de actie voltooit',
            hasChildReportAwaitingAction: 'Heeft onderliggend rapport dat op actie wacht',
            hasUnresolvedCardFraudAlert: 'Heeft onopgeloste kaartfraudewaarschuwing',
            hasDEWApproveFailed: 'DEW-goedkeuring mislukt',
        },
        reasonRBR: {
            hasErrors: 'Bevat fouten in rapport- of rapportactiedata',
            hasViolations: 'Heeft overtredingen',
            hasTransactionThreadViolations: 'Heeft transactiedraadschendingen',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: 'Er is een rapport dat op actie wacht',
            theresAReportWithErrors: 'Er is een rapport met fouten',
            theresAWorkspaceWithCustomUnitsErrors: 'Er is een werkruimte met fouten in aangepaste eenheden',
            theresAProblemWithAWorkspaceMember: 'Er is een probleem met een werkruimtelid',
            theresAProblemWithAWorkspaceReimbursementExport: 'Er is een probleem opgetreden met een exportinstelling voor een werkruimteverbinding.',
            theresAProblemWithAContactMethod: 'Er is een probleem met een contactmethode',
            aContactMethodRequiresVerification: 'Een contactmethode vereist verificatie',
            theresAProblemWithAPaymentMethod: 'Er is een probleem met een betaalmethode',
            theresAProblemWithAWorkspace: 'Er is een probleem met een werkruimte',
            theresAProblemWithYourReimbursementAccount: 'Er is een probleem met je terugbetalingsrekening',
            theresABillingProblemWithYourSubscription: 'Er is een factureringsprobleem met je abonnement',
            yourSubscriptionHasBeenSuccessfullyRenewed: 'Je abonnement is succesvol verlengd',
            theresWasAProblemDuringAWorkspaceConnectionSync: 'Er is een probleem opgetreden tijdens een synchronisatie van de werkruimtekoppeling',
            theresAProblemWithYourWallet: 'Er is een probleem met je wallet',
            theresAProblemWithYourWalletTerms: 'Er is een probleem met de voorwaarden van je wallet',
            aBankAccountIsLocked: 'Een bankrekening is geblokkeerd',
            completeHrSetup: 'HR-configuratie voltooien',
            theresAProblemWithAnHRConnection: 'Er is een probleem met een HR-verbinding',
            theresAProblemWithYourAgent: 'Er is een probleem met je agent(en)',
            theresAProblemWithAGmailConnection: 'Er is een probleem met een Gmail-verbinding',
        },
    },
    emptySearchView: {
        takeATestDrive: 'Maak een proefrit',
    },
    migratedUserWelcomeModal: {
        title: 'Welkom bij New Expensify!',
        subtitle: 'Het bevat alles wat je kent en leuk vindt aan onze klassieke ervaring, plus een heleboel upgrades om je leven nog makkelijker te maken:',
        confirmText: 'Laten we gaan!',
        helpText: 'Probeer demo van 2 minuten',
        features: {
            search: 'Krachtigere zoekfunctie op mobiel, web en desktop',
            concierge: 'Ingebouwde Concierge-AI om je onkosten te automatiseren',
            chat: 'Chat over elke uitgave om vragen snel op te lossen',
        },
    },
    submitPlanWelcomeModal: {
        title: 'Wil je een GRATIS werknemersabonnement?',
        description: 'Wacht niet tot je bedrijf Expensify gaat gebruiken. We hebben een gratis abonnement speciaal voor jou gemaakt:',
        confirmText: 'Kies het gratis abonnement',
        dismissText: 'Nee, bedankt',
        features: {
            getReimbursed: 'Krijg sneller terugbetaald, direct in Expensify',
            buildReports: 'Maak onkostenrapporten in enkele seconden',
            categorize: 'Categoriseer je uitgaven',
            inviteBoss: 'Nodig je baas uit wanneer je er klaar voor bent',
        },
    },
    productMarketingWindow: {
        insights: {heading: 'Inzichten: je uitgaven, uitgelegd.', body: 'Zie in één klik waar je geld naartoe gaat, wat je afsluiting vertraagt en de cijfers achter dit alles.'},
        tryItOut: 'Probeer het uit',
    },
    productTrainingTooltip: {
        conciergeLHNGBR: '<tooltip>Begin <strong>hier!</strong></tooltip>',
        accountSwitcher: '<tooltip>Je kunt nu copilot worden in een ander account!</tooltip>',
        outstandingFilter: '<tooltip>Filter voor uitgaven\ndie <strong>goedkeuring nodig hebben</strong></tooltip>',
        scanTestDriveTooltip: '<tooltip>Stuur deze bon om\n<strong>de proefrit te voltooien!</strong></tooltip>',
        gpsTooltip: '<tooltip>GPS-tracking bezig! Als je klaar bent, stop dan hieronder met bijhouden.</tooltip>',
        hasFilterNegation: '<tooltip>Zoek naar uitgaven zonder bonnen met <strong>-has:receipt</strong>.</tooltip>',
        mileageRateAutoUpdated: '<tooltip>We hebben het tarief bijgewerkt op basis van je reisdatum.</tooltip>',
        markAllAsRead: '<tooltip>Klik met de rechtermuisknop om <strong>alles als gelezen te markeren</strong>.</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>Houd ingedrukt om <strong>alles als gelezen te markeren</strong>.</tooltip>',
        connectionsMoved: 'Al je connecties op één plek',
    },
    discardChangesConfirmation: {
        title: 'Wijzigingen negeren?',
        body: 'Weet je zeker dat je de aangebrachte wijzigingen wilt weggooien?',
        confirmText: 'Wijzigingen weggooien',
    },
    scheduledCall: {
        book: {
            title: 'Afspraak plannen',
            description: 'Zoek een tijdstip dat voor jou uitkomt.',
            slots: ({date}: {date: string}) => `<muted-text>Beschikbare tijden voor <strong>${date}</strong></muted-text>`,
        },
        confirmation: {
            title: 'Gesprek bevestigen',
            description: 'Controleer of de onderstaande gegevens er goed uitzien. Zodra je het gesprek bevestigt, sturen we een uitnodiging met meer informatie.',
            setupSpecialist: 'Je accountmanager',
            meetingLength: 'Vergaderduur',
            dateTime: 'Datum en tijd',
            minutes: '30 minuten',
        },
        callScheduled: 'Gesprek gepland',
    },
    autoSubmitModal: {
        title: 'Alles duidelijk en ingediend!',
        description: 'Alle waarschuwingen en overtredingen zijn gewist, dus:',
        submittedExpensesTitle: 'Deze onkosten zijn ingediend',
        submittedExpensesDescription: 'Deze declaraties zijn naar je fiatteur gestuurd, maar kunnen nog worden bewerkt totdat ze zijn goedgekeurd.',
        pendingExpensesTitle: 'Openstaande declaraties zijn verplaatst',
        pendingExpensesDescription: 'Alle openstaande kaartuitgaven zijn verplaatst naar een apart rapport totdat ze worden geboekt.',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: 'Maak een proefrit van 2 minuten',
        },
        banner: {
            currentlyTestDrivingExpensify: 'Je bent Expensify momenteel aan het uitproberen',
            readyForTheRealThing: 'Klaar voor het echte werk?',
            getStarted: 'Aan de slag',
        },
        employeeInviteMessage: (name: string) => `# ${name} heeft je uitgenodigd om Expensify uit te proberen
Hoi! Ik heb zojuist *3 maanden gratis* geregeld om Expensify uit te proberen, de snelste manier om onkosten te verwerken.

Hier is een *proefbon* om je te laten zien hoe het werkt:`,
    },
    export: {
        downloadStatementPDF: 'Afschrift downloaden',
        basicExport: 'Standaardexport',
        reportLevelExport: 'Alle gegevens - rapportniveau',
        expenseLevelExport: 'Alle gegevens - uitgaveniveau',
        multipleTaxExport: 'Canadese export met meerdere belastingen',
        reconciliationAllExpenses: 'Afstemming - Alle uitgaven',
        exportInProgress: 'Export bezig',
        conciergeWillSend: 'Concierge stuurt je het bestand zo meteen.',
        currentView: 'Huidige weergave',
        currentViewGroupsOnly: 'Huidige weergave (alleen groepen)',
        expensifyCardSettlements: 'Expensify Kaart-afrekeningen',
        convertedCurrency: 'Omgerekende valuta',
        taxCurrency: 'Belastingvaluta',
        totalPerAttendeeCurrency: 'Valuta per deelnemer',
        reportCurrency: 'Rapportvaluta',
        reimbursableCurrency: 'Vergoedbare valuta',
        nonReimbursableCurrency: 'Niet-vergoedbare valuta',
        debitedCurrency: 'Afgeschreven valuta',
        reimbursedCurrency: 'Terugbetaalde valuta',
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
        receiptsFailedBody: 'Uw bonnetjes konden niet worden gedownload. Probeer het later opnieuw.',
        noReceiptsTitle: 'Geen bonnetjes om te downloaden',
        noReceiptsBody: 'Geen van de uitgaven in dit rapport heeft downloadbare bonnetjes.',
        receiptsPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} van ${total} bonnetjes zijn succesvol geëxporteerd. Als de download niet automatisch is gestart, gebruik dan de knop hieronder.`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Close',
        truncatedBody: 'Let op! Deze export was te groot en is beperkt tot de eerste 50.000 rapporten die aan je zoekopdracht voldeden.',
    },
    domain: {
        notVerified: 'Niet geverifieerd',
        accountMergeRequests: 'Verzoeken om accounts samen te voegen',
        retry: 'Opnieuw proberen',
        requestSent: 'Aanvraag verzonden',
        requestAccessError: 'We konden je aanvraag niet verzenden. Probeer het opnieuw.',
        verifyDomain: {
            title: 'Domein verifiëren',
            beforeProceeding: ({domainName}: {domainName: string}) =>
                `Controleer voordat je verdergaat of jij eigenaar bent van <strong>${domainName}</strong> door de DNS-instellingen ervan bij te werken.`,
            accessYourDNS: ({domainName}: {domainName: string}) => `Ga naar je DNS-provider en open de DNS-instellingen voor <strong>${domainName}</strong>.`,
            addTXTRecord: 'Voeg het volgende TXT-record toe:',
            saveChanges: 'Sla de wijzigingen op en kom hier terug om je domein te verifiëren.',
            youMayNeedToConsult: `Mogelijk moet je de IT-afdeling van je organisatie raadplegen om de verificatie te voltooien. <a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">Meer informatie</a>.`,
            warning: 'Na verificatie ontvangen alle Expensify-leden op je domein een e-mail waarin staat dat hun account onder jouw domein zal worden beheerd.',
            codeFetchError: 'Kon verificatiecode niet ophalen',
            genericError: 'We konden je domein niet verifiëren. Probeer het opnieuw en neem contact op met Concierge als het probleem aanhoudt.',
        },
        domainVerified: {
            title: 'Domein geverifieerd',
            header: 'Wooo! Je domein is geverifieerd',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>Het domein <strong>${domainName}</strong> is succesvol geverifieerd en je kunt nu SAML en andere beveiligingsfuncties instellen.</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'SAML Single Sign-On (SSO)',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text><a href="${CONST.SAML_HELP_URL}">SAML SSO</a> is een beveiligingsfunctie die je meer controle geeft over hoe leden met <strong>${domainName}</strong>-e-mails inloggen bij Expensify. Om dit in te schakelen, moet je jezelf verifiëren als een bevoegde bedrijfsbeheerder.</muted-text>`,
            fasterAndEasierLogin: 'Sneller en makkelijker inloggen',
            moreSecurityAndControl: 'Meer beveiliging en controle',
            onePasswordForAnything: 'Eén wachtwoord voor alles',
        },
        goToDomain: 'Ga naar domein',
        samlLogin: {
            title: 'SAML-login',
            subtitle: `<muted-text>Configureer aanmelden van leden met <a href="${CONST.SAML_HELP_URL}">SAML Single Sign-On (SSO)</a>.</muted-text>`,
            enableSamlLogin: 'SAML-login inschakelen',
            allowMembers: 'Leden toestaan in te loggen met SAML.',
            requireSamlLogin: 'SAML-login vereisen',
            anyMemberWillBeRequired: 'Alle leden die met een andere methode zijn ingelogd, moeten zich opnieuw authenticeren met SAML.',
            enableError: 'Instelling voor inschakelen van SAML kon niet worden bijgewerkt',
            requireError: 'Kon SAML-vereiste-instelling niet bijwerken',
            disableSamlRequired: 'Uitschakelen SAML vereist',
            oktaWarningPrompt: 'Weet je het zeker? Dit schakelt ook Okta SCIM uit.',
            requireWithEmptyMetadataError: 'Voeg hieronder de Identity Provider-metadata toe om in te schakelen',
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>Schakel <a href="${twoFactorAuthSettingsUrl}">het verplicht instellen van twee-factor-authenticatie</a> uit om SAML-aanmelding in te schakelen.</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'SAML-configuratiedetails',
            subtitle: 'Gebruik deze gegevens om SAML in te stellen.',
            identityProviderMetadata: 'Metagegevens van identiteitsprovider',
            entityID: 'Entiteits-ID',
            nameIDFormat: 'Naam-ID-indeling',
            loginUrl: 'Login-URL',
            acsUrl: 'ACS (Assertion Consumer Service)-URL',
            logoutUrl: 'Logout-URL',
            sloUrl: 'SLO-URL (Single Logout)',
            serviceProviderMetaData: 'Serviceprovider-metadata',
            oktaScimToken: 'Okta SCIM-token',
            revealToken: 'Token weergeven',
            fetchError: 'Kon SAML-configuratiedetails niet ophalen',
            setMetadataGenericError: 'Kon SAML-metadata niet instellen',
        },
        accessRestricted: {
            headerTitle: 'Toegang beperkt',
            title: 'Verificatie vereist',
            description: (domainName: string) =>
                `<muted-text><centered-text>Verifieer jezelf als bevoegde bedrijfsbeheerder voor <strong>${domainName}</strong> of vraag toegang aan bij bestaande beheerders.</centered-text></muted-text>`,
            requestAdminAccess: 'Beheerderstoegang aanvragen',
            verifyYourself: 'Verifieer jezelf',
        },
        addDomain: {
            title: 'Domein toevoegen',
            subtitle: 'Voer de naam in van het privédomein dat je wilt openen (bijv. expensify.com).',
            domainName: 'Domeinnaam',
            newDomain: 'Nieuw domein',
            alreadyHaveAccessError: 'Dit domein bestaat al in je account.',
        },
        domainAlreadyExists: {
            headerTitle: 'Domein bestaat al',
            title: 'Domein al ingesteld. Toegang aanvragen?',
            description: 'Iemand heeft dit domein al ingesteld in Expensify. Wil je beheerderstoegang aanvragen?',
            requestAccess: 'Beheerderstoegang aanvragen',
        },
        domainAdded: {
            title: 'Domein toegevoegd',
            description: 'Vervolgens moet je het eigendom van het domein verifiëren en je beveiligingsinstellingen aanpassen.',
            configure: 'Configureren',
        },
        enhancedSecurity: {
            title: 'Verbeterde beveiliging',
            subtitle: 'Vereis dat leden op je domein inloggen via single sign-on, beperk het aanmaken van werkruimtes en meer.',
            enable: 'Inschakelen',
        },
        domainAdmins: 'Domeinbeheerders',
        admins: {
            title: 'Beheerders',
            findAdmin: 'Beheerder zoeken',
            primaryContact: 'Primair contactpersoon',
            addPrimaryContact: 'Primair contactpersoon toevoegen',
            setPrimaryContactError: 'Kan hoofdcontact niet instellen. Probeer het later opnieuw.',
            consolidatedDomainBilling: 'Geconsolideerde domeinfacturering',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>Indien ingeschakeld betaalt de primaire contactpersoon voor alle werkruimtes die eigendom zijn van leden van <strong>${domainName}</strong> en ontvangt diegene alle factuurbewijzen.</muted-text-label></comment>`,
            consolidatedDomainBillingError: 'Gefactureerde geconsolideerde domeinen konden niet worden gewijzigd. Probeer het later opnieuw.',
            consolidatedDomainBillingLockedMessage:
                'Alleen de primaire contactpersoon kan geconsolideerde domeinfacturering inschakelen. Om dit in te schakelen, maak eerst jezelf de primaire contactpersoon.',
            primaryContactConsolidatedBillingMessage: (domainName: string) =>
                `<muted-text>Geconsolideerde domeinfacturatie is ingeschakeld, dus je kunt jezelf alleen als primaire contactpersoon instellen. De primaire contactpersoon betaalt voor alle werkruimtes die eigendom zijn van leden van <strong>${domainName}</strong>.</muted-text>`,
            primaryContactPaymentCardTitle: 'Voer je betaalkaart in om de primaire contactpersoon te worden',
            consolidatedBillingPaymentCardTitle: 'Voer je betaalkaart in om geconsolideerde domeinfacturatie in te schakelen',
            paymentCardSuccessTitle: 'Yes! Helemaal klaar.',
            primaryContactSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>Je bent nu de primaire contactpersoon voor <strong>${domainName}</strong>. Jouw kaart betaalt voor alle werkruimtes die eigendom zijn van de leden.</centered-text></muted-text>`,
            consolidatedBillingSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>Geconsolideerde domeinfacturatie is ingeschakeld voor <strong>${domainName}</strong>. Je kaart betaalt voor alle werkruimtes die eigendom zijn van de leden.</centered-text></muted-text>`,
            primaryContactNoCardMobileMessage:
                'Om de primaire contactpersoon te worden met geconsolideerde domeinfacturatie ingeschakeld, voeg je eerst een betaalkaart toe. Je kunt in de mobiele app geen betaalkaart toevoegen.',
            consolidatedBillingNoCardMobileMessage:
                'Om geconsolideerde domeinfacturatie in te schakelen, voeg eerst een betaalkaart toe. Je kunt geen betaalkaart toevoegen in de mobiele app.',
            addAdmin: 'Beheerder toevoegen',
            addAdminError: 'Kan dit lid niet als beheerder toevoegen. Probeer het opnieuw.',
            requests: 'Verzoeken',
            approveRequestError: 'Kan dit verzoek niet goedkeuren. Probeer het opnieuw.',
            declineRequestError: 'Kan dit verzoek niet weigeren. Probeer het opnieuw.',
            revokeAdminAccess: 'Beheerdersrechten intrekken',
            cantRevokeAdminAccess: 'Kan beheerdersrechten niet intrekken van de technische contactpersoon',
            error: {
                removeAdmin: 'Kan deze gebruiker niet als beheerder verwijderen. Probeer het opnieuw.',
                removeDomain: 'Dit domein kan niet worden verwijderd. Probeer het opnieuw.',
                removeDomainNameInvalid: 'Voer uw domeinnaam in om deze opnieuw in te stellen.',
            },
            resetDomain: 'Domein resetten',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `Typ <strong>${domainName}</strong> om het resetten van het domein te bevestigen.`,
            enterDomainName: 'Voer hier je domeinnaam in',
            resetDomainInfo: `Deze actie is <strong>definitief</strong> en de volgende gegevens worden verwijderd: <br/> <bullet-list><bullet-item>Bedrijfskaartverbindingen en alle niet-ingediende uitgaven van die kaarten</bullet-item><bullet-item>SAML- en groepsinstellingen</bullet-item><bullet-item>Reisgegevens en toegang tot Expensify Travel</bullet-item></bullet-list> Alle accounts, werkruimtes, rapporten, uitgaven en andere gegevens blijven behouden. <br/><br/>Opmerking: je kunt dit domein uit je domeinlijst verwijderen door het bijbehorende e-mailadres uit je <a href="#">contactmethoden</a> te verwijderen.`,
        },
        domainMembers: 'Domeinleden',
        members: {
            title: 'Leden',
            findMember: 'Lid zoeken',
            addMember: 'Lid toevoegen',
            allMembers: 'Alle leden',
            email: 'E-mailadres',
            closeAccount: () => ({
                one: 'Account sluiten',
                other: 'Accounts sluiten',
            }),
            closeAccountPrompt: 'Weet je het zeker? Deze actie is permanent.',
            forceCloseAccount: () => ({one: 'Account geforceerd sluiten', other: 'Accounts geforceerd sluiten'}),
            safeCloseAccount: () => ({
                one: 'Account veilig sluiten',
                other: 'Accounts veilig sluiten',
            }),
            closeAccountInfo: () => ({
                one: 'We raden aan om de account veilig te sluiten om te vermijden dat je deze moet sluiten als er zijn: <bullet-list><bullet-item>Openstaande goedkeuringen</bullet-item><bullet-item>Actieve terugbetalingen</bullet-item><bullet-item>Geen alternatieve inlogmethoden</bullet-item></bullet-list>Anders kun je de bovenstaande veiligheidsmaatregelen negeren en de geselecteerde account geforceerd sluiten.',
                other: 'We raden aan om de accounts veilig te sluiten om te vermijden dat je deze moet sluiten als er zijn: <bullet-list><bullet-item>Openstaande goedkeuringen</bullet-item><bullet-item>Actieve terugbetalingen</bullet-item><bullet-item>Geen alternatieve inlogmethoden</bullet-item></bullet-list>Anders kun je de bovenstaande veiligheidsmaatregelen negeren en de geselecteerde accounts geforceerd sluiten.',
            }),
            error: {
                removeMember: 'Kan deze gebruiker niet verwijderen. Probeer het opnieuw.',
                addMember: 'Kan dit lid niet toevoegen. Probeer het opnieuw.',
                vacationDelegate: 'Kan deze gebruiker niet als vakantiemandataris instellen. Probeer het opnieuw.',
                moveMember: 'Kan dit lid niet verplaatsen. Probeer het opnieuw.',
                moveMemberNotPolicyAdmin:
                    'Kan het lid niet naar de domeingroep verplaatsen. U moet Beleidsbeheerder zijn voor het Voorkeursbeleid dat is ingesteld op de domeingroep waarnaar u deze gebruiker probeert te verplaatsen.',
            },
            cannotSetVacationDelegateForMember: (email: string) =>
                `Je kunt geen vakantiemandataris instellen voor ${email} omdat die persoon momenteel gedelegeerde is voor de volgende leden:`,
            reportSuspiciousActivityPrompt: (email: string) =>
                `Weet je het zeker? Hiermee wordt het account van <strong>${email}</strong> vergrendeld. <br /><br /> Ons team zal het account vervolgens beoordelen en ongeautoriseerde toegang verwijderen. Om weer toegang te krijgen, moeten ze samenwerken met Concierge.`,
            signOutAllDevicesConfirmation: 'Dit lid wordt uitgelogd op alle apparaten. Het lid moet opnieuw inloggen om Expensify te gebruiken.',
            signOutAllDevicesError: 'We konden dit lid niet uitloggen. Probeer het opnieuw.',
            signOutAllDevicesSuccess: 'Dit lid is uitgelogd op alle apparaten.',
            reportSuspiciousActivityConfirmationPrompt:
                'We beoordelen de account om te verifiëren dat het veilig is om deze te ontgrendelen en nemen via Concierge contact op als we vragen hebben.',
            emptyMembers: {title: 'Geen leden in deze groep', subtitle: 'Voeg een lid toe of probeer het filter hierboven te wijzigen.'},
            moveToGroup: 'Verplaatsen naar groep',
            noBulkActionsAvailable: 'Geen opties beschikbaar voor de geselecteerde rijen.',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: 'Kies waar je 1 lid naartoe wilt verplaatsen.',
                other: `Kies waar je ${count} leden naartoe wilt verplaatsen.`,
            }),
            domainGroup: 'Domeingroep',
            chooseWhereToMoveName: ({name}: {name: string}) => `Kies waar je ${name} naartoe wilt verplaatsen.`,
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) =>
                    `<muted-text>Verifieer je domein voor meer controle over leden met <strong>${domainName}</strong> in Expensify.</muted-text>`,
                controlPolicyCreation: 'Aanmaken van werkruimtes beperken',
                enableSamlSso: 'SAML-SSO inschakelen',
                enforce2FA: '2FA afdwingen',
            },
        },
        common: {
            settings: 'Instellingen',
            forceTwoFactorAuth: 'Tweeledige verificatie afdwingen',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) =>
                `<muted-text>Schakel <a href="${samlPageUrl}">SAML</a> uit om het gebruik van twee-factor-authenticatie af te dwingen.</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>Tweeledige verificatie vereisen voor alle leden van dit domein. Domeinleden worden gevraagd om tweefactorauthenticatie voor hun account in te stellen wanneer ze zich aanmelden.</muted-text>`,
            forceTwoFactorAuthError: 'Verplichte twee-factor-authenticatie kon niet worden gewijzigd. Probeer het later opnieuw.',
            resetTwoFactorAuth: 'Tweeledige verificatie opnieuw instellen',
            error: 'Deze wijziging kon niet worden opgeslagen. Probeer het opnieuw.',
            neverMind: 'Laat maar',
        },
        groups: {
            title: 'Groepen',
            memberCount: () => ({one: '1 lid', other: (count: number) => `${count} leden`}),
            defaultGroup: 'Standaardgroep voor nieuwe leden',
            defaultGroupPrompt: (currentName: string, newName: string) =>
                `Weet je zeker dat je ${newName} de standaardgroep wilt maken? Nieuwe leden worden uitgenodigd voor deze groep in plaats van de vorige standaardgroep (${currentName}). `,
            makeDefault: 'Standaard maken',
            createGroupError: 'Kan deze groep niet aanmaken. Probeer het opnieuw.',
            permissions: 'Groepsmachtigingen',
            createNewGroupButton: 'Nieuwe groep',
            createGroupSubmitButton: 'Groep aanmaken',
            expensifyCardPreferredWorkspace: 'Voorkeurswerkruimte voor kaart',
            expensifyCardPreferredWorkspaceDescription:
                'Alle transacties met de Expensify Kaart en bedrijfspassen worden aangemaakt in de kaartvoorkeurswerkruimte in plaats van in de voorkeurswerkruimte. Als je deze functie inschakelt, wordt de instelling voor de voorkeurswerkruimte overschreven, maar alleen voor kaarttransacties.',
            strictlyEnforceWorkspaceRules: 'Werkruimteregels strikt afdwingen',
            strictlyEnforceWorkspaceRulesDescription:
                'Aan alle werkruimteregels moet worden voldaan voordat een rapport kan worden ingediend. Handmatige uitzonderingen zijn niet toegestaan.',
            restrictExpenseWorkspaceCreation: 'Aanmaken/verwijderen van onkostenwerkruimte beperken',
            restrictExpenseWorkspaceCreationDescription:
                'Voorkom dat leden een onkostenwerkruimte kunnen aanmaken of zichzelf uit een onkostenwerkruimte kunnen verwijderen. Dit is nuttig om te voorkomen dat mensen Expensify gebruiken om rapporten in te dienen voor gebruik buiten jouw domein, wanneer dit wordt gecombineerd met strikte werkruimtehandhaving.',
            deleteGroup: 'Groep verwijderen',
            deleteGroupDangerConfirmationModal: 'Groep verwijderen',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) =>
                `Weet je het zeker? Dit wijst alle leden opnieuw toe aan de standaardgroep (${defaultGroupName}) en kan niet ongedaan worden gemaakt.`,
            deleteGroupError: 'Kan deze groep niet verwijderen. Probeer het opnieuw.',
            preferredWorkspace: 'Voorkeurswerkruimte',
            preferredWorkspaceDescription: (enabled: boolean) => `Alle nieuwe rapporten en uitgaven worden aangemaakt in ${enabled ? 'de geselecteerde voorkeurs' : 'deze'} werkruimte.`,
            preferredWorkspaceSelectDescription: 'Alle nieuwe uitgaven en rapporten worden aangemaakt in deze werkruimte.',
            noWorkspacesMessage: 'Er zijn geen werkruimtes op dit domein. Een werkruimte is vereist om deze beperking in te schakelen.',
            restrictDefaultLoginSelection: 'Standaard login-selectie beperken',
            restrictDefaultLoginSelectionDescription: 'Voorkomt dat leden hun login-e-mail wijzigen naar een adres buiten het bedrijfsdomein om beleidsbeperkingen te omzeilen.',
            expensifyCardPreferredWorkspaceDisabledMessage:
                'Schakel eerst een voorkeurswerkruimte in en stel een Expensify Kaart of een bedrijfskaartfeed in op je domein om deze instelling in te schakelen.',
            findGroup: 'Groep zoeken',
        },
    },
    proactiveAppReview: {
        title: 'Geniet je van de nieuwe Expensify?',
        description: 'Laat het ons weten, zodat we je uitgavenervaring nog beter kunnen maken.',
        positiveButton: 'Ja!',
        negativeButton: 'Niet echt',
    },
    trialPaymentReminder: {
        title: 'Blijf de deadline voor',
        subtitle: 'Wacht niet tot het laatste moment, voeg vandaag nog je betaalmethode toe om doorlopende toegang tot je uitgaven op Expensify te garanderen.',
        trialEndsInDays: () => ({
            one: 'Proefperiode eindigt over 1 dag',
            other: (pluralCount: number) => `Proefperiode eindigt over ${pluralCount} dagen`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `Proefperiode eindigt over ${hours}u : ${minutes}m : ${seconds}s`,
        closeButton: 'Sluiten',
        addPaymentCardButton: 'Betaalkaart toevoegen',
    },
    monthPickerPage: {month: 'Maand', selectMonth: 'Selecteer een maand'},
    emailIssuePage: {
        title: 'E-mailprobleem',
        intro: (login: string) => `Onze e-mailprovider is gestopt met verzenden naar <strong>${login}</strong> vanwege afleveringsproblemen. Om dit op te lossen:`,
        confirmEmailTitle: 'Bevestig je e-mailadres',
        confirmEmailDescription: (login: string) =>
            `Zorg ervoor dat <strong>${login}</strong> correct is gespeld en een echte inbox is. Aliassen zoals "expenses@domain.com" hebben hun eigen werkende inbox nodig om in te loggen bij Expensify.`,
        allowlistTitle: 'expensify.com op de allowlist zetten',
        allowlistDescription: `Voeg <strong>expensify.com</strong> toe aan de allowlist van je e-mailclient. Mogelijk moet IT de serverinstellingen aanpassen via <a href="${CONST.SET_NOTIFICATION_LINK}">deze instructies</a>.`,
        getHelpFromConcierge: 'Krijg hulp van Concierge',
        completedSteps: 'Ik heb de bovenstaande stappen voltooid',
        errorTitle: 'Er is iets misgegaan. Probeer het opnieuw.',
        errorPrompt: 'Het lijkt erop dat er iets misging. Probeer het opnieuw. Als het probleem blijft bestaan, neem dan contact op met Concierge.',
    },
    bulkAction: {
        approvingTitle: 'Rapporten goedkeuren...',
        unapprovingTitle: 'Goedkeuring van rapporten intrekken...',
        submittingTitle: 'Rapporten worden ingediend...',
        payingTitle: 'Rapporten markeren als betaald...',
        payingWithBankTitle: 'Rapporten worden betaald...',
        holdingTitle: 'Uitgaven vasthouden...',
        unholdingTitle: 'Blokkering van uitgaven opheffen...',
        rejectingTitle: 'Uitgaven afwijzen...',
        deletingTitle: 'Rapporten verwijderen...',
        deletingExpensesTitle: 'Uitgaven verwijderen...',
        runningBody: 'Wacht een paar minuten, of laat Concierge je een bericht sturen zodra het klaar is.',
        changingWorkspaceTitle: 'Rapporten verplaatsen...',
        sendFromConcierge: 'Stuur me een bericht als het klaar is',
        conciergeTitle: 'Zeker weten!',
        conciergeBody: 'Concierge stuurt je een bericht zodra het klaar is.',
        goToConcierge: 'Ga naar Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} van ${count} rapport goedgekeurd`,
            other: `${doneCount} van ${count} rapporten goedgekeurd`,
        }),
        unapprovedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Goedkeuring ingetrokken voor ${doneCount} van ${count} rapport`,
            other: `Goedkeuring ingetrokken voor ${doneCount} van ${count} rapporten`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} van ${count} rapport ingediend`,
            other: `${doneCount} van ${count} rapporten ingediend`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} van ${count} rapport als betaald gemarkeerd`,
            other: `${doneCount} van ${count} rapporten als betaald gemarkeerd`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} van de ${count} rapporten betaald`,
            other: `${doneCount} van ${count} rapporten betaald`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Uitgaven vastgehouden in ${doneCount} van ${count} rapport`,
            other: `Uitgaven vastgehouden in ${doneCount} van ${count} rapporten`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Blokkering van uitgaven opgeheven in ${doneCount} van ${count} rapport`,
            other: `Blokkering van uitgaven opgeheven in ${doneCount} van ${count} rapporten`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Uitgaven afgewezen in ${doneCount} van ${count} rapport`,
            other: `Uitgaven afgewezen in ${doneCount} van ${count} rapporten`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} van ${count} rapport verwijderd`,
            other: `${doneCount} van ${count} rapporten verwijderd`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Uitgaven verwijderd in ${doneCount} van ${count} rapport`,
            other: `Uitgaven verwijderd in ${doneCount} van ${count} rapporten`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Werkruimte gewijzigd in ${doneCount} van ${count} rapport`,
            other: `Werkruimte gewijzigd in ${doneCount} van ${count} rapporten`,
        }),
        noReportsTitle: 'Geen overeenkomende rapporten',
        noReportsBody: 'Geen van de rapporten die je hebt geselecteerd had deze actie nodig.',
        viewFailedReports: 'Rapporten bekijken',
        viewUnreportedExpenses: 'Niet-gerapporteerde uitgaven bekijken',
        failedTitle: 'Er is iets misgegaan',
        failedBody: 'Deze actie kon niet worden gestart. Probeer het later opnieuw.',
        notApprovedBody: ({count}: {count: number}) => ({
            one: '1 rapport kon niet worden goedgekeurd.',
            other: `${count} rapporten konden niet worden goedgekeurd.`,
        }),
        notUnapprovedBody: ({count}: {count: number}) => ({
            one: 'De goedkeuring van 1 rapport kon niet worden ingetrokken.',
            other: `De goedkeuring van ${count} rapporten kon niet worden ingetrokken.`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: '1 rapport kon niet worden ingediend.',
            other: `${count} rapporten konden niet worden ingediend.`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: '1 rapport kon niet worden betaald.',
            other: `${count} rapporten konden niet worden betaald.`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: '1 rapport is niet via de bankrekening betaald omdat het niet declareerbaar is of een totaalbedrag van nul of minder heeft. Je kunt het handmatig als betaald markeren als je dat liever hebt.',
            other: `${count} rapporten zijn niet via de bankrekening betaald omdat ze niet-declarabel zijn of een totaalbedrag van nul of minder hebben. Je kunt ze handmatig als betaald markeren als je dat liever hebt.`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: 'Uitgaven in 1 rapport konden niet worden vastgehouden.',
            other: `Uitgaven in ${count} rapporten konden niet worden vastgehouden.`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: 'De blokkering van uitgaven in 1 rapport kon niet worden opgeheven.',
            other: `De blokkering van uitgaven in ${count} rapporten kon niet worden opgeheven.`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: 'Uitgaven in 1 rapport konden niet worden afgewezen.',
            other: `Uitgaven in ${count} rapporten konden niet worden afgewezen.`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: '1 rapport kon niet worden verwijderd.',
            other: `${count} rapporten konden niet worden verwijderd.`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: 'Uitgaven in 1 rapport konden niet worden verwijderd.',
            other: `Uitgaven in ${count} rapporten konden niet worden verwijderd.`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: '1 rapport kon niet worden verplaatst.',
            other: `${count} rapporten konden niet worden verplaatst.`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 declaratie is niet betaald omdat de bankrekening eerst wereldwijde terugbetalingen moet instellen.',
            other: `${count} rapporten zijn niet betaald omdat de bankrekening eerst wereldwijde terugbetalingen moet instellen.`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 rapport is niet betaald omdat de bankrekening van het lid nog niet is ingesteld voor wereldwijde terugbetalingen.',
            other: `${count} rapporten zijn niet betaald omdat de bankrekeningen van de leden nog niet zijn ingesteld voor wereldwijde terugbetalingen.`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: '1 rapport is niet betaald, omdat het in een andere valuta wordt uitbetaald. Betaal het vanuit het rapport om de wisselkoers te bevestigen.',
            other: `${count} rapporten zijn niet betaald omdat ze in een andere valuta worden uitbetaald. Betaal elk rapport afzonderlijk om de wisselkoers te bevestigen.`,
        }),
    },
    earlyRenewal: {
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) => `Verleng je abonnement voor een periode van 12 maanden, van ${startDate} tot ${endDate}.`,
        title: 'Verleng je Expensify-abonnement',
        subtitle: 'Weer iets minder te doen vóór het nieuwe jaar.',
        confirmTitle: 'Verlenging bevestigen',
        renew: 'Verleng',
        incentivizedTitle: 'Vernieuw vroeg en krijg tot 2 maanden gratis',
        incentivizedSubtitle: 'Claim een korting op je jaarlijkse abonnement.',
        claim: 'Declaratie',
        offer: {
            heading: 'Kies je korting',
            subtitle: 'Twee mooie deals om uit te kiezen:',
            oneYear: 'Verleng voor 1 jaar, krijg 1 maand gratis',
            twoYears: 'Verleng voor 2 jaar,  \nkrijg 2 maanden gratis',
            bestDeal: 'Beste deal',
            disclaimer: 'De bovenstaande aanbieding wordt toegepast als 9% korting op je jaarlijkse abonnement. Toeslagen voor overschrijdingen zijn niet inbegrepen.',
            renewAndClaim: 'Verleng en claim korting',
            chooseOptionError: 'Kies een optie.',
        },
        adminTitle: 'Vraag je facturatie-eigenaar om vroegtijdig te verlengen',
        adminSubtitle: 'Ze kunnen tot 2 maanden gratis krijgen bij je jaarabonnement.',
        adminCTA: 'Aansporing',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}, zou je ons Expensify-abonnement vroegtijdig kunnen verlengen? We krijgen tot 2 maanden gratis. Claim het hier: [abonnementspagina](${subscriptionURL})`,
        mobileRenewPrompt: 'Bezoek Expensify in je webbrowser om vroegtijdig te verlengen.',
        mobileClaimPrompt: 'Bezoek Expensify in je webbrowser om je verlengingskorting te claimen.',
    },
    bulkActionBar: {label: 'Bulkacties', clearSelection: 'Selectie wissen', loadingSelection: 'Selectie laden'},
    reportHistoryPage: {
        title: 'Rapportgeschiedenis',
        created: 'heeft rapport gemaakt',
        submitted: 'heeft ingediend',
        approved: 'heeft goedgekeurd',
        paid: 'heeft betaald',
        toSubmit: 'indienen',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return 'automatisch indienen';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `automatisch indienen op de ${eta} van elke maand` : `${eta} automatisch indienen`;
        },
        toApprove: 'goedkeuren',
        toPay: 'betalen',
        minutesAgo: (count: number) => `${count} min geleden`,
        hoursAgo: (count: number) => `${count} u geleden`,
        daysAgo: () => ({
            one: '1 d geleden',
            other: (count: number) => `${count} d geleden`,
        }),
        offlineMessage: 'Je bent offline. Rapportgeschiedenis is mogelijk verouderd.',
        toMarkAsDone: 'markeren als voltooid',
        receivedPayment: 'betaling ontvangen',
        markedAsManuallyExported: (label: string) => `heeft dit rapport gemarkeerd als handmatig geëxporteerd naar ${label}`,
    },
    connectionsPage: {
        title: 'Verbindingen',
        gmail: {
            title: 'Gmail',
            description: 'Haal e-mailbonnen direct uit je inbox.',
            active: 'Actief',
            inactive: 'Inactief',
            notSyncedYet: 'Nooit gesynchroniseerd',
            notSynced: 'Niet gesynchroniseerd',
            removeConnection: 'Verbinding verwijderen',
            removeConnectionTitle: 'Gmail-koppeling verwijderen',
            removeConnectionPrompt: (email: string) => `Weet je zeker dat je wilt stoppen met het importeren van bonnen voor ${email}? Deze actie kan niet ongedaan worden gemaakt.`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: 'Er kon geen verbinding worden gemaakt met Gmail vanwege onjuiste inloggegevens.',
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: 'Je Google Workspace-beheerder moet Expensify goedkeuren.',
            },
        },
    },
    reimbursementIntentStep: {
        title: 'Hoe betaal je meestal?',
        subtitle: 'Maak je geen zorgen, je kunt het later allebei instellen.',
        payViaExpensify: 'Betalen via Expensify',
        payViaExpensifyDescription: 'Snel, veilig en eenvoudig',
        payViaABAFile: 'Elders betalen via ABA-bestand',
        payViaABAFileDescription: 'Voor handmatige betalingen',
    },
    abaWithdrawalDetailsStep: {
        title: 'Wat zijn je rekeninggegevens?',
        bankUserIdentificationNumber: 'Identificatienummer bankgebruiker',
        companyName: 'Bedrijfsnaam',
        includeSelfBalancingTransaction: 'Zelf-balancerende transactie opnemen in het ABA-bestand',
        error: {bankUserIdentificationNumber: 'Voer een geldig bankgebruikersidentificatienummer in van maximaal 6 cijfers'},
    },
};
export default translations;
