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
        billCreated: ({sender}) => `hat diese Rechnung im Namen von ${sender} erstellt`,
        billSubmitted: ({receiver}) => `hat diese Rechnung an ${receiver} gesendet`,
        invoiceCreated: ({sender}) => `hat diese Rechnung im Namen von ${sender} erstellt`,
        invoiceSubmitted: ({receiver}) => `hat diese Rechnung an ${receiver} gesendet`,
    },
    common: {
        durationDays: ({count}: {count: number}) => ({
            one: `1 Tag`,
            other: `${count} Tage`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: `1 Stunde`,
            other: `${count} Stunden`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: `1 Minute`,
            other: `${count} Minuten`,
        }),
        count: 'Anzahl',
        cancel: 'Abbrechen',
        dismiss: 'Schließen',
        resizeColumn: ({columnName}: {columnName: string}) => `Spalte ${columnName} in der Größe ändern`,
        resizePanel: 'Bereich in der Größe ändern',
        widthInPixels: ({width}: {width: number}) => `${width} Pixel`,
        proceed: 'Weiter',
        unshare: 'Freigabe aufheben',
        yes: 'Ja',
        no: 'Nein',
        approve: 'Genehmigen',
        deny: 'Ablehnen',
        dontChange: 'Nicht ändern',
        ok: 'OK',
        notNow: 'Nicht jetzt',
        noThanks: 'Nein danke',
        learnMore: 'Mehr erfahren',
        buttonConfirm: 'Verstanden',
        name: 'Name',
        attachment: 'Anhang',
        attachments: 'Anhänge',
        center: 'Zentrieren',
        resetMapToNorth: 'Karte nach Norden ausrichten',
        from: 'Von',
        to: 'AnAn',
        in: 'In',
        optional: 'Optional',
        new: 'Neu',
        newFeature: 'Neue Funktion',
        beta: 'Beta',
        search: 'Suche',
        reports: 'Berichte',
        spend: 'Ausgaben',
        insights: 'Einblicke',
        find: 'Finden',
        searchWithThreeDots: 'Suchen...',
        next: 'Weiter',
        previous: 'Zurück',
        goBack: 'Zurück',
        create: 'Erstellen',
        add: 'Hinzufügen',
        resend: 'Erneut senden',
        save: 'Speichern',
        select: 'Auswählen',
        deselect: 'Auswahl aufheben',
        selectMultiple: 'Mehrfachauswahl',
        saveChanges: 'Änderungen speichern',
        submit: 'Senden',
        submitAnyway: 'Trotzdem senden',
        approveAnyway: 'Trotzdem genehmigen',
        markAsDone: 'Als erledigt markieren',
        markAsDoneAnyway: 'Trotzdem als erledigt markieren',
        submitted: 'Übermittelt',
        markedAsDoneStatus: 'Als erledigt markiert',
        rotate: 'Drehen',
        zoom: 'Zoom',
        password: 'Passwort',
        securityCode: 'Sicherheitscode',
        digits: 'Ziffern',
        twoFactorCode: 'Zwei-Faktor-Code',
        workspaces: 'Workspaces',
        home: 'Startseite',
        inbox: 'Posteingang',
        yourReviewIsRequired: 'Ihre Überprüfung ist erforderlich',
        actionBadge: {
            submit: 'Senden',
            approve: 'Genehmigen',
            pay: 'Bezahlen',
            fix: 'Beheben',
            task: 'Aufgabe',
            add: 'Hinzufügen',
        },
        success: 'Erfolgreich',
        group: 'Gruppe',
        profile: 'Profil',
        referral: 'Empfehlung',
        payments: 'Zahlungen',
        approvals: 'Genehmigungen',
        wallet: 'Brieftasche',
        preferences: 'Einstellungen',
        view: 'Anzeigen',
        review: (amount?: string) => `Prüfen${amount ? ` ${amount}` : ''}`,
        not: 'Nicht',
        signIn: 'Anmelden',
        signInWithGoogle: 'Mit Google anmelden',
        signInWithApple: 'Mit Apple anmelden',
        signInWith: 'Anmelden mit',
        continue: 'Weiter',
        firstName: 'Vorname',
        lastName: 'Nachname',
        scanning: 'Scannen',
        analyzing: 'Analysiere…',
        thinking: 'Concierge denkt nach...',
        agentThinking: 'Es wird nachgedacht...',
        addCardTermsOfService: 'Expensify-Nutzungsbedingungen',
        perPerson: 'pro Person',
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `1 Nacht • ${nightlyRate} pro Nacht`,
            other: `${count} Nächte • ${nightlyRate} pro Nacht`,
        }),
        phone: 'Telefon',
        phoneNumber: 'Telefonnummer',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: 'E-Mail',
        and: 'und',
        or: 'oder',
        details: 'Details',
        privacy: 'Datenschutz',
        privacyPolicy: 'Datenschutzerklärung',
        hidden: 'Ausgeblendet',
        visible: 'Sichtbar',
        delete: 'Löschen',
        archived: 'archiviert',
        contacts: 'Kontakte',
        recents: 'Zuletzt verwendet',
        close: 'Schließen',
        comment: 'Kommentar',
        download: 'Herunterladen',
        downloading: 'Wird heruntergeladen',
        uploading: 'Wird hochgeladen',
        pin: 'Anheften',
        unPin: 'Loslösen',
        back: 'Zurück',
        saveAndContinue: 'Speichern & fortfahren',
        settings: 'Einstellungen',
        termsOfService: 'Nutzungsbedingungen',
        members: 'Mitglieder',
        invite: 'Einladen',
        here: 'hier',
        date: 'Datum',
        dob: 'Geburtsdatum',
        currentYear: 'Laufendes Jahr',
        currentMonth: 'Aktueller Monat',
        todayDateLabel: (date: string) => `${date}, heute`,
        ssnLast4: 'Letzte 4 Ziffern der Sozialversicherungsnummer',
        ssnFull9: 'Vollständige 9-stellige SSN',
        addressLine: (lineNumber: number) => `Adresszeile ${lineNumber}`,
        personalAddress: 'Persönliche Adresse',
        companyAddress: 'Firmenadresse',
        noPO: 'Keine Postfächer oder Postannahmestellen, bitte.',
        city: 'Stadt',
        state: 'Status',
        streetAddress: 'Straße und Hausnummer',
        stateOrProvince: 'Bundesstaat / Provinz',
        country: 'Land',
        zip: 'Postleitzahl',
        zipPostCode: 'PLZ / Postleitzahl',
        whatThis: 'Was ist das?',
        iAcceptThe: 'Ich akzeptiere die',
        acceptTermsAndPrivacy: `Ich akzeptiere die <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify-Nutzungsbedingungen</a> und die <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Datenschutzrichtlinie</a>`,
        acceptTermsAndConditions: `Ich akzeptiere die <a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">Allgemeinen Geschäftsbedingungen</a>`,
        acceptTermsOfService: `Ich akzeptiere die <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify-Nutzungsbedingungen</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: 'Sie können keinen leeren Bericht exportieren.',
            other: () => 'Sie können keine leeren Berichte exportieren.',
        }),
        remove: 'Entfernen',
        admin: 'Admin',
        owner: 'Inhaber',
        dateFormat: 'YYYY-MM-DD',
        calendarOpened: 'Kalender geöffnet',
        dialogOpened: 'Dialog',
        send: 'Senden',
        na: 'k. A.',
        noResultsFound: 'Keine Ergebnisse gefunden',
        noResultsFoundMatching: (searchString: string) => `Keine Ergebnisse gefunden für „${searchString}”`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `Vorschläge verfügbar für „${searchString}”.` : 'Vorschläge verfügbar.'),
        recentDestinations: 'Letzte Ziele',
        timePrefix: 'Es ist',
        conjunctionFor: 'für',
        todayAt: 'Heute um',
        tomorrowAt: 'Morgen um',
        yesterdayAt: 'Gestern um',
        conjunctionAt: 'um',
        conjunctionTo: 'bis',
        genericErrorMessage: 'Ups ... etwas ist schiefgelaufen und Ihre Anfrage konnte nicht abgeschlossen werden. Bitte versuchen Sie es später noch einmal.',
        genericErrorMessageWithoutRetry: 'Ups ... etwas ist schiefgelaufen und Ihre Anfrage konnte nicht abgeschlossen werden.',
        percentage: 'Prozentsatz',
        converted: 'Umgewandelt',
        error: {
            invalidAmount: 'Ungültiger Betrag',
            acceptTerms: 'Sie müssen die Nutzungsbedingungen akzeptieren, um fortzufahren',
            phoneNumber: `Bitte gib eine vollständige Telefonnummer ein
(z. B. ${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER})`,
            fieldRequired: 'Dieses Feld ist erforderlich',
            requestModified: 'Diese Anfrage wird gerade von einem anderen Mitglied bearbeitet',
            characterLimitExceedCounter: (length: number, limit: number) => `Zeichenlimit überschritten (${length}/${limit})`,
            dateInvalid: 'Bitte wähle ein gültiges Datum aus',
            invalidDateShouldBeFuture: 'Bitte wähle das heutige oder ein zukünftiges Datum aus',
            invalidTimeShouldBeFuture: 'Bitte wähle eine Zeit, die mindestens eine Minute in der Zukunft liegt',
            invalidCharacter: 'Ungültiges Zeichen',
            invalidField: (fieldName) => `Ungültiges Feld: ${fieldName}`,
            enterMerchant: 'Geben Sie einen Händlernamen ein',
            enterAmount: 'Betrag eingeben',
            missingMerchantName: 'Fehlender Händlername',
            missingAmount: 'Fehlender Betrag',
            missingDate: 'Fehlendes Datum',
            enterDate: 'Datum eingeben',
            invalidTimeRange: 'Bitte gib eine Uhrzeit im 12-Stunden-Format ein (z. B. 2:30 PM).',
            pleaseCompleteForm: 'Bitte fülle das obige Formular aus, um fortzufahren',
            pleaseSelectOne: 'Bitte wähle oben eine Option aus',
            invalidRateError: 'Bitte einen gültigen Satz eingeben',
            lowRateError: 'Der Satz darf nicht negativ sein',
            email: 'Bitte gib eine gültige E-Mail-Adresse ein',
            login: 'Beim Anmelden ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        },
        comma: 'Komma',
        semicolon: 'Semikolon',
        please: 'Bitte',
        contactUs: 'Kontaktiere uns',
        pleaseEnterEmailOrPhoneNumber: 'Bitte E-Mail-Adresse oder Telefonnummer eingeben',
        fixTheErrors: 'Behebe die Fehler',
        inTheFormBeforeContinuing: 'im Formular, bevor du fortfährst',
        confirm: 'Bestätigen',
        reset: 'Zurücksetzen',
        done: 'Fertig',
        more: 'Mehr',
        other: 'Andere',
        debitCard: 'Debitkarte',
        bankAccount: 'Bankkonto',
        personalBankAccount: 'Persönliches Bankkonto',
        businessBankAccount: 'Geschäftsbankkonto',
        join: 'Beitreten',
        leave: 'Verlassen',
        decline: 'Ablehnen',
        reject: 'Ablehnen',
        transferBalance: 'Guthaben übertragen',
        enterManually: 'Manuell eingeben',
        message: 'Nachricht',
        leaveThread: 'Thread verlassen',
        you: 'Du',
        me: 'Ich',
        youAfterPreposition: 'du',
        your: 'dein',
        conciergeHelp: 'Bitte wende dich an Concierge, um Hilfe zu erhalten.',
        youAppearToBeOffline: 'Sie scheinen offline zu sein.',
        thisFeatureRequiresInternet: 'Diese Funktion erfordert eine aktive Internetverbindung.',
        attachmentWillBeAvailableOnceBackOnline: 'Anhang wird verfügbar, sobald du wieder online bist.',
        errorOccurredWhileTryingToPlayVideo: 'Beim Versuch, dieses Video abzuspielen, ist ein Fehler aufgetreten.',
        areYouSure: 'Bist du sicher?',
        verify: 'Bestätigen',
        yesContinue: 'Ja, fortfahren',
        websiteExample: 'z.&nbsp;B. https://www.expensify.com',
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `z. B. ${zipSampleFormat}` : ''),
        description: 'Beschreibung',
        title: 'Titel',
        assignee: 'Zuständige Person',
        with: 'mit',
        shareCode: 'Code teilen',
        share: 'Teilen',
        per: 'pro',
        mi: 'Meile',
        km: 'Kilometer',
        milesAbbreviated: 'mi',
        kilometersAbbreviated: 'km',
        copied: 'Kopiert!',
        someone: 'Jemand',
        total: 'Gesamt',
        edit: 'Bearbeiten',
        letsDoThis: `Auf geht’s!`,
        letsStart: `Lass uns anfangen`,
        showMore: 'Mehr anzeigen',
        showLess: 'Weniger anzeigen',
        plusMore: ({count}: {count: number}) => `+${count} weitere`,
        merchant: 'Händler',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Google ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `Suchen Sie ${merchant} auf Google`,
        change: 'Ändern',
        category: 'Kategorie',
        vendor: 'Anbieter',
        report: 'Bericht',
        billable: 'Abrechenbar',
        nonBillable: 'Nicht abrechenbar',
        tag: 'Tag',
        violations: 'Verstöße',
        receipt: 'Beleg',
        verified: 'Verifiziert',
        replace: 'Ersetzen',
        distance: 'Entfernung',
        mile: 'Meile',
        miles: 'Meilen',
        kilometer: 'Kilometer',
        kilometers: 'Kilometer',
        recent: 'Zuletzt',
        all: 'Alle',
        am: 'AM',
        pm: 'PM',
        tbd: 'Wird noch festgelegt',
        selectCurrency: 'Wähle eine Währung',
        any: 'Beliebig',
        anyCurrency: 'Beliebige Währung',
        selectSymbolOrCurrency: 'Wähle ein Symbol oder eine Währung aus',
        card: 'Karte',
        mcc: 'MCC',
        categoryGLCode: 'Kategorie-GL-Code',
        whyDoWeAskForThis: 'Warum fragen wir danach?',
        required: 'Erforderlich',
        automatic: 'Automatisch',
        showing: 'Wird angezeigt',
        of: 'von',
        default: 'Standard',
        update: 'Aktualisieren',
        member: 'Mitglied',
        auditor: 'Prüfer',
        role: 'Rolle',
        roleCannotBeChanged: (workflowsLinkPage: string) =>
            `Die Rolle kann nicht geändert werden, da dieses Mitglied ein <a href="${workflowsLinkPage}">zahler</a> in diesem Arbeitsbereich ist.`,
        currency: 'Währung',
        groupCurrency: 'Gruppenwährung',
        rate: 'Bewerten',
        emptyLHN: {
            title: 'Juhu! Alles erledigt.',
            subtitleText1: 'Finde einen Chat über die',
            subtitleText2: 'Schaltfläche oben oder erstellen Sie etwas mit der',
            subtitleText3: 'Schaltfläche unten.',
            noUnreadChats: 'Keine ungelesenen Chats',
            noTodos: 'Keine To-dos',
            caughtUp: 'Sie sind auf dem neuesten Stand. Gut gemacht!',
            seeAllChats: 'Alle Chats anzeigen',
        },
        businessName: 'Firmenname',
        clear: 'Löschen',
        type: 'Typ',
        reportName: 'Berichtsname',
        action: 'Aktion',
        expenses: 'Ausgaben',
        totalSpend: 'Gesamtausgaben',
        tax: 'Steuer',
        shared: 'Freigegeben',
        drafts: 'Entwürfe',
        draft: 'Entwurf',
        finished: 'Fertig',
        upgrade: 'Upgrade',
        downgradeWorkspace: 'Arbeitsbereich herabstufen',
        companyID: 'Unternehmens-ID',
        userID: 'Benutzer-ID',
        tenantID: 'Mandanten-ID',
        environmentName: 'Umgebungsname',
        clientID: 'Client-ID',
        clientSecret: 'Client-Secret',
        disable: 'Deaktivieren',
        export: 'Export',
        initialValue: 'Anfangswert',
        currentDate: 'Aktuelles Datum',
        value: 'Wert',
        downloadFailedTitle: 'Download fehlgeschlagen',
        downloadFailedDescription: 'Ihr Download konnte nicht abgeschlossen werden. Bitte versuchen Sie es später noch einmal.',
        filterLogs: 'Protokolle filtern',
        network: 'Netzwerk',
        reportID: 'Berichts-ID',
        longReportID: 'Langer Bericht-ID',
        withdrawalID: 'Auszahlungs-ID',
        transactionID: 'Transaktions-ID',
        internationalReimbursementIDs: 'Internationale Erstattungs-IDs',
        amountDebited: 'Belasteter Betrag',
        amountReimbursed: 'Erstatteter Betrag',
        withdrawalStatus: 'Auszahlungsstatus',
        paidStatus: 'Status: Bezahlt',
        bankAccounts: 'Bankkonten',
        chooseFile: 'Datei auswählen',
        chooseFiles: 'Dateien auswählen',
        dropTitle: 'Loslassen',
        dropMessage: 'Datei hier ablegen',
        ignore: 'Ignorieren',
        enabled: 'Aktiviert',
        disabled: 'Deaktiviert',
        import: 'Importieren',
        offlinePrompt: 'Sie können diese Aktion derzeit nicht ausführen.',
        outstanding: 'Offen',
        chats: 'Chats',
        tasks: 'Aufgaben',
        unread: 'Ungelesen',
        sent: 'Gesendet',
        links: 'Links',
        day: 'Tag',
        days: 'Tage',
        rename: 'Umbenennen',
        address: 'Adresse',
        dayAbbreviation: 'T',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: 's',
        skip: 'Überspringen',
        workEmail: 'Arbeits-E-Mail',
        destination: 'Ziel',
        subrate: 'Nebensatzrate',
        perDiem: 'Tagegeld',
        validate: 'Validieren',
        downloadReport: () => ({
            one: 'Bericht herunterladen',
            other: 'Berichte herunterladen',
        }),
        downloadReceipt: () => ({
            one: 'Beleg herunterladen',
            other: 'Belege herunterladen',
        }),
        downloadAsCSV: 'Als CSV herunterladen',
        submitViaPDF: 'Per PDF einreichen',
        print: 'Drucken',
        help: 'Hilfe',
        collapsed: 'Eingeklappt',
        expand: 'Erweitern',
        expanded: 'Ausgeklappt',
        expenseReport: 'Spesenabrechnung',
        rateOutOfPolicy: 'Satz außerhalb der Richtlinie',
        leaveWorkspace: 'Arbeitsbereich verlassen',
        leaveWorkspaceTitle: (workspaceName: string) => `${workspaceName} verlassen?`,
        leaveWorkspaceConfirmation: 'Wenn du diesen Workspace verlässt, kannst du keine Ausgaben mehr dafür einreichen.',
        leaveWorkspaceConfirmationAuditor: 'Wenn du diesen Workspace verlässt, kannst du seine Berichte und Einstellungen nicht mehr anzeigen.',
        leaveWorkspaceConfirmationAdmin: 'Wenn du diesen Workspace verlässt, kannst du seine Einstellungen nicht mehr verwalten.',
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) =>
            `Wenn du diesen Workspace verlässt, wirst du im Genehmigungsworkflow durch ${workspaceOwner}, den/die Workspace-Inhaber(in), ersetzt.`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) =>
            `Wenn du diesen Workspace verlässt, wirst du als bevorzugte exportierende Person durch ${workspaceOwner}, die Workspace-Inhaber*in, ersetzt.`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) =>
            `Wenn du diesen Workspace verlässt, wirst du als technischer Kontakt durch ${workspaceOwner}, den Workspace-Inhaber, ersetzt.`,
        leaveWorkspaceReimburser:
            'Du kannst diesen Workspace als Erstattungsverantwortliche·r nicht verlassen. Bitte lege unter „Workspaces > Zahlungen senden oder nachverfolgen“ eine·n neue·n Erstattungsverantwortliche·n fest und versuche es erneut.',
        reimbursable: 'Erstattungsfähig',
        nonReimbursable: 'Nicht erstattungsfähig',
        editYourProfile: 'Profil bearbeiten',
        comments: 'Kommentare',
        sharedIn: 'Geteilt in',
        unreported: 'Nicht gemeldet',
        invoice: 'Rechnung',
        expense: 'Ausgabe',
        chat: 'Chat',
        task: 'Aufgabe',
        trip: 'Reise',
        apply: 'Anwenden',
        status: 'Status',
        on: 'Ein',
        before: 'Vor',
        after: 'Nach',
        range: 'Bereich',
        reschedule: 'Verschieben',
        general: 'Allgemein',
        workspacesTabTitle: 'Workspaces',
        headsUp: 'Achtung!',
        submitTo: 'Einreichen bei',
        forwardTo: 'Weiterleiten an',
        approvalLimit: 'Genehmigungslimit',
        overLimitForwardTo: 'Weiterleiten bei Überschreitung',
        merge: 'Zusammenführen',
        none: 'Keine',
        unstableInternetConnection: 'Instabile Internetverbindung. Bitte überprüfe dein Netzwerk und versuche es erneut.',
        enableGlobalReimbursements: 'Globale Rückerstattungen aktivieren',
        corpayPayModalTitle: 'Bericht bezahlen',
        corpayPayModalPrompt:
            'Diese einreichende Person hat ein Bankkonto in einer anderen Währung als USD. Aktiviere globale Rückerstattungen, um den Bericht zu bezahlen, oder bitte sie, ein USD-Bankkonto hinzuzufügen.',
        purchaseAmount: 'Kaufbetrag',
        convertedAmount: 'Umgerechneter Betrag',
        originalAmount: 'Ursprünglicher Betrag',
        frequency: 'Häufigkeit',
        link: 'Link',
        pinned: 'Angeheftet',
        read: 'Lesen',
        copyToClipboard: 'In Zwischenablage kopieren',
        thisIsTakingLongerThanExpected: 'Das dauert länger als erwartet ...',
        domains: 'Domains',
        duplicate: 'Duplizieren',
        duplicated: 'Dupliziert',
        duplicateExpense: 'Doppelte Ausgabe',
        exchangeRate: 'Wechselkurs',
        reimbursableTotal: 'Erstattungsfähiger Gesamtbetrag',
        nonReimbursableTotal: 'Nicht erstattungsfähige Gesamtsumme',
        opensInNewTab: 'Wird in einem neuen Tab geöffnet',
        locked: 'Gesperrt',
        month: 'Monat',
        week: 'Woche',
        year: 'Jahr',
        quarter: 'Quartal',
        vacationDelegate: 'Urlaubsvertretung',
        expensifyLogo: 'Expensify-Logo',
        concierge: {
            subtitle: 'Dein persönlicher KI-Assistent',
            welcomeDescription: 'Concierge kann Fragen beantworten, Ausgaben aktualisieren und mehr.',
            viewChatHistory: 'Chatverlauf anzeigen',
            hideChatHistory: 'Chatverlauf ausblenden',
            askNewQuestion: 'Neue Frage stellen',
            newChat: 'Neuer Chat',
            composerPlaceholders: {
                spendLastMonth: 'Wie viel habe ich letzten Monat ausgegeben?',
                topExpenses: 'Zeig mir meine größten Ausgaben in diesem Monat',
                spendDrivers: 'Was hat meine Ausgaben im letzten Quartal getrieben?',
                travelSpendChange: 'Wie haben sich meine Reisekosten seit letztem Monat verändert?',
                topSpender: 'Wer hat diesen Monat am meisten ausgegeben?',
                missingCategory: 'Welche Ausgaben haben keine Kategorie?',
                awaitingApproval: 'Welche Berichte warten auf meine Genehmigung?',
                notReimbursed: 'Was wurde mir noch nicht erstattet?',
                unsubmitted: 'Welche meiner Ausgaben sind noch nicht eingereicht?',
                leftToPay: 'Was ist diesen Monat noch zu zahlen?',
                createExpense: 'Erstelle eine Ausgabe über 30 $ für ein Mittagessen',
                combineExpenses: 'Fasse alle meine offenen Ausgaben in einem Bericht zusammen',
                exportPdf: 'Exportiere meinen letzten Bericht als PDF',
                exportCsv: 'Gib mir eine CSV meiner Ausgaben über 50 $',
            },
        },
        duplicateReport: 'Duplizierten Bericht',
        approver: 'Genehmiger',
        goToConcierge: 'Zu Concierge',
        allSet: 'Alles erledigt!',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `Ziffer ${digitIndex} von ${totalDigits} eingeben`,
        copyOfReportName: (reportName: string) => `Kopie von ${reportName}`,
        previousMonth: 'Vorheriger Monat',
        nextMonth: 'Nächster Monat',
        previousYear: 'Vorheriges Jahr',
        nextYear: 'Nächstes Jahr',
        avatar: 'Avatar',
        currentOfTotal: ({current, total}: {current: number; total: number}) => `${current} von ${total}`,
        editor: 'Editor',
        restrictions: 'Beschränkungen',
        tryAgain: 'Erneut versuchen',
        tagGLCode: 'GL-Code taggen',
        off: 'Aus',
        commuter: 'Pendler',
        noResultsFoundSubtitle: 'Keine Ergebnisse. Bitte passen Sie Ihre Filter oder Suchanfrage an',
        unableToDisplayChart: 'Diagram kann nicht angezeigt werden',
        webGLNotSupported: 'Ihr Browser unterstützt WebGL nicht. Bitte aktivieren Sie es oder wechseln Sie den Browser.',
        webAssemblyNotSupported: 'WebAssembly ist in Ihrem Browser nicht verfügbar. Versuchen Sie einen anderen Browser, um Diagramme anzuzeigen.',
        chartFailedToLoad: 'Das Diagramm konnte nicht geladen werden. Bitte aktualisieren Sie die Seite und versuchen Sie es erneut.',
        apiKey: 'API-Schlüssel',
        exportsTo: 'Exportiert nach',
        shareReport: 'Bericht teilen',
        reportShared: 'Bericht geteilt',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} Tag`,
            other: (count: number) => `${formattedCount ?? count} Tage`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} Stunde`,
            other: (count: number) => `${formattedCount ?? count} Stunden`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} Minute`,
            other: (count: number) => `${formattedCount ?? count} Minuten`,
        }),
        amount: 'Betrag',
        submitter: 'Einreicher',
        clearField: (fieldName: string) => `${fieldName} löschen`,
        merchants: 'Händler',
        spenders: 'Ausgebende Personen',
        previousExpense: 'Vorherige Ausgabe',
        nextExpense: 'Nächste Ausgabe',
        previousReport: 'Vorheriger Bericht',
        nextReport: 'Nächster Bericht',
    },
    socials: {
        podcast: 'Folgen Sie uns auf Podcast',
        twitter: 'Folgen Sie uns auf Twitter',
        instagram: 'Folgen Sie uns auf Instagram',
        facebook: 'Folgen Sie uns auf Facebook',
        linkedin: 'Folgen Sie uns auf LinkedIn',
    },
    concierge: {
        hasAnAnswer: 'Concierge hat eine Antwort!',
        collapseReasoning: 'Begründung einklappen',
        expandReasoning: 'Begründung erweitern',
        enableNotifications: {prompt: 'Möchten Sie benachrichtigt werden, wenn Concierge antwortet?', cta: 'Benachrichtigen'},
        feedback: {prompt: 'War das hilfreich?', useful: 'Hilfreiche Antwort', notUseful: 'Nicht hilfreiche Antwort', thanks: 'Danke für Ihr Feedback!'},
    },
    supportalNoAccess: {
        title: 'Nicht so schnell',
        descriptionWithCommand: (command?: string) =>
            `Sie sind nicht berechtigt, diese Aktion auszuführen, wenn der Support eingeloggt ist (Befehl: ${command ?? ''}). Wenn Sie der Meinung sind, dass Success in der Lage sein sollte, diese Aktion auszuführen, beginnen Sie bitte ein Gespräch in Slack.`,
    },
    lockedAccount: {
        title: 'Gesperrtes Konto',
        description: 'Sie dürfen diese Aktion nicht ausführen, da dieses Konto gesperrt wurde. Bitte wenden Sie sich an concierge@expensify.com, um die nächsten Schritte zu erfahren.',
    },
    location: {
        useCurrent: 'Aktuellen Standort verwenden',
        notFound: 'Wir konnten deinen Standort nicht finden. Bitte versuche es erneut oder gib eine Adresse manuell ein.',
        permissionDenied: 'Es sieht so aus, als hätten Sie den Zugriff auf Ihren Standort verweigert.',
        please: 'Bitte',
        allowPermission: 'Standortzugriff in den Einstellungen erlauben',
        tryAgain: 'und versuche es erneut.',
    },
    contact: {
        importContacts: 'Kontakte importieren',
        importContactsTitle: 'Kontakte importieren',
        importContactsText: 'Importiere Kontakte von deinem Telefon, damit deine Lieblingsmenschen immer nur einen Fingertipp entfernt sind.',
        importContactsExplanation: 'damit deine Lieblingsmenschen immer nur einen Fingertipp entfernt sind.',
        importContactsNativeText: 'Nur noch ein Schritt! Gib uns grünes Licht, um deine Kontakte zu importieren.',
    },
    anonymousReportFooter: {
        logoTagline: 'Beteilige dich an der Diskussion.',
    },
    attachmentPicker: {
        cameraPermissionRequired: 'Kamerazugriff',
        expensifyDoesNotHaveAccessToCamera: 'Expensify kann ohne Zugriff auf deine Kamera keine Fotos aufnehmen. Tippe auf „Einstellungen“, um die Berechtigungen zu aktualisieren.',
        attachmentError: 'Anlagenfehler',
        errorWhileSelectingAttachment: 'Beim Auswählen eines Anhangs ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        errorWhileSelectingCorruptedAttachment: 'Beim Auswählen eines beschädigten Anhangs ist ein Fehler aufgetreten. Bitte versuchen Sie es mit einer anderen Datei.',
        errorWhileConvertingImage: 'Wir konnten dieses Bild nicht verarbeiten. Bitte versuchen Sie es erneut oder laden Sie das Foto in einem anderen Format hoch.',
        takePhoto: 'Foto aufnehmen',
        retake: 'Wiederholen',
        usePhoto: 'Foto verwenden',
        capturedPhotoPreview: 'Fotovorschau',
        photoTakenAnnouncement: 'Foto aufgenommen. Wähle Wiederholen oder Foto verwenden.',
        chooseFromGallery: 'Aus Galerie wählen',
        chooseDocument: 'Datei auswählen',
        attachmentTooLarge: 'Anhang ist zu groß',
        sizeExceeded: 'Die Anhangsgröße überschreitet das Limit von 24 MB',
        sizeExceededWithLimit: (maxUploadSizeInMB: number) => `Die Anhangsgröße überschreitet das Limit von ${maxUploadSizeInMB} MB`,
        attachmentTooSmall: 'Anhang ist zu klein',
        sizeNotMet: 'Die Anhangsgröße muss größer als 240 Bytes sein',
        wrongFileType: 'Ungültiger Dateityp',
        notAllowedExtension: 'Dieser Dateityp ist nicht zulässig. Bitte versuche einen anderen Dateityp.',
        folderNotAllowedMessage: 'Das Hochladen eines Ordners ist nicht erlaubt. Bitte versuche es mit einer anderen Datei.',
        protectedPDFNotSupported: 'Passwortgeschützte PDF wird nicht unterstützt',
        attachmentImageResized: 'Dieses Bild wurde für die Vorschau verkleinert. Für die volle Auflösung herunterladen.',
        attachmentImageTooLarge: 'Dieses Bild ist zu groß, um vor dem Hochladen eine Vorschau anzuzeigen.',
        imageDimensionsTooLarge: 'Die Bildabmessungen sind zu groß zum Verarbeiten. Bitte verwenden Sie ein kleineres Bild.',
        tooManyFiles: (fileLimit: number) => `Sie können jeweils nur bis zu ${fileLimit} Dateien hochladen.`,
        fileAlreadyAdded: 'Eine Datei mit demselben Namen wurde bereits hinzugefügt.',
        sizeExceededWithValue: (maxUploadSizeInMB: number) => `Dateien überschreiten ${maxUploadSizeInMB} MB. Bitte versuche es erneut.`,
        someFilesCantBeUploaded: 'Einige Dateien können nicht hochgeladen werden',
        sizeLimitExceeded: (maxUploadSizeInMB: number) => `Dateien dürfen nicht größer als ${maxUploadSizeInMB} MB sein. Größere Dateien werden nicht hochgeladen.`,
        maxFileLimitExceeded: 'Sie können bis zu 30 Belege auf einmal hochladen. Weitere darüber hinaus werden nicht hochgeladen.',
        unsupportedFileType: (fileType: string) => `${fileType}-Dateien werden nicht unterstützt. Es werden nur unterstützte Dateitypen hochgeladen.`,
        learnMoreAboutSupportedFiles: 'Erfahren Sie mehr über unterstützte Formate.',
        passwordProtected: 'Passwortgeschützte PDFs werden nicht unterstützt. Es werden nur unterstützte Dateien hochgeladen.',
    },
    dropzone: {
        addAttachments: 'Anhänge hinzufügen',
        addReceipt: 'Beleg hinzufügen',
        scanReceipts: 'Belege scannen',
        replaceReceipt: 'Beleg ersetzen',
    },
    filePicker: {
        fileError: 'Dateifehler',
        errorWhileSelectingFile: 'Beim Auswählen einer Datei ist ein Fehler aufgetreten. Bitte versuche es erneut.',
    },
    connectionComplete: {
        title: 'Verbindung hergestellt',
        supportingText: 'Du kannst dieses Fenster schließen und zur Expensify-App zurückkehren.',
    },
    avatarCropModal: {
        title: 'Foto bearbeiten',
        description: 'Ziehe, zoome und drehe dein Bild, wie du möchtest.',
    },
    composer: {
        noExtensionFoundForMimeType: 'Keine Erweiterung für MIME-Typ gefunden',
        problemGettingImageYouPasted: 'Beim Abrufen des von dir eingefügten Bildes ist ein Problem aufgetreten',
        commentExceededMaxLength: (formattedMaxLength: string) => `Die maximale Kommentarlänge beträgt ${formattedMaxLength} Zeichen.`,
        taskTitleExceededMaxLength: (formattedMaxLength: string) => `Die maximale Aufgaben-Titellänge beträgt ${formattedMaxLength} Zeichen.`,
    },
    deeplinkWrapper: {
        launching: 'Expensify wird gestartet',
        expired: 'Ihre Sitzung ist abgelaufen.',
        signIn: 'Bitte melde dich erneut an.',
        notValid: 'Ungültiger Link.',
        sessionMismatch: 'Der Link, den Sie angeklickt haben, ist für Ihre aktuelle Sitzung nicht gültig.',
        switchAccount: {
            title: 'Konten wechseln?',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) =>
                `Sie sind als ${currentEmail} angemeldet. Diese Aktion meldet Sie stattdessen als ${newEmail} an.`,
            confirm: 'Konten wechseln',
            staySignedIn: 'Nicht das Konto wechseln',
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: 'Transaktion prüfen',
            pleaseReview: 'Bitte überprüfe diese Transaktion',
            requiresYourReview: 'Eine Expensify Card-Transaktion erfordert unten Ihre Überprüfung.',
            transactionDetails: 'Transaktionsdetails',
            deny: 'Ablehnen',
            approve: 'Genehmigen',
            denyTransaction: 'Transaktion ablehnen',
            transactionDenied: 'Transaktion abgelehnt',
            transactionApproved: 'Transaktion genehmigt!',
            areYouSureToDeny: 'Bist du sicher? Die Transaktion wird abgelehnt, wenn du diesen Bildschirm schließt.',
            youCanTryAgainAtMerchantOrReachOut:
                'Du kannst es erneut beim Händler versuchen. Wenn du diese Transaktion nicht versucht hast, <concierge-link>wende dich an Concierge</concierge-link>, um möglichen Betrug zu melden.',
            youNeedToTryAgainAtMerchant: 'Diese Transaktion wurde nicht verifiziert, daher haben wir sie abgelehnt. Bitte versuch es erneut direkt beim Händler.',
            goBackToTheMerchant: 'Gehe zurück zur Händlerseite, um die Transaktion fortzusetzen.',
            attemptedTransaction: 'Versuchte Transaktion',
            transactionFailed: 'Transaktion fehlgeschlagen',
            transactionCouldNotBeCompleted: 'Ihre Transaktion konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut beim Händler.',
            transactionCouldNotBeCompletedReachOut:
                'Ihre Transaktion konnte nicht abgeschlossen werden. Wenn Sie diese Transaktion nicht versucht haben, <concierge-link>wenden Sie sich an Concierge</concierge-link>, um möglichen Betrug zu melden.',
            reviewFailed: 'Überprüfung fehlgeschlagen',
            alreadyReviewedSubtitle:
                'Sie haben diese Transaktion bereits überprüft. Bitte prüfen Sie Ihren <transaction-history-link>Transaktionsverlauf</transaction-history-link> oder kontaktieren Sie <concierge-link>Concierge</concierge-link>, um Probleme zu melden.',
        },
        biometricsTest: {
            biometricsTest: 'Biometrie-Test',
            authenticationSuccessful: 'Authentifizierung erfolgreich',
            successfullyAuthenticatedUsing: (authType?: string) => `Sie haben sich erfolgreich mit ${authType} authentifiziert.`,
            troubleshootBiometricsStatus: ({status}: {status?: string}) => `Biometrische Daten (${status})`,
            yourAttemptWasUnsuccessful: 'Dein Authentifizierungsversuch war nicht erfolgreich.',
            youCouldNotBeAuthenticated: 'Du konntest nicht authentifiziert werden',
            areYouSureToReject: 'Sind Sie sicher? Der Authentifizierungsversuch wird abgelehnt, wenn Sie diesen Bildschirm schließen.',
            rejectAuthentication: 'Authentifizierung ablehnen',
            test: 'Test',
            biometricsAuthentication: 'Biometrische Authentifizierung',
            authType: {
                unknown: 'Unbekannt',
                none: 'Keine',
                credentials: 'Anmeldedaten',
                biometrics: 'Biometrie',
                faceId: 'Face ID',
                touchId: 'Touch ID',
                opticId: 'Optic ID',
                passkey: 'Passkey',
            },
            statusNeverRegistered: 'Nie registriert',
            statusNotRegistered: 'Nicht registriert',
            statusRegisteredThisDevice: 'Registriert',
            statusRegisteredOtherDevice: () => ({one: 'Anderes Gerät registriert', other: 'Andere Geräte registriert'}),
        },
        pleaseEnableInSystemSettings: {
            start: 'Bitte aktiviere die Gesichts-/Fingerabdrucküberprüfung oder richte einen Gerätecode auf deinem Gerät ein',
            link: 'Systemeinstellungen',
            end: '.',
        },
        oops: 'Ups, da ist etwas schiefgelaufen',
        looksLikeYouRanOutOfTime: 'Anscheinend ist deine Zeit abgelaufen! Bitte versuche es noch einmal beim Händler.',
        youRanOutOfTime: 'Die Zeit ist abgelaufen',
        letsVerifyItsYou: 'Lass uns bestätigen, dass du es bist',
        nowLetsAuthenticateYou: 'Lassen Sie uns Sie jetzt authentifizieren …',
        letsAuthenticateYou: 'Lass uns dich authentifizieren …',
        verifyYourself: {biometrics: 'Bestätige dich mit deinem Gesicht oder Fingerabdruck', passkeys: 'Bestätigen Sie sich mit einem Passkey'},
        enableQuickVerification: {
            biometrics: 'Aktiviere eine schnelle, sichere Verifizierung mit deinem Gesicht oder Fingerabdruck. Keine Passwörter oder Codes erforderlich.',
            passkeys: 'Aktivieren Sie eine schnelle, sichere Verifizierung mit einem Passkey. Keine Passwörter oder Codes erforderlich.',
        },
        revoke: {
            title: 'Gesicht/Fingerabdruck & Zugangsschlüssel',
            explanation:
                'Gesichts-/Fingerabdruck- oder Passkey-Verifizierung ist auf einem oder mehreren Geräten aktiviert. Das Entziehen des Zugriffs erfordert für die nächste Verifizierung auf diesem Gerät einen Sicherheitscode.',
            confirmationPrompt: 'Sind Sie sicher? Sie benötigen einen Sicherheitscode für die nächste Verifizierung auf diesem Gerät.',
            cta: 'Zugriff entziehen',
            noDevices: 'Sie haben keine Geräte für Gesichts-/Fingerabdruck- oder Passkey-Verifizierung registriert. Wenn Sie welche registrieren, können Sie deren Zugriff hier widerrufen.',
            dismiss: 'Verstanden',
            error: 'Anfrage fehlgeschlagen. Versuche es später noch einmal.',
            revoke: 'Widerrufen',
            confirmationPromptAll: 'Sind Sie sicher? Sie benötigen einen Sicherheitscode für die nächste Verifizierung auf jedem Gerät.',
            ctaAll: 'Alle widerrufen',
            thisDevice: 'Dieses Gerät',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: 'Ein weiteres Gerät',
                    other: `${displayCount} weitere Geräte`,
                };
            },
            confirmationPromptThisDevice: 'Sind Sie sicher? Sie benötigen einen Sicherheitscode für die nächste Verifizierung auf diesem Gerät.',
            confirmationPromptMultiple: 'Sind Sie sicher? Sie benötigen einen Sicherheitscode für die nächste Verifizierung auf diesen Geräten.',
        },
        fraudReview: {
            doYouRecognizeTransaction: 'Erkennen Sie diese Transaktion wieder?',
            weDeclinedSuspiciousTransaction:
                'Wir haben eine verdächtige Transaktion mit Ihrer Expensify Karte abgelehnt. Bitte prüfen Sie die Details und teilen Sie uns mit, ob Sie die Transaktion wiedererkennen.',
            unrecognizedButton: 'Nein, das war ich nicht',
            recognizedButton: 'Ja, ich erkenne sie wieder',
            tryAgain: 'Erneut versuchen',
            giveItAnotherTry: 'Versuchen Sie es noch einmal',
            thankYouForConfirming: 'Vielen Dank für Ihre Bestätigung, dass Sie die Transaktion veranlasst haben. Bitte versuchen Sie es beim Händler erneut.',
            ifYouCloseWeWillFreezeCard: 'Wenn Sie diesen Bildschirm schließen, müssen wir Ihre Karte sperren. Sie müssen sie entsperren, um sie wieder nutzen zu können.',
        },
        unsupportedDevice: {
            unsupportedDevice: 'Nicht unterstütztes Gerät',
            pleaseDownloadMobileApp: `Diese Aktion wird auf deinem Gerät nicht unterstützt. Bitte lade die Expensify-App aus dem <a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a> oder dem <a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Google Play Store</a> herunter und versuche es erneut.`,
            pleaseUseWebApp: `Diese Aktion wird auf deinem Gerät nicht unterstützt. Bitte verwende die <a href="${CONST.NEW_EXPENSIFY_URL}">Expensify-Webanwendung</a> und versuche es erneut.`,
        },
        verificationFailed: 'Überprüfung fehlgeschlagen',
        setPin: {didNotShipCard: 'Wir haben Ihre Karte nicht versendet. Bitte versuchen Sie es erneut.'},
        revealPin: {couldNotReveal: 'Wir konnten Ihre PIN nicht anzeigen. Bitte versuchen Sie es erneut.'},
        changePin: {didNotChange: 'Wir haben Ihre PIN nicht geändert. Bitte versuchen Sie es erneut.'},
        addToWallet: {
            failedHeader: 'Karte konnte nicht hinzugefügt werden',
            failedTitle: 'Wir konnten Ihre Karte nicht zu Ihrer Wallet hinzufügen',
            failedSubtitle: 'Beim Hinzufügen der Karte ist etwas schiefgelaufen. Wenn sie bereits in Ihrer Wallet ist, können Sie sie dort verwenden.',
        },
        revealCardDetail: {couldNotReveal: 'Wir konnten Ihre Kartendaten nicht anzeigen. Bitte versuchen Sie es noch einmal.'},
    },
    validateCodeModal: {
        successfulSignInTitle: Str.dedent(`
            Abrakadabra,
            du bist angemeldet!
        `),
        successfulSignInDescription: 'Wechsle zurück zu deinem ursprünglichen Tab, um fortzufahren.',
        title: 'Hier ist Ihr Sicherheitscode',
        description: Str.dedent(`
            Bitte gib den Code von dem Gerät ein,
            auf dem er ursprünglich angefordert wurde
        `),
        doNotShare: Str.dedent(`
            Gib deinen Code an niemanden weiter.
            Expensify wird niemals danach fragen!
        `),
        or: 'oder',
        signInHere: 'melde dich einfach hier an',
        expiredCodeTitle: 'Sicherheitscode abgelaufen',
        expiredCodeDescription: 'Gehe zurück zum ursprünglichen Gerät und fordere einen neuen Code an',
        successfulNewCodeRequest: 'Code angefordert. Bitte überprüfe dein Gerät.',
        tfaRequiredTitle: Str.dedent(`
            Zwei-Faktor-Authentifizierung erforderlich
        `),
        tfaRequiredDescription: Str.dedent(`
            Bitte gib den Zwei-Faktor-Authentifizierungscode ein,
            wo du versuchst, dich anzumelden.
        `),
        requestOneHere: 'Fordere hier eine an.',
    },
    moneyRequestConfirmationList: {
        paidBy: 'Bezahlt von',
        whatsItFor: 'Wofür ist das?',
    },
    selectionList: {
        nameEmailOrPhoneNumber: 'Name, E-Mail-Adresse oder Telefonnummer',
        findMember: 'Mitglied finden',
        searchForSomeone: 'Nach jemandem suchen',
        userSelected: (username: string) => `${username} ausgewählt`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: 'Reiche eine Ausgabe ein, wirb dein Team an',
            subtitleText: 'Möchtest du, dass dein Team Expensify auch nutzt? Reiche ihnen einfach eine Ausgabe ein und wir kümmern uns um den Rest.',
        },
    },
    videoChatButtonAndMenu: {
        tooltip: 'Einen Anruf buchen',
    },
    hello: 'Hallo',
    phoneCountryCode: '1',
    welcomeText: {
        getStarted: 'Leg unten los.',
        anotherLoginPageIsOpen: 'Eine weitere Anmeldeseite ist geöffnet.',
        anotherLoginPageIsOpenExplanation: 'Du hast die Anmeldeseite in einem separaten Tab geöffnet. Bitte melde dich in diesem Tab an.',
        welcome: 'Willkommen!',
        welcomeWithoutExclamation: 'Willkommen',
        phrase2: 'Geld spricht. Und jetzt, da Chat und Zahlungen an einem Ort sind, ist es auch einfach.',
        phrase3: 'Deine Zahlungen kommen so schnell bei dir an, wie du deinen Standpunkt klarmachen kannst.',
        enterPassword: 'Bitte geben Sie Ihr Passwort ein',
        welcomeNewFace: (login: string) => `${login}, es ist immer schön, ein neues Gesicht hier zu sehen!`,
        welcomeEnterSecurityCode: (login: string) => `Bitte geben Sie den an ${login} gesendeten Sicherheitscode ein. Er sollte innerhalb von ein bis zwei Minuten ankommen.`,
    },
    login: {
        hero: {
            header: 'Reisen und Ausgaben mit der Geschwindigkeit von Chat',
            body: 'Willkommen bei der nächsten Generation von Expensify, in der Ihre Reisen und Ausgaben mit Hilfe von kontextuellem Echtzeit-Chat schneller bearbeitet werden.',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: 'Mit Single Sign-On weiter anmelden:',
        orContinueWithSecurityCode: 'Sie können sich auch mit einem Sicherheitscode anmelden',
        useSingleSignOn: 'Einmalanmeldung verwenden',
        useSecurityCode: 'Sicherheitscode verwenden',
        launching: 'Wird gestartet ...',
        oneMoment: 'Einen Moment, wir leiten dich zum Single-Sign-On-Portal deines Unternehmens weiter.',
    },
    reportActionCompose: {
        dropToUpload: 'Zum Hochladen hierher ziehen',
        sendAttachment: 'Anhang senden',
        addAttachment: 'Anhang hinzufügen',
        writeSomething: 'Schreibe etwas ...',
        blockedFromConcierge: 'Kommunikation ist untersagt',
        fileUploadFailed: 'Upload fehlgeschlagen. Datei wird nicht unterstützt.',
        localTime: (user: string, time: string) => `Es ist ${time} für ${user}`,
        edited: '(bearbeitet)',
        emoji: 'Emoji',
        collapse: 'Einklappen',
        expand: 'Erweitern',
        askConciergeToUpdate: 'Versuche „Eine Ausgabe aktualisieren“…',
        askConciergeToCorrect: 'Versuche es mit „Ausgabe korrigieren“ …',
        askConciergeForHelp: 'Bitte Concierge AI um Hilfe ...',
    },
    reportActionContextMenu: {
        copyMessage: 'Nachricht kopieren',
        copied: 'Kopiert!',
        copyLink: 'Link kopieren',
        copyURLToClipboard: 'URL in Zwischenablage kopieren',
        copyEmailToClipboard: 'E-Mail in die Zwischenablage kopieren',
        markAsUnread: 'Als ungelesen markieren',
        markAsRead: 'Als gelesen markieren',
        editAction: (action: OnyxInputOrEntry<ReportAction>) => `${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? 'Ausgabe' : 'Kommentar'} bearbeiten`,
        deleteAction: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'Kommentar';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `${type} löschen`;
        },
        deleteConfirmation: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'Kommentar';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Sind Sie sicher, dass Sie diesen ${type} löschen möchten?${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? ' Alle Ausgaben in diesem Bericht werden als nicht gemeldet markiert.' : ''}`;
        },
        onlyVisible: 'Nur sichtbar für',
        explain: 'Erklären',
        explainMessage: 'Bitte erklären Sie mir das.',
        replyInThread: 'Im Thread antworten',
        joinThread: 'Thread beitreten',
        leaveThread: 'Thread verlassen',
        copyOnyxData: 'Onyx-Daten kopieren',
        viewAgentZeroTrace: 'AgentZero-Trace anzeigen',
        flagAsOffensive: 'Als anstößig melden',
        menu: 'Menü',
    },
    emojiReactions: {
        addReactionTooltip: 'Reaktion hinzufügen',
        reactedWith: 'reagiert mit',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName: string, reportDetailsLink: string) =>
            `Du hast die Party in <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong> verpasst, hier gibt es nichts zu sehen.`,
        beginningOfChatHistoryDomainRoom: (domainRoom: string) =>
            `Dieser Chat ist mit allen Expensify-Mitgliedern in der Domain <strong>${domainRoom}</strong>. Verwende ihn, um mit Kolleg:innen zu chatten, Tipps zu teilen und Fragen zu stellen.`,
        beginningOfChatHistoryAdminRoom: (workspaceName: string) =>
            `Dieser Chat ist mit dem/der <strong>${workspaceName}</strong>-Admin. Verwende ihn, um über die Einrichtung des Arbeitsbereichs und mehr zu chatten.`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName: string) => `Dieser Chat ist mit allen in <strong>${workspaceName}</strong>. Verwende ihn für die wichtigsten Ankündigungen.`,
        beginningOfChatHistoryUserRoom: (reportName: string, reportDetailsLink: string) =>
            `Dieser Chatraum ist für alles, was mit <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong> zu tun hat.`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer: string, invoiceReceiver: string) =>
            `Dieser Chat ist für Rechnungen zwischen <strong>${invoicePayer}</strong> und <strong>${invoiceReceiver}</strong>. Verwende die +‑Taste, um eine Rechnung zu senden.`,
        beginningOfChatHistory: (users: string) => `Dieser Chat ist mit ${users}.`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName: string, submitterDisplayName: string) =>
            `Hier reicht <strong>${submitterDisplayName}</strong> Auslagen bei <strong>${workspaceName}</strong> ein. Nutze einfach die +-Taste.`,
        beginningOfChatHistoryPolicyExpenseChatTrack: 'Hier können Sie Ausgaben nachverfolgen',
        beginningOfChatHistorySelfDM: 'Dies ist dein persönlicher Bereich. Nutze ihn für Notizen, Aufgaben, Entwürfe und Erinnerungen.',
        beginningOfChatHistorySystemDM: 'Willkommen! Lassen Sie uns Ihre Einrichtung vornehmen.',
        chatWithAccountManager: 'Chatte hier mit deiner/deinem Account Manager',
        askMeAnything: 'Frag mich alles!',
        sayHello: 'Sag hallo!',
        yourSpace: 'Dein Bereich',
        welcomeToRoom: (roomName: string) => `Willkommen in ${roomName}!`,
        usePlusButton: (additionalText: string) => `Verwende die +‑Taste, um eine Ausgabe zu ${additionalText}.`,
        askConcierge: 'Concierge kann Fragen beantworten, Ausgaben aktualisieren und mehr.',
        conciergeSupport: 'Dein persönlicher KI-Agent',
        create: 'erstellen',
        iouTypes: {
            pay: 'bezahlen',
            split: 'aufteilen',
            submit: 'senden',
            track: 'verfolgen',
            invoice: 'Rechnung',
        },
    },
    adminOnlyCanPost: 'Nur Admins können Nachrichten in diesem Raum senden.',
    readOnlyConversation: 'Diese Konversation ist schreibgeschützt.',
    reportAction: {
        asCopilot: 'als Copilot für',
        assistedBy: (agentName: string) => `unterstützt von ${agentName}`,
        humanSupportAgent: 'einem menschlichen Support-Mitarbeiter',
        harvestCreatedExpenseReport: (reportUrl: string, reportName: string) =>
            `hat diesen Bericht erstellt, um alle Ausgaben aus <a href="${reportUrl}">${reportName}</a> aufzunehmen, die nicht mit der von dir gewählten Häufigkeit eingereicht werden konnten`,
        createdReportForUnapprovedTransactions: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `hat diesen Bericht für alle zurückgehaltenen Ausgaben aus dem gelöschten Bericht #${reportID} erstellt`
                : `hat diesen Bericht für alle zurückgehaltenen Ausgaben aus <a href="${reportUrl}">${reportName}</a> erstellt`,
    },
    mentionSuggestions: {
        hereAlternateText: 'Alle in dieser Unterhaltung benachrichtigen',
    },
    newMessages: 'Neue Nachrichten',
    latestMessages: 'Neueste Nachrichten',
    youHaveBeenBanned: 'Hinweis: Du wurdest vom Chatten in diesem Kanal ausgeschlossen.',
    reportTypingIndicator: {
        isTyping: 'schreibt …',
        areTyping: 'tippen ...',
        multipleMembers: 'Mehrere Mitglieder',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: 'Dieser Chatraum wurde archiviert.',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}: {displayName: string}) => `Dieser Chat ist nicht mehr aktiv, weil ${displayName} ihr Konto geschlossen hat.`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}: {displayName: string; oldDisplayName: string}) =>
            `Dieser Chat ist nicht mehr aktiv, weil ${oldDisplayName} sein Konto mit ${displayName} zusammengeführt hat.`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}: {displayName: string; policyName: string; shouldUseYou?: boolean}) =>
            shouldUseYou
                ? `Dieser Chat ist nicht mehr aktiv, weil <strong>du</strong> kein Mitglied des Arbeitsbereichs ${policyName} mehr bist.`
                : `Dieser Chat ist nicht mehr aktiv, weil ${displayName} kein Mitglied des Workspaces ${policyName} mehr ist.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}: {policyName: string}) => `Dieser Chat ist nicht mehr aktiv, weil ${policyName} kein aktiver Workspace mehr ist.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}: {policyName: string}) => `Dieser Chat ist nicht mehr aktiv, weil ${policyName} ein archivierter Workspace ist.`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}: {policyName: string}) =>
            `Dieser Chat ist nicht mehr aktiv, weil ${policyName} kein aktiver Workspace mehr ist.`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: 'Diese Buchung ist archiviert.',
    },
    writeCapabilityPage: {
        label: 'Wer kann posten',
        writeCapability: {
            all: 'Alle Mitglieder',
            admins: 'Nur für Admins',
        },
    },
    supportalSwitcher: {
        title: 'Supportal in ein anderes Konto',
        navigationLabel: 'Supportal',
        emailLabel: 'E-Mail-Adresse',
        reasonLabel: 'Grund für Support-Login',
        reasonHint: 'Für dieses Konto wurden keine aktuellen Tickets gefunden.',
        login: 'Anmelden',
    },
    sidebarScreen: {
        buttonFind: 'Etwas finden ...',
        buttonMySettings: 'Meine Einstellungen',
        fabNewChat: 'Chat starten',
        fabScanReceiptExplained: 'Beleg scannen',
        chatPinned: 'Chat angeheftet',
        draftedMessage: 'Entwurfene Nachricht',
        listOfChatMessages: 'Liste der Chatnachrichten',
        listOfChats: 'Chatliste',
        saveTheWorld: 'Rette die Welt',
        tooltip: 'Starte hier!',
    },
    homePage: {
        toDos: 'Aufgaben',
        timeSensitiveSection: {
            title: 'Zeitkritisch',
            addShippingAddress: {title: 'Wir benötigen deine Versandadresse', subtitle: 'Geben Sie eine Adresse an, um Ihre Expensify Karte zu erhalten.', cta: 'Hinzufügen'},
            addPaymentCard: {title: 'Fügen Sie eine Zahlungskarte hinzu, um Expensify weiter zu nutzen', subtitle: 'Konto > Abonnement', cta: 'Hinzufügen'},
            addBankAccount: {title: 'Fügen Sie ein Bankkonto hinzu, um eine Erstattung zu erhalten'},
            addDepositAccount: {title: 'Fügen Sie ein Bankkonto hinzu, um Zahlungen zu erhalten'},
            activateCard: {title: 'Aktivieren Sie Ihre Expensify Karte', subtitle: 'Validieren Sie Ihre Karte und beginnen Sie mit dem Ausgeben.', cta: 'Aktivieren'},
            confirmDigitalWalletAddition: {
                subtitle: 'Expensify Karte',
            },
            reviewCardFraud: {
                title: 'Möglichen Betrug mit Ihrer Expensify Karte überprüfen',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `Überprüfe mögliche betrügerische ${amount} bei ${merchant}`,
                subtitle: 'Expensify Karte',
                cta: 'Überprüfen',
            },
            ctaFix: 'Beheben',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `${feedName}-Firmenkartenverbindung reparieren` : 'Firmenkarte reparieren Verbindung der Firmenkarte reparieren'),
                defaultSubtitle: 'Arbeitsbereich',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Unternehmenskarten`,
            },
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `${integrationName}-Verbindung reparieren`,
                defaultSubtitle: 'Arbeitsbereich',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Buchhaltung`,
            },
            fixPersonalCardConnection: {
                title: ({cardName}: {cardName?: string}) => (cardName ? `Verbindung der persönlichen Karte ${cardName} reparieren` : 'Verbindung der persönlichen Karte reparieren'),
                subtitle: 'Wallet',
            },
            addHomeAddress: {title: 'Fügen Sie Ihre Privatadresse zur Entfernungserfassung hinzu', subtitle: 'Konto', cta: 'Hinzufügen'},
            fixFailedBilling: {title: 'Wir konnten Ihre hinterlegte Karte nicht belasten', subtitle: 'Abonnement'},
            unlockBankAccount: {
                workspaceTitle: 'Ihr Geschäftskonto wurde gesperrt',
                personalTitle: 'Ihr Bankkonto wurde gesperrt',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: 'Geldbörse',
            },
            addVirtualCardPersonalDetails: {title: 'Fügen Sie Ihre Daten hinzu, um Ihre Expensify Karte anzuzeigen und zu verwenden.', subtitle: 'Expensify Karte', cta: 'Hinzufügen'},
            enterSignerInfo: {title: 'Unterzeichnerdaten erforderlich', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Bankkonto ${bankAccountLastFour}`},
            payOverdueInvoice: {
                cta: 'Prüfen',
                dueSoonTitle: ({date}: {date: string}) => `Bezahlen Sie Ihre Rechnung bis zum ${date}, um eine Unterbrechung des Dienstes zu vermeiden`,
                overdueTitle: 'Ihre Zahlung ist überfällig, bitte begleichen Sie Ihre Rechnung',
            },
            renewSubscription: {
                title: 'Aktivieren Sie die automatische Verlängerung, um Ihren aktuellen Preis zu behalten',
                subtitle: ({date}: {date: string}) => `Abonnement endet am ${date}`,
                cta: 'Verwalten',
            },
            emailDeliveryFailure: {title: 'Wir können Ihnen keine E-Mail-Benachrichtigungen senden', subtitle: 'Konto'},
            upgradeNetSuiteConnection: {title: 'Aktualisieren Sie Ihre NetSuite-Verbindung'},
            verifyWiseBankAccount: {title: 'Bankkonto verifizieren', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Bankkonto endet auf ${bankAccountLastFour}`},
        },
        forYouSection: {
            submit: ({count}: {count: number}) => ({
                one: '1 Bericht einreichen',
                other: `${count} Berichte einreichen`,
            }),
            approve: ({count}: {count: number}) => ({
                one: '1 Bericht genehmigen',
                other: `${count} Berichte genehmigen`,
            }),
            pay: ({count}: {count: number}) => ({
                one: '1 Bericht bezahlen',
                other: `${count} Berichte bezahlen`,
            }),
            export: ({count}: {count: number}) => ({
                one: '1 Bericht exportieren',
                other: `${count} Berichte exportieren`,
            }),
            begin: 'Begin',
            emptyStateMessages: {
                thumbsUpStarsTitle: 'Sie sind fertig!',
                thumbsUpStarsDescription: 'Daumen hoch für Sie, bleiben Sie gespannt auf weitere Aufgaben.',
                smallRocketTitle: 'Alles erledigt',
                smallRocketDescription: 'Anstehende To-dos werden hier angezeigt.',
                cowboyHatTitle: 'Sie sind fertig!',
                cowboyHatDescription: 'Alle Aufgaben sind erledigt, halten Sie Ausschau nach weiteren.',
                trophy1Title: 'Nichts anzuzeigen',
                trophy1Description: 'Geschafft! Halten Sie Ausschau nach weiteren Aufgaben.',
                palmTreeTitle: 'Alles erledigt',
                palmTreeDescription: 'Zeit zum Entspannen, aber bleiben Sie gespannt auf zukünftige Aufgaben.',
                fishbowlBlueTitle: 'Sie sind fertig!',
                fishbowlBlueDescription: 'Zukünftige Aufgaben werden hier angezeigt.',
                targetTitle: 'Alles erledigt',
                targetDescription: 'Weiter so, Sie bleiben auf Kurs. Schauen Sie später nach weiteren Aufgaben!',
                chairTitle: 'Nichts anzuzeigen',
                chairDescription: 'Entspannen Sie sich, wir listen anstehende Aufgaben hier auf.',
                broomTitle: 'Sie sind fertig!',
                broomDescription: 'Aufgaben sind erledigt, bleiben Sie aber gespannt auf weitere To-dos.',
                houseTitle: 'Alles erledigt',
                houseDescription: 'Hier ist Ihre Zentrale für anstehende Aufgaben.',
                conciergeBotTitle: 'Nichts anzuzeigen',
                conciergeBotDescription: 'Biep biep biep biep, schauen Sie später nach weiteren Aufgaben!',
                checkboxTextTitle: 'Alles erledigt',
                checkboxTextDescription: 'Haken Sie hier Ihre anstehenden Aufgaben ab.',
                flashTitle: 'Sie sind fertig!',
                flashDescription: 'Zukünftige Aufgaben werden hier blitzschnell angezeigt.',
                sunglassesTitle: 'Nichts anzuzeigen',
                sunglassesDescription: 'Zeit zum Entspannen, aber bleiben Sie gespannt auf das, was kommt!',
                f1FlagsTitle: 'Alles erledigt',
                f1FlagsDescription: 'Sie haben alle offenen Aufgaben abgeschlossen.',
            },
            reviewExpenses: ({count}: {count: number}) => ({
                one: 'Überprüfen Sie 1 Ausgabe',
                other: `Überprüfen Sie ${count} Ausgaben`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: 'Prüfen Sie 1 Domain-Admin-Anfrage',
                other: `Prüfen Sie ${count} Domain-Admin-Anfragen`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: '1 Kontozusammenführungsanfrage genehmigen',
                other: `${count} Kontozusammenführungsanfragen genehmigen`,
            }),
            reportSubmitted: 'Bericht eingereicht',
            reportApproved: 'Bericht genehmigt',
            reportPaid: 'Bericht bezahlt',
            reportExported: 'Bericht exportiert',
            allDone: 'Alles erledigt!',
            allReportsSubmitted: 'Sie haben alle Ihre Einreichungsaufgaben erledigt. Gut gemacht.',
            allReportsApproved: 'Sie haben alle Ihre Genehmigungsaufgaben erledigt. Gut gemacht.',
            allReportsPaid: 'Sie haben alle Ihre Zahlungsaufgaben erledigt. Gut gemacht.',
            allReportsExported: 'Sie haben alle Ihre Exportaufgaben erledigt. Gut gemacht.',
            reportMarkedAsDone: 'Bericht als erledigt markiert',
            allReportsMarkedAsDone: 'Sie haben alle Ihre Berichte als erledigt markiert, gute Arbeit.',
        },
        upcomingTravel: 'Bevorstehende Reisen',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `Flug nach ${destination}`,
            trainTo: ({destination}: {destination: string}) => `Zug nach ${destination}`,
            hotelIn: ({destination}: {destination: string}) => `Hotel in ${destination}`,
            carRentalIn: ({destination}: {destination: string}) => `Mietwagen in ${destination}`,
            inOneWeek: 'In 1 Woche',
            inDays: () => ({one: 'In 1 Tag', other: (count: number) => `In ${count} Tagen`}),
            today: 'Heute',
        },
        gettingStartedSection: {
            title: 'Erste Schritte',
            createWorkspace: 'Workspace erstellen',
            connectAccounting: ({integrationName}: {integrationName: string}) => `Mit ${integrationName} verbinden`,
            connectAccountingDefault: 'Mit Buchhaltung verbinden',
            customizeCategories: 'Buchhaltungskategorien anpassen',
            linkCompanyCards: 'Firmenkarten verknüpfen',
            issueExpensifyCards: 'Expensify-Karten ausgeben',
            issueExpensifyCardsSubtitle: 'Kontrollen anpassen und Ausgaben optimieren',
            setupRules: 'Ausgabelimits einrichten',
            inviteAccountant: 'Lade deine:n Steuerberater:in ein',
            customizeSpendCategories: 'Ausgabenkategorien anpassen',
            customizeSpendCategoriesSubText: 'Ausgaben organisieren und klassifizieren',
            customizeExpenseCategories: 'Passen Sie Ihre Ausgabenkategorien an',
            customizeExpenseCategoriesSubText: 'Fügen Sie die Kategorien Ihres Unternehmens hinzu, um Ihre Ausgaben zu kodieren',
            linkPersonalCard: 'Persönliche Karte verknüpfen',
            linkPersonalCardSubText: 'Spesen automatisch importieren',
            configureApprovals: 'Genehmigungsworkflow konfigurieren',
            begin: 'Beginnen',
            done: 'Fertig',
            createWorkspaceSubText: 'Workspace bereit für die Einrichtung',
            connectAccountingSubText: 'Kontenplan und mehr synchronisieren',
            customizeCategoriesSubText: 'Fügen Sie Ihren Kontenplan hinzu',
            inviteAccountantSubText: 'Beschleunigen Sie den Monatsabschluss',
            linkCompanyCardsSubText: 'Auslagen automatisch importieren',
            setupRulesSubText: 'Belege anfordern, hohe Ausgaben markieren und mehr',
            needHelp: 'Brauchen Sie Hilfe?',
            talkToConcierge: 'Mit Concierge chatten',
            talkToAccountExecutive: 'Sprechen Sie mit Ihrer Kundenbetreuung',
            forGuidedSetup: 'für die geführte Einrichtung.',
            configureApprovalsSubText: 'Berichtsfreigaben festlegen',
            setupTravel: 'Reisen einrichten',
            setupTravelSubText: 'Reisespezifische Regeln konfigurieren',
            addFirstReceipt: 'Fügen Sie Ihren ersten Beleg hinzu',
            addFirstReceiptSubText: 'Beleg scannen oder manuell eingeben',
            addName: 'Fügen Sie Ihren Namen hinzu',
            addNameSubText: 'Helfen Sie Ihrem Team, Sie in Expensify zu erkennen.',
            downloadApp: 'Laden Sie die App herunter',
            downloadAppSubText: 'Belege scannen, Ausgaben einreichen und Berichte unterwegs genehmigen.',
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: `Kostenlose Testversion: Noch 1 Tag!`,
                other: `Kostenlose Testversion: Noch ${count} Tage!`,
            }),
            offer50Body: 'Sparen Sie 50 % im ersten Jahr',
            offer25Body: 'Erhalten Sie 25 % Rabatt auf Ihr erstes Jahr',
            addCardBody: 'Zahlungskarte hinzufügen',
            ctaClaim: 'Anspruch',
            ctaAdd: 'Karte hinzufügen',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `Verbleibende Zeit: ${formattedTime}`,
            timeRemainingDays: () => ({
                one: 'Verbleibende Zeit: 1 Tag',
                other: (pluralCount: number) => `Verbleibende Zeit: ${pluralCount} Tage`,
            }),
        },
        yourSpend: {
            title: 'Ihre Ausgaben',
            awaitingApproval: 'Ausstehende Genehmigung',
            repaidLast30Days: 'Letzte 30 Tage zurückgezahlt',
        },
        seeMore: ({count}: {count: number}) => `${count} weitere anzeigen`,
        recentlyAddedSection: {
            title: 'Kürzlich hinzugefügt',
            viewAll: 'Alle Ausgaben anzeigen',
            emptyStateTitle: 'Keine aktuellen Ausgaben',
            emptyStateMessage: 'Erstellen Sie eine oder ziehen Sie eine Quittung hierher',
        },
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `Guten Morgen, ${name}.` : 'Guten Morgen.'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `Guten Tag, ${name}.` : 'Guten Tag.'),
            goodEvening: ({name}: {name?: string}) => (name ? `Guten Abend, ${name}.` : 'Guten Abend.'),
            inputPlaceholder: 'Bitten Sie Concierge, Ihre Ausgaben zu analysieren oder Unterstützung zu erhalten',
            inputPlaceholderMobile: 'Stellen Sie Concierge eine Frage',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount: string) => `${amount} pro Ausgabe`,
            flaggedExpenses: ({formattedCount}) => ({one: `Bei ${formattedCount} Ausgabe`, other: `Bei ${formattedCount} Ausgaben`}),
            violationCount: ({formattedCount}) => ({one: `${formattedCount} Verstoß`, other: `${formattedCount} Verstöße`}),
            timeToSubmit: (time) => `${time} bis zur Einreichung`,
            timeToApprove: (time) => `${time} bis zur Genehmigung`,
            timeToPay: (time) => `${time} bis zur Zahlung`,
            vsPreviousPeriod: (change) => `${change} gegenüber dem vorherigen Zeitraum`,
        },
        tagLevel: (level: string) => `Tag-Stufe ${level}`,
        tagLevelLabel: 'Tag-Ebene',
        parent: 'Übergeordnet',
        shareOfTotal: 'Anteil am Gesamtwert (%)',
        viewOnSpend: 'In Ausgaben anzeigen',
        emptyState: {title: 'Nichts anzuzeigen', subtitle: 'Versuchen Sie, Ihre Kriterien oben anzupassen'},
        noExpensesState: {title: 'Sehen Sie, wohin Ihr Geld fließt', subtitle: 'Sobald Sie Ausgaben haben, finden Sie Ausgabentrends, Top-Händler und mehr.'},
        compare: {
            label: 'Vergleichen',
            previousPeriod: 'Vorheriger Zeitraum',
            average: 'Durchschnitt',
            dayLabel: (day?: number) => (day === undefined ? 'Tag' : `Tag ${day}`),
            weekLabel: (week?: number) => (week === undefined ? 'Woche' : `Woche ${week}`),
            monthLabel: (month?: number) => (month === undefined ? 'Monat' : `Monat ${month}`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? 'Quartal' : `Quartal ${quarter}`),
            yearLabel: (year?: number) => (year === undefined ? 'Jahr' : `Jahr ${year}`),
            increase: (percentage: string) => `Um ${percentage} gestiegen`,
            decrease: (percentage: string) => `Um ${percentage} gesunken`,
            dailyAverage: 'Tagesdurchschnitt',
            weeklyAverage: 'Wöchentlicher Durchschnitt',
            monthlyAverage: 'Monatlicher Durchschnitt',
            quarterlyAverage: 'Quartalsdurchschnitt',
            yearlyAverage: 'Jährlicher Durchschnitt',
            allSpenderAverage: 'Durchschnitt aller Zahlenden',
            allMerchantAverage: 'Durchschnitt über alle Händler',
            allCategoryAverage: 'Durchschnitt aller Kategorien',
            tagAverage: 'Tagesdurchschnitt',
            averageValue: (amount: string) => `${amount} durchschnittl.`,
            allViolationAverage: 'Durchschnitt aller Verstöße',
            noChange: 'Keine Änderung',
            percentChange: '% Änderung',
            allApproverAverage: 'Durchschnitt aller Genehmigenden',
            allPayerAverage: 'Durchschnitt aller Kostenträger',
            allStageAverage: 'Durchschnitt über alle Phasen',
            dailyAverageValue: (amount: string) => `${amount} täglicher Durchschnitt`,
            weeklyAverageValue: (amount: string) => `${amount} wöchentl. Durchschnitt`,
            monthlyAverageValue: (amount: string) => `${amount} monatlicher Durchschnitt`,
            quarterlyAverageValue: (amount: string) => `${amount} vierteljährlicher Durchschnitt`,
            yearlyAverageValue: (amount: string) => `${amount} jährlicher Durchschnitt`,
        },
        compliance: 'Compliance',
        runningTotal: 'Laufende Summe',
        futureExpensesNotShown: (amount: string) => `Nicht angezeigt: ${amount} in zukünftigen Ausgaben.`,
        violationsTrackedFrom: (date: string) => `Verstöße werden ab dem ${date} erfasst.`,
        upsellState: {
            title: 'Upgrade auf Control für mehr Einblicke',
            subtitle: 'Verfolgen Sie Trends bei der Einhaltung der Spesenrichtlinie und markieren Sie Wiederholungstäter.',
            button: 'Upgrade auf Control',
        },
        explain: 'Erklären',
        explainChartPrompt: (chartTitle: string) => `Erklären Sie die Daten in ${chartTitle}.`,
        violationsOverTime: 'Verstöße im Zeitverlauf',
        topViolations: 'Gröbste Verstöße',
        violationsBySubmitter: 'Verstöße durch Einreichende',
        violationsByApprover: 'Verstöße durch Genehmiger',
        viewDetails: 'Details anzeigen',
        viewAll: 'Alle anzeigen',
        topExpenses: 'Top-Ausgaben',
        efficiency: 'Effizienz',
        workflowEfficiency: 'Workflow-Effizienz',
        averageProcessingTime: 'Durchschnittliche Bearbeitungszeit',
        longestToSubmit: 'Am längsten bis zur Einreichung',
        slowestToApprove: 'Am langsamsten bei der Genehmigung',
        mostTimeToPay: 'Längste Zahlungsfrist',
        share: 'Anteil',
        averageDays: 'Durchschnittliche Tage',
        summary: {
            title: 'Zusammenfassung',
            over: (percentage: string) => `${percentage} darüber`,
            under: (percentage: string) => `${percentage} darunter`,
            versusMerchantAverage: (amount: string) => `${amount} vs. dem Durchschnitt dieses Händlers`,
            versusCategoryAverage: (amount: string) => `${amount} im Vergleich zum Durchschnitt dieser Kategorie`,
            versusAverageDay: (amount: string) => `${amount} vs durchschnittlicher Tag`,
            versusAverageWeek: (amount: string) => `${amount} vs durchschnittliche Woche`,
            versusAverageMonth: (amount: string) => `${amount} im Vergleich zum durchschnittlichen Monat`,
            versusAverageQuarter: (amount: string) => `${amount} vs durchschnittliches Quartal`,
            moreHistoryNeeded: 'Mehr Verlauf erforderlich:',
            daysOfHistoryNeeded: (count: number) => `Der Durchschnittsvergleich wird nach ${count} vollständigen Tagen Verlauf angezeigt`,
            weeksOfHistoryNeeded: (count: number) => `Der Durchschnittsvergleich wird nach ${count} vollständigen Wochen Verlauf angezeigt`,
            monthsOfHistoryNeeded: (count: number) => `Der Durchschnittsvergleich wird nach ${count} vollständigen Monaten Verlauf angezeigt`,
            quartersOfHistoryNeeded: (count: number) => `Der Durchschnittsvergleich wird angezeigt, nachdem ${count} vollständige Quartale Verlauf vorhanden sind`,
            periodSpend: (period: string) => `Ausgaben in ${period}`,
            dayAverage: (count: number) => `${count}-Tage-Durchschnitt`,
            weekAverage: (count: number) => `${count}-Wochen-Durchschnitt`,
            monthAverage: (count: number) => `${count}-Monatsdurchschnitt`,
            quarterAverage: (count: number) => `Durchschnitt der letzten ${count} Quartale`,
            shareOfTotal: 'Anteil am Gesamtbetrag',
            versusSpenderAverage: (amount: string) => `${amount} im Vergleich zum Durchschnitt dieses Ausgebenden`,
        },
        generatingAIInsights: 'KI-Einblicke werden erzeugt ...',
        generatingAIInsightsSubtitle: 'Das sollte nicht länger als eine Minute dauern',
        readingChart: (chartTitle: string) => `${chartTitle} wird gelesen`,
        comparingWithYourAverage: 'Verglichen mit Ihrem Durchschnitt',
        lookingForAnythingUnusual: 'Suche nach ungewöhnlichen Vorgängen',
        writingYourInsights: 'Ihre Erkenntnisse schreiben',
        violationStage: {
            label: 'Verstöße gegen',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: 'Einreichende',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: 'Genehmigende',
            chartTitle: (title: string, stage: string) => `${title} (${stage})`,
        },
        explainChart: (chartTitle: string) => `${chartTitle} erläutern`,
        moreForChart: (chartTitle: string) => `Weitere Optionen für ${chartTitle}`,
        recentHistory: {
            title: 'Letzte Aktivitäten',
            dayAverageFor: (count: number, item: string) => `${count}-Tage-Durchschnitt für ${item}`,
            weekAverageFor: (count: number, item: string) => `${count}-Wochen-Durchschnitt für ${item}`,
            monthAverageFor: (count: number, item: string) => `${count}-Monatsdurchschnitt für ${item}`,
            quarterAverageFor: (count: number, item: string) => `${count}-Quartalsdurchschnitt für ${item}`,
        },
        flaggedExpenses: 'Markierte Ausgaben',
        noFlaggedExpensesInRange: 'Keine markierten Ausgaben in diesem Zeitraum',
        biggestChanges: 'Größte Änderungen',
        noSpenderData: 'Keine Daten zu ausgebenden Personen für diesen Zeitraum.',
        chartEmptyState: {
            noExpenses: 'Keine Ausgaben',
            noTaggedExpenses: 'Keine getaggten Ausgaben',
            noSubmittedReports: 'Keine eingereichten Berichte',
            noApprovedReports: 'Keine genehmigten Berichte',
            noPaidReports: 'Keine bezahlten Berichte',
            noViolations: 'Keine Verstöße',
            noApprovedViolations: 'Keine genehmigten Verstöße',
            tryDifferentDateOrWorkspace: 'Versuchen Sie ein anderes Datum oder einen anderen Arbeitsbereich.',
            tryDifferentDate: 'Versuchen Sie ein anderes Datum.',
            noExpensesBrokeRule: 'Keine Spesen haben gegen eine Regel verstoßen.',
            noApprovedExpensesBrokeRule: 'Niemand hat Ausgaben genehmigt, die eine Regel verletzt haben.',
        },
        exclude: {
            title: 'Ausschließen',
            titleWithCount: (count: number) => `Ausschließen (${count})`,
            subtitle: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Wählen Sie Ausgebende aus, die ausgeschlossen werden sollen. Summen in anderen Diagrammen ändern sich nicht.',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Wählen Sie Händler aus, die ausgeschlossen werden sollen. Summen in anderen Diagrammen ändern sich nicht.',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Wählen Sie Kategorien aus, die ausgeschlossen werden sollen. Summen in anderen Diagrammen ändern sich nicht.',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Tags zum Ausschließen wählen. Summen in anderen Diagrammen ändern sich nicht.',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Wählen Sie Einreichende aus, die ausgeschlossen werden sollen. Summen in anderen Diagrammen ändern sich nicht.',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Wählen Sie Genehmigende aus, die ausgeschlossen werden sollen. Summen in anderen Grafiken ändern sich nicht.',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Wählen Sie Zahler aus, die ausgeschlossen werden sollen. Summen in anderen Diagrammen ändern sich nicht.',
            },
            excluding: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: ({count}: {count: number}) => ({one: '1 Ausgebender ausgeschlossen', other: `${count} Ausgebende ausgeschlossen`}),
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: ({count}: {count: number}) => ({one: '1 Händler ausgeschlossen', other: `${count} Händler ausgeschlossen`}),
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: ({count}: {count: number}) => ({one: '1 Kategorie ausgeschlossen', other: `${count} Kategorien ausgeschlossen`}),
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: ({count}: {count: number}) => ({one: '1 Tag ausgeschlossen', other: `${count} Tags ausgeschlossen`}),
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: ({count}: {count: number}) => ({one: '1 Einreichender ausgeschlossen', other: `${count} Einreichende ausgeschlossen`}),
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: ({count}: {count: number}) => ({one: '1 Genehmigender ausgeschlossen', other: `${count} Genehmigende ausgeschlossen`}),
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: ({count}: {count: number}) => ({one: '1 Zahlender ausgeschlossen', other: `${count} Zahlende ausgeschlossen`}),
            },
            allExcluded: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Alle Ausgebenden sind ausgeschlossen',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Alle Händler sind ausgeschlossen',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Alle Kategorien sind ausgeschlossen',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Alle Tags sind ausgeschlossen',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Alle Einreichenden sind ausgeschlossen',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Alle Genehmigenden sind ausgeschlossen',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Alle Zahlenden sind ausgeschlossen',
            },
            removeAnExclusion: 'Entfernen Sie einen Ausschluss, um sie hier zu sehen.',
            editExclusions: 'Ausschlüsse bearbeiten',
        },
    },
    allSettingsScreen: {
        subscription: 'Abonnement',
        domains: 'Domains',
    },
    tabSelector: {
        chat: 'Chat',
        room: 'Zimmer',
        distance: 'Entfernung',
        manual: 'Handbuch',
        scan: 'Scannen',
        map: 'Karte',
        gps: 'GPS',
        odometer: 'Kilometerzähler',
    },
    spreadsheet: {
        upload: 'Tabellendokument hochladen',
        import: 'Tabellenkalkulation importieren',
        dragAndDrop: '<muted-link>Ziehen Sie Ihre Tabelle hierher und legen Sie sie ab oder wählen Sie unten eine Datei aus. Unterstützte Formate: .csv, .txt, .xls und .xlsx.</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>Ziehen Sie Ihre Tabelle hierher und legen Sie sie ab oder wählen Sie unten eine Datei aus. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Erfahren Sie mehr</a> über unterstützte Dateiformate.</muted-link>`,
        chooseSpreadsheet: '<muted-link>Wähle eine Tabellenkalkulationsdatei zum Importieren aus. Unterstützte Formate: .csv, .txt, .xls und .xlsx.</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>Wählen Sie eine Tabellenkalkulationsdatei zum Importieren aus. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Weitere Informationen</a> zu unterstützten Dateiformaten.</muted-link>`,
        dragAndDropTransactions:
            '<muted-link>Ziehen Sie Ihre Tabelle oder Ihren Kontoauszug hierher und legen Sie sie ab oder wählen Sie unten eine Datei aus. Unterstützte Formate: .csv, .txt, .xls, .xlsx, .ofx und .qfx.</muted-link>',
        chooseSpreadsheetTransactions:
            '<muted-link>Wähle eine Tabellenkalkulations- oder Kontoauszugsdatei zum Importieren aus. Unterstützte Formate: .csv, .txt, .xls, .xlsx, .ofx und .qfx.</muted-link>',
        fileContainsHeader: 'Datei enthält Spaltenüberschriften',
        column: (name: string) => `Spalte ${name}`,
        fieldNotMapped: (fieldName: string) => `Ups! Ein erforderliches Feld („${fieldName}“) wurde nicht zugeordnet. Bitte überprüfe es und versuche es erneut.`,
        singleFieldMultipleColumns: (fieldName: string) => `Ups! Du hast ein einzelnes Feld („${fieldName}“) mehreren Spalten zugeordnet. Bitte überprüfe dies und versuche es erneut.`,
        emptyMappedField: (fieldName: string) => `Ups! Das Feld („${fieldName}“) enthält einen oder mehrere leere Werte. Bitte überprüfe es und versuche es erneut.`,
        invalidApprovalLimit: 'Genehmigungslimits müssen gültige Beträge in der Währung des Arbeitsbereichs sein.',
        invalidOverAmount: 'Überschreitungsbeträge müssen gültige Beträge in der Währung des Arbeitsbereichs sein.',
        approverColumn: (position: number) => `Genehmigende Person ${position}`,
        approverApprovalTypeColumn: (position: number) => `Genehmigertyp für Genehmigende(n) ${position}`,
        approverLimitColumn: (position: number) => `Genehmigende:r ${position} über Betrag`,
        approversOutOfOrder: (rowNumber: number) =>
            `Ups! In Zeile ${rowNumber} fehlt eine approvierende Person. Bitte listen Sie die Genehmigenden der Reihe nach auf, beginnend mit Genehmiger 1, und versuchen Sie es erneut.`,
        approverRepeated: (rowNumber: number) => `Ups! In Zeile ${rowNumber} ist derselbe Genehmiger mehr als einmal aufgeführt. Bitte prüfen Sie dies und versuchen Sie es erneut.`,
        invalidApprovalType: (rowNumber: number) =>
            `Ups! Zeile ${rowNumber} hat einen Genehmigungstyp, der nicht „Always“ oder „Over limit“ ist. Bitte prüfen Sie dies und versuchen Sie es erneut.`,
        firstApproverOverLimit: (rowNumber: number) =>
            `Ups! Zeile ${rowNumber} setzt Genehmiger 1 auf „Over limit“, aber jeder Bericht geht an Genehmiger 1. Bitte überprüfen Sie dies und versuchen Sie es erneut.`,
        approvalLimitMismatch: `Der Genehmigungstyp und der Betrag für Genehmigungen über diesem Wert passen für diese Genehmigenden nicht zusammen. Genehmigende vom Typ „Over limit“ benötigen einen Betrag für Genehmigungen über diesem Wert, und Genehmigende vom Typ „Always“ dürfen keinen solchen Betrag haben. Bitte korrigieren Sie dies und versuchen Sie es erneut. <a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">Weitere Informationen</a>.`,
        decreasingApprovalLimits: (rowNumber: number) =>
            `Hoppla! Zeile ${rowNumber} hat eine(n) „Over limit“-Genehmiger:in mit einem niedrigeren Überbetrag als der/die „Over limit“-Genehmiger:in direkt davor. Bitte prüfen Sie die Angaben und versuchen Sie es erneut.`,
        fieldValueTooLong: (fieldName: string, limit: number) =>
            `Ups! Das Feld („${fieldName}“) enthält einen oder mehrere Werte mit mehr als ${limit} Zeichen. Bitte überprüfe es und versuche es erneut.`,
        importSuccessfulTitle: 'Import erfolgreich',
        importCategoriesNoneAddedOrUpdated: 'Es wurden keine Kategorien hinzugefügt oder aktualisiert.',
        importCategoriesAdded: ({count}: {count: number}) => ({
            one: '1 Kategorie wurde hinzugefügt.',
            other: `${count} Kategorien wurden hinzugefügt.`,
        }),
        importCategoriesUpdated: ({count}: {count: number}) => ({
            one: '1 Kategorie wurde aktualisiert.',
            other: `${count} Kategorien wurden aktualisiert.`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} ${added === 1 ? 'Kategorie' : 'Kategorien'} hinzugefügt, ${updated} ${updated === 1 ? 'Kategorie' : 'Kategorien'} aktualisiert.`,
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 Transaktion wurde hinzugefügt.',
            other: `${count} Transaktionen wurden hinzugefügt.`,
        }),
        importMembersNoneAddedOrUpdated: 'Es wurden keine Mitglieder hinzugefügt oder aktualisiert.',
        importMembersAdded: ({count}: {count: number}) => ({
            one: '1 Mitglied wurde hinzugefügt.',
            other: `${count} Mitglieder wurden hinzugefügt.`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: '1 Mitglied wurde aktualisiert.',
            other: `${count} Mitglieder wurden aktualisiert.`,
        }),
        importMembersAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} Mitglied${added > 1 ? 's' : ''} hinzugefügt, ${updated} Mitglied${updated > 1 ? 's' : ''} aktualisiert.`,
        importTagsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 Tag wurde hinzugefügt.',
            other: `${count} Tags wurden hinzugefügt.`,
        }),
        importMultiLevelTagsSuccessfulDescription: 'Mehrstufige Tags wurden hinzugefügt.',
        importPerDiemRatesSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 Tagessatz wurde hinzugefügt.',
            other: `${count} Tagessätze wurden hinzugefügt.`,
        }),
        importMerchantRulesSuccessfulDescription: ({count}: {count: number}) => {
            if (count === 0) {
                return 'Es wurden keine Händlerregeln hinzugefügt, da sie alle bereits existieren.';
            }
            return {
                one: '1 Händlerregel wurde hinzugefügt.',
                other: `${count} Händlerregeln wurden hinzugefügt.`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: '1 Kategorie wurde übersprungen, da sie in diesem Workspace nicht existiert.',
            other: `${count} Kategorien wurden übersprungen, da sie in diesem Workspace nicht existieren.`,
        }),
        importMerchantRulesRequiredColumns:
            'Ups! Du musst mindestens eine Spalte („Händler ist“ oder „Händler enthält“) zuordnen sowie mindestens ein zu aktualisierendes Feld. Bitte überprüfe es und versuche es erneut.',
        importTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 Transaktion wurde importiert.',
            other: `${count} Transaktionen wurden importiert.`,
        }),
        importStatementSuccessfulDescription: 'Dein Kontoauszug wurde hochgeladen.',
        importFailedTitle: 'Import fehlgeschlagen',
        importFailedDescription: 'Bitte stelle sicher, dass alle Felder korrekt ausgefüllt sind, und versuche es erneut. Wenn das Problem weiterhin besteht, wende dich bitte an Concierge.',
        importDescription: 'Wähle aus, welche Felder aus deiner Tabelle zugeordnet werden sollen, indem du unten in der Dropdown-Liste neben jeder importierten Spalte klickst.',
        sizeNotMet: 'Dateigröße muss größer als 0 Bytes sein',
        invalidFileMessage:
            'Die hochgeladene Datei ist entweder leer oder enthält ungültige Daten. Bitte stelle sicher, dass die Datei korrekt formatiert ist und alle erforderlichen Informationen enthält, bevor du sie erneut hochlädst.',
        importSpreadsheetLibraryError: 'Laden des Tabellenmoduls fehlgeschlagen. Bitte überprüfe deine Internetverbindung und versuche es erneut.',
        importSpreadsheet: 'Tabellenkalkulation importieren',
        importWorkflows: 'Workflows importieren',
        downloadWorkflows: 'Workflows herunterladen',
        downloadCSV: 'CSV herunterladen',
        importMemberConfirmation: () => ({
            one: `Bitte bestätige die folgenden Details für ein neues Workspace-Mitglied, das im Rahmen dieses Uploads hinzugefügt wird. Bestehende Mitglieder erhalten keine Rollenaktualisierungen oder Einladungsnachrichten.`,
            other: (count: number) =>
                `Bitte bestätige die folgenden Details für die ${count} neuen Workspace-Mitglieder, die im Rahmen dieses Uploads hinzugefügt werden. Bestehende Mitglieder erhalten keine Rollenaktualisierungen oder Einladungsnachrichten.`,
        }),
        importCompanyCardTransactionsPendingMessage: 'Neue Karten und Transaktionen können etwas Zeit benötigen, bis sie erscheinen. Bitte haben Sie etwas Geduld.',
        importMembersRolePermissionWarning: 'Sie haben keine Berechtigung, einige Mitgliederrollen zuzuweisen. Alle betroffenen neuen Mitglieder wurden als Mitglieder eingeladen.',
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: '1 Anbieter wurde übersprungen, weil er in diesem Workspace nicht existiert.',
            other: `${count} Anbieter wurden übersprungen, weil sie in diesem Workspace nicht existieren.`,
        }),
    },
    receipt: {
        upload: 'Beleg hochladen',
        uploadMultiple: 'Belege hochladen',
        desktopSubtitleSingle: `oder hierher ziehen und ablegen`,
        desktopSubtitleMultiple: `oder hierher ziehen und ablegen`,
        alternativeMethodsTitle: 'Andere Möglichkeiten, Belege hinzuzufügen:',
        alternativeMethodsDownloadApp: ({downloadUrl}: {downloadUrl: string}) =>
            `<label-text><a href="${downloadUrl}">Lade die App herunter</a>, um mit deinem Telefon zu scannen</label-text>`,
        alternativeMethodsForwardReceipts: ({email}: {email: string}) => `<label-text>Leite Belege weiter an <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}: {phoneNumber: string; contactMethodsUrl: string}) =>
            `<label-text><a href="${contactMethodsUrl}">Füge deine Nummer hinzu</a>, um Belege an ${phoneNumber} zu senden</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}: {phoneNumber: string}) => `<label-text>Belege per SMS an ${phoneNumber} senden (nur US-Nummern)</label-text>`,
        takePhoto: 'Foto aufnehmen',
        cameraAccess: 'Für das Fotografieren von Belegen ist Kamerazugriff erforderlich.',
        deniedCameraAccess: `Der Kamerazugriff wurde noch nicht gewährt. Bitte folge <a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">diesen Anweisungen</a>.`,
        cameraErrorTitle: 'Kamerafehler',
        cameraErrorMessage: 'Beim Aufnehmen eines Fotos ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        locationAccessTitle: 'Standortzugriff erlauben',
        locationAccessMessage: 'Der Zugriff auf deinen Standort hilft uns, deine Zeitzone und Währung überall korrekt zu halten.',
        locationErrorTitle: 'Standortzugriff erlauben',
        locationErrorMessage: 'Der Zugriff auf deinen Standort hilft uns, deine Zeitzone und Währung überall korrekt zu halten.',
        allowLocationFromSetting: `Der Zugriff auf den Standort hilft uns, Ihre Zeitzone und Währung überall korrekt zu halten. Bitte erlauben Sie den Standortzugriff in den Berechtigungseinstellungen Ihres Geräts.`,
        dropTitle: 'Lass es los',
        dropMessage: 'Datei hierher ziehen',
        flash: 'Blitz',
        flipCamera: 'Kamera drehen',
        multiScan: 'Mehrfachscan',
        receiptEnhancements: 'Beleg-Optimierungen',
        receiptEnhancementsEnabled: 'Beleg-Optimierungen aktiviert',
        processingReceipt: 'Beleg wird verarbeitet...',
        receiptCaptured: 'Beleg erfasst',
        shutter: 'Foto aufnehmen',
        gallery: 'Galerie',
        deleteReceipt: 'Beleg löschen',
        deleteConfirmation: 'Sind Sie sicher, dass Sie diesen Beleg löschen möchten?',
        addReceipt: 'Beleg hinzufügen',
        addAdditionalReceipt: 'Zusätzlichen Beleg hinzufügen',
        scanFailed: 'Der Beleg konnte nicht gescannt werden, da Händler, Datum oder Betrag fehlen.',
        crop: 'Zuschneiden',
        addAReceipt: {
            phrase1: 'Beleg hinzufügen',
            phrase2: 'oder ziehe eine hierher und lege sie ab',
        },
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `Seite ${page} von ${pageCount}`,
        translate: 'Übersetzen',
        viewOriginal: 'Original anzeigen',
        translationDisclaimer: 'KI kann Fehler machen. Bitte prüfen Sie das Original noch einmal.',
        translationError: {
            unreadable: 'Wir konnten diesen Beleg nicht deutlich genug lesen, um ihn zu übersetzen.',
            alreadyInLanguage: 'Dieser Beleg ist bereits in Ihrer Sprache.',
            generic: 'Wir konnten diese Quittung nicht übersetzen. Bitte versuchen Sie es erneut.',
        },
        translationCurrency: ({currency}: {currency: string}) => `Währung: ${currency}`,
    },
    quickAction: {
        scanReceipt: 'Beleg scannen',
        recordDistance: 'Entfernung verfolgen',
        requestMoney: 'Ausgabe erstellen',
        perDiem: 'Tagespauschale erstellen',
        splitBill: 'Ausgabe aufteilen',
        splitScan: 'Beleg aufteilen',
        splitDistance: 'Strecke aufteilen',
        paySomeone: (name?: string) => `${name ?? 'jemand'} bezahlen`,
        assignTask: 'Aufgabe zuweisen',
        header: 'Schnellaktion',
        noLongerHaveReportAccess: 'Sie haben keinen Zugriff mehr auf Ihr bisheriges Ziel für Schnellaktionen. Wählen Sie unten ein neues aus.',
        updateDestination: 'Ziel aktualisieren',
        createReport: 'Bericht erstellen',
        createTimeExpense: 'Zeitaufwand erstellen',
    },
    iou: {
        homeAddressRequired: {
            title: 'Privatadresse ist erforderlich',
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `Bevor Sie Entfernungen erfassen, müssen Sie Ihre Privatadresse zu Ihrem privaten Profil hinzufügen. ${workspaceName} verwendet diese Adresse für Pendlerabzüge.`
                    : 'Bevor Sie Entfernungen erfassen, müssen Sie Ihre Privatadresse in Ihrem privaten Profil hinzufügen. Dieser Arbeitsbereich verwendet diese Adresse für Pendlerabzüge.',
            cta: 'Heimatadresse hinzufügen',
        },
        expenseAdded: 'Ausgabe hinzugefügt',
        invoiceSent: 'Rechnung gesendet',
        amount: 'Betrag',
        percent: 'Prozent',
        date: 'Datum',
        taxAmount: 'Steuerbetrag',
        taxRate: 'Steuersatz',
        approve: ({
            formattedAmount,
        }: {
            formattedAmount?: string;
        } = {}) => (formattedAmount ? `${formattedAmount} genehmigen` : 'Genehmigen'),
        approved: 'Genehmigt',
        cash: 'Barzahlung',
        card: 'Karte',
        purchase: 'Kauf',
        split: 'Aufteilen',
        splitExpense: 'Ausgabe aufteilen',
        splitDates: 'Geteilte Daten',
        splitDateRange: (startDate: string, endDate: string, count: number) => `${startDate} bis ${endDate} (${count} Tage)`,
        splitExpenseSubtitle: (amount: string, merchant: string) => `${amount} von ${merchant}`,
        splitByPercentage: 'Nach Prozentsatz aufteilen',
        splitByDate: 'Nach Datum aufteilen',
        addSplit: 'Aufteilung hinzufügen',
        makeSplitsEven: 'Aufteilungen ausgleichen',
        editSplits: 'Aufteilungen bearbeiten',
        totalAmountGreaterThanOriginal: (amount: string) => `Der Gesamtbetrag ist um ${amount} höher als die ursprüngliche Ausgabe.`,
        totalAmountLessThanOriginal: (amount: string) => `Der Gesamtbetrag ist um ${amount} geringer als die ursprüngliche Ausgabe.`,
        splitExpenseZeroAmount: 'Bitte gib einen gültigen Betrag ein, bevor du fortfährst.',
        splitExpenseZeroDistance: 'Bitte gib eine gültige Entfernung ein, bevor du fortfährst.',
        splitExpenseOneMoreSplit: 'Keine Aufteilungen hinzugefügt. Füge mindestens eine hinzu, um zu speichern.',
        splitExpenseEditTitle: (amount: string, merchant: string) => `${amount} für ${merchant} bearbeiten`,
        removeSplit: 'Aufteilung entfernen',
        splitExpenseCannotBeEditedModalTitle: 'Diese Ausgabe kann nicht bearbeitet werden',
        splitExpenseCannotBeEditedModalDescription: 'Genehmigte oder bezahlte Ausgaben können nicht bearbeitet werden',
        splitExpenseDistanceErrorModalDescription: 'Bitte behebe den Fehler beim Distanzsatz und versuche es erneut.',
        splitExpensePerDiemRateErrorModalDescription: 'Bitte beheben Sie den Fehler beim Tagessatz und versuchen Sie es erneut.',
        paySomeone: (name?: string) => `${name ?? 'jemand'} bezahlen`,
        expense: 'Ausgabe',
        categorize: 'Kategorisieren',
        share: 'Teilen',
        participants: 'Teilnehmende',
        createExpense: 'Ausgabe erstellen',
        trackDistance: 'Entfernung verfolgen',
        createExpenses: (expensesNumber: number) => `${expensesNumber} Ausgaben erstellen`,
        removeExpense: 'Ausgabe entfernen',
        removeThisExpense: 'Diesen Beleg entfernen',
        removeExpenseConfirmation: 'Möchtest du diesen Beleg wirklich entfernen? Diese Aktion kann nicht rückgängig gemacht werden.',
        addExpense: 'Ausgabe hinzufügen',
        createAnExpense: 'Ausgabe erstellen',
        chooseRecipient: 'Empfänger auswählen',
        createExpenseWithAmount: ({amount}: {amount: string}) => `${amount}-Ausgabe erstellen`,
        confirmDetails: 'Details bestätigen',
        pay: 'Bezahlen',
        cancelPayment: 'Zahlung stornieren',
        cancelPaymentConfirmation: 'Sind Sie sicher, dass Sie diese Zahlung stornieren möchten?',
        viewDetails: 'Details anzeigen',
        pending: 'Ausstehend',
        canceled: 'Storniert',
        posted: 'Gebucht',
        deleteReceipt: 'Beleg löschen',
        findExpense: 'Ausgabe finden',
        deletedTransaction: (amount: string, merchant: string) => `hat eine Ausgabe gelöscht (${amount} für ${merchant})`,
        movedFromReport: (reportName: string) => `hat eine Ausgabe aus ${reportName} verschoben`,
        movedFromReportNoName: 'hat eine Ausgabe verschoben',
        movedTransactionTo: (reportUrl: string, reportName: string) => `hat diese Ausgabe nach <a href="${reportUrl}">${reportName}</a> verschoben`,
        movedTransactionToAnotherReport: 'hat diese Ausgabe in einen anderen Bericht verschoben',
        movedTransactionFrom: (reportUrl: string, reportName: string) => `hat diese Ausgabe von <a href="${reportUrl}">${reportName}</a> verschoben`,
        movedTransactionFromAnotherReport: 'diese Ausgabe aus einem anderen Bericht verschoben',
        unreportedTransaction: (reportUrl: string) => `hat diese Ausgabe in deinen <a href="${reportUrl}">persönlichen Bereich</a> verschoben`,
        movedAction: (shouldHideMovedReportUrl: boolean, movedReportUrl: string, newParentReportUrl: string, toPolicyName: string) => {
            if (shouldHideMovedReportUrl) {
                return `hat diesen Bericht in den Workspace <a href="${newParentReportUrl}">${toPolicyName}</a> verschoben`;
            }
            return `hat diesen <a href="${movedReportUrl}">Report</a> in den Workspace <a href="${newParentReportUrl}">${toPolicyName}</a> verschoben`;
        },
        pendingMatchWithCreditCard: 'Beleg wartet auf Abgleich mit Kartenumsatz',
        pendingMatch: 'Ausstehende Zuordnung',
        pendingMatchWithCreditCardDescription: 'Beleg wartet auf Abgleich mit Kartenumsatz. Als Barzahlung markieren, um abzubrechen.',
        markAsCash: 'Als Bar markieren',
        confirmApproveReportViolations: {
            title: 'Trotzdem genehmigen?',
            description: 'Dieser Bericht enthält Richtlinienverstöße. Sind Sie sicher, dass Sie ihn ohne Änderungen genehmigen möchten?',
        },
        confirmSubmitReportViolations: {
            title: 'Bericht einreichen?',
            description: 'Dieser Bericht enthält Richtlinienverstöße. Möchten Sie ihn wirklich ohne Änderungen einreichen?',
            titleMarkAsDone: 'Als erledigt markieren?',
            descriptionMarkAsDone: 'Dieser Bericht enthält Richtlinienverstöße. Möchten Sie ihn wirklich ohne Änderungen als erledigt markieren?',
            rejectedExpense: 'Abgelehnte Ausgabe nicht als gelöst markiert',
            reportRejected: 'Bericht zuvor abgelehnt',
            pendingCardMatch: 'Ausgabe wartet auf mögliche Zuordnung zu einer Kartentransaktion',
        },
        routePending: 'Routing ausstehend ...',
        automaticallyEnterExpenseDetails: 'Concierge füllt die Details für Sie aus.',
        receiptScanning: () => ({
            one: 'Beleg wird gescannt ...',
            other: 'Belege werden gescannt …',
        }),
        scanMultipleReceipts: 'Mehrere Belege scannen',
        scanMultipleReceiptsDescription: 'Fotografiere alle deine Belege auf einmal und bestätige dann die Details selbst – oder wir erledigen das für dich.',
        receiptScanInProgress: 'Belegscan wird ausgeführt',
        receiptScanInProgressDescription: 'Beleg-Scan läuft. Später erneut prüfen oder Details jetzt eingeben.',
        removeFromReport: 'Aus Bericht entfernen',
        moveToPersonalSpace: 'Belege in deinen persönlichen Bereich verschieben',
        duplicateTransaction: (isSubmitted: boolean) =>
            !isSubmitted
                ? 'Mögliche doppelte Ausgaben erkannt. Überprüfe die Duplikate, um das Einreichen zu ermöglichen.'
                : 'Mögliche doppelte Ausgaben erkannt. Überprüfe die Duplikate, um die Genehmigung zu ermöglichen.',
        receiptIssuesFound: () => ({
            one: 'Problem gefunden',
            other: 'Gefundene Probleme',
        }),
        fieldPending: 'Ausstehend …',
        defaultRate: 'Standardrate',
        receiptMissingDetails: 'Belegangaben fehlen',
        missingAmount: 'Fehlender Betrag',
        missingMerchant: 'Händler fehlt',
        receiptStatusTitle: 'Scannen …',
        receiptStatusText: 'Nur du kannst diesen Beleg sehen, während er gescannt wird. Schau später noch einmal vorbei oder gib die Details jetzt ein.',
        receiptScanningFailed: 'Belegerkennung fehlgeschlagen. Bitte geben Sie die Details manuell ein.',
        allTransactionsPendingNextStep: 'Alle Transaktionen sind ausstehend. Sie können diesen Bericht erst einreichen, wenn sie in ein paar Tagen verbucht wurden.',
        companyInfo: 'Unternehmensinfos',
        companyInfoDescription: 'Wir benötigen noch ein paar weitere Angaben, bevor du deine erste Rechnung senden kannst.',
        yourCompanyName: 'Ihr Firmenname',
        yourCompanyWebsite: 'Website Ihres Unternehmens',
        yourCompanyWebsiteNote: 'Wenn Sie keine Website haben, können Sie stattdessen das LinkedIn- oder Social-Media-Profil Ihres Unternehmens angeben.',
        invalidDomainError: 'Du hast eine ungültige Domain eingegeben. Um fortzufahren, gib bitte eine gültige Domain ein.',
        publicDomainError: 'Sie haben eine öffentliche Domain eingegeben. Um fortzufahren, geben Sie bitte eine private Domain ein.',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} Ausgabe`,
                other: (count: number) => `${formattedCount ?? count} Ausgaben`,
            };
        },
        deleteExpense: () => ({
            one: 'Ausgabe löschen',
            other: 'Ausgaben löschen',
        }),
        deleteConfirmation: () => ({
            one: 'Sind Sie sicher, dass Sie diese Ausgabe löschen möchten?',
            other: 'Möchten Sie diese Ausgaben wirklich löschen?',
        }),
        deleteReport: () => ({
            one: 'Bericht löschen',
            other: 'Berichte löschen',
        }),
        deleteReportConfirmation: () => ({
            one: 'Möchten Sie diesen Bericht wirklich löschen?',
            other: 'Möchten Sie diese Berichte wirklich löschen?',
        }),
        deleteExpenseReportConfirmation: 'Möchten Sie diesen Bericht wirklich löschen? Alle Ausgaben in diesem Bericht werden als nicht gemeldet markiert.',
        deleteAllSelectedExpensesConfirmation: 'Möchten Sie wirklich alle ausgewählten Ausgaben löschen, einschließlich der noch nicht geladenen?',
        deleteAllSelectedExpensesSomePendingConfirmation:
            'Möchten Sie wirklich alle ausgewählten Ausgaben löschen, einschließlich der noch nicht geladenen? Einige davon sind ausstehend und wir importieren sie möglicherweise erneut, sobald sie verbucht werden.',
        deleteAllSelectedReportsConfirmation: 'Möchten Sie wirklich alle ausgewählten Berichte löschen, einschließlich der noch nicht geladenen?',
        settledExpensify: 'Bezahlt',
        paidStatusMarkedAsPaid: 'Als bezahlt markiert',
        paidStatusWithdrawing: 'Abhebung läuft',
        paidStatusConfirmed: 'Bestätigt',
        done: 'Fertig',
        settledElsewhere: 'Anderswo bezahlt',
        individual: 'Einzelperson',
        business: 'Business',
        settlePersonal: (formattedAmount?: string) => (formattedAmount ? `${formattedAmount} als Privatperson bezahlen` : `Mit Privatkonto bezahlen`),
        settleWallet: (formattedAmount?: string) => (formattedAmount ? `${formattedAmount} mit Wallet bezahlen` : `Mit Wallet bezahlen`),
        settlePayment: (formattedAmount: string) => `${formattedAmount} bezahlen`,
        settleBusiness: (formattedAmount?: string) => (formattedAmount ? `${formattedAmount} als Unternehmen bezahlen` : `Mit Geschäftskonto bezahlen`),
        payElsewhere: (formattedAmount?: string) => (formattedAmount ? `${formattedAmount} als bezahlt markieren` : `Als bezahlt markieren`),
        confirmPaymentReceivedModalTitle: 'Zahlungseingang bestätigen',
        receivedPayment: 'Zahlung erhalten',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}Zahlung erhalten`,
        receivedPaymentConfirmation: 'Bitte fahren Sie nur fort, wenn Sie die Zahlung bereits außerhalb von Expensify erhalten haben.',
        confirmReceivedPayment: 'Ja, ich habe die Zahlung erhalten.',
        settleInvoicePersonal: (amount?: string, last4Digits?: string) => (amount ? `${amount} mit persönlichem Konto ${last4Digits} bezahlt` : `Mit Privatkonto bezahlt`),
        settleInvoiceBusiness: (amount?: string, last4Digits?: string) => (amount ? `${amount} mit Geschäftskonto ${last4Digits} bezahlt` : `Mit Geschäftskonto bezahlt`),
        payWithPolicy: (policyName: string, formattedAmount?: string) => (formattedAmount ? `Bezahle ${formattedAmount} über ${policyName}` : `Bezahlen über ${policyName}`),
        bankPaySkippedReportsDescription:
            'Diese Berichte wurden nicht über das Bankkonto bezahlt, da sie entweder nicht erstattungsfähig sind oder einen Gesamtbetrag von null oder weniger haben. Sie können sie bei Bedarf manuell als bezahlt markieren.',
        bankPayAllReportsSkippedDescription:
            'Die ausgewählten Berichte sind nicht erstattungsfähig oder haben einen Gesamtbetrag von null oder weniger. Sie können diese Berichte bei Bedarf manuell als bezahlt markieren.',
        bankPayReportSkippedDescription:
            'Dieser Bericht ist nicht erstattungsfähig oder hat einen Gesamtbetrag von null oder weniger. Sie können ihn bei Bedarf manuell als bezahlt markieren.',
        businessBankAccount: (amount?: string, last4Digits?: string) => (amount ? `${amount} mit Bankkonto ${last4Digits} bezahlt` : `bezahlt mit Bankkonto ${last4Digits}`),
        automaticallyPaidWithBusinessBankAccount: (amount?: string, last4Digits?: string) =>
            `${amount ? `${amount} ` : ''} mit Bankkonto ${last4Digits} über <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">Workspace-Regeln</a> bezahlt`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}: {paymentMessage: string; expectedDateMessage: string}) => `${paymentMessage}. ${expectedDateMessage}`,
        invoicePersonalBank: (lastFour: string) => `Persönliches Konto • ${lastFour}`,
        invoiceBusinessBank: (lastFour: string) => `Geschäftskonto • ${lastFour}`,
        nextStep: 'Nächste Schritte',
        finished: 'Fertig',
        flip: 'Flip',
        sendInvoice: (amount: string) => `${amount}-Rechnung senden`,
        expenseAmount: (formattedAmount: string, comment?: string) => `${formattedAmount}${comment ? `für ${comment}` : ''}`,
        submitted: (memo?: string) => `eingereicht${memo ? `, mit dem Vermerk ${memo}` : ''}`,
        markedAsDone: (memo) => `als erledigt markiert${memo ? `, mit dem Vermerk ${memo}` : ''}`,
        automaticallySubmitted: `eingereicht über <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">Einreichungen verzögern</a>`,
        queuedToSubmitViaDEW: 'zur Einreichung über benutzerdefinierten Genehmigungsworkflow eingereiht',
        queuedToApproveViaDEW: 'Zur Genehmigung über benutzerdefinierten Genehmigungsworkflow eingereiht',
        trackedAmount: (formattedAmount: string, comment?: string) => `Verfolgen ${formattedAmount}${comment ? `für ${comment}` : ''}`,
        splitAmount: (amount: string) => `${amount} aufteilen`,
        didSplitAmount: (formattedAmount: string, comment?: string) => `aufteilen ${formattedAmount}${comment ? `für ${comment}` : ''}`,
        yourSplit: (amount: string) => `Dein Anteil ${amount}`,
        payerOwesAmount: (amount: number | string, payer: string, comment?: string) => `${payer} schuldet ${amount}${comment ? `für ${comment}` : ''}`,
        payerOwes: (payer: string) => `${payer} schuldet:`,
        payerPaidAmount: (amount: number | string, payer?: string) => `${payer ? `${payer} ` : ''}hat ${amount} bezahlt`,
        payerPaid: (payer: string) => `${payer} hat bezahlt:`,
        payerSpentAmount: (amount: number | string, payer?: string) => `${payer} hat ${amount} ausgegeben`,
        payerSpent: (payer: string) => `${payer} hat ausgegeben:`,
        managerApproved: (manager: string) => `${manager} hat genehmigt:`,
        managerApprovedAmount: (manager: string, amount: number | string) => `${manager} hat ${amount} genehmigt`,
        payerSettled: (amount: number | string) => `${amount} bezahlt`,
        automaticallyApproved: `über Genehmigung durch <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">Workspace-Regeln</a>`,
        approvedAmount: (amount: number | string) => `${amount} genehmigt`,
        approvedMessage: `genehmigt`,
        unapproved: `nicht genehmigt`,
        automaticallyForwarded: `über Genehmigung durch <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">Workspace-Regeln</a>`,
        forwarded: (memo?: string) => `genehmigt${memo ? `, mit dem Vermerk ${memo}` : ''}`,
        rejectedThisReport: 'abgelehnt',
        waitingOnBankAccount: (submitterDisplayName: string) => `hat die Zahlung gestartet, wartet aber darauf, dass ${submitterDisplayName} ein persönliches Bankkonto hinzufügt.`,
        waitingOnVendorBankAccount: (vendorDisplayName: string) => `hat die Zahlung gestartet, wartet aber darauf, dass ${vendorDisplayName} ein Bankkonto hinzufügt.`,
        adminCanceledRequest: 'hat die Zahlung storniert',
        canceledRequest: (amount: string, submitterDisplayName: string) =>
            `${amount} Zahlung storniert, weil ${submitterDisplayName} ihr Expensify Wallet nicht innerhalb von 30 Tagen aktiviert hat`,
        settledAfterAddedBankAccount: (submitterDisplayName: string, amount: string) =>
            `${submitterDisplayName} hat ein Bankkonto hinzugefügt. Die Zahlung über ${amount} wurde vorgenommen.`,
        paidElsewhere: (payer?: string, comment?: string) => `${payer ? `${payer} ` : ''}als bezahlt markiert${comment ? `und sagt „${comment}“` : ''}`,
        paidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}mit Wallet bezahlt`,
        automaticallyPaidWithExpensify: (payer?: string) =>
            `${payer ? `${payer} ` : ''}mit Expensify über <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">Workspace-Regeln</a> bezahlt`,
        reimbursedThisReport: 'diesen Bericht erstattet',
        paidThisBill: 'diese Rechnung bezahlt',
        reimbursedOnBehalfOf: (actor: string) => `im Namen von ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `vom Bankkonto mit der Endung ${debitBankAccount}`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `zahlte ${amount} von Konto ${debitBankAccount} an Konto ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) =>
            `${submitter} hat ein Bankkonto hinzugefügt und den Bericht aus der Warteschleife genommen. Die Erstattung wurde eingeleitet`,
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
                ? `. Das Geld ist auf dem Weg zu Ihrem ${creditBankAccount ? `Bankkonto mit der Endung ${creditBankAccount}` : 'Konto'}. Die Erstattung wird voraussichtlich bis zum ${expectedDate} abgeschlossen.`
                : `. Das Geld ist auf dem Weg zum Bankkonto von ${submitterLogin}${creditBankAccount ? ` mit der Endung ${creditBankAccount}` : ''}. Die Erstattung wird voraussichtlich am ${expectedDate} abgeschlossen.`,
        reimbursedWithCheck: ' per Scheck.',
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
            const paymentMethod = isCard ? 'Karte' : 'Bankkonto';
            return isCurrentUser
                ? `. Das Geld ist auf dem Weg zu Ihrem ${creditBankAccount ? `Bankkonto mit der Endung ${creditBankAccount}` : 'Konto'} (bezahlt über ${paymentMethod}). Dies dauert in der Regel 4–5 Werktage.`
                : `. Das Geld ist auf dem Weg zum Bankkonto von ${submitterLogin}${creditBankAccount ? ` mit der Endung ${creditBankAccount}` : ''} (bezahlt über ${paymentMethod}). Dies dauert in der Regel 4–5 Werktage.`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            ` mit Direkteinzahlung (ACH)${creditBankAccount ? ` auf das Bankkonto mit der Endziffer ${creditBankAccount}.` : '. '}${expectedDate ? `Die Rückerstattung wird voraussichtlich bis zum ${expectedDate} abgeschlossen sein.` : 'Dies dauert in der Regel 4–5 Werktage.'}`,
        noReimbursableExpenses: 'Dieser Bericht enthält einen ungültigen Betrag',
        pendingConversionMessage: 'Die Gesamtsumme wird aktualisiert, sobald du wieder online bist',
        changedTheExpense: 'hat die Ausgabe geändert',
        addedReceipt: 'hat einen Beleg hinzugefügt',
        removedReceipt: 'hat einen Beleg entfernt',
        setTheRequest: (valueName: string, newValueToDisplay: string) => `den Wert ${valueName} auf ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, newAmountToDisplay: string) =>
            `lege ${translatedChangedField} auf ${newMerchant} fest, wodurch der Betrag auf ${newAmountToDisplay} gesetzt wurde`,
        removedTheRequest: (valueName: string, oldValueToDisplay: string) => `der/die/das ${valueName} (zuvor ${oldValueToDisplay})`,
        updatedTheRequest: (valueName: string, newValueToDisplay: string, oldValueToDisplay: string) => `die/den/das ${valueName} auf ${newValueToDisplay} (zuvor ${oldValueToDisplay})`,
        updatedTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, oldMerchant: string, newAmountToDisplay: string, oldAmountToDisplay: string) =>
            `hat ${translatedChangedField} in ${newMerchant} geändert (vorher ${oldMerchant}), wodurch der Betrag auf ${newAmountToDisplay} aktualisiert wurde (vorher ${oldAmountToDisplay})`,
        basedOnAI: 'basierend auf bisherigen Aktivitäten',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) => (rulesLink ? `basierend auf den <a href="${rulesLink}">Workspace-Regeln</a>` : 'basierend auf dem Workspace-Regelwerk'),
        threadExpenseReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} ${comment ? `für ${comment}` : 'Ausgabe'}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `Rechnungsbericht Nr. ${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} gesendet${comment ? `für ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName?: string, workspaceName?: string) => `Ausgabe von persönlichem Bereich nach ${workspaceName ?? `Chat mit ${reportName}`} verschoben`,
        movedToPersonalSpace: 'Ausgabe in persönlichen Bereich verschoben',
        error: {
            invalidCategoryLength: 'Der Kategoriename überschreitet 255 Zeichen. Bitte kürzen Sie ihn oder wählen Sie eine andere Kategorie.',
            invalidTagLength: 'Der Tagname überschreitet 255 Zeichen. Bitte kürzen Sie ihn oder wählen Sie einen anderen Tag.',
            invalidAmount: 'Bitte gib vor dem Fortfahren einen gültigen Betrag ein',
            invalidDistance: 'Bitte gib eine gültige Entfernung ein, bevor du fortfährst',
            invalidReadings: 'Bitte geben Sie sowohl Start- als auch Endstand ein, bevor Sie fortfahren',
            negativeDistanceNotAllowed: 'Endstand muss größer als Anfangsstand sein',
            distanceAmountTooLarge: 'Der Gesamtbetrag ist zu hoch. Verringere die Entfernung oder reduziere den Satz.',
            distanceAmountTooLargeReduceDistance: 'Der Gesamtbetrag ist zu hoch. Verringere die Entfernung.',
            distanceAmountTooLargeReduceRate: 'Der Gesamtbetrag ist zu hoch. Reduziere den Satz.',
            odometerReadingTooLarge: (formattedMax: string) => `Kilometerstände dürfen ${formattedMax} nicht überschreiten.`,
            invalidIntegerAmount: 'Bitte gib einen vollen Dollarbetrag ein, bevor du fortfährst',
            invalidTaxAmount: (amount: string) => `Der maximale Steuerbetrag ist ${amount}`,
            invalidSplit: 'Die Summe der Aufteilungen muss dem Gesamtbetrag entsprechen',
            invalidSplitParticipants: 'Bitte gib für mindestens zwei Teilnehmende einen Betrag größer als null ein',
            invalidSplitYourself: 'Bitte gib für deine Aufteilung einen von null verschiedenen Betrag ein',
            noParticipantSelected: 'Bitte wählen Sie eine:n Teilnehmende:n aus',
            other: 'Unerwarteter Fehler. Bitte versuchen Sie es später erneut.',
            payFailedExpenseDeleted: 'Die Zahlung ist fehlgeschlagen, weil die Spesenabrechnung gelöscht wurde.',
            genericCreateFailureMessage: 'Unerwarteter Fehler beim Einreichen dieser Ausgabe. Bitte versuche es später noch einmal.',
            genericCreateInvoiceFailureMessage: 'Unerwarteter Fehler beim Senden dieser Rechnung. Bitte versuche es später noch einmal.',
            genericHoldExpenseFailureMessage: 'Unerwarteter Fehler beim Zurückhalten dieser Ausgabe. Bitte versuche es später erneut.',
            genericUnholdExpenseFailureMessage: 'Unerwarteter Fehler beim Aufheben der Sperre für diese Ausgabe. Bitte versuche es später noch einmal.',
            receiptDeleteFailureError: 'Unerwarteter Fehler beim Löschen dieses Belegs. Bitte versuche es später noch einmal.',
            receiptFailureMessage:
                '<rbr>Beim Hochladen deiner Quittung ist ein Fehler aufgetreten. Bitte <a href="download">speichere die Quittung</a> und <a href="retry">versuche es später erneut</a>.</rbr>',
            receiptFailureMessageShort: 'Beim Hochladen Ihres Belegs ist ein Fehler aufgetreten.',
            receiptUploadFailedMessage: 'Upload fehlgeschlagen. Versuchen Sie es erneut oder speichern Sie es für später.',
            saveReceipt: 'Beleg speichern',
            genericDeleteFailureMessage: 'Unerwarteter Fehler beim Löschen dieses Belegs. Bitte versuche es später erneut.',
            genericEditFailureMessage: 'Unerwarteter Fehler beim Bearbeiten dieser Ausgabe. Bitte versuche es später noch einmal.',
            descriptionTooLong: 'Diese Beschreibung ist zu lang. Kürze sie oder entferne einen Teil der Formatierung.',
            genericSplitFailureMessage: 'Unerwarteter Fehler beim Aufteilen dieser Ausgabe. Bitte versuche es später noch einmal.',
            genericSmartscanFailureMessage: 'Der Transaktion fehlen Felder',
            duplicateWaypointsErrorMessage: 'Bitte entferne doppelte Wegpunkte',
            atLeastTwoDifferentWaypoints: 'Bitte gib mindestens zwei verschiedene Adressen ein',
            splitExpenseMultipleParticipantsErrorMessage: 'Eine Ausgabe kann nicht zwischen einem Workspace und anderen Mitgliedern aufgeteilt werden. Bitte aktualisiere deine Auswahl.',
            invalidMerchant: 'Bitte gib einen gültigen Händler ein',
            atLeastOneAttendee: 'Mindestens eine teilnehmende Person muss ausgewählt werden',
            invalidQuantity: 'Bitte gib eine gültige Menge ein',
            quantityGreaterThanZero: 'Die Menge muss größer als null sein',
            invalidSubrateLength: 'Es muss mindestens einen Untertarif geben',
            invalidRate: 'Satz nicht gültig für diesen Workspace. Bitte wähle einen verfügbaren Satz aus dem Workspace aus.',
            endDateBeforeStartDate: 'Das Enddatum darf nicht vor dem Startdatum liegen',
            endDateSameAsStartDate: 'Das Enddatum darf nicht mit dem Startdatum übereinstimmen',
            manySplitsProvided: `Die maximale Anzahl zulässiger Aufteilungen beträgt ${CONST.IOU.SPLITS_LIMIT}.`,
            dateRangeExceedsMaxDays: `Der Datumsbereich darf ${CONST.IOU.SPLITS_LIMIT} Tage nicht überschreiten.`,
            unableToSubmitReport: 'Bericht kann nicht eingereicht werden',
            unableToMarkAsDone: 'Kann nicht als erledigt markiert werden',
            allTransactionsPendingDescription: 'Sie können diesen Bericht nicht einreichen, weil alle Transaktionen ausstehen. Es kann einige Tage dauern, bis sie gebucht werden.',
            allTransactionsPendingMarkAsDoneDescription:
                'Sie können diesen Bericht nicht als erledigt markieren, weil alle Transaktionen ausstehen. Es kann einige Tage dauern, bis sie gebucht werden.',
            allExpensesOnHoldDescription: 'Sie können diesen Bericht nicht einreichen, da alle Ausgaben angehalten wurden. Entfernen Sie die Sperre, um ihn einzureichen.',
            allExpensesOnHoldMarkAsDoneDescription: 'Sie können diesen Bericht nicht als erledigt markieren, da alle Ausgaben angehalten wurden. Entfernen Sie die Sperre, um fortzufahren.',
            reportsNotSubmittedTitle: 'Berichte einreichen',
            reportsNotMarkedAsDoneTitle: 'Berichte als erledigt markieren',
            reportsNotSubmittedDescription:
                'Diese Berichte konnten nicht eingereicht werden. Stellen Sie sicher, dass Ausgaben nicht zurückgehalten oder ausstehend sind, und versuchen Sie es dann erneut.',
            reportsNotMarkedAsDoneDescription:
                'Diese Berichte konnten nicht als erledigt markiert werden. Prüfen Sie, dass Ausgaben nicht zurückgehalten oder ausstehend sind, und versuchen Sie es dann erneut.',
            stitchOdometerImagesFailed: 'Kilometerzählerbilder konnten nicht zusammengeführt werden. Bitte versuchen Sie es später noch einmal.',
            failedToSaveOdometerDraft: 'Dein Kilometerzähler-Entwurf konnte nicht gespeichert werden. Bitte versuche es erneut.',
            receiptUploadFailedSaveOnlyMessage: 'Upload fehlgeschlagen. Speichern Sie Ihre Quittung, um sie zu behalten.',
        },
        dismissReceiptError: 'Fehler ausblenden',
        dismissReceiptErrorConfirmation: 'Achtung! Wenn du diesen Fehler schließt, wird deine hochgeladene Quittung vollständig entfernt. Bist du sicher?',
        waitingOnEnabledWallet: (submitterDisplayName: string) => `hat mit dem Ausgleich begonnen. Die Zahlung ist ausgesetzt, bis ${submitterDisplayName} das Wallet aktiviert.`,
        enableWallet: 'Wallet aktivieren',
        hold: 'Warteschleife',
        sendToSomeone: 'An jemanden senden',
        submitToEmployer: 'An meinen Arbeitgeber senden',
        unhold: 'Zurückhalten aufheben',
        holdExpense: () => ({
            one: 'Ausgabe zurückhalten',
            other: 'Ausgaben anhalten',
        }),
        unholdExpense: 'Ausgabe freigeben',
        heldExpense: 'hat diese Ausgabe zurückgehalten',
        unheldExpense: 'Zurückgehaltene Ausgabe freigegeben',
        moveUnreportedExpense: 'Nicht gemeldete Ausgabe verschieben',
        addExistingExpense: 'Vorhandene Ausgabe hinzufügen',
        selectExistingExpense: 'Wähle mindestens eine Ausgabe aus, um sie dem Bericht hinzuzufügen.',
        emptyStateExistingExpenseTitle: 'Keine vorhandenen Ausgaben',
        emptyStateExistingExpenseSubtitle: 'Es scheint, dass du keine vorhandenen Ausgaben hast. Erstelle unten eine neue.',
        addExistingExpenseConfirm: 'Zu Bericht hinzufügen',
        newReport: 'Neuer Bericht',
        explainHold: () => ({
            one: 'Erkläre, warum du diese Ausgabe zurückhältst.',
            other: 'Erklären Sie, warum Sie diese Ausgaben zurückhalten.',
        }),
        explainHoldApprover: () => ({
            one: 'Erkläre, was du vor der Genehmigung dieser Ausgabe benötigst.',
            other: 'Erkläre, was du vor der Genehmigung dieser Ausgaben benötigst.',
        }),
        retracted: 'zurückgezogen',
        retract: 'Zurückziehen',
        reopened: 'wiedereröffnet',
        reopenReport: 'Bericht wieder öffnen',
        reopenExportedReportConfirmation: ({connectionName}: {connectionName: string}) =>
            `Dieser Bericht wurde bereits nach ${connectionName} exportiert. Änderungen können zu Datenabweichungen führen. Bist du sicher, dass du diesen Bericht wieder öffnen möchtest?`,
        reason: 'Grund',
        holdReasonRequired: 'Beim Zurückhalten ist ein Grund erforderlich.',
        expenseWasPutOnHold: 'Spesen wurden zurückgehalten',
        expenseOnHold: 'Diese Ausgabe wurde zurückgestellt. Bitte lies die Kommentare, um die nächsten Schritte zu erfahren.',
        expensesOnHold: 'Alle Ausgaben wurden angehalten. Bitte prüfen Sie die Kommentare für die nächsten Schritte.',
        expenseDuplicate: 'Diese Ausgabe hat ähnliche Details wie eine andere. Bitte überprüfe die Duplikate, um fortzufahren.',
        someDuplicatesArePaid: 'Einige dieser Duplikate wurden bereits genehmigt oder bezahlt.',
        someDuplicatesAreUnavailable: 'Einige dieser Duplikate konnten nicht geladen werden, daher kannst du nur alle behalten.',
        reviewDuplicates: 'Duplikate prüfen',
        keepAll: 'Alle behalten',
        keepSelected: 'Auswahl behalten',
        noDuplicatesTitle: 'Alles erledigt!',
        noDuplicatesDescription: 'Es gibt hier keine doppelten Transaktionen zur Überprüfung.',
        confirmApprove: 'Genehmigungsbetrag bestätigen',
        confirmApprovalWithHeldAmount: 'Der Bericht enthält zurückgestellte Ausgaben. Nur konforme Ausgaben genehmigen oder den gesamten Bericht genehmigen?',
        confirmApprovalAllHoldAmount: 'Alle Ausgaben sind zurückgestellt. Trotzdem genehmigen?',
        confirmPay: 'Zahlungsbetrag bestätigen',
        wisePaymentSummary: {
            confirmPayment: 'Zahlung bestätigen',
            employeeWillReceive: 'Mitarbeiter erhält',
            companyWillPay: 'Unternehmen zahlt',
            totalFees: 'Gesamtgebühren',
            fxRate: 'Wechselkurs',
            paymentDetails: 'Zahlungsdetails',
            employeeReceived: 'Mitarbeiter erhielt',
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>Der Empfänger erhält möglicherweise weniger aufgrund von Gebühren seiner Bank und ausländischen Steuern. Mit Klick auf ${buttonText} akzeptiere ich die <a href="${CONST.WISE.TERMS_URL}">Nutzungsbedingungen</a> und die <a href="${CONST.WISE.PRIVACY_URL}">Datenschutzrichtlinie</a> von Wise.</muted-text-micro>`,
            payAll: 'Alle bezahlen',
            fxRateExpiredTitle: 'Wechselkurs abgelaufen',
            fxRatesExpiredTitle: 'Wechselkurse abgelaufen',
            fxRateExpiredPrompt: 'Prüfe den aktuellen Kurs, bevor du bezahlst.',
            fxRatesExpiredPrompt: 'Prüfe die aktuellen Kurse, bevor du bezahlst.',
            getLatestRate: 'Aktuellen Kurs abrufen',
            getLatestRates: 'Aktuelle Kurse abrufen',
            reportCount: ({count}: {count: number}) => ({
                one: '1 Bericht',
                other: `${count} Berichte`,
            }),
            amountAboveWiseMaximum: ({limit}: {limit: string}) =>
                `Das meiste, was Sie über Wise bezahlen können, ist ${limit}. Bezahlen Sie auf einem anderen Weg und markieren Sie den Bericht als bezahlt.`,
            amountBelowWiseMinimum: ({limit}: {limit: string}) =>
                `Der Mindestbetrag, den Sie über Wise bezahlen können, beträgt ${limit}. Bezahlen Sie auf eine andere Weise und markieren Sie den Bericht als bezahlt.`,
            amountTooSmallForWise: 'Dieser Betrag ist zu gering, um über Wise bezahlt zu werden. Bezahlen Sie auf einem anderen Weg und markieren Sie den Bericht als bezahlt.',
            paymentUnavailable: ({currency}: {currency: string}) =>
                `Wir konnten diese Zahlung nicht einrichten. Unser Zahlungspartner kann derzeit kein Geld auf ein ${currency}-Bankkonto senden und wurde darüber informiert. Um jetzt zu bezahlen, wählen Sie eine andere Zahlungsmethode und markieren Sie den Bericht als bezahlt.`,
            downloadReceipt: 'Beleg herunterladen',
            paymentServicesProvidedByWise: 'Zahlungsdienste bereitgestellt von Wise',
            companyPaid: 'Vom Unternehmen bezahlt',
            vet: 'VET (effektiver Kurs)',
            floatingRateNote: ({currency}: {currency: string}) =>
                `Der Wechselkurs für ${currency} ist nicht garantiert, daher ist der Betrag, den die/der Mitarbeitende erhält, nur ein Schätzwert.`,
            amountAboveRecipientMaximum: ({limit}: {limit: string}) => `Der Höchstbetrag, den Sie an diesen Empfänger senden können, beträgt ${limit}.`,
            amountAboveReportLimit: ({limit}: {limit: string}) =>
                `Das Erstattungslimit für einen einzelnen Bericht beträgt ${limit}. Teilen Sie den Bericht in kleinere Berichte auf, um ihn zu bezahlen.`,
        },
        confirmPayAmount: 'Bezahle, was nicht zurückgestellt ist, oder bezahle den gesamten Bericht.',
        confirmPayAllHoldAmount: () => ({
            one: 'Diese Ausgabe ist angehalten. Möchtest du trotzdem bezahlen?',
            other: 'Diese Ausgaben sind angehalten. Möchtest du sie trotzdem bezahlen?',
        }),
        payOnly: 'Nur zahlen',
        approveOnly: 'Nur genehmigen',
        holdEducationalTitle: 'Soll diese Ausgabe zurückgestellt werden?',
        whatIsHoldExplain: 'Hold ist wie ein „Pause“-Knopf für eine Ausgabe, bis du bereit bist, sie einzureichen.',
        whatIsHoldExplainDM: 'Hold ist wie ein „Pause“-Knopf für eine Ausgabe, bis du bereit bist, sie zu senden.',
        holdIsLeftBehind: 'Zurückgehaltene Ausgaben werden ausgelassen, selbst wenn du einen gesamten Bericht einreichst.',
        holdIsLeftBehindDM: 'Zurückgehaltene Ausgaben werden erst gesendet, wenn du die Zurückstellung aufhebst.',
        unholdWhenReady: 'Gib Ausgaben wieder frei, wenn du bereit bist, sie einzureichen.',
        unholdWhenReadyDM: 'Hebe die Zurückstellung auf, wenn du bereit bist, die Ausgaben zu senden.',
        changePolicyEducational: {
            title: 'Du hast diesen Bericht verschoben!',
            description: 'Überprüfe diese Punkte sorgfältig, da sie sich beim Verschieben von Berichten in einen neuen Workspace häufig ändern.',
            reCategorize: '<strong>Kategorisiere alle Ausgaben neu</strong>, um die Regeln des Arbeitsbereichs einzuhalten.',
            workflows: 'Für diesen Bericht gilt jetzt möglicherweise ein anderer <strong>Genehmigungs-Workflow.</strong>',
        },
        changeWorkspace: 'Arbeitsbereich wechseln',
        set: 'festlegen',
        changed: 'geändert',
        removed: 'entfernt',
        transactionPending: 'Transaktion ausstehend.',
        transactionPendingDescription: 'Transaktion ausstehend. Es kann einige Tage dauern, bis sie verbucht wird.',
        chooseARate: 'Wähle einen Rückerstattungssatz pro Meile oder Kilometer für den Workspace aus',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} bis ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `Gültig ab ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `Gültig bis ${endDate}`,
        unapprove: 'Genehmigung aufheben',
        unapproveReport: 'Bericht ablehnen',
        headsUp: 'Achtung!',
        unapproveWithIntegrationWarning: (accountingIntegration: string) =>
            `Dieser Bericht wurde bereits nach ${accountingIntegration} exportiert. Änderungen können zu Datenabweichungen führen. Möchtest du die Freigabe dieses Berichts wirklich aufheben?`,
        reimbursable: 'erstattungsfähig',
        nonReimbursable: 'nicht erstattungsfähig',
        bookingPending: 'Diese Buchung ist ausstehend',
        bookingPendingDescription: 'Diese Buchung ist ausstehend, weil sie noch nicht bezahlt wurde.',
        bookingArchived: 'Diese Buchung ist archiviert',
        bookingArchivedDescription: 'Diese Buchung ist archiviert, weil das Reisedatum verstrichen ist. Füge bei Bedarf eine Ausgabe für den endgültigen Betrag hinzu.',
        attendees: 'Teilnehmende',
        totalPerAttendee: 'Pro Teilnehmendem',
        whoIsYourAccountant: 'Wer ist Ihre Steuerberaterin bzw. Ihr Steuerberater?',
        paymentComplete: 'Zahlung abgeschlossen',
        time: 'Zeit',
        startDate: 'Startdatum',
        endDate: 'Enddatum',
        startTime: 'Startzeit',
        endTime: 'Endzeit',
        deleteSubrate: 'Untertarif löschen',
        deleteSubrateConfirmation: 'Möchtest du diesen Untertarif wirklich löschen?',
        quantity: 'Menge',
        subrateSelection: 'Wähle einen Untertarif aus und gib eine Menge ein.',
        qty: 'Menge',
        firstDayText: () => ({
            one: `Erster Tag: 1 Stunde`,
            other: (count: number) => `Erster Tag: ${count.toFixed(2)} Stunden`,
        }),
        lastDayText: () => ({
            one: `Letzter Tag: 1 Stunde`,
            other: (count: number) => `Letzter Tag: ${count.toFixed(2)} Stunden`,
        }),
        tripLengthText: () => ({
            one: `Reise: 1 ganzer Tag`,
            other: (count: number) => `Reise: ${count} volle Tage`,
        }),
        dates: 'Daten',
        rates: 'Sätze',
        submitsTo: (name: string) => `Reicht bei ${name} ein`,
        reject: {
            educationalTitle: 'Solltest du zurückhalten oder ablehnen?',
            educationalText: 'Wenn du noch nicht bereit bist, eine Ausgabe zu genehmigen oder zu bezahlen, kannst du sie zurückstellen oder ablehnen.',
            holdExpenseTitle: 'Belege zurückstellen, um vor der Genehmigung oder Zahlung weitere Details anzufordern.',
            approveExpenseTitle: 'Genehmige andere Ausgaben, während zurückgehaltene Ausgaben dir weiterhin zugewiesen bleiben.',
            heldExpenseLeftBehindTitle: 'Zurückgehaltene Ausgaben werden ausgelassen, wenn du einen gesamten Bericht genehmigst.',
            rejectExpenseTitle: 'Lehne eine Ausgabe ab, die du nicht genehmigen oder bezahlen möchtest.',
            reasonPageTitle: 'Ausgabe ablehnen',
            reasonPageDescription: 'Erkläre, warum du diese Ausgabe nicht genehmigen wirst.',
            rejectReason: 'Ablehnungsgrund',
            markAsResolved: 'Als gelöst markieren',
            rejectedStatus: 'Diese Ausgabe wurde abgelehnt. Wir warten darauf, dass du die Probleme behebst und als gelöst markierst, um das Einreichen zu ermöglichen.',
            reportActions: {
                rejectedExpense: 'hat diese Ausgabe abgelehnt',
                markedAsResolved: 'hat den Ablehnungsgrund als gelöst markiert',
            },
        },
        rejectReport: {
            title: 'Bericht ablehnen',
            description: 'Erläutern Sie, warum Sie diesen Bericht nicht genehmigen werden:',
            rejectReason: 'Ablehnungsgrund',
            selectTarget: 'Wählen Sie das Mitglied aus, an das dieser Bericht zur Überprüfung zurückgewiesen werden soll:',
            lastApprover: 'Letzte*r Genehmigende*r',
            submitter: 'Einreicher',
            rejectedReportMessage: 'Dieser Bericht wurde abgelehnt.',
            rejectedNextStep: 'Dieser Bericht wurde abgelehnt. Wir warten darauf, dass Sie die Probleme beheben und ihn manuell erneut einreichen.',
            selectMemberError: 'Wählen Sie ein Mitglied aus, an das dieser Bericht zurückgewiesen werden soll.',
            couldNotReject: 'Der Bericht konnte nicht abgelehnt werden. Bitte versuchen Sie es erneut.',
            couldNotRejectExpense: 'Die Ausgabe konnte nicht abgelehnt werden, da sie möglicherweise bereits verschoben oder abgelehnt wurde.',
        },
        moveExpenses: 'Zum Bericht verschieben',
        autoReport: 'Automatischer Bericht',
        autoReportDescription: 'Im Namen des Mitarbeiters zu Berichtsentwürfen hinzufügen',
        moveExpensesMaxTransactionsError: `Berichte sind auf ${CONST.REPORT.MAX_TRANSACTIONS} Ausgaben begrenzt. Bitte verschiebe einige in einen anderen Bericht.`,
        moveExpensesError: 'Sie können Pauschalspesen nicht in Berichte anderer Arbeitsbereiche verschieben, da die Pauschalsätze je nach Arbeitsbereich unterschiedlich sein können.',
        submitReportTo: {
            sendExpense: 'Bei jeder Person einreichen',
            sendExpenseSubtitle: 'Laden Sie jede beliebige Person zu Expensify ein, indem Sie ihre E-Mail-Adresse oder Telefonnummer verwenden.',
            selectRecipientError: 'Wählen Sie einen Empfänger aus oder geben Sie einen ein, um fortzufahren.',
        },
        changeApprover: {
            title: 'Genehmigende Person ändern',
            header: (workflowSettingLink: string) =>
                `Wähle eine Option, um die approvierende Person für diesen Bericht zu ändern. (Aktualisiere deine <a href="${workflowSettingLink}">Workspace-Einstellungen</a>, um dies dauerhaft für alle Berichte zu ändern.)`,
            changedApproverMessage: (managerID: number) => `Genehmigenden in <mention-user accountID="${managerID}"/> geändert`,
            changedFinalApproverMessage: (managerID: number) => `Endgültigen Genehmigenden in <mention-user accountID="${managerID}"/> geändert`,
            reassignedApproverMessage: (managerID: number) => `hat den Genehmigenden über eine Workflow-Aktualisierung neu zu <mention-user accountID="${managerID}"/> zugewiesen`,
            reassignedApprovalMessage: (newApproverID: number, previousApproverID?: number) =>
                previousApproverID
                    ? `Genehmigenden in <mention-user accountID="${newApproverID}"/> geändert, <mention-user accountID="${previousApproverID}"/> übersprungen`
                    : `Genehmigenden in <mention-user accountID="${newApproverID}"/> geändert`,
            actions: {
                addApprover: 'Genehmiger hinzufügen',
                addApproverSubtitle: 'Füge dem bestehenden Workflow eine weitere genehmigende Person hinzu.',
                bypassApprovers: 'Genehmigende umgehen',
                bypassApproversSubtitle: 'Sich selbst als finale:n Genehmiger:in zuweisen und alle verbleibenden Genehmiger:innen überspringen.',
                reassignApprover: 'Genehmiger neu zuweisen',
                reassignApproverSubtitle: 'Überspringe die aktuelle genehmigende Person und weise eine neue zu.',
                reassignApproverPageHeader: 'Wähle eine ersetzende genehmigende Person aus und folge dann dem restlichen Genehmigungs-Workflow.',
            },
            addApprover: {
                subtitle: 'Wählen Sie eine zusätzliche genehmigende Person für diesen Bericht, bevor wir ihn durch den restlichen Genehmigungsworkflow leiten.',
                bulkSubtitle: 'Wähle eine zusätzliche genehmigende Person für diese Berichte aus, bevor wir sie durch den restlichen Genehmigungs-Workflow leiten.',
            },
            bulkSubtitle: 'Wählen Sie eine Option, um den Genehmiger für diese Berichte zu ändern.',
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `Dieser Bericht wurde an <mention-user>@${originalManager}</mention-user> statt an Sie (deren Urlaubsvertretung) gesendet, weil Sie kein Mitglied der Richtlinie dieses Berichts sind`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `Dieser Bericht wurde Ihnen anstelle Ihrer Urlaubsvertretung <mention-user>@${delegate}</mention-user> gesendet, weil sie kein Mitglied der Richtlinie dieses Berichts ist.`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `Dieser Bericht wurde an <mention-user>@${originalManager}</mention-user> statt an die Urlaubsvertretung <mention-user>@${delegate}</mention-user> gesendet, weil diese Person kein Mitglied der Richtlinie dieses Berichts ist`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) =>
                `Dieser Bericht wurde zur Genehmigung an <mention-user>@${originalManager}</mention-user> gesendet, da Sie Ihre eigenen Berichte nicht genehmigen können`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `Dieser Bericht wurde Ihnen zur Genehmigung gesendet, da Ihre Vertretung im Urlaub, <mention-user>@${delegate}</mention-user>, ihre eigenen Berichte nicht genehmigen kann.`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `Dieser Bericht wurde zur Genehmigung an <mention-user>@${originalManager}</mention-user> gesendet, da deren Urlaubsvertretung, <mention-user>@${delegate}</mention-user>, eigene Berichte nicht genehmigen kann`,
        },
        chooseWorkspace: 'Wähle einen Arbeitsbereich',
        routedDueToDEW: (to: string, reason?: string) => `Bericht weitergeleitet an ${to}${reason ? ` weil ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `1 Stunde @ ${rate} / Stunde`,
                other: `${count} Stunden @ ${rate} / Stunde`,
            }),
            hrs: 'Std.',
            hours: 'Stunden',
            ratePreview: (rate: string) => `${rate} / Stunde`,
            amountTooLargeError: 'Der Gesamtbetrag ist zu hoch. Verringere die Stunden oder reduziere den Satz.',
        },
        correctRateError: 'Beheben Sie den Kursfehler und versuchen Sie es erneut.',
        AskToExplain: `. <a href="${CONST.CONCIERGE_EXPLAIN_LINK_PATH}">Erklären<sparkles-icon/></a>`,
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge hat diese Ausgabe <strong>${vendorName}</strong> zugeordnet`,
        duplicateNonDefaultWorkspacePerDiemError:
            'Sie können Per-Diem-Ausgaben nicht über mehrere Workspaces hinweg duplizieren, da sich die Sätze zwischen den Workspaces unterscheiden können.',
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? 'hat die Ausgabe als „erstattungsfähig“ markiert' : 'hat die Ausgabe als „nicht erstattungsfähig“ markiert'),
            billable: (value: boolean) => (value ? 'hat die Ausgabe als „verrechenbar“ markiert' : 'hat die Ausgabe als „nicht abrechenbar“ markiert'),
            tax: (value: string, isFirst: boolean) => (isFirst ? `Steuersatz auf „${value}“ festlegen` : `Steuersatz auf „${value}“`),
            reportName: (value: string) => `hat diese Ausgabe in den Bericht „${value}“ verschoben`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `setze ${field} auf „${value}“` : `${field} zu „${value}“`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} über <a href="${route}">Regeln für persönliche Ausgaben</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} über <a href="${route}">Workspace-Regeln</a>`,
        },
        failedToAutoSubmitViaDEW: (reason: string) => `Senden des Berichts über <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">Übermittlungen verzögern</a> fehlgeschlagen. ${reason}`,
        failedToSubmitViaDEW: (reason: string) => `Der Bericht konnte nicht übermittelt werden. ${reason}`,
        failedToAutoApproveViaDEW: (reason: string) => `Genehmigung über <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">Workspace-Regeln</a> fehlgeschlagen. ${reason}`,
        failedToApproveViaDEW: (reason: string) => `Genehmigung fehlgeschlagen. ${reason}`,
        cannotDuplicateDistanceExpense:
            'Sie können Entfernungsausgaben nicht über mehrere Arbeitsbereiche hinweg duplizieren, da sich die Sätze zwischen den Arbeitsbereichen unterscheiden können.',
        taxDisabledAlert: {
            title: 'Steuer deaktiviert',
            prompt: 'Aktivieren Sie die Steuerverfolgung im Workspace, um die Ausgabendetails zu bearbeiten oder die Steuer aus dieser Ausgabe zu löschen.',
            confirmText: 'Steuer löschen',
        },
        bulkDuplicateLimit: `Sie können bis zu ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} Ausgaben gleichzeitig duplizieren. Bitte wählen Sie weniger Ausgaben aus und versuchen Sie es erneut.`,
        deleted: 'Gelöscht',
        deletePendingExpense: 'Ausstehende Ausgabe löschen',
        deleteConfirmationPendingBYOC: 'Möchten Sie diese Ausgabe wirklich löschen? Sie ist ausstehend und wir importieren sie möglicherweise erneut, sobald sie verbucht wird.',
        deleteConfirmationSomePendingBYOC:
            'Möchten Sie diese Ausgaben wirklich löschen? Einige davon sind ausstehend und wir importieren sie möglicherweise erneut, sobald sie verbucht werden.',
        categoryDisabledAlert: {
            title: 'Kategorie deaktiviert',
            prompt: 'Aktivieren Sie Kategorien im Arbeitsbereich, um die Ausgabendetails zu bearbeiten oder die Kategorie aus dieser Ausgabe zu löschen.',
            confirmText: 'Kategorie löschen',
        },
        tagDisabledAlert: {
            title: 'Tag deaktiviert',
            prompt: 'Aktivieren Sie Tags im Workspace, um die Ausgabendetails zu bearbeiten oder den Tag aus dieser Ausgabe zu löschen.',
            confirmText: 'Tag löschen',
        },
        undeletedExpense: 'Löschvorgang für diese Ausgabe rückgängig gemacht',
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `Kilometersätze für den neuen Arbeitsbereich aktualisiert – ${policyName}`,
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} Bericht`,
                other: (count: number) => `${formattedCount ?? count} Berichte`,
            };
        },
        payViaABA: 'Per ABA bezahlen',
        missingABADepositAccount: ({name}: {name: string}) => `${name} hat kein AUD-Bankkonto. Bitte bitten Sie die Person, eines hinzuzufügen, und versuchen Sie es erneut.`,
        submittersMissingABADepositAccount: 'Eine oder mehrere einreichende Personen haben kein AUD-Bankkonto. Bitte bitten Sie sie, eines hinzuzufügen, und versuchen Sie es erneut.',
        waitForABAFile: 'Bitte warten Sie, während wir die ABA-Datei erstellen.',
        successABAFile: 'Ihre ABA-Datei wurde erstellt! Falls der Download nicht automatisch gestartet wurde, verwenden Sie die Schaltfläche unten.',
        reportsWithNothingToPayViaABA: 'Ein oder mehrere Berichte haben keinen zu zahlenden Betrag und wurden daher nicht in die ABA-Datei aufgenommen.',
        reportsLeftOutOfABAFile: 'Ein oder mehrere Berichte wurden nicht in die ABA-Datei aufgenommen. Bitte versuchen Sie es später noch einmal.',
    },
    transactionMerge: {
        listPage: {
            header: 'Ausgaben zusammenführen',
            noEligibleExpenseFound: 'Keine berechtigten Ausgaben gefunden',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>Sie haben keine Ausgaben, die mit dieser zusammengeführt werden können. <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">Erfahren Sie mehr</a> über berechtigte Ausgaben.</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}: {reportName: string}) =>
                `Wähle eine <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">berechtigte Ausgabe</a> zum Zusammenführen mit <strong>${reportName}</strong> aus.`,
        },
        receiptPage: {
            header: 'Beleg auswählen',
            pageTitle: 'Wählen Sie den Beleg aus, den Sie behalten möchten:',
        },
        detailsPage: {
            header: 'Details auswählen',
            pageTitle: 'Wählen Sie die Details aus, die Sie behalten möchten:',
            noDifferences: 'Keine Unterschiede zwischen den Transaktionen gefunden',
            pleaseSelectError: ({field}: {field: string}) => {
                const article = startsWithVowel(field) ? 'an' : 'eine';
                return `Bitte wählen Sie ${article} ${field} aus`;
            },
            pleaseSelectAttendees: 'Bitte wählen Sie Teilnehmende aus',
            selectAllDetailsError: 'Wähle alle Details aus, bevor du fortfährst.',
        },
        confirmationPage: {
            header: 'Details bestätigen',
            pageTitle: 'Bestätige die Details, die du behältst. Die Details, die du nicht behältst, werden gelöscht.',
            confirmButton: 'Ausgaben zusammenführen',
        },
    },
    share: {
        shareToExpensify: 'Zu Expensify teilen',
        messageInputLabel: 'Nachricht',
    },
    notificationPreferencesPage: {
        header: 'Benachrichtigungseinstellungen',
        label: 'Benachrichtige mich über neue Nachrichten',
        notificationPreferences: {
            always: 'Sofort',
            daily: 'Täglich',
            mute: 'Stummschalten',
            hidden: 'Ausgeblendet',
        },
    },
    loginField: {
        numberHasNotBeenValidated: 'Die Nummer wurde noch nicht verifiziert. Klicke auf die Schaltfläche, um den Bestätigungslink per SMS erneut zu senden.',
        emailHasNotBeenValidated: 'Die E‑Mail wurde noch nicht verifiziert. Klicke auf die Schaltfläche, um den Bestätigungslink per SMS erneut zu senden.',
    },
    avatarWithImagePicker: {
        uploadPhoto: 'Foto hochladen',
        removePhoto: 'Foto entfernen',
        editImage: 'Foto bearbeiten',
        viewPhoto: 'Foto ansehen',
        imageUploadFailed: 'Bildupload fehlgeschlagen',
        deleteWorkspaceError: 'Entschuldigung, beim Löschen deines Arbeitsbereichsavatars ist ein unerwartetes Problem aufgetreten',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `Das ausgewählte Bild überschreitet die maximale Uploadgröße von ${maxUploadSizeInMB} MB.`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `Bitte laden Sie ein Bild hoch, das größer als ${minHeightInPx}x${minWidthInPx} Pixel und kleiner als ${maxHeightInPx}x${maxWidthInPx} Pixel ist.`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `Das Profilbild muss einer der folgenden Typen sein: ${allowedExtensions.join(', ')}.`,
    },
    avatarPage: {
        title: 'Profilbild bearbeiten',
        upload: 'Hochladen',
        uploadPhoto: 'Foto hochladen',
        selectAvatar: 'Avatar auswählen',
        choosePresetAvatar: 'Oder wähle einen eigenen Avatar',
    },
    modal: {
        backdropLabel: 'Modal-Hintergrund',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Warten darauf, dass <strong>Sie</strong> Ausgaben hinzufügen.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Warten darauf, dass <strong>${actor}</strong> Ausgaben hinzufügt.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Warten auf eine*n Admin, um Ausgaben hinzuzufügen.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Warten auf <strong>Ihre</strong> Einreichung von Ausgaben.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Warten darauf, dass <strong>${actor}</strong> Ausgaben einreicht.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Warten auf eine:n Admin, der/die Ausgaben einreicht.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Warten darauf, dass <strong>Sie</strong> dies als erledigt markieren.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Warten darauf, dass <strong>${actor}</strong> dies als erledigt markiert.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Warten auf eine Administratorin oder einen Administrator, um dies als erledigt zu markieren.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `Keine weiteren Maßnahmen erforderlich!`,
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `Ändern Sie den Workspace des Berichts, um weitere Aktionen auszuführen.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) =>
                `In diesem Workspace können Sie nur genehmigen. Verschieben Sie diesen Bericht in einen anderen, um ihn einzureichen.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `${requiredDepositCurrency}-Bankkonto` : 'Bankkonto';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Warten darauf, dass <strong>Sie</strong> ein ${account} hinzufügen.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Warten auf <strong>${actor}</strong>, um ein ${account} hinzuzufügen.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Warten auf eine(n) Admin, um ein(e) ${account} hinzuzufügen.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `am ${eta}. eines jeden Monats` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Ihre Spesen werden automatisch eingereicht${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Warten darauf, dass <strong>die Ausgaben von ${actor}</strong> automatisch eingereicht werden${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Warten darauf, dass die Ausgaben eines Admins automatisch eingereicht werden${formattedETA}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Wartet darauf, dass <strong>Sie</strong> die Probleme beheben.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Warten auf <strong>${actor}</strong>, um die Probleme zu beheben.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Warten auf eine:n Admin, um die Probleme zu beheben.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Warten auf <strong>Ihre</strong> Freigabe der Rechnung.` : `Warten auf <strong>Ihre</strong> Freigabe von Ausgaben.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Warten auf <strong>${actor}</strong>, um die Rechnung zu genehmigen.` : `Warten auf die Genehmigung der Ausgaben durch <strong>${actor}</strong>.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Warten auf die Genehmigung der Rechnung durch eine/n Admin.` : `Warten auf die Genehmigung der Spesen durch eine Adminperson.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Warte darauf, dass <strong>Sie</strong> diesen Bericht exportieren.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Warten darauf, dass <strong>${actor}</strong> diesen Bericht exportiert.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Warten auf eine Administratorin oder einen Administrator, um diesen Bericht zu exportieren.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Warten auf <strong>Ihre</strong> Zahlung dieser Rechnung.` : `Wartet darauf, dass <strong>Sie</strong> Spesen bezahlen.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Warten auf <strong>${actor}</strong>, um diese Rechnung zu bezahlen.` : `Warten auf <strong>${actor}</strong>, um Spesen zu bezahlen.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Warten auf eine*n Admin, um diese Rechnung zu bezahlen.` : `Warten auf eine:n Admin, um Spesen zu bezahlen.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `bis ${eta}` : ` ${eta}`;
                }
                return `Warten, bis die Zahlung abgeschlossen ist${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `bis ${eta}` : ` ${eta}`;
                }
                return `Warten, bis die stornierte Zahlung vollständig verarbeitet ist${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `Zahlung ausgesetzt, warten Sie auf eine weitere Aktualisierung.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `Ups! Sie scheinen diesen Bericht bei <strong>sich selbst</strong> einzureichen. Die Genehmigung eigener Berichte ist in Ihrem Arbeitsbereich <strong>verboten</strong>. Bitte reichen Sie diesen Bericht bei einer anderen Person ein oder kontaktieren Sie Ihre Admin, um die Person zu ändern, an die Sie Berichte einreichen.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Dieser Bericht wurde abgelehnt. Wir warten auf <strong>Sie</strong>, um die Probleme zu beheben und ihn manuell erneut einzureichen.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Dieser Bericht wurde abgelehnt. Es wird darauf gewartet, dass <strong>${actor}</strong> die Probleme behebt und den Bericht manuell erneut einreicht.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Dieser Bericht wurde abgelehnt. Es wird darauf gewartet, dass ein Admin die Probleme behebt und ihn manuell erneut einreicht.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) =>
                `Wir warten darauf, dass Sie die Probleme beheben. Ihre Admins haben das Einreichen von Spesen mit Verstößen eingeschränkt.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Dieser Bericht kann nicht eingereicht werden. Bitte überprüfen Sie die Kommentare, um das Problem zu lösen.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Dieser Bericht kann nicht genehmigt werden. Bitte überprüfen Sie die Kommentare, um das Problem zu lösen.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) =>
                `Warten darauf, dass Sie wieder online kommen, um die nächsten Schritte festzulegen.`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: 'in Kürze',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: 'heute später',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: 'am Sonntag',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: 'am 1. und 16. eines jeden Monats',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: 'am letzten Werktag des Monats',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: 'am letzten Tag des Monats',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: 'am Ende deiner Reise',
        },
        scheduleEta: {
            weekly: {monday: 'am Montag', tuesday: 'am Dienstag', wednesday: 'am Mittwoch', thursday: 'am Donnerstag', friday: 'am Freitag', saturday: 'am Samstag', sunday: 'am Sonntag'},
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `am ${firstDay}. und ${secondDay}. eines jeden Monats`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `am ${firstDay}. und am letzten Tag jedes Monats`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'am letzten Montag des Monats',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'am letzten Dienstag des Monats',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'am letzten Mittwoch des Monats',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'am letzten Donnerstag des Monats',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'am letzten Freitag des Monats',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'am letzten Samstag des Monats',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'am letzten Sonntag des Monats',
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: 'Dieser Bericht wird nach der endgültigen Genehmigung exportiert.',
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: 'Erstattungsfähige Ausgaben werden exportiert, sobald dieser Bericht bezahlt ist.',
        },
    },
    profilePage: {
        profile: 'Profil',
        preferredPronouns: 'Bevorzugte Pronomen',
        selectYourPronouns: 'Wähle deine Pronomen aus',
        selfSelectYourPronoun: 'Wähle dein Pronomen selbst aus',
        emailAddress: 'E-Mail-Adresse',
        setMyTimezoneAutomatically: 'Meine Zeitzone automatisch einstellen',
        timezone: 'Zeitzone',
        invalidFileMessage: 'Ungültige Datei. Bitte versuchen Sie ein anderes Bild.',
        avatarUploadFailureMessage: 'Beim Hochladen des Avatars ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        online: 'Online',
        offline: 'Offline',
        syncing: 'Synchronisierung',
        profileAvatar: 'Profil-Avatar',
        customInstructions: 'Benutzerdefinierte Anweisungen',
        copilotIntoAccount: 'Copilot in Konto',
        seeChatHistory: 'Chatverlauf anzeigen',
        viewAgentHistory: 'Agentenverlauf anzeigen',
        publicSection: {
            title: 'Öffentlich',
            subtitle: 'Diese Angaben werden in deinem öffentlichen Profil angezeigt. Jede:r kann sie sehen.',
        },
        privateSection: {
            title: 'Privat',
            subtitle: 'Diese Angaben werden für Reisen und Zahlungen verwendet. Sie werden niemals in deinem öffentlichen Profil angezeigt.',
        },
        aiPromptSection: {
            title: 'KI-Aufforderung',
            subtitle: 'Eigene Anweisungen schreiben',
            prompt: 'Aufforderung',
            editPrompt: 'Eingabeaufforderung bearbeiten',
            promptCannotBeEmpty: 'Eingabe darf nicht leer sein',
            saved: 'Gespeichert',
        },
    },
    securityPage: {title: 'Sicherheit', subtitle: 'Schützen Sie Ihr Konto.', goToSecurity: 'Zur Sicherheitsseite zurückkehren'},
    shareCodePage: {
        title: 'Ihr Code',
        subtitle: 'Lade Mitglieder zu Expensify ein, indem du deinen persönlichen QR-Code oder Empfehlungslink teilst.',
    },
    pronounsPage: {
        pronouns: 'Pronomen',
        isShownOnProfile: 'Deine Pronomen werden in deinem Profil angezeigt.',
        placeholderText: 'Suche, um Optionen zu sehen',
    },
    contacts: {
        contactMethods: 'Kontaktmethoden',
        featureRequiresValidate: 'Für diese Funktion müssen Sie Ihr Konto verifizieren.',
        validateAccount: 'Bestätige dein Konto',
        helpText: ({email}: {email: string}) =>
            `Füge weitere Möglichkeiten hinzu, dich anzumelden und Belege an Expensify zu senden.<br/><br/>Füge eine E‑Mail-Adresse hinzu, um Belege an <a href="mailto:${email}">${email}</a> weiterzuleiten, oder füge eine Telefonnummer hinzu, um Belege per SMS an 47777 zu senden (nur US-Nummern).`,
        pleaseVerify: 'Bitte bestätige diese Kontaktmethode.',
        getInTouch: 'Wir verwenden diese Methode, um Sie zu kontaktieren.',
        enterSecurityCode: (contactMethod: string) => `Bitte geben Sie den Sicherheitscode ein, der an ${contactMethod} gesendet wurde. Er sollte innerhalb ein bis zwei Minuten ankommen.`,
        setAsDefault: 'Als Standard festlegen',
        yourDefaultContactMethod:
            'Dies ist Ihre aktuelle Standard-Kontaktmethode. Bevor Sie sie löschen können, müssen Sie eine andere Kontaktmethode auswählen und auf „Als Standard festlegen“ klicken.',
        removeContactMethod: 'Kontaktmethode entfernen',
        removeAreYouSure: 'Sind Sie sicher, dass Sie diese Kontaktmethode entfernen möchten? Diese Aktion kann nicht rückgängig gemacht werden.',
        failedNewContact: 'Das Hinzufügen dieser Kontaktmethode ist fehlgeschlagen.',
        genericFailureMessages: {
            requestContactMethodValidateCode: 'Neuer Sicherheitscode konnte nicht gesendet werden. Bitte warten Sie einen Moment und versuchen Sie es erneut.',
            validateSecondaryLogin: 'Falscher oder ungültiger Sicherheitscode. Bitte versuchen Sie es erneut oder fordern Sie einen neuen Code an.',
            deleteContactMethod: 'Kontaktmethode konnte nicht gelöscht werden. Bitte wende dich für Hilfe an Concierge.',
            setDefaultContactMethod: 'Fehler beim Festlegen einer neuen Standardkontaktmethode. Bitte wende dich für Hilfe an Concierge.',
            setAlertContactMethod: 'Fehler beim Aktualisieren der Kontaktmethode. Bitte versuche es erneut.',
            addContactMethod: 'Diese Kontaktmethode konnte nicht hinzugefügt werden. Bitte wende dich für Hilfe an Concierge.',
            enteredMethodIsAlreadySubmitted: 'Diese Kontaktmethode existiert bereits',
            passwordRequired: 'Passwort erforderlich.',
            contactMethodRequired: 'Kontaktmethode ist erforderlich',
            invalidContactMethod: 'Ungültige Kontaktmethode',
        },
        newContactMethod: 'Neue Kontaktmethode',
        yourContactMethods: 'Deine Kontaktmethoden',
        alerts: 'Warnungen',
        usedForNotifications: 'Für Benachrichtigungen verwendet',
        usedForAlerts: `Für <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">zeitkritische Warnungen</a> verwendet`,
        usedForNotificationsAndAlerts: `Für Benachrichtigungen und <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">zeitkritische Warnungen</a> verwendet`,
        useForAlerts: 'Für Warnungen verwenden',
        goBackContactMethods: 'Zurück zu den Kontaktmethoden',
        integrationServerLogin: {
            title: 'Integrationen',
            description: 'Dies wird für die Integration Server API verwendet.',
            removeDescription: 'Wenn Sie diese Anmeldung entfernen, wird der Zugriff der Integration Server API widerrufen.',
            partnerDescription: ({partnerName}: {partnerName: string}) => `Dies wird für die ${partnerName}-Integration verwendet.`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `Wenn Sie diese Anmeldung entfernen, wird der Zugriff der ${partnerName}-Integration widerrufen.`,
        },
        yourDefaultContactMethodRestrictedSwitch: 'Dies ist Ihre derzeitige standardmäßige Kontaktmethode. Ihr Unternehmen hat das Entfernen oder Ändern eingeschränkt.',
    },
    pronouns: {
        coCos: 'Co / Cos',
        eEyEmEir: 'E / Ey / Em / Eir',
        faeFaer: 'Fae / Faer',
        heHimHis: 'Er / Ihn / Sein',
        heHimHisTheyThemTheirs: 'Er / Ihn / Sein / Dey / Dem / Deren',
        sheHerHers: 'Sie / Ihr / Ihre',
        sheHerHersTheyThemTheirs: 'Sie / Ihr / Ihre / Sie / Ihnen / Ihre',
        merMers: 'Meer / Meere',
        neNirNirs: 'Ne / Nir / Nirs',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: 'pro Person / Personen',
        theyThemTheirs: 'They / Them / Theirs',
        thonThons: 'Thon / Thons',
        veVerVis: 'Ve / Ver / Vis',
        viVir: 'Vi / Vir',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Ze / Hir',
        callMeByMyName: 'Nenn mich bei meinem Namen',
    },
    displayNamePage: {
        headerTitle: 'Anzeigename',
        isShownOnProfile: 'Dein Anzeigename wird in deinem Profil angezeigt.',
        isShownOnMemberProfile: 'Der Anzeigename wird im Profil des Mitglieds angezeigt. Sobald er gespeichert ist, kann ihn nur noch das Mitglied bearbeiten.',
    },
    timezonePage: {
        timezone: 'Zeitzone',
        isShownOnProfile: 'Ihre Zeitzone wird in Ihrem Profil angezeigt.',
        getLocationAutomatically: 'Standort automatisch bestimmen',
    },
    updateRequiredView: {
        updateRequired: 'Aktualisierung erforderlich',
        pleaseInstall: 'Bitte auf die neueste Version von New Expensify aktualisieren',
        pleaseInstallExpensifyClassic: 'Bitte installiere die neueste Version von Expensify',
        toGetLatestChanges: 'Für Mobilgeräte lade die neueste Version herunter und installiere sie. Für das Web aktualisiere deinen Browser.',
        newAppNotAvailable: 'Jetzt aktualisieren, und Sie werden es uns später danken.',
        updateAvailable: 'Aktualisierung verfügbar',
        pleaseRefresh: 'Bitte aktualisieren Sie diese Seite, um die neueste Version von Expensify zu erhalten.',
        refreshPage: 'Seite aktualisieren',
    },
    initialSettingsPage: {
        about: 'Info',
        aboutPage: {
            description: 'Die neue Expensify-App wird von einer Community aus Open-Source-Entwickler:innen aus der ganzen Welt entwickelt. Hilf uns, die Zukunft von Expensify zu gestalten.',
            appDownloadLinks: 'App-Downloadlinks',
            viewKeyboardShortcuts: 'Tastenkombinationen anzeigen',
            viewTheCode: 'Code anzeigen',
            viewOpenJobs: 'Offene Aufträge anzeigen',
            reportABug: 'Fehler melden',
            troubleshoot: 'Problembehandlung',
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
            clearCacheAndRestart: 'Cache leeren und neu starten',
            description:
                '<muted-text>Verwende die folgenden Tools, um Probleme mit Expensify zu beheben. Wenn du auf Probleme stößt, <concierge-link>melde bitte einen Fehler</concierge-link>.</muted-text>',
            confirmResetDescription: 'Alle nicht gesendeten Entwurfsnachrichten gehen verloren, aber alle anderen Daten sind sicher.',
            resetAndRefresh: 'Zurücksetzen und aktualisieren',
            clientSideLogging: 'Clientseitige Protokollierung',
            noLogsToShare: 'Keine Protokolle zum Teilen',
            useProfiling: 'Profiling verwenden',
            profileTrace: 'Profil-Trace',
            results: 'Ergebnisse',
            testingPreferences: 'Testeinstellungen',
            server: 'Server',
            servers: {
                production: {label: 'Produktion', description: 'Die Live-Umgebung, die echte Nutzer sehen'},
                staging: {label: 'Staging', description: 'Spiegel der Produktion. Wird für die endgültige Validierung verwendet'},
                qa: {label: 'QA', description: 'Experimentelle Umgebung für Tests'},
            },
            serverPinnedDescription: 'Dieser Build kommuniziert immer mit einem Server, daher kann er hier nicht geändert werden.',
            forceOffline: 'Offline erzwingen',
            simulatePoorConnection: 'Schlechte Internetverbindung simulieren',
            simulateFailingNetworkRequests: 'Fehlgeschlagene Netzwerk­anfragen simulieren',
            authenticationStatus: 'Authentifizierungsstatus',
            deviceCredentials: 'Geräteanmeldedaten',
            invalidate: 'Ungültig machen',
            destroy: 'Vernichten',
            maskExportOnyxStateData: 'Empfindliche Mitgliedsdaten beim Export des Onyx-Status maskieren',
            exportOnyxState: 'Onyx-Status exportieren',
            importOnyxState: 'Onyx-Status importieren',
            testCrash: 'Testabsturz',
            resetToOriginalState: 'Auf ursprünglichen Zustand zurücksetzen',
            usingImportedState: 'Du verwendest importierten Status. Tippe hier, um ihn zu löschen.',
            debugMode: 'Debug-Modus',
            invalidFile: 'Ungültige Datei',
            invalidFileDescription: 'Die Datei, die Sie zu importieren versuchen, ist ungültig. Bitte versuchen Sie es erneut.',
            invalidateWithDelay: 'Mit Verzögerung ungültig machen',
            leftHandNavCache: 'Cache der linken Navigation',
            clearleftHandNavCache: 'Löschen',
            softKillTheApp: 'App sanft beenden',
            testBusinessBankAccount: 'USD-Geschäftsbankkonto testen',
            testPersonalBankAccount: 'USD-Privatbankkonto testen',
            kill: 'Töten',
            sentryDebug: 'Sentry-Debug',
            sentrySendDescription: 'Daten an Sentry senden',
            sentryDebugDescription: 'Sentry-Anfragen in der Konsole protokollieren',
            sentryHighlightedSpanOps: 'Hervorgehobene Spannen-Namen',
            sentryHighlightedSpanOpsPlaceholder: 'ui.interaktion.klick, navigation, ui.laden',
            showBranchNameInTitle: 'Branch-Namen im Browser-Titel anzeigen',
            hideEnvironmentBadge: 'Umgebungsabzeichen ausblenden',
            betaOverrides: 'Beta-Überschreibungen',
            betaOverridesDescription:
                'Überschreibungen gelten nur für dieses Gerät und wirken sich nur auf Frontend-Prüfungen aus. Eine Beta behält eine Überschreibung nur so lange, wie sie von den Betas Ihres Kontos abweicht; schalten Sie sie zurück, wird die Überschreibung entfernt. „Alle Überschreibungen zurücksetzen“ stellt die Werte Ihres Kontos wieder her. Einige Betas werden zusätzlich vom Backend gesteuert und können daher weiterhin auf Anfrageebene fehlschlagen.',
            resetAllOverrides: 'Alle Überschreibungen zurücksetzen',
            overridden: 'Überschrieben',
            qaAuth: 'QA-Authentifizierung (Cloudflare)',
            qaAuthRunProbe: 'Test ausführen',
            qaAuthSession: 'QA-Authentifizierungssitzung',
            qaAuthClearSession: 'Sitzung löschen',
            qaAuthStatusSuccess: 'Test erfolgreich',
            qaAuthStatusReauthRequired: 'Sitzung abgelaufen – erneut ausführen, um sich anzumelden',
            qaAuthStatusSignInFailed: 'Anmeldung wurde nicht abgeschlossen – führen Sie den Vorgang erneut aus, um es noch einmal zu versuchen',
            qaAuthStatusError: 'Test fehlgeschlagen',
        },
        security: 'Sicherheit',
        signOut: 'Abmelden',
        restoreStashed: 'Gespeicherten Login wiederherstellen',
        signOutConfirmationText: 'Alle Offline-Änderungen gehen verloren, wenn du dich abmeldest.',
        saveReceiptsConfirmation: {
            title: 'Belege speichern?',
            prompt: ({count}: {count: number}) => ({
                one: 'Es wird noch 1 Beleg hochgeladen. Wenn du dich jetzt abmeldest, speichern wir ihn in deinen Fotos, damit du ihn später zu einer neuen Ausgabe hinzufügen kannst.',
                other: `Es werden noch ${count} Belege hochgeladen. Wenn du dich jetzt abmeldest, speichern wir sie in deinen Fotos, damit du sie später zu einer neuen Ausgabe hinzufügen kannst.`,
            }),
            confirm: 'Speichern und abmelden',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: 'Belege speichern?',
            prompt: ({count}: {count: number}) => ({
                one: 'Es wird noch 1 Beleg hochgeladen. Wenn du dich jetzt abmeldest, speichern wir ihn in deinen Fotos, damit du ihn später zu einer neuen Ausgabe hinzufügen kannst. Alle Offline-Änderungen gehen verloren, wenn du dich abmeldest.',
                other: `Es werden noch ${count} Belege hochgeladen. Wenn du dich jetzt abmeldest, speichern wir sie in deinen Fotos, damit du sie später zu einer neuen Ausgabe hinzufügen kannst. Alle Offline-Änderungen gehen verloren, wenn du dich abmeldest.`,
            }),
            confirm: 'Speichern und abmelden',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `Lesen Sie die <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Nutzungsbedingungen</a> und die <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Datenschutzerklärung</a>.`,
        help: 'Hilfe',
        whatIsNew: 'Was ist neu',
        accountSettings: 'Kontoeinstellungen',
        account: 'Konto',
        general: 'Allgemein',
        talkToAHuman: 'Mit einer Person sprechen',
        helpPage: {
            title: 'Hilfe und Support',
            description: 'Wir sind rund um die Uhr für Sie da.',
            talkToAHumanDescription: 'Holen Sie sich Hilfe von einer echten Person',
            helpSite: 'Hilfeseite',
            helpSiteDescription: 'Artikel, Tutorials und mehr',
            conciergeChat: 'Concierge',
            conciergeChatDescription: 'Ihr persönlicher KI-Agent',
            accountManager: 'Kontomanager',
            yourAccountManager: 'Ihre Kundenbetreuung',
            accountManagerDescription: 'Fragen stellen und Unterstützung erhalten',
            partnerManager: 'Partnermanager',
            yourPartnerManager: 'Ihre Partnermanagerin / Ihr Partnermanager',
            partnerManagerDescription: 'Nutzen Sie Ihre Partnerschaft optimal und fördern Sie Empfehlungen',
            guideDescription: 'Ihre Account Managerin / Ihr Account Manager',
            approvedPartnerTeamTitle: 'Lernen Sie Ihr Approved!-Partnerventeam kennen',
            approvedPartnerTeamDescription:
                'Ein engagiertes Team, das sich darauf konzentriert, Ihrem Unternehmen beim Wachstum zu helfen, Kund:innen schneller einzuarbeiten und Ihnen jederzeit fachkundige Unterstützung zu bieten.',
            accountExecutive: 'Account Executive',
            accountExecutiveDescription: 'Kund:innen erfolgreich einrichten',
            moreResources: 'Weitere Ressourcen',
        },
    },
    closeAccountPage: {
        closeAccount: 'Konto schließen',
        reasonForLeavingPrompt: 'Wir würden es sehr bedauern, wenn du gehst! Würdest du uns bitte sagen, warum, damit wir uns verbessern können?',
        enterMessageHere: 'Nachricht hier eingeben',
        closeAccountWarning: 'Das Schließen Ihres Kontos kann nicht rückgängig gemacht werden.',
        closeAccountPermanentlyDeleteData: 'Möchtest du dein Konto wirklich löschen? Dadurch werden alle offenen Ausgaben dauerhaft gelöscht.',
        enterDefaultContactToConfirm: 'Bitte gib deine Standard-Kontaktmethode ein, um zu bestätigen, dass du dein Konto schließen möchtest. Deine Standard-Kontaktmethode ist:',
        enterDefaultContact: 'Gib deine Standard-Kontaktmethode ein',
        defaultContact: 'Standard-Kontaktmethode:',
        enterYourDefaultContactMethod: 'Bitte gib deine Standard-Kontaktmethode ein, um dein Konto zu schließen.',
    },
    mergeAccountsPage: {
        mergeAccount: 'Konten zusammenführen',
        accountDetails: {
            accountToMergeInto: (login: string) => `Gib das Konto ein, das du mit <strong>${login}</strong> zusammenführen möchtest.`,
            notReversibleConsent: 'Ich verstehe, dass dies nicht rückgängig gemacht werden kann',
        },
        accountValidate: {
            confirmMerge: 'Sind Sie sicher, dass Sie Konten zusammenführen möchten?',
            mergeIsIrreversible: (login: string) =>
                `Das Zusammenführen Ihrer Konten ist unumkehrbar. Alle Ausgaben und Berichte von <strong>${login}</strong>, einschließlich Entwürfen und nicht eingereichten Ausgaben, werden auf das Konto verschoben, das Sie behalten.`,
            enterSecurityCode: (login: string) => `Um fortzufahren, geben Sie bitte den Sicherheitscode ein, der an <strong>${login}</strong> gesendet wurde.`,
            errors: {
                incorrectSecurityCode: 'Falscher oder ungültiger Sicherheitscode. Bitte versuchen Sie es erneut oder fordern Sie einen neuen Code an.',
                fallback: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es später noch einmal.',
            },
        },
        mergeSuccess: {
            accountsMerged: 'Konten zusammengeführt!',
            description: (from: string, to: string) =>
                `<muted-text><centered-text>Du hast erfolgreich alle Daten von <strong>${from}</strong> in <strong>${to}</strong> zusammengeführt. Zukünftig kannst du für dieses Konto entweder die eine oder die andere Anmeldung verwenden.</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: 'Wir arbeiten daran',
            limitedSupport: 'Wir unterstützen das Zusammenführen von Konten in New Expensify noch nicht. Bitte führe diese Aktion stattdessen in Expensify Classic aus.',
            reachOutForHelp: '<muted-text><centered-text>Wende dich bei Fragen gerne an den <concierge-link>Concierge</concierge-link>!</centered-text></muted-text>',
            goToExpensifyClassic: 'Zu Expensify Classic wechseln',
        },
        mergePendingDomainAdmin: {
            heading: 'Domainbeschränkte E-Mail',
            description:
                '<muted-text><centered-text>Ein Domain-Administrator wurde benachrichtigt, um die Anfrage zur Zusammenführung von Konten zu genehmigen.</centered-text></muted-text>',
            gotIt: 'Verstanden',
        },
        mergeFailureSAMLDomainControlDescription: (email: string) =>
            `<muted-text><centered-text>Du kannst <strong>${email}</strong> nicht zusammenführen, da es von <strong>${email.split('@').at(1) ?? ''}</strong> verwaltet wird. Bitte <concierge-link>wende dich für Unterstützung an Concierge</concierge-link>.</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email: string) =>
            `<muted-text><centered-text>Du kannst <strong>${email}</strong> nicht mit anderen Konten zusammenführen, weil deine Domain-Administration es als deine primäre Anmeldung festgelegt hat. Bitte führe stattdessen andere Konten mit diesem Konto zusammen.</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email: string) =>
                `<muted-text><centered-text>Konten können nicht zusammengeführt werden, weil für <strong>${email}</strong> die Zwei-Faktor-Authentifizierung (2FA) aktiviert ist. Bitte deaktiviere 2FA für <strong>${email}</strong> und versuche es erneut.</centered-text></muted-text>`,
            learnMore: 'Erfahre mehr über das Zusammenführen von Konten.',
        },
        mergeFailureAccountLockedDescription: (email: string) =>
            `<muted-text><centered-text>Du kannst <strong>${email}</strong> nicht zusammenführen, da sie gesperrt ist. Bitte <concierge-link>wende dich für Unterstützung an Concierge</concierge-link>.</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email: string, contactMethodLink: string) =>
            `<muted-text><centered-text>Du kannst keine Konten zusammenführen, weil <strong>${email}</strong> kein Expensify-Konto hat. Bitte <a href="${contactMethodLink}">füge sie stattdessen als Kontaktmethode hinzu</a>.</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email: string) =>
            `<muted-text><centered-text>Sie können <strong>${email}</strong> nicht mit anderen Konten zusammenführen. Bitte führen Sie stattdessen andere Konten mit diesem zusammen.</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email: string) =>
            `<muted-text><centered-text>Du kannst keine Konten mit <strong>${email}</strong> zusammenführen, weil dieses Konto eine abgerechnete Rechnungsbeziehung besitzt.</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: 'Versuche es später erneut',
            description: 'Es gab zu viele Versuche, Konten zusammenzuführen. Bitte versuche es später erneut.',
        },
        mergeFailureUnvalidatedAccount: {
            description: 'Sie können nicht mit anderen Konten zusammenführen, weil dieses Konto nicht verifiziert ist. Bitte verifizieren Sie das Konto und versuchen Sie es erneut.',
        },
        mergeFailureSelfMerge: {
            description: 'Ein Konto kann nicht mit sich selbst zusammengeführt werden.',
        },
        mergeFailureGenericHeading: 'Konten können nicht zusammengeführt werden',
    },
    lockAccountPage: {
        reportSuspiciousActivity: 'Verdächtige Aktivität melden',
        lockAccount: 'Konto sperren',
        lockMyAccount: 'Sperren Sie mein Konto',
        unlockAccount: 'Konto entsperren',
        pendingUnlockRequest: 'Ausstehende Entsperranfrage',
        findYourSituation: 'Die meisten Probleme erfordern keine Sperrung Ihres Kontos! Finden Sie Ihre Situation unten:',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">Karte verloren oder unbekannte Abbuchungen</a>: Sperren Sie Ihre Karte und kontaktieren Sie Concierge, um unbekannte Transaktionen anzufechten.',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">Unbefugter Kontozugriff</a>: Sperren Sie Ihr Konto unten. Dadurch werden neue Expensify Karte-Transaktionen, Kartenbestellungen und Kontenänderungen blockiert. Wenn Sie ein Domain-Admin sind, wird dadurch außerdem alle domänenweite Kartenaktivität und Administratoraktionen angehalten.',
        securityTeamFollowUp: 'Unser Sicherheitsteam wird sich nach der Sperrung von <a href="mailto:risk@expensify.com">risk@expensify.com</a> bei Ihnen melden.',
        areYouSure: 'Möchtest du dein Expensify-Konto wirklich sperren?',
        onceLocked: 'Sobald Ihr Konto gesperrt ist, wird es eingeschränkt, bis eine Entsperrungsanfrage gestellt und eine Sicherheitsprüfung durchgeführt wurde',
        unlockTitle: 'Wir haben Ihre Anfrage erhalten',
        unlockDescription: 'Wir überprüfen das Konto, um sicherzustellen, dass es sicher entsperrt werden kann, und melden uns bei Fragen über Concierge.',
    },
    failedToLockAccountPage: {
        failedToLockAccount: 'Konto konnte nicht gesperrt werden',
        failedToLockAccountDescription: `Wir konnten Ihr Konto nicht sperren. Bitte chatten Sie mit Concierge, um dieses Problem zu beheben.`,
        chatWithConcierge: 'Mit Concierge chatten',
    },
    unlockAccountPage: {
        accountLocked: 'Konto gesperrt',
        yourAccountIsLocked: 'Dein Konto ist gesperrt',
        chatToConciergeToUnlock: 'Chatte mit Concierge, um Sicherheitsbedenken zu klären und dein Konto zu entsperren.',
        chatWithConcierge: 'Mit Concierge chatten',
    },
    deviceManagementPage: {
        title: 'Geräteverwaltung',
        description:
            'Verwalten Sie alle Geräte, bei denen Sie sich mit Ihrem Expensify Konto angemeldet haben. <a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">Erfahren Sie mehr</a>.',
        revoke: 'Widerrufen',
        unknownDevice: 'Unbekanntes Gerät',
        signOutAllDevices: 'Auf allen Geräten abmelden',
        signOutAllDevicesConfirmation: 'Sie werden auf allen Geräten abgemeldet, einschließlich diesem. Sie müssen sich erneut anmelden, um Expensify zu nutzen.',
        signOutAllDevicesError: 'Wir konnten Sie nicht auf allen Geräten abmelden. Bitte versuchen Sie es erneut.',
        signOutAllDevicesSuccess: 'Sie wurden auf allen Geräten abgemeldet.',
    },
    twoFactorAuth: {
        headerTitle: 'Zwei-Faktor-Authentifizierung',
        twoFactorAuthEnabled: 'Zwei-Faktor-Authentifizierung aktiviert',
        whatIsTwoFactorAuth:
            'Die Zwei-Faktor-Authentifizierung (2FA) hilft dabei, dein Konto sicher zu halten. Beim Anmelden musst du einen Code eingeben, der von deiner bevorzugten Authentifizierungs-App generiert wird.',
        disableTwoFactorAuth: 'Zwei-Faktor-Authentifizierung deaktivieren',
        explainProcessToRemove: 'Um die Zwei-Faktor-Authentifizierung (2FA) zu deaktivieren, gib bitte einen gültigen Code aus deiner Authentifizierungs-App ein.',
        explainProcessToRemoveWithRecovery: 'Um die Zwei-Faktor-Authentifizierung (2FA) zu deaktivieren, gib bitte einen gültigen Wiederherstellungscode ein.',
        disabled: 'Die Zwei-Faktor-Authentifizierung ist jetzt deaktiviert',
        noAuthenticatorApp: 'Sie benötigen keine Authentifizierungs-App mehr, um sich bei Expensify anzumelden.',
        stepCodes: 'Wiederherstellungscodes',
        keepCodesSafe: 'Bewahren Sie diese Codes sicher auf!',
        codesLoseAccess: Str.dedent(`
            Wenn Sie den Zugriff auf Ihre Authentifizierungs-App verlieren und diese Codes nicht haben, wird Ihr Konto gesperrt.<br><br>
            <strong>Hinweis</strong>: Durch das Aktivieren der 2FA werden Sie aus allen anderen Sitzungen abgemeldet.
        `),
        stepVerify: 'Bestätigen',
        scanCode: 'Scanne den QR-Code mit deinem',
        authenticatorApp: 'Authentifizierungs-App',
        addKey: 'Oder füge diesen geheimen Schlüssel zu deiner Authentifizierungs-App hinzu:',
        secretKey: 'geheimer Schlüssel',
        enterCode: 'Gib dann den sechsstelligen Code ein, der von deiner Authentifizierungs-App generiert wurde.',
        stepSuccess: 'Fertig',
        enabled: 'Zwei-Faktor-Authentifizierung aktiviert',
        congrats: 'Glückwunsch! Jetzt hast du diese zusätzliche Sicherheit.',
        copy: 'Kopieren',
        disable: 'Deaktivieren',
        enableTwoFactorAuth: 'Zwei-Faktor-Authentifizierung aktivieren',
        pleaseEnableTwoFactorAuth: 'Bitte aktiviere die Zwei-Faktor-Authentifizierung.',
        twoFactorAuthIsRequiredDescription: 'Aus Sicherheitsgründen erfordert Xero eine Zwei-Faktor-Authentifizierung, um die Integration zu verbinden.',
        twoFactorAuthIsRequiredForAdminsHeader: 'Zwei-Faktor-Authentifizierung erforderlich',
        twoFactorAuthIsRequiredForAdminsTitle: 'Bitte aktiviere die Zwei-Faktor-Authentifizierung',
        twoFactorAuthIsRequiredXero: 'Ihre Xero-Buchhaltungsverbindung erfordert eine Zwei-Faktor-Authentifizierung.',
        twoFactorAuthIsRequiredCompany: 'Ihr Unternehmen erfordert eine Zwei-Faktor-Authentifizierung (2FA).',
        twoFactorAuthCannotDisable: '2FA kann nicht deaktiviert werden',
        twoFactorAuthRequired: 'Die Zwei-Faktor-Authentifizierung (2FA) ist für Ihre Xero-Verbindung erforderlich und kann nicht deaktiviert werden.',
        replaceDevice: 'Gerät ersetzen',
        replaceDeviceTitle: 'Zwei-Faktor-Gerät ersetzen',
        verifyOldDeviceTitle: 'Altes Gerät verifizieren',
        verifyOldDeviceDescription: 'Geben Sie den sechsstelligen Code aus Ihrer aktuellen Authentifizierungs-App ein, um zu bestätigen, dass Sie Zugriff darauf haben.',
        verifyOldDeviceDescriptionWithRecovery: 'Geben Sie einen gültigen Wiederherstellungscode ein, um zu bestätigen, dass Sie Zugriff auf Ihr Konto haben.',
        verifyNewDeviceTitle: 'Neues Gerät einrichten',
        verifyNewDeviceDescription: 'Scannen Sie den QR-Code mit Ihrem neuen Gerät und geben Sie dann den Code ein, um die Einrichtung abzuschließen.',
        downloadCodes: 'Codes herunterladen',
        copyCodes: 'Codes kopieren',
        enable2FA: 'Aktivieren',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: 'Bitte gib deinen Wiederherstellungscode ein',
            incorrectRecoveryCode: 'Falscher Wiederherstellungscode. Bitte versuche es erneut.',
        },
        useRecoveryCode: 'Wiederherstellungscode verwenden',
        recoveryCode: 'Wiederherstellungscode',
        use2fa: 'Zwei-Faktor-Authentifizierungscode verwenden',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: 'Bitte gib deinen Zwei-Faktor-Authentifizierungscode ein',
            incorrect2fa: 'Falscher Zwei-Faktor-Authentifizierungscode. Bitte versuche es erneut.',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: 'Passwort aktualisiert!',
        allSet: 'Alles erledigt. Bewahre dein neues Passwort sicher auf.',
    },
    privateNotes: {
        title: 'Private Notizen',
        personalNoteMessage: 'Notizen zu diesem Chat hier festhalten. Nur du kannst diese Notizen hinzufügen, bearbeiten oder anzeigen.',
        sharedNoteMessage: 'Führe hier Notizen zu diesem Chat. Expensify-Mitarbeitende und andere Mitglieder mit der Domain team.expensify.com können diese Notizen einsehen.',
        composerLabel: 'Notizen',
        myNote: 'Meine Notiz',
        error: {
            genericFailureMessage: 'Private Notizen konnten nicht gespeichert werden',
        },
    },
    billingCurrency: {
        error: {
            securityCode: 'Bitte gib einen gültigen Sicherheitscode ein',
        },
        securityCode: 'Sicherheitscode',
        changeBillingCurrency: 'Rechnungswährung ändern',
        changePaymentCurrency: 'Zahlungswährung ändern',
        paymentCurrency: 'Zahlungswährung',
        paymentCurrencyDescription: 'Wähle eine standardisierte Währung, in die alle privaten Ausgaben umgerechnet werden sollen',
        note: `Hinweis: Wenn du deine Zahlungssprache änderst, kann sich das darauf auswirken, wie viel du für Expensify bezahlst. Sieh dir unsere <a href="${CONST.PRICING}">Preisseite</a> an, um alle Details zu erfahren.`,
    },
    addDebitCardPage: {
        addADebitCard: 'Debitkarte hinzufügen',
        nameOnCard: 'Name auf der Karte',
        debitCardNumber: 'Debitkartennummer',
        expiration: 'Ablaufdatum',
        expirationDate: 'MMJJ',
        cvv: 'CVV',
        billingAddress: 'Rechnungsadresse',
        growlMessageOnSave: 'Ihre Debitkarte wurde erfolgreich hinzugefügt',
        expensifyPassword: 'Expensify-Passwort',
        error: {
            invalidName: 'Name auf der Karte darf kein < oder > enthalten',
            addressZipCode: 'Bitte eine gültige Postleitzahl eingeben',
            debitCardNumber: 'Bitte gib eine gültige Debitkartennummer ein',
            expirationDate: 'Bitte wähle ein gültiges Ablaufdatum aus',
            securityCode: 'Bitte gib einen gültigen Sicherheitscode ein',
            addressStreet: 'Bitte gib eine gültige Rechnungsadresse ein, die kein Postfach ist',
            addressState: 'Bitte wählen Sie einen Bundesstaat aus',
            addressCity: 'Bitte geben Sie eine Stadt ein',
            genericFailureMessage: 'Beim Hinzufügen Ihrer Karte ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut.',
            password: 'Bitte gib dein Expensify-Passwort ein',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: 'Zahlungskarte hinzufügen',
        nameOnCard: 'Name auf der Karte',
        paymentCardNumber: 'Kartennummer',
        expiration: 'Ablaufdatum',
        expirationDate: 'MM/JJ',
        cvv: 'CVV',
        billingAddress: 'Rechnungsadresse',
        growlMessageOnSave: 'Ihre Zahlungskarte wurde erfolgreich hinzugefügt',
        expensifyPassword: 'Expensify-Passwort',
        error: {
            invalidName: 'Name auf der Karte darf kein < oder > enthalten',
            addressZipCode: 'Bitte eine gültige Postleitzahl eingeben',
            paymentCardNumber: 'Bitte gib eine gültige Kartennummer ein',
            expirationDate: 'Bitte wähle ein gültiges Ablaufdatum aus',
            securityCode: 'Bitte gib einen gültigen Sicherheitscode ein',
            addressStreet: 'Bitte gib eine gültige Rechnungsadresse ein, die kein Postfach ist',
            addressState: 'Bitte wählen Sie einen Bundesstaat aus',
            addressCity: 'Bitte geben Sie eine Stadt ein',
            genericFailureMessage: 'Beim Hinzufügen Ihrer Karte ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut.',
            password: 'Bitte gib dein Expensify-Passwort ein',
        },
    },
    personalCard: {
        addPersonalCard: 'Persönliche Karte hinzufügen',
        addCompanyCard: 'Firmenkarte hinzufügen',
        lookingForCompanyCards: 'Müssen Sie Firmenkarten hinzufügen?',
        lookingForCompanyCardsDescription: 'Verbinden Sie Ihre eigenen Karten von über 10.000 Banken weltweit.',
        personalCardAdded: 'Persönliche Karte hinzugefügt!',
        personalCardAddedDescription: 'Herzlichen Glückwunsch! Wir beginnen nun mit dem Import von Transaktionen Ihrer Karte.',
        isPersonalCard: 'Ist dies eine private Karte?',
        thisIsPersonalCard: 'Dies ist eine private Karte',
        thisIsCompanyCard: 'Dies ist eine Firmenkarte',
        askAdmin: 'Fragen Sie Ihren Administrator',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `Wenn ja, super! Aber wenn es eine <strong>Firmen</strong>karte ist, weisen Sie sie bitte ${isAdmin ? 'stattdessen über Ihren Workspace zu.' : 'bitten Sie Ihren Administrator, sie Ihnen stattdessen über den Workspace zuzuweisen.'}`,
        bankConnectionError: 'Bankverbindungsproblem',
        bankConnectionDescription: 'Bitte versuchen Sie, Ihre Karten erneut hinzuzufügen. Andernfalls können Sie',
        connectWithPlaid: 'eine Verbindung über Plaid herstellen.',
        brokenConnection: 'Ihre Kartenverbindung ist unterbrochen.',
        conciergeBrokenConnection: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Die Verbindung Ihrer ${cardName}-Karte ist unterbrochen. <a href="${connectionLink}">Melden Sie sich bei Ihrer Bank an</a>, um die Karte zu reparieren.`
                : `Die Verbindung Ihrer ${cardName}-Karte ist unterbrochen. Melden Sie sich bei Ihrer Bank an, um die Karte zu reparieren.`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Ihre ${cardName}-Verbindung ist seit 30 Tagen unterbrochen. <a href="${connectionLink}">Melden Sie sich bei Ihrer Bank an</a>, um sie zu reparieren, oder <a href="${connectionLink}">entfernen Sie die Karte</a>, wenn sie nicht mehr verwendet wird. Bereits eingereichte Ausgaben gehen beim Entfernen nicht verloren.`
                : `Ihre ${cardName}-Verbindung ist seit 30 Tagen unterbrochen. Melden Sie sich bei Ihrer Bank an, um sie zu beheben, oder entfernen Sie die Karte, wenn sie nicht mehr verwendet wird. Sie verlieren keine eingereichten Ausgaben, wenn Sie sie entfernen.`,
        fixCard: 'Karte reparieren',
        addAdditionalCards: 'Weitere Karten hinzufügen',
        upgradeDescription: 'Müssen Sie weitere Karten hinzufügen? Erstellen Sie einen Workspace, um weitere persönliche Karten hinzuzufügen oder Firmenkarten dem gesamten Team zuzuweisen.',
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
            `<muted-text>Dies ist im Collect-Tarif verfügbar, der <strong>${formattedPrice}</strong> pro Mitglied und Monat kostet.</muted-text>`,
        note: (subscriptionLink: string) =>
            `<muted-text>Erstellen Sie einen Workspace, um auf diese Funktion zuzugreifen, oder <a href="${subscriptionLink}">erfahren Sie mehr</a> über unsere Tarife und Preise.</muted-text>`,
        workspaceCreated: 'Workspace erstellt',
        newWorkspace: 'Sie haben einen Workspace erstellt!',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>Sie können jetzt weitere Karten hinzufügen. <a href="${subscriptionLink}">Zeigen Sie Ihr Abonnement an</a> für weitere Details.</centered-text>`,
    },
    walletPage: {
        balance: 'Saldo',
        paymentMethodsTitle: 'Zahlungsmethoden',
        setDefaultConfirmation: 'Als Standardzahlungsmethode festlegen',
        setDefaultSuccess: 'Standard-Zahlungsmethode festgelegt!',
        deleteAccount: 'Konto löschen',
        deleteConfirmation: 'Sind Sie sicher, dass Sie dieses Konto löschen möchten?',
        editNickname: 'Spitznamen bearbeiten',
        nickname: 'Spitzname',
        editNicknameInstruction: 'Geben Sie dem Bankkonto einen Spitznamen, der es von anderen unterscheidet.',
        deleteCard: 'Karte löschen',
        deleteCardConfirmation:
            'Alle nicht eingereichten Kartenumsätze, einschließlich der auf offenen Berichten, werden entfernt. Möchtest du diese Karte wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.',
        error: {
            notOwnerOfBankAccount: 'Beim Festlegen dieses Bankkontos als deine Standardzahlungsmethode ist ein Fehler aufgetreten',
            invalidBankAccount: 'Dieses Bankkonto ist vorübergehend gesperrt',
            notOwnerOfFund: 'Beim Festlegen dieser Karte als deine Standardzahlungsmethode ist ein Fehler aufgetreten',
            setDefaultFailure: 'Etwas ist schiefgelaufen. Bitte chatte mit Concierge, um weitere Unterstützung zu erhalten.',
        },
        addBankAccountFailure: 'Beim Hinzufügen Ihres Bankkontos ist ein unerwarteter Fehler aufgetreten. Bitte versuchen Sie es erneut.',
        getPaidFaster: 'Schneller bezahlt werden',
        addPaymentMethod: 'Fügen Sie eine Zahlungsmethode hinzu, um Zahlungen direkt in der App zu senden und zu empfangen.',
        getPaidBackFaster: 'Lass dich schneller auszahlen',
        secureAccessToYourMoney: 'Sicherer Zugriff auf Ihr Geld',
        receiveMoney: 'Geld in Ihrer Landeswährung empfangen',
        expensifyWallet: 'Expensify Wallet (Beta)',
        sendAndReceiveMoney: 'Sende und empfange Geld mit Freunden. Nur für US-Bankkonten.',
        enableWallet: 'Wallet aktivieren',
        addBankAccountToSendAndReceive: 'Füge ein Bankkonto hinzu, um Zahlungen zu senden oder zu empfangen.',
        addDebitOrCreditCard: 'Debit- oder Kreditkarte hinzufügen',
        cardInactive: 'Inaktiv',
        assignedCards: 'Karten',
        assignedCardsDescription: 'Transaktionen von zugewiesenen Karten werden automatisch synchronisiert.',
        addVirtualCardPersonalDetails: {
            subtitle: 'Bitte gib deine persönlichen Daten ein, um deine Karte zu verwenden',
            cta: 'Details hinzufügen',
        },
        expensifyCard: 'Expensify Karte',
        walletActivationPending: 'Wir überprüfen gerade Ihre Angaben. Bitte schauen Sie in ein paar Minuten noch einmal vorbei!',
        walletActivationFailed: 'Leider kann Ihre Wallet derzeit nicht aktiviert werden. Bitte chatten Sie mit Concierge, um weitere Unterstützung zu erhalten.',
        addYourBankAccount: 'Füge dein Bankkonto hinzu',
        addBankAccountBody: 'Verbinden wir dein Bankkonto mit Expensify, damit du so einfach wie nie zuvor Zahlungen direkt in der App senden und empfangen kannst.',
        chooseYourBankAccount: 'Wähle dein Bankkonto aus',
        chooseAccountBody: 'Stellen Sie sicher, dass Sie die richtige Option auswählen.',
        confirmYourBankAccount: 'Bestätige dein Bankkonto',
        personalBankAccounts: 'Persönliche Bankkonten',
        businessBankAccounts: 'Geschäftsbankkonten',
        shareBankAccount: 'Bankkonto freigeben',
        bankAccountShared: 'Bankkonto geteilt',
        shareBankAccountTitle: 'Wähle die Admins aus, mit denen dieses Bankkonto geteilt werden soll:',
        shareBankAccountSuccess: 'Bankkonto geteilt!',
        shareBankAccountSuccessDescription: 'Die ausgewählten Admins erhalten eine Bestätigungsnachricht von Concierge.',
        shareBankAccountFailure: 'Beim Versuch, das Bankkonto zu teilen, ist ein unerwarteter Fehler aufgetreten. Bitte versuche es erneut.',
        shareBankAccountEmptyTitle: 'Keine Administratoren verfügbar',
        shareBankAccountEmptyDescription: 'Es gibt keine Arbeitsbereich-Admins, mit denen du dieses Bankkonto teilen kannst.',
        shareBankAccountNoAdminsSelected: 'Bitte wähle eine:n Admin aus, bevor du fortfährst',
        unshareBankAccount: 'Bankkonto freigeben beenden',
        unshareBankAccountDescription:
            'Alle unten aufgeführten Personen haben Zugriff auf dieses Bankkonto. Du kannst den Zugriff jederzeit entfernen. Wir werden dennoch alle laufenden Zahlungen abschließen.',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) => `${admin} wird den Zugriff auf dieses Geschäftskonto verlieren. Wir schließen dennoch alle laufenden Zahlungen ab.`,
        reachOutForHelp: 'Sie wird mit der Expensify Karte verwendet. <concierge-link>Wenden Sie sich an Concierge</concierge-link>, wenn Sie sie nicht mehr teilen möchten.',
        unshareErrorModalTitle: 'Bankkonto kann nicht freigegeben werden',
        travelCVV: {
            title: 'Reise-CVV',
            subtitle: 'Verwenden Sie dies bei der Buchung von Reisen',
            description: 'Verwende diese Karte für deine Expensify Travel-Buchungen. Sie wird beim Bezahlen als “Travel Card” angezeigt.',
        },
        chaseAccountNumberDifferent: 'Warum ist meine Kontonummer anders?',
        cardLastSynced: (relativeDate: string) => `Synchronisiert am ${relativeDate}`,
        cardNeverSynced: 'Nie synchronisiert',
        cardStatus: {
            active: 'Aktiv',
            inactive: 'Inaktiv',
            fixConnection: 'Bitte beheben Sie diese Verbindung',
            fixConnectionIn: (companyCardsRoute: string) => `Bitte beheben Sie diese Verbindung in <a href="${companyCardsRoute}">Firmenkarten</a>`,
            askAdminToFixConnection: 'Bitte bitten Sie eine(n) Admin, diese Verbindung zu reparieren',
            reconnectBank: 'Ihre Bankverbindung muss erneut authentifiziert werden',
            pending: 'Ausstehend',
        },
        bankAccountStatus: {
            active: 'Aktiv',
            incomplete: 'Unvollständig',
            pending: 'Ausstehend',
            verifying: 'Wird überprüft',
            reviewingDocumentation: 'Wir prüfen Ihre Unterlagen',
            finishAddingBankAccount: 'Hinzufügen des Bankkontos abschließen',
            finish: 'Fertig',
            confirmTestTransactions: 'Bitte bestätigen Sie Testtransaktionen',
            accountRequiresAttention: 'Dieses Konto erfordert Ihre Aufmerksamkeit',
            unlock: 'Entsperren',
            plaidBrokenReconnect: 'Beheben Sie Ihre Plaid-Verbindung für ein genaueres Limit Ihrer Expensify Karte',
            plaidConnectForLimit: 'Mit Plaid verbinden, um ein genaueres Limit für Ihre Expensify Karte zu erhalten',
            connect: 'Verbinden',
        },
        linkPlaid: {
            title: 'Mit Plaid verbinden',
            successHeading: 'Erfolgreiche Verbindung',
            successDescription: 'Danke, dass Sie Plaid verbunden haben!',
            failureHeading: 'Verbindung fehlgeschlagen',
            failureDescription: '<muted-text>Bitte versuchen Sie es erneut oder <concierge-link>wenden Sie sich an Concierge</concierge-link>.</muted-text>',
            wrongAccountHeading: 'Falsches Bankkonto',
            wrongAccountDescription: 'Bitte wählen Sie das passende Bankkonto in Plaid aus.',
        },
        wiseOnboarding: {
            confirmationTitle: 'Lassen Sie uns prüfen, ob alles stimmt',
            representative: {
                title: 'Wir benötigen einige Angaben von Ihnen',
                description: 'Wir sind verpflichtet, diese Informationen zur Zahlungsabwicklung zu erheben.',
                legalFirstName: 'Rechtlicher Vorname',
                legalLastName: 'Rechtlicher Nachname',
                ssn: 'Sozialversicherungsnummer oder ITIN',
                hasNoSSN: 'Ich habe keine Sozialversicherungsnummer oder ITIN',
                hasSSN: 'Ich habe eine Sozialversicherungsnummer oder ITIN',
                idDocument: 'Identitätsprüfung',
                idDocumentDescription: 'Bitte laden Sie einen amtlichen Ausweis hoch. Sie können bis zu 5 Dateien hinzufügen.',
            },
            business: {
                title: 'Geben Sie Ihre Unternehmensdaten ein',
                legalName: 'Rechtlicher Firmenname',
                companyRole: 'Ihre Rolle im Unternehmen',
                companyRoleOwner: 'Eigentümer',
                companyRoleDirector: 'Geschäftsführer',
                companyRoleOther: 'Sonstiges',
                industryCategories: 'Branchenkategorie',
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: 'Ackerbau',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: 'Anbau von Tabak, Gewürzen und Heilpflanzen',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: 'Viehzucht und Tierproduktion',
                    FORESTRY_LOGGING: 'Forstwirtschaft und Holzeinschlag',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: 'Gewerbliche Fischerei und Aquakultur',
                    EXTRACTION_OF_FOSSIL_FUELS: 'Förderung fossiler Brennstoffe',
                    EXTRACTION_OF_METALS_GOLD_SILVER: 'Metallbergbau, einschließlich Gold und Silber',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: 'Abbau von Bau- und Industriemineralien',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: 'Abbau von Edelsteinen und Spezialmineralien',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: 'Herstellung von Nahrungsmitteln und Fertiggerichten',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: 'Herstellung von alkoholischen Getränken und Malz',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: 'Herstellung von Erfrischungsgetränken und Mineralwasser',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: 'Herstellung von Tabakwaren',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: 'Herstellung von Textilien, Bekleidung und Schuhen',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: 'Herstellung von Pelz- und Lederwaren',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: 'Herstellung von Holz und Holzwaren',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: 'Herstellung von Papier und Papierwaren',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: 'Druck und Vervielfältigung von Medien',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: 'Herstellung von Chemikalien und Mineralölerzeugnissen',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: 'Herstellung von Farben, Druckfarben und Pigmenten',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: 'Herstellung von Kunststoff- und Gummiwaren',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: 'Haushalts-, Kosmetik- und Agrarchemikalien',
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: 'Herstellung von pharmazeutischen Erzeugnissen und Arzneimitteln',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: 'Herstellung und Verarbeitung von Glaswaren',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: 'Herstellung von Keramik- und Tonwaren',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: 'Herstellung von Zement-, Beton- und Steinerzeugnissen',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: 'Erzeugung von Eisen, Stahl und Nichteisenmetallen',
                    PRODUCTION_OF_PRECIOUS_METALS: 'Erzeugung von Edelmetallen',
                    PROCESSING_OF_NUCLEAR_FUEL: 'Verarbeitung von Kernbrennstoffen',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: 'Metallguss und Gießereien',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: 'Herstellung von Metallkonstruktionen',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: 'Herstellung von Metalltanks, Kesseln und Dampferzeugern',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: 'Herstellung von Waffen, Munition und Militärfahrzeugen',
                    METAL_TREATMENT_PRECISION_MACHINING: 'Metallbehandlung und Präzisionsbearbeitung',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: 'Herstellung von Werkzeugen, Eisenwaren und Metallverpackungen',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: 'Herstellung von Computern, Elektronik und optischen Instrumenten',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: 'Herstellung von Schmuck und Uhren',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: 'Herstellung von elektrischen Ausrüstungen und Haushaltsgeräten',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: 'Allgemeiner Maschinenbau und Antriebstechnik',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: 'Spezialmaschinen für die Industrie',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: 'Herstellung von Kraftfahrzeugen, Anhängern und Leichtfahrzeugen',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: 'Schiffbau, Schienenfahrzeugbau und Luft- und Raumfahrttechnik',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: 'Herstellung von Möbeln, Matratzen und Reinigungsgeräten',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: 'Herstellung von Musikinstrumenten, Sport- und Freizeitartikeln',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: 'Herstellung von medizinischen und zahnmedizinischen Instrumenten und Bedarfsartikeln',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: 'Reparatur und Installation von Industrieanlagen',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: 'Stromerzeugung und -versorgung',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: 'Gaserzeugung, -verteilung und -handel',
                    STEAM_AIR_CONDITIONING_SUPPLY: 'Dampf- und Klimaversorgung',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: 'Wasserversorgung, Abwasser- und Abfallentsorgung',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: 'Projektentwicklung und Hochbau',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: 'Tiefbau und Infrastrukturbau',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: 'Elektro-, Sanitär- und sonstige Gebäudeinstallation',
                    BUILDING_COMPLETION_FINISHING_TRADES: 'Ausbaugewerbe',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: 'Dachdeckerei, Gerüstbau und sonstiges spezialisiertes Baugewerbe',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: 'Kfz-Handel, Ersatzteile und Reparatur',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: 'Großhandel mit Arzneimitteln und medizinischem Bedarf',
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: 'Großhandel mit Uhren und Schmuck',
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: 'Großhandel mit Industriebrennstoffen und Chemikalien',
                    WHOLESALE_OF_METALS_METAL_ORES: 'Großhandel mit Metallen und Metallerzen',
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: 'Kommissionäre und Handelsvermittler',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: 'Großhandel mit frischen und verderblichen Lebensmitteln',
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: 'Großhandel mit Feldfrüchten, Saatgut und Blumen',
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: 'Großhandel mit Vieh und tierischen Nebenprodukten',
                    WHOLESALE_OF_TEXTILES_CLOTHING: 'Großhandel mit Textilien und Bekleidung',
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: 'Großhandel mit Säften, Tee, Kaffee und Gewürzen',
                    WHOLESALE_OF_ALCOHOL: 'Großhandel mit alkoholischen Getränken',
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: 'Großhandel mit Nahrungsmitteln, Getränken und Tabakwaren',
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: 'Großhandel mit Elektronik und Haushaltswaren',
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: 'Großhandel mit Industrie- und Landmaschinen',
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: 'Großhandel mit Bau- und Sanitärbedarf',
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: 'Allgemeiner und sonstiger Großhandel',
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: 'Lebensmittelgeschäfte, Supermärkte und Lebensmittelfachhandel',
                    ALCOHOL_TOBACCO_RETAIL: 'Einzelhandel mit Alkohol und Tabakwaren',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: 'Einzelhandel mit Uhren und Schmuck',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: 'Einzelhandel mit Kunst, Antiquitäten und Spezialwaren',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: 'Apotheken und Einzelhandel mit Gesundheits- und Kosmetikprodukten',
                    AUTOMOTIVE_FUEL_RETAIL: 'Tankstellen und Kraftstoffhandel',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: 'Einzelhandel mit Elektronik',
                    RETAIL_OF_HOME_GARDEN_DIY: 'Einzelhandel mit Haus-, Garten- und Heimwerkerbedarf',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: 'Einzelhandel mit Büchern, Sport- und Freizeitartikeln',
                    RETAIL_OF_CLOTHING_FOOTWEAR: 'Einzelhandel mit Bekleidung und Schuhen',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: 'E-Commerce und Direktvertrieb an Verbraucher',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: 'Öffentlicher Nahverkehr',
                    PRIVATE_AVIATION_CHARTER_SERVICES: 'Privatluftfahrt und Charterflüge',
                    TAXIS_PRIVATE_HIRE_VEHICLES: 'Taxis und Fahrdienste',
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: 'Güterverkehr und Logistik',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: 'Raumfahrttransport und Satellitenstarts',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: 'Lagerhaltung, Frachtumschlag und Verkehrsdienstleistungen',
                    POSTAL_COURIER_SERVICES: 'Post- und Kurierdienste',
                    HOTELS_SHORT_STAY_ACCOMMODATION: 'Hotels und Kurzzeitunterkünfte',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: 'Restaurants, Catering und Bars',
                    MEDIA_CONTENT_PUBLISHING: 'Medien und Verlagswesen',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: 'Softwareentwicklung und Softwareverlage',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: 'Film-, Radio-, TV- und Musikproduktion',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: 'Telekommunikation',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'IT-Beratung und technischer Support',
                    DATA_HOSTING_WEB_PORTALS: 'Datenhosting und Webportale',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: 'Nachrichtenagenturen und Informationsdienste',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: 'Banken, Kreditvergabe und Finanzvermittlung',
                    HOLDING_COMPANIES: 'Holdinggesellschaften',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: 'Investmentfonds, Wertpapierhandel und Vermögensverwaltung',
                    INSURANCE_REINSURANCE: 'Versicherungen und Rückversicherungen',
                    PENSION_FUNDING_RETIREMENT_SERVICES: 'Pensionskassen und Altersvorsorge',
                    REAL_ESTATE_OWNERSHIP_LETTING: 'Immobilienbesitz und -vermietung',
                    REAL_ESTATE_AGENCIES: 'Immobilienmakler',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: 'Immobilienverwaltung',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: 'Rechts-, Buchhaltungs- und Beratungsdienstleistungen',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: 'Architektur, Ingenieurwesen und technische Beratung',
                    BUSINESS_STRATEGY_MANAGEMENT: 'Unternehmensstrategie und Management',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: 'Marktforschung und Öffentlichkeitsarbeit',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: 'Werbung, Design und Fotografie',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: 'Wissenschaftliche Forschung und Entwicklung',
                    TRANSLATION_INTERPRETATION_SERVICES: 'Übersetzen und Dolmetschen',
                    VETERINARY_SERVICES: 'Tierärztliche Dienstleistungen',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: 'Leasing von Fahrzeugen und Transportausrüstung',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: 'Lizenzierung von geistigem Eigentum',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: 'Leasing von Industrie-, Bau- und Büroausrüstung',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: 'Vermietung von Gebrauchs- und Haushaltsgütern',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: 'Personalvermittlung und Zeitarbeit',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: 'Sicherheits- und Ermittlungsdienste',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: 'Geschäftsprozess- und Verwaltungsunterstützung',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: 'Callcenter und Inkasso',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: 'Konferenzen, Ausstellungen und Messen',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: 'Reisebüros und Reiseveranstalter',
                    FACILITIES_MANAGEMENT_CLEANING: 'Gebäudemanagement und Reinigung',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: 'Öffentliche Verwaltung und Verteidigung',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: 'Justiz, öffentliche Sicherheit und Sozialversicherung',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: 'Schulen, Hochschulen und Universitäten',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: 'Weiterbildung und Bildungsdienstleistungen',
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: 'Krankenhäuser und Arztpraxen',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: 'Stationäre Betreuung und Pflegeheime',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: 'Sozialarbeit, Kinderbetreuung und Gemeinwesenarbeit',
                    GAMBLING_AND_BETTING_ACTIVITIES: 'Glücksspiel und Wetten',
                    ARTISTIC_CREATION_VENUES: 'Kunst und Kulturstätten',
                    PERFORMING_ARTS: 'Darstellende Kunst',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: 'Museen, Kulturerbestätten und Naturschutzgebiete',
                    THEME_PARKS_LEISURE_ATTRACTIONS: 'Freizeitparks und Freizeitattraktionen',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: 'Profisportteams und Athleten',
                    SPORTS_FACILITIES_FITNESS_CENTRES: 'Sportanlagen und Fitnessstudios',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: 'Wirtschafts-, Berufs- und Arbeitnehmerverbände',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: 'Religiöse Organisationen',
                    POLITICAL_ORGANISATIONS_ADVOCACY: 'Politische Organisationen und Interessenverbände',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: 'Reparatur von Computern, Elektronik und Gebrauchsgütern',
                    FUNERAL_CARE_RELATED_ACTIVITIES: 'Bestattungsdienste',
                    WELLBEING_PERSONAL_SERVICES: 'Wellness und persönliche Dienstleistungen',
                    HAIRDRESSING_BEAUTY_TREATMENT: 'Friseur- und Kosmetiksalons',
                    LAUNDRY_DRY_CLEANING_SERVICES: 'Wäschereien und chemische Reinigung',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: 'Uhren- und Schmuckreparatur',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: 'Private Haushalte mit Hauspersonal',
                    RESIDENTS_PROPERTY_MANAGEMENT: 'Eigentümergemeinschaften',
                    DIPLOMATIC_BODIES: 'Botschaften und internationale Organisationen',
                },
                description: 'Unternehmensbeschreibung',
                descriptionHint: 'Beschreiben Sie kurz, was Ihr Unternehmen macht.',
            },
            sourceOfWealth: {
                label: 'Woher stammt das Geld Ihres Unternehmens?',
                description: 'Unser Zahlungspartner muss alle Herkunftsquellen des Vermögens überprüfen. Wählen Sie alle zutreffenden Optionen aus.',
                options: {
                    REVENUE: 'Geschäftsumsatz',
                    PERSONAL_FUNDING: 'Eigenfinanzierung',
                    BUSINESS_LOAN: 'Geschäftskredit',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Finanzierung und Investitionen von Anteilseignern',
                    INVESTMENT_INCOME: 'Kapitalerträge',
                    DONATIONS: 'Spenden',
                    GRANTS: 'Fördermittel',
                    LEGAL: 'Rechtlicher Vergleich',
                },
            },
            sourceOfFunds: {
                label: 'Welche Quellen finanzieren Ihr Tagesgeschäft?',
                description: 'Unser Zahlungspartner muss wissen, welche Quellen Ihren Geschäftsbetrieb finanzieren. Wählen Sie alle zutreffenden Optionen aus.',
            },
            sourceOfWealthProof: {
                title: 'Nachweise der Vermögensherkunft',
                description: 'Laden Sie die erforderlichen Dokumente für jede unten aufgeführte Mittelherkunft hoch.',
                hints: {
                    REVENUE: 'Laden Sie eine Steuererklärung, einen geprüften Jahresabschluss oder Geschäftskontoauszüge hoch.',
                    PERSONAL_FUNDING: 'Laden Sie eine persönliche Steuererklärung, Spar- oder Kontoauszüge oder Gehaltsabrechnungen hoch.',
                    BUSINESS_LOAN: 'Laden Sie einen Darlehensvertrag und einen Kontoauszug hoch.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS:
                        'Laden Sie einen Beteiligungsvertrag, einen Zeichnungsvertrag oder eine Bescheinigung über den Anteilsverkauf hoch, dazu einen Kontoauszug.',
                    INVESTMENT_INCOME:
                        'Laden Sie eine Aufstellung privater Kapitalanlagen, eine Bescheinigung über den Anteilsverkauf oder einen Kaufvertrag über Vermögenswerte hoch, dazu einen Kontoauszug.',
                    DONATIONS: 'Laden Sie eine Spendenquittung, eine schriftliche Bestätigung oder einen Vertrag hoch, dazu einen Kontoauszug.',
                    GRANTS: 'Laden Sie einen Förderbescheid, eine schriftliche Bestätigung oder einen Vertrag hoch, dazu einen Kontoauszug.',
                    LEGAL: 'Laden Sie einen Vertrag, eine schriftliche Bestätigung oder einen Kaufvertrag über Vermögenswerte hoch.',
                },
                bankStatementHints: {
                    REVENUE: 'Muss den Eingang der Umsätze zeigen.',
                    PERSONAL_FUNDING: 'Muss die von Ihnen eingebrachten Mittel zeigen.',
                    BUSINESS_LOAN: 'Muss den Eingang der Darlehensmittel zeigen.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Muss den Eingang der Investitionsmittel zeigen.',
                    INVESTMENT_INCOME: 'Muss den Eingang der Kapitalerträge zeigen.',
                    DONATIONS: 'Muss den Eingang der Spende zeigen.',
                    GRANTS: 'Muss den Eingang der Fördermittel zeigen.',
                    LEGAL: 'Muss den Eingang der Vergleichszahlung zeigen.',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: 'Steuererklärung hochladen',
                    AUDITED_FINANCIAL_STATEMENTS: 'Geprüften Jahresabschluss hochladen',
                    BANK_STATEMENT: 'Kontoauszug hochladen',
                    E_COMMERCE_STATEMENTS: 'E-Commerce-Abrechnungen hochladen',
                    INVOICES: 'Rechnungen hochladen',
                    CONTRACTS: 'Verträge hochladen',
                    PERSONAL_TAX_DECLARATION: 'Persönliche Steuererklärung hochladen',
                    SAVINGS_STATEMENT: 'Sparkontoauszug hochladen',
                    PAYSLIP: 'Gehaltsabrechnung hochladen',
                    PERSONAL_LOAN_AGREEMENT: 'Privaten Darlehensvertrag hochladen',
                    PERSONAL_INVESTMENT: 'Aufstellung privater Kapitalanlagen hochladen',
                    ASSET_SALE_AGREEMENT: 'Kaufvertrag über Vermögenswerte hochladen',
                    LOAN_AGREEMENT: 'Darlehensvertrag hochladen',
                    EQUITY_AGREEMENT: 'Beteiligungsvertrag hochladen',
                    SUBSCRIPTION_AGREEMENT: 'Zeichnungsvertrag hochladen',
                    SHARE_SALE_CERTIFICATE: 'Bescheinigung über den Anteilsverkauf hochladen',
                    DONATION_RECEIPTS: 'Spendenquittungen hochladen',
                    WRITTEN_CONFIRMATION: 'Schriftliche Bestätigung hochladen',
                    GRANT_APPROVAL_LETTER: 'Förderbescheid hochladen',
                },
                documentTypes: {
                    TAX_DOCUMENTS: 'Steuererklärung',
                    AUDITED_FINANCIAL_STATEMENTS: 'Geprüfter Jahresabschluss',
                    BANK_STATEMENT: 'Kontoauszug',
                    E_COMMERCE_STATEMENTS: 'E-Commerce-Abrechnungen',
                    INVOICES: 'Rechnungen',
                    CONTRACTS: 'Verträge',
                    PERSONAL_TAX_DECLARATION: 'Persönliche Steuererklärung',
                    SAVINGS_STATEMENT: 'Sparkontoauszug',
                    PAYSLIP: 'Gehaltsabrechnung',
                    PERSONAL_LOAN_AGREEMENT: 'Privatdarlehensvertrag',
                    PERSONAL_INVESTMENT: 'Persönlicher Anlageauszug',
                    ASSET_SALE_AGREEMENT: 'Kaufvertrag über Vermögenswerte',
                    LOAN_AGREEMENT: 'Darlehensvertrag',
                    EQUITY_AGREEMENT: 'Beteiligungsvertrag',
                    SUBSCRIPTION_AGREEMENT: 'Zeichnungsvertrag',
                    SHARE_SALE_CERTIFICATE: 'Bescheinigung über den Anteilsverkauf',
                    DONATION_RECEIPTS: 'Spendenquittungen',
                    WRITTEN_CONFIRMATION: 'Schriftliche Bestätigung',
                    GRANT_APPROVAL_LETTER: 'Förderbescheid',
                },
            },
            terms: {
                title: 'Bedingungen akzeptieren',
                subtitle: 'Bitte akzeptieren Sie die folgenden Bedingungen.',
                certify: 'Ich bestätige, dass meine Angaben wahr und korrekt sind.',
                expensifyTerms: `Ich stimme den <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Allgemeinen Geschäftsbedingungen</a> und der <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Datenschutzerklärung</a> von Expensify zu.`,
                expensifyTermsAccessibilityLabel: 'Ich stimme den Allgemeinen Geschäftsbedingungen und der Datenschutzerklärung von Expensify zu.',
                wiseTerms: `Mit dem Klick auf Bestätigen akzeptiere ich die <a href="${CONST.WISE.TERMS_URL}">Nutzungsbedingungen</a> von Wise, willige ein, elektronische Unterlagen gemäß der <a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">Richtlinie zur elektronischen Kommunikation</a> von Wise zu erhalten, und akzeptiere die <a href="${CONST.WISE.PRIVACY_URL}">Datenschutzerklärung</a>.`,
                wiseTermsAccessibilityLabel:
                    'Mit dem Klick auf Bestätigen akzeptiere ich die Nutzungsbedingungen von Wise, willige ein, elektronische Unterlagen gemäß der Richtlinie zur elektronischen Kommunikation von Wise zu erhalten, und akzeptiere die Datenschutzerklärung.',
                error: 'Bitte akzeptieren Sie alle Bedingungen, um fortzufahren.',
            },
            moreInfoNeeded: {
                headerTitle: 'Weitere Informationen erforderlich',
                title: 'Zusätzliche Informationen verifizieren',
                subtitle: 'Unser Zahlungspartner benötigt direkt weitere Informationen. Das sollte nur ein paar Minuten dauern.',
            },
            inReview: {
                title: 'In Prüfung',
                heading: 'Wir haben alles, was wir brauchen.\nSie hören von uns!',
                description: 'Die meisten Prüfungen dauern ein bis zwei Tage. Wir senden Ihnen eine Nachricht mit einem Update.',
                chatWithConcierge: 'Mit Concierge chatten',
            },
            approved: {title: 'Konto genehmigt', heading: 'Zur weltweiten Zahlung freigegeben', description: 'Bezahlen Sie Mitglieder, wo immer sie sind.'},
            rejected: {title: 'Bankkonto abgelehnt', heading: 'Unser Partner hat Ihr Bankkonto abgelehnt', description: 'Chatten Sie mit Concierge, um weitere Informationen zu erhalten.'},
        },
        wiseSetupRow: {
            inProgress: {message: 'Einrichtung der globalen Rückerstattungen läuft.'},
            inReview: {message: 'Einrichtung der globalen Rückerstattungen wird geprüft.', action: 'Status prüfen'},
        },
        wiseGlobalReimbursementsIntro: {
            title: 'Globale Rückerstattungen einrichten?',
            subtitle: 'Zahlen Sie Mitglieder weltweit in ihrer lokalen Währung.',
            getStarted: "Los geht's",
            headerTitle: 'Globale Erstattungen',
            payingReportSubtitle: 'Die Bankkonten des Unternehmens und der Mitarbeitenden verwenden unterschiedliche Währungen.',
            payingMultipleReportsSubtitle: 'Keiner dieser Berichte konnte bezahlt werden, weil die Bankkonten des Unternehmens und der Mitarbeitenden unterschiedliche Währungen verwenden.',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `Mit x${lastFour} bezahlen` : 'Mit Bankkonto bezahlen'),
            description: 'Diese Berichte wurden nicht mit dem Bankkonto bezahlt, weil sie globale Rückerstattungen erfordern. Starten Sie den Vorgang unten.',
        },
        wiseGlobalReimbursementsBanner: {title: 'Weltweit bezahlen', subtitle: 'Aktivieren Sie globale Erstattungen auf Ihrem USD-Konto.'},
        wiseMoreInfoNeeded: 'Weitere Informationen erforderlich, um globale Rückerstattungen zu aktivieren',
        globalReimbursementsEnabled: 'Globale Rückerstattungen aktiviert',
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `Karte zu ${walletName} hinzufügen`,
        appleWallet: 'Apple Wallet',
        googleWallet: 'Google Wallet',
        digitalWallet: 'digitale Brieftasche',
        digitalWalletCapitalized: 'Digitale Brieftasche',
        approvalNeeded: ({walletName}: {walletName: string}) => `${walletName}-Kartenergänzung erfordert Ihre Zustimmung`,
        review: 'Überprüfen',
        confirmHeading: 'Bestätigen Sie Ihre Anfrage',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) =>
            `Möchten Sie Ihre Expensify Karte (endet auf ${lastFourDigits}) zu Ihrem ${walletName} hinzufügen?`,
        deny: 'Ablehnen',
        confirm: 'Bestätigen',
        verifyTitle: 'Lassen Sie uns bestätigen, dass Sie es sind',
        enterSecurityCode: (contactMethod: string) =>
            `Bitte geben Sie den Sicherheitscode ein, der an ${contactMethod} gesendet wurde, um diese Anfrage zu bestätigen. Er sollte innerhalb von ein bis zwei Minuten eintreffen.`,
        successHeading: 'Erfolg!',
        successDescription: ({walletName}: {walletName: string}) => `Ihre Karte ist jetzt zur Verwendung in Ihrem ${walletName} aktiv.`,
        deniedHeading: 'Anfrage abgelehnt',
        deniedDescription: ({walletName}: {walletName: string}) => `Ihre Karte wurde nicht zu Ihrem ${walletName} hinzugefügt.`,
    },
    cardPage: {
        expensifyCard: 'Expensify Karte',
        expensifyTravelCard: 'Expensify Travel Card',
        availableSpend: 'Verbleibendes Limit',
        smartLimit: {
            name: 'Smartes Limit',
            title: (formattedLimit: string) =>
                `Sie können mit dieser Karte bis zu ${formattedLimit} ausgeben, und das Limit wird zurückgesetzt, sobald Ihre eingereichten Ausgaben genehmigt wurden.`,
        },
        fixedLimit: {
            name: 'Fester Grenzwert',
            title: (formattedLimit: string) => `Sie können bis zu ${formattedLimit} mit dieser Karte ausgeben, danach wird sie deaktiviert.`,
        },
        monthlyLimit: {
            name: 'Monatliches Limit',
            title: (formattedLimit: string) => `Sie können mit dieser Karte bis zu ${formattedLimit} pro Monat ausgeben. Das Limit wird am 1. Tag eines jeden Kalendermonats zurückgesetzt.`,
        },
        virtualCardNumber: 'Virtuelle Kartennummer',
        travelCardCvv: 'Reisekarten-CVV',
        physicalCardNumber: 'Nummer der physischen Karte',
        physicalCardPin: 'PIN',
        getPhysicalCard: 'Physische Karte bestellen',
        reportFraud: 'Virtuelle Kartenbetrugsfälle melden',
        reportTravelFraud: 'Reise­karte als betrügerisch melden',
        reviewTransaction: 'Transaktion prüfen',
        suspiciousBannerTitle: 'Verdächtige Transaktion',
        suspiciousBannerDescription: 'Wir haben verdächtige Transaktionen auf Ihrer Karte festgestellt. Tippen Sie unten, um sie zu überprüfen.',
        cardLocked: 'Ihre Karte ist vorübergehend gesperrt, während unser Team das Konto Ihres Unternehmens überprüft.',
        markTransactionsAsReimbursable: 'Transaktionen als erstattungsfähig markieren',
        markTransactionsDescription: 'Wenn aktiviert, werden Transaktionen, die von dieser Karte importiert werden, standardmäßig als erstattungsfähig markiert.',
        csvCardDescription: 'CSV-Import',
        cardDetails: {
            cardNumber: 'Virtuelle Kartennummer',
            expiration: 'Ablauf',
            cvv: 'CVV',
            address: 'Adresse',
            reveal: 'Anzeigen',
            revealDetails: 'Details anzeigen',
            revealCvv: 'CVV anzeigen',
            copyCardNumber: 'Kartennummer kopieren',
            copyCvv: 'CVV kopieren',
            updateAddress: 'Adresse aktualisieren',
        },
        cardAddedToWallet: ({platform}: {platform: 'Google' | 'Apple'}) => `Zu ${platform} Wallet hinzugefügt`,
        cardAddedToWalletPage: {
            title: 'Alles bereit!',
            description: 'Deine Karte wurde zu Apple Wallet hinzugefügt.',
            firstSupportingText: 'Apple Pay ist eine einfachere Art, in Geschäften, in Apps und online mit deinem iPhone, deiner Apple Watch, deinem iPad und deinem Mac zu bezahlen.',
            secondSupportingText: 'Nutze Apple Pay überall, wo du diese\nSymbole siehst.',
            applePayMark: 'Apple Pay',
            contactlessMark: 'Kontaktloses Bezahlen',
            buttonText: 'Verstanden',
        },
        cardDetailsLoadingFailure: 'Beim Laden der Kartendetails ist ein Fehler aufgetreten. Bitte überprüfe deine Internetverbindung und versuche es erneut.',
        validateCardTitle: 'Stellen wir sicher, dass du es bist',
        enterSecurityCode: (contactMethod: string) =>
            `Bitte geben Sie den Sicherheitscode ein, der an ${contactMethod} gesendet wurde, um Ihre Kartendetails anzuzeigen. Er sollte innerhalb einer oder zwei Minuten ankommen.`,
        unexpectedError: 'Beim Abrufen deiner Expensify-Kartendaten ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        cardFraudAlert: {
            confirmButtonText: 'Ja, das tue ich',
            reportFraudButtonText: 'Nein, ich war das nicht',
            clearedMessage: ({cardLastFour}: {cardLastFour: string}) =>
                `hat die verdächtige Aktivität bereinigt und Karte x${cardLastFour} wieder aktiviert. Alles bereit, um weiter Ausgaben zu erfassen!`,
            deactivatedMessage: ({cardLastFour}: {cardLastFour: string}) => `hat die Karte mit der Endziffer ${cardLastFour} deaktiviert`,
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
            }) => `verdächtige Aktivität auf der Karte mit der Endziffer ${cardLastFour} festgestellt. Erkennen Sie diese Abbuchung?

${amount} für ${merchant} – ${date}`,
        },
        setYourPin: 'Legen Sie Ihre PIN fest.',
        confirmYourPin: 'Bestätigen Sie Ihre PIN.',
        changeYourPin: 'Geben Sie eine neue PIN für Ihre Karte ein.',
        confirmYourChangedPin: 'Bestätigen Sie Ihre neue PIN.',
        pinMustBeFourDigits: 'Die PIN muss genau 4 Ziffern lang sein.',
        invalidPin: 'Bitte wählen Sie eine sicherere PIN.',
        pinMismatch: 'PINs stimmen nicht überein. Bitte versuchen Sie es erneut.',
        revealPin: 'PIN anzeigen',
        hidePin: 'PIN ausblenden',
        pin: 'PIN',
        changePin: 'PIN ändern',
        pinChanged: 'PIN geändert!',
        pinChangedHeader: 'PIN geändert',
        pinChangedDescription: 'Sie können Ihre PIN jetzt verwenden.',
        changePinAtATM: 'Ändern Sie Ihre PIN an jedem Geldautomaten',
        changePinAtATMDescription: 'Dies ist in Ihrer Region erforderlich. <concierge-link>Kontaktieren Sie Concierge</concierge-link> falls Sie Fragen haben.',
        freezeCard: 'Karte sperren',
        unfreeze: 'Entsperren',
        unfreezeCard: 'Karte entsperren',
        askToUnfreeze: 'Entsperrung anfragen',
        freezeDescription: 'Eine gesperrte Karte kann nicht für Käufe und Transaktionen verwendet werden. Du kannst sie jederzeit entsperren.',
        unfreezeDescription:
            'Durch das Entsperren dieser Karte werden Käufe und Transaktionen wieder zugelassen. Fahre nur fort, wenn du sicher bist, dass die Karte sicher verwendet werden kann.',
        frozen: 'Gesperrt',
        youFroze: ({date}: {date: string}) => `Du hast diese Karte am ${date} gesperrt.`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person} hat diese Karte am ${date} gesperrt.`,
        frozenByAdminPrefix: ({date}: {date: string}) => `Diese Karte wurde am ${date} gesperrt von `,
        frozenByAdminNeedsUnfreezePrefix: 'Diese Karte wurde von ',
        frozenByAdminNeedsUnfreezeSuffix: ' gesperrt. Bitte kontaktiere einen Admin, um sie zu entsperren.',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `Diese Karte wurde von ${person} gesperrt. Bitte kontaktiere einen Admin, um sie zu entsperren.`,
        spendRules: 'Ausgaberichtlinien',
        editSpendRules: 'Ausgaberegeln bearbeiten',
        cardUnblocked: 'Karte entsperrt!',
        cardUnblockedDescription: 'Möglicherweise werden Sie beim nächsten Einkauf aufgefordert, Ihre Karte in das Lesegerät einzustecken.',
        pinBlocked: 'Ihre Karte wurde aufgrund falscher PIN-Eingaben gesperrt.',
        unblock: 'Entsperren',
        unblockCard: 'Karte entsperren',
    },
    workflowsPage: {
        workflowTitle: 'Ausgaben',
        workflowDescription: 'Konfiguriere einen Workflow vom Zeitpunkt der Ausgabe an, einschließlich Genehmigung und Zahlung.',
        submissionFrequency: 'Einreichungen',
        submissionFrequencyDescription: 'Wähle einen benutzerdefinierten Zeitplan zum Einreichen von Ausgaben.',
        submissionFrequencyDateOfMonth: 'Tag des Monats',
        disableApprovalPromptDescription: 'Das Deaktivieren von Genehmigungen löscht alle vorhandenen Genehmigungs-Workflows.',
        addApprovalsTitle: 'Genehmigungen',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `Ausgaben von ${members} und die genehmigende Person ist ${approvers}`,
        addApprovalButton: 'Genehmigungsablauf hinzufügen',
        loadMoreWorkflows: ({count}: {count: number}) => `${count} weitere laden`,
        editWorkflowAction: 'Bearbeiten',
        findWorkflow: 'Workflow suchen',
        addApprovalTip: 'Dieser Standard-Workflow gilt für alle Mitglieder, sofern kein spezifischerer Workflow vorhanden ist.',
        approver: 'Genehmiger',
        addApprovalsDescription: 'Zusätzliche Genehmigung einholen, bevor eine Zahlung autorisiert wird.',
        makeOrTrackPaymentsTitle: 'Zahlungen',
        makeOrTrackPaymentsDescription:
            'Fügen Sie eine bevollmächtigte zahlende Person für in Expensify getätigte Zahlungen hinzu oder verfolgen Sie Zahlungen, die andernorts getätigt wurden.',
        collectEmployeeBankDetails: 'Bankkontodaten erfassen',
        collectEmployeeBankDetailsDescription: 'Bankdaten von Arbeitsbereichsmitgliedern erfassen, damit Sie sie außerhalb von Expensify erstatten können.',
        disablePaymentsTitle: 'Zahlungen deaktivieren?',
        disablePaymentsPrompt: 'Dadurch werden alle Ihre Zahlungseinstellungen entfernt.',
        businessBankAccountCountries: 'Länder für Geschäftskonten',
        businessBankAccountCountriesDescription: 'Mitarbeitende in diesen Ländern geben lokale Überweisungsdaten an. Alle anderen geben internationale Überweisungsdaten an.',
        businessBankAccountCountriesError: 'Die Aktualisierung deiner Erstattungsländer ist fehlgeschlagen. Bitte versuche es erneut.',
        customApprovalWorkflowEnabled:
            '<muted-text-label>Für diesen Workspace ist ein benutzerdefinierter Genehmigungsworkflow aktiviert. Um diesen Workflow zu überprüfen oder zu ändern, wende dich bitte an deine:n <account-manager-link>Account Manager</account-manager-link> oder an <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            '<muted-text-label>In diesem Workspace ist ein benutzerdefinierter Genehmigungsworkflow aktiviert. Um diesen Workflow zu überprüfen oder zu ändern, wende dich bitte an <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        editor: {
            submissionFrequency: 'Wähle, wie lange Expensify warten soll, bevor fehlerfreie Ausgaben geteilt werden.',
        },
        frequencyDescription: 'Wähle, wie häufig Ausgaben automatisch eingereicht werden sollen, oder stelle es auf manuell um',
        frequencies: {
            instant: 'Sofort',
            weekly: 'Wöchentlich',
            monthly: 'Monatlich',
            twiceAMonth: 'Zweimal im Monat',
            byTrip: 'Nach Reise',
            manually: 'Manuell',
            daily: 'Täglich',
            lastDayOfMonth: 'Letzter Tag des Monats',
            lastBusinessDayOfMonth: 'Letzter Geschäftstag des Monats',
            ordinals: {
                '1': 'Erster',
                '2': 'Zweiter',
                '3': 'Dritter',
                '4': 'Vierter',
                '5': 'Fünfter',
                '6': 'Sechster',
                '7': 'Siebter',
                '8': 'Achter',
                '9': 'Neunter',
                '10': 'Zehnter',
            },
            lastMondayOfMonth: 'Letzten Montag',
            lastTuesdayOfMonth: 'Letzten Dienstag',
            lastWednesdayOfMonth: 'Letzten Mittwoch',
            lastThursdayOfMonth: 'Letzten Donnerstag',
            lastFridayOfMonth: 'Letzten Freitag',
            lastSaturdayOfMonth: 'Letzten Samstag',
            lastSundayOfMonth: 'Letzten Sonntag',
        },
        approverInMultipleWorkflows: 'Dieses Mitglied gehört bereits zu einem anderen Genehmigungsworkflow. Alle Aktualisierungen hier werden sich auch dort auswirken.',
        approverNotWorkspaceMember: 'Diese genehmigende Person ist nicht mehr Mitglied des Arbeitsbereichs. Wählen Sie eine neue genehmigende Person oder löschen Sie diesen Workflow.',
        defaultWorkflowApproverNotWorkspaceMember: 'Diese genehmigende Person ist nicht mehr Mitglied des Arbeitsbereichs. Wählen Sie eine neue genehmigende Person.',
        overLimitAmountBelowPreviousApprover: 'Gib eine Berichtssumme ein, die mindestens so hoch ist wie die des vorherigen Genehmigenden.',
        overLimitAmountAboveNextApprover: 'Gib eine Berichtssumme ein, die nicht höher ist als die des nächsten Genehmigenden.',
        approverCircularReference: (name1: string, name2: string) =>
            `<strong>${name1}</strong> genehmigt bereits Berichte für <strong>${name2}</strong>. Bitte wähle eine andere approvierende Person, um einen zirkulären Workflow zu vermeiden.`,
        emptyContent: {
            title: 'Keine Mitglieder zum Anzeigen',
            expensesFromSubtitle: 'Alle Workspace-Mitglieder gehören bereits zu einem bestehenden Genehmigungsworkflow.',
            approverSubtitle: 'Alle Genehmigenden gehören zu einem bestehenden Workflow.',
            bulkApproverSubtitle: 'Keine Genehmigenden entsprechen den Kriterien für die ausgewählten Berichte.',
        },
        configureViaProvider: ({provider}: {provider: string}) => `Über ${provider} konfigurieren.`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) =>
            `Genehmigungen werden über deine ${provider}-Integration verwaltet. Um deinen Genehmigungsworkflow zu aktualisieren, gehe zu deinen ${provider}-Verbindungseinstellungen.`,
        goToProviderSettings: ({provider}: {provider: string}) => `Zu den ${provider}-Einstellungen gehen`,
        approverFromProvider: ({provider}: {provider: string}) => `von ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `Wenn der Bericht über ${amount} liegt`,
        finalApprover: 'Letzte*r Genehmigende*r',
        approvalForkTooltip: 'Mit diesem Workflow liegt ein Problem vor. Klicken Sie, um es anzuzeigen.',
        manager: 'Manager',
        submitFrequency: 'Einreichungshäufigkeit',
        submitOn: 'Einreichen am',
        dayOfTheWeek: 'Wochentag',
        dayOfTheMonth: 'Tag des Monats',
        firstSubmission: 'Erste Einreichung',
        secondSubmission: 'Zweite Einreichung',
        submissionDatesOrderError: 'Das erste Einreichungsdatum muss vor dem zweiten Einreichungsdatum liegen',
        daysOfWeek: {monday: 'Montag', tuesday: 'Dienstag', wednesday: 'Mittwoch', thursday: 'Donnerstag', friday: 'Freitag', saturday: 'Samstag', sunday: 'Sonntag'},
        frequencySummary: {
            weekly: {
                monday: 'Wöchentlich montags',
                tuesday: 'Wöchentlich dienstags',
                wednesday: 'Wöchentlich mittwochs',
                thursday: 'Wöchentlich donnerstags',
                friday: 'Wöchentlich freitags',
                saturday: 'Wöchentlich am Samstag',
                sunday: 'Wöchentlich sonntags',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `Zweimal im Monat am ${firstDay} und ${secondDay}`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `Zweimal im Monat am ${firstDay} und am letzten Tag`,
            monthly: ({day}: {day: string}) => `Monatlich am ${day}`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: 'Monatlich am letzten Tag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: 'Monatlich am letzten Werktag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'Monatlich am letzten Montag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'Monatlich am letzten Dienstag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'Monatlich am letzten Mittwoch',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'Monatlich am letzten Donnerstag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'Monatlich am letzten Freitag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'Monatlich am letzten Samstag',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'Monatlich am letzten Sonntag',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Ausgaben werden eingereicht, sobald sie erstellt werden',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Berichte werden nach zwei Tagen ohne Spesen eingereicht',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Berichte bleiben im Entwurf, bis ein Mitglied sie einreicht',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Ausgaben werden direkt nach der Erstellung eingereicht.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) =>
                `Berichte werden jeden Tag automatisch eingereicht, basierend auf der <a href="${timezoneLink}">Workspace-Zeitzone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Berichte werden jede Woche automatisch eingereicht, basierend auf der <a href="${timezoneLink}">Workspace-Zeitzone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Berichte werden zweimal im Monat automatisch eingereicht, basierend auf der <a href="${timezoneLink}">Arbeitsbereichszeitzone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Berichte werden jeden Monat automatisch eingereicht, basierend auf der <a href="${timezoneLink}">Workspace-Zeitzone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Berichte werden nach zwei vollen Tagen ohne neue Ausgaben eingereicht.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Berichte bleiben im Entwurf, bis ein:e Nutzer:in sie einreicht.',
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: 'Sendehäufigkeit konnte nicht geändert werden. Bitte versuche es erneut oder kontaktiere den Support.',
    },
    workflowsCurrencyConversionFeesPage: {
        title: 'Währungsumrechnungsgebühren',
        subtitle:
            'Bei Erstattungen in einer anderen Währung können Umrechnungsgebühren anfallen. Wähle unten aus, wer die Gebühren zahlt. Dies gilt nur für grenzüberschreitende Umrechnungen.',
        companyPays: 'Unternehmen zahlt',
        employeePays: 'Mitarbeitende zahlen',
        errorMessage: 'Die Einstellung für Währungsumrechnungsgebühren konnte nicht geändert werden. Bitte versuche es erneut oder kontaktiere den Support.',
    },
    workflowsCreateApprovalsPage: {
        title: 'Bestätigen',
        header: 'Weitere Genehmigende hinzufügen oder bestätigen',
        additionalApprover: 'Zusätzliche*r Genehmiger*in',
        submitButton: 'Workflow hinzufügen',
    },
    workflowsEditApprovalsPage: {
        title: 'Genehmigungsworkflow bearbeiten',
        deleteTitle: 'Genehmigungsworkflow löschen',
        deletePrompt: 'Möchtest du diesen Genehmigungs-Workflow wirklich löschen? Alle Mitglieder werden anschließend dem Standard-Workflow folgen.',
    },
    workflowsExpensesFromPage: {
        title: 'Ausgaben ab',
        header: 'Wenn die folgenden Mitglieder Ausgaben einreichen:',
        memberAlreadyInWorkflowTitle: 'Mitglied ist bereits in einem Workflow',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName} befindet sich bereits in einem Genehmigungs-Workflow, der an ${approverName} übermittelt wird. Wenn du das Mitglied hier hinzufügst, wird es in diesen Workflow verschoben.`,
        moveEveryoneToThisWorkflowTitle: 'Verschieben Sie alle in diesen Workflow',
        moveEveryoneToThisWorkflowPrompt:
            'Sie sind dabei, alle auf diesen neuen Genehmigungs-Workflow umzustellen. Beim Speichern werden alle anderen Genehmigungs-Workflows gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.',
    },
    workflowsApproverPage: {
        genericErrorMessage: 'Die genehmigende Person konnte nicht geändert werden. Bitte versuche es erneut oder kontaktiere den Support.',
        title: 'Genehmigenden festlegen',
        setFirstApprover: 'Ersten Genehmigenden festlegen',
        addApprover: 'Genehmigenden hinzufügen',
        description: 'Diese Person wird die Ausgaben genehmigen.',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `Wann soll ${approverName} genehmigen?`,
        always: 'Immer',
        overSetAmount: 'Nur für Berichte über einem festgelegten Betrag',
        reportTotal: 'Berichtssumme',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} genehmigt nur Berichte über ${amount}.`,
        removeApprover: 'Genehmigenden entfernen',
        next: 'Weiter',
        enterAmountError: 'Bitte gib einen gültigen Betrag ein',
    },
    workflowsApprovalForkPage: {
        title: 'Genehmigungsverzweigung',
        description: () => ({
            one: 'Dieser Workflow hat eine Verzweigung im Genehmigungsworkflow aus Expensify Classic übernommen, die sich vom konfigurierten Workflow unterscheidet.',
            other: 'Dieser Workflow hat Verzweigungen im Genehmigungsworkflow aus Expensify Classic übernommen, die sich vom konfigurierten Workflow unterscheiden.',
        }),
        forkNumber: ({number}: {number: number}) => `Verzweigung ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> genehmigt Berichte in diesem Workflow.`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) => `<strong>${approver}</strong> genehmigt in diesem Workflow Berichte über ${amount}.`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> genehmigt Berichte von <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> genehmigt Berichte von <strong>${sender}</strong>.`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> genehmigt die Berichte ${range} endgültig.` : `<strong>${approver}</strong> genehmigt die Berichte endgültig.`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> genehmigt die Berichte von <strong>${sender}</strong> ${range} endgültig.`
                : `<strong>${approver}</strong> genehmigt die Berichte von <strong>${sender}</strong> endgültig.`,
        underAmount: ({amount}: {amount: string}) => `unter ${amount}`,
        overAmount: ({amount}: {amount: string}) => `über ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `zwischen ${lowerAmount} und ${upperAmount}`,
        removeFork: 'Verzweigung entfernen',
        removeForks: 'Verzweigungen entfernen',
    },
    workflowsPayerPage: {
        title: 'Autorisierte zahlende Person',
        genericErrorMessage: 'Der berechtigte Zahler konnte nicht geändert werden. Bitte versuche es erneut.',
        admins: 'Admins',
        payer: 'Zahler',
        paymentAccount: 'Zahlungskonto',
        shareBankAccount: {
            shareTitle: 'Bankkontozugriff teilen?',
            shareDescription: ({admin}: {admin: string}) => `Sie müssen ${admin} den Bankkontozugriff gewähren, damit dieser als Zahler eingetragen werden kann.`,
            validationTitle: 'Bankkonto wartet auf Validierung',
            validationDescription: ({admin}: {admin: string}) =>
                `Sie müssen <a href="#">dieses Bankkonto validieren</a>. Anschließend können Sie den Zugriff auf das Bankkonto mit ${admin} teilen, um ihn/sie als Zahler festzulegen.`,
            errorTitle: 'Zahler kann nicht geändert werden',
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} hat keinen Zugriff auf dieses Bankkonto, daher kann er nicht als Zahler festgelegt werden. <a href="#">Kontaktieren Sie ${owner}</a>, falls das Bankkonto freigegeben werden soll.`,
        },
    },
    reportFraudPage: {
        title: 'Virtuelle Kartenbetrugsfälle melden',
        description:
            'Wenn Ihre virtuellen Kartendaten gestohlen oder kompromittiert wurden, deaktivieren wir Ihre bestehende Karte dauerhaft und stellen Ihnen eine neue virtuelle Karte mit neuer Nummer zur Verfügung.',
        deactivateCard: 'Karte deaktivieren',
        reportVirtualCardFraud: 'Virtuelle Kartenbetrugsfälle melden',
    },
    reportFraudConfirmationPage: {
        title: 'Kartenbetrug gemeldet',
        description: 'Wir haben Ihre bestehende Karte dauerhaft deaktiviert. Wenn Sie Ihre Kartendetails erneut aufrufen, steht Ihnen eine neue virtuelle Karte zur Verfügung.',
        descriptionCardNotReplaced: 'Deine Karte wurde dauerhaft deaktiviert. Bitte kontaktiere einen Administrator, um eine neue Karte auszustellen.',
        buttonText: 'Verstanden, danke!',
    },
    activateCardPage: {
        activateCard: 'Karte aktivieren',
        pleaseEnterLastFour: 'Bitte gib die letzten vier Ziffern deiner Karte ein.',
        activatePhysicalCard: 'Physische Karte aktivieren',
        error: {
            thatDidNotMatch: 'Das stimmt nicht mit den letzten 4 Ziffern Ihrer Karte überein. Bitte versuchen Sie es erneut.',
        },
        fillInAllDetails: 'Bitte füllen Sie alle Details unten aus',
    },
    getPhysicalCard: {
        header: 'Physische Karte bestellen',
        nameMessage: 'Gib deinen Vor- und Nachnamen ein, da dieser auf deiner Karte angezeigt wird.',
        legalName: 'Rechtlicher Name',
        legalFirstName: 'Rechtlicher Vorname',
        legalLastName: 'Rechtlicher Nachname',
        phoneMessage: 'Gib deine Telefonnummer ein.',
        phoneNumber: 'Telefonnummer',
        address: 'Adresse',
        addressMessage: 'Gib deine Versandadresse ein.',
        streetAddress: 'Straße und Hausnummer',
        city: 'Stadt',
        state: 'Status',
        zipPostcode: 'Postleitzahl',
        country: 'Land',
        confirmMessage: 'Bitte bestätige unten deine Angaben.',
        estimatedDeliveryMessage: 'Ihre physische Karte wird in 2–3 Werktagen eintreffen.',
        next: 'Weiter',
        getPhysicalCard: 'Physische Karte bestellen',
        shipCard: 'Karte versenden',
    },
    transferAmountPage: {
        transfer: (amount: string) => `Überweisung${amount ? ` ${amount}` : ''}`,
        instant: 'Sofort (Debitkarte)',
        instantSummary: (rate: string, minAmount: string) => `${rate}% Gebühr (mindestens ${minAmount})`,
        ach: '1–3 Werktage (Bankkonto)',
        achSummary: 'Keine Gebühr',
        whichAccount: 'Welches Konto?',
        fee: 'Gebühr',
        transferSuccess: 'Überweisung erfolgreich!',
        transferDetailBankAccount: 'Dein Geld sollte innerhalb der nächsten 1–3 Werktage ankommen.',
        transferDetailDebitCard: 'Dein Geld sollte sofort ankommen.',
        failedTransfer: 'Ihr Saldo ist noch nicht vollständig ausgeglichen. Bitte überweisen Sie auf ein Bankkonto.',
        notHereSubTitle: 'Bitte überweise dein Guthaben von der Wallet-Seite.',
        goToWallet: 'Zur Wallet',
    },
    chooseTransferAccountPage: {
        chooseAccount: 'Konto auswählen',
    },
    paymentMethodList: {
        addPaymentMethod: 'Zahlungsmethode hinzufügen',
        addNewDebitCard: 'Neue Debitkarte hinzufügen',
        addNewBankAccount: 'Neues Bankkonto hinzufügen',
        accountLastFour: 'Endet auf',
        cardLastFour: 'Karte endet auf',
        addFirstPaymentMethod: 'Fügen Sie eine Zahlungsmethode hinzu, um Zahlungen direkt in der App zu senden und zu empfangen.',
        defaultPaymentMethod: 'Standard',
    },
    agentsPage: {
        title: 'Agenten',
        subtitle: `<muted-text>Agents übernehmen Ihre Workflows für Sie, sodass Sie täglich Stunden zurückgewinnen. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Mehr erfahren</a>.</muted-text>`,
        findAgent: 'Agent suchen',
        deleteAgentsTitle: () => ({
            one: 'Agent:in löschen',
            other: 'Agent:innen löschen',
        }),
        deleteAgentsMessage: () => ({
            one: 'Sind Sie sicher, dass Sie diese Vermittlerin/diesen Vermittler löschen möchten? Diese Aktion kann nicht rückgängig gemacht werden.',
            other: 'Sind Sie sicher, dass Sie diese Vermittlerinnen/diese Vermittler löschen möchten? Diese Aktion kann nicht rückgängig gemacht werden.',
        }),
        newAgent: 'Neue:r Agent:in',
        emptyAgents: {
            title: 'Keine Agenten erstellt',
            subtitle: `<muted-text><centered-text>Hören Sie auf, Dinge manuell zu erledigen. Geben Sie stattdessen einem Agenten Anweisungen und sparen Sie eine Menge Zeit. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Erfahren Sie mehr</a>.</centered-text></muted-text>`,
        },
        error: {
            genericAdd: 'Beim Hinzufügen dieses Agenten ist ein Problem aufgetreten',
            genericUpdate: 'Beim Aktualisieren dieses Agenten ist ein Problem aufgetreten',
            updateName: 'Beim Aktualisieren des Namens dieser Vertretung ist ein Problem aufgetreten',
            updatePrompt: 'Beim Aktualisieren der Anweisungen dieses Agenten ist ein Problem aufgetreten',
            updateAvatar: 'Beim Aktualisieren des Avatars dieser Vertretung ist ein Problem aufgetreten',
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} hat die Anweisungen dieses Agenten aktualisiert.\nVorherige Anweisungen:\n${previousPrompt}\nNeue Anweisungen:\n${newPrompt}`,
    newAgentPage: {
        title: 'Neue:r Agent:in',
        buildCustomAgent: 'Eigenen Agenten erstellen',
        orStartWithTemplate: 'Oder mit einer Vorlage beginnen:',
        role: 'Agent',
        emptyTemplatesTitle: 'Noch keine Vorlagen',
        emptyTemplatesSubtitle: 'Erstelle einen benutzerdefinierten Agenten, um zu beginnen.',
    },
    addAgentPage: {
        title: 'Eigenen Agenten erstellen',
        agentName: 'Name der Ansprechperson',
        instructions: 'Eigene Anweisungen schreiben',
        createAgent: 'Agent erstellen',
        editAvatar: 'Profilbild wechseln',
        defaultAgentName: (displayName: string) => `Agent*in von ${displayName}`,
        defaultPrompt:
            'Kategorisiere alle Ausgaben aus Cafés als Verpflegung.\n\nLege für jede Fahrdienstreise die Beschreibung auf „Kundenreise“ fest.\n\nKennzeichne alles, was ich im Elektronikgeschäft kaufe, als Ausstattung.\n\nMarkiere jede Ausgabe ohne Beleg, damit ich einen hinzufügen kann, bevor ich sie einreiche.',
        copilotNote: 'Dieser Agent wird als Copilot mit vollem Zugriff auf dein Konto hinzugefügt, sodass er in deinem Namen handeln kann.',
    },
    editAgentPage: {
        title: 'Agent bearbeiten',
        agentName: 'Name der Agentin/des Agenten',
        instructions: 'Eigene Anweisungen schreiben',
        chatWithAgent: 'Mit Agent chatten',
        viewAgentHistory: 'Agentenverlauf anzeigen',
        copilotIntoAccount: 'Copilot ins Konto',
        deleteAgent: 'Agent löschen',
        deleteAgentTitle: 'Agent löschen?',
        deleteAgentMessage: 'Sind Sie sicher, dass Sie diese Vermittlerin/diesen Vermittler löschen möchten? Diese Aktion kann nicht rückgängig gemacht werden.',
    },
    editAgentAvatarPage: {title: 'Avatar bearbeiten'},
    editAgentNamePage: {title: 'Name der Agentin/des Agenten'},
    editAgentPromptPage: {title: 'Eigene Anweisungen schreiben', error: {emptyPrompt: 'Bitte geben Sie Anweisungen für Ihre:n Agent:in ein.'}},
    expenseRulesPage: {
        title: 'Ausgabenregeln',
        findRule: 'Regel finden',
        emptyRules: {title: 'Noch keine Regeln', subtitle: 'Füge eine Regel hinzu, um die Spesenabrechnung zu automatisieren.'},
        changes: {
            billableUpdate: (value: boolean) => `Ausgabe ${value ? 'verrechenbar' : 'nicht abrechenbar'} aktualisieren`,
            categoryUpdate: (value: string) => `Kategorie auf „${value}“ aktualisieren`,
            commentUpdate: (value: string) => `Beschreibung auf „${value}“ aktualisieren`,
            merchantUpdate: (value: string) => `Händler auf „${value}“ aktualisieren`,
            reimbursableUpdate: (value: boolean) => `Ausgabe ${value ? 'erstattungsfähig' : 'nicht erstattungsfähig'} aktualisieren`,
            tagUpdate: (value: string) => `Tag auf „${value}“ aktualisieren`,
            taxUpdate: (value: string) => `Steuersatz auf „${value}“ aktualisieren`,
            billable: (value: boolean) => `Ausgabe ${value ? 'verrechenbar' : 'nicht abrechenbar'}`,
            category: (value: string) => `Kategorie in „${value}“`,
            comment: (value: string) => `Beschreibung zu „${value}“`,
            merchant: (value: string) => `Händler auf „${value}“`,
            reimbursable: (value: boolean) => `Ausgabe ${value ? 'erstattungsfähig' : 'nicht erstattungsfähig'}`,
            tag: (value: string) => `Tag auf „${value}“`,
            tax: (value: string) => `Steuersatz auf „${value}“`,
            report: (value: string) => `zu einem Bericht mit dem Namen „${value}“ hinzufügen`,
        },
        newRule: 'Neue Regel',
        addRule: {
            title: 'Regel hinzufügen',
            expenseContains: 'Wenn Ausgabe enthält:',
            applyUpdates: 'Wenden Sie dann diese Aktualisierungen an:',
            merchantHint: 'Gib . ein, um eine Regel zu erstellen, die für alle Händler gilt',
            addToReport: 'Zu einem Bericht mit dem Namen hinzufügen',
            createReport: 'Bericht bei Bedarf erstellen',
            applyToExistingExpenses: 'Auf bestehende nicht eingereichte Ausgaben anwenden',
            confirmError: 'Gib ein Händlerunternehmen ein und nimm mindestens eine Aktualisierung vor',
            confirmErrorMerchant: 'Bitte Händler eingeben',
            confirmErrorUpdate: 'Bitte wende mindestens ein Update an',
            saveRule: 'Regel speichern',
        },
        editRule: {
            title: 'Regel bearbeiten',
        },
        deleteRule: {
            deleteSingle: 'Regel löschen',
            deleteMultiple: 'Regeln löschen',
            deleteSinglePrompt: 'Sind Sie sicher, dass Sie diese Regel löschen möchten?',
            deleteMultiplePrompt: 'Möchtest du diese Regeln wirklich löschen?',
        },
        subtitle: 'Diese Regeln gelten für deine Ausgaben.',
    },
    preferencesPage: {
        appSection: {
            title: 'App-Einstellungen',
        },
        distanceSection: {title: 'Entfernungseinstellungen'},
        testSection: {
            title: 'Testeinstellungen',
            subtitle: 'Einstellungen zum Debuggen und Testen der App in der Staging-Umgebung.',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: 'Erhalten Sie relevante Funktionsupdates und Expensify-Neuigkeiten',
        muteAllSounds: 'Alle Expensify-Sounds stummschalten',
    },
    priorityModePage: {
        priorityMode: 'Prioritätsmodus',
        explainerText: 'Wähle, ob du dich nur auf ungelesene und angeheftete Chats #fokussieren möchtest oder alles anzeigen willst, wobei die neuesten und angehefteten Chats oben stehen.',
        priorityModes: {
            default: {
                label: 'Neueste',
                description: 'Alle Chats nach Neuestem sortiert anzeigen',
            },
            gsd: {
                label: '#fokus',
                description: 'Nur ungelesene alphabetisch sortiert anzeigen',
            },
        },
    },
    focusModeUpdateModal: {
        title: 'Willkommen im #Focus-Modus!',
        prompt: (priorityModePageUrl: string) =>
            `Behalten Sie den Überblick, indem Sie nur ungelesene Chats oder Chats sehen, die Ihre Aufmerksamkeit erfordern. Keine Sorge, Sie können dies jederzeit in den <a href="${priorityModePageUrl}">Einstellungen</a> ändern.`,
    },
    inboxTabs: {
        all: 'Alle',
        todo: 'Aufgaben',
        unread: 'Ungelesen',
        markAllAsRead: 'Alle als gelesen markieren',
        markAllAsReadConfirmationPrompt: 'Möchtest du wirklich alle Chats als gelesen markieren?',
        markAllTodosAsReadConfirmationPrompt: 'Möchtest du wirklich alle offenen Chats als gelesen markieren?',
    },
    reportDetailsPage: {
        inWorkspace: (policyName: string) => `in ${policyName}`,
        generatingPDF: 'PDF erstellen',
        waitForPDF: 'Bitte warten, während wir das PDF erstellen.',
        errorPDF: 'Beim Versuch, Ihre PDF zu erstellen, ist ein Fehler aufgetreten',
        successPDF: 'Dein PDF wurde erstellt! Falls es nicht automatisch heruntergeladen wurde, verwende die Schaltfläche unten.',
        goToRoom: 'Zum Raum gehen',
    },
    reportDescriptionPage: {
        roomDescription: 'Zimmerbeschreibung',
        roomDescriptionOptional: 'Zimmerbeschreibung (optional)',
        explainerText: 'Legen Sie eine benutzerdefinierte Beschreibung für den Raum fest.',
    },
    groupChat: {
        lastMemberTitle: 'Achtung!',
        lastMemberWarning: 'Da du die letzte Person hier bist, wird dieser Chat für alle Mitglieder unzugänglich, wenn du gehst. Bist du sicher, dass du den Chat verlassen möchtest?',
        defaultReportName: (displayName: string) => `Gruppenchat von ${displayName}`,
    },
    languagePage: {
        language: 'Sprache',
        aiGenerated: 'Die Übersetzungen für diese Sprache werden automatisch erzeugt und können Fehler enthalten.',
    },
    themePage: {
        theme: 'Design',
        themes: {
            dark: {
                label: 'Dunkel',
            },
            light: {
                label: 'Hell',
            },
            system: {
                label: 'Geräteeinstellungen verwenden',
            },
        },
        highContrastMode: 'Hoher Kontrast',
        enableHighContrast: 'Hohen Kontrast aktivieren',
        disableHighContrast: 'Hohen Kontrast deaktivieren',
        chooseThemeBelowOrSync: 'Wählen Sie unten ein Design aus oder synchronisieren Sie es mit den Einstellungen Ihres Geräts.',
    },
    termsOfUse: {
        terms: `<muted-text-xs>Durch das Einloggen stimmst du den <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Nutzungsbedingungen</a> und der <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Datenschutzerklärung</a> zu.</muted-text-xs>`,
        license: `Die Geldübermittlung wird von ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} (NMLS-ID:2017010) gemäß seinen <a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">Lizenzen</a> bereitgestellt.`,
    },
    validateCodeForm: {
        securityCodeNotReceived: 'Keinen Sicherheitscode erhalten?',
        avoidScamsMessage:
            '<strong>Vermeiden Sie Betrug. Geben Sie Ihren Code nicht an andere weiter.</strong> Unser Team wird Sie niemals anrufen, per SMS kontaktieren oder Ihnen eine E-Mail senden, um diesen Code zu erfragen.',
        enterAuthenticatorCode: 'Bitte gib deinen Authentifizierungscode ein',
        enterRecoveryCode: 'Bitte gib deinen Wiederherstellungscode ein',
        requiredWhen2FAEnabled: 'Erforderlich, wenn 2FA aktiviert ist',
        requestNewCode: ({timeRemaining}: {timeRemaining: string}) => `Fordere einen neuen Code an in <a>${timeRemaining}</a>`,
        requestNewCodeAfterErrorOccurred: 'Neuen Code anfordern',
        timeRemainingAnnouncement: ({count}: {count: number}) => ({
            one: 'Verbleibende Zeit: 1 Sekunde',
            other: `Verbleibende Zeit: ${count} Sekunden`,
        }),
        timeExpiredAnnouncement: 'Die Zeit ist abgelaufen',
        error: {
            pleaseFillSecurityCode: 'Bitte geben Sie Ihren Sicherheitscode ein',
            tooManyAttempts: 'Zu viele Versuche. Bitte versuchen Sie es später erneut.',
            incorrectSecurityCode: 'Falscher oder ungültiger Sicherheitscode. Bitte versuchen Sie es erneut oder fordern Sie einen neuen Code an.',
            pleaseFillTwoFactorAuth: 'Bitte gib deinen Zwei-Faktor-Authentifizierungscode ein',
        },
    },
    passwordForm: {
        pleaseFillOutAllFields: 'Bitte füllen Sie alle Felder aus',
        pleaseFillPassword: 'Bitte geben Sie Ihr Passwort ein',
        pleaseFillTwoFactorAuth: 'Bitte gib deinen Zwei-Faktor-Code ein',
        enterYourTwoFactorAuthenticationCodeToContinue: 'Gib deinen Zwei-Faktor-Authentifizierungscode ein, um fortzufahren',
        forgot: 'Passwort vergessen?',
        requiredWhen2FAEnabled: 'Erforderlich, wenn 2FA aktiviert ist',
        error: {
            incorrectPassword: 'Falsches Passwort. Bitte versuche es erneut.',
            incorrectLoginOrPassword: 'Falscher Login oder falsches Passwort. Bitte versuche es erneut.',
            incorrect2fa: 'Falscher Zwei-Faktor-Authentifizierungscode. Bitte versuche es erneut.',
            twoFactorAuthenticationEnabled: 'Für dieses Konto ist die Zwei-Faktor-Authentifizierung (2FA) aktiviert. Bitte melde dich mit deiner E‑Mail-Adresse oder Telefonnummer an.',
            invalidLoginOrPassword: 'Ungültiger Benutzername oder Passwort. Bitte versuche es erneut oder setze dein Passwort zurück.',
            unableToResetPassword:
                'Wir konnten Ihr Passwort nicht ändern. Dies liegt wahrscheinlich an einem abgelaufenen Link zum Zurücksetzen des Passworts in einer alten E-Mail zum Zurücksetzen. Wir haben Ihnen einen neuen Link per E-Mail geschickt, damit Sie es erneut versuchen können. Überprüfen Sie Ihren Posteingang und Ihren Spam-Ordner; die E-Mail sollte in wenigen Minuten ankommen.',
            noAccess: 'Sie haben keinen Zugriff auf diese Anwendung. Bitte fügen Sie Ihren GitHub-Benutzernamen hinzu, um Zugriff zu erhalten.',
            accountLocked: 'Dein Konto wurde nach zu vielen erfolglosen Versuchen gesperrt. Bitte versuche es in 1 Stunde erneut.',
            fallback: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es später noch einmal.',
        },
    },
    loginForm: {
        phoneOrEmail: 'Telefon oder E-Mail',
        error: {
            invalidFormatEmailLogin: 'Die eingegebene E-Mail-Adresse ist ungültig. Bitte korrigiere das Format und versuche es erneut.',
            agentSignInBlocked:
                'Agent-Konten können nicht direkt verwendet werden. Um ein Agent-Konto zu nutzen, melden Sie sich mit Ihrem eigenen Konto an und greifen Sie über Copilot darauf zu.',
        },
        cannotGetAccountDetails: 'Kontodaten konnten nicht abgerufen werden. Bitte warten Sie ein paar Minuten und versuchen Sie es erneut.',
        loginForm: 'Anmeldeformular',
        notYou: (user: string) => `Nicht ${user}?`,
    },
    onboarding: {
        welcome: 'Willkommen!',
        welcomeSignOffTitleManageTeam: 'Sobald du die Aufgaben oben abgeschlossen hast, können wir weitere Funktionen wie Genehmigungs-Workflows und Regeln erkunden!',
        welcomeSignOffTitle: 'Schön, dich kennenzulernen!',
        getStarted: 'Loslegen',
        whatsYourName: 'Wie heißt du?',
        peopleYouMayKnow: 'Prüfen Sie, ob Ihr Team in Expensify ist',
        workspaceYouMayJoin: (domain: string, email: string) =>
            `Geben Sie den an ${email} gesendeten Code ein, um zu prüfen, ob jemand von ${domain} einen Arbeitsbereich hat, dem Sie beitreten können.`,
        joinAWorkspace: 'Einem Arbeitsbereich beitreten',
        listOfWorkspaces: 'Hier ist die Liste der Arbeitsbereiche, denen Sie beitreten können.',
        skipForNow: 'Vorerst überspringen',
        workspaceMemberList: ({count, policyOwner}: {count: number; policyOwner: string}) => ({
            one: `1 Mitglied • ${policyOwner}`,
            other: `${count} Mitglieder • ${policyOwner}`,
        }),
        whereYouWork: 'Wo arbeitest du?',
        errorSelection: 'Wähle eine Option, um fortzufahren',
        purpose: {
            title: 'Was möchten Sie heute tun?',
            errorContinue: 'Bitte drücken Sie auf „Weiter“, um die Einrichtung abzuschließen',
            errorBackButton: 'Bitte beantworten Sie die Einrichtungsfragen, um die App verwenden zu können',
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: 'Treten Sie dem Unternehmensarbeitsbereich bei',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: 'Spesen bei meinem Arbeitgeber einreichen',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: 'Ausgaben meines Teams verwalten',
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: 'Ausgaben für mein Unternehmen erfassen',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: 'Meine persönlichen Ausgaben organisieren',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: 'Etwas anderes',
        },
        personalTrackGoal: {
            title: 'Was möchten Sie verfolgen?',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: 'Kosten für eine Investitionsimmobilie',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: 'Haushaltsausgaben',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: 'Ausgaben für Nebenprojekte',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: 'Etwas anderes',
            somethingElsePlaceholder: 'Was möchten Sie verfolgen?',
        },
        employees: {
            title: 'Wie viele Mitarbeitende haben Sie?',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1–4 Mitarbeitende',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5–9 Mitarbeitende',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10–50 Mitarbeitende',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51–100 Mitarbeitende',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: '101–1.000 Mitarbeitende',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: 'Mehr als 1.000 Mitarbeitende',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5–10 Mitarbeitende',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1–10 Mitarbeitende',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11–50 Mitarbeitende',
        },
        accounting: {
            title: 'Verwendest du eine Buchhaltungssoftware?',
            otherAccountingSoftware: 'Name der Software',
        },
        interestedFeatures: {
            title: 'Wähle die gewünschten Funktionen aus',
            featuresAlreadyEnabled: 'In Ihrem Workspace ist bereits Folgendes aktiviert:',
            featureYouMayBeInterestedIn: 'Aktivieren Sie zusätzliche Funktionen, die Sie interessieren könnten:',
        },
        error: {
            requiredFirstName: 'Bitte gib deinen Vornamen ein, um fortzufahren',
        },
        workEmail: {
            title: 'Wie lautet deine geschäftliche E-Mail-Adresse?',
            subtitle: 'Expensify funktioniert am besten, wenn du deine Arbeits-E-Mail verbindest.',
            explanationModal: {
                descriptionOne: 'An Belege@expensify.com zum Scannen weiterleiten',
                descriptionTwo: 'Schließe dich deinen Kolleg:innen an, die Expensify bereits nutzen',
                descriptionThree: 'Genieße ein noch individuelleres Erlebnis',
            },
            addWorkEmail: 'Arbeits-E-Mail hinzufügen',
        },
        workEmailValidation: {
            title: 'Bestätige deine Arbeits-E-Mail-Adresse',
            securityCodeSent: (workEmail: string | undefined) => `Bitte geben Sie den Sicherheitscode ein, der an ${workEmail} gesendet wurde. Er sollte in ein bis zwei Minuten ankommen.`,
        },
        workEmailValidationError: {
            publicEmail: 'Bitte gib eine gültige geschäftliche E-Mail-Adresse von einer privaten Domain ein, z. B. mitch@company.com',
            sameAsSignupEmail: 'Bitte geben Sie eine andere E-Mail-Adresse ein als die, mit der Sie sich registriert haben',
            offline: 'Wir konnten deine geschäftliche E-Mail nicht hinzufügen, da du offenbar offline bist',
        },
        mergeBlockScreen: {
            title: 'Arbeits-E-Mail konnte nicht hinzugefügt werden',
            subtitle: (workEmail: string | undefined) =>
                `Wir konnten ${workEmail} nicht hinzufügen. Bitte versuche es später in den Einstellungen erneut oder chatte mit Concierge, um Unterstützung zu erhalten.`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) =>
                `Wir konnten ${workEmail} nicht hinzufügen. Um diese Konten zusammenzuführen, melden Sie sich bitte als ${workEmail} an und gehen Sie zu Konto > Sicherheit > Konten zusammenführen, um den Vorgang abzuschließen.`,
            workAccountClosedSubtitle:
                'Das Arbeitskonto, das mit dieser E-Mail-Adresse verknüpft ist, wurde geschlossen. Bitte wenden Sie sich an Ihre Unternehmensadministratorin bzw. Ihren Unternehmensadministrator, um es zu reaktivieren, oder registrieren Sie sich mit einer anderen E-Mail-Adresse.',
            domainControlledSubtitle: (workEmail: string | undefined) => `${workEmail} ist ein domänengesteuerter Login für ein bestehendes Expensify-Konto.`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `Machen Sie eine [Probefahrt](${testDriveURL})`,
                description: ({testDriveURL}) => `[Machen Sie eine kurze Produkttour](${testDriveURL}), um zu sehen, warum Expensify der schnellste Weg ist, Ihre Spesen abzurechnen.`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `Machen Sie eine [Probefahrt](${testDriveURL})`,
                description: ({testDriveURL}) => `Machen Sie mit uns eine [Probefahrt](${testDriveURL}) und sichern Sie sich für Ihr Team *3 kostenlose Monate Expensify!*`,
            },
            addExpenseApprovalsTask: {
                title: 'Ausgabengenehmigungen hinzufügen',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *Füge Spesenfreigaben hinzu*, um die Ausgaben deines Teams zu prüfen und unter Kontrolle zu halten.

                        So geht’s:

                        1. Gehe zu *Workspaces*.
                        2. Wähle deinen Workspace aus.
                        3. Klicke auf *Weitere Funktionen*.
                        4. Aktiviere *Workflows*.
                        5. Wechsle im Workspace-Editor zu *Workflows*.
                        6. Aktiviere *Freigaben*.
                        7. Du wirst als Spesenfreigebende:r festgelegt. Sobald du dein Team einlädst, kannst du dies auf eine:n beliebige:n Admin ändern.

                        [Zu den weiteren Funktionen](${workspaceMoreFeaturesLink}).`),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[Erstelle](${workspaceConfirmationLink}) einen Workspace`,
                description: 'Erstellen Sie einen Workspace und konfigurieren Sie die Einstellungen mit Hilfe Ihrer Account Executive!',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `[Workspace] erstellen (${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *Erstelle einen Arbeitsbereich*, um Ausgaben zu verfolgen, Belege zu scannen, zu chatten und mehr.

                        1. Klicke auf *Arbeitsbereiche* > *Neuer Arbeitsbereich*.

                        *Dein neuer Arbeitsbereich ist bereit!* [Sieh ihn dir an](${workspaceSettingsLink}).`),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `Richte [Kategorien](${workspaceCategoriesLink}) ein`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *Richten Sie Kategorien ein*, damit Ihr Team Ausgaben für eine einfache Berichterstattung verschlüsseln kann.

                        1. Klicken Sie auf *Workspaces*.
                        2. Wählen Sie Ihren Workspace aus.
                        3. Klicken Sie auf *Categories*.
                        4. Deaktivieren Sie alle Kategorien, die Sie nicht benötigen.
                        5. Fügen Sie oben rechts Ihre eigenen Kategorien hinzu.

                        [Zu den Workspace-Kategorieneinstellungen](${workspaceCategoriesLink}).
                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: 'Ausgabe erstellen',
                description: Str.dedent(`
                    *Erstelle eine Ausgabe*, indem du einen Betrag eingibst oder einen Beleg einscannst.


                    1. Klicke auf die Schaltfläche *+*.
                    2. Wähle *Ausgabe erstellen*.
                    3. Gib einen Betrag ein oder scanne einen Beleg.
                    4. Füge die E-Mail-Adresse oder Telefonnummer deiner Führungskraft hinzu.
                    5. Klicke auf *Erstellen*.

                    Und schon bist du fertig!
                `),
            },
            adminSubmitExpenseTask: {
                title: 'Ausgabe erstellen',
                description: Str.dedent(`
                    *Erstelle eine Ausgabe*, indem du einen Betrag eingibst oder einen Beleg scannst.


                    1. Klicke auf die Schaltfläche *+*.
                    2. Wähle *Ausgabe erstellen*.
                    3. Gib einen Betrag ein oder scanne einen Beleg.
                    4. Bestätige die Details.
                    5. Klicke auf *Erstellen*.

                    Und schon bist du fertig!
                `),
            },
            trackExpenseTask: {
                title: 'Ausgabe erfassen',
                description: Str.dedent(`
                    *Verfolge eine Ausgabe* in jeder Währung, egal ob du eine Quittung hast oder nicht.

                    1. Klicke auf die Schaltfläche *+*.
                    2. Wähle *Ausgabe erstellen*.
                    3. Gib einen Betrag ein oder scanne eine Quittung.
                    4. Wähle deinen *persönlichen* Bereich.
                    5. Klicke auf *Erstellen*.

                    Und fertig! Ja, so einfach ist das.
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `Verbinden${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : 'zu'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'dein' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        Verbinde ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'dein' : 'bis'} ${integrationName} für automatische Spesenkodierung und Synchronisierung, die den Monatsabschluss zum Kinderspiel macht.

                        1. Klicke auf *Workspaces*.
                        2. Wähle deinen Workspace aus.
                        3. Klicke auf *Verknüpfungen*.
                        4. Suche nach ${integrationName}.
                        5. Klicke auf *Connect*.

                        [Zur Buchhaltung](${workspaceAccountingLink}).
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `[Geschäftskarten verbinden](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        Verbinde die Karten, die du bereits hast, für den automatischen Transaktionsimport, das Belegabgleichen und die Abstimmung.

                        1. Klicke auf *Workspaces*.
                        2. Wähle deinen Workspace aus.
                        3. Klicke auf *Company cards*.
                        4. Folge den Anweisungen, um deine Karten zu verbinden.

                        [Zu den Company cards](${corporateCardLink}).`),
            },
            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `[your team](${workspaceMembersLink}) einladen`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Lade dein Team* zu Expensify ein, damit alle noch heute mit der Spesenerfassung starten können.

                        1. Klicke auf *Workspaces*.
                        2. Wähle deinen Workspace aus.
                        3. Klicke auf *Members* > *Invite member*.
                        4. Gib E-Mail-Adressen oder Telefonnummern ein.
                        5. Füge eine individuelle Einladung hinzu, wenn du möchtest!

                        [Zu den Workspace-Mitgliedern](${workspaceMembersLink}).

                    `),
            },
            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `Richte [Kategorien](${workspaceCategoriesLink}) und [Tags](${workspaceTagsLink}) ein`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *Richten Sie Kategorien und Tags ein*, damit Ihr Team Ausgaben für eine einfache Berichterstattung codieren kann.

                        Importieren Sie sie automatisch, indem Sie [Ihre Buchhaltungssoftware verbinden](${workspaceAccountingLink}), oder richten Sie sie manuell in Ihren [Workspace-Einstellungen](${workspaceCategoriesLink}) ein.`),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `Richte [Tags](${workspaceTagsLink}) ein`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        Verwende Tags, um zusätzliche Ausgabendetails wie Projekte, Kunden, Standorte und Abteilungen hinzuzufügen. Wenn du mehrere Tag-Ebenen benötigst, kannst du auf den Control-Tarif upgraden.

                        1. Klicke auf *Workspaces*.
                        2. Wähle deinen Workspace aus.
                        3. Klicke auf *Weitere Funktionen*.
                        4. Aktiviere *Tags*.
                        5. Navigiere im Workspace-Editor zu *Tags*.
                        6. Klicke auf *+ Tag hinzufügen*, um eigene Tags zu erstellen.

                        [Zu den zusätzlichen Funktionen](${workspaceMoreFeaturesLink}).
                    `),
            },
            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `Laden Sie Ihre(n) [Buchhalter(in)](${workspaceMembersLink}) ein`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Laden Sie Ihre*n Steuerberater*in ein*, um in Ihrem Arbeitsbereich zusammenzuarbeiten und Ihre Geschäftsausgaben zu verwalten.

                        1. Klicken Sie auf *Workspaces*.
                        2. Wählen Sie Ihren Arbeitsbereich aus.
                        3. Klicken Sie auf *Members*.
                        4. Klicken Sie auf *Invite member*.
                        5. Geben Sie die E-Mail-Adresse Ihres*r Steuerberater*in ein.

                        [Laden Sie Ihre*n Steuerberater*in jetzt ein](${workspaceMembersLink}).`),
            },
            startChatTask: {
                title: 'Chat starten',
                description: Str.dedent(`
                    *Starte einen Chat* mit jeder Person über ihre E‑Mail-Adresse oder Telefonnummer.

                    1. Klicke auf die Schaltfläche *+*.
                    2. Wähle *Chat starten*.
                    3. Gib eine E‑Mail-Adresse oder Telefonnummer ein.

                    Wenn sie Expensify noch nicht nutzen, werden sie automatisch eingeladen.

                    Jeder Chat wird außerdem in eine E‑Mail oder SMS umgewandelt, auf die sie direkt antworten können.
                `),
            },
            splitExpenseTask: {
                title: 'Spesen aufteilen',
                description: Str.dedent(`
                    *Spalte Ausgaben* mit einer oder mehreren Personen.

                    1. Klicke auf die Schaltfläche *+*.
                    2. Wähle *Chat starten*.
                    3. Gib E-Mail-Adressen oder Telefonnummern ein.
                    4. Klicke im Chat auf die graue *+*-Schaltfläche > *Ausgabe aufteilen*.
                    5. Erstelle die Ausgabe, indem du *Manuell*, *Scan* oder *Entfernung* auswählst.

                    Du kannst bei Bedarf weitere Details hinzufügen oder sie einfach senden. So bekommst du dein Geld zurück!
                `),
            },
            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `Überprüfe deine [Workspace-Einstellungen](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        So kannst du deine Workspace-Einstellungen überprüfen und aktualisieren:
                        1. Klicke auf „Workspaces“.
                        2. Wähle deinen Workspace aus.
                        3. Überprüfe und aktualisiere deine Einstellungen.
                        [Zu deinem Workspace gehen.](${workspaceSettingsLink})`),
            },
            createReportTask: {
                title: 'Erstelle deinen ersten Bericht',
                description: Str.dedent(`
                    So erstellst du einen Bericht:

                    1. Klicke auf die Schaltfläche *+*.
                    2. Wähle *Bericht erstellen*.
                    3. Klicke auf *Ausgabe hinzufügen*.
                    4. Füge deine erste Ausgabe hinzu.

                    Und schon bist du fertig!
                `),
            },
            addWorkEmailTask: {
                title: 'Fügen Sie Ihre Arbeits-E-Mail hinzu',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. Öffnen Sie [Arbeits-E-Mail hinzufügen](${workEmailLink}).
                        2. Geben Sie Ihre geschäftliche E-Mail-Adresse ein.
                        3. Geben Sie den Code ein, den wir Ihnen per E-Mail schicken.
                        4. Wählen Sie einen Arbeitsbereich, dem Sie beitreten möchten, oder klicken Sie auf *Beitritt anfragen*, um eine Anfrage an die Eigentümerin bzw. den Eigentümer des Arbeitsbereichs zu senden.
                    `),
            },
            validateEmailTask: {
                title: 'Bestätigen Sie Ihre E-Mail-Adresse',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. Öffnen Sie [Bestätigen Sie Ihr Konto](${validateEmailLink}).
                        2. Geben Sie den Code ein, den wir an ${workEmail} gesendet haben.
                        3. Wählen Sie einen Workspace zum Beitreten aus oder klicken Sie auf *Beitritt anfragen*, um eine Anfrage an den Workspace-Inhaber zu senden.
                    `),
            },
            joinWorkspaceTask: {
                title: 'Treten Sie dem Arbeitsbereich Ihres Unternehmens bei',
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. Öffnen Sie [Einem Arbeitsbereich beitreten](${joinWorkspaceLink}).
                        2. Suchen Sie Ihr Team in der Liste. Jedes zeigt die:nen Besitzer:in und die Anzahl der Personen an, die darin sind, die größten zuerst. Klicken Sie auf *Mehr anzeigen*, wenn Sie Ihres nicht sehen.
                        3. Klicken Sie auf *Jetzt beitreten* oder auf *Beitritt anfragen*, wenn eine Admin-Genehmigung erforderlich ist.
                    `),
            },
        } satisfies Record<string, Pick<OnboardingTask, 'title' | 'description'>>,
        testDrive: {
            name: ({testDriveURL}: {testDriveURL?: string}) => (testDriveURL ? `Machen Sie eine [Probefahrt](${testDriveURL})` : 'Mach eine Probefahrt'),
            embeddedDemoIframeTitle: 'Testversion',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: 'Geld zurückzubekommen ist so einfach wie das Senden einer Nachricht. Gehen wir die Grundlagen durch.',
            onboardingPersonalSpendMessage: 'So verfolgen Sie Ihre Ausgaben mit nur wenigen Klicks.',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # Ihre kostenlose Testversion hat begonnen! Lassen Sie uns mit der Einrichtung starten.
                        👋 Hallo, ich bin Ihre Expensify Account Executive. Ich habe bereits einen Arbeitsbereich erstellt, um die Belege und Ausgaben Ihres Teams zu verwalten. Um das Beste aus Ihrer 30-tägigen kostenlosen Testversion herauszuholen, folgen Sie einfach den verbleibenden Einrichtungsschritten unten!
                    `)
                    : Str.dedent(`
                        # Ihre kostenlose Testversion hat begonnen! Lassen Sie uns mit der Einrichtung starten.
                        👋 Hallo, ich bin Ihre Expensify-Ansprechperson. Jetzt, da Sie einen Workspace erstellt haben, nutzen Sie Ihre 30-tägige kostenlose Testversion optimal, indem Sie die folgenden Schritte ausführen!
                    `),
            onboardingTrackWorkspaceMessage: 'Um das Beste aus Ihrer 30-tägigen kostenlosen Testversion zu machen, folgen Sie den verbleibenden Schritten unten:',
            onboardingChatSplitMessage: 'Rechnungen mit Freund*innen zu teilen ist so einfach wie das Senden einer Nachricht. So geht’s.',
            onboardingAdminMessage: 'Erfahre, wie du als Admin den Arbeitsbereich deines Teams verwaltest und deine eigenen Ausgaben einreichst.',
            onboardingTestDriveReceiverMessage: '*Du erhältst 3 Monate gratis! Leg unten los.*',
            onboardingJoinWorkspaceAddWorkEmailMessage:
                'Da Sie dem Workspace Ihres Unternehmens beitreten möchten, habe ich keinen eigenen für Sie erstellt. Fügen Sie Ihre geschäftliche E-Mail-Adresse hinzu, und ich prüfe, welchen Workspaces Ihres Unternehmens Sie beitreten können.',
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `Da Sie dem Workspace Ihres Unternehmens beitreten möchten, habe ich keinen eigenen für Sie erstellt. Bestätigen Sie Ihre E-Mail-Adresse, und ich prüfe, welchen Workspaces bei ${companyDomain} Sie beitreten können.`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `Da Sie dem Workspace Ihres Unternehmens beitreten möchten, habe ich keinen eigenen für Sie erstellt. Ihr Team bei ${companyDomain} ist bereits auf Expensify. [Sehen Sie sich die Workspaces an, denen Sie beitreten können.](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage:
                'Es sieht nicht so aus, als hätte Ihr Unternehmen beitretbare Arbeitsbereiche. Bitte wenden Sie sich an Ihre Verwaltungsperson und lassen Sie sich in deren Arbeitsbereich einladen.',
        },
        workspace: {
            title: 'Bleib mit einem Workspace organisiert',
            subtitle: 'Leistungsstarke Tools freischalten, um Ihr Ausgabenmanagement zu vereinfachen – alles an einem Ort. Mit einem Workspace können Sie:',
            explanationModal: {
                descriptionOne: 'Belege erfassen und organisieren',
                descriptionTwo: 'Ausgaben kategorisieren und taggen',
                descriptionThree: 'Berichte erstellen und teilen',
            },
            price: (price?: string) => `Teste es 30 Tage kostenlos und upgrade dann für nur <strong>${price ?? '5 $'}/Nutzer/Monat</strong>.`,
            createWorkspace: 'Workspace erstellen',
        },
        confirmWorkspace: {
            title: 'Workspace bestätigen',
            subtitle:
                'Erstelle einen Workspace, um Belege nachzuverfolgen, Ausgaben zu erstatten, Reisen zu verwalten, Berichte zu erstellen und mehr – alles mit der Geschwindigkeit eines Chats.',
        },
        inviteMembers: {
            title: 'Mitglieder einladen',
            subtitle: 'Füge dein Team hinzu oder lade deine Steuerberatung ein. Je mehr, desto besser!',
        },
        workEmail2FAError: 'Dieser Login gehört zu einem bestehenden Konto mit aktivierter Zwei-Faktor-Authentifizierung (2FA).',
        singleSignOnError: 'Diese Anmeldung ist ein bestehendes Konto mit aktiviertem SSO/SAML.',
    },
    featureTraining: {
        doNotShowAgain: 'Nicht mehr anzeigen',
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: 'Name darf keine Sonderzeichen enthalten',
            containsReservedWord: 'Name darf die Wörter Expensify oder Concierge nicht enthalten',
            hasInvalidCharacter: 'Name darf kein Komma oder Semikolon enthalten',
            requiredFirstName: 'Der Vorname darf nicht leer sein',
        },
    },
    privatePersonalDetails: {
        enterLegalName: 'Wie lautet Ihr gesetzlicher Name?',
        enterDateOfBirth: 'Wie ist dein Geburtsdatum?',
        enterAddress: 'Wie lautet deine Adresse?',
        enterPhoneNumber: 'Wie lautet deine Telefonnummer?',
        personalDetails: 'Persönliche Angaben',
        privateDataMessage: 'Diese Angaben werden für Reisen und Zahlungen verwendet. Sie werden niemals in deinem öffentlichen Profil angezeigt.',
        basicDetails: 'Grundlegende Angaben',
        legalName: 'Rechtlicher Name',
        legalFirstName: 'Rechtlicher Vorname',
        legalLastName: 'Rechtlicher Nachname',
        address: 'Privatadresse',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} verwendet diese Adresse für Pendlerausnahmen.`,
        error: {
            dateShouldBeBefore: (dateString: string) => `Datum muss vor dem ${dateString} liegen`,
            dateShouldBeAfter: (dateString: string) => `Datum muss nach ${dateString} liegen`,
            cannotIncludeCommaOrSemicolon: 'Name darf kein Komma oder Semikolon enthalten',
            incorrectZipFormat: (zipFormat?: string) => `Ungültiges Postleitzahlenformat${zipFormat ? `Zulässiges Format: ${zipFormat}` : ''}`,
            invalidPhoneNumber: `Bitte stelle sicher, dass die Telefonnummer gültig ist (z. B. ${CONST.EXAMPLE_PHONE_NUMBER})`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: 'Link wurde erneut gesendet',
        weSentYouSecuritySignInLink: (login: string, loginType: string) =>
            `Ich habe einen sicheren Anmeldelink an ${login} gesendet. Bitte überprüfen Sie Ihr ${loginType}, um sich anzumelden.`,
        resendLink: 'Link erneut senden',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) =>
            `Um ${secondaryLogin} zu bestätigen, senden Sie bitte den Sicherheitscode aus den Kontoeinstellungen von ${primaryLogin} erneut.`,
        noLongerHaveAccess: (primaryLogin: string) => `Wenn du keinen Zugriff mehr auf ${primaryLogin} hast, trenne bitte die Verknüpfung deiner Konten.`,
        unlink: 'Verknüpfung aufheben',
        linkSent: 'Link gesendet!',
        successfullyUnlinkedLogin: 'Sekundäres Login wurde erfolgreich getrennt!',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login: string) =>
            `Unser E-Mail-Anbieter hat E-Mails an ${login} vorübergehend aufgrund von Zustellproblemen ausgesetzt. Um Ihren Login zu entsperren, führen Sie bitte folgende Schritte aus:`,
        confirmThat: (login: string) =>
            `<strong>Bestätige, dass ${login} richtig geschrieben ist und eine echte, zustellbare E‑Mail-Adresse ist.</strong> E-Mail-Aliasse wie „expenses@domain.com“ müssen Zugriff auf ein eigenes E-Mail-Postfach haben, damit sie ein gültiger Expensify-Login sind.`,
        ensureYourEmailClient: `<strong>Stellen Sie sicher, dass Ihr E-Mail-Client E-Mails von expensify.com zulässt.</strong> Eine Anleitung zur Durchführung dieses Schrittes finden Sie <a href="${CONST.SET_NOTIFICATION_LINK}">hier</a>, eventuell benötigen Sie jedoch die Hilfe Ihrer IT-Abteilung, um Ihre E-Mail-Einstellungen zu konfigurieren.`,
        onceTheAbove: `Sobald die oben genannten Schritte abgeschlossen sind, kontaktiere bitte <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a>, um deine Anmeldung wieder freizuschalten.`,
    },
    openAppFailureModal: {
        title: 'Etwas ist schiefgelaufen ...',
        subtitle: `Wir konnten nicht alle Ihre Daten laden. Wir wurden benachrichtigt und prüfen das Problem. Wenn es weiterhin besteht, wenden Sie sich bitte an`,
        refreshAndTryAgain: 'Aktualisieren und erneut versuchen',
    },
    cloudflareChallengeModal: {
        title: 'Sicherheitsprüfung',
        body: 'Bitte schließen Sie die Prüfung ab, um fortzufahren',
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login: string) =>
            `Wir konnten SMS-Nachrichten nicht an ${login} zustellen und haben es daher vorübergehend deaktiviert. Bitte versuche, deine Nummer zu bestätigen:`,
        validationSuccess: 'Ihre Nummer wurde bestätigt! Klicken Sie unten, um einen neuen Sicherheits-Anmeldecode zu senden.',
        validationFailed: ({timeText}: {timeText: string}) =>
            timeText
                ? `Bitte hab noch etwas Geduld! Du musst ${timeText} warten, bevor du erneut versuchst, deine Nummer zu bestätigen.`
                : 'Bitte warte einen Moment, bevor du es erneut versuchst.',
    },
    welcomeSignUpForm: {
        join: 'Beitreten',
        smsConsentIntro: 'Mit der Angabe meiner Telefonnummer:',
        transactionalSMSConsent: 'Ich stimme zu, transaktionsbezogene Kontobenachrichtigungen von Expensify zu erhalten.',
        marketingSMSConsent: 'Ich stimme zu, Marketing-SMS von Expensify zu erhalten.',
        termsWithSMSRates: `<muted-text-xs>Durch das Einloggen stimmst du den <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Nutzungsbedingungen</a> und der <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Datenschutzerklärung</a> zu. Es können die üblichen Gebühren für Nachrichten und Daten anfallen. Die Nachrichtenhäufigkeit variiert. Antworte HELP, um Hilfe zu erhalten. Antworte STOP, um dich abzumelden.</muted-text-xs>`,
    },
    detailsPage: {
        localTime: 'Ortszeit',
    },
    newChatPage: {startGroup: 'Gruppe starten', addToGroup: 'Zur Gruppe hinzufügen', addUserToGroup: (username: string) => `${username} zur Gruppe hinzufügen`},
    yearPickerPage: {
        year: 'Jahr',
        selectYear: 'Bitte ein Jahr auswählen',
    },
    notFound: {
        chatYouLookingForCannotBeFound: 'Der Chat, den du suchst, kann nicht gefunden werden.',
        getMeOutOfHere: 'Hol mich hier raus',
        iouReportNotFound: 'Die gesuchten Zahlungsdetails konnten nicht gefunden werden.',
        notHere: 'Hm … es ist nicht hier',
        pageNotFound: 'Ups, diese Seite konnte nicht gefunden werden',
        noAccess: 'Dieser Chat oder diese Ausgabe wurde möglicherweise gelöscht oder du hast keinen Zugriff darauf.\n\nBei Fragen wende dich bitte an concierge@expensify.com',
        goBackHome: 'Zurück zur Startseite',
        commentYouLookingForCannotBeFound: 'Der Kommentar, den du suchst, kann nicht gefunden werden.',
        goToChatInstead: 'Wechsle stattdessen zum Chat.',
        contactConcierge: 'Bei Fragen wende dich bitte an concierge@expensify.com',
    },
    errorPage: {
        title: ({isBreakLine}: {isBreakLine: boolean}) => `Ups ... ${isBreakLine ? '\n' : ''}Etwas ist schiefgelaufen`,
        subtitle: 'Ihre Anfrage konnte nicht abgeschlossen werden. Bitte versuchen Sie es später noch einmal.',
        wrongTypeSubtitle: 'Diese Suche ist ungültig. Versuche, deine Suchkriterien anzupassen.',
    },
    statusPage: {
        status: 'Status',
        statusExplanation: 'Legen Sie Ihren Status mit einem Emoji und einer optionalen Nachricht fest.',
        today: 'Heute',
        clearStatus: 'Status löschen',
        save: 'Speichern',
        message: 'Nachricht',
        timePeriods: {
            never: 'Nie',
            thirtyMinutes: '30 Minuten',
            oneHour: '1 Stunde',
            afterToday: 'Heute',
            afterWeek: 'Eine Woche',
            custom: 'Benutzerdefiniert',
        },
        untilTomorrow: 'Bis morgen',
        untilTime: (time: string) => `Bis ${time}`,
        date: 'Datum',
        time: 'Zeit',
        clearAfter: 'Nach Ablauf löschen',
        whenClearStatus: 'Wann sollen wir deinen Status zurücksetzen?',
        setVacationDelegate: `Lege eine Vertretung für den Urlaub fest, die Berichte in deiner Abwesenheit in deinem Namen genehmigt.`,
        cannotSetVacationDelegate: `Du kannst keinen Urlaubsvertreter festlegen, da du derzeit der Vertreter für die folgenden Mitglieder bist:`,
        addVacationDelegate: 'Urlaubsvertretung hinzufügen',
        vacationDelegateError: 'Beim Aktualisieren Ihrer Vertretung im Urlaub ist ein Fehler aufgetreten.',
        asVacationDelegate: (nameOrEmail: string) => `als Urlaubsvertretung von ${nameOrEmail}`,
        toAsVacationDelegate: (submittedToName: string, vacationDelegateName: string) => `an ${submittedToName} als Urlaubsvertretung für ${vacationDelegateName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate: string) =>
                `<strong>${delegate}</strong> ist kein Mitglied der unten aufgeführten Arbeitsbereiche. Admins der Arbeitsbereiche, die Sie nicht verwalten, werden gebeten, die Person hinzuzufügen.`,
            notAMemberInviteThemNow: (delegate: string) => `<strong>${delegate}</strong> ist kein Mitglied der unten aufgeführten Arbeitsbereiche. Möchten Sie die Person jetzt einladen?`,
            notAMemberMixed: (delegate: string) =>
                `<strong>${delegate}</strong> ist kein Mitglied der unten aufgeführten Arbeitsbereiche. Admins der Arbeitsbereiche, die Sie nicht verwalten, werden gebeten, die Person hinzuzufügen. Möchten Sie die Person jetzt zu den Arbeitsbereichen einladen, in denen Sie Admin sind?`,
            youAreAMemberOf: 'Sie sind Mitglied dieser Arbeitsbereiche:',
            youAreAnAdminOf: 'Sie sind Admin dieser Arbeitsbereiche:',
            chooseDelegate: 'Vertretung auswählen',
            clearAfterRecommended: 'Löschen nach (empfohlen)',
            willClearOn: (date: string) => `Die Urlaubsvertretung wird am ${date} entfernt`,
            until: (date: string) => `Bis ${date}`,
            removeDelegate: 'Urlaubsvertretung entfernen',
            unsupportedTimezone: 'Ein Löschdatum kann nicht festgelegt werden, weil die Zeitzone im Profil nicht erkannt wird. Aktualisiere die Zeitzone im Profil und versuche es erneut.',
            unsupportedMemberTimezone:
                'Ein Löschdatum kann nicht festgelegt werden, weil die Zeitzone im Profil dieses Mitglieds nicht erkannt wird. Bitte das Mitglied, die Zeitzone in seinem Profil zu aktualisieren, oder entferne das Löschdatum.',
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}, abgeschlossen`,
    stepCounter: (step: number, total?: number, text?: string) => {
        let result = `Schritt ${step}`;
        if (total) {
            result = `${result} of ${total}`;
        }
        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: 'Bankdaten',
        confirmBankInfo: 'Bankdaten bestätigen',
        manuallyAdd: 'Füge dein Bankkonto manuell hinzu',
        letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
        accountEnding: 'Konto mit Endziffern',
        thisBankAccount: 'Dieses Bankkonto wird für Geschäftszahlungen in deinem Workspace verwendet',
        accountNumber: 'Kontonummer',
        routingNumber: 'Routing-Nummer',
        chooseAnAccountBelow: 'Wähle unten ein Konto aus',
        addBankAccount: 'Bankkonto hinzufügen',
        chooseAnAccount: 'Konto auswählen',
        connectOnlineWithPlaid: 'Melde dich bei deiner Bank an',
        connectManually: 'Manuell verbinden',
        desktopConnection:
            'Hinweis: Um eine Verbindung mit Chase, Wells Fargo, Capital One oder Bank of America herzustellen, klicke bitte hier, um diesen Vorgang in einem Browser abzuschließen.',
        yourDataIsSecure: 'Ihre Daten sind sicher',
        toGetStarted: 'Fügen Sie ein Bankkonto hinzu, um Ausgaben zu erstatten, Expensify Karten auszugeben, Rechnungszahlungen zu erhalten und Rechnungen zentral zu bezahlen.',
        plaidBodyCopy: 'Geben Sie Ihren Mitarbeitenden eine einfachere Möglichkeit, Firmenausgaben zu bezahlen – und erstattet zu bekommen.',
        checkHelpLine: 'Ihre Bankleitzahl und Kontonummer finden Sie auf einem Scheck für dieses Konto.',
        bankAccountPurposeTitle: 'Was möchten Sie mit Ihrem Bankkonto machen?',
        getReimbursed: 'Erstattung erhalten',
        getReimbursedDescription: 'Vom Arbeitgeber oder anderen',
        makePayments: 'Geschäftszahlungen tätigen',
        makePaymentsDescription: 'Spesen bezahlen oder Expensify Karten ausgeben',
        hasPhoneLoginError: (contactMethodRoute: string) =>
            `Um ein Bankkonto zu verknüpfen, bitte <a href="${contactMethodRoute}">füge eine E-Mail-Adresse als deine primäre Anmeldung hinzu</a> und versuche es erneut. Du kannst deine Telefonnummer als sekundäre Anmeldung hinzufügen.`,
        hasBeenThrottledError: 'Beim Hinzufügen Ihres Bankkontos ist ein Fehler aufgetreten. Bitte warten Sie ein paar Minuten und versuchen Sie es erneut.',
        hasCurrencyError: (workspaceRoute: string) =>
            `Ups! Es scheint, dass die Währung deines Arbeitsbereichs auf eine andere Währung als USD eingestellt ist. Um fortzufahren, gehe bitte zu <a href="${workspaceRoute}">deinen Arbeitsbereichseinstellungen</a>, stelle sie auf USD ein und versuche es erneut.`,
        bbaAdded: 'Geschäftsbankkonto hinzugefügt!',
        bbaAddedDescription: 'Es ist bereit, für Zahlungen verwendet zu werden.',
        lockedBankAccount: 'Gesperrtes Bankkonto',
        unlockBankAccount: 'Bankkonto entsperren',
        youCantPayThis: `Du kannst diesen Bericht nicht bezahlen, weil du ein <a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">gesperrtes Bankkonto</a> hast. Tippe unten und der Concierge hilft dir bei den nächsten Schritten zur Entsperrung.`,
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Expensify Business Bank Account ${maskedAccountNumber}</h1><p>Vielen Dank für Ihre Anfrage zur Entsperrung Ihres Bankkontos. Auszahlungsanfragen können aufgrund unzureichender Deckung oder weil das Bankkonto nicht für Lastschriften aktiviert wurde, abgelehnt werden. Wir werden Ihren Fall prüfen und uns bei Ihnen melden, falls wir weitere Informationen zur Lösung dieses Problems benötigen.</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Expensify Business Bank Account ${maskedAccountNumber}\nVielen Dank für Ihre Anfrage zur Entsperrung Ihres Bankkontos. Auszahlungsanfragen können aufgrund unzureichender Deckung oder weil das Bankkonto nicht für Lastschriften aktiviert wurde, abgelehnt werden. Wir werden Ihren Fall prüfen und uns bei Ihnen melden, falls wir weitere Informationen zur Lösung dieses Problems benötigen.`,
        error: {
            youNeedToSelectAnOption: 'Bitte wählen Sie eine Option, um fortzufahren',
            noBankAccountAvailable: 'Leider ist kein Bankkonto verfügbar',
            noBankAccountSelected: 'Bitte wähle ein Konto aus',
            taxID: 'Bitte geben Sie eine gültige Steueridentifikationsnummer ein',
            website: 'Bitte eine gültige Website eingeben',
            zipCode: `Bitte gib eine gültige Postleitzahl im folgenden Format ein: ${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}`,
            phoneNumber: 'Bitte gib eine gültige Telefonnummer ein',
            email: 'Bitte gib eine gültige E-Mail-Adresse ein',
            companyName: 'Bitte gib einen gültigen Unternehmensnamen ein',
            addressCity: 'Bitte eine gültige Stadt eingeben',
            addressStreet: 'Bitte gib eine gültige Straßenadresse ein',
            physicalAddressRequired: 'Eine physische Adresse ist erforderlich. Postfächer und Postweiterleitungsdienste werden nicht akzeptiert.',
            addressState: 'Bitte wähle einen gültigen Bundesstaat aus',
            incorporationDateFuture: 'Das Gründungsdatum darf nicht in der Zukunft liegen',
            incorporationState: 'Bitte wähle einen gültigen Bundesstaat aus',
            industryCode: 'Bitte geben Sie einen gültigen Branchenschlüssel mit sechs Ziffern ein',
            restrictedBusiness: 'Bitte bestätigen Sie, dass das Unternehmen nicht auf der Liste der eingeschränkten Unternehmen steht.',
            routingNumber: 'Bitte geben Sie eine gültige Bankleitzahl ein',
            accountNumber: 'Bitte eine gültige Kontonummer eingeben',
            routingAndAccountNumberCannotBeSame: 'Bankleitzahl und Kontonummer dürfen nicht identisch sein',
            companyType: 'Bitte wähle einen gültigen Unternehmenstyp aus',
            tooManyAttempts:
                'Aufgrund einer hohen Anzahl von Anmeldeversuchen wurde diese Option für 24 Stunden deaktiviert. Bitte versuche es später erneut oder gib die Details stattdessen manuell ein.',
            address: 'Bitte gib eine gültige Adresse ein',
            dob: 'Bitte wähle ein gültiges Geburtsdatum aus',
            age: 'Muss über 18 Jahre alt sein',
            ssnLast4: 'Bitte gib die letzten 4 gültigen Ziffern der Sozialversicherungsnummer ein',
            firstName: 'Bitte gib einen gültigen Vornamen ein',
            lastName: 'Bitte gib einen gültigen Nachnamen ein',
            noDefaultDepositAccountOrDebitCardAvailable: 'Bitte fügen Sie ein Standard-Einzahlungskonto oder eine Debitkarte hinzu',
            validationAmounts: 'Die von Ihnen eingegebenen Validierungsbeträge sind falsch. Bitte prüfen Sie Ihren Kontoauszug noch einmal und versuchen Sie es erneut.',
            ownershipPercentage: 'Bitte gib eine gültige Prozentzahl ein',
            deletePaymentBankAccount:
                'Dieses Bankkonto kann nicht gelöscht werden, da es für Zahlungen mit der Expensify Karte verwendet wird. Wenn Sie dieses Konto trotzdem löschen möchten, wenden Sie sich bitte an Concierge.',
            sameDepositAndWithdrawalAccount: 'Die Einzahlungs- und Auszahlungskonten sind identisch.',
        },
        unlockAlreadyRequestedTitle: 'Anfrage bereits eingereicht',
        unlockAlreadyRequestedDescription: 'Ihre Anfrage zur Entsperrung dieses Bankkontos wurde bereits gesendet. Concierge meldet sich bei Ihnen, falls noch etwas benötigt wird.',
    },
    listField: {
        editItem: ({name}: {name: string}) => `${name} bearbeiten`,
        removeItem: ({name}: {name: string}) => `${name} entfernen`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `Beispiel: ${example}`,
        fileCount: ({count}: {count: number}) => ({
            one: '1 Datei',
            other: `${count} Dateien`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `Muss mindestens ${minLength} Zeichen lang sein`,
            invalidFormat: ({example}: {example?: string}) => (example ? `Ungültiges Format. Beispiel: ${example}` : 'Ungültiges Format'),
            invalidOption: 'Wähle eine der verfügbaren Optionen',
            outOfRange: ({min, max}: {min: number; max: number}) => `Gib einen Wert zwischen ${min} und ${max} ein`,
            tooFewItems: ({min}: {min: number}) => `Füge mindestens ${min} hinzu`,
            tooManyItems: ({max}: {max: number}) => `Füge höchstens ${max} hinzu`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}, ${field}: ${error}`,
        },
        uploadFile: 'Datei hochladen',
        selectDocumentToUpload: 'Dokument zum Hochladen auswählen',
        addItem: ({item}: {item: string}) => `${item} hinzufügen`,
        removeItemTitle: ({item}: {item: string}) => `${item} entfernen?`,
        removeItemPrompt: ({name}: {name: string}) => `Möchtest du ${name} wirklich entfernen?`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `${label} mit der Endung ${ending}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item} ${number}`,
        questionsChanged: 'Die Fragen auf dieser Seite haben sich geändert',
        onFile: 'Vorhanden',
        continueOffline: {
            title: 'Sie können offline nicht fortfahren',
            prompt: 'Zum Ausfüllen dieses Formulars wird eine Internetverbindung benötigt. Keine Sorge, wir speichern Ihren Fortschritt und Sie können fortfahren, sobald Sie wieder online sind.',
            saveForLater: 'Speichern und später ausfüllen',
            progressSaved: 'Ihr Fortschritt wurde gespeichert',
            promptWithSensitiveAnswers:
                'Für das Ausfüllen dieses Formulars ist eine Internetverbindung erforderlich. Wir speichern Ihren Fortschritt, damit Sie weitermachen können, sobald Sie wieder online sind. Zu Ihrer Sicherheit werden vertrauliche Angaben nicht gespeichert und müssen erneut eingegeben werden.',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'Der SWIFT/BIC muss 8 oder 11 Zeichen lang sein, mit 6 Buchstaben gefolgt von 2 oder 5 Buchstaben oder Ziffern.',
        countrySelectionStepHeader: 'Wo befindet sich dein Bankkonto?',
        accountDetailsStepHeader: 'Wie lauten deine Kontodetails?',
        accountTypeStepHeader: 'Was für ein Konto ist das?',
        bankInformationStepHeader: 'Wie lauten deine Bankdaten?',
        accountHolderInformationStepHeader: 'Wie lauten die Angaben zur kontoinhabenden Person?',
        howDoWeProtectYourData: 'Wie schützen wir Ihre Daten?',
        currencyHeader: 'In welcher Währung ist Ihr Bankkonto?',
        confirmationStepHeader: 'Überprüfe deine Angaben.',
        confirmationStepSubHeader: 'Prüfen Sie die untenstehenden Angaben sorgfältig und aktivieren Sie das Kontrollkästchen für die Bedingungen, um zu bestätigen.',
        toGetStarted: 'Fügen Sie ein persönliches Bankkonto hinzu, um Erstattungen zu erhalten, Rechnungen zu bezahlen oder die Expensify Wallet zu aktivieren.',
        updatePersonalInfo: 'Bankkonto aktualisieren',
        updatePersonalInfoFailure: 'Die Bankkontoinformationen konnten nicht aktualisiert werden. Bitte versuchen Sie es später erneut.',
        updateSuccessTitle: 'Bankkonto aktualisiert!',
        updateSuccessHeader: 'Bankkonto aktualisiert',
        updateSuccessMessage: 'Glückwunsch, dein Bankkonto ist eingerichtet und bereit, Rückerstattungen zu empfangen.',
        bankDetails: 'Bankdaten',
        accountHolderDetails: 'Kontoinhaberangaben',
        notices: {
            katakanaName:
                'Geben Sie Ihren Namen genau so ein, wie er auf Ihrem japanischen Bankkonto erscheint. Er wird normalerweise in カタカナ (Katakana) geschrieben. Eine Abweichung kann Ihre Zahlung verzögern oder zu einer Ablehnung führen.',
            alipayRecipients: 'Nur Empfänger mit Wohnsitz in Festlandchina, Hongkong oder Macao können über Alipay bezahlt werden.',
            alipayLimits:
                'Alipay kann bis zu 50.000 CNY pro Zahlung und zwischen 300.000 und 600.000 CNY pro Jahr empfangen. Monatliche Limits für die Anzahl der Zahlungen können je nach Verwendungszweck der Zahlung ebenfalls gelten.',
            malaysianNonResidentLimit:
                'Nichtansässige mit einem Bankkonto in Malaysia können nur 10.000 Malaysische Ringgit pro Tag empfangen. Eine Zahlung über diesem Limit kann dazu führen, dass Ihre Bank Ihr Konto schließt.',
        },
    },
    addPersonalBankAccountPage: {
        enterPassword: 'Expensify-Passwort eingeben',
        alreadyAdded: 'Dieses Konto wurde bereits hinzugefügt.',
        chooseAccountLabel: 'Konto',
        successTitle: 'Persönliches Bankkonto hinzugefügt!',
        successMessage: 'Glückwunsch, dein Bankkonto ist eingerichtet und bereit, Erstattungen zu empfangen.',
        bankAccountAddedTitle: 'Bankkonto hinzugefügt!',
        bankAccountAddedMessage: 'Glückwunsch, Ihr persönliches Bankkonto ist eingerichtet und bereit, Rückerstattungen zu erhalten.',
    },
    attachmentView: {
        unknownFilename: 'Unbekannter Dateiname',
        passwordRequired: 'Bitte ein Passwort eingeben',
        passwordIncorrect: 'Falsches Passwort. Bitte versuche es erneut.',
        failedToLoadPDF: 'PDF-Datei konnte nicht geladen werden',
        pdfPasswordForm: {
            title: 'Passwortgeschützte PDF',
            infoText: 'Dieses PDF ist passwortgeschützt.',
            beforeLinkText: 'Bitte',
            linkText: 'Gib das Passwort ein',
            afterLinkText: 'um sie anzuzeigen.',
            formLabel: 'PDF anzeigen',
        },
        attachmentNotFound: 'Anhang nicht gefunden',
        loadTimedOut: 'Dieses Bild lädt zu lange.',
        retry: 'Wiederholen',
    },
    messages: {
        errorMessageInvalidPhone: `Bitte gib eine gültige Telefonnummer ohne Klammern oder Bindestriche ein. Wenn du außerhalb der USA bist, füge bitte deine Ländervorwahl hinzu (z. B. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
        errorMessageInvalidEmail: 'Ungültige E-Mail',
        userIsAlreadyMember: (login: string, name: string) => `${login} ist bereits Mitglied von ${name}`,
        userIsAlreadyAnAdmin: (login: string, name: string) => `${login} ist bereits Administrator*in von ${name}`,
    },
    onfidoStep: {
        acceptTerms: 'Indem Sie mit der Anfrage zur Aktivierung Ihres Expensify Wallets fortfahren, bestätigen Sie, dass Sie dies gelesen haben, verstehen und akzeptieren',
        facialScan: 'Richtlinie und Einverständniserklärung zur Gesichtserfassung von Onfido',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Onfidos Richtlinie und Einverständniserklärung zur Gesichtserkennung</a>, <a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>Datenschutz</a> und <a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>Nutzungsbedingungen</a>.</muted-text-micro>`,
        verifyIdentity: 'Identität bestätigen',
        letsVerifyIdentity: 'Lass uns deine Identität bestätigen',
        butFirst: `Aber zuerst das Langweilige. Lies dir im nächsten Schritt den Rechtstext durch und klicke auf „Akzeptieren“, wenn du bereit bist.`,
        genericError: 'Bei der Verarbeitung dieses Schritts ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        cameraPermissionsNotGranted: 'Kamerazugriff aktivieren',
        cameraRequestMessage: 'Wir benötigen Zugriff auf deine Kamera, um die Bankkontoverifizierung abzuschließen. Bitte aktiviere dies unter Einstellungen > New Expensify.',
        microphonePermissionsNotGranted: 'Mikrofonzugriff aktivieren',
        microphoneRequestMessage: 'Wir benötigen Zugriff auf dein Mikrofon, um die Bankkontoverifizierung abzuschließen. Bitte aktiviere es über Einstellungen > New Expensify.',
        originalDocumentNeeded: 'Bitte lade ein Originalfoto deines Ausweises hoch und nicht einen Screenshot oder einen Scan.',
        documentNeedsBetterQuality:
            'Ihr Ausweis scheint beschädigt zu sein oder es fehlen Sicherheitsmerkmale. Bitte laden Sie ein Originalbild eines unbeschädigten Ausweises hoch, der vollständig sichtbar ist.',
        imageNeedsBetterQuality: 'Es gibt ein Problem mit der Bildqualität deines Ausweises. Bitte lade ein neues Bild hoch, auf dem dein gesamter Ausweis deutlich zu sehen ist.',
        selfieIssue: 'Mit deinem Selfie/Video stimmt etwas nicht. Bitte lade ein aktuelles Selfie/Video hoch.',
        selfieNotMatching: 'Dein Selfie/Video stimmt nicht mit deinem Ausweis überein. Bitte lade ein neues Selfie/Video hoch, auf dem dein Gesicht gut zu erkennen ist.',
        selfieNotLive: 'Dein Selfie/Video scheint kein Live-Foto/-Video zu sein. Bitte lade ein Live-Selfie/-Video hoch.',
    },
    additionalDetailsStep: {
        headerTitle: 'Zusätzliche Details',
        helpText: 'Wir müssen die folgenden Informationen bestätigen, bevor du mit deinem Wallet Geld senden und empfangen kannst.',
        helpTextIdologyQuestions: 'Wir müssen dir nur noch ein paar weitere Fragen stellen, um deine Identität endgültig zu bestätigen.',
        helpLink: 'Erfahre mehr darüber, warum wir das benötigen.',
        legalFirstNameLabel: 'Rechtlicher Vorname',
        legalMiddleNameLabel: 'Zweiter Vorname laut Ausweis',
        legalLastNameLabel: 'Rechtlicher Nachname',
        selectAnswer: 'Bitte wähle eine Antwort aus, um fortzufahren',
        ssnFull9Error: 'Bitte eine gültige neunstellige Sozialversicherungsnummer eingeben',
        needSSNFull9: 'Wir können Ihre Sozialversicherungsnummer (SSN) nicht verifizieren. Bitte geben Sie alle neun Ziffern Ihrer SSN ein.',
        weCouldNotVerify: 'Wir konnten nicht verifizieren',
        pleaseFixIt: 'Bitte korrigiere diese Angaben, bevor du fortfährst',
        failedKYCMessage: ({conciergeEmail}: {conciergeEmail: string}) =>
            `Wir konnten Ihre Identität nicht verifizieren. Bitte versuchen Sie es später erneut oder wenden Sie sich an <a href="mailto:${conciergeEmail}">${conciergeEmail}</a>, wenn Sie Fragen haben.`,
    },
    termsStep: {
        headerTitle: 'Bedingungen und Gebühren',
        headerTitleRefactor: 'Gebühren und Bedingungen',
        haveReadAndAgreePlain: 'Ich habe die Informationen gelesen und bin damit einverstanden, elektronische Hinweise zu erhalten.',
        haveReadAndAgree: `Ich habe die <a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">elektronischen Hinweise</a> gelesen und stimme zu, sie zu erhalten.`,
        agreeToThePlain: 'Ich stimme der Datenschutz- und Wallet-Vereinbarung zu.',
        agreeToThe: (walletAgreementUrl: string) =>
            `Ich stimme der <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Datenschutzerklärung</a> und der <a href="${walletAgreementUrl}">Wallet-Vereinbarung</a> zu.`,
        enablePayments: 'Zahlungen aktivieren',
        monthlyFee: 'Monatliche Gebühr',
        inactivity: 'Inaktivität',
        noOverdraftOrCredit: 'Keine Überziehungs- oder Kreditfunktion.',
        electronicFundsWithdrawal: 'Elektronische Lastschrift',
        standard: 'Standard',
        reviewTheFees: 'Sieh dir einige Gebühren an.',
        checkTheBoxes: 'Bitte kreuzen Sie die Kästchen unten an.',
        agreeToTerms: 'Stimme den Bedingungen zu und du bist startklar!',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram: string) => `Die Expensify-Wallet wird von ${walletProgram} herausgegeben.`,
            perPurchase: 'Pro Einkauf',
            atmWithdrawal: 'Geldautomat-Abhebung',
            cashReload: 'Bargeldaufladung',
            inNetwork: 'im Netzwerk',
            outOfNetwork: 'außerhalb des Netzwerks',
            atmBalanceInquiry: 'Geldautomaten-Saldoabfrage (im Netzwerk oder außerhalb des Netzwerks)',
            customerService: 'Kundendienst (automatisiert oder Live-Agent)',
            inactivityAfterTwelveMonths: 'Inaktivität (nach 12 Monaten ohne Transaktionen)',
            weChargeOneFee: 'Wir berechnen 1 andere Art von Gebühr. Diese ist:',
            fdicInsurance: 'Ihre Guthaben sind für eine FDIC-Versicherung berechtigt.',
            generalInfo: `Allgemeine Informationen zu Prepaid-Konten finden Sie unter <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>.`,
            conditionsDetails: `Details und Bedingungen zu allen Gebühren und Dienstleistungen finden Sie unter <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> oder telefonisch unter +1 833-400-0904.`,
            electronicFundsWithdrawalInstant: 'Elektronische Abbuchung (sofort)',
            electronicFundsInstantFeeMin: (amount: string) => `(Min. ${amount})`,
        },
        longTermsForm: {
            listOfAllFees: 'Eine Liste aller Expensify-Wallet-Gebühren',
            typeOfFeeHeader: 'Alle Gebühren',
            feeAmountHeader: 'Betrag',
            moreDetailsHeader: 'Details',
            openingAccountTitle: 'Kontoeröffnung',
            openingAccountDetails: 'Für die Kontoeröffnung fällt keine Gebühr an.',
            monthlyFeeDetails: 'Es gibt keine monatliche Gebühr.',
            customerServiceTitle: 'Kundenservice',
            customerServiceDetails: 'Es fallen keine Servicegebühren für Kunden an.',
            inactivityDetails: 'Es gibt keine Inaktivitätsgebühr.',
            sendingFundsTitle: 'Geld an eine andere Kontoinhaber*in senden',
            sendingFundsDetails: 'Es fällt keine Gebühr an, wenn du mit deinem Guthaben, Bankkonto oder deiner Debitkarte Geld an eine andere Kontoinhaber*in sendest.',
            electronicFundsStandardDetails:
                'Für Überweisungen von deinem Expensify Wallet auf dein Bankkonto mit der Standardoption fällt keine Gebühr an. Diese Überweisung wird normalerweise innerhalb von 1–3 Werktagen abgeschlossen.',
            electronicFundsInstantDetails: (percentage: string, amount: string) =>
                'Für das Überweisen von Geld von deinem Expensify-Wallet auf deine verknüpfte Debitkarte über die Option „Sofortüberweisung“ fällt eine Gebühr an. Diese Überweisung wird in der Regel innerhalb weniger Minuten abgeschlossen.' +
                `Die Gebühr beträgt ${percentage}% des Überweisungsbetrags (mit einer Mindestgebühr von ${amount}).`,
            fdicInsuranceBancorp: (amount: string) =>
                `Ihre Gelder sind für eine FDIC-Versicherung berechtigt. Ihre Gelder werden bei oder an ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, ein durch die FDIC versichertes Institut, gehalten oder übertragen.` +
                `Sobald sie dort sind, sind Ihre Gelder bis zu ${amount} durch die FDIC versichert, falls ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK} ausfällt, sofern bestimmte Anforderungen an die Einlagensicherung erfüllt sind und Ihre Karte registriert ist. Einzelheiten finden Sie unter ${CONST.TERMS.FDIC_PREPAID}.`,
            contactExpensifyPayments: `Kontaktieren Sie ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} telefonisch unter +1 833-400-0904, per E-Mail an ${CONST.EMAIL.CONCIERGE} oder melden Sie sich bei ${CONST.NEW_EXPENSIFY_URL} an.`,
            generalInformation: `Allgemeine Informationen zu Prepaid-Konten finden Sie unter ${CONST.TERMS.CFPB_PREPAID}. Wenn Sie eine Beschwerde zu einem Prepaid-Konto haben, rufen Sie das Consumer Financial Protection Bureau unter 1-855-411-2372 an oder besuchen Sie ${CONST.TERMS.CFPB_COMPLAINT}.`,
            printerFriendlyView: 'Druckfreundliche Version anzeigen',
            automated: 'Automatisiert',
            liveAgent: 'Live-Agent',
            instant: 'Sofort',
            electronicFundsInstantFeeMin: (amount: string) => `Mind. ${amount}`,
        },
    },
    activateStep: {
        headerTitle: 'Zahlungen aktivieren',
        activatedTitle: 'Wallet aktiviert!',
        activatedMessage: 'Glückwunsch, deine Wallet ist eingerichtet und bereit für Zahlungen.',
        checkBackLaterTitle: 'Nur eine Minute …',
        checkBackLaterMessage: 'Wir prüfen Ihre Angaben noch. Bitte schauen Sie später noch einmal vorbei.',
        continueToPayment: 'Weiter zur Zahlung',
        continueToTransfer: 'Mit Überweisung fortfahren',
    },
    companyStep: {
        headerTitle: 'Unternehmensinformationen',
        subtitle: 'Fast geschafft! Aus Sicherheitsgründen müssen wir einige Angaben bestätigen:',
        legalBusinessName: 'Rechtlicher Firmenname',
        companyWebsite: 'Firmenwebsite',
        taxIDNumber: 'Steueridentifikationsnummer',
        taxIDNumberPlaceholder: '9 Ziffern',
        companyType: 'Unternehmensart',
        incorporationDate: 'Gründungsdatum',
        incorporationState: 'Gründungsstaat',
        industryClassificationCode: 'Branchenklassifizierungscode',
        confirmCompanyIsNot: 'Ich bestätige, dass dieses Unternehmen nicht auf der',
        listOfRestrictedBusinesses: 'Liste der eingeschränkten Unternehmen',
        incorporationDatePlaceholder: 'Startdatum (yyyy-mm-dd)',
        incorporationTypes: {
            LLC: 'LLC (Limited Liability Company)',
            CORPORATION: 'Unternehmen',
            PARTNERSHIP: 'Partnerschaft',
            COOPERATIVE: 'Genossenschaft',
            SOLE_PROPRIETORSHIP: 'Einzelunternehmen',
            OTHER: 'Sonstiges',
        },
        industryClassification: 'Unter welcher Branche ist das Unternehmen eingestuft?',
        industryClassificationCodePlaceholder: 'Nach Branchencode suchen',
    },
    requestorStep: {
        headerTitle: 'Persönliche Angaben',
        learnMore: 'Mehr erfahren',
        isMyDataSafe: 'Sind meine Daten sicher?',
    },
    personalInfoStep: {
        personalInfo: 'Persönliche Daten',
        enterYourLegalFirstAndLast: 'Wie lautet Ihr gesetzlicher Name?',
        legalFirstName: 'Rechtlicher Vorname',
        legalLastName: 'Rechtlicher Nachname',
        legalName: 'Rechtlicher Name',
        legalNameSubtitle: 'Bitte geben Sie Ihren vollständigen rechtlichen Namen ein, wie er in Ihrem Ausweis erscheint.',
        enterYourDateOfBirth: 'Wie ist dein Geburtsdatum?',
        enterTheLast4: 'Wie lauten die letzten vier Ziffern Ihrer Sozialversicherungsnummer?',
        dontWorry: 'Keine Sorge, wir führen keine persönlichen Bonitätsprüfungen durch!',
        last4SSN: 'Letzte 4 Ziffern der SSN',
        enterYourAddress: 'Wie lautet deine Adresse?',
        address: 'Adresse',
        addressSubtitle: 'Eine physische Adresse ist erforderlich. Postfächer und Postweiterleitungsdienste werden nicht akzeptiert.',
        letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
        byAddingThisBankAccount: 'Durch Hinzufügen dieses Bankkontos bestätigst du, dass du Folgendes gelesen hast, verstehst und akzeptierst',
        whatsYourLegalName: 'Wie lautet Ihr gesetzlicher Name?',
        whatsYourDOB: 'Was ist dein Geburtsdatum?',
        whatsYourAddress: 'Wie ist deine Adresse?',
        whatsYourSSN: 'Wie lauten die letzten vier Ziffern Ihrer Sozialversicherungsnummer?',
        noPersonalChecks: 'Keine Sorge, hier gibt es keine persönlichen Bonitätsprüfungen!',
        whatsYourPhoneNumber: 'Wie lautet deine Telefonnummer?',
        weNeedThisToVerify: 'Wir benötigen dies, um deine Wallet zu verifizieren.',
    },
    businessInfoStep: {
        businessInfo: 'Unternehmensinfos',
        enterTheNameOfYourBusiness: 'Wie heißt Ihre Firma?',
        businessName: 'Rechtlicher Firmenname',
        enterYourCompanyTaxIdNumber: 'Wie lautet die Steuernummer Ihres Unternehmens?',
        taxIDNumber: 'Steueridentifikationsnummer',
        taxIDNumberPlaceholder: '9 Ziffern',
        enterYourCompanyWebsite: 'Wie lautet die Website Ihres Unternehmens?',
        companyWebsite: 'Firmenwebsite',
        enterYourCompanyPhoneNumber: 'Wie lautet die Telefonnummer Ihres Unternehmens?',
        enterYourCompanyAddress: 'Wie lautet die Adresse Ihres Unternehmens?',
        selectYourCompanyType: 'Um welche Art von Unternehmen handelt es sich?',
        companyType: 'Unternehmensart',
        incorporationType: {
            LLC: 'LLC (Limited Liability Company)',
            CORPORATION: 'Unternehmen',
            PARTNERSHIP: 'Partnerschaft',
            COOPERATIVE: 'Genossenschaft',
            SOLE_PROPRIETORSHIP: 'Einzelunternehmen',
            OTHER: 'Sonstiges',
        },
        selectYourCompanyIncorporationDate: 'Was ist das Gründungsdatum Ihres Unternehmens?',
        incorporationDate: 'Gründungsdatum',
        incorporationDatePlaceholder: 'Startdatum (yyyy-mm-dd)',
        incorporationState: 'Gründungsstaat',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: 'In welchem US-Bundesstaat wurde Ihr Unternehmen gegründet?',
        letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
        companyAddress: 'Firmenadresse',
        listOfRestrictedBusinesses: 'Liste der eingeschränkten Unternehmen',
        confirmCompanyIsNot: 'Ich bestätige, dass dieses Unternehmen nicht auf der',
        businessInfoTitle: 'Geschäftsinformationen',
        legalBusinessName: 'Rechtlicher Firmenname',
        whatsTheBusinessName: 'Wie lautet der Firmenname?',
        whatsTheBusinessAddress: 'Wie lautet die Geschäftsadresse?',
        whatsTheBusinessContactInformation: 'Wie lauten die geschäftlichen Kontaktdaten?',
        whatsTheBusinessRegistrationNumber: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return 'Was ist die Handelsregisternummer (CRN)?';
                default:
                    return 'Wie lautet die Handelsregisternummer?';
            }
        },
        whatsTheBusinessTaxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'Was ist die Arbeitgeber-Identifikationsnummer (EIN)?';
                case CONST.COUNTRY.CA:
                    return 'Was ist die Unternehmensnummer (BN)?';
                case CONST.COUNTRY.GB:
                    return 'Wie lautet die Umsatzsteuer-Identifikationsnummer (USt-IdNr.)?';
                case CONST.COUNTRY.AU:
                    return 'Was ist die Australian Business Number (ABN)?';
                default:
                    return 'Wie lautet die EU-Umsatzsteuer-Identifikationsnummer?';
            }
        },
        whatsThisNumber: 'Was ist diese Nummer?',
        whereWasTheBusinessIncorporated: 'Wo wurde das Unternehmen gegründet?',
        whatTypeOfBusinessIsIt: 'Welche Art von Unternehmen ist es?',
        whatsTheBusinessAnnualPayment: 'Wie hoch ist das jährliche Zahlungsvolumen des Unternehmens?',
        whatsYourExpectedAverageReimbursements: 'Wie hoch ist Ihr erwarteter durchschnittlicher Erstattungsbetrag?',
        registrationNumber: 'Registrierungsnummer',
        taxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'EIN';
                case CONST.COUNTRY.CA:
                    return 'BN';
                case CONST.COUNTRY.GB:
                    return 'USt-IdNr.';
                case CONST.COUNTRY.AU:
                    return 'ABN';
                default:
                    return 'EU-Mehrwertsteuer';
            }
        },
        businessAddress: 'Geschäftsadresse',
        businessType: 'Unternehmensart',
        incorporation: 'Gründung',
        incorporationCountry: 'Gründungsland',
        incorporationTypeName: 'Rechtsform der Gesellschaft',
        businessCategory: 'Geschäftskategorie',
        annualPaymentVolume: 'Jährliches Zahlungsvolumen',
        annualPaymentVolumeInCurrency: (currencyCode: string) => `Jährliches Zahlungsvolumen in ${currencyCode}`,
        averageReimbursementAmount: 'Durchschnittlicher Erstattungsbetrag',
        averageReimbursementAmountInCurrency: (currencyCode: string) => `Durchschnittlicher Erstattungsbetrag in ${currencyCode}`,
        selectIncorporationType: 'Rechtsform auswählen',
        selectBusinessCategory: 'Geschäftskategorie auswählen',
        selectAnnualPaymentVolume: 'Jährliches Zahlungsvolumen auswählen',
        selectIncorporationCountry: 'Gründungsland auswählen',
        selectIncorporationState: 'Incorporierungsstaat auswählen',
        selectAverageReimbursement: 'Wähle den durchschnittlichen Erstattungsbetrag aus',
        selectBusinessType: 'Geschäftstyp auswählen',
        findIncorporationType: 'Rechtsform finden',
        findBusinessCategory: 'Geschäftskategorie finden',
        findAnnualPaymentVolume: 'Jährliches Zahlungsvolumen finden',
        findIncorporationState: 'Gründungsstaat finden',
        findAverageReimbursement: 'Durchschnittliche Erstattungsbeträge finden',
        findBusinessType: 'Unternehmenstyp finden',
        error: {
            registrationNumber: 'Bitte gib eine gültige Registrierungsnummer ein',
            taxIDEIN: (country: string) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return 'Bitte geben Sie eine gültige Arbeitgeber-Identifikationsnummer (EIN) ein';
                    case CONST.COUNTRY.CA:
                        return 'Bitte gib eine gültige Business-Nummer (BN) ein';
                    case CONST.COUNTRY.GB:
                        return 'Bitte geben Sie eine gültige Umsatzsteuer-Identifikationsnummer (USt-IdNr.) ein';
                    case CONST.COUNTRY.AU:
                        return 'Bitte gib eine gültige Australian Business Number (ABN) ein';
                    default:
                        return 'Bitte eine gültige EU-Umsatzsteuer-Identifikationsnummer eingeben';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName: string) => `Besitzen Sie 25 % oder mehr von ${companyName}?`,
        doAnyIndividualOwn25percent: (companyName: string) => `Besitzen einzelne Personen 25 % oder mehr von ${companyName}?`,
        areThereMoreIndividualsWhoOwn25percent: (companyName: string) => `Gibt es noch weitere Personen, die 25 % oder mehr von ${companyName} besitzen?`,
        regulationRequiresUsToVerifyTheIdentity: 'Vorschriften verpflichten uns, die Identität jeder Person zu überprüfen, die mehr als 25 % des Unternehmens besitzt.',
        companyOwner: 'Unternehmensinhaber',
        enterLegalFirstAndLastName: 'Wie lautet der gesetzliche Name der*des Eigentümer*in?',
        legalNameSubtitle: 'Bitte gib den vollständigen rechtlichen Namen des Eigentümers ein, wie er in seinem Ausweis erscheint.',
        legalFirstName: 'Rechtlicher Vorname',
        legalLastName: 'Rechtlicher Nachname',
        enterTheDateOfBirthOfTheOwner: 'Wie lautet das Geburtsdatum des Eigentümers?',
        enterTheSSN: 'Wie lauten die letzten 4 Ziffern der Sozialversicherungsnummer des Inhabers?',
        dontWorry: 'Keine Sorge, wir führen keine persönlichen Bonitätsprüfungen durch!',
        enterTheOwnersAddress: 'Wie lautet die Adresse des Eigentümers?',
        letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
        legalName: 'Rechtlicher Name',
        address: 'Adresse',
        byAddingThisBankAccount: 'Durch Hinzufügen dieses Bankkontos bestätigst du, dass du Folgendes gelesen hast, verstehst und akzeptierst',
        owners: 'Eigentümer',
    },
    ownershipInfoStep: {
        ownerInfo: 'Inhaberinfos',
        businessOwner: 'Unternehmensinhaber',
        signerInfo: 'Unterzeichnerdetails',
        doYouOwn: (companyName: string) => `Besitzen Sie 25 % oder mehr von ${companyName}?`,
        doesAnyoneOwn: (companyName: string) => `Besitzen einzelne Personen 25 % oder mehr von ${companyName}?`,
        regulationsRequire: 'Vorschriften verpflichten uns, die Identität jeder Person zu überprüfen, der mehr als 25 % des Unternehmens gehören.',
        legalFirstName: 'Rechtlicher Vorname',
        legalLastName: 'Rechtlicher Nachname',
        whatsTheOwnersName: 'Wie lautet der gesetzliche Name der*des Eigentümer*in?',
        whatsYourName: 'Wie lautet Ihr gesetzlicher Name?',
        whatPercentage: 'Wie viel Prozent des Unternehmens gehören dem/der Inhaber:in?',
        whatsYoursPercentage: 'Wie viel Prozent des Unternehmens besitzen Sie?',
        ownership: 'Eigentum',
        whatsTheOwnersDOB: 'Wie lautet das Geburtsdatum des Eigentümers?',
        whatsYourDOB: 'Wie ist dein Geburtsdatum?',
        whatsTheOwnersAddress: 'Wie lautet die Adresse des Eigentümers?',
        whatsYourAddress: 'Wie lautet deine Adresse?',
        whatsTheOwnersSSN: 'Wie lautet die Sozialversicherungsnummer des Inhabers?',
        whatsYourSSN: 'Wie lautet Ihre Sozialversicherungsnummer?',
        whatsYourNationality: 'Was ist dein Staatsangehörigkeitsland?',
        whatsTheOwnersNationality: 'In welchem Land ist der/die Inhaber:in Staatsbürger:in?',
        countryOfCitizenship: 'Staatsangehörigkeit',
        dontWorry: 'Keine Sorge, wir führen keine persönlichen Bonitätsprüfungen durch!',
        whyDoWeAsk: 'Warum fragen wir danach?',
        letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
        legalName: 'Rechtlicher Name',
        ownershipPercentage: 'Eigentumsanteil',
        areThereOther: (companyName: string) => `Gibt es andere Personen, die ${companyName} zu 25 % oder mehr besitzen?`,
        owners: 'Eigentümer',
        addCertified: 'Fügen Sie ein zertifiziertes Organigramm hinzu, das die wirtschaftlich Berechtigten zeigt',
        regulationRequiresChart:
            'Aufgrund gesetzlicher Vorgaben müssen wir eine beglaubigte Kopie des Eigentumsdiagramms einholen, das jede Person oder juristische Einheit ausweist, die 25 % oder mehr des Unternehmens besitzt.',
        uploadEntity: 'Diagramm zur Beteiligungsstruktur hochladen',
        noteEntity:
            'Hinweis: Das Organigramm der Unternehmenseigentümer muss von Ihrer Steuerberaterin/Ihrem Steuerberater, Ihrer Rechtsberaterin/Ihrem Rechtsberater unterschrieben oder notariell beglaubigt sein.',
        certified: 'Beglaubigtes Beteiligungsdiagramm der juristischen Person',
        selectCountry: 'Land auswählen',
        findCountry: 'Land finden',
        address: 'Adresse',
        chooseFile: 'Datei auswählen',
        uploadDocuments: 'Zusätzliche Dokumente hochladen',
        pleaseUpload:
            'Bitte laden Sie unten zusätzliche Unterlagen hoch, damit wir Ihre Identität als direkte*r oder indirekte*r Eigentümer*in von 25 % oder mehr der Geschäftseinheit überprüfen können.',
        acceptedFiles: 'Akzeptierte Dateiformate: PDF, PNG, JPEG. Die Gesamtdateigröße für jeden Abschnitt darf 5 MB nicht überschreiten.',
        proofOfBeneficialOwner: 'Nachweis des wirtschaftlich Berechtigten',
        proofOfBeneficialOwnerDescription:
            'Bitte legen Sie eine unterzeichnete Bescheinigung und ein Organigramm vor, ausgestellt von einem vereidigten Buchhalter, Notar oder Rechtsanwalt, die den Besitz von 25 % oder mehr des Unternehmens bestätigt. Das Dokument muss innerhalb der letzten drei Monate datiert sein und die Lizenznummer der unterzeichnenden Person enthalten.',
        proofOfBeneficialOwnerDescriptionCA:
            'Bitte geben Sie Ihren Schedule 50 (Aktionärsinformationen) aus Ihrer aktuellsten T2-Körperschaftsteuererklärung an, in dem jede Person aufgeführt ist, die 25 % oder mehr des Unternehmens besitzt.',
        copyOfID: 'Kopie des Ausweises des wirtschaftlich Berechtigten',
        copyOfIDDescription: 'Beispiele: Reisepass, Führerschein usw.',
        proofOfAddress: 'Adressnachweis für wirtschaftlich Berechtigte',
        proofOfAddressDescription: 'Beispiele: Stromrechnung, Mietvertrag usw.',
        codiceFiscale: 'Steuer-ID/Codice Fiscale',
        codiceFiscaleDescription:
            'Bitte laden Sie ein Video von einem Standortbesuch oder einem aufgezeichneten Gespräch mit dem zeichnungsberechtigten Bevollmächtigten hoch. Die Person muss Folgendes angeben: vollständiger Name, Geburtsdatum, Firmenname, Handelsregisternummer, Steuernummer, eingetragene Anschrift, Geschäftsart und Verwendungszweck des Kontos.',
    },
    completeVerificationStep: {
        completeVerification: 'Verifizierung abschließen',
        confirmAgreements: 'Bitte bestätige die untenstehenden Vereinbarungen.',
        certifyTrueAndAccurate: 'Ich bestätige, dass die angegebenen Informationen wahr und korrekt sind',
        certifyTrueAndAccurateError: 'Bitte bestätigen Sie, dass die Angaben wahrheitsgemäß und korrekt sind',
        isAuthorizedToUseBankAccount: 'Ich bin berechtigt, dieses Geschäftskonto für Geschäftsausgaben zu verwenden',
        isAuthorizedToUseBankAccountError: 'Sie müssen eine vertretungsberechtigte Führungskraft mit Vollmacht zur Führung des Geschäftskontos sein',
        termsAndConditions: 'Allgemeine Geschäftsbedingungen',
    },
    connectBankAccountStep: {
        validateYourBankAccount: 'Bestätige dein Bankkonto',
        validateButtonText: 'Validieren',
        validationInputLabel: 'Transaktion',
        maxAttemptsReached: 'Die Validierung für dieses Bankkonto wurde aufgrund zu vieler falscher Versuche deaktiviert.',
        description: `Innerhalb von 1–2 Werktagen senden wir drei (3) kleine Transaktionen auf Ihr Bankkonto von einem Namen wie „Expensify, Inc. Validation“.`,
        descriptionCTA: 'Bitte gib unten in die Felder die einzelnen Transaktionsbeträge ein. Beispiel: 1.51.',
        letsChatText: 'Fast geschafft! Wir brauchen noch kurz deine Hilfe, um ein paar letzte Informationen im Chat zu bestätigen. Bereit?',
        enable2FATitle: 'Betrug verhindern, Zwei-Faktor-Authentifizierung (2FA) aktivieren',
        enable2FAText: 'Wir nehmen Ihre Sicherheit ernst. Bitte richten Sie jetzt 2FA ein, um Ihrem Konto eine zusätzliche Schutzebene hinzuzufügen.',
        secureYourAccount: 'Schütze dein Konto',
    },
    countryStep: {
        confirmBusinessBank: 'Bestätige Währung und Land des Geschäftskontos',
        confirmCurrency: 'Währung und Land bestätigen',
        yourBusiness: 'Die Währung Ihres Geschäftskontos muss mit der Währung Ihres Workspaces übereinstimmen.',
        youCanChange: 'Sie können die Währung Ihres Arbeitsbereichs in Ihren',
        findCountry: 'Land finden',
        selectCountry: 'Land auswählen',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `Dieses Bankkonto muss mit einem Arbeitsbereich verknüpft werden. Gehen Sie zu <a href="${workspaceRoute}">Arbeitsbereiche</a>, wählen Sie Ihren Arbeitsbereich und navigieren Sie dann zu Workflows > Zahlungen > Bankkonto hinzufügen.`,
        },
    },
    bankInfoStep: {
        whatAreYour: 'Wie lauten die Bankdaten Ihres Geschäftskontos?',
        letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles gut aussieht.',
        thisBankAccount: 'Dieses Bankkonto wird für Geschäftszahlungen in deinem Workspace verwendet',
        accountNumber: 'Kontonummer',
        accountHolderNameDescription: 'Vollständiger Name der zeichnungsberechtigten Person',
    },
    signerInfoStep: {
        signerInfo: 'Unterzeichnerdetails',
        areYouDirector: (companyName: string) => `Sind Sie eine Führungskraft bei ${companyName}?`,
        regulationRequiresUs: 'Gesetzliche Vorschriften verlangen, dass wir überprüfen, ob die unterzeichnende Person befugt ist, diese Aktion im Namen des Unternehmens vorzunehmen.',
        whatsYourName: 'Wie lautet dein gesetzlicher Name',
        fullName: 'Vollständiger gesetzlicher Name',
        whatsYourJobTitle: 'Wie lautet deine Berufsbezeichnung?',
        jobTitle: 'Berufsbezeichnung',
        whatsYourDOB: 'Wie ist dein Geburtsdatum?',
        uploadID: 'Lade Ausweis und Adressnachweis hoch',
        personalAddress: 'Nachweis der privaten Anschrift (z. B. Versorgungsrechnung)',
        letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
        legalName: 'Rechtlicher Name',
        proofOf: 'Nachweis der Privatadresse',
        enterOneEmail: (companyName: string) => `Gib die E-Mail-Adresse einer Geschäftsführungsperson von ${companyName} ein`,
        regulationRequiresOneMoreDirector: 'Vorschriften erfordern mindestens eine weitere:n Geschäftsführer:in als Unterzeichner:in.',
        bothSignersMustBeOnIllionReport:
            'Beide Unterzeichner müssen im illion-Bericht des Unternehmens als Direktoren aufgeführt sein. Es können nicht beliebige zwei Personen im Unternehmen sein.',
        signerMustBeOnIllionReport: 'Die als Unterzeichner hinzugefügte Geschäftsführungsperson muss im illion-Bericht des Unternehmens aufgeführt sein.',
        hangTight: 'Einen Moment bitte ...',
        enterTwoEmails: (companyName: string) => `Gib die E-Mail-Adressen von zwei Direktoren bei ${companyName} ein`,
        sendReminder: 'Erinnerung senden',
        chooseFile: 'Datei auswählen',
        weAreWaiting: 'Wir warten darauf, dass andere ihre Identität als Geschäftsführende des Unternehmens verifizieren.',
        id: 'Ausweiskopie',
        proofOfDirectors: 'Nachweis der Direktor(en)',
        proofOfDirectorsDescription: 'Beispiele: Oncorp-Unternehmensprofil oder Unternehmensregistrierung.',
        codiceFiscale: 'Steuernummer',
        codiceFiscaleDescription: 'Codice Fiscale für Unterzeichnende, Bevollmächtigte und wirtschaftlich Berechtigte.',
        PDSandFSG: 'PDS-, FSG- und TMD-Offenlegungsunterlagen',
        PDSandFSGDescription: Str.dedent(`
            Unsere Partnerschaft mit Corpay nutzt eine API-Verbindung, um das umfangreiche Netzwerk internationaler Bankpartner zu verwenden, das Globale Rückerstattungen in Expensify ermöglicht. Gemäß den australischen Vorschriften stellen wir Ihnen den Financial Services Guide (FSG), das Product Disclosure Statement (PDS) und die Target Market Determination (TMD) von Corpay zur Verfügung.

            Bitte lesen Sie die FSG-, PDS- und TMD-Dokumente sorgfältig, da sie vollständige Details und wichtige Informationen zu den Produkten und Dienstleistungen enthalten, die Corpay anbietet. Bewahren Sie diese Dokumente für eine spätere Bezugnahme auf.
        `),
        pleaseUpload: 'Bitte laden Sie unten zusätzliche Unterlagen hoch, damit wir Ihre Identität als Geschäftsführer*in des Unternehmens verifizieren können.',
        enterSignerInfo: 'Unterzeichnerinformationen eingeben',
        thisStep: 'Dieser Schritt wurde abgeschlossen',
        isConnecting: (bankAccountLastFour: string | undefined, currency: string | undefined) =>
            `hat ein ${currency}-Bankkonto mit der Endung ${bankAccountLastFour} hinzugefügt. Gib deine Unterzeichnungsinformationen als Führungsperson ein, damit dieses Bankkonto zur Bezahlung von Mitarbeitenden verwendet werden kann.`,
        error: {
            emailsMustBeDifferent: 'E-Mail-Adressen müssen unterschiedlich sein',
        },
    },
    agreementsStep: {
        bankStatement: 'Kontoauszug',
        bankStatementDescription: 'Bitte laden Sie einen aktuellen Kontoauszug hoch, der innerhalb der letzten drei Monate ausgestellt wurde, für das Geschäftskonto, das Sie verbinden.',
        agreements: 'Vereinbarungen',
        pleaseConfirm: 'Bitte bestätige die folgenden Vereinbarungen',
        regulationRequiresUs: 'Vorschriften verpflichten uns, die Identität jeder Person zu überprüfen, die mehr als 25 % des Unternehmens besitzt.',
        iAmAuthorized: 'Ich bin berechtigt, das Geschäftskonto für Geschäftsausgaben zu verwenden.',
        iCertify: 'Ich bestätige, dass die bereitgestellten Angaben wahr und korrekt sind.',
        iAcceptTheTermsAndConditions: `Ich akzeptiere die <a href="https://www.corpay.com/cross-border/terms">Allgemeinen Geschäftsbedingungen</a>.`,
        iAcceptTheTermsAndConditionsAccessibility: 'Ich akzeptiere die Geschäftsbedingungen.',
        accept: 'Akzeptieren und Bankkonto hinzufügen',
        iConsentToThePrivacyNotice: 'Ich stimme der <a href="https://www.corpay.com/privacy-policy">Datenschutzerklärung</a> zu.',
        iConsentToThePrivacyNoticeAccessibility: 'Ich stimme der Datenschutzerklärung zu.',
        error: {
            authorized: 'Sie müssen eine vertretungsberechtigte Führungskraft mit Vollmacht zur Führung des Geschäftskontos sein',
            certify: 'Bitte bestätigen Sie, dass die Angaben wahrheitsgemäß und korrekt sind',
            consent: 'Bitte willigen Sie in den Datenschutzhinweis ein',
        },
    },
    docusignStep: {
        subheader: 'DocuSign-Formular',
        pleaseComplete:
            'Bitte füllen Sie das ACH-Autorisierungsformular über den DocuSign-Link unten aus und laden Sie die unterschriebene Kopie anschließend hier hoch, damit wir Gelder direkt von Ihrem Bankkonto abbuchen können.',
        pleaseCompleteTheBusinessAccount: 'Bitte füllen Sie den Antrag auf Lastschrifteinzug für das Geschäftskonto aus',
        pleaseCompleteTheDirect:
            'Bitte füllen Sie die Lastschriftvereinbarung über den Docusign-Link unten aus und laden Sie anschließend die unterschriebene Kopie hier hoch, damit wir Gelder direkt von Ihrem Bankkonto einziehen können.',
        takeMeTo: 'Bring mich zu DocuSign',
        uploadAdditional: 'Zusätzliche Dokumente hochladen',
        pleaseUpload: 'Bitte laden Sie das DEFT-Formular und die Docusign-Unterschriftsseite hoch',
        pleaseUploadTheDirect: 'Bitte lade die Einzugsermächtigungen und die Docusign-Unterschriftsseite hoch',
    },
    finishStep: {
        letsFinish: 'Lass uns den Chat hier beenden!',
        thanksFor:
            'Vielen Dank für diese Angaben. Eine feste Support-Ansprechperson wird Ihre Informationen nun prüfen. Wir melden uns, falls wir noch etwas von Ihnen benötigen, aber Sie können sich in der Zwischenzeit jederzeit mit Fragen an uns wenden.',
        iHaveA: 'Ich habe eine Frage',
        enable2FA: 'Aktiviere die Zwei-Faktor-Authentifizierung (2FA), um Betrug zu verhindern',
        weTake: 'Wir nehmen Ihre Sicherheit ernst. Bitte richten Sie jetzt 2FA ein, um Ihrem Konto eine zusätzliche Schutzebene hinzuzufügen.',
        secure: 'Schütze dein Konto',
    },
    documentsStep: {
        beforeYouGo: 'Bevor du fortfährst, benötigen wir einige Dokumente, um bestimmte Angaben zu überprüfen',
        subheader: 'Verifizierung',
        verificationFailed: 'Die Verifizierung ist fehlgeschlagen, daher benötigen wir zusätzliche Dokumente, um dich und dein Unternehmen zu überprüfen',
        taxIDVerification: 'Steuer-ID-Verifizierung',
        taxIDVerificationDescription: Str.dedent(`
            Bitte lade eine der folgenden Dateien hoch:
            • IRS TIN/EIN-Zuweisungsschreiben
            • IRS TIN/EIN-Antragsbestätigung (enthält normalerweise „Congratulations! The EIN has been successfully assigned“)
            • IRS-Steuerbefreiungsschreiben mit Firmenname und EIN
        `),
        nameChangeDocument: 'Dokument zur Namensänderung',
        nameChangeDocumentDescription:
            'Wenn sich der Name deines Unternehmens seit der Beantragung der TIN/EIN geändert hat, benötigen wir dieses Dokument zur Verifizierung der angegebenen Steuer-ID',
        companyAddressVerification: 'Verifizierung der Unternehmensadresse',
        companyAddressVerificationDescription: Str.dedent(`
            Bitte lade eine der folgenden Dateien hoch:
            • Aktuelle Strom-, Wasser- oder Gasrechnung mit Firmenname und Adresse
            • Kontoauszug mit Firmenname und Adresse
            • Aktueller Miet- oder Leasingvertrag inkl. Unterschriftsseite mit Firmenname und aktueller Adresse
            • Versicherungsnachweis mit Firmenname und Adresse
            • TIN-Zuweisungsdokument mit Firmenname und Adresse
        `),
        userAddressVerification: 'Adressverifizierung',
        userAddressVerificationDescription: Str.dedent(`
            Bitte lade eine der folgenden Dateien hoch:
            • Wählerregistrierungskarte
            • Führerschein
            • Kontoauszug
            • Versorgungsrechnung
        `),
        userDOBVerification: 'Geburtsdatumsverifizierung',
        userDOBVerificationDescription: 'Bitte lade einen in den USA ausgestellten Ausweis hoch',
        finishViaChat: 'Über Chat abschließen',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: 'Einen Moment',
        explanationLine: 'Wir überprüfen gerade Ihre Angaben. Sie können in Kürze mit den nächsten Schritten fortfahren.',
    },
    session: {
        offlineMessageRetry: 'Anscheinend bist du offline. Bitte prüfe deine Verbindung und versuche es erneut.',
    },
    travel: {
        header: 'Reise buchen',
        title: 'Reise clever',
        subtitle: 'Nutze Expensify Travel, um die besten Reiseangebote zu erhalten und all deine geschäftlichen Ausgaben an einem Ort zu verwalten.',
        features: {
            saveMoney: 'Spare Geld bei deinen Buchungen',
            alerts: 'Erhalte Echtzeitbenachrichtigungen, wenn sich deine Reisepläne ändern',
        },
        bookTravel: 'Reise buchen',
        bookDemo: 'Demo buchen',
        bookADemo: 'Demo buchen',
        toLearnMore: 'um mehr zu erfahren.',
        termsAndConditions: {
            header: 'Bevor wir fortfahren ...',
            title: 'AGB prüfen',
            label: 'Ich stimme den Geschäftsbedingungen zu',
            subtitle: `Bitte stimme den Expensify Travel-<a href="${CONST.TRAVEL_TERMS_URL}">Geschäftsbedingungen</a> zu.`,
            error: 'Sie müssen den Expensify Travel Geschäftsbedingungen zustimmen, um fortzufahren',
            defaultWorkspaceError:
                'Sie müssen einen Standard-Arbeitsbereich festlegen, um Expensify Travel zu aktivieren. Gehen Sie zu Einstellungen > Arbeitsbereiche > klicken Sie auf die drei vertikalen Punkte neben einem Arbeitsbereich > Als Standard-Arbeitsbereich festlegen und versuchen Sie es dann erneut!',
        },
        flight: 'Flug',
        flightDetails: {
            passenger: 'Passagier',
            layover: (layover: string) => `<muted-text-label>Sie haben einen <strong>${layover} Zwischenstopp</strong> vor diesem Flug</muted-text-label>`,
            takeOff: 'Abflug',
            landing: 'Landung',
            seat: 'Sitz',
            class: 'Kabinenklasse',
            recordLocator: 'Buchungsnummer',
            cabinClasses: {
                unknown: 'Unbekannt',
                economy: 'Economy',
                premiumEconomy: 'Premium Economy',
                business: 'Business',
                first: 'Erste',
            },
        },
        hotel: 'Hotel',
        hotelDetails: {
            guest: 'Gast',
            checkIn: 'Check-in',
            checkOut: 'Check-out',
            roomType: 'Zimmertyp',
            cancellation: 'Stornierungsrichtlinie',
            cancellationUntil: 'Kostenlose Stornierung bis',
            hotelLocalTime: 'Ortszeit des Hotels',
            confirmation: 'Bestätigungsnummer',
            cancellationPolicies: {
                unknown: 'Unbekannt',
                nonRefundable: 'Nicht erstattungsfähig',
                freeCancellationUntil: 'Kostenlose Stornierung bis',
                partiallyRefundable: 'Teilweise erstattungsfähig',
            },
        },
        car: 'Auto',
        carDetails: {
            rentalCar: 'Mietwagen',
            pickUp: 'Abholung',
            dropOff: 'Abgabe',
            driver: 'Fahrer',
            carType: 'Fahrzeugtyp',
            cancellation: 'Stornierungsrichtlinie',
            cancellationUntil: 'Kostenlose Stornierung bis',
            freeCancellation: 'Kostenlose Stornierung',
            confirmation: 'Bestätigungsnummer',
        },
        train: 'Schiene',
        trainDetails: {
            passenger: 'Passagier',
            departs: 'Abfahrt',
            arrives: 'Kommt an',
            coachNumber: 'Wagennummer',
            seat: 'Sitz',
            fareDetails: 'Tarifdetails',
            confirmation: 'Bestätigungsnummer',
        },
        viewTrip: 'Reise anzeigen',
        modifyTrip: 'Reise bearbeiten',
        tripSupport: 'Reiseunterstützung',
        tripDetails: 'Reisedetails',
        viewTripDetails: 'Reisedetails anzeigen',
        trip: 'Reise',
        trips: 'Reisen',
        tripSummary: 'Reisezusammenfassung',
        departs: 'Abfahrt',
        errorMessage: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es später noch einmal.',
        phoneError: (phoneErrorMethodsRoute: string) =>
            `<rbr>Bitte <a href="${phoneErrorMethodsRoute}">fügen Sie eine geschäftliche E-Mail als primäre Anmeldung hinzu</a>, um Reisen zu buchen.</rbr>`,
        domainSelector: {
            headline: 'Welche Domain möchten Sie einrichten?',
            title: 'Domain',
            subtitle: 'Wählen Sie eine Domain für die Expensify Travel-Einrichtung.',
            recommended: 'Empfohlen',
        },
        workspaceAddress: {headline: 'Wie lautet Ihre Geschäftsadresse?'},
        domainPermissionInfo: {
            title: 'Domain',
            restriction: (domain: string) =>
                `Sie haben keine Berechtigung, Expensify Travel für die Domain <strong>${domain}</strong> zu aktivieren. Bitten Sie stattdessen jemanden aus dieser Domain, Travel zu aktivieren.`,
            accountantInvitation: `Wenn Sie Buchhalter:in sind, sollten Sie dem <a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">ExpensifyApproved!-Programm für Buchhalter:innen</a> beitreten, um Reisen für diese Domain zu aktivieren.`,
        },
        publicDomainError: {
            title: 'Los geht’s mit Expensify Travel',
            message: `Du musst bei Expensify Travel deine geschäftliche E‑Mail-Adresse verwenden (z. B. name@company.com), nicht deine private E‑Mail-Adresse (z. B. name@gmail.com).`,
        },
        blockedFeatureModal: {
            title: 'Expensify Travel wurde deaktiviert',
            message: `Ihre Administration hat Expensify Travel deaktiviert. Bitte halten Sie sich für Reisebuchungen an die Reiserichtlinie Ihres Unternehmens.`,
        },
        verifyCompany: {
            title: 'Wir überprüfen Ihre Anfrage …',
            message: `Wir führen ein paar Überprüfungen durch, um sicherzustellen, dass dein Konto für Expensify Travel bereit ist. Wir melden uns in Kürze bei dir!`,
            confirmText: 'Verstanden',
            conciergeMessage: ({domain}: {domain: string}) =>
                `Aktivierung von Reisen für die Domain ${domain} fehlgeschlagen. Bitte überprüfen Sie diese Domain und aktivieren Sie Reisen dafür.`,
        },
        updates: {
            bookingTicketed: (airlineCode: string, origin: string, destination: string, startDate: string, confirmationID = '') =>
                `Ihr Flug ${airlineCode} (${origin} → ${destination}) am ${startDate} wurde gebucht. Bestätigungscode: ${confirmationID}`,
            ticketVoided: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Dein Ticket für den Flug ${airlineCode} (${origin} → ${destination}) am ${startDate} wurde storniert.`,
            ticketRefunded: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Ihr Ticket für den Flug ${airlineCode} (${origin} → ${destination}) am ${startDate} wurde erstattet oder umgebucht.`,
            flightCancelled: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Ihr Flug ${airlineCode} (${origin} → ${destination}) am ${startDate}} wurde von der Fluggesellschaft storniert.`,
            flightScheduleChangePending: (airlineCode: string) => `Die Fluggesellschaft hat eine Flugplanänderung für Flug ${airlineCode} vorgeschlagen; wir warten auf die Bestätigung.`,
            flightScheduleChangeClosed: (airlineCode: string, startDate?: string) => `Änderung des Flugplans bestätigt: Flug ${airlineCode} startet jetzt um ${startDate}.`,
            flightUpdated: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Ihr Flug ${airlineCode} (${origin} → ${destination}) am ${startDate} wurde aktualisiert.`,
            flightCabinChanged: (airlineCode: string, cabinClass?: string) => `Ihre Kabinenklasse wurde auf ${cabinClass} auf Flug ${airlineCode} aktualisiert.`,
            flightSeatConfirmed: (airlineCode: string) => `Ihre Sitzplatzzuweisung für Flug ${airlineCode} wurde bestätigt.`,
            flightSeatChanged: (airlineCode: string) => `Ihre Sitzplatzzuweisung auf Flug ${airlineCode} wurde geändert.`,
            flightSeatCancelled: (airlineCode: string) => `Ihre Sitzplatzzuweisung auf Flug ${airlineCode} wurde entfernt.`,
            paymentDeclined: 'Die Zahlung für Ihre Flugbuchung ist fehlgeschlagen. Bitte versuchen Sie es erneut.',
            bookingCancelledByTraveler: (type: string, id = '') => `Sie haben Ihre ${type}-Reservierung ${id} storniert.`,
            bookingCancelledByVendor: (type: string, id = '') => `Der Anbieter hat deine ${type}-Reservierung ${id} storniert.`,
            bookingRebooked: (type: string, id = '') => `Ihre ${type}-Reservierung wurde erneut gebucht. Neue Bestätigungsnummer: ${id}.`,
            bookingUpdated: (type: string) => `Ihre ${type}-Buchung wurde aktualisiert. Prüfen Sie die neuen Details in der Reiseroute.`,
            railTicketRefund: (origin: string, destination: string, startDate: string) =>
                `Ihr Bahnticket für ${origin} → ${destination} am ${startDate} wurde erstattet. Eine Gutschrift wird verarbeitet.`,
            railTicketExchange: (origin: string, destination: string, startDate: string) => `Ihr Bahnticket für ${origin} → ${destination} am ${startDate} wurde umgetauscht.`,
            railTicketUpdate: (origin: string, destination: string, startDate: string) => `Dein Zugticket von ${origin} nach ${destination} am ${startDate} wurde aktualisiert.`,
            defaultUpdate: (type: string) => `Ihre ${type}-Reservierung wurde aktualisiert.`,
            hotelBooked: (hotelName: string, startDate: string) => `Ihre Hotelreservierung im ${hotelName} (Check-in ${startDate}) wurde gebucht.`,
            carBooked: (vendor: string, startDate: string) => `Ihre ${vendor} Mietwagenbuchung (Abholung am ${startDate}) wurde vorgenommen.`,
            railTicketBooked: (origin: string, destination: string, startDate: string) => `Ihr Bahnticket für ${origin} → ${destination} am ${startDate} wurde gebucht.`,
            defaultBooked: (type: string) => `Ihre ${type}-Reservierung wurde gebucht.`,
        },
        flightTo: 'Flug nach',
        trainTo: 'Zug nach',
        carRental: 'Autovermietung',
        nightIn: 'Nacht in',
        nightsIn: 'Nächte in',
        taxID: {
            headline: 'Wie lautet Ihre geschäftliche Steuer-ID?',
            title: 'Steuer-ID',
            subtitle: 'Geben Sie die Steuer-ID Ihrer juristischen Person ein, damit wir die Reisekostenabrechnung in Ihrer Landeswährung einrichten können.',
            inputLabel: 'Steuer-ID der juristischen Person',
            error: {required: 'Bitte geben Sie die Steuernummer Ihrer juristischen Person ein.'},
        },
        nudge: {
            airfareManual:
                'Wussten Sie, dass Sie Flüge direkt in Expensify buchen und trotzdem Meilen mit Ihren Vielfliegerprogrammen sammeln können? Sparen Sie sich beim nächsten Mal den Aufwand, Ihre Ausgabe manuell zu erstellen, und buchen Sie einfach über <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            airfareCard:
                'Wussten Sie, dass Sie Flüge direkt in Expensify buchen und trotzdem Meilen mit Ihren Vielfliegerprogrammen sammeln können? Die Belege werden außerdem automatisch für Sie hochgeladen. Buchen Sie das nächste Mal einfach über <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            hotelManual:
                'Wussten Sie, dass Sie Hotelaufenthalte direkt in Expensify buchen und trotzdem Ihre Hotel-Treueprogramme nutzen können? Vermeiden Sie beim nächsten Mal den Aufwand, Ihre Ausgabe manuell zu erstellen, und buchen Sie einfach über <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelCard:
                'Wussten Sie, dass Sie Hotelaufenthalte direkt in Expensify buchen und trotzdem Ihre Hotel-Treueprogramme nutzen können? Buchen Sie das nächste Mal einfach über <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            carManual:
                'Wussten Sie, dass Sie Mietwagen direkt in Expensify buchen und trotzdem Ihre Bonusprogramme für Mietwagen nutzen können? Sparen Sie sich beim nächsten Mal den Aufwand, Ihre Ausgabe manuell zu erstellen, und buchen Sie einfach über <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            carCard:
                'Wussten Sie, dass Sie Mietwagen direkt in Expensify buchen und trotzdem Ihre Mietwagen-Treueprogramme nutzen können? Buchen Sie das nächste Mal einfach über <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            railManual:
                'Wussten Sie, dass Sie Zugfahrten direkt in Expensify buchen können und trotzdem Ihre Bahn-Bonusprogramme und BahnCards nutzen können? Sparen Sie sich das nächste Mal den Aufwand, die Ausgabe manuell zu erstellen, und buchen Sie einfach über <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            railCard:
                'Wussten Sie, dass Sie Zugfahrten direkt in Expensify buchen und trotzdem Ihre Bahntreueprogramme und BahnCards nutzen können? Die Belege werden außerdem automatisch für Sie hochgeladen. Buchen Sie das nächste Mal einfach über <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            hotelBlockManual:
                'Wussten Sie, dass Sie Gruppenreisen wie diese direkt in Expensify buchen und verwalten können? Sparen Sie sich beim nächsten Mal den Aufwand und probieren Sie unser Tool <a href="https://help.expensify.com/travel/hubs/event-management/">Reise-Events</a> aus.',
            hotelBlockCard:
                'Wussten Sie, dass Sie Gruppenreisen wie diese direkt in Expensify buchen und verwalten können? Sparen Sie sich beim nächsten Mal den Aufwand und probieren Sie unser Tool <a href="https://help.expensify.com/travel/hubs/event-management/">Reise-Events</a> aus.',
        },
        defaultWorkspaceTravelDisabled: {
            title: 'Sie können noch keine Reisen buchen',
            message:
                'Sie sind Mitglied eines Reise-fähigen Arbeitsbereichs, aber er ist nicht Ihr Standardarbeitsbereich. Um zu buchen, aktivieren Sie bitte Reisen in Ihrem Standardarbeitsbereich oder ändern Sie Ihren Standardarbeitsbereich auf einen, der Reisen aktiviert hat.',
        },
        approval: {
            status: {outstanding: 'Ausstehend', approved: 'Genehmigt', rejected: 'Abgelehnt', canceled: 'Storniert'},
            deadline: {
                softApproval: (time: string) => `Wird in ${time} automatisch genehmigt. Kostenlose Stornierung bis dahin.`,
                hardApproval: (time: string) => `Wird automatisch in ${time} storniert, wenn nicht genehmigt.`,
            },
            genericError: 'Diese Buchung konnte nicht aktualisiert werden. Bitte versuchen Sie es erneut.',
        },
        bookingCount: ({count}: {count: number}) => ({
            one: '1 Buchung',
            other: `${count} Buchungen`,
        }),
    },
    workspace: {
        common: {
            card: 'Karten',
            expensifyCard: 'Expensify Karte',
            companyCards: 'Firmenkarten',
            personalCards: 'Persönliche Karten',
            workflows: 'Workflows',
            workspace: 'Workspace',
            findWorkspace: 'Arbeitsbereich finden',
            active: 'Aktiv',
            archived: 'Archiviert',
            workspaceStatus: 'Workspace-Status',
            findRoom: 'Raum finden',
            emptyRoomsTitle: 'Keine Räume anzuzeigen',
            emptyRoomsSubtitle: 'Räume in diesem Arbeitsbereich werden hier angezeigt.',
            emptyRoomsArchivedTitle: 'Diese Räume sind archiviert',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">Archivierung dieses Workspaces aufheben</a>, um sie wieder zu verwenden.</centered-text></muted-text>`,
            edit: 'Arbeitsbereich bearbeiten',
            enabled: 'Aktiviert',
            disabled: 'Deaktiviert',
            everyone: 'Alle',
            delete: 'Arbeitsbereich löschen',
            settings: 'Einstellungen',
            categories: 'Kategorien',
            vendors: 'Anbietende',
            noVendorsFound: 'Keine Anbieter gefunden',
            tags: 'Tags',
            customField1: 'Benutzerdefiniertes Feld 1',
            customField2: 'Benutzerdefiniertes Feld 2',
            customFieldHint: 'Füge benutzerdefinierte Codierung hinzu, die für alle Ausgaben dieses Mitglieds gilt.',
            reports: 'Berichte',
            reportFields: 'Berichtsfelder',
            invoiceFields: 'Rechnungsfelder',
            reportTitle: 'Berichtstitel',
            reportField: 'Berichts­feld',
            taxes: 'Steuern',
            bills: 'Rechnungen',
            invoices: 'Rechnungen',
            perDiem: 'Tagegeld',
            travel: 'Reisen',
            members: 'Mitglieder',
            accounting: 'Buchhaltung',
            mcp: 'MCP',
            receiptPartners: 'Belegpartner',
            rules: 'Regeln',
            displayedAs: 'Angezeigt als',
            plan: 'Plan',
            profile: 'Übersicht',
            bankAccount: 'Bankkonto',
            testTransactions: 'Testtransaktionen',
            issueAndManageCards: 'Karten ausgeben und verwalten',
            reconcileCards: 'Karten abgleichen',
            selectAll: 'Alle auswählen',
            selected: () => ({
                one: '1 ausgewählt',
                other: (count: number) => `${count} ausgewählt`,
            }),
            settlementFrequency: 'Auszahlungsfrequenz',
            setAsDefault: 'Als Standard-Arbeitsbereich festlegen',
            defaultNote: `Belege, die an ${CONST.EMAIL.RECEIPTS} gesendet werden, erscheinen in diesem Workspace.`,
            archive: 'Workspace archivieren',
            archiveConfirmation: 'Möchten Sie diesen Workspace wirklich archivieren?',
            archiveWithThirdPartyCardsConfirmation:
                'Möchten Sie diesen Workspace wirklich archivieren? Dadurch werden allen Benutzern die Kreditkarten entzogen und alle nicht eingereichten Kartenausgaben endgültig gelöscht.',
            archiveWithExpensifyCardsConfirmation:
                'Möchten Sie diesen Workspace wirklich archivieren? Dadurch werden alle Expensify Card-Limits auf 0 $ gesetzt und neue Kaufversuche automatisch abgelehnt.',
            unarchive: 'Wiederherstellen',
            unarchiveWorkspace: 'Workspace wiederherstellen',
            unarchiveConfirmation: 'Möchtest du diesen Workspace wirklich aus dem Archiv wiederherstellen?',
            deleteWorkspaceTitle: (workspaceName: string) => `${workspaceName} löschen?`,
            deleteConfirmation: 'Möchten Sie diesen Workspace wirklich löschen?',
            deleteWithCardsConfirmation: 'Möchtest du diesen Workspace wirklich löschen? Dadurch werden alle Kartenfeeds und zugewiesenen Karten entfernt.',
            deleteOpenExpensifyCardsError: 'Ihre Firma hat noch Expensify Karten. Bitte <concierge-link>wenden Sie sich an Concierge</concierge-link>, um sie zu entfernen.',
            deleteTravelBillingError: 'Ihr Unternehmen hat die Konsolidierte Reiseabrechnung noch aktiviert.',
            outstandingBalanceWarning:
                'Sie haben einen offenen Saldo, der beglichen werden muss, bevor Sie Ihren letzten Workspace löschen können. Bitte gehen Sie zu Ihren Abonnementeinstellungen, um die Zahlung abzuschließen.',
            settleBalance: 'Zu Abo wechseln',
            unavailable: 'Nicht verfügbiger Arbeitsbereich',
            memberNotFound: 'Mitglied nicht gefunden. Um ein neues Mitglied zum Arbeitsbereich einzuladen, verwende bitte die Einladungsschaltfläche oben.',
            notAuthorized: `Du hast keinen Zugriff auf diese Seite. Wenn du versuchst, diesem Arbeitsbereich beizutreten, bitte einfach die/den Arbeitsbereichsinhaber·in, dich als Mitglied hinzuzufügen. Etwas anderes? Wende dich an ${CONST.EMAIL.CONCIERGE}.`,
            goToWorkspace: 'Zum Arbeitsbereich',
            duplicateWorkspace: 'Arbeitsbereich duplizieren',
            duplicateWorkspacePrefix: 'Duplizieren',
            goToWorkspaces: 'Zu Workspaces wechseln',
            clearFilter: 'Filter zurücksetzen',
            workspaceName: 'Arbeitsbereichsname',
            workspaceOwner: 'Inhaber',
            keepMeAsAdmin: 'Behalte mich als Administrator',
            workspaceType: 'Arbeitsbereichstyp',
            workspaceAvatar: 'Workspace-Avatar',
            clientID: 'Kunden-ID',
            clientIDInputHint: 'Geben Sie die eindeutige Kennung des Kunden ein',
            mustBeOnlineToViewMembers: 'Du musst online sein, um die Mitglieder dieses Arbeitsbereichs anzeigen zu können.',
            moreFeatures: 'Mehr Funktionen',
            requested: 'Angefordert',
            distanceRates: 'Kilometersätze',
            defaultDescription: 'Ein Ort für all Ihre Belege und Ausgaben.',
            descriptionHint: 'Teile Informationen über diesen Arbeitsbereich mit allen Mitgliedern.',
            welcomeNote: 'Bitte nutze Expensify, um deine Belege zur Erstattung einzureichen, danke!',
            invitedYouToWorkspace: (inviterName: string, workspaceName: string) => `# ${inviterName} hat dich zu ${workspaceName} eingeladen`,
            subscription: 'Abonnement',
            markAsEntered: 'Als manuell erfasst markieren',
            markAsExported: 'Als exportiert markieren',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}) =>
                `Exportieren nach ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
            lineItemLevel: 'Positionsebene',
            reportLevel: 'Report-Ebene',
            topLevel: 'Oberste Ebene',
            appliedOnExport: 'Nicht in Expensify importiert, beim Export angewendet',
            shareNote: {
                header: 'Teile deinen Workspace mit anderen Mitgliedern',
                content: (adminsRoomLink: string) =>
                    `Teile diesen QR-Code oder kopiere den Link unten, damit Mitglieder ganz einfach Zugriff auf deinen Workspace anfordern können. Alle Anfragen zum Beitritt zum Workspace werden zur Überprüfung im Raum <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a> angezeigt.`,
            },
            connectTo: (connectionName: AllConnectionName) => `Mit ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} verbinden`,
            createNewConnection: 'Neue Verbindung erstellen',
            reuseExistingConnection: 'Vorhandene Verbindung wiederverwenden',
            existingConnections: 'Bestehende Verbindungen',
            existingConnectionsDescription: (connectionName: AllConnectionName) =>
                `Da du zuvor bereits eine Verbindung zu ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} hergestellt hast, kannst du entweder eine bestehende Verbindung wiederverwenden oder eine neue erstellen.`,
            lastSyncDate: (connectionName: string, formattedDate: string) => `${connectionName} – Zuletzt synchronisiert am ${formattedDate}`,
            authenticationError: (connectionName: string) => `Verbindung mit ${connectionName} aufgrund eines Authentifizierungsfehlers nicht möglich.`,
            learnMore: 'Mehr erfahren',
            memberAlternateText: 'Berichte einreichen und freigeben.',
            adminAlternateText: 'Berichte und Arbeitsbereichseinstellungen verwalten.',
            auditorAlternateText: 'Berichte anzeigen und kommentieren.',
            guestAlternateText: 'Berichte mit eingeschränkter Sichtbarkeit einreichen.',
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return 'Workspace-Admin';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return 'Prüfer';
                    case CONST.POLICY.ROLE.GUEST:
                        return 'Gast';
                    case CONST.POLICY.ROLE.EDITOR:
                        return 'Editor';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return 'Kartenverwaltung';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return 'Personenverwaltung';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return 'Zahlungsadministrator';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return 'Nur Genehmigung';
                    case CONST.POLICY.ROLE.USER:
                        return 'Mitglied';
                    default:
                        return 'Mitglied';
                }
            },
            frequency: {
                manual: 'Manuell',
                instant: 'Sofort',
                immediate: 'Täglich',
                trip: 'Nach Reise',
                weekly: 'Wöchentlich',
                semimonthly: 'Zweimal im Monat',
                monthly: 'Monatlich',
            },
            planType: 'Tarifart',
            youCantDowngradeInvoicing:
                'Sie können Ihren Tarif bei einem abgerechneten Abonnement nicht herabstufen. Um Ihre Optionen zu besprechen oder Änderungen an Ihrem Abonnement vorzunehmen, wenden Sie sich bitte an Ihre* Ihren* Account Manager*in oder an Concierge.',
            defaultCategory: 'Standardkategorie',
            viewTransactions: 'Transaktionen anzeigen',
            policyExpenseChatName: (displayName: string) => `Spesen von ${displayName}`,
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: 'Direkt',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: 'Keine',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: 'Indirekt',
            },
            budgetFrequency: {monthly: 'monatlich', yearly: 'jährlich'},
            budgetFrequencyUnit: {monthly: 'Monat', yearly: 'Jahr'},
            budgetTypeForNotificationMessage: {tag: 'Tag', category: 'Kategorie'},
            deepDiveExpensifyCard: `<muted-text-label>Transaktionen der Expensify Karte werden automatisch in ein „Expensify Karte Verbindlichkeitskonto” exportiert, das mit <a href=”${CONST.DEEP_DIVE_EXPENSIFY_CARD}”>unserer Integration</a> erstellt wird.</muted-text-label>`,
            travelBilling: 'Konsolidierte Reisekostenabrechnungen exportieren als',
            travelBillingVendor: 'Reiseanbieter',
            travelBillingPayableAccount: 'Reiseverbindlichkeitskonto',
            hr: 'Personalwesen',
            recruiting: 'Personalbeschaffung',
            rooms: 'Räume',
            findDomain: 'Domain finden',
            cardAdminAlternateText: 'Arbeitsbereichskarten verwalten.',
            peopleAdminAlternateText: 'Mitglieder und Genehmigungsabläufe verwalten.',
            paymentsAdminAlternateText: 'Workflow-Zahlungen verwalten.',
            approveOnlyAlternateText: 'Nur Berichte genehmigen.',
            readOnlyActionTitle: 'Nicht so schnell …',
            readOnlyActionPrompt: 'Ihre Arbeitsbereichsrolle kann diese Einstellungen anzeigen, aber nicht bearbeiten.',
            noAccessActionPrompt: 'Ihre Arbeitsbereichsrolle hat keinen Zugriff auf diese Einstellungen. Bitten Sie eine/n Admin, falls Sie Zugriff benötigen.',
            connections: 'Verknüpfungen',
            newRoles: 'Neue Rollen',
            adminRoles: 'Adminrollen',
            otherRoles: 'Andere Rollen',
            roleSelectorDescription: `Weisen Sie eine Rolle zu, um die Workspace-Berechtigungen eines Mitglieds zu verwalten. <a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">Workspace-Rollen vergleichen</a>.`,
            roleSelectorFeedback: 'Sie sehen die benötigte Rolle nicht?',
            roleSelectorFeedbackLink: 'Lassen Sie es uns wissen',
        },
        createdForClient: {
            title: 'Du hast einen Workspace für deinen Kunden erstellt!',
            description: 'Großartige Neuigkeiten 🎉. Kontaktiere uns, wenn sie Hilfe bei der Einrichtung benötigen.',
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
                [CONST.TAB.CONNECTIONS.ALL]: 'Alle',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: 'Buchhaltung',
                [CONST.TAB.CONNECTIONS.PEOPLE]: 'Personalwesen & Mitarbeitende',
                [CONST.TAB.CONNECTIONS.RECRUITING]: 'Personalbeschaffung',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: 'Belege',
                [CONST.TAB.CONNECTIONS.AI]: 'KI & MCP',
            },
            findConnections: 'Verbindungen finden',
            configure: 'Konfigurieren',
            fix: 'Beheben',
            active: 'Aktiv',
            broken: 'Defekt',
            brokenConnection: 'Kann aufgrund einer unterbrochenen Verbindung nicht synchronisieren',
            replaceConnectionTitle: 'Verbindung ersetzen?',
            offer: 'Angebot',
            replaceConnectionPrompt: (connectionName: string) => `Dadurch wird Ihre aktuelle ${connectionName}-Verbindung entfernt.`,
            hrisListing: (providerName: string) => `${providerName} (HRIS)`,
            atsListing: (providerName: string) => `${providerName} (ATS)`,
            suggestIntegration: 'Sie sehen Ihre nicht? Schlagen Sie eine Integration vor, wir schauen sie uns an.',
            noResultsPrompt: '<muted-text><centered-text>Bitte passen Sie Ihre Suche an oder <a href="#">schlagen Sie eine Integration vor</a>.</centered-text></muted-text>',
            allConnectedTitle: 'Sie sind vollständig verbunden',
            allConnectedPrompt: '<muted-text><centered-text>Hier ist bereits alles verbunden. Sie können auch <a href="#">eine Integration vorschlagen</a>.</centered-text></muted-text>',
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
                    organizationName ? `Verbunden mit ${organizationName}` : 'Automatisiere Reise- und Essenslieferkosten in deinem gesamten Unternehmen.',
                sendInvites: 'Einladungen senden',
                sendInvitesDescription:
                    'Diese Workspace-Mitglieder haben noch kein Uber for Business-Konto. Entferne die Auswahl bei allen Mitgliedern, die du derzeit nicht einladen möchtest.',
                confirmInvite: 'Einladung bestätigen',
                manageInvites: 'Einladungen verwalten',
                confirm: 'Bestätigen',
                allSet: 'Alles erledigt',
                readyToRoll: 'Du bist startklar',
                takeBusinessRideMessage: 'Mach eine Geschäfts­fahrt und deine Uber-Belege werden in Expensify importiert. Los geht’s!',
                all: 'Alle',
                linked: 'Verknüpft',
                outstanding: 'Ausstehend',
                status: {
                    resend: 'Erneut senden',
                    invite: 'Einladen',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: 'Verknüpft',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: 'Ausstehend',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: 'Gesperrt',
                },
                centralBillingAccount: 'Zentrales Abrechnungskonto',
                centralBillingDescription: 'Wähle aus, wohin alle Uber-Belege importiert werden sollen.',
                invitationFailure: 'Mitglied konnte nicht zu Uber for Business eingeladen werden',
                autoInvite: 'Neue Workspace-Mitglieder zu Uber for Business einladen',
                autoRemove: 'Entfernte Mitglieder des Arbeitsbereichs in Uber for Business deaktivieren',
                emptyContent: {
                    title: 'Keine ausstehenden Einladungen',
                    subtitle: 'Hurra! Wir haben überall gesucht und keine offenen Einladungen gefunden.',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>Setzen Sie Pauschalspesen, um die täglichen Ausgaben von Mitarbeitenden zu steuern. <a href="${CONST.DEEP_DIVE_PER_DIEM}">Mehr erfahren</a>.</muted-text>`,
            amount: 'Betrag',
            deleteRates: () => ({
                one: 'Satz löschen',
                other: 'Tarife löschen',
            }),
            deletePerDiemRate: 'Pauschale löschen',
            deleteRatesError: 'Deine Pauschalen konnten nicht gelöscht werden. Bitte versuche es erneut.',
            findPerDiemRate: 'Tagessatz finden',
            areYouSureDelete: () => ({
                one: 'Sind Sie sicher, dass Sie diesen Satz löschen möchten?',
                other: 'Möchten Sie diese Tarife wirklich löschen?',
            }),
            emptyList: {
                title: 'Tagegeld',
                subtitle: 'Legen Sie Pauschalbeträge fest, um die täglichen Ausgaben der Mitarbeitenden zu steuern. Importieren Sie zu Beginn die Sätze aus einer Tabellenkalkulation.',
            },
            requestEmptyList: {
                title: 'Noch keine Pauschalbeträge',
                subtitle: (workspaceName?: string) =>
                    workspaceName
                        ? `${workspaceName} hat keine Pauschalspesensätze. Bitten Sie eine Adminperson, einige hinzuzufügen.`
                        : 'Dieser Workspace hat keine Pauschalspesensätze. Bitten Sie eine Adminperson, einige hinzuzufügen.',
                adminSubtitle: 'Fügen Sie Pauschalen hinzu, um Ihre Ausgaben zu organisieren.',
            },
            importPerDiemRates: 'Tagespauschalen importieren',
            editPerDiemRate: 'Tagessatz bearbeiten',
            editPerDiemRates: 'Pauschalvergütungssätze bearbeiten',
            editDestinationSubtitle: (destination: string) => `Wenn Sie dieses Ziel aktualisieren, wird es für alle ${destination}-Tagespauschalen-Teilbeträge geändert.`,
            editCurrencySubtitle: (destination: string) => `Wenn Sie diese Währung aktualisieren, wird sie für alle ${destination}-Tagesgeld-Teilbeträge geändert.`,
            missingPerDiemUnit: 'Per Diem ist in diesem Workspace nicht korrekt eingerichtet. Bitte wenden Sie sich für Hilfe an Concierge.',
        },
        qbd: {
            exportOutOfPocketExpensesDescription: 'Legen Sie fest, wie aus eigener Tasche bezahlte Ausgaben nach QuickBooks Desktop exportiert werden.',
            exportOutOfPocketExpensesCheckToggle: 'Schecks als „später drucken“ markieren',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach QuickBooks Desktop exportiert werden.',
            date: 'Exportdatum',
            exportInvoices: 'Rechnungen exportieren nach',
            exportExpensifyCard: 'Expensify Karte-Transaktionen exportieren als',
            account: 'Konto',
            accountDescription: 'Wähle aus, wo Buchungssätze gebucht werden sollen.',
            accountsPayable: 'Verbindlichkeiten aus Lieferungen und Leistungen',
            accountsPayableDescription: 'Wählen Sie aus, wo Kreditorenrechnungen erstellt werden sollen.',
            bankAccount: 'Bankkonto',
            notConfigured: 'Nicht konfiguriert',
            bankAccountDescription: 'Wähle aus, von wo Schecks versendet werden sollen.',
            creditCardAccount: 'Kreditkartenkonto',
            exportDate: {
                label: 'Exportdatum',
                description: 'Verwende dieses Datum beim Exportieren von Berichten in QuickBooks Desktop.',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum der letzten Ausgabe',
                        description: 'Datum der letzten Ausgabe im Bericht.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum, an dem der Bericht nach QuickBooks Desktop exportiert wurde.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Eingereichtes Datum',
                        description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.',
                    },
                },
            },
            exportCheckDescription: 'Wir erstellen für jeden Expensify-Bericht einen Einzelpostenscheck und senden ihn von dem unten stehenden Bankkonto.',
            exportJournalEntryDescription: 'Wir erstellen für jeden Expensify-Bericht einen detaillierten Buchungssatz und buchen ihn auf das untenstehende Konto.',
            exportVendorBillDescription:
                'Wir erstellen für jeden Expensify-Bericht eine detaillierte Lieferantenrechnung und fügen sie dem untenstehenden Konto hinzu. Ist dieser Zeitraum geschlossen, buchen wir zum 1. des nächsten offenen Zeitraums.',
            outOfPocketTaxEnabledDescription:
                'QuickBooks Desktop unterstützt keine Steuern bei Exporten von Buchungssätzen. Da in Ihrem Arbeitsbereich Steuern aktiviert sind, ist diese Exportoption nicht verfügbar.',
            outOfPocketTaxEnabledError: 'Buchungssätze sind nicht verfügbar, wenn Steuern aktiviert sind. Bitte wähle eine andere Exportoption.',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Kreditkarte',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Lieferantenrechnung',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Buchung',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Prüfen',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]:
                    'Wir erstellen für jeden Expensify-Bericht einen Einzelpostenscheck und senden ihn von dem unten stehenden Bankkonto.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    'Wir gleichen den Händlernamen der Kreditkartentransaktion automatisch mit allen entsprechenden Lieferanten in QuickBooks ab. Falls keine Lieferanten vorhanden sind, erstellen wir für die Verknüpfung einen Lieferanten „Credit Card Misc.“.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Wir erstellen für jeden Expensify-Bericht eine detaillierte Lieferantenrechnung mit dem Datum der letzten Ausgabe und fügen sie dem untenstehenden Konto hinzu. Ist dieser Zeitraum abgeschlossen, buchen wir auf den 1. Tag der nächsten offenen Periode.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]:
                    'Wähle aus, wohin die Kreditkartentransaktionen exportiert werden sollen.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]:
                    'Wähle einen Lieferanten aus, der auf alle Kreditkartentransaktionen angewendet werden soll.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: 'Wähle aus, von wo Schecks versendet werden sollen.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Lieferantenrechnungen sind nicht verfügbar, wenn Standorte aktiviert sind. Bitte wählen Sie eine andere Exportoption.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Schecks sind nicht verfügbar, wenn Standorte aktiviert sind. Bitte wähle eine andere Exportoption.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Buchungssätze sind nicht verfügbar, wenn Steuern aktiviert sind. Bitte wähle eine andere Exportoption.',
            },
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: 'Füge das Konto in QuickBooks Desktop hinzu und synchronisiere die Verbindung erneut',
            qbdSetup: 'QuickBooks Desktop-Einrichtung',
            requiredSetupDevice: {
                title: 'Von diesem Gerät aus keine Verbindung möglich',
                body1: 'Sie müssen diese Verbindung von dem Computer aus einrichten, auf dem Ihre QuickBooks Desktop-Unternehmensdatei gespeichert ist.',
                body2: 'Sobald du verbunden bist, kannst du von überall aus synchronisieren und exportieren.',
            },
            setupPage: {
                title: 'Diesen Link öffnen, um die Verbindung herzustellen',
                body: 'Um die Einrichtung abzuschließen, öffne den folgenden Link auf dem Computer, auf dem QuickBooks Desktop ausgeführt wird.',
                setupErrorTitle: 'Etwas ist schiefgelaufen',
                setupErrorBody: (conciergeLink: string) =>
                    `<muted-text><centered-text>Die Verbindung zu QuickBooks Desktop funktioniert im Moment nicht. Bitte versuche es später noch einmal oder <a href="${conciergeLink}">kontaktiere Concierge</a>, wenn das Problem weiterhin besteht.</centered-text></muted-text>`,
            },
            importDescription: 'Wählen Sie aus, welche Kontierungskonfigurationen aus QuickBooks Desktop nach Expensify importiert werden sollen.',
            classes: 'Kategorien',
            items: 'Posten',
            customers: 'Kunden/Projekte',
            exportCompanyCardsDescription: 'Legen Sie fest, wie Einkäufe mit der Firmenkarte nach QuickBooks Desktop exportiert werden.',
            defaultVendorDescription: 'Legen Sie einen Standardanbieter fest, der beim Export auf alle Kreditkartentransaktionen angewendet wird.',
            accountsDescription: 'Ihr QuickBooks Desktop-Kontenplan wird in Expensify als Kategorien importiert.',
            accountsSwitchTitle: 'Wählen Sie, ob neue Konten als aktivierte oder deaktivierte Kategorien importiert werden sollen.',
            accountsSwitchDescription: 'Aktivierte Kategorien stehen Mitgliedern bei der Erstellung ihrer Ausgaben zur Auswahl.',
            classesDescription: 'Wählen Sie, wie QuickBooks Desktop-Klassen in Expensify behandelt werden sollen.',
            tagsDisplayedAsDescription: 'Positionsebene',
            reportFieldsDisplayedAsDescription: 'Report-Ebene',
            customersDescription: 'Wählen Sie aus, wie QuickBooks Desktop-Kunden/Projekte in Expensify behandelt werden sollen.',
            advancedConfig: {
                autoSyncDescription: 'Expensify wird automatisch jeden Tag mit QuickBooks Desktop synchronisiert.',
                createEntities: 'Entitäten automatisch erstellen',
                createEntitiesDescription: 'Expensify erstellt in QuickBooks Desktop automatisch Kreditoren, wenn sie noch nicht vorhanden sind.',
                fxExpenseAccount: 'Konto für Währungsumrechnungsgebühren',
                fxExpenseAccountDescription:
                    'Wenn Ihr Unternehmen die Kosten für die Währungsumrechnung bei einer im Ausland ausgezahlten Erstattung übernimmt, fügen wir sie dem Export als zusätzliche Zeile hinzu, die diesem Konto zugeordnet wird.',
            },
            itemsDescription: 'Wählen Sie aus, wie QuickBooks Desktop-Positionen in Expensify verarbeitet werden sollen.',
            accountingMethods: {
                label: 'Wann exportieren',
                description: 'Wähle aus, wann die Ausgaben exportiert werden sollen:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Barzahlung',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen aus eigener Tasche werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagenausgaben werden beim Bezahlen exportiert',
                },
            },
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in QuickBooks Desktop hinzu und synchronisieren Sie die Verbindung erneut',
        },
        qbo: {
            connectedTo: 'Verbunden mit',
            entity: 'Entität',
            entitySelectDescription: 'Wählen Sie die Entität aus, die mit diesem Workspace synchronisiert werden soll.',
            connectNewEntity: 'Neue Einheit verbinden',
            importDescription: (integrationName = 'QuickBooks Online') => `Wähle aus, welche Buchungskonfigurationen aus ${integrationName} nach Expensify importiert werden sollen.`,
            classes: 'Kategorien',
            locations: 'Standorte',
            customers: 'Kunden/Projekte',
            items: 'Artikel',
            accountsDescription: (integrationName = 'QuickBooks Online') => `Ihr ${integrationName}-Kontenplan wird in Expensify als Kategorien importiert.`,
            accountsSwitchTitle: 'Wählen Sie, ob neue Konten als aktivierte oder deaktivierte Kategorien importiert werden sollen.',
            accountsSwitchDescription: 'Aktivierte Kategorien stehen Mitgliedern bei der Erstellung ihrer Ausgaben zur Auswahl.',
            classesDescription: (integrationName = 'QuickBooks Online') => `Wählen Sie, wie ${integrationName}-Klassen in Expensify behandelt werden sollen.`,
            customersDescription: (integrationName = 'QuickBooks Online') => `Wählen Sie aus, wie ${integrationName}-Kunden/Projekte in Expensify behandelt werden sollen.`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `Wählen Sie aus, wie ${integrationName}-Standorte in Expensify behandelt werden sollen.`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `Wählen Sie aus, wie ${integrationName}-Artikel in Expensify behandelt werden sollen.`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `Wählen Sie aus, wie ${integrationName}-Steuern in Expensify behandelt werden sollen.`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} unterstützt bei Schecks oder Lieferantenrechnungen keine Standorte auf Positionsebene. Wenn du Standorte auf Positionsebene verwenden möchtest, stelle sicher, dass du Journaleinträge sowie Kreditkarten-/Debitkartenausgaben nutzt.`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') =>
                `${integrationName} unterstützt keine Steuern bei Buchungsbelegen. Bitte ändere deine Exportoption auf Lieferantenrechnung oder Scheck.`,
            exportDescription: (integrationName = 'QuickBooks Online') => `Konfiguriere, wie Expensify-Daten nach ${integrationName} exportiert werden.`,
            date: 'Exportdatum',
            exportInvoices: 'Rechnungen exportieren nach',
            exportExpensifyCard: 'Expensify Karte-Transaktionen exportieren als',
            exportDate: {
                label: 'Exportdatum',
                description: (integrationName = 'QuickBooks Online') => `Verwenden Sie dieses Datum beim Exportieren von Berichten zu ${integrationName}.`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum der letzten Ausgabe',
                        description: 'Datum der letzten Ausgabe im Bericht.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: (integrationName = 'QuickBooks Online') => `Datum, an dem der Bericht nach ${integrationName} exportiert wurde.`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Eingereichtes Datum',
                        description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.',
                    },
                },
            },
            receivable: 'Forderungen aus Lieferungen und Leistungen',
            archive: 'Archiv der Forderungen aus Lieferungen und Leistungen',
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `Verwenden Sie dieses Konto beim Exportieren von Rechnungen nach ${integrationName}.`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `Legen Sie fest, wie Unternehmenskartenkäufe nach ${integrationName} exportiert werden.`,
            vendor: 'Lieferant',
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `Legen Sie fest, wie Auslagen in ${integrationName} exportiert werden.`,
            exportCheckDescription: 'Wir erstellen für jeden Expensify-Bericht einen Einzelpostenscheck und senden ihn von dem unten stehenden Bankkonto.',
            exportJournalEntryDescription: 'Wir erstellen für jeden Expensify-Bericht einen detaillierten Buchungssatz und buchen ihn auf das untenstehende Konto.',
            exportVendorBillDescription:
                'Wir erstellen für jeden Expensify-Bericht eine detaillierte Lieferantenrechnung und fügen sie dem untenstehenden Konto hinzu. Ist dieser Zeitraum geschlossen, buchen wir zum 1. des nächsten offenen Zeitraums.',
            account: 'Konto',
            accountDescription: 'Wähle aus, wo Buchungssätze gebucht werden sollen.',
            accountsPayable: 'Verbindlichkeiten aus Lieferungen und Leistungen',
            accountsPayableDescription: 'Wählen Sie aus, wo Kreditorenrechnungen erstellt werden sollen.',
            bankAccount: 'Bankkonto',
            notConfigured: 'Nicht konfiguriert',
            bankAccountDescription: 'Wähle aus, von wo Schecks versendet werden sollen.',
            creditCardAccount: 'Kreditkartenkonto',
            travelBillingDescription: (integrationName = 'QuickBooks Online') =>
                `Reisekosten werden als Kreditkartenbelastungen in das unten angegebene ${integrationName}-Konto exportiert.`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} unterstützt keine Standorte beim Export von Kreditorenrechnungen, wenn Standorte als Tags importiert werden. Da in Ihrem Workspace Standorte als Tags importiert sind, ist diese Exportoption nicht verfügbar.`,
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} unterstützt keine Steuern beim Export von Journalbuchungen. Da in Ihrem Workspace Steuern aktiviert sind, ist diese Exportoption nicht verfügbar.`,
            outOfPocketTaxEnabledError: 'Buchungssätze sind nicht verfügbar, wenn Steuern aktiviert sind. Bitte wähle eine andere Exportoption.',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `Expensify wird sich jeden Tag automatisch mit ${integrationName} synchronisieren.`,
                inviteEmployees: 'Mitarbeitende einladen',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') =>
                    `${integrationName}-Mitarbeiterdatensätze importieren und Mitarbeitende zu diesem Arbeitsbereich einladen.`,
                createEntities: 'Entitäten automatisch erstellen',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') =>
                    `Expensify legt automatisch Lieferanten in ${integrationName} an, wenn sie noch nicht existieren, und erstellt beim Export von Rechnungen automatisch Kunden.`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') =>
                    `Jedes Mal, wenn ein Bericht über Expensify ACH bezahlt wird, wird die entsprechende Rechnungszahlung im untenstehenden ${integrationName}-Konto erstellt.`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `${integrationName}-Rechnungskonto`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `${integrationName}-Konto für Rechnungseingänge`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') =>
                    `Wählen Sie, von welchem Konto Sie Rechnungen bezahlen möchten, und wir erstellen die Zahlung in ${integrationName}.`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') =>
                    `Wähle aus, wo Rechnungszahlungen eingehen sollen, und wir erstellen die Zahlung in ${integrationName}.`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `${integrationName}-Währungskursgebührenkonto`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') =>
                    `Wenn Ihr Unternehmen die Währungsumrechnungskosten für eine im Ausland getätigte Zahlung übernimmt, buchen wir diese Kosten in ${integrationName} als Journalbuchung auf dieses Konto.`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Wir gleichen den Händlernamen der Debitkartentransaktion automatisch mit allen entsprechenden Lieferanten in ${integrationName} ab. Falls keine Lieferanten vorhanden sind, erstellen wir zur Zuordnung einen Lieferanten „Debit Card Misc.“.`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Wir gleichen den Händlernamen der Kreditkartentransaktion automatisch mit allen entsprechenden Lieferanten in ${integrationName} ab. Falls keine Lieferanten vorhanden sind, erstellen wir für die Verknüpfung einen Lieferanten „Credit Card Misc.“.`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: 'Debitkarte',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Kreditkarte',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Lieferantenrechnung',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Buchung',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Prüfen',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Wir erstellen für jeden Expensify-Bericht eine detaillierte Lieferantenrechnung mit dem Datum der letzten Ausgabe und fügen sie dem untenstehenden Konto hinzu. Ist dieser Zeitraum abgeschlossen, buchen wir auf den 1. Tag der nächsten offenen Periode.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: 'Wähle aus, wohin Debitkartentransaktionen exportiert werden sollen.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Wähle aus, wohin die Kreditkartentransaktionen exportiert werden sollen.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]:
                    'Wähle einen Lieferanten aus, der auf alle Kreditkartentransaktionen angewendet werden soll.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Lieferantenrechnungen sind nicht verfügbar, wenn Standorte aktiviert sind. Bitte wählen Sie eine andere Exportoption.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Schecks sind nicht verfügbar, wenn Standorte aktiviert sind. Bitte wähle eine andere Exportoption.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Buchungssätze sind nicht verfügbar, wenn Steuern aktiviert sind. Bitte wähle eine andere Exportoption.',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Wähle ein gültiges Konto für den Export von Lieferantenrechnungen aus',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Wähle ein gültiges Konto für den Export des Buchungssatzes',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Wähle ein gültiges Konto für den Scheckexport',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `Um den Export von Kreditorenrechnungen zu verwenden, richte in ${integrationName} ein Kreditorenkonto ein`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') =>
                    `Um den Export von Buchungsjournalen zu verwenden, richte ein Journal-Konto in ${integrationName} ein`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') =>
                    `Um den Scheck-Export zu verwenden, richte ein Bankkonto in ${integrationName} ein`,
            },
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `Fügen Sie das Konto in ${integrationName} hinzu und synchronisieren Sie die Verbindung erneut.`,
            accountingMethods: {
                label: 'Wann exportieren',
                description: 'Wähle aus, wann die Ausgaben exportiert werden sollen:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Barzahlung',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen aus eigener Tasche werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagenausgaben werden beim Bezahlen exportiert',
                },
            },
        },
        workspaceList: {
            joinNow: 'Jetzt beitreten',
            askToJoin: 'Beitritt anfragen',
        },
        xero: {
            organization: 'Xero-Organisation',
            organizationDescription: 'Wähle die Xero-Organisation aus, aus der du Daten importieren möchtest.',
            importDescription: 'Wähle aus, welche Kontierungskonfigurationen aus Xero nach Expensify importiert werden sollen.',
            accountsDescription: 'Ihr Xero-Kontenplan wird in Expensify als Kategorien importiert.',
            accountsSwitchTitle: 'Wählen Sie, ob neue Konten als aktivierte oder deaktivierte Kategorien importiert werden sollen.',
            accountsSwitchDescription: 'Aktivierte Kategorien stehen Mitgliedern bei der Erstellung ihrer Ausgaben zur Auswahl.',
            trackingCategories: 'Verfolgungskategorien',
            trackingCategoriesDescription: 'Wählen Sie aus, wie Xero-Trackingkategorien in Expensify behandelt werden sollen.',
            mapTrackingCategoryTo: (categoryName: string) => `Xero-Kategorie ${categoryName} zuordnen zu`,
            mapTrackingCategoryToDescription: (categoryName: string) => `Wähle, wohin ${categoryName} beim Export nach Xero zugeordnet werden soll.`,
            customers: 'Kunden erneut abrechnen',
            customersDescription:
                'Wähle aus, ob Kund:innen in Expensify erneut abgerechnet werden sollen. Deine Xero-Kundenkontakte können Ausgaben zugeordnet werden und werden als Verkaufsrechnung nach Xero exportiert.',
            taxesDescription: 'Wählen Sie aus, wie Xero-Steuern in Expensify gehandhabt werden sollen.',
            notImported: 'Nicht importiert',
            notConfigured: 'Nicht konfiguriert',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Standardkontakt für Xero',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: 'Tags',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: 'Berichtsfelder',
            },
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach Xero exportiert werden.',
            purchaseBill: 'Einkaufsrechnung',
            exportDeepDiveCompanyCard:
                'Exportierte Ausgaben werden als Banktransaktionen auf das unten angegebene Xero-Bankkonto gebucht, und die Buchungsdaten entsprechen den Daten auf Ihrem Kontoauszug.',
            bankTransactions: 'Banktransaktionen',
            travelBillingDescription: 'Reisekosten werden als Banktransaktionen auf das unten angegebene Xero-Konto exportiert.',
            xeroBankAccount: 'Xero-Bankkonto',
            bankAccount: 'Bankkonto',
            xeroBankAccountDescription: 'Wählen Sie, wo Spesen als Banktransaktionen verbucht werden.',
            exportExpensesDescription: 'Berichte werden als Einkaufsrechnung mit dem unten ausgewählten Datum und Status exportiert.',
            purchaseBillDate: 'Rechnungsdatum des Einkaufs',
            exportInvoices: 'Rechnungen exportieren als',
            salesInvoice: 'Verkaufsrechnung',
            exportInvoicesDescription: 'Verkaufsrechnungen zeigen immer das Datum an, an dem die Rechnung versendet wurde.',
            advancedConfig: {
                autoSyncDescription: 'Expensify wird sich jeden Tag automatisch mit Xero synchronisieren.',
                purchaseBillStatusTitle: 'Status der Einkaufsrechnung',
                reimbursedReportsDescription: 'Jedes Mal, wenn ein Bericht über Expensify ACH bezahlt wird, wird die entsprechende Rechnungszahlung im untenstehenden Xero-Konto erstellt.',
                xeroBillPaymentAccount: 'Xero-Rechnungszahlungskonto',
                xeroInvoiceCollectionAccount: 'Xero-Forderungskonto für Rechnungen',
                xeroBillPaymentAccountDescription: 'Wählen Sie, von wo aus Sie Rechnungen bezahlen möchten, und wir erstellen die Zahlung in Xero.',
                invoiceAccountSelectorDescription: 'Wählen Sie aus, wohin Rechnungzahlungen eingehen sollen, und wir erstellen die Zahlung in Xero.',
                xeroFxExpenseAccount: 'Xero-Konto für Währungsumrechnungsgebühren',
                fxExpenseAccountDescription:
                    'Wenn Ihr Unternehmen die Kosten für die Währungsumrechnung bei einer im Ausland getätigten Zahlung übernimmt, buchen wir diese Kosten in Xero auf dieses Konto als „Geldausgabe“-Transaktion.',
            },
            exportDate: {
                label: 'Rechnungsdatum des Einkaufs',
                description: 'Verwenden Sie dieses Datum beim Export von Berichten nach Xero.',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum der letzten Ausgabe',
                        description: 'Datum der letzten Ausgabe im Bericht.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum, an dem der Bericht nach Xero exportiert wurde.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Eingereichtes Datum',
                        description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.',
                    },
                },
            },
            invoiceStatus: {
                label: 'Status der Einkaufsrechnung',
                description: 'Verwende diesen Status beim Exportieren von Einkaufsrechnungen nach Xero.',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: 'Entwurf',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: 'Ausstehende Genehmigung',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: 'Ausstehende Zahlung',
                },
            },
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: 'Bitte fügen Sie das Konto in Xero hinzu und synchronisieren Sie die Verbindung erneut',
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in Xero hinzu und synchronisieren Sie die Verbindung erneut',
            accountingMethods: {
                label: 'Wann exportieren',
                description: 'Wähle aus, wann die Ausgaben exportiert werden sollen:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Barzahlung',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen aus eigener Tasche werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagenausgaben werden beim Bezahlen exportiert',
                },
            },
        },
        sageIntacct: {
            preferredExporter: 'Bevorzugte*r Exporteur*in',
            taxSolution: 'Steuerlösung',
            notConfigured: 'Nicht konfiguriert',
            exportDate: {
                label: 'Exportdatum',
                description: 'Verwende dieses Datum beim Exportieren von Reports nach Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum der letzten Ausgabe',
                        description: 'Datum der letzten Ausgabe im Bericht.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum, an dem der Bericht nach Sage Intacct exportiert wurde.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Eingereichtes Datum',
                        description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.',
                    },
                },
            },
            reimbursableExpenses: {
                description: 'Legen Sie fest, wie aus eigener Tasche bezahlte Ausgaben nach Sage Intacct exportiert werden.',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: 'Spesenabrechnungen',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Lieferantenrechnungen',
                },
            },
            nonReimbursableExpenses: {
                description: 'Legen Sie fest, wie Firmenkarteneinkäufe nach Sage Intacct exportiert werden.',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: 'Kreditkarten',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Lieferantenrechnungen',
                },
            },
            travelBillingDescription: 'Reisekosten werden als Kreditkartenbelastungen in das unten angegebene Sage Intacct-Konto exportiert.',
            creditCardAccount: 'Kreditkartenkonto',
            defaultVendor: 'Standardanbieter',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable
                    ? `Legen Sie einen Standardlieferanten fest, der auf erstattungsfähige Ausgaben angewendet wird, für die es keinen passenden Lieferanten in Sage Intacct gibt.`
                    : `Ausgaben, die keinen Ihrer Sage Intacct-Lieferanten zugeordnet werden können, werden standardmäßig diesem Lieferanten zugewiesen.`,
            exportDescription: 'Konfigurieren Sie, wie Expensify Daten nach Sage Intacct exportiert.',
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: `Bitte fügen Sie das Konto in Sage Intacct hinzu und synchronisieren Sie die Verbindung erneut`,
            autoSync: 'Automatische Synchronisierung',
            autoSyncDescription: 'Expensify wird jeden Tag automatisch mit Sage Intacct synchronisiert.',
            inviteEmployees: 'Mitarbeitende einladen',
            inviteEmployeesDescription:
                'Importiere Sage Intacct-Mitarbeiterdatensätze und lade Mitarbeitende in diesen Workspace ein. Dein Genehmigungsworkflow ist standardmäßig auf Managergenehmigung eingestellt und kann auf der Seite „Mitglieder“ weiter konfiguriert werden.',
            syncReimbursedReports: 'Erstattete Berichte synchronisieren',
            syncReimbursedReportsDescription:
                'Jedes Mal, wenn ein Bericht über Expensify ACH bezahlt wird, wird die entsprechende Rechnungszahlung im untenstehenden Sage-Intacct-Konto erstellt.',
            paymentAccount: 'Sage Intacct Zahlungskonto',
            accountingMethods: {
                label: 'Wann exportieren',
                description: 'Wähle aus, wann die Ausgaben exportiert werden sollen:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Barzahlung',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen aus eigener Tasche werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagenausgaben werden beim Bezahlen exportiert',
                },
            },
            fxExpenseAccount: 'Sage Intacct Konto für Währungsumrechnungsgebühren',
            fxExpenseAccountDescription:
                'Wenn Ihr Unternehmen die Kosten für die Währungsumrechnung bei einer im Ausland getätigten Zahlung übernimmt, buchen wir diese Kosten in Sage Intacct als Journalbuchung auf dieses Konto.',
        },
        certinia: {
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: 'Unternehmen',
            autoSyncDescription: 'Expensify wird jeden Tag automatisch mit Certinia synchronisiert.',
            syncReimbursedReportsDescription:
                'Wenn diese Option aktiviert ist, wird jedes Mal, wenn eine zu zahlende Rechnung in FFA bezahlt wird, der zugehörige Expensify-Bericht automatisch als erstattet markiert.',
            taxNonBillable: 'Steuer als nicht abrechenbar exportieren',
            taxNonBillableDescription:
                'Beim Exportieren abrechenbarer Ausgaben, die mit Steuersätzen aus Expensify codiert sind, wird der Steueranteil beim Export nach Certinia PSA als nicht abrechenbar markiert.',
            foreignCurrencyAmount: 'Betrag in Fremdwährung exportieren',
            foreignCurrencyAmountDescription:
                'Wenn Sie erstattungsfähige Ausgaben als Spesenabrechnungen exportieren, exportieren wir den ursprünglichen Fremdwährungsbetrag jeder Transaktion nach Certinia, falls vorhanden.',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach Certinia exportiert werden.',
            payableInvoices: 'Fällige Rechnungen',
            exportStatus: {
                label: 'Status der zu zahlenden Rechnung',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: 'Abschließen',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: 'In Bearbeitung',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: 'Genehmigt',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: 'Übermittelt',
                },
            },
            reportExportStatus: {
                label: 'Status der Spesenabrechnung',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: 'Genehmigt',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: 'Übermittelt',
                },
            },
            exportDate: {
                label: 'Fälligkeitstag der Rechnung',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: 'Datum der letzten Ausgabe',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: 'Datum der Berichtseinreichung',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: 'Exportdatum',
                },
            },
            exportReimbursable: {
                label: 'Erstattungsfähige Ausgaben exportieren als',
                helperText: 'Als erstattungsfähig markierte Ausgaben werden als Verbindlichkeitsrechnungen auf den*die Mitarbeitende*n exportiert.',
            },
            exportNonReimbursable: {label: 'Nicht erstattungsfähige Ausgaben exportieren als'},
            expenseReports: 'Spesenabrechnungen',
            exportReimbursableExpenseReports: {helperText: 'Als erstattungsfähig markierte Ausgaben werden als Spesenabrechnungen für Mitarbeitende exportiert.'},
            exportNonReimbursableExpenseReports: {helperText: 'Als nicht erstattungsfähig markierte Ausgaben werden als Spesenabrechnungen für Mitarbeitende exportiert.'},
            noVendorsFoundDescription: 'Bitte synchronisieren Sie die Verbindung erneut, nachdem Lieferanten in Certinia hinzugefügt wurden.',
            noCompaniesFound: 'Keine Unternehmen gefunden',
            noCompaniesFoundDescription: 'Bitte synchronisieren Sie die Verbindung erneut, nachdem Unternehmen in Certinia hinzugefügt wurden.',
            prerequisites: {
                title: 'Bevor Sie die Verbindung herstellen',
                installBundle: 'Installieren Sie das Expensify-Paket',
                installBundlePSAHeader: 'Für PSA/SRP-Verbindungen:',
                installBundleDescription: 'Installieren Sie das Expensify-Paket in Salesforce, indem Sie auf diesen Link klicken:',
                installBundlePSALink: ({version}: {version: string}) => `PSA/SRP Expensify Bundle installieren (Version ${version})`,
                installBundleFFAHeader: 'Für FFA-Verbindungen:',
                installBundleFFALink: ({version}: {version: string}) => `FFA-Expensify-Paket installieren (Version ${version})`,
                installBundleConfirm: 'Ich habe das Paket installiert',
                setupContacts: 'Benutzer und Kontakte einrichten',
                setupContactsBullet1:
                    'Erstellen Sie sowohl einen Benutzer als auch einen Kontakt für sich selbst in Certinia, falls diese noch nicht vorhanden sind, und stellen Sie sicher, dass die E‑Mail-Adresse mit Ihrer primären E‑Mail-Adresse in Expensify übereinstimmt.',
                setupContactsBullet2:
                    'Erstellen Sie Kontakte für alle Mitarbeitenden, die Spesenabrechnungen einreichen werden, sowie für alle Berichtsgenehmigenden. Stellen Sie sicher, dass die E‑Mail-Adresse jedes Kontakts mit der E‑Mail-Adresse des Expensify-Kontos der jeweiligen Mitarbeitenden übereinstimmt.',
                setupContactsBullet3: 'Legen Sie die Berechtigungssteuerung für Ihre Benutzer für jeden Kontakt/Ressource fest.',
                setupContactsConfirm: 'Ich habe den Benutzer und die Kontakte eingerichtet',
                oauth: 'Über Salesforce anmelden',
                oauthDescription: 'Um die Einrichtung abzuschließen, müssen Sie sich über Salesforce und Certinia anmelden.\n\nVerwenden Sie die Schaltfläche unten, um fortzufahren.',
                connectButton: 'Mit Certinia verbinden',
                connectSandboxButton: 'Mit Certinia Sandbox verbinden',
            },
            import: {
                chartOfAccounts: 'Kontenplan',
                chartOfAccountsDescription: 'Der Kontenplan wird als Kategorien in Expensify importiert.',
                dimensionMapping: ({n}: {n: number}) => `Dimension ${n}`,
                dimensions: {dimension1: 'Dimension 1', dimension2: 'Dimension 2', dimension3: 'Dimension 3', dimension4: 'Dimension 4'},
                doNotMap: 'Nicht zuordnen',
                doNotMapSubtitle: 'Mitarbeiterressource standardmäßig verwenden',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: 'Nicht zuordnen',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: 'Als Tags importiert',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: 'Als Berichtsfelder importiert',
                },
                expenseTypeGlaMappings: 'Ausgabentyp-GLA-Zuordnungen',
                expenseTypeGlaMappingsDescription: 'FinancialForce Expense Type GLA-Zuordnungen werden als Kategorien in Expensify importiert.',
                tagsMappedTo: 'Tags sollten zugeordnet werden zu',
                milestones: 'Meilensteine',
                milestonesDescription: 'Wenn aktiviert, werden mit PSA-Projekten verknüpfte Meilensteine mit Expensify synchronisiert.',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: 'Projekte und Zuweisungen',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: 'Projekte',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: 'Zuweisungen',
                },
            },
            fxExpenseAccount: 'Konto für Währungsumrechnungsgebühren',
            fxExpenseAccountDescription:
                'Wenn Ihr Unternehmen die Kosten für die Währungsumrechnung bei einer im Ausland getätigten Zahlung übernimmt, fügen wir diese Kosten der Verbindlichkeitsrechnung als Position hinzu, die diesem Konto zugeordnet ist.',
            noExpenseAccountsFound: 'Keine Konten gefunden',
            noExpenseAccountsFoundDescription: 'Bitte synchronisieren Sie die Verbindung erneut, nachdem Hauptbuchkonten in Certinia hinzugefügt wurden.',
        },
        netsuite: {
            subsidiary: 'Tochtergesellschaft',
            subsidiarySelectDescription: 'Wähle die Tochtergesellschaft in NetSuite aus, aus der du Daten importieren möchtest.',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach NetSuite exportiert werden.',
            exportInvoices: 'Rechnungen exportieren nach',
            journalEntriesTaxPostingAccount: 'Steuerbuchungskonto für Buchungssätze',
            journalEntriesProvTaxPostingAccount: 'Buchungszeilen-Konto für Provinzsteuerbuchungen',
            foreignCurrencyAmount: 'Betrag in Fremdwährung exportieren',
            exportToNextOpenPeriod: 'In die nächste offene Periode exportieren',
            exportToNextOpenPeriodLockedSubtitle:
                'Um den Export in die nächste offene Periode zu deaktivieren, deaktiviere zuerst die Aufteilung nicht erstattungsfähiger Exporte nach Periode.',
            splitExportsByPostingPeriod: 'Exporte nach Buchungsperiode aufteilen',
            splitExportsByPostingPeriodSubtitle:
                'Aktiviere den Export in die nächste offene Periode, um die Aufteilung nicht erstattungsfähiger Exporte nach Periode in NetSuite zu aktivieren',
            nonReimbursableJournalPostingAccount: 'Nicht erstattungsfähiges Konto für Buchungssätze',
            reimbursableJournalPostingAccount: 'Konto für die Verbuchung erstattungsfähiger Posten',
            journalPostingPreference: {
                label: 'Bevorzugte Verbuchung von Journalbuchungen',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: 'Einzelner Eintrag für jede Ausgabe',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: 'Einzelner, aufgegliederter Eintrag für jeden Bericht',
                },
            },
            invoiceItem: {
                label: 'Rechnungsposition',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: 'Erstelle eine für mich',
                        description: 'Wir erstellen beim Export eine „Expensify-Rechnungsposition“ für dich, falls noch keine vorhanden ist.',
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: 'Vorhandene auswählen',
                        description: 'Wir verknüpfen Rechnungen von Expensify mit dem unten ausgewählten Eintrag.',
                    },
                },
            },
            exportDate: {
                label: 'Exportdatum',
                description: 'Verwende dieses Datum beim Exportieren von Berichten nach NetSuite.',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum der letzten Ausgabe',
                        description: 'Datum der letzten Ausgabe im Bericht.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum, an dem der Bericht nach NetSuite exportiert wurde.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: 'Eingereichtes Datum',
                        description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.',
                    },
                },
            },
            creditCardAccount: 'Kreditkartenkonto',
            creditCardAccountHelperText: (isSet: boolean) =>
                isSet
                    ? 'Wir verwenden dieses Konto für Karten, die kein eigenes Exportkonto haben.'
                    : 'Wähle ein Standardkonto. Wir verwenden es für Karten, die kein eigenes Exportkonto haben.',
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) =>
                isSet ? 'Wir verwenden diesen Lieferanten für Ausgaben ohne Lieferanten.' : 'Wähle einen Standardlieferanten. Wir verwenden ihn für Ausgaben ohne Lieferanten.',
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: 'Kreditkartenbuchungen',
                        nonReimbursableDescription: 'Ausgaben von Firmenkarten werden als einzelne Kreditkartenbuchungen in NetSuite exportiert, mit dem Datum des jeweiligen Kaufs.',
                        legacyTaxHelper: 'Kreditkartenbuchungen unterstützen die NetSuite-Legacy-Steuer nicht. Wenn du Legacy-Steuer verwendest, wähle einen anderen Exporttyp.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: 'Spesenabrechnungen',
                        reimbursableDescription: 'Auslagen aus eigener Tasche werden als Spesenberichte nach NetSuite exportiert.',
                        nonReimbursableDescription: 'Firmenkartenausgaben werden als Spesenabrechnungen nach NetSuite exportiert.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: 'Lieferantenrechnungen',
                        reimbursableDescription: Str.dedent(`
                            Auslagen aus eigener Tasche werden als Rechnungen exportiert, die an den unten angegebenen NetSuite-Lieferanten zahlbar sind.

                            Wenn du für jede Karte einen bestimmten Lieferanten festlegen möchtest, gehe zu *Einstellungen > Domains > Firmenkarten*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Ausgaben mit Firmenkarten werden als Rechnungen exportiert, die an den unten angegebenen NetSuite-Lieferanten zahlbar sind.

                            Wenn du für jede Karte einen eigenen Lieferanten festlegen möchtest, gehe zu *Einstellungen > Domains > Firmenkarten*.
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: 'Buchungssätze',
                        reimbursableDescription: Str.dedent(`
                            Auslagen werden als Buchungssätze auf das unten angegebene NetSuite-Konto exportiert.

                            Wenn Sie für jede Karte einen bestimmten Lieferanten festlegen möchten, gehen Sie zu *Einstellungen > Domains > Firmenkarten*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Firmenkartenausgaben werden als Buchungssätze in das unten angegebene NetSuite-Konto exportiert.

                            Wenn du für jede Karte einen bestimmten Lieferanten festlegen möchtest, gehe zu *Einstellungen > Domains > Firmenkarten*.
                        `),
                        travelDescription: 'Reisekosten werden als Journaleinträge in das unten angegebene NetSuite-Konto exportiert.',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    'Wenn Sie die Export-Einstellung für Unternehmenskarten auf Spesenabrechnungen umstellen, werden NetSuite-Lieferanten und Buchungskonten für einzelne Karten deaktiviert.\n\nKeine Sorge, wir speichern Ihre bisherigen Auswahlen, falls Sie später wieder zurückwechseln möchten.',
            },
            advancedConfig: {
                autoSyncDescription: 'Expensify wird automatisch jeden Tag mit NetSuite synchronisiert.',
                reimbursedReportsDescription:
                    'Jedes Mal, wenn ein Bericht über Expensify ACH bezahlt wird, wird die entsprechende Rechnungszahlung im untenstehenden NetSuite-Konto erstellt.',
                reimbursementsAccount: 'Konto für Erstattungen',
                reimbursementsAccountDescription: 'Wähle das Bankkonto, das du für Rückerstattungen verwenden möchtest, und wir erstellen die zugehörige Zahlung in NetSuite.',
                collectionsAccount: 'Inkassokonto',
                collectionsAccountDescription: 'Sobald eine Rechnung in Expensify als bezahlt markiert und nach NetSuite exportiert wurde, erscheint sie auf dem untenstehenden Konto.',
                approvalAccount: 'Kreditorenfreigabekonto',
                approvalAccountDescription:
                    'Wählen Sie das Konto aus, gegen das Transaktionen in NetSuite genehmigt werden. Wenn Sie erstattete Berichte synchronisieren, ist dies auch das Konto, gegen das Rechnungszahlungen erstellt werden.',
                defaultApprovalAccount: 'NetSuite-Standard',
                inviteEmployees: 'Mitarbeitende einladen und Freigaben festlegen',
                inviteEmployeesDescription:
                    'NetSuite-Mitarbeitendendaten importieren und Mitarbeitende zu diesem Arbeitsbereich einladen. Ihr Genehmigungs-Workflow wird standardmäßig auf Managergenehmigung eingestellt und kann auf der Seite *Mitglieder* weiter konfiguriert werden.',
                autoCreateEntities: 'Mitarbeitende/Lieferanten automatisch erstellen',
                enableCategories: 'Neu importierte Kategorien aktivieren',
                customFormID: 'Benutzerdefinierte Formular-ID',
                customFormIDDescription:
                    'Standardmäßig erstellt Expensify Buchungen mit dem in NetSuite festgelegten bevorzugten Transaktionsformular. Alternativ können Sie ein bestimmtes Transaktionsformular zur Verwendung festlegen.',
                customFormIDReimbursable: 'Auslage',
                customFormIDNonReimbursable: 'Firmenkartenausgabe',
                exportReportsTo: {
                    label: 'Genehmigungsstufe für Spesenabrechnungen',
                    description:
                        'Sobald ein Spesenbericht in Expensify genehmigt und nach NetSuite exportiert wurde, können Sie in NetSuite vor der Verbuchung eine zusätzliche Genehmigungsstufe festlegen.',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'Standardvorgabe für NetSuite',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: 'Nur von Vorgesetzten genehmigt',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: 'Nur Buchhaltung genehmigt',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: 'Von Vorgesetzter und Buchhaltung genehmigt',
                    },
                },
                accountingMethods: {
                    label: 'Wann exportieren',
                    description: 'Wähle aus, wann die Ausgaben exportiert werden sollen:',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Barzahlung',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen aus eigener Tasche werden nach endgültiger Genehmigung exportiert',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagenausgaben werden beim Bezahlen exportiert',
                    },
                },
                exportVendorBillsTo: {
                    label: 'Genehmigungsstufe für Lieferantenrechnungen',
                    description:
                        'Sobald eine Lieferantenrechnung in Expensify genehmigt und nach NetSuite exportiert wurde, können Sie in NetSuite vor der Verbuchung eine weitere Genehmigungsstufe festlegen.',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'Standardvorgabe für NetSuite',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: 'Ausstehende Genehmigung',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: 'Zur Buchung freigegeben',
                    },
                },
                exportJournalsTo: {
                    label: 'Genehmigungsstufe für Buchungssätze',
                    description:
                        'Sobald eine Buchungszeile in Expensify genehmigt und nach NetSuite exportiert wurde, können Sie in NetSuite vor der Verbuchung eine weitere Genehmigungsstufe festlegen.',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'Standardvorgabe für NetSuite',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: 'Ausstehende Genehmigung',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: 'Zur Buchung freigegeben',
                    },
                },
                error: {
                    customFormID: 'Bitte gib eine gültige numerische benutzerdefinierte Formular-ID ein',
                },
                fxExpenseAccount: 'Konto für Währungsumrechnungsgebühren',
                fxExpenseAccountDescription:
                    'Wenn Ihr Unternehmen die Währungsumrechnungskosten für eine im Ausland gezahlte Erstattung übernimmt, buchen wir diese Kosten als Buchungssatz auf das untenstehende NetSuite-Konto.',
            },
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: 'Bitte fügen Sie das Konto in NetSuite hinzu und synchronisieren Sie die Verbindung erneut.',
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in NetSuite hinzu und synchronisieren Sie die Verbindung erneut',
            noItemsFound: 'Keine Rechnungspositionen gefunden',
            noItemsFoundDescription: 'Bitte fügen Sie Rechnungsposten in NetSuite hinzu und synchronisieren Sie die Verbindung erneut',
            noSubsidiariesFound: 'Keine Tochtergesellschaften gefunden',
            noSubsidiariesFoundDescription: 'Bitte füge in NetSuite eine Tochtergesellschaft hinzu und synchronisiere die Verbindung erneut',
            tokenInput: {
                title: 'NetSuite-Einrichtung',
                tokenAuthenticationPrompt: {
                    beforeLink: 'Oder stattdessen mit',
                    link: 'tokenbasierter Authentifizierung',
                    afterLink: '(SOAP) verbinden.',
                },
                formSteps: {
                    installBundle: {
                        title: 'Expensify-Bundle installieren',
                        description: 'Wechsel in NetSuite zu *Customization > SuiteBundler > Search & Install Bundles*, suche nach „Expensify“ und installiere das Bundle.',
                    },
                    enableTokenAuthentication: {
                        title: 'Tokenbasierte Authentifizierung aktivieren',
                        description: 'Gehe in NetSuite zu *Setup > Company > Enable Features > SuiteCloud* und aktiviere *token-based authentication*.',
                    },
                    enableSoapServices: {
                        title: 'SOAP-Webdienste aktivieren',
                        description: 'Gehe in NetSuite zu *Setup > Company > Enable Features > SuiteCloud* und aktiviere *SOAP Web Services*.',
                    },
                    createAccessToken: {
                        title: 'Zugriffstoken erstellen',
                        description:
                            'Gehe in NetSuite zu *Setup > Users/Roles > Access Tokens* und erstelle ein Zugriffstoken für die App „Expensify“ und entweder die Rolle „Expensify Integration“ oder „Administrator“.\n\n*Wichtig:* Stelle sicher, dass du die *Token ID* und das *Token Secret* aus diesem Schritt speicherst. Du brauchst sie für den nächsten Schritt.',
                    },
                    enterCredentials: {
                        title: 'Gib deine NetSuite-Anmeldedaten ein',
                        formInputs: {
                            netSuiteAccountID: 'NetSuite-Konto-ID',
                            netSuiteTokenID: 'Token-ID',
                            netSuiteTokenSecret: 'Token-Secret',
                        },
                        netSuiteAccountIDDescription: 'Wechsel in NetSuite zu *Setup > Integration > SOAP Web Services Preferences*.',
                    },
                    enableOAuth: {
                        title: 'OAuth 2.0 aktivieren',
                        description: 'Gehen Sie in NetSuite zu *Setup > Company > Enable Features > SuiteCloud* und aktivieren Sie unter *Manage Authentication* die Option *OAuth 2.0*.',
                    },
                    enableRestWebServices: {
                        title: 'REST-Webdienste aktivieren',
                        description:
                            'Gehen Sie in NetSuite zu *Setup > Company > Enable Features > SuiteCloud* und aktivieren Sie unter *SuiteTalk (Web Services)* die Option *REST Web Services*.',
                    },
                },
            },
            import: {
                expenseCategories: 'Ausgabenkategorien',
                expenseCategoriesDescription: 'Ihre NetSuite-Spesenkategorien werden als Kategorien in Expensify importiert.',
                crossSubsidiaryCustomers: 'Konzernübergreifende Kunden/Projekte',
                importFields: {
                    departments: {
                        title: 'Abteilungen',
                        subtitle: 'Wählen Sie aus, wie die NetSuite-*Abteilungen* in Expensify behandelt werden sollen.',
                    },
                    classes: {
                        title: 'Kategorien',
                        subtitle: 'Wählen Sie aus, wie *Klassen* in Expensify behandelt werden sollen.',
                    },
                    locations: {
                        title: 'Standorte',
                        subtitle: 'Wählen Sie, wie *Standorte* in Expensify behandelt werden sollen.',
                    },
                },
                customersOrJobs: {
                    title: 'Kunden/Projekte',
                    subtitle: 'Wähle aus, wie NetSuite-*Kunden* und *Projekte* in Expensify behandelt werden sollen.',
                    importCustomers: 'Kunden importieren',
                    importJobs: 'Projekte importieren',
                    customers: 'Kund:innen',
                    jobs: 'Projekte',
                    label: (importFields: string[], importType: string) => `${importFields.join('und')}, ${importType}`,
                },
                importTaxDescription: 'Steuergruppen aus NetSuite importieren.',
                importCustomFields: {
                    chooseOptionBelow: 'Wähle unten eine Option aus:',
                    label: (importedTypes: string[]) => `Importiert als ${importedTypes.join('und')}`,
                    requiredFieldError: (fieldName: string) => `Bitte gib ${fieldName} ein`,
                    customSegments: {
                        title: 'Benutzerdefinierte Segmente/Datensätze',
                        addText: 'Benutzerdefiniertes Segment/Datensatz hinzufügen',
                        recordTitle: 'Benutzerdefiniertes Segment/Datensatz',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: 'Detaillierte Anweisungen anzeigen',
                        helpText: 'zur Konfiguration benutzerdefinierter Segmente/Datensätze.',
                        emptyTitle: 'Benutzerdefiniertes Segment oder benutzerdefinierten Datensatz hinzufügen',
                        fields: {
                            segmentName: 'Name',
                            internalID: 'Interne ID',
                            scriptID: 'Skript-ID',
                            customRecordScriptID: 'Transaktionsspalten-ID',
                            mapping: 'Angezeigt als',
                        },
                        removeTitle: 'Benutzerdefiniertes Segment/Datensatz entfernen',
                        removePrompt: 'Möchten Sie dieses benutzerdefinierte Segment/den benutzerdefinierten Datensatz wirklich entfernen?',
                        addForm: {
                            customSegmentName: 'Benutzerdefinierter Segmentname',
                            customRecordName: 'benutzerdefinierter Datensatzname',
                            segmentTitle: 'Benutzerdefiniertes Segment',
                            customSegmentAddTitle: 'Benutzerdefinierten Abschnitt hinzufügen',
                            customRecordAddTitle: 'Benutzerdefinierten Eintrag hinzufügen',
                            recordTitle: 'Benutzerdefinierter Datensatz',
                            segmentRecordType: 'Möchtest du ein benutzerdefiniertes Segment oder einen benutzerdefinierten Datensatz hinzufügen?',
                            customSegmentNameTitle: 'Wie heißt das benutzerdefinierte Segment?',
                            customRecordNameTitle: 'Wie lautet der Name des benutzerdefinierten Datensatzes?',
                            customSegmentNameFooter: `Benutzerdefinierte Segmentnamen finden Sie in NetSuite auf der Seite *Customizations > Links, Records & Fields > Custom Segments*.

_Für ausführlichere Anweisungen [besuchen Sie unsere Hilfeseite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})._`,
                            customRecordNameFooter: `Sie finden benutzerdefinierte Datensatznamen in NetSuite, indem Sie „Transaction Column Field“ in die globale Suche eingeben.

_Für ausführlichere Anweisungen [besuchen Sie unsere Hilfeseite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})._`,
                            customSegmentInternalIDTitle: 'Wie lautet die interne ID?',
                            customSegmentInternalIDFooter: `Stelle zunächst sicher, dass du die internen IDs in NetSuite unter *Home > Set Preferences > Show Internal ID* aktiviert hast.

Du findest die internen IDs benutzerdefinierter Segmente in NetSuite unter:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Klicke auf ein benutzerdefiniertes Segment.
3. Klicke auf den Hyperlink neben *Custom Record Type*.
4. Suche die interne ID in der Tabelle unten.

_Für detailliertere Anweisungen [besuche unsere Hilfeseite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordInternalIDFooter: `Sie finden die internen IDs benutzerdefinierter Datensätze in NetSuite, indem Sie wie folgt vorgehen:

1. Geben Sie „Transaction Line Fields“ in die globale Suche ein.
2. Klicken Sie auf einen benutzerdefinierten Datensatz.
3. Suchen Sie die interne ID auf der linken Seite.

_Für ausführlichere Anweisungen [besuchen Sie unsere Hilfeseite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentScriptIDTitle: 'Wie lautet die Skript-ID?',
                            customSegmentScriptIDFooter: `Sie finden die Skript-IDs benutzerdefinierter Segmente in NetSuite unter:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Klicken Sie auf ein benutzerdefiniertes Segment.
3. Klicken Sie unten auf die Registerkarte *Application and Sourcing* und dann:
    a. Wenn Sie das benutzerdefinierte Segment in Expensify als *Tag* (auf Positionsebene) anzeigen möchten, klicken Sie auf die Unterregisterkarte *Transaction Columns* und verwenden Sie die *Field ID*.
    b. Wenn Sie das benutzerdefinierte Segment in Expensify als *Berichts­feld* (auf Berichtsebene) anzeigen möchten, klicken Sie auf die Unterregisterkarte *Transactions* und verwenden Sie die *Field ID*.

_Für detailliertere Anweisungen [besuchen Sie unsere Hilfeseite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordScriptIDTitle: 'Wie lautet die Transaktionsspalten-ID?',
                            customRecordScriptIDFooter: `Benutzerdefinierte Datensatz-Skript-IDs finden Sie in NetSuite unter:

1. Geben Sie „Transaction Line Fields“ in die globale Suche ein.
2. Öffnen Sie einen benutzerdefinierten Datensatz.
3. Suchen Sie die Skript-ID auf der linken Seite.

_Für detailliertere Anweisungen [besuchen Sie unsere Hilfeseite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})._`,
                            customSegmentMappingTitle: 'Wie soll dieses benutzerdefinierte Segment in Expensify angezeigt werden?',
                            customRecordMappingTitle: 'Wie soll dieser benutzerdefinierte Datensatz in Expensify angezeigt werden?',
                        },
                        errors: {
                            uniqueFieldError: (fieldName: string) => `Ein benutzerdefiniertes Segment/Datensatz mit dieser ${fieldName?.toLowerCase()} existiert bereits`,
                        },
                    },
                    customLists: {
                        title: 'Benutzerdefinierte Listen',
                        addText: 'Benutzerdefinierte Liste hinzufügen',
                        recordTitle: 'Benutzerdefinierte Liste',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: 'Detaillierte Anweisungen anzeigen',
                        helpText: 'zur Konfiguration benutzerdefinierter Listen.',
                        emptyTitle: 'Eigene Liste hinzufügen',
                        fields: {
                            listName: 'Name',
                            internalID: 'Interne ID',
                            transactionFieldID: 'Transaktionsfeld-ID',
                            mapping: 'Angezeigt als',
                        },
                        removeTitle: 'Benutzerdefinierte Liste entfernen',
                        removePrompt: 'Möchtest du diese benutzerdefinierte Liste wirklich entfernen?',
                        addForm: {
                            listNameTitle: 'Benutzerdefinierte Liste auswählen',
                            transactionFieldIDTitle: 'Wie lautet die Transaktionsfeld-ID?',
                            transactionFieldIDFooter: `Sie finden Transaktionsfeld-IDs in NetSuite, indem Sie diese Schritte ausführen:

1. Geben Sie „Transaction Line Fields“ in die globale Suche ein.
2. Klicken Sie auf eine benutzerdefinierte Liste.
3. Suchen Sie die Transaktionsfeld-ID auf der linken Seite.

_Für ausführlichere Anweisungen [besuchen Sie unsere Hilfeseite](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            mappingTitle: 'Wie soll diese benutzerdefinierte Liste in Expensify angezeigt werden?',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `Eine benutzerdefinierte Liste mit dieser Transaktionsfeld-ID existiert bereits`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'Standardmäßige NetSuite-Mitarbeiterperson',
                        description: 'Nicht in Expensify importiert, beim Export angewendet',
                        footerContent: (importField: string) =>
                            `Wenn Sie ${importField} in NetSuite verwenden, wenden wir beim Export in den Spesenbericht oder die Journalbuchung den auf dem Mitarbeitendendatensatz festgelegten Standardwert an.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: 'Tags',
                        description: 'Positionsebene',
                        footerContent: (importField: string) => `${startCase(importField)} wird für jede einzelne Ausgabe in einem Mitarbeitendenbericht auswählbar sein.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: 'Berichtsfelder',
                        description: 'Report-Ebene',
                        footerContent: (importField: string) => `${startCase(importField)}-Auswahl wird auf alle Ausgaben im Bericht der Mitarbeitenden angewendet.`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Sage Intacct-Einrichtung',
            prerequisitesTitle: 'Bevor du verbindest …',
            downloadExpensifyPackage: 'Lade das Expensify-Paket für Sage Intacct herunter',
            followSteps: 'Folge den Schritten in unserer Anleitung „How-to: Connect to Sage Intacct“',
            enterCredentials: 'Gib deine Sage Intacct-Anmeldedaten ein',
            entity: 'Rechtsträger',
            employeeDefault: 'Standardwert für Sage Intacct-Mitarbeiter',
            employeeDefaultDescription: 'Die Standardabteilung der*des Mitarbeitenden wird auf ihre Ausgaben in Sage Intacct angewendet, sofern eine vorhanden ist.',
            displayedAsTagDescription: 'Die Abteilung kann für jede einzelne Ausgabe im Bericht eines Mitarbeitenden ausgewählt werden.',
            displayedAsReportFieldDescription: 'Die Abteilungsauswahl wird auf alle Ausgaben im Bericht einer*s Mitarbeitenden angewendet.',
            toggleImportTitle: (mappingTitle: string) => `Wähle aus, wie Sage Intacct-<strong>${mappingTitle}</strong> in Expensify behandelt werden soll.`,
            expenseTypes: 'Ausgabenarten',
            expenseTypesDescription: 'Ihre Sage Intacct-Spesenarten werden in Expensify als Kategorien importiert.',
            accountTypesDescription: 'Ihr Sage Intacct-Kontenplan wird in Expensify als Kategorien importiert.',
            importTaxDescription: 'Steuersatz für Einkäufe aus Sage Intacct importieren.',
            userDefinedDimensions: 'Benutzerdefinierte Dimensionen',
            addUserDefinedDimension: 'Benutzerdefinierte Dimension hinzufügen',
            integrationName: 'Integrationsname',
            dimensionExists: 'Eine Dimension mit diesem Namen existiert bereits.',
            removeDimension: 'Benutzerdefinierte Dimension entfernen',
            removeDimensionPrompt: 'Sind Sie sicher, dass Sie diese benutzerdefinierte Dimension entfernen möchten?',
            userDefinedDimension: 'Benutzerdefinierte Dimension',
            addAUserDefinedDimension: 'Benutzerdefinierte Dimension hinzufügen',
            detailedInstructionsLink: 'Detaillierte Anweisungen anzeigen',
            detailedInstructionsRestOfSentence: 'beim Hinzufügen benutzerdefinierter Dimensionen.',
            userDimensionsAdded: () => ({
                one: '1 UDD hinzugefügt',
                other: (count: number) => `${count} UDDs hinzugefügt`,
            }),
            mappingTitle: (mappingName: SageIntacctMappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return 'Abteilungen';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return 'Klassen';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return 'Standorte';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return 'Kund:innen';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return 'Projekte (Jobs)';
                    default:
                        return 'Zuordnungen';
                }
            },
        },
        rillet: {
            rilletSetup: 'Rillet-Einrichtung',
            enterCredentials: 'Geben Sie Ihren Rillet-API-Schlüssel ein',
            howToFindAPIKey:
                '<strong>So finden Sie Ihren API-Schlüssel.</strong><ol><li>Melden Sie sich bei Rillet an</li><li>Navigieren Sie zu [Organisationsname] -> Organisationseinstellungen -> API-Zugriff</li><li>Erstellen Sie einen API-Schlüssel</li><li>Fügen Sie den API-Schlüssel unten ein</li></ol>',
            entity: 'Entität',
            entitySelectDescription: 'Wählen Sie die Entität in Rillet aus, aus der Sie Daten importieren möchten.',
            noEntitiesFound: 'Keine Entitäten gefunden',
            noEntitiesFoundDescription: 'Bitte fügen Sie eine Entität in Rillet hinzu und synchronisieren Sie die Verbindung erneut.',
            accountTypesDescription: 'Ihre Rillet-Konten werden als Kategorien importiert.',
            enableNewAccountsTitle: 'Neu importierte Konten aktivieren',
            enableNewAccountsDescription: 'Neue Rillet-Konten werden als Kategorien verfügbar sein.',
            dimensionsImport: 'Alle Rillet-Dimensionen werden als Tags importiert',
            importDescription: 'Wählen Sie, welche Buchungskonfigurationen aus Rillet importiert werden sollen.',
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in Rillet hinzu und synchronisieren Sie die Verbindung erneut',
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: 'Bitte fügen Sie Konten in Rillet hinzu und synchronisieren Sie die Verbindung erneut',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach Rillet exportiert werden.',
            exportReimbursable: {
                label: 'Erstattungsfähige Ausgaben exportieren als',
                values: {
                    REIMBURSEMENT: {label: 'Aufgeschlüsselte Erstattungen'},
                    VENDOR_BILL: {label: 'Aufgeschlüsselte Lieferantenrechnungen'},
                },
                description:
                    'Wir erstellen für jeden Expensify-Bericht eine aufgeschlüsselte Lieferantenrechnung oder Erstattung. Wenn der Zeitraum geschlossen ist, buchen wir in den nächsten offenen Zeitraum.',
            },
            exportDate: {
                label: 'Datum der FiBu-Wirkung',
                description: 'Verwenden Sie dieses Datum beim Exportieren von Berichten nach Rillet.',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum der letzten Ausgabe',
                        description: 'Datum der letzten im Bericht erfassten Ausgabe.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum, an dem der Bericht nach Rillet exportiert wurde.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Einreichungsdatum',
                        description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.',
                    },
                },
            },
            exportNonReimbursable: {label: 'Firmenkartenausgaben exportieren als', values: {[CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {label: 'Kreditkarten'}}},
            defaultCompanyCardVendor: {
                label: 'Standardanbieter für Firmenkarten',
                description: 'Wählen Sie einen standardmäßigen Rillet-Anbieter für Ausgaben, die nicht automatisch zugeordnet werden.',
            },
            companyCardAccount: {label: 'Firmenkartenkonto', description: 'Wählen Sie aus, wohin die Firmenkartentransaktionen exportiert werden sollen.'},
            noBankAccountsFound: 'Keine Bankkonten gefunden',
            noBankAccountsFoundDescription: 'Bitte fügen Sie Bankkonten in Rillet hinzu und synchronisieren Sie die Verbindung erneut',
            autoSyncDescription: 'Synchronisieren Sie Rillet und Expensify automatisch – jeden Tag. Berichte werden in Echtzeit synchronisiert.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Wählen Sie, wann Ausgaben exportiert werden sollen.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Barzahlung',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen aus eigener Tasche werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagen werden beim Bezahlen exportiert',
                },
            },
            syncReimbursedReports: 'Erstattete Berichte synchronisieren',
            syncReimbursedReportsDescription: 'Wenn ein Bericht per ACH bezahlt oder als bezahlt markiert wird, wird in diesem Konto eine Zahlung erzeugt.',
            syncExpensifyCardSettlements: 'Expensify Kartenabrechnungen synchronisieren',
            settlementAccount: {label: 'Verrechnungskonto für Expensify Karte', description: 'Wählen Sie Ihr Abrechnungskonto, und wir erstellen die Zahlung in Rillet.'},
            syncTravelBillingSettlements: 'Abgerechnete konsolidierte Reisekosten synchronisieren',
            travelBillingSettlementAccount: {
                label: 'Konsolidiertes Abrechnungs­konto für Geschäftsreisen',
                description: 'Wählen Sie Ihr Abrechnungskonto, und wir erstellen die Zahlung in Rillet.',
            },
            exportToMultipleAccounts: 'Export in mehrere Konten konfigurieren',
            cardProgramAccount: {
                label: 'Kartenprogramm-Konto',
                description: 'Workspace-Konto für diese Kartenprogramme überschreiben.',
                descriptionLevel2: 'Überschreiben Sie das Workspace-Konto für dieses Kartenprogramm.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle Programme verwenden das Standardkonto';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} Programm mit benutzerdefiniertem Konto`;
                    }
                    return `${customAccountsCount} Programme mit benutzerdefinierten Konten`;
                },
            },
            cardAccount: {
                label: 'Kontotyp pro Karte',
                description: 'Programmkonto für einzelne Karten überschreiben.',
                descriptionLevel2: 'Programmkonto für diese Karten überschreiben.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle Karten verwenden Programmkonten';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} Karte mit individuellem Konto`;
                    }
                    return `${customAccountsCount} Karten mit benutzerdefinierten Konten`;
                },
            },
            fxExpenseAccount: {
                label: 'Rillet-Konto für Währungsumrechnungsgebühren',
                description:
                    'Wenn Ihr Unternehmen die Währungumrechnungskosten für eine im Ausland getätigte Zahlung übernimmt, buchen wir diese Kosten in Rillet auf dieses Konto als Buchungssatz.',
            },
            reimbursementAccount: {
                label: 'Erstattungskonto',
                description: 'Wählen Sie aus, wohin erstattungsfähige Ausgaben exportiert werden sollen.',
                accountRequiredError: 'Bitte wählen Sie ein Rillet-Erstattungskonto aus.',
            },
            autoCreateVendor: 'Lieferanten automatisch erstellen',
            autoCreateVendorDescription: 'Expensify erstellt in Rillet automatisch Lieferanten, wenn sie noch nicht vorhanden sind.',
            achPaymentAccount: {label: 'ACH-Zahlungskonto', description: 'Wählen Sie aus, von wo Berichte bezahlt werden sollen, und wir erstellen die Zahlung in Rillet.'},
        },
        dualEntry: {
            dualEntrySetup: 'DualEntry-Einrichtung',
            enterCredentials: 'Geben Sie Ihren DualEntry-API-Schlüssel ein',
            howToFindAPIKey:
                '<strong>So finden Sie Ihren API-Schlüssel.</strong><ol><li>Melden Sie sich bei DualEntry an</li><li>Navigieren Sie zu [Organisationsname] -> Einstellungen -> Entwicklerzugriff -> API-Schlüssel</li><li>Erstellen Sie einen API-Schlüssel</li><li>Fügen Sie den API-Schlüssel unten ein</li></ol>',
            company: 'Unternehmen',
            companySelectDescription: 'Wählen Sie das Unternehmen in DualEntry aus, aus dem Sie Daten importieren möchten.',
            noCompaniesFound: 'Keine Unternehmen gefunden',
            noCompaniesFoundDescription: 'Bitte fügen Sie ein Unternehmen in DualEntry hinzu und synchronisieren Sie die Verbindung erneut',
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in DualEntry hinzu und synchronisieren Sie die Verbindung erneut',
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: 'Bitte fügen Sie Konten in DualEntry hinzu und synchronisieren Sie die Verbindung erneut',
            accountTypesDescription: 'Ihre DualEntry-Konten werden als Kategorien importiert.',
            enableNewAccountsTitle: 'Neu importierte Konten aktivieren',
            enableNewAccountsDescription: 'Neue DualEntry-Konten werden als Kategorien verfügbar sein.',
            classificationsImport: 'Alle DualEntry-Klassifizierungen werden als Tags importiert',
            importDescription: 'Wählen Sie aus, welche Buchungskonfigurationen aus DualEntry importiert werden sollen.',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach DualEntry exportiert werden.',
            exportReimbursable: {
                label: 'Erstattungsfähige Ausgaben exportieren als',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: 'Lieferantenrechnungen',
                    },
                },
            },
            exportDate: {
                label: 'Rechnungsdatum des Lieferanten',
                description: 'Verwenden Sie dieses Datum beim Exportieren von Berichten nach DualEntry.',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum der letzten Ausgabe',
                        description: 'Datum der letzten im Bericht erfassten Ausgabe.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum, an dem der Bericht nach DualEntry exportiert wurde.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Einreichungsdatum',
                        description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Firmenkartenausgaben exportieren als',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: 'Direkte Ausgaben',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Standardanbieter für Firmenkarten',
                description: 'Wählen Sie einen standardmäßigen DualEntry-Anbieter für Ausgaben, die nicht automatisch zugeordnet werden.',
            },
            companyCardAccount: {
                label: 'Firmenkartenkonto',
                description: 'Wählen Sie aus, wohin die Firmenkartentransaktionen exportiert werden sollen.',
            },
            exportToMultipleAccounts: 'Export in mehrere Konten konfigurieren',
            cardProgramAccount: {
                label: 'Kartenprogramm-Konto',
                description: 'Workspace-Konto für diese Kartenprogramme überschreiben.',
                descriptionLevel2: 'Überschreiben Sie das Workspace-Konto für dieses Kartenprogramm.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle Programme verwenden das Standardkonto';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} Programm mit benutzerdefiniertem Konto`;
                    }
                    return `${customAccountsCount} Programme mit benutzerdefinierten Konten`;
                },
            },
            cardAccount: {
                label: 'Kontotyp pro Karte',
                description: 'Programmkonto für einzelne Karten überschreiben.',
                descriptionLevel2: 'Programmkonto für diese Karten überschreiben.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle Karten verwenden Programmkonten';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} Karte mit individuellem Konto`;
                    }
                    return `${customAccountsCount} Karten mit benutzerdefinierten Konten`;
                },
            },
            autoSyncDescription: 'Synchronisieren Sie DualEntry und Expensify automatisch, jeden Tag. Berichte werden in Echtzeit synchronisiert.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Wählen Sie, wann Ausgaben exportiert werden sollen.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Bargeld',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Ausgelegte Ausgaben werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagen werden beim Bezahlen exportiert',
                },
            },
            autoCreateVendor: 'Lieferanten automatisch erstellen',
            autoCreateVendorDescription: 'Expensify erstellt in DualEntry automatisch Lieferanten, wenn sie noch nicht vorhanden sind.',
            syncReimbursedReports: 'Abgerechnete Berichte synchronisieren',
            syncReimbursedReportsDescription: 'Wenn ein Bericht per ACH bezahlt oder als bezahlt markiert wird, wird in diesem Konto eine Rechnungszahlung erzeugt.',
            billPaymentAccount: {
                label: 'Konto für Rechnungszahlungen',
                description: 'Wählen Sie aus, von wo aus Rechnungen bezahlt werden sollen, und wir erstellen die Zahlung in DualEntry.',
            },
            fxExpenseAccount: {
                label: 'DualEntry-Konto für Währungsumrechnungsgebühren',
                description:
                    'Wenn Ihr Unternehmen die Währungumrechnungskosten für eine im Ausland getätigte Zahlung übernimmt, buchen wir diese Kosten in DualEntry auf dieses Konto als Buchungssatz.',
            },
            syncExpensifyCardSettlements: 'Expensify Karten-Abrechnungen synchronisieren',
            settlementAccount: {label: 'Expensify Karte Verrechnungskonto', description: 'Wählen Sie Ihr Verrechnungskonto, und wir erstellen die Zahlung in DualEntry.'},
            settlementStream: {
                sync: (currency: string) => `${currency}-Abrechnungen der Expensify Karte synchronisieren`,
                description: (currency: string) => `Wir erstellen jede ${currency}-Abrechnung in DualEntry als Umbuchung zwischen den beiden folgenden Konten.`,
                selectAccountsFirst: 'Wählen Sie beide Konten aus, um dies zu aktivieren.',
                bankAccount: {
                    label: (currency: string) => `${currency}-Verrechnungskonto`,
                    description: (currency: string) => `Wählen Sie das ${currency}-Bankkonto, von dem Ihre Expensify Karten-Abrechnungen bezahlt werden.`,
                },
                cardAccount: {
                    label: (currency: string) => `${currency}-Konto der Expensify Karte`,
                    description: (currency: string) => `Wählen Sie das ${currency}-Konto, das den Saldo Ihrer Expensify Karte in DualEntry führt.`,
                },
            },
            syncTravelBillingSettlements: 'Abgerechnete konsolidierte Reisekosten synchronisieren',
            travelBillingSettlementAccount: {
                label: 'Abrechnungskonto für konsolidierte Reiseabrechnung',
                description: 'Wählen Sie Ihr Verrechnungskonto, und wir erstellen die Zahlung in DualEntry.',
            },
            travelBillingPayableAccount: {label: 'Verbindlichkeitskonto für konsolidierte Reisekostenabrechnung'},
        },
        type: {
            free: 'Kostenlos',
            control: 'Steuerung',
            collect: 'Einziehen',
            submit: 'Einreichen',
        },
        companyCards: {
            balance: {
                currentBalance: 'Aktueller Kontostand',
                remainingLimit: 'Verbleibendes Limit',
                notAvailable: 'Nicht verfügbar',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) => `Der aktuelle Kontostand wird von Ihrer Bank gemeldet und zuletzt am ${lastUpdated} aktualisiert.`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) =>
                    `Der verbleibende Verfügungsrahmen wird von Ihrer Bank gemeldet und zuletzt am ${lastUpdated} aktualisiert.`,
                currentBalanceDescriptionNoTimestamp: 'Der aktuelle Kontostand wird von Ihrer Bank gemeldet.',
                remainingLimitDescriptionNoTimestamp: 'Der verbleibende Verfügungsrahmen wird von Ihrer Bank gemeldet.',
            },
            addCards: 'Karten hinzufügen',
            selectCards: 'Karten auswählen',
            fromOtherWorkspaces: 'Aus anderen Workspaces',
            addWorkEmail: 'Fügen Sie Ihre Arbeits-E-Mail hinzu',
            addWorkEmailDescription:
                'Bitte fügen Sie Ihre Arbeits-E-Mail-Adresse hinzu und legen Sie sie als primäre Kontaktmethode fest, um vorhandene Feeds aus anderen Workspaces zu nutzen.',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: 'Kartendaten konnten nicht geladen werden',
                workspaceFeedsCouldNotBeLoadedMessage:
                    'Beim Laden der Workspace-Kartenfeeds ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder wenden Sie sich an Ihre Administra­tion.',
                feedCouldNotBeLoadedTitle: 'Dieser Feed konnte nicht geladen werden',
                feedCouldNotBeLoadedMessage:
                    'Beim Laden dieses Feeds ist ein Fehler aufgetreten. Bitte versuche es erneut oder wende dich an deine Administratorin bzw. deinen Administrator.',
            },
            addNewCard: {
                other: 'Sonstiges',
                fileImport: 'Transaktionen aus Datei importieren',
                createFileFeedHelpText: {
                    instructionStart: 'Auf der nächsten Seite lädst du eine CSV-Datei mit deinen Kartentransaktionen hoch. ',
                    templateLink: 'Vorlage herunterladen',
                    instructionMiddle: ' oder sieh dir unsere ',
                    helpGuideLink: 'Hilfsanleitung',
                    instructionEnd: ' an, bevor du sie hochlädst.',
                },
                companyCardLayoutName: 'Name des Firmenkarten-Layouts',
                cardLayoutNameRequired: 'Der Name des Firmenkarten-Layouts ist erforderlich',
                downloadTemplate: 'Vorlage herunterladen',
                cardProviders: {
                    gl1025: 'American Express Corporate Cards',
                    cdf: 'Mastercard Firmenkarten',
                    vcf: 'Visa Firmenkarten',
                    stripe: 'Stripe-Karten',
                },
                yourCardProvider: `Wer ist dein Kartenanbieter?`,
                whoIsYourBankAccount: 'Bei welcher Bank bist du?',
                whereIsYourBankLocated: 'Wo befindet sich Ihre Bank?',
                howDoYouWantToConnect: 'Wie möchten Sie Ihre Bankverbindung herstellen?',
                learnMoreAboutOptions: `<muted-text>Erfahre mehr über diese <a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">Optionen</a>.</muted-text>`,
                commercialFeedDetails:
                    'Erfordert eine Einrichtung mit Ihrer Bank. Dies wird in der Regel von größeren Unternehmen genutzt und ist oft die beste Option, wenn Sie die Voraussetzungen erfüllen.',
                commercialFeedPlaidDetails: `Erfordert die Einrichtung mit Ihrer Bank, aber wir führen Sie durch den Prozess. Dies ist in der Regel auf größere Unternehmen beschränkt.`,
                directFeedDetails: 'Der einfachste Ansatz. Verbinde dich direkt mit deinen Hauptzugangsdaten. Diese Methode ist am gebräuchlichsten.',
                enableFeed: {
                    title: (provider: string) => `Aktiviere deinen ${provider}-Feed`,
                    heading:
                        'Wir verfügen über eine direkte Integration mit Ihrem Kartenanbieter und können Ihre Transaktionsdaten schnell und präzise in Expensify importieren.\n\nUm zu beginnen, gehen Sie einfach wie folgt vor:',
                    visa: 'Wir verfügen über globale Integrationen mit Visa, allerdings variiert die Berechtigung je nach Bank und Kartenprogramm.\n\nUm loszulegen, gehen Sie einfach wie folgt vor:',
                    mastercard:
                        'Wir verfügen über globale Integrationen mit Mastercard, allerdings variiert die Berechtigung je nach Bank und Kartenprogramm.\n\nUm loszulegen, müssen Sie nur Folgendes tun:',
                    vcf: `1. Lies dir [diesen Hilfeartikel](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP}) durch, um detaillierte Anweisungen zum Einrichten deiner Visa Commercial Cards zu erhalten.

2. Kontaktiere deine Bank, um zu bestätigen, dass sie einen Commercial Feed für dein Programm unterstützt, und bitte sie, diesen zu aktivieren.

3. *Sobald der Feed aktiviert ist und du die Details dazu hast, fahre mit dem nächsten Bildschirm fort.*`,
                    gl1025: `1. Lies dir [diesen Hilfeartikel](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP}) durch, um herauszufinden, ob American Express für dein Programm einen Commercial-Feed aktivieren kann.

2. Sobald der Feed aktiviert ist, sendet dir Amex einen Produktionsbrief.

3. *Sobald du die Feed-Informationen hast, fahre mit dem nächsten Bildschirm fort.*`,
                    cdf: `1. Lies dir [diesen Hilfeartikel](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS}) für eine ausführliche Anleitung zur Einrichtung deiner Mastercard Commercial Cards durch.

2. Kontaktiere deine Bank, um zu bestätigen, dass sie einen Commercial-Feed für dein Programm unterstützt, und bitte sie, diesen zu aktivieren.

3. *Sobald der Feed aktiviert ist und du seine Details hast, fahre mit dem nächsten Bildschirm fort.*`,
                    stripe: `1. Rufen Sie das Stripe-Dashboard auf und gehen Sie zu [Einstellungen](${CONST.COMPANY_CARDS_STRIPE_HELP}).

2. Klicken Sie unter „Product Integrations“ auf „Enable“ neben Expensify.

3. Sobald der Feed aktiviert ist, klicken Sie unten auf „Senden“ und wir kümmern uns um die Einrichtung.`,
                },
                whatBankIssuesCard: 'Welche Bank gibt diese Karten aus?',
                enterNameOfBank: 'Name der Bank eingeben',
                feedDetails: {
                    vcf: {
                        title: 'Wie lauten die Visa-Feed-Details?',
                        processorLabel: 'Prozessor-ID',
                        bankLabel: 'Finanzinstitut-(Bank-)ID',
                        companyLabel: 'Unternehmens-ID',
                        helpLabel: 'Wo finde ich diese IDs?',
                    },
                    gl1025: {
                        title: `Wie lautet der Amex-Übertragungsdateiname?`,
                        fileNameLabel: 'Name der Lieferdatei',
                        helpLabel: 'Wo finde ich den Namen der Lieferdatei?',
                    },
                    cdf: {
                        title: `Wie lautet die Mastercard-Vertriebs-ID?`,
                        distributionLabel: 'Distributions-ID',
                        helpLabel: 'Wo finde ich die Verteilungs-ID?',
                    },
                },
                amexCorporate: 'Wähle dies aus, wenn auf der Vorderseite deiner Karten „Corporate“ steht',
                amexBusiness: 'Wähle dies aus, wenn auf der Vorderseite deiner Karten „Business“ steht',
                amexPersonal: 'Wähle dies aus, wenn deine Karten privat sind',
                error: {
                    pleaseSelectProvider: 'Bitte wählen Sie einen Kartenanbieter aus, bevor Sie fortfahren',
                    pleaseSelectBankAccount: 'Bitte wähle ein Bankkonto aus, bevor du fortfährst',
                    pleaseSelectBank: 'Bitte wähle ein Bankkonto aus, bevor du fortfährst',
                    pleaseSelectCountry: 'Bitte wähle ein Land aus, bevor du fortfährst',
                    pleaseSelectFeedType: 'Bitte wähle einen Feed-Typ aus, bevor du fortfährst',
                },
                exitModal: {
                    title: 'Funktioniert etwas nicht?',
                    prompt: 'Wir haben bemerkt, dass du das Hinzufügen deiner Karten nicht abgeschlossen hast. Wenn du auf ein Problem gestoßen bist, gib uns bitte Bescheid, damit wir dir helfen können, alles wieder auf Kurs zu bringen.',
                    confirmText: 'Problem melden',
                    cancelText: 'Überspringen',
                },
                csvColumns: {
                    cardNumber: 'Kartennummer',
                    cardName: 'Kartenname',
                    postedDate: 'Datum',
                    merchant: 'Händler',
                    amount: 'Betrag',
                    currency: 'Währung',
                    ignore: 'Ignorieren',
                    originalTransactionDate: 'Ursprüngliches Transaktionsdatum',
                    originalAmount: 'Kaufbetrag',
                    originalCurrency: 'Kaufwährung',
                    comment: 'Beschreibung',
                    category: 'Kategorie',
                    tag: 'Tag',
                    uniqueID: 'Eindeutige ID',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `Bitte weisen Sie jeder der folgenden Eigenschaften eine Spalte zu: ${missingColumns}.`,
                    duplicateColumns: (duplicateColumn: string) =>
                        `Ups! Du hast ein einzelnes Feld („${duplicateColumn}“) mehreren Spalten zugeordnet. Bitte überprüfe die Zuordnung und versuche es erneut.`,
                    cardIdentityColumn: 'Bitte ordnen Sie eine Kartennummer oder einen Kartennamen zu, damit Transaktionen einer Karte zugeordnet werden können.',
                },
                fileImportDescription: 'Eine manuelle Option, falls Ihre Bank keinen Feed senden kann.',
                duplicateFeedModal: {title: 'Karten-Feed bereits verbunden', prompt: 'Sie können denselben Kartenfeed nicht zweimal zu demselben Workspace hinzufügen.'},
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: 'Letzter Tag des Monats',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: 'Letzter Geschäftstag des Monats',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: 'Benutzerdefinierter Tag des Monats',
            },
            reimbursable: {
                title: 'Erstattungsfähig',
                description: 'Lege fest, wie Kartentransaktionen erstellt werden sollen. Neue Transaktionen folgen diesen Regeln.',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: 'Immer erstattungsfähig',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: 'Wird Mitarbeitenden immer erstattet',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: 'Immer nicht erstattungsfähig',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: 'Wird Mitarbeitenden nie erstattet',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: 'Erstattungsfähig',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: 'Wird Mitarbeitenden meistens erstattet',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: 'Nicht erstattungsfähig',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: 'Wird Mitarbeitenden gelegentlich erstattet',
            },
            assign: 'Zuweisen',
            assignCard: 'Karte zuweisen',
            findCompanyCard: 'Firmenkarte finden',
            cardNumber: 'Kartennummer',
            commercialFeed: 'Kommerzieller Feed',
            feedName: (feedName: string) => `${feedName}-Karten`,
            directFeed: 'Direktfeed',
            whoNeedsCardAssigned: 'Wer braucht eine zugewiesene Karte?',
            chooseTheCardholder: 'Wähle den Karteninhaber',
            pleaseSelectACardholder: 'Bitte wähle einen Karteninhaber aus, um fortzufahren',
            chooseCard: 'Wähle eine Karte',
            chooseCardFor: (assignee: string) => `Wähle eine Karte für <strong>${assignee}</strong>. Du findest die gesuchte Karte nicht? <concierge-link>Gib uns Bescheid.</concierge-link>`,
            noActiveCards: 'Keine aktiven Karten in diesem Feed',
            somethingMightBeBroken:
                '<muted-text><centered-text>Oder es ist etwas kaputt. Wie auch immer, wenn du Fragen hast, <concierge-link>wende dich einfach an Concierge</concierge-link>.</centered-text></muted-text>',
            chooseTransactionStartDate: 'Wähle ein Startdatum für Transaktionen',
            startDateDescription: 'Wähle dein Import-Startdatum. Wir synchronisieren alle Transaktionen ab diesem Datum.',
            editStartDateDescription:
                'Wähle ein neues Startdatum für Transaktionen. Wir synchronisieren alle Transaktionen ab diesem Datum, mit Ausnahme derer, die wir bereits importiert haben.',
            bulkEditStartDateDescription:
                'Wähle ein Startdatum für Transaktionen für alle ausgewählten Karten. Wir synchronisieren Transaktionen ab diesem Datum, mit Ausnahme derer, die wir bereits importiert haben.',
            bulkStartDateUpdated: 'Startdatum für Transaktionen aktualisiert',
            fromTheBeginning: 'Von Anfang an',
            customStartDate: 'Benutzerdefiniertes Startdatum',
            customCloseDate: 'Benutzerdefiniertes Abschlussdatum',
            letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
            confirmationDescription: 'Wir beginnen sofort mit dem Import der Transaktionen.',
            card: 'Karte',
            cardName: 'Kartenname',
            brokenConnectionError:
                '<rbr>Die Verbindung zum Kartenfeed ist unterbrochen. Bitte <a href="#">melde dich bei deiner Bank an</a>, damit wir die Verbindung erneut herstellen können.</rbr>',
            assignedCard: (assignee: string, link: string) => `${assignee} wurde ${link} zugewiesen! Importierte Transaktionen werden in diesem Chat angezeigt.`,
            companyCard: 'Firmenkarte',
            chooseCardFeed: 'Kartenfeed auswählen',
            ukRegulation:
                'Expensify Limited ist ein Vertreter von Plaid Financial Ltd., einem zugelassenen Zahlungsinstitut, das nach den Payment Services Regulations 2017 von der Financial Conduct Authority beaufsichtigt wird (Firm Reference Number: 804718). Plaid stellt Ihnen regulierte Kontoinformationsdienste über Expensify Limited als seinen Vertreter zur Verfügung.',
            deletedFeed: 'Gelöschter Feed',
            assignCardFailedError: 'Kartenzuweisung fehlgeschlagen.',
            unassignCardFailedError: 'Kartenaufhebung fehlgeschlagen.',
            cardAlreadyAssignedError: 'Diese Karte ist bereits einem Nutzenden in einem anderen Workspace zugeordnet.',
            importTransactions: {
                title: 'Transaktionen aus Datei importieren',
                description: 'Bitte passe die Einstellungen für deine Datei an, die beim Import angewendet werden.',
                cardDisplayName: 'Anzeigename der Karte',
                currency: 'Währung',
                transactionsAreReimbursable: 'Transaktionen sind erstattungsfähig',
                flipAmountSign: 'Betragsvorzeichen umkehren',
                importButton: 'Transaktionen importieren',
            },
            assignNewCards: {title: 'Neue Karten zuweisen', description: 'Holen Sie die neuesten Karten zum Zuweisen von Ihrer Bank'},
            unavailableCard: 'Karte nicht verfügbar',
        },
        expensifyCard: {
            issueAndManageCards: 'Geben Sie Expensify Karten aus und verwalten Sie sie',
            getStartedIssuing: 'Beginne, indem du deine erste virtuelle oder physische Karte ausstellst.',
            verificationInProgress: 'Verifizierung läuft ...',
            verifyingTheDetails: 'Wir überprüfen ein paar Details. Concierge informiert Sie, sobald Expensify Karten ausgegeben werden können.',
            disclaimer:
                'Die Expensify Visa® Commercial Card wird von der The Bancorp Bank, N.A., Mitglied der FDIC, gemäß einer Lizenz von Visa U.S.A. Inc. herausgegeben und kann nicht bei allen Händlern verwendet werden, die Visa-Karten akzeptieren. Apple® und das Apple-Logo® sind Marken von Apple Inc., eingetragen in den USA und anderen Ländern. App Store ist eine Dienstleistungsmarke von Apple Inc. Google Play und das Google-Play-Logo sind Marken von Google LLC.',
            euUkDisclaimer:
                'Von Transact Payments Malta Limited ausgestellte Karten werden an Einwohner des EWR ausgegeben und von Transact Payments Limited ausgestellte Karten an Einwohner des Vereinigten Königreichs, jeweils gemäß einer Lizenz von Visa Europe Limited. Transact Payments Malta Limited ist ordnungsgemäß von der Malta Financial Services Authority als Finanzinstitut nach dem Financial Institution Act 1994 zugelassen und beaufsichtigt. Registrierungsnummer C 91879. Transact Payments Limited ist von der Gibraltar Financial Service Commission zugelassen und beaufsichtigt.',
            issueCard: 'Karte ausstellen',
            findCard: 'Karte finden',
            newCard: 'Neue Karte',
            name: 'Name',
            lastFour: 'Letzte 4',
            statusPendingOrder: 'Bestellung ausstehend',
            statusShipped: 'Versendet',
            statusActive: 'Aktiv',
            statusInactive: 'Inaktiv',
            limit: 'Limit',
            currentBalance: 'Aktueller Kontostand',
            currentBalanceDescription: 'Der aktuelle Saldo ist die Summe aller verbuchten Expensify Karte-Transaktionen, die seit dem letzten Abrechnungsdatum erfolgt sind.',
            balanceWillBeSettledOn: (settlementDate: string) => `Der Saldo wird am ${settlementDate} ausgeglichen.`,
            settleBalance: 'Saldo ausgleichen',
            settleBalanceConfirmationTitle: 'Saldo ausgleichen?',
            settleBalanceConfirmationPrompt:
                'Dadurch wird dein aktueller Saldo am nächsten Werktag ausgeglichen. Nach erfolgreicher Abwicklung wird der Betrag deinem verbleibenden Limit wieder gutgeschrieben.',
            cardLimit: 'Kartenlimit',
            remaining: 'Verbleibend',
            remainingLimit: 'Verbleibendes Limit',
            requestLimitIncrease: 'Anhebung des Anfragelimits',
            remainingLimitDescription:
                'Wir berücksichtigen mehrere Faktoren, wenn wir Ihr verbleibendes Limit berechnen: Ihre Dauer als Kund*in, die geschäftsbezogenen Angaben, die Sie bei der Registrierung gemacht haben, sowie das verfügbare Guthaben auf Ihrem Geschäftskonto. Ihr verbleibendes Limit kann täglich schwanken.',
            earnedCashback: 'Cashback',
            earnedCashbackDescription: 'Der Cashback-Saldo basiert auf den abgerechneten monatlichen Ausgaben mit der Expensify Karte in Ihrem Arbeitsbereich.',
            issueNewCard: 'Neue Karte ausstellen',
            finishSetup: 'Einrichtung abschließen',
            chooseBankAccount: 'Bankkonto auswählen',
            chooseExistingBank: 'Wählen Sie ein bestehendes Geschäftskonto aus, um den Saldo Ihrer Expensify Karte zu bezahlen, oder fügen Sie ein neues Bankkonto hinzu',
            chooseExistingBankForTravelBilling: 'Wählen Sie ein vorhandenes Geschäftskonto, um Ihre konsolidierte Reiseabrechnung zu bezahlen, oder fügen Sie ein neues Bankkonto hinzu',
            accountEndingIn: 'Konto mit Endziffern',
            addNewBankAccount: 'Neues Bankkonto hinzufügen',
            settlementAccount: 'Verrechnungskonto',
            settlementAccountDescription: 'Wählen Sie ein Konto aus, um den Saldo Ihrer Expensify Karte zu begleichen.',
            settlementAccountInfo: (reconciliationAccountSettingsLink: string, accountNumber: string) =>
                `Stelle sicher, dass dieses Konto mit deinem <a href="${reconciliationAccountSettingsLink}">Abstimmungskonto</a> (${accountNumber}) übereinstimmt, damit die kontinuierliche Abstimmung ordnungsgemäß funktioniert.`,
            settlementFrequency: 'Auszahlungsfrequenz',
            settlementFrequencyDescription: 'Wählen Sie, wie oft Sie den Saldo Ihrer Expensify Karte begleichen.',
            settlementFrequencyInfo:
                'Wenn du zur monatlichen Abrechnung wechseln möchtest, musst du dein Bankkonto über Plaid verbinden und eine positive Kontohistorie der letzten 90 Tage haben.',
            monthlySettlementDate: (date: string) => `Expensify Karten werden am ${date} jedes Monats abgerechnet.`,
            applyCashbackToBill: 'Cashback auf meine Expensify-Rechnung anwenden',
            applyCashbackToBillDescription: 'Das Cashback von der Expensify-Karte wird zur Begleichung deiner Expensify-Rechnung verwendet.',
            frequency: {
                daily: 'Täglich',
                monthly: 'Monatlich',
            },
            cardDetails: 'Kartendaten',
            virtual: 'Virtuell',
            physical: 'Physisch',
            deactivate: 'Karte deaktivieren',
            changeCardLimit: 'Kartenlimit ändern',
            changeLimit: 'Limit ändern',
            smartLimitWarning: (limit: number | string) =>
                `Wenn du das Limit dieser Karte auf ${limit} änderst, werden neue Transaktionen abgelehnt, bis du weitere Ausgaben auf der Karte genehmigst.`,
            monthlyLimitWarning: (limit: number | string) => `Wenn du das Limit dieser Karte auf ${limit} änderst, werden neue Transaktionen bis zum nächsten Monat abgelehnt.`,
            fixedLimitWarning: (limit: number | string) => `Wenn du das Limit dieser Karte auf ${limit} änderst, werden neue Transaktionen abgelehnt.`,
            changeCardLimitType: 'Kartentyp für Limit ändern',
            changeLimitType: 'Limittyp ändern',
            changeCardSmartLimitTypeWarning: (limit: number | string) =>
                `Wenn Sie den Limittyp dieser Karte auf Smart Limit ändern, werden neue Transaktionen abgelehnt, da das nicht genehmigte Limit von ${limit} bereits erreicht wurde.`,
            changeCardMonthlyLimitTypeWarning: (limit: number | string) =>
                `Wenn Sie den Limittyp dieser Karte auf Monatlich ändern, werden neue Transaktionen abgelehnt, da das monatliche Limit von ${limit} bereits erreicht wurde.`,
            addShippingDetails: 'Versanddetails hinzufügen',
            addPersonalDetails: 'Persönliche Daten hinzufügen',
            issuedCard: (assignee: string) => `hat ${assignee} eine Expensify Karte ausgestellt! Die Karte wird in 2–3 Werktagen ankommen.`,
            issuedCardNoShippingDetails: (assignee: string) => `hat ${assignee} eine Expensify Karte ausgestellt! Die Karte wird versendet, sobald die Versanddaten bestätigt sind.`,
            issuedCardVirtual: (assignee: string, link: string) => `hat ${assignee} eine virtuelle Expensify Karte ausgestellt! Die ${link} kann sofort verwendet werden.`,
            addedShippingDetails: (assignee: string) => `${assignee} hat Versanddetails hinzugefügt. Die Expensify Karte wird in 2–3 Werktagen ankommen.`,
            replacedCard: (assignee: string) => `${assignee} hat ihre Expensify Karte ersetzt. Die neue Karte wird in 2–3 Werktagen ankommen.`,
            replacedVirtualCard: (assignee: string, link: string) => `${assignee} hat ihre virtuelle Expensify Karte ersetzt! Der ${link} kann sofort verwendet werden.`,
            card: 'Karte',
            replacementCard: 'Ersatzkarte',
            verifyingHeader: 'Wird überprüft',
            bankAccountVerifiedHeader: 'Bankkonto verifiziert',
            verifyingBankAccount: 'Bankkonto wird verifiziert ...',
            verifyingBankAccountDescription: 'Bitte warten Sie, während wir bestätigen, dass dieses Konto zur Ausgabe von Expensify Karten verwendet werden kann.',
            bankAccountVerified: 'Bankkonto verifiziert!',
            bankAccountVerifiedDescription: 'Sie können Ihren Workspace-Mitgliedern jetzt Expensify Karten ausstellen.',
            oneMoreStep: 'Noch ein Schritt …',
            oneMoreStepDescription: 'Es sieht so aus, als müssten wir Ihr Bankkonto manuell verifizieren. Bitte gehen Sie zu Concierge, wo bereits Anweisungen auf Sie warten.',
            gotIt: 'Verstanden',
            goToConcierge: 'Zu Concierge gehen',
            exportAsCSV: 'Als CSV exportieren',
            csvColumnType: 'Typ',
            csvColumnLimitType: 'Limittyp',
            csvColumnLimit: 'Limit',
            noCardFeedsAvailable: 'Keine Kartenfeeds verfügbar',
            noCardFeedsAvailableDescription: 'Für diesen Workspace sind keine Kartenfeeds verfügbar.',
        },
        categories: {
            deleteCategories: 'Kategorien löschen',
            deleteCategoriesPrompt: 'Sind Sie sicher, dass Sie diese Kategorien löschen möchten?',
            deleteCategory: 'Kategorie löschen',
            deleteCategoryPrompt: 'Möchten Sie diese Kategorie wirklich löschen?',
            disableCategories: 'Kategorien deaktivieren',
            disableCategory: 'Kategorie deaktivieren',
            enableCategories: 'Kategorien aktivieren',
            enableCategory: 'Kategorie aktivieren',
            defaultSpendCategories: 'Standard-Ausgabenkategorien',
            spendCategoriesDescription: 'Legen Sie fest, wie Händlera usgaben für Kreditkartentransaktionen und gescannte Belege kategorisiert werden.',
            deleteFailureMessage: 'Beim Löschen der Kategorie ist ein Fehler aufgetreten, bitte versuche es erneut.',
            categoryName: 'Kategoriename',
            requiresCategory: 'Mitglieder müssen alle Ausgaben kategorisieren',
            autoCategorizeNewExpenses: 'Neue Ausgaben automatisch kategorisieren',
            enableAtLeastOneCategory: 'Bitte aktiviere mindestens eine Kategorie.',
            showCategoryGLCodes: 'Sachkonten beim Kategorisieren von Ausgaben anzeigen',
            needCategoryForExportToIntegration: (connectionName: string) => `Alle Ausgaben müssen kategorisiert werden, um nach ${connectionName} exportiert zu werden.`,
            subtitle: 'Verschaffe dir einen besseren Überblick darüber, wofür Geld ausgegeben wird. Verwende unsere Standardkategorien oder füge eigene hinzu.',
            emptyCategories: {
                title: 'Noch keine Kategorien',
                subtitle: 'Füge eine Kategorie hinzu, um deine Ausgaben zu organisieren.',
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Ihre Kategorien werden derzeit über eine Buchhaltungsverbindung importiert.${canManage ? ` Gehen Sie zu <a href="${accountingPageURL}">Buchhaltung</a>, um Änderungen vorzunehmen.` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: 'Beim Aktualisieren der Kategorie ist ein Fehler aufgetreten, bitte versuche es erneut.',
            createFailureMessage: 'Beim Erstellen der Kategorie ist ein Fehler aufgetreten, bitte versuche es erneut.',
            addCategory: 'Kategorie hinzufügen',
            createCategoryFromSearch: (categoryName: string) => `Kategorie „${categoryName}“ erstellen`,
            availableToMember: (memberName: string) => `Verfügbar für ${memberName}`,
            notAvailableToMember: (memberName: string) => `Für ${memberName} nicht verfügbar`,
            editCategory: 'Kategorie bearbeiten',
            editCategories: 'Kategorien bearbeiten',
            findCategory: 'Kategorie finden',
            categoryRequiredError: 'Kategoriename ist erforderlich',
            existingCategoryError: 'Eine Kategorie mit diesem Namen existiert bereits',
            invalidCategoryName: 'Ungültiger Kategoriename',
            importedFromAccountingSoftware: 'Die folgenden Kategorien werden importiert aus Ihrem',
            payrollCode: 'Lohnabrechnungscode',
            updatePayrollCodeFailureMessage: 'Beim Aktualisieren des Lohnabrechnungscodes ist ein Fehler aufgetreten, bitte versuche es erneut.',
            glCode: 'Hauptbuchcode',
            updateGLCodeFailureMessage: 'Beim Aktualisieren des Hauptbuchcodes ist ein Fehler aufgetreten, bitte versuche es erneut.',
            importCategories: 'Kategorien importieren',
            cannotDeleteOrDisableAllCategories: {
                title: 'Es können nicht alle Kategorien gelöscht oder deaktiviert werden',
                description: `Mindestens eine Kategorie muss aktiviert bleiben, da dein Workspace Kategorien erfordert.`,
            },
            visibleTo: 'Sichtbar für',
            editVisibility: 'Sichtbarkeit bearbeiten',
            membersCount: ({count}: {count: number}) => ({
                one: '1 Mitglied',
                other: `${count} Mitglieder`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) =>
                `Wählen Sie aus, welche Mitglieder die Kategorie ${categoryName} beim Einreichen von Ausgaben verwenden können.`,
            bulkVisibleToDescription: 'Wählen Sie aus, welche Mitglieder diese Kategorien beim Einreichen von Ausgaben verwenden können.',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `${categoryName} kann nicht deaktiviert werden`,
                bulkTitle: 'Diese Kategorien können nicht deaktiviert werden',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `Zugriff auf ${categoryName} kann nicht entfernt werden`,
                bulkRemoveAccessTitle: 'Zugriff auf diese Kategorien kann nicht entfernt werden',
                description: ({count}: {count: number}) => ({
                    one: '1 Mitglied hätte keine Kategorien mehr zur Auswahl. Aktualisieren Sie die Kategorien-Sichtbarkeit dieser Person und versuchen Sie es dann erneut:',
                    other: `${count} Mitgliedern blieben keine Kategorien zur Auswahl. Aktualisieren Sie deren Kategoriesichtbarkeit und versuchen Sie es dann erneut:`,
                }),
                andMore: ({count}: {count: number}) => `und ${count} weitere`,
            },
        },
        moreFeatures: {
            subtitle: 'Verwende die Schalter unten, um beim Wachsen weitere Funktionen zu aktivieren. Jede Funktion wird im Navigationsmenü angezeigt, wo du sie weiter anpassen kannst.',
            spendSection: {
                title: 'Ausgaben',
                subtitle: 'Aktiviere Funktionen, die dir helfen, dein Team zu skalieren.',
            },
            manageSection: {
                title: 'Verwalten',
                subtitle: 'Füge Steuerelemente hinzu, die helfen, Ausgaben im Budget zu halten.',
            },
            earnSection: {
                title: 'Verdienen',
                subtitle: 'Optimieren Sie Ihren Umsatz und lassen Sie sich schneller bezahlen.',
            },
            organizeSection: {
                title: 'Organisieren',
                subtitle: 'Ausgaben gruppieren und analysieren, jede gezahlte Steuer erfassen.',
            },
            distanceRates: {
                title: 'Kilometersätze',
                subtitle: 'Sätze Tarife fest, aktualisiere sie und setze sie durch.',
                commuterExclusionsOnTitle: 'Pendlerfahrten-Ausschlüsse sind aktiviert',
                disableLockedByCommuterExclusionsPrompt: 'Um Entfernungsraten zu deaktivieren, stellen Sie zuerst „Arbeitswege ausschließen“ auf „Arbeitswege nicht ausschließen“.',
            },
            perDiem: {
                title: 'Tagegeld',
                subtitle: 'Legen Sie Pauschalspesen fest, um die täglichen Ausgaben der Mitarbeitenden zu steuern.',
            },
            travel: {
                title: 'Reisen',
                subtitle: 'Buchen, verwalten und abstimmen Sie all Ihre Geschäftsreisen.',
                disableTravelTitle: 'Deaktivieren Sie zuerst die konsolidierte Reiseabrechnung',
                disableTravelPrompt: 'Die Konsolidierte Reiseabrechnung ist für diesen Workspace aktiviert. Deaktivieren Sie sie, bevor Sie Travel deaktivieren können.',
                disableTravelButton: 'Zu den Reiseeinstellungen gehen',
                getStarted: {
                    title: 'Los geht’s mit Expensify Travel',
                    subtitle: 'Wir brauchen nur noch ein paar weitere Informationen zu deinem Unternehmen, dann bist du startklar.',
                    ctaText: "Los geht's",
                },
                reviewingRequest: {
                    title: 'Pack deine Koffer, wir kümmern uns um deine Anfrage …',
                    subtitle: 'Wir prüfen derzeit deine Anfrage zur Aktivierung von Expensify Travel. Keine Sorge, wir sagen dir Bescheid, sobald alles bereit ist.',
                    ctaText: 'Anfrage gesendet',
                },
                bookOrManageYourTrip: {title: 'Reisebuchung', subtitle: 'Glückwunsch! Du kannst in diesem Arbeitsbereich jetzt Reisen buchen und verwalten.', ctaText: 'Reisen verwalten'},
                settings: {
                    autoAddTripName: {title: 'Reisenamen zu Ausgaben hinzufügen', subtitle: 'Reisenamen für in Expensify gebuchte Reisen automatisch zu Spesenbeschreibungen hinzufügen.'},
                    codingSync: {
                        title: 'Codierung mit Expensify Travel synchronisieren',
                        subtitle: 'Kategorien, Tags und Berichtsfelder dieses Arbeitsbereichs an Expensify Travel übertragen, damit Reisende sie beim Buchen beantworten.',
                    },
                },
                travelBilling: {
                    travelBookingSection: {
                        title: 'Reisebuchung',
                        subtitle: 'Glückwunsch! Du kannst jetzt in diesem Workspace Reisen buchen und verwalten.',
                        manageTravelLabel: 'Reisen verwalten',
                    },
                    travelBillingSection: {
                        title: 'Konsolidierte Reiseabrechnung',
                        subtitle: 'Zentralisieren Sie alle Reisekosten in einer monatlichen Rechnung, anstatt direkt beim Kauf zu bezahlen.',
                        learnHow: 'Mehr erfahren.',
                        subsections: {
                            currentTravelSpendLabel: 'Aktuelle Reisekosten',
                            currentTravelSpendPaymentQueued: (amount: string) => `Die Zahlung über ${amount} ist in der Warteschlange und wird in Kürze bearbeitet.`,
                            currentTravelSpendInvoiceQueued: 'Eine neue Rechnung für Ihre Reisekosten wird erstellt und Ihnen in Kürze zugesandt.',
                            currentTravelSpendInvoicePending: (amount: string) => `Eine Rechnung über ${amount} wurde gesendet und wartet auf Bezahlung.`,
                            currentTravelSpendCta: 'Saldo bezahlen',
                            viewOnSpend: 'In Ausgaben anzeigen',
                            currentTravelLimitLabel: 'Aktuelles Reisekontingent',
                            settlementAccountLabel: 'Verrechnungskonto',
                            settlementFrequencyLabel: 'Auszahlungsfrequenz',
                            settlementFrequencyDescription: 'Wie oft Expensify Ihr Geschäftskonto belastet, um aktuelle Expensify Travel-Transaktionen zu begleichen.',
                            monthlySpendLimitLabel: 'Monatliches Ausgabelimit pro Mitglied',
                            monthlySpendLimitDescription: 'Der maximale Betrag, den jedes Mitglied pro Monat für Reisen ausgeben kann.',
                            reduceLimitTitle: 'Reise-Ausgabelimit reduzieren?',
                            reduceLimitWarning:
                                'Wenn Sie das Limit reduzieren, können Mitglieder, die diesen Betrag bereits überschritten haben, bis zum nächsten Monat keine neuen Reisebuchungen vornehmen.',
                            provisioningError:
                                'Wir konnten einige Mitglieder Ihres Arbeitsbereichs nicht für die Konsolidierte Reiseabrechnung einrichten. Bitte versuchen Sie es später erneut oder wenden Sie sich für Unterstützung an Concierge.',
                            sendInvoiceNowCta: 'Rechnung jetzt senden',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) =>
                                `Das monatliche Ausgabelimit pro Mitglied darf das aktuelle Reisekreditlimit von ${travelLimit} nicht überschreiten.`,
                        },
                        setUpNewFeed: 'Neuen Reise-Feed einrichten',
                        feedSelectorIntro:
                            'Ihre Organisation hat bereits einen konsolidierten Travel-Billing-Feed eingerichtet. Wählen Sie ihn aus, um die Reisekosten dieses Arbeitsbereichs auf derselben monatlichen Rechnung zu halten.',
                    },
                    disableModal: {
                        title: 'Konsolidierte Reiseabrechnung deaktivieren?',
                        body: 'Bevorstehende Hotel- und Mietwagenreservierungen müssen möglicherweise mit einer anderen Zahlungsmethode erneut gebucht werden, um eine Stornierung zu vermeiden.',
                        confirm: 'Ausschalten',
                    },
                    outstandingBalanceModal: {
                        title: 'Konsolidierte Reiseabrechnung kann nicht deaktiviert werden',
                        body: 'Sie haben noch einen offenen Reisensaldo. Bitte begleichen Sie zuerst Ihren Saldo.',
                        confirm: 'Verstanden',
                    },
                    payBalanceModal: {
                        title: (amount: string) => `Saldo von ${amount} bezahlen?`,
                        body: 'Die Zahlung wird in die Warteschlange gestellt und kurz darauf verarbeitet. Diese Aktion kann nach dem Start nicht mehr rückgängig gemacht werden.',
                    },
                    exportToPDF: 'Als PDF exportieren',
                    exportToCSV: 'Als CSV exportieren',
                    selectDateRangeError: 'Bitte wählen Sie einen Datumsbereich für den Export aus',
                    invalidDateRangeError: 'Das Startdatum muss vor dem Enddatum liegen',
                    enabled: 'Zentrale Reiseabrechnung aktiviert!',
                    enabledDescription: 'Alle Reisekosten in diesem Workspace werden nun in einer monatlichen Rechnung zentralisiert.',
                    sendInvoiceModal: {
                        title: (amount: string) => `Rechnung über ${amount} senden?`,
                        body: 'Wir erstellen eine Rechnung für Ihre aktuellen Reisekosten. Ihr Reiselimit wird wieder frei, sobald die Rechnung bezahlt ist.',
                    },
                },
                personalDetailsDescription: 'Um eine Reise zu buchen, gib bitte deinen amtlichen Namen genau so ein, wie er auf deinem amtlichen Ausweis steht.',
            },
            expensifyCard: {
                title: 'Expensify Karte',
                subtitle: 'Gewinne Einblicke und Kontrolle über Ausgaben.',
                disableCardTitle: 'Expensify Karte deaktivieren',
                disableCardPrompt: 'Sie können die Expensify Karte nicht deaktivieren, weil sie bereits verwendet wird. Wenden Sie sich an Concierge, um die nächsten Schritte zu erfahren.',
                disableCardButton: 'Mit Concierge chatten',
                feed: {
                    title: 'Holen Sie sich die Expensify Karte',
                    subTitle: 'Optimieren Sie Ihre Geschäftsausgaben und sparen Sie bis zu 50 % bei Ihrer Expensify-Rechnung, plus:',
                    features: {
                        cashBack: 'Cashback auf jeden Einkauf in den USA',
                        unlimited: 'Unbegrenzte virtuelle Karten',
                        spend: 'Ausgabenkontrollen und benutzerdefinierte Limits',
                    },
                    ctaTitle: 'Neue Karte ausstellen',
                    existingFeedTitle: 'Verwalten Sie Ihre Expensify Karten',
                    viewCards: 'Karten anzeigen',
                },
            },
            companyCards: {
                title: 'Firmenkarten',
                subtitle: 'Verbinde die Karten, die du bereits hast.',
                feed: {
                    title: 'Eigene Karten verwenden (BYOC)',
                    subtitle: 'Verknüpfe deine vorhandenen Karten für den automatischen Transaktionsimport, Belegabgleich und die Abstimmung.',
                    features: {
                        support: 'Karten von über 10.000 Banken verbinden',
                        assignCards: 'Verknüpfe die bestehenden Karten deines Teams',
                        automaticImport: 'Wir ziehen Transaktionen automatisch ein',
                    },
                },
                bankConnectionError: 'Problem mit Bankverbindung',
                connectWithPlaid: 'über Plaid verbinden',
                connectWithExpensifyCard: 'probieren Sie die Expensify Karte aus.',
                bankConnectionDescription: `Bitte versuchen Sie, Ihre Karten erneut hinzuzufügen. Andernfalls können Sie`,
                disableCardTitle: 'Firmenkarten deaktivieren',
                disableCardPrompt: 'Du kannst Firmenkarten nicht deaktivieren, da diese Funktion verwendet wird. Wende dich an den Concierge, um die nächsten Schritte zu erfahren.',
                disableCardButton: 'Mit Concierge chatten',
                cardDetails: 'Kartendaten',
                cardNumber: 'Kartennummer',
                cardholder: 'Karteninhaber',
                cardName: 'Kartenname',
                allCards: 'Alle Karten',
                assignedCards: 'Zugewiesen',
                unassignedCards: 'Nicht zugewiesen',
                matchesLastFourDigitsOnly: 'Stimmt nur mit den letzten 4 Ziffern überein',
                integrationExport: (integration: string, type?: string) => (integration && type ? `${integration} ${type.toLowerCase()}-Export` : `${integration}-Export`),
                integrationExportTitle: (integration: string, exportPageLink?: string) =>
                    `Wähle das ${integration}-Konto, in das Transaktionen exportiert werden sollen.${exportPageLink ? ` Wähle eine andere <a href="${exportPageLink}">Exportoption</a>, um die verfügbaren Konten zu ändern.` : ''}`,
                lastUpdated: 'Zuletzt aktualisiert',
                transactionStartDate: 'Transaktionsstartdatum',
                bulkUpdateTransactionStartDate: 'Transaktionsstartdatum aktualisieren',
                updateCard: 'Karte aktualisieren',
                unassignCard: 'Karte zuweisen aufheben',
                unassignCards: 'Kartenzuweisung aufheben',
                unassign: 'Zuweisung aufheben',
                unassignCardDescription: (transactionsUrl: string) =>
                    `Das Entfernen der Zuweisung dieser Karte löscht dauerhaft alle <a href="${transactionsUrl}">nicht eingereichten Transaktionen</a> dieser Karte, einschließlich nicht gemeldeter Transaktionen und Transaktionen in Berichtsentwürfen. Dies kann nicht rückgängig gemacht werden.`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `Das Aufheben der Zuweisung löscht dauerhaft alle <a href="${transactionsUrl}">nicht eingereichten Transaktionen</a> der ausgewählten Karten, einschließlich nicht gemeldeter Transaktionen und Transaktionen in Berichtsentwürfen. Dies kann nicht rückgängig gemacht werden.`,
                removeCard: 'Karte entfernen',
                remove: 'Entfernen',
                removeCardDescription: (transactionsUrl: string) =>
                    `Wenn Sie diese Karte entfernen, werden alle <a href="${transactionsUrl}">nicht eingereichten Transaktionen</a> dieser Karte dauerhaft gelöscht, einschließlich nicht gemeldeter Transaktionen und Transaktionen in Berichtsentwürfen. Dies kann nicht rückgängig gemacht werden.`,
                assignCard: 'Karte zuweisen',
                cardFeedName: 'Name des Kartenfeeds',
                cardFeedNameDescription: 'Gib dem Kartenfeed einen eindeutigen Namen, damit du ihn von den anderen unterscheiden kannst.',
                cardFeedTransaction: 'Transaktionen löschen',
                cardFeedTransactionDescription: 'Wähle aus, ob Karteninhaber Kartenumsätze löschen können. Neue Umsätze folgen diesen Regeln.',
                cardFeedRestrictDeletingTransaction: 'Löschen von Transaktionen einschränken',
                cardFeedAllowDeletingTransaction: 'Löschen von Transaktionen erlauben',
                removeCardFeed: 'Kartenfeed entfernen',
                removeCardFeedTitle: (feedName: string) => `${feedName}-Feed entfernen`,
                removeCardFeedDescription:
                    'Sind Sie sicher, dass Sie diesen Kartenfeed entfernen möchten? Dadurch wird die Zuweisung aller Karten aufgehoben und alle nicht eingereichten Transaktionen werden gelöscht.',
                error: {
                    feedNameRequired: 'Name des Kartenfeeds ist erforderlich',
                    statementCloseDateRequired: 'Bitte wählen Sie ein Abrechnungsenddatum aus.',
                },
                corporate: 'Löschen von Transaktionen einschränken',
                personal: 'Karteninhabern das Löschen von Transaktionen erlauben',
                setFeedNameDescription: 'Gib dem Karten-Feed einen eindeutigen Namen, damit du ihn von den anderen unterscheiden kannst',
                setTransactionLiabilityDescription: 'Gilt nur für neue Transaktionen. Admins können Transaktionen auch dann löschen, wenn diese Einstellung deaktiviert ist.',
                emptyAddedFeedTitle: 'Keine Karten in diesem Feed',
                emptyAddedFeedDescription: 'Stelle sicher, dass sich Karten im Kartenfeed deiner Bank befinden.',
                pendingFeedTitle: `Wir überprüfen Ihre Anfrage …`,
                pendingFeedDescription: `Wir überprüfen gerade Ihre Feed-Details. Sobald das erledigt ist, melden wir uns bei Ihnen über`,
                pendingBankTitle: 'Überprüfe dein Browserfenster',
                pendingBankDescription: (bankName: string) => `Bitte verbinden Sie sich über das soeben geöffnete Browserfenster mit ${bankName}. Falls sich keines geöffnet hat,`,
                pendingBankLink: 'bitte hier klicken',
                giveItNameInstruction: 'Gib der Karte einen Namen, der sie von anderen abhebt.',
                updating: 'Aktualisierung läuft …',
                neverUpdated: 'Nie',
                noAccountsFound: 'Keine Konten gefunden',
                defaultCard: 'Standardkarte',
                downgradeTitle: `Arbeitsbereich kann nicht herabgestuft werden`,
                downgradeSubTitle: `Dieser Arbeitsbereich kann nicht herabgestuft werden, da mehrere Kartenfeeds verbunden sind (ohne Expensify Karten). Bitte <a href="#">lassen Sie nur einen Kartenfeed verbunden</a>, um fortzufahren.`,
                noAccountsFoundDescription: (connection: string) => `Bitte fügen Sie das Konto in ${connection} hinzu und synchronisieren Sie die Verbindung erneut.`,
                expensifyCardBannerTitle: 'Holen Sie sich die Expensify Karte',
                expensifyCardBannerSubtitle:
                    'Profitiere von Cashback auf jeden Einkauf in den USA, bis zu 50 % Rabatt auf deine Expensify-Rechnung, unbegrenzt viele virtuelle Karten und vieles mehr.',
                expensifyCardBannerLearnMoreButton: 'Mehr erfahren',
                statementCloseDateTitle: 'Abrechnungsschlussdatum',
                statementCloseDateDescription: 'Teile uns mit, wann dein Kreditkartenkontoauszug abgeschlossen wird, und wir erstellen einen passenden Auszug in Expensify.',
                exportAccount: 'Konto exportieren',
            },
            workflows: {
                title: 'Workflows',
                subtitle: 'Konfigurieren Sie, wie Ausgaben genehmigt und bezahlt werden.',
                disableApprovalPrompt:
                    'Expensify Karten in diesem Workspace verwenden derzeit Genehmigungen, um ihre Smart Limits zu definieren. Bitte ändern Sie die Limittypen aller Expensify Karten mit Smart Limits, bevor Sie Genehmigungen deaktivieren.',
            },
            invoices: {
                title: 'Rechnungen',
                subtitle: 'Rechnungen senden und empfangen.',
            },
            categories: {
                title: 'Kategorien',
                subtitle: 'Ausgaben verfolgen und organisieren.',
            },
            tags: {
                title: 'Tags',
                subtitle: 'Kosten klassifizieren und abrechenbare Ausgaben nachverfolgen.',
            },
            taxes: {
                title: 'Steuern',
                subtitle: 'Erfasse und mache erstattungsfähige Steuern geltend.',
            },
            reportFields: {
                title: 'Berichtsfelder',
                subtitle: 'Richte benutzerdefinierte Felder für Ausgaben ein.',
            },
            connections: {
                title: 'Buchhaltung',
                subtitle: 'Synchronisieren Sie Ihren Kontenplan und mehr.',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: 'Belegpartner',
            },
            connectionsWarningModal: {
                featureEnabledTitle: 'Nicht so schnell ...',
                featureEnabledText: 'Um diese Funktion zu aktivieren oder zu deaktivieren, musst du deine Einstellungen für den Buchhaltungsimport ändern.',
                manageSettings: 'Einstellungen verwalten',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: 'Uber-Verknüpfung trennen',
                description: 'Möchtest du diese Integration wirklich trennen?',
            },
            workflowWarningModal: {
                featureEnabledTitle: 'Nicht so schnell ...',
                featureEnabledText:
                    'Expensify Karten in diesem Workspace verwenden Genehmigungsworkflows, um ihre Smart Limits festzulegen.\n\nBitte ändern Sie die Limittypen aller Karten mit Smart Limits, bevor Sie Workflows deaktivieren.',
                confirmText: 'Zu Expensify Karten',
            },
            rules: {
                title: 'Regeln',
                subtitle: 'Belege anfordern, hohe Ausgaben markieren und mehr.',
            },
            timeTracking: {
                title: 'Zeit',
                subtitle: 'Legen Sie einen abrechnungsfähigen Stundensatz für die Zeiterfassung fest.',
                defaultHourlyRate: 'Standardstundensatz',
            },
            vendors: {
                title: 'Lieferanten',
                subtitle: 'Ordnen Sie Kartenausgaben den aus Ihrer Buchhaltungssoftware importierten Lieferanten zu.',
                disabledTitle: 'Nicht so schnell...',
                disabledMessage: 'Um diese Funktion zu aktivieren oder zu deaktivieren, müssen Sie Ihre Buchhaltungsimporteinstellungen ändern.',
            },
        },
        reports: {
            reportsCustomTitleExamples: 'Beispiele:',
            customReportNamesSubtitle: `<muted-text>Berichtstitel mit unseren <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">umfangreichen Formeln</a> anpassen.</muted-text>`,
            customNameTitle: 'Standard-Berichtstitel',
            customNameDescription: `Wählen Sie einen benutzerdefinierten Namen für Spesenabrechnungen mit Hilfe unserer <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">umfangreichen Formeln</a>.`,
            customNameInputLabel: 'Name',
            customNameEmailPhoneExample: 'E-Mail-Adresse oder Telefonnummer des Mitglieds: {report:submit:from}',
            customNameStartDateExample: 'Berichtsstartdatum: {report:startdate}',
            customNameWorkspaceNameExample: 'Workspace-Name: {report:workspacename}',
            customNameReportIDExample: 'Berichts-ID: {report:id}',
            customNameTotalExample: 'Summe: {report:total}.',
            preventMembersFromChangingCustomNamesTitle: 'Mitglieder daran hindern, benutzerdefinierte Berichtstitel zu ändern',
        },
        reportFields: {
            addField: 'Feld hinzufügen',
            delete: 'Feld löschen',
            deleteFields: 'Felder löschen',
            findReportField: 'Berichtsfeld suchen',
            deleteConfirmation: 'Sind Sie sicher, dass Sie dieses Berichts­feld löschen möchten?',
            deleteFieldsConfirmation: 'Möchten Sie diese Berichtsfelder wirklich löschen?',
            emptyReportFields: {title: 'Noch keine Berichtsfelder', subtitle: 'Füge ein benutzerdefiniertes Feld (Text, Datum oder Dropdown) hinzu, das in Berichten erscheint.'},
            subtitle: 'Berichtsfelder gelten für alle Ausgaben und können hilfreich sein, wenn du nach zusätzlichen Informationen fragen möchtest.',
            disableReportFields: 'Berichtsfelder deaktivieren',
            disableReportFieldsConfirmation: 'Bist du sicher? Text- und Datumsfelder werden gelöscht und Listen werden deaktiviert.',
            cannotDisableImportedReportFields: 'Berichtsfelder, die aus Ihrer Buchhaltungsverbindung importiert wurden, können nicht deaktiviert werden.',
            importedFromAccountingSoftware: 'Die folgenden Berichtsfelder werden importiert aus Ihrem',
            textType: 'Text',
            dateType: 'Datum',
            dropdownType: 'Liste',
            formulaType: 'Formel',
            textAlternateText: 'Fügen Sie ein Feld für freie Texteingabe hinzu.',
            dateAlternateText: 'Fügen Sie einen Kalender zur Datumsauswahl hinzu.',
            dropdownAlternateText: 'Füge eine Liste von Optionen hinzu, aus denen du wählen kannst.',
            formulaAlternateText: 'Füge ein Formel­feld hinzu.',
            nameInputSubtitle: 'Wähle einen Namen für das Berichtsfeld.',
            typeInputSubtitle: 'Wähle aus, welchen Typ von Berichts­feld du verwenden möchtest.',
            initialValueInputSubtitle: 'Geben Sie einen Startwert ein, der im Berichtsfeld angezeigt werden soll.',
            listValuesInputSubtitle: 'Diese Werte werden in der Dropdown-Liste des Berichtsfelds angezeigt. Aktivierte Werte können von Mitgliedern ausgewählt werden.',
            listInputSubtitle: 'Diese Werte werden in Ihrer Liste der Berichtsfelder angezeigt. Aktivierte Werte können von Mitgliedern ausgewählt werden.',
            deleteValue: 'Wert löschen',
            deleteValues: 'Werte löschen',
            disableValue: 'Wert deaktivieren',
            disableValues: 'Werte deaktivieren',
            enableValue: 'Wert aktivieren',
            enableValues: 'Werte aktivieren',
            emptyReportFieldsValues: {title: 'Noch keine Listeneinträge', subtitle: 'Füge benutzerdefinierte Werte hinzu, die in Berichten erscheinen.'},
            deleteValuePrompt: 'Sind Sie sicher, dass Sie diesen Listenwert löschen möchten?',
            deleteValuesPrompt: 'Bist du sicher, dass du diese Listenwerte löschen möchtest?',
            listValueRequiredError: 'Bitte gib einen Namen für den Listeneintrag ein',
            existingListValueError: 'Ein Listenwert mit diesem Namen existiert bereits',
            editValue: 'Wert bearbeiten',
            listValues: 'Werte auflisten',
            addValue: 'Wert hinzufügen',
            existingReportFieldNameError: 'Ein Berichts­feld mit diesem Namen existiert bereits',
            reportFieldNameRequiredError: 'Bitte gib einen Berichtsfeldnamen ein',
            reportFieldTypeRequiredError: 'Bitte wähle einen Berichtsfeldtyp aus',
            circularReferenceError: 'Dieses Feld kann nicht auf sich selbst verweisen. Bitte aktualisieren.',
            unsupportedFormulaValueError: (value: string) => `Formelfeld ${value} nicht erkannt`,
            reportFieldInitialValueRequiredError: 'Bitte wähle einen Anfangswert für ein Berichtsfeld aus',
            genericFailureMessage: 'Beim Aktualisieren des Berichtfelds ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        },
        invoiceFields: {
            subtitle: 'Rechnungsfelder können hilfreich sein, wenn du zusätzliche Informationen einfügen möchtest.',
            importedFromAccountingSoftware: 'Die folgenden Rechnungsfelder werden importiert aus Ihrem',
            disableInvoiceFields: 'Rechnungsfelder deaktivieren',
            disableInvoiceFieldsConfirmation: 'Sind Sie sicher? Rechnungsfelder werden auf Rechnungen deaktiviert.',
            delete: 'Rechnungsfeld löschen',
            deleteConfirmation: 'Sind Sie sicher, dass Sie dieses Rechnungsfeld löschen möchten?',
            findInvoiceField: 'Rechnungsfeld suchen',
            nameInputSubtitle: 'Wähle einen Namen für das Rechnungsfeld.',
            typeInputSubtitle: 'Wähle aus, welcher Rechnungsfeldtyp verwendet werden soll.',
            initialValueInputSubtitle: 'Gib einen Startwert ein, der im Rechnungsfeld angezeigt werden soll.',
            listValuesInputSubtitle: 'Diese Werte werden im Dropdown-Menü des Rechnungsfelds angezeigt. Aktivierte Werte können von Mitgliedern ausgewählt werden.',
            listInputSubtitle: 'Diese Werte werden in der Rechnungsfeldliste angezeigt. Aktivierte Werte können von Mitgliedern ausgewählt werden.',
            emptyInvoiceFieldsValues: {
                title: 'Noch keine Listenwerte',
                subtitle: 'Füge benutzerdefinierte Werte hinzu, die auf Rechnungen angezeigt werden.',
            },
            existingInvoiceFieldNameError: 'Ein Rechnungsfeld mit diesem Namen existiert bereits',
            invoiceFieldNameRequiredError: 'Bitte gib einen Namen für das Rechnungsfeld ein',
            invoiceFieldTypeRequiredError: 'Bitte wähle einen Rechnungsfeldtyp aus',
            invoiceFieldInitialValueRequiredError: 'Bitte wähle einen Anfangswert für ein Rechnungsfeld aus',
            addField: 'Feld hinzufügen',
        },
        vendors: {
            emptyTitle: 'Noch keine Lieferanten',
            emptySubtitle: 'Anbieter werden hier angezeigt, nachdem Ihre Buchhaltungssynchronisierung abgeschlossen ist.',
            findVendor: 'Lieferanten finden',
            managedInAccountingSoftware: 'Lieferanten werden verwaltet in Ihrem',
            enableVendor: 'Lieferanten aktivieren',
            enableVendors: 'Anbieter aktivieren',
            disableVendor: 'Lieferanten deaktivieren',
            disableVendors: 'Lieferanten deaktivieren',
            updateFailureMessage: 'Beim Aktualisieren des Lieferanten ist ein Fehler aufgetreten, bitte versuchen Sie es erneut.',
            externalID: 'Externe ID',
            defaultVendorTooltipPrefix: 'Um diesen Lieferanten zu deaktivieren, ändern Sie Ihre',
            accountingExportSettings: 'Buchhaltungsexport-Einstellungen',
        },
        tags: {
            tagName: 'Tag-Name',
            requiresTag: 'Mitglieder müssen alle Ausgaben taggen',
            trackBillable: 'Abrechenbare Ausgaben nachverfolgen',
            customTagName: 'Benutzerdefinierter Tag-Name',
            enableTag: 'Tag aktivieren',
            enableTags: 'Tags aktivieren',
            requireTag: 'Tag erforderlich',
            requireTags: 'Tags erforderlich',
            notRequireTags: 'Nicht erforderlich',
            disableTag: 'Tag deaktivieren',
            disableTags: 'Tags deaktivieren',
            addTag: 'Tag hinzufügen',
            editTag: 'Tag bearbeiten',
            editTags: 'Tags bearbeiten',
            findTag: 'Tag finden',
            subtitle: 'Tags bieten detailliertere Möglichkeiten, Kosten zu klassifizieren.',
            subtitleWithDependentTags: (importSpreadsheetLink: string, canReimport = true) =>
                `<muted-text>Tags bieten detailliertere Möglichkeiten, Kosten zu klassifizieren. Sie verwenden <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">abhängige Tags</a>.${canReimport ? ` Sie können <a href="${importSpreadsheetLink}">eine Tabelle erneut importieren</a>, um Ihre Tags zu aktualisieren.` : ''}</muted-text>`,
            emptyTags: {
                title: 'Noch keine Tags',
                subtitle: 'Füge ein Tag hinzu, um Projekte, Standorte, Abteilungen und mehr zu verfolgen.',
                subtitleHTML: `<muted-text><centered-text>Fügen Sie Tags hinzu, um Projekte, Standorte, Abteilungen und mehr nachzuverfolgen. <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">Erfahren Sie mehr</a> über das Formatieren von Tag-Dateien für den Import.</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Ihre Tags werden derzeit über eine Buchhaltungsverbindung importiert.${canManage ? ` Gehen Sie zu <a href="${accountingPageURL}">Buchhaltung</a>, um Änderungen vorzunehmen.` : ''}</centered-text></muted-text>`,
            },
            deleteTag: 'Tag löschen',
            deleteTags: 'Tags löschen',
            deleteTagConfirmation: 'Möchten Sie dieses Tag wirklich löschen?',
            deleteTagsConfirmation: 'Sind Sie sicher, dass Sie diese Tags löschen möchten?',
            deleteFailureMessage: 'Beim Löschen des Tags ist ein Fehler aufgetreten, bitte versuche es erneut',
            tagRequiredError: 'Tag-Name ist erforderlich',
            existingTagError: 'Ein Tag mit diesem Namen existiert bereits',
            invalidTagNameError: 'Tag-Name darf nicht 0 sein. Bitte wählen Sie einen anderen Wert.',
            genericFailureMessage: 'Beim Aktualisieren des Tags ist ein Fehler aufgetreten, bitte versuche es erneut',
            importedFromAccountingSoftware: 'Tags werden in Ihrem',
            employeesSeeTagsAs: 'Mitarbeitende sehen Tags als',
            glCode: 'Hauptbuchcode',
            updateGLCodeFailureMessage: 'Beim Aktualisieren des Hauptbuchcodes ist ein Fehler aufgetreten, bitte versuche es erneut.',
            tagRules: 'Tag-Regeln',
            approverDescription: 'Genehmiger',
            importTags: 'Tags importieren',
            appendCustomTagList: 'Benutzerdefinierte Tag-Liste anhängen',
            importTagsSupportingText: 'Kategorisiere deine Ausgaben mit einem oder mehreren Tags.',
            configureMultiLevelTags: 'Konfiguriere deine Liste von Tags für mehrstufiges Tagging.',
            importMultiLevelTagsSupportingText: `Hier ist eine Vorschau deiner Tags. Wenn alles gut aussieht, klicke unten, um sie zu importieren.`,
            importMultiLevelTags: {
                firstRowTitle: 'Die erste Zeile ist die Überschrift für jede Tag-Liste',
                independentTags: 'Dies sind unabhängige Tags',
                glAdjacentColumn: 'In der angrenzenden Spalte befindet sich ein Hauptbuchcode (GL-Code).',
            },
            tagLevel: {
                singleLevel: 'Einstufige Tags',
                multiLevel: 'Mehrstufige Tags',
            },
            switchSingleToMultiLevelTagWarning: {
                title: 'Tag-Ebenen wechseln',
                prompt1: 'Beim Wechseln der Tag-Ebenen werden alle aktuellen Tags gelöscht.',
                prompt2: 'Wir empfehlen Ihnen zuerst',
                prompt3: 'Sicherung herunterladen',
                prompt4: 'indem Sie Ihre Tags exportieren.',
                prompt5: 'Mehr erfahren',
                prompt6: 'über Tag-Ebenen.',
            },
            overrideMultiTagWarning: {
                title: 'Tags importieren',
                prompt1: 'Bist du sicher?',
                prompt2: 'Die vorhandenen Tags werden überschrieben, aber Sie können',
                prompt3: 'Sicherung herunterladen',
                prompt4: 'zuerst.',
            },
            importedTagsMessage: (columnCounts: number) =>
                `Wir haben *${columnCounts} Spalten* in Ihrer Tabelle gefunden. Wählen Sie *Name* neben der Spalte aus, die die Tag-Namen enthält. Sie können außerdem *Aktiviert* neben der Spalte auswählen, die den Tag-Status festlegt.`,
            cannotDeleteOrDisableAllTags: {
                title: 'Es können nicht alle Tags gelöscht oder deaktiviert werden',
                description: `Mindestens ein Tag muss aktiviert bleiben, da in deinem Workspace Tags erforderlich sind.`,
            },
            cannotMakeAllTagsOptional: {
                title: 'Nicht alle Tags können optional sein',
                description: `Mindestens ein Tag muss erforderlich bleiben, da deine Workspace-Einstellungen Tags vorschreiben.`,
            },
            cannotMakeTagListRequired: {
                title: 'Tag-Liste kann nicht als erforderlich festgelegt werden',
                description: 'Sie können eine Tag-Liste nur dann als erforderlich festlegen, wenn in Ihrer Richtlinie mehrere Tag-Ebenen konfiguriert sind.',
            },
            tagCount: () => ({
                one: '1 Tag',
                other: (count: number) => `${count} Tags`,
            }),
            showTagGLCodes: 'Kontenplan-Codes beim Auswählen eines Tags anzeigen',
            showTagGLCodesSubtitle: 'Wenn ein Kontenplan-Code nicht angezeigt wird, ist er für dieses Tag in Ihrem Buchhaltungssystem nicht verfügbar.',
        },
        taxes: {
            subtitle: 'Steuernamen und -sätze hinzufügen und Standardwerte festlegen.',
            addRate: 'Satz hinzufügen',
            workspaceDefault: 'Standardwährung des Workspaces',
            foreignDefault: 'Standardwährung für Fremdwährungen',
            customTaxName: 'Benutzerdefinierter Steuername',
            value: 'Wert',
            taxReclaimableOn: 'Erstattungsfähige Steuer auf',
            taxRate: 'Steuersatz',
            findTaxRate: 'Steuersatz finden',
            error: {
                taxRateAlreadyExists: 'Dieser Steuername wird bereits verwendet',
                taxCodeAlreadyExists: 'Dieser Steuerschlüssel wird bereits verwendet',
                valuePercentageRange: 'Bitte gib einen gültigen Prozentsatz zwischen 0 und 100 ein',
                customNameRequired: 'Benutzerdefinierter Steuername ist erforderlich',
                deleteFailureMessage: 'Beim Löschen des Steuersatzes ist ein Fehler aufgetreten. Bitte versuche es erneut oder bitte Concierge um Hilfe.',
                updateFailureMessage: 'Beim Aktualisieren des Steuersatzes ist ein Fehler aufgetreten. Bitte versuche es erneut oder bitte Concierge um Hilfe.',
                createFailureMessage: 'Beim Erstellen des Steuersatzes ist ein Fehler aufgetreten. Bitte versuche es erneut oder bitte Concierge um Hilfe.',
                updateTaxClaimableFailureMessage: 'Der erstattungsfähige Anteil darf den Betrag des Kilometersatzes nicht überschreiten',
            },
            deleteTaxConfirmation: 'Sind Sie sicher, dass Sie diese Steuer löschen möchten?',
            deleteMultipleTaxConfirmation: (taxAmount: number) => `Möchtest du die Steuern in Höhe von ${taxAmount} wirklich löschen?`,
            actions: {
                delete: 'Satz löschen',
                deleteMultiple: 'Tarife löschen',
                enable: 'Kurs aktivieren',
                disable: 'Rate deaktivieren',
                enableTaxRates: () => ({
                    one: 'Kurs aktivieren',
                    other: 'Gebühren aktivieren',
                }),
                disableTaxRates: () => ({
                    one: 'Rate deaktivieren',
                    other: 'Sätze deaktivieren',
                }),
            },
            importedFromAccountingSoftware: 'Die Steuern unten werden importiert aus Ihrer',
            taxCode: 'Steuerschlüssel',
            updateTaxCodeFailureMessage: 'Beim Aktualisieren des Steuercodes ist ein Fehler aufgetreten, bitte versuche es erneut.',
            taxRates: 'Steuersätze',
        },
        duplicateWorkspace: {
            title: 'Benennen Sie Ihren neuen Arbeitsbereich',
            selectFeatures: 'Zu kopierende Funktionen auswählen',
            whichFeatures: 'Welche Funktionen möchtest du in deinen neuen Arbeitsbereich übernehmen?',
            confirmDuplicate: 'Möchten Sie fortfahren?',
            categories: 'Kategorien und deine automatischen Kategorisierungsregeln',
            reimbursementAccount: 'Erstattungskonto',
            welcomeNote: 'Bitte verwende meinen neuen Arbeitsbereich',
            delayedSubmission: 'verspätete Einreichung',
            merchantRules: 'Standardwerte für Ausgaben',
            merchantRulesCount: () => ({
                one: '1 Standardwert für Ausgaben',
                other: (count: number) => `${count} Standardwerte für Ausgaben`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}: {newWorkspaceName?: string; totalMembers?: number}) =>
                `Sie sind dabei, ${newWorkspaceName ?? ''} mit ${totalMembers ?? 0} Mitgliedern aus dem ursprünglichen Workspace zu erstellen und zu teilen.`,
            error: 'Beim Duplizieren deines neuen Workspace ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        },
        copyPolicySettings: {
            title: 'Einstellungen kopieren',
            error: 'Beim Kopieren der Arbeitsbereichseinstellungen ist ein Fehler aufgetreten. Bitte versuche es erneut.',
            selectWorkspaces: {
                title: 'Arbeitsbereiche auswählen',
                description: 'Wählen Sie die Arbeitsbereiche aus, in die Sie Einstellungen kopieren möchten, und wählen Sie dann die Einstellungen aus, die Sie kopieren möchten.',
                searchPlaceholder: 'Workspaces durchsuchen',
            },
            selectSettings: {
                title: 'Zu kopierende Funktionen auswählen',
                description: 'Wählen Sie die Einstellungen aus, die in Ihren bestehenden Arbeitsbereichen überschrieben werden sollen.',
                accountingMismatch: ({part}: {part: string}) =>
                    `Sie können ${part} nur kopieren, wenn alle Arbeitsbereiche dasselbe Buchhaltungssystem und dieselbe Unternehmensverbindung verwenden.`,
                travelAddressMismatch: 'Sie können Reisen nur kopieren, wenn jeder ausgewählte Arbeitsbereich eine Unternehmensadresse hat.',
                currencyBlockedByBankAccount:
                    'Sie können die Währung nur kopieren, wenn jeder ausgewählte Workspace mit einem verbundenen Bankkonto die Währung des Quell-Workspace verwendet.',
            },
            confirmSettings: {
                title: 'Stellen wir sicher, dass alles richtig aussieht.',
                description: ({workspaceName}: {workspaceName: string}) =>
                    `Wir kopieren die folgenden Einstellungen von <strong>${workspaceName}</strong> in die von Ihnen angegebenen Arbeitsbereiche`,
            },
            confirmWorkflows: {
                continue: 'Ohne Mitglieder fortfahren',
                description: 'Das Kopieren von Workflows ohne Mitglieder kopiert keine Genehmigungs-Workflows. Einreichungs- und Zahlungseinstellungen werden trotzdem kopiert.',
            },
            confirmMembers: {
                title: 'Mitglieder kopieren',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `Sind Sie sicher, dass Sie die Mitglieder von ${targetWorkspaceName} durch die Mitglieder dieses Arbeitsbereichs ersetzen möchten?`,
                    other: `Sind Sie sicher, dass Sie die Mitglieder von ${count} Arbeitsbereichen durch die Mitglieder dieses Arbeitsbereichs ersetzen möchten?`,
                }),
            },
            progress: {
                copyInProgressTitle: 'Kopieren läuft ...',
                copyInProgressDescription: 'Sie können entweder warten, bis der Vorgang abgeschlossen ist, oder Concierge kann Sie benachrichtigen, sobald er fertig ist.',
                letMeKnowPrompt: 'Sagen Sie mir Bescheid, wenn es fertig ist',
                conciergeNotificationTitle: 'Concierge wird Sie benachrichtigen',
                conciergeNotificationDescription: 'Wenn der Vorgang abgeschlossen ist, sendet Concierge Ihnen eine Nachricht.',
                copyCompleted: 'Ihre Workspace-Einstellungen wurden kopiert.',
                copyFailedTitle: 'Kopieren fehlgeschlagen',
            },
            upgrade: {
                title: 'Einige Funktionen erfordern einen Control-Tarif',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) => `${workspaceName} verwendet ${features}, die einen Control-Tarif erfordern.

Um diese Funktionen in Ihre anderen Arbeitsbereiche zu übernehmen, upgraden Sie diese bitte, um fortzufahren.

Der Control-Tarif beginnt bei 9 $ pro aktivem Mitglied und Monat.`,
            },
        },
        emptyWorkspace: {
            title: 'Du hast keine Arbeitsbereiche',
            subtitle: 'Belege erfassen, Auslagen erstatten, Reisen verwalten, Rechnungen versenden und mehr.',
            createAWorkspaceCTA: 'Loslegen',
            features: {
                trackAndCollect: 'Belege nachverfolgen und sammeln',
                reimbursements: 'Mitarbeiter erstatten',
                companyCards: 'Firmenkarten verwalten',
            },
            notFound: 'Kein Workspace gefunden',
            description:
                'Räume sind ein großartiger Ort, um sich mit mehreren Personen auszutauschen und zusammenzuarbeiten. Erstelle oder tritt einem Workspace bei, um mit der Zusammenarbeit zu beginnen',
        },
        new: {
            newWorkspace: 'Neuer Arbeitsbereich',
            getTheExpensifyCardAndMore: 'Holen Sie sich die Expensify Karte und mehr',
            confirmWorkspace: 'Workspace bestätigen',
            myGroupWorkspace: ({workspaceNumber}: {workspaceNumber?: number}) => `Mein Gruppen-Arbeitsbereich${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName: string, workspaceNumber?: number) => `Workspace von ${userName}${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
        },
        people: {
            genericFailureMessage: 'Beim Entfernen eines Mitglieds aus dem Workspace ist ein Fehler aufgetreten, bitte versuche es erneut',
            approveOnlyRoleBlockedTitle: 'Diese Rolle kann nicht geändert werden',
            approveOnlyRoleBlockedConfirm: 'Verstanden',
            approveOnlyRoleBlockedDescription: 'Mitglieder mit der Rolle „Nur Genehmigung“ können in diesem Arbeitsbereich keine Ausgaben erstellen. Diese müssen zuerst behoben werden:',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: 'Ihnen ist in diesem Arbeitsbereich eine Karte zugewiesen. Ein Arbeitsbereichs- oder Kartenadministrator muss sie zuerst entziehen.',
                isRestrictedByDomainGroup:
                    'Dieser Arbeitsbereich ist der bevorzugte Arbeitsbereich für eine Domänengruppe, in der sie sich befinden. Ein Domänenadministrator muss dies zuerst ändern.',
                isDefaultPolicy: 'Dies ist ihr Standard-Arbeitsbereich. Sie müssen einen anderen festlegen, bevor Sie ihre Rolle aktualisieren können.',
            },
            removeMembersPrompt: ({memberName}: {memberName: string}) => ({
                one: `Möchtest du ${memberName} wirklich entfernen?`,
                other: 'Sind Sie sicher, dass Sie diese Mitglieder entfernen möchten?',
            }),
            removeMembersWarningPrompt: (memberName: string, ownerName: string) =>
                `${memberName} ist eine approvierende Person in diesem Workspace. Wenn du diesen Workspace nicht mehr mit ihr teilst, ersetzen wir sie im Genehmigungsworkflow durch die/den Workspace-Inhaber·in, ${ownerName}`,
            removeMembersTitle: () => ({
                one: 'Mitglied entfernen',
                other: 'Mitglieder entfernen',
            }),
            findMember: 'Mitglied finden',
            removeWorkspaceMemberButtonTitle: 'Aus Arbeitsbereich entfernen',
            removeGroupMemberButtonTitle: 'Aus Gruppe entfernen',
            removeRoomMemberButtonTitle: 'Aus Chat entfernen',
            removeMemberPrompt: (memberName: string) => `Möchtest du ${memberName} wirklich entfernen?`,
            removeMemberTitle: 'Mitglied entfernen',
            transferOwner: 'Besitz übertragen',
            makeMember: () => ({
                one: 'Mitglied machen',
                other: 'Mitglieder erstellen',
            }),
            makeAdmin: () => ({
                one: 'Als Workspace-Admin festlegen',
                other: 'Workspace-Admins ernennen',
            }),
            makeGroupAdmin: () => ({
                one: 'Als Admin festlegen',
                other: 'Admins ernennen',
            }),
            makeAuditor: () => ({
                one: 'Zum Prüfer machen',
                other: 'Prüfende hinzufügen',
            }),
            makeGuest: () => ({
                one: 'Zur*m* Gast machen',
                other: 'Zu Gästen machen',
            }),
            makePeopleAdmin: () => ({
                one: 'Zum Personaladministrator machen',
                other: 'Personaladministratoren festlegen',
            }),
            makePaymentsAdmin: () => ({
                one: 'Zum Zahlungsadmin machen',
                other: 'Zahlungsadmins festlegen',
            }),
            selectAll: 'Alle auswählen',
            error: {
                genericAdd: 'Beim Hinzufügen dieses Workspace-Mitglieds ist ein Problem aufgetreten',
                cannotRemove: 'Du kannst dich selbst oder den/die Workspace-Inhaber:in nicht entfernen',
                genericRemove: 'Beim Entfernen dieses Workspace-Mitglieds ist ein Problem aufgetreten',
            },
            makeApproveOnly: () => ({
                one: 'Auf „Nur Genehmigung“ setzen',
                other: 'Als „Nur Genehmigung“ festlegen',
            }),
            addedWithPrimary: 'Einige Mitglieder wurden mit ihren primären Anmeldungen hinzugefügt.',
            invitedBySecondaryLogin: (secondaryLogin: string) => `Hinzugefügt durch sekundären Login ${secondaryLogin}.`,
            workspaceMembersCount: (count: number) => `Gesamtzahl der Workspace-Mitglieder: ${count}`,
            importMembers: 'Mitglieder importieren',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) =>
                `Wenn du ${approver} aus diesem Workspace entfernst, ersetzen wir diese Person im Freigabe-Workflow durch ${workspaceOwner}, den/die Workspace-Inhaber:in.`,
            removeMemberPromptPendingApproval: (memberName: string) =>
                `${memberName} hat ausstehende Spesenabrechnungen zur Genehmigung. Bitte bitten Sie diese Person, sie zu genehmigen, oder übernehmen Sie die Kontrolle über ihre Abrechnungen, bevor Sie sie aus dem Workspace entfernen.`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) =>
                `Sie können ${memberName} nicht aus diesem Workspace entfernen. Bitte legen Sie unter Workflows > Zahlungen ausführen oder nachverfolgen eine*n neue*n Erstattungsverantwortliche*n fest und versuchen Sie es dann erneut.`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `Sie können ${memberName} nicht aus diesem Workspace entfernen, solange diese Person eine Expensify Karte hat. Bitte deaktivieren Sie die Karte unter Workspace > Expensify Karte und versuchen Sie es dann erneut.`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Wenn du ${memberName} aus diesem Workspace entfernst, ersetzen wir diese Person als bevorzugte*n Exporteur*in durch ${workspaceOwner}, den/die Workspace-Inhaber*in.`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Wenn du ${memberName} aus diesem Workspace entfernst, ersetzen wir sie/ihn als technischen Kontakt durch ${workspaceOwner}, den/die Workspace-Inhaber:in.`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) =>
                `${memberName} hat einen ausstehenden Bericht in Bearbeitung, zu dem eine Aktion erforderlich ist. Bitte bitten Sie diese Person, die erforderliche Aktion abzuschließen, bevor Sie sie aus dem Workspace entfernen.`,
            allMembers: 'Alle Mitglieder',
            admins: 'Workspace-Administratoren',
            approvers: 'Genehmigende',
            auditors: 'Prüfer',
            approveOnly: 'Nur Genehmigung',
            guests: 'Gäste',
            editors: 'Bearbeiter',
            emptyRoleFilter: {title: 'Keine Mitglieder entsprechen diesem Filter', subtitle: 'Laden Sie ein Mitglied ein oder ändern Sie den Filter oben.'},
            configureHRSync: (providerName: string) => `Synchronisierung mit ${providerName} einrichten.`,
            syncWithHR: (providerName: string) => `Mit ${providerName} synchronisieren`,
            makeCardAdmin: () => ({one: 'Zum Karten-Admin machen', other: 'Karten-Admins festlegen'}),
            cardAdmins: 'Karten-Admins',
            peopleAdmins: 'Personaladministratoren',
            paymentsAdmins: 'Zahlungsadmins',
            members: 'Mitglieder',
            workArrangement: 'Arbeitsvereinbarung',
            officeBased: 'Bürobasiert',
            noRegularWorkspace: 'Remote oder mobil',
            workArrangementPage: {
                title: 'Arbeitsvereinbarung',
                optionOfficeBasedHelp: 'Mitglied pendelt zu einem Büro. Gewöhnliche Pendelfahrten sind von der Erstattung ausgeschlossen.',
                optionNoRegularWorkspaceHelp:
                    'Das Mitglied arbeitet von zu Hause aus oder reist zwischen verschiedenen Standorten ohne festes Büro, daher gelten die Pendelregelungen nicht.',
                futureOnlyNote: 'Änderungen gelten nur für zukünftige Kilometerberechnungen. Bestehende Kilometerabrechnungen werden nicht neu berechnet.',
            },
            officeLocation: 'Bürostandort',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name} (${address})`,
            categoryVisibility: 'Kategoriesichtbarkeit',
            allCategories: 'Alle Kategorien',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 Kategorie',
                other: `${count} Kategorien`,
            }),
            categoryVisibilityRequiredModal: {
                title: 'Mitglieder müssen mindestens eine Kategorie haben',
                description: 'Wählen Sie mindestens eine Kategorie aus, die dieses Mitglied verwenden kann.',
            },
            changeOfficeLocation: 'Bürostandort ändern',
            changeWorkArrangement: 'Arbeitsvereinbarung ändern',
            editCategoryVisibility: 'Kategoriesichtbarkeit bearbeiten',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `Legen Sie ${categoryCount} für ${memberCount} fest. Dadurch wird deren aktuelle Kategorien-Sichtbarkeit ersetzt.`,
            changeRole: 'Rolle ändern',
            newRolesBanner: {
                title: 'Neue Rollen verfügbar',
                subtitle:
                    '<label-text>Geben Sie Mitgliedern genau den Zugriff, den sie benötigen – mit den neuen Rollen <strong>Nur genehmigen</strong> und <strong>Gast</strong>.</label-text>',
            },
        },
        card: {
            getStartedIssuing: 'Beginne, indem du deine erste virtuelle oder physische Karte ausstellst.',
            issueCard: 'Karte ausstellen',
            chooseRule: 'Wählen Sie eine Regel',
            issueNewCard: {
                whoNeedsCard: 'Wer braucht eine Karte?',
                inviteNewMember: 'Neues Mitglied einladen',
                findMember: 'Mitglied finden',
                chooseCardType: 'Kartentyp auswählen',
                physicalCard: 'Physische Karte',
                physicalCardDescription: 'Ideal für Viel-Ausgeber',
                virtualCard: 'Virtuelle Karte',
                virtualCardDescription: 'Sofort und flexibel',
                chooseLimitType: 'Wähle einen Limittyp',
                smartLimit: 'Intelligentes Limit',
                smartLimitDescription: 'Bis zu einem bestimmten Betrag ausgeben, bevor eine Genehmigung erforderlich ist',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>Bis zu einem bestimmten Betrag ausgeben, bevor eine Genehmigung erforderlich ist. ${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">Aktiviere Genehmigungen</a>` : 'Aktiviere Genehmigungen'}, um diese Option auszuwählen.</muted-text-label>`,
                monthly: 'Monatlich',
                monthlyDescription: 'Bis zu einem bestimmten Betrag pro Monat ausgeben',
                fixedAmount: 'Fester Betrag',
                fixedAmountDescription: 'Bis zu einem bestimmten Betrag einmal ausgeben',
                setLimit: 'Limit festlegen',
                cardLimitError: 'Bitte gib einen Betrag ein, der kleiner als 21.474.836 $ ist',
                giveItName: 'Gib ihm einen Namen',
                giveItNameInstruction: 'Gestalte sie eindeutig genug, um sie von anderen Karten unterscheiden zu können. Konkrete Anwendungsfälle sind sogar noch besser!',
                cardName: 'Kartenname',
                letsDoubleCheck: 'Lass uns noch einmal überprüfen, ob alles richtig aussieht.',
                willBeReadyToUse: 'Diese Karte ist sofort einsatzbereit.',
                willBeReadyToShip: 'Diese Karte ist sofort versandbereit.',
                cardholder: 'Karteninhaber',
                cardholderName: 'Name des Karteninhabers',
                cardType: 'Kartentyp',
                limit: 'Limit',
                limitType: 'Limittyp',
                disabledApprovalForSmartLimitError: 'Bitte aktivieren Sie Genehmigungen unter <strong>Workflows > Genehmigungen hinzufügen</strong>, bevor Sie Smart Limits einrichten',
                singleUse: 'Einmalig verwendbar',
                singleUseDescription: 'Läuft nach einer Transaktion ab',
                validFrom: 'Gültig ab',
                startDate: 'Startdatum',
                endDate: 'Enddatum',
                noExpirationHint: 'Eine Karte ohne Ablaufdatum läuft nicht ab',
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `Gültig vom ${startDate} bis ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} bis ${endDate}`,
                combineWithExpiration: 'Mit Ablaufoptionen kombinieren für zusätzliche Ausgabenkontrolle',
                enterValidDate: 'Gib ein gültiges Datum ein',
                expirationDate: 'Ablaufdatum',
                limitAmount: 'Limitbetrag',
                setCardRules: 'Kartenregeln festlegen',
                addSpendRule: 'Ausgaberegel hinzufügen',
                addExpirationDate: 'Ablaufdatum hinzufügen',
                addExpirationDateDescription: 'Wenn kein bestimmtes Datum festgelegt ist, läuft die Karte basierend auf dem bestehenden Ablaufdatum der Karte ab',
                amount: 'Betrag',
                copyExisting: 'Vorhandene kopieren',
                createNew: 'Neu erstellen',
                spendRulesEmptyStateTitle: 'Keine Regeln zur Auswahl',
                spendRulesEmptyStateSubtitle: 'Noch keine Regeln. Sie können eine auf dem vorherigen Bildschirm erstellen.',
                enterShippingAddress: 'Versandadresse eingeben',
                shippingAddressDescription: 'Teilen Sie uns mit, wohin wir die neue Karte schicken sollen.',
                promptCardholder: 'Karteninhaber auffordern',
                promptCardholderDescription: 'Der Karteninhaber bzw. die Karteninhaberin wird aufgefordert, seine bzw. ihre Lieferadresse einzugeben oder zu bestätigen.',
                enterAddress: 'Adresse eingeben',
                enterAddressDescription: 'Geben Sie eine Versandadresse für die Karte ein (z. B. die Privatadresse der Karteninhaberin bzw. des Karteninhabers oder eine Geschäftsadresse).',
                shippingAddress: 'Lieferadresse',
                enterPhoneNumber: 'Telefonnummer eingeben',
                phoneNumberDescription: 'Der*die Karteninhaber*in hat noch keine Telefonnummer, und wir benötigen eine, um die Karte zu versenden.',
            },
            deactivateCardModal: {
                deactivate: 'Deaktivieren',
                deactivateCard: 'Karte deaktivieren',
                deactivateConfirmation: 'Wenn du diese Karte deaktivierst, werden alle zukünftigen Transaktionen abgelehnt und dies kann nicht rückgängig gemacht werden.',
            },
            searchRules: 'Ausgaberegel finden',
        },
        accounting: {
            settings: 'Einstellungen',
            title: 'Verknüpfungen',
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
                `Bei einer in Expensify Classic eingerichteten Verbindung ist ein Fehler aufgetreten. [Wechsle zu Expensify Classic, um dieses Problem zu beheben.](${oldDotPolicyConnectionsURL})`,
            goToODToSettings: 'Wechsle zu Expensify Classic, um deine Einstellungen zu verwalten.',
            integrationWaitlist: {
                comingSoon: 'Demnächst verfügbar',
                joinWaitlist: 'Warteliste beitreten',
                onWaitlist: 'Sie stehen auf der Warteliste',
                onWaitlistButton: 'Auf der Warteliste',
                onTheList: 'Sie stehen auf der Liste!',
                waitlistDescription: 'Concierge sendet Ihnen eine Nachricht, sobald diese Integration bereit ist, und erklärt Ihnen, wie Sie die Verbindung herstellen.',
            },
            setup: 'Verbinden',
            connectToSandbox: 'Mit Sandbox verbinden',
            lastSync: (relativeDate: string) => `Zuletzt synchronisiert ${relativeDate}`,
            notSync: 'Nicht synchronisiert',
            import: 'Import',
            export: 'Export',
            advanced: 'Erweitert',
            other: 'Sonstiges',
            syncNow: 'Jetzt synchronisieren',
            disconnect: 'Trennen',
            reinstall: 'Connector neu installieren',
            disconnectTitle: (connectionName = 'Integration') => `${connectionName} trennen`,
            syncError: (connectionName) => `Verbindung mit ${connectionName} nicht möglich`,
            accounts: 'Kontenplan',
            taxes: 'Steuern',
            imported: 'Importiert',
            notImported: 'Nicht importiert',
            importAsCategory: 'Als Kategorien importiert',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: 'Importiert',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: 'Als Tags importiert',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: 'Importiert',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: 'Nicht importiert',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: 'Nicht importiert',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: 'Als Berichtsfelder importiert',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'Standardmäßige NetSuite-Mitarbeiterperson',
            },
            disconnectPrompt: (connectionName = 'diese Integration') => `Möchtest du ${connectionName} wirklich trennen?`,
            enterCredentials: 'Gib deine Anmeldedaten ein',
            reconnect: 'Erneut verbinden',
            updateCredentials: 'Anmeldedaten aktualisieren',
            claimOffer: {
                xero: {
                    headline: 'Hol dir Xero 6 Monate lang kostenlos!',
                    description: '<muted-text><centered-text>Neu bei Xero? Expensify-Kund*innen erhalten 6 Monate kostenlos. Fordern Sie unten Ihr Angebot an.</centered-text></muted-text>',
                    connectButton: 'Mit Xero verbinden',
                },
                uber: {
                    headerTitle: 'Uber for Business',
                    headline: 'Erhalte 5 % Rabatt auf Uber-Fahrten',
                    description: `<muted-text><centered-text>Aktiviere Uber for Business über Expensify und spare 5 % auf alle Geschäftsfahrten bis Juni. <a href="${CONST.UBER_TERMS_LINK}">Es gelten Bedingungen.</a></centered-text></muted-text>`,
                    connectButton: 'Mit Uber for Business verbinden',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return 'Kund:innen werden importiert';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return 'Mitarbeitende importieren';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return 'Konten werden importiert';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return 'Klassen importieren';
                        case 'quickbooksOnlineImportLocations':
                            return 'Standorte werden importiert';
                        case 'quickbooksOnlineImportProcessing':
                            return 'Importierte Daten werden verarbeitet';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return 'Synchronisierung erstatteter Berichte und Rechnungszahlungen';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return 'Steuercodes werden importiert';
                        case 'quickbooksOnlineCheckConnection':
                            return `Überprüfe ${integrationName}-Verbindung`;
                        case 'quickbooksOnlineImportMain':
                            return `${integrationName}-Daten werden importiert`;
                        case 'startingImportXero':
                            return 'Xero-Daten werden importiert';
                        case 'startingImportQBO':
                            return `${integrationName}-Daten werden importiert`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return 'QuickBooks Desktop-Daten importieren';
                        case 'quickbooksDesktopImportTitle':
                            return 'Titel wird importiert';
                        case 'quickbooksDesktopImportApproveCertificate':
                            return 'Genehmigungszertifikat wird importiert';
                        case 'quickbooksDesktopImportDimensions':
                            return 'Dimensionen werden importiert';
                        case 'quickbooksDesktopImportSavePolicy':
                            return 'Richtlinie wird importiert gespeichert';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return 'Synchronisiere weiterhin Daten mit QuickBooks ... Bitte stellen Sie sicher, dass der Web Connector ausgeführt wird';
                        case 'quickbooksOnlineSyncTitle':
                            return `${integrationName}-Daten werden synchronisiert`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return 'Daten werden geladen';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return 'Kategorien werden aktualisiert';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return 'Kund:innen/Projekte werden aktualisiert';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return 'Personenliste wird aktualisiert';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return 'Berichtsfelder werden aktualisiert';
                        case 'jobDone':
                            return 'Warten, bis importierte Daten geladen sind';
                        case 'xeroSyncImportChartOfAccounts':
                            return 'Kontenplan wird synchronisiert';
                        case 'xeroSyncImportCategories':
                            return 'Kategorien werden synchronisiert';
                        case 'xeroSyncImportCustomers':
                            return 'Kund:innen werden synchronisiert';
                        case 'xeroSyncXeroReimbursedReports':
                            return 'Expensify-Berichte als erstattet markieren';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return 'Xero-Rechnungen und -Gutschriften als bezahlt markieren';
                        case 'xeroSyncImportTrackingCategories':
                            return 'Tracking-Kategorien werden synchronisiert';
                        case 'xeroSyncImportBankAccounts':
                            return 'Bankkonten synchronisieren';
                        case 'xeroSyncImportTaxRates':
                            return 'Steuersätze werden synchronisiert';
                        case 'xeroCheckConnection':
                            return 'Xero-Verbindung wird überprüft';
                        case 'xeroSyncTitle':
                            return 'Xero-Daten werden synchronisiert';
                        case 'netSuiteSyncConnection':
                            return 'Verbindung zu NetSuite wird initialisiert';
                        case 'netSuiteSyncCustomers':
                            return 'Kund:innen werden importiert';
                        case 'netSuiteSyncInitData':
                            return 'Daten werden von NetSuite abgerufen';
                        case 'netSuiteSyncImportTaxes':
                            return 'Steuern importieren';
                        case 'netSuiteSyncImportItems':
                            return 'Elemente werden importiert';
                        case 'netSuiteSyncData':
                            return 'Daten in Expensify importieren';
                        case 'netSuiteSyncAccounts':
                            return 'Konten werden synchronisiert';
                        case 'netSuiteSyncCurrencies':
                            return 'Währungen werden synchronisiert';
                        case 'netSuiteSyncCategories':
                            return 'Kategorien werden synchronisiert';
                        case 'netSuiteSyncReportFields':
                            return 'Daten als Expensify-Berichts­felder importieren';
                        case 'netSuiteSyncTags':
                            return 'Daten als Expensify-Tags importieren';
                        case 'netSuiteSyncUpdateConnectionData':
                            return 'Verbindungsinformationen werden aktualisiert';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return 'Expensify-Berichte als erstattet markieren';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return 'NetSuite-Rechnungen als bezahlt markieren';
                        case 'netSuiteImportVendorsTitle':
                            return 'Lieferanten werden importiert';
                        case 'netSuiteImportCustomListsTitle':
                            return 'Benutzerdefinierte Listen importieren';
                        case 'netSuiteSyncImportCustomLists':
                            return 'Benutzerdefinierte Listen importieren';
                        case 'netSuiteSyncImportSubsidiaries':
                            return 'Importieren von Tochtergesellschaften';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return 'Lieferanten werden importiert';
                        case 'intacctCheckConnection':
                            return 'Sage-Intacct-Verbindung wird überprüft';
                        case 'intacctImportDimensions':
                            return 'Importieren von Sage Intacct-Dimensionen';
                        case 'intacctImportTitle':
                            return 'Sage Intacct-Daten werden importiert';
                        case 'financialForceSyncTitle':
                            return 'Certinia-Daten werden synchronisiert';
                        case 'financialForceSyncStep':
                            return 'Certinia-Verbindung wird synchronisiert';
                        case 'financialForceSyncCategories':
                            return 'Kategorien werden importiert';
                        case 'financialForceSyncTags':
                            return 'Tags werden importiert';
                        case 'financialForceSyncVendors':
                            return 'Lieferanten werden importiert';
                        case 'financialForceSyncContacts':
                            return 'Kontakte werden importiert';
                        case 'financialForceSyncCompanies':
                            return 'Unternehmen werden importiert';
                        case 'financialForceSyncUsers':
                            return 'Benutzer importieren';
                        case 'financialForceSyncDimensions':
                            return 'Dimensionen werden importiert';
                        case 'financialForceMarkAsReimbursed':
                            return 'Berichte als erstattet markieren';
                        case 'rilletSyncTitle':
                            return 'Rillet-Daten werden synchronisiert';
                        case 'rilletSyncConnection':
                            return 'Verbindung zu Rillet wird initialisiert';
                        case 'rilletSyncImportData':
                            return 'Daten werden geladen';
                        case 'dualEntrySyncTitle':
                            return 'Daten für DualEntry werden synchronisiert';
                        case 'dualEntrySyncConnection':
                            return 'Verbindung zu DualEntry wird initialisiert';
                        case 'dualEntrySyncImportData':
                            return 'Daten werden geladen';
                        case 'dualEntrySyncPayments':
                            return 'Lieferantenzahlungen werden synchronisiert';
                        case 'dualEntrySyncCardSettlements':
                            return 'Kartenausgleiche werden synchronisiert';
                        case 'dualEntrySyncTravelSettlements':
                            return 'Reiseabrechnungen werden synchronisiert';
                        case 'campfireSyncTitle':
                            return 'Campfire-Daten werden synchronisiert';
                        case 'campfireSyncConnection':
                            return 'Verbindung zu Campfire wird initialisiert';
                        case 'zohoBooksSyncTitle':
                            return 'Zoho Books-Daten werden synchronisiert';
                        case 'zohoBooksSyncConnection':
                            return 'Verbindung zu Zoho Books wird initialisiert';
                        case 'odooSyncSubsidiaries':
                            return 'Unternehmen werden synchronisiert';
                        case 'odooSyncAccounts':
                            return 'Kontenplan wird synchronisiert';
                        case 'odooSyncAnalyticPlans':
                            return 'Analytische Pläne werden synchronisiert';
                        case 'odooSyncTaxRates':
                            return 'Steuersätze werden synchronisiert';
                        case 'odooSyncVendors':
                            return 'Anbieter werden synchronisiert';
                        case 'odooSyncConnection':
                            return 'Verbindung zu Odoo wird initialisiert';
                        case 'countSyncTitle':
                            return 'COUNT-Daten werden synchronisiert';
                        case 'countSyncConnection':
                            return 'Verbindung zu COUNT wird initialisiert';
                        case 'countSyncImportData':
                            return 'Daten werden geladen';
                        case 'countSyncPayments':
                            return 'Synchronisiere Lieferantenzahlungen';
                        case 'campfireSyncImportData':
                            return 'Daten werden geladen';
                        case 'campfireSyncPayments':
                            return 'Lieferantenzahlungen werden synchronisiert';
                        case 'campfireSyncCardSettlements':
                            return 'Kartenausgleiche werden synchronisiert';
                        case 'campfireSyncTravelSettlements':
                            return 'Reiseabrechnungen werden synchronisiert';
                        case 'digitsSyncTitle':
                            return 'Digits-Daten werden synchronisiert';
                        case 'digitsSyncConnection':
                            return 'Verbindung zu Digits wird initialisiert';
                        case 'digitsSyncImportData':
                            return 'Daten werden geladen';
                        case 'digitsSyncPayments':
                            return 'Lieferantenzahlungen werden synchronisiert';
                        case 'digitsSyncCardSettlements':
                            return 'Kartenausgleiche werden synchronisiert';
                        case 'digitsSyncTravelSettlements':
                            return 'Reiseabrechnungen werden synchronisiert';
                        case 'businessCentralSyncTitle':
                            return 'Dynamics 365 Business Central-Daten werden synchronisiert';
                        case 'businessCentralSyncConnection':
                            return 'Verbindung zu Dynamics 365 Business Central wird initialisiert';
                        case 'businessCentralSyncImportData':
                            return 'Daten werden geladen';
                        default: {
                            return `Übersetzung fehlt für Stufe: ${stage}`;
                        }
                    }
                },
            },
            preferredExporter: 'Bevorzugte*r Exporteur*in',
            exportPreferredExporterNote: 'Die bevorzugte exportierende Person kann jede beliebige Workspace-Admin sein.',
            exportPreferredExporterSubNote: 'Sobald festgelegt, sieht die bevorzugte exportierende Person die zu exportierenden Berichte in ihrem Konto.',
            exportAs: 'Exportieren als',
            exportOutOfPocket: 'Auslagen exportieren als',
            exportCompanyCard: 'Firmenkartenausgaben exportieren als',
            exportDate: 'Exportdatum',
            defaultVendor: 'Standardanbieter',
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName
                    ? `Ausgaben, die nicht automatisch abgeglichen werden, werden standardmäßig diesem Lieferanten zugeordnet.`
                    : `Ausgaben, die nicht automatisch abgeglichen werden, werden standardmäßig diesem Lieferanten zugeordnet. Andernfalls werden sie als „${fallbackVendorName}.“ exportiert.`,
            defaultVendorSelectHeader: `Wählen Sie einen Standardanbieter für Ausgaben, die nicht automatisch zugeordnet werden.`,
            defaultAccount: 'Standardkonto',
            autoSync: 'Automatische Synchronisierung',
            autoSyncDescription: 'NetSuite und Expensify automatisch jeden Tag synchronisieren. Finalisierte Berichte in Echtzeit exportieren',
            reimbursedReports: 'Erstattete Berichte synchronisieren',
            cardReconciliation: 'Kartenabstimmung',
            reconciliationAccount: 'Abstimkonto',
            continuousReconciliation: 'Laufende Abstimmung',
            saveHoursOnReconciliation:
                'Sparen Sie in jedem Abrechnungszeitraum Stunden bei der Abstimmung, indem Expensify fortlaufend Kontoauszüge und Abrechnungen der Expensify Karte für Sie abstimmt.',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink: string, connectionName: string) =>
                `<muted-text-label>Um die kontinuierliche Abstimmung zu aktivieren, aktiviere bitte die <a href="${accountingAdvancedSettingsLink}">automatische Synchronisierung</a> für ${connectionName}.</muted-text-label>`,
            chooseReconciliationAccount: {
                chooseBankAccount: 'Wählen Sie das Bankkonto aus, mit dem Ihre Zahlungen mit der Expensify Karte abgeglichen werden.',
                settlementAccountReconciliation: (settlementAccountUrl: string, lastFourPAN: string) =>
                    `Stellen Sie sicher, dass dieses Konto mit Ihrem <a href="${settlementAccountUrl}">Expensify Karte-Abrechnungskonto</a> (endend auf ${lastFourPAN}) übereinstimmt, damit die fortlaufende Abstimmung richtig funktioniert.`,
                chooseTravelBillingBankAccount: 'Wählen Sie das Bankkonto aus, mit dem Ihre Zahlungen für die konsolidierte Reiseabrechnung abgeglichen werden.',
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) =>
                    `Stellen Sie sicher, dass dieses Konto mit Ihrem Konsolidierten Reiseabrechnungs-Abrechnungskonto (endet auf ${lastFourPAN}) übereinstimmt, damit die kontinuierliche Abstimmung ordnungsgemäß funktioniert.`,
            },
            syncTravelBillingSettlements: 'Konsolidierte Reiseabrechnungs-Abrechnungen synchronisieren',
            syncTravelBillingSettlementsNoAccountTooltip: 'Zum Aktivieren legen Sie ein Konto für Ihre Exporte fest.',
            syncTravelBillingSettlementsNoAutoSyncTooltip: 'Zum Entsperren automatische Synchronisierung aktivieren.',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            continuousReconciliationFeedSelection:
                '<muted-text-label>Die fortlaufende Abstimmung wird pro Kartenfeed konfiguriert. Wählen Sie einen Feed aus, um zu ändern, welchen Sie konfigurieren.</muted-text-label>',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
            qboConnectionExpiring: ({date}: {date: string}) => `Ihre QuickBooks Online-Verbindung läuft am ${date} ab.`,
            qboConnectionExpired: ({date}: {date: string}) => `Ihre QuickBooks Online-Verbindung ist am ${date} abgelaufen.`,
            netSuiteOAuthMigrationRequired: 'Aktualisieren Sie Ihre NetSuite-Verbindung bis Februar 2027 auf OAuth 2.0.',
            netSuiteOAuthMigrationRequiredUrgent: 'Ihre NetSuite-Verbindung muss umgehend auf OAuth 2.0 aktualisiert werden.',
            netSuiteOAuthUpgradeNow: 'Jetzt upgraden',
            connectPage: {
                title: (integrationName: string) => `Mit ${integrationName} verbinden`,
                importChartOfAccounts: 'Kontenplan importieren',
                importCodingFields: 'Kontierungsfelder importieren',
                exportApprovedExpenses: 'Genehmigte Ausgaben exportieren',
                exportPaymentsAndSettlements: 'Zahlungen und Abrechnungen exportieren',
            },
        },
        export: {
            notReadyHeading: 'Nicht bereit zum Export',
            notReadyDescription:
                'Entwürfe oder ausstehende Spesenabrechnungen können nicht in das Buchhaltungssystem exportiert werden. Bitte genehmige oder bezahle diese Spesen, bevor du sie exportierst.',
        },
        invoices: {
            sendInvoice: 'Rechnung senden',
            sendFrom: 'Senden von',
            invoicingDetails: 'Rechnungsdetails',
            invoicingDetailsDescription: 'Diese Informationen werden auf Ihren Rechnungen angezeigt.',
            companyName: 'Firmenname',
            companyWebsite: 'Firmenwebsite',
            paymentMethods: {
                personal: 'Persönlich',
                business: 'Business',
                chooseInvoiceMethod: 'Wähle unten eine Zahlungsmethode aus:',
                payingAsIndividual: 'Als Privatperson bezahlen',
                payingAsBusiness: 'Als Unternehmen bezahlen',
            },
            invoiceBalance: 'Rechnungsbetrag',
            invoiceBalanceSubtitle:
                'Dies ist Ihr aktuelles Guthaben aus eingegangenen Rechnungszahlungen. Es wird automatisch auf Ihr Bankkonto überwiesen, wenn Sie eines hinzugefügt haben.',
            bankAccountsSubtitle: 'Füge ein Bankkonto hinzu, um Rechnungen zu bezahlen und zu empfangen.',
        },
        invite: {
            member: 'Mitglied einladen',
            members: 'Mitglieder einladen',
            invitePeople: 'Neue Mitglieder einladen',
            genericFailureMessage: 'Beim Einladen des Mitglieds in den Workspace ist ein Fehler aufgetreten. Bitte versuche es erneut.',
            pleaseEnterValidLogin: `Bitte stelle sicher, dass die E‑Mail-Adresse oder Telefonnummer gültig ist (z. B. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
            user: 'Benutzer',
            users: 'Nutzer',
            invited: 'eingeladen',
            removed: 'entfernt',
            to: 'bis',
            from: 'von',
        },
        inviteMessage: {
            confirmDetails: 'Details bestätigen',
            inviteMessagePrompt: 'Machen Sie Ihre Einladung mit einer Nachricht unten noch besonderer!',
            personalMessagePrompt: 'Nachricht',
            genericFailureMessage: 'Beim Einladen des Mitglieds in den Workspace ist ein Fehler aufgetreten. Bitte versuche es erneut.',
            inviteNoMembersError: 'Bitte wähle mindestens ein Mitglied zum Einladen aus',
            joinRequest: ({user, workspaceName}: {user: string; workspaceName: string}) => `${user} hat beantragt, ${workspaceName} beizutreten`,
        },
        distanceRates: {
            oopsNotSoFast: 'Ups! Nicht so schnell ...',
            workspaceNeeds: 'Ein Arbeitsbereich benötigt mindestens einen aktivierten Entfernungssatz.',
            requireMapOrGPSDescription: 'Manuelle Eingabe und Kilometerzähler-Eingabe werden deaktiviert.',
            requireMapOrGPSLockedByCommuterExclusions:
                'Das Ausschließen von Arbeitswegen benötigt Routendaten, daher ist bei eingeschalteter Option immer eine Karten- oder GPS-Distanz erforderlich. Um diese Einstellung zu ändern, setzen Sie „Arbeitswege ausschließen“ auf „Arbeitswege nicht ausschließen“.',
            commuterExclusions: {
                title: 'Arbeitswege ausschließen',
                summaryDisabled: 'Kein Ausschluss von Pendelstrecken',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `${distance} ${unit} pro Abrechnung ausschließen`,
                optionDisabledTitle: 'Pendlerpauschale nicht ausschließen',
                optionDisabledHelp: 'Keine Pendelfahrt wird von Anträgen abgezogen.',
                optionFixedDistanceTitle: 'Feste Entfernung entfernen',
                optionFixedDistanceHelp: 'Subtrahiert die gleiche Entfernung von jeder Forderung.',
                distanceLabel: 'Entfernung',
                summaryHomeAndOffice: 'Standort für Zuhause und Büro verwenden',
                optionHomeAndOfficeTitle: 'Übliche Pendelstrecke ausschließen',
                optionHomeAndOfficeHelp: 'Zieht für jedes Mitglied den regulären Arbeitsweg auf Basis von Wohnort, Arbeitsmodell und Büro ab.',
                workspaceAddressRequired: {
                    title: 'Nicht so schnell …',
                    promptStart: 'Sie können die Einstellung „Nach Zuhause und Büro berechnen“ erst aktivieren, nachdem Sie zunächst einen Bürostandort hinzugefügt haben in',
                    linkText: 'Übersicht',
                    promptEnd: ' hinzugefügt haben.',
                    cta: 'Verstanden',
                },
                errors: {
                    distanceMustBePositive: 'Die Entfernung muss eine positive ganze Zahl sein.',
                    invalidAddress: 'Bitte geben Sie eine gültige Adresse ein',
                    distanceTooLarge: 'Die Entfernung ist zu groß.',
                },
                workArrangement: {
                    title: 'Standard-Arbeitsmodell',
                    officeBasedTitle: 'Bürobasiert',
                    officeBasedHelp: 'Mitglied pendelt in ein Büro. Gewöhnliche Pendelfahrten sind von der Erstattung ausgeschlossen.',
                    noRegularWorkplaceTitle: 'Remote oder mobil',
                    noRegularWorkplaceHelp: 'Mitglied arbeitet von zu Hause oder reist zwischen verschiedenen Standorten ohne festes Büro, daher gelten die Pendelregeln nicht.',
                    startingPrompt: {
                        title: 'Legen Sie eine typische Arbeitsregelung fest',
                        prompt: 'Wählen Sie die Vereinbarung, die für die meisten aktuellen Mitglieder gilt. Sie können Mitglieder später einzeln oder gesammelt aktualisieren.',
                        officeBasedHelp: 'Die meisten Mitglieder pendeln zu einem Büro. Normale Arbeitswege sind ausgeschlossen.',
                        noRegularWorkplaceHelp: 'Die meisten Mitglieder arbeiten remote, daher gelten Ausschlüsse für den Weg zwischen Wohnung und Arbeitsstätte in der Regel nicht.',
                        confirm: 'Anwenden',
                    },
                },
            },
            distance: 'Entfernung',
            centrallyManage: 'Tarife zentral verwalten, in Meilen oder Kilometern nachverfolgen und eine Standardkategorie festlegen.',
            emptyRates: {title: 'Noch keine Entfernungssätze', subtitle: 'Fügen Sie einen Satz hinzu, um Kilometer mit individuellen Sätzen zu erstatten.'},
            rate: 'Bewerten',
            addRate: 'Satz hinzufügen',
            findRate: 'Kurs finden',
            trackTax: 'Steuern nachverfolgen',
            deleteRates: () => ({
                one: 'Satz löschen',
                other: 'Tarife löschen',
            }),
            enableRates: () => ({
                one: 'Kurs aktivieren',
                other: 'Gebühren aktivieren',
            }),
            disableRates: () => ({
                one: 'Rate deaktivieren',
                other: 'Sätze deaktivieren',
            }),
            enableRate: 'Kurs aktivieren',
            status: 'Status',
            statusActive: 'Aktiv',
            statusFuture: 'Zukünftig',
            statusExpired: 'Abgelaufen',
            statusInactive: 'Inaktiv',
            unit: 'Einheit',
            ukFuelRateTaxError: 'Bitte füge einen Steuersatz von 20 % hinzu, um die Steuer für die britischen Advisory Fuel Rates zu erfassen.',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) =>
                `Bitte füge in ${integrationName} einen Steuersatz von 20 % hinzu, um die Steuer für die britischen Advisory Fuel Rates zu erfassen.`,
            taxFeatureNotEnabledMessage:
                '<muted-text>Steuern müssen im Workspace aktiviert sein, um diese Funktion zu verwenden. Gehe zu <a href="#">Weitere Funktionen</a>, um das zu ändern.</muted-text>',
            deleteDistanceRate: 'Entfernungsrate löschen',
            areYouSureDelete: () => ({
                one: 'Sind Sie sicher, dass Sie diesen Satz löschen möchten?',
                other: 'Möchten Sie diese Tarife wirklich löschen?',
            }),
            errors: {
                rateNameRequired: 'Ratenname ist erforderlich',
                existingRateName: 'Ein Distanzsatz mit diesem Namen existiert bereits',
                nameRequired: 'Name ist erforderlich.',
                startDateMustBeBeforeEndDate: 'Das Startdatum muss vor dem Enddatum liegen',
                amountRequired: 'Betrag ist erforderlich.',
                taxReclaimableRequired: 'Angabe, wofür die Steuer rückforderbar ist, ist erforderlich.',
                taxReclaimableMoreThanRate: (rate: string) => `Die erstattungsfähige Steuer kann nicht höher sein als der Satz (${rate}).`,
            },
            amountPerUnit: (unit: string) => `Betrag pro ${unit}`,
            startDate: 'Startdatum',
            endDate: 'Enddatum',
            autoGeneratedRateTooltip: 'Dieser Satz wurde automatisch erzeugt.',
            taxReclaimableOnAmount: (amount: string) => `Erstattungsfähige Steuer auf ${amount}`,
            automaticRates: 'Automatische Sätze',
            autoUpdateGovernmentRate: 'Regierungssätze automatisch aktualisieren',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) =>
                `Neue Sätze automatisch erstellen, wenn ${countryPhrase} neue Richtlinien veröffentlicht. Bestehende Sätze werden nicht geändert.`,
            governmentRateCountries: {
                US: 'die Vereinigten Staaten',
                CA: 'Kanada',
                GB: 'Großbritannien',
                AU: 'Australien',
                AT: 'Österreich',
                BE: 'Belgien',
                FI: 'Finnland',
                DE: 'Deutschland',
                NL: 'die Niederlande',
                PT: 'Portugal',
                ES: 'Spanien',
                NO: 'Norwegen',
                SE: 'Schweden',
                ZA: 'Südafrika',
            },
            governmentRateCountryGeneric: 'Ihr Land',
            governmentRateSourceCountry: 'Quellland der Entfernungssätze',
            governmentRateCountrySelectionPrompt:
                'Um die Funktion zur automatischen Aktualisierung staatlicher Entfernungssätze weiterhin zu nutzen, bestätigen Sie bitte, welches Land Sie künftig verwenden möchten.',
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `Achtung! Wenn Sie die Währung des Arbeitsbereichs auf ${currency} ändern, werden stattdessen die staatlichen Kilometersätze verwendet, die ${countryPhrase} veröffentlicht. Möchten Sie wirklich fortfahren?`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>Basierend auf der Standardwährung, die unter <a href="#">Arbeitsbereich &gt; Übersicht</a> festgelegt ist</muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>Eingestellt unter <a href="#">Kilometergelder &gt; Einstellungen</a></muted-text-label>',
                whichCountry: 'Für welches Land gilt dieser Satz?',
                otherCountry: 'Anderes Land',
                whatKindOfRate: 'Was für ein Satz?',
                government: 'Regierung',
                custom: 'Benutzerdefiniert',
                matchesAuthority: (authority: string) => `Entspricht ${authority} und wird automatisch aktualisiert, wenn sich dies ändert.`,
                alreadyHasGovernmentRate: 'Dieser Workspace hat bereits einen staatlichen Tarif.',
                governmentRateAuthorities: {
                    US: 'die US-Steuerbehörde',
                    CA: 'die CRA',
                    GB: 'HMRC',
                    AU: 'die ATO',
                    NO: 'der bundesstaatliche Steuersatz',
                    SE: 'Skatteverket',
                    ZA: 'SARS',
                    AT: 'das BMF',
                    BE: 'FPS BOSA',
                    FI: 'Vero',
                    DE: 'das BMF',
                    NL: 'die Belastingdienst',
                    PT: 'das AT',
                    ES: 'die AEAT',
                },
                noGovernmentRateNotes: {
                    FR: 'Die französische Kilometerpauschale variiert je nach steuerlicher Pferdestärke und jährlicher Fahrstrecke, mit einer eigenen Formel für Fahrten über 5.000 km.',
                    IT: 'Die ACI-Sätze in Italien werden nach Marke, Modell und Kraftstoffart nachgeschlagen.',
                    GR: 'Griechenland hat keinen staatlichen Satz für private Arbeitgeber.',
                    BG: 'Bulgarien erstattet Kraftstoff nach der Verbrauchsnorm des Fahrzeugs, nicht nach einem Kilometersatz.',
                    SK: 'Die Slowakei zahlt einen Pauschalbetrag plus Kraftstoff, was nicht zu einem einheitlichen Pro-Kilometer-Satz passt.',
                    CZ: 'Tschechien zahlt einen Pauschalbetrag plus Kraftstoff, was nicht zu einem einzigen Pro‑km-Satz passt.',
                    HU: 'Ungarn zahlt einen Pauschalbetrag plus Kraftstoff zu den monatlichen amtlichen Preisen, was nicht in einen einzigen Pro‑km‑Satz passt.',
                    RO: 'Rumänien erstattet Kraftstoff nach einer Verbrauchsnorm, nicht mit einem Satz pro Kilometer.',
                    SG: 'Für Singapur gibt es keinen staatlichen Satz. Arbeitgeber legen ihre eigenen fest.',
                    HK: 'In Hongkong gibt es keinen staatlichen Satz. Arbeitgeber legen ihre eigenen fest.',
                },
                noGovernmentRateForOtherCountry: 'Für dieses Land gibt es noch keinen staatlichen Satz.',
                noGovernmentRateForCountry: (country: string) => `Es gibt noch keinen amtlichen Tarif für ${country}.`,
                unitPaidIn: (unit: string, currency: string) => `${unit}, bezahlt in ${currency}`,
                governmentRateNotes: {
                    AU: 'Steuerfrei bis zu 5.000 km pro Jahr. Darüber hinaus wird auf den Überschuss PAYG einbehalten',
                    AT: 'Steuerfrei bis zu 30.000 km pro Jahr. Darüber hinaus ist die Pauschale steuerpflichtig',
                    NL: 'Ein Satz gilt für alle Transportarten, einschließlich Fahrrad und Zufußgehen',
                    NO: 'Steuerfrei bis zu 3,50 NOK pro km. Der Rest ist steuerpflichtiges Gehalt',
                },
                governmentRateIndexedQuarterly: (date: string) => `Indexiert jedes Quartal. Dies ist der Satz vom ${date}`,
                governmentRatePerSwedishMil: (amount: string) => `Skatteverket veröffentlicht pro schwedischer Meile (10 km): ${amount} pro Meile für ein Auto`,
                tax: 'Steuer',
                reclaimVATOnFuel: 'Mehrwertsteuer auf Kraftstoff zurückfordern',
                fuelType: 'Kraftstoffart',
                taxOnlyReclaimableOnFuel: 'Steuer ist nur auf Kraftstoff rückforderbar',
                savingTurnsOnTaxes: 'Durch das Speichern werden Steuern für diesen Arbeitsbereich aktiviert und ein Standard-Mehrwertsteuersatz (20 %) hinzugefügt.',
                savingTurnsOffTrackTax: 'Durch das Speichern wird „Steuern verfolgen“ für alle Entfernungssätze in diesem Arbeitsbereich deaktiviert.',
                addTaxRateInIntegration: (integrationName: string) =>
                    `Fügen Sie in ${integrationName} einen Steuersatz von 20 % hinzu, um die Mehrwertsteuer zurückzufordern. Wir verknüpfen ihn automatisch mit diesen Sätzen.`,
                savingTurnsOnTaxesOnly: 'Speichern aktiviert Steuern für diesen Arbeitsbereich.',
                savingAddsUKFuelVATTaxRate: 'Durch das Speichern wird ein Standard-Mehrwertsteuersatz (20 %) hinzugefügt.',
            },
        },
        editor: {
            descriptionInputLabel: 'Beschreibung',
            nameInputLabel: 'Name',
            typeInputLabel: 'Typ',
            initialValueInputLabel: 'Anfangswert',
            nameInputHelpText: 'Dies ist der Name, den du in deinem Arbeitsbereich siehst.',
            nameIsRequiredError: 'Du musst deinem Workspace einen Namen geben',
            currencyInputLabel: 'Standardwährung',
            currencyInputHelpText: 'Alle Ausgaben in diesem Workspace werden in diese Währung umgerechnet.',
            currencyInputDisabledText: (currency: string) => `Die Standardwährung kann nicht geändert werden, da dieser Workspace mit einem ${currency}-Bankkonto verknüpft ist.`,
            save: 'Speichern',
            genericFailureMessage: 'Beim Aktualisieren des Arbeitsbereichs ist ein Fehler aufgetreten. Bitte versuche es erneut.',
            avatarUploadFailureMessage: 'Beim Hochladen des Avatars ist ein Fehler aufgetreten. Bitte versuche es erneut.',
            addressContext: 'Für die Aktivierung von Expensify Travel ist eine Workspace-Adresse erforderlich. Bitte gib eine Adresse ein, die deinem Unternehmen zugeordnet ist.',
            policy: 'Spesenrichtlinie',
            timezoneInputLabel: 'Zeitzone',
            timezoneInputHelpText: 'Ihre Zeitzone wird für das automatische Einreichen von Berichten verwendet',
            timezoneErrorMessage: 'Zeitzone konnte nicht geändert werden. Bitte versuchen Sie es erneut oder kontaktieren Sie den Support.',
            directReimbursementCurrencyTitle: 'Währung bei direkter Erstattung nicht verfügbar',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `Dieser Workspace erstattet Mitgliedern direkt über Expensify, was in ${currency} nicht verfügbar ist. Um ${currency} zu verwenden, gehe zu Workflows und schalte Zahlungen aus und wieder ein, damit Zahlungen außerhalb von Expensify erfolgen.`,
            goToWorkflows: 'Zu Workflows',
        },
        officeLocations: {
            title: 'Bürostandorte',
            subtitle: 'Fügen Sie Bürostandorte hinzu, die Sie Mitgliedern für Dinge wie die Entfernungserfassung zuweisen können.',
            addOfficeLocation: 'Bürostandort hinzufügen',
            editOfficeLocation: 'Standort des Büros bearbeiten',
            locationName: 'Standortname',
            locationNameHint: 'Wählen Sie einen Standort-Spitznamen, wenn Sie mehrere Bürostandorte hinzufügen',
            defaultName: ({officeNumber}: {officeNumber: number}) => `Bürostandort ${officeNumber}`,
            setAsPrimary: 'Als primär festlegen',
            primary: 'Primär',
            deleteOfficeLocation: 'Bürostandort löschen?',
            deleteOfficeLocationConfirmation: 'Möchten Sie diesen Bürostandort wirklich löschen? Mitglieder werden dem Hauptbüro neu zugewiesen.',
            existingOfficeLocationError: 'Ein Bürostandort mit diesem Namen existiert bereits',
            setCompanyAddressAsPrimaryConfirmation: 'Unternehmensadresse als Hauptbüro festlegen?',
        },
        bankAccount: {
            continueWithSetup: 'Einrichtung fortsetzen',
            youAreAlmostDone:
                'Sie sind fast fertig mit der Einrichtung Ihres Bankkontos. Damit können Sie Firmenkarten ausgeben, Ausgaben erstatten, Rechnungen einsammeln und Zahlungen tätigen.',
            streamlinePayments: 'Zahlungen optimieren',
            connectBankAccountNote: 'Hinweis: Private Bankkonten können nicht für Zahlungen in Arbeitsbereichen verwendet werden.',
            oneMoreThing: 'Noch etwas!',
            allSet: 'Alles erledigt!',
            accountDescriptionWithCards: 'Dieses Bankkonto wird verwendet, um Firmenkarten auszugeben, Ausgaben zu erstatten, Rechnungen einzuziehen und Zahlungen zu leisten.',
            letsFinishInChat: 'Lass uns den Chat hier beenden!',
            finishInChat: 'Im Chat abschließen',
            almostDone: 'Fast geschafft!',
            disconnectBankAccount: 'Bankkonto trennen',
            startOver: 'Neu beginnen',
            updateDetails: 'Details aktualisieren',
            yesDisconnectMyBankAccount: 'Ja, mein Bankkonto trennen',
            yesStartOver: 'Ja, neu starten',
            disconnectYourBankAccount: (bankName: string) =>
                `Trenne dein <strong>${bankName}</strong>-Bankkonto. Alle ausstehenden Transaktionen für dieses Konto werden trotzdem abgeschlossen.`,
            clearProgress: 'Wenn du neu beginnst, wird dein bisheriger Fortschritt gelöscht.',
            areYouSure: 'Bist du sicher?',
            workspaceCurrency: 'Workspace-Währung',
            updateCurrencyPrompt:
                'Es sieht so aus, als wäre deine Arbeitsumgebung derzeit auf eine andere Währung als USD eingestellt. Bitte klicke auf die Schaltfläche unten, um deine Währung jetzt auf USD zu aktualisieren.',
            updateToUSD: 'Auf USD aktualisieren',
            updateWorkspaceCurrency: 'Arbeitsbereichswährung aktualisieren',
            workspaceCurrencyNotSupported: 'Workspace-Währung wird nicht unterstützt',
            notAllowedToAddBankAccount:
                'Dein Arbeitsbereich ist auf eine nicht unterstützte Währung eingestellt. Wende dich an einen Arbeitsbereichsadministrator, der berechtigt ist, sie zu ändern.',
            yourWorkspace: `Dein Arbeitsbereich ist auf eine nicht unterstützte Währung eingestellt. Sieh dir die <a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">Liste der unterstützten Währungen</a> an.`,
            chooseAnExisting: 'Wähle ein bestehendes Bankkonto zum Bezahlen von Ausgaben oder füge ein neues hinzu.',
            changeBankAccount: 'Bankkonto ändern',
            updateCurrencyForExpensifyCardTitle: 'Expensify Karte bestellen',
            euUkUpdateCurrencyForExpensifyCard:
                'Die Expensify Karte kann in USD, GBP und EUR ausgestellt werden. Bitte aktualisieren Sie diesen Workspace auf eine unterstützte Währung oder verwenden Sie einen anderen Workspace.',
        },
        changeOwner: {
            changeOwnerPageTitle: 'Besitz übertragen',
            addPaymentCardTitle: 'Gib deine Zahlungskarte ein, um die Inhaberschaft zu übertragen',
            addPaymentCardButtonText: 'Bedingungen akzeptieren & Zahlungskarte hinzufügen',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>Lies und akzeptiere die <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Nutzungsbedingungen</a> und die <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Datenschutz</a>-richtlinie, um deine Karte hinzuzufügen.</muted-text-micro>`,
            addPaymentCardPciCompliant: 'PCI-DSS-konform',
            addPaymentCardBankLevelEncrypt: 'Bankenübliche Verschlüsselung',
            addPaymentCardRedundant: 'Redundante Infrastruktur',
            addPaymentCardLearnMore: `<muted-text>Erfahre mehr über unsere <a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">Sicherheit</a>.</muted-text>`,
            amountOwedTitle: 'Offener Saldo',
            amountOwedButtonText: 'OK',
            amountOwedText: 'Dieses Konto hat einen offenen Saldo aus einem vorherigen Monat.\n\nMöchtest du den Saldo ausgleichen und die Abrechnung für diesen Workspace übernehmen?',
            ownerOwesAmountTitle: 'Offener Saldo',
            ownerOwesAmountButtonText: 'Guthaben übertragen',
            ownerOwesAmountText: (email: string, amount: string) => `Das Konto, dem dieser Workspace gehört (${email}), hat einen ausstehenden Saldo aus einem vorherigen Monat.

Möchtest du diesen Betrag (${amount}) übernehmen, um die Abrechnung für diesen Workspace zu übernehmen? Deine Zahlungskarte wird sofort belastet.`,
            subscriptionTitle: 'Jahresabonnement übernehmen',
            subscriptionButtonText: 'Abonnement übertragen',
            subscriptionText: (usersCount: number, finalCount: number) =>
                `Wenn Sie diesen Workspace übernehmen, wird dessen Jahresabonnement mit Ihrem aktuellen Abonnement zusammengeführt. Dadurch erhöht sich Ihre Abonnementgröße um ${usersCount} Mitglieder und Ihre neue Abonnementgröße beträgt ${finalCount}. Möchten Sie fortfahren?`,
            duplicateSubscriptionTitle: 'Warnung vor doppeltem Abonnement',
            duplicateSubscriptionButtonText: 'Weiter',
            duplicateSubscriptionText: (
                email: string,
                workspaceName: string,
            ) => `Es sieht so aus, als ob du die Abrechnung für die Arbeitsbereiche von ${email} übernehmen möchtest. Dafür musst du jedoch zunächst in allen ihren Arbeitsbereichen Admin sein.

Klicke auf „Weiter“, wenn du nur die Abrechnung für den Arbeitsbereich ${workspaceName} übernehmen möchtest.

Wenn du die Abrechnung für das gesamte Abonnement übernehmen willst, bitte sie zuerst, dich in allen ihren Arbeitsbereichen als Admin hinzuzufügen, bevor du die Abrechnung übernimmst.`,
            hasFailedSettlementsTitle: 'Eigentumsübertragung nicht möglich',
            hasFailedSettlementsButtonText: 'Verstanden',
            hasFailedSettlementsText: (email: string) =>
                `Sie können die Abrechnung nicht übernehmen, weil ${email} eine überfällige Expensify Karte-Abrechnung hat. Bitte bitten Sie diese Person, sich an concierge@expensify.com zu wenden, um das Problem zu lösen. Danach können Sie die Abrechnung für diesen Arbeitsbereich übernehmen.`,
            failedToClearBalanceTitle: 'Kontostand konnte nicht ausgeglichen werden',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: 'Wir konnten den Saldo nicht ausgleichen. Bitte versuche es später noch einmal.',
            successTitle: 'Juhu! Alles fertig.',
            successDescription: 'Sie sind jetzt der/die Besitzer:in dieses Arbeitsbereichs.',
            errorTitle: 'Ups! Nicht so schnell ...',
            errorDescription: `<muted-text><centered-text>Beim Übertragen der Inhaberschaft für diesen Workspace ist ein Problem aufgetreten. Versuche es erneut oder <concierge-link>wende dich für Hilfe an Concierge</concierge-link>.</centered-text></muted-text>`,
            takeOverAllWorkspacesTitle: 'Arbeitsbereiche übernehmen',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} besitzt 1 Arbeitsbereich, in dem Sie Administrator sind. Möchten Sie ihn übernehmen?`,
                other: (count: number) => `${ownerName} besitzt ${count} Arbeitsbereiche, in denen Sie Administrator sind. Möchten Sie alle übernehmen oder nur diesen einen?`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: 'Ja, übernehmen',
                other: (count: number) => `Ja, alle ${count}`,
            }),
            takeOverThisWorkspaceButtonText: 'Nein, nur diesen',
            successAllWorkspacesDescription: () => ({
                one: 'Sie werden in wenigen Minuten Eigentümer dieses Arbeitsbereichs sein.',
                other: (count: number) => `Sie werden in wenigen Minuten Eigentümer aller ${count} Arbeitsbereiche sein.`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `Wenn Sie alle übernehmen, wird das Jahresabonnement des Eigentümers mit Ihrem zusammengeführt. Dadurch erhöht sich Ihre Abonnementgröße um 1 Mitglied, sodass Ihre neue Abonnementgröße ${finalCount} beträgt.`,
                other: (count: number) =>
                    `Wenn Sie alle übernehmen, wird das Jahresabonnement des Eigentümers mit Ihrem zusammengeführt. Dadurch erhöht sich Ihre Abonnementgröße um ${count} Mitglieder, sodass Ihre neue Abonnementgröße ${finalCount} beträgt.`,
            }),
        },
        exportAgainModal: {
            title: 'Vorsicht!',
            description: ({
                reportName,
                connectionName,
                connectionNameFriendly,
            }) => `Die folgenden Berichte wurden bereits nach ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} exportiert. Sind Sie sicher, dass Sie sie erneut exportieren möchten?

${reportName}`,
            confirmText: 'Ja, erneut exportieren',
            cancelText: 'Abbrechen',
        },
        exportDifferentCompaniesModal: {
            title: 'Vorsicht!',
            description: (connectionName: ConnectionName, connectionNameFriendly?: string) =>
                `Die ausgewählten Berichte sind mit verschiedenen ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}-Unternehmen verbunden, daher können sie nicht gemeinsam exportiert werden. Wählen Sie Berichte aus, die mit demselben Unternehmen verbunden sind, und versuchen Sie es erneut.`,
            confirmText: 'Verstanden',
        },
        exportPartialModal: {
            title: (exportableCount: number, selectedCount: number, integration: ConnectionName, connectionNameFriendly?: string) =>
                `${exportableCount}/${selectedCount} Berichte nach ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} exportieren?`,
            description: (integration: ConnectionName, hasReportsOnOtherIntegrations: boolean, hasIneligibleReports: boolean, connectionNameFriendly?: string) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`Es werden nur Berichte exportiert, die mit ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} verknüpft sind.`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`Es werden nur Berichte exportiert, die für den Export berechtigt sind.`);
                }
                return `${reasons.join('\n\n')}\n\nDie folgenden Berichte werden exportiert:`;
            },
            confirmText: () => ({
                one: `1 Bericht exportieren`,
                other: (count: number) => `${count} Berichte exportieren`,
            }),
            cancelText: 'Abbrechen',
        },
        upgrade: {
            reportFields: {
                title: 'Berichtsfelder',
                description: `Berichtsfelder ermöglichen es Ihnen, Details auf Kopfzeilenebene anzugeben, die sich von Tags unterscheiden, die sich auf Ausgaben in einzelnen Positionen beziehen. Diese Details können spezifische Projektnamen, Informationen zu Geschäftsreisen, Standorte und mehr umfassen.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Berichtsfelder sind nur im Control-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            invoiceFields: {
                title: 'Rechnungsfelder',
                description: `Mit Rechnungsfeldern kannst du zusätzliche Details auf Rechnungsebene in Rechnungen aufnehmen.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Rechnungsfelder sind nur im Control-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `Profitiere von automatischer Synchronisierung und reduziere manuelle Eingaben mit der Expensify + NetSuite-Integration. Gewinne detaillierte Finanzanalysen in Echtzeit mit nativer und benutzerdefinierter Segmentunterstützung, einschließlich Projekt- und Kundenzuordnung.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere NetSuite-Integration ist nur im Control-Tarif verfügbar, beginnend ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `Profitieren Sie von automatischer Synchronisierung und reduzieren Sie manuelle Eingaben mit der Expensify + Sage Intacct-Integration. Erhalten Sie detaillierte Finanzanalysen in Echtzeit mit benutzerdefinierten Dimensionen sowie einer Spesencodierung nach Abteilung, Kategorie, Standort, Kunde und Projekt (Auftrag).`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere Integration mit Sage Intacct ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `Profitiere von automatischer Synchronisierung und reduziere manuelle Eingaben mit der Integration Expensify + QuickBooks Desktop. Erziele maximale Effizienz mit einer Echtzeit-Zwei-Wege-Verbindung und der Spesenkodierung nach Klasse, Artikel, Kunde und Projekt.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere QuickBooks Desktop-Integration ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `Verbinde Intuit Enterprise Suite mit Expensify, um deine Buchhaltungsdaten automatisch zu synchronisieren und manuelle Eingaben zu reduzieren.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Unsere Intuit Enterprise Suite-Integration ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `Profitiere von automatisierter Synchronisierung und reduziere manuelle Eingaben mit der Expensify + Certinia-Integration. Richte Spesenkodierungsdimensionen und die Steuersynchronisierung auf deine Certinia-Einrichtung aus, um eine klarere finanzielle Übersicht zu erhalten.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere Certinia-Integration ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `Profitiere von automatisierter Synchronisierung und reduziere manuelle Eingaben mit der Expensify + Rillet-Integration. Richte Spesenkodierungsdimensionen und die Steuersynchronisierung auf deine Rillet-Einrichtung aus, um eine klarere finanzielle Übersicht zu erhalten.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere Rillet-Integration ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `Profitiere von automatisierter Synchronisierung und reduziere manuelle Eingaben mit der Expensify + DualEntry-Integration. Richte Spesenkodierungsdimensionen und die Steuersynchronisierung auf deine DualEntry-Einrichtung aus, um eine klarere finanzielle Übersicht zu erhalten.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere DualEntry-Integration ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `Profitiere von automatisierter Synchronisierung und reduziere manuelle Eingaben mit der Expensify + Campfire-Integration. Richte Spesenkodierungsdimensionen und die Steuersynchronisierung auf deine Campfire-Einrichtung aus, um eine klarere finanzielle Übersicht zu erhalten.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere Campfire-Integration ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `Profitiere von automatisierter Synchronisierung und reduziere manuelle Eingaben mit der Expensify + Digits-Integration. Richte Spesenkodierungsdimensionen auf deine Digits-Einrichtung aus, um eine klarere finanzielle Übersicht zu erhalten.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere Digits-Integration ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `Profitiere von automatisierter Synchronisierung und reduziere manuelle Eingaben mit der Expensify + Dynamics 365 Business Central-Integration. Richte Spesenkodierungsdimensionen und die Steuersynchronisierung auf deine Dynamics 365 Business Central-Einrichtung aus, um eine klarere finanzielle Übersicht zu erhalten.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unsere Dynamics 365 Business Central-Integration ist nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: 'Erweiterte Genehmigungen',
                description: `Wenn du weitere Genehmigungsstufen hinzufügen möchtest – oder einfach sicherstellen willst, dass die höchsten Ausgaben noch einmal geprüft werden – bist du bei uns richtig. Erweiterte Genehmigungen helfen dir, auf jeder Ebene die passenden Kontrollen einzurichten, damit du die Ausgaben deines Teams im Griff behältst.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Erweiterte Genehmigungen sind nur im Control-Tarif verfügbar, der bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`} beginnt</muted-text>`,
            },
            categories: {
                title: 'Kategorien',
                description: 'Kategorien ermöglichen es dir, Ausgaben nachzuverfolgen und zu organisieren. Verwende unsere Standardkategorien oder füge deine eigenen hinzu.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Kategorien sind im Collect-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            glCodes: {
                title: 'Sachkonten-Codes',
                description: `Füge deinen Kategorien und Tags Sachkonten-Codes hinzu, um Ausgaben einfach in deine Buchhaltungs- und Lohnabrechnungssysteme zu exportieren.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Sachkonten sind nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: 'Hauptbuch- und Lohnabrechnungscodes',
                description: `Fügen Sie Ihren Kategorien Hauptbuch- und Lohnabrechnungscodes hinzu, um Ausgaben einfach in Ihre Buchhaltungs- und Gehaltssysteme zu exportieren.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Hauptbuch- und Lohnabrechnungscodes sind nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            taxCodes: {
                title: 'Steuerschlüssel',
                description: `Fügen Sie Ihren Steuern Steuerschlüssel hinzu, um Ausgaben einfach in Ihre Buchhaltungs- und Lohnabrechnungssysteme zu exportieren.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Steuercodes sind nur im Control-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            companyCards: {
                title: 'Unbegrenzte Firmenkarten',
                description: `Müssen Sie weitere Kartenfeeds hinzufügen? Schalten Sie unbegrenzt viele Firmenkarten frei, um Transaktionen von allen großen Kartenausstellern zu synchronisieren.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Dies ist nur im Tarif Control verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            rules: {
                title: 'Regeln',
                description: `Regeln laufen im Hintergrund und halten Ihre Ausgaben unter Kontrolle, damit Sie sich nicht um Kleinigkeiten kümmern müssen.

Fordern Sie Spesendetails wie Belege und Beschreibungen an, legen Sie Limits und Standardwerte fest und automatisieren Sie Genehmigungen und Zahlungen – alles an einem Ort.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Regeln sind nur im Control-Tarif verfügbar, beginnend ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unbegrenzter Zugriff auf Regeln ist nur im Control-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            perDiem: {
                title: 'Tagegeld',
                description:
                    'Per Diem ist eine hervorragende Möglichkeit, Ihre täglichen Kosten bei Geschäftsreisen Ihrer Mitarbeitenden konform und planbar zu halten. Nutzen Sie Funktionen wie individuelle Sätze, Standardkategorien und detailliertere Angaben wie Zielorte und Untersätze.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Tagesspesen sind nur im Control-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            travel: {
                title: 'Reisen',
                description:
                    'Expensify Travel ist eine neue Plattform für die Buchung und Verwaltung von Geschäftsreisen, mit der Mitglieder Unterkünfte, Flüge, Transportmittel und mehr buchen können.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Reisen ist im Collect-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            reports: {
                title: 'Berichte',
                description: 'Berichte ermöglichen es dir, Ausgaben zur einfacheren Nachverfolgung und Organisation zu gruppieren.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Berichte sind im Collect-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            multiLevelTags: {
                title: 'Mehrstufige Tags',
                description:
                    'Mehrstufige Tags helfen Ihnen, Ausgaben präziser zu verfolgen. Weisen Sie jeder Position mehrere Tags zu – etwa Abteilung, Kunde oder Kostenstelle –, um den vollständigen Kontext jeder Ausgabe zu erfassen. So werden detailliertere Berichte, Genehmigungs-Workflows und Buchhaltungs-Exporte ermöglicht.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Mehrstufige Tags sind nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            distanceRates: {
                title: 'Kilometersätze',
                description: 'Erstelle und verwalte deine eigenen Sätze, verfolge Entfernungen in Meilen oder Kilometern und lege Standardkategorien für Fahrtkosten fest.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Entfernungsraten sind im Collect-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: 'Mehrere Genehmigungsstufen',
                description:
                    'Mehrere Genehmigungsstufen sind ein Workflow-Tool für Unternehmen, die mehr als eine Person benötigen, um einen Bericht zu genehmigen, bevor er erstattet werden kann.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Mehrere Genehmigungsebenen sind nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            pricing: {
                perActiveMember: 'pro aktivem Mitglied und Monat.',
                perMember: 'pro Mitglied und Monat.',
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">Erfahren Sie mehr</a> über unsere Pläne und Preise.</muted-text>`,
            upgradeToUnlock: 'Diese Funktion freischalten',
            completed: {
                headline: `Du hast deinen Arbeitsbereich aktualisiert!`,
                successMessage: (policyName: string, planName: string, subscriptionLink: string) =>
                    `<centered-text>Du hast ${policyName} erfolgreich auf den ${planName}-Tarif hochgestuft! <a href="${subscriptionLink}">Abonnement ansehen</a> für mehr Details.</centered-text>`,
                categorizeMessage: `Du hast erfolgreich auf den Collect‑Tarif upgegradet. Jetzt kannst du deine Ausgaben kategorisieren!`,
                travelMessage: `Du hast erfolgreich auf den Collect‑Tarif upgegradet. Jetzt kannst du mit dem Buchen und Verwalten von Reisen beginnen!`,
                distanceRateMessage: `Du hast erfolgreich auf den Collect-Tarif upgegradet. Jetzt kannst du den Kilometersatz ändern!`,
                gotIt: 'Verstanden, danke',
                createdWorkspace: `Du hast einen Arbeitsbereich erstellt!`,
            },
            commonFeatures: {
                title: 'Upgrade auf den Control-Tarif',
                collect: {
                    title: 'Upgrade auf den Collect-Tarif',
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Der Collect-Tarif beginnt bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}. <a href="${learnMoreMethodsRoute}">Erfahre mehr</a> über unsere Tarife und Preise.</muted-text>`,
                    note: 'Schalte wichtige Funktionen für dein Unternehmen frei, darunter:',
                },
                note: 'Schalte unsere leistungsstärksten Funktionen frei, darunter:',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Der Control-Tarif beginnt bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}. <a href="${learnMoreMethodsRoute}">Erfahre mehr</a> über unsere Tarife und Preise.</muted-text>`,
                    benefit1: 'Erweiterte Buchhaltungsverbindungen (NetSuite, Sage Intacct und mehr)',
                    benefit2: 'Intelligente Ausgabenregeln',
                    benefit3: 'Genehmigungs-Workflows mit mehreren Ebenen',
                    benefit4: 'Erweiterte Sicherheitskontrollen',
                    toUpgrade: 'Zum Upgrade klicken Sie',
                    selectWorkspace: 'wähle einen Workspace aus und ändere den Plantyp in',
                },
                upgradeWorkspaceWarning: `Arbeitsbereich kann nicht aktualisiert werden`,
                createWorkspaceWarning: `Arbeitsbereich kann nicht erstellt werden`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt:
                    'Ihr Unternehmen hat das Erstellen von Arbeitsbereichen eingeschränkt. Bitte wenden Sie sich an eine*n Admin, um Hilfe zu erhalten.',
            },
            hr: {
                title: 'HR-Integrationen',
                description:
                    'Verbinden Sie Ihren HR-Anbieter, um Mitarbeitende automatisch zu synchronisieren und Genehmigungsworkflows zu verwalten. Halten Sie Ihr Teamverzeichnis und Ihre Berichtsstruktur ohne manuellen Aufwand auf dem neuesten Stand.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>HR-Integrationen sind nur im Control-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            approvalSubmit: {
                title: 'Genehmigungen',
                description: 'Konfigurieren Sie zentral, an wen alle Mitglieder einreichen, indem Sie Genehmigungen aktivieren.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Genehmigungen sind in den Collect- und Control-Tarifen verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: 'Berichte genehmigen',
                description:
                    'Prüfen, genehmigen und Ausgaben an einem Ort im Blick behalten. Genehmigungs-Workflows helfen Ihnen, Kosten zu kontrollieren, Unternehmensrichtlinien durchzusetzen und Ihre Mitarbeitenden schneller zu erstatten.',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>Genehmigungs-Workflows sind nur im Collect-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> pro aktivem Mitglied und Monat.</muted-text>`,
            },
            companyCardSubmit: {
                title: 'Firmenkarten',
                description: `Bringe deine eigene Firmenkarte zu Expensify, um automatische Importe, automatische Kategorisierung, anpassbare Regeln und integrierte Abstimmung zu erhalten.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Der Import von Firmenkreditkarten ist in den Collect- und Control-Tarifen verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Expensify Travel',
                description: 'Buche weltweit vergünstigte Flüge, Hotels, Autos und Züge direkt in Expensify – mit Duty-of-Care-Berichten und integrierter Spesenverwaltung.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Expensify Travel ist in den Collect- und Control-Tarifen verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            roles: {
                title: 'Rollen',
                description: 'Weise verschiedenen Mitgliedern unterschiedliche Rollen zu, um Sichtbarkeit und Kontrolle bei Bedarf zu erhöhen oder zu verringern.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Rollen sind in den Collect- und Control-Tarifen verfügbar, beginnend ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            payments: {
                title: 'Zahlungen',
                description: 'Erstatte Mitarbeitenden direkt von deinem Geschäftskonto.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Zahlungen sind in den Collect- und Control-Tarifen verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            accounting: {
                title: 'Buchhaltung',
                description:
                    'Synchronisiere Kategorien, Tags, Steuersätze und mehr aus deinem Buchhaltungssystem mit Expensify und exportiere Spesenberichte sowie Kartentransaktionen – ganz ohne Tippen (oder Tippfehler)!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Buchhaltung ist in den Tarifen Collect und Control verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Expensify Card',
                description:
                    'Gib Firmenkarten (einschließlich virtueller Karten) direkt von deinem eigenen Bankkonto aus, um in Echtzeit die Ausgaben zu kontrollieren – mit einer untrennbaren Verbindung und bis zu 2 % Cashback!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Die Expensify Card ist in den Collect- und Control-Tarifen verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
                upgradeButton: 'Upgrade durchführen und aktivieren',
            },
            invoicing: {
                title: 'Rechnungsstellung',
                description:
                    'Erstelle, versende und verfolge professionelle Rechnungen – alles in Expensify. Erhalte dein Geld schneller mit integrierten Zahlungen und vollständiger Transparenz in Echtzeit.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Die Rechnungsstellung ist in den Collect- und Control-Tarifen verfügbar, beginnend ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            controlPolicyRoles: {
                title: 'Rollen für Richtliniensteuerung',
                description: 'Gewähren Sie Mitgliedern gezielten Zugriff, indem Sie Rollen wie Prüfer oder Kartenadministrator zuweisen.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Spezialisierte Arbeitsbereichsrollen sind nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            unlockFeatures: 'Schalten Sie diese Funktionen frei!',
            publicReceiptVisibility: {
                title: 'Öffentliche Belegsichtbarkeit',
                description:
                    'Wenn Sie Ihre Beleglinks für alle zugänglich machen möchten, zum Beispiel für einen Kunden oder eine externe Buchhalterin bzw. einen externen Buchhalter, ist diese Funktion genau das Richtige für Sie.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Die öffentliche Belegsichtbarkeit ist nur im Control-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: 'Regierungssätze automatisch aktualisieren',
                description:
                    'Wenn Sie möchten, dass Expensify Ihre Kilometerpauschalen automatisch aktualisiert, sobald Ihre Regierung neue Richtlinien veröffentlicht, ist diese Funktion genau das Richtige für Sie.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Automatisch aktualisierte amtliche Sätze sind nur im Control-Tarif verfügbar, ab <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied pro Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: 'Mehrere Genehmigungsebenen',
                description:
                    'Mehrere Genehmigungsstufen sind ein Workflow-Tool für Unternehmen, die mehr als eine Person benötigen, um einen Bericht zu genehmigen, bevor er erstattet werden kann.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Mehrere Genehmigungsebenen sind nur im Control-Tarif verfügbar, beginnend bei <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `pro Mitglied und Monat.` : `pro aktivem Mitglied und Monat.`}</muted-text>`,
            },
        },
        downgrade: {
            commonFeatures: {
                title: 'Herabstufen auf Collect',
                note: 'Sie verlieren den Zugriff auf die folgenden Funktionen',
                benefits: {
                    confirm: 'Sie müssen den „Plantyp“ jedes Arbeitsbereichs auf „Collect“ ändern, um den Collect-Tarif zu sichern.',
                    benefit1: 'NetSuite, Sage Intacct, QuickBooks Desktop, Oracle, Microsoft Dynamics, Certinia',
                    benefit2: 'Gusto, TriNet, Workday',
                    benefit3: 'SSO/SAML',
                    benefit4: 'Intelligente Spesenregeln, Tagegelder, Genehmigungen mit mehreren Ebenen, benutzerdefinierte Berichte und Budgetierung',
                    headsUp: 'Achtung!',
                    multiWorkspaceNote:
                        'Sie müssen alle Ihre Workspaces herabstufen, bevor Ihre erste monatliche Zahlung fällig ist, um ein Abonnement zum Collect-Tarif zu beginnen. Klicken Sie',
                    selectStep: '> Wähle jeden Workspace aus > ändere den Plantyp in',
                    benefit1Label: 'ERP-Integrationen',
                    benefit2Label: 'HR-Integrationen',
                    benefit3Label: 'Sicherheit',
                    benefit4Label: 'Erweitert',
                    important: 'WICHTIG:',
                },
                noteAndMore: 'und mehr:',
            },
            completed: {
                headline: 'Dein Workspace wurde herabgestuft',
                description: 'Sie haben andere Workspaces im Control-Tarif. Um zum Collect-Tarif abgerechnet zu werden, müssen Sie alle Workspaces herabstufen.',
                gotIt: 'Verstanden, danke',
            },
        },
        payAndDowngrade: {
            title: 'Bezahlen & Downgrade',
            headline: 'Ihre letzte Zahlung',
            description1: (formattedAmount: string) => `Ihre letzte Rechnung für dieses Abonnement beträgt <strong>${formattedAmount}</strong>`,
            description2: (date: string) => `Sieh dir unten deine Aufschlüsselung für den ${date} an:`,
            subscription:
                'Achtung! Diese Aktion beendet dein Expensify-Abonnement, löscht diesen Workspace und entfernt alle Workspace-Mitglieder. Wenn du diesen Workspace behalten und nur dich selbst entfernen möchtest, lass zuerst eine andere Admin-Person die Abrechnung übernehmen.',
            genericFailureMessage: 'Beim Bezahlen deiner Rechnung ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        },
        restrictedAction: {
            restricted: 'Eingeschränkt',
            actionsAreCurrentlyRestricted: (workspaceName: string) => `Aktionen im Workspace ${workspaceName} sind derzeit eingeschränkt`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName: string) =>
                `Der/die Workspace-Inhaber:in ${workspaceOwnerName} muss die hinterlegte Zahlungskarte hinzufügen oder aktualisieren, um neue Workspace-Aktivitäten freizuschalten.`,
            youWillNeedToAddOrUpdatePaymentCard: 'Du musst die hinterlegte Zahlungskarte hinzufügen oder aktualisieren, um neue Aktivitäten im Workspace freizuschalten.',
            addPaymentCardToUnlock: 'Füge eine Zahlungskarte hinzu, um das freizuschalten!',
            addPaymentCardToContinueUsingWorkspace: 'Füge eine Zahlungsmethode hinzu, um diesen Workspace weiterhin zu verwenden',
            pleaseReachOutToYourWorkspaceAdmin: 'Bitte wende dich bei Fragen an deine Workspace-Admin.',
            chatWithYourAdmin: 'Mit Ihrer Adminperson chatten',
            chatInAdmins: 'Chat in #admins',
            addPaymentCard: 'Zahlungskarte hinzufügen',
            goToSubscription: 'Zu Abo wechseln',
        },
        rules: {
            individualExpenseRules: {
                title: 'Ausgaben',
                subtitle: (categoriesPageLink: string, tagsPageLink: string) =>
                    `<muted-text>Legen Sie Ausgabenkontrollen und Standardwerte für einzelne Ausgaben fest. Sie können auch Regeln für <a href="${categoriesPageLink}">Kategorien</a> und <a href="${tagsPageLink}">Tags</a> erstellen.</muted-text>`,
                receiptRequiredAmount: 'Belegpflichtiger Betrag',
                receiptRequiredAmountDescription: 'Belege verlangen, wenn die Ausgaben diesen Betrag überschreiten, außer wenn dies durch eine Kategorienregel außer Kraft gesetzt wird.',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `Der Betrag darf den für den detaillierten Beleg erforderlichen Betrag (${amount}) nicht überschreiten`,
                itemizedReceiptRequiredAmount: 'Erforderlicher Betrag für detaillierte Quittung',
                itemizedReceiptRequiredAmountDescription: 'Postenweise Belege verlangen, wenn die Ausgaben diesen Betrag überschreiten, es sei denn, eine Kategorienregel hebt dies auf.',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `Der Betrag darf nicht niedriger sein als der für reguläre Belege erforderliche Betrag (${amount})`,
                maxExpenseAmount: 'Maximaler Spesenbetrag',
                maxExpenseAmountDescription: 'Kennzeichne Ausgaben, die diesen Betrag überschreiten, es sei denn, sie werden von einer Kategorienregel außer Kraft gesetzt.',
                maxAge: 'Maximalalter',
                maxExpenseAge: 'Maximales Spesenalter',
                maxExpenseAgeDescription: 'Ausgaben markieren, die älter als eine bestimmte Anzahl von Tagen sind.',
                maxExpenseAgeDays: () => ({
                    one: '1 Tag',
                    other: (count: number) => `${count} Tage`,
                }),
                cashExpenseDefault: 'Standard für Barausgaben',
                cashExpenseDefaultDescription:
                    'Wähle, wie Barausgaben erstellt werden sollen. Eine Ausgabe gilt als Barausgabe, wenn sie keine importierte Firmenkartentransaktion ist. Dazu gehören manuell erstellte Ausgaben, Belege, Tagegelder, Entfernungs- und Zeitausgaben.',
                reimbursableDefault: 'Erstattungsfähig',
                reimbursableDefaultDescription: 'Auslagen werden meist an Mitarbeitende zurückgezahlt',
                nonReimbursableDefault: 'Nicht erstattungsfähig',
                nonReimbursableDefaultDescription: 'Spesen werden gelegentlich an Mitarbeitende zurückerstattet',
                alwaysReimbursable: 'Immer erstattungsfähig',
                alwaysReimbursableDescription: 'Spesen werden immer an Mitarbeitende zurückgezahlt',
                alwaysNonReimbursable: 'Immer nicht erstattungsfähig',
                alwaysNonReimbursableDescription: 'Auslagen werden Mitarbeitenden nie erstattet',
                billableDefaultDescription: 'Wähle, ob Bar- und Kreditkartenausgaben standardmäßig verrechenbar sein sollen.',
                billable: 'Abrechenbar',
                billableDescription: 'Spesen werden meist an Kund:innen weiterberechnet',
                nonBillable: 'Nicht abrechenbar',
                nonBillableDescription: 'Spesen werden gelegentlich an Kund:innen weiterberechnet',
                eReceipts: 'eBelege',
                eReceiptsHint: `eBelege werden automatisch erstellt [für die meisten Kreditkartentransaktionen in USD](${CONST.DEEP_DIVE_ERECEIPTS}).`,
                attendeeTracking: 'Teilnehmernachverfolgung',
                attendeeTrackingHint: 'Verfolge die Pro-Kopf-Kosten für jede Ausgabe.',
                prohibitedDefaultDescription: 'Markieren Sie Belege mit diesen Positionen zur manuellen Überprüfung.',
                prohibitedExpenses: 'Verbotene Ausgaben',
                alcohol: 'Alkohol',
                hotelIncidentals: 'Nebenkosten im Hotel',
                gambling: 'Glücksspiel',
                tobacco: 'Tabak',
                adultEntertainment: 'Erwachsenenunterhaltung',
                giftCard: 'Geschenkkartenkäufe',
                handwrittenReceipt: 'Handschriftliche Belege',
                requireCompanyCard: 'Firmenkarten für alle Käufe vorschreiben',
                requireCompanyCardDescription: 'Kennzeichne alle Barausgaben, einschließlich Kilometer- und Tagegeldspesen.',
                requireCompanyCardDisabledTooltip: 'Aktiviere Firmenkarten (unter Weitere Funktionen), um dies freizuschalten.',
                publicReceiptVisibility: 'Öffentliche Belegsichtbarkeit',
                publicReceiptVisibilityHintEnabled: 'Belege sind für alle sichtbar, die über die URL verfügen. Der Zugriff auf den Bericht mit dem Beleg ist nicht erforderlich.',
                publicReceiptVisibilityHintDisabled: 'Belege können nur von Expensify-Mitgliedern eingesehen werden, die Zugriff auf den Bericht haben, der den Beleg enthält.',
                enableTagsToUnlockTitle: 'Tags aktivieren?',
                enableTagsToUnlockPrompt: 'Aktivieren Sie Tags (unter Weitere Funktionen), um dies freizuschalten.',
                enableCategoriesToUnlockTitle: 'Kategorien aktivieren?',
                enableCategoriesToUnlockPrompt: 'Aktivieren Sie Kategorien (unter Weitere Funktionen), um dies freizuschalten.',
                enableCategoriesAndRequirePrompt: 'Sind Sie sicher, dass Sie Kategorien aktivieren und für alle Ausgaben verpflichtend machen möchten?',
                enableTagsPrompt: 'Möchten Sie Tags wirklich aktivieren? Sie können sie für alle Ausgaben erforderlich machen, sobald Sie mindestens einen Tag haben.',
                noTagsToRequirePrompt: 'Sie haben keine Tags. Bitte erstellen Sie einen Tag.',
                noCategoriesToRequirePrompt: 'Sie haben keine Kategorien. Bitte erstellen Sie eine Kategorie.',
            },
            expenseReportRules: {
                title: 'Erweitert',
                subtitle: 'Automatisiere die Einhaltung von Spesenrichtlinien, Genehmigungen und Zahlungen.',
                preventSelfApprovalsTitle: 'Selbstgenehmigungen verhindern',
                preventSelfApprovalsSubtitle: 'Verhindere, dass Workspace-Mitglieder ihre eigenen Spesenabrechnungen genehmigen.',
                autoApproveCompliantReportsTitle: 'Konforme Berichte automatisch genehmigen',
                autoApproveCompliantReportsSubtitle: 'Konfiguriere, welche Spesenabrechnungen für die automatische Genehmigung infrage kommen.',
                autoApproveReportsUnderTitle: 'Berichte automatisch genehmigen, wenn alle Ausgaben unter',
                autoApproveReportsUnderDescription: 'Vollständig konforme Spesenabrechnungen, bei denen alle Ausgaben unter diesem Betrag liegen, werden automatisch genehmigt.',
                randomReportAuditTitle: 'Stichprobenprüfung von Berichten',
                randomReportAuditDescription: 'Verlange, dass einige Berichte manuell genehmigt werden, selbst wenn sie für die automatische Genehmigung infrage kommen.',
                autoPayApprovedReportsTitle: 'Genehmigte Berichte automatisch bezahlen',
                autoPayApprovedReportsSubtitle: 'Legen Sie fest, welche Spesenabrechnungen für die automatische Zahlung infrage kommen.',
                autoPayApprovedReportsLimitError: (currency?: string) => `Bitte gib einen Betrag ein, der kleiner als ${currency ?? ''}20.000 ist`,
                autoPayApprovedReportsLockedSubtitle: 'Gehe zu „Weitere Funktionen“ und aktiviere Workflows, dann füge Zahlungen hinzu, um diese Funktion freizuschalten.',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink: string) =>
                    `Automatische Zahlung ist nur im Control-Tarif verfügbar. [Upgrade](${upgradeLink}), um diese Funktion freizuschalten.`,
                autoPayReportsUnderTitle: 'Berichte für automatische Bezahlung unter',
                autoPayReportsUnderDescription: 'Vollständig konforme Spesenabrechnungen unter diesem Betrag werden automatisch bezahlt.',
                autoPayCrossBorderFeesDisclosure:
                    'Grenzüberschreitende Zahlungen verwenden den Mittelkurs zum Zeitpunkt der Zahlung. Für alle grenzüberschreitenden Zahlungen fällt eine variable Gebühr von 1 % an, außer bei folgenden Währungen: CRC (1,32 %), KES (1,01 %), MAD (1,60 %), NPR (1,05 %), UGX (1,47 %), UYU (1,12 %).\n\nGenaue Kurse und Gebühren können bei automatisch bezahlten Berichten nicht vor der Zahlung angezeigt werden. Eine vollständige, detaillierte Aufschlüsselung (einschließlich des genauen Wechselkurses, der Gebühren und des Endbetrags) ist unmittelbar nach der Zahlung im Bericht verfügbar.',
                unlockFeatureEnableWorkflowsSubtitle: (featureName: string) => `Füge ${featureName} hinzu, um diese Funktion freizuschalten.`,
                enableFeatureSubtitle: (featureName: string, moreFeaturesLink?: string) =>
                    `Gehe zu [weitere Funktionen](${moreFeaturesLink}) und aktiviere ${featureName}, um diese Funktion freizuschalten.`,
                preventPayoutNonReimbursableReportsTitle: 'Verhindern, dass nicht erstattungsfähige Berichte als bezahlt markiert werden',
                preventPayoutNonReimbursableReportsSubtitle: 'Verhindern, dass Admins nicht erstattungsfähige Berichte als bezahlt markieren.',
            },
            agentsPromoBanner: {
                title: 'Sie sehen die benötigte Regel nicht? Fügen Sie eine:n Agent:in hinzu',
                subtitle: 'Fügen Sie komplexe Regeln hinzu und reduzieren Sie manuelle Genehmigungen mit benutzerdefinierten Agenten.',
                cta: 'Ausprobieren',
            },
            merchantRules: {
                title: 'Händler',
                subtitle: 'Legen Sie Händlerregeln fest, damit Spesen korrekt codiert ankommen und weniger Nachbearbeitung erfordern.',
                addRule: 'Händlerregel hinzufügen',
                addRuleTitle: 'Regel hinzufügen',
                editRuleTitle: 'Regel bearbeiten',
                importRulesTitle: 'Händlerregeln importieren',
                importRulesSupportingText: 'Ordne jede Spalte in deiner Tabelle einem Feld der Händlerregel zu. Wenn alles gut aussieht, klicke unten, um deine Regeln zu importieren.',
                importColumnMerchantIs: 'Händler ist',
                importColumnMerchantContains: 'Händler enthält',
                importColumnUpdatedMerchant: 'Aktualisierter Händler',
                importColumnUpdatedCategory: 'Aktualisierte Kategorie',
                importColumnUpdatedTag: 'Aktualisiertes Tag',
                importColumnUpdatedDescription: 'Aktualisierte Beschreibung',
                importColumnUpdatedVendor: 'Lieferant aktualisiert',
                expensesWith: 'Für Ausgaben mit:',
                expensesExactlyMatching: 'Für Ausgaben mit genau folgender Übereinstimmung:',
                applyUpdates: 'Diese Aktualisierungen anwenden:',
                saveRule: 'Regel speichern',
                previewMatches: 'Übereinstimmungen anzeigen',
                previewMatchesDescription: 'Sieh dir an, wie diese Regel auf deine Ausgaben angewendet wird',
                preview: 'Vorschau',
                confirmError: 'Gib ein Händlerunternehmen ein und nimm mindestens eine Aktualisierung vor',
                confirmErrorMerchant: 'Bitte Händler eingeben',
                confirmErrorUpdate: 'Bitte wende mindestens ein Update an',
                previewMatchesEmptyStateTitle: 'Nichts anzuzeigen',
                previewMatchesEmptyStateSubtitle: 'Keine nicht eingereichten Ausgaben entsprechen dieser Regel.',
                deleteRule: 'Regel löschen',
                deleteRuleConfirmation: 'Sind Sie sicher, dass Sie diese Regel löschen möchten?',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `Wenn Händler ${isExactMatch ? 'stimmt genau überein' : 'enthält'} „${merchantName}“`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `Händler in „${merchantName}“ umbenennen`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `${fieldName} auf „${fieldValue}“ aktualisieren`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `Als „${reimbursable ? 'erstattungsfähig' : 'nicht erstattungsfähig'}“ markieren`,
                ruleSummarySubtitleBillable: (billable: boolean) => `Als „${billable ? 'verrechenbar' : 'nicht abrechenbar'}“ markieren`,
                matchType: 'Abgleichstyp',
                matchTypeContains: 'Enthält',
                matchTypeExact: 'Exakte Übereinstimmung',
                duplicateRuleTitle: 'Ähnliche Regel existiert bereits',
                duplicateRulePrompt: (conditionName: string) => `Ihre bestehende Regel für „${conditionName}“ hat Vorrang vor dieser. Trotzdem speichern?`,
                saveAnyway: 'Trotzdem speichern',
                applyToExistingUnsubmittedExpenses: 'Auf bestehende nicht eingereichte Ausgaben anwenden',
                findRule: 'Händlerregel finden',
                expenseDefaultsTitle: 'Standardausgaben',
                expenseDefaultsSubtitle: 'Felder aktualisieren, ohne dass die einreichende Person etwas tun muss',
                ifAnyExpenseMatches: 'Wenn eine Ausgabe übereinstimmt:',
                thenApplyFollowingDefaults: 'Wenden Sie dann die folgenden Standardwerte an:',
                vendorUnavailable: 'Anbieter nicht verfügbar',
                confirmErrorCategory: 'Bitte wählen Sie eine Kategorie aus',
                confirmErrorCondition: 'Bitte fügen Sie mindestens eine Bedingung hinzu',
                confirmErrorConditionAndDefault: 'Fügen Sie mindestens eine Bedingung hinzu und wenden Sie mindestens eine Standardeinstellung an',
                createRuleFromExpenseAction: 'Regel erstellen',
                createRuleFromExpensePrompt: 'um Ihre Änderungen auf alle Ausgaben anzuwenden, die Ihren Kriterien entsprechen.',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: 'Fluggesellschaften',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: 'Alkohol und Bars',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon und Buchhandlungen',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: 'Automobilbranche',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: 'Mietwagen',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: 'Essen',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: 'Kraftstoff und Gas',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: 'Regierung und gemeinnützige Organisationen',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: 'Lebensmittel',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: 'Fitnessstudios und Fitness',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: 'Gesundheitswesen',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: 'Hotels',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: 'Internet und Telefon',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: 'Bürobedarf',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: 'Parkgebühren und Mautgebühren',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: 'Professionelle Dienstleistungen',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: 'Einzelhandel',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: 'Versand und Lieferung',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: 'Software',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: 'Öffentlicher Nahverkehr und Fahrgemeinschaften',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: 'Reisebüros',
                },
                dateMatchTypeOn: 'Ein',
                dateMatchTypeBefore: 'Vor',
                dateMatchTypeAfter: 'Nach',
                hasOrDoesNotHave: 'Hat/hat nicht',
                amountMatchTypeEqualTo: 'Gleich',
                amountMatchTypeGreaterThan: 'Größer als',
                amountMatchTypeLessThan: 'Weniger als',
                cardClearsAmountTitle: 'Standardbetrag entfernen?',
                cardClearsAmountPrompt: 'Kartenausgaben haben bereits einen Betrag. Wenn Sie eine Karte auswählen, wird der Standardbetrag aus dieser Regel entfernt.',
                removeAmount: 'Betrag entfernen',
                amountClearsCardTitle: 'Kartenbedingung entfernen?',
                amountClearsCardPrompt: 'Kartenausgaben haben bereits einen Betrag. Wenn Sie einen Betrag festlegen, wird die Kartenbedingung aus dieser Regel entfernt.',
                removeCard: 'Karte entfernen',
                savingClearsAmountPrompt: 'Kartenausgaben haben bereits einen Betrag. Wenn Sie diese Regel speichern, wird der Standardbetrag daraus entfernt.',
            },
            categoryRules: {
                title: 'Kategorienregeln',
                approver: 'Genehmiger',
                requireDescription: 'Beschreibung erforderlich',
                requireFields: 'Pflichtfelder',
                requiredFieldsTitle: 'Pflichtfelder',
                requiredFieldsDescription: (categoryName: string) => `Dies gilt für alle Ausgaben, die der Kategorie <strong>${categoryName}</strong> zugeordnet sind.`,
                requireAttendees: 'Teilnehmende verpflichten',
                descriptionHint: 'Beschreibungshinweis',
                descriptionHintDescription: (categoryName: string) =>
                    `Erinnere Mitarbeitende daran, zusätzliche Informationen zu Ausgaben der Kategorie „${categoryName}“ anzugeben. Dieser Hinweis erscheint im Beschreibungsfeld von Ausgaben.`,
                descriptionHintLabel: 'Hinweis',
                descriptionHintSubtitle: 'Profi-Tipp: Je kürzer, desto besser!',
                maxAmount: 'Maximalbetrag',
                flagAmountsOver: 'Beträge kennzeichnen über',
                flagAmountsOverDescription: (categoryName: string) => `Gilt für die Kategorie „${categoryName}“.`,
                flagAmountsOverSubtitle: 'Dadurch wird der Höchstbetrag für alle Ausgaben überschrieben.',
                expenseLimitType: 'Ausgabenlimit-Typ',
                expenseLimitTypes: {
                    expense: 'Einzelne Ausgabe',
                    expenseSubtitle:
                        'Beträge von Ausgaben nach Kategorie kennzeichnen. Diese Regel überschreibt die allgemeine Arbeitsbereichsregel für den maximalen Ausgabenbetrag. Mehrtägige Reservierungen werden anhand des Durchschnitts pro Nacht bewertet.',
                    daily: 'Kategoriesumme',
                    dailySubtitle: 'Markiere die gesamte tägliche Kategorienaussage pro Spesenbericht.',
                },
                requireReceiptsOver: 'Belege erforderlich über',
                requireReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Standard`,
                    never: 'Belege niemals verlangen',
                    always: 'Belege immer erforderlich',
                },
                requireItemizedReceiptsOver: 'Detaillierte Belege erforderlich für Beträge über',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Standard`,
                    never: 'Niemals Einzelquittungen verlangen',
                    always: 'Immer detaillierte Belege verlangen',
                },
                defaultTaxRate: 'Standardsteuersatz',
                enableWorkflows: (moreFeaturesLink: string) =>
                    `Gehe zu [Weitere Funktionen](${moreFeaturesLink}) und aktiviere Workflows, füge dann Genehmigungen hinzu, um diese Funktion freizuschalten.`,
                createNewRule: 'Neue Regel erstellen',
                contextualFlagForReview: (amount: string) => `Wenn der Betrag ${amount} übersteigt, zur Überprüfung markieren`,
                contextualFlagForReviewDaily: (amount: string) => `Wenn die tägliche Kategoriesumme über ${amount} liegt, zur Überprüfung kennzeichnen`,
            },
            customRules: {
                title: 'Spesenrichtlinie',
                cardSubtitle: 'Laden Sie Ihre Spesenrichtlinie hoch, damit alle wissen, was sie abrechnen dürfen und was nicht.',
                policyDocument: 'Richtliniendokument',
                policyText: 'Richtlinientext',
            },
            spendRules: {
                title: 'Ausgaben',
                subtitle: 'Genehmigen oder lehnen Sie Expensify Karte-Transaktionen in Echtzeit ab.',
                defaultRuleDescription: 'Alle Karten',
                block: 'Blockieren',
                defaultRuleTitle: 'Kategorien: Erotikdienstleistungen, Geldautomaten, Glücksspiele, Geldüberweisungen',
                builtInProtectionModal: {
                    title: 'Expensify Karten bieten integrierten Schutz – jederzeit',
                    description: `Expensify lehnt diese Belastungen immer ab:

  • Erwachsenenservices
  • Geldautomaten
  • Glücksspiel
  • Geldüberweisungen

Fügen Sie weitere Ausgabelimits hinzu, um den Cashflow Ihres Unternehmens zu schützen.`,
                },
                addSpendRule: 'Ausgaberegel hinzufügen',
                cardPageTitle: 'Karte',
                cardsSectionTitle: 'Karten',
                chooseCards: 'Karten auswählen',
                saveRule: 'Regel speichern',
                allow: 'Erlauben',
                spendRuleSectionTitle: 'Ausgabelimits',
                addMerchant: 'Händler hinzufügen',
                merchantContains: 'Händler enthält',
                merchantExactlyMatches: 'Händler stimmt exakt überein',
                noBlockedMerchants: 'Keine blockierten Händler',
                addMerchantToBlockSpend: 'Händler hinzufügen, um Ausgaben zu blockieren',
                noAllowedMerchants: 'Keine erlaubten Händler',
                addMerchantToAllowSpend: 'Fügen Sie einen Händler hinzu, um Ausgaben zu erlauben',
                matchType: 'Übereinstimmungstyp',
                matchTypeContains: 'Enthält',
                matchTypeExact: 'Stimmt genau überein',
                maxAmount: 'Maximalbetrag',
                maxAmountCurrencyMismatchTitle: 'Währungsabweichung',
                maxAmountCurrencyMismatchPrompt: 'Um einen Maximalbetrag festzulegen, wählen Sie Karten aus, die in derselben Währung abgerechnet werden.',
                reviewSelectedCards: 'Ausgewählte Karten prüfen',
                summaryMoreCount: ({summary, count}: {summary: string; count: number}) => (count > 0 ? `${summary}, +${count} weitere` : summary),
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: 'Wenden Sie mindestens eine Ausgabenregel auf eine Karte an',
                confirmErrorCardRequired: 'Feld „Karte“ ist erforderlich',
                confirmErrorApplyAtLeastOneSpendRule: 'Wenden Sie mindestens eine Ausgabenregel an',
                categories: 'Kategorien',
                merchants: 'Händler',
                noAvailableCards: 'Alle Karten haben bereits eine Regel',
                noAvailableCardsSubtitle: 'Bearbeiten Sie eine vorhandene Kartenregel, um Änderungen vorzunehmen',
                noCardsIssuedTitle: 'Keine Expensify Karten ausgestellt',
                noCardsIssuedSubtitle: 'Geben Sie Expensify Karten aus, um Ausgabelimits festzulegen',
                max: 'Max',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: 'Fluggesellschaften',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: 'Alkohol und Bars',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon und Buchhandlungen',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: 'Automobilindustrie',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: 'Mietwagen',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: 'Essen',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: 'Kraftstoff und Gas',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: 'Regierung und gemeinnützige Organisationen',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: 'Lebensmittel',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: 'Fitnessstudios und Fitness',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: 'Gesundheitswesen',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: 'Hotels',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: 'Internet und Telefon',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: 'Bürobedarf',
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: 'Parken und Mautgebühren',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: 'Professionelle Dienstleistungen',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: 'Einzelhandel',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: 'Versand und Lieferung',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: 'Software',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: 'Öffentlicher Nahverkehr und Fahrgemeinschaften',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: 'Reisebüros',
                },
                editRuleTitle: 'Regel bearbeiten',
                deleteRule: 'Regel löschen',
                deleteRuleConfirmation: 'Sind Sie sicher, dass Sie diese Regel löschen möchten?',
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Blockiert' : 'Erlaubt'} ${shownCount > 1 ? 'Händler' : 'Händler'}: ${merchants}${hiddenCount > 0 ? `, +${hiddenCount} weitere` : ''}`,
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Blockiert' : 'Erlaubt'} ${shownCount > 1 ? 'Kategorien' : 'Kategorie'}: ${categories}${hiddenCount > 0 ? `, +${hiddenCount} weitere` : ''}`,
                defaultRuleSummary: 'Kategorien einschließlich Erotikdienstleistungen, Geldautomaten, Glücksspiel und Geldüberweisungen',
                findRule: 'Regel suchen',
                defaultSection: 'Standard',
                customRulesSection: 'Benutzerdefinierte Regeln',
                tableColumnType: 'Typ',
                tableColumnCard: 'Karte',
                tableColumnRule: 'Regel',
                cardRulesUpsell: {
                    title: 'Holen Sie sich die Expensify Karte und kontrollieren Sie Ausgaben',
                    subtitle:
                        'Mit der Expensify Karte können Sie Höchstbeträge festlegen, bestimmte Händler oder Arten von Käufen erlauben oder sperren. Außerdem erhalten Sie 2 % Cashback.',
                    cta: 'Karte bestellen',
                },
                restrictCardSpendTitle: 'Kartenausgaben beschränken',
                setRestrictions: 'Einschränkungen festlegen',
                merchantRestrictions: 'Händlerbeschränkungen',
                blockedMerchant: 'Gesperrter Händler',
                blockedMerchantTypes: 'Gesperrte Händlertypen',
                maxAmountAbove: ({amount}: {amount: string}) => `über ${amount}`,
                restrictMerchants: 'Händler einschränken',
                merchantTypes: 'Händlerarten',
                allowedMerchants: 'Zugelassene Händler',
                allowedMerchantTypes: 'Zulässige Händlerarten',
                blockedMerchants: 'Blockierte Händler',
                currencies: 'Währungen',
                permittedCurrencies: 'Zulässige Währungen',
                allCurrencies: 'Alle Währungen',
                settlementCurrencyPermittedSubtitle: 'Die Kartenabrechnungswährung ist immer zulässig',
                currenciesCurrencyMismatchTitle: 'Währungsabweichung',
                currenciesCurrencyMismatchPrompt: 'Um bevorzugte Währungen festzulegen, wählen Sie Karten aus, die in derselben Währung abgerechnet werden.',
                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `Erlaubt ${shownCount > 1 ? 'Währungen' : 'Währung'}: ${currencies}${hiddenCount > 0 ? `, +${hiddenCount} weitere` : ''}`,
                defaultRulesCannotBeDeleted: 'Standardregeln können nicht gelöscht werden',
                tags: 'Tags',
                multipleConditions: 'Mehrere Bedingungen',
            },
            agentRules: {
                title: 'Agentenregeln',
                subtitle: 'Legen Sie Regeln fest, wie KI-Agenten mit Ausgaben in diesem Workspace umgehen.',
                enforcedBy: 'Agentregeln werden erzwungen durch',
                ruleBotName: 'RuleBot',
                addRule: 'Agentenregel hinzufügen',
                findRule: 'Agentenregel finden',
                addRuleTitle: 'Regel hinzufügen',
                newRuleTitle: 'Neue Regel',
                editRuleTitle: 'Regel bearbeiten',
                deleteRule: 'Regel löschen',
                deleteRuleConfirmation: 'Sind Sie sicher, dass Sie diese Regel löschen möchten?',
                unableToRemoveTitle: 'Entfernen nicht möglich',
                unableToRemovePrompt: (rulesRoute: string) =>
                    `Die von RuleBot durchgesetzten <a href="${rulesRoute}">Agentenregeln</a> müssen zuerst aus Ihrem Workspace entfernt werden, bevor Sie diese Agentin/diesen Agenten entfernen können.`,
                unableToCloseAccountTitle: 'Konto kann nicht geschlossen werden',
                unableToCloseAccountPrompt: (rulesRoute: string) =>
                    `Die von RuleBot durchgesetzten <a href="${rulesRoute}">Agentenregeln</a> müssen zuerst aus Ihrem Workspace entfernt werden, bevor Sie dieses Konto schließen können.`,
                unableToDeleteAgentTitle: 'Agent kann nicht gelöscht werden',
                unableToDeleteAgentPrompt: (rulesRoute: string) =>
                    `Die von RuleBot durchgesetzten <a href="${rulesRoute}">Agentenregeln</a> müssen zuerst aus Ihrem Workspace entfernt werden, bevor Sie diese Agentin/diesen Agenten löschen können.`,
                unableToChangeRoleTitle: 'Rolle kann nicht geändert werden',
                unableToChangeRolePrompt: (rulesRoute: string) =>
                    `Die von RuleBot durchgesetzten <a href="${rulesRoute}">Agentenregeln</a> müssen zuerst aus Ihrem Workspace entfernt werden, bevor Sie die Rolle dieser Agentin/dieses Agenten ändern können.`,
                describeRuleTitle: 'Beschreiben Sie die Regel, der Ihre KI-Agentin/Ihr KI-Agent folgen soll',
                describeRuleHeadline: 'Beschreibe deine Regel',
                disclaimer: 'KI-Agenten können Fehler machen.',
                agentCreatedTitle: 'RuleBot wurde zu Ihrem Arbeitsbereich hinzugefügt!',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>Um Ihre Agent-Regeln durchzusetzen, haben wir einen Agenten für Sie erstellt und ihn als Administrator zu Ihrem Arbeitsbereich hinzugefügt.<br><br>Bearbeiten Sie die Details Ihres Agenten unter <a href="${agentsRoute}">Konto &gt; Agenten</a>.</muted-text>`,
                suggestionsTab: 'Vorschläge',
                writeTab: 'Benutzerdefiniert',
                findSuggestion: 'Regel finden',
                emptySuggestionsTitle: 'Keine Vorschläge verfügbar',
                emptySuggestionsSubtitle: 'Versuchen Sie, Ihre eigene Regel zu schreiben.',
                revampSubtitle: 'Beschreiben Sie flexible Regeln, die bei Bedarf ausgeführt werden.',
                describeRuleForConcierge: 'Beschreiben Sie Ihre Regel und Concierge erstellt sie',
                gotIt: 'Verstanden',
                createRule: 'Regel erstellen',
                saveAnyway: 'Trotzdem speichern',
                checkingRule: 'Ihre Regel wird geprüft...',
                standardRuleExplanation: 'Eine Standardregel kann das ohne Agent erledigen, und Sie können sie vor dem Speichern prüfen.',
                useStandardRule: 'Standardregel verwenden',
                fallbackBanner:
                    'Dies ist keine Standardregel, daher haben wir eine Agentenregel erstellt. Agentenregeln werden ausgeführt, wenn eine Ausgabe oder ein Bericht erstellt oder aktualisiert wird.',
                fallbackBannerWithExplanation: (explanation: string) =>
                    `Dies ist keine Standardregel, daher haben wir eine Agentenregel erstellt. Agentenregeln werden ausgeführt, wenn eine Ausgabe oder ein Bericht erstellt oder aktualisiert wird. ${explanation}`,
            },
            tabs: {
                general: 'Allgemein',
                cardRestrictions: 'Karteneinschränkungen',
                expenseDefaults: 'Standardausgaben',
                requireFields: 'Feldanforderungen',
                flagForReview: 'Zur Überprüfung markieren',
                agents: 'Agents',
            },
            bulkActions: {
                deleteMultiple: () => ({
                    one: 'Regel löschen',
                    other: 'Regeln löschen',
                }),
                deleteMultipleConfirmation: () => ({
                    one: 'Sind Sie sicher, dass Sie diese Regel löschen möchten?',
                    other: 'Sind Sie sicher, dass Sie diese Regeln löschen möchten?',
                }),
            },
            generalTab: {
                title: 'Grundregeln',
                subtitle: 'Allgemeine Regeln zur Ausgabenkontrolle',
                expensesOlderThan: 'Ausgaben kennzeichnen, die älter sind als',
                expensesAboveAmount: 'Ausgaben über Betrag kennzeichnen',
                flagReceiptLineItems: 'Belegpositionen kennzeichnen',
                receiptRequirements: 'Belege erforderlich',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `Regulär über ${regularAmount}, aufgeschlüsselt über ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `Regulär über ${regularAmount}, keine Einzelaufstellung erforderlich`;
                    }
                    if (itemizedAmount) {
                        return `Nicht regelmäßig mit Einzelposten abrechnen, wenn über ${itemizedAmount}`;
                    }
                    return 'Belege nicht erforderlich';
                },
                requireFieldsForAllExpenses: 'Felder für alle Ausgaben erforderlich machen',
                cashExpenses: 'Barzahlungsausgaben',
                cashExpensesReimbursableByDefault: 'Standardmäßig erstattungsfähig',
                cashExpensesNonReimbursableByDefault: 'Standardmäßig nicht erstattungsfähig',
                cashExpensesAlwaysReimbursable: 'Immer erstattungsfähig',
                cashExpensesAlwaysNonReimbursable: 'Immer nicht erstattungsfähig',
                billableExpenses: 'Abrechenbare Spesen',
                billableExpensesBillable: 'Bar auslegbar und Kreditkarte auslegbar',
                billableExpensesNonBillable: 'Barzahlungen und Kreditkarten nicht verrechenbar',
            },
            requireReceipts: {
                title: 'Belege erforderlich',
                description: 'Belege verlangen, wenn die Ausgaben diesen Betrag überschreiten, es sei denn, eine Kategorienregel hebt dies auf.',
                requireReceipt: 'Beleg erforderlich',
                requireItemizedReceipt: 'Einzelne Positionen auf Beleg erforderlich',
                requireAboveAmount: 'Obigen Betrag anfordern',
                saveRule: 'Regel speichern',
                emptyAmountError: 'Geben Sie vor dem Speichern einen gültigen Betrag ein',
                receiptAmountGreaterThanItemizedError: 'Der erforderliche Belegbetrag darf nicht höher sein als der erforderliche Betrag für den Einzelbeleg.',
            },
            requireFields: {title: 'Felder für alle Ausgaben erforderlich machen', category: 'Kategorie', tag: 'Tag', save: 'Regel speichern'},
            newRule: {
                title: 'Neue Regel',
                subtitle: 'Was möchten Sie tun?',
                startWithTemplate: 'Mit einer Vorlage beginnen',
                restrictCardSpend: 'Kartenausgaben beschränken',
                restrictCardSpendDescription: 'Ausgaben am Verkaufsort blockieren oder begrenzen',
                applyExpenseDefaults: 'Standardspesen übernehmen',
                applyExpenseDefaultsDescription: 'Felder automatisch aktualisieren',
                flagForReview: 'Zur Überprüfung markieren',
                flagForReviewDescription: 'Benachrichtigen, wenn Ihre Bedingungen erfüllt sind',
                requireFields: 'Felder vorschreiben',
                requireFieldsDescription: 'Belege, Kategorien usw.',
                describeItBelow: 'Oder beschreiben Sie sie einfach unten',
                describeRulePlaceholder: 'Alle Ausgaben über 2.000 $ blockieren',
                selectTemplateOrDescribe: 'Wählen Sie eine Vorlage aus oder beschreiben Sie eine Regel, um fortzufahren',
                describe: 'Beschreiben',
                describeRule: 'Beschreibe deine Regel in einfachen Worten und Concierge erstellt sie für dich',
                describeRuleInputLabel: 'Beschreibe die Regel',
                promptErrors: {
                    unsupported: 'Diese Regel wird noch nicht unterstützt – wir arbeiten daran. Bitte versuche vorerst eine andere Regel.',
                    unintelligible: 'Formuliere deine Regel etwa so: Wenn Ausgaben über 100 $ liegen, ist ein Beleg erforderlich.',
                    multipleRules: 'Bitte eine Regel nach der anderen – beschreibe eine einzelne Regel, z. B.: Einzelhandelskäufe auf allen Karten blockieren.',
                    categoryHasRule: 'Für diese Kategorie gibt es bereits eine Regel. Bearbeite die bestehende Regel oder beschreibe eine Regel für eine andere Kategorie.',
                },
                impossible: {
                    noTrigger: 'Regeln können nicht von diesem Ereignis aus gestartet werden.',
                    noCapability: 'Regeln können das nicht.',
                    missingData: 'Expensify hat diese Information nicht.',
                    retroactive: 'Regeln gelten nur für neue Aktivitäten.',
                    historyLimit: 'Regeln können nicht so weit zurückblicken.',
                    useSuggestion: 'Vorschlag verwenden',
                    explanationWithSuggestion: (explanation: string) => `${explanation} Probieren Sie stattdessen den Vorschlag unten aus:`,
                },
                quotedText: (text: string) => `„${text}“`,
                createAnyway: 'Trotzdem erstellen',
            },
            expenseDefaultsTable: {
                tableColumnType: 'Typ',
                tableColumnCondition: 'Bedingung',
                tableColumnRule: 'Regel',
                findRule: 'Regel suchen',
                rename: 'Umbenennen',
                update: 'Aktualisieren',
                merchantTypeIs: (merchantType: string) => `Händlertyp ist „${merchantType}"`,
                categoryIs: (category: string) => `Kategorie ist „${category}“`,
                tagIs: (tag: string) => `Tag ist „${tag}“`,
                merchantContains: (merchant: string) => `Händler enthält „${merchant}“`,
                merchantExactlyMatches: (merchant: string) => `Händler stimmt exakt mit „${merchant}“ überein`,
                currencyIs: (currency: string) => `Währung ist „${currency}“`,
                cardIs: (card: string) => `Karte ist „${card}“`,
                taxRateIs: (taxRate: string) => `Steuersatz ist „${taxRate}“`,
                submitterIs: (submitter: string) => `Einreicher ist „${submitter}“`,
                reimbursableIs: (reimbursable: string) => `Erstattungsfähig ist „${reimbursable}“`,
                billableIs: (billable: string) => `Verrechenbar ist „${billable}“`,
                dateIs: (comparison: string) => `Datum ist ${comparison}`,
                amountIs: (comparison: string) => `Betrag ist ${comparison}`,
                hasValue: (value: string) => `Hat „${value}“`,
                doesNotHaveValue: (value: string) => `Enthält nicht „${value}“`,
            },
            merchantTypeRule: {merchantType: 'Händlerart', saveRule: 'Regel speichern', confirmErrorCategory: 'Bitte wählen Sie eine Kategorie aus.'},
            requireFieldsTable: {
                tableColumnType: 'Typ',
                tableColumnCondition: 'Bedingung',
                tableColumnRule: 'Regel',
                findRule: 'Regel finden',
                conditionCategoryIs: (category: string) => `Kategorie ist „${category}"`,
                requireDescription: 'Beschreibung erforderlich',
                requireAttendees: 'Teilnehmende verpflichten',
                requireItemizedReceipt: 'Positionierte Quittung erforderlich',
                requireItemizedReceiptOver: (amount: string) => `Artikelisierte Quittung über ${amount} erforderlich`,
                requireReceiptOver: (amount: string) => `Beleg ab einem Betrag von ${amount} erforderlich`,
                requireReceipt: 'Beleg erforderlich',
                doNotRequireReceipt: 'Beleg nicht erforderlich',
                doNotRequireItemizedReceipt: 'Keine detaillierte Quittung erforderlich',
                typeLabel: 'Erforderlich',
            },
            requireFieldsEmptyState: {
                title: 'Fehlende Details frühzeitig erfassen',
                subtitle: 'Spesenfelder für bestimmte Kategorien vorschreiben oder darauf verzichten.',
                cta: 'Feldanforderungsregel erstellen',
            },
            requireFieldsRule: {
                title: 'Feldanforderungen',
                subtitle: 'Bestimmte Spesenfelder vorschreiben oder auf ihre Pflicht verzichten.',
                itemizedReceipt: 'Aufgeschlüsselte Quittung',
                saveRule: 'Regel speichern',
                confirmErrorCategory: 'Bitte wählen Sie eine Kategorie aus.',
                requireDirection: 'Erforderlich',
                doNotRequireDirection: 'Nicht erforderlich',
                doTheFollowing: 'Führen Sie Folgendes aus:',
                confirmErrorDoNotRequireField: 'Bitte wählen Sie mindestens ein Feld aus.',
                receiptDisabledWhenItemizedRequired: 'Belege sind immer erforderlich, wenn auch Einzelbelege erforderlich sind.',
                itemizedDisabledWhenReceiptWaived: 'Detaillierte Belege sind nicht erforderlich, wenn überhaupt kein Beleg erforderlich ist.',
            },
            flagForReviewTable: {
                tableColumnType: 'Typ',
                tableColumnCondition: 'Bedingung',
                tableColumnRule: 'Regel',
                findRule: 'Regel finden',
                typeLabel: 'Markierung',
                conditionCategoryAndAmount: (category: string, amount: string) => `Kategorie ist „${category}" und Betrag über ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `Kategorie ist „${category}" und tägliche Kategoriesumme über ${amount}`,
                flagForReview: 'Zur Überprüfung markieren',
            },
            flagForReviewEmptyState: {
                title: 'Spesen hervorheben, die genauer geprüft werden müssen',
                subtitle: 'Benachrichtigen Sie Genehmigende, wenn bestimmte Ausgaben eine zusätzliche Prüfung wert sind.',
                cta: 'Flag-Regel erstellen',
            },
            flagForReviewRule: {
                title: 'Zur Überprüfung markieren',
                subtitle: 'Benachrichtigen Sie Genehmigende, wenn die folgenden Bedingungen erfüllt sind.',
                saveRule: 'Regel speichern',
                confirmErrorCategory: 'Bitte wählen Sie eine Kategorie aus.',
                confirmErrorAmount: 'Bitte geben Sie einen Betrag ein.',
                thenFlagForReview: 'Dann zur Überprüfung kennzeichnen, wenn:',
                thenDoTheFollowing: 'Führen Sie dann Folgendes aus:',
                flagType: 'Markierungstyp',
                flagTypeWarning: 'Warnung',
                flagTypeWarningDescription: 'Die einreichende Person wird gewarnt, kann die Ausgabe aber trotzdem einreichen',
            },
            agentRulesEmptyState: {
                title: 'Keine Agentenregeln hinzugefügt',
                subtitle: 'Erstellen Sie eine Regel, um Ihre Arbeitsbereichsrichtlinien zu automatisieren.',
                cta: 'KI-Regel hinzufügen',
            },
            categoriesDisabledEmptyState: {title: 'Kategorien sind nicht aktiviert', subtitle: 'Aktivieren Sie Kategorien, um Ihre Ausgaben besser zu kontrollieren.'},
            taxesDisabledEmptyState: {
                title: 'Steuern sind nicht aktiviert',
                subtitle: 'Aktivieren Sie Steuern, um anfallende Steuern zu dokumentieren und zurückzufordern.',
                cta: 'Steuern aktivieren',
            },
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: 'Einziehen',
                    description: 'Für Teams, die ihre Prozesse automatisieren möchten.',
                },
                corporate: {
                    label: 'Steuerung',
                    description: 'Für Organisationen mit erweiterten Anforderungen.',
                },
                submit2026: {
                    label: 'Einreichen',
                    description: 'Für Mitarbeiter, die Ausgaben bei ihrem Arbeitgeber einreichen möchten.',
                },
            },
            description: 'Wählen Sie das passende Abo für Sie.',
            subscriptionLink: 'Mehr erfahren',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `Sie haben sich bis zum Ende Ihres Jahresabonnements am ${annualSubscriptionEndDate} zu 1 aktivem Mitglied im Control-Tarif verpflichtet. Sie können ab dem ${annualSubscriptionEndDate} zu einem nutzungsbasierten Abonnement wechseln und in den Collect-Tarif herabstufen, indem Sie die automatische Verlängerung in`,
                other: `Sie haben sich bis zum Ende Ihres Jahresabonnements am ${annualSubscriptionEndDate} zu ${count} aktiven Mitgliedern im Control-Tarif verpflichtet. Ab dem ${annualSubscriptionEndDate} können Sie durch Deaktivieren der automatischen Verlängerung in ein nutzungsabhängiges Abonnement wechseln und auf den Collect-Tarif herabstufen in`,
            }),
            subscriptions: 'Abonnements',
        },
        hr: {
            connectionsSubtitle:
                'Verbinden Sie sich mit Ihrem HR-System, um Mitarbeiterdaten zu synchronisieren, Erstattungen automatisch den richtigen Personen zuzuordnen und die Ausgaben Ihres Teams ohne manuellen Aufwand korrekt zu halten.',
            alreadyConnectedTitle: 'Es kann keine Verbindung zu mehreren HR-Plattformen hergestellt werden',
            alreadyConnectedPrompt: 'Sie müssen Ihre aktuelle HR-Plattform trennen, bevor Sie eine andere verbinden.',
            connectionDescription: (providerName: string) => `Verbinden Sie ${providerName}, um Mitarbeitergenehmigungen mit Ihrem Workspace zu synchronisieren.`,
            providerApprovalMode: (providerName: string) => `${providerName}-Genehmigungsmodus`,
            providerFinalApprover: (providerName: string) => `${providerName} Endgenehmigende*r`,
            syncing: 'Mitarbeitende werden synchronisiert',
            approvalModeDescription: (providerName: string) => `Mitglieder und Manager sind für die Synchronisation mit ${providerName} eingerichtet.`,
            approvalModeDescriptions: {
                basic: 'Alle Benutzer reichen zur Bearbeitung und Genehmigung bei einer einzigen Person ein.',
                manager: (providerName: string) => `Mitarbeitende reichen Berichte bei ihrer in ${providerName} hinterlegten direkten Führungskraft ein.`,
                custom: 'Ich richte Genehmigungs-Workflows in Expensify manuell ein.',
            },
            syncStageName: (stage: PolicyConnectionSyncStage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return 'Gusto-Mitarbeitende werden synchronisiert';
                    case 'gustoSyncLoadData':
                        return 'Daten werden von Gusto geladen';
                    case 'gustoSyncProvisioning':
                        return 'Mitarbeiterbereitstellung in Richtlinie';
                    case 'zenefitsSyncTitle':
                        return 'TriNet-Mitarbeitende werden synchronisiert';
                    case 'zenefitsSyncLoadData':
                        return 'Lade Daten von TriNet';
                    case 'zenefitsSyncProvisioning':
                        return 'Mitarbeiterbereitstellung in Richtlinie';
                    case 'jobDone':
                        return 'Warten auf das Laden der importierten Daten';
                    default: {
                        return `Übersetzung fehlt für Stufe: ${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 Mitarbeiter',
                    other: (count: number) => `${count} Mitarbeitende`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Verbunden. ${setupLink ? `<a href="${setupLink}">Einrichtung abschließen</a>` : 'Einrichtung abschließen'} zum Importieren von Mitarbeitenden.</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: 'Gruppen',
                    description: 'Wählen Sie die Mitarbeitergruppen aus, die Sie mit diesem Workspace synchronisieren möchten',
                    staleSelectionError: (providerName: string) =>
                        `Einige der Gruppen, die Sie ausgewählt haben, existieren in ${providerName} nicht mehr, daher werden deren Mitarbeitende nicht mehr synchronisiert.`,
                    updateSelectionLink: 'Aktualisieren Sie Ihre Gruppen.',
                    noGroupsFound: 'Keine Gruppen gefunden',
                    noGroupsFoundDescription:
                        'Es gibt derzeit keine Gruppen zum Auswählen. Speichern Sie ohne ausgewählte Gruppen, um alle Mitarbeitenden zu synchronisieren, oder synchronisieren Sie die Verbindung erneut, sobald neue Gruppen vorhanden sind.',
                    unnamedGroup: (groupID: string) => `Unbenannte Gruppe (${groupID})`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle:
                'Verbinden Sie Ihr Recruiting-System, um Kandidatendaten zu synchronisieren, Erstattungen automatisch den richtigen Personen zuzuordnen und die Ausgaben Ihres Teams ohne manuelle Arbeit korrekt zu halten.',
            alreadyConnectedTitle: 'Es kann keine Verbindung zu mehreren ATS-Plattformen hergestellt werden',
            alreadyConnectedPrompt: 'Sie müssen Ihr aktuelles ATS trennen, bevor Sie ein anderes verbinden.',
            syncing: 'Kandidaten werden synchronisiert',
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Verbunden. ${setupLink ? `<a href="${setupLink}">Einrichtung abschließen</a>` : 'Einrichtung abschließen'} zum Importieren von Kandidaten.</muted-text-label>`,
            importSettings: 'Import-Einstellungen',
            defaultApprover: 'Standardgenehmiger',
            approverFields: {recruiter: 'Personalvermittler', recruitingCoordinator: 'Recruiting-Koordinator', hiringManager: 'Einstellungsmanager'},
            filters: {
                description: (providerName: string) => `Wählen Sie aus, welche Mitglieder aus ${providerName} importiert werden. Sie können nach Jobphasen, Tags und Büros auswählen.`,
                stages: {
                    title: 'Jobphase',
                    description: 'Wählen Sie die Bewerbungsphase der Kandidat:innen, die Sie mit diesem Workspace synchronisieren möchten',
                    toggleTitle: 'Jobphasen',
                    allSelected: 'Alle Stellenphasen',
                },
                tags: {
                    title: 'Tag',
                    description: 'Wählen Sie die Tags der Kandidat:innen, die Sie mit diesem Workspace synchronisieren möchten',
                    toggleTitle: 'Tags',
                    allSelected: 'Alle Tags',
                },
                offices: {
                    title: 'Büro',
                    description: 'Wählen Sie die Büros der Kandidat:innen aus, die Sie mit diesem Workspace synchronisieren möchten',
                    toggleTitle: 'Büros',
                    allSelected: 'Alle Büros',
                },
                enableJobStagesOrTags: 'Wählen Sie mindestens eine Jobphase oder ein Tag aus, um fortzufahren',
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 Kandidat',
                    other: (count: number) => `${count} Kandidat:innen`,
                }),
            },
            approverField: `Erste*r Genehmiger*in`,
            finalApprover: `Endgültige genehmigende Person`,
            finalApproverOptional: 'Endgültige Freigabe (optional)',
            approvalModeDescription: (providerName: string) => `Legen Sie die genehmigende Person für neue Mitglieder fest, die von ${providerName} nach Expensify importiert werden.`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `ihre*n ${fieldNames.slice(0, -1).join(', ')} oder ${lastFieldName}` : `entweder ihre ${fieldNames.join('oder deren')}`;
                return `Wählen Sie die erste genehmigende Person für Ihre Kandidat:innen: ${fieldList}, zugewiesen in ${providerName}.`;
            },
            approvalModeDescriptions: {
                basic: 'Wählen Sie eine einzelne genehmigende Person',
                advanced: `Die Personalvermittlerin/der Personalvermittler oder die Koordinatorin/der Koordinator der Kandidatin/des Kandidaten wird zur Genehmigerin/zum Genehmiger ihrer Spesen`,
                custom: 'Genehmigende in Expensify manuell festlegen',
            },
        },
        merge: {
            syncNow: 'Jetzt synchronisieren',
            disconnect: 'Trennen',
            disconnectTitle: (providerName: string) => `${providerName} trennen`,
            disconnectPrompt: (providerName: string) => `Möchten Sie ${providerName} wirklich trennen?`,
            lastSync: (relativeDate: string) => `Zuletzt synchronisiert ${relativeDate}`,
            notSync: 'Nicht synchronisiert',
            syncError: (providerName: string) => `Verbindung zu ${providerName} nicht möglich`,
            authenticationError: (providerName: string) => `Verbindung mit ${providerName} aufgrund einer abgelaufenen Verknüpfung nicht möglich.`,
            reconnect: 'Erneut verbinden',
            reconnectLink: 'Erneut verbinden.',
            notSet: 'Nicht festgelegt',
            completeSetup: 'Einrichtung abschließen',
            approvalMode: 'Genehmigungsmodus',
            finalApprover: 'Endgültige:r Genehmiger:in',
            approvalModes: {
                basic: 'Einfache Genehmigung',
                manager: 'Manager-Genehmigung',
                custom: 'Benutzerdefinierte Genehmigung',
                advanced: 'Erweiterte Genehmigung',
            },
            approvalModeWarningTitle: 'Genehmigungsmodus ändern?',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Möchten Sie den Genehmigungsmodus für diesen Workspace wirklich ändern? Erfahren Sie mehr über die verschiedenen ${providerName}-aktivierten Workflow-Modi auf unserer <a href="${helpSiteURL}">Hilfeseite</a>.`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Wenn Sie den Genehmigungsmodus ändern, werden alle vorhandenen Genehmigungs-Workflows gelöscht. Erfahren Sie mehr über die verschiedenen von ${providerName} unterstützten Workflow-Modi auf unserer <a href="${helpSiteURL}">Hilfeseite</a>.`,
            approvalModeWarningConfirm: 'Genehmigungsmodus ändern',
            syncingModalTitle: 'Ihre Verbindung wird synchronisiert',
            syncingModalDescription: 'Die erste Verbindung kann einige Zeit dauern. Sie werden über alle Fehler benachrichtigt.',
            syncLimitReached: {title: 'Versuchen Sie es morgen noch einmal', prompt: 'Sie haben Ihr Synchronisierungslimit für heute erreicht.'},
            syncResults: {
                title: (provider: string) => `${provider}-Synchronisierung abgeschlossen`,
                successTitle: (provider: string) => `Ihre ${provider}-Verbindung wurde erfolgreich synchronisiert!`,
                added: 'Hinzugefügt',
                removed: 'Entfernt',
                skipped: 'Übersprungen',
            },
        },
        emptyDomain: {
            title: 'Stärken Sie Ihre Sicherheit mit Domains',
            subtitle: 'Verlangen Sie, dass Mitglieder in Ihrer Domain sich per Single Sign-On anmelden, schränken Sie das Erstellen von Arbeitsbereichen ein und mehr.',
        },
        campfire: {
            campfireSetup: 'Campfire-Einrichtung',
            enterCredentials: 'Geben Sie Ihren Campfire-API-Schlüssel ein',
            howToFindAPIKey:
                '<strong>So finden Sie Ihren API-Schlüssel.</strong><ol><li>Melden Sie sich bei Campfire an</li><li>Navigieren Sie zu Einstellungen -> API-Schlüssel</li><li>Erstellen Sie einen API-Schlüssel</li><li>Fügen Sie den API-Schlüssel unten ein</li></ol>',
            entity: 'Entität',
            entitySelectDescription: 'Wählen Sie die Entität in Campfire aus, von der Sie Daten importieren möchten.',
            noEntitiesFound: 'Keine Entitäten gefunden',
            noEntitiesFoundDescription: 'Bitte fügen Sie eine Entität in Campfire hinzu und synchronisieren Sie die Verbindung erneut',
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in Campfire hinzu und synchronisieren Sie die Verbindung erneut',
            importDescription: 'Wählen Sie aus, welche Kodierungskonfigurationen aus Campfire importiert werden sollen.',
            accountTypesDescription: 'Ihre Campfire-Konten werden als Kategorien importiert.',
            enableNewAccountsTitle: 'Neu importierte Konten aktivieren',
            enableNewAccountsDescription: 'Neue Campfire-Konten werden als Kategorien verfügbar sein.',
            dimensionsImport: 'Alle Campfire-Dimensionen werden als Tags importiert',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach Campfire exportiert werden.',
            exportReimbursable: {label: 'Erstattungsfähige Ausgaben exportieren als', values: {VENDOR_BILL: {label: 'Lieferantenrechnungen'}}},
            exportDate: {
                label: 'Rechnungsdatum des Lieferanten',
                description: 'Verwenden Sie dieses Datum beim Exportieren von Berichten nach Campfire.',
                values: {
                    LAST_EXPENSE: {label: 'Datum der letzten Ausgabe', description: 'Datum der jüngsten Ausgabe im Bericht.'},
                    REPORT_EXPORTED: {label: 'Exportdatum', description: 'Datum, an dem der Bericht nach Campfire exportiert wurde.'},
                    REPORT_SUBMITTED: {label: 'Eingereichtes Datum', description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.'},
                },
            },
            exportNonReimbursable: {label: 'Firmenkarten-Ausgaben exportieren als', values: {JOURNAL_ENTRY: {label: 'Buchungsbelege'}}},
            defaultCompanyCardVendor: {
                label: 'Standardanbieter für alle Firmenkarten',
                description: 'Wählen Sie einen Standard-Campfire-Anbieter für Ausgaben, die nicht automatisch zugeordnet werden.',
            },
            companyCardAccount: {label: 'Firmenkartenkonto', description: 'Wählen Sie aus, wohin Unternehmenskartentransaktionen exportiert werden sollen.'},
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: 'Bitte fügen Sie Konten in Campfire hinzu und synchronisieren Sie die Verbindung erneut',
            autoSyncDescription: 'Campfire und Expensify automatisch jeden Tag synchronisieren. Berichte werden in Echtzeit synchronisiert.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Wählen Sie, wann Ausgaben exportiert werden sollen.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Bargeld',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen aus eigener Tasche werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagen aus eigener Tasche werden beim Bezahlen exportiert',
                },
            },
            syncReimbursedReports: 'Erstattete Berichte synchronisieren',
            syncReimbursedReportsDescription: 'Wenn ein Bericht per ACH bezahlt wird, wird in diesem Konto eine Rechnungszahlung erstellt.',
            billPaymentAccount: {label: 'Rechnungskonto', description: 'Wählen Sie das Verrechnungskonto „Campfire-Guthaben“, wenn Expensify eine Rechnung als bezahlt markiert.'},
            syncExpensifyCardSettlements: 'Expensify Karte-Abrechnungen synchronisieren',
            settlementAccount: {label: 'Verrechnungskonto der Expensify Karte', description: 'Wählen Sie Ihr Verrechnungskonto aus, und wir erstellen die Zahlung in Campfire.'},
            syncTravelBillingSettlements: 'Abgerechnete konsolidierte Reisekosten synchronisieren',
            travelBillingSettlementAccount: {
                label: 'Abrechnungskonto für konsolidierte Reiseabrechnung',
                description: 'Wählen Sie Ihr Verrechnungskonto aus, und wir erstellen die Zahlung in Campfire.',
            },
            travelBillingPayableAccount: {label: 'Verbindlichkeitskonto für konsolidierte Reisekostenabrechnung'},
            exportToMultipleAccounts: 'Export in mehrere Konten konfigurieren',
            cardProgramAccount: {
                label: 'Kartenprogramm-Konto',
                description: 'Überschreiben Sie das Arbeitsbereichskonto für diese Kartenprogramme.',
                descriptionLevel2: 'Überschreiben Sie das Workspace-Konto für dieses Kartenprogramm.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle Programme verwenden das Standardkonto';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} Programm mit benutzerdefiniertem Konto`;
                    }
                    return `${customAccountsCount} Programme mit benutzerdefinierten Konten`;
                },
            },
            cardAccount: {
                label: 'Konto pro Karte',
                description: 'Programm-Konto für einzelne Karten überschreiben.',
                descriptionLevel2: 'Programm-Konto für diese Karten überschreiben.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Alle Karten verwenden Programmkonten';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} Karte mit benutzerdefiniertem Konto`;
                    }
                    return `${customAccountsCount} Karten mit benutzerdefinierten Konten`;
                },
            },
        },
        digits: {
            entity: 'Entität',
            updateCurrencyTitle: 'Arbeitsbereichswährung aktualisieren?',
            updateCurrencyPrompt: 'Digits ist derzeit nur für Unternehmen mit Sitz in den USA verfügbar, die in USD arbeiten.',
            importDescription: 'Wählen Sie, welche Digits-Konfigurationen importiert werden sollen.',
            accountTypesDescription: 'Ihre Digits-Konten werden als Kategorien importiert.',
            enableNewAccountsTitle: 'Neu importierte Konten aktivieren',
            enableNewAccountsDescription: 'Neue Digits-Konten werden als Kategorien verfügbar sein.',
            dimensionsImport: 'Alle Digits-Dimensionen werden als Tags importiert.',
            departments: 'Abteilungen',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach Digits exportiert werden.',
            exportReimbursable: {label: 'Erstattungsfähige Ausgaben exportieren als', values: {VENDOR_BILL: {label: 'Lieferantenrechnungen'}}},
            exportDate: {
                label: 'Rechnungsdatum des Lieferanten',
                description: 'Verwenden Sie dieses Datum beim Exportieren von Berichten zu Digits.',
                values: {
                    LAST_EXPENSE: {label: 'Datum der letzten Ausgabe', description: 'Datum der letzten Ausgabe im Bericht.'},
                    REPORT_EXPORTED: {label: 'Exportdatum', description: 'Datum, an dem der Bericht nach Digits exportiert wurde.'},
                    REPORT_SUBMITTED: {label: 'Übermittlungsdatum', description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.'},
                },
            },
            exportNonReimbursable: {label: 'Firmenkartenausgaben exportieren als', values: {TRANSACTION: {label: 'Transaktionen'}}},
            defaultCompanyCardVendor: {
                label: 'Standardanbieter für alle Firmenkarten',
                description: 'Wählen Sie einen Standard-Digits-Anbieter für Ausgaben, die nicht automatisch zugeordnet werden.',
            },
            companyCardAccount: {label: 'Firmenkartenkonto', description: 'Wählen Sie aus, wohin die Firmenkartentransaktionen exportiert werden sollen.'},
            noVendorsFound: 'Keine Anbieter gefunden',
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in Digits hinzu und synchronisieren Sie die Verbindung erneut',
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: 'Bitte fügen Sie Bank- oder Kreditkartenkonten in Digits hinzu und synchronisieren Sie die Verbindung erneut.',
            noBankAccountsFoundDescription: 'Bitte fügen Sie Bankkonten in Digits hinzu und synchronisieren Sie die Verbindung erneut',
            noPayableAccountsFoundDescription: 'Bitte fügen Sie Kreditkarten- oder kurzfristige Verbindlichkeitskonten in Digits hinzu und synchronisieren Sie die Verbindung erneut',
            autoSyncDescription: 'Synchronisieren Sie Digits und Expensify jeden Tag automatisch. Berichte werden in Echtzeit synchronisiert.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Wählen Sie, wann Ausgaben exportiert werden sollen.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Abgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Bargeld',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagen aus eigener Tasche werden beim Bezahlen exportiert',
                },
            },
            syncReimbursedReports: 'Erstattete Berichte synchronisieren',
            syncReimbursedReportsDescription: 'Wenn ein Bericht per ACH bezahlt oder als bezahlt markiert wird, wird in diesem Konto eine Rechnungszahlung erzeugt.',
            billPaymentAccount: {label: 'Rechnungskonto', description: 'Wählen Sie aus, von wo Sie Rechnungen bezahlen möchten, und wir erstellen die Zahlung in Digits.'},
            syncExpensifyCardSettlements: 'Expensify Kartenabrechnungen synchronisieren',
            settlementAccount: {label: 'Expensify Karte Ausgleichskonto', description: 'Wählen Sie Ihr Ausgleichskonto und wir erstellen die Zahlung in Digits.'},
            syncTravelBillingSettlements: 'Konsolidierte Reiserechnungsabrechnungen synchronisieren',
            travelBillingSettlementAccount: {
                label: 'Konsolidiertes Abrechnungskonto für Reisekosten',
                description: 'Wählen Sie Ihr Ausgleichskonto und wir erstellen die Zahlung in Digits.',
            },
            travelBillingPayableAccount: {label: 'Konto für konsolidierte Reisekostenverbindlichkeiten'},
            missingSettlementAccount: (accountName: string) => `Abrechnungen werden nicht synchronisiert, bis Sie ${accountName} auswählen.`,
            exportToMultipleAccounts: 'Export in mehrere Konten konfigurieren',
            cardProgramAccount: {
                label: 'Kartenprogramm-Konto',
                description: 'Workspace-Konto für diese Kartenprogramme überschreiben.',
                descriptionLevel2: 'Überschreiben Sie das Arbeitsbereichskonto für dieses Kartenprogramm.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle Programme verwenden das Standardkonto';
                    }
                    return {
                        one: `${count} Programm mit individuellem Konto`,
                        other: `${count} Programme mit benutzerdefinierten Konten`,
                    };
                },
            },
            cardAccount: {
                label: 'Konto pro Karte',
                description: 'Überschreiben Sie das Programmkonto für einzelne Karten.',
                descriptionLevel2: 'Programm-Konto für diese Karten überschreiben.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle Karten verwenden Programmkonten';
                    }
                    return {
                        one: `${count} Karte mit benutzerdefiniertem Konto`,
                        other: `${count} Karten mit individuellen Konten`,
                    };
                },
            },
        },
        odoo: {
            odooSetup: 'Odoo-Einrichtung',
            enterCredentials: 'Geben Sie Ihre Odoo-URL und Ihren API-Schlüssel ein',
            howToFindAPIKey:
                '<strong>Ihre API-Schlüssel finden.</strong><ol><li>Melden Sie sich bei Odoo an</li><li>Navigieren Sie zu Mein Profil -> Kontosicherheit</li><li>Klicken Sie auf Neue API-Schlüssel</li><li>Bestätigen Sie Ihr Passwort, geben Sie Ihrem Schlüssel einen aussagekräftigen Namen und setzen Sie Dauer auf Persistenter Schlüssel. Wenn Odoo nach einem Scope fragt, wählen Sie RPC</li><li>Kopieren Sie den API-Schlüssel aus Odoo und fügen Sie ihn unten ein</li></ol>',
            persistentKeyNote:
                'Nur Odoo-Administrator*innen können „Persistent Key“ auswählen. Andere Benutzer*innen können höchstens 3 Monate auswählen, sodass ihr Schlüssel abläuft und sie sich mit einem neuen erneut verbinden müssen.',
            odooURL: 'Odoo-URL',
            odooURLHint: 'Zum Beispiel https://acme.odoo.com',
            invalidURL: 'Bitte geben Sie eine gültige Odoo-URL ein, z. B. https://acme.odoo.com',
            company: 'Unternehmen',
            companySelectDescription: 'Wählen Sie in Odoo das Unternehmen aus, aus dem Sie Daten importieren möchten.',
            noCompaniesFound: 'Keine Unternehmen gefunden',
            noCompaniesFoundDescription: 'Bitte fügen Sie in Odoo ein Unternehmen hinzu und synchronisieren Sie die Verbindung erneut',
            importDescription: 'Wählen Sie aus, welche Kodierungskonfigurationen aus Odoo importiert werden sollen.',
            accountTypesDescription: 'Ihre Odoo-Konten vom Typ Aufwand, Umlaufvermögen und Anlagevermögen werden als Kategorien importiert.',
            enableNewAccountsTitle: 'Neu importierte Konten aktivieren',
            enableNewAccountsDescription: 'Neue Odoo-Konten werden als Kategorien verfügbar sein.',
            analyticPlansImport: 'Odoo-Analysepläne, die Sie aktivieren, werden als Tags importiert',
        },
        zohoBooks: {
            organization: 'Zoho Books-Organisation',
            organizationSelectDescription: 'Wählen Sie die Organisation in Zoho Books aus, aus der Sie Daten importieren möchten.',
            noOrganizationsFound: 'Keine Organisationen gefunden',
            noOrganizationsFoundDescription: 'Bitte fügen Sie eine Organisation in Zoho Books hinzu und synchronisieren Sie die Verbindung erneut',
            multiLocationNotSupported: 'Organisationen mit mehreren Standorten werden noch nicht unterstützt',
            importDescription: 'Wählen Sie aus, welche Kodierungskonfigurationen aus Zoho Books importiert werden sollen.',
            accountTypesDescription: 'Ihre Zoho Books-Konten werden als Kategorien importiert.',
            enableNewAccountsTitle: 'Neu importierte Konten aktivieren',
            enableNewAccountsDescription: 'Neue Zoho Books-Konten werden als Kategorien verfügbar sein.',
            reportingTagsImport: 'Alle Zoho Books-Berichts-Tags werden als Tags importiert',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach Zoho Books exportiert werden.',
            exportReimbursable: {label: 'Erstattungsfähige Ausgaben exportieren als', values: {VENDOR_BILL: {label: 'Lieferantenrechnungen'}}},
            exportDate: {
                label: 'Rechnungsdatum des Lieferanten',
                description: 'Verwenden Sie dieses Datum beim Exportieren von Berichten nach Zoho Books.',
                values: {
                    LAST_EXPENSE: {label: 'Datum der letzten Ausgabe', description: 'Datum der jüngsten Ausgabe im Bericht.'},
                    REPORT_EXPORTED: {label: 'Exportdatum', description: 'Datum, an dem der Bericht nach Zoho Books exportiert wurde.'},
                    REPORT_SUBMITTED: {label: 'Eingereichtes Datum', description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.'},
                },
            },
            exportNonReimbursable: {label: 'Firmenkarten-Ausgaben exportieren als', values: {EXPENSE: {label: 'Ausgaben'}}},
            defaultCompanyCardVendor: {
                label: 'Standardanbieter für alle Firmenkarten',
                description: 'Wählen Sie einen Standard-Zoho Books-Anbieter für Ausgaben, die nicht automatisch zugeordnet werden.',
            },
            companyCardAccount: {label: 'Firmenkartenkonto', description: 'Wählen Sie aus, wohin Unternehmenskartentransaktionen exportiert werden sollen.'},
            exportToMultipleAccounts: 'Export in mehrere Konten konfigurieren',
            cardProgramAccount: {
                label: 'Kartenprogramm-Konto',
                description: 'Überschreiben Sie das Arbeitsbereichskonto für diese Kartenprogramme.',
                descriptionLevel2: 'Überschreiben Sie das Workspace-Konto für dieses Kartenprogramm.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle Programme verwenden das Standardkonto';
                    }
                    return {
                        one: `${count} Programm mit benutzerdefiniertem Konto`,
                        other: `${count} Programme mit benutzerdefinierten Konten`,
                    };
                },
            },
            cardAccount: {
                label: 'Konto pro Karte',
                description: 'Programm-Konto für einzelne Karten überschreiben.',
                descriptionLevel2: 'Programm-Konto für diese Karten überschreiben.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle Karten verwenden Programmkonten';
                    }
                    return {
                        one: `${count} Karte mit benutzerdefiniertem Konto`,
                        other: `${count} Karten mit benutzerdefinierten Konten`,
                    };
                },
            },
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in Zoho Books hinzu und synchronisieren Sie die Verbindung erneut',
            noAccountsFound: 'Keine Konten gefunden',
            noAccountsFoundDescription: 'Bitte fügen Sie Konten in Zoho Books hinzu und synchronisieren Sie die Verbindung erneut',
            autoSyncDescription: 'Zoho Books und Expensify automatisch jeden Tag synchronisieren. Berichte werden in Echtzeit synchronisiert.',
            accountingMethods: {
                label: 'Exportmethode',
                description: 'Wählen Sie, wann Ausgaben exportiert werden sollen.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Bargeld',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen werden nach endgültiger Genehmigung exportiert',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagen aus eigener Tasche werden beim Bezahlen exportiert',
                },
            },
            syncReimbursedReports: 'Erstattete Berichte synchronisieren',
            syncReimbursedReportsDescription: 'Wenn ein Bericht per ACH bezahlt wird, wird in diesem Konto eine Rechnungsauszahlung erzeugt.',
            billPaymentAccount: {label: 'Rechnungskonto', description: 'Wählen Sie das Verrechnungskonto, das Zoho Books gutschreibt, wenn Expensify eine Rechnung als bezahlt markiert.'},
            syncExpensifyCardSettlements: 'Abgleiche Expensify Karte-Abrechnungen',
            settlementAccount: {label: 'Expensify Karte-Verrechnungskonto', description: 'Wählen Sie Ihr Verrechnungskonto, und wir erstellen die Zahlung in Zoho Books.'},
            syncTravelBillingSettlements: 'Konsolidierte Travel-Billing-Abrechnungen synchronisieren',
            travelBillingSettlementAccount: {
                label: 'Konsolidiertes Abrechnungs­konto für Reiseabrechnungen',
                description: 'Wählen Sie Ihr Verrechnungskonto, und wir erstellen die Zahlung in Zoho Books.',
            },
            travelBillingPayableAccount: {label: 'Konsolidiertes Reisekosten-Abrechnungskreditorenkonto'},
        },
        businessCentral: {
            businessCentralSetup: 'Dynamics 365 Business Central-Einrichtung',
            prerequisitesTitle: 'Bevor Sie eine Verbindung herstellen …',
            followSteps: 'Befolgen Sie die Schritte in unserer Anleitung „How-to: Connect to Dynamics 365 Business Central“',
            enterCredentials: 'Geben Sie Ihre Dynamics 365 Business Central-Daten ein',
            helpArticle: `<muted-text>Lesen Sie diesen <a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">Hilfsartikel</a>, um diese Informationen zu finden.</muted-text>`,
            subsidiary: 'Tochtergesellschaft',
            subsidiarySelectDescription: 'Wählen Sie die Dynamics 365 Business Central-Tochtergesellschaft aus, die mit diesem Workspace synchronisiert werden soll.',
            noCompaniesFound: 'Keine Unternehmen gefunden',
            noCompaniesFoundDescription: 'Bitte fügen Sie ein Unternehmen in Dynamics 365 Business Central hinzu und synchronisieren Sie die Verbindung erneut',
            noVendorsFoundDescription: 'Bitte fügen Sie Lieferanten in Business Central hinzu und synchronisieren Sie die Verbindung erneut',
            importDescription: 'Wählen Sie, welche Buchungskonfigurationen aus Dynamics 365 Business Central importiert werden sollen.',
            items: 'Artikel',
            enableNewCategories: 'Neu importierte Kategorien aktivieren',
            exportDescription: 'Konfigurieren Sie, wie Expensify-Daten nach Dynamics 365 Business Central exportiert werden.',
            exportDate: {
                label: 'Transaktionsdatum',
                description: 'Verwenden Sie dieses Datum beim Exportieren von Berichten nach Dynamics 365 Business Central.',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Datum der letzten Ausgabe',
                        description: 'Datum der letzten im Bericht erfassten Ausgabe.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Exportdatum',
                        description: 'Datum, an dem der Bericht nach Dynamics 365 Business Central exportiert wurde.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Einreichungsdatum',
                        description: 'Datum, an dem der Bericht zur Genehmigung eingereicht wurde.',
                    },
                },
            },
            exportReimbursable: 'Erstattungsfähige Ausgaben exportieren als',
            exportNonReimbursable: 'Firmenkartenausgaben exportieren als',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: 'Fibu Buch.-Blatt',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: 'Einkaufsrechnungen',
            },
            reimbursableAccount: {
                label: 'Erstattungskonto',
                description: 'Wählen Sie aus, wohin erstattungsfähige Ausgaben exportiert werden.',
            },
            defaultCompanyCardVendor: {
                label: 'Standardanbieter für Firmenkarten',
                description: 'Wählen Sie einen standardmäßigen Dynamics 365 Business Central-Anbieter für Ausgaben, die nicht automatisch zugeordnet werden.',
            },
            companyCardAccount: {
                label: 'Firmenkartenkonto',
                description: 'Wählen Sie aus, wohin Firmenkartentransaktionen exportiert werden.',
            },
            exportToMultipleAccounts: 'Export in mehrere Konten konfigurieren',
            cardProgramAccount: {
                label: 'Kartenprogramm-Konto',
                description: 'Überschreiben Sie das Arbeitsbereichskonto für diese Kartenprogramme.',
                descriptionLevel2: 'Überschreiben Sie das Workspace-Konto für dieses Kartenprogramm.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle Programme verwenden das Standardkonto';
                    }
                    return {
                        one: `${count} Programm mit benutzerdefiniertem Konto`,
                        other: `${count} Programme mit benutzerdefinierten Konten`,
                    };
                },
            },
            cardAccount: {
                label: 'Konto pro Karte',
                description: 'Programm-Konto für einzelne Karten überschreiben.',
                descriptionLevel2: 'Programm-Konto für diese Karten überschreiben.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Alle Karten verwenden Programmkonten';
                    }
                    return {
                        one: `${count} Karte mit benutzerdefiniertem Konto`,
                        other: `${count} Karten mit benutzerdefinierten Konten`,
                    };
                },
            },
            paymentMethod: {
                label: 'Zahlungsform',
                description: 'Wählen Sie eine Zahlungsform für Einkaufsrechnungen, damit Dynamics 365 Business Central sie mit Ihrer Bank abgleichen kann.',
            },
            noBankAccountsFound: 'Keine Bankkonten gefunden',
            noBankAccountsFoundDescription: 'Bitte fügen Sie Bankkonten in Dynamics 365 Business Central hinzu und synchronisieren Sie die Verbindung erneut',
            noPaymentMethodsFound: 'Keine Zahlungsformen gefunden',
            noPaymentMethodsFoundDescription: 'Bitte fügen Sie Zahlungsformen in Dynamics 365 Business Central hinzu und synchronisieren Sie die Verbindung erneut',
            advanced: {
                autoSyncDescription: 'Dynamics 365 Business Central und Expensify automatisch jeden Tag synchronisieren. Berichte werden in Echtzeit synchronisiert.',
                accountingMethods: {
                    label: 'Exportmethode',
                    description: 'Wählen Sie, wann Ausgaben exportiert werden sollen.',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Periodenabgrenzung',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Bargeld',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Auslagen aus eigener Tasche werden nach endgültiger Genehmigung exportiert',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Auslagen aus eigener Tasche werden beim Bezahlen exportiert',
                    },
                },
                postingMode: {
                    label: 'Buchungsmodus',
                    description: 'Wählen Sie, ob Einträge automatisch gebucht werden oder zuerst manuell geprüft werden müssen.',
                    note: 'Hinweis: Expensify bucht jedes offene Buch.-Blatt im Fibu Buch.-Blattnamen, den Sie auf der Seite „Expensify Setup“ in Business Central ausgewählt haben, nicht nur die von Expensify erstellten. Verwenden Sie einen Buch.-Blattnamen nur für Expensify.',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: 'Erstellen und buchen',
                            description: 'Einträge beim Export automatisch im Hauptbuch buchen',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: 'Nur erstellen',
                            description: 'Einträge nach dem Export manuell in Dynamics 365 Business Central buchen',
                        },
                    },
                },
                autoCreateEntities: 'Mitarbeitende/Lieferanten automatisch erstellen',
                exportToNextOpenPeriod: 'In die nächste offene Periode exportieren',
                exportToNextOpenPeriodDescription:
                    'Wenn ein Bericht auf eine geschlossene Periode in Dynamics 365 Business Central datiert ist, wird er in die nächste offene Periode exportiert.',
                syncReimbursedReports: 'Erstattete Berichte synchronisieren',
                syncReimbursedReportsDescription: 'Wenn ein Bericht per ACH bezahlt wird, wird in diesem Konto eine allgemeine Journalzeile erzeugt.',
                reimbursementBankAccount: {
                    label: 'Zahlungskonto',
                    description: 'Wählen Sie aus, von wo Sie Rechnungen bezahlen möchten, und wir erstellen die Zahlung in Dynamics 365 Business Central.',
                },
                syncExpensifyCardSettlements: 'Expensify Karte-Abrechnungen synchronisieren',
                settlementsBankAccount: {
                    label: 'Verrechnungskonto der Expensify Karte',
                    description: 'Wählen Sie Ihr Verrechnungskonto aus, und wir erstellen die Zahlung in Dynamics 365 Business Central.',
                },
            },
            accountsDescription: 'Ihre Dynamics 365 Business Central-Konten werden als Kategorien importiert.',
            dimensionsImportAsTags: 'Alle Dimensionen aus Dynamics 365 Business Central werden als Tags importiert',
            customers: 'Kunden',
            projects: 'Projekte',
            projectsAndCustomersCannotBeEnabled: 'Projekte und Kunden können nicht aktiviert werden',
            projectsAndCustomersCannotBeEnabledDescription: 'Projekte und Kunden können nur aktiviert werden, wenn die Exportoption „Eingangsrechnung“ ist',
            enableNewCategoriesDescription: 'Neue Dynamics 365 Business Central-Konten werden als Kategorien verfügbar sein.',
        },
    },
    getAssistancePage: {
        title: 'Hilfe erhalten',
        subtitle: 'Wir sind hier, um dir den Weg zur Größe zu ebnen!',
        description: 'Wähle eine der folgenden Supportoptionen aus:',
        chatWithConcierge: 'Mit Concierge chatten',
        scheduleSetupCall: 'Einen Einrichtungstermin vereinbaren',
        scheduleACall: 'Anruf planen',
        questionMarkButtonTooltip: 'Holen Sie sich Unterstützung von unserem Team',
        exploreHelpDocs: 'Hilfedokumente durchsuchen',
        registerForWebinar: 'Webinar',
        onboardingHelp: 'Onboarding-Hilfe',
    },
    emojiPicker: {
        skinTonePickerLabel: 'Standard-Hautton ändern',
        headers: {
            frequentlyUsed: 'Häufig verwendet',
            smileysAndEmotion: 'Smileys & Emotion',
            peopleAndBody: 'Menschen & Körper',
            animalsAndNature: 'Tiere & Natur',
            foodAndDrink: 'Essen & Getränke',
            travelAndPlaces: 'Reisen & Orte',
            activities: 'Aktivitäten',
            objects: 'Objekte',
            symbols: 'Symbole',
            flags: 'Markierungen',
        },
        emojiNotSelected: 'Emoji nicht ausgewählt',
    },
    newRoomPage: {
        newRoom: 'Neuer Raum',
        groupName: 'Gruppenname',
        roomName: 'Raumname',
        visibility: 'Sichtbarkeit',
        restrictedDescription: 'Personen in deinem Arbeitsbereich können diesen Raum finden',
        privateDescription: 'Eingeladene Personen zu diesem Raum können ihn finden',
        publicDescription: 'Jede Person kann diesen Raum finden',
        public_announceDescription: 'Jede Person kann diesen Raum finden',
        createRoom: 'Raum erstellen',
        roomAlreadyExistsError: 'Ein Raum mit diesem Namen existiert bereits',
        roomNameReservedError: (reservedName: string) => `${reservedName} ist ein Standardraum in allen Arbeitsbereichen. Bitte wähle einen anderen Namen.`,
        roomNameInvalidError: 'Raumnamen dürfen nur Kleinbuchstaben, Zahlen und Bindestriche enthalten',
        pleaseEnterRoomName: 'Bitte gib einen Raumnamen ein',
        pleaseSelectWorkspace: 'Bitte wähle einen Workspace aus',
        renamedRoomAction: (oldName: string, newName: string, isExpenseReport: boolean, actorName?: string) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}umbenannt in „${newName}“ (zuvor „${oldName}“)` : `${actor}hat diesen Raum in „${newName}“ umbenannt (zuvor „${oldName}“)`;
        },
        roomRenamedTo: (newName: string) => `Raum in ${newName} umbenannt`,
        social: 'sozial',
        selectAWorkspace: 'Arbeitsbereich auswählen',
        growlMessageOnRenameError: 'Arbeitsbereichsraum kann nicht umbenannt werden. Bitte überprüfe deine Verbindung und versuche es erneut.',
        visibilityOptions: {
            restricted: 'Workspace',
            private: 'Privat',
            public: 'Öffentlich',
            public_announce: 'Öffentliche Ankündigung',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: 'Einreichen und schließen',
        submitAndApprove: 'Einreichen und Genehmigen',
        advanced: 'ERWEITERT',
        dynamicExternal: 'DYNAMISCH_EXTERN',
        smartReport: 'SMARTREPORT',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `Standard-Geschäftsbankkonto auf „${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}“ festlegen`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `hat das Standard-Geschäftsbankkonto „${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}“ entfernt`,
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
            `hat das standardmäßige Geschäftskonto auf „${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}“ geändert (zuvor „${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber}“)`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `hat die Firmenadresse in „${newAddress}“ geändert (zuvor „${previousAddress}“)` : `Firmenadresse auf „${newAddress}“ festlegen`,
        addApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `${approverName} (${approverEmail}) als Genehmiger:in für das Feld ${field} „${name}“ hinzugefügt`,
        deleteApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `${approverName} (${approverEmail}) als Genehmiger:in für das Feld ${field} „${name}“ entfernt`,
        updateApprovalRule: (field: string, name: string, newApproverEmail: string, newApproverName: string | undefined, oldApproverEmail: string, oldApproverName: string | undefined) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);
            return `Genehmigende Person für ${field} „${name}“ auf ${formatApprover(newApproverName, newApproverEmail)} geändert (zuvor ${formatApprover(oldApproverName, oldApproverEmail)})`;
        },
        addCategory: (categoryName: string) => `Kategorie „${categoryName}“ hinzugefügt`,
        deleteCategory: (categoryName: string) => `hat die Kategorie „${categoryName}“ entfernt`,
        updateCategory: (categoryName: string, oldValue: boolean) => `${oldValue ? 'deaktiviert' : 'aktiviert'} die Kategorie „${categoryName}“`,
        updateCategoryPayrollCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `die Lohnabrechnungscode-Nummer „${newValue}“ zur Kategorie „${categoryName}“ hinzugefügt`;
            }
            if (!newValue && oldValue) {
                return `hat den Lohnabrechnungscode „${oldValue}“ aus der Kategorie „${categoryName}“ entfernt`;
            }
            return `hat den Lohnabrechnungscode der Kategorie „${categoryName}“ in „${newValue}“ geändert (zuvor „${oldValue}“)`;
        },
        updateCategoryGLCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `hat den Hauptbuchcode „${newValue}” zur Kategorie „${categoryName}” hinzugefügt`;
            }
            if (!newValue && oldValue) {
                return `hat den Hauptbuchcode „${oldValue}“ aus der Kategorie „${categoryName}“ entfernt`;
            }
            return `hat den SKR-Code der Kategorie „${categoryName}“ in „${newValue}“ geändert (zuvor „${oldValue}“)`;
        },
        updateAreCommentsRequired: (categoryName: string, oldValue: boolean) => {
            return `die Beschreibung der Kategorie „${categoryName}“ zu ${!oldValue ? 'erforderlich' : 'nicht erforderlich'} geändert (zuvor ${!oldValue ? 'nicht erforderlich' : 'erforderlich'})`;
        },
        updateCategoryMaxExpenseAmount: (categoryName: string, newAmount?: string, oldAmount?: string) => {
            if (newAmount && !oldAmount) {
                return `hat einen maximalen Betrag von ${newAmount} zur Kategorie „${categoryName}“ hinzugefügt`;
            }
            if (oldAmount && !newAmount) {
                return `hat den Maximalbetrag von ${oldAmount} aus der Kategorie „${categoryName}“ entfernt`;
            }
            return `hat den Maximalbetrag der Kategorie „${categoryName}“ auf ${newAmount} geändert (zuvor ${oldAmount})`;
        },
        updateCategoryExpenseLimitType: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `hat den Grenztyp ${newValue} zur Kategorie „${categoryName}“ hinzugefügt`;
            }
            return `hat den Limittyp der Kategorie „${categoryName}“ in ${newValue} geändert (zuvor ${oldValue})`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `hat die Kategorie „${categoryName}“ aktualisiert, indem Belege auf ${newValue} geändert wurden`;
            }
            return `hat die Kategorie „${categoryName}“ zu ${newValue} geändert (zuvor ${oldValue})`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName: string, oldValue: string | undefined, newValue: string) => {
            if (!oldValue) {
                return `hat die Kategorie „${categoryName}“ aktualisiert, indem Einzelpostenbelege in ${newValue} geändert wurden`;
            }
            return `hat die Positionenbelege der Kategorie „${categoryName}“ auf ${newValue} geändert (zuvor ${oldValue})`;
        },
        setCategoryName: (oldName: string, newName: string) => `hat die Kategorie „${oldName}“ in „${newName}“ umbenannt`,
        setCategoryVisibility: (members: string, categories: string) => `hat ${members} so eingestellt, dass sie nur ${categories} sehen`,
        changedCategoryVisibility: (members: string, categories: string) => `hat ${members} so geändert, dass sie nur noch ${categories} sehen`,
        clearedCategoryVisibility: (members: string) => `${members} können jetzt alle Kategorien sehen`,
        quotedCategoryName: (categoryName: string) => `„${categoryName}“`,
        oneCategory: (categoryName: string) => `die Kategorie ${categoryName}`,
        someCategories: (categoryList: string) => `die ${categoryList} Kategorien`,
        everyone: 'alle',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 Kategorie',
            other: `${count} Kategorien`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 Mitglied',
            other: `${count} Mitglieder`,
        }),
        categoryVisibilityCategoriesList: (categoryList: string) => `Kategorien: ${categoryList}`,
        categoryVisibilityMembersList: (memberList: string) => `Mitglieder: ${memberList}`,
        categoryVisibilityReasonDeleted: ', da ihre einzige Kategorie gelöscht wurde. Aktualisieren Sie bei Bedarf ihre Kategoriesichtbarkeit.',
        categoryVisibilityReasonDisabled: ', da ihre einzige Kategorie deaktiviert war. Aktualisieren Sie bei Bedarf deren Kategoriesichtbarkeit.',
        updatedDescriptionHint: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!newValue) {
                return `hat den Beschreibungshinweis „${oldValue}“ aus der Kategorie „${categoryName}“ entfernt`;
            }
            return !oldValue
                ? `hat den Beschreibungshinweis „${newValue}“ zur Kategorie „${categoryName}“ hinzugefügt`
                : `hat den Hinweis zur Beschreibung der Kategorie „${categoryName}“ in „${newValue}“ geändert (zuvor „${oldValue}“)`;
        },
        updateTagListName: (oldName: string, newName: string) => `hat den Schlagwortlistennamen in „${newName}“ geändert (zuvor „${oldName}“)`,
        addTag: (tagListName: string, tagName?: string) => `den Tag „${tagName}“ zur Liste „${tagListName}“ hinzugefügt`,
        updateTagName: (tagListName: string, newName: string, oldName: string) =>
            `hat die Tag-Liste „${tagListName}“ aktualisiert, indem der Tag „${oldName}“ in „${newName}“ geändert wurde`,
        updateTagEnabled: (tagListName: string, tagName?: string, enabled?: boolean) => `${enabled ? 'aktiviert' : 'deaktiviert'} das Tag „${tagName}“ in der Liste „${tagListName}“`,
        deleteTag: (tagListName: string, tagName?: string) => `hat das Tag „${tagName}“ aus der Liste „${tagListName}“ entfernt`,
        deleteMultipleTags: (count?: string, tagListName?: string) => `„${count}“ Tags aus der Liste „${tagListName}“ entfernt`,
        updateTag: (tagListName: string, newValue: string, tagName: string, updatedField: string, oldValue?: string) => {
            if (oldValue) {
                return `hat das Tag „${tagName}“ in der Liste „${tagListName}“ aktualisiert, indem das Feld ${updatedField} auf „${newValue}“ geändert wurde (zuvor „${oldValue}“)`;
            }
            return `hat das Tag „${tagName}“ in der Liste „${tagListName}“ aktualisiert, indem ein(e) ${updatedField} mit dem Wert „${newValue}“ hinzugefügt wurde`;
        },
        updateCustomUnit: (customUnitName: string, newValue: string, oldValue: string, updatedField: string) =>
            `hat ${updatedField} der benutzerdefinierten Einheit ${customUnitName} von „${oldValue}“ auf „${newValue}“ geändert`,
        updateCustomUnitTaxEnabled: (newValue: boolean) => `${newValue ? 'aktiviert' : 'deaktiviert'} Steuerverfolgung bei Entfernungsraten`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `${customUnitName}-Satz „${rateName}“ hinzugefügt`,
        updatedCustomUnitRate: (customUnitName: string, customUnitRateName: string, updatedField: string, newValue: string, oldValue: string) =>
            `hat den Satz des/der ${customUnitName} ${updatedField} „${customUnitRateName}“ auf „${newValue}“ geändert (zuvor „${oldValue}“)`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `hat den Steuersatz für den Distanzsatz „${customUnitRateName}“ auf „${newTaxRate}“ geändert (zuvor „${oldTaxRate}“)`;
            }
            return `hat den Steuersatz „${newTaxRate}“ zum Entfernungssatz „${customUnitRateName}“ hinzugefügt`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName: string, newValue: number, oldValue?: number) => {
            if (oldValue !== undefined) {
                return `hat den erstattungsfähigen Steueranteil im Distanzsatz „${customUnitRateName}“ auf „${newValue}%“ geändert (zuvor „${oldValue}%“)`;
            }
            return `eine steuerlich rückforderbare Komponente von „${newValue}%“ zum Distanzsatz „${customUnitRateName}“ hinzugefügt`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `hat den ${customUnitName}-Satz „${oldValue}“ in „${newValue}“ umbenannt`,
        updatedCustomUnitRateEnabled: (customUnitName: string, customUnitRateName: string, newValue: boolean) => {
            return `${newValue ? 'aktiviert' : 'deaktiviert'} den ${customUnitName}-Satz „${customUnitRateName}“`;
        },
        deleteCustomUnitRate: (customUnitName: string, rateName: string) => `hat den „${customUnitName}“-Satz „${rateName}“ entfernt`,
        updateReportFieldDefaultValue: (defaultValue?: string, fieldName?: string) => `Standardwert des Berichts­feldes „${fieldName}“ auf „${defaultValue}“ festlegen`,
        addedReportFieldOption: (fieldName: string, optionName: string) => `die Option „${optionName}“ zum Berichtsfeld „${fieldName}“ hinzugefügt`,
        removedReportFieldOption: (fieldName: string, optionName: string) => `hat die Option „${optionName}“ aus dem Berichtsfeld „${fieldName}“ entfernt`,
        updateReportFieldOptionDisabled: (fieldName: string, optionName: string, optionEnabled: boolean) =>
            `${optionEnabled ? 'aktiviert' : 'deaktiviert'} die Option „${optionName}“ für das Berichtsfeld „${fieldName}“`,
        updateReportFieldAllOptionsDisabled: (fieldName: string, optionName: string, allEnabled: boolean, toggledOptionsCount?: number) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? 'aktiviert' : 'deaktiviert'} alle Optionen für das Berichtsfeld „${fieldName}“`;
            }
            return `${allEnabled ? 'aktiviert' : 'deaktiviert'} die Option „${optionName}“ für das Berichtsfeld „${fieldName}“, wodurch alle Optionen ${allEnabled ? 'aktiviert' : 'deaktiviert'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `${fieldType}-Berichts-Feld „${fieldName}“ entfernt`,
        preventSelfApproval: (oldValue: string, newValue: string) =>
            `aktualisierte „Selbstgenehmigung verhindern“ auf „${newValue === 'true' ? 'Aktiviert' : 'Deaktiviert'}“ (zuvor „${oldValue === 'true' ? 'Aktiviert' : 'Deaktiviert'}“)`,
        updateMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `monatliches Berichtsabgabedatum auf „${newValue}“ festlegen`;
            }
            return `hat das Einreichungsdatum des Monatsberichts auf „${newValue}“ aktualisiert (zuvor „${oldValue}“)`;
        },
        updateDefaultBillable: (oldValue: string, newValue: string) => `„Spesen an Kunden weiterberechnen“ wurde auf „${newValue}“ aktualisiert (zuvor „${oldValue}“)`,
        changedCustomReportNameFormula: (oldValue: string, newValue: string) => `hat die Formel für den benutzerdefinierten Berichtsnamen in „${newValue}“ geändert (zuvor „${oldValue}“)`,
        renamedWorkspaceNameAction: (oldName: string, newName: string) => `hat den Namen dieses Workspaces zu „${newName}“ geändert (zuvor „${oldName}“)`,
        updateDefaultReimbursable: (oldValue: string, newValue: string) => `„Standard für Barausgaben“ auf „${newValue}“ aktualisiert (zuvor „${oldValue}“)`,
        updateDefaultTitleEnforced: (value: boolean) => `„Standard-Berichtstitel erzwingen“ aktiviert ${value ? 'an' : 'aus'}`,
        updateWorkspaceDescription: (newDescription: string, oldDescription: string) =>
            !oldDescription
                ? `setze die Beschreibung dieses Arbeitsbereichs auf „${newDescription}“`
                : `hat die Beschreibung dieses Arbeitsbereichs auf „${newDescription}“ aktualisiert (zuvor „${oldDescription}“)`,
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join('und');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} and ${submittersNames.at(-1)}`;
            }
            return {
                one: `hat dich aus dem Genehmigungsworkflow und dem Ausgabenchat von ${joinedNames} entfernt. Zuvor eingereichte Berichte bleiben in deinem Posteingang zur Genehmigung verfügbar.`,
                other: `hat Sie aus den Genehmigungs-Workflows und Spesen-Chats von ${joinedNames} entfernt. Zuvor eingereichte Berichte bleiben in Ihrem Posteingang zur Genehmigung verfügbar.`,
            };
        },
        demotedFromWorkspace: (policyName: string, oldRole: string, newRole: string) =>
            `hat Ihre Rolle in ${policyName} von ${oldRole} zu ${newRole} geändert. Sie wurden aus allen Einreicher-Spesen-Chats entfernt, außer aus Ihrem eigenen.`,
        updatedWorkspaceCurrencyAction: (oldCurrency: string, newCurrency: string) => `Standardwährung auf ${newCurrency} aktualisiert (zuvor ${oldCurrency})`,
        updatedWorkspaceFrequencyAction: (oldFrequency: string, newFrequency: string) => `die automatische Berichtshäufigkeit auf „${newFrequency}“ aktualisiert (zuvor „${oldFrequency}“)`,
        updateApprovalMode: (newValue: string, oldValue?: string) => `hat den Genehmigungsmodus auf „${newValue}“ aktualisiert (zuvor „${oldValue}“)`,
        archivedWorkspace: 'diesen Workspace archiviert',
        unarchivedWorkspace: 'hat diesen Workspace aus dem Archiv genommen',
        upgradedWorkspace: 'hat diesen Workspace auf den Control-Tarif hochgestuft',
        forcedCorporateUpgrade: `Dieser Workspace wurde auf den Control-Tarif hochgestuft. Klicken Sie <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">hier</a> für weitere Informationen.`,
        downgradedWorkspace: 'hat diesen Workspace auf den Collect-Tarif heruntergestuft',
        updatedAuditRate: (oldAuditRate: number, newAuditRate: number) =>
            `hat die Rate der Berichte, die zufällig zur manuellen Genehmigung zugewiesen werden, auf ${Math.round(newAuditRate * 100)}% geändert (zuvor ${Math.round(oldAuditRate * 100)}%)`,
        updatedManualApprovalThreshold: (oldLimit: string, newLimit: string) => `hat das manuelle Genehmigungslimit für alle Ausgaben auf ${newLimit} geändert (zuvor ${oldLimit})`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Kategorien`;
                case 'tags':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Tags`;
                case 'workflows':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'}-Workflows`;
                case 'distance rates':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Entfernungssätze`;
                case 'accounting':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Buchhaltung`;
                case 'Expensify Cards':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Expensify Karten`;
                case 'travel invoicing':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Konsolidierte Reisekostenabrechnung`;
                case 'company cards':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Firmenkarten`;
                case 'invoicing':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Rechnungsstellung`;
                case 'per diem':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Tagegeld`;
                case 'receipt partners':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Belegpartner`;
                case 'rules':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Regeln`;
                case 'tax tracking':
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} Steuerverfolgung`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? 'eingeschaltet' : 'deaktiviert'} erfordern GPS oder Karteneingabe für Entfernungsraten`;
                default:
                    return `${enabled ? 'aktiviert' : 'deaktiviert'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `${enabled ? 'aktiviert' : 'deaktiviert'} Teilnehmenden-Tracking`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? 'aktiviert' : 'deaktiviert'} automatisch bezahlte genehmigte Berichte`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `automatisch bezahlte genehmigte Berichte auf den Schwellenwert „${newLimit}“ festlegen`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) =>
            `hat den Schwellenwert für automatisch bezahlte genehmigte Berichte auf „${newLimit}“ geändert (zuvor „${oldLimit}“)`,
        removedAutoPayApprovedReportsLimit: 'den Schwellenwert für automatisch zu zahlende genehmigte Berichte entfernt',
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover
                ? `hat die standardmäßige genehmigende Person in ${newApprover} geändert (zuvor ${previousApprover})`
                : `hat die* Standardgenehmiger*in auf ${newApprover} geändert`,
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
            let text = `den Genehmigungsworkflow für ${members} geändert, damit Berichte an ${approver} eingereicht werden`;
            if (wasDefaultApprover && previousApprover) {
                text += `(bisherige*r Standardgenehmigende*r ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(zuvor Standardgenehmiger)';
            } else if (previousApprover) {
                text += `(zuvor ${previousApprover})`;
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
                ? `hat den Genehmigungsworkflow für ${members} geändert, damit Berichte an den Standardgenehmigenden ${approver} eingereicht werden`
                : `hat den Genehmigungs-Workflow für ${members} geändert, damit diese Berichte an die Standardgenehmiger:in einreichen`;
            if (wasDefaultApprover && previousApprover) {
                text += `(bisherige*r Standardgenehmigende*r ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(zuvor Standardgenehmiger)';
            } else if (previousApprover) {
                text += `(zuvor ${previousApprover})`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `hat den Genehmigungsworkflow für ${approver} geändert, um genehmigte Berichte an ${forwardsTo} weiterzuleiten (zuvor weitergeleitet an ${previousForwardsTo})`
                : `hat den Genehmigungsworkflow für ${approver} geändert, sodass genehmigte Berichte an ${forwardsTo} weitergeleitet werden (zuvor endgültig genehmigte Berichte)`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `den Genehmigungsworkflow für ${approver} geändert, um das Weiterleiten genehmigter Berichte zu stoppen (zuvor weitergeleitet an ${previousForwardsTo})`
                : `den Genehmigungsworkflow für ${approver} geändert, damit genehmigte Berichte nicht mehr weitergeleitet werden`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `hat den Firmennamen der Rechnung in „${newValue}“ geändert (zuvor „${oldValue}“)` : `setze den Rechnungsfirmennamen auf „${newValue}“`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `hat die Unternehmenswebsite der Rechnung in „${newValue}“ geändert (zuvor „${oldValue}“)` : `Rechnungsunternehmens-Website auf „${newValue}“ festlegen`,
        changedReimburser: (newReimburser: string, previousReimburser?: string) =>
            previousReimburser
                ? `hat die/den autorisierte:n Zahler:in in „${newReimburser}“ geändert (zuvor „${previousReimburser}“)`
                : `den/die autorisierte/n Zahler/in in „${newReimburser}“ geändert`,
        updateReimbursementEnabled: (enabled: boolean) => `${enabled ? 'aktiviert' : 'deaktiviert'} Rückerstattungen`,
        updateCustomTaxName: (oldName: string, newName: string) => `benutzerdefinierten Steuernamen in „${newName}" geändert (zuvor „${oldName}")`,
        updateCurrencyDefaultTax: (oldName: string, newName: string) => `Standard-Steuerbetrag der Workspace-Währung auf „${newName}" geändert (zuvor „${oldName}")`,
        updateForeignCurrencyDefaultTax: (oldName: string, newName: string) => `den Standardsteuersatz für Fremdwährungen in „${newName}" geändert (zuvor „${oldName}")`,
        addTax: (taxName: string) => `die Steuer „${taxName}" hinzugefügt`,
        deleteTax: (taxName: string) => `hat die Steuer „${taxName}“ entfernt`,
        updateTax: (oldValue?: string | boolean | number, taxName?: string, updatedField?: string, newValue?: string | boolean | number) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `hat die Steuer „${oldValue}“ in „${newValue}“ umbenannt`;
                }
                case 'code': {
                    return `hat den Steuerschlüssel für „${taxName}“ von „${oldValue}“ in „${newValue}“ geändert`;
                }
                case 'rate': {
                    return `hat den Steuersatz für „${taxName}“ von „${oldValue}“ auf „${newValue}“ geändert`;
                }
                case 'enabled': {
                    return `${oldValue ? 'deaktiviert' : 'aktiviert'} die Steuer „${taxName}“`;
                }
                default: {
                    return '';
                }
            }
        },
        setReceiptRequiredAmount: (newValue: string) => `Belegpflichtigen Betrag auf „${newValue}“ festlegen`,
        changedReceiptRequiredAmount: (oldValue: string, newValue: string) => `Belegpflichtbetrag auf „${newValue}“ geändert (zuvor „${oldValue}“)`,
        removedReceiptRequiredAmount: (oldValue: string) => `Belegpflichtigen Betrag entfernt (zuvor „${oldValue}”)`,
        setItemizedReceiptRequiredAmount: (newValue: string) => `Betrag für Pflicht zur Einzelauflistung auf „${newValue}” festgelegt`,
        changedItemizedReceiptRequiredAmount: (oldValue: string, newValue: string) => `erforderlichen Betrag des aufgeschlüsselten Belegs auf „${newValue}” geändert (zuvor „${oldValue}”)`,
        removedItemizedReceiptRequiredAmount: (oldValue: string) => `Betrag für obligatorische Einzelpostenbelege entfernt (zuvor „${oldValue}”)`,
        setMaxExpenseAmount: (newValue: string) => `maximalen Ausgabenbetrag auf „${newValue}“ festlegen`,
        changedMaxExpenseAmount: (oldValue: string, newValue: string) => `hat den maximalen Ausgabenbetrag auf „${newValue}“ geändert (zuvor „${oldValue}“)`,
        removedMaxExpenseAmount: (oldValue: string) => `maximale Ausgabenhöhe entfernt (zuvor „${oldValue}“)`,
        setMaxExpenseAge: (newValue: string) => `maximales Ausgabenalter auf „${newValue}“ Tage festlegen`,
        changedMaxExpenseAge: (oldValue: string, newValue: string) => `maximales Ausgabenalter auf „${newValue}“ Tage geändert (zuvor „${oldValue}“)`,
        updateCategories: (count: number) => `${count} Kategorien aktualisiert`,
        updateTagList: (tagListName: string) => `Tags in der Liste „${tagListName}“ aktualisiert`,
        updateTagListRequired: (tagListsName: string, isRequired: boolean) => `Tag-Liste „${tagListsName}“ in ${isRequired ? 'erforderlich' : 'nicht erforderlich'} geändert`,
        importTags: 'Tags aus einer Tabelle importiert',
        deletedAllTags: 'alle Tags gelöscht',
        updateCustomUnitDefaultCategory: (customUnitName: string, newValue?: string, oldValue?: string) =>
            `hat die Standardkategorie für ${customUnitName} in „${newValue}“ geändert ${oldValue ? `(zuvor „${oldValue}“)` : ''}`,
        importCustomUnitRates: (customUnitName: string) => `importierte Preise für benutzerdefinierte Einheit „${customUnitName}“`,
        updateCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, customUnitSubRateName: string, oldValue: string, newValue: string, updatedField: string) =>
            `hat Tarif „${customUnitName}“ mit Satz „${customUnitRateName}“ und Untersatz „${customUnitSubRateName}“ ${updatedField} auf „${newValue}“ geändert (zuvor „${oldValue}“)`,
        removedCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, removedSubRateName: string) =>
            `entfernte „${customUnitName}“-Rate „${customUnitRateName}“ Unterrate „${removedSubRateName}“`,
        addBudget: (frequency: string, entityName: string, entityType: string, shared?: string, individual?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `mit Benachrichtigungsschwelle von „${notificationThreshold}%“` : '';
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `${frequency} individuelles Budget „${individual}“ und ${frequency} gemeinsames Budget „${shared}“${thresholdSuffix} zum/zur ${entityType} „${entityName}“ hinzugefügt`;
            }
            if (typeof individual !== 'undefined') {
                return `${frequency} individuelles Budget von „${individual}“${thresholdSuffix} zum ${entityType} „${entityName}“ hinzugefügt`;
            }
            return `${frequency} gemeinsames Budget „${shared}“${thresholdSuffix} zum ${entityType} „${entityName}“ hinzugefügt`;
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
                changesList.push(`Budgetfrequenz auf „${newFrequency}“ geändert (zuvor „${oldFrequency}“)`);
            }
            if (sharedChanged) {
                changesList.push(`hat das gesamte Arbeitsbereichsbudget auf „${newShared}“ geändert (zuvor „${oldShared}“)`);
            }
            if (individualChanged) {
                changesList.push(`individuelles Budget auf „${newIndividual}“ geändert (zuvor „${oldIndividual}“)`);
            }
            if (thresholdChanged) {
                changesList.push(`Benachrichtigungsschwelle auf „${newNotificationThreshold}%“ geändert (zuvor „${oldNotificationThreshold}%“)`);
            }
            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `Budget für ${entityType} „${entityName}“ aktualisiert`;
            }
            if (changesList.length === 1) {
                if (frequencyChanged) {
                    return `Budgetfrequenz für ${entityType} „${entityName}“ auf „${newFrequency}“ geändert (zuvor „${oldFrequency}“)`;
                }
                if (sharedChanged) {
                    return `Gesamtarbeitsbereichsbudget für den ${entityType} „${entityName}“ auf „${newShared}“ geändert (zuvor „${oldShared}“)`;
                }
                if (individualChanged) {
                    return `hat das individuelle Budget für den/die/das ${entityType} „${entityName}“ auf „${newIndividual}“ geändert (zuvor „${oldIndividual}“)`;
                }
                return `Benachrichtigungsschwelle für ${entityType} „${entityName}“ auf „${newNotificationThreshold}%“ geändert (zuvor „${oldNotificationThreshold}%“)`;
            }
            return `Budget für ${entityType} „${entityName}“ aktualisiert: ${changesList.join('; ')}`;
        },
        deleteBudget: (entityType: string, entityName: string, frequency?: string, individual?: string, shared?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `mit Benachrichtigungsschwelle von „${notificationThreshold}%“` : '';
            if (shared && individual) {
                return `hat ${frequency} gemeinsames Budget von „${shared}“ und individuelles Budget von „${individual}“${thresholdSuffix} aus dem/der ${entityType} „${entityName}“ entfernt`;
            }
            if (shared) {
                return `${frequency} geteiltes Budget „${shared}“${thresholdSuffix} aus dem ${entityType} „${entityName}“ entfernt`;
            }
            if (individual) {
                return `${frequency} individuelles Budget von „${individual}“${thresholdSuffix} aus dem/der ${entityType} „${entityName}“ entfernt`;
            }
            return `Budget aus dem ${entityType} „${entityName}“ entfernt`;
        },
        updatedTimeEnabled: (enabled?: boolean) => {
            return `${enabled ? 'aktiviert' : 'deaktiviert'} Zeiterfassung`;
        },
        updatedTimeRate: (newRate?: string, oldRate?: string) => {
            return `Stundensatz auf „${newRate}“ geändert (zuvor „${oldRate}“)`;
        },
        addedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `„${prohibitedExpense}“ zu verbotenen Ausgaben hinzugefügt`,
        removedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `„${prohibitedExpense}“ aus verbotenen Ausgaben entfernt`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `hat den Bürostandort „${name}“ (${address}) hinzugefügt`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `hat den Bürostandort „${oldName}“ in „${newName}“ umbenannt`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `hat die Adresse des Bürostandorts „${name}“ in „${newAddress}“ geändert (zuvor „${oldAddress}“)`,
            setAsPrimary: ({name}: {name: string}) => `Legen Sie den Bürositz „${name}“ als primär fest`,
            setCompanyAddressAsPrimary: 'Firmenadresse als primär festlegen',
            removed: ({name}: {name: string}) => `hat den Bürostandort „${name}“ entfernt`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `hat den Bürostandort von ${displayName} in ${officeLocation} geändert (zuvor ${previousOfficeLocation})`,
            quotedName: ({name}: {name: string}) => `„${name}“`,
            companyAddress: 'die Firmenadresse',
            primaryOffice: 'das Hauptbüro',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `Standard-Arbeitsmodell auf ${arrangement} festlegen`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) =>
                `hat die standardmäßige Arbeitsregelung in ${arrangement} geändert (zuvor ${previousArrangement})`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) => `Ausschluss von Arbeitswegen in eine feste Entfernung pro Abrechnung geändert (zuvor ${previousMethod})`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) => `Ausschluss von Pendelstrecken geändert, um nach Wohnort und Büro zu berechnen (zuvor ${previousMethod})`,
            previousMethod: {disabled: 'Arbeitswege nicht ausschließen', fixedDistance: 'Feste Entfernung pro Antrag', homeAndOffice: 'Zuhause und Büro'},
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `feste Entfernungsausschlussgrenze von ${formattedDistance} pro Abrechnung festlegen`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `Feste Streckenausschlussgrenze auf ${formattedNewDistance} pro Antrag geändert (zuvor ${formattedOldDistance})`,
            disabled: 'Pendlerfahrten für Entfernungsvergütung ausschließen deaktiviert',
        },
        updatedReimbursementChoice: (newReimbursementChoice: string, oldReimbursementChoice: string) =>
            `Erstattungmethode zu „${newReimbursementChoice}“ geändert (vorher „${oldReimbursementChoice}“)`,
        setAutoJoin: ({enabled}: {enabled: boolean}) => `${enabled ? 'aktiviert' : 'deaktiviert'} Vorabgenehmigung von Arbeitsbereich-Beitrittsanfragen`,
        updatedDefaultTitle: (newDefaultTitle: string, oldDefaultTitle: string) => `benutzerdefinierte Berichtstitelformel in „${newDefaultTitle}“ geändert (zuvor „${oldDefaultTitle}“)`,
        updatedOwnership: (oldOwnerEmail: string, oldOwnerName: string, policyName: string) => `hat die Inhaberschaft von ${policyName} von ${oldOwnerName} (${oldOwnerEmail}) übernommen`,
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
            `Achtung! Dieser Workspace hat ein ${budgetFrequency}-Budget von „${budgetAmount}“ für den/die/das ${budgetTypeForNotificationMessage} „${budgetName}“. ${userEmail} liegt derzeit bei ${approvedReimbursedClosedSpend}, was über ${thresholdPercentage}% des Budgets liegt. Außerdem warten ${awaitingApprovalSpend} noch auf Genehmigung und ${unsubmittedSpend} wurden noch nicht eingereicht, für insgesamt ${totalSpend}.${summaryLink ? `<a href="${summaryLink}">Hier ist ein Bericht</a> mit all diesen Ausgaben für Ihre Unterlagen!` : ''}`,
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
            `Achtung! Dieser Workspace hat ein ${budgetFrequency}-Budget von „${budgetAmount}“ für den ${budgetTypeForNotificationMessage} „${budgetName}“. Du liegst derzeit bei ${approvedReimbursedClosedSpend}, was über ${thresholdPercentage}% des Budgets liegt. Außerdem warten ${awaitingApprovalSpend} auf Genehmigung und ${unsubmittedSpend} wurden noch nicht eingereicht, für insgesamt ${totalSpend}. ${summaryLink ? `<a href="${summaryLink}">Hier ist ein Bericht</a> mit all diesen Ausgaben für Ihre Unterlagen!` : ''}`,
        removedMaxExpenseAge: (oldValue: string) => `maximales Spesenalter entfernt (zuvor „${oldValue}“ Tage)`,
        addedCardFeed: (feedName: string) => `Kartenfeed „${feedName}“ hinzugefügt`,
        removedCardFeed: (feedName: string) => `Kartenfeed „${feedName}“ entfernt`,
        renamedCardFeed: (newName: string, oldName: string) => `Kartenfeed in „${newName}“ umbenannt (zuvor „${oldName}“)`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `hat ${email} ${feedName ? `„${feedName}" ` : ''}Firmenkreditkarte mit der Endziffer ${cardLastFour} zugewiesen`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `nicht zugewiesene ${feedName ? `„${feedName}" ` : ''}Firmenkarte ${email}, endet auf ${cardLastFour}`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) =>
            `${enabled ? 'aktiviert' : 'deaktiviert'} Karteninhaber:innen können Kartentransaktionen für Kartenfeed „${feedName}“ löschen`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `Kartenfeed-Tag für das Abrechnungsperiodenende von „${feedName}“ geändert${newValue ? ` in „${newValue}“` : ''}${previousValue ? ` (zuvor „${previousValue}“)` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `hat die Einstellung „Erstattungsfähig“ des Kartenfeeds "${feedName}"${newValue ? ` zu "${newValue}"` : ''}${previousValue ? ` (zuvor "${previousValue}")` : ''}`,
        addedReportField: (fieldType: string, fieldName?: string, defaultValue?: string) =>
            `${fieldType}-Berichtsfeld „${fieldName}“${defaultValue ? ` mit Standardwert „${defaultValue}“` : ''} hinzugefügt`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `hat die Standardausgabenkategorie für „${mccGroupName}“ in „${newCategory}“ geändert (zuvor „${oldCategory}“)`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `${enabled ? 'aktiviert' : 'deaktiviert'} die Anforderung für Firmenkartenkäufe`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) => (title ? `hat die Agentenregel „${title}“ hinzugefügt: ${prompt}` : `hat eine Agentenregel hinzugefügt: ${prompt}`),
            updated: ({title, prompt}: {title: string; prompt: string}) =>
                title ? `hat die Agentenregel „${title}“ aktualisiert zu: ${prompt}` : `hat eine Agentenregel aktualisiert zu: ${prompt}`,
            deleted: ({title}: {title: string}) => (title ? `hat die Agentenregel „${title}“ entfernt` : 'hat eine Agentenregel entfernt'),
        },
        addedRule: 'hat eine Regel hinzugefügt',
        updatedRule: 'eine Regel aktualisiert',
        removedRule: 'hat eine Regel entfernt',
        expensifyCardRule: {
            actionVerb: {block: 'blockiert', allow: 'erlaubt'},
            amountOperator: {over: 'über', under: 'unter'},
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `Beträge ${operator} ${amount}`,
            theCard: 'die Karte',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 Karte',
                other: `${count} Karten`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` auf ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `Ausgaberegel von ${cards} entfernt`,
            restrictionVerb: {block: 'Block', allow: 'nur zulassen'},
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) => `Ausgaberegel von ${fromAction} zu ${toAction} auf ${cards} geändert`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'Ausgaberegel auf 1 weitere Karte angewendet',
                    other: `Ausgaberegel auf ${count} weitere Karten angewendet`,
                }),
                phraseVerb: {added: 'hinzugefügt', removed: 'entfernt', changed: 'geändert', set: 'festlegen', applied: 'Angewendet'},
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} Händler: „${value}“` : `Händler: „${value}“`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `„${value}“`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} Händler von „${oldValue}“ in „${newValue}“ geändert` : `Händler von „${oldValue}“ zu „${newValue}“`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) =>
                    adjective !== '' ? `${adjective} Ausgabenkategorie „${value}“` : `Ausgabenkategorie „${value}“`,
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `„${value}“`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `Ausgabenkategorie (${adjective}) von „${oldValue}“ in „${newValue}“ geändert` : `Ausgabenkategorie von „${oldValue}“ zu „${newValue}“`,
                bodyMaxAmount: 'Höchstbetrag',
                bodyMaxAmountSet: ({value}: {value: string}) => `Maximalbetrag bis ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `Maximalbetrag von ${oldValue} auf ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'Ausgabenregel für 1 zusätzliche Karte',
                    other: `Ausgabenregel für ${count} zusätzliche Karten`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `Ausgaberegel von ${cards}`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${content} auf ${cards}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `${content} von ${cards}`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} Währung „${value}“` : `Währung „${value}“`),
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} Währung von „${oldValue}“ zu „${newValue}“` : `Währung von „${oldValue}“ zu „${newValue}“`,
                bodyCurrencyRestriction: 'die Währungsbeschränkung',
            },
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `Währungen ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `Währungen, die nicht in ${currencies} sind`,
        },
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `hat den Standardsteuersatz der Kategorie „${categoryName}“ auf „${newTax}“ geändert (zuvor „${oldTax}“)`,
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `„${rateName}“-Satz von ${rateValue} hinzugefügt`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) => `„${rateName}“-Satz von ${rateValue} hinzugefügt, gültig ab ${startDate}`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `„${rateName}“-Satz von ${rateValue} hinzugefügt, gültig bis ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `hat den Tarif „${rateName}“ mit ${rateValue} hinzugefügt, gültig vom ${startDate} bis ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `, mit ${taxReclaimableAmount} erstattungsfähiger Steuer unter „${taxRateName}“`,
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) =>
            `hat den Entfernungs­tarif „${rateName}“ aktualisiert, sodass er für ${newDateRange} gilt (zuvor ${oldDateRange})`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `ab dem ${date}`,
        customUnitRateDateRangeUntilEnd: (date: string) => `bis ${date}`,
        customUnitRateDateRangeAllDates: () => `für alle Daten`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `Übersicht von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `Währung von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `Mitglieder von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 Berichtsfeld von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
                other: (count: number) => `${count} Berichtsfelder von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `Buchhaltungseinstellungen von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) => `Einstellungen für Belegpartner von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `HR-Einstellungen von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 Kategorie von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
                other: (count: number) => `${count} Kategorien von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 Tag von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
                other: (count: number) => `${count} Tags von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 Steuersatz aus <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
                other: (count: number) => `${count} Steuersätze von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) => `Zeiterfassungseinstellungen von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `Workflows von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `Kopierte Regeln von <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 Händlerregel von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
                other: (count: number) => `${count} Händlerregeln von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 Entfernungssatz aus <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
                other: (count: number) => `${count} Entfernungssätze aus <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 Pauschale von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
                other: (count: number) => `${count} Pauschalsätze pro Tag von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `Rechnungseinstellungen von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `Reiseeinstellungen von <a href="${sourcePolicyURL}">${sourcePolicyName}</a> kopiert`,
        },
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? 'aktiviert' : 'deaktiviert'} die automatische Kategorisierung neuer Ausgaben`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? 'aktiviert' : 'deaktiviert'} die Anforderung zur Ausgabenkategorisierung`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? 'aktiviert' : 'deaktiviert'} die Anforderung zur Ausgaben-Taggierung`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `hat die Einstellung für die Währungsumrechnungsgebühr auf „${preferenceLabel}“ aktualisiert`,
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `hat die Kategorie „${categoryName}“ für Teilnehmende auf ${newValue ? 'erforderlich' : 'nicht erforderlich'} geändert (zuvor ${newValue ? 'nicht erforderlich' : 'erforderlich'})`;
        },
        updatedAutoHarvesting: (enabled: boolean) => `${enabled ? 'aktiviert' : 'deaktiviert'} Einreichungen`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `hat Ihren Anzeigenamen in ${newName} geändert (zuvor „${oldName}“). <a href="${editProfileURL}">Im Profil bearbeiten</a>`,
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
                ? `hat den Genehmigungsworkflow für ${member} geändert, um Berichte über ${limit} an ${approver} weiterzuleiten`
                : `Legen Sie den Genehmigungsworkflow für ${member} so fest, dass Berichte über ${limit} an ${approver} weitergeleitet werden`;
            if (previousApprover && previousLimit) {
                text += ` (zuvor weitergeleitete Berichte über ${previousLimit} an ${previousApprover})`;
            } else if (previousApprover) {
                text += ` (zuvor weitergeleitet an ${previousApprover})`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `hat den Genehmigungsworkflow für ${member} geändert, um das Weiterleiten von Berichten über ${previousLimit} zu stoppen (zuvor weitergeleitet an ${previousApprover})`
                : `hat den Genehmigungs-Workflow für ${member} so geändert, dass Berichte über ${previousLimit} nicht mehr weitergeleitet werden`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `hat den Genehmigungsworkflow für ${member} geändert, um Berichte über ${limit} weiterzuleiten (zuvor ${previousLimit})`,
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `hat die Arbeitsregelung von ${displayName} auf ${newArrangement} geändert (zuvor ${oldArrangement})`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `hat die standardmäßige Arbeitsregelung in ${newArrangement} geändert (zuvor ${oldArrangement})`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? 'hat das Spesenrichtliniendokument ersetzt' : 'hat ein Ausgaberichtliniendokument hinzugefügt';
            return overviewURL ? `${message} in <a href="${overviewURL}">Arbeitsbereich &gt; Übersicht</a>` : message;
        },
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `aktualisierte „Verhindern, dass nicht erstattungsfähige Berichte als bezahlt markiert werden“ auf „${newValue === 'true' ? 'Aktiviert' : 'Deaktiviert'}“ (zuvor „${oldValue === 'true' ? 'Aktiviert' : 'Deaktiviert'}“)`,
        addedExpensifyCardFeed: (feedName: string) => `„${feedName}“-Expensify-Kartenfeed hinzugefügt`,
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `setzen Sie die Workspace-Zeitzone auf „${newValue}“`;
            }
            return `die Workspace-Zeitzone auf „${newValue}“ aktualisiert (zuvor „${oldValue}“)`;
        },
    },
    roomMembersPage: {
        memberNotFound: 'Mitglied nicht gefunden.',
        useInviteButton: 'Um ein neues Mitglied zum Chat einzuladen, verwende bitte die Einladungsschaltfläche oben.',
        notAuthorized: `Du hast keinen Zugriff auf diese Seite. Wenn du versuchst, diesem Raum beizutreten, bitte einfach ein Mitglied des Raums, dich hinzuzufügen. Etwas anderes? Wende dich an ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `Es sieht so aus, als wäre dieser Raum archiviert worden. Bei Fragen wende dich an ${CONST.EMAIL.CONCIERGE}.`,
        removeMembersPrompt: ({memberName}: {memberName: string}) => ({
            one: `Möchtest du ${memberName} wirklich aus dem Raum entfernen?`,
            other: 'Möchtest du die ausgewählten Mitglieder wirklich aus dem Raum entfernen?',
        }),
        error: {
            genericAdd: 'Beim Hinzufügen dieses Raummitglieds ist ein Problem aufgetreten',
        },
    },
    newTaskPage: {
        assignTask: 'Aufgabe zuweisen',
        assignMe: 'Mir zuweisen',
        confirmTask: 'Aufgabe bestätigen',
        confirmError: 'Bitte gib einen Titel ein und wähle ein Ziel zum Teilen aus',
        descriptionOptional: 'Beschreibung (optional)',
        pleaseEnterTaskName: 'Bitte geben Sie einen Titel ein',
        pleaseEnterTaskDestination: 'Bitte wählen Sie aus, wo Sie diese Aufgabe teilen möchten',
    },
    task: {
        task: 'Aufgabe',
        title: 'Titel',
        description: 'Beschreibung',
        assignee: 'Zuständige Person',
        completed: 'Abgeschlossen',
        action: 'Abschließen',
        messages: {
            created: (title: string) => `Aufgabe für ${title}`,
            completed: 'als erledigt markiert',
            canceled: 'gelöschte Aufgabe',
            reopened: 'als unvollständig markiert',
            error: 'Sie haben keine Berechtigung, die angeforderte Aktion auszuführen',
        },
        markAsComplete: 'Als erledigt markieren',
        markAsIncomplete: 'Als unvollständig markieren',
        assigneeError: 'Beim Zuweisen dieser Aufgabe ist ein Fehler aufgetreten. Bitte versuchen Sie eine andere zuständige Person.',
        genericCreateTaskFailureMessage: 'Beim Erstellen dieser Aufgabe ist ein Fehler aufgetreten. Bitte versuche es später erneut.',
        deleteTask: 'Aufgabe löschen',
        deleteConfirmation: 'Sind Sie sicher, dass Sie diese Aufgabe löschen möchten?',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `Support-Ticket, ${date}: ${customer} und ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `Hallo, ich bin ${supportRep}, und ich werde mit Ihnen zusammenarbeiten, bis dieses Problem vollständig gelöst ist. Wenn Sie uns bereits Details mitgeteilt haben, werde ich diese vor meiner Antwort prüfen, damit Sie sich nicht wiederholen müssen. Wenn es sich um ein neues Problem handelt, lassen Sie mich wissen, wobei Sie Hilfe benötigen.`,
        checkboxTooltip: 'Ihre Support-Mitarbeiterin/Ihr Support-Mitarbeiter wird dies überprüfen, sobald es behoben ist.',
        genericCreateSupportTicketFailureMessage: 'Wir konnten dieses Supportticket nicht erstellen. Bitte schließen Sie diese Fehlermeldung und versuchen Sie es erneut.',
        noSupportRepAvailable: 'Derzeit sind keine Support-Mitarbeiter verfügbar. Du kannst Concierge trotzdem um Hilfe bitten.',
        fallbackTitle: 'Support-Ticket',
        resolved: 'Dieses Support-Ticket ist gelöst.',
        surveyPrompt: 'Wie war Ihre Erfahrung mit dem Support?',
        great: 'Großartig',
        poor: 'Schlecht',
        reopenTicket: 'Ticket erneut öffnen',
    },
    statementPage: {
        title: (year: number | string, monthName: string) => `Abrechnung ${monthName} ${year}`,
    },
    keyboardShortcutsPage: {
        title: 'Tastenkürzel',
        subtitle: 'Spare Zeit mit diesen praktischen Tastaturkürzeln:',
        shortcuts: {
            openShortcutDialog: 'Öffnet den Dialog für Tastenkürzel',
            markAllMessagesAsRead: 'Alle Nachrichten als gelesen markieren',
            escape: 'Dialoge schließen',
            search: 'Suchdialog öffnen',
            newChat: 'Neuer Chat-Bildschirm',
            copy: 'Kommentar kopieren',
            openDebug: 'Testeinstellungen öffnen',
            expenseReportSearch: 'Spesenberichte suchen',
            goToWorkspace: 'Zum Workspace des aktuellen Berichts gehen',
        },
    },
    guides: {
        screenShare: 'Bildschirmfreigabe',
        screenShareRequest: 'Expensify lädt dich zu einer Bildschirmfreigabe ein',
    },
    search: {
        resultsAreLimited: 'Suchergebnisse sind begrenzt.',
        viewResults: 'Ergebnisse anzeigen',
        applyFilters: 'Filter anwenden',
        appliedFilters: 'Angewandte filter',
        resetFilters: 'Filter zurücksetzen',
        searchResults: {
            tooManyKeywords: `Deine Suche enthält zu viele Suchbegriffe. Verwende höchstens ${CONST.SEARCH.MAX_KEYWORD_TOKENS} Suchbegriffe und versuche es erneut.`,
            unsupportedGrouping: 'Diese Suche unterstützt keine Gruppierung oder Diagrammansicht. Entferne die Gruppierung und verwende die Tabellenansicht.',
            invalidReportID: 'Gib eine gültige Berichts-ID ein. Um nicht gemeldete Ausgaben zu finden, verwende status:unreported.',
            unsupportedFilter: 'Der Filter "is:" wird für diese Suche nicht unterstützt. Um nicht gemeldete Ausgaben zu finden, verwende status:unreported.',
            emptyResults: {
                title: 'Nichts anzuzeigen',
                subtitle: `Versuche, deine Suchkriterien anzupassen oder etwas mit der +‑Schaltfläche zu erstellen.`,
            },
            emptyExpenseResults: {
                title: 'Noch keine Ausgaben',
                subtitle: 'Erstelle eine Ausgabe oder mache eine Probefahrt mit Expensify, um mehr zu erfahren.',
                subtitleWithOnlyCreateButton: 'Verwende die grüne Schaltfläche unten, um eine Ausgabe zu erstellen.',
            },
            emptyReportResults: {
                title: 'Noch keine Berichte',
                subtitle: 'Erstelle einen Bericht oder mache eine Probefahrt mit Expensify, um mehr zu erfahren.',
                subtitleWithOnlyCreateButton: 'Verwende die grüne Schaltfläche unten, um einen Bericht zu erstellen.',
            },
            emptyInvoiceResults: {
                title: 'Noch keine Rechnungen',
                subtitle: 'Sende eine Rechnung oder mache eine Probefahrt mit Expensify, um mehr zu erfahren.',
                subtitleWithOnlyCreateButton: 'Verwende die grüne Schaltfläche unten, um eine Rechnung zu senden.',
                subtitleCannotSend: 'Du benötigst einen Arbeitsbereich mit aktiviertem Invoices, um Rechnungen zu senden.',
                subtitleCannotSendWithTestDrive:
                    'Du benötigst einen Arbeitsbereich mit aktiviertem Invoices, um Rechnungen zu senden. Mache eine Probefahrt mit Expensify, um mehr zu erfahren.',
            },
            emptyTripResults: {title: 'Noch keine Reisen', subtitle: 'Beginne, indem du unten deine erste Reise buchst.', buttonText: 'Reise buchen'},
            emptySubmitResults: {
                title: 'Keine Ausgaben zum Einreichen',
                subtitle: 'Alles erledigt. Dreh eine Ehrenrunde!',
                buttonText: 'Bericht erstellen',
            },
            emptyApproveResults: {
                title: 'Keine Ausgaben zum Genehmigen',
                subtitle: 'Null Ausgaben. Maximale Entspannung. Gut gemacht!',
            },
            emptyPayResults: {
                title: 'Keine zu bezahlenden Ausgaben',
                subtitle: 'Glückwunsch! Du hast die Ziellinie überquert.',
            },
            emptyExportResults: {
                title: 'Keine Spesen zum Exportieren',
                subtitle: 'Zeit, es ruhig angehen zu lassen – gute Arbeit.',
            },
            emptyStatementsResults: {
                title: 'Keine Ausgaben zum Anzeigen',
                subtitle: 'Keine Ergebnisse. Bitte passe deine Filter an.',
            },
            emptyViolationSnapshotResults: {
                subtitle: (formattedDate: string) => `Verstöße werden erst ab dem ${formattedDate} erfasst. Bitte passen Sie Ihre Datumsfilter an.`,
            },
            emptyUnapprovedResults: {
                title: 'Keine Ausgaben zum Genehmigen',
                subtitle: 'Null Ausgaben. Maximale Entspannung. Gut gemacht!',
            },
            staleResults: {title: 'Aktualisierung erforderlich', subtitle: 'Diese Seite ist veraltet, aktualisieren Sie sie, um die neuesten Inhalte zu sehen', buttonText: 'Aktualisieren'},
        },
        columns: 'Spalten',
        editColumns: 'Spalten bearbeiten',
        resetColumns: 'Spalten zurücksetzen',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `Spaltenoptionen für ${columnName}`,
            sortAscending: 'Aufsteigend sortieren',
            sortDescending: 'Absteigend sortieren',
            pinLeft: 'Links anheften',
            pinRight: 'Rechts anheften',
            unpin: 'Anheften aufheben',
            hideColumn: 'Spalte ausblenden',
            resetColumnSizes: 'Spaltenbreiten zurücksetzen',
        },
        groupColumns: 'Spalten gruppieren',
        expenseColumns: 'Spalten für Ausgaben',
        saveView: 'Ansicht speichern',
        deleteSavedSearch: 'Gespeicherte Suche löschen',
        deleteSavedSearchConfirm: 'Möchtest du diese Suche wirklich löschen?',
        searchName: 'Namen suchen',
        savedSearchesMenuItemTitle: 'Gespeichert',
        mySavedSearch: 'Meine Ausgaben',
        urlCopied: 'URL kopiert',
        groupedExpenses: 'gruppierte Ausgaben',
        bulkActions: {
            editMultiple: 'Mehrere bearbeiten',
            editMultipleTitle: 'Mehrere Ausgaben bearbeiten',
            editFinalizedExpensesTitle: 'Abgeschlossene Ausgaben bearbeiten?',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `1 der ${total} von Ihnen ausgewählten Ausgaben befindet sich in einem genehmigten oder bezahlten Bericht. Sie sind dabei, eine abgeschlossene Ausgabe zu bearbeiten. Sind Sie sicher?`,
                other: `${count} der ${total} von Ihnen ausgewählten Ausgaben befinden sich in genehmigten oder bezahlten Berichten. Sie sind dabei, abgeschlossene Ausgaben zu bearbeiten. Sind Sie sicher?`,
            }),
            editMultipleDescription: 'Änderungen werden für alle ausgewählten Ausgaben übernommen und überschreiben alle zuvor festgelegten Werte.',
            approve: 'Genehmigen',
            unapprove: 'Genehmigung aufheben',
            unapproveExportedReportsWarning: ({count}: {count: number}) => ({
                one: '1 dieser Berichte wurde bereits in eine Buchhaltungsintegration exportiert. Änderungen können zu Datenabweichungen führen. Möchtest du die Genehmigung wirklich aufheben?',
                other: `${count} dieser Berichte wurden bereits in eine Buchhaltungsintegration exportiert. Änderungen können zu Datenabweichungen führen. Möchtest du die Genehmigung wirklich aufheben?`,
            }),
            unapproveMayIncludeExportedReportsWarning:
                'Einige dieser Berichte wurden möglicherweise bereits in eine Buchhaltungsintegration exportiert. Änderungen können zu Datenabweichungen führen. Möchtest du die Genehmigung wirklich aufheben?',
            pay: 'Bezahlen',
            delete: 'Löschen',
            hold: 'Warteschleife',
            unhold: 'Zurückhalten aufheben',
            reject: 'Ablehnen',
            duplicateExpense: () => ({
                one: 'Ausgabe duplizieren',
                other: 'Ausgaben duplizieren',
            }),
            noOptionsAvailable: 'Für die ausgewählte Ausgabengruppe sind keine Optionen verfügbar.',
            undelete: 'Wiederherstellen',
            duplicateReport: () => ({
                one: 'Bericht duplizieren',
                other: 'Berichte duplizieren',
            }),
        },
        expensifyCardStatementPDF: {
            title: 'Kontoauszug herunterladen',
            oneFeedAtATime: 'Bitte wählen Sie Abrechnungen aus jeweils nur einem Expensify Card-Feed aus.',
        },
        filtersHeader: 'Filter',
        filters: {
            requiredWithViolationFilter: 'Bei Verstoßfilter erforderlich',
            notAvailableWithViolationFilter: 'Mit Verstoßfilter nicht verfügbar',
            date: {
                before: (date?: string) => `Vor ${date ?? ''}`,
                after: (date?: string) => `Nach ${date ?? ''}`,
                on: (date?: string) => `Am ${date ?? ''}`,
                customDate: 'Benutzerdefiniertes Datum',
                customRange: 'Benutzerdefinierter Bereich',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: 'Nie',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: 'Letzter Monat',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: 'Diesen Monat',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: 'Dieses Jahr',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: 'Letzte 12 Monate',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: 'Diese Woche',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: 'Letzte Woche',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: 'Dieses Quartal',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: 'Letztes Quartal',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: 'Dieses Jahr',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: 'Letztes Jahr',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: 'Letzte 30 Tage',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: 'Letzte 90 Tage',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: 'Letzte 6 Monate',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: 'Letzter Auszug',
                },
                customDay: 'Benutzerdefinierter Tag',
            },
            describeSearch: {
                title: 'Beschreiben Sie Ihre Suche',
                description: 'Beschreiben Sie in einfachem Englisch, welche Ausgaben Sie sehen möchten, und wir wenden automatisch die richtigen Filter an.',
                inputLabel: 'Beschreiben Sie Ihre Suche',
                buttonText: 'Anwenden',
            },
            status: 'Status',
            keyword: 'Schlüsselwort',
            keywords: 'Schlüsselwörter',
            limit: 'Limit',
            limitDescription: 'Lege ein Limit für die Ergebnisse deiner Suche fest.',
            currency: 'Währung',
            completed: 'Abgeschlossen',
            amount: {
                lessThan: (amount?: string) => `Weniger als ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `Kleiner oder gleich ${amount ?? ''}`,
                greaterThan: (amount?: string) => `Größer als ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `Größer oder gleich ${amount ?? ''}`,
                between: (greaterThan?: string, lessThan?: string) => {
                    if (greaterThan && lessThan) {
                        return `Zwischen ${greaterThan} und ${lessThan}`;
                    }
                    return 'Zwischen';
                },
                equalTo: (amount?: string) => `Gleich ${amount ?? ''}`,
            },
            card: {
                expensify: 'Expensify',
                individualCards: 'Individuelle Karten',
                closedCards: 'Geschlossene Karten',
                cardFeeds: 'Kartenfeeds',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}: {cardFeedBankName: string; cardFeedLabel?: string}) =>
                    `Alle ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}: {cardFeedLabel?: string}) => `Alle importierten CSV-Karten${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                travelBilling: 'Konsolidierte Reiseabrechnung',
            },
            bankAccount: {banks: 'Bankkonten', closedBankAccounts: 'Geschlossene Bankkonten'},
            workspace: {active: 'Aktiv', archived: 'Archiviert', selectAll: 'Alle auswählen'},
            reportField: (name: string, value: string) => `${name} ist ${value}`,
            current: 'Aktuell',
            past: 'Vergangenes',
            submitted: 'Eingereicht',
            approved: 'Genehmigt',
            anyApproval: 'Jede Genehmigung',
            firstApprover: 'Erste:r Genehmiger:in',
            firstApproved: 'Zuerst genehmigt',
            paidBy: 'Bezahlt von',
            paid: 'Bezahlt',
            exported: 'Exportiert',
            posted: 'Gebucht',
            withdrawn: 'Zurückgezogen',
            billable: 'Abrechenbar',
            rejected: 'Abgelehnt',
            held: 'Zurückgestellt',
            reimbursable: 'Erstattungsfähig',
            purchaseCurrency: 'Kaufwährung',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: 'Aufsteigend',
                [CONST.SEARCH.SORT_ORDER.DESC]: 'Absteigend',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: 'Von',
                [CONST.SEARCH.GROUP_BY.CARD]: 'Karte',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Auszahlungs-ID',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Kategorie',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Händler',
                [CONST.SEARCH.GROUP_BY.TAG]: 'Tag',
                [CONST.SEARCH.GROUP_BY.DAY]: 'Tag',
                [CONST.SEARCH.GROUP_BY.MONTH]: 'Monat',
                [CONST.SEARCH.GROUP_BY.WEEK]: 'Woche',
                [CONST.SEARCH.GROUP_BY.YEAR]: 'Jahr',
                [CONST.SEARCH.GROUP_BY.QUARTER]: 'Quartal',
                [CONST.SEARCH.GROUP_BY.APPROVER]: 'Genehmiger',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Verstoß',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Bezahlt von',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Workflow-Stufe',
            },
            feed: 'Feed',
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Expensify Karte',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: 'Erstattung',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: 'Konsolidierte Reiseabrechnung',
            },
            is: 'Ist',
            has: {submittedViolation: 'Eingereichter Verstoß', approvedViolation: 'Genehmigter Verstoß'},
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: 'Senden',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: 'Genehmigen',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: 'Bezahlen',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: 'Export',
            },
            filterType: {label: 'Filtertyp', has: {positive: 'hat', negative: 'hat nicht'}, is: {positive: 'ist', negative: 'ist nicht'}},
            merchant: {
                matchType: 'Übereinstimmungstyp',
                contains: (merchant?: string) => (merchant ? `Enthält "${merchant}"` : 'Enthält'),
                equalTo: (merchant?: string) => (merchant ? `Gleich "${merchant}"` : 'Gleich'),
            },
            created: 'Erstellt',
            createdDate: 'Erstellungsdatum',
            transactionStatus: {
                label: 'Transaktionsstatus',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: 'Ausstehend',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: 'Gebucht',
                hint: 'Gilt nur für Kartentransaktionen.',
            },
            searchFilters: 'Suchfilter',
            noFiltersSelected: 'Keine Filter ausgewählt',
            anySubmission: 'Beliebige Einreichung',
            travelType: {
                label: 'Reiseart',
                [CONST.SEARCH.TRAVEL_TYPE.FLIGHT]: 'Flug',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL]: 'Hotel',
                [CONST.SEARCH.TRAVEL_TYPE.CAR]: 'Mietwagen',
                [CONST.SEARCH.TRAVEL_TYPE.TRAIN]: 'Schiene',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL_BLOCK]: 'Hotelkontingent',
            },
            travelPlatform: {
                label: 'Reiseplattform',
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
                [CONST.SEARCH.TRAVEL_PLATFORM.OTHER]: 'Sonstiges',
            },
        },
        display: {
            label: 'Anzeige',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `Anzeige (${count})` : 'Anzeige'),
            sortBy: 'Sortieren nach',
            sortOrder: 'Sortierreihenfolge',
            groupBy: 'Gruppieren nach',
            limitResults: 'Ergebnisse einschränken',
        },
        has: 'Hat',
        view: {
            label: 'Anzeigen',
            table: 'Tabelle',
            bar: 'Leiste',
            line: 'Linie',
            pie: 'Kreisdiagramm',
        },
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: 'Von',
            [CONST.SEARCH.GROUP_BY.CARD]: 'Karten',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Exporte',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Kategorien',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Händler',
            [CONST.SEARCH.GROUP_BY.TAG]: 'Tags',
            [CONST.SEARCH.GROUP_BY.DAY]: 'Tage',
            [CONST.SEARCH.GROUP_BY.MONTH]: 'Monate',
            [CONST.SEARCH.GROUP_BY.WEEK]: 'Wochen',
            [CONST.SEARCH.GROUP_BY.YEAR]: 'Jahre',
            [CONST.SEARCH.GROUP_BY.QUARTER]: 'Quartale',
            [CONST.SEARCH.GROUP_BY.APPROVER]: 'Genehmiger',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Verstöße',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Zahler',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Workflow-Stufen',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'Eingereicht',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'Genehmigt',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'Bezahlt',
        },
        moneyRequestReport: {emptyStateTitle: 'Noch keine Ausgaben', accessPlaceHolder: 'Für Details öffnen'},
        noCategory: 'Keine Kategorie',
        noMerchant: 'Kein Händler',
        noTag: 'Kein Tag',
        noVendor: 'Kein Lieferant',
        expenseType: 'Ausgabenart',
        receiptType: 'Belegart',
        violation: 'Verstoß',
        receiptTypeValues: {
            ereceipt: 'eBeleg',
            itemized: 'Aufgeschlüsselt',
            hotel: 'Hotel',
        },
        withdrawalType: 'Auszahlungsart',
        recentSearches: 'Letzte Suchen',
        recentChats: 'Neueste Chats',
        serverResults: 'Suchergebnisse',
        searchIn: 'Suchen in',
        askConcierge: (message: string) => `Frage Concierge „${message}“`,
        goTo: ({destination}: {destination: string}) => `Gehe zu ${destination}`,
        searchPlaceholder: 'Nach etwas suchen...',
        suggestions: 'Vorschläge',
        suggestionsAvailable: (
            {
                count,
            }: {
                count: number;
            },
            query = '',
        ) => ({
            one: `Vorschläge verfügbar${query ? ` für ${query}` : ''}. ${count} Ergebnis.`,
            other: (resultCount: number) => `Vorschläge verfügbar${query ? ` für ${query}` : ''}. ${resultCount} Ergebnisse.`,
        }),
        exportSearchResults: {
            title: 'Export erstellen',
            description: 'Wow, das sind aber viele Elemente! Wir bündeln sie, und Concierge schickt dir in Kürze eine Datei.',
        },
        exportedTo: 'Exportiert nach',
        exportIntegrationAccessibilityLabel: (name: string) => `${name}, Integration`,
        exportTemplateAccessibilityLabel: (name: string) => `${name}, Exportvorlage`,
        groupsSelected: () => ({
            one: '1 Gruppe ausgewählt',
            other: (count: number) => `${count} Gruppen ausgewählt`,
        }),
        exportAll: {
            selectAllMatchingItems: 'Alle passenden Einträge auswählen',
            allMatchingItemsSelected: 'Alle passenden Elemente ausgewählt',
            selectAllOnThisPage: 'Alle auf dieser Seite auswählen',
        },
        errors: {
            pleaseSelectDatesForBothFromAndTo: 'Bitte wähle Daten für Von und Bis',
        },
        spendOverTime: 'Ausgaben im Zeitverlauf',
        trip: {
            tripName: 'Reisename',
            traveler: 'Reisende*r',
            status: {
                upcoming: 'Bevorstehend',
                done: 'Abgeschlossen',
                canceled: 'Storniert',
                outstanding: 'Ausstehend',
                rejected: 'Abgelehnt',
            },
        },
        tabs: {
            expenseReports: 'Spesenabrechnungen',
            reports: 'Berichte',
            myReports: 'Meine Berichte',
            expenses: 'Ausgaben',
            submit: 'Entwürfe',
            approve: 'Genehmigung erforderlich',
            pay: 'Zahlungsbereit',
            accounting: 'Buchhaltung',
            export: 'Export ausstehend',
            unapprovedCash: 'Kassenabgrenzungen',
            unapprovedCard: 'Kartenabgrenzungen',
            statements: 'Kartenabrechnungen',
            reconciliation: 'Bankabstimmung',
            insights: 'Einblicke',
            topSpenders: 'Höchste Ausgaben',
            topCategories: 'Topkategorien',
            topTags: 'Top-Tags',
            topMerchants: 'Top-Händler',
            violationsBySubmitter: 'Verstöße durch Einreichende',
            travel: 'Reisen',
            trips: 'Reisen',
            monthEndClose: 'Monatsabschluss',
        },
        mergeReports: {
            title: 'Berichte zusammenführen',
            description: 'Wählen Sie den Bericht aus, der beibehalten werden soll. Alle Ausgaben werden in ihn verschoben und die anderen Berichte werden gelöscht.',
            exportedWarning:
                'Ein oder mehrere ausgewählte Berichte wurden bereits an eine Buchhaltungsintegration exportiert. Das Zusammenführen kann zu doppelten Daten führen, wenn sie erneut exportiert werden.',
            reportFieldsMismatch:
                '<strong>Diese Berichte haben unterschiedliche Berichtsfeldwerte.</strong> Um sie zusammenzuführen, passen Sie zuerst die Berichtsfelder in jedem Bericht aneinander an.',
            listPage: {noEligibleReportsFound: 'Keine berechtigten Berichte gefunden', noEligibleReportsFoundSubtitle: 'Sie haben keine Berichte, die zusammengeführt werden können.'},
        },
        periodSoFar: ({period}: {period: string}) => `${period} bisher`,
        weekOf: ({date}: {date: string}) => `Woche vom ${date}`,
        saveEdits: {
            title: 'Änderungen speichern',
            prompt: ({name}: {name: string}) => `Änderungen an „${name}“ aktualisieren oder eine neue erstellen?`,
            createNew: 'Neu erstellen',
            updateExisting: 'Vorhandene aktualisieren',
        },
        chartValueUnavailable: 'Nicht verfügbar',
    },
    genericErrorPage: {
        title: 'Ups, da ist etwas schiefgelaufen!',
        body: {
            helpTextMobile: 'Bitte schließe und öffne die App erneut oder wechsle zu',
            helpTextWeb: 'Web.',
            helpTextConcierge: 'Wenn das Problem weiterhin besteht, wende dich an',
        },
        refresh: 'Aktualisieren',
    },
    fileDownload: {
        success: {
            title: 'Heruntergeladen!',
            message: 'Anhang erfolgreich heruntergeladen!',
            qrMessage:
                'Überprüfe deinen Fotos- oder Downloads-Ordner auf eine Kopie deines QR-Codes. Profi-Tipp: Füge ihn einer Präsentation hinzu, damit dein Publikum ihn scannen und direkt mit dir in Kontakt treten kann.',
        },
        generalError: {
            title: 'Anlagenfehler',
            message: 'Anhang kann nicht heruntergeladen werden',
        },
        permissionError: {
            title: 'Speicherzugriff',
            message: 'Expensify kann Anhänge ohne Speicherzugriff nicht speichern. Tippe auf „Einstellungen“, um die Berechtigungen zu aktualisieren.',
        },
    },
    settlement: {
        status: {pending: 'Ausstehend', cleared: 'Ausgeglichen', failed: 'Fehlgeschlagen', never: 'Nie', cashBack: 'Cashback'},
        failedError: ({link}: {link: string}) => `Wir versuchen diese Abrechnung erneut, sobald du <a href="${link}">dein Konto entsperrst</a>.`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • Auszahlungs-ID: ${withdrawalID}`,
    },
    paidStatus: {markedAsPaid: 'Als bezahlt markiert', withdrawing: 'Wird abgehoben', confirmed: 'Bestätigt'},
    reportLayout: {
        switchToTableView: 'Zur Tabellenansicht wechseln',
        switchToExpenseView: 'Zur Ausgabenansicht wechseln',
        reportLayout: 'Berichts-Layout',
        groupByLabel: 'Gruppieren nach:',
        selectGroupByOption: 'Wähle aus, wie die Berichtsausgaben gruppiert werden sollen',
        uncategorized: 'Nicht kategorisiert',
        noTag: 'Kein Tag',
        selectGroup: ({groupName}: {groupName: string}) => `Alle Ausgaben in ${groupName} auswählen`,
        groupBy: {
            category: 'Kategorie',
            tag: 'Tag',
        },
    },
    report: {
        newReport: {
            createExpense: 'Ausgabe erstellen',
            createReport: 'Bericht erstellen',
            chooseWorkspace: 'Wähle einen Workspace für diesen Bericht.',
            emptyReportConfirmationTitle: 'Sie haben bereits einen leeren Bericht',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) =>
                `Möchtest du wirklich einen weiteren Bericht in ${workspaceName} erstellen? Du kannst auf deine leeren Berichte zugreifen in`,
            emptyReportConfirmationDontShowAgain: 'Nicht mehr anzeigen',
            genericWorkspaceName: 'dieser Workspace',
        },
        genericCreateReportFailureMessage: 'Unerwarteter Fehler beim Erstellen dieses Chats. Bitte versuchen Sie es später erneut.',
        genericAddCommentFailureMessage: 'Unerwarteter Fehler beim Senden des Kommentars. Bitte versuche es später noch einmal.',
        genericUpdateReportFieldFailureMessage: 'Unerwarteter Fehler beim Aktualisieren des Feldes. Bitte versuchen Sie es später noch einmal.',
        genericUpdateReportNameEditFailureMessage: 'Unerwarteter Fehler beim Umbenennen des Berichts. Bitte versuche es später noch einmal.',
        noActivityYet: 'Noch keine Aktivität',
        collapsedSystemMessages: () => ({
            one: '1 Aktualisierung anzeigen',
            other: (count: number) => `${count} Aktualisierungen anzeigen`,
        }),
        connectionSettings: 'Verbindungseinstellungen',
        actions: {
            type: {
                changeField: (oldValue: string | undefined, newValue: string, fieldName: string) => `${fieldName} auf „${newValue}“ geändert (zuvor „${oldValue}“)`,
                changeFieldEmpty: (newValue: string, fieldName: string) => `setze ${fieldName} auf „${newValue}“`,
                changeFieldRemoved: (oldValue: string, fieldName: string) => `${fieldName} entfernt (zuvor „${oldValue}“)`,
                changeFieldCleared: (fieldName: string) => `${fieldName} entfernt`,
                changeReportPolicy: (toPolicyName: string, fromPolicyName?: string) => {
                    if (!toPolicyName) {
                        return `hat den Arbeitsbereich${fromPolicyName ? `(zuvor ${fromPolicyName})` : ''} geändert`;
                    }
                    return `hat den Workspace in ${toPolicyName}${fromPolicyName ? `(zuvor ${fromPolicyName})` : ''} geändert`;
                },
                changeType: (oldType: string, newType: string) => `Typ von ${oldType} zu ${newType} geändert`,
                exportedToCSV: `als CSV exportiert`,
                exportedToIntegration: {
                    automatic: (label: string) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `exportiert nach ${translatedLabel}`;
                    },
                    automaticActionOne: (label: string) => `exportiert nach ${label} über`,
                    automaticActionTwo: 'Buchhaltungseinstellungen',
                    manual: (label: string) => `hat diesen Bericht als manuell nach ${label} exportiert markiert.`,
                    automaticActionThree: 'und erfolgreich einen Datensatz erstellt für',
                    reimburseableLink: 'Auslagen',
                    nonReimbursableLink: 'Firmenkarten-Ausgaben',
                    pending: (label: string) => `hat begonnen, diesen Bericht nach ${label} zu exportieren...`,
                    travelCardLink: 'Reisespesen mit Firmenkarte',
                },
                integrationsMessage: (errorMessage: string, label: string, linkText?: string, linkURL?: string) =>
                    `Fehler beim Exportieren dieses Berichts nach ${label} („${errorMessage}${linkText ? `<a href="${linkURL}">${linkText}</a>` : ''}“)`,
                managerAttachReceipt: `Beleg hinzugefügt`,
                managerDetachReceipt: `hat eine Quittung entfernt`,
                markedReimbursed: (amount: string, currency: string) => `hat ${currency}${amount} anderweitig bezahlt`,
                markedReimbursedFromIntegration: (amount: string, currency: string) => `${currency}${amount} über Integration bezahlt`,
                outdatedBankAccount: `Konnte die Zahlung aufgrund eines Problems mit dem Bankkonto des Zahlenden nicht verarbeiten`,
                reimbursementACHBounceDefault: `Zahlung konnte wegen einer falschen Bankleitzahl/Kontonummer oder eines geschlossenen Kontos nicht verarbeitet werden`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `Die Zahlung konnte nicht verarbeitet werden: ${returnReason}`,
                reimbursementACHCancelled: `hat die Zahlung storniert`,
                reimbursementAccountChanged: `Die Zahlung konnte nicht verarbeitet werden, da der Zahlungspflichtige das Bankkonto gewechselt hat`,
                reimbursementDelayed: `Die Zahlung wurde verarbeitet, verzögert sich jedoch um weitere 1–2 Werktage.`,
                selectedForRandomAudit: `zufällig zur Überprüfung ausgewählt`,
                selectedForRandomAuditMarkdown: `zufällig zur Überprüfung [ausgewählt](https://help.expensify.com/articles/expensify-classic/reports/Set-a-random-report-audit-schedule)`,
                share: (to: string) => `Mitglied ${to} eingeladen`,
                unshare: (to: string) => `Mitglied ${to} entfernt`,
                stripePaid: (amount: string, currency: string) => `bezahlt: ${currency}${amount}`,
                takeControl: `Kontrolle übernommen`,
                integrationSyncFailed: (label: string, errorMessage: string, workspaceAccountingLink?: string) =>
                    `Beim Synchronisieren mit ${label}${errorMessage ? ` ("${errorMessage}")` : ''} ist ein Problem aufgetreten. Bitte behebe das Problem in den <a href="${workspaceAccountingLink}">Workspace-Einstellungen</a>.`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `(${count} Mal wiederholt.)`,
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `Die Verbindung für ${feedName} ist unterbrochen. Um Kartenimporte wiederherzustellen, <a href='${workspaceCompanyCardRoute}'>melden Sie sich bei Ihrer Bank an</a>.`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `Die ${feedName}-Verbindung besteht seit 30 Tagen nicht mehr. <a href='${workspaceCompanyCardRoute}'>Melden Sie sich bei Ihrer Bank an</a>, um sie zu beheben, oder <a href='${workspaceCompanyCardSettingsRoute}'>entfernen Sie die Verbindung</a>, wenn sie nicht mehr verwendet wird. Bereits eingereichte Ausgaben gehen beim Entfernen nicht verloren.`,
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
                    let warningTime = 'bald';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = 'in einem Monat';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = 'in zwei Wochen';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = 'in einer Woche';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute
                        ? `<a href='${workspaceCompanyCardRoute}'>Stellen Sie die Kartenverbindung wieder her, bevor die Zustimmung abläuft</a>.`
                        : 'Stellen Sie die Kartenverbindung wieder her, bevor die Zustimmung abläuft.';
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>, für Ihre ` : 'Für Ihre ';
                    return `${intro}<strong>${feedName}</strong>-Kartenverbindung ist ${warningTime} eine erneute Zustimmung erforderlich. Transaktionen werden derzeit noch synchronisiert, könnten aber nicht mehr importiert werden, wenn die Zustimmung nicht erneuert wird. ${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `Die Plaid-Verbindung zu Ihrem Geschäftskonto ist unterbrochen. Bitte <a href='${walletRoute}'>verbinden Sie Ihr Bankkonto ${maskedAccountNumber} erneut</a>, damit Sie Ihre Expensify Karten weiterhin verwenden können.`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR ? 'an' : 'a';
                    return didJoinPolicy ? `${email} ist über den Arbeitsbereichs-Einladungslink beigetreten` : `${email} wurde als ${article} ${translatedRole} hinzugefügt`;
                },
                updateRole: (email: string, currentRole: string, newRole: string) => `hat die Rolle von ${email} in ${newRole} geändert (zuvor ${currentRole})`,
                updatedCustomField1: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `Benutzerdefiniertes Feld 1 von ${email} entfernt (zuvor „${previousValue}“)`;
                    }
                    return !previousValue
                        ? `„${newValue}“ zu benutzerdefiniertem Feld 1 von ${email} hinzugefügt`
                        : `benutzerdefiniertes Feld 1 von ${email} auf „${newValue}“ geändert (zuvor „${previousValue}“)`;
                },
                updatedCustomField2: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `benutzerdefiniertes Feld 2 von ${email} entfernt (vorher „${previousValue}“)`;
                    }
                    return !previousValue
                        ? `„${newValue}“ zu benutzerdefiniertem Feld 2 von ${email} hinzugefügt`
                        : `benutzerdefiniertes Feld 2 von ${email} auf „${newValue}“ geändert (zuvor „${previousValue}“)`;
                },
                leftWorkspace: (nameOrEmail: string) => `${nameOrEmail} hat den Arbeitsbereich verlassen`,
                removeMember: (email: string, role: string) => `${role} ${email} entfernt`,
                removedConnection: (connectionName: AllConnectionName) => `Verbindung zu ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} entfernt`,
                addedConnection: (connectionName: AllConnectionName) => `verbunden mit ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: 'hat den Chat verlassen',
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `Das Geschäftskonto ${maskedBankAccountNumber} wurde aufgrund eines Problems mit entweder der Erstattung oder dem Ausgleich der Expensify Karte automatisch gesperrt. Bitte beheben Sie das Problem in Ihren <a href="${linkURL}">Workspace-Einstellungen</a>.`,
                leftTheChatWithName: (nameOrEmail: string) => `${nameOrEmail ? `${nameOrEmail}: ` : ''} hat den Chat verlassen`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `Öffne die Expensify Mobile-App, um deine${amountAndMerchantText ? ` ${amountAndMerchantText}-` : ' '}Transaktion zu prüfen`;
                },
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `Globale Rückerstattungen wurden von ${adminName} am ${bankName ? `${bankName} ` : ''}Konto mit der Endung ${lastFour} aktiviert. Exakte Wechselkurse und Gebühren können vor der Zahlung nicht angezeigt werden, wenn grenzüberschreitende Berichte automatisch bezahlt werden. Überprüfen Sie Ihre <a href="${autoPaySettingsURL}">Automatikzahlungs-Einstellungen</a> für weitere Informationen zu Kursen und Gebühren.`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `Die Gelder werden nun voraussichtlich bis zum ${expectedDate} eingehen.`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `Gute Nachrichten, die Gelder werden nun voraussichtlich bis zum ${expectedDate} eingehen.`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `Gelder sind am ${arrivalDate} eingegangen.`,
                reimbursementArrivedWithoutDate: 'Gelder sind eingegangen.',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `Zahlung fehlgeschlagen: ${reason}. Die Gelder werden höchstwahrscheinlich zurückgebucht, jedoch kann die Zahlung verspätet dennoch ausgeführt werden. Warten Sie auf eine weitere Aktualisierung. Chatten Sie mit <concierge-link>Concierge</concierge-link>.`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: 'die Bank des Empfängers hat sie abgelehnt',
                    wrongAccountNumber: 'Falsche Kontonummer',
                    wrongAccountDetails: 'Falsche Kontonummer oder Bankleitzahl',
                    wrongBankCode: 'Falsche Bankleitzahl',
                    wrongBranchCode: 'falscher Bankleitzahl-Code',
                    wrongAccountType: 'Falscher Kontotyp',
                    wrongCardNumber: 'Falsche Kartennummer',
                    wrongCardType: 'Die Bank des Empfängers akzeptiert diesen Kartentyp nicht',
                    wrongName: 'Der Name des Kontoinhabers stimmt nicht überein',
                    wrongPhoneNumber: 'falsche Telefonnummer des Empfängers',
                    wrongIdNumber: 'ungültige Empfänger-ID-Nummer',
                    wrongRutNumber: 'Falsche Steuer-ID des Empfängers',
                    taxIdNotMatching: 'Die Steuer-ID stimmt nicht mit dem Namen der empfangenden Person überein',
                    wrongCurrency: 'Das Empfängerkonto ist in einer anderen Währung.',
                    accountDoesNotExist: 'Das Konto existiert bei der Bank des Empfängers nicht',
                    externalIdentifierDetailsHaveChanged: 'Die Bankdaten des Empfängers haben sich geändert',
                    accountClosed: 'Das Empfängerkonto ist geschlossen',
                    accountFrozen: 'Das Empfängerkonto ist eingefroren',
                    accountBlocked: 'Das Empfängerkonto ist gesperrt',
                    accountLimitReached: 'Das Empfängerkonto hat ein Limit erreicht',
                    taxIdSuspended: 'Die Steuer-ID des Empfängers ist ausgesetzt',
                    cannotAcceptFrom3rdParty: 'Die Bank des Empfängers akzeptiert keine Zahlungen von Dritten',
                    creditingAccountForbidden: 'das Empfängerkonto kann nicht gutgeschrieben werden',
                    businessPaymentsForbidden: 'Das Empfängerkonto akzeptiert keine Geschäftszahlungen',
                    returnRequestedByRecipient: 'Der Empfänger hat darum gebeten, dass es zurückgegeben wird',
                    fundsNotExpectedReturned: 'Die Bank der empfangenden Person hat sie nicht erwartet und zurückgesendet',
                    duplicateEntry: 'die Bank des Empfängers hat es als doppelte Zahlung angesehen',
                    mandateNotFilledIn: 'Der Empfänger hat das Formular seiner Bank nicht rechtzeitig ausgefüllt',
                    requestForInformationExpired: 'eine Anfrage nach weiteren Informationen ist abgelaufen',
                    wrongReference: 'der Zahlungsreferenztext wurde abgelehnt',
                    wrongPaymentPurpose: 'Der Zahlungszweck wurde abgelehnt',
                    senderRequestedToCancel: 'Die Zahlung wurde storniert',
                    technicalIssue: 'ein technisches Problem bei unserem Zahlungspartner',
                    technicalIssueRetryable: 'ein technisches Problem bei unserem Zahlungspartner, das erneut versucht wird',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) =>
                    `Gelder wurden auf das Bankkonto ${bankAccountLastFour} zurückgebucht. Sie können die Zahlung erneut versuchen.`,
                reimbursementRefundedWithoutBankAccount: 'Gelder wurden zurückgebucht. Sie können die Zahlung erneut versuchen.',
                reimbursementHeld:
                    'Zahlung zurückgestellt, während unser Partner eine Prüfung abschließt. Warten Sie auf ein weiteres Update. Chatten Sie mit <concierge-link>Concierge</concierge-link>.',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `Zahlung freigegeben, die Gelder werden voraussichtlich bis zum ${expectedDate} eingehen.`,
                reimbursementReleasedWithoutDate: 'Zahlung freigegeben.',
            },
            error: {
                invalidCredentials: 'Ungültige Anmeldedaten, bitte überprüfen Sie die Konfiguration Ihrer Verbindung.',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}: {summary: string; count: number; date: string}) => ({
            one: `${summary} für 1 Tag bis ${date}`,
            other: `${summary} für ${count} Tage bis ${date}`,
        }),
        oooEventSummaryPartialDay: (summary: string, timePeriod: string, date: string) => `${summary} von ${timePeriod} am ${date}`,
        startTimer: 'Timer starten',
        stopTimer: (duration: string) => `Timer stoppen (${duration})`,
        scheduleOOO: 'Abwesenheit planen',
        scheduleOOOTitle: 'Abwesenheit planen',
        date: 'Startdatum',
        endDate: 'Enddatum',
        time: 'Zeit (24-Stunden-Format)',
        durationAmount: 'Dauer',
        durationUnit: 'Einheit',
        leaveType: 'Abwesenheitsart',
        normalOOO: 'Normale Abwesenheit',
        reason: 'Grund',
        workingPercentage: 'Arbeitsprozentsatz',
        dateRequired: 'Startdatum ist erforderlich.',
        endDateBeforeStart: 'Das Enddatum darf nicht vor dem Startdatum liegen.',
        invalidTimeFormat: 'Bitte geben Sie eine gültige Uhrzeit im 24‑Stunden-Format ein (z. B. 14:30).',
        enterANumber: 'Bitte geben Sie eine Zahl ein.',
        hour: 'Stunden',
        day: 'Tage',
        week: 'Wochen',
        month: 'Monate',
    },
    footer: {
        features: 'Funktionen',
        expenseManagement: 'Ausgabenverwaltung',
        spendManagement: 'Ausgabenverwaltung',
        expenseReports: 'Spesenabrechnungen',
        companyCreditCard: 'Firmenkreditkarte',
        receiptScanningApp: 'Belegerfassungs-App',
        billPay: 'Rechnungszahlung',
        invoicing: 'Rechnungsstellung',
        CPACard: 'CPA-Karte',
        payroll: 'Lohn- und Gehaltsabrechnung',
        travel: 'Reisen',
        resources: 'Ressourcen',
        expensifyApproved: 'Von Expensify genehmigt!',
        pressKit: 'Pressemappe',
        support: 'Support',
        expensifyHelp: 'ExpensifyHelp',
        terms: 'Nutzungsbedingungen',
        privacy: 'Datenschutz',
        learnMore: 'Mehr erfahren',
        aboutExpensify: 'Über Expensify',
        blog: 'Blog',
        jobs: 'Jobs',
        expensifyOrg: 'Expensify.org',
        investorRelations: 'Investor Relations',
        getStarted: 'Loslegen',
        createAccount: 'Neues Konto erstellen',
        logIn: 'Anmelden',
    },
    allStates: COMMON_CONST.STATES as States,
    allCountries: CONST.ALL_COUNTRIES as AllCountries,
    accessibilityHints: {
        navigateToChatsList: 'Zurück zur Chatliste navigieren',
        chatWelcomeMessage: 'Chat-Begrüßungsnachricht',
        navigatesToChat: 'Navigiert zu einem Chat',
        newMessageLineIndicator: 'Anzeige für neue Nachrichtenzeile',
        chatMessage: 'Chatnachricht',
        lastChatMessagePreview: 'Vorschau der letzten Chatnachricht',
        workspaceName: 'Arbeitsbereichsname',
        chatUserDisplayNames: 'Anzeigenamen von Chatmitgliedern',
        scrollToNewestMessages: 'Zu neuesten Nachrichten scrollen',
        scrollToActionBadgeTarget: 'Zur Aktion scrollen, die Aufmerksamkeit erfordert',
        preStyledText: 'Vorgestylter Text',
        viewAttachment: 'Anhang anzeigen',
        contextMenuAvailable: 'Kontextmenü verfügbar. Drücken Sie Shift+F10, um es zu öffnen.',
        contextMenuAvailableMacOS: 'Kontextmenü verfügbar. Drücken Sie VO-Shift-M, um es zu öffnen.',
        contextMenuAvailableNative: 'Kontextmenü verfügbar. Doppeltippen und halten, um es zu öffnen.',
        selectAllFeatures: 'Alle Funktionen auswählen',
        selectAllTransactions: 'Alle Transaktionen auswählen',
        selectAllItems: 'Alle Einträge auswählen',
        openActionsMenu: 'Aktionsmenü öffnen',
        selectAllCategories: 'Alle Kategorien auswählen',
        selectAllDistanceRates: 'Alle Entfernungssätze auswählen',
        selectAllTags: 'Alle Tags auswählen',
        selectAllTaxes: 'Alle Steuern auswählen',
        selectAllPerDiemRates: 'Alle Pauschalspesen-Sätze auswählen',
        selectAllMembers: 'Alle Mitglieder auswählen',
        selectAllValues: 'Alle Werte auswählen',
        selectAllRules: 'Alle Regeln auswählen',
        openConciergeActionsMenu: 'Concierge-Aktionsmenü öffnen',
        chatDetails: (chatName: string) => `${chatName}-Details`,
    },
    parentReportAction: {
        deletedReport: 'Gelöschter Bericht',
        deletedMessage: 'Gelöschte Nachricht',
        deletedExpense: 'Gelöschter Beleg',
        reversedTransaction: 'Stornierte Transaktion',
        deletedTask: 'Gelöschte Aufgabe',
        hiddenMessage: 'Versteckte Nachricht',
    },
    threads: {
        thread: 'Thread',
        replies: 'Antworten',
        reply: 'Antwort',
        from: 'Von',
        in: 'in',
        parentNavigationSummary: (reportName?: string, workspaceName?: string) => `Von ${reportName}${workspaceName ? `in ${workspaceName}` : ''}`,
    },
    qrCodes: {
        qrCode: 'QR-Code',
        copy: 'URL kopieren',
        copied: 'Kopiert!',
    },
    moderation: {
        flagDescription: 'Alle markierten Nachrichten werden zur Überprüfung an eine Moderation gesendet.',
        chooseAReason: 'Wähle unten einen Grund für die Meldung aus:',
        spam: 'Spam',
        spamDescription: 'Unerbetene themenfremde Werbung',
        inconsiderate: 'Rücksichtslos',
        inconsiderateDescription: 'Beleidigende oder respektlose Formulierung mit fragwürdigen Absichten',
        intimidation: 'Einschüchterung',
        intimidationDescription: 'Aggressives Verfolgen einer Agenda trotz berechtigter Einwände',
        bullying: 'Mobbing',
        bullyingDescription: 'Eine einzelne Person ins Visier nehmen, um Gehorsam zu erzwingen',
        harassment: 'Belästigung',
        harassmentDescription: 'Rassistisches, frauenfeindliches oder anderweitig diskriminierendes Verhalten',
        assault: 'Angriff',
        assaultDescription: 'Gezielter emotionaler Angriff mit der Absicht, Schaden zuzufügen',
        flaggedContent: 'Diese Nachricht wurde als Verstoß gegen unsere Community-Regeln markiert und der Inhalt wurde ausgeblendet.',
        hideMessage: 'Nachricht ausblenden',
        revealMessage: 'Nachricht anzeigen',
        levelOneResult: 'Sendet anonyme Warnung und Nachricht wird zur Überprüfung gemeldet.',
        levelTwoResult: 'Nachricht im Kanal verborgen, anonyme Warnung hinzugefügt und Nachricht zur Überprüfung gemeldet.',
        levelThreeResult: 'Nachricht aus dem Kanal entfernt, anonyme Warnung gesendet und Nachricht zur Überprüfung gemeldet.',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: 'Zum Einreichen von Ausgaben einladen',
        inviteToChat: 'Nur zum Chat einladen',
        nothing: 'Nichts tun',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: 'Akzeptieren',
        decline: 'Ablehnen',
    },
    actionableMentionTrackExpense: {
        submitToFriend: 'An einen Freund senden',
        submitToEmployer: 'An meinen Arbeitgeber senden',
        categorize: 'Kategorisieren',
        share: 'Mit meinem Steuerberater teilen',
        nothing: 'Im Moment nichts',
    },
    teachersUnitePage: {
        teachersUnite: 'Lehrkräfte vereint',
        joinExpensifyOrg:
            'Schließ dich Expensify.org an, um Ungerechtigkeit auf der ganzen Welt zu beseitigen. Die aktuelle „Teachers Unite“-Kampagne unterstützt Lehrkräfte überall, indem sie die Kosten für grundlegende Schulmaterialien teilt.',
        iKnowATeacher: 'Ich kenne eine Lehrkraft',
        iAmATeacher: 'Ich bin Lehrer',
        personalKarma: {
            title: 'Persönliches Karma aktivieren',
            description: 'Spende 1 $ an Expensify.org für je 500 $, die du jeden Monat ausgibst',
            stopDonationsPrompt: 'Bist du sicher, dass du nicht mehr an Expensify.org spenden möchtest?',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: 'Ausgezeichnet! Bitte teile ihre Kontaktdaten, damit wir sie erreichen können.',
        introSchoolPrincipal: 'Einführung für Ihre Schulleitung',
        schoolPrincipalVerifyExpense:
            'Expensify.org teilt die Kosten für grundlegende Schulmaterialien, damit Schüler*innen aus einkommensschwachen Haushalten besser lernen können. Ihre Schulleitung wird gebeten, Ihre Ausgaben zu bestätigen.',
        principalFirstName: 'Vorname der hauptverantwortlichen Person',
        principalLastName: 'Nachname der Hauptansprechperson',
        principalWorkEmail: 'Hauptdienst-E-Mail',
        updateYourEmail: 'Aktualisiere deine E-Mail-Adresse',
        updateEmail: 'E-Mail-Adresse aktualisieren',
        schoolMailAsDefault: (contactMethodsRoute: string) =>
            `Bevor du fortfährst, stelle bitte sicher, dass deine Schul-E-Mail als deine standardmäßige Kontaktmethode festgelegt ist. Du kannst dies unter Einstellungen > Profil > <a href="${contactMethodsRoute}">Kontaktmethoden</a> tun.`,
        error: {
            enterPhoneEmail: 'Gib eine gültige E‑Mail-Adresse oder Telefonnummer ein',
            enterEmail: 'E-Mail eingeben',
            enterValidEmail: 'Gib eine gültige E-Mail-Adresse ein',
            tryDifferentEmail: 'Bitte versuche eine andere E-Mail-Adresse',
        },
    },
    cardTransactions: {
        notActivated: 'Nicht aktiviert',
        outOfPocket: 'Erstattungsfähig',
        companySpend: 'Nicht erstattungsfähig',
        personalCard: 'Private Karte',
        companyCard: 'Firmenkarte',
        expensifyCard: 'Expensify Karte',
        travelBilling: 'Konsolidierte Reiseabrechnung',
        travelCard: 'Reisekarte',
    },
    distance: {
        addStop: 'Stopp hinzufügen',
        address: 'Adresse',
        reuseRoute: 'Route wiederverwenden',
        reusePriorRoute: 'Vorherige Route wiederverwenden',
        choosePreviousRoute: 'Wählen Sie unten eine frühere Route aus:',
        findARoute: 'Route finden',
        lastUsed: ({date}: {date: string}) => `Zuletzt verwendet am ${date}`,
        end: 'Ende',
        waypointDescription: {
            start: 'Start',
            stop: 'Stopp',
        },
        mapPending: {
            title: 'Zuordnung ausstehend',
            subtitle: 'Die Karte wird erstellt, sobald du wieder online bist',
            onlineSubtitle: 'Einen Moment, wir richten die Karte ein',
            errorTitle: 'Kartenfehler',
            errorSubtitle: 'Beim Laden der Karte ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        },
        error: {
            selectSuggestedAddress: 'Bitte wählen Sie eine vorgeschlagene Adresse aus oder verwenden Sie den aktuellen Standort',
            mapOrGpsDistanceRequired: {
                title: 'GPS- oder Karteneingabe erforderlich',
                description: 'Dieser Workspace erfordert entweder kartenbasierte oder GPS-verfolgte Entfernungskosten.',
            },
        },
        odometer: {
            startReading: 'Mit dem Lesen beginnen',
            endReading: 'Lesen beenden',
            saveForLater: 'Für später speichern',
            totalDistance: 'Gesamtdistanz',
            startMessageWeb: 'Füge ein Foto deines Kilometerzählers vom <strong>Beginn</strong> deiner Fahrt hinzu. Ziehe eine Datei hierher oder wähle eine zum Hochladen aus.',
            endMessageWeb: 'Fügen Sie ein Foto Ihres Kilometerzählers vom <strong>Ende</strong> Ihrer Fahrt hinzu. Ziehen Sie eine Datei hierher oder wählen Sie eine zum Hochladen aus.',
            startTitle: 'Foto des Kilometerzähler-Starts',
            endTitle: 'Kilometerzähler-Endfoto',
            deleteOdometerPhoto: 'Kilometerzähler-Foto löschen',
            deleteOdometerPhotoConfirmation: 'Möchtest du dieses Kilometerzählerfoto wirklich löschen?',
            cameraAccessRequired: 'Für das Aufnehmen von Bildern ist der Kamerazugriff erforderlich.',
            snapPhotoStart: '<muted-text-label>Machen Sie zu <strong>Beginn</strong> Ihrer Fahrt ein Foto von Ihrem Kilometerzähler.</muted-text-label>',
            snapPhotoEnd: '<muted-text-label>Machen Sie ein Foto von Ihrem Kilometerzähler am <strong>Ende</strong> Ihrer Fahrt.</muted-text-label>',
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `Original: ${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `${distance} Pendelmeile entfernt`,
                    other: `${distance} Pendelmeilen entfernt`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `${distance} Pendelkilometer entfernt`,
                    other: `${distance} Pendelkilometer entfernt`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `${distance} Pendl${unit} basierend auf ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">Entfernungseinstellungen des Arbeitsbereichs</a>` : 'Arbeitsbereich-Entfernungseinstellungen'} entfernt.`,
        },
    },
    gps: {
        error: {
            failedToStart: 'Standortverfolgung konnte nicht gestartet werden.',
            failedToGetPermissions: 'Erforderliche Standortberechtigungen konnten nicht abgerufen werden.',
        },
        trackingDistance: 'Entfernung wird erfasst …',
        stopped: 'Angehalten',
        start: 'Start',
        stop: 'Stopp',
        save: 'Speichern',
        resume: 'Fortsetzen',
        discard: 'Verwerfen',
        edit: 'Bearbeiten',
        editStop: 'Haltepunkt bearbeiten',
        totalDistance: 'Gesamtdistanz',
        discardDistanceTrackingModal: {
            title: 'Entfernungsverfolgung verwerfen',
            prompt: 'Bist du sicher? Dadurch wird dein aktueller Ablauf verworfen und das kann nicht rückgängig gemacht werden.',
            confirm: 'Entfernungsverfolgung verwerfen',
        },
        zeroDistanceTripModal: {
            title: 'Ausgabe kann nicht erstellt werden',
            prompt: 'Sie können keine Ausgabe mit demselben Start- und Zielort erstellen.',
        },
        locationRequiredModal: {
            title: 'Standortzugriff erforderlich',
            prompt: 'Bitte erlaube den Standortzugriff in den Einstellungen deines Geräts, um die GPS‑Streckenverfolgung zu starten.',
            allow: 'Zulassen',
        },
        androidBackgroundLocationRequiredModal: {
            title: 'Standortzugriff im Hintergrund erforderlich',
            prompt: 'Bitte erlaube in den Geräteeinstellungen den Zugriff auf deinen Standort im Hintergrund (Option „Immer zulassen“), um die GPS-Distanzverfolgung zu starten.',
        },
        preciseLocationRequiredModal: {
            title: 'Genaue Standortangabe erforderlich',
            prompt: 'Bitte aktiviere in den Einstellungen deines Geräts die Option „Genauer Standort“, um die GPS‑Streckenverfolgung zu starten.',
        },
        desktop: {
            title: 'Strecke auf deinem Handy verfolgen',
            subtitle: 'Streckenkilometer automatisch per GPS erfassen und Fahrten sofort in Ausgaben umwandeln.',
            button: 'App herunterladen',
        },
        notification: {
            title: 'GPS-Tracking läuft',
            body: 'Gehe zur App, um abzuschließen',
        },
        continueGpsTripModal: {
            title: 'GPS-Fahrtaufzeichnung fortsetzen?',
            prompt: 'Es sieht so aus, als ob die App während deiner letzten GPS-Fahrt geschlossen wurde. Möchtest du die Aufzeichnung dieser Fahrt fortsetzen?',
            confirm: 'Reise fortsetzen',
            cancel: 'Reise anzeigen',
        },
        signOutWarningTripInProgress: {
            title: 'GPS-Tracking läuft',
            prompt: 'Bist du sicher, dass du die Reise verwerfen und dich abmelden möchtest?',
            confirm: 'Verwerfen und abmelden',
        },
        switchToODWarningTripInProgress: {
            title: 'GPS-Tracking läuft',
            prompt: 'Sind Sie sicher, dass Sie die GPS-Verfolgung beenden und zu Expensify Classic wechseln möchten?',
            confirm: 'Anhalten und wechseln',
        },
        switchAccountWarningTripInProgress: {
            title: 'GPS-Tracking läuft',
            prompt: 'Sind Sie sicher, dass Sie die GPS-Verfolgung beenden und das Konto wechseln möchten?',
            confirm: 'Anhalten und wechseln',
        },
        locationServicesRequiredModal: {
            title: 'Standortzugriff erforderlich',
            confirm: 'Einstellungen öffnen',
            prompt: 'Bitte erlaube den Standortzugriff in den Einstellungen deines Geräts, um die GPS‑Streckenverfolgung zu starten.',
        },
        gpsFloatingPillText: 'GPS-Verfolgung läuft...',
        liveActivity: {subtitle: 'Entfernungserfassung', button: 'Fortschritt anzeigen', lockScreenBadgeText: 'Entfernung', lockScreenTrackingText: 'Verfolge …'},
    },
    reportCardLostOrDamaged: {
        screenTitle: 'Zeugnis verloren oder beschädigt',
        nextButtonLabel: 'Weiter',
        reasonTitle: 'Warum benötigen Sie eine neue Karte?',
        cardDamaged: 'Meine Karte wurde beschädigt',
        cardLostOrStolen: 'Meine Karte wurde verloren oder gestohlen',
        confirmAddressTitle: 'Bitte bestätigen Sie die Postanschrift für Ihre neue Karte.',
        cardDamagedInfo: 'Ihre neue Karte kommt in 2–3 Werktagen an. Ihre aktuelle Karte funktioniert weiter, bis Sie Ihre neue Karte aktivieren.',
        cardLostOrStolenInfo: 'Ihre aktuelle Karte wird dauerhaft deaktiviert, sobald Ihre Bestellung aufgegeben wurde. Die meisten Karten treffen innerhalb weniger Werktage ein.',
        address: 'Adresse',
        deactivateCardButton: 'Karte deaktivieren',
        shipNewCardButton: 'Neue Karte versenden',
        addressError: 'Adresse ist erforderlich',
        reasonError: 'Grund ist erforderlich',
        successTitle: 'Ihre neue Karte ist unterwegs!',
        successDescription: 'Du musst sie aktivieren, sobald sie in ein paar Werktagen ankommt. In der Zwischenzeit kannst du eine virtuelle Karte verwenden.',
    },
    eReceipt: {
        guaranteed: 'Garantierte eQuittung',
        transactionDate: 'Transaktionsdatum',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: 'Beginne einen Chat, <success><strong>empfiehl eine:n Freund:in</strong></success>.',
            header: 'Chat starten, Freund empfehlen',
            closeAccessibilityLabel: 'Schließen, einen Chat starten, einen Freund empfehlen, Banner',
            body: 'Möchtest du, dass deine Freund*innen Expensify auch nutzen? Starte einfach einen Chat mit ihnen, und wir kümmern uns um den Rest.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: 'Reiche eine Ausgabe ein, <success><strong>wirb dein Team</strong></success>.',
            header: 'Reiche eine Ausgabe ein, wirb dein Team an',
            closeAccessibilityLabel: 'Schließen, eine Ausgabe einreichen, dein Team einladen, Banner',
            body: 'Möchtest du, dass dein Team Expensify auch nutzt? Reiche ihnen einfach eine Ausgabe ein und wir kümmern uns um den Rest.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: 'Eine:n Freund:in empfehlen',
            body: 'Möchtest du, dass deine Freunde Expensify auch nutzen? Chatte einfach mit ihnen, bezahle oder teile eine Ausgabe – wir kümmern uns um den Rest. Oder teile einfach deinen Einladungslink!',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: 'Eine:n Freund:in empfehlen',
            header: 'Eine:n Freund:in empfehlen',
            body: 'Möchtest du, dass deine Freunde Expensify auch nutzen? Chatte einfach mit ihnen, bezahle oder teile eine Ausgabe – wir kümmern uns um den Rest. Oder teile einfach deinen Einladungslink!',
        },
        copyReferralLink: 'Einladungslink kopieren',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `Chatten Sie mit Ihrer Kundenbetreuung in <a href="${href}">${adminReportName}</a>, um Hilfe zu erhalten`,
        default: `Schreiben Sie eine Nachricht an <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link> für Hilfe bei der Einrichtung`,
    },
    violations: {
        allTagLevelsRequired: 'Alle Tags erforderlich',
        autoReportedRejectedExpense: 'Diese Ausgabe wurde abgelehnt.',
        billableExpense: 'Abrechenbar nicht mehr gültig',
        cashExpenseWithNoReceipt: (formattedLimit?: string) => `Beleg erforderlich${formattedLimit ? `über ${formattedLimit}` : ''}`,
        categoryNotAllowed: 'Kategorie nicht erlaubt',
        categoryOutOfPolicy: 'Kategorie nicht mehr gültig',
        conversionSurcharge: (surcharge: number) => `${surcharge}% Umrechnungszuschlag angewendet`,
        customUnitOutOfPolicy: 'Satz für diesen Workspace ungültig',
        duplicatedTransaction: 'Möglicherweise dupliziert',
        fieldRequired: 'Berichtsfelder sind erforderlich',
        futureDate: 'Zukünftiges Datum nicht erlaubt',
        inactiveVendor: 'Anbieter nicht mehr gültig',
        invoiceMarkup: (invoiceMarkup: number) => `Um ${invoiceMarkup}% erhöht`,
        maxAge: (maxAge: number) => `Datum ist älter als ${maxAge} Tage`,
        missingCategory: 'Fehlende Kategorie',
        missingComment: 'Beschreibung für die ausgewählte Kategorie erforderlich',
        missingAttendees: 'Für diese Kategorie sind mehrere Teilnehmende erforderlich',
        missingTag: (tagName?: string) => `Fehlend ${tagName ?? 'Tag'}`,
        modifiedAmount: (type?: ViolationDataType, displayPercentVariance?: number) => {
            switch (type) {
                case 'distance':
                    return 'Betrag weicht von der berechneten Entfernung ab';
                case 'card':
                    return 'Betrag größer als Kartenumsatz';
                default:
                    if (displayPercentVariance) {
                        return `Betrag ist ${displayPercentVariance}% höher als der gescannte Beleg`;
                    }
                    return 'Betrag höher als gescannter Beleg';
            }
        },
        modifiedDate: 'Datum weicht vom gescannten Beleg ab',
        increasedDistance: (formattedRouteDistance?: string) =>
            formattedRouteDistance ? `Die Entfernung übersteigt die berechnete Route von ${formattedRouteDistance}` : 'Entfernung übersteigt die berechnete Route',
        nonExpensiworksExpense: 'Nicht-Expensiworks-Ausgabe',
        overAutoApprovalLimit: (formattedLimit: string) => `Ausgabe überschreitet das Auto-Genehmigungslimit von ${formattedLimit}`,
        overCategoryLimit: (formattedLimit: string) => `Betrag über dem Kategorie-Limit von ${formattedLimit}/Person`,
        overLimit: (formattedLimit: string) => `Betrag über dem Limit von ${formattedLimit}/Person`,
        overTripLimit: (formattedLimit: string) => `Betrag über dem Limit von ${formattedLimit}/Reise`,
        overLimitAttendee: (formattedLimit: string) => `Betrag über dem Limit von ${formattedLimit}/Person`,
        perDayLimit: (formattedLimit: string) => `Betrag über dem täglichen Kategorienlimit von ${formattedLimit}/Person`,
        receiptNotSmartScanned: 'Beleg- und Ausgabendetails manuell hinzugefügt.',
        receiptRequired: (formattedLimit?: string, category?: string) => {
            if (formattedLimit && category) {
                return `Beleg erforderlich bei Überschreitung der Kategoriegrenze von ${formattedLimit}`;
            }
            if (formattedLimit) {
                return `Beleg erforderlich über ${formattedLimit}`;
            }
            if (category) {
                return `Beleg erforderlich über Kategorielimit`;
            }
            return 'Beleg erforderlich';
        },
        itemizedReceiptRequired: (formattedLimit?: string) => `Einzelpostenbeleg erforderlich${formattedLimit ? `über ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes: string | string[]) => {
            const preMessage = 'Unzulässige Ausgabe:';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `Alkohol`;
                    case 'gambling':
                        return `Glücksspiel`;
                    case 'tobacco':
                        return `Tabak`;
                    case 'adultEntertainment':
                        return `Erwachsenenunterhaltung`;
                    case 'hotelIncidentals':
                        return `Nebenkosten im Hotel`;
                    case 'giftCard':
                        return `Geschenkkartenkäufe`;
                    case 'handwrittenReceipt':
                        return `handschriftliche Belege`;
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
        reviewRequired: 'Überprüfung erforderlich',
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
                return 'Beleg kann aufgrund einer unterbrochenen Bankverbindung nicht automatisch zugeordnet werden.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return 'Beleg kann aufgrund eines vorübergehenden Bankproblems nicht automatisch zugeordnet werden. Bitte versuchen Sie es später noch einmal.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return 'Beleg kann nicht automatisch zugeordnet werden, da Ihre Bankverbindung erneut authentifiziert werden muss.';
                    }
                    return isMarkAsCash
                        ? `Quittung kann nicht automatisch zugeordnet werden, da Ihre Bankverbindung erneut authentifiziert werden muss. Markieren Sie sie als Barzahlung, um dies zu ignorieren, oder <a href="${connectionLink}">verbinden Sie die Bank erneut</a>, um die Quittung zuzuordnen.`
                        : `Beleg kann nicht automatisch zugeordnet werden, da Ihre Bankverbindung erneut authentifiziert werden muss. <a href="${connectionLink}">Erneut verbinden</a>, um den Beleg zuzuordnen.`;
                }
                return isAdmin
                    ? `Bankverbindung muss erneut authentifiziert werden. <a href="${companyCardPageURL}">Erneut verbinden, um Beleg zuzuordnen</a>`
                    : 'Die Bankverbindung muss erneut authentifiziert werden. Bitten Sie eine Adminperson, die Verbindung wiederherzustellen, um den Beleg abzugleichen.';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return 'Beleg kann aufgrund einer unterbrochenen Bankverbindung nicht automatisch zugeordnet werden.';
                }
                return isMarkAsCash
                    ? `Beleg kann wegen unterbrochener Kartenverbindung nicht automatisch zugeordnet werden. Markieren Sie ihn als Barzahlung, um ihn zu ignorieren, oder <a href="${connectionLink}">reparieren Sie die Karte</a>, um den Beleg zuzuordnen.`
                    : `Beleg kann aufgrund einer unterbrochenen Kartenverbindung nicht automatisch zugeordnet werden. <a href="${connectionLink}">Karte reparieren</a>, um den Beleg zuzuordnen.`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin
                    ? `Bankverbindung unterbrochen. <a href="${companyCardPageURL}">Erneut verbinden, um Beleg zuzuordnen</a>`
                    : 'Bankverbindung unterbrochen. Bitten Sie eine Adminperson, die Verbindung wiederherzustellen, um den Beleg abzugleichen.';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin
                    ? `Bitten Sie ${member}, dies als Barzahlung zu markieren, oder warten Sie 7 Tage und versuchen Sie es erneut`
                    : 'Warten auf Zusammenführung mit Kartentransaktion.';
            }
            return '';
        },
        brokenConnection530Error: 'Beleg ausstehend wegen unterbrochener Bankverbindung',
        brokenConnection531Error: 'Beleg kann aufgrund eines vorübergehenden Bankproblems nicht automatisch zugeordnet werden. Bitte versuchen Sie es später noch einmal.',
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Beleg ausstehend wegen unterbrochener Bankverbindung. Bitte in <a href="${workspaceCompanyCardRoute}">Firmenkarten</a> beheben.</muted-text-label>`,
        memberBrokenConnectionError: 'Beleg ausstehend aufgrund einer unterbrochenen Bankverbindung. Bitte wende dich an eine Workspace-Admin, um das Problem zu beheben.',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Beleg ausstehend, da die Bankverbindung erneut authentifiziert werden muss. Bitte in <a href="${workspaceCompanyCardRoute}">Firmenkarten</a> beheben.</muted-text-label>`,
        memberReauthConnectionError: 'Beleg ausstehend, da die Bankverbindung erneut authentifiziert werden muss. Bitte wende dich an eine Workspace-Admin, um das Problem zu beheben.',
        markAsCashToIgnore: 'Als Barzahlung markieren, um sie zu ignorieren und Zahlung anzufordern.',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: 'Händler', date: 'Datum', amount: 'Betrag'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                const fieldList = translated.join(translated.length > 2 ? ', ' : ' und ');
                const verb = translated.length === 1 ? 'fehlt' : 'fehlen';
                return `Beleg-Scan fehlgeschlagen — ${fieldList} ${verb}.${canEdit ? ' Details manuell eingeben.' : ''}`;
            }
            return `Beleg-Scan fehlgeschlagen.${canEdit ? 'Details manuell eingeben.' : ''}`;
        },
        receiptGeneratedWithAI: 'Mögliche KI-generierte Quittung',
        someTagLevelsRequired: (tagName?: string) => `Fehlende ${tagName ?? 'Tag'}`,
        tagOutOfPolicy: (tagName?: string) => `${tagName ?? 'Tag'} nicht mehr gültig`,
        taxAmountChanged: 'Steuerbetrag wurde geändert',
        taxOutOfPolicy: (taxName?: string) => `${taxName ?? 'Steuer'} nicht mehr gültig`,
        taxRateChanged: 'Steuersatz wurde geändert',
        taxRequired: 'Fehlender Steuersatz',
        none: 'Keine',
        taxCodeToKeep: 'Wählen Sie, welchen Steuercode Sie beibehalten möchten',
        tagToKeep: 'Wählen Sie, welches Tag beibehalten werden soll',
        isTransactionReimbursable: 'Wähle, ob die Transaktion erstattungsfähig ist',
        merchantToKeep: 'Wähle aus, welchen Händler du behalten möchtest',
        descriptionToKeep: 'Wählen Sie aus, welche Beschreibung beibehalten werden soll',
        categoryToKeep: 'Wählen Sie aus, welche Kategorie beibehalten werden soll',
        isTransactionBillable: 'Wählen, ob die Transaktion abrechenbar ist',
        keepThisOne: 'Diesen behalten',
        confirmDetails: `Bestätige die Details, die du behältst`,
        confirmDuplicatesInfo: `Die Duplikate, die du nicht behältst, werden für die einreichende Person zur Löschung zurückgehalten.`,
        confirmDuplicatesRemovedInfo: `Die Duplikate, die du nicht behältst, werden entfernt.`,
        hold: 'Diese Ausgabe wurde zurückgestellt',
        resolvedDuplicates: 'Duplikat behoben',
        companyCardRequired: 'Firmenkartenkäufe erforderlich',
        noRoute: 'Bitte wähle eine gültige Adresse aus',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `Preis ist nur gültig von ${startDate} bis ${endDate}`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `Der Satz gilt erst ab dem ${startDate}`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `Satz gilt nur bis ${endDate}`,
        cannotMergeDuplicates: 'Sie können Ausgaben nur in Entwürfen oder offenen Berichten zusammenführen. Ziehen Sie den Bericht zurück und versuchen Sie es erneut.',
        overCategoryLimitPerNight: (formattedLimit: string) => `Nächtlicher Satz über dem Kategorienlimit von ${formattedLimit}/Person`,
        shortName: {
            allTagLevelsRequired: 'Alle Tags erforderlich',
            autoReportedRejectedExpense: 'Ausgabe abgelehnt',
            billableExpense: 'Verrechenbar nicht mehr gültig',
            cashExpenseWithNoReceipt: 'Beleg erforderlich',
            categoryNotAllowed: 'Kategorie nicht erlaubt',
            categoryOutOfPolicy: 'Kategorie nicht mehr gültig',
            companyCardRequired: 'Firmenkarte erforderlich',
            conversionSurcharge: 'Umrechnungszuschlag angewendet',
            customUnitOutOfPolicy: 'Satz für Arbeitsbereich ungültig',
            customUnitRateOutOfDateRange: 'Kurs außerhalb der gültigen Daten',
            duplicatedTransaction: 'Möglicher Duplikat',
            fieldRequired: 'Berichtsfeld erforderlich',
            futureDate: 'Zukünftiges Datum nicht zulässig',
            hold: 'Ausgabe angehalten',
            inactiveVendor: 'Lieferant nicht mehr gültig',
            increasedDistance: 'Entfernung überschreitet Route',
            invoiceMarkup: 'Rechnung mit Aufschlag versehen',
            itemizedReceiptRequired: 'Aufgeschlüsselter Beleg erforderlich',
            maxAge: 'Datum ist älter als das maximale Spesenalter',
            missingAttendees: 'Teilnehmende erforderlich',
            missingCategory: 'Fehlende Kategorie',
            missingComment: 'Beschreibung erforderlich',
            missingTag: 'Fehlendes Tag',
            modifiedAmount: 'Betrag geändert',
            modifiedDate: 'Änderungsdatum',
            noRoute: 'Keine gültige Route',
            nonExpensiworksExpense: 'Ausgabe außerhalb von Expensiworks',
            overAutoApprovalLimit: 'Über dem Auto-Genehmigungslimit',
            overCategoryLimit: 'Über Kategorienlimit',
            overLimit: 'Über Limit',
            overTripLimit: 'Über dem Reisekostenlimit',
            perDayLimit: 'Über Tageslimit',
            prohibitedExpense: 'Unzulässige Ausgabe',
            receiptGeneratedWithAI: 'Mögliche KI-generierte Quittung',
            receiptNotSmartScanned: 'Beleg manuell hinzugefügt',
            receiptRequired: 'Beleg erforderlich',
            rter: 'Kartenzuordnung ausstehend',
            smartscanFailed: 'Belegscan fehlgeschlagen',
            someTagLevelsRequired: 'Tag erforderlich',
            tagOutOfPolicy: 'Tag nicht mehr gültig',
            overLimitAttendee: 'Über Personenlimit',
            customRules: 'Verstoß gegen benutzerdefinierte Regel',
            ruleViolation: 'Regelverstoß',
            taxAmountChanged: 'Steuerbetrag geändert',
            taxOutOfPolicy: 'Steuersatz nicht mehr gültig',
            taxRateChanged: 'Steuersatz geändert',
            taxRequired: 'Fehlender Steuersatz',
            nonDefaultAmount: 'Nicht-Standardbetrag',
            nonDefaultBillable: 'Abweichende verrechenbare Einstellung',
            nonDefaultCategory: 'Nicht-Standardkategorie',
            nonDefaultComment: 'Nichtstandardbeschreibung',
            nonDefaultMerchant: 'Nicht-Standard-Händler',
            nonDefaultReimbursable: 'Nicht standardmäßige erstattungsfähige Einstellung',
            nonDefaultTag: 'Nicht-Standard-Tag',
            nonDefaultTax: 'Nicht-Standardsteuer',
            nonDefaultVendor: 'Nicht-Standardlieferant',
        },
        ruleViolation: {
            fallback: 'Verstößt gegen Spesenrichtlinie',
            anyExpense: 'Beliebige Ausgabe',
            expense: (adjectives: string) => (adjectives ? `${adjectives} Ausgabe` : 'Ausgabe'),
            perDiem: 'Tagespauschale',
            notExpenseType: (expenseType: string) => `kein(e) ${expenseType}`,
            billable: {enabled: 'Abrechenbar', disabled: 'Nicht verrechenbar'},
            reimbursable: {enabled: 'Erstattungsfähig', disabled: 'Nicht erstattungsfähig'},
            withoutCategory: 'ohne Kategorie',
            fromMerchant: (merchant: string) => `von ${merchant}`,
            notFromMerchant: (merchant: string) => `nicht von ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `von Händlern mit ${merchant}`,
            notFromMerchantsContaining: (merchant: string) => `nicht von Anbietern, die ${merchant} enthalten`,
            withVendor: (vendor: string) => `mit Händler ${vendor}`,
            withoutVendor: (vendor: string) => `ohne Anbieter ${vendor}`,
            fromVendor: (vendor: string) => `von ${vendor}`,
            notFromVendor: (vendor: string) => `nicht von ${vendor}`,
            overAmount: (amount: string) => `über ${amount}`,
            amountOrMore: (amount: string) => `${amount} oder mehr`,
            underAmount: (amount: string) => `unter ${amount}`,
            amountOrLess: (amount: string) => `${amount} oder weniger`,
            withoutTag: 'ohne Tag',
            tagged: (tag: string) => `markiert mit ${tag}`,
            inCurrency: (currency: string) => `in ${currency}`,
            notInCurrency: (currency: string) => `nicht in ${currency}`,
            paidInCurrency: (currency: string) => `bezahlt in ${currency}`,
            notPaidInCurrency: (currency: string) => `nicht bezahlt in ${currency}`,
            attachment: 'ein Anhang',
            attribute: (attribute: string) => `ein(e) ${attribute}`,
            withAttributes: (attributes: string) => `mit ${attributes}`,
            withoutAttributes: (attributes: string) => `ohne ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `bei ${merchantCode}`,
        },
        nonDefaultAmount: 'Betrag weicht von der Arbeitsplatzvorgabe ab',
        nonDefaultBillable: 'Verrechenbar weicht von der Arbeitsbereichsstandardeinstellung ab',
        nonDefaultCategory: 'Kategorie weicht von der Standardkategorie des Arbeitsbereichs ab',
        nonDefaultComment: 'Beschreibung weicht von der Standard-Workspace-Einstellung ab',
        nonDefaultMerchant: 'Händler weicht von der Standardvorgabe des Arbeitsbereichs ab',
        nonDefaultReimbursable: 'Erstattungsfähig weicht von der Standardarbeitsbereichseinstellung ab',
        nonDefaultTag: 'Tag weicht von der Arbeitsbereichs-Standardeinstellung ab',
        nonDefaultTax: 'Steuer unterscheidet sich von der Arbeitsbereichs-Standardeinstellung',
        nonDefaultVendor: 'Anbieter unterscheidet sich von der Arbeitsbereichs-Vorgabe',
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName: string) => `${fieldName} ist erforderlich`,
        reportContainsExpensesWithViolations: 'Der Bericht enthält Ausgaben mit Verstößen.',
        reportHasErrors: 'Der Bericht enthält Fehler.',
    },
    violationDismissal: {
        rter: {
            manual: 'hat diese Quittung als Barzahlung markiert',
        },
        duplicatedTransaction: {
            manual: 'Duplikat behoben',
        },
    },
    videoPlayer: {
        play: 'Wiedergeben',
        pause: 'Pause',
        fullscreen: 'Vollbild',
        playbackSpeed: 'Wiedergabegeschwindigkeit',
        expand: 'Erweitern',
        mute: 'Stummschalten',
        unmute: 'Stummschaltung aufheben',
        normal: 'Normal',
    },
    exitSurvey: {
        header: 'Bevor du gehst',
        reasonPage: {
            title: 'Bitte teilen Sie uns mit, warum Sie uns verlassen.',
            subtitle: 'Bevor du gehst, sag uns bitte, warum du zu Expensify Classic wechseln möchtest.',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Ich benötige eine Funktion, die nur in Expensify Classic verfügbar ist.',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Ich verstehe nicht, wie ich New Expensify verwenden soll.',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Ich verstehe, wie man das neue Expensify verwendet, aber ich bevorzuge das klassische Expensify.',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Welche Funktion benötigen Sie, die in New Expensify noch nicht verfügbar ist?',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Was möchten Sie tun?',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Warum bevorzugst du Expensify Classic?',
        },
        responsePlaceholder: 'Ihre Antwort',
        thankYou: 'Danke für das Feedback!',
        thankYouSubtitle: 'Ihre Antworten helfen uns, ein besseres Produkt zu entwickeln, mit dem Sie mehr erledigen können. Vielen Dank!',
        goToExpensifyClassic: 'Zu Expensify Classic wechseln',
        offlineTitle: 'Sie scheinst hier festzustecken …',
        offline:
            'Sie scheinen offline zu sein. Leider funktioniert Expensify Classic nicht offline, aber New Expensify schon. Wenn Sie Expensify Classic weiter verwenden möchten, versuchen Sie es erneut, wenn Sie eine Internetverbindung haben.',
        quickTip: 'Kurzer Tipp ...',
        quickTipSubTitle: 'Du kannst direkt zu Expensify Classic gehen, indem du expensify.com besuchst. Setze ein Lesezeichen dafür, um eine schnelle Abkürzung zu haben!',
        bookACall: 'Einen Anruf buchen',
        bookACallTitle: 'Möchtest du mit einem Produktmanager sprechen?',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: 'Direktes Chatten zu Ausgaben und Berichten',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: 'Alles mobil erledigen können',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: 'Reisen und Ausgaben mit der Geschwindigkeit eines Chats',
        },
        bookACallTextTop: 'Wenn Sie zu Expensify Classic wechseln, verzichten Sie auf Folgendes:',
        bookACallTextBottom:
            'Wir würden uns freuen, mit Ihnen zu telefonieren, um die Gründe besser zu verstehen. Sie können einen Anruf mit einer*m unserer leitenden Produktmanager*innen buchen, um Ihre Bedürfnisse zu besprechen.',
        takeMeToExpensifyClassic: 'Bring mich zu Expensify Classic',
        goBackJustOnce: 'Nur dieses Mal zurück',
    },
    systemMessage: {
        mergedWithCashTransaction: 'hat eine Quittung mit dieser Transaktion abgeglichen',
        mergedExpenseDeleted: 'hat Ausgaben zusammengeführt und eine in Gelöscht verschoben',
    },
    subscription: {
        authenticatePaymentCard: 'Zahlungskarte authentifizieren',
        mobileReducedFunctionalityMessage: 'In der mobilen App kannst du dein Abonnement nicht ändern.',
        badge: {
            freeTrial: ({count}: {count: number}) => ({
                one: 'Kostenlose Testversion: Noch 1 Tag übrig',
                other: `Kostenlose Testversion: Noch ${count} Tage übrig`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: 'Ihre Zahlungsinformationen sind veraltet',
                subtitle: (date: string) => `Aktualisiere deine Zahlungskarte bis zum ${date}, um weiterhin alle deine Lieblingsfunktionen nutzen zu können.`,
            },
            policyOwnerAmountOwedOverdue: {
                title: 'Ihre Zahlung konnte nicht verarbeitet werden',
                subtitle: (date?: string, purchaseAmountOwed?: string) =>
                    date && purchaseAmountOwed
                        ? `Ihre Belastung vom ${date} über ${purchaseAmountOwed} konnte nicht verarbeitet werden. Bitte fügen Sie eine Zahlungskarte hinzu, um den fälligen Betrag zu begleichen.`
                        : 'Bitte füge eine Zahlungsmethode hinzu, um den geschuldeten Betrag zu begleichen.',
            },
            policyOwnerUnderInvoicing: {
                title: 'Ihre Zahlungsinformationen sind veraltet',
                subtitle: (date: string) => `Ihre Zahlung ist überfällig. Bitte bezahlen Sie Ihre Rechnung bis zum ${date}, um eine Unterbrechung des Dienstes zu vermeiden.`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: 'Ihre Zahlungsinformationen sind veraltet',
                subtitle: 'Ihre Zahlung ist überfällig. Bitte begleichen Sie Ihre Rechnung.',
            },
            billingDisputePending: {
                title: 'Ihre Karte konnte nicht belastet werden',
                subtitle: (amountOwed: number, cardEnding: string) =>
                    `Sie haben die Belastung über ${amountOwed} für die Karte mit der Endziffer ${cardEnding} angefochten. Ihr Konto bleibt gesperrt, bis die Angelegenheit mit Ihrer Bank geklärt ist.`,
            },
            cardAuthenticationRequired: {
                title: 'Ihre Zahlungskarte wurde nicht vollständig authentifiziert.',
                subtitle: (cardEnding: string) => `Bitte schließen Sie den Authentifizierungsprozess ab, um Ihre Zahlungskarte mit der Endung ${cardEnding} zu aktivieren.`,
            },
            insufficientFunds: {
                title: 'Ihre Karte konnte nicht belastet werden',
                subtitle: (amountOwed: number) =>
                    `Ihre Zahlungskarte wurde aufgrund unzureichender Deckung abgelehnt. Bitte versuchen Sie es erneut oder fügen Sie eine neue Zahlungskarte hinzu, um Ihren offenen Saldo von ${amountOwed} zu begleichen.`,
            },
            cardExpired: {
                title: 'Ihre Karte konnte nicht belastet werden',
                subtitle: (amountOwed: number) =>
                    `Ihre Zahlungskarte ist abgelaufen. Bitte fügen Sie eine neue Zahlungskarte hinzu, um Ihren ausstehenden Saldo von ${amountOwed} zu begleichen.`,
            },
            cardExpireSoon: {
                title: 'Ihre Karte läuft bald ab',
                subtitle:
                    'Ihre Zahlungskarte läuft Ende dieses Monats ab. Klicken Sie unten auf das Dreipunkt-Menü, um sie zu aktualisieren und alle Ihre Lieblingsfunktionen weiterhin zu nutzen.',
            },
            retryBillingSuccess: {
                title: 'Erfolgreich!',
                subtitle: 'Ihre Karte wurde erfolgreich belastet.',
            },
            retryBillingError: {
                title: 'Ihre Karte konnte nicht belastet werden',
                subtitle:
                    'Bevor Sie es erneut versuchen, rufen Sie bitte direkt Ihre Bank an, um Expensify-Zahlungen zu autorisieren und eventuelle Sperren aufzuheben. Andernfalls versuchen Sie, eine andere Zahlungskarte hinzuzufügen.',
            },
            cardOnDispute: (amountOwed: string, cardEnding: string) =>
                `Sie haben die Belastung über ${amountOwed} für die Karte mit der Endziffer ${cardEnding} angefochten. Ihr Konto bleibt gesperrt, bis die Angelegenheit mit Ihrer Bank geklärt ist.`,
            preTrial: {
                title: 'Kostenlose Testversion starten',
                subtitle: 'Als nächsten Schritt <a href="#">schließe deine Einrichtungs-Checkliste ab</a>, damit dein Team mit der Spesenerfassung beginnen kann.',
            },
            trialStarted: {
                title: ({count}: {count: number}) => ({
                    one: 'Testversion: Noch 1 Tag übrig!',
                    other: `Testversion: Noch ${count} Tage übrig!`,
                }),
                badgeTitle: ({count}: {count: number}) => ({
                    one: 'Noch 1 Tag übrig!',
                    other: `Noch ${count} Tage übrig!`,
                }),
                subtitle: 'Füge eine Zahlungskarte hinzu, um alle deine Lieblingsfunktionen weiterhin nutzen zu können.',
            },
            trialEnded: {
                title: 'Ihre kostenlose Testversion ist abgelaufen',
                subtitle: 'Füge eine Zahlungskarte hinzu, um alle deine Lieblingsfunktionen weiterhin nutzen zu können.',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `Ihr Abonnement endet am ${date}`,
                subtitle: 'Aktivieren Sie die automatische Verlängerung, um Ihren aktuellen Preis zu behalten.',
                manage: 'Verwalten',
            },
            earlyDiscount: {
                claimOffer: 'Angebot einlösen',
                subscriptionPageTitle: (discountType: number) =>
                    `<strong>${discountType}% Rabatt im ersten Jahr!</strong> Fügen Sie einfach eine Zahlungskarte hinzu und starten Sie ein Jahresabonnement.`,
                onboardingChatTitle: (discountType: number) => `Zeitlich begrenztes Angebot: ${discountType}% Rabatt auf dein erstes Jahr!`,
                subtitle: (days: number, hours: number, minutes: number, seconds: number) =>
                    `Fordere innerhalb von ${days > 0 ? `${days}T :` : ''}${hours}Std : ${minutes}Min : ${seconds}Sek an`,
            },
            travelInvoiceOverdue: {
                title: 'Ihre Reiserechnung ist überfällig',
                subtitle: (date: string) => `Bezahlen Sie Ihre Reise-Rechnung bis zum ${date}, um weiterhin Reisen buchen zu können.`,
            },
            travelInvoiceOverdueLocked: {title: 'Reisebuchung ist pausiert', subtitle: 'Ihre Reiseabrechnung ist überfällig. Bezahlen Sie sie, um wieder Reisen buchen zu können.'},
        },
        cardSection: {
            title: 'Zahlung',
            subtitle: 'Füge eine Karte hinzu, um dein Expensify-Abonnement zu bezahlen.',
            addCardButton: 'Zahlungskarte hinzufügen',
            addPaymentCardTitle: 'Zahlungskarte hinzufügen',
            addCard: 'Karte hinzufügen',
            cardInfo: (name: string, expiration: string, currency: string) => `Name: ${name}, Ablaufdatum: ${expiration}, Währung: ${currency}`,
            cardNextPayment: (nextPaymentDate: string) => `Ihr nächstes Zahlungsdatum ist der ${nextPaymentDate}.`,
            cardEnding: (cardNumber: string) => `Karte endet auf ${cardNumber}`,
            changeCard: 'Zahlungskarte ändern',
            changeCurrency: 'Zahlungswährung ändern',
            cardNotFound: 'Keine Zahlungskarte hinzugefügt',
            retryPaymentButton: 'Zahlung erneut versuchen',
            authenticatePayment: 'Zahlung authentifizieren',
            requestRefund: 'Erstattung anfordern',
            requestRefundModal: {
                full: 'Eine Rückerstattung zu erhalten ist einfach: Stufen Sie Ihr Konto einfach vor Ihrem nächsten Rechnungsdatum herab und Sie erhalten eine Rückerstattung. <br /> <br /> Hinweis: Wenn Sie Ihr Konto herabstufen, werden Ihre Arbeitsbereiche gelöscht. Diese Aktion kann nicht rückgängig gemacht werden, aber Sie können jederzeit einen neuen Arbeitsbereich erstellen, wenn Sie es sich anders überlegen.',
                confirm: 'Workspace(s) löschen und herabstufen',
            },
            viewPaymentHistory: 'Zahlungsverlauf anzeigen',
        },
        yourPlan: {
            title: 'Ihr Tarif',
            exploreAllPlans: 'Alle Tarife anzeigen',
            customPricing: 'Individuelle Preise',
            asLowAs: (price: string) => `schon ab ${price} pro aktivem Mitglied/Monat`,
            pricePerMemberMonth: (price: string) => `${price} pro Mitglied/Monat`,
            pricePerMemberPerMonth: (price: string) => `${price} pro Mitglied und Monat`,
            perMemberMonth: 'pro Mitglied/Monat',
            collect: {
                title: 'Einziehen',
                description: 'Der Kleinunternehmens-Tarif, der dir Spesen, Reisen und Chat bietet.',
                priceAnnual: (lower: string, upper: string) => `Von ${lower}/aktivem Mitglied mit der Expensify Karte, ${upper}/aktivem Mitglied ohne die Expensify Karte.`,
                pricePayPerUse: (lower: string, upper: string) => `Von ${lower}/aktivem Mitglied mit der Expensify Karte, ${upper}/aktivem Mitglied ohne die Expensify Karte.`,
                benefit1: 'Belegerfassung',
                benefit2: 'Erstattungen',
                benefit3: 'Firmenkartenverwaltung',
                benefit4: 'Genehmigungen für Ausgaben und Reisen',
                benefit5: 'Reisebuchungen und Richtlinien',
                benefit6: 'QuickBooks-/Xero-Integrationen',
                benefit7: 'Chat über Ausgaben, Berichte und Räume',
                benefit8: 'KI- und menschlicher Support',
            },
            control: {
                title: 'Steuerung',
                description: 'Spesen, Reisen und Chat für größere Unternehmen.',
                priceAnnual: (lower: string, upper: string) => `Von ${lower}/aktivem Mitglied mit der Expensify Karte, ${upper}/aktivem Mitglied ohne die Expensify Karte.`,
                pricePayPerUse: (lower: string, upper: string) => `Von ${lower}/aktivem Mitglied mit der Expensify Karte, ${upper}/aktivem Mitglied ohne die Expensify Karte.`,
                benefit1: 'Alles im Collect-Tarif',
                benefit2: 'Genehmigungs-Workflows mit mehreren Ebenen',
                benefit3: 'Benutzerdefinierte Ausgabenregeln',
                benefit4: 'ERP-Integrationen (NetSuite, Sage Intacct, Oracle, Certinia)',
                benefit5: 'HR-Integrationen (Gusto, TriNet, Workday)',
                benefit6: 'SAML/SSO',
                benefit7: 'Individuelle Einblicke und Berichte',
                benefit8: 'Budgetierung',
            },
            thisIsYourCurrentPlan: 'Dies ist Ihr aktueller Tarif',
            downgrade: 'Downgrade auf Collect',
            upgrade: 'Upgrade auf Control',
            addMembers: 'Mitglieder hinzufügen',
            saveWithExpensifyTitle: 'Sparen mit der Expensify Karte',
            saveWithExpensifyDescription: 'Verwenden Sie unseren Einsparungsrechner, um zu sehen, wie das Cashback der Expensify Karte Ihre Expensify Rechnung reduzieren kann.',
            saveWithExpensifyButton: 'Mehr erfahren',
            plan: 'Plan',
        },
        compareModal: {
            comparePlans: 'Tarife vergleichen',
            subtitle: `<muted-text>Schalte die Funktionen frei, die du brauchst, mit dem passenden Tarif. <a href="${CONST.PRICING}">Sieh dir unsere Preisseite an</a> für eine vollständige Funktionsübersicht aller unserer Tarife.</muted-text>`,
        },
        details: {
            title: 'Abonnementdetails',
            annual: 'Jahresabonnement',
            creditBalance: 'Guthaben',
            taxExempt: 'Steuerbefreiungsstatus beantragen',
            taxExemptEnabled: 'Steuerbefreit',
            payPerUse: 'Nutzungsgbühr',
            subscriptionSize: 'Abonnementgröße',
            zeroCommitment: 'Keine Verpflichtung zum vergünstigten Jahresabonnementpreis',
        },
        subscriptionSize: {
            title: 'Abonnementgröße',
            yourSize: 'Die Größe Ihres Abonnements ist die Anzahl offener Plätze, die in einem bestimmten Monat von beliebigen aktiven Mitgliedern belegt werden können.',
            eachMonth:
                'Jeden Monat deckt Ihr Abonnement bis zu der oben festgelegten Anzahl aktiver Mitglieder ab. Jedes Mal, wenn Sie Ihre Abonnementgröße erhöhen, beginnen Sie ein neues 12-monatiges Abonnement mit dieser neuen Größe.',
            note: 'Hinweis: Ein aktives Mitglied ist jede Person, die Ausgabedaten, die mit dem Workspace Ihres Unternehmens verknüpft sind, erstellt, bearbeitet, eingereicht, genehmigt, erstattet oder exportiert hat.',
            confirmDetails: 'Bestätige die Details deines neuen Jahresabos:',
            subscriptionSize: 'Abonnementgröße',
            activeMembers: (size: number) => `${size} aktive Mitglieder/Monat`,
            subscriptionRenews: 'Abonnement verlängert sich',
            youCantDowngrade: 'Sie können Ihr Jahresabonnement während der Laufzeit nicht herabstufen.',
            youAlreadyCommitted: (size: number, date: string) =>
                `Sie haben sich bereits bis ${date} zu einem jährlichen Abonnement mit ${size} aktiven Mitgliedern pro Monat verpflichtet. Sie können am ${date} zu einem nutzungsbasierten Abonnement wechseln, indem Sie die automatische Verlängerung deaktivieren.`,
            error: {
                size: 'Bitte gib eine gültige Abonnementgröße ein',
                sameSize: 'Bitte gib eine andere Zahl als deine aktuelle Abonnementgröße ein',
            },
        },
        paymentCard: {
            addPaymentCard: 'Zahlungskarte hinzufügen',
            enterPaymentCardDetails: 'Gib deine Kartenzahlungsdaten ein',
            security: 'Expensify ist PCI-DSS-konform, verwendet eine Verschlüsselung auf Bankniveau und setzt redundante Infrastruktur ein, um Ihre Daten zu schützen.',
            learnMoreAboutSecurity: 'Erfahren Sie mehr über unsere Sicherheit.',
        },
        expensifyCode: {
            title: 'Expensify-Code',
            discountCode: 'Rabattcode',
            enterCode: 'Geben Sie einen Expensify-Code ein, um ihn auf Ihr Abonnement anzuwenden.',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `Du erhältst ${promoDiscount}% Rabatt auf deine nächsten ${validBillingCycles ? `${validBillingCycles} ` : ''}Abrechnungen.`,
            apply: 'Anwenden',
            error: {
                invalid: 'Dieser Code ist ungültig',
            },
        },
        paymentHistory: {
            title: 'Zahlungsverlauf anzeigen',
            subtitle: 'Ihre vollständige monatliche Zahlungshistorie, die diesem Konto belastet wurde.',
            payments: 'Zahlungen',
            inclTax: 'inkl. Steuern',
            empty: 'Noch keine Zahlungen.',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 aktiver Benutzer',
                other: `${count} aktive Benutzer`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 Mitglied',
                other: `${count} Mitglieder`,
            }),
            state: {paid: 'Bezahlt', cleared: 'Ausgeglichen', failed: 'Fehlgeschlagen', refunded: 'Erstattet', disputed: 'Angefochten', balanceTransfer: 'Saldoübertrag'},
            details: 'Zahlungsdetails',
            badge: {
                balanceTransferTo: ({email}: {email: string}) => `Saldoübertrag an ${email}`,
                balanceTransferFrom: ({email}: {email: string}) => `Saldoübertrag von ${email}`,
                disputedPending: ({date}: {date: string}) => `Angefochten am ${date} (Ausstehend)`,
                disputedRefunded: ({date}: {date: string}) => `Angefochten am ${date} (Erstattet)`,
                disputedClosed: ({date}: {date: string}) => `Angefochten am ${date} (Abgeschlossen)`,
                refundedOn: ({date}: {date: string}) => `Erstattet am ${date}`,
                refundedAmountOn: ({amount, date}: {amount: string; date: string}) => `${amount} erstattet am ${date}`,
            },
            billedTo: 'Abgerechnet an',
            activity: 'Aktivität',
            findActiveUser: 'Aktiven Benutzer suchen',
            findMember: 'Mitglied suchen',
            viewReceipt: 'Beleg anzeigen',
            viewInvoice: 'Rechnung anzeigen',
        },
        subscriptionSettings: {
            title: 'Abonnementeinstellungen',
            annual: 'Jährlich',
            autoRenew: 'Automatisch verlängern',
            autoIncrease: 'Jährliche Plätze automatisch erhöhen',
            disableAutoRenew: 'Automatische Verlängerung deaktivieren',
            helpUsImprove: 'Hilf uns, Expensify zu verbessern',
            whatsMainReason: 'Was ist der Hauptgrund, warum du die automatische Verlängerung deaktivierst?',
            renewsOn: (date: string) => `Verlängert sich am ${date}.`,
            pricingConfiguration: 'Die Preise hängen von der Konfiguration ab. Wählen Sie für den niedrigsten Preis ein Jahresabonnement und nutzen Sie die Expensify Karte.',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>Erfahren Sie mehr auf unserer <a href="${CONST.PRICING}">Preisseite</a> oder chatten Sie mit unserem Team in Ihrem ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">#admins-Raum.</a>` : '#admins-Raum.'}</muted-text>`,
            estimatedPrice: 'Geschätzter Preis',
            changesBasedOn: 'Dies ändert sich basierend auf Ihrer Nutzung der Expensify Karte und den untenstehenden Abooptionen.',
            collectBillingDescription: 'Collect-Arbeitsbereiche werden monatlich pro Mitglied ohne jährliche Verpflichtung abgerechnet.',
            pricing: 'Preise',
            subscriptionType: 'Abonnementstyp',
            memberCount: ({count}: {count: number}) => ({
                one: '1 Mitglied',
                other: `${count} Mitglieder`,
            }),
            sizeNotSet: `<muted-text-label>Wenn Sie Ihre Abonnementgröße jetzt nicht festlegen, legen wir sie automatisch basierend auf der Anzahl der aktiven Mitglieder in Ihrem ersten Monat fest. <a href="${CONST.PRICING}">Mehr erfahren</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `${code} angewendet`,
            addExpensifyCode: 'Expensify-Code hinzufügen',
            saveWithAnnualSubscription: 'Sparen Sie mit einem Jahresabonnement',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `Sparen Sie bis zu ${amountWithCurrency}/Monat pro aktivem Mitglied. Zusätzliche Plätze werden automatisch hinzugefügt, wenn aktive Nutzer:innen Ihr Abonnement überschreiten, wodurch sich Ihr jährliches Enddatum verlängert.`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>Wählen Sie für den niedrigsten Preis ein Jahresabonnement und holen Sie sich die Expensify Karte. Erfahren Sie mehr auf unserer <a href="${CONST.PRICING}">Preisseite</a> oder chatten Sie mit unserem Team in Ihrem ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">#admins-Raum.</a>` : '#admins-Raum.'}</muted-text>`,
            secretExpensifyCodeApplied: 'Expensify-Code angewendet',
        },
        cancelSubscription: {
            title: 'Abonnement kündigen',
            subtitle: 'Was ist der Hauptgrund, warum du dein Abonnement kündigst?',
            subscriptionCanceled: {
                title: 'Abonnement gekündigt',
                subtitle: 'Dein Jahresabonnement wurde gekündigt.',
                info: 'Wenn du deine(n) Arbeitsbereich(e) weiterhin nutzungsbasiert bezahlen möchtest, bist du startklar.',
                preventFutureActivity: (workspacesListRoute: string) =>
                    `Wenn du zukünftige Aktivitäten und Gebühren verhindern möchtest, musst du deinen <a href="${workspacesListRoute}">Workspace bzw. deine Workspaces löschen</a>. Bitte beachte, dass dir beim Löschen deines Workspace bzw. deiner Workspaces alle ausstehenden Aktivitäten in Rechnung gestellt werden, die im aktuellen Kalendermonat angefallen sind.`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `Um zukünftige Aktivitäten und Gebühren zu verhindern, <a href="${workspacesListRoute}">archiviere alle deine kostenpflichtigen Arbeitsbereiche</a>. Archivierte Arbeitsbereiche mit abrechenbaren Aktivitäten im aktuellen Monat werden weiterhin in deiner Rechnung berücksichtigt.`,
            },
            requestSubmitted: {
                title: 'Anfrage gesendet',
                subtitle:
                    'Danke, dass du uns mitgeteilt hast, dass du dein Abonnement kündigen möchtest. Wir prüfen deine Anfrage und melden uns in Kürze über deinen Chat mit <concierge-link>Concierge</concierge-link>.',
            },
            acknowledgement: `Mit dem Antrag auf Kündigung erkenne ich an und stimme zu, dass Expensify gemäß den Expensify-<a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>Nutzungsbedingungen</a> oder einer sonstigen anwendbaren Servicevereinbarung zwischen mir und Expensify nicht verpflichtet ist, einem solchen Antrag stattzugeben, und dass Expensify das alleinige Ermessen in Bezug auf die Genehmigung eines solchen Antrags behält.`,
        },
    },
    feedbackSurvey: {
        tooLimited: 'Funktionalität muss verbessert werden',
        tooExpensive: 'Zu teuer',
        inadequateSupport: 'Unzureichender Kundensupport',
        businessClosing: 'Unternehmensschließung, Verkleinerung oder Übernahme',
        additionalInfoTitle: 'Zu welcher Software wechselst du und warum?',
        additionalInfoInputLabel: 'Ihre Antwort',
    },
    roomChangeLog: {
        updateRoomDescription: 'setze die Raum­beschreibung auf:',
        clearRoomDescription: 'hat die Raumbeschreibung gelöscht',
        changedRoomAvatar: 'hat den Raum-Avatar geändert',
        removedRoomAvatar: 'hat den Raum-Avatar entfernt',
    },
    delegate: {
        switchAccount: 'Konten wechseln:',
        switch: 'Wechseln',
        copilot: 'Copilot',
        copilotDelegatedAccess: 'Copilot: Delegierter Zugriff',
        copilotDelegatedAccessDescription: 'Anderen Mitgliedern und Agenten den Zugriff auf Ihr Konto erlauben.',
        learnMoreAboutDelegatedAccess: 'Mehr über delegierten Zugriff erfahren',
        addCopilot: 'Copilot hinzufügen',
        membersCanAccessYourAccount: 'Diese Mitglieder haben Zugriff auf Ihr Konto:',
        youCanAccessTheseAccounts: 'Du kannst auf diese Konten zugreifen:',
        role: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Voll';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Begrenzt';
                default:
                    return '';
            }
        },
        genericError: 'Ups, etwas ist schiefgelaufen. Bitte versuche es noch einmal.',
        onBehalfOfMessage: (delegator: string) => `im Namen von ${delegator}`,
        accessLevel: 'Zugriffsberechtigung',
        confirmCopilot: 'Bestätige unten deine Assistenz.',
        accessLevelDescription: 'Wähle unten eine Zugriffsstufe. Sowohl Vollzugriff als auch Eingeschränkter Zugriff ermöglichen es Copilots, alle Unterhaltungen und Ausgaben zu sehen.',
        roleDescription: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Einem anderen Mitglied erlauben, in deinem Konto alle Aktionen in deinem Namen durchzuführen. Umfasst Chat, Einreichungen, Genehmigungen, Zahlungen, Einstellungsaktualisierungen und mehr.';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Einem anderen Mitglied erlauben, die meisten Aktionen in deinem Konto in deinem Namen durchzuführen. Genehmigungen, Zahlungen, Ablehnungen und Sperren sind ausgeschlossen.';
                default:
                    return '';
            }
        },
        removeCopilot: 'Copilot entfernen',
        removeCopilotConfirmation: 'Sind Sie sicher, dass Sie diesen Copilot entfernen möchten?',
        changeAccessLevel: 'Zugriffsebene ändern',
        makeSureItIsYou: 'Stellen wir sicher, dass du es bist',
        enterSecurityCode: (contactMethod: string) =>
            `Bitte geben Sie den Sicherheitscode ein, der an ${contactMethod} gesendet wurde, um eine:n Copilot:in hinzuzufügen. Er sollte innerhalb von ein bis zwei Minuten ankommen.`,
        enterSecurityCodeUpdate: (contactMethod: string) => `Bitte geben Sie den an ${contactMethod} gesendeten Sicherheitscode ein, um Ihre Copilot-Einstellungen zu aktualisieren.`,
        notAllowed: 'Nicht so schnell ...',
        noAccessMessage: Str.dedent(`
            Als Copilot hast du keinen Zugriff auf diese Seite. Entschuldigung!
        `),
        notAllowedMessage: (accountOwnerEmail: string) =>
            `Als <a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">Copilot</a> von ${accountOwnerEmail} hast du keine Berechtigung, diese Aktion auszuführen. Entschuldigung!`,
        removeCopilotAccess: 'Meinen Copilot-Zugriff entfernen',
        removeCopilotAccessTitle: 'Copilot-Zugriff entfernen?',
        removeCopilotAccessConfirmation: (delegatorName: string) =>
            `Sind Sie sicher, dass Sie Ihren Copilot-Zugriff auf das Expensify-Konto von ${delegatorName} entfernen möchten? Diese Aktion kann nicht rückgängig gemacht werden.`,
        removeCopilotAccessConfirm: 'Zugriff entfernen',
        copilotAccess: 'Copilot-Zugriff',
        leaveAccount: 'Konto verlassen',
        leaveAccountConfirmationText: 'Sie kehren zu Ihrem eigenen Konto zurück. Sie werden nicht vollständig abgemeldet.',
    },
    debug: {
        debug: 'Debug',
        details: 'Details',
        JSON: 'JSON',
        reportActions: 'Aktionen',
        reportActionPreview: 'Vorschau',
        nothingToPreview: 'Nichts zur Vorschau',
        editJson: 'JSON bearbeiten:',
        preview: 'Vorschau:',
        missingProperty: ({propertyName}: {propertyName: string}) => `${propertyName} fehlt`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `Ungültige Eigenschaft: ${propertyName} – Erwartet: ${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `Ungültiger Wert – erwartet: ${expectedValues}`,
        missingValue: 'Fehlender Wert',
        createReportAction: 'Berichtaktion erstellen',
        reportAction: 'Reportaktion',
        report: 'Bericht',
        transaction: 'Transaktion',
        violations: 'Verstöße',
        transactionViolation: 'Transaktionsverstoß',
        hint: 'Datenänderungen werden nicht an das Backend gesendet',
        textFields: 'Textfelder',
        numberFields: 'Zahlenfelder',
        booleanFields: 'Boolesche Felder',
        constantFields: 'Konstante Felder',
        dateTimeFields: 'Datum/Uhrzeit-Felder',
        date: 'Datum',
        time: 'Zeit',
        none: 'Keine',
        visibleInLHN: 'Sichtbar in der LHN',
        GBR: 'GBR',
        RBR: 'RBR',
        true: 'wahr',
        false: 'falsch',
        viewReport: 'Bericht anzeigen',
        viewTransaction: 'Transaktion anzeigen',
        createTransactionViolation: 'Transaktionsverstoß erstellen',
        reasonVisibleInLHN: {
            hasDraftComment: 'Hat Entwurfskommentar',
            hasGBR: 'Hat GBR',
            hasRBR: 'Hat RBR',
            pinnedByUser: 'Von Mitglied angeheftet',
            hasIOUViolations: 'Hat IOU-Verstöße',
            hasAddWorkspaceRoomErrors: 'Hat Fehler beim Hinzufügen des Arbeitsbereichsraums',
            isUnread: 'Ist ungelesen (Fokusmodus)',
            isArchived: 'Ist archiviert (neuester Modus)',
            isSelfDM: 'Ist Selbst-DM',
            isFocused: 'Ist vorübergehend fokussiert',
        },
        reasonGBR: {
            hasJoinRequest: 'Hat Beitrittsanfrage (Adminraum)',
            isUnreadWithMention: 'Ist ungelesen mit Erwähnung',
            isWaitingForAssigneeToCompleteAction: 'Wartet darauf, dass die zuständige Person die Aktion ausführt',
            hasChildReportAwaitingAction: 'Hat untergeordneten Bericht mit ausstehender Aktion',
            hasUnresolvedCardFraudAlert: 'Hat eine nicht gelöste Kartenbetrugswarnung',
            hasDEWApproveFailed: 'DEW-Genehmigung fehlgeschlagen',
        },
        reasonRBR: {
            hasErrors: 'Hat Fehler in den Bericht- oder Berichtaktionsdaten',
            hasViolations: 'Hat Verstöße',
            hasTransactionThreadViolations: 'Hat Transaktions-Thread-Verstöße',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: 'Es gibt einen Bericht, der auf eine Aktion wartet',
            theresAReportWithErrors: 'Es gibt einen Bericht mit Fehlern',
            theresAWorkspaceWithCustomUnitsErrors: 'Es gibt einen Workspace mit Fehlern bei benutzerdefinierten Einheiten',
            theresAProblemWithAWorkspaceMember: 'Es gibt ein Problem mit einem Workspace-Mitglied',
            theresAProblemWithAWorkspaceReimbursementExport: 'Es gab ein Problem mit einer Exporteinstellung für die Workspace-Verbindung.',
            theresAProblemWithAContactMethod: 'Es gibt ein Problem mit einer Kontaktmethode',
            aContactMethodRequiresVerification: 'Eine Kontaktmethode erfordert eine Verifizierung',
            theresAProblemWithAPaymentMethod: 'Es gibt ein Problem mit einer Zahlungsmethode',
            theresAProblemWithAWorkspace: 'Es gibt ein Problem mit einem Arbeitsbereich',
            theresAProblemWithYourReimbursementAccount: 'Es gibt ein Problem mit deinem Erstattungskonto',
            theresABillingProblemWithYourSubscription: 'Es gibt ein Abrechnungsproblem mit deinem Abonnement',
            yourSubscriptionHasBeenSuccessfullyRenewed: 'Dein Abonnement wurde erfolgreich verlängert',
            theresWasAProblemDuringAWorkspaceConnectionSync: 'Während der Synchronisierung der Workspace-Verbindung ist ein Problem aufgetreten',
            theresAProblemWithYourWallet: 'Es gibt ein Problem mit deinem Wallet',
            theresAProblemWithYourWalletTerms: 'Es gibt ein Problem mit deinen Wallet-Bedingungen',
            aBankAccountIsLocked: 'Ein Bankkonto ist gesperrt',
            completeHrSetup: 'HR-Einrichtung abschließen',
            theresAProblemWithAnHRConnection: 'Es gibt ein Problem mit einer HR-Verbindung',
            theresAProblemWithYourAgent: 'Es gibt ein Problem mit Ihrem/Ihren Agent(en)',
            theresAProblemWithAGmailConnection: 'Es gibt ein Problem mit einer Gmail-Verbindung',
        },
    },
    emptySearchView: {
        takeATestDrive: 'Mach eine Probefahrt',
    },
    migratedUserWelcomeModal: {
        title: 'Willkommen bei New Expensify!',
        subtitle: 'Es enthält alles, was du an unserem klassischen Erlebnis liebst, plus jede Menge Upgrades, die dein Leben noch einfacher machen:',
        confirmText: 'Los geht’s!',
        helpText: '2-min-Demo testen',
        features: {
            search: 'Leistungsstärkere Suche auf Mobilgerät, Web und Desktop',
            concierge: 'Integrierte Concierge-AI zur Automatisierung Ihrer Ausgaben',
            chat: 'Bei jeder Ausgabe chatten, um Fragen schnell zu klären',
        },
    },
    submitPlanWelcomeModal: {
        title: 'Möchtest du einen KOSTENLOSEN Mitarbeitertarif?',
        description: 'Warte nicht, bis dein Unternehmen Expensify einführt. Wir haben einen kostenlosen Tarif nur für dich entwickelt:',
        confirmText: 'Kostenlosen Tarif holen',
        dismissText: 'Nein, danke',
        features: {
            getReimbursed: 'Schneller erstattet werden – direkt in Expensify',
            buildReports: 'Erstelle Ausgabenberichte in Sekunden',
            categorize: 'Kategorisiere deine Ausgaben',
            inviteBoss: 'Lade deinen Chef ein, wenn du bereit bist',
        },
    },
    productMarketingWindow: {
        member: {
            heading: 'Kilometer im Autopilot',
            body: 'Springen Sie direkt zu Ihren häufigen Fahrten und korrigieren Sie den Standort eines Stopps, ohne von vorne zu beginnen.',
        },
        admin: {
            heading: 'Kilometer automatisch erledigt',
            body: 'Kilometersätze, die sich selbst aktuell halten, plus volle Kontrolle darüber, wie Fahrten erfasst werden.',
        },
    },
    productTrainingTooltip: {
        conciergeLHNGBR: '<tooltip>Beginne <strong>hier!</strong></tooltip>',
        accountSwitcher: '<tooltip>Sie können jetzt als Copilot in ein anderes Konto einsteigen!</tooltip>',
        outstandingFilter: '<tooltip>Nach Ausgaben filtern,\ndie <strong>genehmigt werden müssen</strong></tooltip>',
        scanTestDriveTooltip: '<tooltip>Sende diese Quittung, um\n<strong>die Probefahrt abzuschließen!</strong></tooltip>',
        gpsTooltip: '<tooltip>GPS-Tracking läuft! Wenn du fertig bist, stoppe die Aufzeichnung unten.</tooltip>',
        hasFilterNegation: '<tooltip>Suchen Sie nach Ausgaben ohne Belege mit <strong>-has:receipt</strong>.</tooltip>',
        mileageRateAutoUpdated: '<tooltip>Wir haben den Kurs basierend auf Ihrem Reisedatum aktualisiert.</tooltip>',
        markAllAsRead: '<tooltip>Rechtsklick, um <strong>alles als gelesen zu markieren</strong>.</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>Lange drücken, um <strong>alles als gelesen zu markieren</strong>.</tooltip>',
        connectionsMoved: 'Alle Ihre Verbindungen an einem Ort',
    },
    discardChangesConfirmation: {
        title: 'Änderungen verwerfen?',
        body: 'Möchtest du die von dir vorgenommenen Änderungen wirklich verwerfen?',
        confirmText: 'Änderungen verwerfen',
    },
    scheduledCall: {
        book: {
            title: 'Anruf planen',
            description: 'Finde eine Uhrzeit, die für dich passt.',
            slots: ({date}: {date: string}) => `<muted-text>Verfügbare Zeiten für <strong>${date}</strong></muted-text>`,
        },
        confirmation: {
            title: 'Anruf bestätigen',
            description: 'Stell sicher, dass die Details unten für dich gut aussehen. Sobald du den Anruf bestätigst, senden wir dir eine Einladung mit weiteren Informationen.',
            setupSpecialist: 'Ihre Account Managerin / Ihr Account Manager',
            meetingLength: 'Meetingdauer',
            dateTime: 'Datum & Uhrzeit',
            minutes: '30 Minuten',
        },
        callScheduled: 'Anruf geplant',
    },
    autoSubmitModal: {
        title: 'Alles klar und eingereicht!',
        description: 'Alle Warnungen und Verstöße wurden gelöscht, sodass:',
        submittedExpensesTitle: 'Diese Ausgaben wurden eingereicht',
        submittedExpensesDescription: 'Diese Ausgaben wurden an Ihre*n Genehmiger*in gesendet, können aber noch bearbeitet werden, bis sie genehmigt sind.',
        pendingExpensesTitle: 'Ausstehende Ausgaben wurden verschoben',
        pendingExpensesDescription: 'Alle ausstehenden Kartenausgaben wurden in einen separaten Bericht verschoben, bis sie gebucht werden.',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: 'Mach eine 2-minütige Probefahrt',
        },
        banner: {
            currentlyTestDrivingExpensify: 'Du testest Expensify gerade ausprobieren',
            readyForTheRealThing: 'Bereit für das Richtige?',
            getStarted: 'Loslegen',
        },
        employeeInviteMessage: (name: string) => `# ${name} hat dich eingeladen, Expensify zu testen
Hey! Ich habe gerade für uns *3 kostenlose Monate* bekommen, um Expensify zu testen – die schnellste Art, Spesen abzurechnen.

Hier ist ein *Testbeleg*, um dir zu zeigen, wie es funktioniert:`,
    },
    export: {
        downloadStatementPDF: 'Kontoauszug herunterladen',
        basicExport: 'Standardexport',
        reportLevelExport: 'Alle Daten – Berichtsebene',
        expenseLevelExport: 'Alle Daten – Ausgabenebene',
        multipleTaxExport: 'Kanadischer Export mit mehreren Steuern',
        reconciliationAllExpenses: 'Abstimmung - Alle Ausgaben',
        exportInProgress: 'Export wird ausgeführt',
        conciergeWillSend: 'Concierge wird dir die Datei in Kürze senden.',
        currentView: 'Aktuelle Ansicht',
        currentViewGroupsOnly: 'Aktuelle Ansicht (nur Gruppen)',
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
        receiptsFailedBody: 'Ihre Belege konnten nicht heruntergeladen werden. Bitte versuchen Sie es später erneut.',
        noReceiptsTitle: 'Keine Belege zum Herunterladen',
        noReceiptsBody: 'Keine der Ausgaben in diesem Bericht hat herunterladbare Belege.',
        receiptsPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} von ${total} Belegen wurden erfolgreich exportiert. Falls der Download nicht automatisch gestartet wurde, verwenden Sie die Schaltfläche unten.`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Close',
        truncatedBody: 'Achtung! Dieser Export war zu groß und wurde auf die ersten 50.000 Berichte begrenzt, die Ihrer Suche entsprachen.',
    },
    domain: {
        notVerified: 'Nicht verifiziert',
        retry: 'Wiederholen',
        requestSent: 'Anfrage gesendet',
        requestAccessError: 'Wir konnten deine Anfrage nicht senden. Bitte versuche es erneut.',
        verifyDomain: {
            title: 'Domain bestätigen',
            beforeProceeding: ({domainName}: {domainName: string}) =>
                `Bevor du fortfährst, bestätige, dass du <strong>${domainName}</strong> besitzt, indem du seine DNS-Einstellungen aktualisierst.`,
            accessYourDNS: ({domainName}: {domainName: string}) => `Greife auf deinen DNS-Anbieter zu und öffne die DNS-Einstellungen für <strong>${domainName}</strong>.`,
            addTXTRecord: 'Fügen Sie den folgenden TXT-Eintrag hinzu:',
            saveChanges: 'Änderungen speichern und hierher zurückkehren, um Ihre Domain zu verifizieren.',
            youMayNeedToConsult: `Möglicherweise müssen Sie die IT-Abteilung Ihrer Organisation hinzuziehen, um die Verifizierung abzuschließen. <a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">Weitere Informationen</a>.`,
            warning: 'Nach der Verifizierung erhalten alle Expensify-Mitglieder in Ihrer Domain eine E-Mail, dass ihre Konten unter Ihrer Domain verwaltet werden.',
            codeFetchError: 'Bestätigungscode konnte nicht abgerufen werden',
            genericError: 'Wir konnten Ihre Domain nicht verifizieren. Bitte versuchen Sie es erneut und wenden Sie sich an Concierge, wenn das Problem weiterhin besteht.',
        },
        domainVerified: {
            title: 'Domain verifiziert',
            header: 'Wooo! Deine Domain wurde verifiziert',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>Die Domain <strong>${domainName}</strong> wurde erfolgreich verifiziert und Sie können jetzt SAML und andere Sicherheitsfunktionen einrichten.</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'SAML Single Sign-On (SSO)',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text><a href="${CONST.SAML_HELP_URL}">SAML-SSO</a> ist eine Sicherheitsfunktion, mit der Sie besser steuern können, wie sich Mitglieder mit <strong>${domainName}</strong>-E-Mails bei Expensify anmelden. Um sie zu aktivieren, müssen Sie sich als autorisierte*r Unternehmensadministrator*in verifizieren.</muted-text>`,
            fasterAndEasierLogin: 'Schnelleres und einfacheres Anmelden',
            moreSecurityAndControl: 'Mehr Sicherheit und Kontrolle',
            onePasswordForAnything: 'Ein Passwort für alles',
        },
        goToDomain: 'Zur Domain wechseln',
        samlLogin: {
            title: 'SAML-Anmeldung',
            subtitle: `<muted-text>Mitgliedsanmeldung mit <a href="${CONST.SAML_HELP_URL}">SAML Single Sign-On (SSO)</a> einrichten.</muted-text>`,
            enableSamlLogin: 'SAML-Anmeldung aktivieren',
            allowMembers: 'Mitgliedern die Anmeldung mit SAML ermöglichen.',
            requireSamlLogin: 'SAML-Anmeldung erforderlich',
            anyMemberWillBeRequired: 'Alle Mitglieder, die sich mit einer anderen Methode angemeldet haben, müssen sich über SAML erneut authentifizieren.',
            enableError: 'SAML-Aktivierungseinstellung konnte nicht aktualisiert werden',
            requireError: 'SAML-Anforderungseinstellung konnte nicht aktualisiert werden',
            disableSamlRequired: 'Deaktivierung von SAML erforderlich',
            oktaWarningPrompt: 'Bist du sicher? Dadurch wird auch Okta SCIM deaktiviert.',
            requireWithEmptyMetadataError: 'Bitte fügen Sie unten die Metadaten des Identitätsanbieters hinzu, um dies zu aktivieren',
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>Bitte deaktiviere <a href="${twoFactorAuthSettingsUrl}">Zwei-Faktor-Authentifizierung erzwingen</a>, um die SAML-Anmeldung zu aktivieren.</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'SAML-Konfigurationsdetails',
            subtitle: 'Verwende diese Angaben, um SAML einzurichten.',
            identityProviderMetadata: 'Metadaten des Identitätsanbieters',
            entityID: 'Entitäts-ID',
            nameIDFormat: 'Name-ID-Format',
            loginUrl: 'Login-URL',
            acsUrl: 'ACS-URL (Assertion Consumer Service)',
            logoutUrl: 'Logout-URL',
            sloUrl: 'SLO-URL (Single Logout)',
            serviceProviderMetaData: 'Service-Provider-Metadaten',
            oktaScimToken: 'Okta-SCIM-Token',
            revealToken: 'Token anzeigen',
            fetchError: 'SAML-Konfigurationsdetails konnten nicht abgerufen werden',
            setMetadataGenericError: 'SAML-Metadaten konnten nicht festgelegt werden',
        },
        accessRestricted: {
            headerTitle: 'Zugriff eingeschränkt',
            title: 'Verifizierung erforderlich',
            description: (domainName: string) =>
                `<muted-text><centered-text>Bitte bestätige dich als autorisierte/r Firmenadministrator/in für <strong>${domainName}</strong> oder fordere Zugriff von bestehenden Administratoren an.</centered-text></muted-text>`,
            requestAdminAccess: 'Admin-Zugriff anfordern',
            verifyYourself: 'Verifiziere dich',
        },
        addDomain: {
            title: 'Domain hinzufügen',
            subtitle: 'Gib den Namen der privaten Domain ein, auf die du zugreifen möchtest (z. B. expensify.com).',
            domainName: 'Domainname',
            newDomain: 'Neue Domain',
            alreadyHaveAccessError: 'Diese Domain existiert bereits in deinem Konto.',
        },
        domainAlreadyExists: {
            headerTitle: 'Domain existiert',
            title: 'Domain bereits eingerichtet. Zugriff anfragen?',
            description: 'Jemand hat diese Domain bereits in Expensify eingerichtet. Möchtest du Administratorzugriff anfragen?',
            requestAccess: 'Admin-Zugriff anfragen',
        },
        domainAdded: {
            title: 'Domain hinzugefügt',
            description: 'Als Nächstes müssen Sie den Besitz der Domain verifizieren und Ihre Sicherheitseinstellungen anpassen.',
            configure: 'Konfigurieren',
        },
        enhancedSecurity: {
            title: 'Erhöhte Sicherheit',
            subtitle: 'Mitglieder Ihrer Domain verpflichten, sich über Single Sign-On anzumelden, die Erstellung von Workspaces einschränken und mehr.',
            enable: 'Aktivieren',
        },
        domainAdmins: 'Domain-Admins',
        admins: {
            title: 'Admins',
            findAdmin: 'Admin finden',
            primaryContact: 'Hauptansprechperson',
            addPrimaryContact: 'Hauptkontakt hinzufügen',
            setPrimaryContactError: 'Primären Kontakt konnte nicht festgelegt werden. Bitte versuche es später erneut.',
            consolidatedDomainBilling: 'Konsolidierte Domain-Abrechnung',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>Wenn diese Option aktiviert ist, bezahlt die primäre Kontaktperson alle Workspaces, die Mitgliedern von <strong>${domainName}</strong> gehören, und erhält alle Abrechnungsbelege.</muted-text-label></comment>`,
            consolidatedDomainBillingError: 'Die konsolidierte Domain-Abrechnung konnte nicht geändert werden. Bitte versuchen Sie es später noch einmal.',
            addAdmin: 'Admin hinzufügen',
            addAdminError: 'Dieses Mitglied kann nicht als Admin hinzugefügt werden. Bitte versuche es erneut.',
            requests: 'Anfragen',
            approveRequestError: 'Diese Anfrage kann nicht genehmigt werden. Bitte versuche es erneut.',
            declineRequestError: 'Diese Anfrage kann nicht abgelehnt werden. Bitte versuche es erneut.',
            revokeAdminAccess: 'Adminzugriff widerrufen',
            cantRevokeAdminAccess: 'Adminzugriff kann beim technischen Kontakt nicht widerrufen werden',
            error: {
                removeAdmin: 'Dieser Benutzer kann nicht als Admin entfernt werden. Bitte versuche es erneut.',
                removeDomain: 'Diese Domain kann nicht entfernt werden. Bitte versuche es erneut.',
                removeDomainNameInvalid: 'Bitte geben Sie Ihren Domainnamen ein, um ihn zurückzusetzen.',
            },
            resetDomain: 'Domain zurücksetzen',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `Bitte gib zur Bestätigung des Zurücksetzens der Domain <strong>${domainName}</strong> ein.`,
            enterDomainName: 'Gib hier deinen Domainnamen ein',
            resetDomainInfo: `Diese Aktion ist <strong>dauerhaft</strong> und die folgenden Daten werden gelöscht: <br/> <bullet-list><bullet-item>Firmenkartenzugänge und alle nicht eingereichten Ausgaben dieser Karten</bullet-item><bullet-item>SAML- und Gruppeneinstellungen</bullet-item><bullet-item>Reisedaten und Zugang zu Expensify Travel</bullet-item></bullet-list> Alle Konten, Arbeitsbereiche, Berichte, Ausgaben und anderen Daten bleiben erhalten. <br/><br/>Hinweis: Sie können diese Domain aus Ihrer Domainliste entfernen, indem Sie die zugehörige E-Mail-Adresse aus Ihren <a href="#">Kontaktmethoden</a> löschen.`,
        },
        domainMembers: 'Domänenmitglieder',
        members: {
            title: 'Mitglieder',
            findMember: 'Mitglied finden',
            addMember: 'Mitglied hinzufügen',
            allMembers: 'Alle Mitglieder',
            email: 'E-Mail-Adresse',
            closeAccount: () => ({
                one: 'Konto schließen',
                other: 'Konten schließen',
            }),
            closeAccountPrompt: 'Bist du sicher? Diese Aktion ist dauerhaft.',
            forceCloseAccount: () => ({one: 'Konto zwangsweise schließen', other: 'Konten zwangsweise schließen'}),
            safeCloseAccount: () => ({
                one: 'Konto sicher schließen',
                other: 'Konten sicher schließen',
            }),
            closeAccountInfo: () => ({
                one: 'Wir empfehlen, das Konto sicher zu schließen, um das Schließen zu überspringen, falls Folgendes vorliegt: <bullet-list><bullet-item>Ausstehende Genehmigungen</bullet-item><bullet-item>Aktive Erstattungen</bullet-item><bullet-item>Keine alternativen Anmeldemethoden</bullet-item></bullet-list>Andernfalls können Sie die oben genannten Sicherheitsvorkehrungen ignorieren und das ausgewählte Konto zwangsweise schließen.',
                other: 'Wir empfehlen, die Konten sicher zu schließen, um das Schließen zu überspringen, falls Folgendes vorliegt: <bullet-list><bullet-item>Ausstehende Genehmigungen</bullet-item><bullet-item>Aktive Erstattungen</bullet-item><bullet-item>Keine alternativen Anmeldemethoden</bullet-item></bullet-list>Andernfalls können Sie die oben genannten Sicherheitsvorkehrungen ignorieren und die ausgewählten Konten zwangsweise schließen.',
            }),
            error: {
                removeMember: 'Dieser Benutzer kann nicht entfernt werden. Bitte versuche es erneut.',
                addMember: 'Dieses Mitglied kann nicht hinzugefügt werden. Bitte versuche es erneut.',
                vacationDelegate: 'Dieser Benutzer kann nicht als Urlaubsvertretung festgelegt werden. Bitte versuche es erneut.',
                moveMember: 'Dieses Mitglied kann nicht verschoben werden. Bitte versuchen Sie es erneut.',
                moveMemberNotPolicyAdmin:
                    'Das Mitglied kann nicht in die Domänengruppe verschoben werden. Sie müssen Richtlinienadministrator für die bevorzugte Richtlinie sein, die für die Domänengruppe festgelegt ist, in die Sie diesen Benutzer verschieben möchten.',
            },
            reportSuspiciousActivityPrompt: (email: string) =>
                `Bist du sicher? Dadurch wird das Konto von <strong>${email}</strong> gesperrt. <br /><br /> Unser Team wird das Konto anschließend überprüfen und unbefugten Zugriff entfernen. Um den Zugriff wiederherzustellen, muss die Person mit Concierge zusammenarbeiten.`,
            reportSuspiciousActivityConfirmationPrompt: 'Wir überprüfen das Konto, um sicherzustellen, dass es sicher entsperrt werden kann, und melden uns bei Fragen über Concierge.',
            cannotSetVacationDelegateForMember: (email: string) => `Du kannst keine Urlaubsvertretung für ${email} festlegen, weil sie derzeit die Vertretung für folgende Mitglieder sind:`,
            emptyMembers: {title: 'Keine Mitglieder in dieser Gruppe', subtitle: 'Fügen Sie ein Mitglied hinzu oder versuchen Sie, den Filter oben zu ändern.'},
            moveToGroup: 'In Gruppe verschieben',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: 'Wählen Sie aus, wohin Sie 1 Mitglied verschieben möchten.',
                other: `Wählen Sie aus, wohin Sie ${count} Mitglieder verschieben möchten.`,
            }),
            domainGroup: 'Domain-Gruppe',
            chooseWhereToMoveName: ({name}: {name: string}) => `Wähle aus, wohin ${name} verschoben werden soll.`,
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) =>
                    `<muted-text>Bestätigen Sie Ihre Domain, um mehr Kontrolle über <strong>${domainName}</strong>-Mitglieder in Expensify zu erhalten.</muted-text>`,
                controlPolicyCreation: 'Arbeitsbereichserstellung einschränken',
                enableSamlSso: 'SAML-SSO aktivieren',
                enforce2FA: '2FA erzwingen',
            },
        },
        common: {
            settings: 'Einstellungen',
            forceTwoFactorAuth: 'Zwei-Faktor-Authentifizierung erzwingen',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) =>
                `<muted-text>Bitte deaktiviere <a href="${samlPageUrl}">SAML</a>, um die Zwei-Faktor-Authentifizierung zu erzwingen.</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>Zwei-Faktor-Authentifizierung für alle Mitglieder dieser Domain verlangen. Domänenmitglieder werden beim Anmelden aufgefordert, die Zwei-Faktor-Authentifizierung für ihr Konto einzurichten.</muted-text>`,
            forceTwoFactorAuthError: 'Die Erzwingung der Zwei-Faktor-Authentifizierung konnte nicht geändert werden. Bitte versuche es später erneut.',
            resetTwoFactorAuth: 'Zwei-Faktor-Authentifizierung zurücksetzen',
            error: 'Diese Änderung konnte nicht gespeichert werden. Bitte versuche es erneut.',
            neverMind: 'Vergiss es',
        },
        groups: {
            title: 'Gruppen',
            memberCount: () => ({one: '1 Mitglied', other: (count: number) => `${count} Mitglieder`}),
            defaultGroup: 'Standardgruppe für neue Mitglieder',
            defaultGroupPrompt: (currentName: string, newName: string) =>
                `Möchtest du ${newName} wirklich zur Standardgruppe machen? Neue Mitglieder werden zu dieser Gruppe anstelle der bisherigen Standardgruppe (${currentName}) eingeladen. `,
            makeDefault: 'Als Standard festlegen',
            createGroupError: 'Diese Gruppe konnte nicht erstellt werden. Bitte versuche es erneut.',
            permissions: 'Gruppenberechtigungen',
            createNewGroupButton: 'Neue Gruppe',
            createGroupSubmitButton: 'Gruppe erstellen',
            expensifyCardPreferredWorkspace: 'Bevorzugter Arbeitsbereich für Karte',
            expensifyCardPreferredWorkspaceDescription:
                'Alle Transaktionen der Expensify Karte und der Firmenkarte werden im bevorzugten Karten-Arbeitsbereich statt im bevorzugten Arbeitsbereich erstellt. Wenn Sie diese Funktion aktivieren, wird die Einstellung des bevorzugten Arbeitsbereichs nur für Kartentransaktionen überschrieben.',
            strictlyEnforceWorkspaceRules: 'Workspace-Regeln strikt durchsetzen',
            strictlyEnforceWorkspaceRulesDescription: 'Alle Workspace-Regeln müssen erfüllt sein, bevor ein Bericht eingereicht wird. Manuelle Ausnahmen sind nicht zulässig.',
            restrictExpenseWorkspaceCreation: 'Erstellen/Entfernen von Ausgaben-Workspaces einschränken',
            restrictExpenseWorkspaceCreationDescription:
                'Verhindert, dass Mitglieder einen Ausgaben-Workspace erstellen oder sich selbst aus einem Ausgaben-Workspace entfernen können. Dies ist nützlich, um zu verhindern, dass Personen Expensify verwenden, um Berichte für die Nutzung außerhalb deiner Domain einzureichen, wenn es mit einer strikten Workspace-Durchsetzung kombiniert wird.',
            deleteGroup: 'Gruppe löschen',
            deleteGroupDangerConfirmationModal: 'Gruppe löschen',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) =>
                `Bist du sicher? Dadurch werden alle Mitglieder der Standardgruppe (${defaultGroupName}) neu zugewiesen und dies kann nicht rückgängig gemacht werden.`,
            deleteGroupError: 'Diese Gruppe konnte nicht gelöscht werden. Bitte versuche es erneut.',
            preferredWorkspace: 'Bevorzugter Arbeitsbereich',
            preferredWorkspaceDescription: (enabled: boolean) => `Alle neuen Berichte und Ausgaben werden im ${enabled ? 'ausgewählten bevorzugten' : 'diesem'} Arbeitsbereich erstellt.`,
            preferredWorkspaceSelectDescription: 'Alle neuen Ausgaben und Berichte werden in diesem Arbeitsbereich erstellt.',
            noWorkspacesMessage: 'Es gibt keine Arbeitsbereiche in dieser Domain. Ein Arbeitsbereich ist erforderlich, um diese Einschränkung zu aktivieren.',
            restrictDefaultLoginSelection: 'Standard-Login-Auswahl einschränken',
            restrictDefaultLoginSelectionDescription:
                'Verhindert, dass Mitglieder ihre Login-E-Mail-Adresse außerhalb der Unternehmensdomäne ändern, um Richtlinienbeschränkungen zu umgehen.',
            expensifyCardPreferredWorkspaceDisabledMessage:
                'Um diese Einstellung zu aktivieren, aktivieren Sie bitte zuerst einen bevorzugten Arbeitsbereich und richten Sie eine Expensify Karte oder einen Firmenkarten-Feed in Ihrer Domain ein.',
            findGroup: 'Gruppe suchen',
        },
    },
    proactiveAppReview: {
        title: 'Gefällt dir das neue Expensify?',
        description: 'Lass es uns wissen, damit wir dir helfen können, deine Abrechnungserfahrung noch besser zu machen.',
        positiveButton: 'Ja!',
        negativeButton: 'Nicht wirklich',
    },
    trialPaymentReminder: {
        title: 'Bleib der Frist voraus',
        subtitle: 'Warte nicht bis zur letzten Minute – füge noch heute deine Zahlungsmethode hinzu, um den kontinuierlichen Zugang zu deinen Ausgaben auf Expensify sicherzustellen.',
        trialEndsInDays: () => ({
            one: 'Testphase endet in 1 Tag',
            other: (pluralCount: number) => `Testphase endet in ${pluralCount} Tagen`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `Testphase endet in ${hours}h : ${minutes}m : ${seconds}s`,
        closeButton: 'Schließen',
        addPaymentCardButton: 'Zahlungskarte hinzufügen',
    },
    monthPickerPage: {month: 'Monat', selectMonth: 'Bitte wählen Sie einen Monat aus'},
    emailIssuePage: {
        title: 'E-Mail-Problem',
        intro: (login: string) => `Unser E-Mail-Anbieter hat das Senden an <strong>${login}</strong> aufgrund von Zustellproblemen pausiert. Um dieses Problem zu beheben:`,
        confirmEmailTitle: 'Bestätigen Sie Ihre E-Mail-Adresse',
        confirmEmailDescription: (login: string) =>
            `Stellen Sie sicher, dass <strong>${login}</strong> richtig geschrieben ist und ein echtes Postfach ist. Aliasse wie „expenses@domain.com“ benötigen ein eigenes funktionierendes Postfach, um sich bei Expensify anzumelden.`,
        allowlistTitle: 'expensify.com auf die Allowlist setzen',
        allowlistDescription: `Fügen Sie <strong>expensify.com</strong> zur Allowlist Ihres E-Mail-Clients hinzu. Möglicherweise muss Ihre IT-Abteilung die Servereinstellungen gemäß <a href="${CONST.SET_NOTIFICATION_LINK}">dieser Anleitung</a> anpassen.`,
        getHelpFromConcierge: 'Hilfe von Concierge erhalten',
        completedSteps: 'Ich habe die obigen Schritte abgeschlossen',
        errorTitle: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut',
        errorPrompt: 'Anscheinend hat etwas nicht funktioniert. Bitte versuchen Sie es erneut. Wenn das Problem weiterhin besteht, wenden Sie sich bitte an Concierge.',
    },
    bulkAction: {
        approvingTitle: 'Berichte werden genehmigt …',
        unapprovingTitle: 'Genehmigungen werden aufgehoben …',
        submittingTitle: 'Berichte werden eingereicht …',
        payingTitle: 'Berichte werden als bezahlt markiert …',
        payingWithBankTitle: 'Berichte werden bezahlt ...',
        holdingTitle: 'Ausgaben werden zurückgehalten …',
        unholdingTitle: 'Zurückhalten von Ausgaben wird aufgehoben …',
        rejectingTitle: 'Ausgaben werden abgelehnt …',
        deletingTitle: 'Berichte werden gelöscht …',
        deletingExpensesTitle: 'Ausgaben werden gelöscht …',
        runningBody: 'Warten Sie ein paar Minuten, oder Concierge kann Sie benachrichtigen, wenn es fertig ist.',
        changingWorkspaceTitle: 'Berichte werden verschoben …',
        sendFromConcierge: 'Mir eine Nachricht senden, wenn es fertig ist',
        conciergeTitle: 'Auf jeden Fall!',
        conciergeBody: 'Concierge wird Ihnen eine Nachricht senden, sobald es fertig ist.',
        goToConcierge: 'Zu Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} von ${count} Bericht genehmigt`,
            other: `${doneCount} von ${count} Berichte genehmigt`,
        }),
        unapprovedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Genehmigung für ${doneCount} von ${count} Bericht aufgehoben`,
            other: `Genehmigung für ${doneCount} von ${count} Berichten aufgehoben`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} von ${count} Bericht eingereicht`,
            other: `${doneCount} von ${count} Berichte eingereicht`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} von ${count} Bericht als bezahlt markiert`,
            other: `${doneCount} von ${count} Berichte als bezahlt markiert`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} von ${count} Abrechnung bezahlt`,
            other: `${doneCount} von ${count} Berichten bezahlt`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Ausgaben in ${doneCount} von ${count} Bericht zurückgehalten`,
            other: `Ausgaben in ${doneCount} von ${count} Berichten zurückgehalten`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Zurückhalten von Ausgaben in ${doneCount} von ${count} Bericht aufgehoben`,
            other: `Zurückhalten von Ausgaben in ${doneCount} von ${count} Berichten aufgehoben`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Ausgaben in ${doneCount} von ${count} Bericht abgelehnt`,
            other: `Ausgaben in ${doneCount} von ${count} Berichten abgelehnt`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `${doneCount} von ${count} Bericht gelöscht`,
            other: `${doneCount} von ${count} Berichte gelöscht`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Ausgaben in ${doneCount} von ${count} Bericht gelöscht`,
            other: `Ausgaben in ${doneCount} von ${count} Berichten gelöscht`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Arbeitsbereich in ${doneCount} von ${count} Bericht geändert`,
            other: `Arbeitsbereich in ${doneCount} von ${count} Berichten geändert`,
        }),
        noReportsTitle: 'Keine übereinstimmenden Berichte',
        noReportsBody: 'Keiner der von Ihnen ausgewählten Berichte benötigte diese Aktion.',
        viewFailedReports: 'Berichte anzeigen',
        viewUnreportedExpenses: 'Nicht gemeldete Ausgaben anzeigen',
        failedTitle: 'Es ist ein Fehler aufgetreten',
        failedBody: 'Diese Aktion konnte nicht gestartet werden. Bitte versuchen Sie es später noch einmal.',
        notApprovedBody: ({count}: {count: number}) => ({
            one: '1 Bericht konnte nicht genehmigt werden.',
            other: `${count} Berichte konnten nicht genehmigt werden.`,
        }),
        notUnapprovedBody: ({count}: {count: number}) => ({
            one: 'Die Genehmigung von 1 Bericht konnte nicht aufgehoben werden.',
            other: `Die Genehmigung von ${count} Berichten konnte nicht aufgehoben werden.`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: '1 Bericht konnte nicht eingereicht werden.',
            other: `${count} Berichte konnten nicht eingereicht werden.`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: '1 Bericht konnte nicht bezahlt werden.',
            other: `${count} Berichte konnten nicht bezahlt werden.`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: '1 Bericht wurde nicht über das Bankkonto bezahlt, weil er nicht erstattungsfähig ist oder einen Gesamtbetrag von null oder weniger hat. Sie können ihn bei Bedarf manuell als bezahlt markieren.',
            other: `${count} Berichte wurden nicht über das Bankkonto bezahlt, da sie entweder nicht erstattungsfähig sind oder einen Gesamtbetrag von null oder weniger haben. Sie können sie manuell als bezahlt markieren, wenn Sie dies bevorzugen.`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: 'Ausgaben in 1 Bericht konnten nicht zurückgehalten werden.',
            other: `Ausgaben in ${count} Berichten konnten nicht zurückgehalten werden.`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: 'Das Zurückhalten von Ausgaben in 1 Bericht konnte nicht aufgehoben werden.',
            other: `Das Zurückhalten von Ausgaben in ${count} Berichten konnte nicht aufgehoben werden.`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: 'Ausgaben in 1 Bericht konnten nicht abgelehnt werden.',
            other: `Ausgaben in ${count} Berichten konnten nicht abgelehnt werden.`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: '1 Bericht konnte nicht gelöscht werden.',
            other: `${count} Berichte konnten nicht gelöscht werden.`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: 'Ausgaben in 1 Bericht konnten nicht gelöscht werden.',
            other: `Ausgaben in ${count} Berichten konnten nicht gelöscht werden.`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: '1 Bericht konnte nicht verschoben werden.',
            other: `${count} Berichte konnten nicht verschoben werden.`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 Bericht wurde nicht bezahlt, weil das Bankkonto zuerst für globale Rückerstattungen eingerichtet werden muss.',
            other: `${count} Abrechnungen wurden nicht bezahlt, weil für das Bankkonto zuerst globale Rückerstattungen eingerichtet werden müssen.`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 Bericht wurde nicht bezahlt, weil das Bankkonto des Mitglieds noch nicht für globale Rückerstattungen eingerichtet ist.',
            other: `${count} Abrechnungen wurden nicht bezahlt, weil die Bankkonten der Mitglieder noch nicht für globale Rückerstattungen eingerichtet sind.`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: '1 Bericht wurde nicht bezahlt, weil er in einer anderen Währung ausbezahlt wird. Bezahlen Sie ihn direkt aus dem Bericht, um den Wechselkurs zu bestätigen.',
            other: `${count} Berichte wurden nicht bezahlt, weil sie in einer anderen Währung ausgezahlt werden. Zahlen Sie jeden Bericht einzeln, um den Wechselkurs zu bestätigen.`,
        }),
    },
    earlyRenewal: {
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) =>
            `Verlängern Sie Ihr Abonnement für einen Zeitraum von 12 Monaten, von ${startDate} bis ${endDate}.`,
        title: 'Verlängern Sie Ihr Expensify-Abonnement',
        subtitle: 'Eine Sache weniger zu erledigen vor dem neuen Jahr.',
        confirmTitle: 'Verlängerung bestätigen',
        renew: 'Erneuern',
        incentivizedTitle: 'Früher verlängern, bis zu 2 Monate gratis erhalten',
        incentivizedSubtitle: 'Sichern Sie sich einen Rabatt auf Ihr Jahresabonnement.',
        claim: 'Forderung',
        offer: {
            heading: 'Wählen Sie Ihren Rabatt',
            subtitle: 'Zwei attraktive Angebote zur Auswahl für Sie:',
            oneYear: 'Für 1 Jahr verlängern, 1 Monat gratis erhalten',
            twoYears: 'Für 2 Jahre verlängern, 2 Monate gratis erhalten',
            bestDeal: 'Bestes Angebot',
            disclaimer: 'Das obige Angebot wird als 9 % Rabatt auf Ihr Jahresabonnement angewendet. Überziehungsgebühren sind nicht enthalten.',
            renewAndClaim: 'Verlängern und Rabatt sichern',
            chooseOptionError: 'Bitte wählen Sie eine Option aus.',
        },
        adminTitle: 'Bitten Sie Ihre abrechnungsverantwortliche Person, frühzeitig zu verlängern',
        adminSubtitle: 'Sie können bei einem Jahresabonnement bis zu 2 Monate kostenlos erhalten.',
        adminCTA: 'Anstoß',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}, könnten Sie unser Expensify-Abo vorzeitig verlängern? Wir würden bis zu 2 Monate kostenlos erhalten. Fordern Sie es hier an: [Aboseite](${subscriptionURL})`,
        mobileRenewPrompt: 'Besuchen Sie Expensify in Ihrem Webbrowser, um vorzeitig zu verlängern.',
        mobileClaimPrompt: 'Besuchen Sie Expensify in Ihrem Webbrowser, um Ihren Verlängerungsrabatt zu erhalten.',
    },
    bulkActionBar: {label: 'Sammelaktionen', clearSelection: 'Auswahl aufheben', loadingSelection: 'Auswahl wird geladen'},
    reportHistoryPage: {
        title: 'Verlauf des Berichts',
        created: 'hat den Bericht erstellt',
        submitted: 'hat eingereicht',
        approved: 'hat genehmigt',
        paid: 'hat bezahlt',
        toSubmit: 'einreichen',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return 'automatisch einreichen';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `am ${eta} jedes Monats automatisch einreichen` : `${eta} automatisch einreichen`;
        },
        toApprove: 'genehmigen',
        toPay: 'bezahlen',
        minutesAgo: (count: number) => `vor ${count} Min.`,
        hoursAgo: (count: number) => `vor ${count} Std.`,
        daysAgo: () => ({
            one: 'vor 1 Tag',
            other: (count: number) => `vor ${count} Tagen`,
        }),
        offlineMessage: 'Sie sind offline. Der Berichtsverlauf ist möglicherweise veraltet.',
        toMarkAsDone: 'als erledigt markieren',
        receivedPayment: 'Zahlung erhalten',
        markedAsManuallyExported: (label: string) => `hat diesen Bericht als manuell exportiert nach ${label} markiert`,
    },
    connectionsPage: {
        title: 'Verbindungen',
        gmail: {
            title: 'Gmail',
            description: 'E-Mail-Belege direkt aus Ihrem Posteingang abrufen.',
            active: 'Aktiv',
            inactive: 'Inaktiv',
            notSyncedYet: 'Nie synchronisiert',
            notSynced: 'Nicht synchronisiert',
            removeConnection: 'Verbindung entfernen',
            removeConnectionTitle: 'Gmail-Verbindung entfernen',
            removeConnectionPrompt: (email: string) => `Sind Sie sicher, dass Sie den Import von Belegen für ${email} beenden möchten? Diese Aktion kann nicht rückgängig gemacht werden.`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: 'Es konnte keine Verbindung zu Gmail hergestellt werden, da die Zugangsdaten falsch sind.',
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: 'Ihre Google Workspace-Admin muss Expensify genehmigen.',
            },
        },
    },
    reimbursementIntentStep: {
        title: 'Wie möchten Sie normalerweise bezahlen?',
        subtitle: 'Keine Sorge, Sie können beides später einrichten.',
        payViaExpensify: 'Zahlen mit Expensify',
        payViaExpensifyDescription: 'Schnell, sicher und einfach',
        payViaABAFile: 'Andernorts per ABA-Datei bezahlen',
        payViaABAFileDescription: 'Für manuelle Zahlungen',
    },
    abaWithdrawalDetailsStep: {
        title: 'Wie lauten Ihre Kontodaten?',
        bsbNumber: 'BSB',
        bankUserIdentificationNumber: 'Bank-Benutzeridentifikationsnummer',
        companyName: 'Firmenname',
        includeSelfBalancingTransaction: 'Selbstausgleichende Transaktion in die ABA-Datei aufnehmen',
        error: {
            bsbNumber: 'Bitte geben Sie eine gültige BSB ein, z. B. 123-456',
            bankUserIdentificationNumber: 'Bitte geben Sie eine gültige Bank-Benutzerkennnummer mit bis zu 6 Ziffern ein',
        },
    },
};
export default translations;
