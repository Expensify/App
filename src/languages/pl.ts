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
        billCreated: ({sender}) => `utworzono ten rachunek w imieniu ${sender}`,
        billSubmitted: ({receiver}) => `wysłano ten rachunek do ${receiver}`,
        invoiceCreated: ({sender}) => `utworzono tę fakturę w imieniu ${sender}`,
        invoiceSubmitted: ({receiver}) => `wysłano tę fakturę do ${receiver}`,
        paymentFailed: 'Nie udało się opłacić tego rachunku. Spróbuj ponownie.',
    },
    common: {
        dateSegments: {year: 'Rok', month: 'Miesiąc', day: 'Dzień'},
        durationDays: ({count}: {count: number}) => ({
            one: `1 dzień`,
            other: `${count} dni`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: `1 godzina`,
            few: `${count} godziny`,
            many: `${count} godzin`,
            other: `${count} godziny`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: `1 minuta`,
            few: `${count} minuty`,
            many: `${count} minut`,
            other: `${count} minuty`,
        }),
        count: 'Liczba',
        cancel: 'Anuluj',
        dismiss: 'Zamknij',
        resizeColumn: ({columnName}: {columnName: string}) => `Zmień szerokość kolumny ${columnName}`,
        resizePanel: 'Zmień szerokość panelu',
        widthInPixels: ({width}: {width: number}) => `${width} pikseli`,
        proceed: 'Kontynuuj',
        unshare: 'Cofnij udostępnianie',
        yes: 'Tak',
        no: 'Nie',
        approve: 'Zatwierdź',
        deny: 'Odrzuć',
        dontChange: 'Nie zmieniaj',
        ok: 'OK',
        notNow: 'Nie teraz',
        noThanks: 'Nie, dziękuję',
        learnMore: 'Dowiedz się więcej',
        buttonConfirm: 'Rozumiem',
        name: 'Nazwa',
        attachment: 'Załącznik',
        attachments: 'Załączniki',
        center: 'Środek',
        resetMapToNorth: 'Ustaw mapę na północ',
        from: 'Od',
        to: 'Do',
        in: 'W',
        optional: 'Opcjonalne',
        new: 'Nowy',
        newFeature: 'Nowa funkcja',
        beta: 'Beta',
        search: 'Szukaj',
        reports: 'Raporty',
        spend: 'Wydatki',
        insights: 'Analityka',
        find: 'Znajdź',
        searchWithThreeDots: 'Szukaj...',
        next: 'Dalej',
        previous: 'Wstecz',
        goBack: 'Wróć',
        create: 'Utwórz',
        add: 'Dodaj',
        resend: 'Wyślij ponownie',
        save: 'Zapisz',
        select: 'Wybierz',
        deselect: 'Odznacz',
        selectMultiple: 'Wielokrotny wybór',
        saveChanges: 'Zapisz zmiany',
        submit: 'Wyślij',
        submitAnyway: 'Wyślij mimo to',
        approveAnyway: 'Zatwierdź mimo to',
        markAsDone: 'Oznacz jako wykonane',
        markAsDoneAnyway: 'Oznacz jako wykonane mimo to',
        submitted: 'Przesłano',
        markedAsDoneStatus: 'Oznaczone jako ukończone',
        rotate: 'Obróć',
        zoom: 'Powiększenie',
        password: 'Hasło',
        securityCode: 'Kod zabezpieczający',
        digits: 'cyfry',
        twoFactorCode: 'Kod dwuskładnikowy',
        workspaces: 'Przestrzenie robocze',
        home: 'Strona główna',
        inbox: 'Skrzynka odbiorcza',
        yourReviewIsRequired: 'Wymagana jest Twoja weryfikacja',
        actionBadge: {
            submit: 'Wyślij',
            approve: 'Zatwierdź',
            pay: 'Zapłać',
            fix: 'Napraw',
            task: 'Zadanie',
            add: 'Dodaj',
        },
        success: 'Sukces',
        group: 'Grupa',
        profile: 'Profil',
        referral: 'Polecenie',
        payments: 'Płatności',
        approvals: 'Zatwierdzenia',
        wallet: 'Portfel',
        preferences: 'Preferencje',
        view: 'Pokaż',
        review: (amount?: string) => `Przejrzyj${amount ? ` ${amount}` : ''}`,
        not: 'Nie',
        signIn: 'Zaloguj się',
        signInWithGoogle: 'Zaloguj się przez Google',
        signInWithApple: 'Zaloguj się przez Apple',
        signInWith: 'Zaloguj się przez',
        continue: 'Kontynuuj',
        firstName: 'Imię',
        lastName: 'Nazwisko',
        scanning: 'Skanowanie',
        analyzing: 'Trwa analizowanie...',
        thinking: 'Concierge myśli...',
        agentThinking: 'Myślę…',
        addCardTermsOfService: 'Regulamin Expensify',
        perPerson: 'na osobę',
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `1 noc • ${nightlyRate} za noc`,
            few: `${count} noce • ${nightlyRate} za noc`,
            many: `${count} nocy • ${nightlyRate} za noc`,
            other: `${count} nocy • ${nightlyRate} za noc`,
        }),
        phone: 'Telefon',
        phoneNumber: 'Numer telefonu',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: 'E-mail',
        and: 'i',
        or: 'lub',
        details: 'Szczegóły',
        privacy: 'Prywatność',
        privacyPolicy: 'Polityka prywatności',
        hidden: 'Ukryte',
        visible: 'Widoczne',
        delete: 'Usuń',
        archived: 'zarchiwizowano',
        contacts: 'Kontakty',
        recents: 'Ostatnie',
        close: 'Zamknij',
        comment: 'Komentarz',
        download: 'Pobierz',
        downloading: 'Pobieranie',
        uploading: 'Przesyłanie',
        pin: 'Przypnij',
        unPin: 'Odepnij',
        back: 'Wstecz',
        saveAndContinue: 'Zapisz i kontynuuj',
        settings: 'Ustawienia',
        termsOfService: 'Warunki korzystania z usługi',
        members: 'Członkowie',
        invite: 'Zaproś',
        here: 'tutaj',
        date: 'Data',
        dob: 'Data urodzenia',
        currentYear: 'Bieżący rok',
        currentMonth: 'Bieżący miesiąc',
        todayDateLabel: (date: string) => `${date}, dzisiaj`,
        ssnLast4: 'Ostatnie 4 cyfry numeru SSN',
        ssnFull9: 'Pełne 9 cyfr numeru SSN',
        addressLine: (lineNumber: number) => `Wiersz adresu ${lineNumber}`,
        personalAddress: 'Adres osobisty',
        companyAddress: 'Adres firmy',
        noPO: 'Prosimy, bez skrytek pocztowych ani adresów w punktach odbioru poczty.',
        city: 'Miasto',
        state: 'Stan',
        streetAddress: 'Ulica',
        stateOrProvince: 'Stan / prowincja',
        country: 'Kraj',
        zip: 'Kod pocztowy',
        zipPostCode: 'Kod pocztowy',
        whatThis: 'Co to jest?',
        iAcceptThe: 'Akceptuję',
        acceptTermsAndPrivacy: `Akceptuję <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Warunki świadczenia usług Expensify</a> oraz <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Politykę prywatności</a>`,
        acceptTermsAndConditions: `Akceptuję <a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">warunki i zasady</a>`,
        acceptTermsOfService: `Akceptuję <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Warunki korzystania z usługi Expensify</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: 'Nie możesz eksportować pustego raportu.',
            other: () => 'Nie możesz eksportować pustych raportów.',
        }),
        remove: 'Usuń',
        admin: 'Administrator',
        owner: 'Właściciel',
        dateFormat: 'YYYY-MM-DD',
        calendarOpened: 'kalendarz otwarty',
        dialogOpened: 'okno dialogowe',
        send: 'Wyślij',
        na: 'ND dotyczy',
        noResultsFound: 'Nie znaleziono wyników',
        noResultsFoundMatching: (searchString: string) => `Nie znaleziono wyników pasujących do „${searchString}”`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `Dostępne sugestie dla „${searchString}”.` : 'Dostępne sugestie.'),
        recentDestinations: 'Ostatnie miejsca docelowe',
        timePrefix: 'To jest',
        conjunctionFor: 'dla',
        todayAt: 'Dzisiaj o',
        tomorrowAt: 'Jutro o',
        yesterdayAt: 'Wczoraj o',
        conjunctionAt: 'o',
        conjunctionTo: 'do',
        genericErrorMessage: 'Ups... coś poszło nie tak i Twoje żądanie nie mogło zostać zrealizowane. Spróbuj ponownie później.',
        genericErrorMessageWithoutRetry: 'Ups... coś poszło nie tak i Twoje żądanie nie mogło zostać zrealizowane.',
        percentage: 'Procent',
        converted: 'Przekonwertowano',
        error: {
            invalidAmount: 'Nieprawidłowa kwota',
            acceptTerms: 'Aby kontynuować, musisz zaakceptować Warunki świadczenia usług',
            phoneNumber: `Proszę podać pełny numer telefonu
(np. ${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER})`,
            fieldRequired: 'To pole jest wymagane',
            requestModified: 'Inny członek właśnie modyfikuje to żądanie',
            characterLimitExceedCounter: (length: number, limit: number) => `Przekroczono limit znaków (${length}/${limit})`,
            dateInvalid: 'Wybierz prawidłową datę',
            invalidDateShouldBeFuture: 'Wybierz dzisiejszą lub przyszłą datę',
            invalidTimeShouldBeFuture: 'Wybierz godzinę co najmniej o minutę późniejszą',
            invalidCharacter: 'Nieprawidłowy znak',
            invalidField: (fieldName) => `Nieprawidłowe pole: ${fieldName}`,
            enterMerchant: 'Wprowadź nazwę sprzedawcy',
            enterAmount: 'Wprowadź kwotę',
            missingMerchantName: 'Brak nazwy sprzedawcy',
            missingAmount: 'Brakująca kwota',
            missingDate: 'Brak daty',
            enterDate: 'Wprowadź datę',
            invalidTimeRange: 'Wprowadź godzinę w 12‑godzinnym formacie (np. 2:30 PM)',
            pleaseCompleteForm: 'Aby kontynuować, wypełnij formularz powyżej',
            pleaseSelectOne: 'Wybierz jedną z powyższych opcji',
            invalidRateError: 'Wprowadź prawidłową stawkę',
            lowRateError: 'Stawka nie może być ujemna',
            email: 'Wpisz prawidłowy adres e‑mail',
            login: 'Wystąpił błąd podczas logowania. Spróbuj ponownie.',
        },
        comma: 'przecinek',
        semicolon: 'średnik',
        please: 'Proszę',
        contactUs: 'skontaktuj się z nami',
        pleaseEnterEmailOrPhoneNumber: 'Wprowadź adres e-mail lub numer telefonu',
        fixTheErrors: 'napraw błędy',
        inTheFormBeforeContinuing: 'w formularzu przed kontynuowaniem',
        confirm: 'Potwierdź',
        reset: 'Reset',
        done: 'Gotowe',
        more: 'Więcej',
        other: 'Inne',
        debitCard: 'Karta debetowa',
        bankAccount: 'Konto bankowe',
        personalBankAccount: 'Prywatne konto bankowe',
        businessBankAccount: 'Firmowe konto bankowe',
        join: 'Dołącz',
        leave: 'Opuść',
        decline: 'Odrzuć',
        reject: 'Odrzuć',
        transferBalance: 'Przenieś saldo',
        enterManually: 'Wprowadź to ręcznie',
        message: 'Wiadomość',
        leaveThread: 'Opuść wątek',
        you: 'Ty',
        me: 'ja',
        youAfterPreposition: 'ty',
        your: 'twój',
        conciergeHelp: 'Skontaktuj się z Concierge, aby uzyskać pomoc.',
        youAppearToBeOffline: 'Wygląda na to, że jesteś offline.',
        thisFeatureRequiresInternet: 'Ta funkcja wymaga aktywnego połączenia z internetem.',
        attachmentWillBeAvailableOnceBackOnline: 'Załącznik będzie dostępny po ponownym połączeniu z internetem.',
        errorOccurredWhileTryingToPlayVideo: 'Wystąpił błąd podczas próby odtworzenia tego wideo.',
        areYouSure: 'Czy na pewno?',
        verify: 'Zweryfikuj',
        yesContinue: 'Tak, kontynuuj',
        websiteExample: 'np. https://www.expensify.com',
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `np. ${zipSampleFormat}` : ''),
        description: 'Opis',
        title: 'Tytuł',
        assignee: 'Osoba przypisana',
        with: 'z',
        shareCode: 'Udostępnij kod',
        share: 'Udostępnij',
        per: 'na',
        mi: 'mila',
        km: 'kilometr',
        milesAbbreviated: 'mi',
        kilometersAbbreviated: 'km',
        copied: 'Skopiowano!',
        someone: 'Ktoś',
        total: 'Suma',
        edit: 'Edytuj',
        letsDoThis: `Do dzieła!`,
        letsStart: `Zacznijmy`,
        showMore: 'Pokaż więcej',
        showLess: 'Pokaż mniej',
        plusMore: ({count}: {count: number}) => `+${count} więcej`,
        merchant: 'Sprzedawca',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Wyszukaj w Google: ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `Wyszukaj ${merchant} w Google`,
        change: 'Zmień',
        category: 'Kategoria',
        vendor: 'Dostawca',
        report: 'Raport',
        billable: 'Fakturowalne',
        nonBillable: 'Nierozliczalne',
        tag: 'Tag',
        violations: 'Naruszenia',
        receipt: 'Paragon',
        verified: 'Zweryfikowano',
        replace: 'Zastąp',
        distance: 'Dystans',
        mile: 'mila',
        miles: 'mile',
        kilometer: 'kilometr',
        kilometers: 'kilometry',
        recent: 'Ostatnie',
        all: 'Wszystko',
        am: 'AM',
        pm: 'PM',
        tbd: 'Do ustalenia',
        selectCurrency: 'Wybierz walutę',
        any: 'Dowolna',
        anyCurrency: 'Dowolna waluta',
        selectSymbolOrCurrency: 'Wybierz symbol lub walutę',
        card: 'Karta',
        mcc: 'MCC',
        categoryGLCode: 'Kod księgi głównej kategorii',
        whyDoWeAskForThis: 'Dlaczego o to prosimy?',
        required: 'Wymagane',
        automatic: 'Automatyczny',
        showing: 'Wyświetlanie',
        of: 'z',
        default: 'Domyślne',
        update: 'Aktualizuj',
        member: 'Członek',
        auditor: 'Audytor',
        role: 'Rola',
        roleCannotBeChanged: (workflowsLinkPage: string) => `Nie można zmienić roli, ponieważ ten członek jest <a href="${workflowsLinkPage}">płatnikiem</a> w tym obszarze roboczym.`,
        currency: 'Waluta',
        groupCurrency: 'Waluta grupy',
        rate: 'Oceń',
        emptyLHN: {
            title: 'Hurra! Wszystko nadrobione.',
            subtitleText1: 'Znajdź czat za pomocą',
            subtitleText2: 'przycisk powyżej lub utwórz coś za pomocą',
            subtitleText3: 'przycisk poniżej.',
            noUnreadChats: 'Brak nieprzeczytanych czatów',
            noTodos: 'Brak zadań',
            caughtUp: 'Ze wszystkim już się uporałeś. Dobra robota!',
            seeAllChats: 'Zobacz wszystkie czaty',
        },
        businessName: 'Nazwa firmy',
        clear: 'Wyczyść',
        type: 'Typ',
        reportName: 'Nazwa raportu',
        action: 'Działanie',
        expenses: 'Wydatki',
        totalSpend: 'Łączne wydatki',
        tax: 'Podatek',
        shared: 'Udostępnione',
        drafts: 'Wersje robocze',
        draft: 'Szkic',
        finished: 'Zakończono',
        upgrade: 'Ulepsz',
        downgradeWorkspace: 'Obniż poziom przestrzeni roboczej',
        companyID: 'ID firmy',
        userID: 'Identyfikator użytkownika',
        tenantID: 'Identyfikator dzierżawy',
        environmentName: 'Nazwa środowiska',
        clientID: 'Identyfikator klienta',
        clientSecret: 'Klucz tajny klienta',
        disable: 'Wyłącz',
        export: 'Eksportuj',
        initialValue: 'Wartość początkowa',
        currentDate: 'Aktualna data',
        value: 'Wartość',
        downloadFailedTitle: 'Pobieranie nie powiodło się',
        downloadFailedDescription: 'Nie można było dokończyć pobierania. Spróbuj ponownie później.',
        filterLogs: 'Filtruj logi',
        network: 'Sieć',
        reportID: 'ID raportu',
        longReportID: 'Długi identyfikator raportu',
        withdrawalID: 'Identyfikator wypłaty',
        transactionID: 'Identyfikator transakcji',
        internationalReimbursementIDs: 'Identyfikatory zwrotów międzynarodowych',
        amountDebited: 'Kwota obciążenia',
        amountReimbursed: 'Kwota zwrócona',
        withdrawalStatus: 'Status wypłaty',
        paidStatus: 'Status: opłacono',
        bankAccounts: 'Konta bankowe',
        chooseFile: 'Wybierz plik',
        chooseFiles: 'Wybierz pliki',
        dropTitle: 'Upuść tutaj',
        dropMessage: 'Upuść tutaj plik',
        ignore: 'Ignoruj',
        enabled: 'Włączone',
        disabled: 'Wyłączone',
        import: 'Importuj',
        offlinePrompt: 'Nie możesz teraz wykonać tej akcji.',
        outstanding: 'Pozostałe',
        chats: 'Czaty',
        tasks: 'Zadania',
        unread: 'Nieprzeczytane',
        sent: 'Wysłano',
        links: 'Linki',
        day: 'dzień',
        days: 'dni',
        rename: 'Zmień nazwę',
        address: 'Adres',
        dayAbbreviation: 'd',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: 's',
        skip: 'Pomiń',
        workEmail: 'Służbowy e-mail',
        destination: 'Cel',
        subrate: 'Stawka dodatkowa',
        perDiem: 'Dieta',
        validate: 'Zatwierdź',
        downloadReport: () => ({
            one: 'Pobierz raport',
            other: 'Pobierz raporty',
        }),
        downloadReceipt: () => ({
            one: 'Pobierz paragon',
            other: 'Pobierz paragony',
        }),
        downloadAsCSV: 'Pobierz jako CSV',
        submitViaPDF: 'Prześlij przez PDF',
        print: 'Drukuj',
        help: 'Pomoc',
        collapse: 'Zwiń',
        collapsed: 'Zwinięte',
        expand: 'Rozwiń',
        expanded: 'Rozwinięte',
        expenseReport: 'Raport wydatków',
        rateOutOfPolicy: 'Stawka poza zasadami',
        leaveWorkspace: 'Opuść przestrzeń roboczą',
        leaveWorkspaceTitle: (workspaceName: string) => `Opuścić ${workspaceName}?`,
        leaveWorkspaceConfirmation: 'Jeśli opuścisz ten obszar roboczy, nie będziesz mógł przesyłać do niego wydatków.',
        leaveWorkspaceConfirmationAuditor: 'Jeśli opuścisz tę przestrzeń roboczą, nie będziesz mieć dostępu do jej raportów ani ustawień.',
        leaveWorkspaceConfirmationAdmin: 'Jeśli opuścisz tę przestrzeń roboczą, nie będziesz mógł zarządzać jej ustawieniami.',
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) =>
            `Jeśli opuścisz tę przestrzeń roboczą, w ścieżce zatwierdzania zastąpi Cię ${workspaceOwner}, właściciel przestrzeni roboczej.`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) =>
            `Jeśli opuścisz tę przestrzeń roboczą, zostaniesz zastąpiony jako preferowany eksporter przez ${workspaceOwner}, właściciela przestrzeni roboczej.`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) =>
            `Jeśli opuścisz tę przestrzeń roboczą, zostaniesz zastąpiony jako kontakt techniczny przez ${workspaceOwner}, właściciela przestrzeni roboczej.`,
        leaveWorkspaceReimburser: 'Nie możesz opuścić tego workspace’u jako płatnik. Ustaw nowego płatnika w Workflows > Payments, a potem spróbuj ponownie.',
        reimbursable: 'Podlegające zwrotowi',
        nonReimbursable: 'Nierefundowane',
        editYourProfile: 'Edytuj swój profil',
        comments: 'Komentarze',
        sharedIn: 'Udostępnione w',
        unreported: 'Nierozliczone',
        invoice: 'Faktura',
        expense: 'Wydatek',
        chat: 'Czat',
        task: 'Zadanie',
        trip: 'Podróż',
        apply: 'Zastosuj',
        status: 'Status',
        on: 'Włączone',
        before: 'Przed',
        after: 'Po',
        range: 'Zakres',
        reschedule: 'Przełóż',
        general: 'Ogólne',
        workspacesTabTitle: 'Przestrzenie robocze',
        headsUp: 'Uwaga!',
        submitTo: 'Przekaż do',
        forwardTo: 'Przekaż do',
        approvalLimit: 'Limit zatwierdzenia',
        overLimitForwardTo: 'Przekaż przy przekroczeniu limitu',
        merge: 'Scal',
        none: 'Brak',
        unstableInternetConnection: 'Niestabilne połączenie internetowe. Sprawdź swoją sieć i spróbuj ponownie.',
        enableGlobalReimbursements: 'Włącz globalne zwroty',
        corpayPayModalTitle: 'Zapłać raport',
        corpayPayModalPrompt: 'Ta osoba zgłaszająca ma konto bankowe inne niż USD. Włącz globalne zwroty, aby zapłacić raport, lub poproś o dodanie konta bankowego w USD.',
        purchaseAmount: 'Kwota zakupu',
        convertedAmount: 'Kwota przeliczona',
        originalAmount: 'Kwota pierwotna',
        frequency: 'Częstotliwość',
        link: 'Link',
        pinned: 'Przypięte',
        read: 'Przeczytaj',
        copyToClipboard: 'Skopiuj do schowka',
        thisIsTakingLongerThanExpected: 'To trwa dłużej, niż się spodziewaliśmy...',
        domains: 'Domeny',
        duplicate: 'Duplikuj',
        duplicated: 'Zduplikowano',
        opensInNewTab: 'Otwiera się w nowej karcie',
        locked: 'Zablokowane',
        duplicateExpense: 'Zduplikowany wydatek',
        exchangeRate: 'Kurs wymiany',
        reimbursableTotal: 'Łączna kwota do zwrotu',
        nonReimbursableTotal: 'Suma niepodlegająca zwrotowi',
        month: 'Miesiąc',
        week: 'Tydzień',
        year: 'Rok',
        quarter: 'Kwartał',
        vacationDelegate: 'Zastępca urlopowy',
        expensifyLogo: 'Logo Expensify',
        concierge: {
            subtitle: 'Twój osobisty asystent AI',
            welcomeDescription: 'Concierge może odpowiadać na pytania, aktualizować wydatki i nie tylko.',
            viewChatHistory: 'Pokaż historię czatu',
            hideChatHistory: 'Ukryj historię czatu',
            askNewQuestion: 'Zadaj nowe pytanie',
            newChat: 'Nowy czat',
            composerPlaceholders: {
                spendLastMonth: 'Ile wydałem w zeszłym miesiącu?',
                topExpenses: 'Pokaż moje największe wydatki w tym miesiącu',
                spendDrivers: 'Co napędzało moje wydatki w zeszłym kwartale?',
                travelSpendChange: 'Jak zmieniły się moje wydatki na podróże od zeszłego miesiąca?',
                topSpender: 'Kto wydał najwięcej w tym miesiącu?',
                missingCategory: 'Które wydatki nie mają kategorii?',
                awaitingApproval: 'Które raporty czekają na moje zatwierdzenie?',
                notReimbursed: 'Co nie zostało mi jeszcze zwrócone?',
                unsubmitted: 'Które z moich wydatków nie zostały jeszcze wysłane?',
                leftToPay: 'Co pozostało do zapłaty w tym miesiącu?',
                createExpense: 'Utwórz wydatek 30 $ na lunch',
                combineExpenses: 'Połącz wszystkie moje otwarte wydatki w jeden raport',
                exportPdf: 'Wyeksportuj mój ostatni raport do PDF',
                exportCsv: 'Daj mi plik CSV z moimi wydatkami powyżej 50 $',
            },
        },
        duplicateReport: 'Zduplikowany raport',
        approver: 'Osoba zatwierdzająca',
        goToConcierge: 'Przejdź do Concierge',
        allSet: 'Gotowe!',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `wprowadź cyfrę ${digitIndex} z ${totalDigits}`,
        copyOfReportName: (reportName: string) => `Kopia raportu ${reportName}`,
        previousMonth: 'Poprzedni miesiąc',
        nextMonth: 'W przyszłym miesiącu',
        previousYear: 'Poprzedni rok',
        nextYear: 'W przyszłym roku',
        avatar: 'Avatar',
        currentOfTotal: ({current, total}: {current: number; total: number}) => `${current} z ${total}`,
        editor: 'Edytor',
        restrictions: 'Ograniczenia',
        tryAgain: 'Spróbuj ponownie',
        tagGLCode: 'Oznacz kod GL',
        off: 'Wyłączone',
        commuter: 'dojazdy do pracy',
        noResultsFoundSubtitle: 'Brak wyników. Spróbuj zmienić filtry lub zapytanie wyszukiwania',
        unableToDisplayChart: 'Nie można wyświetlić wykresu',
        webGLNotSupported: 'Twoja przeglądarka nie obsługuje WebGL. Włącz ją albo zmień przeglądarkę.',
        webAssemblyNotSupported: 'WebAssembly jest niedostępne w Twojej przeglądarce. Spróbuj innej przeglądarki, aby wyświetlić wykresy.',
        chartFailedToLoad: 'Nie udało się załadować wykresu. Odśwież stronę i spróbuj ponownie.',
        apiKey: 'Klucz API',
        exportsTo: 'Eksporty do',
        shareReport: 'Udostępnij raport',
        reportShared: 'Udostępniono raport',
        archive: 'Archiwum',
        leaveWorkspacesConfirmation: 'Jeśli opuścisz te przestrzenie robocze:',
        leaveWorkspacesConsequenceMember: 'Nie będziesz mógł/mogła przesyłać im wydatków',
        leaveWorkspacesConsequenceAuditor: 'Nie będziesz mógł przeglądać ich raportów i ustawień',
        leaveWorkspacesConsequenceAdmin: 'Nie będziesz mógł zarządzać ich ustawieniami',
        leaveWorkspacesConsequenceApprover: 'Właściciel przestrzeni roboczej zastąpi cię w obiegu akceptacji',
        leaveWorkspacesConsequenceExporter: 'Właściciel przestrzeni roboczej zastąpi cię jako preferowanego eksportera',
        leaveWorkspacesConsequenceTechContact: 'Właściciel przestrzeni roboczej zastąpi cię jako kontakt techniczny',
        leaveWorkspacesFailed: 'Nie możesz opuścić przestrzeni roboczych, które posiadasz lub w których jesteś ustawiony jako płatnik. Sprawdź je i spróbuj ponownie.',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} dzień`,
            few: (count: number) => `${formattedCount ?? count} dni`,
            many: (count: number) => `${formattedCount ?? count} dni`,
            other: (count: number) => `${formattedCount ?? count} dnia`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} godzina`,
            few: (count: number) => `${formattedCount ?? count} godziny`,
            many: (count: number) => `${formattedCount ?? count} godzin`,
            other: (count: number) => `${formattedCount ?? count} godziny`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} minuta`,
            few: (count: number) => `${formattedCount ?? count} minuty`,
            many: (count: number) => `${formattedCount ?? count} minut`,
            other: (count: number) => `${formattedCount ?? count} minuty`,
        }),
        amount: 'Kwota',
        submitter: 'Zgłaszający',
        clearField: (fieldName: string) => `Wyczyść pole ${fieldName}`,
        merchants: 'Sprzedawcy',
        spenders: 'Wydający',
        previousExpense: 'Poprzedni wydatek',
        nextExpense: 'Następny wydatek',
        previousReport: 'Poprzedni raport',
        nextReport: 'Następny raport',
        showCalendar: (fieldName: string) => `Pokaż kalendarz dla pola ${fieldName}`,
    },
    socials: {
        podcast: 'Śledź nas na Podcast',
        twitter: 'Śledź nas na Twitter',
        instagram: 'Śledź nas na Instagram',
        facebook: 'Śledź nas na Facebook',
        linkedin: 'Śledź nas na LinkedIn',
    },
    concierge: {
        hasAnAnswer: 'Concierge ma odpowiedź!',
        collapseReasoning: 'Zwiń rozumowanie',
        expandReasoning: 'Rozwiń rozumowanie',
        enableNotifications: {prompt: 'Chcesz otrzymywać powiadomienia, gdy Concierge odpowie?', cta: 'Powiadom'},
        feedback: {prompt: 'Czy to było pomocne?', useful: 'Przydatna odpowiedź', notUseful: 'Nieprzydatna odpowiedź', thanks: 'Dzięki za opinię!'},
    },
    supportalNoAccess: {
        title: 'Nie tak szybko',
        descriptionWithCommand: (command?: string) =>
            `Nie masz uprawnień do wykonania tej akcji, gdy wsparcie jest zalogowane (polecenie: ${command ?? ''}). Jeśli uważasz, że Success powinien móc wykonać tę akcję, rozpocznij proszę rozmowę na Slacku.`,
    },
    lockedAccount: {
        title: 'Zablokowane konto',
        description: 'Nie możesz wykonać tej akcji, ponieważ to konto zostało zablokowane. Skontaktuj się z concierge@expensify.com, aby poznać kolejne kroki',
    },
    location: {
        useCurrent: 'Użyj bieżącej lokalizacji',
        notFound: 'Nie udało się ustalić Twojej lokalizacji. Spróbuj ponownie lub wprowadź adres ręcznie.',
        permissionDenied: 'Wygląda na to, że odmówiłeś(-aś) dostępu do swojej lokalizacji.',
        please: 'Proszę',
        allowPermission: 'zezwól na dostęp do lokalizacji w ustawieniach',
        tryAgain: 'i spróbuj ponownie.',
    },
    contact: {
        importContacts: 'Importuj kontakty',
        importContactsTitle: 'Zaimportuj kontakty',
        importContactsText: 'Zaimportuj kontakty z telefonu, aby Twoje ulubione osoby były zawsze na wyciągnięcie ręki.',
        importContactsExplanation: 'dzięki czemu twoi ulubieni znajomi są zawsze na wyciągnięcie ręki.',
        importContactsNativeText: 'Jeszcze tylko jeden krok! Daj nam zielone światło na zaimportowanie Twoich kontaktów.',
    },
    anonymousReportFooter: {
        logoTagline: 'Dołącz do dyskusji.',
    },
    attachmentPicker: {
        cameraPermissionRequired: 'Dostęp do aparatu',
        expensifyDoesNotHaveAccessToCamera: 'Expensify nie może robić zdjęć bez dostępu do aparatu. Stuknij „Ustawienia”, aby zaktualizować uprawnienia.',
        attachmentError: 'Błąd załącznika',
        errorWhileSelectingAttachment: 'Wystąpił błąd podczas wybierania załącznika. Spróbuj ponownie.',
        errorWhileSelectingCorruptedAttachment: 'Wystąpił błąd podczas wybierania uszkodzonego załącznika. Spróbuj użyć innego pliku.',
        errorWhileConvertingImage: 'Nie udało nam się przetworzyć tego obrazu. Spróbuj ponownie lub prześlij zdjęcie w innym formacie.',
        takePhoto: 'Zrób zdjęcie',
        retake: 'Powtórz',
        usePhoto: 'Użyj zdjęcia',
        capturedPhotoPreview: 'Podgląd zdjęcia',
        photoTakenAnnouncement: 'Zdjęcie zrobione. Wybierz Powtórz lub Użyj zdjęcia.',
        chooseFromGallery: 'Wybierz z galerii',
        chooseDocument: 'Wybierz plik',
        attachmentTooLarge: 'Załącznik jest zbyt duży',
        sizeExceeded: 'Rozmiar załącznika przekracza limit 24 MB',
        sizeExceededWithLimit: (maxUploadSizeInMB: number) => `Rozmiar załącznika przekracza limit ${maxUploadSizeInMB} MB`,
        attachmentTooSmall: 'Załącznik jest za mały',
        sizeNotMet: 'Rozmiar załącznika musi być większy niż 240 bajtów',
        wrongFileType: 'Nieprawidłowy typ pliku',
        notAllowedExtension: 'Ten typ pliku jest niedozwolony. Spróbuj użyć innego typu pliku.',
        folderNotAllowedMessage: 'Przesyłanie folderu nie jest dozwolone. Spróbuj użyć innego pliku.',
        protectedPDFNotSupported: 'Plik PDF chroniony hasłem nie jest obsługiwany',
        attachmentImageResized: 'Ten obraz został przeskalowany na potrzeby podglądu. Pobierz go, aby zobaczyć w pełnej rozdzielczości.',
        attachmentImageTooLarge: 'Ten obraz jest zbyt duży, aby wyświetlić podgląd przed przesłaniem.',
        imageDimensionsTooLarge: 'Wymiary obrazu są zbyt duże do przetworzenia. Użyj mniejszego obrazu.',
        tooManyFiles: (fileLimit: number) => `Możesz jednorazowo przesłać maksymalnie ${fileLimit} plików.`,
        fileAlreadyAdded: 'Plik o takiej samej nazwie jest już dodany.',
        sizeExceededWithValue: (maxUploadSizeInMB: number) => `Plik przekracza ${maxUploadSizeInMB} MB. Spróbuj ponownie.`,
        someFilesCantBeUploaded: 'Niektórych plików nie można przesłać',
        sizeLimitExceeded: (maxUploadSizeInMB: number) => `Pliki muszą mieć mniej niż ${maxUploadSizeInMB} MB. Większe pliki nie zostaną przesłane.`,
        maxFileLimitExceeded: 'Możesz jednocześnie przesłać maksymalnie 30 paragonów. Dodatkowe paragony nie zostaną przesłane.',
        unsupportedFileType: (fileType: string) => `Pliki typu ${fileType} nie są obsługiwane. Zostaną przesłane tylko obsługiwane typy plików.`,
        learnMoreAboutSupportedFiles: 'Dowiedz się więcej o obsługiwanych formatach.',
        passwordProtected: 'Pliki PDF zabezpieczone hasłem nie są obsługiwane. Zostaną przesłane tylko obsługiwane pliki.',
    },
    dropzone: {
        addAttachments: 'Dodaj załączniki',
        addReceipt: 'Dodaj paragon',
        scanReceipts: 'Skanuj paragony',
        replaceReceipt: 'Zastąp paragon',
    },
    filePicker: {
        fileError: 'Błąd pliku',
        errorWhileSelectingFile: 'Wystąpił błąd podczas wybierania pliku. Spróbuj ponownie.',
    },
    connectionComplete: {
        title: 'Połączenie zakończone',
        supportingText: 'Możesz zamknąć to okno i wrócić do aplikacji Expensify.',
    },
    avatarCropModal: {
        title: 'Edytuj zdjęcie',
        description: 'Przeciągaj, powiększaj i obracaj obraz tak, jak chcesz.',
    },
    composer: {
        noExtensionFoundForMimeType: 'Nie znaleziono rozszerzenia dla typu MIME',
        problemGettingImageYouPasted: 'Wystąpił problem z pobraniem wklejonego obrazu',
        commentExceededMaxLength: (formattedMaxLength: string) => `Maksymalna długość komentarza to ${formattedMaxLength} znaków.`,
        taskTitleExceededMaxLength: (formattedMaxLength: string) => `Maksymalna długość tytułu zadania to ${formattedMaxLength} znaków.`,
    },
    deeplinkWrapper: {
        launching: 'Uruchamianie Expensify',
        expired: 'Twoja sesja wygasła.',
        signIn: 'Zaloguj się ponownie.',
        notValid: 'Nieprawidłowy link.',
        sessionMismatch: 'Link, który kliknąłeś, nie jest ważny dla twojej bieżącej sesji.',
        switchAccount: {
            title: 'Przełączyć konto?',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) => `Jesteś zalogowany jako ${currentEmail}. Ta akcja zaloguje cię zamiast tego jako ${newEmail}.`,
            confirm: 'Przełącz konta',
            staySignedIn: 'Nie przełączaj kont',
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: 'Sprawdź transakcję',
            pleaseReview: 'Proszę przejrzeć tę transakcję',
            requiresYourReview: 'Transakcja kartą Expensify wymaga Twojej weryfikacji poniżej.',
            transactionDetails: 'Szczegóły transakcji',
            deny: 'Odrzuć',
            approve: 'Zatwierdź',
            denyTransaction: 'Odrzuć transakcję',
            transactionDenied: 'Transakcja odrzucona',
            transactionApproved: 'Transakcja zatwierdzona!',
            areYouSureToDeny: 'Na pewno? Transakcja zostanie odrzucona, jeśli zamkniesz ten ekran.',
            youCanTryAgainAtMerchantOrReachOut:
                'Możesz spróbować ponownie u sprzedawcy. Jeśli nie próbowałeś(-aś) wykonać tej transakcji, <concierge-link>skontaktuj się z Concierge</concierge-link>, aby zgłosić potencjalne oszustwo.',
            youNeedToTryAgainAtMerchant: 'Ta transakcja nie została zweryfikowana, więc ją odrzuciliśmy. Musisz spróbować ponownie u sprzedawcy.',
            goBackToTheMerchant: 'Wróć do strony sprzedawcy, aby kontynuować transakcję.',
            attemptedTransaction: 'Próbowana transakcja',
            transactionFailed: 'Transakcja nie powiodła się',
            transactionCouldNotBeCompleted: 'Twoja transakcja nie mogła zostać zrealizowana. Spróbuj ponownie u sprzedawcy.',
            transactionCouldNotBeCompletedReachOut:
                'Nie można było sfinalizować Twojej transakcji. Jeśli nie próbowałeś(-aś) wykonać tej transakcji, <concierge-link>skontaktuj się z Concierge</concierge-link>, aby zgłosić potencjalne oszustwo.',
            reviewFailed: 'Recenzja nie powiodła się',
            alreadyReviewedSubtitle:
                'Ta transakcja została już przez Ciebie sprawdzona. Sprawdź swoją <transaction-history-link>historię transakcji</transaction-history-link> lub skontaktuj się z <concierge-link>Concierge</concierge-link>, aby zgłosić wszelkie problemy.',
        },
        biometricsTest: {
            biometricsTest: 'Test biometrii',
            authenticationSuccessful: 'Uwierzytelnianie powiodło się',
            successfullyAuthenticatedUsing: (authType?: string) => `Pomyślnie uwierzytelniłeś się za pomocą ${authType}.`,
            troubleshootBiometricsStatus: ({status}: {status?: string}) => `Dane biometryczne (${status})`,
            yourAttemptWasUnsuccessful: 'Twoja próba uwierzytelnienia nie powiodła się.',
            youCouldNotBeAuthenticated: 'Nie udało się uwierzytelnić użytkownika',
            areYouSureToReject: 'Na pewno? Próba uwierzytelnienia zostanie odrzucona, jeśli zamkniesz ten ekran.',
            rejectAuthentication: 'Odrzuć uwierzytelnianie',
            test: 'Test',
            biometricsAuthentication: 'Uwierzytelnianie biometryczne',
            authType: {
                unknown: 'Nieznany',
                none: 'Brak',
                credentials: 'Dane logowania',
                biometrics: 'Biometria',
                faceId: 'Face ID',
                touchId: 'Touch ID',
                opticId: 'Optic ID',
                passkey: 'Passkey',
            },
            statusNeverRegistered: 'Nigdy nie zarejestrowano',
            statusNotRegistered: 'Nie zarejestrowano',
            statusRegisteredThisDevice: 'Zarejestrowano',
            statusRegisteredOtherDevice: () => ({one: 'Zarejestrowano inne urządzenie', other: 'Inne zarejestrowane urządzenia'}),
        },
        pleaseEnableInSystemSettings: {
            start: 'Włącz weryfikację twarzą/odciskiem palca lub ustaw kod blokady urządzenia w swoim',
            link: 'ustawienia systemowe',
            end: '.',
        },
        oops: 'Ups, coś poszło nie tak',
        looksLikeYouRanOutOfTime: 'Wygląda na to, że skończył ci się czas! Spróbuj ponownie u sprzedawcy.',
        youRanOutOfTime: 'Czas się skończył',
        letsVerifyItsYou: 'Zweryfikujmy, czy to na pewno Ty',
        nowLetsAuthenticateYou: 'Teraz Cię uwierzytelnimy…',
        letsAuthenticateYou: 'Uwierzytelnijmy Cię…',
        verifyYourself: {biometrics: 'Zweryfikuj się za pomocą twarzy lub odcisku palca', passkeys: 'Zweryfikuj się za pomocą klucza dostępu'},
        enableQuickVerification: {
            biometrics: 'Włącz szybką i bezpieczną weryfikację za pomocą twarzy lub odcisku palca. Bez haseł i kodów.',
            passkeys: 'Włącz szybką, bezpieczną weryfikację za pomocą klucza dostępu. Nie są wymagane żadne hasła ani kody.',
        },
        revoke: {
            title: 'Face/odcisk palca i klucze dostępu',
            explanation:
                'Na jednym lub więcej urządzeń włączono weryfikację twarzą/odciskiem palca lub kluczem dostępu. Cofnięcie dostępu spowoduje, że przy następnej weryfikacji na tym urządzeniu będzie wymagany kod zabezpieczający.',
            confirmationPrompt: 'Na pewno? Będziesz potrzebować kodu zabezpieczającego przy następnej weryfikacji na tym urządzeniu.',
            cta: 'Cofnij dostęp',
            noDevices:
                'Nie masz żadnych urządzeń zarejestrowanych do weryfikacji twarzą/odciskiem palca ani kluczem dostępu. Jeśli jakieś zarejestrujesz, będziesz mógł tutaj cofnąć ten dostęp.',
            dismiss: 'Jasne',
            error: 'Żądanie nie powiodło się. Spróbuj ponownie później.',
            revoke: 'Unieważnij',
            confirmationPromptAll: 'Na pewno? Będziesz potrzebować kodu bezpieczeństwa przy kolejnej weryfikacji na dowolnym urządzeniu.',
            ctaAll: 'Cofnij wszystkie',
            thisDevice: 'To urządzenie',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['Jedno', 'Dwa', 'Trzy', 'Cztery', 'Pięć', 'Sześć', 'Siedem', 'Osiem', 'Dziewięć'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: `${displayCount} inne urządzenie`,
                    few: `${displayCount} inne urządzenia`,
                    many: `${displayCount} innych urządzeń`,
                    other: `${displayCount} innego urządzenia`,
                };
            },
            confirmationPromptThisDevice: 'Na pewno? Będziesz potrzebować kodu zabezpieczającego przy następnym potwierdzeniu na tym urządzeniu.',
            confirmationPromptMultiple: 'Na pewno? Będziesz potrzebować kodu zabezpieczającego przy następnej weryfikacji na tych urządzeniach.',
        },
        fraudReview: {
            doYouRecognizeTransaction: 'Czy rozpoznajesz tę transakcję?',
            weDeclinedSuspiciousTransaction: 'Odrzuciliśmy podejrzaną transakcję na Twojej Karcie Expensify. Sprawdź szczegóły i daj nam znać, czy ją rozpoznajesz.',
            unrecognizedButton: 'Nie, to nie ja',
            recognizedButton: 'Tak, rozpoznaję',
            tryAgain: 'Spróbuj ponownie',
            giveItAnotherTry: 'Spróbuj jeszcze raz',
            thankYouForConfirming: 'Dziękujemy za potwierdzenie, że to Twoja transakcja. Spróbuj ponownie u sprzedawcy.',
            ifYouCloseWeWillFreezeCard: 'Jeśli zamkniesz ten ekran, będziemy musieli zamrozić Twoją kartę. Aby ponownie jej użyć, trzeba będzie ją odmrozić.',
            frozenCard: 'Zamrożona karta',
            yourCardHasBeenFrozen: 'Twoja karta została zamrożona',
            weFrozeYourCard:
                'Zamroziliśmy Twoją kartę, aby zapobiec kolejnym obciążeniom. Skontaktuj się z <concierge-link>Concierge</concierge-link>, jeśli obawiasz się, że dane Twojej karty trafiły w niepowołane ręce.',
        },
        unsupportedDevice: {
            unsupportedDevice: 'Nieobsługiwane urządzenie',
            pleaseDownloadMobileApp: `Ta akcja nie jest obsługiwana na Twoim urządzeniu. Pobierz aplikację Expensify z <a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a> lub <a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Sklepu Google Play</a> i spróbuj ponownie.`,
            pleaseUseWebApp: `Ta akcja nie jest obsługiwana na Twoim urządzeniu. Użyj <a href="${CONST.NEW_EXPENSIFY_URL}">aplikacji webowej Expensify</a> i spróbuj ponownie.`,
        },
        verificationFailed: 'Weryfikacja nie powiodła się',
        setPin: {didNotShipCard: 'Nie wysłaliśmy twojej karty. Spróbuj ponownie.'},
        revealPin: {couldNotReveal: 'Nie udało się wyświetlić twojego PIN-u. Spróbuj ponownie.'},
        changePin: {didNotChange: 'Nie zmieniliśmy twojego PIN-u. Spróbuj ponownie.'},
        addToWallet: {
            failedHeader: 'Nie udało się dodać karty',
            failedTitle: 'Nie udało się dodać Twojej karty do portfela',
            failedSubtitle: 'Podczas dodawania karty coś poszło nie tak. Jeśli karta jest już w Twoim portfelu, możesz z niej tam korzystać.',
        },
        revealCardDetail: {couldNotReveal: 'Nie udało się wyświetlić szczegółów Twojej karty. Spróbuj ponownie.'},
    },
    validateCodeModal: {
        successfulSignInTitle: Str.dedent(`
            Abrakadabra,
            jesteś zalogowany!
        `),
        successfulSignInDescription: 'Wróć do swojej pierwotnej karty, aby kontynuować.',
        title: 'Oto Twój kod bezpieczeństwa',
        description: Str.dedent(`
            Wprowadź kod z urządzenia,
            na którym został pierwotnie wygenerowany
        `),
        doNotShare: Str.dedent(`
            Nie udostępniaj nikomu swojego kodu.
            Expensify nigdy nie poprosi Cię o niego!
        `),
        or: 'lub',
        signInHere: 'po prostu zaloguj się tutaj',
        expiredCodeTitle: 'Kod zabezpieczający wygasł',
        expiredCodeDescription: 'Wróć do oryginalnego urządzenia i poproś o nowy kod',
        successfulNewCodeRequest: 'Poproszono o kod. Sprawdź swoje urządzenie.',
        tfaRequiredTitle: Str.dedent(`
            Wymagane uwierzytelnianie dwuskładnikowe
        `),
        tfaRequiredDescription: Str.dedent(`
            Wprowadź kod uwierzytelniania dwuskładnikowego
            tam, gdzie próbujesz się zalogować.
        `),
        requestOneHere: 'złóż tutaj jedno żądanie.',
    },
    moneyRequestConfirmationList: {
        paidBy: 'Opłacone przez',
        whatsItFor: 'Do czego to służy?',
    },
    selectionList: {
        nameEmailOrPhoneNumber: 'Imię i nazwisko, e-mail lub numer telefonu',
        findMember: 'Znajdź członka',
        searchForSomeone: 'Wyszukaj osobę',
        userSelected: (username: string) => `Wybrano: ${username}`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: 'Wyślij wydatek, poleć swój zespół',
            subtitleText: 'Chcesz, aby Twój zespół też korzystał z Expensify? Po prostu prześlij im wydatek, a my zajmiemy się resztą.',
        },
    },
    videoChatButtonAndMenu: {
        tooltip: 'Umów rozmowę',
    },
    hello: 'Cześć',
    phoneCountryCode: '1',
    welcomeText: {
        getStarted: 'Zacznij poniżej.',
        anotherLoginPageIsOpen: 'Inna strona logowania jest otwarta.',
        anotherLoginPageIsOpenExplanation: 'Otworzyłeś stronę logowania w osobnej karcie. Zaloguj się z tamtej karty.',
        welcome: 'Witamy!',
        welcomeWithoutExclamation: 'Witamy',
        phrase2: 'Pieniądze mają głos. A teraz, gdy czat i płatności są w jednym miejscu, jest to także proste.',
        phrase3: 'Twoje płatności docierają do Ciebie tak szybko, jak szybko potrafisz przekazać swoją myśl.',
        enterPassword: 'Wprowadź swoje hasło',
        welcomeNewFace: (login: string) => `${login}, zawsze miło zobaczyć tu nową twarz!`,
        welcomeEnterSecurityCode: (login: string) => `Wpisz kod zabezpieczający wysłany na ${login}. Powinien dotrzeć w ciągu minuty lub dwóch.`,
    },
    login: {
        hero: {
            header: 'Podróże i wydatki w tempie czatu',
            body: 'Witamy w nowej generacji Expensify, gdzie Twoje podróże i wydatki są obsługiwane szybciej dzięki kontekstowemu czatowi w czasie rzeczywistym.',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: 'Kontynuuj logowanie za pomocą logowania jednokrotnego (SSO):',
        orContinueWithSecurityCode: 'Możesz też zalogować się za pomocą kodu zabezpieczającego',
        useSingleSignOn: 'Użyj logowania jednokrotnego',
        useSecurityCode: 'Użyj kodu zabezpieczającego',
        launching: 'Uruchamianie...',
        oneMoment: 'Chwileczkę, przekierowujemy Cię do firmowego portalu logowania jednokrotnego (SSO).',
    },
    reportActionCompose: {
        dropToUpload: 'Upuść, aby przesłać',
        sendAttachment: 'Wyślij załącznik',
        addAttachment: 'Dodaj załącznik',
        writeSomething: 'Napisz coś...',
        blockedFromConcierge: 'Komunikacja jest zablokowana',
        fileUploadFailed: 'Przesyłanie nie powiodło się. Plik nie jest obsługiwany.',
        localTime: (user: string, time: string) => `Jest ${time} dla ${user}`,
        edited: '(edytowano)',
        emoji: 'Emoji',
        collapse: 'Zwiń',
        expand: 'Rozwiń',
        askConciergeToUpdate: 'Spróbuj „Zaktualizuj wydatek”…',
        askConciergeToCorrect: 'Spróbuj „Skorygować wydatek”…',
        askConciergeForHelp: 'Poproś Concierge AI o pomoc...',
    },
    reportActionContextMenu: {
        copyMessage: 'Kopiuj wiadomość',
        copied: 'Skopiowano!',
        copyLink: 'Kopiuj link',
        copyURLToClipboard: 'Skopiuj adres URL do schowka',
        copyEmailToClipboard: 'Skopiuj e-mail do schowka',
        markAsUnread: 'Oznacz jako nieprzeczytane',
        markAsRead: 'Oznacz jako przeczytane',
        editAction: (action: OnyxInputOrEntry<ReportAction>) => `Edytuj ${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? 'wydatek' : 'komentarz'}`,
        deleteAction: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'komentarz';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Usuń ${type}`;
        },
        deleteConfirmation: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'komentarz';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Czy na pewno chcesz usunąć ten/ tę ${type}?${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? ' Wszystkie wydatki w tym raporcie zostaną oznaczone jako nierozliczone.' : ''}`;
        },
        onlyVisible: 'Widoczne tylko dla',
        explain: 'Wyjaśnij',
        explainMessage: 'Proszę, wyjaśnij mi to.',
        replyInThread: 'Odpowiedz w wątku',
        joinThread: 'Dołącz do wątku',
        leaveThread: 'Opuść wątek',
        copyOnyxData: 'Skopiuj dane Onyx',
        viewAgentZeroTrace: 'Wyświetl ślad AgentZero',
        flagAsOffensive: 'Oznacz jako obraźliwe',
        menu: 'Menu',
    },
    emojiReactions: {
        addReactionTooltip: 'Dodaj reakcję',
        reactedWith: 'zareagował(a) reakcją',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName: string, reportDetailsLink: string) =>
            `Przegapiłeś imprezę w <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>, nie ma tu nic do zobaczenia.`,
        beginningOfChatHistoryDomainRoom: (domainRoom: string) =>
            `Ten czat obejmuje wszystkich członków Expensify w domenie <strong>${domainRoom}</strong>. Używaj go do rozmów ze współpracownikami, dzielenia się wskazówkami i zadawania pytań.`,
        beginningOfChatHistoryAdminRoom: (workspaceName: string) =>
            `To jest czat z administratorem <strong>${workspaceName}</strong>. Użyj go, aby porozmawiać o konfiguracji przestrzeni roboczej i nie tylko.`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName: string) => `Ten czat jest z wszystkimi w <strong>${workspaceName}</strong>. Używaj go do najważniejszych ogłoszeń.`,
        beginningOfChatHistoryUserRoom: (reportName: string, reportDetailsLink: string) =>
            `Ten czat jest przeznaczony na wszystko związane z <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>.`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer: string, invoiceReceiver: string) =>
            `Ten czat służy do faktur między <strong>${invoicePayer}</strong> a <strong>${invoiceReceiver}</strong>. Użyj przycisku +, aby wysłać fakturę.`,
        beginningOfChatHistory: (users: string) => `Ten czat jest z ${users}.`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName: string, submitterDisplayName: string) =>
            `Tutaj <strong>${submitterDisplayName}</strong> będzie przesyłać wydatki do <strong>${workspaceName}</strong>. Po prostu użyj przycisku +.`,
        beginningOfChatHistoryPolicyExpenseChatTrack: 'Tutaj będziesz śledzić wydatki',
        beginningOfChatHistorySelfDM: 'To Twoja osobista przestrzeń. Używaj jej na notatki, zadania, szkice i przypomnienia.',
        beginningOfChatHistorySystemDM: 'Witamy! Zacznijmy konfigurację.',
        chatWithAccountManager: 'Porozmawiaj tutaj z opiekunem konta',
        askMeAnything: 'Zapytaj mnie o cokolwiek!',
        sayHello: 'Przywitaj się!',
        yourSpace: 'Twoja przestrzeń',
        welcomeToRoom: (roomName: string) => `Witaj w ${roomName}!`,
        usePlusButton: (additionalText: string) => `Użyj przycisku +, aby ${additionalText} wydatek.`,
        askConcierge: 'Concierge może odpowiadać na pytania, aktualizować wydatki i nie tylko.',
        conciergeSupport: 'Twój osobisty agent AI',
        create: 'utwórz',
        iouTypes: {
            pay: 'zapłać',
            split: 'podziel',
            submit: 'prześlij',
            track: 'śledź',
            invoice: 'faktura',
        },
    },
    adminOnlyCanPost: 'Tylko administratorzy mogą wysyłać wiadomości w tym pokoju.',
    readOnlyConversation: 'Ta rozmowa jest tylko do odczytu.',
    reportAction: {
        asCopilot: 'jako drugi pilot dla',
        assistedBy: (agentName: string) => `wspierany przez ${agentName}`,
        humanSupportAgent: 'ludzki agent wsparcia',
        harvestCreatedExpenseReport: (reportUrl: string, reportName: string) =>
            `utworzył(-a) ten raport, aby zawierał wszystkie wydatki z <a href="${reportUrl}">${reportName}</a>, których nie można było złożyć z wybraną przez Ciebie częstotliwością`,
        createdReportForUnapprovedTransactions: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `utworzono ten raport dla wszystkich wstrzymanych wydatków z usuniętego raportu nr ${reportID}`
                : `utworzył(-a) ten raport dla wszystkich wstrzymanych wydatków z <a href="${reportUrl}">${reportName}</a>`,
        createdReportForPartialApproval: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `utworzono ten raport dla wydatków oczekujących na weryfikację z usuniętego raportu nr ${reportID}`
                : `utworzono ten raport dla wydatków oczekujących na weryfikację z <a href="${reportUrl}">${reportName}</a>`,
    },
    mentionSuggestions: {
        hereAlternateText: 'Powiadom wszystkich w tej konwersacji',
    },
    newMessages: 'Nowe wiadomości',
    latestMessages: 'Najnowsze wiadomości',
    youHaveBeenBanned: 'Uwaga: Zostałeś zablokowany przed czatowaniem na tym kanale.',
    reportTypingIndicator: {
        isTyping: 'pisze...',
        areTyping: 'piszą...',
        multipleMembers: 'Wielu członków',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: 'Ten czat został zarchiwizowany.',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}: {displayName: string}) => `Ten czat nie jest już aktywny, ponieważ ${displayName} zamknął(-ęła) swoje konto.`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}: {displayName: string; oldDisplayName: string}) =>
            `Ten czat nie jest już aktywny, ponieważ ${oldDisplayName} połączył(-a) swoje konto z ${displayName}.`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}: {displayName: string; policyName: string; shouldUseYou?: boolean}) =>
            shouldUseYou
                ? `Ten czat nie jest już aktywny, ponieważ <strong>nie jesteś</strong> już członkiem przestrzeni roboczej ${policyName}.`
                : `Ten czat nie jest już aktywny, ponieważ ${displayName} nie jest już członkiem przestrzeni roboczej ${policyName}.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}: {policyName: string}) =>
            `Ten czat nie jest już aktywny, ponieważ ${policyName} nie jest już aktywnym obszarem roboczym.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}: {policyName: string}) =>
            `Ten czat nie jest już aktywny, ponieważ ${policyName} jest zarchiwizowaną przestrzenią roboczą.`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}: {policyName: string}) =>
            `Ten czat nie jest już aktywny, ponieważ ${policyName} nie jest już aktywnym obszarem roboczym.`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: 'Ta rezerwacja jest zarchiwizowana.',
    },
    writeCapabilityPage: {
        label: 'Kto może publikować',
        writeCapability: {
            all: 'Wszyscy członkowie',
            admins: 'Tylko administratorzy',
        },
    },
    supportalSwitcher: {
        title: 'Supportal na inne konto',
        navigationLabel: 'Supportal',
        emailLabel: 'Adres e-mail',
        reasonLabel: 'Powód logowania do pomocy',
        reasonHint: 'Nie znaleziono ostatnich zgłoszeń dla tego konta.',
        login: 'Zaloguj się',
    },
    sidebarScreen: {
        buttonFind: 'Znajdź coś...',
        buttonMySettings: 'Moje ustawienia',
        fabNewChat: 'Rozpocznij czat',
        fabScanReceiptExplained: 'Zeskanuj paragon',
        chatPinned: 'Czatu przypięto',
        draftedMessage: 'Wiadomość robocza',
        listOfChatMessages: 'Lista wiadomości czatu',
        listOfChats: 'Lista czatów',
        saveTheWorld: 'Uratuj świat',
        tooltip: 'Zacznij tutaj!',
    },
    homePage: {
        toDos: 'Zadania',
        timeSensitiveSection: {
            title: 'Wymaga szybkiej reakcji',
            addShippingAddress: {title: 'Potrzebujemy Twojego adresu wysyłki', subtitle: 'Podaj adres, na który mamy wysłać twoją Kartę Expensify.', cta: 'Dodaj'},
            addPaymentCard: {title: 'Dodaj kartę płatniczą, żeby dalej korzystać z Expensify', subtitle: 'Konto > Subskrypcja', cta: 'Dodaj'},
            addBankAccount: {title: 'Dodaj konto bankowe, aby otrzymać zwrot'},
            addDepositAccount: {title: 'Dodaj konto bankowe, aby otrzymywać płatności'},
            activateCard: {title: 'Aktywuj swoją Kartę Expensify', subtitle: 'Zatwierdź swoją kartę i zacznij wydawać.', cta: 'Aktywuj'},
            confirmDigitalWalletAddition: {
                subtitle: 'Karta Expensify',
            },
            reviewCardFraud: {
                title: 'Sprawdź potencjalne oszustwo na swojej Karcie Expensify',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `Przejrzyj ${amount} potencjalnie oszukańczych transakcji u ${merchant}`,
                subtitle: 'Karta Expensify',
                cta: 'Przejrzyj',
            },
            ctaFix: 'Napraw',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `Napraw połączenie karty firmowej ${feedName}` : 'Napraw połączenie karty firmowej'),
                defaultSubtitle: 'Obszar roboczy',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Karty firmowe`,
            },
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `Napraw połączenie ${integrationName}`,
                defaultSubtitle: 'Obszar roboczy',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Księgowość`,
            },
            fixPersonalCardConnection: {
                title: ({cardName}: {cardName?: string}) => (cardName ? `Napraw połączenie z prywatną kartą ${cardName}` : 'Napraw połączenie karty prywatnej'),
                subtitle: 'Portfel',
            },
            addHomeAddress: {title: 'Dodaj swój adres domowy do śledzenia odległości', subtitle: 'Konto', cta: 'Dodaj'},
            fixFailedBilling: {title: 'Nie mogliśmy obciążyć zapisanej karty', subtitle: 'Subskrypcja'},
            unlockBankAccount: {
                workspaceTitle: 'Twoje firmowe konto bankowe zostało zablokowane',
                personalTitle: 'Twoje konto bankowe zostało zablokowane',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: 'Portfel',
            },
            addVirtualCardPersonalDetails: {title: 'Dodaj swoje dane, aby wyświetlić i zacząć używać swojej Karty Expensify.', subtitle: 'Karta Expensify', cta: 'Dodaj'},
            enterSignerInfo: {title: 'Wymagane dane podpisującego', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Konto bankowe ${bankAccountLastFour}`},
            payOverdueInvoice: {
                cta: 'Przejrzyj',
                dueSoonTitle: ({date}: {date: string}) => `Opłać fakturę do ${date}, aby uniknąć przerwy w świadczeniu usługi`,
                overdueTitle: 'Twoja płatność jest zaległa, zapłać proszę swoją fakturę',
            },
            renewSubscription: {
                title: 'Włącz automatyczne odnawianie, aby zachować obecną cenę',
                subtitle: ({date}: {date: string}) => `Subskrypcja kończy się ${date}`,
                cta: 'Zarządzaj',
            },
            emailDeliveryFailure: {title: 'Nie możemy wysyłać ci powiadomień e-mail', subtitle: 'Konto'},
            upgradeNetSuiteConnection: {title: 'Zaktualizuj swoje połączenie z NetSuite'},
            verifyWiseBankAccount: {
                title: 'Zweryfikuj konto bankowe',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Konto bankowe kończące się na ${bankAccountLastFour}`,
                directDebitTitle: 'Autoryzuj polecenie zapłaty',
            },
        },
        forYouSection: {
            submit: ({count}: {count: number}) => ({
                one: 'Prześlij 1 raport',
                few: `Prześlij ${count} raporty`,
                many: `Prześlij ${count} raportów`,
                other: `Prześlij ${count} raportu`,
            }),
            approve: ({count}: {count: number}) => ({
                one: 'Zatwierdź 1 raport',
                few: `Zatwierdź ${count} raporty`,
                many: `Zatwierdź ${count} raportów`,
                other: `Zatwierdź ${count} raportu`,
            }),
            pay: ({count}: {count: number}) => ({
                one: 'Zapłać 1 raport',
                few: `Zapłać ${count} raporty`,
                many: `Zapłać ${count} raportów`,
                other: `Zapłać ${count} raportu`,
            }),
            export: ({count}: {count: number}) => ({
                one: 'Eksportuj 1 raport',
                few: `Eksportuj ${count} raporty`,
                many: `Eksportuj ${count} raportów`,
                other: `Eksportuj ${count} raportu`,
            }),
            begin: 'Rozpocznij',
            emptyStateMessages: {
                thumbsUpStarsTitle: 'Gotowe!',
                thumbsUpStarsDescription: 'Brawo dla ciebie, wypatruj kolejnych zadań.',
                smallRocketTitle: 'Wszystko nadrobione',
                smallRocketDescription: 'Nadchodzące zadania pojawią się tutaj.',
                cowboyHatTitle: 'Gotowe!',
                cowboyHatDescription: 'Wszystkie zadania ogarnięte, wypatruj kolejnych.',
                trophy1Title: 'Nic do wyświetlenia',
                trophy1Description: 'Udało ci się! Wypatruj kolejnych zadań do wykonania.',
                palmTreeTitle: 'Wszystko nadrobione',
                palmTreeDescription: 'Czas na relaks, ale wypatruj przyszłych zadań.',
                fishbowlBlueTitle: 'Gotowe!',
                fishbowlBlueDescription: 'Przyszłe zadania pojawią się tutaj.',
                targetTitle: 'Wszystko nadrobione',
                targetDescription: 'Świetnie trzymasz się celu. Wróć po kolejne zadania!',
                chairTitle: 'Nic do wyświetlenia',
                chairDescription: 'Idź odpocząć, nadchodzące zadania wyświetlimy tutaj.',
                broomTitle: 'Gotowe!',
                broomDescription: 'Zadania są ogarnięte, ale wypatruj kolejnych rzeczy do zrobienia.',
                houseTitle: 'Wszystko nadrobione',
                houseDescription: 'To twoja baza dla nadchodzących zadań.',
                conciergeBotTitle: 'Nic do wyświetlenia',
                conciergeBotDescription: 'Bip bop bip bop, wróć po kolejne zadania!',
                checkboxTextTitle: 'Wszystko nadrobione',
                checkboxTextDescription: 'Odhaczaj tutaj swoje nadchodzące zadania.',
                flashTitle: 'Gotowe!',
                flashDescription: 'Twoje przyszłe zadania błyskawicznie pojawią się tutaj.',
                sunglassesTitle: 'Nic do wyświetlenia',
                sunglassesDescription: 'Czas się zrelaksować, ale wypatruj tego, co nadchodzi!',
                f1FlagsTitle: 'Wszystko nadrobione',
                f1FlagsDescription: 'Ukończyłeś wszystkie zaległe zadania.',
            },
            reviewExpenses: ({count}: {count: number}) => ({
                one: 'Przejrzyj 1 wydatek',
                few: `Przejrzyj ${count} wydatki`,
                many: `Przejrzyj ${count} wydatków`,
                other: `Przejrzyj ${count} wydatku`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: 'Przejrzyj 1 prośbę administratora domeny',
                few: `Przejrzyj ${count} prośby administratora domeny`,
                many: `Przejrzyj ${count} próśb administratora domeny`,
                other: `Przejrzyj ${count} prośby administratora domeny`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: 'Zatwierdź 1 prośbę o scalenie kont',
                other: `Zatwierdź ${count} prośby o połączenie konta`,
            }),
            reportSubmitted: 'Raport wysłany',
            reportApproved: 'Raport zatwierdzony',
            reportPaid: 'Raport opłacony',
            reportExported: 'Raport wyeksportowany',
            allDone: 'Wszystko gotowe!',
            allReportsSubmitted: 'Wszystkie zadania do złożenia są ukończone. Świetna robota.',
            allReportsApproved: 'Wszystkie zadania do zatwierdzenia są ukończone. Świetna robota.',
            allReportsPaid: 'Wszystkie zadania do opłacenia są ukończone. Świetna robota.',
            allReportsExported: 'Wszystkie zadania do eksportu są ukończone. Świetna robota.',
            reportMarkedAsDone: 'Raport oznaczony jako ukończony',
            allReportsMarkedAsDone: 'Oznaczyłeś wszystkie swoje raporty jako ukończone, dobra robota.',
        },
        upcomingTravel: 'Nadchodząca podróż',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `Lot do ${destination}`,
            trainTo: ({destination}: {destination: string}) => `Pociąg do ${destination}`,
            hotelIn: ({destination}: {destination: string}) => `Hotel w ${destination}`,
            carRentalIn: ({destination}: {destination: string}) => `Wynajem samochodu w ${destination}`,
            inOneWeek: 'Za 1 tydzień',
            inDays: () => ({one: 'Za 1 dzień', other: (count: number) => `Za ${count} dni`}),
            today: 'Dzisiaj',
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: `Darmowy okres próbny: pozostał 1 dzień!`,
                few: `Darmowy okres próbny: pozostały ${count} dni!`,
                many: `Darmowy okres próbny: pozostało ${count} dni!`,
                other: `Darmowy okres próbny: pozostało ${count} dnia!`,
            }),
            offer50Body: 'Zyskaj 50% zniżki na pierwszy rok',
            offer25Body: 'Uzyskaj 25% zniżki na pierwszy rok',
            addCardBody: 'Dodaj kartę płatniczą',
            ctaClaim: 'Roszczenie',
            ctaAdd: 'Dodaj kartę',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `Pozostały czas: ${formattedTime}`,
            timeRemainingDays: () => ({
                one: 'Pozostały czas: 1 dzień',
                other: (pluralCount: number) => `Pozostały czas: ${pluralCount} dni`,
            }),
        },
        gettingStartedSection: {
            title: 'Pierwsze kroki',
            createWorkspace: 'Utwórz przestrzeń roboczą',
            connectAccounting: ({integrationName}: {integrationName: string}) => `Połącz z ${integrationName}`,
            connectAccountingDefault: 'Połącz z księgowością',
            customizeCategories: 'Dostosuj kategorie księgowe',
            linkCompanyCards: 'Połącz firmowe karty',
            issueExpensifyCards: 'Wydaj karty Expensify',
            issueExpensifyCardsSubtitle: 'Dostosuj kontrole i usprawnij wydatki',
            setupRules: 'Skonfiguruj zasady wydatków',
            inviteAccountant: 'Zaproś swojego księgowego',
            customizeSpendCategories: 'Dostosuj kategorie wydatków',
            customizeSpendCategoriesSubText: 'Porządkuj i klasyfikuj wydatki',
            customizeExpenseCategories: 'Dostosuj swoje kategorie wydatków',
            customizeExpenseCategoriesSubText: 'Dodaj kategorie swojej firmy, aby kodować wydatki',
            linkPersonalCard: 'Połącz kartę osobistą',
            linkPersonalCardSubText: 'Automatycznie importuj wydatki',
            configureApprovals: 'Skonfiguruj przepływ akceptacji',
            begin: 'Rozpocznij',
            done: 'Gotowe',
            createWorkspaceSubText: 'Miejsce pracy gotowe do konfiguracji',
            connectAccountingSubText: 'Synchronizuj swój plan kont i więcej',
            customizeCategoriesSubText: 'Dodaj swój plan kont',
            inviteAccountantSubText: 'Przyspiesz księgowanie na koniec miesiąca',
            linkCompanyCardsSubText: 'Importuj wydatki automatycznie',
            setupRulesSubText: 'Wymagaj paragonów, oznaczaj duże wydatki i nie tylko',
            needHelp: 'Potrzebujesz pomocy?',
            talkToConcierge: 'Porozmawiaj z Concierge',
            talkToAccountExecutive: 'Porozmawiaj ze swoim opiekunem klienta',
            forGuidedSetup: 'z prowadzeniem konfiguracji.',
            configureApprovalsSubText: 'Zdefiniuj zatwierdzanie raportów',
            setupTravel: 'Skonfiguruj podróże',
            setupTravelSubText: 'Skonfiguruj zasady dotyczące podróży',
            addFirstReceipt: 'Dodaj swój pierwszy paragon',
            addFirstReceiptSubText: 'Zeskanuj lub wprowadź paragon ręcznie',
            addName: 'Dodaj swoje imię',
            addNameSubText: 'Pomóż współpracownikom rozpoznać cię w Expensify.',
            downloadApp: 'Pobierz aplikację',
            downloadAppSubText: 'Skanuj paragony, wysyłaj wydatki i zatwierdzaj raporty w dowolnym miejscu.',
        },
        yourSpend: {
            title: 'Twoje wydatki',
            awaitingApproval: 'Oczekuje na zatwierdzenie',
            repaidLast30Days: 'Spłacono ostatnie 30 dni',
        },
        seeMore: ({count}: {count: number}) => `Zobacz jeszcze ${count}`,
        recentlyAddedSection: {
            title: 'Ostatnio dodane',
            viewAll: 'Wyświetl wszystkie wydatki',
            emptyStateTitle: 'Brak ostatnich wydatków',
            emptyStateMessage: 'Utwórz jeden lub przeciągnij tu paragon',
        },
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `Dzień dobry, ${name}.` : 'Dzień dobry.'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `Dzień dobry, ${name}.` : 'Dzień dobry.'),
            goodEvening: ({name}: {name?: string}) => (name ? `Dobry wieczór, ${name}.` : 'Dobry wieczór.'),
            inputPlaceholder: 'Poproś Concierge o przeanalizowanie swoich wydatków lub uzyskaj pomoc',
            inputPlaceholderMobile: 'Zapytaj Concierge o cokolwiek',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount: string) => `${amount} za wydatek`,
            flaggedExpenses: ({formattedCount}) => ({
                one: `W ${formattedCount} wydatku`,
                few: `W ${formattedCount} wydatkach`,
                many: `W ${formattedCount} wydatkach`,
                other: `W ${formattedCount} wydatku`,
            }),
            violationCount: ({formattedCount}) => ({
                one: `${formattedCount} naruszenie`,
                few: `${formattedCount} naruszenia`,
                many: `${formattedCount} naruszeń`,
                other: `${formattedCount} naruszenia`,
            }),
            timeToSubmit: (time) => `${time} do przesłania`,
            timeToApprove: (time) => `${time} do zatwierdzenia`,
            timeToPay: (time) => `${time} do zapłaty`,
            vsPreviousPeriod: (change) => `${change} względem poprzedniego okresu`,
        },
        tagLevel: (level: string) => `Poziom tagu ${level}`,
        tagLevelLabel: 'Poziom tagu',
        parent: 'Rodzic',
        shareOfTotal: 'Udział w całości (%)',
        viewOnSpend: 'Zobacz w Wydatkach',
        emptyState: {title: 'Nic do wyświetlenia', subtitle: 'Spróbuj zmienić kryteria powyżej'},
        noExpensesState: {title: 'Zobacz, na co idą twoje pieniądze', subtitle: 'Gdy będziesz mieć wydatki, zobaczysz trendy w wydawaniu, najważniejszych sprzedawców i więcej.'},
        compare: {
            label: 'Porównaj',
            previousPeriod: 'Poprzedni okres',
            average: 'Średnia',
            dayLabel: (day?: number) => (day === undefined ? 'Dzień' : `Dzień ${day}`),
            weekLabel: (week?: number) => (week === undefined ? 'Tydzień' : `Tydzień ${week}`),
            monthLabel: (month?: number) => (month === undefined ? 'Miesiąc' : `Miesiąc ${month}`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? 'Kwartał' : `Kwartał ${quarter}`),
            yearLabel: (year?: number) => (year === undefined ? 'Rok' : `Rok ${year}`),
            increase: (percentage: string) => `Wzrost o ${percentage}`,
            decrease: (percentage: string) => `Spadek o ${percentage}`,
            dailyAverage: 'Średnia dzienna',
            weeklyAverage: 'Średnia tygodniowa',
            monthlyAverage: 'Średnia miesięczna',
            quarterlyAverage: 'Średnia kwartalna',
            yearlyAverage: 'Średnia roczna',
            allSpenderAverage: 'Średnia dla wszystkich wydających',
            allMerchantAverage: 'Średnia dla wszystkich sprzedawców',
            allCategoryAverage: 'Średnia dla wszystkich kategorii',
            tagAverage: 'Oznacz jako średnie',
            averageValue: (amount: string) => `średnio ${amount}`,
            allViolationAverage: 'Średnia wszystkich naruszeń',
            noChange: 'Bez zmian',
            percentChange: '% zmiana',
            allApproverAverage: 'Średnia wszystkich zatwierdzających',
            allPayerAverage: 'Średnia dla wszystkich płatników',
            allStageAverage: 'Średnia dla wszystkich etapów',
            dailyAverageValue: (amount: string) => `${amount} średnio dziennie`,
            weeklyAverageValue: (amount: string) => `średnio ${amount} tygodniowo`,
            monthlyAverageValue: (amount: string) => `${amount} średnio miesięcznie`,
            quarterlyAverageValue: (amount: string) => `Średnio kwartalnie: ${amount}`,
            yearlyAverageValue: (amount: string) => `średnio ${amount} rocznie`,
            versusPreviousPeriod: (date: string) => `${date} vs poprzedni okres`,
            versusAverage: (date: string) => `${date} vs średnia`,
        },
        compliance: 'Zgodność',
        runningTotal: 'Suma narastająco',
        futureExpensesNotShown: (amount: string) => `Nie pokazano: ${amount} w przyszłych wydatkach.`,
        violationsTrackedFrom: (date: string) => `Naruszenia są śledzone od ${date}.`,
        upsellState: {
            title: 'Ulepsz do Control, aby zyskać więcej wglądu',
            subtitle: 'Śledź trendy przestrzegania zasad dotyczących wydatków i oznaczaj osoby wielokrotnie je naruszające.',
            button: 'Uaktualnij do Control',
        },
        explain: 'Wyjaśnij',
        explainChartPrompt: (chartTitle: string) => `Wyjaśnij dane w ${chartTitle}.`,
        violationsOverTime: 'Naruszenia w czasie',
        topViolations: 'Najpoważniejsze naruszenia',
        violationsBySubmitter: 'Naruszenia przez zgłaszającego',
        violationsByApprover: 'Naruszenia przez zatwierdzającego',
        viewDetails: 'Zobacz szczegóły',
        viewAll: 'Zobacz wszystko',
        topExpenses: 'Najwyższe wydatki',
        efficiency: 'Wydajność',
        workflowEfficiency: 'Wydajność przepływu pracy',
        averageProcessingTime: 'Średni czas przetwarzania',
        longestToSubmit: 'Najdłużej oczekujące na wysłanie',
        slowestToApprove: 'Najwolniejszy w zatwierdzaniu',
        mostTimeToPay: 'Najdłuższy czas na zapłatę',
        share: 'Udział',
        averageDays: 'Średnia liczba dni',
        summary: {
            shareOfDay: (percentage: string) => `${percentage} dziennych wydatków`,
            shareOfWeek: (percentage: string) => `${percentage} tygodniowych wydatków`,
            shareOfMonth: (percentage: string) => `${percentage} miesięcznych wydatków`,
            shareOfQuarter: (percentage: string) => `${percentage} kwartalnych wydatków`,
            shareOfYear: (percentage: string) => `${percentage} rocznych wydatków`,
            averageDay: 'Przeciętny dzień',
            averageWeek: 'Przeciętny tydzień',
            averageMonth: 'Przeciętny miesiąc',
            averageQuarter: 'Przeciętny kwartał',
            inLine: 'W normie',
            withAverage: 'ze średnią',
            aboveAverage: 'powyżej średniej',
            belowAverage: 'poniżej średniej',
            farAbove: 'Znacznie powyżej',
            farBelow: 'Znacznie poniżej',
            average: 'średniej',
            flaggedExpenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
                one: (count: number) => `${formattedCount ?? count} oznaczony wydatek`,
                few: (count: number) => `${formattedCount ?? count} oznaczone wydatki`,
                many: (count: number) => `${formattedCount ?? count} oznaczonych wydatków`,
                other: (count: number) => `${formattedCount ?? count} oznaczonego wydatku`,
            }),
            violationRate: (percentage: string) => `Wskaźnik naruszeń: ${percentage}`,
        },
        generatingAIInsights: 'Generowanie podpowiedzi AI...',
        generatingAIInsightsSubtitle: 'To nie powinno zająć więcej niż minutę',
        readingChart: (chartTitle: string) => `Odczytywanie ${chartTitle}`,
        comparingWithYourAverage: 'Porównanie z twoją średnią',
        lookingForAnythingUnusual: 'Szukamy czegoś nietypowego',
        writingYourInsights: 'Spisywanie twoich spostrzeżeń',
        violationStage: {
            label: 'Naruszenia',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: 'Wysyłający',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: 'Zatwierdzający',
            chartTitle: (title: string, stage: string) => `${title} (${stage})`,
        },
        explainChart: (chartTitle: string) => `Wyjaśnij: ${chartTitle}`,
        moreForChart: (chartTitle: string) => `Więcej opcji dla ${chartTitle}`,
        recentHistory: {
            title: 'Ostatnia historia',
            dayAverageFor: (count: number, item: string) => `Średnia z ${count} dni dla ${item}`,
            weekAverageFor: (count: number, item: string) => `${count}-tygodniowa średnia dla ${item}`,
            monthAverageFor: (count: number, item: string) => `Średnia z ${count} miesięcy dla ${item}`,
            quarterAverageFor: (count: number, item: string) => `Średnia z ${count} kwartałów dla ${item}`,
        },
        flaggedExpenses: 'Oznaczone wydatki',
        noFlaggedExpensesInRange: 'Brak oznaczonych wydatków w tym zakresie',
        editRule: 'Edytuj regułę',
        biggestChanges: 'Największe zmiany',
        noSpenderData: 'Brak danych o wydających w tym okresie.',
        chartEmptyState: {
            noExpenses: 'Brak wydatków',
            noTaggedExpenses: 'Brak oznaczonych wydatków',
            noSubmittedReports: 'Brak wysłanych raportów',
            noApprovedReports: 'Brak zatwierdzonych raportów',
            noPaidReports: 'Brak opłaconych raportów',
            noViolations: 'Brak naruszeń',
            noApprovedViolations: 'Brak zatwierdzonych naruszeń',
            tryDifferentDateOrWorkspace: 'Spróbuj innej daty lub innego workspace’a.',
            tryDifferentDate: 'Spróbuj innej daty.',
            noExpensesBrokeRule: 'Żaden wydatek nie złamał zasad.',
            noApprovedExpensesBrokeRule: 'Nikt nie zatwierdził wydatków, które złamały zasadę.',
        },
        exclude: {
            title: 'Wyklucz',
            titleWithCount: (count: number) => `Wyklucz (${count})`,
            subtitle: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Wybierz użytkowników do wykluczenia. Suma na innych wykresach się nie zmieni.',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Wybierz sprzedawców do wykluczenia. Sumy na innych wykresach się nie zmienią.',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Wybierz kategorie do wykluczenia. Suma na innych wykresach się nie zmienia.',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Wybierz tagi do wykluczenia. Suma na innych wykresach się nie zmieni.',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Wybierz zgłaszających do wykluczenia. Suma na innych wykresach się nie zmieni.',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Wybierz zatwierdzających do wykluczenia. Sumy na innych wykresach się nie zmienią.',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Wybierz płatników do wykluczenia. Suma na innych wykresach się nie zmieni.',
            },
            excluding: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: ({count}: {count: number}) => ({
                    one: 'Wykluczono 1 wydającego',
                    few: `Wykluczono ${count} wydających`,
                    many: `Wykluczono ${count} wydających`,
                    other: `Wykluczono ${count} wydających`,
                }),
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: ({count}: {count: number}) => ({
                    one: 'Wykluczono 1 sprzedawcę',
                    few: `Wykluczono ${count} sprzedawców`,
                    many: `Wykluczono ${count} sprzedawców`,
                    other: `Wykluczono ${count} sprzedawców`,
                }),
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: ({count}: {count: number}) => ({
                    one: 'Wykluczono 1 kategorię',
                    few: `Wykluczono ${count} kategorie`,
                    many: `Wykluczono ${count} kategorii`,
                    other: `Wykluczono ${count} kategorie`,
                }),
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: ({count}: {count: number}) => ({
                    one: 'Wykluczono 1 tag',
                    few: `Wykluczono ${count} tagi`,
                    many: `Wykluczono ${count} tagów`,
                    other: `Wykluczono ${count} tagi`,
                }),
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: ({count}: {count: number}) => ({
                    one: 'Wykluczono 1 zgłaszającego',
                    few: `Wykluczono ${count} zgłaszających`,
                    many: `Wykluczono ${count} zgłaszających`,
                    other: `Wykluczono ${count} zgłaszających`,
                }),
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: ({count}: {count: number}) => ({
                    one: 'Wykluczono 1 zatwierdzającego',
                    few: `Wykluczono ${count} zatwierdzających`,
                    many: `Wykluczono ${count} zatwierdzających`,
                    other: `Wykluczono ${count} zatwierdzających`,
                }),
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: ({count}: {count: number}) => ({
                    one: 'Wykluczono 1 płatnika',
                    few: `Wykluczono ${count} płatników`,
                    many: `Wykluczono ${count} płatników`,
                    other: `Wykluczono ${count} płatników`,
                }),
            },
            allExcluded: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Wszyscy wydający są wykluczeni',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Wszyscy sprzedawcy są wykluczeni',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Wszystkie kategorie są wykluczone',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Wszystkie tagi są wykluczone',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Wszyscy zgłaszający są wykluczeni',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Wszyscy zatwierdzający są wykluczeni',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Wszyscy płatnicy są wykluczeni',
            },
            removeAnExclusion: 'Usuń wykluczenie, żeby zobaczyć je tutaj.',
            editExclusions: 'Edytuj wykluczenia',
        },
        handledBy: {
            title: 'Kto wykonuje pracę',
            stageLabel: 'Etap',
            stage: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Zatwierdź',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Wyślij',
            },
            sourceColumn: 'Źródło',
            averageTimeColumn: 'Średni czas',
            averageHoursColumn: 'Średnia liczba godzin',
            source: {
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.PEOPLE]: 'Członkowie',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT]: 'Agent AI',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.RULES]: 'Zasady',
            },
            agentSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Skonfiguruj własnego agenta, żeby zatwierdzać raporty w minuty, a nie dni.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Skonfiguruj własnego agenta, który będzie wysyłał raporty, jak tylko będą gotowe.',
            },
            ruleSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Twórz reguły, które automatycznie usprawnią proces akceptacji.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Twórz reguły, które automatycznie usprawnią przesyłanie zgłoszeń.',
            },
            setUp: 'Skonfiguruj',
            create: 'Utwórz',
            lessThanHours: (formattedHours: string) => `<${formattedHours} godz.`,
        },
    },
    allSettingsScreen: {
        subscription: 'Subskrypcja',
        domains: 'Domeny',
    },
    tabSelector: {
        chat: 'Czat',
        room: 'Pokój',
        distance: 'Dystans',
        manual: 'Instrukcja',
        scan: 'Skanuj',
        map: 'Mapa',
        gps: 'GPS',
        odometer: 'Licznik przebiegu',
    },
    spreadsheet: {
        upload: 'Prześlij arkusz kalkulacyjny',
        import: 'Importuj arkusz kalkulacyjny',
        dragAndDrop: '<muted-link>Przeciągnij i upuść tutaj swój arkusz kalkulacyjny lub wybierz plik poniżej. Obsługiwane formaty: .csv, .txt, .xls i .xlsx.</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>Przeciągnij i upuść tutaj swój arkusz kalkulacyjny lub wybierz plik poniżej. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Dowiedz się więcej</a> o obsługiwanych formatach plików.</muted-link>`,
        chooseSpreadsheet: '<muted-link>Wybierz plik arkusza kalkulacyjnego do zaimportowania. Obsługiwane formaty: .csv, .txt, .xls i .xlsx.</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>Wybierz plik arkusza kalkulacyjnego do zaimportowania. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Dowiedz się więcej</a> o obsługiwanych formatach plików.</muted-link>`,
        dragAndDropTransactions:
            '<muted-link>Przeciągnij i upuść tutaj swój arkusz kalkulacyjny lub wyciąg bankowy albo wybierz plik poniżej. Obsługiwane formaty: .csv, .txt, .xls, .xlsx, .ofx i .qfx.</muted-link>',
        chooseSpreadsheetTransactions:
            '<muted-link>Wybierz plik arkusza kalkulacyjnego lub wyciągu bankowego do zaimportowania. Obsługiwane formaty: .csv, .txt, .xls, .xlsx, .ofx i .qfx.</muted-link>',
        fileContainsHeader: 'Plik zawiera nagłówki kolumn',
        column: (name: string) => `Kolumna ${name}`,
        fieldNotMapped: (fieldName: string) => `Ups! Wymagane pole („${fieldName}”) nie zostało zmapowane. Sprawdź i spróbuj ponownie.`,
        singleFieldMultipleColumns: (fieldName: string) => `Ups! Przypisałeś jedno pole („${fieldName}”) do wielu kolumn. Sprawdź ustawienia i spróbuj ponownie.`,
        emptyMappedField: (fieldName: string) => `Ups! Pole („${fieldName}”) zawiera jedną lub więcej pustych wartości. Sprawdź je i spróbuj ponownie.`,
        invalidApprovalLimit: 'Limity zatwierdzania muszą być prawidłowymi kwotami w walucie przestrzeni roboczej.',
        invalidOverAmount: 'Kwoty „ponad” muszą być prawidłowymi kwotami w walucie przestrzeni roboczej.',
        approverColumn: (position: number) => `Osoba zatwierdzająca ${position}`,
        approverApprovalTypeColumn: (position: number) => `Typ zatwierdzania przez akceptującego ${position}`,
        approverLimitColumn: (position: number) => `Akceptor ${position} powyżej kwoty`,
        approversOutOfOrder: (rowNumber: number) =>
            `Ups! W wierszu ${rowNumber} brakuje akceptującego. Wymień akceptujących w kolejności, zaczynając od Akceptującego 1, i spróbuj ponownie.`,
        approverRepeated: (rowNumber: number) => `Ups! Wiersz ${rowNumber} zawiera tego samego akceptującego więcej niż raz. Sprawdź to i spróbuj ponownie.`,
        invalidApprovalType: (rowNumber: number) => `Ups! Wiersz ${rowNumber} ma typ zatwierdzania inny niż „Always” lub „Over limit”. Sprawdź go i spróbuj ponownie.`,
        firstApproverOverLimit: (rowNumber: number) =>
            `Ups! Wiersz ${rowNumber} ustawia Akceptującego 1 na „Over limit”, ale każdy raport trafia do Akceptującego 1. Sprawdź ustawienia i spróbuj ponownie.`,
        approvalLimitMismatch: `Typ akceptacji i kwota limitu dla tych akceptujących nie są zgodne. Akceptujący „Over limit” muszą mieć określoną kwotę limitu, a akceptujący „Always” nie mogą jej mieć. Popraw to i spróbuj ponownie. <a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">Dowiedz się więcej</a>.`,
        decreasingApprovalLimits: (rowNumber: number) =>
            `Ups! Wiersz ${rowNumber} ma akceptującego „Over limit” z niższą kwotą ponad limit niż akceptujący „Over limit” bezpośrednio przed nim. Sprawdź to i spróbuj ponownie.`,
        fieldValueTooLong: (fieldName: string, limit: number) => `Ups! Pole („${fieldName}”) zawiera jedną lub więcej wartości dłuższych niż ${limit} znaków. Sprawdź je i spróbuj ponownie.`,
        importSuccessfulTitle: 'Import zakończony powodzeniem',
        importCategoriesNoneAddedOrUpdated: 'Nie dodano ani nie zaktualizowano żadnych kategorii.',
        importCategoriesAdded: ({count}: {count: number}) => ({
            one: 'Dodano 1 kategorię.',
            few: `Dodano ${count} kategorie.`,
            many: `Dodano ${count} kategorii.`,
            other: `Dodano ${count} kategorii.`,
        }),
        importCategoriesUpdated: ({count}: {count: number}) => ({
            one: 'Zaktualizowano 1 kategorię.',
            few: `Zaktualizowano ${count} kategorie.`,
            many: `Zaktualizowano ${count} kategorii.`,
            other: `Zaktualizowano ${count} kategorii.`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `Dodano ${added} ${added === 1 ? 'kategorię' : 'kategorie'}, zaktualizowano ${updated} ${updated === 1 ? 'kategorię' : 'kategorie'}.`,
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: 'Dodano 1 transakcję.',
            few: `Dodano ${count} transakcje.`,
            many: `Dodano ${count} transakcji.`,
            other: `Dodano ${count} transakcji.`,
        }),
        importMembersNoneAddedOrUpdated: 'Nie dodano ani nie zaktualizowano żadnych członków.',
        importMembersAdded: ({count}: {count: number}) => ({
            one: 'Dodano 1 członka.',
            other: `Dodano ${count} członków.`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: 'Zaktualizowano 1 członka.',
            other: `Zaktualizowano ${count} członków.`,
        }),
        importMembersAddedAndUpdated: ({added, updated}: {added: number; updated: number}) => `Dodano ${added} członka, zaktualizowano ${updated} członka.`,
        importTagsSuccessfulDescription: ({count}: {count: number}) => ({
            one: 'Dodano 1 tag.',
            few: `Dodano ${count} tagi.`,
            many: `Dodano ${count} tagów.`,
            other: `Dodano ${count} tagu.`,
        }),
        importMultiLevelTagsSuccessfulDescription: 'Dodano wielopoziomowe tagi.',
        importPerDiemRatesSuccessfulDescription: ({count}: {count: number}) => ({
            one: 'Dodano 1 stawkę diety.',
            few: `Dodano ${count} stawki diety.`,
            many: `Dodano ${count} stawek diety.`,
            other: `Dodano ${count} stawki diety.`,
        }),
        importMerchantRulesSuccessfulDescription: ({count}: {count: number}) => {
            if (count === 0) {
                return 'Nie dodano żadnych reguł sprzedawcy, ponieważ wszystkie już istnieją.';
            }
            return {
                one: 'Dodano 1 regułę sprzedawcy.',
                other: `Dodano reguły sprzedawcy: ${count}.`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: 'Pominięto 1 kategorię, ponieważ nie istnieje w tej przestrzeni roboczej.',
            few: `Pominięto ${count} kategorie, ponieważ nie istnieją w tej przestrzeni roboczej.`,
            many: `Pominięto ${count} kategorii, ponieważ nie istnieją w tej przestrzeni roboczej.`,
            other: `Pominięto ${count} kategorii, ponieważ nie istnieją w tej przestrzeni roboczej.`,
        }),
        importMerchantRulesRequiredColumns:
            'Ups! Musisz zmapować co najmniej jedną kolumnę „Sprzedawca to” lub „Sprzedawca zawiera” oraz co najmniej jedno pole do aktualizacji. Sprawdź i spróbuj ponownie.',
        importTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: 'Zaimportowano 1 transakcję.',
            few: `Zaimportowano ${count} transakcje.`,
            many: `Zaimportowano ${count} transakcji.`,
            other: `Zaimportowano ${count} transakcji.`,
        }),
        importStatementSuccessfulDescription: 'Twój wyciąg bankowy został przesłany.',
        importFailedTitle: 'Import nieudany',
        importFailedDescription: 'Upewnij się, że wszystkie pola zostały poprawnie wypełnione i spróbuj ponownie. Jeśli problem będzie się powtarzał, skontaktuj się z Concierge.',
        importDescription: 'Wybierz, które pola zmapować z arkusza kalkulacyjnego, klikając menu rozwijane obok każdej zaimportowanej kolumny poniżej.',
        sizeNotMet: 'Rozmiar pliku musi być większy niż 0 bajtów',
        invalidFileMessage:
            'Przesłany plik jest pusty lub zawiera nieprawidłowe dane. Upewnij się, że plik ma prawidłowy format i zawiera wszystkie wymagane informacje, zanim prześlesz go ponownie.',
        importSpreadsheetLibraryError: 'Nie udało się załadować modułu arkusza kalkulacyjnego. Sprawdź połączenie z internetem i spróbuj ponownie.',
        importSpreadsheet: 'Importuj arkusz kalkulacyjny',
        importWorkflows: 'Importuj przepływy pracy',
        downloadWorkflows: 'Pobierz przepływy pracy',
        downloadCSV: 'Pobierz plik CSV',
        importMemberConfirmation: () => ({
            one: `Potwierdź poniższe dane nowego członka przestrzeni roboczej, który zostanie dodany w ramach tego przesyłania. Istniejący członkowie nie otrzymają żadnych aktualizacji ról ani zaproszeń.`,
            other: (count: number) =>
                `Potwierdź poniższe szczegóły dotyczące ${count} nowych członków przestrzeni roboczej, którzy zostaną dodani w ramach tego przesyłania. Istniejący członkowie nie otrzymają żadnych aktualizacji ról ani wiadomości z zaproszeniem.`,
        }),
        importCompanyCardTransactionsPendingMessage: 'Nowe karty i transakcje mogą potrzebować trochę czasu, aby się pojawić, prosimy o cierpliwość.',
        importMembersRolePermissionWarning: 'Nie masz uprawnień do przypisywania niektórych ról członków. Wszyscy nowi członkowie, których to dotyczy, zostali zaproszeni jako członkowie.',
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: 'Pominięto 1 kontrahenta, ponieważ nie istnieje w tej przestrzeni roboczej.',
            other: `Pominięto ${count} dostawców, ponieważ nie istnieją w tym obszarze roboczym.`,
        }),
    },
    receipt: {
        upload: 'Prześlij paragon',
        uploadMultiple: 'Prześlij paragony',
        desktopSubtitleSingle: `lub przeciągnij i upuść go tutaj`,
        desktopSubtitleMultiple: `lub przeciągnij i upuść je tutaj`,
        alternativeMethodsTitle: 'Inne sposoby dodawania paragonów:',
        alternativeMethodsDownloadApp: ({downloadUrl}: {downloadUrl: string}) => `<label-text><a href="${downloadUrl}">Pobierz aplikację</a>, aby skanować z telefonu</label-text>`,
        alternativeMethodsForwardReceipts: ({email}: {email: string}) => `<label-text>Przekaż paragony na adres <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}: {phoneNumber: string; contactMethodsUrl: string}) =>
            `<label-text><a href="${contactMethodsUrl}">Dodaj swój numer</a>, aby wysyłać paragony SMS-em na ${phoneNumber}</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}: {phoneNumber: string}) => `<label-text>Wyślij paragony SMS-em na ${phoneNumber} (tylko numery w USA)</label-text>`,
        takePhoto: 'Zrób zdjęcie',
        cameraAccess: 'Dostęp do aparatu jest wymagany, aby robić zdjęcia paragonów.',
        deniedCameraAccess: `Dostęp do aparatu nadal nie został przyznany, postępuj zgodnie z <a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">tymi instrukcjami</a>.`,
        cameraErrorTitle: 'Błąd aparatu',
        cameraErrorMessage: 'Wystąpił błąd podczas robienia zdjęcia. Spróbuj ponownie.',
        locationAccessTitle: 'Zezwól na dostęp do lokalizacji',
        locationAccessMessage: 'Dostęp do lokalizacji pomaga nam utrzymać poprawną strefę czasową i walutę, gdziekolwiek jesteś.',
        locationErrorTitle: 'Zezwól na dostęp do lokalizacji',
        locationErrorMessage: 'Dostęp do lokalizacji pomaga nam utrzymać poprawną strefę czasową i walutę, gdziekolwiek jesteś.',
        allowLocationFromSetting: `Dostęp do lokalizacji pomaga nam utrzymywać poprawne ustawienia strefy czasowej i waluty, gdziekolwiek jesteś. Zezwól proszę na dostęp do lokalizacji w ustawieniach uprawnień urządzenia.`,
        dropTitle: 'Odpuść to',
        dropMessage: 'Upuść tutaj plik',
        flash: 'Lampa błyskowa',
        flipCamera: 'Odwróć kamerę',
        multiScan: 'Skan wielokrotny',
        receiptEnhancements: 'Ulepszenia paragonów',
        receiptEnhancementsEnabled: 'Ulepszenia paragonów włączone',
        processingReceipt: 'Przetwarzanie paragonu...',
        receiptCaptured: 'Paragon zapisany',
        shutter: 'Zrób zdjęcie',
        gallery: 'Galeria',
        deleteReceipt: 'Usuń paragon',
        deleteConfirmation: 'Czy na pewno chcesz usunąć ten paragon?',
        addReceipt: 'Dodaj paragon',
        addAdditionalReceipt: 'Dodaj dodatkowy paragon',
        scanFailed: 'Nie można było zeskanować paragonu, ponieważ brakuje na nim sprzedawcy, daty lub kwoty.',
        crop: 'Przytnij',
        addAReceipt: {
            phrase1: 'Dodaj paragon',
            phrase2: 'lub przeciągnij i upuść tutaj',
        },
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `Strona ${page} z ${pageCount}`,
        addImage: 'Dodaj obraz',
        addPageHint: 'Zrób jedno zdjęcie na stronę, po kolei. Przy długim paragonie każda część powinna lekko nachodzić na poprzednią.',
        deleteImage: 'Usuń obraz',
        deleteImageConfirmation: 'Czy na pewno chcesz usunąć ten obraz?',
        translate: 'Przetłumacz',
        viewOriginal: 'Zobacz oryginał',
        translationDisclaimer: 'AI może się mylić. Sprawdź proszę oryginał.',
        translationError: {
            unreadable: 'Nie mogliśmy odczytać tego paragonu wystarczająco wyraźnie, aby go przetłumaczyć.',
            alreadyInLanguage: 'Ten paragon jest już w twoim języku.',
            generic: 'Nie udało się przetłumaczyć tego paragonu. Spróbuj ponownie.',
        },
        translationCurrency: ({currency}: {currency: string}) => `Waluta: ${currency}`,
        translationTotalWithExpenseAmount: ({total, expenseAmount}: {total: string; expenseAmount: string}) => `${total} (${expenseAmount})`,
    },
    quickAction: {
        scanReceipt: 'Zeskanuj paragon',
        recordDistance: 'Śledź dystans',
        requestMoney: 'Utwórz wydatek',
        perDiem: 'Utwórz dietę',
        splitBill: 'Podziel wydatek',
        splitScan: 'Podziel paragon',
        splitDistance: 'Podziel odległość',
        paySomeone: (name?: string) => `Zapłać ${name ?? 'ktoś'}`,
        assignTask: 'Przypisz zadanie',
        header: 'Szybka akcja',
        noLongerHaveReportAccess: 'Nie masz już dostępu do swojego poprzedniego szybkiego działania. Wybierz poniżej nowe.',
        updateDestination: 'Zaktualizuj miejsce docelowe',
        createReport: 'Utwórz raport',
        createTimeExpense: 'Utwórz wydatek czasowy',
    },
    iou: {
        homeAddressRequired: {
            title: 'Adres zamieszkania jest wymagany',
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `Zanim zaczniesz śledzić dystans, musisz dodać swój adres domowy do prywatnego profilu. ${workspaceName} używa tego adresu do odliczeń za dojazdy.`
                    : 'Zanim zaczniesz śledzić dystans, musisz dodać swój adres domowy do prywatnego profilu. To miejsce pracy używa tego adresu do odliczeń dojazdów.',
            cta: 'Dodaj adres domowy',
        },
        expenseAdded: 'Dodano wydatek',
        invoiceSent: 'Wysłano fakturę',
        amount: 'Kwota',
        percent: 'Procent',
        date: 'Data',
        taxAmount: 'Kwota podatku',
        taxRate: 'Stawka podatku',
        approve: ({
            formattedAmount,
        }: {
            formattedAmount?: string;
        } = {}) => (formattedAmount ? `Zatwierdź ${formattedAmount}` : 'Zatwierdź'),
        approved: 'Zatwierdzono',
        cash: 'Gotówka',
        card: 'Karta',
        purchase: 'Zakup',
        split: 'Podziel',
        splitExpense: 'Podziel wydatek',
        splitDates: 'Podziel daty',
        splitDateRange: (startDate: string, endDate: string, count: number) => `${startDate} do ${endDate} (${count} dni)`,
        splitExpenseSubtitle: (amount: string, merchant: string) => `${amount} od ${merchant}`,
        splitByPercentage: 'Podziel procentowo',
        splitByDate: 'Podziel według daty',
        addSplit: 'Dodaj podział',
        makeSplitsEven: 'Podziel równo',
        editSplits: 'Edytuj podziały',
        totalAmountGreaterThanOriginal: (amount: string) => `Kwota łączna jest o ${amount} wyższa niż pierwotny wydatek.`,
        totalAmountLessThanOriginal: (amount: string) => `Kwota całkowita jest o ${amount} mniejsza niż pierwotny wydatek.`,
        splitExpenseZeroAmount: 'Wprowadź prawidłową kwotę przed kontynuowaniem.',
        splitExpenseZeroDistance: 'Wprowadź prawidłową odległość przed kontynuowaniem.',
        splitExpenseOneMoreSplit: 'Nie dodano podziałów. Dodaj co najmniej jeden, aby zapisać.',
        splitExpenseEditTitle: (amount: string, merchant: string) => `Edytuj ${amount} dla ${merchant}`,
        removeSplit: 'Usuń podział',
        splitExpenseCannotBeEditedModalTitle: 'Ten wydatek nie może zostać edytowany',
        splitExpenseCannotBeEditedModalDescription: 'Zatwierdzonych ani opłaconych wydatków nie można edytować',
        splitExpenseDistanceErrorModalDescription: 'Napraw błąd stawki za dystans i spróbuj ponownie.',
        splitExpensePerDiemRateErrorModalDescription: 'Napraw błąd stawki diety i spróbuj ponownie.',
        paySomeone: (name?: string) => `Zapłać ${name ?? 'ktoś'}`,
        expense: 'Wydatek',
        categorize: 'Skategoryzuj',
        share: 'Udostępnij',
        participants: 'Uczestnicy',
        createExpense: 'Utwórz wydatek',
        trackDistance: 'Śledź dystans',
        createExpenses: (expensesNumber: number) => `Utwórz ${expensesNumber} wydatki`,
        removeExpense: 'Usuń wydatek',
        removeThisExpense: 'Usuń ten wydatek',
        removeExpenseConfirmation: 'Czy na pewno chcesz usunąć ten paragon? Tej operacji nie można cofnąć.',
        addExpense: 'Dodaj wydatek',
        createAnExpense: 'Dodaj wydatek',
        chooseRecipient: 'Wybierz odbiorcę',
        createExpenseWithAmount: ({amount}: {amount: string}) => `Utwórz wydatek ${amount}`,
        confirmDetails: 'Potwierdź szczegóły',
        pay: 'Zapłać',
        cancelPayment: 'Anuluj płatność',
        cancelPaymentConfirmation: 'Czy na pewno chcesz anulować tę płatność?',
        viewDetails: 'Zobacz szczegóły',
        pending: 'Oczekujące',
        canceled: 'Anulowano',
        posted: 'Opublikowano',
        deleteReceipt: 'Usuń paragon',
        findExpense: 'Znajdź wydatek',
        deletedTransaction: (amount: string, merchant: string) => `usunął(-ę) wydatek (${amount} dla ${merchant})`,
        movedFromReport: (reportName: string) => `przeniesiono wydatek z ${reportName}`,
        movedFromReportNoName: 'przeniesiono wydatek',
        movedTransactionTo: (reportUrl: string, reportName: string) => `przeniósł ten wydatek do <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionToAnotherReport: 'przeniesiono ten wydatek do innego raportu',
        movedTransactionFrom: (reportUrl: string, reportName: string) => `przeniósł ten wydatek z <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionFromAnotherReport: 'przeniesiono ten wydatek z innego raportu',
        mergedReports: ({reportNames}: {reportNames: string}) => ({
            one: `scalono ${reportNames} z tym raportem`,
            few: (count: number) => `scalono ${count} raporty z tym raportem: ${reportNames}`,
            many: (count: number) => `scalono ${count} raportów z tym raportem: ${reportNames}`,
            other: (count: number) => `scalono ${count} raportów z tym raportem: ${reportNames}`,
        }),
        unreportedTransaction: (reportUrl: string) => `przeniósł ten wydatek do Twojej <a href="${reportUrl}">przestrzeni osobistej</a>`,
        movedAction: (shouldHideMovedReportUrl: boolean, movedReportUrl: string, newParentReportUrl: string, toPolicyName: string) => {
            if (shouldHideMovedReportUrl) {
                return `przeniósł(-ę) ten raport do przestrzeni roboczej <a href="${newParentReportUrl}">${toPolicyName}</a>`;
            }
            return `przeniósł ten <a href="${movedReportUrl}">raport</a> do przestrzeni roboczej <a href="${newParentReportUrl}">${toPolicyName}</a>`;
        },
        pendingMatchWithCreditCard: 'Oczekuje na dopasowanie paragonu do transakcji kartą',
        pendingMatch: 'Oczekujące dopasowanie',
        pendingMatchWithCreditCardDescription: 'Oczekuje na dopasowanie paragonu do transakcji kartą. Oznacz jako gotówkę, aby anulować.',
        markAsCash: 'Oznacz jako gotówkę',
        confirmApproveReportViolations: {
            title: 'Zatwierdzić mimo to?',
            description: 'Ten raport zawiera naruszenia zasad. Na pewno chcesz go zatwierdzić bez wprowadzania zmian?',
        },
        confirmSubmitReportViolations: {
            title: 'Wysłać raport?',
            description: 'Ten raport zawiera naruszenia zasad. Czy na pewno chcesz go wysłać bez wprowadzania zmian?',
            titleMarkAsDone: 'Oznaczyć jako wykonane?',
            descriptionMarkAsDone: 'Ten raport zawiera naruszenia zasad. Czy na pewno chcesz oznaczyć go jako wykonany bez wprowadzania zmian?',
            rejectedExpense: 'Odrzucony wydatek nie oznaczony jako rozwiązany',
            reportRejected: 'Raport wcześniej odrzucony',
            pendingCardMatch: 'Wydatek czeka na możliwe dopasowanie z transakcją kartą',
        },
        routePending: 'Trasa w toku…',
        automaticallyEnterExpenseDetails: 'Concierge uzupełni szczegóły za ciebie.',
        receiptScanning: () => ({
            one: 'Skanowanie paragonu...',
            other: 'Skanowanie paragonów...',
        }),
        scanMultipleReceipts: 'Zeskanuj wiele paragonów',
        scanMultipleReceiptsDescription: 'Zrób zdjęcia wszystkich paragonów naraz, a potem samodzielnie potwierdź szczegóły albo pozwól, żebyśmy zrobili to za Ciebie.',
        receiptScanInProgress: 'Trwa skanowanie paragonu',
        receiptScanInProgressDescription: 'Trwa skanowanie paragonu. Sprawdź później lub wprowadź dane teraz.',
        removeFromReport: 'Usuń z raportu',
        moveToPersonalSpace: 'Przenieś wydatki do swojej przestrzeni osobistej',
        duplicateTransaction: (isSubmitted: boolean) =>
            !isSubmitted
                ? 'Wykryto potencjalnie zduplikowane wydatki. Sprawdź duplikaty, aby umożliwić przesłanie.'
                : 'Wykryto potencjalnie zduplikowane wydatki. Przejrzyj duplikaty, aby umożliwić zatwierdzenie.',
        receiptIssuesFound: () => ({
            one: 'Wykryto problem',
            other: 'Znalezione problemy',
        }),
        fieldPending: 'Oczekuje…',
        defaultRate: 'Domyślna stawka',
        receiptMissingDetails: 'Brak danych na paragonie',
        missingAmount: 'Brakująca kwota',
        missingMerchant: 'Brak sprzedawcy',
        receiptStatusTitle: 'Skanowanie…',
        receiptStatusText: 'Tylko ty widzisz ten paragon podczas skanowania. Sprawdź ponownie później lub wprowadź szczegóły teraz.',
        receiptScanningFailed: 'Skanowanie paragonu nie powiodło się. Wprowadź dane ręcznie.',
        allTransactionsPendingNextStep: 'Wszystkie transakcje są w toku. Nie możesz złożyć tego raportu, dopóki nie zostaną zaksięgowane za kilka dni.',
        companyInfo: 'Informacje o firmie',
        companyInfoDescription: 'Potrzebujemy jeszcze kilku informacji, zanim będziesz mógł wysłać swoją pierwszą fakturę.',
        yourCompanyName: 'Nazwa Twojej firmy',
        yourCompanyWebsite: 'Strona internetowa Twojej firmy',
        yourCompanyWebsiteNote: 'Jeśli nie masz strony internetowej, możesz zamiast niej podać profil swojej firmy na LinkedIn lub w mediach społecznościowych.',
        invalidDomainError: 'Wprowadzone domena jest nieprawidłowa. Aby kontynuować, wprowadź prawidłową domenę.',
        publicDomainError: 'Wprowadziłeś domenę publiczną. Aby kontynuować, wprowadź domenę prywatną.',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} wydatek`,
                other: (count: number) => `wydatki: ${formattedCount ?? count}`,
            };
        },
        deleteExpense: () => ({
            one: 'Usuń wydatek',
            other: 'Usuń wydatki',
        }),
        deleteConfirmation: () => ({
            one: 'Czy na pewno chcesz usunąć ten wydatek?',
            other: 'Czy na pewno chcesz usunąć te wydatki?',
        }),
        deleteReport: () => ({
            one: 'Usuń raport',
            other: 'Usuń raporty',
        }),
        deleteReportConfirmation: () => ({
            one: 'Czy na pewno chcesz usunąć ten raport?',
            other: 'Czy na pewno chcesz usunąć te raporty?',
        }),
        deleteExpenseReportConfirmation: 'Czy na pewno chcesz usunąć ten raport? Wszystkie wydatki w tym raporcie zostaną oznaczone jako nierozliczone.',
        deleteAllSelectedExpensesConfirmation: 'Czy na pewno chcesz usunąć wszystkie wybrane wydatki, w tym te, które nie zostały jeszcze wczytane?',
        deleteAllSelectedExpensesSomePendingConfirmation:
            'Czy na pewno chcesz usunąć wszystkie wybrane wydatki, w tym te, które nie zostały jeszcze wczytane? Niektóre z nich są w toku i możemy je ponownie zaimportować, jeśli zostaną zaksięgowane.',
        deleteAllSelectedReportsConfirmation: 'Czy na pewno chcesz usunąć wszystkie wybrane raporty, w tym te, które nie zostały jeszcze wczytane?',
        settledExpensify: 'Zapłacono',
        paidStatusMarkedAsPaid: 'Oznaczono jako zapłacone',
        paidStatusWithdrawing: 'Wypłata',
        paidStatusConfirmed: 'Potwierdzone',
        done: 'Gotowe',
        settledElsewhere: 'Opłacone gdzie indziej',
        individual: 'Osoba',
        business: 'Firma',
        settlePersonal: (formattedAmount?: string) => (formattedAmount ? `Zapłać ${formattedAmount} jako osoba prywatna` : `Zapłać z konta osobistego`),
        settleWallet: (formattedAmount?: string) => (formattedAmount ? `Zapłać ${formattedAmount} z portfela` : `Zapłać portfelem`),
        settlePayment: (formattedAmount: string) => `Zapłać ${formattedAmount}`,
        settleBusiness: (formattedAmount?: string) => (formattedAmount ? `Zapłać ${formattedAmount} jako firma` : `Zapłać z konta firmowego`),
        payElsewhere: (formattedAmount?: string) => (formattedAmount ? `Oznacz ${formattedAmount} jako zapłaconą` : `Oznacz jako zapłacone`),
        confirmPaymentReceivedModalTitle: 'Potwierdź otrzymanie płatności',
        receivedPayment: 'Otrzymana płatność',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}otrzymana płatność`,
        receivedPaymentConfirmation: 'Kontynuuj tylko, jeśli płatność została już otrzymana poza Expensify.',
        confirmReceivedPayment: 'Tak, otrzymałem(-am) płatność.',
        settleInvoicePersonal: (amount?: string, last4Digits?: string) => (amount ? `zapłacono ${amount} z konta osobistego ${last4Digits}` : `Zapłacono z konta osobistego`),
        settleInvoiceBusiness: (amount?: string, last4Digits?: string) => (amount ? `zapłacono ${amount} z firmowego konta ${last4Digits}` : `Zapłacono z konta firmowego`),
        payWithPolicy: (policyName: string, formattedAmount?: string) => (formattedAmount ? `Zapłać ${formattedAmount} przez ${policyName}` : `Zapłać przez ${policyName}`),
        bankPaySkippedReportsDescription:
            'Te raporty nie zostały opłacone z konta bankowego, ponieważ albo nie podlegają zwrotowi, albo ich łączna kwota wynosi zero lub mniej. Jeśli wolisz, możesz ręcznie oznaczyć je jako opłacone.',
        bankPayAllReportsSkippedDescription:
            'Wybrane raporty są niepodlegające zwrotowi lub mają łączną kwotę równą zero albo mniejszą. Jeśli wolisz, możesz ręcznie oznaczyć te raporty jako opłacone.',
        bankPayReportSkippedDescription: 'Ten raport nie podlega zwrotowi albo ma łączną kwotę równą zero lub mniejszą. Jeśli wolisz, możesz ręcznie oznaczyć go jako opłacony.',
        businessBankAccount: (amount?: string, last4Digits?: string) => (amount ? `zapłacono ${amount} z konta bankowego ${last4Digits}` : `zapłacono z konta bankowego ${last4Digits}`),
        automaticallyPaidWithBusinessBankAccount: (amount?: string, last4Digits?: string) =>
            `zapłacono ${amount ? `${amount} ` : ''} z konta bankowego ${last4Digits} przez <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">zasady przestrzeni roboczej</a>`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}: {paymentMessage: string; expectedDateMessage: string}) => `${paymentMessage}. ${expectedDateMessage}`,
        invoicePersonalBank: (lastFour: string) => `Konto osobiste • ${lastFour}`,
        invoiceBusinessBank: (lastFour: string) => `Konto firmowe • ${lastFour}`,
        nextStep: 'Następne kroki',
        finished: 'Zakończono',
        flip: 'Odwróć',
        sendInvoice: (amount: string) => `Wyślij fakturę na ${amount}`,
        expenseAmount: (formattedAmount: string, comment?: string) => `${formattedAmount}${comment ? `za ${comment}` : ''}`,
        submitted: (memo?: string) => `przesłano${memo ? `, wpisując ${memo}` : ''}`,
        markedAsDone: (memo) => `oznaczono jako zakończone${memo ? `, z adnotacją: ${memo}` : ''}`,
        automaticallySubmitted: `przesłano przez <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">opóźnianie wysyłania</a>`,
        queuedToSubmitViaDEW: 'w kolejce do przesłania przez niestandardowy proces zatwierdzania',
        queuedToApproveViaDEW: 'oczekuje na zatwierdzenie w niestandardowym procesie akceptacji',
        trackedAmount: (formattedAmount: string, comment?: string) => `śledzenie ${formattedAmount}${comment ? `za ${comment}` : ''}`,
        splitAmount: (amount: string) => `podziel ${amount}`,
        didSplitAmount: (formattedAmount: string, comment?: string) => `podziel ${formattedAmount}${comment ? `za ${comment}` : ''}`,
        yourSplit: (amount: string) => `Twój podział ${amount}`,
        payerOwesAmount: (amount: number | string, payer: string, comment?: string) => `${payer} jest winien ${amount}${comment ? `za ${comment}` : ''}`,
        payerOwes: (payer: string) => `${payer} jest winien:`,
        payerPaidAmount: (amount: number | string, payer?: string) => `${payer ? `${payer} ` : ''}zapłacił(a) ${amount}`,
        payerPaid: (payer: string) => `${payer} zapłacił(a):`,
        payerSpentAmount: (amount: number | string, payer?: string) => `${payer} wydał(-a) ${amount}`,
        payerSpent: (payer: string) => `${payer} wydał:`,
        managerApproved: (manager: string) => `${manager} zatwierdził(a):`,
        managerApprovedAmount: (manager: string, amount: number | string) => `${manager} zatwierdził(a) ${amount}`,
        payerSettled: (amount: number | string) => `zapłacono ${amount}`,
        automaticallyApproved: `zatwierdzone przez <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">reguły przestrzeni roboczej</a>`,
        approvedAmount: (amount: number | string) => `zatwierdzono ${amount}`,
        approvedMessage: `zatwierdzono`,
        unapproved: `niezatwierdzone`,
        automaticallyForwarded: `zatwierdzone przez <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">reguły przestrzeni roboczej</a>`,
        forwarded: (memo?: string) => `zatwierdzono${memo ? `, wpisując ${memo}` : ''}`,
        rejectedThisReport: 'odrzucono',
        waitingOnBankAccount: (submitterDisplayName: string) => `rozpoczął(-ęła) płatność, ale czeka, aż ${submitterDisplayName} doda osobiste konto bankowe.`,
        waitingOnVendorBankAccount: (vendorDisplayName?: string) =>
            vendorDisplayName ? `rozpoczął(-ęła) płatność, ale czeka, aż ${vendorDisplayName} doda konto bankowe.` : 'rozpoczął(-ęła) płatność, ale czeka, aż dostawca doda konto bankowe.',
        adminCanceledRequest: 'anulowano płatność',
        canceledRequest: (amount: string, submitterDisplayName: string) =>
            `anulowano płatność ${amount}, ponieważ ${submitterDisplayName} nie aktywował(-a) swojego portfela Expensify w ciągu 30 dni`,
        settledAfterAddedBankAccount: (submitterDisplayName: string, amount: string) => `${submitterDisplayName} dodał konto bankowe. Płatność w wysokości ${amount} została wykonana.`,
        paidElsewhere: (payer?: string, comment?: string) => `${payer ? `${payer} ` : ''}oznaczone jako opłacone${comment ? `, mówiąc „${comment}”` : ''}`,
        paidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}zapłacono z portfela`,
        automaticallyPaidWithExpensify: (payer?: string) =>
            `${payer ? `${payer} ` : ''}zapłacono przez Expensify za pomocą <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">reguł przestrzeni roboczej</a>`,
        reimbursedThisReport: 'zwrócił(-a) koszty z tego raportu',
        paidThisBill: 'zapłacił(a) ten rachunek',
        reimbursedOnBehalfOf: (actor: string) => `w imieniu ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `z konta bankowego kończącego się na ${debitBankAccount}`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `zapłacono ${amount} z konta ${debitBankAccount} na konto ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) => `${submitter} dodał konto bankowe, zdejmując raport z wstrzymania. Zwrot został zainicjowany`,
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
                ? `. Pieniądze są w drodze na twoje ${creditBankAccount ? `konto bankowe kończące się na ${creditBankAccount}` : 'konto'}. Zwrot kosztów powinien zostać zrealizowany do ${expectedDate}.`
                : `. Przelew jest w drodze na konto bankowe ${submitterLogin}${creditBankAccount ? ` kończące się na ${creditBankAccount}` : ''}. Zwrot kosztów powinien zostać zrealizowany do ${expectedDate}.`,
        reimbursedWithCheck: ' czekiem.',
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
            const paymentMethod = isCard ? 'karta' : 'konto bankowe';
            return isCurrentUser
                ? `. Pieniądze są w drodze na twoje ${creditBankAccount ? `konto bankowe kończące się na ${creditBankAccount}` : 'konto'} (zapłacono przez ${paymentMethod}). To zazwyczaj zajmuje 4–5 dni roboczych.`
                : `. Pieniądze są w drodze na konto bankowe ${submitterLogin}${creditBankAccount ? ` kończące się na ${creditBankAccount}` : ''} (zapłacono przez ${paymentMethod}). To zazwyczaj zajmuje 4–5 dni roboczych.`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            ` z wpłatą bezpośrednią (ACH)${creditBankAccount ? ` na konto bankowe kończące się na ${creditBankAccount}.` : '. '}${expectedDate ? `Zwrot kosztów powinien zostać zrealizowany do ${expectedDate}.` : 'To zazwyczaj zajmuje 4–5 dni roboczych.'}`,
        noReimbursableExpenses: 'Ten raport ma nieprawidłową kwotę',
        pendingConversionMessage: 'Suma zaktualizuje się, gdy wrócisz do trybu online',
        changedTheExpense: 'zmienił(a) wydatek',
        addedReceipt: 'dodał(a) paragon',
        removedReceipt: 'usunął(-ęła) paragon',
        setTheRequest: (valueName: string, newValueToDisplay: string) => `${valueName} na ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, newAmountToDisplay: string) =>
            `ustawiono ${translatedChangedField} na ${newMerchant}, co ustawiło kwotę na ${newAmountToDisplay}`,
        removedTheRequest: (valueName: string, oldValueToDisplay: string) => `${valueName} (wcześniej ${oldValueToDisplay})`,
        updatedTheRequest: (valueName: string, newValueToDisplay: string, oldValueToDisplay: string) => `${valueName} na ${newValueToDisplay} (wcześniej ${oldValueToDisplay})`,
        updatedTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, oldMerchant: string, newAmountToDisplay: string, oldAmountToDisplay: string) =>
            `zmienił(a) ${translatedChangedField} na ${newMerchant} (wcześniej ${oldMerchant}), co zaktualizowało kwotę na ${newAmountToDisplay} (wcześniej ${oldAmountToDisplay})`,
        basedOnAI: 'na podstawie dotychczasowej aktywności',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) => (rulesLink ? `na podstawie <a href="${rulesLink}">zasad przestrzeni roboczej</a>` : 'na podstawie reguły przestrzeni roboczej'),
        threadExpenseReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} ${comment ? `dla ${comment}` : 'wydatek'}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `Raport faktury nr ${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount: string, comment?: string) => `Wysłano ${formattedAmount}${comment ? `za ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName?: string, workspaceName?: string) => `przeniesiono wydatek z przestrzeni osobistej do ${workspaceName ?? `czat z ${reportName}`}`,
        movedToPersonalSpace: 'przeniesiono wydatek do przestrzeni prywatnej',
        error: {
            invalidCategoryLength: 'Nazwa kategorii przekracza 255 znaków. Skróć ją lub wybierz inną kategorię.',
            invalidTagLength: 'Nazwa taga przekracza 255 znaków. Skróć ją lub wybierz inny tag.',
            invalidAmount: 'Wprowadź poprawną kwotę przed kontynuowaniem',
            invalidDistance: 'Wprowadź prawidłowy dystans przed kontynuowaniem',
            invalidReadings: 'Wprowadź zarówno odczyt początkowy, jak i końcowy przed kontynuowaniem',
            negativeDistanceNotAllowed: 'Końcowy odczyt musi być większy niż początkowy odczyt',
            distanceAmountTooLarge: 'Łączna kwota jest zbyt wysoka. Zmniejsz dystans lub obniż stawkę.',
            distanceAmountTooLargeReduceDistance: 'Łączna kwota jest zbyt wysoka. Zmniejsz dystans.',
            distanceAmountTooLargeReduceRate: 'Łączna kwota jest zbyt wysoka. Obniż stawkę.',
            odometerReadingTooLarge: (formattedMax: string) => `Odczyty licznika nie mogą przekraczać ${formattedMax}.`,
            invalidIntegerAmount: 'Przed kontynuowaniem wprowadź kwotę w pełnych dolarach',
            invalidTaxAmount: (amount: string) => `Maksymalna kwota podatku to ${amount}`,
            invalidSplit: 'Suma podziałów musi być równa całkowitej kwocie',
            invalidSplitParticipants: 'Wprowadź kwotę większą od zera dla co najmniej dwóch uczestników',
            invalidSplitYourself: 'Wprowadź niezerową kwotę dla swojego podziału',
            noParticipantSelected: 'Wybierz uczestnika',
            other: 'Nieoczekiwany błąd. Spróbuj ponownie później.',
            payFailedExpenseDeleted: 'Płatność nie powiodła się, ponieważ raport wydatków został usunięty.',
            genericCreateFailureMessage: 'Niespodziewany błąd podczas przesyłania tego wydatku. Spróbuj ponownie później.',
            genericCreateInvoiceFailureMessage: 'Nieoczekiwany błąd podczas wysyłania tej faktury. Spróbuj ponownie później.',
            genericHoldExpenseFailureMessage: 'Nieoczekiwany błąd podczas wstrzymywania tego wydatku. Spróbuj ponownie później.',
            genericMergeDuplicatesFailureMessage: 'Nieoczekiwany błąd podczas łączenia tych wydatków. Spróbuj ponownie później.',
            genericUnholdExpenseFailureMessage: 'Nieoczekiwany błąd podczas zdejmowania tego wydatku z wstrzymania. Spróbuj ponownie później.',
            receiptDeleteFailureError: 'Nieoczekiwany błąd podczas usuwania tego paragonu. Spróbuj ponownie później.',
            receiptFailureMessage: '<rbr>Wystąpił błąd podczas przesyłania paragonu. Prosimy <a href="download">zapisać paragon</a> i <a href="retry">spróbować ponownie</a> później.</rbr>',
            receiptFailureMessageShort: 'Wystąpił błąd podczas przesyłania paragonu.',
            receiptUploadFailedMessage: 'Przesyłanie pliku nie powiodło się. Spróbuj ponownie lub zapisz na później.',
            saveReceipt: 'Zapisz paragon',
            genericDeleteFailureMessage: 'Nieoczekiwany błąd podczas usuwania tego wydatku. Spróbuj ponownie później.',
            genericEditFailureMessage: 'Nieoczekiwany błąd podczas edycji tego wydatku. Spróbuj ponownie później.',
            descriptionTooLong: 'Ten opis jest zbyt długi. Skróć go lub usuń część formatowania.',
            genericSplitFailureMessage: 'Nieoczekiwany błąd podczas dzielenia tego wydatku. Spróbuj ponownie później.',
            genericSmartscanFailureMessage: 'W transakcji brakuje pól',
            duplicateWaypointsErrorMessage: 'Usuń zduplikowane punkty trasy',
            atLeastTwoDifferentWaypoints: 'Wprowadź co najmniej dwa różne adresy',
            splitExpenseMultipleParticipantsErrorMessage: 'Wydatek nie może być podzielony między przestrzeń roboczą a innych członków. Zaktualizuj swój wybór.',
            invalidMerchant: 'Wprowadź prawidłowego sprzedawcę',
            atLeastOneAttendee: 'Co najmniej jeden uczestnik musi zostać wybrany',
            invalidQuantity: 'Wprowadź prawidłową ilość',
            quantityGreaterThanZero: 'Ilość musi być większa niż zero',
            invalidSubrateLength: 'Musi istnieć co najmniej jedna podstawowa stawka',
            invalidRate: 'Stawka nie jest dostępna dla tego przestrzeni roboczej. Wybierz proszę jedną z dostępnych stawek w tej przestrzeni roboczej.',
            endDateBeforeStartDate: 'Data zakończenia nie może być wcześniejsza niż data rozpoczęcia',
            endDateSameAsStartDate: 'Data zakończenia nie może być taka sama jak data rozpoczęcia',
            manySplitsProvided: `Maksymalna dozwolona liczba podziałów to ${CONST.IOU.SPLITS_LIMIT}.`,
            dateRangeExceedsMaxDays: `Zakres dat nie może przekraczać ${CONST.IOU.SPLITS_LIMIT} dni.`,
            unableToSubmitReport: 'Nie można wysłać raportu',
            unableToMarkAsDone: 'Nie można oznaczyć jako wykonane',
            allTransactionsPendingDescription: 'Nie możesz przesłać tego raportu, ponieważ wszystkie transakcje są w toku. Zaksięgowanie ich może zająć kilka dni.',
            allTransactionsPendingMarkAsDoneDescription: 'Nie możesz oznaczyć tego raportu jako wykonanego, ponieważ wszystkie transakcje są w toku. Zaksięgowanie ich może zająć kilka dni.',
            allExpensesOnHoldDescription: 'Nie możesz przesłać tego raportu, ponieważ wszystkie wydatki są wstrzymane. Usuń wstrzymanie, aby przesłać.',
            allExpensesOnHoldMarkAsDoneDescription: 'Nie możesz oznaczyć tego raportu jako wykonanego, ponieważ wszystkie wydatki są wstrzymane. Usuń wstrzymanie, aby kontynuować.',
            heldCorporateCardExpensesDescription:
                'Nie możesz przesłać tego raportu, ponieważ jego wstrzymanych wydatków z kart firmowych nie można przenieść z tego wyciągu z karty. Usuń wstrzymanie, aby przesłać.',
            heldCorporateCardExpensesMarkAsDoneDescription:
                'Nie możesz oznaczyć tego raportu jako wykonanego, ponieważ jego wstrzymanych wydatków z kart firmowych nie można przenieść z tego wyciągu z karty. Usuń wstrzymanie, aby kontynuować.',
            reportsNotSubmittedTitle: 'Wyślij raporty',
            reportsNotMarkedAsDoneTitle: 'Oznacz raporty jako gotowe',
            reportsNotSubmittedDescription: 'Nie udało się wysłać tych raportów. Sprawdź, czy wydatki nie są wstrzymane ani oczekujące, a potem spróbuj ponownie.',
            reportsNotMarkedAsDoneDescription: 'Nie udało się oznaczyć tych raportów jako zakończone. Sprawdź, czy wydatki nie są wstrzymane ani oczekujące, a następnie spróbuj ponownie.',
            stitchOdometerImagesFailed: 'Nie udało się połączyć zdjęć licznika kilometrów. Spróbuj ponownie później.',
            failedToSaveOdometerDraft: 'Nie udało się zapisać Twojego szkicu licznika przebiegu. Spróbuj ponownie.',
            receiptUploadFailedSaveOnlyMessage: 'Przesyłanie nie powiodło się. Zapisz paragon, żeby go zachować.',
        },
        dismissReceiptError: 'Odrzuć błąd',
        dismissReceiptErrorConfirmation: 'Uwaga! Zamknięcie tego błędu spowoduje całkowite usunięcie przesłanego paragonu. Czy na pewno chcesz kontynuować?',
        waitingOnEnabledWallet: (submitterDisplayName: string) => `rozpoczął rozliczanie. Płatność jest wstrzymana, dopóki ${submitterDisplayName} nie włączy swojego portfela.`,
        enableWallet: 'Włącz portfel',
        hold: 'Wstrzymaj',
        sendToSomeone: 'Wyślij do kogoś',
        submitToEmployer: 'Prześlij do mojego pracodawcy',
        unhold: 'Usuń blokadę',
        holdExpense: () => ({
            one: 'Wstrzymaj wydatek',
            other: 'Wstrzymaj wydatki',
        }),
        unholdExpense: 'Zdejmij blokadę z wydatku',
        heldExpense: 'wstrzymał ten wydatek',
        unheldExpense: 'zdjął wstrzymanie z tego wydatku',
        moveUnreportedExpense: 'Przenieś nierozliczony wydatek',
        addExistingExpense: 'Dodaj istniejący wydatek',
        selectExistingExpense: 'Wybierz co najmniej jeden wydatek, aby dodać go do raportu.',
        emptyStateExistingExpenseTitle: 'Brak istniejących wydatków',
        emptyStateExistingExpenseSubtitle: 'Wygląda na to, że nie masz żadnych istniejących wydatków. Spróbuj utworzyć jeden poniżej.',
        addExistingExpenseConfirm: 'Dodaj do raportu',
        newReport: 'Nowy raport',
        explainHold: () => ({
            one: 'Wyjaśnij, dlaczego wstrzymujesz ten wydatek.',
            other: 'Wyjaśnij, dlaczego wstrzymujesz te wydatki.',
        }),
        explainHoldApprover: () => ({
            one: 'Wyjaśnij, czego potrzebujesz przed zatwierdzeniem tego wydatku.',
            other: 'Wyjaśnij, czego potrzebujesz przed zatwierdzeniem tych wydatków.',
        }),
        retracted: 'wycofano',
        retract: 'Wycofaj',
        reopened: 'ponownie otwarto',
        reopenReport: 'Otwórz ponownie raport',
        reopenExportedReportConfirmation: ({connectionName}: {connectionName: string}) =>
            `Ten raport został już wyeksportowany do ${connectionName}. Zmiana może spowodować rozbieżności w danych. Czy na pewno chcesz ponownie otworzyć ten raport?`,
        reason: 'Powód',
        holdReasonRequired: 'Przy wstrzymaniu wymagane jest podanie powodu.',
        expenseWasPutOnHold: 'Wydatek został wstrzymany',
        expenseOnHold: 'Ten wydatek został wstrzymany. Sprawdź komentarze, aby poznać kolejne kroki.',
        expensesOnHold: 'Wszystkie wydatki zostały wstrzymane. Sprawdź komentarze, aby poznać kolejne kroki.',
        expenseDuplicate: 'Ten wydatek ma szczegóły podobne do innego. Sprawdź duplikaty, aby kontynuować.',
        someDuplicatesArePaid: 'Niektóre z tych duplikatów zostały już zatwierdzone lub opłacone.',
        someDuplicatesAreUnavailable: 'Nie udało się wczytać niektórych z tych duplikatów, więc możesz tylko zachować wszystkie.',
        cardDuplicatesCannotBeMerged: 'Wydatków kartowych nie można łączyć ze sobą, więc możesz tylko zachować wszystkie.',
        keepCardDuplicate: 'Wydatków kartowych nie można usunąć, więc zachowaj wydatek kartowy.',
        reviewDuplicates: 'Przejrzyj duplikaty',
        keepAll: 'Zachowaj wszystko',
        keepSelected: 'Zachowaj wybrane',
        noDuplicatesTitle: 'Wszystko gotowe!',
        noDuplicatesDescription: 'Nie ma tutaj zduplikowanych transakcji do sprawdzenia.',
        confirmApprove: 'Potwierdź kwotę zatwierdzenia',
        confirmApprovalWithHeldAmount: 'Raport zawiera wstrzymane wydatki. Zatwierdzić tylko zgodne wydatki, czy zatwierdzić cały raport?',
        confirmApprovalAllHoldAmount: 'Wszystkie wydatki są wstrzymane. Zatwierdzić mimo to?',
        confirmPay: 'Potwierdź kwotę płatności',
        wisePaymentSummary: {
            confirmPayment: 'Potwierdź płatność',
            employeeWillReceive: 'Pracownik otrzyma',
            companyWillPay: 'Firma zapłaci',
            totalFees: 'Łączne opłaty',
            fxRate: 'Kurs wymiany',
            paymentDetails: 'Szczegóły płatności',
            employeeReceived: 'Pracownik otrzymał',
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>Odbiorca może otrzymać mniej z powodu opłat pobieranych przez jego bank i zagranicznych podatków. Klikając ${buttonText}, akceptuję <a href="${CONST.WISE.TERMS_URL}">Warunki korzystania</a> i <a href="${CONST.WISE.PRIVACY_URL}">Politykę prywatności</a> Wise.</muted-text-micro>`,
            payAll: 'Zapłać wszystko',
            fxRateExpiredTitle: 'Kurs wymiany wygasł',
            fxRatesExpiredTitle: 'Kursy wymiany wygasły',
            fxRateExpiredPrompt: 'Sprawdź najnowszy kurs przed zapłatą.',
            fxRatesExpiredPrompt: 'Sprawdź najnowsze kursy przed zapłatą.',
            getLatestRate: 'Pobierz najnowszy kurs',
            getLatestRates: 'Pobierz najnowsze kursy',
            reportCount: ({count}: {count: number}) => ({
                one: '1 raport',
                few: `${count} raporty`,
                many: `${count} raportów`,
                other: `${count} raportu`,
            }),
            amountAboveWiseMaximum: ({limit}: {limit: string}) => `Najwięcej, ile możesz zapłacić przez Wise, to ${limit}. Zapłać w inny sposób i oznacz raport jako opłacony.`,
            amountBelowWiseMinimum: ({limit}: {limit: string}) => `Minimalna kwota płatności przez Wise to ${limit}. Zapłać w inny sposób i oznacz raport jako opłacony.`,
            amountTooSmallForWise: 'Ta kwota jest za mała, żeby zapłacić przez Wise. Zapłać w inny sposób i oznacz raport jako opłacony.',
            paymentUnavailable: ({currency}: {currency: string}) =>
                `Nie udało się skonfigurować tej płatności. Nasz partner płatniczy nie może w tej chwili wysłać pieniędzy na konto bankowe w ${currency}; otrzymaliśmy już powiadomienie. Aby zapłacić teraz, użyj innej metody płatności i oznacz raport jako opłacony.`,
            downloadReceipt: 'Pobierz paragon',
            paymentServicesProvidedByWise: 'Usługi płatnicze świadczone przez Wise',
            companyPaid: 'Opłacone przez firmę',
            vet: 'VET (efektywny kurs)',
            floatingRateNote: ({currency}: {currency: string}) => `Kurs wymiany ${currency} nie jest gwarantowany, więc kwota, którą otrzyma pracownik, jest jedynie szacunkowa.`,
            amountAboveRecipientMaximum: ({limit}: {limit: string}) => `Maksymalna kwota, jaką możesz wysłać do tego odbiorcy, to ${limit}.`,
            amountAboveReportLimit: ({limit}: {limit: string}) => `Limit zwrotu dla pojedynczego raportu wynosi ${limit}. Podziel raport na mniejsze raporty, żeby go opłacić.`,
        },
        confirmPayAmount: 'Zapłać to, co nie jest wstrzymane, lub zapłać cały raport.',
        confirmPayAllHoldAmount: () => ({
            one: 'Ten wydatek jest wstrzymany. Czy mimo to chcesz zapłacić?',
            other: 'Te wydatki są wstrzymane. Czy mimo to chcesz zapłacić?',
        }),
        payOnly: 'Zapłać tylko',
        approveOnly: 'Tylko zaakceptuj',
        holdEducationalTitle: 'Czy powinieneś wstrzymać ten wydatek?',
        whatIsHoldExplain: 'Wstrzymanie działa jak naciśnięcie „pauzy” na wydatku, dopóki nie będziesz gotowy, aby go przesłać.',
        whatIsHoldExplainDM: "Wstrzymanie dziala jak nacisniecie 'pauzy' na wydatku, dopoki nie bedziesz gotowy(-a), aby go wyslac.",
        holdIsLeftBehind: 'Wstrzymane wydatki pozostają nieprzetworzone, nawet jeśli prześlesz cały raport.',
        holdIsLeftBehindDM: 'Wstrzymane wydatki nie zostana wyslane, dopoki nie zdejmiesz wstrzymania.',
        unholdWhenReady: 'Zdejmij wstrzymanie z wydatków, gdy będziesz gotowy(-a) je przesłać.',
        unholdWhenReadyDM: 'Zdejmij wstrzymanie z wydatkow, gdy bedziesz gotowy(-a) je wyslac.',
        changePolicyEducational: {
            title: 'Przeniesiono ten raport!',
            description: 'Sprawdź dokładnie te elementy, które zwykle się zmieniają podczas przenoszenia raportów do nowej przestrzeni roboczej.',
            reCategorize: '<strong>Przeklasyfikuj wszystkie wydatki</strong>, aby były zgodne z zasadami przestrzeni roboczej.',
            workflows: 'Ten raport może teraz podlegać innemu <strong>procesowi zatwierdzania.</strong>',
        },
        changeWorkspace: 'Zmień przestrzeń roboczą',
        set: 'ustaw',
        changed: 'zmieniono',
        removed: 'usunięto',
        transactionPending: 'Transakcja w toku.',
        transactionPendingDescription: 'Transakcja w toku. Zaksięgowanie może potrwać kilka dni.',
        chooseARate: 'Wybierz stawkę zwrotu kosztów za milę lub kilometr dla przestrzeni roboczej',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} do ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `Ważne od ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `Ważne do ${endDate}`,
        unapprove: 'Cofnij zatwierdzenie',
        unapproveReport: 'Cofnij zatwierdzenie raportu',
        headsUp: 'Uwaga!',
        unapproveWithIntegrationWarning: (accountingIntegration: string) =>
            `Ten raport został już wyeksportowany do ${accountingIntegration}. Zmiana może prowadzić do rozbieżności w danych. Czy na pewno chcesz cofnąć zatwierdzenie tego raportu?`,
        reimbursable: 'podlegające zwrotowi',
        nonReimbursable: 'bez zwrotu kosztów',
        bookingPending: 'Ta rezerwacja jest w toku',
        bookingPendingDescription: 'Ta rezerwacja jest oczekująca, ponieważ nie została jeszcze opłacona.',
        bookingArchived: 'Ta rezerwacja jest zarchiwizowana',
        bookingArchivedDescription: 'Ta rezerwacja została zarchiwizowana, ponieważ data podróży już minęła. W razie potrzeby dodaj wydatek na ostateczną kwotę.',
        attendees: 'Uczestnicy',
        totalPerAttendee: 'Na uczestnika',
        whoIsYourAccountant: 'Kim jest twój księgowy?',
        paymentComplete: 'Płatność zakończona',
        time: 'Czas',
        startDate: 'Data początkowa',
        endDate: 'Data zakończenia',
        startTime: 'Czas rozpoczęcia',
        endTime: 'Czas zakończenia',
        deleteSubrate: 'Usuń stawkę podrzędną',
        deleteSubrateConfirmation: 'Czy na pewno chcesz usunąć tę stawkę podrzędną?',
        quantity: 'Ilość',
        subrateSelection: 'Wybierz podstawkę i wprowadź ilość.',
        qty: 'Ilość',
        firstDayText: () => ({
            one: `Pierwszy dzień: 1 godzina`,
            other: (count: number) => `Pierwszy dzień: ${count.toFixed(2)} godziny`,
        }),
        lastDayText: () => ({
            one: `Ostatni dzień: 1 godzina`,
            other: (count: number) => `Ostatni dzień: ${count.toFixed(2)} godziny`,
        }),
        tripLengthText: () => ({
            one: `Podróż: 1 pełny dzień`,
            other: (count: number) => `Podróż: ${count} pełne dni`,
        }),
        dates: 'Daty',
        rates: 'Stawki',
        submitsTo: (name: string) => `Przesyła do ${name}`,
        reject: {
            educationalTitle: 'Zatrzymać czy odrzucić?',
            educationalText: 'Jeśli nie jesteś gotowy, aby zatwierdzić lub opłacić wydatek, możesz go wstrzymać lub odrzucić.',
            holdExpenseTitle: 'Wstrzymaj wydatek, aby poprosić o więcej szczegółów przed jego zatwierdzeniem lub wypłatą.',
            approveExpenseTitle: 'Zatwierdzaj inne wydatki, podczas gdy wstrzymane wydatki pozostają przypisane do Ciebie.',
            heldExpenseLeftBehindTitle: 'Wstrzymane wydatki są pomijane, gdy zatwierdzasz cały raport.',
            rejectExpenseTitle: 'Odrzuć wydatek, którego nie zamierzasz zatwierdzić ani opłacić.',
            reasonPageTitle: 'Odrzuć wydatek',
            reasonPageDescription: 'Wyjaśnij, dlaczego nie zatwierdzisz tego wydatku.',
            rejectReason: 'Powód odrzucenia',
            markAsResolved: 'Oznacz jako rozwiązane',
            rejectedStatus: 'Ten wydatek został odrzucony. Czekamy, aż naprawisz problemy i oznaczysz go jako rozwiązany, aby umożliwić przesłanie.',
            reportActions: {
                rejectedExpense: 'odrzucił ten wydatek',
                markedAsResolved: 'oznaczono powód odrzucenia jako rozwiązany',
            },
        },
        rejectReport: {
            title: () => ({
                one: 'Odrzuć raport',
                other: 'Odrzuć raporty',
            }),
            description: () => ({
                one: 'Wyjaśnij, dlaczego nie zatwierdzisz tego raportu:',
                other: 'Wyjaśnij, dlaczego nie zatwierdzisz tych raportów:',
            }),
            rejectReason: 'Powód odrzucenia',
            selectTarget: 'Wybierz członka, do którego chcesz odesłać ten raport do ponownego przejrzenia:',
            lastApprover: 'Ostatni akceptujący',
            submitter: 'Zgłaszający',
            rejectedReportMessage: 'Ten raport został odrzucony.',
            rejectedNextStep: 'Ten raport został odrzucony. Czekamy, aż naprawisz problemy i wyślesz go ponownie ręcznie.',
            selectMemberError: 'Wybierz członka, do którego chcesz odesłać ten raport do odrzucenia.',
            couldNotReject: 'Nie udało się odrzucić raportu. Spróbuj ponownie.',
            couldNotRejectExpense: 'Nie można było odrzucić tego wydatku, ponieważ mógł już zostać przeniesiony lub odrzucony.',
        },
        moveExpenses: 'Przenieś do raportu',
        autoReport: 'Raport automatyczny',
        autoReportDescription: 'Dodaj do szkiców raportów w imieniu pracownika',
        moveExpensesMaxTransactionsError: `Raporty są ograniczone do ${CONST.REPORT.MAX_TRANSACTIONS} wydatków. Przenieś część z nich do innego raportu.`,
        moveExpensesError: 'Nie możesz przenosić diet do raportów w innych przestrzeniach roboczych, ponieważ stawki diet mogą się różnić między przestrzeniami roboczymi.',
        submitReportTo: {
            sendExpense: 'Wyślij do kogokolwiek',
            sendExpenseSubtitle: 'Zaproś dowolną osobę do Expensify, używając jej adresu e-mail lub numeru telefonu.',
            selectRecipientError: 'Wybierz lub wprowadź odbiorcę, aby kontynuować.',
        },
        changeApprover: {
            title: 'Zmień osobę zatwierdzającą',
            header: (workflowSettingLink: string) =>
                `Wybierz opcję, aby zmienić osobę zatwierdzającą ten raport. (Zaktualizuj swoje <a href="${workflowSettingLink}">ustawienia przestrzeni roboczej</a>, aby zmienić to na stałe dla wszystkich raportów).`,
            changedApproverMessage: (managerID: number) => `zmienił(a) akceptującego na <mention-user accountID="${managerID}"/>`,
            changedFinalApproverMessage: (managerID: number) => `zmienił(a) ostatecznego akceptującego na <mention-user accountID="${managerID}"/>`,
            reassignedApproverMessage: (managerID: number) => `ponownie przypisał(a) akceptującego do <mention-user accountID="${managerID}"/> w wyniku aktualizacji przepływu pracy`,
            reassignedApprovalMessage: (newApproverID: number, previousApproverID?: number) =>
                previousApproverID
                    ? `zmienił(a) akceptującego na <mention-user accountID="${newApproverID}"/>, pominął(-ęła) <mention-user accountID="${previousApproverID}"/>`
                    : `zmienił(a) akceptującego na <mention-user accountID="${newApproverID}"/>`,
            actions: {
                addApprover: 'Dodaj zatwierdzającego',
                addApproverSubtitle: 'Dodaj dodatkową osobę zatwierdzającą do istniejącego przepływu zatwierdzania.',
                bypassApprovers: 'Pomiń zatwierdzających',
                bypassApproversSubtitle: 'Przypisz siebie jako ostatecznego akceptującego i pomiń wszystkich pozostałych akceptujących.',
                reassignApprover: 'Zmień zatwierdzającego',
                reassignApproverSubtitle: 'Pomiń obecną osobę zatwierdzającą i przypisz nową.',
                reassignApproverPageHeader: 'Wybierz zastępczą osobę zatwierdzającą, a następnie kontynuuj pozostały przepływ zatwierdzania.',
            },
            addApprover: {
                subtitle: 'Wybierz dodatkowego akceptującego ten raport, zanim przekażemy go dalej w procesie akceptacji.',
                bulkSubtitle: 'Wybierz dodatkowego akceptującego dla tych raportów, zanim przekażemy je dalej w pozostałej części procesu zatwierdzania.',
            },
            bulkSubtitle: 'Wybierz opcję, aby zmienić akceptującego dla tych raportów.',
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `Ten raport został wysłany do <mention-user>@${originalManager}</mention-user> zamiast do ciebie (twojego Zastępcy na czas urlopu), ponieważ nie jesteś członkiem polityki tego raportu`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `Ten raport został wysłany do ciebie zamiast do twojego zastępcy urlopowego <mention-user>@${delegate}</mention-user>, ponieważ nie jest on członkiem polityki tego raportu`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `Ten raport został wysłany do <mention-user>@${originalManager}</mention-user>, a nie do Zastępcy na czas urlopu <mention-user>@${delegate}</mention-user>, ponieważ nie jest on członkiem polityki tego raportu`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) =>
                `Ten raport został wysłany do <mention-user>@${originalManager}</mention-user> do zatwierdzenia, ponieważ nie możesz zatwierdzać własnych raportów`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `Ten raport został wysłany do ciebie do zatwierdzenia, ponieważ twój Zastępca na czas urlopu, <mention-user>@${delegate}</mention-user>, nie może zatwierdzać swoich własnych raportów`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `Ten raport został wysłany do <mention-user>@${originalManager}</mention-user> do zatwierdzenia, ponieważ ich Zastępca na czas urlopu, <mention-user>@${delegate}</mention-user>, nie może zatwierdzać własnych raportów`,
        },
        chooseWorkspace: 'Wybierz przestrzeń roboczą',
        routedDueToDEW: (to: string, reason?: string) => `raport przekazany do ${to}${reason ? ` bo ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `1 godzina @ ${rate} / godzinę`,
                few: `${count} godziny @ ${rate} / godzinę`,
                many: `${count} godzin @ ${rate} / godzinę`,
                other: `${count} godziny @ ${rate} / godzinę`,
            }),
            hrs: 'godz.',
            hours: 'Godziny',
            ratePreview: (rate: string) => `${rate} / godzinę`,
            amountTooLargeError: 'Łączna kwota jest zbyt wysoka. Zmniejsz liczbę godzin lub obniż stawkę.',
        },
        correctRateError: 'Napraw błąd stawki i spróbuj ponownie.',
        AskToExplain: `. <a href="${CONST.CONCIERGE_EXPLAIN_LINK_PATH}">Wyjaśnij<sparkles-icon/></a>`,
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge dopasował ten wydatek do <strong>${vendorName}</strong>`,
        duplicateNonDefaultWorkspacePerDiemError:
            'Nie możesz duplikować wydatków z tytułu diet między przestrzeniami roboczymi, ponieważ stawki mogą się różnić między poszczególnymi przestrzeniami.',
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? 'oznaczył(a) wydatek jako „podlegający zwrotowi”' : 'oznaczył(a) wydatek jako „niepodlegający zwrotowi kosztów”'),
            billable: (value: boolean) => (value ? 'oznaczył(-a) wydatek jako „fakturowany”' : 'oznaczono wydatek jako „niefakturowalny”'),
            tax: (value: string, isFirst: boolean) => (isFirst ? `ustaw stawkę podatku na „${value}”` : `stawka podatku na „${value}”`),
            reportName: (value: string) => `przeniósł ten wydatek do raportu „${value}”`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `ustaw ${field} na „${value}”` : `${field} na „${value}”`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} przez <a href="${route}">zasady wydatków prywatnych</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} przez <a href="${route}">zasady workspace’u</a>`,
        },
        failedToAutoSubmitViaDEW: (reason: string) => `nie udało się przesłać raportu przez <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">opóźnianie wysyłki</a>. ${reason}`,
        failedToSubmitViaDEW: (reason: string) => `nie udało się wysłać raportu. ${reason}`,
        failedToAutoApproveViaDEW: (reason: string) =>
            `nie udało się zatwierdzić przez <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">zasady w przestrzeni roboczej</a>. ${reason}`,
        failedToApproveViaDEW: (reason: string) => `nie udało się zaakceptować. ${reason}`,
        cannotDuplicateDistanceExpense: 'Nie możesz duplikować wydatków za przejazdy między przestrzeniami roboczymi, ponieważ stawki mogą się różnić między poszczególnymi przestrzeniami.',
        taxDisabledAlert: {
            title: 'Podatek wyłączony',
            prompt: 'Włącz śledzenie podatku w przestrzeni roboczej, aby edytować szczegóły wydatku lub usunąć podatek z tego wydatku.',
            confirmText: 'Usuń podatek',
        },
        bulkDuplicateLimit: `Możesz jednocześnie zduplikować maksymalnie ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} wydatków. Wybierz mniej wydatków i spróbuj ponownie.`,
        deleted: 'Usunięto',
        deletePendingExpense: 'Usuń oczekujący wydatek',
        deleteConfirmationPendingBYOC: 'Na pewno chcesz usunąć ten wydatek? Jest w toku i możemy go ponownie zaimportować, jeśli zostanie zaksięgowany.',
        deleteConfirmationSomePendingBYOC: 'Na pewno chcesz usunąć te wydatki? Niektóre z nich są w toku i możemy je ponownie zaimportować, jeśli zostaną zaksięgowane.',
        categoryDisabledAlert: {
            title: 'Kategoria wyłączona',
            prompt: 'Włącz kategorie w przestrzeni roboczej, żeby edytować szczegóły wydatku lub usunąć kategorię z tego wydatku.',
            confirmText: 'Usuń kategorię',
        },
        tagDisabledAlert: {
            title: 'Tag wyłączony',
            prompt: 'Włącz tagi w przestrzeni roboczej, aby edytować szczegóły wydatku lub usunąć ten tag z tego wydatku.',
            confirmText: 'Usuń znacznik',
        },
        undeletedExpense: 'przywrócił ten wydatek',
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `stawki za przejechany dystans zaktualizowane dla nowej przestrzeni roboczej – ${policyName}`,
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} raport`,
                other: (count: number) => `raporty: ${formattedCount ?? count}`,
            };
        },
        payViaABA: 'Zapłać przez ABA',
        missingABADepositAccount: ({name}: {name: string}) => `${name} nie ma konta bankowego w AUD. Poproś, żeby je dodał/dodała i spróbuj ponownie.`,
        submittersMissingABADepositAccount: 'Jedna lub więcej osób przesyłających wydatki nie ma konta bankowego w AUD. Poproś je o dodanie takiego konta i spróbuj ponownie.',
        waitForABAFile: 'Poczekaj, aż wygenerujemy plik ABA.',
        successABAFile: 'Twój plik ABA został wygenerowany! Jeśli nie pobrał się automatycznie, użyj przycisku poniżej.',
        reportsWithNothingToPayViaABA: 'Jeden lub więcej raportów nie ma nic do wypłaty, więc nie zostały uwzględnione w pliku ABA.',
        reportsLeftOutOfABAFile: 'Jeden lub więcej raportów nie zostało uwzględnionych w pliku ABA. Spróbuj ponownie później.',
        editMultipleDescription: 'Zmiany zostaną ustawione dla wszystkich wydatków i nadpiszą wszystkie wcześniej ustawione wartości.',
        updatedExpenses: () => ({
            one: 'Zaktualizowano 1 wydatek',
            other: (count: number) => `Zaktualizowano ${count} wydatki`,
        }),
        payViaABADifferentWorkspaces: 'Możesz opłacać raporty tylko w ramach tego samego workspace.',
        nothingToPayViaABA: 'Wybrane raporty nie zawierają nic do zapłaty, więc plik ABA nie został utworzony.',
    },
    transactionMerge: {
        listPage: {
            header: 'Połącz wydatki',
            noEligibleExpenseFound: 'Nie znaleziono kwalifikujących się wydatków',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>Nie masz żadnych wydatków, które można połączyć z tym. <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">Dowiedz się więcej</a> o kwalifikujących się wydatkach.</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}: {reportName: string}) =>
                `Wybierz <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">kwalifikujący się wydatek</a>, aby scalić go z raportem <strong>${reportName}</strong>.`,
        },
        receiptPage: {
            header: 'Wybierz paragon',
            pageTitle: 'Wybierz paragon, który chcesz zachować:',
        },
        detailsPage: {
            header: 'Wybierz szczegóły',
            pageTitle: 'Wybierz szczegóły, które chcesz zachować:',
            noDifferences: 'Nie znaleziono różnic między transakcjami',
            pleaseSelectError: ({field}: {field: string}) => {
                const article = startsWithVowel(field) ? 'jeden' : 'a';
                return `Wybierz ${article} ${field}`;
            },
            pleaseSelectAttendees: 'Wybierz uczestników',
            selectAllDetailsError: 'Zaznacz wszystkie szczegóły przed kontynuowaniem.',
        },
        confirmationPage: {
            header: 'Potwierdź szczegóły',
            pageTitle: 'Potwierdź szczegóły, które zachowujesz. Szczegóły, których nie zachowasz, zostaną usunięte.',
            confirmButton: 'Połącz wydatki',
            sourceExpenseDeleted: 'Jeden z tych wydatków został usunięty, więc nie można ich połączyć.',
        },
    },
    share: {
        shareToExpensify: 'Udostępnij do Expensify',
        messageInputLabel: 'Wiadomość',
    },
    notificationPreferencesPage: {
        header: 'Preferencje powiadomień',
        label: 'Powiadamiaj mnie o nowych wiadomościach',
        notificationPreferences: {
            always: 'Natychmiast',
            daily: 'Codziennie',
            mute: 'Wycisz',
            hidden: 'Ukryte',
        },
    },
    loginField: {
        numberHasNotBeenValidated: 'Numer nie został zweryfikowany. Kliknij przycisk, aby ponownie wysłać link weryfikacyjny w wiadomości tekstowej.',
        emailHasNotBeenValidated: 'Adres e-mail nie został zweryfikowany. Kliknij przycisk, aby ponownie wysłać link weryfikacyjny w wiadomości tekstowej.',
    },
    avatarWithImagePicker: {
        uploadPhoto: 'Prześlij zdjęcie',
        removePhoto: 'Usuń zdjęcie',
        editImage: 'Edytuj zdjęcie',
        viewPhoto: 'Zobacz zdjęcie',
        imageUploadFailed: 'Nie udało się przesłać obrazu',
        deleteWorkspaceError: 'Przepraszamy, wystąpił nieoczekiwany problem podczas usuwania awatara Twojego przestrzeni roboczej',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `Wybrany obraz przekracza maksymalny rozmiar przesyłania ${maxUploadSizeInMB} MB.`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `Prześlij obraz o rozmiarze większym niż ${minHeightInPx}x${minWidthInPx} pikseli i mniejszym niż ${maxHeightInPx}x${maxWidthInPx} pikseli.`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `Zdjęcie profilowe musi być jednym z następujących typów: ${allowedExtensions.join(', ')}.`,
    },
    avatarPage: {
        title: 'Edytuj zdjęcie profilowe',
        upload: 'Prześlij',
        uploadPhoto: 'Prześlij zdjęcie',
        selectAvatar: 'Wybierz awatar',
        choosePresetAvatar: 'Lub wybierz własny awatar',
    },
    modal: {
        backdropLabel: 'Tło modalu',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Czekamy, aż <strong>ty</strong> dodasz wydatki.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Oczekiwanie, aż <strong>${actor}</strong> doda wydatki.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Oczekiwanie, aż administrator doda wydatki.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Czekamy, aż <strong>ty</strong> prześlesz wydatki.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Oczekuje na to, aż <strong>${actor}</strong> prześle wydatki.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Oczekiwanie, aż administrator prześle wydatki.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Czekamy, aż <strong>ty</strong> oznaczysz to jako zrobione.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Oczekiwanie, aż <strong>${actor}</strong> oznaczy to jako zrobione.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Oczekiwanie, aż administrator oznaczy to jako zakończone.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `Nie są wymagane dalsze działania!`,
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `Zmień obszar roboczy raportu, aby kontynuować dalsze działania.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) =>
                `Możesz tylko zatwierdzać w tym obszarze roboczym. Przenieś ten raport do innego, żeby go przesłać.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `Konto bankowe w ${requiredDepositCurrency}` : 'konto bankowe';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Czekamy, aż <strong>ty</strong> dodasz ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Oczekiwanie, aż <strong>${actor}</strong> doda ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Oczekiwanie na to, aż administrator doda ${account}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `${eta} dnia każdego miesiąca` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Czekamy, aż twoje wydatki zostaną automatycznie przesłane${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Oczekiwanie, aż wydatki użytkownika <strong>${actor}</strong> zostaną automatycznie przesłane${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Oczekiwanie na automatyczne przesłanie wydatków administratora${formattedETA}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Czekamy, aż <strong>ty</strong> naprawisz problemy.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Oczekiwanie, aż <strong>${actor}</strong> naprawi problemy.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Oczekiwanie na rozwiązanie problemów przez administratora.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Czekamy, aż <strong>ty</strong> zatwierdzisz rachunek.` : `Czekamy, aż <strong>ty</strong> zaakceptujesz wydatki.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Oczekiwanie, aż <strong>${actor}</strong> zatwierdzi rachunek.` : `Oczekiwanie na zatwierdzenie wydatków przez <strong>${actor}</strong>.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Oczekiwanie na zatwierdzenie rachunku przez administratora.` : `Oczekiwanie na zatwierdzenie wydatków przez administratora.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Oczekiwanie, aż <strong>ty</strong> wyeksportujesz ten raport.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Oczekiwanie, aż <strong>${actor}</strong> wyeksportuje ten raport.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Oczekiwanie na administratora, który wyeksportuje ten raport.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Czekamy, aż <strong>ty</strong> zapłacisz ten rachunek.` : `Czekamy, aż <strong>ty</strong> zapłacisz wydatki.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Oczekiwanie, aż <strong>${actor}</strong> zapłaci ten rachunek.` : `Oczekiwanie, aż <strong>${actor}</strong> zapłaci wydatki.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Oczekiwanie na opłacenie tego rachunku przez administratora.` : `Oczekiwanie na opłacenie wydatków przez administratora.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `do ${eta}` : ` ${eta}`;
                }
                return `Oczekiwanie na zakończenie płatności${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `do ${eta}` : ` ${eta}`;
                }
                return `Oczekiwanie na zakończenie przetwarzania anulowanej płatności${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `Płatność wstrzymana, poczekaj na kolejną aktualizację.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `Ups! Wygląda na to, że wysyłasz zgłoszenie <strong>do siebie</strong>. Zatwierdzanie własnych raportów jest <strong>zabronione</strong> w twoim workspace. Wyślij ten raport do kogoś innego albo skontaktuj się z administratorem, żeby zmienić osobę, do której wysyłasz.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Ten raport został odrzucony. Czekamy, aż <strong>ty</strong> naprawisz problemy i ręcznie prześlesz go ponownie.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Ten raport został odrzucony. Oczekiwanie na <strong>${actor}</strong> w celu naprawienia problemów i ręcznego ponownego przesłania.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Ten raport został odrzucony. Czekamy, aż administrator naprawi problemy i wyśle go ponownie ręcznie.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) =>
                `Czekamy, aż naprawisz problemy. Twoi administratorzy ograniczyli możliwość wysyłania wydatków z naruszeniami.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Nie można przesłać tego raportu. Sprawdź komentarze, żeby rozwiązać problem.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Ten raport nie może zostać zatwierdzony. Sprawdź komentarze, aby rozwiązać problem.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) => `Czekamy, aż znowu będziesz online, żeby ustalić kolejne kroki.`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: 'wkrótce',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: 'później dzisiaj',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: 'w niedzielę',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: '1. i 16. dnia każdego miesiąca',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: 'w ostatnim dniu roboczym miesiąca',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: 'w ostatnim dniu miesiąca',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: 'na koniec Twojej podróży',
        },
        scheduleEta: {
            weekly: {monday: 'w poniedziałek', tuesday: 'we wtorek', wednesday: 'w środę', thursday: 'w czwartek', friday: 'w piątek', saturday: 'w sobotę', sunday: 'w niedzielę'},
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `${firstDay} i ${secondDay} dnia każdego miesiąca`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `${firstDay} dnia i ostatniego dnia każdego miesiąca`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'w ostatni poniedziałek miesiąca',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'w ostatni wtorek miesiąca',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'w ostatnią środę miesiąca',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'w ostatni czwartek miesiąca',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'w ostatni piątek miesiąca',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'w ostatnią sobotę miesiąca',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'w ostatnią niedzielę miesiąca',
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: 'Ten raport zostanie wyeksportowany po ostatecznym zatwierdzeniu.',
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: 'Wydatki podlegające zwrotowi zostaną wyeksportowane, gdy ten raport zostanie opłacony.',
        },
    },
    profilePage: {
        profile: 'Profil',
        preferredPronouns: 'Preferowane zaimki',
        selectYourPronouns: 'Wybierz swoje zaimki',
        selfSelectYourPronoun: 'Wybierz własne zaimki',
        emailAddress: 'Adres e-mail',
        setMyTimezoneAutomatically: 'Ustaw moją strefę czasową automatycznie',
        timezone: 'Strefa czasowa',
        invalidFileMessage: 'Nieprawidłowy plik. Spróbuj użyć innego obrazu.',
        avatarUploadFailureMessage: 'Wystąpił błąd podczas przesyłania awatara. Spróbuj ponownie.',
        online: 'Online',
        offline: 'Offline',
        syncing: 'Synchronizowanie',
        profileAvatar: 'Awatar profilu',
        customInstructions: 'Niestandardowe instrukcje',
        copilotIntoAccount: 'Copilot do konta',
        seeChatHistory: 'Zobacz historię czatu',
        viewAgentHistory: 'Zobacz historię agenta',
        publicSection: {
            title: 'Public',
            subtitle: 'Te dane są wyświetlane w Twoim publicznym profilu. Każdy może je zobaczyć.',
        },
        privateSection: {
            title: 'Prywatne',
            subtitle: 'Te dane są używane do podróży i płatności. Nigdy nie są wyświetlane w Twoim publicznym profilu.',
        },
        aiPromptSection: {
            title: 'Prompt AI',
            subtitle: 'Napisz niestandardowe instrukcje',
            prompt: 'Zachęta',
            editPrompt: 'Edytuj podpowiedź',
            promptCannotBeEmpty: 'Pole nie może być puste',
            saved: 'Zapisano',
        },
    },
    securityPage: {title: 'Bezpieczeństwo', subtitle: 'Zadbaj o bezpieczeństwo swojego konta.', goToSecurity: 'Wróć do strony zabezpieczeń'},
    shareCodePage: {
        title: 'Twój kod',
        subtitle: 'Zaproś członków do Expensify, udostępniając swój osobisty kod QR lub link polecający.',
    },
    pronounsPage: {
        pronouns: 'Zaimki',
        isShownOnProfile: 'Twoje zaimki są wyświetlane w Twoim profilu.',
        placeholderText: 'Wyszukaj, aby zobaczyć opcje',
    },
    contacts: {
        contactMethods: 'Metody kontaktu',
        featureRequiresValidate: 'Ta funkcja wymaga zweryfikowania Twojego konta.',
        validateAccount: 'Zweryfikuj swoje konto',
        helpText: ({email}: {email: string}) =>
            `Dodaj więcej sposobów logowania i wysyłania paragonów do Expensify.<br/><br/>Dodaj adres e-mail, aby przekazywać paragony na <a href="mailto:${email}">${email}</a>, lub dodaj numer telefonu, aby wysyłać paragony SMS-em na 47777 (tylko numery z USA).`,
        pleaseVerify: 'Zweryfikuj tę metodę kontaktu.',
        getInTouch: 'Użyjemy tej metody, aby się z Tobą skontaktować.',
        enterSecurityCode: (contactMethod: string) => `Wpisz kod bezpieczeństwa wysłany na ${contactMethod}. Powinien dotrzeć w ciągu minuty lub dwóch.`,
        setAsDefault: 'Ustaw jako domyślne',
        yourDefaultContactMethod: 'To jest Twoja domyślna metoda kontaktu. Zanim będziesz mógł ją usunąć, musisz wybrać inną metodę kontaktu i kliknąć „Ustaw jako domyślną”.',
        removeContactMethod: 'Usuń metodę kontaktu',
        removeAreYouSure: 'Czy na pewno chcesz usunąć tę metodę kontaktu? Tej akcji nie można cofnąć.',
        failedNewContact: 'Nie udało się dodać tej metody kontaktu.',
        genericFailureMessages: {
            requestContactMethodValidateCode: 'Nie udało się wysłać nowego kodu zabezpieczającego. Poczekaj chwilę i spróbuj ponownie.',
            validateSecondaryLogin: 'Nieprawidłowy lub nieważny kod zabezpieczający. Spróbuj ponownie albo poproś o nowy kod.',
            deleteContactMethod: 'Nie udało się usunąć metody kontaktu. Skontaktuj się z Concierge, aby uzyskać pomoc.',
            setDefaultContactMethod: 'Nie udało się ustawić nowej domyślnej metody kontaktu. Skontaktuj się z Concierge, aby uzyskać pomoc.',
            setAlertContactMethod: 'Błąd podczas aktualizowania metody kontaktu. Spróbuj ponownie.',
            addContactMethod: 'Nie udało się dodać tej metody kontaktu. Skontaktuj się z Concierge, aby uzyskać pomoc.',
            enteredMethodIsAlreadySubmitted: 'Ta metoda kontaktu już istnieje',
            passwordRequired: 'wymagane hasło.',
            contactMethodRequired: 'Metoda kontaktu jest wymagana',
            invalidContactMethod: 'Nieprawidłowa metoda kontaktu',
        },
        newContactMethod: 'Nowy sposób kontaktu',
        yourContactMethods: 'Twoje sposoby kontaktu',
        alerts: 'Alerty',
        usedForNotifications: 'Używane do powiadomień',
        usedForAlerts: `Używane do <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">pilnych alertów</a>`,
        usedForNotificationsAndAlerts: `Używane do powiadomień i <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">pilnych alertów</a>`,
        useForAlerts: 'Używaj do alertów',
        goBackContactMethods: 'Wróć do metod kontaktu',
        integrationServerLogin: {
            title: 'Integracje',
            description: 'Jest używane przez API Integration Server.',
            removeDescription: 'Usunięcie tego logowania cofnie dostęp API Integration Server.',
            partnerDescription: ({partnerName}: {partnerName: string}) => `Jest używane przez integrację ${partnerName}.`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `Usunięcie tego logowania cofnie dostęp integracji ${partnerName}.`,
        },
        yourDefaultContactMethodRestrictedSwitch: 'To jest Twoja domyślna metoda kontaktu. Twoja firma zablokowała możliwość usuwania lub zmiany tej metody.',
    },
    pronouns: {
        coCos: 'Co / Coś',
        eEyEmEir: 'On / Onx / Onu / One',
        faeFaer: 'Fae / Faer',
        heHimHis: 'On / Jego / Jemu',
        heHimHisTheyThemTheirs: 'On / Jego / Jemu / Oni / Ich / Im',
        sheHerHers: 'Ona / Ją / Jej',
        sheHerHersTheyThemTheirs: 'Ona / Jej / Jej / Oni / Ich / Ich',
        merMers: 'Mer / Mers',
        neNirNirs: 'Ne / Nir / Nirs',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: 'Na osobę / Osoby',
        theyThemTheirs: 'Oni / Ich / Ich',
        thonThons: 'Thon / Thons',
        veVerVis: 'Manet / Menet / Mniej',
        viVir: 'Ty / Tobie',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Ze / Hir',
        callMeByMyName: 'Zwracaj się do mnie po imieniu',
    },
    displayNamePage: {
        headerTitle: 'Wyświetlana nazwa',
        isShownOnProfile: 'Twoja nazwa wyświetlana jest widoczna na Twoim profilu.',
        isShownOnMemberProfile: 'Wyświetlana nazwa pojawi się w profilu członka. Po zapisaniu tylko ten członek będzie mógł ją edytować.',
    },
    timezonePage: {
        timezone: 'Strefa czasowa',
        isShownOnProfile: 'Twoja strefa czasowa jest wyświetlana w Twoim profilu.',
        getLocationAutomatically: 'Automatycznie określ swoją lokalizację',
    },
    updateRequiredView: {
        updateRequired: 'Wymagana aktualizacja',
        pleaseInstall: 'Zaktualizuj do najnowszej wersji New Expensify',
        pleaseInstallExpensifyClassic: 'Zainstaluj najnowszą wersję Expensify',
        toGetLatestChanges: 'Na urządzeniu mobilnym pobierz i zainstaluj najnowszą wersję. W przeglądarce odśwież stronę.',
        newAppNotAvailable: 'Zaktualizuj teraz, a później nam podziękujesz.',
        updateAvailable: 'Dostępna aktualizacja',
        pleaseRefresh: 'Odśwież tę stronę, żeby uzyskać najnowszą wersję Expensify.',
        refreshPage: 'Odśwież stronę',
    },
    initialSettingsPage: {
        about: 'Informacje',
        aboutPage: {
            description: 'Nowa aplikacja Expensify jest tworzona przez społeczność programistów open source z całego świata. Pomóż nam budować przyszłość Expensify.',
            appDownloadLinks: 'Linki do pobrania aplikacji',
            viewKeyboardShortcuts: 'Zobacz skróty klawiaturowe',
            viewTheCode: 'Wyświetl kod',
            viewOpenJobs: 'Wyświetl otwarte oferty pracy',
            reportABug: 'Zgłoś błąd',
            troubleshoot: 'Rozwiązywanie problemów',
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
            clearCacheAndRestart: 'Wyczyść pamięć podręczną i uruchom ponownie',
            description:
                '<muted-text>Użyj poniższych narzędzi, aby rozwiązać problemy z działaniem Expensify. Jeśli napotkasz jakiekolwiek problemy, prosimy <concierge-link>zgłosić błąd</concierge-link>.</muted-text>',
            confirmResetDescription: 'Wszystkie niewysłane szkice wiadomości zostaną utracone, ale reszta Twoich danych jest bezpieczna.',
            resetAndRefresh: 'Resetuj i odśwież',
            clientSideLogging: 'Rejestrowanie po stronie klienta',
            noLogsToShare: 'Brak dzienników do udostępnienia',
            useProfiling: 'Użyj profilowania',
            profileTrace: 'Śledzenie profilu',
            results: 'Wyniki',
            testingPreferences: 'Preferencje testowe',
            server: 'Serwer',
            servers: {
                production: {label: 'Produkcja', description: 'Środowisko produkcyjne, które widzą prawdziwi użytkownicy'},
                staging: {label: 'Staging', description: 'Kopia produkcji. Używana do ostatecznej weryfikacji'},
                qa: {label: 'QA', description: 'Eksperymentalne środowisko używane do testów'},
            },
            confirmServerChangeDescription: 'Przełączenie na ten serwer spowoduje wylogowanie i utratę wszystkich niezapisanych zmian w trybie offline.',
            serverPinnedDescription: 'Ta wersja zawsze łączy się z jednym serwerem, więc nie można tego tutaj zmienić.',
            forceOffline: 'Wymuś tryb offline',
            simulatePoorConnection: 'Symuluj słabe połączenie internetowe',
            simulateFailingNetworkRequests: 'Symuluj nieudane żądania sieciowe',
            authenticationStatus: 'Status uwierzytelniania',
            deviceCredentials: 'Dane logowania urządzenia',
            invalidate: 'Unieważnij',
            destroy: 'Usuń',
            maskExportOnyxStateData: 'Maskuj wrażliwe dane członków podczas eksportu stanu Onyx',
            exportOnyxState: 'Eksportuj stan Onyx',
            importOnyxState: 'Zaimportuj stan Onyx',
            testCrash: 'Test awarii',
            resetToOriginalState: 'Przywróć stan początkowy',
            usingImportedState: 'Używasz zaimportowanego stanu. Naciśnij tutaj, aby go wyczyścić.',
            debugMode: 'Tryb debugowania',
            invalidFile: 'Nieprawidłowy plik',
            invalidFileDescription: 'Plik, który próbujesz zaimportować, jest nieprawidłowy. Spróbuj ponownie.',
            invalidateWithDelay: 'Unieważnij z opóźnieniem',
            leftHandNavCache: 'Pamięć podręczna lewego panelu nawigacji',
            clearleftHandNavCache: 'Wyczyść',
            softKillTheApp: 'Miękko zamknij aplikację',
            testBusinessBankAccount: 'Przetestuj firmowe konto bankowe w USD',
            testPersonalBankAccount: 'Testowe osobiste konto bankowe w USD',
            kill: 'Zabij',
            sentryDebug: 'Debugowanie Sentry',
            sentrySendDescription: 'Wysyłaj dane do Sentry',
            sentryDebugDescription: 'Rejestruj żądania Sentry w konsoli',
            sentryHighlightedSpanOps: 'Wyróżnione nazwy zakresów',
            sentryHighlightedSpanOpsPlaceholder: 'kliknięcie interfejsu, nawigacja, ładowanie interfejsu',
            showBranchNameInTitle: 'Pokaż nazwę gałęzi w tytule przeglądarki',
            hideEnvironmentBadge: 'Ukryj znaczek środowiska',
            betaOverrides: 'Nadpisywanie bet',
            betaOverridesDescription:
                'Nadpisywanie działa tylko na tym urządzeniu i tylko po stronie frontendu. Beta zachowuje nadpisanie tylko wtedy, gdy różni się od bet z Twojego konta, więc przełączenie jej z powrotem usuwa nadpisanie. „Zresetuj wszystkie nadpisania” przywraca wartości z Twojego konta. Niektóre bety są też kontrolowane przez backend, więc mogą w pełni nie działać zwłaszcza przy żądaniach wysyłanych do backendu.',
            resetAllOverrides: 'Zresetuj wszystkie nadpisania',
            overridden: 'Nadpisana',
            qaAuth: 'Uwierzytelnianie QA (Cloudflare)',
            qaAuthRunProbe: 'Uruchom test',
            qaAuthSession: 'Sesja uwierzytelniania QA',
            qaAuthClearSession: 'Wyczyść sesję',
            qaAuthStatusSuccess: 'Próba zakończona powodzeniem',
            qaAuthStatusReauthRequired: 'Sesja wygasła — uruchom ponownie, żeby się zalogować',
            qaAuthStatusSignInFailed: 'Logowanie nie zostało ukończone — uruchom ponownie, żeby spróbować jeszcze raz',
            qaAuthStatusError: 'Test się nie powiódł',
        },
        security: 'Bezpieczeństwo',
        signOut: 'Wyloguj się',
        restoreStashed: 'Przywróć zapisane logowanie',
        signOutConfirmationText: 'Utracisz wszystkie zmiany w trybie offline, jeśli się wylogujesz.',
        saveReceiptsConfirmation: {
            title: 'Zapisać paragony?',
            prompt: ({count}: {count: number}) => ({
                one: 'Nadal przesyłany jest 1 paragon. Jeśli wylogujesz się teraz, zapiszemy go w Twoich zdjęciach, abyś mógł go dodać później do nowego wydatku.',
                few: `Nadal przesyłane są ${count} paragony. Jeśli wylogujesz się teraz, zapiszemy je w Twoich zdjęciach, abyś mógł je dodać później do nowego wydatku.`,
                many: `Nadal przesyłanych jest ${count} paragonów. Jeśli wylogujesz się teraz, zapiszemy je w Twoich zdjęciach, abyś mógł je dodać później do nowego wydatku.`,
                other: `Nadal przesyłane jest ${count} paragonu. Jeśli wylogujesz się teraz, zapiszemy je w Twoich zdjęciach, abyś mógł je dodać później do nowego wydatku.`,
            }),
            confirm: 'Zapisz i wyloguj',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: 'Zapisać paragony?',
            prompt: ({count}: {count: number}) => ({
                one: 'Nadal przesyłany jest 1 paragon. Jeśli wylogujesz się teraz, zapiszemy go w Twoich zdjęciach, abyś mógł go dodać później do nowego wydatku. Utracisz wszystkie pozostałe zmiany w trybie offline.',
                few: `Nadal przesyłane są ${count} paragony. Jeśli wylogujesz się teraz, zapiszemy je w Twoich zdjęciach, abyś mógł je dodać później do nowego wydatku. Utracisz wszystkie pozostałe zmiany w trybie offline.`,
                many: `Nadal przesyłanych jest ${count} paragonów. Jeśli wylogujesz się teraz, zapiszemy je w Twoich zdjęciach, abyś mógł je dodać później do nowego wydatku. Utracisz wszystkie pozostałe zmiany w trybie offline.`,
                other: `Nadal przesyłane jest ${count} paragonu. Jeśli wylogujesz się teraz, zapiszemy je w Twoich zdjęciach, abyś mógł je dodać później do nowego wydatku. Utracisz wszystkie pozostałe zmiany w trybie offline.`,
            }),
            confirm: 'Zapisz i wyloguj',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `Przeczytaj <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Warunki korzystania z usługi</a> i <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Politykę prywatności</a>.`,
        help: 'Pomoc',
        whatIsNew: 'Nowości',
        accountSettings: 'Ustawienia konta',
        account: 'Konto',
        general: 'Ogólne',
        talkToAHuman: 'Porozmawiaj z człowiekiem',
        helpPage: {
            title: 'Pomoc i wsparcie',
            description: 'Jesteśmy tutaj, aby pomagać przez całą dobę.',
            talkToAHumanDescription: 'Uzyskaj pomoc od prawdziwej osoby',
            helpSite: 'Centrum pomocy',
            helpSiteDescription: 'Artykuły, poradniki i więcej',
            conciergeChat: 'Concierge',
            conciergeChatDescription: 'Twój osobisty agent AI',
            accountManager: 'Opiekun konta',
            yourAccountManager: 'Twój opiekun klienta',
            accountManagerDescription: 'Zadawaj pytania i uzyskaj pomoc dla klientów',
            partnerManager: 'Menedżer ds. partnerstw',
            yourPartnerManager: 'Twój opiekun partnerski',
            partnerManagerDescription: 'Wzmocnij swoją współpracę i zwiększ liczbę poleceń',
            guideDescription: 'Twój opiekun klienta',
            approvedPartnerTeamTitle: 'Poznaj swój zespół partnerski Approved!',
            approvedPartnerTeamDescription:
                'Dedykowany zespół, który pomoże twojej firmie się rozwijać, szybciej wdrażać klientów i zapewni eksperckie wsparcie, kiedy tylko go potrzebujesz.',
            accountExecutive: 'Opiekun klienta',
            accountExecutiveDescription: 'Skutecznie skonfiguruj klientów',
            moreResources: 'Więcej zasobów',
        },
    },
    closeAccountPage: {
        closeAccount: 'Zamknij konto',
        reasonForLeavingPrompt: 'Byłoby nam bardzo przykro, gdybyś odszedł! Czy mógłbyś nam powiedzieć, dlaczego, abyśmy mogli się poprawić?',
        enterMessageHere: 'Wpisz tutaj wiadomość',
        closeAccountWarning: 'Zamknięcie konta jest nieodwracalne.',
        closeAccountPermanentlyDeleteData: 'Na pewno chcesz usunąć swoje konto? Spowoduje to trwałe usunięcie wszystkich nierozliczonych wydatków.',
        enterDefaultContactToConfirm: 'Wpisz swoją domyślną metodę kontaktu, aby potwierdzić, że chcesz zamknąć konto. Twoja domyślna metoda kontaktu to:',
        enterDefaultContact: 'Wprowadź swoją domyślną metodę kontaktu',
        defaultContact: 'Domyślna metoda kontaktu:',
        enterYourDefaultContactMethod: 'Aby zamknąć konto, wprowadź domyślną metodę kontaktu.',
    },
    mergeAccountsPage: {
        mergeAccount: 'Połącz konta',
        accountDetails: {
            accountToMergeInto: (login: string) => `Wpisz konto, które chcesz połączyć z kontem <strong>${login}</strong>.`,
            notReversibleConsent: 'Rozumiem, że tego nie da się cofnąć',
        },
        accountValidate: {
            confirmMerge: 'Czy na pewno chcesz scalić konta?',
            mergeIsIrreversible: (login: string) =>
                `Połączenie kont jest nieodwracalne. Wszystkie wydatki i raporty z <strong>${login}</strong>, w tym wersje robocze i nierozliczone wydatki, zostaną przeniesione na konto, które zachowujesz.`,
            enterSecurityCode: (login: string) => `Aby kontynuować, wpisz kod bezpieczeństwa wysłany na <strong>${login}</strong>.`,
            errors: {
                incorrectSecurityCode: 'Nieprawidłowy lub nieważny kod zabezpieczający. Spróbuj ponownie albo poproś o nowy kod.',
                fallback: 'Coś poszło nie tak. Spróbuj ponownie później.',
            },
        },
        mergeSuccess: {
            accountsMerged: 'Konta połączone!',
            description: (from: string, to: string) =>
                `<muted-text><centered-text>Pomyślnie połączono wszystkie dane z <strong>${from}</strong> z <strong>${to}</strong>. Od teraz możesz używać dowolnego loginu dla tego konta.</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: 'Pracujemy nad tym',
            limitedSupport: 'Nie obsługujemy jeszcze łączenia kont w Nowym Expensify. Wykonaj tę akcję w Expensify Classic.',
            reachOutForHelp: '<muted-text><centered-text>Jeśli masz jakieś pytania, śmiało <concierge-link>skontaktuj się z Concierge</concierge-link>!</centered-text></muted-text>',
            goToExpensifyClassic: 'Przejdź do Expensify Classic',
        },
        mergePendingDomainAdmin: {
            heading: 'E-mail z ograniczeniem domeny',
            description: '<muted-text><centered-text>Administrator domeny został powiadomiony o zatwierdzeniu prośby o połączenie kont.</centered-text></muted-text>',
            gotIt: 'Rozumiem',
        },
        mergeFailureSAMLDomainControlDescription: (email: string) =>
            `<muted-text><centered-text>Nie możesz połączyć <strong>${email}</strong>, ponieważ jest kontrolowany przez <strong>${email.split('@').at(1) ?? ''}</strong>. Prosimy <concierge-link>skontaktować się z Concierge</concierge-link> po pomoc.</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email: string) =>
            `<muted-text><centered-text>Nie możesz scalić konta <strong>${email}</strong> z innymi kontami, ponieważ administrator Twojej domeny ustawił je jako Twoje główne logowanie. Zamiast tego scal inne konta z tym kontem.</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email: string) =>
                `<muted-text><centered-text>Nie można scalić kont, ponieważ dla adresu <strong>${email}</strong> włączono uwierzytelnianie dwuskładnikowe (2FA). Wyłącz 2FA dla <strong>${email}</strong> i spróbuj ponownie.</centered-text></muted-text>`,
            learnMore: 'Dowiedz się więcej o łączeniu kont.',
        },
        mergeFailureAccountLockedDescription: (email: string) =>
            `<muted-text><centered-text>Nie możesz scalić <strong>${email}</strong>, ponieważ jest zablokowany. <concierge-link>Skontaktuj się z Concierge</concierge-link>, aby uzyskać pomoc.</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email: string, contactMethodLink: string) =>
            `<muted-text><centered-text>Nie możesz scalić kont, ponieważ <strong>${email}</strong> nie ma konta w Expensify. Zamiast tego prosimy <a href="${contactMethodLink}">dodać je jako metodę kontaktu</a>.</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email: string) =>
            `<muted-text><centered-text>Nie możesz połączyć konta <strong>${email}</strong> z innymi kontami. Zamiast tego połącz inne konta z nim.</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email: string) =>
            `<muted-text><centered-text>Nie możesz scalić kont z kontem <strong>${email}</strong>, ponieważ to konto jest właścicielem rozliczanej fakturą relacji rozliczeniowej.</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: 'Spróbuj ponownie później',
            description: 'Wykonano zbyt wiele prób połączenia kont. Spróbuj ponownie później.',
        },
        mergeFailureUnvalidatedAccount: {
            description: 'Nie możesz scalić z innymi kontami, ponieważ to konto nie jest zweryfikowane. Zweryfikuj konto i spróbuj ponownie.',
        },
        mergeFailureSelfMerge: {
            description: 'Nie można scalić konta samo ze sobą.',
        },
        mergeFailureGenericHeading: 'Nie można połączyć kont',
    },
    lockAccountPage: {
        reportSuspiciousActivity: 'Zgłoś podejrzaną aktywność',
        lockAccount: 'Zablokuj konto',
        lockMyAccount: 'Zablokuj moje konto',
        unlockAccount: 'Odblokuj konto',
        pendingUnlockRequest: 'Oczekujące żądanie odblokowania',
        findYourSituation: 'Większość problemów nie wymaga blokowania konta! Znajdź swoją sytuację poniżej:',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">Zgubiona karta lub nieznane obciążenia</a>: Anuluj swoją kartę i skontaktuj się z Concierge, żeby zakwestionować nieznane transakcje.',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">Nieautoryzowany dostęp do konta</a>: Zablokuj swoje konto poniżej. To zablokuje nowe transakcje Kartą Expensify, zamówienia kart i zmiany na koncie. Jeśli jesteś administratorem domeny, to wstrzyma też całą aktywność kart i działania administratorów w obrębie domeny.',
        securityTeamFollowUp: 'Nasz zespół ds. bezpieczeństwa skontaktuje się z tobą z adresu <a href="mailto:risk@expensify.com">risk@expensify.com</a> po zablokowaniu.',
        areYouSure: 'Czy na pewno chcesz zablokować swoje konto Expensify?',
        onceLocked: 'Po zablokowaniu Twoje konto będzie ograniczone do czasu złożenia prośby o odblokowanie i przeprowadzenia kontroli bezpieczeństwa',
        unlockTitle: 'Otrzymaliśmy Twoją prośbę',
        unlockDescription: 'Przejrzymy konto, aby potwierdzić, że bezpiecznie je odblokować, i skontaktujemy się przez Concierge w razie pytań.',
    },
    failedToLockAccountPage: {
        failedToLockAccount: 'Nie udało się zablokować konta',
        failedToLockAccountDescription: `Nie udało się zablokować Twojego konta. Porozmawiaj z Concierge, aby rozwiązać ten problem.`,
        chatWithConcierge: 'Czat z Concierge',
    },
    unlockAccountPage: {
        accountLocked: 'Konto zablokowane',
        yourAccountIsLocked: 'Twoje konto jest zablokowane',
        chatToConciergeToUnlock: 'Porozmawiaj z Concierge, aby rozwiązać problemy z bezpieczeństwem i odblokować swoje konto.',
        chatWithConcierge: 'Czat z Concierge',
    },
    deviceManagementPage: {
        title: 'Zarządzanie urządzeniami',
        description:
            'Zarządzaj wszystkimi urządzeniami, na które zalogowałeś(-aś) się za pomocą konta Expensify. <a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">Dowiedz się więcej</a>.',
        revoke: 'Cofnąć',
        unknownDevice: 'Nieznane Urządzenie',
        signOutAllDevices: 'Wyloguj się ze wszystkich urządzeń',
        signOutAllDevicesConfirmation: 'Wylogujesz się ze wszystkich urządzeń, w tym z tego. Aby korzystać z Expensify, trzeba będzie zalogować się ponownie.',
        signOutAllDevicesError: 'Nie udało się wylogować Cię ze wszystkich urządzeń. Spróbuj ponownie.',
        signOutAllDevicesSuccess: 'Wylogowano Cię ze wszystkich urządzeń.',
    },
    twoFactorAuth: {
        headerTitle: 'Uwierzytelnianie dwuskładnikowe',
        twoFactorAuthEnabled: 'Włączono uwierzytelnianie dwuskładnikowe',
        whatIsTwoFactorAuth:
            'Uwierzytelnianie dwuskładnikowe (2FA) pomaga chronić Twoje konto. Podczas logowania musisz wprowadzić kod wygenerowany przez wybraną przez Ciebie aplikację uwierzytelniającą.',
        disableTwoFactorAuth: 'Wyłącz uwierzytelnianie dwuskładnikowe',
        explainProcessToRemove: 'Aby wyłączyć uwierzytelnianie dwuskładnikowe (2FA), wprowadź prawidłowy kod z aplikacji uwierzytelniającej.',
        explainProcessToRemoveWithRecovery: 'Aby wyłączyć uwierzytelnianie dwuskładnikowe (2FA), wprowadź prawidłowy kod odzyskiwania.',
        disabled: 'Uwierzytelnianie dwuskładnikowe jest teraz wyłączone',
        noAuthenticatorApp: 'Nie będziesz już potrzebować aplikacji uwierzytelniającej, aby logować się do Expensify.',
        stepCodes: 'Kody odzyskiwania',
        keepCodesSafe: 'Zachowaj te kody w bezpiecznym miejscu!',
        codesLoseAccess: Str.dedent(`
            Jeśli stracisz dostęp do aplikacji uwierzytelniającej i nie będziesz mieć tych kodów, zostaniesz zablokowany(-a) na swoim koncie.<br><br>
            <strong>Uwaga</strong>: Włączenie 2FA wyloguje cię ze wszystkich innych sesji.
        `),
        stepVerify: 'Zweryfikuj',
        scanCode: 'Zeskanuj kod QR za pomocą swojego',
        authenticatorApp: 'aplikacja uwierzytelniająca',
        addKey: 'Lub dodaj ten tajny klucz do swojej aplikacji uwierzytelniającej:',
        secretKey: 'tajny klucz',
        enterCode: 'Następnie wprowadź sześciocyfrowy kod wygenerowany przez aplikację uwierzytelniającą.',
        stepSuccess: 'Zakończono',
        enabled: 'Włączono uwierzytelnianie dwuskładnikowe',
        congrats: 'Gratulacje! Masz teraz dodatkowe zabezpieczenie.',
        copy: 'Kopiuj',
        disable: 'Wyłącz',
        enableTwoFactorAuth: 'Włącz uwierzytelnianie dwuskładnikowe',
        pleaseEnableTwoFactorAuth: 'Włącz uwierzytelnianie dwuskładnikowe.',
        twoFactorAuthIsRequiredDescription: 'Ze względów bezpieczeństwa Xero wymaga uwierzytelniania dwuskładnikowego, aby połączyć integrację.',
        twoFactorAuthIsRequiredForAdminsHeader: 'Wymagane uwierzytelnianie dwuskładnikowe',
        twoFactorAuthIsRequiredForAdminsTitle: 'Włącz uwierzytelnianie dwuskładnikowe',
        twoFactorAuthIsRequiredXero: 'Twoje połączenie księgowe z Xero wymaga uwierzytelniania dwuskładnikowego.',
        twoFactorAuthIsRequiredCompany: 'Twoja firma wymaga uwierzytelniania dwuskładnikowego (2FA).',
        twoFactorAuthCannotDisable: 'Nie można wyłączyć 2FA',
        twoFactorAuthRequired: 'Dla połączenia z Xero wymagana jest weryfikacja dwuetapowa (2FA) i nie można jej wyłączyć.',
        replaceDevice: 'Zastąp urządzenie',
        replaceDeviceTitle: 'Zastąp urządzenie dwuetapowej weryfikacji',
        verifyOldDeviceTitle: 'Zweryfikuj stare urządzenie',
        verifyOldDeviceDescription: 'Wpisz sześciocyfrowy kod z bieżącej aplikacji uwierzytelniającej, żeby potwierdzić, że masz do niej dostęp.',
        verifyOldDeviceDescriptionWithRecovery: 'Wprowadź prawidłowy kod odzyskiwania, żeby potwierdzić, że masz dostęp do swojego konta.',
        verifyNewDeviceTitle: 'Skonfiguruj nowe urządzenie',
        verifyNewDeviceDescription: 'Zeskanuj kod QR nowym urządzeniem, a następnie wpisz ten kod, aby zakończyć konfigurację.',
        downloadCodes: 'Pobierz kody',
        copyCodes: 'Skopiuj kody',
        enable2FA: 'Włącz',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: 'Wprowadź swój kod odzyskiwania',
            incorrectRecoveryCode: 'Nieprawidłowy kod odzyskiwania. Spróbuj ponownie.',
        },
        useRecoveryCode: 'Użyj kodu odzyskiwania',
        recoveryCode: 'Kod odzyskiwania',
        use2fa: 'Użyj kodu uwierzytelniania dwuskładnikowego',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: 'Wprowadź swój kod uwierzytelniania dwuskładnikowego',
            incorrect2fa: 'Nieprawidłowy kod uwierzytelniania dwuskładnikowego. Spróbuj ponownie.',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: 'Hasło zaktualizowane!',
        allSet: 'Wszystko gotowe. Zachowaj nowe hasło w bezpiecznym miejscu.',
    },
    privateNotes: {
        title: 'Prywatne notatki',
        personalNoteMessage: 'Zapisuj notatki o tej rozmowie tutaj. Tylko Ty możesz je dodawać, edytować lub przeglądać.',
        sharedNoteMessage: 'Zapisuj tutaj notatki dotyczące tej rozmowy. Pracownicy Expensify oraz inni członkowie w domenie team.expensify.com mogą je zobaczyć.',
        composerLabel: 'Notatki',
        myNote: 'Moja notatka',
        error: {
            genericFailureMessage: 'Nie udało się zapisać prywatnych notatek',
        },
    },
    billingCurrency: {
        error: {
            securityCode: 'Wprowadź prawidłowy kod zabezpieczający',
        },
        securityCode: 'Kod bezpieczeństwa',
        changeBillingCurrency: 'Zmień walutę rozliczeniową',
        changePaymentCurrency: 'Zmień walutę płatności',
        paymentCurrency: 'Waluta płatności',
        paymentCurrencyDescription: 'Wybierz standardową walutę, na którą mają być przeliczane wszystkie wydatki osobiste',
        note: `Uwaga: Zmiana waluty płatności może mieć wpływ na to, ile zapłacisz za Expensify. Pełne informacje znajdziesz na naszej <a href="${CONST.PRICING}">stronie z cennikiem</a>.`,
    },
    addDebitCardPage: {
        addADebitCard: 'Dodaj kartę debetową',
        nameOnCard: 'Imię i nazwisko na karcie',
        debitCardNumber: 'Numer karty debetowej',
        expiration: 'Data ważności',
        expirationDate: 'MMRR',
        cvv: 'CVV',
        billingAddress: 'Adres rozliczeniowy',
        growlMessageOnSave: 'Twoja karta debetowa została pomyślnie dodana',
        expensifyPassword: 'Hasło do Expensify',
        error: {
            invalidName: 'Imię i nazwisko na karcie nie może zawierać znaków „<” ani „>”',
            addressZipCode: 'Wpisz prawidłowy kod pocztowy',
            debitCardNumber: 'Wprowadź prawidłowy numer karty debetowej',
            expirationDate: 'Wybierz poprawną datę ważności',
            securityCode: 'Wprowadź prawidłowy kod zabezpieczający',
            addressStreet: 'Wprowadź prawidłowy adres rozliczeniowy, który nie jest skrytką pocztową',
            addressState: 'Wybierz stan',
            addressCity: 'Wpisz miasto',
            genericFailureMessage: 'Wystąpił błąd podczas dodawania Twojej karty. Spróbuj ponownie.',
            password: 'Wprowadź swoje hasło do Expensify',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: 'Dodaj kartę płatniczą',
        nameOnCard: 'Imię i nazwisko na karcie',
        paymentCardNumber: 'Numer karty',
        expiration: 'Data ważności',
        expirationDate: 'MM/RR',
        cvv: 'CVV',
        billingAddress: 'Adres rozliczeniowy',
        growlMessageOnSave: 'Twoja karta płatnicza została pomyślnie dodana',
        expensifyPassword: 'Hasło do Expensify',
        error: {
            invalidName: 'Imię i nazwisko na karcie nie może zawierać znaków „<” ani „>”',
            addressZipCode: 'Wpisz prawidłowy kod pocztowy',
            paymentCardNumber: 'Wprowadź prawidłowy numer karty',
            expirationDate: 'Wybierz poprawną datę ważności',
            securityCode: 'Wprowadź prawidłowy kod zabezpieczający',
            addressStreet: 'Wprowadź prawidłowy adres rozliczeniowy, który nie jest skrytką pocztową',
            addressState: 'Wybierz stan',
            addressCity: 'Wpisz miasto',
            genericFailureMessage: 'Wystąpił błąd podczas dodawania Twojej karty. Spróbuj ponownie.',
            password: 'Wprowadź swoje hasło do Expensify',
        },
    },
    personalCard: {
        addPersonalCard: 'Dodaj kartę osobistą',
        addCompanyCard: 'Dodaj kartę firmową',
        lookingForCompanyCards: 'Potrzebujesz dodać karty firmowe?',
        lookingForCompanyCardsDescription: 'Dodaj własne karty z ponad 10 000 banków na całym świecie.',
        personalCardAdded: 'Karta osobista została dodana!',
        personalCardAddedDescription: 'Gratulacje, rozpoczniemy importowanie transakcji z Twojej karty.',
        isPersonalCard: 'Czy to karta osobista?',
        thisIsPersonalCard: 'To jest karta osobista',
        thisIsCompanyCard: 'To jest karta firmowa',
        askAdmin: 'Zapytaj administratora.',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `Jeśli tak, świetnie! Ale jeśli to karta <strong>firmowa</strong>, ${isAdmin ? 'przypisz ją z poziomu obszaru roboczego.' : 'poproś administratora o przypisanie jej z poziomu obszaru roboczego.'}`,
        bankConnectionError: 'Problem z połączeniem z bankiem',
        bankConnectionDescription: 'Spróbuj ponownie dodać karty. W przeciwnym razie możesz',
        connectWithPlaid: 'połączyć się przez Plaid.',
        fixCard: 'Napraw kartę',
        brokenConnection: 'Połączenie Twojej karty jest przerwane.',
        conciergeBrokenConnection: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Połączenie Twojej karty ${cardName} jest przerwane. <a href="${connectionLink}">Zaloguj się do swojego banku</a>, aby naprawić kartę.`
                : `Połączenie Twojej karty ${cardName} jest przerwane. Zaloguj się do swojego banku, aby naprawić kartę.`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Twoje połączenie z kartą ${cardName} jest zerwane od 30 dni. <a href="${connectionLink}">Zaloguj się do swojego banku</a>, żeby to naprawić albo <a href="${connectionLink}">usuń kartę</a>, jeśli już jej nie używasz. Nie stracisz żadnych wysłanych wydatków, jeśli ją usuniesz.`
                : `Twoje połączenie z kartą ${cardName} jest zerwane od 30 dni. Zaloguj się do swojego banku, żeby to naprawić, albo usuń kartę, jeśli już jej nie używasz. Nie stracisz żadnych wysłanych wydatków, jeśli ją usuniesz.`,
        addAdditionalCards: 'Dodaj kolejne karty',
        upgradeDescription: 'Potrzebujesz dodać więcej kart? Utwórz obszar roboczy, aby dodać kolejne karty osobiste lub przypisać karty firmowe całemu zespołowi.',
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
            `<muted-text>Dostępne w planie Collect — <strong>${formattedPrice}</strong> za członka miesięcznie.</muted-text>`,
        note: (subscriptionLink: string) =>
            `<muted-text>Utwórz obszar roboczy, aby uzyskać dostęp do tej funkcji, lub <a href="${subscriptionLink}">dowiedz się więcej</a> o naszych planach i cenach.</muted-text>`,
        workspaceCreated: 'Obszar roboczy utworzony',
        newWorkspace: 'Utworzyłeś obszar roboczy!',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>Możesz teraz dodać kolejne karty. <a href="${subscriptionLink}">Zobacz subskrypcję</a>, aby uzyskać szczegóły.</centered-text>`,
    },
    walletPage: {
        balance: 'Saldo',
        paymentMethodsTitle: 'Metody płatności',
        setDefaultConfirmation: 'Ustaw domyślną metodę płatności',
        setDefaultSuccess: 'Ustawiono domyślną metodę płatności!',
        deleteAccount: 'Usuń konto',
        deleteConfirmation: 'Czy na pewno chcesz usunąć to konto?',
        editNickname: 'Edytuj pseudonim',
        nickname: 'Pseudonim',
        editNicknameInstruction: 'Nadaj temu rachunkowi bankowemu pseudonim, który odróżni go od innych.',
        deleteCard: 'Usuń kartę',
        deleteCardConfirmation:
            'Wszystkie niewysłane transakcje z karty, w tym te na otwartych raportach, zostaną usunięte. Na pewno chcesz usunąć tę kartę? Tej czynności nie można cofnąć.',
        error: {
            notOwnerOfBankAccount: 'Wystąpił błąd podczas ustawiania tego konta bankowego jako domyślnej metody płatności',
            invalidBankAccount: 'To konto bankowe jest tymczasowo zawieszone',
            notOwnerOfFund: 'Wystąpił błąd podczas ustawiania tej karty jako domyślnej metody płatności',
            setDefaultFailure: 'Coś poszło nie tak. Porozmawiaj z Concierge, aby uzyskać dalszą pomoc.',
        },
        addBankAccountFailure: 'Wystąpił nieoczekiwany błąd podczas próby dodania Twojego konta bankowego. Spróbuj ponownie.',
        getPaidFaster: 'Szybciej otrzymuj płatności',
        addPaymentMethod: 'Dodaj metodę płatności, aby wysyłać i odbierać płatności bezpośrednio w aplikacji.',
        getPaidBackFaster: 'Szybciej otrzymuj zwrot pieniędzy',
        secureAccessToYourMoney: 'Bezpieczny dostęp do Twoich pieniędzy',
        receiveMoney: 'Otrzymuj pieniądze w swojej lokalnej walucie',
        expensifyWallet: 'Portfel Expensify (beta)',
        sendAndReceiveMoney: 'Wysyłaj i odbieraj pieniądze ze znajomymi. Tylko konta bankowe w USA.',
        enableWallet: 'Włącz portfel',
        addBankAccountToSendAndReceive: 'Dodaj konto bankowe, aby wysyłać lub odbierać płatności.',
        addDebitOrCreditCard: 'Dodaj kartę debetową lub kredytową',
        cardInactive: 'Nieaktywne',
        assignedCards: 'Karty',
        assignedCardsDescription: 'Transakcje z przypisanych kart synchronizują się automatycznie.',
        addVirtualCardPersonalDetails: {subtitle: 'Wprowadź swoje dane osobowe, aby zacząć korzystać z karty', cta: 'Dodaj szczegóły'},
        expensifyCard: 'Karta Expensify',
        walletActivationPending: 'Sprawdzamy Twoje informacje. Sprawdź ponownie za kilka minut!',
        walletActivationFailed: 'Niestety w tej chwili nie można włączyć Twojego portfela. Skontaktuj się z Concierge, aby uzyskać dalszą pomoc.',
        addYourBankAccount: 'Dodaj swoje konto bankowe',
        addBankAccountBody: 'Połącz swoje konto bankowe z Expensify, aby jeszcze łatwiej wysyłać i otrzymywać płatności bezpośrednio w aplikacji.',
        chooseYourBankAccount: 'Wybierz swoje konto bankowe',
        chooseAccountBody: 'Upewnij się, że wybierasz właściwą.',
        confirmYourBankAccount: 'Potwierdź swoje konto bankowe',
        personalBankAccounts: 'Prywatne konta bankowe',
        businessBankAccounts: 'Firmowe konta bankowe',
        shareBankAccount: 'Udostępnij konto bankowe',
        bankAccountShared: 'Udostępnione konto bankowe',
        shareBankAccountTitle: 'Wybierz administratorów, z którymi chcesz udostępnić to konto bankowe:',
        shareBankAccountSuccess: 'Udostępniono konto bankowe!',
        shareBankAccountSuccessDescription: 'Wybrani administratorzy otrzymają wiadomość z potwierdzeniem od Concierge.',
        shareBankAccountFailure: 'Wystąpił nieoczekiwany błąd podczas próby udostępnienia konta bankowego. Spróbuj ponownie.',
        shareBankAccountEmptyTitle: 'Brak dostępnych administratorów',
        shareBankAccountEmptyDescription: 'Nie ma żadnych administratorów przestrzeni roboczej, z którymi możesz udostępnić to konto bankowe.',
        shareBankAccountNoAdminsSelected: 'Wybierz administratora przed kontynuowaniem',
        unshareBankAccount: 'Przestań udostępniać konto bankowe',
        unshareBankAccountDescription: 'Wszyscy poniżej mają dostęp do tego konta bankowego. Możesz w każdej chwili odebrać im dostęp. Nadal zrealizujemy wszystkie płatności będące w toku.',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) => `${admin} straci dostęp do tego firmowego konta bankowego. Nadal zrealizujemy wszystkie płatności w toku.`,
        reachOutForHelp: 'Jest używany z Kartą Expensify. <concierge-link>Skontaktuj się z Concierge</concierge-link>, jeśli musisz przestać się nim dzielić.',
        unshareErrorModalTitle: 'Nie można cofnąć udostępniania konta bankowego',
        travelCVV: {
            title: 'CVV podróży',
            subtitle: 'Użyj tego podczas rezerwacji podróży',
            description: 'Użyj tej karty do rezerwacji w Expensify Travel. Podczas płatności będzie wyświetlana jako “Travel Card”.',
        },
        chaseAccountNumberDifferent: 'Dlaczego mój numer konta jest inny?',
        cardLastSynced: (relativeDate: string) => `Zsynchronizowano ${relativeDate}`,
        cardNeverSynced: 'Nigdy nie zsynchronizowano',
        cardStatus: {
            active: 'Aktywne',
            inactive: 'Nieaktywne',
            fixConnection: 'Napraw to połączenie',
            fixConnectionIn: (companyCardsRoute: string) => `Napraw to połączenie w <a href="${companyCardsRoute}">firmowe karty</a>`,
            askAdminToFixConnection: 'Poproś administratora o naprawienie tego połączenia',
            reconnectBank: 'Twoje połączenie z bankiem wymaga ponownego uwierzytelnienia',
            pending: 'Oczekujące',
        },
        bankAccountStatus: {
            active: 'Aktywne',
            incomplete: 'Nieukończone',
            pending: 'Oczekujące',
            verifying: 'Weryfikowanie',
            reviewingDocumentation: 'Sprawdzamy twoją dokumentację',
            finishAddingBankAccount: 'Dokończ dodawanie konta bankowego',
            finish: 'Zakończ',
            confirmTestTransactions: 'Potwierdź proszę transakcje testowe',
            accountRequiresAttention: 'To konto wymaga uwagi',
            unlock: 'Odblokuj',
            plaidBrokenReconnect: 'Napraw połączenie z Plaid, aby limit Karty Expensify był dokładniejszy',
            plaidConnectForLimit: 'Połącz się z Plaid, aby uzyskać dokładniejszy limit Karty Expensify',
            connect: 'Połącz',
        },
        linkPlaid: {
            title: 'Połącz z Plaid',
            successHeading: 'Połączono pomyślnie',
            successDescription: 'Dzięki za połączenie z Plaid!',
            failureHeading: 'Nieudane połączenie',
            failureDescription: '<muted-text>Spróbuj ponownie lub <concierge-link>skontaktuj się z Concierge</concierge-link>.</muted-text>',
            wrongAccountHeading: 'Nieprawidłowe konto bankowe',
            wrongAccountDescription: 'Wybierz pasujące konto bankowe w Plaid.',
        },
        wiseOnboarding: {
            confirmationTitle: 'Sprawdźmy, czy wszystko się zgadza',
            representative: {
                title: 'Potrzebujemy kilku informacji',
                description: 'Musimy zebrać te informacje, aby przetwarzać płatności.',
                legalFirstName: 'Imię (zgodnie z dokumentem tożsamości)',
                legalLastName: 'Nazwisko zgodne z dokumentami',
                ssn: 'Numer ubezpieczenia społecznego lub ITIN',
                hasNoSSN: 'Nie mam numeru Social Security ani ITIN',
                hasSSN: 'Mam numer Social Security lub ITIN',
                idDocument: 'Weryfikacja tożsamości',
                idDocumentDescription: 'Prześlij dokument tożsamości wydany przez instytucję rządową. Możesz dodać maksymalnie 5 plików.',
            },
            business: {
                title: 'Wpisz dane firmy',
                legalName: 'Prawna nazwa firmy',
                companyRole: 'Twoja rola w firmie',
                companyRoleOwner: 'Właściciel',
                companyRoleDirector: 'Członek zarządu',
                companyRoleOther: 'Inna',
                industryCategories: 'Kategoria branży',
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: 'Uprawa roślin',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: 'Uprawa tytoniu, przypraw i roślin leczniczych',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: 'Hodowla zwierząt i produkcja zwierzęca',
                    FORESTRY_LOGGING: 'Leśnictwo i pozyskiwanie drewna',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: 'Rybołówstwo komercyjne i akwakultura',
                    EXTRACTION_OF_FOSSIL_FUELS: 'Wydobycie paliw kopalnych',
                    EXTRACTION_OF_METALS_GOLD_SILVER: 'Wydobycie rud metali, w tym złota i srebra',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: 'Wydobycie surowców budowlanych i przemysłowych',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: 'Wydobycie kamieni szlachetnych i minerałów specjalnych',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: 'Produkcja żywności i gotowych posiłków',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: 'Produkcja napojów alkoholowych i słodu',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: 'Produkcja napojów bezalkoholowych i wód butelkowanych',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: 'Produkcja wyrobów tytoniowych',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: 'Produkcja tekstyliów, odzieży i obuwia',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: 'Produkcja wyrobów futrzarskich i skórzanych',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: 'Produkcja drewna i wyrobów z drewna',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: 'Produkcja papieru i wyrobów z papieru',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: 'Poligrafia i reprodukcja nośników informacji',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: 'Produkcja chemikaliów i produktów rafinacji ropy naftowej',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: 'Produkcja farb, tuszy i pigmentów',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: 'Produkcja wyrobów z tworzyw sztucznych i gumy',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: 'Chemia gospodarcza, kosmetyczna i rolnicza',
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: 'Produkcja leków i wyrobów farmaceutycznych',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: 'Produkcja i obróbka wyrobów ze szkła',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: 'Produkcja wyrobów ceramicznych i z gliny',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: 'Produkcja cementu, betonu i wyrobów z kamienia',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: 'Produkcja żelaza, stali i metali nieżelaznych',
                    PRODUCTION_OF_PRECIOUS_METALS: 'Produkcja metali szlachetnych',
                    PROCESSING_OF_NUCLEAR_FUEL: 'Przetwarzanie paliwa jądrowego',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: 'Odlewnictwo metali',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: 'Produkcja konstrukcji metalowych',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: 'Produkcja zbiorników metalowych, kotłów i wytwornic pary',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: 'Produkcja broni, amunicji i pojazdów wojskowych',
                    METAL_TREATMENT_PRECISION_MACHINING: 'Obróbka metali i obróbka precyzyjna',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: 'Produkcja narzędzi, okuć i opakowań metalowych',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: 'Produkcja komputerów, elektroniki i przyrządów optycznych',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: 'Produkcja biżuterii i zegarków',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: 'Produkcja urządzeń elektrycznych i sprzętu AGD',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: 'Maszyny ogólnego przeznaczenia i urządzenia mechaniczne',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: 'Maszyny przemysłowe specjalnego przeznaczenia',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: 'Produkcja pojazdów silnikowych, przyczep i lekkich pojazdów',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: 'Produkcja statków, taboru kolejowego oraz sprzętu lotniczego i kosmicznego',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: 'Produkcja mebli, materacy i przyborów do sprzątania',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: 'Produkcja instrumentów muzycznych, sprzętu sportowego i artykułów rekreacyjnych',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: 'Produkcja instrumentów i materiałów medycznych oraz stomatologicznych',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: 'Naprawa i instalacja urządzeń przemysłowych',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: 'Wytwarzanie i dostawa energii elektrycznej',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: 'Produkcja, dystrybucja i obrót gazem',
                    STEAM_AIR_CONDITIONING_SUPPLY: 'Dostawa pary wodnej i klimatyzacji',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: 'Dostawa wody, kanalizacja i gospodarka odpadami',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: 'Deweloperka i budowa budynków',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: 'Inżynieria lądowa i budowa infrastruktury',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: 'Instalacje elektryczne, wodno-kanalizacyjne i inne instalacje budowlane',
                    BUILDING_COMPLETION_FINISHING_TRADES: 'Roboty wykończeniowe w budownictwie',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: 'Dekarstwo, rusztowania i inne specjalistyczne roboty budowlane',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: 'Sprzedaż pojazdów, części i usługi naprawcze',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: 'Sprzedaż hurtowa leków i artykułów medycznych',
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: 'Sprzedaż hurtowa zegarków i biżuterii',
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: 'Sprzedaż hurtowa paliw przemysłowych i chemikaliów',
                    WHOLESALE_OF_METALS_METAL_ORES: 'Sprzedaż hurtowa metali i rud metali',
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: 'Agenci prowizyjni i pośrednicy handlowi',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: 'Sprzedaż hurtowa świeżej i łatwo psującej się żywności',
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: 'Sprzedaż hurtowa płodów rolnych, nasion i kwiatów',
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: 'Sprzedaż hurtowa żywca i produktów pochodzenia zwierzęcego',
                    WHOLESALE_OF_TEXTILES_CLOTHING: 'Sprzedaż hurtowa tekstyliów i odzieży',
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: 'Sprzedaż hurtowa soków, herbaty, kawy i przypraw',
                    WHOLESALE_OF_ALCOHOL: 'Sprzedaż hurtowa alkoholu',
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: 'Sprzedaż hurtowa żywności, napojów i wyrobów tytoniowych',
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: 'Sprzedaż hurtowa elektroniki i artykułów gospodarstwa domowego',
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: 'Sprzedaż hurtowa maszyn przemysłowych i rolniczych',
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: 'Sprzedaż hurtowa materiałów budowlanych i hydraulicznych',
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: 'Sprzedaż hurtowa niewyspecjalizowana i pozostała',
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: 'Sklepy spożywcze, supermarkety i sklepy ze specjalistyczną żywnością',
                    ALCOHOL_TOBACCO_RETAIL: 'Sprzedaż detaliczna alkoholu i wyrobów tytoniowych',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: 'Sprzedaż detaliczna zegarków i biżuterii',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: 'Sprzedaż detaliczna dzieł sztuki, antyków i artykułów specjalistycznych',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: 'Apteki oraz sprzedaż detaliczna artykułów zdrowotnych i kosmetycznych',
                    AUTOMOTIVE_FUEL_RETAIL: 'Stacje paliw i detaliczna sprzedaż paliw',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: 'Sprzedaż detaliczna elektroniki',
                    RETAIL_OF_HOME_GARDEN_DIY: 'Sprzedaż detaliczna artykułów dla domu, ogrodu i majsterkowania',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: 'Sprzedaż detaliczna książek, artykułów sportowych i rekreacyjnych',
                    RETAIL_OF_CLOTHING_FOOTWEAR: 'Sprzedaż detaliczna odzieży i obuwia',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: 'E-commerce i sprzedaż bezpośrednia do konsumentów',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: 'Transport publiczny',
                    PRIVATE_AVIATION_CHARTER_SERVICES: 'Lotnictwo prywatne i loty czarterowe',
                    TAXIS_PRIVATE_HIRE_VEHICLES: 'Taksówki i usługi przewozu osób',
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: 'Transport towarowy i logistyka',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: 'Transport kosmiczny i wynoszenie satelitów',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: 'Magazynowanie, przeładunek i działalność wspomagająca transport',
                    POSTAL_COURIER_SERVICES: 'Usługi pocztowe i kurierskie',
                    HOTELS_SHORT_STAY_ACCOMMODATION: 'Hotele i zakwaterowanie krótkoterminowe',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: 'Restauracje, catering i bary',
                    MEDIA_CONTENT_PUBLISHING: 'Media i publikacja treści',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: 'Tworzenie i wydawanie oprogramowania',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: 'Produkcja filmowa, radiowa, telewizyjna i muzyczna',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: 'Telekomunikacja',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'Doradztwo IT i wsparcie techniczne',
                    DATA_HOSTING_WEB_PORTALS: 'Hosting danych i portale internetowe',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: 'Agencje prasowe i usługi informacyjne',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: 'Bankowość, kredyty i pośrednictwo finansowe',
                    HOLDING_COMPANIES: 'Spółki holdingowe',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: 'Fundusze inwestycyjne, usługi maklerskie i zarządzanie aktywami',
                    INSURANCE_REINSURANCE: 'Ubezpieczenia i reasekuracja',
                    PENSION_FUNDING_RETIREMENT_SERVICES: 'Fundusze i usługi emerytalne',
                    REAL_ESTATE_OWNERSHIP_LETTING: 'Posiadanie i wynajem nieruchomości',
                    REAL_ESTATE_AGENCIES: 'Agencje nieruchomości',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: 'Zarządzanie nieruchomościami',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: 'Usługi prawne, księgowe i doradcze',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: 'Architektura, inżynieria i doradztwo techniczne',
                    BUSINESS_STRATEGY_MANAGEMENT: 'Strategia biznesowa i zarządzanie',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: 'Badania rynku i public relations',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: 'Reklama, projektowanie i fotografia',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: 'Badania naukowe i prace rozwojowe',
                    TRANSLATION_INTERPRETATION_SERVICES: 'Tłumaczenia pisemne i ustne',
                    VETERINARY_SERVICES: 'Usługi weterynaryjne',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: 'Leasing pojazdów i sprzętu transportowego',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: 'Licencjonowanie własności intelektualnej',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: 'Leasing sprzętu przemysłowego, budowlanego i biurowego',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: 'Wypożyczanie artykułów konsumpcyjnych i domowych',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: 'Rekrutacja i pośrednictwo pracy',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: 'Usługi ochrony i detektywistyczne',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: 'Obsługa procesów biznesowych i wsparcie administracyjne',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: 'Call center i windykacja',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: 'Konferencje, wystawy i targi',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: 'Biura podróży i organizatorzy turystyki',
                    FACILITIES_MANAGEMENT_CLEANING: 'Zarządzanie obiektami i sprzątanie',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: 'Administracja publiczna i obrona narodowa',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: 'Wymiar sprawiedliwości, bezpieczeństwo publiczne i ubezpieczenia społeczne',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: 'Szkoły i uczelnie wyższe',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: 'Szkolenia i wsparcie edukacyjne',
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: 'Szpitale i gabinety lekarskie',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: 'Opieka stacjonarna i domy opieki',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: 'Praca socjalna, opieka nad dziećmi i usługi społeczne',
                    GAMBLING_AND_BETTING_ACTIVITIES: 'Hazard i zakłady bukmacherskie',
                    ARTISTIC_CREATION_VENUES: 'Twórczość artystyczna i obiekty kultury',
                    PERFORMING_ARTS: 'Sztuki sceniczne',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: 'Muzea, obiekty dziedzictwa i rezerwaty przyrody',
                    THEME_PARKS_LEISURE_ATTRACTIONS: 'Parki rozrywki i atrakcje',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: 'Zawodowe kluby sportowe i sportowcy',
                    SPORTS_FACILITIES_FITNESS_CENTRES: 'Obiekty sportowe i siłownie',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: 'Organizacje biznesowe i zawodowe oraz związki zawodowe',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: 'Organizacje religijne',
                    POLITICAL_ORGANISATIONS_ADVOCACY: 'Organizacje polityczne i rzecznicze',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: 'Naprawa komputerów, elektroniki i artykułów użytku osobistego',
                    FUNERAL_CARE_RELATED_ACTIVITIES: 'Usługi pogrzebowe',
                    WELLBEING_PERSONAL_SERVICES: 'Wellness i usługi osobiste',
                    HAIRDRESSING_BEAUTY_TREATMENT: 'Salony fryzjerskie i kosmetyczne',
                    LAUNDRY_DRY_CLEANING_SERVICES: 'Pralnie i czyszczenie chemiczne',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: 'Naprawa zegarków, zegarów i biżuterii',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: 'Gospodarstwa domowe zatrudniające personel domowy',
                    RESIDENTS_PROPERTY_MANAGEMENT: 'Wspólnoty mieszkaniowe',
                    DIPLOMATIC_BODIES: 'Ambasady i organizacje międzynarodowe',
                },
                description: 'Opis działalności',
                descriptionHint: 'Krótko opisz, czym zajmuje się Twoja firma.',
            },
            sourceOfWealth: {
                label: 'Skąd pochodzą pieniądze Twojej firmy?',
                description: 'Nasz partner płatniczy musi zweryfikować wszystkie źródła majątku. Zaznacz wszystkie pasujące odpowiedzi.',
                options: {
                    REVENUE: 'Przychody firmy',
                    PERSONAL_FUNDING: 'Środki własne',
                    BUSINESS_LOAN: 'Kredyt firmowy',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Finansowanie i inwestycje udziałowców',
                    INVESTMENT_INCOME: 'Dochody z inwestycji',
                    DONATIONS: 'Darowizny',
                    GRANTS: 'Dotacje',
                    LEGAL: 'Ugoda sądowa',
                },
            },
            sourceOfFunds: {
                label: 'Które źródła finansują codzienną działalność firmy?',
                description: 'Nasz partner płatniczy musi wiedzieć, które źródła finansują działalność Twojej firmy. Zaznacz wszystkie pasujące odpowiedzi.',
            },
            sourceOfWealthProof: {
                title: 'Dokumenty potwierdzające źródło majątku',
                description: 'Prześlij wymagane dokumenty dla każdego źródła wymienionego poniżej.',
                hints: {
                    REVENUE: 'Prześlij zeznanie podatkowe, zbadane sprawozdanie finansowe lub firmowe wyciągi bankowe.',
                    PERSONAL_FUNDING: 'Prześlij osobiste zeznanie podatkowe, wyciągi z konta oszczędnościowego lub bankowego albo odcinki wypłaty.',
                    BUSINESS_LOAN: 'Prześlij umowę kredytową i wyciąg bankowy.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Prześlij umowę inwestycyjną, umowę objęcia udziałów lub potwierdzenie sprzedaży udziałów, a do tego wyciąg bankowy.',
                    INVESTMENT_INCOME: 'Prześlij zestawienie inwestycji osobistych, potwierdzenie sprzedaży udziałów lub umowę sprzedaży aktywów, a do tego wyciąg bankowy.',
                    DONATIONS: 'Prześlij potwierdzenie darowizny, pisemne potwierdzenie lub umowę, a do tego wyciąg bankowy.',
                    GRANTS: 'Prześlij decyzję o przyznaniu dotacji, pisemne potwierdzenie lub umowę, a do tego wyciąg bankowy.',
                    LEGAL: 'Prześlij umowę, pisemne potwierdzenie lub umowę sprzedaży aktywów.',
                },
                bankStatementHints: {
                    REVENUE: 'Musi pokazywać otrzymane przychody.',
                    PERSONAL_FUNDING: 'Musi pokazywać wniesione przez Ciebie środki.',
                    BUSINESS_LOAN: 'Musi pokazywać otrzymane środki z kredytu.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Musi pokazywać otrzymane środki z inwestycji.',
                    INVESTMENT_INCOME: 'Musi pokazywać otrzymane dochody z inwestycji.',
                    DONATIONS: 'Musi pokazywać otrzymaną darowiznę.',
                    GRANTS: 'Musi pokazywać otrzymane środki z dotacji.',
                    LEGAL: 'Musi pokazywać otrzymane środki z ugody.',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: 'Prześlij zeznanie podatkowe',
                    AUDITED_FINANCIAL_STATEMENTS: 'Prześlij zbadane sprawozdanie finansowe',
                    BANK_STATEMENT: 'Prześlij wyciąg bankowy',
                    E_COMMERCE_STATEMENTS: 'Prześlij zestawienia e-commerce',
                    INVOICES: 'Prześlij faktury',
                    CONTRACTS: 'Prześlij umowy',
                    PERSONAL_TAX_DECLARATION: 'Prześlij osobiste zeznanie podatkowe',
                    SAVINGS_STATEMENT: 'Prześlij wyciąg z konta oszczędnościowego',
                    PAYSLIP: 'Prześlij odcinek wypłaty',
                    PERSONAL_LOAN_AGREEMENT: 'Prześlij umowę pożyczki osobistej',
                    PERSONAL_INVESTMENT: 'Prześlij zestawienie inwestycji osobistych',
                    ASSET_SALE_AGREEMENT: 'Prześlij umowę sprzedaży aktywów',
                    LOAN_AGREEMENT: 'Prześlij umowę kredytową',
                    EQUITY_AGREEMENT: 'Prześlij umowę inwestycyjną',
                    SUBSCRIPTION_AGREEMENT: 'Prześlij umowę objęcia udziałów',
                    SHARE_SALE_CERTIFICATE: 'Prześlij potwierdzenie sprzedaży udziałów',
                    DONATION_RECEIPTS: 'Prześlij potwierdzenia darowizn',
                    WRITTEN_CONFIRMATION: 'Prześlij pisemne potwierdzenie',
                    GRANT_APPROVAL_LETTER: 'Prześlij decyzję o przyznaniu dotacji',
                },
                documentTypes: {
                    TAX_DOCUMENTS: 'Zeznanie podatkowe',
                    AUDITED_FINANCIAL_STATEMENTS: 'Zbadane sprawozdanie finansowe',
                    BANK_STATEMENT: 'Wyciąg bankowy',
                    E_COMMERCE_STATEMENTS: 'Zestawienia z e-commerce',
                    INVOICES: 'Faktury',
                    CONTRACTS: 'Umowy',
                    PERSONAL_TAX_DECLARATION: 'Osobiste zeznanie podatkowe',
                    SAVINGS_STATEMENT: 'Wyciąg z konta oszczędnościowego',
                    PAYSLIP: 'Odcinek wypłaty',
                    PERSONAL_LOAN_AGREEMENT: 'Umowa pożyczki osobistej',
                    PERSONAL_INVESTMENT: 'Zestawienie inwestycji osobistych',
                    ASSET_SALE_AGREEMENT: 'Umowa sprzedaży aktywów',
                    LOAN_AGREEMENT: 'Umowa kredytowa',
                    EQUITY_AGREEMENT: 'Umowa inwestycyjna',
                    SUBSCRIPTION_AGREEMENT: 'Umowa objęcia udziałów',
                    SHARE_SALE_CERTIFICATE: 'Potwierdzenie sprzedaży udziałów',
                    DONATION_RECEIPTS: 'Potwierdzenia darowizn',
                    WRITTEN_CONFIRMATION: 'Pisemne potwierdzenie',
                    GRANT_APPROVAL_LETTER: 'Decyzja o przyznaniu dotacji',
                },
            },
            terms: {
                title: 'Akceptacja warunków',
                subtitle: 'Zaakceptuj poniższe warunki.',
                certify: 'Oświadczam, że podane przeze mnie informacje są prawdziwe i dokładne.',
                expensifyTerms: `Akceptuję <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">regulamin</a> i <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">politykę prywatności</a> Expensify.`,
                expensifyTermsAccessibilityLabel: 'Akceptuję regulamin i politykę prywatności Expensify.',
                wiseTerms: `Klikając Potwierdź, akceptuję <a href="${CONST.WISE.TERMS_URL}">Warunki korzystania</a> z Wise, wyrażam zgodę na otrzymywanie dokumentów w formie elektronicznej zgodnie z <a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">Polityką komunikacji elektronicznej</a> Wise oraz akceptuję <a href="${CONST.WISE.PRIVACY_URL}">Politykę prywatności</a>.`,
                wiseTermsAccessibilityLabel:
                    'Klikając Potwierdź, akceptuję Warunki korzystania z Wise, wyrażam zgodę na otrzymywanie dokumentów w formie elektronicznej zgodnie z Polityką komunikacji elektronicznej Wise oraz akceptuję Politykę prywatności.',
                error: 'Zaakceptuj wszystkie warunki, aby kontynuować.',
            },
            moreInfoNeeded: {
                headerTitle: 'Potrzebne są dodatkowe informacje',
                title: 'Zweryfikuj dodatkowe informacje',
                subtitle: 'Nasz partner płatniczy potrzebuje bezpośrednio więcej informacji. To zajmie tylko kilka minut.',
            },
            inReview: {
                title: 'W trakcie przeglądu',
                heading: 'Mamy wszystko, czego potrzebujemy.\nWkrótce się odezwiemy!',
                description: 'Większość weryfikacji zajmuje od jednego do dwóch dni. Damy ci znać, gdy będziemy mieć aktualizację.',
                chatWithConcierge: 'Czat z Concierge',
            },
            approved: {title: 'Konto zatwierdzone', heading: 'Zatwierdzone do płatności na całym świecie', description: 'Wypłacaj członkom wynagrodzenie, gdziekolwiek są.'},
            rejected: {title: 'Odrzucono konto bankowe', heading: 'Nasz partner odrzucił twoje konto bankowe', description: 'Porozmawiaj z Concierge, żeby dowiedzieć się więcej.'},
            directDebitRequired: {
                headerTitle: 'Autoryzuj polecenie zapłaty',
                title: 'Autoryzuj polecenie zapłaty',
                subtitle: 'Nasz partner płatniczy potrzebuje twojej zgody na obciążanie tego konta bankowego, gdy wypłacasz globalne zwroty. To powinno zająć tylko minutę.',
                authorizationFailed: 'Nie udało się potwierdzić autoryzacji tego konta bankowego. Spróbuj ponownie.',
            },
        },
        wiseSetupRow: {
            inProgress: {message: 'Konfiguracja globalnych zwrotów kosztów w toku.'},
            inReview: {message: 'Konfiguracja globalnych zwrotów kosztów w trakcie weryfikacji.', action: 'Sprawdź status'},
        },
        wiseGlobalReimbursementsIntro: {
            title: 'Skonfigurować globalne zwroty kosztów?',
            subtitle: 'Płać członkom na całym świecie w ich lokalnej walucie.',
            getStarted: 'Zacznij',
            headerTitle: 'Globalne zwroty kosztów',
            payingReportSubtitle: 'Konta bankowe firmy i pracownika są w różnych walutach.',
            payingMultipleReportsSubtitle: 'Nie udało się opłacić żadnego z tych raportów, ponieważ konta bankowe firmy i pracownika są w różnych walutach.',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `Zapłać z konta x${lastFour}` : 'Zapłać z konta bankowego'),
            description: 'Te raporty nie zostały opłacone z konta bankowego, ponieważ wymagają globalnych zwrotów kosztów. Rozpocznij proces poniżej.',
        },
        wiseGlobalReimbursementsBanner: {title: 'Płać ludziom na całym świecie', subtitle: 'Włącz globalne zwroty wydatków na swoim koncie w USD.'},
        wiseMoreInfoNeeded: 'Potrzeba więcej informacji, aby włączyć globalne zwroty kosztów',
        globalReimbursementsEnabled: 'Włączono globalne zwroty',
        wiseDirectDebitRequired: 'Autoryzuj polecenie zapłaty, aby włączyć globalne zwroty kosztów',
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `Dodaj kartę do ${walletName}`,
        appleWallet: 'Apple Wallet',
        googleWallet: 'Google Wallet',
        digitalWallet: 'portfel cyfrowy',
        digitalWalletCapitalized: 'Portfel cyfrowy',
        approvalNeeded: ({walletName}: {walletName: string}) => `Dodanie karty ${walletName} wymaga twojej akceptacji`,
        review: 'Przegląd',
        confirmHeading: 'Potwierdź swoje żądanie',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) =>
            `Czy chcesz dodać swoją Kartę Expensify (kończącą się na ${lastFourDigits}) do portfela ${walletName}?`,
        deny: 'Odrzuć',
        confirm: 'Potwierdź',
        verifyTitle: 'Potwierdź, że to ty',
        enterSecurityCode: (contactMethod: string) => `Wpisz kod bezpieczeństwa wysłany na ${contactMethod}, aby potwierdzić to żądanie. Powinien dotrzeć w ciągu minuty lub dwóch.`,
        successHeading: 'Sukces!',
        successDescription: ({walletName}: {walletName: string}) => `Twoja karta jest już aktywna do użycia w ${walletName}.`,
        deniedHeading: 'Żądanie odrzucone',
        deniedDescription: ({walletName}: {walletName: string}) => `Twoja karta nie została dodana do twojego portfela ${walletName}.`,
    },
    cardPage: {
        expensifyCard: 'Karta Expensify',
        expensifyTravelCard: 'Karta podróżna Expensify',
        availableSpend: 'Pozostały limit',
        smartLimit: {
            name: 'Inteligentny limit',
            title: (formattedLimit: string) => `Możesz wydać do ${formattedLimit} tą kartą, a limit będzie się odnawiał w miarę zatwierdzania zgłoszonych wydatków.`,
        },
        fixedLimit: {
            name: 'Stały limit',
            title: (formattedLimit: string) => `Możesz wydać do ${formattedLimit} na tej karcie, a następnie zostanie ona dezaktywowana.`,
        },
        monthlyLimit: {
            name: 'Limit miesięczny',
            title: (formattedLimit: string) => `Możesz wydawać do ${formattedLimit} miesięcznie na tej karcie. Limit zostanie zresetowany pierwszego dnia każdego miesiąca kalendarzowego.`,
        },
        virtualCardNumber: 'Numer karty wirtualnej',
        travelCardCvv: 'Kod CVV karty podróżnej',
        physicalCardNumber: 'Numer fizycznej karty',
        physicalCardPin: 'PIN',
        getPhysicalCard: 'Zamów kartę fizyczną',
        reportFraud: 'Zgłoś oszustwo kartą wirtualną',
        reportTravelFraud: 'Zgłoś oszustwo kartą podróżną',
        reviewTransaction: 'Sprawdź transakcję',
        suspiciousBannerTitle: 'Podejrzana transakcja',
        suspiciousBannerDescription: 'Wykryliśmy podejrzane transakcje na Twojej karcie. Stuknij poniżej, aby je sprawdzić.',
        cardLocked: 'Twoja karta jest tymczasowo zablokowana, podczas gdy nasz zespół sprawdza konto Twojej firmy.',
        markTransactionsAsReimbursable: 'Oznacz transakcje jako podlegające zwrotowi',
        markTransactionsDescription: 'Po włączeniu transakcje zaimportowane z tej karty są domyślnie oznaczane jako podlegające zwrotowi.',
        csvCardDescription: 'Import CSV',
        cardDetails: {
            cardNumber: 'Numer karty wirtualnej',
            expiration: 'Wygaśnięcie',
            cvv: 'CVV',
            address: 'Adres',
            reveal: 'Pokaż',
            revealDetails: 'Pokaż szczegóły',
            revealCvv: 'Pokaż kod CVV',
            copyCardNumber: 'Skopiuj numer karty',
            copyCvv: 'Skopiuj CVV',
            updateAddress: 'Zaktualizuj adres',
        },
        cardAddedToWallet: ({platform}: {platform: 'Google' | 'Apple'}) => `Dodano do portfela ${platform}`,
        cardAddedToWalletPage: {
            title: 'Wszystko gotowe!',
            description: 'Twoja karta została dodana do Apple Wallet.',
            firstSupportingText: 'Apple Pay to łatwiejszy sposób płacenia w sklepach, w aplikacjach i online za pomocą iPhone’a, Apple Watch, iPada i Maca.',
            secondSupportingText: 'Używaj Apple Pay wszędzie tam, gdzie widzisz\nte symbole.',
            applePayMark: 'Apple Pay',
            contactlessMark: 'Płatność zbliżeniowa',
            buttonText: 'Rozumiem',
        },
        cardDetailsLoadingFailure: 'Wystąpił błąd podczas wczytywania szczegółów karty. Sprawdź swoje połączenie internetowe i spróbuj ponownie.',
        validateCardTitle: 'Upewnijmy się, że to Ty',
        enterSecurityCode: (contactMethod: string) => `Wpisz kod zabezpieczający wysłany na ${contactMethod}, aby wyświetlić szczegóły karty. Powinien dotrzeć w ciągu minuty lub dwóch.`,
        unexpectedError: 'Wystąpił błąd podczas pobierania szczegółów Twojej karty Expensify. Spróbuj ponownie.',
        cardFraudAlert: {
            confirmButtonText: 'Tak, robię',
            reportFraudButtonText: 'Nie, to nie byłem ja',
            clearedMessage: ({cardLastFour}: {cardLastFour: string}) => `usunął podejrzaną aktywność i ponownie aktywował kartę x${cardLastFour}. Możesz dalej rozliczać wydatki!`,
            deactivatedMessage: ({cardLastFour}: {cardLastFour: string}) => `dezaktywowano kartę kończącą się na ${cardLastFour}`,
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
            }) => `wykryto podejrzaną aktywność na karcie kończącej się na ${cardLastFour}. Czy rozpoznajesz tę transakcję?

${amount} dla ${merchant} - ${date}`,
        },
        setYourPin: 'Ustaw swój PIN.',
        confirmYourPin: 'Potwierdź swój PIN.',
        changeYourPin: 'Wprowadź nowy PIN do swojej karty.',
        confirmYourChangedPin: 'Potwierdź swój nowy PIN.',
        pinMustBeFourDigits: 'PIN musi mieć dokładnie 4 cyfry.',
        invalidPin: 'Wybierz proszę bardziej bezpieczny PIN.',
        pinMismatch: 'Kody PIN nie są takie same. Spróbuj ponownie.',
        revealPin: 'Pokaż PIN',
        hidePin: 'Ukryj PIN',
        pin: 'PIN',
        changePin: 'Zmień PIN',
        pinChanged: 'PIN zmieniony!',
        pinChangedHeader: 'PIN został zmieniony',
        pinChangedDescription: 'Możesz już teraz używać swojego PIN-u.',
        changePinAtATM: 'Zmień swój PIN w dowolnym bankomacie',
        changePinAtATMDescription: 'To jest wymagane w twoim regionie. <concierge-link>Skontaktuj się z Concierge</concierge-link> jeśli masz jakieś pytania.',
        freezeCard: 'Zamroź kartę',
        unfreeze: 'Odmroź',
        unfreezeCard: 'Odmroź kartę',
        askToUnfreeze: 'Poproś o odmrożenie',
        freezeDescription: 'Zamrożonej karty nie można używać do zakupów i transakcji. Możesz ją odmrozić w dowolnym momencie.',
        unfreezeDescription: 'Odmrożenie tej karty ponownie umożliwi zakupy i transakcje. Kontynuuj tylko wtedy, gdy masz pewność, że korzystanie z karty jest bezpieczne.',
        frozen: 'Zamrożona',
        youFroze: ({date}: {date: string}) => `Zamroziłeś tę kartę ${date}.`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person} zamroził(a) tę kartę ${date}.`,
        frozenByAdminPrefix: ({date}: {date: string}) => `Ta karta została zamrożona ${date} przez `,
        frozenByAdminNeedsUnfreezePrefix: 'Ta karta została zamrożona przez ',
        frozenByAdminNeedsUnfreezeSuffix: '. Skontaktuj się z administratorem, aby ją odmrozić.',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `Ta karta została zamrożona przez ${person}. Skontaktuj się z administratorem, aby ją odmrozić.`,
        spendRules: 'Zasady wydatków',
        editSpendRules: 'Edytuj zasady wydatków',
        cardUnblocked: 'Karta odblokowana!',
        cardUnblockedDescription: 'Przy następnych zakupach możesz zostać poproszony(-a) o włożenie karty do czytnika.',
        pinBlocked: 'Twoja karta została zablokowana z powodu błędnego wprowadzenia kodu PIN.',
        unblock: 'Odblokuj',
        unblockCard: 'Odblokuj kartę',
    },
    workflowsPage: {
        workflowTitle: 'Wydatki',
        workflowDescription: 'Skonfiguruj workflow od momentu poniesienia wydatku, łącznie z akceptacją i płatnością.',
        submissionFrequency: 'Zgłoszenia',
        submissionFrequencyDescription: 'Wybierz niestandardowy harmonogram składania wydatków.',
        submissionFrequencyDateOfMonth: 'Dzień miesiąca',
        disableApprovalPromptDescription: 'Wyłączenie zatwierdzania usunie wszystkie istniejące procesy zatwierdzania.',
        addApprovalsTitle: 'Zatwierdzenia',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `wydatki od ${members}, a zatwierdzającym jest ${approvers}`,
        addApprovalButton: 'Dodaj proces akceptacji',
        loadMoreWorkflows: ({count}: {count: number}) => `Załaduj ${count} więcej`,
        editWorkflowAction: 'Edytuj',
        findWorkflow: 'Znajdź przepływ pracy',
        addApprovalTip: 'Domyślny proces pracy ma zastosowanie do wszystkich członków, chyba że istnieje bardziej szczegółowy proces pracy.',
        approver: 'Osoba zatwierdzająca',
        addApprovalsDescription: 'Wymagaj dodatkowej akceptacji przed autoryzacją płatności.',
        makeOrTrackPaymentsTitle: 'Płatności',
        makeOrTrackPaymentsDescription: 'Dodaj upoważnionego płatnika dla płatności dokonywanych w Expensify lub śledź płatności wykonywane gdzie indziej.',
        collectEmployeeBankDetails: 'Zbierz dane konta bankowego',
        collectEmployeeBankDetailsDescription: 'Zbierz dane bankowe członków przestrzeni roboczej, żeby móc im zwracać wydatki poza Expensify.',
        disablePaymentsTitle: 'Wyłączyć płatności?',
        disablePaymentsPrompt: 'To usunie wszystkie twoje ustawienia płatności.',
        businessBankAccountCountries: 'Kraje firmowych kont bankowych',
        businessBankAccountCountriesDescription: 'Pracownicy w tych krajach podają dane do lokalnego przelewu. Wszyscy pozostali podają dane do międzynarodowego przelewu bankowego.',
        businessBankAccountCountriesError: 'Nie udało się zaktualizować krajów zwrotu kosztów. Spróbuj ponownie.',
        customApprovalWorkflowEnabled:
            '<muted-text-label>W tym obszarze roboczym jest włączony niestandardowy proces zatwierdzania. Aby przejrzeć lub zmienić ten proces, skontaktuj się ze swoim <account-manager-link>opiekunem klienta</account-manager-link> lub z <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            '<muted-text-label>W tym obszarze roboczym jest włączony niestandardowy przepływ zatwierdzania. Aby przejrzeć lub zmienić ten przepływ pracy, skontaktuj się z <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        editor: {
            submissionFrequency: 'Wybierz, jak długo Expensify ma czekać, zanim udostępni wydatki bez błędów.',
        },
        frequencyDescription: 'Wybierz, jak często wydatki mają być wysyłane automatycznie, lub ustaw wysyłanie ręczne',
        frequencies: {
            instant: 'Natychmiast',
            weekly: 'Co tydzień',
            monthly: 'Miesięcznie',
            twiceAMonth: 'Dwa razy w miesiącu',
            byTrip: 'Według podróży',
            manually: 'Ręcznie',
            daily: 'Codziennie',
            lastDayOfMonth: 'Ostatni dzień miesiąca',
            lastBusinessDayOfMonth: 'Ostatni dzień roboczy miesiąca',
            ordinals: {
                '1': 'Pierwsza',
                '2': 'Druga',
                '3': 'Trzecia',
                '4': 'Czwarta',
                '5': 'Piąta',
                '6': 'Szósta',
                '7': 'Siódma',
                '8': 'Ósma',
                '9': 'Dziewiąta',
                '10': 'Dziesiąta',
            },
            lastMondayOfMonth: 'Zeszły poniedziałek',
            lastTuesdayOfMonth: 'Zeszły wtorek',
            lastWednesdayOfMonth: 'W zeszłą środę',
            lastThursdayOfMonth: 'W zeszły czwartek',
            lastFridayOfMonth: 'W zeszły piątek',
            lastSaturdayOfMonth: 'W zeszłą sobotę',
            lastSundayOfMonth: 'W ostatnią niedzielę',
        },
        approverInMultipleWorkflows: 'Ten członek należy już do innego procesu zatwierdzania. Wszelkie zmiany wprowadzone tutaj będą widoczne także tam.',
        approverNotWorkspaceMember: 'Ten zatwierdzający nie jest już członkiem tego workspace’u. Wybierz nowego zatwierdzającego albo usuń ten workflow.',
        defaultWorkflowApproverNotWorkspaceMember: 'Ten zatwierdzający nie jest już członkiem tego workspace’u. Wybierz nowego zatwierdzającego.',
        overLimitAmountBelowPreviousApprover: 'Wpisz sumę raportu co najmniej równą sumie poprzedniej osoby zatwierdzającej.',
        overLimitAmountAboveNextApprover: 'Wpisz sumę raportu nie większą niż suma następnej osoby zatwierdzającej.',
        approverCircularReference: (name1: string, name2: string) =>
            `<strong>${name1}</strong> już zatwierdza raporty dla <strong>${name2}</strong>. Wybierz innego zatwierdzającego, aby uniknąć zapętlenia przepływu pracy.`,
        emptyContent: {
            title: 'Brak członków do wyświetlenia',
            expensesFromSubtitle: 'Wszyscy członkowie tego obszaru roboczego już należą do istniejącego obiegu zatwierdzania.',
            approverSubtitle: 'Wszyscy zatwierdzający należą do istniejącego przepływu pracy.',
            bulkApproverSubtitle: 'Żaden akceptujący nie spełnia kryteriów dla wybranych raportów.',
        },
        configureViaProvider: ({provider}: {provider: string}) => `Skonfiguruj przez ${provider}.`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) =>
            `Zatwierdzanie jest zarządzane przez Twoją integrację z ${provider}. Aby zaktualizować swój proces zatwierdzania, przejdź do ustawień połączenia z ${provider}.`,
        goToProviderSettings: ({provider}: {provider: string}) => `Przejdź do ustawień ${provider}`,
        approverFromProvider: ({provider}: {provider: string}) => `od ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `Jeśli raport przekracza ${amount}`,
        finalApprover: 'Ostateczny akceptujący',
        approvalForkTooltip: 'W tym przepływie pracy wystąpił problem. Kliknij, aby wyświetlić.',
        manager: 'Menedżer',
        submitFrequency: 'Częstotliwość przesyłania',
        submitOn: 'Wyślij dnia',
        dayOfTheWeek: 'Dzień tygodnia',
        dayOfTheMonth: 'Dzień miesiąca',
        firstSubmission: 'Pierwsze zgłoszenie',
        secondSubmission: 'Drugie przesłanie',
        submissionDatesOrderError: 'Data pierwszego zgłoszenia musi być wcześniejsza niż data drugiego zgłoszenia',
        daysOfWeek: {monday: 'Poniedziałek', tuesday: 'Wtorek', wednesday: 'Środa', thursday: 'Czwartek', friday: 'Piątek', saturday: 'sobota', sunday: 'Niedziela'},
        frequencySummary: {
            weekly: {
                monday: 'Co tydzień w poniedziałki',
                tuesday: 'Co wtorek',
                wednesday: 'Co tydzień w środy',
                thursday: 'Co tydzień w czwartki',
                friday: 'W każdy piątek',
                saturday: 'Co tydzień w soboty',
                sunday: 'Co tydzień w niedziele',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `Dwa razy w miesiącu, ${firstDay} i ${secondDay}`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `Dwa razy w miesiącu, ${firstDay} dnia i w ostatnim dniu`,
            monthly: ({day}: {day: string}) => `Miesięcznie ${day}. dnia`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: 'Co miesiąc w ostatnim dniu',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: 'Miesięcznie w ostatni dzień roboczy',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'Miesięcznie w ostatni poniedziałek',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'Miesięcznie w ostatni wtorek',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'Miesięcznie w ostatnią środę',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'Miesięcznie w ostatni czwartek',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'Miesięcznie w ostatni piątek',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'Miesięcznie w ostatnią sobotę',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'Miesięcznie w ostatnią niedzielę',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Wydatki są przesyłane od razu po ich utworzeniu',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Raporty są wysyłane po dwóch dniach bez wydatków',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Raporty pozostają w wersji roboczej, dopóki członek ich nie prześle',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Wydatki są wysyłane od razu po utworzeniu.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) =>
                `Raporty są automatycznie wysyłane każdego dnia, zgodnie z <a href="${timezoneLink}">strefą czasową przestrzeni roboczej</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Raporty są automatycznie wysyłane co tydzień, na podstawie <a href="${timezoneLink}">strefy czasowej zespołu</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Raporty są wysyłane automatycznie dwa razy w miesiącu, na podstawie <a href="${timezoneLink}">strefy czasowej przestrzeni roboczej</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Raporty są wysyłane automatycznie co miesiąc, na podstawie <a href="${timezoneLink}">strefy czasowej przestrzeni roboczej</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Raporty są wysyłane po pełnych dwóch dniach bez nowych wydatków.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Raporty pozostają w wersji roboczej, dopóki członek ich nie prześle.',
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: 'Nie udało się zmienić częstotliwości wysyłania. Spróbuj ponownie lub skontaktuj się z pomocą techniczną.',
    },
    workflowsCurrencyConversionFeesPage: {
        title: 'Opłaty za przewalutowanie',
        subtitle: 'Przy zwrocie w innej walucie mogą obowiązywać opłaty za przewalutowanie. Wybierz poniżej, kto zapłaci opłaty. Dotyczy to wyłącznie przewalutowań transgranicznych.',
        companyPays: 'Płaci firma',
        employeePays: 'Płaci pracownik',
        errorMessage: 'Nie udało się zmienić preferencji dotyczącej opłat za przewalutowanie. Spróbuj ponownie lub skontaktuj się z pomocą techniczną.',
    },
    workflowsCreateApprovalsPage: {
        title: 'Potwierdź',
        header: 'Dodaj więcej zatwierdzających lub potwierdź',
        additionalApprover: 'Dodatkowy zatwierdzający',
        submitButton: 'Dodaj proces',
    },
    workflowsEditApprovalsPage: {
        chooseWorkflow: 'Wybierz przepływ pracy',
        createNewWorkflow: 'Utwórz nowy proces',
        memberNewWorkflowHeader: 'Dodaj więcej akceptujących i potwierdź.',
        createNewWorkflowDescription: ({member, approver}: {member: string; approver: string}) => `Dodaj nowy workflow dla ${member}, z ${approver} jako pierwszym zatwierdzającym.`,
        chooseWorkflowDescription: ({approver, member}: {approver: string; member: string}) =>
            `${approver} jest pierwszym zatwierdzającym w więcej niż jednym obiegu. Wybierz ten, do którego ${member} powinien dołączyć.`,
        memberChangeDescription: ({member}: {member: string}) => `Zmiana pierwszego akceptującego przenosi tylko ${member} do innego procesu zatwierdzania.`,
        memberJoinWorkflowDescription: ({member}: {member: string}) => `${member} dołączy do tego przepływu pracy.`,
        memberNewWorkflowDescription: ({member}: {member: string}) => `${member} przejdzie do tego nowego przepływu pracy.`,
        title: 'Edytuj proces zatwierdzania',
        deleteTitle: 'Usuń proces zatwierdzania',
        deletePrompt: 'Czy na pewno chcesz usunąć ten proces zatwierdzania? Wszyscy członkowie będą następnie korzystać z domyślnego procesu.',
        hiddenRoutesTitle: 'Niektóre raporty będą kierowane inaczej',
        hiddenRoutesPrompt:
            'Ten przepływ zatwierdzania został skonfigurowany z osobami zatwierdzającymi, które w zależności od łącznej kwoty raportu przekazują część raportów dalej, do innych zatwierdzających. Zapisanie go spowoduje zachowanie tylko zatwierdzających pokazanych tutaj, więc każdy raport będzie przechodził wyłącznie przez nich.',
    },
    workflowsExpensesFromPage: {
        title: 'Wydatki od',
        header: 'Gdy następujący członkowie przesyłają wydatki:',
        memberAlreadyInWorkflowTitle: 'Członek jest już w procesie',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName} jest już w procesie zatwierdzania, który przesyła do ${approverName}. Dodanie go tutaj przeniesie go do tego procesu.`,
        moveEveryoneToThisWorkflowTitle: 'Przenieś wszystkich do tego przepływu pracy',
        moveEveryoneToThisWorkflowPrompt:
            'Za chwilę przeniesiesz wszystkich do tego nowego schematu zatwierdzania. Zapisanie go spowoduje usunięcie wszystkich innych schematów zatwierdzania. Tej czynności nie da się cofnąć.',
    },
    workflowsApproverPage: {
        genericErrorMessage: 'Nie udało się zmienić osoby zatwierdzającej. Spróbuj ponownie lub skontaktuj się z pomocą techniczną.',
        title: 'Ustaw zatwierdzającego',
        setFirstApprover: 'Ustaw pierwszego zatwierdzającego',
        addApprover: 'Dodaj zatwierdzającego',
        description: 'Ta osoba będzie zatwierdzać wydatki.',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `Kiedy ${approverName} ma zatwierdzać?`,
        always: 'Zawsze',
        overSetAmount: 'Tylko dla raportów powyżej ustalonej kwoty',
        reportTotal: 'Suma raportu',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} zatwierdza tylko raporty powyżej ${amount}.`,
        removeApprover: 'Usuń zatwierdzającego',
        next: 'Dalej',
        enterAmountError: 'Wprowadź prawidłową kwotę',
    },
    workflowsApprovalForkPage: {
        title: 'Rozgałęzienie zatwierdzania',
        description: () => ({
            one: 'Ten proces przejął z Expensify Classic rozgałęzienie w ścieżce zatwierdzania, które różni się od obecnie skonfigurowanego procesu.',
            other: 'Ten proces przejął z Expensify Classic rozgałęzienia w ścieżce zatwierdzania, które różnią się od skonfigurowanego procesu.',
        }),
        forkNumber: ({number}: {number: number}) => `Rozgałęzienie ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> zatwierdza raporty w tym obiegu.`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) =>
            `<strong>${approver}</strong> zatwierdza raporty powyżej ${amount} w tym przepływie pracy.`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> zatwierdza raporty od <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> zatwierdza raporty od <strong>${sender}</strong>.`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> ostatecznie zatwierdza raporty ${range}.` : `<strong>${approver}</strong> ostatecznie zatwierdza raporty.`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> ostatecznie zatwierdza raporty od <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> ostatecznie zatwierdza raporty od <strong>${sender}</strong>.`,
        underAmount: ({amount}: {amount: string}) => `poniżej ${amount}`,
        overAmount: ({amount}: {amount: string}) => `powyżej ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `między ${lowerAmount} a ${upperAmount}`,
        removeFork: 'Usuń rozgałęzienie',
        removeForks: 'Usuń rozgałęzienia',
    },
    workflowsPayerPage: {
        title: 'Upoważniony płatnik',
        genericErrorMessage: 'Nie można było zmienić upoważnionej osoby płacącej. Spróbuj ponownie.',
        admins: 'Administratorzy',
        payer: 'Płatnik',
        paymentAccount: 'Konto płatnicze',
        shareBankAccount: {
            shareTitle: 'Udostępnić dostęp do konta bankowego?',
            shareDescription: ({admin}: {admin: string}) => `Musisz udostępnić dostęp do konta bankowego użytkownikowi ${admin}, aby uczynić go płatnikiem.`,
            validationTitle: 'Konto bankowe oczekuje na walidację',
            validationDescription: ({admin}: {admin: string}) =>
                `Musisz <a href="#">zweryfikować to konto bankowe</a>. Po wykonaniu tej czynności możesz udostępnić dostęp do konta bankowego użytkownikowi ${admin}, aby uczynić go płatnikiem.`,
            errorTitle: 'Nie można zmienić płatnika',
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} nie ma dostępu do tego konta bankowego, więc nie możesz uczynić go płatnikiem. <a href="#">Porozmawiaj z ${owner}</a>, jeśli konto bankowe powinno być współdzielone.`,
        },
    },
    reportFraudPage: {
        title: 'Zgłoś oszustwo kartą wirtualną',
        description: 'Jeśli dane Twojej wirtualnej karty zostały skradzione lub przejęte, trwale dezaktywujemy Twoją obecną kartę i zapewnimy Ci nową wirtualną kartę z nowym numerem.',
        deactivateCard: 'Dezaktywuj kartę',
        reportVirtualCardFraud: 'Zgłoś oszustwo kartą wirtualną',
    },
    reportFraudConfirmationPage: {
        title: 'Zgłoszono oszustwo kartowe',
        description: 'Trwale dezaktywowaliśmy Twoją dotychczasową kartę. Gdy wrócisz do szczegółów karty, będzie tam dostępna nowa wirtualna karta.',
        descriptionCardNotReplaced: 'Twoja karta została trwale dezaktywowana. Skontaktuj się z administratorem, aby wydać nową kartę.',
        buttonText: 'Jasne, dzięki!',
    },
    activateCardPage: {
        activateCard: 'Aktywuj kartę',
        pleaseEnterLastFour: 'Wprowadź ostatnie cztery cyfry swojej karty.',
        activatePhysicalCard: 'Aktywuj kartę fizyczną',
        error: {
            thatDidNotMatch: 'To nie zgadza się z ostatnimi 4 cyframi Twojej karty. Spróbuj ponownie.',
        },
        fillInAllDetails: 'Uzupełnij wszystkie poniższe dane',
    },
    getPhysicalCard: {
        header: 'Zamów kartę fizyczną',
        nameMessage: 'Wpisz swoje imię i nazwisko, ponieważ zostaną one wyświetlone na Twojej karcie.',
        legalName: 'Imię i nazwisko (pełne)',
        legalFirstName: 'Imię (zgodnie z dokumentem tożsamości)',
        legalLastName: 'Nazwisko zgodne z dokumentami',
        phoneMessage: 'Wprowadź swój numer telefonu.',
        phoneNumber: 'Numer telefonu',
        address: 'Adres',
        addressMessage: 'Wprowadź swój adres wysyłki.',
        streetAddress: 'Adres ulicy',
        city: 'Miasto',
        state: 'Stan',
        zipPostcode: 'Kod pocztowy',
        country: 'Kraj',
        confirmMessage: 'Potwierdź poniżej swoje dane.',
        estimatedDeliveryMessage: 'Twoja fizyczna karta dotrze w ciągu 2–3 dni roboczych.',
        next: 'Dalej',
        getPhysicalCard: 'Zamów kartę fizyczną',
        shipCard: 'Wyślij kartę',
    },
    transferAmountPage: {
        transfer: (amount: string) => `Przelew${amount ? ` ${amount}` : ''}`,
        instant: 'Natychmiastowa (karta debetowa)',
        instantSummary: (rate: string, minAmount: string) => `Opłata ${rate}% (minimum ${minAmount})`,
        ach: '1–3 dni robocze (konto bankowe)',
        achSummary: 'Bez opłat',
        whichAccount: 'Które konto?',
        fee: 'Opłata',
        transferSuccess: 'Przelew zakończony sukcesem!',
        transferDetailBankAccount: 'Twoje pieniądze powinny dotrzeć w ciągu najbliższych 1–3 dni roboczych.',
        transferDetailDebitCard: 'Twoje pieniądze powinny dotrzeć natychmiast.',
        failedTransfer: 'Twoje saldo nie jest w pełni rozliczone. Przelej środki na konto bankowe.',
        notHereSubTitle: 'Przelej swoje środki z poziomu strony portfela',
        goToWallet: 'Przejdź do Portfela',
    },
    chooseTransferAccountPage: {
        chooseAccount: 'Wybierz konto',
    },
    paymentMethodList: {
        addPaymentMethod: 'Dodaj metodę płatności',
        addNewDebitCard: 'Dodaj nową kartę debetową',
        addNewBankAccount: 'Dodaj nowe konto bankowe',
        accountLastFour: 'Kończący się na',
        cardLastFour: 'Karta kończąca się na',
        addFirstPaymentMethod: 'Dodaj metodę płatności, aby wysyłać i odbierać płatności bezpośrednio w aplikacji.',
        defaultPaymentMethod: 'Domyślne',
    },
    agentsPage: {
        title: 'Agenci',
        subtitle: `<muted-text>Agenci obsługują za ciebie twoje procesy, dzięki czemu odzyskujesz godziny w ciągu dnia. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Dowiedz się więcej</a>.</muted-text>`,
        findAgent: 'Znajdź agenta',
        deleteAgentsTitle: () => ({
            one: 'Usuń agenta',
            other: 'Usuń agentów',
        }),
        deleteAgentsMessage: () => ({
            one: 'Czy na pewno chcesz usunąć tego agenta? Tej akcji nie można cofnąć.',
            other: 'Czy na pewno chcesz usunąć tych agentów? Tej akcji nie można cofnąć.',
        }),
        newAgent: 'Nowy agent',
        emptyAgents: {
            title: 'Nie utworzono agentów',
            subtitle: `<muted-text><centered-text>Przestań robić wszystko ręcznie. Zamiast tego wydawaj instrukcje agentowi i oszczędzaj mnóstwo czasu. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Dowiedz się więcej</a>.</centered-text></muted-text>`,
        },
        error: {
            genericAdd: 'Wystąpił problem podczas dodawania tego agenta',
            genericUpdate: 'Wystąpił problem z aktualizacją tego agenta',
            updateName: 'Wystąpił problem z aktualizacją imienia i nazwiska tego agenta',
            updatePrompt: 'Wystąpił problem z aktualizacją instrukcji tego agenta',
            updateAvatar: 'Wystąpił problem z aktualizacją awatara tego agenta',
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} zaktualizował(-a) instrukcje tego agenta.\nPoprzednie instrukcje:\n${previousPrompt}\nNowe instrukcje:\n${newPrompt}`,
    newAgentPage: {
        title: 'Nowy agent',
        buildCustomAgent: 'Utwórz własnego agenta',
        orStartWithTemplate: 'Lub zacznij od szablonu:',
        role: 'Agent',
        emptyTemplatesTitle: 'Brak szablonów',
        emptyTemplatesSubtitle: 'Utwórz własnego agenta, aby rozpocząć.',
    },
    addAgentPage: {
        title: 'Utwórz własnego agenta',
        agentName: 'Nazwa agenta',
        instructions: 'Napisz niestandardowe instrukcje',
        createAgent: 'Utwórz agenta',
        editAvatar: 'Zmień awatar',
        defaultAgentName: (displayName: string) => `Agent ${displayName}`,
        defaultPrompt:
            'Dla każdego pobytu w hotelu ustaw opis na miasto, które odwiedziłem.\n\nDla każdego przejazdu rideshare ustaw opis na „Podróż klienta”.\n\nSkomentuj każdy posiłek powyżej 100 USD, pytając, kto uczestniczył.\n\nOznacz każdą transakcję bez paragonu, żebym mógł dodać jeden przed wysłaniem.',
        copilotNote: 'Ten agent zostanie dodany jako Copilot z pełnym dostępem do Twojego konta, aby mógł działać w Twoim imieniu.',
    },
    editAgentPage: {
        title: 'Edytuj agenta',
        agentName: 'Nazwa agenta',
        instructions: 'Napisz własne instrukcje',
        chatWithAgent: 'Czat z agentem',
        viewAgentHistory: 'Zobacz historię agenta',
        copilotIntoAccount: 'Copilot na konto',
        deleteAgent: 'Usuń agenta',
        deleteAgentTitle: 'Usunąć agenta?',
        deleteAgentMessage: 'Czy na pewno chcesz usunąć tego agenta? Tej akcji nie można cofnąć.',
    },
    editAgentAvatarPage: {title: 'Edytuj awatar'},
    editAgentNamePage: {title: 'Nazwa agenta'},
    editAgentPromptPage: {title: 'Napisz własne instrukcje', error: {emptyPrompt: 'Wprowadź instrukcje dla swojego agenta.'}},
    expenseRulesPage: {
        title: 'Reguły wydatków',
        findRule: 'Znajdź regułę',
        emptyRules: {title: 'Nie ma jeszcze żadnych zasad', subtitle: 'Dodaj regułę, aby zautomatyzować raportowanie wydatków.'},
        changes: {
            billableUpdate: (value: boolean) => `Zaktualizuj wydatek ${value ? 'rozliczalny' : 'niepodlegające fakturowaniu'}`,
            categoryUpdate: (value: string) => `Zaktualizuj kategorię na „${value}”`,
            commentUpdate: (value: string) => `Zaktualizuj opis na „${value}”`,
            merchantUpdate: (value: string) => `Zaktualizuj sprzedawcę na „${value}”`,
            reimbursableUpdate: (value: boolean) => `Zaktualizuj wydatek ${value ? 'podlegające zwrotowi' : 'bez zwrotu kosztów'}`,
            tagUpdate: (value: string) => `Zaktualizuj znacznik na „${value}”`,
            taxUpdate: (value: string) => `Zaktualizuj stawkę podatku na „${value}”`,
            billable: (value: boolean) => `wydatek ${value ? 'rozliczalny' : 'niepodlegające fakturowaniu'}`,
            category: (value: string) => `kategoria na „${value}”`,
            comment: (value: string) => `opis na „${value}”`,
            merchant: (value: string) => `sprzedawcę na „${value}”`,
            reimbursable: (value: boolean) => `wydatek ${value ? 'podlegające zwrotowi' : 'bez zwrotu kosztów'}`,
            tag: (value: string) => `oznacz jako „${value}”`,
            tax: (value: string) => `stawka podatku na „${value}”`,
            report: (value: string) => `dodaj do raportu o nazwie „${value}”`,
        },
        newRule: 'Nowa reguła',
        addRule: {
            title: 'Dodaj regułę',
            expenseContains: 'Jeśli wydatek zawiera:',
            applyUpdates: 'Następnie zastosuj te aktualizacje:',
            merchantHint: 'Wpisz . , aby utworzyć regułę, która będzie miała zastosowanie do wszystkich sprzedawców',
            addToReport: 'Dodaj do raportu o nazwie',
            createReport: 'Utwórz raport w razie potrzeby',
            applyToExistingExpenses: 'Zastosuj do istniejących niewysłanych wydatków',
            confirmError: 'Wprowadź sprzedawcę i zastosuj co najmniej jedną zmianę',
            confirmErrorMerchant: 'Wprowadź sprzedawcę',
            confirmErrorUpdate: 'Zastosuj co najmniej jedną aktualizację',
            saveRule: 'Zapisz regułę',
        },
        editRule: {
            title: 'Edytuj regułę',
        },
        deleteRule: {
            deleteSingle: 'Usuń regułę',
            deleteMultiple: 'Usuń reguły',
            deleteSinglePrompt: 'Czy na pewno chcesz usunąć tę regułę?',
            deleteMultiplePrompt: 'Czy na pewno chcesz usunąć te reguły?',
        },
        subtitle: 'Te zasady będą miały zastosowanie do Twoich wydatków.',
    },
    preferencesPage: {
        appSection: {
            title: 'Preferencje aplikacji',
        },
        distanceSection: {title: 'Preferencje dotyczące odległości'},
        testSection: {
            title: 'Preferencje testów',
            subtitle: 'Ustawienia pomocne przy debugowaniu i testowaniu aplikacji na środowisku staging.',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: 'Otrzymuj istotne aktualizacje funkcji i wiadomości od Expensify',
        muteAllSounds: 'Wycisz wszystkie dźwięki z Expensify',
    },
    priorityModePage: {
        priorityMode: 'Tryb priorytetowy',
        explainerText: 'Wybierz, czy #skupić się tylko na nieprzeczytanych i przypiętych czatach, czy wyświetlać wszystko, z najnowszymi i przypiętymi czatami na górze.',
        priorityModes: {
            default: {
                label: 'Najnowsze',
                description: 'Pokaż wszystkie czaty posortowane od najnowszych',
            },
            gsd: {
                label: '#skupienie',
                description: 'Pokaż tylko nieprzeczytane posortowane alfabetycznie',
            },
        },
    },
    focusModeUpdateModal: {
        title: 'Witaj w trybie #focus!',
        prompt: (priorityModePageUrl: string) =>
            `Bądź na bieżąco, widząc tylko nieprzeczytane czaty lub czaty wymagające twojej uwagi. Spokojnie, możesz to zmienić w dowolnym momencie w <a href="${priorityModePageUrl}">ustawieniach</a>.`,
    },
    inboxTabs: {
        all: 'Wszystko',
        todo: 'Zadania do wykonania',
        unread: 'Nieprzeczytane',
        markAllAsRead: 'Oznacz wszystkie jako przeczytane',
        markAllAsReadConfirmationPrompt: 'Czy na pewno chcesz oznaczyć wszystkie czaty jako przeczytane?',
        markAllTodosAsReadConfirmationPrompt: 'Czy na pewno chcesz oznaczyć wszystkie czaty do zrobienia jako przeczytane?',
    },
    reportDetailsPage: {
        inWorkspace: (policyName: string) => `w ${policyName}`,
        generatingPDF: 'Wygeneruj PDF',
        waitForPDF: 'Poczekaj, aż wygenerujemy plik PDF.',
        errorPDF: 'Wystąpił błąd podczas próby wygenerowania Twojego pliku PDF',
        successPDF: 'Twój plik PDF został wygenerowany! Jeśli nie pobrał się automatycznie, użyj przycisku poniżej.',
        goToRoom: 'Przejdź do pokoju',
    },
    reportDescriptionPage: {
        roomDescription: 'Opis pokoju',
        roomDescriptionOptional: 'Opis pokoju (opcjonalnie)',
        explainerText: 'Ustaw własny opis pokoju.',
    },
    groupChat: {
        lastMemberTitle: 'Uwaga!',
        lastMemberWarning: 'Ponieważ jesteś ostatnią osobą w tym czacie, wyjście spowoduje, że stanie się on niedostępny dla wszystkich członków. Czy na pewno chcesz opuścić czat?',
        defaultReportName: (displayName: string) => `Czat grupowy ${displayName}`,
    },
    languagePage: {
        language: 'Język',
        aiGenerated: 'Tłumaczenia dla tego języka są generowane automatycznie i mogą zawierać błędy.',
    },
    themePage: {
        theme: 'Motyw',
        themes: {
            dark: {
                label: 'Ciemny',
            },
            light: {
                label: 'Jasny',
            },
            system: {
                label: 'Użyj ustawień urządzenia',
            },
        },
        highContrastMode: 'Tryb wysokiego kontrastu',
        enableHighContrast: 'Włącz wysoki kontrast',
        disableHighContrast: 'Wyłącz wysoki kontrast',
        chooseThemeBelowOrSync: 'Wybierz motyw poniżej lub zsynchronizuj z ustawieniami urządzenia.',
    },
    termsOfUse: {
        terms: `<muted-text-xs>Logując się, wyrażasz zgodę na <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Warunki korzystania z usługi</a> oraz <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Prywatność</a>.</muted-text-xs>`,
        license: `Usługę przekazu pieniężnego świadczy ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} (NMLS ID:2017010) na podstawie swoich <a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">licencji</a>.`,
    },
    validateCodeForm: {
        securityCodeNotReceived: 'Nie otrzymałeś(-aś) kodu zabezpieczającego?',
        avoidScamsMessage: '<strong>Unikaj oszustw. Nie udostępniaj nikomu swojego kodu.</strong> Nasz zespół nigdy nie zadzwoni, nie wyśle SMS-a ani e-maila z prośbą o ten kod.',
        enterAuthenticatorCode: 'Wprowadź swój kod z aplikacji uwierzytelniającej',
        enterRecoveryCode: 'Wprowadź swój kod odzyskiwania',
        requiredWhen2FAEnabled: 'Wymagane, gdy włączone jest 2FA',
        requestNewCode: ({timeRemaining}: {timeRemaining: string}) => `Poproś o nowy kod za <a>${timeRemaining}</a>`,
        requestNewCodeAfterErrorOccurred: 'Poproś o nowy kod',
        timeRemainingAnnouncement: ({count}: {count: number}) => ({
            one: 'Pozostały czas: 1 sekunda',
            few: `Pozostały czas: ${count} sekundy`,
            many: `Pozostały czas: ${count} sekund`,
            other: `Pozostały czas: ${count} sekundy`,
        }),
        timeExpiredAnnouncement: 'Czas minął',
        error: {
            pleaseFillSecurityCode: 'Wpisz swój kod bezpieczeństwa',
            tooManyAttempts: 'Za dużo prób. Spróbuj ponownie później.',
            incorrectSecurityCode: 'Nieprawidłowy lub nieważny kod zabezpieczający. Spróbuj ponownie albo poproś o nowy kod.',
            pleaseFillTwoFactorAuth: 'Wprowadź swój kod uwierzytelniania dwuskładnikowego',
        },
        requestNewCodeAccessibilityLabel: ({count}: {count: number}) => ({
            one: 'Poproś o nowy kod za 1 sekundę',
            few: `Poproś o nowy kod za ${count} sekundy`,
            many: `Poproś o nowy kod za ${count} sekund`,
            other: `Poproś o nowy kod za ${count} sekundy`,
        }),
    },
    passwordForm: {
        pleaseFillOutAllFields: 'Proszę wypełnić wszystkie pola',
        pleaseFillPassword: 'Wprowadź swoje hasło',
        pleaseFillTwoFactorAuth: 'Wprowadź swój kod dwuskładnikowy',
        enterYourTwoFactorAuthenticationCodeToContinue: 'Wprowadź swój kod uwierzytelniania dwuskładnikowego, aby kontynuować',
        forgot: 'Zapomniałeś(-aś)?',
        requiredWhen2FAEnabled: 'Wymagane, gdy włączone jest 2FA',
        error: {
            incorrectPassword: 'Nieprawidłowe hasło. Spróbuj ponownie.',
            incorrectLoginOrPassword: 'Nieprawidłowy login lub hasło. Spróbuj ponownie.',
            incorrect2fa: 'Nieprawidłowy kod uwierzytelniania dwuskładnikowego. Spróbuj ponownie.',
            twoFactorAuthenticationEnabled: 'Masz włączone uwierzytelnianie dwuskładnikowe (2FA) na tym koncie. Zaloguj się, używając adresu e-mail lub numeru telefonu.',
            invalidLoginOrPassword: 'Nieprawidłowy login lub hasło. Spróbuj ponownie lub zresetuj swoje hasło.',
            unableToResetPassword:
                'Nie udało nam się zmienić Twojego hasła. Prawdopodobnie stało się tak z powodu wygasłego linku do resetowania hasła w starym e-mailu resetującym hasło. Wysłaliśmy Ci nowy link, abyś mógł/mogła spróbować ponownie. Sprawdź swoją skrzynkę odbiorczą i folder spamu; wiadomość powinna dotrzeć w ciągu kilku minut.',
            noAccess: 'Nie masz dostępu do tej aplikacji. Dodaj swoją nazwę użytkownika GitHub, aby uzyskać dostęp.',
            accountLocked: 'Twoje konto zostało zablokowane po zbyt wielu nieudanych próbach logowania. Spróbuj ponownie za 1 godzinę.',
            fallback: 'Coś poszło nie tak. Spróbuj ponownie później.',
        },
    },
    loginForm: {
        phoneOrEmail: 'Telefon lub e-mail',
        error: {
            invalidFormatEmailLogin: 'Wprowadzony adres e-mail jest nieprawidłowy. Popraw jego format i spróbuj ponownie.',
            agentSignInBlocked: 'Na konta agenta nie można logować się bezpośrednio. Żeby korzystać z agenta, zaloguj się na własne konto i uzyskaj do niego dostęp przez Copilota.',
        },
        cannotGetAccountDetails: 'Nie udało się pobrać szczegółów konta. Poczekaj kilka minut i spróbuj ponownie.',
        loginForm: 'Formularz logowania',
        notYou: (user: string) => `To nie ${user}?`,
    },
    onboarding: {
        welcome: 'Witamy!',
        welcomeSignOffTitleManageTeam: 'Gdy ukończysz powyższe zadania, będziemy mogli poznać więcej funkcji, takich jak przepływy akceptacji i reguły!',
        welcomeSignOffTitle: 'Miło cię poznać!',
        getStarted: 'Rozpocznij',
        whatsYourName: 'Jak masz na imię?',
        peopleYouMayKnow: 'Sprawdź, czy twój zespół jest w Expensify',
        workspaceYouMayJoin: (domain: string, email: string) => `Wpisz kod wysłany na adres ${email}, żeby sprawdzić, czy ktoś z ${domain} ma przestrzeń roboczą, do której możesz dołączyć.`,
        joinAWorkspace: 'Dołącz do przestrzeni roboczej',
        listOfWorkspaces: 'Oto lista przestrzeni roboczych, do których możesz dołączyć.',
        skipForNow: 'Pomiń na razie',
        workspaceMemberList: ({count, policyOwner}: {count: number; policyOwner: string}) => ({
            one: `1 członek • ${policyOwner}`,
            few: `${count} członkowie • ${policyOwner}`,
            many: `${count} członków • ${policyOwner}`,
            other: `${count} członka • ${policyOwner}`,
        }),
        whereYouWork: 'Gdzie pracujesz?',
        errorSelection: 'Wybierz opcję, aby przejść dalej',
        purpose: {
            title: 'Co chcesz dzisiaj zrobić?',
            errorContinue: 'Naciśnij „Dalej”, żeby dokończyć konfigurację',
            errorBackButton: 'Dokończ pytania konfiguracyjne, żeby zacząć korzystać z aplikacji',
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: 'Dołącz do firmowej przestrzeni roboczej',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: 'Przesyłaj wydatki do mojego pracodawcy',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: 'Zarządzaj wydatkami mojego zespołu',
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: 'Śledź wydatki mojej firmy',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: 'Porządkuj moje wydatki osobiste',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: 'Coś innego',
        },
        personalTrackGoal: {
            title: 'Co chcesz śledzić?',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: 'Koszty związane z nieruchomością inwestycyjną',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: 'Wydatki domowe',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: 'Wydatki na projekty poboczne',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: 'Coś innego',
            somethingElsePlaceholder: 'Co śledzisz?',
        },
        employees: {
            title: 'Ilu masz pracowników?',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1–4 pracowników',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5–9 pracowników',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10–50 pracowników',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51–100 pracowników',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: '101–1 000 pracowników',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: 'Ponad 1000 pracowników',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5–10 pracowników',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1–10 pracowników',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11–50 pracowników',
        },
        accounting: {
            title: 'Czy korzystasz z jakiegoś oprogramowania księgowego?',
            otherAccountingSoftware: 'Nazwa oprogramowania',
            soon: 'Wkrótce',
            waitlistNotice: 'Kontynuując, dołączasz do listy oczekujących. Concierge wyśle Ci wiadomość, gdy ta integracja będzie gotowa.',
            unsupportedTitle: (software: string) => `Nie obsługujemy jeszcze „${software}”`,
            unsupportedSubtitle: 'Użyj przycisku poniżej, a rozważymy dodanie obsługi w przyszłości',
            confirmSoftware: (software: string) => `Tak, używam „${software}”`,
        },
        interestedFeatures: {
            title: 'Wybierz funkcje, których potrzebujesz',
            featuresAlreadyEnabled: 'W Twojej przestrzeni roboczej są już włączone następujące funkcje:',
            featureYouMayBeInterestedIn: 'Włącz dodatkowe funkcje, które mogą Cię zainteresować:',
        },
        error: {
            requiredFirstName: 'Podaj swoje imię, aby kontynuować',
        },
        workEmail: {
            title: 'Jaki jest Twój służbowy adres e-mail?',
            subtitle: 'Expensify działa najlepiej, gdy podłączysz swój służbowy adres e‑mail.',
            explanationModal: {
                descriptionOne: 'Przekaż na adres receipts@expensify.com do zeskanowania',
                descriptionTwo: 'Dołącz do swoich współpracowników, którzy już korzystają z Expensify',
                descriptionThree: 'Ciesz się bardziej spersonalizowanym doświadczeniem',
            },
            addWorkEmail: 'Dodaj służbowy e‑mail',
        },
        workEmailValidation: {
            title: 'Zweryfikuj służbowy adres e-mail',
            securityCodeSent: (workEmail: string | undefined) => `Wpisz kod zabezpieczający wysłany na adres ${workEmail}. Powinien dotrzeć w ciągu minuty lub dwóch.`,
        },
        workEmailValidationError: {
            publicEmail: 'Wpisz poprawny służbowy adres e‑mail z prywatnej domeny, np. mitch@company.com',
            sameAsSignupEmail: 'Podaj inny adres e-mail niż ten, którego użyłeś przy rejestracji',
            offline: 'Nie mogliśmy dodać Twojego służbowego adresu e‑mail, ponieważ wydajesz się być offline',
        },
        mergeBlockScreen: {
            title: 'Nie udało się dodać służbowego adresu e-mail',
            subtitle: (workEmail: string | undefined) => `Nie udało się dodać ${workEmail}. Spróbuj ponownie później w Ustawieniach lub porozmawiaj z Concierge, aby uzyskać pomoc.`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) => `Zaloguj się przy użyciu ${workEmail} i połącz to konto w Ustawienia konta > Zabezpieczenia > Scal konta.`,
            workAccountClosedSubtitle:
                'Konto służbowe powiązane z tym adresem e‑mail jest zamknięte. Skontaktuj się z administratorem w swojej firmie, żeby je ponownie aktywować, albo zarejestruj się przy użyciu innego adresu e‑mail.',
            domainControlledSubtitle: (workEmail: string | undefined) => `${workEmail} to login kontrolowany przez domenę dla istniejącego konta Expensify.`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `Zrób [jazdę próbną](${testDriveURL})`,
                description: ({testDriveURL}) => `[Weź krótką wycieczkę po produkcie](${testDriveURL}), aby zobaczyć, dlaczego Expensify jest najszybszym sposobem rozliczania wydatków.`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `Zrób [jazdę próbną](${testDriveURL})`,
                description: ({testDriveURL}) => `Wypróbuj nas w ramach [jazdy próbnej](${testDriveURL}) i zapewnij swojemu zespołowi *3 miesiące Expensify za darmo!*`,
            },
            addExpenseApprovalsTask: {
                title: 'Dodaj zatwierdzanie wydatków',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *Dodaj akceptacje wydatków*, aby przeglądać wydatki swojego zespołu i trzymać je pod kontrolą.

                        Oto jak to zrobić:

                        1. Przejdź do *Przestrzenie robocze*.
                        2. Wybierz swoją przestrzeń roboczą.
                        3. Kliknij *Więcej funkcji*.
                        4. Włącz *Workflowy*.
                        5. Przejdź do *Workflowy* w edytorze przestrzeni roboczej.
                        6. Włącz *Akceptacje*.
                        7. Zostaniesz ustawiony jako akceptujący wydatki. Możesz zmienić tę osobę na dowolnego administratora po zaproszeniu zespołu.

                        [Przejdź do dodatkowych funkcji](${workspaceMoreFeaturesLink}).`),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[Utwórz](${workspaceConfirmationLink}) przestrzeń roboczą`,
                description: 'Utwórz przestrzeń roboczą i skonfiguruj ustawienia z pomocą swojego opiekuna klienta!',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `Utwórz [workspace](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *Utwórz workspace*, aby śledzić wydatki, skanować paragony, czatować i nie tylko.

                        1. Kliknij *Workspaces* > *New workspace*.

                        *Twój nowy workspace jest gotowy!* [Zobacz go](${workspaceSettingsLink}).`),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `Skonfiguruj [kategorie](${workspaceCategoriesLink})`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *Skonfiguruj kategorie*, aby Twój zespół mógł kategoryzować wydatki i ułatwić raportowanie.

                        1. Kliknij *Workspaces*.
                        2. Wybierz swoją przestrzeń roboczą.
                        3. Kliknij *Categories*.
                        4. Wyłącz wszystkie kategorie, których nie potrzebujesz.
                        5. Dodaj własne kategorie w prawym górnym rogu.

                        [Przejdź do ustawień kategorii w środowisku pracy](${workspaceCategoriesLink}).
                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: 'Utwórz wydatek',
                description: Str.dedent(`
                    *Utwórz wydatek*, wprowadzając kwotę lub skanując paragon.


                    1. Kliknij przycisk *+*.
                    2. Wybierz *Utwórz wydatek*.
                    3. Wprowadź kwotę lub zeskanuj paragon.
                    4. Dodaj adres e-mail lub numer telefonu swojego przełożonego.
                    5. Kliknij *Utwórz*.

                    I gotowe!
                `),
            },
            adminSubmitExpenseTask: {
                title: 'Utwórz wydatek',
                description: Str.dedent(`
                    *Utwórz wydatek*, wpisując kwotę lub skanując paragon.


                    1. Kliknij przycisk *+*.
                    2. Wybierz *Utwórz wydatek*.
                    3. Wpisz kwotę lub zeskanuj paragon.
                    4. Potwierdź szczegóły.
                    5. Kliknij *Utwórz*.

                    I gotowe!
                `),
            },
            trackExpenseTask: {
                title: 'Śledź wydatek',
                description: Str.dedent(`
                    *Śledź wydatek* w dowolnej walucie, niezależnie od tego, czy masz paragon, czy nie.

                    1. Kliknij przycisk *+*.
                    2. Wybierz *Utwórz wydatek*.
                    3. Wprowadź kwotę lub zeskanuj paragon.
                    4. Wybierz swoją *przestrzeń osobistą*.
                    5. Kliknij *Utwórz*.

                    I gotowe! Tak, to naprawdę takie proste.
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `Połącz${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : 'do'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'twój' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        Połącz ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'twój' : 'do'} ${integrationName}, aby automatycznie kategoryzować wydatki i synchronizować dane, co znacznie ułatwi zamknięcie miesiąca.

                        1. Kliknij *Workspaces*.
                        2. Wybierz swoją przestrzeń roboczą.
                        3. Kliknij *Połączenia*.
                        4. Znajdź ${integrationName}.
                        5. Kliknij *Connect*.

                        [Przejdź do księgowości](${workspaceAccountingLink}).
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `Połącz [swoje karty firmowe](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        Podłącz karty, które już masz, aby automatycznie importować transakcje, dopasowywać paragony i uzgadniać wydatki.

                        1. Kliknij *Workspaces*.
                        2. Wybierz swoją przestrzeń roboczą.
                        3. Kliknij *Company cards*.
                        4. Postępuj zgodnie z instrukcjami, aby podłączyć swoje karty.

                        [Przejdź do kart firmowych](${corporateCardLink}).`),
            },
            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `Zaproś [swój zespół](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Zaproś swój zespół* do Expensify, aby mógł zacząć śledzić wydatki już dziś.

                        1. Kliknij *Workspaces*.
                        2. Wybierz swoją przestrzeń roboczą.
                        3. Kliknij *Members* > *Invite member*.
                        4. Wpisz adresy e-mail lub numery telefonów.
                        5. Dodaj własną wiadomość z zaproszeniem, jeśli chcesz!

                        [Przejdź do członków workspace](${workspaceMembersLink}).
                    `),
            },
            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `Skonfiguruj [kategorie](${workspaceCategoriesLink}) i [tagi](${workspaceTagsLink})`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *Skonfiguruj kategorie i tagi*, aby Twój zespół mógł oznaczać wydatki dla łatwego raportowania.

                        Zaimportuj je automatycznie, [łącząc swój program księgowy](${workspaceAccountingLink}), lub skonfiguruj je ręcznie w [ustawieniach przestrzeni roboczej](${workspaceCategoriesLink}).`),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `Skonfiguruj [tagi](${workspaceTagsLink})`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        Używaj tagów, aby dodać dodatkowe szczegóły wydatków, takie jak projekty, klienci, lokalizacje i działy. Jeśli potrzebujesz wielu poziomów tagów, możesz przejść na plan Control.

                        1. Kliknij *Workspaces*.
                        2. Wybierz swoją przestrzeń roboczą.
                        3. Kliknij *More features*.
                        4. Włącz *Tags*.
                        5. Przejdź do *Tags* w edytorze przestrzeni roboczej.
                        6. Kliknij *+ Add tag*, aby utworzyć własne.

                        [Przejdź do opcji „More features”](${workspaceMoreFeaturesLink}).

                    `),
            },
            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `Zaproś swojego [księgowego](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Zaproś swoją księgową / swojego księgowego* do współpracy w przestrzeni roboczej i zarządzania wydatkami firmowymi.

                        1. Kliknij *Przestrzenie robocze*.
                        2. Wybierz swoją przestrzeń roboczą.
                        3. Kliknij *Członkowie*.
                        4. Kliknij *Zaproś członka*.
                        5. Wpisz adres e-mail swojej księgowej / swojego księgowego.

                        [Zaproś swoją księgową / swojego księgowego teraz](${workspaceMembersLink}).`),
            },
            startChatTask: {
                title: 'Rozpocznij czat',
                description: Str.dedent(`
                    *Rozpocznij czat* z dowolną osobą, używając jej adresu e-mail lub numeru telefonu.

                    1. Kliknij przycisk *+*.
                    2. Wybierz *Rozpocznij czat*.
                    3. Wpisz adres e-mail lub numer telefonu.

                    Jeśli nie korzystają jeszcze z Expensify, zaproszenie zostanie wysłane automatycznie.

                    Każdy czat zostanie też wysłany jako e-mail lub SMS, na który mogą odpowiedzieć bezpośrednio.
                `),
            },
            splitExpenseTask: {
                title: 'Podziel wydatki',
                description: Str.dedent(`
                    *Podziel wydatki* z jedną lub większą liczbą osób.

                    1. Kliknij przycisk *+*.
                    2. Wybierz *Rozpocznij czat*.
                    3. Wpisz adresy e‑mail lub numery telefonów.
                    4. Kliknij szary przycisk *+* na czacie > *Podziel wydatek*.
                    5. Utwórz wydatek, wybierając *Ręcznie*, *Skanuj* lub *Dystans*.

                    Możesz dodać więcej szczegółów, jeśli chcesz, albo po prostu go wyślij. Odzyskaj swoje pieniądze!
                `),
            },
            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `Sprawdź swoje [ustawienia przestrzeni roboczej](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        Oto jak przejrzeć i zaktualizować ustawienia swojego przestrzeni roboczej:
                        1. Kliknij Przestrzenie robocze.
                        2. Wybierz swoją przestrzeń roboczą.
                        3. Przejrzyj i zaktualizuj ustawienia.
                        [Przejdź do swojej przestrzeni roboczej.](${workspaceSettingsLink})`),
            },
            createReportTask: {
                title: 'Utwórz swój pierwszy raport',
                description: Str.dedent(`
                    Oto jak utworzyć raport:

                    1. Kliknij przycisk *+*.
                    2. Wybierz *Utwórz raport*.
                    3. Kliknij *Dodaj wydatek*.
                    4. Dodaj swój pierwszy wydatek.

                    I gotowe!
                `),
            },
            addWorkEmailTask: {
                title: 'Dodaj swój służbowy e‑mail',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. Otwórz [Dodaj służbowy e‑mail](${workEmailLink}).
                        2. Wpisz swój służbowy adres e‑mail.
                        3. Wpisz kod, który ci wyślemy e‑mailem.
                        4. Wybierz przestrzeń roboczą, do której chcesz dołączyć, albo kliknij *Poproś o dołączenie*, żeby wysłać prośbę do właściciela przestrzeni roboczej.
                    `),
            },
            validateEmailTask: {
                title: 'Zweryfikuj swój e-mail',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. Otwórz [Zweryfikuj swoje konto](${validateEmailLink}).
                        2. Wpisz kod, który wysłaliśmy na adres ${workEmail}.
                        3. Wybierz przestrzeń roboczą, do której chcesz dołączyć, albo kliknij *Poproś o dołączenie*, żeby wysłać prośbę do właściciela przestrzeni roboczej.
                    `),
            },
            joinWorkspaceTask: {
                title: 'Dołącz do przestrzeni roboczej swojej firmy',
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. Otwórz [Dołącz do przestrzeni roboczej](${joinWorkspaceLink}).
                        2. Znajdź swój zespół na liście. Przy każdym widać jego właściciela i liczbę osób, zaczynając od największych. Kliknij *Pokaż więcej*, jeśli nie widzisz swojego.
                        3. Kliknij *Dołącz teraz* lub *Poproś o dołączenie*, jeśli wymagana jest akceptacja administratora.
                    `),
            },
        } satisfies Record<string, Pick<OnboardingTask, 'title' | 'description'>>,
        testDrive: {
            name: ({testDriveURL}: {testDriveURL?: string}) => (testDriveURL ? `Zrób [jazdę próbną](${testDriveURL})` : 'Wypróbuj wersję testową'),
            embeddedDemoIframeTitle: 'Jazda próbna',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: 'Otrzymanie zwrotu jest tak proste jak wysłanie wiadomości. Omówmy podstawy.',
            onboardingPersonalSpendMessage: 'Oto jak w kilku kliknięciach śledzić swoje wydatki.',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # Twój bezpłatny okres próbny właśnie się rozpoczął! Skonfigurujmy wszystko.
                        👋 Cześć, jestem Twoim opiekunem konta w Expensify. Utworzyłem już przestrzeń roboczą, która pomoże Ci zarządzać paragonami i wydatkami Twojego zespołu. Aby jak najlepiej wykorzystać 30-dniowy bezpłatny okres próbny, po prostu wykonaj poniższe kroki konfiguracji!
                    `)
                    : Str.dedent(`
                        # Twój bezpłatny okres próbny się rozpoczął! Skonfigurujmy wszystko.
                        👋 Cześć, jestem twoim opiekunem konta Expensify. Teraz, gdy utworzyłeś przestrzeń roboczą, jak najlepiej wykorzystaj swój 30-dniowy bezpłatny okres próbny, wykonując poniższe kroki!
                    `),
            onboardingTrackWorkspaceMessage: 'Aby jak najlepiej wykorzystać bezpłatny 30‑dniowy okres próbny, wykonaj pozostałe kroki poniżej:',
            onboardingChatSplitMessage: 'Dziel się rachunkami ze znajomymi tak łatwo, jak wysyłasz wiadomość. Oto jak to działa.',
            onboardingAdminMessage: 'Dowiedz się, jak zarządzać przestrzenią roboczą swojego zespołu jako administrator i rozliczać własne wydatki.',
            onboardingTestDriveReceiverMessage: '*Masz 3 miesiące za darmo! Zacznij poniżej.*',
            onboardingJoinWorkspaceAddWorkEmailMessage:
                'Ponieważ chcesz dołączyć do firmowego obszaru roboczego, nie utworzyłem żadnego dla ciebie. Dodaj swój służbowy e‑mail, a sprawdzę, do których obszarów roboczych w twojej firmie możesz dołączyć.',
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `Ponieważ chcesz dołączyć do przestrzeni roboczej swojej firmy, nie utworzyłem żadnej dla ciebie. Zweryfikuj swój e‑mail, a ja sprawdzę, do których przestrzeni roboczych w domenie ${companyDomain} możesz dołączyć.`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `Ponieważ chcesz dołączyć do firmowego workspace'u, nie utworzyłem nowego dla ciebie. Twój zespół w ${companyDomain} jest już w Expensify. [Zobacz workspace'y, do których możesz dołączyć.](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage:
                'Wygląda na to, że w twojej firmie nie ma żadnych przestrzeni roboczych, do których możesz dołączyć. Skontaktuj się ze swoim administratorem i poproś go o zaproszenie cię do jego przestrzeni roboczej.',
        },
        workspace: {
            title: 'Zachowaj porządek dzięki przestrzeni roboczej',
            subtitle: 'Odblokuj zaawansowane narzędzia, które uproszczą zarządzanie wydatkami — wszystko w jednym miejscu. Dzięki przestrzeni roboczej możesz:',
            explanationModal: {
                descriptionOne: 'Śledź i porządkuj paragony',
                descriptionTwo: 'Kategoryzuj i taguj wydatki',
                descriptionThree: 'Twórz i udostępniaj raporty',
            },
            price: (price?: string) => `Wypróbuj za darmo przez 30 dni, a potem przejdź na wyższy plan za jedyne <strong>${price ?? '5 USD'}/użytkownika/miesiąc</strong>.`,
            createWorkspace: 'Utwórz przestrzeń roboczą',
        },
        confirmWorkspace: {
            title: 'Potwierdź przestrzeń roboczą',
            subtitle: 'Utwórz przestrzeń roboczą, aby śledzić paragony, rozliczać wydatki, zarządzać podróżami, tworzyć raporty i więcej — wszystko z szybkością czatu.',
        },
        inviteMembers: {
            title: 'Zaproś członków',
            subtitle: 'Dodaj swój zespół lub zaproś księgowego. Im więcej, tym weselej!',
        },
        workEmail2FAError: 'To logowanie jest istniejącym kontem z włączonym uwierzytelnianiem dwuskładnikowym (2FA).',
        singleSignOnError: 'To logowanie jest powiązane z istniejącym kontem z włączonym SSO/SAML.',
    },
    featureTraining: {
        doNotShowAgain: 'Nie pokazuj mi tego ponownie',
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: 'Nazwa nie może zawierać znaków specjalnych',
            containsReservedWord: 'Nazwa nie może zawierać słów Expensify ani Concierge',
            hasInvalidCharacter: 'Nazwa nie może zawierać przecinka ani średnika',
            requiredFirstName: 'Imię nie może być puste',
        },
    },
    privatePersonalDetails: {
        enterLegalName: 'Jak brzmi Twoje oficjalne imię i nazwisko?',
        enterDateOfBirth: 'Jaka jest twoja data urodzenia?',
        enterAddress: 'Jaki jest twój adres?',
        enterPhoneNumber: 'Jaki jest Twój numer telefonu?',
        personalDetails: 'Dane osobiste',
        privateDataMessage: 'Te dane są używane do podróży i płatności. Nigdy nie są wyświetlane w Twoim publicznym profilu.',
        basicDetails: 'Podstawowe dane',
        legalName: 'Imię i nazwisko (pełne)',
        legalFirstName: 'Imię (zgodnie z dokumentem tożsamości)',
        legalLastName: 'Nazwisko zgodne z dokumentami',
        address: 'Adres domowy',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} używa tego adresu do wyłączeń dla dojeżdżających do pracy.`,
        error: {
            dateShouldBeBefore: (dateString: string) => `Data powinna być wcześniejsza niż ${dateString}`,
            dateShouldBeAfter: (dateString: string) => `Data powinna być po ${dateString}`,
            cannotIncludeCommaOrSemicolon: 'Nazwa nie może zawierać przecinka ani średnika',
            incorrectZipFormat: (zipFormat?: string) => `Nieprawidłowy format kodu pocztowego${zipFormat ? `Akceptowalny format: ${zipFormat}` : ''}`,
            invalidPhoneNumber: `Upewnij się, że numer telefonu jest prawidłowy (np. ${CONST.EXAMPLE_PHONE_NUMBER})`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: 'Link został wysłany ponownie',
        weSentYouSecuritySignInLink: (login: string, loginType: string) => `Wysłałem bezpieczny link do logowania na adres ${login}. Sprawdź swój ${loginType}, aby się zalogować.`,
        resendLink: 'Wyślij ponownie link',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) => `Aby zweryfikować ${secondaryLogin}, wyślij ponownie kod zabezpieczający z ustawień konta ${primaryLogin}.`,
        noLongerHaveAccess: (primaryLogin: string) => `Jeśli nie masz już dostępu do ${primaryLogin}, odłącz swoje konta.`,
        unlink: 'Odłącz',
        linkSent: 'Link wysłany!',
        successfullyUnlinkedLogin: 'Dodatkowe logowanie zostało pomyślnie odłączone!',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login: string) =>
            `Nasz dostawca poczty tymczasowo wstrzymał wysyłanie e-maili na adres ${login} z powodu problemów z dostarczaniem. Aby odblokować swój login, wykonaj następujące kroki:`,
        confirmThat: (login: string) =>
            `<strong>Potwierdź, że ${login} jest wpisany poprawnie i jest prawdziwym, dostarczalnym adresem e‑mail.</strong> Alias taki jak „expenses@domain.com” musi mieć dostęp do własnej skrzynki odbiorczej, aby był ważnym loginem do Expensify.`,
        ensureYourEmailClient: `<strong>Upewnij się, że Twój klient poczty e-mail akceptuje wiadomości z domeny expensify.com.</strong> Instrukcje, jak wykonać ten krok, znajdziesz <a href="${CONST.SET_NOTIFICATION_LINK}">tutaj</a>, ale możesz potrzebować pomocy działu IT przy konfiguracji ustawień poczty.`,
        onceTheAbove: `Po wykonaniu powyższych kroków skontaktuj się z <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a>, aby odblokować swoje logowanie.`,
    },
    openAppFailureModal: {
        title: 'Coś poszło nie tak...',
        subtitle: `Nie udało nam się wczytać wszystkich Twoich danych. Zostaliśmy o tym powiadomieni i sprawdzamy problem. Jeśli będzie się powtarzał, skontaktuj się z`,
        refreshAndTryAgain: 'Odśwież i spróbuj ponownie',
    },
    cloudflareChallengeModal: {
        title: 'Kontrola bezpieczeństwa',
        body: 'Ukończ kontrolę, aby kontynuować',
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login: string) => `Nie mogliśmy dostarczyć wiadomości SMS na numer ${login}, więc tymczasowo go zawiesiliśmy. Spróbuj zweryfikować swój numer:`,
        validationSuccess: 'Twój numer został zweryfikowany! Kliknij poniżej, aby wysłać nowy kod zabezpieczający do logowania.',
        validationFailed: ({timeText}: {timeText: string}) =>
            timeText ? `Chwileczkę! Musisz odczekać ${timeText}, zanim spróbujesz ponownie zweryfikować swój numer.` : 'Poczekaj chwilę przed ponowną próbą.',
    },
    welcomeSignUpForm: {
        join: 'Dołącz',
        smsConsentIntro: 'Podając swój numer telefonu:',
        transactionalSMSConsent: 'Wyrażam zgodę na otrzymywanie od Expensify transakcyjnych powiadomień dotyczących konta.',
        marketingSMSConsent: 'Wyrażam zgodę na otrzymywanie marketingowych wiadomości SMS od Expensify.',
        termsWithSMSRates: `<muted-text-xs>Logując się, wyrażasz zgodę na <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Warunki korzystania z usługi</a> oraz <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Prywatność</a>. Mogą obowiązywać standardowe opłaty za wiadomości i transmisję danych. Częstotliwość wiadomości jest różna. Odpowiedz HELP, aby uzyskać pomoc. Odpowiedz STOP, aby zrezygnować.</muted-text-xs>`,
    },
    detailsPage: {
        localTime: 'Czas lokalny',
    },
    newChatPage: {startGroup: 'Rozpocznij grupę', addToGroup: 'Dodaj do grupy', addUserToGroup: (username: string) => `Dodaj ${username} do grupy`},
    yearPickerPage: {
        year: 'Rok',
        selectYear: 'Wybierz rok',
    },
    notFound: {
        chatYouLookingForCannotBeFound: 'Nie można znaleźć czatu, którego szukasz.',
        getMeOutOfHere: 'Wyprowadź mnie stąd',
        iouReportNotFound: 'Nie można znaleźć szczegółów płatności, których szukasz.',
        notHere: 'Hmm... nie ma tego tutaj',
        pageNotFound: 'Ups, nie można znaleźć tej strony',
        noAccess: 'Ten czat lub wydatek mógł zostać usunięty albo nie masz do niego dostępu.\n\nW razie pytań skontaktuj się pod adresem concierge@expensify.com',
        goBackHome: 'Wróć do strony głównej',
        commentYouLookingForCannotBeFound: 'Nie można znaleźć komentarza, którego szukasz.',
        goToChatInstead: 'Zamiast tego przejdź do czatu.',
        contactConcierge: 'W razie pytań skontaktuj się z concierge@expensify.com',
    },
    errorPage: {
        title: ({isBreakLine}: {isBreakLine: boolean}) => `Ups... ${isBreakLine ? '\n' : ''}Coś poszło nie tak`,
        subtitle: 'Nie można było ukończyć Twojego żądania. Spróbuj ponownie później.',
        wrongTypeSubtitle: 'To wyszukiwanie jest nieprawidłowe. Spróbuj dostosować kryteria wyszukiwania.',
    },
    statusPage: {
        status: 'Status',
        statusExplanation: 'Ustaw swój status za pomocą emotikony i opcjonalnej wiadomości.',
        today: 'Dzisiaj',
        clearStatus: 'Wyczyść status',
        save: 'Zapisz',
        message: 'Wiadomość',
        timePeriods: {
            never: 'Nigdy',
            thirtyMinutes: '30 minut',
            oneHour: '1 godzina',
            afterToday: 'Dzisiaj',
            afterWeek: 'Tydzień',
            custom: 'Niestandardowe',
        },
        untilTomorrow: 'Do jutra',
        untilTime: (time: string) => `Do ${time}`,
        date: 'Data',
        time: 'Czas',
        clearAfter: 'Wyczyść po',
        whenClearStatus: 'Kiedy powinniśmy wyczyścić Twój status?',
        setVacationDelegate: `Ustaw zastępcę na czas urlopu, aby zatwierdzał raporty w Twoim imieniu, gdy jesteś poza biurem.`,
        cannotSetVacationDelegate: `Nie możesz ustawić delegata urlopowego, ponieważ obecnie jesteś delegatem dla następujących członków:`,
        addVacationDelegate: 'Dodaj zastępcę urlopowego',
        vacationDelegateError: 'Wystąpił błąd podczas aktualizowania Twojego zastępcy urlopowego.',
        asVacationDelegate: (nameOrEmail: string) => `jako osoba zastępująca ${nameOrEmail} podczas urlopu`,
        toAsVacationDelegate: (submittedToName: string, vacationDelegateName: string) => `do ${submittedToName} jako zastępca urlopowy dla ${vacationDelegateName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate: string) =>
                `<strong>${delegate}</strong> nie jest członkiem poniższych przestrzeni roboczych. Administratorzy przestrzeni roboczych, którymi nie zarządzasz, zostaną poproszeni o dodanie tej osoby.`,
            notAMemberInviteThemNow: (delegate: string) => `<strong>${delegate}</strong> nie jest członkiem poniższych przestrzeni roboczych. Czy chcesz zaprosić tę osobę teraz?`,
            notAMemberMixed: (delegate: string) =>
                `<strong>${delegate}</strong> nie jest członkiem poniższych przestrzeni roboczych. Administratorzy przestrzeni roboczych, którymi nie zarządzasz, zostaną poproszeni o dodanie tej osoby. Czy chcesz zaprosić tę osobę do przestrzeni, w których jesteś administratorem?`,
            youAreAMemberOf: 'Jesteś członkiem tych przestrzeni roboczych:',
            youAreAnAdminOf: 'Jesteś administratorem tych przestrzeni roboczych:',
            chooseDelegate: 'Wybierz zastępcę',
            clearAfterRecommended: 'Wyczyść po (zalecane)',
            willClearOn: (date: string) => `Zastępca urlopowy zostanie usunięty ${date}`,
            until: (date: string) => `Do ${date}`,
            removeDelegate: 'Usuń zastępcę urlopowego',
            unsupportedTimezone: 'Nie można ustawić daty wyczyszczenia, ponieważ strefa czasowa w profilu nie została rozpoznana. Zaktualizuj strefę czasową w Profilu i spróbuj ponownie.',
            unsupportedMemberTimezone:
                'Nie można ustawić daty wyczyszczenia, ponieważ strefa czasowa w profilu tego członka nie została rozpoznana. Poproś go o zaktualizowanie strefy czasowej w Profilu lub usuń datę wyczyszczenia.',
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}, ukończony`,
    stepCounter: (step: number, total?: number, text?: string) => {
        let result = `Krok ${step}`;
        if (total) {
            result = `${result} of ${total}`;
        }
        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: 'Dane bankowe',
        confirmBankInfo: 'Potwierdź dane bankowe',
        manuallyAdd: 'Ręcznie dodaj swoje konto bankowe',
        letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
        accountEnding: 'Konto kończące się na',
        thisBankAccount: 'To konto bankowe będzie używane do płatności firmowych w Twoim obszarze roboczym',
        accountNumber: 'Numer konta',
        routingNumber: 'Numer rozliczeniowy',
        chooseAnAccountBelow: 'Wybierz konto poniżej',
        addBankAccount: 'Dodaj konto bankowe',
        chooseAnAccount: 'Wybierz konto',
        connectOnlineWithPlaid: 'Zaloguj się do swojego banku',
        connectManually: 'Połącz ręcznie',
        desktopConnection: 'Uwaga: aby połączyć się z Chase, Wells Fargo, Capital One lub Bank of America, kliknij tutaj, aby zakończyć ten proces w przeglądarce.',
        yourDataIsSecure: 'Twoje dane są bezpieczne',
        toGetStarted: 'Dodaj konto bankowe, żeby zwracać wydatki, wydawać Karty Expensify, przyjmować płatności faktur i opłacać rachunki — wszystko w jednym miejscu.',
        plaidBodyCopy: 'Daj pracownikom łatwiejszy sposób płacenia – i otrzymywania zwrotów – za wydatki firmowe.',
        checkHelpLine: 'Numer rozliczeniowy i numer rachunku znajdziesz na czeku powiązanym z tym kontem.',
        bankAccountPurposeTitle: 'Co chcesz zrobić ze swoim kontem bankowym?',
        getReimbursed: 'Otrzymać zwrot kosztów',
        getReimbursedDescription: 'Od pracodawcy lub innych',
        makePayments: 'Dokonuj płatności biznesowych',
        makePaymentsDescription: 'Opłacaj wydatki lub wydawaj Karty Expensify',
        hasPhoneLoginError: (contactMethodRoute: string) =>
            `Aby połączyć konto bankowe, <a href="${contactMethodRoute}">dodaj adres e‑mail jako swój główny login</a> i spróbuj ponownie. Numer telefonu możesz dodać jako login dodatkowy.`,
        hasBeenThrottledError: 'Wystąpił błąd podczas dodawania Twojego konta bankowego. Poczekaj kilka minut i spróbuj ponownie.',
        hasCurrencyError: (workspaceRoute: string) =>
            `Ups! Wygląda na to, że waluta Twojego przestrzeni roboczej jest inna niż USD. Aby kontynuować, przejdź do <a href="${workspaceRoute}">ustawień swojej przestrzeni roboczej</a>, ustaw ją na USD i spróbuj ponownie.`,
        bbaAdded: 'Dodano firmowe konto bankowe!',
        bbaAddedDescription: 'Jest gotowe do używania do płatności.',
        lockedBankAccount: 'Zablokowane konto bankowe',
        unlockBankAccount: 'Odblokuj konto bankowe',
        youCantPayThis: `Nie możesz zapłacić za ten raport, ponieważ masz <a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">zablokowane konto bankowe</a>. Stuknij poniżej, a Concierge pomoże Ci w kolejnych krokach odblokowania.`,
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Expensify Business Bank Account ${maskedAccountNumber}</h1><p>Dziękujemy za przesłanie prośby o odblokowanie konta bankowego. Wnioski o wypłatę mogą zostać odrzucone z powodu niewystarczających środków lub jeśli konto bankowe nie zostało aktywowane do polecenia zapłaty. Przeanalizujemy Twoją sprawę i skontaktujemy się z Tobą, jeśli będziemy potrzebować dodatkowych informacji w celu rozwiązania tego problemu.</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Expensify Business Bank Account ${maskedAccountNumber}\nDziękujemy za przesłanie prośby o odblokowanie konta bankowego. Wnioski o wypłatę mogą zostać odrzucone z powodu niewystarczających środków lub jeśli konto bankowe nie zostało aktywowane do polecenia zapłaty. Przeanalizujemy Twoją sprawę i skontaktujemy się z Tobą, jeśli będziemy potrzebować dodatkowych informacji w celu rozwiązania tego problemu.`,
        error: {
            youNeedToSelectAnOption: 'Wybierz opcję, aby kontynuować',
            noBankAccountAvailable: 'Przepraszamy, brak dostępnego konta bankowego',
            noBankAccountSelected: 'Wybierz konto',
            taxID: 'Wprowadź prawidłowy numer identyfikacji podatkowej',
            website: 'Wprowadź prawidłową stronę internetową',
            zipCode: `Wprowadź prawidłowy kod ZIP w formacie: ${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}`,
            phoneNumber: 'Wprowadź prawidłowy numer telefonu',
            email: 'Wpisz prawidłowy adres e‑mail',
            companyName: 'Wprowadź prawidłową nazwę firmy',
            addressCity: 'Wpisz prawidłowe miasto',
            addressStreet: 'Wprowadź prawidłowy adres ulicy',
            physicalAddressRequired: 'Wymagany jest adres fizyczny. Skrytki pocztowe i usługi przekierowania poczty nie są akceptowane.',
            addressState: 'Wybierz prawidłowy stan',
            incorporationDateFuture: 'Data rejestracji nie może być w przyszłości',
            incorporationState: 'Wybierz prawidłowy stan',
            industryCode: 'Wprowadź prawidłowy sześciocyfrowy kod klasyfikacji branży',
            restrictedBusiness: 'Potwierdź, że firma nie znajduje się na liście działalności objętych ograniczeniami',
            routingNumber: 'Wprowadź prawidłowy numer rozliczeniowy',
            accountNumber: 'Wprowadź prawidłowy numer konta',
            routingAndAccountNumberCannotBeSame: 'Numer rozliczeniowy i numer konta nie mogą być takie same',
            companyType: 'Wybierz prawidłowy typ firmy',
            tooManyAttempts: 'Ze względu na dużą liczbę prób logowania ta opcja została wyłączona na 24 godziny. Spróbuj ponownie później lub wprowadź dane ręcznie.',
            address: 'Wprowadź prawidłowy adres',
            dob: 'Wybierz prawidłową datę urodzenia',
            age: 'Musisz mieć ukończone 18 lat',
            ssnLast4: 'Wprowadź prawidłowe ostatnie 4 cyfry numeru SSN',
            firstName: 'Wprowadź poprawne imię',
            lastName: 'Wprowadź poprawne nazwisko',
            noDefaultDepositAccountOrDebitCardAvailable: 'Dodaj domyślne konto depozytowe lub kartę debetową',
            validationAmounts: 'Wprowadzone kwoty weryfikacyjne są nieprawidłowe. Sprawdź wyciąg bankowy i spróbuj ponownie.',
            ownershipPercentage: 'Wprowadź prawidłową liczbę procentową',
            deletePaymentBankAccount:
                'To konto bankowe nie może zostać usunięte, ponieważ jest używane do płatności Kartą Expensify. Jeśli mimo to chcesz usunąć to konto, skontaktuj się z Concierge.',
            sameDepositAndWithdrawalAccount: 'Konta wpłat i wypłat są takie same.',
            bsbNumber: 'Wpisz prawidłowy numer BSB, na przykład 123-456',
        },
        unlockAlreadyRequestedTitle: 'Wniosek został już złożony',
        unlockAlreadyRequestedDescription: 'Twoja prośba o odblokowanie tego konta bankowego została już wysłana. Concierge skontaktuje się z tobą, jeśli będzie potrzebne coś jeszcze.',
        bsbNumber: 'BSB',
    },
    listField: {
        editItem: ({name}: {name: string}) => `Edytuj ${name}`,
        removeItem: ({name}: {name: string}) => `Usuń ${name}`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `Przykład: ${example}`,
        fileCount: ({count}: {count: number}) => ({
            one: '1 plik',
            few: `${count} pliki`,
            many: `${count} plików`,
            other: `${count} pliku`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `Musi mieć co najmniej ${minLength} znaków`,
            invalidFormat: ({example}: {example?: string}) => (example ? `Nieprawidłowy format. Przykład: ${example}` : 'Nieprawidłowy format'),
            invalidOption: 'Wybierz jedną z dostępnych opcji',
            outOfRange: ({min, max}: {min: number; max: number}) => `Wprowadź wartość od ${min} do ${max}`,
            tooFewItems: ({min}: {min: number}) => `Dodaj co najmniej ${min}`,
            tooManyItems: ({max}: {max: number}) => `Dodaj maksymalnie ${max}`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}, ${field}: ${error}`,
        },
        uploadFile: 'Prześlij plik',
        selectDocumentToUpload: 'Wybierz dokument do przesłania',
        addItem: ({item}: {item: string}) => `Dodaj ${item}`,
        removeItemTitle: ({item}: {item: string}) => `Usunąć ${item}?`,
        removeItemPrompt: ({name}: {name: string}) => `Czy na pewno chcesz usunąć ${name}?`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `${label} z końcówką ${ending}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item} ${number}`,
        questionsChanged: 'Pytania na tej stronie się zmieniły',
        onFile: 'W systemie',
        continueOffline: {
            title: 'Nie możesz kontynuować w trybie offline',
            prompt: 'Do wypełnienia tego formularza potrzebne jest połączenie z internetem. Spokojnie, zapiszemy twój postęp i będziesz mógł/mogła kontynuować, gdy znów będziesz online.',
            saveForLater: 'Zapisz i wypełnij później',
            progressSaved: 'Twój postęp został zapisany',
            promptWithSensitiveAnswers:
                'Do wypełnienia tego formularza potrzebne jest połączenie z internetem. Zapiszemy postęp, żebyś mógł/mogła kontynuować, gdy znów będziesz online. Ze względów bezpieczeństwa wrażliwe dane nie są zapisywane i trzeba je będzie wprowadzić ponownie.',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'Kod SWIFT/BIC musi mieć długość 8 lub 11 znaków, z 6 literami, po których następują 2 lub 5 liter lub cyfr.',
        countrySelectionStepHeader: 'Gdzie znajduje się Twoje konto bankowe?',
        accountDetailsStepHeader: 'Jakie są szczegóły Twojego konta?',
        accountTypeStepHeader: 'Jakiego typu jest to konto?',
        bankInformationStepHeader: 'Jakie są dane Twojego konta bankowego?',
        accountHolderInformationStepHeader: 'Jakie są dane właściciela konta?',
        howDoWeProtectYourData: 'Jak chronimy Twoje dane?',
        currencyHeader: 'Jaka jest waluta Twojego konta bankowego?',
        confirmationStepHeader: 'Sprawdź swoje dane.',
        confirmationStepSubHeader: 'Sprawdź poniższe szczegóły i zaznacz pole z warunkami, aby potwierdzić.',
        toGetStarted: 'Dodaj osobiste konto bankowe, aby otrzymywać zwroty wydatków, opłacać faktury lub włączyć Portfel Expensify.',
        updatePersonalInfo: 'Aktualizuj konto bankowe',
        updatePersonalInfoFailure: 'Nie można zaktualizować informacji o koncie bankowym. Spróbuj ponownie później.',
        updateSuccessTitle: 'Konto bankowe zaktualizowane!',
        updateSuccessHeader: 'Konto bankowe zaktualizowane',
        updateSuccessMessage: 'Gratulacje, Twoje konto bankowe jest skonfigurowane i gotowe do przyjmowania zwrotów.',
        bankDetails: 'Dane bankowe',
        accountHolderDetails: 'Dane posiadacza konta',
        notices: {
            katakanaName:
                'Wpisz swoje imię i nazwisko dokładnie tak, jak widnieje na japońskim koncie bankowym. Zazwyczaj jest ono zapisane w カタカナ (katakanie). Nieprawidłowy zapis może opóźnić lub spowodować odrzucenie płatności.',
            alipayRecipients: 'Tylko odbiorcom z Chin kontynentalnych, Hongkongu lub Makau można płacić przez Alipay.',
            alipayLimits:
                'Alipay może otrzymać maksymalnie 50 000 CNY na jedno płatność oraz między 300 000 a 600 000 CNY rocznie. W zależności od celu płatności mogą również obowiązywać miesięczne limity liczby płatności.',
            malaysianNonResidentLimit:
                'Osoby nierezydujące w Malezji, które mają konto bankowe w tym kraju, mogą otrzymywać maksymalnie 10 000 ringgitów malezyjskich dziennie. Płatność powyżej tego limitu może spowodować zamknięcie konta przez bank.',
        },
        nameCheckMismatch: (nameOnAccount: string) => `Ta nazwa nie zgadza się z nazwą na koncie: ${nameOnAccount}. Popraw ją albo potwierdź ponownie, żeby mimo to użyć tych danych.`,
        nameCheckUnmatched: 'Nie udało się dopasować tego do konta. Sprawdź to albo potwierdź ponownie, żeby mimo wszystko użyć tych danych.',
    },
    addPersonalBankAccountPage: {
        enterPassword: 'Wpisz hasło do Expensify',
        alreadyAdded: 'To konto zostało już dodane.',
        chooseAccountLabel: 'Konto',
        successTitle: 'Dodano osobiste konto bankowe!',
        successMessage: 'Gratulacje, Twoje konto bankowe zostało skonfigurowane i jest gotowe do otrzymywania zwrotów.',
        bankAccountAddedTitle: 'Dodano konto bankowe!',
        bankAccountAddedMessage: 'Gratulacje, twoje osobiste konto bankowe jest skonfigurowane i gotowe do otrzymywania zwrotów.',
    },
    attachmentView: {
        unknownFilename: 'Nieznana nazwa pliku',
        passwordRequired: 'Wprowadź hasło',
        passwordIncorrect: 'Nieprawidłowe hasło. Spróbuj ponownie.',
        failedToLoadPDF: 'Nie udało się wczytać pliku PDF',
        pdfPasswordForm: {
            title: 'PDF chroniony hasłem',
            infoText: 'Ten plik PDF jest zabezpieczony hasłem.',
            beforeLinkText: 'Proszę',
            linkText: 'wprowadź hasło',
            afterLinkText: 'aby to wyświetlić.',
            formLabel: 'Wyświetl PDF',
        },
        attachmentNotFound: 'Załącznik nie został znaleziony',
        loadTimedOut: 'Ładowanie tego obrazu trwa zbyt długo.',
        retry: 'Ponów próbę',
    },
    messages: {
        errorMessageInvalidPhone: `Wprowadź prawidłowy numer telefonu bez nawiasów i myślników. Jeśli jesteś poza USA, dodaj kod kraju (np. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
        errorMessageInvalidEmail: 'Nieprawidłowy adres e-mail',
        userIsAlreadyMember: (login: string, name: string) => `${login} jest już członkiem ${name}`,
        userIsAlreadyAnAdmin: (login: string, name: string) => `${login} jest już administratorem ${name}`,
    },
    onfidoStep: {
        acceptTerms: 'Kontynuując wniosek o aktywację portfela Expensify, potwierdzasz, że zapoznałeś(-aś) się, rozumiesz i akceptujesz',
        facialScan: 'Zasady skanów twarzy i zgoda Onfido',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Polityka skanowania twarzy i zgoda Onfido</a>, <a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>Prywatność</a> oraz <a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>Warunki korzystania z usługi</a>.</muted-text-micro>`,
        verifyIdentity: 'Zweryfikuj tożsamość',
        letsVerifyIdentity: 'Zweryfikujmy Twoją tożsamość',
        butFirst: `Ale najpierw trochę nudnych rzeczy. Przeczytaj prawniczy żargon w następnym kroku i kliknij „Akceptuj”, gdy będziesz gotowy(-a).`,
        genericError: 'Wystąpił błąd podczas przetwarzania tego kroku. Spróbuj ponownie.',
        cameraPermissionsNotGranted: 'Włącz dostęp do aparatu',
        cameraRequestMessage: 'Potrzebujemy dostępu do aparatu, aby zakończyć weryfikację konta bankowego. Proszę włączyć go w Ustawienia > New Expensify.',
        microphonePermissionsNotGranted: 'Włącz dostęp do mikrofonu',
        microphoneRequestMessage: 'Potrzebujemy dostępu do Twojego mikrofonu, aby dokończyć weryfikację konta bankowego. Włącz go w Ustawienia > New Expensify.',
        originalDocumentNeeded: 'Prześlij oryginalne zdjęcie swojego dokumentu tożsamości zamiast zrzutu ekranu lub zeskanowanego obrazu.',
        documentNeedsBetterQuality:
            'Wygląda na to, że Twój dokument tożsamości jest uszkodzony lub brakuje mu niektórych zabezpieczeń. Prześlij proszę oryginalne zdjęcie nieuszkodzonego dokumentu, który jest w pełni widoczny.',
        imageNeedsBetterQuality: 'Wystąpił problem z jakością zdjęcia Twojego dokumentu tożsamości. Prześlij nowe zdjęcie, na którym cały dokument będzie wyraźnie widoczny.',
        selfieIssue: 'Wystąpił problem z Twoim selfie/wideo. Prześlij proszę aktualne selfie/wideo.',
        selfieNotMatching: 'Twoje selfie/wideo nie pasuje do Twojego dokumentu tożsamości. Prześlij nowe selfie/wideo, na którym Twoja twarz jest wyraźnie widoczna.',
        selfieNotLive: 'Twoje selfie/wideo nie wygląda na wykonane na żywo. Prześlij proszę selfie/wideo zrobione na żywo.',
    },
    additionalDetailsStep: {
        headerTitle: 'Dodatkowe szczegóły',
        helpText: 'Musimy potwierdzić następujące informacje, zanim będziesz mógł wysyłać i otrzymywać pieniądze ze swojego portfela.',
        helpTextIdologyQuestions: 'Musimy zadać Ci jeszcze kilka pytań, aby dokończyć weryfikację Twojej tożsamości.',
        helpLink: 'Dowiedz się więcej, dlaczego tego potrzebujemy.',
        legalFirstNameLabel: 'Imię (zgodnie z dokumentem tożsamości)',
        legalMiddleNameLabel: 'Drugie imię (zgodnie z dokumentami)',
        legalLastNameLabel: 'Nazwisko zgodne z dokumentami',
        selectAnswer: 'Wybierz odpowiedź, aby kontynuować',
        ssnFull9Error: 'Wprowadź prawidłowy dziewięciocyfrowy numer SSN',
        needSSNFull9: 'Mamy problem ze zweryfikowaniem Twojego numeru SSN. Wprowadź pełne dziewięć cyfr swojego numeru SSN.',
        weCouldNotVerify: 'Nie udało nam się zweryfikować',
        pleaseFixIt: 'Popraw te informacje przed kontynuowaniem',
        failedKYCMessage: ({conciergeEmail}: {conciergeEmail: string}) =>
            `Nie udało się potwierdzić Twojej tożsamości. Spróbuj ponownie później lub skontaktuj się z <a href="mailto:${conciergeEmail}">${conciergeEmail}</a>, jeśli masz jakiekolwiek pytania.`,
    },
    termsStep: {
        headerTitle: 'Warunki i opłaty',
        headerTitleRefactor: 'Opłaty i warunki',
        haveReadAndAgreePlain: 'Przeczytałem(-am) i zgadzam się na otrzymywanie ujawnień w formie elektronicznej.',
        haveReadAndAgree: `Przeczytałem(-am) i wyrażam zgodę na otrzymywanie <a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">elektronicznych powiadomień</a>.`,
        agreeToThePlain: 'Zgadzam się na Politykę prywatności i warunki portfela.',
        agreeToThe: (walletAgreementUrl: string) =>
            `Zgadzam się z <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">polityką prywatności</a> oraz <a href="${walletAgreementUrl}">warunkami korzystania z portfela</a>.`,
        enablePayments: 'Włącz płatności',
        monthlyFee: 'Miesięczna opłata',
        inactivity: 'Brak aktywności',
        noOverdraftOrCredit: 'Brak możliwości debetu/kredytu.',
        electronicFundsWithdrawal: 'Elektroniczne wypłaty środków',
        standard: 'Standard',
        reviewTheFees: 'Sprawdź kilka opłat.',
        checkTheBoxes: 'Zaznacz pola poniżej.',
        agreeToTerms: 'Zaakceptuj warunki i wszystko będzie gotowe!',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram: string) => `Portfel Expensify jest wydawany przez ${walletProgram}.`,
            perPurchase: 'Za zakup',
            atmWithdrawal: 'Wypłata z bankomatu',
            cashReload: 'Doładowanie gotówką',
            inNetwork: 'w sieci',
            outOfNetwork: 'poza siecią',
            atmBalanceInquiry: 'Sprawdzenie salda w bankomacie (w sieci lub poza siecią)',
            customerService: 'Obsługa klienta (zautomatyzowana lub z konsultantem na żywo)',
            inactivityAfterTwelveMonths: 'Nieaktywność (po 12 miesiącach bez transakcji)',
            weChargeOneFee: 'Pobieramy 1 inny rodzaj opłaty. Jest to:',
            fdicInsurance: 'Twoje środki kwalifikują się do ubezpieczenia FDIC.',
            generalInfo: `Aby uzyskać ogólne informacje o kontach przedpłaconych, odwiedź <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>.`,
            conditionsDetails: `Aby zapoznać się ze szczegółami i warunkami wszystkich opłat i usług, odwiedź stronę <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> lub zadzwoń pod numer +1 833-400-0904.`,
            electronicFundsWithdrawalInstant: 'Elektroniczne wycofanie środków (natychmiastowe)',
            electronicFundsInstantFeeMin: (amount: string) => `(min ${amount})`,
        },
        longTermsForm: {
            listOfAllFees: 'Lista wszystkich opłat za portfel Expensify',
            typeOfFeeHeader: 'Wszystkie opłaty',
            feeAmountHeader: 'Kwota',
            moreDetailsHeader: 'Szczegóły',
            openingAccountTitle: 'Otwarcie konta',
            openingAccountDetails: 'Otwarcie konta jest bezpłatne.',
            monthlyFeeDetails: 'Brak miesięcznej opłaty.',
            customerServiceTitle: 'Obsługa klienta',
            customerServiceDetails: 'Nie ma żadnych opłat za obsługę klienta.',
            inactivityDetails: 'Nie ma opłaty za nieaktywność.',
            sendingFundsTitle: 'Wysyłanie środków do innego posiadacza konta',
            sendingFundsDetails: 'Nie ma opłat za wysyłanie środków do innego posiadacza konta przy użyciu salda, konta bankowego lub karty debetowej.',
            electronicFundsStandardDetails:
                'Przelew środków z portfela Expensify na konto bankowe przy użyciu standardowej opcji jest bezpłatny. Taki przelew zazwyczaj realizowany jest w ciągu 1–3 dni roboczych.',
            electronicFundsInstantDetails: (percentage: string, amount: string) =>
                'Przy natychmiastowym przelewie środków z Twojego Portfela Expensify na powiązaną kartę debetową pobierana jest opłata. Ten przelew zazwyczaj zostaje zrealizowany w ciągu kilku minut.' +
                `Opłata wynosi ${percentage}% kwoty przelewu (przy minimalnej opłacie ${amount}).`,
            fdicInsuranceBancorp: (amount: string) =>
                `Twoje środki kwalifikują się do objęcia ubezpieczeniem FDIC. Twoje środki będą przechowywane w lub przenoszone do ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, instytucji ubezpieczonej przez FDIC.` +
                `Gdy już tam trafią, Twoje środki są ubezpieczone przez FDIC do kwoty ${amount} na wypadek upadłości ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, jeśli spełnione są określone wymogi dotyczące ubezpieczenia depozytów i Twoja karta jest zarejestrowana. Szczegóły znajdziesz w ${CONST.TERMS.FDIC_PREPAID}.`,
            contactExpensifyPayments: `Skontaktuj się z ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS}, dzwoniąc pod numer +1 833-400-0904, wysyłając e-mail na adres ${CONST.EMAIL.CONCIERGE} lub logując się na ${CONST.NEW_EXPENSIFY_URL}.`,
            generalInformation: `Aby uzyskać ogólne informacje na temat kont przedpłaconych, odwiedź ${CONST.TERMS.CFPB_PREPAID}. Jeśli masz skargę dotyczącą konta przedpłaconego, zadzwoń do Biura Ochrony Finansowej Konsumentów pod numer 1-855-411-2372 lub odwiedź ${CONST.TERMS.CFPB_COMPLAINT}.`,
            printerFriendlyView: 'Wyświetl wersję przyjazną dla drukarki',
            automated: 'Zautomatyzowane',
            liveAgent: 'Agent na żywo',
            instant: 'Natychmiast',
            electronicFundsInstantFeeMin: (amount: string) => `Min ${amount}`,
        },
    },
    activateStep: {
        headerTitle: 'Włącz płatności',
        activatedTitle: 'Portfel aktywowany!',
        activatedMessage: 'Gratulacje, Twój portfel jest skonfigurowany i gotowy do wykonywania płatności.',
        checkBackLaterTitle: 'Chwileczkę…',
        checkBackLaterMessage: 'Wciąż sprawdzamy Twoje informacje. Sprawdź ponownie później.',
        continueToPayment: 'Przejdź do płatności',
        continueToTransfer: 'Kontynuuj transfer',
    },
    companyStep: {
        headerTitle: 'Informacje o firmie',
        subtitle: 'Prawie gotowe! Ze względów bezpieczeństwa musimy potwierdzić kilka informacji:',
        legalBusinessName: 'Prawna nazwa firmy',
        companyWebsite: 'Strona internetowa firmy',
        taxIDNumber: 'Numer identyfikacji podatkowej',
        taxIDNumberPlaceholder: '9 cyfr',
        companyType: 'Typ firmy',
        incorporationDate: 'Data rejestracji firmy',
        incorporationState: 'Stan rejestracji firmy',
        industryClassificationCode: 'Kod klasyfikacji branżowej',
        confirmCompanyIsNot: 'Potwierdzam, że ta firma nie znajduje się na',
        listOfRestrictedBusinesses: 'lista działalności objętych ograniczeniami',
        incorporationDatePlaceholder: 'Data początkowa (rrrr-mm-dd)',
        incorporationTypes: {
            LLC: 'spółka z o.o.',
            CORPORATION: 'Firma corp.',
            PARTNERSHIP: 'Partnerstwo',
            COOPERATIVE: 'Spółdzielnia',
            SOLE_PROPRIETORSHIP: 'Jednoosobowa działalność gospodarcza',
            OTHER: 'Inne',
        },
        industryClassification: 'W jakiej branży sklasyfikowana jest firma?',
        industryClassificationCodePlaceholder: 'Wyszukaj kod klasyfikacji branżowej',
    },
    requestorStep: {
        headerTitle: 'Dane osobowe',
        learnMore: 'Dowiedz się więcej',
        isMyDataSafe: 'Czy moje dane są bezpieczne?',
    },
    personalInfoStep: {
        personalInfo: 'Dane osobowe',
        enterYourLegalFirstAndLast: 'Jak brzmi Twoje oficjalne imię i nazwisko?',
        legalFirstName: 'Imię (zgodnie z dokumentem tożsamości)',
        legalLastName: 'Nazwisko zgodne z dokumentami',
        legalName: 'Imię i nazwisko (pełne)',
        legalNameSubtitle: 'Wprowadź swoje pełne imię i nazwisko zgodne z dokumentem tożsamości.',
        enterYourDateOfBirth: 'Jaka jest twoja data urodzenia?',
        enterTheLast4: 'Jakie są ostatnie cztery cyfry Twojego numeru Social Security?',
        dontWorry: 'Spokojnie, nie przeprowadzamy żadnych osobistych kontroli kredytowych!',
        last4SSN: 'Ostatnie 4 cyfry numeru SSN',
        enterYourAddress: 'Jaki jest twój adres?',
        address: 'Adres',
        addressSubtitle: 'Wymagany jest adres fizyczny. Skrytki pocztowe i usługi przekierowania poczty nie są akceptowane.',
        letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
        byAddingThisBankAccount: 'Dodając to konto bankowe, potwierdzasz, że przeczytałeś(-aś), rozumiesz i akceptujesz',
        whatsYourLegalName: 'Jak brzmi twoje imię i nazwisko zgodnie z dokumentami?',
        whatsYourDOB: 'Jaka jest twoja data urodzenia?',
        whatsYourAddress: 'Jaki jest Twój adres?',
        whatsYourSSN: 'Jakie są ostatnie cztery cyfry Twojego numeru Social Security?',
        noPersonalChecks: 'Spokojnie, tu nie sprawdzamy Twojej historii kredytowej!',
        whatsYourPhoneNumber: 'Jaki jest Twój numer telefonu?',
        weNeedThisToVerify: 'Potrzebujemy tego, aby zweryfikować Twój portfel.',
    },
    businessInfoStep: {
        businessInfo: 'Informacje o firmie',
        enterTheNameOfYourBusiness: 'Jak nazywa się Twoja firma?',
        businessName: 'Prawna nazwa firmy',
        enterYourCompanyTaxIdNumber: 'Jaki jest numer identyfikacji podatkowej Twojej firmy?',
        taxIDNumber: 'Numer identyfikacji podatkowej',
        taxIDNumberPlaceholder: '9 cyfr',
        enterYourCompanyWebsite: 'Jaka jest strona internetowa Twojej firmy?',
        companyWebsite: 'Strona internetowa firmy',
        enterYourCompanyPhoneNumber: 'J jaki jest numer telefonu Twojej firmy?',
        enterYourCompanyAddress: 'Jaki jest adres Twojej firmy?',
        selectYourCompanyType: 'Jakiego rodzaju jest to firma?',
        companyType: 'Typ firmy',
        incorporationType: {
            LLC: 'spółka z o.o.',
            CORPORATION: 'Firma corp.',
            PARTNERSHIP: 'Partnerstwo',
            COOPERATIVE: 'Spółdzielnia',
            SOLE_PROPRIETORSHIP: 'Jednoosobowa działalność gospodarcza',
            OTHER: 'Inne',
        },
        selectYourCompanyIncorporationDate: 'Jaka jest data rejestracji Twojej firmy?',
        incorporationDate: 'Data rejestracji firmy',
        incorporationDatePlaceholder: 'Data początkowa (rrrr-mm-dd)',
        incorporationState: 'Stan rejestracji firmy',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: 'W którym stanie została zarejestrowana Twoja firma?',
        letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
        companyAddress: 'Adres firmy',
        listOfRestrictedBusinesses: 'lista działalności objętych ograniczeniami',
        confirmCompanyIsNot: 'Potwierdzam, że ta firma nie znajduje się na',
        businessInfoTitle: 'Informacje o firmie',
        legalBusinessName: 'Prawna nazwa firmy',
        whatsTheBusinessName: 'Jak nazywa się firma?',
        whatsTheBusinessAddress: 'Jaki jest adres firmy?',
        whatsTheBusinessContactInformation: 'Jakie są dane kontaktowe firmy?',
        whatsTheBusinessRegistrationNumber: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return 'Jaki jest numer rejestracyjny firmy (CRN)?';
                default:
                    return 'Jaki jest numer rejestracyjny firmy?';
            }
        },
        whatsTheBusinessTaxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'Jaki jest numer identyfikacyjny pracodawcy (EIN)?';
                case CONST.COUNTRY.CA:
                    return 'Czym jest numer identyfikacyjny firmy (BN)?';
                case CONST.COUNTRY.GB:
                    return 'Jaki jest numer rejestracyjny VAT (VRN)?';
                case CONST.COUNTRY.AU:
                    return 'Czym jest australijski numer biznesowy (ABN)?';
                default:
                    return 'Jaki jest numer VAT UE?';
            }
        },
        whatsThisNumber: 'Co to za liczba?',
        whereWasTheBusinessIncorporated: 'Gdzie została zarejestrowana firma?',
        whatTypeOfBusinessIsIt: 'Jaki to rodzaj działalności?',
        whatsTheBusinessAnnualPayment: 'Jaki jest roczny wolumen płatności firmy?',
        whatsYourExpectedAverageReimbursements: 'Jaka jest oczekiwana średnia kwota zwrotu?',
        registrationNumber: 'Numer rejestracyjny',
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
                    return 'VAT UE';
            }
        },
        businessAddress: 'Adres firmy',
        businessType: 'Rodzaj działalności',
        incorporation: 'Rejestracja firmy',
        incorporationCountry: 'Kraj rejestracji spółki',
        incorporationTypeName: 'Rodzaj formy prawnej',
        businessCategory: 'Kategoria firmowa',
        annualPaymentVolume: 'Roczna wartość płatności',
        annualPaymentVolumeInCurrency: (currencyCode: string) => `Roczna wartość płatności w ${currencyCode}`,
        averageReimbursementAmount: 'Średnia kwota zwrotu',
        averageReimbursementAmountInCurrency: (currencyCode: string) => `Średnia kwota zwrotu w ${currencyCode}`,
        selectIncorporationType: 'Wybierz typ formy prawnej firmy',
        selectBusinessCategory: 'Wybierz kategorię firmy',
        selectAnnualPaymentVolume: 'Wybierz roczną wartość płatności',
        selectIncorporationCountry: 'Wybierz kraj rejestracji firmy',
        selectIncorporationState: 'Wybierz stan rejestracji',
        selectAverageReimbursement: 'Wybierz średnią kwotę zwrotu',
        selectBusinessType: 'Wybierz typ działalności',
        findIncorporationType: 'Znajdź rodzaj rejestracji',
        findBusinessCategory: 'Znajdź kategorię firmową',
        findAnnualPaymentVolume: 'Znajdź roczny wolumen płatności',
        findIncorporationState: 'Znajdź stan rejestracji',
        findAverageReimbursement: 'Znajdź średnią kwotę zwrotu',
        findBusinessType: 'Znajdź rodzaj działalności',
        error: {
            registrationNumber: 'Podaj prawidłowy numer rejestracyjny',
            taxIDEIN: (country: string) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return 'Podaj prawidłowy numer identyfikacyjny pracodawcy (EIN)';
                    case CONST.COUNTRY.CA:
                        return 'Podaj prawidłowy numer identyfikacji działalności (BN)';
                    case CONST.COUNTRY.GB:
                        return 'Podaj prawidłowy numer identyfikacyjny VAT (VRN)';
                    case CONST.COUNTRY.AU:
                        return 'Podaj prawidłowy australijski numer biznesowy (ABN)';
                    default:
                        return 'Podaj prawidłowy numer VAT UE';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName: string) => `Czy posiadasz 25% lub więcej udziałów w ${companyName}?`,
        doAnyIndividualOwn25percent: (companyName: string) => `Czy którakolwiek osoba posiada 25% lub więcej udziałów w ${companyName}?`,
        areThereMoreIndividualsWhoOwn25percent: (companyName: string) => `Czy są jeszcze inne osoby, które posiadają 25% lub więcej udziałów w ${companyName}?`,
        regulationRequiresUsToVerifyTheIdentity: 'Przepisy wymagają od nas weryfikacji tożsamości każdej osoby, która posiada ponad 25% udziałów w firmie.',
        companyOwner: 'Właściciel firmy',
        enterLegalFirstAndLastName: 'Jakie jest oficjalne imię i nazwisko właściciela?',
        legalNameSubtitle: 'Wprowadź pełne imię i nazwisko właściciela zgodnie z dokumentem tożsamości.',
        legalFirstName: 'Imię (zgodnie z dokumentem tożsamości)',
        legalLastName: 'Nazwisko zgodne z dokumentami',
        enterTheDateOfBirthOfTheOwner: 'Jaka jest data urodzenia właściciela?',
        enterTheSSN: 'Jakie są ostatnie 4 cyfry numeru Social Security właściciela?',
        dontWorry: 'Spokojnie, nie przeprowadzamy żadnych osobistych kontroli kredytowych!',
        enterTheOwnersAddress: 'Jaki jest adres właściciela?',
        letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
        legalName: 'Imię i nazwisko (pełne)',
        address: 'Adres',
        byAddingThisBankAccount: 'Dodając to konto bankowe, potwierdzasz, że przeczytałeś(-aś), rozumiesz i akceptujesz',
        owners: 'Właściciele',
    },
    ownershipInfoStep: {
        ownerInfo: 'Informacje o właścicielu',
        businessOwner: 'Właściciel firmy',
        signerInfo: 'Dane podpisującego',
        doYouOwn: (companyName: string) => `Czy posiadasz 25% lub więcej udziałów w ${companyName}?`,
        doesAnyoneOwn: (companyName: string) => `Czy którakolwiek osoba posiada 25% lub więcej udziałów w ${companyName}?`,
        regulationsRequire: 'Przepisy wymagają od nas zweryfikowania tożsamości każdej osoby, która posiada więcej niż 25% udziałów w firmie.',
        legalFirstName: 'Imię (zgodnie z dokumentem tożsamości)',
        legalLastName: 'Nazwisko zgodne z dokumentami',
        whatsTheOwnersName: 'Jakie jest oficjalne imię i nazwisko właściciela?',
        whatsYourName: 'Jak brzmi Twoje oficjalne imię i nazwisko?',
        whatPercentage: 'Jaki procent firmy należy do właściciela?',
        whatsYoursPercentage: 'Jaki procent firmy posiadasz?',
        ownership: 'Własność',
        whatsTheOwnersDOB: 'Jaka jest data urodzenia właściciela?',
        whatsYourDOB: 'Jaka jest twoja data urodzenia?',
        whatsTheOwnersAddress: 'Jaki jest adres właściciela?',
        whatsYourAddress: 'Jaki jest twój adres?',
        whatsTheOwnersSSN: 'Jaki jest numer Social Security właściciela?',
        whatsYourSSN: 'Jaki jest twój numer ubezpieczenia społecznego?',
        whatsYourNationality: 'Jaki jest Twój kraj obywatelstwa?',
        whatsTheOwnersNationality: 'Jaki jest kraj obywatelstwa właściciela?',
        countryOfCitizenship: 'Kraj obywatelstwa',
        dontWorry: 'Spokojnie, nie przeprowadzamy żadnych osobistych kontroli kredytowych!',
        whyDoWeAsk: 'Dlaczego o to prosimy?',
        letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
        legalName: 'Imię i nazwisko (pełne)',
        ownershipPercentage: 'Procent udziałów',
        areThereOther: (companyName: string) => `Czy są inne osoby, które posiadają 25% lub więcej udziałów w ${companyName}?`,
        owners: 'Właściciele',
        addCertified: 'Dodaj potwierdzone drzewo organizacyjne pokazujące beneficjentów rzeczywistych',
        regulationRequiresChart:
            'Przepisy wymagają, abyśmy zebrali poświadczoną kopię schematu własności, który pokazuje każdą osobę fizyczną lub podmiot posiadający 25% lub więcej udziałów w firmie.',
        uploadEntity: 'Prześlij schemat własności podmiotu',
        noteEntity: 'Uwaga: wykres struktury własnościowej jednostki musi być podpisany przez Twojego księgowego, doradcę prawnego lub poświadczony notarialnie.',
        certified: 'Poświadczony schemat własności podmiotu',
        selectCountry: 'Wybierz kraj',
        findCountry: 'Znajdź kraj',
        address: 'Adres',
        chooseFile: 'Wybierz plik',
        uploadDocuments: 'Prześlij dodatkową dokumentację',
        pleaseUpload:
            'Prześlij poniżej dodatkową dokumentację, aby pomóc nam zweryfikować Twoją tożsamość jako bezpośredniego lub pośredniego właściciela co najmniej 25% podmiotu gospodarczego.',
        acceptedFiles: 'Akceptowane formaty plików: PDF, PNG, JPEG. Łączny rozmiar plików w każdej sekcji nie może przekroczyć 5 MB.',
        proofOfBeneficialOwner: 'Dowód beneficjenta rzeczywistego',
        proofOfBeneficialOwnerDescription:
            'Prosimy o dostarczenie podpisanego oświadczenia oraz schematu organizacyjnego od biegłego rewidenta, notariusza lub prawnika, potwierdzających posiadanie 25% lub więcej udziałów w firmie. Dokument musi być opatrzony datą z ostatnich trzech miesięcy i zawierać numer licencji osoby podpisującej.',
        proofOfBeneficialOwnerDescriptionCA:
            'Podaj formularz Schedule 50 (informacje o akcjonariuszach) z Twojego najnowszego zeznania T2 od podatku dochodowego od osób prawnych, pokazujący każdą osobę fizyczną, która posiada 25% lub więcej udziałów w firmie.',
        copyOfID: 'Kopia dokumentu tożsamości rzeczywistego właściciela',
        copyOfIDDescription: 'Przykłady: paszport, prawo jazdy itp.',
        proofOfAddress: 'Potwierdzenie adresu rzeczywistego właściciela',
        proofOfAddressDescription: 'Przykłady: rachunek za media, umowa najmu itp.',
        codiceFiscale: 'Codice fiscale/ID podatkowy',
        codiceFiscaleDescription:
            'Prześlij nagranie wideo z wizyty w siedzibie firmy lub zarejestrowanej rozmowy z osobą uprawnioną do podpisu. Osoba ta musi podać: imię i nazwisko, datę urodzenia, nazwę firmy, numer rejestracyjny, numer identyfikacji podatkowej, adres siedziby, rodzaj prowadzonej działalności oraz cel prowadzenia rachunku.',
    },
    completeVerificationStep: {
        completeVerification: 'Zakończ weryfikację',
        confirmAgreements: 'Potwierdź poniższe zgody.',
        certifyTrueAndAccurate: 'Oświadczam, że podane informacje są prawdziwe i dokładne',
        certifyTrueAndAccurateError: 'Potwierdź, że informacje są prawdziwe i dokładne',
        isAuthorizedToUseBankAccount: 'Jestem upoważniony(-a) do korzystania z tego firmowego konta bankowego na wydatki służbowe',
        isAuthorizedToUseBankAccountError: 'Musisz być osobą zasiadającą we władzach firmy z upoważnieniem do obsługi firmowego rachunku bankowego',
        termsAndConditions: 'warunki i zasady',
    },
    connectBankAccountStep: {
        validateYourBankAccount: 'Zweryfikuj swoje konto bankowe',
        validateButtonText: 'Zatwierdź',
        validationInputLabel: 'Transakcja',
        maxAttemptsReached: 'Weryfikacja tego konta bankowego została wyłączona z powodu zbyt wielu nieprawidłowych prób.',
        description: `W ciągu 1–2 dni roboczych wyślemy na Twoje konto bankowe trzy (3) niewielkie transakcje z nadawcy o nazwie podobnej do „Expensify, Inc. Validation”.`,
        descriptionCTA: 'Wprowadź kwotę każdej transakcji w polach poniżej. Przykład: 1,51.',
        letsChatText: 'Już prawie gotowe! Musimy z Twoją pomocą zweryfikować jeszcze kilka ostatnich informacji na czacie. Gotowy/a?',
        enable2FATitle: 'Zabezpiecz się przed oszustwami, włącz uwierzytelnianie dwuskładnikowe (2FA)',
        enable2FAText: 'Poważnie podchodzimy do kwestii bezpieczeństwa. Skonfiguruj teraz uwierzytelnianie dwuskładnikowe (2FA), aby dodać dodatkową warstwę ochrony swojego konta.',
        secureYourAccount: 'Zabezpiecz swoje konto',
    },
    countryStep: {
        confirmBusinessBank: 'Potwierdź walutę i kraj firmowego konta bankowego',
        confirmCurrency: 'Potwierdź walutę i kraj',
        yourBusiness: 'Waluta firmowego konta bankowego musi być taka sama jak waluta Twojej przestrzeni roboczej.',
        youCanChange: 'Możesz zmienić walutę swojego workspace’u w swoim',
        findCountry: 'Znajdź kraj',
        selectCountry: 'Wybierz kraj',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `To konto bankowe musi zostać powiązane z przestrzenią roboczą. Przejdź do <a href="${workspaceRoute}">Przestrzeni roboczych</a>, wybierz swoją przestrzeń roboczą, a następnie przejdź do Przepływy pracy > Płatności > Dodaj konto bankowe.`,
        },
    },
    bankInfoStep: {
        whatAreYour: 'Jakie są dane Twojego firmowego konta bankowego?',
        letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda w porządku.',
        thisBankAccount: 'To konto bankowe będzie używane do płatności firmowych w Twoim obszarze roboczym',
        accountNumber: 'Numer konta',
        accountHolderNameDescription: 'Imię i nazwisko upoważnionego sygnatariusza',
    },
    signerInfoStep: {
        signerInfo: 'Dane podpisującego',
        areYouDirector: (companyName: string) => `Czy jesteś dyrektorem w firmie ${companyName}?`,
        regulationRequiresUs: 'Przepisy wymagają od nas potwierdzenia, czy podpisujący ma uprawnienia do podjęcia tej czynności w imieniu firmy.',
        whatsYourName: 'Jak brzmi Twoje imię i nazwisko zgodnie z dokumentami',
        fullName: 'Imię i nazwisko (pełne)',
        whatsYourJobTitle: 'Jakie jest Twoje stanowisko?',
        jobTitle: 'Stanowisko zawodowe',
        whatsYourDOB: 'Jaka jest twoja data urodzenia?',
        uploadID: 'Prześlij dokument tożsamości i potwierdzenie adresu',
        personalAddress: 'Potwierdzenie adresu zamieszkania (np. rachunek za media)',
        letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
        legalName: 'Imię i nazwisko (pełne)',
        proofOf: 'Potwierdzenie adresu zamieszkania',
        enterOneEmail: (companyName: string) => `Wpisz adres e-mail dyrektora w firmie ${companyName}`,
        regulationRequiresOneMoreDirector: 'Przepisy wymagają co najmniej jednego dodatkowego dyrektora jako sygnatariusza.',
        bothSignersMustBeOnIllionReport: 'Obaj sygnatariusze muszą być wymienieni jako dyrektorzy w raporcie illion firmy. Nie mogą to być przypadkowe dwie osoby z firmy.',
        signerMustBeOnIllionReport: 'Dyrektor, którego dodasz jako sygnatariusza, musi figurować w raporcie illion firmy.',
        hangTight: 'Chwileczkę…',
        enterTwoEmails: (companyName: string) => `Wpisz adresy e-mail dwóch dyrektorów w firmie ${companyName}`,
        sendReminder: 'Wyślij przypomnienie',
        chooseFile: 'Wybierz plik',
        weAreWaiting: 'Czekamy, aż pozostałe osoby potwierdzą swoją tożsamość jako dyrektorzy firmy.',
        id: 'Kopia dowodu tożsamości',
        proofOfDirectors: 'Potwierdzenie powołania dyrektora/dyrektorów',
        proofOfDirectorsDescription: 'Przykłady: profil korporacyjny Oncorp lub rejestracja firmy.',
        codiceFiscale: 'Kod fiskalny',
        codiceFiscaleDescription: 'Codice Fiscale dla sygnatariuszy, użytkowników upoważnionych i beneficjentów rzeczywistych.',
        PDSandFSG: 'Dokumenty ujawniające PDS, FSG + TMD',
        PDSandFSGDescription: Str.dedent(`
            Nasze partnerstwo z Corpay wykorzystuje połączenie API, aby skorzystać z ich rozległej sieci międzynarodowych partnerów bankowych i dzięki temu obsługiwać Globalne Zwroty w Expensify. Zgodnie z australijskimi przepisami udostępniamy ci Financial Services Guide (FSG), Product Disclosure Statement (PDS) oraz Target Market Determination (TMD) firmy Corpay.

            Przeczytaj uważnie dokumenty FSG, PDS i TMD, ponieważ zawierają one pełne informacje i ważne szczegóły na temat produktów i usług oferowanych przez Corpay. Zachowaj te dokumenty do przyszłego wglądu.
        `),
        pleaseUpload: 'Prześlij poniżej dodatkową dokumentację, abyśmy mogli zweryfikować Twoją tożsamość jako dyrektora firmy.',
        enterSignerInfo: 'Wprowadź dane sygnatariusza',
        thisStep: 'Ten krok został ukończony',
        isConnecting: (bankAccountLastFour: string | undefined, currency: string | undefined) =>
            `dodaje konto bankowe w ${currency} z numerem kończącym się na ${bankAccountLastFour}. Podaj swoje dane sygnatariusza jako dyrektor, aby to konto bankowe mogło być używane do wypłaty wynagrodzeń pracownikom.`,
        error: {
            emailsMustBeDifferent: 'Adresy e-mail muszą być różne',
        },
    },
    agreementsStep: {
        bankStatement: 'Wyciąg bankowy',
        bankStatementDescription: 'Dołącz aktualny wyciąg bankowy z ostatnich trzech miesięcy dla firmowego rachunku bankowego, który chcesz połączyć.',
        agreements: 'Umowy',
        pleaseConfirm: 'Potwierdź poniższe zgody',
        regulationRequiresUs: 'Przepisy wymagają od nas weryfikacji tożsamości każdej osoby, która posiada ponad 25% udziałów w firmie.',
        iAmAuthorized: 'Mam upoważnienie do korzystania z firmowego rachunku bankowego na wydatki służbowe.',
        iCertify: 'Oświadczam, że podane informacje są prawdziwe i dokładne.',
        iAcceptTheTermsAndConditions: `Akceptuję <a href="https://www.corpay.com/cross-border/terms">warunki i zasady</a>.`,
        iAcceptTheTermsAndConditionsAccessibility: 'Akceptuję warunki.',
        accept: 'Zaakceptuj i dodaj konto bankowe',
        iConsentToThePrivacyNotice: 'Wyrażam zgodę na <a href="https://www.corpay.com/privacy-policy">informację o prywatności</a>.',
        iConsentToThePrivacyNoticeAccessibility: 'Wyrażam zgodę na informację o prywatności.',
        error: {
            authorized: 'Musisz być osobą zasiadającą we władzach firmy z upoważnieniem do obsługi firmowego rachunku bankowego',
            certify: 'Potwierdź, że informacje są prawdziwe i dokładne',
            consent: 'Wyraź zgodę na informację o prywatności',
        },
    },
    docusignStep: {
        subheader: 'Formularz DocuSign',
        pleaseComplete:
            'Wypełnij proszę formularz autoryzacji ACH, korzystając z poniższego linku DocuSign, a następnie prześlij tutaj podpisaną kopię, abyśmy mogli pobierać środki bezpośrednio z Twojego konta bankowego',
        pleaseCompleteTheBusinessAccount: 'Proszę wypełnić wniosek o konto firmowe – ustalenie polecenia zapłaty',
        pleaseCompleteTheDirect:
            'Uzupełnij proszę Uzgodnienie polecenia zapłaty, korzystając z poniższego linku DocuSign, a następnie prześlij tutaj podpisaną kopię, abyśmy mogli pobierać środki bezpośrednio z Twojego konta bankowego.',
        takeMeTo: 'Przejdź do DocuSign',
        uploadAdditional: 'Prześlij dodatkową dokumentację',
        pleaseUpload: 'Prześlij formularz DEFT i stronę z podpisem DocuSign',
        pleaseUploadTheDirect: 'Prześlij proszę Uzgodnienia Dotyczące Polecenia Zapłaty oraz stronę z podpisem DocuSign',
    },
    finishStep: {
        letsFinish: 'Dokończmy to na czacie!',
        thanksFor:
            'Dziękujemy za te informacje. Dedykowany agent wsparcia przejrzy teraz Twoje dane. Skontaktujemy się z Tobą, jeśli będziemy potrzebować czegoś jeszcze, ale w międzyczasie możesz śmiało pisać do nas z wszelkimi pytaniami.',
        iHaveA: 'Mam pytanie',
        enable2FA: 'Włącz uwierzytelnianie dwuskładnikowe (2FA), aby zapobiec oszustwom',
        weTake: 'Poważnie podchodzimy do kwestii bezpieczeństwa. Skonfiguruj teraz uwierzytelnianie dwuskładnikowe (2FA), aby dodać dodatkową warstwę ochrony swojego konta.',
        secure: 'Zabezpiecz swoje konto',
    },
    documentsStep: {
        beforeYouGo: 'Zanim przejdziesz dalej, potrzebujemy kilku dokumentów do weryfikacji informacji',
        subheader: 'Weryfikacja',
        verificationFailed: 'Weryfikacja nie powiodła się, dlatego potrzebujemy dodatkowych dokumentów do potwierdzenia Twojej tożsamości i firmy',
        taxIDVerification: 'Weryfikacja numeru podatkowego',
        taxIDVerificationDescription: Str.dedent(`
            Prześlij jeden z poniższych plików:
            • List przydziału TIN/EIN z IRS
            • Potwierdzenie wniosku TIN/EIN z IRS (zwykle zawiera „Congratulations! The EIN has been successfully assigned”)
            • Pismo o zwolnieniu podatkowym z IRS zawierające nazwę firmy i EIN
        `),
        nameChangeDocument: 'Dokument zmiany nazwy',
        nameChangeDocumentDescription: 'Jeśli nazwa firmy zmieniła się od momentu złożenia wniosku o TIN/EIN, dokument ten jest wymagany do weryfikacji podanego numeru podatkowego',
        companyAddressVerification: 'Weryfikacja adresu firmy',
        companyAddressVerificationDescription: Str.dedent(`
            Prześlij jeden z poniższych plików:
            • Aktualny rachunek za media z nazwą i adresem firmy
            • Wyciąg bankowy z nazwą i adresem firmy
            • Aktualna umowa najmu z podpisaną stroną zawierającą nazwę i adres firmy
            • Dokument ubezpieczeniowy z nazwą i adresem firmy
            • Dokument przydziału TIN z nazwą i adresem firmy
        `),
        userAddressVerification: 'Weryfikacja adresu',
        userAddressVerificationDescription: Str.dedent(`
            Prześlij jeden z poniższych plików:
            • Karta rejestracji wyborcy
            • Prawo jazdy
            • Wyciąg bankowy
            • Rachunek za media
        `),
        userDOBVerification: 'Weryfikacja daty urodzenia',
        userDOBVerificationDescription: 'Prześlij dokument tożsamości wydany w USA',
        finishViaChat: 'Zakończ przez czat',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: 'Chwileczkę',
        explanationLine: 'Sprawdzamy Twoje informacje. Wkrótce będziesz mógł/mogła przejść do kolejnych kroków.',
    },
    session: {
        offlineMessageRetry: 'Wygląda na to, że jesteś offline. Sprawdź swoje połączenie i spróbuj ponownie.',
    },
    travel: {
        header: 'Zarezerwuj podróż',
        title: 'Podróżuj mądrze',
        subtitle: 'Użyj Expensify Travel, aby otrzymać najlepsze oferty podróży i zarządzać wszystkimi wydatkami służbowymi w jednym miejscu.',
        features: {
            saveMoney: 'Oszczędzaj na swoich rezerwacjach',
            alerts: 'Otrzymuj alerty w czasie rzeczywistym, gdy Twoje plany podróży się zmienią',
        },
        bookTravel: 'Zarezerwuj podróż',
        bookDemo: 'Umów demo',
        bookADemo: 'Umów demo',
        toLearnMore: 'aby dowiedzieć się więcej.',
        termsAndConditions: {
            header: 'Zanim przejdziemy dalej…',
            title: 'Przejrzyj regulamin',
            label: 'Zgadzam się z warunkami korzystania z usługi',
            subtitle: `Prosimy o zaakceptowanie <a href="${CONST.TRAVEL_TERMS_URL}">warunków korzystania z usługi i regulaminu</a> Expensify Travel.`,
            error: 'Aby kontynuować, musisz zaakceptować regulamin Expensify Travel',
            defaultWorkspaceError:
                'Aby włączyć Expensify Travel, musisz ustawić domyślne miejsce pracy. Przejdź do Ustawienia > Miejsca pracy > kliknij trzy pionowe kropki obok miejsca pracy > Ustaw jako domyślne miejsce pracy, a następnie spróbuj ponownie!',
        },
        flight: 'Lot',
        flightDetails: {
            passenger: 'Pasażer',
            layover: (layover: string) => `<muted-text-label>Masz <strong>${layover} międzylądowanie</strong> przed tym lotem</muted-text-label>`,
            takeOff: 'StartStart',
            landing: 'Strona główna',
            seat: 'Miejsce',
            class: 'Klasa kabiny',
            recordLocator: 'Kod rezerwacji',
            cabinClasses: {
                unknown: 'Nieznane',
                economy: 'Klasa ekonomiczna',
                premiumEconomy: 'Klasa Premium Economy',
                business: 'Firma',
                first: 'Pierwszy',
            },
        },
        hotel: 'Hotel',
        hotelDetails: {
            guest: 'Gość',
            checkIn: 'Zameldowanie',
            checkOut: 'Wykwaterowanie',
            roomType: 'Rodzaj pokoju',
            cancellation: 'Zasady anulowania',
            cancellationUntil: 'Bezpłatne anulowanie do',
            hotelLocalTime: 'czas lokalny hotelu',
            confirmation: 'Numer potwierdzenia',
            cancellationPolicies: {
                unknown: 'Nieznane',
                nonRefundable: 'Bezzwrotne',
                freeCancellationUntil: 'Bezpłatne anulowanie do',
                partiallyRefundable: 'Częściowo podlegające zwrotowi',
            },
        },
        car: 'Samochód',
        carDetails: {
            rentalCar: 'Wynajem samochodu',
            pickUp: 'Odbiór',
            dropOff: 'Miejsce zwrotu',
            driver: 'Kierowca',
            carType: 'Typ samochodu',
            cancellation: 'Zasady anulowania',
            cancellationUntil: 'Bezpłatne anulowanie do',
            freeCancellation: 'Bezpłatne odwołanie',
            confirmation: 'Numer potwierdzenia',
        },
        train: 'Szyna',
        trainDetails: {
            passenger: 'Pasażer',
            departs: 'Odjazd',
            arrives: 'Przyjazd',
            coachNumber: 'Numer wagonu',
            seat: 'Miejsce',
            fareDetails: 'Szczegóły taryfy',
            confirmation: 'Numer potwierdzenia',
        },
        viewTrip: 'Zobacz podróż',
        modifyTrip: 'Zmodyfikuj podróż',
        tripSupport: 'Wsparcie podróży',
        tripDetails: 'Szczegóły podróży',
        viewTripDetails: 'Zobacz szczegóły podróży',
        trip: 'Podróż',
        trips: 'Podróże',
        tripSummary: 'Podsumowanie podróży',
        departs: 'Odjazd',
        errorMessage: 'Coś poszło nie tak. Spróbuj ponownie później.',
        phoneError: (phoneErrorMethodsRoute: string) => `<rbr>Aby zarezerwować podróż, <a href="${phoneErrorMethodsRoute}">dodaj służbowy adres e‑mail jako swój główny login</a>.</rbr>`,
        domainSelector: {headline: 'Którą domenę chcesz skonfigurować?', title: 'Domena', subtitle: 'Wybierz domenę do konfiguracji Expensify Travel.', recommended: 'Polecane'},
        workspaceAddress: {headline: 'Jaki jest adres twojej firmy?'},
        domainPermissionInfo: {
            title: 'Domena',
            restriction: (domain: string) =>
                `Nie masz uprawnień, aby włączyć Expensify Travel dla domeny <strong>${domain}</strong>. Zamiast tego poproś kogoś z tej domeny o włączenie Travel.`,
            accountantInvitation: `Jeśli jesteś księgowym, rozważ dołączenie do programu <a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">ExpensifyApproved! dla księgowych</a>, aby włączyć podróże dla tej domeny.`,
        },
        publicDomainError: {
            title: 'Pierwsze kroki z Expensify Travel',
            message: `Musisz używać służbowego adresu e-mail (np. name@company.com) z Expensify Travel, a nie prywatnego adresu e-mail (np. name@gmail.com).`,
        },
        blockedFeatureModal: {
            title: 'Expensify Travel zostało wyłączone',
            message: `Twój administrator wyłączył Expensify Travel. Postępuj zgodnie z firmową polityką rezerwacji przy organizowaniu podróży.`,
        },
        verifyCompany: {
            title: 'Przeglądamy Twoje zgłoszenie…',
            message: `Po naszej stronie wykonujemy teraz kilka kontroli, aby upewnić się, że Twoje konto jest gotowe na Expensify Travel. Wkrótce się z Tobą skontaktujemy!`,
            confirmText: 'Rozumiem',
            conciergeMessage: ({domain}: {domain: string}) => `Włączenie podróży nie powiodło się dla domeny: ${domain}. Sprawdź i włącz podróże dla tej domeny.`,
        },
        updates: {
            bookingTicketed: (airlineCode: string, origin: string, destination: string, startDate: string, confirmationID = '') =>
                `Twój lot ${airlineCode} (${origin} → ${destination}) w dniu ${startDate} został zarezerwowany. Kod potwierdzający: ${confirmationID}`,
            ticketVoided: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Twój bilet na lot ${airlineCode} (${origin} → ${destination}) w dniu ${startDate} został unieważniony.`,
            ticketRefunded: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Twój bilet na lot ${airlineCode} (${origin} → ${destination}) w dniu ${startDate} został zwrócony lub wymieniony.`,
            flightCancelled: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Twój lot ${airlineCode} (${origin} → ${destination}) w dniu ${startDate}} został odwołany przez linię lotniczą.`,
            flightScheduleChangePending: (airlineCode: string) => `Linie lotnicze zaproponowały zmianę rozkładu dla lotu ${airlineCode}; oczekujemy na potwierdzenie.`,
            flightScheduleChangeClosed: (airlineCode: string, startDate?: string) => `Zmiana planu potwierdzona: lot ${airlineCode} odlatyje teraz o ${startDate}.`,
            flightUpdated: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Twój lot ${airlineCode} (${origin} → ${destination}) w dniu ${startDate} został zaktualizowany.`,
            flightCabinChanged: (airlineCode: string, cabinClass?: string) => `Twoja klasa kabiny została zaktualizowana na ${cabinClass} w locie ${airlineCode}.`,
            flightSeatConfirmed: (airlineCode: string) => `Twój przydział miejsca na locie ${airlineCode} został potwierdzony.`,
            flightSeatChanged: (airlineCode: string) => `Twoje miejsce na locie ${airlineCode} zostało zmienione.`,
            flightSeatCancelled: (airlineCode: string) => `Twoja przydzielona miejscówka na locie ${airlineCode} została usunięta.`,
            paymentDeclined: 'Płatność za rezerwację lotu nie powiodła się. Spróbuj ponownie.',
            bookingCancelledByTraveler: (type: string, id = '') => `Anulowano Twoją rezerwację ${type} ${id}.`,
            bookingCancelledByVendor: (type: string, id = '') => `Dostawca anulował Twoją rezerwację typu ${type} ${id}.`,
            bookingRebooked: (type: string, id = '') => `Twoja rezerwacja (${type}) została ponownie zarezerwowana. Nowy numer potwierdzenia: ${id}.`,
            bookingUpdated: (type: string) => `Twoja rezerwacja (${type}) została zaktualizowana. Sprawdź nowe szczegóły w planie podróży.`,
            railTicketRefund: (origin: string, destination: string, startDate: string) =>
                `Twój bilet kolejowy z ${origin} do ${destination} na ${startDate} został zwrócony. Zostanie przetworzony kredyt.`,
            railTicketExchange: (origin: string, destination: string, startDate: string) => `Twój bilet kolejowy z ${origin} → ${destination} na ${startDate} został wymieniony.`,
            railTicketUpdate: (origin: string, destination: string, startDate: string) => `Twój bilet kolejowy z ${origin} → ${destination} na ${startDate} został zaktualizowany.`,
            defaultUpdate: (type: string) => `Twoja rezerwacja (${type}) została zaktualizowana.`,
            hotelBooked: (hotelName: string, startDate: string) => `Twoja rezerwacja hotelu w ${hotelName} (zameldowanie ${startDate}) została dokonana.`,
            carBooked: (vendor: string, startDate: string) => `Twój wynajem samochodu w ${vendor} (odbiór ${startDate}) został zarezerwowany.`,
            railTicketBooked: (origin: string, destination: string, startDate: string) => `Twój bilet kolejowy z ${origin} do ${destination} na ${startDate} został zarezerwowany.`,
            defaultBooked: (type: string) => `Twoja rezerwacja typu ${type} została dokonana.`,
        },
        flightTo: 'Lot do',
        trainTo: 'Pociąg do',
        carRental: 'wynajem samochodu',
        nightIn: 'nocleg w',
        nightsIn: 'noce w',
        taxID: {
            headline: 'Jaki jest twój numer identyfikacji podatkowej firmy?',
            title: 'NIP',
            subtitle: 'Podaj swój numer identyfikacji podatkowej podmiotu prawnego, żebyśmy mogli skonfigurować rozliczenia za podróże w twojej lokalnej walucie.',
            inputLabel: 'NIP podmiotu prawnego',
            error: {required: 'Podaj swój identyfikator podatkowy podmiotu prawnego.'},
        },
        nudge: {
            airfareManual:
                'Wiesz, że możesz rezerwować loty bezpośrednio w Expensify i nadal zbierać mile w swoich programach lojalnościowych dla często podróżujących? Następnym razem uniknij kłopotu ręcznego tworzenia wydatku i po prostu zarezerwuj przez <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            airfareCard:
                'Wiesz, że możesz rezerwować loty bezpośrednio w Expensify i nadal zbierać mile w swoich programach lojalnościowych linii lotniczych? Paragony też są automatycznie przesyłane za Ciebie. Następnym razem po prostu zarezerwuj lot przez <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            hotelManual:
                'Wiesz, że możesz rezerwować pobyty w hotelach bezpośrednio w Expensify i nadal korzystać ze swoich programów lojalnościowych hoteli? Następnym razem uniknij kłopotu z ręcznym tworzeniem wydatku i po prostu zarezerwuj przez <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelCard:
                'Wiesz, że możesz rezerwować pobyty w hotelach bezpośrednio w Expensify i nadal korzystać ze swoich programów lojalnościowych hoteli? Następnym razem po prostu zarezerwuj przez <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            carManual:
                'Wiesz, że możesz rezerwować wynajem samochodów bezpośrednio w Expensify i nadal korzystać ze swoich programów lojalnościowych wypożyczalni? Następnym razem uniknij kłopotu z ręcznym tworzeniem wydatku i po prostu zarezerwuj przez <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            carCard:
                'Wiesz, że możesz rezerwować samochody w Expensify i nadal korzystać ze swoich programów lojalnościowych wypożyczalni? Następnym razem po prostu zarezerwuj przez <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            railManual:
                'Wiesz, że możesz rezerwować przejazdy pociągiem bezpośrednio w Expensify i nadal korzystać ze swoich programów lojalnościowych kolei oraz kart zniżkowych? Następnym razem uniknij kłopotu ręcznego tworzenia wydatku i po prostu zarezerwuj przez <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            railCard:
                'Wiesz, że możesz rezerwować przejazdy pociągiem bezpośrednio w Expensify i wciąż korzystać ze swoich programów lojalnościowych kolei oraz kart zniżkowych? Paragony też są automatycznie przesyłane za ciebie. Następnym razem po prostu zarezerwuj podróż przez <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            hotelBlockManual:
                'Wiesz, że możesz rezerwować i zarządzać takimi wyjazdami grupowymi bezpośrednio w Expensify? Oszczędź sobie zachodu następnym razem i wypróbuj nasze narzędzie <a href="https://help.expensify.com/travel/hubs/event-management/">Travel Events</a>.',
            hotelBlockCard:
                'Wiesz, że możesz rezerwować i zarządzać takimi wyjazdami grupowymi bezpośrednio w Expensify? Oszczędź sobie zachodu następnym razem i wypróbuj nasze narzędzie <a href="https://help.expensify.com/travel/hubs/event-management/">Travel Events</a>.',
        },
        memberAccessDisabledModal: {
            title: 'Podróże są dla ciebie wyłączone',
            message: 'Administrator twojej przestrzeni roboczej wyłączył dla ciebie Expensify Travel. Skontaktuj się ze swoim administratorem, żeby uzyskać dostęp.',
            adminMessage: 'Expensify Travel jest dla ciebie wyłączone w tym workspace. Możesz je włączyć w Członkowie > Dostęp do Travel.',
        },
        defaultWorkspaceTravelDisabled: {
            title: 'Nie możesz jeszcze rezerwować podróży',
            message:
                'Jesteś członkiem przestrzeni roboczej z włączonymi podróżami, ale nie jest to twoja domyślna przestrzeń robocza. Aby dokonać rezerwacji, włącz podróże w swojej domyślnej przestrzeni roboczej albo zmień domyślną przestrzeń roboczą na taką, która ma włączone podróże.',
        },
        approval: {
            status: {outstanding: 'Nierozliczone', approved: 'Zatwierdzone', rejected: 'Odrzucono', canceled: 'Anulowano'},
            deadline: {
                softApproval: (time: string) => `Zostanie automatycznie zatwierdzone za ${time}. Do tego czasu możesz bezpłatnie anulować.`,
                hardApproval: (time: string) => `Automatycznie anuluje się za ${time}, jeśli nie zostanie zatwierdzone.`,
                passed: 'Termin zatwierdzenia minął.',
            },
            genericError: 'Nie udało się zaktualizować tej rezerwacji. Spróbuj ponownie.',
            noLongerNeedsApproval: 'Ta rezerwacja nie wymaga już twojej akceptacji.',
            approveAll: 'Zatwierdź wszystko',
            rejectBookingTitle: 'Odrzuć rezerwację',
            rejectBookingDescription: 'Daj im znać, dlaczego ta rezerwacja nie wypali.',
            rejectReasonOptional: 'Powód odrzucenia (opcjonalnie)',
        },
        bookingCount: ({count}: {count: number}) => ({
            one: '1 rezerwacja',
            few: `${count} rezerwacje`,
            many: `${count} rezerwacji`,
            other: `${count} rezerwacji`,
        }),
        flightBooking: {
            roundTrip: 'Podróż w obie strony',
            oneWay: 'W jedną stronę',
            multiCity: 'Wieloodcinkowa',
        },
    },
    workspace: {
        common: {
            card: 'Karty',
            expensifyCard: 'Karta Expensify',
            companyCards: 'Firmowe karty',
            personalCards: 'Osobiste karty',
            workflows: 'Przepływy pracy',
            workspace: 'Przestrzeń robocza',
            findWorkspace: 'Znajdź przestrzeń roboczą',
            active: 'Aktywna',
            archived: 'Zarchiwizowana',
            workspaceStatus: 'Status przestrzeni roboczej',
            findRoom: 'Znajdź pokój',
            emptyRoomsTitle: 'Brak pokoi do wyświetlenia',
            emptyRoomsSubtitle: 'Pokoje w tym obszarze roboczym pojawią się tutaj.',
            emptyRoomsArchivedTitle: 'Te pokoje są zarchiwizowane',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">Przywróć to miejsce pracy z archiwum</a>, żeby używać ich ponownie.</centered-text></muted-text>`,
            edit: 'Edytuj przestrzeń roboczą',
            enabled: 'Włączone',
            disabled: 'Wyłączone',
            everyone: 'Wszyscy',
            delete: 'Usuń przestrzeń roboczą',
            settings: 'Ustawienia',
            categories: 'Kategorie',
            vendors: 'Dostawcy',
            noVendorsFound: 'Nie znaleziono dostawców',
            noVendorsFoundDescription: 'Dodaj dostawców w oprogramowaniu księgowym i ponownie zsynchronizuj połączenie.',
            tags: 'Tagi',
            customField1: 'Niestandardowe pole 1',
            customField2: 'Niestandardowe pole 2',
            customFieldHint: 'Dodaj niestandardowe kodowanie, które będzie stosowane do wszystkich wydatków tego członka.',
            reports: 'Raporty',
            reportFields: 'Pola raportu',
            invoiceFields: 'Pola faktury',
            reportTitle: 'Tytuł raportu',
            reportField: 'Pole raportu',
            taxes: 'Podatki',
            bills: 'Rachunki',
            invoices: 'Faktury',
            perDiem: 'Dieta',
            travel: 'Podróże',
            members: 'Członkowie',
            accounting: 'Księgowość',
            mcp: 'MCP',
            receiptPartners: 'Partnerzy paragonów',
            rules: 'Zasady',
            displayedAs: 'Wyświetlane jako',
            plan: 'Plan',
            profile: 'Przegląd',
            bankAccount: 'Konto bankowe',
            testTransactions: 'Transakcje testowe',
            issueAndManageCards: 'Wydawaj i zarządzaj kartami',
            reconcileCards: 'Uzgodnij karty',
            selectAll: 'Zaznacz wszystko',
            selected: () => ({
                one: 'Wybrano 1 pozycję',
                other: (count: number) => `Wybrano: ${count}`,
            }),
            settlementFrequency: 'Częstotliwość rozliczeń',
            setAsDefault: 'Ustaw jako domyślne miejsce pracy',
            defaultNote: `Paragony wysłane na ${CONST.EMAIL.RECEIPTS} pojawią się w tym obszarze roboczym.`,
            archive: 'Zarchiwizuj przestrzeń roboczą',
            archiveConfirmation: 'Czy na pewno chcesz zarchiwizować tę przestrzeń roboczą?',
            archiveWithThirdPartyCardsConfirmation:
                'Na pewno chcesz zarchiwizować tę przestrzeń roboczą? Spowoduje to odłączenie wszystkich kart kredytowych od członków i trwałe usunięcie wszystkich niewysłanych wydatków z karty.',
            archiveWithExpensifyCardsConfirmation:
                'Czy na pewno chcesz zarchiwizować tę przestrzeń roboczą? Spowoduje to ustawienie wszystkich limitów Expensify Card na $0 i automatyczne odrzucanie nowych prób zakupu.',
            unarchive: 'Przywróć z archiwum',
            unarchiveWorkspace: 'Przywróć przestrzeń roboczą z archiwum',
            unarchiveConfirmation: 'Czy na pewno chcesz przywrócić tę przestrzeń roboczą z archiwum?',
            deleteWorkspaceTitle: (workspaceName: string) => `Usunąć ${workspaceName}?`,
            deleteConfirmation: 'Czy na pewno chcesz usunąć tę przestrzeń roboczą?',
            deleteWithCardsConfirmation: 'Na pewno chcesz usunąć tę przestrzeń roboczą? Spowoduje to usunięcie wszystkich źródeł kart i przypisanych kart.',
            deleteOpenExpensifyCardsError: 'Twoja firma wciąż ma Karty Expensify. Prosimy, <concierge-link>skontaktuj się z Concierge</concierge-link>, aby je usunąć.',
            deleteTravelBillingError: 'Twoja firma nadal ma włączone Skonsolidowane Rozliczanie Podróży.',
            outstandingBalanceWarning:
                'Masz zaległe saldo, które musi zostać uregulowane przed usunięciem ostatniego miejsca pracy. Przejdź do ustawień subskrypcji, aby uregulować płatność.',
            settleBalance: 'Przejdź do subskrypcji',
            unavailable: 'Niedostępne miejsce pracy',
            memberNotFound: 'Nie znaleziono członka. Aby zaprosić nową osobę do przestrzeni roboczej, użyj przycisku zaproszenia powyżej.',
            notAuthorized: `Nie masz dostępu do tej strony. Jeśli próbujesz dołączyć do tego obszaru roboczego, poproś właściciela obszaru roboczego, aby dodał Cię jako członka. Coś innego? Skontaktuj się z ${CONST.EMAIL.CONCIERGE}.`,
            goToWorkspace: 'Przejdź do przestrzeni roboczej',
            duplicateWorkspace: 'Zduplikuj przestrzeń roboczą',
            duplicateWorkspacePrefix: 'Duplikuj',
            goToWorkspaces: 'Przejdź do przestrzeni roboczych',
            clearFilter: 'Wyczyść filtr',
            workspaceName: 'Nazwa przestrzeni roboczej',
            workspaceOwner: 'Właściciel',
            keepMeAsAdmin: 'Zachowaj mnie jako administratora',
            workspaceType: 'Typ przestrzeni roboczej',
            workspaceAvatar: 'Awatar przestrzeni roboczej',
            clientID: 'ID klienta',
            clientIDInputHint: 'Wprowadź unikalny identyfikator klienta',
            mustBeOnlineToViewMembers: 'Musisz być online, aby wyświetlić członków tego workspace.',
            moreFeatures: 'Więcej funkcji',
            requested: 'Zamówiono',
            distanceRates: 'Stawki za dystans',
            defaultDescription: 'Jedno miejsce na wszystkie Twoje paragony i wydatki.',
            descriptionHint: 'Udostępnij informacje o tym obszarze roboczym wszystkim członkom.',
            welcomeNote: 'Prosimy o przesyłanie paragonów do zwrotu kosztów za pomocą Expensify, dziękujemy!',
            invitedYouToWorkspace: (inviterName: string, workspaceName: string) => `# ${inviterName} zaprosił(a) Cię do ${workspaceName}`,
            subscription: 'Subskrypcja',
            markAsEntered: 'Oznacz jako wprowadzone ręcznie',
            markAsExported: 'Oznacz jako wyeksportowane',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}) => `Eksportuj do ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
            lineItemLevel: 'Poziom pozycji liniowej',
            reportLevel: 'Poziom raportu',
            topLevel: 'Najwyższy poziom',
            appliedOnExport: 'Nie zaimportowano do Expensify, zastosowane przy eksporcie',
            shareNote: {
                preApproveJoinRequests: (domain: string) => `Wstępnie zatwierdzaj prośby o dołączenie z <strong>${domain}</strong>`,
                header: 'Udostępnij swoją przestrzeń roboczą innym członkom',
                content: (adminsRoomLink: string) =>
                    `Udostępnij ten kod QR lub skopiuj poniższy link, aby członkowie mogli łatwo poprosić o dostęp do Twojego obszaru roboczego. Wszystkie prośby o dołączenie do obszaru roboczego pojawią się w pokoju <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a> do Twojej weryfikacji.`,
            },
            connectTo: (connectionName: AllConnectionName) => `Połącz z ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            createNewConnection: 'Utwórz nowe połączenie',
            reuseExistingConnection: 'Użyj istniejącego połączenia',
            existingConnections: 'Istniejące połączenia',
            existingConnectionsDescription: (connectionName: AllConnectionName) =>
                `Ponieważ wcześniej połączyłeś(-aś) się z ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}, możesz ponownie użyć istniejącego połączenia lub utworzyć nowe.`,
            lastSyncDate: (connectionName: string, formattedDate: string) => `${connectionName} – Ostatnia synchronizacja ${formattedDate}`,
            authenticationError: (connectionName: string) => `Nie można połączyć z ${connectionName} z powodu błędu uwierzytelniania.`,
            learnMore: 'Dowiedz się więcej',
            memberAlternateText: 'Przesyłaj i zatwierdzaj raporty.',
            adminAlternateText: 'Zarządzaj raportami i ustawieniami przestrzeni roboczej.',
            auditorAlternateText: 'Przeglądaj i komentuj raporty.',
            guestAlternateText: 'Przesyłaj raporty z ograniczoną widocznością.',
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return 'Administrator przestrzeni roboczej';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return 'Audytor';
                    case CONST.POLICY.ROLE.GUEST:
                        return 'Gość';
                    case CONST.POLICY.ROLE.EDITOR:
                        return 'Edytor';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return 'Administrator karty';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return 'Administrator osób';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return 'Administrator płatności';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return 'Tylko zatwierdzanie';
                    case CONST.POLICY.ROLE.USER:
                        return 'Członek';
                    default:
                        return 'Członek';
                }
            },
            frequency: {
                manual: 'Ręcznie',
                instant: 'Natychmiast',
                immediate: 'Codziennie',
                trip: 'Według podróży',
                weekly: 'Co tydzień',
                semimonthly: 'Dwa razy w miesiącu',
                monthly: 'Miesięcznie',
            },
            planType: 'Typ planu',
            youCantDowngradeInvoicing:
                'Nie możesz obniżyć planu w subskrypcji rozliczanej fakturą. Aby omówić lub wprowadzić zmiany w swojej subskrypcji, skontaktuj się z opiekunem konta lub Concierge po pomoc.',
            defaultCategory: 'Domyślna kategoria',
            viewTransactions: 'Wyświetl transakcje',
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: 'Bezpośredni',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: 'Brak',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: 'Pośredni',
            },
            budgetFrequency: {monthly: 'miesięcznie', yearly: 'rocznie'},
            budgetFrequencyUnit: {monthly: 'miesiąc', yearly: 'rok'},
            budgetTypeForNotificationMessage: {tag: 'znacznik', category: 'kategoria'},
            policyExpenseChatName: (displayName: string) => `Wydatki ${displayName}`,
            deepDiveExpensifyCard: `<muted-text-label>Transakcje z Karty Expensify będą automatycznie eksportowane do „Konta zobowiązań Karty Expensify” utworzonego dzięki <a href="${CONST.DEEP_DIVE_EXPENSIFY_CARD}">naszej integracji</a>.</muted-text-label>`,
            travelBilling: 'Eksportuj skonsolidowane wydatki z rozliczeń podróży jako',
            travelBillingVendor: 'Dostawca usług turystycznych',
            travelBillingPayableAccount: 'Konto zobowiązań z tytułu podróży',
            hr: 'HR',
            recruiting: 'Rekrutacja',
            rooms: 'Pokoje',
            findDomain: 'Znajdź domenę',
            cardAdminAlternateText: 'Zarządzaj kartami przestrzeni roboczej.',
            peopleAdminAlternateText: 'Zarządzaj członkami i procesami akceptacji.',
            paymentsAdminAlternateText: 'Zarządzaj płatnościami w przepływie pracy.',
            approveOnlyAlternateText: 'Tylko zatwierdzanie raportów.',
            readOnlyActionTitle: 'Nie tak szybko…',
            readOnlyActionPrompt: 'Twoja rola w przestrzeni roboczej może wyświetlać te ustawienia, ale nie może ich edytować.',
            noAccessActionPrompt: 'Twoja rola w tym zespole nie ma dostępu do tych ustawień. Jeśli go potrzebujesz, poproś administratora.',
            connections: 'Połączenia',
            newRoles: 'Nowe role',
            adminRoles: 'Role administratora',
            otherRoles: 'Inne role',
            roleSelectorDescription: `Przydziel rolę, aby zarządzać uprawnieniami członka w przestrzeni roboczej. <a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">Porównaj role w przestrzeni roboczej</a>.`,
            roleSelectorFeedback: 'Nie widzisz potrzebnej roli?',
            roleSelectorFeedbackLink: 'Daj nam znać',
            archiveWorkspacesConfirmation: 'Na pewno chcesz zarchiwizować te przestrzenie robocze?',
            archiveWorkspacesConfirmationWithConsequences: 'Czy na pewno chcesz zarchiwizować te przestrzenie robocze? To spowoduje:',
            archiveConsequenceExpensifyCardLimits: 'Ustaw wszystkie limity Karty Expensify na 0 USD',
            archiveConsequenceDeclinePurchases: 'Automatycznie odrzucaj każdą nową próbę zakupu',
            archiveConsequenceUnassignCards: 'Cofnij przypisanie wszystkich kart kredytowych członkom',
            archiveConsequenceDeleteCardExpenses: 'Trwale usuń wszystkie niewysłane wydatki z karty',
            setAsDefaultShort: 'Ustaw jako domyślne',
            exportMembers: 'Eksportuj członków',
            archiveWorkspacesTitle: () => ({
                one: 'Zarchiwizować 1 przestrzeń roboczą?',
                other: (count: number) => `Zarchiwizować ${count} przestrzenie robocze?`,
            }),
            leaveWorkspacesTitle: () => ({
                one: 'Opuścić 1 przestrzeń roboczą?',
                other: (count: number) => `Opuścić ${count} przestrzenie robocze?`,
            }),
            leftWorkspacesTitle: (count: number, total: number) => `Opuściłeś ${count} z ${total} przestrzeni roboczych`,
            archivedWorkspacesTitle: (count: number, total: number) => `Zarchiwizowano ${count} z ${total} przestrzeni roboczych`,
            archiveWorkspacesFailed: 'Nie możesz archiwizować przestrzeni roboczych, których nie jesteś właścicielem lub które są już zarchiwizowane. Sprawdź je i spróbuj ponownie.',
            exportedMembersWorkspacesTitle: (count: number, total: number) => `Wyeksportowano członków z ${count} z ${total} przestrzeni roboczych`,
            exportMembersFailed: 'Nie możesz eksportować członków przestrzeni roboczych, w których nie możesz zarządzać członkami. Sprawdź to i spróbuj ponownie.',
        },
        createdForClient: {
            title: 'Utworzyłeś przestrzeń roboczą dla swojego klienta!',
            description: 'Świetna wiadomość 🎉. Skontaktuj się z nami, jeśli potrzebują pomocy przy konfiguracji.',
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
            activeConnections: 'Aktywne połączenia',
            otherConnections: 'Inne połączenia',
            connectionIdentifier: ({label, value}: {label: string; value: string}) => `${label}: ${value}`,
            tabs: {
                [CONST.TAB.CONNECTIONS.ALL]: 'Wszystko',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: 'Księgowość',
                [CONST.TAB.CONNECTIONS.PEOPLE]: 'HR i ludzie',
                [CONST.TAB.CONNECTIONS.RECRUITING]: 'Rekrutacja',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: 'Paragony',
                [CONST.TAB.CONNECTIONS.AI]: 'AI i MCP',
            },
            findConnections: 'Znajdź połączenia',
            configure: 'Skonfiguruj',
            fix: 'Napraw',
            active: 'Aktywne',
            broken: 'Uszkodzone',
            brokenConnection: 'Nie można zsynchronizować z powodu przerwanego połączenia',
            replaceConnectionTitle: 'Zastąpić połączenie?',
            offer: 'Oferta',
            replaceConnectionPrompt: (connectionName: string) => `To usunie twoje bieżące połączenie ${connectionName}.`,
            hrisListing: (providerName: string) => `${providerName} (HRIS)`,
            atsListing: (providerName: string) => `${providerName} (ATS)`,
            suggestIntegration: 'Nie widzisz swojej? Zaproponuj integrację, przyjrzymy się temu.',
            noResultsPrompt: '<muted-text><centered-text>Dostosuj wyszukiwanie lub <a href="#">zaproponuj integrację</a>.</centered-text></muted-text>',
            allConnectedTitle: 'Wszystko połączone',
            allConnectedPrompt: '<muted-text><centered-text>Wszystko tutaj jest już połączone. Możesz też <a href="#">zaproponować integrację</a>.</centered-text></muted-text>',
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
                    organizationName ? `Połączono z ${organizationName}` : 'Automatyzuj wydatki na podróże i dostawy posiłków w całej swojej organizacji.',
                sendInvites: 'Wyślij zaproszenia',
                sendInvitesDescription: 'Ci członkowie przestrzeni roboczej nie mają jeszcze konta Uber for Business. Odznacz wszystkich członków, których nie chcesz teraz zapraszać.',
                confirmInvite: 'Potwierdź zaproszenie',
                manageInvites: 'Zarządzaj zaproszeniami',
                confirm: 'Potwierdź',
                allSet: 'Wszystko gotowe',
                readyToRoll: 'Wszystko gotowe',
                takeBusinessRideMessage: 'Wybierz przejazd służbowy, a Twoje paragony Ubera zostaną zaimportowane do Expensify. Ruszaj!',
                all: 'Wszystko',
                linked: 'Powiązane',
                outstanding: 'Niewyjaśnione',
                status: {
                    resend: 'Wyślij ponownie',
                    invite: 'Zaproś',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: 'Powiązane',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: 'Oczekujące',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: 'Zawieszono',
                },
                centralBillingAccount: 'Centralne konto rozliczeniowe',
                centralBillingDescription: 'Wybierz miejsce importu wszystkich paragonów z Uber.',
                invitationFailure: 'Nie udało się zaprosić członka do Uber for Business',
                autoInvite: 'Zaproś nowych członków przestrzeni roboczej do Uber for Business',
                autoRemove: 'Dezaktywuj usuniętych członków miejsca pracy w Uber for Business',
                emptyContent: {
                    title: 'Brak oczekujących zaproszeń',
                    subtitle: 'Hurra! Szukaliśmy wszędzie i nie znaleźliśmy żadnych zaległych zaproszeń.',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>Ustaw stawki dzienne (per diem), aby kontrolować dzienne wydatki pracowników. <a href="${CONST.DEEP_DIVE_PER_DIEM}">Dowiedz się więcej</a>.</muted-text>`,
            amount: 'Kwota',
            deleteRates: () => ({
                one: 'Usuń stawkę',
                other: 'Usuń stawki',
            }),
            deletePerDiemRate: 'Usuń stawkę ryczałtową',
            deleteRatesError: 'Nie udało się usunąć stawek ryczałtowych. Spróbuj ponownie.',
            findPerDiemRate: 'Znajdź stawkę ryczałtu dziennego',
            areYouSureDelete: () => ({
                one: 'Na pewno chcesz usunąć tę stawkę?',
                other: 'Czy na pewno chcesz usunąć te stawki?',
            }),
            emptyList: {
                title: 'Dieta',
                subtitle: 'Ustaw stawki dzienne (ryczałty), aby kontrolować dziennie wydatki pracowników. Zaimportuj stawki z arkusza kalkulacyjnego, aby rozpocząć.',
            },
            requestEmptyList: {
                title: 'Nie ma jeszcze stawek diet',
                subtitle: (workspaceName?: string) =>
                    workspaceName
                        ? `${workspaceName} nie ma żadnych stawek diet. Poproś administratora, żeby je dodał.`
                        : 'Ten obszar roboczy nie ma żadnych stawek diet. Poproś administratora, żeby je dodał.',
                adminSubtitle: 'Dodaj stawki diet, żeby uporządkować swoje wydatki.',
            },
            importPerDiemRates: 'Zaimportuj stawki diet',
            editPerDiemRate: 'Edytuj stawkę diety',
            editPerDiemRates: 'Edytuj stawki diet',
            editDestinationSubtitle: (destination: string) => `Zaktualizowanie tego miejsca docelowego zmieni je dla wszystkich podstawek diet ${destination}.`,
            editCurrencySubtitle: (destination: string) => `Zaktualizowanie tej waluty spowoduje jej zmianę dla wszystkich podrzędnych stawek diet w ${destination}.`,
            missingPerDiemUnit: 'Dieta nie jest poprawnie skonfigurowana w tym workspace. Skontaktuj się z Concierge, żeby uzyskać pomoc.',
        },
        qbd: {
            companyFile: 'Plik firmy',
            exportOutOfPocketExpensesDescription: 'Ustaw sposób eksportu wydatków z własnej kieszeni do QuickBooks Desktop.',
            exportOutOfPocketExpensesCheckToggle: 'Oznacz czeki jako „do wydrukowania później”',
            exportDescription: 'Skonfiguruj sposób eksportu danych z Expensify do QuickBooks Desktop.',
            date: 'Data eksportu',
            exportInvoices: 'Eksportuj faktury do',
            exportExpensifyCard: 'Eksportuj transakcje Karty Expensify jako',
            account: 'Konto',
            accountDescription: 'Wybierz miejsce księgowania zapisów w dzienniku.',
            accountsPayable: 'Zobowiązania z tytułu dostaw i usług',
            accountsPayableDescription: 'Wybierz, gdzie tworzyć rachunki od dostawców.',
            bankAccount: 'Konto bankowe',
            notConfigured: 'Nie skonfigurowano',
            bankAccountDescription: 'Wybierz, skąd wysyłać czeki.',
            creditCardAccount: 'Konto karty kredytowej',
            exportDate: {
                label: 'Data eksportu',
                description: 'Użyj tej daty podczas eksportowania raportów do QuickBooks Desktop.',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data najnowszego wydatku w raporcie.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data eksportu',
                        description: 'Data wyeksportowania raportu do QuickBooks Desktop.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data wysłania',
                        description: 'Data przesłania raportu do zatwierdzenia.',
                    },
                },
            },
            exportCheckDescription: 'Utworzymy wyszczególniony czek dla każdego raportu Expensify i wyślemy go z poniższego konta bankowego.',
            exportJournalEntryDescription: 'Utworzymy szczegółowy zapis księgowy dla każdego raportu Expensify i zaksięgujemy go na koncie poniżej.',
            exportVendorBillDescription:
                'Utworzymy zindywidualizowaną fakturę od dostawcy dla każdego raportu Expensify i dodamy ją do konta poniżej. Jeśli ten okres jest zamknięty, zaksięgujemy ją na 1. dzień następnego otwartego okresu.',
            outOfPocketTaxEnabledDescription:
                'QuickBooks Desktop nie obsługuje podatków przy eksporcie zapisów w dzienniku. Ponieważ masz włączone podatki w swoim obszarze roboczym, ta opcja eksportu jest niedostępna.',
            outOfPocketTaxEnabledError: 'Zapisy w dzienniku są niedostępne, gdy podatki są włączone. Wybierz inną opcję eksportu.',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Karta kredytowa',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Faktura od dostawcy',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Polecenie księgowania',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Czek',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]:
                    'Utworzymy wyszczególniony czek dla każdego raportu Expensify i wyślemy go z poniższego konta bankowego.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    'Automatycznie dopasujemy nazwę sprzedawcy z transakcji kartą kredytową do odpowiednich dostawców w QuickBooks. Jeśli żaden dostawca nie istnieje, utworzymy dostawcę „Credit Card Misc.” do powiązania.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Utworzymy zindywidualizowaną fakturę od dostawcy dla każdego raportu Expensify z datą ostatniego wydatku i dodamy ją do konta poniżej. Jeśli ten okres jest zamknięty, zaksięgujemy ją na 1. dzień następnego otwartego okresu.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Wybierz miejsce eksportu transakcji z karty kredytowej.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]:
                    'Wybierz dostawcę, który zostanie zastosowany do wszystkich transakcji kartą kredytową.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: 'Wybierz, skąd wysyłać czeki.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]: 'Rachunki dostawców są niedostępne, gdy lokalizacje są włączone. Wybierz inną opcję eksportu.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Czeki są niedostępne, gdy lokalizacje są włączone. Wybierz inną opcję eksportu.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]: 'Zapisy w dzienniku są niedostępne, gdy podatki są włączone. Wybierz inną opcję eksportu.',
            },
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj konto w QuickBooks Desktop i zsynchronizuj połączenie ponownie',
            qbdSetup: 'Konfiguracja QuickBooks Desktop',
            requiredSetupDevice: {
                title: 'Nie można połączyć z tego urządzenia',
                body1: 'Musisz skonfigurować to połączenie z komputera, na którym znajduje się plik firmy QuickBooks Desktop.',
                body2: 'Po połączeniu będziesz mógł synchronizować i eksportować z dowolnego miejsca.',
            },
            setupPage: {
                title: 'Otwórz ten link, aby się połączyć',
                body: 'Aby dokończyć konfigurację, otwórz poniższy link na komputerze, na którym działa QuickBooks Desktop.',
                setupErrorTitle: 'Coś poszło nie tak',
                setupErrorBody: (conciergeLink: string) =>
                    `<muted-text><centered-text>Połączenie z QuickBooks Desktop nie działa w tej chwili. Spróbuj ponownie później lub <a href="${conciergeLink}">skontaktuj się z Concierge</a>, jeśli problem będzie się powtarzał.</centered-text></muted-text>`,
            },
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z QuickBooks Desktop do Expensify.',
            classes: 'Zajęcia',
            items: 'Pozycje',
            customers: 'Klienci/projekty',
            exportCompanyCardsDescription: 'Ustaw sposób eksportu zakupów z kart firmowych do QuickBooks Desktop.',
            defaultVendorDescription: 'Ustaw domyślnego dostawcę, który zostanie zastosowany do wszystkich transakcji kartą kredytową podczas eksportu.',
            accountsDescription: 'Plan kont w QuickBooks Desktop zostanie zaimportowany do Expensify jako kategorie.',
            accountsSwitchTitle: 'Wybierz, czy importować nowe konta jako włączone czy wyłączone kategorie.',
            accountsSwitchDescription: 'Włączone kategorie będą dostępne do wyboru dla członków podczas tworzenia ich wydatków.',
            classesDescription: 'Wybierz sposób obsługi klas QuickBooks Desktop w Expensify.',
            tagsDisplayedAsDescription: 'Poziom pozycji liniowej',
            reportFieldsDisplayedAsDescription: 'Poziom raportu',
            customersDescription: 'Wybierz, jak obsługiwać klientów/projekty QuickBooks Desktop w Expensify.',
            advancedConfig: {
                autoSyncDescription: 'Expensify będzie automatycznie synchronizować się z QuickBooks Desktop każdego dnia.',
                createEntities: 'Automatycznie twórz jednostki',
                createEntitiesDescription: 'Automatycznie twórz rekordy dostawców pracowników w QuickBooks Desktop, jeśli jeszcze nie istnieją.',
                fxExpenseAccount: 'Konto opłaty za przewalutowanie',
                fxExpenseAccountDescription:
                    'Gdy twoja firma pokrywa koszt przewalutowania przy zwrocie wypłacanym za granicą, dodamy go do eksportu jako osobną pozycję zaksięgowaną na to konto.',
            },
            itemsDescription: 'Wybierz, jak obsługiwać elementy QuickBooks Desktop w Expensify.',
            accountingMethods: {
                label: 'Kiedy eksportować',
                description: 'Wybierz, kiedy eksportować wydatki:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoriał',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                },
            },
            noVendorsFoundDescription: 'Dodaj proszę dostawców w QuickBooks Desktop i zsynchronizuj połączenie ponownie',
        },
        qbo: {
            connectedTo: 'Połączono z',
            entity: 'Jednostka',
            entitySelectDescription: 'Wybierz jednostkę do zsynchronizowania z tym miejscem pracy.',
            connectNewEntity: 'Połącz nowy podmiot',
            importDescription: (integrationName = 'QuickBooks Online') => `Wybierz, które konfiguracje kodowania zaimportować z ${integrationName} do Expensify.`,
            classes: 'Zajęcia',
            locations: 'Lokalizacje',
            customers: 'Klienci/projekty',
            items: 'Pozycje',
            accountsDescription: (integrationName = 'QuickBooks Online') => `Plan kont w ${integrationName} zostanie zaimportowany do Expensify jako kategorie.`,
            accountsSwitchTitle: 'Wybierz, czy importować nowe konta jako włączone czy wyłączone kategorie.',
            accountsSwitchDescription: 'Włączone kategorie będą dostępne do wyboru dla członków podczas tworzenia ich wydatków.',
            classesDescription: (integrationName = 'QuickBooks Online') => `Wybierz sposób obsługi klas ${integrationName} w Expensify.`,
            customersDescription: (integrationName = 'QuickBooks Online') => `Wybierz sposób obsługi klientów/projektów z ${integrationName} w Expensify.`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `Wybierz sposób obsługi lokalizacji ${integrationName} w Expensify.`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `Wybierz sposób obsługi pozycji ${integrationName} w Expensify.`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `Wybierz sposób obsługi podatków ${integrationName} w Expensify.`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} nie obsługuje lokalizacji na poziomie wiersza dla czeków ani rachunków od dostawców. Jeśli chcesz mieć lokalizacje na poziomie wiersza, upewnij się, że używasz zapisów księgowych (Journal Entries) oraz wydatków z kart kredytowych/debetowych.`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') =>
                `${integrationName} nie obsługuje podatków w zapisach w dzienniku. Zmień opcję eksportu na rachunek od dostawcy lub czek.`,
            exportDescription: (integrationName = 'QuickBooks Online') => `Skonfiguruj sposób eksportu danych z Expensify do ${integrationName}.`,
            date: 'Data eksportu',
            exportInvoices: 'Eksportuj faktury do',
            exportExpensifyCard: 'Eksportuj transakcje Karty Expensify jako',
            exportDate: {
                label: 'Data eksportu',
                description: (integrationName = 'QuickBooks Online') => `Użyj tej daty podczas eksportowania raportów do ${integrationName}.`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data najnowszego wydatku w raporcie.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data eksportu',
                        description: (integrationName = 'QuickBooks Online') => `Data wyeksportowania raportu do ${integrationName}.`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data wysłania',
                        description: 'Data przesłania raportu do zatwierdzenia.',
                    },
                },
            },
            receivable: 'Należności',
            archive: 'Archiwum należności',
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `Użyj tego konta podczas eksportowania faktur do ${integrationName}.`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `Ustaw, w jaki sposób zakupy kartą firmową są eksportowane do ${integrationName}.`,
            vendor: 'Dostawca',
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `Ustaw sposób eksportu wydatków z własnej kieszeni do ${integrationName}.`,
            exportCheckDescription: 'Utworzymy wyszczególniony czek dla każdego raportu Expensify i wyślemy go z poniższego konta bankowego.',
            exportJournalEntryDescription: 'Utworzymy szczegółowy zapis księgowy dla każdego raportu Expensify i zaksięgujemy go na koncie poniżej.',
            exportVendorBillDescription:
                'Utworzymy zindywidualizowaną fakturę od dostawcy dla każdego raportu Expensify i dodamy ją do konta poniżej. Jeśli ten okres jest zamknięty, zaksięgujemy ją na 1. dzień następnego otwartego okresu.',
            account: 'Konto',
            accountDescription: 'Wybierz miejsce księgowania zapisów w dzienniku.',
            accountsPayable: 'Zobowiązania z tytułu dostaw i usług',
            accountsPayableDescription: 'Wybierz, gdzie tworzyć rachunki od dostawców.',
            bankAccount: 'Konto bankowe',
            notConfigured: 'Nie skonfigurowano',
            bankAccountDescription: 'Wybierz, skąd wysyłać czeki.',
            creditCardAccount: 'Konto karty kredytowej',
            travelBillingDescription: (integrationName = 'QuickBooks Online') =>
                `Wydatki na podróże zostaną wyeksportowane jako obciążenia karty kredytowej na konto ${integrationName} wskazane poniżej.`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} nie obsługuje lokalizacji w eksportach rachunków od dostawców, gdy lokalizacje są importowane jako tagi. Ponieważ w tym obszarze roboczym masz lokalizacje importowane jako tagi, ta opcja eksportu jest niedostępna.`,
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} nie obsługuje podatków przy eksporcie zapisów w dzienniku. Ponieważ masz włączone podatki w swoim obszarze roboczym, ta opcja eksportu jest niedostępna.`,
            outOfPocketTaxEnabledError: 'Zapisy w dzienniku są niedostępne, gdy podatki są włączone. Wybierz inną opcję eksportu.',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `Expensify będzie automatycznie synchronizować się z ${integrationName} każdego dnia.`,
                inviteEmployees: 'Zaproś pracowników',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') => `Zaimportuj rekordy pracowników z ${integrationName} i zaproś pracowników do tego obszaru roboczego.`,
                createEntities: 'Automatycznie twórz jednostki',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') =>
                    `Automatycznie twórz rekordy dostawców pracowników w ${integrationName}, jeśli jeszcze nie istnieją, oraz automatycznie twórz klientów podczas eksportowania faktur.`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') =>
                    `Za każdym razem, gdy raport zostanie opłacony za pomocą Expensify ACH, odpowiednia płatność rachunku zostanie utworzona na poniższym koncie ${integrationName}.`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `Konto płatności rachunków ${integrationName}`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `konto rozliczeń należności z faktur ${integrationName}`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') => `Wybierz, z jakiego konta opłacać rachunki, a my utworzymy płatność w ${integrationName}.`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') => `Wybierz, gdzie otrzymywać płatności za faktury, a my utworzymy płatność w ${integrationName}.`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `Konto opłat za przewalutowanie ${integrationName}`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') =>
                    `Gdy twoja firma pokrywa koszt przewalutowania przy płatności dokonanej za granicą, zaksięgujemy ten koszt na tym koncie w ${integrationName} jako zapis w dzienniku.`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Automatycznie dopasujemy nazwę sprzedawcy z transakcji kartą debetową do odpowiednich dostawców w ${integrationName}. Jeśli żaden dostawca nie istnieje, utworzymy dostawcę „Debit Card Misc.” do powiązania.`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Automatycznie dopasujemy nazwę sprzedawcy z transakcji kartą kredytową do odpowiednich dostawców w ${integrationName}. Jeśli żaden dostawca nie istnieje, utworzymy dostawcę „Credit Card Misc.” do powiązania.`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: 'Karta debetowa',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Karta kredytowa',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Faktura od dostawcy',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Polecenie księgowania',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Czek',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Utworzymy zindywidualizowaną fakturę od dostawcy dla każdego raportu Expensify z datą ostatniego wydatku i dodamy ją do konta poniżej. Jeśli ten okres jest zamknięty, zaksięgujemy ją na 1. dzień następnego otwartego okresu.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: 'Wybierz miejsce eksportu transakcji kartą debetową.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Wybierz miejsce eksportu transakcji z karty kredytowej.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Wybierz dostawcę, który zostanie zastosowany do wszystkich transakcji kartą kredytową.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]: 'Rachunki dostawców są niedostępne, gdy lokalizacje są włączone. Wybierz inną opcję eksportu.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Czeki są niedostępne, gdy lokalizacje są włączone. Wybierz inną opcję eksportu.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]: 'Zapisy w dzienniku są niedostępne, gdy podatki są włączone. Wybierz inną opcję eksportu.',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Wybierz prawidłowe konto do eksportu rachunków od dostawców',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Wybierz prawidłowe konto do eksportu zapisu księgowego',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Wybierz prawidłowe konto do eksportu czeku',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `Aby korzystać z eksportu rachunków dostawców, skonfiguruj konto zobowiązań w ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') =>
                    `Aby korzystać z eksportu zapisów w dzienniku, skonfiguruj konto dziennika w ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') =>
                    `Aby korzystać z eksportu czeków, skonfiguruj konto bankowe w ${integrationName}`,
            },
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `Dodaj konto w ${integrationName} i zsynchronizuj połączenie ponownie.`,
            accountingMethods: {
                label: 'Kiedy eksportować',
                description: 'Wybierz, kiedy eksportować wydatki:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoriał',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                },
            },
        },
        workspaceList: {
            joinNow: 'Dołącz teraz',
            askToJoin: 'Poproś o dołączenie',
        },
        xero: {
            organization: 'Organizacja Xero',
            organizationDescription: 'Wybierz organizację Xero, z której chcesz zaimportować dane.',
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z Xero do Expensify.',
            accountsDescription: 'Twój plan kont w Xero zostanie zaimportowany do Expensify jako kategorie.',
            accountsSwitchTitle: 'Wybierz, czy importować nowe konta jako włączone czy wyłączone kategorie.',
            accountsSwitchDescription: 'Włączone kategorie będą dostępne do wyboru dla członków podczas tworzenia ich wydatków.',
            trackingCategories: 'Kategorie śledzenia',
            trackingCategoriesDescription: 'Wybierz sposób obsługi kategorii śledzenia Xero w Expensify.',
            mapTrackingCategoryTo: (categoryName: string) => `Mapuj Xero ${categoryName} do`,
            mapTrackingCategoryToDescription: (categoryName: string) => `Wybierz, dokąd mapować ${categoryName} podczas eksportu do Xero.`,
            customers: 'Ponownie obciąż klientów',
            customersDescription:
                'Wybierz, czy ponownie zafakturować klientów w Expensify. Kontakty klientów z Xero mogą zostać oznaczone na wydatkach i zostaną wyeksportowane do Xero jako faktura sprzedaży.',
            taxesDescription: 'Wybierz sposób obsługi podatków Xero w Expensify.',
            notImported: 'Nie zaimportowano',
            notConfigured: 'Nie skonfigurowano',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Domyślny kontakt Xero',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: 'Tagi',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: 'Pola raportu',
            },
            exportDescription: 'Skonfiguruj sposób eksportu danych Expensify do Xero.',
            purchaseBill: 'Rachunek zakupu',
            exportDeepDiveCompanyCard:
                'Wyeksportowane wydatki zostaną zaksięgowane jako transakcje bankowe na poniższym koncie bankowym Xero, a daty transakcji będą zgodne z datami na Twoim wyciągu bankowym.',
            bankTransactions: 'Transakcje bankowe',
            travelBillingDescription: 'Wydatki na podróże zostaną wyeksportowane jako transakcje bankowe na konto Xero wskazane poniżej.',
            xeroBankAccount: 'Konto bankowe Xero',
            bankAccount: 'Konto bankowe',
            xeroBankAccountDescription: 'Wybierz, gdzie wydatki będą księgowane jako transakcje bankowe.',
            exportExpensesDescription: 'Raporty zostaną wyeksportowane jako rachunek zakupu z datą i statusem wybranymi poniżej.',
            purchaseBillDate: 'Data rachunku zakupu',
            exportInvoices: 'Eksportuj faktury jako',
            salesInvoice: 'Faktura sprzedaży',
            exportInvoicesDescription: 'Faktury sprzedażowe zawsze wyświetlają datę wysłania faktury.',
            advancedConfig: {
                autoSyncDescription: 'Expensify będzie automatycznie synchronizować się z Xero każdego dnia.',
                purchaseBillStatusTitle: 'Status rachunku zakupu',
                reimbursedReportsDescription:
                    'Za każdym razem, gdy raport zostanie opłacony za pomocą Expensify ACH, odpowiednia płatność rachunku zostanie utworzona na poniższym koncie Xero.',
                xeroBillPaymentAccount: 'Konto płatności rachunków Xero',
                xeroInvoiceCollectionAccount: 'Konto rozliczeniowe faktur Xero',
                xeroBillPaymentAccountDescription: 'Wybierz, z jakiego konta opłacać rachunki, a my utworzymy płatność w Xero.',
                invoiceAccountSelectorDescription: 'Wybierz, gdzie chcesz otrzymywać płatności za faktury, a my utworzymy płatność w Xero.',
                xeroFxExpenseAccount: 'Konto opłat za przewalutowanie Xero',
                fxExpenseAccountDescription:
                    'Gdy twoja firma pokrywa koszt przewalutowania przy płatności dokonanej za granicą, zaksięgujemy ten koszt na tym koncie w Xero jako transakcję „wydanie pieniędzy”.',
            },
            exportDate: {
                label: 'Data rachunku zakupu',
                description: 'Użyj tej daty podczas eksportowania raportów do Xero.',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data najnowszego wydatku w raporcie.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data eksportu',
                        description: 'Data wyeksportowania raportu do Xero.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data wysłania',
                        description: 'Data przesłania raportu do zatwierdzenia.',
                    },
                },
            },
            invoiceStatus: {
                label: 'Status rachunku zakupu',
                description: 'Użyj tego statusu podczas eksportowania rachunków zakupów do Xero.',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: 'Wersja robocza',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: 'Oczekuje na zatwierdzenie',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: 'Oczekuje na płatność',
                },
            },
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj proszę konto w Xero i zsynchronizuj połączenie ponownie',
            noVendorsFoundDescription: 'Dodaj proszę dostawców w Xero i zsynchronizuj połączenie ponownie',
            accountingMethods: {
                label: 'Kiedy eksportować',
                description: 'Wybierz, kiedy eksportować wydatki:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoriał',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                },
            },
        },
        sageIntacct: {
            preferredExporter: 'Preferowany eksporter',
            taxSolution: 'Rozwiązanie podatkowe',
            notConfigured: 'Nie skonfigurowano',
            exportDate: {
                label: 'Data eksportu',
                description: 'Użyj tej daty podczas eksportowania raportów do Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data najnowszego wydatku w raporcie.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data eksportu',
                        description: 'Data wyeksportowania raportu do Sage Intacct.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data wysłania',
                        description: 'Data przesłania raportu do zatwierdzenia.',
                    },
                },
            },
            reimbursableExpenses: {
                description: 'Ustaw sposób eksportu wydatków z własnej kieszeni do Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: 'Raporty wydatków',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Rachunki od dostawców',
                },
            },
            nonReimbursableExpenses: {
                description: 'Ustaw sposób eksportu zakupów kartą firmową do Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: 'Karty kredytowe',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Rachunki od dostawców',
                },
            },
            travelBillingDescription: 'Wydatki na podróże zostaną wyeksportowane jako obciążenia karty kredytowej na konto Sage Intacct wskazane poniżej.',
            creditCardAccount: 'Konto karty kredytowej',
            defaultVendor: 'Domyślny dostawca',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable
                    ? `Ustaw domyślnego dostawcę, który zostanie zastosowany do wydatków podlegających zwrotowi, niemających pasującego dostawcy w Sage Intacct.`
                    : `Wydatki, których nie da się dopasować do Twoich dostawców Sage Intacct, zostaną domyślnie przypisane do tego dostawcy.`,
            exportDescription: 'Skonfiguruj sposób eksportu danych z Expensify do Sage Intacct.',
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: `Dodaj proszę konto w Sage Intacct i ponownie zsynchronizuj połączenie`,
            autoSync: 'Automatyczna synchronizacja',
            autoSyncDescription: 'Expensify będzie automatycznie synchronizować się z Sage Intacct każdego dnia.',
            inviteEmployees: 'Zaproś pracowników',
            inviteEmployeesDescription:
                'Zaimportuj rekordy pracowników Sage Intacct i zaproś pracowników do tego obszaru roboczego. Twój przepływ zatwierdzania domyślnie będzie oparty na zatwierdzeniu przez menedżera i można go dalej konfigurować na stronie Członkowie.',
            syncReimbursedReports: 'Synchronizuj rozliczone raporty',
            syncReimbursedReportsDescription:
                'Za każdym razem, gdy raport zostanie opłacony za pomocą Expensify ACH, odpowiednia płatność rachunku zostanie utworzona na koncie Sage Intacct poniżej.',
            paymentAccount: 'Konto płatnicze Sage Intacct',
            accountingMethods: {
                label: 'Kiedy eksportować',
                description: 'Wybierz, kiedy eksportować wydatki:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoriał',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                },
            },
            fxExpenseAccount: 'Konto opłat za przewalutowanie Sage Intacct',
            fxExpenseAccountDescription:
                'Gdy twoja firma pokrywa koszt przewalutowania przy płatności dokonanej za granicą, zaksięgujemy ten koszt na tym koncie w Sage Intacct jako zapis w dzienniku.',
        },
        certinia: {
            salesforceInstanceURL: 'Adres URL instancji Salesforce',
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: 'Firma',
            autoSyncDescription: 'Expensify będzie automatycznie synchronizować się z Certinia każdego dnia.',
            syncReimbursedReportsDescription:
                'Gdy ta opcja jest włączona, za każdym razem gdy Należna faktura zostanie opłacona w FFA, powiązany raport Expensify zostanie automatycznie oznaczony jako zwrócony.',
            taxNonBillable: 'Eksportuj podatek jako niefakturowany',
            taxNonBillableDescription:
                'Podczas eksportowania fakturowanych wydatków oznaczonych stawkami podatkowymi z Expensify część podatkowa zostanie oznaczona jako niefakturowana przy eksporcie do Certinia PSA.',
            foreignCurrencyAmount: 'Eksportuj kwotę w walucie obcej',
            foreignCurrencyAmountDescription:
                'Jeśli eksportujesz wydatki podlegające zwrotowi jako raporty wydatków, wyeksportujemy do Certinia pierwotną kwotę w walucie obcej dla każdej transakcji, jeśli istnieje.',
            exportDescription: 'Skonfiguruj sposób eksportu danych z Expensify do Certinia.',
            payableInvoices: 'Należne faktury',
            exportStatus: {
                label: 'Status faktury do zapłaty',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: 'Zakończ',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: 'W toku',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: 'Zatwierdzone',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: 'Wysłano',
                },
            },
            reportExportStatus: {
                label: 'Status raportu wydatków',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: 'Zatwierdzono',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: 'Wysłano',
                },
            },
            exportDate: {
                label: 'Data płatności faktury',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: 'Data ostatniego wydatku',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: 'Data wysłania raportu',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: 'Data eksportu',
                },
            },
            exportReimbursable: {
                label: 'Eksportuj zwracane wydatki jako',
                helperText: 'Wydatki oznaczone jako podlegające zwrotowi zostaną wyeksportowane jako faktury do zapłaty wystawione na pracownika.',
            },
            exportNonReimbursable: {label: 'Eksportuj niewliczane do zwrotu wydatki jako'},
            expenseReports: 'Raporty wydatków',
            exportReimbursableExpenseReports: {helperText: 'Wydatki oznaczone jako podlegające zwrotowi zostaną wyeksportowane jako raporty wydatków wystawione na pracownika.'},
            exportNonReimbursableExpenseReports: {helperText: 'Wydatki oznaczone jako niepodlegające zwrotowi zostaną wyeksportowane jako raporty wydatków wystawione na pracownika.'},
            noVendorsFoundDescription: 'Po dodaniu dostawców w Certinia zsynchronizuj ponownie to połączenie.',
            noCompaniesFound: 'Nie znaleziono firm',
            noCompaniesFoundDescription: 'Po dodaniu firm w Certinia zsynchronizuj ponownie to połączenie.',
            prerequisites: {
                title: 'Zanim się połączysz',
                installBundle: 'Zainstaluj pakiet Expensify',
                installBundlePSAHeader: 'Dla połączeń PSA/SRP:',
                installBundleDescription: 'Zainstaluj pakiet Expensify w Salesforce, klikając ten link:',
                installBundlePSALink: ({version}: {version: string}) => `Zainstaluj pakiet PSA/SRP Expensify (wersja ${version})`,
                installBundleFFAHeader: 'Dla połączeń FFA:',
                installBundleFFALink: ({version}: {version: string}) => `Zainstaluj pakiet Expensify dla FFA (wersja ${version})`,
                installBundleConfirm: 'Zainstalowałem pakiet',
                setupContacts: 'Skonfiguruj użytkownika i kontakty',
                setupContactsBullet1:
                    'Utwórz dla siebie zarówno użytkownika, jak i kontakt w Certinia, jeśli jeszcze nie istnieją, upewniając się, że adres e‑mail jest taki sam jak twój główny adres e‑mail w Expensify.',
                setupContactsBullet2:
                    'Utwórz kontakty dla każdego pracownika, który będzie składał raporty wydatków, oraz dla każdej osoby je zatwierdzającej. Upewnij się, że adres e‑mail każdego kontaktu odpowiada adresowi e‑mail na koncie Expensify pracownika.',
                setupContactsBullet3: 'Ustaw uprawnienia dla swojego użytkownika dla każdego kontaktu/zasobu.',
                setupContactsConfirm: 'Skonfigurowałem użytkownika i kontakty',
                oauth: 'Zaloguj się przez Salesforce',
                oauthDescription: 'Aby zakończyć konfigurację, musisz się zalogować przez Salesforce i Certinia.\n\nUżyj przycisku poniżej, żeby kontynuować.',
                connectButton: 'Połącz z Certinia',
                connectSandboxButton: 'Połącz z Certinia Sandbox',
            },
            import: {
                chartOfAccounts: 'Plan kont',
                chartOfAccountsDescription: 'Plan kont jest importowany do Expensify jako kategorie.',
                dimensionMapping: ({n}: {n: number}) => `Wymiar ${n}`,
                dimensions: {dimension1: 'Wymiar 1', dimension2: 'Wymiar 2', dimension3: 'Wymiar 3', dimension4: 'Wymiar 4'},
                doNotMap: 'Nie mapuj',
                doNotMapSubtitle: 'Domyślnie użyj zasobu pracownika',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: 'Nie mapuj',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: 'Zaimportowano jako tagi',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: 'Zaimportowano jako pola raportu',
                },
                expenseTypeGlaMappings: 'Mapowania GLA typów wydatków',
                expenseTypeGlaMappingsDescription: 'Mapowania GLA typu wydatku FinancialForce są importowane do Expensify jako kategorie.',
                tagsMappedTo: 'Tagi powinny być odwzorowane na',
                milestones: 'Kamienie milowe',
                milestonesDescription: 'Po włączeniu kamienie milowe powiązane z projektami PSA są synchronizowane z Expensify.',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: 'Projekty i zadania',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: 'Projekty',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: 'Przydziały',
                },
            },
            fxExpenseAccount: 'Konto opłat za przewalutowanie',
            fxExpenseAccountDescription:
                'Kiedy twoja firma pokrywa koszt przewalutowania przy płatności dokonanej za granicą, dodamy ten koszt do faktury do zapłaty jako pozycję zaksięgowaną na to konto.',
            noExpenseAccountsFound: 'Nie znaleziono kont',
            noExpenseAccountsFoundDescription: 'Po dodaniu kont księgi głównej w Certinia zsynchronizuj ponownie połączenie.',
        },
        netsuite: {
            subsidiary: 'Spółka zależna',
            subsidiarySelectDescription: 'Wybierz jednostkę zależną w NetSuite, z której chcesz zaimportować dane.',
            exportDescription: 'Skonfiguruj sposób eksportu danych z Expensify do NetSuite.',
            exportInvoices: 'Eksportuj faktury do',
            journalEntriesTaxPostingAccount: 'Konto podatkowe zapisów w dzienniku',
            journalEntriesProvTaxPostingAccount: 'Konto księgowania prowincjonalnego podatku w dzienniku',
            foreignCurrencyAmount: 'Eksportuj kwotę w walucie obcej',
            exportToNextOpenPeriod: 'Eksportuj do następnego otwartego okresu',
            exportToNextOpenPeriodLockedSubtitle: 'Aby wyłączyć eksport do następnego otwartego okresu, najpierw wyłącz dzielenie eksportów niepodlegających zwrotowi według okresu.',
            splitExportsByPostingPeriod: 'Podziel eksporty według okresu księgowego',
            splitExportsByPostingPeriodSubtitle: 'Włącz eksport do następnego otwartego okresu, aby włączyć dzielenie eksportów niepodlegających zwrotowi według okresu w NetSuite',
            nonReimbursableJournalPostingAccount: 'Konto księgowania nierozliczanych wydatków',
            reimbursableJournalPostingAccount: 'Konto księgowe dla zwrotów kosztów',
            journalPostingPreference: {
                label: 'Preferencje księgowania zapisów w dzienniku',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: 'Pojedynczy wpis dla każdego wydatku',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: 'Pojedyncza, wyszczególniona pozycja dla każdego raportu',
                },
            },
            invoiceItem: {
                label: 'Pozycja faktury',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: 'Utwórz jedną dla mnie',
                        description: 'Utworzymy dla Ciebie „pozycję faktury Expensify” podczas eksportu (jeśli jeszcze nie istnieje).',
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: 'Wybierz istniejące',
                        description: 'Połączymy faktury z Expensify z pozycją wybraną poniżej.',
                    },
                },
            },
            exportDate: {
                label: 'Data eksportu',
                description: 'Użyj tej daty podczas eksportowania raportów do NetSuite.',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data najnowszego wydatku w raporcie.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: 'Data eksportu',
                        description: 'Data wyeksportowania raportu do NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: 'Data wysłania',
                        description: 'Data przesłania raportu do zatwierdzenia.',
                    },
                },
            },
            creditCardAccount: 'Konto karty kredytowej',
            creditCardAccountHelperText: (isSet: boolean) =>
                isSet ? 'Użyjemy tego konta dla kart, które nie mają własnego konta eksportu.' : 'Wybierz konto domyślne. Użyjemy go dla kart, które nie mają własnego konta eksportu.',
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) =>
                isSet ? 'Użyjemy tego dostawcy dla wydatków bez dostawcy.' : 'Wybierz domyślnego dostawcę. Użyjemy go dla wydatków bez dostawcy.',
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: 'Obciążenia kartą kredytową',
                        nonReimbursableDescription: 'Wydatki z kart firmowych zostaną wyeksportowane do NetSuite jako pojedyncze obciążenia kartą kredytową, z datą każdego zakupu.',
                        legacyTaxHelper: 'Obciążenia kartą kredytową nie obsługują NetSuite legacy tax. Jeśli używasz legacy tax, wybierz inny typ eksportu.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: 'Raporty wydatków',
                        reimbursableDescription: 'Wydatki z własnej kieszeni zostaną wyeksportowane do NetSuite jako raporty wydatków.',
                        nonReimbursableDescription: 'Wydatki z firmowych kart zostaną wyeksportowane do NetSuite jako raporty wydatków.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: 'Rachunki od dostawców',
                        reimbursableDescription: Str.dedent(`
                            Wydatki z własnej kieszeni zostaną wyeksportowane jako rachunki płatne na rzecz dostawcy NetSuite wskazanego poniżej.

                            Jeśli chcesz ustawić konkretnego dostawcę dla każdej karty, przejdź do *Ustawienia > Domeny > Karty firmowe*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Wydatki z kart firmowych zostaną wyeksportowane jako rachunki płatne na rzecz dostawcy NetSuite określonego poniżej.

                            Jeśli chcesz ustawić konkretnego dostawcę dla każdej karty, przejdź do *Ustawienia > Domeny > Karty firmowe*.
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: 'Zapisy księgowe',
                        reimbursableDescription: Str.dedent(`
                            Wydatki z własnej kieszeni zostaną wyeksportowane jako zapisy w dzienniku do konta NetSuite określonego poniżej.

                            Jeśli chcesz ustawić konkretnego dostawcę dla każdej karty, przejdź do *Ustawienia > Domeny > Karty firmowe*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Wydatki z kart firmowych zostaną wyeksportowane jako zapisy księgowe na konto NetSuite określone poniżej.

                            Jeśli chcesz ustawić konkretnego dostawcę dla każdej karty, przejdź do *Ustawienia > Domeny > Karty firmowe*.
                        `),
                        travelDescription: 'Wydatki na podróże służbowe zostaną wyeksportowane jako zapisy księgowe na konto NetSuite wskazane poniżej.',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    'Jeśli zmienisz ustawienie eksportu firmowych kart płatniczych na raporty wydatków, dostawcy NetSuite i konta księgowe przypisane do poszczególnych kart zostaną wyłączone.\n\nNie martw się, nadal zachowamy Twoje poprzednie wybory na wypadek, gdybyś później chciał(a) wrócić do poprzednich ustawień.',
            },
            advancedConfig: {
                autoSyncDescription: 'Expensify będzie automatycznie synchronizować się z NetSuite każdego dnia.',
                reimbursedReportsDescription:
                    'Za każdym razem, gdy raport zostanie opłacony za pomocą Expensify ACH, odpowiadająca mu płatność rachunku zostanie utworzona na poniższym koncie NetSuite.',
                reimbursementsAccount: 'Konto zwrotów',
                reimbursementsAccountDescription: 'Wybierz konto bankowe, którego użyjesz do zwrotów, a my utworzymy powiązaną płatność w NetSuite.',
                collectionsAccount: 'Konto przejęte przez windykację',
                collectionsAccountDescription: 'Gdy faktura zostanie oznaczona jako opłacona w Expensify i wyeksportowana do NetSuite, pojawi się na poniższym koncie.',
                approvalAccount: 'Konto do zatwierdzania zobowiązań A/P',
                approvalAccountDescription:
                    'Wybierz konto, względem którego transakcje będą zatwierdzane w NetSuite. Jeśli synchronizujesz rozliczone raporty, jest to również konto, względem którego będą tworzone płatności rachunków.',
                defaultApprovalAccount: 'Domyślne NetSuite',
                inviteEmployees: 'Zaproś pracowników i ustaw zatwierdzanie',
                inviteEmployeesDescription:
                    'Zaimportuj rekordy pracowników NetSuite i zaproś pracowników do tego obszaru roboczego. Twój przepływ akceptacji będzie domyślnie ustawiony na akceptację przez menedżera i może zostać dalej skonfigurowany na stronie *Członkowie*.',
                inviteEmployeesWithApproversDescription:
                    'Zaimportuj rekordy pracowników NetSuite i zaproś pracowników do tego obszaru roboczego. NetSuite ustala ich osoby zatwierdzające, więc Twoje przepływy akceptacji są zarządzane w NetSuite.',
                autoCreateEntities: 'Automatycznie twórz pracowników/dostawców',
                enableCategories: 'Włącz nowo zaimportowane kategorie',
                customFormID: 'Niestandardowy identyfikator formularza',
                customFormIDDescription:
                    'Domyślnie Expensify będzie tworzyć zapisy, używając preferowanego formularza transakcji ustawionego w NetSuite. Alternatywnie możesz wskazać konkretny formularz transakcji, który ma być używany.',
                customFormIDReimbursable: 'Wydatek z własnej kieszeni',
                customFormIDNonReimbursable: 'Wydatek z firmowej karty',
                exportReportsTo: {
                    label: 'Poziom zatwierdzania raportu wydatków',
                    description:
                        'Po zatwierdzeniu raportu wydatków w Expensify i wyeksportowaniu go do NetSuite możesz w NetSuite ustawić dodatkowy poziom akceptacji przed jego zaksięgowaniem.',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'Domyślne ustawienie NetSuite',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: 'Tylko zatwierdzone przez przełożonego',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: 'Tylko zatwierdzone przez księgowość',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: 'Zatwierdzone przez przełożonego i dział księgowości',
                    },
                },
                accountingMethods: {
                    label: 'Kiedy eksportować',
                    description: 'Wybierz, kiedy eksportować wydatki:',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoriał',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                    },
                },
                exportVendorBillsTo: {
                    label: 'Poziom akceptacji rachunku dostawcy',
                    description:
                        'Po zatwierdzeniu rachunku od dostawcy w Expensify i wyeksportowaniu go do NetSuite, możesz ustawić w NetSuite dodatkowy poziom zatwierdzania przed zaksięgowaniem.',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'Domyślne ustawienie NetSuite',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: 'Oczekuje na zatwierdzenie',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: 'Zatwierdzono do zaksięgowania',
                    },
                },
                exportJournalsTo: {
                    label: 'Poziom zatwierdzania zapisów księgowych',
                    description:
                        'Po zatwierdzeniu zapisu w dzienniku w Expensify i wyeksportowaniu go do NetSuite możesz w NetSuite ustawić dodatkowy poziom zatwierdzania przed zaksięgowaniem.',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'Domyślne ustawienie NetSuite',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: 'Oczekuje na zatwierdzenie',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: 'Zatwierdzono do zaksięgowania',
                    },
                },
                error: {
                    customFormID: 'Wprowadź prawidłowy numeryczny identyfikator niestandardowego formularza',
                },
                fxExpenseAccount: 'Konto opłat za przewalutowanie',
                fxExpenseAccountDescription:
                    'Gdy twoja firma pokrywa koszt przewalutowania przy zwrocie kosztów wypłacanym za granicą, zaksięgujemy ten koszt na poniższym koncie NetSuite jako zapis w dzienniku.',
            },
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj konto w NetSuite i ponownie zsynchronizuj połączenie',
            noVendorsFoundDescription: 'Dodaj proszę dostawców w NetSuite i zsynchronizuj połączenie ponownie',
            exportGuestReportsTo: 'Eksportuj raporty roli Gość do',
            matchEmail: 'Dopasuj adres e-mail',
            inactiveGuestEntity: 'Nieaktywny rekord',
            inactiveGuestEmployeeDescription: 'Ten pracownik nie jest już aktywny w NetSuite. Wybierz innego pracownika lub przełącz na Dopasuj adres e-mail.',
            inactiveGuestVendorDescription: 'Ten dostawca nie jest już aktywny w NetSuite. Wybierz innego dostawcę lub przełącz na Dopasuj adres e-mail.',
            noEmployeesFound: 'Nie znaleziono pracowników',
            noEmployeesFoundDescription: 'Dodaj proszę pracowników w NetSuite i zsynchronizuj połączenie ponownie',
            noItemsFound: 'Nie znaleziono pozycji faktury',
            noItemsFoundDescription: 'Dodaj pozycje faktury w NetSuite i zsynchronizuj połączenie ponownie',
            noSubsidiariesFound: 'Nie znaleziono spółek zależnych',
            noSubsidiariesFoundDescription: 'Dodaj proszę jednostkę zależną w NetSuite i ponownie zsynchronizuj połączenie',
            tokenInput: {
                title: 'Konfiguracja NetSuite',
                tokenAuthenticationPrompt: {
                    beforeLink: 'Lub połącz się zamiast tego z użyciem',
                    link: 'uwierzytelniania opartego na tokenie',
                    afterLink: '(SOAP).',
                },
                formSteps: {
                    installBundle: {
                        title: 'Zainstaluj pakiet Expensify',
                        description: 'W NetSuite przejdź do *Customization > SuiteBundler > Search & Install Bundles* > wyszukaj „Expensify” > zainstaluj pakiet.',
                    },
                    enableTokenAuthentication: {
                        title: 'Włącz uwierzytelnianie oparte na tokenach',
                        description: 'W NetSuite przejdź do *Setup > Company > Enable Features > SuiteCloud* i włącz *token-based authentication*.',
                    },
                    enableSoapServices: {
                        title: 'Włącz usługi sieciowe SOAP',
                        description: 'W NetSuite przejdź do *Setup > Company > Enable Features > SuiteCloud* i włącz *SOAP Web Services*.',
                    },
                    createAccessToken: {
                        title: 'Utwórz token dostępu',
                        description:
                            'W NetSuite przejdź do *Setup > Users/Roles > Access Tokens* > utwórz token dostępu dla aplikacji „Expensify” i roli „Expensify Integration” lub „Administrator”.\n\n*Ważne:* Upewnij się, że zapiszesz *Token ID* i *Token Secret* z tego kroku. Będą potrzebne w kolejnym kroku.',
                    },
                    enterCredentials: {
                        title: 'Wprowadź swoje dane logowania do NetSuite',
                        formInputs: {
                            netSuiteAccountID: 'Identyfikator konta NetSuite',
                            netSuiteTokenID: 'Identyfikator tokena',
                            netSuiteTokenSecret: 'Sekretny token',
                        },
                        netSuiteAccountIDDescription: 'W NetSuite przejdź do *Setup > Integration > SOAP Web Services Preferences*.',
                    },
                    enableOAuth: {
                        title: 'Włącz OAuth 2.0',
                        description: 'W NetSuite przejdź do *Setup > Company > Enable Features > SuiteCloud* i w sekcji *Manage Authentication* włącz *OAuth 2.0*.',
                    },
                    enableRestWebServices: {
                        title: 'Włącz usługi sieciowe REST',
                        description: 'W NetSuite przejdź do *Setup > Company > Enable Features > SuiteCloud*, a następnie w sekcji *SuiteTalk (Web Services)* włącz *REST Web Services*.',
                    },
                },
            },
            import: {
                expenseCategories: 'Kategorie wydatków',
                expenseCategoriesDescription: 'Twoje kategorie wydatków z NetSuite zostaną zaimportowane do Expensify jako kategorie.',
                crossSubsidiaryCustomers: 'Klienci/projekty międzyspółkowe',
                importFields: {
                    departments: {
                        title: 'Działy',
                        subtitle: 'Wybierz sposób obsługi *działów* NetSuite w Expensify.',
                    },
                    classes: {
                        title: 'Zajęcia',
                        subtitle: 'Wybierz, jak obsługiwać *klasy* w Expensify.',
                    },
                    locations: {
                        title: 'Lokalizacje',
                        subtitle: 'Wybierz, jak obsługiwać *lokalizacje* w Expensify.',
                    },
                },
                customersOrJobs: {
                    title: 'Klienci/projekty',
                    subtitle: 'Wybierz sposób obsługi *klientów* i *projektów* z NetSuite w Expensify.',
                    importCustomers: 'Importuj klientów',
                    importJobs: 'Importuj projekty',
                    customers: 'klienci',
                    jobs: 'projekty',
                    label: (importFields: string[], importType: string) => `${importFields.join('i')}, ${importType}`,
                },
                importTaxDescription: 'Zaimportuj grupy podatkowe z NetSuite.',
                importCustomFields: {
                    chooseOptionBelow: 'Wybierz jedną z poniższych opcji:',
                    label: (importedTypes: string[]) => `Zaimportowano jako ${importedTypes.join('i')}`,
                    requiredFieldError: (fieldName: string) => `Wpisz proszę ${fieldName}`,
                    customSegments: {
                        title: 'Niestandardowe segmenty/rejestry',
                        addText: 'Dodaj własny segment/rejestr',
                        recordTitle: 'Niestandardowy segment/rejestr',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: 'Zobacz szczegółowe instrukcje',
                        helpText: 'dotyczące konfigurowania niestandardowych segmentów/rekordów.',
                        emptyTitle: 'Dodaj niestandardowy segment lub niestandardowy rekord',
                        fields: {
                            segmentName: 'Nazwa',
                            internalID: 'Wewnętrzne ID',
                            scriptID: 'ID skryptu',
                            customRecordScriptID: 'Identyfikator kolumny transakcji',
                            mapping: 'Wyświetlane jako',
                        },
                        removeTitle: 'Usuń niestandardowy segment/rejestr',
                        removePrompt: 'Czy na pewno chcesz usunąć ten niestandardowy segment/rekord?',
                        addForm: {
                            customSegmentName: 'nazwa niestandardowego segmentu',
                            customRecordName: 'nazwa rekordu niestandardowego',
                            segmentTitle: 'Niestandardowy segment',
                            customSegmentAddTitle: 'Dodaj niestandardowy segment',
                            customRecordAddTitle: 'Dodaj niestandardowy rekord',
                            recordTitle: 'Niestandardowy rekord',
                            segmentRecordType: 'Czy chcesz dodać niestandardowy segment czy niestandardowy rekord?',
                            customSegmentNameTitle: 'Jaka jest nazwa własnego segmentu?',
                            customRecordNameTitle: 'Jaka jest nazwa niestandardowego rekordu?',
                            customSegmentNameFooter: `Nazwy niestandardowych segmentów znajdziesz w NetSuite na stronie *Customizations > Links, Records & Fields > Custom Segments*.

_Aby uzyskać bardziej szczegółowe instrukcje, [odwiedź naszą stronę pomocy](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customRecordNameFooter: `Nazwy niestandardowych rekordów w NetSuite możesz znaleźć, wpisując „Transaction Column Field” w wyszukiwarkę globalną.

_Aby uzyskać bardziej szczegółowe instrukcje, [odwiedź naszą stronę pomocy](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentInternalIDTitle: 'Jaki jest identyfikator wewnętrzny?',
                            customSegmentInternalIDFooter: `Najpierw upewnij się, że włączyłeś(-aś) wewnętrzne ID w NetSuite w *Home > Set Preferences > Show Internal ID.*

Wewnętrzne ID segmentów niestandardowych w NetSuite znajdziesz tutaj:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Kliknij wybrany segment niestandardowy.
3. Kliknij hiperłącze obok *Custom Record Type*.
4. Odszukaj wewnętrzne ID w tabeli na dole.

_Aby uzyskać bardziej szczegółowe instrukcje, [odwiedź naszą stronę pomocy](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordInternalIDFooter: `Możesz znaleźć wewnętrzne ID niestandardowych rekordów w NetSuite, wykonując następujące kroki:

1. Wpisz „Transaction Line Fields” w wyszukiwaniu globalnym.
2. Kliknij niestandardowy rekord.
3. Znajdź wewnętrzne ID po lewej stronie.

_Aby uzyskać bardziej szczegółowe instrukcje, [odwiedź naszą stronę pomocy](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentScriptIDTitle: 'Jaki jest identyfikator skryptu?',
                            customSegmentScriptIDFooter: `Możesz znaleźć identyfikatory skryptów niestandardowych segmentów w NetSuite w menu:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Wejdź w szczegóły wybranego niestandardowego segmentu.
3. Kliknij kartę *Application and Sourcing* na dole, a następnie:
    a. Jeśli chcesz wyświetlać niestandardowy segment jako *tag* (na poziomie pozycji) w Expensify, kliknij zakładkę podrzędną *Transaction Columns* i użyj *Field ID*.
    b. Jeśli chcesz wyświetlać niestandardowy segment jako *pole raportu* (na poziomie raportu) w Expensify, kliknij zakładkę podrzędną *Transactions* i użyj *Field ID*.

_Bardziej szczegółowe instrukcje znajdziesz, [odwiedzając naszą stronę pomocy](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordScriptIDTitle: 'Jaki jest identyfikator kolumny transakcji?',
                            customRecordScriptIDFooter: `Możesz znaleźć identyfikatory skryptów niestandardowych rekordów w NetSuite, w sekcji:

1. Wpisz „Transaction Line Fields” w wyszukiwaniu globalnym.
2. Kliknij niestandardowy rekord.
3. Znajdź identyfikator skryptu (script ID) po lewej stronie.

_Aby uzyskać bardziej szczegółowe instrukcje, [odwiedź naszą stronę pomocy](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentMappingTitle: 'Jak ten niestandardowy segment powinien być wyświetlany w Expensify?',
                            customRecordMappingTitle: 'Jak powinien być wyświetlany ten niestandardowy rekord w Expensify?',
                        },
                        errors: {
                            uniqueFieldError: (fieldName: string) => `Niestandardowy segment/rekord z tym ${fieldName?.toLowerCase()} już istnieje`,
                        },
                    },
                    customLists: {
                        title: 'Listy niestandardowe',
                        addText: 'Dodaj niestandardową listę',
                        recordTitle: 'Lista niestandardowa',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: 'Zobacz szczegółowe instrukcje',
                        helpText: 'na temat konfigurowania list niestandardowych.',
                        emptyTitle: 'Dodaj listę niestandardową',
                        fields: {
                            listName: 'Nazwa',
                            internalID: 'Wewnętrzne ID',
                            transactionFieldID: 'Identyfikator pola transakcji',
                            mapping: 'Wyświetlane jako',
                        },
                        removeTitle: 'Usuń listę niestandardową',
                        removePrompt: 'Czy na pewno chcesz usunąć tę listę niestandardową?',
                        addForm: {
                            listNameTitle: 'Wybierz listę niestandardową',
                            transactionFieldIDTitle: 'Jaki jest identyfikator pola transakcji?',
                            transactionFieldIDFooter: `Identyfikatory pól transakcji w NetSuite możesz znaleźć, wykonując następujące kroki:

1. Wpisz „Transaction Line Fields” w globalnym wyszukiwaniu.
2. Kliknij wybraną listę niestandardową.
3. Znajdź identyfikator pola transakcji po lewej stronie.

_Aby uzyskać bardziej szczegółowe instrukcje, [odwiedź naszą stronę pomocy](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            mappingTitle: 'Jak ta lista niestandardowa powinna być wyświetlana w Expensify?',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `Niestandardowa lista z tym identyfikatorem pola transakcji już istnieje`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'Domyślny pracownik NetSuite',
                        description: 'Nie zaimportowano do Expensify, zastosowane przy eksporcie',
                        footerContent: (importField: string) =>
                            `Jeśli używasz ${importField} w NetSuite, zastosujemy domyślną wartość ustawioną w rekordzie pracownika podczas eksportu do raportu wydatków lub zapisu w dzienniku.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: 'Tagi',
                        description: 'Poziom pozycji liniowej',
                        footerContent: (importField: string) => `${startCase(importField)} będzie można wybrać dla każdego pojedynczego wydatku w raporcie pracownika.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: 'Pola raportu',
                        description: 'Poziom raportu',
                        footerContent: (importField: string) => `Zaznaczenie ${startCase(importField)} zostanie zastosowane do wszystkich wydatków w raporcie pracownika.`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Konfiguracja Sage Intacct',
            prerequisitesTitle: 'Zanim się połączysz...',
            downloadExpensifyPackage: 'Pobierz pakiet Expensify dla Sage Intacct',
            followSteps: 'Postępuj zgodnie z krokami w naszej instrukcji „Jak połączyć się z Sage Intacct”',
            enterCredentials: 'Wprowadź swoje dane logowania do Sage Intacct',
            entity: 'Jednostka',
            employeeDefault: 'Domyślne ustawienie pracownika Sage Intacct',
            employeeDefaultDescription: 'Domyślny dział pracownika zostanie zastosowany do jego wydatków w Sage Intacct, jeśli istnieje.',
            displayedAsTagDescription: 'Dział będzie można wybrać osobno dla każdego wydatku w raporcie pracownika.',
            displayedAsReportFieldDescription: 'Wybór działu zostanie zastosowany do wszystkich wydatków w raporcie pracownika.',
            toggleImportTitle: (mappingTitle: string) => `Wybierz, jak obsługiwać Sage Intacct <strong>${mappingTitle}</strong> w Expensify.`,
            expenseTypes: 'Typy wydatków',
            expenseTypesDescription: 'Typy wydatków z Sage Intacct zostaną zaimportowane do Expensify jako kategorie.',
            accountTypesDescription: 'Twój plan kont Sage Intacct zostanie zaimportowany do Expensify jako kategorie.',
            importTaxDescription: 'Importuj stawkę podatku od zakupów z Sage Intacct.',
            userDefinedDimensions: 'Zdefiniowane przez użytkownika wymiary',
            addUserDefinedDimension: 'Dodaj zdefiniowany przez użytkownika wymiar',
            integrationName: 'Nazwa integracji',
            dimensionExists: 'Wymiar o tej nazwie już istnieje.',
            removeDimension: 'Usuń zdefiniowany przez użytkownika wymiar',
            removeDimensionPrompt: 'Czy na pewno chcesz usunąć ten zdefiniowany przez użytkownika wymiar?',
            userDefinedDimension: 'Wymiar zdefiniowany przez użytkownika',
            addAUserDefinedDimension: 'Dodaj zdefiniowany przez użytkownika wymiar',
            detailedInstructionsLink: 'Zobacz szczegółowe instrukcje',
            detailedInstructionsRestOfSentence: 'przy dodawaniu wymiarów zdefiniowanych przez użytkownika.',
            userDimensionsAdded: () => ({
                one: 'Dodano 1 UDD',
                other: (count: number) => `Dodano ${count} polecenia zapłaty UDD`,
            }),
            mappingTitle: (mappingName: SageIntacctMappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return 'działy';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return 'zajęcia';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return 'lokalizacje';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return 'klienci';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return 'projekty (zlecenia)';
                    default:
                        return 'mapowania';
                }
            },
        },
        rillet: {
            rilletSetup: 'Konfiguracja Rillet',
            enterCredentials: 'Wpisz swój klucz API Rillet',
            howToFindAPIKey:
                '<strong>Znajdowanie klucza API.</strong><ol><li>Zaloguj się do Rillet</li><li>Przejdź do [nazwa organizacji] -> Ustawienia organizacji -> Dostęp API</li><li>Utwórz klucz API</li><li>Wklej klucz API poniżej</li></ol>',
            entity: 'Jednostka',
            entitySelectDescription: 'Wybierz jednostkę w Rillet, z której chcesz zaimportować dane.',
            noEntitiesFound: 'Nie znaleziono żadnych jednostek',
            noEntitiesFoundDescription: 'Dodaj proszę jednostkę w Rillet i zsynchronizuj połączenie ponownie',
            accountTypesDescription: 'Twoje konta Rillet zostaną zaimportowane jako kategorie.',
            enableNewAccountsTitle: 'Włącz nowo zaimportowane konta',
            enableNewAccountsDescription: 'Nowe konta Rillet będą dostępne jako kategorie.',
            dimensionsImport: 'Wszystkie wymiary Rillet są importowane jako tagi',
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z Rillet.',
            noVendorsFoundDescription: 'Dodaj proszę dostawców w Rillet i zsynchronizuj połączenie ponownie',
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj proszę konta w Rillet i zsynchronizuj połączenie ponownie',
            exportDescription: 'Skonfiguruj sposób eksportowania danych Expensify do Rillet.',
            exportReimbursable: {
                label: 'Eksportuj wydatki podlegające zwrotowi jako',
                values: {
                    REIMBURSEMENT: {label: 'Zwroty z wyszczególnieniem pozycji'},
                    VENDOR_BILL: {label: 'Pozycje na fakturach od dostawców'},
                },
                description:
                    'Utworzymy zindywidualizowaną fakturę od dostawcy lub zwrot kosztów dla każdego raportu Expensify. Jeśli okres jest zamknięty, zaksięgujemy to w następnym otwartym okresie.',
            },
            exportDate: {
                label: 'Data ujęcia w księgach',
                description: 'Użyj tej daty podczas eksportowania raportów do Rillet.',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data ostatniego wydatku w raporcie.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data eksportu',
                        description: 'Data wyeksportowania raportu do Rillet.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data przesłania',
                        description: 'Data przesłania raportu do zatwierdzenia.',
                    },
                },
            },
            exportNonReimbursable: {label: 'Eksportuj wydatki z firmowej karty jako', values: {[CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {label: 'Karty kredytowe'}}},
            defaultCompanyCardVendor: {label: 'Domyślny dostawca karty firmowej', description: 'Wybierz domyślnego dostawcę Rillet dla wydatków, które nie dopasują się automatycznie.'},
            companyCardAccount: {label: 'Konto karty firmowej', description: 'Wybierz miejsce eksportu transakcji z kart firmowych.'},
            noBankAccountsFound: 'Nie znaleziono żadnych kont bankowych',
            noBankAccountsFoundDescription: 'Dodaj proszę konta bankowe w Rillet i zsynchronizuj połączenie ponownie',
            autoSyncDescription: 'Synchronizuj Rillet i Expensify automatycznie, każdego dnia. Raporty synchronizują się w czasie rzeczywistym.',
            accountingMethods: {
                label: 'Metoda eksportu',
                description: 'Wybierz, kiedy eksportować wydatki.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoriał',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ich opłaceniu',
                },
            },
            syncReimbursedReports: 'Synchronizuj rozliczone raporty',
            syncReimbursedReportsDescription: 'Gdy raport zostanie opłacony przez ACH lub oznaczony jako opłacony, płatność zostanie wygenerowana na tym koncie.',
            syncExpensifyCardSettlements: 'Synchronizuj rozliczenia Karty Expensify',
            settlementAccount: {label: 'Rachunek rozliczeniowy Karty Expensify', description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Rillet.'},
            settlementStream: {
                sync: (currency: string) => `Synchronizuj rozliczenia karty Karta Expensify w ${currency}`,
                description: (currency: string) => `Każde rozliczenie w ${currency} utworzymy jako transakcję bankową na koncie poniżej.`,
                selectAccountFirst: 'Wybierz konto bankowe, aby to włączyć.',
                selectActiveAccount: (currency: string) => `Wybierz aktywne konto bankowe w ${currency}, aby włączyć synchronizację.`,
                bankAccount: {
                    label: (currency: string) => `Konto rozliczeniowe w ${currency}`,
                    description: (currency: string) => `Wybierz rachunek bankowy w ${currency}, z którego opłacane są rozliczenia twojej Karty Expensify.`,
                },
            },
            syncTravelBillingSettlements: 'Synchronizuj rozliczenia skonsolidowanego fakturowania podróży',
            travelBillingSettlementAccount: {
                label: 'Konto rozliczeniowe scentralizowanego rozliczania podróży',
                description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Rillet.',
            },
            exportToMultipleAccounts: 'Skonfiguruj eksport do wielu kont',
            cardProgramAccount: {
                label: 'Konto programu kartowego',
                description: 'Zastąp konto przestrzeni roboczej dla tych programów kart.',
                descriptionLevel2: 'Zastąp konto przestrzeni roboczej dla tego programu kart.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Wszystkie programy używają domyślnego konta';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} program z własnym kontem`;
                    }
                    return `${customAccountsCount} programy z własnymi kontami`;
                },
            },
            cardAccount: {
                label: 'Konto dla każdej karty',
                description: 'Nadpisz konto programu dla poszczególnych kart.',
                descriptionLevel2: 'Zastąp konto programu dla tych kart.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Wszystkie karty korzystają z kont programów';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} karta z niestandardowym kontem`;
                    }
                    return `${customAccountsCount} karty z niestandardowymi kontami`;
                },
            },
            fxExpenseAccount: {
                label: 'Konto opłaty za przewalutowanie Rillet',
                description: 'Gdy twoja firma pokrywa koszt przewalutowania przy płatności dokonanej za granicą, zaksięgujemy ten koszt na tym koncie w Rillet jako zapis w dzienniku.',
            },
            reimbursementAccount: {
                label: 'Konto zwrotów',
                description: 'Wybierz miejsce eksportu wydatków podlegających zwrotowi.',
                accountRequiredError: 'Wybierz proszę konto zwrotu Rillet.',
            },
            autoCreateVendor: 'Automatycznie twórz dostawców',
            autoCreateVendorDescription: 'Automatycznie twórz rekordy dostawców pracowników w Rillet, jeśli jeszcze nie istnieją.',
            achPaymentAccount: {label: 'Konto płatności ACH', description: 'Wybierz, z którego miejsca chcesz opłacać raporty, a my utworzymy płatność w Rillet.'},
        },
        dualEntry: {
            dualEntrySetup: 'Konfiguracja DualEntry',
            enterCredentials: 'Wpisz swój klucz API DualEntry',
            howToFindAPIKey:
                '<strong>Znajdowanie klucza API.</strong><ol><li>Zaloguj się do DualEntry</li><li>Przejdź do [nazwa organizacji] -> Ustawienia -> Dostęp deweloperski -> Klucze API</li><li>Utwórz klucz API</li><li>Wklej klucz API poniżej</li></ol>',
            company: 'Firma',
            companySelectDescription: 'Wybierz firmę w DualEntry, z której chcesz zaimportować dane.',
            noCompaniesFound: 'Nie znaleziono firm',
            noCompaniesFoundDescription: 'Dodaj proszę firmę w DualEntry i zsynchronizuj połączenie ponownie',
            noVendorsFoundDescription: 'Dodaj proszę dostawców w DualEntry i zsynchronizuj połączenie ponownie',
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj proszę konta w DualEntry i zsynchronizuj połączenie ponownie',
            accountTypesDescription: 'Twoje konta DualEntry zostaną zaimportowane jako kategorie.',
            enableNewAccountsTitle: 'Włącz nowo zaimportowane konta',
            enableNewAccountsDescription: 'Nowe konta DualEntry będą dostępne jako kategorie.',
            classificationsImport: 'Wszystkie klasyfikacje DualEntry są importowane jako tagi',
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z DualEntry.',
            exportDescription: 'Skonfiguruj sposób eksportowania danych Expensify do DualEntry.',
            exportReimbursable: {
                label: 'Eksportuj wydatki podlegające zwrotowi jako',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: 'Faktury od dostawców',
                    },
                },
            },
            exportDate: {
                label: 'Data rachunku od dostawcy',
                description: 'Użyj tej daty podczas eksportowania raportów do DualEntry.',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data ostatniego wydatku w raporcie.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data eksportu',
                        description: 'Data wyeksportowania raportu do DualEntry.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data przesłania',
                        description: 'Data przesłania raportu do zatwierdzenia.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Eksportuj wydatki z firmowej karty jako',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: 'Wydatki bezpośrednie',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Domyślny dostawca karty firmowej',
                description: 'Wybierz domyślnego dostawcę DualEntry dla wydatków, które nie dopasują się automatycznie.',
            },
            companyCardAccount: {
                label: 'Konto karty firmowej',
                description: 'Wybierz miejsce eksportu transakcji z kart firmowych.',
            },
            exportToMultipleAccounts: 'Skonfiguruj eksport do wielu kont',
            cardProgramAccount: {
                label: 'Konto programu kartowego',
                description: 'Zastąp konto przestrzeni roboczej dla tych programów kart.',
                descriptionLevel2: 'Zastąp konto przestrzeni roboczej dla tego programu kart.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Wszystkie programy używają domyślnego konta';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} program z własnym kontem`;
                    }
                    return `${customAccountsCount} programy z własnymi kontami`;
                },
            },
            cardAccount: {
                label: 'Konto dla każdej karty',
                description: 'Nadpisz konto programu dla poszczególnych kart.',
                descriptionLevel2: 'Zastąp konto programu dla tych kart.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Wszystkie karty korzystają z kont programów';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} karta z niestandardowym kontem`;
                    }
                    return `${customAccountsCount} karty z niestandardowymi kontami`;
                },
            },
            autoSyncDescription: 'Synchronizuj DualEntry i Expensify automatycznie, każdego dnia. Raporty synchronizują się w czasie rzeczywistym.',
            accountingMethods: {
                label: 'Metoda eksportu',
                description: 'Wybierz, kiedy eksportować wydatki.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoria',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                },
            },
            autoCreateVendor: 'Automatycznie twórz dostawców',
            autoCreateVendorDescription: 'Automatycznie twórz rekordy dostawców pracowników w DualEntry, jeśli jeszcze nie istnieją.',
            syncReimbursedReports: 'Synchronizuj rozliczone raporty',
            syncReimbursedReportsDescription: 'Gdy raport zostanie opłacony przez ACH lub oznaczony jako opłacony, w tym koncie zostanie wygenerowana płatność rachunku.',
            billPaymentAccount: {label: 'Konto do płatności rachunków', description: 'Wybierz, z którego konta chcesz opłacać rachunki, a my utworzymy płatność w DualEntry.'},
            fxExpenseAccount: {
                label: 'Konto opłaty za przewalutowanie DualEntry',
                description: 'Gdy twoja firma pokrywa koszt przewalutowania przy płatności dokonanej za granicą, zaksięgujemy ten koszt na tym koncie w DualEntry jako zapis w dzienniku.',
            },
            syncExpensifyCardSettlements: 'Synchronizuj rozliczenia Karty Expensify',
            settlementAccount: {label: 'Rachunek rozliczeniowy Karty Expensify', description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w DualEntry.'},
            settlementStream: {
                sync: (currency: string) => `Synchronizuj rozliczenia Karty Expensify w ${currency}`,
                description: (currency: string) => `Każde rozliczenie w ${currency} utworzymy w DualEntry jako przelew między dwoma poniższymi kontami.`,
                selectAccountsFirst: 'Wybierz oba konta, aby to włączyć.',
                bankAccount: {
                    label: (currency: string) => `Rachunek rozliczeniowy w ${currency}`,
                    description: (currency: string) => `Wybierz rachunek bankowy w ${currency}, z którego opłacane są rozliczenia Twojej Karty Expensify.`,
                },
                cardAccount: {
                    label: (currency: string) => `Konto Karty Expensify w ${currency}`,
                    description: (currency: string) => `Wybierz konto w ${currency}, które śledzi saldo Twojej Karty Expensify w DualEntry.`,
                },
            },
            syncTravelBillingSettlements: 'Synchronizuj rozliczenia Consolidated Travel Billing',
            travelBillingSettlementAccount: {
                label: 'Konto rozliczeniowe skonsolidowanego rozliczania podróży',
                description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w DualEntry.',
            },
            travelBillingPayableAccount: {label: 'Konto zobowiązań skonsolidowanego rozliczania podróży'},
        },
        type: {
            free: 'Darmowy',
            control: 'Sterowanie',
            collect: 'Zbierz',
            submit: 'Prześlij',
        },
        companyCards: {
            balance: {
                currentBalance: 'Bieżące saldo',
                remainingLimit: 'Pozostały limit',
                notAvailable: 'Niedostępne',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) => `Aktualne saldo jest zgłaszane przez twój bank i zostało ostatnio zaktualizowane ${lastUpdated}.`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) => `Pozostały limit jest zgłaszany przez twój bank, a ostatnia aktualizacja nastąpiła ${lastUpdated}.`,
                currentBalanceDescriptionNoTimestamp: 'Bieżące saldo jest zgłaszane przez twój bank.',
                remainingLimitDescriptionNoTimestamp: 'Pozostały limit jest zgłaszany przez twój bank.',
            },
            addCards: 'Dodaj karty',
            selectCards: 'Wybierz karty',
            fromOtherWorkspaces: 'Z innych przestrzeni roboczych',
            addWorkEmail: 'Dodaj swój służbowy e-mail',
            addWorkEmailDescription: 'Dodaj służbowy adres e‑mail i ustaw go jako główną metodę kontaktu, żeby móc korzystać z istniejących kanałów z innych przestrzeni roboczych.',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: 'Nie można wczytać kanałów kart',
                workspaceFeedsCouldNotBeLoadedMessage: 'Wystąpił błąd podczas ładowania kanałów kart w przestrzeni roboczej. Spróbuj ponownie lub skontaktuj się ze swoim administratorem.',
                feedCouldNotBeLoadedTitle: 'Nie udało się wczytać tego kanału',
                feedCouldNotBeLoadedMessage: 'Wystąpił błąd podczas ładowania tego kanału. Spróbuj ponownie lub skontaktuj się z administratorem.',
            },
            addNewCard: {
                other: 'Inne',
                fileImport: 'Importuj transakcje z pliku',
                createFileFeedHelpText: {
                    instructionStart: 'Na następnej stronie prześlesz plik CSV z transakcjami karty. ',
                    templateLink: 'Pobierz nasz szablon',
                    instructionMiddle: ' lub sprawdź nasz ',
                    helpGuideLink: 'przewodnik pomocy',
                    instructionEnd: ' przed przesłaniem.',
                },
                companyCardLayoutName: 'Nazwa układu karty firmowej',
                cardLayoutNameRequired: 'Nazwa układu karty firmowej jest wymagana',
                downloadTemplate: 'Pobierz nasz szablon',
                cardProviders: {
                    gl1025: 'Karty korporacyjne American Express',
                    cdf: 'Firmowe karty Mastercard',
                    vcf: 'Firmowe karty Visa',
                    stripe: 'Karty Stripe',
                },
                yourCardProvider: `Kto jest wystawcą Twojej karty?`,
                whoIsYourBankAccount: 'Jaki jest Twój bank?',
                whereIsYourBankLocated: 'Gdzie znajduje się Twój bank?',
                howDoYouWantToConnect: 'W jaki sposób chcesz połączyć się ze swoim bankiem?',
                learnMoreAboutOptions: `<muted-text>Dowiedz się więcej o tych <a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">opcjach</a>.</muted-text>`,
                commercialFeedDetails: 'Wymaga konfiguracji z Twoim bankiem. Zwykle jest używana przez większe firmy i często jest najlepszą opcją, jeśli się kwalifikujesz.',
                commercialFeedPlaidDetails: `Wymaga konfiguracji z Twoim bankiem, ale przeprowadzimy Cię przez ten proces. Zwykle jest dostępne tylko dla większych firm.`,
                directFeedDetails: 'Najprostsze podejście. Połącz się od razu, używając swoich głównych danych logowania. Ta metoda jest najczęściej stosowana.',
                enableFeed: {
                    title: (provider: string) => `Włącz swój kanał ${provider}`,
                    heading:
                        'Mamy bezpośrednią integrację z wystawcą Twojej karty i możemy szybko oraz dokładnie zaimportować dane Twoich transakcji do Expensify.\n\nAby rozpocząć, po prostu:',
                    visa: 'Mamy globalne integracje z Visa, choć kwalifikowalność zależy od banku i programu karty.\n\nAby rozpocząć, po prostu:',
                    mastercard: 'Mamy globalne integracje z Mastercard, choć kwalifikowalność zależy od banku i programu kart.\n\nAby rozpocząć, po prostu:',
                    vcf: `1. Odwiedź [ten artykuł pomocy](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP}), aby uzyskać szczegółowe instrukcje dotyczące konfiguracji kart Visa Commercial.

2. Skontaktuj się ze swoim bankiem, aby potwierdzić, że obsługuje on firmowy kanał danych dla Twojego programu, i poproś o jego włączenie.

3. *Gdy kanał zostanie włączony i będziesz mieć jego dane, przejdź do następnego ekranu.*`,
                    gl1025: `1. Odwiedź [ten artykuł pomocy](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP}), aby sprawdzić, czy American Express może włączyć komercyjny kanał dla Twojego programu.

2. Gdy kanał zostanie włączony, Amex wyśle Ci list produkcyjny.

3. *Gdy masz już informacje o kanale, przejdź do następnego ekranu.*`,
                    cdf: `1. Odwiedź [ten artykuł pomocy](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS}), aby uzyskać szczegółowe instrukcje dotyczące konfiguracji kart Mastercard Commercial Cards.

2. Skontaktuj się ze swoim bankiem, aby potwierdzić, że obsługuje on firmowy kanał danych dla Twojego programu i poprosić o jego włączenie.

3. *Gdy kanał danych zostanie włączony i będziesz mieć jego szczegóły, przejdź do następnego ekranu.*`,
                    stripe: `1. Odwiedź pulpit Stripe i przejdź do [Ustawienia](${CONST.COMPANY_CARDS_STRIPE_HELP}).

2. W sekcji Integracje produktów kliknij Włącz obok Expensify.

3. Gdy kanał zostanie włączony, kliknij poniżej Wyślij i zajmiemy się jego dodaniem.`,
                },
                whatBankIssuesCard: 'Który bank wydaje te karty?',
                enterNameOfBank: 'Wpisz nazwę banku',
                feedDetails: {
                    vcf: {
                        title: 'Jakie są szczegóły kanału Visa?',
                        processorLabel: 'Identyfikator procesora',
                        bankLabel: 'Identyfikator instytucji finansowej (banku)',
                        companyLabel: 'ID firmy',
                        helpLabel: 'Gdzie znajdę te identyfikatory?',
                    },
                    gl1025: {
                        title: `Jak nazywa się plik dostawy Amex?`,
                        fileNameLabel: 'Nazwa pliku dostawy',
                        helpLabel: 'Gdzie mogę znaleźć nazwę pliku dostawy?',
                    },
                    cdf: {
                        title: `Jaki jest identyfikator dystrybucji Mastercard?`,
                        distributionLabel: 'Identyfikator dystrybucji',
                        helpLabel: 'Gdzie znajdę identyfikator dystrybucji?',
                    },
                },
                amexCorporate: 'Wybierz tę opcję, jeśli na przedniej stronie Twoich kart widnieje napis „Corporate”',
                amexBusiness: 'Zaznacz to, jeśli na przodzie Twoich kart widnieje napis „Business”',
                amexPersonal: 'Wybierz to, jeśli Twoje karty są prywatne',
                error: {
                    pleaseSelectProvider: 'Wybierz dostawcę karty przed kontynuowaniem',
                    pleaseSelectBankAccount: 'Wybierz konto bankowe przed kontynuowaniem',
                    pleaseSelectBank: 'Wybierz bank przed kontynuowaniem',
                    pleaseSelectCountry: 'Wybierz kraj przed kontynuowaniem',
                    pleaseSelectFeedType: 'Wybierz typ kanału przed kontynuowaniem',
                },
                exitModal: {
                    title: 'Coś nie działa?',
                    prompt: 'Zauważyliśmy, że nie dokończono dodawania kart. Jeśli napotkano jakiś problem, daj nam znać, abyśmy mogli pomóc wszystko przywrócić na właściwe tory.',
                    confirmText: 'Zgłoś problem',
                    cancelText: 'Pomiń',
                },
                csvColumns: {
                    cardNumber: 'Numer karty',
                    cardName: 'Nazwa karty',
                    postedDate: 'Data',
                    merchant: 'Sprzedawca',
                    amount: 'Kwota',
                    currency: 'Waluta',
                    ignore: 'Ignoruj',
                    originalTransactionDate: 'Data pierwotnej transakcji',
                    originalAmount: 'Kwota zakupu',
                    originalCurrency: 'Waluta zakupu',
                    comment: 'Opis',
                    category: 'Kategoria',
                    tag: 'Tag',
                    uniqueID: 'Unikalny identyfikator',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `Przypisz kolumnę do każdego z atrybutów: ${missingColumns}.`,
                    duplicateColumns: (duplicateColumn: string) => `Ups! Przypisałeś jedno pole („${duplicateColumn}”) do wielu kolumn. Sprawdź i spróbuj ponownie.`,
                    cardIdentityColumn: 'Przypisz numer karty lub nazwę karty, żeby transakcje mogły być dopasowane do karty.',
                },
                fileImportDescription: 'Ręczna opcja, jeśli Twój bank nie może wysyłać kanału danych.',
                duplicateFeedModal: {title: 'Kanał karty jest już połączony', prompt: 'Nie możesz dodać tego samego źródła danych karty do tego samego obszaru roboczego dwa razy.'},
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: 'Ostatni dzień miesiąca',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: 'Ostatni dzień roboczy miesiąca',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: 'Niestandardowy dzień miesiąca',
            },
            reimbursable: {
                title: 'Podlegające zwrotowi',
                description: 'Wybierz, jak mają być tworzone transakcje kartą. Nowe transakcje będą zgodne z tymi zasadami.',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: 'Zawsze podlega zwrotowi',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: 'Zawsze zwracane pracownikom',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: 'Zawsze nie podlega zwrotowi',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: 'Nigdy nie jest zwracane pracownikom',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: 'Podlega zwrotowi',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: 'Najczęściej zwracane pracownikom',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: 'Nie podlega zwrotowi',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: 'Czasami zwracane pracownikom',
            },
            assign: 'Przypisz',
            assignCard: 'Przypisz kartę',
            findCompanyCard: 'Znajdź kartę firmową',
            cardNumber: 'Numer karty',
            commercialFeed: 'Kanał komercyjny',
            feedName: (feedName: string) => `Karty ${feedName}`,
            directFeed: 'Bezpośredni kanał',
            whoNeedsCardAssigned: 'Kto potrzebuje przypisanej karty?',
            chooseTheCardholder: 'Wybierz posiadacza karty',
            pleaseSelectACardholder: 'Wybierz posiadacza karty, aby kontynuować',
            chooseCard: 'Wybierz kartę',
            chooseCardFor: (assignee: string) => `Wybierz kartę dla <strong>${assignee}</strong>. Nie możesz znaleźć karty, której szukasz? <concierge-link>Daj nam znać.</concierge-link>`,
            noActiveCards: 'Brak aktywnych kart w tym kanale',
            somethingMightBeBroken:
                '<muted-text><centered-text>Albo coś może być zepsute. Tak czy inaczej, jeśli masz jakieś pytania, po prostu <concierge-link>skontaktuj się z Concierge</concierge-link>.</centered-text></muted-text>',
            chooseTransactionStartDate: 'Wybierz datę początkową transakcji',
            startDateDescription: 'Wybierz datę rozpoczęcia importu. Zsynchronizujemy wszystkie transakcje od tego dnia.',
            editStartDateDescription: 'Wybierz nową datę początkową transakcji. Zsynchronizujemy wszystkie transakcje od tej daty wzwyż, z wyłączeniem tych, które już zaimportowaliśmy.',
            bulkEditStartDateDescription:
                'Wybierz datę początkową transakcji dla wszystkich wybranych kart. Zsynchronizujemy transakcje od tej daty wzwyż, z wyłączeniem tych, które już zaimportowaliśmy.',
            bulkStartDateUpdated: 'Zaktualizowano datę początkową transakcji',
            fromTheBeginning: 'Od początku',
            customStartDate: 'Niestandardowa data początkowa',
            customCloseDate: 'Niestandardowa data zamknięcia',
            letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
            confirmationDescription: 'Natychmiast rozpoczniemy importowanie transakcji.',
            card: 'Karta',
            cardName: 'Nazwa karty',
            brokenConnectionError: '<rbr>Połączenie z kartą jest przerwane. Proszę <a href="#">zalogować się do swojego banku</a>, abyśmy mogli ponownie nawiązać połączenie.</rbr>',
            assignedCard: (assignee: string, link: string) => `przypisał(-a) ${assignee} ${link}! Zaimportowane transakcje pojawią się na tym czacie.`,
            companyCard: 'karta firmowa',
            chooseCardFeed: 'Wybierz źródło karty',
            ukRegulation:
                'Expensify Limited jest agentem Plaid Financial Ltd., autoryzowanej instytucji płatniczej regulowanej przez Financial Conduct Authority na podstawie Payment Services Regulations 2017 (numer referencyjny firmy: 804718). Plaid świadczy Ci regulowane usługi dostępu do informacji o rachunku za pośrednictwem Expensify Limited jako swojego agenta.',
            deletedFeed: 'Usunięty kanał',
            assignCardFailedError: 'Przypisanie karty nie powiodło się.',
            unassignCardFailedError: 'Odłączenie karty nie powiodło się.',
            cardAlreadyAssignedError: 'Ta karta jest już przypisana do użytkownika w innej przestrzeni roboczej.',
            importTransactions: {
                title: 'Importuj transakcje z pliku',
                description: 'Dostosuj ustawienia dla swojego pliku, które zostaną zastosowane podczas importu.',
                cardDisplayName: 'Nazwa wyświetlana karty',
                currency: 'Waluta',
                transactionsAreReimbursable: 'Transakcje podlegają zwrotowi',
                flipAmountSign: 'Odwróć znak kwoty',
                importButton: 'Importuj transakcje',
            },
            assignNewCards: {title: 'Przydziel nowe karty', description: 'Pobierz z banku najnowsze karty do przypisania'},
            unavailableCard: 'Niedostępna karta',
        },
        expensifyCard: {
            issueAndManageCards: 'Wydawaj i zarządzaj Kartami Expensify',
            getStartedIssuing: 'Zacznij od wydania swojej pierwszej wirtualnej lub fizycznej karty.',
            verificationInProgress: 'Weryfikacja w toku...',
            verifyingTheDetails: 'Weryfikujemy kilka szczegółów. Concierge da ci znać, kiedy Karty Expensify będą gotowe do wydania.',
            disclaimer:
                'Komercyjna karta Expensify Visa® jest wydawana przez The Bancorp Bank, N.A., członka FDIC, na podstawie licencji udzielonej przez Visa U.S.A. Inc. i może nie być akceptowana u wszystkich sprzedawców, którzy przyjmują karty Visa. Apple® i logo Apple® są znakami towarowymi Apple Inc., zarejestrowanymi w USA i innych krajach. App Store jest znakiem usługowym Apple Inc. Google Play i logo Google Play są znakami towarowymi Google LLC.',
            euUkDisclaimer:
                'Karty wydawane mieszkańcom EOG są emitowane przez Transact Payments Malta Limited, a karty wydawane mieszkańcom Zjednoczonego Królestwa są emitowane przez Transact Payments Limited na podstawie licencji udzielonej przez Visa Europe Limited. Transact Payments Malta Limited jest należycie upoważniona i nadzorowana przez Malta Financial Services Authority jako instytucja finansowa na mocy Financial Institution Act 1994. Numer rejestracyjny C 91879. Transact Payments Limited jest upoważniona i nadzorowana przez Gibraltar Financial Service Commission.',
            issueCard: 'Wydaj kartę',
            findCard: 'Znajdź kartę',
            newCard: 'Nowa karta',
            name: 'Nazwa',
            lastFour: 'Ostatnie 4',
            statusPendingOrder: 'Oczekujące zamówienie',
            statusShipped: 'Wysłana',
            statusActive: 'Aktywna',
            statusInactive: 'Nieaktywna',
            limit: 'Limit',
            currentBalance: 'Bieżące saldo',
            currentBalanceDescription: 'Bieżące saldo to suma wszystkich zaksięgowanych transakcji Kartą Expensify, które miały miejsce od ostatniej daty rozliczenia.',
            balanceWillBeSettledOn: (settlementDate: string) => `Saldo zostanie rozliczone w dniu ${settlementDate}`,
            settleBalance: 'Ureguluj saldo',
            settleBalanceConfirmationTitle: 'Uregulować saldo?',
            settleBalanceConfirmationPrompt:
                'Spowoduje to uregulowanie bieżącego salda w następnym dniu roboczym. Po pomyślnym zakończeniu kwota zostanie ponownie dodana do pozostałego limitu.',
            cardLimit: 'Limit karty',
            remaining: 'Pozostało',
            remainingLimit: 'Pozostały limit',
            requestLimitIncrease: 'Zwiększ limit żądań',
            remainingLimitDescription:
                'Bierzemy pod uwagę kilka czynników przy obliczaniu Twojego pozostałego limitu: staż jako klient, informacje biznesowe podane podczas rejestracji oraz dostępne środki na koncie firmowym. Twój pozostały limit może zmieniać się każdego dnia.',
            earnedCashback: 'Zwrot gotówki',
            earnedCashbackDescription: 'Saldo zwrotu gotówki jest oparte na rozliczonych miesięcznych wydatkach Kartą Expensify w twoim zespole.',
            issueNewCard: 'Wydaj nową kartę',
            finishSetup: 'Zakończ konfigurację',
            chooseBankAccount: 'Wybierz konto bankowe',
            chooseExistingBank: 'Wybierz istniejące firmowe konto bankowe, żeby spłacić saldo Karty Expensify, albo dodaj nowe konto bankowe',
            chooseExistingBankForTravelBilling: 'Wybierz istniejące firmowe konto bankowe, aby zapłacić saldo skonsolidowanego rozliczenia podróży, albo dodaj nowe konto bankowe',
            accountEndingIn: 'Konto kończące się na',
            addNewBankAccount: 'Dodaj nowe konto bankowe',
            settlementAccount: 'Konto rozliczeniowe',
            settlementAccountDescription: 'Wybierz konto, z którego spłacisz saldo swojej Karty Expensify.',
            settlementAccountInfo: (reconciliationAccountSettingsLink: string, accountNumber: string) =>
                `Upewnij się, że to konto jest takie samo jak <a href="${reconciliationAccountSettingsLink}">konto do uzgadniania</a> (${accountNumber}), aby Ciągłe uzgadnianie działało poprawnie.`,
            settlementFrequency: 'Częstotliwość rozliczeń',
            settlementFrequencyDescription: 'Wybierz, jak często będziesz spłacać saldo swojej Karty Expensify.',
            settlementFrequencyInfo: 'Jeśli chcesz przejść na miesięczne rozliczenie, musisz podłączyć swoje konto bankowe przez Plaid i mieć dodatnią historię salda z ostatnich 90 dni.',
            monthlySettlementDate: (date: string) => `Karty Expensify będą rozliczane ${date} dnia każdego miesiąca.`,
            applyCashbackToBill: 'Zastosuj zwrot gotówki do mojego rachunku Expensify',
            applyCashbackToBillDescription: 'Zwrot gotówki z Karty Expensify zostanie wykorzystany do opłacenia Twojego rachunku Expensify.',
            frequency: {
                daily: 'Codziennie',
                monthly: 'Miesięcznie',
            },
            cardDetails: 'Dane karty',
            virtual: 'Wirtualna',
            physical: 'Fizyczny',
            deactivate: 'Dezaktywuj kartę',
            changeCardLimit: 'Zmień limit karty',
            changeLimit: 'Zmień limit',
            smartLimitWarning: (limit: number | string) => `Jeśli zmienisz limit tej karty na ${limit}, nowe transakcje będą odrzucane, dopóki nie zaakceptujesz na niej kolejnych wydatków.`,
            monthlyLimitWarning: (limit: number | string) => `Jeśli zmienisz limit tej karty na ${limit}, nowe transakcje będą odrzucane aż do następnego miesiąca.`,
            fixedLimitWarning: (limit: number | string) => `Jeśli zmienisz limit tej karty na ${limit}, nowe transakcje zostaną odrzucone.`,
            changeCardLimitType: 'Zmień typ limitu karty',
            changeLimitType: 'Zmień typ limitu',
            changeCardSmartLimitTypeWarning: (limit: number | string) =>
                `Jeśli zmienisz typ limitu tej karty na Smart Limit, nowe transakcje zostaną odrzucone, ponieważ niezatwierdzony limit ${limit} został już osiągnięty.`,
            changeCardMonthlyLimitTypeWarning: (limit: number | string) =>
                `Jeśli zmienisz typ limitu tej karty na miesięczny, nowe transakcje zostaną odrzucone, ponieważ miesięczny limit ${limit} został już osiągnięty.`,
            addShippingDetails: 'Dodaj dane wysyłki',
            addPersonalDetails: 'Dodaj dane osobowe',
            issuedCard: (assignee: string) => `przydzielono osobie ${assignee} Kartę Expensify! Karta dotrze w ciągu 2–3 dni roboczych.`,
            issuedCardNoShippingDetails: (assignee: string) => `wydano dla ${assignee} Kartę Expensify! Karta zostanie wysłana, gdy dane do wysyłki zostaną potwierdzone.`,
            issuedCardVirtual: (assignee: string, link: string) => `przyznał(-a) ${assignee} wirtualną Kartę Expensify! Z ${link} można korzystać od razu.`,
            addedShippingDetails: (assignee: string) => `${assignee} dodał dane wysyłki. Karta Expensify dotrze w ciągu 2–3 dni roboczych.`,
            replacedCard: (assignee: string) => `${assignee} wymienił(a) swoją Kartę Expensify. Nowa karta dotrze w ciągu 2–3 dni roboczych.`,
            replacedVirtualCard: (assignee: string, link: string) => `${assignee} wymienił(-a) swoją wirtualną Kartę Expensify! ${link} można używać od razu.`,
            card: 'karta',
            replacementCard: 'karta zastępcza',
            verifyingHeader: 'Weryfikowanie',
            bankAccountVerifiedHeader: 'Konto bankowe zweryfikowane',
            verifyingBankAccount: 'Weryfikowanie konta bankowego...',
            verifyingBankAccountDescription: 'Poczekaj, aż potwierdzimy, że to konto może zostać użyte do wydawania Kart Expensify.',
            bankAccountVerified: 'Konto bankowe zostało zweryfikowane!',
            bankAccountVerifiedDescription: 'Możesz teraz wydawać Karty Expensify członkom swojego przestrzeni roboczej.',
            oneMoreStep: 'Jeszcze jeden krok…',
            oneMoreStepDescription: 'Wygląda na to, że musimy ręcznie zweryfikować Twoje konto bankowe. Przejdź do Concierge, gdzie czekają na Ciebie dalsze instrukcje.',
            gotIt: 'Rozumiem',
            goToConcierge: 'Przejdź do Concierge',
            exportAsCSV: 'Eksportuj jako CSV',
            csvColumnType: 'Typ',
            csvColumnLimitType: 'Typ limitu',
            csvColumnLimit: 'Limit',
            noCardFeedsAvailable: 'Brak dostępnych kanałów kart',
            noCardFeedsAvailableDescription: 'Dla tego obszaru roboczego nie ma dostępnych żadnych kanałów kart.',
            addCardFeed: 'Dodaj kanał karty',
            shareCardFeedPrompt: 'Potwierdź, że chcesz udostępnić ten kanał karty i transakcje administratorom tego workspace’u.',
        },
        categories: {
            deleteCategories: 'Usuń kategorie',
            deleteCategoriesPrompt: 'Czy na pewno chcesz usunąć te kategorie?',
            deleteCategory: 'Usuń kategorię',
            deleteCategoryPrompt: 'Czy na pewno chcesz usunąć tę kategorię?',
            disableCategories: 'Wyłącz kategorie',
            disableCategory: 'Wyłącz kategorię',
            enableCategories: 'Włącz kategorie',
            enableCategory: 'Włącz kategorię',
            defaultSpendCategories: 'Domyślne kategorie wydatków',
            spendCategoriesDescription: 'Dostosuj sposób kategoryzowania wydatków u sprzedawców dla transakcji kartą kredytową i zeskanowanych paragonów.',
            deleteFailureMessage: 'Wystąpił błąd podczas usuwania kategorii, spróbuj ponownie',
            categoryName: 'Nazwa kategorii',
            requiresCategory: 'Członkowie muszą kategoryzować wszystkie wydatki',
            autoCategorizeNewExpenses: 'Automatycznie kategoryzuj nowe wydatki',
            enableAtLeastOneCategory: 'Włącz co najmniej jedną kategorię.',
            showCategoryGLCodes: 'Pokaż kody GL podczas kategoryzowania wydatków',
            needCategoryForExportToIntegration: (connectionName: string) => `Wszystkie wydatki muszą zostać skategoryzowane, aby można je było wyeksportować do ${connectionName}.`,
            subtitle: 'Uzyskaj lepszy wgląd w to, gdzie wydawane są pieniądze. Użyj naszych domyślnych kategorii lub dodaj własne.',
            emptyCategories: {
                title: 'Brak kategorii',
                subtitle: 'Dodaj kategorię, aby uporządkować swoje wydatki.',
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Twoje kategorie są obecnie importowane z połączenia księgowego.${canManage ? ` Przejdź do sekcji <a href="${accountingPageURL}">księgowość</a>, aby wprowadzić zmiany.` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: 'Wystąpił błąd podczas aktualizowania kategorii, spróbuj ponownie',
            createFailureMessage: 'Wystąpił błąd podczas tworzenia kategorii, spróbuj ponownie',
            addCategory: 'Dodaj kategorię',
            createCategoryFromSearch: (categoryName: string) => `Utwórz kategorię „${categoryName}”`,
            availableToMember: (memberName: string) => `Dostępne dla ${memberName}`,
            notAvailableToMember: (memberName: string) => `Niedostępne dla ${memberName}`,
            editCategory: 'Edytuj kategorię',
            editCategories: 'Edytuj kategorie',
            findCategory: 'Znajdź kategorię',
            categoryRequiredError: 'Nazwa kategorii jest wymagana',
            existingCategoryError: 'Kategoria o tej nazwie już istnieje',
            invalidCategoryName: 'Nieprawidłowa nazwa kategorii',
            importedFromAccountingSoftware: 'Poniższe kategorie są importowane z Twojego',
            payrollCode: 'Kod płacowy',
            updatePayrollCodeFailureMessage: 'Wystąpił błąd podczas aktualizowania kodu listy płac, spróbuj ponownie',
            glCode: 'Kod księgi głównej',
            updateGLCodeFailureMessage: 'Wystąpił błąd podczas aktualizowania kodu GL, spróbuj ponownie',
            importCategories: 'Importuj kategorie',
            cannotDeleteOrDisableAllCategories: {
                title: 'Nie można usunąć ani wyłączyć wszystkich kategorii',
                description: `Co najmniej jedna kategoria musi pozostać włączona, ponieważ w Twoim workspace wymagane są kategorie.`,
            },
            visibleTo: 'Widoczne dla',
            editVisibility: 'Edytuj widoczność',
            membersCount: ({count}: {count: number}) => ({
                one: '1 członek',
                few: `${count} członkowie`,
                many: `${count} członków`,
                other: `${count} członka`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) => `Wybierz, którzy członkowie mogą używać kategorii ${categoryName} podczas przesyłania wydatków.`,
            bulkVisibleToDescription: 'Wybierz, którzy członkowie mogą używać tych kategorii podczas wysyłania wydatków.',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `Nie można wyłączyć ${categoryName}`,
                bulkTitle: 'Nie można wyłączyć tych kategorii',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `Nie można usunąć dostępu do ${categoryName}`,
                bulkRemoveAccessTitle: 'Nie można usunąć dostępu do tych kategorii',
                description: ({count}: {count: number}) => ({
                    one: '1 członek nie miałby żadnych kategorii do wyboru. Zaktualizuj widoczność kategorii dla tej osoby, a potem spróbuj ponownie:',
                    other: `${count} członków nie będzie miało żadnych kategorii do wyboru. Zaktualizuj widoczność ich kategorii, a potem spróbuj ponownie:`,
                }),
                andMore: ({count}: {count: number}) => `i jeszcze ${count}`,
            },
        },
        moreFeatures: {
            subtitle: 'Użyj poniższych przełączników, aby włączać kolejne funkcje w miarę rozwoju. Każda funkcja pojawi się w menu nawigacji, gdzie będzie można ją dalej dostosować.',
            spendSection: {
                title: 'Wydatki',
                subtitle: 'Włącz funkcje, które pomogą rozwinąć Twój zespół.',
            },
            manageSection: {
                title: 'Zarządzaj',
                subtitle: 'Dodaj kontrolki, które pomogą utrzymać wydatki w budżecie.',
            },
            earnSection: {
                title: 'Zarabiaj',
                subtitle: 'Usprawnij przychody i otrzymuj płatności szybciej.',
            },
            organizeSection: {
                title: 'Organizuj',
                subtitle: 'Grupuj i analizuj wydatki, zapisuj każdy zapłacony podatek.',
            },
            configureSection: {
                title: 'Konfiguruj',
            },
            distanceRates: {
                title: 'Stawki za dystans',
                subtitle: 'Dodawaj, aktualizuj i egzekwuj stawki.',
                commuterExclusionsOnTitle: 'Wykluczenia dojazdów są włączone',
                disableLockedByCommuterExclusionsPrompt: 'Aby wyłączyć stawki za dystans, najpierw ustaw Wykluczanie dojazdów na „Nie wykluczaj dojazdów”.',
            },
            perDiem: {
                title: 'Dieta',
                subtitle: 'Ustaw stawki diet, aby kontrolować dzienne wydatki pracowników.',
            },
            travel: {
                title: 'Podróże',
                subtitle: 'Rezerwuj, zarządzaj i uzgadniaj wszystkie wyjazdy służbowe.',
                disableTravelTitle: 'Najpierw wyłącz zbiorcze rozliczanie podróży',
                disableTravelPrompt: 'Scalona fakturowanie podróży jest włączone dla tego miejsca pracy. Wyłącz je, zanim będziesz mógł wyłączyć Podróże.',
                disableTravelButton: 'Przejdź do ustawień Podróży',
                getStarted: {
                    title: 'Pierwsze kroki z Expensify Travel',
                    subtitle: 'Potrzebujemy jeszcze tylko kilku informacji o Twojej firmie, a potem będziesz gotowy do startu.',
                    ctaText: 'Zaczynajmy',
                },
                reviewingRequest: {
                    title: 'Spakuj walizki, mamy już Twoje zgłoszenie...',
                    subtitle: 'Obecnie rozpatrujemy Twoją prośbę o włączenie Expensify Travel. Nie martw się, damy Ci znać, gdy będzie gotowe.',
                    ctaText: 'Żądanie wysłane',
                },
                bookOrManageYourTrip: {
                    title: 'Rezerwacja podróży',
                    subtitle: 'Gratulacje! Możesz już rezerwować i zarządzać podróżami w tym obszarze roboczym.',
                    ctaText: 'Zarządzaj podróżami',
                },
                settings: {
                    autoAddTripName: {title: 'Dodaj nazwy podróży do wydatków', subtitle: 'Automatycznie dodawaj nazwy podróży do opisów wydatków za podróże zarezerwowane w Expensify.'},
                    codingSync: {
                        title: 'Synchronizuj kodowanie z Expensify Travel',
                        subtitle: 'Przekaż kategorie, tagi i pola raportu tego workspace’u do Expensify Travel, żeby podróżujący odpowiadali na nie podczas rezerwacji.',
                    },
                },
                members: {offDescription: 'Nie można zarezerwować podróży', onDescription: 'Może rezerwować podróże', travelAccess: 'Dostęp do podróży'},
                travelBilling: {
                    travelBookingSection: {
                        title: 'Rezerwacja podróży',
                        subtitle: 'Gratulacje! Wszystko gotowe, aby rezerwować i zarządzać podróżami w tym obszarze roboczym.',
                        manageTravelLabel: 'Zarządzaj podróżami',
                    },
                    travelBillingSection: {
                        title: 'Zbiorcze rozliczanie podróży',
                        subtitle: 'Skonsoliduj wszystkie wydatki na podróże w jednym miesięcznym rachunku zamiast płacić w momencie zakupu.',
                        learnHow: 'Dowiedz się jak.',
                        subsections: {
                            currentTravelSpendLabel: 'Aktualne wydatki na podróże',
                            currentTravelSpendPaymentQueued: (amount: string) => `Płatność w wysokości ${amount} jest w kolejce i wkrótce zostanie przetworzona.`,
                            currentTravelSpendInvoiceQueued: 'Nowa faktura za twoje wydatki związane z podróżą zostanie wkrótce utworzona i wysłana do ciebie.',
                            currentTravelSpendInvoicePending: (amount: string) => `Faktura na kwotę ${amount} została wysłana i oczekuje na płatność.`,
                            currentTravelSpendCta: 'Spłać saldo',
                            viewOnSpend: 'Zobacz w Wydatkach',
                            currentTravelLimitLabel: 'Aktualny limit podróży',
                            settlementAccountLabel: 'Konto rozliczeniowe',
                            settlementFrequencyLabel: 'Częstotliwość rozliczeń',
                            settlementFrequencyDescription: 'Jak często Expensify będzie pobierać środki z firmowego konta bankowego, aby rozliczyć ostatnie transakcje Expensify Travel.',
                            monthlySpendLimitLabel: 'Miesięczny limit wydatków na członka',
                            monthlySpendLimitDescription: 'Maksymalna kwota, jaką każdy członek może wydać na podróże w ciągu miesiąca.',
                            reduceLimitTitle: 'Zmniejszyć limit wydatków na podróże?',
                            reduceLimitWarning:
                                'Jeśli zmniejszysz limit, członkowie, którzy już wydali więcej niż ta kwota, nie będą mogli dokonywać nowych rezerwacji podróży do następnego miesiąca.',
                            provisioningError:
                                'Nie udało nam się skonfigurować części członków twojego miejsca pracy do skonsolidowanego rozliczania podróży. Spróbuj ponownie później albo skontaktuj się z Concierge, żeby uzyskać pomoc.',
                            sendInvoiceNowCta: 'Wyślij fakturę teraz',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) =>
                                `Miesięczny limit wydatków na członka nie może przekroczyć aktualnego limitu podróży w wysokości ${travelLimit}.`,
                        },
                        setUpNewFeed: 'Skonfiguruj nowy kanał podróży',
                        feedSelectorIntro:
                            'Twoja organizacja ma już skonfigurowany skonsolidowany kanał rozliczeń podróży. Wybierz go, żeby wydatki z podróży w tym miejscu pracy były na tym samym miesięcznym rachunku.',
                    },
                    disableModal: {
                        title: 'Wyłączyć zbiorcze rozliczanie podróży?',
                        body: 'Nadchodzące rezerwacje hoteli i wynajmu samochodów mogą wymagać ponownej rezerwacji z użyciem innej metody płatności, aby uniknąć anulowania.',
                        confirm: 'Wyłącz',
                    },
                    outstandingBalanceModal: {
                        title: 'Nie można wyłączyć Zbiorczego Rozliczania Podróży',
                        body: 'Masz nadal zaległe saldo za podróż. Najpierw ureguluj swoje saldo.',
                        confirm: 'Rozumiem',
                    },
                    payBalanceModal: {
                        title: (amount: string) => `Spłacić saldo w wysokości ${amount}?`,
                        body: 'Płatność zostanie zakolejkowana i wkrótce przetworzona. Po rozpoczęciu tej operacji nie będzie można cofnąć.',
                    },
                    exportToPDF: 'Eksportuj do PDF',
                    exportToCSV: 'Eksportuj do CSV',
                    selectDateRangeError: 'Wybierz zakres dat do eksportu',
                    invalidDateRangeError: 'Data początkowa musi być wcześniejsza niż data końcowa',
                    enabled: 'Włączono zbiorcze rozliczanie podróży!',
                    enabledDescription: 'Wszystkie wydatki podróżne w tym obszarze roboczym będą teraz scentralizowane na miesięcznym rachunku.',
                    sendInvoiceModal: {
                        title: (amount: string) => `Wysłać fakturę na ${amount}?`,
                        body: 'Utworzymy fakturę za twoje bieżące wydatki na podróż. Twój limit podróży zostanie zwolniony, gdy faktura zostanie opłacona.',
                    },
                },
                personalDetailsDescription: 'Aby zarezerwować podróż, wpisz swoje imię i nazwisko dokładnie tak, jak widnieje w Twoim dokumencie tożsamości wydanym przez organ państwowy.',
            },
            expensifyCard: {
                title: 'Karta Expensify',
                subtitle: 'Uzyskaj wgląd i kontrolę nad wydatkami.',
                disableCardTitle: 'Wyłącz Kartę Expensify',
                disableCardPrompt: 'Nie możesz wyłączyć Karty Expensify, ponieważ jest już używana. Skontaktuj się z Concierge, żeby poznać kolejne kroki.',
                disableCardButton: 'Czat z Concierge',
                feed: {
                    title: 'Zamów Kartę Expensify',
                    subTitle: 'Usprawnij rozliczanie wydatków firmowych i zaoszczędź do 50% na rachunku Expensify, a dodatkowo:',
                    features: {
                        cashBack: 'Zwrot gotówki od każdego zakupu w USA',
                        unlimited: 'Nielimitowane karty wirtualne',
                        spend: 'Kontrola wydatków i niestandardowe limity',
                    },
                    ctaTitle: 'Wydaj nową kartę',
                    existingFeedTitle: 'Zarządzaj swoimi Kartami Expensify',
                    viewCards: 'Zobacz karty',
                },
            },
            companyCards: {
                title: 'Firmowe karty',
                subtitle: 'Podłącz karty, które już masz.',
                feed: {
                    title: 'Użyj własnych kart (BYOC)',
                    subtitle: 'Połącz karty, które już masz, aby automatycznie importować transakcje, dopasowywać paragony i uzgadniać operacje.',
                    features: {
                        support: 'Podłącz karty z ponad 10 000 banków',
                        assignCards: 'Połącz istniejące karty Twojego zespołu',
                        automaticImport: 'Automatycznie zaimportujemy transakcje',
                    },
                },
                bankConnectionError: 'Problem z połączeniem z bankiem',
                connectWithPlaid: 'połącz przez Plaid',
                connectWithExpensifyCard: 'wypróbuj Kartę Expensify.',
                bankConnectionDescription: `Spróbuj dodać swoje karty ponownie. W przeciwnym razie możesz`,
                disableCardTitle: 'Wyłącz karty firmowe',
                disableCardPrompt: 'Nie możesz wyłączyć kart firmowych, ponieważ ta funkcja jest w użyciu. Skontaktuj się z Concierge, aby poznać kolejne kroki.',
                disableCardButton: 'Czat z Concierge',
                cardDetails: 'Dane karty',
                cardNumber: 'Numer karty',
                cardholder: 'Posiadacz karty',
                cardName: 'Nazwa karty',
                allCards: 'Wszystkie karty',
                assignedCards: 'Przypisano',
                unassignedCards: 'Nieprzypisane',
                matchesLastFourDigitsOnly: 'Pasuje tylko do ostatnich 4 cyfr',
                integrationExport: (integration: string, type?: string) => (integration && type ? `eksport ${integration} ${type.toLowerCase()}` : `Eksport z ${integration}`),
                integrationExportTitle: (integration: string, exportPageLink?: string) =>
                    `Wybierz konto ${integration}, do którego mają być eksportowane transakcje.${exportPageLink ? ` Wybierz inną <a href="${exportPageLink}">opcję eksportu</a>, aby zmienić dostępne konta.` : ''}`,
                lastUpdated: 'Ostatnia aktualizacja',
                transactionStartDate: 'Data początkowa transakcji',
                bulkUpdateTransactionStartDate: 'Zaktualizuj datę początkową transakcji',
                updateCard: 'Zaktualizuj kartę',
                unassignCard: 'Cofnij przypisanie karty',
                unassignCards: 'Cofnij przypisanie kart',
                unassign: 'Cofnij przypisanie',
                unassignCardDescription: (transactionsUrl: string) =>
                    `Cofnięcie przypisania tej karty spowoduje trwałe usunięcie wszystkich jej <a href="${transactionsUrl}">niewysłanych transakcji</a>, w tym nierozliczonych transakcji oraz transakcji w wersjach roboczych raportów. Tej czynności nie da się cofnąć.`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `Cofnięcie przypisania spowoduje trwałe usunięcie wszystkich <a href="${transactionsUrl}">niewysłanych transakcji</a> z wybranych kart, w tym nierozliczonych transakcji oraz transakcji w wersjach roboczych raportów. Tej czynności nie da się cofnąć.`,
                removeCard: 'Usuń kartę',
                remove: 'Usuń',
                removeCardDescription: (transactionsUrl: string) =>
                    `Usunięcie tej karty spowoduje trwałe usunięcie wszystkich jej <a href="${transactionsUrl}">niewysłanych transakcji</a>, w tym nierozliczonych transakcji oraz transakcji w wersjach roboczych raportów. Tej czynności nie da się cofnąć.`,
                assignCard: 'Przypisz kartę',
                cardFeedName: 'Nazwa źródła karty',
                cardFeedNameDescription: 'Nadaj kanałowi karty unikalną nazwę, aby odróżnić go od pozostałych.',
                cardFeedTransaction: 'Usuń transakcje',
                cardFeedTransactionDescription: 'Wybierz, czy posiadacze kart mogą usuwać transakcje kartowe. Nowe transakcje będą podlegały tym zasadom.',
                cardFeedRestrictDeletingTransaction: 'Ogranicz usuwanie transakcji',
                cardFeedAllowDeletingTransaction: 'Zezwól na usuwanie transakcji',
                removeCardFeed: 'Usuń źródło karty',
                removeCardFeedTitle: (feedName: string) => `Usuń strumień ${feedName}`,
                removeCardFeedDescription: 'Na pewno chcesz usunąć ten kanał kart? Spowoduje to odpięcie wszystkich kart i usunięcie niewysłanych transakcji.',
                error: {
                    feedNameRequired: 'Nazwa źródła karty jest wymagana',
                    statementCloseDateRequired: 'Wybierz datę zamknięcia wyciągu.',
                },
                corporate: 'Ogranicz usuwanie transakcji',
                personal: 'Pozwól posiadaczom kart usuwać transakcje',
                setFeedNameDescription: 'Nadaj kanałowi karty unikalną nazwę, aby odróżnić go od pozostałych',
                setTransactionLiabilityDescription: 'Dotyczy tylko nowych transakcji. Administratorzy mogą usuwać transakcje, nawet gdy to ustawienie jest wyłączone.',
                emptyAddedFeedTitle: 'Brak kart w tym kanale',
                emptyAddedFeedDescription: 'Upewnij się, że w strumieniu kart Twojego banku znajdują się karty.',
                pendingFeedTitle: `Przeglądamy Twoje zgłoszenie…`,
                pendingFeedDescription: `Aktualnie sprawdzamy szczegóły Twojego kanału. Gdy skończymy, skontaktujemy się z Tobą przez`,
                pendingBankTitle: 'Sprawdź okno przeglądarki',
                pendingBankDescription: (bankName: string) => `Połącz się z ${bankName} w oknie przeglądarki, które właśnie się otworzyło. Jeśli żadne się nie otworzyło,`,
                pendingBankLink: 'kliknij tutaj',
                giveItNameInstruction: 'Nadaj karcie nazwę, która odróżni ją od innych.',
                updating: 'Aktualizowanie...',
                neverUpdated: 'Nigdy',
                noAccountsFound: 'Nie znaleziono kont',
                defaultCard: 'Domyślna karta',
                downgradeTitle: `Nie można obniżyć planu przestrzeni roboczej`,
                downgradeSubTitle: `Tego przestrzeni roboczej nie można zdegradować, ponieważ jest podłączonych wiele źródeł kart (z wyłączeniem Kart Expensify). Aby kontynuować, proszę <a href="#">pozostaw tylko jedno źródło karty</a>.`,
                noAccountsFoundDescription: (connection: string) => `Dodaj konto w ${connection} i zsynchronizuj to połączenie ponownie`,
                expensifyCardBannerTitle: 'Zamów Kartę Expensify',
                expensifyCardBannerSubtitle:
                    'Korzystaj z cash backu przy każdym zakupie w USA, zniżki do 50% na swój rachunek w Expensify, nielimitowanych kart wirtualnych i wielu innych korzyści.',
                expensifyCardBannerLearnMoreButton: 'Dowiedz się więcej',
                statementCloseDateTitle: 'Data zamknięcia zestawienia',
                statementCloseDateDescription: 'Daj nam znać, kiedy kończy się okres rozliczeniowy Twojej karty, a utworzymy w Expensify pasujące zestawienie.',
                exportAccount: 'Eksportuj konto',
            },
            workflows: {
                title: 'Przepływy pracy',
                subtitle: 'Skonfiguruj sposób zatwierdzania i opłacania wydatków.',
                disableApprovalPrompt:
                    'Karty Expensify z tego obszaru roboczego obecnie polegają na zatwierdzaniu przy ustalaniu swoich Inteligentnych Limitów. Zmień typy limitów wszystkich Kart Expensify z Inteligentnymi Limitami, zanim wyłączysz zatwierdzanie.',
            },
            invoices: {
                title: 'Faktury',
                subtitle: 'Wysyłaj i odbieraj faktury.',
            },
            categories: {
                title: 'Kategorie',
                subtitle: 'Śledź i porządkuj wydatki.',
            },
            tags: {
                title: 'Tagi',
                subtitle: 'Klasyfikuj koszty i śledź wydatki refakturowane.',
            },
            taxes: {
                title: 'Podatki',
                subtitle: 'Udokumentuj i odzyskaj należne podatki.',
            },
            reportFields: {
                title: 'Pola raportu',
                subtitle: 'Skonfiguruj niestandardowe pola dla wydatków.',
            },
            connections: {
                title: 'Księgowość',
                subtitle: 'Synchronizuj swój plan kont i więcej.',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: 'Partnerzy paragonów',
            },
            connectionsWarningModal: {
                featureEnabledTitle: 'Nie tak szybko...',
                featureEnabledText: 'Aby włączyć lub wyłączyć tę funkcję, musisz zmienić ustawienia importu księgowego.',
                manageSettings: 'Zarządzaj ustawieniami',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: 'Odłącz Uber',
                description: 'Czy na pewno chcesz odłączyć tę integrację?',
            },
            workflowWarningModal: {
                featureEnabledTitle: 'Nie tak szybko...',
                featureEnabledText:
                    'Karty Expensify w tym obszarze roboczym opierają się na przepływach akceptacji, aby określić swoje Smart Limits.\n\nZmień typy limitów wszystkich kart z włączonymi Smart Limits, zanim wyłączysz przepływy akceptacji.',
                confirmText: 'Przejdź do Kart Expensify',
            },
            rules: {
                title: 'Zasady',
                subtitle: 'Wymagaj paragonów, oznaczaj wysokie wydatki i więcej.',
            },
            timeTracking: {
                title: 'Czas',
                subtitle: 'Ustaw godzinową stawkę rozliczeniową do śledzenia czasu.',
                defaultHourlyRate: 'Domyślna stawka godzinowa',
            },
            hr: {
                subtitle: 'Połącz narzędzia HR i synchronizuj akceptacje pracowników.',
            },
            vendors: {
                title: 'Dostawcy',
                subtitle: 'Dopasuj wydatki z karty do kontrahentów zaimportowanych z twojego oprogramowania księgowego.',
                disabledTitle: 'Nie tak szybko...',
                disabledMessage: 'Aby włączyć lub wyłączyć tę funkcję, musisz zmienić ustawienia importu księgowego.',
            },
        },
        reports: {
            reportsCustomTitleExamples: 'Przykłady:',
            customReportNamesSubtitle: `<muted-text>Dostosuj tytuły raportów, korzystając z naszych <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">rozbudowanych formuł</a>.</muted-text>`,
            customNameTitle: 'Domyślny tytuł raportu',
            customNameDescription: `Wybierz niestandardową nazwę dla raportów wydatków, korzystając z naszych <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">rozbudowanych formuł</a>.`,
            customNameInputLabel: 'Nazwa',
            customNameEmailPhoneExample: 'Adres e-mail lub telefon członka: {report:submit:from}',
            customNameStartDateExample: 'Data początkowa raportu: {report:startdate}',
            customNameWorkspaceNameExample: 'Nazwa przestrzeni roboczej: {report:workspacename}',
            customNameReportIDExample: 'ID raportu: {report:id}',
            customNameTotalExample: 'Suma: {report:total}.',
            preventMembersFromChangingCustomNamesTitle: 'Zabroń członkom zmiany niestandardowych tytułów raportów',
        },
        reportFields: {
            addField: 'Dodaj pole',
            delete: 'Usuń pole',
            deleteFields: 'Usuń pola',
            findReportField: 'Znajdź pole raportu',
            deleteConfirmation: 'Czy na pewno chcesz usunąć to pole raportu?',
            deleteFieldsConfirmation: 'Czy na pewno chcesz usunąć te pola raportu?',
            emptyReportFields: {title: 'Brak jeszcze pól raportu', subtitle: 'Dodaj niestandardowe pole (tekstowe, daty lub z listą wyboru), które będzie widoczne w raportach.'},
            subtitle: 'Pola raportu mają zastosowanie do wszystkich wydatków i mogą być pomocne, gdy chcesz poprosić o dodatkowe informacje.',
            disableReportFields: 'Wyłącz pola raportu',
            disableReportFieldsConfirmation: 'Na pewno? Pola tekstowe i daty zostaną usunięte, a listy wyłączone.',
            cannotDisableImportedReportFields: 'Pól raportu zaimportowanych z połączenia księgowego nie można wyłączyć.',
            importedFromAccountingSoftware: 'Pola raportu poniżej są importowane z Twojego',
            textType: 'Tekst',
            dateType: 'Data',
            dropdownType: 'Lista',
            formulaType: 'Formuła',
            textAlternateText: 'Dodaj pole dla swobodnego wprowadzania tekstu.',
            dateAlternateText: 'Dodaj kalendarz do wyboru daty.',
            dropdownAlternateText: 'Dodaj listę opcji do wyboru.',
            formulaAlternateText: 'Dodaj pole formuły.',
            nameInputSubtitle: 'Wybierz nazwę dla pola raportu.',
            typeInputSubtitle: 'Wybierz, jakiego typu pola raportu chcesz użyć.',
            initialValueInputSubtitle: 'Wprowadź wartość początkową, która ma zostać wyświetlona w polu raportu.',
            listValuesInputSubtitle: 'Te wartości pojawią się na liście rozwijanej pola raportu. Włączeni członkowie mogą je wybierać.',
            listInputSubtitle: 'Te wartości pojawią się na liście pól raportu. Włączone wartości mogą być wybierane przez członków.',
            deleteValue: 'Usuń wartość',
            deleteValues: 'Usuń wartości',
            disableValue: 'Wyłącz wartość',
            disableValues: 'Wyłącz wartości',
            enableValue: 'Włącz wartość',
            enableValues: 'Włącz wartości',
            emptyReportFieldsValues: {title: 'Nie ma jeszcze wartości listy', subtitle: 'Dodaj własne wartości, które będą wyświetlane w raportach.'},
            deleteValuePrompt: 'Czy na pewno chcesz usunąć tę wartość listy?',
            deleteValuesPrompt: 'Czy na pewno chcesz usunąć te wartości listy?',
            listValueRequiredError: 'Wpisz nazwę wartości listy',
            existingListValueError: 'Wartość listy o tej nazwie już istnieje',
            editValue: 'Edytuj wartość',
            listValues: 'Wymień wartości',
            addValue: 'Dodaj wartość',
            existingReportFieldNameError: 'Pole raportu o tej nazwie już istnieje',
            reportFieldNameRequiredError: 'Wprowadź nazwę pola raportu',
            reportFieldTypeRequiredError: 'Wybierz typ pola raportu',
            circularReferenceError: 'To pole nie może odnosić się do siebie. Zaktualizuj je.',
            unsupportedFormulaValueError: (value: string) => `Pole formuły ${value} nie zostało rozpoznane`,
            reportFieldInitialValueRequiredError: 'Wybierz początkową wartość pola raportu',
            genericFailureMessage: 'Wystąpił błąd podczas aktualizowania pola raportu. Spróbuj ponownie.',
        },
        invoiceFields: {
            subtitle: 'Pola faktury mogą być pomocne, gdy chcesz dodać dodatkowe informacje.',
            importedFromAccountingSoftware: 'Poniższe pola faktury są importowane z Twojego',
            disableInvoiceFields: 'Wyłącz pola faktury',
            disableInvoiceFieldsConfirmation: 'Czy na pewno? Pola faktury zostaną wyłączone na fakturach.',
            delete: 'Usuń pole faktury',
            deleteConfirmation: 'Czy na pewno chcesz usunąć to pole faktury?',
            findInvoiceField: 'Znajdź pole faktury',
            nameInputSubtitle: 'Wybierz nazwę pola faktury.',
            typeInputSubtitle: 'Wybierz typ pola faktury, którego chcesz użyć.',
            initialValueInputSubtitle: 'Wprowadź wartość początkową, która ma być wyświetlana w polu faktury.',
            listValuesInputSubtitle: 'Te wartości pojawią się na liście rozwijanej pola faktury. Członkowie mogą wybierać włączone wartości.',
            listInputSubtitle: 'Te wartości pojawią się na liście pola faktury. Członkowie mogą wybierać włączone wartości.',
            emptyInvoiceFieldsValues: {
                title: 'Brak wartości listy',
                subtitle: 'Dodaj niestandardowe wartości, które mają pojawiać się na fakturach.',
            },
            existingInvoiceFieldNameError: 'Pole faktury o tej nazwie już istnieje',
            invoiceFieldNameRequiredError: 'Wprowadź nazwę pola faktury',
            invoiceFieldTypeRequiredError: 'Wybierz typ pola faktury',
            invoiceFieldInitialValueRequiredError: 'Wybierz początkową wartość pola faktury',
            addField: 'Dodaj pole',
        },
        vendors: {
            emptyTitle: 'Brak dostawców',
            emptySubtitle: 'Dostawcy pojawią się tutaj po zakończeniu synchronizacji z księgowością.',
            findVendor: 'Znajdź dostawcę',
            managedInAccountingSoftware: 'Dostawcy są zarządzani w twoim',
            enableVendor: 'Włącz kontrahenta',
            enableVendors: 'Włącz dostawców',
            disableVendor: 'Wyłącz dostawcę',
            disableVendors: 'Wyłącz dostawców',
            updateFailureMessage: 'Wystąpił błąd podczas aktualizowania dostawcy, spróbuj ponownie',
            externalID: 'Zewnętrzny identyfikator',
            defaultVendorTooltipPrefix: 'Aby wyłączyć tego dostawcę, zmień',
            accountingExportSettings: 'ustawienia eksportu księgowego',
        },
        tags: {
            tagName: 'Nazwa tagu',
            requiresTag: 'Członkowie muszą otagować wszystkie wydatki',
            trackBillable: 'Śledź fakturowalne wydatki',
            customTagName: 'Niestandardowa nazwa tagu',
            enableTag: 'Włącz tag',
            enableTags: 'Włącz tagi',
            requireTag: 'Wymagaj tagu',
            requireTags: 'Wymagaj etykiet',
            notRequireTags: 'Nie wymagaj',
            disableTag: 'Wyłącz tag',
            disableTags: 'Wyłącz tagi',
            addTag: 'Dodaj tag',
            editTag: 'Edytuj znacznik',
            editTags: 'Edytuj tagi',
            findTag: 'Znajdź tag',
            subtitle: 'Tagi umożliwiają bardziej szczegółowe klasyfikowanie kosztów.',
            subtitleWithDependentTags: (importSpreadsheetLink: string, canReimport = true) =>
                `<muted-text>Tagi umożliwiają bardziej szczegółowe klasyfikowanie kosztów. Używasz <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">zależnych tagów</a>.${canReimport ? ` Możesz <a href="${importSpreadsheetLink}">ponownie zaimportować arkusz kalkulacyjny</a>, aby zaktualizować swoje tagi.` : ''}</muted-text>`,
            emptyTags: {
                title: 'Brak tagów',
                subtitle: 'Dodaj tag, aby śledzić projekty, lokalizacje, działy i inne.',
                subtitleHTML: `<muted-text><centered-text>Dodaj tagi, aby śledzić projekty, lokalizacje, działy i nie tylko. <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">Dowiedz się więcej</a> o formatowaniu plików tagów do importu.</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Twoje tagi są obecnie importowane z połączenia księgowego.${canManage ? ` Przejdź do sekcji <a href="${accountingPageURL}">Księgowość</a>, aby wprowadzić zmiany.` : ''}</centered-text></muted-text>`,
            },
            deleteTag: 'Usuń tag',
            deleteTags: 'Usuń tagi',
            deleteTagConfirmation: 'Czy na pewno chcesz usunąć ten tag?',
            deleteTagsConfirmation: 'Czy na pewno chcesz usunąć te tagi?',
            deleteFailureMessage: 'Wystąpił błąd podczas usuwania tagu, spróbuj ponownie',
            tagRequiredError: 'Nazwa tagu jest wymagana',
            existingTagError: 'Tag o tej nazwie już istnieje',
            invalidTagNameError: 'Nazwa tagu nie może wynosić 0. Wybierz inną wartość.',
            genericFailureMessage: 'Wystąpił błąd podczas aktualizowania taga, spróbuj ponownie',
            importedFromAccountingSoftware: 'Tagi są zarządzane w twoim',
            employeesSeeTagsAs: 'Pracownicy widzą tagi jako',
            glCode: 'Kod księgi głównej',
            updateGLCodeFailureMessage: 'Wystąpił błąd podczas aktualizowania kodu GL, spróbuj ponownie',
            tagRules: 'Zasady tagów',
            approverDescription: 'Osoba zatwierdzająca',
            importTags: 'Importuj tagi',
            appendCustomTagList: 'Dołącz niestandardową listę tagów',
            importTagsSupportingText: 'Oznaczaj wydatki jednym typem taga lub wieloma.',
            configureMultiLevelTags: 'Skonfiguruj swoją listę tagów do tagowania wielopoziomowego.',
            importMultiLevelTagsSupportingText: `Oto podgląd Twoich tagów. Jeśli wszystko wygląda dobrze, kliknij poniżej, aby je zaimportować.`,
            importMultiLevelTags: {
                firstRowTitle: 'Pierwszy wiersz jest tytułem każdej listy tagów',
                independentTags: 'To są niezależne tagi',
                glAdjacentColumn: 'W sąsiedniej kolumnie znajduje się kod GL',
            },
            tagLevel: {
                singleLevel: 'Pojedynczy poziom tagów',
                multiLevel: 'Wielopoziomowe tagi',
            },
            switchSingleToMultiLevelTagWarning: {
                title: 'Przełącz poziomy tagów',
                prompt1: 'Zmiana poziomów tagów spowoduje usunięcie wszystkich obecnych tagów.',
                prompt2: 'Najpierw sugerujemy, abyś',
                prompt3: 'pobierz kopię zapasową',
                prompt4: 'eksportując swoje tagi.',
                prompt5: 'Dowiedz się więcej',
                prompt6: 'o poziomach tagów.',
            },
            overrideMultiTagWarning: {
                title: 'Importuj tagi',
                prompt1: 'Czy na pewno?',
                prompt2: 'Istniejące tagi zostaną nadpisane, ale możesz',
                prompt3: 'pobierz kopię zapasową',
                prompt4: 'najpierw.',
            },
            importedTagsMessage: (columnCounts: number) =>
                `Znaleźliśmy *${columnCounts} kolumn* w Twoim arkuszu kalkulacyjnym. Wybierz *Nazwa* obok kolumny, która zawiera nazwy tagów. Możesz też wybrać *Włączone* obok kolumny, która ustawia status tagów.`,
            cannotDeleteOrDisableAllTags: {
                title: 'Nie można usunąć ani wyłączyć wszystkich tagów',
                description: `Co najmniej jeden znacznik musi pozostać włączony, ponieważ Twoje środowisko pracy wymaga znaczników.`,
            },
            cannotMakeAllTagsOptional: {
                title: 'Nie można ustawić wszystkich tagów jako opcjonalnych',
                description: `Co najmniej jeden tag musi pozostać wymagany, ponieważ ustawienia Twojego workspace’u wymagają tagów.`,
            },
            cannotMakeTagListRequired: {
                title: 'Nie można ustawić listy tagów jako wymaganej',
                description: 'Możesz ustawić listę tagów jako wymaganą tylko wtedy, gdy w Twojej polityce skonfigurowano wiele poziomów tagów.',
            },
            tagCount: () => ({
                one: '1 dzień',
                other: (count: number) => `${count} tagi`,
            }),
            showTagGLCodes: 'Pokaż kody GL przy wybieraniu tagu',
            showTagGLCodesSubtitle: 'Jeśli kod GL nie jest wyświetlany, nie jest dostępny dla tego taga w twoim systemie księgowym.',
        },
        taxes: {
            subtitle: 'Dodaj nazwy podatków, stawki i ustaw domyślne.',
            addRate: 'Dodaj stawkę',
            workspaceDefault: 'Domyślna waluta przestrzeni roboczej',
            foreignDefault: 'Domyślna waluta obca',
            customTaxName: 'Niestandardowa nazwa podatku',
            value: 'Wartość',
            taxReclaimableOn: 'Podatek możliwy do odzyskania z',
            taxRate: 'Stawka podatku',
            findTaxRate: 'Znajdź stawkę podatku',
            error: {
                taxRateAlreadyExists: 'Ta nazwa podatku jest już w użyciu',
                taxCodeAlreadyExists: 'Ten kod podatkowy jest już w użyciu',
                valuePercentageRange: 'Wprowadź prawidłowy procent w przedziale od 0 do 100',
                customNameRequired: 'Niestandardowa nazwa podatku jest wymagana',
                deleteFailureMessage: 'Wystąpił błąd podczas usuwania stawki podatku. Spróbuj ponownie lub poproś Concierge o pomoc.',
                updateFailureMessage: 'Wystąpił błąd podczas aktualizowania stawki podatku. Spróbuj ponownie lub poproś Concierge o pomoc.',
                createFailureMessage: 'Wystąpił błąd podczas tworzenia stawki podatku. Spróbuj ponownie lub poproś Concierge o pomoc.',
                updateTaxClaimableFailureMessage: 'Część podlegająca zwrotowi nie może być większa niż kwota według stawki za przejazd',
            },
            deleteTaxConfirmation: 'Czy na pewno chcesz usunąć ten podatek?',
            deleteMultipleTaxConfirmation: (taxAmount: number) => `Czy na pewno chcesz usunąć podatek ${taxAmount}?`,
            actions: {
                delete: 'Usuń stawkę',
                deleteMultiple: 'Usuń stawki',
                enable: 'Włącz stawkę',
                disable: 'Wyłącz stawkę',
                enableTaxRates: () => ({
                    one: 'Włącz stawkę',
                    other: 'Włącz stawki',
                }),
                disableTaxRates: () => ({
                    one: 'Wyłącz stawkę',
                    other: 'Wyłącz stawki',
                }),
            },
            importedFromAccountingSoftware: 'Poniższe podatki są importowane z Twojego',
            taxCode: 'Kod podatkowy',
            updateTaxCodeFailureMessage: 'Wystąpił błąd podczas aktualizowania kodu podatkowego, spróbuj ponownie',
            taxRates: 'Stawki podatkowe',
        },
        duplicateWorkspace: {
            title: 'Nadaj nazwę swojemu nowemu workspace’owi',
            selectFeatures: 'Wybierz funkcje do skopiowania',
            whichFeatures: 'Które funkcje chcesz skopiować do swojego nowego obszaru roboczego?',
            confirmDuplicate: 'Czy chcesz kontynuować?',
            categories: 'kategorie i Twoje reguły automatycznego kategoryzowania',
            reimbursementAccount: 'konto zwrotów',
            welcomeNote: 'Proszę, zacznij używać mojego nowego obszaru roboczego',
            delayedSubmission: 'opóźnione przesłanie',
            merchantRules: 'Domyślne ustawienia wydatków',
            merchantRulesCount: () => ({
                one: '1 domyślny wydatek',
                other: (count: number) => `${count} domyślne ustawienia wydatków`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}: {newWorkspaceName?: string; totalMembers?: number}) =>
                `Za chwilę utworzysz i udostępnisz ${newWorkspaceName ?? ''} ${totalMembers ?? 0} członkom oryginalnego obszaru roboczego.`,
            error: 'Wystąpił błąd podczas duplikowania Twojego nowego obszaru roboczego. Spróbuj ponownie.',
        },
        copyPolicySettings: {
            title: 'Skopiuj ustawienia',
            error: 'Wystąpił błąd podczas kopiowania ustawień przestrzeni roboczej. Spróbuj ponownie.',
            selectWorkspaces: {
                title: 'Wybierz przestrzenie robocze',
                description: 'Wybierz przestrzenie robocze, do których chcesz skopiować ustawienia, a potem zaznacz ustawienia, które chcesz skopiować.',
                searchPlaceholder: 'Szukaj przestrzeni roboczych',
            },
            selectSettings: {
                title: 'Wybierz funkcje do skopiowania',
                description: 'Wybierz ustawienia, które chcesz nadpisać w swoich istniejących przestrzeniach roboczych.',
                accountingMismatch: ({part}: {part: string}) =>
                    `Możesz skopiować ${part} tylko wtedy, gdy wszystkie przestrzenie robocze używają tego samego systemu księgowego i połączenia z firmą.`,
                travelAddressMismatch: 'Podróże możesz skopiować tylko wtedy, gdy każda wybrana przestrzeń robocza ma adres firmy.',
                currencyBlockedByBankAccount: 'Możesz skopiować walutę tylko wtedy, gdy każde wybrane miejsce pracy z podłączonym kontem bankowym używa waluty miejsca pracy źródłowej.',
            },
            confirmSettings: {
                title: 'Upewnijmy się, że wszystko wygląda poprawnie.',
                description: ({workspaceName}: {workspaceName: string}) =>
                    `Skopiujemy następujące ustawienia z <strong>${workspaceName}</strong> do wskazanych przez ciebie przestrzeni roboczych`,
            },
            confirmWorkflows: {
                continue: 'Kontynuuj bez członków',
                description: 'Kopiowanie przepływów pracy bez członków nie skopiuje przepływów zatwierdzania. Ustawienia przesyłania i płatności nadal zostaną skopiowane.',
            },
            confirmMembers: {
                title: 'Skopiuj członków',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `Czy na pewno chcesz zastąpić członków ${targetWorkspaceName} członkami z tej przestrzeni roboczej?`,
                    other: `Czy na pewno chcesz zastąpić członków ${count} przestrzeni roboczych członkami z tej przestrzeni roboczej?`,
                }),
            },
            progress: {
                copyInProgressTitle: 'Trwa kopiowanie...',
                copyInProgressDescription: 'Możesz poczekać, aż proces się zakończy, albo Concierge może dać ci znać, kiedy będzie gotowe.',
                letMeKnowPrompt: 'Daj mi znać, kiedy będzie gotowe',
                conciergeNotificationTitle: 'Concierge da ci znać',
                conciergeNotificationDescription: 'Gdy proces się zakończy, Concierge wyśle ci wiadomość.',
                copyCompleted: 'Twoje ustawienia przestrzeni roboczej zostały skopiowane.',
                copyFailedTitle: 'Kopiowanie nie powiodło się',
            },
            upgrade: {
                title: 'Niektóre funkcje wymagają planu Control',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) => `${workspaceName} używa ${features}, które wymagają planu Control.

Aby udostępnić te funkcje w innych przestrzeniach roboczych, zaktualizuj je, aby kontynuować.

Plan Control zaczyna się od 9 USD za aktywnego członka miesięcznie.`,
            },
        },
        emptyWorkspace: {
            title: 'Nie masz żadnych przestrzeni roboczych',
            subtitle: 'Śledź paragony, rozliczaj wydatki, zarządzaj podróżami, wysyłaj faktury i wiele więcej.',
            createAWorkspaceCTA: 'Rozpocznij',
            features: {
                trackAndCollect: 'Śledź i zbieraj paragony',
                reimbursements: 'Zwroć wydatki pracownikom',
                companyCards: 'Zarządzaj kartami firmowymi',
            },
            notFound: 'Nie znaleziono żadnej przestrzeni roboczej',
            description: 'Pokoje to świetne miejsce do dyskusji i współpracy z wieloma osobami. Aby rozpocząć współpracę, utwórz lub dołącz do przestrzeni roboczej',
        },
        new: {
            newWorkspace: 'Nowa przestrzeń robocza',
            getTheExpensifyCardAndMore: 'Zdobądź Kartę Expensify i więcej',
            confirmWorkspace: 'Potwierdź przestrzeń roboczą',
            myGroupWorkspace: ({workspaceNumber}: {workspaceNumber?: number}) => `Moja grupa robocza${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName: string, workspaceNumber?: number) => `Workspace użytkownika ${userName}${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
        },
        people: {
            genericFailureMessage: 'Wystąpił błąd podczas usuwania członka z przestrzeni roboczej, spróbuj ponownie',
            approveOnlyRoleBlockedTitle: 'Nie można zmienić tej roli',
            approveOnlyRoleBlockedConfirm: 'Rozumiem',
            approveOnlyRoleBlockedDescription: 'Członkowie z rolą tylko zatwierdzania nie mogą tworzyć wydatków w tym obszarze roboczym. Należy najpierw rozwiązać następujące kwestie:',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: 'Mają przypisaną kartę w tym obszarze roboczym. Administrator obszaru roboczego lub kart musi ją najpierw usunąć.',
                isRestrictedByDomainGroup: 'Ten obszar roboczy jest preferowanym obszarem roboczym dla grupy domen, do której należą. Administrator domeny musi to najpierw zmienić.',
                isDefaultPolicy: 'To jest ich domyślny obszar roboczy. Muszą ustawić inny, zanim będzie można zaktualizować ich rolę.',
            },
            removeMembersPrompt: ({memberName}: {memberName: string}) => ({
                one: `Czy na pewno chcesz usunąć ${memberName}?`,
                other: 'Czy na pewno chcesz usunąć tych członków?',
            }),
            removeMembersWarningPrompt: (memberName: string, ownerName: string) =>
                `${memberName} jest osobą zatwierdzającą w tym obszarze roboczym. Gdy przestaniesz udostępniać im ten obszar roboczy, zastąpimy ich w procesie zatwierdzania właścicielem obszaru roboczego, ${ownerName}`,
            removeMembersTitle: () => ({
                one: 'Usuń członka',
                other: 'Usuń członków',
            }),
            findMember: 'Znajdź członka',
            removeWorkspaceMemberButtonTitle: 'Usuń z przestrzeni roboczej',
            removeGroupMemberButtonTitle: 'Usuń z grupy',
            removeRoomMemberButtonTitle: 'Usuń z czatu',
            removeMemberPrompt: (memberName: string) => `Czy na pewno chcesz usunąć ${memberName}?`,
            removeMemberTitle: 'Usuń członka',
            transferOwner: 'Przenieś właściciela',
            makeMember: () => ({
                one: 'Nadaj status członka',
                other: 'Utwórz członków',
            }),
            makeAdmin: () => ({
                one: 'Ustaw jako administratora przestrzeni roboczej',
                other: 'Ustaw jako administratorów przestrzeni roboczej',
            }),
            makeGroupAdmin: () => ({
                one: 'Ustaw jako administratora',
                other: 'Ustaw jako administratorów',
            }),
            makeAuditor: () => ({
                one: 'Ustaw jako audytora',
                other: 'Utwórz audytorów',
            }),
            makeGuest: () => ({
                one: 'Ustaw jako gościa',
                other: 'Dodaj gości',
            }),
            makePeopleAdmin: () => ({
                one: 'Ustaw jako administratora osób',
                other: 'Ustaw administratorów osób',
            }),
            makePaymentsAdmin: () => ({
                one: 'Ustaw jako administratora płatności',
                other: 'Ustaw administratorów płatności',
            }),
            selectAll: 'Zaznacz wszystko',
            error: {
                genericAdd: 'Wystąpił problem z dodaniem tego członka przestrzeni roboczej',
                cannotRemove: 'Nie możesz usunąć siebie ani właściciela przestrzeni roboczej',
                genericRemove: 'Wystąpił problem z usunięciem tego członka przestrzeni roboczej',
            },
            makeApproveOnly: () => ({
                one: 'Ustaw jako tylko zatwierdzanie',
                other: 'Ustaw jako tylko zatwierdzanie',
            }),
            addedWithPrimary: 'Niektóre osoby zostały dodane za pomocą swoich głównych loginów.',
            invitedBySecondaryLogin: (secondaryLogin: string) => `Dodane przez dodatkowy login ${secondaryLogin}.`,
            workspaceMembersCount: (count: number) => `Łączna liczba członków przestrzeni roboczej: ${count}`,
            importMembers: 'Zaimportuj członków',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) =>
                `Jeśli usuniesz ${approver} z tego obszaru roboczego, zastąpimy tę osobę w procesie zatwierdzania przez ${workspaceOwner}, właściciela obszaru roboczego.`,
            removeMemberPromptPendingApproval: (memberName: string) =>
                `${memberName} ma zaległe raporty wydatków do zatwierdzenia. Poproś tę osobę o ich zatwierdzenie lub przejmij kontrolę nad jej raportami, zanim usuniesz ją z przestrzeni roboczej.`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) =>
                `Nie możesz usunąć ${memberName} z tego przestrzeni roboczej. Ustaw nową osobę zwracającą wydatki w Workflows > Make or track payments, a następnie spróbuj ponownie.`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `Nie możesz usunąć użytkownika ${memberName} z tego workspace, dopóki ma Kartę Expensify. Dezaktywuj jego kartę w Workspace > Karta Expensify, a następnie spróbuj ponownie.`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Jeśli usuniesz ${memberName} z tej przestrzeni roboczej, zastąpimy go jako preferowanego eksportującego użytkownikiem ${workspaceOwner}, właścicielem przestrzeni roboczej.`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Jeśli usuniesz ${memberName} z tej przestrzeni roboczej, zastąpimy tę osobę jako kontakt techniczny użytkownikiem ${workspaceOwner}, właścicielem przestrzeni roboczej.`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) =>
                `${memberName} ma nierozliczony raport w trakcie przetwarzania, który wymaga działania. Poproś tę osobę o wykonanie wymaganej czynności przed jej usunięciem z przestrzeni roboczej.`,
            allMembers: 'Wszyscy członkowie',
            admins: 'Administratorzy przestrzeni roboczej',
            approvers: 'Osoby zatwierdzające',
            auditors: 'Audytorzy',
            approveOnly: 'Tylko zatwierdzanie',
            guests: 'Goście',
            editors: 'Edytorzy',
            emptyRoleFilter: {title: 'Żadni członkowie nie pasują do tego filtra', subtitle: 'Zaproś członka lub zmień filtr powyżej.'},
            configureHRSync: (providerName: string) => `Skonfiguruj synchronizację ${providerName}.`,
            syncWithHR: (providerName: string) => `Synchronizuj z ${providerName}`,
            makeCardAdmin: () => ({one: 'Ustaw jako administratora karty', other: 'Ustaw administratorów kart'}),
            cardAdmins: 'Administratorzy kart',
            peopleAdmins: 'Administratorzy osób',
            paymentsAdmins: 'Administratorzy płatności',
            members: 'Członkowie',
            workArrangement: 'Ustalenia dotyczące pracy',
            officeBased: 'Praca w biurze',
            noRegularWorkspace: 'Zdalnie lub mobilnie',
            workArrangementPage: {
                title: 'Ustalenia dotyczące pracy',
                optionOfficeBasedHelp: 'Członek dojeżdża do biura. Zwykłe dojazdy nie podlegają zwrotowi kosztów.',
                optionNoRegularWorkspaceHelp: 'Członek pracuje z domu lub podróżuje między lokalizacjami bez stałego biura, więc zasady dotyczące dojazdów do pracy nie mają zastosowania.',
                futureOnlyNote: 'Zmiany mają zastosowanie tylko do przyszłych obliczeń kilometrówki. Istniejące wydatki za przejazdy nie są przeliczane ponownie.',
            },
            officeLocation: 'Lokalizacja biura',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name} (${address})`,
            categoryVisibility: 'Widoczność kategorii',
            allCategories: 'Wszystkie kategorie',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 kategoria',
                other: `${count} kategorie`,
            }),
            categoryVisibilityRequiredModal: {
                title: 'Członkowie muszą mieć co najmniej jedną kategorię',
                description: 'Wybierz co najmniej jedną kategorię, z której ten członek może korzystać.',
            },
            changeOfficeLocation: 'Zmień lokalizację biura',
            changeWorkArrangement: 'Zmień tryb pracy',
            editCategoryVisibility: 'Edytuj widoczność kategorii',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `Ustaw ${categoryCount} dla ${memberCount}. To zastąpi ich obecną widoczność kategorii.`,
            changeRole: 'Zmień rolę',
            newRolesBanner: {
                title: 'Nowe role dostępne',
                subtitle: '<label-text>Daj członkom dokładnie taki dostęp, jakiego potrzebują, dzięki nowym rolom <strong>Tylko zatwierdzanie</strong> i <strong>Gość</strong>.</label-text>',
            },
            memberDetailsPage: {
                memberDetails: 'Szczegóły członka',
                workflow: 'Przepływ pracy',
                expenseDetails: 'Szczegóły wydatku',
                addAName: 'Dodaj nazwę',
                bankAccountEndingIn: ({lastFour}: {lastFour: string}) => `Kończąca się cyframi ${lastFour}`,
            },
        },
        card: {
            getStartedIssuing: 'Zacznij od wydania swojej pierwszej wirtualnej lub fizycznej karty.',
            issueCard: 'Wydaj kartę',
            chooseRule: 'Wybierz regułę',
            issueNewCard: {
                whoNeedsCard: 'Kto potrzebuje karty?',
                inviteNewMember: 'Zaproś nowego członka',
                findMember: 'Znajdź członka',
                chooseCardType: 'Wybierz typ karty',
                physicalCard: 'Fizyczna karta',
                physicalCardDescription: 'Idealne dla osób często wydających',
                virtualCard: 'Karta wirtualna',
                virtualCardDescription: 'Natychmiastowe i elastyczne',
                chooseLimitType: 'Wybierz typ limitu',
                smartLimit: 'Inteligentny limit',
                smartLimitDescription: 'Wydawaj do określonej kwoty przed wymaganiem zatwierdzenia',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>Wydawaj do określonej kwoty przed wymaganiem zatwierdzenia. ${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">Włącz zatwierdzanie</a>` : 'Włącz zatwierdzanie'}, aby wybrać tę opcję.</muted-text-label>`,
                monthly: 'Miesięcznie',
                monthlyDescription: 'Wydawaj do określonej kwoty miesięcznie',
                fixedAmount: 'Stała kwota',
                fixedAmountDescription: 'Wydaj jednorazowo do określonej kwoty',
                setLimit: 'Ustaw limit',
                cardLimitError: 'Wprowadź kwotę mniejszą niż 21 474 836 USD',
                giveItName: 'Nadaj temu nazwę',
                giveItNameInstruction: 'Uczyń ją na tyle unikalną, by dało się ją odróżnić od innych kart. Jeszcze lepsze są konkretne przypadki użycia!',
                cardName: 'Nazwa karty',
                letsDoubleCheck: 'Sprawdźmy jeszcze raz, czy wszystko wygląda poprawnie.',
                willBeReadyToUse: 'Ta karta będzie gotowa do użycia od razu.',
                willBeReadyToShip: 'Ta karta będzie gotowa do natychmiastowej wysyłki.',
                cardholder: 'Posiadacz karty',
                cardholderName: 'Imię i nazwisko posiadacza karty',
                cardholderContact: 'Kontakt do posiadacza karty',
                cardType: 'Typ karty',
                limit: 'Limit',
                limitType: 'Typ limitu',
                disabledApprovalForSmartLimitError: 'Przed skonfigurowaniem inteligentnych limitów włącz zatwierdzanie w <strong>Przepływy pracy > Dodaj zatwierdzenia</strong>',
                singleUse: 'Jednorazowe użycie',
                singleUseDescription: 'Wygasa po jednej transakcji',
                validFrom: 'Ważne od',
                startDate: 'Data rozpoczęcia',
                endDate: 'Data zakończenia',
                noExpirationHint: 'Karta bez daty ważności nie wygaśnie',
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `Ważne od ${startDate} do ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} do ${endDate}`,
                combineWithExpiration: 'Połącz z opcjami wygaśnięcia dla dodatkowej kontroli wydatków',
                enterValidDate: 'Wprowadź prawidłową datę',
                expirationDate: 'Data ważności',
                limitAmount: 'Kwota limitu',
                setCardRules: 'Ustaw zasady karty',
                addSpendRule: 'Dodaj regułę wydatków',
                addExpirationDate: 'Dodaj datę ważności',
                addExpirationDateDescription: 'Jeśli nie ustawiono konkretnej daty, karta wygaśnie zgodnie z jej obecną datą ważności.',
                amount: 'Kwota',
                copyExisting: 'Skopiuj istniejący',
                createNew: 'Utwórz nowy',
                spendRulesEmptyStateTitle: 'Brak reguł do wyboru',
                spendRulesEmptyStateSubtitle: 'Brak jeszcze żadnych reguł. Możesz utworzyć jedną na poprzednim ekranie.',
                enterShippingAddress: 'Wpisz adres dostawy',
                shippingAddressDescription: 'Powiedz nam, dokąd mamy wysłać nową kartę.',
                promptCardholder: 'Poproś posiadacza karty',
                promptCardholderDescription: 'Posiadacz karty zostanie poproszony o podanie lub potwierdzenie adresu wysyłki.',
                enterAddress: 'Wpisz adres',
                enterAddressDescription: 'Wprowadź adres do wysyłki karty (np. adres domowy posiadacza karty lub adres biura).',
                shippingAddress: 'Adres dostawy',
                enterPhoneNumber: 'Wpisz numer telefonu',
                phoneNumberDescription: 'Posiadacz karty nie ma jeszcze numeru telefonu, a potrzebujemy go, żeby wysłać kartę.',
            },
            deactivateCardModal: {
                deactivate: 'Dezaktywuj',
                deactivateCard: 'Dezaktywuj kartę',
                deactivateConfirmation: 'Dezaktywacja tej karty spowoduje odrzucenie wszystkich przyszłych transakcji i nie będzie można jej cofnąć.',
            },
            searchRules: 'Znajdź regułę wydatków',
            deactivatedCard: {
                title: 'Karta dezaktywowana',
                heading: 'Karta dezaktywowana. Wydać nową?',
                description: 'Karta została pomyślnie dezaktywowana. Czy chcesz wydać temu członkowi nową kartę?',
            },
        },
        accounting: {
            settings: 'ustawienia',
            title: 'Połączenia',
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
                `Wystąpił błąd z połączeniem skonfigurowanym w Expensify Classic. [Przejdź do Expensify Classic, aby rozwiązać ten problem.](${oldDotPolicyConnectionsURL})`,
            goToODToSettings: 'Przejdź do Expensify Classic, aby zarządzać swoimi ustawieniami.',
            integrationWaitlist: {
                comingSoon: 'Wkrótce dostępne',
                joinWaitlist: 'Dołącz do listy oczekujących',
                onWaitlist: 'Jesteś na liście oczekujących',
                onWaitlistButton: 'Na liście oczekujących',
                onTheList: 'Jesteś na liście!',
                waitlistDescription: 'Concierge wyśle ci wiadomość, żeby dać znać, kiedy ta integracja będzie gotowa i jak ją połączyć.',
            },
            setup: 'Połącz',
            connectToSandbox: 'Połącz z sandboxem',
            lastSync: (relativeDate: string) => `Ostatnia synchronizacja ${relativeDate}`,
            notSync: 'Nie zsynchronizowano',
            import: 'Importuj',
            export: 'Eksportuj',
            advanced: 'Zaawansowane',
            other: 'Inne',
            syncNow: 'Synchronizuj teraz',
            disconnect: 'Rozłącz',
            reinstall: 'Zainstaluj ponownie konektor',
            disconnectTitle: (connectionName = 'integracja') => `Odłącz ${connectionName}`,
            syncError: (connectionName) => `Nie można połączyć się z ${connectionName}`,
            accounts: 'Plan kont',
            taxes: 'Podatki',
            imported: 'Zaimportowano',
            notImported: 'Nie zaimportowano',
            importAsCategory: 'Zaimportowano jako kategorie',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: 'Zaimportowano',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: 'Zaimportowano jako tagi',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: 'Zaimportowano',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: 'Nie zaimportowano',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: 'Nie zaimportowano',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: 'Zaimportowano jako pola raportu',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'Domyślny pracownik NetSuite',
            },
            disconnectPrompt: (connectionName = 'ta integracja') => `Czy na pewno chcesz odłączyć ${connectionName}?`,
            enterCredentials: 'Wprowadź swoje dane logowania',
            reconnect: 'Połącz ponownie',
            updateCredentials: 'Zaktualizuj dane logowania',
            claimOffer: {
                xero: {
                    headline: 'Korzystaj z Xero za darmo przez 6 miesięcy!',
                    description: '<muted-text><centered-text>Nowy w Xero? Klienci Expensify otrzymują 6 miesięcy za darmo. Odbierz swoją ofertę poniżej.</centered-text></muted-text>',
                    connectButton: 'Połącz z Xero',
                },
                uber: {
                    headerTitle: 'Uber dla Firm',
                    headline: 'Otrzymaj 5% zniżki na przejazdy Uberem',
                    description: `<muted-text><centered-text>Aktywuj Uber for Business przez Expensify i oszczędzaj 5% na wszystkich przejazdach służbowych do czerwca. <a href="${CONST.UBER_TERMS_LINK}">Obowiązują warunki.</a></centered-text></muted-text>`,
                    connectButton: 'Połącz z Uber for Business',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return 'Importowanie klientów';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return 'Importowanie pracowników';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return 'Importowanie kont';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return 'Importowanie klas';
                        case 'quickbooksOnlineImportLocations':
                            return 'Importowanie lokalizacji';
                        case 'quickbooksOnlineImportProcessing':
                            return 'Przetwarzanie zaimportowanych danych';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return 'Synchronizowanie rozliczonych raportów i płatności rachunków';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return 'Importowanie kodów podatkowych';
                        case 'quickbooksOnlineCheckConnection':
                            return `Sprawdzanie połączenia z ${integrationName}`;
                        case 'quickbooksOnlineImportMain':
                            return `Importowanie danych z ${integrationName}`;
                        case 'startingImportXero':
                            return 'Importowanie danych z Xero';
                        case 'startingImportQBO':
                            return `Importowanie danych z ${integrationName}`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return 'Importowanie danych z QuickBooks Desktop';
                        case 'quickbooksDesktopImportTitle':
                            return 'Importowanie tytułu';
                        case 'quickbooksDesktopImportApproveCertificate':
                            return 'Importowanie certyfikatu zatwierdzania';
                        case 'quickbooksDesktopImportDimensions':
                            return 'Importowanie wymiarów';
                        case 'quickbooksDesktopImportSavePolicy':
                            return 'Importowanie polityki zapisu';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return 'Trwa nadal synchronizowanie danych z QuickBooks... Upewnij się, że Web Connector jest uruchomiony';
                        case 'quickbooksOnlineSyncTitle':
                            return `Synchronizowanie danych ${integrationName}`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return 'Wczytywanie danych';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return 'Aktualizowanie kategorii';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return 'Aktualizowanie klientów/projektów';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return 'Aktualizowanie listy osób';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return 'Aktualizowanie pól raportu';
                        case 'jobDone':
                            return 'Oczekiwanie na załadowanie zaimportowanych danych';
                        case 'xeroSyncImportChartOfAccounts':
                            return 'Synchronizowanie planu kont';
                        case 'xeroSyncImportCategories':
                            return 'Synchronizowanie kategorii';
                        case 'xeroSyncImportCustomers':
                            return 'Synchronizowanie klientów';
                        case 'xeroSyncXeroReimbursedReports':
                            return 'Oznaczanie raportów Expensify jako zwrócone';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return 'Oznaczanie rachunków i faktur Xero jako opłaconych';
                        case 'xeroSyncImportTrackingCategories':
                            return 'Synchronizowanie kategorii śledzenia';
                        case 'xeroSyncImportBankAccounts':
                            return 'Synchronizowanie kont bankowych';
                        case 'xeroSyncImportTaxRates':
                            return 'Synchronizowanie stawek podatkowych';
                        case 'xeroCheckConnection':
                            return 'Sprawdzanie połączenia z Xero';
                        case 'xeroSyncTitle':
                            return 'Synchronizowanie danych Xero';
                        case 'netSuiteSyncConnection':
                            return 'Inicjowanie połączenia z NetSuite';
                        case 'netSuiteSyncCustomers':
                            return 'Importowanie klientów';
                        case 'netSuiteSyncInitData':
                            return 'Pobieranie danych z NetSuite';
                        case 'netSuiteSyncImportTaxes':
                            return 'Importowanie podatków';
                        case 'netSuiteSyncImportItems':
                            return 'Importowanie elementów';
                        case 'netSuiteSyncData':
                            return 'Importowanie danych do Expensify';
                        case 'netSuiteSyncAccounts':
                            return 'Synchronizowanie kont';
                        case 'netSuiteSyncCurrencies':
                            return 'Synchronizowanie walut';
                        case 'netSuiteSyncCategories':
                            return 'Synchronizowanie kategorii';
                        case 'netSuiteSyncReportFields':
                            return 'Importowanie danych jako pola raportu Expensify';
                        case 'netSuiteSyncTags':
                            return 'Importowanie danych jako tagi Expensify';
                        case 'netSuiteSyncUpdateConnectionData':
                            return 'Aktualizowanie informacji o połączeniu';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return 'Oznaczanie raportów Expensify jako zwrócone';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return 'Oznaczanie rachunków i faktur w NetSuite jako opłaconych';
                        case 'netSuiteImportVendorsTitle':
                            return 'Importowanie dostawców';
                        case 'netSuiteImportCustomListsTitle':
                            return 'Importowanie list niestandardowych';
                        case 'netSuiteSyncImportCustomLists':
                            return 'Importowanie list niestandardowych';
                        case 'netSuiteSyncImportSubsidiaries':
                            return 'Importowanie spółek zależnych';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return 'Importowanie dostawców';
                        case 'intacctCheckConnection':
                            return 'Sprawdzanie połączenia z Sage Intacct';
                        case 'intacctImportDimensions':
                            return 'Importowanie wymiarów Sage Intacct';
                        case 'intacctImportTitle':
                            return 'Importowanie danych Sage Intacct';
                        case 'financialForceSyncTitle':
                            return 'Synchronizowanie danych Certinia';
                        case 'financialForceSyncStep':
                            return 'Synchronizowanie połączenia z Certinia';
                        case 'financialForceSyncCategories':
                            return 'Importowanie kategorii';
                        case 'financialForceSyncTags':
                            return 'Importowanie tagów';
                        case 'financialForceSyncVendors':
                            return 'Importowanie dostawców';
                        case 'financialForceSyncContacts':
                            return 'Importowanie kontaktów';
                        case 'financialForceSyncCompanies':
                            return 'Importowanie firm';
                        case 'financialForceSyncUsers':
                            return 'Importowanie użytkowników';
                        case 'financialForceSyncDimensions':
                            return 'Importowanie wymiarów';
                        case 'financialForceMarkAsReimbursed':
                            return 'Oznaczanie raportów jako rozliczone';
                        case 'rilletSyncTitle':
                            return 'Synchronizowanie danych Rillet';
                        case 'rilletSyncConnection':
                            return 'Inicjowanie połączenia z Rillet';
                        case 'rilletSyncImportData':
                            return 'Wczytywanie danych';
                        case 'dualEntrySyncTitle':
                            return 'Synchronizowanie danych DualEntry';
                        case 'dualEntrySyncConnection':
                            return 'Inicjowanie połączenia z DualEntry';
                        case 'dualEntrySyncImportData':
                            return 'Wczytywanie danych';
                        case 'dualEntrySyncPayments':
                            return 'Synchronizowanie płatności dla dostawców';
                        case 'dualEntrySyncCardSettlements':
                            return 'Synchronizowanie rozliczeń karty';
                        case 'dualEntrySyncTravelSettlements':
                            return 'Synchronizowanie rozliczeń podróży';
                        case 'campfireSyncTitle':
                            return 'Synchronizowanie danych Campfire';
                        case 'campfireSyncConnection':
                            return 'Inicjowanie połączenia z Campfire';
                        case 'zohoBooksSyncTitle':
                            return 'Synchronizowanie danych Zoho Books';
                        case 'zohoBooksSyncConnection':
                            return 'Inicjowanie połączenia z Zoho Books';
                        case 'odooSyncSubsidiaries':
                            return 'Synchronizowanie firm';
                        case 'odooSyncAccounts':
                            return 'Synchronizowanie planu kont';
                        case 'odooSyncAnalyticPlans':
                            return 'Synchronizowanie planów analitycznych';
                        case 'odooSyncTaxRates':
                            return 'Synchronizowanie stawek podatkowych';
                        case 'odooSyncVendors':
                            return 'Synchronizowanie dostawców';
                        case 'odooSyncConnection':
                            return 'Inicjowanie połączenia z Odoo';
                        case 'countSyncTitle':
                            return 'Synchronizowanie danych COUNT';
                        case 'countSyncConnection':
                            return 'Inicjowanie połączenia z COUNT';
                        case 'countSyncImportData':
                            return 'Wczytywanie danych';
                        case 'countSyncPayments':
                            return 'Synchronizowanie płatności dla dostawców';
                        case 'campfireSyncImportData':
                            return 'Wczytywanie danych';
                        case 'campfireSyncPayments':
                            return 'Synchronizowanie płatności dla dostawców';
                        case 'campfireSyncCardSettlements':
                            return 'Synchronizowanie rozliczeń karty';
                        case 'campfireSyncTravelSettlements':
                            return 'Synchronizowanie rozliczeń podróży';
                        case 'digitsSyncTitle':
                            return 'Synchronizowanie danych Digits';
                        case 'digitsSyncConnection':
                            return 'Inicjowanie połączenia z Digits';
                        case 'digitsSyncImportData':
                            return 'Wczytywanie danych';
                        case 'digitsSyncPayments':
                            return 'Synchronizowanie płatności dla dostawców';
                        case 'digitsSyncCardSettlements':
                            return 'Synchronizowanie rozliczeń karty';
                        case 'digitsSyncTravelSettlements':
                            return 'Synchronizowanie rozliczeń podróży';
                        case 'businessCentralSyncTitle':
                            return 'Synchronizowanie danych Dynamics 365 Business Central';
                        case 'businessCentralSyncConnection':
                            return 'Inicjowanie połączenia z Dynamics 365 Business Central';
                        case 'businessCentralSyncImportData':
                            return 'Wczytywanie danych';
                        default: {
                            return `Brak tłumaczenia dla etapu: ${stage}`;
                        }
                    }
                },
            },
            preferredExporter: 'Preferowany eksporter',
            exportPreferredExporterNote: 'Preferowany eksporter może być dowolnym administratorem przestrzeni roboczej.',
            exportPreferredExporterSubNote: 'Po ustawieniu preferowany eksporter zobaczy w swoim koncie raporty do eksportu.',
            exportAs: 'Eksportuj jako',
            exportOutOfPocket: 'Eksportuj wydatki z własnej kieszeni jako',
            exportCompanyCard: 'Eksportuj wydatki z firmowej karty jako',
            exportDate: 'Data eksportu',
            defaultVendor: 'Domyślny dostawca',
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName
                    ? `Wydatki, które nie zostaną automatycznie dopasowane, zostaną domyślnie przypisane do tego dostawcy.`
                    : `Wydatki, które nie zostaną dopasowane automatycznie, będą domyślnie przypisane do tego dostawcy. W przeciwnym razie zostaną wyeksportowane jako ${fallbackVendorName}.`,
            defaultVendorSelectHeader: `Wybierz domyślnego dostawcę dla wydatków, które nie dopasują się automatycznie.`,
            defaultAccount: 'Domyślne konto',
            autoSync: 'Automatyczna synchronizacja',
            autoSyncDescription: 'Synchronizuj NetSuite i Expensify automatycznie, każdego dnia. Eksportuj sfinalizowany raport w czasie rzeczywistym',
            reimbursedReports: 'Synchronizuj rozliczone raporty',
            cardReconciliation: 'Uzgadnianie karty',
            reconciliationAccount: 'Konto rozliczeniowe',
            continuousReconciliation: 'Ciągłe uzgadnianie',
            saveHoursOnReconciliation: 'Oszczędzaj godziny przy każdej sesji uzgadniania, pozwalając Expensify na ciągłe uzgadnianie wyciągów i rozliczeń Karty Expensify w Twoim imieniu.',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink: string, connectionName: string) =>
                `<muted-text-label>Aby włączyć ciągłe uzgadnianie, włącz proszę <a href="${accountingAdvancedSettingsLink}">auto-sync</a> dla ${connectionName}.</muted-text-label>`,
            chooseReconciliationAccount: {
                chooseBankAccount: 'Wybierz konto bankowe, do którego będą uzgadniane płatności kartą Karta Expensify.',
                settlementAccountReconciliation: (settlementAccountUrl: string, lastFourPAN: string) =>
                    `Upewnij się, że to konto jest takie samo jak twoje <a href="${settlementAccountUrl}">konto rozliczeniowe Karty Expensify</a> (kończące się na ${lastFourPAN}), aby Ciągłe Uzgadnianie działało poprawnie.`,
                chooseTravelBillingBankAccount: 'Wybierz konto bankowe, z którym będą uzgadniane płatności za Zbiorcze Rozliczanie Podróży.',
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) =>
                    `Upewnij się, że to konto jest takie samo jak konto rozliczeniowe Consolidated Travel Billing (kończące się na ${lastFourPAN}), żeby Continuous Reconciliation działało poprawnie.`,
            },
            syncTravelBillingSettlements: 'Synchronizuj rozliczenia skonsolidowanego rozliczania podróży',
            syncTravelBillingSettlementsNoAccountTooltip: 'Aby odblokować, ustaw konto dla swoich eksportów.',
            syncTravelBillingSettlementsNoAutoSyncTooltip: 'Aby odblokować, włącz automatyczną synchronizację.',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            continuousReconciliationFeedSelection:
                '<muted-text-label>Ciągłe uzgadnianie jest konfigurowane dla każdego źródła kart osobno. Wybierz źródło, aby zmienić, które konfigurujesz.</muted-text-label>',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
            qboConnectionExpiring: ({date}: {date: string}) => `Twoje połączenie z QuickBooks Online wygaśnie ${date}.`,
            qboConnectionExpired: ({date}: {date: string}) => `Twoje połączenie z QuickBooks Online wygasło ${date}.`,
            netSuiteOAuthMigrationRequired: 'Zaktualizuj swoje połączenie z NetSuite do OAuth 2.0 do lutego 2027.',
            netSuiteOAuthMigrationRequiredUrgent: 'Twoje połączenie z NetSuite wymaga natychmiastowej aktualizacji do OAuth 2.0.',
            netSuiteOAuthUpgradeNow: 'Ulepsz teraz',
            connectPage: {
                title: (integrationName: string) => `Połącz z ${integrationName}`,
                importChartOfAccounts: 'Zaimportuj plan kont',
                importCodingFields: 'Importuj pola księgowe',
                exportApprovedExpenses: 'Eksportuj zatwierdzone wydatki',
                exportPaymentsAndSettlements: 'Eksportuj płatności i rozliczenia',
            },
        },
        export: {
            notReadyHeading: 'Niegotowe do eksportu',
            notReadyDescription: 'Szkiców ani oczekujących raportów wydatków nie można wyeksportować do systemu księgowego. Zatwierdź lub opłać te wydatki przed ich eksportem.',
        },
        invoices: {
            sendInvoice: 'Wyślij fakturę',
            sendFrom: 'Wyślij z',
            invoicingDetails: 'Szczegóły faktury',
            invoicingDetailsDescription: 'Te informacje pojawią się na Twoich fakturach.',
            companyName: 'Nazwa firmy',
            companyWebsite: 'Strona internetowa firmy',
            paymentMethods: {
                personal: 'Osobiste',
                business: 'Firma',
                chooseInvoiceMethod: 'Wybierz poniższą metodę płatności:',
                payingAsIndividual: 'Płacę jako osoba prywatna',
                payingAsBusiness: 'Płacę jako firma',
            },
            invoiceBalance: 'Saldo faktury',
            invoiceBalanceSubtitle: 'To jest Twój aktualny stan środków z zebranych płatności za faktury. Zostanie on automatycznie przelany na Twoje konto bankowe, jeśli je dodałeś(-aś).',
            bankAccountsSubtitle: 'Dodaj konto bankowe, aby wysyłać i otrzymywać płatności za faktury.',
        },
        invite: {
            member: 'Zaproś członka',
            members: 'Zaproś członków',
            invitePeople: 'Zaproś nowych członków',
            genericFailureMessage: 'Wystąpił błąd podczas zapraszania członka do przestrzeni roboczej. Spróbuj ponownie.',
            pleaseEnterValidLogin: `Upewnij się, że adres e-mail lub numer telefonu jest prawidłowy (np. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
            user: 'użytkownik',
            users: 'użytkownicy',
            invited: 'zaproszono',
            removed: 'usunięto',
            to: 'do',
            from: 'od',
        },
        inviteMessage: {
            confirmDetails: 'Potwierdź szczegóły',
            inviteMessagePrompt: 'Uczyń swoje zaproszenie jeszcze bardziej wyjątkowym, dodając poniżej wiadomość!',
            personalMessagePrompt: 'Wiadomość',
            genericFailureMessage: 'Wystąpił błąd podczas zapraszania członka do przestrzeni roboczej. Spróbuj ponownie.',
            inviteNoMembersError: 'Wybierz co najmniej jednego członka do zaproszenia',
            joinRequest: ({user, workspaceName}: {user: string; workspaceName: string}) => `${user} poprosił(a) o dołączenie do ${workspaceName}`,
        },
        distanceRates: {
            oopsNotSoFast: 'Ups! Nie tak szybko...',
            workspaceNeeds: 'Miejsce pracy musi mieć włączoną co najmniej jedną stawkę za dystans.',
            requireMapOrGPSDescription: 'Ręczne wpisy i wprowadzanie stanu licznika przebiegu zostaną wyłączone.',
            requireMapOrGPSLockedByCommuterExclusions:
                'Wykluczanie dojazdów wymaga danych o trasie, więc gdy ta opcja jest włączona, zawsze jest potrzebny dystans z mapy lub GPS. Żeby zmienić to ustawienie, ustaw Wykluczaj dojazdy na „Nie wykluczaj dojazdów”.',
            commuterExclusions: {
                title: 'Wyklucz dojazdy',
                summaryDisabled: 'Bez wykluczenia dojazdów',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `Wyklucz ${distance} ${unit} na zgłoszenie`,
                optionDisabledTitle: 'Nie wykluczaj dojazdów',
                optionDisabledHelp: 'Żaden dojazd do pracy nie jest usuwany z rozliczeń.',
                optionFixedDistanceTitle: 'Usuń stały dystans',
                optionFixedDistanceHelp: 'Odejmuje tę samą odległość od każdego zgłoszenia.',
                distanceLabel: 'Dystans',
                summaryHomeAndOffice: 'Użyj lokalizacji domu i biura',
                optionHomeAndOfficeTitle: 'Wyklucz codzienne dojazdy',
                optionHomeAndOfficeHelp: 'Odejmuje standardowy dojazd każdego członka zespołu na podstawie jego domu, modelu pracy i biura.',
                workspaceAddressRequired: {
                    title: 'Nie tak szybko…',
                    promptStart: 'Nie możesz włączyć ustawienia obliczania według domu i biura, dopóki najpierw nie dodasz lokalizacji biura w',
                    linkText: 'Przegląd',
                    promptEnd: '.',
                    cta: 'Jasne',
                },
                errors: {distanceMustBePositive: 'Dystans musi być dodatnią liczbą całkowitą.', invalidAddress: 'Wpisz prawidłowy adres', distanceTooLarge: 'Odległość jest zbyt duża.'},
                workArrangement: {
                    title: 'Domyślny tryb pracy',
                    officeBasedTitle: 'Pracujący z biura',
                    officeBasedHelp: 'Członek dojeżdża do biura. Zwykłe dojazdy są wyłączone ze zwrotu kosztów.',
                    noRegularWorkplaceTitle: 'Zdalnie lub mobilnie',
                    noRegularWorkplaceHelp: 'Członek pracuje z domu lub podróżuje między różnymi lokalizacjami bez stałego biura, więc zasady dotyczące dojazdów nie mają zastosowania.',
                    startingPrompt: {
                        title: 'Ustaw typowy tryb pracy',
                        prompt: 'Wybierz układ, który dotyczy większości obecnych członków. Później możesz zaktualizować członków indywidualnie lub hurtowo.',
                        officeBasedHelp: 'Większość członków dojeżdża do biura. Zwykłe dojazdy są wyłączone.',
                        noRegularWorkplaceHelp: 'Większość członków pracuje zdalnie, więc wyłączenia dotyczące dojazdu z domu do pracy zazwyczaj nie mają zastosowania.',
                        confirm: 'Zastosuj',
                    },
                },
            },
            distance: 'Dystans',
            centrallyManage: 'Centralnie zarządzaj stawkami, śledź w milach lub kilometrach i ustaw domyślną kategorię.',
            emptyRates: {title: 'Brak stawek za dystans', subtitle: 'Dodaj stawkę do zwrotu kosztów przejechanych kilometrów według niestandardowych stawek.'},
            rate: 'Oceń',
            addRate: 'Dodaj stawkę',
            findRate: 'Znajdź kurs',
            trackTax: 'Śledź podatek',
            deleteRates: () => ({
                one: 'Usuń stawkę',
                other: 'Usuń stawki',
            }),
            enableRates: () => ({
                one: 'Włącz stawkę',
                other: 'Włącz stawki',
            }),
            disableRates: () => ({
                one: 'Wyłącz stawkę',
                other: 'Wyłącz stawki',
            }),
            enableRate: 'Włącz stawkę',
            status: 'Status',
            statusActive: 'Aktywna',
            statusFuture: 'Przyszła',
            statusExpired: 'Wygasła',
            statusInactive: 'Nieaktywna',
            unit: 'Jednostka',
            ukFuelRateTaxError: 'Dodaj stawkę podatku 20%, aby śledzić podatek dla brytyjskich zalecanych stawek paliwowych.',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) =>
                `Dodaj stawkę podatku 20% w ${integrationName}, aby śledzić podatek dla brytyjskich zalecanych stawek paliwowych.`,
            taxFeatureNotEnabledMessage:
                '<muted-text>Aby korzystać z tej funkcji, włącz podatki w przestrzeni roboczej. Przejdź do sekcji <a href="#">Więcej funkcji</a>, aby to zmienić.</muted-text>',
            deleteDistanceRate: 'Usuń stawkę za dystans',
            areYouSureDelete: () => ({
                one: 'Na pewno chcesz usunąć tę stawkę?',
                other: 'Czy na pewno chcesz usunąć te stawki?',
            }),
            errors: {
                rateNameRequired: 'Nazwa stawki jest wymagana',
                existingRateName: 'Stawka za odległość o tej nazwie już istnieje',
                nameRequired: 'Imię jest wymagane.',
                startDateMustBeBeforeEndDate: 'Data początkowa musi być wcześniejsza niż data końcowa',
                amountRequired: 'Kwota jest wymagana.',
                taxReclaimableRequired: 'Wymagane jest określenie kwoty podlegającej zwrotowi podatku.',
                taxReclaimableMoreThanRate: (rate: string) => `Kwota możliwa do odzyskania z tytułu podatku nie może być wyższa niż stawka (${rate}).`,
            },
            amountPerUnit: (unit: string) => `Kwota za ${unit}`,
            startDate: 'Data rozpoczęcia',
            endDate: 'Data zakończenia',
            autoGeneratedRateTooltip: 'Ta stawka jest generowana automatycznie.',
            taxReclaimableOnAmount: (amount: string) => `Podatek możliwy do odzyskania z ${amount}`,
            automaticRates: 'Automatyczne stawki',
            autoUpdateGovernmentRate: 'Automatycznie aktualizuj stawki rządowe',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) =>
                `Automatycznie twórz nowe stawki, gdy ${countryPhrase} publikuje nowe wytyczne. Nie modyfikuje istniejących stawek.`,
            governmentRateCountries: {
                US: 'Stany Zjednoczone',
                CA: 'Kanada',
                GB: 'Wielka Brytania',
                AU: 'Australia',
                AT: 'Austria',
                BE: 'Belgia',
                FI: 'Finlandia',
                DE: 'Niemcy',
                NL: 'Holandia',
                PT: 'Portugalia',
                ES: 'Hiszpania',
                NO: 'Norwegia',
                SE: 'Szwecja',
                ZA: 'Republika Południowej Afryki',
                CH: 'Szwajcaria',
                DK: 'Dania',
                PL: 'Polska',
            },
            governmentRateCountryGeneric: 'Twój kraj',
            governmentRateSourceCountry: 'Kraj pochodzenia stawek za dystans',
            governmentRateCountrySelectionPrompt:
                'Aby nadal korzystać z funkcji automatycznej aktualizacji rządowych stawek za dystans, potwierdź, którego kraju chcesz używać w przyszłości.',
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `Uwaga! Zmiana waluty obszaru roboczego na ${currency} spowoduje korzystanie z rządowych stawek kilometrowych, które publikuje ${countryPhrase}. Czy na pewno chcesz kontynuować?`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>Na podstawie domyślnej waluty ustawionej w <a href="#">Przestrzeń robocza &gt; Przegląd</a></muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>Ustawione w <a href="#">Stawki za przejazdy &gt; Ustawienia</a></muted-text-label>',
                whichCountry: 'Dla którego kraju jest ta stawka?',
                otherCountry: 'Inny kraj',
                whatKindOfRate: 'Jaki rodzaj stawki?',
                government: 'Rząd',
                custom: 'Niestandardowe',
                matchesAuthority: (authority: string) => `Zgadza się z ${authority} i automatycznie aktualizuje się przy każdej zmianie.`,
                alreadyHasGovernmentRate: 'To miejsce pracy ma już rządową stawkę.',
                governmentRateAuthorities: {
                    US: 'IRS',
                    CA: 'CRA',
                    GB: 'HMRC',
                    AU: 'ATO',
                    NO: 'stawka stanowa',
                    SE: 'Skatteverket',
                    ZA: 'SARS',
                    CH: 'ESTV',
                    DK: 'Skattestyrelsen',
                    PL: 'Ministerstwem Infrastruktury',
                    AT: 'BMF',
                    BE: 'FPS BOSA',
                    FI: 'Prawdziwe',
                    DE: 'BMF',
                    NL: 'Belastingdienst',
                    PT: 'oznaczenie „AT”',
                    ES: 'AEAT',
                },
                noGovernmentRateNotes: {
                    FR: 'Francuska tabela stawek (barème) zależy od mocy fiskalnej pojazdu i rocznego przebiegu, z odrębnym wzorem powyżej 5 000 km.',
                    IT: 'Stawki ACI we Włoszech są wyszukiwane według marki, modelu i rodzaju paliwa.',
                    GR: 'Grecja nie ma stawki rządowej dla prywatnych pracodawców.',
                    BG: 'Bułgaria zwraca koszty paliwa według normy zużycia samochodu, a nie stawki za kilometr.',
                    SK: 'Słowacja płaci stałą kwotę plus paliwo, co nie pasuje do jednej stawki za km.',
                    CZ: 'Czechy płacą stałą kwotę plus paliwo, co nie pasuje do jednej stawki za km.',
                    HU: 'Węgry wypłacają stałą kwotę plus paliwo według miesięcznych urzędowych cen, co nie pasuje do jednej stawki za kilometr.',
                    RO: 'Rumunia zwraca koszty paliwa według normy zużycia, a nie stawki za kilometr.',
                    SG: 'Singapur nie ma stawki rządowej. Pracodawcy ustalają własne.',
                    HK: 'Hongkong nie ma rządowej stawki. Pracodawcy ustalają własne.',
                },
                noGovernmentRateForOtherCountry: 'Dla tego kraju nie ma jeszcze stawki rządowej.',
                noGovernmentRateForCountry: (country: string) => `Dla ${country} nie ma jeszcze stawki rządowej.`,
                unitPaidIn: (unit: string, currency: string) => `${unit}, zapłacone w ${currency}`,
                governmentRateNotes: {
                    AU: 'Zwolnione z podatku do 5 000 km rocznie. Powyżej tego limitu zaliczki PAYG są potrącane od nadwyżki',
                    AT: 'Bez podatku do 30 000 km rocznie. Powyżej tego limitu dodatek jest opodatkowany',
                    NL: 'Jedna stawka obejmuje każdy rodzaj transportu, w tym rower i chodzenie pieszo',
                    NO: 'Zwolnione z podatku do 3,50 NOK za km. Reszta to opodatkowane wynagrodzenie',
                    DK: 'Zwolnione z podatku do 20 000 km rocznie. Powyżej obowiązuje niższa stawka zwolniona z podatku',
                    PL: 'Stawka maksymalna dla samochodów o pojemności silnika powyżej 900 cm³. Mniejsze silniki mają niższą stawkę maksymalną',
                },
                governmentRateIndexedQuarterly: (date: string) => `Indeksowane co kwartał. To jest stawka z dnia ${date}`,
                governmentRatePerSwedishMil: (amount: string) => `Skatteverket publikuje stawkę za szwedzką milę (10 km): ${amount} za milę dla samochodu`,
                tax: 'Podatek',
                reclaimVATOnFuel: 'Odzyskaj VAT od paliwa',
                fuelType: 'Rodzaj paliwa',
                taxOnlyReclaimableOnFuel: 'Podatek można odzyskać tylko od paliwa',
                savingTurnsOnTaxes: 'Zapisanie włącza podatki dla tego miejsca pracy i dodaje standardową stawkę VAT (20%).',
                savingTurnsOffTrackTax: 'Zapisanie spowoduje wyłączenie śledzenia podatku dla wszystkich stawek za przejechany dystans w tym obszarze roboczym.',
                addTaxRateInIntegration: (integrationName: string) => `Dodaj stawkę podatku 20% w ${integrationName}, żeby odzyskać VAT. Połączymy ją automatycznie z tymi stawkami.`,
                savingTurnsOnTaxesOnly: 'Zapisanie włącza podatki dla tego obszaru roboczego.',
                savingAddsUKFuelVATTaxRate: 'Zapisanie doda standardową stawkę VAT (20%).',
            },
        },
        editor: {
            descriptionInputLabel: 'Opis',
            nameInputLabel: 'Nazwa',
            typeInputLabel: 'Typ',
            initialValueInputLabel: 'Wartość początkowa',
            nameInputHelpText: 'To jest nazwa, którą zobaczysz w swoim obszarze roboczym.',
            nameIsRequiredError: 'Musisz nadać swojej przestrzeni roboczej nazwę',
            currencyInputLabel: 'Domyślna waluta',
            currencyInputHelpText: 'Wszystkie wydatki w tym obszarze roboczym zostaną przeliczone na tę walutę.',
            currencyInputDisabledText: (currency: string) => `Domyślnej waluty nie można zmienić, ponieważ to miejsce pracy jest połączone z kontem bankowym w ${currency}.`,
            save: 'Zapisz',
            genericFailureMessage: 'Wystąpił błąd podczas aktualizowania przestrzeni roboczej. Spróbuj ponownie.',
            avatarUploadFailureMessage: 'Wystąpił błąd podczas przesyłania awatara. Spróbuj ponownie.',
            addressContext: 'Adres miejsca pracy jest wymagany, aby włączyć Expensify Travel. Wprowadź adres powiązany z Twoją firmą.',
            policy: 'Polityka wydatków',
            timezoneInputLabel: 'Strefa czasowa',
            timezoneInputHelpText: 'Twoja strefa czasowa jest używana do automatycznego wysyłania raportów',
            timezoneErrorMessage: 'Nie udało się zmienić strefy czasowej. Spróbuj ponownie lub skontaktuj się z pomocą techniczną.',
            directReimbursementCurrencyTitle: 'Waluta niedostępna przy bezpośrednim zwrocie',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `Ta przestrzeń robocza zwraca koszty członkom bezpośrednio przez Expensify, co nie jest dostępne w ${currency}. Aby używać ${currency}, przejdź do Przepływów pracy i wyłącz, a następnie ponownie włącz Płatności, aby płatności były realizowane poza Expensify.`,
            goToWorkflows: 'Przejdź do przepływów pracy',
        },
        officeLocations: {
            title: 'Lokalizacje biur',
            subtitle: 'Dodaj lokalizacje biur, aby przypisywać je członkom do rzeczy takich jak śledzenie dystansu.',
            addOfficeLocation: 'Dodaj lokalizację biura',
            editOfficeLocation: 'Edytuj lokalizację biura',
            locationName: 'Nazwa lokalizacji',
            locationNameHint: 'Wybierz nazwę lokalizacji, jeśli dodajesz wiele biur',
            defaultName: ({officeNumber}: {officeNumber: number}) => `Lokalizacja biura ${officeNumber}`,
            setAsPrimary: 'Ustaw jako główny',
            primary: 'Główny',
            deleteOfficeLocation: 'Usunąć lokalizację biura?',
            deleteOfficeLocationConfirmation: 'Czy na pewno chcesz usunąć tę lokalizację biura? Członkowie zostaną przypisani do głównego biura.',
            existingOfficeLocationError: 'Lokalizacja biura o tej nazwie już istnieje',
            setCompanyAddressAsPrimaryConfirmation: 'Ustawić adres firmy jako główne biuro?',
        },
        bankAccount: {
            continueWithSetup: 'Kontynuuj konfigurację',
            youAreAlmostDone: 'Prawie zakończyłeś konfigurację konta bankowego, które pozwoli Ci wydawać firmowe karty, zwracać wydatki, pobierać faktury i opłacać rachunki.',
            streamlinePayments: 'Usprawnij płatności',
            connectBankAccountNote: 'Uwaga: kont osobistych nie można używać do płatności w przestrzeniach roboczych.',
            oneMoreThing: 'Jeszcze jedna rzecz!',
            allSet: 'Wszystko gotowe!',
            accountDescriptionWithCards: 'To konto bankowe będzie używane do wydawania kart firmowych, zwrotu wydatków, pobierania faktur i opłacania rachunków.',
            letsFinishInChat: 'Dokończmy to na czacie!',
            finishInChat: 'Zakończ na czacie',
            almostDone: 'Prawie gotowe!',
            disconnectBankAccount: 'Odłącz konto bankowe',
            startOver: 'Zacznij od nowa',
            updateDetails: 'Zaktualizuj szczegóły',
            yesDisconnectMyBankAccount: 'Tak, odłącz moje konto bankowe',
            yesStartOver: 'Tak, zacznij od nowa',
            disconnectYourBankAccount: (bankName: string) =>
                `Odłącz swoje konto bankowe <strong>${bankName}</strong>. Wszystkie nierozliczone transakcje dla tego konta nadal zostaną zrealizowane.`,
            clearProgress: 'Rozpoczęcie od nowa usunie dotychczasowy postęp.',
            areYouSure: 'Czy na pewno?',
            workspaceCurrency: 'Waluta przestrzeni roboczej',
            updateCurrencyPrompt: 'Wygląda na to, że Twoje środowisko pracy jest obecnie ustawione na inną walutę niż USD. Kliknij przycisk poniżej, aby teraz zmienić walutę na USD.',
            updateToUSD: 'Zaktualizuj na USD',
            updateWorkspaceCurrency: 'Zaktualizuj walutę przestrzeni roboczej',
            workspaceCurrencyNotSupported: 'Waluta przestrzeni roboczej nie jest obsługiwana',
            notAllowedToAddBankAccount:
                'Twoja przestrzeń robocza ma ustawioną nieobsługiwaną walutę. Skontaktuj się z administratorem przestrzeni roboczej, który ma uprawnienia do jej zmiany.',
            yourWorkspace: `Twoje miejsce pracy jest ustawione na nieobsługiwaną walutę. Zobacz <a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">listę obsługiwanych walut</a>.`,
            chooseAnExisting: 'Wybierz istniejące konto bankowe do opłacania wydatków lub dodaj nowe.',
            changeBankAccount: 'Zmień konto bankowe',
            updateCurrencyForExpensifyCardTitle: 'Zdobądź Kartę Expensify',
            euUkUpdateCurrencyForExpensifyCard: 'Karta Expensify jest dostępna do wydania w USD, GBP i EUR. Zmień walutę tego workspace’a na obsługiwaną albo użyj innego workspace’a.',
        },
        changeOwner: {
            changeOwnerPageTitle: 'Przenieś właściciela',
            addPaymentCardTitle: 'Wprowadź swoją kartę płatniczą, aby przenieść własność',
            addPaymentCardButtonText: 'Zaakceptuj warunki i dodaj kartę płatniczą',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>Przeczytaj i zaakceptuj <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">warunki</a> oraz <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">politykę prywatności</a>, aby dodać swoją kartę.</muted-text-micro>`,
            addPaymentCardPciCompliant: 'Zgodne ze standardem PCI-DSS',
            addPaymentCardBankLevelEncrypt: 'Szyfrowanie na poziomie bankowym',
            addPaymentCardRedundant: 'Redundantna infrastruktura',
            addPaymentCardLearnMore: `<muted-text>Dowiedz się więcej o naszym <a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">zabezpieczeniu</a>.</muted-text>`,
            amountOwedTitle: 'Zaległe saldo',
            amountOwedButtonText: 'OK',
            amountOwedText: 'Na tym koncie pozostało nieuregulowane saldo z poprzedniego miesiąca.\n\nCzy chcesz wyczyścić saldo i przejąć rozliczanie tego obszaru roboczego?',
            ownerOwesAmountTitle: 'Zaległe saldo',
            ownerOwesAmountButtonText: 'Przenieś saldo',
            ownerOwesAmountText: (email: string, amount: string) => `Konto będące właścicielem tego przestrzeni roboczej (${email}) ma zaległe saldo z poprzedniego miesiąca.

Czy chcesz przelać tę kwotę (${amount}), aby przejąć rozliczanie za tę przestrzeń roboczą? Twoja karta płatnicza zostanie obciążona natychmiast.`,
            subscriptionTitle: 'Przejmij roczną subskrypcję',
            subscriptionButtonText: 'Przenieś subskrypcję',
            subscriptionText: (usersCount: number, finalCount: number) =>
                `Przejęcie tego obszaru roboczego połączy jego roczną subskrypcję z Twoją obecną subskrypcją. Zwiększy to rozmiar Twojej subskrypcji o ${usersCount} członków, co da nowy rozmiar subskrypcji ${finalCount}. Czy chcesz kontynuować?`,
            duplicateSubscriptionTitle: 'Alert o zduplikowanej subskrypcji',
            duplicateSubscriptionButtonText: 'Kontynuuj',
            duplicateSubscriptionText: (
                email: string,
                workspaceName: string,
            ) => `Wygląda na to, że próbujesz przejąć rozliczenia za przestrzenie robocze użytkownika ${email}, ale żeby to zrobić, musisz najpierw być administratorem wszystkich jego przestrzeni roboczych.

Kliknij „Kontynuuj”, jeśli chcesz przejąć rozliczenia tylko za przestrzeń roboczą ${workspaceName}.

Jeśli chcesz przejąć rozliczenia za całą ich subskrypcję, poproś ich najpierw o dodanie Cię jako administratora do wszystkich ich przestrzeni roboczych, a dopiero potem przejmij rozliczenia.`,
            hasFailedSettlementsTitle: 'Nie można przenieść własności',
            hasFailedSettlementsButtonText: 'Rozumiem',
            hasFailedSettlementsText: (email: string) =>
                `Nie możesz przejąć rozliczeń, ponieważ ${email} ma zaległe rozliczenie Karty Expensify. Poproś tę osobę o kontakt z concierge@expensify.com w celu rozwiązania problemu. Następnie będziesz mógł przejąć rozliczenia dla tego obszaru roboczego.`,
            failedToClearBalanceTitle: 'Nie udało się wyczyścić salda',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: 'Nie udało się wyczyścić salda. Spróbuj ponownie później.',
            successTitle: 'Juhu! Gotowe.',
            successDescription: 'Jesteś teraz właścicielem tego workspace’u.',
            errorTitle: 'Ups! Nie tak szybko...',
            errorDescription: `<muted-text><centered-text>Wystąpił problem z przeniesieniem własności tego workspace’u. Spróbuj ponownie lub <concierge-link>skontaktuj się z Concierge</concierge-link>, aby uzyskać pomoc.</centered-text></muted-text>`,
            takeOverAllWorkspacesTitle: 'Przejmij przestrzenie robocze',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} jest właścicielem 1 przestrzeni roboczej, w której jesteś administratorem. Czy chcesz ją przejąć?`,
                other: (count: number) => `${ownerName} jest właścicielem ${count} przestrzeni roboczych, w których jesteś administratorem. Chcesz przejąć wszystkie, czy tylko tę jedną?`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: 'Tak, przejmij ją',
                other: (count: number) => `Tak, wszystkie ${count}`,
            }),
            takeOverThisWorkspaceButtonText: 'Nie, tylko tę',
            successAllWorkspacesDescription: () => ({
                one: 'Za kilka minut będziesz właścicielem tej przestrzeni roboczej.',
                other: (count: number) => `Za kilka minut będziesz właścicielem wszystkich ${count} przestrzeni roboczych.`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `Przejęcie wszystkich spowoduje połączenie rocznej subskrypcji właściciela z twoją. Zwiększy to rozmiar twojej subskrypcji o 1 członka, dzięki czemu nowy rozmiar twojej subskrypcji wyniesie ${finalCount}.`,
                other: (count: number) =>
                    `Przejęcie wszystkich spowoduje połączenie rocznej subskrypcji właściciela z twoją. Zwiększy to rozmiar twojej subskrypcji o ${count} członków, dzięki czemu nowy rozmiar twojej subskrypcji wyniesie ${finalCount}.`,
            }),
        },
        exportAgainModal: {
            title: 'Uwaga!',
            description: ({
                reportName,
                connectionName,
                connectionNameFriendly,
            }) => `Następujące raporty zostały już wyeksportowane do ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}. Na pewno chcesz wyeksportować je ponownie?

${reportName}`,
            confirmText: 'Tak, wyeksportuj ponownie',
            cancelText: 'Anuluj',
        },
        exportDifferentCompaniesModal: {
            title: 'Uwaga!',
            description: (connectionName: ConnectionName, connectionNameFriendly?: string) =>
                `Wybrane raporty są połączone z różnymi firmami ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}, więc nie można ich wyeksportować razem. Wybierz raporty połączone z tą samą firmą i spróbuj ponownie.`,
            confirmText: 'Rozumiem',
        },
        exportPartialModal: {
            title: (exportableCount: number, selectedCount: number, integration: ConnectionName, connectionNameFriendly?: string) =>
                `Wyeksportować ${exportableCount}/${selectedCount} raportów do ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]}?`,
            description: (integration: ConnectionName, hasReportsOnOtherIntegrations: boolean, hasIneligibleReports: boolean, connectionNameFriendly?: string) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`Wyeksportowane zostaną tylko raporty połączone z ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]}.`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`Wyeksportowane zostaną tylko raporty kwalifikujące się do eksportu.`);
                }
                return `${reasons.join('\n\n')}\n\nWyeksportowane zostaną następujące raporty:`;
            },
            confirmText: () => ({
                one: `Wyeksportuj 1 raport`,
                other: (count: number) => `Wyeksportuj ${count} raportów`,
            }),
            cancelText: 'Anuluj',
        },
        upgrade: {
            reportFields: {
                title: 'Pola raportu',
                description: `Pola raportu pozwalają określić szczegóły na poziomie nagłówka, inne niż tagi odnoszące się do wydatków w poszczególnych pozycjach. Te szczegóły mogą obejmować konkretne nazwy projektów, informacje o podróżach służbowych, lokalizacje i inne.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Pola raportu są dostępne tylko w planie Control, od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            invoiceFields: {
                title: 'Pola faktury',
                description: `Pola faktury pozwalają dodać dodatkowe szczegóły na poziomie faktury.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Pola faktury są dostępne tylko w planie Control, od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `Korzystaj z automatycznej synchronizacji i ograniczaj ręczne wprowadzanie danych dzięki integracji Expensify + NetSuite. Uzyskaj dogłębny, aktualny w czasie rzeczywistym wgląd w finanse dzięki obsłudze natywnych i niestandardowych segmentów, w tym mapowaniu projektów i klientów.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nasza integracja z NetSuite jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `Korzystaj z automatycznej synchronizacji i ogranicz ręczne wprowadzanie danych dzięki integracji Expensify + Sage Intacct. Zyskaj szczegółowy, aktualny w czasie rzeczywistym wgląd finansowy z użyciem zdefiniowanych przez użytkownika wymiarów, a także kategoryzowanie wydatków według działu, klasy, lokalizacji, klienta i projektu (zadania).`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integracja z Sage Intacct jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `Korzystaj z automatycznej synchronizacji i ogranicz ręczne wprowadzanie danych dzięki integracji Expensify + QuickBooks Desktop. Zyskaj maksymalną wydajność dzięki dwukierunkowemu połączeniu w czasie rzeczywistym oraz kategoryzacji wydatków według klasy, pozycji, klienta i projektu.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nasza integracja z QuickBooks Desktop jest dostępna wyłącznie w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `Połącz Intuit Enterprise Suite z Expensify, aby automatycznie synchronizować dane księgowe i ograniczyć ręczne wpisywanie danych.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Integracja Intuit Enterprise Suite jest dostępna tylko w planie Control, od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka miesięcznie.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `Korzystaj z automatycznej synchronizacji i ogranicz ręczne wprowadzanie danych dzięki integracji Expensify + Certinia. Dopasuj wymiary kategoryzacji wydatków i synchronizację podatków do konfiguracji Certinia, aby uzyskać lepszą widoczność finansową.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integracja z Certinia jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `Korzystaj z automatycznej synchronizacji i ogranicz ręczne wprowadzanie danych dzięki integracji Expensify + Rillet. Dopasuj wymiary kategoryzacji wydatków i synchronizację podatków do konfiguracji Rillet, aby uzyskać lepszą widoczność finansową.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integracja z Rillet jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `Korzystaj z automatycznej synchronizacji i ogranicz ręczne wprowadzanie danych dzięki integracji Expensify + DualEntry. Dopasuj wymiary kategoryzacji wydatków i synchronizację podatków do konfiguracji DualEntry, aby uzyskać lepszą widoczność finansową.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integracja z DualEntry jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `Korzystaj z automatycznej synchronizacji i ogranicz ręczne wprowadzanie danych dzięki integracji Expensify + Campfire. Dopasuj wymiary kategoryzacji wydatków i synchronizację podatków do konfiguracji Campfire, aby uzyskać lepszą widoczność finansową.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integracja z Campfire jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `Korzystaj z automatycznej synchronizacji i ogranicz ręczne wprowadzanie danych dzięki integracji Expensify + Digits. Dopasuj wymiary kategoryzacji wydatków do konfiguracji Digits, aby uzyskać lepszą widoczność finansową.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integracja z Digits jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `Korzystaj z automatycznej synchronizacji i ogranicz ręczne wprowadzanie danych dzięki integracji Expensify + Dynamics 365 Business Central. Dopasuj wymiary kategoryzacji wydatków i synchronizację podatków do konfiguracji Dynamics 365 Business Central, aby uzyskać lepszą widoczność finansową.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integracja z Dynamics 365 Business Central jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: 'Zaawansowane zatwierdzanie',
                description: `Jeśli chcesz dodać więcej poziomów akceptacji – albo po prostu upewnić się, że największe wydatki zostaną przejrzane przez kolejną osobę – mamy na to rozwiązanie. Zaawansowane zatwierdzanie pomaga wdrożyć odpowiednie mechanizmy kontrolne na każdym poziomie, aby utrzymać wydatki zespołu pod kontrolą.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Zaawansowane zatwierdzanie jest dostępne tylko w planie Control, który zaczyna się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            categories: {
                title: 'Kategorie',
                description: 'Kategorie pozwalają śledzić i porządkować wydatki. Skorzystaj z naszych domyślnych kategorii lub dodaj własne.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Kategorie są dostępne w planie Collect, od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            glCodes: {
                title: 'Kody księgi głównej',
                description: `Dodaj kody GL do swoich kategorii i tagów, aby łatwo eksportować wydatki do systemów księgowych i kadrowo‑płacowych.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Kody GL są dostępne tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: 'Konta księgi głównej i kody płacowe',
                description: `Dodaj kody GL i płacowe do swoich kategorii, aby łatwo eksportować wydatki do systemów księgowych i kadrowo-płacowych.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Kody GL i płacowe są dostępne tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            taxCodes: {
                title: 'Kody podatkowe',
                description: `Dodaj kody podatkowe do swoich podatków, aby łatwo eksportować wydatki do systemów księgowych i kadrowo‑płacowych.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Kody podatkowe są dostępne tylko w planie Control, rozpoczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            companyCards: {
                title: 'Nielimitowana liczba kart firmowych',
                description: `Potrzebujesz dodać więcej źródeł kart? Odblokuj nielimitowane firmowe karty, aby synchronizować transakcje od wszystkich głównych wydawców kart.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Ta funkcja jest dostępna tylko w planie Control, od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            rules: {
                title: 'Zasady',
                description: `Reguły działają w tle i utrzymują Twoje wydatki pod kontrolą, żebyś nie musiał(-a) przejmować się drobiazgami.

Wymagaj szczegółów wydatków, takich jak paragony i opisy, ustawiaj limity i wartości domyślne oraz automatyzuj akceptacje i płatności – wszystko w jednym miejscu.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Reguły są dostępne tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nieograniczony dostęp do zasad jest dostępny tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `na osobę miesięcznie.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            perDiem: {
                title: 'Dieta',
                description:
                    'Ryczałt dzienny to świetny sposób, aby koszty podróży służbowych pracowników były zgodne z zasadami i przewidywalne. Korzystaj z funkcji takich jak własne stawki, domyślne kategorie oraz bardziej szczegółowe dane, na przykład miejsca docelowe i podstawkowania.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Diety są dostępne tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            travel: {
                title: 'Podróże',
                description:
                    'Expensify Travel to nowa platforma korporacyjna do rezerwacji i zarządzania podróżami służbowymi, która umożliwia członkom rezerwację noclegów, lotów, transportu i nie tylko.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Podróże są dostępne w planie Collect, od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            reports: {
                title: 'Raporty',
                description: 'Raporty pozwalają grupować wydatki, aby ułatwić ich śledzenie i organizację.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Raporty są dostępne w planie Collect, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            multiLevelTags: {
                title: 'Wielopoziomowe tagi',
                description:
                    'Wielopoziomowe tagi pomagają śledzić wydatki z większą dokładnością. Przypisz wiele tagów do każdej pozycji – takich jak dział, klient lub centrum kosztów – aby uchwycić pełny kontekst każdego wydatku. Umożliwia to bardziej szczegółowe raportowanie, obiegi zatwierdzania i eksporty do systemów księgowych.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Wielopoziomowe tagi są dostępne tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            distanceRates: {
                title: 'Stawki za dystans',
                description: 'Twórz i zarządzaj własnymi stawkami, śledź przejechany dystans w milach lub kilometrach i ustawiaj domyślne kategorie dla wydatków za przejazdy.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Stawki za przejazdy są dostępne w planie Collect, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: 'Wiele poziomów zatwierdzania',
                description:
                    'Wiele poziomów akceptacji to narzędzie do obsługi workflow dla firm, które wymagają, aby więcej niż jedna osoba zatwierdziła raport, zanim zostanie on rozliczony.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Wiele poziomów zatwierdzania jest dostępnych tylko w planie Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`}</muted-text>`,
            },
            pricing: {
                perActiveMember: 'na aktywnego członka miesięcznie.',
                perMember: 'za użytkownika miesięcznie.',
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">Dowiedz się więcej</a> o naszych planach i cenach.</muted-text>`,
            upgradeToUnlock: 'Odblokuj tę funkcję',
            completed: {
                headline: `Zaktualizowano Twoją przestrzeń roboczą!`,
                successMessage: (policyName: string, planName: string, subscriptionLink: string) =>
                    `<centered-text>Udało Ci się uaktualnić ${policyName} do planu ${planName}! <a href="${subscriptionLink}">Wyświetl swoją subskrypcję</a>, aby uzyskać więcej szczegółów.</centered-text>`,
                categorizeMessage: `Pomyślnie uaktualniono do planu Collect. Teraz możesz kategoryzować swoje wydatki!`,
                travelMessage: `Pomyślnie uaktualniono do planu Collect. Teraz możesz zacząć rezerwować i zarządzać podróżami!`,
                distanceRateMessage: `Pomyślnie zmieniono plan na Collect. Teraz możesz zmienić stawkę za przejazd!`,
                gotIt: 'Jasne, dzięki',
                createdWorkspace: `Utworzono przestrzeń roboczą!`,
            },
            commonFeatures: {
                title: 'Ulepsz do planu Control',
                collect: {
                    title: 'Ulepsz do planu Collect',
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Plan Collect zaczyna się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`} <a href="${learnMoreMethodsRoute}">Dowiedz się więcej</a> o naszych planach i cenach.</muted-text>`,
                    note: 'Odblokuj kluczowe funkcje dla swojej firmy, w tym:',
                },
                note: 'Odblokuj nasze najpotężniejsze funkcje, w tym:',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Plan Control zaczyna się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka miesięcznie.`} <a href="${learnMoreMethodsRoute}">Dowiedz się więcej</a> o naszych planach i cenach.</muted-text>`,
                    benefit1: 'Zaawansowane połączenia księgowe (NetSuite, Sage Intacct i inne)',
                    benefit2: 'Inteligentne reguły wydatków',
                    benefit3: 'Wielopoziomowe przepływy zatwierdzania',
                    benefit4: 'Zaawansowane mechanizmy zabezpieczeń',
                    toUpgrade: 'Aby uaktualnić, kliknij',
                    selectWorkspace: 'wybierz przestrzeń roboczą i zmień typ planu na',
                },
                upgradeWorkspaceWarning: `Nie można uaktualnić przestrzeni roboczej`,
                createWorkspaceWarning: `Nie można utworzyć przestrzeni roboczej`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt:
                    'Twoja firma ograniczyła możliwość tworzenia przestrzeni roboczych. Skontaktuj się z administratorem, aby uzyskać pomoc.',
            },
            hr: {
                title: 'Integracje HR',
                description:
                    'Połącz się ze swoim dostawcą HR, aby automatycznie synchronizować pracowników i zarządzać ścieżkami akceptacji. Utrzymuj listę członków zespołu i strukturę raportowania na bieżąco, bez ręcznej pracy.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integracje HR są dostępne tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za osobę miesięcznie.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            approvalSubmit: {
                title: 'Zatwierdzenia',
                description: 'Skonfiguruj centralnie, do kogo wszyscy członkowie składają raporty, włączając zatwierdzanie.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Zatwierdzanie jest dostępne w planach Collect i Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka za miesiąc.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: 'Zatwierdzaj raporty',
                description:
                    'Przeglądaj, zatwierdzaj i kontroluj wydatki w jednym miejscu. Procesy akceptacji pomagają kontrolować koszty, egzekwować zasady firmowe i szybciej zwracać pracownikom wydatki.',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>Przepływy zatwierdzania są dostępne tylko w planie Collect, zaczynającym się od <strong>${formattedPrice}</strong> za aktywnego członka miesięcznie.</muted-text>`,
            },
            companyCardSubmit: {
                title: 'Firmowe karty',
                description: `Dodaj swoją firmową kartę do Expensify, aby uzyskać automatyczny import, automatyczną kategoryzację, obsługę konfigurowalnych reguł i zintegrowane uzgadnianie.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Importowanie kart firmowych jest dostępne w planach Collect i Control, zaczynających się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka za miesiąc.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Podróże Expensify',
                description: 'Rezerwuj na całym świecie tańsze loty, hotele, samochody i pociągi bezpośrednio w Expensify, z raportami duty of care i zintegrowanym zarządzaniem wydatkami.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Expensify Travel jest dostępny w planach Collect i Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka za miesiąc.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            roles: {
                title: 'Role',
                description: 'Przypisz różne role różnym członkom, aby w razie potrzeby zwiększyć lub zmniejszyć poziom widoczności i kontroli.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Role są dostępne w planach Collect i Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka za miesiąc.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            payments: {
                title: 'Płatności',
                description: 'Zwracaj pracownikom wydatki bezpośrednio z firmowego konta bankowego.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Płatności są dostępne w planach Collect i Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka za miesiąc.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            accounting: {
                title: 'Księgowość',
                description:
                    'Synchronizuj kategorie, tagi, stawki podatkowe i więcej z Twojego systemu księgowego do Expensify, a także eksportuj raporty wydatków i transakcje kartą – bez przepisywania (i bez literówek)!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Księgowość jest dostępna w planach Collect i Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka za miesiąc.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Karta Expensify',
                description:
                    'Wydawaj firmowe karty (w tym karty wirtualne) bezpośrednio z własnego konta bankowego, aby zyskać kontrolę nad wydatkami w czasie rzeczywistym dzięki nierozerwalnemu połączeniu i nawet do 2% zwrotu gotówki!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Karta Expensify jest dostępna w planach Collect i Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka za miesiąc.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
                upgradeButton: 'Ulepsz i włącz',
            },
            invoicing: {
                title: 'Fakturowanie',
                description:
                    'Twórz, wysyłaj i śledź profesjonalne faktury — wszystko w Expensify. Otrzymuj płatności szybciej dzięki zintegrowanym płatnościom i wglądowi w czasie rzeczywistym.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Fakturowanie jest dostępne w planach Collect i Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka za miesiąc.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            controlPolicyRoles: {
                title: 'Role zasad kontroli',
                description: 'Przyznaj członkom określony dostęp, przypisując role takie jak Audytor lub Administrator karty.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Specjalistyczne role w przestrzeni roboczej są dostępne tylko w planie Control, od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka miesięcznie.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            unlockFeatures: 'Odblokuj te funkcje!',
            publicReceiptVisibility: {
                title: 'Publiczna widoczność paragonu',
                description: 'Jeśli chcesz udostępniać linki do swoich paragonów każdemu, na przykład klientowi lub zewnętrznemu księgowemu, ta funkcja jest dla ciebie.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Publiczna widoczność rachunków jest dostępna tylko w planie Control, zaczynającym się od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za członka miesięcznie.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: 'Automatycznie aktualizuj stawki rządowe',
                description:
                    'Jeśli chcesz, żeby Expensify automatycznie aktualizował twoje stawki za przejazdy za każdym razem, gdy twój rząd opublikuje nowe wytyczne, ta funkcja jest dla ciebie.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Automatyczna aktualizacja stawek rządowych jest dostępna tylko w planie Control, od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `na aktywnego członka za miesiąc.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: 'Wiele poziomów zatwierdzania',
                description: 'Wiele poziomów akceptacji to narzędzie workflow dla firm, które wymagają, aby więcej niż jedna osoba zatwierdziła raport, zanim zostanie on rozliczony.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Wiele poziomów zatwierdzania jest dostępnych tylko w planie Control, zaczynając od <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `za użytkownika miesięcznie.` : `za aktywnego członka miesięcznie.`}</muted-text>`,
            },
        },
        downgrade: {
            commonFeatures: {
                title: 'Zmień plan na Collect',
                note: 'Stracisz dostęp do następujących funkcji',
                benefits: {
                    confirm: 'Musisz zmienić „Typ planu” każdego obszaru roboczego na „Collect”, aby uzyskać stawkę Collect.',
                    benefit1: 'NetSuite, Sage Intacct, QuickBooks Desktop, Oracle, Microsoft Dynamics, Certinia',
                    benefit2: 'Gusto, TriNet, Workday',
                    benefit3: 'SSO/SAML',
                    benefit4: 'Inteligentne reguły wydatków, diety, wielopoziomowe zatwierdzanie, raportowanie niestandardowe i budżetowanie',
                    headsUp: 'Uwaga!',
                    multiWorkspaceNote:
                        'Przed pierwszą miesięczną płatnością musisz obniżyć pakiet wszystkich swoich przestrzeni roboczych, aby rozpocząć subskrypcję w taryfie Collect. Kliknij',
                    selectStep: '> wybierz każdą przestrzeń roboczą > zmień typ planu na',
                    benefit1Label: 'Integracje ERP',
                    benefit2Label: 'Integracje HR',
                    benefit3Label: 'Bezpieczeństwo',
                    benefit4Label: 'Zaawansowane',
                    important: 'WAŻNE:',
                },
                noteAndMore: 'i więcej:',
            },
            completed: {
                headline: 'Twoje środowisko pracy zostało zdegradowane',
                description: 'Masz inne przestrzenie robocze w planie Control. Aby być rozliczanym według stawki Collect, musisz obniżyć plan wszystkich przestrzeni roboczych.',
                gotIt: 'Jasne, dzięki',
            },
        },
        payAndDowngrade: {
            title: 'Zapłać i zdegraduj',
            payAndCloseAccount: 'Zapłać i zamknij konto',
            headline: 'Twoja ostatnia płatność',
            description1: (formattedAmount: string) => `Twój końcowy rachunek za tę subskrypcję wyniesie <strong>${formattedAmount}</strong>`,
            description2: (date: string) => `Zobacz swoje podsumowanie poniżej dla ${date}:`,
            subscription:
                'Uwaga! Ta akcja zakończy Twoją subskrypcję Expensify, usunie ten obszar roboczy i usunie wszystkich jego członków. Jeśli chcesz zachować ten obszar roboczy i usunąć tylko siebie, poproś innego administratora, aby najpierw przejął rozliczenia.',
            genericFailureMessage: 'Wystąpił błąd podczas opłacania Twojego rachunku. Spróbuj ponownie.',
        },
        restrictedAction: {
            restricted: 'Ograniczone',
            actionsAreCurrentlyRestricted: (workspaceName: string) => `Działania w przestrzeni roboczej ${workspaceName} są obecnie ograniczone`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName: string) =>
                `Właściciel przestrzeni roboczej, ${workspaceOwnerName}, musi dodać lub zaktualizować zapisaną kartę płatniczą, aby odblokować nową aktywność w przestrzeni roboczej.`,
            youWillNeedToAddOrUpdatePaymentCard: 'Aby odblokować nowe działania w przestrzeni roboczej, musisz dodać lub zaktualizować zapisaną kartę płatniczą.',
            addPaymentCardToUnlock: 'Dodaj kartę płatniczą, aby odblokować!',
            addPaymentCardToContinueUsingWorkspace: 'Dodaj kartę płatniczą, aby dalej korzystać z tego workspace’u',
            pleaseReachOutToYourWorkspaceAdmin: 'W razie pytań skontaktuj się z administratorem swojego obszaru roboczego.',
            chatWithYourAdmin: 'Czat z administratorem',
            chatInAdmins: 'Czat na kanale #admins',
            addPaymentCard: 'Dodaj kartę płatniczą',
            goToSubscription: 'Przejdź do subskrypcji',
        },
        rules: {
            individualExpenseRules: {
                title: 'Wydatki',
                subtitle: (categoriesPageLink: string, tagsPageLink: string) =>
                    `<muted-text>Ustaw kontrolę wydatków i domyślne wartości dla pojedynczych wydatków. Możesz też tworzyć reguły dla <a href="${categoriesPageLink}">kategorii</a> i <a href="${tagsPageLink}">tagów</a>.</muted-text>`,
                receiptRequiredAmount: 'Wymagana kwota paragonu',
                receiptRequiredAmountDescription: 'Wymagaj paragonów, gdy wydatek przekracza tę kwotę, chyba że zastąpi to reguła kategorii.',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `Kwota nie może być większa niż wymagana kwota z wyszczególnionego paragonu (${amount})`,
                itemizedReceiptRequiredAmount: 'Wymagana kwota z wyszczególnionego paragonu',
                itemizedReceiptRequiredAmountDescription: 'Wymagaj zindywidualizowanych paragonów, gdy wydatki przekraczają tę kwotę, chyba że zastąpi to reguła kategorii.',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `Kwota nie może być niższa niż kwota wymagana dla zwykłych paragonów (${amount})`,
                maxExpenseAmount: 'Maksymalna kwota wydatku',
                maxExpenseAmountDescription: 'Oznacz wydatki przekraczające tę kwotę, chyba że zastąpi to reguła kategorii.',
                maxAge: 'Maksymalny wiek',
                maxExpenseAge: 'Maksymalny wiek wydatku',
                maxExpenseAgeDescription: 'Oznaczaj wydatki starsze niż określona liczba dni.',
                maxExpenseAgeDays: () => ({
                    one: '1 dzień',
                    other: (count: number) => `${count} dni`,
                }),
                cashExpenseDefault: 'Domyślny wydatek gotówkowy',
                cashExpenseDefaultDescription:
                    'Wybierz, w jaki sposób mają być tworzone wydatki gotówkowe. Wydatek jest uznawany za wydatek gotówkowy, jeśli nie jest zaimportowaną transakcją z firmowej karty. Obejmuje to ręcznie utworzone wydatki, paragony, diety, wydatki za przejechany dystans oraz wydatki za czas.',
                reimbursableDefault: 'Podlegające zwrotowi',
                reimbursableDefaultDescription: 'Wydatki są najczęściej zwracane pracownikom',
                nonReimbursableDefault: 'Nierefundowane',
                nonReimbursableDefaultDescription: 'Koszty są sporadycznie zwracane pracownikom',
                alwaysReimbursable: 'Zawsze podlegające zwrotowi',
                alwaysReimbursableDescription: 'Wydatki są zawsze zwracane pracownikom',
                alwaysNonReimbursable: 'Zawsze niepodlegające zwrotowi',
                alwaysNonReimbursableDescription: 'Wydatki nigdy nie są zwracane pracownikom',
                billableDefaultDescription: 'Wybierz, czy wydatki gotówkowe i kartą kredytową mają być domyślnie fakturowalne.',
                billable: 'Fakturowalne',
                billableDescription: 'Wydatki są najczęściej refakturowane klientom',
                nonBillable: 'Nierozliczalne',
                nonBillableDescription: 'Wydatki są okazjonalnie refakturowane klientom',
                eReceipts: 'eParagony',
                eReceiptsHint: `eParagony są automatycznie tworzone [dla większości transakcji kartą kredytową w USD](${CONST.DEEP_DIVE_ERECEIPTS}).`,
                attendeeTracking: 'Śledzenie uczestników',
                attendeeTrackingHint: 'Śledź koszt na osobę dla każdego wydatku.',
                prohibitedDefaultDescription: 'Oznacz paragony z tymi pozycjami do ręcznej weryfikacji.',
                prohibitedExpenses: 'Wydatki niedozwolone',
                alcohol: 'Alkohol',
                hotelIncidentals: 'Dodatkowe opłaty hotelowe',
                gambling: 'Hazard',
                tobacco: 'Tytoń',
                adultEntertainment: 'Rozrywka dla dorosłych',
                giftCard: 'Zakup kart podarunkowych',
                handwrittenReceipt: 'Odręczne paragony',
                requireCompanyCard: 'Wymagaj kart służbowych dla wszystkich zakupów',
                requireCompanyCardDescription: 'Oznacz wszystkie wydatki gotówkowe, w tym koszty za przejechane kilometry i ryczałty dzienne.',
                requireCompanyCardDisabledTooltip: 'Włącz karty firmowe (w sekcji Więcej funkcji), aby odblokować.',
                publicReceiptVisibility: 'Publiczna widoczność paragonu',
                publicReceiptVisibilityHintEnabled: 'Paragony są widoczne dla każdej osoby mającej link URL. Dostęp do raportu zawierającego paragon nie jest wymagany.',
                publicReceiptVisibilityHintDisabled: 'Paragony są widoczne tylko dla członków Expensify, którzy mają dostęp do raportu zawierającego paragon.',
                enableTagsToUnlockTitle: 'Włączyć tagi?',
                enableTagsToUnlockPrompt: 'Włącz Tagi (w sekcji Więcej funkcji), aby odblokować.',
                enableCategoriesToUnlockTitle: 'Włączyć kategorie?',
                enableCategoriesToUnlockPrompt: 'Włącz Kategorie (w sekcji Więcej funkcji), aby odblokować.',
                enableCategoriesAndRequirePrompt: 'Na pewno chcesz włączyć kategorie i wymagać ich dla wszystkich wydatków?',
                enableTagsPrompt: 'Na pewno chcesz włączyć tagi? Będziesz mógł wymagać ich dla wszystkich wydatków, gdy będziesz mieć co najmniej jeden tag.',
                noTagsToRequirePrompt: 'Nie masz żadnych tagów. Utwórz tag.',
                noCategoriesToRequirePrompt: 'Nie masz żadnych kategorii. Utwórz kategorię.',
            },
            expenseReportRules: {
                title: 'Zaawansowane',
                subtitle: 'Zautomatyzuj zgodność raportów wydatków, ich zatwierdzanie i płatności.',
                preventSelfApprovalsTitle: 'Zabroń samoakceptacji',
                preventSelfApprovalsSubtitle: 'Uniemożliwij członkom przestrzeni roboczej zatwierdzanie własnych raportów wydatków.',
                autoApproveCompliantReportsTitle: 'Automatycznie zatwierdzaj zgodne raporty',
                autoApproveCompliantReportsSubtitle: 'Skonfiguruj, które raporty wydatków kwalifikują się do automatycznego zatwierdzania.',
                autoApproveReportsUnderTitle: 'Automatycznie zatwierdzaj raporty, gdy wszystkie wydatki są poniżej',
                autoApproveReportsUnderDescription: 'W pełni zgodne raporty wydatków, w których wszystkie wydatki są poniżej tej kwoty, zostaną zatwierdzone automatycznie.',
                randomReportAuditTitle: 'Losowa kontrola raportów',
                randomReportAuditDescription: 'Wymagaj ręcznego zatwierdzania niektórych raportów, nawet jeśli kwalifikują się do automatycznego zatwierdzenia.',
                autoPayApprovedReportsTitle: 'Automatycznie opłacaj zatwierdzone raporty',
                autoPayApprovedReportsSubtitle: 'Skonfiguruj, które raporty wydatków kwalifikują się do automatycznej płatności.',
                autoPayApprovedReportsLockedSubtitle: 'Przejdź do „Więcej funkcji” i włącz Workflows, a następnie dodaj płatności, aby odblokować tę funkcję.',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink: string) =>
                    `Automatyczna płatność jest dostępna tylko w planie Control. [Uaktualnij](${upgradeLink}), aby odblokować tę funkcję.`,
                autoPayReportsUnderTitle: 'Automatycznie opłacaj raporty poniżej',
                autoPayReportsUnderDescription: 'W pełni zgodne raporty wydatków poniżej tej kwoty zostaną opłacone automatycznie.',
                autoPayCrossBorderFeesDisclosure:
                    'Płatności zagraniczne korzystają ze średniego kursu rynkowego z chwili płatności. Do wszystkich płatności zagranicznych naliczana jest zmienna opłata w wysokości 1%, z wyjątkiem następujących walut: CRC (1,32%), KES (1,01%), MAD (1,60%), NPR (1,05%), UGX (1,47%), UYU (1,12%).\n\nDokładnych kursów i opłat nie można sprawdzić przed płatnością, gdy raport jest opłacany automatycznie. Pełne, szczegółowe zestawienie (w tym dokładny kurs wymiany, opłaty i kwota końcowa) jest dostępne w raporcie zaraz po płatności.',
                unlockFeatureEnableWorkflowsSubtitle: (featureName: string) => `Dodaj ${featureName}, aby odblokować tę funkcję.`,
                enableFeatureSubtitle: (featureName: string, moreFeaturesLink?: string) =>
                    `Przejdź do [więcej funkcji](${moreFeaturesLink}) i włącz ${featureName}, aby odblokować tę funkcję.`,
                preventPayoutNonReimbursableReportsTitle: 'Zapobiegaj oznaczaniu nierozliczanych raportów jako opłaconych',
                preventPayoutNonReimbursableReportsSubtitle: 'Nie pozwalaj administratorom oznaczać nierozliczanych raportów jako opłacone.',
                preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle: (paymentsLink: string) =>
                    `Aby korzystać z tej funkcji, włącz [płatności](${paymentsLink}). Gdy płatności są wyłączone, nie możesz oznaczać raportów jako opłacone.`,
            },
            agentsPromoBanner: {title: 'Nie widzisz potrzebnej reguły? Dodaj agenta', subtitle: 'Dodaj złożone reguły i ogranicz ręczne akceptacje dzięki własnym agentom.', cta: 'Wypróbuj'},
            quickbooksOnlineRulesImport: {
                title: 'Zaimportuj reguły z QuickBooks Online',
                instructionsTitle: 'Wyeksportuj swoje reguły z QuickBooks Online',
                instructionsSteps:
                    '<ol><li>W QuickBooks Online przejdź do Księgowość > Reguły.</li><li>Wybierz strzałkę obok Nowa reguła, a następnie wybierz Eksportuj reguły.</li><li>Zapisz plik, a potem prześlij go tutaj.</li></ol>',
                bankAccountNote: 'Reguła QuickBooks Online dla jednego konta bankowego ma zastosowanie do każdego wydatku w tym obszarze roboczym.',
                invalidFile: 'Ten plik nie jest eksportem reguł z QuickBooks Online. Wyeksportuj swoje reguły z QuickBooks Online, a potem prześlij ten plik.',
                rulesFound: ({count}: {count: number}) => ({
                    one: 'Znaleźliśmy 1 regułę w twoim pliku.',
                    few: `Znaleźliśmy ${count} reguły w twoim pliku.`,
                    many: `Znaleźliśmy ${count} reguł w twoim pliku.`,
                    other: `Znaleźliśmy ${count} reguły w twoim pliku.`,
                }),
                rulesToImport: ({count}: {count: number}) => ({
                    one: 'Zostanie zaimportowana 1 reguła',
                    few: `Zostaną zaimportowane ${count} reguły`,
                    many: `Zostanie zaimportowanych ${count} reguł`,
                    other: `Zostanie zaimportowane ${count} reguły`,
                }),
                rulesWillOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 reguła zastąpi istniejącą regułę powyżej',
                    few: `${count} reguły zastąpią istniejące reguły powyżej`,
                    many: `${count} reguł zastąpi istniejące reguły powyżej`,
                    other: `${count} reguły zastąpi istniejące reguły powyżej`,
                }),
                rulesNotImportable: ({count}: {count: number}) => ({
                    one: 'Nie można zaimportować 1 reguły',
                    other: `Nie można zaimportować ${count} reguł`,
                }),
                rulesAlreadyInWorkspace: ({count}: {count: number}) => ({
                    one: '1 reguła już istnieje',
                    few: `${count} reguły już istnieją`,
                    many: `${count} reguł już istnieje`,
                    other: `${count} reguły już istnieje`,
                }),
                fieldMappingTitle: 'Mapowanie pól',
                payee: 'Odbiorca płatności',
                memo: 'Notatka',
                class: 'Klasa',
                customer: 'Klient',
                location: 'Lokalizacja',
                tagListTag: ({tagListName}: {tagListName: string}) => `Tag ${tagListName}`,
                rulesImported: ({count}: {count: number}) => ({
                    one: 'Zaimportowano 1 regułę.',
                    few: `Zaimportowano ${count} reguły.`,
                    many: `Zaimportowano ${count} reguł.`,
                    other: `Zaimportowano ${count} reguły.`,
                }),
                rulesSkipped: ({count}: {count: number}) => ({
                    one: 'Pominięto 1 regułę. Reguły Expensify nie obsługują jej warunków ani akcji.',
                    few: `Pominięto ${count} reguły. Reguły Expensify nie obsługują ich warunków ani akcji.`,
                    many: `Pominięto ${count} reguł. Reguły Expensify nie obsługują ich warunków ani akcji.`,
                    other: `Pominięto ${count} reguły. Reguły Expensify nie obsługują ich warunków ani akcji.`,
                }),
                rulesSkippedForReportFields: ({count}: {count: number}) => ({
                    one: 'Pominięto 1 regułę. Ustawia ona tylko wartości, które są polami raportu w tym obszarze roboczym.',
                    few: `Pominięto ${count} reguły. Ustawiają one tylko wartości, które są polami raportu w tym obszarze roboczym.`,
                    many: `Pominięto ${count} reguł. Ustawiają one tylko wartości, które są polami raportu w tym obszarze roboczym.`,
                    other: `Pominięto ${count} reguły. Ustawiają one tylko wartości, które są polami raportu w tym obszarze roboczym.`,
                }),
                rulesImportedWithoutSomeSettings: ({count}: {count: number}) => ({
                    one: 'Zaimportowano 1 regułę bez niektórych ustawień.',
                    few: `Zaimportowano ${count} reguły bez niektórych ustawień.`,
                    many: `Zaimportowano ${count} reguł bez niektórych ustawień.`,
                    other: `Zaimportowano ${count} reguły bez niektórych ustawień.`,
                }),
                rulesOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 reguła zastępuje istniejącą regułę, która jest powyżej w QuickBooks Online. Aby zachować ich kolejność, usuń zaimportowane reguły i zaimportuj ponownie.',
                    few: `${count} reguły zastępują istniejące reguły, które są powyżej w QuickBooks Online. Aby zachować ich kolejność, usuń zaimportowane reguły i zaimportuj ponownie.`,
                    many: `${count} reguł zastępuje istniejące reguły, które są powyżej w QuickBooks Online. Aby zachować ich kolejność, usuń zaimportowane reguły i zaimportuj ponownie.`,
                    other: `${count} reguły zastępuje istniejące reguły, które są powyżej w QuickBooks Online. Aby zachować ich kolejność, usuń zaimportowane reguły i zaimportuj ponownie.`,
                }),
                rulesAlreadyExist: ({count}: {count: number}) => ({
                    one: '1 reguła już istnieje.',
                    few: `${count} reguły już istnieją.`,
                    many: `${count} reguł już istnieje.`,
                    other: `${count} reguły już istnieje.`,
                }),
                classNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Klasa nie jest ustawiona w 1 regule. Klasy są polami raportu w tym obszarze roboczym.',
                    other: `Klasa nie jest ustawiona w ${count} regułach. Klasy są polami raportu w tym obszarze roboczym.`,
                }),
                customerNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Klient nie jest ustawiony w 1 regule. Klienci są polami raportu w tym obszarze roboczym.',
                    other: `Klient nie jest ustawiony w ${count} regułach. Klienci są polami raportu w tym obszarze roboczym.`,
                }),
                locationNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Lokalizacja nie jest ustawiona w 1 regule. Lokalizacje są polami raportu w tym obszarze roboczym.',
                    other: `Lokalizacja nie jest ustawiona w ${count} regułach. Lokalizacje są polami raportu w tym obszarze roboczym.`,
                }),
            },
            merchantRules: {
                title: 'Sprzedawca',
                subtitle: 'Skonfiguruj reguły dla sprzedawców, aby wydatki trafiały z prawidłowym kodowaniem i wymagały mniej poprawek.',
                addRule: 'Dodaj regułę dla sprzedawcy',
                addRuleTitle: 'Dodaj regułę',
                editRuleTitle: 'Edytuj regułę',
                importRulesTitle: 'Importuj reguły sprzedawcy',
                importRulesSupportingText:
                    'Zmapuj każdą kolumnę w arkuszu kalkulacyjnym do pola reguły sprzedawcy. Jeśli wszystko wygląda dobrze, kliknij poniżej, aby zaimportować swoje reguły.',
                importColumnMerchantIs: 'Sprzedawca to',
                importColumnMerchantContains: 'Sprzedawca zawiera',
                importColumnUpdatedMerchant: 'Zaktualizowany sprzedawca',
                importColumnUpdatedCategory: 'Zaktualizowana kategoria',
                importColumnUpdatedTag: 'Zaktualizowany tag',
                importColumnUpdatedDescription: 'Zaktualizowany opis',
                importColumnUpdatedVendor: 'Zaktualizowano kontrahenta',
                expensesWith: 'Dla wydatków z:',
                expensesExactlyMatching: 'Dla wydatków dokładnie pasujących do:',
                applyUpdates: 'Zastosuj te aktualizacje:',
                saveRule: 'Zapisz regułę',
                previewMatches: 'Podgląd dopasowań',
                previewMatchesDescription: 'Zobacz, jak ta reguła stosuje się do Twoich wydatków',
                preview: 'Podgląd',
                confirmError: 'Wprowadź sprzedawcę i zastosuj co najmniej jedną zmianę',
                confirmErrorMerchant: 'Wprowadź sprzedawcę',
                confirmErrorUpdate: 'Zastosuj co najmniej jedną aktualizację',
                previewMatchesEmptyStateTitle: 'Brak danych do wyświetlenia',
                previewMatchesEmptyStateSubtitle: 'Żadne niewysłane wydatki nie pasują do tej reguły.',
                deleteRule: 'Usuń regułę',
                deleteRuleConfirmation: 'Czy na pewno chcesz usunąć tę regułę?',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `Jeśli sprzedawca ${isExactMatch ? 'dokładnie pasuje' : 'zawiera'} „${merchantName}”`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `Zmień nazwę sprzedawcy na „${merchantName}”`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `Zaktualizuj ${fieldName} na „${fieldValue}”`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `Oznacz jako „${reimbursable ? 'podlegające zwrotowi' : 'bez zwrotu kosztów'}”`,
                ruleSummarySubtitleBillable: (billable: boolean) => `Oznacz jako „${billable ? 'rozliczalny' : 'niepodlegające fakturowaniu'}”`,
                matchType: 'Typ dopasowania',
                matchTypeContains: 'Zawiera',
                matchTypeExact: 'Dokładnie pasuje',
                duplicateRuleTitle: 'Podobna reguła już istnieje',
                duplicateRulePrompt: (conditionName: string) => `Twoja istniejąca reguła dla „${conditionName}” będzie miała priorytet nad tą. Zapisać mimo to?`,
                saveAnyway: 'Zapisz mimo to',
                applyToExistingUnsubmittedExpenses: 'Zastosuj do istniejących niewysłanych wydatków',
                findRule: 'Znajdź regułę sprzedawcy',
                expenseDefaultsTitle: 'Domyślne ustawienia wydatków',
                expenseDefaultsSubtitle: 'Aktualizuj pola bez wymagania działania od osoby zgłaszającej',
                ifAnyExpenseMatches: 'Jeśli którykolwiek wydatek pasuje:',
                thenApplyFollowingDefaults: 'Następnie zastosuj następujące domyślne ustawienia:',
                vendorUnavailable: 'Dostawca niedostępny',
                confirmErrorCategory: 'Wybierz kategorię',
                confirmErrorCondition: 'Dodaj co najmniej jeden warunek',
                confirmErrorConditionAndDefault: 'Dodaj co najmniej jeden warunek i zastosuj co najmniej jedną wartość domyślną',
                createRuleFromExpenseAction: 'Utwórz regułę',
                createRuleFromExpensePrompt: 'aby zastosować zmiany do wszystkich wydatków spełniających twoje kryteria.',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: 'Linie lotnicze',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: 'Alkohol i bary',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon i księgarnie',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: 'Motoryzacja',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: 'Wypożyczalnie samochodów',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: 'Posiłki',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: 'Paliwo i gaz',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: 'Administracja publiczna i organizacje non-profit',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: 'Zakupy spożywcze',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: 'Siłownie i fitness',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: 'Opieka zdrowotna',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: 'Hotele',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: 'Internet i telefon',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: 'Artykuły biurowe',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: 'Parking i opłaty za przejazd',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: 'Usługi profesjonalne',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: 'Sprzedaż detaliczna',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: 'Wysyłka i dostawa',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: 'Oprogramowanie',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: 'Transport publiczny i przejazdy współdzielone',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: 'Biura podróży',
                },
                dateMatchTypeOn: 'Włączone',
                dateMatchTypeBefore: 'Przed',
                dateMatchTypeAfter: 'Po',
                hasOrDoesNotHave: 'Ma/Nie ma',
                amountMatchTypeEqualTo: 'Równe',
                amountMatchTypeGreaterThan: 'Większe niż',
                amountMatchTypeLessThan: 'Mniej niż',
                cardClearsAmountTitle: 'Usunąć domyślną kwotę?',
                cardClearsAmountPrompt: 'Wydatki z karty mają już kwotę. Wybranie karty usunie domyślną kwotę z tej reguły.',
                removeAmount: 'Usuń kwotę',
                amountClearsCardTitle: 'Usunąć warunek karty?',
                amountClearsCardPrompt: 'Wydatki z karty mają już kwotę. Ustawienie kwoty spowoduje usunięcie warunku dotyczącego karty z tej reguły.',
                removeCard: 'Usuń kartę',
                savingClearsAmountPrompt: 'Wydatki z karty mają już kwotę. Zapisanie tej reguły usunie z nich domyślną kwotę.',
            },
            categoryRules: {
                title: 'Reguły kategorii',
                approver: 'Osoba zatwierdzająca',
                requireDescription: 'Wymagaj opisu',
                requireFields: 'Wymagaj pól',
                requiredFieldsTitle: 'Pola wymagane',
                requiredFieldsDescription: (categoryName: string) => `Zostanie to zastosowane do wszystkich wydatków zaklasyfikowanych jako <strong>${categoryName}</strong>.`,
                requireAttendees: 'Wymagaj uczestników',
                descriptionHint: 'Podpowiedź opisu',
                descriptionHintDescription: (categoryName: string) =>
                    `Przypominaj pracownikom o podaniu dodatkowych informacji dla wydatków w kategorii „${categoryName}”. Ta podpowiedź pojawi się w polu opisu wydatków.`,
                descriptionHintLabel: 'Podpowiedź',
                descriptionHintSubtitle: 'Wskazówka: im krócej, tym lepiej!',
                maxAmount: 'Maksymalna kwota',
                flagAmountsOver: 'Oznaczaj kwoty powyżej',
                flagAmountsOverDescription: (categoryName: string) => `Dotyczy kategorii „${categoryName}”.`,
                flagAmountsOverSubtitle: 'To zastępuje maksymalną kwotę dla wszystkich wydatków.',
                expenseLimitType: 'Typ limitu wydatków',
                expenseLimitTypes: {
                    expense: 'Pojedynczy wydatek',
                    expenseSubtitle:
                        'Oznaczaj kwoty wydatków według kategorii. Ta reguła zastępuje ogólną regułę obszaru roboczego dotyczącą maksymalnej kwoty wydatku. Rezerwacje wielodniowe są oceniane na podstawie średniej za noc.',
                    daily: 'Suma kategorii',
                    dailySubtitle: 'Oznaczaj łączną dzienną kwotę wydatków według kategorii dla każdego raportu wydatków.',
                },
                requireReceiptsOver: 'Wymagaj paragonów powyżej',
                requireReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Domyślne`,
                    never: 'Nigdy nie wymagaj paragonów',
                    always: 'Zawsze wymagaj paragonów',
                },
                requireItemizedReceiptsOver: 'Wymagaj wyszczegółowionych paragonów powyżej',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Domyślne`,
                    never: 'Nigdy nie wymagaj wyszczególnionych paragonów',
                    always: 'Zawsze wymagaj zewidencjonowanych paragonów',
                },
                defaultTaxRate: 'Domyślna stawka podatku',
                enableWorkflows: (moreFeaturesLink: string) =>
                    `Przejdź do [Więcej funkcji](${moreFeaturesLink}) i włącz przepływy pracy, a następnie dodaj zatwierdzenia, aby odblokować tę funkcję.`,
                createNewRule: 'Utwórz nową regułę',
                contextualFlagForReview: (amount: string) => `Jeśli kwota przekracza ${amount}, oznacz do sprawdzenia`,
                contextualFlagForReviewDaily: (amount: string) => `Jeśli dzienny łączny wydatek w danej kategorii przekracza ${amount}, oznacz do sprawdzenia`,
            },
            customRules: {
                title: 'Polityka wydatków',
                cardSubtitle: 'Prześlij swoją politykę wydatków, aby wszyscy wiedzieli, co mogą, a czego nie mogą rozliczać.',
                policyDocument: 'Dokument polityki',
                policyText: 'Tekst polityki',
            },
            spendRules: {
                title: 'Wydatki',
                subtitle: 'Zatwierdzaj lub odrzucaj transakcje Karty Expensify w czasie rzeczywistym.',
                defaultRuleDescription: 'Wszystkie karty',
                block: 'Zablokuj',
                defaultRuleTitle: 'Kategorie: Usługi dla dorosłych, bankomaty, hazard, przelewy pieniężne',
                builtInProtectionModal: {
                    title: 'Karty Expensify zapewniają wbudowaną ochronę – zawsze',
                    description: `Expensify zawsze odrzuca te obciążenia:

  • Usługi dla dorosłych
  • Bankomaty
  • Hazard
  • Przelewy pieniężne

Dodaj więcej zasad wydatków, żeby chronić płynność finansową firmy.`,
                },
                addSpendRule: 'Dodaj regułę wydatków',
                cardPageTitle: 'Karta',
                cardsSectionTitle: 'Karty',
                chooseCards: 'Wybierz karty',
                saveRule: 'Zapisz regułę',
                allow: 'Zezwól',
                spendRuleSectionTitle: 'Zasady wydatków',
                addMerchant: 'Dodaj sprzedawcę',
                merchantContains: 'Sprzedawca zawiera',
                merchantExactlyMatches: 'Sprzedawca dokładnie pasuje',
                noBlockedMerchants: 'Brak zablokowanych sprzedawców',
                addMerchantToBlockSpend: 'Dodaj sprzedawcę, aby zablokować wydatki',
                noAllowedMerchants: 'Brak dozwolonych sprzedawców',
                addMerchantToAllowSpend: 'Dodaj sprzedawcę, aby zezwolić na wydatki',
                matchType: 'Typ dopasowania',
                matchTypeContains: 'Zawiera',
                matchTypeExact: 'Dokładnie pasuje',
                maxAmount: 'Maksymalna kwota',
                maxAmountCurrencyMismatchTitle: 'Niezgodność waluty',
                maxAmountCurrencyMismatchPrompt: 'Aby ustawić maksymalną kwotę, wybierz karty rozliczane w tej samej walucie.',
                reviewSelectedCards: 'Przejrzyj wybrane karty',
                summaryMoreCount: ({summary, count}: {summary: string; count: number}) => (count > 0 ? `${summary}, +${count} więcej` : summary),
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: 'Zastosuj co najmniej jedną regułę wydatków do jednej karty',
                confirmErrorCardRequired: 'Pole „Karta” jest wymagane',
                confirmErrorApplyAtLeastOneSpendRule: 'Zastosuj co najmniej jedną regułę wydatków',
                categories: 'Kategorie',
                merchants: 'Sprzedawcy',
                noAvailableCards: 'Wszystkie karty mają już regułę',
                noAvailableCardsSubtitle: 'Edytuj istniejącą regułę karty, aby wprowadzić zmiany',
                noCardsIssuedTitle: 'Nie wydano żadnych Kart Expensify',
                noCardsIssuedSubtitle: 'Wydaj karty Expensify, aby utworzyć zasady wydatków',
                max: 'Maks',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: 'Linie lotnicze',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: 'Alkohol i bary',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon i księgarnie',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: 'Motoryzacja',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: 'Wypożyczalnie samochodów',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: 'Posiłki',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: 'Paliwo i gaz',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: 'Sektor publiczny i organizacje non-profit',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: 'Zakupy spożywcze',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: 'Siłownie i fitness',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: 'Opieka zdrowotna',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: 'Hotele',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: 'Internet i telefon',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: 'Artykuły biurowe',
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: 'Parking i opłaty drogowe',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: 'Usługi profesjonalne',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: 'Sprzedaż detaliczna',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: 'Wysyłka i dostawa',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: 'Oprogramowanie',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: 'Transport i przejazdy współdzielone',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: 'Biura podróży',
                },
                editRuleTitle: 'Edytuj regułę',
                deleteRule: 'Usuń regułę',
                deleteRuleConfirmation: 'Na pewno chcesz usunąć tę regułę?',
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Zablokowane' : 'Dozwolone'} ${shownCount > 1 ? 'sprzedawcy' : 'sprzedawca'}: ${merchants}${hiddenCount > 0 ? `, +${hiddenCount} więcej` : ''}`,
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Zablokowane' : 'Dozwolone'} ${shownCount > 1 ? 'kategorie' : 'kategoria'}: ${categories}${hiddenCount > 0 ? `, +${hiddenCount} więcej` : ''}`,
                defaultRuleSummary: 'Kategorie obejmujące usługi dla dorosłych, bankomaty, hazard i przekazy pieniężne',
                findRule: 'Znajdź regułę',
                defaultSection: 'Domyślne',
                customRulesSection: 'Własne zasady',
                tableColumnType: 'Typ',
                tableColumnCard: 'Karta',
                tableColumnRule: 'Zasada',
                cardRulesUpsell: {
                    title: 'Zdobądź Kartę Expensify i kontroluj wydatki',
                    subtitle:
                        'Dzięki Karcie Expensify możesz ustawiać limity wydatków, blokować lub zezwalać na określonych sprzedawców lub typy zakupów. Dostajesz też 2% zwrotu w gotówce.',
                    cta: 'Zamów kartę',
                },
                restrictCardSpendTitle: 'Ogranicz wydatki kartą',
                setRestrictions: 'Ustaw ograniczenia',
                merchantRestrictions: 'Ograniczenia u sprzedawców',
                blockedMerchant: 'Zablokowany sprzedawca',
                blockedMerchantTypes: 'Zablokowane typy sprzedawców',
                maxAmountAbove: ({amount}: {amount: string}) => `powyżej ${amount}`,
                restrictMerchants: 'Ograniczaj sprzedawców',
                merchantTypes: 'Typy sprzedawców',
                allowedMerchants: 'Dozwoleni sprzedawcy',
                allowedMerchantTypes: 'Dozwolone typy sprzedawców',
                blockedMerchants: 'Zablokowani sprzedawcy',
                currencies: 'Waluty',
                permittedCurrencies: 'Dozwolone waluty',
                allCurrencies: 'Wszystkie waluty',
                settlementCurrencyPermittedSubtitle: 'Waluta rozliczenia karty jest zawsze dozwolona',
                currenciesCurrencyMismatchTitle: 'Niezgodność waluty',
                currenciesCurrencyMismatchPrompt: 'Aby ustawić preferowane waluty, wybierz karty rozliczane w tej samej walucie.',
                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `Dozwolone ${shownCount > 1 ? 'waluty' : 'waluta'}: ${currencies}${hiddenCount > 0 ? `, +${hiddenCount} więcej` : ''}`,
                defaultRulesCannotBeDeleted: 'Domyślnych reguł nie można usunąć',
                tags: 'Tagi',
                multipleConditions: 'Wiele warunków',
            },
            agentRules: {
                title: 'Zasady agenta',
                subtitle: 'Ustaw zasady dotyczące tego, jak agenci AI obsługują wydatki w tym obszarze roboczym.',
                enforcedBy: 'Zasady agenta są egzekwowane przez',
                ruleBotName: 'RuleBot',
                addRule: 'Dodaj regułę agenta',
                findRule: 'Znajdź regułę agenta',
                addRuleTitle: 'Dodaj regułę',
                newRuleTitle: 'Nowa reguła',
                editRuleTitle: 'Edytuj regułę',
                deleteRule: 'Usuń regułę',
                deleteRuleConfirmation: 'Na pewno chcesz usunąć tę regułę?',
                unableToRemoveTitle: 'Nie można usunąć',
                unableToRemovePrompt: (rulesRoute: string) =>
                    `<a href="${rulesRoute}">Zasady agenta</a> egzekwowane przez RuleBot muszą najpierw zostać usunięte z przestrzeni roboczej, zanim będzie można usunąć tego agenta.`,
                unableToCloseAccountTitle: 'Nie można zamknąć konta',
                unableToCloseAccountPrompt: (rulesRoute: string) =>
                    `<a href="${rulesRoute}">Zasady agenta</a> egzekwowane przez RuleBot muszą najpierw zostać usunięte z przestrzeni roboczej, zanim będzie można zamknąć to konto.`,
                unableToDeleteAgentTitle: 'Nie można usunąć agenta',
                unableToDeleteAgentPrompt: (rulesRoute: string) =>
                    `<a href="${rulesRoute}">Zasady agenta</a> egzekwowane przez RuleBot muszą najpierw zostać usunięte z przestrzeni roboczej, zanim będzie można usunąć tego agenta.`,
                unableToChangeRoleTitle: 'Nie można zmienić roli',
                unableToChangeRolePrompt: (rulesRoute: string) =>
                    `<a href="${rulesRoute}">Zasady agenta</a> egzekwowane przez RuleBot muszą najpierw zostać usunięte z przestrzeni roboczej, zanim będzie można zmienić rolę tego agenta.`,
                describeRuleTitle: 'Opisz zasadę, której ma przestrzegać twój agent AI',
                describeRuleHeadline: 'Opisz swoją regułę',
                disclaimer: 'Agenci AI mogą popełniać błędy.',
                agentCreatedTitle: 'RuleBot został dodany do Twojego obszaru roboczego!',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>Aby egzekwować Twoje reguły agenta, utworzyliśmy dla Ciebie agenta i dodaliśmy go jako administratora do Twojego obszaru roboczego.<br><br>Edytuj dane swojego agenta w sekcji <a href="${agentsRoute}">Konto &gt; Agenci</a>.</muted-text>`,
                suggestionsTab: 'Propozycje',
                writeTab: 'Niestandardowe',
                findSuggestion: 'Znajdź regułę',
                emptySuggestionsTitle: 'Brak dostępnych propozycji',
                emptySuggestionsSubtitle: 'Spróbuj napisać własną regułę.',
                revampSubtitle: 'Opisuj elastyczne reguły, które uruchamiają się wtedy, kiedy tego potrzebujesz.',
                describeRuleForConcierge: 'Opisz swoją regułę, a Concierge ją utworzy',
                gotIt: 'Jasne',
                createRule: 'Utwórz regułę',
                saveAnyway: 'Zapisz mimo to',
                checkingRule: 'Sprawdzanie reguły...',
                standardRuleExplanation: 'Standardowa reguła może to zrobić bez agenta, a przed zapisaniem możesz ją sprawdzić.',
                useStandardRule: 'Użyj standardowej reguły',
                fallbackBanner:
                    'To nie jest standardowa reguła, więc przygotowaliśmy regułę agenta. Reguły agenta są uruchamiane, gdy wydatek lub raport zostanie utworzony albo zaktualizowany.',
                fallbackBannerWithExplanation: (explanation: string) =>
                    `To nie jest standardowa reguła, więc przygotowaliśmy regułę agenta. Reguły agenta są uruchamiane, gdy wydatek lub raport zostanie utworzony albo zaktualizowany. ${explanation}`,
            },
            tabs: {
                general: 'Ogólne',
                cardRestrictions: 'Ograniczenia karty',
                expenseDefaults: 'Domyślne ustawienia wydatków',
                requireFields: 'Wymagania pola',
                flagForReview: 'Oznacz do przejrzenia',
                agents: 'Agenci',
            },
            bulkActions: {
                deleteMultiple: () => ({
                    one: 'Usuń regułę',
                    other: 'Usuń reguły',
                }),
                deleteMultipleConfirmation: () => ({
                    one: 'Na pewno chcesz usunąć tę regułę?',
                    other: 'Na pewno chcesz usunąć te reguły?',
                }),
            },
            generalTab: {
                title: 'Podstawowe zasady',
                subtitle: 'Wspólne zasady kontroli wydatków',
                expensesOlderThan: 'Oznacz wydatki starsze niż',
                expensesAboveAmount: 'Oznaczaj wydatki powyżej kwoty',
                flagReceiptLineItems: 'Oznacz pozycje na paragonie',
                receiptRequirements: 'Wymagaj paragonów',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `Zwykłe powyżej ${regularAmount}, z wyszczególnieniem powyżej ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `Zwykłe powyżej ${regularAmount}, nie wymagają wyszczególnienia`;
                    }
                    if (itemizedAmount) {
                        return `Nie wymagaj zwykłego, wyszczególnionego powyżej ${itemizedAmount}`;
                    }
                    return 'Nie wymagaj paragonów';
                },
                requireFieldsForAllExpenses: 'Wymagaj pól dla wszystkich wydatków',
                cashExpenses: 'Wydatki gotówkowe',
                cashExpensesReimbursableByDefault: 'Domyślnie podlega zwrotowi',
                cashExpensesNonReimbursableByDefault: 'Domyślnie nierozliczany',
                cashExpensesAlwaysReimbursable: 'Zawsze podlegające zwrotowi',
                cashExpensesAlwaysNonReimbursable: 'Zawsze bez zwrotu kosztów',
                billableExpenses: 'Fakturowalne wydatki',
                billableExpensesBillable: 'Gotówkowe i kartowe, do refakturowania',
                billableExpensesNonBillable: 'Gotówka i karta kredytowa niefakturowane',
            },
            requireReceipts: {
                title: 'Wymagaj paragonów',
                description: 'Wymagaj paragonów, gdy wydatek przekracza tę kwotę, chyba że zastąpi to reguła kategorii.',
                requireReceipt: 'Wymagaj paragonu',
                requireItemizedReceipt: 'Wymagaj wyszczególnionego paragonu',
                requireAboveAmount: 'Wymagaj kwoty powyżej tej',
                saveRule: 'Zapisz regułę',
                emptyAmountError: 'Wpisz prawidłową kwotę przed zapisaniem',
                receiptAmountGreaterThanItemizedError: 'Kwota wymagająca paragonu nie może być większa niż kwota wymagająca zbilansowanego paragonu.',
            },
            requireFields: {title: 'Wymagaj pól dla wszystkich wydatków', category: 'Kategoria', tag: 'Tag', save: 'Zapisz regułę'},
            newRule: {
                title: 'Nowa reguła',
                subtitle: 'Co chcesz zrobić?',
                startWithTemplate: 'Zacznij od szablonu',
                restrictCardSpend: 'Ogranicz wydatki kartą',
                restrictCardSpendDescription: 'Blokuj lub ograniczaj wydatki w punkcie sprzedaży',
                applyExpenseDefaults: 'Zastosuj domyślne ustawienia wydatków',
                applyExpenseDefaultsDescription: 'Aktualizuj pola automatycznie',
                flagForReview: 'Oznacz do przejrzenia',
                flagForReviewDescription: 'Powiadamiaj, gdy Twoje warunki zostaną spełnione',
                requireFields: 'Wymagaj pól',
                requireFieldsDescription: 'Paragony, kategorie itp.',
                describeItBelow: 'Lub po prostu opisz ją poniżej',
                describeRulePlaceholder: 'Blokuj wszystkie wydatki powyżej 2000 $',
                selectTemplateOrDescribe: 'Wybierz szablon lub opisz regułę, aby kontynuować',
                describe: 'Opisz',
                describeRule: 'Opisz swoją regułę, a Concierge utworzy ją za ciebie',
                describeRuleInputLabel: 'Opisz regułę',
                promptErrors: {
                    unsupported: 'Ta reguła nie jest jeszcze obsługiwana — pracujemy nad tym. Na razie spróbuj innej reguły.',
                    unintelligible: 'Spróbuj sformułować regułę tak: jeśli wydatek przekracza 100 $, wymagaj paragonu.',
                    multipleRules: 'Jedna reguła naraz — opisz pojedynczą regułę, na przykład: zablokuj zakupy detaliczne na wszystkich kartach.',
                    categoryHasRule: 'Ta kategoria ma już regułę. Edytuj istniejącą regułę lub opisz regułę dla innej kategorii.',
                },
                impossible: {
                    noTrigger: 'Reguły nie mogą zaczynać się od tego zdarzenia.',
                    noCapability: 'Reguły nie mogą tego zrobić.',
                    missingData: 'Expensify nie ma tych informacji.',
                    retroactive: 'Zasady mają zastosowanie tylko do nowej aktywności.',
                    historyLimit: 'Reguły nie mogą sięgać tak daleko wstecz.',
                    useSuggestion: 'Użyj sugestii',
                    explanationWithSuggestion: (explanation: string) => `${explanation} Zamiast tego wypróbuj poniższą sugestię:`,
                },
                quotedText: (text: string) => `„${text}”`,
                createAnyway: 'Utwórz mimo to',
            },
            expenseDefaultsTable: {
                tableColumnType: 'Typ',
                tableColumnCondition: 'Warunek',
                tableColumnRule: 'Zasada',
                findRule: 'Znajdź regułę',
                rename: 'Zmień nazwę',
                update: 'Zaktualizuj',
                merchantTypeIs: (merchantType: string) => `Typ sprzedawcy to „${merchantType}"`,
                categoryIs: (category: string) => `Kategoria to „${category}”`,
                tagIs: (tag: string) => `Tag to „${tag}”`,
                merchantContains: (merchant: string) => `Sprzedawca zawiera „${merchant}”`,
                merchantExactlyMatches: (merchant: string) => `Sprzedawca dokładnie odpowiada „${merchant}”`,
                currencyIs: (currency: string) => `Waluta to „${currency}”`,
                cardIs: (card: string) => `Karta to „${card}”`,
                taxRateIs: (taxRate: string) => `Stawka podatku to „${taxRate}”`,
                submitterIs: (submitter: string) => `Zgłaszający to „${submitter}”`,
                reimbursableIs: (reimbursable: string) => `Zwrotne to „${reimbursable}”`,
                billableIs: (billable: string) => `Fakturowalne to „${billable}”`,
                dateIs: (comparison: string) => `Data jest ${comparison}`,
                amountIs: (comparison: string) => `Kwota jest ${comparison}`,
                hasValue: (value: string) => `Ma „${value}”`,
                doesNotHaveValue: (value: string) => `Nie zawiera „${value}”`,
            },
            merchantTypeRule: {merchantType: 'Typ sprzedawcy', saveRule: 'Zapisz regułę', confirmErrorCategory: 'Wybierz kategorię.'},
            requireFieldsTable: {
                tableColumnType: 'Typ',
                tableColumnCondition: 'Warunek',
                tableColumnRule: 'Zasada',
                findRule: 'Znajdź regułę',
                conditionCategoryIs: (category: string) => `Kategoria to „${category}"`,
                requireDescription: 'Wymagaj opisu',
                requireAttendees: 'Wymagaj uczestników',
                requireItemizedReceipt: 'Wymagaj zindywidualizowanego paragonu',
                requireItemizedReceiptOver: (amount: string) => `Wymagaj zindywidualizowanego paragonu powyżej ${amount}`,
                requireReceiptOver: (amount: string) => `Wymagaj paragonu powyżej ${amount}`,
                requireReceipt: 'Wymagaj paragonu',
                doNotRequireReceipt: 'Nie wymagaj paragonu',
                doNotRequireItemizedReceipt: 'Nie wymagaj wyszczególnionego paragonu',
                typeLabel: 'Wymagane',
            },
            requireFieldsEmptyState: {
                title: 'Wychwytuj brakujące szczegóły od razu',
                subtitle: 'Wymagaj lub pomijaj pola wydatków dla określonych kategorii.',
                cta: 'Utwórz regułę wymagalności pola',
            },
            requireFieldsRule: {
                title: 'Wymagania pola',
                subtitle: 'Wymagaj konkretnych pól wydatku lub zrezygnuj z ich wymagania.',
                itemizedReceipt: 'Paragon z wyszczególnieniem pozycji',
                saveRule: 'Zapisz regułę',
                confirmErrorCategory: 'Wybierz kategorię.',
                requireDirection: 'Wymagaj',
                doNotRequireDirection: 'Nie wymagaj',
                doTheFollowing: 'Wykonaj następujące:',
                confirmErrorDoNotRequireField: 'Wybierz co najmniej jedno pole.',
                receiptDisabledWhenItemizedRequired: 'Paragony są zawsze wymagane, gdy wymagane są także paragony z wyszczególnieniem pozycji.',
                itemizedDisabledWhenReceiptWaived: 'Szczegółowe paragony nie są wymagane, jeśli żaden paragon nie jest wymagany.',
            },
            flagForReviewTable: {
                tableColumnType: 'Typ',
                tableColumnCondition: 'Warunek',
                tableColumnRule: 'Zasada',
                findRule: 'Znajdź regułę',
                typeLabel: 'Zgłoś',
                conditionCategoryAndAmount: (category: string, amount: string) => `Kategoria to „${category}" i kwota powyżej ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `Kategoria to „${category}" i dzienny łączny koszt w tej kategorii powyżej ${amount}`,
                flagForReview: 'Oznacz do przejrzenia',
            },
            flagForReviewEmptyState: {
                title: 'Wyświetl wydatki wymagające bliższego przyjrzenia się',
                subtitle: 'Powiadamiaj zatwierdzających, gdy określone wydatki wymagają dodatkowej kontroli.',
                cta: 'Utwórz regułę flagowania',
            },
            flagForReviewRule: {
                title: 'Oznacz do przejrzenia',
                subtitle: 'Powiadamiaj zatwierdzających, gdy zostaną spełnione następujące warunki.',
                saveRule: 'Zapisz regułę',
                confirmErrorCategory: 'Wybierz kategorię.',
                confirmErrorAmount: 'Wpisz kwotę.',
                thenFlagForReview: 'Następnie oznacz do przejrzenia, gdy:',
                thenDoTheFollowing: 'Następnie zrób tak:',
                flagType: 'Typ flagi',
                flagTypeWarning: 'Ostrzeżenie',
                flagTypeWarningDescription: 'Zgłaszający zostanie ostrzeżony, ale nadal może przesłać wydatek',
            },
            agentRulesEmptyState: {title: 'Nie dodano reguł agenta', subtitle: 'Utwórz regułę, żeby zautomatyzować zasady swojego workspace’u.', cta: 'Dodaj regułę AI'},
            categoriesDisabledEmptyState: {title: 'Kategorie nie są włączone', subtitle: 'Włącz kategorie, żeby mieć większą kontrolę nad wydatkami.'},
            taxesDisabledEmptyState: {title: 'Podatki nie są włączone', subtitle: 'Włącz podatki, aby udokumentować i odzyskać kwalifikujące się podatki.', cta: 'Włącz podatki'},
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: 'Zbierz',
                    description: 'Dla zespołów, które chcą zautomatyzować swoje procesy.',
                },
                corporate: {
                    label: 'Sterowanie',
                    description: 'Dla organizacji z zaawansowanymi wymaganiami.',
                },
                submit2026: {
                    label: 'Prześlij',
                    description: 'Dla pracowników, którzy chcą przesyłać wydatki do pracodawcy.',
                },
            },
            description: 'Wybierz plan odpowiedni dla siebie.',
            subscriptionLink: 'Dowiedz się więcej',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `Zobowiązałeś(-aś) się do 1 aktywnego członka w planie Control do końca rocznej subskrypcji ${annualSubscriptionEndDate}. Możesz przejść na subskrypcję z rozliczaniem za użycie i zmienić plan na Collect od ${annualSubscriptionEndDate}, wyłączając automatyczne odnawianie w`,
                other: `Zobowiązałeś(-aś) się do ${count} aktywnych członków w planie Control do końca rocznej subskrypcji ${annualSubscriptionEndDate}. Możesz przejść na subskrypcję płatną za użycie i zmienić plan na Collect od ${annualSubscriptionEndDate}, wyłączając automatyczne odnawianie w`,
            }),
            subscriptions: 'Subskrypcje',
        },
        hr: {
            connectionsSubtitle:
                'Połącz się ze swoim systemem HR, aby synchronizować dane pracowników, automatycznie dopasowywać zwroty do właściwych osób i utrzymywać wydatki zespołu w porządku bez ręcznej pracy.',
            alreadyConnectedTitle: 'Nie można połączyć się z wieloma platformami HR',
            alreadyConnectedPrompt: 'Musisz odłączyć swoją obecną platformę HR, zanim podłączysz inną.',
            connectionDescription: (providerName: string) => `Połącz ${providerName}, aby synchronizować akceptacje pracowników z Twoim miejscem pracy.`,
            providerApprovalMode: (providerName: string) => `Tryb zatwierdzania ${providerName}`,
            providerFinalApprover: (providerName: string) => `Ostateczny zatwierdzający ${providerName}`,
            syncing: 'Synchronizowanie pracowników',
            approvalModeDescription: (providerName: string) => `Członkowie i menedżerowie są skonfigurowani do synchronizacji z ${providerName}.`,
            approvalModeDescriptions: {
                basic: 'Wszyscy użytkownicy przesyłają wydatki do jednej osoby w celu ich przetworzenia i zatwierdzenia.',
                manager: (providerName: string) => `Pracownicy przesyłają raporty do swojego bezpośredniego menedżera skonfigurowanego w ${providerName}.`,
                custom: 'Ręcznie skonfiguruję procesy zatwierdzania w Expensify.',
            },
            syncStageName: (stage: PolicyConnectionSyncStage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return 'Synchronizowanie pracowników Gusto';
                    case 'gustoSyncLoadData':
                        return 'Wczytywanie danych z Gusto';
                    case 'gustoSyncProvisioning':
                        return 'Przydzielanie pracowników w polisie';
                    case 'zenefitsSyncTitle':
                        return 'Synchronizowanie pracowników TriNet';
                    case 'zenefitsSyncLoadData':
                        return 'Wczytywanie danych z TriNet';
                    case 'zenefitsSyncProvisioning':
                        return 'Przydzielanie pracowników w polisie';
                    case 'jobDone':
                        return 'Oczekiwanie na załadowanie zaimportowanych danych';
                    default: {
                        return `Brak tłumaczenia dla etapu: ${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 pracownik',
                    other: (count: number) => `${count} pracownicy`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Połączono. ${setupLink ? `<a href="${setupLink}">Zakończ konfigurację</a>` : 'Zakończ konfigurację'}, aby zaimportować pracowników.</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: 'Grupy',
                    description: 'Wybierz grupy pracowników, które chcesz zsynchronizować z tą przestrzenią roboczą',
                    staleSelectionError: (providerName: string) =>
                        `Niektóre z wybranych przez ciebie grup już nie istnieją w ${providerName}, więc ich pracownicy przestali się synchronizować.`,
                    updateSelectionLink: 'Zaktualizuj swoje grupy.',
                    noGroupsFound: 'Nie znaleziono grup',
                    noGroupsFoundDescription:
                        'Aktualnie nie ma żadnych grup do wyboru. Zapisz bez zaznaczania grup, aby zsynchronizować wszystkich pracowników, albo ponownie zsynchronizuj połączenie, gdy pojawią się nowe grupy.',
                    unnamedGroup: (groupID: string) => `Grupa bez nazwy (${groupID})`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle:
                'Połącz się ze swoim systemem rekrutacyjnym, aby synchronizować dane kandydatów, automatycznie dopasowywać zwroty kosztów do właściwych osób i utrzymywać poprawność wydatków zespołu bez ręcznej pracy.',
            alreadyConnectedTitle: 'Nie można połączyć się z wieloma platformami ATS',
            alreadyConnectedPrompt: 'Musisz odłączyć swój obecny ATS, zanim podłączysz inny.',
            syncing: 'Synchronizowanie kandydatów',
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Połączono. ${setupLink ? `<a href="${setupLink}">Dokończ konfigurację</a>` : 'Zakończ konfigurację'}, aby zaimportować kandydatów.</muted-text-label>`,
            importSettings: 'Ustawienia importu',
            defaultApprover: 'Domyślny zatwierdzający',
            approverFields: {recruiter: 'Rekruter', recruitingCoordinator: 'Koordynator rekrutacji', hiringManager: 'Rekruter'},
            filters: {
                description: (providerName: string) => `Wybierz, którzy członkowie zostaną zaimportowani z ${providerName}. Możesz wybierać spośród etapów rekrutacji, tagów i biur.`,
                stages: {
                    title: 'Etap zadania',
                    description: 'Wybierz etap rekrutacji kandydatów, których chcesz zsynchronizować z tym miejscem pracy',
                    toggleTitle: 'Etapy zlecenia',
                    allSelected: 'Wszystkie etapy pracy',
                },
                tags: {
                    title: 'Tag',
                    description: 'Wybierz tagi kandydatów, które chcesz zsynchronizować z tym obszarem roboczym',
                    toggleTitle: 'Tagi',
                    allSelected: 'Wszystkie tagi',
                },
                offices: {title: 'Biuro', description: 'Wybierz biura kandydatów, które chcesz zsynchronizować z tym miejscem pracy', toggleTitle: 'Biura', allSelected: 'Wszystkie biura'},
                enableJobStagesOrTags: 'Wybierz co najmniej jeden etap zadania lub znacznik, aby kontynuować',
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 kandydat',
                    other: (count: number) => `${count} kandydatów`,
                }),
            },
            approverField: `Pierwszy zatwierdzający`,
            finalApprover: `Ostateczny akceptujący`,
            finalApproverOptional: 'Ostateczny zatwierdzający (opcjonalnie)',
            approvalModeDescription: (providerName: string) => `Ustaw osobę zatwierdzającą dla nowych członków importowanych z ${providerName} do Expensify.`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `ich ${fieldNames.slice(0, -1).join(', ')} lub ${lastFieldName}` : `albo ich ${fieldNames.join('lub ich')}`;
                return `Wybierz pierwszą osobę zatwierdzającą dla swoich kandydatów: ${fieldList} przypisane w ${providerName}.`;
            },
            approvalModeDescriptions: {
                basic: 'Wybierz jedną osobę zatwierdzającą',
                advanced: `Rekruter lub koordynator kandydata zostaje jego akceptującym wydatki`,
                custom: 'Ręcznie ustaw zatwierdzających w Expensify',
            },
        },
        merge: {
            syncNow: 'Synchronizuj teraz',
            disconnect: 'Odłącz',
            disconnectTitle: (providerName: string) => `Odłącz ${providerName}`,
            manageConnection: 'Zarządzaj połączeniem',
            manageConnectionTitle: (providerName: string) => `Zarządzaj połączeniem z ${providerName}`,
            manageConnectionPrompt: (providerName: string) => `Zalogujesz się ponownie do ${providerName}. Twoje ustawienia pozostaną bez zmian.`,
            disconnectPrompt: (providerName: string) => `Czy na pewno chcesz odłączyć ${providerName}?`,
            lastSync: (relativeDate: string) => `Ostatnia synchronizacja ${relativeDate}`,
            notSync: 'Niesynchronizowane',
            syncError: (providerName: string) => `Nie można połączyć z ${providerName}`,
            authenticationError: (providerName: string) => `Nie można połączyć z ${providerName} z powodu wygasłego połączenia.`,
            reconnect: 'Połącz ponownie',
            reconnectLink: 'Połącz ponownie.',
            notSet: 'Nie ustawiono',
            completeSetup: 'Zakończ konfigurację',
            approvalMode: 'Tryb zatwierdzania',
            finalApprover: 'Ostateczny zatwierdzający',
            approvalModes: {
                basic: 'Podstawowe zatwierdzanie',
                manager: 'Zatwierdzanie przez menedżera',
                custom: 'Niestandardowe zatwierdzanie',
                advanced: 'Zaawansowane zatwierdzanie',
            },
            approvalModeWarningTitle: 'Zmienić tryb zatwierdzania?',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Czy na pewno chcesz zmienić tryb zatwierdzania dla tego obszaru roboczego? Dowiedz się więcej o różnych trybach przepływu pracy obsługiwanych przez ${providerName} w naszej <a href="${helpSiteURL}">witrynie pomocy</a>.`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Zmiana trybu zatwierdzania usunie wszystkie istniejące przepływy zatwierdzania. Dowiedz się więcej o różnych trybach przepływu pracy obsługiwanych przez ${providerName} w naszej <a href="${helpSiteURL}">pomocy</a>.`,
            approvalModeWarningConfirm: 'Zmień tryb zatwierdzania',
            syncingModalTitle: 'Twoje połączenie jest synchronizowane',
            syncingModalDescription: 'Pierwsze połączenie może chwilę potrwać. Zostaniesz powiadomiony o wszelkich błędach.',
            syncLimitReached: {title: 'Spróbuj ponownie jutro', prompt: 'Osiągnąłeś dzienny limit synchronizacji.'},
            syncResults: {
                title: (provider: string) => `Zsynchronizowano z ${provider}`,
                successTitle: (provider: string) => `Pomyślnie zsynchronizowano twoje połączenie z ${provider}!`,
                added: 'Dodano',
                removed: 'Usunięto',
                skipped: 'Pominięto',
            },
        },
        emptyDomain: {
            title: 'Zwiększ swoje bezpieczeństwo dzięki domenom',
            subtitle: 'Wymagaj od członków swojej domeny logowania jednokrotnym logowaniem (SSO), ograniczaj tworzenie przestrzeni roboczych i nie tylko.',
        },
        campfire: {
            campfireSetup: 'Konfiguracja Campfire',
            enterCredentials: 'Wpisz swój klucz API Campfire',
            howToFindAPIKey:
                '<strong>Znajdowanie klucza API.</strong><ol><li>Zaloguj się do Campfire</li><li>Przejdź do Ustawienia -> Klucze API</li><li>Utwórz klucz API</li><li>Wklej klucz API poniżej</li></ol>',
            entity: 'Jednostka',
            entitySelectDescription: 'Wybierz jednostkę w Campfire, z której chcesz zaimportować dane.',
            noEntitiesFound: 'Nie znaleziono żadnych jednostek',
            noEntitiesFoundDescription: 'Dodaj proszę jednostkę w Campfire i zsynchronizuj połączenie ponownie',
            noVendorsFoundDescription: 'Dodaj proszę dostawców w Campfire i zsynchronizuj połączenie ponownie',
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z Campfire.',
            accountTypesDescription: 'Twoje konta Campfire zostaną zaimportowane jako kategorie.',
            enableNewAccountsTitle: 'Włącz nowo zaimportowane konta',
            enableNewAccountsDescription: 'Nowe konta Campfire będą dostępne jako kategorie.',
            dimensionsImport: 'Wszystkie wymiary Campfire są importowane jako tagi',
            exportDescription: 'Skonfiguruj sposób eksportowania danych z Expensify do Campfire.',
            exportReimbursable: {label: 'Eksportuj wydatki podlegające zwrotowi jako', values: {VENDOR_BILL: {label: 'Faktury od dostawców'}}},
            exportDate: {
                label: 'Data faktury od dostawcy',
                description: 'Użyj tej daty podczas eksportowania raportów do Campfire.',
                values: {
                    LAST_EXPENSE: {label: 'Data ostatniego wydatku', description: 'Data ostatniego wydatku w raporcie.'},
                    REPORT_EXPORTED: {label: 'Data eksportu', description: 'Data eksportu raportu do Campfire.'},
                    REPORT_SUBMITTED: {label: 'Data przesłania', description: 'Data wysłania raportu do zatwierdzenia.'},
                },
            },
            exportNonReimbursable: {label: 'Wyeksportuj wydatki z karty firmowej jako', values: {JOURNAL_ENTRY: {label: 'Zapisy w dzienniku'}}},
            defaultCompanyCardVendor: {
                label: 'Domyślny dostawca dla wszystkich firmowych kart',
                description: 'Wybierz domyślnego dostawcę Campfire dla wydatków, które nie dopasowują się automatycznie.',
            },
            companyCardAccount: {label: 'Konto karty firmowej', description: 'Wybierz miejsce eksportu transakcji z kart firmowych.'},
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj proszę konta w Campfire i zsynchronizuj połączenie ponownie',
            autoSyncDescription: 'Synchronizuj Campfire i Expensify automatycznie, każdego dnia. Raporty synchronizują się w czasie rzeczywistym.',
            accountingMethods: {
                label: 'Metoda eksportu',
                description: 'Wybierz, kiedy eksportować wydatki.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoria',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                },
            },
            autoCreateVendor: 'Automatycznie twórz dostawców',
            autoCreateVendorDescription: 'Automatycznie twórz rekordy dostawców pracowników w Campfire, jeśli jeszcze nie istnieją.',
            syncReimbursedReports: 'Synchronizuj rozliczone raporty',
            syncReimbursedReportsDescription: 'Gdy raport zostanie opłacony przez ACH, na tym koncie zostanie wygenerowana płatność rachunku.',
            billPaymentAccount: {label: 'Konto do opłacania rachunków', description: 'Wybierz konto rozliczeniowe dla kredytów Campfire, gdy Expensify oznaczy rachunek jako zapłacony.'},
            syncExpensifyCardSettlements: 'Synchronizuj rozliczenia Karty Expensify',
            settlementAccount: {label: 'Rachunek rozliczeniowy Karty Expensify', description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Campfire.'},
            syncTravelBillingSettlements: 'Synchronizuj rozliczenia Consolidated Travel Billing',
            travelBillingSettlementAccount: {
                label: 'Konto rozliczeniowe skonsolidowanego rozliczania podróży',
                description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Campfire.',
            },
            travelBillingPayableAccount: {label: 'Konto zobowiązań skonsolidowanego rozliczania podróży'},
            exportToMultipleAccounts: 'Skonfiguruj eksport do wielu kont',
            cardProgramAccount: {
                label: 'Konto programu kartowego',
                description: 'Zastąp konto przestrzeni roboczej dla tych programów kart.',
                descriptionLevel2: 'Zastąp konto przestrzeni roboczej dla tego programu kart.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Wszystkie programy używają domyślnego konta';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} program z niestandardowym kontem`;
                    }
                    return `${customAccountsCount} programy z niestandardowymi kontami`;
                },
            },
            cardAccount: {
                label: 'Konto przypisane do karty',
                description: 'Zastąp konto programu dla poszczególnych kart.',
                descriptionLevel2: 'Zastąp konto programu dla tych kart.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Wszystkie karty korzystają z kont programu';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} karta z niestandardowym kontem`;
                    }
                    return `${customAccountsCount} karty z niestandardowymi kontami`;
                },
            },
        },
        digits: {
            entity: 'Jednostka',
            updateCurrencyTitle: 'Zaktualizować walutę przestrzeni roboczej?',
            updateCurrencyPrompt: 'Digits jest obecnie dostępny tylko dla firm z siedzibą w USA, które działają w USD.',
            importDescription: 'Wybierz, które konfiguracje Digits zaimportować.',
            accountTypesDescription: 'Twoje konta Digits zostaną zaimportowane jako kategorie.',
            enableNewAccountsTitle: 'Włącz nowo zaimportowane konta',
            enableNewAccountsDescription: 'Nowe konta Digits będą dostępne jako kategorie.',
            dimensionsImport: 'Wszystkie wymiary Digits są importowane jako tagi.',
            departments: 'Działy',
            exportDescription: 'Skonfiguruj sposób eksportu danych z Expensify do Digits.',
            exportReimbursable: {label: 'Eksportuj refundowane wydatki jako', values: {VENDOR_BILL: {label: 'Faktury od dostawców'}}},
            exportDate: {
                label: 'Data faktury od dostawcy',
                description: 'Użyj tej daty podczas eksportowania raportów do Digits.',
                values: {
                    LAST_EXPENSE: {label: 'Data ostatniego wydatku', description: 'Data najnowszego wydatku w raporcie.'},
                    REPORT_EXPORTED: {label: 'Data eksportu', description: 'Data wyeksportowania raportu do Digits.'},
                    REPORT_SUBMITTED: {label: 'Data przesłania', description: 'Data wysłania raportu do zatwierdzenia.'},
                },
            },
            exportNonReimbursable: {label: 'Eksportuj wydatki z karty firmowej jako', values: {TRANSACTION: {label: 'Transakcje'}}},
            defaultCompanyCardVendor: {
                label: 'Domyślny dostawca dla wszystkich firmowych kart',
                description: 'Wybierz domyślnego dostawcę Digits dla wydatków, które nie pasują automatycznie.',
            },
            companyCardAccount: {label: 'Konto karty firmowej', description: 'Wybierz miejsce eksportu transakcji z kart firmowych.'},
            noVendorsFound: 'Nie znaleziono dostawców',
            noVendorsFoundDescription: 'Dodaj proszę dostawców w Digits i zsynchronizuj połączenie ponownie',
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj proszę rachunki bankowe lub karty kredytowe w Digits i zsynchronizuj połączenie ponownie',
            noBankAccountsFoundDescription: 'Dodaj proszę konta bankowe w Digits i ponownie zsynchronizuj połączenie',
            noPayableAccountsFoundDescription: 'Dodaj proszę konta kart kredytowych lub bieżących zobowiązań w Digits i zsynchronizuj połączenie ponownie',
            autoSyncDescription: 'Synchronizuj Digits i Expensify automatycznie, każdego dnia. Raporty synchronizują się w czasie rzeczywistym.',
            accountingMethods: {
                label: 'Metoda eksportu',
                description: 'Wybierz, kiedy eksportować wydatki.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoria',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                },
            },
            syncReimbursedReports: 'Synchronizuj rozliczone raporty',
            syncReimbursedReportsDescription: 'Gdy raport zostanie opłacony przez ACH lub oznaczony jako opłacony, w tym koncie zostanie wygenerowana płatność rachunku.',
            billPaymentAccount: {label: 'Konto do opłacania rachunków', description: 'Wybierz, z jakiego konta chcesz opłacać rachunki, a my utworzymy płatność w Digits.'},
            syncExpensifyCardSettlements: 'Synchronizuj rozliczenia Karty Expensify',
            settlementAccount: {label: 'Rachunek rozliczeniowy Karty Expensify', description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Digits.'},
            syncTravelBillingSettlements: 'Synchronizuj rozliczenia skonsolidowanego rozliczania podróży',
            travelBillingSettlementAccount: {
                label: 'Konto rozliczeniowe skonsolidowanego rozliczania podróży',
                description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Digits.',
            },
            travelBillingPayableAccount: {label: 'Konto zobowiązań skonsolidowanego rozliczania podróży'},
            missingSettlementAccount: (accountName: string) => `Rozliczenia nie będą się synchronizować, dopóki nie wybierzesz ${accountName}.`,
            exportToMultipleAccounts: 'Skonfiguruj eksport do wielu kont',
            cardProgramAccount: {
                label: 'Konto programu kartowego',
                description: 'Zastąp konto przestrzeni roboczej dla tych programów kart.',
                descriptionLevel2: 'Nadpisz konto przestrzeni roboczej dla tego programu kart.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Wszystkie programy używają domyślnego konta';
                    }
                    return {
                        one: `${count} program z niestandardowym kontem`,
                        other: `${count} programy z własnymi kontami`,
                    };
                },
            },
            cardAccount: {
                label: 'Konto dla każdej karty',
                description: 'Zastąp konto programu dla poszczególnych kart.',
                descriptionLevel2: 'Zastąp konto programu dla tych kart.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Wszystkie karty używają kont programowych';
                    }
                    return {
                        one: `${count} karta z niestandardowym kontem`,
                        other: `${count} karty z kontami niestandardowymi`,
                    };
                },
            },
        },
        odoo: {
            odooSetup: 'Konfiguracja Odoo',
            enterCredentials: 'Wpisz swój adres URL Odoo i klucz API',
            howToFindAPIKey:
                '<strong>Znajdowanie klucza API.</strong><ol><li>Zaloguj się do Odoo</li><li>Przejdź do Mój profil -> Zabezpieczenia konta</li><li>Kliknij Nowy klucz API</li><li>Potwierdź hasło, nadaj kluczowi opisową nazwę i ustaw Czas trwania na Klucz trwały. Jeśli Odoo poprosi o zakres, wybierz RPC</li><li>Skopiuj klucz API z Odoo i wklej go poniżej</li></ol>',
            persistentKeyNote:
                'Tylko administratorzy Odoo mogą wybrać klucz trwały (Persistent Key). Pozostali użytkownicy mogą wybrać maksymalnie 3 miesiące, więc ich klucz wygasa i muszą połączyć się ponownie, używając nowego klucza.',
            odooURL: 'Adres URL Odoo',
            odooURLHint: 'Na przykład: https://acme.odoo.com',
            invalidURL: 'Wprowadź prawidłowy adres URL Odoo, na przykład https://acme.odoo.com',
            company: 'Firma',
            companySelectDescription: 'Wybierz firmę w Odoo, z której chcesz zaimportować dane.',
            noCompaniesFound: 'Nie znaleziono firm',
            noCompaniesFoundDescription: 'Dodaj firmę w Odoo i ponownie zsynchronizuj połączenie',
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z Odoo.',
            accountTypesDescription: 'Twoje konta wydatków, aktywów obrotowych i środków trwałych z Odoo zostaną zaimportowane jako kategorie.',
            enableNewAccountsTitle: 'Włącz nowo zaimportowane konta',
            enableNewAccountsDescription: 'Nowe konta Odoo będą dostępne jako kategorie.',
            analyticPlansImport: 'Plany analityczne Odoo, które włączysz, są importowane jako tagi',
            exportDescription: 'Skonfiguruj sposób eksportowania danych z Expensify do Odoo.',
            exportReimbursable: {label: 'Eksportuj wydatki podlegające zwrotowi jako', values: {VENDOR_BILL: {label: 'Faktury od dostawców'}}},
            exportDate: {
                label: 'Data faktury od dostawcy',
                description: 'Użyj tej daty podczas eksportowania raportów do Odoo.',
                values: {
                    LAST_EXPENSE: {label: 'Data ostatniego wydatku', description: 'Data ostatniego wydatku w raporcie.'},
                    REPORT_EXPORTED: {label: 'Data eksportu', description: 'Data eksportu raportu do Odoo.'},
                    REPORT_SUBMITTED: {label: 'Data przesłania', description: 'Data wysłania raportu do zatwierdzenia.'},
                },
            },
            exportNonReimbursable: {label: 'Wyeksportuj wydatki z karty firmowej jako', values: {JOURNAL_ENTRY: {label: 'Zapisy w dzienniku'}}},
            companyCardAccount: {label: 'Konto karty firmowej', description: 'Wybierz miejsce eksportu transakcji z kart firmowych.'},
            noVendorsFoundDescription: 'Dodaj proszę dostawców w Odoo i zsynchronizuj połączenie ponownie',
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj proszę konta w Odoo i zsynchronizuj połączenie ponownie',
            defaultCompanyCardVendor: {
                label: 'Domyślny dostawca karty firmowej',
            },
        },
        zohoBooks: {
            organization: 'Organizacja Zoho Books',
            organizationSelectDescription: 'Wybierz organizację w Zoho Books, z której chcesz importować dane.',
            noOrganizationsFound: 'Nie znaleziono organizacji',
            noOrganizationsFoundDescription: 'Dodaj organizację w Zoho Books i ponownie zsynchronizuj połączenie',
            multiLocationNotSupported: 'Organizacje z wieloma lokalizacjami nie są jeszcze obsługiwane',
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z Zoho Books.',
            accountTypesDescription: 'Twoje konta Zoho Books zostaną zaimportowane jako kategorie.',
            enableNewAccountsTitle: 'Włącz nowo zaimportowane konta',
            enableNewAccountsDescription: 'Nowe konta Zoho Books będą dostępne jako kategorie.',
            reportingTagsImport: 'Wszystkie tagi raportowania Zoho Books importują się jako tagi',
            exportDescription: 'Skonfiguruj sposób eksportowania danych z Expensify do Zoho Books.',
            exportReimbursable: {label: 'Eksportuj wydatki podlegające zwrotowi jako', values: {VENDOR_BILL: {label: 'Faktury od dostawców'}}},
            exportDate: {
                label: 'Data faktury od dostawcy',
                description: 'Użyj tej daty podczas eksportowania raportów do Zoho Books.',
                values: {
                    LAST_EXPENSE: {label: 'Data ostatniego wydatku', description: 'Data ostatniego wydatku w raporcie.'},
                    REPORT_EXPORTED: {label: 'Data eksportu', description: 'Data eksportu raportu do Zoho Books.'},
                    REPORT_SUBMITTED: {label: 'Data przesłania', description: 'Data wysłania raportu do zatwierdzenia.'},
                },
            },
            exportNonReimbursable: {label: 'Wyeksportuj wydatki z karty firmowej jako', values: {EXPENSE: {label: 'Wydatki'}}},
            defaultCompanyCardVendor: {
                label: 'Domyślny dostawca dla wszystkich firmowych kart',
                description: 'Wybierz domyślnego dostawcę Zoho Books dla wydatków, które nie dopasowują się automatycznie.',
            },
            companyCardAccount: {label: 'Konto karty firmowej', description: 'Wybierz miejsce eksportu transakcji z kart firmowych.'},
            exportToMultipleAccounts: 'Skonfiguruj eksport do wielu kont',
            cardProgramAccount: {
                label: 'Konto programu kartowego',
                description: 'Zastąp konto przestrzeni roboczej dla tych programów kart.',
                descriptionLevel2: 'Zastąp konto przestrzeni roboczej dla tego programu kart.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Wszystkie programy używają domyślnego konta';
                    }
                    return {
                        one: `${count} program z niestandardowym kontem`,
                        few: `${count} programy z niestandardowymi kontami`,
                        many: `${count} programów z niestandardowymi kontami`,
                        other: `${count} programu z niestandardowymi kontami`,
                    };
                },
            },
            cardAccount: {
                label: 'Konto przypisane do karty',
                description: 'Zastąp konto programu dla poszczególnych kart.',
                descriptionLevel2: 'Zastąp konto programu dla tych kart.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Wszystkie karty korzystają z kont programu';
                    }
                    return {
                        one: `${count} karta z niestandardowym kontem`,
                        few: `${count} karty z niestandardowymi kontami`,
                        many: `${count} kart z niestandardowymi kontami`,
                        other: `${count} karty z niestandardowymi kontami`,
                    };
                },
            },
            noVendorsFoundDescription: 'Dodaj proszę dostawców w Zoho Books i zsynchronizuj połączenie ponownie',
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj proszę konta w Zoho Books i zsynchronizuj połączenie ponownie',
            autoSyncDescription: 'Synchronizuj Zoho Books i Expensify automatycznie, każdego dnia. Raporty synchronizują się w czasie rzeczywistym.',
            accountingMethods: {
                label: 'Metoda eksportu',
                description: 'Wybierz, kiedy eksportować wydatki.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoria',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                },
            },
            syncReimbursedReports: 'Synchronizuj rozliczone raporty',
            syncReimbursedReportsDescription: 'Gdy raport zostanie opłacony przez ACH, w tym koncie zostanie wygenerowana płatność rachunku.',
            billPaymentAccount: {label: 'Konto do opłacania rachunków', description: 'Wybierz konto rozliczeniowe, które Zoho Books uznaje, gdy Expensify oznacza rachunek jako opłacony.'},
            syncExpensifyCardSettlements: 'Synchronizuj rozliczenia Karty Expensify',
            settlementAccount: {label: 'Konto rozliczeniowe Karty Expensify', description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Zoho Books.'},
            syncTravelBillingSettlements: 'Synchronizuj rozliczenia Consolidated Travel Billing',
            travelBillingSettlementAccount: {
                label: 'Konto rozliczeniowe zbiorczego rozliczania podróży',
                description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Zoho Books.',
            },
            travelBillingPayableAccount: {label: 'Konto zobowiązań skonsolidowanego rozliczania podróży'},
        },
        businessCentral: {
            businessCentralSetup: 'Konfiguracja Dynamics 365 Business Central',
            prerequisitesTitle: 'Zanim się połączysz...',
            followSteps: 'Postępuj zgodnie z krokami w naszych instrukcjach „Jak: Połącz się z Dynamics 365 Business Central”',
            enterCredentials: 'Wpisz swoje dane Dynamics 365 Business Central',
            helpArticle: `<muted-text>Zajrzyj do <a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">artykułu pomocy</a>, aby znaleźć te informacje.</muted-text>`,
            subsidiary: 'Spółka zależna',
            subsidiarySelectDescription: 'Wybierz jednostkę zależną Dynamics 365 Business Central do synchronizacji z tym obszarem roboczym.',
            noCompaniesFound: 'Nie znaleziono firm',
            noCompaniesFoundDescription: 'Dodaj proszę firmę w Dynamics 365 Business Central i zsynchronizuj połączenie ponownie',
            noVendorsFoundDescription: 'Dodaj proszę dostawców w Business Central i zsynchronizuj połączenie ponownie',
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z Dynamics 365 Business Central.',
            items: 'Pozycje',
            enableNewCategories: 'Włącz nowo zaimportowane kategorie',
            exportDescription: 'Skonfiguruj sposób eksportowania danych Expensify do Dynamics 365 Business Central.',
            exportDate: {
                label: 'Data transakcji',
                description: 'Użyj tej daty podczas eksportowania raportów do Dynamics 365 Business Central.',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data ostatniego wydatku w raporcie.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data eksportu',
                        description: 'Data wyeksportowania raportu do Dynamics 365 Business Central.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data przesłania',
                        description: 'Data przesłania raportu do zatwierdzenia.',
                    },
                },
            },
            exportReimbursable: 'Eksportuj wydatki podlegające zwrotowi jako',
            exportNonReimbursable: 'Eksportuj wydatki z firmowej karty jako',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: 'Dziennik ogólny',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: 'Faktury zakupu',
            },
            reimbursableAccount: {
                label: 'Konto wydatków podlegających zwrotowi',
                description: 'Wybierz, dokąd eksportować wydatki podlegające zwrotowi.',
            },
            defaultCompanyCardVendor: {
                label: 'Domyślny dostawca karty firmowej',
                description:
                    'Wybierz domyślnego dostawcę Dynamics 365 Business Central dla wydatków, które nie zostaną dopasowane automatycznie. Dostawca jest opcjonalny przy eksportowaniu do dziennika głównego, gdy ustawiono konto karty firmowej.',
            },
            companyCardAccount: {
                label: 'Konto karty firmowej',
                description: 'Wybierz, dokąd eksportować transakcje kartą firmową.',
            },
            exportToMultipleAccounts: 'Skonfiguruj eksport do wielu kont',
            cardProgramAccount: {
                label: 'Konto programu kartowego',
                description: 'Zastąp konto przestrzeni roboczej dla tych programów kart.',
                descriptionLevel2: 'Zastąp konto przestrzeni roboczej dla tego programu kart.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Wszystkie programy używają domyślnego konta';
                    }
                    return {
                        one: `${count} program z niestandardowym kontem`,
                        few: `${count} programy z niestandardowymi kontami`,
                        many: `${count} programów z niestandardowymi kontami`,
                        other: `${count} programu z niestandardowymi kontami`,
                    };
                },
            },
            cardAccount: {
                label: 'Konto przypisane do karty',
                description: 'Zastąp konto programu dla poszczególnych kart.',
                descriptionLevel2: 'Zastąp konto programu dla tych kart.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Wszystkie karty korzystają z kont programu';
                    }
                    return {
                        one: `${count} karta z niestandardowym kontem`,
                        few: `${count} karty z niestandardowymi kontami`,
                        many: `${count} kart z niestandardowymi kontami`,
                        other: `${count} karty z niestandardowymi kontami`,
                    };
                },
            },
            paymentMethod: {
                label: 'Metoda płatności',
                description: 'Wybierz metodę płatności dla faktur zakupu, aby Dynamics 365 Business Central mógł uzgodnić je z Twoim bankiem.',
            },
            noBankAccountsFound: 'Nie znaleziono kont bankowych',
            noBankAccountsFoundDescription: 'Dodaj konta bankowe w Dynamics 365 Business Central i ponownie zsynchronizuj połączenie',
            noPaymentMethodsFound: 'Nie znaleziono metod płatności',
            noPaymentMethodsFoundDescription: 'Dodaj metody płatności w Dynamics 365 Business Central i ponownie zsynchronizuj połączenie',
            advanced: {
                autoSyncDescription: 'Synchronizuj Dynamics 365 Business Central i Expensify automatycznie, każdego dnia. Raporty synchronizują się w czasie rzeczywistym.',
                accountingMethods: {
                    label: 'Metoda eksportu',
                    description: 'Wybierz, kiedy eksportować wydatki.',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Memoria',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Gotówka',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po ostatecznym zatwierdzeniu',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Wydatki z własnej kieszeni zostaną wyeksportowane po opłaceniu',
                    },
                },
                postingMode: {
                    label: 'Tryb księgowania',
                    description: 'Wybierz, czy zapisy mają być księgowane automatycznie, czy najpierw wymagają ręcznej weryfikacji.',
                    note: 'Uwaga: Expensify księguje każdy otwarty dziennik w partii dziennika głównego wybranej na stronie Expensify Setup w Business Central, a nie tylko te, które samo utworzyło. Używaj partii tylko dla Expensify.',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: 'Utwórz i zaksięguj',
                            description: 'Automatycznie księguj zapisy w księdze głównej podczas eksportu',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: 'Tylko utwórz',
                            description: 'Ręcznie księguj zapisy w Dynamics 365 Business Central po eksporcie',
                        },
                    },
                },
                autoCreateEntities: 'Automatycznie twórz pracowników/dostawców',
                exportToNextOpenPeriod: 'Eksportuj do następnego otwartego okresu',
                exportToNextOpenPeriodDescription: 'Gdy raport ma datę w zamkniętym okresie w Dynamics 365 Business Central, zostanie wyeksportowany do następnego otwartego okresu.',
                syncReimbursedReports: 'Synchronizuj rozliczone raporty',
                syncReimbursedReportsDescription: 'Gdy raport zostanie opłacony przez ACH, w tym koncie zostanie wygenerowany wiersz dziennika ogólnego.',
                reimbursementBankAccount: {
                    label: 'Rachunek bankowy do płatności',
                    description: 'Wybierz, z którego konta chcesz opłacać rachunki, a my utworzymy płatność w Dynamics 365 Business Central.',
                },
                syncExpensifyCardSettlements: 'Synchronizuj rozliczenia Karty Expensify',
                settlementsBankAccount: {
                    label: 'Rachunek rozliczeniowy Karty Expensify',
                    description: 'Wybierz swoje konto rozliczeniowe, a my utworzymy płatność w Dynamics 365 Business Central.',
                },
            },
            accountsDescription: 'Twoje konta Dynamics 365 Business Central zostaną zaimportowane jako kategorie.',
            dimensionsImportAsTags: 'Wszystkie wymiary z Dynamics 365 Business Central są importowane jako tagi',
            customers: 'Klienci',
            projects: 'Projekty',
            projectsAndCustomersCannotBeEnabled: 'Nie można włączyć projektów i klientów',
            projectsAndCustomersCannotBeEnabledDescription: 'Projekty i klienci mogą być włączone tylko wtedy, gdy opcja eksportu to „Faktura zakupu”',
            enableNewCategoriesDescription: 'Nowe konta Dynamics 365 Business Central będą dostępne jako kategorie.',
        },
        count: {
            workspace: 'Przestrzeń robocza',
            importDescription: 'Wybierz, które konfiguracje kodowania zaimportować z COUNT.',
            accountTypesDescription: 'Twoje aktywne konta wydatków COUNT zostaną zaimportowane jako kategorie.',
            enableNewAccountsTitle: 'Włącz nowo zaimportowane konta',
            enableNewAccountsDescription: 'Nowe konta COUNT będą dostępne jako kategorie.',
            tagGroupsImport: 'Grupy tagów COUNT, które włączysz, są importowane jako tagi',
            exportDescription: 'Skonfiguruj sposób eksportu danych z Expensify do COUNT.',
            exportReimbursable: {
                label: 'Eksportuj refundowane wydatki jako',
                value: 'Faktury od dostawców',
            },
            exportDate: {
                label: 'Data faktury od dostawcy',
                description: 'Użyj tej daty podczas eksportowania raportów do COUNT.',
                values: {
                    LAST_EXPENSE: {
                        label: 'Data ostatniego wydatku',
                        description: 'Data najnowszego wydatku w raporcie.',
                    },
                    REPORT_EXPORTED: {
                        label: 'Data eksportu',
                        description: 'Data wyeksportowania raportu do COUNT.',
                    },
                    REPORT_SUBMITTED: {
                        label: 'Data przesłania',
                        description: 'Data wysłania raportu do zatwierdzenia.',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Domyślny dostawca dla wszystkich firmowych kart',
                description: 'Wybierz domyślnego dostawcę COUNT dla wydatków, które nie pasują automatycznie.',
            },
            companyCardAccount: {
                label: 'Konto karty firmowej',
                description: 'Wybierz miejsce eksportu transakcji z kart firmowych.',
            },
            noVendorsFound: 'Nie znaleziono dostawców',
            noVendorsFoundDescription: 'Dodaj proszę dostawców w COUNT i zsynchronizuj połączenie ponownie',
            noAccountsFound: 'Nie znaleziono kont',
            noAccountsFoundDescription: 'Dodaj proszę rachunki bankowe lub karty kredytowe w COUNT i zsynchronizuj połączenie ponownie',
            cardFeedsWithBankFeed:
                'Włącz pobieranie danych kart firmowych, które mają już połączenie bankowe w COUNT. Ich wydatki są eksportowane jako potwierdzenia wydatków, a pozostałe jako transakcje.',
        },
    },
    getAssistancePage: {
        title: 'Uzyskaj pomoc',
        subtitle: 'Jesteśmy tu, aby torować Ci drogę do wielkości!',
        description: 'Wybierz jedną z poniższych opcji pomocy:',
        chatWithConcierge: 'Czat z Concierge',
        scheduleSetupCall: 'Umów rozmowę wdrożeniową',
        scheduleACall: 'Zaplanuj rozmowę',
        questionMarkButtonTooltip: 'Uzyskaj pomoc od naszego zespołu',
        exploreHelpDocs: 'Przeglądaj centrum pomocy',
        registerForWebinar: 'Webinar',
        onboardingHelp: 'Pomoc przy wdrażaniu',
    },
    emojiPicker: {
        skinTonePickerLabel: 'Zmień domyślny odcień skóry',
        headers: {
            frequentlyUsed: 'Często używane',
            smileysAndEmotion: 'Emotikony i emocje',
            peopleAndBody: 'Ludzie i ciało',
            animalsAndNature: 'Zwierzęta i przyroda',
            foodAndDrink: 'Jedzenie i napoje',
            travelAndPlaces: 'Podróże i miejsca',
            activities: 'Aktywności',
            objects: 'Obiekty',
            symbols: 'Symbole',
            flags: 'Flagi',
        },
        emojiNotSelected: 'Nie wybrano emotikony',
    },
    newRoomPage: {
        newRoom: 'Nowy pokój',
        groupName: 'Nazwa grupy',
        roomName: 'Nazwa pokoju',
        visibility: 'Widoczność',
        restrictedDescription: 'Osoby w Twojej przestrzeni roboczej mogą znaleźć ten pokój',
        privateDescription: 'Osoby zaproszone do tego pokoju mogą go znaleźć',
        publicDescription: 'Każdy może znaleźć ten pokój',
        public_announceDescription: 'Każdy może znaleźć ten pokój',
        createRoom: 'Utwórz pokój',
        roomAlreadyExistsError: 'Pokój o tej nazwie już istnieje',
        roomNameReservedError: (reservedName: string) => `${reservedName} to domyślny pokój we wszystkich przestrzeniach roboczych. Wybierz inną nazwę.`,
        roomNameInvalidError: 'Nazwy pokojów mogą zawierać tylko małe litery, cyfry i łączniki',
        pleaseEnterRoomName: 'Wprowadź nazwę pokoju',
        pleaseSelectWorkspace: 'Wybierz przestrzeń roboczą',
        renamedRoomAction: (oldName: string, newName: string, isExpenseReport: boolean, actorName?: string) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}zmieniono nazwę na „${newName}” (wcześniej „${oldName}”)` : `${actor} zmienił(a) nazwę tego pokoju na „${newName}” (wcześniej „${oldName}”)`;
        },
        roomRenamedTo: (newName: string) => `Pokój zmieniono na ${newName}`,
        social: 'społeczny',
        selectAWorkspace: 'Wybierz przestrzeń roboczą',
        growlMessageOnRenameError: 'Nie można zmienić nazwy pokoju w przestrzeni roboczej. Sprawdź połączenie i spróbuj ponownie.',
        visibilityOptions: {
            restricted: 'Przestrzeń robocza',
            private: 'Prywatne',
            public: 'Public',
            public_announce: 'Publiczne ogłoszenie',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: 'Przekaż i zamknij',
        submitAndApprove: 'Prześlij i zatwierdź',
        advanced: 'ZAAWANSOWANE',
        dynamicExternal: 'DYNAMIC_EXTERNAL',
        smartReport: 'SMARTREPORT',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `ustaw domyślne firmowe konto bankowe na „${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}”`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `usunął domyślne firmowe konto bankowe „${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}”`,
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
            `zmieniono domyślne firmowe konto bankowe na „${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}” (wcześniej „${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber}”)`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `zmieniono adres firmy na „${newAddress}” (poprzednio „${previousAddress}”)` : `ustaw adres firmy na „${newAddress}”`,
        addApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `dodano ${approverName} (${approverEmail}) jako osobę zatwierdzającą dla pola ${field} „${name}”`,
        deleteApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `usunięto ${approverName} (${approverEmail}) jako osobę zatwierdzającą dla pola ${field} „${name}”`,
        updateApprovalRule: (field: string, name: string, newApproverEmail: string, newApproverName: string | undefined, oldApproverEmail: string, oldApproverName: string | undefined) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);
            return `zmieniono akceptującego dla pola ${field} „${name}” na ${formatApprover(newApproverName, newApproverEmail)} (wcześniej ${formatApprover(oldApproverName, oldApproverEmail)})`;
        },
        addCategory: (categoryName: string) => `dodano kategorię „${categoryName}”`,
        deleteCategory: (categoryName: string) => `usunięto kategorię „${categoryName}”`,
        updateCategory: (categoryName: string, oldValue: boolean) => `${oldValue ? 'wyłączone' : 'włączone'} kategorię „${categoryName}”`,
        updateCategoryPayrollCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `dodano kod płacowy „${newValue}” do kategorii „${categoryName}”`;
            }
            if (!newValue && oldValue) {
                return `usunięto kod płacowy „${oldValue}” z kategorii „${categoryName}”`;
            }
            return `zmienił(a) kod płacowy kategorii „${categoryName}” na „${newValue}” (wcześniej „${oldValue}”)`;
        },
        updateCategoryGLCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `dodano kod KG „${newValue}” do kategorii „${categoryName}”`;
            }
            if (!newValue && oldValue) {
                return `usunął(-ę) kod GL „${oldValue}” z kategorii „${categoryName}”`;
            }
            return `zmienił(a) kod GL kategorii „${categoryName}” na „${newValue}” (wcześniej „${oldValue}”)`;
        },
        updateAreCommentsRequired: (categoryName: string, oldValue: boolean) => {
            return `zmienił opis kategorii „${categoryName}” na ${!oldValue ? 'wymagane' : 'niewymagane'} (wcześniej ${!oldValue ? 'niewymagane' : 'wymagane'})`;
        },
        updateCategoryMaxExpenseAmount: (categoryName: string, newAmount?: string, oldAmount?: string) => {
            if (newAmount && !oldAmount) {
                return `dodano maksymalną kwotę ${newAmount} do kategorii „${categoryName}”`;
            }
            if (oldAmount && !newAmount) {
                return `usunął(-ę) maksymalną kwotę ${oldAmount} z kategorii „${categoryName}”`;
            }
            return `zmieniono maksymalną kwotę dla kategorii „${categoryName}” na ${newAmount} (wcześniej ${oldAmount})`;
        },
        updateCategoryExpenseLimitType: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `dodano typ limitu ${newValue} do kategorii „${categoryName}”`;
            }
            return `zmienił(a) typ limitu kategorii „${categoryName}” na ${newValue} (wcześniej ${oldValue})`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `zaktualizowano kategorię „${categoryName}”, zmieniając paragony na ${newValue}`;
            }
            return `zmieniono kategorię „${categoryName}” na ${newValue} (wcześniej ${oldValue})`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName: string, oldValue: string | undefined, newValue: string) => {
            if (!oldValue) {
                return `zaktualizowano kategorię „${categoryName}”, zmieniając Pozycjonowane paragony na ${newValue}`;
            }
            return `zmienił(a) pozycjonowanie paragonów dla kategorii „${categoryName}” na ${newValue} (wcześniej ${oldValue})`;
        },
        setCategoryName: (oldName: string, newName: string) => `zmieniono nazwę kategorii „${oldName}” na „${newName}”`,
        setCategoryVisibility: (members: string, categories: string) => `ustawiono, aby ${members} widzieli tylko ${categories}`,
        changedCategoryVisibility: (members: string, categories: string) => `zmienił(a) ustawienia, aby ${members} widzieli tylko ${categories}`,
        clearedCategoryVisibility: (members: string) => `zmieniono uprawnienia ${members}, aby widzieli wszystkie kategorie`,
        quotedCategoryName: (categoryName: string) => `„${categoryName}”`,
        oneCategory: (categoryName: string) => `kategorię ${categoryName}`,
        someCategories: (categoryList: string) => `${categoryList} kategorie`,
        everyone: 'wszyscy',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 kategorię',
            few: `${count} kategorie`,
            many: `${count} kategorii`,
            other: `${count} kategorii`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 członek',
            few: `${count} członków`,
            many: `${count} członków`,
            other: `${count} członków`,
        }),
        categoryVisibilityCategoriesList: (categoryList: string) => `Kategorie: ${categoryList}`,
        categoryVisibilityMembersList: (memberList: string) => `Członkowie: ${memberList}`,
        categoryVisibilityReasonDeleted: ', ponieważ ich jedyna kategoria została usunięta. Zaktualizuj w razie potrzeby widoczność ich kategorii.',
        categoryVisibilityReasonDisabled: ', ponieważ ich jedyna kategoria została wyłączona. Zaktualizuj widoczność ich kategorii, jeśli to konieczne.',
        updatedDescriptionHint: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!newValue) {
                return `usunięto podpowiedź opisu „${oldValue}” z kategorii „${categoryName}”`;
            }
            return !oldValue
                ? `dodano podpowiedź opisu „${newValue}” do kategorii „${categoryName}”`
                : `zmienił(-a) podpowiedź opisu kategorii „${categoryName}” na „${newValue}” (wcześniej „${oldValue}”)`;
        },
        updateTagListName: (oldName: string, newName: string) => `zmienił nazwę listy tagów na „${newName}” (poprzednio „${oldName}”)`,
        addTag: (tagListName: string, tagName?: string) => `dodano znacznik „${tagName}” do listy „${tagListName}”`,
        updateTagName: (tagListName: string, newName: string, oldName: string) => `zaktualizowano listę znaczników „${tagListName}”, zmieniając znacznik „${oldName}” na „${newName}”`,
        updateTagEnabled: (tagListName: string, tagName?: string, enabled?: boolean) => `${enabled ? 'włączone' : 'Wyłączone'} tag "${tagName}" na liście "${tagListName}"`,
        deleteTag: (tagListName: string, tagName?: string) => `usunięto tag „${tagName}” z listy „${tagListName}”`,
        deleteMultipleTags: (count?: string, tagListName?: string) => `usunięto tagi „${count}” z listy „${tagListName}”`,
        updateTag: (tagListName: string, newValue: string, tagName: string, updatedField: string, oldValue?: string) => {
            if (oldValue) {
                return `zaktualizowano znacznik „${tagName}” na liście „${tagListName}”, zmieniając ${updatedField} na „${newValue}” (wcześniej „${oldValue}”)`;
            }
            return `zaktualizowano znacznik „${tagName}” na liście „${tagListName}”, dodając ${updatedField} o wartości „${newValue}”`;
        },
        updateCustomUnit: (customUnitName: string, newValue: string, oldValue: string, updatedField: string) =>
            `zmienił(a) ${updatedField} jednostki ${customUnitName} na „${newValue}” (wcześniej „${oldValue}”)`,
        updateCustomUnitTaxEnabled: (newValue: boolean) => `${newValue ? 'włączone' : 'wyłączone'} śledzenie podatku dla stawek za dystans`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `dodano stawkę jednostki niestandardowej ${customUnitName} „${rateName}”`,
        updatedCustomUnitRate: (customUnitName: string, customUnitRateName: string, updatedField: string, newValue: string, oldValue: string) =>
            `zmienił(a) stawkę ${customUnitName} ${updatedField} „${customUnitRateName}” na „${newValue}” (wcześniej „${oldValue}”)`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `zmienił(a) stawkę podatku w stawce za dystans „${customUnitRateName}” na „${newTaxRate}” (wcześniej „${oldTaxRate}”)`;
            }
            return `dodał(a) stawkę podatku „${newTaxRate}” do stawki za dystans „${customUnitRateName}”`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName: string, newValue: number, oldValue?: number) => {
            if (oldValue !== undefined) {
                return `zmienił zwrotną część podatku w stawce za dystans „${customUnitRateName}” na „${newValue}%” (wcześniej „${oldValue}%”)`;
            }
            return `dodano odzyskiwalną część podatku w wysokości „${newValue}%” do stawki za dystans „${customUnitRateName}”`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `zmienił nazwę stawki ${customUnitName} z „${oldValue}” na „${newValue}”`,
        updatedCustomUnitRateEnabled: (customUnitName: string, customUnitRateName: string, newValue: boolean) => {
            return `${newValue ? 'włączone' : 'wyłączone'} stawkę jednostki niestandardowej ${customUnitName} „${customUnitRateName}”`;
        },
        deleteCustomUnitRate: (customUnitName: string, rateName: string) => `usunięto stawkę „${rateName}” jednostki „${customUnitName}”`,
        updateReportFieldDefaultValue: (defaultValue?: string, fieldName?: string) => `ustaw domyślną wartość pola raportu „${fieldName}” na „${defaultValue}”`,
        addedReportFieldOption: (fieldName: string, optionName: string) => `dodano opcję „${optionName}” do pola raportu „${fieldName}”`,
        removedReportFieldOption: (fieldName: string, optionName: string) => `usunął opcję „${optionName}” z pola raportu „${fieldName}”`,
        updateReportFieldOptionDisabled: (fieldName: string, optionName: string, optionEnabled: boolean) =>
            `${optionEnabled ? 'włączone' : 'wyłączone'} opcję „${optionName}” dla pola raportu „${fieldName}”`,
        updateReportFieldAllOptionsDisabled: (fieldName: string, optionName: string, allEnabled: boolean, toggledOptionsCount?: number) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? 'włączone' : 'wyłączone'} wszystkie opcje dla pola raportu „${fieldName}”`;
            }
            return `${allEnabled ? 'włączone' : 'wyłączone'} opcję „${optionName}” dla pola raportu „${fieldName}”, ustawiając wszystkie opcje jako ${allEnabled ? 'włączone' : 'wyłączone'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `usunięto pole raportu ${fieldType} „${fieldName}”`,
        preventSelfApproval: (oldValue: string, newValue: string) =>
            `zaktualizowano „Zapobiegaj samodzielnemu zatwierdzaniu” na „${newValue === 'true' ? 'Włączone' : 'Wyłączone'}” (wcześniej „${oldValue === 'true' ? 'Włączone' : 'Wyłączone'}”)`,
        updateSecondSemiMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `ustawiono drugi termin przesyłania raportu przy przesyłaniu dwa razy w miesiącu na „${newValue}”`;
            }
            return `zaktualizowano drugi termin przesyłania raportu przy przesyłaniu dwa razy w miesiącu na „${newValue}” (wcześniej „${oldValue}”)`;
        },
        updateMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `ustaw miesięczną datę przesyłania raportu na „${newValue}”`;
            }
            return `zaktualizowano termin przesyłania comiesięcznego raportu na „${newValue}” (wcześniej „${oldValue}”)`;
        },
        updateDefaultBillable: (oldValue: string, newValue: string) => `zaktualizowano „Refakturowanie wydatków klientom” na „${newValue}” (wcześniej „${oldValue}”)`,
        updateDefaultReimbursable: (oldValue: string, newValue: string) => `zaktualizowano „Domyślne wydatki gotówkowe” na „${newValue}” (wcześniej „${oldValue}”)`,
        updateDefaultTitleEnforced: (value: boolean) => `włączył(-a) „Wymuszanie domyślnych tytułów raportów” ${value ? 'włączone' : 'wyłączone'}`,
        changedCustomReportNameFormula: (oldValue: string, newValue: string) => `zmieniono formułę nazwy raportu niestandardowego na „${newValue}” (wcześniej „${oldValue}”)`,
        renamedWorkspaceNameAction: (oldName: string, newName: string) => `zaktualizowano nazwę tego obszaru roboczego na „${newName}” (wcześniej „${oldName}”)`,
        updateWorkspaceDescription: (newDescription: string, oldDescription: string) =>
            !oldDescription ? `ustaw opis tego obszaru roboczego na „${newDescription}”` : `zaktualizowano opis tego workspace’u na „${newDescription}” (wcześniej „${oldDescription}”)`,
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join('i');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} and ${submittersNames.at(-1)}`;
            }
            return {
                one: `usunął Cię z procesu zatwierdzania ${joinedNames} i czatu wydatków. Wcześniej przesłane raporty pozostaną dostępne do zatwierdzenia w Twojej skrzynce odbiorczej.`,
                other: `usunął(-ę) Cię z obiegów akceptacji i czatów kosztowych użytkownika ${joinedNames}. Wcześniej przesłane raporty pozostaną dostępne do zatwierdzenia w Twojej skrzynce odbiorczej.`,
            };
        },
        demotedFromWorkspace: (policyName: string, oldRole: string, newRole: string) =>
            `zaktualizowano Twoją rolę w ${policyName} z ${oldRole} na ${newRole}. Zostałeś usunięty ze wszystkich czatów wydatków osób rozliczających się, z wyjątkiem własnego czatu.`,
        updatedWorkspaceCurrencyAction: (oldCurrency: string, newCurrency: string) => `zaktualizowano domyślną walutę na ${newCurrency} (wcześniej ${oldCurrency})`,
        updatedWorkspaceFrequencyAction: (oldFrequency: string, newFrequency: string) =>
            `zaktualizowano częstotliwość automatycznego raportowania na „${newFrequency}” (poprzednio „${oldFrequency}”)`,
        updateApprovalMode: (newValue: string, oldValue?: string) => `zaktualizowano tryb zatwierdzania na „${newValue}” (wcześniej „${oldValue}”)`,
        archivedWorkspace: 'zarchiwizował(-a) ten workspace',
        unarchivedWorkspace: 'przywrócono to miejsce pracy z archiwum',
        upgradedWorkspace: 'zaktualizowano ten workspace do planu Control',
        forcedCorporateUpgrade: `Ta przestrzeń robocza została zaktualizowana do planu Control. Kliknij <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">tutaj</a>, aby uzyskać więcej informacji.`,
        downgradedWorkspace: 'zmniejszono plan tego workspace’u do Collect',
        updatedAuditRate: (oldAuditRate: number, newAuditRate: number) =>
            `zmienił(a) odsetek raportów losowo kierowanych do ręcznej akceptacji na ${Math.round(newAuditRate * 100)}% (wcześniej ${Math.round(oldAuditRate * 100)}%)`,
        updatedManualApprovalThreshold: (oldLimit: string, newLimit: string) => `zmienił(a) ręczny limit zatwierdzania dla wszystkich wydatków na ${newLimit} (wcześniej ${oldLimit})`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? 'włączone' : 'wyłączone'} kategorie`;
                case 'tags':
                    return `${enabled ? 'włączone' : 'wyłączone'} tagi`;
                case 'workflows':
                    return `${enabled ? 'włączone' : 'wyłączone'} procesy pracy`;
                case 'distance rates':
                    return `Stawki za przejazdy ${enabled ? 'włączone' : 'wyłączone'}`;
                case 'accounting':
                    return `${enabled ? 'włączone' : 'wyłączone'} księgowość`;
                case 'Expensify Cards':
                    return `${enabled ? 'włączone' : 'wyłączone'} Karty Expensify`;
                case 'travel invoicing':
                    return `${enabled ? 'włączone' : 'wyłączone'} Zbiorcze rozliczanie podróży`;
                case 'company cards':
                    return `${enabled ? 'włączone' : 'wyłączone'} karty firmowe`;
                case 'invoicing':
                    return `Wystawianie faktur ${enabled ? 'włączone' : 'wyłączone'}`;
                case 'per diem':
                    return `${enabled ? 'włączone' : 'wyłączone'} diety dzienne`;
                case 'receipt partners':
                    return `${enabled ? 'włączone' : 'wyłączone'} paragonów partnerów`;
                case 'rules':
                    return `${enabled ? 'włączone' : 'wyłączone'} reguły`;
                case 'tax tracking':
                    return `śledzenie podatków ${enabled ? 'włączone' : 'wyłączone'}`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? 'włączono' : 'wyłączone'} wymagają GPS lub wprowadzenia na mapie dla stawek za przejazd`;
                default:
                    return `${enabled ? 'włączone' : 'wyłączone'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `Śledzenie uczestników ${enabled ? 'włączone' : 'wyłączone'}`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? 'włączone' : 'wyłączone'} automatycznie opłaconych zatwierdzonych raportów`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `ustaw próg automatycznych płatności zatwierdzonych raportów na „${newLimit}”`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) =>
            `zmieniono próg automatycznej akceptacji raportów do „${newLimit}” (wcześniej „${oldLimit}”)`,
        removedAutoPayApprovedReportsLimit: 'usunął próg automatycznego opłacania zatwierdzonych raportów',
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover ? `zmienił(a) domyślnego zatwierdzającego na ${newApprover} (wcześniej ${previousApprover})` : `zmieniono domyślnego akceptującego na ${newApprover}`,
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
            let text = `zmienił(a) proces zatwierdzania dla ${members}, aby przesyłać raporty do ${approver}`;
            if (wasDefaultApprover && previousApprover) {
                text += `(wcześniej domyślny zatwierdzający ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(wcześniej domyślny akceptujący)';
            } else if (previousApprover) {
                text += `(wcześniej ${previousApprover})`;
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
                ? `zmienił(a) proces akceptacji dla ${members}, aby wysyłali raporty do domyślnego akceptującego ${approver}`
                : `zmienił(a) proces zatwierdzania dla ${members}, aby wysyłali raporty do domyślnego zatwierdzającego`;
            if (wasDefaultApprover && previousApprover) {
                text += `(wcześniej domyślny zatwierdzający ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(wcześniej domyślny akceptujący)';
            } else if (previousApprover) {
                text += `(wcześniej ${previousApprover})`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `zmienił(a) obieg akceptacji dla ${approver}, aby przekazywać zatwierdzone raporty do ${forwardsTo} (wcześniej przekazywane do ${previousForwardsTo})`
                : `zmienił(a) proces zatwierdzania dla ${approver}, aby przekazywać zatwierdzone raporty do ${forwardsTo} (wcześniej raporty ostatecznie zatwierdzone)`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `zmienił(a) proces zatwierdzania dla ${approver}, aby zatrzymać przekazywanie zatwierdzonych raportów (wcześniej przekazywane do ${previousForwardsTo})`
                : `zmienił(a) proces zatwierdzania dla ${approver}, aby zatrzymać przekazywanie zatwierdzonych raportów`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `zmieniono nazwę firmy na fakturze na „${newValue}” (poprzednio „${oldValue}”)` : `ustaw nazwę firmy na fakturze na „${newValue}”`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `zmienił(a) firmową stronę internetową faktury na „${newValue}” (poprzednio „${oldValue}”)` : `ustawiono firmową stronę internetową na fakturze na „${newValue}”`,
        changedReimburser: (newReimburser: string, previousReimburser?: string) =>
            previousReimburser
                ? `zmienił(a) upoważnioną osobę zwracającą wydatki na „${newReimburser}” (wcześniej „${previousReimburser}”)`
                : `zmienił(a) upoważnionego płatnika na „${newReimburser}”`,
        updateReimbursementEnabled: (enabled: boolean) => `${enabled ? 'włączone' : 'wyłączone'} zwrotów kosztów`,
        updateCustomTaxName: (oldName: string, newName: string) => `zmieniono niestandardową nazwę podatku na „${newName}" (poprzednio „${oldName}")`,
        updateCurrencyDefaultTax: (oldName: string, newName: string) => `zmienił domyślną stawkę podatku waluty w przestrzeni roboczej na „${newName}" (wcześniej „${oldName}")`,
        updateForeignCurrencyDefaultTax: (oldName: string, newName: string) => `zmieniono domyślną stawkę podatku dla obcej waluty na „${newName}" (wcześniej „${oldName}")`,
        addTax: (taxName: string) => `dodano podatek „${taxName}”`,
        deleteTax: (taxName: string) => `usunął(-ę) podatek „${taxName}”`,
        updateTax: (oldValue?: string | boolean | number, taxName?: string, updatedField?: string, newValue?: string | boolean | number) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `zmieniono nazwę podatku z „${oldValue}” na „${newValue}”`;
                }
                case 'code': {
                    return `zmienił(a) kod podatkowy dla „${taxName}” z „${oldValue}” na „${newValue}”`;
                }
                case 'rate': {
                    return `zmienił(a) stawkę podatku dla „${taxName}” z „${oldValue}” na „${newValue}”`;
                }
                case 'enabled': {
                    return `${oldValue ? 'wyłączone' : 'włączone'} podatek „${taxName}”`;
                }
                default: {
                    return '';
                }
            }
        },
        setReceiptRequiredAmount: (newValue: string) => `ustaw wymaganą kwotę paragonu na „${newValue}”`,
        changedReceiptRequiredAmount: (oldValue: string, newValue: string) => `zmienił(a) wymaganą kwotę paragonu na „${newValue}” (wcześniej „${oldValue}”)`,
        removedReceiptRequiredAmount: (oldValue: string) => `usunięto wymagany limit paragonu (wcześniej „${oldValue}”)`,
        setItemizedReceiptRequiredAmount: (newValue: string) => `ustaw wymaganą kwotę z wyszczególnionego paragonu na „${newValue}”`,
        changedItemizedReceiptRequiredAmount: (oldValue: string, newValue: string) => `zmienił wymaganą kwotę za zindeksowany paragon na „${newValue}” (wcześniej „${oldValue}”)`,
        removedItemizedReceiptRequiredAmount: (oldValue: string) => `usunięto wymaganą kwotę z rozbitego paragonu (wcześniej „${oldValue}”)`,
        setMaxExpenseAmount: (newValue: string) => `ustaw maksymalną kwotę wydatku na „${newValue}”`,
        changedMaxExpenseAmount: (oldValue: string, newValue: string) => `zmieniono maksymalną kwotę wydatku na „${newValue}” (wcześniej „${oldValue}”)`,
        removedMaxExpenseAmount: (oldValue: string) => `usunięto maksymalną kwotę wydatku (wcześniej „${oldValue}”)`,
        setMaxExpenseAge: (newValue: string) => `ustaw maksymalny wiek wydatku na „${newValue}” dni`,
        changedMaxExpenseAge: (oldValue: string, newValue: string) => `zmieniono maksymalny wiek wydatku na „${newValue}” dni (wcześniej „${oldValue}”)`,
        removedMaxExpenseAge: (oldValue: string) => `usunięto maksymalny wiek wydatku (wcześniej „${oldValue}” dni)`,
        updateCategories: (count: number) => `zaktualizowano ${count} kategorie`,
        updateTagList: (tagListName: string) => `zaktualizowano tagi na liście „${tagListName}”`,
        updateTagListRequired: (tagListsName: string, isRequired: boolean) => `zmieniono listę tagów „${tagListsName}” na ${isRequired ? 'wymagane' : 'niewymagane'}`,
        importTags: 'zaimportowano tagi z arkusza kalkulacyjnego',
        deletedAllTags: 'usunął(-ę) wszystkie tagi',
        updateCustomUnitDefaultCategory: (customUnitName: string, newValue?: string, oldValue?: string) =>
            `zmienił(a) domyślną kategorię jednostki ${customUnitName} na „${newValue}” ${oldValue ? `(uprzednio „${oldValue}”)` : ''}`,
        importCustomUnitRates: (customUnitName: string) => `zaimportowano stawki dla niestandardowej jednostki „${customUnitName}”`,
        updateCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, customUnitSubRateName: string, oldValue: string, newValue: string, updatedField: string) =>
            `zmieniono stawkę „${customUnitName}” stawka „${customUnitRateName}” stawka podrzędna „${customUnitSubRateName}” ${updatedField} na „${newValue}” (wcześniej „${oldValue}”)`,
        removedCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, removedSubRateName: string) =>
            `usunięto stawkę „${customUnitName}” o nazwie „${customUnitRateName}” i podstawkę „${removedSubRateName}”`,
        addBudget: (frequency: string, entityName: string, entityType: string, shared?: string, individual?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `z progiem powiadomień wynoszącym „${notificationThreshold}%”` : '';
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `dodano ${frequency} indywidualny budżet „${individual}” oraz ${frequency} współdzielony budżet „${shared}”${thresholdSuffix} do ${entityType} „${entityName}”`;
            }
            if (typeof individual !== 'undefined') {
                return `dodano ${frequency} indywidualny budżet „${individual}”${thresholdSuffix} do ${entityType} „${entityName}”`;
            }
            return `dodano ${frequency} współdzielony budżet „${shared}”${thresholdSuffix} do ${entityType} „${entityName}”`;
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
                changesList.push(`zmieniono częstotliwość budżetu na „${newFrequency}” (wcześniej „${oldFrequency}”)`);
            }
            if (sharedChanged) {
                changesList.push(`zmieniono łączny budżet przestrzeni roboczej na „${newShared}” (wcześniej „${oldShared}”)`);
            }
            if (individualChanged) {
                changesList.push(`zmieniono indywidualny budżet na „${newIndividual}” (wcześniej „${oldIndividual}”)`);
            }
            if (thresholdChanged) {
                changesList.push(`zmieniono próg powiadomień na „${newNotificationThreshold}%” (wcześniej „${oldNotificationThreshold}%”)`);
            }
            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `zaktualizowano budżet dla ${entityType} „${entityName}”`;
            }
            if (changesList.length === 1) {
                if (frequencyChanged) {
                    return `zmieniono częstotliwość budżetu dla ${entityType} „${entityName}” na „${newFrequency}” (wcześniej „${oldFrequency}”)`;
                }
                if (sharedChanged) {
                    return `zmieniono łączny budżet przestrzeni roboczej dla ${entityType} „${entityName}” na „${newShared}” (wcześniej „${oldShared}”)`;
                }
                if (individualChanged) {
                    return `zmieniono indywidualny budżet dla ${entityType} „${entityName}” na „${newIndividual}” (wcześniej „${oldIndividual}”)`;
                }
                return `zmieniono próg powiadomień dla ${entityType} „${entityName}” na „${newNotificationThreshold}%” (wcześniej „${oldNotificationThreshold}%”)`;
            }
            return `zaktualizowano budżet dla ${entityType} „${entityName}”: ${changesList.join('; ')}`;
        },
        deleteBudget: (entityType: string, entityName: string, frequency?: string, individual?: string, shared?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `z progiem powiadomień wynoszącym „${notificationThreshold}%”` : '';
            if (shared && individual) {
                return `usunięto ${frequency} współdzielony budżet „${shared}” oraz indywidualny budżet „${individual}”${thresholdSuffix} z ${entityType} „${entityName}”`;
            }
            if (shared) {
                return `usunięto ${frequency} współdzielony budżet „${shared}”${thresholdSuffix} z ${entityType} „${entityName}”`;
            }
            if (individual) {
                return `usunięto ${frequency} indywidualny budżet „${individual}”${thresholdSuffix} z ${entityType} „${entityName}”`;
            }
            return `usunięto budżet z ${entityType} „${entityName}”`;
        },
        updatedTimeEnabled: (enabled?: boolean) => {
            return `${enabled ? 'włączone' : 'wyłączone'} śledzenie czasu`;
        },
        updatedTimeRate: (newRate?: string, oldRate?: string) => {
            return `zmieniono stawkę godzinową na „${newRate}” (wcześniej „${oldRate}”)`;
        },
        addedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `dodano „${prohibitedExpense}” do zabronionych wydatków`,
        removedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `usunięto „${prohibitedExpense}” z wydatków zabronionych`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `dodał(a) lokalizację biura „${name}” (${address})`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `zmienił(a) nazwę lokalizacji biura z „${oldName}” na „${newName}”`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `zmienił(a) adres lokalizacji biura „${name}” na „${newAddress}” (wcześniej „${oldAddress}”)`,
            setAsPrimary: ({name}: {name: string}) => `ustaw lokalizację biura „${name}” jako główną`,
            setCompanyAddressAsPrimary: 'ustaw firmowy adres jako główny',
            removed: ({name}: {name: string}) => `usunięto lokalizację biura „${name}”`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `zmienił(-a) lokalizację biura użytkownika ${displayName} na ${officeLocation} (poprzednio ${previousOfficeLocation})`,
            quotedName: ({name}: {name: string}) => `„${name}”`,
            companyAddress: 'adres firmy',
            primaryOffice: 'główne biuro',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `ustaw domyślny tryb pracy na ${arrangement}`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) =>
                `zmienił domyślny tryb pracy na ${arrangement} (wcześniej ${previousArrangement})`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) => `zmienił(-a) wykluczanie dojazdów na stałą odległość na zgłoszenie (wcześniej ${previousMethod})`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) => `zmienił(-a) wykluczanie dojazdów na obliczanie według domu i biura (wcześniej ${previousMethod})`,
            previousMethod: {disabled: 'nie wykluczaj dojazdów', fixedDistance: 'stała odległość na zgłoszenie', homeAndOffice: 'dom i biuro'},
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `ustaw stałe wyłączenie dystansu na ${formattedDistance} na zgłoszenie`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `zmieniono stałe wykluczenie odległości na ${formattedNewDistance} na zgłoszenie (wcześniej ${formattedOldDistance})`,
            disabled: 'wyłączono wykluczanie dojazdów dla stawek za przejechany dystans',
        },
        updatedReimbursementChoice: (newReimbursementChoice: string, oldReimbursementChoice: string) =>
            `zmieniono metodę zwrotu kosztów na „${newReimbursementChoice}” (wcześniej „${oldReimbursementChoice}”)`,
        setAutoJoin: ({enabled}: {enabled: boolean}) => `${enabled ? 'włączone' : 'wyłączone'} wstępna akceptacja próśb o dołączenie do przestrzeni workspace`,
        updatedDefaultTitle: (newDefaultTitle: string, oldDefaultTitle: string) =>
            `zmieniono formułę nazwy niestandardowego raportu na „${newDefaultTitle}” (wcześniej „${oldDefaultTitle}”)`,
        updatedOwnership: (oldOwnerEmail: string, oldOwnerName: string, policyName: string) => `przejął(a) własność ${policyName} od ${oldOwnerName} (${oldOwnerEmail})`,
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
            `Uwaga! Ta przestrzeń robocza ma ${budgetFrequency} budżet w wysokości „${budgetAmount}” dla ${budgetTypeForNotificationMessage} „${budgetName}”. ${userEmail} jest obecnie na poziomie ${approvedReimbursedClosedSpend}, co przekracza ${thresholdPercentage}% budżetu. Jest też ${awaitingApprovalSpend} oczekujące na zatwierdzenie oraz ${unsubmittedSpend}, które nie zostały jeszcze przesłane, co daje łączną kwotę ${totalSpend}.${summaryLink ? `<a href="${summaryLink}">Oto raport</a> ze wszystkimi tymi wydatkami do Twojej dokumentacji!` : ''}`,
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
            `Uwaga! Ta przestrzeń robocza ma ${budgetFrequency} budżet w wysokości „${budgetAmount}” dla ${budgetTypeForNotificationMessage} „${budgetName}”. Obecnie wykorzystano ${approvedReimbursedClosedSpend}, co przekracza ${thresholdPercentage}% budżetu. Dodatkowo ${awaitingApprovalSpend} czeka na zatwierdzenie, a ${unsubmittedSpend} nie zostało jeszcze przesłane, co daje łącznie ${totalSpend}. ${summaryLink ? `<a href="${summaryLink}">Oto raport</a> ze wszystkimi tymi wydatkami do Twoich dokumentów!` : ''}`,
        addedCardFeed: (feedName: string) => `dodano strumień karty „${feedName}”`,
        removedCardFeed: (feedName: string) => `usunięto kanał karty „${feedName}”`,
        renamedCardFeed: (newName: string, oldName: string) => `zmieniono nazwę kanału karty na „${newName}” (wcześniej „${oldName}”)`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `przypisano użytkownikowi ${email} ${feedName ? `„${feedName}" ` : ''}firmową kartę kończącą się na ${cardLastFour}`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `nieprzypisana ${feedName ? `„${feedName}" ` : ''}firmowa karta ${email} kończąca się na ${cardLastFour}`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) =>
            `${enabled ? 'włączone' : 'wyłączone'} posiadaczy karty może usuwać transakcje z karty dla kanału kart „${feedName}”`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `zmienił dzień zakończenia okresu rozliczeniowego dla źródła karty „${feedName}”${newValue ? ` na „${newValue}”` : ''}${previousValue ? ` (wcześniej „${previousValue}”)` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `zmienił(a) ustawienie zwrotu dla kanału kart "${feedName}"${newValue ? ` na "${newValue}"` : ''}${previousValue ? ` (wcześniej "${previousValue}")` : ''}`,
        addedReportField: (fieldType: string, fieldName?: string, defaultValue?: string) =>
            `dodano pole raportu typu ${fieldType} „${fieldName}”${defaultValue ? ` z domyślną wartością „${defaultValue}”` : ''}`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `zmieniono domyślną kategorię wydatków dla „${mccGroupName}” na „${newCategory}” (poprzednio „${oldCategory}”)`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `${enabled ? 'włączone' : 'wyłączone'} wymóg dotyczący zakupów kartą służbową`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) => (title ? `dodał(a) regułę agenta „${title}”: ${prompt}` : `dodano regułę agenta: ${prompt}`),
            updated: ({title, prompt}: {title: string; prompt: string}) => (title ? `zaktualizował(a) regułę agenta „${title}” na: ${prompt}` : `zaktualizowano regułę agenta na: ${prompt}`),
            deleted: ({title}: {title: string}) => (title ? `usunął(-ęła) regułę agenta „${title}”` : 'usunięto regułę agenta'),
        },
        addedRule: 'dodano regułę',
        updatedRule: 'zaktualizowano regułę',
        removedRule: 'usunięto regułę',
        expensifyCardRule: {
            actionVerb: {block: 'zablokowane', allow: 'dozwolone'},
            amountOperator: {over: 'ponad', under: 'pod'},
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `kwoty ${operator} ${amount}`,
            theCard: 'karta',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 karta',
                other: `${count} karty`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` na ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `usunięto regułę wydatków z ${cards}`,
            restrictionVerb: {block: 'zablokuj', allow: 'zezwalaj tylko'},
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) => `zmieniono regułę wydatków z ${fromAction} na ${toAction} na ${cards}`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'zastosowano regułę wydatków do 1 dodatkowej karty',
                    other: `zastosowano regułę wydatków do ${count} dodatkowych kart`,
                }),
                phraseVerb: {added: 'dodano', removed: 'usunięto', changed: 'zmieniono', set: 'ustaw', applied: 'zastosowano'},
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} sprzedawca '${value}'` : `sprzedawca „${value}”`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `„${value}”`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `zmieniono ${adjective} sprzedawcę z „${oldValue}” na „${newValue}”` : `sprzedawcę z „${oldValue}” na „${newValue}”`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) =>
                    adjective !== '' ? `${adjective} kategoria wydatków „${value}”` : `kategoria wydatków „${value}”`,
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `„${value}”`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} kategorię wydatków z „${oldValue}” na „${newValue}”` : `kategorię wydatku z „${oldValue}” na „${newValue}”`,
                bodyMaxAmount: 'maksymalna kwota',
                bodyMaxAmountSet: ({value}: {value: string}) => `maksymalna kwota do ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `maksymalną kwotę z ${oldValue} na ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'zasada wydatków dla 1 dodatkowej karty',
                    other: `zasada wydatków dla ${count} dodatkowych kart`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `zasada wydatków z ${cards}`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${content} na ${cards}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `${content} z ${cards}`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} waluta „${value}”` : `waluta „${value}”`),
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} walutę z „${oldValue}” na „${newValue}”` : `walutę z „${oldValue}” na „${newValue}”`,
                bodyCurrencyRestriction: 'ograniczenie waluty',
            },
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `waluty ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `waluty spoza ${currencies}`,
        },
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `zmienił(a) domyślną stawkę podatku dla kategorii „${categoryName}” na „${newTax}” (wcześniej „${oldTax}”)`,
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `dodano stawkę „${rateName}” w wysokości ${rateValue}`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) =>
            `dodano stawkę „${rateName}” w wysokości ${rateValue}, obowiązującą od ${startDate}`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `dodano stawkę „${rateName}” w wysokości ${rateValue}, obowiązującą do ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `dodano stawkę „${rateName}” w wysokości ${rateValue}, obowiązującą od ${startDate} do ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `, z ${taxReclaimableAmount} podatku do odzyskania w ramach „${taxRateName}”`,
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) =>
            `zaktualizowano stawkę za dystans „${rateName}”, aby obowiązywała ${newDateRange} (wcześniej ${oldDateRange})`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `od ${date}`,
        customUnitRateDateRangeUntilEnd: (date: string) => `do ${date}`,
        customUnitRateDateRangeAllDates: () => `dla wszystkich dat`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano podsumowanie z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano walutę z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano członków z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `skopiowano 1 pole raportu z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `skopiowano ${count} pola raportu z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano ustawienia księgowe z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano ustawienia partnera paragonów z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano ustawienia HR z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `skopiowano 1 kategorię z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `skopiowano ${count} kategorie z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `skopiowano 1 znacznik z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `skopiowano ${count} tagów z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `skopiowano 1 stawkę podatku z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `skopiowano ${count} stawki podatkowe z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano ustawienia śledzenia czasu z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano schematy pracy z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano zasady z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `skopiowano 1 regułę sprzedawcy z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `skopiowano ${count} reguł sprzedawcy z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `skopiowano 1 stawkę za dystans z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `skopiowano ${count} stawki za przejazd z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `skopiowano 1 stawkę ryczałtową z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `skopiowano ${count} stawki diet z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano ustawienia faktur z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `skopiowano ustawienia podróży z <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
        },
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? 'włączone' : 'wyłączone'} automatyczną kategoryzację nowych wydatków`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? 'włączone' : 'wyłączone'} wymóg kategoryzacji wydatków`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? 'włączone' : 'wyłączone'} wymóg tagowania wydatków`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `zaktualizowano ustawienie opłaty za przewalutowanie na „${preferenceLabel}”`,
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `zmienił uczestników kategorii „${categoryName}” na ${newValue ? 'wymagane' : 'niewymagane'} (wcześniej ${newValue ? 'niewymagane' : 'wymagane'})`;
        },
        updatedAutoHarvesting: (enabled: boolean) => `${enabled ? 'włączone' : 'wyłączone'} zgłoszenia`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `zaktualizował(-a) twoją wyświetlaną nazwę na ${newName} (poprzednio „${oldName}”). <a href="${editProfileURL}">Edytuj w swoim profilu</a>`,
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
                ? `zmienił(a) proces zatwierdzania dla ${member}, aby przekazywać raporty powyżej ${limit} do ${approver}`
                : `ustaw proces zatwierdzania dla ${member}, aby przekazywać raporty powyżej ${limit} do ${approver}`;
            if (previousApprover && previousLimit) {
                text += ` (wcześniej przekazywał raporty powyżej ${previousLimit} do ${previousApprover})`;
            } else if (previousApprover) {
                text += ` (wcześniej przekazane do ${previousApprover})`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `zmienił przepływ zatwierdzania dla ${member}, aby przestać przekazywać raporty powyżej ${previousLimit} (wcześniej przekazywane do ${previousApprover})`
                : `zmienił(a) proces akceptacji dla ${member}, żeby przestać przekazywać raporty powyżej ${previousLimit}`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `zmienił obieg akceptacji dla ${member}, aby przekazywać raporty powyżej ${limit} (wcześniej ${previousLimit})`,
        updatedMemberTravelAccess: ({displayName, canUseTravel}: {displayName: string; canUseTravel: boolean}) =>
            canUseTravel ? `włączył(a) rezerwację podróży dla ${displayName}` : `wyłączył(a) rezerwację podróży dla ${displayName}`,
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `zmienił(a) tryb pracy użytkownika ${displayName} na ${newArrangement} (wcześniej ${oldArrangement})`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `zmienił domyślny tryb pracy na ${newArrangement} (wcześniej ${oldArrangement})`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? 'zastąpił(-a) dokument polityki wydatków' : 'dodano dokument polityki wydatków';
            return overviewURL ? `${message} w <a href="${overviewURL}">Przestrzeń robocza &gt; Przegląd</a>` : message;
        },
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `zaktualizowano „Zapobiegaj oznaczaniu raportów niepodlegających zwrotowi jako opłacone” na „${newValue === 'true' ? 'Włączone' : 'Wyłączone'}” (wcześniej „${oldValue === 'true' ? 'Włączone' : 'Wyłączone'}”)`,
        addedExpensifyCardFeed: (feedName: string) => `dodano źródło danych Karty Expensify „${feedName}”`,
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `ustaw strefę czasową miejsca pracy na „${newValue}”`;
            }
            return `zaktualizowano strefę czasową przestrzeni roboczej na „${newValue}” (wcześniej „${oldValue}”)`;
        },
    },
    roomMembersPage: {
        memberNotFound: 'Nie znaleziono członka.',
        useInviteButton: 'Aby zaprosić nowego członka do czatu, użyj przycisku zapraszania powyżej.',
        notAuthorized: `Nie masz dostępu do tej strony. Jeśli próbujesz dołączyć do tego pokoju, poproś członka pokoju, aby Cię dodał. Coś innego? Skontaktuj się z ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `Wygląda na to, że ten pokój został zarchiwizowany. W razie pytań skontaktuj się z ${CONST.EMAIL.CONCIERGE}.`,
        removeMembersPrompt: ({memberName}: {memberName: string}) => ({
            one: `Czy na pewno chcesz usunąć ${memberName} z pokoju?`,
            other: 'Czy na pewno chcesz usunąć wybranych członków z pokoju?',
        }),
        error: {
            genericAdd: 'Wystąpił problem z dodaniem tego członka pokoju',
        },
    },
    newTaskPage: {
        assignTask: 'Przypisz zadanie',
        assignMe: 'Przypisz do mnie',
        confirmTask: 'Potwierdź zadanie',
        confirmError: 'Wprowadź tytuł i wybierz miejsce udostępnienia',
        descriptionOptional: 'Opis (opcjonalnie)',
        pleaseEnterTaskName: 'Wprowadź tytuł',
        pleaseEnterTaskDestination: 'Wybierz, gdzie chcesz udostępnić to zadanie',
    },
    task: {
        task: 'Zadanie',
        title: 'Tytuł',
        description: 'Opis',
        assignee: 'Osoba przypisana',
        completed: 'Zakończono',
        action: 'Zakończ',
        messages: {
            created: (title: string) => `zadanie dla ${title}`,
            completed: 'oznaczono jako ukończone',
            canceled: 'usunięte zadanie',
            reopened: 'oznaczono jako niekompletne',
            error: 'Nie masz uprawnień do wykonania żądanej akcji',
        },
        markAsComplete: 'Oznacz jako ukończone',
        markAsIncomplete: 'Oznacz jako nieukończone',
        assigneeError: 'Wystąpił błąd podczas przypisywania tego zadania. Spróbuj wybrać inną osobę odpowiedzialną.',
        genericCreateTaskFailureMessage: 'Wystąpił błąd podczas tworzenia tego zadania. Spróbuj ponownie później.',
        deleteTask: 'Usuń zadanie',
        deleteConfirmation: 'Czy na pewno chcesz usunąć to zadanie?',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `Zgłoszenie do pomocy technicznej, ${date}: ${customer} i ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `Cześć, jestem ${supportRep} i będę z tobą współpracować, dopóki całkowicie tego nie rozwiążemy. Jeśli przekazałeś nam już szczegóły, przejrzę je przed odpowiedzią, żebyś nie musiał się powtarzać. Jeśli to nowy problem, daj znać, z czym potrzebujesz pomocy.`,
        checkboxTooltip: 'Twój przedstawiciel wsparcia zaznaczy to, gdy zostanie rozwiązane.',
        genericCreateSupportTicketFailureMessage: 'Nie udało się utworzyć tego zgłoszenia do pomocy technicznej. Zamknij ten błąd i spróbuj ponownie.',
        noSupportRepAvailable: 'Obecnie nie ma dostępnych pracowników pomocy technicznej. Nadal możesz wysłać wiadomość do Concierge, aby uzyskać pomoc.',
        fallbackTitle: 'Zgłoszenie do pomocy technicznej',
        resolved: 'To zgłoszenie do pomocy technicznej zostało rozwiązane.',
        surveyPrompt: 'Jak oceniasz swoje doświadczenie ze wsparciem?',
        great: 'Świetne',
        poor: 'Słabe',
        reopenTicket: 'Otwórz zgłoszenie ponownie',
    },
    statementPage: {
        title: (year: number | string, monthName: string) => `Wyciąg za ${monthName} ${year}`,
        notReadySubtitle: 'Ten wyciąg będzie dostępny po zakończeniu miesiąca.',
    },
    keyboardShortcutsPage: {
        title: 'Skróty klawiaturowe',
        subtitle: 'Oszczędzaj czas dzięki tym przydatnym skrótom klawiaturowym:',
        shortcuts: {
            openShortcutDialog: 'Otwiera okno skrótów klawiaturowych',
            markAllMessagesAsRead: 'Oznacz wszystkie wiadomości jako przeczytane',
            escape: 'Zamknij okna dialogowe',
            search: 'Otwórz okno wyszukiwania',
            newChat: 'Nowy ekran czatu',
            copy: 'Skopiuj komentarz',
            openDebug: 'Otwórz okno preferencji testowania',
            expenseReportSearch: 'Szukaj raportów wydatków',
            goToWorkspace: 'Przejdź do przestrzeni roboczej bieżącego raportu',
        },
    },
    guides: {
        screenShare: 'Udostępnianie ekranu',
        screenShareRequest: 'Expensify zaprasza Cię do udostępnienia ekranu',
    },
    search: {
        resultsAreLimited: 'Wyniki wyszukiwania są ograniczone.',
        viewResults: 'Zobacz wyniki',
        applyFilters: 'Zastosuj filtry',
        appliedFilters: 'Zastosowane filtry',
        resetFilters: 'Resetuj filtry',
        searchResults: {
            tooManyKeywords: `Twoje wyszukiwanie zawiera zbyt wiele słów kluczowych. Użyj maksymalnie ${CONST.SEARCH.MAX_KEYWORD_TOKENS} słów kluczowych i spróbuj ponownie.`,
            unsupportedGrouping: 'To wyszukiwanie nie obsługuje grupowania ani widoku wykresu. Usuń grupowanie i użyj widoku tabeli.',
            invalidReportID: 'Wpisz prawidłowy identyfikator raportu. Aby znaleźć niezgłoszone wydatki, użyj status:unreported.',
            unsupportedFilter: 'Filtr "is:" nie jest obsługiwany w tym wyszukiwaniu. Aby znaleźć niezgłoszone wydatki, użyj status:unreported.',
            unsupportedFilterForType: 'Co najmniej jeden filtr nie jest obsługiwany w tym wyszukiwaniu.',
            emptyResults: {
                title: 'Brak danych do wyświetlenia',
                subtitle: `Spróbuj zmienić kryteria wyszukiwania lub utworzyć coś za pomocą przycisku +.`,
            },
            emptyExpenseResults: {
                title: 'Brak wydatków',
                subtitle: 'Utwórz wydatek lub wypróbuj Expensify, aby dowiedzieć się więcej.',
                subtitleWithOnlyCreateButton: 'Użyj zielonego przycisku poniżej, aby utworzyć wydatek.',
            },
            emptyReportResults: {
                title: 'Brak raportów',
                subtitle: 'Utwórz raport lub wypróbuj Expensify, aby dowiedzieć się więcej.',
                subtitleWithOnlyCreateButton: 'Użyj zielonego przycisku poniżej, aby utworzyć raport.',
            },
            emptyInvoiceResults: {
                title: 'Brak faktur',
                subtitle: 'Wyślij fakturę lub wypróbuj Expensify, aby dowiedzieć się więcej.',
                subtitleWithOnlyCreateButton: 'Użyj zielonego przycisku poniżej, aby wysłać fakturę.',
                subtitleCannotSend: 'Potrzebujesz przestrzeni roboczej z włączonym Invoices, aby wysyłać faktury.',
                subtitleCannotSendWithTestDrive: 'Potrzebujesz przestrzeni roboczej z włączonym Invoices, aby wysyłać faktury. Wypróbuj Expensify, aby dowiedzieć się więcej.',
            },
            emptyTripResults: {title: 'Brak podróży', subtitle: 'Zacznij od zarezerwowania swojej pierwszej podróży poniżej.', buttonText: 'Zarezerwuj podróż'},
            emptySubmitResults: {
                title: 'Brak wydatków do przesłania',
                subtitle: 'Wszystko gotowe. Czas na rundę zwycięstwa!',
                buttonText: 'Utwórz raport',
            },
            emptyApproveResults: {
                title: 'Brak wydatków do zatwierdzenia',
                subtitle: 'Zero wydatków. Maksymalny luz. Dobra robota!',
            },
            emptyPayResults: {
                title: 'Brak wydatków do opłacenia',
                subtitle: 'Gratulacje! Przekroczyłeś linię mety.',
            },
            emptyExportResults: {
                title: 'Brak wydatków do wyeksportowania',
                subtitle: 'Czas trochę odetchnąć, dobra robota.',
            },
            emptyStatementsResults: {
                title: 'Brak wydatków do wyświetlenia',
                subtitle: 'Brak wyników. Spróbuj zmienić filtry.',
            },
            emptyViolationSnapshotResults: {
                subtitle: (formattedDate: string) => `Naruszenia są śledzone dopiero od ${formattedDate}. Spróbuj zmienić filtry dat.`,
            },
            emptyUnapprovedResults: {
                title: 'Brak wydatków do zatwierdzenia',
                subtitle: 'Zero wydatków. Maksymalny luz. Dobra robota!',
            },
            staleResults: {title: 'Wymagane odświeżenie', subtitle: 'Ta strona jest nieaktualna, odśwież ją, żeby zobaczyć najnowszą wersję', buttonText: 'Odśwież'},
            emptyMissingReceiptResults: {title: 'Brak brakujących paragonów', subtitle: 'Każdy szkic i każda nierozliczona płatność kartą ma paragon.'},
            emptyOutOfPolicyResults: {title: 'Brak wydatków poza zasadami', subtitle: 'W ciągu ostatnich 30 dni nie zatwierdzono żadnych wydatków naruszających zasady.'},
        },
        columns: 'Kolumny',
        editColumns: 'Edytuj kolumny',
        resetColumns: 'Resetuj kolumny',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `Opcje kolumny ${columnName}`,
            sortAscending: 'Sortuj rosnąco',
            sortDescending: 'Sortuj malejąco',
            pinLeft: 'Przypnij do lewej',
            pinRight: 'Przypnij do prawej',
            unpin: 'Odepnij',
            hideColumn: 'Ukryj kolumnę',
            resetColumnSizes: 'Resetuj szerokość kolumn',
        },
        groupColumns: 'Grupuj kolumny',
        expenseColumns: 'Kolumny wydatków',
        saveView: 'Zapisz widok',
        deleteSavedSearch: 'Usuń zapisaną wyszukiwanie',
        deleteSavedSearchConfirm: 'Na pewno chcesz usunąć to wyszukiwanie?',
        searchName: 'Wyszukaj nazwę',
        savedSearchesMenuItemTitle: 'Zapisano',
        savedSearchesEmptyState: {
            title: 'Brak zapisanych widoków',
            subtitle: 'Przefiltruj wydatki lub raporty, a następnie zapisz widok, aby znaleźć go tutaj.',
            goToExpenses: 'Przejdź do wydatków',
        },
        mySavedSearch: 'Moje wydatki',
        urlCopied: 'URL skopiowany',
        groupedExpenses: 'zgrupowane wydatki',
        bulkActions: {
            editMultiple: 'Edytuj wiele',
            editMultipleTitle: 'Edytuj wiele wydatków',
            editFinalizedExpensesTitle: 'Edytować sfinalizowane wydatki?',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `1 z ${total} wybranych wydatków znajduje się w zatwierdzonym lub opłaconym raporcie. Zamierzasz edytować sfinalizowany wydatek. Czy na pewno?`,
                few: `${count} z ${total} wybranych wydatków znajdują się w zatwierdzonych lub opłaconych raportach. Zamierzasz edytować sfinalizowane wydatki. Czy na pewno?`,
                many: `${count} z ${total} wybranych wydatków znajduje się w zatwierdzonych lub opłaconych raportach. Zamierzasz edytować sfinalizowane wydatki. Czy na pewno?`,
                other: `${count} z ${total} wybranych wydatków znajduje się w zatwierdzonych lub opłaconych raportach. Zamierzasz edytować sfinalizowane wydatki. Czy na pewno?`,
            }),
            editMultipleDescription: 'Zmiany zostaną ustawione dla wszystkich wybranych wydatków i nadpiszą wszystkie wcześniej ustawione wartości.',
            approve: 'Zatwierdź',
            unapprove: 'Cofnij zatwierdzenie',
            unapproveExportedReportsWarning: ({count}: {count: number}) => ({
                one: '1 z tych raportów został już wyeksportowany do integracji księgowej. Zmiana może prowadzić do rozbieżności w danych. Czy na pewno chcesz cofnąć jego zatwierdzenie?',
                other: `${count} z tych raportów zostało już wyeksportowanych do integracji księgowej. Zmiana może prowadzić do rozbieżności w danych. Czy na pewno chcesz cofnąć ich zatwierdzenie?`,
            }),
            unapproveMayIncludeExportedReportsWarning:
                'Niektóre z tych raportów mogły już zostać wyeksportowane do integracji księgowej. Zmiana może prowadzić do rozbieżności w danych. Czy na pewno chcesz cofnąć ich zatwierdzenie?',
            pay: 'Zapłać',
            delete: 'Usuń',
            hold: 'Wstrzymaj',
            unhold: 'Usuń blokadę',
            reject: 'Odrzuć',
            duplicateExpense: () => ({
                one: 'Duplikuj wydatek',
                few: 'Duplikuj wydatki',
                many: 'Duplikuj wydatki',
                other: 'Duplikuj wydatki',
            }),
            noOptionsAvailable: 'Brak opcji dostępnych dla wybranej grupy wydatków.',
            undelete: 'Cofnij usunięcie',
            duplicateReport: () => ({
                one: 'Duplikuj raport',
                few: 'Duplikuj raporty',
                many: 'Duplikuj raporty',
                other: 'Duplikuj raporty',
            }),
        },
        expensifyCardStatementPDF: {
            title: 'Pobierz wyciąg',
            oneFeedAtATime: 'Wybieraj rozliczenia z jednego feedu Expensify Card na raz.',
        },
        filtersHeader: 'Filtry',
        filters: {
            requiredWithViolationFilter: 'Wymagane przy filtrze naruszeń',
            notAvailableWithViolationFilter: 'Niedostępne przy filtrze naruszeń',
            date: {
                before: (date?: string) => `Przed ${date ?? ''}`,
                after: (date?: string) => `Po ${date ?? ''}`,
                on: (date?: string) => `Na ${date ?? ''}`,
                customDate: 'Niestandardowa data',
                customRange: 'Niestandardowy zakres',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: 'Nigdy',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: 'W zeszłym miesiącu',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: 'Ten miesiąc',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: 'Ten rok',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: 'Ostatnie 12 miesięcy',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: 'Ten tydzień',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: 'W zeszłym tygodniu',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: 'Ten kwartał',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: 'W zeszłym kwartale',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: 'Ten rok',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: 'W zeszłym roku',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: 'Ostatnie 30 dni',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: 'Ostatnie 90 dni',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: 'Ostatnie 6 miesięcy',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: 'Ostatnie zestawienie',
                },
                customDay: 'Niestandardowy dzień',
            },
            describeSearch: {
                title: 'Opisz swoje wyszukiwanie',
                description: 'Opisz, jakie wydatki chcesz zobaczyć, a my automatycznie zastosujemy odpowiednie filtry.',
                inputLabel: 'Opisz swoje wyszukiwanie',
                buttonText: 'Zastosuj',
            },
            status: 'Status',
            keyword: 'Słowo kluczowe',
            keywords: 'Słowa kluczowe',
            limit: 'Limit',
            limitDescription: 'Ustaw limit wyników wyszukiwania.',
            currency: 'Waluta',
            completed: 'Zakończono',
            amount: {
                lessThan: (amount?: string) => `Mniej niż ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `Mniejszy lub równy ${amount ?? ''}`,
                greaterThan: (amount?: string) => `Większe niż ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `Większe niż lub równe ${amount ?? ''}`,
                between: (greaterThan?: string, lessThan?: string) => {
                    if (greaterThan && lessThan) {
                        return `Między ${greaterThan} a ${lessThan}`;
                    }
                    return 'Między';
                },
                equalTo: (amount?: string) => `Równe ${amount ?? ''}`,
            },
            card: {
                expensify: 'Expensify',
                individualCards: 'Indywidualne karty',
                closedCards: 'Zamknięte karty',
                cardFeeds: 'Pobieranie danych kart',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}: {cardFeedBankName: string; cardFeedLabel?: string}) =>
                    `Wszystkie ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}: {cardFeedLabel?: string}) => `Wszystkie zaimportowane karty CSV${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                travelBilling: 'Zbiorcze rozliczanie podróży',
            },
            bankAccount: {banks: 'Konta bankowe', closedBankAccounts: 'Zamknięte konta bankowe'},
            workspace: {active: 'Aktywne', archived: 'Zarchiwizowane', selectAll: 'Zaznacz wszystko'},
            reportField: (name: string, value: string) => `${name} to ${value}`,
            current: 'Bieżące',
            past: 'Przeszłe',
            submitted: 'Przesłano',
            approved: 'Zatwierdzono',
            anyApproval: 'Jakiekolwiek zatwierdzenie',
            firstApprover: 'Pierwszy zatwierdzający',
            firstApproved: 'Najpierw zatwierdzono',
            paidBy: 'Zapłacone przez',
            paid: 'Zapłacono',
            exported: 'Wyeksportowano',
            exportFailed: 'Nieudany eksport',
            posted: 'Opublikowano',
            withdrawn: 'Wycofano',
            billable: 'Fakturowalne',
            rejected: 'Odrzucone',
            held: 'Wstrzymane',
            reimbursable: 'Podlegające zwrotowi',
            purchaseCurrency: 'Waluta zakupu',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: 'Rosnąco',
                [CONST.SEARCH.SORT_ORDER.DESC]: 'Zstępujący',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: 'Od',
                [CONST.SEARCH.GROUP_BY.CARD]: 'Karta',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'ID wypłaty',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Kategoria',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Sprzedawca',
                [CONST.SEARCH.GROUP_BY.TAG]: 'Tag',
                [CONST.SEARCH.GROUP_BY.DAY]: 'Dzień',
                [CONST.SEARCH.GROUP_BY.MONTH]: 'Miesiąc',
                [CONST.SEARCH.GROUP_BY.WEEK]: 'Tydzień',
                [CONST.SEARCH.GROUP_BY.YEAR]: 'Rok',
                [CONST.SEARCH.GROUP_BY.QUARTER]: 'Kwartał',
                [CONST.SEARCH.GROUP_BY.APPROVER]: 'Osoba zatwierdzająca',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Naruszenie',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Zapłacone przez',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Etap przepływu pracy',
                [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Obsługiwane przez',
            },
            feed: 'Kanał',
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Karta Expensify',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: 'Zwrot kosztów',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: 'Zbiorcze rozliczanie podróży',
            },
            is: 'Jest',
            has: {submittedViolation: 'Zgłoszone naruszenie', approvedViolation: 'Zatwierdzone naruszenie'},
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: 'Wyślij',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: 'Zatwierdź',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: 'Zapłać',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: 'Eksportuj',
            },
            filterType: {label: 'Typ filtra', has: {positive: 'ma', negative: 'nie ma'}, is: {positive: 'jest', negative: 'nie jest'}},
            merchant: {
                matchType: 'Typ dopasowania',
                contains: (merchant?: string) => (merchant ? `Zawiera "${merchant}"` : 'Zawiera'),
                equalTo: (merchant?: string) => (merchant ? `Równe "${merchant}"` : 'Równe'),
            },
            created: 'Utworzono',
            createdDate: 'Data utworzenia',
            transactionStatus: {
                label: 'Status transakcji',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: 'Oczekujące',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: 'Zaksięgowane',
                hint: 'Dotyczy tylko transakcji kartą.',
            },
            searchFilters: 'Filtry wyszukiwania',
            noFiltersSelected: 'Nie wybrano filtrów',
            anySubmission: 'Dowolne zgłoszenie',
            travelType: {
                label: 'Typ podróży',
                [CONST.SEARCH.TRAVEL_TYPE.FLIGHT]: 'Lot',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL]: 'Hotel',
                [CONST.SEARCH.TRAVEL_TYPE.CAR]: 'Wypożyczenie samochodu',
                [CONST.SEARCH.TRAVEL_TYPE.TRAIN]: 'Kolej',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL_BLOCK]: 'Blok hotelowy',
            },
            travelPlatform: {
                label: 'Platforma podróży',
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
                [CONST.SEARCH.TRAVEL_PLATFORM.OTHER]: 'Inne',
            },
        },
        display: {
            label: 'Wyświetl',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `Wyświetl (${count})` : 'Wyświetl'),
            sortBy: 'Sortuj według',
            sortOrder: 'Kolejność sortowania',
            groupBy: 'Grupuj według',
            limitResults: 'Ogranicz wyniki',
        },
        has: 'Ma',
        view: {
            label: 'Pokaż',
            table: 'Tabela',
            bar: 'Bar',
            line: 'Linia',
            pie: 'Wykres kołowy',
        },
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: 'Od',
            [CONST.SEARCH.GROUP_BY.CARD]: 'Karty',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Eksporty',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Kategorie',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Sprzedawcy',
            [CONST.SEARCH.GROUP_BY.TAG]: 'Tagi',
            [CONST.SEARCH.GROUP_BY.DAY]: 'Dni',
            [CONST.SEARCH.GROUP_BY.MONTH]: 'Miesiące',
            [CONST.SEARCH.GROUP_BY.WEEK]: 'Tygodnie',
            [CONST.SEARCH.GROUP_BY.YEAR]: 'Lata',
            [CONST.SEARCH.GROUP_BY.QUARTER]: 'Kwartały',
            [CONST.SEARCH.GROUP_BY.APPROVER]: 'Osoby zatwierdzające',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Naruszenia',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Płatnicy',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Etapy workflow',
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Obsługiwane przez',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'Wysłane',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'Zatwierdzone',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'Opłacone',
        },
        moneyRequestReport: {emptyStateTitle: 'Brak wydatków', accessPlaceHolder: 'Otwórz, aby zobaczyć szczegóły'},
        noCategory: 'Brak kategorii',
        noMerchant: 'Brak sprzedawcy',
        noTag: 'Brak tagu',
        noVendor: 'Brak dostawcy',
        expenseType: 'Typ wydatku',
        receiptType: 'Typ paragonu',
        violation: 'Naruszenie',
        receiptTypeValues: {
            ereceipt: 'eParagon',
            itemized: 'Szczegółowy',
            hotel: 'Hotel',
        },
        withdrawalType: 'Typ wypłaty',
        recentSearches: 'Ostatnie wyszukiwania',
        recentChats: 'Ostatnie czaty',
        serverResults: 'Wyniki wyszukiwania',
        searchIn: 'Szukaj w',
        askConcierge: (message: string) => `Zapytaj Concierge: „${message}”`,
        goTo: ({destination}: {destination: string}) => `Przejdź do ${destination}`,
        searchPlaceholder: 'Wyszukaj coś...',
        suggestions: 'Sugestie',
        suggestionsAvailable: (
            {
                count,
            }: {
                count: number;
            },
            query = '',
        ) => ({
            one: `Dostępne sugestie${query ? ` dla ${query}` : ''}. ${count} wynik.`,
            other: (resultCount: number) => `Dostępne sugestie${query ? ` dla ${query}` : ''}. ${resultCount} wyniki.`,
        }),
        exportSearchResults: {
            title: 'Utwórz eksport',
            description: 'Wow, ale dużo pozycji! Spakujemy je, a Concierge wkrótce wyśle Ci plik.',
        },
        exportedTo: 'Wyeksportowano do',
        exportIntegrationAccessibilityLabel: (name: string) => `${name}, integracja`,
        exportTemplateAccessibilityLabel: (name: string) => `${name}, szablon eksportu`,
        groupsSelected: () => ({
            one: 'Wybrano 1 grupę',
            other: (count: number) => `Wybrane grupy: ${count}`,
        }),
        exportAll: {
            selectAllMatchingItems: 'Zaznacz wszystkie pasujące elementy',
            allMatchingItemsSelected: 'Zaznaczono wszystkie pasujące elementy',
            selectAllOnThisPage: 'Zaznacz wszystko na tej stronie',
        },
        errors: {
            pleaseSelectDatesForBothFromAndTo: 'Wybierz daty dla Od i Do',
        },
        spendOverTime: 'Wydatki w czasie',
        trip: {
            tripName: 'Nazwa podróży',
            traveler: 'Podróżny',
            status: {
                upcoming: 'Nadchodząca',
                done: 'Zakończona',
                canceled: 'Anulowana',
                outstanding: 'Nierozliczone',
                rejected: 'Odrzucono',
            },
        },
        tabs: {
            expenseReports: 'Raporty wydatków',
            reports: 'Raporty',
            myReports: 'Moje raporty',
            expenses: 'Wydatki',
            myExpenses: 'Moje wydatki',
            submit: 'Szkice',
            approve: 'Wymaga zatwierdzenia',
            pay: 'Gotowe do zapłaty',
            rejected: 'Odrzucone',
            held: 'Wstrzymane',
            accounting: 'Księgowość',
            export: 'Oczekuje na eksport',
            unapprovedCash: 'Rozliczenia kasowe',
            unapprovedCard: 'Rozliczenia narosłe na kartach',
            statements: 'Wyciągi z karty',
            reconciliation: 'Uzgadnianie bankowe',
            insights: 'Analityka',
            topSpenders: 'Najwięksi wydający',
            topCategories: 'Najpopularniejsze kategorie',
            topTags: 'Najpopularniejsze tagi',
            topMerchants: 'Najważniejsi sprzedawcy',
            violationsBySubmitter: 'Naruszenia przez zgłaszającego',
            travel: 'Podróże',
            trips: 'Podróże',
            invoices: 'Faktury',
            monthEndClose: 'Zamknięcie miesiąca',
            exceptions: 'Wyjątki',
            missingReceipt: 'Brak paragonu',
            audit: 'Audyt',
            outOfPolicy: 'Poza zasadami',
        },
        mergeReports: {
            title: 'Połącz raporty',
            description: 'Wybierz raport, który chcesz zachować. Wszystkie wydatki zostaną do niego przeniesione, a pozostałe raporty zostaną usunięte.',
            exportedWarning:
                'Co najmniej jeden z wybranych raportów został już wyeksportowany do integracji księgowej. Połączenie ich może spowodować zduplikowanie danych, jeśli zostaną wyeksportowane ponownie.',
            reportFieldsMismatch: '<strong>Te raporty mają różne wartości pól raportu.</strong> Żeby je scalić, najpierw ustaw identyczne pola raportu w każdym raporcie.',
            listPage: {noEligibleReportsFound: 'Nie znaleziono kwalifikujących się raportów', noEligibleReportsFoundSubtitle: 'Nie masz żadnych raportów, które można połączyć.'},
        },
        periodSoFar: ({period}: {period: string}) => `${period} do tej pory`,
        weekOf: ({date}: {date: string}) => `Tydzień od ${date}`,
        saveEdits: {
            title: 'Zapisz zmiany',
            prompt: ({name}: {name: string}) => `Zaktualizować zmiany w „${name}” czy utworzyć nowy?`,
            createNew: 'Utwórz nowy',
            updateExisting: 'Zaktualizuj istniejące',
        },
        chartValueUnavailable: 'Niedostępne',
    },
    genericErrorPage: {
        title: 'Ups, coś poszło nie tak!',
        body: {
            helpTextMobile: 'Zamknij i ponownie otwórz aplikację lub przełącz na',
            helpTextWeb: 'sieć.',
            helpTextConcierge: 'Jeśli problem będzie się powtarzał, skontaktuj się z',
        },
        refresh: 'Odśwież',
    },
    fileDownload: {
        inProgress: 'Trwa pobieranie...',
        success: {
            title: 'Pobrano!',
            message: 'Załącznik został pomyślnie pobrany!',
            open: 'Otwórz',
            qrMessage:
                'Sprawdź folder ze zdjęciami lub pobranymi plikami, aby znaleźć kopię swojego kodu QR. Wskazówka: dodaj go do prezentacji, aby Twoi odbiorcy mogli go zeskanować i połączyć się z Tobą bezpośrednio.',
        },
        generalError: {
            title: 'Błąd załącznika',
            message: 'Załącznika nie można pobrać',
        },
        permissionError: {
            title: 'Dostęp do pamięci',
            message: 'Expensify nie może zapisywać załączników bez dostępu do pamięci. Stuknij „Ustawienia”, aby zaktualizować uprawnienia.',
        },
    },
    settlement: {
        status: {pending: 'Oczekujące', cleared: 'Wyczyszczono', failed: 'Niepowodzenie', never: 'Nigdy', cashBack: 'Zwrot gotówki'},
        failedError: ({link}: {link: string}) => `Spróbujemy ponownie rozliczyć tę płatność, gdy <a href="${link}">odblokujesz swoje konto</a>.`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • ID wypłaty: ${withdrawalID}`,
    },
    paidStatus: {markedAsPaid: 'Oznaczone jako opłacone', withdrawing: 'Wypłata', confirmed: 'Potwierdzone'},
    reportLayout: {
        switchToTableView: 'Przełącz na widok tabeli',
        switchToExpenseView: 'Przełącz na widok wydatku',
        reportLayout: 'Układ raportu',
        groupByLabel: 'Grupuj według:',
        selectGroupByOption: 'Wybierz sposób grupowania wydatków raportu',
        uncategorized: 'Nieskategoryzowane',
        noTag: 'Brak tagu',
        selectGroup: ({groupName}: {groupName: string}) => `Zaznacz wszystkie wydatki w ${groupName}`,
        groupBy: {
            category: 'Kategoria',
            tag: 'Tag',
        },
    },
    report: {
        newReport: {
            createExpense: 'Utwórz wydatek',
            createReport: 'Utwórz raport',
            chooseWorkspace: 'Wybierz przestrzeń roboczą dla tego raportu.',
            emptyReportConfirmationTitle: 'Masz już pusty raport',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) => `Czy na pewno chcesz utworzyć kolejny raport w ${workspaceName}? Puste raporty znajdziesz w`,
            emptyReportConfirmationDontShowAgain: 'Nie pokazuj mi tego ponownie',
            genericWorkspaceName: 'ten workspace',
        },
        genericCreateReportFailureMessage: 'Nieoczekiwany błąd podczas tworzenia tego czatu. Spróbuj ponownie później.',
        genericAddCommentFailureMessage: 'Nieoczekiwany błąd podczas wysyłania komentarza. Spróbuj ponownie później.',
        genericUpdateReportFieldFailureMessage: 'Nieoczekiwany błąd podczas aktualizowania pola. Spróbuj ponownie później.',
        genericUpdateReportNameEditFailureMessage: 'Nieoczekiwany błąd podczas zmiany nazwy raportu. Spróbuj ponownie później.',
        noActivityYet: 'Brak aktywności',
        collapsedSystemMessages: () => ({
            one: 'pokaż 1 aktualizację',
            few: (count: number) => `pokaż ${count} aktualizacje`,
            many: (count: number) => `pokaż ${count} aktualizacji`,
            other: (count: number) => `pokaż ${count} aktualizacji`,
        }),
        connectionSettings: 'Ustawienia połączenia',
        actions: {
            type: {
                changeField: (oldValue: string | undefined, newValue: string, fieldName: string) => `zmieniono ${fieldName} na „${newValue}” (wcześniej „${oldValue}”)`,
                changeFieldEmpty: (newValue: string, fieldName: string) => `ustaw ${fieldName} na „${newValue}”`,
                changeFieldRemoved: (oldValue: string, fieldName: string) => `usunięto ${fieldName} (wcześniej „${oldValue}”)`,
                changeFieldCleared: (fieldName: string) => `usunięto ${fieldName}`,
                changeReportPolicy: (toPolicyName: string, fromPolicyName?: string) => {
                    if (!toPolicyName) {
                        return `zmieniono przestrzeń roboczą${fromPolicyName ? `(wcześniej ${fromPolicyName})` : ''}`;
                    }
                    return `zmienił(a) przestrzeń roboczą na ${toPolicyName}${fromPolicyName ? `(wcześniej ${fromPolicyName})` : ''}`;
                },
                changeType: (oldType: string, newType: string) => `zmieniono typ z ${oldType} na ${newType}`,
                exportedToCSV: `wyeksportowano do CSV`,
                exportedToIntegration: {
                    automatic: (label: string) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `wyeksportowano do ${translatedLabel}`;
                    },
                    automaticActionOne: (label: string) => `wyeksportowano do ${label} przez`,
                    automaticActionTwo: 'ustawienia księgowe',
                    manual: (label: string) => `oznaczył ten raport jako ręcznie wyeksportowany do ${label}.`,
                    automaticActionThree: 'i pomyślnie utworzono rekord dla',
                    reimburseableLink: 'wydatki z własnej kieszeni',
                    nonReimbursableLink: 'wydatki z firmowej karty',
                    pending: (label: string) => `rozpoczęto eksport tego raportu do ${label}...`,
                    travelCardLink: 'wydatki z karty podróżnej',
                },
                integrationsMessage: (errorMessage: string, label: string, linkText?: string, linkURL?: string) =>
                    `nie udało się wyeksportować tego raportu do ${label} („${errorMessage}${linkText ? `<a href="${linkURL}">${linkText}</a>` : ''}”)`,
                managerAttachReceipt: `dodano paragon`,
                managerDetachReceipt: `usunął(-ę) paragon`,
                markedReimbursed: (amount: string, currency: string) => `zapłacono ${currency}${amount} gdzie indziej`,
                markedReimbursedFromIntegration: (amount: string, currency: string) => `zapłacono ${currency}${amount} przez integrację`,
                outdatedBankAccount: `nie można było przetworzyć płatności z powodu problemu z kontem bankowym płatnika`,
                reimbursementACHBounceDefault: `nie udało się przetworzyć płatności z powodu nieprawidłowego numeru rozliczeniowego/konta lub zamkniętego konta`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `nie udało się przetworzyć płatności: ${returnReason}`,
                reimbursementACHCancelled: `anulowano płatność`,
                reimbursementAccountChanged: `nie można było przetworzyć płatności, ponieważ płatnik zmienił konto bankowe`,
                reimbursementDelayed: `Płatność została przetworzona, ale jest opóźniona o kolejne 1–2 dni robocze.`,
                selectedForRandomAudit: `losowo wybrane do weryfikacji`,
                selectedForRandomAuditMarkdown: `[losowo wybrany](https://help.expensify.com/articles/expensify-classic/reports/Set-a-random-report-audit-schedule) do weryfikacji`,
                share: (to: string) => `zaprosił(-a) członka ${to}`,
                unshare: (to: string) => `usunięto członka ${to}`,
                stripePaid: (amount: string, currency: string) => `zapłacono ${currency}${amount}`,
                takeControl: `przejął kontrolę`,
                integrationSyncFailed: (label: string, errorMessage: string, workspaceAccountingLink?: string) =>
                    `wystąpił problem z synchronizacją z ${label}${errorMessage ? ` ("${errorMessage}")` : ''}. Napraw problem w <a href="${workspaceAccountingLink}">ustawieniach przestrzeni roboczej</a>.`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `(Powtórzono ${count} razy.)`,
                exportFailed: ({count, workspaceAccountingLink}: {count: number; workspaceAccountingLink: string}) => ({
                    one: `1 raport nie został wyeksportowany. Napraw problem w <a href="${workspaceAccountingLink}">ustawieniach przestrzeni roboczej</a>.`,
                    few: `${count} raporty nie zostały wyeksportowane. Napraw problem w <a href="${workspaceAccountingLink}">ustawieniach przestrzeni roboczej</a>.`,
                    many: `${count} raportów nie zostało wyeksportowanych. Napraw problem w <a href="${workspaceAccountingLink}">ustawieniach przestrzeni roboczej</a>.`,
                    other: `Nie udało się wyeksportować ${count} raportu. Napraw problem w <a href="${workspaceAccountingLink}">ustawieniach przestrzeni roboczej</a>.`,
                }),
                reExportFailedReports: 'Ponownie eksportuj nieudane raporty',
                reExportQueued: 'Ponowna próba w kolejce',
                reportsAlreadyExporting: 'Eksport tych raportów był już w toku.',
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `Połączenie ${feedName} jest przerwane. Aby przywrócić importy kart, <a href='${workspaceCompanyCardRoute}'>zaloguj się do swojego banku</a>.`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `Połączenie ${feedName} jest zerwane od 30 dni. <a href='${workspaceCompanyCardRoute}'>Zaloguj się do swojego banku</a>, żeby je naprawić albo <a href='${workspaceCompanyCardSettingsRoute}'>usuń połączenie</a>, jeśli nie jest już używane. Nie stracisz żadnych przesłanych wydatków, jeśli je usuniesz.`,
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
                    let warningTime = 'wkrótce';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = 'za miesiąc';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = 'za dwa tygodnie';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = 'za tydzień';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute
                        ? `<a href='${workspaceCompanyCardRoute}'>Połącz kartę ponownie, zanim zgoda wygaśnie</a>.`
                        : 'Połącz kartę ponownie, zanim zgoda wygaśnie.';
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>, połączenie karty ` : 'Połączenie karty ';
                    return `${intro}<strong>${feedName}</strong> będzie wymagało odnowienia zgody ${warningTime}. Transakcje są nadal synchronizowane, ale mogą przestać być importowane, jeśli zgoda nie zostanie odnowiona. ${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `połączenie Plaid z twoim firmowym kontem bankowym jest przerwane. Proszę, <a href='${walletRoute}'>połącz ponownie swoje konto bankowe ${maskedAccountNumber}</a>, aby móc dalej używać Kart Expensify.`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR ? 'an' : 'a';
                    return didJoinPolicy ? `${email} dołączył za pomocą linku z zaproszeniem do przestrzeni roboczej` : `dodano ${email} jako ${article} ${translatedRole}`;
                },
                updateRole: (email: string, currentRole: string, newRole: string) => `zaktualizowano rolę użytkownika ${email} na ${newRole} (wcześniej ${currentRole})`,
                updatedCustomField1: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `usunięto własne pole 1 użytkownika ${email} (wcześniej „${previousValue}”)`;
                    }
                    return !previousValue
                        ? `dodano „${newValue}” do niestandardowego pola 1 użytkownika ${email}`
                        : `zmieniono pole niestandardowe 1 użytkownika ${email} na „${newValue}” (poprzednio „${previousValue}”)`;
                },
                updatedCustomField2: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `usunięto pole niestandardowe 2 użytkownika ${email} (wcześniej „${previousValue}”)`;
                    }
                    return !previousValue
                        ? `dodano „${newValue}” do pola niestandardowego 2 użytkownika ${email}`
                        : `zmieniono pole niestandardowe 2 użytkownika ${email} na „${newValue}” (wcześniej „${previousValue}”)`;
                },
                leftWorkspace: (nameOrEmail: string) => `${nameOrEmail} opuścił(-a) przestrzeń roboczą`,
                removeMember: (email: string, role: string) => `usunięto ${role} ${email}`,
                removedConnection: (connectionName: AllConnectionName) => `usunięto połączenie z ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                addedConnection: (connectionName: AllConnectionName) => `połączono z ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: 'opuścił czat',
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `firmowe konto bankowe ${maskedBankAccountNumber} zostało automatycznie zablokowane z powodu problemu z rozliczeniami zwrotów lub Karty Expensify. Napraw problem w <a href="${linkURL}">ustawieniach przestrzeni roboczej</a>.`,
                leftTheChatWithName: (nameOrEmail: string) => `${nameOrEmail ? `${nameOrEmail}: ` : ''} opuścił czat`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `Otwórz aplikację mobilną Expensify, aby przejrzeć transakcję${amountAndMerchantText ? ` ${amountAndMerchantText}` : ''}`;
                },
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `Globalne zwroty zostały włączone przez ${adminName} na koncie ${bankName ? `${bankName} ` : ''} kończącym się na ${lastFour}. Dokładnych kursów wymiany i opłat nie da się wyświetlić przed płatnością, gdy raporty transgraniczne są opłacane automatycznie. Sprawdź swoje <a href="${autoPaySettingsURL}">ustawienia automatycznych płatności</a>, żeby uzyskać więcej informacji o kursach i opłatach.`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `Środki powinny teraz dotrzeć do ${expectedDate}.`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `Świetnie, środki powinny dotrzeć do ${expectedDate}.`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `Środki dotarły ${arrivalDate}.`,
                reimbursementArrivedWithoutDate: 'Środki dotarły.',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `Płatność nie powiodła się: ${reason}. Środki najprawdopodobniej wrócą, chociaż płatność może zostać zrealizowana z opóźnieniem. Poczekaj na kolejną aktualizację. Napisz na czacie do <concierge-link>Concierge</concierge-link>.`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: 'bank odbiorcy ją odrzucił',
                    wrongAccountNumber: 'nieprawidłowy numer konta',
                    wrongAccountDetails: 'nieprawidłowy numer konta lub kod banku',
                    wrongBankCode: 'nieprawidłowy kod banku',
                    wrongBranchCode: 'nieprawidłowy kod oddziału',
                    wrongAccountType: 'nieprawidłowy typ konta',
                    wrongCardNumber: 'nieprawidłowy numer karty',
                    wrongCardType: 'bank odbiorcy nie akceptuje tego typu karty',
                    wrongName: 'nazwa właściciela konta się nie zgadza',
                    wrongPhoneNumber: 'nieprawidłowy numer telefonu odbiorcy',
                    wrongIdNumber: 'nieprawidłowy numer ID odbiorcy',
                    wrongRutNumber: 'nieprawidłowy NIP odbiorcy',
                    taxIdNotMatching: 'identyfikator podatkowy nie pasuje do nazwy odbiorcy',
                    wrongCurrency: 'konto odbiorcy jest w innej walucie',
                    accountDoesNotExist: 'konto nie istnieje w banku odbiorcy',
                    externalIdentifierDetailsHaveChanged: 'dane bankowe odbiorcy uległy zmianie',
                    accountClosed: 'konto odbiorcy jest zamknięte',
                    accountFrozen: 'konto odbiorcy jest zablokowane',
                    accountBlocked: 'konto odbiorcy jest zablokowane',
                    accountLimitReached: 'konto odbiorcy osiągnęło limit',
                    taxIdSuspended: 'NIP odbiorcy jest zawieszony',
                    cannotAcceptFrom3rdParty: 'bank odbiorcy nie akceptuje płatności od osób trzecich',
                    creditingAccountForbidden: 'nie można uznać rachunku odbiorcy',
                    businessPaymentsForbidden: 'konto odbiorcy nie akceptuje płatności firmowych',
                    returnRequestedByRecipient: 'odbiorca poprosił, żeby to zostało zwrócone',
                    fundsNotExpectedReturned: 'bank odbiorcy się go nie spodziewał i go zwrócił',
                    duplicateEntry: 'bank odbiorcy uznał to za podwójną płatność',
                    mandateNotFilledIn: 'odbiorca nie wypełnił na czas formularza swojego banku',
                    requestForInformationExpired: 'prośba o więcej informacji wygasła',
                    wrongReference: 'odrzucono opis płatności',
                    wrongPaymentPurpose: 'cel płatności został odrzucony',
                    senderRequestedToCancel: 'płatność została anulowana',
                    technicalIssue: 'problem techniczny u naszego partnera płatniczego',
                    technicalIssueRetryable: 'problem techniczny u naszego partnera płatniczego, który spróbuje ponownie',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Środki zostały zwrócone na konto bankowe ${bankAccountLastFour}. Możesz ponowić płatność.`,
                reimbursementRefundedWithoutBankAccount: 'Środki zostały zwrócone. Możesz ponowić płatność.',
                reimbursementHeld:
                    'Płatność wstrzymana, dopóki nasz partner nie zakończy weryfikacji. Poczekaj na kolejną aktualizację. Porozmawiaj z <concierge-link>Concierge</concierge-link>.',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `Płatność została zwolniona, środki powinny dotrzeć do ${expectedDate}.`,
                reimbursementReleasedWithoutDate: 'Płatność została zwolniona.',
            },
            error: {
                invalidCredentials: 'Nieprawidłowe dane logowania, sprawdź konfigurację swojego połączenia.',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}: {summary: string; count: number; date: string}) => ({
            one: `${summary} przez 1 dzień do ${date}`,
            few: `${summary} przez ${count} dni do ${date}`,
            many: `${summary} przez ${count} dni do ${date}`,
            other: `${summary} przez ${count} dnia do ${date}`,
        }),
        oooEventSummaryPartialDay: (summary: string, timePeriod: string, date: string) => `${summary} z ${timePeriod} z dnia ${date}`,
        startTimer: 'Startuj licznik',
        stopTimer: (duration: string) => `Zatrzymaj licznik czasu (${duration})`,
        scheduleOOO: 'Zaplanuj nieobecność',
        scheduleOOOTitle: 'Zaplanuj nieobecność',
        date: 'Data początkowa',
        endDate: 'Data zakończenia',
        time: 'Czas (format 24-godzinny)',
        durationAmount: 'Czas trwania',
        durationUnit: 'Jednostka',
        leaveType: 'Rodzaj urlopu',
        normalOOO: 'Zwykłe OOO',
        reason: 'Powód',
        workingPercentage: 'Procent pracy',
        dateRequired: 'Data rozpoczęcia jest wymagana.',
        endDateBeforeStart: 'Data zakończenia nie może być wcześniejsza niż data rozpoczęcia.',
        invalidTimeFormat: 'Podaj poprawny czas w formacie 24-godzinnym (np. 14:30).',
        enterANumber: 'Wpisz liczbę.',
        hour: 'godziny',
        day: 'dni',
        week: 'tygodnie',
        month: 'miesiące',
    },
    footer: {
        features: 'Funkcje',
        expenseManagement: 'Zarządzanie wydatkami',
        spendManagement: 'Zarządzanie wydatkami',
        expenseReports: 'Raporty wydatków',
        companyCreditCard: 'Firmowa karta kredytowa',
        receiptScanningApp: 'Aplikacja do skanowania paragonów',
        billPay: 'Płatności rachunków',
        invoicing: 'Fakturowanie',
        CPACard: 'Karta CPA',
        payroll: 'Lista płac',
        travel: 'Podróże',
        resources: 'Zasoby',
        expensifyApproved: 'Zatwierdzone w Expensify!',
        pressKit: 'Zestaw prasowy',
        support: 'Pomoc',
        expensifyHelp: 'ExpensifyPomoc',
        terms: 'Warunki korzystania z usługi',
        privacy: 'Prywatność',
        learnMore: 'Dowiedz się więcej',
        aboutExpensify: 'O Expensify',
        blog: 'Blog',
        jobs: 'Oferty pracy',
        expensifyOrg: 'Expensify.org',
        investorRelations: 'Relacje inwestorskie',
        getStarted: 'Rozpocznij',
        createAccount: 'Utwórz nowe konto',
        logIn: 'Zaloguj się',
    },
    allStates: COMMON_CONST.STATES as States,
    allCountries: CONST.ALL_COUNTRIES as AllCountries,
    accessibilityHints: {
        navigateToChatsList: 'Wróć do listy czatów',
        chatWelcomeMessage: 'Powitanie czatu',
        navigatesToChat: 'Przechodzi do czatu',
        newMessageLineIndicator: 'Wskaźnik nowej linii wiadomości',
        chatMessage: 'Wiadomość czatu',
        lastChatMessagePreview: 'Podgląd ostatniej wiadomości na czacie',
        workspaceName: 'Nazwa przestrzeni roboczej',
        chatUserDisplayNames: 'Wyświetlane nazwy członków czatu',
        scrollToNewestMessages: 'Przewiń do najnowszych wiadomości',
        scrollToActionBadgeTarget: 'Przewiń do akcji wymagającej uwagi',
        preStyledText: 'Wstępnie ostylowany tekst',
        viewAttachment: 'Zobacz załącznik',
        contextMenuAvailable: 'Menu kontekstowe jest dostępne. Naciśnij Shift+F10, aby je otworzyć.',
        contextMenuAvailableMacOS: 'Menu kontekstowe jest dostępne. Naciśnij VO-Shift-M, aby je otworzyć.',
        contextMenuAvailableNative: 'Menu kontekstowe jest dostępne. Dotknij dwukrotnie i przytrzymaj, aby je otworzyć.',
        selectAllFeatures: 'Zaznacz wszystkie funkcje',
        selectAllTransactions: 'Zaznacz wszystkie transakcje',
        selectAllItems: 'Zaznacz wszystkie elementy',
        openActionsMenu: 'Otwórz menu działań',
        selectAllCategories: 'Zaznacz wszystkie kategorie',
        selectAllDistanceRates: 'Wybierz wszystkie stawki za dystans',
        selectAllTags: 'Zaznacz wszystkie tagi',
        selectAllTaxes: 'Wybierz wszystkie podatki',
        selectAllPerDiemRates: 'Wybierz wszystkie stawki diet',
        selectAllMembers: 'Zaznacz wszystkich członków',
        selectAllValues: 'Zaznacz wszystkie wartości',
        selectAllRules: 'Zaznacz wszystkie reguły',
        openConciergeActionsMenu: 'Otwórz menu działań Concierge',
        message: 'Wiadomość',
        editMessage: 'Edytuj wiadomość',
        error: 'Błąd',
        chatDetails: (chatName: string) => `Szczegóły: ${chatName}`,
        moreButtonOptions: (buttonText: string) => `Więcej opcji dla ${buttonText}`,
    },
    parentReportAction: {
        deletedReport: 'Usunięty raport',
        deletedMessage: 'Usunięta wiadomość',
        deletedExpense: 'Usunięty wydatek',
        reversedTransaction: 'Stornowana transakcja',
        deletedTask: 'Usunięte zadanie',
        hiddenMessage: 'Ukryta wiadomość',
    },
    threads: {
        thread: 'Wątek',
        replies: 'Odpowiedzi',
        reply: 'Odpowiedz',
        from: 'Od',
        in: 'w',
        parentNavigationSummary: (reportName?: string, workspaceName?: string) => `Z raportu ${reportName}${workspaceName ? `w ${workspaceName}` : ''}`,
    },
    qrCodes: {
        qrCode: 'Kod QR',
        copy: 'Skopiuj URL',
        copied: 'Skopiowano!',
    },
    moderation: {
        flagDescription: 'Wszystkie oznaczone wiadomości zostaną wysłane do moderatora do weryfikacji.',
        chooseAReason: 'Wybierz poniższy powód zgłoszenia:',
        spam: 'Spam',
        spamDescription: 'Niechciana, nie na temat promocja',
        inconsiderate: 'Niemiły',
        inconsiderateDescription: 'Obrażające lub lekceważące sformułowanie, o wątpliwych intencjach',
        intimidation: 'Zastraszanie',
        intimidationDescription: 'Agresywne forsowanie własnej agendy mimo uzasadnionych zastrzeżeń',
        bullying: 'Nękanie',
        bullyingDescription: 'Obieranie za cel jednostki w celu uzyskania posłuszeństwa',
        harassment: 'Nękanie',
        harassmentDescription: 'Rasistowskie, mizoginistyczne lub inne szeroko dyskryminujące zachowania',
        assault: 'Napaść',
        assaultDescription: 'Celowo wymierzony atak emocjonalny z zamiarem wyrządzenia krzywdy',
        flaggedContent: 'Ta wiadomość została oznaczona jako naruszająca nasze zasady społeczności, a jej treść została ukryta.',
        hideMessage: 'Ukryj wiadomość',
        revealMessage: 'Pokaż wiadomość',
        levelOneResult: 'Wysyła anonimowe ostrzeżenie, a wiadomość zostaje zgłoszona do weryfikacji.',
        levelTwoResult: 'Wiadomość ukryta na kanale, wraz z anonimowym ostrzeżeniem, a wiadomość została zgłoszona do sprawdzenia.',
        levelThreeResult: 'Wiadomość usunięta z kanału, wysłano anonimowe ostrzeżenie, a wiadomość została zgłoszona do weryfikacji.',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: 'Zaproś do przesłania wydatków',
        inviteToChat: 'Zaproś tylko do czatu',
        nothing: 'Nic nie rób',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: 'Akceptuj',
        decline: 'Odrzuć',
    },
    actionableMentionTrackExpense: {
        submitToFriend: 'Prześlij do znajomego',
        submitToEmployer: 'Prześlij do mojego pracodawcy',
        categorize: 'Skategoryzuj to',
        share: 'Udostępnij to mojemu księgowemu',
        nothing: 'Na razie nic',
    },
    teachersUnitePage: {
        teachersUnite: 'Nauczyciele, łączcie się',
        joinExpensifyOrg:
            'Dołącz do Expensify.org w eliminowaniu niesprawiedliwości na całym świecie. Obecna kampania „Teachers Unite” wspiera nauczycieli wszędzie, dzieląc koszty niezbędnych przyborów szkolnych.',
        iKnowATeacher: 'Znam nauczyciela',
        iAmATeacher: 'Jestem nauczycielem',
        personalKarma: {
            title: 'Włącz osobistą karmę',
            description: 'Przekaż 1 USD na Expensify.org za każde 500 USD wydane w miesiącu',
            stopDonationsPrompt: 'Czy na pewno chcesz przestać przekazywać darowizny na rzecz Expensify.org?',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: 'Świetnie! Udostępnij ich dane kontaktowe, abyśmy mogli się z nimi skontaktować.',
        introSchoolPrincipal: 'Wprowadzenie dla dyrektora szkoły',
        schoolPrincipalVerifyExpense:
            'Expensify.org dzieli koszt podstawowych przyborów szkolnych, aby uczniowie z rodzin o niskich dochodach mogli mieć lepsze warunki do nauki. Dyrektor Twojej szkoły zostanie poproszony o zweryfikowanie Twoich wydatków.',
        principalFirstName: 'Imię właściciela',
        principalLastName: 'Nazwisko osoby odpowiedzialnej',
        principalWorkEmail: 'Główny służbowy e-mail',
        updateYourEmail: 'Zaktualizuj swój adres e-mail',
        updateEmail: 'Zaktualizuj adres e-mail',
        schoolMailAsDefault: (contactMethodsRoute: string) =>
            `Zanim przejdziesz dalej, upewnij się, że ustawiłeś(-aś) swój szkolny e-mail jako domyślną metodę kontaktu. Możesz to zrobić w Ustawienia > Profil > <a href="${contactMethodsRoute}">Metody kontaktu</a>.`,
        error: {
            enterPhoneEmail: 'Wpisz prawidłowy adres e‑mail lub numer telefonu',
            enterEmail: 'Wpisz adres e-mail',
            enterValidEmail: 'Wpisz prawidłowy adres e‑mail',
            tryDifferentEmail: 'Spróbuj użyć innego adresu e-mail',
        },
    },
    cardTransactions: {
        notActivated: 'Nieaktywne',
        outOfPocket: 'Zwrotne',
        companySpend: 'Niezgodne z refundacją',
        personalCard: 'Karta osobista',
        companyCard: 'Karta firmowa',
        expensifyCard: 'Karta Expensify',
        travelBilling: 'Zbiorcze rozliczanie podróży',
        travelCard: 'Karta podróżna',
    },
    distance: {
        addStop: 'Dodaj przystanek',
        address: 'Adres',
        reuseRoute: 'Użyj ponownie trasy',
        reusePriorRoute: 'Użyj poprzedniej trasy',
        choosePreviousRoute: 'Wybierz jedną z poprzednich tras:',
        findARoute: 'Znajdź trasę',
        lastUsed: ({date}: {date: string}) => `Ostatnio użyto ${date}`,
        end: 'Koniec',
        waypointDescription: {
            start: 'Start',
            stop: 'Zatrzymaj',
        },
        mapPending: {
            title: 'Trwa mapowanie',
            subtitle: 'Mapa zostanie wygenerowana, gdy wrócisz do trybu online',
            onlineSubtitle: 'Chwileczkę, konfigurujemy mapę',
            errorTitle: 'Błąd mapy',
            errorSubtitle: 'Wystąpił błąd podczas ładowania mapy. Spróbuj ponownie.',
        },
        error: {
            selectSuggestedAddress: 'Wybierz sugerowany adres lub użyj bieżącej lokalizacji',
            mapOrGpsDistanceRequired: {
                title: 'Wymagaj GPS lub wpisania na mapie',
                description: 'W tym obszarze roboczym wymagane są wydatki za przejazdy oparte na mapie lub śledzone za pomocą GPS.',
            },
        },
        odometer: {
            startReading: 'Zacznij czytać',
            endReading: 'Zakończ czytanie',
            startAndEndReadings: (startReading: string, endReading: string) => `Początkowy stan licznika: ${startReading}, końcowy: ${endReading}`,
            saveForLater: 'Zapisz na później',
            totalDistance: 'Całkowity dystans',
            startMessageWeb: 'Dodaj zdjęcie licznika kilometrów z <strong>początku</strong> swojej podróży. Przeciągnij tutaj plik lub wybierz go, aby przesłać.',
            endMessageWeb: 'Dodaj zdjęcie licznika przebiegu z <strong>końca</strong> swojej podróży. Przeciągnij tutaj plik lub wybierz jeden, aby go przesłać.',
            startTitle: 'Zdjęcie licznika na początku',
            endTitle: 'Końcowe zdjęcie licznika przebiegu',
            deleteOdometerPhoto: 'Usuń zdjęcie licznika przebiegu',
            deleteOdometerPhotoConfirmation: 'Na pewno chcesz usunąć to zdjęcie licznika?',
            cameraAccessRequired: 'Aby robić zdjęcia, wymagany jest dostęp do aparatu.',
            snapPhotoStart: '<muted-text-label>Zrób zdjęcie licznika kilometrów na <strong>początku</strong> podróży.</muted-text-label>',
            snapPhotoEnd: '<muted-text-label>Zrób zdjęcie licznika kilometrów na <strong>koniec</strong> swojej podróży.</muted-text-label>',
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `Oryginał: ${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `Usunięto ${distance} milę dojazdową`,
                    other: `Usunięto ${distance} mil dojazdowych`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `Usunięto ${distance} kilometr dojazdu`,
                    other: `Usunięto ${distance} kilometrów dojazdów`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `Usunięto ${distance} dojazdowych ${unit} na podstawie ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">ustawienia odległości w przestrzeni roboczej</a>` : 'ustawienia odległości w przestrzeni roboczej'}.`,
        },
    },
    gps: {
        error: {
            failedToStart: 'Nie udało się uruchomić śledzenia lokalizacji.',
            failedToGetPermissions: 'Nie udało się uzyskać wymaganych uprawnień lokalizacji.',
        },
        trackingDistance: 'Śledzenie dystansu...',
        stopped: 'Zatrzymano',
        start: 'Start',
        stop: 'Zatrzymaj',
        save: 'Zapisz',
        resume: 'Wznów',
        discard: 'Odrzuć',
        edit: 'Edytuj',
        editStop: 'Edytuj przystanek',
        totalDistance: 'Całkowity dystans',
        discardDistanceTrackingModal: {
            title: 'Odrzuć śledzenie dystansu',
            prompt: 'Na pewno? Spowoduje to porzucenie Twojej bieżącej ścieżki i nie będzie można tego cofnąć.',
            confirm: 'Odrzuć śledzenie dystansu',
        },
        zeroDistanceTripModal: {
            title: 'Nie można utworzyć wydatku',
            prompt: 'Nie możesz utworzyć wydatku z takim samym miejscem początkowym i końcowym.',
        },
        locationRequiredModal: {
            title: 'Wymagany dostęp do lokalizacji',
            prompt: 'Zezwól na dostęp do lokalizacji w ustawieniach urządzenia, aby rozpocząć śledzenie dystansu GPS.',
            allow: 'Zezwól',
        },
        androidBackgroundLocationRequiredModal: {
            title: 'Wymagany dostęp do lokalizacji w tle',
            prompt: 'Zezwól na dostęp do lokalizacji w tle w ustawieniach urządzenia (opcja „Zawsze zezwalaj”), aby uruchomić śledzenie dystansu GPS.',
        },
        preciseLocationRequiredModal: {
            title: 'Wymagana dokładna lokalizacja',
            prompt: 'Włącz proszę „dokładną lokalizację” w ustawieniach urządzenia, aby rozpocząć śledzenie dystansu GPS.',
        },
        desktop: {
            title: 'Śledź dystans na swoim telefonie',
            subtitle: 'Automatycznie rejestruj mile lub kilometry za pomocą GPS i natychmiast zamieniaj przejazdy w wydatki.',
            button: 'Pobierz aplikację',
        },
        notification: {
            title: 'Trwa śledzenie GPS',
            body: 'Przejdź do aplikacji, aby dokończyć',
        },
        continueGpsTripModal: {
            title: 'Kontynuować rejestrowanie trasy GPS?',
            prompt: 'Wygląda na to, że aplikacja została zamknięta podczas Twojej ostatniej trasy GPS. Czy chcesz kontynuować nagrywanie z tamtej trasy?',
            confirm: 'Kontynuuj podróż',
            cancel: 'Zobacz podróż',
        },
        signOutWarningTripInProgress: {
            title: 'Trwa śledzenie GPS',
            prompt: 'Czy na pewno chcesz odrzucić podróż i się wylogować?',
            confirm: 'Odrzuć i wyloguj się',
        },
        switchToODWarningTripInProgress: {
            title: 'Trwa śledzenie GPS',
            prompt: 'Czy na pewno chcesz zatrzymać śledzenie GPS i przełączyć się na Expensify Classic?',
            confirm: 'Zatrzymaj i przełącz',
        },
        switchAccountWarningTripInProgress: {title: 'Trwa śledzenie GPS', prompt: 'Na pewno chcesz zatrzymać śledzenie GPS i przełączyć konto?', confirm: 'Zatrzymaj i przełącz'},
        locationServicesRequiredModal: {
            title: 'Wymagany dostęp do lokalizacji',
            confirm: 'Otwórz ustawienia',
            prompt: 'Zezwól na dostęp do lokalizacji w ustawieniach urządzenia, aby rozpocząć śledzenie dystansu GPS.',
        },
        gpsFloatingPillText: 'Trwa śledzenie GPS...',
        liveActivity: {subtitle: 'Śledzenie dystansu', button: 'Zobacz postęp', lockScreenBadgeText: 'Dystans', lockScreenTrackingText: 'Śledzenie...'},
    },
    reportCardLostOrDamaged: {
        screenTitle: 'Świadectwo zgubione lub uszkodzone',
        nextButtonLabel: 'Dalej',
        reasonTitle: 'Dlaczego potrzebujesz nowej karty?',
        cardDamaged: 'Moja karta została uszkodzona',
        cardLostOrStolen: 'Moja karta została zgubiona lub skradziona',
        confirmAddressTitle: 'Potwierdź adres korespondencyjny dla swojej nowej karty.',
        cardDamagedInfo: 'Twoja nowa karta dotrze w ciągu 2–3 dni roboczych. Twoja obecna karta będzie działać do momentu aktywacji nowej.',
        cardLostOrStolenInfo: 'Twoja obecna karta zostanie trwale dezaktywowana, gdy tylko złożysz zamówienie. Większość kart dociera w ciągu kilku dni roboczych.',
        address: 'Adres',
        deactivateCardButton: 'Dezaktywuj kartę',
        shipNewCardButton: 'Wyślij nową kartę',
        addressError: 'Adres jest wymagany',
        reasonError: 'Powód jest wymagany',
        successTitle: 'Twoja nowa karta jest w drodze!',
        successDescription: 'Będziesz musieć aktywować ją, gdy dotrze za kilka dni roboczych. W międzyczasie możesz korzystać z wirtualnej karty.',
    },
    eReceipt: {
        guaranteed: 'Gwarantowany e-paragon',
        transactionDate: 'Data transakcji',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: 'Rozpocznij czat, <success><strong>poleć znajomego</strong></success>.',
            header: 'Rozpocznij czat, poleć znajomego',
            closeAccessibilityLabel: 'Zamknij, rozpocznij czat, poleć znajomego, baner',
            body: 'Chcesz, aby Twoi znajomi też korzystali z Expensify? Po prostu rozpocznij z nimi czat, a my zajmiemy się resztą.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: 'Złóż raport wydatków, <success><strong>poleć swój zespół</strong></success>.',
            header: 'Wyślij wydatek, poleć swój zespół',
            closeAccessibilityLabel: 'Zamknij, prześlij wydatek, poleć swój zespół, baner',
            body: 'Chcesz, aby Twój zespół też korzystał z Expensify? Po prostu prześlij im wydatek, a my zajmiemy się resztą.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: 'Poleć znajomego',
            body: 'Chcesz, żeby Twoi znajomi też korzystali z Expensify? Po prostu czatuj, płać lub dziel z nimi wydatki, a my zajmiemy się resztą. Albo po prostu udostępnij swój link zaproszeniowy!',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: 'Poleć znajomego',
            header: 'Poleć znajomego',
            body: 'Chcesz, żeby Twoi znajomi też korzystali z Expensify? Po prostu czatuj, płać lub dziel z nimi wydatki, a my zajmiemy się resztą. Albo po prostu udostępnij swój link zaproszeniowy!',
        },
        copyReferralLink: 'Skopiuj link z zaproszeniem',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `Porozmawiaj ze swoim opiekunem klienta w <a href="${href}">${adminReportName}</a>, żeby uzyskać pomoc`,
        default: `Napisz do <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link>, żeby uzyskać pomoc z konfiguracją`,
    },
    violations: {
        allTagLevelsRequired: 'Wszystkie tagi są wymagane',
        autoReportedRejectedExpense: 'Ten wydatek został odrzucony.',
        billableExpense: 'Rozliczalne już nieważne',
        cashExpenseWithNoReceipt: (formattedLimit?: string) => `Wymagany paragon${formattedLimit ? `powyżej ${formattedLimit}` : ''}`,
        categoryNotAllowed: 'Kategoria niedozwolona',
        categoryOutOfPolicy: 'Kategoria nie jest już prawidłowa',
        conversionSurcharge: (surcharge: number) => `Zastosowano prowizję za przewalutowanie w wysokości ${surcharge}%`,
        customUnitOutOfPolicy: 'Stawka nie jest ważna dla tego workspace’u',
        duplicatedTransaction: 'Potencjalny duplikat',
        fieldRequired: 'Pola raportu są wymagane',
        futureDate: 'Przyszła data jest niedozwolona',
        inactiveVendor: 'Dostawca nie jest już prawidłowy',
        invoiceMarkup: (invoiceMarkup: number) => `Podwyższono o ${invoiceMarkup}%`,
        maxAge: (maxAge: number) => `Data starsza niż ${maxAge} dni`,
        missingCategory: 'Brak kategorii',
        missingComment: 'Wymagany opis dla wybranej kategorii',
        missingAttendees: 'Wymaganych jest wielu uczestników dla tej kategorii',
        missingTag: (tagName?: string) => `Brak ${tagName ?? 'etykieta'}`,
        modifiedAmount: (type?: ViolationDataType, displayPercentVariance?: number) => {
            switch (type) {
                case 'distance':
                    return 'Kwota różni się od obliczonego dystansu';
                case 'card':
                    return 'Kwota większa niż transakcja kartą';
                default:
                    if (displayPercentVariance) {
                        return `Kwota o ${displayPercentVariance}% wyższa niż zeskanowany paragon`;
                    }
                    return 'Kwota wyższa niż zeskanowany paragon';
            }
        },
        modifiedDate: 'Data różni się od zeskanowanego paragonu',
        increasedDistance: (formattedRouteDistance?: string) =>
            formattedRouteDistance ? `Dystans przekracza obliczoną trasę ${formattedRouteDistance}` : 'Dystans przekracza obliczoną trasę',
        nonExpensiworksExpense: 'Wydatek spoza Expensiworks',
        overAutoApprovalLimit: (formattedLimit: string) => `Wydatek przekracza automatyczny limit zatwierdzania w wysokości ${formattedLimit}`,
        overCategoryLimit: (formattedLimit: string) => `Kwota przekracza limit kategorii w wysokości ${formattedLimit}/osobę`,
        overLimit: (formattedLimit: string) => `Kwota powyżej limitu ${formattedLimit}/osobę`,
        overTripLimit: (formattedLimit: string) => `Kwota powyżej limitu ${formattedLimit}/podróż`,
        overLimitAttendee: (formattedLimit: string) => `Kwota powyżej limitu ${formattedLimit}/osobę`,
        perDayLimit: (formattedLimit: string) => `Kwota przekraczająca dzienny limit kategorii ${formattedLimit}/osobę`,
        receiptNotSmartScanned: 'Ręcznie dodano paragon i szczegóły wydatku.',
        receiptRequired: (formattedLimit?: string, category?: string) => {
            if (formattedLimit && category) {
                return `Wymagany paragon powyżej limitu kategorii ${formattedLimit}`;
            }
            if (formattedLimit) {
                return `Wymagany paragon powyżej ${formattedLimit}`;
            }
            if (category) {
                return `Wymagany paragon powyżej limitu kategorii`;
            }
            return 'Wymagany paragon';
        },
        itemizedReceiptRequired: (formattedLimit?: string) => `Wymagany paragon z wyszczególnieniem pozycji${formattedLimit ? `powyżej ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes: string | string[]) => {
            const preMessage = 'Zabroniony wydatek:';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `alkohol`;
                    case 'gambling':
                        return `hazard`;
                    case 'tobacco':
                        return `tytoń`;
                    case 'adultEntertainment':
                        return `rozrywka dla dorosłych`;
                    case 'hotelIncidentals':
                        return `dodatkowe opłaty hotelowe`;
                    case 'giftCard':
                        return `zakup kart podarunkowych`;
                    case 'handwrittenReceipt':
                        return `odręczne paragony`;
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
        reviewRequired: 'Wymagana weryfikacja',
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
                return 'Nie można automatycznie dopasować paragonu z powodu zerwanego połączenia z bankiem.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return 'Nie można automatycznie dopasować paragonu z powodu tymczasowego problemu z bankiem. Spróbuj ponownie później.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return 'Nie można automatycznie dopasować paragonu, ponieważ połączenie z bankiem wymaga ponownego uwierzytelnienia.';
                    }
                    return isMarkAsCash
                        ? `Nie można automatycznie dopasować paragonu, bo Twoje połączenie z bankiem wymaga ponownego uwierzytelnienia. Oznacz jako gotówkę, żeby zignorować, albo <a href="${connectionLink}">połącz ponownie</a>, żeby dopasować paragon.`
                        : `Nie można automatycznie dopasować paragonu, ponieważ połączenie z bankiem wymaga ponownego uwierzytelnienia. <a href="${connectionLink}">Połącz ponownie</a>, aby dopasować paragon.`;
                }
                return isAdmin
                    ? `Połączenie z bankiem wymaga ponownego uwierzytelnienia. <a href="${companyCardPageURL}">Połącz ponownie, żeby dopasować paragon</a>`
                    : 'Połączenie z bankiem wymaga ponownego uwierzytelnienia. Poproś administratora o ponowne połączenie, żeby dopasować paragon.';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return 'Nie można automatycznie dopasować paragonu z powodu zerwanego połączenia z bankiem.';
                }
                return isMarkAsCash
                    ? `Nie można automatycznie dopasować paragonu z powodu zerwanego połączenia z kartą. Oznacz wydatek jako gotówkę, aby go zignorować, albo <a href="${connectionLink}">napraw kartę</a>, żeby dopasować paragon.`
                    : `Nie można automatycznie dopasować paragonu z powodu zerwanego połączenia z kartą. <a href="${connectionLink}">Napraw kartę</a>, żeby dopasować paragon.`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin
                    ? `Połączenie z bankiem zostało zerwane. <a href="${companyCardPageURL}">Połącz ponownie, aby dopasować paragon</a>`
                    : 'Połączenie z bankiem zostało zerwane. Poproś administratora o ponowne połączenie, aby dopasować paragon.';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin ? `Poproś ${member}, żeby oznaczył to jako gotówkę albo poczekaj 7 dni i spróbuj ponownie` : 'Oczekuje na połączenie z transakcją z karty.';
            }
            return '';
        },
        brokenConnection530Error: 'Paragon oczekuje z powodu przerwanego połączenia z bankiem',
        brokenConnection531Error: 'Nie można automatycznie dopasować paragonu z powodu tymczasowego problemu z bankiem. Spróbuj ponownie później.',
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Oczekuje na rachunek z powodu przerwanego połączenia z bankiem. Rozwiąż problem w sekcji <a href="${workspaceCompanyCardRoute}">Karty firmowe</a>.</muted-text-label>`,
        memberBrokenConnectionError: 'Paragon oczekuje z powodu zerwanego połączenia z bankiem. Poproś administratora przestrzeni roboczej o rozwiązanie problemu.',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Paragon oczekuje, ponieważ połączenie z bankiem wymaga ponownego uwierzytelnienia. Rozwiąż problem w sekcji <a href="${workspaceCompanyCardRoute}">Karty firmowe</a>.</muted-text-label>`,
        memberReauthConnectionError: 'Paragon oczekuje, ponieważ połączenie z bankiem wymaga ponownego uwierzytelnienia. Poproś administratora przestrzeni roboczej o rozwiązanie problemu.',
        markAsCashToIgnore: 'Oznacz jako gotówkę, aby zignorować i poprosić o płatność.',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: 'sprzedawcy', date: 'daty', amount: 'kwoty'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                const fieldList = translated.join(translated.length > 2 ? ', ' : ' i ');
                return `Skanowanie paragonu nie powiodło się — brak ${fieldList}.${canEdit ? ' Wpisz szczegóły ręcznie.' : ''}`;
            }
            return `Skanowanie paragonu nie powiodło się.${canEdit ? 'Wpisz szczegóły ręcznie.' : ''}`;
        },
        receiptGeneratedWithAI: 'Potencjalny paragon wygenerowany przez AI',
        someTagLevelsRequired: (tagName?: string) => `Brak ${tagName ?? 'Tag'}`,
        tagOutOfPolicy: (tagName?: string) => `${tagName ?? 'Tag'} nie jest już ważny`,
        taxAmountChanged: 'Kwota podatku została zmieniona',
        taxOutOfPolicy: (taxName?: string) => `${taxName ?? 'Podatek'} nie jest już prawidłowy`,
        taxRateChanged: 'Zmodyfikowano stawkę podatku',
        taxRequired: 'Brak stawki podatku',
        none: 'Brak',
        taxCodeToKeep: 'Wybierz, który kod podatkowy zachować',
        tagToKeep: 'Wybierz, który znacznik zachować',
        isTransactionReimbursable: 'Wybierz, czy transakcja jest podlegająca zwrotowi',
        merchantToKeep: 'Wybierz, którego sprzedawcę zachować',
        descriptionToKeep: 'Wybierz, który opis zachować',
        categoryToKeep: 'Wybierz, którą kategorię zachować',
        isTransactionBillable: 'Wybierz, czy transakcja jest refakturowalna',
        keepThisOne: 'Zostaw ten',
        confirmDetails: `Potwierdź szczegóły, które zachowujesz`,
        confirmDuplicatesInfo: `Zduplikowane pozycje, których nie zachowasz, zostaną pozostawione do usunięcia przez osobę, która je przesłała.`,
        confirmDuplicatesRemovedInfo: `Zduplikowane pozycje, których nie zachowasz, zostaną usunięte.`,
        hold: 'Ten wydatek został wstrzymany',
        resolvedDuplicates: 'rozwiązano duplikat',
        companyCardRequired: 'Wymagane zakupy kartą firmową',
        noRoute: 'Wybierz prawidłowy adres',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `Stawka jest ważna tylko od ${startDate} do ${endDate}`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `Stawka jest ważna tylko od ${startDate}`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `Stawka jest ważna tylko do ${endDate}`,
        cannotMergeDuplicates: 'Możesz łączyć wydatki tylko w szkicach lub otwartych raportach. Wycofaj go i spróbuj ponownie.',
        cannotMergeCardDuplicates: 'Wydatków kartowych nie można łączyć ze sobą. Wróć i wybierz Zachowaj wszystko.',
        cannotRemoveCardDuplicate: 'Wydatków kartowych nie można usunąć. Wróć i zachowaj wydatek kartowy.',
        overCategoryLimitPerNight: (formattedLimit: string) => `Cena za noc powyżej limitu kategorii ${formattedLimit}/osoba`,
        shortName: {
            allTagLevelsRequired: 'Wymagane są wszystkie tagi',
            autoReportedRejectedExpense: 'Wydatek odrzucony',
            billableExpense: 'Opcja rozliczalne nie jest już dostępna',
            cashExpenseWithNoReceipt: 'Wymagany paragon',
            categoryNotAllowed: 'Kategoria niedozwolona',
            categoryOutOfPolicy: 'Kategoria już nieaktualna',
            companyCardRequired: 'Wymagana karta firmowa',
            conversionSurcharge: 'Naliczono opłatę za przewalutowanie',
            customUnitOutOfPolicy: 'Stawka nie jest prawidłowa dla tego przestrzeni roboczej',
            customUnitRateOutOfDateRange: 'Stawka poza obowiązującymi datami',
            duplicatedTransaction: 'Potencjalny duplikat',
            fieldRequired: 'Pole raportu jest wymagane',
            futureDate: 'Przyszła data jest niedozwolona',
            hold: 'Wydatek wstrzymany',
            inactiveVendor: 'Dostawca nie jest już prawidłowy',
            increasedDistance: 'Dystans przekracza trasę',
            invoiceMarkup: 'Faktura oznaczona',
            itemizedReceiptRequired: 'Wymagany rachunek z wyszczególnieniem pozycjii',
            maxAge: 'Data starsza niż maksymalny wiek wydatku',
            missingAttendees: 'Wymagani uczestnicy',
            missingCategory: 'Brak kategorii',
            missingComment: 'Wymagany opis',
            missingTag: 'Brakujący tag',
            modifiedAmount: 'Kwota zmodyfikowana',
            modifiedDate: 'Data modyfikacji',
            noRoute: 'Brak prawidłowej trasy',
            nonExpensiworksExpense: 'Wydatek spoza Expensiworks',
            overAutoApprovalLimit: 'Powyżej limitu automatycznej akceptacji',
            overCategoryLimit: 'Powyżej limitu kategorii',
            overLimit: 'Przekroczono limit',
            overTripLimit: 'Poza limitem podróży',
            perDayLimit: 'Powyżej dziennego limitu',
            prohibitedExpense: 'Zabroniony wydatek',
            receiptGeneratedWithAI: 'Możliwy paragon wygenerowany przez AI',
            receiptNotSmartScanned: 'Paragon dodany ręcznie',
            receiptRequired: 'Wymagany paragon',
            rter: 'Oczekiwanie na dopasowanie karty',
            smartscanFailed: 'Skanowanie paragonu nie powiodło się',
            someTagLevelsRequired: 'Tag wymagany',
            tagOutOfPolicy: 'Tag nie jest już ważny',
            overLimitAttendee: 'Przekroczono limit osób',
            customRules: 'Naruszenie reguły niestandardowej',
            ruleViolation: 'Naruszenie reguły',
            taxAmountChanged: 'Zmodyfikowano kwotę podatku',
            taxOutOfPolicy: 'Stawka podatku nie jest już ważna',
            taxRateChanged: 'Zmodyfikowano stawkę podatku',
            taxRequired: 'Brak stawki podatku',
            nonDefaultAmount: 'Kwota niestandardowa',
            nonDefaultBillable: 'Niedomyślne ustawienie rozliczalności',
            nonDefaultCategory: 'Kategoria niestandardowa',
            nonDefaultComment: 'Niestandardowy opis',
            nonDefaultMerchant: 'Niedomyślny sprzedawca',
            nonDefaultReimbursable: 'Niedomyslne ustawienie zwrotu kosztów',
            nonDefaultTag: 'Tag inny niż domyślny',
            nonDefaultTax: 'Podatek niestandardowy',
            nonDefaultVendor: 'Dostawca inny niż domyślny',
        },
        ruleViolation: {
            fallback: 'Narusza politykę wydatków',
            anyExpense: 'Dowolny wydatek',
            expense: (adjectives: string) => (adjectives ? `${adjectives} wydatek` : 'Wydatek'),
            perDiem: 'ryczałt dzienny',
            notExpenseType: (expenseType: string) => `nie jest typem ${expenseType}`,
            billable: {enabled: 'Do refakturowania', disabled: 'Niefakturowalne'},
            reimbursable: {enabled: 'Podlegające zwrotowi', disabled: 'Nierefundowane'},
            withoutCategory: 'bez kategorii',
            fromMerchant: (merchant: string) => `od ${merchant}`,
            notFromMerchant: (merchant: string) => `nie od ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `od sprzedawców zawierających ${merchant}`,
            notFromMerchantsContaining: (merchant: string) => `nie od sprzedawców zawierających ${merchant}`,
            withVendor: (vendor: string) => `z dostawcą ${vendor}`,
            withoutVendor: (vendor: string) => `bez sprzedawcy ${vendor}`,
            fromVendor: (vendor: string) => `od ${vendor}`,
            notFromVendor: (vendor: string) => `nie od ${vendor}`,
            overAmount: (amount: string) => `powyżej ${amount}`,
            amountOrMore: (amount: string) => `${amount} lub więcej`,
            underAmount: (amount: string) => `poniżej ${amount}`,
            amountOrLess: (amount: string) => `${amount} lub mniej`,
            withoutTag: 'bez tagu',
            tagged: (tag: string) => `oznaczono tagiem ${tag}`,
            inCurrency: (currency: string) => `w ${currency}`,
            notInCurrency: (currency: string) => `nie w ${currency}`,
            paidInCurrency: (currency: string) => `zapłacone w ${currency}`,
            notPaidInCurrency: (currency: string) => `niezapłacone w ${currency}`,
            attachment: 'załącznik',
            attribute: (attribute: string) => `${attribute}`,
            withAttributes: (attributes: string) => `z atrybutami ${attributes}`,
            withoutAttributes: (attributes: string) => `bez ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `u ${merchantCode}`,
        },
        nonDefaultAmount: 'Kwota różni się od domyślnej dla przestrzeni roboczej',
        nonDefaultBillable: 'Rozliczalne różni się od domyślnych ustawień przestrzeni roboczej',
        nonDefaultCategory: 'Kategoria różni się od domyślnej w przestrzeni roboczej',
        nonDefaultComment: 'Opis różni się od domyślnego ustawienia przestrzeni roboczej',
        nonDefaultMerchant: 'Sprzedawca różni się od domyślnego w przestrzeni roboczej',
        nonDefaultReimbursable: 'Do zwrotu, różni się od domyślnego ustawienia w przestrzeni roboczej',
        nonDefaultTag: 'Tag różni się od domyślnego ustawienia przestrzeni roboczej',
        nonDefaultTax: 'Podatek różni się od domyślnego ustawienia w przestrzeni roboczej',
        nonDefaultVendor: 'Dostawca różni się od domyślnego w przestrzeni roboczej',
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName: string) => `Pole ${fieldName} jest wymagane`,
        reportContainsExpensesWithViolations: 'Raport zawiera wydatki z naruszeniami.',
        reportHasErrors: 'Raport zawiera błędy.',
    },
    violationDismissal: {
        rter: {
            manual: 'oznaczył ten paragon jako gotówkę',
        },
        duplicatedTransaction: {
            manual: 'rozwiązano duplikat',
        },
    },
    videoPlayer: {
        play: 'Odtwórz',
        pause: 'Wstrzymaj',
        fullscreen: 'Pełny ekran',
        playbackSpeed: 'Prędkość odtwarzania',
        expand: 'Rozwiń',
        mute: 'Wycisz',
        unmute: 'Włącz dźwięk',
        normal: 'Normalny',
    },
    exitSurvey: {
        header: 'Zanim wyjdziesz',
        reasonPage: {
            title: 'Powiedz nam, dlaczego odchodzisz',
            subtitle: 'Zanim odejdziesz, powiedz nam proszę, dlaczego chcesz przełączyć się na Expensify Classic.',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Potrzebuję funkcji, która jest dostępna tylko w Expensify Classic.',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Nie rozumiem, jak korzystać z New Expensify.',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Rozumiem, jak korzystać z Nowego Expensify, ale wolę klasyczną wersję Expensify.',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Jakiej funkcji potrzebujesz, której nie ma w New Expensify?',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Co próbujesz zrobić?',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Dlaczego wolisz Expensify Classic?',
        },
        responsePlaceholder: 'Twoja odpowiedź',
        thankYou: 'Dziękujemy za opinię!',
        thankYouSubtitle: 'Twoje odpowiedzi pomogą nam stworzyć lepszy produkt do załatwiania spraw. Bardzo dziękujemy!',
        goToExpensifyClassic: 'Przełącz na Expensify Classic',
        offlineTitle: 'Wygląda na to, że utknąłeś tutaj…',
        offline:
            'Wygląda na to, że jesteś offline. Niestety Expensify Classic nie działa w trybie offline, ale Nowy Expensify tak. Jeśli wolisz korzystać z Expensify Classic, spróbuj ponownie, gdy będziesz mieć połączenie z internetem.',
        quickTip: 'Szybka porada...',
        quickTipSubTitle: 'Możesz przejść bezpośrednio do Expensify Classic, odwiedzając expensify.com. Dodaj ją do zakładek, aby mieć łatwy skrót!',
        bookACall: 'Umów rozmowę',
        bookACallTitle: 'Czy chcesz porozmawiać z product managerem?',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: 'Bezpośrednie czatowanie na wydatkach i raportach',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: 'Możliwość robienia wszystkiego na urządzeniu mobilnym',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: 'Podróże i wydatki z prędkością czatu',
        },
        bookACallTextTop: 'Przechodząc na Expensify Classic, stracisz dostęp do:',
        bookACallTextBottom:
            'Chętnie umówimy się z Tobą na rozmowę, aby zrozumieć dlaczego. Możesz zarezerwować rozmowę z jednym z naszych starszych menedżerów produktu, aby omówić swoje potrzeby.',
        takeMeToExpensifyClassic: 'Przejdź do Expensify Classic',
        goBackJustOnce: 'Wróć tylko raz',
    },
    systemMessage: {
        mergedWithCashTransaction: 'dopasowano paragon do tej transakcji',
        mergedExpenseDeleted: 'scalono wydatki i przeniesiono jeden do Usuniętych',
    },
    subscription: {
        authenticatePaymentCard: 'Uwierzytelnij kartę płatniczą',
        mobileReducedFunctionalityMessage: 'Nie możesz wprowadzać zmian w swoim abonamencie w aplikacji mobilnej.',
        badge: {
            freeTrial: ({count}: {count: number}) => ({
                one: 'Darmowy okres próbny: pozostał 1 dzień',
                few: `Darmowy okres próbny: pozostały ${count} dni`,
                many: `Darmowy okres próbny: pozostało ${count} dni`,
                other: `Darmowy okres próbny: pozostało ${count} dnia`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: 'Twoje dane płatnicze są nieaktualne',
                subtitle: (date: string) => `Zaktualizuj swoją kartę płatniczą do ${date}, aby nadal korzystać ze wszystkich ulubionych funkcji.`,
            },
            policyOwnerAmountOwedOverdue: {
                title: 'Nie można przetworzyć Twojej płatności',
                subtitle: (date?: string, purchaseAmountOwed?: string) =>
                    date && purchaseAmountOwed
                        ? `Twoja opłata z ${date} w wysokości ${purchaseAmountOwed} nie mogła zostać przetworzona. Dodaj kartę płatniczą, aby uregulować należną kwotę.`
                        : 'Dodaj kartę płatniczą, aby spłacić należną kwotę.',
            },
            policyOwnerUnderInvoicing: {
                title: 'Twoje dane płatnicze są nieaktualne',
                subtitle: (date: string) => `Twoja płatność jest przeterminowana. Prosimy opłacić fakturę do ${date}, aby uniknąć przerwy w świadczeniu usługi.`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: 'Twoje dane płatnicze są nieaktualne',
                subtitle: 'Twoja płatność jest zaległa. Proszę opłać swoją fakturę.',
            },
            billingDisputePending: {
                title: 'Nie można było obciążyć Twojej karty',
                subtitle: (amountOwed: number, cardEnding: string) =>
                    `Zakwestionowano naliczenie ${amountOwed} na karcie kończącej się na ${cardEnding}. Twoje konto będzie zablokowane do czasu wyjaśnienia sporu z Twoim bankiem.`,
            },
            cardAuthenticationRequired: {
                title: 'Twoja karta płatnicza nie została w pełni uwierzytelniona.',
                subtitle: (cardEnding: string) => `Aby aktywować swoją kartę płatniczą kończącą się na ${cardEnding}, dokończ proces uwierzytelniania.`,
            },
            insufficientFunds: {
                title: 'Nie można było obciążyć Twojej karty',
                subtitle: (amountOwed: number) =>
                    `Twoja karta płatnicza została odrzucona z powodu niewystarczających środków. Spróbuj ponownie lub dodaj nową kartę płatniczą, aby uregulować zaległe saldo w wysokości ${amountOwed}.`,
            },
            cardExpired: {
                title: 'Nie można było obciążyć Twojej karty',
                subtitle: (amountOwed: number) => `Twoja karta płatnicza wygasła. Dodaj nową kartę płatniczą, aby uregulować zaległe saldo w wysokości ${amountOwed}.`,
            },
            cardExpireSoon: {
                title: 'Twoja karta wkrótce wygaśnie',
                subtitle:
                    'Twoja karta płatnicza wygaśnie z końcem tego miesiąca. Kliknij poniższe menu z trzema kropkami, aby ją zaktualizować i dalej korzystać ze wszystkich ulubionych funkcji.',
            },
            retryBillingSuccess: {
                title: 'Sukces!',
                subtitle: 'Twoja karta została pomyślnie obciążona.',
            },
            retryBillingError: {
                title: 'Nie można było obciążyć Twojej karty',
                subtitle:
                    'Zanim spróbujesz ponownie, skontaktuj się bezpośrednio ze swoim bankiem, aby autoryzować obciążenia Expensify i usunąć ewentualne blokady. W przeciwnym razie spróbuj dodać inną kartę płatniczą.',
            },
            cardOnDispute: (amountOwed: string, cardEnding: string) =>
                `Zakwestionowano naliczenie ${amountOwed} na karcie kończącej się na ${cardEnding}. Twoje konto będzie zablokowane do czasu wyjaśnienia sporu z Twoim bankiem.`,
            preTrial: {
                title: 'Rozpocznij bezpłatny okres próbny',
                subtitle: 'Jako następny krok <a href="#">wypełnij swoją listę kontrolną konfiguracji</a>, aby Twój zespół mógł zacząć rozliczać wydatki.',
            },
            trialStarted: {
                title: ({count}: {count: number}) => ({
                    one: 'Okres próbny: pozostał 1 dzień!',
                    few: `Okres próbny: pozostały ${count} dni!`,
                    many: `Okres próbny: pozostało ${count} dni!`,
                    other: `Okres próbny: pozostało ${count} dnia!`,
                }),
                badgeTitle: ({count}: {count: number}) => ({
                    one: 'Pozostał 1 dzień!',
                    few: `Pozostały ${count} dni!`,
                    many: `Pozostało ${count} dni!`,
                    other: `Pozostało ${count} dnia!`,
                }),
                subtitle: 'Dodaj kartę płatniczą, aby nadal korzystać ze wszystkich swoich ulubionych funkcji.',
            },
            trialEnded: {
                title: 'Twój bezpłatny okres próbny dobiegł końca',
                subtitle: 'Dodaj kartę płatniczą, aby nadal korzystać ze wszystkich swoich ulubionych funkcji.',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `Twoja subskrypcja kończy się ${date}`,
                subtitle: 'Włącz automatyczne odnawianie, aby zachować obecną cenę.',
                manage: 'Zarządzaj',
            },
            earlyDiscount: {
                claimOffer: 'Odbierz ofertę',
                subscriptionPageTitle: (discountType: number) => `<strong>${discountType}% zniżki na pierwszy rok!</strong> Dodaj kartę płatniczą i rozpocznij roczną subskrypcję.`,
                onboardingChatTitle: (discountType: number) => `Oferta ograniczona czasowo: ${discountType}% zniżki na pierwszy rok!`,
                subtitle: (days: number, hours: number, minutes: number, seconds: number) => `Odbierz w ciągu ${days > 0 ? `${days}d :` : ''}${hours}h : ${minutes}m : ${seconds}s`,
            },
            travelInvoiceOverdue: {
                title: 'Twoja faktura za podróż jest przeterminowana',
                subtitle: (date: string) => `Opłać fakturę za podróż do ${date}, żeby móc dalej rezerwować podróże.`,
            },
            travelInvoiceOverdueLocked: {title: 'Rezerwacja podróży jest wstrzymana', subtitle: 'Twoja faktura za podróż jest przeterminowana. Opłać ją, żeby znowu móc rezerwować podróże.'},
        },
        cardSection: {
            title: 'Płatność',
            subtitle: 'Dodaj kartę, aby opłacić swoją subskrypcję Expensify.',
            addCardButton: 'Dodaj kartę płatniczą',
            addPaymentCardTitle: 'Dodaj kartę płatniczą',
            addCard: 'Dodaj kartę',
            cardInfo: (name: string, expiration: string, currency: string) => `Nazwa: ${name}, Data ważności: ${expiration}, Waluta: ${currency}`,
            cardNextPayment: (nextPaymentDate: string) => `Data Twojej następnej płatności to ${nextPaymentDate}.`,
            cardEnding: (cardNumber: string) => `Karta kończąca się na ${cardNumber}`,
            changeCard: 'Zmień kartę płatniczą',
            changeCurrency: 'Zmień walutę płatności',
            cardNotFound: 'Nie dodano karty płatniczej',
            retryPaymentButton: 'Ponów płatność',
            authenticatePayment: 'Uwierzytelnij płatność',
            requestRefund: 'Poproś o zwrot',
            requestRefundModal: {
                full: 'Uzyskanie zwrotu jest proste – po prostu zdegraduj swoje konto przed następną datą rozliczenia, a otrzymasz zwrot. <br /> <br /> Uwaga: Degradacja konta oznacza, że Twoje przestrzenie robocze zostaną usunięte. Tego działania nie można cofnąć, ale zawsze możesz utworzyć nową przestrzeń roboczą, jeśli zmienisz zdanie.',
                confirm: 'Usuń przestrzeń(e) roboczą(e) i zdegraduj plan',
            },
            viewPaymentHistory: 'Wyświetl historię płatności',
        },
        yourPlan: {
            title: 'Twój plan',
            exploreAllPlans: 'Poznaj wszystkie plany',
            customPricing: 'Niestandardowe ceny',
            asLowAs: (price: string) => `już od ${price} za aktywnego członka/miesiąc`,
            pricePerMemberMonth: (price: string) => `${price} za członka/miesiąc`,
            pricePerMemberPerMonth: (price: string) => `${price} za członka miesięcznie`,
            perMemberMonth: 'za użytkownika/miesiąc',
            collect: {
                title: 'Zbierz',
                description: 'Plan dla małych firm, który zapewnia wydatki, podróże i czat.',
                priceAnnual: (lower: string, upper: string) => `Od ${lower}/aktywnego członka z Kartą Expensify do ${upper}/aktywnego członka bez Karty Expensify.`,
                pricePayPerUse: (lower: string, upper: string) => `Od ${lower}/aktywnego członka z Kartą Expensify do ${upper}/aktywnego członka bez Karty Expensify.`,
                benefit1: 'Skanowanie paragonów',
                benefit2: 'Zwroty kosztów',
                benefit3: 'Zarządzanie kartami służbowymi',
                benefit4: 'Zatwierdzanie wydatków i podróży',
                benefit5: 'Rezerwacja podróży i zasady',
                benefit6: 'Integracje QuickBooks/Xero',
                benefit7: 'Rozmawiaj o wydatkach, raportach i pokojach',
                benefit8: 'Wsparcie AI i człowieka',
            },
            control: {
                title: 'Sterowanie',
                description: 'Wydatki, podróże służbowe i czat dla większych firm.',
                priceAnnual: (lower: string, upper: string) => `Od ${lower}/aktywnego członka z Kartą Expensify do ${upper}/aktywnego członka bez Karty Expensify.`,
                pricePayPerUse: (lower: string, upper: string) => `Od ${lower}/aktywnego członka z Kartą Expensify do ${upper}/aktywnego członka bez Karty Expensify.`,
                benefit1: 'Wszystko w pakiecie Collect',
                benefit2: 'Wielopoziomowe przepływy zatwierdzania',
                benefit3: 'Niestandardowe zasady wydatków',
                benefit4: 'Integracje ERP (NetSuite, Sage Intacct, Oracle, Certinia)',
                benefit5: 'Integracje HR (Gusto, TriNet, Workday)',
                benefit6: 'SAML/SSO',
                benefit7: 'Niestandardowe analizy i raportowanie',
                benefit8: 'Budżetowanie',
            },
            thisIsYourCurrentPlan: 'To Twój obecny plan',
            downgrade: 'Zmień na Collect',
            upgrade: 'Ulepsz do Control',
            addMembers: 'Dodaj członków',
            saveWithExpensifyTitle: 'Oszczędzaj z Kartą Expensify',
            saveWithExpensifyDescription: 'Skorzystaj z naszego kalkulatora oszczędności, żeby zobaczyć, jak zwrot gotówki z Karty Expensify może obniżyć twój rachunek w Expensify.',
            saveWithExpensifyButton: 'Dowiedz się więcej',
            plan: 'Plan',
        },
        compareModal: {
            comparePlans: 'Porównaj plany',
            subtitle: `<muted-text>Odblokuj potrzebne funkcje dzięki planowi odpowiedniemu dla Ciebie. <a href="${CONST.PRICING}">Zobacz naszą stronę z cenami</a>, aby poznać pełne porównanie funkcji wszystkich planów.</muted-text>`,
        },
        details: {
            title: 'Szczegóły subskrypcji',
            annual: 'Abonament roczny',
            creditBalance: 'Saldo kredytowe',
            taxExempt: 'Poproś o status zwolnienia z podatku',
            taxExemptEnabled: 'Zwolnione z podatku',
            payPerUse: 'Płać za użycie',
            subscriptionSize: 'Rozmiar subskrypcji',
            zeroCommitment: 'Zero zobowiązań przy obniżonej rocznej stawce subskrypcji',
        },
        subscriptionSize: {
            title: 'Rozmiar subskrypcji',
            yourSize: 'Rozmiar Twojej subskrypcji to liczba wolnych miejsc, które w danym miesiącu mogą zostać zajęte przez dowolnych aktywnych członków.',
            eachMonth:
                'Każdego miesiąca Twoja subskrypcja obejmuje do liczby aktywnych członków ustawionej powyżej. Za każdym razem, gdy zwiększysz rozmiar subskrypcji, rozpoczniesz nową 12‑miesięczną subskrypcję w tym nowym rozmiarze.',
            note: 'Uwaga: aktywny członek to każda osoba, która utworzyła, edytowała, przesłała, zatwierdziła, zrefundowała lub wyeksportowała dane wydatków powiązane z przestrzenią roboczą Twojej firmy.',
            confirmDetails: 'Potwierdź szczegóły nowej subskrypcji rocznej:',
            subscriptionSize: 'Rozmiar subskrypcji',
            activeMembers: (size: number) => `${size} aktywnych członków/miesiąc`,
            subscriptionRenews: 'Odnowienie subskrypcji',
            youCantDowngrade: 'Nie możesz przejść na niższy plan w trakcie rocznej subskrypcji.',
            youAlreadyCommitted: (size: number, date: string) =>
                `Zobowiązałeś(-aś) się już do rocznej subskrypcji w rozmiarze ${size} aktywnych członków miesięcznie do ${date}. Możesz przejść na subskrypcję płatną za użycie w dniu ${date}, wyłączając automatyczne odnawianie.`,
            error: {
                size: 'Wprowadź prawidłowy rozmiar subskrypcji',
                sameSize: 'Wprowadź liczbę inną niż Twój obecny rozmiar subskrypcji',
            },
        },
        paymentCard: {
            addPaymentCard: 'Dodaj kartę płatniczą',
            enterPaymentCardDetails: 'Wprowadź dane swojej karty płatniczej',
            security: 'Expensify jest zgodny z PCI-DSS, używa szyfrowania na poziomie bankowym i wykorzystuje redundantną infrastrukturę, aby chronić Twoje dane.',
            learnMoreAboutSecurity: 'Dowiedz się więcej o naszych zabezpieczeniach.',
        },
        expensifyCode: {
            title: 'Kod Expensify',
            discountCode: 'Kod rabatowy',
            enterCode: 'Wprowadź kod Expensify, aby zastosować go do swojej subskrypcji.',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `Otrzymasz ${promoDiscount}% zniżki na kolejne ${validBillingCycles ? `${validBillingCycles} ` : ''}opłaty rozliczeniowe.`,
            apply: 'Zastosuj',
            error: {
                invalid: 'Ten kod jest nieprawidłowy',
            },
        },
        paymentHistory: {
            title: 'Zobacz historię płatności',
            subtitle: 'Pełna miesięczna historia płatności obciążających to konto.',
            payments: 'Płatności',
            inclTax: 'z VAT',
            empty: 'Brak płatności.',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 aktywny użytkownik',
                few: `${count} aktywni użytkownicy`,
                many: `${count} aktywnych użytkowników`,
                other: `${count} aktywnego użytkownika`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 członek',
                few: `${count} członkowie`,
                many: `${count} członków`,
                other: `${count} członka`,
            }),
            state: {paid: 'Opłacone', cleared: 'Rozliczono', failed: 'Niepowodzenie', refunded: 'Zwrócono', disputed: 'Kwestionowana', balanceTransfer: 'Przelew salda'},
            details: 'Szczegóły płatności',
            badge: {
                balanceTransferTo: ({email}: {email: string}) => `Przelew salda do ${email}`,
                balanceTransferFrom: ({email}: {email: string}) => `Przelew salda od ${email}`,
                disputedPending: ({date}: {date: string}) => `Zakwestionowano ${date} (Oczekujące)`,
                disputedRefunded: ({date}: {date: string}) => `Zakwestionowano ${date} (Zwrócono)`,
                disputedClosed: ({date}: {date: string}) => `Zakwestionowano ${date} (Zamknięte)`,
                refundedOn: ({date}: {date: string}) => `Zwrócono ${date}`,
                refundedAmountOn: ({amount, date}: {amount: string; date: string}) => `Zwrócono ${amount} ${date}`,
            },
            billedTo: 'Obciążono',
            activity: 'Aktywność',
            findActiveUser: 'Znajdź aktywnego użytkownika',
            findMember: 'Znajdź członka',
            viewReceipt: 'Wyświetl paragon',
            viewInvoice: 'Wyświetl fakturę',
        },
        subscriptionSettings: {
            title: 'Ustawienia subskrypcji',
            annual: 'Roczny',
            autoRenew: 'Automatyczne odnawianie',
            autoIncrease: 'Automatycznie zwiększaj liczbę rocznych stanowisk',
            disableAutoRenew: 'Wyłącz automatyczne odnawianie',
            helpUsImprove: 'Pomóż nam ulepszyć Expensify',
            whatsMainReason: 'Jaki jest główny powód wyłączenia automatycznego odnawiania?',
            renewsOn: (date: string) => `Odnawia się ${date}.`,
            pricingConfiguration: 'Cena zależy od konfiguracji. Żeby zapłacić jak najmniej, wybierz roczną subskrypcję i zamów Kartę Expensify.',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>Dowiedz się więcej na naszej <a href="${CONST.PRICING}">stronie z cenami</a> albo porozmawiaj z naszym zespołem w swoim ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">pokój #admins.</a>` : 'pokój #admins'}</muted-text>`,
            estimatedPrice: 'Szacunkowa cena',
            changesBasedOn: 'To się zmienia w zależności od korzystania z Karty Expensify i poniższych opcji subskrypcji.',
            collectBillingDescription: 'Przestrzenie robocze Collect są rozliczane miesięcznie za każdego członka, bez rocznego zobowiązania.',
            pricing: 'Cennik',
            subscriptionType: 'Typ subskrypcji',
            memberCount: ({count}: {count: number}) => ({
                one: '1 członek',
                other: `${count} członków`,
            }),
            sizeNotSet: `<muted-text-label>Jeśli teraz nie ustawisz rozmiaru swojej subskrypcji, ustawimy go automatycznie na podstawie liczby aktywnych członków w pierwszym miesiącu. <a href="${CONST.PRICING}">Dowiedz się więcej</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `Zastosowano ${code}`,
            addExpensifyCode: 'Dodaj kod Expensify',
            saveWithAnnualSubscription: 'Oszczędzaj z roczną subskrypcją',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `Oszczędzaj do ${amountWithCurrency}/miesiąc na aktywnego członka. Dodatkowe miejsca są dodawane automatycznie, gdy liczba aktywnych użytkowników przekroczy twoją subskrypcję, co wydłuży roczną datę zakończenia.`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>Wybierz roczną subskrypcję i Kartę Expensify, żeby zapłacić jak najmniej. Więcej informacji znajdziesz na naszej <a href="${CONST.PRICING}">stronie z cenami</a> albo na czacie z naszym zespołem w swoim ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">pokój #admins.</a>` : 'pokój #admins'}</muted-text>`,
            secretExpensifyCodeApplied: 'Kod Expensify zastosowany',
        },
        cancelSubscription: {
            title: 'Anuluj subskrypcję',
            subtitle: 'Jaki jest główny powód, dla którego prosisz o anulowanie subskrypcji?',
            subscriptionCanceled: {
                title: 'Subskrypcja anulowana',
                subtitle: 'Twoja subskrypcja roczna została anulowana.',
                info: 'Jeśli chcesz nadal korzystać ze swojego(-ich) workspace’u(-ów) w modelu płatności za użycie, wszystko jest gotowe.',
                preventFutureActivity: (workspacesListRoute: string) =>
                    `Jeśli chcesz zapobiec przyszłej aktywności i obciążeniom, musisz <a href="${workspacesListRoute}">usunąć swoje przestrzenie robocze</a>. Pamiętaj, że po usunięciu przestrzeni roboczych zostaniesz obciążony za wszelką nierozliczoną aktywność z bieżącego miesiąca kalendarzowego.`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `Aby zapobiec przyszłej aktywności i naliczeniom, <a href="${workspacesListRoute}">zarchiwizuj wszystkie swoje płatne przestrzenie robocze</a>. Zarchiwizowane przestrzenie robocze z rozliczaną aktywnością w bieżącym miesiącu nadal będą uwzględnione na twoim rachunku.`,
            },
            requestSubmitted: {
                title: 'Wniosek wysłany',
                subtitle:
                    'Dziękujemy za informację, że jesteś zainteresowany(-a) anulowaniem swojej subskrypcji. Rozpatrujemy Twoją prośbę i wkrótce skontaktujemy się z Tobą na czacie z <concierge-link>Concierge</concierge-link>.',
            },
            acknowledgement: `Składając prośbę o rozwiązanie, potwierdzam i zgadzam się, że Expensify nie ma obowiązku uwzględnienia takiej prośby na mocy <a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>Regulaminu świadczenia usług</a> Expensify ani innej obowiązującej umowy o świadczenie usług zawartej pomiędzy mną a Expensify oraz że Expensify zachowuje wyłączną dowolność w zakresie rozpatrzenia takiej prośby.`,
        },
    },
    feedbackSurvey: {
        tooLimited: 'Funkcjonalność wymaga poprawy',
        tooExpensive: 'Zbyt drogie',
        inadequateSupport: 'Niewystarczające wsparcie klienta',
        businessClosing: 'Likwidacja, redukcja zatrudnienia lub przejęcie firmy',
        additionalInfoTitle: 'Na jakie oprogramowanie przechodzisz i dlaczego?',
        additionalInfoInputLabel: 'Twoja odpowiedź',
    },
    roomChangeLog: {
        updateRoomDescription: 'ustaw opis pokoju na:',
        clearRoomDescription: 'wyczyścił(a) opis pokoju',
        changedRoomAvatar: 'zmienił(-a) awatar pokoju',
        removedRoomAvatar: 'usunął(-ę) awatar pokoju',
    },
    delegate: {
        switchAccount: 'Przełącz konta:',
        switch: 'Przełącz',
        copilot: 'Copilot',
        copilotDelegatedAccess: 'Copilot: Dostęp delegowany',
        copilotDelegatedAccessDescription: 'Zezwól innym członkom i agentom na dostęp do twojego konta.',
        learnMoreAboutDelegatedAccess: 'Dowiedz się więcej o dostępie delegowanym',
        addCopilot: 'Dodaj kopilota',
        membersCanAccessYourAccount: 'Ci członkowie mają dostęp do Twojego konta:',
        youCanAccessTheseAccounts: 'Masz dostęp do tych kont:',
        role: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Pełny';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Ograniczone';
                default:
                    return '';
            }
        },
        genericError: 'Ups, coś poszło nie tak. Spróbuj ponownie.',
        onBehalfOfMessage: (delegator: string) => `w imieniu ${delegator}`,
        accessLevel: 'Poziom dostępu',
        confirmCopilot: 'Potwierdź swojego kopilota poniżej.',
        accessLevelDescription: 'Wybierz poziom dostępu poniżej. Zarówno Pełny, jak i Ograniczony dostęp pozwalają współprowadzącym przeglądać wszystkie konwersacje i wydatki.',
        roleDescription: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Pozwól innemu członkowi wykonywać w Twoim imieniu wszystkie działania na Twoim koncie. Obejmuje to czat, zgłoszenia, zatwierdzenia, płatności, aktualizacje ustawień i więcej.';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Pozwól innemu członkowi wykonywać w Twoim imieniu większość działań na Twoim koncie. Nie obejmuje to akceptacji, płatności, odrzuceń i wstrzymań.';
                default:
                    return '';
            }
        },
        removeCopilot: 'Usuń kopilota',
        removeCopilotConfirmation: 'Czy na pewno chcesz usunąć tego pilota współpracującego?',
        changeAccessLevel: 'Zmień poziom dostępu',
        makeSureItIsYou: 'Upewnijmy się, że to Ty',
        enterSecurityCode: (contactMethod: string) => `Wpisz kod bezpieczeństwa wysłany na ${contactMethod}, aby dodać copilota. Powinien dotrzeć w ciągu minuty lub dwóch.`,
        enterSecurityCodeUpdate: (contactMethod: string) => `Wpisz kod bezpieczeństwa wysłany na ${contactMethod}, aby zaktualizować swojego copilota.`,
        notAllowed: 'Nie tak szybko...',
        noAccessMessage: Str.dedent(`
            Jako kopilot nie masz dostępu do tej strony. Przepraszamy!
        `),
        notAllowedMessage: (accountOwnerEmail: string) =>
            `Jako <a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">kopilot</a> dla ${accountOwnerEmail} nie masz uprawnień do wykonania tej akcji. Przepraszamy!`,
        removeCopilotAccess: 'Usuń mój dostęp kopilota',
        removeCopilotAccessTitle: 'Usunąć dostęp kopilota?',
        removeCopilotAccessConfirmation: (delegatorName: string) =>
            `Czy na pewno chcesz usunąć swój dostęp kopilota do konta Expensify użytkownika ${delegatorName}? Tej czynności nie można cofnąć.`,
        removeCopilotAccessConfirm: 'Usuń dostęp',
        copilotAccess: 'Dostęp do Copilota',
        leaveAccount: 'Opuść konto',
        leaveAccountConfirmationText: 'Wrócisz do swojego konta. Nie zostaniesz całkowicie wylogowany.',
    },
    debug: {
        debug: 'Debug',
        details: 'Szczegóły',
        JSON: 'JSON',
        reportActions: 'Działania',
        reportActionPreview: 'Podgląd',
        nothingToPreview: 'Brak podglądu',
        editJson: 'Edytuj JSON:',
        preview: 'Podgląd:',
        missingProperty: ({propertyName}: {propertyName: string}) => `Brak pola ${propertyName}`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `Nieprawidłowa właściwość: ${propertyName} – Oczekiwano: ${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `Nieprawidłowa wartość – oczekiwano: ${expectedValues}`,
        missingValue: 'Brak wartości',
        createReportAction: 'Utwórz działanie raportu',
        reportAction: 'Działanie raportu',
        report: 'Raport',
        transaction: 'Transakcja',
        violations: 'Naruszenia',
        transactionViolation: 'Naruszenie transakcji',
        hint: 'Zmiany danych nie zostaną wysłane do backendu',
        textFields: 'Pola tekstowe',
        numberFields: 'Pola liczbowe',
        booleanFields: 'Pola logiczne',
        constantFields: 'Pola stałe',
        dateTimeFields: 'Pola DateTime',
        date: 'Data',
        time: 'Czas',
        none: 'Brak',
        visibleInLHN: 'Widoczne w LHN',
        GBR: 'GBR',
        RBR: 'RBR',
        true: 'prawda',
        false: 'fałsz',
        viewReport: 'Wyświetl raport',
        viewTransaction: 'Wyświetl transakcję',
        createTransactionViolation: 'Utwórz naruszenie transakcji',
        reasonVisibleInLHN: {
            hasDraftComment: 'Ma szkic komentarza',
            hasGBR: 'Ma GBR',
            hasRBR: 'Ma RBR',
            pinnedByUser: 'Przypięte przez członka',
            hasIOUViolations: 'Ma naruszenia IOU',
            hasAddWorkspaceRoomErrors: 'Zawiera błędy dodawania pokoju przestrzeni roboczej',
            isUnread: 'Jest nieprzeczytane (tryb skupienia)',
            isArchived: 'Jest zarchiwizowane (najnowszy tryb)',
            isSelfDM: 'Własna wiadomość prywatna',
            isFocused: 'Jest tymczasowo w centrum uwagi',
        },
        reasonGBR: {
            hasJoinRequest: 'Ma prośbę o dołączenie (pokój administratora)',
            isUnreadWithMention: 'Nieprzeczytane z wzmianką',
            isWaitingForAssigneeToCompleteAction: 'Oczekuje, aż osoba przypisana wykona działanie',
            hasChildReportAwaitingAction: 'Posiada raport podrzędny oczekujący na działanie',
            hasUnresolvedCardFraudAlert: 'Ma nierozwiązaną blokadę oszustwa na karcie',
            hasDEWApproveFailed: 'Zatwierdzenie DEW nie powiodło się',
        },
        reasonRBR: {
            hasErrors: 'Zawiera błędy w raporcie lub danych działań raportu',
            hasViolations: 'Ma naruszenia',
            hasTransactionThreadViolations: 'Ma naruszenia wątku transakcji',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: 'Jest raport oczekujący na działanie',
            theresAReportWithErrors: 'Jest raport z błędami',
            theresAWorkspaceWithCustomUnitsErrors: 'Istnieje przestrzeń robocza z błędami niestandardowych jednostek',
            theresAProblemWithAWorkspaceMember: 'Wystąpił problem z członkiem przestrzeni roboczej',
            theresAProblemWithAWorkspaceReimbursementExport: 'Wystąpił problem z ustawieniem eksportu połączenia w przestrzeni roboczej.',
            theresAProblemWithAContactMethod: 'Wystąpił problem z metodą kontaktu',
            aContactMethodRequiresVerification: 'Metoda kontaktu wymaga weryfikacji',
            theresAProblemWithAPaymentMethod: 'Wystąpił problem z metodą płatności',
            theresAProblemWithAWorkspace: 'Wystąpił problem z przestrzenią roboczą',
            theresAProblemWithYourReimbursementAccount: 'Wystąpił problem z Twoim kontem zwrotów',
            theresABillingProblemWithYourSubscription: 'Wystąpił problem z rozliczeniem Twojej subskrypcji',
            yourSubscriptionHasBeenSuccessfullyRenewed: 'Twoja subskrypcja została pomyślnie odnowiona',
            theresWasAProblemDuringAWorkspaceConnectionSync: 'Wystąpił problem podczas synchronizacji połączenia przestrzeni roboczej',
            theresAProblemWithYourWallet: 'Wystąpił problem z Twoim portfelem',
            theresAProblemWithYourWalletTerms: 'Wystąpił problem z warunkami Twojego portfela',
            aBankAccountIsLocked: 'Konto bankowe jest zablokowane',
            completeHrSetup: 'Dokończ konfigurację HR',
            theresAProblemWithAnHRConnection: 'Wystąpił problem z połączeniem HR',
            theresAProblemWithYourAgent: 'Wystąpił problem z twoim(i) agentem(ami)',
            theresAProblemWithAGmailConnection: 'Wystąpił problem z połączeniem z Gmail}',
        },
    },
    emptySearchView: {
        takeATestDrive: 'Wypróbuj wersję testową',
    },
    migratedUserWelcomeModal: {
        title: 'Witamy w Nowym Expensify!',
        subtitle: 'Zawiera wszystko, co lubisz w naszym klasycznym doświadczeniu, plus całą masę ulepszeń, które jeszcze bardziej ułatwią Ci życie:',
        confirmText: 'Ruszajmy!',
        helpText: 'Wypróbuj 2‑minutowe demo',
        features: {
            search: 'Potężniejsze wyszukiwanie w aplikacji mobilnej, w przeglądarce i na komputerze',
            concierge: 'Wbudowana Concierge AI, która pomaga zautomatyzować Twoje wydatki',
            chat: 'Czatuj przy każdym wydatku, aby szybko rozwiązać wątpliwości',
        },
    },
    submitPlanWelcomeModal: {
        title: 'Chcesz DARMOWY plan dla pracownika?',
        description: 'Nie czekaj, aż Twoja firma zacznie korzystać z Expensify. Stworzyliśmy darmowy plan specjalnie dla Ciebie:',
        confirmText: 'Wybierz darmowy plan',
        dismissText: 'Nie, dziękuję',
        features: {
            getReimbursed: 'Szybciej otrzymuj zwroty kosztów, bezpośrednio w Expensify',
            buildReports: 'Twórz raporty wydatków w kilka sekund',
            categorize: 'Kategoryzuj swoje wydatki',
            inviteBoss: 'Zaproś swojego szefa, gdy będziesz gotowy',
        },
    },
    productMarketingWindow: {
        insights: {
            heading: 'Wgląd: Twoje wydatki, wyjaśnione.',
            body: 'Zobacz, dokąd trafiają twoje pieniądze, co spowalnia zamknięcie miesiąca i jakie liczby za tym stoją — wszystko jednym kliknięciem.',
        },
        tryItOut: 'Wypróbuj to',
    },
    productTrainingTooltip: {
        conciergeLHNGBR: '<tooltip>Rozpocznij <strong>tutaj!</strong></tooltip>',
        accountSwitcher: '<tooltip>Teraz możesz dołączyć jako kopilot do innego konta!</tooltip>',
        outstandingFilter: '<tooltip>Filtruj wydatki,\nktóre <strong>wymagają zatwierdzenia</strong></tooltip>',
        scanTestDriveTooltip: '<tooltip>Wyślij ten paragon, aby\n<strong>zakończyć jazdę próbną!</strong></tooltip>',
        gpsTooltip: '<tooltip>Śledzenie GPS w toku! Gdy skończysz, zatrzymaj śledzenie poniżej.</tooltip>',
        hasFilterNegation: '<tooltip>Wyszukaj wydatki bez paragonów za pomocą <strong>-has:receipt</strong>.</tooltip>',
        mileageRateAutoUpdated: '<tooltip>Zaktualizowaliśmy stawkę na podstawie daty twojej podróży.</tooltip>',
        markAllAsRead: '<tooltip>Kliknij prawym przyciskiem myszy, aby <strong>oznaczyć wszystko jako przeczytane</strong>.</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>Przytrzymaj, aby <strong>oznaczyć wszystko jako przeczytane</strong>.</tooltip>',
        connectionsMoved: 'Wszystkie twoje połączenia w jednym miejscu',
    },
    discardChangesConfirmation: {
        title: 'Odrzucić zmiany?',
        body: 'Czy na pewno chcesz odrzucić wprowadzone zmiany?',
        confirmText: 'Odrzuć zmiany',
    },
    scheduledCall: {
        book: {
            title: 'Zaplanuj rozmowę',
            description: 'Znajdź termin, który Ci odpowiada.',
            slots: ({date}: {date: string}) => `<muted-text>Dostępne godziny na <strong>${date}</strong></muted-text>`,
        },
        confirmation: {
            title: 'Potwierdź połączenie',
            description: 'Upewnij się, że poniższe szczegóły wyglądają dla Ciebie w porządku. Po potwierdzeniu rozmowy wyślemy zaproszenie z dodatkowymi informacjami.',
            setupSpecialist: 'Twój opiekun klienta',
            meetingLength: 'Długość spotkania',
            dateTime: 'Data i godzina',
            minutes: '30 minut',
        },
        callScheduled: 'Rozmowa zaplanowana',
    },
    autoSubmitModal: {
        title: 'Wszystko jasne i wysłane!',
        description: 'Wszystkie ostrzeżenia i naruszenia zostały usunięte, więc:',
        submittedExpensesTitle: 'Te wydatki zostały przesłane',
        submittedExpensesDescription: 'Te wydatki zostały wysłane do osoby zatwierdzającej, ale nadal można je edytować, dopóki nie zostaną zatwierdzone.',
        pendingExpensesTitle: 'Nierozliczone wydatki zostały przeniesione',
        pendingExpensesDescription: 'Wszystkie oczekujące wydatki z karty zostały przeniesione do osobnego raportu, dopóki nie zostaną zaksięgowane.',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: 'Wypróbuj w 2 minuty',
        },
        banner: {
            currentlyTestDrivingExpensify: 'Aktualnie testujesz Expensify',
            readyForTheRealThing: 'Gotowy na prawdziwe wyzwanie?',
            getStarted: 'Rozpocznij',
        },
        employeeInviteMessage: (name: string) => `# ${name} zaprosił(a) Cię do wypróbowania Expensify
Cześć! Właśnie załatwiłem(am) nam *3 miesiące za darmo*, żeby wypróbować Expensify — najszybszy sposób rozliczania wydatków.

Oto *paragon testowy*, żeby pokazać Ci, jak to działa:`,
    },
    export: {
        downloadStatementPDF: 'Pobierz wyciąg',
        basicExport: 'Podstawowy eksport',
        reportLevelExport: 'Wszystkie dane – poziom raportu',
        expenseLevelExport: 'Wszystkie dane – poziom wydatku',
        multipleTaxExport: 'Kanadyjski eksport z wieloma podatkami',
        reconciliationAllExpenses: 'Uzgodnienie - Wszystkie wydatki',
        exportInProgress: 'Trwa eksport',
        conciergeWillSend: 'Concierge wkrótce wyśle Ci plik.',
        currentView: 'Bieżący widok',
        currentViewGroupsOnly: 'Bieżący widok (tylko grupy)',
        expensifyCardSettlements: 'Rozliczenia Karty Expensify',
        convertedCurrency: 'Waluta przeliczona',
        taxCurrency: 'Waluta podatku',
        totalPerAttendeeCurrency: 'Waluta na uczestnika',
        reportCurrency: 'Waluta raportu',
        reimbursableCurrency: 'Waluta kwoty do zwrotu',
        nonReimbursableCurrency: 'Waluta kwoty niepodlegającej zwrotowi',
        debitedCurrency: 'Waluta obciążenia',
        reimbursedCurrency: 'Waluta zwrotu',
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
        receiptsFailedBody: 'Nie udało się pobrać paragonów. Spróbuj ponownie później.',
        noReceiptsTitle: 'Brak paragonów do pobrania',
        noReceiptsBody: 'Żaden z wydatków w tym raporcie nie ma paragonów do pobrania.',
        receiptsPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} z ${total} paragonów zostało wyeksportowanych pomyślnie. Jeśli pobieranie nie rozpoczęło się automatycznie, użyj przycisku poniżej.`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Close',
        truncatedBody: 'Uwaga! Ten eksport był zbyt duży i został ograniczony do pierwszych 50 000 raportów pasujących do twojego wyszukiwania.',
    },
    domain: {
        notVerified: 'Niezweryfikowane',
        accountMergeRequests: 'Prośby o połączenie kont',
        retry: 'Ponów próbę',
        requestSent: 'Wysłano prośbę',
        requestAccessError: 'Nie udało się wysłać Twojej prośby. Spróbuj ponownie.',
        verifyDomain: {
            title: 'Zweryfikuj domenę',
            beforeProceeding: ({domainName}: {domainName: string}) =>
                `Przed kontynuowaniem zweryfikuj, że jesteś właścicielem domeny <strong>${domainName}</strong>, aktualizując jej ustawienia DNS.`,
            accessYourDNS: ({domainName}: {domainName: string}) => `Przejdź do swojego dostawcy DNS i otwórz ustawienia DNS dla <strong>${domainName}</strong>.`,
            addTXTRecord: 'Dodaj następujący rekord TXT:',
            saveChanges: 'Zapisz zmiany i wróć tutaj, aby zweryfikować swoją domenę.',
            youMayNeedToConsult: `Aby zakończyć weryfikację, może być konieczne skontaktowanie się z działem IT Twojej organizacji. <a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">Dowiedz się więcej</a>.`,
            warning: 'Po weryfikacji wszyscy członkowie Expensify w Twojej domenie otrzymają e-mail z informacją, że ich konto będzie zarządzane w ramach Twojej domeny.',
            codeFetchError: 'Nie udało się pobrać kodu weryfikacyjnego',
            genericError: 'Nie udało się zweryfikować Twojej domeny. Spróbuj ponownie i skontaktuj się z Concierge, jeśli problem będzie się powtarzał.',
        },
        domainVerified: {
            title: 'Domena zweryfikowana',
            header: 'Jest! Twoja domena została zweryfikowana',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>Domena <strong>${domainName}</strong> została pomyślnie zweryfikowana i możesz teraz skonfigurować SAML oraz inne funkcje zabezpieczeń.</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'Pojedyncze logowanie SAML (SSO)',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text>Funkcja <a href="${CONST.SAML_HELP_URL}">SAML SSO</a> zwiększa bezpieczeństwo i daje Ci większą kontrolę nad tym, jak członkowie z adresami e-mail <strong>${domainName}</strong> logują się do Expensify. Aby ją włączyć, musisz potwierdzić, że jesteś upoważnionym administratorem firmy.</muted-text>`,
            fasterAndEasierLogin: 'Szybsze i łatwiejsze logowanie',
            moreSecurityAndControl: 'Większe bezpieczeństwo i kontrola',
            onePasswordForAnything: 'Jedno hasło do wszystkiego',
        },
        goToDomain: 'Przejdź do domeny',
        samlLogin: {
            title: 'Logowanie SAML',
            subtitle: `<muted-text>Skonfiguruj logowanie członków za pomocą <a href="${CONST.SAML_HELP_URL}">jednokrotnego logowania SAML (SSO)</a>.</muted-text>`,
            enableSamlLogin: 'Włącz logowanie SAML',
            allowMembers: 'Zezwól członkom logować się przy użyciu SAML.',
            requireSamlLogin: 'Wymagaj logowania SAML',
            anyMemberWillBeRequired: 'Każda osoba należąca do zespołu, która jest zalogowana inną metodą, będzie musiała ponownie się uwierzytelnić za pomocą SAML.',
            enableError: 'Nie udało się zaktualizować ustawienia włączenia SAML',
            requireError: 'Nie można było zaktualizować ustawienia wymogu SAML',
            disableSamlRequired: 'Wyłącz wymaganie SAML',
            oktaWarningPrompt: 'Na pewno? Spowoduje to również wyłączenie Okta SCIM.',
            requireWithEmptyMetadataError: 'Dodaj poniżej metadane dostawcy tożsamości, aby włączyć',
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>Aby włączyć logowanie SAML, wyłącz najpierw <a href="${twoFactorAuthSettingsUrl}">wymuszanie uwierzytelniania dwuskładnikowego</a>.</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'Szczegóły konfiguracji SAML',
            subtitle: 'Użyj tych danych, aby skonfigurować SAML.',
            identityProviderMetadata: 'Metadane dostawcy tożsamości',
            entityID: 'Identyfikator jednostki',
            nameIDFormat: 'Format identyfikatora nazwy',
            loginUrl: 'Adres URL logowania',
            acsUrl: 'Adres URL ACS (Assertion Consumer Service)',
            logoutUrl: 'Adres URL wylogowania',
            sloUrl: 'Adres URL SLO (Single Logout)',
            serviceProviderMetaData: 'Metadane usługodawcy',
            oktaScimToken: 'Token SCIM Okta',
            revealToken: 'Pokaż token',
            fetchError: 'Nie udało się pobrać szczegółów konfiguracji SAML',
            setMetadataGenericError: 'Nie można było ustawić metadanych SAML',
        },
        accessRestricted: {
            headerTitle: 'Dostęp ograniczony',
            title: 'Wymagana weryfikacja',
            description: (domainName: string) =>
                `<muted-text><centered-text>Zweryfikuj się jako upoważniony administrator firmy dla <strong>${domainName}</strong> lub poproś o dostęp obecnych administratorów.</centered-text></muted-text>`,
            requestAdminAccess: 'Poproś o dostęp administratora',
            verifyYourself: 'Zweryfikuj się',
        },
        addDomain: {
            title: 'Dodaj domenę',
            subtitle: 'Wprowadź nazwę prywatnej domeny, do której chcesz uzyskać dostęp (np. expensify.com).',
            domainName: 'Nazwa domeny',
            newDomain: 'Nowa domena',
            alreadyHaveAccessError: 'Ta domena już istnieje na Twoim koncie.',
        },
        domainAlreadyExists: {
            headerTitle: 'Domena już istnieje',
            title: 'Domena jest już skonfigurowana. Poprosić o dostęp?',
            description: 'Ktoś już skonfigurował tę domenę w Expensify. Chcesz poprosić o dostęp administratora?',
            requestAccess: 'Poproś o dostęp administratora',
        },
        domainAdded: {
            title: 'Dodano domenę',
            description: 'Następnie musisz potwierdzić własność domeny i dostosować ustawienia zabezpieczeń.',
            configure: 'Skonfiguruj',
        },
        enhancedSecurity: {
            title: 'Zwiększone bezpieczeństwo',
            subtitle: 'Wymagaj od członków swojej domeny logowania za pomocą logowania jednokrotnego (SSO), ograniczaj tworzenie przestrzeni roboczych i nie tylko.',
            enable: 'Włącz',
        },
        domainAdmins: 'Administratorzy domeny',
        admins: {
            title: 'Administratorzy',
            findAdmin: 'Znajdź administratora',
            primaryContact: 'Główny kontakt',
            addPrimaryContact: 'Dodaj główny kontakt',
            setPrimaryContactError: 'Nie można ustawić głównego kontaktu. Spróbuj ponownie później.',
            consolidatedDomainBilling: 'Zbiorcze rozliczanie domeny',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>Po włączeniu główny kontakt będzie opłacać wszystkie przestrzenie robocze należące do członków <strong>${domainName}</strong> i otrzymywać wszystkie potwierdzenia rozliczeń.</muted-text-label></comment>`,
            consolidatedDomainBillingError: 'Nie można było zmienić zbiorczego rozliczania domeny. Spróbuj ponownie później.',
            consolidatedDomainBillingLockedMessage: 'Tylko główny kontakt może włączyć zbiorcze rozliczanie dla domeny. Żeby je włączyć, najpierw ustaw siebie jako główny kontakt.',
            primaryContactConsolidatedBillingMessage: (domainName: string) =>
                `<muted-text>Skonsolidowane rozliczanie domeny jest włączone, więc możesz ustawić siebie tylko jako główną osobę kontaktową. Główna osoba kontaktowa płaci za wszystkie przestrzenie robocze należące do członków <strong>${domainName}</strong>.</muted-text>`,
            primaryContactPaymentCardTitle: 'Podaj swoją kartę płatniczą, żeby zostać główną osobą kontaktową',
            consolidatedBillingPaymentCardTitle: 'Podaj swoją kartę płatniczą, aby włączyć zbiorcze rozliczanie domeny',
            paymentCardSuccessTitle: 'Juhu! Wszystko gotowe.',
            primaryContactSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>Jesteś teraz główną osobą kontaktową dla <strong>${domainName}</strong>. Twoja karta będzie opłacać wszystkie przestrzenie robocze należące do jej członków.</centered-text></muted-text>`,
            consolidatedBillingSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>Skonsolidowane rozliczanie dla domeny jest włączone dla <strong>${domainName}</strong>. Twoja karta będzie opłacać wszystkie przestrzenie robocze należące do jej członków.</centered-text></muted-text>`,
            primaryContactNoCardMobileMessage:
                'Aby zostać główną osobą kontaktową przy włączonym zbiorczym rozliczaniu domeny, najpierw dodaj kartę płatniczą. Nie możesz dodać karty płatniczej w aplikacji mobilnej.',
            consolidatedBillingNoCardMobileMessage: 'Aby włączyć łączone rozliczanie dla domeny, najpierw dodaj kartę płatniczą. Nie możesz dodać karty płatniczej w aplikacji mobilnej.',
            addAdmin: 'Dodaj administratora',
            addAdminError: 'Nie można dodać tego członka jako administratora. Spróbuj ponownie.',
            requests: 'Prośby',
            approveRequestError: 'Nie można zatwierdzić tej prośby. Spróbuj ponownie.',
            declineRequestError: 'Nie można odrzucić tej prośby. Spróbuj ponownie.',
            revokeAdminAccess: 'Wycofaj dostęp administratora',
            cantRevokeAdminAccess: 'Nie można odebrać dostępu administratora osobie kontaktowej ds. technicznych',
            error: {
                removeAdmin: 'Nie można usunąć tego użytkownika jako administratora. Spróbuj ponownie.',
                removeDomain: 'Nie można usunąć tej domeny. Spróbuj ponownie.',
                removeDomainNameInvalid: 'Wpisz swoją nazwę domeny, aby ją zresetować.',
            },
            resetDomain: 'Resetuj domenę',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `Wpisz proszę <strong>${domainName}</strong>, aby potwierdzić reset domeny.`,
            enterDomainName: 'Wprowadź tutaj swoją nazwę domeny',
            resetDomainInfo: `Ta operacja jest <strong>trwała</strong> i spowoduje usunięcie następujących danych: <br/> <bullet-list><bullet-item>Połączenia z firmowymi kartami oraz wszystkie nierozliczone wydatki z tych kart</bullet-item><bullet-item>Ustawienia SAML i ustawienia grup</bullet-item><bullet-item>Dane podróży oraz dostęp do Expensify Travel</bullet-item></bullet-list> Wszystkie konta, przestrzenie robocze, raporty, wydatki i inne dane pozostaną bez zmian. <br/><br/>Uwaga: Możesz usunąć tę domenę ze swojej listy domen, usuwając powiązany adres e-mail z sekcji <a href="#">metody kontaktu</a>.`,
        },
        domainMembers: 'Członkowie domeny',
        members: {
            title: 'Członkowie',
            findMember: 'Znajdź członka',
            addMember: 'Dodaj członka',
            allMembers: 'Wszyscy członkowie',
            email: 'Adres e-mail',
            closeAccount: () => ({
                one: 'Zamknij konto',
                other: 'Zamknij konta',
            }),
            closeAccountPrompt: 'Czy na pewno? Ta czynność jest nieodwracalna.',
            forceCloseAccount: () => ({one: 'Wymuś zamknięcie konta', other: 'Wymuś zamknięcie kont'}),
            safeCloseAccount: () => ({
                one: 'Zamknij konto bezpiecznie',
                other: 'Zamknij konta bezpiecznie',
            }),
            closeAccountInfo: () => ({
                one: 'Zalecamy bezpieczne zamknięcie konta, aby pominąć jego zamykanie w przypadku, gdy występują: <bullet-list><bullet-item>Oczekujące zatwierdzenia</bullet-item><bullet-item>Aktywne zwroty kosztów</bullet-item><bullet-item>Brak alternatywnych metod logowania</bullet-item></bullet-list>W przeciwnym razie możesz zignorować powyższe środki ostrożności i wymusić zamknięcie wybranego konta.',
                other: 'Zalecamy bezpieczne zamknięcie kont, aby pominąć ich zamykanie w przypadku, gdy występują: <bullet-list><bullet-item>Oczekujące zatwierdzenia</bullet-item><bullet-item>Aktywne zwroty kosztów</bullet-item><bullet-item>Brak alternatywnych metod logowania</bullet-item></bullet-list>W przeciwnym razie możesz zignorować powyższe środki ostrożności i wymusić zamknięcie wybranych kont.',
            }),
            error: {
                removeMember: 'Nie można usunąć tego użytkownika. Spróbuj ponownie.',
                addMember: 'Nie można dodać tego członka. Spróbuj ponownie.',
                vacationDelegate: 'Nie można ustawić tego użytkownika jako zastępującego na czas nieobecności. Spróbuj ponownie.',
                moveMember: 'Nie można przenieść tego członka. Spróbuj ponownie.',
                moveMemberNotPolicyAdmin:
                    'Nie można przenieść członka do grupy domeny. Musisz być Administratorem Zasad dla Preferowanych Zasad ustawionych dla grupy domeny, do której próbujesz przenieść tego użytkownika.',
            },
            cannotSetVacationDelegateForMember: (email: string) => `Nie możesz ustawić zastępstwa urlopowego dla ${email}, ponieważ jest on/ona obecnie zastępcą dla następujących członków:`,
            reportSuspiciousActivityPrompt: (email: string) =>
                `Czy na pewno? To zablokuje konto użytkownika <strong>${email}</strong>. <br /><br /> Nasz zespół następnie przejrzy konto i usunie wszelki nieautoryzowany dostęp. Aby odzyskać dostęp, będą musieli współpracować z Concierge.`,
            signOutAllDevicesConfirmation: 'Ten członek zostanie wylogowany ze wszystkich urządzeń. Aby korzystać z Expensify, będzie musiał zalogować się ponownie.',
            signOutAllDevicesError: 'Nie udało się wylogować tego członka. Spróbuj ponownie.',
            signOutAllDevicesSuccess: 'Ten członek został wylogowany ze wszystkich urządzeń.',
            reportSuspiciousActivityConfirmationPrompt: 'Przejrzymy konto, aby potwierdzić, że bezpiecznie je odblokować, i skontaktujemy się przez Concierge w razie pytań.',
            emptyMembers: {title: 'Brak członków w tej grupie', subtitle: 'Dodaj członka lub spróbuj zmienić filtr powyżej.'},
            moveToGroup: 'Przenieś do grupy',
            noBulkActionsAvailable: 'Brak dostępnych opcji dla zaznaczonych wierszy.',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: 'Wybierz, dokąd przenieść 1 członka.',
                few: `Wybierz, dokąd przenieść ${count} członków.`,
                many: `Wybierz, dokąd przenieść ${count} członków.`,
                other: `Wybierz, dokąd przenieść ${count} członka.`,
            }),
            domainGroup: 'Grupa domen',
            chooseWhereToMoveName: ({name}: {name: string}) => `Wybierz, dokąd przenieść ${name}.`,
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) =>
                    `<muted-text>Zweryfikuj swoją domenę, aby mieć większą kontrolę nad członkami <strong>${domainName}</strong> w Expensify.</muted-text>`,
                controlPolicyCreation: 'Ogranicz tworzenie przestrzeni roboczych',
                enableSamlSso: 'Włącz logowanie SAML SSO',
                enforce2FA: 'Wymuś 2FA',
            },
        },
        common: {
            settings: 'Ustawienia',
            forceTwoFactorAuth: 'Wymuś uwierzytelnianie dwuskładnikowe',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) =>
                `<muted-text>Wyłącz proszę <a href="${samlPageUrl}">SAML</a>, aby wymusić uwierzytelnianie dwuskładnikowe.</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>Wymagaj uwierzytelniania dwuskładnikowego od wszystkich członków tej domeny. Członkowie domeny zostaną poproszeni o skonfigurowanie uwierzytelniania dwuskładnikowego na swoim koncie po zalogowaniu.</muted-text>`,
            forceTwoFactorAuthError: 'Nie udało się zmienić wymuszania uwierzytelniania dwuskładnikowego. Spróbuj ponownie później.',
            resetTwoFactorAuth: 'Zresetuj uwierzytelnianie dwuskładnikowe',
            error: 'Nie udało się zapisać tej zmiany. Spróbuj ponownie.',
            neverMind: 'Nieważne',
        },
        groups: {
            title: 'Grupy',
            memberCount: () => ({one: '1 członek', other: (count: number) => `${count} członków`}),
            defaultGroup: 'Domyślna grupa dla nowych członków',
            defaultGroupPrompt: (currentName: string, newName: string) =>
                `Czy na pewno chcesz ustawić ${newName} jako grupę domyślną? Nowi członkowie będą zapraszani do tej grupy zamiast do poprzedniej grupy domyślnej (${currentName}). `,
            makeDefault: 'Ustaw jako domyślną',
            createGroupError: 'Nie udało się utworzyć tej grupy. Spróbuj ponownie.',
            permissions: 'Uprawnienia grupy',
            createNewGroupButton: 'Nowa grupa',
            createGroupSubmitButton: 'Utwórz grupę',
            expensifyCardPreferredWorkspace: 'Preferowane miejsce pracy karty',
            expensifyCardPreferredWorkspaceDescription:
                'Wszystkie transakcje z Karty Expensify i kart firmowych będą tworzone w preferowanej przestrzeni roboczej dla kart zamiast w preferowanej przestrzeni roboczej. Włączenie tej funkcji nadpisze ustawienie preferowanej przestrzeni roboczej tylko dla transakcji kartowych.',
            strictlyEnforceWorkspaceRules: 'Ściśle egzekwuj reguły przestrzeni roboczej',
            strictlyEnforceWorkspaceRulesDescription: 'Przed przesłaniem raportu muszą zostać spełnione wszystkie reguły przestrzeni roboczej. Ręczne wyjątki są niedozwolone.',
            restrictExpenseWorkspaceCreation: 'Ogranicz tworzenie/usuwanie przestrzeni roboczej wydatków',
            restrictExpenseWorkspaceCreationDescription:
                'Uniemożliw członkom tworzenie przestrzeni roboczej wydatków lub usuwanie siebie z przestrzeni roboczej wydatków. Jest to przydatne, aby zapobiec używaniu Expensify do przesyłania raportów przeznaczonych do użytku poza Twoją domeną, w połączeniu ze ścisłym egzekwowaniem przestrzeni roboczej.',
            deleteGroup: 'Usuń grupę',
            deleteGroupDangerConfirmationModal: 'Usuń grupę',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) =>
                `Czy na pewno? Spowoduje to ponowne przypisanie wszystkich członków do domyślnej grupy (${defaultGroupName}) i nie można tego cofnąć.`,
            deleteGroupError: 'Nie udało się usunąć tej grupy. Spróbuj ponownie.',
            preferredWorkspace: 'Preferowany obszar roboczy',
            preferredWorkspaceDescription: (enabled: boolean) => `Wszystkie nowe raporty i wydatki będą tworzone w ${enabled ? 'wybranym preferowanym' : 'tym'} obszarze roboczym.`,
            preferredWorkspaceSelectDescription: 'Wszystkie nowe wydatki i raporty będą tworzone w tym obszarze roboczym.',
            noWorkspacesMessage: 'W tej domenie nie ma żadnych obszarów roboczych. Obszar roboczy jest wymagany, aby włączyć to ograniczenie.',
            restrictDefaultLoginSelection: 'Ogranicz wybór domyślnego logowania',
            restrictDefaultLoginSelectionDescription: 'Zapobiega zmianie adresu e-mail do logowania przez członków na adres spoza domeny firmowej, aby obejść ograniczenia zasad.',
            expensifyCardPreferredWorkspaceDisabledMessage:
                'Aby włączyć to ustawienie, najpierw włącz preferowany workspace i skonfiguruj Kartę Expensify lub zasilanie kart firmowych w swojej domenie.',
            findGroup: 'Znajdź grupę',
        },
    },
    proactiveAppReview: {
        title: 'Podoba Ci się nowy Expensify?',
        description: 'Daj nam znać, abyśmy mogli pomóc uczynić Twoje rozliczanie wydatków jeszcze lepszym.',
        positiveButton: 'Tak!',
        negativeButton: 'Niekoniecznie',
    },
    trialPaymentReminder: {
        title: 'Wyprzedź termin',
        subtitle: 'Nie czekaj do ostatniej chwili – dodaj swoją metodę płatności już dziś, aby zapewnić ciągły dostęp do swoich wydatków w Expensify.',
        trialEndsInDays: () => ({
            one: 'Okres próbny kończy się za 1 dzień',
            other: (pluralCount: number) => `Okres próbny kończy się za ${pluralCount} dni`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `Okres próbny kończy się za ${hours}godz. : ${minutes}min : ${seconds}s`,
        closeButton: 'Zamknij',
        addPaymentCardButton: 'Dodaj kartę płatniczą',
    },
    monthPickerPage: {month: 'Miesiąc', selectMonth: 'Wybierz miesiąc'},
    emailIssuePage: {
        title: 'Problem z e‑mailem',
        intro: (login: string) => `Nasz dostawca poczty wstrzymał wysyłanie na adres <strong>${login}</strong> z powodu problemów z dostarczaniem. Aby rozwiązać ten problem:`,
        confirmEmailTitle: 'Potwierdź swój adres e-mail',
        confirmEmailDescription: (login: string) =>
            `Upewnij się, że <strong>${login}</strong> jest wpisany poprawnie i że to prawdziwa skrzynka odbiorcza. Alias, taki jak „expenses@domain.com”, musi mieć własną działającą skrzynkę, żeby można było zalogować się do Expensify.`,
        allowlistTitle: 'Dodaj expensify.com do listy dozwolonych',
        allowlistDescription: `Dodaj <strong>expensify.com</strong> do listy dozwolonych w swoim kliencie e-mail. Możesz potrzebować pomocy działu IT, aby dostosować ustawienia serwera zgodnie z <a href="${CONST.SET_NOTIFICATION_LINK}">tymi wskazówkami</a>.`,
        getHelpFromConcierge: 'Uzyskaj pomoc od Concierge',
        completedSteps: 'Wykonałem/am powyższe kroki',
        errorTitle: 'Coś poszło nie tak. Spróbuj ponownie.',
        errorPrompt: 'Wygląda na to, że coś nie zadziałało. Spróbuj ponownie. Jeśli problem będzie się powtarzał, skontaktuj się z Concierge.',
    },
    bulkAction: {
        approvingTitle: 'Zatwierdzanie raportów...',
        unapprovingTitle: 'Cofanie zatwierdzenia raportów...',
        submittingTitle: 'Wysyłanie raportów...',
        payingTitle: 'Oznaczanie raportów jako opłacone...',
        payingWithBankTitle: 'Płacenie raportów...',
        holdingTitle: 'Wstrzymywanie wydatków...',
        unholdingTitle: 'Usuwanie blokady wydatków...',
        rejectingTitle: 'Odrzucanie wydatków...',
        deletingTitle: 'Usuwanie raportów...',
        deletingExpensesTitle: 'Usuwanie wydatków...',
        runningBody: 'Poczekaj kilka minut albo pozwól, by Concierge wysłał ci wiadomość, gdy wszystko będzie gotowe.',
        changingWorkspaceTitle: 'Przenoszenie raportów...',
        sendFromConcierge: 'Napisz do mnie, kiedy będzie gotowe',
        conciergeTitle: 'No jasne!',
        conciergeBody: 'Gdy Concierge skończy, wyśle ci wiadomość.',
        goToConcierge: 'Przejdź do Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Zatwierdzono ${doneCount} z ${count} raportu`,
            other: `Zatwierdzono ${doneCount} z ${count} raportów`,
        }),
        unapprovedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Cofnięto zatwierdzenie ${doneCount} z ${count} raportu`,
            other: `Cofnięto zatwierdzenie ${doneCount} z ${count} raportów`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Przesłano ${doneCount} z ${count} raportu`,
            other: `Przesłano ${doneCount} z ${count} raportów`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Oznaczono ${doneCount} z ${count} raportu jako opłacone`,
            other: `Oznaczono ${doneCount} z ${count} raportów jako opłacone`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Opłacono ${doneCount} z ${count} raportu`,
            other: `Opłacono ${doneCount} z ${count} raportów`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Wstrzymano wydatki w ${doneCount} z ${count} raportu`,
            other: `Wstrzymano wydatki w ${doneCount} z ${count} raportów`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Usunięto blokadę wydatków w ${doneCount} z ${count} raportu`,
            other: `Usunięto blokadę wydatków w ${doneCount} z ${count} raportów`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Odrzucono wydatki w ${doneCount} z ${count} raportu`,
            other: `Odrzucono wydatki w ${doneCount} z ${count} raportów`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Usunięto ${doneCount} z ${count} raportu`,
            other: `Usunięto ${doneCount} z ${count} raportów`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Usunięto wydatki w ${doneCount} z ${count} raportu`,
            other: `Usunięto wydatki w ${doneCount} z ${count} raportów`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Zmieniono przestrzeń roboczą w ${doneCount} z ${count} raportu`,
            other: `Zmieniono przestrzeń roboczą w ${doneCount} z ${count} raportów`,
        }),
        noReportsTitle: 'Brak pasujących raportów',
        noReportsBody: 'Żaden z wybranych raportów nie wymagał tej akcji.',
        viewFailedReports: 'Wyświetl raporty',
        viewUnreportedExpenses: 'Wyświetl nierozliczone wydatki',
        failedTitle: 'Coś poszło nie tak',
        failedBody: 'Nie udało się rozpocząć tej akcji. Spróbuj ponownie później.',
        notApprovedBody: ({count}: {count: number}) => ({
            one: 'Nie udało się zatwierdzić 1 raportu.',
            other: `Nie udało się zatwierdzić ${count} raportów.`,
        }),
        notUnapprovedBody: ({count}: {count: number}) => ({
            one: 'Nie udało się cofnąć zatwierdzenia 1 raportu.',
            other: `Nie udało się cofnąć zatwierdzenia ${count} raportów.`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: 'Nie udało się przesłać 1 raportu.',
            other: `Nie udało się przesłać ${count} raportów.`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: 'Nie udało się oznaczyć 1 raportu jako opłaconego.',
            other: `Nie udało się oznaczyć ${count} raportów jako opłaconych.`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: '1 raport nie został opłacony z konta bankowego, ponieważ nie podlega zwrotowi lub jego łączna kwota wynosi zero albo mniej. Jeśli wolisz, możesz oznaczyć go ręcznie jako opłacony.',
            other: `${count} raporty nie zostały opłacone z konta bankowego, ponieważ są albo niepodlegające zwrotowi, albo ich łączna kwota wynosi zero lub mniej. Jeśli wolisz, możesz ręcznie oznaczyć je jako opłacone.`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: 'Nie udało się wstrzymać wydatków w 1 raporcie.',
            other: `Nie udało się wstrzymać wydatków w ${count} raportach.`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: 'Nie udało się usunąć blokady wydatków w 1 raporcie.',
            other: `Nie udało się usunąć blokady wydatków w ${count} raportach.`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: 'Nie udało się odrzucić wydatków w 1 raporcie.',
            other: `Nie udało się odrzucić wydatków w ${count} raportach.`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: 'Nie udało się usunąć 1 raportu.',
            other: `Nie udało się usunąć ${count} raportów.`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: 'Nie udało się usunąć wydatków w 1 raporcie.',
            other: `Nie udało się usunąć wydatków w ${count} raportach.`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: 'Nie udało się przenieść 1 raportu.',
            other: `Nie udało się przenieść ${count} raportów.`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 raport nie został opłacony, ponieważ najpierw musisz skonfigurować globalne zwroty kosztów dla konta bankowego.',
            other: `${count} raporty nie zostały opłacone, ponieważ na koncie bankowym trzeba najpierw skonfigurować globalne zwroty.`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 raport nie został opłacony, ponieważ konto bankowe członka nie jest jeszcze skonfigurowane do globalnych zwrotów.',
            other: `${count} raporty nie zostały opłacone, ponieważ konta bankowe członków nie są jeszcze skonfigurowane do globalnych zwrotów.`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: '1 raport nie został opłacony, ponieważ jest wypłacany w innej walucie. Opłać go z poziomu raportu, aby potwierdzić kurs wymiany.',
            other: `${count} raportów nie zostało opłaconych, ponieważ są wypłacane w innej walucie. Opłać każdy z nich z poziomu raportu, aby potwierdzić kurs wymiany.`,
        }),
    },
    earlyRenewal: {
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) => `Odnów swoją subskrypcję na 12-miesięczny okres, od ${startDate} do ${endDate}.`,
        title: 'Odnów swoją subskrypcję Expensify',
        subtitle: 'O jedną rzecz mniej do zrobienia przed nowym rokiem.',
        confirmTitle: 'Potwierdź odnowienie',
        renew: 'Odnów',
        incentivizedTitle: 'Odnów wcześniej i zyskaj nawet 2 miesiące za darmo',
        incentivizedSubtitle: 'Odbierz zniżkę na swoją roczną subskrypcję.',
        claim: 'Roszczenie',
        offer: {
            heading: 'Wybierz swój rabat',
            subtitle: 'Dwie świetne oferty do wyboru:',
            oneYear: 'Odnów na 1 rok,  \notrzymasz 1 miesiąc gratis',
            twoYears: 'Odnów na 2 lata,\na dostaniesz 2 miesiące gratis',
            bestDeal: 'Najlepsza oferta',
            disclaimer: 'Powyższa oferta zostanie zastosowana jako 9% zniżka na twoją roczną subskrypcję. Opłaty za przekroczenie limitu nie są wliczone.',
            renewAndClaim: 'Odnów i odbierz zniżkę',
            chooseOptionError: 'Wybierz opcję.',
        },
        adminTitle: 'Poproś właściciela rozliczeń o wcześniejsze odnowienie',
        adminSubtitle: 'Mogą dostać nawet 2 miesiące za darmo z twoją subskrypcją roczną.',
        adminCTA: 'Szturchnięcie',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}, czy mógłbyś odnowić naszą subskrypcję Expensify wcześniej? Dostaniemy nawet do 2 miesięcy za darmo. Odbierz ją tutaj: [strona subskrypcji](${subscriptionURL})`,
        mobileRenewPrompt: 'Odwiedź Expensify w przeglądarce internetowej, żeby odnowić wcześniej.',
        mobileClaimPrompt: 'Odwiedź Expensify w swojej przeglądarce internetowej, aby odebrać zniżkę na odnowienie.',
    },
    bulkActionBar: {label: 'Akcje zbiorcze', clearSelection: 'Wyczyść wybór', loadingSelection: 'Wczytywanie zaznaczenia'},
    reportHistoryPage: {
        title: 'Historia raportu',
        created: 'utworzył raport',
        submitted: 'wysłał',
        approved: 'zatwierdził',
        paid: 'opłacił',
        toSubmit: 'przesłać',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return 'automatycznie przesłać';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `automatycznie przesłać ${eta} dnia każdego miesiąca` : `automatycznie przesłać ${eta}`;
        },
        toApprove: 'zatwierdzić',
        toPay: 'zapłacić',
        minutesAgo: (count: number) => `${count} min temu`,
        hoursAgo: (count: number) => `${count} godz. temu`,
        daysAgo: () => ({
            one: '1 dzień temu',
            other: (count: number) => `${count} dni temu`,
        }),
        offlineMessage: 'Jesteś offline. Historia raportów może być nieaktualna.',
        toMarkAsDone: 'oznacz jako wykonane',
        receivedPayment: 'otrzymano płatność',
        markedAsManuallyExported: (label: string) => `oznaczył ten raport jako ręcznie wyeksportowany do ${label}`,
    },
    connectionsPage: {
        title: 'Połączenia',
        gmail: {
            title: 'Gmail',
            description: 'Pobieraj paragony z e-maili bezpośrednio ze swojej skrzynki odbiorczej.',
            active: 'Aktywne',
            inactive: 'Nieaktywne',
            notSyncedYet: 'Nigdy nie zsynchronizowano',
            notSynced: 'Nie zsynchronizowano',
            removeConnection: 'Usuń połączenie',
            removeConnectionTitle: 'Usuń połączenie z Gmailem',
            removeConnectionPrompt: (email: string) => `Czy na pewno chcesz zatrzymać importowanie paragonów dla ${email}? Tej czynności nie da się cofnąć.`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: 'Nie udało się połączyć z Gmailem z powodu nieprawidłowych danych logowania.',
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: 'Twój administrator Google Workspace musi zatwierdzić Expensify.',
            },
        },
    },
    reimbursementIntentStep: {
        title: 'Jak zwykle chcesz zapłacić?',
        subtitle: 'Spokojnie, oba sposoby możesz skonfigurować później.',
        payViaExpensify: 'Zapłać przez Expensify',
        payViaExpensifyDescription: 'Szybko, bezpiecznie i łatwo',
        payViaABAFile: 'Zapłać gdzie indziej za pomocą pliku ABA',
        payViaABAFileDescription: 'Dla płatności ręcznych',
    },
    abaWithdrawalDetailsStep: {
        title: 'Jakie są dane twojego konta?',
        bankUserIdentificationNumber: 'Numer identyfikacyjny użytkownika banku',
        companyName: 'Nazwa firmy',
        includeSelfBalancingTransaction: 'Uwzględnij transakcję samobilansującą w pliku ABA',
        error: {
            bankUserIdentificationNumber: 'Wpisz prawidłowy identyfikator użytkownika banku składający się z maksymalnie 6 cyfr',
        },
    },
};
export default translations;
